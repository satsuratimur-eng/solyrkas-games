using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.AI;

namespace RustIsland.Core
{
    /// <summary>
    /// High-Poly Sculpted Procedural Island Generator for Unity 6 URP Ultra:
    /// - 4-Biome Normal-Mapped PBR Terrain (Grass, Sand, Cliff Rock, Snow)
    /// - Normal-Mapped Asphalt Highway Network (Ring Road + 16 Monument Links) with Yellow Stripes
    /// - Sculpted 6-Tier Conifer Pines, Sculpted Jagged Boulders/Metal/Sulfur Ore, Contoured 3D Sedans
    /// - GPU-Instanced 3D Curved Grass Tufts around the player (casting & receiving real shadows!)
    /// - Real Imported .GLB Scientists & Heavy Armored Scientists patrolling Monuments & Roads
    /// </summary>
    public class ProceduralIslandGenerator : MonoBehaviour
    {
        public RealisticAssetCatalog AssetCatalog;
        public Transform PlayerTransform;
        public float ChunkStreamRadius = 680f;

        private readonly List<Transform> _streamedChunks = new List<Transform>();
        private Vector3 _lastStreamPos = new Vector3(1e9f, 0, 1e9f);

        // GPU-Instanced 3D Grass Ring around Player (zero blocky ground!)
        private Mesh _grassMesh;
        private Material _grassMat;
        private readonly List<Matrix4x4[]> _grassBatches = new List<Matrix4x4[]>();
        private Vector3 _lastGrassOrigin = new Vector3(1e9f, 0, 1e9f);

        private void Start()
        {
            BuildConnectedHighways();
            BuildLandMonumentsAndHarbor();
            BuildAbandonedRoadsideCars();
            BuildLushForestsAndRocks();
            SpawnRealGLBScientists();

            _grassMesh = UltraPBRTexturesAndMeshes.GetSculptedGrassTuftMesh();
            _grassMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("grass", new Color(1.08f, 1.16f, 0.96f), 0.14f, 0f, 1f);
            _grassMat.enableInstancing = true;
        }

