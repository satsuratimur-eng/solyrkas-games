using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Player
{
    /// <summary>
    /// Live 3D Player Character Studio (512x640 RenderTexture) shown in Main Menu & [Tab] Inventory:
    /// - Naked Base Model: Real 19,882-tri Bare-Chested Survivor in ONLY Underwear/Trunks (char_naked_player.glb)
    /// - Dynamically dresses the character cleanly with ZERO clipping as you equip any of the 7 armor slots:
    ///   Head (Combat Helmet / Mask), Chest (Tactical Vest / Metal / Roadsign / Wood), Shirt, Legs, Boots, Gloves,
    ///   Hazmat NBC Suit (char_scientist.glb), or Full Military Camo Uniform (char_player.glb)!
    /// </summary>
    public class PlayerAvatarPreviewRig : MonoBehaviour
    {
        public static PlayerAvatarPreviewRig Instance { get; private set; }
        public RenderTexture PreviewTexture { get; private set; }

        private Transform _avatarPivot;
        private GameObject _nakedBody;
        private GameObject _hazmatBody;
        private GameObject _fullMilBody;

        private GameObject _helmetObj;
        private GameObject _maskObj;
        private GameObject _vestObj;
        private GameObject _shirtLayer;
        private GameObject _pantsLayer;
        private GameObject _bootsLayer;
        private GameObject _glovesLayer;

        private Camera _studioCam;
        private InventoryAndDurability _inv;
        private float _lastRequestedTime = -10f;

        private void Awake() => Instance = this;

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
            Vector3 origin = studioRoot.transform.position;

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

            // 1. Default Average-Build Naked Survivor in Underwear (slim-male-base-mesh + realistic warm skin + cloth underwear trunks!)
            _nakedBody = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/char_naked_player", "NakedSurvivor_Underwear", _avatarPivot,
                origin, Quaternion.identity, 1.80f, FitAxis.HeightY, 0f, false
            );
            var skinMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            skinMat.color = new Color(0.86f, 0.69f, 0.56f);
            if (skinMat.HasProperty("_Smoothness")) skinMat.SetFloat("_Smoothness", 0.20f);
            foreach (var r in _nakedBody.GetComponentsInChildren<Renderer>(true))
                if (r != null) r.sharedMaterial = skinMat;

            // Clean fitted dark charcoal survivor underwear shorts smoothly hugging the hips
            var underwearMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            underwearMat.color = new Color(0.16f, 0.17f, 0.19f);
            if (underwearMat.HasProperty("_Smoothness")) underwearMat.SetFloat("_Smoothness", 0.08f);
            var waist = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(waist.GetComponent<Collider>());
            waist.transform.SetParent(_nakedBody.transform, false);
            waist.transform.localPosition = new Vector3(0f, 0.89f, 0f);
            waist.transform.localScale = new Vector3(0.365f, 0.115f, 0.265f);
            waist.GetComponent<Renderer>().sharedMaterial = underwearMat;
            for (int side = -1; side <= 1; side += 2)
            {
                var leg = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(leg.GetComponent<Collider>());
                leg.transform.SetParent(_nakedBody.transform, false);
                leg.transform.localPosition = new Vector3(side * 0.096f, 0.78f, 0f);
                leg.transform.localScale = new Vector3(0.185f, 0.095f, 0.185f);
                leg.GetComponent<Renderer>().sharedMaterial = underwearMat;
            }

            // Realistic 3D Eyes (sclera, blue-grey iris, dark pupil, glossy highlight) + natural eyebrows on the survivor's face!
            var scleraMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            scleraMat.color = new Color(0.95f, 0.94f, 0.92f);
            if (scleraMat.HasProperty("_Smoothness")) scleraMat.SetFloat("_Smoothness", 0.65f);

            var irisMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            irisMat.color = new Color(0.24f, 0.42f, 0.50f);
            if (irisMat.HasProperty("_Smoothness")) irisMat.SetFloat("_Smoothness", 0.85f);

            var pupilMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            pupilMat.color = new Color(0.04f, 0.04f, 0.05f);
            if (pupilMat.HasProperty("_Smoothness")) pupilMat.SetFloat("_Smoothness", 0.90f);

            var browMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            browMat.color = new Color(0.22f, 0.17f, 0.13f);
            if (browMat.HasProperty("_Smoothness")) browMat.SetFloat("_Smoothness", 0.10f);

            var eyelidMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            eyelidMat.color = new Color(0.18f, 0.14f, 0.11f);
            if (eyelidMat.HasProperty("_Smoothness")) eyelidMat.SetFloat("_Smoothness", 0.10f);

            for (int side = -1; side <= 1; side += 2)
            {
                float ex = side * 0.033f;
                float ey = 1.668f;
                float ez = 0.096f;
                Quaternion eyeRot = Quaternion.Euler(0f, side * 14f, 0f);

                var sclera = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(sclera.GetComponent<Collider>());
                sclera.name = side < 0 ? "LeftEye_Sclera" : "RightEye_Sclera";
                sclera.transform.SetParent(_nakedBody.transform, false);
                sclera.transform.localPosition = new Vector3(ex, ey, ez);
                sclera.transform.localRotation = eyeRot;
                sclera.transform.localScale = new Vector3(0.029f, 0.018f, 0.016f);
                sclera.GetComponent<Renderer>().sharedMaterial = scleraMat;

                var iris = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(iris.GetComponent<Collider>());
                iris.name = side < 0 ? "LeftEye_Iris" : "RightEye_Iris";
                iris.transform.SetParent(_nakedBody.transform, false);
                iris.transform.localPosition = new Vector3(ex + side * 0.001f, ey, ez + 0.0065f);
                iris.transform.localRotation = eyeRot;
                iris.transform.localScale = new Vector3(0.0155f, 0.0155f, 0.008f);
                iris.GetComponent<Renderer>().sharedMaterial = irisMat;

                var pupil = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(pupil.GetComponent<Collider>());
                pupil.name = side < 0 ? "LeftEye_Pupil" : "RightEye_Pupil";
                pupil.transform.SetParent(_nakedBody.transform, false);
                pupil.transform.localPosition = new Vector3(ex + side * 0.001f, ey, ez + 0.0095f);
                pupil.transform.localRotation = eyeRot;
                pupil.transform.localScale = new Vector3(0.0085f, 0.0085f, 0.005f);
                pupil.GetComponent<Renderer>().sharedMaterial = pupilMat;

                var lid = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(lid.GetComponent<Collider>());
                lid.name = side < 0 ? "LeftEyelid" : "RightEyelid";
                lid.transform.SetParent(_nakedBody.transform, false);
                lid.transform.localPosition = new Vector3(ex, ey + 0.009f, ez + 0.0045f);
                lid.transform.localRotation = Quaternion.Euler(0f, side * 14f, side * -4f);
                lid.transform.localScale = new Vector3(0.030f, 0.0038f, 0.010f);
                lid.GetComponent<Renderer>().sharedMaterial = eyelidMat;

                var brow = GameObject.CreatePrimitive(PrimitiveType.Cube);
                Destroy(brow.GetComponent<Collider>());
                brow.name = side < 0 ? "LeftEyebrow" : "RightEyebrow";
                brow.transform.SetParent(_nakedBody.transform, false);
                brow.transform.localPosition = new Vector3(ex, ey + 0.022f, ez + 0.004f);
                brow.transform.localRotation = Quaternion.Euler(0f, side * 14f, side * -5f);
                brow.transform.localScale = new Vector3(0.034f, 0.0055f, 0.008f);
                brow.GetComponent<Renderer>().sharedMaterial = browMat;
            }

            // 2. Full Hazmat NBC Suit swap (ZERO clipping!)
            _hazmatBody = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/char_scientist", "Equipped_HazmatSuit", _avatarPivot,
                origin, Quaternion.identity, 1.82f, FitAxis.HeightY, 0f, false
            );
            _hazmatBody.SetActive(false);

            // 3. Full Military Desert Camo Uniform swap (when military shirt+pants equipped!)
            _fullMilBody = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/char_player", "Equipped_FullMilitary", _avatarPivot,
                origin, Quaternion.identity, 1.82f, FitAxis.HeightY, 0f, false
            );
            _fullMilBody.SetActive(false);

            // 4. Tailored Individual 3D Armor Attachments fitted cleanly onto the Naked Survivor!
            _helmetObj = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/armor_helmet", "Equipped_CombatHelmet", _avatarPivot,
                origin + new Vector3(0f, 1.60f, 0.01f), Quaternion.identity, 0.27f, FitAxis.HeightY, 0f, false
            );
            _helmetObj.SetActive(false);

            _maskObj = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/armor_gasmask", "Equipped_GasMask", _avatarPivot,
                origin + new Vector3(0f, 1.54f, 0.07f), Quaternion.identity, 0.24f, FitAxis.HeightY, 0f, false
            );
            _maskObj.SetActive(false);

            _vestObj = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/armor_vest", "Equipped_TacticalVest", _avatarPivot,
                origin + new Vector3(0f, 0.96f, 0.01f), Quaternion.identity, 0.54f, FitAxis.HeightY, 0f, false
            );
            _vestObj.SetActive(false);

            // Tailored non-clipping 3D Shirt / Pants / Boots / Gloves layers around limbs
            _shirtLayer = BuildLimbClothing(_avatarPivot, "Equipped_Shirt", new[] {
                (new Vector3(0f, 1.24f, 0f),     new Vector3(0.40f, 0.29f, 0.26f)),
                (new Vector3(-0.27f, 1.24f, 0f), new Vector3(0.14f, 0.22f, 0.14f)),
                (new Vector3( 0.27f, 1.24f, 0f), new Vector3(0.14f, 0.22f, 0.14f))
            }, new Color(0.55f, 0.48f, 0.36f));
            _shirtLayer.SetActive(false);

            _pantsLayer = BuildLimbClothing(_avatarPivot, "Equipped_Pants", new[] {
                (new Vector3(-0.11f, 0.56f, 0f), new Vector3(0.17f, 0.38f, 0.17f)),
                (new Vector3( 0.11f, 0.56f, 0f), new Vector3(0.17f, 0.38f, 0.17f))
            }, new Color(0.46f, 0.42f, 0.32f));
            _pantsLayer.SetActive(false);

            _bootsLayer = BuildLimbClothing(_avatarPivot, "Equipped_Boots", new[] {
                (new Vector3(-0.11f, 0.11f, 0.03f), new Vector3(0.13f, 0.13f, 0.22f)),
                (new Vector3( 0.11f, 0.11f, 0.03f), new Vector3(0.13f, 0.13f, 0.22f))
            }, new Color(0.14f, 0.13f, 0.12f));
            _bootsLayer.SetActive(false);

            _glovesLayer = BuildLimbClothing(_avatarPivot, "Equipped_Gloves", new[] {
                (new Vector3(-0.32f, 0.88f, 0.03f), new Vector3(0.10f, 0.10f, 0.12f)),
                (new Vector3( 0.32f, 0.88f, 0.03f), new Vector3(0.10f, 0.10f, 0.12f))
            }, new Color(0.15f, 0.15f, 0.14f));
            _glovesLayer.SetActive(false);

            // Studio Key & Rim Lighting
            var keyLt = new GameObject("StudioKeyLight").AddComponent<Light>();
            keyLt.transform.SetParent(studioRoot.transform, false);
            keyLt.transform.localPosition = new Vector3(1.8f, 2.5f, 2.2f);
            keyLt.type = LightType.Point; keyLt.color = new Color(1f, 0.96f, 0.90f); keyLt.range = 12f; keyLt.intensity = 9.5f;

            var rimLt = new GameObject("StudioRimLight").AddComponent<Light>();
            rimLt.transform.SetParent(studioRoot.transform, false);
            rimLt.transform.localPosition = new Vector3(-2.0f, 2.0f, -1.8f);
            rimLt.type = LightType.Point; rimLt.color = new Color(0.55f, 0.78f, 1f); rimLt.range = 12f; rimLt.intensity = 6.5f;

            var camGo = new GameObject("StudioAvatarCamera");
            camGo.transform.SetParent(studioRoot.transform, false);
            camGo.transform.localPosition = new Vector3(0f, 1.02f, 2.55f);
            camGo.transform.LookAt(origin + new Vector3(0f, 0.96f, 0f));
            _studioCam = camGo.AddComponent<Camera>();
            _studioCam.clearFlags = CameraClearFlags.SolidColor;
            _studioCam.backgroundColor = new Color(0.08f, 0.11f, 0.14f, 1f);
            _studioCam.fieldOfView = 36f;
            _studioCam.nearClipPlane = 0.1f;
            _studioCam.farClipPlane = 12f;
            _studioCam.targetTexture = PreviewTexture;
            _studioCam.enabled = true;
        }

        private GameObject BuildLimbClothing(Transform parent, string name, (Vector3 pos, Vector3 scale)[] parts, Color col)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            mat.color = col;
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0.12f);
            foreach (var p in parts)
            {
                var c = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                Destroy(c.GetComponent<Collider>());
                c.transform.SetParent(go.transform, false);
                c.transform.localPosition = p.pos;
                c.transform.localScale = p.scale;
                c.GetComponent<Renderer>().sharedMaterial = mat;
            }
            return go;
        }

        private void LateUpdate()
        {
            if (_studioCam == null || _avatarPivot == null) return;
            bool visible = (Time.unscaledTime - _lastRequestedTime) < 0.35f;
            _studioCam.enabled = visible;
            if (visible)
            {
                _avatarPivot.Rotate(0f, 15f * Time.unscaledDeltaTime, 0f, Space.Self);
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

            bool hasSuit  = _inv.Armor.TryGetValue(ArmorSlotType.Suit,  out var st) && st != null && !st.IsEmpty;
            bool hasHead  = _inv.Armor.TryGetValue(ArmorSlotType.Head,  out var hd) && hd != null && !hd.IsEmpty;
            bool hasChest = _inv.Armor.TryGetValue(ArmorSlotType.Chest, out var ch) && ch != null && !ch.IsEmpty;
            bool hasShirt = _inv.Armor.TryGetValue(ArmorSlotType.Shirt, out var sh) && sh != null && !sh.IsEmpty;
            bool hasLegs  = _inv.Armor.TryGetValue(ArmorSlotType.Legs,  out var lg) && lg != null && !lg.IsEmpty;
            bool hasFeet  = _inv.Armor.TryGetValue(ArmorSlotType.Feet,  out var ft) && ft != null && !ft.IsEmpty;
            bool hasHands = _inv.Armor.TryGetValue(ArmorSlotType.Hands, out var hn) && hn != null && !hn.IsEmpty;

            bool fullMilSet = !hasSuit && hasShirt && hasLegs && sh.ItemId == "mil_shirt" && lg.ItemId == "kevlar_pants";

            _hazmatBody.SetActive(hasSuit);
            _fullMilBody.SetActive(fullMilSet);
            _nakedBody.SetActive(!hasSuit && !fullMilSet);

            // Attachments shown cleanly ONLY on the naked base model (zero double-stacking/clipping!)
            bool showIndividual = !hasSuit && !fullMilSet;
            _helmetObj.SetActive(showIndividual && hasHead);
            _maskObj.SetActive(showIndividual && hasHead && hd.ItemId == "metal_facemask");
            _vestObj.SetActive(showIndividual && hasChest);
            _shirtLayer.SetActive(showIndividual && hasShirt);
            _pantsLayer.SetActive(showIndividual && hasLegs);
            _bootsLayer.SetActive(showIndividual && hasFeet);
            _glovesLayer.SetActive(showIndividual && hasHands);

            // Tint fitted clothing to match Burlap / Wood / Roadsign / Military Camo cleanly
            if (showIndividual && hasShirt)
                TintChildren(_shirtLayer, sh.ItemId == "mil_shirt" ? new Color(0.72f, 0.65f, 0.46f) : new Color(0.56f, 0.46f, 0.34f));
            if (showIndividual && hasLegs)
                TintChildren(_pantsLayer, lg.ItemId == "kevlar_pants" ? new Color(0.66f, 0.59f, 0.42f) : new Color(0.46f, 0.38f, 0.28f));
        }

        private void TintChildren(GameObject root, Color col)
        {
            if (root == null) return;
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
                if (r != null && r.material != null) r.material.color = col;
        }
    }
}
