#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using Unity.Netcode;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Combat;
using RustIsland.Building;
using RustIsland.Systems;
using RustIsland.AI;
using RustIsland.Networking;

namespace RustIsland.EditorTools
{
    /// <summary>
    /// One-click Unity Editor Menu Builder: creates the complete Ultra URP Rust Island 3D scene,
    /// 8800m Terrain, Post-Processing Volume (ACES + Bloom + Vignette), Physical Ocean,
    /// Player Rig, World Managers, and RealisticAssetCatalog asset!
    /// </summary>
    public static class RustIslandSceneBuilder
    {
        [MenuItem("Rust Island/1. Build Complete Ultra URP Scene")]
        public static void BuildCompleteScene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // 1. Create or load RealisticAssetCatalog for AAA model overrides
            if (!AssetDatabase.IsValidFolder("Assets/Resources"))
                AssetDatabase.CreateFolder("Assets", "Resources");
            string catPath = "Assets/Resources/RealisticAssetCatalog.asset";
            var catalog = AssetDatabase.LoadAssetAtPath<RealisticAssetCatalog>(catPath);
            if (catalog == null)
            {
                catalog = ScriptableObject.CreateInstance<RealisticAssetCatalog>();
                AssetDatabase.CreateAsset(catalog, catPath);
                AssetDatabase.SaveAssets();
            }

            // 2. Ultra URP Sun + Moon + Global Post-Processing Volume
            var envRoot = new GameObject("Environment_URP");
            var sunObj = new GameObject("SunLight_Directional");
            sunObj.transform.SetParent(envRoot.transform);
            var sun = sunObj.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sun.intensity = 2.85f;

            var moonObj = new GameObject("MoonLight_Directional");
            moonObj.transform.SetParent(envRoot.transform);
            var moon = moonObj.AddComponent<Light>();
            moon.type = LightType.Directional;
            moon.intensity = 0f;

            var volObj = new GameObject("URP_GlobalPostVolume");
            volObj.transform.SetParent(envRoot.transform);
            var vol = volObj.AddComponent<Volume>();
            vol.isGlobal = true;

            var ocean = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ocean.name = "PhysicalOcean_18km";
            ocean.transform.SetParent(envRoot.transform);
            ocean.transform.position = new Vector3(0f, WorldConfigAndMonuments.WaterY, 0f);
            ocean.transform.localScale = new Vector3(1800f, 1f, 1800f);

            var atmo = envRoot.AddComponent<DayNightAtmosphereURP>();
            atmo.SunLight = sun;
            atmo.MoonLight = moon;
            atmo.GlobalPostVolume = vol;
            atmo.OceanRenderer = ocean.GetComponent<Renderer>();

            // 3. 8800x8800m Unity Terrain + Procedural World Generator
            var worldRoot = new GameObject("RustIslandWorld");
            ProceduralIslandGenerator.BuildUnityTerrain(worldRoot.transform);
            var gen = worldRoot.AddComponent<ProceduralIslandGenerator>();
            gen.AssetCatalog = catalog;

            // 4. First-Person Survivor Rig (CharacterController + Camera + Vitals + Inventory + Weapons)
            var player = new GameObject("LocalSurvivor_FPS");
            float spawnY = WorldConfigAndMonuments.GetTerrainHeight(0f, 3420f) + 1.2f;
            player.transform.position = new Vector3(0f, spawnY, 3420f);
            var fps = player.AddComponent<FirstPersonController>();
            var inv = player.AddComponent<InventoryAndDurability>();
            var vitals = player.AddComponent<PlayerVitals>();
            vitals.Inventory = inv;
            var wep = player.AddComponent<WeaponAndToolController>();
            wep.Inventory = inv;

            var camObj = new GameObject("MainCamera");
            camObj.tag = "MainCamera";
            camObj.transform.SetParent(player.transform);
            camObj.transform.localPosition = new Vector3(0f, 1.64f, 0f);
            var cam = camObj.AddComponent<Camera>();
            cam.nearClipPlane = 0.04f;
            cam.farClipPlane = 2400f;
            camObj.AddComponent<AudioListener>();
            fps.CameraPivot = camObj.transform;
            wep.PlayerCamera = cam;
            gen.PlayerTransform = player.transform;

            // 5. Core Gameplay & Networking Managers
            var mgrs = new GameObject("GameplayManagers");
            mgrs.AddComponent<BuildingSystem>();
            var elec = mgrs.AddComponent<ElectricityAndTurretSystem>();
            elec.Atmosphere = atmo;
            mgrs.AddComponent<FarmingAndPlumbingSystem>();
            mgrs.AddComponent<WorldEventsManager>();
            mgrs.AddComponent<NetworkManager>();
            mgrs.AddComponent<RustIslandNetworkManager>();

            if (!AssetDatabase.IsValidFolder("Assets/Scenes"))
                AssetDatabase.CreateFolder("Assets", "Scenes");
            EditorSceneManager.SaveScene(scene, "Assets/Scenes/RustIslandMain.unity");
            Selection.activeObject = catalog;
            Debug.Log("[Rust Island 3D] Complete Ultra URP Scene created at Assets/Scenes/RustIslandMain.unity! Assign realistic PBR Prefabs inside RealisticAssetCatalog.");
        }
    }
}
#endif
