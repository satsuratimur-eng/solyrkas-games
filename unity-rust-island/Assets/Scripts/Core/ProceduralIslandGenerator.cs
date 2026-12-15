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
            BuildLushForestsAndRocks();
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
                : CreateUrpMat(new Color(0.56f, 0.58f, 0.60f), 0.12f);
            Material steelMat = CreateUrpMat(new Color(0.28f, 0.31f, 0.35f), 0.45f);
            Material redMat   = CreateUrpMat(new Color(0.76f, 0.18f, 0.14f), 0.35f);
            Material safeMat  = CreateUrpMat(new Color(0.22f, 0.48f, 0.28f), 0.20f);
            Material glassMat = CreateUrpMat(new Color(0.45f, 0.72f, 0.88f, 0.65f), 0.90f);

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                float y = WorldConfigAndMonuments.GetTerrainHeight(m.X, m.Z);
                var monGo = new GameObject($"Monument_{m.Id}");
                monGo.transform.SetParent(root, false);
                monGo.transform.position = new Vector3(m.X, y, m.Z);

                var pad = GameObject.CreatePrimitive(PrimitiveType.Cube);
                pad.name = "ConcretePad";
                pad.transform.SetParent(monGo.transform, false);
                pad.transform.localScale = new Vector3(m.Radius * 1.4f, 0.6f, m.Radius * 1.4f);
                pad.GetComponent<Renderer>().sharedMaterial = concMat;

                if (m.Id == "dome")
                {
                    var dome = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    dome.transform.SetParent(monGo.transform, false);
                    dome.transform.localPosition = new Vector3(0f, 16f, 0f);
                    dome.transform.localScale = new Vector3(36f, 32f, 36f);
                    dome.GetComponent<Renderer>().sharedMaterial = steelMat;
                }
                else if (m.Id == "lighthouse")
                {
                    var tower = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    tower.transform.SetParent(monGo.transform, false);
                    tower.transform.localPosition = new Vector3(0f, 16f, 0f);
                    tower.transform.localScale = new Vector3(6.5f, 16f, 6.5f);
                    tower.GetComponent<Renderer>().sharedMaterial = concMat;
                    var top = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    top.transform.SetParent(monGo.transform, false);
                    top.transform.localPosition = new Vector3(0f, 33f, 0f);
                    top.transform.localScale = new Vector3(5.2f, 4.2f, 5.2f);
                    top.GetComponent<Renderer>().sharedMaterial = redMat;
                }
                else if (m.Id == "harbor")
                {
                    // Harbor Pier + Two 24m Gantry Cranes
                    var pier = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    pier.transform.SetParent(monGo.transform, false);
                    pier.transform.localPosition = new Vector3(45f, 2.2f, 0f);
                    pier.transform.localScale = new Vector3(70f, 4.4f, 48f);
                    pier.GetComponent<Renderer>().sharedMaterial = concMat;
                    for (int ci = -1; ci <= 1; ci += 2)
                    {
                        var crane = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        crane.transform.SetParent(monGo.transform, false);
                        crane.transform.localPosition = new Vector3(58f, 14f, ci * 16f);
                        crane.transform.localScale = new Vector3(4f, 24f, 5f);
                        crane.GetComponent<Renderer>().sharedMaterial = redMat;
                        var boom = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        boom.transform.SetParent(monGo.transform, false);
                        boom.transform.localPosition = new Vector3(74f, 23f, ci * 16f);
                        boom.transform.localScale = new Vector3(38f, 2.4f, 3.2f);
                        boom.GetComponent<Renderer>().sharedMaterial = redMat;
                    }
                }
                else
                {
                    // Multi-part Industrial Building (walls + roof + glass windows)
                    var bldg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    bldg.transform.SetParent(monGo.transform, false);
                    bldg.transform.localPosition = new Vector3(0f, 4.8f, 0f);
                    bldg.transform.localScale = new Vector3(18f, 9f, 14f);
                    bldg.GetComponent<Renderer>().sharedMaterial = concMat;
                    var roof = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    roof.transform.SetParent(monGo.transform, false);
                    roof.transform.localPosition = new Vector3(0f, 9.6f, 0f);
                    roof.transform.localScale = new Vector3(19.4f, 0.7f, 15.4f);
                    roof.GetComponent<Renderer>().sharedMaterial = steelMat;
                    var win = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    win.transform.SetParent(monGo.transform, false);
                    win.transform.localPosition = new Vector3(0f, 5.2f, 7.08f);
                    win.transform.localScale = new Vector3(11f, 2.4f, 0.12f);
                    win.GetComponent<Renderer>().sharedMaterial = glassMat;
                }

                if (AssetCatalog != null && AssetCatalog.ShippingContainerPrefab != null)
                {
                    Instantiate(AssetCatalog.ShippingContainerPrefab, new Vector3(m.X + 14f, y + 0.3f, m.Z + 8f), Quaternion.identity, monGo.transform);
                }
                _streamedChunks.Add(monGo.transform);
            }

            // Outpost Safe Zone Compound (Peaceful City)
            float oy = WorldConfigAndMonuments.GetTerrainHeight(WorldConfigAndMonuments.OutpostCenter.x, WorldConfigAndMonuments.OutpostCenter.z);
            var outpost = new GameObject("Outpost_SafeZone");
            outpost.transform.SetParent(root, false);
            outpost.transform.position = new Vector3(WorldConfigAndMonuments.OutpostCenter.x, oy, WorldConfigAndMonuments.OutpostCenter.z);
            var oPad = GameObject.CreatePrimitive(PrimitiveType.Cube);
            oPad.transform.SetParent(outpost.transform, false);
            oPad.transform.localScale = new Vector3(72f, 0.6f, 72f);
            oPad.GetComponent<Renderer>().sharedMaterial = concMat;
            for (int bi = 0; bi < 4; bi++)
            {
                float a = bi * Mathf.PI * 0.5f + 0.4f;
                var house = GameObject.CreatePrimitive(PrimitiveType.Cube);
                house.transform.SetParent(outpost.transform, false);
                house.transform.localPosition = new Vector3(Mathf.Cos(a) * 20f, 3.8f, Mathf.Sin(a) * 20f);
                house.transform.localScale = new Vector3(12f, 7f, 10f);
                house.GetComponent<Renderer>().sharedMaterial = safeMat;
            }
            _streamedChunks.Add(outpost.transform);

            // Offshore Oil Rig Platform
            var rig = new GameObject("Offshore_OilRig");
            rig.transform.SetParent(root, false);
            rig.transform.position = new Vector3(WorldConfigAndMonuments.OilRigCenter.x, 10f, WorldConfigAndMonuments.OilRigCenter.z);
            var deck = GameObject.CreatePrimitive(PrimitiveType.Cube);
            deck.transform.SetParent(rig.transform, false);
            deck.transform.localScale = new Vector3(44f, 2f, 44f);
            deck.GetComponent<Renderer>().sharedMaterial = steelMat;
            for (int lx = -1; lx <= 1; lx += 2)
            for (int lz = -1; lz <= 1; lz += 2)
            {
                var leg = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                leg.transform.SetParent(rig.transform, false);
                leg.transform.localPosition = new Vector3(lx * 18f, -10f, lz * 18f);
                leg.transform.localScale = new Vector3(3.2f, 10f, 3.2f);
                leg.GetComponent<Renderer>().sharedMaterial = redMat;
            }
            _streamedChunks.Add(rig.transform);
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
                car = new GameObject("RustyAbandonedCar");
                car.transform.SetParent(parent, false);
                car.transform.position = new Vector3(x, y, z);
                car.transform.rotation = Quaternion.Euler(0, yawDeg + (float)(rng.NextDouble() - 0.5) * 18f, 0);

                var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
                body.transform.SetParent(car.transform, false);
                body.transform.localPosition = new Vector3(0f, 0.58f, 0f);
                body.transform.localScale = new Vector3(1.92f, 0.68f, 4.55f);
                body.GetComponent<Renderer>().sharedMaterial = fallbackMat;

                var cabin = GameObject.CreatePrimitive(PrimitiveType.Cube);
                cabin.transform.SetParent(car.transform, false);
                cabin.transform.localPosition = new Vector3(0f, 1.15f, -0.22f);
                cabin.transform.localScale = new Vector3(1.68f, 0.58f, 2.25f);
                cabin.GetComponent<Renderer>().sharedMaterial = fallbackMat;
                Destroy(cabin.GetComponent<Collider>());

                Material tireMat = CreateUrpMat(new Color(0.08f, 0.09f, 0.10f), 0.12f);
                for (int wx = -1; wx <= 1; wx += 2)
                for (int wz = -1; wz <= 1; wz += 2)
                {
                    var w = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    w.transform.SetParent(car.transform, false);
                    w.transform.localPosition = new Vector3(wx * 0.94f, 0.34f, wz * 1.42f);
                    w.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                    w.transform.localScale = new Vector3(0.68f, 0.16f, 0.68f);
                    w.GetComponent<Renderer>().sharedMaterial = tireMat;
                    Destroy(w.GetComponent<Collider>());
                }
            }
            _streamedChunks.Add(car.transform);
        }

        private void BuildLushForestsAndRocks()
        {
            var root = new GameObject("Forests_And_ResourceNodes").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(90210);
            Material barkMat = CreateUrpMat(new Color(0.30f, 0.20f, 0.12f), 0.08f);
            Material pineMat = CreateUrpMat(new Color(0.11f, 0.28f, 0.12f), 0.10f);
            Material rockMat = CreateUrpMat(new Color(0.48f, 0.50f, 0.52f), 0.18f);

            // Spawn 950 trees & 320 resource boulders clustered around spawn & across the island
            for (int i = 0; i < 950; i++)
            {
                float x, z;
                if (i < 160)
                {
                    // Rich forest right around the beach spawn (0, 3420)
                    float a = (float)(rng.NextDouble() * Mathf.PI * 2.0);
                    float d = 18f + (float)rng.NextDouble() * 320f;
                    x = Mathf.Cos(a) * d;
                    z = 3420f + Mathf.Sin(a) * d;
                }
                else
                {
                    x = (float)(rng.NextDouble() * 7200.0 - 3600.0);
                    z = (float)(rng.NextDouble() * 7200.0 - 3600.0);
                }

                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.2f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 12f) continue;

                var tree = new GameObject($"PineTree_{i}");
                tree.transform.SetParent(root, false);
                tree.transform.position = new Vector3(x, y, z);
                float sc = 0.85f + (float)rng.NextDouble() * 0.65f;
                tree.transform.localScale = Vector3.one * sc;

                var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                trunk.transform.SetParent(tree.transform, false);
                trunk.transform.localPosition = new Vector3(0f, 3.2f, 0f);
                trunk.transform.localScale = new Vector3(0.55f, 3.2f, 0.55f);
                trunk.GetComponent<Renderer>().sharedMaterial = barkMat;

                for (int tier = 0; tier < 4; tier++)
                {
                    var crown = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    crown.transform.SetParent(tree.transform, false);
                    float r = 2.8f - tier * 0.55f;
                    crown.transform.localPosition = new Vector3(0f, 4.4f + tier * 1.45f, 0f);
                    crown.transform.localScale = new Vector3(r * 1.6f, 1.55f, r * 1.6f);
                    crown.GetComponent<Renderer>().sharedMaterial = pineMat;
                    Destroy(crown.GetComponent<Collider>());
                }
                _streamedChunks.Add(tree.transform);
            }

            for (int i = 0; i < 320; i++)
            {
                float x = i < 45 ? (float)(rng.NextDouble() * 440.0 - 220.0) : (float)(rng.NextDouble() * 7000.0 - 3500.0);
                float z = i < 45 ? 3420f + (float)(rng.NextDouble() * 440.0 - 220.0) : (float)(rng.NextDouble() * 7000.0 - 3500.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 1.5f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 10f) continue;

                var rock = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                rock.name = $"ResourceRock_{i}";
                rock.transform.SetParent(root, false);
                rock.transform.position = new Vector3(x, y + 0.55f, z);
                rock.transform.localScale = new Vector3(2.4f, 1.5f, 2.1f) * (0.75f + (float)rng.NextDouble() * 0.65f);
                rock.GetComponent<Renderer>().sharedMaterial = rockMat;
                _streamedChunks.Add(rock.transform);
            }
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
