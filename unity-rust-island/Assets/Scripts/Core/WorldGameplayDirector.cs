using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.Player;
using RustIsland.Building;
using RustIsland.Systems;
using RustIsland.AI;
using RustIsland.UI;

namespace RustIsland.Core
{
    /// <summary>
    /// Master Gameplay Director bringing 100% of Rust Island browser features to Unity 6 PhotoReal:
    /// - Outpost Shops, Public Recycler, Repair Bench, Workbenches & Furnace
    /// - Monument Crates, Fuel/Scrap Barrels, Keycard Puzzle Doors & Oil Rig 5:00 Locked Crate
    /// - Detailed 78m Cargo Ship (4x 3:00 Locked Crates + Harbor Docking Gangways)
    /// - Drivable Modular Cars & Coastal RHIB Motorboats with Engine Audio
    /// - Boars, Bears, Wild Crops (Corn/Millet/Pumpkin), Roadside Patrol Bots, Patrol Heli & Airdrop Plane
    /// - Full [E] Raycast Interaction, Vehicle Driving, Workbench Proximity, Footsteps & Geiger Audio
    /// </summary>
    public class WorldGameplayDirector : MonoBehaviour
    {
        public static WorldGameplayDirector Instance { get; private set; }

        public FirstPersonController FpsController;
        public PlayerVitals Vitals;
        public InventoryAndDurability Inventory;
        public Camera PlayerCamera;
        public RustIslandHUD Hud;
        public WorldEventsManager EventsManager;

        // Live World State for HUD & Map
        public string CurrentPromptText = "";
        public int NearbyWorkbenchTier = 0;
        public bool NearEngineeringBench = false;
        public bool NearRepairBench = false;
        public float OutpostHostileTimer = 0f;

        public RustModularCar ActiveCar;
        public RhibMotorboat ActiveBoat;
        public Transform ActiveAirdropCrate;
        public Transform ActiveAirdropPlane;

        private AudioSource _vehicleAudio;
        private float _stepDistAcc;
        private Vector3 _lastStepPos;
        private float _airdropTimer = 420f;
        private float _heliEventTimer = 540f;
        private float _cargoEventTimer = 140f;

        private readonly List<Transform> _trackedCratesAndVehicles = new List<Transform>();

        private void Awake()
        {
            Instance = this;
        }

        private void Start()
        {
            if (FpsController == null) FpsController = FindFirstObjectByType<FirstPersonController>();
            if (Vitals == null) Vitals = FindFirstObjectByType<PlayerVitals>();
            if (Inventory == null) Inventory = FindFirstObjectByType<InventoryAndDurability>();
            if (PlayerCamera == null) PlayerCamera = Camera.main;
            if (Hud == null) Hud = FindFirstObjectByType<RustIslandHUD>();
            if (EventsManager == null) EventsManager = FindFirstObjectByType<WorldEventsManager>();

            _vehicleAudio = gameObject.AddComponent<AudioSource>();
            _vehicleAudio.spatialBlend = 0f;
            _vehicleAudio.loop = true;
            _vehicleAudio.volume = 0.38f;

            if (FpsController != null) _lastStepPos = FpsController.transform.position;
            if (Vitals != null) Vitals.OnPlayerDied += HandlePlayerDeath;

            BuildOutpostInteractiveStations();
            BuildMonumentLootAndKeycardRooms();
            BuildOilRigLockedRoom();
            BuildDetailedCargoShipAndWireEvents();
            BuildPatrolHeliRig();
            SpawnDrivableCarsAndCoastalBoats();
            SpawnWildlifeAndWildCrops();
            SpawnRoadsidePatrolScientists();
        }

        public void TriggerOutpostHostility(float duration = 60f)
        {
            bool wasCalm = OutpostHostileTimer <= 0f;
            OutpostHostileTimer = Mathf.Max(OutpostHostileTimer, duration);
            if (wasCalm)
            {
                RealisticAudioManager.Instance?.Play2D("c4_beep", 0.85f, 0.75f, 0.85f);
                Hud?.ShowToast("ТРЕВОГА АВАНПОСТА! Охранники и турели открыли огонь (60с)!", 4.5f);
            }
        }

        private void HandlePlayerDeath(string killer)
        {
            OutpostHostileTimer = 0f;
            RealisticAudioManager.Instance?.Play2D("death", 0.9f);
            Hud?.ShowToast($"Вы погибли ({killer})! Весь лут остался в рюкзаке. Нажмите Respawn.", 6f);
            if (Hud != null) Hud.OpenDeathScreen(killer);
        }

        public void RespawnPlayer()
        {
            if (FpsController == null || Vitals == null || Inventory == null) return;
            OutpostHostileTimer = 0f;
            Inventory.RespawnStarterKit();
            Vitals.Health = Vitals.MaxHealth;
            Vitals.Hunger = 100f;
            Vitals.Thirst = 100f;
            Vitals.Radiation = 0f;

            float sx = Random.Range(-35f, 35f), sz = 3145f;
            float sy = WorldConfigAndMonuments.GetTerrainHeight(sx, sz) + 1.2f;
            var cc = FpsController.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = false;
            FpsController.transform.position = new Vector3(sx, sy, sz);
            if (cc != null) cc.enabled = true;
        }

        private void Update()
        {
            if (FpsController == null) return;
            if (OutpostHostileTimer > 0f) OutpostHostileTimer = Mathf.Max(0f, OutpostHostileTimer - Time.deltaTime);
            Vector3 p = FpsController.transform.position;

            // 1. Coastal Ambient & Radiation Geiger & Surface Footsteps
            RealisticAudioManager.Instance?.UpdateCoastalAmbient(p);
            if (Vitals != null && Vitals.Radiation > 2f)
                RealisticAudioManager.Instance?.TickRadiationGeiger(Vitals.Radiation / 25f, Time.deltaTime);

            UpdateFootsteps(p);
            UpdateNearbyStations(p);
            UpdateVehicleDriving();
            UpdateInteractionRaycast();
            TickWorldEventTimers(Time.deltaTime);
            TickAirdropPlaneAndParachute(Time.deltaTime);
        }

        private void UpdateFootsteps(Vector3 p)
        {
            if (ActiveCar != null || ActiveBoat != null || FpsController.ControlsLocked) return;
            float d = Vector2.Distance(new Vector2(p.x, p.z), new Vector2(_lastStepPos.x, _lastStepPos.z));
            _stepDistAcc += d;
            _lastStepPos = p;
            bool sprint = Input.GetKey(KeyCode.LeftShift);
            if (_stepDistAcc >= (sprint ? 2.1f : 2.6f))
            {
                _stepDistAcc = 0f;
                bool inWater = p.y < WorldConfigAndMonuments.WaterY + 0.15f;
                bool onRoad = WorldConfigAndMonuments.DistToRoadNetwork(p.x, p.z) < 6.5f;
                RealisticAudioManager.Instance?.PlayFootstep(p, inWater, onRoad);
            }
        }

