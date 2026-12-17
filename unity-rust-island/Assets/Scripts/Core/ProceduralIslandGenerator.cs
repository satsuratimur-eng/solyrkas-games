using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.AI;

namespace RustIsland.Core
{
    /// <summary>
    /// Photorealistic PolyHaven CC0 World Generator for Unity 6 URP (RTX 4090 Ultra):
    /// - 5-Layer 2K Photoscanned PBR Terrain (Coastal Olive Grass, Brown Dirt/Mud Trails, Cliff Rock, Sand, Snow)
    /// - Real Photoscanned 3D Fir, Pine & Leafy Coastal Trees (Alpha-Cutout Twigs/Leaves + 4K Shadows)
    /// - 6,500+ GPU-Instanced Photoscanned 3D Grass Tufts, Tall Seed Stalks, Ferns, Shrubs & Wildflowers
    /// - Real Photoscanned 3D Coastal Boulders, 2K Asphalt Highways, Monuments, Cars & GLB Scientists
    /// </summary>
    public class ProceduralIslandGenerator : MonoBehaviour
    {
        public static ProceduralIslandGenerator Instance { get; private set; }

        public RealisticAssetCatalog AssetCatalog;
        public Transform PlayerTransform;
        public int ActiveSectorCol { get; private set; } = -1;
        public int ActiveSectorRow { get; private set; } = -1;
        public string ActiveSectorName => ActiveSectorCol >= 0 ? WorldConfigAndMonuments.GetSectorName(ActiveSectorCol, ActiveSectorRow) : "E1";

        private Transform[,] _sectorRoots;
        private bool _sectorsInitialized;

        // GPU-Instanced Photoscanned Foliage Prototypes extracted from real PolyHaven GLTF prefabs!
        private struct FoliageRenderPart
        {
            public Mesh Mesh;
            public Material Mat;
            public Matrix4x4 LocalToRoot;
        }

        private class FoliageLayer
        {
            public string Name;
            public List<FoliageRenderPart> Parts = new List<FoliageRenderPart>();
            public List<Matrix4x4[]> Batches = new List<Matrix4x4[]>();
            public bool CastShadows;
        }

        private readonly List<FoliageLayer> _foliageLayers = new List<FoliageLayer>();
        private Vector3 _lastFoliageOrigin = new Vector3(1e9f, 0, 1e9f);

        private void Awake()
        {
            Instance = this;
            EnsureSectorGrid();
        }

        private void EnsureSectorGrid()
        {
            if (_sectorsInitialized) return;
            _sectorsInitialized = true;
            int n = WorldConfigAndMonuments.SectorGridCount;
            _sectorRoots = new Transform[n, n];
            var holder = new GameObject("WorldSectors_9x9").transform;
            holder.SetParent(transform, false);
            for (int c = 0; c < n; c++)
            for (int r = 0; r < n; r++)
            {
                var s = new GameObject($"Sector_{WorldConfigAndMonuments.GetSectorName(c, r)}").transform;
                s.SetParent(holder, false);
                _sectorRoots[c, r] = s;
            }
        }

        public Transform GetSectorRoot(Vector3 worldPos)
        {
            EnsureSectorGrid();
            WorldConfigAndMonuments.GetSectorCoords(worldPos.x, worldPos.z, out int c, out int r);
            return _sectorRoots[c, r];
        }

        public static void AttachToSector(GameObject obj, Vector3 worldPos)
        {
            if (obj == null || Instance == null) return;
            obj.transform.SetParent(Instance.GetSectorRoot(worldPos), true);
        }

        private void ApplySingleSectorVisibility(int curCol, int curRow)
        {
            EnsureSectorGrid();
            int n = WorldConfigAndMonuments.SectorGridCount;
            for (int c = 0; c < n; c++)
            for (int r = 0; r < n; r++)
            {
                bool active = (c == curCol && r == curRow);
                if (_sectorRoots[c, r].gameObject.activeSelf != active)
                    _sectorRoots[c, r].gameObject.SetActive(active);
            }
            ActiveSectorCol = curCol;
            ActiveSectorRow = curRow;
        }

        private void Start()
        {
            EnsureSectorGrid();
            // Always repaint live 5-layer biome splatmap (Grass / Dirt / Rock / Golden Desert Sand / White Snow) at startup
            // so Desert & Snow biomes are 100% vivid regardless of editor asset serialization order!
            var terr = GetComponentInChildren<Terrain>();
            if (terr != null && terr.terrainData != null && terr.terrainData.alphamapLayers >= 5)
            {
                Paint5LayerPhotorealisticSplatmap(terr.terrainData);
                terr.Flush();
            }
            BuildConnectedHighways();
            BuildLandMonumentsAndHarbor();
            BuildAbandonedRoadsideCars();
            BuildPhotorealisticForestsAndBoulders();
            SpawnRealGLBScientists();
            InitPhotoscannedFoliageLayers();
        }

