using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Core
{
    public enum FitAxis { HeightY, LengthZ, WidthX, MaxDim }

    /// <summary>
    /// Instantiates real downloaded CC0 PBR .glb / .gltf models from Resources,
    /// automatically normalizes physical real-world dimensions at World Origin (100% rotation-invariant!),
    /// grounds the model flush at y = 0, attaches crisp fitted BoxColliders, and enforces 4K URP shadows.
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
            // Build & normalize at WORLD ORIGIN (identity rotation, scale 1) BEFORE parenting/rotating!
            var root = new GameObject(instanceName);
            root.transform.position = Vector3.zero;
            root.transform.rotation = Quaternion.identity;
            root.transform.localScale = Vector3.one;

            if (pf == null)
            {
                if (parent != null) root.transform.SetParent(parent, false);
                root.transform.position = worldPos;
                root.transform.rotation = worldRot;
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

            // Exact 8-corner mesh bounds in root local space (immune to world rotation & renderer cache!)
            Bounds b = new Bounds(Vector3.zero, Vector3.zero);
            bool hasBounds = false;
            Matrix4x4 rootInv = root.transform.worldToLocalMatrix;
            foreach (var mf in visual.GetComponentsInChildren<MeshFilter>(true))
            {
                if (mf == null || mf.sharedMesh == null) continue;
                Bounds mb = mf.sharedMesh.bounds;
                Matrix4x4 m = rootInv * mf.transform.localToWorldMatrix;
                Vector3 c = mb.center, e = mb.extents;
                for (int ix = -1; ix <= 1; ix += 2)
                for (int iy = -1; iy <= 1; iy += 2)
                for (int iz = -1; iz <= 1; iz += 2)
                {
                    Vector3 pt = m.MultiplyPoint3x4(new Vector3(c.x + e.x * ix, c.y + e.y * iy, c.z + e.z * iz));
                    if (!hasBounds) { b = new Bounds(pt, Vector3.zero); hasBounds = true; }
                    else b.Encapsulate(pt);
                }
            }
            if (!hasBounds)
            {
                foreach (var r in visual.GetComponentsInChildren<Renderer>(true))
                {
                    if (r == null) continue;
                    if (!hasBounds) { b = r.bounds; hasBounds = true; }
                    else b.Encapsulate(r.bounds);
                }
            }

            Vector3 finalSize = Vector3.one * targetMeters;
            if (hasBounds)
            {
                Vector3 rawSize = b.size;
                float refDim = axis switch
                {
                    FitAxis.HeightY => Mathf.Max(0.05f, rawSize.y),
                    FitAxis.WidthX  => Mathf.Max(0.05f, rawSize.x),
                    FitAxis.LengthZ => Mathf.Max(0.05f, Mathf.Max(rawSize.z, rawSize.x)),
                    _               => Mathf.Max(0.05f, Mathf.Max(rawSize.x, Mathf.Max(rawSize.y, rawSize.z)))
                };
                float scale = targetMeters / refDim;
                visual.transform.localScale = Vector3.one * scale;

                Vector3 sMin = b.min * scale;
                Vector3 sMax = b.max * scale;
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

            // Now apply parent, world position, and world rotation cleanly!
            if (parent != null) root.transform.SetParent(parent, true);
            root.transform.position = worldPos;
            root.transform.rotation = worldRot;

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }
    }
}
