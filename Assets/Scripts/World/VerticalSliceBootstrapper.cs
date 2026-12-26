using System;
using System.Collections.Generic;
using UnityEngine;
using AbyssalHorizon.Physics;
using AbyssalHorizon.Ecosystem;
using AbyssalHorizon.Character;
using AbyssalHorizon.Sonar;

namespace AbyssalHorizon.World
{
    /// <summary>
    /// Complete Playable Vertical Slice Bootstrapper & 100-Map Dynamic World Loader.
    /// Builds terrain + realistic bathymetry + climbable Naraka rocky outcrops (ghenh da)
    /// + submerged snags/reefs + animated water surface (HDRP Water sync ready)
    /// + fishing boat + wooden pier + shoreline vegetation zones + full gameplay loop.
    /// Defaults to MAP_001 (Ho Tri An, Vietnam) and supports live travel to all 100 maps!
    /// </summary>
    public sealed class VerticalSliceBootstrapper : MonoBehaviour
    {
        [Header("Startup Configuration")]
        [SerializeField] private string _initialMapId = "MAP_001"; // Ho Tri An, Vietnam
        [SerializeField] private float _waterLevelY = 0f;

        private WorldMapCatalog _mapCatalog;
        private FishSpeciesDatabase _speciesDb;
        private MapManifestRecord _currentMap;

        private GameObject _worldPropsRoot;
        private Material _waterMat;
        private Light _sunLight;
        private FishingPhysicsSubsystem _physics;
        private EcoWeatherSubsystem _eco;
        private TwoTierFishEcosystem _ecosystem;
        private LiveScopeSonarController _sonar;
        private NarakaAnglerController _angler;
        private AnglerCameraDirector _camDirector;
        private readonly List<Vector3> _submergedSnags = new List<Vector3>();
        private int _mapSeed = 101;
        private float _maxDepthM = 14f;

        public WorldMapCatalog MapCatalog => _mapCatalog;
        public FishSpeciesDatabase SpeciesDatabase => _speciesDb;
        public MapManifestRecord CurrentMap => _currentMap;
        public FishingPhysicsSubsystem PhysicsSubsystem => _physics;
        public EcoWeatherSubsystem EcoWeather => _eco;
        public TwoTierFishEcosystem FishEcosystem => _ecosystem;
        public LiveScopeSonarController LiveScopeSonar => _sonar;
        public NarakaAnglerController Angler => _angler;

        private void Awake()
        {
            _mapCatalog = new WorldMapCatalog();
            _mapCatalog.LoadFromResources();

            _speciesDb = new FishSpeciesDatabase();
            _speciesDb.LoadFromResources();

            SetupLighting();
            SetupCoreSubsystems();
            SetupAnglerAndCamera();

            string startMap = string.IsNullOrEmpty(_initialMapId) ? "MAP_001" : _initialMapId;
            LoadMapById(startMap);
        }

