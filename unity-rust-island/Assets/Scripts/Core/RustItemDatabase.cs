using System;
using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Core
{
    public enum ItemCategory
    {
        Resource, Tool, Build, Door, WindowItem, Deployable, Electricity, Farming, Weapon, Ammo, Armor, Medical, CarPart, Keycard
    }

    public enum ArmorSlotType
    {
        None, Head, Shirt, Chest, Legs, Feet, Hands, Suit
    }

    public enum AmmoModType
    {
        Standard, HighVelocity, Incendiary, Explosive
    }

    [Serializable]
    public class ItemDef
    {
        public string Id;
        public string DisplayName;
        public ItemCategory Category;
        public int MaxStack = 1;
        public int MaxDurability = 0; // 0 = non-degrading item
        public int WorkbenchTier = 0;
        public int BlueprintScrapCost = 0;
        public bool EngineeringBenchOnly = false;
        public bool Uncraftable = false;

        // Combat / Tool properties
        public bool IsMelee = false;
        public bool IsAuto = false;
        public bool IsScoped = false;
        public bool IsJackhammer = false;
        public bool IsChainsaw = false;
        public bool IsRocketLauncher = false;
        public bool IsThrowableExplosive = false;
        public float Damage = 0f;
        public float FireRate = 0.5f;
        public float Range = 3.6f;
        public int MagazineSize = 0;
        public float ReloadTime = 2.2f;
        public int Pellets = 1;
        public float Spread = 0.015f;
        public string AmmoType = "";
        public float GatherWood = 0f;
        public float GatherStone = 0f;
        public float SoftSidePickDamage = 0f;
        public float RaidDamage = 0f;
        public float SplashRadius = 0f;
        public float FuseTime = 0f;

        // Ammo properties
        public AmmoModType AmmoMod = AmmoModType.Standard;
        public float DamageMult = 1f;
        public float RangeMult = 1f;

        // Armor properties
        public ArmorSlotType ArmorSlot = ArmorSlotType.None;
        public float BulletProtection = 0f;
        public float MeleeProtection = 0f;
        public float RadProtection = 0f;

        // Building / Deployable properties
        public string PlaceKind = "";
        public float PlaceHp = 300f;
        public int CraftOutputQty = 1;
        public Dictionary<string, int> CraftCost = new Dictionary<string, int>();
    }

    [Serializable]
    public class ItemSlot
    {
        public string ItemId;
        public int Quantity;
        public float Durability;
        public float MaxDurability;
        public int LoadedAmmo;
        public string LoadedAmmoId;

        public bool IsEmpty => string.IsNullOrEmpty(ItemId) || Quantity <= 0;

        public static ItemSlot Create(string id, int qty = 1)
        {
            var def = RustItemDatabase.Get(id);
            var s = new ItemSlot { ItemId = id, Quantity = qty };
            if (def != null)
            {
                if (def.MaxDurability > 0)
                {
                    s.Durability = def.MaxDurability;
                    s.MaxDurability = def.MaxDurability;
                }
                if (def.MagazineSize > 0)
                {
                    s.LoadedAmmo = def.MagazineSize;
                    s.LoadedAmmoId = def.AmmoType;
                }
            }
            return s;
        }
    }

    public static class RustItemDatabase
    {
        private static readonly Dictionary<string, ItemDef> _items = new Dictionary<string, ItemDef>();
        private static bool _initialized;

        public static IReadOnlyDictionary<string, ItemDef> All
        {
            get { EnsureInitialized(); return _items; }
        }

        public static ItemDef Get(string id)
        {
            EnsureInitialized();
            return id != null && _items.TryGetValue(id, out var d) ? d : null;
        }

        public static void EnsureInitialized()
        {
            if (_initialized) return;
            _initialized = true;

            // Resources & Components
            Reg(new ItemDef { Id = "wood", DisplayName = "Дерево", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "stone", DisplayName = "Камень", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "metal_ore", DisplayName = "Железная руда", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "metal", DisplayName = "Фрагменты металла", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "sulfur_ore", DisplayName = "Серная руда", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "sulfur", DisplayName = "Сера", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "hqm_ore", DisplayName = "МВК руда", Category = ItemCategory.Resource, MaxStack = 200 });
            Reg(new ItemDef { Id = "hqm", DisplayName = "МВК", Category = ItemCategory.Resource, MaxStack = 200 });
            Reg(new ItemDef { Id = "charcoal", DisplayName = "Уголь", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "gunpowder", DisplayName = "Порох", Category = ItemCategory.Resource, MaxStack = 1000, CraftOutputQty = 10, CraftCost = Cost(("sulfur", 20), ("charcoal", 30)) });
            Reg(new ItemDef { Id = "cloth", DisplayName = "Ткань", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "leather", DisplayName = "Кожа", Category = ItemCategory.Resource, MaxStack = 500 });
            Reg(new ItemDef { Id = "lowgrade", DisplayName = "Топливо (ТНК)", Category = ItemCategory.Resource, MaxStack = 500 });
            Reg(new ItemDef { Id = "diesel_fuel", DisplayName = "Дизельное топливо", Category = ItemCategory.Resource, MaxStack = 20 });
            Reg(new ItemDef { Id = "scrap", DisplayName = "Скрап", Category = ItemCategory.Resource, MaxStack = 1000 });
            Reg(new ItemDef { Id = "gears", DisplayName = "Шестерни", Category = ItemCategory.Resource, MaxStack = 50 });
            Reg(new ItemDef { Id = "spring", DisplayName = "Пружина", Category = ItemCategory.Resource, MaxStack = 50 });
            Reg(new ItemDef { Id = "tech_trash", DisplayName = "Старые микросхемы", Category = ItemCategory.Resource, MaxStack = 50 });

            // Keycards
            Reg(new ItemDef { Id = "card_green", DisplayName = "Зелёная карта", Category = ItemCategory.Keycard, MaxStack = 3 });
            Reg(new ItemDef { Id = "card_blue", DisplayName = "Синяя карта", Category = ItemCategory.Keycard, MaxStack = 3 });
            Reg(new ItemDef { Id = "card_red", DisplayName = "Красная карта", Category = ItemCategory.Keycard, MaxStack = 3 });

            // Tools (with Durability + Soft-Side Wall Picking!)
            Reg(new ItemDef { Id = "rock", DisplayName = "Камень-орудие", Category = ItemCategory.Tool, MaxDurability = 80, IsMelee = true, Damage = 14, FireRate = 0.62f, GatherWood = 56, GatherStone = 50, SoftSidePickDamage = 7 });
            Reg(new ItemDef { Id = "torch", DisplayName = "Факел", Category = ItemCategory.Tool, MaxDurability = 90, IsMelee = true, Damage = 10, FireRate = 0.62f, CraftCost = Cost(("wood", 30), ("cloth", 5)) });
            Reg(new ItemDef { Id = "hatchet", DisplayName = "Топор", Category = ItemCategory.Tool, MaxDurability = 160, IsMelee = true, Damage = 26, FireRate = 0.48f, GatherWood = 185, GatherStone = 70, SoftSidePickDamage = 14, CraftCost = Cost(("wood", 180), ("stone", 90)) });
            Reg(new ItemDef { Id = "pickaxe", DisplayName = "Кирка", Category = ItemCategory.Tool, MaxDurability = 180, IsMelee = true, Damage = 24, FireRate = 0.54f, GatherWood = 65, GatherStone = 185, SoftSidePickDamage = 20, CraftCost = Cost(("wood", 180), ("stone", 110)) });
            Reg(new ItemDef { Id = "chainsaw", DisplayName = "Бензопила", Category = ItemCategory.Tool, MaxDurability = 320, WorkbenchTier = 2, BlueprintScrapCost = 150, IsMelee = true, IsAuto = true, IsChainsaw = true, Damage = 22, FireRate = 0.16f, GatherWood = 110, GatherStone = 22, SoftSidePickDamage = 12, CraftCost = Cost(("metal", 280), ("hqm", 10), ("gears", 3), ("lowgrade", 25)) });
            Reg(new ItemDef { Id = "jackhammer", DisplayName = "Бур", Category = ItemCategory.Tool, MaxDurability = 340, WorkbenchTier = 2, BlueprintScrapCost = 175, IsMelee = true, IsAuto = true, IsJackhammer = true, Damage = 20, FireRate = 0.16f, GatherWood = 22, GatherStone = 115, SoftSidePickDamage = 24, CraftCost = Cost(("metal", 340), ("hqm", 15), ("gears", 4), ("spring", 2)) });
            Reg(new ItemDef { Id = "plan", DisplayName = "План постройки", Category = ItemCategory.Build, CraftCost = Cost(("wood", 40)) });
            Reg(new ItemDef { Id = "hammer", DisplayName = "Киянка", Category = ItemCategory.Build, MaxDurability = 220, CraftCost = Cost(("wood", 80)) });
            Reg(new ItemDef { Id = "codelock", DisplayName = "Кодовый замок", Category = ItemCategory.Build, MaxStack = 5, CraftCost = Cost(("metal", 100), ("gears", 1)) });

            // Doors, Windows, Compound Fences & Double Gates
            Reg(new ItemDef { Id = "door_wood", DisplayName = "Деревянная дверь", Category = ItemCategory.Door, MaxStack = 2, PlaceHp = 200, CraftCost = Cost(("wood", 300)) });
            Reg(new ItemDef { Id = "door_metal", DisplayName = "Железная дверь", Category = ItemCategory.Door, MaxStack = 2, WorkbenchTier = 1, PlaceHp = 600, CraftCost = Cost(("metal", 150)) });
            Reg(new ItemDef { Id = "door_garage", DisplayName = "Гаражная дверь", Category = ItemCategory.Door, MaxStack = 2, WorkbenchTier = 2, BlueprintScrapCost = 125, PlaceHp = 900, CraftCost = Cost(("metal", 300), ("gears", 3)) });
            Reg(new ItemDef { Id = "door_hqm", DisplayName = "МВК дверь", Category = ItemCategory.Door, MaxStack = 2, WorkbenchTier = 3, BlueprintScrapCost = 250, PlaceHp = 2200, CraftCost = Cost(("hqm", 20), ("gears", 5)) });
            Reg(new ItemDef { Id = "window_wood", DisplayName = "Деревянное окно", Category = ItemCategory.WindowItem, MaxStack = 4, PlaceHp = 200, CraftCost = Cost(("wood", 180)) });
            Reg(new ItemDef { Id = "window_metal", DisplayName = "Железная решётка окна", Category = ItemCategory.WindowItem, MaxStack = 4, WorkbenchTier = 1, PlaceHp = 500, CraftCost = Cost(("metal", 120)) });
            Reg(new ItemDef { Id = "window_hqm", DisplayName = "МВК бронеокно", Category = ItemCategory.WindowItem, MaxStack = 4, WorkbenchTier = 3, BlueprintScrapCost = 150, PlaceHp = 1400, CraftCost = Cost(("hqm", 14), ("metal", 80)) });
            Reg(new ItemDef { Id = "ext_wall_wood", DisplayName = "Деревянный забор", Category = ItemCategory.Build, MaxStack = 4, PlaceKind = "ext_wall_wood", PlaceHp = 500, CraftCost = Cost(("wood", 900)) });
            Reg(new ItemDef { Id = "ext_gate_wood", DisplayName = "Деревянные ворота", Category = ItemCategory.Build, MaxStack = 2, PlaceKind = "ext_gate_wood", PlaceHp = 500, CraftCost = Cost(("wood", 1100), ("gears", 2)) });
            Reg(new ItemDef { Id = "ext_wall_stone", DisplayName = "Каменный забор", Category = ItemCategory.Build, MaxStack = 4, WorkbenchTier = 2, BlueprintScrapCost = 150, PlaceKind = "ext_wall_stone", PlaceHp = 1200, CraftCost = Cost(("stone", 1200)) });
            Reg(new ItemDef { Id = "ext_gate_stone", DisplayName = "Каменные ворота", Category = ItemCategory.Build, MaxStack = 2, WorkbenchTier = 2, BlueprintScrapCost = 175, PlaceKind = "ext_gate_stone", PlaceHp = 1200, CraftCost = Cost(("stone", 1500), ("gears", 4)) });

            // Base Deployables & Workbenches
            Reg(new ItemDef { Id = "tc", DisplayName = "Шкаф (TC)", Category = ItemCategory.Deployable, PlaceKind = "tc", CraftCost = Cost(("wood", 280)) });
            Reg(new ItemDef { Id = "bag", DisplayName = "Спальник", Category = ItemCategory.Deployable, MaxStack = 2, PlaceKind = "bag", CraftCost = Cost(("cloth", 60)) });
            Reg(new ItemDef { Id = "campfire", DisplayName = "Костёр", Category = ItemCategory.Deployable, MaxStack = 2, PlaceKind = "campfire", CraftCost = Cost(("wood", 100)) });
            Reg(new ItemDef { Id = "furnace", DisplayName = "Печь", Category = ItemCategory.Deployable, MaxStack = 2, PlaceKind = "furnace", CraftCost = Cost(("stone", 200), ("wood", 100), ("lowgrade", 50)) });
            Reg(new ItemDef { Id = "crate", DisplayName = "Сундук (18 сл.)", Category = ItemCategory.Deployable, MaxStack = 2, PlaceKind = "box", CraftCost = Cost(("wood", 150)) });
            Reg(new ItemDef { Id = "repair_bench", DisplayName = "Ремонтный верстак", Category = ItemCategory.Deployable, PlaceKind = "repair_bench", CraftCost = Cost(("wood", 200), ("metal", 125)) });
            Reg(new ItemDef { Id = "wb1", DisplayName = "Верстак Ур. 1", Category = ItemCategory.Deployable, PlaceKind = "wb1", CraftCost = Cost(("wood", 300), ("stone", 100), ("scrap", 50)) });
            Reg(new ItemDef { Id = "wb2", DisplayName = "Верстак Ур. 2", Category = ItemCategory.Deployable, WorkbenchTier = 1, PlaceKind = "wb2", CraftCost = Cost(("metal", 250), ("hqm", 20), ("gears", 4), ("scrap", 200)) });
            Reg(new ItemDef { Id = "wb3", DisplayName = "Верстак Ур. 3", Category = ItemCategory.Deployable, WorkbenchTier = 2, PlaceKind = "wb3", CraftCost = Cost(("metal", 450), ("hqm", 55), ("gears", 10), ("spring", 4), ("scrap", 450)) });
            Reg(new ItemDef { Id = "eng_wb", DisplayName = "Инженерный верстак", Category = ItemCategory.Electricity, PlaceKind = "eng_wb", CraftCost = Cost(("wood", 250), ("metal", 150), ("hqm", 10), ("scrap", 75)) });

            // Electricity & Auto-Turret
            Reg(new ItemDef { Id = "wire_tool", DisplayName = "Провода (Wire Tool)", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 25, CraftCost = Cost(("metal", 50), ("hqm", 2)) });
            Reg(new ItemDef { Id = "windmill", DisplayName = "Ветряк", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 125, PlaceKind = "windmill", CraftCost = Cost(("wood", 500), ("metal", 250), ("hqm", 15), ("gears", 4)) });
            Reg(new ItemDef { Id = "solar_panel", DisplayName = "Солнечная панель", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 75, PlaceKind = "solar_panel", CraftCost = Cost(("metal", 150), ("hqm", 5), ("tech_trash", 1)) });
            Reg(new ItemDef { Id = "battery", DisplayName = "Аккумулятор", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 75, PlaceKind = "battery", CraftCost = Cost(("metal", 200), ("hqm", 10), ("gears", 2), ("tech_trash", 1)) });
            Reg(new ItemDef { Id = "splitter", DisplayName = "Разветвитель", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 40, PlaceKind = "splitter", CraftCost = Cost(("metal", 80), ("hqm", 2)) });
            Reg(new ItemDef { Id = "elec_switch", DisplayName = "Выключатель", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 30, PlaceKind = "elec_switch", CraftCost = Cost(("metal", 60)) });
            Reg(new ItemDef { Id = "ceiling_light", DisplayName = "Лампа", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 35, PlaceKind = "ceiling_light", CraftCost = Cost(("metal", 60), ("lowgrade", 10)) });
            Reg(new ItemDef { Id = "auto_turret", DisplayName = "Автотурель", Category = ItemCategory.Electricity, EngineeringBenchOnly = true, BlueprintScrapCost = 175, PlaceKind = "auto_turret", CraftCost = Cost(("metal", 350), ("hqm", 20), ("gears", 4), ("spring", 2), ("tech_trash", 2)) });

            // Farming & Plumbing
            Reg(new ItemDef { Id = "hose_tool", DisplayName = "Шланг (Hose Tool)", Category = ItemCategory.Farming, CraftCost = Cost(("cloth", 35), ("metal", 30)) });
            Reg(new ItemDef { Id = "planter_tarp", DisplayName = "Грядка из брезента", Category = ItemCategory.Farming, MaxStack = 4, PlaceKind = "planter_tarp", CraftCost = Cost(("wood", 220), ("cloth", 45)) });
            Reg(new ItemDef { Id = "water_pump", DisplayName = "Водяной насос", Category = ItemCategory.Farming, WorkbenchTier = 1, BlueprintScrapCost = 50, PlaceKind = "water_pump", CraftCost = Cost(("metal", 160), ("gears", 2), ("hqm", 5)) });
            Reg(new ItemDef { Id = "water_purifier", DisplayName = "Опреснитель воды", Category = ItemCategory.Farming, WorkbenchTier = 1, BlueprintScrapCost = 50, PlaceKind = "water_purifier", CraftCost = Cost(("metal", 130), ("wood", 100), ("cloth", 20)) });
            Reg(new ItemDef { Id = "sprinkler", DisplayName = "Разбрызгиватель", Category = ItemCategory.Farming, WorkbenchTier = 1, BlueprintScrapCost = 40, PlaceKind = "sprinkler", CraftCost = Cost(("metal", 90), ("hqm", 4), ("gears", 1)) });
            Reg(new ItemDef { Id = "corn", DisplayName = "Кукуруза", Category = ItemCategory.Farming, MaxStack = 20 });
            Reg(new ItemDef { Id = "millet", DisplayName = "Пшено", Category = ItemCategory.Farming, MaxStack = 30 });
            Reg(new ItemDef { Id = "pumpkin", DisplayName = "Тыква", Category = ItemCategory.Farming, MaxStack = 20 });
            Reg(new ItemDef { Id = "seed_corn", DisplayName = "Семена кукурузы", Category = ItemCategory.Farming, MaxStack = 30 });
            Reg(new ItemDef { Id = "seed_millet", DisplayName = "Семена пшена", Category = ItemCategory.Farming, MaxStack = 30 });
            Reg(new ItemDef { Id = "seed_pumpkin", DisplayName = "Семена тыквы", Category = ItemCategory.Farming, MaxStack = 30 });

            // Weapons & Raiding Explosives
            Reg(new ItemDef { Id = "bow", DisplayName = "Охотничий лук", Category = ItemCategory.Weapon, MaxDurability = 140, Damage = 44, FireRate = 0.82f, Range = 90, MagazineSize = 1, CraftCost = Cost(("wood", 200), ("cloth", 45)) });
            Reg(new ItemDef { Id = "revolver", DisplayName = "Револьвер", Category = ItemCategory.Weapon, MaxDurability = 180, WorkbenchTier = 1, BlueprintScrapCost = 75, Damage = 38, FireRate = 0.28f, Range = 95, MagazineSize = 8, ReloadTime = 2.1f, AmmoType = "ammo_pistol", CraftCost = Cost(("metal", 130), ("cloth", 30), ("spring", 1), ("scrap", 25)) });
            Reg(new ItemDef { Id = "shotgun", DisplayName = "Дробовик", Category = ItemCategory.Weapon, MaxDurability = 200, WorkbenchTier = 1, BlueprintScrapCost = 125, Damage = 19, Pellets = 7, FireRate = 0.80f, Range = 50, MagazineSize = 6, ReloadTime = 2.6f, Spread = 0.056f, AmmoType = "ammo_buckshot", CraftCost = Cost(("metal", 220), ("hqm", 8), ("gears", 2), ("spring", 2), ("scrap", 60)) });
            Reg(new ItemDef { Id = "smg", DisplayName = "Custom SMG", Category = ItemCategory.Weapon, MaxDurability = 240, WorkbenchTier = 2, BlueprintScrapCost = 150, Damage = 25, FireRate = 0.092f, Range = 98, MagazineSize = 24, ReloadTime = 2.2f, IsAuto = true, AmmoType = "ammo_pistol", CraftCost = Cost(("metal", 260), ("hqm", 16), ("gears", 2), ("spring", 2), ("scrap", 95)) });
            Reg(new ItemDef { Id = "ak47", DisplayName = "Автомат АК-47", Category = ItemCategory.Weapon, MaxDurability = 280, WorkbenchTier = 3, BlueprintScrapCost = 350, Damage = 39, FireRate = 0.112f, Range = 145, MagazineSize = 30, ReloadTime = 2.5f, IsAuto = true, AmmoType = "ammo_rifle", CraftCost = Cost(("metal", 420), ("wood", 140), ("hqm", 50), ("gears", 3), ("spring", 4), ("scrap", 180)) });
            Reg(new ItemDef { Id = "bolt", DisplayName = "Болтовка", Category = ItemCategory.Weapon, MaxDurability = 220, WorkbenchTier = 3, BlueprintScrapCost = 350, Damage = 90, FireRate = 1.22f, Range = 220, MagazineSize = 4, ReloadTime = 2.8f, IsScoped = true, AmmoType = "ammo_rifle", CraftCost = Cost(("metal", 450), ("hqm", 35), ("spring", 3), ("scrap", 180)) });
            Reg(new ItemDef { Id = "rocket_launcher", DisplayName = "Ракетница (RPG)", Category = ItemCategory.Weapon, MaxDurability = 120, WorkbenchTier = 3, BlueprintScrapCost = 400, Damage = 150, FireRate = 1.6f, Range = 150, MagazineSize = 1, ReloadTime = 3.3f, IsRocketLauncher = true, AmmoType = "ammo_rocket", CraftCost = Cost(("metal", 500), ("hqm", 40), ("gears", 6), ("spring", 3)) });
            Reg(new ItemDef { Id = "dynamite", DisplayName = "Связка динамита", Category = ItemCategory.Weapon, MaxStack = 8, WorkbenchTier = 1, BlueprintScrapCost = 125, IsThrowableExplosive = true, RaidDamage = 280, SplashRadius = 4.4f, FuseTime = 3.5f, CraftCost = Cost(("gunpowder", 75), ("cloth", 20), ("metal", 40)) });
            Reg(new ItemDef { Id = "c4raid", DisplayName = "Заряд C4", Category = ItemCategory.Weapon, MaxStack = 5, WorkbenchTier = 3, BlueprintScrapCost = 450, IsThrowableExplosive = true, RaidDamage = 1150, SplashRadius = 6.5f, FuseTime = 4.0f, CraftCost = Cost(("gunpowder", 120), ("hqm", 15), ("gears", 3), ("cloth", 30)) });

            // Rare Oil Rig / Cargo / Airdrop Military Weapons
            Reg(new ItemDef { Id = "m4", DisplayName = "LR-300 (Военная)", Category = ItemCategory.Weapon, MaxDurability = 320, Uncraftable = true, Damage = 37, FireRate = 0.092f, Range = 155, MagazineSize = 30, ReloadTime = 2.3f, IsAuto = true, AmmoType = "ammo_rifle" });
            Reg(new ItemDef { Id = "mp5_mil", DisplayName = "MP5A4 (Военный)", Category = ItemCategory.Weapon, MaxDurability = 300, Uncraftable = true, Damage = 29, FireRate = 0.082f, Range = 115, MagazineSize = 30, ReloadTime = 2.1f, IsAuto = true, AmmoType = "ammo_pistol" });
            Reg(new ItemDef { Id = "m249", DisplayName = "Пулемёт M249", Category = ItemCategory.Weapon, MaxDurability = 420, Uncraftable = true, Damage = 45, FireRate = 0.095f, Range = 170, MagazineSize = 100, ReloadTime = 4.2f, IsAuto = true, AmmoType = "ammo_rifle" });
            Reg(new ItemDef { Id = "l96", DisplayName = "Снайперка L96", Category = ItemCategory.Weapon, MaxDurability = 260, Uncraftable = true, Damage = 115, FireRate = 1.32f, Range = 270, MagazineSize = 5, ReloadTime = 2.9f, IsScoped = true, AmmoType = "ammo_rifle" });

            // Ammo Calibers & Special Variants (Standard / HV / Incendiary / Explosive)
            RegisterAmmoSet("ammo_pistol", "9мм", 1);
            RegisterAmmoSet("ammo_buckshot", "12к", 1);
            RegisterAmmoSet("ammo_rifle", "5.56мм", 2);
            Reg(new ItemDef { Id = "ammo_rocket", DisplayName = "Боевая ракета", Category = ItemCategory.Ammo, MaxStack = 12, WorkbenchTier = 3, RaidDamage = 520, SplashRadius = 5.8f, CraftOutputQty = 2, CraftCost = Cost(("metal", 120), ("gunpowder", 180), ("lowgrade", 30), ("gears", 1)) });
            Reg(new ItemDef { Id = "ammo_rocket_hv", DisplayName = "Ракета HV", Category = ItemCategory.Ammo, MaxStack = 12, WorkbenchTier = 2, AmmoMod = AmmoModType.HighVelocity, RaidDamage = 260, SplashRadius = 4.5f, CraftOutputQty = 2, CraftCost = Cost(("metal", 80), ("gunpowder", 110)) });
            Reg(new ItemDef { Id = "ammo_rocket_inc", DisplayName = "Зажигательная ракета", Category = ItemCategory.Ammo, MaxStack = 12, WorkbenchTier = 3, AmmoMod = AmmoModType.Incendiary, RaidDamage = 360, SplashRadius = 6.2f, CraftOutputQty = 2, CraftCost = Cost(("metal", 90), ("gunpowder", 130), ("lowgrade", 60)) });

            // Wearable Armor (Craftable Tiers + Military Tactical Set)
            Reg(new ItemDef { Id = "burlap_shirt", DisplayName = "Рубашка из мешковины", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Shirt, BulletProtection = 10, MeleeProtection = 12, RadProtection = 6, CraftCost = Cost(("cloth", 30)) });
            Reg(new ItemDef { Id = "burlap_pants", DisplayName = "Штаны из мешковины", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Legs, BulletProtection = 10, MeleeProtection = 12, RadProtection = 6, CraftCost = Cost(("cloth", 30)) });
            Reg(new ItemDef { Id = "wood_helmet", DisplayName = "Деревянный шлем", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Head, BulletProtection = 16, MeleeProtection = 22, RadProtection = 4, CraftCost = Cost(("wood", 180), ("cloth", 15)) });
            Reg(new ItemDef { Id = "wood_chest", DisplayName = "Деревянный нагрудник", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Chest, BulletProtection = 20, MeleeProtection = 26, RadProtection = 5, CraftCost = Cost(("wood", 280), ("cloth", 20)) });
            Reg(new ItemDef { Id = "roadsign_vest", DisplayName = "Дорожная броня", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Chest, WorkbenchTier = 2, BlueprintScrapCost = 125, BulletProtection = 36, MeleeProtection = 34, RadProtection = 10, CraftCost = Cost(("metal", 180), ("leather", 25), ("gears", 1)) });
            Reg(new ItemDef { Id = "metal_facemask", DisplayName = "МВК маска", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Head, WorkbenchTier = 3, BlueprintScrapCost = 250, BulletProtection = 48, MeleeProtection = 44, RadProtection = 12, CraftCost = Cost(("hqm", 15), ("leather", 30)) });
            Reg(new ItemDef { Id = "metal_chestplate", DisplayName = "МВК нагрудник", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Chest, WorkbenchTier = 3, BlueprintScrapCost = 300, BulletProtection = 52, MeleeProtection = 48, RadProtection = 14, CraftCost = Cost(("hqm", 25), ("leather", 40)) });
            Reg(new ItemDef { Id = "hazmat", DisplayName = "Антирад-костюм", Category = ItemCategory.Armor, ArmorSlot = ArmorSlotType.Suit, WorkbenchTier = 2, BulletProtection = 30, MeleeProtection = 28, RadProtection = 95, CraftCost = Cost(("cloth", 90), ("hqm", 12), ("gears", 2), ("metal", 120)) });
            Reg(new ItemDef { Id = "kevlar_helmet", DisplayName = "Тактический шлем", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Head, BulletProtection = 56, MeleeProtection = 52, RadProtection = 20 });
            Reg(new ItemDef { Id = "kevlar_vest", DisplayName = "Тактический бронежилет", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Chest, BulletProtection = 60, MeleeProtection = 55, RadProtection = 22 });
            Reg(new ItemDef { Id = "mil_shirt", DisplayName = "Пустынная кам. рубашка", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Shirt, BulletProtection = 18, MeleeProtection = 20, RadProtection = 14 });
            Reg(new ItemDef { Id = "kevlar_pants", DisplayName = "Пустынные кам. штаны", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Legs, BulletProtection = 34, MeleeProtection = 34, RadProtection = 16 });
            Reg(new ItemDef { Id = "kevlar_boots", DisplayName = "Армейские берцы", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Feet, BulletProtection = 18, MeleeProtection = 22, RadProtection = 12 });
            Reg(new ItemDef { Id = "kevlar_gloves", DisplayName = "Военные перчатки", Category = ItemCategory.Armor, Uncraftable = true, ArmorSlot = ArmorSlotType.Hands, BulletProtection = 15, MeleeProtection = 18, RadProtection = 10 });

            // Car Engine Parts (3 Quality Tiers!)
            Reg(new ItemDef { Id = "car_part_t1", DisplayName = "Деталь двигателя (Ур.1)", Category = ItemCategory.CarPart, MaxStack = 10, WorkbenchTier = 1, CraftCost = Cost(("metal", 80), ("gears", 1)) });
            Reg(new ItemDef { Id = "car_part_t2", DisplayName = "Деталь двигателя (Ур.2)", Category = ItemCategory.CarPart, MaxStack = 10, WorkbenchTier = 2, BlueprintScrapCost = 75, CraftCost = Cost(("metal", 140), ("hqm", 4), ("gears", 2)) });
            Reg(new ItemDef { Id = "car_part_t3", DisplayName = "Деталь двигателя (Ур.3)", Category = ItemCategory.CarPart, MaxStack = 10, WorkbenchTier = 3, BlueprintScrapCost = 150, CraftCost = Cost(("metal", 200), ("hqm", 10), ("gears", 3), ("spring", 2)) });

            // Medical & Food
            Reg(new ItemDef { Id = "bandage", DisplayName = "Бинт", Category = ItemCategory.Medical, MaxStack = 10, CraftCost = Cost(("cloth", 15)) });
            Reg(new ItemDef { Id = "syringe", DisplayName = "Мед. шприц", Category = ItemCategory.Medical, MaxStack = 6, WorkbenchTier = 1, CraftCost = Cost(("cloth", 30), ("metal", 20)) });
            Reg(new ItemDef { Id = "raw_meat", DisplayName = "Сырое мясо", Category = ItemCategory.Medical, MaxStack = 20 });
            Reg(new ItemDef { Id = "cooked_meat", DisplayName = "Жареное мясо", Category = ItemCategory.Medical, MaxStack = 20 });
            Reg(new ItemDef { Id = "canned_food", DisplayName = "Консервы", Category = ItemCategory.Medical, MaxStack = 10 });
            Reg(new ItemDef { Id = "water_bottle", DisplayName = "Бутылка воды", Category = ItemCategory.Medical, MaxStack = 10 });
        }

        public static Dictionary<string, int> GetRecycleOutput(string itemId)
        {
            var res = new Dictionary<string, int>();
            if (string.IsNullOrEmpty(itemId)) return res;
            switch (itemId)
            {
                case "gears":      res["scrap"] = 10; res["metal"] = 25; return res;
                case "spring":     res["scrap"] = 10; res["hqm"]   = 2;  return res;
                case "tech_trash": res["scrap"] = 20; res["hqm"]   = 3;  return res;
                case "car_part_t1": res["metal"] = 40; res["scrap"] = 5; return res;
                case "car_part_t2": res["metal"] = 70; res["hqm"] = 2; res["scrap"] = 12; return res;
                case "car_part_t3": res["metal"] = 100; res["hqm"] = 5; res["scrap"] = 25; return res;
            }
            var def = Get(itemId);
            if (def == null) return res;
            if (def.CraftCost != null && def.CraftCost.Count > 0)
            {
                foreach (var kv in def.CraftCost)
                    res[kv.Key] = Mathf.Max(1, kv.Value / 2);
                if (!res.ContainsKey("scrap")) res["scrap"] = Mathf.Max(5, def.WorkbenchTier * 15);
            }
            else if (def.Uncraftable)
            {
                res["scrap"] = 35; res["hqm"] = 8; res["metal"] = 100;
            }
            return res;
        }

        private static void RegisterAmmoSet(string baseId, string caliber, int baseWb)
        {
            Reg(new ItemDef { Id = baseId, DisplayName = $"Патроны {caliber}", Category = ItemCategory.Ammo, MaxStack = 128, WorkbenchTier = baseWb, AmmoMod = AmmoModType.Standard, CraftOutputQty = 16, CraftCost = Cost(("metal", 30), ("gunpowder", 25)) });
            Reg(new ItemDef { Id = baseId + "_hv", DisplayName = $"Патроны {caliber} HV", Category = ItemCategory.Ammo, MaxStack = 128, WorkbenchTier = baseWb + 1, AmmoMod = AmmoModType.HighVelocity, DamageMult = 1.15f, RangeMult = 1.45f, CraftOutputQty = 12, CraftCost = Cost(("metal", 35), ("gunpowder", 40)) });
            Reg(new ItemDef { Id = baseId + "_inc", DisplayName = $"Зажигательные {caliber}", Category = ItemCategory.Ammo, MaxStack = 128, WorkbenchTier = baseWb + 1, AmmoMod = AmmoModType.Incendiary, DamageMult = 1.25f, RaidDamage = 6, CraftOutputQty = 12, CraftCost = Cost(("metal", 35), ("gunpowder", 45), ("lowgrade", 15)) });
            Reg(new ItemDef { Id = baseId + "_exp", DisplayName = $"Разрывные {caliber}", Category = ItemCategory.Ammo, MaxStack = 128, WorkbenchTier = 3, AmmoMod = AmmoModType.Explosive, DamageMult = 1.35f, RaidDamage = 18, CraftOutputQty = 10, CraftCost = Cost(("metal", 40), ("gunpowder", 70), ("sulfur", 30)) });
        }

        public static Dictionary<string, int> GetRepairCost(string itemId, float missingFraction)
        {
            var def = Get(itemId);
            if (def == null || def.MaxDurability <= 0) return null;
            float f = Mathf.Clamp(missingFraction, 0.18f, 1f) * 0.45f;
            var res = new Dictionary<string, int>();
            if (def.Id == "rock") { res["stone"] = Mathf.Max(10, Mathf.RoundToInt(30 * f)); return res; }
            if (def.Uncraftable)
            {
                res["metal"] = Mathf.Max(30, Mathf.RoundToInt(160 * f));
                res["hqm"] = Mathf.Max(4, Mathf.RoundToInt(24 * f));
                return res;
            }
            foreach (var kv in def.CraftCost)
            {
                if (kv.Key == "scrap" || kv.Key == "gears" || kv.Key == "spring" || kv.Key == "tech_trash" || kv.Key == "lowgrade") continue;
                res[kv.Key] = Mathf.Max(2, Mathf.RoundToInt(kv.Value * f));
            }
            if (res.Count == 0) res["metal"] = Mathf.Max(15, Mathf.RoundToInt(60 * f));
            return res;
        }

        private static void Reg(ItemDef d) => _items[d.Id] = d;
        private static Dictionary<string, int> Cost(params (string k, int v)[] pairs)
        {
            var d = new Dictionary<string, int>();
            foreach (var p in pairs) d[p.k] = p.v;
            return d;
        }
    }
}
