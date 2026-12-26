using System;
using System.Collections.Generic;
using UnityEngine;
using AbyssalHorizon.Physics;

namespace AbyssalHorizon.Ecosystem
{
    public enum HeroFishState
    {
        Patrol,
        Investigate,
        Strike,
        HookedFight,
        Spooked,
        Landed,
        Released
    }

    public struct AmbientFishAgent
    {
        public int PoolIndex;
        public string SpeciesId;
        public Vector3 Position;
        public Vector3 Velocity;
        public float WeightKg;
        public float LengthMeters;
        public RareMorphType Morph;
        public float PhaseOffset;
        public float PreferredDepthM;
        public bool PromotedToHero;
        public float PressureMemory; // 0..1 rises when nearby fish are hooked/spooked
    }

    public struct CatchRecord
    {
        public FishSpeciesRecord Species;
        public float WeightKg;
        public float LengthCm;
        public RareMorphType Morph;
        public bool IsIGFATrophy;
        public bool ReleasedWithCircleHookBonus;
        public string MapId;
        public DateTime TimestampUtc;
    }

    /// <summary>
    /// Two-Tier Fish Ecosystem & Hero Fight AI:
    /// - Tier 1: GPU-Instanced Ambient Schools using FishSwimWPO.shader (zero CPU skeletal overhead)
    ///   following depth/thermocline/DO bands and steering away from angler stealth noise/shadows.
    /// - Tier 2: Seamless Hero Pool-Swap when an ambient fish enters lure detection radius.
    ///   Full FSM (Patrol -> Investigate -> Strike -> HookedFight -> Landed/Released) with
    ///   species-specific FightArchetypes (HeadshakeJumper, Tailwalker, ReefDiver, PelagicSprinter,
    ///   BottomRoller, CoverSnagger), real oxygen-debt stamina, Counter-Surge windows, and snag-seeking!
    /// </summary>
    public sealed class TwoTierFishEcosystem : MonoBehaviour
    {
        [Header("Schooling & Pool Settings")]
        [SerializeField] private int _ambientSchoolCount = 140;
        [SerializeField] private float _lureDetectionRadiusM = 14f;

        private FishSpeciesDatabase _db;
        private EcoWeatherSubsystem _eco;
        private FishingPhysicsSubsystem _physics;

        private readonly List<FishSpeciesRecord> _activeBiomeSpecies = new List<FishSpeciesRecord>();
        private readonly List<AmbientFishAgent> _ambientFish = new List<AmbientFishAgent>();
        private readonly List<Vector3> _submergedStructures = new List<Vector3>();
        private readonly List<CatchRecord> _catchHistory = new List<CatchRecord>();

        // GPU Instancing buffers for Tier-1 schools
        private Mesh _schoolFishMesh;
        private Material _schoolFishMaterial;
        private readonly Matrix4x4[] _instanceMatrices = new Matrix4x4[256];
        private readonly Vector4[] _instanceColors = new Vector4[256];
        private readonly float[] _instancePhases = new float[256];
        private MaterialPropertyBlock _mpb;

        // Active Tier-2 Hero Fish (promoted via Pool-Swap)
        private bool _hasHeroFish;
        private int _heroSourceIndex = -1;
        private FishSpeciesRecord _heroSpecies;
        private HeroFishState _heroState = HeroFishState.Patrol;
        private GameObject _heroVisualObj;
        private Vector3 _heroPos;
        private Vector3 _heroVel;
        private float _heroWeightKg;
        private RareMorphType _heroMorph;
        private float _heroStamina01;
        private float _heroOxygenDebt01;
        private float _heroHeadshakeCooldown;
        private float _heroInvestigateTimer;
        private float _heroJumpTimer;

        private float _waterLevelY;
        private Bounds _waterBounds = new Bounds(new Vector3(0f, -6f, 45f), new Vector3(110f, 14f, 95f));
        private Func<Vector3, float> _bedHeightQuery;
        private string _currentMapId = "MAP_001";

        public event Action<CatchRecord> OnFishCaught;
        public event Action<string> OnEcosystemEvent;

