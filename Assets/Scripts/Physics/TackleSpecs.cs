using System;
using UnityEngine;

namespace AbyssalHorizon.Physics
{
    public enum RodClass
    {
        UltralightFinesse,
        Baitcasting,
        CarpFeeder,
        Surfcasting,
        FlyFishing,
        IceFishing,
        JiggingPopping,
        OffshoreBigGame
    }

    public enum RodPower
    {
        UL,
        L,
        ML,
        M,
        MH,
        H,
        XH,
        XXH
    }

    public enum RodAction
    {
        ExtraFast,
        Fast,
        ModerateFast,
        Moderate,
        Slow
    }

    public enum ReelType
    {
        Spinning,
        Baitcasting,
        BigPit,
        FlyReel,
        StarDrag,
        LeverDrag2Speed
    }

    public enum BaitcasterBrakeType
    {
        Magnetic,
        Centrifugal,
        DigitalControlDC
    }

    public enum LineMaterial
    {
        Monofilament,
        Fluorocarbon,
        PEBraid
    }

    public enum KnotType
    {
        SimpleClinch,
        Palomar,
        UniKnot,
        FGKnot,
        PRKnot
    }

    public enum LeaderMaterial
    {
        None,
        Fluorocarbon,
        Monofilament,
        WireTitanium
    }

    public enum HookType
    {
        JHook,
        WormEWG,
        CircleHook,
        TrebleHook
    }

    public enum HookWireGauge
    {
        Light,
        Regular,
        Heavy2X,
        Heavy4X,
        Heavy6X
    }

    public enum LureColumn
    {
        Topwater,
        Subsurface,
        BottomFinesse,
        FlyNatural
    }

    public enum LureType
    {
        Popper,
        WalkingBait,
        HollowBodyFrog,
        Buzzbait,
        LippedCrankbait,
        LiplessCrankbait,
        Jerkbait,
        JigHead,
        TexasCarolinaRig,
        DropShot,
        NedRig,
        VerticalMetalJig,
        DryFly,
        Nymph,
        Streamer,
        LiveBait,
        GroundbaitFeeder,
        MicroSpoon,
        SurfSinker
    }

    [Serializable]
    public struct RodSpec
    {
        public string Id;
        public string DisplayName;
        public RodClass RodClass;
        public RodPower Power;
        public RodAction Action;
        public float LengthMeters;
        public float BaseFlexuralRigidity; // EI at butt (N*m^2)
        public float MaxLoadKg;
        public float MinLureGrams;
        public float MaxLureGrams;
        // Domain-specific real-world scales
        public float CarpTestCurveLb;   // e.g. 2.75 - 3.75 lb
        public int FlyAfftaWeight;      // 1 - 15 wt
        public int IgfaClassLb;         // 50, 80, 130 lb
    }

    [Serializable]
    public struct ReelSpec
    {
        public string Id;
        public string DisplayName;
        public ReelType ReelType;
        public float FullSpoolDiameterMm;
        public float CoreDiameterMm;
        public float SpoolWidthMm;
        public float GearRatio;
        public float MaxBaseDragKg;
        public float LineCapacityMeters;
        public float SpoolInertiaKgM2;
        public BaitcasterBrakeType BrakeType;
        [Range(0f, 1f)] public float BrakeDial;
        [Range(0f, 1f)] public float SpoolTension;
        [Range(0f, 1f)] public float DragSettingNormalized; // 0..1 of MaxBaseDragKg
    }

    [Serializable]
    public struct LineSpec
    {
        public string DisplayName;
        public LineMaterial Material;
        public float DiameterMm;
        public float BreakingStrengthKg;
        public float RefractiveIndex;       // Water = 1.33, Fluoro = 1.42, PE = 1.51, Mono = 1.53
        public float WorkingStretchRatio;   // PE 0.02, Fluoro 0.12, Mono 0.25
        public float BreakStretchRatio;     // PE 0.03, Fluoro 0.20, Mono 0.30
        public float DensityGPerCm3;        // PE 0.97 (floats), Mono 1.14, Fluoro 1.78
        public float AbrasionResistance;    // 0.1 - 1.0
        public KnotType KnotType;
        public LeaderMaterial LeaderMaterial;
        public float LeaderLengthMeters;
        public float LeaderStrengthKg;
    }

    [Serializable]
    public struct HookSpec
    {
        public string SizeLabel; // e.g. "#10", "#2", "1/0", "10/0"
        public float GapMm;
        public HookWireGauge WireGauge;
        public HookType HookType;
    }

