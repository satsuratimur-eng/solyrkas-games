using System;
using System.Collections;
using System.IO;
using UnityEngine;

namespace RustIsland.Core
{
    /// <summary>
    /// Optional CLI visual QA helper: when launched with `-capture-preview <output.png>`,
    /// waits for terrain, 4K HDRI, reflection probe, trees, and GPU-instanced grass to settle,
    /// reads the full 1080p framebuffer directly via ReadPixels -> EncodeToPNG, and exits cleanly.
    /// </summary>
    public class PreviewScreenshotCapturer : MonoBehaviour
    {
        private IEnumerator Start()
        {
            string[] args = Environment.GetCommandLineArgs();
            string outPath = null;
            bool previewGun = false;
            bool previewMap = false;
            bool previewInv = false;
            bool previewRoad = false;
            bool previewOutpost = false;
            bool previewLaunch = false;
            bool previewQuarry = false;
            bool previewDesert = false;
            bool previewInland = false;
            bool previewDome = false;
            bool previewOilRig = false;
            bool previewCargoHarbor = false;
            bool previewCargoDeck = false;
            for (int i = 0; i < args.Length; i++)
            {
                if (i < args.Length - 1 && string.Equals(args[i], "-capture-preview", StringComparison.OrdinalIgnoreCase))
                    outPath = args[i + 1];
                else if (string.Equals(args[i], "-preview-gun", StringComparison.OrdinalIgnoreCase))
                    previewGun = true;
                else if (string.Equals(args[i], "-preview-map", StringComparison.OrdinalIgnoreCase))
                    previewMap = true;
                else if (string.Equals(args[i], "-preview-inv", StringComparison.OrdinalIgnoreCase))
                    previewInv = true;
                else if (string.Equals(args[i], "-preview-road", StringComparison.OrdinalIgnoreCase))
                    previewRoad = true;
                else if (string.Equals(args[i], "-preview-outpost", StringComparison.OrdinalIgnoreCase))
                    previewOutpost = true;
                else if (string.Equals(args[i], "-preview-launch", StringComparison.OrdinalIgnoreCase))
                    previewLaunch = true;
                else if (string.Equals(args[i], "-preview-quarry", StringComparison.OrdinalIgnoreCase))
                    previewQuarry = true;
                else if (string.Equals(args[i], "-preview-desert", StringComparison.OrdinalIgnoreCase))
                    previewDesert = true;
                else if (string.Equals(args[i], "-preview-inland", StringComparison.OrdinalIgnoreCase))
                    previewInland = true;
                else if (string.Equals(args[i], "-preview-dome", StringComparison.OrdinalIgnoreCase))
                    previewDome = true;
                else if (string.Equals(args[i], "-preview-oilrig", StringComparison.OrdinalIgnoreCase))
                    previewOilRig = true;
                else if (string.Equals(args[i], "-preview-cargo-harbor", StringComparison.OrdinalIgnoreCase))
                    previewCargoHarbor = true;
                else if (string.Equals(args[i], "-preview-cargo-deck", StringComparison.OrdinalIgnoreCase))
                    previewCargoDeck = true;
            }
            if (string.IsNullOrEmpty(outPath)) yield break;

            // Let all Start() world generators, 4K HDRI reflection probe, and GPU grass initialize cleanly
            yield return new WaitForSeconds(2.5f);

            void Tp(float x, float z, float yaw)
            {
                var fps = FindFirstObjectByType<Player.FirstPersonController>();
                if (fps == null) return;
                var cc = fps.GetComponent<CharacterController>();
                if (cc != null) cc.enabled = false;
                fps.transform.position = new Vector3(x, WorldConfigAndMonuments.GetTerrainHeight(x, z) + 1.2f, z);
                fps.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
                if (cc != null) cc.enabled = true;
            }

            if (previewOutpost) { Tp(120f, 1786f, 4f); yield return new WaitForSeconds(0.8f); }
            if (previewLaunch)  { Tp(1420f, -2362f, 0f); yield return new WaitForSeconds(0.8f); }
            if (previewQuarry)  { Tp(-620f, -1452f, 0f); yield return new WaitForSeconds(0.8f); }
            if (previewDesert)  { Tp(2050f, 1630f, -12f); yield return new WaitForSeconds(0.9f); }
            if (previewInland)  { Tp(-280f, 2180f, 35f); yield return new WaitForSeconds(0.9f); }
            if (previewDome)    { Tp(0f, -338f, 0f); yield return new WaitForSeconds(0.9f); }
            if (previewOilRig)
            {
                var fps = FindFirstObjectByType<Player.FirstPersonController>();
                if (fps != null)
                {
                    var cc = fps.GetComponent<CharacterController>(); if (cc != null) cc.enabled = false;
                    fps.transform.position = new Vector3(4102f, 13.0f, -2950f);
                    fps.transform.rotation = Quaternion.Euler(0f, 90f, 0f);
                    if (cc != null) cc.enabled = true;
                }
                yield return new WaitForSeconds(0.9f);
            }
            if (previewCargoHarbor)
            {
                WorldGameplayDirector.Instance?.TriggerCargoEvent(true);
                var fps = FindFirstObjectByType<Player.FirstPersonController>();
                if (fps != null)
                {
                    var cc = fps.GetComponent<CharacterController>(); if (cc != null) cc.enabled = false;
                    fps.transform.position = new Vector3(3782f, 5.4f, -14f);
                    fps.transform.rotation = Quaternion.Euler(0f, 76f, 0f);
                    if (cc != null) cc.enabled = true;
                }
                yield return new WaitForSeconds(0.9f);
            }
            if (previewCargoDeck)
            {
                WorldGameplayDirector.Instance?.TriggerCargoEvent(true);
                var fps = FindFirstObjectByType<Player.FirstPersonController>();
                if (fps != null)
                {
                    var cc = fps.GetComponent<CharacterController>();
                    if (cc != null) cc.enabled = false;
                    // Start on Harbor Concrete Pier right at bottom of South Gangway (X=3812, Z=-12) and physically WALK up the ramp onto the Cargo Deck!
                    fps.transform.position = new Vector3(3812.5f, 4.8f, -12f);
                    fps.transform.rotation = Quaternion.Euler(0f, 90f, 0f);
                    if (cc != null) cc.enabled = true;
                    yield return new WaitForSeconds(0.25f);
                    // Simulate walking straight forward (+X) across the gangway through the open bulwark gate onto Cargo deck!
                    for (int step = 0; step < 55; step++)
                    {
                        if (cc != null) cc.Move(new Vector3(0.32f, -0.05f, 0f));
                        yield return null;
                    }
                    // Turn toward stern/deck center so screenshot proves player physically walked ONTO the Cargo deck!
                    fps.transform.rotation = Quaternion.Euler(0f, 12f, 0f);
                    Debug.Log($"[CARGO_WALK_TEST] Final Player Pos after walking gangway: {fps.transform.position}");
                }
                yield return new WaitForSeconds(0.5f);
            }

            if (previewRoad)
            {
                // Look directly down the coastal road showing Real Asphalt Road, Real Pickup Truck, Real Barrels, Real Crate & Centered Rock!
                var fps = FindFirstObjectByType<Player.FirstPersonController>();
                if (fps != null) fps.transform.rotation = Quaternion.Euler(0f, 82f, 0f);
                yield return new WaitForSeconds(0.4f);
            }
            if (previewGun)
            {
                var inv = FindFirstObjectByType<Player.InventoryAndDurability>();
                if (inv != null) { inv.Hotbar[2] = ItemSlot.Create("ak47", 1); inv.ActiveHotbarIndex = 2; }
                WorldGameplayDirector.Instance?.TriggerCargoEvent(true);
                WorldGameplayDirector.Instance?.TriggerPatrolHeliEvent();
                yield return new WaitForSeconds(0.6f);
            }
            if (previewMap)
            {
                var hud = FindFirstObjectByType<UI.RustIslandHUD>();
                if (hud != null) hud.SendMessage("ForceOpenMapForPreview", SendMessageOptions.DontRequireReceiver);
                yield return new WaitForSeconds(0.3f);
            }
            if (previewInv)
            {
                var inv = FindFirstObjectByType<Player.InventoryAndDurability>();
                if (inv != null)
                {
                    inv.Armor[ArmorSlotType.Chest] = ItemSlot.Create("kevlar_vest", 1);
                    inv.Armor[ArmorSlotType.Head]  = ItemSlot.Create("kevlar_helmet", 1);
                }
                var hud = FindFirstObjectByType<UI.RustIslandHUD>();
                if (hud != null) hud.SendMessage("ForceOpenInventoryForPreview", SendMessageOptions.DontRequireReceiver);
                yield return new WaitForSeconds(0.3f);
            }

            yield return new WaitForEndOfFrame();

            string dir = Path.GetDirectoryName(outPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

            var tex = new Texture2D(Screen.width, Screen.height, TextureFormat.RGB24, false);
            tex.ReadPixels(new Rect(0, 0, Screen.width, Screen.height), 0, 0);
            tex.Apply();
            File.WriteAllBytes(outPath, tex.EncodeToPNG());
            Destroy(tex);

            yield return null;
            Application.Quit();
        }
    }
}