        private void UpdateNearbyStations(Vector3 p)
        {
            NearbyWorkbenchTier = 0;
            NearEngineeringBench = false;
            NearRepairBench = false;

            // Outpost peaceful city always grants public WB1 + Engineering + Repair access!
            if (WorldConfigAndMonuments.IsInSafeZone(p))
            {
                NearbyWorkbenchTier = 2;
                NearEngineeringBench = true;
                NearRepairBench = true;
                return;
            }

            foreach (var wb in FindObjectsByType<WorkbenchStation>(FindObjectsSortMode.None))
            {
                if (Vector3.Distance(p, wb.transform.position) <= 8f)
                {
                    if (wb.IsEngineeringBench) NearEngineeringBench = true;
                    else NearbyWorkbenchTier = Mathf.Max(NearbyWorkbenchTier, wb.Tier);
                }
            }
            foreach (var rb in FindObjectsByType<RepairBenchStation>(FindObjectsSortMode.None))
            {
                if (Vector3.Distance(p, rb.transform.position) <= 8f) { NearRepairBench = true; break; }
            }
        }

        private void UpdateVehicleDriving()
        {
            if (ActiveCar != null)
            {
                FpsController.transform.position = ActiveCar.transform.position + Vector3.up * 1.35f;
                if (_vehicleAudio != null)
                {
                    var clip = RealisticAudioManager.Instance?.GetClip("car_engine");
                    if (_vehicleAudio.clip != clip) { _vehicleAudio.clip = clip; if (clip != null) _vehicleAudio.Play(); }
                    _vehicleAudio.pitch = Mathf.Lerp(0.85f, 1.65f, Mathf.Abs(Input.GetAxis("Vertical")));
                }
                if (Input.GetKeyDown(KeyCode.E)) ExitVehicle();
                return;
            }

            if (ActiveBoat != null)
            {
                FpsController.transform.position = ActiveBoat.transform.position + Vector3.up * 1.45f;
                if (_vehicleAudio != null)
                {
                    var clip = RealisticAudioManager.Instance?.GetClip("boat_engine");
                    if (_vehicleAudio.clip != clip) { _vehicleAudio.clip = clip; if (clip != null) _vehicleAudio.Play(); }
                    _vehicleAudio.pitch = Mathf.Lerp(0.82f, 1.55f, Mathf.Abs(Input.GetAxis("Vertical")));
                }
                if (Input.GetKeyDown(KeyCode.E)) ExitVehicle();
                return;
            }

            if (_vehicleAudio != null && _vehicleAudio.isPlaying) _vehicleAudio.Stop();
        }

        public void EnterCar(RustModularCar car)
        {
            if (car == null) return;
            ActiveCar = car;
            car.transform.SetParent(transform, true);
            car.HasDriver = true;
            FpsController.IsInVehicle = true;
            var cc = FpsController.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = false;
            Hud?.ShowToast("Вы за рулём! WASD — ехать, F — фары, E — выйти");
        }

        public void EnterBoat(RhibMotorboat boat)
        {
            if (boat == null) return;
            ActiveBoat = boat;
            boat.transform.SetParent(transform, true);
            boat.HasDriver = true;
            FpsController.IsInVehicle = true;
            var cc = FpsController.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = false;
            Hud?.ShowToast("Вы в лодке! WASD — плыть к Нефтянке/Карго, E — выйти");
        }

        public void ExitVehicle()
        {
            Vector3 exitPos = FpsController.transform.position + Vector3.right * 2.4f + Vector3.up * 0.6f;
            if (ActiveCar != null)
            {
                ActiveCar.HasDriver = false;
                ProceduralIslandGenerator.AttachToSector(ActiveCar.gameObject, ActiveCar.transform.position);
                ActiveCar = null;
            }
            if (ActiveBoat != null)
            {
                ActiveBoat.HasDriver = false;
                ProceduralIslandGenerator.AttachToSector(ActiveBoat.gameObject, ActiveBoat.transform.position);
                ActiveBoat = null;
            }
            FpsController.transform.position = exitPos;
            var cc = FpsController.GetComponent<CharacterController>();
            if (cc != null) cc.enabled = true;
            FpsController.IsInVehicle = false;
        }

        private bool FindInteractableHit(out RaycastHit bestHit)
        {
            bestHit = default;
            Ray ray = new Ray(PlayerCamera.transform.position, PlayerCamera.transform.forward);
            var hits = Physics.SphereCastAll(ray, 0.28f, 6.2f, ~0, QueryTriggerInteraction.Collide);
            System.Array.Sort(hits, (a, b) => a.distance.CompareTo(b.distance));

            Transform playerRoot = FpsController != null ? FpsController.transform : null;
            for (int i = 0; i < hits.Length; i++)
            {
                var col = hits[i].collider;
                if (col == null) continue;
                if (playerRoot != null && col.transform.root == playerRoot) continue;
                // Prefer actual interactive targets even if slightly behind a grass/frame collider
                if (col.GetComponentInParent<LootContainer>() != null
                    || col.GetComponentInParent<MiningQuarryStation>() != null
                    || col.GetComponentInParent<FurnaceAndCampfire>() != null
                    || col.GetComponentInParent<RecyclerStation>() != null
                    || col.GetComponentInParent<OutpostVendingMachine>() != null
                    || col.GetComponentInParent<RepairBenchStation>() != null
                    || col.GetComponentInParent<KeycardDoor>() != null
                    || col.GetComponentInParent<BuildingPiece>() != null
                    || col.GetComponentInParent<RustModularCar>() != null
                    || col.GetComponentInParent<RhibMotorboat>() != null
                    || col.GetComponentInParent<ElectricNode>() != null
                    || col.GetComponentInParent<HelicopterCrashWreck>() != null
                    || col.GetComponentInParent<TarpPlanterBox>() != null
                    || col.GetComponentInParent<WildCropNode>() != null)
                {
                    bestHit = hits[i];
                    return true;
                }
            }
            return false;
        }

        private bool InteractPressed()
        {
            if (Input.GetKeyDown(KeyCode.E)) return true;
            var mob = MobileTouchControls.Instance;
            return MobileTouchControls.IsMobileActive && mob != null && mob.InteractDown;
        }