    [Serializable]
    public struct LureSpec
    {
        public string Id;
        public string DisplayName;
        public LureColumn Column;
        public LureType LureType;
        public float MassGrams;
        public float FrontalAreaCm2;
        public float DragCoefficient;
        public float TargetDiveDepthMeters;
        public float SinkRateMps;
        public float ScentRadiusMeters;
        public HookSpec Hook;
        public bool IsWeedless;
    }

    [Serializable]
    public struct TackleLoadout
    {
        public string SlotName;
        public RodSpec Rod;
        public ReelSpec Reel;
        public LineSpec Line;
        public LureSpec Lure;
    }

    public static class TacklePresets
    {
        public static RodSpec CreateRod(RodClass rodClass, RodAction actionOverride, float lengthMeters, RodPower power, float baseEI, float maxLoadKg)
        {
            return new RodSpec
            {
                Id = $"{rodClass}_{power}_{actionOverride}",
                DisplayName = $"{rodClass} {power} ({actionOverride})",
                RodClass = rodClass,
                Power = power,
                Action = actionOverride,
                LengthMeters = lengthMeters,
                BaseFlexuralRigidity = baseEI,
                MaxLoadKg = maxLoadKg,
                MinLureGrams = 3f,
                MaxLureGrams = 60f,
                CarpTestCurveLb = rodClass == RodClass.CarpFeeder ? 3.25f : 0f,
                FlyAfftaWeight = rodClass == RodClass.FlyFishing ? 6 : 0,
                IgfaClassLb = rodClass == RodClass.OffshoreBigGame ? 80 : 0
            };
        }

        public static LineSpec CreateLine(LineMaterial material, float breakingKg, float diameterMm, KnotType knot = KnotType.FGKnot, LeaderMaterial leader = LeaderMaterial.Fluorocarbon)
        {
            switch (material)
            {
                case LineMaterial.Fluorocarbon:
                    return new LineSpec
                    {
                        DisplayName = $"Fluorocarbon {breakingKg:F1}kg",
                        Material = LineMaterial.Fluorocarbon,
                        DiameterMm = diameterMm,
                        BreakingStrengthKg = breakingKg,
                        RefractiveIndex = 1.42f,
                        WorkingStretchRatio = 0.12f,
                        BreakStretchRatio = 0.20f,
                        DensityGPerCm3 = 1.78f,
                        AbrasionResistance = 0.90f,
                        KnotType = knot,
                        LeaderMaterial = LeaderMaterial.None,
                        LeaderLengthMeters = 0f,
                        LeaderStrengthKg = breakingKg
                    };
                case LineMaterial.PEBraid:
                    return new LineSpec
                    {
                        DisplayName = $"PE Braid {breakingKg:F1}kg",
                        Material = LineMaterial.PEBraid,
                        DiameterMm = diameterMm,
                        BreakingStrengthKg = breakingKg,
                        RefractiveIndex = 1.51f,
                        WorkingStretchRatio = 0.02f,
                        BreakStretchRatio = 0.035f,
                        DensityGPerCm3 = 0.97f,
                        AbrasionResistance = 0.28f,
                        KnotType = knot,
                        LeaderMaterial = leader,
                        LeaderLengthMeters = leader == LeaderMaterial.None ? 0f : 1.0f,
                        LeaderStrengthKg = breakingKg * 0.9f
                    };
                default:
                    return new LineSpec
                    {
                        DisplayName = $"Monofilament {breakingKg:F1}kg",
                        Material = LineMaterial.Monofilament,
                        DiameterMm = diameterMm,
                        BreakingStrengthKg = breakingKg,
                        RefractiveIndex = 1.53f,
                        WorkingStretchRatio = 0.25f,
                        BreakStretchRatio = 0.32f,
                        DensityGPerCm3 = 1.14f,
                        AbrasionResistance = 0.65f,
                        KnotType = knot,
                        LeaderMaterial = LeaderMaterial.None,
                        LeaderLengthMeters = 0f,
                        LeaderStrengthKg = breakingKg
                    };
            }
        }

        /// <summary>Reference 8000-class saltwater spinning reel from the PDF benchmark (66mm full / 28mm core, 5.6:1, 12kg drag).</summary>
        public static ReelSpec Reference8000Reel()
        {
            return new ReelSpec
            {
                Id = "reel_8000_sw",
                DisplayName = "Abyssal SW 8000",
                ReelType = ReelType.Spinning,
                FullSpoolDiameterMm = 66.0f,
                CoreDiameterMm = 28.0f,
                SpoolWidthMm = 26.0f,
                GearRatio = 5.6f,
                MaxBaseDragKg = 12.0f,
                LineCapacityMeters = 320.0f,
                SpoolInertiaKgM2 = 0.000018f,
                BrakeType = BaitcasterBrakeType.Magnetic,
                BrakeDial = 0.45f,
                SpoolTension = 0.35f,
                DragSettingNormalized = 1.0f
            };
        }

