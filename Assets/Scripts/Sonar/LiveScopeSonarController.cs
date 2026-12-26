using System;
using System.Collections.Generic;
using UnityEngine;
using AbyssalHorizon.Ecosystem;

namespace AbyssalHorizon.Sonar
{
    public enum LiveScopeMode
    {
        Forward,     // Up to 152 m fresh / 107 m saltwater (LiveScope XR reference)
        Down,        // Vertical jigging beam straight under hull/angler
        Perspective  // Wide shallow-water sweep
    }

    public struct SonarReturnPing
    {
        public float RangeMeters;
        public float DepthMeters;
        public float Intensity01;
        public int Kind; // 0 = Bathymetry, 1 = Snag/Reef, 2 = Real Fish, 3 = Lure
    }

    /// <summary>
    /// True Forward-Facing Sonar (Garmin LiveScope XR inspired):
    /// Queries REAL underwater bathymetry, REAL submerged structure positions,
    /// REAL lure transform, and REAL Tier-1 / Tier-2 fish positions inside the active cone.
    /// Zero fake blips! Renders directly to a RenderTexture / Texture2D for the MFD HUD.
    /// </summary>
    public sealed class LiveScopeSonarController : MonoBehaviour
    {
        [Header("Sonar Settings")]
        [SerializeField] private LiveScopeMode _mode = LiveScopeMode.Forward;
        [SerializeField] private float _displayRangeMeters = 45f;
        [SerializeField] private float _maxDepthMeters = 24f;
        [SerializeField] private bool _gpsSpotLockEnabled;
        [SerializeField] private int _texWidth = 256;
        [SerializeField] private int _texHeight = 160;

        private TwoTierFishEcosystem _ecosystem;
        private EcoWeatherSubsystem _eco;
        private Func<Vector3, float> _bedHeightQuery;
        private float _waterLevelY;

        private Texture2D _mfdTexture;
        private Color32[] _pixelBuffer;
        private readonly List<SonarReturnPing> _lastPings = new List<SonarReturnPing>(256);

        public LiveScopeMode Mode => _mode;
        public float DisplayRangeMeters => _displayRangeMeters;
        public float MaxEffectiveRangeMeters => (_eco != null && _eco.SalinityPPT > 15f) ? 107f : 152f;
        public bool GpsSpotLockEnabled => _gpsSpotLockEnabled;
        public Texture2D MfdTexture => _mfdTexture;
        public int DetectedFishCount { get; private set; }

        public void Initialize(TwoTierFishEcosystem ecosystem, EcoWeatherSubsystem eco, float waterLevelY, Func<Vector3, float> bedHeightQuery)
        {
            _ecosystem = ecosystem;
            _eco = eco;
            _waterLevelY = waterLevelY;
            _bedHeightQuery = bedHeightQuery;

            _mfdTexture = new Texture2D(_texWidth, _texHeight, TextureFormat.RGBA32, false)
            {
                filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Clamp
            };
            _pixelBuffer = new Color32[_texWidth * _texHeight];
        }

        public void CycleMode()
        {
            _mode = (LiveScopeMode)(((int)_mode + 1) % 3);
        }

        public void ToggleSpotLock() => _gpsSpotLockEnabled = !_gpsSpotLockEnabled;

        public void AdjustRange(float deltaMeters)
        {
            _displayRangeMeters = Mathf.Clamp(_displayRangeMeters + deltaMeters, 15f, MaxEffectiveRangeMeters);
        }

