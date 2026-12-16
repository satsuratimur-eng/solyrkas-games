using System;
using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Combat;
using RustIsland.Building;
using RustIsland.Systems;
using RustIsland.AI;

namespace RustIsland.UI
{
    /// <summary>
    /// Full Rust Island 3D HUD & Interactive UI Suite:
    /// - Clean PhotoReal Gameplay HUD (Top Compass, 6-Slot Hotbar, Health/Hunger/Thirst/Rad, Ammo/Variant, [E] & Build Hints, FPS)
    /// - [Tab] Full Inventory + 7 Wearable Armor Slots + Categorized Crafting + Blueprint Research (Scrap)
    /// - Split Loot UI ([E] Crates / Airdrop / Death Bag), Furnace/Campfire, Recycler, Repair Bench, Outpost Vending Shops
    /// - Modular Car Hood (T1-T3 Parts + Fuel), Code Lock Keypad, Auto-Turret Weapon Config, Hammer Upgrade Wheel
    /// - [M] Full Island Map (16 Asphalt Highways + Ring Road + 10 RTs + Outpost + Oil Rig + Live Cargo/Heli/Airdrop + Teammates)
    /// - [P] Teams Manager, Death/Respawn Screen, [F8] Admin Panel (code never displayed in UI!)
    /// </summary>
    public class RustIslandHUD : MonoBehaviour
    {
        public FirstPersonController FpsController;
        public PlayerVitals Vitals;
        public InventoryAndDurability Inventory;
        public WeaponAndToolController WeaponController;
        public BuildingSystem Building;
        public InteractiveBuildingController BuildController;

        private bool _showInventory;
        private bool _showMap;
        private bool _showPause;
        private bool _showAdmin;
        private bool _showTeam;
        private bool _adminUnlocked;
        private string _adminCodeInput = "";
        private string _toastText = "";
        private float _toastTimer;
        private Vector2 _craftScroll;
        private Vector2 _shopScroll;
        private Vector2 _adminScroll;
        private int _craftCategoryFilter = -1; // -1 = All

        // Interactive Station Modals
        private LootContainer _activeLoot;
        private FurnaceAndCampfire _activeFurnace;
        private RecyclerStation _activeRecycler;
        private OutpostVendingMachine _activeShop;
        private bool _showRepairBench;
        private BuildingPiece _activeCodeLock;
        private string _codeLockInput = "";
        private RustModularCar _activeCarHood;
        private ElectricNode _activeTurret;
        private BuildingPiece _activeHammerTarget;
        private bool _showDeathScreen;
        private string _deathKiller = "";

        // Team Roster (synced to Map & Auto-Turrets)
        public readonly List<string> TeamMembers = new List<string>();
        private string _newMateName = "";

        private Texture2D _whiteTex;
        private float _fpsSmooth = 60f;
        private GUIStyle _centerLabel;
        private GUIStyle _smallLabel;
        private GUIStyle _fpsStyle;
        private GUIStyle _titleStyle;

        private void Awake()
        {
            _whiteTex = new Texture2D(1, 1);
            _whiteTex.SetPixel(0, 0, Color.white);
            _whiteTex.Apply();
        }

        private void Start()
        {
            if (BuildController == null) BuildController = GetComponent<InteractiveBuildingController>();
        }

