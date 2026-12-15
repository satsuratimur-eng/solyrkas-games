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

        private void Update()
        {
            if (Inventory == null || PlayerCamera == null) return;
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
            var ammoDef = RustItemDatabase.Get(slot.LoadedAmmoId);
            float dmgMult = ammoDef != null ? ammoDef.DamageMult : 1f;
            float range = def.Range * (ammoDef != null ? ammoDef.RangeMult : 1f);

            int pellets = Mathf.Max(1, def.Pellets);
            for (int p = 0; p < pellets; p++)
            {
                Vector3 dir = PlayerCamera.transform.forward + Random.insideUnitSphere * def.Spread;
                if (!Physics.Raycast(PlayerCamera.transform.position, dir.normalized, out RaycastHit hit, range)) continue;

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
