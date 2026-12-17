using System;
using UnityEngine;

namespace RustIsland.Core
{
    public enum BiomeType { Forest, Desert, Snow }

    [Serializable]
    public struct MonumentDef
    {
        public string Id;
        public string Name;
        public float X;
        public float Z;
        public float Radius;
        public float Radiation;
        public string CardTag;
        public bool HasScientists;
    }

    [Serializable]
    public struct RoadLink
    {
        public float X0, Z0, X1, Z1, HalfWidth;
        public RoadLink(float x0, float z0, float x1, float z1, float hw)
        {
            X0 = x0; Z0 = z0; X1 = x1; Z1 = z1; HalfWidth = hw;
        }
    }

    public static class WorldConfigAndMonuments
    {
        public const float IslandSize = 8800f;
        public const float RingRoadRadius = 2450f;
        public const float WaterY = 0.0f;

        // 9x9 Rust Sector Grid (A0..I8, ~978m x 978m each).
        // Spawn (0, 3145) sits safely inside Sector E1 so single-sector streaming keeps the full coastal vista loaded!
        public const int SectorGridCount = 9;
        public const float SectorSize = IslandSize / SectorGridCount;

        public static readonly Vector3 OutpostCenter = new Vector3(120f, 0f, 1820f);
        public const float OutpostRadius = 76f;

        public static readonly Vector3 OilRigCenter = new Vector3(4150f, 0f, -2950f);
        public const float OilRigRadius = 48f;

        // Harbor Concrete Pier spans X = [3749 .. 3821] at Y = 4.4m -> Cargo (half-width 9.2m) docks flush alongside at X = 3830.6 so gangways walk straight onto open deck!
        public static readonly Vector3 HarborDockPos = new Vector3(3830.6f, 0f, 0f);
        public const float HarborPierEdgeX = 3821f;
        public const float HarborPierY = 4.4f;

        public static readonly MonumentDef[] Monuments =
        {
            new MonumentDef { Id = "dome",        Name = "Сфера (Dome)",   X =     0, Z =  -290, Radius = 38, Radiation = 1.00f, CardTag = "RED",        HasScientists = true  },
            new MonumentDef { Id = "gas",         Name = "Заправка Oxum",  X = -1950, Z =  -780, Radius = 32, Radiation = 0.00f, CardTag = "GREEN",      HasScientists = false },
            new MonumentDef { Id = "market",      Name = "Супермаркет",    X =  1980, Z = -1250, Radius = 32, Radiation = 0.00f, CardTag = "GREEN",      HasScientists = false },
            new MonumentDef { Id = "satellite",   Name = "Спутники",       X = -2050, Z =  1620, Radius = 36, Radiation = 0.70f, CardTag = "GREEN->BLUE",HasScientists = true  },
            new MonumentDef { Id = "airfield",    Name = "Аэродром",       X =  2050, Z =  1680, Radius = 46, Radiation = 0.00f, CardTag = "GREEN/BLUE", HasScientists = true  },
            new MonumentDef { Id = "powerplant",  Name = "Электростанция", X = -1680, Z = -2280, Radius = 48, Radiation = 0.55f, CardTag = "BLUE->RED",  HasScientists = true  },
            new MonumentDef { Id = "lighthouse",  Name = "Маяк",           X = -3320, Z =   -90, Radius = 28, Radiation = 0.00f, CardTag = "GREEN",      HasScientists = false },
            new MonumentDef { Id = "launch_site", Name = "Космодром",      X =  1420, Z = -2320, Radius = 62, Radiation = 1.15f, CardTag = "RED",        HasScientists = true  },
            new MonumentDef { Id = "trainyard",   Name = "Ж/Д Депо",       X = -1580, Z =   420, Radius = 54, Radiation = 0.45f, CardTag = "BLUE->RED",  HasScientists = true  },
            new MonumentDef { Id = "harbor",      Name = "Морской Порт",   X =  3740, Z =     0, Radius = 64, Radiation = 0.00f, CardTag = "GREEN->BLUE",HasScientists = false },
            new MonumentDef { Id = "quarry_hqm",    Name = "МВК Карьер",      X =  -620, Z = -1420, Radius = 36, Radiation = 0.00f, CardTag = "DIESEL",     HasScientists = false },
            new MonumentDef { Id = "quarry_sulfur", Name = "Серный Карьер",   X =  1260, Z =   740, Radius = 36, Radiation = 0.00f, CardTag = "DIESEL",     HasScientists = false },
            new MonumentDef { Id = "quarry_metal",  Name = "Железный Карьер", X = -1120, Z =   960, Radius = 36, Radiation = 0.00f, CardTag = "DIESEL",     HasScientists = false }
        };

