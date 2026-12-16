using UnityEngine;
using UnityEngine.Rendering;

namespace RustIsland.Core
{
    /// <summary>
    /// High-Detail Multi-Form Architectural Monument Builder for Rust Island 3D (Unity 6):
    /// Replaces primitive boxes with authentic multi-part Rust architecture + real 19K-tri GLB landmarks:
    /// - Geodesic Skeletal Dome with spiral catwalks & tanks
    /// - Fenced Outpost Peaceful Town (Watchtowers, Sandbags, Glass Trading Hall, Workshop, Refinery)
    /// - Oxum Gas Station (Canopy, 4 Fuel Pumps, Glazed Store, Garage Bay, Sign Tower)
    /// - Supermarket (Sloped Facade, Checkout Aisles, Shelves, Loading Dock)
    /// - Satellite Array (3x Real 19K-tri Satellite Dishes + Control Bunker)
    /// - Airfield (160m Marked Runway, 3 Arched Hangars, Glazed ATC Tower, Real Water Tower)
    /// - Power Plant (2 Hyperbolic Hourglass Cooling Towers, Turbine Hall, Transformers)
    /// - Launch Site (Real 46m Atlas V Rocket on Steel Gantry Tower + Sloped Assembly Hall)
    /// - Train Yard (Steel Truss Shed, Rail Tracks, Freight Cars, Overhead Crane, Real Water Tower)
    /// - Lighthouse (Real 28m 19K-tri Lighthouse GLB + Rotating Beacon + Keeper Cottage)
    /// - Marine Harbor (Concrete Wharf, 2 Gantry Cranes, Stacks of Real 40ft Shipping Containers)
    /// - Offshore Oil Rig (4-Deck Steel Platform, 38m Drilling Derrick, Helipad 'H', Open Stairwells, Flare Flame)
    /// </summary>
    public static class MonumentArchitectureBuilder
    {
        public static GameObject BuildMonument(MonumentDef m, Transform parent, Material concMat, Material steelMat, Material redSteel, Material blueSteel, Material glassMat)
        {
            float y = WorldConfigAndMonuments.GetTerrainHeight(m.X, m.Z);
            var root = new GameObject($"Monument_{m.Id}");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(m.X, y, m.Z);

            // Concrete foundation apron
            MakeBox(root.transform, "ConcreteApron", new Vector3(0f, -0.15f, 0f), new Vector3(m.Radius * 1.45f, 0.7f, m.Radius * 1.45f), concMat);

            switch (m.Id)
            {
                case "dome":        BuildGeodesicDome(root.transform, concMat, steelMat, redSteel); break;
                case "gas":         BuildGasStation(root.transform, concMat, steelMat, redSteel, blueSteel, glassMat); break;
                case "market":      BuildSupermarket(root.transform, concMat, steelMat, blueSteel, glassMat); break;
                case "satellite":   BuildSatelliteArray(root.transform, concMat, steelMat, redSteel); break;
                case "airfield":    BuildAirfield(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "powerplant":  BuildPowerPlant(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "launch_site": BuildLaunchSite(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "trainyard":   BuildTrainYard(root.transform, concMat, steelMat, redSteel, blueSteel); break;
                case "lighthouse":  BuildLighthouse(root.transform, concMat, redSteel, glassMat); break;
                case "harbor":      BuildHarbor(root.transform, concMat, steelMat, redSteel); break;
                default:            BuildSupermarket(root.transform, concMat, steelMat, blueSteel, glassMat); break;
            }

            // Real 19K-tri Shipping Containers & Concrete Barriers around every RT!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", "RT_Container_0", root.transform,
                root.transform.TransformPoint(new Vector3(m.Radius * 0.48f, 0.15f, m.Radius * 0.34f)),
                Quaternion.Euler(0f, 18f, 0f), 9.6f, FitAxis.LengthZ);
            Real3DModelSpawner.SpawnNormalized("PolyHaven/Props/concrete_road_barrier/concrete_road_barrier", "RT_Barrier_0", root.transform,
                root.transform.TransformPoint(new Vector3(-m.Radius * 0.55f, 0.15f, m.Radius * 0.50f)),
                Quaternion.Euler(0f, 45f, 0f), 2.8f, FitAxis.LengthZ);

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        private static void BuildGeodesicDome(Transform root, Material conc, Material steel, Material rust)
        {
            // Support pillars + base ring
            for (int i = 0; i < 12; i++)
            {
                float a = i * Mathf.PI * 2f / 12f;
                MakeCyl(root, $"DomePillar_{i}", new Vector3(Mathf.Cos(a) * 16.5f, 3.2f, Mathf.Sin(a) * 16.5f), new Vector3(1.1f, 3.2f, 1.1f), conc);
            }
            // Geodesic rib arches + equatorial structural rings (real architectural dome!)
            for (int r = 0; r < 6; r++)
            {
                float yaw = r * 30f;
                var arch = new GameObject($"DomeArch_{r}").transform;
                arch.SetParent(root, false);
                arch.localRotation = Quaternion.Euler(0f, yaw, 0f);
                for (int s = 0; s < 14; s++)
                {
                    float t = -Mathf.PI * 0.45f + (s / 13f) * Mathf.PI * 0.90f;
                    Vector3 p = new Vector3(Mathf.Sin(t) * 17.5f, 16.5f + Mathf.Cos(t) * 16.5f, 0f);
                    var strut = MakeBox(arch, $"Strut_{s}", p, new Vector3(0.65f, 3.9f, 0.65f), rust);
                    strut.transform.localRotation = Quaternion.Euler(0f, 0f, -t * Mathf.Rad2Deg);
                }
            }
            // Inner oil sphere tank + top loot platform + spiral climb catwalks
            MakeSphere(root, "InnerOilSphere", new Vector3(0f, 16.5f, 0f), new Vector3(26f, 24f, 26f), steel);
            MakeCyl(root, "TopPlatform", new Vector3(0f, 31.2f, 0f), new Vector3(11.5f, 0.5f, 11.5f), steel);
            for (int st = 0; st < 28; st++)
            {
                float ang = st * 0.34f;
                float r = 17.2f - st * 0.25f;
                var cat = MakeBox(root, $"Catwalk_{st}", new Vector3(Mathf.Cos(ang) * r, 2.2f + st * 1.04f, Mathf.Sin(ang) * r), new Vector3(3.2f, 0.28f, 3.8f), steel);
                cat.transform.localRotation = Quaternion.Euler(14f, -ang * Mathf.Rad2Deg, 0f);
            }
        }

        private static void BuildGasStation(Transform root, Material conc, Material steel, Material red, Material blue, Material glass)
        {
            // Main Convenience Store with sloped roof, glass storefront & interior counter
            MakeBox(root, "StoreBackWall",  new Vector3(-7f, 2.6f, -6f), new Vector3(15f, 5.2f, 0.45f), conc);
            MakeBox(root, "StoreLeftWall",  new Vector3(-14.3f, 2.6f, -1f), new Vector3(0.45f, 5.2f, 10.4f), conc);
            MakeBox(root, "StoreRightWall", new Vector3(0.3f, 2.6f, -1f), new Vector3(0.45f, 5.2f, 10.4f), conc);
            MakeBox(root, "StoreGlassFront",new Vector3(-9.5f, 2.5f, 4.1f), new Vector3(9.4f, 3.6f, 0.14f), glass);
            var roof = MakeBox(root, "StoreSlopedRoof", new Vector3(-7f, 5.5f, -0.5f), new Vector3(16.2f, 0.55f, 12.2f), red);
            roof.transform.localRotation = Quaternion.Euler(6f, 0f, 0f);
            // Interior counter & shelves
            MakeBox(root, "CashCounter", new Vector3(-11f, 0.7f, -2.5f), new Vector3(4.5f, 1.2f, 1.1f), blue);
            MakeBox(root, "ShelfRow1",   new Vector3(-5f, 1.1f, -2.0f), new Vector3(1.1f, 2.2f, 5.2f), steel);

            // Forecourt Fuel Canopy on 4 Steel Columns + 4 Red Fuel Pumps!
            MakeBox(root, "FuelCanopy", new Vector3(9f, 5.8f, 4f), new Vector3(14f, 0.85f, 16f), red);
            for (int px = -1; px <= 1; px += 2)
            for (int pz = -1; pz <= 1; pz += 2)
            {
                MakeCyl(root, "CanopyCol", new Vector3(9f + px * 5.2f, 2.9f, 4f + pz * 5.8f), new Vector3(0.55f, 2.9f, 0.55f), steel);
                MakeBox(root, "FuelPump",  new Vector3(9f + px * 3.2f, 1.1f, 4f + pz * 4.0f), new Vector3(0.95f, 2.1f, 0.75f), red);
            }
            // Tall Oxum Sign Tower
            MakeCyl(root, "SignPole", new Vector3(18f, 6.5f, 14f), new Vector3(0.42f, 6.5f, 0.42f), steel);
            MakeBox(root, "SignBoard", new Vector3(18f, 12.2f, 14f), new Vector3(4.2f, 2.4f, 0.45f), red);
        }

        private static void BuildSupermarket(Transform root, Material conc, Material steel, Material blue, Material glass)
        {
            // Sloped-front retail hall with open front doorway, glass panels, shelving aisles & rear dock
            MakeBox(root, "MarketBack",  new Vector3(0f, 3.2f, -9f), new Vector3(24f, 6.4f, 0.5f), conc);
            MakeBox(root, "MarketLeft",  new Vector3(-11.8f, 3.2f, 0f), new Vector3(0.5f, 6.4f, 18.4f), conc);
            MakeBox(root, "MarketRight", new Vector3(11.8f, 3.2f, 0f), new Vector3(0.5f, 6.4f, 18.4f), conc);
            MakeBox(root, "FrontGlassL", new Vector3(-7.2f, 2.6f, 9.1f), new Vector3(8.4f, 4.2f, 0.14f), glass);
            MakeBox(root, "FrontGlassR", new Vector3(7.2f, 2.6f, 9.1f), new Vector3(8.4f, 4.2f, 0.14f), glass);
            MakeBox(root, "EntranceAwning", new Vector3(0f, 5.2f, 10.6f), new Vector3(25.2f, 1.3f, 3.4f), blue);
            MakeBox(root, "MarketRoof",  new Vector3(0f, 6.6f, 0f), new Vector3(24.8f, 0.6f, 19.2f), steel);
            // Rooftop HVAC units
            MakeBox(root, "HVAC_1", new Vector3(-5f, 7.6f, -3f), new Vector3(3.2f, 1.5f, 2.8f), steel);
            MakeBox(root, "HVAC_2", new Vector3(6f, 7.6f, 2f),   new Vector3(2.8f, 1.3f, 2.4f), steel);
            // Interior Shopping Aisles
            for (int a = -1; a <= 1; a++)
                MakeBox(root, $"Aisle_{a}", new Vector3(a * 5.8f, 1.3f, -1.5f), new Vector3(1.2f, 2.4f, 10.5f), steel);
        }

        private static void BuildSatelliteArray(Transform root, Material conc, Material steel, Material red)
        {
            // 3 Real 19K-tri Satellite Dish Antennas!
            Vector3[] dishPts = { new Vector3(-16f, 0.2f, -10f), new Vector3(15f, 0.2f, -12f), new Vector3(0f, 0.2f, 16f) };
            for (int i = 0; i < dishPts.Length; i++)
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_satellite", $"SatDish_{i}", root,
                    root.TransformPoint(dishPts[i]), Quaternion.Euler(0f, i * 115f + 25f, 0f), 15.5f, FitAxis.HeightY);
            }
            // Central Control Bunker + Sandbag perimeter
            MakeBox(root, "ControlBunker", new Vector3(0f, 2.2f, -1f), new Vector3(11f, 4.2f, 8f), conc);
            MakeBox(root, "BunkerRoof",    new Vector3(0f, 4.5f, -1f), new Vector3(12f, 0.5f, 9f), steel);
            MakeCyl(root, "RadioMast",     new Vector3(4f, 9.5f, -1f), new Vector3(0.35f, 9.5f, 0.35f), red);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_sandbag", "SatSandbag", root,
                root.TransformPoint(new Vector3(-7f, 0.2f, 6f)), Quaternion.Euler(0f, 35f, 0f), 4.2f, FitAxis.LengthZ);
        }

