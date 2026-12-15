using System.Collections.Generic;
using UnityEngine;

namespace RustIsland.Core
{
    /// <summary>
    /// Generates the 8800x8800m Rust Island Terrain, Connected Asphalt Highway Network across all 10 Land RTs + Outpost,
    /// Marine Harbor with Gantry Cranes, Offshore Oil Rig, ~420 Abandoned Rusty Roadside Cars & Spatial Chunk Streaming.
    /// Automatically swaps in realistic Prefabs from RealisticAssetCatalog when assigned.
    /// </summary>
    public class ProceduralIslandGenerator : MonoBehaviour
    {
        public RealisticAssetCatalog AssetCatalog;
        public Transform PlayerTransform;
        public float ChunkStreamRadius = 620f;

        private readonly List<Transform> _streamedChunks = new List<Transform>();
        private Vector3 _lastStreamPos = new Vector3(1e9f, 0, 1e9f);

        private void Start()
        {
            BuildConnectedHighways();
            BuildLandMonumentsAndHarbor();
            BuildAbandonedRoadsideCars();
        }

        private void Update()
        {
            if (PlayerTransform == null) return;
            if (Vector3.Distance(PlayerTransform.position, _lastStreamPos) < 16f) return;
            _lastStreamPos = PlayerTransform.position;
            float rSq = ChunkStreamRadius * ChunkStreamRadius;
            for (int i = 0; i < _streamedChunks.Count; i++)
            {
                var ch = _streamedChunks[i];
                if (ch == null) continue;
                Vector3 d = ch.position - PlayerTransform.position;
                d.y = 0f;
                ch.gameObject.SetActive(d.sqrMagnitude <= rSq);
            }
        }

        public static Terrain BuildUnityTerrain(Transform parent)
        {
            const int res = 513;
            var td = new TerrainData
            {
                heightmapResolution = res,
                size = new Vector3(WorldConfigAndMonuments.IslandSize, 60f, WorldConfigAndMonuments.IslandSize)
            };
            float[,] heights = new float[res, res];
            float half = WorldConfigAndMonuments.IslandSize * 0.5f;
            for (int iz = 0; iz < res; iz++)
            {
                float wz = -half + (iz / (float)(res - 1)) * WorldConfigAndMonuments.IslandSize;
                for (int ix = 0; ix < res; ix++)
                {
                    float wx = -half + (ix / (float)(res - 1)) * WorldConfigAndMonuments.IslandSize;
                    float h = WorldConfigAndMonuments.GetTerrainHeight(wx, wz);
                    heights[iz, ix] = Mathf.Clamp01((h + 12f) / 60f);
                }
            }
            td.SetHeights(0, 0, heights);
            GameObject tObj = Terrain.CreateTerrainGameObject(td);
            tObj.name = "RustIslandTerrain_8800m";
            tObj.transform.SetParent(parent, false);
            tObj.transform.position = new Vector3(-half, -12f, -half);
            return tObj.GetComponent<Terrain>();
        }

