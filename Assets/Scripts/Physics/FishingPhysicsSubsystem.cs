using System;
using UnityEngine;

namespace AbyssalHorizon.Physics
{
    public enum AnglingPhase
    {
        Idle,
        ChargingCast,
        LureInFlight,
        LureInWater,
        BiteWindow,
        FishHooked,
        Landing
    }

    /// <summary>
    /// Deterministic 120 Hz fixed-timestep Fishing Physics Subsystem coordinating:
    /// - RodElasticaSolver (N=40)
    /// - AerodynamicCastSolver & BaitcasterBrakeSolver
    /// - SpoolDepletionSolver (IPT, Effective Drag, Overheat)
    /// - Lure 3D water kinematics & real-time Presentation Score
    /// - Line tension, abrasion, knot limits & Counter-Surge shock absorption.
    /// </summary>
    public sealed class FishingPhysicsSubsystem : MonoBehaviour
    {
        public const float FixedPhysicsDt = 1f / 120f;

        [Header("Active Tackle Loadout")]
        [SerializeField] private int _activeSlotIndex;
        private TackleLoadout[] _slots;

        [Header("Live Runtime Telemetry (Read-Only)")]
        [SerializeField] private AnglingPhase _phase = AnglingPhase.Idle;
        [SerializeField] private float _castCharge01;
        [SerializeField] private float _lineTensionKg;
        [SerializeField] private float _presentationScore01;
        [SerializeField] private float _abrasionWear01;
        [SerializeField] private bool _counterSurgeWindowActive;
        [SerializeField] private float _counterSurgeTimer;
        [SerializeField] private string _lastPhysicsEvent = "Ready to cast.";

        private readonly RodElasticaSolver _elastica = new RodElasticaSolver();
        private readonly BaitcasterBrakeSolver _baitcaster = new BaitcasterBrakeSolver();
        private readonly SpoolDepletionSolver _spool = new SpoolDepletionSolver();

        private RodElasticaSolver.ElasticaResult _lastElastica;
        private SpoolDepletionSolver.SpoolState _lastSpoolState;

        private Vector3 _lurePosition;
        private Vector3 _lureVelocity;
        private float _paidOutLineMeters;
        private float _remainingLineMeters;
        private float _accumulator;
        private float _twitchCadenceTimer;
        private float _pauseTimer;
        private float _hookedFishPullForceNewtons;
        private Vector3 _hookedFishPosition;
        private bool _isReeling;
        private bool _isPumpingRod;
        private float _waterLevelY;
        private Vector3 _windWorldMps = new Vector3(1.5f, 0f, -3.2f);
        private Vector2 _waterCurrentXZ = new Vector2(0.35f, 0.1f);

        public event Action<string> OnPhysicsNotification;
        public event Action<float> OnCounterSurgeWindowTriggered;
        public event Action OnLineSnapped;
        public event Action OnFishSpitHook;

        public TackleLoadout ActiveLoadout => _slots[_activeSlotIndex];
        public TackleLoadout[] AllSlots => _slots;
        public int ActiveSlotIndex => _activeSlotIndex;
        public AnglingPhase Phase => _phase;
        public float CastCharge01 => _castCharge01;
        public float LineTensionKg => _lineTensionKg;
        public float PresentationScore01 => _presentationScore01;
        public float AbrasionWear01 => _abrasionWear01;
        public bool CounterSurgeWindowActive => _counterSurgeWindowActive;
        public float CounterSurgeRemainingTime => _counterSurgeTimer;
        public Vector3 LurePosition => _lurePosition;
        public Vector3 LureVelocity => _lureVelocity;
        public float PaidOutLineMeters => _paidOutLineMeters;
        public RodElasticaSolver.ElasticaResult LastElastica => _lastElastica;
        public SpoolDepletionSolver.SpoolState LastSpoolState => _lastSpoolState;
        public string LastPhysicsEvent => _lastPhysicsEvent;
        public Vector3 WindWorldMps => _windWorldMps;

        private void Awake()
        {
            _slots = TacklePresets.CreateDefaultFourSlots();
            EquipSlot(0);
        }