        public IReadOnlyList<AmbientFishAgent> AmbientFish => _ambientFish;
        public IReadOnlyList<CatchRecord> CatchHistory => _catchHistory;
        public IReadOnlyList<FishSpeciesRecord> ActiveBiomeSpecies => _activeBiomeSpecies;
        public bool HasActiveHeroFish => _hasHeroFish;
        public HeroFishState HeroState => _heroState;
        public FishSpeciesRecord HeroSpecies => _heroSpecies;
        public Vector3 HeroPosition => _heroPos;
        public float HeroWeightKg => _heroWeightKg;
        public float HeroStamina01 => _heroStamina01;
        public RareMorphType HeroMorph => _heroMorph;
        public IReadOnlyList<Vector3> SubmergedStructures => _submergedStructures;

        public void Initialize(
            FishSpeciesDatabase db,
            EcoWeatherSubsystem eco,
            FishingPhysicsSubsystem physics,
            float waterLevelY,
            Bounds waterBounds,
            Func<Vector3, float> bedHeightQuery)
        {
            _db = db;
            _eco = eco;
            _physics = physics;
            _waterLevelY = waterLevelY;
            _waterBounds = waterBounds;
            _bedHeightQuery = bedHeightQuery;

            _physics.OnLineSnapped += HandleHeroEscaped;
            _physics.OnFishSpitHook += HandleHeroEscaped;

            BuildProceduralFishMeshAndMaterial();
        }

        public void PopulateForBiome(string mapId, string biomeId, List<Vector3> submergedStructures)
        {
            _currentMapId = mapId;
            _submergedStructures.Clear();
            if (submergedStructures != null) _submergedStructures.AddRange(submergedStructures);

            ClearHeroFish();
            _ambientFish.Clear();
            _activeBiomeSpecies.Clear();

            if (_db != null && _db.Count > 0)
            {
                var matched = _db.GetSpeciesForBiome(biomeId);
                if (matched.Count > 0) _activeBiomeSpecies.AddRange(matched);
                else
                {
                    for (int i = 0; i < Mathf.Min(15, _db.Count); i++)
                        _activeBiomeSpecies.Add(_db.AllSpecies[i]);
                }
            }

            if (_activeBiomeSpecies.Count == 0) return;

            int count = Mathf.Min(_ambientSchoolCount, _instanceMatrices.Length);
            for (int i = 0; i < count; i++)
            {
                var sp = _activeBiomeSpecies[i % _activeBiomeSpecies.Count];
                float rx = UnityEngine.Random.Range(_waterBounds.min.x + 6f, _waterBounds.max.x - 6f);
                float rz = UnityEngine.Random.Range(_waterBounds.min.z + 6f, _waterBounds.max.z - 6f);
                float bedY = _bedHeightQuery != null ? _bedHeightQuery(new Vector3(rx, 0f, rz)) : _waterLevelY - 8f;
                float availDepth = Mathf.Max(0.8f, _waterLevelY - bedY);
                float prefDepth = Mathf.Clamp(UnityEngine.Random.Range(sp.depthMinM, Mathf.Min(sp.depthMaxM, availDepth - 0.3f)), 0.4f, availDepth - 0.25f);

                // Realistic log-normal size distribution (most fish moderate, rare trophies near IGFA max)
                float sizeRoll = Mathf.Pow(UnityEngine.Random.value, 2.4f);
                float weightKg = Mathf.Lerp(Mathf.Max(0.4f, sp.maxIGFAWeightKg * 0.08f), sp.maxIGFAWeightKg * 0.92f, sizeRoll);
                float lengthM = Mathf.Clamp(sp.EstimateLengthCm(weightKg) * 0.01f, 0.28f, 2.4f);

                _ambientFish.Add(new AmbientFishAgent
                {
                    PoolIndex = i,
                    SpeciesId = sp.id,
                    Position = new Vector3(rx, _waterLevelY - prefDepth, rz),
                    Velocity = Quaternion.Euler(0f, UnityEngine.Random.Range(0f, 360f), 0f) * Vector3.forward * UnityEngine.Random.Range(0.7f, 1.8f),
                    WeightKg = weightKg,
                    LengthMeters = lengthM,
                    Morph = sp.RollMorph(),
                    PhaseOffset = UnityEngine.Random.Range(0f, 6.28f),
                    PreferredDepthM = prefDepth,
                    PromotedToHero = false,
                    PressureMemory = 0f
                });
            }

            OnEcosystemEvent?.Invoke($"Ecosystem populated: {_ambientFish.Count} spatial fish across {_activeBiomeSpecies.Count} species ({biomeId}).");
        }

