using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Systems
{
    public class FurnaceAndCampfire : MonoBehaviour
    {
        public bool IsFurnace = true;
        public bool IsLit = false;
        public ItemSlot[] Slots = new ItemSlot[9];

        private float _tickAcc;

        private void Update()
        {
            if (!IsLit) return;
            _tickAcc += Time.deltaTime;
            if (_tickAcc < 2.0f) return;
            _tickAcc = 0f;

            // Consume Wood -> produce Charcoal & smelt Ores / cook Raw Meat
            if (!ConsumeFromSlots("wood", 1)) { IsLit = false; return; }
            AddToSlots("charcoal", 1);

            if (IsFurnace)
            {
                if (ConsumeFromSlots("metal_ore", 1)) AddToSlots("metal", 1);
                if (ConsumeFromSlots("sulfur_ore", 1)) AddToSlots("sulfur", 1);
                if (ConsumeFromSlots("hqm_ore", 1)) AddToSlots("hqm", 1);
            }
            if (ConsumeFromSlots("raw_meat", 1)) AddToSlots("cooked_meat", 1);
        }

        private bool ConsumeFromSlots(string id, int qty)
        {
            for (int i = 0; i < Slots.Length; i++)
            {
                if (Slots[i] != null && Slots[i].ItemId == id && Slots[i].Quantity >= qty)
                {
                    Slots[i].Quantity -= qty;
                    if (Slots[i].Quantity <= 0) Slots[i] = null;
                    return true;
                }
            }
            return false;
        }

        private void AddToSlots(string id, int qty)
        {
            var def = RustItemDatabase.Get(id);
            int maxS = def != null ? def.MaxStack : 1000;
            for (int i = 0; i < Slots.Length; i++)
            {
                if (Slots[i] != null && Slots[i].ItemId == id && Slots[i].Quantity < maxS)
                {
                    Slots[i].Quantity += qty;
                    return;
                }
            }
            for (int i = 0; i < Slots.Length; i++)
            {
                if (Slots[i] == null || Slots[i].IsEmpty) { Slots[i] = ItemSlot.Create(id, qty); return; }
            }
        }
    }
}
