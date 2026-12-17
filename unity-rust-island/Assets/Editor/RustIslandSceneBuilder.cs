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
    /// Photorealistic Rust-Grade Unity 6 URP Scene & Build Pipeline:
    /// - Real 4K Photoscanned Coastal Partly-Cloudy HDRI Skybox (Skybox/Panoramic)
    /// - 4096x4096 4-Cascade Soft Shadows + Real URP Screen Space Ambient Occlusion (SSAO)
    /// - 5-Layer 2K Photoscanned PBR Unity Terrain (Sparse Olive Grass, Brown Dirt Trails, Cliff Rock, Sand, Snow)
    /// - Custom HLSL Coastal Fresnel + Dual-Normal Ocean Shader
    /// - 12 Real Photoscanned PolyHaven GLTF Nature Models + 13 Real GLB Weapons & Scientists
    /// - SMAA High + MSAA 4x + RenderScale 1.0 + Aniso 16x
    /// </summary>
    public static class RustIslandSceneBuilder
    {
        private const string MainScenePath = "Assets/Scenes/RustIslandMain.unity";

        public static void EnsureURPPipelineAsset(bool mobileAndroid = false)
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings"))
                AssetDatabase.CreateFolder("Assets", "Settings");

            string rdPath = "Assets/Settings/RustIsland_URPRenderer.asset";
            string rpPath = "Assets/Settings/RustIsland_URPAsset.asset";

            if (AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(rpPath) != null)
                AssetDatabase.DeleteAsset(rpPath);
            if (AssetDatabase.LoadAssetAtPath<UniversalRendererData>(rdPath) != null)
                AssetDatabase.DeleteAsset(rdPath);

            var rendererData = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(rendererData, rdPath);

            // Attach Screen Space Ambient Occlusion (SSAO) on Desktop PC; skip heavy full-res SSAO on Android mobile GPUs for 60 FPS!
            if (!mobileAndroid)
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
                            var pInt  = settingsProp.FindPropertyRelative("Intensity"); if (pInt != null) pInt.floatValue = 0.85f;
                            var pRad  = settingsProp.FindPropertyRelative("Radius");    if (pRad != null) pRad.floatValue = 0.50f;
                            var pDir  = settingsProp.FindPropertyRelative("DirectLightingStrength"); if (pDir != null) pDir.floatValue = 0.30f;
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
            catch (Exception ex) { Debug.LogWarning("SSAO setup note: " + ex.Message); }

            var urpAsset = UniversalRenderPipelineAsset.Create(rendererData);
            urpAsset.renderScale = mobileAndroid ? 0.80f : 1.0f;
            urpAsset.shadowDistance = mobileAndroid ? 115f : 320f;
            urpAsset.shadowCascadeCount = mobileAndroid ? 2 : 4;
            urpAsset.cascade4Split = new Vector3(0.06f, 0.18f, 0.45f);
            urpAsset.supportsHDR = !mobileAndroid;
            urpAsset.msaaSampleCount = mobileAndroid ? 1 : 4;
            urpAsset.supportsCameraDepthTexture = true;
            urpAsset.supportsCameraOpaqueTexture = !mobileAndroid;

            var so = new SerializedObject(urpAsset);
            SetIntProp(so, "m_MainLightShadowmapResolution", mobileAndroid ? 1024 : 4096);
            SetIntProp(so, "m_AdditionalLightsShadowmapResolution", mobileAndroid ? 512 : 2048);
            SetIntProp(so, "m_AdditionalLightsRenderingMode", 1);
            SetBoolProp(so, "m_MainLightShadowsSupported", true);
            SetBoolProp(so, "m_AdditionalLightShadowsSupported", !mobileAndroid);
            SetBoolProp(so, "m_SoftShadowsSupported", true);
            SetIntProp(so, "m_SoftShadowQuality", mobileAndroid ? 1 : 3);
            SetFloatProp(so, "m_ShadowDepthBias", 0.20f);
            SetFloatProp(so, "m_ShadowNormalBias", 0.36f);
            so.ApplyModifiedPropertiesWithoutUndo();

            AssetDatabase.CreateAsset(urpAsset, rpPath);
            AssetDatabase.SaveAssets();

            GraphicsSettings.defaultRenderPipeline = urpAsset;
            QualitySettings.renderPipeline = urpAsset;
            QualitySettings.anisotropicFiltering = mobileAndroid ? AnisotropicFiltering.Enable : AnisotropicFiltering.ForceEnable;
            QualitySettings.globalTextureMipmapLimit = mobileAndroid ? 1 : 0;
            QualitySettings.shadows = UnityEngine.ShadowQuality.All;
            QualitySettings.shadowResolution = mobileAndroid ? UnityEngine.ShadowResolution.Medium : UnityEngine.ShadowResolution.VeryHigh;
        }

        private static void SetIntProp(SerializedObject so, string name, int val) { var p = so.FindProperty(name); if (p != null) p.intValue = val; }
        private static void SetBoolProp(SerializedObject so, string name, bool val) { var p = so.FindProperty(name); if (p != null) p.boolValue = val; }
        private static void SetFloatProp(SerializedObject so, string name, float val) { var p = so.FindProperty(name); if (p != null) p.floatValue = val; }

        private static Material CreatePhotographicSkyMaterial()
        {
            string hdrRel = "Assets/Resources/PolyHaven/HDRI/coastal_sky_4k.hdr";
            var imp = AssetImporter.GetAtPath(hdrRel) as TextureImporter;
            if (imp != null)
            {
                imp.textureType = TextureImporterType.Default;
                imp.textureShape = TextureImporterShape.Texture2D;
                imp.sRGBTexture = false;
                imp.mipmapEnabled = false;
                imp.maxTextureSize = 4096;
                imp.textureCompression = TextureImporterCompression.CompressedHQ;
                imp.SaveAndReimport();
            }

            string matPath = "Assets/Settings/CoastalSky4K_Panoramic.mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(matPath) != null)
                AssetDatabase.DeleteAsset(matPath);

            Texture2D hdrTex = AssetDatabase.LoadAssetAtPath<Texture2D>(hdrRel);
            Shader skySh = Shader.Find("Skybox/Panoramic") ?? Shader.Find("Skybox/Procedural");
            var skyMat = new Material(skySh);
            if (hdrTex != null && skyMat.HasProperty("_MainTex"))
            {
                skyMat.SetTexture("_MainTex", hdrTex);
                if (skyMat.HasProperty("_Mapping")) skyMat.SetFloat("_Mapping", 1f); // Latitude-Longitude
                if (skyMat.HasProperty("_ImageType")) skyMat.SetFloat("_ImageType", 0f); // 360 deg
                if (skyMat.HasProperty("_Exposure")) skyMat.SetFloat("_Exposure", 1.08f);
                if (skyMat.HasProperty("_Rotation")) skyMat.SetFloat("_Rotation", 132f);
                if (skyMat.HasProperty("_Tint")) skyMat.SetColor("_Tint", new Color(0.54f, 0.56f, 0.58f, 1f));
            }
            AssetDatabase.CreateAsset(skyMat, matPath);
            return skyMat;
        }

        private static Material CreateCoastalOceanMaterial()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings/Terrain"))
                AssetDatabase.CreateFolder("Assets/Settings", "Terrain");

            string nrmRel = "Assets/Settings/Terrain/OceanWave_Normal.png";
            UltraPBRTexturesAndMeshes.CreatePBRTexturePair("water", 512, out _, out var wNor);
            File.WriteAllBytes(Path.Combine(Application.dataPath, "Settings/Terrain/OceanWave_Normal.png"), wNor.EncodeToPNG());
            AssetDatabase.Refresh();

            var nImp = AssetImporter.GetAtPath(nrmRel) as TextureImporter;
            if (nImp != null)
            {
                nImp.textureType = TextureImporterType.NormalMap;
                nImp.anisoLevel = 16;
                nImp.SaveAndReimport();
            }

            string matPath = "Assets/Settings/RustCoastalOceanMat.mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(matPath) != null)
                AssetDatabase.DeleteAsset(matPath);

            Shader oceanSh = Shader.Find("Universal Render Pipeline/RustCoastalOcean") ?? Shader.Find("Universal Render Pipeline/Lit");
            var mat = new Material(oceanSh);
            var normalTex = AssetDatabase.LoadAssetAtPath<Texture2D>(nrmRel);
            if (normalTex != null && mat.HasProperty("_NormalMap")) mat.SetTexture("_NormalMap", normalTex);
            AssetDatabase.CreateAsset(mat, matPath);
            return mat;
        }

        private static Texture2D GetOrCreateMatteMaskMap()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings/Terrain"))
                AssetDatabase.CreateFolder("Assets/Settings", "Terrain");
            string rel = "Assets/Settings/Terrain/MatteTerrainMask.png";
            var existing = AssetDatabase.LoadAssetAtPath<Texture2D>(rel);
            if (existing != null) return existing;

            // R=0 (Metallic 0), G=255 (Full AO), B=128 (Height), A=10 (Matte 0.04 Smoothness -> ZERO mirror sky glare on grass/dirt!)
            var tex = new Texture2D(4, 4, TextureFormat.RGBA32, false, true);
            var px = new Color32[16];
            for (int i = 0; i < 16; i++) px[i] = new Color32(0, 255, 128, 10);
            tex.SetPixels32(px);
            tex.Apply();
            File.WriteAllBytes(Path.Combine(Application.dataPath, "Settings/Terrain/MatteTerrainMask.png"), tex.EncodeToPNG());
            AssetDatabase.Refresh();

            var imp = AssetImporter.GetAtPath(rel) as TextureImporter;
            if (imp != null)
            {
                imp.sRGBTexture = false;
                imp.alphaSource = TextureImporterAlphaSource.FromInput;
                imp.textureCompression = TextureImporterCompression.Uncompressed;
                imp.SaveAndReimport();
            }
            return AssetDatabase.LoadAssetAtPath<Texture2D>(rel);
        }

        private static TerrainLayer CreatePolyHavenTerrainLayer(string polyId, string assetName, float tileMeters, float smoothness, float normalScale, Color diffuseTint)
        {
            if (!AssetDatabase.IsValidFolder("Assets/Settings/Terrain"))
                AssetDatabase.CreateFolder("Assets/Settings", "Terrain");

            string diffRel = $"Assets/Resources/PolyHaven/Textures/{polyId}/{polyId}_diff.jpg";
            string norRel  = $"Assets/Resources/PolyHaven/Textures/{polyId}/{polyId}_nor.jpg";
            string lyrRel  = $"Assets/Settings/Terrain/{assetName}.terrainlayer";

            var dImp = AssetImporter.GetAtPath(diffRel) as TextureImporter;
            if (dImp != null)
            {
                dImp.maxTextureSize = 2048;
                dImp.anisoLevel = 16;
                dImp.textureCompression = TextureImporterCompression.CompressedHQ;
                dImp.SaveAndReimport();
            }
            var nImp = AssetImporter.GetAtPath(norRel) as TextureImporter;
            if (nImp != null)
            {
                nImp.textureType = TextureImporterType.NormalMap;
                nImp.maxTextureSize = 2048;
                nImp.anisoLevel = 16;
                nImp.SaveAndReimport();
            }

            if (AssetDatabase.LoadAssetAtPath<TerrainLayer>(lyrRel) != null)
                AssetDatabase.DeleteAsset(lyrRel);

            var diffTex = AssetDatabase.LoadAssetAtPath<Texture2D>(diffRel);
            var norTex  = AssetDatabase.LoadAssetAtPath<Texture2D>(norRel);
            var maskTex = GetOrCreateMatteMaskMap();
            var layer = new TerrainLayer
            {
                diffuseTexture = diffTex,
                normalMapTexture = norTex,
                maskMapTexture = maskTex,
                normalScale = normalScale,
                tileSize = new Vector2(tileMeters, tileMeters),
                smoothness = smoothness,
                metallic = 0f,
                diffuseRemapMax = diffuseTint
            };
            AssetDatabase.CreateAsset(layer, lyrRel);
            return layer;
        }

        private static void ConfigureOtherPolyHavenNormals()
        {
            foreach (string id in new[] { "asphalt_02", "dirty_concrete" })
            {
                string norRel = $"Assets/Resources/PolyHaven/Textures/{id}/{id}_nor.jpg";
                var nImp = AssetImporter.GetAtPath(norRel) as TextureImporter;
                if (nImp != null)
                {
                    nImp.textureType = TextureImporterType.NormalMap;
                    nImp.anisoLevel = 16;
                    nImp.SaveAndReimport();
                }
            }

            // Configure real 2K tree bark normals & alpha-coverage-preserving RGBA twig/leaf cutouts!
            foreach (string norRel in new[] {
                "Assets/Resources/PolyHaven/TreeTextures/fir_bark_nor.jpg",
                "Assets/Resources/PolyHaven/TreeTextures/fir_twig_nor.jpg",
                "Assets/Resources/PolyHaven/TreeTextures/pine_bark_nor.jpg",
                "Assets/Resources/PolyHaven/TreeTextures/pine_twig_nor.jpg",
                "Assets/Resources/PolyHaven/TreeTextures/leafy_bark_nor.jpg",
                "Assets/Resources/PolyHaven/TreeTextures/leafy_nor.jpg"
            })
            {
                var nImp = AssetImporter.GetAtPath(norRel) as TextureImporter;
                if (nImp != null)
                {
                    nImp.textureType = TextureImporterType.NormalMap;
                    nImp.anisoLevel = 16;
                    nImp.SaveAndReimport();
                }
            }

            foreach (string rgbaRel in new[] {
                "Assets/Resources/PolyHaven/TreeTextures/fir_twig_rgba.png",
                "Assets/Resources/PolyHaven/TreeTextures/pine_twig_rgba.png",
                "Assets/Resources/PolyHaven/TreeTextures/leafy_rgba.png"
            })
            {
                var rImp = AssetImporter.GetAtPath(rgbaRel) as TextureImporter;
                if (rImp != null)
                {
                    rImp.alphaIsTransparency = true;
                    rImp.mipMapsPreserveCoverage = true;
                    rImp.alphaTestReferenceValue = 0.36f;
                    rImp.anisoLevel = 16;
                    rImp.maxTextureSize = 2048;
                    rImp.textureCompression = TextureImporterCompression.CompressedHQ;
                    rImp.SaveAndReimport();
                }
            }
        }

        private static void EnsureBaseURPResourceMaterials()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Resources"))
                AssetDatabase.CreateFolder("Assets", "Resources");

            Shader litSh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");

            // 1. Standard Opaque URP/Lit template with real BaseMap + NormalMap so Unity NEVER strips URP/Lit variants!
            string litPath = "Assets/Resources/BaseURPLit.mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(litPath) != null) AssetDatabase.DeleteAsset(litPath);
            var litMat = new Material(litSh);
            var barkD = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/PolyHaven/TreeTextures/fir_bark_diff.jpg");
            var barkN = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/PolyHaven/TreeTextures/fir_bark_nor.jpg");
            if (barkD != null && litMat.HasProperty("_BaseMap")) litMat.SetTexture("_BaseMap", barkD);
            if (barkN != null && litMat.HasProperty("_BumpMap")) litMat.SetTexture("_BumpMap", barkN);
            litMat.EnableKeyword("_NORMALMAP");
            litMat.enableInstancing = true;
            AssetDatabase.CreateAsset(litMat, litPath);

            // 2. Double-Sided Alpha-Cutout URP/Lit template for Photoscanned Fir/Pine/Leafy Tree Foliage!
            string cutPath = "Assets/Resources/BaseURPLitCutout.mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(cutPath) != null) AssetDatabase.DeleteAsset(cutPath);
            var cutMat = new Material(litSh);
            var twigD = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/PolyHaven/TreeTextures/fir_twig_rgba.png");
            var twigN = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/PolyHaven/TreeTextures/fir_twig_nor.jpg");
            if (twigD != null && cutMat.HasProperty("_BaseMap")) cutMat.SetTexture("_BaseMap", twigD);
            if (twigN != null && cutMat.HasProperty("_BumpMap")) cutMat.SetTexture("_BumpMap", twigN);
            cutMat.EnableKeyword("_NORMALMAP");
            cutMat.EnableKeyword("_ALPHATEST_ON");
            if (cutMat.HasProperty("_AlphaClip")) cutMat.SetFloat("_AlphaClip", 1f);
            if (cutMat.HasProperty("_Cutoff")) cutMat.SetFloat("_Cutoff", 0.36f);
            if (cutMat.HasProperty("_Cull")) cutMat.SetFloat("_Cull", 0f);
            cutMat.renderQueue = (int)RenderQueue.AlphaTest;
            cutMat.SetOverrideTag("RenderType", "TransparentCutout");
            cutMat.enableInstancing = true;
            AssetDatabase.CreateAsset(cutMat, cutPath);
        }

        [MenuItem("Rust Island/1. Build Complete Ultra URP Scene")]
        public static void BuildCompleteScene() => BuildCompleteSceneInternal(false);

        public static void BuildCompleteSceneInternal(bool mobileAndroid)
        {
            EnsureURPPipelineAsset(mobileAndroid);
            EnsureBaseURPResourceMaterials();
            ConfigureOtherPolyHavenNormals();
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

            // 2. Photographic 4K Coastal Skybox + Crisp Sunlight + ReflectionProbe + Ocean Shader
            Material skyMat = CreatePhotographicSkyMaterial();
            Material oceanMat = CreateCoastalOceanMaterial();
            RenderSettings.skybox = skyMat;
            RenderSettings.ambientMode = AmbientMode.Skybox;

            var envRoot = new GameObject("Environment_URP");
            var sunObj = new GameObject("SunLight_Directional");
            sunObj.transform.SetParent(envRoot.transform);
            var sun = sunObj.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.shadows = LightShadows.Soft;
            sun.shadowResolution = LightShadowResolution.VeryHigh;
            sun.shadowStrength = 0.90f;
            sun.intensity = 3.15f;
            sunObj.transform.rotation = Quaternion.Euler(36f, 138f, 0f);
            RenderSettings.sun = sun;

            var moonObj = new GameObject("MoonLight_Directional");
            moonObj.transform.SetParent(envRoot.transform);
            var moon = moonObj.AddComponent<Light>();
            moon.type = LightType.Directional;
            moon.intensity = 0f;

            var probeObj = new GameObject("SkyReflectionProbe");
            probeObj.transform.SetParent(envRoot.transform);
            probeObj.transform.position = new Vector3(0f, 35f, 3260f);
            var probe = probeObj.AddComponent<ReflectionProbe>();
            probe.mode = ReflectionProbeMode.Realtime;
            probe.refreshMode = ReflectionProbeRefreshMode.OnAwake;
            probe.resolution = mobileAndroid ? 128 : 512;
            probe.size = new Vector3(12000f, 1200f, 12000f);
            probe.intensity = 1.15f;

            var volObj = new GameObject("URP_GlobalPostVolume");
            volObj.transform.SetParent(envRoot.transform);
            var vol = volObj.AddComponent<Volume>();
            vol.isGlobal = true;

            var ocean = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ocean.name = "PhysicalOcean_18km";
            ocean.transform.SetParent(envRoot.transform);
            ocean.transform.position = new Vector3(0f, WorldConfigAndMonuments.WaterY, 0f);
            ocean.transform.localScale = new Vector3(1800f, 1f, 1800f);
            ocean.GetComponent<Renderer>().sharedMaterial = oceanMat;

            var atmo = envRoot.AddComponent<DayNightAtmosphereURP>();
            atmo.SunLight = sun;
            atmo.MoonLight = moon;
            atmo.GlobalPostVolume = vol;
            atmo.OceanRenderer = ocean.GetComponent<Renderer>();
            atmo.SkyReflectionProbe = probe;
            atmo.PanoramicSkyMaterial = skyMat;
            atmo.CoastalOceanMaterial = oceanMat;

            // 3. 5-Layer 2K Photoscanned PBR Terrain (8800x8800m) + Explicit URP/Terrain/Lit Material!
            var worldRoot = new GameObject("RustIslandWorld");
            Terrain terrain = ProceduralIslandGenerator.BuildUnityTerrain(worldRoot.transform);
            if (mobileAndroid) terrain.heightmapPixelError = 4.5f;
            Shader terrSh = Shader.Find("Universal Render Pipeline/Terrain/Lit");
            if (terrSh != null)
            {
                string tMatPath = "Assets/Settings/RustTerrainURP.mat";
                if (AssetDatabase.LoadAssetAtPath<Material>(tMatPath) != null) AssetDatabase.DeleteAsset(tMatPath);
                var tMat = new Material(terrSh);
                // Eliminate mirror-like white specular glare on matte grass/dirt hillside!
                if (tMat.HasProperty("_SpecularHighlights")) tMat.SetFloat("_SpecularHighlights", 0f);
                if (tMat.HasProperty("_EnvironmentReflections")) tMat.SetFloat("_EnvironmentReflections", 0f);
                tMat.EnableKeyword("_SPECULARHIGHLIGHTS_OFF");
                tMat.EnableKeyword("_ENVIRONMENTREFLECTIONS_OFF");
                AssetDatabase.CreateAsset(tMat, tMatPath);
                terrain.materialTemplate = tMat;
            }
            terrain.terrainData.terrainLayers = new[]
            {
                CreatePolyHavenTerrainLayer("sparse_grass",    "Layer0_CoastalOliveGrass", 10f, 0.0f, 0.55f, new Color(0.58f, 0.72f, 0.34f, 1f)),
                CreatePolyHavenTerrainLayer("brown_mud_02",    "Layer1_BrownDirtTrails",    8f, 0.0f, 0.65f, new Color(0.56f, 0.45f, 0.34f, 1f)),
                CreatePolyHavenTerrainLayer("aerial_rocks_02", "Layer2_CoastalCliffRock",  16f, 0.0f, 0.90f, new Color(0.58f, 0.56f, 0.53f, 1f)),
                CreatePolyHavenTerrainLayer("aerial_sand",     "Layer3_DesertAndSand",     12f, 0.0f, 0.55f, new Color(0.95f, 0.82f, 0.55f, 1f)),
                CreatePolyHavenTerrainLayer("snow_02",         "Layer4_AlpineSnow",        14f, 0.0f, 0.35f, new Color(0.96f, 0.98f, 1.00f, 1f))
            };

            string tdPath = "Assets/Settings/RustIslandTerrainData.asset";
            if (AssetDatabase.LoadAssetAtPath<TerrainData>(tdPath) != null)
                AssetDatabase.DeleteAsset(tdPath);
            AssetDatabase.CreateAsset(terrain.terrainData, tdPath);
            AssetDatabase.SaveAssets();
            ProceduralIslandGenerator.Paint5LayerPhotorealisticSplatmap(terrain.terrainData);
            EditorUtility.SetDirty(terrain.terrainData);
            AssetDatabase.SaveAssets();

            var gen = worldRoot.AddComponent<ProceduralIslandGenerator>();
            gen.AssetCatalog = catalog;

            // 4. First-Person Survivor Rig on Elevated Grassy Coastal Bluff (Ocean bay fills left 35%, Fir/Pine/Leafy forest + Dirt Trail center/right!)
            var player = new GameObject("LocalSurvivor_FPS");
            float spawnX = 0f, spawnZ = 3145f;
            float spawnY = WorldConfigAndMonuments.GetTerrainHeight(spawnX, spawnZ) + 1.1f;
            player.transform.position = new Vector3(spawnX, spawnY, spawnZ);
            player.transform.rotation = Quaternion.Euler(0f, 40f, 0f);

            var fps = player.AddComponent<FirstPersonController>();
            var inv = player.AddComponent<InventoryAndDurability>();
            var vitals = player.AddComponent<PlayerVitals>();
            vitals.Inventory = inv;
            var wep = player.AddComponent<WeaponAndToolController>();
            wep.Inventory = inv;
            wep.FpsController = fps;
            wep.Vitals = vitals;
            var bCtrl = player.AddComponent<InteractiveBuildingController>();
            bCtrl.Inventory = inv;
            bCtrl.FpsController = fps;

            var camObj = new GameObject("MainCamera");
            camObj.tag = "MainCamera";
            camObj.transform.SetParent(player.transform);
            camObj.transform.localPosition = new Vector3(0f, 1.64f, 0f);
            var cam = camObj.AddComponent<Camera>();
            cam.nearClipPlane = 0.04f;
            cam.farClipPlane = mobileAndroid ? 1350f : 2600f;
            cam.fieldOfView = 72f;
            cam.allowHDR = !mobileAndroid;
            cam.allowMSAA = !mobileAndroid;
            cam.clearFlags = CameraClearFlags.Skybox;
            var urpCam = camObj.AddComponent<UniversalAdditionalCameraData>();
            urpCam.renderPostProcessing = !mobileAndroid;
            urpCam.antialiasing = mobileAndroid ? AntialiasingMode.FastApproximateAntialiasing : AntialiasingMode.SubpixelMorphologicalAntiAliasing;
            urpCam.antialiasingQuality = mobileAndroid ? AntialiasingQuality.Low : AntialiasingQuality.High;
            urpCam.renderShadows = true;
            camObj.AddComponent<AudioListener>();
            fps.CameraPivot = camObj.transform;
            wep.PlayerCamera = cam;
            bCtrl.PlayerCamera = cam;
            gen.PlayerTransform = player.transform;

            // 5. Core Gameplay, Realistic Audio, World Director, Networking & Screenshot Verification Managers
            var mgrs = new GameObject("GameplayManagers");
            mgrs.AddComponent<RealisticAudioManager>();
            mgrs.AddComponent<PlayerAvatarPreviewRig>();
            var bldg = mgrs.AddComponent<BuildingSystem>();
            var elec = mgrs.AddComponent<ElectricityAndTurretSystem>();
            elec.Atmosphere = atmo;
            mgrs.AddComponent<FarmingAndPlumbingSystem>();
            var eventsMgr = mgrs.AddComponent<WorldEventsManager>();
            var director = mgrs.AddComponent<WorldGameplayDirector>();
            director.FpsController = fps;
            director.Vitals = vitals;
            director.Inventory = inv;
            director.PlayerCamera = cam;
            director.EventsManager = eventsMgr;
            mgrs.AddComponent<NetworkManager>();
            mgrs.AddComponent<RustIslandNetworkManager>();
            mgrs.AddComponent<PreviewScreenshotCapturer>();

            var hud = player.AddComponent<RustIslandHUD>();
            hud.FpsController = fps;
            hud.Vitals = vitals;
            hud.Inventory = inv;
            hud.WeaponController = wep;
            hud.Building = bldg;
            hud.BuildController = bCtrl;
            player.AddComponent<MobileTouchControls>();
            wep.Hud = hud;
            bCtrl.Hud = hud;
            director.Hud = hud;

            if (!AssetDatabase.IsValidFolder("Assets/Scenes"))
                AssetDatabase.CreateFolder("Assets", "Scenes");
            EditorSceneManager.SaveScene(scene, MainScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(MainScenePath, true) };
            AssetDatabase.SaveAssets();
            Debug.Log("[Rust Island 3D] PHOTOREALISTIC POLYHAVEN URP Scene saved to " + MainScenePath);
        }

        [MenuItem("Rust Island/2. Build Windows 64-bit PC EXE")]
        public static void BuildWindows64Batch()
        {
            BuildCompleteScene();

            PlayerSettings.companyName = "Solyrkas Games";
            PlayerSettings.productName = "Rust Island 3D Unity";
            PlayerSettings.bundleVersion = "24.0";
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;
            PlayerSettings.defaultIsNativeResolution = true;
            PlayerSettings.runInBackground = true;

            string projectRoot = Directory.GetParent(Application.dataPath).FullName;
            string outDir = Path.Combine(Directory.GetParent(projectRoot).FullName, "RustIsland3D-Unity-PhotoReal-PC");
            Directory.CreateDirectory(outDir);
            string exePath = Path.Combine(outDir, "RustIsland3D_PhotoReal.exe");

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
                Debug.LogError("[Rust Island 3D] PhotoReal Windows x64 Build FAILED: " + report.summary.result);
                if (Application.isBatchMode) EditorApplication.Exit(1);
                return;
            }

            Debug.Log("[Rust Island 3D] PHOTOREALISTIC Windows x64 Build SUCCEEDED: " + exePath + " (" + report.summary.totalSize + " bytes)");
        }

        [MenuItem("Rust Island/3. Build Android Mobile APK (Landscape + Optimized)")]
        public static void BuildAndroidApkBatch()
        {
            if (EditorUserBuildSettings.activeBuildTarget != BuildTarget.Android)
                EditorUserBuildSettings.SwitchActiveBuildTarget(BuildTargetGroup.Android, BuildTarget.Android);

            EditorUserBuildSettings.androidBuildSubtarget = MobileTextureSubtarget.ASTC;
            EditorUserBuildSettings.buildAppBundle = false; // Direct installable .apk!

            BuildCompleteSceneInternal(true);

            PlayerSettings.companyName = "Solyrkas Games";
            PlayerSettings.productName = "Rust Island 3D";
            PlayerSettings.bundleVersion = "24.0";
            PlayerSettings.Android.bundleVersionCode = 24;
            PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android, "com.solyrkasgames.rustisland3d");

            // Strict Landscape Orientation for Android phones!
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.allowedAutorotateToPortrait = false;
            PlayerSettings.allowedAutorotateToPortraitUpsideDown = false;
            PlayerSettings.allowedAutorotateToLandscapeLeft = true;
            PlayerSettings.allowedAutorotateToLandscapeRight = true;

            // ARM64 IL2CPP (fast native performance on all modern Android 9-15 phones!)
            PlayerSettings.SetScriptingBackend(UnityEditor.Build.NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel28;
            PlayerSettings.Android.targetSdkVersion = AndroidSdkVersions.AndroidApiLevelAuto;
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.OpenGLES3, GraphicsDeviceType.Vulkan });
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.Android.useCustomKeystore = false; // Debug-signed ready to sideload directly onto any Android phone!

            // Always write APK to a pure ASCII path so Android NDK / Gradle never fail on Cyrillic Windows usernames!
            string outDir = @"C:\ProgramData\RustIslandAndroidOut";
            Directory.CreateDirectory(outDir);
            string apkPath = Path.Combine(outDir, "RustIsland3D.apk");

            var opts = new BuildPlayerOptions
            {
                scenes = new[] { MainScenePath },
                locationPathName = apkPath,
                target = BuildTarget.Android,
                options = BuildOptions.CompressWithLz4
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result != BuildResult.Succeeded)
            {
                Debug.LogError("[Rust Island 3D] Android APK Build FAILED: " + report.summary.result);
                if (Application.isBatchMode) EditorApplication.Exit(1);
                return;
            }

            Debug.Log("[Rust Island 3D] ANDROID APK BUILD SUCCEEDED: " + apkPath + " (" + report.summary.totalSize + " bytes)");
        }
    }
}
#endif
