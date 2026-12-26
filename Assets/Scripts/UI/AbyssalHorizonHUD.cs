using System;
using UnityEngine;
using AbyssalHorizon.Physics;
using AbyssalHorizon.Ecosystem;
using AbyssalHorizon.Character;
using AbyssalHorizon.Sonar;
using AbyssalHorizon.World;

namespace AbyssalHorizon.UI
{
    /// <summary>
    /// Full Tactical Angling HUD & Interactive Modals:
    /// - Ecological & Hydrological Telemetry Bar (Map, Biome, Thermocline, DO, Front, Tide, Solunar, Wind)
    /// - Naraka Stamina, Stealth Telemetry, Active Camera Rig & Controls Reference
    /// - 120 Hz Physics Telemetry (Tension, Effective Drag, Spool Fill %, IPT, Drag Surge %, Thermal Overheat)
    /// - Dedicated Counter-Surge [E / Mouse4] reflex prompt during violent fish headshakes
    /// - Real Forward-Facing LiveScope Sonar MFD ([L] toggle, Forward/Down/Perspective, Range, Spot-Lock)
    /// - [Tab] Tackle Box & PC Settings (FOV Slider 75-110, Camera-Only Lock-on, Hold-to-Reel Accessibility)
    /// - [M] 100-Map World Atlas (12 Master Biomes live fast-travel)
    /// - [F] 262-Species IGFA Fishpedia & Trophy Catch Log.
    /// </summary>
    public sealed class AbyssalHorizonHUD : MonoBehaviour
    {
        private VerticalSliceBootstrapper _boot;
        private bool _showLiveScope = true;
        private bool _showTackleBox;
        private bool _showMapAtlas;
        private bool _showFishpedia;
        private string _selectedBiomeFilter = "ALL";
        private Vector2 _mapScroll;
        private Vector2 _fishScroll;
        private string _toastMessage = "Welcome to PROJECT ABYSSAL HORIZON — Hold LMB to Focus Cast!";
        private float _toastTimer = 6f;

        private void Start()
        {
            _boot = FindFirstObjectByType<VerticalSliceBootstrapper>();
            if (_boot == null) return;

            if (_boot.Angler != null)
            {
                _boot.Angler.OnToggleTackleBoxUI += () => { _showTackleBox = !_showTackleBox; _showMapAtlas = false; _showFishpedia = false; };
                _boot.Angler.OnToggleMapAtlasUI += () => { _showMapAtlas = !_showMapAtlas; _showTackleBox = false; _showFishpedia = false; };
                _boot.Angler.OnToggleFishpediaUI += () => { _showFishpedia = !_showFishpedia; _showTackleBox = false; _showMapAtlas = false; };
                _boot.Angler.OnToggleLiveScopeUI += () => _showLiveScope = !_showLiveScope;
            }

            if (_boot.PhysicsSubsystem != null)
                _boot.PhysicsSubsystem.OnPhysicsNotification += ShowToast;
            if (_boot.FishEcosystem != null)
                _boot.FishEcosystem.OnEcosystemEvent += ShowToast;
        }

        private void Update()
        {
            if (_toastTimer > 0f) _toastTimer -= Time.deltaTime;
        }

        private void ShowToast(string msg)
        {
            _toastMessage = msg;
            _toastTimer = 5f;
        }

        private void OnGUI()
        {
            if (_boot == null || _boot.PhysicsSubsystem == null || _boot.EcoWeather == null) return;

            DrawTopTelemetryBar();
            DrawBottomLeftNarakaStatus();
            DrawBottomCenterActionBar();
            DrawBottomRightPhysicsGauges();

            if (_showLiveScope && _boot.LiveScopeSonar != null)
                DrawLiveScopeMfd();

            if (_boot.PhysicsSubsystem.CounterSurgeWindowActive)
                DrawCounterSurgeBanner();

            if (_toastTimer > 0f && !string.IsNullOrEmpty(_toastMessage))
                DrawToastBanner();

            if (_showTackleBox) DrawTackleBoxModal();
            if (_showMapAtlas) DrawMapAtlasModal();
            if (_showFishpedia) DrawFishpediaModal();
        }