        public void TickEcosystem(float dt, Vector3 anglerPos, float anglerNoiseRadius, float anglerShadow01)
        {
            if (_ambientFish.Count == 0 || _physics == null) return;

            bool lureActiveInWater = _physics.Phase == AnglingPhase.LureInWater || _physics.Phase == AnglingPhase.BiteWindow;
            Vector3 lurePos = _physics.LurePosition;
            Vector2 currentXZ = _eco != null ? _eco.SampleCurrentXZ(lurePos) : Vector2.zero;

            // 1. Update Tier-1 Ambient Schools & check for Tier-2 Hero Pool-Swap promotion
            int renderCount = 0;
            for (int i = 0; i < _ambientFish.Count; i++)
            {
                var f = _ambientFish[i];
                if (f.PromotedToHero) continue;

                // Cool down fishing pressure memory slowly over time
                f.PressureMemory = Mathf.Max(0f, f.PressureMemory - 0.015f * dt);

                // Avoid angler footsteps/shadow if within stealth NoiseRadius!
                Vector3 toAngler = f.Position - anglerPos;
                float distToAngler = toAngler.magnitude;
                if (distToAngler < anglerNoiseRadius * (0.75f + anglerShadow01 * 0.5f))
                {
                    Vector3 fleeDir = new Vector3(toAngler.x, 0f, toAngler.z).normalized;
                    f.Velocity = Vector3.Lerp(f.Velocity, fleeDir * 3.8f, 4f * dt);
                    f.PressureMemory = Mathf.Clamp01(f.PressureMemory + 0.35f * dt);
                }
                else
                {
                    // Gentle ecological cruising + current drift + soft bounds keeping
                    Vector3 wander = Quaternion.Euler(0f, Mathf.Sin(Time.time * 0.45f + f.PhaseOffset) * 28f * dt, 0f) * f.Velocity;
                    Vector3 desired = wander.normalized * 1.15f + new Vector3(currentXZ.x, 0f, currentXZ.y) * 0.25f;

                    if (!_waterBounds.Contains(new Vector3(f.Position.x, _waterBounds.center.y, f.Position.z)))
                    {
                        Vector3 backToCenter = (_waterBounds.center - f.Position);
                        backToCenter.y = 0f;
                        desired = backToCenter.normalized * 1.8f;
                    }
                    f.Velocity = Vector3.Lerp(f.Velocity, desired, 2.2f * dt);
                }

                f.Position += f.Velocity * dt;
                float bedY = _bedHeightQuery != null ? _bedHeightQuery(f.Position) : _waterLevelY - 8f;
                float targetY = Mathf.Clamp(_waterLevelY - f.PreferredDepthM, bedY + 0.35f, _waterLevelY - 0.25f);
                f.Position.y = Mathf.Lerp(f.Position.y, targetY, 2f * dt);

                // Check Tier-1 -> Tier-2 Hero Pool-Swap Promotion!
                if (!_hasHeroFish && lureActiveInWater && f.PressureMemory < 0.6f)
                {
                    float distToLure = Vector3.Distance(f.Position, lurePos);
                    if (distToLure <= _lureDetectionRadiusM)
                    {
                        var sp = _db?.GetById(f.SpeciesId);
                        if (sp != null)
                        {
                            float activity = _eco != null ? _eco.ComputeFeedingActivityMultiplier(sp, _waterLevelY - f.Position.y) : 1f;
                            float lureMatch = sp.PrefersLure(_physics.ActiveLoadout.Lure.LureType.ToString()) ? 1.35f : 0.72f;
                            float lineVis = LineAndHookPhysics.ComputeLineVisibility(_physics.ActiveLoadout.Line, _eco != null ? _eco.Turbidity01 : 0.3f);
                            float curiosity = activity * lureMatch * (0.5f + _physics.PresentationScore01 * 0.8f) * (1.15f - lineVis * sp.sensory.vision * 0.55f);

                            if (curiosity > 0.68f)
                            {
                                f.PromotedToHero = true;
                                _ambientFish[i] = f;
                                PromoteToHeroFish(i, f, sp);
                                continue;
                            }
                        }
                    }
                }

                _ambientFish[i] = f;

                // Queue into GPU Instanced WPO batch
                if (renderCount < _instanceMatrices.Length)
                {
                    Quaternion rot = f.Velocity.sqrMagnitude > 0.01f ? Quaternion.LookRotation(f.Velocity.normalized, Vector3.up) : Quaternion.identity;
                    Vector3 scale = new Vector3(f.LengthMeters * 0.24f, f.LengthMeters * 0.32f, f.LengthMeters);
                    _instanceMatrices[renderCount] = Matrix4x4.TRS(f.Position, rot, scale);
                    _instanceColors[renderCount] = GetMorphTint(f.Morph);
                    _instancePhases[renderCount] = f.PhaseOffset;
                    renderCount++;
                }
            }

            // Render entire Tier-1 ambient school in 1 GPU Instanced draw call!
            if (renderCount > 0 && _schoolFishMesh != null && _schoolFishMaterial != null)
            {
                _mpb.SetVectorArray("_FishTint", _instanceColors);
                _mpb.SetFloatArray("_PhaseOffset", _instancePhases);
                Graphics.DrawMeshInstanced(_schoolFishMesh, 0, _schoolFishMaterial, _instanceMatrices, renderCount, _mpb);
            }

            // 2. Tick Active Tier-2 Hero Fish FSM
            if (_hasHeroFish)
                TickHeroFish(dt, anglerPos, anglerNoiseRadius, lurePos);
        }

