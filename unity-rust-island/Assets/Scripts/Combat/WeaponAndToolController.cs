using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Building;
using RustIsland.AI;

namespace RustIsland.Combat
{
    /// <summary>
    /// Handles all 9 Firearms (Magazines, [R] Reload, [T] 12 Ammo Variants, Recoil),
    /// Melee Tools (Tree X / Ore Spark Weakspot Harvesting, Chainsaw/Jackhammer),
    /// Soft-Side / Hard-Side Wall Eco-Raiding («выдалбливание стен»), Durability Wear, C4, Dynamite & RPG Rockets.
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

        private void Start()
        {
            _audio = gameObject.AddComponent<AudioSource>();
            _audio.spatialBlend = 0f;
            if (PlayerCamera != null)
            {
                var vm = new GameObject("FirstPersonViewmodel");
                vm.transform.SetParent(PlayerCamera.transform, false);
                vm.transform.localPosition = new Vector3(0.32f, -0.26f, 0.52f);
                _vmRoot = vm.transform;
            }
        }

        private void PlayClip(string name, float vol = 0.75f)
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
                {
                    Shader sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                    if (id == "rock")
                    {
                        var rock = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                        Destroy(rock.GetComponent<Collider>());
                        rock.transform.SetParent(_vmRoot, false);
                        rock.transform.localScale = new Vector3(0.16f, 0.12f, 0.18f);
                        rock.GetComponent<Renderer>().sharedMaterial = new Material(sh) { color = new Color(0.55f, 0.56f, 0.58f) };
                    }
                    else if (id == "torch")
                    {
                        var stick = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                        Destroy(stick.GetComponent<Collider>());
                        stick.transform.SetParent(_vmRoot, false);
                        stick.transform.localScale = new Vector3(0.05f, 0.24f, 0.05f);
                        stick.transform.localRotation = Quaternion.Euler(22f, 0f, -12f);
                        stick.GetComponent<Renderer>().sharedMaterial = new Material(sh) { color = new Color(0.38f, 0.24f, 0.14f) };
                        var fl = new GameObject("TorchLight");
                        fl.transform.SetParent(stick.transform, false);
                        fl.transform.localPosition = new Vector3(0f, 1.15f, 0f);
                        var lt = fl.AddComponent<Light>();
                        lt.type = LightType.Point; lt.color = new Color(1f, 0.62f, 0.22f); lt.range = 14f; lt.intensity = 3.2f;
                    }
                    else
                    {
                        var gun = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        Destroy(gun.GetComponent<Collider>());
                        gun.transform.SetParent(_vmRoot, false);
                        gun.transform.localScale = new Vector3(0.07f, 0.11f, 0.54f);
                        gun.GetComponent<Renderer>().sharedMaterial = new Material(sh) { color = new Color(0.18f, 0.20f, 0.23f) };
                    }
                }
            }
            _vmKick = Mathf.Lerp(_vmKick, 0f, Time.deltaTime * 12f);
            _vmRoot.localPosition = new Vector3(0.32f, -0.26f + Mathf.Sin(Time.time * 2.2f) * 0.006f, 0.52f - _vmKick * 0.11f);
            _vmRoot.localRotation = Quaternion.Euler(-_vmKick * 18f, 0f, 0f);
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
            }
        }

        private void UseActiveItem(ItemSlot slot, ItemDef def)
        {
            // Block broken items at 0% durability -> must repair at Repair Bench!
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
                PlayClip(sfx, 0.72f);
            }
            var ammoDef = RustItemDatabase.Get(slot.LoadedAmmoId);
            float dmgMult = ammoDef != null ? ammoDef.DamageMult : 1f;
            float range = def.Range * (ammoDef != null ? ammoDef.RangeMult : 1f);

            int pellets = Mathf.Max(1, def.Pellets);
            for (int p = 0; p < pellets; p++)
            {
                Vector3 dir = PlayerCamera.transform.forward + Random.insideUnitSphere * def.Spread;
                if (!Physics.Raycast(PlayerCamera.transform.position, dir.normalized, out RaycastHit hit, range)) continue;

                // 0. Resource Node Harvesting (Pine Trees & Stone/Ore Boulders)
                if (def.IsMelee && p == 0)
                {
                    string hName = hit.collider.transform.root != null ? hit.collider.transform.root.name : hit.collider.name;
                    if (hit.collider.transform.parent != null && hit.collider.transform.parent.name.StartsWith("PineTree_"))
                    {
                        int wood = Mathf.RoundToInt(Mathf.Max(30f, def.GatherWood * 3.5f));
                        Inventory.AddItem("wood", wood);
                        PlayClip("hit", 0.55f);
                        continue;
                    }
                    if (hit.collider.name.StartsWith("ResourceRock_"))
                    {
                        int st = Mathf.RoundToInt(Mathf.Max(28f, def.GatherStone * 3.5f));
                        Inventory.AddItem("stone", st);
                        Inventory.AddItem("metal_ore", st / 3);
                        Inventory.AddItem("sulfur_ore", st / 4);
                        PlayClip("hit", 0.60f);
                        continue;
                    }
                }

                // 1. Scientists / Heavy Scientists
                var sci = hit.collider.GetComponentInParent<ScientistAI>();
                if (sci != null)
                {
                    bool head = hit.point.y > sci.transform.position.y + 1.48f;
                    sci.TakeDamage(def.Damage * dmgMult * (head ? 1.8f : 1f), head);
                    continue;
                }

                // 2. Soft-Side / Hard-Side Wall Eco-Raiding («Система выдалбливания стен»)
                var bp = hit.collider.GetComponentInParent<BuildingPiece>();
                if (bp != null && p == 0)
                {
                    float wallDmg = 0f;
                    if (ammoDef != null && ammoDef.RaidDamage > 0f)
                    {
                        wallDmg = ammoDef.RaidDamage;
                    }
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
            BuildingSystem.Instance?.ExplodeSplash(pos, raidDmg, splash);
        }
    }
}