        private void Update()
        {
            if (_eco == null || _physics == null || _angler == null) return;

            float dt = Time.deltaTime;
            Vector2 current = _eco.SampleCurrentXZ(_physics.LurePosition);
            _physics.SetEnvironmentVectors(_waterLevelY, _eco.WindWorldMps, current);

            float hookedKg = (_ecosystem != null && _ecosystem.HasActiveHeroFish) ? _ecosystem.HeroWeightKg : 0f;
            _angler.SetEnvironmentTelemetry(_waterLevelY, current, _eco.SunElevationDeg, hookedKg);

            // Update dynamic sun angle and water shader parameters (wind -> wave amp, polarized glare)
            if (_sunLight != null)
            {
                float elev = Mathf.Clamp(_eco.SunElevationDeg, 6f, 75f);
                _sunLight.transform.rotation = Quaternion.Euler(elev, _eco.TimeOfDayHours * 15f - 90f, 0f);
                _sunLight.intensity = Mathf.Lerp(0.35f, 1.55f, _eco.LightIntensity01);
            }

            if (_waterMat != null)
            {
                float waveAmp = Mathf.Clamp(0.06f + _eco.WindWorldMps.magnitude * 0.025f, 0.06f, 0.45f);
                _waterMat.SetFloat("_WaveAmplitude", waveAmp);
                _waterMat.SetVector("_CurrentXZ", new Vector4(current.x, current.y, 0f, 0f));
                float polarized = (_camDirector != null && _camDirector.PolarizedGlareReductionActive) ? 1f : 0f;
                _waterMat.SetFloat("_PolarizedGlare", polarized);
            }

            // Tick Two-Tier Fish Ecosystem
            float noiseR = _angler.Stealth != null ? _angler.Stealth.NoiseRadiusMeters : 3f;
            float shadow = _angler.Stealth != null ? _angler.Stealth.ShadowProjection01 : 0.4f;
            _ecosystem?.TickEcosystem(dt, _angler.transform.position, noiseR, shadow);

            // Tick Real Forward-Facing LiveScope Sonar
            if (_sonar != null)
            {
                Vector3 fwd = Quaternion.Euler(0f, _camDirector.OrbitYaw, 0f) * Vector3.forward;
                bool lureWet = _physics.Phase == AnglingPhase.LureInWater || _physics.Phase == AnglingPhase.BiteWindow || _physics.Phase == AnglingPhase.FishHooked;
                _sonar.ScanAndRender(_angler.transform.position, fwd, _physics.LurePosition, lureWet);
            }
        }

        public void LoadMapById(string mapId)
        {
            MapManifestRecord found = null;
            for (int i = 0; i < _mapCatalog.AllMaps.Count; i++)
            {
                if (_mapCatalog.AllMaps[i].MapID == mapId)
                {
                    found = _mapCatalog.AllMaps[i];
                    break;
                }
            }

            if (found == null && _mapCatalog.AllMaps.Count > 0)
                found = _mapCatalog.AllMaps[0];

            if (found == null)
            {
                found = new MapManifestRecord
                {
                    MapID = "MAP_001",
                    BiomeID = "SEAsiaMekong",
                    DisplayNameVI = "Hồ Trị An (Đồng Nai)",
                    DisplayNameEN = "Tri An Reservoir",
                    Country = "Vietnam",
                    Lat = 11.1167f,
                    Lon = 107.0833f,
                    SalinityPPT = 0.2f,
                    BaseWaterTempC = 27.5f,
                    WaterTint = new Color(0.22f, 0.42f, 0.36f),
                    PrimaryStyle = "Lure Snakehead / Giant Barb / Catfish"
                };
            }

            _currentMap = found;
            _mapSeed = Mathf.Abs(found.MapID.GetHashCode()) % 10000;
            var biome = _mapCatalog.GetBiomeProfile(found.BiomeID);
            _maxDepthM = biome.MaxWaterDepthM;

            _eco.ConfigureForMap(found.Lat, found.Lon, found.BaseWaterTempC, found.SalinityPPT);
            RebuildProceduralEnvironment(found, biome);

            // Reset Angler onto shoreline overlook
            var cc = _angler.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = false;
            _angler.transform.position = new Vector3(0f, SampleTerrainHeight(new Vector3(0f, 0f, -6f)) + 0.35f, -6f);
            _angler.transform.rotation = Quaternion.identity;
            if (cc != null) cc.enabled = true;

            _physics.CompleteCatchAndReset();
            _ecosystem.PopulateForBiome(found.MapID, found.BiomeID, _submergedSnags);
        }