        public static LureSpec MicroSpoon3_5g() => new LureSpec
        {
            Id = "lure_micro_spoon_3_5g",
            DisplayName = "Micro Spoon 3.5g",
            Column = LureColumn.Subsurface,
            LureType = LureType.MicroSpoon,
            MassGrams = 3.5f,
            FrontalAreaCm2 = 2.4f,
            DragCoefficient = 0.92f,
            TargetDiveDepthMeters = 1.2f,
            SinkRateMps = 0.45f,
            ScentRadiusMeters = 0.5f,
            Hook = new HookSpec { SizeLabel = "#8", GapMm = 5.5f, WireGauge = HookWireGauge.Light, HookType = HookType.JHook }
        };

        public static LureSpec Crankbait14g() => new LureSpec
        {
            Id = "lure_crankbait_14g",
            DisplayName = "Lipped Crankbait 14g",
            Column = LureColumn.Subsurface,
            LureType = LureType.LippedCrankbait,
            MassGrams = 14.0f,
            FrontalAreaCm2 = 5.1f,
            DragCoefficient = 0.85f,
            TargetDiveDepthMeters = 2.8f,
            SinkRateMps = -0.15f,
            ScentRadiusMeters = 0.5f,
            Hook = new HookSpec { SizeLabel = "#4", GapMm = 8.0f, WireGauge = HookWireGauge.Regular, HookType = HookType.TrebleHook }
        };

        public static LureSpec MetalSurfJig40g() => new LureSpec
        {
            Id = "lure_metal_jig_40g",
            DisplayName = "Metal Surf Jig 40g",
            Column = LureColumn.BottomFinesse,
            LureType = LureType.VerticalMetalJig,
            MassGrams = 40.0f,
            FrontalAreaCm2 = 3.2f,
            DragCoefficient = 0.52f,
            TargetDiveDepthMeters = 12.0f,
            SinkRateMps = 1.6f,
            ScentRadiusMeters = 0.5f,
            Hook = new HookSpec { SizeLabel = "3/0", GapMm = 14.0f, WireGauge = HookWireGauge.Heavy4X, HookType = HookType.JHook }
        };

        public static LureSpec SurfSinker115g() => new LureSpec
        {
            Id = "lure_surf_sinker_115g",
            DisplayName = "Surf Sinker Rig 115g",
            Column = LureColumn.BottomFinesse,
            LureType = LureType.SurfSinker,
            MassGrams = 115.0f,
            FrontalAreaCm2 = 4.6f,
            DragCoefficient = 0.42f,
            TargetDiveDepthMeters = 15.0f,
            SinkRateMps = 2.4f,
            ScentRadiusMeters = 6.0f,
            Hook = new HookSpec { SizeLabel = "6/0", GapMm = 19.0f, WireGauge = HookWireGauge.Heavy4X, HookType = HookType.CircleHook }
        };

        public static LureSpec HollowBodyFrog18g() => new LureSpec
        {
            Id = "lure_hollow_frog_18g",
            DisplayName = "Hollow-Body Frog 18g (Nhái Hơi)",
            Column = LureColumn.Topwater,
            LureType = LureType.HollowBodyFrog,
            MassGrams = 18.0f,
            FrontalAreaCm2 = 5.4f,
            DragCoefficient = 0.88f,
            TargetDiveDepthMeters = 0.0f,
            SinkRateMps = -0.5f,
            ScentRadiusMeters = 1.0f,
            IsWeedless = true,
            Hook = new HookSpec { SizeLabel = "4/0", GapMm = 15.0f, WireGauge = HookWireGauge.Heavy2X, HookType = HookType.WormEWG }
        };

        public static LureSpec TopwaterPopper65g() => new LureSpec
        {
            Id = "lure_gt_popper_65g",
            DisplayName = "Reef GT Popper 65g",
            Column = LureColumn.Topwater,
            LureType = LureType.Popper,
            MassGrams = 65.0f,
            FrontalAreaCm2 = 7.2f,
            DragCoefficient = 0.78f,
            TargetDiveDepthMeters = 0.0f,
            SinkRateMps = -0.6f,
            ScentRadiusMeters = 1.5f,
            Hook = new HookSpec { SizeLabel = "5/0", GapMm = 17.5f, WireGauge = HookWireGauge.Heavy6X, HookType = HookType.TrebleHook }
        };