        private void DrawTopTelemetryBar()
        {
            var map = _boot.CurrentMap;
            var eco = _boot.EcoWeather;
            GUI.Box(new Rect(10, 8, Screen.width - 20, 44), "");

            int hh = Mathf.FloorToInt(eco.TimeOfDayHours);
            int mm = Mathf.FloorToInt((eco.TimeOfDayHours - hh) * 60f);
            string mapLabel = map != null ? $"{map.MapID} | {map.DisplayNameVI} ({map.DisplayNameEN})" : "MAP_001";
            string envLine = $"Time {hh:00}:{mm:00} | Water {eco.SurfaceWaterTempC:F1}°C (Thermocline {eco.ThermoclineDepthM:F1}m) | DO {eco.SampleDissolvedOxygenMgL(2f):F1} mg/L | Baro {eco.BarometricHpa:F1} hPa ({eco.BarometricTrendHpaPer3Hr:+0.0;-0.0}/3h {eco.FrontPhase}) | Tide {eco.CurrentTidalStage} | Solunar x{eco.SolunarActivityMultiplier:F2} | Wind {eco.WindWorldMps.magnitude:F1} m/s";

            GUI.Label(new Rect(20, 10, Screen.width - 40, 20), $"<b>PROJECT ABYSSAL HORIZON</b> — {mapLabel}");
            GUI.Label(new Rect(20, 28, Screen.width - 40, 20), envLine);
        }

        private void DrawBottomLeftNarakaStatus()
        {
            var angler = _boot.Angler;
            if (angler == null) return;

            Rect panel = new Rect(10, Screen.height - 170, 320, 160);
            GUI.Box(panel, "NARAKA ANGLER & STEALTH");

            float stam = angler.Stealth != null ? angler.Stealth.StaminaNormalized : 1f;
            GUI.Label(new Rect(20, panel.y + 22, 290, 20), $"Stamina: {stam * 100f:F0}% | Rig: {angler.CameraDirector.ActiveRig} (FOV {angler.CameraDirector.BaseFov:F0}°)");
            DrawBar(new Rect(20, panel.y + 42, 290, 12), stam, new Color(0.20f, 0.85f, 0.45f));

            if (angler.Stealth != null)
            {
                GUI.Label(new Rect(20, panel.y + 58, 290, 20), $"Noise Radius: {angler.Stealth.NoiseRadiusMeters:F1} m | Shadow: {angler.Stealth.ShadowProjection01 * 100f:F0}% | {angler.Stealth.CurrentSurface}");
            }

            string lockStr = angler.CameraDirector.LockOnEnabled ? "ON (Camera-Only)" : "OFF";
            GUI.Label(new Rect(20, panel.y + 78, 300, 76),
                "WASD Move | Space Jump/Climb | Shift Dodge/Sprint\n" +
                "C Crouch/Slide | Q Mark Spot | Alt Free-Look\n" +
                $"~ Lock-On [{lockStr}] | U Underwater | L Sonar\n" +
                "Tab Tackle/FOV | M 100 Maps | F Fishpedia | Esc Mouse");
        }

