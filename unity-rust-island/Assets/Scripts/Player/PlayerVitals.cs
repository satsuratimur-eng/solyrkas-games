using System;
using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Player
{
    public class PlayerVitals : MonoBehaviour
    {
        public float Health = 100f;
        public float MaxHealth = 100f;
        public float Hunger = 100f;
        public float Thirst = 100f;
        public float Radiation = 0f;
        public bool GodMode = false;

        public InventoryAndDurability Inventory;
        public event Action<string> OnPlayerDied;

        private void Update()
        {
            if (Health <= 0f) return;
            Hunger = Mathf.Max(0f, Hunger - Time.deltaTime * 0.045f);
            Thirst = Mathf.Max(0f, Thirst - Time.deltaTime * 0.065f);

            // Monument Radiation Zones (Dome, Satellite, Power Plant, Launch Site, Train Yard)
            float radRate = 0f;
            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                if (m.Radiation <= 0f) continue;
                float d = Vector2.Distance(new Vector2(transform.position.x, transform.position.z), new Vector2(m.X, m.Z));
                if (d < m.Radius + 10f) radRate = Mathf.Max(radRate, m.Radiation);
            }

            float radProt = Inventory != null ? Inventory.GetTotalRadProtection() : 0f;
            if (radRate > 0f)
            {
                float netRad = radRate * (1f - Mathf.Clamp01(radProt / 100f));
                Radiation = Mathf.Min(100f, Radiation + netRad * 5.2f * Time.deltaTime);
                if (Radiation > 18f) TakeDamage(netRad * 3.8f * Time.deltaTime, "Радиация", false);
            }
            else
            {
                Radiation = Mathf.Max(0f, Radiation - Time.deltaTime * 3.5f);
            }

            if (Hunger <= 0f || Thirst <= 0f) TakeDamage(Time.deltaTime * 1.6f, "Голод/Жажда", false);
        }

        public void TakeDamage(float rawDamage, string sourceName, bool isBullet = true)
        {
            if (GodMode || Health <= 0f) return;
            bool hostileToOutpost = WorldGameplayDirector.Instance != null && WorldGameplayDirector.Instance.OutpostHostileTimer > 0f;
            if (WorldConfigAndMonuments.IsInSafeZone(transform.position) && isBullet && !hostileToOutpost) return;

            float prot = Inventory != null ? (isBullet ? Inventory.GetTotalBulletProtection() : Inventory.GetTotalMeleeProtection()) : 0f;
            float reduced = rawDamage * (1f - Mathf.Clamp(prot, 0f, 82f) / 100f);
            Health = Mathf.Max(0f, Health - reduced);

            if (Health <= 0f)
            {
                // Full Rust Death Wipe: drop 100% of Hotbar, Inventory & Wearable Armor into Loot Bag!
                Inventory?.DropEverythingIntoDeathBag(transform.position);
                OnPlayerDied?.Invoke(sourceName);
            }
        }
    }
}
