using System;
using UnityEngine;

namespace AbyssalHorizon.Physics
{
    /// <summary>
    /// Simulates spool depletion torque physics:
    ///   D_curr = sqrt(D_core^2 + fillFraction * (D_full^2 - D_core^2))
    ///   IPT (cm/turn) = pi * (D_curr_mm / 10) * GearRatio
    ///   F_eff = F_base * (D_full / D_curr)
    /// Also tracks drag washer heating and line-snap warnings when a fish strips >50% spool.
    /// </summary>
    public sealed class SpoolDepletionSolver
    {
        public struct SpoolState
        {
            public float RemainingLineMeters;
            public float FillFraction01;          // 0..1
            public float CurrentDiameterMm;       // D_curr
            public float CmPerTurn;               // IPT in cm/turn
            public float InchesPerTurn;           // IPT in inches/turn
            public float BaseDragKg;              // Configured F_base
            public float EffectiveDragKg;         // F_eff = F_base * (D_full / D_curr)
            public float DragSurgePercent;        // e.g. +61.2% at 25% fill on 8000-class reel
            public float DragTemperatureC;        // Heats up under rapid high-tension runs
            public bool IsDragOverheating;
            public bool IsSpoolDepletionWarning;  // True when <50% line remaining
        }

        private float _dragTempC = 25f;

        public float DragTemperatureC => _dragTempC;

        public static SpoolState Evaluate(in ReelSpec reel, float remainingLineMeters, float dragTempC = 25f)
        {
            float capacity = Mathf.Max(1f, reel.LineCapacityMeters);
            float clampedRemaining = Mathf.Clamp(remainingLineMeters, 0f, capacity);
            float fill = clampedRemaining / capacity;

            float dFull = Mathf.Max(10f, reel.FullSpoolDiameterMm);
            float dCore = Mathf.Clamp(reel.CoreDiameterMm, 4f, dFull - 1f);

            // Exact radial cross-section area conservation on cylindrical spool
            float dCurr = Mathf.Sqrt(dCore * dCore + fill * (dFull * dFull - dCore * dCore));
            float cmPerTurn = Mathf.PI * (dCurr * 0.1f) * reel.GearRatio;
            float inchesPerTurn = cmPerTurn / 2.54f;

            float baseDragKg = reel.MaxBaseDragKg * Mathf.Clamp01(reel.DragSettingNormalized);
            float dragMultiplier = dFull / Mathf.Max(1f, dCurr);
            float effectiveDragKg = baseDragKg * dragMultiplier;

            // Drag washer fade or sticky surge if severely overheated (>115 C)
            if (dragTempC > 115f)
                effectiveDragKg *= 1.12f; // sticky carbon washer spike risk!

            float surgePercent = (dragMultiplier - 1f) * 100f;

            return new SpoolState
            {
                RemainingLineMeters = clampedRemaining,
                FillFraction01 = fill,
                CurrentDiameterMm = dCurr,
                CmPerTurn = cmPerTurn,
                InchesPerTurn = inchesPerTurn,
                BaseDragKg = baseDragKg,
                EffectiveDragKg = effectiveDragKg,
                DragSurgePercent = surgePercent,
                DragTemperatureC = dragTempC,
                IsDragOverheating = dragTempC > 95f,
                IsSpoolDepletionWarning = fill < 0.50f
            };
        }

        public SpoolState StepThermal(in ReelSpec reel, float remainingLineMeters, float lineOutSpeedMps, float currentTensionKg, float dt)
        {
            // Frictional power P = F * v dissipated in drag washers
            if (lineOutSpeedMps > 0.05f)
            {
                float powerWatts = (currentTensionKg * 9.80665f) * lineOutSpeedMps;
                _dragTempC += powerWatts * 0.035f * dt;
            }
            // Ambient cooling back toward 25 C
            _dragTempC = Mathf.Lerp(_dragTempC, 25f, 0.08f * dt);
            _dragTempC = Mathf.Clamp(_dragTempC, 20f, 160f);

            return Evaluate(reel, remainingLineMeters, _dragTempC);
        }

        public void ResetThermal() => _dragTempC = 25f;
    }

    /// <summary>
    /// Evaluates line optics (fish visibility vs water RI 1.33), knot strength retention,
    /// abrasion wear against rocks/coral, and hookset / tear-out rules (J-Hook, Circle Hook, Treble Hook).
    /// </summary>
    public static class LineAndHookPhysics
    {
        public const float WaterRefractiveIndex = 1.33f;

        /// <summary>
        /// Visibility penalty [0..1] based on refractive index mismatch against water (1.33),
        /// diameter, and water turbidity. Fluorocarbon (1.42) is least visible; never 100% invisible.
        /// </summary>
        public static float ComputeLineVisibility(in LineSpec line, float waterTurbidity01)
        {
            float activeRI = line.LeaderMaterial == LeaderMaterial.Fluorocarbon ? 1.42f
                : line.LeaderMaterial == LeaderMaterial.Monofilament ? 1.53f
                : line.RefractiveIndex;

            float riMismatch = Mathf.Abs(activeRI - WaterRefractiveIndex); // Fluoro: 0.09, PE: 0.18, Mono: 0.20
            float diameterFactor = Mathf.Clamp01(line.DiameterMm / 0.50f);
            float clarityFactor = Mathf.Clamp01(1f - waterTurbidity01 * 0.78f);

            // Minimum visibility floor so fluoro is realistic ("stealthy", not magically invisible)
            return Mathf.Clamp(0.08f + (riMismatch * 2.8f + diameterFactor * 0.35f) * clarityFactor, 0.08f, 1f);
        }