        private void DrawBottomCenterActionBar()
        {
            var phys = _boot.PhysicsSubsystem;
            var ecoSys = _boot.FishEcosystem;

            float w = 440f;
            float x = (Screen.width - w) * 0.5f;
            float y = Screen.height - 132f;

            // Hooked Fish Boss Bar
            if (ecoSys != null && ecoSys.HasActiveHeroFish && ecoSys.HeroState == HeroFishState.HookedFight)
            {
                Rect fishBox = new Rect(x, y - 58, w, 52);
                GUI.Box(fishBox, $"FIGHTING: {ecoSys.HeroSpecies.commonNameVI} ({ecoSys.HeroSpecies.commonNameEN}) — {ecoSys.HeroWeightKg:F2} kg [{ecoSys.HeroMorph}]");
                DrawBar(new Rect(x + 12, fishBox.y + 24, w - 24, 16), ecoSys.HeroStamina01, new Color(0.95f, 0.42f, 0.15f));
            }

            GUI.Box(new Rect(x, y, w, 122), $"PHASE: {phys.Phase} | {phys.ActiveLoadout.SlotName}");

            // Focus Cast Charge Bar or Presentation Score
            if (phys.Phase == AnglingPhase.ChargingCast)
            {
                GUI.Label(new Rect(x + 14, y + 24, w - 28, 20), $"FOCUS CAST POWER: {phys.CastCharge01 * 100f:F0}%  (Press C / Shift to Focus-Cancel)");
                DrawBar(new Rect(x + 14, y + 44, w - 28, 16), phys.CastCharge01, new Color(0.18f, 0.85f, 0.95f));
            }
            else
            {
                GUI.Label(new Rect(x + 14, y + 24, w - 28, 20), $"Lure: {phys.ActiveLoadout.Lure.DisplayName} | Presentation: {phys.PresentationScore01 * 100f:F0}% | Line Out: {phys.PaidOutLineMeters:F1}m");
                DrawBar(new Rect(x + 14, y + 44, w - 28, 12), phys.PresentationScore01, new Color(0.25f, 0.78f, 0.95f));
            }

            GUI.Label(new Rect(x + 14, y + 62, w - 28, 20), $"Rod: {phys.ActiveLoadout.Rod.DisplayName} | Bend: {phys.LastElastica.TipDeflectionDegrees:F1}° | Stored Energy: {phys.LastElastica.StoredEnergyJoules:F1} J");
            GUI.Label(new Rect(x + 14, y + 82, w - 28, 20), $"Line: {phys.ActiveLoadout.Line.DisplayName} ({phys.ActiveLoadout.Line.KnotType}) | Hook: {phys.ActiveLoadout.Lure.Hook.HookType} {phys.ActiveLoadout.Lure.Hook.SizeLabel}");
            GUI.Label(new Rect(x + 14, y + 100, w - 28, 20), "Keys [1-4] Swap Rod | Hold LMB Cast/Reel | RMB Hookset/Pump | Wheel Drag/Brake");
        }

        private void DrawBottomRightPhysicsGauges()
        {
            var phys = _boot.PhysicsSubsystem;
            var spool = phys.LastSpoolState;
            float maxLineKg = LineAndHookPhysics.GetEffectiveBreakingStrengthKg(phys.ActiveLoadout.Line, phys.AbrasionWear01);

            Rect panel = new Rect(Screen.width - 330, Screen.height - 170, 320, 160);
            GUI.Box(panel, "120 Hz TACKLE & SPOOL PHYSICS");

            float tensionFrac = Mathf.Clamp01(phys.LineTensionKg / Mathf.Max(0.5f, maxLineKg));
            Color tensionCol = tensionFrac > 0.82f ? Color.red : tensionFrac > 0.55f ? new Color(1f, 0.72f, 0.15f) : new Color(0.2f, 0.85f, 0.9f);
            GUI.Label(new Rect(panel.x + 12, panel.y + 22, 296, 20), $"Line Tension: {phys.LineTensionKg:F2} / {maxLineKg:F1} kg (Abrasion {phys.AbrasionWear01 * 100f:F0}%)");
            DrawBar(new Rect(panel.x + 12, panel.y + 42, 296, 14), tensionFrac, tensionCol);

            GUI.Label(new Rect(panel.x + 12, panel.y + 60, 296, 20), $"Spool Fill: {spool.FillFraction01 * 100f:F1}% ({spool.RemainingLineMeters:F0}m) | Ø {spool.CurrentDiameterMm:F1}mm | IPT {spool.CmPerTurn:F1} cm");
            DrawBar(new Rect(panel.x + 12, panel.y + 80, 296, 12), spool.FillFraction01, spool.IsSpoolDepletionWarning ? new Color(1f, 0.35f, 0.2f) : new Color(0.35f, 0.75f, 1f));

            GUI.Label(new Rect(panel.x + 12, panel.y + 98, 296, 20), $"Base Drag: {spool.BaseDragKg:F1} kg -> Effective: {spool.EffectiveDragKg:F1} kg (+{spool.DragSurgePercent:F1}%)");
            GUI.Label(new Rect(panel.x + 12, panel.y + 118, 296, 20), $"Drag Temp: {spool.DragTemperatureC:F0}°C {(spool.IsDragOverheating ? "[OVERHEAT!]" : "")} | Brake: {phys.ActiveLoadout.Reel.BrakeType} {phys.ActiveLoadout.Reel.BrakeDial * 100f:F0}%");

            if (spool.IsSpoolDepletionWarning)
                GUI.Label(new Rect(panel.x + 12, panel.y + 136, 296, 20), "<color=yellow>WARNING: <50% Spool! Effective drag surging — back off drag!</color>");
        }