        /// <summary>
        /// Analytic shoreline + river/lake bathymetry heightfield (meters relative to WaterLevelY = 0).
        /// Z < 0 is riverbank & climbable hills; Z > 0 slopes into gravel shelf, drop-off, and deep channel.
        /// </summary>
        public float SampleTerrainHeight(Vector3 worldPos)
        {
            float x = worldPos.x;
            float z = worldPos.z;
            float seedOff = _mapSeed * 0.013f;

            // Curving shoreline contour along X
            float shoreZ = Mathf.Sin(x * 0.055f + seedOff) * 5.0f + Mathf.Cos(x * 0.11f - seedOff) * 2.2f;
            float distIntoWater = z - shoreZ;

            float macroNoise = (Mathf.PerlinNoise(x * 0.03f + seedOff, z * 0.03f + seedOff) - 0.5f) * 3.8f;
            float detailNoise = (Mathf.PerlinNoise(x * 0.14f + 41f, z * 0.14f + 17f) - 0.5f) * 0.85f;

            if (distIntoWater < 0f)
            {
                // Dry bank & rolling hills behind shoreline
                float bankSlope = Mathf.Min(16f, -distIntoWater * 0.24f);
                return _waterLevelY + bankSlope + macroNoise * 0.45f + detailNoise * 0.35f;
            }
            else
            {
                // Realistic bathymetry: shallow 0-60cm gravel/reed shelf -> steep drop-off -> deep channel
                float shelf = Mathf.Clamp01(distIntoWater / 12f) * 1.4f;
                float dropOff = Mathf.Clamp01((distIntoWater - 10f) / 38f) * (_maxDepthM - 1.4f);
                float hole = Mathf.PerlinNoise(x * 0.045f + seedOff, z * 0.045f) * 2.4f;
                return _waterLevelY - (shelf + dropOff + hole * Mathf.Clamp01(distIntoWater / 18f));
            }
        }

        private void SetupLighting()
        {
            _sunLight = FindFirstObjectByType<Light>();
            if (_sunLight == null)
            {
                var lightGo = new GameObject("DirectionalSunLight");
                _sunLight = lightGo.AddComponent<Light>();
                _sunLight.type = LightType.Directional;
                _sunLight.shadows = LightShadows.Soft;
                _sunLight.color = new Color(1.0f, 0.96f, 0.88f);
                _sunLight.intensity = 1.35f;
            }
        }

        private void SetupCoreSubsystems()
        {
            var sysGo = new GameObject("AbyssalCoreSubsystems");
            sysGo.transform.SetParent(transform, false);

            _physics = sysGo.AddComponent<FishingPhysicsSubsystem>();
            _eco = sysGo.AddComponent<EcoWeatherSubsystem>();
            _ecosystem = sysGo.AddComponent<TwoTierFishEcosystem>();
            _sonar = sysGo.AddComponent<LiveScopeSonarController>();

            Bounds waterBounds = new Bounds(new Vector3(0f, -6f, 44f), new Vector3(110f, 16f, 76f));
            _ecosystem.Initialize(_speciesDb, _eco, _physics, _waterLevelY, waterBounds, SampleTerrainHeight);
            _sonar.Initialize(_ecosystem, _eco, _waterLevelY, SampleTerrainHeight);
        }

        private void SetupAnglerAndCamera()
        {
            Camera cam = Camera.main;
            if (cam == null)
            {
                var camGo = new GameObject("MainCamera");
                camGo.tag = "MainCamera";
                cam = camGo.AddComponent<Camera>();
                camGo.AddComponent<AudioListener>();
            }
            cam.farClipPlane = 450f;
            cam.clearFlags = CameraClearFlags.SolidColor;

            var anglerGo = new GameObject("NarakaAnglerPlayer");
            var cc = anglerGo.AddComponent<CharacterController>();
            cc.height = 1.8f;
            cc.radius = 0.36f;
            cc.center = new Vector3(0f, 0.9f, 0f);
            cc.stepOffset = 0.45f;

            var stealth = anglerGo.AddComponent<AnglerStealthComponent>();
            var visuals = anglerGo.AddComponent<ProceduralAnglerVisuals>();
            visuals.BuildProceduralRig(anglerGo.transform);

            _camDirector = cam.gameObject.AddComponent<AnglerCameraDirector>();
            _camDirector.Initialize(anglerGo.transform, cam);

            _angler = anglerGo.AddComponent<NarakaAnglerController>();
            _angler.WireDependencies(stealth, _camDirector, _physics, visuals, _waterLevelY, SampleTerrainHeight);
        }