        public void EquipSlot(int slotIndex)
        {
            if (_slots == null || _slots.Length == 0)
                _slots = TacklePresets.CreateDefaultFourSlots();

            _activeSlotIndex = Mathf.Clamp(slotIndex, 0, _slots.Length - 1);
            _remainingLineMeters = _slots[_activeSlotIndex].Reel.LineCapacityMeters;
            _paidOutLineMeters = 0f;
            _abrasionWear01 = 0f;
            _lineTensionKg = 0f;
            _phase = AnglingPhase.Idle;
            _spool.ResetThermal();
            _lastSpoolState = SpoolDepletionSolver.Evaluate(_slots[_activeSlotIndex].Reel, _remainingLineMeters);
            EmitEvent($"Equipped {_slots[_activeSlotIndex].SlotName}");
        }

        public void SetEnvironmentVectors(float waterLevelY, Vector3 windMps, Vector2 currentXZ)
        {
            _waterLevelY = waterLevelY;
            _windWorldMps = windMps;
            _waterCurrentXZ = currentXZ;
        }

        public void AdjustDrag(float deltaNormalized)
        {
            var slot = _slots[_activeSlotIndex];
            slot.Reel.DragSettingNormalized = Mathf.Clamp(slot.Reel.DragSettingNormalized + deltaNormalized, 0.05f, 1.0f);
            _slots[_activeSlotIndex] = slot;
            _lastSpoolState = SpoolDepletionSolver.Evaluate(slot.Reel, _remainingLineMeters, _spool.DragTemperatureC);
        }

        public void AdjustBaitcasterBrake(float deltaNormalized)
        {
            var slot = _slots[_activeSlotIndex];
            slot.Reel.BrakeDial = Mathf.Clamp01(slot.Reel.BrakeDial + deltaNormalized);
            _slots[_activeSlotIndex] = slot;
        }

        public void BeginChargeCast()
        {
            if (_phase != AnglingPhase.Idle) return;
            _phase = AnglingPhase.ChargingCast;
            _castCharge01 = 0f;
        }

        /// <summary>Naraka-style Focus Cancel (C or Shift while charging cast).</summary>
        public void CancelChargeCast()
        {
            if (_phase != AnglingPhase.ChargingCast) return;
            _phase = AnglingPhase.Idle;
            _castCharge01 = 0f;
            EmitEvent("Focus Cast Cancelled.");
        }

        public void ReleaseCast(Vector3 rodTipPos, Vector3 aimForward, float elevationDeg)
        {
            if (_phase != AnglingPhase.ChargingCast) return;

            var loadout = ActiveLoadout;
            float powerSpeed = Mathf.Lerp(10f, 34f, Mathf.Clamp01(_castCharge01));
            float massFactor = Mathf.Clamp(18f / Mathf.Max(3f, loadout.Lure.MassGrams), 0.72f, 1.18f);
            float launchSpeed = powerSpeed * massFactor;

            Vector3 flatFwd = new Vector3(aimForward.x, 0f, aimForward.z);
            if (flatFwd.sqrMagnitude < 1e-5f) flatFwd = Vector3.forward;
            flatFwd.Normalize();

            float rad = Mathf.Clamp(elevationDeg, 8f, 50f) * Mathf.Deg2Rad;
            _lurePosition = rodTipPos;
            _lureVelocity = flatFwd * (launchSpeed * Mathf.Cos(rad)) + Vector3.up * (launchSpeed * Mathf.Sin(rad));
            _paidOutLineMeters = 0.5f;
            _remainingLineMeters = loadout.Reel.LineCapacityMeters;
            _baitcaster.Reset(launchSpeed, loadout.Reel, loadout.Reel.FullSpoolDiameterMm);
            _phase = AnglingPhase.LureInFlight;
            _castCharge01 = 0f;

            EmitEvent($"Cast launched ({launchSpeed:F1} m/s @ {elevationDeg:F0}°, wind {_windWorldMps.magnitude:F1} m/s).");
        }

        public void SetRetrieveInput(bool reeling, bool twitchPulse, bool rodPump)
        {
            _isReeling = reeling;
            _isPumpingRod = rodPump;

            if (twitchPulse && _phase == AnglingPhase.LureInWater)
            {
                _twitchCadenceTimer = 0.35f;
                _pauseTimer = 0f;
                // Reward rhythmic twitching / walk-the-dog / popper chug
                _presentationScore01 = Mathf.Clamp01(_presentationScore01 + 0.24f);
            }
        }