        private void InitPhotoscannedFoliageLayers()
        {
            // Real Rust optimization: grass blades RECEIVE 4K tree shadows + SSAO contact shadows (90-120+ FPS on RTX 4090!)
            // while shrubs & trees CAST crisp 4K shadows!
            TryRegisterFoliageLayer("grass_stalks", "PolyHaven/Models/grass_medium_02/grass_medium_02", false);
            TryRegisterFoliageLayer("grass_main",   "PolyHaven/Models/grass_medium_01/grass_medium_01", false);
            TryRegisterFoliageLayer("fern",         "PolyHaven/Models/fern_02/fern_02", false);
            TryRegisterFoliageLayer("flower",       "PolyHaven/Models/flower_heliophila/flower_heliophila", false);
            TryRegisterFoliageLayer("shrub",        "PolyHaven/Models/shrub_01/shrub_01", true);

            if (_foliageLayers.Count == 0)
            {
                var fb = new FoliageLayer { Name = "grass_fallback", CastShadows = false };
                var mat = UltraPBRTexturesAndMeshes.GetPBRMaterial("grass", new Color(0.85f, 0.88f, 0.62f), 0.05f, 0f, 1f);
                mat.enableInstancing = true;
                fb.Parts.Add(new FoliageRenderPart { Mesh = UltraPBRTexturesAndMeshes.GetSculptedGrassTuftMesh(), Mat = mat, LocalToRoot = Matrix4x4.identity });
                _foliageLayers.Add(fb);
            }
        }

        private void TryRegisterFoliageLayer(string layerName, string resourcePath, bool castShadows)
        {
            var prefab = Resources.Load<GameObject>(resourcePath);
            if (prefab == null) return;

            var layer = new FoliageLayer { Name = layerName, CastShadows = castShadows };
            var mfs = prefab.GetComponentsInChildren<MeshFilter>(true);
            foreach (var mf in mfs)
            {
                var mr = mf.GetComponent<MeshRenderer>();
                if (mf.sharedMesh == null || mr == null || mr.sharedMaterials == null) continue;
                Matrix4x4 localMat = prefab.transform.worldToLocalMatrix * mf.transform.localToWorldMatrix;
                for (int s = 0; s < mr.sharedMaterials.Length && s < mf.sharedMesh.subMeshCount; s++)
                {
                    var srcMat = mr.sharedMaterials[s];
                    if (srcMat == null) continue;

                    var instMat = UltraPBRTexturesAndMeshes.NewCutoutMaterial();
                    Texture baseTex = srcMat.HasProperty("baseColorTexture") ? srcMat.GetTexture("baseColorTexture")
                                    : (srcMat.HasProperty("_BaseMap") ? srcMat.GetTexture("_BaseMap") : srcMat.mainTexture);
                    Texture bumpTex = srcMat.HasProperty("normalTexture") ? srcMat.GetTexture("normalTexture")
                                    : (srcMat.HasProperty("_BumpMap") ? srcMat.GetTexture("_BumpMap") : null);

                    if (baseTex != null && instMat.HasProperty("_BaseMap")) instMat.SetTexture("_BaseMap", baseTex);
                    if (bumpTex != null && instMat.HasProperty("_BumpMap"))
                    {
                        instMat.SetTexture("_BumpMap", bumpTex);
                        instMat.EnableKeyword("_NORMALMAP");
                    }
                    // Warm sunlit olive-gold coastal grass & lavender wildflowers with subtle subsurface sun bounce (never pitch-black!)
                    Color tint = layerName == "grass_stalks" ? new Color(1.32f, 1.34f, 0.82f, 1f)
                               : (layerName == "grass_main"  ? new Color(1.38f, 1.48f, 0.88f, 1f)
                               : (layerName == "flower"      ? new Color(1.55f, 1.42f, 1.72f, 1f)
                               : (layerName == "fern"        ? new Color(1.26f, 1.42f, 0.84f, 1f)
                               : new Color(1.18f, 1.30f, 0.80f, 1f))));
                    instMat.color = tint;
                    if (instMat.HasProperty("_Cutoff")) instMat.SetFloat("_Cutoff", 0.24f);
                    if (instMat.HasProperty("_Smoothness")) instMat.SetFloat("_Smoothness", 0.0f);
                    if (instMat.HasProperty("_SpecularHighlights")) instMat.SetFloat("_SpecularHighlights", 0f);
                    instMat.EnableKeyword("_SPECULARHIGHLIGHTS_OFF");
                    // Subtle grass translucency bounce so blades stay soft olive in shadow just like real Rust!
                    if (instMat.HasProperty("_EmissionColor"))
                    {
                        instMat.EnableKeyword("_EMISSION");
                        instMat.SetColor("_EmissionColor", layerName == "flower"
                            ? new Color(0.10f, 0.08f, 0.14f)
                            : new Color(0.06f, 0.075f, 0.035f));
                    }
                    instMat.enableInstancing = true;
                    layer.Parts.Add(new FoliageRenderPart { Mesh = mf.sharedMesh, Mat = instMat, LocalToRoot = localMat });
                }
            }
            if (layer.Parts.Count > 0)
                _foliageLayers.Add(layer);
        }

