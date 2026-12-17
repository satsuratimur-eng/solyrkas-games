using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.AI
{
    public enum ScientistTier { RegularRadtown, RoadsidePatrol, HeavyOilRig, HeavyCargo, PeacefulOutpostGuard }

    /// <summary>
    /// Realistic Grounded Scientist & Peaceful Outpost Guard AI:
    /// - Snaps smoothly to terrain & building decks every frame (NEVER floats or sinks!)
    /// - Natural human walking stride bob, torso sway & smooth turn slerp
    /// - Strict 3D Physics.Linecast Wall/Terrain LOS occlusion (never shoots through walls!)
    /// - PeacefulOutpostGuard patrols Outpost peacefully and protects the Safe Zone from wildlife!
    /// </summary>
    public class ScientistAI : MonoBehaviour
    {
        public ScientistTier Tier = ScientistTier.RegularRadtown;
        public string MonumentName = "Сфера";
        public Vector3 HomePosition;
        public float PatrolRadius = 14f;
        public float Health = 150f;
        public float MaxHealth = 150f;
        public bool IsAlive = true;

        private float _respawnTimer;
        private float _shootCd = 1.2f;
        private int _burstLeft;
        private float _patrolAngle;
        private float _walkPhase;
        private Transform _visualChild;
        private Vector3 _visualBaseLocalPos;

        public bool IsHeavy => Tier == ScientistTier.HeavyOilRig || Tier == ScientistTier.HeavyCargo;
        public bool IsPeacefulGuard => Tier == ScientistTier.PeacefulOutpostGuard;

        private void Start()
        {
            HomePosition = transform.position;
            MaxHealth = Tier == ScientistTier.HeavyOilRig ? 360f
                      : (Tier == ScientistTier.HeavyCargo ? 330f
                      : (IsPeacefulGuard ? 400f : 150f));
            Health = MaxHealth;
            if (transform.childCount > 0)
            {
                _visualChild = transform.GetChild(0);
                _visualBaseLocalPos = _visualChild.localPosition;
            }
            SnapGrounded();
        }

        public void TakeDamage(float rawDmg, bool isHeadshot)
        {
            if (!IsAlive) return;
            if (IsPeacefulGuard)
            {
                // Attacking a Peaceful Outpost Guard immediately turns the ENTIRE Outpost (guards + peacekeeper turrets) hostile!
                WorldGameplayDirector.Instance?.TriggerOutpostHostility(60f);
                Health -= rawDmg * (isHeadshot ? 0.85f : 0.60f);
                if (Health <= 0f)
                {
                    IsAlive = false;
                    _respawnTimer = 95f;
                    SetVisualsVisible(false);
                }
                return;
            }
            float dmg = (IsHeavy && !isHeadshot) ? rawDmg * 0.85f : rawDmg;
            Health -= dmg;
            if (Health <= 0f)
            {
                IsAlive = false;
                _respawnTimer = Tier == ScientistTier.HeavyOilRig ? 1500f
                              : (Tier == ScientistTier.HeavyCargo ? 1200f
                              : (Tier == ScientistTier.RoadsidePatrol ? 220f : 160f));
                SetVisualsVisible(false);
            }
        }

        private void SnapGrounded()
        {
            if (Tier == ScientistTier.HeavyCargo || Tier == ScientistTier.HeavyOilRig) return; // Stays on ship/rig steel deck
            Vector3 p = transform.position;
            float groundY = WorldConfigAndMonuments.GetTerrainHeight(p.x, p.z);
            // Check concrete monument pads/floors above terrain
            if (Physics.Raycast(new Vector3(p.x, p.y + 2.2f, p.z), Vector3.down, out RaycastHit hit, 5.5f))
            {
                if (hit.collider.transform.root != transform && hit.point.y >= groundY - 0.1f && hit.point.y <= groundY + 1.8f)
                    groundY = hit.point.y;
            }
            p.y = groundY;
            transform.position = p;
        }

        private void AnimateStride(bool moving, float speed)
        {
            if (_visualChild == null) return;
            if (moving)
            {
                _walkPhase += Time.deltaTime * (speed * 2.5f);
                float bob = Mathf.Abs(Mathf.Sin(_walkPhase)) * 0.065f;
                float sway = Mathf.Sin(_walkPhase) * 2.6f;
                _visualChild.localPosition = _visualBaseLocalPos + new Vector3(0f, bob, 0f);
                _visualChild.localRotation = Quaternion.Euler(2.5f, 0f, sway);
            }
            else
            {
                _visualChild.localPosition = Vector3.Lerp(_visualChild.localPosition, _visualBaseLocalPos, Time.deltaTime * 8f);
                _visualChild.localRotation = Quaternion.Slerp(_visualChild.localRotation, Quaternion.identity, Time.deltaTime * 8f);
            }
        }

        private void Update()
        {
            if (!IsAlive)
            {
                _respawnTimer -= Time.deltaTime;
                if (_respawnTimer <= 0f)
                {
                    IsAlive = true;
                    Health = MaxHealth;
                    transform.position = HomePosition;
                    SetVisualsVisible(true);
                }
                return;
            }

            if (IsPeacefulGuard)
            {
                UpdatePeacefulOutpostPatrol();
                return;
            }

            var player = FindFirstObjectByType<PlayerVitals>();
            if (player == null || player.Health <= 0f) { PatrolSmooth(); return; }

            float detectR = IsHeavy ? 48f : 38f;
            float dist = Vector3.Distance(transform.position, player.transform.position);
            bool inRange = dist < detectR && !WorldConfigAndMonuments.IsInSafeZone(player.transform.position);
            Vector3 eye = transform.position + Vector3.up * 1.52f;
            Vector3 targetEye = player.transform.position + Vector3.up * 1.35f;
            bool hasLos = inRange && !Physics.Linecast(eye, targetEye, ~LayerMask.GetMask("Ignore Raycast"));

            if (hasLos)
            {
                Vector3 lookDir = player.transform.position - transform.position;
                lookDir.y = 0f;
                if (lookDir.sqrMagnitude > 0.01f)
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(lookDir), Time.deltaTime * 9f);

                bool moved = false;
                float chaseSpd = IsHeavy ? 3.5f : 3.9f;
                if (dist > (IsHeavy ? 15f : 18f))
                {
                    Vector3 step = lookDir.normalized * (chaseSpd * Time.deltaTime);
                    if (!Physics.Raycast(transform.position + Vector3.up * 0.9f, lookDir.normalized, 1.4f))
                    {
                        transform.position += step;
                        SnapGrounded();
                        moved = true;
                    }
                }
                AnimateStride(moved, chaseSpd);

                _shootCd -= Time.deltaTime;
                if (_shootCd <= 0f)
                {
                    if (IsHeavy)
                    {
                        _shootCd = _burstLeft > 0 ? 0.14f : Random.Range(1.20f, 1.75f);
                        _burstLeft = _burstLeft > 0 ? _burstLeft - 1 : 4;
                    }
                    else
                    {
                        _shootCd = _burstLeft > 0 ? 0.17f : Random.Range(1.40f, 2.15f);
                        _burstLeft = _burstLeft > 0 ? _burstLeft - 1 : 2;
                    }
                    RealisticAudioManager.Instance?.PlayGunshot(IsHeavy ? "m249" : "mp5", transform.position + Vector3.up * 1.4f, false);
                    float hitProb = IsHeavy ? Mathf.Max(0.28f, 0.72f - dist * 0.011f) : Mathf.Max(0.22f, 0.62f - dist * 0.012f);
                    if (Random.value < hitProb)
                        player.TakeDamage(IsHeavy ? 17f : 11f, IsHeavy ? $"Тяжёлый Учёный ({MonumentName})" : $"Учёный ({MonumentName})", true);
                }
            }
            else
            {
                PatrolSmooth();
            }
        }

        private void PatrolSmooth()
        {
            _patrolAngle += Time.deltaTime * 0.22f;
            Vector3 target = HomePosition + new Vector3(Mathf.Cos(_patrolAngle) * PatrolRadius, 0f, Mathf.Sin(_patrolAngle) * PatrolRadius);
            Vector3 step = target - transform.position;
            step.y = 0f;
            if (step.magnitude > 0.6f)
            {
                Vector3 dir = step.normalized;
                if (!Physics.Raycast(transform.position + Vector3.up * 0.9f, dir, 1.4f))
                {
                    transform.position += dir * (2.0f * Time.deltaTime);
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), Time.deltaTime * 4.5f);
                    SnapGrounded();
                    AnimateStride(true, 2.0f);
                    return;
                }
            }
            AnimateStride(false, 0f);
        }

        private void UpdatePeacefulOutpostPatrol()
        {
            // 1. If the player provoked the Outpost (hit a guard or fired inside Safe Zone), retaliate aggressively!
            bool hostile = WorldGameplayDirector.Instance != null && WorldGameplayDirector.Instance.OutpostHostileTimer > 0f;
            if (hostile)
            {
                var player = FindFirstObjectByType<PlayerVitals>();
                if (player != null && player.Health > 0f)
                {
                    float dist = Vector3.Distance(transform.position, player.transform.position);
                    Vector3 eye = transform.position + Vector3.up * 1.52f;
                    Vector3 targetEye = player.transform.position + Vector3.up * 1.35f;
                    bool hasLos = dist < 58f && !Physics.Linecast(eye, targetEye, ~LayerMask.GetMask("Ignore Raycast"));

                    if (hasLos)
                    {
                        Vector3 lookDir = player.transform.position - transform.position;
                        lookDir.y = 0f;
                        if (lookDir.sqrMagnitude > 0.01f)
                            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(lookDir), Time.deltaTime * 10f);

                        bool moved = false;
                        if (dist > 14f)
                        {
                            Vector3 step = lookDir.normalized * (4.1f * Time.deltaTime);
                            if (!Physics.Raycast(transform.position + Vector3.up * 0.9f, lookDir.normalized, 1.4f))
                            {
                                transform.position += step;
                                SnapGrounded();
                                moved = true;
                            }
                        }
                        AnimateStride(moved, 4.1f);

                        _shootCd -= Time.deltaTime;
                        if (_shootCd <= 0f)
                        {
                            _shootCd = _burstLeft > 0 ? 0.14f : Random.Range(0.75f, 1.15f);
                            _burstLeft = _burstLeft > 0 ? _burstLeft - 1 : 3;
                            RealisticAudioManager.Instance?.PlayGunshot("m4", transform.position + Vector3.up * 1.4f, false);
                            float hitProb = Mathf.Max(0.35f, 0.80f - dist * 0.010f);
                            if (Random.value < hitProb)
                                player.TakeDamage(16f, "Охранник Аванпоста", true);
                        }
                        return;
                    }
                }
            }

            // 2. Otherwise calmly patrol the Outpost Safe Zone plaza and shoot any hostile wildlife near the wall!
            PatrolSmooth();
            _shootCd -= Time.deltaTime;
            if (_shootCd > 0f) return;
            foreach (var w in FindObjectsByType<WildlifeAI>(FindObjectsSortMode.None))
            {
                if (w.IsCorpse) continue;
                float d = Vector3.Distance(transform.position, w.transform.position);
                if (d < 36f)
                {
                    transform.rotation = Quaternion.LookRotation(new Vector3(w.transform.position.x - transform.position.x, 0f, w.transform.position.z - transform.position.z));
                    RealisticAudioManager.Instance?.PlayGunshot("m4", transform.position + Vector3.up * 1.4f, false);
                    w.TakeDamage(45f);
                    _shootCd = 0.55f;
                    return;
                }
            }
        }

        private void SetVisualsVisible(bool vis)
        {
            foreach (var r in GetComponentsInChildren<Renderer>()) r.enabled = vis;
            foreach (var c in GetComponentsInChildren<Collider>()) c.enabled = vis;
        }
    }
}
