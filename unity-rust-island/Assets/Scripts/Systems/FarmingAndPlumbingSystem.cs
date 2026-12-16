using System;
using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Systems
{
    public enum PlumbingNodeType { WaterPump, WaterPurifier, Sprinkler }

    [Serializable]
    public class PlantedCrop
    {
        public string CropType; // corn, millet, pumpkin
        public float GrowthPercent; // 0..100
    }

    public class TarpPlanterBox : MonoBehaviour
    {
        public PlantedCrop[] Plants = new PlantedCrop[4];
        public float Moisture = 15f; // 0..100

        private void Update()
        {
            Moisture = Mathf.Max(0f, Moisture - Time.deltaTime * 0.45f);
            float rate = Moisture >= 60f ? 2.4f : (Moisture >= 20f ? 1.1f : 0.45f);
            for (int i = 0; i < Plants.Length; i++)
            {
                if (Plants[i] != null && Plants[i].GrowthPercent < 100f)
                    Plants[i].GrowthPercent = Mathf.Min(100f, Plants[i].GrowthPercent + rate * Time.deltaTime);
            }
        }
    }

    /// <summary>
    /// Dedicated Rust Plumbing & Farming System: Water Pump -> Hose Tool -> Water Purifier -> Hose Tool -> Sprinkler -> Planter Boxes!
    /// </summary>
    public class FarmingAndPlumbingSystem : MonoBehaviour
    {
        public class PlumbingNode : MonoBehaviour
        {
            public PlumbingNodeType Kind;
            public float WaterInMlPerSec;
            public float FreshWaterStored;
            public bool SprinklerActive;
            public List<PlumbingNode> HoseOutputs = new List<PlumbingNode>();
        }

        public static FarmingAndPlumbingSystem Instance { get; private set; }
        private readonly List<PlumbingNode> _nodes = new List<PlumbingNode>();

        private void Awake() => Instance = this;

        public void Register(PlumbingNode n) { if (n != null && !_nodes.Contains(n)) _nodes.Add(n); }

        public bool ConnectHose(PlumbingNode src, PlumbingNode dst)
        {
            if (src == null || dst == null || src == dst) return false;
            bool valid = (src.Kind == PlumbingNodeType.WaterPump && dst.Kind == PlumbingNodeType.WaterPurifier)
                      || (src.Kind == PlumbingNodeType.WaterPurifier && dst.Kind == PlumbingNodeType.Sprinkler);
            if (!valid) return false;
            if (!src.HoseOutputs.Contains(dst)) src.HoseOutputs.Add(dst);
            var lr = new GameObject("PlumbingHose").AddComponent<LineRenderer>();
            lr.startWidth = 0.055f; lr.endWidth = 0.055f;
            lr.positionCount = 2;
            var mat = Core.UltraPBRTexturesAndMeshes.NewLitMaterial();
            mat.color = new Color(0.18f, 0.58f, 0.92f);
            lr.sharedMaterial = mat;
            lr.SetPosition(0, src.transform.position + Vector3.up * 1.1f);
            lr.SetPosition(1, dst.transform.position + Vector3.up * 1.0f);
            Core.RealisticAudioManager.Instance?.Play2D("water_splash", 0.6f, 0.95f, 1.1f);
            return true;
        }

        private void Update()
        {
            foreach (var n in _nodes) if (n != null) { n.WaterInMlPerSec = 0f; n.SprinklerActive = false; }
            foreach (var n in _nodes)
            {
                if (n == null) continue;
                if (n.Kind == PlumbingNodeType.WaterPump)
                {
                    foreach (var d in n.HoseOutputs) if (d != null) d.WaterInMlPerSec += 30f;
                }
            }
            var planters = FindObjectsByType<TarpPlanterBox>(FindObjectsSortMode.None);
            foreach (var n in _nodes)
            {
                if (n == null) continue;
                if (n.Kind == PlumbingNodeType.WaterPurifier && n.WaterInMlPerSec > 0f)
                {
                    n.FreshWaterStored = Mathf.Min(2000f, n.FreshWaterStored + n.WaterInMlPerSec * Time.deltaTime);
                    foreach (var d in n.HoseOutputs) if (d != null && d.Kind == PlumbingNodeType.Sprinkler) d.SprinklerActive = true;
                }
            }
            foreach (var n in _nodes)
            {
                if (n == null || n.Kind != PlumbingNodeType.Sprinkler || !n.SprinklerActive) continue;
                foreach (var pl in planters)
                {
                    if (Vector3.Distance(n.transform.position, pl.transform.position) <= 11f)
                        pl.Moisture = Mathf.Min(100f, pl.Moisture + 12f * Time.deltaTime);
                }
            }
        }
    }
}