        private void RebuildProceduralEnvironment(MapManifestRecord map, MasterBiomeProfile biome)
        {
            if (_worldPropsRoot != null) Destroy(_worldPropsRoot);
            _worldPropsRoot = new GameObject($"World_{map.MapID}_{map.BiomeID}");
            _submergedSnags.Clear();

            if (Camera.main != null) Camera.main.backgroundColor = biome.SkyHorizonColor;
            RenderSettings.fog = true;
            RenderSettings.fogColor = biome.SkyHorizonColor;
            RenderSettings.fogDensity = 0.0045f;

            // 1. Sculpted Terrain + Underwater Bathymetry Mesh (160m x 160m grid)
            BuildTerrainMesh(_worldPropsRoot.transform, biome);

            // 2. Animated Multi-Wave Water Surface (ready to swap/sync with HDRP WaterSurface)
            BuildWaterSurface(_worldPropsRoot.transform, map.WaterTint);

            // 3. Climbable Naraka Rocky Headlands / Ghenh Da along shoreline for elevated sight-casting!
            var rng = new System.Random(_mapSeed + 7);
            int rockCount = Mathf.RoundToInt(22 * biome.RockDensity) + 6;
            for (int i = 0; i < rockCount; i++)
            {
                float rx = (float)(rng.NextDouble() * 110.0 - 55.0);
                float rz = (float)(rng.NextDouble() * 18.0 - 11.0);
                float ry = SampleTerrainHeight(new Vector3(rx, 0f, rz));
                float scaleW = (float)(1.8 + rng.NextDouble() * 3.4);
                float scaleH = (float)(0.9 + rng.NextDouble() * 1.45); // Ideal 0.9m - 2.1m Naraka vault-climb ledges!

                var rock = GameObject.CreatePrimitive(PrimitiveType.Cube);
                rock.name = $"ClimbableRock_{i}";
                rock.transform.SetParent(_worldPropsRoot.transform, false);
                rock.transform.position = new Vector3(rx, ry + scaleH * 0.42f, rz);
                rock.transform.rotation = Quaternion.Euler((float)rng.NextDouble() * 6f, (float)rng.NextDouble() * 360f, (float)rng.NextDouble() * 6f);
                rock.transform.localScale = new Vector3(scaleW, scaleH, scaleW * 0.85f);
                ApplyColor(rock, biome.RockColor * Mathf.Lerp(0.82f, 1.15f, (float)rng.NextDouble()));
            }

            // 4. Submerged Snags / Fallen Timber / Coral Reefs (visible on LiveScope & used by ReefDiver/CoverSnagger AI!)
            for (int i = 0; i < 16; i++)
            {
                float sx = (float)(rng.NextDouble() * 90.0 - 45.0);
                float sz = (float)(14.0 + rng.NextDouble() * 58.0);
                float bedY = SampleTerrainHeight(new Vector3(sx, 0f, sz));
                Vector3 snagPos = new Vector3(sx, bedY + 0.9f, sz);
                _submergedSnags.Add(snagPos);

                var snag = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                snag.name = $"SubmergedStructure_{i}";
                snag.transform.SetParent(_worldPropsRoot.transform, false);
                snag.transform.position = snagPos;
                snag.transform.rotation = Quaternion.Euler(28f, (float)rng.NextDouble() * 360f, 14f);
                snag.transform.localScale = new Vector3(0.8f, 2.2f, 0.8f);
                ApplyColor(snag, map.BiomeID == "TropicalCoralReef" ? new Color(0.75f, 0.42f, 0.38f) : new Color(0.28f, 0.21f, 0.14f));
            }

            // 5. Shoreline Ecological Zonation: Reeds (0-60cm), Lily Pads (0.5-3m), Forest Canopy (dry bank)
            int treeCount = Mathf.RoundToInt(42 * biome.TreeDensity);
            for (int i = 0; i < treeCount; i++)
            {
                float tx = (float)(rng.NextDouble() * 130.0 - 65.0);
                float tz = (float)(-12.0 - rng.NextDouble() * 44.0);
                float ty = SampleTerrainHeight(new Vector3(tx, 0f, tz));
                SpawnProceduralTree(_worldPropsRoot.transform, new Vector3(tx, ty, tz), biome.FoliageColor, (float)(0.85 + rng.NextDouble() * 0.7));
            }

            int lilyCount = Mathf.RoundToInt(45 * biome.LilyPadDensity);
            for (int i = 0; i < lilyCount; i++)
            {
                float lx = (float)(rng.NextDouble() * 90.0 - 45.0);
                float lz = (float)(6.0 + rng.NextDouble() * 14.0);
                var pad = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                pad.name = $"LilyPad_{i}";
                pad.transform.SetParent(_worldPropsRoot.transform, false);
                pad.transform.position = new Vector3(lx, _waterLevelY + 0.03f, lz);
                pad.transform.localScale = new Vector3(0.65f, 0.02f, 0.65f);
                Destroy(pad.GetComponent<Collider>());
                ApplyColor(pad, new Color(0.18f, 0.45f, 0.16f));
            }

            // 6. Wooden Pier & Docked Bass/Fishing Boat with LiveScope Transducer Visual
            BuildPierAndBoat(_worldPropsRoot.transform);
        }

