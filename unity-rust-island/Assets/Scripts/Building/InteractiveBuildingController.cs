using System;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Systems;
using RustIsland.UI;

namespace RustIsland.Building
{
    /// <summary>
    /// Full Interactive Rust Building & Wiring Controller:
    /// - Building Plan ('plan'): live translucent 3D snap ghost (Square/Triangle Foundations & Floors, Walls, Doorways, Windows, Stairs)
    ///   [Q] / Mouse Wheel cycles piece, [R] rotates 90 deg, LMB places twig piece (consumes Wood).
    /// - Hammer ('hammer'): RMB opens Upgrade Wheel (Wood / Stone / Metal / HQM), LMB repairs damaged piece.
    /// - Separately Craftable Doors (Wood/Metal/Garage/HQM), Windows, Code Locks, High External Fences & Gates.
    /// - Deployables (TC, Sleeping Bag, Campfire, Furnace, Storage Box, Repair Bench, WB1/2/3, Eng WB).
    /// - Electricity (Windmill, Solar Panel, Battery, Splitter, Switch, Ceiling Light, Auto-Turret) + Wire Tool ('wire_tool').
    /// - Farming (Tarp Planter Box, Water Pump, Water Purifier, Sprinkler) + Hose Tool ('hose_tool').
    /// </summary>
    public class InteractiveBuildingController : MonoBehaviour
    {
        public Camera PlayerCamera;
        public InventoryAndDurability Inventory;
        public FirstPersonController FpsController;
        public RustIslandHUD Hud;

        public static readonly string[] PlanPieces = {
            "foundation", "tri_foundation", "wall", "doorway", "window", "floor", "tri_floor", "stairs"
        };
        public static readonly string[] PlanLabels = {
            "Фундамент", "Треуг. фундамент", "Стена", "Дверной проём", "Оконный проём", "Потолок/Пол", "Треуг. потолок", "Лестница"
        };

        public int SelectedPlanIndex = 0;
        public float RotationYaw = 0f;
        public string ActiveBuildHint = "";

        private GameObject _ghostObj;
        private Renderer _ghostRenderer;
        private Material _ghostValidMat;
        private Material _ghostInvalidMat;
        private ElectricNode _pendingWireSource;
        private FarmingAndPlumbingSystem.PlumbingNode _pendingHoseSource;

        private void Start()
        {
            if (PlayerCamera == null) PlayerCamera = Camera.main;
            if (Inventory == null) Inventory = GetComponent<InventoryAndDurability>();
            if (FpsController == null) FpsController = GetComponent<FirstPersonController>();
            if (Hud == null) Hud = GetComponent<RustIslandHUD>();

            _ghostValidMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            _ghostValidMat.color = new Color(0.22f, 0.72f, 1.0f, 0.75f);
            _ghostInvalidMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            _ghostInvalidMat.color = new Color(0.95f, 0.25f, 0.20f, 0.75f);

            _ghostObj = GameObject.CreatePrimitive(PrimitiveType.Cube);
            _ghostObj.name = "BuildGhostPreview";
            Destroy(_ghostObj.GetComponent<Collider>());
            _ghostRenderer = _ghostObj.GetComponent<Renderer>();
            _ghostRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            _ghostObj.SetActive(false);
        }

