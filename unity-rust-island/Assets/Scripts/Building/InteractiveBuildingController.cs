using System;
using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;
using RustIsland.Systems;
using RustIsland.UI;

namespace RustIsland.Building
{
    /// <summary>
    /// Full Interactive Rust Building, Socket-Snapping & Wiring Controller:
    /// - True Rust Edge/Socket Snapping: Foundations lock flush edge-to-edge on the exact same height;
    ///   Walls/Doorways/Windows snap cleanly onto Foundation/Floor edges and auto-align rotation;
    ///   Floors/Stairs snap cleanly onto Wall tops; Doors & Windows snap straight into Doorway/Window frames!
    /// - Detailed Multi-Part Architectural 3D Building Pieces (corner pillars, framing beams, soft-side X-bracing, deep hill stilts, barbed wire fences!)
    /// - Real ~19K-tri 3D Models for ALL Electricity & Stations (Wind Turbine, Solar Panel, Battery, Ceiling Lamp, Auto-Turret, Workbenches, Furnace, Campfire, TC Locker, Water Pump, Planter Box, Sleeping Bag — ZERO plain cubes!)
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
            _ghostValidMat.color = new Color(0.18f, 0.72f, 1.0f, 0.78f);
            if (_ghostValidMat.HasProperty("_EmissionColor")) { _ghostValidMat.EnableKeyword("_EMISSION"); _ghostValidMat.SetColor("_EmissionColor", new Color(0.12f, 0.55f, 0.95f)); }

            _ghostInvalidMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            _ghostInvalidMat.color = new Color(0.95f, 0.22f, 0.16f, 0.78f);
            if (_ghostInvalidMat.HasProperty("_EmissionColor")) { _ghostInvalidMat.EnableKeyword("_EMISSION"); _ghostInvalidMat.SetColor("_EmissionColor", new Color(0.90f, 0.15f, 0.10f)); }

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

            if (id == "plan") { HandleBuildingPlan(); return; }
            if (id == "hammer") { _ghostObj.SetActive(false); HandleHammer(); return; }
            if (id == "wire_tool") { _ghostObj.SetActive(false); HandleWireTool(); return; }
            if (id == "hose_tool") { _ghostObj.SetActive(false); HandleHoseTool(); return; }
            if (id == "codelock") { _ghostObj.SetActive(false); HandleCodeLockInstall(); return; }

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

        // ==================== TRUE RUST SOCKET-SNAPPING ENGINE ====================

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

            if (!GetAimPlacement(11f, out RaycastHit hit))
            {
                _ghostObj.SetActive(false);
                return;
            }

            ComputeStructureSocketSnap(hit.point, kind, out Vector3 snappedPos, out Quaternion snappedRot, out bool snappedToPiece);
            bool valid = !WorldConfigAndMonuments.IsInSafeZone(snappedPos) && Inventory.CountItem("wood") >= 25;

            _ghostObj.SetActive(true);
            _ghostObj.transform.position = snappedPos;
            _ghostObj.transform.rotation = snappedRot;
            _ghostObj.transform.localScale = GetPieceDimensions(kind);
            _ghostRenderer.sharedMaterial = valid ? _ghostValidMat : _ghostInvalidMat;

            if (snappedToPiece)
                ActiveBuildHint += "  [ПРИВЯЗАНО ✓]";

