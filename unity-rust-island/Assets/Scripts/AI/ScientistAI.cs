using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.AI
{
    public enum ScientistTier { RegularRadtown, RoadsidePatrol, HeavyOilRig, HeavyCargo }

    /// <summary>
    /// Hostile Scientist & Elite Heavy Armored Scientist AI with strict 3D Physics.Linecast Wall/Terrain LOS Occlusion,
    /// M249 5-round bursts on Oil Rig (360 HP, 25-min respawn) & Cargo Ship (330 HP, 20-min respawn)!
    /// </summary>
    public class ScientistAI : MonoBehaviour
    {
        public ScientistTier Tier = ScientistTier.RegularRadtown;
        public string MonumentName = "Сфера";
        public Vector3 HomePosition;
        public float PatrolRadius = 13f;
        public float Health = 150f;
        public float MaxHealth = 150f;
        public bool IsAlive = true;

        private float _respawnTimer;
        private float _shootCd = 1.2f;
        private int _burstLeft;
        private float _patrolAngle;

        public bool IsHeavy => Tier == ScientistTier.HeavyOilRig || Tier == ScientistTier.HeavyCargo;

        private void Start()
        {
            HomePosition = transform.position;
            MaxHealth = Tier == ScientistTier.HeavyOilRig ? 360f : (Tier == ScientistTier.HeavyCargo ? 330f : 150f);
            Health = MaxHealth;
        }

        public void TakeDamage(float rawDmg, bool isHeadshot)
        {
            if (!IsAlive) return;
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

            var player = FindFirstObjectByType<PlayerVitals>();
            if (player == null || player.Health <= 0f) return;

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
                if (lookDir.sqrMagnitude > 0.01f) transform.rotation = Quaternion.LookRotation(lookDir);

                if (dist > (IsHeavy ? 15f : 18f))
                    transform.position += lookDir.normalized * ((IsHeavy ? 3.9f : 4.2f) * Time.deltaTime);

                _shootCd -= Time.deltaTime;
                if (_shootCd <= 0f)
                {
                    if (IsHeavy)
                    {
                        _shootCd = _burstLeft > 0 ? 0.13f : Random.Range(1.15f, 1.70f);
                        _burstLeft = _burstLeft > 0 ? _burstLeft - 1 : 4;
                    }
                    else
                    {
                        _shootCd = _burstLeft > 0 ? 0.16f : Random.Range(1.35f, 2.05f);
                        _burstLeft = _burstLeft > 0 ? _burstLeft - 1 : 2;
                    }
                    RealisticAudioManager.Instance?.PlayGunshot(IsHeavy ? "m249" : "mp5", transform.position + Vector3.up * 1.4f, false);
                    float hitProb = IsHeavy ? Mathf.Max(0.28f, 0.74f - dist * 0.011f) : Mathf.Max(0.22f, 0.65f - dist * 0.012f);
                    if (Random.value < hitProb)
                        player.TakeDamage(IsHeavy ? 17f : 11f, IsHeavy ? $"Тяжёлый Учёный ({MonumentName})" : $"Учёный ({MonumentName})", true);
                }
            }
            else
            {
                _patrolAngle += Time.deltaTime * 0.25f;
                Vector3 target = HomePosition + new Vector3(Mathf.Cos(_patrolAngle) * PatrolRadius, 0f, Mathf.Sin(_patrolAngle) * PatrolRadius);
                Vector3 step = target - transform.position;
                step.y = 0f;
                if (step.magnitude > 0.6f)
                {
                    transform.position += step.normalized * (2.1f * Time.deltaTime);
                    transform.rotation = Quaternion.LookRotation(step.normalized);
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
