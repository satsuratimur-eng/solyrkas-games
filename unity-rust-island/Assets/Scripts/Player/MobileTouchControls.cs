using UnityEngine;
using RustIsland.Core;
using RustIsland.UI;

namespace RustIsland.Player
{
    /// <summary>
    /// Native Landscape Android Multi-Touch Controller for Rust Island 3D:
    /// - Enforces Landscape Left/Right orientation + 60 FPS target + Screen NeverSleep on Android
    /// - Independent multi-touch finger tracking: Left-Thumb Virtual Joystick (auto-sprint at outer rim)
    ///   + Right-Side Touch Camera Look Drag + simultaneous Fire/ADS/Jump/Crouch/Reload/Action buttons
    /// - Dynamic contextual [E] Action button lighting up when aiming at Crates, Cars, Boats, Doors, Quarries, Shops
    /// - Cleanly scales UI to virtual 1280x720 coordinates so every control is large & ergonomic on any phone DPI!
    /// </summary>
    public class MobileTouchControls : MonoBehaviour
    {
        public static MobileTouchControls Instance { get; private set; }

        public static bool IsMobileActive
        {
            get
            {
#if UNITY_ANDROID || UNITY_IOS
                return true;
#else
                return Instance != null && Instance.ForceDesktopPreview;
#endif
            }
        }

        public bool ForceDesktopPreview = false;

        // Live Frame Touch Inputs read by FPS Controller, Weapons, Building, Vehicles & Director
        public Vector2 MoveAxis { get; private set; }
        public Vector2 LookDelta { get; private set; }
        public bool SprintHeld { get; private set; }
        public bool CrouchToggled { get; private set; }
        public bool AimToggled { get; private set; }
        public bool FireHeld { get; private set; }
        public bool FireDown { get; private set; }
        public bool JumpDown { get; private set; }
        public bool ReloadDown { get; private set; }
        public bool AmmoCycleDown { get; private set; }
        public bool InteractDown { get; private set; }
        public bool BuildNextDown { get; private set; }
        public bool BuildRotateDown { get; private set; }
        public bool HammerUpgradeDown { get; private set; }
        public bool HeadlightsDown { get; private set; }

        private int _joyFingerId = -1;
        private Vector2 _joyOriginScreen;
        private Vector2 _joyCurrentScreen;
        private int _lookFingerId = -1;
        private Vector2 _lastLookPos;
        private int _fireFingerId = -1;
        private bool _prevFireHeld;

        private Texture2D _circleTex;
        private Texture2D _whiteTex;
        private GUIStyle _btnStyle;
        private GUIStyle _actionBtnStyle;

        public const float VirtualW = 1280f;
        public const float VirtualH = 720f;

        private void Awake()
        {
            Instance = this;
#if UNITY_ANDROID || UNITY_IOS
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.orientation = ScreenOrientation.AutoRotation;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;
            Application.targetFrameRate = 60;
#endif
            _whiteTex = new Texture2D(1, 1);
            _whiteTex.SetPixel(0, 0, Color.white);
            _whiteTex.Apply();
            _circleTex = MakeCircleTex(96);
        }

