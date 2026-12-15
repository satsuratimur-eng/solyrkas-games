#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Unity.Netcode;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Combat;
using RustIsland.Building;
using RustIsland.Systems;
using RustIsland.AI;
using RustIsland.Networking;
using RustIsland.UI;

namespace RustIsland.EditorTools
{
    /// <summary>
    /// One-click Unity Editor & Headless CLI Builder:
    /// Configures URP Pipeline Asset, builds the complete Ultra URP Rust Island 3D scene,
    /// textured 8800m Terrain, Post-Processing Volume, Ocean, Player + HUD, and compiles Windows x64 EXE.
    /// </summary>
    public static class RustIslandSceneBuilder
    {
        private const string MainScenePath = "Assets/Scenes/RustIslandMain.unity";

        public static void EnsureURPPipelineAsset()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings"))
                AssetDatabase.CreateFolder("Assets", "Settings");

            string rpPath = "Assets/Settings/RustIsland_URPAsset.asset";
            var urpAsset = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(rpPath);
            if (urpAsset == null)
            {
                var rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
                AssetDatabase.CreateAsset(rendererData, "Assets/Settings/RustIsland_URPRenderer.asset");

                urpAsset = UniversalRenderPipelineAsset.Create(rendererData);
                urpAsset.shadowDistance = 360f;
                urpAsset.shadowCascadeCount = 4;
                urpAsset.supportsHDR = true;
                urpAsset.msaaSampleCount = 4;
                AssetDatabase.CreateAsset(urpAsset, rpPath);
                AssetDatabase.SaveAssets();
            }

            GraphicsSettings.defaultRenderPipeline = urpAsset;
            QualitySettings.renderPipeline = urpAsset;
        }

        private static TerrainLayer CreateProceduralGrassLayer()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings"))
                AssetDatabase.CreateFolder("Assets", "Settings");

            string layerPath = "Assets/Settings/IslandGrassLayer.terrainlayer";
            var existing = AssetDatabase.LoadAssetAtPath<TerrainLayer>(layerPath);
            if (existing != null) return existing;

            var tex = new Texture2D(256, 256, TextureFormat.RGBA32, true);
            var rng = new System.Random(1337);
            for (int y = 0; y < 256; y++)
            {
                for (int x = 0; x < 256; x++)
                {
                    float n = Mathf.PerlinNoise(x * 0.08f, y * 0.08f) * 0.65f + (float)rng.NextDouble() * 0.35f;
                    Color c = Color.Lerp(new Color(0.14f, 0.28f, 0.11f), new Color(0.24f, 0.40f, 0.16f), n);
                    tex.SetPixel(x, y, c);
                }
            }
            tex.Apply();
            File.WriteAllBytes(Path.Combine(Application.dataPath, "Settings/IslandGrassAlbedo.png"), tex.EncodeToPNG());
            AssetDatabase.Refresh();