        private void PromoteToHeroFish(int poolIdx, in AmbientFishAgent agent, FishSpeciesRecord sp)
        {
            _hasHeroFish = true;
            _heroSourceIndex = poolIdx;
            _heroSpecies = sp;
            _heroState = HeroFishState.Investigate;
            _heroPos = agent.Position;
            _heroVel = agent.Velocity;
            _heroWeightKg = agent.WeightKg;
            _heroMorph = agent.Morph;
            _heroStamina01 = 1.0f;
            _heroOxygenDebt01 = 0f;
            _heroInvestigateTimer = 0f;
            _heroHeadshakeCooldown = 2.2f;
            _heroJumpTimer = 0f;

            if (_heroVisualObj == null)
            {
                _heroVisualObj = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                _heroVisualObj.name = "Tier2_HeroFishActor";
                Destroy(_heroVisualObj.GetComponent<Collider>());
                var mf = _heroVisualObj.GetComponent<MeshFilter>();
                if (mf != null && _schoolFishMesh != null) mf.sharedMesh = _schoolFishMesh;
                var mr = _heroVisualObj.GetComponent<MeshRenderer>();
                if (mr != null && _schoolFishMaterial != null) mr.sharedMaterial = _schoolFishMaterial;
            }
            _heroVisualObj.SetActive(true);
            float len = agent.LengthMeters;
            _heroVisualObj.transform.localScale = new Vector3(len * 0.28f, len * 0.36f, len * 1.15f);
            _heroVisualObj.transform.position = _heroPos;

            OnEcosystemEvent?.Invoke($"Hero Fish investigating lure: {sp.commonNameVI} ({sp.commonNameEN}, ~{_heroWeightKg:F1} kg)");
        }