        public static readonly RoadLink[] RoadLinks =
        {
            new RoadLink(-3290,   -85, -2450,     0, 5.4f),
            new RoadLink(-2450,     0,  2450,     0, 5.8f),
            new RoadLink( 2450,     0,  3684,     0, 5.8f),
            new RoadLink(    0, -2450,     0,  2450, 5.8f),
            new RoadLink(    0,  1820,    78,  1820, 5.4f),
            new RoadLink(-2272,  -908, -1950,  -780, 5.2f),
            new RoadLink(-1950,  -780, -1580,   420, 5.0f),
            new RoadLink(-1580,   420, -1580,     0, 5.2f),
            new RoadLink(-1454, -1973, -1680, -2280, 5.4f),
            new RoadLink( 1278, -2090,  1420, -2320, 5.4f),
            new RoadLink( 2072, -1308,  1980, -1250, 5.2f),
            new RoadLink( 1980, -1250,  1980,     0, 5.0f),
            new RoadLink( 1894,  1552,  2050,  1680, 5.4f),
            new RoadLink(  195,  1820,  2004,  1680, 5.0f),
            new RoadLink(-1920,  1517, -2050,  1620, 5.4f),
            new RoadLink(    0,  1820, -2014,  1620, 5.0f),
            // Northern Coastal Spur Road connecting Spawn Coast Bluff directly to Ring Road & Outpost!
            new RoadLink(   26,  3195,     0,  2450, 5.6f),
            // Quarry Access Roads (HQM Quarry, Sulfur Quarry, Metal Quarry)
            new RoadLink(    0, -1420,  -620, -1420, 5.2f),
            new RoadLink( 1260,     0,  1260,   740, 5.2f),
            new RoadLink(-1120,  1550, -1120,   960, 5.2f)
        };

        public static void GetSectorCoords(float x, float z, out int col, out int row)
        {
            float half = IslandSize * 0.5f;
            col = Mathf.Clamp(Mathf.FloorToInt((x + half) / SectorSize), 0, SectorGridCount - 1);
            row = Mathf.Clamp(Mathf.FloorToInt((half - z) / SectorSize), 0, SectorGridCount - 1);
        }

        public static string GetSectorName(int col, int row)
        {
            char c = (char)('A' + Mathf.Clamp(col, 0, SectorGridCount - 1));
            return $"{c}{Mathf.Clamp(row, 0, SectorGridCount - 1)}";
        }

        public static string GetSectorNameAt(float x, float z)
        {
            GetSectorCoords(x, z, out int col, out int row);
            return GetSectorName(col, row);
        }