        private void UpdateInteractionRaycast()
        {
            CurrentPromptText = "";
            if (PlayerCamera == null || FpsController.ControlsLocked || ActiveCar != null || ActiveBoat != null) return;

            if (!FindInteractableHit(out RaycastHit hit))
                return;

            bool interact = InteractPressed();

            // 0. Mining Quarry (HQM / Sulfur / Metal — Diesel Fuel)
            var quarry = hit.collider.GetComponentInParent<MiningQuarryStation>();
            if (quarry != null)
            {
                CurrentPromptText = $"[E] {quarry.DisplayName} (Дизель: {quarry.DieselLoaded} • {(quarry.IsRunning ? "РАБОТАЕТ" : "ОСТАНОВЛЕН")})";
                if (interact) Hud?.OpenQuarry(quarry);
                return;
            }

            // 1. Loot Container / Hackable Crate / Barrels (shows Rust top HP bar!)
            var lc = hit.collider.GetComponentInParent<LootContainer>();
            if (lc != null)
            {
                if (lc.Tier == LootTier.BarrelScrap || lc.Tier == LootTier.BarrelFuel)
                {
                    CurrentPromptText = $"[ЛКМ] Разбить бочку ({lc.DisplayName})";
                    Hud?.ShowTargetHealth(lc.DisplayName, lc.BarrelHp, lc.BarrelMaxHp, "Бочка с лутом");
                    return;
                }
                if (lc.IsHackableLocked)
                {
                    CurrentPromptText = lc.IsHacking
                        ? $"Взлом ящика... осталось {Mathf.CeilToInt(lc.HackTimeRemaining)} сек."
                        : $"[E] Взломать {lc.DisplayName} ({(lc.Tier == LootTier.LockedOilRig ? "5:00" : "3:00")})";
                    if (!lc.IsHacking && interact)
                    {
                        lc.StartHack();
                        Hud?.ShowToast("Взлом запущен! Охраняйте ящик до разблокировки!");
                    }
                    return;
                }
                CurrentPromptText = $"[E] Открыть: {lc.DisplayName}";
                if (interact) Hud?.OpenLootContainer(lc);
                return;
            }

            // 2. Furnace / Campfire
            var fur = hit.collider.GetComponentInParent<FurnaceAndCampfire>();
            if (fur != null)
            {
                CurrentPromptText = fur.IsFurnace ? "[E] Открыть печь (переплавка)" : "[E] Открыть костёр (готовка)";
                if (interact) Hud?.OpenFurnace(fur);
                return;
            }

            // 3. Recycler
            var rec = hit.collider.GetComponentInParent<RecyclerStation>();
            if (rec != null)
            {
                CurrentPromptText = "[E] Переработчик (скрап и металл)";
                if (interact) Hud?.OpenRecycler(rec);
                return;
            }

            // 4. Outpost Vending Shop
            var shop = hit.collider.GetComponentInParent<OutpostVendingMachine>();
            if (shop != null)
            {
                CurrentPromptText = $"[E] {shop.ShopTitle} (покупка за скрап)";
                if (interact) Hud?.OpenShop(shop);
                return;
            }

            // 5. Repair Bench
            var rep = hit.collider.GetComponentInParent<RepairBenchStation>();
            if (rep != null)
            {
                CurrentPromptText = "[E] Ремонтный верстак";
                if (interact) Hud?.OpenRepairBench();
                return;
            }

            // 6. Keycard Door
            var kdoor = hit.collider.GetComponentInParent<KeycardDoor>();
            if (kdoor != null)
            {
                string cardName = RustItemDatabase.Get(kdoor.RequiredCardId)?.DisplayName ?? kdoor.RequiredCardId;
                CurrentPromptText = kdoor.IsUnlocked ? "[E] Открыть/Закрыть дверь" : $"[E] Приложить карту: {cardName}";
                if (interact)
                {
                    if (!kdoor.TrySwipe(Inventory)) Hud?.ShowToast($"Нужна {cardName}!");
                }
                return;
            }

            // 7. Building Piece HP Bar (walls, floors, foundations, fences, doors) + Door / Gate / Code Lock
            var bp = hit.collider.GetComponentInParent<BuildingPiece>();
            if (bp != null)
            {
                bool soft = bp.IsHittingSoftSide(PlayerCamera.transform.position);
                Hud?.ShowTargetHealth($"{FormatPieceDisplayName(bp.Kind)} ({bp.Tier})", bp.Hp, bp.MaxHp, soft ? "Мягкая сторона" : "Твёрдая сторона");
                if (bp.Kind.Contains("door") || bp.Kind.Contains("gate"))
                {
                    CurrentPromptText = bp.HasCodeLock ? "[E] Кодовый замок / Открыть" : "[E] Открыть/Закрыть дверь/ворота";
                    if (interact)
                    {
                        if (bp.HasCodeLock) Hud?.OpenCodeLock(bp);
                        else
                        {
                            bp.ToggleGateOrDoor();
                            RealisticAudioManager.Instance?.Play3D(bp.Kind.Contains("wood") ? "door_wood" : "door_metal", bp.transform.position, 0.8f, 35f);
                        }
                    }
                    return;
                }
                return;
            }

            // 7b. Crashed Helicopter Wreck HP Bar
            var wreck = hit.collider.GetComponentInParent<HelicopterCrashWreck>();
            if (wreck != null)
            {
                CurrentPromptText = "[ЛКМ] Добыть МВК с обломков вертолёта";
                Hud?.ShowTargetHealth("Обломки вертолёта (МВК)", wreck.WreckHp, 600f, "Добывайте буром или киркой");
                return;
            }

            // 8. Modular Car (Hood Engine UI / Drive)
            var car = hit.collider.GetComponentInParent<RustModularCar>();
            if (car != null)
            {
                CurrentPromptText = car.IsEngineReady ? "[E] Сесть за руль / [F] Капот двигателя" : "[E] Открыть капот (нужны детали Ур.1-3 и топливо)";
                if (interact)
                {
                    if (car.IsEngineReady) EnterCar(car);
                    else Hud?.OpenCarHood(car);
                }
                else if (Input.GetKeyDown(KeyCode.F)) Hud?.OpenCarHood(car);
                return;
            }

            // 9. RHIB Motorboat
            var boat = hit.collider.GetComponentInParent<RhibMotorboat>();
            if (boat != null)
            {
                CurrentPromptText = boat.FuelLowGrade > 0f ? $"[E] Сесть в лодку (топливо: {Mathf.RoundToInt(boat.FuelLowGrade)})" : "[E] Заправить лодку (нужно ТНК)";
                if (interact)
                {
                    if (boat.FuelLowGrade <= 0f)
                    {
                        if (Inventory.ConsumeItem("lowgrade", 15)) { boat.FuelLowGrade += 35f; Hud?.ShowToast("Лодка заправлена!"); }
                        else Hud?.ShowToast("Нужно топливо (ТНК) из красных бочек!");
                    }
                    else EnterBoat(boat);
                }
                return;
            }

            // 10. Auto-Turret (Peacekeeper vs Player-owned)
            var elec = hit.collider.GetComponentInParent<ElectricNode>();
            if (elec != null && elec.DeviceType == ElectricDeviceType.AutoTurret)
            {
                if (elec.IsOutpostPeacekeeper)
                {
                    CurrentPromptText = OutpostHostileTimer > 0f
                        ? "Мирная турель Аванпоста — ВРАЖДЕБНА!"
                        : "Мирная турель Аванпоста (Охрана мирной зоны)";
                    return;
                }
                CurrentPromptText = $"[E] Настроить турель (оружие: {RustItemDatabase.Get(elec.LoadedWeaponId)?.DisplayName ?? elec.LoadedWeaponId})";
                if (interact) Hud?.OpenTurretConfig(elec);
                return;
            }

            // 11. Planter Box (plant/harvest Corn, Millet, Pumpkin)
            var planter = hit.collider.GetComponentInParent<TarpPlanterBox>();
            if (planter != null)
            {
                CurrentPromptText = $"[E] Грядка (Влага: {Mathf.RoundToInt(planter.Moisture)}%) — Посадить/Собрать";
                if (interact) InteractPlanter(planter);
                return;
            }

            // 12. Wild Crop Node
            var crop = hit.collider.GetComponentInParent<WildCropNode>();
            if (crop != null)
            {
                CurrentPromptText = $"[E] Собрать: {crop.Label}";
                if (interact)
                {
                    crop.Harvest(Inventory);
                    Hud?.ShowToast($"Собрано: {crop.Label} + семена!");
                }
                return;
            }
        }