        private void TickHeroFish(float dt, Vector3 anglerPos, float anglerNoiseRadius, Vector3 lurePos)
        {
            switch (_heroState)
            {
                case HeroFishState.Investigate:
                {
                    if (_physics.Phase != AnglingPhase.LureInWater)
                    {
                        DemoteHeroToAmbient(false);
                        return;
                    }

                    // Spook check from noisy angler
                    if (Vector3.Distance(_heroPos, anglerPos) < anglerNoiseRadius * 0.85f)
                    {
                        OnEcosystemEvent?.Invoke($"{_heroSpecies.commonNameVI} spooked by footsteps/shadow!");
                        DemoteHeroToAmbient(true);
                        return;
                    }

                    Vector3 toLure = lurePos - _heroPos;
                    float dist = toLure.magnitude;
                    _heroVel = Vector3.Lerp(_heroVel, toLure.normalized * 2.4f, 4f * dt);
                    _heroPos += _heroVel * dt;
                    _heroInvestigateTimer += dt;

                    if (dist < 1.15f)
                    {
                        // Evaluate strike decision based on Presentation Score & Line Visibility
                        float lineVis = LineAndHookPhysics.ComputeLineVisibility(_physics.ActiveLoadout.Line, _eco != null ? _eco.Turbidity01 : 0.3f);
                        float strikeScore = _physics.PresentationScore01 + (1f - lineVis * _heroSpecies.sensory.vision * 0.5f);
                        if (strikeScore > 0.72f || _heroInvestigateTimer > 3.5f)
                        {
                            _heroState = HeroFishState.Strike;
                            _physics.NotifyFishBite(_heroPos);
                            OnEcosystemEvent?.Invoke($"STRIKE! {_heroSpecies.commonNameVI} ({_heroWeightKg:F1} kg) took the bait!");
                        }
                    }
                    else if (dist > _lureDetectionRadiusM * 1.8f || _heroInvestigateTimer > 9f)
                    {
                        DemoteHeroToAmbient(false);
                        return;
                    }
                    break;
                }

                case HeroFishState.Strike:
                {
                    if (_physics.Phase == AnglingPhase.FishHooked)
                    {
                        _heroState = HeroFishState.HookedFight;
                        OnEcosystemEvent?.Invoke($"FISH ON! {_heroSpecies.commonNameVI} — {_heroSpecies.fightArchetype} fight!");
                    }
                    else if (_physics.Phase != AnglingPhase.BiteWindow)
                    {
                        DemoteHeroToAmbient(true);
                        return;
                    }
                    else
                    {
                        _heroPos = Vector3.Lerp(_heroPos, lurePos, 6f * dt);
                    }
                    break;
                }

                case HeroFishState.HookedFight:
                {
                    if (_physics.Phase != AnglingPhase.FishHooked)
                    {
                        DemoteHeroToAmbient(true);
                        return;
                    }

                    SimulateHeroFight(dt, anglerPos);
                    break;
                }
            }

            if (_heroVisualObj != null)
            {
                _heroVisualObj.transform.position = _heroPos;
                if (_heroVel.sqrMagnitude > 0.05f)
                    _heroVisualObj.transform.rotation = Quaternion.Slerp(_heroVisualObj.transform.rotation, Quaternion.LookRotation(_heroVel.normalized, Vector3.up), 8f * dt);
            }
        }