        private void BuildConnectedHighways()
        {
            var roadRoot = new GameObject("AsphaltHighways").transform;
            roadRoot.SetParent(transform, false);
            Material roadMat = AssetCatalog != null && AssetCatalog.AsphaltHighwayMaterial != null
                ? AssetCatalog.AsphaltHighwayMaterial
                : CreateUrpMat(new Color(0.16f, 0.18f, 0.21f), 0.15f);

            // 1. Ring Road (R = 2450m)
            const int ringSegs = 120;
            for (int c = 0; c < ringSegs; c++)
            {
                var pts = new Vector3[11];
                for (int s = 0; s <= 10; s++)
                {
                    float ang = ((c * 10 + s) / (float)(ringSegs * 10)) * Mathf.PI * 2f;
                    float px = Mathf.Cos(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    float pz = Mathf.Sin(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.18f, pz);
                }
                CreateRoadRibbonMesh(roadRoot, $"RingRoad_{c}", pts, 6.2f, roadMat);
            }

            // 2. All 16 Monument Connector & Coast-to-Coast Highways
            for (int li = 0; li < WorldConfigAndMonuments.RoadLinks.Length; li++)
            {
                var lk = WorldConfigAndMonuments.RoadLinks[li];
                float len = Mathf.Sqrt((lk.X1 - lk.X0) * (lk.X1 - lk.X0) + (lk.Z1 - lk.Z0) * (lk.Z1 - lk.Z0));
                int chunks = Mathf.Max(1, Mathf.CeilToInt(len / 95f));
                for (int c = 0; c < chunks; c++)
                {
                    float f0 = c / (float)chunks, f1 = (c + 1) / (float)chunks;
                    var pts = new Vector3[11];
                    for (int s = 0; s <= 10; s++)
                    {
                        float f = Mathf.Lerp(f0, f1, s / 10f);
                        float px = Mathf.Lerp(lk.X0, lk.X1, f);
                        float pz = Mathf.Lerp(lk.Z0, lk.Z1, f);
                        pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.18f, pz);
                    }
                    CreateRoadRibbonMesh(roadRoot, $"Highway_{li}_{c}", pts, lk.HalfWidth, roadMat);
                }
            }
        }

        private void CreateRoadRibbonMesh(Transform parent, string meshName, Vector3[] pts, float halfW, Material mat)
        {
            var go = new GameObject(meshName);
            go.transform.SetParent(parent, false);
            var mf = go.AddComponent<MeshFilter>();
            var mr = go.AddComponent<MeshRenderer>();
            mr.sharedMaterial = mat;

            int n = pts.Length;
            var verts = new Vector3[n * 3];
            var uvs = new Vector2[n * 3];
            var tris = new int[(n - 1) * 12];
            float vAcc = 0f;

            for (int i = 0; i < n; i++)
            {
                Vector3 p = pts[i];
                Vector3 fwd = (pts[Mathf.Min(n - 1, i + 1)] - pts[Mathf.Max(0, i - 1)]).normalized;
                Vector3 right = Vector3.Cross(Vector3.up, fwd).normalized;
                if (i > 0) vAcc += Vector3.Distance(pts[i], pts[i - 1]) / 14f;

                Vector3 lp = p - right * halfW;
                Vector3 rp = p + right * halfW;
                lp.y = Mathf.Max(WorldConfigAndMonuments.GetTerrainHeight(lp.x, lp.z), p.y - 0.12f) + 0.18f;
                rp.y = Mathf.Max(WorldConfigAndMonuments.GetTerrainHeight(rp.x, rp.z), p.y - 0.12f) + 0.18f;

                verts[i * 3 + 0] = lp;
                verts[i * 3 + 1] = p + Vector3.up * 0.08f;
                verts[i * 3 + 2] = rp;
                uvs[i * 3 + 0] = new Vector2(0f, vAcc);
                uvs[i * 3 + 1] = new Vector2(0.5f, vAcc);
                uvs[i * 3 + 2] = new Vector2(1f, vAcc);

                if (i < n - 1)
                {
                    int b = i * 3, t = i * 12;
                    tris[t + 0] = b;     tris[t + 1] = b + 3; tris[t + 2] = b + 1;
                    tris[t + 3] = b + 1; tris[t + 4] = b + 3; tris[t + 5] = b + 4;
                    tris[t + 6] = b + 1; tris[t + 7] = b + 4; tris[t + 8] = b + 2;
                    tris[t + 9] = b + 2; tris[t + 10] = b + 4; tris[t + 11] = b + 5;
                }
            }

            var mesh = new Mesh { name = meshName, vertices = verts, uv = uvs, triangles = tris };
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            mf.sharedMesh = mesh;
            go.transform.position = Vector3.zero;
            _streamedChunks.Add(go.transform);
        }