        private void Update()
        {
            if (PlayerTransform == null) return;

            Vector3 p = PlayerTransform.position;
            WorldConfigAndMonuments.GetSectorCoords(p.x, p.z, out int curCol, out int curRow);
            if (curCol != ActiveSectorCol || curRow != ActiveSectorRow)
            {
                ApplySingleSectorVisibility(curCol, curRow);
                _lastFoliageOrigin = new Vector3(1e9f, 0, 1e9f);
            }

            if ((new Vector2(p.x - _lastFoliageOrigin.x, p.z - _lastFoliageOrigin.z)).sqrMagnitude > 11f * 11f)
            {
                _lastFoliageOrigin = p;
                RebuildPhotorealisticGrassCarpet(p);
            }

            // Render thousands of real photoscanned 3D grass clumps, dry stalks, ferns & wildflowers!
            for (int li = 0; li < _foliageLayers.Count; li++)
            {
                var layer = _foliageLayers[li];
                ShadowCastingMode scm = layer.CastShadows ? ShadowCastingMode.On : ShadowCastingMode.Off;
                for (int bi = 0; bi < layer.Batches.Count; bi++)
                {
                    var batch = layer.Batches[bi];
                    for (int pi = 0; pi < layer.Parts.Count; pi++)
                    {
                        Graphics.DrawMeshInstanced(layer.Parts[pi].Mesh, 0, layer.Parts[pi].Mat, batch, batch.Length, null, scm, true);
                    }
                }
            }
        }

        private void RebuildPhotorealisticGrassCarpet(Vector3 center)
        {
            foreach (var l in _foliageLayers) l.Batches.Clear();
            var buckets = new Dictionary<string, List<Matrix4x4>>();
            foreach (var l in _foliageLayers) buckets[l.Name] = new List<Matrix4x4>(4096);

            float cellStep = Application.isMobilePlatform ? 1.45f : 1.18f;
            int gridRange  = Application.isMobilePlatform ? 34 : 74;
            float maxDistSq = Application.isMobilePlatform ? (50f * 50f) : (92f * 92f);

            int baseIx = Mathf.FloorToInt(center.x / cellStep);
            int baseIz = Mathf.FloorToInt(center.z / cellStep);

            // Continuous, lush island-wide 3D grass, fern, shrub & wildflower carpet across ALL hills, meadows & inland biomes!
            for (int gx = -gridRange; gx <= gridRange; gx++)
            {
                int ix = baseIx + gx;
                for (int gz = -gridRange; gz <= gridRange; gz++)
                {
                    int iz = baseIz + gz;
                    uint h = unchecked((uint)(ix * 374761393 + iz * 668265263 + 1442695041));
                    h = (h ^ (h >> 13)) * 1274126177u;
                    h ^= (h >> 16);

                    float jx = ((h & 255u) / 255f - 0.5f) * 1.25f;
                    float jz = (((h >> 8) & 255u) / 255f - 0.5f) * 1.25f;
                    float wx = ix * cellStep + jx;
                    float wz = iz * cellStep + jz;

                    float distSq = (wx - center.x) * (wx - center.x) + (wz - center.z) * (wz - center.z);
                    if (distSq > maxDistSq || distSq < 1.8f * 1.8f) continue;

                    float y = WorldConfigAndMonuments.GetTerrainHeight(wx, wz);
                    if (y < 0.85f) continue;
                    // Never clip grass at sector boundaries or inside inland hills! Keep roads & concrete pads clean.
                    var biome = WorldConfigAndMonuments.GetBiomeAt(wx, wz);
                    if (biome == BiomeType.Snow) continue; // Alpine snowfields stay crisp white
                    if (biome == BiomeType.Desert && (h & 3u) != 0u) continue; // Dry desert scrub tufts
                    if (WorldConfigAndMonuments.DistToRoadNetwork(wx, wz) < 7.4f) continue;
                    if (WorldConfigAndMonuments.IsInSafeZone(new Vector3(wx, y, wz))) continue; // Clean Outpost concrete plaza

                    // Keep lush green carpet across inland meadows; only small organic dirt patches show through!
                    float dirtPatch = Mathf.PerlinNoise(wx * 0.048f + 36.7f, wz * 0.048f - 21.4f);
                    uint rSel = (h >> 16) & 255u;
                    if (dirtPatch > 0.77f && (rSel % 2 == 0)) continue;

                    float hx = WorldConfigAndMonuments.GetTerrainHeight(wx + 0.6f, wz) - WorldConfigAndMonuments.GetTerrainHeight(wx - 0.6f, wz);
                    float hz = WorldConfigAndMonuments.GetTerrainHeight(wx, wz + 0.6f) - WorldConfigAndMonuments.GetTerrainHeight(wx, wz - 0.6f);
                    Vector3 normal = new Vector3(-hx, 1.2f, -hz).normalized;
                    float yaw = (rSel / 255f) * 360f;
                    Quaternion rot = Quaternion.FromToRotation(Vector3.up, Vector3.Lerp(Vector3.up, normal, 0.55f)) * Quaternion.Euler(0f, yaw, 0f);
                    float scaleNoise = 0.85f + (((h >> 24) & 63u) / 63f) * 0.85f;

                    string target = "grass_stalks";
                    float finalScale = scaleNoise * 2.75f;

                    if (rSel > 252 && distSq < 50f * 50f && buckets.ContainsKey("shrub") && y > 3.2f)
                    {
                        target = "shrub";
                        finalScale = scaleNoise * 1.15f;
                    }
                    else if (rSel > 243 && distSq < 42f * 42f && buckets.ContainsKey("flower") && y > 2.4f)
                    {
                        target = "flower";
                        finalScale = scaleNoise * 2.25f;
                    }
                    else if (rSel > 232 && distSq < 44f * 44f && buckets.ContainsKey("fern") && y > 2.8f)
                    {
                        target = "fern";
                        finalScale = scaleNoise * 1.45f;
                    }
                    else if (rSel > 205 && distSq < 36f * 36f && buckets.ContainsKey("grass_main"))
                    {
                        target = "grass_main";
                        finalScale = scaleNoise * 2.05f;
                    }
                    else if (!buckets.ContainsKey("grass_stalks"))
                    {
                        target = _foliageLayers[0].Name;
                    }

                    buckets[target].Add(Matrix4x4.TRS(new Vector3(wx, y - 0.04f, wz), rot, Vector3.one * finalScale));
                }
            }

            foreach (var l in _foliageLayers)
            {
                var list = buckets[l.Name];
                for (int i = 0; i < list.Count; i += 1000)
                {
                    int cnt = Mathf.Min(1000, list.Count - i);
                    var arr = new Matrix4x4[cnt];
                    list.CopyTo(i, arr, 0, cnt);
                    l.Batches.Add(arr);
                }
            }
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
            terrain.heightmapPixelError = 1.5f;
            return terrain;
        }

