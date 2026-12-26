using UnityEngine;

namespace AbyssalHorizon.Character
{
    public enum GroundSurfaceType
    {
        SoilGrass,
        Gravel,
        DryLeaves,
        ShallowWater,
        WoodenDock,
        WetRock
    }

    /// <summary>
    /// Tracks angler Stamina (draining during sprinting, climbing, wading in strong current,
    /// and fighting heavy >20kg fish) and broadcasts continuous NoiseRadius & ShadowProjection
    /// telemetry to nearby Fish AI for realistic stealth stalking.
    /// </summary>
    public sealed class AnglerStealthComponent : MonoBehaviour
    {
        [Header("Stamina Settings")]
        [SerializeField] private float _maxStamina = 100f;
        [SerializeField] private float _sprintDrainPerSec = 14f;
        [SerializeField] private float _climbDrainPerSec = 18f;
        [SerializeField] private float _sidestepCost = 12f;
        [SerializeField] private float _regenPerSec = 16f;
        [SerializeField] private float _regenDelaySec = 0.75f;

        [Header("Live Telemetry (Read-Only)")]
        [SerializeField] private float _currentStamina = 100f;
        [SerializeField] private float _noiseRadiusMeters = 1.5f;
        [SerializeField] private float _shadowProjection01 = 0.4f;
        [SerializeField] private GroundSurfaceType _currentSurface = GroundSurfaceType.SoilGrass;

        private float _regenCooldown;

        public float CurrentStamina => _currentStamina;
        public float MaxStamina => _maxStamina;
        public float StaminaNormalized => _maxStamina > 0f ? _currentStamina / _maxStamina : 0f;
        public float NoiseRadiusMeters => _noiseRadiusMeters;
        public float ShadowProjection01 => _shadowProjection01;
        public GroundSurfaceType CurrentSurface => _currentSurface;

        private void Awake()
        {
            _currentStamina = _maxStamina;
        }

        public bool ConsumeSidestepStamina()
        {
            if (_currentStamina < _sidestepCost) return false;
            _currentStamina = Mathf.Max(0f, _currentStamina - _sidestepCost);
            _regenCooldown = _regenDelaySec;
            return true;
        }

        public void TickTelemetry(
            float dt,
            float horizontalSpeedMps,
            bool isSprinting,
            bool isClimbing,
            bool isCrouching,
            bool isSliding,
            bool isWading,
            float waterCurrentSpeedMps,
            float hookedFishWeightKg,
            float lineTensionKg,
            GroundSurfaceType surface,
            float sunElevationDeg)
        {
            _currentSurface = surface;

            // 1. Stamina Drain / Dynamic Recovery
            float drain = 0f;
            if (isSprinting && horizontalSpeedMps > 0.5f) drain += _sprintDrainPerSec;
            if (isClimbing) drain += _climbDrainPerSec;
            if (isWading && waterCurrentSpeedMps > 0.6f) drain += waterCurrentSpeedMps * 4.5f;
            if (hookedFishWeightKg > 20f && lineTensionKg > 4f)
            {
                float heavyFactor = Mathf.Clamp((hookedFishWeightKg - 15f) / 40f, 0.2f, 2.5f);
                drain += (lineTensionKg * 0.65f) * heavyFactor;
            }

            if (drain > 0f)
            {
                _currentStamina = Mathf.Max(0f, _currentStamina - drain * dt);
                _regenCooldown = _regenDelaySec;
            }
            else
            {
                if (_regenCooldown > 0f)
                    _regenCooldown -= dt;
                else
                {
                    float crouchBonus = isCrouching ? 1.25f : 1.0f;
                    _currentStamina = Mathf.Min(_maxStamina, _currentStamina + _regenPerSec * crouchBonus * dt);
                }
            }

            // 2. Lateral-Line Ground Vibration & Acoustic Noise Radius (meters)
            float surfaceMult = surface switch
            {
                GroundSurfaceType.ShallowWater => 2.15f,
                GroundSurfaceType.WoodenDock => 1.85f,
                GroundSurfaceType.Gravel => 1.45f,
                GroundSurfaceType.DryLeaves => 1.30f,
                GroundSurfaceType.WetRock => 1.10f,
                _ => 1.0f
            };

            float stanceMult = isCrouching ? 0.35f : isSliding ? 1.55f : isSprinting ? 1.90f : 1.0f;
            float targetNoise = (0.8f + horizontalSpeedMps * 2.1f) * surfaceMult * stanceMult;
            _noiseRadiusMeters = Mathf.Lerp(_noiseRadiusMeters, Mathf.Clamp(targetNoise, 0.5f, 28f), 8f * dt);

            // 3. Visual Shadow Projection over clear streams (crouching drastically lowers silhouette!)
            float sunAngleFactor = Mathf.Clamp01(1f - Mathf.Clamp(sunElevationDeg, 10f, 80f) / 90f);
            float heightFactor = isCrouching ? 0.35f : 1.0f;
            float targetShadow = Mathf.Clamp01((0.35f + 0.65f * sunAngleFactor) * heightFactor);
            _shadowProjection01 = Mathf.Lerp(_shadowProjection01, targetShadow, 6f * dt);
        }
    }
}
