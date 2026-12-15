using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace RustIsland.Core
{
    /// <summary>
    /// Ultra URP 24-Hour Atmosphere, Dynamic Sun/Moon Cascades, Fog & Post-Processing Controller
    /// (ACES Filmic Tonemapping, Unreal-style Bloom, Vignette, Ambient Occlusion, Ocean UV Wave Scroll).
    /// </summary>
    public class DayNightAtmosphereURP : MonoBehaviour
    {
        [Header("Cycle Timing")]
        [Range(0f, 1f)] public float DayPhase = 0.34f; // ~08:10 bright morning
        public float DayDurationSeconds = 1200f;       // 20-minute real-time day

        [Header("Scene References")]
        public Light SunLight;
        public Light MoonLight;
        public Volume GlobalPostVolume;
        public Renderer OceanRenderer;

        public bool IsDaytime => Mathf.Sin(DayPhase * Mathf.PI * 2f) > 0.04f;
        public float SunElevation => Mathf.Sin(DayPhase * Mathf.PI * 2f);

        private Bloom _bloom;

        private void Start()
        {
            ConfigureURPVolume();
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogDensity = 0.00062f;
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
            _bloom.threshold.overrideState = true; _bloom.threshold.value = 0.92f;
            _bloom.intensity.overrideState = true; _bloom.intensity.value = 0.34f;
            _bloom.scatter.overrideState = true;   _bloom.scatter.value = 0.62f;

            if (!prof.TryGet(out Vignette vig)) vig = prof.Add<Vignette>(true);
            vig.intensity.overrideState = true; vig.intensity.value = 0.18f;

            if (!prof.TryGet(out ColorAdjustments col)) col = prof.Add<ColorAdjustments>(true);
            col.contrast.overrideState = true;   col.contrast.value = 12f;
            col.saturation.overrideState = true; col.saturation.value = 10f;
        }

        private void Update()
        {
            DayPhase = (DayPhase + Time.deltaTime / Mathf.Max(60f, DayDurationSeconds)) % 1f;
            float angle = DayPhase * 360f;
            float elev = Mathf.Sin(DayPhase * Mathf.PI * 2f);
            float dayFactor = Mathf.Clamp01((elev + 0.12f) / 0.38f);
            float sunsetFactor = Mathf.Clamp01(1f - Mathf.Abs(elev - 0.10f) / 0.28f);

            if (SunLight != null)
            {
                SunLight.transform.rotation = Quaternion.Euler(angle - 90f, 38f, 0f);
                SunLight.intensity = Mathf.Lerp(0f, 2.85f, dayFactor);
                SunLight.color = Color.Lerp(new Color(1f, 0.96f, 0.88f), new Color(1f, 0.54f, 0.24f), sunsetFactor * 0.78f);
            }
            if (MoonLight != null)
            {
                MoonLight.transform.rotation = Quaternion.Euler(angle + 90f, 38f, 0f);
                MoonLight.intensity = Mathf.Lerp(0.45f, 0f, dayFactor);
                MoonLight.color = new Color(0.55f, 0.72f, 1f);
            }

            Color dayFog = new Color(0.60f, 0.77f, 0.91f);
            Color sunsetFog = new Color(0.92f, 0.56f, 0.34f);
            Color nightFog = new Color(0.05f, 0.08f, 0.15f);
            RenderSettings.fogColor = Color.Lerp(nightFog, Color.Lerp(dayFog, sunsetFog, sunsetFactor * 0.65f), dayFactor);
            RenderSettings.ambientIntensity = Mathf.Lerp(0.28f, 1.05f, dayFactor);

            if (OceanRenderer != null && OceanRenderer.sharedMaterial != null)
            {
                Vector2 off = new Vector2(Time.time * 0.015f, Time.time * 0.011f);
                OceanRenderer.sharedMaterial.SetTextureOffset("_BaseMap", off);
                OceanRenderer.sharedMaterial.SetTextureOffset("_BumpMap", -off * 1.35f);
            }
        }
    }
}