        private void EnsureStyles()
        {
            if (_centerLabel != null) return;
            _centerLabel = new GUIStyle(GUI.skin.label)
            {
                alignment = TextAnchor.MiddleCenter,
                fontSize = 12,
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(0.95f, 0.96f, 0.98f, 0.94f) }
            };
            _smallLabel = new GUIStyle(GUI.skin.label)
            {
                fontSize = 11,
                normal = { textColor = new Color(0.92f, 0.94f, 0.96f, 0.90f) }
            };
            _fpsStyle = new GUIStyle(GUI.skin.label)
            {
                alignment = TextAnchor.LowerRight,
                fontSize = 13,
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(0.45f, 0.95f, 0.35f, 0.92f) }
            };
            _titleStyle = new GUIStyle(GUI.skin.label)
            {
                fontSize = 14,
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(1f, 0.85f, 0.42f, 0.98f) }
            };
        }

        public void ShowToast(string msg, float sec = 3.2f)
        {
            _toastText = msg;
            _toastTimer = sec;
        }

        // ==================== PUBLIC MODAL OPENERS ====================

        public void CloseAllModals()
        {
            _showInventory = _showMap = _showPause = _showAdmin = _showTeam = _showRepairBench = false;
            _activeLoot = null;
            _activeFurnace = null;
            _activeRecycler = null;
            _activeShop = null;
            _activeCodeLock = null;
            _activeCarHood = null;
            _activeTurret = null;
            _activeHammerTarget = null;
            SyncCursor();
        }

        public void OpenLootContainer(LootContainer lc) { CloseAllModals(); _activeLoot = lc; SyncCursor(); }
        public void OpenFurnace(FurnaceAndCampfire f)   { CloseAllModals(); _activeFurnace = f; SyncCursor(); }
        public void OpenRecycler(RecyclerStation r)     { CloseAllModals(); _activeRecycler = r; SyncCursor(); }
        public void OpenShop(OutpostVendingMachine s)   { CloseAllModals(); _activeShop = s; SyncCursor(); }
        public void OpenRepairBench()                   { CloseAllModals(); _showRepairBench = true; SyncCursor(); }
        public void OpenCodeLock(BuildingPiece bp)      { CloseAllModals(); _activeCodeLock = bp; _codeLockInput = ""; SyncCursor(); }
        public void OpenCarHood(RustModularCar car)     { CloseAllModals(); _activeCarHood = car; SyncCursor(); }
        public void OpenTurretConfig(ElectricNode tur)  { CloseAllModals(); _activeTurret = tur; SyncCursor(); }
        public void OpenHammerUpgrade(BuildingPiece bp) { CloseAllModals(); _activeHammerTarget = bp; SyncCursor(); }
        public void OpenDeathScreen(string killer)      { CloseAllModals(); _showDeathScreen = true; _deathKiller = killer; SyncCursor(); }

        private bool AnyMenuOpen =>
            _showInventory || _showMap || _showPause || _showAdmin || _showTeam || _showRepairBench || _showDeathScreen
            || _activeLoot != null || _activeFurnace != null || _activeRecycler != null || _activeShop != null
            || _activeCodeLock != null || _activeCarHood != null || _activeTurret != null || _activeHammerTarget != null;

        private void SyncCursor()
        {
            bool open = AnyMenuOpen;
            if (FpsController != null) FpsController.ControlsLocked = open;
            Cursor.lockState = open ? CursorLockMode.None : CursorLockMode.Locked;
            Cursor.visible = open;
        }

        private void Update()
        {
            if (Time.unscaledDeltaTime > 0.0001f)
                _fpsSmooth = Mathf.Lerp(_fpsSmooth, 1f / Time.unscaledDeltaTime, 0.08f);
            if (_toastTimer > 0f) _toastTimer -= Time.deltaTime;

            if (_showDeathScreen) return;

            if (Input.GetKeyDown(KeyCode.Tab))
            {
                bool next = !_showInventory;
                CloseAllModals();
                _showInventory = next;
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.M))
            {
                bool next = !_showMap;
                CloseAllModals();
                _showMap = next;
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.P))
            {
                bool next = !_showTeam;
                CloseAllModals();
                _showTeam = next;
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.F8))
            {
                bool next = !_showAdmin;
                CloseAllModals();
                _showAdmin = next;
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (AnyMenuOpen && !_showPause) CloseAllModals();
                else { _showPause = !_showPause; SyncCursor(); }
            }

            if (!AnyMenuOpen && Inventory != null)
            {
                for (int i = 0; i < 6; i++)
                    if (Input.GetKeyDown(KeyCode.Alpha1 + i)) Inventory.ActiveHotbarIndex = i;
            }
        }

        private void OnGUI()
        {
            EnsureStyles();
            DrawRustCompass();
            DrawRustHotbarAndVitals();
            DrawFpsAndInfo();

            if (!AnyMenuOpen)
            {
                DrawCrosshair();
                DrawCenterPrompts();
            }
            if (_toastTimer > 0f && !string.IsNullOrEmpty(_toastText)) DrawToast();

            if (_showDeathScreen) DrawDeathModal();
            else if (_showInventory) DrawInventoryAndCraft();
            else if (_showMap) DrawIslandMap();
            else if (_showTeam) DrawTeamModal();
            else if (_showPause) DrawPauseMenu();
            else if (_showAdmin) DrawAdminModal();
            else if (_activeLoot != null) DrawSplitLootModal();
            else if (_activeFurnace != null) DrawFurnaceModal();
            else if (_activeRecycler != null) DrawRecyclerModal();
            else if (_activeShop != null) DrawShopModal();
            else if (_showRepairBench) DrawRepairBenchModal();
            else if (_activeCodeLock != null) DrawCodeLockModal();
            else if (_activeCarHood != null) DrawCarHoodModal();
            else if (_activeTurret != null) DrawTurretModal();
            else if (_activeHammerTarget != null) DrawHammerUpgradeModal();
        }

        // ==================== CLEAN PHOTOREAL GAMEPLAY HUD ====================

        private void DrawRect(Rect r, Color c)
        {
            Color prev = GUI.color;
            GUI.color = c;
            GUI.DrawTexture(r, _whiteTex);
            GUI.color = prev;
        }

        private void DrawCrosshair()
        {
            float cx = Screen.width * 0.5f, cy = Screen.height * 0.5f;
            DrawRect(new Rect(cx - 1.5f, cy - 1.5f, 3f, 3f), new Color(1f, 1f, 1f, 0.78f));
        }

        private void DrawCenterPrompts()
        {
            float cx = Screen.width * 0.5f, cy = Screen.height * 0.5f;
            string prompt = WorldGameplayDirector.Instance != null ? WorldGameplayDirector.Instance.CurrentPromptText : "";
            if (!string.IsNullOrEmpty(prompt))
            {
                Rect r = new Rect(cx - 210f, cy + 28f, 420f, 28f);
                DrawRect(r, new Color(0.05f, 0.07f, 0.10f, 0.78f));
                GUI.Label(r, prompt, _centerLabel);
            }
            if (BuildController != null && !string.IsNullOrEmpty(BuildController.ActiveBuildHint))
            {
                Rect r = new Rect(cx - 310f, Screen.height - 134f, 620f, 24f);
                DrawRect(r, new Color(0.06f, 0.12f, 0.18f, 0.80f));
                GUI.Label(r, BuildController.ActiveBuildHint, _centerLabel);
            }
            if (Vitals != null && Vitals.Radiation > 4f)
            {
                Rect r = new Rect(cx - 120f, 44f, 240f, 24f);
                DrawRect(r, new Color(0.80f, 0.62f, 0.08f, 0.86f));
                GUI.Label(r, $"РАДИАЦИЯ: {Mathf.RoundToInt(Vitals.Radiation)} RAD", _centerLabel);
            }
            if (FpsController != null && WorldConfigAndMonuments.IsInSafeZone(FpsController.transform.position))
            {
                Rect r = new Rect(Screen.width - 210f, 12f, 198f, 24f);
                DrawRect(r, new Color(0.14f, 0.56f, 0.24f, 0.86f));
                GUI.Label(r, "МИРНАЯ ЗОНА: АВАНПОСТ", _centerLabel);
            }
        }

        private void DrawRustCompass()
        {
            float w = 440f, cx = Screen.width * 0.5f, y = 10f;
            DrawRect(new Rect(cx - w * 0.5f, y, w, 24f), new Color(0.05f, 0.07f, 0.09f, 0.28f));

            float yaw = FpsController != null ? FpsController.transform.eulerAngles.y : 0f;
            string[] cardinals = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
            for (int i = 0; i < 8; i++)
            {
                float diff = Mathf.DeltaAngle(yaw, i * 45f);
                if (Mathf.Abs(diff) <= 75f)
                {
                    float tx = cx + (diff / 75f) * (w * 0.46f);
                    DrawRect(new Rect(tx - 0.5f, y + 2f, 1f, 5f), new Color(1f, 1f, 1f, 0.65f));
                    GUI.Label(new Rect(tx - 16f, y + 5f, 32f, 18f), cardinals[i], _centerLabel);
                }
            }
            DrawRect(new Rect(cx - 1f, y + 22f, 2f, 5f), new Color(1f, 0.85f, 0.35f, 0.9f));
        }

        private void DrawRustHotbarAndVitals()
        {
            if (Inventory == null) return;
            int slots = Inventory.Hotbar.Length;
            float sw = 74f, sh = 74f, gap = 5f;
            float totalW = slots * sw + (slots - 1) * gap;
            float sx = (Screen.width - totalW) * 0.5f;
            float sy = Screen.height - sh - 16f;

            if (Vitals != null)
            {
                float barY = sy - 16f, barH = 10f;
                float hpW = totalW * 0.48f, foodW = totalW * 0.24f, waterW = totalW - hpW - foodW - 10f;
                DrawVitalStrip(new Rect(sx, barY, hpW, barH), Vitals.Health / Vitals.MaxHealth, new Color(0.42f, 0.76f, 0.26f, 0.92f));
                DrawVitalStrip(new Rect(sx + hpW + 5f, barY, foodW, barH), Vitals.Hunger / 100f, new Color(0.84f, 0.48f, 0.16f, 0.92f));
                DrawVitalStrip(new Rect(sx + hpW + foodW + 10f, barY, waterW, barH), Vitals.Thirst / 100f, new Color(0.24f, 0.66f, 0.88f, 0.92f));
            }

            for (int i = 0; i < slots; i++)
            {
                Rect r = new Rect(sx + i * (sw + gap), sy, sw, sh);
                bool active = i == Inventory.ActiveHotbarIndex;
                DrawRect(r, active ? new Color(0.22f, 0.45f, 0.66f, 0.62f) : new Color(0.12f, 0.13f, 0.14f, 0.54f));
                if (active)
                {
                    DrawRect(new Rect(r.x, r.y, r.width, 2f), new Color(0.45f, 0.78f, 1f, 0.85f));
                    DrawRect(new Rect(r.x, r.y + r.height - 2f, r.width, 2f), new Color(0.45f, 0.78f, 1f, 0.85f));
                }

                var st = Inventory.Hotbar[i];
                GUI.Label(new Rect(r.x + 5, r.y + 3, 22, 16), $"{i + 1}", _smallLabel);
                if (st != null && !st.IsEmpty)
                {
                    var def = RustItemDatabase.Get(st.ItemId);
                    GUI.Label(new Rect(r.x + 4, r.y + 18, sw - 8, 34), def?.DisplayName ?? st.ItemId, _centerLabel);
                    if (def != null && def.MagazineSize > 0 && def.Id != "bow")
                        GUI.Label(new Rect(r.x + 4, r.y + sh - 20, sw - 8, 16), $"{st.LoadedAmmo}/{def.MagazineSize}", _smallLabel);
                    else if (st.Quantity > 1)
                        GUI.Label(new Rect(r.x + 4, r.y + sh - 20, sw - 8, 16), $"x{st.Quantity}", _smallLabel);

                    if (st.MaxDurability > 0f)
                    {
                        float dur = Mathf.Clamp01(st.Durability / st.MaxDurability);
                        DrawRect(new Rect(r.x + 4, r.y + sh - 6, (sw - 8) * dur, 3f), dur > 0.3f ? new Color(0.45f, 0.85f, 0.32f) : Color.red);
                    }
                }
            }

            // Loaded Firearm Ammo / Reload Indicator on bottom-right above FPS
            var cur = Inventory.ActiveSlot;
            if (cur != null && !cur.IsEmpty)
            {
                var def = RustItemDatabase.Get(cur.ItemId);
                if (def != null && def.MagazineSize > 0 && def.Id != "bow")
                {
                    string ammoId = string.IsNullOrEmpty(cur.LoadedAmmoId) ? def.AmmoType : cur.LoadedAmmoId;
                    int reserve = Inventory.CountItem(ammoId);
                    string ammoName = RustItemDatabase.Get(ammoId)?.DisplayName ?? ammoId;
                    Rect ar = new Rect(Screen.width - 255f, Screen.height - 84f, 240f, 46f);
                    DrawRect(ar, new Color(0.06f, 0.08f, 0.10f, 0.68f));
                    string line1 = (WeaponController != null && WeaponController.IsReloading) ? "ПЕРЕЗАРЯДКА..." : $"{cur.LoadedAmmo} / {def.MagazineSize}  (запас: {reserve})";
                    GUI.Label(new Rect(ar.x + 10, ar.y + 4, 220, 20), line1, _titleStyle);
                    GUI.Label(new Rect(ar.x + 10, ar.y + 24, 220, 18), $"[T] {ammoName}", _smallLabel);
                }
            }
        }

        private void DrawVitalStrip(Rect r, float pct, Color col)
        {
            DrawRect(r, new Color(0.08f, 0.10f, 0.12f, 0.62f));
            DrawRect(new Rect(r.x + 1, r.y + 1, (r.width - 2) * Mathf.Clamp01(pct), r.height - 2), col);
        }

        private void DrawFpsAndInfo()
        {
            GUI.Label(new Rect(Screen.width - 130f, Screen.height - 30f, 118f, 22f), $"{Mathf.RoundToInt(_fpsSmooth)} FPS", _fpsStyle);
            GUI.Label(new Rect(12f, Screen.height - 26f, 560f, 20f),
                "Tab Инвентарь/Крафт • E Взаимодействие • M Карта • P Команда • R Перезарядка • T Патроны • F8 Админ", _smallLabel);
        }

        private void DrawToast()
        {
            float w = 520f;
            Rect r = new Rect((Screen.width - w) * 0.5f, 46f, w, 30f);
            DrawRect(r, new Color(0.75f, 0.24f, 0.14f, 0.92f));
            GUI.Label(r, _toastText, _centerLabel);
        }

        // ==================== [TAB] INVENTORY + 7 ARMOR SLOTS + CRAFTING & BLUEPRINTS ====================

        private void DrawInventoryAndCraft()
        {
            Rect p = new Rect(Screen.width * 0.5f - 480f, Screen.height * 0.5f - 300f, 960f, 600f);
            DrawRect(p, new Color(0.06f, 0.08f, 0.10f, 0.95f));
            int wbTier = WorldGameplayDirector.Instance != null ? WorldGameplayDirector.Instance.NearbyWorkbenchTier : 0;
            bool engBench = WorldGameplayDirector.Instance != null && WorldGameplayDirector.Instance.NearEngineeringBench;
            GUI.Label(new Rect(p.x + 16, p.y + 10, 620, 26),
                $"ИНВЕНТАРЬ, БРОНЯ И КРАФТ  |  Скрап: {Inventory.CountItem("scrap")}  |  Верстак: Ур.{wbTier}{(engBench ? " + Инж." : "")}", _titleStyle);
            if (GUI.Button(new Rect(p.x + p.width - 96, p.y + 8, 82, 24), "Закрыть")) CloseAllModals();

            // Left Column: 7 Wearable Armor Slots + Protection Stats
            float ax = p.x + 16f, ay = p.y + 44f;
            GUI.Label(new Rect(ax, ay, 190, 20), "ОДЕЖДА И БРОНЯ (7 слотов):", _smallLabel);
            ArmorSlotType[] slots = { ArmorSlotType.Head, ArmorSlotType.Shirt, ArmorSlotType.Chest, ArmorSlotType.Legs, ArmorSlotType.Feet, ArmorSlotType.Hands, ArmorSlotType.Suit };
            string[] slotNames = { "Голова", "Рубашка", "Бронежилет", "Штаны", "Обувь", "Перчатки", "Костюм" };
            for (int i = 0; i < slots.Length; i++)
            {
                Rect r = new Rect(ax, ay + 24 + i * 38, 178, 34);
                Inventory.Armor.TryGetValue(slots[i], out var worn);
                string label = worn != null && !worn.IsEmpty ? (RustItemDatabase.Get(worn.ItemId)?.DisplayName ?? worn.ItemId) : $"[{slotNames[i]} — пусто]";
                if (GUI.Button(r, label) && worn != null) Inventory.UnequipArmor(slots[i]);
            }
            GUI.Label(new Rect(ax, ay + 298, 185, 76),
                $"Защита от пуль: {Mathf.RoundToInt(Inventory.GetTotalBulletProtection())}%\n" +
                $"Защита ближн.: {Mathf.RoundToInt(Inventory.GetTotalMeleeProtection())}%\n" +
                $"От радиации: {Mathf.RoundToInt(Inventory.GetTotalRadProtection())}%", _smallLabel);

            // Middle Column: 24 Backpack Slots (click: Equip armor / Consume food-meds / Move to Hotbar!)
            float gx = p.x + 206f, gy = p.y + 44f;
            GUI.Label(new Rect(gx, gy, 320, 20), "РЮКЗАК (клик: надеть / съесть / в слот):", _smallLabel);
            for (int i = 0; i < Inventory.Backpack.Length; i++)
            {
                int col = i % 4, row = i / 4;
                Rect r = new Rect(gx + col * 74, gy + 24 + row * 74, 70, 70);
                DrawRect(r, new Color(0.14f, 0.17f, 0.22f, 0.92f));
                var st = Inventory.Backpack[i];
                if (st != null && !st.IsEmpty)
                {
                    var def = RustItemDatabase.Get(st.ItemId);
                    string txt = $"{def?.DisplayName ?? st.ItemId}\nx{st.Quantity}";
                    if (GUI.Button(r, txt))
                    {
                        if (def != null && def.ArmorSlot != ArmorSlotType.None)
                        {
                            Inventory.TryEquipArmor(Inventory.Backpack, i);
                            ShowToast($"Надето: {def.DisplayName}");
                        }
                        else if (!Inventory.TryConsumeItem(Inventory.Backpack, i, Vitals))
                        {
                            Inventory.MoveBackpackToHotbar(i);
                        }
                    }
                }
            }

            // Right Column: Categorized Crafting + Workbench Blueprint Research (Scrap)
            float cx = p.x + 516f, cy = p.y + 44f;
            string[] catLabels = { "Всё", "Инстр.", "Стройка", "Оружие", "Патроны", "Броня", "Электр.", "Ферма" };
            int[] catIds = { -1, (int)ItemCategory.Tool, (int)ItemCategory.Build, (int)ItemCategory.Weapon, (int)ItemCategory.Ammo, (int)ItemCategory.Armor, (int)ItemCategory.Electricity, (int)ItemCategory.Farming };
            for (int ci = 0; ci < catLabels.Length; ci++)
            {
                if (GUI.Button(new Rect(cx + (ci % 4) * 106, cy + (ci / 4) * 26, 102, 24), catLabels[ci]))
                    _craftCategoryFilter = catIds[ci];
            }

            var craftList = new List<ItemDef>();
            foreach (var kv in RustItemDatabase.All)
            {
                var d = kv.Value;
                if (d.Uncraftable || d.CraftCost == null || d.CraftCost.Count == 0) continue;
                if (_craftCategoryFilter >= 0)
                {
                    bool match = (int)d.Category == _craftCategoryFilter
                        || (_craftCategoryFilter == (int)ItemCategory.Build && (d.Category == ItemCategory.Door || d.Category == ItemCategory.WindowItem || d.Category == ItemCategory.Deployable));
                    if (!match) continue;
                }
                craftList.Add(d);
            }

            Rect craftArea = new Rect(cx, cy + 58, 428f, 480f);
            _craftScroll = GUI.BeginScrollView(craftArea, _craftScroll, new Rect(0, 0, 408, craftList.Count * 52));
            for (int i = 0; i < craftList.Count; i++)
            {
                var def = craftList[i];
                Rect row = new Rect(0, i * 52, 404, 48);
                DrawRect(row, new Color(0.11f, 0.14f, 0.19f, 0.96f));
                bool needBp = def.BlueprintScrapCost > 0 && !Inventory.UnlockedBlueprints.Contains(def.Id);
                string reqTag = def.EngineeringBenchOnly ? "[Инж.В]" : (def.WorkbenchTier > 0 ? $"[В{def.WorkbenchTier}]" : "");
                GUI.Label(new Rect(8, row.y + 2, 265, 22), $"{def.DisplayName} {reqTag}", _smallLabel);
                GUI.Label(new Rect(8, row.y + 22, 265, 22), FormatCost(def.CraftCost), _smallLabel);

                if (needBp)
                {
                    if (GUI.Button(new Rect(276, row.y + 9, 122, 30), $"Изучить ({def.BlueprintScrapCost})"))
                    {
                        if (Inventory.TryResearchBlueprint(def.Id)) ShowToast($"Чертеж изучен: {def.DisplayName}!");
                        else ShowToast($"Нужно {def.BlueprintScrapCost} скрапа для изучения!");
                    }
                }
                else
                {
                    if (GUI.Button(new Rect(288, row.y + 9, 110, 30), "Скрафтить"))
                    {
                        if (Inventory.TryCraft(def.Id, wbTier, engBench))
                        {
                            RealisticAudioManager.Instance?.Play2D("build_place", 0.55f);
                            ShowToast($"Скрафчено: {def.DisplayName}");
                        }
                        else if (def.EngineeringBenchOnly && !engBench) ShowToast("Подойдите к Инженерному верстаку!");
                        else if (def.WorkbenchTier > wbTier) ShowToast($"Нужен Верстак Уровня {def.WorkbenchTier}!");
                        else ShowToast("Недостаточно ресурсов для крафта!");
                    }
                }
            }
            GUI.EndScrollView();
        }

        private string FormatCost(Dictionary<string, int> cost)
        {
            var parts = new List<string>();
            foreach (var kv in cost)
                parts.Add($"{RustItemDatabase.Get(kv.Key)?.DisplayName ?? kv.Key}: {kv.Value}");
            return string.Join(", ", parts);
        }

        // ==================== SPLIT LOOT, FURNACE, RECYCLER, SHOP, REPAIR, CAR, TURRET, LOCK, HAMMER ====================

        private void DrawSplitLootModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 260f, Screen.height * 0.5f - 190f, 520f, 380f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.11f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 360, 26), _activeLoot.DisplayName, _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            for (int i = 0; i < _activeLoot.Items.Length; i++)
            {
                int col = i % 6, row = i / 6;
                Rect sr = new Rect(r.x + 16 + col * 81, r.y + 48 + row * 81, 76, 76);
                DrawRect(sr, new Color(0.14f, 0.17f, 0.22f, 0.95f));
                var st = _activeLoot.Items[i];
                if (st != null && !st.IsEmpty)
                {
                    string lbl = $"{RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId}\nx{st.Quantity}";
                    if (GUI.Button(sr, lbl))
                    {
                        int rem = Inventory.AddItem(st.ItemId, st.Quantity, true);
                        if (rem <= 0) _activeLoot.Items[i] = null;
                        else st.Quantity = rem;
                        RealisticAudioManager.Instance?.Play2D("clipin", 0.5f);
                    }
                }
            }

            if (GUI.Button(new Rect(r.x + 16, r.y + r.height - 46, 220, 34), "Забрать всё в инвентарь"))
            {
                for (int i = 0; i < _activeLoot.Items.Length; i++)
                {
                    var st = _activeLoot.Items[i];
                    if (st != null && !st.IsEmpty)
                    {
                        int rem = Inventory.AddItem(st.ItemId, st.Quantity, true);
                        if (rem <= 0) _activeLoot.Items[i] = null;
                        else st.Quantity = rem;
                    }
                }
                RealisticAudioManager.Instance?.Play2D("clipin", 0.65f);
                CloseAllModals();
            }
        }

        private void DrawFurnaceModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 270f, Screen.height * 0.5f - 210f, 540f, 420f);
            DrawRect(r, new Color(0.08f, 0.06f, 0.05f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 340, 26), _activeFurnace.IsFurnace ? "ПЕЧЬ (ПЕРЕПЛАВКА РУД)" : "КОСТЁР (ГОТОВКА МЯСА)", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            // Quick-load buttons
            string[] loadIds = _activeFurnace.IsFurnace ? new[] { "wood", "metal_ore", "sulfur_ore", "hqm_ore", "raw_meat" } : new[] { "wood", "raw_meat" };
            for (int i = 0; i < loadIds.Length; i++)
            {
                string id = loadIds[i];
                int have = Inventory.CountItem(id);
                if (GUI.Button(new Rect(r.x + 16 + i * 102, r.y + 46, 98, 34), $"+{RustItemDatabase.Get(id)?.DisplayName}\n({have})"))
                {
                    int put = Mathf.Min(have, 50);
                    if (put > 0 && Inventory.ConsumeItem(id, put))
                    {
                        for (int s = 0; s < _activeFurnace.Slots.Length; s++)
                        {
                            if (_activeFurnace.Slots[s] != null && _activeFurnace.Slots[s].ItemId == id) { _activeFurnace.Slots[s].Quantity += put; break; }
                            if (_activeFurnace.Slots[s] == null || _activeFurnace.Slots[s].IsEmpty) { _activeFurnace.Slots[s] = ItemSlot.Create(id, put); break; }
                        }
                    }
                }
            }

            GUI.Label(new Rect(r.x + 16, r.y + 92, 400, 22), "Содержимое (клик — забрать в инвентарь):", _smallLabel);
            for (int i = 0; i < _activeFurnace.Slots.Length; i++)
            {
                int col = i % 5, row = i / 5;
                Rect sr = new Rect(r.x + 16 + col * 102, r.y + 118 + row * 78, 96, 72);
                DrawRect(sr, new Color(0.16f, 0.12f, 0.10f, 0.95f));
                var st = _activeFurnace.Slots[i];
                if (st != null && !st.IsEmpty)
                {
                    if (GUI.Button(sr, $"{RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId}\nx{st.Quantity}"))
                    {
                        Inventory.AddItem(st.ItemId, st.Quantity);
                        _activeFurnace.Slots[i] = null;
                    }
                }
            }

            if (GUI.Button(new Rect(r.x + 16, r.y + r.height - 50, 220, 36), _activeFurnace.IsLit ? "ПОТУШИТЬ ОГОНЬ" : "РАЗЖЕЧЬ ОГОНЬ"))
                _activeFurnace.SetLit(!_activeFurnace.IsLit);
        }

        private void DrawRecyclerModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 280f, Screen.height * 0.5f - 220f, 560f, 440f);
            DrawRect(r, new Color(0.08f, 0.08f, 0.06f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 340, 26), "ПЕРЕРАБОТЧИК (СКРАП / МЕТАЛЛ / МВК)", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            GUI.Label(new Rect(r.x + 16, r.y + 44, 420, 20), "Загрузить компоненты:", _smallLabel);
            string[] recIds = { "gears", "spring", "tech_trash", "car_part_t1", "car_part_t2", "car_part_t3" };
            for (int i = 0; i < recIds.Length; i++)
            {
                string id = recIds[i];
                int have = Inventory.CountItem(id);
                if (GUI.Button(new Rect(r.x + 16 + (i % 3) * 176, r.y + 68 + (i / 3) * 34, 170, 30), $"+ {RustItemDatabase.Get(id)?.DisplayName} ({have})"))
                {
                    if (have > 0 && Inventory.ConsumeItem(id, 1))
                    {
                        for (int s = 0; s < _activeRecycler.InputSlots.Length; s++)
                        {
                            if (_activeRecycler.InputSlots[s] != null && _activeRecycler.InputSlots[s].ItemId == id) { _activeRecycler.InputSlots[s].Quantity++; break; }
                            if (_activeRecycler.InputSlots[s] == null || _activeRecycler.InputSlots[s].IsEmpty) { _activeRecycler.InputSlots[s] = ItemSlot.Create(id, 1); break; }
                        }
                    }
                }
            }

            GUI.Label(new Rect(r.x + 16, r.y + 146, 300, 20), "Выход (клик — забрать):", _smallLabel);
            for (int i = 0; i < _activeRecycler.OutputSlots.Length; i++)
            {
                Rect sr = new Rect(r.x + 16 + i * 88, r.y + 172, 82, 74);
                DrawRect(sr, new Color(0.14f, 0.18f, 0.14f, 0.95f));
                var st = _activeRecycler.OutputSlots[i];
                if (st != null && !st.IsEmpty)
                {
                    if (GUI.Button(sr, $"{RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId}\nx{st.Quantity}"))
                    {
                        Inventory.AddItem(st.ItemId, st.Quantity);
                        _activeRecycler.OutputSlots[i] = null;
                    }
                }
            }

            if (GUI.Button(new Rect(r.x + 16, r.y + r.height - 52, 240, 38), _activeRecycler.IsRunning ? "ОСТАНОВИТЬ" : "ЗАПУСТИТЬ ПЕРЕРАБОТКУ"))
                _activeRecycler.Toggle();
        }

        private void DrawShopModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 280f, Screen.height * 0.5f - 240f, 560f, 480f);
            DrawRect(r, new Color(0.06f, 0.10f, 0.08f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 420, 26), $"{_activeShop.ShopTitle}  |  Ваш Скрап: {Inventory.CountItem("scrap")}", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            _shopScroll = GUI.BeginScrollView(new Rect(r.x + 14, r.y + 46, r.width - 28, r.height - 60), _shopScroll, new Rect(0, 0, r.width - 48, _activeShop.Offers.Length * 40));
            for (int i = 0; i < _activeShop.Offers.Length; i++)
            {
                var o = _activeShop.Offers[i];
                Rect row = new Rect(0, i * 40, r.width - 52, 36);
                DrawRect(row, new Color(0.11f, 0.16f, 0.14f, 0.95f));
                GUI.Label(new Rect(10, row.y + 8, 300, 22), $"{RustItemDatabase.Get(o.ItemId)?.DisplayName ?? o.ItemId} x{o.Qty}");
                if (GUI.Button(new Rect(row.width - 140, row.y + 4, 134, 28), $"Купить ({o.ScrapPrice} скр.)"))
                {
                    if (_activeShop.TryBuy(i, Inventory)) ShowToast($"Куплено: {RustItemDatabase.Get(o.ItemId)?.DisplayName}!");
                    else ShowToast("Недостаточно скрапа!");
                }
            }
            GUI.EndScrollView();
        }

        private void DrawRepairBenchModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 260f, Screen.height * 0.5f - 200f, 520f, 400f);
            DrawRect(r, new Color(0.10f, 0.07f, 0.07f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 380, 26), "РЕМОНТНЫЙ ВЕРСТАК (починка инструментов и оружия)", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            int row = 0;
            void DrawDamaged(ItemSlot[] arr)
            {
                for (int i = 0; i < arr.Length; i++)
                {
                    var s = arr[i];
                    if (s == null || s.IsEmpty || s.MaxDurability <= 0f || s.Durability >= s.MaxDurability) continue;
                    Rect rr = new Rect(r.x + 16, r.y + 50 + row * 42, r.width - 32, 38);
                    DrawRect(rr, new Color(0.16f, 0.13f, 0.13f, 0.95f));
                    GUI.Label(new Rect(rr.x + 10, rr.y + 8, 280, 22), $"{RustItemDatabase.Get(s.ItemId)?.DisplayName} ({Mathf.RoundToInt(s.Durability)}/{Mathf.RoundToInt(s.MaxDurability)})");
                    if (GUI.Button(new Rect(rr.x + rr.width - 130, rr.y + 5, 122, 28), "Починить"))
                    {
                        if (Inventory.RepairAtBench(s)) { RealisticAudioManager.Instance?.Play2D("build_upgrade", 0.75f); ShowToast("Предмет отремонтирован!"); }
                        else ShowToast("Недостаточно ресурсов для ремонта!");
                    }
                    row++;
                }
            }
            DrawDamaged(Inventory.Hotbar);
            DrawDamaged(Inventory.Backpack);
            if (row == 0) GUI.Label(new Rect(r.x + 16, r.y + 70, 440, 30), "Все ваши инструменты и оружие в идеальном состоянии!");
        }

        private void DrawCodeLockModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 160f, Screen.height * 0.5f - 110f, 320f, 220f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            bool hasPin = !string.IsNullOrEmpty(_activeCodeLock.PinCode);
            GUI.Label(new Rect(r.x + 16, r.y + 12, 280, 26), hasPin ? "КОДОВЫЙ ЗАМОК: ВВЕДИТЕ PIN" : "УСТАНОВИТЕ 4-ЗНАЧНЫЙ PIN", _titleStyle);
            _codeLockInput = GUI.PasswordField(new Rect(r.x + 20, r.y + 58, 280, 32), _codeLockInput, '*', 4);
            if (GUI.Button(new Rect(r.x + 20, r.y + 108, 134, 36), "Подтвердить"))
            {
                RealisticAudioManager.Instance?.Play2D("c4_beep", 0.7f);
                if (!hasPin && _codeLockInput.Length == 4)
                {
                    _activeCodeLock.PinCode = _codeLockInput;
                    ShowToast("PIN-код замка сохранён!");
                    CloseAllModals();
                }
                else if (hasPin && _codeLockInput == _activeCodeLock.PinCode)
                {
                    _activeCodeLock.ToggleGateOrDoor();
                    RealisticAudioManager.Instance?.Play3D("door_metal", _activeCodeLock.transform.position, 0.85f, 35f);
                    CloseAllModals();
                }
                else ShowToast("Неверный PIN-код!");
            }
            if (GUI.Button(new Rect(r.x + 166, r.y + 108, 134, 36), "Отмена")) CloseAllModals();
        }

        private void DrawCarHoodModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 250f, Screen.height * 0.5f - 200f, 500f, 400f);
            DrawRect(r, new Color(0.07f, 0.09f, 0.11f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 360, 26), $"КАПОТ МАШИНЫ | Топливо (ТНК): {Mathf.RoundToInt(_activeCarHood.FuelLowGrade)}", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            string[] partNames = { "Карбюратор", "Коленвал", "Поршни", "Свечи", "Клапаны" };
            for (int i = 0; i < 5; i++)
            {
                int tier = _activeCarHood.EnginePartTiers[i];
                Rect row = new Rect(r.x + 16, r.y + 48 + i * 44, r.width - 32, 38);
                DrawRect(row, new Color(0.13f, 0.16f, 0.20f, 0.95f));
                GUI.Label(new Rect(row.x + 10, row.y + 8, 220, 22), $"{partNames[i]}: {(tier > 0 ? $"Ур.{tier}" : "ОТСУТСТВУЕТ")}");
                for (int t = 1; t <= 3; t++)
                {
                    string pid = $"car_part_t{t}";
                    if (GUI.Button(new Rect(row.x + 225 + (t - 1) * 78, row.y + 5, 74, 28), $"Уст.Ур.{t}"))
                    {
                        if (Inventory.ConsumeItem(pid, 1))
                        {
                            _activeCarHood.EnginePartTiers[i] = t;
                            RealisticAudioManager.Instance?.Play2D("build_upgrade", 0.65f);
                        }
                        else ShowToast($"Нет детали Ур.{t} в инвентаре!");
                    }
                }
            }

            if (GUI.Button(new Rect(r.x + 16, r.y + 286, 210, 38), "Залить +20 ТНК"))
            {
                if (Inventory.ConsumeItem("lowgrade", 20)) { _activeCarHood.FuelLowGrade += 20f; ShowToast("Топливо залито!"); }
                else ShowToast("Нужно 20 топлива (ТНК)!");
            }
            if (_activeCarHood.IsEngineReady && GUI.Button(new Rect(r.x + 240, r.y + 286, 240, 38), "СЕСТЬ ЗА РУЛЬ"))
            {
                var car = _activeCarHood;
                CloseAllModals();
                WorldGameplayDirector.Instance?.EnterCar(car);
            }
        }

        private void DrawTurretModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 220f, Screen.height * 0.5f - 170f, 440f, 340f);
            DrawRect(r, new Color(0.07f, 0.09f, 0.08f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 340, 26), $"АВТОТУРЕЛЬ | Текущее: {RustItemDatabase.Get(_activeTurret.LoadedWeaponId)?.DisplayName}", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            GUI.Label(new Rect(r.x + 16, r.y + 46, 400, 22), "Установить любое оружие из инвентаря в турель:", _smallLabel);
            string[] guns = { "revolver", "shotgun", "smg", "ak47", "bolt", "m4", "mp5_mil", "m249", "l96" };
            for (int i = 0; i < guns.Length; i++)
            {
                string gid = guns[i];
                int have = Inventory.CountItem(gid);
                if (GUI.Button(new Rect(r.x + 16 + (i % 3) * 136, r.y + 76 + (i / 3) * 44, 130, 38), $"{RustItemDatabase.Get(gid)?.DisplayName}\n({have})"))
                {
                    if (have > 0)
                    {
                        _activeTurret.LoadedWeaponId = gid;
                        RealisticAudioManager.Instance?.Play2D("boltpull", 0.7f);
                        ShowToast($"В турель установлено: {RustItemDatabase.Get(gid)?.DisplayName}!");
                    }
                    else ShowToast("Этого оружия нет в инвентаре!");
                }
            }
        }

        private void DrawHammerUpgradeModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 210f, Screen.height * 0.5f - 150f, 420f, 300f);
            DrawRect(r, new Color(0.08f, 0.08f, 0.09f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 300, 26), $"КИЯНКА: УЛУЧШИТЬ ({_activeHammerTarget.Tier})", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            var opts = new[] {
                (BuildTier.Wood,  "Дерево (250 HP)", "wood",  200),
                (BuildTier.Stone, "Камень (500 HP)", "stone", 300),
                (BuildTier.Metal, "Металл (1000 HP)", "metal", 200),
                (BuildTier.HQM,   "МВК (2000 HP)",    "hqm",   25)
            };
            for (int i = 0; i < opts.Length; i++)
            {
                var o = opts[i];
                if (GUI.Button(new Rect(r.x + 20, r.y + 52 + i * 54, 380, 44), $"{o.Item2}  —  {o.Item4} {RustItemDatabase.Get(o.Item3)?.DisplayName}"))
                {
                    if (_activeHammerTarget.Tier >= o.Item1) { ShowToast("Уже улучшено до этого или высшего уровня!"); continue; }
                    if (Inventory.ConsumeItem(o.Item3, o.Item4))
                    {
                        _activeHammerTarget.UpgradeTier(o.Item1);
                        RealisticAudioManager.Instance?.Play3D("build_upgrade", _activeHammerTarget.transform.position, 0.88f, 45f);
                        ShowToast($"Улучшено до: {o.Item2}!");
                        CloseAllModals();
                    }
                    else ShowToast($"Нужно {o.Item4} {RustItemDatabase.Get(o.Item3)?.DisplayName}!");
                }
            }
        }

        private void DrawDeathModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 220f, Screen.height * 0.5f - 120f, 440f, 240f);
            DrawRect(r, new Color(0.20f, 0.04f, 0.04f, 0.96f));
            GUI.Label(new Rect(r.x + 20, r.y + 24, 400, 32), "ВЫ ПОГИБЛИ", _titleStyle);
            GUI.Label(new Rect(r.x + 20, r.y + 66, 400, 44), $"Причина: {_deathKiller}\nВесь лут выпал в рюкзак на месте смерти.");
            if (GUI.Button(new Rect(r.x + 90, r.y + 148, 260, 46), "ВОЗРОДИТЬСЯ НА БЕРЕГУ"))
            {
                _showDeathScreen = false;
                WorldGameplayDirector.Instance?.RespawnPlayer();
                SyncCursor();
            }
        }

        // ==================== [M] FULL ISLAND MAP (ROADS, 10 RTs, CARGO, HELI, AIRDROP, TEAMMATES) ====================

        private void DrawIslandMap()
        {
            float size = Mathf.Min(Screen.width, Screen.height) * 0.84f;
            Rect box = new Rect((Screen.width - size) * 0.5f, (Screen.height - size) * 0.5f, size, size);
            DrawRect(box, new Color(0.05f, 0.15f, 0.27f, 0.96f));
            DrawRect(new Rect(box.x + size * 0.08f, box.y + size * 0.08f, size * 0.84f, size * 0.84f), new Color(0.17f, 0.29f, 0.16f, 0.92f));
            GUI.Label(new Rect(box.x + 14, box.y + 10, 560, 26), "КАРТА ОСТРОВА 8800×8800м • ДОРОГИ • РТ • КАРГО • АИРДРОП • КОМАНДА (M — закрыть)", _titleStyle);

            float half = WorldConfigAndMonuments.IslandSize * 0.5f;
            Vector2 ToMap(float wx, float wz) => new Vector2(box.x + ((wx + half) / WorldConfigAndMonuments.IslandSize) * size, box.y + ((half - wz) / WorldConfigAndMonuments.IslandSize) * size);

            // Draw Asphalt Ring Road + all 16 Connecting Highways
            for (int seg = 0; seg < 64; seg++)
            {
                float a0 = seg * Mathf.PI * 2f / 64f, a1 = (seg + 1) * Mathf.PI * 2f / 64f;
                Vector2 p0 = ToMap(Mathf.Cos(a0) * WorldConfigAndMonuments.RingRoadRadius, Mathf.Sin(a0) * WorldConfigAndMonuments.RingRoadRadius);
                Vector2 p1 = ToMap(Mathf.Cos(a1) * WorldConfigAndMonuments.RingRoadRadius, Mathf.Sin(a1) * WorldConfigAndMonuments.RingRoadRadius);
                DrawMapSegment(p0, p1, new Color(0.45f, 0.44f, 0.40f, 0.85f));
            }
            foreach (var rl in WorldConfigAndMonuments.RoadLinks)
                DrawMapSegment(ToMap(rl.X0, rl.Z0), ToMap(rl.X1, rl.Z1), new Color(0.45f, 0.44f, 0.40f, 0.85f));

            // 10 Monuments
            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                Vector2 pt = ToMap(m.X, m.Z);
                DrawRect(new Rect(pt.x - 5, pt.y - 5, 10, 10), m.Radiation > 0f ? Color.yellow : Color.white);
                GUI.Label(new Rect(pt.x + 7, pt.y - 8, 165, 20), m.Name, _smallLabel);
            }

            // Outpost & Oil Rig
            Vector2 op = ToMap(WorldConfigAndMonuments.OutpostCenter.x, WorldConfigAndMonuments.OutpostCenter.z);
            DrawRect(new Rect(op.x - 6, op.y - 6, 12, 12), Color.green);
            GUI.Label(new Rect(op.x + 8, op.y - 8, 160, 20), "Аванпост (Мирный)", _smallLabel);

            Vector2 rig = ToMap(WorldConfigAndMonuments.OilRigCenter.x, WorldConfigAndMonuments.OilRigCenter.z);
            DrawRect(new Rect(rig.x - 6, rig.y - 6, 12, 12), Color.red);
            GUI.Label(new Rect(rig.x + 8, rig.y - 8, 150, 20), "Нефтянка (RED)", _smallLabel);

            // Live Events: Cargo Ship, Patrol Helicopter, Airdrop!
            var ev = WorldGameplayDirector.Instance != null ? WorldGameplayDirector.Instance.EventsManager : null;
            if (ev != null && ev.CargoStatus != CargoState.Inactive && ev.CargoShipTransform != null)
            {
                Vector2 cp = ToMap(ev.CargoShipTransform.position.x, ev.CargoShipTransform.position.z);
                DrawRect(new Rect(cp.x - 7, cp.y - 7, 14, 14), new Color(1f, 0.55f, 0.12f));
                GUI.Label(new Rect(cp.x + 9, cp.y - 8, 180, 20), ev.CargoStatus == CargoState.DockedAtHarbor ? "КАРГО (В ПОРТУ!)" : "КАРГО (В МОРЕ)", _smallLabel);
            }
            if (ev != null && ev.PatrolHeliActive && ev.PatrolHeliTransform != null)
            {
                Vector2 hp = ToMap(ev.PatrolHeliTransform.position.x, ev.PatrolHeliTransform.position.z);
                DrawRect(new Rect(hp.x - 6, hp.y - 6, 12, 12), Color.magenta);
                GUI.Label(new Rect(hp.x + 8, hp.y - 8, 150, 20), "ВЕРТОЛЁТ", _smallLabel);
            }
            if (WorldGameplayDirector.Instance != null && WorldGameplayDirector.Instance.ActiveAirdropCrate != null)
            {
                Vector3 ap3 = WorldGameplayDirector.Instance.ActiveAirdropCrate.position;
                Vector2 ap = ToMap(ap3.x, ap3.z);
                DrawRect(new Rect(ap.x - 6, ap.y - 6, 12, 12), Color.yellow);
                GUI.Label(new Rect(ap.x + 8, ap.y - 8, 140, 20), "АИРДРОП", _smallLabel);
            }

            // Local Player & Teammates
            if (FpsController != null)
            {
                Vector3 p = FpsController.transform.position;
                Vector2 pp = ToMap(p.x, p.z);
                DrawRect(new Rect(pp.x - 6, pp.y - 6, 12, 12), Color.cyan);
                GUI.Label(new Rect(pp.x + 8, pp.y - 8, 90, 20), "ВЫ", _smallLabel);
            }
        }

        private void DrawMapSegment(Vector2 a, Vector2 b, Color col)
        {
            int steps = Mathf.Clamp(Mathf.CeilToInt(Vector2.Distance(a, b) / 3f), 2, 48);
            for (int i = 0; i <= steps; i++)
            {
                Vector2 pt = Vector2.Lerp(a, b, i / (float)steps);
                DrawRect(new Rect(pt.x - 1.2f, pt.y - 1.2f, 2.4f, 2.4f), col);
            }
        }

        // ==================== [P] TEAMS & [ESC] PAUSE & [F8] ADMIN ====================

        private void DrawTeamModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 190f, Screen.height * 0.5f - 150f, 380f, 300f);
            DrawRect(r, new Color(0.06f, 0.09f, 0.12f, 0.96f));
            GUI.Label(new Rect(r.x + 16, r.y + 12, 300, 26), "КОМАНДА (Отображение на карте и турели)", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            _newMateName = GUI.TextField(new Rect(r.x + 16, r.y + 48, 220, 28), _newMateName, 20);
            if (GUI.Button(new Rect(r.x + 244, r.y + 48, 120, 28), "Пригласить") && !string.IsNullOrWhiteSpace(_newMateName))
            {
                if (!TeamMembers.Contains(_newMateName.Trim())) TeamMembers.Add(_newMateName.Trim());
                _newMateName = "";
                ShowToast("Игрок добавлен в команду (турели не стреляют по нему)!");
            }
            for (int i = 0; i < TeamMembers.Count; i++)
            {
                GUI.Label(new Rect(r.x + 20, r.y + 92 + i * 28, 240, 24), $"• {TeamMembers[i]} (в команде)");
                if (GUI.Button(new Rect(r.x + 280, r.y + 90 + i * 28, 84, 24), "Удалить")) { TeamMembers.RemoveAt(i); break; }
            }
        }

        private void DrawPauseMenu()
        {
            Rect r = new Rect(Screen.width * 0.5f - 170f, Screen.height * 0.5f - 120f, 340f, 240f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            GUI.Label(new Rect(r.x + 56, r.y + 20, 240, 28), "RUST ISLAND 3D — UNITY 6 PC", _titleStyle);
            if (GUI.Button(new Rect(r.x + 40, r.y + 70, 260, 40), "Продолжить игру")) CloseAllModals();
            if (GUI.Button(new Rect(r.x + 40, r.y + 122, 260, 40), "Переключить Полный экран")) Screen.fullScreen = !Screen.fullScreen;
            if (GUI.Button(new Rect(r.x + 40, r.y + 174, 260, 40), "Выйти на рабочий стол")) Application.Quit();
        }

        private void DrawAdminModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 250f, Screen.height * 0.5f - 230f, 500f, 460f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            GUI.Label(new Rect(r.x + 18, r.y + 12, 360, 26), "АДМИН-ДОСТУП (F8 — закрыть)", _titleStyle);
            if (GUI.Button(new Rect(r.x + r.width - 96, r.y + 10, 82, 24), "Закрыть")) CloseAllModals();

            if (!_adminUnlocked)
            {
                GUI.Label(new Rect(r.x + 18, r.y + 56, 260, 22), "Введите код доступа:");
                _adminCodeInput = GUI.PasswordField(new Rect(r.x + 18, r.y + 84, 200, 28), _adminCodeInput, '*');
                if (GUI.Button(new Rect(r.x + 228, r.y + 84, 120, 28), "Войти"))
                {
                    if (_adminCodeInput == "0207") { _adminUnlocked = true; ShowToast("Админ-режим активирован!"); }
                    else ShowToast("Неверный код доступа");
                }
                return;
            }

            _adminScroll = GUI.BeginScrollView(new Rect(r.x + 14, r.y + 46, r.width - 28, r.height - 58), _adminScroll, new Rect(0, 0, r.width - 48, 490));
            int y = 0;
            void BtnPair(string l1, Action a1, string l2, Action a2)
            {
                if (GUI.Button(new Rect(0, y, 220, 34), l1)) a1();
                if (GUI.Button(new Rect(230, y, 220, 34), l2)) a2();
                y += 40;
            }

            BtnPair("+10000 Всех ресурсов", () => {
                Inventory.AddItem("wood", 10000); Inventory.AddItem("stone", 10000); Inventory.AddItem("metal", 10000);
                Inventory.AddItem("sulfur", 5000); Inventory.AddItem("hqm", 2000); Inventory.AddItem("scrap", 5000);
                Inventory.AddItem("lowgrade", 500); Inventory.AddItem("cloth", 500); Inventory.AddItem("gears", 30); Inventory.AddItem("spring", 30); Inventory.AddItem("tech_trash", 30);
                ShowToast("Полный пакет ресурсов выдан!");
            }, "Военный сет + AK / M249 / L96", () => {
                Inventory.AddItem("ak47", 1, true); Inventory.AddItem("m249", 1, true); Inventory.AddItem("l96", 1, true);
                Inventory.AddItem("ammo_rifle", 256); Inventory.AddItem("ammo_rifle_exp", 128);
                Inventory.AddItem("kevlar_helmet", 1); Inventory.AddItem("kevlar_vest", 1); Inventory.AddItem("mil_shirt", 1); Inventory.AddItem("kevlar_pants", 1);
                ShowToast("Военное оружие и тактическая броня выданы!");
            });

            BtnPair("Рейд-набор (C4 + RPG + Ракеты)", () => {
                Inventory.AddItem("c4raid", 10, true); Inventory.AddItem("dynamite", 10); Inventory.AddItem("rocket_launcher", 1, true); Inventory.AddItem("ammo_rocket", 20);
                ShowToast("Рейд-набор выдан!");
            }, "Стройка + Киянка + Бур + Пила", () => {
                Inventory.AddItem("plan", 1, true); Inventory.AddItem("hammer", 1, true); Inventory.AddItem("jackhammer", 1, true); Inventory.AddItem("chainsaw", 1, true);
                Inventory.AddItem("tc", 1); Inventory.AddItem("door_hqm", 2); Inventory.AddItem("codelock", 3); Inventory.AddItem("furnace", 1);
                ShowToast("Строительный набор выдан!");
            });

            BtnPair("Электричество + Автотурель", () => {
                Inventory.AddItem("wire_tool", 1, true); Inventory.AddItem("windmill", 1); Inventory.AddItem("battery", 1); Inventory.AddItem("auto_turret", 1); Inventory.AddItem("ceiling_light", 2);
                ShowToast("Набор электрики выдан!");
            }, "Фермерство + Шланг + Семена", () => {
                Inventory.AddItem("hose_tool", 1, true); Inventory.AddItem("planter_tarp", 2); Inventory.AddItem("water_pump", 1); Inventory.AddItem("water_purifier", 1); Inventory.AddItem("sprinkler", 1);
                Inventory.AddItem("seed_corn", 8); Inventory.AddItem("seed_pumpkin", 8); Inventory.AddItem("seed_millet", 8);
                ShowToast("Набор фермера выдан!");
            });

            BtnPair("Карты доступа + Детали авто", () => {
                Inventory.AddItem("card_green", 2); Inventory.AddItem("card_blue", 2); Inventory.AddItem("card_red", 2); Inventory.AddItem("car_part_t3", 5); Inventory.AddItem("lowgrade", 200);
                ShowToast("Карты доступа и детали авто Ур.3 выданы!");
            }, "Открыть ВСЕ чертежи (BP)", () => {
                foreach (var kv in RustItemDatabase.All) Inventory.UnlockedBlueprints.Add(kv.Key);
                ShowToast("Все чертежи изучены!");
            });

            BtnPair(Vitals != null && Vitals.GodMode ? "GodMode: ВКЛ" : "GodMode: ВЫКЛ", () => {
                if (Vitals != null) { Vitals.GodMode = !Vitals.GodMode; Vitals.Health = 100f; Vitals.Hunger = 100f; Vitals.Thirst = 100f; Vitals.Radiation = 0f; }
            }, "Вызвать: Аирдроп", () => { WorldGameplayDirector.Instance?.TriggerAirdropEvent(); });

            BtnPair("Вызвать: КАРГО (в Порт!)", () => { WorldGameplayDirector.Instance?.TriggerCargoEvent(true); },
                    "Вызвать: Патрульный вертолёт", () => { WorldGameplayDirector.Instance?.TriggerPatrolHeliEvent(); });

            BtnPair("Телепорт: Аванпост", () => TeleportTo(120f, 1480f),
                    "Телепорт: Морской Порт", () => TeleportTo(3740f, 0f));
            BtnPair("Телепорт: Нефтянка (RED)", () => TeleportTo(4126f, -2950f, 12.5f),
                    "Телепорт: Сфера (Dome)", () => TeleportTo(0f, -245f));
            BtnPair("Телепорт: Аэродром", () => TeleportTo(2050f, 1620f),
                    "Телепорт: Космодром", () => TeleportTo(1420f, -2260f));

            GUI.EndScrollView();
        }

        private void TeleportTo(float x, float z, float overrideY = -999f)
        {
            if (FpsController == null) return;
            float y = overrideY > -500f ? overrideY : WorldConfigAndMonuments.GetTerrainHeight(x, z) + 2f;
            var cc = FpsController.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = false;
            FpsController.transform.position = new Vector3(x, y, z);
            if (cc != null) cc.enabled = true;
            CloseAllModals();
        }
    }
}
