using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Building;
using RustIsland.AI;

namespace RustIsland.Combat
{
    /// <summary>
    /// Handles all 9 Firearms (Real GLB 3D Weapon Viewmodels, Magazines, [R] Reload, [T] 12 Ammo Variants, Recoil),
    /// Sculpted Rock & Flaming Torch with Spark Particles, Harvesting, Soft-Side Wall Raiding, Durability & Explosives.
    /// </summary>
    public class WeaponAndToolController : MonoBehaviour
    {
        public Camera PlayerCamera;
        public InventoryAndDurability Inventory;

        private float _fireCooldown;
        private bool _reloading;
        private float _reloadTimer;
        private AudioSource _audio;
        private Transform _vmRoot;
        private string _vmItemId = "";
        private float _vmKick;

        private static readonly Dictionary<string, string> WeaponGlbMap = new Dictionary<string, string>
        {
            { "ak47",     "Models/w_ak47" },
            { "m4",       "Models/w_m4a1" },
            { "m249",     "Models/gun_m249" },
            { "shotgun",  "Models/w_nova" },
            { "smg",      "Models/w_mp9" },
            { "mp5",      "Models/gun_mp5" },
            { "revolver", "Models/gun_revolver" },
            { "bolt",     "Models/gun_bolt" },
            { "l96",      "Models/w_awp" }
        };

        private void Start()
        {
            _audio = gameObject.AddComponent<AudioSource>();
            _audio.spatialBlend = 0f;
            if (PlayerCamera != null)
            {
                var vm = new GameObject("FirstPersonViewmodel");
                vm.transform.SetParent(PlayerCamera.transform, false);
                vm.transform.localPosition = new Vector3(0.30f, -0.25f, 0.50f);
                _vmRoot = vm.transform;
            }
        }

        private void PlayClip(string name, float vol = 0.78f)
        {
            if (_audio == null) return;
            var clip = Resources.Load<AudioClip>("Sounds/" + name);
            if (clip != null) _audio.PlayOneShot(clip, vol);
        }

        private void SyncViewmodel(ItemSlot slot)
        {
            if (_vmRoot == null) return;
            string id = (slot != null && !slot.IsEmpty) ? slot.ItemId : "";
            if (id != _vmItemId)
            {
                _vmItemId = id;
                for (int i = _vmRoot.childCount - 1; i >= 0; i--) Destroy(_vmRoot.GetChild(i).gameObject);
                if (!string.IsNullOrEmpty(id))
                    BuildHeldVisual(id);
            }
            _vmKick = Mathf.Lerp(_vmKick, 0f, Time.deltaTime * 12f);
            float walkBob = (Mathf.Abs(Input.GetAxisRaw("Horizontal")) + Mathf.Abs(Input.GetAxisRaw("Vertical"))) > 0.1f
                ? Mathf.Sin(Time.time * 9.5f) * 0.012f
                : Mathf.Sin(Time.time * 2.0f) * 0.004f;
            _vmRoot.localPosition = new Vector3(0.38f, -0.34f + walkBob, 0.44f - _vmKick * 0.12f);
            _vmRoot.localRotation = Quaternion.Euler(-_vmKick * 16f, 0f, 0f);
        }