        private void InteractPlanter(TarpPlanterBox box)
        {
            // First harvest any 100% grown crop
            int harvested = 0;
            for (int i = 0; i < box.Plants.Length; i++)
            {
                if (box.Plants[i] != null && box.Plants[i].GrowthPercent >= 99f)
                {
                    string c = box.Plants[i].CropType;
                    Inventory.AddItem(c, 3);
                    Inventory.AddItem("seed_" + c, 2);
                    box.Plants[i] = null;
                    harvested++;
                }
            }
            if (harvested > 0) { Hud?.ShowToast($"Собран урожай ({harvested} куст.)!"); RealisticAudioManager.Instance?.Play2D("eat", 0.6f); return; }

            // Otherwise plant held or inventory seeds
            string[] seeds = { "seed_corn", "seed_pumpkin", "seed_millet" };
            string[] crops = { "corn", "pumpkin", "millet" };
            for (int si = 0; si < seeds.Length; si++)
            {
                if (Inventory.CountItem(seeds[si]) > 0)
                {
                    for (int slot = 0; slot < box.Plants.Length; slot++)
                    {
                        if (box.Plants[slot] == null)
                        {
                            Inventory.ConsumeItem(seeds[si], 1);
                            box.Plants[slot] = new PlantedCrop { CropType = crops[si], GrowthPercent = 5f };
                            Hud?.ShowToast($"Посажено: {RustItemDatabase.Get(crops[si])?.DisplayName}!");
                            return;
                        }
                    }
                }
            }
            Hud?.ShowToast("Найдите семена (кукуруза/пшено/тыква) в лесу или купите в Аванпосте!");
        }

        // ==================== WORLD EVENTS: CARGO, HELI, AIRDROP ====================

        private void TickWorldEventTimers(float dt)
        {
            _cargoEventTimer -= dt;
            if (_cargoEventTimer <= 0f)
            {
                _cargoEventTimer = 1100f; // rarer Cargo Ship
                if (EventsManager != null && EventsManager.CargoStatus == CargoState.Inactive)
                    TriggerCargoEvent(false);
            }

            _heliEventTimer -= dt;
            if (_heliEventTimer <= 0f)
            {
                _heliEventTimer = 1350f; // rarer Patrol Heli
                if (EventsManager != null && !EventsManager.PatrolHeliActive)
                    TriggerPatrolHeliEvent();
            }

            _airdropTimer -= dt;
            if (_airdropTimer <= 0f)
            {
                _airdropTimer = 980f; // rarer Airdrop
                TriggerAirdropEvent();
            }
        }

        public void TriggerCargoEvent(bool dockImmediately)
        {
            if (EventsManager == null) return;
            EventsManager.SpawnCargoShip(dockImmediately);
            Hud?.ShowToast(dockImmediately
                ? "КАРГО пришвартовался в Морском Порту (3:00)! 4 закрытых ящика на борту!"
                : "КАРГО (COBALT-07) вошёл в воды острова! Скоро зайдёт в Морской Порт!");
        }

        public void TriggerPatrolHeliEvent()
        {
            if (EventsManager == null || EventsManager.PatrolHeliTransform == null) return;
            EventsManager.PatrolHeliTransform.gameObject.SetActive(true);
            EventsManager.PatrolHeliActive = true;
            EventsManager.PatrolHeliHp = 1800f;
            Hud?.ShowToast("ВНИМАНИЕ: Патрульный вертолёт вошёл в воздушное пространство! Безопасно только в Аванпосте!");
        }

        public void DamagePatrolHeli(float dmg)
        {
            if (EventsManager == null || !EventsManager.PatrolHeliActive) return;
            EventsManager.PatrolHeliHp -= dmg;
            RealisticAudioManager.Instance?.Play2D("hit", 0.65f);
            if (EventsManager.PatrolHeliHp <= 0f)
            {
                EventsManager.PatrolHeliActive = false;
                Vector3 crashPos = EventsManager.PatrolHeliTransform.position;
                crashPos.y = WorldConfigAndMonuments.GetTerrainHeight(crashPos.x, crashPos.z);
                EventsManager.PatrolHeliTransform.gameObject.SetActive(false);
                RealisticAudioManager.Instance?.Play3D("explode", crashPos, 1f, 600f);
                SpawnHeliCrashWreck(crashPos);
                Hud?.ShowToast("Патрульный вертолёт СБИТ! Добудьте обломки буром на МВК!");
            }
        }

        private void SpawnHeliCrashWreck(Vector3 pos)
        {
            var wreck = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/veh_patrol_heli", "PatrolHeli_CrashWreck", null,
                pos, Quaternion.Euler(18f, 28f, -22f), 14.2f, FitAxis.LengthZ, 0f, true
            );

            var fireLight = new GameObject("CrashFireLight").AddComponent<Light>();
            fireLight.transform.SetParent(wreck.transform, false);
            fireLight.transform.localPosition = new Vector3(0f, 2.8f, 0f);
            fireLight.color = new Color(1f, 0.45f, 0.12f);
            fireLight.intensity = 8f; fireLight.range = 28f;

            wreck.AddComponent<HelicopterCrashWreck>();
            SpawnCrateObject(wreck.transform, pos + new Vector3(4.5f, 0.1f, 1.8f), "Ящик вертолёта", LootTier.Airdrop, false);
        }

        private Vector3 _airdropDropTarget;
        private bool _airdropDropped;

        public void TriggerAirdropEvent()
        {
            if (ActiveAirdropPlane != null) Destroy(ActiveAirdropPlane.gameObject);
            Vector3 p = FpsController != null ? FpsController.transform.position : Vector3.zero;
            _airdropDropTarget = new Vector3(Mathf.Clamp(p.x + Random.Range(-320f, 320f), -2800f, 2800f), 0f, Mathf.Clamp(p.z + Random.Range(-320f, 320f), -2800f, 2800f));
            _airdropDropped = false;

            // Real 19K-tri Military Cargo Transport Plane GLB!
            var plane = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/veh_cargo_plane", "C130_AirdropPlane", null,
                new Vector3(_airdropDropTarget.x - 1400f, 135f, _airdropDropTarget.z),
                Quaternion.Euler(0f, 90f, 0f), 29.0f, FitAxis.LengthZ, 0f, false, true
            );

            var src = plane.AddComponent<AudioSource>();
            src.clip = RealisticAudioManager.Instance?.GetClip("plane_prop");
            src.loop = true; src.spatialBlend = 1f; src.maxDistance = 950f; src.volume = 0.72f;
            if (src.clip != null) src.Play();

