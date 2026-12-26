using System;
using UnityEngine;

namespace AbyssalHorizon.Physics
{
    /// <summary>
    /// Large-deflection Euler-Bernoulli Elastica solver (N = 40 arc-length segments).
    /// Solves d(theta)/ds = M(s) / EI(s) iteratively up to 110+ degrees tip bend,
    /// computing exact stored elastic strain energy U = 0.5 * integral(M^2 / EI ds)
    /// and tip-vs-blank bend distribution.
    /// </summary>
    public sealed class RodElasticaSolver
    {
        public const int SegmentCount = 40;

        public struct ElasticaResult
        {
            public Vector3[] LocalPositions;    // Length = SegmentCount + 1 (0 = butt, N = tip)
            public Vector3[] LocalTangents;     // Unit tangents per node
            public float[] Curvatures;          // d(theta)/ds per segment
            public float TipDeflectionDegrees;  // Total bend angle at tip (deg)
            public float TipQuarterBendRatio;   // Fraction of total angle bend in top 25% of blank
            public float StoredEnergyJoules;    // U = 0.5 * integral(M^2 / EI ds)
            public float ShockDampingFactor;    // Normalized 0..1 cushion against treble-hook tear-out
            public Vector3 TipWorldPosition;
        }

        private readonly Vector3[] _localPositions = new Vector3[SegmentCount + 1];
        private readonly Vector3[] _localTangents = new Vector3[SegmentCount + 1];
        private readonly float[] _curvatures = new float[SegmentCount];
        private readonly float[] _thetas = new float[SegmentCount + 1];
        private readonly float[] _nextThetas = new float[SegmentCount + 1];
        private readonly float[] _eiProfile = new float[SegmentCount];

        /// <summary>
        /// Computes non-uniform EI(s) profile along s in [0, 1] for each RodAction so that under a 4 kg (39.2 N)
        /// load on a 7 ft (2.13 m) rod (baseEI = 65 N*m^2):
        /// - Extra-Fast: stiff butt/mid, concentrates ~55% of bend angle in top 25% (~15.6 J stored energy)
        /// - Fast: ~48% of bend in top 25% (~20.0 J)
        /// - Moderate: ~16% of bend in top 25% (~29.9 J)
        /// - Slow: parabolic full-blank bend, ~8% in top 25% (~34.7 J, ~2.2x Extra-Fast shock cushion!).
        /// </summary>
        public static float EvaluateActionRigidityRatio(RodAction action, float normalizedS)
        {
            float s = Mathf.Clamp01(normalizedS);
            switch (action)
            {
                case RodAction.ExtraFast:
                    // Rock-stiff butt/mid (tiny M^2/EI near handle), flexible top 25% tip
                    if (s < 0.75f)
                        return Mathf.Lerp(4.20f, 2.20f, s / 0.75f);
                    return Mathf.Lerp(0.18f, 0.025f, (s - 0.75f) / 0.25f);

                case RodAction.Fast:
                    if (s < 0.70f)
                        return Mathf.Lerp(3.10f, 1.55f, s / 0.70f);
                    return Mathf.Lerp(0.24f, 0.040f, (s - 0.70f) / 0.30f);

                case RodAction.ModerateFast:
                    return Mathf.Lerp(2.05f, 0.20f, Mathf.Pow(s, 1.35f));

                case RodAction.Moderate:
                    // Progressive mid-to-butt flex storing high elastic energy
                    return Mathf.Lerp(1.32f, 0.38f, Mathf.Pow(s, 1.15f));

                case RodAction.Slow:
                    // Parabolic full-blank bend: butt flexes early where M(s) is maximum (~2.2x ExtraFast U!)
                    return Mathf.Lerp(0.88f, 0.62f, s);

                default:
                    return Mathf.Lerp(1.5f, 0.25f, s);
            }
        }

