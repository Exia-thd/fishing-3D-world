using System;
using UnityEngine;

namespace AbyssalHorizon.Physics
{
    /// <summary>
    /// Simulates baitcaster spool rotational inertia (omega = v / r), Magnetic (~omega),
    /// Centrifugal (~omega^2), and Digital Control DC (1000 Hz adaptive) brakes,
    /// separate mechanical Spool Tension, manual Thumb Feathering, and Backlash overruns.
    /// </summary>
    public sealed class BaitcasterBrakeSolver
    {
        public struct BrakeStepOutput
        {
            public float SpoolAngularVelocityRadS;
            public float SpoolLineSpeedMps;
            public float LineBackTensionNewtons;
            public float BacklashSeverity;       // 0 = clean, >0.25 = loose loops, >0.75 = bird's nest
            public float DcWhineNormalizedPitch; // 0..1 audio pitch for DC electronic whine
        }

        private float _spoolOmega;
        private float _backlashAccumulator;
        private float _overrunLineMeters;

        public float BacklashSeverity => Mathf.Clamp01(_backlashAccumulator);
        public float OverrunLineMeters => _overrunLineMeters;

        public void Reset(float initialLureSpeedMps, in ReelSpec reel, float currentSpoolDiameterMm)
        {
            float rMeters = Mathf.Max(0.005f, currentSpoolDiameterMm * 0.5f * 0.001f);
            _spoolOmega = initialLureSpeedMps / rMeters;
            _backlashAccumulator = 0f;
            _overrunLineMeters = 0f;
        }

        /// <summary>
        /// Advances spool dynamics over dt (typically 1/120 s). DC brake runs internal 1000 Hz substeps.
        /// </summary>
        public BrakeStepOutput Step(
            in ReelSpec reel,
            float currentSpoolDiameterMm,
            float lureSpeedMps,
            float thumbFeather01,
            float dt)
        {
            if (reel.ReelType != ReelType.Baitcasting)
            {
                // Spinning / Fly reels have near-zero spool inertia backlash, only lip friction
                return new BrakeStepOutput
                {
                    SpoolAngularVelocityRadS = 0f,
                    SpoolLineSpeedMps = lureSpeedMps,
                    LineBackTensionNewtons = 0.045f + 0.002f * lureSpeedMps,
                    BacklashSeverity = 0f,
                    DcWhineNormalizedPitch = 0f
                };
            }

            float rMeters = Mathf.Max(0.005f, currentSpoolDiameterMm * 0.5f * 0.001f);
            float inertia = Mathf.Max(1e-7f, reel.SpoolInertiaKgM2);
            int substeps = reel.BrakeType == BaitcasterBrakeType.DigitalControlDC ? Mathf.Max(1, Mathf.RoundToInt(dt * 1000f)) : 1;
            float subDt = dt / substeps;
            float totalTension = 0f;
            float dcPitch = 0f;

            for (int s = 0; s < substeps; s++)
            {
                float spoolSpeed = _spoolOmega * rMeters;
                float speedMismatch = spoolSpeed - lureSpeedMps; // positive = spool spinning faster than lure!

                float brakeTorque = 0f;
                switch (reel.BrakeType)
                {
                    case BaitcasterBrakeType.Magnetic:
                        // Eddy-current braking torque proportional to omega
                        brakeTorque = 0.000018f * reel.BrakeDial * _spoolOmega;
                        break;

                    case BaitcasterBrakeType.Centrifugal:
                        // Mechanical brake blocks proportional to omega^2 (strongest at peak RPM)
                        brakeTorque = 0.000000028f * reel.BrakeDial * _spoolOmega * _spoolOmega;
                        break;

                    case BaitcasterBrakeType.DigitalControlDC:
                        // 1000 Hz adaptive microprocessor braking: strong anti-overrun on deceleration,
                        // eases off late-flight for extended casting range.
                        float baseDc = 0.000012f * reel.BrakeDial * _spoolOmega;
                        float adaptiveBoost = speedMismatch > 0.25f
                            ? 0.00016f * speedMismatch * (0.5f + reel.BrakeDial)
                            : -0.000003f * _spoolOmega; // slight release when clean
                        brakeTorque = Mathf.Max(0.000002f * _spoolOmega, baseDc + adaptiveBoost);
                        dcPitch = Mathf.Clamp01(_spoolOmega / 1800f);
                        break;
                }

                // Separate mechanical Spool Tension knob (constant axial friction) + manual Thumb Feathering
                float spoolTensionTorque = 0.00045f * reel.SpoolTension;
                float thumbTorque = 0.0085f * Mathf.Clamp01(thumbFeather01) * (1f + 0.001f * _spoolOmega);
                float totalTorque = brakeTorque + spoolTensionTorque + thumbTorque;

                if (speedMismatch <= 0f)
                {
                    // Lure is pulling line taut and driving spool acceleration
                    float targetOmega = lureSpeedMps / rMeters;
                    float alphaDrive = (targetOmega - _spoolOmega) / Mathf.Max(subDt, 0.001f);
                    float driveTorque = Mathf.Max(0f, inertia * alphaDrive + totalTorque);
                    _spoolOmega = targetOmega;
                    totalTension += driveTorque / rMeters;
                }
                else
                {
                    // Deceleration mismatch! Spool outruns lure -> backlash loops form
                    float alphaBrake = totalTorque / inertia;
                    _spoolOmega = Mathf.Max(0f, _spoolOmega - alphaBrake * subDt);
                    float excessLine = speedMismatch * subDt;
                    _overrunLineMeters += excessLine;
                    _backlashAccumulator = Mathf.Clamp01(_backlashAccumulator + excessLine * 0.45f);
                    // Loose loops create sudden snag spike if backlash gets severe
                    totalTension += _backlashAccumulator > 0.65f ? 3.5f * _backlashAccumulator : 0.02f;
                }
            }

            return new BrakeStepOutput
            {
                SpoolAngularVelocityRadS = _spoolOmega,
                SpoolLineSpeedMps = _spoolOmega * rMeters,
                LineBackTensionNewtons = totalTension / substeps,
                BacklashSeverity = Mathf.Clamp01(_backlashAccumulator),
                DcWhineNormalizedPitch = dcPitch
            };
        }
    }

