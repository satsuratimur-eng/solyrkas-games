using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Building;
using RustIsland.Systems;
using RustIsland.AI;
using RustIsland.UI;

namespace RustIsland.Combat
{
    /// <summary>
    /// Full Rust Combat, Harvesting & Raiding Controller:
    /// - Real 3D .glb Weapon Viewmodels for ALL 9 Firearms (AK-47, M4, M249, Shotgun, MP5, SMG, Revolver, Bolt, L96)
    /// - Realistic Weapon, Reload, Pump, Bolt, ADS Zoom, Harvesting, Chainsaw, Jackhammer & Explosion SFX
    /// - [R] Magazine Reload, [T] Cycle Ammo Variants (Standard / HV / Incendiary / Explosive), RMB ADS Zoom
    /// - Tree X-Cross & Ore Spark Weakspot Harvesting (3.5x Rust Yields + 2x Weakspot Bonus + Tree Fall SFX)
    /// - Barrel Smashing, Living & Corpse Wildlife Harvesting (Leather + Raw Meat), Crashed Heli Wreck Mining (HQM)
    /// - Soft-Side vs Hard-Side Wall Eco-Raiding («выдалбливание стен»), Throwable C4 / Dynamite & RPG Rocket Launcher!
    /// </summary>
    public class WeaponAndToolController : MonoBehaviour
    {
        public Camera PlayerCamera;
        public InventoryAndDurability Inventory;
        public FirstPersonController FpsController;
        public PlayerVitals Vitals;
        public RustIslandHUD Hud;

        public bool IsReloading => _reloading;
        public bool IsAiming => _isAiming;
        public bool IsScopedAiming => _isAiming && _activeIsScoped;
        public bool IsUsingMedical => _medAnimTimer > 0f;
        public string ActiveEmoteName => _activeEmoteTimer > 0f ? _activeEmoteLabel : "";

        private float _fireCooldown;
        private bool _reloading;
        private float _reloadTimer;
        private bool _isAiming;
        private bool _activeIsScoped;
        private float _meleeSwingTimer;
        private Transform _vmRoot;
        private string _vmItemId = "";
        private float _vmKick;
        private Vector2 _swayOffset;

        // First-Person Rust Medical Animation Rig (Bandage Forearm Wrap & Medical Syringe Forearm Injection!)
        private GameObject _medRig;
        private Transform _medLeftForearm;
        private Transform _medBandageWrapBand;
        private Transform _medBandageRoll;
        private Transform _medSyringeGroup;
        private Transform _medSyringePlunger;
        private Transform _medSyringeFluid;
        private string _activeMedId = "";
        private float _medAnimTimer;
        private float _medAnimDuration = 1.6f;
        private bool _medJabSfxPlayed;

        // First-Person Player Emote Rig
        private GameObject _emoteRig;
        private Transform _emoteLeftHand;
        private Transform _emoteRightHand;
        private string _activeEmoteId = "";
        private string _activeEmoteLabel = "";
        private float _activeEmoteTimer;
        private float _activeEmoteDuration = 2.6f;

        private readonly Dictionary<int, int> _treeHp = new Dictionary<int, int>();
        private readonly Dictionary<int, int> _rockHp = new Dictionary<int, int>();
        private readonly Dictionary<int, float> _treeCrossAngles = new Dictionary<int, float>();
        private readonly Dictionary<int, Vector3> _rockSparkOffsets = new Dictionary<int, Vector3>();

        private GameObject _treeXMarker;
        private GameObject _rockSparkMarker;
        public float BaseFov = 72f;

        private struct WeaponRigSpec
        {
            public string ResourcePath;
            public float YawDeg;
            public float TargetLength;
            public bool TwoHanded;
            public Vector3 HipOffset;
            public Vector3 AdsOffset;
        }

        // Exact verified glTFast bounds & clean lower-center ADS sight offsets so iron sights NEVER block the crosshair!
        private static readonly Dictionary<string, WeaponRigSpec> WeaponGlbMap = new Dictionary<string, WeaponRigSpec>
        {
            { "ak47",     new WeaponRigSpec { ResourcePath = "Models/w_ak47",       YawDeg =   0f, TargetLength = 0.82f, TwoHanded = true,  HipOffset = new Vector3(0.24f, -0.22f, 0.44f), AdsOffset = new Vector3(0.0f, -0.188f, 0.36f) } },
            { "m4",       new WeaponRigSpec { ResourcePath = "Models/w_m4a1",       YawDeg =   0f, TargetLength = 0.80f, TwoHanded = true,  HipOffset = new Vector3(0.24f, -0.22f, 0.44f), AdsOffset = new Vector3(0.0f, -0.192f, 0.36f) } },
            { "shotgun",  new WeaponRigSpec { ResourcePath = "Models/w_nova",       YawDeg =   0f, TargetLength = 0.86f, TwoHanded = true,  HipOffset = new Vector3(0.24f, -0.22f, 0.46f), AdsOffset = new Vector3(0.0f, -0.182f, 0.38f) } },
            { "smg",      new WeaponRigSpec { ResourcePath = "Models/w_mp9",        YawDeg =   0f, TargetLength = 0.50f, TwoHanded = true,  HipOffset = new Vector3(0.23f, -0.21f, 0.42f), AdsOffset = new Vector3(0.0f, -0.186f, 0.35f) } },
            { "l96",      new WeaponRigSpec { ResourcePath = "Models/w_awp",        YawDeg =   0f, TargetLength = 0.96f, TwoHanded = true,  HipOffset = new Vector3(0.25f, -0.22f, 0.48f), AdsOffset = new Vector3(0.0f, -0.195f, 0.36f) } },
            { "m249",     new WeaponRigSpec { ResourcePath = "Models/gun_m249",     YawDeg = -90f, TargetLength = 0.90f, TwoHanded = true,  HipOffset = new Vector3(0.25f, -0.23f, 0.46f), AdsOffset = new Vector3(0.0f, -0.195f, 0.38f) } },
            { "mp5_mil",  new WeaponRigSpec { ResourcePath = "Models/gun_mp5",      YawDeg = -90f, TargetLength = 0.56f, TwoHanded = true,  HipOffset = new Vector3(0.23f, -0.21f, 0.42f), AdsOffset = new Vector3(0.0f, -0.186f, 0.36f) } },
            { "bolt",     new WeaponRigSpec { ResourcePath = "Models/gun_bolt",     YawDeg =  90f, TargetLength = 0.94f, TwoHanded = true,  HipOffset = new Vector3(0.24f, -0.22f, 0.47f), AdsOffset = new Vector3(0.0f, -0.192f, 0.36f) } },
            { "revolver", new WeaponRigSpec { ResourcePath = "Models/gun_revolver", YawDeg =  90f, TargetLength = 0.32f, TwoHanded = false, HipOffset = new Vector3(0.22f, -0.20f, 0.42f), AdsOffset = new Vector3(0.0f, -0.168f, 0.38f) } }
        };

        private void Start()
        {
            if (FpsController == null) FpsController = GetComponent<FirstPersonController>();
            if (Vitals == null) Vitals = GetComponent<PlayerVitals>();
            if (Hud == null) Hud = GetComponent<RustIslandHUD>();

            if (PlayerCamera != null)
            {
                var vm = new GameObject("FirstPersonViewmodel");
                vm.transform.SetParent(PlayerCamera.transform, false);
                vm.transform.localPosition = new Vector3(0.30f, -0.25f, 0.50f);
                _vmRoot = vm.transform;
            }
            BuildHarvestWeakspotMarkers();
            BuildEmoteRig();
            BuildMedicalAnimRig();
        }

        private void BuildMedicalAnimRig()
        {
            if (PlayerCamera == null) return;
            _medRig = new GameObject("FirstPersonMedicalRig");
            _medRig.transform.SetParent(PlayerCamera.transform, false);

            Material skinMat = UltraPBRTexturesAndMeshes.NewLitMaterial(); skinMat.color = new Color(0.82f, 0.65f, 0.52f);
            if (skinMat.HasProperty("_Smoothness")) skinMat.SetFloat("_Smoothness", 0.12f);
            Material clothMat = UltraPBRTexturesAndMeshes.NewLitMaterial(); clothMat.color = new Color(0.92f, 0.90f, 0.84f);
            if (clothMat.HasProperty("_Smoothness")) clothMat.SetFloat("_Smoothness", 0.08f);
            Material glassMat = UltraPBRTexturesAndMeshes.NewLitMaterial(); glassMat.color = new Color(0.76f, 0.88f, 0.90f);
            if (glassMat.HasProperty("_Smoothness")) glassMat.SetFloat("_Smoothness", 0.72f);
            Material metalMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.75f, 0.78f, 0.82f), 0.65f, 0.85f, 1f);
            Material redPlunger = UltraPBRTexturesAndMeshes.NewLitMaterial(); redPlunger.color = new Color(0.84f, 0.18f, 0.14f);
            Material greenFluid = UltraPBRTexturesAndMeshes.NewLitMaterial(); greenFluid.color = new Color(0.18f, 0.92f, 0.42f);
            if (greenFluid.HasProperty("_EmissionColor")) { greenFluid.EnableKeyword("_EMISSION"); greenFluid.SetColor("_EmissionColor", new Color(0.25f, 2.2f, 0.65f)); }

            // 1. Left Forearm raised diagonally in front of camera
            _medLeftForearm = new GameObject("MedLeftForearm").transform;
            _medLeftForearm.SetParent(_medRig.transform, false);
            var arm = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            Destroy(arm.GetComponent<Collider>());
            arm.transform.SetParent(_medLeftForearm, false);
            arm.transform.localScale = new Vector3(0.085f, 0.24f, 0.085f);
            arm.transform.localRotation = Quaternion.Euler(0f, 0f, -66f);
            arm.GetComponent<Renderer>().sharedMaterial = skinMat;

            var hand = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(hand.GetComponent<Collider>());
            hand.transform.SetParent(_medLeftForearm, false);
            hand.transform.localPosition = new Vector3(0.22f, 0.09f, 0f);
            hand.transform.localScale = new Vector3(0.085f, 0.072f, 0.062f);
            hand.GetComponent<Renderer>().sharedMaterial = skinMat;

            // Bandage wrap ring around forearm (grows thicker during wrap!)
            _medBandageWrapBand = GameObject.CreatePrimitive(PrimitiveType.Cylinder).transform;
            Destroy(_medBandageWrapBand.GetComponent<Collider>());
            _medBandageWrapBand.SetParent(_medLeftForearm, false);
            _medBandageWrapBand.localPosition = new Vector3(0.03f, 0.01f, 0f);
            _medBandageWrapBand.localRotation = Quaternion.Euler(0f, 0f, -66f);
            _medBandageWrapBand.localScale = new Vector3(0.098f, 0.075f, 0.098f);
            _medBandageWrapBand.GetComponent<Renderer>().sharedMaterial = clothMat;