        private void Update()
        {
            ActiveBuildHint = "";
            if (FpsController != null && (FpsController.ControlsLocked || FpsController.IsInVehicle))
            {
                if (_ghostObj != null) _ghostObj.SetActive(false);
                return;
            }
            if (Inventory == null || PlayerCamera == null) return;

            var slot = Inventory.ActiveSlot;
            if (slot == null || slot.IsEmpty)
            {
                if (_ghostObj != null) _ghostObj.SetActive(false);
                return;
            }

            string id = slot.ItemId;
            var def = RustItemDatabase.Get(id);
            if (def == null) { _ghostObj.SetActive(false); return; }

            if (id == "plan")
            {
                HandleBuildingPlan();
                return;
            }
            if (id == "hammer")
            {
                _ghostObj.SetActive(false);
                HandleHammer();
                return;
            }
            if (id == "wire_tool")
            {
                _ghostObj.SetActive(false);
                HandleWireTool();
                return;
            }
            if (id == "hose_tool")
            {
                _ghostObj.SetActive(false);
                HandleHoseTool();
                return;
            }
            if (id == "codelock")
            {
                _ghostObj.SetActive(false);
                HandleCodeLockInstall();
                return;
            }

            bool isPlaceable = !string.IsNullOrEmpty(def.PlaceKind)
                || def.Category == ItemCategory.Door
                || def.Category == ItemCategory.WindowItem;

            if (isPlaceable)
            {
                HandleDeployablePlacement(def);
                return;
            }

            if (_ghostObj != null) _ghostObj.SetActive(false);
        }

        private void HandleBuildingPlan()
        {
            var mob = MobileTouchControls.Instance;
            bool useMob = MobileTouchControls.IsMobileActive && mob != null;
            if (Input.GetKeyDown(KeyCode.Q) || Input.mouseScrollDelta.y > 0.1f || (useMob && mob.BuildNextDown))
                SelectedPlanIndex = (SelectedPlanIndex + 1) % PlanPieces.Length;
            else if (Input.mouseScrollDelta.y < -0.1f)
                SelectedPlanIndex = (SelectedPlanIndex + PlanPieces.Length - 1) % PlanPieces.Length;

            if (Input.GetKeyDown(KeyCode.R) || (useMob && mob.BuildRotateDown))
                RotationYaw = (RotationYaw + 90f) % 360f;

            string kind = PlanPieces[SelectedPlanIndex];
            ActiveBuildHint = $"План: {PlanLabels[SelectedPlanIndex]} | [ЛКМ] Построить (25 дер.) • [Q/Колесо] Форма • [R] Повернуть";

            if (!GetAimPlacement(10f, out Vector3 hitPt))
            {
                _ghostObj.SetActive(false);
                return;
            }

            Vector3 snapped = SnapToRustGrid(hitPt, kind);
            bool valid = !WorldConfigAndMonuments.IsInSafeZone(snapped) && Inventory.CountItem("wood") >= 25;

            _ghostObj.SetActive(true);
            _ghostObj.transform.position = snapped;
            _ghostObj.transform.rotation = Quaternion.Euler(0f, RotationYaw, 0f);
            _ghostObj.transform.localScale = GetPieceDimensions(kind);
            _ghostRenderer.sharedMaterial = valid ? _ghostValidMat : _ghostInvalidMat;

            if (useMob ? mob.FireDown : Input.GetMouseButtonDown(0))
            {
                if (WorldConfigAndMonuments.IsInSafeZone(snapped)) { Hud?.ShowToast("Нельзя строить в мирном Аванпосте!"); return; }
                if (!Inventory.ConsumeItem("wood", 25)) { Hud?.ShowToast("Нужно 25 дерева для каркаса!"); return; }

                SpawnStructurePiece(kind, snapped, Quaternion.Euler(0f, RotationYaw, 0f), BuildTier.Twig);
                RealisticAudioManager.Instance?.Play3D("build_place", snapped, 0.85f, 45f);
            }
        }

        private void HandleHammer()
        {
            ActiveBuildHint = "Киянка: [ПКМ] Улучшить постройку • [ЛКМ] Починить";
            if (!Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 6.5f)) return;
            var bp = hit.collider.GetComponentInParent<BuildingPiece>();
            if (bp == null) return;

            ActiveBuildHint = $"{bp.Kind} ({bp.Tier}) HP: {Mathf.RoundToInt(bp.Hp)}/{Mathf.RoundToInt(bp.MaxHp)} | [ПКМ] Улучшить • [ЛКМ] Починить";

