using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RustIsland.Core
{
    /// <summary>
    /// Maximum Unity 6 URP Atmosphere, 4K Cascaded Shadows, Procedural Atmospheric Skybox,
    /// Realtime Reflection Probe, ACES + High-Quality Bloom + Sharpness Enforcement & Animated PBR Ocean.
    /// </summary>
    public class DayNightAtmosphereURP : MonoBehaviour
    {
        [Header("Cycle Timing")]
        [Range(0f, 1f)] public float DayPhase = 0.31f; // Crisp bright golden-morning angle for dramatic long shadows!
        public float DayDurationSeconds = 1800f;

        [Header("Scene References")]
        public Light SunLight;
        public Light MoonLight;
        public Volume GlobalPostVolume;
        public Renderer OceanRenderer;
        public ReflectionProbe SkyReflectionProbe;

        public bool IsDaytime => Mathf.Sin(DayPhase * Mathf.PI * 2f) > 0.04f;
        public float SunElevation => Mathf.Sin(DayPhase * Mathf.PI * 2f);

        private Bloom _bloom;
        private Material _skyMat;

        private void Awake()
        {
            // Enforce maximum crispness — ZERO texture blur!
            QualitySettings.anisotropicFiltering = AnisotropicFiltering.ForceEnable;
            QualitySettings.globalTextureMipmapLimit = 0;
            QualitySettings.shadows = UnityEngine.ShadowQuality.All;
            QualitySettings.shadowResolution = UnityEngine.ShadowResolution.VeryHigh;
            QualitySettings.shadowCascades = 4;
            QualitySettings.shadowDistance = 320f;
            QualitySettings.lodBias = 2.0f;
        }

        private void Start()
        {
            SetupProceduralSkybox();
            ConfigureURPVolume();

            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.00042f; // Clear crisp horizon, zero muddy fog

            if (OceanRenderer != null)
            {
                OceanRenderer.sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial(
                    "water", Color.white, 0.96f, 0.16f, 240f
                );
                OceanRenderer.shadowCastingMode = ShadowCastingMode.Off;
                OceanRenderer.receiveShadows = true;
            }

            if (SkyReflectionProbe != null)
                SkyReflectionProbe.RenderProbe();
        }

        private void SetupProceduralSkybox()
        {
            Shader skySh = Shader.Find("Skybox/Procedural");
            if (skySh != null)
            {
                _skyMat = new Material(skySh);
                _skyMat.SetFloat("_SunSize", 0.038f);
                _skyMat.SetFloat("_SunSizeConvergence", 6.5f);
                _skyMat.SetFloat("_AtmosphereThickness", 1.12f);
                _skyMat.SetColor("_SkyTint", new Color(0.46f, 0.62f, 0.86f));
                _skyMat.SetColor("_GroundColor", new Color(0.24f, 0.28f, 0.22f));
                _skyMat.SetFloat("_Exposure", 1.28f);
                RenderSettings.skybox = _skyMat;
                RenderSettings.ambientMode = AmbientMode.Skybox;
                if (SunLight != null) RenderSettings.sun = SunLight;
                DynamicGI.UpdateEnvironment();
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
            _bloom.threshold.overrideState = true; _bloom.threshold.value = 1.05f;
            _bloom.intensity.overrideState = true; _bloom.intensity.value = 0.28f;
            _bloom.scatter.overrideState = true;   _bloom.scatter.value = 0.58f;
            _bloom.highQualityFiltering.overrideState = true; _bloom.highQualityFiltering.value = true;

            if (!prof.TryGet(out Vignette vig)) vig = prof.Add<Vignette>(true);
            vig.intensity.overrideState = true; vig.intensity.value = 0.16f;
            vig.smoothness.overrideState = true; vig.smoothness.value = 0.35f;

            if (!prof.TryGet(out ColorAdjustments col)) col = prof.Add<ColorAdjustments>(true);
            col.postExposure.overrideState = true; col.postExposure.value = 0.14f;
            col.contrast.overrideState = true;     col.contrast.value = 15f;
            col.saturation.overrideState = true;   col.saturation.value = 14f;
        }

        private void Update()
        {
            DayPhase = (DayPhase + Time.deltaTime / Mathf.Max(60f, DayDurationSeconds)) % 1f;
            float angle = DayPhase * 360f;
            float elev = Mathf.Sin(DayPhase * Mathf.PI * 2f);
            float dayFactor = Mathf.Clamp01((elev + 0.10f) / 0.36f);
            float sunsetFactor = Mathf.Clamp01(1f - Mathf.Abs(elev - 0.12f) / 0.28f);

            if (SunLight != null)
            {
                SunLight.transform.rotation = Quaternion.Euler(Mathf.Clamp(angle - 80f, 14f, 166f), 42f, 0f);
                SunLight.intensity = Mathf.Lerp(0f, 3.25f, dayFactor);
                SunLight.color = Color.Lerp(new Color(1f, 0.97f, 0.90f), new Color(1f, 0.56f, 0.26f), sunsetFactor * 0.72f);
                SunLight.shadows = LightShadows.Soft;
                SunLight.shadowStrength = 0.92f;
                SunLight.shadowBias = 0.04f;
                SunLight.shadowNormalBias = 0.32f;
            }
            if (MoonLight != null)
            {
                MoonLight.transform.rotation = Quaternion.Euler(angle + 90f, 42f, 0f);
                MoonLight.intensity = Mathf.Lerp(0.55f, 0f, dayFactor);
                MoonLight.color = new Color(0.55f, 0.72f, 1f);
                MoonLight.shadows = dayFactor < 0.15f ? LightShadows.Soft : LightShadows.None;
            }

            if (_skyMat != null)
            {
                _skyMat.SetFloat("_Exposure", Mathf.Lerp(0.18f, 1.32f, dayFactor));
                _skyMat.SetFloat("_AtmosphereThickness", Mathf.Lerp(0.6f, 1.15f + sunsetFactor * 0.75f, dayFactor));
            }

            Color dayFog = new Color(0.64f, 0.79f, 0.93f);
            Color sunsetFog = new Color(0.92f, 0.58f, 0.36f);
            Color nightFog = new Color(0.04f, 0.07f, 0.13f);
            RenderSettings.fogColor = Color.Lerp(nightFog, Color.Lerp(dayFog, sunsetFog, sunsetFactor * 0.65f), dayFactor);
            RenderSettings.ambientIntensity = Mathf.Lerp(0.32f, 1.18f, dayFactor);

            if (OceanRenderer != null && OceanRenderer.sharedMaterial != null)
            {
                Vector2 off = new Vector2(Time.time * 0.018f, Time.time * 0.013f);
                OceanRenderer.sharedMaterial.SetTextureOffset("_BaseMap", off);
                OceanRenderer.sharedMaterial.SetTextureOffset("_BumpMap", -off * 1.45f);
            }
        }
    }
}