        private Texture2D MakeCircleTex(int size)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, false);
            var px = new Color[size * size];
            float c = size * 0.5f, r = c - 2f;
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float d = Mathf.Sqrt((x - c) * (x - c) + (y - c) * (y - c));
                float a = Mathf.Clamp01((r - d) * 0.7f);
                px[y * size + x] = new Color(1f, 1f, 1f, a);
            }
            tex.SetPixels(px);
            tex.Apply();
            return tex;
        }

        public void ConsumeFrameTriggers()
        {
            FireDown = false;
            JumpDown = false;
            ReloadDown = false;
            AmmoCycleDown = false;
            InteractDown = false;
            BuildNextDown = false;
            BuildRotateDown = false;
            HammerUpgradeDown = false;
            HeadlightsDown = false;
        }

        private void LateUpdate()
        {
            // Clear one-shot triggers at end of frame after all Update() listeners have read them
            ConsumeFrameTriggers();
        }

        private void Update()
        {
            if (!IsMobileActive) return;

            var hud = FindFirstObjectByType<RustIslandHUD>();
            var fps = FindFirstObjectByType<FirstPersonController>();
            bool menuOpen = fps != null && fps.ControlsLocked;

            LookDelta = Vector2.zero;
            if (menuOpen)
            {
                MoveAxis = Vector2.zero;
                SprintHeld = false;
                FireHeld = false;
                _joyFingerId = -1;
                _lookFingerId = -1;
                _fireFingerId = -1;
                return;
            }

            float joyMaxRadius = Screen.height * 0.14f;
            float leftZoneMaxX = Screen.width * 0.42f;
            float rightButtonsMinX = Screen.width * 0.78f;
            float rightButtonsMaxY = Screen.height * 0.62f; // screen y=0 is bottom in Input.touches!

            bool foundJoy = false, foundLook = false, foundFire = false;

            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch t = Input.GetTouch(i);

                // Ignore top HUD button strip (top 14% of screen -> screen y > 0.86 * H)
                if (t.phase == TouchPhase.Began && t.position.y > Screen.height * 0.85f) continue;

                // 1. Left-half Virtual Movement Joystick
                if (t.fingerId == _joyFingerId || (_joyFingerId == -1 && t.phase == TouchPhase.Began && t.position.x < leftZoneMaxX && t.position.y < Screen.height * 0.75f))
                {
                    if (t.phase == TouchPhase.Began)
                    {
                        _joyFingerId = t.fingerId;
                        _joyOriginScreen = t.position;
                        _joyCurrentScreen = t.position;
                    }
                    else if (t.phase == TouchPhase.Moved || t.phase == TouchPhase.Stationary)
                    {
                        _joyCurrentScreen = t.position;
                    }
                    else if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled)
                    {
                        _joyFingerId = -1;
                    }
                    foundJoy = (_joyFingerId != -1);
                    continue;
                }

                // 2. Right-half Smooth Look Drag (outside dedicated action button cluster on far bottom-right)
                bool inActionButtons = t.position.x > rightButtonsMinX && t.position.y < rightButtonsMaxY;
                if (t.fingerId == _lookFingerId || (_lookFingerId == -1 && t.phase == TouchPhase.Began && t.position.x >= leftZoneMaxX && !inActionButtons))
                {
                    if (t.phase == TouchPhase.Began)
                    {
                        _lookFingerId = t.fingerId;
                        _lastLookPos = t.position;
                    }
                    else if (t.phase == TouchPhase.Moved)
                    {
                        Vector2 delta = t.position - _lastLookPos;
                        _lastLookPos = t.position;
                        LookDelta += delta * (0.18f / Mathf.Max(0.5f, Screen.dpi > 0 ? Screen.dpi / 160f : 1f));
                    }
                    else if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled)
                    {
                        _lookFingerId = -1;
                    }
                    foundLook = (_lookFingerId != -1);
                    continue;
                }

                // 3. Dedicated Bottom-Right Fire Button Hold Tracking (allows holding auto rifles smoothly!)
                Rect fireTouchArea = new Rect(Screen.width * 0.82f, Screen.height * 0.14f, Screen.width * 0.15f, Screen.height * 0.24f);
                if (t.fingerId == _fireFingerId || (_fireFingerId == -1 && t.phase == TouchPhase.Began && fireTouchArea.Contains(t.position)))
                {
                    if (t.phase == TouchPhase.Began) { _fireFingerId = t.fingerId; FireDown = true; }
                    else if (t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled) { _fireFingerId = -1; }
                    foundFire = (_fireFingerId != -1);
                }
            }

            if (!foundJoy) { _joyFingerId = -1; MoveAxis = Vector2.zero; SprintHeld = false; }
            else
            {
                Vector2 diff = _joyCurrentScreen - _joyOriginScreen;
                float mag = diff.magnitude;
                Vector2 clamped = mag > joyMaxRadius ? diff.normalized * joyMaxRadius : diff;
                MoveAxis = clamped / Mathf.Max(1f, joyMaxRadius);
                SprintHeld = MoveAxis.y > 0.80f;
            }
            if (!foundLook) _lookFingerId = -1;

            FireHeld = foundFire;
            if (FireHeld && !_prevFireHeld) FireDown = true;
            _prevFireHeld = FireHeld;
        }

        private void EnsureStyles()
        {
            if (_btnStyle != null) return;
            _btnStyle = new GUIStyle(GUI.skin.button)
            {
                fontSize = 15,
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter,
                normal = { textColor = new Color(0.96f, 0.97f, 0.99f, 0.96f) }
            };
            _actionBtnStyle = new GUIStyle(GUI.skin.button)
            {
                fontSize = 16,
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter,
                normal = { textColor = Color.white }
            };
        }

        private void OnGUI()
        {
            if (!IsMobileActive) return;
            var fps = FindFirstObjectByType<FirstPersonController>();
            if (fps != null && fps.ControlsLocked) return;

            EnsureStyles();
            Matrix4x4 prevMat = GUI.matrix;
            float sx = Screen.width / VirtualW;
            float sy = Screen.height / VirtualH;
            GUI.matrix = Matrix4x4.TRS(Vector3.zero, Quaternion.identity, new Vector3(sx, sy, 1f));

            var hud = FindFirstObjectByType<RustIslandHUD>();
            var inv = FindFirstObjectByType<InventoryAndDurability>();
            var dir = WorldGameplayDirector.Instance;
            bool inVehicle = fps != null && fps.IsInVehicle;

            // 1. Left-Thumb Virtual Joystick Visual (bottom-left)
            Vector2 jCenter = _joyFingerId != -1
                ? new Vector2(_joyOriginScreen.x / sx, (Screen.height - _joyOriginScreen.y) / sy)
                : new Vector2(150f, VirtualH - 150f);
            DrawCircle(jCenter, 82f, new Color(0.08f, 0.10f, 0.12f, 0.42f));
            DrawCircle(jCenter + new Vector2(MoveAxis.x, -MoveAxis.y) * 52f, 34f,
                SprintHeld ? new Color(0.28f, 0.88f, 0.42f, 0.82f) : new Color(0.88f, 0.92f, 0.96f, 0.72f));

            // 2. Top-Right Finger-Friendly Mobile Menu Strip (Chat / Inventory / Map / Emotes / Admin / Pause)
            float mx = VirtualW - 458f;
            if (GUI.Button(new Rect(mx,        44f, 62f, 40f), "ЧАТ",    _btnStyle)) hud?.MobileToggleChat();
            if (GUI.Button(new Rect(mx + 66f,  44f, 74f, 40f), "РЮКЗАК", _btnStyle)) hud?.MobileToggleInventory();
            if (GUI.Button(new Rect(mx + 144f, 44f, 70f, 40f), "КАРТА",  _btnStyle)) hud?.MobileToggleMap();
            if (GUI.Button(new Rect(mx + 218f, 44f, 76f, 40f), "ЭМОЦИИ", _btnStyle)) hud?.MobileToggleEmotes();
            if (GUI.Button(new Rect(mx + 298f, 44f, 72f, 40f), "АДМИН",  _btnStyle)) hud?.MobileToggleAdmin();
            if (GUI.Button(new Rect(mx + 374f, 44f, 70f, 40f), "МЕНЮ",   _btnStyle)) hud?.MobileTogglePause();

            // 3. Contextual Big Green [E] Action Button whenever looking at Crate / Door / Car / Boat / Quarry / Shop / Crop!
            string prompt = dir != null ? dir.CurrentPromptText : "";
            if (!string.IsNullOrEmpty(prompt) || inVehicle)
            {
                Color prev = GUI.backgroundColor;
                GUI.backgroundColor = new Color(0.16f, 0.82f, 0.34f, 0.96f);
                string lbl = inVehicle ? "ВЫЙТИ ИЗ ТРАНСПОРТА [E]" : prompt.Replace("[E] ", "").Replace("[ЛКМ] ", "");
                if (GUI.Button(new Rect(VirtualW * 0.5f - 150f, VirtualH - 210f, 300f, 54f), lbl, _actionBtnStyle))
                {
                    if (inVehicle) dir?.ExitVehicle();
                    else InteractDown = true;
                }
                GUI.backgroundColor = prev;
            }

            // 4. Right-Side Ergonomic Action Buttons (Landscape Thumb Cluster!)
            if (inVehicle)
            {
                if (GUI.Button(new Rect(VirtualW - 150f, VirtualH - 180f, 124f, 56f), "ФАРЫ [F]", _btnStyle))
                    HeadlightsDown = true;
            }
            else
            {
                // Big Primary FIRE / HIT button
                Color prev = GUI.backgroundColor;
                GUI.backgroundColor = FireHeld ? new Color(0.95f, 0.24f, 0.16f, 0.92f) : new Color(0.84f, 0.26f, 0.16f, 0.78f);
                if (GUI.Button(new Rect(VirtualW - 178f, VirtualH - 212f, 146f, 114f), "ОГОНЬ /\nУДАР", _actionBtnStyle))
                    FireDown = true;
                GUI.backgroundColor = prev;

                // Secondary Left-Side Fire button (so you can aim with right thumb & shoot with left!)
                if (GUI.Button(new Rect(28f, VirtualH - 335f, 92f, 64f), "ОГОНЬ", _btnStyle))
                    FireDown = true;

                // ADS Aim Toggle
                GUI.backgroundColor = AimToggled ? new Color(0.24f, 0.72f, 0.96f, 0.90f) : new Color(0.14f, 0.18f, 0.22f, 0.76f);
                if (GUI.Button(new Rect(VirtualW - 284f, VirtualH - 212f, 96f, 54f), AimToggled ? "ПРИЦЕЛ ✓" : "ПРИЦЕЛ", _btnStyle))
                    AimToggled = !AimToggled;
                GUI.backgroundColor = prev;

                // Jump & Crouch
                if (GUI.Button(new Rect(VirtualW - 152f, VirtualH - 286f, 120f, 60f), "ПРЫЖОК", _btnStyle))
                    JumpDown = true;
                GUI.backgroundColor = CrouchToggled ? new Color(0.24f, 0.72f, 0.96f, 0.88f) : new Color(0.14f, 0.18f, 0.22f, 0.76f);
                if (GUI.Button(new Rect(VirtualW - 284f, VirtualH - 148f, 96f, 50f), CrouchToggled ? "СИДЯ ✓" : "ПРИСЕСТЬ", _btnStyle))
                    CrouchToggled = !CrouchToggled;
                GUI.backgroundColor = prev;

                // Contextual Firearm / Building Plan / Hammer Buttons
                var active = inv != null ? inv.ActiveSlot : null;
                var def = (active != null && !active.IsEmpty) ? RustItemDatabase.Get(active.ItemId) : null;
                if (def != null && def.MagazineSize > 0 && def.Id != "bow")
                {
                    if (GUI.Button(new Rect(VirtualW - 284f, VirtualH - 286f, 120f, 56f), "ПЕРЕЗАР.", _btnStyle))
                        ReloadDown = true;
                    if (GUI.Button(new Rect(VirtualW - 394f, VirtualH - 212f, 102f, 54f), "ПАТРОНЫ", _btnStyle))
                        AmmoCycleDown = true;
                }
                else if (def != null && def.Id == "plan")
                {
                    if (GUI.Button(new Rect(VirtualW - 284f, VirtualH - 286f, 120f, 56f), "ФОРМА [Q]", _btnStyle))
                        BuildNextDown = true;
                    if (GUI.Button(new Rect(VirtualW - 394f, VirtualH - 212f, 102f, 54f), "ПОВОР. [R]", _btnStyle))
                        BuildRotateDown = true;
                }
                else if (def != null && def.Id == "hammer")
                {
                    if (GUI.Button(new Rect(VirtualW - 284f, VirtualH - 286f, 120f, 56f), "УЛУЧШИТЬ", _btnStyle))
                        HammerUpgradeDown = true;
                }
            }

            GUI.matrix = prevMat;
        }

        private void DrawCircle(Vector2 center, float radius, Color col)
        {
            if (_circleTex == null) return;
            Color prev = GUI.color;
            GUI.color = col;
            GUI.DrawTexture(new Rect(center.x - radius, center.y - radius, radius * 2f, radius * 2f), _circleTex);
            GUI.color = prev;
        }
    }
}