            if (useMob ? mob.FireDown : Input.GetMouseButtonDown(0))
            {
                if (WorldConfigAndMonuments.IsInSafeZone(snappedPos)) { Hud?.ShowToast("Нельзя строить в мирном Аванпосте!"); return; }
                if (!Inventory.ConsumeItem("wood", 25)) { Hud?.ShowToast("Нужно 25 дерева для каркаса!"); return; }

                SpawnStructurePiece(kind, snappedPos, snappedRot, BuildTier.Twig);
                RealisticAudioManager.Instance?.Play3D("build_place", snappedPos, 0.85f, 45f);
            }
        }

        private void ComputeStructureSocketSnap(Vector3 aimPt, string kind, out Vector3 outPos, out Quaternion outRot, out bool snapped)
        {
            float g = BuildingSystem.GridStep; // 3.2m
            float half = g * 0.5f;             // 1.6m
            outRot = Quaternion.Euler(0f, RotationYaw, 0f);
            snapped = false;

            var all = FindObjectsByType<BuildingPiece>(FindObjectsSortMode.None);

            // 1. FOUNDATIONS snap edge-to-edge on the EXACT SAME Y HEIGHT as neighboring foundations!
            if (kind == "foundation" || kind == "tri_foundation")
            {
                float bestDist = 4.6f;
                Vector3 bestPos = Vector3.zero;
                Quaternion bestRot = outRot;
                foreach (var bp in all)
                {
                    if (bp.Kind != "foundation" && bp.Kind != "tri_foundation") continue;
                    Vector3[] dirs = { bp.transform.forward, -bp.transform.forward, bp.transform.right, -bp.transform.right };
                    for (int d = 0; d < 4; d++)
                    {
                        Vector3 cand = bp.transform.position + dirs[d] * g;
                        float dist = Vector2.Distance(new Vector2(aimPt.x, aimPt.z), new Vector2(cand.x, cand.z));
                        if (dist < bestDist && !HasPieceAt(all, cand, "foundation", "tri_foundation"))
                        {
                            bestDist = dist;
                            bestPos = cand; // EXACT same Y as neighbor foundation -> seamless flat base!
                            bestRot = bp.transform.rotation;
                            snapped = true;
                        }
                    }
                }
                if (snapped) { outPos = bestPos; outRot = bestRot; return; }

                float gx = Mathf.Round(aimPt.x / g) * g;
                float gz = Mathf.Round(aimPt.z / g) * g;
                float gy = WorldConfigAndMonuments.GetTerrainHeight(gx, gz);
                outPos = new Vector3(gx, gy + 0.45f, gz);
                return;
            }

            // 2. WALLS / DOORWAYS / WINDOWS snap cleanly onto the 4 edges of Foundations/Floors OR directly on top of lower Walls!
            if (kind == "wall" || kind == "doorway" || kind == "window")
            {
                float bestDist = 4.2f;
                Vector3 bestPos = Vector3.zero;
                Quaternion bestRot = outRot;

                foreach (var bp in all)
                {
                    if (bp.Kind == "foundation" || bp.Kind == "tri_foundation" || bp.Kind == "floor" || bp.Kind == "tri_floor")
                    {
                        float topOffset = (bp.Kind == "foundation" || bp.Kind == "tri_foundation") ? 0.35f : 0.11f;
                        Vector3[] edgeNormals = { bp.transform.forward, -bp.transform.forward, bp.transform.right, -bp.transform.right };
                        for (int e = 0; e < 4; e++)
                        {
                            Vector3 cand = bp.transform.position + edgeNormals[e] * half + Vector3.up * (topOffset + 1.50f);
                            float dist = Vector3.Distance(aimPt, cand);
                            if (dist < bestDist && !HasPieceAt(all, cand, "wall", "doorway", "window"))
                            {
                                bestDist = dist;
                                bestPos = cand;
                                // Soft-side (+Z) faces INWARD into the room (-edgeNormals[e]) by default!
                                bestRot = Quaternion.LookRotation(-edgeNormals[e], Vector3.up);
                                snapped = true;
                            }
                        }
                    }
                    else if (bp.Kind == "wall" || bp.Kind == "doorway" || bp.Kind == "window")
                    {
                        // Stack 2nd/3rd story wall cleanly right on top of lower wall!
                        Vector3 cand = bp.transform.position + Vector3.up * 3.0f;
                        float dist = Vector3.Distance(aimPt, cand);
                        if (dist < bestDist && !HasPieceAt(all, cand, "wall", "doorway", "window"))
                        {
                            bestDist = dist;
                            bestPos = cand;
                            bestRot = bp.transform.rotation;
                            snapped = true;
                        }
                    }
                }
                if (snapped) { outPos = bestPos; outRot = bestRot; return; }
            }

            // 3. FLOORS / CEILINGS / STAIRS snap cleanly directly onto Foundation centers (+3.0m) OR adjacent Floor edges!
            if (kind == "floor" || kind == "tri_floor" || kind == "stairs")
            {
                float bestDist = 4.5f;
                Vector3 bestPos = Vector3.zero;
                Quaternion bestRot = outRot;

                foreach (var bp in all)
                {
                    if (bp.Kind == "foundation" || bp.Kind == "tri_foundation")
                    {
                        Vector3 cand = kind == "stairs"
                            ? bp.transform.position + Vector3.up * 1.75f
                            : bp.transform.position + Vector3.up * 3.35f;
                        float dist = Vector3.Distance(aimPt, cand);
                        if (dist < bestDist && !HasPieceAt(all, cand, kind))
                        {
                            bestDist = dist;
                            bestPos = cand;
                            bestRot = kind == "stairs" ? Quaternion.Euler(0f, RotationYaw, 0f) : bp.transform.rotation;
                            snapped = true;
                        }
                    }
                    else if (bp.Kind == "floor" || bp.Kind == "tri_floor")
                    {
                        Vector3[] dirs = { bp.transform.forward, -bp.transform.forward, bp.transform.right, -bp.transform.right };
                        for (int d = 0; d < 4; d++)
                        {
                            Vector3 cand = bp.transform.position + dirs[d] * g;
                            float dist = Vector3.Distance(aimPt, cand);
                            if (dist < bestDist && !HasPieceAt(all, cand, "floor", "tri_floor"))
                            {
                                bestDist = dist;
                                bestPos = cand;
                                bestRot = bp.transform.rotation;
                                snapped = true;
                            }
                        }
                    }
                }
                if (snapped) { outPos = bestPos; outRot = bestRot; return; }
            }

            // Fallback aligned grid
            float sx = Mathf.Round(aimPt.x / g) * g;
            float sz = Mathf.Round(aimPt.z / g) * g;
            float baseY = WorldConfigAndMonuments.GetTerrainHeight(sx, sz);
            float sy = aimPt.y > baseY + 1.4f ? Mathf.Round((aimPt.y - baseY) / 3.0f) * 3.0f + baseY : baseY;
            outPos = kind.Contains("floor") ? new Vector3(sx, sy + 3.05f, sz) : new Vector3(sx, sy + 1.55f, sz);
        }

        private bool HasPieceAt(BuildingPiece[] all, Vector3 pos, params string[] kinds)
        {
            foreach (var bp in all)
            {
                if (Vector3.Distance(bp.transform.position, pos) < 0.75f)
                {
                    for (int k = 0; k < kinds.Length; k++)
                        if (bp.Kind == kinds[k]) return true;
                }
            }
            return false;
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
                Vector3 lockPos = bp.transform.TransformPoint(new Vector3(0.42f, 0.08f, 0.15f));
                var pad = Real3DModelSpawner.SpawnNormalized("Models/Real3D/item_codelock", "CodeLock3D", bp.transform, lockPos, bp.transform.rotation, 0.26f, FitAxis.MaxDim, 0f, false);
                if (pad == null)
                {
                    pad = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    pad.name = "CodeLockPad";
                    Destroy(pad.GetComponent<Collider>());
                    pad.transform.SetParent(bp.transform, false);
                    pad.transform.localPosition = new Vector3(0.42f, 0.1f, 0.14f);
                    pad.transform.localScale = new Vector3(0.18f, 0.24f, 0.08f);
                }
                var led = new GameObject("CodeLockLED").AddComponent<Light>();
                led.transform.SetParent(pad.transform, false);
                led.transform.localPosition = new Vector3(0f, 0.14f, 0.06f);
                led.color = new Color(0.15f, 0.95f, 0.25f); led.range = 2.2f; led.intensity = 2.0f;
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

            if (!GetAimPlacement(11f, out RaycastHit hit)) { _ghostObj.SetActive(false); return; }

            Vector3 dim = GetDeployableDimensions(def.Id);
            Vector3 placePos = hit.point;
            Quaternion placeRot = Quaternion.Euler(0f, RotationYaw, 0f);
            bool snappedFrame = false;

            // Snap Doors cleanly straight into Doorways, and Window Bars/Shutters into Window frames!
            if (def.Category == ItemCategory.Door || def.Category == ItemCategory.WindowItem)
            {
                string wantKind = def.Category == ItemCategory.Door ? "doorway" : "window";
                var all = FindObjectsByType<BuildingPiece>(FindObjectsSortMode.None);
                float bestD = 3.2f;
                foreach (var bp in all)
                {
                    if (bp.Kind != wantKind) continue;
                    float d = Vector3.Distance(hit.point, bp.transform.position);
                    if (d < bestD)
                    {
                        bestD = d;
                        placePos = bp.transform.position + (def.Category == ItemCategory.Door ? new Vector3(0f, -0.22f, 0f) : new Vector3(0f, 0.08f, 0f));
                        placeRot = bp.transform.rotation;
                        snappedFrame = true;
                    }
                }
            }

            bool valid = !WorldConfigAndMonuments.IsInSafeZone(placePos);
            _ghostObj.SetActive(true);
            _ghostObj.transform.position = snappedFrame ? placePos : (placePos + Vector3.up * (dim.y * 0.5f));
            _ghostObj.transform.rotation = placeRot;
            _ghostObj.transform.localScale = dim;
            _ghostRenderer.sharedMaterial = valid ? _ghostValidMat : _ghostInvalidMat;
            if (snappedFrame) ActiveBuildHint += "  [В ПРОЁМ ✓]";

            if (useMob ? mob.FireDown : Input.GetMouseButtonDown(0))
            {
                if (!valid) { Hud?.ShowToast("Нельзя размещать в мирном Аванпосте!"); return; }
                if (!Inventory.ConsumeItem(def.Id, 1)) return;
                Vector3 finalPos = snappedFrame ? placePos : placePos;
                SpawnDeployable(def, finalPos, placeRot, dim, snappedFrame);
                RealisticAudioManager.Instance?.Play3D("build_place", finalPos, 0.85f, 45f);
                Hud?.ShowToast($"Установлено: {def.DisplayName}");
            }
        }

        private bool GetAimPlacement(float maxDist, out RaycastHit hit)
        {
            return Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out hit, maxDist);
        }

        private Vector3 GetPieceDimensions(string kind) => kind switch
        {
            "foundation"     => new Vector3(3.2f, 0.7f, 3.2f),
            "tri_foundation" => new Vector3(3.2f, 0.7f, 2.75f),
            "wall"           => new Vector3(3.2f, 3.0f, 0.24f),
            "doorway"        => new Vector3(3.2f, 3.0f, 0.24f),
            "window"         => new Vector3(3.2f, 3.0f, 0.24f),
            "floor"          => new Vector3(3.2f, 0.22f, 3.2f),
            "tri_floor"      => new Vector3(3.2f, 0.22f, 2.75f),
            "stairs"         => new Vector3(3.0f, 2.8f, 3.2f),
            _                => new Vector3(3.2f, 3.0f, 0.24f)
        };

        private Vector3 GetDeployableDimensions(string id) => id switch
        {
            "ext_wall_wood"  => new Vector3(5.6f, 4.2f, 0.45f),
            "ext_wall_stone" => new Vector3(5.6f, 4.4f, 0.55f),
            "ext_gate_wood"  => new Vector3(6.2f, 4.4f, 0.50f),
            "ext_gate_stone" => new Vector3(6.2f, 4.5f, 0.60f),
            "door_wood" or "door_metal" or "door_hqm" => new Vector3(1.42f, 2.52f, 0.14f),
            "door_garage"    => new Vector3(2.8f, 2.75f, 0.16f),
            "window_wood" or "window_metal" or "window_hqm" => new Vector3(1.62f, 1.42f, 0.14f),
            "windmill"       => new Vector3(2.6f, 10.5f, 2.6f),
            "solar_panel"    => new Vector3(2.2f, 1.4f, 1.4f),
            "battery"        => new Vector3(0.95f, 0.75f, 0.65f),
            "ceiling_light"  => new Vector3(0.85f, 0.85f, 0.85f),
            "planter_tarp"   => new Vector3(2.6f, 0.65f, 2.6f),
            "furnace"        => new Vector3(1.5f, 1.9f, 1.5f),
            "campfire"       => new Vector3(1.2f, 0.5f, 1.2f),
            "auto_turret"    => new Vector3(1.1f, 1.5f, 1.1f),
            _                => new Vector3(1.6f, 1.3f, 1.1f)
        };

        // ==================== DETAILED ARCHITECTURAL 3D BUILDING PIECES ====================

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

            if (kind == "foundation" || kind == "tri_foundation")
            {
                float d = kind == "tri_foundation" ? 2.75f : 3.2f;
                // Detailed Rust Foundation: Top Deck Planks + Trim Rim + 4 Deep Grounded Support Stilts (-2.4m into slopes so NEVER floats!)
                MakeSubBox(root.transform, new Vector3(0f, 0.12f, 0f), new Vector3(3.22f, 0.44f, d + 0.02f));
                MakeSubBox(root.transform, new Vector3(0f, -0.22f, 0f), new Vector3(3.04f, 0.24f, d - 0.16f), "TrimBase");
                for (int p = -2; p <= 2; p++)
                {
                    var plank = MakeSubBox(root.transform, new Vector3(p * 0.62f, 0.355f, 0f), new Vector3(0.56f, 0.05f, d - 0.04f), "TrimPlank");
                    Destroy(plank.GetComponent<Collider>());
                }
                for (int cx = -1; cx <= 1; cx += 2)
                for (int cz = -1; cz <= 1; cz += 2)
                    MakeSubBox(root.transform, new Vector3(cx * 1.42f, -1.25f, cz * (d * 0.44f)), new Vector3(0.32f, 2.50f, 0.32f), "TrimPillar");
            }
            else if (kind == "wall")
            {
                // Detailed Rust Wall: Main Panel + Corner Trim Pillars + Horizontal Battens + Top/Bottom Headers + Visible Soft-Side (+Z) X-Bracing!
                MakeSubBox(root.transform, Vector3.zero, new Vector3(3.20f, 3.00f, 0.18f));
                MakeSubBox(root.transform, new Vector3(-1.50f, 0f, 0f), new Vector3(0.24f, 3.04f, 0.30f), "TrimPillarL");
                MakeSubBox(root.transform, new Vector3( 1.50f, 0f, 0f), new Vector3(0.24f, 3.04f, 0.30f), "TrimPillarR");
                MakeSubBox(root.transform, new Vector3(0f,  1.42f, 0f), new Vector3(3.24f, 0.22f, 0.30f), "TrimHeader");
                MakeSubBox(root.transform, new Vector3(0f, -1.42f, 0f), new Vector3(3.24f, 0.22f, 0.30f), "TrimFooter");
                for (int b = -1; b <= 1; b++)
                {
                    var rib = MakeSubBox(root.transform, new Vector3(b * 0.85f, 0f, -0.10f), new Vector3(0.10f, 2.75f, 0.06f), "TrimRib");
                    Destroy(rib.GetComponent<Collider>());
                }
                // Soft-side interior cross-braces on +Z so player immediately sees Soft Side vs Hard Side like real Rust!
                var br1 = MakeSubBox(root.transform, new Vector3(0f, 0f, 0.11f), new Vector3(3.65f, 0.14f, 0.08f), "TrimBrace1");
                br1.transform.localRotation = Quaternion.Euler(0f, 0f, 42f);
                Destroy(br1.GetComponent<Collider>());
                var br2 = MakeSubBox(root.transform, new Vector3(0f, 0f, 0.11f), new Vector3(3.65f, 0.14f, 0.08f), "TrimBrace2");
                br2.transform.localRotation = Quaternion.Euler(0f, 0f, -42f);
                Destroy(br2.GetComponent<Collider>());
            }
            else if (kind == "doorway")
            {
                MakeSubBox(root.transform, new Vector3(-1.16f, 0f, 0f), new Vector3(0.90f, 3.02f, 0.24f));
                MakeSubBox(root.transform, new Vector3( 1.16f, 0f, 0f), new Vector3(0.90f, 3.02f, 0.24f));
                MakeSubBox(root.transform, new Vector3(0f, 1.28f, 0f),  new Vector3(1.50f, 0.46f, 0.26f));
                // Door jamb trim posts & lintel
                MakeSubBox(root.transform, new Vector3(-0.72f, -0.18f, 0f), new Vector3(0.14f, 2.66f, 0.32f), "TrimJambL");
                MakeSubBox(root.transform, new Vector3( 0.72f, -0.18f, 0f), new Vector3(0.14f, 2.66f, 0.32f), "TrimJambR");
                MakeSubBox(root.transform, new Vector3(0f, 1.04f, 0f), new Vector3(1.58f, 0.14f, 0.32f), "TrimLintel");
            }
            else if (kind == "window")
            {
                MakeSubBox(root.transform, new Vector3(0f, -1.04f, 0f), new Vector3(3.22f, 0.94f, 0.24f));
                MakeSubBox(root.transform, new Vector3(0f,  1.15f, 0f), new Vector3(3.22f, 0.72f, 0.24f));
                MakeSubBox(root.transform, new Vector3(-1.20f, 0.08f, 0f), new Vector3(0.82f, 1.48f, 0.24f));
                MakeSubBox(root.transform, new Vector3( 1.20f, 0.08f, 0f), new Vector3(0.82f, 1.48f, 0.24f));
                // Window sill & header trim
                MakeSubBox(root.transform, new Vector3(0f, -0.57f, 0f), new Vector3(1.78f, 0.12f, 0.36f), "TrimSill");
                MakeSubBox(root.transform, new Vector3(0f,  0.80f, 0f), new Vector3(1.78f, 0.12f, 0.36f), "TrimHeader");
            }
            else if (kind == "floor" || kind == "tri_floor")
            {
                float d = kind == "tri_floor" ? 2.75f : 3.2f;
                MakeSubBox(root.transform, Vector3.zero, new Vector3(3.22f, 0.22f, d + 0.02f));
                for (int r = -1; r <= 1; r++)
                    MakeSubBox(root.transform, new Vector3(r * 1.05f, -0.14f, 0f), new Vector3(0.18f, 0.16f, d), "TrimJoist");
            }
            else if (kind == "stairs")
            {
                // Real 19K-tri 3D Wooden / Concrete Staircase with smooth walkable ramp collider!
                string stairRes = tier <= BuildTier.Wood ? "Models/Real3D/build_stairs_wood" : "Models/Real3D/build_stairs_concrete";
                var vis = Real3DModelSpawner.SpawnNormalized(stairRes, "Model3D_Stairs", root.transform, pos + Vector3.down * 1.40f, rot, 3.0f, FitAxis.HeightY, 0f, false);
                if (vis == null)
                {
                    for (int s = 0; s < 8; s++)
                        MakeSubBox(root.transform, new Vector3(0f, -1.32f + s * 0.38f, -1.35f + s * 0.38f), new Vector3(2.96f, 0.22f, 0.44f));
                }
                var ramp = new GameObject("StairWalkCollider");
                ramp.transform.SetParent(root.transform, false);
                ramp.transform.localPosition = new Vector3(0f, -0.05f, 0f);
                ramp.transform.localRotation = Quaternion.Euler(-42f, 0f, 0f);
                var bc = ramp.AddComponent<BoxCollider>();
                bc.size = new Vector3(2.8f, 0.22f, 4.15f);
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

        // ==================== REAL 3D DEPLOYABLES, ELECTRICITY & STATIONS (ZERO CUBES!) ====================

        public void SpawnDeployable(ItemDef def, Vector3 groundPos, Quaternion rot, Vector3 dim, bool snappedFrame)
        {
            var go = new GameObject($"Deploy_{def.Id}");
            go.transform.position = snappedFrame ? groundPos : groundPos;
            go.transform.rotation = rot;

            // 1. Compound High External Fences & Double Drive-Through Gates / Doors / Windows
            if (def.Category == ItemCategory.Door || def.Category == ItemCategory.WindowItem || def.Id.StartsWith("ext_"))
            {
                if (!snappedFrame) go.transform.position = groundPos + Vector3.up * (dim.y * 0.5f);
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
                    string gateRes = def.Id.Contains("stone") ? "Models/Real3D/build_gate_iron" : "Models/Real3D/build_gate_wood";
                    var leftPivot = new GameObject("LeftGateLeaf").transform;
                    leftPivot.SetParent(go.transform, false);
                    leftPivot.localPosition = new Vector3(-dim.x * 0.5f, 0f, 0f);
                    Vector3 lPos = leftPivot.TransformPoint(new Vector3(dim.x * 0.25f, -dim.y * 0.5f, 0f));
                    Real3DModelSpawner.SpawnNormalized(gateRes, "Model3D_GateL", leftPivot, lPos, rot, dim.y, FitAxis.HeightY, 0f, false);

                    var rightPivot = new GameObject("RightGateLeaf").transform;
                    rightPivot.SetParent(go.transform, false);
                    rightPivot.localPosition = new Vector3(dim.x * 0.5f, 0f, 0f);
                    Vector3 rPos = rightPivot.TransformPoint(new Vector3(-dim.x * 0.25f, -dim.y * 0.5f, 0f));
                    Real3DModelSpawner.SpawnNormalized(gateRes, "Model3D_GateR", rightPivot, rPos, rot, dim.y, FitAxis.HeightY, 0f, false);

                    bp.LeftGateLeaf = leftPivot;
                    bp.RightGateLeaf = rightPivot;
                    var col = go.AddComponent<BoxCollider>(); col.size = dim; bp.CenterGateCollider = col;
                }
                else if (def.Category == ItemCategory.Door)
                {
                    var pivot = new GameObject("DoorLeaf").transform;
                    pivot.SetParent(go.transform, false);
                    pivot.localPosition = new Vector3(-dim.x * 0.5f, 0f, 0f);
                    string doorRes = def.Id == "door_garage" ? "Models/Real3D/build_door_garage" : "Models/Real3D/build_door_wood";
                    Vector3 leafBottom = pivot.TransformPoint(new Vector3(dim.x * 0.5f, -dim.y * 0.5f, 0f));
                    var doorModel = Real3DModelSpawner.SpawnNormalized(doorRes, "Model3D_" + def.Id, pivot, leafBottom, rot, dim.y, FitAxis.HeightY, 0f, false);
                    if (doorModel != null && (def.Id == "door_metal" || def.Id == "door_hqm"))
                    {
                        Color dTint = def.Id == "door_hqm" ? new Color(0.28f, 0.34f, 0.42f) : new Color(0.55f, 0.60f, 0.65f);
                        foreach (var r in doorModel.GetComponentsInChildren<Renderer>(true))
                        {
                            var m = new Material(r.sharedMaterial);
                            m.color = dTint;
                            if (m.HasProperty("_BaseColor")) m.SetColor("_BaseColor", dTint);
                            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", def.Id == "door_hqm" ? 0.85f : 0.65f);
                            r.sharedMaterial = m;
                        }
                    }
                    bp.LeftGateLeaf = pivot;
                    var col = go.AddComponent<BoxCollider>(); col.size = dim; bp.CenterGateCollider = col;
                }
                else if (def.Id.StartsWith("ext_wall"))
                {
                    // Real 19K-tri 3D High External Wooden Palisade Fence / Stone Brick Compound Wall!
                    string wallRes = def.Id.Contains("stone") ? "Models/Real3D/build_wall_brick" : "Models/Real3D/build_fence_wood";
                    Vector3 bottom = go.transform.position + Vector3.down * (dim.y * 0.5f);
                    Real3DModelSpawner.SpawnNormalized(wallRes, "Model3D_" + def.Id, go.transform, bottom, rot, dim.x, FitAxis.WidthX, 0f, false);
                    var col = go.AddComponent<BoxCollider>(); col.size = dim;
                }
                else
                {
                    // Real 19K-tri 3D Wooden Window / Security Iron Grill Window!
                    string winRes = def.Id == "window_wood" ? "Models/Real3D/build_window_wood" : "Models/Real3D/build_window_grill";
                    Vector3 bottom = go.transform.position + Vector3.down * (dim.y * 0.5f);
                    Real3DModelSpawner.SpawnNormalized(winRes, "Model3D_" + def.Id, go.transform, bottom, rot, dim.y, FitAxis.HeightY, 0f, false);
                    var col = go.AddComponent<BoxCollider>(); col.size = dim;
                }
                bp.ApplyTierVisual();
                UltraPBRTexturesAndMeshes.ForceAllShadows(go);
                BuildingSystem.Instance?.RegisterPiece(bp);
                return;
            }

            // 2. Real ~19K-tri 3D Models for ALL Functional Stations, Electricity & Farming (ZERO plain cubes!)
            string glbRes = def.Id switch
            {
                "windmill"       => "Models/Real3D/elec_windmill",
                "solar_panel"    => "Models/Real3D/elec_solar",
                "battery"        => "Models/Real3D/elec_battery",
                "ceiling_light"  => "Models/Real3D/elec_lamp",
                "auto_turret"    => "Models/Real3D/elec_turret",
                "elec_switch"    => "Models/Real3D/elec_switch",
                "splitter"       => "Models/Real3D/elec_splitter",
                "wb1" or "wb2" or "wb3" or "eng_wb" => "Models/Real3D/prop_workbench",
                "furnace"        => "Models/Real3D/prop_furnace",
                "campfire"       => "Models/Real3D/prop_campfire",
                "tc"             => "Models/Real3D/prop_cupboard",
                "repair_bench"   => "PolyHaven/Props/metal_tool_chest/metal_tool_chest",
                "crate"          => "Models/Real3D/prop_wood_crate",
                "bag"            => "Models/Real3D/prop_sleep_bag",
                "planter_tarp"   => "Models/Real3D/prop_planter",
                "water_pump"     => "Models/Real3D/prop_water_pump",
                "water_purifier" => "Models/Real3D/prop_purifier",
                "sprinkler"      => "Models/Real3D/prop_sprinkler",
                _                => "Models/Real3D/prop_wood_crate"
            };

            GameObject visualRoot = null;
            if (!string.IsNullOrEmpty(glbRes))
            {
                float targetSz = def.Id switch
                {
                    "windmill"       => 10.5f,
                    "solar_panel"    => 2.15f,
                    "battery"        => 0.90f,
                    "ceiling_light"  => 0.85f,
                    "auto_turret"    => 1.50f,
                    "elec_switch"    => 0.55f,
                    "splitter"       => 0.95f,
                    "furnace"        => 1.85f,
                    "campfire"       => 1.15f,
                    "tc"             => 1.95f,
                    "planter_tarp"   => 2.60f,
                    "bag"            => 1.85f,
                    "crate"          => 1.15f,
                    "repair_bench"   => 1.45f,
                    "water_pump"     => 1.30f,
                    "water_purifier" => 1.75f,
                    "sprinkler"      => 0.65f,
                    _                => 1.50f
                };
                FitAxis fit = (def.Id == "windmill" || def.Id == "furnace" || def.Id == "tc" || def.Id == "auto_turret" || def.Id == "repair_bench" || def.Id == "ceiling_light" || def.Id == "splitter" || def.Id == "water_purifier")
                    ? FitAxis.HeightY : FitAxis.MaxDim;
                visualRoot = Real3DModelSpawner.SpawnNormalized(glbRes, "Model3D_" + def.Id, go.transform, groundPos, rot, targetSz, fit, 0f, true);
            }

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
                        l.transform.localPosition = new Vector3(0f, 0.35f, 0f);
                        l.type = LightType.Point; l.color = new Color(1f, 0.90f, 0.68f); l.range = 24f; l.intensity = 12f; l.enabled = false;
                        en.LampLight = l;
                    }
                    else if (en.DeviceType == ElectricDeviceType.AutoTurret)
                    {
                        en.TurretHead = visualRoot != null ? visualRoot.transform : go.transform;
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

        private GameObject MakeSubBox(Transform parent, Vector3 localPos, Vector3 scale, string customName = "BuildPart")
        {
            var box = GameObject.CreatePrimitive(PrimitiveType.Cube);
            box.name = customName;
            box.transform.SetParent(parent, false);
            box.transform.localPosition = localPos;
            box.transform.localScale = scale;
            return box;
        }
    }
}