            ActiveAirdropPlane = plane.transform;
            Hud?.ShowToast("АИРДРОП: Военный транспортник сбрасывает груз! Смотрите метку на карте [M]!");
        }

        private void TickAirdropPlaneAndParachute(float dt)
        {
            if (ActiveAirdropPlane != null)
            {
                ActiveAirdropPlane.position += Vector3.right * (95f * dt);
                if (!_airdropDropped && ActiveAirdropPlane.position.x >= _airdropDropTarget.x)
                {
                    _airdropDropped = true;
                    var drop = SpawnCrateObject(transform, new Vector3(_airdropDropTarget.x, 128f, _airdropDropTarget.z), "Аирдроп (Военный)", LootTier.Airdrop, false);
                    var chute = Real3DModelSpawner.SpawnNormalized(
                        "Models/prop_parachute", "AirdropParachute", drop.transform,
                        drop.transform.position + Vector3.up * 2.2f, Quaternion.identity, 5.2f, FitAxis.MaxDim, 0f, false
                    );
                    chute.name = "AirdropParachute";
                    ActiveAirdropCrate = drop.transform;
                }
                if (ActiveAirdropPlane.position.x > _airdropDropTarget.x + 1800f)
                {
                    Destroy(ActiveAirdropPlane.gameObject);
                    ActiveAirdropPlane = null;
                }
            }

            if (ActiveAirdropCrate != null)
            {
                float groundY = WorldConfigAndMonuments.GetTerrainHeight(ActiveAirdropCrate.position.x, ActiveAirdropCrate.position.z);
                if (ActiveAirdropCrate.position.y > groundY + 0.05f)
                {
                    ActiveAirdropCrate.position += Vector3.down * (11f * dt);
                }
                else
                {
                    var chute = ActiveAirdropCrate.Find("AirdropParachute");
                    if (chute != null) Destroy(chute.gameObject);
                }
            }
        }

        // ==================== WORLD SPAWNERS ====================

        private void BuildOutpostInteractiveStations()
        {
            var root = new GameObject("Outpost_Interactive_Stations").transform;
            root.SetParent(transform, false);
            Vector3 c = WorldConfigAndMonuments.OutpostCenter;
            float y = WorldConfigAndMonuments.GetTerrainHeight(c.x, c.z) + 0.14f;

            // 1. 4 Real 19K-tri Outpost Scrap Vending Machines (Tools, Gear/Cards, Diesel/Farming, Ammo/Meds!)
            string[] titles = { "Автомат: Инструменты и Ресурсы", "Автомат: Дизель и Фермерство", "Автомат: Оружие и Патроны", "Автомат: Карты доступа и Защита" };
            for (int vi = 0; vi < 4; vi++)
            {
                var vm = Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_vending", $"Outpost_Vending_{vi}", root,
                    new Vector3(c.x - 10f + vi * 2.4f, y, c.z + 5f), Quaternion.identity, 2.35f, FitAxis.HeightY);
                var shop = vm.AddComponent<OutpostVendingMachine>();
                shop.ShopTitle = titles[vi];
                ProceduralIslandGenerator.AttachToSector(vm, vm.transform.position);
            }

            // 2. Detailed Multi-Part 3D Industrial Recycler, Real Tool Chest Repair Bench, Workbenches & Furnace
            var recGo = MonumentArchitectureBuilder.BuildDetailedRecycler3D(root, new Vector3(c.x + 8f, y, c.z + 4f), "Outpost_Recycler");
            ProceduralIslandGenerator.AttachToSector(recGo, recGo.transform.position);

            var repGo = Real3DModelSpawner.SpawnNormalized("PolyHaven/Props/metal_tool_chest/metal_tool_chest", "Outpost_RepairBench", root,
                new Vector3(c.x + 12.5f, y, c.z + 4f), Quaternion.identity, 1.45f, FitAxis.HeightY);
            repGo.AddComponent<RepairBenchStation>();
            ProceduralIslandGenerator.AttachToSector(repGo, repGo.transform.position);

            var wb = SpawnStationBox(root, new Vector3(c.x + 12f, y + 0.7f, c.z - 2f), new Vector3(2.0f, 1.3f, 1.1f), new Color(0.32f, 0.36f, 0.44f), "Outpost_Workbench").AddComponent<WorkbenchStation>();
            wb.Tier = 2;
            var fur = SpawnStationBox(root, new Vector3(c.x + 6f, y + 0.9f, c.z - 6f), new Vector3(1.4f, 1.8f, 1.4f), new Color(0.45f, 0.34f, 0.28f), "Outpost_Furnace").AddComponent<FurnaceAndCampfire>();
            fur.IsFurnace = true;

            // 3. 6 Peaceful Patrolling Outpost Guards protecting the Safe Zone!
            for (int gi = 0; gi < 6; gi++)
            {
                float a = gi * Mathf.PI * 2f / 6f;
                Vector3 gPos = new Vector3(c.x + Mathf.Cos(a) * 26f, y, c.z + Mathf.Sin(a) * 26f);
                var guard = Real3DModelSpawner.SpawnNormalized(
                    gi % 2 == 0 ? "Models/Real3D/char_heavy_sci" : "Models/Real3D/char_scientist",
                    $"OutpostPeacefulGuard_{gi}", root, gPos, Quaternion.identity, 1.86f, FitAxis.HeightY, 0f, true
                );
                var ai = guard.AddComponent<ScientistAI>();
                ai.Tier = ScientistTier.PeacefulOutpostGuard;
                ai.MonumentName = "Аванпост";
                ai.PatrolRadius = 9f;
                ProceduralIslandGenerator.AttachToSector(guard, gPos);
            }

            // 4. 4 Peaceful Outpost Auto-Turrets on Concrete Pedestals (guarding Central Plaza & North/South Gates!)
            Vector3[] turretOffsets = {
                new Vector3(-9.5f, 0f, -12f),
                new Vector3( 9.5f, 0f, -12f),
                new Vector3(-9.5f, 0f,  28f),
                new Vector3( 9.5f, 0f,  28f)
            };
            Material pedMat   = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.46f, 0.47f, 0.44f), 0.16f, 0.05f, 2f);
            Material turMat   = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel",    new Color(0.22f, 0.25f, 0.28f), 0.42f, 0.72f, 2f);
            Material accentM  = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel",    new Color(0.84f, 0.62f, 0.14f), 0.35f, 0.55f, 2f);

            for (int ti = 0; ti < turretOffsets.Length; ti++)
            {
                Vector3 tp = new Vector3(c.x + turretOffsets[ti].x, y, c.z + turretOffsets[ti].z);
                var tRoot = new GameObject($"Outpost_PeacekeeperTurret_{ti}");
                tRoot.transform.SetParent(root, false);
                tRoot.transform.position = tp;

                // Armored Concrete Pedestal + Steel Tripod Collar
                var ped = GameObject.CreatePrimitive(PrimitiveType.Cube);
                ped.transform.SetParent(tRoot.transform, false);
                ped.transform.localPosition = new Vector3(0f, 1.05f, 0f);
                ped.transform.localScale = new Vector3(1.85f, 2.1f, 1.85f);
                ped.GetComponent<Renderer>().sharedMaterial = pedMat;

                var collar = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                collar.transform.SetParent(tRoot.transform, false);
                collar.transform.localPosition = new Vector3(0f, 2.28f, 0f);
                collar.transform.localScale = new Vector3(0.95f, 0.25f, 0.95f);
                collar.GetComponent<Renderer>().sharedMaterial = accentM;

                // Rotating Turret Head with Receiver, Ammo Drum, Dual Barrels & Laser Sensor!
                var head = new GameObject("TurretHead").transform;
                head.SetParent(tRoot.transform, false);
                head.localPosition = new Vector3(0f, 2.75f, 0f);

                var housing = GameObject.CreatePrimitive(PrimitiveType.Cube);
                housing.transform.SetParent(head, false);
                housing.transform.localScale = new Vector3(0.75f, 0.52f, 0.96f);
                housing.GetComponent<Renderer>().sharedMaterial = turMat;

                var drum = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                drum.transform.SetParent(head, false);
                drum.transform.localPosition = new Vector3(0.45f, -0.04f, 0.05f);
                drum.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                drum.transform.localScale = new Vector3(0.32f, 0.16f, 0.32f);
                drum.GetComponent<Renderer>().sharedMaterial = accentM;

                for (int b = -1; b <= 1; b += 2)
                {
                    var barrel = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    barrel.transform.SetParent(head, false);
                    barrel.transform.localPosition = new Vector3(b * 0.14f, 0.04f, 0.85f);
                    barrel.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                    barrel.transform.localScale = new Vector3(0.08f, 0.56f, 0.08f);
                    barrel.GetComponent<Renderer>().sharedMaterial = turMat;
                }

                var sensorObj = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                Destroy(sensorObj.GetComponent<Collider>());
                sensorObj.transform.SetParent(head, false);
                sensorObj.transform.localPosition = new Vector3(0f, 0.34f, 0.26f);
                sensorObj.transform.localScale = Vector3.one * 0.18f;
                var sMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
                sMat.color = new Color(0.2f, 0.95f, 0.35f);
                if (sMat.HasProperty("_EmissionColor")) { sMat.EnableKeyword("_EMISSION"); sMat.SetColor("_EmissionColor", new Color(0.4f, 3.0f, 0.6f)); }
                sensorObj.GetComponent<Renderer>().sharedMaterial = sMat;

                var lt = new GameObject("TurretStatusLight").AddComponent<Light>();
                lt.transform.SetParent(head, false);
                lt.transform.localPosition = new Vector3(0f, 0.45f, 0.35f);
                lt.type = LightType.Point;
                lt.color = new Color(0.18f, 0.96f, 0.36f);
                lt.range = 12f;
                lt.intensity = 4.5f;

                var node = tRoot.AddComponent<ElectricNode>();
                node.DeviceType = ElectricDeviceType.AutoTurret;
                node.IsOutpostPeacekeeper = true;
                node.LoadedWeaponId = "m4";
                node.TurretHead = head;
                node.StatusLight = lt;
                ElectricityAndTurretSystem.Instance?.Register(node);
                UltraPBRTexturesAndMeshes.ForceAllShadows(tRoot);
                ProceduralIslandGenerator.AttachToSector(tRoot, tp);
            }
        }

        private static string FormatPieceDisplayName(string kind)
        {
            return kind switch
            {
                "foundation"     => "Фундамент",
                "tri_foundation" => "Треуг. фундамент",
                "wall"           => "Стена",
                "doorway"        => "Дверной проём",
                "window"         => "Оконный проём",
                "floor"          => "Потолок / Пол",
                "tri_floor"      => "Треуг. потолок",
                "stairs"         => "Лестница",
                "ext_wall_wood"  => "Деревянный забор",
                "ext_gate_wood"  => "Деревянные ворота",
                "ext_wall_stone" => "Каменный забор",
                "ext_gate_stone" => "Каменные ворота",
                "door_wood"      => "Деревянная дверь",
                "door_metal"     => "Железная дверь",
                "door_hqm"       => "МВК дверь",
                "door_garage"    => "Гаражная дверь",
                _                => "Постройка"
            };
        }

        private void BuildMonumentLootAndKeycardRooms()
        {
            var root = new GameObject("Monument_Loot_And_Keycards").transform;
            root.SetParent(transform, false);

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                float y = WorldConfigAndMonuments.GetTerrainHeight(m.X, m.Z) + 0.35f;
                LootTier tier = m.HasScientists ? LootTier.MilitaryRT : LootTier.CivilianRT;

                // 3 Loot Crates + 4 Fuel/Scrap Barrels + Public Recycler per RT
                for (int k = 0; k < 3; k++)
                {
                    float ang = k * 2.1f;
                    Vector3 pos = new Vector3(m.X + Mathf.Cos(ang) * 14f, y + 0.45f, m.Z + Mathf.Sin(ang) * 14f);
                    SpawnCrateObject(root, pos, m.HasScientists ? "Военный ящик" : "Ящик с лутом", tier, false);
                }
                for (int b = 0; b < 4; b++)
                {
                    float ang = b * 1.55f + 0.4f;
                    Vector3 pos = new Vector3(m.X + Mathf.Cos(ang) * 20f, y + 0.65f, m.Z + Mathf.Sin(ang) * 20f);
                    SpawnBarrel(root, pos, b % 2 == 0);
                }

                var recGo = MonumentArchitectureBuilder.BuildDetailedRecycler3D(root, new Vector3(m.X - 15f, y - 0.20f, m.Z - 10f), $"Recycler_{m.Id}");
                ProceduralIslandGenerator.AttachToSector(recGo, recGo.transform.position);

                // Keycard Puzzle Door
                string reqCard = m.CardTag.Contains("RED") ? "card_red" : (m.CardTag.Contains("BLUE") ? "card_blue" : "card_green");
                var kDoorObj = SpawnStationBox(root, new Vector3(m.X + 9.2f, y + 1.5f, m.Z), new Vector3(0.3f, 2.9f, 1.8f),
                    reqCard == "card_red" ? new Color(0.75f, 0.16f, 0.14f) : (reqCard == "card_blue" ? new Color(0.14f, 0.38f, 0.78f) : new Color(0.16f, 0.65f, 0.28f)),
                    $"KeycardDoor_{m.Id}");
                var kd = kDoorObj.AddComponent<KeycardDoor>();
                kd.RequiredCardId = reqCard;
                kd.DoorLeaf = kDoorObj.transform;
            }

            // Spawn abundant real roadside crates & red/blue barrels right along the northern coastal road in Spawn Sector E1!
            Vector2[] spawnRoadSpots = {
                new Vector2(16f, 3154f), new Vector2(19.5f, 3150f), new Vector2(21.2f, 3151.5f),
                new Vector2(18f, 3112f), new Vector2(20f, 3110f),   new Vector2(14f, 3060f),
                new Vector2(16f, 3058f), new Vector2(11f, 2990f),   new Vector2(13f, 2988f)
            };
            for (int si = 0; si < spawnRoadSpots.Length; si++)
            {
                float rx = spawnRoadSpots[si].x, rz = spawnRoadSpots[si].y;
                float ry = WorldConfigAndMonuments.GetTerrainHeight(rx, rz);
                if (si % 3 == 0)
                    SpawnCrateObject(root, new Vector3(rx, ry, rz), "Придорожный ящик (Скрап/Еда)", LootTier.RoadsideFood, false);
                else
                    SpawnBarrel(root, new Vector3(rx, ry, rz), si % 2 == 1);
            }
        }

        private void BuildOilRigLockedRoom()
        {
            Vector3 c = WorldConfigAndMonuments.OilRigCenter;
            var root = new GameObject("OilRig_LockedCrate_And_Stairs").transform;
            root.SetParent(transform, false);

            // Open Exterior Steel Stairwell from water pier (y=1.5) up to main deck (y=11) — zero ceiling blockage!
            var steel = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.45f, 0.65f, 2f);
            for (int st = 0; st < 16; st++)
            {
                var step = GameObject.CreatePrimitive(PrimitiveType.Cube);
                step.transform.SetParent(root, false);
                step.transform.position = new Vector3(c.x - 24f, 1.2f + st * 0.64f, c.z - 12f + st * 0.9f);
                step.transform.localScale = new Vector3(3.2f, 0.25f, 1.1f);
                step.GetComponent<Renderer>().sharedMaterial = steel;
            }

            // Red Keycard Door + 5:00 Hackable Locked Military Crate!
            var door = SpawnStationBox(root, new Vector3(c.x + 8f, 12.6f, c.z), new Vector3(0.3f, 3.0f, 2.0f), new Color(0.82f, 0.16f, 0.14f), "OilRig_RedCardDoor");
            var kd = door.AddComponent<KeycardDoor>();
            kd.RequiredCardId = "card_red"; kd.DoorLeaf = door.transform;

            SpawnCrateObject(root, new Vector3(c.x + 12f, 11.6f, c.z), "Закрытый ящик Нефтянки (5:00)", LootTier.LockedOilRig, true);
        }

        private void BuildDetailedCargoShipAndWireEvents()
        {
            if (EventsManager == null) return;
            // Real 78m 19K-tri Cargo Container Ship GLB!
            var ship = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/veh_cargo_ship", "CargoShip_COBALT07", null,
                Vector3.zero, Quaternion.identity, 78.0f, FitAxis.LengthZ, 0f, true
            );

            // Walkable Deck Collider + 4x 3:00 Hackable Locked Cargo Crates + 4x Heavy SWAT Scientists!
            var deckCol = new GameObject("CargoWalkableDeck");
            deckCol.transform.SetParent(ship.transform, false);
            deckCol.transform.localPosition = new Vector3(0f, 6.4f, 0f);
            var dBox = deckCol.AddComponent<BoxCollider>();
            dBox.size = new Vector3(17f, 0.8f, 70f);

            for (int k = 0; k < 4; k++)
            {
                SpawnCrateObject(ship.transform, new Vector3((k % 2 == 0 ? -3.4f : 3.4f), 6.85f, -14f + k * 11f), $"Закрытый ящик Карго #{k + 1}", LootTier.LockedCargo, true, true);
                var guard = Real3DModelSpawner.SpawnNormalized(
                    "Models/Real3D/char_heavy_sci", $"CargoHeavySci_{k}", ship.transform,
                    Vector3.zero, Quaternion.identity, 1.92f, FitAxis.HeightY, 0f, true
                );
                guard.transform.localPosition = new Vector3((k % 2 == 0 ? 4.5f : -4.5f), 6.85f, -10f + k * 10f);
                var gai = guard.AddComponent<ScientistAI>();
                gai.Tier = ScientistTier.HeavyCargo;
                gai.MonumentName = "Карго";
            }

            // Lowered Walkable Harbor Gangways (active while docked at Harbor Pier!)
            var hullMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.28f, 0.30f, 0.34f), 0.35f, 0.55f, 4f);
            var gangways = new GameObject("CargoGangways");
            gangways.transform.SetParent(ship.transform, false);
            for (int g = -1; g <= 1; g += 2)
            {
                var ramp = GameObject.CreatePrimitive(PrimitiveType.Cube);
                ramp.transform.SetParent(gangways.transform, false);
                ramp.transform.localPosition = new Vector3(-11.5f, 4.6f, g * 16f);
                ramp.transform.localRotation = Quaternion.Euler(0f, 0f, 16f);
                ramp.transform.localScale = new Vector3(9.5f, 0.35f, 3.2f);
                ramp.GetComponent<Renderer>().sharedMaterial = hullMat;
            }

            ship.SetActive(false);
            EventsManager.CargoShipTransform = ship.transform;
            EventsManager.CargoGangwaysRoot = gangways;
        }

        private void BuildPatrolHeliRig()
        {
            if (EventsManager == null) return;
            // Massive 32m Stealth Matte-BLACK Military Attack Patrol Helicopter GLB!
            var heli = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/veh_patrol_heli", "PatrolHelicopter", null,
                Vector3.zero, Quaternion.identity, 32.0f, FitAxis.LengthZ, 0f, true, true
            );

            Material stealthBlack = UltraPBRTexturesAndMeshes.NewLitMaterial();
            stealthBlack.color = new Color(0.07f, 0.08f, 0.09f, 1f);
            if (stealthBlack.HasProperty("_Metallic")) stealthBlack.SetFloat("_Metallic", 0.55f);
            if (stealthBlack.HasProperty("_Smoothness")) stealthBlack.SetFloat("_Smoothness", 0.36f);
            foreach (var r in heli.GetComponentsInChildren<Renderer>(true))
                r.sharedMaterial = stealthBlack;

            // Menacing Red Strobe Light underneath fuselage
            var strobe = new GameObject("HeliStrobeLight").AddComponent<Light>();
            strobe.transform.SetParent(heli.transform, false);
            strobe.transform.localPosition = new Vector3(0f, -3.5f, 0f);
            strobe.type = LightType.Point; strobe.color = Color.red; strobe.range = 65f; strobe.intensity = 18f;

            var src = heli.AddComponent<AudioSource>();
            src.clip = RealisticAudioManager.Instance?.GetClip("heli_rotor");
            src.loop = true; src.spatialBlend = 1f; src.maxDistance = 680f; src.volume = 0.85f;
            if (src.clip != null) src.Play();

            heli.SetActive(false);
            EventsManager.PatrolHeliTransform = heli.transform;
        }

        private void SpawnDrivableCarsAndCoastalBoats()
        {
            var root = new GameObject("Working_Vehicles_And_Boats").transform;
            root.SetParent(transform, false);

            // 9 Real 19K-tri Drivable 1980s Pickup Trucks (including 1 ready-to-drive right on Spawn Coastal Road!)
            Vector2[] carCoords = {
                new Vector2(24f, 3144f), new Vector2(0f, 2450f), new Vector2(2450f, 0f),
                new Vector2(-2450f, 0f), new Vector2(0f, -2450f), new Vector2(1700f, 1700f),
                new Vector2(-1700f, 1700f), new Vector2(1700f, -1700f), new Vector2(-1700f, -1700f)
            };
            for (int i = 0; i < carCoords.Length; i++)
            {
                float x = carCoords[i].x, z = carCoords[i].y;
                float roadLift = WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 7.5f ? 0.38f : 0.04f;
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z) + roadLift;
                var go = Real3DModelSpawner.SpawnNormalized(
                    "Models/Real3D/veh_pickup_car", $"DrivableCar_{i}", root,
                    new Vector3(x, y, z), Quaternion.Euler(0f, i == 0 ? 180f : 0f, 0f),
                    4.9f, FitAxis.LengthZ, 0f, true
                );
                var mc = go.AddComponent<RustModularCar>();
                if (i == 0) { mc.EnginePartTiers = new[] { 1, 1, 1, 1, 1 }; mc.FuelLowGrade = 50f; }
                else { mc.EnginePartTiers = new[] { 1, 0, 1, 0, 0 }; mc.FuelLowGrade = 12f; }

                // Working Front Headlights [F]
                var hls = new Light[2];
                for (int h = 0; h < 2; h++)
                {
                    var lObj = new GameObject($"Headlight_{h}");
                    lObj.transform.SetParent(go.transform, false);
                    lObj.transform.localPosition = new Vector3(h == 0 ? -0.72f : 0.72f, 0.85f, 2.3f);
                    var lt = lObj.AddComponent<Light>();
                    lt.type = LightType.Spot; lt.spotAngle = 55f; lt.range = 42f; lt.intensity = 12f; lt.enabled = false;
                    hls[h] = lt;
                }
                mc.Headlights = hls;
                ProceduralIslandGenerator.AttachToSector(go, go.transform.position);
            }

            // 6 Real 19K-tri Coastal RHIB Motorboats along the beaches!
            Vector2[] boatCoords = {
                new Vector2(-42f, 3265f), new Vector2(120f, 3360f), new Vector2(3690f, 80f),
                new Vector2(3680f, -90f), new Vector2(-3340f, 120f), new Vector2(0f, -3560f)
            };
            for (int i = 0; i < boatCoords.Length; i++)
            {
                var boat = Real3DModelSpawner.SpawnNormalized(
                    "Models/Real3D/veh_rhib_boat", $"CoastalBoat_{i}", root,
                    new Vector3(boatCoords[i].x, WorldConfigAndMonuments.WaterY, boatCoords[i].y),
                    Quaternion.identity, 5.8f, FitAxis.LengthZ, 0f, true
                );
                var rb = boat.AddComponent<RhibMotorboat>();
                rb.FuelLowGrade = i == 0 ? 50f : 25f;
                ProceduralIslandGenerator.AttachToSector(boat, boat.transform.position);
            }
        }

        private void SpawnWildlifeAndWildCrops()
        {
            var root = new GameObject("Wildlife_And_WildCrops").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(77441);

            // 50 REAL 19K-tri Grizzly Bears & Wild Boars (ZERO ovals/capsules!)
            for (int i = 0; i < 50; i++)
            {
                float x = i < 5 ? Random.Range(-90f, 95f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float z = i < 5 ? 3060f + Random.Range(-80f, 35f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.6f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                bool isBear = i % 3 == 0;
                var animal = Real3DModelSpawner.SpawnNormalized(
                    isBear ? "Models/Real3D/animal_bear" : "Models/Real3D/animal_boar",
                    isBear ? $"Bear_{i}" : $"Boar_{i}",
                    root, new Vector3(x, y, z),
                    Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f),
                    isBear ? 2.35f : 1.45f, FitAxis.LengthZ, 0f, true
                );
                var wai = animal.AddComponent<WildlifeAI>();
                wai.Species = isBear ? AnimalSpecies.Bear : AnimalSpecies.Boar;
                ProceduralIslandGenerator.AttachToSector(animal, animal.transform.position);
            }

            // 120 REAL 19K-tri Wild Crops (Corn Stalks, Millet & Orange Pumpkins)
            for (int i = 0; i < 120; i++)
            {
                float x = i < 18 ? Random.Range(-55f, 65f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float z = i < 18 ? 3130f + Random.Range(-45f, 35f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.2f) continue;

                int kind = i % 3;
                var cObj = Real3DModelSpawner.SpawnNormalized(
                    kind == 2 ? "Models/Real3D/prop_pumpkin" : "Models/Real3D/prop_corn",
                    kind == 2 ? $"WildPumpkin_{i}" : $"WildCorn_{i}",
                    root, new Vector3(x, y, z),
                    Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f),
                    kind == 2 ? 0.65f : 1.55f, FitAxis.HeightY, 0f, true
                );
                var wc = cObj.AddComponent<WildCropNode>();
                wc.CropId = kind == 0 ? "corn" : (kind == 1 ? "millet" : "pumpkin");
                wc.SeedId = "seed_" + wc.CropId;
                wc.Label  = kind == 0 ? "Дикая кукуруза" : (kind == 1 ? "Дикое пшено" : "Дикая тыква");
                ProceduralIslandGenerator.AttachToSector(cObj, cObj.transform.position);
            }
        }

        private void SpawnRoadsidePatrolScientists()
        {
            var root = new GameObject("Roadside_Patrol_Scientists").transform;
            root.SetParent(transform, false);

            for (int i = 0; i < 24; i++)
            {
                float ang = (i / 24f) * Mathf.PI * 2f + 0.14f;
                float x = Mathf.Cos(ang) * (WorldConfigAndMonuments.RingRoadRadius + 7f);
                float z = Mathf.Sin(ang) * (WorldConfigAndMonuments.RingRoadRadius + 7f);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                var bot = Real3DModelSpawner.SpawnNormalized(
                    "Models/Real3D/char_scientist", $"RoadScientist_{i}", root,
                    new Vector3(x, y, z), Quaternion.identity, 1.84f, FitAxis.HeightY, 0f, true
                );
                var ai = bot.AddComponent<ScientistAI>();
                ai.Tier = ScientistTier.RoadsidePatrol;
                ai.MonumentName = "Дорога";
                ProceduralIslandGenerator.AttachToSector(bot, bot.transform.position);
            }
        }

        private GameObject SpawnStationBox(Transform parent, Vector3 pos, Vector3 scale, Color tint, string name)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.localScale = scale;
            var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
            m.color = tint;
            go.GetComponent<Renderer>().sharedMaterial = m;
            UltraPBRTexturesAndMeshes.ForceAllShadows(go);
            ProceduralIslandGenerator.AttachToSector(go, pos);
            return go;
        }

        public GameObject SpawnCrateObject(Transform parent, Vector3 pos, string label, LootTier tier, bool hackable, bool localSpace = false)
        {
            bool isMil = tier == LootTier.LockedOilRig || tier == LootTier.LockedCargo || tier == LootTier.Airdrop || tier == LootTier.MilitaryRT;
            string res = isMil ? "PolyHaven/Props/ammo_box/ammo_box" : "Models/Real3D/prop_wood_crate";
            var go = Real3DModelSpawner.SpawnNormalized(
                res, label, parent,
                localSpace ? Vector3.zero : pos,
                Quaternion.identity, isMil ? 1.25f : 1.05f, FitAxis.MaxDim, 0f, true
            );
            if (localSpace) go.transform.localPosition = pos;
            var bc = go.GetComponent<BoxCollider>();
            if (bc != null)
            {
                bc.size = new Vector3(Mathf.Max(1.15f, bc.size.x), Mathf.Max(0.95f, bc.size.y), Mathf.Max(1.15f, bc.size.z));
                bc.center = new Vector3(0f, bc.size.y * 0.5f, 0f);
            }
            var lc = go.AddComponent<LootContainer>();
            lc.DisplayName = label;
            lc.Tier = tier;
            lc.IsHackableLocked = hackable;
            lc.PopulateLoot();
            if (!localSpace && tier != LootTier.Airdrop)
                ProceduralIslandGenerator.AttachToSector(go, pos);
            return go;
        }

        private void SpawnBarrel(Transform parent, Vector3 pos, bool isFuelRed)
        {
            // Real PolyHaven Photoscanned Oil/Fuel (Red) & Scrap (Blue) Barrels!
            string res = isFuelRed ? "PolyHaven/Props/Barrel_01/Barrel_01" : "PolyHaven/Props/barrel_03/barrel_03";
            var go = Real3DModelSpawner.SpawnNormalized(
                res, isFuelRed ? "FuelBarrel_Red" : "ScrapBarrel_Blue", parent,
                pos, Quaternion.Euler(0f, Random.Range(0f, 360f), 0f), 1.12f, FitAxis.HeightY, 0f, true
            );
            var lc = go.AddComponent<LootContainer>();
            lc.DisplayName = isFuelRed ? "Красная бочка (ТНК)" : "Синяя бочка (Скрап)";
            lc.Tier = isFuelRed ? LootTier.BarrelFuel : LootTier.BarrelScrap;
            ProceduralIslandGenerator.AttachToSector(go, pos);
        }
    }
}
