using System;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Combat;
using RustIsland.Building;

namespace RustIsland.UI
{
    /// <summary>
    /// Complete Playable Unity In-Game HUD, Compass, Vitals Bars, Hotbar (1-6),
    /// Tab Inventory + Crafting, [M] Interactive Island Map (10 RTs + Outpost + Harbor + Oil Rig),
    /// [Esc] Pause Menu, and [F8] Admin Mode.
    /// </summary>
    public class RustIslandHUD : MonoBehaviour
    {
        public FirstPersonController FpsController;
        public PlayerVitals Vitals;
        public InventoryAndDurability Inventory;
        public WeaponAndToolController WeaponController;
        public BuildingSystem Building;

        private bool _showInventory;
        private bool _showMap;
        private bool _showPause;
        private bool _showAdmin;
        private bool _adminUnlocked;
        private string _adminCodeInput = "";
        private string _toastText = "";
        private float _toastTimer;
        private Vector2 _craftScroll;
        private Texture2D _whiteTex;

        private void Awake()
        {
            _whiteTex = new Texture2D(1, 1);
            _whiteTex.SetPixel(0, 0, Color.white);
            _whiteTex.Apply();
        }

        public void ShowToast(string msg, float sec = 3.2f)
        {
            _toastText = msg;
            _toastTimer = sec;
        }