            var importedTex = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Settings/IslandGrassAlbedo.png");
            var layer = new TerrainLayer
            {
                diffuseTexture = importedTex,
                tileSize = new Vector2(18f, 18f),
                smoothness = 0.08f,
                metallic = 0f
            };
            AssetDatabase.CreateAsset(layer, layerPath);
            AssetDatabase.SaveAssets();
            return layer;
        }

        [MenuItem("Rust Island/1. Build Complete Ultra URP Scene")]
        public static void BuildCompleteScene()
        {
            EnsureURPPipelineAsset();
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

            // 2. Ultra URP Sun + Moon + Global Post-Processing Volume + Physical Ocean
            var envRoot = new GameObject("Environment_URP");
            var sunObj = new GameObject("SunLight_Directional");
            sunObj.transform.SetParent(envRoot.transform);
            var sun = sunObj.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sun.intensity = 2.65f;
            sunObj.transform.rotation = Quaternion.Euler(44f, 38f, 0f);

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
            Shader litSh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var oceanMat = new Material(litSh) { color = new Color(0.06f, 0.30f, 0.48f, 0.94f) };
            if (oceanMat.HasProperty("_Smoothness")) oceanMat.SetFloat("_Smoothness", 0.92f);
            if (oceanMat.HasProperty("_Metallic")) oceanMat.SetFloat("_Metallic", 0.12f);
            AssetDatabase.CreateAsset(oceanMat, "Assets/Settings/OceanWaterMat.mat");
            ocean.GetComponent<Renderer>().sharedMaterial = oceanMat;

            var atmo = envRoot.AddComponent<DayNightAtmosphereURP>();
            atmo.SunLight = sun;
            atmo.MoonLight = moon;
            atmo.GlobalPostVolume = vol;
            atmo.OceanRenderer = ocean.GetComponent<Renderer>();

            // 3. Textured 8800x8800m Unity Terrain + Procedural World Generator
            var worldRoot = new GameObject("RustIslandWorld");
            Terrain terrain = ProceduralIslandGenerator.BuildUnityTerrain(worldRoot.transform);
            terrain.terrainData.terrainLayers = new[] { CreateProceduralGrassLayer() };
            AssetDatabase.CreateAsset(terrain.terrainData, "Assets/Settings/RustIslandTerrainData.asset");
            var gen = worldRoot.AddComponent<ProceduralIslandGenerator>();
            gen.AssetCatalog = catalog;

            // 4. First-Person Survivor Rig + Full Playable In-Game HUD
            var player = new GameObject("LocalSurvivor_FPS");
            float spawnY = WorldConfigAndMonuments.GetTerrainHeight(0f, 3420f) + 1.5f;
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
            cam.clearFlags = CameraClearFlags.Skybox;
            var urpCam = camObj.AddComponent<UniversalAdditionalCameraData>();
            urpCam.renderPostProcessing = true;
            camObj.AddComponent<AudioListener>();
            fps.CameraPivot = camObj.transform;
            wep.PlayerCamera = cam;
            gen.PlayerTransform = player.transform;

            // 5. Core Gameplay & Networking Managers
            var mgrs = new GameObject("GameplayManagers");
            var bldg = mgrs.AddComponent<BuildingSystem>();
            var elec = mgrs.AddComponent<ElectricityAndTurretSystem>();
            elec.Atmosphere = atmo;
            mgrs.AddComponent<FarmingAndPlumbingSystem>();
            mgrs.AddComponent<WorldEventsManager>();
            mgrs.AddComponent<NetworkManager>();
            mgrs.AddComponent<RustIslandNetworkManager>();

            var hud = player.AddComponent<RustIslandHUD>();
            hud.FpsController = fps;
            hud.Vitals = vitals;
            hud.Inventory = inv;
            hud.WeaponController = wep;
            hud.Building = bldg;

            if (!AssetDatabase.IsValidFolder("Assets/Scenes"))
                AssetDatabase.CreateFolder("Assets", "Scenes");
            EditorSceneManager.SaveScene(scene, MainScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(MainScenePath, true) };
            AssetDatabase.SaveAssets();
            Debug.Log("[Rust Island 3D] Complete Ultra URP Scene saved to " + MainScenePath);
        }

        [MenuItem("Rust Island/2. Build Windows 64-bit PC EXE")]
        public static void BuildWindows64Batch()
        {
            BuildCompleteScene();

            PlayerSettings.companyName = "Solyrkas Games";
            PlayerSettings.productName = "Rust Island 3D Unity";
            PlayerSettings.bundleVersion = "22.0";
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;
            PlayerSettings.defaultIsNativeResolution = true;
            PlayerSettings.runInBackground = true;

            string projectRoot = Directory.GetParent(Application.dataPath).FullName;
            string outDir = Path.Combine(Directory.GetParent(projectRoot).FullName, "RustIsland3D-Unity-PC");
            Directory.CreateDirectory(outDir);
            string exePath = Path.Combine(outDir, "RustIsland3D_Unity.exe");

            var opts = new BuildPlayerOptions
            {
                scenes = new[] { MainScenePath },
                locationPathName = exePath,
                target = BuildTarget.StandaloneWindows64,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result != BuildResult.Succeeded)
            {
                Debug.LogError("[Rust Island 3D] Windows x64 Build FAILED: " + report.summary.result);
                if (Application.isBatchMode) EditorApplication.Exit(1);
                return;
            }

            Debug.Log("[Rust Island 3D] Windows x64 Build SUCCEEDED: " + exePath + " (" + report.summary.totalSize + " bytes)");
        }
    }
}
#endif