        private void DrawLiveScopeMfd()
        {
            var sonar = _boot.LiveScopeSonar;
            Rect box = new Rect(Screen.width - 284, 60, 274, 224);
            GUI.Box(box, $"LIVESCOPE MFD — {sonar.Mode} ({sonar.DisplayRangeMeters:F0}m)");

            if (sonar.MfdTexture != null)
                GUI.DrawTexture(new Rect(box.x + 9, box.y + 24, 256, 154), sonar.MfdTexture);

            GUI.Label(new Rect(box.x + 10, box.y + 180, 254, 18), $"Real Spatial Fish in Cone: {sonar.DetectedFishCount} | Spot-Lock: {(sonar.GpsSpotLockEnabled ? "ON" : "OFF")}");

            if (GUI.Button(new Rect(box.x + 10, box.y + 198, 78, 20), "Mode")) sonar.CycleMode();
            if (GUI.Button(new Rect(box.x + 92, box.y + 198, 42, 20), "-10m")) sonar.AdjustRange(-10f);
            if (GUI.Button(new Rect(box.x + 138, box.y + 198, 42, 20), "+10m")) sonar.AdjustRange(10f);
            if (GUI.Button(new Rect(box.x + 184, box.y + 198, 80, 20), "Spot-Lock")) sonar.ToggleSpotLock();
        }

        private void DrawCounterSurgeBanner()
        {
            float rem = _boot.PhysicsSubsystem.CounterSurgeRemainingTime;
            Rect r = new Rect(Screen.width * 0.5f - 210, Screen.height * 0.28f, 420, 64);
            GUI.Box(r, "");
            GUI.Label(new Rect(r.x + 16, r.y + 10, r.width - 32, 24), "<size=16><b><color=yellow>COUNTER-SURGE! PRESS [E] OR [MOUSE4]</color></b></size>");
            DrawBar(new Rect(r.x + 16, r.y + 38, r.width - 32, 14), Mathf.Clamp01(rem / 0.65f), Color.yellow);
        }

        private void DrawToastBanner()
        {
            Rect r = new Rect(Screen.width * 0.5f - 280, 58, 560, 28);
            GUI.Box(r, _toastMessage);
        }

        private void DrawTackleBoxModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 270, 96, 540, 380);
            GUI.Box(r, "TACKLE BOX & PC CAMERA / ACCESSIBILITY SETTINGS");

            float y = r.y + 30;
            var cam = _boot.Angler.CameraDirector;
            GUI.Label(new Rect(r.x + 16, y, 220, 22), $"PC Camera FOV Slider: {cam.BaseFov:F0}°");
            cam.BaseFov = GUI.HorizontalSlider(new Rect(r.x + 230, y + 5, 280, 20), cam.BaseFov, 75f, 110f);

            y += 30;
            cam.CameraOnlyLockOn = GUI.Toggle(new Rect(r.x + 16, y, 260, 22), cam.CameraOnlyLockOn, " Camera-Only Lock-on (Free 360° WASD)");
            _boot.Angler.HoldToReelAccessibility = GUI.Toggle(new Rect(r.x + 280, y, 240, 22), _boot.Angler.HoldToReelAccessibility, " Hold-to-Reel Accessibility");

            y += 36;
            GUI.Label(new Rect(r.x + 16, y, 500, 22), "<b>Quick Equip 4 Tackle Presets (8 Rod Classes Architecture):</b>");
            y += 24;
            var slots = _boot.PhysicsSubsystem.AllSlots;
            for (int i = 0; i < slots.Length; i++)
            {
                if (GUI.Button(new Rect(r.x + 16, y + i * 32, 508, 28), $"{slots[i].SlotName} — {slots[i].Rod.DisplayName} | {slots[i].Reel.BrakeType} | {slots[i].Lure.DisplayName}"))
                    _boot.PhysicsSubsystem.EquipSlot(i);
            }