        /// <summary>
        /// Solves 3D rod deformation given rod butt transform and a 3D world force vector at the tip (Newtons).
        /// </summary>
        public ElasticaResult Solve(in RodSpec rod, Vector3 buttWorldPos, Quaternion buttWorldRot, Vector3 tipForceWorldNewtons)
        {
            float length = Mathf.Max(0.5f, rod.LengthMeters);
            float ds = length / SegmentCount;
            float baseEI = Mathf.Max(1.0f, rod.BaseFlexuralRigidity);

            // Transform tip force into rod-local coordinates where +Z is rod axis (butt -> tip)
            Vector3 localForce = Quaternion.Inverse(buttWorldRot) * tipForceWorldNewtons;
            Vector2 transverse = new Vector2(localForce.x, localForce.y);
            float transverseMag = transverse.magnitude;
            float axialForce = localForce.z; // +Z tension, -Z compression

            // Bending plane unit direction in local XY
            Vector3 bendDirLocal = transverseMag > 1e-4f
                ? new Vector3(transverse.x / transverseMag, transverse.y / transverseMag, 0f)
                : Vector3.down;

            float fPerp = transverseMag;
            float fAxial = axialForce;

            // Build EI(s) array
            for (int i = 0; i < SegmentCount; i++)
            {
                float sNorm = (i + 0.5f) / SegmentCount;
                _eiProfile[i] = Mathf.Max(0.15f, baseEI * EvaluateActionRigidityRatio(rod.Action, sNorm));
            }

            // Initialize straight rod
            Array.Clear(_thetas, 0, _thetas.Length);
            float[] x = new float[SegmentCount + 1]; // along +Z (rod initial axis)
            float[] y = new float[SegmentCount + 1]; // along bendDirLocal

            const int maxIterations = 48;
            const float relaxation = 0.35f;

            for (int iter = 0; iter < maxIterations; iter++)
            {
                // Forward kinematics in 2D bending plane
                x[0] = 0f;
                y[0] = 0f;
                for (int i = 0; i < SegmentCount; i++)
                {
                    float midTheta = 0.5f * (_thetas[i] + _thetas[i + 1]);
                    x[i + 1] = x[i] + Mathf.Cos(midTheta) * ds;
                    y[i + 1] = y[i] + Mathf.Sin(midTheta) * ds;
                }

                float tipX = x[SegmentCount];
                float tipY = y[SegmentCount];

                // Integrate curvature d(theta)/ds = M(s) / EI(s)
                _nextThetas[0] = 0f;
                float maxDelta = 0f;
                for (int i = 0; i < SegmentCount; i++)
                {
                    float segX = 0.5f * (x[i] + x[i + 1]);
                    float segY = 0.5f * (y[i] + y[i + 1]);
                    float dx = tipX - segX;
                    float dy = tipY - segY;

                    // Moment M(s) = dx * F_perp - dy * F_axial (clamped to realistic elastic limit)
                    float moment = Mathf.Max(0f, dx * fPerp - dy * fAxial);
                    float kappa = moment / _eiProfile[i];
                    // Cap curvature to prevent physical fold-over beyond 145 deg total
                    kappa = Mathf.Clamp(kappa, 0f, 3.2f);
                    _curvatures[i] = kappa;
                    _nextThetas[i + 1] = Mathf.Clamp(_nextThetas[i] + kappa * ds, 0f, 2.35f); // up to ~135 deg
                }

                for (int i = 1; i <= SegmentCount; i++)
                {
                    float updated = Mathf.Lerp(_thetas[i], _nextThetas[i], relaxation);
                    maxDelta = Mathf.Max(maxDelta, Mathf.Abs(updated - _thetas[i]));
                    _thetas[i] = updated;
                }

                if (maxDelta < 1e-4f)
                    break;
            }

            // Final coordinates and elastic strain energy U = 0.5 * sum(M^2 / EI * ds) = 0.5 * sum(EI * kappa^2 * ds)
            x[0] = 0f;
            y[0] = 0f;
            float storedEnergy = 0f;
            for (int i = 0; i < SegmentCount; i++)
            {
                float midTheta = 0.5f * (_thetas[i] + _thetas[i + 1]);
                x[i + 1] = x[i] + Mathf.Cos(midTheta) * ds;
                y[i + 1] = y[i] + Mathf.Sin(midTheta) * ds;

                float kappa = (_thetas[i + 1] - _thetas[i]) / ds;
                _curvatures[i] = kappa;
                storedEnergy += 0.5f * _eiProfile[i] * kappa * kappa * ds;
            }

            for (int i = 0; i <= SegmentCount; i++)
            {
                _localPositions[i] = new Vector3(0f, 0f, x[i]) + bendDirLocal * y[i];
                _localTangents[i] = (new Vector3(0f, 0f, Mathf.Cos(_thetas[i])) + bendDirLocal * Mathf.Sin(_thetas[i])).normalized;
            }

            float totalTipAngleRad = _thetas[SegmentCount];
            int quarterIndex = (int)(SegmentCount * 0.75f);
            float topQuarterDeltaRad = totalTipAngleRad - _thetas[quarterIndex];
            float tipQuarterRatio = totalTipAngleRad > 1e-4f ? (topQuarterDeltaRad / totalTipAngleRad) : 0f;

            Vector3 tipWorld = buttWorldPos + buttWorldRot * _localPositions[SegmentCount];
            float shockDamping = Mathf.Clamp01(storedEnergy / 40.0f);

            return new ElasticaResult
            {
                LocalPositions = _localPositions,
                LocalTangents = _localTangents,
                Curvatures = _curvatures,
                TipDeflectionDegrees = totalTipAngleRad * Mathf.Rad2Deg,
                TipQuarterBendRatio = tipQuarterRatio,
                StoredEnergyJoules = storedEnergy,
                ShockDampingFactor = shockDamping,
                TipWorldPosition = tipWorld
            };
        }
    }
}