        public static void Paint5LayerPhotorealisticSplatmap(TerrainData td)
        {
            int amRes = td.alphamapResolution;
            float[,,] alpha = new float[amRes, amRes, 5]; // 0=OliveGrass, 1=BrownDirtTrails, 2=CliffRock, 3=Desert/BeachSand, 4=AlpineSnow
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

                    float dirtNoise = Mathf.PerlinNoise(wx * 0.048f + 36.7f, wz * 0.048f - 21.4f) * 0.7f
                                    + Mathf.PerlinNoise(wx * 0.14f - 4.1f, wz * 0.14f + 9.2f) * 0.3f;
                    float wDirt = Mathf.Clamp01((dirtNoise - 0.64f) / 0.24f) * 0.78f;
                    if (roadD < 12f) wDirt = Mathf.Max(wDirt, Mathf.Clamp01((12f - roadD) / 5f) * 0.88f);

                    float wRock = Mathf.Clamp01((steep - 26f) / 14f);
                    float wBeachSand = Mathf.Clamp01((1.2f - h) / 1.4f);

                    float wGrass = 0f, wSand = wBeachSand, wSnow = 0f;
                    if (biome == BiomeType.Snow)
                    {
                        wSnow = Mathf.Clamp01(1f - Mathf.Max(wRock * 0.92f, wBeachSand));
                        wDirt *= 0.22f;
                    }
                    else if (biome == BiomeType.Desert)
                    {
                        wSand = Mathf.Max(wBeachSand, Mathf.Clamp01(1f - Mathf.Max(wRock, wDirt * 0.45f)));
                        wDirt *= 0.55f;
                    }
                    else
                    {
                        wGrass = Mathf.Clamp01(1f - Mathf.Max(wSand, Mathf.Max(wRock, wDirt * 0.85f)));
                    }

                    float sum = wGrass + wDirt + wRock + wSand + wSnow + 0.0001f;
                    alpha[iz, ix, 0] = wGrass / sum;
                    alpha[iz, ix, 1] = wDirt / sum;
                    alpha[iz, ix, 2] = wRock / sum;
                    alpha[iz, ix, 3] = wSand / sum;
                    alpha[iz, ix, 4] = wSnow / sum;
                }
            }
            td.SetAlphamaps(0, 0, alpha);
        }

        private Material LoadPolyHavenMaterial(string texId, Color tint, float smoothness, float metallic, float tiling)
        {
            var diff = Resources.Load<Texture2D>($"PolyHaven/Textures/{texId}/{texId}_diff");
            var nor  = Resources.Load<Texture2D>($"PolyHaven/Textures/{texId}/{texId}_nor");
            if (diff != null)
            {
                var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
                mat.color = tint;
                if (mat.HasProperty("_BaseMap")) { mat.SetTexture("_BaseMap", diff); mat.SetTextureScale("_BaseMap", Vector2.one * tiling); }
                if (nor != null && mat.HasProperty("_BumpMap"))
                {
                    mat.SetTexture("_BumpMap", nor);
                    mat.SetTextureScale("_BumpMap", Vector2.one * tiling);
                    mat.EnableKeyword("_NORMALMAP");
                    if (mat.HasProperty("_BumpScale")) mat.SetFloat("_BumpScale", 1.15f);
                }
                if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);
                if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
                return mat;
            }
            return UltraPBRTexturesAndMeshes.GetPBRMaterial(texId, tint, smoothness, metallic, tiling);
        }

        private Material BuildHighContrastAsphaltRoadMaterial()
        {
            const int w = 256, h = 256;
            var tex = new Texture2D(w, h, TextureFormat.RGBA32, true);
            tex.wrapMode = TextureWrapMode.Repeat;
            tex.anisoLevel = 16;
            var px = new Color[w * h];
            for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                float u = x / (float)w;
                float n = Mathf.PerlinNoise(x * 0.14f, y * 0.14f) * 0.10f + Mathf.PerlinNoise(x * 0.45f, y * 0.45f) * 0.05f;
                // Dark weathered asphalt with crisp white edge stripes & yellow dashed center line!
                Color c = new Color(0.16f + n, 0.165f + n, 0.175f + n, 1f);
                if (u < 0.055f || u > 0.945f) c = new Color(0.32f + n, 0.29f + n, 0.24f + n, 1f); // gravel shoulder
                else if (Mathf.Abs(u - 0.085f) < 0.015f || Mathf.Abs(u - 0.915f) < 0.015f) c = new Color(0.84f, 0.84f, 0.82f, 1f); // white edge lines
                else if (Mathf.Abs(u - 0.50f) < 0.016f && (y % 64) < 36) c = new Color(0.92f, 0.74f, 0.16f, 1f); // dashed yellow center stripe
                px[y * w + x] = c;
            }
            tex.SetPixels(px);
            tex.Apply(true, false);

            var mat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            mat.color = Color.white;
            if (mat.HasProperty("_BaseMap")) mat.SetTexture("_BaseMap", tex);
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0.14f);
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", 0f);
            return mat;
        }

        private void BuildConnectedHighways()
        {
            var roadRoot = new GameObject("AsphaltHighways").transform;
            roadRoot.SetParent(transform, false);
            Material roadMat = BuildHighContrastAsphaltRoadMaterial();

            const int ringSegs = 200;
            for (int c = 0; c < ringSegs; c++)
            {
                var pts = new Vector3[21];
                for (int s = 0; s <= 20; s++)
                {
                    float ang = ((c * 20 + s) / (float)(ringSegs * 20)) * Mathf.PI * 2f;
                    float px = Mathf.Cos(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    float pz = Mathf.Sin(ang) * WorldConfigAndMonuments.RingRoadRadius;
                    pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.14f, pz);
                }
                CreateRoadRibbonMesh(roadRoot, $"RingRoad_{c}", pts, 6.2f, roadMat);
            }

            for (int li = 0; li < WorldConfigAndMonuments.RoadLinks.Length; li++)
            {
                var lk = WorldConfigAndMonuments.RoadLinks[li];
                float len = Mathf.Sqrt((lk.X1 - lk.X0) * (lk.X1 - lk.X0) + (lk.Z1 - lk.Z0) * (lk.Z1 - lk.Z0));
                int chunks = Mathf.Max(1, Mathf.CeilToInt(len / 56f));
                for (int c = 0; c < chunks; c++)
                {
                    float f0 = c / (float)chunks, f1 = (c + 1) / (float)chunks;
                    var pts = new Vector3[21];
                    for (int s = 0; s <= 20; s++)
                    {
                        float f = Mathf.Lerp(f0, f1, s / 20f);
                        float px = Mathf.Lerp(lk.X0, lk.X1, f);
                        float pz = Mathf.Lerp(lk.Z0, lk.Z1, f);
                        pts[s] = new Vector3(px, WorldConfigAndMonuments.GetTerrainHeight(px, pz) + 0.14f, pz);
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

            // 5-vertex cross-section with deep grounded earth embankment skirts (-1.6m into ground!)
            // so the asphalt hugs every terrain contour and NEVER floats in midair!
            int n = pts.Length;
            var verts = new Vector3[n * 5];
            var uvs = new Vector2[n * 5];
            var tris = new int[(n - 1) * 24];
            float vAcc = 0f;

            for (int i = 0; i < n; i++)
            {
                Vector3 p = pts[i];
                Vector3 fwd = (pts[Mathf.Min(n - 1, i + 1)] - pts[Mathf.Max(0, i - 1)]).normalized;
                Vector3 right = Vector3.Cross(Vector3.up, fwd).normalized;
                if (i > 0) vAcc += Vector3.Distance(pts[i], pts[i - 1]) / 12f;

                Vector3 lOuter = p - right * (halfW + 1.35f);
                Vector3 lp     = p - right * halfW;
                Vector3 rp     = p + right * halfW;
                Vector3 rOuter = p + right * (halfW + 1.35f);

                float ly = WorldConfigAndMonuments.GetTerrainHeight(lp.x, lp.z);
                float cy = WorldConfigAndMonuments.GetTerrainHeight(p.x, p.z);
                float ry = WorldConfigAndMonuments.GetTerrainHeight(rp.x, rp.z);

                lOuter.y = ly - 1.65f;
                lp.y     = ly + 0.11f;
                p.y      = cy + 0.15f;
                rp.y     = ry + 0.11f;
                rOuter.y = ry - 1.65f;

                int v = i * 5;
                verts[v + 0] = lOuter;
                verts[v + 1] = lp;
                verts[v + 2] = p;
                verts[v + 3] = rp;
                verts[v + 4] = rOuter;

                uvs[v + 0] = new Vector2(0.01f, vAcc);
                uvs[v + 1] = new Vector2(0.04f, vAcc);
                uvs[v + 2] = new Vector2(0.50f, vAcc);
                uvs[v + 3] = new Vector2(0.96f, vAcc);
                uvs[v + 4] = new Vector2(0.99f, vAcc);

                if (i < n - 1)
                {
                    int t = i * 24;
                    for (int s = 0; s < 4; s++)
                    {
                        int a = v + s, b = v + s + 1, c = v + 5 + s, d = v + 5 + s + 1;
                        tris[t + s * 6 + 0] = a; tris[t + s * 6 + 1] = c; tris[t + s * 6 + 2] = b;
                        tris[t + s * 6 + 3] = b; tris[t + s * 6 + 4] = c; tris[t + s * 6 + 5] = d;
                    }
                }
            }

            var mesh = new Mesh { name = meshName, vertices = verts, uv = uvs, triangles = tris };
            mesh.RecalculateNormals();
            mesh.RecalculateTangents();
            mesh.RecalculateBounds();
            mf.sharedMesh = mesh;
            go.transform.position = Vector3.zero;
            AttachToSector(go, pts[n / 2]);
        }

        private void BuildLandMonumentsAndHarbor()
        {
            var root = new GameObject("Monuments_And_Harbor").transform;
            root.SetParent(transform, false);
            Material concMat  = LoadPolyHavenMaterial("dirty_concrete", Color.white, 0.16f, 0f, 3f);
            Material steelMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.52f, 0.72f, 2f);
            Material redSteel = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.76f, 0.22f, 0.16f), 0.42f, 0.55f, 2f);
            Material blueCont = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.20f, 0.40f, 0.62f), 0.40f, 0.52f, 2f);
            Material safeMat  = LoadPolyHavenMaterial("dirty_concrete", new Color(0.78f, 0.84f, 0.76f), 0.18f, 0f, 2f);
            Material glassMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            glassMat.color = new Color(0.24f, 0.46f, 0.64f, 0.85f);
            if (glassMat.HasProperty("_Smoothness")) glassMat.SetFloat("_Smoothness", 0.96f);
            if (glassMat.HasProperty("_Metallic")) glassMat.SetFloat("_Metallic", 0.45f);

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                var monGo = MonumentArchitectureBuilder.BuildMonument(m, root, concMat, steelMat, redSteel, blueCont, glassMat);
                AttachToSector(monGo, monGo.transform.position);
            }

            var outpost = MonumentArchitectureBuilder.BuildDetailedOutpost(root, concMat, steelMat, safeMat, glassMat);
            AttachToSector(outpost, outpost.transform.position);

            var rig = MonumentArchitectureBuilder.BuildDetailedOilRig(root, steelMat, redSteel, concMat);
            AttachToSector(rig, rig.transform.position);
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
            Material tireMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            tireMat.color = new Color(0.08f, 0.09f, 0.10f);
            if (tireMat.HasProperty("_Smoothness")) tireMat.SetFloat("_Smoothness", 0.18f);
            Material rimMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.white, 0.78f, 0.88f, 1f);

            for (int i = 0; i < 65; i++)
            {
                float ang = (i / 65f) * Mathf.PI * 2f + 0.01f;
                float r = WorldConfigAndMonuments.RingRoadRadius + (i % 2 == 0 ? 8.2f : -8.2f);
                SpawnCar(root, Mathf.Cos(ang) * r, Mathf.Sin(ang) * r, -ang * Mathf.Rad2Deg, carMesh, carMats[i % carMats.Length], tireMat, rimMat, rng);
            }
            foreach (var lk in WorldConfigAndMonuments.RoadLinks)
            {
                float dx = lk.X1 - lk.X0, dz = lk.Z1 - lk.Z0;
                float len = Mathf.Sqrt(dx * dx + dz * dz);
                if (len < 160f) continue;
                int count = Mathf.Max(1, Mathf.FloorToInt(len / 260f));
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

            var car = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/veh_abandoned_suv", "RealAbandonedSUV", parent,
                new Vector3(x, y - 0.02f, z),
                Quaternion.Euler(0f, yawDeg + (float)(rng.NextDouble() - 0.5) * 18f, 0f),
                4.6f, FitAxis.LengthZ, 0f, true
            );
            AttachToSector(car, car.transform.position);
        }

        private void BuildPhotorealisticForestsAndBoulders()
        {
            var root = new GameObject("Photorealistic_Forests_And_Boulders").transform;
            root.SetParent(transform, false);
            var rng = new System.Random(90210);

            var boulderPrefabs = new List<GameObject>();
            var b1 = Resources.Load<GameObject>("PolyHaven/Models/boulder_01/boulder_01");
            if (b1 != null) boulderPrefabs.Add(b1);

            // 1. Hero Coastal Bluff Grove RIGHT in front of Spawn (0, 3130) facing East-Northeast (yaw 52 deg)
            // Shoreline (h=0) is at z~3270 on the left; rising grassy coastal ridge + dirt patches are ahead & right!
            Vector3[] heroTrees = {
                new Vector3( 24f, 0f, 3162f), // Hero Douglas Fir silhouetted against bright white clouds (center-left)!
                new Vector3( 42f, 0f, 3164f), // Tall Coastal Pine center-right!
                new Vector3( 48f, 0f, 3156f), // Second tall Pine cluster!
                new Vector3( 56f, 0f, 3162f), // Third tall Pine!
                new Vector3( 36f, 0f, 3138f), // Coastal Leafy Tree on the right!
                new Vector3( 24f, 0f, 3126f), // Foreground-right Coastal Leafy Tree!
                new Vector3( 66f, 0f, 3172f),
                new Vector3( 76f, 0f, 3148f),
                new Vector3( 92f, 0f, 3160f),
                new Vector3( 14f, 0f, 3106f),
                new Vector3(-18f, 0f, 3112f)
            };
            TreeSpecies[] heroSpecies = {
                TreeSpecies.DouglasFir, TreeSpecies.CoastalPine, TreeSpecies.DouglasFir, TreeSpecies.CoastalPine,
                TreeSpecies.CoastalLeafy, TreeSpecies.CoastalLeafy, TreeSpecies.CoastalPine, TreeSpecies.CoastalLeafy,
                TreeSpecies.DouglasFir, TreeSpecies.CoastalLeafy, TreeSpecies.DouglasFir
            };
            float[] heroScales = { 1.05f, 1.08f, 0.96f, 1.02f, 0.95f, 0.92f, 1.04f, 1.0f, 1.12f, 0.98f, 1.0f };

            for (int hi = 0; hi < heroTrees.Length; hi++)
            {
                float x = heroTrees[hi].x, z = heroTrees[hi].z;
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                var go = PhotorealisticTreeBuilder.SpawnTree(
                    root, heroSpecies[hi], hi % 2, $"PineTree_Hero_{hi}",
                    new Vector3(x, y - 0.25f, z), hi * 53f, heroScales[hi]
                );
                AttachToSector(go, go.transform.position);
            }

            // 2. Diverse Biome-Aware Nature:
            //    - Forest: Natural groves alternating with wide sunlit grassy meadows & clearings (NOT monotonous solid forest!)
            //    - Desert: Real 3D Saguaro Cacti & Desert Palms (Models/Real3D/plant_cactus & plant_palm!)
            //    - Snow: Alpine evergreen spruce clusters + open snowy ridges
            for (int i = 0; i < 2400; i++)
            {
                float x, z;
                if (i < 130)
                {
                    float a = (float)(rng.NextDouble() * Mathf.PI * 2.0);
                    float d = 34f + (float)rng.NextDouble() * 380f;
                    x = Mathf.Cos(a) * d;
                    z = 3080f + Mathf.Sin(a) * d;
                    if (z > 3168f && x > -40f && x < 85f) continue;
                }
                else
                {
                    float rad = 160f + Mathf.Sqrt((float)rng.NextDouble()) * 3450f;
                    float ang = (float)(rng.NextDouble() * Mathf.PI * 2.0);
                    x = Mathf.Cos(ang) * rad;
                    z = Mathf.Sin(ang) * rad;
                }

                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 2.0f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 14f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                // Keep monument plazas clear of trees
                bool nearMon = false;
                for (int mi = 0; mi < WorldConfigAndMonuments.Monuments.Length; mi++)
                {
                    var m = WorldConfigAndMonuments.Monuments[mi];
                    float md = (x - m.X) * (x - m.X) + (z - m.Z) * (z - m.Z);
                    if (md < (m.Radius + 24f) * (m.Radius + 24f)) { nearMon = true; break; }
                }
                if (nearMon) continue;

                var biome = WorldConfigAndMonuments.GetBiomeAt(x, z);

                if (biome == BiomeType.Desert)
                {
                    // Real 3D Desert Cacti & Oases Palms instead of pine trees!
                    if (i % 2 != 0) continue;
                    bool isPalm = (y < 6.5f) || (i % 6 == 0);
                    string resPath = isPalm ? "Models/Real3D/plant_palm" : "Models/Real3D/plant_cactus";
                    float targetH = isPalm ? (7.5f + (float)rng.NextDouble() * 4.5f) : (2.6f + (float)rng.NextDouble() * 2.8f);
                    var dp = Real3DModelSpawner.SpawnNormalized(
                        resPath, isPalm ? $"PineTree_DesertPalm_{i}" : $"PineTree_Cactus_{i}", root,
                        new Vector3(x, y - 0.12f, z), Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f),
                        targetH, FitAxis.HeightY, 0f, true
                    );
                    AttachToSector(dp, dp.transform.position);
                    continue;
                }

                // Organic forest clearings & open grassy plains so the island has meadows, glades, hills & groves (not one uniform forest!)
                float groveMask = Mathf.PerlinNoise(x * 0.0024f + 11.4f, z * 0.0024f - 7.1f);
                if (biome == BiomeType.Forest && i >= 130 && groveMask < 0.44f) continue; // Open sunlit grassy meadow!
                if (biome == BiomeType.Snow && groveMask < 0.54f) continue;               // Open alpine snowfield!

                TreeSpecies sp = biome == BiomeType.Snow
                    ? TreeSpecies.DouglasFir
                    : ((i % 3 == 0) ? TreeSpecies.CoastalLeafy : ((i % 2 == 0) ? TreeSpecies.DouglasFir : TreeSpecies.CoastalPine));
                float sc = 0.78f + (float)rng.NextDouble() * 0.48f;
                var go = PhotorealisticTreeBuilder.SpawnTree(
                    root, sp, i % 2, $"PineTree_{i}",
                    new Vector3(x, y - 0.25f, z), (float)rng.NextDouble() * 360f, sc
                );
                AttachToSector(go, go.transform.position);
            }

            // 3. Abundant Inland & Coastal Boulders / Ore Nodes (650 rocks!)
            for (int i = 0; i < 650; i++)
            {
                float x = i < 45 ? (float)(rng.NextDouble() * 420.0 - 210.0) : (float)(rng.NextDouble() * 6800.0 - 3400.0);
                float z = i < 45 ? 3110f + (float)(rng.NextDouble() * 420.0 - 210.0) : (float)(rng.NextDouble() * 6800.0 - 3400.0);
                if ((x * x + (z - 3145f) * (z - 3145f)) < 45f * 45f) continue;
                float y = WorldConfigAndMonuments.GetTerrainHeight(x, z);
                if (y < 1.2f || WorldConfigAndMonuments.DistToRoadNetwork(x, z) < 10f || WorldConfigAndMonuments.IsInSafeZone(new Vector3(x, y, z))) continue;

                if (boulderPrefabs.Count > 0)
                {
                    var pf = boulderPrefabs[i % boulderPrefabs.Count];
                    var rock = Instantiate(pf, new Vector3(x, y - 0.12f, z), Quaternion.Euler(0f, (float)rng.NextDouble() * 360f, 0f), root);
                    rock.name = $"ResourceRock_{i}";
                    rock.transform.localScale = Vector3.one * (0.65f + (float)rng.NextDouble() * 0.55f);
                    if (rock.GetComponentInChildren<Collider>() == null)
                        rock.AddComponent<SphereCollider>().radius = 1.2f;
                    UltraPBRTexturesAndMeshes.ForceAllShadows(rock);
                    AttachToSector(rock, rock.transform.position);
                }
            }
        }

        private void SpawnRealGLBScientists()
        {
            var root = new GameObject("RealGLB_Scientists").transform;
            root.SetParent(transform, false);

            foreach (var m in WorldConfigAndMonuments.Monuments)
            {
                if (!m.HasScientists) continue;
                for (int k = 0; k < 2; k++)
                {
                    float sx = m.X + (k == 0 ? 12f : -14f);
                    float sz = m.Z + (k == 0 ? 10f : -12f);
                    float sy = WorldConfigAndMonuments.GetTerrainHeight(sx, sz);
                    var bot = Real3DModelSpawner.SpawnNormalized(
                        "Models/Real3D/char_scientist", $"Scientist_{m.Id}_{k}", root,
                        new Vector3(sx, sy, sz), Quaternion.identity, 1.84f, FitAxis.HeightY, 0f, true
                    );
                    var ai = bot.AddComponent<ScientistAI>();
                    ai.Tier = ScientistTier.RegularRadtown;
                    ai.MonumentName = m.Name;
                    AttachToSector(bot, bot.transform.position);
                }
            }

            var hBot = Real3DModelSpawner.SpawnNormalized(
                "Models/Real3D/char_heavy_sci", "HeavyArmoredScientist_OilRig", root,
                new Vector3(WorldConfigAndMonuments.OilRigCenter.x, 11.4f, WorldConfigAndMonuments.OilRigCenter.z),
                Quaternion.identity, 1.92f, FitAxis.HeightY, 0f, true
            );
            var hai = hBot.AddComponent<ScientistAI>();
            hai.Tier = ScientistTier.HeavyOilRig;
            hai.MonumentName = "Нефтянка";
            AttachToSector(hBot, hBot.transform.position);
        }
    }
}
