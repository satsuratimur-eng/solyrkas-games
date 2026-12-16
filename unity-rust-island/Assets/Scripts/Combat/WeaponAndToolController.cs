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

        private float _fireCooldown;
        private bool _reloading;
        private float _reloadTimer;
        private bool _isAiming;
        private Transform _vmRoot;
        private string _vmItemId = "";
        private float _vmKick;

        private readonly Dictionary<int, int> _treeHp = new Dictionary<int, int>();
        private readonly Dictionary<int, int> _rockHp = new Dictionary<int, int>();

        private static readonly Dictionary<string, string> WeaponGlbMap = new Dictionary<string, string>
        {
            { "ak47",     "Models/w_ak47" },
            { "m4",       "Models/w_m4a1" },
            { "m249",     "Models/gun_m249" },
            { "shotgun",  "Models/w_nova" },
            { "smg",      "Models/w_mp9" },
            { "mp5_mil",  "Models/gun_mp5" },
            { "revolver", "Models/gun_revolver" },
            { "bolt",     "Models/gun_bolt" },
            { "l96",      "Models/w_awp" }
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
        }

        private void SyncViewmodel(ItemSlot slot, ItemDef def)
        {
            if (_vmRoot == null) return;
            string id = (slot != null && !slot.IsEmpty) ? slot.ItemId : "";
            if (id != _vmItemId)
            {
                _vmItemId = id;
                for (int i = _vmRoot.childCount - 1; i >= 0; i--) Destroy(_vmRoot.GetChild(i).gameObject);
                if (!string.IsNullOrEmpty(id)) BuildHeldVisual(id);
            }

            _vmKick = Mathf.Lerp(_vmKick, 0f, Time.deltaTime * 12f);
            float walkBob = (Mathf.Abs(Input.GetAxisRaw("Horizontal")) + Mathf.Abs(Input.GetAxisRaw("Vertical"))) > 0.1f
                ? Mathf.Sin(Time.time * 9.5f) * (_isAiming ? 0.0025f : 0.012f)
                : Mathf.Sin(Time.time * 2.0f) * (_isAiming ? 0.001f : 0.004f);

            Vector3 targetPos = _isAiming && def != null && def.MagazineSize > 0
                ? new Vector3(0.0f, -0.17f + walkBob, 0.34f - _vmKick * 0.06f)
                : new Vector3(0.38f, -0.34f + walkBob, 0.44f - _vmKick * 0.12f);
            _vmRoot.localPosition = Vector3.Lerp(_vmRoot.localPosition, targetPos, Time.deltaTime * 14f);
            _vmRoot.localRotation = Quaternion.Euler(-_vmKick * 16f, 0f, 0f);
        }

        private void BuildHeldVisual(string id)
        {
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
                var torch = new GameObject("SculptedTorch");
                torch.transform.SetParent(_vmRoot, false);
                torch.transform.localRotation = Quaternion.Euler(22f, 0f, -12f);

                var handle = new GameObject("Handle");
                handle.transform.SetParent(torch.transform, false);
                handle.transform.localScale = new Vector3(0.06f, 0.036f, 0.06f);
                handle.AddComponent<MeshFilter>().sharedMesh = UltraPBRTexturesAndMeshes.GetSculptedConiferTrunkMesh();
                handle.AddComponent<MeshRenderer>().sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", Color.white, 0.12f, 0f, 1f);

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
                var gun = new GameObject("ToolMesh");
                gun.transform.SetParent(_vmRoot, false);
                var body = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(body.GetComponent<Collider>());
                body.transform.SetParent(gun.transform, false);
                body.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                body.transform.localScale = id == "rocket_launcher" ? new Vector3(0.11f, 0.45f, 0.11f) : new Vector3(0.055f, 0.26f, 0.055f);
                var mat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", id == "chainsaw" ? new Color(0.86f, 0.35f, 0.12f) : Color.white, 0.65f, 0.72f, 2f);
                body.GetComponent<Renderer>().sharedMaterial = mat;
                UltraPBRTexturesAndMeshes.ForceAllShadows(gun);
            }
        }

        private void Update()
        {
            if (Inventory == null || PlayerCamera == null) return;
            var slot = Inventory.ActiveSlot;
            var def = (slot != null && !slot.IsEmpty) ? RustItemDatabase.Get(slot.ItemId) : null;

            bool blocked = FpsController != null && (FpsController.ControlsLocked || FpsController.IsInVehicle);
            _isAiming = !blocked && def != null && def.MagazineSize > 0 && Input.GetMouseButton(1);
            float targetFov = _isAiming ? (def.IsScoped ? 22f : 48f) : 72f;
            PlayerCamera.fieldOfView = Mathf.Lerp(PlayerCamera.fieldOfView, targetFov, Time.deltaTime * 12f);

            SyncViewmodel(slot, def);
            if (_fireCooldown > 0f) _fireCooldown -= Time.deltaTime;
            if (blocked) return;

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

            if (Input.GetKeyDown(KeyCode.R)) TryStartReload();
            if (Input.GetKeyDown(KeyCode.T)) CycleAmmoVariant(slot, def);

            // Quick-consume Medical / Food items held in hotbar on LMB
            if ((def.Category == ItemCategory.Medical || def.Id == "corn" || def.Id == "millet" || def.Id == "pumpkin") && Input.GetMouseButtonDown(0))
            {
                if (Inventory.TryConsumeItem(Inventory.Hotbar, Inventory.ActiveHotbarIndex, Vitals))
                    Hud?.ShowToast($"Использовано: {def.DisplayName}");
                return;
            }

            bool trigger = def.IsAuto ? Input.GetMouseButton(0) : Input.GetMouseButtonDown(0);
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
            _vmKick = def.IsMelee ? 0.55f : 1.0f;

            // 4. Realistic Gunshot / Tool SFX
            if (def.IsRocketLauncher)
            {
                RealisticAudioManager.Instance?.Play2D("awp", 0.95f, 0.65f, 0.75f);
            }
            else if (!def.IsMelee)
            {
                RealisticAudioManager.Instance?.PlayGunshot(def.Id, PlayerCamera.transform.position, true);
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

                // A. Barrel Smashing
                var lc = hit.collider.GetComponentInParent<LootContainer>();
                if (lc != null && (lc.Tier == LootTier.BarrelScrap || lc.Tier == LootTier.BarrelFuel) && p == 0)
                {
                    if (lc.DamageBarrel(Mathf.Max(18f, def.Damage), Inventory))
                        Hud?.ShowToast("Бочка разбита! Лут собран в инвентарь!");
                    continue;
                }

                // B. Crashed Patrol Helicopter Wreck -> Jackhammer mines HQM!
                var wreck = hit.collider.GetComponentInParent<HelicopterCrashWreck>();
                if (wreck != null && def.IsMelee && p == 0)
                {
                    wreck.MineWreck(Inventory, def);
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
                        bool weakspot = Mathf.Abs(hit.point.y - (treeRoot.position.y + 1.35f)) < 0.55f;
                        int wood = Mathf.RoundToInt(Mathf.Max(32f, def.GatherWood * (weakspot ? 4.2f : 3.2f)));
                        Inventory.AddItem("wood", wood);
                        Inventory.WearDurability(slot, def.IsChainsaw ? 1f : 2f);
                        if (!def.IsChainsaw) RealisticAudioManager.Instance?.Play3D("chop_wood", hit.point, 0.85f, 45f);
                        _treeHp[tid]--;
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
                        bool sparkHit = Random.value < 0.45f; // Rust ore spark weakspot bonus
                        int st = Mathf.RoundToInt(Mathf.Max(30f, def.GatherStone * (sparkHit ? 4.2f : 3.2f)));
                        Inventory.AddItem("stone", st);
                        Inventory.AddItem("metal_ore", Mathf.RoundToInt(st * 0.42f));
                        Inventory.AddItem("sulfur_ore", Mathf.RoundToInt(st * 0.34f));
                        if (sparkHit) Inventory.AddItem("hqm_ore", 2);
                        Inventory.WearDurability(slot, def.IsJackhammer ? 1f : 2.5f);
                        if (!def.IsJackhammer) RealisticAudioManager.Instance?.Play3D("mine_rock", hit.point, 0.85f, 45f);
                        _rockHp[rid]--;
                        if (_rockHp[rid] <= 0 && hit.collider.name.StartsWith("ResourceRock_"))
                            Destroy(hit.collider.gameObject);
                        continue;
                    }
                }

                // F. Hostile Scientists (Regular, Roadside, Heavy Oil Rig & Heavy Cargo)
                var sci = hit.collider.GetComponentInParent<ScientistAI>();
                if (sci != null)
                {
                    bool head = hit.point.y > sci.transform.position.y + 1.48f;
                    sci.TakeDamage(def.Damage * dmgMult * (head ? 1.85f : 1f), head);
                    RealisticAudioManager.Instance?.Play2D(head ? "headshot" : "hit", 0.82f);
                    continue;
                }

                // G. Building Pieces (Explosive Ammo OR Soft-Side / Hard-Side Wall Picking!)
                var bp = hit.collider.GetComponentInParent<BuildingPiece>();
                if (bp != null && p == 0)
                {
                    float wallDmg = 0f;
                    if (ammoDef != null && ammoDef.RaidDamage > 0f)
                    {
                        wallDmg = ammoDef.RaidDamage;
                        if (ammoDef.AmmoMod == AmmoModType.Explosive)
                            RealisticAudioManager.Instance?.Play3D("explode", hit.point, 0.55f, 80f, 1.3f, 1.5f);
                    }
                    else if (def.IsMelee)
                    {
                        bool soft = bp.IsHittingSoftSide(PlayerCamera.transform.position);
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
                    if (wallDmg > 0f) bp.ApplyDamage(wallDmg);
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
            var obj = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(obj.GetComponent<Collider>());
            obj.transform.position = pos + normal * 0.08f;
            obj.transform.localScale = isC4 ? new Vector3(0.32f, 0.22f, 0.14f) : new Vector3(0.18f, 0.36f, 0.18f);
            var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
            m.color = isC4 ? new Color(0.28f, 0.34f, 0.26f) : new Color(0.76f, 0.18f, 0.14f);
            obj.GetComponent<Renderer>().sharedMaterial = m;

            var led = new GameObject("ChargeLight").AddComponent<Light>();
            led.transform.SetParent(obj.transform, false);
            led.color = Color.red; led.range = 6f; led.intensity = 4f;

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
