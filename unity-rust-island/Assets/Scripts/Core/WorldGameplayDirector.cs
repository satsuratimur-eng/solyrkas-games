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

        private void HandlePlayerDeath(string killer)
        {
            RealisticAudioManager.Instance?.Play2D("death", 0.9f);
            Hud?.ShowToast($"Вы погибли ({killer})! Весь лут остался в рюкзаке. Нажмите Respawn.", 6f);
            if (Hud != null) Hud.OpenDeathScreen(killer);
        }

        public void RespawnPlayer()
        {
            if (FpsController == null || Vitals == null || Inventory == null) return;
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

        private void UpdateInteractionRaycast()
        {
            CurrentPromptText = "";
            if (PlayerCamera == null || FpsController.ControlsLocked || ActiveCar != null || ActiveBoat != null) return;

            if (!Physics.Raycast(PlayerCamera.transform.position, PlayerCamera.transform.forward, out RaycastHit hit, 5.2f))
                return;

            // 1. Loot Container / Hackable Crate
            var lc = hit.collider.GetComponentInParent<LootContainer>();
            if (lc != null)
            {
                if (lc.Tier == LootTier.BarrelScrap || lc.Tier == LootTier.BarrelFuel)
                {
                    CurrentPromptText = $"[ЛКМ] Разбить бочку ({lc.DisplayName})";
                    return;
                }
                if (lc.IsHackableLocked)
                {
                    CurrentPromptText = lc.IsHacking
                        ? $"Взлом ящика... осталось {Mathf.CeilToInt(lc.HackTimeRemaining)} сек."
                        : $"[E] Взломать {lc.DisplayName} ({(lc.Tier == LootTier.LockedOilRig ? "5:00" : "3:00")})";
                    if (!lc.IsHacking && Input.GetKeyDown(KeyCode.E))
                    {
                        lc.StartHack();
                        Hud?.ShowToast("Взлом запущен! Охраняйте ящик до разблокировки!");
                    }
                    return;
                }
                CurrentPromptText = $"[E] Открыть: {lc.DisplayName}";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenLootContainer(lc);
                return;
            }

            // 2. Furnace / Campfire
            var fur = hit.collider.GetComponentInParent<FurnaceAndCampfire>();
            if (fur != null)
            {
                CurrentPromptText = fur.IsFurnace ? "[E] Открыть печь (переплавка)" : "[E] Открыть костёр (готовка)";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenFurnace(fur);
                return;
            }

            // 3. Recycler
            var rec = hit.collider.GetComponentInParent<RecyclerStation>();
            if (rec != null)
            {
                CurrentPromptText = "[E] Переработчик (скрап и металл)";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenRecycler(rec);
                return;
            }

            // 4. Outpost Vending Shop
            var shop = hit.collider.GetComponentInParent<OutpostVendingMachine>();
            if (shop != null)
            {
                CurrentPromptText = $"[E] {shop.ShopTitle} (покупка за скрап)";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenShop(shop);
                return;
            }

            // 5. Repair Bench
            var rep = hit.collider.GetComponentInParent<RepairBenchStation>();
            if (rep != null)
            {
                CurrentPromptText = "[E] Ремонтный верстак";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenRepairBench();
                return;
            }

            // 6. Keycard Door
            var kdoor = hit.collider.GetComponentInParent<KeycardDoor>();
            if (kdoor != null)
            {
                string cardName = RustItemDatabase.Get(kdoor.RequiredCardId)?.DisplayName ?? kdoor.RequiredCardId;
                CurrentPromptText = kdoor.IsUnlocked ? "[E] Открыть/Закрыть дверь" : $"[E] Приложить карту: {cardName}";
                if (Input.GetKeyDown(KeyCode.E))
                {
                    if (!kdoor.TrySwipe(Inventory)) Hud?.ShowToast($"Нужна {cardName}!");
                }
                return;
            }

            // 7. Building Door / Gate / Code Lock
            var bp = hit.collider.GetComponentInParent<BuildingPiece>();
            if (bp != null && (bp.Kind.Contains("door") || bp.Kind.Contains("gate")))
            {
                CurrentPromptText = bp.HasCodeLock ? "[E] Кодовый замок / Открыть" : "[E] Открыть/Закрыть дверь/ворота";
                if (Input.GetKeyDown(KeyCode.E))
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

            // 8. Modular Car (Hood Engine UI / Drive)
            var car = hit.collider.GetComponentInParent<RustModularCar>();
            if (car != null)
            {
                CurrentPromptText = car.IsEngineReady ? "[E] Сесть за руль / [F] Капот двигателя" : "[E] Открыть капот (нужны детали Ур.1-3 и топливо)";
                if (Input.GetKeyDown(KeyCode.E))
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
                if (Input.GetKeyDown(KeyCode.E))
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

            // 10. Auto-Turret (install any weapon!)
            var elec = hit.collider.GetComponentInParent<ElectricNode>();
            if (elec != null && elec.DeviceType == ElectricDeviceType.AutoTurret)
            {
                CurrentPromptText = $"[E] Настроить турель (оружие: {RustItemDatabase.Get(elec.LoadedWeaponId)?.DisplayName ?? elec.LoadedWeaponId})";
                if (Input.GetKeyDown(KeyCode.E)) Hud?.OpenTurretConfig(elec);
                return;
            }

            // 11. Planter Box (plant/harvest Corn, Millet, Pumpkin)
            var planter = hit.collider.GetComponentInParent<TarpPlanterBox>();
            if (planter != null)
            {
                CurrentPromptText = $"[E] Грядка (Влага: {Mathf.RoundToInt(planter.Moisture)}%) — Посадить/Собрать";
                if (Input.GetKeyDown(KeyCode.E)) InteractPlanter(planter);
                return;
            }

            // 12. Wild Crop Node
            var crop = hit.collider.GetComponentInParent<WildCropNode>();
            if (crop != null)
            {
                CurrentPromptText = $"[E] Собрать: {crop.Label}";
                if (Input.GetKeyDown(KeyCode.E))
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
            var wreck = new GameObject("PatrolHeli_CrashWreck");
            wreck.transform.position = pos;
            var steelMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.28f, 0.30f, 0.25f), 0.35f, 0.65f, 2f);
            var hull = GameObject.CreatePrimitive(PrimitiveType.Cube);
            hull.transform.SetParent(wreck.transform, false);
            hull.transform.localPosition = new Vector3(0f, 1.2f, 0f);
            hull.transform.localRotation = Quaternion.Euler(14f, 25f, -18f);
            hull.transform.localScale = new Vector3(3.2f, 2.2f, 9.4f);
            hull.GetComponent<Renderer>().sharedMaterial = steelMat;

            var tail = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            tail.transform.SetParent(wreck.transform, false);
            tail.transform.localPosition = new Vector3(0f, 1.4f, -6.5f);
            tail.transform.localRotation = Quaternion.Euler(82f, 0f, 0f);
            tail.transform.localScale = new Vector3(0.9f, 4.5f, 0.9f);
            tail.GetComponent<Renderer>().sharedMaterial = steelMat;

            var fireLight = new GameObject("CrashFireLight").AddComponent<Light>();
            fireLight.transform.SetParent(wreck.transform, false);
            fireLight.transform.localPosition = new Vector3(0f, 2.8f, 0f);
            fireLight.color = new Color(1f, 0.45f, 0.12f);
            fireLight.intensity = 6f; fireLight.range = 24f;

            wreck.AddComponent<HelicopterCrashWreck>();
            SpawnCrateObject(wreck.transform, pos + new Vector3(3.8f, 0.4f, 1.5f), "Ящик вертолёта", LootTier.Airdrop, false);
            UltraPBRTexturesAndMeshes.ForceAllShadows(wreck);
        }

        private Vector3 _airdropDropTarget;
        private bool _airdropDropped;

        public void TriggerAirdropEvent()
        {
            if (ActiveAirdropPlane != null) Destroy(ActiveAirdropPlane.gameObject);
            Vector3 p = FpsController != null ? FpsController.transform.position : Vector3.zero;
            _airdropDropTarget = new Vector3(Mathf.Clamp(p.x + Random.Range(-320f, 320f), -2800f, 2800f), 0f, Mathf.Clamp(p.z + Random.Range(-320f, 320f), -2800f, 2800f));
            _airdropDropped = false;

            var plane = new GameObject("C130_AirdropPlane");
            plane.transform.position = new Vector3(_airdropDropTarget.x - 1400f, 135f, _airdropDropTarget.z);
            plane.transform.rotation = Quaternion.Euler(0f, 90f, 0f);
            var steel = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.45f, 0.48f, 0.44f), 0.4f, 0.6f, 2f);

            var fuse = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Destroy(fuse.GetComponent<Collider>());
            fuse.transform.SetParent(plane.transform, false);
            fuse.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            fuse.transform.localScale = new Vector3(3.4f, 14f, 3.4f);
            fuse.GetComponent<Renderer>().sharedMaterial = steel;

            var wing = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(wing.GetComponent<Collider>());
            wing.transform.SetParent(plane.transform, false);
            wing.transform.localPosition = new Vector3(0f, 0.8f, 1f);
            wing.transform.localScale = new Vector3(32f, 0.5f, 4.4f);
            wing.GetComponent<Renderer>().sharedMaterial = steel;

            var src = plane.AddComponent<AudioSource>();
            src.clip = RealisticAudioManager.Instance?.GetClip("plane_prop");
            src.loop = true; src.spatialBlend = 1f; src.maxDistance = 900f; src.volume = 0.7f;
            if (src.clip != null) src.Play();

            ActiveAirdropPlane = plane.transform;
            Hud?.ShowToast("АИРДРОП: Транспортный самолёт сбрасывает груз! Смотрите метку на карте [M]!");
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
                float groundY = WorldConfigAndMonuments.GetTerrainHeight(ActiveAirdropCrate.position.x, ActiveAirdropCrate.position.z) + 0.55f;
                if (ActiveAirdropCrate.position.y > groundY)
                    ActiveAirdropCrate.position += Vector3.down * (11f * dt);
            }
        }

        // ==================== WORLD SPAWNERS ====================

        private void BuildOutpostInteractiveStations()
        {
            var root = new GameObject("Outpost_Interactive_Stations").transform;
            root.SetParent(transform, false);
            Vector3 c = WorldConfigAndMonuments.OutpostCenter;
            float y = WorldConfigAndMonuments.GetTerrainHeight(c.x, c.z) + 0.3f;

            // 1. Outpost Scrap Vending Machines
            SpawnStationBox(root, new Vector3(c.x - 10f, y + 1.2f, c.z + 4f), new Vector3(1.5f, 2.4f, 1.1f), new Color(0.18f, 0.52f, 0.30f), "Outpost_Vending_Tools").AddComponent<OutpostVendingMachine>();
            var v2 = SpawnStationBox(root, new Vector3(c.x - 7.5f, y + 1.2f, c.z + 4f), new Vector3(1.5f, 2.4f, 1.1f), new Color(0.18f, 0.42f, 0.62f), "Outpost_Vending_Gear").AddComponent<OutpostVendingMachine>();
            v2.ShopTitle = "Магазин снаряжения и карт";

            // 2. Public Recycler, Repair Bench, Workbenches & Furnace
            SpawnStationBox(root, new Vector3(c.x + 8f, y + 1.0f, c.z + 4f), new Vector3(2.2f, 1.9f, 1.6f), new Color(0.68f, 0.48f, 0.14f), "Outpost_Recycler").AddComponent<RecyclerStation>();
            SpawnStationBox(root, new Vector3(c.x + 12f, y + 0.65f, c.z + 4f), new Vector3(1.9f, 1.2f, 1.0f), new Color(0.54f, 0.24f, 0.18f), "Outpost_RepairBench").AddComponent<RepairBenchStation>();
            var wb = SpawnStationBox(root, new Vector3(c.x + 12f, y + 0.7f, c.z - 2f), new Vector3(2.0f, 1.3f, 1.1f), new Color(0.32f, 0.36f, 0.44f), "Outpost_Workbench").AddComponent<WorkbenchStation>();
            wb.Tier = 2;
            var fur = SpawnStationBox(root, new Vector3(c.x + 6f, y + 0.9f, c.z - 6f), new Vector3(1.4f, 1.8f, 1.4f), new Color(0.45f, 0.34f, 0.28f), "Outpost_Furnace").AddComponent<FurnaceAndCampfire>();
            fur.IsFurnace = true;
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

                SpawnStationBox(root, new Vector3(m.X - 15f, y + 0.95f, m.Z - 10f), new Vector3(2.2f, 1.8f, 1.5f), new Color(0.68f, 0.48f, 0.14f), $"Recycler_{m.Id}").AddComponent<RecyclerStation>();

                // Keycard Puzzle Door
                string reqCard = m.CardTag.Contains("RED") ? "card_red" : (m.CardTag.Contains("BLUE") ? "card_blue" : "card_green");
                var kDoorObj = SpawnStationBox(root, new Vector3(m.X + 9.2f, y + 1.5f, m.Z), new Vector3(0.3f, 2.9f, 1.8f),
                    reqCard == "card_red" ? new Color(0.75f, 0.16f, 0.14f) : (reqCard == "card_blue" ? new Color(0.14f, 0.38f, 0.78f) : new Color(0.16f, 0.65f, 0.28f)),
                    $"KeycardDoor_{m.Id}");
                var kd = kDoorObj.AddComponent<KeycardDoor>();
                kd.RequiredCardId = reqCard;
                kd.DoorLeaf = kDoorObj.transform;
            }

            // Spawn starter barrels & a roadside food crate right near spawn coast road so player can immediately test looting!
            float sy = WorldConfigAndMonuments.GetTerrainHeight(16f, 3152f);
            SpawnCrateObject(root, new Vector3(16f, sy + 0.42f, 3152f), "Придорожный ящик", LootTier.RoadsideFood, false);
            SpawnBarrel(root, new Vector3(19f, WorldConfigAndMonuments.GetTerrainHeight(19f, 3150f) + 0.65f, 3150f), true);
            SpawnBarrel(root, new Vector3(20.6f, WorldConfigAndMonuments.GetTerrainHeight(20.6f, 3151f) + 0.65f, 3151f), false);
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
            var ship = new GameObject("CargoShip_COBALT07");
            var hullMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.24f, 0.26f, 0.30f), 0.35f, 0.55f, 4f);
            var redMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.70f, 0.20f, 0.15f), 0.35f, 0.50f, 2f);
            var blueMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.18f, 0.40f, 0.66f), 0.35f, 0.50f, 2f);

            var hull = GameObject.CreatePrimitive(PrimitiveType.Cube);
            hull.transform.SetParent(ship.transform, false);
            hull.transform.localPosition = new Vector3(0f, 3.0f, 0f);
            hull.transform.localScale = new Vector3(17f, 6.2f, 78f);
            hull.GetComponent<Renderer>().sharedMaterial = hullMat;

            var bridge = GameObject.CreatePrimitive(PrimitiveType.Cube);
            bridge.transform.SetParent(ship.transform, false);
            bridge.transform.localPosition = new Vector3(0f, 10.5f, -26f);
            bridge.transform.localScale = new Vector3(14f, 9f, 12f);
            bridge.GetComponent<Renderer>().sharedMaterial = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", Color.white, 0.2f, 0f, 2f);

            // Solid Corrugated Containers (with solid BoxColliders -> zero clipping!)
            for (int ci = 0; ci < 6; ci++)
            {
                var cObj = GameObject.CreatePrimitive(PrimitiveType.Cube);
                cObj.transform.SetParent(ship.transform, false);
                cObj.transform.localPosition = new Vector3((ci % 2 == 0 ? -4.2f : 4.2f), 7.6f, -6f + (ci / 2) * 14f);
                cObj.transform.localScale = new Vector3(3.4f, 3.0f, 9.2f);
                cObj.GetComponent<Renderer>().sharedMaterial = ci % 2 == 0 ? redMat : blueMat;
            }

            // 4x 3:00 Hackable Locked Cargo Crates!
            for (int k = 0; k < 4; k++)
            {
                SpawnCrateObject(ship.transform, new Vector3((k % 2 == 0 ? -3f : 3f), 6.6f, -12f + k * 12f), $"Закрытый ящик Карго #{k + 1}", LootTier.LockedCargo, true, true);
            }

            // Lowered Walkable Harbor Gangways (active while docked at Harbor Pier!)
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

            UltraPBRTexturesAndMeshes.ForceAllShadows(ship);
            ship.SetActive(false);
            EventsManager.CargoShipTransform = ship.transform;
            EventsManager.CargoGangwaysRoot = gangways;
        }

        private void BuildPatrolHeliRig()
        {
            if (EventsManager == null) return;
            var heli = new GameObject("PatrolHelicopter");
            var mat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.24f, 0.28f, 0.22f), 0.42f, 0.68f, 2f);

            var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
            body.transform.SetParent(heli.transform, false);
            body.transform.localScale = new Vector3(3.0f, 2.4f, 9.5f);
            body.GetComponent<Renderer>().sharedMaterial = mat;

            var rotor = GameObject.CreatePrimitive(PrimitiveType.Cube);
            rotor.transform.SetParent(heli.transform, false);
            rotor.transform.localPosition = new Vector3(0f, 1.8f, 0f);
            rotor.transform.localScale = new Vector3(14f, 0.14f, 0.7f);
            rotor.GetComponent<Renderer>().sharedMaterial = mat;

            var src = heli.AddComponent<AudioSource>();
            src.clip = RealisticAudioManager.Instance?.GetClip("heli_rotor");
            src.loop = true; src.spatialBlend = 1f; src.maxDistance = 420f; src.volume = 0.85f;
            if (src.clip != null) src.Play();

            UltraPBRTexturesAndMeshes.ForceAllShadows(heli);
            heli.SetActive(false);
            EventsManager.PatrolHeliTransform = heli.transform;
        }

        private void SpawnDrivableCarsAndCoastalBoats()
        {
            var root = new GameObject("Working_Vehicles_And_Boats").transform;
            root.SetParent(transform, false);

            Mesh carMesh = UltraPBRTexturesAndMeshes.GetSculptedCarChassisMesh();
            Material carMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("rust_car", new Color(0.32f, 0.56f, 0.72f), 0.45f, 0.45f, 1.5f);
            Material boatMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.84f, 0.34f, 0.14f), 0.45f, 0.35f, 2f);

            // 10 Drivable Modular Cars along Ring Road + 1 right near spawn road!
            Vector2[] carCoords = {
                new Vector2(26f, 3142f), new Vector2(0f, 2450f), new Vector2(2450f, 0f),
                new Vector2(-2450f, 0f), new Vector2(0f, -2450f), new Vector2(1700f, 1700f),
                new Vector2(-1700f, 1700f), new Vector2(1700f, -1700f), new Vector2(-1700f, -1700f)
            };
            for (int i = 0; i < carCoords.Length; i++)
            {
                float x = carCoords[i].x, z = carCoords[i].y;
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                var go = new GameObject($"DrivableCar_{i}");
                go.transform.SetParent(root, false);
                go.transform.position = new Vector3(x, y, z);
                go.AddComponent<MeshFilter>().sharedMesh = carMesh;
                go.AddComponent<MeshRenderer>().sharedMaterial = carMat;
                var bc = go.AddComponent<BoxCollider>();
                bc.center = new Vector3(0f, 0.85f, 0f); bc.size = new Vector3(1.9f, 1.3f, 4.5f);
                var mc = go.AddComponent<RustModularCar>();
                if (i == 0) { mc.EnginePartTiers = new[] { 1, 1, 1, 1, 1 }; mc.FuelLowGrade = 40f; } // Ready to test-drive right near spawn!
                else { mc.EnginePartTiers = new[] { 1, 0, 1, 0, 0 }; mc.FuelLowGrade = 10f; }
                UltraPBRTexturesAndMeshes.ForceAllShadows(go);
                ProceduralIslandGenerator.AttachToSector(go, go.transform.position);
            }

            // 8 Coastal RHIB Motorboats along the beaches (including 1 right on the shore near spawn to sail to Oil Rig!)
            Vector2[] boatCoords = {
                new Vector2(-42f, 3265f), new Vector2(120f, 3360f), new Vector2(3690f, 80f),
                new Vector2(3680f, -90f), new Vector2(-3340f, 120f), new Vector2(0f, -3560f)
            };
            for (int i = 0; i < boatCoords.Length; i++)
            {
                var boat = GameObject.CreatePrimitive(PrimitiveType.Cube);
                boat.name = $"CoastalBoat_{i}";
                boat.transform.SetParent(root, false);
                boat.transform.position = new Vector3(boatCoords[i].x, WorldConfigAndMonuments.WaterY + 0.15f, boatCoords[i].y);
                boat.transform.localScale = new Vector3(2.4f, 0.9f, 5.6f);
                boat.GetComponent<Renderer>().sharedMaterial = boatMat;
                var rb = boat.AddComponent<RhibMotorboat>();
                rb.FuelLowGrade = i == 0 ? 50f : 20f;
                UltraPBRTexturesAndMeshes.ForceAllShadows(boat);
                ProceduralIslandGenerator.AttachToSector(boat, boat.transform.position);
            }
        }

        private void SpawnWildlifeAndWildCrops()
        {
            var root = new GameObject("Wildlife_And_WildCrops").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(77441);

            Material bearMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.32f, 0.20f, 0.12f), 0.1f, 0f, 1f);
            Material boarMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.42f, 0.34f, 0.28f), 0.12f, 0f, 1f);
            Material cornMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("grass", new Color(0.88f, 0.92f, 0.25f), 0.1f, 0f, 1f);
            Material pumpMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("rust_car", new Color(0.95f, 0.48f, 0.12f), 0.2f, 0f, 1f);

            // 45 Boars & Bears across the island forests
            for (int i = 0; i < 45; i++)
            {
                float x = i < 4 ? Random.Range(-110f, 110f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float z = i < 4 ? 3060f + Random.Range(-90f, 40f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 3.0f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                bool isBear = i % 3 == 0;
                var animal = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                animal.name = isBear ? $"Bear_{i}" : $"Boar_{i}";
                animal.transform.SetParent(root, false);
                animal.transform.position = new Vector3(x, y + (isBear ? 1.0f : 0.65f), z);
                animal.transform.localScale = isBear ? new Vector3(1.25f, 1.0f, 1.95f) : new Vector3(0.75f, 0.65f, 1.25f);
                animal.GetComponent<Renderer>().sharedMaterial = isBear ? bearMat : boarMat;
                var wai = animal.AddComponent<WildlifeAI>();
                wai.Species = isBear ? AnimalSpecies.Bear : AnimalSpecies.Boar;
                UltraPBRTexturesAndMeshes.ForceAllShadows(animal);
                ProceduralIslandGenerator.AttachToSector(animal, animal.transform.position);
            }

            // 120 Wild Forest Crops (Corn, Millet, Pumpkin) including right near spawn meadow!
            for (int i = 0; i < 120; i++)
            {
                float x = i < 18 ? Random.Range(-55f, 65f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float z = i < 18 ? 3130f + Random.Range(-45f, 35f) : (float)(rng.NextDouble() * 5800.0 - 2900.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.2f) continue;

                int kind = i % 3;
                var cObj = GameObject.CreatePrimitive(kind == 2 ? PrimitiveType.Sphere : PrimitiveType.Cylinder);
                cObj.transform.SetParent(root, false);
                cObj.transform.position = new Vector3(x, y + (kind == 2 ? 0.25f : 0.65f), z);
                cObj.transform.localScale = kind == 2 ? new Vector3(0.62f, 0.45f, 0.62f) : new Vector3(0.28f, 0.72f, 0.28f);
                cObj.GetComponent<Renderer>().sharedMaterial = kind == 2 ? pumpMat : cornMat;
                var wc = cObj.AddComponent<WildCropNode>();
                wc.CropId = kind == 0 ? "corn" : (kind == 1 ? "millet" : "pumpkin");
                wc.SeedId = "seed_" + wc.CropId;
                wc.Label  = kind == 0 ? "Дикая кукуруза" : (kind == 1 ? "Дикое пшено" : "Дикая тыква");
                UltraPBRTexturesAndMeshes.ForceAllShadows(cObj);
                ProceduralIslandGenerator.AttachToSector(cObj, cObj.transform.position);
            }
        }

        private void SpawnRoadsidePatrolScientists()
        {
            var sciPrefab = Resources.Load<GameObject>("Models/rust_scientist");
            if (sciPrefab == null) return;
            var root = new GameObject("Roadside_Patrol_Scientists").transform;
            root.SetParent(transform, false);

            for (int i = 0; i < 24; i++)
            {
                float ang = (i / 24f) * Mathf.PI * 2f + 0.14f;
                float x = Mathf.Cos(ang) * (WorldConfigAndMonuments.RingRoadRadius + 7f);
                float z = Mathf.Sin(ang) * (WorldConfigAndMonuments.RingRoadRadius + 7f);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                var bot = Instantiate(sciPrefab, new Vector3(x, y, z), Quaternion.identity, root);
                bot.name = $"RoadScientist_{i}";
                bot.AddComponent<CapsuleCollider>().center = new Vector3(0f, 0.9f, 0f);
                var ai = bot.AddComponent<ScientistAI>();
                ai.Tier = ScientistTier.RoadsidePatrol;
                ai.MonumentName = "Дорога";
                UltraPBRTexturesAndMeshes.ForceAllShadows(bot);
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
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = label;
            go.transform.SetParent(parent, false);
            if (localSpace) go.transform.localPosition = pos;
            else go.transform.position = pos;
            go.transform.localScale = new Vector3(1.1f, 0.85f, 0.85f);
            var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
            m.color = tier == LootTier.LockedOilRig || tier == LootTier.LockedCargo || tier == LootTier.Airdrop
                ? new Color(0.24f, 0.36f, 0.22f)
                : (tier == LootTier.MilitaryRT ? new Color(0.28f, 0.34f, 0.26f) : new Color(0.56f, 0.42f, 0.24f));
            go.GetComponent<Renderer>().sharedMaterial = m;
            var lc = go.AddComponent<LootContainer>();
            lc.DisplayName = label;
            lc.Tier = tier;
            lc.IsHackableLocked = hackable;
            UltraPBRTexturesAndMeshes.ForceAllShadows(go);
            if (!localSpace && tier != LootTier.Airdrop)
                ProceduralIslandGenerator.AttachToSector(go, pos);
            return go;
        }

        private void SpawnBarrel(Transform parent, Vector3 pos, bool isFuelRed)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            go.name = isFuelRed ? "FuelBarrel_Red" : "ScrapBarrel_Blue";
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            go.transform.localScale = new Vector3(0.72f, 0.62f, 0.72f);
            var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
            m.color = isFuelRed ? new Color(0.76f, 0.18f, 0.14f) : new Color(0.18f, 0.40f, 0.68f);
            go.GetComponent<Renderer>().sharedMaterial = m;
            var lc = go.AddComponent<LootContainer>();
            lc.DisplayName = isFuelRed ? "Красная бочка (ТНК)" : "Синяя бочка (Скрап)";
            lc.Tier = isFuelRed ? LootTier.BarrelFuel : LootTier.BarrelScrap;
            UltraPBRTexturesAndMeshes.ForceAllShadows(go);
            ProceduralIslandGenerator.AttachToSector(go, pos);
        }
    }
}
