using UnityEngine;
using RustIsland.Core;
using RustIsland.Player;

namespace RustIsland.AI
{
    public enum AnimalSpecies { Boar, Bear }

    /// <summary>
    /// Hostile Wildlife (Boars & Bears) with Harvestable Carcasses -> Leather + Raw Meat.
    /// </summary>
    public class WildlifeAI : MonoBehaviour
    {
        public AnimalSpecies Species = AnimalSpecies.Boar;
        public float Health = 110f;
        public float CarcassHp = 100f;
        public bool IsCorpse = false;

        private float _attackCd;
        private Vector3 _home;

        private void Start()
        {
            _home = transform.position;
            Health = Species == AnimalSpecies.Bear ? 280f : 110f;
        }

        public void TakeDamage(float dmg)
        {
            if (IsCorpse) return;
            Health -= dmg;
            RealisticAudioManager.Instance?.Play3D(Species == AnimalSpecies.Bear ? "bear_roar" : "boar_grunt", transform.position, 0.85f, 60f);
            if (Health <= 0f)
            {
                IsCorpse = true;
                transform.Rotate(0f, 0f, 90f);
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

        private void Update()
        {
            if (IsCorpse) return;
            var player = FindFirstObjectByType<PlayerVitals>();
            if (player == null || player.Health <= 0f) return;

            float d = Vector3.Distance(transform.position, player.transform.position);
            if (d < (Species == AnimalSpecies.Bear ? 28f : 18f) && !WorldConfigAndMonuments.IsInSafeZone(player.transform.position))
            {
                Vector3 dir = player.transform.position - transform.position;
                dir.y = 0f;
                if (dir.sqrMagnitude > 0.01f) transform.rotation = Quaternion.LookRotation(dir);
                float spd = Species == AnimalSpecies.Bear ? 6.4f : 5.4f;
                if (d > 2.2f) transform.position += dir.normalized * (spd * Time.deltaTime);
                else
                {
                    _attackCd -= Time.deltaTime;
                    if (_attackCd <= 0f)
                    {
                        _attackCd = 1.1f;
                        RealisticAudioManager.Instance?.Play3D(Species == AnimalSpecies.Bear ? "bear_roar" : "boar_grunt", transform.position, 0.9f, 55f);
                        player.TakeDamage(Species == AnimalSpecies.Bear ? 26f : 14f, Species.ToString(), false);
                    }
                }
            }
        }
    }
}
