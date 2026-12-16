using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Core
{
    public enum FitAxis { HeightY, LengthZ, MaxDim }

    /// <summary>
    /// Instantiates real downloaded CC0 PBR .glb / .gltf models from Resources,
    /// automatically normalizes physical real-world dimensions, grounds the model flush at y = 0,
    /// attaches crisp fitted BoxColliders, and enforces 4K URP shadows.
    /// </summary>
    public static class Real3DModelSpawner
    {
        private static readonly Dictionary<string, GameObject> _prefabCache = new Dictionary<string, GameObject>();

        public static GameObject LoadPrefab(string resourcePath)
        {
            if (string.IsNullOrEmpty(resourcePath)) return null;
            if (_prefabCache.TryGetValue(resourcePath, out var cached)) return cached;
            var pf = Resources.Load<GameObject>(resourcePath);
            _prefabCache[resourcePath] = pf;
            return pf;
        }

        public static GameObject SpawnNormalized(
            string resourcePath,
            string instanceName,
            Transform parent,
            Vector3 worldPos,
            Quaternion worldRot,
            float targetMeters,
            FitAxis axis = FitAxis.MaxDim,
            float extraYawDeg = 0f,
            bool addBoxCollider = true,
            bool centerPivotY = false)
        {
            var pf = LoadPrefab(resourcePath);
            var root = new GameObject(instanceName);
            if (parent != null) root.transform.SetParent(parent, false);
            root.transform.position = worldPos;
            root.transform.rotation = worldRot;

            if (pf == null)
            {
                // Safe fallback only if a resource wasn't imported
                var fb = GameObject.CreatePrimitive(PrimitiveType.Cube);
                fb.transform.SetParent(root.transform, false);
                fb.transform.localScale = Vector3.one * Mathf.Clamp(targetMeters * 0.5f, 0.6f, 4f);
                fb.transform.localPosition = new Vector3(0f, fb.transform.localScale.y * 0.5f, 0f);
                UltraPBRTexturesAndMeshes.ForceAllShadows(root);
                return root;
            }

            var visual = Object.Instantiate(pf, root.transform);
            visual.name = "ModelVisual";
            visual.transform.localPosition = Vector3.zero;
            visual.transform.localRotation = Quaternion.Euler(0f, extraYawDeg, 0f);
            visual.transform.localScale = Vector3.one;

            // Remove any stray internal colliders so our single clean fitted collider handles physics cleanly
            foreach (var c in visual.GetComponentsInChildren<Collider>(true))
                Object.Destroy(c);

            // Compute exact local bounds inside root space
            Bounds b = default;
            bool hasBounds = false;
            var renderers = visual.GetComponentsInChildren<Renderer>(true);
            for (int i = 0; i < renderers.Length; i++)
            {
                var r = renderers[i];
                if (r == null) continue;
                if (!hasBounds) { b = r.bounds; hasBounds = true; }
                else b.Encapsulate(r.bounds);
            }

            Vector3 finalSize = Vector3.one * targetMeters;
            if (hasBounds)
            {
                Vector3 lMin = root.transform.InverseTransformPoint(b.min);
                Vector3 lMax = root.transform.InverseTransformPoint(b.max);
                Vector3 mn = Vector3.Min(lMin, lMax);
                Vector3 mx = Vector3.Max(lMin, lMax);
                Vector3 rawSize = mx - mn;

                float refDim = axis switch
                {
                    FitAxis.HeightY => Mathf.Max(0.05f, rawSize.y),
                    FitAxis.LengthZ => Mathf.Max(0.05f, Mathf.Max(rawSize.z, rawSize.x)),
                    _               => Mathf.Max(0.05f, Mathf.Max(rawSize.x, Mathf.Max(rawSize.y, rawSize.z)))
                };
                float scale = targetMeters / refDim;
                visual.transform.localScale = Vector3.one * scale;

                Vector3 sMin = mn * scale;
                Vector3 sMax = mx * scale;
                finalSize = sMax - sMin;
                float cx = (sMin.x + sMax.x) * 0.5f;
                float cz = (sMin.z + sMax.z) * 0.5f;
                float cy = centerPivotY ? (sMin.y + sMax.y) * 0.5f : sMin.y;
                visual.transform.localPosition = new Vector3(-cx, -cy, -cz);
            }

            if (addBoxCollider)
            {
                var bc = root.AddComponent<BoxCollider>();
                bc.size = new Vector3(
                    Mathf.Max(0.45f, finalSize.x),
                    Mathf.Max(0.45f, finalSize.y),
                    Mathf.Max(0.45f, finalSize.z)
                );
                bc.center = centerPivotY ? Vector3.zero : new Vector3(0f, bc.size.y * 0.5f, 0f);
            }

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }
    }
}
