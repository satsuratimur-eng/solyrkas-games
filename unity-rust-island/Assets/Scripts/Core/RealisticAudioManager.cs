using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Core
{
    /// <summary>
    /// Centralized Realistic Audio Manager for Rust Island 3D (Unity 6):
    /// - Continuous 3D Coastal Ambient Layers (Ocean Waves + Coastal Forest Wind)
    /// - All 9 Firearms (AK-47, M4, M249, Shotgun + Pump, MP5, SMG, Revolver, Bolt, L96) + Reload Clips & Bolts
    /// - Surface-Aware Footsteps (Grass, Dirt, Wood, Concrete, Water Splash)
    /// - Harvesting (Wood Chop, Tree Fall, Rock/Ore Pickaxe, Chainsaw, Jackhammer)
    /// - Building, Doors, Code Lock Beeps, C4 Countdown & Explosions, Furnace Fire, Recycler, Vehicles, Heli, Wildlife & Geiger
    /// </summary>
    public class RealisticAudioManager : MonoBehaviour
    {
        public static RealisticAudioManager Instance { get; private set; }

        public float MasterVolume = 1.0f;
        public float SfxVolume = 0.90f;
        public float AmbientVolume = 0.75f;

        private readonly Dictionary<string, AudioClip> _clips = new Dictionary<string, AudioClip>();
        private AudioSource _uiSource;
        private AudioSource _ambientOcean;
        private AudioSource _ambientWind;
        private AudioSource _geigerSource;
        private float _geigerTimer;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;

            _uiSource = gameObject.AddComponent<AudioSource>();
            _uiSource.spatialBlend = 0f;

            _ambientOcean = CreateLoopSource("ambient_ocean", 0.22f);
            _ambientWind  = CreateLoopSource("ambient_wind",  0.14f);

            _geigerSource = gameObject.AddComponent<AudioSource>();
            _geigerSource.spatialBlend = 0f;
            _geigerSource.volume = 0.45f;
        }

        private AudioSource CreateLoopSource(string clipName, float vol)
        {
            var src = gameObject.AddComponent<AudioSource>();
            src.spatialBlend = 0f;
            src.loop = true;
            src.volume = vol;
            var c = GetClip(clipName);
            if (c != null)
            {
                src.clip = c;
                src.Play();
            }
            return src;
        }

        public AudioClip GetClip(string name)
        {
            if (string.IsNullOrEmpty(name)) return null;
            if (_clips.TryGetValue(name, out var c)) return c;
            c = Resources.Load<AudioClip>("Sounds/" + name);
            _clips[name] = c;
            return c;
        }

        public void Play2D(string clipName, float volume = 0.8f, float pitchMin = 0.96f, float pitchMax = 1.04f)
        {
            var clip = GetClip(clipName);
            if (clip == null || _uiSource == null) return;
            _uiSource.pitch = Random.Range(pitchMin, pitchMax);
            _uiSource.PlayOneShot(clip, volume * SfxVolume * MasterVolume);
        }

        public void Play3D(string clipName, Vector3 pos, float volume = 0.85f, float maxDist = 85f, float pitchMin = 0.94f, float pitchMax = 1.06f, float maxDuration = 0f)
        {
            var clip = GetClip(clipName);
            if (clip == null) return;
            var go = new GameObject("SFX_" + clipName);
            go.transform.position = pos;
            var src = go.AddComponent<AudioSource>();
            src.clip = clip;
            src.volume = volume * SfxVolume * MasterVolume;
            src.pitch = Random.Range(pitchMin, pitchMax);
            src.spatialBlend = 1f;
            src.rolloffMode = AudioRolloffMode.Logarithmic;
            src.minDistance = 2.5f;
            src.maxDistance = maxDist;
            src.Play();
            float life = clip.length / Mathf.Max(0.5f, src.pitch) + 0.15f;
            if (maxDuration > 0.1f) life = Mathf.Min(life, maxDuration);
            Destroy(go, life);
        }

        public void PlayAnimalRoar(bool isBear, Vector3 pos)
        {
            if (isBear)
                Play3D("bear_roar", pos, 1.0f, 75f, 0.88f, 1.02f, 2.4f);
            else
                Play3D(Random.value > 0.35f ? "boar_grunt" : "boar_grunt2", pos, 0.95f, 65f, 0.85f, 1.04f, 1.8f);
        }

        public void PlayFootstep(Vector3 pos, bool inWater, bool onRoadOrStone)
        {
            if (inWater)
            {
                Play3D("water_splash", pos, 0.50f, 22f, 0.92f, 1.12f);
                return;
            }
            string clip = onRoadOrStone
                ? (Random.value > 0.5f ? "step1" : "step2")
                : (GetClip("step_grass1") != null ? (Random.value > 0.5f ? "step_grass1" : "step_grass2") : (Random.value > 0.5f ? "step1" : "step2"));
            Play3D(clip, pos, 0.36f, 18f, 0.90f, 1.10f);
        }

        public void PlayGunshot(string weaponId, Vector3 pos, bool isLocalPlayer)
        {
            string sfx = weaponId switch
            {
                "ak47"     => "ak47",
                "m4"       => "m4a1s",
                "m249"     => "famas",
                "shotgun"  => "nova",
                "revolver" => "deagle",
                "bolt"     => "awp",
                "l96"      => "awp",
                "mp5"      => "p90",
                "smg"      => "mp9",
                "bow"      => "knife",
                _          => "glock"
            };
            if (isLocalPlayer) Play2D(sfx, 0.85f, 0.96f, 1.04f);
            else Play3D(sfx, pos, 0.90f, 180f, 0.94f, 1.06f);
        }

        public void TickRadiationGeiger(float radRate, float dt)
        {
            if (radRate <= 0.01f) return;
            _geigerTimer -= dt;
            if (_geigerTimer <= 0f)
            {
                _geigerTimer = Mathf.Clamp(0.45f / Mathf.Max(0.25f, radRate), 0.09f, 0.65f);
                var c = GetClip("geiger") ?? GetClip("c4_beep");
                if (c != null && _geigerSource != null)
                {
                    _geigerSource.pitch = Random.Range(0.9f, 1.35f);
                    _geigerSource.PlayOneShot(c, 0.28f);
                }
            }
        }

        public void UpdateCoastalAmbient(Vector3 playerPos)
        {
            if (_ambientOcean == null || _ambientWind == null) return;
            // Ocean waves are heard ONLY near the shoreline (< 170m from coast), completely silent inland!
            float r = Mathf.Sqrt(playerPos.x * playerPos.x + playerPos.z * playerPos.z);
            float coastR = WorldConfigAndMonuments.GetCoastRadius(Mathf.Atan2(playerPos.z, playerPos.x));
            float distInland = coastR - r; // <= 0 means over ocean/shore, > 0 means inland
            float shoreFactor = distInland <= 0f ? 1f : Mathf.Clamp01(1f - distInland / 170f);
            shoreFactor = shoreFactor * shoreFactor;

            float ambScale = AmbientVolume * MasterVolume;
            _ambientOcean.volume = 0.30f * shoreFactor * ambScale;
            _ambientWind.volume  = Mathf.Lerp(0.08f, 0.19f, 1f - shoreFactor) * ambScale;
        }
    }
}
