using System;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Combat;
using RustIsland.Building;

namespace RustIsland.UI
{
    /// <summary>
    /// Authentic Rust-Style Clean Translucent HUD matching the reference screenshot:
    /// - Top subtle compass bar with cardinal ticks & monument direction
    /// - Bottom-center 6-slot translucent hotbar with sleek Health / Hunger / Thirst bars directly above
    /// - Bottom-right live FPS readout
    /// - Full [Tab] Inventory & Crafting, [M] Island Map, [F8] Admin Panel, [Esc] Pause Menu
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
        private float _fpsSmooth = 60f;
        private GUIStyle _centerLabel;
        private GUIStyle _smallLabel;
        private GUIStyle _fpsStyle;

        private void Awake()
        {
            _whiteTex = new Texture2D(1, 1);
            _whiteTex.SetPixel(0, 0, Color.white);
            _whiteTex.Apply();
        }

        private void EnsureStyles()
        {
            if (_centerLabel != null) return;
            _centerLabel = new GUIStyle(GUI.skin.label)
            {
                alignment = TextAnchor.MiddleCenter,
                fontSize = 12,
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(0.95f, 0.96f, 0.98f, 0.92f) }
            };
            _smallLabel = new GUIStyle(GUI.skin.label)
            {
                fontSize = 11,
                normal = { textColor = new Color(0.92f, 0.94f, 0.96f, 0.88f) }
            };
            _fpsStyle = new GUIStyle(GUI.skin.label)
            {
                alignment = TextAnchor.LowerRight,
                fontSize = 13,
                fontStyle = FontStyle.Bold,
                normal = { textColor = new Color(0.45f, 0.95f, 0.35f, 0.92f) }
            };
        }

        public void ShowToast(string msg, float sec = 3.2f)
        {
            _toastText = msg;
            _toastTimer = sec;
        }

        private void Update()
        {
            if (Time.unscaledDeltaTime > 0.0001f)
                _fpsSmooth = Mathf.Lerp(_fpsSmooth, 1f / Time.unscaledDeltaTime, 0.08f);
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
            EnsureStyles();
            DrawRustCompass();
            DrawRustHotbarAndVitals();
            DrawFpsAndInfo();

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
            DrawRect(new Rect(cx - 1.5f, cy - 1.5f, 3f, 3f), new Color(1f, 1f, 1f, 0.78f));
        }

        private void DrawRustCompass()
        {
            float w = 440f;
            float cx = Screen.width * 0.5f;
            float y = 10f;
            DrawRect(new Rect(cx - w * 0.5f, y, w, 24f), new Color(0.05f, 0.07f, 0.09f, 0.28f));

            float yaw = FpsController != null ? FpsController.transform.eulerAngles.y : 0f;
            string[] cardinals = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
            for (int i = 0; i < 8; i++)
            {
                float deg = i * 45f;
                float diff = Mathf.DeltaAngle(yaw, deg);
                if (Mathf.Abs(diff) <= 75f)
                {
                    float tx = cx + (diff / 75f) * (w * 0.46f);
                    DrawRect(new Rect(tx - 0.5f, y + 2f, 1f, 5f), new Color(1f, 1f, 1f, 0.65f));
                    GUI.Label(new Rect(tx - 16f, y + 5f, 32f, 18f), cardinals[i], _centerLabel);
                }
            }
            // Center tick indicator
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

            // Sleek Rust Horizontal Status Bars directly above the 6-slot hotbar (matching photo!)
            if (Vitals != null)
            {
                float barY = sy - 16f;
                float barH = 10f;
                float hpW = totalW * 0.48f;
                float foodW = totalW * 0.24f;
                float waterW = totalW - hpW - foodW - 10f;

                DrawVitalStrip(new Rect(sx, barY, hpW, barH), Vitals.Health / Vitals.MaxHealth,
                    new Color(0.42f, 0.76f, 0.26f, 0.92f), $"{Mathf.RoundToInt(Vitals.Health)}");
                DrawVitalStrip(new Rect(sx + hpW + 5f, barY, foodW, barH), Vitals.Hunger / 100f,
                    new Color(0.84f, 0.48f, 0.16f, 0.92f), $"{Mathf.RoundToInt(Vitals.Hunger)}");
                DrawVitalStrip(new Rect(sx + hpW + foodW + 10f, barY, waterW, barH), Vitals.Thirst / 100f,
                    new Color(0.24f, 0.66f, 0.88f, 0.92f), $"{Mathf.RoundToInt(Vitals.Thirst)}");
            }

            // Translucent 6-slot Rust Hotbar
            for (int i = 0; i < slots; i++)
            {
                Rect r = new Rect(sx + i * (sw + gap), sy, sw, sh);
                bool active = i == Inventory.ActiveHotbarIndex;
                Color bg = active ? new Color(0.22f, 0.45f, 0.66f, 0.62f) : new Color(0.12f, 0.13f, 0.14f, 0.54f);
                DrawRect(r, bg);
                if (active)
                {
                    DrawRect(new Rect(r.x, r.y, r.width, 2f), new Color(0.45f, 0.78f, 1f, 0.85f));
                    DrawRect(new Rect(r.x, r.y + r.height - 2f, r.width, 2f), new Color(0.45f, 0.78f, 1f, 0.85f));
                }

                var st = Inventory.Hotbar[i];
                GUI.Label(new Rect(r.x + 5, r.y + 3, 22, 16), $"{i + 1}", _smallLabel);
                if (st != null && !st.IsEmpty)
                {
                    string title = RustItemDatabase.Get(st.ItemId)?.DisplayName ?? st.ItemId;
                    GUI.Label(new Rect(r.x + 4, r.y + 20, sw - 8, 34), title, _centerLabel);
                    if (st.Quantity > 1)
                        GUI.Label(new Rect(r.x + 4, r.y + sh - 20, sw - 8, 16), $"x{st.Quantity}", _smallLabel);
                    if (st.MaxDurability > 0f)
                    {
                        float dur = Mathf.Clamp01(st.Durability / st.MaxDurability);
                        DrawRect(new Rect(r.x + 4, r.y + sh - 6, (sw - 8) * dur, 3f), dur > 0.3f ? new Color(0.45f, 0.85f, 0.32f) : Color.red);
                    }
                }
            }
        }

        private void DrawVitalStrip(Rect r, float pct, Color col, string val)
        {
            DrawRect(r, new Color(0.08f, 0.10f, 0.12f, 0.62f));
            DrawRect(new Rect(r.x + 1, r.y + 1, (r.width - 2) * Mathf.Clamp01(pct), r.height - 2), col);
        }

        private void DrawFpsAndInfo()
        {
            GUI.Label(new Rect(Screen.width - 130f, Screen.height - 30f, 118f, 22f),
                $"{Mathf.RoundToInt(_fpsSmooth)} FPS", _fpsStyle);
            GUI.Label(new Rect(12f, Screen.height - 26f, 440f, 20f),
                "Tab Инвентарь/Крафт • M Карта • R Перезарядка • F8 Админ • Esc Пауза", _smallLabel);
        }

        private void DrawToast()
        {
            float w = 440f;
            Rect r = new Rect((Screen.width - w) * 0.5f, 46f, w, 30f);
            DrawRect(r, new Color(0.75f, 0.24f, 0.14f, 0.90f));
            GUI.Label(r, _toastText, _centerLabel);
        }

        private void DrawInventoryAndCraft()
        {
            Rect panel = new Rect(Screen.width * 0.5f - 420f, Screen.height * 0.5f - 270f, 840f, 540f);
            DrawRect(panel, new Color(0.06f, 0.08f, 0.10f, 0.94f));
            GUI.Label(new Rect(panel.x + 18, panel.y + 12, 400, 26), "ИНВЕНТАРЬ И КРАФТ (TAB — закрыть)");

            float gx = panel.x + 18f, gy = panel.y + 48f;
            for (int i = 0; i < Inventory.Backpack.Length; i++)
            {
                int col = i % 6, row = i / 6;
                Rect r = new Rect(gx + col * 68, gy + row * 68, 62, 62);
                DrawRect(r, new Color(0.14f, 0.17f, 0.22f, 0.92f));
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
            DrawRect(new Rect(box.x + size * 0.08f, box.y + size * 0.08f, size * 0.84f, size * 0.84f), new Color(0.18f, 0.30f, 0.16f, 0.92f));
            GUI.Label(new Rect(box.x + 14, box.y + 10, 420, 26), "КАРТА ОСТРОВА 8800×8800м (M — закрыть)");

            float half = WorldConfigAndMonuments.IslandSize * 0.5f;
            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                float mx = box.x + ((m.X + half) / WorldConfigAndMonuments.IslandSize) * size;
                float mz = box.y + ((half - m.Z) / WorldConfigAndMonuments.IslandSize) * size;
                DrawRect(new Rect(mx - 5, mz - 5, 10, 10), m.Radiation > 0f ? Color.yellow : Color.white);
                GUI.Label(new Rect(mx + 8, mz - 8, 160, 22), m.Name);
            }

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
