using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Systems
{
    public enum ElectricDeviceType { Windmill, SolarPanel, Battery, Splitter, Switch, CeilingLight, AutoTurret }

    public class ElectricNode : MonoBehaviour
    {
        public ElectricDeviceType DeviceType;
        public float PowerIn;
        public float PowerOut;
        public float BatteryCharge = 400f;
        public float MaxBatteryCharge = 4000f;
        public bool SwitchOn = true;
        public List<ElectricNode> ConnectedOutputs = new List<ElectricNode>();
        public List<ulong> AuthorizedTeamIds = new List<ulong>();
        public Light LampLight;
        public Light StatusLight;
        public Transform TurretHead;
        public string LoadedWeaponId = "ak47";
        public bool IsOutpostPeacekeeper = false;

        private float _turretFireCd;
        private float _idleScanPhase;

        public void TickPower(float dt, bool isDaytime)
        {
            if (DeviceType == ElectricDeviceType.Windmill)
            {
                PowerOut = Mathf.Clamp(55f + transform.position.y * 2.2f, 55f, 115f);
            }
            else if (DeviceType == ElectricDeviceType.SolarPanel)
            {
                PowerOut = isDaytime ? 20f : 0f;
            }
            else if (DeviceType == ElectricDeviceType.Battery)
            {
                if (PowerIn > 0f) BatteryCharge = Mathf.Min(MaxBatteryCharge, BatteryCharge + PowerIn * 0.80f * dt);
                PowerOut = BatteryCharge > 1f ? Mathf.Min(100f, BatteryCharge * 10f) : 0f;
                if (ConnectedOutputs.Count > 0 && PowerOut > 0f) BatteryCharge = Mathf.Max(0f, BatteryCharge - 6f * dt);
            }
            else if (DeviceType == ElectricDeviceType.Switch)
            {
                PowerOut = SwitchOn ? PowerIn : 0f;
            }
            else if (DeviceType == ElectricDeviceType.Splitter)
            {
                PowerOut = PowerIn;
            }
            else if (DeviceType == ElectricDeviceType.CeilingLight)
            {
                bool lit = PowerIn >= 2f;
                if (LampLight != null) LampLight.enabled = lit;
                PowerOut = Mathf.Max(0f, PowerIn - 2f);
            }
            else if (DeviceType == ElectricDeviceType.AutoTurret)
            {
                TickAutoTurret(dt, IsOutpostPeacekeeper || PowerIn >= 10f);
            }

            if (ConnectedOutputs.Count > 0 && PowerOut > 0f)
            {
                float share = DeviceType == ElectricDeviceType.Splitter ? PowerOut / ConnectedOutputs.Count : PowerOut;
                foreach (var dst in ConnectedOutputs) if (dst != null) dst.PowerIn += share;
            }
        }

        private void TickAutoTurret(float dt, bool powered)
        {
            if (!powered || TurretHead == null) return;
            _turretFireCd -= dt;

            if (IsOutpostPeacekeeper)
            {
                bool playerHostile = WorldGameplayDirector.Instance != null && WorldGameplayDirector.Instance.OutpostHostileTimer > 0f;
                if (StatusLight != null)
                    StatusLight.color = playerHostile ? new Color(1f, 0.14f, 0.10f) : new Color(0.18f, 0.96f, 0.36f);

                // 1. Target hostile player if they attacked Outpost guards or fired in Safe Zone!
                if (playerHostile)
                {
                    var player = FindFirstObjectByType<Player.PlayerVitals>();
                    if (player != null && player.Health > 0f)
                    {
                        float d = Vector3.Distance(TurretHead.position, player.transform.position);
                        Vector3 aimPt = player.transform.position + Vector3.up * 1.25f;
                        if (d < 54f && !Physics.Linecast(TurretHead.position, aimPt, ~LayerMask.GetMask("Ignore Raycast")))
                        {
                            TurretHead.LookAt(aimPt);
                            if (_turretFireCd <= 0f)
                            {
                                _turretFireCd = 0.14f;
                                RealisticAudioManager.Instance?.PlayGunshot(LoadedWeaponId, TurretHead.position, false);
                                player.TakeDamage(15f, "Мирная турель Аванпоста", true);
                            }
                            return;
                        }
                    }
                }

                // 2. Always defend Outpost perimeter from wandering bears & boars
                var wilds = FindObjectsByType<AI.WildlifeAI>(FindObjectsSortMode.None);
                AI.WildlifeAI bestW = null;
                float bestWd = 44f;
                foreach (var w in wilds)
                {
                    if (w.IsCorpse) continue;
                    float d = Vector3.Distance(TurretHead.position, w.transform.position);
                    if (d < bestWd) { bestWd = d; bestW = w; }
                }
                if (bestW != null)
                {
                    TurretHead.LookAt(bestW.transform.position + Vector3.up * 0.7f);
                    if (_turretFireCd <= 0f)
                    {
                        _turretFireCd = 0.22f;
                        RealisticAudioManager.Instance?.PlayGunshot(LoadedWeaponId, TurretHead.position, false);
                        bestW.TakeDamage(38f);
                    }
                    return;
                }

                // 3. Smooth peaceful radar sweep when idle
                _idleScanPhase += dt * 0.85f;
                TurretHead.localRotation = Quaternion.Euler(4f, Mathf.Sin(_idleScanPhase) * 58f, 0f);
                return;
            }

            var scis = FindObjectsByType<AI.ScientistAI>(FindObjectsSortMode.None);
            Transform best = null;
            float bestD = 34f;
            foreach (var s in scis)
            {
                if (!s.IsAlive || s.IsPeacefulGuard) continue;
                float d = Vector3.Distance(transform.position, s.transform.position);
                if (d < bestD && !Physics.Linecast(TurretHead.position, s.transform.position + Vector3.up * 1.2f))
                {
                    bestD = d; best = s.transform;
                }
            }
            if (best != null)
            {
                TurretHead.LookAt(best.position + Vector3.up * 1.1f);
                if (_turretFireCd <= 0f)
                {
                    var w = RustItemDatabase.Get(LoadedWeaponId);
                    _turretFireCd = w != null ? Mathf.Max(0.11f, w.FireRate) : 0.16f;
                    RealisticAudioManager.Instance?.PlayGunshot(LoadedWeaponId, TurretHead.position, false);
                    best.GetComponent<AI.ScientistAI>()?.TakeDamage(w != null ? w.Damage : 30f, false);
                }
            }
        }
    }

    public class ElectricityAndTurretSystem : MonoBehaviour
    {
        public static ElectricityAndTurretSystem Instance { get; private set; }
        public DayNightAtmosphereURP Atmosphere;
        private readonly List<ElectricNode> _nodes = new List<ElectricNode>();

        private void Awake() => Instance = this;

        public void Register(ElectricNode n) { if (n != null && !_nodes.Contains(n)) _nodes.Add(n); }

        public void ConnectWire(ElectricNode from, ElectricNode to)
        {
            if (from == null || to == null || from == to) return;
            if (!from.ConnectedOutputs.Contains(to)) from.ConnectedOutputs.Add(to);
            var lrObj = new GameObject($"Wire_{from.name}_{to.name}");
            var lr = lrObj.AddComponent<LineRenderer>();
            lr.positionCount = 2;
            lr.startWidth = 0.035f; lr.endWidth = 0.035f;
            var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            mat.color = new Color(0.95f, 0.72f, 0.12f);
            lr.sharedMaterial = mat;
            lr.SetPosition(0, from.transform.position + Vector3.up * 1.1f);
            lr.SetPosition(1, to.transform.position + Vector3.up * 1.1f);
            RealisticAudioManager.Instance?.Play2D("c4_beep", 0.55f, 1.1f, 1.25f);
        }

        private void Update()
        {
            bool day = Atmosphere == null || Atmosphere.IsDaytime;
            foreach (var n in _nodes) if (n != null) n.PowerIn = 0f;
            foreach (var n in _nodes) if (n != null) n.TickPower(Time.deltaTime, day);
        }
    }
}