        public void NotifyFishBite(Vector3 fishPos)
        {
            if (_phase != AnglingPhase.LureInWater) return;
            _phase = AnglingPhase.BiteWindow;
            _hookedFishPosition = fishPos;
            EmitEvent("BITE! Strike RMB (J-Hook) or reel steady (Circle Hook)!");
        }

        public bool AttemptHookset(bool hardStrikeRMB)
        {
            if (_phase != AnglingPhase.BiteWindow) return false;
            var loadout = ActiveLoadout;
            var eval = LineAndHookPhysics.EvaluateHookset(
                loadout.Lure.Hook,
                hardStrikeRMB,
                _lineTensionKg,
                _lastElastica.ShockDampingFactor,
                loadout.Line);

            EmitEvent(eval.feedback);
            if (eval.hooked)
            {
                _phase = AnglingPhase.FishHooked;
                return true;
            }

            _phase = AnglingPhase.LureInWater;
            return false;
        }

        public void UpdateHookedFishForce(Vector3 fishWorldPos, float pullForceNewtons, bool triggerHeadshakeWindow, bool rubbingStructure)
        {
            _hookedFishPosition = fishWorldPos;
            _hookedFishPullForceNewtons = pullForceNewtons;

            if (rubbingStructure)
            {
                float wearRate = ActiveLoadout.Line.LeaderMaterial == LeaderMaterial.WireTitanium ? 0.005f : 0.08f;
                _abrasionWear01 = Mathf.Clamp01(_abrasionWear01 + wearRate * FixedPhysicsDt);
            }

            if (triggerHeadshakeWindow && !_counterSurgeWindowActive)
            {
                _counterSurgeWindowActive = true;
                _counterSurgeTimer = 0.65f; // Crisp Naraka-style reflex window!
                OnCounterSurgeWindowTriggered?.Invoke(_counterSurgeTimer);
                EmitEvent("COUNTER-SURGE! Press [E / Mouse4] to Bow-to-the-Fish!");
            }
        }

        /// <summary>Dedicated single-key Counter-Surge / Bow-to-the-Fish reflex (E / Mouse4).</summary>
        public bool TriggerCounterSurge()
        {
            if (_phase != AnglingPhase.FishHooked || !_counterSurgeWindowActive)
                return false;

            _counterSurgeWindowActive = false;
            _counterSurgeTimer = 0f;
            _lineTensionKg *= 0.62f; // Absorbs violent shock spike!
            EmitEvent("PERFECT COUNTER-SURGE! Shock absorbed — hook stays locked!");
            return true;
        }

        public void CompleteCatchAndReset()
        {
            _phase = AnglingPhase.Idle;
            _paidOutLineMeters = 0f;
            _remainingLineMeters = ActiveLoadout.Reel.LineCapacityMeters;
            _lineTensionKg = 0f;
            _counterSurgeWindowActive = false;
            _hookedFishPullForceNewtons = 0f;
        }

        public void StepSimulation(float deltaTime, Vector3 rodButtWorldPos, Quaternion rodButtWorldRot, float thumbFeather01, float waterBedYAtLure)
        {
            _accumulator = Mathf.Min(_accumulator + deltaTime, 0.1f);
            while (_accumulator >= FixedPhysicsDt)
            {
                FixedStep120Hz(rodButtWorldPos, rodButtWorldRot, thumbFeather01, waterBedYAtLure);
                _accumulator -= FixedPhysicsDt;
            }
        }

