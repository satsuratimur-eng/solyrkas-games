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

        public static readonly Vector3 OutpostCenter = new Vector3(120f, 0f, 1480f);
        public const float OutpostRadius = 76f;

        public static readonly Vector3 OilRigCenter = new Vector3(4150f, 0f, -2950f);
        public const float OilRigRadius = 48f;

        public static readonly Vector3 HarborDockPos = new Vector3(3860f, 0f, 0f);
        public const float HarborPierEdgeX = 3848f;
        public const float HarborPierY = 3.15f;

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
            new MonumentDef { Id = "harbor",      Name = "Морской Порт",   X =  3740, Z =     0, Radius = 64, Radiation = 0.00f, CardTag = "GREEN->BLUE",HasScientists = false }
        };

        public static readonly RoadLink[] RoadLinks =
        {
            new RoadLink(-3290,   -85, -2450,     0, 5.4f),
            new RoadLink(-2450,     0,  2450,     0, 5.8f),
            new RoadLink( 2450,     0,  3684,     0, 5.8f),
            new RoadLink(    0, -2450,     0,  2450, 5.8f),
            new RoadLink(    0,  1480,    78,  1480, 5.4f),
            new RoadLink(-2272,  -908, -1950,  -780, 5.2f),
            new RoadLink(-1950,  -780, -1580,   420, 5.0f),
            new RoadLink(-1580,   420, -1580,     0, 5.2f),
            new RoadLink(-1454, -1973, -1680, -2280, 5.4f),
            new RoadLink( 1278, -2090,  1420, -2320, 5.4f),
            new RoadLink( 2072, -1308,  1980, -1250, 5.2f),
            new RoadLink( 1980, -1250,  1980,     0, 5.0f),
            new RoadLink( 1894,  1552,  2050,  1680, 5.4f),
            new RoadLink(  195,  1480,  2004,  1680, 5.0f),
            new RoadLink(-1920,  1517, -2050,  1620, 5.4f),
            new RoadLink(    0,  1480, -2014,  1620, 5.0f)
        };

        public static BiomeType GetBiomeAt(float x, float z)
        {
            if (z < -720f + Mathf.Sin(x * 0.0012f) * 280f) return BiomeType.Snow;
            // Keep the scenic north coastal bluff (z > 2400) lush olive coastal meadow like Rust!
            if (z > 680f + Mathf.Cos(x * 0.0013f) * 260f && z < 2380f) return BiomeType.Desert;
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
            float coastR = 3740f + Mathf.Sin(coastAngle * 3f) * 190f + Mathf.Cos(coastAngle * 5f) * 110f;
            float radialMask = Mathf.Clamp01((coastR - r) / 560f);

            float h = 2.4f
                + Mathf.Sin(x * 0.0022f) * Mathf.Cos(z * 0.0020f) * 13.5f
                + Mathf.Sin(x * 0.0055f + 1.2f) * Mathf.Sin(z * 0.0051f) * 5.2f
                + Mathf.Cos((x + z) * 0.011f) * 1.9f;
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