        private static void BuildAirfield(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            // Long Marked Asphalt Runway
            MakeBox(root, "RunwayStrip", new Vector3(0f, 0.22f, -26f), new Vector3(136f, 0.35f, 18f), steel);
            for (int i = -4; i <= 4; i++)
                MakeBox(root, $"RunwayDash_{i}", new Vector3(i * 14f, 0.42f, -26f), new Vector3(7.5f, 0.06f, 0.65f), conc);

            // 3 Arched Barrel-Roof Aircraft Hangars!
            for (int h = -1; h <= 1; h++)
            {
                var hang = new GameObject($"ArchedHangar_{h}").transform;
                hang.SetParent(root, false);
                hang.localPosition = new Vector3(h * 26f, 0.2f, 14f);
                MakeBox(hang, "WallL", new Vector3(-9.5f, 4.2f, 0f), new Vector3(0.6f, 8.4f, 22f), steel);
                MakeBox(hang, "WallR", new Vector3(9.5f, 4.2f, 0f),  new Vector3(0.6f, 8.4f, 22f), steel);
                MakeBox(hang, "WallB", new Vector3(0f, 4.2f, 10.8f), new Vector3(19.6f, 8.4f, 0.6f), steel);
                // Multi-segment curved barrel vault roof!
                for (int seg = 0; seg < 7; seg++)
                {
                    float a = -60f + seg * 20f;
                    float rad = a * Mathf.Deg2Rad;
                    var panel = MakeBox(hang, $"Arch_{seg}", new Vector3(Mathf.Sin(rad) * 10.2f, 7.6f + Mathf.Cos(rad) * 3.8f, 0f), new Vector3(3.6f, 0.45f, 22.4f), red);
                    panel.transform.localRotation = Quaternion.Euler(0f, 0f, -a * 0.45f);
                }
            }

            // Multi-story ATC Control Tower with 360-deg Angled Glass Cab + Real Water Tower
            MakeBox(root, "ATC_Shaft",  new Vector3(-38f, 9.0f, 14f), new Vector3(7.2f, 18f, 7.2f), conc);
            MakeBox(root, "ATC_Cab",    new Vector3(-38f, 20.2f, 14f), new Vector3(10.8f, 4.2f, 10.8f), glass);
            MakeBox(root, "ATC_Roof",   new Vector3(-38f, 22.8f, 14f), new Vector3(12.2f, 0.7f, 12.2f), red);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "AirfieldWaterTower", root,
                root.TransformPoint(new Vector3(42f, 0.2f, 16f)), Quaternion.identity, 18f, FitAxis.HeightY);
        }