        public void ScanAndRender(Vector3 transducerOrigin, Vector3 transducerForwardXZ, Vector3 lurePos, bool lureInWater)
        {
            if (_mfdTexture == null) return;

            _lastPings.Clear();
            DetectedFishCount = 0;

            Vector3 fwd = new Vector3(transducerForwardXZ.x, 0f, transducerForwardXZ.z);
            if (fwd.sqrMagnitude < 1e-4f) fwd = Vector3.forward;
            fwd.Normalize();

            float halfConeDeg = _mode == LiveScopeMode.Perspective ? 62f : _mode == LiveScopeMode.Down ? 28f : 22f;
            float minCos = Mathf.Cos(halfConeDeg * Mathf.Deg2Rad);
            float effectiveRange = Mathf.Min(_displayRangeMeters, MaxEffectiveRangeMeters);

            // 1. Sample real bathymetry contour along beam
            const int bedSamples = 48;
            for (int i = 0; i < bedSamples; i++)
            {
                float frac = i / (float)(bedSamples - 1);
                float range = _mode == LiveScopeMode.Down ? Mathf.Lerp(-effectiveRange * 0.35f, effectiveRange * 0.35f, frac) : frac * effectiveRange;
                Vector3 probe = transducerOrigin + fwd * range;
                float bedY = _bedHeightQuery != null ? _bedHeightQuery(probe) : _waterLevelY - 8f;
                float depth = Mathf.Max(0.1f, _waterLevelY - bedY);
                _lastPings.Add(new SonarReturnPing { RangeMeters = Mathf.Abs(range), DepthMeters = depth, Intensity01 = 0.85f, Kind = 0 });
            }

            // 2. Query real submerged structures / snags / reefs
            if (_ecosystem != null)
            {
                var structs = _ecosystem.SubmergedStructures;
                for (int i = 0; i < structs.Count; i++)
                {
                    if (TryProjectIntoCone(structs[i], transducerOrigin, fwd, minCos, effectiveRange, out float r, out float d))
                        _lastPings.Add(new SonarReturnPing { RangeMeters = r, DepthMeters = d, Intensity01 = 0.92f, Kind = 1 });
                }

                // 3. Query real Tier-1 Ambient Fish Agents
                var school = _ecosystem.AmbientFish;
                for (int i = 0; i < school.Count; i++)
                {
                    var f = school[i];
                    if (f.PromotedToHero) continue;
                    if (TryProjectIntoCone(f.Position, transducerOrigin, fwd, minCos, effectiveRange, out float r, out float d))
                    {
                        float strength = Mathf.Clamp(0.45f + f.LengthMeters * 0.4f, 0.45f, 1f);
                        _lastPings.Add(new SonarReturnPing { RangeMeters = r, DepthMeters = d, Intensity01 = strength, Kind = 2 });
                        DetectedFishCount++;
                    }
                }

                // 4. Query real Tier-2 Hero Fish
                if (_ecosystem.HasActiveHeroFish)
                {
                    if (TryProjectIntoCone(_ecosystem.HeroPosition, transducerOrigin, fwd, minCos, effectiveRange, out float r, out float d))
                    {
                        _lastPings.Add(new SonarReturnPing { RangeMeters = r, DepthMeters = d, Intensity01 = 1.0f, Kind = 2 });
                        DetectedFishCount++;
                    }
                }
            }

            // 5. Query real Lure position
            if (lureInWater && TryProjectIntoCone(lurePos, transducerOrigin, fwd, minCos, effectiveRange, out float lr, out float ld))
            {
                _lastPings.Add(new SonarReturnPing { RangeMeters = lr, DepthMeters = ld, Intensity01 = 1.0f, Kind = 3 });
            }

            RasterizeToMfdTexture(effectiveRange);
        }

        private bool TryProjectIntoCone(Vector3 worldPos, Vector3 origin, Vector3 fwd, float minCos, float maxRange, out float rangeM, out float depthM)
        {
            rangeM = 0f;
            depthM = Mathf.Max(0f, _waterLevelY - worldPos.y);
            if (worldPos.y > _waterLevelY + 0.25f) return false;

            Vector3 delta = worldPos - origin;
            Vector3 flat = new Vector3(delta.x, 0f, delta.z);
            float dist = flat.magnitude;
            if (dist > maxRange) return false;

            if (_mode != LiveScopeMode.Down && dist > 0.5f)
            {
                float dot = Vector3.Dot(flat / dist, fwd);
                if (dot < minCos) return false;
            }

            rangeM = dist;
            return true;
        }

        private void RasterizeToMfdTexture(float rangeMax)
        {
            Color32 bg = new Color32(6, 15, 28, 255);
            Color32 grid = new Color32(18, 42, 62, 255);

            for (int y = 0; y < _texHeight; y++)
            {
                bool yLine = (y % 32 == 0);
                int row = y * _texWidth;
                for (int x = 0; x < _texWidth; x++)
                {
                    _pixelBuffer[row + x] = (yLine || x % 42 == 0) ? grid : bg;
                }
            }

            for (int i = 0; i < _lastPings.Count; i++)
            {
                var p = _lastPings[i];
                int cx = Mathf.Clamp(Mathf.RoundToInt((p.RangeMeters / Mathf.Max(1f, rangeMax)) * (_texWidth - 1)), 0, _texWidth - 1);
                int cy = Mathf.Clamp(_texHeight - 1 - Mathf.RoundToInt((p.DepthMeters / Mathf.Max(1f, _maxDepthMeters)) * (_texHeight - 1)), 0, _texHeight - 1);

                Color32 col = p.Kind switch
                {
                    3 => new Color32(95, 255, 240, 255),  // Real Lure (Cyan)
                    2 => new Color32(255, 200, 48, 255),  // Real Fish (LiveScope Gold-Amber)
                    1 => new Color32(220, 102, 35, 255),  // Submerged Snag/Reef
                    _ => new Color32(55, 138, 188, 255)   // Bathymetry Contour
                };

                int rad = p.Kind == 2 ? 3 : p.Kind == 3 ? 3 : 2;
                for (int dy = -rad; dy <= rad; dy++)
                {
                    int py = cy + dy;
                    if (py < 0 || py >= _texHeight) continue;
                    for (int dx = -rad; dx <= rad; dx++)
                    {
                        int px = cx + dx;
                        if (px < 0 || px >= _texWidth || dx * dx + dy * dy > rad * rad) continue;
                        _pixelBuffer[py * _texWidth + px] = col;
                    }
                }
            }

            _mfdTexture.SetPixels32(_pixelBuffer);
            _mfdTexture.Apply(false);
        }
    }
}