        private void FixedStep120Hz(Vector3 rodButtPos, Quaternion rodButtRot, float thumbFeather01, float waterBedYAtLure)
        {
            var loadout = ActiveLoadout;
            Vector3 rodTipApprox = rodButtPos + rodButtRot * (Vector3.forward * loadout.Rod.LengthMeters);

            switch (_phase)
            {
                case AnglingPhase.ChargingCast:
                    _castCharge01 = Mathf.Clamp01(_castCharge01 + FixedPhysicsDt * 0.95f);
                    // Back-loading elastica curve during focus cast charge
                    Vector3 chargeForce = rodButtRot * (Vector3.back * (_castCharge01 * 28f) + Vector3.down * (_castCharge01 * 18f));
                    _lastElastica = _elastica.Solve(loadout.Rod, rodButtPos, rodButtRot, chargeForce);
                    _lurePosition = _lastElastica.TipWorldPosition + Vector3.down * 0.35f;
                    break;

                case AnglingPhase.LureInFlight:
                    StepLureInFlight(loadout, rodTipApprox, thumbFeather01);
                    _lastElastica = _elastica.Solve(loadout.Rod, rodButtPos, rodButtRot, Vector3.down * 1.5f);
                    break;

                case AnglingPhase.LureInWater:
                case AnglingPhase.BiteWindow:
                    StepLureInWater(loadout, rodTipApprox, waterBedYAtLure);
                    Vector3 waterDragVec = (_lurePosition - rodTipApprox).normalized * (_lineTensionKg * 9.80665f);
                    _lastElastica = _elastica.Solve(loadout.Rod, rodButtPos, rodButtRot, waterDragVec);
                    break;

                case AnglingPhase.FishHooked:
                    StepHookedFight(loadout, rodButtPos, rodButtRot, rodTipApprox);
                    break;

                default:
                    _lurePosition = rodTipApprox + Vector3.down * 0.45f;
                    _lineTensionKg = Mathf.MoveTowards(_lineTensionKg, 0f, 15f * FixedPhysicsDt);
                    _lastElastica = _elastica.Solve(loadout.Rod, rodButtPos, rodButtRot, Vector3.down * (loadout.Lure.MassGrams * 0.00981f));
                    break;
            }
        }

        private void StepLureInFlight(in TackleLoadout loadout, Vector3 rodTipPos, float thumbFeather01)
        {
            float massKg = Mathf.Max(0.001f, loadout.Lure.MassGrams * 0.001f);
            float areaM2 = Mathf.Max(0.00002f, loadout.Lure.FrontalAreaCm2 * 0.0001f);
            Vector3 vRel = _lureVelocity - _windWorldMps;
            float vRelMag = vRel.magnitude;

            Vector3 drag = -0.5f * AerodynamicCastSolver.AirDensityKgM3 * loadout.Lure.DragCoefficient * areaM2 * vRelMag * vRel;
            var brakeOut = _baitcaster.Step(loadout.Reel, _lastSpoolState.CurrentDiameterMm, _lureVelocity.magnitude, thumbFeather01, FixedPhysicsDt);

            Vector3 lineBackDir = (rodTipPos - _lurePosition);
            Vector3 backForce = lineBackDir.sqrMagnitude > 1e-4f ? lineBackDir.normalized * brakeOut.LineBackTensionNewtons : Vector3.zero;

            Vector3 accel = (drag + backForce) / massKg + Vector3.down * AerodynamicCastSolver.GravityMps2;
            _lureVelocity += accel * FixedPhysicsDt;
            Vector3 nextPos = _lurePosition + _lureVelocity * FixedPhysicsDt;

            float segLen = (nextPos - _lurePosition).magnitude;
            _paidOutLineMeters += segLen;
            _remainingLineMeters = Mathf.Max(0f, loadout.Reel.LineCapacityMeters - _paidOutLineMeters);
            _lastSpoolState = SpoolDepletionSolver.Evaluate(loadout.Reel, _remainingLineMeters, _spool.DragTemperatureC);
            _lurePosition = nextPos;

            if (_lurePosition.y <= _waterLevelY)
            {
                _lurePosition.y = _waterLevelY;
                _lureVelocity *= 0.15f;
                _phase = AnglingPhase.LureInWater;
                _presentationScore01 = 0.45f;
                if (brakeOut.BacklashSeverity > 0.35f)
                    EmitEvent($"Splashdown! Backlash severity {brakeOut.BacklashSeverity * 100f:F0}% — dial up brake or feather thumb!");
                else
                    EmitEvent($"Clean splashdown at {_paidOutLineMeters:F1} m!");
            }
        }