        /// <summary>
        /// Real-world knot strength retention factor (e.g. PE Braid loses ~60% on naive clinch knot,
        /// but retains 75-90% with FG/PR Knot!).
        /// </summary>
        public static float GetKnotStrengthFactor(LineMaterial material, KnotType knot)
        {
            if (material == LineMaterial.PEBraid)
            {
                return knot switch
                {
                    KnotType.SimpleClinch => 0.40f,
                    KnotType.UniKnot => 0.68f,
                    KnotType.Palomar => 0.78f,
                    KnotType.FGKnot => 0.88f,
                    KnotType.PRKnot => 0.92f,
                    _ => 0.55f
                };
            }

            return knot switch
            {
                KnotType.SimpleClinch => 0.76f,
                KnotType.UniKnot => 0.85f,
                KnotType.Palomar => 0.90f,
                KnotType.FGKnot => 0.88f,
                KnotType.PRKnot => 0.90f,
                _ => 0.80f
            };
        }

        public static float GetEffectiveBreakingStrengthKg(in LineSpec line, float abrasionWear01)
        {
            float baseKg = line.BreakingStrengthKg;
            if (line.LeaderMaterial != LeaderMaterial.None && line.LeaderStrengthKg > 0f)
                baseKg = Mathf.Min(baseKg, line.LeaderStrengthKg);

            float knotFactor = GetKnotStrengthFactor(line.Material, line.KnotType);
            float wearPenalty = 1f - Mathf.Clamp01(abrasionWear01) * (1.0f - line.AbrasionResistance * 0.5f);
            return Mathf.Max(0.2f, baseKg * knotFactor * wearPenalty);
        }

        /// <summary>
        /// Evaluates hookset success probability & Catch-and-Release bonus based on HookType:
        /// - J-Hook / EWG: requires active manual RMB jerk strike.
        /// - Circle Hook: self-sets on steady reel tension; VIOLENT jerks pull it out!
        /// - Treble Hook: high instant hook-up ratio, higher tear-out risk if rod+line cushion is too stiff.
        /// </summary>
        public static (bool hooked, float penetrationQuality, bool circleHookConservationBonus, string feedback) EvaluateHookset(
            in HookSpec hook,
            bool manualHardStrikeRMB,
            float steadyTensionKg,
            float rodShockDamping,
            in LineSpec line)
        {
            switch (hook.HookType)
            {
                case HookType.CircleHook:
                    if (manualHardStrikeRMB)
                        return (false, 0f, false, "Circle Hook pulled out! Reel steadily instead of jerking RMB.");
                    if (steadyTensionKg >= 0.45f)
                        return (true, 0.95f, true, "Clean corner-of-mouth Circle Hook set! (+Conservation Bonus)");
                    return (false, 0f, false, "Apply steady retrieve tension for Circle Hook self-set.");

                case HookType.TrebleHook:
                    float cushion = Mathf.Clamp01(rodShockDamping * 0.65f + line.WorkingStretchRatio * 1.4f);
                    float quality = manualHardStrikeRMB ? Mathf.Lerp(0.55f, 0.88f, cushion) : 0.72f;
                    return (true, quality, false, cushion < 0.35f
                        ? "Treble hooked! Warning: stiff rod+braid low cushion — watch headshakes!"
                        : "Treble hooked cleanly with good elastic cushion!");

                default: // J-Hook & WormEWG
                    if (!manualHardStrikeRMB)
                        return (false, 0f, false, "Fish bit! Strike with RMB to drive the J-Hook home!");
                    float powerTransfer = Mathf.Clamp01(1f - line.WorkingStretchRatio * 0.8f);
                    return (true, Mathf.Clamp(0.70f + 0.30f * powerTransfer, 0.6f, 1f), false, "Solid J-Hook penetration!");
            }
        }

        /// <summary>
        /// Computes probability of hook tear-out during a violent fish headshake when Counter-Surge is missed.
        /// Low-cushion setups (Extra-Fast + PE Braid + Treble Hook) suffer highest tear-out risk.
        /// </summary>
        public static float ComputeHeadshakeTearOutRisk(
            in HookSpec hook,
            in LineSpec line,
            float rodStoredEnergyJoules,
            bool counterSurgeSucceeded)
        {
            if (counterSurgeSucceeded)
                return 0.01f;

            float elasticCushion = Mathf.Clamp01(rodStoredEnergyJoules / 35f) * 0.6f + Mathf.Clamp01(line.WorkingStretchRatio / 0.30f) * 0.4f;
            float baseRisk = hook.HookType == HookType.TrebleHook ? 0.42f
                : hook.HookType == HookType.CircleHook ? 0.12f
                : 0.24f;

            return Mathf.Clamp(baseRisk * (1.15f - elasticCushion * 0.85f), 0.02f, 0.75f);
        }
    }
}
