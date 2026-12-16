using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.AI
{
    public enum CargoState { Inactive, Orbit, ApproachingHarbor, DockedAtHarbor, DepartingHarbor }

    /// <summary>
    /// Orchestrates all Rust World Events:
    /// 1. 78m Cargo Ship with Timed Marine Harbor Docking (3:00 with Walkable Gangways) + 4x 3:00 Hackable Crates.
    /// 2. Hostile Patrol Helicopter (attacks everywhere EXCEPT Outpost Safe Zone; high HP; harvestable HQM crash wreck).
    /// 3. C-130 Airdrop Event (drops Military Armor & Military Weapons).
    /// </summary>
    public class WorldEventsManager : MonoBehaviour
    {
        [Header("Cargo Ship Event")]
        public Transform CargoShipTransform;
        public GameObject CargoGangwaysRoot;
        public CargoState CargoStatus = CargoState.Inactive;
        public float CargoOrbitRadius = 4550f;
        public float CargoDockDuration = 180f; // 3:00 docked at Harbor Pier

        [Header("Patrol Helicopter Event")]
        public Transform PatrolHeliTransform;
        public float PatrolHeliHp = 1800f;
        public bool PatrolHeliActive = false;

        private float _cargoAngle = -0.32f;
        private float _cargoDockTimer;
        private float _cargoDockDelay = 55f;
        private float _heliAngle;
        private float _heliShootCd;

        public void SpawnCargoShip(bool dockImmediately = false)
        {
            if (CargoShipTransform == null) return;
            CargoShipTransform.gameObject.SetActive(true);
            if (dockImmediately)
            {
                CargoStatus = CargoState.DockedAtHarbor;
                CargoShipTransform.position = WorldConfigAndMonuments.HarborDockPos;
                CargoShipTransform.rotation = Quaternion.identity;
                _cargoDockTimer = CargoDockDuration;
                if (CargoGangwaysRoot != null) CargoGangwaysRoot.SetActive(true);
            }
            else
            {
                CargoStatus = CargoState.Orbit;
                _cargoAngle = -0.32f;
                _cargoDockDelay = 55f;
                if (CargoGangwaysRoot != null) CargoGangwaysRoot.SetActive(false);
            }
        }

        private void Update()
        {
            TickCargoShip(Time.deltaTime);
            TickPatrolHeli(Time.deltaTime);
        }

        private void TickCargoShip(float dt)
        {
            if (CargoStatus == CargoState.Inactive || CargoShipTransform == null) return;

            if (CargoStatus == CargoState.Orbit)
            {
                _cargoAngle += (11.5f / CargoOrbitRadius) * dt;
                Vector3 pos = new Vector3(Mathf.Cos(_cargoAngle) * CargoOrbitRadius, WorldConfigAndMonuments.WaterY, Mathf.Sin(_cargoAngle) * CargoOrbitRadius);
                CargoShipTransform.position = pos;
                CargoShipTransform.rotation = Quaternion.LookRotation(new Vector3(-Mathf.Sin(_cargoAngle), 0f, Mathf.Cos(_cargoAngle)));
                _cargoDockDelay -= dt;
                if (_cargoDockDelay <= 0f && Vector3.Distance(pos, WorldConfigAndMonuments.HarborDockPos) < 1350f)
                    CargoStatus = CargoState.ApproachingHarbor;
            }
            else if (CargoStatus == CargoState.ApproachingHarbor)
            {
                Vector3 toDock = WorldConfigAndMonuments.HarborDockPos - CargoShipTransform.position;
                toDock.y = 0f;
                if (toDock.magnitude < 2.2f)
                {
                    CargoShipTransform.position = WorldConfigAndMonuments.HarborDockPos;
                    CargoShipTransform.rotation = Quaternion.identity;
                    CargoStatus = CargoState.DockedAtHarbor;
                    _cargoDockTimer = CargoDockDuration;
                    if (CargoGangwaysRoot != null) CargoGangwaysRoot.SetActive(true);
                }
                else
                {
                    float spd = Mathf.Clamp(toDock.magnitude * 0.25f, 4.5f, 13.5f);
                    CargoShipTransform.position += toDock.normalized * (spd * dt);
                    Quaternion want = toDock.magnitude < 35f ? Quaternion.identity : Quaternion.LookRotation(toDock.normalized);
                    CargoShipTransform.rotation = Quaternion.Slerp(CargoShipTransform.rotation, want, dt * 1.4f);
                }
            }
            else if (CargoStatus == CargoState.DockedAtHarbor)
            {
                _cargoDockTimer -= dt;
                if (_cargoDockTimer <= 0f)
                {
                    CargoStatus = CargoState.DepartingHarbor;
                    if (CargoGangwaysRoot != null) CargoGangwaysRoot.SetActive(false);
                }
            }
            else if (CargoStatus == CargoState.DepartingHarbor)
            {
                Vector3 seaExit = new Vector3(4550f, WorldConfigAndMonuments.WaterY, 380f);
                Vector3 toSea = seaExit - CargoShipTransform.position;
                toSea.y = 0f;
                if (toSea.magnitude < 28f)
                {
                    _cargoAngle = Mathf.Atan2(CargoShipTransform.position.z, CargoShipTransform.position.x);
                    CargoStatus = CargoState.Orbit;
                    _cargoDockDelay = 260f;
                }
                else
                {
                    CargoShipTransform.position += toSea.normalized * (12f * dt);
                    CargoShipTransform.rotation = Quaternion.Slerp(CargoShipTransform.rotation, Quaternion.LookRotation(toSea.normalized), dt * 1.2f);
                }
            }
        }

        private void TickPatrolHeli(float dt)
        {
            if (!PatrolHeliActive || PatrolHeliTransform == null) return;
            // Slow, ominous heavy gunship patrol (4x slower & closer over the island so players can track & shoot it down!)
            _heliAngle += dt * 0.020f;
            PatrolHeliTransform.position = new Vector3(Mathf.Cos(_heliAngle) * 1180f, 76f, Mathf.Sin(_heliAngle) * 1180f);
            PatrolHeliTransform.rotation = Quaternion.LookRotation(new Vector3(-Mathf.Sin(_heliAngle), 0f, Mathf.Cos(_heliAngle))) * Quaternion.Euler(6f, 0f, -10f);

            var player = FindFirstObjectByType<PlayerVitals>();
            if (player == null || player.Health <= 0f) return;
            // Hostile EVERYWHERE on the island EXCEPT Outpost Safe Zone!
            if (WorldConfigAndMonuments.IsInSafeZone(player.transform.position)) return;

            float d = Vector3.Distance(PatrolHeliTransform.position, player.transform.position);
            if (d < 135f && !Physics.Linecast(PatrolHeliTransform.position, player.transform.position + Vector3.up * 1.4f))
            {
                _heliShootCd -= dt;
                if (_heliShootCd <= 0f)
                {
                    _heliShootCd = 0.22f;
                    RealisticAudioManager.Instance?.PlayGunshot("m249", PatrolHeliTransform.position, false);
                    player.TakeDamage(14f, "Патрульный вертолёт", true);
                }
            }
        }
    }
}