        private void StepLureInWater(in TackleLoadout loadout, Vector3 rodTipPos, float bedY)
        {
            Vector3 toTip = rodTipPos - _lurePosition;
            float distToTip = toTip.magnitude;
            Vector3 pullDir = distToTip > 1e-4f ? toTip / distToTip : Vector3.forward;

            // Current flow drift
            Vector3 currentDrift = new Vector3(_waterCurrentXZ.x, 0f, _waterCurrentXZ.y);

            float retrieveSpeedMps = 0f;
            if (_isReeling)
            {
                // Reel retrieve speed directly scaled by real-time IPT (cm/turn) at 1.4 turns/sec
                retrieveSpeedMps = (_lastSpoolState.CmPerTurn * 0.01f) * 1.4f;
                _paidOutLineMeters = Mathf.Max(0f, _paidOutLineMeters - retrieveSpeedMps * FixedPhysicsDt);
                _remainingLineMeters = Mathf.Clamp(loadout.Reel.LineCapacityMeters - _paidOutLineMeters, 0f, loadout.Reel.LineCapacityMeters);
                _lastSpoolState = SpoolDepletionSolver.Evaluate(loadout.Reel, _remainingLineMeters, _spool.DragTemperatureC);
            }

            float targetY = _waterLevelY;
            switch (loadout.Lure.Column)
            {
                case LureColumn.Topwater:
                    targetY = _waterLevelY - 0.03f;
                    break;
                case LureColumn.Subsurface:
                    float dive = _isReeling ? loadout.Lure.TargetDiveDepthMeters : 0.35f;
                    targetY = Mathf.Max(bedY + 0.25f, _waterLevelY - dive);
                    break;
                case LureColumn.BottomFinesse:
                    targetY = _isReeling ? Mathf.Min(_waterLevelY - 0.3f, _lurePosition.y + 0.6f * FixedPhysicsDt) : bedY + 0.12f;
                    break;
                case LureColumn.FlyNatural:
                    targetY = loadout.Lure.LureType == LureType.DryFly ? _waterLevelY : Mathf.Max(bedY + 0.2f, _waterLevelY - 1.2f);
                    break;
            }

            float twitchImpulse = _twitchCadenceTimer > 0f ? 1.8f : 0f;
            _twitchCadenceTimer = Mathf.Max(0f, _twitchCadenceTimer - FixedPhysicsDt);

            Vector3 desiredVel = pullDir * (retrieveSpeedMps + twitchImpulse) + currentDrift;
            desiredVel.y = (targetY - _lurePosition.y) * 2.5f - loadout.Lure.SinkRateMps * 0.2f;
            _lureVelocity = Vector3.Lerp(_lureVelocity, desiredVel, 6f * FixedPhysicsDt);
            _lurePosition += _lureVelocity * FixedPhysicsDt;
            _lurePosition.y = Mathf.Clamp(_lurePosition.y, bedY + 0.08f, _waterLevelY + 0.05f);

            // Real-time Presentation Score from actual lure mechanics
            if (_isReeling)
            {
                _pauseTimer = 0f;
                float idealBonus = loadout.Lure.LureType == LureType.HollowBodyFrog || loadout.Lure.LureType == LureType.WalkingBait ? 0.04f : 0.14f;
                _presentationScore01 = Mathf.Clamp01(_presentationScore01 + idealBonus * FixedPhysicsDt);
            }
            else
            {
                _pauseTimer += FixedPhysicsDt;
                // Pause-twitch-pause is golden for Jerkbaits, Poppers, and Drop Shot / Jig!
                if (_pauseTimer > 0.3f && _pauseTimer < 4.0f)
                    _presentationScore01 = Mathf.Clamp01(_presentationScore01 + 0.10f * FixedPhysicsDt);
                else
                    _presentationScore01 = Mathf.Clamp01(_presentationScore01 - 0.08f * FixedPhysicsDt);
            }

            _lineTensionKg = Mathf.Clamp((retrieveSpeedMps * 0.45f) + (_phase == AnglingPhase.BiteWindow ? 0.9f : 0.15f), 0.05f, 3.0f);

            if (distToTip < 2.2f && _isReeling)
            {
                _phase = AnglingPhase.Idle;
                _paidOutLineMeters = 0f;
                _remainingLineMeters = loadout.Reel.LineCapacityMeters;
                EmitEvent("Lure retrieved.");
            }
        }