    /// <summary>
    /// 3D aerodynamic casting ballistics solver running at 120 Hz with quadratic air drag,
    /// 3D headwind/crosswind, and paid-out line drag.
    /// </summary>
    public sealed class AerodynamicCastSolver
    {
        public const float AirDensityKgM3 = 1.225f;
        public const float GravityMps2 = 9.80665f;

        public struct CastTrajectoryResult
        {
            public float HorizontalDistanceMeters;
            public float MaxHeightMeters;
            public float FlightTimeSeconds;
            public float PeakBacklash;
            public Vector3 LandingPosition;
            public Vector3[] SampledPath;
        }

        /// <summary>
        /// Simulates a complete 3D cast from launchPosition along launchDirection at initialSpeedMps.
        /// </summary>
        public static CastTrajectoryResult SimulateCast(
            in LureSpec lure,
            in ReelSpec reel,
            in LineSpec line,
            Vector3 launchPosition,
            Vector3 forwardXZ,
            float launchAngleDegrees,
            float initialSpeedMps,
            Vector3 windWorldMps,
            float waterLevelY = 0f,
            float thumbFeatherLate = 0.2f,
            int maxSamplePoints = 32)
        {
            const float dt = 1f / 120f;
            Vector3 horizDir = new Vector3(forwardXZ.x, 0f, forwardXZ.z);
            if (horizDir.sqrMagnitude < 1e-6f) horizDir = Vector3.forward;
            horizDir.Normalize();

            float rad = launchAngleDegrees * Mathf.Deg2Rad;
            Vector3 vel = horizDir * (initialSpeedMps * Mathf.Cos(rad)) + Vector3.up * (initialSpeedMps * Mathf.Sin(rad));
            Vector3 pos = launchPosition;

            float massKg = Mathf.Max(0.001f, lure.MassGrams * 0.001f);
            float areaM2 = Mathf.Max(0.00002f, lure.FrontalAreaCm2 * 0.0001f);
            float cd = Mathf.Max(0.15f, lure.DragCoefficient);
            float lineDiamM = Mathf.Max(0.00008f, line.DiameterMm * 0.001f);

            var brake = new BaitcasterBrakeSolver();
            brake.Reset(initialSpeedMps, reel, reel.FullSpoolDiameterMm);

            Vector3[] samples = new Vector3[maxSamplePoints];
            samples[0] = pos;
            int sampleCount = 1;
            float maxHeight = pos.y;
            float time = 0f;
            float paidOutLine = 0f;
            float peakBacklash = 0f;

            for (int step = 0; step < 1200; step++) // up to 10s max flight
            {
                Vector3 vRel = vel - windWorldMps;
                float vRelMag = vRel.magnitude;

                // Quadratic aerodynamic drag on lure
                Vector3 dragForce = -0.5f * AirDensityKgM3 * cd * areaM2 * vRelMag * vRel;

                // Paid-out line aerodynamic & guide drag (scales with line length and diameter)
                float lineDragMag = 0.5f * AirDensityKgM3 * 1.15f * (lineDiamM * Mathf.Min(paidOutLine, 85f) * 0.16f) * vRelMag * vRelMag;
                Vector3 lineAirDrag = vRelMag > 1e-4f ? (-vRel / vRelMag) * lineDragMag : Vector3.zero;

                // Spool / guide payout back-tension
                float speed = vel.magnitude;
                float feather = (vel.y < 0f && pos.y < waterLevelY + 1.5f) ? thumbFeatherLate : 0f;
                var brakeOut = brake.Step(reel, reel.FullSpoolDiameterMm, speed, feather, dt);
                peakBacklash = Mathf.Max(peakBacklash, brakeOut.BacklashSeverity);

                Vector3 payoutDir = (launchPosition - pos);
                Vector3 payoutForce = payoutDir.sqrMagnitude > 1e-4f
                    ? payoutDir.normalized * brakeOut.LineBackTensionNewtons
                    : Vector3.zero;

                Vector3 totalAccel = (dragForce + lineAirDrag + payoutForce) / massKg + Vector3.down * GravityMps2;

                Vector3 nextVel = vel + totalAccel * dt;
                Vector3 nextPos = pos + nextVel * dt;
                paidOutLine += (nextPos - pos).magnitude;
                time += dt;

                if (nextPos.y > maxHeight) maxHeight = nextPos.y;

                if (step % 4 == 0 && sampleCount < maxSamplePoints - 1)
                    samples[sampleCount++] = nextPos;

                if (nextPos.y <= waterLevelY && nextVel.y < 0f)
                {
                    float frac = Mathf.Clamp01((pos.y - waterLevelY) / Mathf.Max(1e-5f, pos.y - nextPos.y));
                    pos = Vector3.Lerp(pos, nextPos, frac);
                    break;
                }

                pos = nextPos;
                vel = nextVel;
            }

            if (sampleCount < maxSamplePoints)
            {
                for (int i = sampleCount; i < maxSamplePoints; i++)
                    samples[i] = pos;
            }

            Vector3 horizDelta = new Vector3(pos.x - launchPosition.x, 0f, pos.z - launchPosition.z);
            return new CastTrajectoryResult
            {
                HorizontalDistanceMeters = horizDelta.magnitude,
                MaxHeightMeters = maxHeight,
                FlightTimeSeconds = time,
                PeakBacklash = peakBacklash,
                LandingPosition = pos,
                SampledPath = samples
            };
        }

