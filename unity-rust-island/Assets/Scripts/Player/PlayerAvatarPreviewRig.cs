using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Player
{
    /// <summary>
    /// Live 3D Player Character & Fitted Armor Studio (renders to a 512x640 RenderTexture)
    /// displayed both on the Main Menu and inside the [Tab] Inventory screen.
    /// Uses real 19K-tri PBR Soldier/Survivor GLB + dynamically fitted 3D Armor (Vest, Gas Mask/Helmet, Hazmat tint).
    /// </summary>
    public class PlayerAvatarPreviewRig : MonoBehaviour
    {
        public static PlayerAvatarPreviewRig Instance { get; private set; }
        public RenderTexture PreviewTexture { get; private set; }

        private Transform _avatarPivot;
        private GameObject _vestObj;
        private GameObject _maskObj;
        private GameObject _helmetCap;
        private Renderer[] _bodyRenderers;
        private Color[] _origColors;
        private Camera _studioCam;
        private InventoryAndDurability _inv;

        private void Awake()
        {
            Instance = this;
        }

        private void Start()
        {
            _inv = FindFirstObjectByType<InventoryAndDurability>();
            BuildStudio();
        }

        private void BuildStudio()
        {
            PreviewTexture = new RenderTexture(512, 640, 24, RenderTextureFormat.ARGB32);
            PreviewTexture.antiAliasing = 4;

            var studioRoot = new GameObject("PlayerAvatarStudio_Isolated");
            studioRoot.transform.position = new Vector3(0f, -650f, 0f);

            // Studio Backdrop Pedestal
            var ped = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(ped.GetComponent<Collider>());
            ped.transform.SetParent(studioRoot.transform, false);
            ped.transform.localPosition = new Vector3(0f, -0.06f, 0f);
            ped.transform.localScale = new Vector3(1.1f, 0.06f, 1.1f);
            var pedMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            pedMat.color = new Color(0.16f, 0.19f, 0.22f);
            ped.GetComponent<Renderer>().sharedMaterial = pedMat;

            _avatarPivot = new GameObject("AvatarPivot").transform;
            _avatarPivot.SetParent(studioRoot.transform, false);

            // Real 19K-tri Tactical Survivor Player Character GLB facing directly toward the camera!
            var playerModel = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/char_player", "SurvivorCharacter_3D", _avatarPivot,
                studioRoot.transform.position, Quaternion.identity,
                1.82f, FitAxis.HeightY, 0f, false
            );
            _bodyRenderers = playerModel.GetComponentsInChildren<Renderer>(true);
            _origColors = new Color[_bodyRenderers.Length];
            for (int i = 0; i < _bodyRenderers.Length; i++)
                _origColors[i] = _bodyRenderers[i].sharedMaterial != null ? _bodyRenderers[i].sharedMaterial.color : Color.white;

            // Real 19K-tri Fitted 3D Tactical Vest Attachment (toggled live when equipping Chest armor!)
            _vestObj = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/armor_vest", "Equipped_TacticalVest", _avatarPivot,
                studioRoot.transform.position + new Vector3(0f, 1.00f, 0.01f),
                Quaternion.identity, 0.56f, FitAxis.HeightY, 0f, false
            );
            _vestObj.SetActive(false);

            // Real 19K-tri Fitted 3D Gas Mask / Tactical Headgear Attachment (toggled live when equipping Head/Suit armor!)
            _maskObj = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/armor_gasmask", "Equipped_GasMask", _avatarPivot,
                studioRoot.transform.position + new Vector3(0f, 1.54f, 0.05f),
                Quaternion.identity, 0.28f, FitAxis.HeightY, 0f, false
            );
            _maskObj.SetActive(false);

            // Studio Key & Rim Lighting
            var keyLt = new GameObject("StudioKeyLight").AddComponent<Light>();
            keyLt.transform.SetParent(studioRoot.transform, false);
            keyLt.transform.localPosition = new Vector3(1.8f, 2.5f, 2.2f);
            keyLt.type = LightType.Point;
            keyLt.color = new Color(1f, 0.96f, 0.90f);
            keyLt.range = 12f; keyLt.intensity = 9.5f;

            var rimLt = new GameObject("StudioRimLight").AddComponent<Light>();
            rimLt.transform.SetParent(studioRoot.transform, false);
            rimLt.transform.localPosition = new Vector3(-2.0f, 2.0f, -1.8f);
            rimLt.type = LightType.Point;
            rimLt.color = new Color(0.55f, 0.78f, 1f);
            rimLt.range = 12f; rimLt.intensity = 6.5f;

            // Dedicated Studio Camera rendering directly into PreviewTexture
            var camGo = new GameObject("StudioAvatarCamera");
            camGo.transform.SetParent(studioRoot.transform, false);
            camGo.transform.localPosition = new Vector3(0f, 1.02f, 2.55f);
            camGo.transform.LookAt(studioRoot.transform.position + new Vector3(0f, 0.96f, 0f));
            _studioCam = camGo.AddComponent<Camera>();
            _studioCam.clearFlags = CameraClearFlags.SolidColor;
            _studioCam.backgroundColor = new Color(0.08f, 0.11f, 0.14f, 1f);
            _studioCam.fieldOfView = 36f;
            _studioCam.nearClipPlane = 0.1f;
            _studioCam.farClipPlane = 12f;
            _studioCam.targetTexture = PreviewTexture;
            _studioCam.enabled = true; // Active while Main Menu or Inventory is open
        }

        private float _lastRequestedTime = -10f;

        private void LateUpdate()
        {
            if (_studioCam == null || _avatarPivot == null) return;
            bool visible = (Time.unscaledTime - _lastRequestedTime) < 0.35f;
            _studioCam.enabled = visible;
            if (visible)
            {
                _avatarPivot.Rotate(0f, 16f * Time.unscaledDeltaTime, 0f, Space.Self);
                SyncEquippedArmorVisuals();
            }
        }

        public void RenderFrame(float spinYawDelta = 0f)
        {
            _lastRequestedTime = Time.unscaledTime;
            if (_studioCam != null && !_studioCam.enabled)
            {
                SyncEquippedArmorVisuals();
                _studioCam.enabled = true;
            }
        }

        private void SyncEquippedArmorVisuals()
        {
            if (_inv == null) _inv = FindFirstObjectByType<InventoryAndDurability>();
            if (_inv == null) return;

            bool hasChest = _inv.Armor.TryGetValue(ArmorSlotType.Chest, out var ch) && ch != null && !ch.IsEmpty;
            bool hasHead  = _inv.Armor.TryGetValue(ArmorSlotType.Head, out var hd) && hd != null && !hd.IsEmpty;
            bool hasSuit  = _inv.Armor.TryGetValue(ArmorSlotType.Suit, out var st) && st != null && !st.IsEmpty;

            if (_vestObj != null) _vestObj.SetActive(hasChest);
            if (_maskObj != null) _maskObj.SetActive(hasHead || hasSuit);

            // Tint character uniform subtly for Hazmat Suit vs Tactical Military Gear
            if (_bodyRenderers != null)
            {
                Color mult = hasSuit ? new Color(0.85f, 0.92f, 1.0f) : Color.white;
                for (int i = 0; i < _bodyRenderers.Length; i++)
                {
                    if (_bodyRenderers[i] != null && _bodyRenderers[i].material != null)
                        _bodyRenderers[i].material.color = _origColors[i] * mult;
                }
            }
        }
    }
}
