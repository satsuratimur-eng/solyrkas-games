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

        public bool TryResearchBlueprint(string itemId)
        {
            var def = RustItemDatabase.Get(itemId);
            if (def == null || def.BlueprintScrapCost <= 0 || UnlockedBlueprints.Contains(itemId)) return false;
            if (CountItem("scrap") < def.BlueprintScrapCost) return false;
            ConsumeItem("scrap", def.BlueprintScrapCost);
            UnlockedBlueprints.Add(itemId);
            RealisticAudioManager.Instance?.Play2D("buy", 0.75f);
            return true;
        }

        public bool TryEquipArmor(ItemSlot[] sourceArr, int idx)
        {
            if (sourceArr == null || idx < 0 || idx >= sourceArr.Length) return false;
            var s = sourceArr[idx];
            if (s == null || s.IsEmpty) return false;
            var def = RustItemDatabase.Get(s.ItemId);
            if (def == null || def.ArmorSlot == ArmorSlotType.None) return false;

            ItemSlot prev = null;
            Armor.TryGetValue(def.ArmorSlot, out prev);
            Armor[def.ArmorSlot] = s;
            sourceArr[idx] = prev;
            RealisticAudioManager.Instance?.Play2D("clipin", 0.55f);
            return true;
        }

        public void UnequipArmor(ArmorSlotType slot)
        {
            if (!Armor.TryGetValue(slot, out var s) || s == null || s.IsEmpty) return;
            for (int i = 0; i < Backpack.Length; i++)
            {
                if (Backpack[i] == null || Backpack[i].IsEmpty)
                {
                    Backpack[i] = s;
                    Armor.Remove(slot);
                    return;
                }
            }
        }

        public void MoveBackpackToHotbar(int bpIdx)
        {
            if (bpIdx < 0 || bpIdx >= Backpack.Length || Backpack[bpIdx] == null) return;
            for (int i = 0; i < Hotbar.Length; i++)
            {
                if (Hotbar[i] == null || Hotbar[i].IsEmpty)
                {
                    Hotbar[i] = Backpack[bpIdx];
                    Backpack[bpIdx] = null;
                    return;
                }
            }
            var tmp = Hotbar[ActiveHotbarIndex];
            Hotbar[ActiveHotbarIndex] = Backpack[bpIdx];
            Backpack[bpIdx] = tmp;
        }

        public bool TryConsumeItem(ItemSlot[] arr, int idx, PlayerVitals vitals)
        {
            if (vitals == null || arr == null || idx < 0 || idx >= arr.Length || arr[idx] == null) return false;
            string id = arr[idx].ItemId;
            bool used = false;
            switch (id)
            {
                case "bandage":      vitals.Health = Mathf.Min(vitals.MaxHealth, vitals.Health + 18f); used = true; RealisticAudioManager.Instance?.Play2D("clipout", 0.55f); break;
                case "syringe":      vitals.Health = Mathf.Min(vitals.MaxHealth, vitals.Health + 45f); used = true; RealisticAudioManager.Instance?.Play2D("zoom", 0.65f); break;
                case "cooked_meat":  vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 45f); vitals.Health = Mathf.Min(vitals.MaxHealth, vitals.Health + 12f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "raw_meat":     vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 14f); vitals.Health = Mathf.Max(5f, vitals.Health - 6f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "canned_food":  vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 36f); vitals.Thirst = Mathf.Min(100f, vitals.Thirst + 12f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "corn":         vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 24f); vitals.Thirst = Mathf.Min(100f, vitals.Thirst + 14f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "millet":       vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 18f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "pumpkin":      vitals.Hunger = Mathf.Min(100f, vitals.Hunger + 32f); vitals.Thirst = Mathf.Min(100f, vitals.Thirst + 22f); used = true; RealisticAudioManager.Instance?.Play2D("eat", 0.75f); break;
                case "water_bottle": vitals.Thirst = Mathf.Min(100f, vitals.Thirst + 55f); vitals.Radiation = Mathf.Max(0f, vitals.Radiation - 12f); used = true; RealisticAudioManager.Instance?.Play2D("drink", 0.75f); break;
            }
            if (used)
            {
                arr[idx].Quantity--;
                if (arr[idx].Quantity <= 0) arr[idx] = null;
            }
            return used;
        }

        public void RespawnStarterKit()
        {
            for (int i = 0; i < Hotbar.Length; i++) Hotbar[i] = null;
            for (int i = 0; i < Backpack.Length; i++) Backpack[i] = null;
            Armor.Clear();
            Hotbar[0] = ItemSlot.Create("rock", 1);
            Hotbar[1] = ItemSlot.Create("torch", 1);
            ActiveHotbarIndex = 0;
        }

        public void DropEverythingIntoDeathBag(Vector3 pos)
        {
            var dropped = new List<ItemSlot>();
            foreach (var s in Hotbar) if (s != null && !s.IsEmpty) dropped.Add(s);
            foreach (var s in Backpack) if (s != null && !s.IsEmpty) dropped.Add(s);
            foreach (var kv in Armor) if (kv.Value != null && !kv.Value.IsEmpty) dropped.Add(kv.Value);

            for (int i = 0; i < Hotbar.Length; i++) Hotbar[i] = null;
            for (int i = 0; i < Backpack.Length; i++) Backpack[i] = null;
            Armor.Clear();

            if (dropped.Count > 0)
            {
                var bag = GameObject.CreatePrimitive(PrimitiveType.Cube);
                bag.name = "DeathLootBag";
                bag.transform.position = pos + Vector3.up * 0.25f;
                bag.transform.localScale = new Vector3(0.7f, 0.42f, 0.52f);
                var r = bag.GetComponent<Renderer>();
                var m = UltraPBRTexturesAndMeshes.NewLitMaterial();
                m.color = new Color(0.32f, 0.22f, 0.14f);
                r.sharedMaterial = m;
                var lc = bag.AddComponent<Systems.LootContainer>();
                lc.DisplayName = "Рюкзак погибшего";
                lc.Tier = Systems.LootTier.DeathBag;
                lc.Items = new ItemSlot[Mathf.Max(12, dropped.Count)];
                for (int i = 0; i < dropped.Count; i++) lc.Items[i] = dropped[i];
            }
        }
    }
}
