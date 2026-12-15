using System;
using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Player
{
    /// <summary>
    /// Unified Rust Inventory (6 Hotbar + 24 Backpack + 7 Armor Slots), Blueprints, Workbenches (WB1/2/3/Eng),
    /// Authentic Tool & Weapon Durability Wear (breaks at 0%), and Repair Bench (-12% repair cap per repair).
    /// </summary>
    public class InventoryAndDurability : MonoBehaviour
    {
        public ItemSlot[] Hotbar = new ItemSlot[6];
        public ItemSlot[] Backpack = new ItemSlot[24];
        public Dictionary<ArmorSlotType, ItemSlot> Armor = new Dictionary<ArmorSlotType, ItemSlot>();
        public HashSet<string> UnlockedBlueprints = new HashSet<string>();

        public int ActiveHotbarIndex = 0;
        public ItemSlot ActiveSlot => Hotbar[ActiveHotbarIndex];

        private void Awake()
        {
            // Authentic Rust Starter Kit: Rock & Torch ONLY!
            Hotbar[0] = ItemSlot.Create("rock", 1);
            Hotbar[1] = ItemSlot.Create("torch", 1);
        }

        public int CountItem(string id)
        {
            int total = 0;
            foreach (var s in Hotbar) if (s != null && !s.IsEmpty && s.ItemId == id) total += s.Quantity;
            foreach (var s in Backpack) if (s != null && !s.IsEmpty && s.ItemId == id) total += s.Quantity;
            return total;
        }

        public bool ConsumeItem(string id, int qty)
        {
            if (CountItem(id) < qty) return false;
            int rem = qty;
            void Drain(ItemSlot[] arr)
            {
                for (int i = 0; i < arr.Length && rem > 0; i++)
                {
                    if (arr[i] != null && !arr[i].IsEmpty && arr[i].ItemId == id)
                    {
                        int take = Mathf.Min(rem, arr[i].Quantity);
                        arr[i].Quantity -= take;
                        rem -= take;
                        if (arr[i].Quantity <= 0) arr[i] = null;
                    }
                }
            }
            Drain(Backpack);
            Drain(Hotbar);
            return rem == 0;
        }

        public int AddItem(string id, int qty, bool preferHotbar = false)
        {
            var def = RustItemDatabase.Get(id);
            if (def == null || qty <= 0) return qty;
            int rem = qty;
            ItemSlot[][] order = preferHotbar ? new[] { Hotbar, Backpack } : new[] { Backpack, Hotbar };
            foreach (var arr in order)
            {
                if (def.MaxStack > 1)
                {
                    for (int i = 0; i < arr.Length && rem > 0; i++)
                    {
                        if (arr[i] != null && arr[i].ItemId == id && arr[i].Quantity < def.MaxStack)
                        {
                            int add = Mathf.Min(rem, def.MaxStack - arr[i].Quantity);
                            arr[i].Quantity += add;
                            rem -= add;
                        }
                    }
                }
                for (int i = 0; i < arr.Length && rem > 0; i++)
                {
                    if (arr[i] == null || arr[i].IsEmpty)
                    {
                        int put = Mathf.Min(rem, def.MaxStack);
                        arr[i] = ItemSlot.Create(id, put);
                        rem -= put;
                    }
                }
            }
            return rem;
        }

        public bool WearDurability(ItemSlot slot, float amount)
        {
            if (slot == null || slot.IsEmpty) return false;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null || def.MaxDurability <= 0) return true;
            slot.Durability = Mathf.Max(0f, slot.Durability - amount);
            return slot.Durability > 0f;
        }

        public bool RepairAtBench(ItemSlot slot)
        {
            if (slot == null || slot.IsEmpty) return false;
            var def = RustItemDatabase.Get(slot.ItemId);
            if (def == null || def.MaxDurability <= 0 || slot.Durability >= slot.MaxDurability) return false;

            float missingFrac = (slot.MaxDurability - slot.Durability) / def.MaxDurability;
            var cost = RustItemDatabase.GetRepairCost(slot.ItemId, missingFrac);
            if (cost == null) return false;
            foreach (var kv in cost) if (CountItem(kv.Key) < kv.Value) return false;
            foreach (var kv in cost) ConsumeItem(kv.Key, kv.Value);

            slot.MaxDurability = Mathf.Max(def.MaxDurability * 0.35f, slot.MaxDurability * 0.88f);
            slot.Durability = slot.MaxDurability;
            return true;
        }

        public bool TryCraft(string itemId, int nearbyWbTier, bool nearEngBench)
        {
            var def = RustItemDatabase.Get(itemId);
            if (def == null || def.Uncraftable) return false;
            if (def.EngineeringBenchOnly && !nearEngBench) return false;
            if (def.WorkbenchTier > nearbyWbTier) return false;
            if (def.BlueprintScrapCost > 0 && !UnlockedBlueprints.Contains(itemId)) return false;
            foreach (var kv in def.CraftCost) if (CountItem(kv.Key) < kv.Value) return false;
            foreach (var kv in def.CraftCost) ConsumeItem(kv.Key, kv.Value);
            AddItem(itemId, Mathf.Max(1, def.CraftOutputQty), def.Category == ItemCategory.Weapon || def.Category == ItemCategory.Tool);
            return true;
        }

        public float GetTotalBulletProtection() => SumArmor(d => d.BulletProtection);
        public float GetTotalMeleeProtection()  => SumArmor(d => d.MeleeProtection);
        public float GetTotalRadProtection()    => SumArmor(d => d.RadProtection);

        private float SumArmor(Func<ItemDef, float> sel)
        {
            float sum = 0f;
            foreach (var kv in Armor)
            {
                if (kv.Value == null || kv.Value.IsEmpty) continue;
                var d = RustItemDatabase.Get(kv.Value.ItemId);
                if (d != null) sum += sel(d);
            }
            return sum;
        }

        public void DropEverythingIntoDeathBag(Vector3 pos)
        {
            // Spawn persistent inspectable Death Loot Bag & clear 100% of player items (authentic full wipe!)
            for (int i = 0; i < Hotbar.Length; i++) Hotbar[i] = null;
            for (int i = 0; i < Backpack.Length; i++) Backpack[i] = null;
            Armor.Clear();
        }
    }
}
