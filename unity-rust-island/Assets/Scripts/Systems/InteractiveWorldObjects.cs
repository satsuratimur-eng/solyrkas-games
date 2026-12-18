using System;
using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.Systems
{
    public enum LootTier
    {
        RoadsideFood,
        CivilianRT,     // Bot-free RTs (Gas, Market, Lighthouse): NEVER AK/Military! Max rare Revolver/Shotgun
        MilitaryRT,     // Military RTs (Dome, Airfield, Power, Launch, Train, Satellite): Components, Cards, rare AK/Bolt
        LockedOilRig,   // 5:00 Hackable Crate: Military Guns (M4, M249, L96, MP5) + Military Tactical Armor Set!
        LockedCargo,    // 3:00 Hackable Crate x4: Military Guns + Military Tactical Armor Set!
        Airdrop,        // Parachuting Supply Drop: Military Guns + Military Tactical Armor Set!
        BarrelScrap,
        BarrelFuel,
        PlayerStorage,
        DeathBag
    }

    /// <summary>
    /// Interactive Split-Loot Crate, Barrel, Hackable Locked Crate (Oil Rig 5:00 / Cargo 3:00), Airdrop & Death Bag.
    /// Pressing [E] opens the visual Split Loot UI so the player moves items into their inventory (NO instant grab!).
    /// </summary>
    public class LootContainer : MonoBehaviour
    {
        public string DisplayName = "Ящик с лутом";
        public LootTier Tier = LootTier.CivilianRT;
        public ItemSlot[] Items = new ItemSlot[12];
        public bool IsHackableLocked;
        public bool IsHacking;
        public float HackTimeRemaining;
        public float RespawnSeconds = 600f;
        public float BarrelHp = 45f;
        public float BarrelMaxHp = 45f;
        public Renderer LaptopScreenRenderer;
        public Light StatusBeaconLight;

        private bool _populated;
        private float _respawnTimer;

        private void Awake()
        {
            EnsurePopulated();
        }

        private void Start()
        {
            EnsurePopulated();
        }

        public void EnsurePopulated()
        {
            if (Tier != LootTier.PlayerStorage && Tier != LootTier.DeathBag && !_populated)
                PopulateLoot();
        }

        private void Update()
        {
            if (IsHackableLocked && IsHacking && HackTimeRemaining > 0f)
            {
                HackTimeRemaining = Mathf.Max(0f, HackTimeRemaining - Time.deltaTime);
                if (HackTimeRemaining <= 0f)
                {
                    IsHackableLocked = false;
                    IsHacking = false;
                    RealisticAudioManager.Instance?.Play3D("c4_defuse", transform.position, 0.9f, 120f);
                }
            }

            if (StatusBeaconLight != null || LaptopScreenRenderer != null)
            {
                Color c = !IsHackableLocked
                    ? new Color(0.18f, 0.96f, 0.36f)
                    : (IsHacking ? (Mathf.Sin(Time.time * 7f) > 0f ? new Color(1f, 0.78f, 0.12f) : new Color(0.4f, 0.25f, 0.04f))
                                 : new Color(0.96f, 0.14f, 0.12f));
                if (StatusBeaconLight != null) StatusBeaconLight.color = c;
                if (LaptopScreenRenderer != null && LaptopScreenRenderer.material != null)
                {
                    LaptopScreenRenderer.material.color = c;
                    if (LaptopScreenRenderer.material.HasProperty("_EmissionColor"))
                        LaptopScreenRenderer.material.SetColor("_EmissionColor", c * 2.8f);
                }
            }

            if (Tier != LootTier.PlayerStorage && Tier != LootTier.DeathBag && Tier != LootTier.Airdrop)
            {
                bool empty = true;
                for (int i = 0; i < Items.Length; i++) if (Items[i] != null && !Items[i].IsEmpty) { empty = false; break; }
                if (empty)
                {
                    _respawnTimer += Time.deltaTime;
                    if (_respawnTimer >= RespawnSeconds)
                    {
                        _respawnTimer = 0f;
                        PopulateLoot();
                    }
                }
            }
        }

        public void StartHack()
        {
            if (!IsHackableLocked || IsHacking) return;
            IsHacking = true;
            HackTimeRemaining = Tier == LootTier.LockedOilRig ? 300f : 180f;
            RealisticAudioManager.Instance?.Play3D("c4_plant", transform.position, 0.95f, 110f);
        }

        public bool DamageBarrel(float dmg, InventoryAndDurability inv)
        {
            if (Tier != LootTier.BarrelScrap && Tier != LootTier.BarrelFuel) return false;
            BarrelHp -= dmg;
            RealisticAudioManager.Instance?.Play3D("mine_rock", transform.position, 0.75f, 45f);
            if (BarrelHp <= 0f)
            {
                RealisticAudioManager.Instance?.Play3D("glass_break", transform.position, 0.7f, 45f);
                if (inv != null)
                {
                    if (Tier == LootTier.BarrelFuel)
                    {
                        inv.AddItem("lowgrade", UnityEngine.Random.Range(18, 36));
                        inv.AddItem("scrap", UnityEngine.Random.Range(3, 8));
                    }
                    else
                    {
                        inv.AddItem("scrap", UnityEngine.Random.Range(6, 16));
                        if (UnityEngine.Random.value < 0.45f) inv.AddItem("gears", 1);
                        if (UnityEngine.Random.value < 0.35f) inv.AddItem("spring", 1);
                        if (UnityEngine.Random.value < 0.25f) inv.AddItem("metal", UnityEngine.Random.Range(25, 65));
                    }
                }
                Destroy(gameObject);
                return true;
            }
            return false;
        }

        public void PopulateLoot()
        {
            _populated = true;
            for (int i = 0; i < Items.Length; i++) Items[i] = null;
            int slot = 0;
            void Put(string id, int qty) { if (slot < Items.Length && qty > 0) Items[slot++] = ItemSlot.Create(id, qty); }

            switch (Tier)
            {
                case LootTier.RoadsideFood:
                    Put("scrap", UnityEngine.Random.Range(4, 12));
                    Put("canned_food", UnityEngine.Random.Range(1, 3));
                    Put("water_bottle", UnityEngine.Random.Range(1, 2));
                    if (UnityEngine.Random.value < 0.45f) Put("lowgrade", UnityEngine.Random.Range(10, 24));
                    if (UnityEngine.Random.value < 0.30f) Put("car_part_t1", 1);
                    break;

                case LootTier.CivilianRT:
                    // Bot-free RTs: NO AK, NO Military guns! Max rare Revolver or Shotgun.
                    Put("scrap", UnityEngine.Random.Range(8, 22));
                    if (UnityEngine.Random.value < 0.55f) Put("gears", UnityEngine.Random.Range(1, 3));
                    if (UnityEngine.Random.value < 0.40f) Put("spring", 1);
                    if (UnityEngine.Random.value < 0.35f) Put("card_green", 1);
                    if (UnityEngine.Random.value < 0.35f) Put("car_part_t1", 1);
                    float rCiv = UnityEngine.Random.value;
                    if (rCiv < 0.08f) { Put("revolver", 1); Put("ammo_pistol", 16); }
                    else if (rCiv < 0.13f) { Put("shotgun", 1); Put("ammo_buckshot", 12); }
                    else Put("bandage", 2);
                    break;

                case LootTier.MilitaryRT:
                    Put("scrap", UnityEngine.Random.Range(18, 45));
                    Put("gears", UnityEngine.Random.Range(1, 4));
                    Put("spring", UnityEngine.Random.Range(1, 3));
                    if (UnityEngine.Random.value < 0.42f) Put("tech_trash", UnityEngine.Random.Range(1, 3));
                    if (UnityEngine.Random.value < 0.35f) Put("card_blue", 1);
                    if (UnityEngine.Random.value < 0.22f) Put("card_red", 1);
                    if (UnityEngine.Random.value < 0.35f) Put("car_part_t2", 1);
                    float rMil = UnityEngine.Random.value;
                    if (rMil < 0.09f) { Put("ak47", 1); Put("ammo_rifle", 30); }
                    else if (rMil < 0.22f) { Put("smg", 1); Put("ammo_pistol", 32); }
                    else if (rMil < 0.30f) { Put("bolt", 1); Put("ammo_rifle", 12); }
                    else { Put("hqm", UnityEngine.Random.Range(8, 20)); Put("syringe", 2); }
                    break;

                case LootTier.LockedOilRig:
                case LootTier.LockedCargo:
                case LootTier.Airdrop:
                    // Exclusive Military Weapons & Military Tactical Armor Set!
                    string[] milGuns = { "m4", "m249", "l96", "mp5_mil" };
                    string chosenGun = milGuns[UnityEngine.Random.Range(0, milGuns.Length)];
                    Put(chosenGun, 1);
                    Put(chosenGun == "mp5_mil" ? "ammo_pistol_hv" : "ammo_rifle_exp", 48);
                    string[] milArmor = { "kevlar_helmet", "kevlar_vest", "mil_shirt", "kevlar_pants", "kevlar_boots", "kevlar_gloves" };
                    Put(milArmor[UnityEngine.Random.Range(0, milArmor.Length)], 1);
                    Put(milArmor[UnityEngine.Random.Range(0, milArmor.Length)], 1);
                    Put("hqm", UnityEngine.Random.Range(25, 60));
                    Put("tech_trash", UnityEngine.Random.Range(2, 5));
                    Put("scrap", UnityEngine.Random.Range(80, 160));
                    if (UnityEngine.Random.value < 0.55f) Put("c4raid", 1);
                    if (UnityEngine.Random.value < 0.45f) Put("car_part_t3", 1);
                    break;
            }
        }
    }

    public class RecyclerStation : MonoBehaviour
    {
        public ItemSlot[] InputSlots = new ItemSlot[6];
        public ItemSlot[] OutputSlots = new ItemSlot[6];
        public bool IsRunning;
        private float _tick;
        private AudioSource _loopSrc;

        private void Start()
        {
            _loopSrc = gameObject.AddComponent<AudioSource>();
            _loopSrc.spatialBlend = 1f;
            _loopSrc.maxDistance = 28f;
            _loopSrc.loop = true;
            _loopSrc.volume = 0.48f;
            _loopSrc.clip = RealisticAudioManager.Instance?.GetClip("recycler");
        }

        public void Toggle()
        {
            IsRunning = !IsRunning;
            if (_loopSrc != null && _loopSrc.clip != null)
            {
                if (IsRunning) _loopSrc.Play();
                else _loopSrc.Stop();
            }
        }

        private void Update()
        {
            if (!IsRunning) return;
            _tick += Time.deltaTime;
            if (_tick < 2.2f) return;
            _tick = 0f;

            for (int i = 0; i < InputSlots.Length; i++)
            {
                var s = InputSlots[i];
                if (s == null || s.IsEmpty) continue;
                var yields = RustItemDatabase.GetRecycleOutput(s.ItemId);
                if (yields.Count == 0) continue;

                s.Quantity--;
                if (s.Quantity <= 0) InputSlots[i] = null;
                foreach (var kv in yields) AddOutput(kv.Key, kv.Value);
                return;
            }
            // Empty -> auto stop
            Toggle();
        }

        private void AddOutput(string id, int qty)
        {
            for (int i = 0; i < OutputSlots.Length; i++)
            {
                if (OutputSlots[i] != null && OutputSlots[i].ItemId == id)
                {
                    OutputSlots[i].Quantity += qty;
                    return;
                }
            }
            for (int i = 0; i < OutputSlots.Length; i++)
            {
                if (OutputSlots[i] == null || OutputSlots[i].IsEmpty)
                {
                    OutputSlots[i] = ItemSlot.Create(id, qty);
                    return;
                }
            }
        }
    }

    [Serializable]
    public struct ShopOffer
    {
        public string ItemId;
        public int Qty;
        public int ScrapPrice;
        public ShopOffer(string id, int qty, int price) { ItemId = id; Qty = qty; ScrapPrice = price; }
    }

    public class OutpostVendingMachine : MonoBehaviour
    {
        public string ShopTitle = "Торговый автомат Аванпоста";
        public ShopOffer[] Offers =
        {
            new ShopOffer("hatchet", 1, 35),
            new ShopOffer("pickaxe", 1, 35),
            new ShopOffer("jackhammer", 1, 150),
            new ShopOffer("chainsaw", 1, 125),
            new ShopOffer("lowgrade", 60, 25),
            new ShopOffer("diesel_fuel", 1, 120),
            new ShopOffer("diesel_fuel", 3, 320),
            new ShopOffer("gears", 3, 45),
            new ShopOffer("spring", 2, 45),
            new ShopOffer("tech_trash", 2, 80),
            new ShopOffer("card_green", 1, 40),
            new ShopOffer("card_blue", 1, 110),
            new ShopOffer("revolver", 1, 95),
            new ShopOffer("shotgun", 1, 140),
            new ShopOffer("ammo_pistol", 32, 30),
            new ShopOffer("ammo_rifle", 32, 45),
            new ShopOffer("syringe", 3, 35),
            new ShopOffer("hazmat", 1, 180),
            new ShopOffer("car_part_t1", 2, 50),
            new ShopOffer("car_part_t2", 1, 95),
            new ShopOffer("seed_corn", 4, 20),
            new ShopOffer("seed_pumpkin", 4, 25),
            new ShopOffer("seed_millet", 4, 20)
        };

        public bool TryBuy(int idx, InventoryAndDurability inv)
        {
            if (inv == null || idx < 0 || idx >= Offers.Length) return false;
            var o = Offers[idx];
            if (inv.CountItem("scrap") < o.ScrapPrice) return false;
            inv.ConsumeItem("scrap", o.ScrapPrice);
            inv.AddItem(o.ItemId, o.Qty, true);
            RealisticAudioManager.Instance?.Play2D("buy", 0.8f);
            return true;
        }
    }

    public class KeycardDoor : MonoBehaviour
    {
        public string RequiredCardId = "card_green"; // card_green, card_blue, card_red
        public bool IsUnlocked;
        public Transform DoorLeaf;

        public bool TrySwipe(InventoryAndDurability inv)
        {
            if (IsUnlocked)
            {
                ToggleOpen();
                return true;
            }
            if (inv == null || inv.CountItem(RequiredCardId) <= 0)
            {
                RealisticAudioManager.Instance?.Play2D("c4_beep", 0.55f, 0.7f, 0.75f);
                return false;
            }
            IsUnlocked = true;
            RealisticAudioManager.Instance?.Play3D("c4_defuse", transform.position, 0.85f, 35f);
            ToggleOpen();
            return true;
        }

        private bool _open;
        private void ToggleOpen()
        {
            _open = !_open;
            if (DoorLeaf != null) DoorLeaf.localRotation = Quaternion.Euler(0f, _open ? 92f : 0f, 0f);
            var col = GetComponentInChildren<Collider>();
            if (col != null) col.isTrigger = _open;
            RealisticAudioManager.Instance?.Play3D("door_metal", transform.position, 0.85f, 35f);
        }
    }

    public class WildCropNode : MonoBehaviour
    {
        public string CropId = "corn"; // corn, millet, pumpkin
        public string SeedId = "seed_corn";
        public string Label = "Дикая кукуруза";

        public void Harvest(InventoryAndDurability inv)
        {
            if (inv == null) return;
            inv.AddItem(CropId, UnityEngine.Random.Range(2, 4));
            inv.AddItem(SeedId, UnityEngine.Random.Range(1, 3));
            RealisticAudioManager.Instance?.Play3D("eat", transform.position, 0.55f, 20f, 1.15f, 1.3f);
            Destroy(gameObject);
        }
    }

    public class HelicopterCrashWreck : MonoBehaviour
    {
        public float WreckHp = 600f;

        public void MineWreck(InventoryAndDurability inv, ItemDef tool)
        {
            if (inv == null || tool == null) return;
            float power = tool.IsJackhammer ? 70f : (tool.Id == "pickaxe" ? 40f : 18f);
            WreckHp -= power;
            int hqm = tool.IsJackhammer ? 8 : (tool.Id == "pickaxe" ? 4 : 1);
            inv.AddItem("hqm", hqm);
            inv.AddItem("metal", hqm * 14);
            inv.AddItem("scrap", hqm * 3);
            RealisticAudioManager.Instance?.Play3D(tool.IsJackhammer ? "jackhammer" : "mine_rock", transform.position, 0.85f, 60f);
            if (WreckHp <= 0f) Destroy(gameObject);
        }
    }

    public class RepairBenchStation : MonoBehaviour { }

    /// <summary>
    /// 3D Dropped World Item Sack (dropped from [Tab] Inventory, pickable via [E]!).
    /// </summary>
    public class DroppedItemPickup : MonoBehaviour
    {
        public string ItemId;
        public int Quantity = 1;
        public string DisplayName = "Предмет";
        private float _lifeTimer = 300f;

        private void Update()
        {
            _lifeTimer -= Time.deltaTime;
            if (_lifeTimer <= 0f) Destroy(gameObject);
        }

        public static GameObject Spawn(string itemId, int qty, Vector3 dropPos)
        {
            var def = RustItemDatabase.Get(itemId);
            string label = def != null ? def.DisplayName : itemId;
            float gy = WorldConfigAndMonuments.GetTerrainHeight(dropPos.x, dropPos.z);
            if (Physics.Raycast(new Vector3(dropPos.x, dropPos.y + 1.5f, dropPos.z), Vector3.down, out RaycastHit hit, 8f))
                gy = Mathf.Max(gy, hit.point.y);

            var root = new GameObject($"Drop_{itemId}");
            root.transform.position = new Vector3(dropPos.x, gy + 0.02f, dropPos.z);

            // Real 3D World Model of the EXACT dropped item (or realistic leather duffel pouch — ZERO plain spheres!)
            string dropRes = "Models/Real3D/item_drop_sack";
            Color dropTint = Color.white;
            if (RustIsland.Combat.WeaponAndToolController.ResolveItemModel(itemId, out string resolved, out _, out _, out _, out _, out Color rTint) && !string.IsNullOrEmpty(resolved))
            {
                dropRes = resolved;
                dropTint = rTint;
            }
            var vis = Real3DModelSpawner.SpawnNormalized(dropRes, "DropModel3D_" + itemId, root.transform, root.transform.position, Quaternion.Euler(0f, UnityEngine.Random.Range(0f, 360f), 0f), 0.52f, FitAxis.MaxDim, 0f, false);
            if (vis != null && dropTint != Color.white)
            {
                foreach (var r in vis.GetComponentsInChildren<Renderer>(true))
                {
                    if (r == null) continue;
                    var m = new Material(r.sharedMaterial);
                    m.color = dropTint;
                    if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", dropTint);
                    r.sharedMaterial = m;
                }
            }
            var pickCol = root.AddComponent<BoxCollider>();
            pickCol.center = new Vector3(0f, 0.22f, 0f);
            pickCol.size = new Vector3(0.55f, 0.45f, 0.55f);

            var lt = new GameObject("DropGlow").AddComponent<Light>();
            lt.transform.SetParent(root.transform, false);
            lt.transform.localPosition = new Vector3(0f, 0.36f, 0f);
            lt.type = LightType.Point; lt.color = new Color(1f, 0.85f, 0.45f); lt.range = 3.2f; lt.intensity = 2.2f;

            var pick = root.AddComponent<DroppedItemPickup>();
            pick.ItemId = itemId;
            pick.Quantity = qty;
            pick.DisplayName = label;
            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }
    }
    public class WorkbenchStation : MonoBehaviour
    {
        public int Tier = 1; // 1, 2, 3
        public bool IsEngineeringBench = false;
    }

    public enum QuarryKind { HQM, Sulfur, Metal }

    /// <summary>
    /// Working Rust Industrial Mining Quarry (HQM / Sulfur / Metal):
    /// Requires Diesel Fuel (bought at Outpost for Scrap) -> produces huge Ore + Stone yields!
    /// </summary>
    public class MiningQuarryStation : MonoBehaviour
    {
        public QuarryKind Kind = QuarryKind.HQM;
        public string DisplayName = "МВК Карьер";
        public int DieselLoaded = 0;
        public bool IsRunning = false;
        public float CycleProgress = 0f;
        public ItemSlot[] OutputSlots = new ItemSlot[8];
        public Light BeaconLight;

        private AudioSource _engineAudio;
        private float _yieldTick;

        private void Start()
        {
            _engineAudio = gameObject.AddComponent<AudioSource>();
            _engineAudio.spatialBlend = 1f;
            _engineAudio.maxDistance = 85f;
            _engineAudio.loop = true;
            _engineAudio.volume = 0.55f;
            _engineAudio.clip = RealisticAudioManager.Instance?.GetClip("recycler");
        }

        public void Toggle()
        {
            if (!IsRunning && DieselLoaded <= 0) return;
            IsRunning = !IsRunning;
            if (BeaconLight != null) BeaconLight.enabled = IsRunning;
            if (_engineAudio != null && _engineAudio.clip != null)
            {
                if (IsRunning) _engineAudio.Play();
                else _engineAudio.Stop();
            }
        }

        private void Update()
        {
            if (BeaconLight != null) BeaconLight.enabled = IsRunning;
            if (!IsRunning) return;
            if (DieselLoaded <= 0 && CycleProgress <= 0f) { Toggle(); return; }

            if (CycleProgress <= 0f && DieselLoaded > 0)
            {
                DieselLoaded--;
                CycleProgress = 25f;
            }

            CycleProgress -= Time.deltaTime;
            _yieldTick += Time.deltaTime;
            if (_yieldTick >= 2.5f)
            {
                _yieldTick = 0f;
                if (Kind == QuarryKind.HQM) { AddOutput("hqm_ore", 5); AddOutput("stone", 60); }
                else if (Kind == QuarryKind.Sulfur) { AddOutput("sulfur_ore", 100); AddOutput("stone", 60); }
                else { AddOutput("metal_ore", 100); AddOutput("stone", 60); }
            }
        }

        private void AddOutput(string id, int qty)
        {
            for (int i = 0; i < OutputSlots.Length; i++)
            {
                if (OutputSlots[i] != null && OutputSlots[i].ItemId == id)
                {
                    OutputSlots[i].Quantity += qty;
                    return;
                }
            }
            for (int i = 0; i < OutputSlots.Length; i++)
            {
                if (OutputSlots[i] == null || OutputSlots[i].IsEmpty)
                {
                    OutputSlots[i] = ItemSlot.Create(id, qty);
                    return;
                }
            }
        }
    }
}