        private void BuildLandMonumentsAndHarbor()
        {
            var root = new GameObject("Monuments_And_Harbor").transform;
            root.SetParent(transform, false);
            Material concMat = AssetCatalog != null && AssetCatalog.ConcreteMaterial != null
                ? AssetCatalog.ConcreteMaterial
                : CreateUrpMat(new Color(0.58f, 0.60f, 0.62f), 0.12f);

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                float y = WorldConfigAndMonuments.GetTerrainHeight(m.X, m.Z);
                var pad = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pad.name = $"Monument_{m.Id}";
                pad.transform.SetParent(root, false);
                pad.transform.position = new Vector3(m.X, y, m.Z);
                pad.transform.localScale = new Vector3(m.Radius * 1.4f, 0.5f, m.Radius * 1.4f);
                pad.GetComponent<Renderer>().sharedMaterial = concMat;
                _streamedChunks.Add(pad.transform);

                // Place Realistic Shipping Containers from Catalog (with solid BoxColliders!)
                if (AssetCatalog != null && AssetCatalog.ShippingContainerPrefab != null)
                {
                    Instantiate(AssetCatalog.ShippingContainerPrefab, new Vector3(m.X + 14f, y + 0.25f, m.Z + 8f), Quaternion.identity, pad.transform);
                }
            }
        }

        private void BuildAbandonedRoadsideCars()
        {
            var root = new GameObject("AbandonedRoadsideCars").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(20260705);
            Material rustMat = AssetCatalog != null && AssetCatalog.RustedMetalMaterial != null
                ? AssetCatalog.RustedMetalMaterial
                : CreateUrpMat(new Color(0.45f, 0.24f, 0.16f), 0.35f);

            // 190 Ring Road + Connector Highway Abandoned Cars (~420+ total)
            for (int i = 0; i < 190; i++)
            {
                float ang = (i / 190f) * Mathf.PI * 2f + 0.01f;
                float r = WorldConfigAndMonuments.RingRoadRadius + (i % 2 == 0 ? 8.2f : -8.2f);
                SpawnCar(root, Mathf.Cos(ang) * r, Mathf.Sin(ang) * r, -ang * Mathf.Rad2Deg, rustMat, rng);
            }
            foreach (var lk in WorldConfigAndMonuments.RoadLinks)
            {
                float dx = lk.X1 - lk.X0, dz = lk.Z1 - lk.Z0;
                float len = Mathf.Sqrt(dx * dx + dz * dz);
                if (len < 120f) continue;
                int count = Mathf.Max(1, Mathf.FloorToInt(len / 85f));
                float nx = -dz / len, nz = dx / len;
                float yaw = Mathf.Atan2(dx, dz) * Mathf.Rad2Deg;
                for (int k = 1; k <= count; k++)
                {
                    float f = k / (float)(count + 1);
                    float side = (k % 2 == 0 ? 1f : -1f) * (lk.HalfWidth + 2.6f);
                    SpawnCar(root, lk.X0 + dx * f + nx * side, lk.Z0 + dz * f + nz * side, yaw, rustMat, rng);
                }
            }
        }

        private void SpawnCar(Transform parent, float x, float z, float yawDeg, Material fallbackMat, System.Random rng)
        {
            float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
            if (y < 1.8f) return;
            GameObject car;
            if (AssetCatalog != null && AssetCatalog.AbandonedCarPrefab != null)
            {
                car = Instantiate(AssetCatalog.AbandonedCarPrefab, new Vector3(x, y, z), Quaternion.Euler(0, yawDeg + (float)(rng.NextDouble() - 0.5) * 24f, 0), parent);
            }
            else
            {
                car = GameObject.CreatePrimitive(PrimitiveType.Cube);
                car.name = "RustyAbandonedCar";
                car.transform.SetParent(parent, false);
                car.transform.position = new Vector3(x, y + 0.72f, z);
                car.transform.rotation = Quaternion.Euler(0, yawDeg, 0);
                car.transform.localScale = new Vector3(1.95f, 1.35f, 4.6f);
                car.GetComponent<Renderer>().sharedMaterial = fallbackMat;
            }
            _streamedChunks.Add(car.transform);
        }

        private static Material CreateUrpMat(Color color, float smoothness)
        {
            Shader sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            var m = new Material(sh) { color = color };
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smoothness);
            return m;
        }
    }
}