            var mob = MobileTouchControls.Instance;
            bool useMob = MobileTouchControls.IsMobileActive && mob != null;
            if (Input.GetMouseButtonDown(1) || (useMob && mob.HammerUpgradeDown))
            {
                Hud?.OpenHammerUpgrade(bp);
            }
            else if ((useMob ? mob.FireDown : Input.GetMouseButtonDown(0)) && bp.Hp < bp.MaxHp)
            {
                string matId = bp.Tier <= BuildTier.Wood ? "wood" : (bp.Tier == BuildTier.Stone ? "stone" : (bp.Tier == BuildTier.Metal ? "metal" : "hqm"));
                int cost = bp.Tier == BuildTier.HQM ? 2 : 25;
                if (Inventory.ConsumeItem(matId, cost))
                {
                    bp.Hp = Mathf.Min(bp.MaxHp, bp.Hp + bp.MaxHp * 0.35f);
                    RealisticAudioManager.Instance?.Play3D("build_upgrade", bp.transform.position, 0.8f, 35f);
                    Hud?.ShowToast($"Отремонтировано ({Mathf.RoundToInt(bp.Hp)}/{Mathf.RoundToInt(bp.MaxHp)} HP)");
                }
                else Hud?.ShowToast($"Для ремонта нужно: {cost} {RustItemDatabase.Get(matId)?.DisplayName}");
            }
        }