        /// <summary>
        /// Scans launch angles from 8 deg to 45 deg to compute the optimal wind-adjusted launch angle
        /// and compares it against the naive vacuum 45 deg angle.
        /// </summary>
        public static (float optimalAngleDeg, float optimalDistanceM, float distanceAt45DegM) FindOptimalLaunchAngle(
            in LureSpec lure,
            in ReelSpec reel,
            in LineSpec line,
            float initialSpeedMps,
            float headwindMps,
            float launchHeightM = 2.0f)
        {
            Vector3 launchPos = new Vector3(0f, launchHeightM, 0f);
            Vector3 wind = new Vector3(0f, 0f, -headwindMps); // Direct headwind opposing +Z

            float bestAngle = 45f;
            float bestDist = 0f;
            float dist45 = 0f;

            for (float angle = 8f; angle <= 45f; angle += 1f)
            {
                var res = SimulateCast(lure, reel, line, launchPos, Vector3.forward, angle, initialSpeedMps, wind);
                if (res.HorizontalDistanceMeters > bestDist)
                {
                    bestDist = res.HorizontalDistanceMeters;
                    bestAngle = angle;
                }
                if (Mathf.Approximately(angle, 45f))
                {
                    dist45 = res.HorizontalDistanceMeters;
                }
            }

            return (bestAngle, bestDist, dist45);
        }
    }
}