        private void SimulateHeroFight(float dt, Vector3 anglerPos)
        {
            Vector3 fromAngler = _heroPos - anglerPos;
            float distToAngler = fromAngler.magnitude;
            Vector3 awayDir = new Vector3(fromAngler.x, 0f, fromAngler.z).normalized;
            if (awayDir.sqrMagnitude < 0.01f) awayDir = Vector3.forward;

            // Real biological oxygen-debt stamina drain (NO fake timers!)
            float dragWork = Mathf.Max(0.4f, _physics.LineTensionKg / Mathf.Max(1.5f, _heroWeightKg * 0.45f));
            _heroOxygenDebt01 = Mathf.Clamp01(_heroOxygenDebt01 + dragWork * 0.042f * dt);
            _heroStamina01 = Mathf.Clamp01(1f - _heroOxygenDebt01);

            // Archetype-specific fighting vector & Counter-Surge headshake / tailwalk events
            Vector3 fightDir = awayDir;
            float burstMult = 1.0f;
            bool triggerHeadshake = false;
            bool rubbingStructure = false;

            _heroHeadshakeCooldown -= dt;
            string arch = _heroSpecies.fightArchetype ?? "HeadshakeJumper";

            if (arch == "ReefDiver" || arch == "CoverSnagger")
            {
                // Intelligent pathing toward nearest submerged snag / coral reef!
                if (TryGetNearestStructure(_heroPos, out Vector3 snagPos, out float snagDist))
                {
                    if (snagDist < 24f)
                        fightDir = (snagPos - _heroPos).normalized;
                    if (snagDist < 2.2f)
                        rubbingStructure = true;
                }
                fightDir.y = -0.35f;
                burstMult = 1.25f;
            }
            else if (arch == "PelagicSprinter")
            {
                // Blistering long runs stripping spool!
                fightDir = Quaternion.Euler(0f, Mathf.Sin(Time.time * 0.9f) * 28f, 0f) * awayDir;
                burstMult = 1.45f;
            }
            else if (arch == "BottomRoller")
            {
                // Hugs deep bed using heavy body mass & current
                fightDir = (awayDir + Vector3.down * 0.45f).normalized;
                burstMult = 1.15f;
            }
            else if (arch == "HeadshakeJumper" || arch == "Tailwalker")
            {
                fightDir = Quaternion.Euler(0f, Mathf.Sin(Time.time * 2.1f) * 52f, 0f) * awayDir;
                if (_heroHeadshakeCooldown <= 0f && _heroStamina01 > 0.22f)
                {
                    triggerHeadshake = true;
                    _heroJumpTimer = 0.85f;
                    _heroHeadshakeCooldown = UnityEngine.Random.Range(4.0f, 6.8f);
                }
            }

            if (_heroHeadshakeCooldown <= 0f && !triggerHeadshake && _heroStamina01 > 0.25f)
            {
                triggerHeadshake = true;
                _heroHeadshakeCooldown = UnityEngine.Random.Range(5.0f, 8.0f);
            }

            // Compute real hydrodynamic pull force (Newtons) from fish mass, burst, and remaining stamina
            float baseForceN = Mathf.Clamp(_heroWeightKg * 6.8f, 18f, 260f);
            float pullForceN = baseForceN * burstMult * Mathf.Lerp(0.28f, 1.15f, _heroStamina01);

            // Net motion: fish runs when pull > tension, angler reels fish in when exhausted or out-pulled
            float anglerPullN = _physics.LineTensionKg * 9.80665f;
            float netSpeed = (pullForceN - anglerPullN * 0.88f) * 0.045f;
            Vector3 desiredVel = netSpeed >= 0f
                ? fightDir * Mathf.Clamp(netSpeed + 0.8f, 0.5f, 8.5f)
                : (-awayDir * Mathf.Clamp(-netSpeed + 1.1f, 0.8f, 4.2f));

            // Dramatic breach / tailwalk jump arc!
            if (_heroJumpTimer > 0f)
            {
                _heroJumpTimer -= dt;
                desiredVel.y = Mathf.Sin((_heroJumpTimer / 0.85f) * Mathf.PI) * 5.2f;
            }

            _heroVel = Vector3.Lerp(_heroVel, desiredVel, 5f * dt);
            _heroPos += _heroVel * dt;

            float bedY = _bedHeightQuery != null ? _bedHeightQuery(_heroPos) : _waterLevelY - 8f;
            float maxY = _heroJumpTimer > 0f ? _waterLevelY + 2.2f : _waterLevelY - 0.15f;
            _heroPos.y = Mathf.Clamp(_heroPos.y, bedY + 0.25f, maxY);

            _physics.UpdateHookedFishForce(_heroPos, pullForceN, triggerHeadshake, rubbingStructure);

            // Landing check: brought within landing net range (< 3.0m) and exhausted enough (< 30% stamina)
            if (distToAngler < 3.2f && _heroStamina01 < 0.35f)
            {
                var record = new CatchRecord
                {
                    Species = _heroSpecies,
                    WeightKg = _heroWeightKg,
                    LengthCm = _heroSpecies.EstimateLengthCm(_heroWeightKg),
                    Morph = _heroMorph,
                    IsIGFATrophy = _heroWeightKg >= _heroSpecies.maxIGFAWeightKg * 0.70f,
                    ReleasedWithCircleHookBonus = _physics.ActiveLoadout.Lure.Hook.HookType == HookType.CircleHook,
                    MapId = _currentMapId,
                    TimestampUtc = DateTime.UtcNow
                };
                _catchHistory.Add(record);
                OnFishCaught?.Invoke(record);
                OnEcosystemEvent?.Invoke($"LANDED! {record.Species.commonNameVI} — {record.WeightKg:F2} kg ({record.LengthCm:F0} cm) [{record.Morph}]!");
                _physics.CompleteCatchAndReset();
                DemoteHeroToAmbient(true);
            }
        }