        private void Update()
        {
            if (_toastTimer > 0f) _toastTimer -= Time.deltaTime;

            if (Input.GetKeyDown(KeyCode.Tab))
            {
                _showInventory = !_showInventory;
                if (_showInventory) { _showMap = false; _showPause = false; _showAdmin = false; }
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.M))
            {
                _showMap = !_showMap;
                if (_showMap) { _showInventory = false; _showPause = false; _showAdmin = false; }
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.F8))
            {
                _showAdmin = !_showAdmin;
                if (_showAdmin) { _showInventory = false; _showMap = false; _showPause = false; }
                SyncCursor();
            }
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                if (_showInventory || _showMap || _showAdmin)
                    _showInventory = _showMap = _showAdmin = false;
                else
                    _showPause = !_showPause;
                SyncCursor();
            }

            if (!AnyMenuOpen && Inventory != null)
            {
                for (int i = 0; i < 6; i++)
                {
                    if (Input.GetKeyDown(KeyCode.Alpha1 + i))
                        Inventory.ActiveHotbarIndex = i;
                }
            }
        }

        private bool AnyMenuOpen => _showInventory || _showMap || _showPause || _showAdmin;

        private void SyncCursor()
        {
            bool open = AnyMenuOpen;
            if (FpsController != null) FpsController.ControlsLocked = open;
            Cursor.lockState = open ? CursorLockMode.None : CursorLockMode.Locked;
            Cursor.visible = open;
        }

        private void OnGUI()
        {
            DrawTopCompassAndStatus();
            DrawVitalsBars();
            DrawHotbar();

            if (!AnyMenuOpen) DrawCrosshair();
            if (_toastTimer > 0f && !string.IsNullOrEmpty(_toastText)) DrawToast();

            if (_showInventory) DrawInventoryAndCraft();
            if (_showMap) DrawIslandMap();
            if (_showPause) DrawPauseMenu();
            if (_showAdmin) DrawAdminModal();
        }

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
            DrawRect(new Rect(cx - 8, cy - 1, 6, 2), new Color(1, 1, 1, 0.85f));
            DrawRect(new Rect(cx + 2, cy - 1, 6, 2), new Color(1, 1, 1, 0.85f));
            DrawRect(new Rect(cx - 1, cy - 8, 2, 6), new Color(1, 1, 1, 0.85f));
            DrawRect(new Rect(cx - 1, cy + 2, 2, 6), new Color(1, 1, 1, 0.85f));
        }

        private void DrawTopCompassAndStatus()
        {
            float w = 540f, h = 34f;
            Rect bar = new Rect((Screen.width - w) * 0.5f, 10f, w, h);
            DrawRect(bar, new Color(0.06f, 0.07f, 0.09f, 0.86f));
            float yaw = FpsController != null ? FpsController.transform.eulerAngles.y : 0f;
            string[] dirs = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
            string dir = dirs[Mathf.RoundToInt(yaw / 45f) % 8];
            Vector3 p = FpsController != null ? FpsController.transform.position : Vector3.zero;
            bool safe = WorldConfigAndMonuments.IsInSafeZone(p);
            string zone = safe ? " | МИРНЫЙ ГОРОД (АВАНПОСТ)" : "";
            GUI.Label(new Rect(bar.x + 12, bar.y + 7, bar.width - 24, 24),
                $"RUST ISLAND 3D (UNITY 6 URP)  •  {dir} {Mathf.RoundToInt(yaw)}°  •  1/15 Игроков (0 ботов){zone}");
        }

        private void DrawVitalsBars()
        {
            if (Vitals == null) return;
            float x = Screen.width - 240f, y = Screen.height - 122f;
            DrawRect(new Rect(x - 10, y - 8, 232, 114), new Color(0.06f, 0.07f, 0.09f, 0.84f));
            DrawBar(new Rect(x, y + 0, 212, 20), Vitals.Health / Vitals.MaxHealth, new Color(0.22f, 0.78f, 0.32f), $"HP  {Mathf.RoundToInt(Vitals.Health)}");
            DrawBar(new Rect(x, y + 25, 212, 20), Vitals.Hunger / 100f, new Color(0.92f, 0.56f, 0.14f), $"Еда {Mathf.RoundToInt(Vitals.Hunger)}");
            DrawBar(new Rect(x, y + 50, 212, 20), Vitals.Thirst / 100f, new Color(0.18f, 0.68f, 0.94f), $"Вода {Mathf.RoundToInt(Vitals.Thirst)}");
            DrawBar(new Rect(x, y + 75, 212, 20), Vitals.Radiation / 100f, new Color(0.68f, 0.88f, 0.18f), $"Рад  {Mathf.RoundToInt(Vitals.Radiation)}%");
        }

        private void DrawBar(Rect r, float pct, Color col, string label)
        {
            DrawRect(r, new Color(0.14f, 0.16f, 0.20f, 0.95f));
            DrawRect(new Rect(r.x, r.y, r.width * Mathf.Clamp01(pct), r.height), col);
            GUI.Label(new Rect(r.x + 8, r.y + 1, r.width - 12, r.height), label);
        }

        private void DrawHotbar()
        {
            if (Inventory == null) return;
            int slots = Inventory.Hotbar.Length;
            float sw = 92f, sh = 66f, gap = 6f;
            float totalW = slots * sw + (slots - 1) * gap;
            float sx = (Screen.width - totalW) * 0.5f;
            float sy = Screen.height - sh - 16f;

            for (int i = 0; i < slots; i++)
            {
                Rect r = new Rect(sx + i * (sw + gap), sy, sw, sh);
                bool active = i == Inventory.ActiveHotbarIndex;
                DrawRect(r, active ? new Color(0.82f, 0.32f, 0.16f, 0.92f) : new Color(0.08f, 0.10f, 0.13f, 0.88f));
                DrawRect(new Rect(r.x + 2, r.y + 2, r.width - 4, r.height - 4), new Color(0.11f, 0.13f, 0.17f, 0.92f));
                var st = Inventory.Hotbar[i];
                string title = (st != null && !st.IsEmpty) ? (RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId) : "";
                string qty = (st != null && !st.IsEmpty && st.Quantity > 1) ? $"x{st.Quantity}" : "";
                GUI.Label(new Rect(r.x + 6, r.y + 4, sw - 12, 18), $"[{i + 1}] {qty}");
                GUI.Label(new Rect(r.x + 6, r.y + 22, sw - 12, 34), title);
                if (st != null && !st.IsEmpty && st.MaxDurability > 0f)
                {
                    float dur = Mathf.Clamp01(st.Durability / st.MaxDurability);
                    DrawRect(new Rect(r.x + 5, r.y + sh - 8, (sw - 10) * dur, 4), dur > 0.3f ? Color.green : Color.red);
                }
            }

            GUI.Label(new Rect(14, Screen.height - 54, 520, 44),
                "WASD Ходьба • Shift Бег • Ctrl Присед • 1-6 Слоты • Tab Инвентарь/Крафт\nM Карта острова • R Перезарядка • F8 Админ • Esc Пауза");
        }

        private void DrawToast()
        {
            float w = 440f;
            Rect r = new Rect((Screen.width - w) * 0.5f, 56f, w, 32f);
            DrawRect(r, new Color(0.80f, 0.25f, 0.15f, 0.92f));
            GUI.Label(new Rect(r.x + 12, r.y + 6, r.width - 24, 24), _toastText);
        }

        private void DrawInventoryAndCraft()
        {
            Rect panel = new Rect(Screen.width * 0.5f - 420f, Screen.height * 0.5f - 270f, 840f, 540f);
            DrawRect(panel, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            GUI.Label(new Rect(panel.x + 18, panel.y + 12, 400, 26), "ИНВЕНТАРЬ И КРАФТ (TAB — закрыть)");

            float gx = panel.x + 18f, gy = panel.y + 48f;
            for (int i = 0; i < Inventory.Backpack.Length; i++)
            {
                int col = i % 6, row = i / 6;
                Rect r = new Rect(gx + col * 68, gy + row * 68, 62, 62);
                DrawRect(r, new Color(0.14f, 0.17f, 0.22f, 0.95f));
                var st = Inventory.Backpack[i];
                if (st != null && !st.IsEmpty)
                {
                    string name = RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId;
                    GUI.Label(new Rect(r.x + 4, r.y + 4, 54, 40), name);
                    GUI.Label(new Rect(r.x + 4, r.y + 42, 54, 18), $"x{st.Quantity}");
                }
            }

            Rect craftArea = new Rect(panel.x + 440f, panel.y + 48f, 382f, 472f);
            GUI.Label(new Rect(craftArea.x, craftArea.y - 24, 300, 22), "КРАФТ ПРЕДМЕТОВ");
            _craftScroll = GUI.BeginScrollView(craftArea, _craftScroll, new Rect(0, 0, 360, RustItemDatabase.All.Count * 42));
            int idx = 0;
            foreach (var kv in RustItemDatabase.All)
            {
                var def = kv.Value;
                if (def.Uncraftable || def.CraftCost == null || def.CraftCost.Count == 0) continue;
                Rect row = new Rect(0, idx * 42, 355, 38);
                DrawRect(row, new Color(0.12f, 0.15f, 0.20f, 0.95f));
                GUI.Label(new Rect(8, row.y + 8, 225, 24), $"{def.DisplayName} (T{def.WorkbenchTier})");
                if (GUI.Button(new Rect(245, row.y + 5, 102, 28), "Скрафтить"))
                {
                    if (TryCraft(def)) ShowToast($"Скрафчено: {def.DisplayName}");
                    else ShowToast("Недостаточно ресурсов для крафта!");
                }
                idx++;
            }
            GUI.EndScrollView();
        }

        private bool TryCraft(ItemDef def)
        {
            if (Inventory == null) return false;
            foreach (var kv in def.CraftCost)
                if (Inventory.CountItem(kv.Key) < kv.Value) return false;
            foreach (var kv in def.CraftCost)
                Inventory.ConsumeItem(kv.Key, kv.Value);
            Inventory.AddItem(def.Id, Mathf.Max(1, def.CraftOutputQty), true);
            return true;
        }

        private void DrawIslandMap()
        {
            float size = Mathf.Min(Screen.width, Screen.height) * 0.80f;
            Rect box = new Rect((Screen.width - size) * 0.5f, (Screen.height - size) * 0.5f, size, size);
            DrawRect(box, new Color(0.06f, 0.16f, 0.28f, 0.96f));
            DrawRect(new Rect(box.x + size * 0.08f, box.y + size * 0.08f, size * 0.84f, size * 0.84f), new Color(0.16f, 0.34f, 0.19f, 0.92f));
            GUI.Label(new Rect(box.x + 14, box.y + 10, 420, 26), "КАРТА ОСТРОВА 8800×8800м (M — закрыть)");

            float half = WorldConfigAndMonuments.IslandSize * 0.5f;
            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                float mx = box.x + ((m.X + half) / WorldConfigAndMonuments.IslandSize) * size;
                float mz = box.y + ((half - m.Z) / WorldConfigAndMonuments.IslandSize) * size;
                DrawRect(new Rect(mx - 5, mz - 5, 10, 10), m.Radiation > 0f ? Color.yellow : Color.white);
                GUI.Label(new Rect(mx + 8, mz - 8, 160, 22), m.Name);
            }

            // Outpost & Oil Rig markers
            float ox = box.x + ((WorldConfigAndMonuments.OutpostCenter.x + half) / WorldConfigAndMonuments.IslandSize) * size;
            float oz = box.y + ((half - WorldConfigAndMonuments.OutpostCenter.z) / WorldConfigAndMonuments.IslandSize) * size;
            DrawRect(new Rect(ox - 6, oz - 6, 12, 12), Color.green);
            GUI.Label(new Rect(ox + 9, oz - 8, 160, 22), "Аванпост (Мирный)");

            float rx = box.x + ((WorldConfigAndMonuments.OilRigCenter.x + half) / WorldConfigAndMonuments.IslandSize) * size;
            float rz = box.y + ((half - WorldConfigAndMonuments.OilRigCenter.z) / WorldConfigAndMonuments.IslandSize) * size;
            DrawRect(new Rect(rx - 6, rz - 6, 12, 12), Color.red);
            GUI.Label(new Rect(rx + 9, rz - 8, 160, 22), "Нефтянка (RED)");

            if (FpsController != null)
            {
                Vector3 p = FpsController.transform.position;
                float px = box.x + ((p.x + half) / WorldConfigAndMonuments.IslandSize) * size;
                float pz = box.y + ((half - p.z) / WorldConfigAndMonuments.IslandSize) * size;
                DrawRect(new Rect(px - 6, pz - 6, 12, 12), Color.cyan);
                GUI.Label(new Rect(px + 9, pz - 8, 80, 20), "ВЫ");
            }
        }

        private void DrawPauseMenu()
        {
            Rect r = new Rect(Screen.width * 0.5f - 170f, Screen.height * 0.5f - 120f, 340f, 240f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            GUI.Label(new Rect(r.x + 70, r.y + 20, 220, 28), "RUST ISLAND 3D — UNITY PC");
            if (GUI.Button(new Rect(r.x + 40, r.y + 70, 260, 40), "Продолжить игру"))
            {
                _showPause = false;
                SyncCursor();
            }
            if (GUI.Button(new Rect(r.x + 40, r.y + 122, 260, 40), "Переключить Полный экран"))
                Screen.fullScreen = !Screen.fullScreen;
            if (GUI.Button(new Rect(r.x + 40, r.y + 174, 260, 40), "Выйти на рабочий стол"))
                Application.Quit();
        }

        private void DrawAdminModal()
        {
            Rect r = new Rect(Screen.width * 0.5f - 210f, Screen.height * 0.5f - 160f, 420f, 320f);
            DrawRect(r, new Color(0.06f, 0.08f, 0.10f, 0.96f));
            GUI.Label(new Rect(r.x + 18, r.y + 14, 360, 26), "АДМИН-ДОСТУП (F8 — закрыть)");
            if (!_adminUnlocked)
            {
                GUI.Label(new Rect(r.x + 18, r.y + 56, 220, 22), "Введите код доступа:");
                _adminCodeInput = GUI.PasswordField(new Rect(r.x + 18, r.y + 84, 200, 28), _adminCodeInput, '*');
                if (GUI.Button(new Rect(r.x + 228, r.y + 84, 120, 28), "Войти"))
                {
                    if (_adminCodeInput == "0207") { _adminUnlocked = true; ShowToast("Админ-режим активирован!"); }
                    else ShowToast("Неверный код доступа");
                }
            }
            else
            {
                if (GUI.Button(new Rect(r.x + 18, r.y + 54, 185, 34), "+10000 Ресурсов"))
                {
                    Inventory.AddItem("wood", 10000); Inventory.AddItem("stone", 10000);
                    Inventory.AddItem("metal_frag", 10000); Inventory.AddItem("hqm", 5000);
                    Inventory.AddItem("scrap", 5000); ShowToast("Ресурсы выданы!");
                }
                if (GUI.Button(new Rect(r.x + 215, r.y + 54, 185, 34), "Выдать AK-47 + Патроны"))
                {
                    Inventory.AddItem("ak47", 1, true); Inventory.AddItem("ammo_rifle", 240);
                    Inventory.AddItem("m249", 1, true); Inventory.AddItem("c4", 10);
                    ShowToast("Военное снаряжение выдано!");
                }
                if (GUI.Button(new Rect(r.x + 18, r.y + 98, 185, 34), "Вылечить 100%"))
                {
                    if (Vitals != null) { Vitals.Health = 100f; Vitals.Hunger = 100f; Vitals.Thirst = 100f; Vitals.Radiation = 0f; }
                }
                if (GUI.Button(new Rect(r.x + 215, r.y + 98, 185, 34), "Телепорт: Аванпост"))
                {
                    if (FpsController != null)
                        FpsController.transform.position = new Vector3(120f, WorldConfigAndMonuments.GetTerrainHeight(120f, 1480f) + 2f, 1480f);
                }
            }
        }
    }
}