        /// <summary>
        /// Organic multi-peninsula, cove & bay Rust coastline (NEVER a square or plain circle!).
        /// Keeps Spawn Coastal Bluff (north, 90 deg), Lighthouse Western Cape (~180 deg) & Harbor Eastern Bay (0 deg) cleanly aligned.
        /// </summary>
        public static float GetCoastRadius(float angleRad)
        {
            float deg = angleRad * Mathf.Rad2Deg;
            float baseR = 3520f
                + Mathf.Sin(angleRad * 2f + 0.55f) * 310f
                + Mathf.Cos(angleRad * 3f - 0.72f) * 265f
                + Mathf.Sin(angleRad * 5f + 1.15f) * 185f
                + Mathf.Cos(angleRad * 7f - 0.35f) * 115f
                + Mathf.Sin(angleRad * 11f + 2.1f) * 65f;

            // Dramatic coastal bays & headlands for unmistakable realistic archipelago silhouette
            float nwCove      = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg,  118f) / 14f, 2f)) * 580f;
            float swBay       = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg, -148f) / 16f, 2f)) * 620f;
            float seLagoon    = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg,  -34f) / 15f, 2f)) * 560f;
            float southFjord  = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg,  -92f) / 13f, 2f)) * 490f;

            float eastHarborCape = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg,   0f) / 14f, 2f)) * 440f;
            float westLightCape  = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg, 180f) / 12f, 2f)) * 480f;
            float nePeninsula    = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg,  42f) / 18f, 2f)) * 420f;

            float r = baseR - nwCove - swBay - seLagoon - southFjord + eastHarborCape + westLightCape + nePeninsula;

            // Preserve spawn coastal bluff (around 90 deg) cleanly at ~3690m so spawn meadow & grass carpet stay lush!
            float spawnAnchor = Mathf.Exp(-Mathf.Pow(Mathf.DeltaAngle(deg, 90f) / 13f, 2f));
            r = Mathf.Lerp(r, 3690f, spawnAnchor * 0.90f);

            return Mathf.Clamp(r, 2720f, 4080f);
        }

        /// <summary>
        /// Distinct, balanced 3-Biome Rust Island Layout (Forest / Golden Desert / Alpine Snow):
        /// - Alpine Snow & Tundra: Southern third + high mountain peaks (Launch Site, Powerplant, HQM Quarry)
        /// - Golden Arid Desert: Eastern & Mid-Eastern third (Airfield, Supermarket, Sulfur Quarry, Harbor) with Cacti & Palms
        /// - Temperate Forest & Open Grassy Meadows: Northern coast (Spawn!), Outpost, Dome, Train Yard, Oxum, Lighthouse
        /// </summary>
        public static BiomeType GetBiomeAt(float x, float z)
        {
            float snowEdge = -180f + Mathf.Sin(x * 0.0014f + 0.5f) * 360f + Mathf.Cos(x * 0.0030f) * 140f;
            if (z < snowEdge) return BiomeType.Snow;

            float desertWestEdge = 240f + Mathf.Sin(z * 0.0015f - 0.45f) * 280f + Mathf.Cos(z * 0.0034f) * 120f;
            float desertNorthEdge = 2820f + Mathf.Sin(x * 0.0018f) * 240f;
            if (x > desertWestEdge && z < desertNorthEdge) return BiomeType.Desert;

            return BiomeType.Forest;
        }

        public static float DistToRoadNetwork(float x, float z)
        {
            float minD = Mathf.Abs(Mathf.Sqrt(x * x + z * z) - RingRoadRadius);
            for (int i = 0; i < RoadLinks.Length; i++)
            {
                var r = RoadLinks[i];
                float vx = r.X1 - r.X0, vz = r.Z1 - r.Z0;
                float lenSq = vx * vx + vz * vz;
                if (lenSq < 1f) continue;
                float t = Mathf.Clamp01(((x - r.X0) * vx + (z - r.Z0) * vz) / lenSq);
                float d = Mathf.Sqrt(Mathf.Pow(x - (r.X0 + vx * t), 2) + Mathf.Pow(z - (r.Z0 + vz * t), 2));
                if (d < minD) minD = d;
            }
            return minD;
        }

        public static bool IsInSafeZone(Vector3 pos)
        {
            return Vector2.Distance(new Vector2(pos.x, pos.z), new Vector2(OutpostCenter.x, OutpostCenter.z)) <= OutpostRadius;
        }

        public static float GetTerrainHeight(float x, float z)
        {
            float r = Mathf.Sqrt(x * x + z * z);
            float coastAngle = Mathf.Atan2(z, x);
            float coastR = GetCoastRadius(coastAngle);
            float radialMask = Mathf.Clamp01((coastR - r) / 560f);

            float h = 2.4f
                + Mathf.Sin(x * 0.0022f) * Mathf.Cos(z * 0.0020f) * 13.5f
                + Mathf.Sin(x * 0.0055f + 1.2f) * Mathf.Sin(z * 0.0051f) * 5.2f
                + Mathf.Cos((x + z) * 0.011f) * 1.9f;

            // Alpine elevation ridges in Snow biome + undulating dunes/mesas in Desert biome
            BiomeType biome = GetBiomeAt(x, z);
            if (biome == BiomeType.Snow)
                h += Mathf.Abs(Mathf.Sin(x * 0.0017f - z * 0.0014f)) * 14.5f;
            else if (biome == BiomeType.Desert)
                h += Mathf.Sin(x * 0.0038f + z * 0.0029f) * 4.5f;

            h = Mathf.Lerp(-8.5f, Mathf.Max(1.6f, h + 6.5f), radialMask);

            // Smooth Harbor Terminal Yard (3.0m) + Deep Cargo Shipping Basin (-6.2m east of x=3812)
            if (x > 3620f && x < 3980f && Mathf.Abs(z) < 120f)
            {
                float zFade = Mathf.Clamp01((120f - Mathf.Abs(z)) / 32f);
                if (x <= 3802f)
                {
                    float xFade = Mathf.Clamp01((x - 3620f) / 64f);
                    h = Mathf.Lerp(h, 3.0f, xFade * zFade);
                }
                else
                {
                    float basinT = Mathf.Clamp01((x - 3802f) / 14f);
                    h = Mathf.Lerp(h, Mathf.Lerp(3.0f, -6.2f, basinT), zFade);
                }
            }

            // Flatten pads under all Land Monuments & Outpost
            for (int i = 0; i < Monuments.Length; i++)
            {
                var m = Monuments[i];
                if (m.Id == "harbor") continue;
                float dm = Mathf.Sqrt((x - m.X) * (x - m.X) + (z - m.Z) * (z - m.Z));
                if (dm < m.Radius + 28f)
                {
                    float blend = Mathf.Clamp01((m.Radius + 28f - dm) / 28f);
                    float target = m.Id == "lighthouse" ? 4.4f : (m.Id == "dome" ? 14.2f : 8.5f);
                    h = Mathf.Lerp(h, target, blend);
                }
            }

            float dOut = Mathf.Sqrt((x - OutpostCenter.x) * (x - OutpostCenter.x) + (z - OutpostCenter.z) * (z - OutpostCenter.z));
            if (dOut < OutpostRadius + 30f)
            {
                float blend = Mathf.Clamp01((OutpostRadius + 30f - dOut) / 30f);
                h = Mathf.Lerp(h, 8.2f, blend);
            }
            return h;
        }
    }
}