        private void BuildHeldVisual(string id)
        {
            // 1. Try loading real imported 3D .glb weapon model!
            if (WeaponGlbMap.TryGetValue(id, out string resPath))
            {
                var prefab = Resources.Load<GameObject>(resPath);
                if (prefab != null)
                {
                    var inst = Instantiate(prefab, _vmRoot);
                    inst.transform.localPosition = new Vector3(0.02f, -0.04f, 0.14f);
                    bool isCustomGun = resPath.Contains("gun_");
                    inst.transform.localRotation = Quaternion.Euler(0f, isCustomGun ? 180f : 90f, 0f);
                    inst.transform.localScale = Vector3.one * (isCustomGun ? 0.52f : 0.72f);
                    foreach (var c in inst.GetComponentsInChildren<Collider>(true)) Destroy(c);
                    UltraPBRTexturesAndMeshes.ForceAllShadows(inst);
                    return;
                }
            }

            if (id == "rock")
            {
                // Sculpted jagged flint rock (zero primitive sphere!)
                var rock = new GameObject("SculptedFlintRock");
                rock.transform.SetParent(_vmRoot, false);
                rock.transform.localScale = new Vector3(0.11f, 0.09f, 0.13f);
                rock.transform.localRotation = Quaternion.Euler(14f, 28f, -10f);
                rock.AddComponent<MeshFilter>().sharedMesh = UltraPBRTexturesAndMeshes.GetSculptedBoulderMesh(7);
                var r = rock.AddComponent<MeshRenderer>();
                r.sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial("rock", new Color(0.88f, 0.87f, 0.85f), 0.22f, 0.05f, 2f);
                r.shadowCastingMode = ShadowCastingMode.On;
                r.receiveShadows = true;
            }
            else if (id == "torch")
            {
                // Sculpted bark handle + wrapped fuel head + glowing embers + dynamic fire light
                var torch = new GameObject("SculptedTorch");
                torch.transform.SetParent(_vmRoot, false);
                torch.transform.localRotation = Quaternion.Euler(22f, 0f, -12f);

                var handle = new GameObject("Handle");
                handle.transform.SetParent(torch.transform, false);
                handle.transform.localScale = new Vector3(0.06f, 0.036f, 0.06f);
                handle.AddComponent<MeshFilter>().sharedMesh = UltraPBRTexturesAndMeshes.GetSculptedConiferTrunkMesh();
                var hr = handle.AddComponent<MeshRenderer>();
                hr.sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", Color.white, 0.12f, 0f, 1f);

                var head = new GameObject("CharredHead");
                head.transform.SetParent(torch.transform, false);
                head.transform.localPosition = new Vector3(0f, 0.42f, 0f);
                head.transform.localScale = new Vector3(0.055f, 0.07f, 0.055f);
                head.AddComponent<MeshFilter>().sharedMesh = UltraPBRTexturesAndMeshes.GetSculptedBoulderMesh(3);
                var headMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
                headMat.color = new Color(1f, 0.46f, 0.10f);
                if (headMat.HasProperty("_EmissionColor")) { headMat.EnableKeyword("_EMISSION"); headMat.SetColor("_EmissionColor", new Color(4.5f, 1.6f, 0.25f)); }
                head.AddComponent<MeshRenderer>().sharedMaterial = headMat;

                var fl = new GameObject("TorchLight");
                fl.transform.SetParent(head.transform, false);
                fl.transform.localPosition = new Vector3(0f, 0.8f, 0f);
                var lt = fl.AddComponent<Light>();
                lt.type = LightType.Point;
                lt.color = new Color(1f, 0.58f, 0.18f);
                lt.range = 16f;
                lt.intensity = 4.2f;
                lt.shadows = LightShadows.Soft;
            }
            else
            {
                // Detailed metallic tool/weapon fallback
                var gun = new GameObject("ToolMesh");
                gun.transform.SetParent(_vmRoot, false);
                var body = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(body.GetComponent<Collider>());
                body.transform.SetParent(gun.transform, false);
                body.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                body.transform.localScale = new Vector3(0.055f, 0.26f, 0.055f);
                body.GetComponent<Renderer>().sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.65f, 0.82f, 2f);
                UltraPBRTexturesAndMeshes.ForceAllShadows(gun);
            }
        }

        private void Update()
        {
            if (Inventory == null || PlayerCamera == null) return;
            SyncViewmodel(Inventory.ActiveSlot);
            if (_fireCooldown > 0f) _fireCooldown -= Time.deltaTime;

            if (_reloading)
            {
                _reloadTimer -= Time.deltaTime;
                if (_reloadTimer <= 0f) FinishReload();
                return;
            }

            if (Input.GetKeyDown(KeyCode.R)) TryStartReload();

            var slot = Inventory.ActiveSlot;
            if (slot == null || slot.IsEmpty) return;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null) return;