        private void BuildTerrainMesh(Transform parent, MasterBiomeProfile biome)
        {
            const int res = 72;
            const float size = 180f;
            var mesh = new Mesh { name = "ProceduralBathymetryTerrain" };
            var verts = new Vector3[(res + 1) * (res + 1)];
            var colors = new Color[verts.Length];
            var uvs = new Vector2[verts.Length];
            var tris = new int[res * res * 6];

            for (int z = 0; z <= res; z++)
            {
                for (int x = 0; x <= res; x++)
                {
                    float fx = (x / (float)res - 0.5f) * size;
                    float fz = (z / (float)res - 0.35f) * size;
                    float fy = SampleTerrainHeight(new Vector3(fx, 0f, fz));
                    int idx = z * (res + 1) + x;
                    verts[idx] = new Vector3(fx, fy, fz);
                    uvs[idx] = new Vector2(x / (float)res, z / (float)res);
                    colors[idx] = fy < _waterLevelY - 0.5f ? biome.TerrainBankColor * 0.55f : biome.TerrainBankColor;
                }
            }

            int ti = 0;
            for (int z = 0; z < res; z++)
            {
                for (int x = 0; x < res; x++)
                {
                    int i0 = z * (res + 1) + x;
                    tris[ti++] = i0;
                    tris[ti++] = i0 + res + 1;
                    tris[ti++] = i0 + 1;
                    tris[ti++] = i0 + 1;
                    tris[ti++] = i0 + res + 1;
                    tris[ti++] = i0 + res + 2;
                }
            }

            mesh.vertices = verts;
            mesh.uv = uvs;
            mesh.colors = colors;
            mesh.triangles = tris;
            mesh.RecalculateNormals();

            var go = new GameObject("BathymetryTerrain");
            go.transform.SetParent(parent, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mr = go.AddComponent<MeshRenderer>();
            Shader s = Shader.Find("HDRP/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Diffuse");
            var mat = new Material(s) { color = biome.TerrainBankColor };
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", biome.TerrainBankColor);
            mr.sharedMaterial = mat;
            go.AddComponent<MeshCollider>().sharedMesh = mesh;
        }

        private void BuildWaterSurface(Transform parent, Color tint)
        {
            const int res = 64;
            const float size = 220f;
            var mesh = new Mesh { name = "AbyssalWaterMesh" };
            var verts = new Vector3[(res + 1) * (res + 1)];
            var uvs = new Vector2[verts.Length];
            var tris = new int[res * res * 6];

            for (int z = 0; z <= res; z++)
            {
                for (int x = 0; x <= res; x++)
                {
                    int idx = z * (res + 1) + x;
                    verts[idx] = new Vector3((x / (float)res - 0.5f) * size, _waterLevelY, (z / (float)res - 0.2f) * size);
                    uvs[idx] = new Vector2(x / (float)res, z / (float)res);
                }
            }

            int ti = 0;
            for (int z = 0; z < res; z++)
            {
                for (int x = 0; x < res; x++)
                {
                    int i0 = z * (res + 1) + x;
                    tris[ti++] = i0;
                    tris[ti++] = i0 + res + 1;
                    tris[ti++] = i0 + 1;
                    tris[ti++] = i0 + 1;
                    tris[ti++] = i0 + res + 1;
                    tris[ti++] = i0 + res + 2;
                }
            }

            mesh.vertices = verts;
            mesh.uv = uvs;
            mesh.triangles = tris;
            mesh.RecalculateNormals();

            var waterGo = new GameObject("AbyssalWaterSurface");
            waterGo.transform.SetParent(parent, false);
            waterGo.AddComponent<MeshFilter>().sharedMesh = mesh;
            var mr = waterGo.AddComponent<MeshRenderer>();
            Shader ws = Shader.Find("AbyssalHorizon/AbyssalWaterSurface") ?? Shader.Find("HDRP/Lit") ?? Shader.Find("Standard");
            _waterMat = new Material(ws);
            if (_waterMat.HasProperty("_ShallowColor")) _waterMat.SetColor("_ShallowColor", new Color(tint.r * 1.25f, tint.g * 1.25f, tint.b * 1.25f, 0.80f));
            if (_waterMat.HasProperty("_DeepColor")) _waterMat.SetColor("_DeepColor", new Color(tint.r * 0.35f, tint.g * 0.42f, tint.b * 0.52f, 0.94f));
            mr.sharedMaterial = _waterMat;
        }

        private void BuildPierAndBoat(Transform parent)
        {
            var pier = GameObject.CreatePrimitive(PrimitiveType.Cube);
            pier.name = "WoodenFishingPier";
            pier.transform.SetParent(parent, false);
            pier.transform.position = new Vector3(8.5f, _waterLevelY + 0.45f, 4.5f);
            pier.transform.localScale = new Vector3(3.2f, 0.25f, 14.0f);
            ApplyColor(pier, new Color(0.42f, 0.29f, 0.18f));

            var boatHull = GameObject.CreatePrimitive(PrimitiveType.Cube);
            boatHull.name = "BassBoat_LiveScopeEquipped";
            boatHull.transform.SetParent(parent, false);
            boatHull.transform.position = new Vector3(13.2f, _waterLevelY + 0.22f, 8.5f);
            boatHull.transform.localScale = new Vector3(2.2f, 0.65f, 5.4f);
            ApplyColor(boatHull, new Color(0.16f, 0.24f, 0.34f));
        }

        private static void SpawnProceduralTree(Transform parent, Vector3 pos, Color foliageColor, float scale)
        {
            var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "TreeTrunk";
            trunk.transform.SetParent(parent, false);
            trunk.transform.position = pos + Vector3.up * (2.2f * scale);
            trunk.transform.localScale = new Vector3(0.42f * scale, 2.2f * scale, 0.42f * scale);
            ApplyColor(trunk, new Color(0.32f, 0.22f, 0.14f));

            var canopy = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            canopy.name = "TreeCanopy";
            canopy.transform.SetParent(parent, false);
            canopy.transform.position = pos + Vector3.up * (4.8f * scale);
            canopy.transform.localScale = new Vector3(3.4f * scale, 2.8f * scale, 3.4f * scale);
            Destroy(canopy.GetComponent<Collider>());
            ApplyColor(canopy, foliageColor);
        }

        private static void ApplyColor(GameObject go, Color c)
        {
            var mr = go.GetComponent<Renderer>();
            if (mr == null) return;
            Shader s = Shader.Find("HDRP/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Diffuse");
            var mat = new Material(s) { color = c };
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", c);
            mr.sharedMaterial = mat;
        }
    }
}