            // 2. Orbiting Cloth Bandage Roll held in Right Hand
            _medBandageRoll = new GameObject("MedBandageRoll").transform;
            _medBandageRoll.SetParent(_medRig.transform, false);
            var roll = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(roll.GetComponent<Collider>());
            roll.transform.SetParent(_medBandageRoll, false);
            roll.transform.localScale = new Vector3(0.068f, 0.048f, 0.068f);
            roll.GetComponent<Renderer>().sharedMaterial = clothMat;
            var rPalm = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(rPalm.GetComponent<Collider>());
            rPalm.transform.SetParent(_medBandageRoll, false);
            rPalm.transform.localPosition = new Vector3(0.045f, -0.02f, -0.02f);
            rPalm.transform.localScale = new Vector3(0.078f, 0.065f, 0.078f);
            rPalm.GetComponent<Renderer>().sharedMaterial = skinMat;

            // 3. Detailed 3D Rust Medical Syringe held in Right Hand
            _medSyringeGroup = new GameObject("MedSyringe3D").transform;
            _medSyringeGroup.SetParent(_medRig.transform, false);
            var barrel = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(barrel.GetComponent<Collider>());
            barrel.transform.SetParent(_medSyringeGroup, false);
            barrel.transform.localScale = new Vector3(0.034f, 0.085f, 0.034f);
            barrel.GetComponent<Renderer>().sharedMaterial = glassMat;

            _medSyringeFluid = GameObject.CreatePrimitive(PrimitiveType.Cylinder).transform;
            Destroy(_medSyringeFluid.GetComponent<Collider>());
            _medSyringeFluid.SetParent(_medSyringeGroup, false);
            _medSyringeFluid.localPosition = new Vector3(0f, -0.01f, 0f);
            _medSyringeFluid.localScale = new Vector3(0.026f, 0.062f, 0.026f);
            _medSyringeFluid.GetComponent<Renderer>().sharedMaterial = greenFluid;

            var needle = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(needle.GetComponent<Collider>());
            needle.transform.SetParent(_medSyringeGroup, false);
            needle.transform.localPosition = new Vector3(0f, -0.115f, 0f);
            needle.transform.localScale = new Vector3(0.007f, 0.045f, 0.007f);
            needle.GetComponent<Renderer>().sharedMaterial = metalMat;

            _medSyringePlunger = new GameObject("SyringePlunger").transform;
            _medSyringePlunger.SetParent(_medSyringeGroup, false);
            var stem = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(stem.GetComponent<Collider>());
            stem.transform.SetParent(_medSyringePlunger, false);
            stem.transform.localPosition = new Vector3(0f, 0.06f, 0f);
            stem.transform.localScale = new Vector3(0.012f, 0.065f, 0.012f);
            stem.GetComponent<Renderer>().sharedMaterial = metalMat;
            var cap = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(cap.GetComponent<Collider>());
            cap.transform.SetParent(_medSyringePlunger, false);
            cap.transform.localPosition = new Vector3(0f, 0.125f, 0f);
            cap.transform.localScale = new Vector3(0.042f, 0.010f, 0.042f);
            cap.GetComponent<Renderer>().sharedMaterial = redPlunger;

            var syrHand = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(syrHand.GetComponent<Collider>());
            syrHand.transform.SetParent(_medSyringeGroup, false);
            syrHand.transform.localPosition = new Vector3(0.048f, 0.02f, -0.01f);
            syrHand.transform.localScale = new Vector3(0.082f, 0.070f, 0.082f);
            syrHand.GetComponent<Renderer>().sharedMaterial = skinMat;

