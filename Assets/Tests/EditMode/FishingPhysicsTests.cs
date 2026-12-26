using NUnit.Framework;
using UnityEngine;
using AbyssalHorizon.Physics;

namespace AbyssalHorizon.Tests.EditMode
{
    public sealed class FishingPhysicsTests
    {
        [Test]
        public void SpoolDepletion_8000ClassReel_MatchesExact61Point2PercentSurgeAt25Fill()
        {
            var reel = TacklePresets.Reference8000Reel(); // 66mm full, 28mm core, 5.6:1, 12.0kg drag

            var full = SpoolDepletionSolver.Evaluate(reel, reel.LineCapacityMeters * 1.00f);
            Assert.AreEqual(66.0f, full.CurrentDiameterMm, 0.1f);
            Assert.AreEqual(116.1f, full.CmPerTurn, 0.2f);
            Assert.AreEqual(12.0f, full.EffectiveDragKg, 0.05f);

            var fill50 = SpoolDepletionSolver.Evaluate(reel, reel.LineCapacityMeters * 0.50f);
            Assert.AreEqual(50.7f, fill50.CurrentDiameterMm, 0.15f);
            Assert.AreEqual(89.2f, fill50.CmPerTurn, 0.25f);
            Assert.AreEqual(15.6f, fill50.EffectiveDragKg, 0.15f);

            var fill25 = SpoolDepletionSolver.Evaluate(reel, reel.LineCapacityMeters * 0.25f);
            Assert.AreEqual(41.0f, fill25.CurrentDiameterMm, 0.15f);
            Assert.AreEqual(72.0f, fill25.CmPerTurn, 0.25f);
            Assert.AreEqual(19.3f, fill25.EffectiveDragKg, 0.15f);
            Assert.AreEqual(61.2f, fill25.DragSurgePercent, 0.4f);
            Assert.IsTrue(fill25.IsSpoolDepletionWarning);
        }

        [Test]
        public void ElasticaRod_StoredEnergyOrdering_SlowExceedsModerateFastExtraFast()
        {
            var solver = new RodElasticaSolver();
            Vector3 load4Kg = Vector3.down * (4.0f * 9.80665f); // 39.2 N load matching Page 16 benchmark

            var extraFast = solver.Solve(TacklePresets.CreateRod(RodClass.Baitcasting, RodAction.ExtraFast, 2.13f, RodPower.MH, 65f, 12f), Vector3.zero, Quaternion.identity, load4Kg);
            var fast = solver.Solve(TacklePresets.CreateRod(RodClass.Baitcasting, RodAction.Fast, 2.13f, RodPower.MH, 65f, 12f), Vector3.zero, Quaternion.identity, load4Kg);
            var moderate = solver.Solve(TacklePresets.CreateRod(RodClass.Baitcasting, RodAction.Moderate, 2.13f, RodPower.MH, 65f, 12f), Vector3.zero, Quaternion.identity, load4Kg);
            var slow = solver.Solve(TacklePresets.CreateRod(RodClass.Baitcasting, RodAction.Slow, 2.13f, RodPower.MH, 65f, 12f), Vector3.zero, Quaternion.identity, load4Kg);

            Assert.Greater(slow.StoredEnergyJoules, moderate.StoredEnergyJoules, "Slow must store more elastic energy than Moderate");
            Assert.Greater(moderate.StoredEnergyJoules, fast.StoredEnergyJoules, "Moderate must store more elastic energy than Fast");
            Assert.Greater(fast.StoredEnergyJoules, extraFast.StoredEnergyJoules, "Fast must store more elastic energy than Extra-Fast");
            Assert.Greater(extraFast.TipQuarterBendRatio, slow.TipQuarterBendRatio, "Extra-Fast must concentrate bend in top 25% tip");
        }

        [Test]
        public void AerodynamicBallistics_Headwind9Mps_LowersOptimalLaunchAngleBelow45Deg()
        {
            var reel = TacklePresets.Reference8000Reel();
            var line = TacklePresets.CreateLine(LineMaterial.PEBraid, 15f, 0.20f);

            var spoon = AerodynamicCastSolver.FindOptimalLaunchAngle(TacklePresets.MicroSpoon3_5g(), reel, line, 22f, 9.0f);
            var crank = AerodynamicCastSolver.FindOptimalLaunchAngle(TacklePresets.Crankbait14g(), reel, line, 28f, 9.0f);
            var sinker = AerodynamicCastSolver.FindOptimalLaunchAngle(TacklePresets.SurfSinker115g(), reel, line, 42f, 9.0f);

            Assert.Less(spoon.optimalAngleDeg, 26f, "Light 3.5g spoon optimal launch angle must drop steeply in 9 m/s headwind");
            Assert.Less(crank.optimalAngleDeg, 30f, "14g crankbait optimal launch angle must drop below 30 deg in 9 m/s headwind");
            Assert.Less(sinker.optimalAngleDeg, 40f, "Heavy surf sinker optimal launch angle must stay below 40 deg in 9 m/s headwind");
            Assert.Greater(spoon.optimalDistanceM, spoon.distanceAt45DegM, "Optimal low launch angle must beat naive 45 deg cast in headwind");
            Assert.Greater(sinker.optimalDistanceM, crank.optimalDistanceM);
        }

        [Test]
        public void LineOpticsAndKnots_FluorocarbonLeastVisible_FGKnotRetainsBraidStrength()
        {
            var fluoro = TacklePresets.CreateLine(LineMaterial.Fluorocarbon, 10f, 0.25f);
            var mono = TacklePresets.CreateLine(LineMaterial.Monofilament, 10f, 0.25f);
            var braidClinch = TacklePresets.CreateLine(LineMaterial.PEBraid, 20f, 0.25f, KnotType.SimpleClinch, LeaderMaterial.None);
            var braidFG = TacklePresets.CreateLine(LineMaterial.PEBraid, 20f, 0.25f, KnotType.FGKnot, LeaderMaterial.None);

            Assert.Less(LineAndHookPhysics.ComputeLineVisibility(fluoro, 0.1f), LineAndHookPhysics.ComputeLineVisibility(mono, 0.1f));
            Assert.Greater(LineAndHookPhysics.GetEffectiveBreakingStrengthKg(braidFG, 0f), LineAndHookPhysics.GetEffectiveBreakingStrengthKg(braidClinch, 0f) * 1.8f);
        }

        [Test]
        public void HookMechanics_CircleHookPenalizesHardJerkAndRewardsSteadyTension()
        {
            var circle = new HookSpec { SizeLabel = "8/0", GapMm = 22f, WireGauge = HookWireGauge.Heavy4X, HookType = HookType.CircleHook };
            var line = TacklePresets.CreateLine(LineMaterial.Monofilament, 25f, 0.45f);

            var jerk = LineAndHookPhysics.EvaluateHookset(circle, true, 1.5f, 0.7f, line);
            var steady = LineAndHookPhysics.EvaluateHookset(circle, false, 1.5f, 0.7f, line);

            Assert.IsFalse(jerk.hooked, "Violent RMB jerk must pull out Circle Hook");
            Assert.IsTrue(steady.hooked && steady.circleHookConservationBonus, "Steady retrieve must cleanly self-set Circle Hook");
        }
    }
}
