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
    /// RTX 4090 ULTRA Unity 6 URP Scene & Build Pipeline:
    /// - 4096x4096 4-Cascade Soft Shadows (tight bias, 320m distance)
    /// - Real Screen Space Ambient Occlusion (SSAO) RendererFeature for contact shadows under EVERY object
    /// - 4-Biome 512x512 Normal-Mapped PBR Unity Terrain (Grass, Sand, Cliff Rock, Snow)
    /// - Realtime Sky ReflectionProbe + Procedural Skybox + SMAA High + RenderScale 1.0 (zero blur)
    /// - Compiles standalone Windows x64 EXE
    /// </summary>
    public static class RustIslandSceneBuilder
    {
        private const string MainScenePath = "Assets/Scenes/RustIslandMain.unity";

        public static void EnsureURPPipelineAsset()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings"))
                AssetDatabase.CreateFolder("Assets", "Settings");

            string rdPath = "Assets/Settings/RustIsland_URPRenderer.asset";
            string rpPath = "Assets/Settings/RustIsland_URPAsset.asset";

            // Always rebuild fresh Ultra URP Asset so 4K shadows & SSAO settings are guaranteed!
            if (AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(rpPath) != null)
                AssetDatabase.DeleteAsset(rpPath);
            if (AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rdPath) != null)
                AssetDatabase.DeleteAsset(rdPath);

            var rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rendererData, rdPath);

            // Attach Screen Space Ambient Occlusion (SSAO) for rich contact shadows under EVERY object!
            try
            {
                Type ssaoType = typeof(UniversalRendererData).Assembly.GetType("UnityEngine.Rendering.Universal.ScreenSpaceAmbientOcclusion");
                if (ssaoType != null)
                {
                    var ssao = ScriptableObject.CreateInstance(ssaoType) as ScriptableRendererFeature;
                    if (ssao != null)
                    {
                        ssao.name = "UltraSSAO_ContactShadows";
                        AssetDatabase.AddObjectToAsset(ssao, rendererData);
                        var soSsao = new SerializedObject(ssao);
                        var settingsProp = soSsao.FindProperty("m_Settings");
                        if (settingsProp != null)
                        {
                            var pInt = settingsProp.FindPropertyRelative("Intensity"); if (pInt != null) pInt.floatValue = 0.92f;
                            var pRad = settingsProp.FindPropertyRelative("Radius");    if (pRad != null) pRad.floatValue = 0.55f;
                            var pDir = settingsProp.FindPropertyRelative("DirectLightingStrength"); if (pDir != null) pDir.floatValue = 0.35f;
                            var pDown = settingsProp.FindPropertyRelative("Downsample"); if (pDown != null) pDown.boolValue = false;
                        }
                        soSsao.ApplyModifiedPropertiesWithoutUndo();

                        var soRd = new SerializedObject(rendererData);
                        var feats = soRd.FindProperty("m_RendererFeatures");
                        var fMap  = soRd.FindProperty("m_RendererFeatureMap");
                        if (feats != null)
                        {
                            int idx = feats.arraySize;
                            feats.InsertArrayElementAtIndex(idx);
                            feats.GetArrayElementAtIndex(idx).objectReferenceValue = ssao;
                            if (fMap != null)
                            {
                                fMap.InsertArrayElementAtIndex(idx);
                                fMap.GetArrayElementAtIndex(idx).longValue = ssao.GetInstanceID();
                            }
                        }
                        soRd.ApplyModifiedPropertiesWithoutUndo();
                    }
                }
            }
            catch (Exception ex) { Debug.LogWarning("SSAO optional setup note: " + ex.Message); }

            var urpAsset = UniversalRenderPipelineAsset.Create(rendererData);
            urpAsset.renderScale = 1.0f;
            urpAsset.shadowDistance = 320f;
            urpAsset.shadowCascadeCount = 4;
            urpAsset.cascade4Split = new Vector3(0.06f, 0.18f, 0.45f);
            urpAsset.supportsHDR = true;
            urpAsset.msaaSampleCount = 4;
            urpAsset.supportsCameraDepthTexture = true;
            urpAsset.supportsCameraOpaqueTexture = true;

            // Force 4096x4096 Main Light Shadow Map, 2048 Additional Light Shadows & High Soft Shadows!
            var so = new SerializedObject(urpAsset);
            SetIntProp(so, "m_MainLightShadowmapResolution", 4096);
            SetIntProp(so, "m_AdditionalLightsShadowmapResolution", 2048);
            SetIntProp(so, "m_AdditionalLightsRenderingMode", 1); // PerPixel
            SetBoolProp(so, "m_MainLightShadowsSupported", true);
            SetBoolProp(so, "m_AdditionalLightShadowsSupported", true);
            SetBoolProp(so, "m_SoftShadowsSupported", true);
            SetIntProp(so, "m_SoftShadowQuality", 3); // High
            SetFloatProp(so, "m_ShadowDepthBias", 0.22f);
            SetFloatProp(so, "m_ShadowNormalBias", 0.40f);
            so.ApplyModifiedPropertiesWithoutUndo();

            AssetDatabase.CreateAsset(urpAsset, rpPath);
            AssetDatabase.SaveAssets();

            GraphicsSettings.defaultRenderPipeline = urpAsset;
            QualitySettings.renderPipeline = urpAsset;
            QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable;
            QualitySettings.globalTextureMipmapLimit = 0;
            QualitySettings.shadows = UnityEngine.ShadowQuality.All;
            QualitySettings.shadowResolution = UnityEngine.ShadowResolution.VeryHigh;
        }

        private static void SetIntProp(SerializedObject so, string name, int val) { var p = so.FindProperty(name); if (p != null) p.intValue = val; }
        private static void SetBoolProp(SerializedObject so, string name, bool val) { var p = so.FindProperty(name); if (p != null) p.boolValue = val; }
        private static void SetFloatProp(SerializedObject so, string name, float val) { var p = so.FindProperty(name); if (p != null) p.floatValue = val; }

        private static TerrainLayer CreatePBRTerrainLayer(string kind, string assetName, float tileMeters, float smoothness)
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings/Terrain"))
                AssetDatabase.CreateFolder("Assets/Settings", "Terrain");

            string albRel = $"Assets/Settings/Terrain/{assetName}_Albedo.png";
            string nrmRel = $"Assets/Settings/Terrain/{assetName}_Normal.png";
            string lyrRel = $"Assets/Settings/Terrain/{assetName}.terrainlayer";

            UltraPBRTexturesAndMeshes.CreatePBRTexturePair(kind, 512, out var alb, out var nrm);
            File.WriteAllBytes(Path.Combine(Application.dataPath, $"Settings/Terrain/{assetName}_Albedo.png"), alb.EncodeToPNG());
            File.WriteAllBytes(Path.Combine(Application.dataPath, $"Settings/Terrain/{assetName}_Normal.png"), nrm.EncodeToPNG());
            AssetDatabase.Refresh();

            var nrmImp = AssetImporter.GetAtPath(nrmRel) as TextureImporter;
            if (nrmImp != null)
            {
                nrmImp.textureType = TextureImporterType.NormalMap;
                nrmImp.anisoLevel = 16;
                nrmImp.SaveAndReimport();
            }
            var albImp = AssetImporter.GetAtPath(albRel) as TextureImporter;
            if (albImp != null)
            {
                albImp.anisoLevel = 16;
                albImp.textureCompression = TextureImporterCompression.CompressedHQ;
                albImp.SaveAndReimport();
            }

            if (AssetDatabase.LoadAssetAtPath<TerrainLayer>(lyrRel) != null)
                AssetDatabase.DeleteAsset(lyrRel);

            var layer = new TerrainLayer
            {
                diffuseTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(albRel),
                normalMapTexture = AssetDatabase.LoadAssetAtPath<Texture2D>(nrmRel),
                normalScale = 1.25f,
                tileSize = new Vector2(tileMeters, tileMeters),
                smoothness = smoothness,
                metallic = 0f
            };
            AssetDatabase.CreateAsset(layer, lyrRel);
            return layer;
        }

        [MenuItem("Rust Island/1. Build Complete Ultra URP Scene")]
        public static void BuildCompleteScene()
        {
            EnsureURPPipelineAsset();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // 1. RealisticAssetCatalog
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

            // 2. Ultra URP Sun + Moon + ReflectionProbe + Global Post Volume + Ocean
            var envRoot = new GameObject("Environment_URP");
            var sunObj = new GameObject("SunLight_Directional");
            sunObj.transform.SetParent(envRoot.transform);
            var sun = sunObj.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sun.shadowResolution = LightShadowResolution.VeryHigh;
            sun.shadowStrength = 0.92f;
            sun.intensity = 3.25f;
            sunObj.transform.rotation = Quaternion.Euler(34f, 42f, 0f);

            var moonObj = new GameObject("MoonLight_Directional");
            moonObj.transform.SetParent(envRoot.transform);
            var moon = moonObj.AddComponent<Light>();
            moon.type = LightType.Directional;
            moon.intensity = 0f;

            var probeObj = new GameObject("SkyReflectionProbe");
            probeObj.transform.SetParent(envRoot.transform);
            probeObj.transform.position = new Vector3(0f, 35f, 3420f);
            var probe = probeObj.AddComponent<ReflectionProbe>();
            probe.mode = ReflectionProbeMode.Realtime;
            probe.refreshMode = ReflectionProbeRefreshMode.OnAwake;
            probe.resolution = 512;
            probe.size = new Vector3(12000f, 1200f, 12000f);
            probe.intensity = 1.25f;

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
            atmo.SkyReflectionProbe = probe;

            // 3. 4-Biome Normal-Mapped PBR Terrain (8800x8800m) + Procedural World Generator
            var worldRoot = new GameObject("RustIslandWorld");
            Terrain terrain = ProceduralIslandGenerator.BuildUnityTerrain(worldRoot.transform);
            terrain.terrainData.terrainLayers = new[]
            {
                CreatePBRTerrainLayer("grass", "Layer0_ForestGrass", 16f, 0.08f),
                CreatePBRTerrainLayer("sand",  "Layer1_BeachSand",   14f, 0.12f),
                CreatePBRTerrainLayer("rock",  "Layer2_CliffRock",   20f, 0.18f),
                CreatePBRTerrainLayer("snow",  "Layer3_AlpineSnow",  18f, 0.25f)
            };
            ProceduralIslandGenerator.Paint4BiomeSplatmap(terrain.terrainData);

            string tdPath = "Assets/Settings/RustIslandTerrainData.asset";
            if (AssetDatabase.LoadAssetAtPath<TerrainData>(tdPath) != null)
                AssetDatabase.DeleteAsset(tdPath);
            AssetDatabase.CreateAsset(terrain.terrainData, tdPath);

            var gen = worldRoot.AddComponent<ProceduralIslandGenerator>();
            gen.AssetCatalog = catalog;

            // 4. First-Person Survivor Rig + Sharp SMAA High Camera + HUD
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
            cam.farClipPlane = 2600f;
            cam.allowHDR = true;
            cam.allowMSAA = true;
            cam.clearFlags = CameraClearFlags.Skybox;
            var urpCam = camObj.AddComponent<UniversalAdditionalCameraData>();
            urpCam.renderPostProcessing = true;
            urpCam.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            urpCam.antialiasingQuality = AntialiasingQuality.High;
            urpCam.renderShadows = true;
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
            Debug.Log("[Rust Island 3D] RTX ULTRA Unity 6 URP Scene saved to " + MainScenePath);
        }

        [MenuItem("Rust Island/2. Build Windows 64-bit PC EXE")]
        public static void BuildWindows64Batch()
        {
            BuildCompleteScene();

            PlayerSettings.companyName = "Solyrkas Games";
            PlayerSettings.productName = "Rust Island 3D Unity";
            PlayerSettings.bundleVersion = "23.0";
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;
            PlayerSettings.defaultIsNativeResolution = true;
            PlayerSettings.runInBackground = true;

            string projectRoot = Directory.GetParent(Application.dataPath).FullName;
            string outDir = Path.Combine(Directory.GetParent(projectRoot).FullName, "RustIsland3D-Unity-Ultra-PC");
            Directory.CreateDirectory(outDir);
            string exePath = Path.Combine(outDir, "RustIsland3D_Unity_Ultra.exe");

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

            Debug.Log("[Rust Island 3D] RTX ULTRA Windows x64 Build SUCCEEDED: " + exePath + " (" + report.summary.totalSize + " bytes)");
        }
    }
}
#endif