        private void HandleCodeLockInstall()
        {
            ActiveBuildHint = "Кодовый замок: наведите на дверь/ворота и нажмите [ЛКМ]";
            if (!Input.GetMouseButtonDown(0)) return;
            if (!Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 5.5f)) return;
            var bp = hit.collider.GetComponentInParent<BuildingPiece>();
            if (bp == null || !(bp.Kind.Contains("door") || bp.Kind.Contains("gate")))
            {
                Hud?.ShowToast("Наведите на дверь или ворота!");
                return;
            }
            if (bp.HasCodeLock) { Hud?.ShowToast("Кодовый замок уже установлен!"); return; }
            if (Inventory.ConsumeItem("codelock", 1))
            {
                bp.HasCodeLock = true;
                var pad = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pad.name = "CodeLockPad";
                Destroy(pad.GetComponent<Collider>());
                pad.transform.SetParent(bp.transform, false);
                pad.transform.localPosition = new Vector3(0.42f, 0.1f, 0.14f);
                pad.transform.localScale = new Vector3(0.18f, 0.24f, 0.08f);
                var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
                m.color = new Color(0.18f, 0.85f, 0.26f);
                pad.GetComponent<Renderer>().sharedMaterial = m;
                RealisticAudioManager.Instance?.Play2D("c4_beep", 0.75f);
                Hud?.OpenCodeLock(bp);
            }
        }

        private void HandleWireTool()
        {
            ActiveBuildHint = _pendingWireSource == null
                ? "Провода: [ЛКМ] по источнику питания (ветряк/панель/аккумулятор/выключатель)"
                : $"Провод от {_pendingWireSource.DeviceType}: [ЛКМ] по потребителю (аккумулятор/лампа/турель) • [ПКМ] Отмена";

            if (Input.GetMouseButtonDown(1)) { _pendingWireSource = null; return; }
            if (!Input.GetMouseButtonDown(0)) return;
            if (!Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 12f)) return;
            var node = hit.collider.GetComponentInParent<ElectricNode>();
            if (node == null) { Hud?.ShowToast("Наведите на электроприбор!"); return; }

            if (_pendingWireSource == null)
            {
                _pendingWireSource = node;
                RealisticAudioManager.Instance?.Play2D("c4_beep", 0.55f, 1.0f, 1.05f);
            }
            else if (_pendingWireSource != node)
            {
                ElectricityAndTurretSystem.Instance?.ConnectWire(_pendingWireSource, node);
                Hud?.ShowToast($"Провод подключён: {_pendingWireSource.DeviceType} -> {node.DeviceType}!");
                _pendingWireSource = null;
            }
        }

        private void HandleHoseTool()
        {
            ActiveBuildHint = _pendingHoseSource == null
                ? "Шланг: [ЛКМ] по Водяному насосу или Опреснителю"
                : $"Шланг от {_pendingHoseSource.Kind}: [ЛКМ] по Опреснителю или Разбрызгивателю • [ПКМ] Отмена";

            if (Input.GetMouseButtonDown(1)) { _pendingHoseSource = null; return; }
            if (!Input.GetMouseButtonDown(0)) return;
            if (!Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 12f)) return;
            var node = hit.collider.GetComponentInParent<FarmingAndPlumbingSystem.PlumbingNode>();
            if (node == null) { Hud?.ShowToast("Наведите на насос, опреснитель или разбрызгиватель!"); return; }

            if (_pendingHoseSource == null)
            {
                _pendingHoseSource = node;
                RealisticAudioManager.Instance?.Play2D("water_splash", 0.5f);
            }
            else if (_pendingHoseSource != node)
            {
                if (FarmingAndPlumbingSystem.Instance != null && FarmingAndPlumbingSystem.Instance.ConnectHose(_pendingHoseSource, node))
                    Hud?.ShowToast($"Шланг подключён: {_pendingHoseSource.Kind} -> {node.Kind}!");
                else
                    Hud?.ShowToast("Схема водопровода: Насос -> Опреснитель -> Разбрызгиватель!");
                _pendingHoseSource = null;
            }
        }

        private void HandleDeployablePlacement(ItemDef def)
        {
            var mob = MobileTouchControls.Instance;
            bool useMob = MobileTouchControls.IsMobileActive && mob != null;
            if (Input.GetKeyDown(KeyCode.R) || (useMob && mob.BuildRotateDown)) RotationYaw = (RotationYaw + 45f) % 360f;
            ActiveBuildHint = $"Установка: {def.DisplayName} | [ЛКМ] Поставить • [R] Повернуть";

            if (!GetAimPlacement(10f, out Vector3 hitPt)) { _ghostObj.SetActive(false); return; }
            bool valid = !WorldConfigAndMonuments.IsInSafeZone(hitPt);

            Vector3 dim = GetDeployableDimensions(def.Id);
            Vector3 pos = hitPt + Vector3.up * (dim.y * 0.5f);
            _ghostObj.SetActive(true);
            _ghostObj.transform.position = pos;
            _ghostObj.transform.rotation = Quaternion.Euler(0f, RotationYaw, 0f);
            _ghostObj.transform.localScale = dim;
            _ghostRenderer.sharedMaterial = valid ? _ghostValidMat : _ghostInvalidMat;

            if (useMob ? mob.FireDown : Input.GetMouseButtonDown(0))
            {
                if (!valid) { Hud?.ShowToast("Нельзя размещать в мирном Аванпосте!"); return; }
                if (!Inventory.ConsumeItem(def.Id, 1)) return;
                SpawnDeployable(def, pos, Quaternion.Euler(0f, RotationYaw, 0f), dim);
                RealisticAudioManager.Instance?.Play3D("build_place", pos, 0.85f, 45f);
                Hud?.ShowToast($"Установлено: {def.DisplayName}");
            }
        }

        private bool GetAimPlacement(float maxDist, out Vector3 point)
        {
            if (Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, maxDist))
            {
                point = hit.point;
                return true;
            }
            point = Vector3.zero;
            return false;
        }

        private Vector3 SnapToRustGrid(Vector3 pt, string kind)
        {
            float g = BuildingSystem.GridStep;
            float sx = Mathf.Round(pt.x / g) * g;
            float sz = Mathf.Round(pt.z / g) * g;
            float baseY = WorldConfigAndMonuments.GetTerrainHeight(sx, sz);
            float sy = pt.y > baseY + 1.4f ? Mathf.Round((pt.y - baseY) / 3.0f) * 3.0f + baseY : baseY;

            if (kind == "foundation" || kind == "tri_foundation") return new Vector3(sx, sy + 0.35f, sz);
            if (kind == "floor" || kind == "tri_floor") return new Vector3(sx, sy + 3.05f, sz);
            return new Vector3(sx, sy + 1.55f, sz);
        }

        private Vector3 GetPieceDimensions(string kind) => kind switch
        {
            "foundation"     => new Vector3(3.2f, 0.7f, 3.2f),
            "tri_foundation" => new Vector3(2.8f, 0.7f, 2.4f),
            "wall"           => new Vector3(3.2f, 3.0f, 0.24f),
            "doorway"        => new Vector3(3.2f, 3.0f, 0.24f),
            "window"         => new Vector3(3.2f, 3.0f, 0.24f),
            "floor"          => new Vector3(3.2f, 0.22f, 3.2f),
            "tri_floor"      => new Vector3(2.8f, 0.22f, 2.4f),
            "stairs"         => new Vector3(3.0f, 2.8f, 3.2f),
            _                => new Vector3(3.2f, 3.0f, 0.24f)
        };

        private Vector3 GetDeployableDimensions(string id) => id switch
        {
            "ext_wall_wood"  => new Vector3(5.6f, 4.2f, 0.45f),
            "ext_wall_stone" => new Vector3(5.6f, 4.4f, 0.55f),
            "ext_gate_wood"  => new Vector3(6.2f, 4.4f, 0.50f),
            "ext_gate_stone" => new Vector3(6.2f, 4.5f, 0.60f),
            "door_wood" or "door_metal" or "door_hqm" => new Vector3(1.45f, 2.55f, 0.14f),
            "door_garage"    => new Vector3(2.8f, 2.75f, 0.16f),
            "window_wood" or "window_metal" or "window_hqm" => new Vector3(1.8f, 1.35f, 0.14f),
            "windmill"       => new Vector3(2.4f, 9.5f, 2.4f),
            "solar_panel"    => new Vector3(2.2f, 1.2f, 1.2f),
            "planter_tarp"   => new Vector3(2.6f, 0.45f, 2.6f),
            "furnace"        => new Vector3(1.4f, 1.9f, 1.4f),
            "campfire"       => new Vector3(1.1f, 0.35f, 1.1f),
            "auto_turret"    => new Vector3(1.0f, 1.4f, 1.0f),
            _                => new Vector3(1.6f, 1.3f, 1.1f)
        };

        public BuildingPiece SpawnStructurePiece(string kind, Vector3 pos, Quaternion rot, BuildTier tier)
        {
            var root = new GameObject($"Build_{kind}");
            root.transform.position = pos;
            root.transform.rotation = rot;

            var bp = root.AddComponent<BuildingPiece>();
            bp.PieceId = Guid.NewGuid().ToString("N");
            bp.Kind = kind;
            bp.Tier = tier;
            bp.MaxHp = BuildingPiece.TierMaxHp[(int)tier];
            bp.Hp = bp.MaxHp;

            if (kind == "doorway")
            {
                MakeSubBox(root.transform, new Vector3(-1.15f, 0f, 0f), new Vector3(0.90f, 3.0f, 0.24f));
                MakeSubBox(root.transform, new Vector3(1.15f, 0f, 0f), new Vector3(0.90f, 3.0f, 0.24f));
                MakeSubBox(root.transform, new Vector3(0f, 1.28f, 0f), new Vector3(1.42f, 0.46f, 0.24f));
            }
            else if (kind == "window")
            {
                MakeSubBox(root.transform, new Vector3(0f, -1.05f, 0f), new Vector3(3.2f, 0.90f, 0.24f));
                MakeSubBox(root.transform, new Vector3(0f, 1.15f, 0f), new Vector3(3.2f, 0.70f, 0.24f));
                MakeSubBox(root.transform, new Vector3(-1.2f, 0.08f, 0f), new Vector3(0.80f, 1.45f, 0.24f));
                MakeSubBox(root.transform, new Vector3(1.2f, 0.08f, 0f), new Vector3(0.80f, 1.45f, 0.24f));
            }
            else if (kind == "stairs")
            {
                for (int s = 0; s < 6; s++)
                    MakeSubBox(root.transform, new Vector3(0f, -1.2f + s * 0.48f, -1.25f + s * 0.50f), new Vector3(2.9f, 0.24f, 0.55f));
            }
            else
            {
                MakeSubBox(root.transform, Vector3.zero, GetPieceDimensions(kind));
            }

            bp.ApplyTierVisual();
            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            BuildingSystem.Instance?.RegisterPiece(bp);
            return bp;
        }

        private void SpawnDeployable(ItemDef def, Vector3 pos, Quaternion rot, Vector3 dim)
        {
            var go = new GameObject($"Deploy_{def.Id}");
            go.transform.position = pos;
            go.transform.rotation = rot;

            // 1. Compound High External Fences & Double Drive-Through Gates / Doors / Windows
            if (def.Category == ItemCategory.Door || def.Category == ItemCategory.WindowItem || def.Id.StartsWith("ext_"))
            {
                var bp = go.AddComponent<BuildingPiece>();
                bp.PieceId = Guid.NewGuid().ToString("N");
                bp.Kind = def.Id;
                bp.Tier = def.Id.Contains("hqm") ? BuildTier.HQM
                        : (def.Id.Contains("metal") || def.Id.Contains("garage") ? BuildTier.Metal
                        : (def.Id.Contains("stone") ? BuildTier.Stone : BuildTier.Wood));
                bp.MaxHp = def.PlaceHp;
                bp.Hp = def.PlaceHp;

                if (def.Id.Contains("gate"))
                {
                    var leftPivot = new GameObject("LeftGateLeaf").transform;
                    leftPivot.SetParent(go.transform, false);
                    leftPivot.localPosition = new Vector3(-dim.x * 0.5f, 0f, 0f);
                    MakeSubBox(leftPivot, new Vector3(dim.x * 0.25f, 0f, 0f), new Vector3(dim.x * 0.48f, dim.y, dim.z));

                    var rightPivot = new GameObject("RightGateLeaf").transform;
                    rightPivot.SetParent(go.transform, false);
                    rightPivot.localPosition = new Vector3(dim.x * 0.5f, 0f, 0f);
                    MakeSubBox(rightPivot, new Vector3(-dim.x * 0.25f, 0f, 0f), new Vector3(dim.x * 0.48f, dim.y, dim.z));

                    bp.LeftGateLeaf = leftPivot;
                    bp.RightGateLeaf = rightPivot;
                    var col = go.AddComponent<BoxCollider>();
                    col.size = dim;
                    bp.CenterGateCollider = col;
                }
                else if (def.Category == ItemCategory.Door)
                {
                    var pivot = new GameObject("DoorLeaf").transform;
                    pivot.SetParent(go.transform, false);
                    pivot.localPosition = new Vector3(-dim.x * 0.5f, 0f, 0f);
                    MakeSubBox(pivot, new Vector3(dim.x * 0.5f, 0f, 0f), dim);
                    bp.LeftGateLeaf = pivot;
                    var col = go.AddComponent<BoxCollider>();
                    col.size = dim;
                    bp.CenterGateCollider = col;
                }
                else
                {
                    MakeSubBox(go.transform, Vector3.zero, dim);
                }
                bp.ApplyTierVisual();
                UltraPBRTexturesAndMeshes.ForceAllShadows(go);
                BuildingSystem.Instance?.RegisterPiece(bp);
                return;
            }

            // 2. Functional Stations, Electricity & Farming
            Color colTint = def.Id switch
            {
                "tc"             => new Color(0.54f, 0.36f, 0.20f),
                "furnace"        => new Color(0.46f, 0.34f, 0.26f),
                "campfire"       => new Color(0.32f, 0.22f, 0.16f),
                "crate"          => new Color(0.56f, 0.40f, 0.22f),
                "repair_bench"   => new Color(0.62f, 0.22f, 0.16f),
                "windmill"       => new Color(0.75f, 0.78f, 0.80f),
                "solar_panel"    => new Color(0.14f, 0.24f, 0.48f),
                "battery"        => new Color(0.24f, 0.48f, 0.26f),
                "auto_turret"    => new Color(0.32f, 0.36f, 0.30f),
                "planter_tarp"   => new Color(0.28f, 0.34f, 0.20f),
                "water_pump"     => new Color(0.22f, 0.48f, 0.72f),
                "water_purifier" => new Color(0.34f, 0.58f, 0.78f),
                "sprinkler"      => new Color(0.62f, 0.78f, 0.88f),
                _                => new Color(0.45f, 0.48f, 0.52f)
            };

            var body = MakeSubBox(go.transform, Vector3.zero, dim);
            var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            mat.color = colTint;
            body.GetComponent<Renderer>().sharedMaterial = mat;

            switch (def.Id)
            {
                case "tc":
                    var tc = go.AddComponent<BuildingPiece>();
                    tc.Kind = "tc"; tc.MaxHp = 350f; tc.Hp = 350f;
                    BuildingSystem.Instance?.RegisterPiece(tc);
                    break;
                case "furnace":
                case "campfire":
                    var fur = go.AddComponent<FurnaceAndCampfire>();
                    fur.IsFurnace = def.Id == "furnace";
                    break;
                case "crate":
                    var lc = go.AddComponent<LootContainer>();
                    lc.DisplayName = "Сундук (18 сл.)";
                    lc.Tier = LootTier.PlayerStorage;
                    lc.Items = new ItemSlot[18];
                    break;
                case "repair_bench":
                    go.AddComponent<RepairBenchStation>();
                    break;
                case "wb1": case "wb2": case "wb3": case "eng_wb":
                    var wb = go.AddComponent<WorkbenchStation>();
                    wb.IsEngineeringBench = def.Id == "eng_wb";
                    wb.Tier = def.Id == "wb3" ? 3 : (def.Id == "wb2" ? 2 : 1);
                    break;
                case "windmill": case "solar_panel": case "battery": case "splitter": case "elec_switch": case "ceiling_light": case "auto_turret":
                    var en = go.AddComponent<ElectricNode>();
                    en.DeviceType = def.Id switch
                    {
                        "windmill"      => ElectricDeviceType.Windmill,
                        "solar_panel"   => ElectricDeviceType.SolarPanel,
                        "battery"       => ElectricDeviceType.Battery,
                        "splitter"      => ElectricDeviceType.Splitter,
                        "elec_switch"   => ElectricDeviceType.Switch,
                        "ceiling_light" => ElectricDeviceType.CeilingLight,
                        _               => ElectricDeviceType.AutoTurret
                    };
                    if (en.DeviceType == ElectricDeviceType.CeilingLight)
                    {
                        var l = new GameObject("CeilingLampLight").AddComponent<Light>();
                        l.transform.SetParent(go.transform, false);
                        l.type = LightType.Point; l.color = new Color(1f, 0.92f, 0.72f); l.range = 18f; l.intensity = 6f; l.enabled = false;
                        en.LampLight = l;
                    }
                    else if (en.DeviceType == ElectricDeviceType.AutoTurret)
                    {
                        var head = MakeSubBox(go.transform, new Vector3(0f, 0.75f, 0f), new Vector3(0.45f, 0.35f, 0.95f));
                        en.TurretHead = head.transform;
                    }
                    ElectricityAndTurretSystem.Instance?.Register(en);
                    break;
                case "planter_tarp":
                    go.AddComponent<TarpPlanterBox>();
                    break;
                case "water_pump": case "water_purifier": case "sprinkler":
                    var pn = go.AddComponent<FarmingAndPlumbingSystem.PlumbingNode>();
                    pn.Kind = def.Id == "water_pump" ? PlumbingNodeType.WaterPump : (def.Id == "water_purifier" ? PlumbingNodeType.WaterPurifier : PlumbingNodeType.Sprinkler);
                    FarmingAndPlumbingSystem.Instance?.Register(pn);
                    break;
            }
            UltraPBRTexturesAndMeshes.ForceAllShadows(go);
        }

        private GameObject MakeSubBox(Transform parent, Vector3 localPos, Vector3 scale)
        {
            var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
            box.transform.SetParent(parent, false);
            box.transform.localPosition = localPos;
            box.transform.localScale = scale;
            return box;
        }
    }
}