        private bool TryGetNearestStructure(Vector3 pos, out Vector3 nearest, out float bestDist)
        {
            nearest = Vector3.zero;
            bestDist = float.MaxValue;
            for (int i = 0; i < _submergedStructures.Count; i++)
            {
                float d = Vector3.Distance(pos, _submergedStructures[i]);
                if (d < bestDist)
                {
                    bestDist = d;
                    nearest = _submergedStructures[i];
                }
            }
            return bestDist < float.MaxValue;
        }

        private void HandleHeroEscaped()
        {
            if (_hasHeroFish)
                DemoteHeroToAmbient(true);
        }

        private void DemoteHeroToAmbient(bool addPressure)
        {
            if (_hasHeroFish && _heroSourceIndex >= 0 && _heroSourceIndex < _ambientFish.Count)
            {
                var a = _ambientFish[_heroSourceIndex];
                a.PromotedToHero = false;
                a.Position = new Vector3(_heroPos.x, Mathf.Min(_heroPos.y, _waterLevelY - 1.2f), _heroPos.z);
                a.PressureMemory = addPressure ? 1.0f : a.PressureMemory;
                _ambientFish[_heroSourceIndex] = a;
            }
            ClearHeroFish();
        }

        private void ClearHeroFish()
        {
            _hasHeroFish = false;
            _heroSourceIndex = -1;
            _heroSpecies = null;
            _heroState = HeroFishState.Patrol;
            if (_heroVisualObj != null) _heroVisualObj.SetActive(false);
        }

        private static Vector4 GetMorphTint(RareMorphType morph)
        {
            return morph switch
            {
                RareMorphType.Albino => new Vector4(1.0f, 0.96f, 0.88f, 1f),
                RareMorphType.Melanistic => new Vector4(0.18f, 0.20f, 0.24f, 1f),
                RareMorphType.Xanthic => new Vector4(1.0f, 0.82f, 0.20f, 1f),
                RareMorphType.LegendaryScarred => new Vector4(0.95f, 0.52f, 0.25f, 1f),
                _ => new Vector4(0.55f, 0.78f, 0.76f, 1f)
            };
        }

        private void BuildProceduralFishMeshAndMaterial()
        {
            // Clean streamlined fish silhouette with Red vertex color gradient (0.0 nose -> 1.0 tail) for WPO shader!
            _schoolFishMesh = new Mesh { name = "ProceduralFishWPO" };
            Vector3[] verts =
            {
                new Vector3(0f, 0f, 0.50f),      // 0 Nose
                new Vector3(0f, 0.22f, 0.12f),   // 1 Dorsal
                new Vector3(0f, -0.18f, 0.12f),  // 2 Belly
                new Vector3(0.18f, 0f, 0.10f),   // 3 Right flank
                new Vector3(-0.18f, 0f, 0.10f),  // 4 Left flank
                new Vector3(0f, 0.08f, -0.30f),  // 5 Peduncle top
                new Vector3(0f, -0.08f, -0.30f), // 6 Peduncle bottom
                new Vector3(0f, 0.24f, -0.52f),  // 7 Tail upper lobe
                new Vector3(0f, -0.22f, -0.52f)  // 8 Tail lower lobe
            };
            Color[] colors = new Color[verts.Length];
            for (int i = 0; i < verts.Length; i++)
            {
                float grad = Mathf.Clamp01((0.50f - verts[i].z) / 1.02f); // 0 nose -> 1 tail
                colors[i] = new Color(grad, 0f, 0f, 1f);
            }
            int[] tris =
            {
                0,1,3, 0,3,2, 0,4,1, 0,2,4,
                1,5,3, 3,5,6, 3,6,2,
                1,4,5, 4,6,5, 4,2,6,
                5,7,6, 6,7,8,
                5,6,7, 6,8,7
            };
            _schoolFishMesh.vertices = verts;
            _schoolFishMesh.colors = colors;
            _schoolFishMesh.triangles = tris;
            _schoolFishMesh.RecalculateNormals();
            _schoolFishMesh.RecalculateBounds();

            Shader wpo = Shader.Find("AbyssalHorizon/FishSwimWPO") ?? Shader.Find("HDRP/Lit") ?? Shader.Find("Standard");
            _schoolFishMaterial = new Material(wpo) { enableInstancing = true };
            _mpb = new MaterialPropertyBlock();
        }
    }
}
