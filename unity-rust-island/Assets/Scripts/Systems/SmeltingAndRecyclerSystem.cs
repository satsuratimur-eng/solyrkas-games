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
        private AudioSource _fireAudio;
        private Light _fireLight;

        private void Start()
        {
            _fireAudio = gameObject.AddComponent<AudioSource>();
            _fireAudio.spatialBlend = 1f;
            _fireAudio.maxDistance = 24f;
            _fireAudio.loop = true;
            _fireAudio.volume = 0.42f;
            _fireAudio.clip = RealisticAudioManager.Instance?.GetClip("fire_loop");

            var ltObj = new GameObject("FireGlowLight");
            ltObj.transform.SetParent(transform, false);
            ltObj.transform.localPosition = new Vector3(0f, 0.7f, 0f);
            _fireLight = ltObj.AddComponent<Light>();
            _fireLight.type = LightType.Point;
            _fireLight.color = new Color(1f, 0.50f, 0.14f);
            _fireLight.range = 14f;
            _fireLight.intensity = 4.2f;
            _fireLight.enabled = false;
        }

        public void SetLit(bool lit)
        {
            IsLit = lit;
            if (_fireLight != null) _fireLight.enabled = lit;
            if (_fireAudio != null && _fireAudio.clip != null)
            {
                if (lit && !_fireAudio.isPlaying) _fireAudio.Play();
                else if (!lit && _fireAudio.isPlaying) _fireAudio.Stop();
            }
        }

        private void Update()
        {
            if (_fireLight != null) _fireLight.enabled = IsLit;
            if (_fireAudio != null && _fireAudio.clip != null)
            {
                if (IsLit && !_fireAudio.isPlaying) _fireAudio.Play();
                else if (!IsLit && _fireAudio.isPlaying) _fireAudio.Stop();
            }
            if (!IsLit) return;
            _tickAcc += Time.deltaTime;
            if (_tickAcc < 2.0f) return;
            _tickAcc = 0f;

            // Consume Wood -> produce Charcoal & smelt Ores / cook Raw Meat
            if (!ConsumeFromSlots("wood", 1)) { SetLit(false); return; }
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