        public static TackleLoadout[] CreateDefaultFourSlots()
        {
            return new[]
            {
                // Slot 1: Baitcasting Heavy / Extra-Fast + DC Reel + PE Braid + Frog (Snakehead / Bass)
                new TackleLoadout
                {
                    SlotName = "1: Baitcast DC (Lóc/Bass)",
                    Rod = CreateRod(RodClass.Baitcasting, RodAction.ExtraFast, 2.13f, RodPower.H, 44f, 14f),
                    Reel = new ReelSpec
                    {
                        Id = "reel_dc_baitcast",
                        DisplayName = "Apex DC-1000 Baitcaster",
                        ReelType = ReelType.Baitcasting,
                        FullSpoolDiameterMm = 34f,
                        CoreDiameterMm = 16f,
                        SpoolWidthMm = 21f,
                        GearRatio = 7.4f,
                        MaxBaseDragKg = 8.5f,
                        LineCapacityMeters = 150f,
                        SpoolInertiaKgM2 = 0.0000085f,
                        BrakeType = BaitcasterBrakeType.DigitalControlDC,
                        BrakeDial = 0.5f,
                        SpoolTension = 0.35f,
                        DragSettingNormalized = 0.65f
                    },
                    Line = CreateLine(LineMaterial.PEBraid, 22f, 0.28f, KnotType.FGKnot, LeaderMaterial.Fluorocarbon),
                    Lure = HollowBodyFrog18g()
                },
                // Slot 2: Ultralight Finesse Spinning + Fluoro + Micro Spoon / Crankbait
                new TackleLoadout
                {
                    SlotName = "2: Finesse UL (Suối/Trout)",
                    Rod = CreateRod(RodClass.UltralightFinesse, RodAction.Moderate, 2.01f, RodPower.L, 18f, 5f),
                    Reel = new ReelSpec
                    {
                        Id = "reel_ul_2000",
                        DisplayName = "Sylph Finesse 2000",
                        ReelType = ReelType.Spinning,
                        FullSpoolDiameterMm = 43f,
                        CoreDiameterMm = 22f,
                        SpoolWidthMm = 17f,
                        GearRatio = 5.2f,
                        MaxBaseDragKg = 4.5f,
                        LineCapacityMeters = 160f,
                        SpoolInertiaKgM2 = 0.000006f,
                        BrakeType = BaitcasterBrakeType.Magnetic,
                        BrakeDial = 0.3f,
                        SpoolTension = 0.25f,
                        DragSettingNormalized = 0.55f
                    },
                    Line = CreateLine(LineMaterial.Fluorocarbon, 5.5f, 0.20f, KnotType.Palomar, LeaderMaterial.None),
                    Lure = Crankbait14g()
                },
                // Slot 3: Carp / Mekong Heavy Feeder + Big Pit 8000 + Circle Hook
                new TackleLoadout
                {
                    SlotName = "3: Mekong Heavy (Tra Dầu/Cá Hô)",
                    Rod = CreateRod(RodClass.CarpFeeder, RodAction.Slow, 3.66f, RodPower.XH, 62f, 35f),
                    Reel = Reference8000Reel(),
                    Line = CreateLine(LineMaterial.Monofilament, 28f, 0.45f, KnotType.UniKnot, LeaderMaterial.None),
                    Lure = SurfSinker115g()
                },
                // Slot 4: Popping / Offshore Heavy + PE Braid + GT Popper
                new TackleLoadout
                {
                    SlotName = "4: Reef Popping (GT/Biển)",
                    Rod = CreateRod(RodClass.JiggingPopping, RodAction.Fast, 2.44f, RodPower.XXH, 85f, 45f),
                    Reel = new ReelSpec
                    {
                        Id = "reel_14000_gt",
                        DisplayName = "Titan SW 14000",
                        ReelType = ReelType.Spinning,
                        FullSpoolDiameterMm = 72f,
                        CoreDiameterMm = 30f,
                        SpoolWidthMm = 28f,
                        GearRatio = 6.2f,
                        MaxBaseDragKg = 25f,
                        LineCapacityMeters = 400f,
                        SpoolInertiaKgM2 = 0.000024f,
                        BrakeType = BaitcasterBrakeType.Centrifugal,
                        BrakeDial = 0.4f,
                        SpoolTension = 0.3f,
                        DragSettingNormalized = 0.6f
                    },
                    Line = CreateLine(LineMaterial.PEBraid, 45f, 0.42f, KnotType.PRKnot, LeaderMaterial.Fluorocarbon),
                    Lure = TopwaterPopper65g()
                }
            };
        }
    }
}
