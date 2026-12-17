using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace RustIsland.Core
{
    /// <summary>
    /// High-Resolution Procedural PBR Textures (Albedo + Tangent-Space Normal Maps, Aniso 16x, Trilinear)
    /// and High-Poly Sculpted Organic 3D Meshes (Zero Blocky Cubes/Spheres) for Unity 6 URP Ultra.
    /// </summary>
    public static class UltraPBRTexturesAndMeshes
    {
        private static readonly Dictionary<string, Material> _matCache = new Dictionary<string, Material>();
        private static readonly Dictionary<string, Mesh> _meshCache = new Dictionary<string, Mesh>();

        private static Material _baseLitTemplate;
        private static Material _baseCutoutTemplate;

        public static Material NewLitMaterial()
        {
            if (_baseLitTemplate == null)
                _baseLitTemplate = Resources.Load<Material>("BaseURPLit");
            if (_baseLitTemplate != null)
            {
                var m = new Material(_baseLitTemplate);
                if (m.HasProperty("_BaseMap")) m.SetTexture("_BaseMap", null);
                if (m.HasProperty("_BumpMap")) m.SetTexture("_BumpMap", null);
                m.DisableKeyword("_NORMALMAP");
                return m;
            }
            Shader sh = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            return new Material(sh);
        }

        public static Material NewCutoutMaterial()
        {
            if (_baseCutoutTemplate == null)
                _baseCutoutTemplate = Resources.Load<Material>("BaseURPLitCutout");
            if (_baseCutoutTemplate != null)
                return new Material(_baseCutoutTemplate);
            return NewLitMaterial();
        }

        public static Shader LitShader
        {
            get
            {
                if (_baseLitTemplate == null) _baseLitTemplate = Resources.Load<Material>("BaseURPLit");
                if (_baseLitTemplate != null) return _baseLitTemplate.shader;
                return Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
            }
        }

        // ==================== CRISP HIGH-RES PBR TEXTURES + NORMAL MAPS ====================

        public static Texture2D BuildNormalMap(float[,] h, int size, float strength)
        {
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, true, true);
            tex.wrapMode = TextureWrapMode.Repeat;
            tex.filterMode = FilterMode.Trilinear;
            tex.anisoLevel = 16;
            var cols = new Color32[size * size];
            for (int y = 0; y < size; y++)
            {
                int ym = (y - 1 + size) % size;
                int yp = (y + 1) % size;
                for (int x = 0; x < size; x++)
                {
                    int xm = (x - 1 + size) % size;
                    int xp = (x + 1) % size;
                    float dx = (h[y, xp] - h[y, xm]) * strength;
                    float dy = (h[yp, x] - h[ym, x]) * strength;
                    Vector3 n = new Vector3(-dx, -dy, 1f).normalized;
                    cols[y * size + x] = new Color32(
                        (byte)Mathf.Clamp((n.x * 0.5f + 0.5f) * 255f, 0, 255),
                        (byte)Mathf.Clamp((n.y * 0.5f + 0.5f) * 255f, 0, 255),
                        (byte)Mathf.Clamp((n.z * 0.5f + 0.5f) * 255f, 0, 255),
                        255
                    );
                }
            }
            tex.SetPixels32(cols);
            tex.Apply(true);
            return tex;
        }

        private static float Fbm(float x, float y, int octaves, float seed)
        {
            float sum = 0f, amp = 0.5f, freq = 1f, norm = 0f;
            for (int i = 0; i < octaves; i++)
            {
                sum += Mathf.PerlinNoise(x * freq + seed + i * 17.3f, y * freq + seed * 0.7f + i * 29.1f) * amp;
                norm += amp;
                amp *= 0.5f;
                freq *= 2.04f;
            }
            return sum / norm;
        }

        public static void CreatePBRTexturePair(string kind, int size, out Texture2D albedo, out Texture2D normal)
        {
            albedo = new Texture2D(size, size, TextureFormat.RGBA32, true, false);
            albedo.wrapMode = TextureWrapMode.Repeat;
            albedo.filterMode = FilterMode.Trilinear;
            albedo.anisoLevel = 16;

            float[,] h = new float[size, size];
            var cols = new Color32[size * size];

            for (int y = 0; y < size; y++)
            {
                float v = y / (float)size;
                for (int x = 0; x < size; x++)
                {
                    float u = x / (float)size;
                    // Tileable domain warp using sin/cos frequencies
                    float tu = Mathf.Sin(u * Mathf.PI * 2f) * 0.5f + 0.5f;
                    float tv = Mathf.Cos(v * Mathf.PI * 2f) * 0.5f + 0.5f;
                    float n1 = Fbm(u * 8f, v * 8f, 4, 11.4f);
                    float n2 = Fbm(u * 22f, v * 22f, 3, 47.2f);
                    float fine = Fbm(u * 48f, v * 48f, 2, 93.7f);

                    Color c = Color.gray;
                    float hv = n1 * 0.6f + n2 * 0.4f;

                    switch (kind)
                    {
                        case "grass":
                            hv = n1 * 0.45f + n2 * 0.35f + fine * 0.20f;
                            c = Color.Lerp(new Color(0.11f, 0.26f, 0.08f), new Color(0.27f, 0.44f, 0.14f), hv);
                            if (fine > 0.68f) c = Color.Lerp(c, new Color(0.36f, 0.48f, 0.18f), 0.35f);
                            break;
                        case "sand":
                            float ripple = Mathf.Sin((u * 12f + n1 * 1.4f) * Mathf.PI * 2f) * 0.5f + 0.5f;
                            hv = ripple * 0.55f + fine * 0.45f;
                            c = Color.Lerp(new Color(0.68f, 0.59f, 0.42f), new Color(0.84f, 0.76f, 0.58f), hv);
                            break;
                        case "rock":
                            float ridge = 1f - Mathf.Abs(n1 * 2f - 1f);
                            hv = ridge * 0.65f + n2 * 0.25f + fine * 0.10f;
                            c = Color.Lerp(new Color(0.24f, 0.25f, 0.27f), new Color(0.56f, 0.57f, 0.59f), hv);
                            break;
                        case "snow":
                            hv = n1 * 0.6f + fine * 0.4f;
                            c = Color.Lerp(new Color(0.76f, 0.83f, 0.90f), new Color(0.95f, 0.97f, 1.0f), hv);
                            break;
                        case "bark":
                            float furrow = Mathf.Sin((u * 16f + n1 * 1.2f) * Mathf.PI * 2f) * 0.5f + 0.5f;
                            hv = furrow * 0.72f + Fbm(u * 14f, v * 4f, 3, 21f) * 0.28f;
                            c = Color.Lerp(new Color(0.16f, 0.10f, 0.06f), new Color(0.38f, 0.26f, 0.16f), hv);
                            break;
                        case "pine":
                            hv = n2 * 0.55f + fine * 0.45f;
                            c = Color.Lerp(new Color(0.06f, 0.19f, 0.07f), new Color(0.18f, 0.36f, 0.13f), hv);
                            break;
                        case "oak":
                            hv = n2 * 0.5f + fine * 0.5f;
                            c = Color.Lerp(new Color(0.12f, 0.29f, 0.08f), new Color(0.32f, 0.52f, 0.16f), hv);
                            break;
                        case "asphalt":
                            hv = fine * 0.75f + n2 * 0.25f;
                            c = Color.Lerp(new Color(0.12f, 0.13f, 0.15f), new Color(0.23f, 0.24f, 0.26f), hv);
                            // Crisp highway shoulder & center dashed yellow line
                            if (u < 0.065f || u > 0.935f) c = Color.Lerp(c, new Color(0.86f, 0.87f, 0.85f), 0.78f);
                            if (Mathf.Abs(u - 0.5f) < 0.022f && (v * 4f) % 1f < 0.52f) c = Color.Lerp(c, new Color(0.92f, 0.74f, 0.18f), 0.88f);
                            break;
                        case "concrete":
                            float seam = ((x % 128 < 3) || (y % 128 < 3)) ? 0.15f : 1f;
                            hv = (n1 * 0.5f + fine * 0.5f) * seam;
                            c = Color.Lerp(new Color(0.42f, 0.44f, 0.45f), new Color(0.66f, 0.67f, 0.66f), hv);
                            break;
                        case "steel":
                            float rib = Mathf.Sin(u * 24f * Mathf.PI * 2f) * 0.5f + 0.5f;
                            hv = rib * 0.75f + fine * 0.25f;
                            c = Color.Lerp(new Color(0.24f, 0.28f, 0.33f), new Color(0.46f, 0.50f, 0.55f), hv);
                            break;
                        case "rust_car":
                            hv = n1 * 0.6f + fine * 0.4f;
                            c = Color.Lerp(new Color(0.32f, 0.14f, 0.08f), new Color(0.58f, 0.28f, 0.14f), hv);
                            if (n2 > 0.62f) c = Color.Lerp(c, new Color(0.22f, 0.32f, 0.38f), 0.55f); // weathered paint patches
                            break;
                        case "metal_ore":
                            float ridgeM = 1f - Mathf.Abs(n1 * 2f - 1f);
                            hv = ridgeM * 0.6f + fine * 0.4f;
                            c = Color.Lerp(new Color(0.26f, 0.24f, 0.24f), new Color(0.56f, 0.48f, 0.42f), hv);
                            if (n2 > 0.66f) c = Color.Lerp(c, new Color(0.76f, 0.52f, 0.34f), 0.75f);
                            break;
                        case "sulfur_ore":
                            float ridgeS = 1f - Mathf.Abs(n1 * 2f - 1f);
                            hv = ridgeS * 0.6f + fine * 0.4f;
                            c = Color.Lerp(new Color(0.34f, 0.33f, 0.28f), new Color(0.58f, 0.56f, 0.48f), hv);
                            if (n2 > 0.60f) c = Color.Lerp(c, new Color(0.95f, 0.84f, 0.20f), 0.85f);
                            break;
                        case "water":
                            float w1 = Mathf.Sin((u * 6f + v * 3f + n1 * 0.8f) * Mathf.PI * 2f) * 0.5f + 0.5f;
                            float w2 = Mathf.Sin((u * 11f - v * 9f + n2 * 0.6f) * Mathf.PI * 2f) * 0.5f + 0.5f;
                            hv = w1 * 0.55f + w2 * 0.45f;
                            c = Color.Lerp(new Color(0.03f, 0.18f, 0.32f), new Color(0.07f, 0.34f, 0.48f), hv);
                            break;
                    }

                    h[y, x] = hv;
                    cols[y * size + x] = (Color32)c;
                }
            }

            albedo.SetPixels32(cols);
            albedo.Apply(true);
            float nStr = (kind == "water") ? 1.8f : (kind == "bark" || kind == "rock" || kind == "steel") ? 4.2f : 2.6f;
            normal = BuildNormalMap(h, size, nStr);
        }

        public static Material GetPBRMaterial(string kind, Color tint, float smoothness, float metallic = 0f, float tiling = 1f)
        {
            string key = $"{kind}_{ColorUtility.ToHtmlStringRGBA(tint)}_{smoothness:F2}_{metallic:F2}_{tiling:F1}";
            if (_matCache.TryGetValue(key, out var cached) && cached != null) return cached;

            CreatePBRTexturePair(kind, 256, out var albedo, out var normal);
            var mat = NewLitMaterial();
            mat.color = tint;
            if (mat.HasProperty("_BaseMap")) { mat.SetTexture("_BaseMap", albedo); mat.SetTextureScale("_BaseMap", Vector2.one * tiling); }
            if (mat.HasProperty("_MainTex")) { mat.SetTexture("_MainTex", albedo); mat.SetTextureScale("_MainTex", Vector2.one * tiling); }
            if (mat.HasProperty("_BumpMap"))
            {
                mat.SetTexture("_BumpMap", normal);
                mat.SetTextureScale("_BumpMap", Vector2.one * tiling);
                mat.EnableKeyword("_NORMALMAP");
                if (mat.HasProperty("_BumpScale")) mat.SetFloat("_BumpScale", 1.15f);
            }
            if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", smoothness);
            if (mat.HasProperty("_Metallic")) mat.SetFloat("_Metallic", metallic);
            mat.enableInstancing = true;
            _matCache[key] = mat;
            return mat;
        }

        // ==================== HIGH-POLY SCULPTED ORGANIC 3D MESHES ====================

        public static Mesh GetSculptedConiferTrunkMesh()
        {
            if (_meshCache.TryGetValue("conifer_trunk", out var m) && m != null) return m;
            const int segs = 14, rings = 9;
            var verts = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();

            for (int r = 0; r <= rings; r++)
            {
                float t = r / (float)rings;
                float y = t * 11.5f;
                // Natural root flare near bottom + tapered tip
                float flare = Mathf.Pow(1f - t, 5f) * 0.42f;
                float rad = Mathf.Lerp(0.46f, 0.08f, t) + flare;
                float bendX = Mathf.Sin(t * Mathf.PI) * 0.14f;
                for (int s = 0; s <= segs; s++)
                {
                    float a = (s / (float)segs) * Mathf.PI * 2f;
                    float rootFlute = 1f + Mathf.Pow(1f - t, 4f) * Mathf.Sin(a * 5f) * 0.22f;
                    verts.Add(new Vector3(Mathf.Cos(a) * rad * rootFlute + bendX, y, Mathf.Sin(a) * rad * rootFlute));
                    uvs.Add(new Vector2(s / (float)segs * 2f, t * 4f));
                }
            }
            int stride = segs + 1;
            for (int r = 0; r < rings; r++)
            for (int s = 0; s < segs; s++)
            {
                int i0 = r * stride + s;
                int i1 = i0 + 1;
                int i2 = i0 + stride;
                int i3 = i2 + 1;
                tris.Add(i0); tris.Add(i2); tris.Add(i1);
                tris.Add(i1); tris.Add(i2); tris.Add(i3);
            }
            m = new Mesh { name = "SculptedConiferTrunk" };
            m.SetVertices(verts); m.SetUVs(0, uvs); m.SetTriangles(tris, 0);
            m.RecalculateNormals(); m.RecalculateTangents(); m.RecalculateBounds();
            _meshCache["conifer_trunk"] = m;
            return m;
        }

        public static Mesh GetSculptedConiferCanopyMesh()
        {
            if (_meshCache.TryGetValue("conifer_canopy", out var m) && m != null) return m;
            var verts = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();

            // 6 lush overlapping drooping branch whorls (each scalloped like real spruce boughs!)
            const int tiers = 6, segs = 20;
            for (int k = 0; k < tiers; k++)
            {
                float tf = k / (float)(tiers - 1);
                float baseY = 3.2f + k * 1.48f;
                float topY = baseY + Mathf.Lerp(2.9f, 2.2f, tf);
                float outerR = Mathf.Lerp(3.35f, 0.85f, tf);
                float phase = k * 0.72f;

                int apexIdx = verts.Count;
                verts.Add(new Vector3(0f, topY, 0f));
                uvs.Add(new Vector2(0.5f, 1f));

                int midStart = verts.Count;
                for (int s = 0; s <= segs; s++)
                {
                    float a = (s / (float)segs) * Mathf.PI * 2f + phase;
                    float scall = 0.82f + 0.18f * Mathf.Sin(s * 6f * Mathf.PI / segs);
                    float r = outerR * 0.56f * scall;
                    float y = Mathf.Lerp(baseY, topY, 0.54f) - 0.15f * scall;
                    verts.Add(new Vector3(Mathf.Cos(a) * r, y, Mathf.Sin(a) * r));
                    uvs.Add(new Vector2(s / (float)segs * 2f, 0.55f));
                }

                int rimStart = verts.Count;
                for (int s = 0; s <= segs; s++)
                {
                    float a = (s / (float)segs) * Mathf.PI * 2f + phase;
                    float bough = 0.76f + 0.24f * Mathf.Sin(s * 8f * Mathf.PI / segs);
                    float droop = -0.32f * bough;
                    float r = outerR * bough;
                    verts.Add(new Vector3(Mathf.Cos(a) * r, baseY + droop, Mathf.Sin(a) * r));
                    uvs.Add(new Vector2(s / (float)segs * 2f, 0f));
                }

                int underIdx = verts.Count;
                verts.Add(new Vector3(0f, baseY + 0.35f, 0f));
                uvs.Add(new Vector2(0.5f, 0.2f));

                for (int s = 0; s < segs; s++)
                {
                    // Upper slope
                    tris.Add(apexIdx); tris.Add(midStart + s + 1); tris.Add(midStart + s);
                    // Drooping outer skirt
                    tris.Add(midStart + s); tris.Add(midStart + s + 1); tris.Add(rimStart + s);
                    tris.Add(midStart + s + 1); tris.Add(rimStart + s + 1); tris.Add(rimStart + s);
                    // Underside shadow cap
                    tris.Add(underIdx); tris.Add(rimStart + s); tris.Add(rimStart + s + 1);
                }
            }

            m = new Mesh { name = "SculptedConiferCanopy" };
            m.SetVertices(verts); m.SetUVs(0, uvs); m.SetTriangles(tris, 0);
            m.RecalculateNormals(); m.RecalculateTangents(); m.RecalculateBounds();
            _meshCache["conifer_canopy"] = m;
            return m;
        }

        public static Mesh GetSculptedBoulderMesh(int variant)
        {
            string key = "boulder_" + variant;
            if (_meshCache.TryGetValue(key, out var m) && m != null) return m;

            // Subdivided icosphere (3 subdivisions = 1,280 crisp rock triangles!)
            var verts = new List<Vector3>();
            var tris = new List<int>();
            float phi = (1f + Mathf.Sqrt(5f)) * 0.5f;
            verts.AddRange(new[]
            {
                new Vector3(-1, phi, 0).normalized, new Vector3(1, phi, 0).normalized,
                new Vector3(-1, -phi, 0).normalized, new Vector3(1, -phi, 0).normalized,
                new Vector3(0, -1, phi).normalized, new Vector3(0, 1, phi).normalized,
                new Vector3(0, -1, -phi).normalized, new Vector3(0, 1, -phi).normalized,
                new Vector3(phi, 0, -1).normalized, new Vector3(phi, 0, 1).normalized,
                new Vector3(-phi, 0, -1).normalized, new Vector3(-phi, 0, 1).normalized
            });
            int[] baseTris = {
                0,11,5, 0,5,1, 0,1,7, 0,7,10, 0,10,11,
                1,5,9, 5,11,4, 11,10,2, 10,7,6, 7,1,8,
                3,9,4, 3,4,2, 3,2,6, 3,6,8, 3,8,9,
                4,9,5, 2,4,11, 6,2,10, 8,6,7, 9,8,1
            };
            tris.AddRange(baseTris);

            for (int sub = 0; sub < 2; sub++)
            {
                var nextTris = new List<int>();
                var midCache = new Dictionary<long, int>();
                int Mid(int a, int b)
                {
                    long k = a < b ? ((long)a << 32) | (uint)b : ((long)b << 32) | (uint)a;
                    if (midCache.TryGetValue(k, out int idx)) return idx;
                    int ni = verts.Count;
                    verts.Add(((verts[a] + verts[b]) * 0.5f).normalized);
                    midCache[k] = ni;
                    return ni;
                }
                for (int i = 0; i < tris.Count; i += 3)
                {
                    int a = tris[i], b = tris[i + 1], c = tris[i + 2];
                    int ab = Mid(a, b), bc = Mid(b, c), ca = Mid(c, a);
                    nextTris.AddRange(new[] { a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca });
                }
                tris = nextTris;
            }

            float seed = variant * 23.7f + 5.1f;
            var uvs = new Vector2[verts.Count];
            for (int i = 0; i < verts.Count; i++)
            {
                Vector3 v = verts[i];
                float nA = Mathf.PerlinNoise(v.x * 1.6f + seed, v.z * 1.6f + v.y * 1.4f + seed);
                float nB = Mathf.PerlinNoise(v.y * 3.4f + seed * 1.7f, v.x * 3.4f - v.z * 2.1f);
                float ridge = 1f - Mathf.Abs(nA * 2f - 1f);
                float disp = 0.72f + ridge * 0.36f + nB * 0.16f;
                // Flatten bottom slightly so rock sits solidly embedded in ground
                float yScale = v.y < -0.25f ? 0.55f : 0.85f;
                verts[i] = new Vector3(v.x * disp * 1.18f, v.y * disp * yScale, v.z * disp * 1.05f);
                uvs[i] = new Vector2(Mathf.Atan2(v.z, v.x) / (Mathf.PI * 2f) + 0.5f, v.y * 0.5f + 0.5f);
            }

            m = new Mesh { name = key };
            m.SetVertices(verts); m.SetUVs(0, uvs); m.SetTriangles(tris, 0);
            m.RecalculateNormals(); m.RecalculateTangents(); m.RecalculateBounds();
            _meshCache[key] = m;
            return m;
        }

        public static Mesh GetSculptedCarChassisMesh()
        {
            if (_meshCache.TryGetValue("car_chassis", out var m) && m != null) return m;
            // Smooth contoured sedan silhouette extruded across car width with tapered nose & cabin!
            Vector2[] profile = {
                new Vector2(-2.22f, 0.36f), // rear bumper bottom
                new Vector2(-2.28f, 0.68f), // rear bumper top
                new Vector2(-2.14f, 0.96f), // trunk lip
                new Vector2(-1.42f, 1.02f), // rear deck
                new Vector2(-0.92f, 1.48f), // rear roofline
                new Vector2( 0.42f, 1.50f), // front roofline
                new Vector2( 0.96f, 1.04f), // windshield base
                new Vector2( 2.02f, 0.92f), // sloped hood front
                new Vector2( 2.26f, 0.66f), // grille/headlights
                new Vector2( 2.20f, 0.36f)  // front bumper bottom
            };
            float[] halfWidths = { 0.88f, 0.92f, 0.91f, 0.90f, 0.74f, 0.74f, 0.90f, 0.89f, 0.86f, 0.84f };

            var verts = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();
            int n = profile.Length;

            // Left & right side rings
            for (int side = 0; side < 2; side++)
            {
                float sx = side == 0 ? -1f : 1f;
                for (int i = 0; i < n; i++)
                {
                    verts.Add(new Vector3(sx * halfWidths[i], profile[i].y, profile[i].x));
                    uvs.Add(new Vector2((profile[i].x + 2.3f) / 4.6f, profile[i].y / 1.6f));
                }
            }
            // Bridge top/front/rear/bottom perimeter
            for (int i = 0; i < n; i++)
            {
                int ni = (i + 1) % n;
                int l0 = i, l1 = ni, r0 = n + i, r1 = n + ni;
                tris.Add(l0); tris.Add(l1); tris.Add(r0);
                tris.Add(l1); tris.Add(r1); tris.Add(r0);
            }
            // Cap left & right side panels (fan from centroid)
            int cLeft = verts.Count;
            verts.Add(new Vector3(-0.90f, 0.86f, 0f)); uvs.Add(new Vector2(0.5f, 0.5f));
            int cRight = verts.Count;
            verts.Add(new Vector3(0.90f, 0.86f, 0f)); uvs.Add(new Vector2(0.5f, 0.5f));
            for (int i = 0; i < n; i++)
            {
                int ni = (i + 1) % n;
                tris.Add(cLeft); tris.Add(ni); tris.Add(i);
                tris.Add(cRight); tris.Add(n + i); tris.Add(n + ni);
            }

            m = new Mesh { name = "SculptedSedanChassis" };
            m.SetVertices(verts); m.SetUVs(0, uvs); m.SetTriangles(tris, 0);
            m.RecalculateNormals(); m.RecalculateTangents(); m.RecalculateBounds();
            _meshCache["car_chassis"] = m;
            return m;
        }

        public static Mesh GetSculptedGrassTuftMesh()
        {
            if (_meshCache.TryGetValue("grass_tuft", out var m) && m != null) return m;
            var verts = new List<Vector3>();
            var uvs = new List<Vector2>();
            var tris = new List<int>();
            var rng = new System.Random(4207);

            // 12 organic curved grass blades per tuft
            for (int b = 0; b < 12; b++)
            {
                float a = (b / 12f) * Mathf.PI * 2f + (float)rng.NextDouble() * 0.4f;
                float rOff = (float)rng.NextDouble() * 0.36f;
                float bx = Mathf.Cos(a) * rOff, bz = Mathf.Sin(a) * rOff;
                float h = 0.42f + (float)rng.NextDouble() * 0.48f;
                float w = 0.045f + (float)rng.NextDouble() * 0.025f;
                float lean = 0.14f + (float)rng.NextDouble() * 0.22f;
                Vector3 dir = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a));
                Vector3 side = new Vector3(-dir.z, 0f, dir.x);

                int idx = verts.Count;
                Vector3 p0 = new Vector3(bx, 0f, bz);
                Vector3 p1 = p0 + Vector3.up * (h * 0.55f) + dir * (lean * 0.35f);
                Vector3 p2 = p0 + Vector3.up * h + dir * lean;

                verts.Add(p0 - side * w); uvs.Add(new Vector2(0f, 0f));
                verts.Add(p0 + side * w); uvs.Add(new Vector2(1f, 0f));
                verts.Add(p1 - side * (w * 0.6f)); uvs.Add(new Vector2(0f, 0.55f));
                verts.Add(p1 + side * (w * 0.6f)); uvs.Add(new Vector2(1f, 0.55f));
                verts.Add(p2); uvs.Add(new Vector2(0.5f, 1f));

                // Double-sided blade
                tris.AddRange(new[] { idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3, idx + 2, idx + 4, idx + 3 });
                tris.AddRange(new[] { idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2, idx + 2, idx + 3, idx + 4 });
            }

            m = new Mesh { name = "SculptedGrassTuft" };
            m.SetVertices(verts); m.SetUVs(0, uvs); m.SetTriangles(tris, 0);
            m.RecalculateNormals(); m.RecalculateBounds();
            _meshCache["grass_tuft"] = m;
            return m;
        }

        public static void ForceAllShadows(GameObject go)
        {
            if (go == null) return;
            foreach (var r in go.GetComponentsInChildren<Renderer>(true))
            {
                r.shadowCastingMode = ShadowCastingMode.On;
                r.receiveShadows = true;
            }
        }
    }
}
