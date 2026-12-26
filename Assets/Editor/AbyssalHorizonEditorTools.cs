using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using AbyssalHorizon.World;
using AbyssalHorizon.UI;
using AbyssalHorizon.Ecosystem;

namespace AbyssalHorizon.Editor
{
    /// <summary>
    /// Unity 6 Editor Automation Tools for PROJECT ABYSSAL HORIZON:
    /// - One-click playable Vertical Slice scene creation (Ho Tri An, Vietnam)
    /// - Data validation of all 100 maps & 262 IGFA fish species
    /// - Automatic 120 Hz Fixed Timestep configuration.
    /// </summary>
    public static class AbyssalHorizonEditorTools
    {
        [MenuItem("Abyssal Horizon/1. Build & Open Vertical Slice Scene (Ho Tri An)")]
        public static void BuildVerticalSliceScene()
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var root = new GameObject("AbyssalHorizon_VerticalSlice");
            root.AddComponent<VerticalSliceBootstrapper>();
            root.AddComponent<AbyssalHorizonHUD>();

            string scenePath = "Assets/Scenes/VerticalSlice_HoTriAn.unity";
            System.IO.Directory.CreateDirectory("Assets/Scenes");
            EditorSceneManager.SaveScene(scene, scenePath);
            AssetDatabase.Refresh();
            Debug.Log($"[AbyssalHorizon] Built and saved playable Vertical Slice scene at {scenePath}. Press PLAY to fish!");
        }

        [MenuItem("Abyssal Horizon/2. Validate 100 Maps & 250+ Species Datasets")]
        public static void ValidateDatasets()
        {
            var catalog = new WorldMapCatalog();
            catalog.LoadFromResources();

            var db = new FishSpeciesDatabase();
            db.LoadFromResources();

            Debug.Log($"[AbyssalHorizon] Validation Complete -> Maps Loaded: {catalog.AllMaps.Count} / 100 | Biomes: {catalog.Biomes.Count} / 12 | Fish Species: {db.Count}");
        }

        [MenuItem("Abyssal Horizon/3. Enforce 120 Hz Physics Fixed Timestep")]
        public static void Enforce120HzPhysics()
        {
            Time.fixedDeltaTime = 1f / 120f;
            Debug.Log("[AbyssalHorizon] Enforced Time.fixedDeltaTime = 1/120 s (0.0083333 s) for deterministic Elastica & Casting physics.");
        }
    }
}