        private void Update()
        {
            if (PlayerTransform == null) return;

            // Stream world chunks smoothly
            if (Vector3.Distance(PlayerTransform.position, _lastStreamPos) >= 16f)
            {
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

            // Rebuild lush 3D grass ring whenever player moves 24m
            Vector3 p = PlayerTransform.position;
            if ((new Vector2(p.x - _lastGrassOrigin.x, p.z - _lastGrassOrigin.z)).sqrMagnitude > 24f * 24f)
            {
                _lastGrassOrigin = p;
                RebuildLocalGrassBatches(p);
            }

            // Render thousands of 3D grass tufts via RTX GPU Instancing (with shadows!)
            if (_grassMesh != null && _grassMat != null)
            {
                for (int i = 0; i < _grassBatches.Count; i++)
                {
                    Graphics.DrawMeshInstanced(_grassMesh, 0, _grassMat, _grassBatches[i], _grassBatches[i].Length,
                        null, ShadowCastingMode.On, true);
                }
            }
        }

        private void RebuildLocalGrassBatches(Vector3 center)
        {
            _grassBatches.Clear();
            var list = new List<Matrix4x4>(2048);
            float snapX = Mathf.Floor(center.x / 4f) * 4f;
            float snapZ = Mathf.Floor(center.z / 4f) * 4f;

            for (int gx = -26; gx <= 26; gx++)
            {
                for (int gz = -26; gz <= 26; gz++)
                {
                    float wx = snapX + gx * 3.4f;
                    float wz = snapZ + gz * 3.4f;
                    int h = (int)(wx * 73856093) ^ (int)(wz * 19349663);
                    float jx = ((h & 255) / 255f - 0.5f) * 2.8f;
                    float jz = (((h >> 8) & 255) / 255f - 0.5f) * 2.8f;
                    wx += jx; wz += jz;

                    float y = WorldConfigAndMonuments.GetTerrainHeight(wx, wz);
                    if (y < 4.5f) continue; // keep beach sand clear
                    if (WorldConfigAndMonuments.DistToRoadNetwork(wx, wz) < 8.5f) continue;

                    float yaw = ((h >> 16) & 255) / 255f * 360f;
                    float sc = 0.85f + (((h >> 24) & 63) / 63f) * 0.65f;
                    list.Add(Matrix4x4.TRS(new Vector3(wx, y - 0.04f, wz), Quaternion.Euler(0f, yaw, 0f), new Vector3(sc, sc, sc)));
                    if (list.Count >= 1000)
                    {
                        _grassBatches.Add(list.ToArray());
                        list.Clear();
                    }
                }
            }
            if (list.Count > 0) _grassBatches.Add(list.ToArray());
        }

        public static Terrain BuildUnityTerrain(Transform parent)
        {
            const int res = 513;
            var td = new TerrainData
            {
                heightmapResolution = res,
                alphamapResolution = 512,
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
            var terrain = tObj.GetComponent<Terrain>();
            terrain.shadowCastingMode = ShadowCastingMode.TwoSided;
            terrain.heightmapPixelError = 2f; // Ultra sharp terrain silhouette!
            return terrain;
        }

        public static void Paint4BiomeSplatmap(TerrainData td)
        {
            int amRes = td.alphamapResolution;
            float[,,] alpha = new float[amRes, amRes, 4]; // 0=Grass, 1=Sand, 2=CliffRock, 3=Snow
            float half = WorldConfigAndMonuments.IslandSize * 0.5f;

            for (int iz = 0; iz < amRes; iz++)
            {
                float nz = iz / (float)(amRes - 1);
                float wz = -half + nz * WorldConfigAndMonuments.IslandSize;
                for (int ix = 0; ix < amRes; ix++)
                {
                    float nx = ix / (float)(amRes - 1);
                    float wx = -half + nx * WorldConfigAndMonuments.IslandSize;

                    float h = WorldConfigAndMonuments.GetTerrainHeight(wx, wz);
                    float steep = td.GetSteepness(nx, nz);
                    var biome = WorldConfigAndMonuments.GetBiomeAt(wx, wz);
                    float roadD = WorldConfigAndMonuments.DistToRoadNetwork(wx, wz);

                    float wSand = Mathf.Clamp01((5.4f - h) / 3.2f);
                    if (biome == BiomeType.Desert && h > 4f) wSand = Mathf.Max(wSand, 0.72f);

                    float wRock = Mathf.Clamp01((steep - 16f) / 18f);
                    if (roadD < 12f) wRock = Mathf.Max(wRock, Mathf.Clamp01((12f - roadD) / 5f) * 0.85f);

                    float wSnow = (biome == BiomeType.Snow && h > 5.5f) ? Mathf.Clamp01((h - 5.5f) / 6f) : 0f;
                    float wGrass = Mathf.Clamp01(1f - Mathf.Max(wSand, Mathf.Max(wRock, wSnow)));

                    float sum = wGrass + wSand + wRock + wSnow + 0.0001f;
                    alpha[iz, ix, 0] = wGrass / sum;
                    alpha[iz, ix, 1] = wSand / sum;
                    alpha[iz, ix, 2] = wRock / sum;
                    alpha[iz, ix, 3] = wSnow / sum;
                }
            }
            td.SetAlphamaps(0, 0, alpha);
        }

        private void BuildConnectedHighways()
        {
            var roadRoot = new GameObject("AsphaltHighways").transform;
            roadRoot.SetParent(transform, false);
            Material roadMat = AssetCatalog != null && AssetCatalog.AsphaltHighwayMaterial != null
                ? AssetCatalog.AsphaltHighwayMaterial
                : UltraPBRTexturesAndMeshes.GetPBRMaterial("asphalt", Color.white, 0.22f, 0f, 1f);

            const int ringSegs = 120;
            for (int c = 0; c < ringSegs; c++)
            {
                var pts = new Vector3[11];
                for (int s = 0; s <= 10; s++)
                {
                    float ang = ((c * 10 + s) / (float)(ringSegs * 10)) * Mathf.PI * 2f;
                    float px = Mathf.Cos(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    float pz = Mathf.Sin(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.16f, pz);
                }
                CreateRoadRibbonMesh(roadRoot, $"RingRoad_{c}", pts, 6.2f, roadMat);
            }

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
                        pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.16f, pz);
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
            mr.shadowCastingMode = ShadowCastingMode.Off;
            mr.receiveShadows = true;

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
                lp.y = Mathf.Max(WorldConfigAndMonuments.GetTerrainHeight(lp.x, lp.z), p.y - 0.10f) + 0.16f;
                rp.y = Mathf.Max(WorldConfigAndMonuments.GetTerrainHeight(rp.x, rp.z), p.y - 0.10f) + 0.16f;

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
            mesh.RecalculateTangents();
            mesh.RecalculateBounds();
            mf.sharedMesh = mesh;
            go.transform.position = Vector3.zero;
            _streamedChunks.Add(go.transform);
        }

        private void BuildLandMonumentsAndHarbor()
        {
            var root = new GameObject("Monuments_And_Harbor").transform;
            root.SetParent(transform, false);
            Material concMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", Color.white, 0.18f, 0f, 3f);
            Material steelMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.52f, 0.72f, 2f);
            Material redSteel = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.84f, 0.22f, 0.16f), 0.45f, 0.55f, 2f);
            Material blueCont = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.18f, 0.42f, 0.68f), 0.42f, 0.52f, 2f);
            Material safeMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.62f, 0.76f, 0.64f), 0.22f, 0f, 2f);
            Material glassMat = new Material(UltraPBRTexturesAndMeshes.LitShader) { color = new Color(0.28f, 0.48f, 0.62f, 0.85f) };
            if (glassMat.HasProperty("_Smoothness")) glassMat.SetFloat("_Smoothness", 0.96f);
            if (glassMat.HasProperty("_Metallic")) glassMat.SetFloat("_Metallic", 0.45f);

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
                    top.GetComponent<Renderer>().sharedMaterial = redSteel;
                }
                else if (m.Id == "harbor")
                {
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
                        crane.GetComponent<Renderer>().sharedMaterial = redSteel;
                        var boom = GameObject.CreatePrimitive(PrimitiveType.Cube);
                        boom.transform.SetParent(monGo.transform, false);
                        boom.transform.localPosition = new Vector3(74f, 23f, ci * 16f);
                        boom.transform.localScale = new Vector3(38f, 2.4f, 3.2f);
                        boom.GetComponent<Renderer>().sharedMaterial = redSteel;
                    }
                }
                else
                {
                    var bldg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    bldg.transform.SetParent(monGo.transform, false);
                    bldg.transform.localPosition = new Vector3(0f, 4.8f, 0f);
                    bldg.transform.localScale = new Vector3(18f, 9f, 14f);
                    bldg.GetComponent<Renderer>().sharedMaterial = concMat;
                    var roof = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    roof.transform.SetParent(monGo.transform, false);
                    roof.transform.localPosition = new Vector3(0f, 9.6f, 0f);
                    roof.transform.localScale = new Vector3(19.6f, 0.7f, 15.6f);
                    roof.GetComponent<Renderer>().sharedMaterial = steelMat;
                    var win = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    win.transform.SetParent(monGo.transform, false);
                    win.transform.localPosition = new Vector3(0f, 5.2f, 7.08f);
                    win.transform.localScale = new Vector3(11f, 2.4f, 0.12f);
                    win.GetComponent<Renderer>().sharedMaterial = glassMat;
                }

                // Corrugated Shipping Containers
                for (int ci = 0; ci < 2; ci++)
                {
                    var cont = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    cont.transform.SetParent(monGo.transform, false);
                    cont.transform.localPosition = new Vector3(14f + ci * 4.5f, 1.8f, 9f);
                    cont.transform.localScale = new Vector3(2.8f, 2.9f, 7.2f);
                    cont.GetComponent<Renderer>().sharedMaterial = ci == 0 ? redSteel : blueCont;
                }

                UltraPBRTexturesAndMeshes.ForceAllShadows(monGo);
                _streamedChunks.Add(monGo.transform);
            }

            // Outpost Safe Zone Compound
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
            UltraPBRTexturesAndMeshes.ForceAllShadows(outpost);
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
                leg.GetComponent<Renderer>().sharedMaterial = redSteel;
            }
            UltraPBRTexturesAndMeshes.ForceAllShadows(rig);
            _streamedChunks.Add(rig.transform);
        }

        private void BuildAbandonedRoadsideCars()
        {
            var root = new GameObject("AbandonedRoadsideCars").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(20260705);
            Mesh carMesh = UltraPBRTexturesAndMeshes.GetSculptedCarChassisMesh();
            Material[] carMats = {
                UltraPBRTexturesAndMeshes.GetPBRMaterial("rust_car", new Color(0.95f, 0.85f, 0.80f), 0.36f, 0.42f, 1.5f),
                UltraPBRTexturesAndMeshes.GetPBRMaterial("rust_car", new Color(0.65f, 0.82f, 0.92f), 0.44f, 0.48f, 1.5f),
                UltraPBRTexturesAndMeshes.GetPBRMaterial("rust_car", new Color(0.75f, 0.85f, 0.65f), 0.38f, 0.40f, 1.5f)
            };
            Material tireMat = new Material(UltraPBRTexturesAndMeshes.LitShader) { color = new Color(0.08f, 0.09f, 0.10f) };
            if (tireMat.HasProperty("_Smoothness")) tireMat.SetFloat("_Smoothness", 0.18f);
            Material rimMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.78f, 0.88f, 1f);

            // Showcase rusted sedan right near spawn so player immediately sees contoured car + shadows!
            SpawnCar(root, 18f, 3392f, 32f, carMesh, carMats[1], tireMat, rimMat, rng);

            for (int i = 0; i < 190; i++)
            {
                float ang = (i / 190f) * Mathf.PI * 2f + 0.01f;
                float r = WorldConfigAndMonuments.RingRoadRadius + (i % 2 == 0 ? 8.2f : -8.2f);
                SpawnCar(root, Mathf.Cos(ang) * r, Mathf.Sin(ang) * r, -ang * Mathf.Rad2Deg, carMesh, carMats[i % carMats.Length], tireMat, rimMat, rng);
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
                    SpawnCar(root, lk.X0 + dx * f + nx * side, lk.Z0 + dz * f + nz * side, yaw, carMesh, carMats[k % carMats.Length], tireMat, rimMat, rng);
                }
            }
        }

        private void SpawnCar(Transform parent, float x, float z, float yawDeg, Mesh chassisMesh, Material bodyMat, Material tireMat, Material rimMat, System.Random rng)
        {
            float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
            if (y < 1.6f) return;

            var car = new GameObject("SculptedAbandonedCar");
            car.transform.SetParent(parent, false);
            car.transform.position = new Vector3(x, y - 0.04f, z);
            car.transform.rotation = Quaternion.Euler(0f, yawDeg + (float)(rng.NextDouble() - 0.5) * 18f, 0f);

            var body = new GameObject("SedanBody");
            body.transform.SetParent(car.transform, false);
            body.AddComponent<MeshFilter>().sharedMesh = chassisMesh;
            body.AddComponent<MeshRenderer>().sharedMaterial = bodyMat;
            var bc = body.AddComponent<BoxCollider>();
            bc.center = new Vector3(0f, 0.85f, 0f);
            bc.size = new Vector3(1.86f, 1.25f, 4.45f);

            for (int wx = -1; wx <= 1; wx += 2)
            for (int wz = -1; wz <= 1; wz += 2)
            {
                var w = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(w.GetComponent<Collider>());
                w.transform.SetParent(car.transform, false);
                w.transform.localPosition = new Vector3(wx * 0.90f, 0.36f, wz * 1.38f);
                w.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                w.transform.localScale = new Vector3(0.72f, 0.14f, 0.72f);
                w.GetComponent<Renderer>().sharedMaterial = tireMat;

                var hub = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                Destroy(hub.GetComponent<Collider>());
                hub.transform.SetParent(w.transform, false);
                hub.transform.localScale = new Vector3(0.56f, 1.06f, 0.56f);
                hub.GetComponent<Renderer>().sharedMaterial = rimMat;
            }

            UltraPBRTexturesAndMeshes.ForceAllShadows(car);
            _streamedChunks.Add(car.transform);
        }

        private void BuildLushForestsAndRocks()
        {
            var root = new GameObject("Forests_And_ResourceNodes").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(90210);

            Mesh trunkMesh  = UltraPBRTexturesAndMeshes.GetSculptedConiferTrunkMesh();
            Mesh canopyMesh = UltraPBRTexturesAndMeshes.GetSculptedConiferCanopyMesh();
            Material barkMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", Color.white, 0.12f, 0f, 1f);
            Material pineMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("pine", Color.white, 0.16f, 0f, 2f);
            Material rockMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("rock", Color.white, 0.24f, 0.06f, 2f);
            Material metalMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("metal_ore", Color.white, 0.42f, 0.48f, 2f);
            Material sulfMat  = UltraPBRTexturesAndMeshes.GetPBRMaterial("sulfur_ore", Color.white, 0.32f, 0.15f, 2f);

            Mesh[] boulderVariants = {
                UltraPBRTexturesAndMeshes.GetSculptedBoulderMesh(0),
                UltraPBRTexturesAndMeshes.GetSculptedBoulderMesh(1),
                UltraPBRTexturesAndMeshes.GetSculptedBoulderMesh(2)
            };

            // 1,100 sculpted 6-tier conifers (with rich concentration around spawn!)
            for (int i = 0; i < 1100; i++)
            {
                float x, z;
                if (i < 210)
                {
                    float a = (float)(rng.NextDouble() * Mathf.PI * 2.0);
                    float d = 14f + (float)rng.NextDouble() * 340f;
                    x = Mathf.Cos(a) * d;
                    z = 3420f + Mathf.Sin(a) * d;
                }
                else
                {
                    x = (float)(rng.NextDouble() * 7200.0 - 3600.0);
                    z = (float)(rng.NextDouble() * 7200.0 - 3600.0);
                }

                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.6f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 12f) continue;

                var tree = new GameObject($"PineTree_{i}");
                tree.transform.SetParent(root, false);
                tree.transform.position = new Vector3(x, y - 0.15f, z);
                tree.transform.rotation = Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f);
                float sc = 0.85f + (float)rng.NextDouble() * 0.70f;
                tree.transform.localScale = Vector3.one * sc;

                var trunk = new GameObject("Trunk");
                trunk.transform.SetParent(tree.transform, false);
                trunk.AddComponent<MeshFilter>().sharedMesh = trunkMesh;
                trunk.AddComponent<MeshRenderer>().sharedMaterial = barkMat;
                var cc = trunk.AddComponent<CapsuleCollider>();
                cc.center = new Vector3(0f, 5f, 0f);
                cc.radius = 0.55f;
                cc.height = 10f;

                var canopy = new GameObject("Canopy");
                canopy.transform.SetParent(tree.transform, false);
                canopy.AddComponent<MeshFilter>().sharedMesh = canopyMesh;
                canopy.AddComponent<MeshRenderer>().sharedMaterial = pineMat;

                UltraPBRTexturesAndMeshes.ForceAllShadows(tree);
                _streamedChunks.Add(tree.transform);
            }

            // 420 sculpted jagged stone / metal / sulfur boulders
            for (int i = 0; i < 420; i++)
            {
                float x = i < 65 ? (float)(rng.NextDouble() * 440.0 - 220.0) : (float)(rng.NextDouble() * 7000.0 - 3500.0);
                float z = i < 65 ? 3420f + (float)(rng.NextDouble() * 440.0 - 220.0) : (float)(rng.NextDouble() * 7000.0 - 3500.0);
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 1.5f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 10f) continue;

                var rock = new GameObject($"ResourceRock_{i}");
                rock.transform.SetParent(root, false);
                rock.transform.position = new Vector3(x, y + 0.35f, z);
                rock.transform.rotation = Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f);
                float sc = 0.95f + (float)rng.NextDouble() * 0.85f;
                rock.transform.localScale = Vector3.one * sc;
                rock.AddComponent<MeshFilter>().sharedMesh = boulderVariants[i % boulderVariants.Length];
                var rr = rock.AddComponent<MeshRenderer>();
                rr.sharedMaterial = (i % 5 == 0) ? sulfMat : ((i % 3 == 0) ? metalMat : rockMat);
                rock.AddComponent<SphereCollider>().radius = 1.05f;

                UltraPBRTexturesAndMeshes.ForceAllShadows(rock);
                _streamedChunks.Add(rock.transform);
            }
        }

        private void SpawnRealGLBScientists()
        {
            var root = new GameObject("RealGLB_Scientists").transform;
            root.SetParent(transform, false);
            var sciPrefab   = Resources.Load<GameObject>("Models/rust_scientist");
            var heavyPrefab = Resources.Load<GameObject>("Models/rust_raider") ?? sciPrefab;
            if (sciPrefab == null) return;

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                if (!m.HasScientists) continue;
                for (int k = 0; k < 2; k++)
                {
                    float sx = m.X + (k == 0 ? 12f : -14f);
                    float sz = m.Z + (k == 0 ? 10f : -12f);
                    float sy = WorldConfigAndMonuments.GetTerrainHeight(sx, sz);
                    var bot = Instantiate(sciPrefab, new Vector3(sx, sy, sz), Quaternion.identity, root);
                    bot.name = $"Scientist_{m.Id}_{k}";
                    bot.AddComponent<CapsuleCollider>().center = new Vector3(0, 0.9f, 0);
                    var ai = bot.AddComponent<ScientistAI>();
                    ai.Tier = ScientistTier.RegularRadtown;
                    ai.MonumentName = m.Name;
                    UltraPBRTexturesAndMeshes.ForceAllShadows(bot);
                    _streamedChunks.Add(bot.transform);
                }
            }

            // Heavy Armored Scientist patrolling Oil Rig
            if (heavyPrefab != null)
            {
                var hBot = Instantiate(heavyPrefab, new Vector3(WorldConfigAndMonuments.OilRigCenter.x, 11.2f, WorldConfigAndMonuments.OilRigCenter.z), Quaternion.identity, root);
                hBot.name = "HeavyArmoredScientist_OilRig";
                hBot.AddComponent<CapsuleCollider>().center = new Vector3(0, 0.9f, 0);
                var ai = hBot.AddComponent<ScientistAI>();
                ai.Tier = ScientistTier.HeavyOilRig;
                ai.MonumentName = "Нефтянка";
                UltraPBRTexturesAndMeshes.ForceAllShadows(hBot);
                _streamedChunks.Add(hBot.transform);
            }
        }
    }
}