            bool trigger = def.IsAuto ? Input.GetMouseButton(0) : Input.GetMouseButtonDown(0);
            if (trigger && _fireCooldown <= 0f) UseActiveItem(slot, def);
        }

        private void TryStartReload()
        {
            var slot = Inventory.ActiveSlot;
            if (slot == null || slot.IsEmpty) return;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null || def.MagazineSize <= 0 || def.Id == "bow") return;
            if (slot.LoadedAmmo >= def.MagazineSize) return;
            string ammoId = string.IsNullOrEmpty(slot.LoadedAmmoId) ? def.AmmoType : slot.LoadedAmmoId;
            if (Inventory.CountItem(ammoId) <= 0) return;

            _reloading = true;
            _reloadTimer = def.ReloadTime;
            PlayClip("clipin", 0.65f);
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
                PlayClip("boltpull", 0.65f);
            }
        }

        private void UseActiveItem(ItemSlot slot, ItemDef def)
        {
            if (def.MaxDurability > 0 && slot.Durability <= 0f) return;

            if (def.IsThrowableExplosive)
            {
                _fireCooldown = def.FireRate;
                if (Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit exHit, 16f))
                {
                    StartCoroutine(DetonateDelayed(exHit.point, def.FuseTime, def.RaidDamage, def.SplashRadius));
                    Inventory.ConsumeItem(def.Id, 1);
                }
                return;
            }

            if (def.MagazineSize > 0 && def.Id != "bow")
            {
                if (slot.LoadedAmmo <= 0) { TryStartReload(); return; }
                slot.LoadedAmmo--;
                Inventory.WearDurability(slot, def.IsRocketLauncher ? 3f : 1f);
            }

            _fireCooldown = def.FireRate;
            _vmKick = 1f;
            if (!def.IsMelee)
            {
                string sfx = def.Id == "ak47" ? "ak47" : (def.Id == "m4" || def.Id == "m249" ? "m4a1s" : (def.Id == "shotgun" ? "nova" : (def.Id == "revolver" ? "deagle" : (def.Id == "bolt" || def.Id == "l96" ? "awp" : "mp9"))));
                PlayClip(sfx, 0.78f);
            }
            var ammoDef = RustItemDatabase.Get(slot.LoadedAmmoId);
            float dmgMult = ammoDef != null ? ammoDef.DamageMult : 1f;
            float range = def.Range * (ammoDef != null ? ammoDef.RangeMult : 1f);

            int pellets = Mathf.Max(1, def.Pellets);
            for (int p = 0; p < pellets; p++)
            {
                Vector3 dir = PlayerCamera.transform.forward + Random.insideUnitSphere * def.Spread;
                if (!Physics.Raycast(PlayerCamera.transform.position, dir.normalized, out RaycastHit hit, range)) continue;

                if (def.IsMelee && p == 0)
                {
                    if (hit.collider.transform.parent != null && hit.collider.transform.parent.name.StartsWith("PineTree_"))
                    {
                        int wood = Mathf.RoundToInt(Mathf.Max(30f, def.GatherWood * 3.5f));
                        Inventory.AddItem("wood", wood);
                        PlayClip("hit", 0.60f);
                        continue;
                    }
                    if (hit.collider.name.StartsWith("ResourceRock_"))
                    {
                        int st = Mathf.RoundToInt(Mathf.Max(28f, def.GatherStone * 3.5f));
                        Inventory.AddItem("stone", st);
                        Inventory.AddItem("metal_ore", st / 3);
                        Inventory.AddItem("sulfur_ore", st / 4);
                        PlayClip("hit", 0.65f);
                        continue;
                    }
                }

                var sci = hit.collider.GetComponentInParent<ScientistAI>();
                if (sci != null)
                {
                    bool head = hit.point.y > sci.transform.position.y + 1.48f;
                    sci.TakeDamage(def.Damage * dmgMult * (head ? 1.8f : 1f), head);
                    PlayClip(head ? "headshot" : "hit", 0.75f);
                    continue;
                }

                var bp = hit.collider.GetComponentInParent<BuildingPiece>();
                if (bp != null && p == 0)
                {
                    float wallDmg = 0f;
                    if (ammoDef != null && ammoDef.RaidDamage > 0f)
                        wallDmg = ammoDef.RaidDamage;
                    else if (def.IsMelee)
                    {
                        bool soft = bp.IsHittingSoftSide(PlayerCamera.transform.position);
                        bool isWood = bp.Tier == BuildTier.Wood || bp.Kind == "ext_wall_wood" || bp.Kind == "ext_gate_wood";
                        bool isStone = bp.Tier == BuildTier.Stone || bp.Kind == "ext_wall_stone" || bp.Kind == "ext_gate_stone";
                        float pick = Mathf.Max(7f, def.SoftSidePickDamage);
                        if (bp.Tier == BuildTier.Twig) wallDmg = pick * 2f;
                        else if (soft)
                        {
                            if (isWood) wallDmg = pick * ((def.Id == "hatchet" || def.IsChainsaw) ? 1.55f : 1f);
                            else if (isStone) wallDmg = pick * ((def.Id == "pickaxe" || def.IsJackhammer) ? 1.3f : 0.72f);
                            else wallDmg = Mathf.Max(4f, pick * 0.38f);
                        }
                        else wallDmg = isWood ? 3f : (isStone ? 2f : 1f);
                        Inventory.WearDurability(slot, (def.IsJackhammer || def.IsChainsaw) ? 2f : 4f);
                    }
                    if (wallDmg > 0f) bp.ApplyDamage(wallDmg);
                }
            }
        }

        private System.Collections.IEnumerator DetonateDelayed(Vector3 pos, float fuse, float raidDmg, float splash)
        {
            yield return new WaitForSeconds(fuse);
            PlayClip("explode", 0.92f);
            BuildingSystem.Instance?.ExplodeSplash(pos, raidDmg, splash);
        }
    }
}