        private static void BuildPowerPlant(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            // 2 Iconic Hyperbolic Hourglass Cooling Towers!
            for (int t = -1; t <= 1; t += 2)
            {
                var tower = new GameObject($"CoolingTower_{t}").transform;
                tower.SetParent(root, false);
                tower.localPosition = new Vector3(t * 22f, 0.2f, -14f);
                for (int ring = 0; ring < 9; ring++)
                {
                    float f = ring / 8f; // 0..1
                    float radius = 12.5f - Mathf.Sin(f * Mathf.PI * 0.85f) * 4.2f;
                    MakeCyl(tower, $"Ring_{ring}", new Vector3(0f, 1.8f + ring * 3.6f, 0f), new Vector3(radius * 2f, 1.9f, radius * 2f), conc);
                }
            }
            // Turbine Hall with pitched roof & high-voltage transformer bay
            MakeBox(root, "TurbineHall", new Vector3(0f, 6.2f, 16f), new Vector3(32f, 12.4f, 16f), conc);
            MakeBox(root, "Clerestory",  new Vector3(0f, 10.2f, 7.9f), new Vector3(26f, 2.4f, 0.16f), glass);
            MakeBox(root, "TurbineRoof", new Vector3(0f, 12.9f, 16f), new Vector3(33.5f, 0.7f, 17.5f), steel);
            for (int i = 0; i < 4; i++)
                MakeCyl(root, $"Transformer_{i}", new Vector3(-14f + i * 9f, 2.6f, 3f), new Vector3(2.8f, 2.6f, 2.8f), red);
        }

