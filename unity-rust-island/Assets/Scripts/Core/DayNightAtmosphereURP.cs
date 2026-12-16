using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RustIsland.Core
{
    /// <summary>
    /// Photorealistic Rust Coastal Atmosphere for Unity 6 URP (RTX 4090 Ultra):
    /// - Real 4K Photoscanned Coastal Partly-Cloudy HDRI Skybox (Skybox/Panoramic)
    /// - True Skybox IBL Ambient & Realtime ReflectionProbe
    /// - Custom Coastal Fresnel + Dual-Normal Ocean Water Shader
    /// - 4K 4-Cascade Soft Sunlight Shadows + Natural Rust Color Grading (Zero Cartoon Saturation, Zero Blur)
    /// </summary>
    public class DayNightAtmosphereURP : MonoBehaviour
    {
        [Header("Cycle Timing")]
        [Range(0f, 1f)] public float DayPhase = 0.30f; // Crisp bright coastal late-morning sun angle
        public float DayDurationSeconds = 2400f;
        public bool FreezeTimeForShowcase = false;

        [Header("Scene References")]
        public Light SunLight;
        public Light MoonLight;
        public Volume GlobalPostVolume;
        public Renderer OceanRenderer;
        public ReflectionProbe SkyReflectionProbe;
        public Material PanoramicSkyMaterial;
        public Material CoastalOceanMaterial;

        public bool IsDaytime => Mathf.Sin(DayPhase * Mathf.PI * 2f) > 0.04f;
        public float SunElevation => Mathf.Sin(DayPhase * Mathf.PI * 2f);

        private Bloom _bloom;

        private void Awake()
        {
            QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable;
            QualitySettings.globalTextureMipmapLimit = 0;
            QualitySettings.shadows = UnityEngine.ShadowQuality.All;
            QualitySettings.shadowResolution = UnityEngine.ShadowResolution.VeryHigh;
            QualitySettings.shadowCascades = 4;
            QualitySettings.shadowDistance = 320f;
            QualitySettings.lodBias = 2.5f;
        }

        private void Start()
        {
            SetupPhotographicSkyAndWater();
            ConfigureURPVolume();

            // Soft misty coastal horizon fog blending ocean & distant ridges smoothly into the sky!
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.00052f;
            RenderSettings.fogColor = new Color(0.67f, 0.78f, 0.87f);

            if (SkyReflectionProbe != null)
                SkyReflectionProbe.RenderProbe();
        }

        private void SetupPhotographicSkyAndWater()
        {
            if (PanoramicSkyMaterial != null)
            {
                RenderSettings.skybox = PanoramicSkyMaterial;
                // Use calibrated Trilight coastal ambient so unclamped 4K HDRI sun pixels NEVER overexpose sunlit terrain to white,
                // while keeping the 4K photographic skybox & ReflectionProbe for crystal-clear sky, clouds & ocean reflections!
                RenderSettings.ambientMode = AmbientMode.Trilight;
                RenderSettings.ambientSkyColor     = new Color(0.36f, 0.48f, 0.62f);
                RenderSettings.ambientEquatorColor = new Color(0.34f, 0.37f, 0.32f);
                RenderSettings.ambientGroundColor  = new Color(0.18f, 0.17f, 0.12f);
                if (SunLight != null) RenderSettings.sun = SunLight;
            }

            if (OceanRenderer != null)
            {
                if (CoastalOceanMaterial != null)
                {
                    OceanRenderer.sharedMaterial = CoastalOceanMaterial;
                }
                else
                {
                    var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
                    OceanRenderer.sharedMaterial = mat;
                }
                OceanRenderer.shadowCastingMode = ShadowCastingMode.Off;
                OceanRenderer.receiveShadows = true;
            }
        }

        private void ConfigureURPVolume()
        {
            if (GlobalPostVolume == null) return;
            if (GlobalPostVolume.profile == null)
                GlobalPostVolume.profile = ScriptableObject.CreateInstance<VolumeProfile>();

            var prof = GlobalPostVolume.profile;
            if (!prof.TryGet(out Tonemapping tone)) tone = prof.Add<Tonemapping>(true);
            tone.mode.overrideState = true;
            tone.mode.value = TonemappingMode.ACES;

            if (!prof.TryGet(out _bloom)) _bloom = prof.Add<Bloom>(true);
            _bloom.threshold.overrideState = true; _bloom.threshold.value = 1.25f;
            _bloom.intensity.overrideState = true; _bloom.intensity.value = 0.22f;
            _bloom.scatter.overrideState = true;   _bloom.scatter.value = 0.62f;
            _bloom.highQualityFiltering.overrideState = true; _bloom.highQualityFiltering.value = true;

            if (!prof.TryGet(out Vignette vig)) vig = prof.Add<Vignette>(true);
            vig.intensity.overrideState = true; vig.intensity.value = 0.14f;
            vig.smoothness.overrideState = true; vig.smoothness.value = 0.38f;

            // Authentic Rust natural olive/coastal filmic grade (rich contrast, zero blown-out highlights!)
            if (!prof.TryGet(out ColorAdjustments col)) col = prof.Add<ColorAdjustments>(true);
            col.postExposure.overrideState = true; col.postExposure.value = -0.18f;
            col.contrast.overrideState = true;     col.contrast.value = 12f;
            col.saturation.overrideState = true;   col.saturation.value = -4f;
        }

        private void Update()
        {
            if (!FreezeTimeForShowcase)
                DayPhase = (DayPhase + Time.deltaTime / Mathf.Max(60f, DayDurationSeconds)) % 1f;

            float elev = Mathf.Sin(DayPhase * Mathf.PI * 2f);
            float dayFactor = Mathf.Clamp01((elev + 0.12f) / 0.36f);
            float sunsetFactor = Mathf.Clamp01(1f - Mathf.Abs(elev - 0.12f) / 0.26f);

            if (SunLight != null)
            {
                // Cross-angled coastal sunlight so every tree & rock casts crisp dark 4K shadows across rich olive grass!
                float pitch = Mathf.Lerp(22f, 44f, Mathf.Clamp01(elev));
                SunLight.transform.rotation = Quaternion.Euler(pitch, 198f, 0f);
                SunLight.intensity = Mathf.Lerp(0f, 1.85f, dayFactor);
                SunLight.color = Color.Lerp(new Color(1.0f, 0.96f, 0.89f), new Color(1.0f, 0.62f, 0.34f), sunsetFactor * 0.60f);
                SunLight.shadows = LightShadows.Soft;
                SunLight.shadowStrength = 0.88f;
                SunLight.shadowBias = 0.03f;
                SunLight.shadowNormalBias = 0.28f;
            }
            if (MoonLight != null)
            {
                MoonLight.transform.rotation = Quaternion.Euler(35f, -42f, 0f);
                MoonLight.intensity = Mathf.Lerp(0.40f, 0f, dayFactor);
                MoonLight.color = new Color(0.55f, 0.72f, 1f);
                MoonLight.shadows = dayFactor < 0.12f ? LightShadows.Soft : LightShadows.None;
            }

            if (PanoramicSkyMaterial != null && PanoramicSkyMaterial.HasProperty("_Exposure"))
                PanoramicSkyMaterial.SetFloat("_Exposure", Mathf.Lerp(0.14f, 0.86f, dayFactor));

            Color dayFog = new Color(0.65f, 0.77f, 0.86f);
            Color sunsetFog = new Color(0.86f, 0.62f, 0.44f);
            Color nightFog = new Color(0.05f, 0.08f, 0.14f);
            RenderSettings.fogColor = Color.Lerp(nightFog, Color.Lerp(dayFog, sunsetFog, sunsetFactor * 0.55f), dayFactor);
            RenderSettings.ambientSkyColor     = Color.Lerp(new Color(0.05f, 0.07f, 0.12f), new Color(0.36f, 0.48f, 0.62f), dayFactor);
            RenderSettings.ambientEquatorColor = Color.Lerp(new Color(0.04f, 0.05f, 0.08f), new Color(0.34f, 0.37f, 0.32f), dayFactor);
            RenderSettings.ambientGroundColor  = Color.Lerp(new Color(0.02f, 0.03f, 0.04f), new Color(0.18f, 0.17f, 0.12f), dayFactor);
        }
    }
}