            if (GUI.Button(new Rect(r.x + r.width - 110, r.y + r.height - 36, 94, 26), "Close"))
            {
                _showTackleBox = false;
                _boot.Angler.SetCursorLock(true);
            }
        }

        private void DrawMapAtlasModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 360, 76, 720, 480);
            GUI.Box(r, $"100-MAP WORLD ATLAS (12 MASTER BIOMES) — Loaded: {_boot.MapCatalog.AllMaps.Count} Maps");

            // Biome quick filter row
            string[] filters = { "ALL", "SEAsiaMekong", "AmazonCongo", "MangroveEstuary", "TropicalCoralReef", "NorthAmericaTemperate", "AlpineMountainStream", "EuropeanCarpRiver", "NordicFjord", "ArcticIceTundra", "SurfAndRock", "OffshorePelagic", "UrbanHarbor" };
            float fx = r.x + 12;
            float fy = r.y + 26;
            for (int i = 0; i < filters.Length; i++)
            {
                if (GUI.Button(new Rect(fx, fy, 108, 20), filters[i] == "ALL" ? "All (100)" : filters[i].Substring(0, Math.Min(12, filters[i].Length))))
                    _selectedBiomeFilter = filters[i];
                fx += 112;
                if (fx > r.x + r.width - 116) { fx = r.x + 12; fy += 24; }
            }

            Rect viewRect = new Rect(r.x + 12, fy + 28, r.width - 24, r.height - (fy - r.y) - 72);
            var maps = _boot.MapCatalog.AllMaps;
            int visibleCount = 0;
            for (int i = 0; i < maps.Count; i++)
                if (_selectedBiomeFilter == "ALL" || maps[i].BiomeID == _selectedBiomeFilter) visibleCount++;

            _mapScroll = GUI.BeginScrollView(viewRect, _mapScroll, new Rect(0, 0, viewRect.width - 20, visibleCount * 30 + 10));
            int row = 0;
            for (int i = 0; i < maps.Count; i++)
            {
                var m = maps[i];
                if (_selectedBiomeFilter != "ALL" && m.BiomeID != _selectedBiomeFilter) continue;
                string label = $"{m.MapID} | {m.DisplayNameVI} ({m.Country}) — {m.BiomeID} | {m.BaseWaterTempC:F0}°C | {m.SalinityPPT:F1} ppt | {m.PrimaryStyle}";
                if (GUI.Button(new Rect(4, row * 30, viewRect.width - 28, 26), label))
                {
                    _boot.LoadMapById(m.MapID);
                    _showMapAtlas = false;
                    _boot.Angler.SetCursorLock(true);
                }
                row++;
            }
            GUI.EndScrollView();

            if (GUI.Button(new Rect(r.x + r.width - 110, r.y + r.height - 34, 94, 24), "Close"))
            {
                _showMapAtlas = false;
                _boot.Angler.SetCursorLock(true);
            }
        }

        private void DrawFishpediaModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 360, 76, 720, 480);
            var db = _boot.SpeciesDatabase;
            int catches = _boot.FishEcosystem != null ? _boot.FishEcosystem.CatchHistory.Count : 0;
            GUI.Box(r, $"FISHPEDIA IGFA ENCYCLOPEDIA — {db.Count} Species | Session Catches: {catches}");

            Rect viewRect = new Rect(r.x + 12, r.y + 30, r.width - 24, r.height - 74);
            _fishScroll = GUI.BeginScrollView(viewRect, _fishScroll, new Rect(0, 0, viewRect.width - 20, db.Count * 34 + 10));
            for (int i = 0; i < db.Count; i++)
            {
                var sp = db.AllSpecies[i];
                GUI.Box(new Rect(4, i * 34, viewRect.width - 28, 30),
                    $"{sp.id} | {sp.commonNameVI} ({sp.commonNameEN}) — <i>{sp.scientificName}</i> | IGFA: {sp.maxIGFAWeightKg:F1} kg | {sp.tempMinC}-{sp.tempMaxC}°C | {sp.fightArchetype}");
            }
            GUI.EndScrollView();

            if (GUI.Button(new Rect(r.x + r.width - 110, r.y + r.height - 34, 94, 24), "Close"))
            {
                _showFishpedia = false;
                _boot.Angler.SetCursorLock(true);
            }
        }

        private static void DrawBar(Rect rect, float fill01, Color col)
        {
            Color prev = GUI.color;
            GUI.color = new Color(0.1f, 0.14f, 0.18f, 0.9f);
            GUI.DrawTexture(rect, Texture2D.whiteTexture);
            GUI.color = col;
            GUI.DrawTexture(new Rect(rect.x, rect.y, rect.width * Mathf.Clamp01(fill01), rect.height), Texture2D.whiteTexture);
            GUI.color = prev;
        }
    }
}