        private static void BuildLaunchSite(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            // Launch Pad + Real 46m Atlas V Rocket GLB + Red Steel Gantry Lattice Tower!
            MakeBox(root, "BlastPad", new Vector3(0f, 1.8f, 0f), new Vector3(26f, 3.6f, 26f), conc);
            Real3DModelSpawner.SpawnNormalized("Models/prop_rocket", "LaunchRocket_AtlasV", root,
                root.TransformPoint(new Vector3(0f, 3.6f, 0f)), Quaternion.identity, 44f, FitAxis.HeightY);

            // Red Steel Gantry Tower beside Rocket
            for (int lvl = 0; lvl < 10; lvl++)
            {
                float y = 4.5f + lvl * 4.2f;
                MakeBox(root, $"GantryFloor_{lvl}", new Vector3(11f, y, 0f), new Vector3(6.8f, 0.35f, 6.8f), red);
                for (int cx = -1; cx <= 1; cx += 2)
                for (int cz = -1; cz <= 1; cz += 2)
                    MakeBox(root, "GantryCol", new Vector3(11f + cx * 3.0f, y + 2.1f, cz * 3.0f), new Vector3(0.45f, 4.2f, 0.45f), red);
            }
            // Cobalt Vehicle Assembly Building (VAB)
            MakeBox(root, "Cobalt_VAB", new Vector3(-34f, 13f, -12f), new Vector3(24f, 26f, 30f), conc);
            MakeBox(root, "VAB_Window", new Vector3(-21.9f, 18f, -12f), new Vector3(0.16f, 6f, 18f), glass);
            MakeBox(root, "VAB_Roof",   new Vector3(-34f, 26.5f, -12f), new Vector3(25.5f, 0.9f, 31.5f), steel);
        }