            _medRig.SetActive(false);
        }

        public bool StartMedicalAnimation(string itemId)
        {
            if (IsUsingMedical || Inventory == null || Vitals == null) return false;
            if (itemId != "bandage" && itemId != "syringe") return false;
            if (Inventory.CountItem(itemId) <= 0) return false;

            _activeMedId = itemId;
            _medAnimDuration = itemId == "syringe" ? 1.50f : 1.85f;
            _medAnimTimer = _medAnimDuration;
            _medJabSfxPlayed = false;
            RealisticAudioManager.Instance?.Play2D("clipout", 0.55f, 1.15f, 1.30f);
            Hud?.ShowToast(itemId == "syringe" ? "Ввод медицинского шприца..." : "Перевязка бинтом...", _medAnimDuration);
            return true;
        }

        private void UpdateMedicalAnimation()
        {
            if (_medRig == null) return;
            if (_medAnimTimer <= 0f)
            {
                if (_medRig.activeSelf) _medRig.SetActive(false);
                return;
            }

            _medAnimTimer -= Time.deltaTime;
            float p = Mathf.Clamp01(1f - (_medAnimTimer / _medAnimDuration)); // 0 -> 1
            if (!_medRig.activeSelf) _medRig.SetActive(true);

            // Smooth enter/exit vertical slide for left forearm
            float enter = Mathf.Clamp01(p / 0.18f);
            float exit  = Mathf.Clamp01((1f - p) / 0.16f);
            float lift  = Mathf.Min(enter, exit);
            _medLeftForearm.localPosition = Vector3.Lerp(new Vector3(-0.22f, -0.45f, 0.44f), new Vector3(-0.08f, -0.17f, 0.46f), lift);
            _medLeftForearm.localRotation = Quaternion.Euler(8f, 18f, 0f);

            if (_activeMedId == "bandage")
            {
                _medBandageRoll.gameObject.SetActive(true);
                _medBandageWrapBand.gameObject.SetActive(true);
                _medSyringeGroup.gameObject.SetActive(false);

                // Cloth roll orbits 3 full wraps around left forearm while wrap band thickens!
                float angle = p * Mathf.PI * 6.0f;
                Vector3 armCenter = _medLeftForearm.localPosition + new Vector3(0.03f, 0.01f, 0f);
                _medBandageRoll.localPosition = armCenter + new Vector3(Mathf.Cos(angle) * 0.04f, Mathf.Sin(angle) * 0.105f, Mathf.Cos(angle) * 0.095f);
                _medBandageRoll.localRotation = Quaternion.Euler(angle * Mathf.Rad2Deg, 0f, 24f);
                float thick = Mathf.Lerp(0.088f, 0.112f, p);
                _medBandageWrapBand.localScale = new Vector3(thick, Mathf.Lerp(0.03f, 0.095f, p), thick);
            }
            else
            {
                // Authentic Rust Syringe: raise above forearm -> jab down into vein -> depress plunger & drain green fluid -> pull out!
                _medBandageRoll.gameObject.SetActive(false);
                _medBandageWrapBand.gameObject.SetActive(false);
                _medSyringeGroup.gameObject.SetActive(true);

                Vector3 armTarget = _medLeftForearm.localPosition + new Vector3(0.02f, 0.04f, 0.02f);
                Vector3 hoverPos  = armTarget + new Vector3(0.14f, 0.16f, -0.02f);
                Vector3 jabPos    = armTarget + new Vector3(0.03f, 0.075f, 0.0f);

                if (p < 0.28f)
                {
                    float u = p / 0.28f;
                    _medSyringeGroup.localPosition = Vector3.Lerp(new Vector3(0.28f, -0.34f, 0.42f), hoverPos, u);
                    _medSyringeGroup.localRotation = Quaternion.Euler(14f, 0f, 36f);
                    _medSyringePlunger.localPosition = new Vector3(0f, 0.03f, 0f);
                    _medSyringeFluid.localScale = new Vector3(0.026f, 0.062f, 0.026f);
                }
                else if (p < 0.44f)
                {
                    float u = (p - 0.28f) / 0.16f;
                    _medSyringeGroup.localPosition = Vector3.Lerp(hoverPos, jabPos, u);
                    _medSyringeGroup.localRotation = Quaternion.Euler(16f, 0f, 22f);
                    if (!_medJabSfxPlayed && u > 0.65f)
                    {
                        _medJabSfxPlayed = true;
                        RealisticAudioManager.Instance?.Play2D("zoom", 0.65f, 1.2f, 1.35f);
                    }
                }
                else if (p < 0.82f)
                {
                    float u = (p - 0.44f) / 0.38f;
                    _medSyringeGroup.localPosition = jabPos + new Vector3(0f, -0.008f * u, 0f);
                    _medSyringeGroup.localRotation = Quaternion.Euler(16f, 0f, 22f);
                    _medSyringePlunger.localPosition = new Vector3(0f, Mathf.Lerp(0.03f, -0.055f, u), 0f);
                    _medSyringeFluid.localScale = new Vector3(0.026f, Mathf.Lerp(0.062f, 0.004f, u), 0.026f);
                }
                else
                {
                    float u = (p - 0.82f) / 0.18f;
                    _medSyringeGroup.localPosition = Vector3.Lerp(jabPos, new Vector3(0.28f, -0.38f, 0.40f), u);
                    _medSyringePlunger.localPosition = new Vector3(0f, -0.055f, 0f);
                    _medSyringeFluid.localScale = new Vector3(0.026f, 0.004f, 0.026f);
                }
            }

            if (_medAnimTimer <= 0f)
            {
                _medRig.SetActive(false);
                if (Inventory != null && Vitals != null && Inventory.ConsumeItem(_activeMedId, 1))
                {
                    float heal = _activeMedId == "syringe" ? 45f : 18f;
                    Vitals.Health = Mathf.Min(Vitals.MaxHealth, Vitals.Health + heal);
                    RealisticAudioManager.Instance?.Play2D("eat", 0.65f, 1.15f, 1.30f);
                    Hud?.ShowToast(_activeMedId == "syringe" ? $"Шприц использован! +{Mathf.RoundToInt(heal)} HP" : $"Перевязка завершена! +{Mathf.RoundToInt(heal)} HP", 2.4f);
                }
                _activeMedId = "";
            }
        }

        private void BuildEmoteRig()
        {
            if (PlayerCamera == null) return;
            _emoteRig = new GameObject("FirstPersonEmoteHands");
            _emoteRig.transform.SetParent(PlayerCamera.transform, false);
            Material skinMat = UltraPBRTexturesAndMeshes.NewLitMaterial(); skinMat.color = new Color(0.76f, 0.58f, 0.45f);
            Material armMat  = UltraPBRTexturesAndMeshes.NewLitMaterial(); armMat.color  = new Color(0.74f, 0.56f, 0.43f);

            Transform MakeHand(string n, float sx)
            {
                var h = new GameObject(n).transform;
                h.SetParent(_emoteRig.transform, false);
                var palm = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(palm.GetComponent<Collider>());
                palm.transform.SetParent(h, false);
                palm.transform.localScale = new Vector3(0.09f, 0.11f, 0.055f);
                palm.GetComponent<Renderer>().sharedMaterial = skinMat;

                var arm = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                Destroy(arm.GetComponent<Collider>());
                arm.transform.SetParent(h, false);
                arm.transform.localPosition = new Vector3(sx * 0.08f, -0.22f, -0.14f);
                arm.transform.localRotation = Quaternion.Euler(26f, 0f, sx * -14f);
                arm.transform.localScale = new Vector3(0.075f, 0.22f, 0.075f);
                arm.GetComponent<Renderer>().sharedMaterial = armMat;
                return h;
            }
            _emoteLeftHand  = MakeHand("EmoteLeft", -1f);
            _emoteRightHand = MakeHand("EmoteRight", 1f);
            _emoteRig.SetActive(false);
        }

        public void PlayEmote(string emoteId, string label)
        {
            _activeEmoteId = emoteId;
            _activeEmoteLabel = label;
            _activeEmoteTimer = _activeEmoteDuration;
            Hud?.ShowToast($"Эмоция: {label}!", 2.4f);
            if (emoteId == "clap") RealisticAudioManager.Instance?.Play2D("hit", 0.65f, 1.3f, 1.5f);
            else RealisticAudioManager.Instance?.Play2D("clipout", 0.45f, 1.1f, 1.25f);
        }

        private void UpdateEmoteAnimation()
        {
            if (_emoteRig == null) return;
            if (_activeEmoteTimer <= 0f)
            {
                if (_emoteRig.activeSelf) _emoteRig.SetActive(false);
                return;
            }
            _activeEmoteTimer -= Time.deltaTime;
            if (!_emoteRig.activeSelf) _emoteRig.SetActive(true);
            float t = _activeEmoteDuration - _activeEmoteTimer;

            switch (_activeEmoteId)
            {
                case "wave":
                    _emoteLeftHand.gameObject.SetActive(false);
                    _emoteRightHand.gameObject.SetActive(true);
                    _emoteRightHand.localPosition = new Vector3(0.24f + Mathf.Sin(t * 11f) * 0.10f, 0.02f, 0.46f);
                    _emoteRightHand.localRotation = Quaternion.Euler(0f, 0f, Mathf.Sin(t * 11f) * 32f);
                    break;
                case "handsup":
                    _emoteLeftHand.gameObject.SetActive(true);
                    _emoteRightHand.gameObject.SetActive(true);
                    _emoteLeftHand.localPosition  = new Vector3(-0.28f, 0.12f + Mathf.Sin(t * 4f) * 0.02f, 0.44f);
                    _emoteRightHand.localPosition = new Vector3( 0.28f, 0.12f + Mathf.Sin(t * 4f) * 0.02f, 0.44f);
                    _emoteLeftHand.localRotation = _emoteRightHand.localRotation = Quaternion.identity;
                    break;
                case "point":
                    _emoteLeftHand.gameObject.SetActive(false);
                    _emoteRightHand.gameObject.SetActive(true);
                    _emoteRightHand.localPosition = new Vector3(0.14f, -0.06f, 0.56f + Mathf.Sin(t * 6f) * 0.03f);
                    _emoteRightHand.localRotation = Quaternion.Euler(75f, 0f, 0f);
                    break;
                case "clap":
                    _emoteLeftHand.gameObject.SetActive(true);
                    _emoteRightHand.gameObject.SetActive(true);
                    float gap = 0.04f + Mathf.Abs(Mathf.Sin(t * 10f)) * 0.16f;
                    _emoteLeftHand.localPosition  = new Vector3(-gap, -0.06f, 0.46f);
                    _emoteRightHand.localPosition = new Vector3( gap, -0.06f, 0.46f);
                    _emoteLeftHand.localRotation  = Quaternion.Euler(0f, 70f, 0f);
                    _emoteRightHand.localRotation = Quaternion.Euler(0f, -70f, 0f);
                    break;
                case "salute":
                    _emoteLeftHand.gameObject.SetActive(false);
                    _emoteRightHand.gameObject.SetActive(true);
                    _emoteRightHand.localPosition = new Vector3(0.18f, 0.14f, 0.36f);
                    _emoteRightHand.localRotation = Quaternion.Euler(12f, -35f, 42f);
                    break;
                default: // dance
                    _emoteLeftHand.gameObject.SetActive(true);
                    _emoteRightHand.gameObject.SetActive(true);
                    _emoteLeftHand.localPosition  = new Vector3(-0.22f, -0.02f + Mathf.Sin(t * 9f) * 0.12f, 0.45f);
                    _emoteRightHand.localPosition = new Vector3( 0.22f, -0.02f - Mathf.Sin(t * 9f) * 0.12f, 0.45f);
                    _emoteLeftHand.localRotation  = Quaternion.Euler(0f, 0f, Mathf.Sin(t * 9f) * 25f);
                    _emoteRightHand.localRotation = Quaternion.Euler(0f, 0f, -Mathf.Sin(t * 9f) * 25f);
                    break;
            }
        }

        private void BuildHarvestWeakspotMarkers()
        {
            // 1. BOLD High-Visibility Rust Red Paint X-Cross Marker placed 12cm OUTSIDE actual trunk bark!
            _treeXMarker = new GameObject("RustTree_RedXCross");
            var redMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            redMat.color = new Color(1f, 0.06f, 0.05f);
            if (redMat.HasProperty("_EmissionColor")) { redMat.EnableKeyword("_EMISSION"); redMat.SetColor("_EmissionColor", new Color(4.8f, 0.22f, 0.16f)); }
            var darkMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            darkMat.color = new Color(0.08f, 0.02f, 0.02f);
            for (int b = 0; b < 2; b++)
            {
                var bg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(bg.GetComponent<Collider>());
                bg.transform.SetParent(_treeXMarker.transform, false);
                bg.transform.localPosition = new Vector3(0f, 0f, 0.02f);
                bg.transform.localRotation = Quaternion.Euler(0f, 0f, b == 0 ? 45f : -45f);
                bg.transform.localScale = new Vector3(0.74f, 0.16f, 0.04f);
                bg.GetComponent<Renderer>().sharedMaterial = darkMat;

                var bar = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(bar.GetComponent<Collider>());
                bar.transform.SetParent(_treeXMarker.transform, false);
                bar.transform.localRotation = Quaternion.Euler(0f, 0f, b == 0 ? 45f : -45f);
                bar.transform.localScale = new Vector3(0.68f, 0.115f, 0.05f);
                bar.GetComponent<Renderer>().sharedMaterial = redMat;
            }
            var xLt = _treeXMarker.AddComponent<Light>();
            xLt.type = LightType.Point; xLt.color = new Color(1f, 0.15f, 0.10f); xLt.range = 3.5f; xLt.intensity = 3.5f;
            _treeXMarker.SetActive(false);

            // 2. Bright Pulsing Golden-White Ore Spark Marker placed 12cm OUTSIDE actual rock surface!
            _rockSparkMarker = new GameObject("RustRock_OreSparkSpot");
            var sparkMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            sparkMat.color = new Color(1f, 0.96f, 0.55f);
            if (sparkMat.HasProperty("_EmissionColor")) { sparkMat.EnableKeyword("_EMISSION"); sparkMat.SetColor("_EmissionColor", new Color(8.5f, 6.2f, 1.8f)); }
            var core = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(core.GetComponent<Collider>());
            core.transform.SetParent(_rockSparkMarker.transform, false);
            core.transform.localScale = Vector3.one * 0.28f;
            core.GetComponent<Renderer>().sharedMaterial = sparkMat;
            for (int r = 0; r < 3; r++)
            {
                var ray = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(ray.GetComponent<Collider>());
                ray.transform.SetParent(_rockSparkMarker.transform, false);
                ray.transform.localRotation = Quaternion.Euler(r * 60f, r * 45f, r * 30f);
                ray.transform.localScale = new Vector3(0.75f, 0.065f, 0.065f);
                ray.GetComponent<Renderer>().sharedMaterial = sparkMat;
            }
            var lt = _rockSparkMarker.AddComponent<Light>();
            lt.type = LightType.Point; lt.color = new Color(1f, 0.88f, 0.35f); lt.range = 5.5f; lt.intensity = 7.5f;
            _rockSparkMarker.SetActive(false);
        }

        private void UpdateHarvestMarkers(ItemDef def)
        {
            if (_treeXMarker == null || _rockSparkMarker == null) return;
            bool isHarvestTool = def != null && def.IsMelee && (def.GatherWood > 0 || def.GatherStone > 0);
            if (!isHarvestTool || PlayerCamera == null || (FpsController != null && FpsController.ControlsLocked))
            {
                _treeXMarker.SetActive(false);
                _rockSparkMarker.SetActive(false);
                return;
            }

            if (Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 9.5f))
            {
                Transform treeRoot = FindNamedParent(hit.collider.transform, "PineTree_") ?? FindNamedParent(hit.collider.transform, "CoastalTree_");
                if (treeRoot != null)
                {
                    int tid = treeRoot.GetInstanceID();
                    if (!_treeCrossAngles.ContainsKey(tid))
                    {
                        Vector3 toPlayer = PlayerCamera.transform.position - treeRoot.position;
                        _treeCrossAngles[tid] = Mathf.Atan2(toPlayer.z, toPlayer.x);
                    }
                    float ang = _treeCrossAngles[tid];
                    Vector3 outDir = new Vector3(Mathf.Cos(ang), 0f, Mathf.Sin(ang));
                    // Measure actual trunk surface radius via inward raycast so Red X is ALWAYS 12cm OUTSIDE the bark!
                    Vector3 targetPos = treeRoot.position + Vector3.up * 1.42f + outDir * 0.72f;
                    if (Physics.Raycast(treeRoot.position + Vector3.up * 1.42f + outDir * 2.0f, -outDir, out RaycastHit barkHit, 2.2f))
                        targetPos = barkHit.point + outDir * 0.12f;

                    _treeXMarker.SetActive(true);
                    _treeXMarker.transform.position = targetPos;
                    _treeXMarker.transform.rotation = Quaternion.LookRotation(-outDir);
                    _rockSparkMarker.SetActive(false);
                    return;
                }

                if (hit.collider.name.StartsWith("ResourceRock_") || hit.collider.name.Contains("boulder"))
                {
                    int rid = hit.collider.GetInstanceID();
                    if (!_rockSparkOffsets.ContainsKey(rid))
                        _rockSparkOffsets[rid] = (hit.point - hit.collider.bounds.center).normalized;
                    Vector3 sparkDir = _rockSparkOffsets[rid];
                    Vector3 center = hit.collider.bounds.center;
                    float rad = hit.collider.bounds.extents.magnitude + 0.18f;
                    Vector3 sPos = center + sparkDir * rad;
                    if (Physics.Raycast(center + sparkDir * (rad + 2f), -sparkDir, out RaycastHit rockHit, rad + 2.5f))
                        sPos = rockHit.point + rockHit.normal * 0.12f;

                    _rockSparkMarker.SetActive(true);
                    _rockSparkMarker.transform.position = sPos;
                    _rockSparkMarker.transform.Rotate(0f, 180f * Time.deltaTime, 90f * Time.deltaTime);
                    _treeXMarker.SetActive(false);
                    return;
                }
            }
            _treeXMarker.SetActive(false);
            _rockSparkMarker.SetActive(false);
        }

        private void SyncViewmodel(ItemSlot slot, ItemDef def)
        {
            if (_vmRoot == null) return;
            string id = (slot != null && !slot.IsEmpty) ? slot.ItemId : "";
            if (id != _vmItemId)
            {
                _vmItemId = id;
                _vmKick = 0f;
                _meleeSwingTimer = 0f;
                for (int i = _vmRoot.childCount - 1; i >= 0; i--) Destroy(_vmRoot.GetChild(i).gameObject);
                if (!string.IsNullOrEmpty(id)) BuildHeldVisual(id);
                // Snap cleanly into ready pose on equip so viewmodel never floats in from an old offset
                Vector3 snapHip = GetHipOffsetForItem(id);
                _vmRoot.localPosition = snapHip;
                _vmRoot.localRotation = Quaternion.identity;
            }

            _vmKick = Mathf.MoveTowards(_vmKick, 0f, Time.deltaTime * 6.5f);
            bool blocked = FpsController != null && (FpsController.ControlsLocked || FpsController.IsInVehicle);
            float mx = blocked ? 0f : Mathf.Clamp(Input.GetAxis("Mouse X"), -2.5f, 2.5f);
            float my = blocked ? 0f : Mathf.Clamp(Input.GetAxis("Mouse Y"), -2.5f, 2.5f);
            float swayMult = _isAiming ? 0.0018f : 0.006f;
            _swayOffset = Vector2.Lerp(_swayOffset, new Vector2(-mx * swayMult, -my * swayMult), Time.deltaTime * 12f);

            float walkBob = (Mathf.Abs(Input.GetAxisRaw("Horizontal")) + Mathf.Abs(Input.GetAxisRaw("Vertical"))) > 0.1f
                ? Mathf.Sin(Time.time * 9.5f) * (_isAiming ? 0.0018f : 0.0085f)
                : Mathf.Sin(Time.time * 2.0f) * (_isAiming ? 0.0006f : 0.0024f);

            Vector3 baseHip = GetHipOffsetForItem(id);
            Vector3 baseAds = new Vector3(0.0f, -0.165f, 0.35f);
            if (WeaponGlbMap.TryGetValue(id, out var spec))
            {
                baseHip = spec.HipOffset;
                baseAds = spec.AdsOffset;
            }

            bool hideVm = IsScopedAiming || _activeEmoteTimer > 0f || IsUsingMedical;
            if (_vmRoot.gameObject.activeSelf != !hideVm) _vmRoot.gameObject.SetActive(!hideVm);
            if (hideVm) return;

            // Dramatic visible Rust melee swing arc (wind-up -> fast downward smash across center screen -> return!)
            Vector3 swingOffset = Vector3.zero;
            Vector3 swingEuler = Vector3.zero;
            if (_meleeSwingTimer > 0f)
            {
                _meleeSwingTimer = Mathf.Max(0f, _meleeSwingTimer - Time.deltaTime);
                float p = 1f - (_meleeSwingTimer / 0.38f); // 0..1
                if (p < 0.25f)
                {
                    float u = p / 0.25f;
                    swingOffset = Vector3.Lerp(Vector3.zero, new Vector3(0.11f, 0.12f, -0.05f), u);
                    swingEuler  = Vector3.Lerp(Vector3.zero, new Vector3(-24f, 14f, -18f), u);
                }
                else if (p < 0.58f)
                {
                    float u = (p - 0.25f) / 0.33f;
                    swingOffset = Vector3.Lerp(new Vector3(0.11f, 0.12f, -0.05f), new Vector3(-0.20f, -0.10f, 0.18f), u);
                    swingEuler  = Vector3.Lerp(new Vector3(-24f, 14f, -18f), new Vector3(42f, -26f, 28f), u);
                }
                else
                {
                    float u = (p - 0.58f) / 0.42f;
                    swingOffset = Vector3.Lerp(new Vector3(-0.20f, -0.10f, 0.18f), Vector3.zero, u);
                    swingEuler  = Vector3.Lerp(new Vector3(42f, -26f, 28f), Vector3.zero, u);
                }
            }

            Vector3 targetPos = (_isAiming && def != null && def.MagazineSize > 0 ? baseAds : baseHip)
                + swingOffset + new Vector3(_swayOffset.x, walkBob + _swayOffset.y, -_vmKick * (_isAiming ? 0.025f : 0.055f));
            _vmRoot.localPosition = Vector3.Lerp(_vmRoot.localPosition, targetPos, Time.deltaTime * (_meleeSwingTimer > 0f ? 28f : 16f));

            float reloadPitch = _reloading ? 24f : 0f;
            float reloadRoll  = _reloading ? -16f : 0f;
            // Controlled, crisp recoil kick that NEVER climbs upward during sustained automatic fire!
            float kickPitch = -_vmKick * (_isAiming ? 2.4f : 5.2f);
            Quaternion targetRot = Quaternion.Euler(kickPitch + reloadPitch + swingEuler.x, swingEuler.y, reloadRoll + swingEuler.z);
            _vmRoot.localRotation = Quaternion.Slerp(_vmRoot.localRotation, targetRot, Time.deltaTime * (_meleeSwingTimer > 0f ? 28f : 18f));
        }

        private Vector3 GetHipOffsetForItem(string id)
        {
            if (WeaponGlbMap.TryGetValue(id, out var spec)) return spec.HipOffset;
            if (id == "rock") return new Vector3(0.08f, -0.22f, 0.42f);
            if (id == "bow") return new Vector3(0.16f, -0.16f, 0.46f);
            if (id == "rocket_launcher") return new Vector3(0.26f, -0.18f, 0.44f);
            if (id == "chainsaw" || id == "jackhammer") return new Vector3(0.24f, -0.23f, 0.46f);
            if (id == "torch") return new Vector3(0.26f, -0.26f, 0.44f);
            return new Vector3(0.25f, -0.23f, 0.44f);
        }

        private void AttachFirstPersonHands(Transform parent, bool twoHanded, Vector3 rightHandPos, Vector3 leftHandPos)
        {
            Material skinMat   = UltraPBRTexturesAndMeshes.NewLitMaterial(); skinMat.color   = new Color(0.76f, 0.58f, 0.45f);
            if (skinMat.HasProperty("_Smoothness")) skinMat.SetFloat("_Smoothness", 0.12f);
            Material gloveMat  = UltraPBRTexturesAndMeshes.NewLitMaterial(); gloveMat.color  = new Color(0.14f, 0.15f, 0.14f);
            if (gloveMat.HasProperty("_Smoothness")) gloveMat.SetFloat("_Smoothness", 0.22f);
            Material sleeveMat = UltraPBRTexturesAndMeshes.NewLitMaterial(); sleeveMat.color = new Color(0.24f, 0.28f, 0.20f);
            if (sleeveMat.HasProperty("_Smoothness")) sleeveMat.SetFloat("_Smoothness", 0.08f);

            BuildArmRig(parent, "FPS_RightArm", rightHandPos, new Vector3(0.22f, -0.32f, -0.36f), true, skinMat, gloveMat, sleeveMat);
            if (twoHanded)
                BuildArmRig(parent, "FPS_LeftArm", leftHandPos, new Vector3(-0.30f, -0.30f, -0.22f), false, skinMat, gloveMat, sleeveMat);
        }

        private void BuildArmRig(Transform parent, string armName, Vector3 handPos, Vector3 elbowPos, bool isRight, Material skinMat, Material gloveMat, Material sleeveMat)
        {
            var rig = new GameObject(armName);
            rig.transform.SetParent(parent, false);

            // Smooth rounded tactical glove palm (no blocky cubes!)
            var palm = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            Destroy(palm.GetComponent<Collider>());
            palm.transform.SetParent(rig.transform, false);
            palm.transform.localPosition = handPos;
            palm.transform.localScale = new Vector3(0.070f, 0.060f, 0.086f);
            palm.GetComponent<Renderer>().sharedMaterial = gloveMat;

            // Thumb wrapping naturally over grip/handguard
            var thumb = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            Destroy(thumb.GetComponent<Collider>());
            thumb.transform.SetParent(rig.transform, false);
            thumb.transform.localPosition = handPos + new Vector3(isRight ? -0.028f : 0.028f, 0.020f, 0.018f);
            thumb.transform.localRotation = Quaternion.Euler(55f, isRight ? -24f : 24f, 0f);
            thumb.transform.localScale = new Vector3(0.022f, 0.032f, 0.022f);
            thumb.GetComponent<Renderer>().sharedMaterial = skinMat;

            // Rounded fingers curving cleanly under the grip/handguard
            for (int f = 0; f < 3; f++)
            {
                var finger = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                Destroy(finger.GetComponent<Collider>());
                finger.transform.SetParent(rig.transform, false);
                finger.transform.localPosition = handPos + new Vector3(isRight ? -0.015f : 0.015f, -0.008f + f * 0.014f, 0.036f);
                finger.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                finger.transform.localScale = new Vector3(0.018f, 0.028f, 0.018f);
                finger.GetComponent<Renderer>().sharedMaterial = skinMat;
            }

            // Smooth tapered sleeve forearm connecting from wrist off-screen to elbow
            Vector3 vec = elbowPos - handPos;
            float len = vec.magnitude;
            var forearm = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            Destroy(forearm.GetComponent<Collider>());
            forearm.transform.SetParent(rig.transform, false);
            forearm.transform.localPosition = Vector3.Lerp(handPos, elbowPos, 0.56f);
            forearm.transform.localRotation = Quaternion.FromToRotation(Vector3.up, vec.normalized);
            forearm.transform.localScale = new Vector3(0.076f, len * 0.48f, 0.076f);
            forearm.GetComponent<Renderer>().sharedMaterial = sleeveMat;

            // Smooth wrist joint
            var wrist = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            Destroy(wrist.GetComponent<Collider>());
            wrist.transform.SetParent(rig.transform, false);
            wrist.transform.localPosition = Vector3.Lerp(handPos, elbowPos, 0.14f);
            wrist.transform.localRotation = Quaternion.FromToRotation(Vector3.up, vec.normalized);
            wrist.transform.localScale = new Vector3(0.058f, 0.045f, 0.058f);
            wrist.GetComponent<Renderer>().sharedMaterial = skinMat;
        }

        /// <summary>
        /// Universal 3D Model Resolver for EVERY item in RustItemDatabase (ZERO fallback cylinders/cubes!).
        /// Shared by First-Person Viewmodel AND Dropped World Items.
        /// </summary>
        public static bool ResolveItemModel(string id, out string resPath, out Vector3 heldEuler, out float heldSize, out bool fitByZ, out bool twoHanded, out Color tint)
        {
            tint = Color.white;
            fitByZ = false;
            twoHanded = false;
            heldEuler = new Vector3(0f, 15f, 0f);
            heldSize = 0.28f;
            resPath = null;
            if (string.IsNullOrEmpty(id)) return false;

            if (WeaponGlbMap.TryGetValue(id, out var wSpec))
            {
                resPath = wSpec.ResourcePath;
                heldEuler = new Vector3(0f, wSpec.YawDeg, 0f);
                heldSize = wSpec.TargetLength;
                fitByZ = true;
                twoHanded = wSpec.TwoHanded;
                return true;
            }

            switch (id)
            {
                // Tools & Melee
                case "rock":           resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(12f, 25f, -10f);  heldSize = 0.20f; return true;
                case "torch":          resPath = "Models/Real3D/item_torch";       heldEuler = new Vector3(18f, 0f, -10f);   heldSize = 0.46f; return true;
                case "hatchet":        resPath = "Models/Real3D/item_hatchet";     heldEuler = new Vector3(14f, 180f, -8f);  heldSize = 0.46f; return true;
                case "pickaxe":        resPath = "Models/Real3D/item_pickaxe";     heldEuler = new Vector3(14f, 180f, -8f);  heldSize = 0.54f; return true;
                case "chainsaw":       resPath = "Models/Real3D/item_chainsaw";    heldEuler = new Vector3(0f, 90f, 0f);     heldSize = 0.62f; fitByZ = true; twoHanded = true; return true;
                case "jackhammer":     resPath = "Models/Real3D/item_jackhammer";  heldEuler = new Vector3(8f, 90f, 0f);     heldSize = 0.46f; twoHanded = true; return true;
                case "hammer":         resPath = "Models/Real3D/item_hammer";      heldEuler = new Vector3(14f, 180f, -8f);  heldSize = 0.42f; return true;
                case "plan":           resPath = "Models/Real3D/item_blueprint";   heldEuler = new Vector3(24f, -20f, 45f);  heldSize = 0.36f; tint = new Color(0.75f, 0.88f, 1.0f); return true;
                case "wire_tool":      resPath = "Models/Real3D/item_wire_tool";   heldEuler = new Vector3(20f, 80f, -12f);  heldSize = 0.34f; return true;
                case "hose_tool":      resPath = "Models/Real3D/item_hose_tool";   heldEuler = new Vector3(12f, 90f, 0f);    heldSize = 0.34f; return true;
                case "codelock":       resPath = "Models/Real3D/item_codelock";    heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.24f; return true;

                // Bows & Explosives
                case "bow":            resPath = "Models/Real3D/item_bow";         heldEuler = new Vector3(0f, 90f, -12f);   heldSize = 0.72f; twoHanded = true; return true;
                case "c4raid":         resPath = "Models/Real3D/item_c4";          heldEuler = new Vector3(10f, 180f, 0f);   heldSize = 0.28f; return true;
                case "dynamite":       resPath = "Models/Real3D/item_rocket";      heldEuler = new Vector3(25f, 0f, -15f);   heldSize = 0.34f; tint = new Color(1.0f, 0.38f, 0.28f); return true;

                // Medical, Food & Crops
                case "bandage":        resPath = "Models/Real3D/item_bandage";     heldEuler = new Vector3(12f, 20f, 0f);    heldSize = 0.22f; return true;
                case "syringe":        resPath = "Models/Real3D/item_syringe";     heldEuler = new Vector3(32f, 0f, -24f);   heldSize = 0.26f; return true;
                case "canned_food":    resPath = "Models/Real3D/item_canned_food"; heldEuler = new Vector3(8f, 180f, 0f);    heldSize = 0.20f; return true;
                case "water_bottle":   resPath = "Models/Real3D/item_water_bottle";heldEuler = new Vector3(8f, 0f, -8f);     heldSize = 0.26f; return true;
                case "raw_meat":       resPath = "Models/Real3D/item_meat";        heldEuler = new Vector3(30f, 0f, 0f);     heldSize = 0.24f; tint = new Color(0.95f, 0.55f, 0.55f); return true;
                case "cooked_meat":    resPath = "Models/Real3D/item_meat";        heldEuler = new Vector3(30f, 0f, 0f);     heldSize = 0.24f; return true;
                case "corn":           resPath = "Models/Real3D/prop_corn";        heldEuler = new Vector3(16f, 0f, -10f);   heldSize = 0.30f; return true;
                case "pumpkin":        resPath = "Models/Real3D/prop_pumpkin";     heldEuler = new Vector3(0f, 0f, 0f);      heldSize = 0.28f; twoHanded = true; return true;
                case "millet":
                case "seed_corn":
                case "seed_millet":
                case "seed_pumpkin":
                case "gunpowder":      resPath = "Models/Real3D/item_seed_pouch";  heldEuler = new Vector3(10f, 180f, 0f);   heldSize = 0.24f; return true;

                // Keycards (color-coded!)
                case "card_green":     resPath = "Models/Real3D/item_keycard";     heldEuler = new Vector3(20f, 180f, 0f);   heldSize = 0.20f; tint = new Color(0.20f, 0.95f, 0.35f); return true;
                case "card_blue":      resPath = "Models/Real3D/item_keycard";     heldEuler = new Vector3(20f, 180f, 0f);   heldSize = 0.20f; tint = new Color(0.22f, 0.60f, 1.00f); return true;
                case "card_red":       resPath = "Models/Real3D/item_keycard";     heldEuler = new Vector3(20f, 180f, 0f);   heldSize = 0.20f; tint = new Color(1.00f, 0.22f, 0.20f); return true;

                // Resources, Fuel & Components
                case "wood":           resPath = "Models/Real3D/item_lumber";      heldEuler = new Vector3(12f, 25f, 0f);    heldSize = 0.32f; return true;
                case "lowgrade":
                case "diesel_fuel":    resPath = "Models/Real3D/item_fuel_can";    heldEuler = new Vector3(4f, 90f, 0f);     heldSize = 0.32f; return true;
                case "car_part_t1":
                case "car_part_t2":
                case "car_part_t3":    resPath = "Models/Real3D/item_engine_part"; heldEuler = new Vector3(10f, 20f, 0f);    heldSize = 0.28f; return true;
                case "tech_trash":     resPath = "Models/Real3D/item_circuit";     heldEuler = new Vector3(32f, 180f, 0f);   heldSize = 0.26f; return true;
                case "gears":
                case "scrap":          resPath = "Models/Real3D/item_gear";        heldEuler = new Vector3(20f, 15f, 0f);    heldSize = 0.24f; return true;
                case "spring":         resPath = "Models/Real3D/item_spring";      heldEuler = new Vector3(18f, 0f, -12f);   heldSize = 0.24f; return true;
                case "stone":          resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.22f; return true;
                case "metal_ore":
                case "metal":          resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.22f; tint = new Color(0.68f, 0.72f, 0.78f); return true;
                case "sulfur_ore":
                case "sulfur":         resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.22f; tint = new Color(0.96f, 0.88f, 0.28f); return true;
                case "hqm_ore":
                case "hqm":            resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.22f; tint = new Color(0.42f, 0.56f, 0.70f); return true;
                case "charcoal":       resPath = "Models/Real3D/item_rock_ore";    heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.22f; tint = new Color(0.22f, 0.22f, 0.24f); return true;
                case "cloth":
                case "leather":        resPath = "Models/Real3D/item_drop_sack";   heldEuler = new Vector3(10f, 15f, 0f);    heldSize = 0.28f; return true;

                // Deployables, Doors, Windows, Fences & Electrical held in hands before placement!
                case "windmill":       resPath = "Models/Real3D/elec_windmill";    heldEuler = new Vector3(0f, 30f, 0f);     heldSize = 0.36f; twoHanded = true; return true;
                case "solar_panel":    resPath = "Models/Real3D/elec_solar";       heldEuler = new Vector3(0f, 30f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "battery":        resPath = "Models/Real3D/elec_battery";     heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.30f; twoHanded = true; return true;
                case "ceiling_light":  resPath = "Models/Real3D/elec_lamp";        heldEuler = new Vector3(0f, 0f, 0f);      heldSize = 0.28f; return true;
                case "auto_turret":    resPath = "Models/Real3D/elec_turret";      heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.34f; twoHanded = true; return true;
                case "elec_switch":    resPath = "Models/Real3D/elec_switch";      heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.24f; return true;
                case "splitter":       resPath = "Models/Real3D/elec_splitter";    heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.28f; return true;
                case "wb1": case "wb2": case "wb3": case "eng_wb":
                                       resPath = "Models/Real3D/prop_workbench";   heldEuler = new Vector3(0f, 25f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "repair_bench":   resPath = "PolyHaven/Props/metal_tool_chest/metal_tool_chest"; heldEuler = new Vector3(0f, 25f, 0f); heldSize = 0.32f; twoHanded = true; return true;
                case "furnace":        resPath = "Models/Real3D/prop_furnace";     heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "campfire":       resPath = "Models/Real3D/prop_campfire";    heldEuler = new Vector3(0f, 0f, 0f);      heldSize = 0.30f; twoHanded = true; return true;
                case "tc":             resPath = "Models/Real3D/prop_cupboard";    heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.34f; twoHanded = true; return true;
                case "crate":          resPath = "Models/Real3D/prop_wood_crate";  heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.30f; twoHanded = true; return true;
                case "bag":            resPath = "Models/Real3D/prop_sleep_bag";   heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "planter_tarp":   resPath = "Models/Real3D/prop_planter";     heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "water_pump":     resPath = "Models/Real3D/prop_water_pump";  heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.32f; twoHanded = true; return true;
                case "water_purifier": resPath = "Models/Real3D/prop_purifier";    heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.34f; twoHanded = true; return true;
                case "sprinkler":      resPath = "Models/Real3D/prop_sprinkler";   heldEuler = new Vector3(0f, 20f, 0f);     heldSize = 0.28f; return true;
                case "door_wood":      resPath = "Models/Real3D/build_door_wood";  heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.34f; twoHanded = true; return true;
                case "door_metal":
                case "door_hqm":       resPath = "Models/Real3D/build_door_wood";  heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.34f; twoHanded = true; tint = new Color(0.45f, 0.52f, 0.60f); return true;
                case "door_garage":    resPath = "Models/Real3D/build_door_garage";heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.34f; twoHanded = true; return true;
                case "window_wood":    resPath = "Models/Real3D/build_window_wood";heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.32f; twoHanded = true; return true;
                case "window_metal":
                case "window_hqm":     resPath = "Models/Real3D/build_window_grill";heldEuler = new Vector3(0f, 180f, 0f);   heldSize = 0.32f; twoHanded = true; return true;
                case "ext_wall_wood":  resPath = "Models/Real3D/build_fence_wood"; heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.36f; twoHanded = true; return true;
                case "ext_wall_stone": resPath = "Models/Real3D/build_wall_brick"; heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.36f; twoHanded = true; return true;
                case "ext_gate_wood":  resPath = "Models/Real3D/build_gate_wood";  heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.36f; twoHanded = true; return true;
                case "ext_gate_stone": resPath = "Models/Real3D/build_gate_iron";  heldEuler = new Vector3(0f, 180f, 0f);    heldSize = 0.36f; twoHanded = true; return true;
            }

            if (id.StartsWith("ammo_rocket")) { resPath = "Models/Real3D/item_rocket"; heldEuler = new Vector3(70f, 0f, 0f); heldSize = 0.38f; return true; }
            if (id.StartsWith("ammo_"))       { resPath = "Models/Real3D/item_ammo_box"; heldEuler = new Vector3(8f, 20f, 0f); heldSize = 0.26f; tint = new Color(0.45f, 0.52f, 0.36f); return true; }
            if (id.Contains("helmet") || id.Contains("facemask")) { resPath = "Models/Real3D/armor_helmet"; heldSize = 0.28f; return true; }
            if (id.Contains("vest") || id.Contains("chest"))      { resPath = "Models/Real3D/armor_vest"; heldSize = 0.32f; twoHanded = true; return true; }
            if (id == "hazmat")                                   { resPath = "Models/Real3D/armor_gasmask"; heldSize = 0.28f; return true; }

            // Clean realistic fallback (leather duffel pouch — NEVER a primitive cylinder!)
            resPath = "Models/Real3D/item_drop_sack";
            heldSize = 0.28f;
            return true;
        }

        /// <summary>
        /// Computes exact local-space mesh bounds at World Origin (Quaternion.identity) BEFORE parenting to camera,
        /// so weapon scale and height are 100% deterministic regardless of camera yaw/pitch!
        /// </summary>
        private static Bounds ComputeExactLocalMeshBounds(GameObject root)
        {
            Bounds total = new Bounds(Vector3.zero, Vector3.zero);
            bool hasAny = false;
            Matrix4x4 rootInv = root.transform.worldToLocalMatrix;
            foreach (var mf in root.GetComponentsInChildren<MeshFilter>(true))
            {
                if (mf == null || mf.sharedMesh == null) continue;
                Bounds mb = mf.sharedMesh.bounds;
                Matrix4x4 m = rootInv * mf.transform.localToWorldMatrix;
                Vector3 c = mb.center;
                Vector3 e = mb.extents;
                for (int ix = -1; ix <= 1; ix += 2)
                for (int iy = -1; iy <= 1; iy += 2)
                for (int iz = -1; iz <= 1; iz += 2)
                {
                    Vector3 pt = m.MultiplyPoint3x4(new Vector3(c.x + e.x * ix, c.y + e.y * iy, c.z + e.z * iz));
                    if (!hasAny) { total = new Bounds(pt, Vector3.zero); hasAny = true; }
                    else total.Encapsulate(pt);
                }
            }
            if (!hasAny)
            {
                foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
                {
                    if (smr == null) continue;
                    Bounds lb = smr.localBounds;
                    Matrix4x4 m = rootInv * smr.transform.localToWorldMatrix;
                    Vector3 c = lb.center;
                    Vector3 e = lb.extents;
                    for (int ix = -1; ix <= 1; ix += 2)
                    for (int iy = -1; iy <= 1; iy += 2)
                    for (int iz = -1; iz <= 1; iz += 2)
                    {
                        Vector3 pt = m.MultiplyPoint3x4(new Vector3(c.x + e.x * ix, c.y + e.y * iy, c.z + e.z * iz));
                        if (!hasAny) { total = new Bounds(pt, Vector3.zero); hasAny = true; }
                        else total.Encapsulate(pt);
                    }
                }
            }
            return total;
        }

        private void BuildHeldVisual(string id)
        {
            // Special detailed multi-part 3D RPG-7 Launcher with real 3D rocket warhead in muzzle!
            if (id == "rocket_launcher")
            {
                var holder = new GameObject("RPG7_Rig");
                holder.transform.position = Vector3.zero;
                holder.transform.rotation = Quaternion.identity;

                Material steelMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.24f, 0.28f, 0.22f), 0.45f, 0.78f, 1f);
                Material woodMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.55f, 0.34f, 0.18f), 0.18f, 0f, 1f);
                Material darkMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.14f, 0.15f, 0.16f), 0.38f, 0.65f, 1f);

                // Main launch tube + flared rear exhaust cone
                var tube = GameObject.CreatePrimitive(PrimitiveType.Cylinder); Destroy(tube.GetComponent<Collider>());
                tube.transform.SetParent(holder.transform, false);
                tube.transform.localPosition = new Vector3(0f, 0.02f, 0.08f);
                tube.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                tube.transform.localScale = new Vector3(0.085f, 0.46f, 0.085f);
                tube.GetComponent<Renderer>().sharedMaterial = steelMat;

                var heatShield = GameObject.CreatePrimitive(PrimitiveType.Cylinder); Destroy(heatShield.GetComponent<Collider>());
                heatShield.transform.SetParent(holder.transform, false);
                heatShield.transform.localPosition = new Vector3(0f, 0.02f, 0.02f);
                heatShield.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                heatShield.transform.localScale = new Vector3(0.105f, 0.19f, 0.105f);
                heatShield.GetComponent<Renderer>().sharedMaterial = woodMat;

                var rearCone = GameObject.CreatePrimitive(PrimitiveType.Cylinder); Destroy(rearCone.GetComponent<Collider>());
                rearCone.transform.SetParent(holder.transform, false);
                rearCone.transform.localPosition = new Vector3(0f, 0.02f, -0.38f);
                rearCone.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                rearCone.transform.localScale = new Vector3(0.125f, 0.07f, 0.125f);
                rearCone.GetComponent<Renderer>().sharedMaterial = darkMat;

                // Dual pistol grips + iron sight + PGO optic housing
                for (int g = 0; g < 2; g++)
                {
                    var grip = GameObject.CreatePrimitive(PrimitiveType.Cube); Destroy(grip.GetComponent<Collider>());
                    grip.transform.SetParent(holder.transform, false);
                    grip.transform.localPosition = new Vector3(0f, -0.08f, g == 0 ? 0.06f : 0.28f);
                    grip.transform.localRotation = Quaternion.Euler(14f, 0f, 0f);
                    grip.transform.localScale = new Vector3(0.042f, 0.13f, 0.052f);
                    grip.GetComponent<Renderer>().sharedMaterial = darkMat;
                }
                var sight = GameObject.CreatePrimitive(PrimitiveType.Cube); Destroy(sight.GetComponent<Collider>());
                sight.transform.SetParent(holder.transform, false);
                sight.transform.localPosition = new Vector3(-0.055f, 0.09f, 0.24f);
                sight.transform.localScale = new Vector3(0.025f, 0.095f, 0.09f);
                sight.GetComponent<Renderer>().sharedMaterial = darkMat;

                // Real 3D warhead loaded in front muzzle!
                var rocketPrefab = Resources.Load<GameObject>("Models/Real3D/item_rocket");
                if (rocketPrefab != null)
                {
                    var warhead = Instantiate(rocketPrefab, holder.transform);
                    warhead.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                    warhead.transform.localPosition = new Vector3(0f, 0.02f, 0.62f);
                    foreach (var c in warhead.GetComponentsInChildren<Collider>(true)) Destroy(c);
                    Bounds wb = ComputeExactLocalMeshBounds(warhead);
                    float wMax = Mathf.Max(0.05f, Mathf.Max(wb.size.x, Mathf.Max(wb.size.y, wb.size.z)));
                    warhead.transform.localScale = Vector3.one * (0.34f / wMax);
                }

                AttachFirstPersonHands(holder.transform, true, new Vector3(0.01f, -0.09f, 0.05f), new Vector3(-0.01f, -0.09f, 0.27f));
                holder.transform.SetParent(_vmRoot, false);
                holder.transform.localPosition = Vector3.zero;
                holder.transform.localRotation = Quaternion.identity;
                holder.transform.localScale = Vector3.one;
                UltraPBRTexturesAndMeshes.ForceAllShadows(holder);
                return;
            }

            // Universal Real 3D .glb Held Rig for EVERY firearm, tool, consumable, deployable & item!
            if (ResolveItemModel(id, out string resPath, out Vector3 heldEuler, out float heldSize, out bool fitByZ, out bool twoHanded, out Color tint))
            {
                var prefab = Resources.Load<GameObject>(resPath);
                if (prefab != null)
                {
                    // CRITICAL FIX: Build & normalize at WORLD ORIGIN (Quaternion.identity) BEFORE parenting to _vmRoot!
                    // Previously parenting to rotated PlayerCamera first corrupted World-AABB bounds and shot weapons UPWARD!
                    var holder = new GameObject("HeldRig_" + id);
                    holder.transform.position = Vector3.zero;
                    holder.transform.rotation = Quaternion.identity;
                    holder.transform.localScale = Vector3.one;

                    var inst = Instantiate(prefab, holder.transform);
                    inst.transform.localPosition = Vector3.zero;
                    inst.transform.localRotation = Quaternion.Euler(heldEuler);
                    inst.transform.localScale = Vector3.one;
                    foreach (var c in inst.GetComponentsInChildren<Collider>(true)) Destroy(c);

                    Bounds b = ComputeExactLocalMeshBounds(holder);
                    if (b.size.sqrMagnitude > 0.00001f)
                    {
                        float rawDim = fitByZ
                            ? Mathf.Max(0.05f, b.size.z)
                            : Mathf.Max(0.05f, Mathf.Max(b.size.x, Mathf.Max(b.size.y, b.size.z)));
                        float scale = heldSize / rawDim;
                        inst.transform.localScale = Vector3.one * scale;

                        Vector3 scaledMin = b.min * scale;
                        Vector3 scaledMax = b.max * scale;
                        float cx = (scaledMin.x + scaledMax.x) * 0.5f;
                        bool isFirearm = WeaponGlbMap.ContainsKey(id);
                        float cyFrac = isFirearm ? 0.42f : ((id == "hatchet" || id == "pickaxe" || id == "hammer" || id == "torch") ? 0.34f : 0.45f);
                        float czFrac = isFirearm ? (twoHanded ? 0.34f : 0.22f) : 0.45f;
                        float cy = scaledMin.y + (scaledMax.y - scaledMin.y) * cyFrac;
                        float cz = scaledMin.z + (scaledMax.z - scaledMin.z) * czFrac;
                        inst.transform.localPosition = new Vector3(-cx, -cy, -cz);
                    }

                    if (tint != Color.white)
                    {
                        foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
                        {
                            if (r == null) continue;
                            var mat = new Material(r.sharedMaterial);
                            mat.color = tint;
                            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", tint);
                            r.sharedMaterial = mat;
                        }
                    }

                    // Add warm torch flame light on real 3D burning torch!
                    if (id == "torch")
                    {
                        var fl = new GameObject("TorchLight");
                        fl.transform.SetParent(holder.transform, false);
                        fl.transform.localPosition = new Vector3(0f, 0.32f, 0.08f);
                        var lt = fl.AddComponent<Light>();
                        lt.type = LightType.Point;
                        lt.color = new Color(1f, 0.58f, 0.18f);
                        lt.range = 18f;
                        lt.intensity = 4.6f;
                        lt.shadows = LightShadows.Soft;
                    }
                    else if (id == "c4raid")
                    {
                        var led = new GameObject("C4Led").AddComponent<Light>();
                        led.transform.SetParent(holder.transform, false);
                        led.transform.localPosition = new Vector3(0f, 0.08f, 0.05f);
                        led.color = Color.red; led.range = 2.5f; led.intensity = 2.5f;
                    }

                    Vector3 rightGrip = WeaponGlbMap.ContainsKey(id)
                        ? new Vector3(0.008f, -0.048f, -0.015f)
                        : new Vector3(0.015f, -0.025f, -0.010f);
                    Vector3 leftFore = WeaponGlbMap.ContainsKey(id)
                        ? new Vector3(-0.010f, -0.022f, heldSize * 0.34f)
                        : new Vector3(-0.065f, -0.045f, 0.06f);
                    AttachFirstPersonHands(holder.transform, twoHanded, rightGrip, leftFore);

                    // Parent cleanly AFTER exact local normalization!
                    holder.transform.SetParent(_vmRoot, false);
                    holder.transform.localPosition = Vector3.zero;
                    holder.transform.localRotation = Quaternion.identity;
                    holder.transform.localScale = Vector3.one;
                    UltraPBRTexturesAndMeshes.ForceAllShadows(holder);
                }
            }
        }

        private void Update()
        {
            if (Inventory == null || PlayerCamera == null) return;
            var slot = Inventory.ActiveSlot;
            var def = (slot != null && !slot.IsEmpty) ? RustItemDatabase.Get(slot.ItemId) : null;

            var mob = MobileTouchControls.Instance;
            bool useMob = MobileTouchControls.IsMobileActive && mob != null;
            bool blocked = FpsController != null && (FpsController.ControlsLocked || FpsController.IsInVehicle);
            bool prevAim = _isAiming;
            _activeIsScoped = def != null && def.IsScoped;
            bool aimPressed = useMob ? mob.AimToggled : Input.GetMouseButton(1);
            _isAiming = !blocked && def != null && def.MagazineSize > 0 && aimPressed;
            if (_isAiming && !prevAim && _activeIsScoped) RealisticAudioManager.Instance?.Play2D("zoom", 0.65f);
            float targetFov = _isAiming ? (_activeIsScoped ? 16f : Mathf.Min(50f, BaseFov * 0.68f)) : BaseFov;
            PlayerCamera.fieldOfView = Mathf.Lerp(PlayerCamera.fieldOfView, targetFov, Time.deltaTime * 14f);

            SyncViewmodel(slot, def);
            UpdateHarvestMarkers(def);
            UpdateEmoteAnimation();
            UpdateMedicalAnimation();
            if (_fireCooldown > 0f) _fireCooldown -= Time.deltaTime;
            if (blocked || IsUsingMedical) return;

            if (_reloading)
            {
                _reloadTimer -= Time.deltaTime;
                if (_reloadTimer <= 0f) FinishReload();
                return;
            }

            if (slot == null || slot.IsEmpty || def == null) return;

            // Ignore LMB for items handled by InteractiveBuildingController
            if (def.Id == "plan" || def.Id == "hammer" || def.Id == "wire_tool" || def.Id == "hose_tool" || def.Id == "codelock"
                || !string.IsNullOrEmpty(def.PlaceKind) || def.Category == ItemCategory.Door || def.Category == ItemCategory.WindowItem)
                return;

            if (Input.GetKeyDown(KeyCode.R) || (useMob && mob.ReloadDown)) TryStartReload();
            if (Input.GetKeyDown(KeyCode.Y) || (useMob && mob.AmmoCycleDown)) CycleAmmoVariant(slot, def);

            bool primaryDown = useMob ? mob.FireDown : Input.GetMouseButtonDown(0);
            bool primaryHeld = useMob ? (mob.FireHeld || mob.FireDown) : Input.GetMouseButton(0);

            // Quick-consume Medical (animated Rust Bandage / Syringe!) & Food items held in hotbar on LMB / Mobile Fire
            if ((def.Category == ItemCategory.Medical || def.Id == "corn" || def.Id == "millet" || def.Id == "pumpkin") && primaryDown)
            {
                if (def.Id == "bandage" || def.Id == "syringe")
                {
                    StartMedicalAnimation(def.Id);
                    return;
                }
                if (Inventory.TryConsumeItem(Inventory.Hotbar, Inventory.ActiveHotbarIndex, Vitals))
                    Hud?.ShowToast($"Использовано: {def.DisplayName}");
                return;
            }

            bool trigger = def.IsAuto ? primaryHeld : primaryDown;
            if (trigger && _fireCooldown <= 0f) UseActiveItem(slot, def);
        }

        private void CycleAmmoVariant(ItemSlot slot, ItemDef def)
        {
            if (string.IsNullOrEmpty(def.AmmoType)) return;
            string[] suffixes = def.IsRocketLauncher
                ? new[] { "", "_hv", "_inc" }
                : new[] { "", "_hv", "_inc", "_exp" };

            int cur = 0;
            for (int i = 0; i < suffixes.Length; i++)
                if (slot.LoadedAmmoId == def.AmmoType + suffixes[i]) { cur = i; break; }

            for (int step = 1; step <= suffixes.Length; step++)
            {
                string cand = def.AmmoType + suffixes[(cur + step) % suffixes.Length];
                if (Inventory.CountItem(cand) > 0)
                {
                    // Return currently loaded rounds back to inventory and load new variant
                    if (slot.LoadedAmmo > 0 && !string.IsNullOrEmpty(slot.LoadedAmmoId))
                    {
                        Inventory.AddItem(slot.LoadedAmmoId, slot.LoadedAmmo);
                        slot.LoadedAmmo = 0;
                    }
                    slot.LoadedAmmoId = cand;
                    Hud?.ShowToast($"Тип боеприпасов: {RustItemDatabase.Get(cand)?.DisplayName}");
                    TryStartReload();
                    return;
                }
            }
            Hud?.ShowToast("Нет других типов патронов этого калибра в инвентаре!");
        }

        private void TryStartReload()
        {
            var slot = Inventory.ActiveSlot;
            if (slot == null || slot.IsEmpty) return;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null || def.MagazineSize <= 0 || def.Id == "bow") return;
            if (slot.LoadedAmmo >= def.MagazineSize) return;
            string ammoId = string.IsNullOrEmpty(slot.LoadedAmmoId) ? def.AmmoType : slot.LoadedAmmoId;
            if (Inventory.CountItem(ammoId) <= 0)
            {
                Hud?.ShowToast($"Нет патронов ({RustItemDatabase.Get(ammoId)?.DisplayName ?? ammoId})!");
                return;
            }

            _reloading = true;
            _reloadTimer = def.ReloadTime;
            RealisticAudioManager.Instance?.Play2D("clipout", 0.65f);
        }

        private void FinishReload()
        {
            _reloading = false;
            var slot = Inventory.ActiveSlot;
            if (slot == null || slot.IsEmpty) return;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null) return;
            string ammoId = string.IsNullOrEmpty(slot.LoadedAmmoId) ? def.AmmoType : slot.LoadedAmmoId;
            int need = def.MagazineSize - slot.LoadedAmmo;
            int avail = Inventory.CountItem(ammoId);
            int load = Mathf.Min(need, avail);
            if (load > 0 && Inventory.ConsumeItem(ammoId, load))
            {
                slot.LoadedAmmo += load;
                slot.LoadedAmmoId = ammoId;
                RealisticAudioManager.Instance?.Play2D(def.Id == "shotgun" ? "nova_pump" : "boltpull", 0.72f);
            }
        }

        private void UseActiveItem(ItemSlot slot, ItemDef def)
        {
            if (def.MaxDurability > 0 && slot.Durability <= 0f)
            {
                Hud?.ShowToast($"{def.DisplayName} сломан! Почините на Ремонтном верстаке!");
                return;
            }

            // 1. Throwable Raiding Explosives (C4 & Dynamite)
            if (def.IsThrowableExplosive)
            {
                _fireCooldown = 0.8f;
                if (Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit exHit, 12f))
                {
                    if (Inventory.ConsumeItem(def.Id, 1))
                    {
                        RealisticAudioManager.Instance?.Play3D("c4_plant", exHit.point, 0.9f, 55f);
                        StartCoroutine(DetonateVisualCharge(exHit.point, exHit.normal, def.FuseTime, def.RaidDamage, def.SplashRadius, def.Id == "c4raid"));
                        Hud?.ShowToast($"Заряд {def.DisplayName} установлен! Взрыв через {def.FuseTime:0.0}с!");
                    }
                }
                return;
            }

            // 2. Chainsaw fuel check
            if (def.IsChainsaw && Random.value < 0.25f)
            {
                if (!Inventory.ConsumeItem("lowgrade", 1))
                {
                    Hud?.ShowToast("Для бензопилы нужно топливо (ТНК)!");
                    return;
                }
            }

            // 3. Firearm Magazine Consumption
            if (def.MagazineSize > 0 && def.Id != "bow")
            {
                if (slot.LoadedAmmo <= 0) { TryStartReload(); return; }
                slot.LoadedAmmo--;
                Inventory.WearDurability(slot, def.IsRocketLauncher ? 3f : 1f);
            }

            _fireCooldown = def.FireRate;
            _vmKick = def.IsMelee ? 0.35f : 1.0f;
            if (def.IsMelee && !def.IsChainsaw && !def.IsJackhammer) _meleeSwingTimer = 0.38f;

            // 4. Realistic Gunshot / Tool SFX
            if (def.IsRocketLauncher)
            {
                RealisticAudioManager.Instance?.Play2D("awp", 0.95f, 0.65f, 0.75f);
            }
            else if (!def.IsMelee)
            {
                RealisticAudioManager.Instance?.PlayGunshot(def.Id, PlayerCamera.transform.position, true);
                if (FpsController != null && WorldConfigAndMonuments.IsInSafeZone(FpsController.transform.position))
                    WorldGameplayDirector.Instance?.TriggerOutpostHostility(60f);
            }
            else if (def.IsChainsaw) RealisticAudioManager.Instance?.Play2D("chainsaw", 0.52f);
            else if (def.IsJackhammer) RealisticAudioManager.Instance?.Play2D("jackhammer", 0.52f);

            var ammoDef = RustItemDatabase.Get(slot.LoadedAmmoId);
            float dmgMult = ammoDef != null ? ammoDef.DamageMult : 1f;
            float range = def.Range * (ammoDef != null ? ammoDef.RangeMult : 1f);

            // 5. Rocket Launcher Direct Explosive Splash
            if (def.IsRocketLauncher)
            {
                if (Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit rHit, range))
                {
                    float rDmg = ammoDef != null && ammoDef.RaidDamage > 0 ? ammoDef.RaidDamage : 520f;
                    float rRad = ammoDef != null && ammoDef.SplashRadius > 0 ? ammoDef.SplashRadius : 5.8f;
                    StartCoroutine(DetonateRocketImpact(rHit.point, Vector3.Distance(PlayerCamera.transform.position, rHit.point) / 68f, rDmg, rRad));
                }
                return;
            }

            int pellets = Mathf.Max(1, def.Pellets);
            for (int p = 0; p < pellets; p++)
            {
                float spr = _isAiming ? def.Spread * 0.35f : def.Spread;
                Vector3 dir = PlayerCamera.transform.forward + Random.insideUnitSphere * spr;
                if (!Physics.Raycast(PlayerCamera.transform.position, dir.normalized, out RaycastHit hit, range)) continue;

                // A. Barrel Smashing (with live Rust top-center HP bar!)
                var lc = hit.collider.GetComponentInParent<LootContainer>();
                if (lc != null && (lc.Tier == LootTier.BarrelScrap || lc.Tier == LootTier.BarrelFuel) && p == 0)
                {
                    bool broke = lc.DamageBarrel(Mathf.Max(18f, def.Damage), Inventory);
                    Hud?.ShowTargetHealth(lc.DisplayName, Mathf.Max(0f, lc.BarrelHp), lc.BarrelMaxHp, broke ? "Разбита!" : "Бочка с лутом");
                    if (broke)
                        Hud?.ShowToast("Бочка разбита! Лут собран в инвентарь!");
                    continue;
                }

                // B. Crashed Patrol Helicopter Wreck -> Jackhammer mines HQM!
                var wreck = hit.collider.GetComponentInParent<HelicopterCrashWreck>();
                if (wreck != null && def.IsMelee && p == 0)
                {
                    wreck.MineWreck(Inventory, def);
                    Hud?.ShowTargetHealth("Обломки вертолёта (МВК)", Mathf.Max(0f, wreck.WreckHp), 600f, "Добыча МВК");
                    Inventory.WearDurability(slot, 2f);
                    continue;
                }

                // C. Live Patrol Helicopter
                if (hit.collider.transform.root.name == "PatrolHelicopter")
                {
                    WorldGameplayDirector.Instance?.DamagePatrolHeli(def.Damage * dmgMult);
                    continue;
                }

                // D. Wildlife (Boar / Bear live damage + Carcass harvesting!)
                var wild = hit.collider.GetComponentInParent<WildlifeAI>();
                if (wild != null)
                {
                    if (wild.IsCorpse && def.IsMelee && p == 0)
                    {
                        wild.HarvestCarcass(Inventory, Mathf.Max(20f, def.Damage));
                        Inventory.WearDurability(slot, 1.5f);
                    }
                    else if (!wild.IsCorpse)
                    {
                        wild.TakeDamage(def.Damage * dmgMult);
                        RealisticAudioManager.Instance?.Play2D("hit", 0.7f);
                    }
                    continue;
                }

                // E. Resource Harvesting (Trees with X-Weakspot & Ore Rocks with Spark Weakspot — 3.5x Rust Yields!)
                if (def.IsMelee && p == 0)
                {
                    Transform treeRoot = FindNamedParent(hit.collider.transform, "PineTree_") ?? FindNamedParent(hit.collider.transform, "CoastalTree_");
                    if (treeRoot != null)
                    {
                        int tid = treeRoot.GetInstanceID();
                        if (!_treeHp.ContainsKey(tid)) _treeHp[tid] = 8;
                        bool weakspot = _treeXMarker != null && _treeXMarker.activeSelf && Vector3.Distance(hit.point, _treeXMarker.transform.position) < 0.72f;
                        int wood = Mathf.RoundToInt(Mathf.Max(36f, def.GatherWood * (weakspot ? 5.0f : 3.2f)));
                        Inventory.AddItem("wood", wood);
                        Inventory.WearDurability(slot, def.IsChainsaw ? 1f : 2f);
                        if (weakspot)
                        {
                            _treeCrossAngles[tid] = (_treeCrossAngles.ContainsKey(tid) ? _treeCrossAngles[tid] : 0f) + 0.95f;
                            RealisticAudioManager.Instance?.Play2D("hit", 0.72f, 1.15f, 1.30f);
                            Hud?.ShowToast($"КРЕСТИК! +{wood} Дерева!", 1.2f);
                        }
                        if (!def.IsChainsaw) RealisticAudioManager.Instance?.Play3D("chop_wood", hit.point, 0.85f, 45f);
                        _treeHp[tid]--;
                        Hud?.ShowTargetHealth("Дерево", Mathf.Max(0, _treeHp[tid]), 8f, weakspot ? "КРЕСТИК! x2 добыча" : "Рубка дерева");
                        if (_treeHp[tid] <= 0)
                        {
                            RealisticAudioManager.Instance?.Play3D("tree_fall", treeRoot.position, 0.9f, 75f);
                            Destroy(treeRoot.gameObject);
                        }
                        continue;
                    }

                    if (hit.collider.name.StartsWith("ResourceRock_") || hit.collider.name.Contains("boulder"))
                    {
                        int rid = hit.collider.GetInstanceID();
                        if (!_rockHp.ContainsKey(rid)) _rockHp[rid] = 7;
                        bool sparkHit = _rockSparkMarker != null && _rockSparkMarker.activeSelf && Vector3.Distance(hit.point, _rockSparkMarker.transform.position) < 0.85f;
                        int st = Mathf.RoundToInt(Mathf.Max(34f, def.GatherStone * (sparkHit ? 5.2f : 3.2f)));
                        Inventory.AddItem("stone", st);
                        Inventory.AddItem("metal_ore", Mathf.RoundToInt(st * 0.45f));
                        Inventory.AddItem("sulfur_ore", Mathf.RoundToInt(st * 0.36f));
                        if (sparkHit)
                        {
                            Inventory.AddItem("hqm_ore", 3);
                            _rockSparkOffsets[rid] = (Random.onUnitSphere + Vector3.up * 0.5f).normalized;
                            RealisticAudioManager.Instance?.Play2D("headshot", 0.65f, 1.25f, 1.45f);
                            Hud?.ShowToast($"ИСКРА! +{st} Камня + Руда + МВК!", 1.2f);
                        }
                        Inventory.WearDurability(slot, def.IsJackhammer ? 1f : 2.5f);
                        if (!def.IsJackhammer) RealisticAudioManager.Instance?.Play3D("mine_rock", hit.point, 0.85f, 45f);
                        _rockHp[rid]--;
                        Hud?.ShowTargetHealth("Рудный камень", Mathf.Max(0, _rockHp[rid]), 7f, sparkHit ? "ИСКРА! +МВК" : "Добыча камня и руды");
                        if (_rockHp[rid] <= 0 && hit.collider.name.StartsWith("ResourceRock_"))
                            Destroy(hit.collider.gameObject);
                        continue;
                    }
                }

                // F. Hostile Scientists & Outpost Guards
                var sci = hit.collider.GetComponentInParent<ScientistAI>();
                if (sci != null)
                {
                    bool head = hit.point.y > sci.transform.position.y + 1.48f;
                    sci.TakeDamage(def.Damage * dmgMult * (head ? 1.85f : 1f), head);
                    string sLabel = sci.IsPeacefulGuard ? "Охранник Аванпоста" : (sci.IsHeavy ? "Тяжёлый Учёный" : "Учёный");
                    Hud?.ShowTargetHealth(sLabel, Mathf.Max(0f, sci.Health), sci.MaxHealth, head ? "В ГОЛОВУ!" : "");
                    RealisticAudioManager.Instance?.Play2D(head ? "headshot" : "hit", 0.82f);
                    continue;
                }

                // G. Building Pieces (Explosive Ammo OR Soft-Side / Hard-Side Wall Picking with Rust HP Bar!)
                var bp = hit.collider.GetComponentInParent<BuildingPiece>();
                if (bp != null && p == 0)
                {
                    float wallDmg = 0f;
                    bool soft = bp.IsHittingSoftSide(PlayerCamera.transform.position);
                    if (ammoDef != null && ammoDef.RaidDamage > 0f)
                    {
                        wallDmg = ammoDef.RaidDamage;
                        if (ammoDef.AmmoMod == AmmoModType.Explosive)
                            RealisticAudioManager.Instance?.Play3D("explode", hit.point, 0.55f, 80f, 1.3f, 1.5f);
                    }
                    else if (def.IsMelee)
                    {
                        bool isWood = bp.Tier == BuildTier.Wood || bp.Kind == "ext_wall_wood" || bp.Kind == "ext_gate_wood";
                        bool isStone = bp.Tier == BuildTier.Stone || bp.Kind == "ext_wall_stone" || bp.Kind == "ext_gate_stone";
                        float pick = Mathf.Max(7f, def.SoftSidePickDamage);
                        if (bp.Tier == BuildTier.Twig) wallDmg = pick * 2.2f;
                        else if (soft)
                        {
                            if (isWood) wallDmg = pick * ((def.Id == "hatchet" || def.IsChainsaw) ? 1.55f : 1f);
                            else if (isStone) wallDmg = pick * ((def.Id == "pickaxe" || def.IsJackhammer) ? 1.35f : 0.72f);
                            else wallDmg = Mathf.Max(4f, pick * 0.40f);
                        }
                        else wallDmg = isWood ? 3f : (isStone ? 2f : 1f);
                        Inventory.WearDurability(slot, (def.IsJackhammer || def.IsChainsaw) ? 2f : 4f);
                        RealisticAudioManager.Instance?.Play3D(isWood ? "chop_wood" : "mine_rock", hit.point, 0.75f, 35f);
                    }
                    if (wallDmg > 0f)
                    {
                        float nextHp = Mathf.Max(0f, bp.Hp - wallDmg);
                        Hud?.ShowTargetHealth($"{bp.Kind} ({bp.Tier})", nextHp, bp.MaxHp, soft ? "Мягкая сторона (выдалбливание)" : "Твёрдая сторона");
                        bp.ApplyDamage(wallDmg);
                    }
                }
            }
        }

        private Transform FindNamedParent(Transform t, string prefix)
        {
            while (t != null)
            {
                if (t.name.StartsWith(prefix)) return t;
                t = t.parent;
            }
            return null;
        }

        private System.Collections.IEnumerator DetonateRocketImpact(Vector3 pos, float delay, float raidDmg, float splash)
        {
            yield return new WaitForSeconds(Mathf.Clamp(delay, 0.08f, 2.5f));
            RealisticAudioManager.Instance?.Play3D("explode", pos, 1.0f, 320f);
            BuildingSystem.Instance?.ExplodeSplash(pos, raidDmg, splash);
            DamageNearbyAi(pos, splash * 1.4f, raidDmg * 0.55f);
        }

        private System.Collections.IEnumerator DetonateVisualCharge(Vector3 pos, Vector3 normal, float fuse, float raidDmg, float splash, bool isC4)
        {
            string res = isC4 ? "Models/Real3D/item_c4" : "Models/Real3D/item_rocket";
            GameObject obj = Real3DModelSpawner.SpawnNormalized(res, isC4 ? "PlantedC4_3D" : "PlantedDynamite_3D", null, pos + normal * 0.08f, Quaternion.LookRotation(normal), 0.36f, FitAxis.MaxDim, 0f, false);
            if (obj == null)
            {
                obj = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(obj.GetComponent<Collider>());
                obj.transform.position = pos + normal * 0.08f;
                obj.transform.localScale = new Vector3(0.28f, 0.20f, 0.12f);
            }

            var led = new GameObject("ChargeLight").AddComponent<Light>();
            led.transform.SetParent(obj.transform, false);
            led.transform.localPosition = new Vector3(0f, 0.16f, 0.08f);
            led.color = Color.red; led.range = 6f; led.intensity = 4.5f;

            float elapsed = 0f;
            while (elapsed < fuse)
            {
                RealisticAudioManager.Instance?.Play3D("c4_beep", pos, 0.78f, 65f);
                led.enabled = !led.enabled;
                float step = Mathf.Lerp(0.55f, 0.12f, elapsed / fuse);
                yield return new WaitForSeconds(step);
                elapsed += step;
            }
            Destroy(obj);
            RealisticAudioManager.Instance?.Play3D("explode", pos, 1.0f, 320f);
            BuildingSystem.Instance?.ExplodeSplash(pos, raidDmg, splash);
            DamageNearbyAi(pos, splash * 1.3f, raidDmg * 0.5f);
        }

        private void DamageNearbyAi(Vector3 center, float radius, float dmg)
        {
            foreach (var s in FindObjectsByType<ScientistAI>(FindObjectsSortMode.None))
                if (s.IsAlive && Vector3.Distance(center, s.transform.position) <= radius) s.TakeDamage(dmg, false);
            foreach (var w in FindObjectsByType<WildlifeAI>(FindObjectsSortMode.None))
                if (!w.IsCorpse && Vector3.Distance(center, w.transform.position) <= radius) w.TakeDamage(dmg);
        }
    }
}
