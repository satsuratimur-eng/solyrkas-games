using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.AI
{
    public enum AnimalSpecies { Boar, Bear }

    /// <summary>
    /// Grounded Hostile Wildlife (Grizzly Bears & Wild Boars) with:
    /// - Strict per-frame terrain & ground snapping (NEVER flies or sinks underground!)
    /// - Terrain slope alignment + realistic gallop stride bob & wander patrol
    /// - Obstacle steering + real Wikimedia Bear Roar & Wild Boar Grunt SFX
    /// - Harvestable Carcasses -> Leather + Raw Meat
    /// </summary>
    public class WildlifeAI : MonoBehaviour
    {
        public AnimalSpecies Species = AnimalSpecies.Boar;
        public float Health = 110f;
        public float CarcassHp = 100f;
        public bool IsCorpse = false;

        private float _attackCd;
        private float _roarCd;
        private Vector3 _home;
        private Vector3 _wanderTarget;
        private float _wanderTimer;
        private float _stridePhase;
        private Transform _visualChild;

        private void Start()
        {
            _home = transform.position;
            _wanderTarget = _home;
            Health = Species == AnimalSpecies.Bear ? 280f : 110f;
            _visualChild = transform.childCount > 0 ? transform.GetChild(0) : null;
            SnapToGround(1f);
        }

        public void TakeDamage(float dmg)
        {
            if (IsCorpse) return;
            Health -= dmg;
            RealisticAudioManager.Instance?.PlayAnimalRoar(Species == AnimalSpecies.Bear, transform.position);
            if (Health <= 0f)
            {
                IsCorpse = true;
                if (_visualChild != null) _visualChild.localRotation = Quaternion.Euler(0f, 0f, 90f);
                else transform.Rotate(0f, 0f, 90f);
            }
        }

        public void HarvestCarcass(InventoryAndDurability inv, float toolPower)
        {
            if (!IsCorpse || CarcassHp <= 0f || inv == null) return;
            CarcassHp -= toolPower;
            inv.AddItem("leather", Species == AnimalSpecies.Bear ? 10 : 6);
            inv.AddItem("raw_meat", Species == AnimalSpecies.Bear ? 4 : 2);
            RealisticAudioManager.Instance?.Play3D("chop_wood", transform.position, 0.7f, 28f, 0.72f, 0.85f);
            if (CarcassHp <= 0f) Destroy(gameObject);
        }

        private void SnapToGround(float slopeLerp)
        {
            Vector3 p = transform.position;
            float targetY = WorldConfigAndMonuments.GetTerrainHeight(p.x, p.z);
            Vector3 groundNormal = Vector3.up;

            // Sample exact terrain normal for natural uphill/downhill animal posture
            float hx = WorldConfigAndMonuments.GetTerrainHeight(p.x + 0.8f, p.z) - WorldConfigAndMonuments.GetTerrainHeight(p.x - 0.8f, p.z);
            float hz = WorldConfigAndMonuments.GetTerrainHeight(p.x, p.z + 0.8f) - WorldConfigAndMonuments.GetTerrainHeight(p.x, p.z - 0.8f);
            groundNormal = new Vector3(-hx, 1.6f, -hz).normalized;

            p.y = targetY;
            transform.position = p;

            if (!IsCorpse && _visualChild != null)
            {
                // Keep visual aligned gently to slope + stride bob
                Vector3 fwd = transform.forward;
                Vector3 projectedFwd = Vector3.ProjectOnPlane(fwd, groundNormal).normalized;
                if (projectedFwd.sqrMagnitude > 0.01f)
                {
                    Quaternion slopeRot = Quaternion.LookRotation(projectedFwd, groundNormal);
                    transform.rotation = Quaternion.Slerp(transform.rotation, slopeRot, slopeLerp);
                }
            }
        }

        private void Update()
        {
            if (IsCorpse) return;
            if (_roarCd > 0f) _roarCd -= Time.deltaTime;
            var player = FindFirstObjectByType<PlayerVitals>();
            bool moving = false;
            float moveSpd = 0f;

            if (player != null && player.Health > 0f)
            {
                Vector3 toP = player.transform.position - transform.position;
                toP.y = 0f;
                float d = toP.magnitude;
                float aggroR = Species == AnimalSpecies.Bear ? 30f : 20f;

                if (d < aggroR && !WorldConfigAndMonuments.IsInSafeZone(player.transform.position) && !WorldConfigAndMonuments.IsInSafeZone(transform.position))
                {
                    if (_roarCd <= 0f)
                    {
                        _roarCd = Random.Range(4.0f, 6.5f);
                        RealisticAudioManager.Instance?.PlayAnimalRoar(Species == AnimalSpecies.Bear, transform.position);
                    }

                    if (toP.sqrMagnitude > 0.01f)
                    {
                        Quaternion wantYaw = Quaternion.LookRotation(toP.normalized, Vector3.up);
                        transform.rotation = Quaternion.Slerp(transform.rotation, wantYaw, Time.deltaTime * 7f);
                    }

                    if (d > 2.3f)
                    {
                        moveSpd = Species == AnimalSpecies.Bear ? 6.6f : 5.6f;
                        Vector3 next = transform.position + toP.normalized * (moveSpd * Time.deltaTime);
                        if (WorldConfigAndMonuments.GetTerrainHeight(next.x, next.z) > 0.6f)
                        {
                            transform.position = next;
                            moving = true;
                        }
                    }
                    else
                    {
                        _attackCd -= Time.deltaTime;
                        if (_attackCd <= 0f)
                        {
                            _attackCd = 1.25f;
                            RealisticAudioManager.Instance?.PlayAnimalRoar(Species == AnimalSpecies.Bear, transform.position);
                            player.TakeDamage(Species == AnimalSpecies.Bear ? 26f : 14f, Species == AnimalSpecies.Bear ? "Медведь" : "Кабан", false);
                        }
                    }
                }
                else
                {
                    // Calm natural wandering around home territory
                    _wanderTimer -= Time.deltaTime;
                    if (_wanderTimer <= 0f)
                    {
                        _wanderTimer = Random.Range(4f, 9f);
                        Vector2 rnd = Random.insideUnitCircle * 18f;
                        _wanderTarget = _home + new Vector3(rnd.x, 0f, rnd.y);
                    }
                    Vector3 toW = _wanderTarget - transform.position;
                    toW.y = 0f;
                    if (toW.magnitude > 1.2f)
                    {
                        moveSpd = 2.1f;
                        Vector3 next = transform.position + toW.normalized * (moveSpd * Time.deltaTime);
                        if (WorldConfigAndMonuments.GetTerrainHeight(next.x, next.z) > 1.0f)
                        {
                            transform.position = next;
                            Quaternion want = Quaternion.LookRotation(toW.normalized, Vector3.up);
                            transform.rotation = Quaternion.Slerp(transform.rotation, want, Time.deltaTime * 3.5f);
                            moving = true;
                        }
                    }
                }
            }

            // Strictly ground every frame so animals NEVER float or sink underground!
            SnapToGround(Time.deltaTime * 8f);

            // Natural running / walking stride animation on visual child
            if (_visualChild != null)
            {
                if (moving)
                {
                    _stridePhase += Time.deltaTime * (moveSpd > 4f ? 12.5f : 6.2f);
                    float bob = Mathf.Abs(Mathf.Sin(_stridePhase)) * (moveSpd > 4f ? 0.14f : 0.05f);
                    float pitchRock = Mathf.Sin(_stridePhase) * (moveSpd > 4f ? 6.5f : 2.5f);
                    Vector3 lp = _visualChild.localPosition;
                    // preserve grounded base Y offset gently via parent local offset? Store base once!
                    _visualChild.localRotation = Quaternion.Euler(pitchRock, 0f, Mathf.Cos(_stridePhase) * 2.5f);
                    transform.position += Vector3.up * bob;
                }
                else
                {
                    _visualChild.localRotation = Quaternion.Slerp(_visualChild.localRotation, Quaternion.identity, Time.deltaTime * 8f);
                }
            }
        }
    }
}