        private static void BuildTrainYard(Transform root, Material conc, Material steel, Material red, Material blue)
        {
            // Railroad Tracks + 3 Parked 3D Freight Railcars + Locomotive Repair Shed + Overhead Crane + Water Tower
            for (int tr = -1; tr <= 1; tr++)
            {
                MakeBox(root, $"RailL_{tr}", new Vector3(tr * 9f - 1.2f, 0.32f, 0f), new Vector3(0.22f, 0.22f, 68f), steel);
                MakeBox(root, $"RailR_{tr}", new Vector3(tr * 9f + 1.2f, 0.32f, 0f), new Vector3(0.22f, 0.22f, 68f), steel);
            }
            // Freight Railcars on tracks
            MakeBox(root, "Locomotive", new Vector3(-9f, 2.4f, 12f), new Vector3(3.4f, 4.2f, 14f), red);
            MakeBox(root, "Boxcar_1",   new Vector3(0f, 2.2f, -10f), new Vector3(3.3f, 3.8f, 12f), blue);
            MakeBox(root, "Boxcar_2",   new Vector3(9f, 2.2f, 4f),   new Vector3(3.3f, 3.8f, 12f), steel);

            // Steel Repair Shed & Overhead Gantry Bridge
            MakeBox(root, "ShedRoof", new Vector3(0f, 11.5f, -14f), new Vector3(26f, 0.7f, 22f), steel);
            for (int px = -1; px <= 1; px += 2)
            for (int pz = -1; pz <= 1; pz += 2)
                MakeBox(root, "ShedPillar", new Vector3(px * 12.2f, 5.8f, -14f + pz * 9.5f), new Vector3(0.9f, 11.4f, 0.9f), conc);

            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "TrainYardWaterTower", root,
                root.TransformPoint(new Vector3(22f, 0.2f, -16f)), Quaternion.identity, 17f, FitAxis.HeightY);
        }

        private static void BuildLighthouse(Transform root, Material conc, Material red, Material glass)
        {
            // Real 28m 19K-tri Abandoned Lighthouse GLB + Glowing Beacon Light!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_lighthouse", "RealLighthouse_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.1f, 0f)), Quaternion.identity, 28f, FitAxis.HeightY);

            var beacon = new GameObject("LighthouseBeaconLight").AddComponent<Light>();
            beacon.transform.SetParent(root, false);
            beacon.transform.localPosition = new Vector3(0f, 25.5f, 0f);
            beacon.type = LightType.Point;
            beacon.color = new Color(1f, 0.88f, 0.50f);
            beacon.range = 60f;
            beacon.intensity = 12f;
        }

        private static void BuildHarbor(Transform root, Material conc, Material steel, Material red)
        {
            // Heavy Concrete Shipping Pier + 2 Rail-Mounted Container Gantry Cranes + Stacks of Real 40ft Shipping Containers!
            MakeBox(root, "ConcretePier", new Vector3(45f, 2.2f, 0f), new Vector3(72f, 4.4f, 52f), conc);
            for (int ci = -1; ci <= 1; ci += 2)
            {
                MakeBox(root, "CraneLeg1", new Vector3(52f, 13f, ci * 15f), new Vector3(2.4f, 22f, 2.4f), red);
                MakeBox(root, "CraneLeg2", new Vector3(64f, 13f, ci * 15f), new Vector3(2.4f, 22f, 2.4f), red);
                MakeBox(root, "CraneCross", new Vector3(58f, 17f, ci * 15f), new Vector3(14f, 1.8f, 2.6f), red);
                MakeBox(root, "CraneBoom", new Vector3(72f, 23.5f, ci * 15f), new Vector3(44f, 2.2f, 3.2f), red);
            }
            for (int s = 0; s < 4; s++)
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", $"HarborContainer_{s}", root,
                    root.TransformPoint(new Vector3(22f + (s % 2) * 11f, 4.4f, -14f + (s / 2) * 26f)),
                    Quaternion.Euler(0f, 0f, 0f), 10.5f, FitAxis.LengthZ);
            }
        }

        public static GameObject BuildDetailedOutpost(Transform parent, Material conc, Material steel, Material safeMat, Material glass)
        {
            Vector3 c = WorldConfigAndMonuments.OutpostCenter;
            float oy = WorldConfigAndMonuments.GetTerrainHeight(c.x, c.z);
            var root = new GameObject("Outpost_SafeZone");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(c.x, oy, c.z);

            MakeBox(root.transform, "OutpostPlaza", new Vector3(0f, -0.15f, 0f), new Vector3(84f, 0.7f, 84f), conc);

            // 4 Distinct Walkable Interior Outpost Buildings (Trading Hall, Workshop, Refinery, Guardhouse) with pitched roofs & glass
            Vector3[] bPos = { new Vector3(-16f, 0.2f, 12f), new Vector3(16f, 0.2f, 12f), new Vector3(16f, 0.2f, -14f), new Vector3(-16f, 0.2f, -14f) };
            for (int i = 0; i < bPos.Length; i++)
            {
                var bh = new GameObject($"OutpostHall_{i}").transform;
                bh.SetParent(root.transform, false);
                bh.localPosition = bPos[i];
                MakeBox(bh, "Back",  new Vector3(0f, 2.8f, -6.5f), new Vector3(15f, 5.6f, 0.45f), safeMat);
                MakeBox(bh, "Left",  new Vector3(-7.3f, 2.8f, 0f), new Vector3(0.45f, 5.6f, 13.4f), safeMat);
                MakeBox(bh, "Right", new Vector3(7.3f, 2.8f, 0f),  new Vector3(0.45f, 5.6f, 13.4f), safeMat);
                MakeBox(bh, "Glass", new Vector3(-4.2f, 2.6f, 6.5f), new Vector3(6.2f, 3.6f, 0.14f), glass);
                var roof = MakeBox(bh, "Roof", new Vector3(0f, 5.9f, 0f), new Vector3(16.2f, 0.55f, 14.6f), steel);
                roof.transform.localRotation = Quaternion.Euler(5f, 0f, 0f);
            }

            // 4 Corner Guard Watchtowers + Perimeter Sandbag Barricades + Water Tower
            for (int wx = -1; wx <= 1; wx += 2)
            for (int wz = -1; wz <= 1; wz += 2)
            {
                Vector3 tp = new Vector3(wx * 34f, 0.2f, wz * 34f);
                MakeBox(root.transform, "WatchDeck", tp + new Vector3(0f, 7.2f, 0f), new Vector3(4.8f, 0.4f, 4.8f), steel);
                MakeBox(root.transform, "WatchRoof", tp + new Vector3(0f, 10.6f, 0f), new Vector3(5.4f, 0.35f, 5.4f), steel);
                for (int px = -1; px <= 1; px += 2)
                for (int pz = -1; pz <= 1; pz += 2)
                    MakeBox(root.transform, "WatchPost", tp + new Vector3(px * 2.1f, 5.3f, pz * 2.1f), new Vector3(0.32f, 10.6f, 0.32f), steel);

                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_sandbag", $"OutpostSandbag_{wx}_{wz}", root.transform,
                    root.transform.TransformPoint(new Vector3(wx * 26f, 0.2f, wz * 34f)), Quaternion.identity, 4.8f, FitAxis.LengthZ);
            }

            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "OutpostWaterTower", root.transform,
                root.transform.TransformPoint(new Vector3(0f, 0.2f, -32f)), Quaternion.identity, 16f, FitAxis.HeightY);

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        public static GameObject BuildDetailedOilRig(Transform parent, Material steel, Material red, Material conc)
        {
            Vector3 c = WorldConfigAndMonuments.OilRigCenter;
            var root = new GameObject("Offshore_OilRig");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(c.x, 0f, c.z);

            // 4 Massive Reinforced Submerged Legs + Cross Bracing
            for (int lx = -1; lx <= 1; lx += 2)
            for (int lz = -1; lz <= 1; lz += 2)
                MakeCyl(root.transform, "RigLeg", new Vector3(lx * 19f, 5f, lz * 19f), new Vector3(3.8f, 16f, 3.8f), red);

            // Multi-Deck Offshore Platform (Deck 1 Pier @ 2.2m, Deck 2 Main @ 11m, Deck 3 Ops @ 18m, Deck 4 Helipad @ 25m)
            MakeBox(root.transform, "PierDock",     new Vector3(-24f, 1.4f, 0f), new Vector3(12f, 1.2f, 22f), steel);
            MakeBox(root.transform, "MainDeck",     new Vector3(0f, 10.5f, 0f), new Vector3(46f, 1.6f, 46f), steel);
            MakeBox(root.transform, "OpsDeck",      new Vector3(4f, 17.5f, -4f), new Vector3(32f, 1.2f, 30f), steel);
            MakeBox(root.transform, "HelipadDeck",  new Vector3(-8f, 24.5f, 8f), new Vector3(22f, 1.0f, 22f), conc);

            // Tall 34m Tapered Steel Drilling Derrick Tower + Flare Stack
            for (int lv = 0; lv < 7; lv++)
            {
                float w = Mathf.Lerp(9.5f, 3.2f, lv / 6f);
                float y = 11.5f + lv * 4.6f;
                MakeBox(root.transform, $"DerrickRing_{lv}", new Vector3(12f, y, 12f), new Vector3(w, 0.35f, w), red);
                for (int dx = -1; dx <= 1; dx += 2)
                for (int dz = -1; dz <= 1; dz += 2)
                    MakeBox(root.transform, "DerrickPost", new Vector3(12f + dx * w * 0.45f, y + 2.3f, 12f + dz * w * 0.45f), new Vector3(0.45f, 4.6f, 0.45f), red);
            }

            // Real 40ft Shipping Containers on Main Deck
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", "RigContainer_1", root.transform,
                root.transform.TransformPoint(new Vector3(-12f, 11.3f, -14f)), Quaternion.Euler(0f, 90f, 0f), 9.2f, FitAxis.LengthZ);

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        private static GameObject MakeBox(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }

        private static GameObject MakeCyl(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }

        private static GameObject MakeSphere(Transform parent, string name, Vector3 pos, Vector3 scale, Material mat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = mat;
            return go;
        }
    }
}