        private void StepHookedFight(in TackleLoadout loadout, Vector3 rodButtPos, Quaternion rodButtRot, Vector3 rodTipPos)
        {
            _lurePosition = _hookedFishPosition;
            Vector3 toFish = _hookedFishPosition - rodTipPos;
            float dist = Mathf.Max(0.25f, toFish.magnitude);
            Vector3 dirToFish = toFish / dist;

            // Counter-Surge timing window countdown
            if (_counterSurgeWindowActive)
            {
                _counterSurgeTimer -= FixedPhysicsDt;
                if (_counterSurgeTimer <= 0f)
                {
                    _counterSurgeWindowActive = false;
                    float tearRisk = LineAndHookPhysics.ComputeHeadshakeTearOutRisk(
                        loadout.Lure.Hook, loadout.Line, _lastElastica.StoredEnergyJoules, false);
                    if (UnityEngine.Random.value < tearRisk)
                    {
                        EmitEvent("Missed Counter-Surge! Fish shook the hook loose!");
                        CompleteCatchAndReset();
                        OnFishSpitHook?.Invoke();
                        return;
                    }
                    EmitEvent("Missed Counter-Surge — rod elastica absorbed the shock, tension spiked!");
                    _lineTensionKg *= 1.28f;
                }
            }

            float fishPullKg = _hookedFishPullForceNewtons / 9.80665f;
            float reelGainKg = _isReeling ? (loadout.Reel.MaxBaseDragKg * 0.65f) : 0f;
            float pumpGainKg = _isPumpingRod ? 3.2f : 0f;

            // Spool depletion amplifies effective drag F_eff = F_base * (D_full / D_curr)
            _lastSpoolState = SpoolDepletionSolver.Evaluate(loadout.Reel, _remainingLineMeters, _spool.DragTemperatureC);

            float lineOutSpeed = 0f;
            float rawTensionKg = Mathf.Max(fishPullKg, reelGainKg + pumpGainKg);

            if (rawTensionKg > _lastSpoolState.EffectiveDragKg)
            {
                // Drag slips! Fish strips line off spool -> spool depletes -> F_eff rises!
                float excessKg = rawTensionKg - _lastSpoolState.EffectiveDragKg;
                lineOutSpeed = Mathf.Clamp(excessKg * 1.45f, 0.2f, 18.0f);
                _paidOutLineMeters += lineOutSpeed * FixedPhysicsDt;
                _remainingLineMeters = Mathf.Max(0f, loadout.Reel.LineCapacityMeters - _paidOutLineMeters);
                _lineTensionKg = _lastSpoolState.EffectiveDragKg + excessKg * 0.18f;
            }
            else
            {
                // Angler gains line proportional to real-time IPT
                if (_isReeling)
                {
                    float gainMps = (_lastSpoolState.CmPerTurn * 0.01f) * 1.15f;
                    _paidOutLineMeters = Mathf.Max(0.5f, _paidOutLineMeters - gainMps * FixedPhysicsDt);
                    _remainingLineMeters = Mathf.Clamp(loadout.Reel.LineCapacityMeters - _paidOutLineMeters, 0f, loadout.Reel.LineCapacityMeters);
                }
                _lineTensionKg = Mathf.Lerp(_lineTensionKg, rawTensionKg, 10f * FixedPhysicsDt);
            }

            _lastSpoolState = _spool.StepThermal(loadout.Reel, _remainingLineMeters, lineOutSpeed, _lineTensionKg, FixedPhysicsDt);

            // Solve 40-segment Elastica rod curvature under real 3D tip force
            Vector3 tipForceWorld = dirToFish * (_lineTensionKg * 9.80665f);
            _lastElastica = _elastica.Solve(loadout.Rod, rodButtPos, rodButtRot, tipForceWorld);

            // Check true physical line snap (effective breaking strength vs current tension or spool empty)
            float maxLineKg = LineAndHookPhysics.GetEffectiveBreakingStrengthKg(loadout.Line, _abrasionWear01);
            if (_lineTensionKg > maxLineKg || _remainingLineMeters <= 0.1f)
            {
                string reason = _remainingLineMeters <= 0.1f
                    ? "SPOOLED! Fish stripped 100% of your line!"
                    : $"LINE SNAPPED! Tension {_lineTensionKg:F1} kg exceeded effective limit {maxLineKg:F1} kg (Spool Drag Surge +{_lastSpoolState.DragSurgePercent:F0}%).";
                EmitEvent(reason);
                CompleteCatchAndReset();
                OnLineSnapped?.Invoke();
            }
        }

        private void EmitEvent(string msg)
        {
            _lastPhysicsEvent = msg;
            OnPhysicsNotification?.Invoke(msg);
        }
    }
}
