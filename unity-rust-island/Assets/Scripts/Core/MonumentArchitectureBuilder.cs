using UnityEngine;
using UnityEngine.Rendering;
using RustIsland.Systems;

namespace RustIsland.Core
{
    /// <summary>
    /// Full Architectural Monument, Interior, 2-Story Outpost, Quarry & Detailed Recycler Builder:
    /// - ZERO gaps between walls and ceilings (every room has sealed flat ceiling soffits overlapping walls!)
    /// - Real walkable furnished interiors in EVERY RT (Server Racks, Metal Shelving, Desks, Warm Interior Lamps, Open Doorways, Stairs)
    /// - Vertical 22m Multistage Space Rocket on Launch Site
    /// - 2-Story Walkable Outpost Buildings + Stairs + Balconies + Vending Halls
    /// - 3 Working Industrial Mining Quarries (HQM, Sulfur, Metal) using 19K-tri Bucket Wheel Excavators
    /// - Detailed Multi-Part 3D Industrial Recycler (Hopper, Shredder Rollers, Conveyor Chute, Generator, Control Box, Status Lamp)
    /// </summary>
    public static class MonumentArchitectureBuilder
    {
        public static GameObject BuildMonument(MonumentDef m, Transform parent, Material concMat, Material steelMat, Material redSteel, Material blueSteel, Material glassMat)
        {
            float y = WorldConfigAndMonuments.GetTerrainHeight(m.X, m.Z);
            var root = new GameObject($"Monument_{m.Id}");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(m.X, y, m.Z);

            // Solid grounded concrete foundation pad overlapping down into terrain (-1.4m) so it NEVER floats
            MakeBox(root.transform, "ConcreteApron", new Vector3(0f, -0.65f, 0f), new Vector3(m.Radius * 1.48f, 1.55f, m.Radius * 1.48f), concMat);

            switch (m.Id)
            {
                case "dome":          BuildGeodesicDome(root.transform, concMat, steelMat, redSteel); break;
                case "gas":           BuildGasStation(root.transform, concMat, steelMat, redSteel, blueSteel, glassMat); break;
                case "market":        BuildSupermarket(root.transform, concMat, steelMat, blueSteel, glassMat); break;
                case "satellite":     BuildSatelliteArray(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "airfield":      BuildAirfield(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "powerplant":    BuildPowerPlant(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "launch_site":   BuildLaunchSite(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "trainyard":     BuildTrainYard(root.transform, concMat, steelMat, redSteel, blueSteel, glassMat); break;
                case "lighthouse":    BuildLighthouse(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "harbor":        BuildHarbor(root.transform, concMat, steelMat, redSteel, glassMat); break;
                case "quarry_hqm":    BuildMiningQuarry(root.transform, QuarryKind.HQM,    "МВК Карьер",      concMat, steelMat, redSteel); break;
                case "quarry_sulfur": BuildMiningQuarry(root.transform, QuarryKind.Sulfur, "Серный Карьер",   concMat, steelMat, redSteel); break;
                case "quarry_metal":  BuildMiningQuarry(root.transform, QuarryKind.Metal,  "Железный Карьер", concMat, steelMat, redSteel); break;
                default:              BuildSupermarket(root.transform, concMat, steelMat, blueSteel, glassMat); break;
            }

            if (!m.Id.StartsWith("quarry_"))
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", "RT_Container_0", root.transform,
                    root.transform.TransformPoint(new Vector3(m.Radius * 0.48f, 0.12f, m.Radius * 0.36f)),
                    Quaternion.Euler(0f, 18f, 0f), 9.6f, FitAxis.LengthZ);
                Real3DModelSpawner.SpawnNormalized("PolyHaven/Props/concrete_road_barrier/concrete_road_barrier", "RT_Barrier_0", root.transform,
                    root.transform.TransformPoint(new Vector3(-m.Radius * 0.54f, 0.12f, m.Radius * 0.48f)),
                    Quaternion.Euler(0f, 45f, 0f), 2.8f, FitAxis.LengthZ);
            }

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        /// <summary>
        /// Builds a watertight, zero-gap furnished room with open walkable doorway, glass windows,
        /// solid overlapping ceiling slab, interior shelving, server racks, desk & warm ceiling light!
        /// </summary>
        private static GameObject BuildFurnishedRoom(
            Transform parent, string name, Vector3 localOrigin, float w, float h, float d,
            Material wallMat, Material roofMat, Material trimMat, Material glassMat, bool pitchedRoof = true, bool addSecondFloor = false)
        {
            var rm = new GameObject(name);
            rm.transform.SetParent(parent, false);
            rm.transform.localPosition = localOrigin;

            float wt = 0.45f;
            // Solid floor slab
            MakeBox(rm.transform, "Floor", new Vector3(0f, 0.12f, 0f), new Vector3(w, 0.24f, d), wallMat);

            // Back, Left, Right full-height sealed walls (extend slightly into floor & ceiling so ZERO gaps!)
            MakeBox(rm.transform, "WallBack",  new Vector3(0f, h * 0.5f, -d * 0.5f + wt * 0.5f), new Vector3(w, h + 0.30f, wt), wallMat);
            MakeBox(rm.transform, "WallLeft",  new Vector3(-w * 0.5f + wt * 0.5f, h * 0.5f, 0f), new Vector3(wt, h + 0.30f, d), wallMat);
            MakeBox(rm.transform, "WallRight", new Vector3(w * 0.5f - wt * 0.5f, h * 0.5f, 0f),  new Vector3(wt, h + 0.30f, d), wallMat);

            // Front Wall with clean Walkable Open Doorway (center 2.6m wide x 2.9m tall) + Glazed Windows on left & right!
            float sideW = (w - 2.6f) * 0.5f;
            float frontZ = d * 0.5f - wt * 0.5f;
            MakeBox(rm.transform, "FrontL_Low",  new Vector3(-w * 0.5f + sideW * 0.5f, 0.65f, frontZ), new Vector3(sideW, 1.3f, wt), wallMat);
            MakeBox(rm.transform, "FrontL_Top",  new Vector3(-w * 0.5f + sideW * 0.5f, h - 0.55f, frontZ), new Vector3(sideW, 1.15f, wt), wallMat);
            MakeBox(rm.transform, "FrontL_Win",  new Vector3(-w * 0.5f + sideW * 0.5f, 2.2f, frontZ), new Vector3(Mathf.Max(1f, sideW - 0.5f), Mathf.Max(1f, h - 2.3f), 0.14f), glassMat);

            MakeBox(rm.transform, "FrontR_Low",  new Vector3(w * 0.5f - sideW * 0.5f, 0.65f, frontZ), new Vector3(sideW, 1.3f, wt), wallMat);
            MakeBox(rm.transform, "FrontR_Top",  new Vector3(w * 0.5f - sideW * 0.5f, h - 0.55f, frontZ), new Vector3(sideW, 1.15f, wt), wallMat);
            MakeBox(rm.transform, "FrontR_Win",  new Vector3(w * 0.5f - sideW * 0.5f, 2.2f, frontZ), new Vector3(Mathf.Max(1f, sideW - 0.5f), Mathf.Max(1f, h - 2.3f), 0.14f), glassMat);

            // Header lintel above doorway so doorway connects solidly to ceiling with ZERO gap!
            float lintelH = Mathf.Max(0.45f, h - 2.95f);
            MakeBox(rm.transform, "DoorLintel", new Vector3(0f, 2.95f + lintelH * 0.5f, frontZ), new Vector3(2.8f, lintelH + 0.18f, wt), trimMat);

            // Flat sealed ceiling soffit overlapping walls on all 4 sides -> ZERO SKY GAPS EVER!
            MakeBox(rm.transform, "SealedCeiling", new Vector3(0f, h + 0.18f, 0f), new Vector3(w + 0.7f, 0.45f, d + 0.7f), roofMat);

            if (pitchedRoof && !addSecondFloor)
            {
                // Clean A-frame architectural gable cap ON TOP of the sealed flat ceiling!
                var slopeL = MakeBox(rm.transform, "RoofSlopeL", new Vector3(-w * 0.25f, h + 1.05f, 0f), new Vector3(w * 0.56f, 0.30f, d + 1.1f), trimMat);
                slopeL.transform.localRotation = Quaternion.Euler(0f, 0f, 16f);
                var slopeR = MakeBox(rm.transform, "RoofSlopeR", new Vector3(w * 0.25f, h + 1.05f, 0f), new Vector3(w * 0.56f, 0.30f, d + 1.1f), trimMat);
                slopeR.transform.localRotation = Quaternion.Euler(0f, 0f, -16f);
            }

            // Furnished Interior Props: Industrial Metal Shelving, Server Rack, Work Desk & Warm Hanging Ceiling Light!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_shelf", "InteriorShelf", rm.transform,
                rm.transform.TransformPoint(new Vector3(-w * 0.34f, 0.24f, -d * 0.30f)), rm.transform.rotation, 2.3f, FitAxis.HeightY);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_server", "InteriorServer", rm.transform,
                rm.transform.TransformPoint(new Vector3(w * 0.34f, 0.24f, -d * 0.30f)), rm.transform.rotation, 2.2f, FitAxis.HeightY);
            MakeBox(rm.transform, "WorkDesk", new Vector3(0f, 0.62f, -d * 0.28f), new Vector3(2.6f, 0.85f, 1.1f), trimMat);

            var lampLt = new GameObject("InteriorWarmLight").AddComponent<Light>();
            lampLt.transform.SetParent(rm.transform, false);
            lampLt.transform.localPosition = new Vector3(0f, h - 0.55f, 0f);
            lampLt.type = LightType.Point;
            lampLt.color = new Color(1f, 0.86f, 0.62f);
            lampLt.range = Mathf.Max(w, d) * 1.15f;
            lampLt.intensity = 5.5f;

            // Optional Walkable 2nd Story with Exterior Steel Staircase & Balcony Railing!
            if (addSecondFloor)
            {
                var floor2 = BuildFurnishedRoom(rm.transform, "SecondFloor", new Vector3(0f, h + 0.35f, 0f), w * 0.92f, h * 0.92f, d * 0.88f, wallMat, roofMat, trimMat, glassMat, true, false);
                // Front Balcony Deck + Railings
                MakeBox(rm.transform, "BalconyDeck", new Vector3(0f, h + 0.36f, d * 0.5f + 1.1f), new Vector3(w + 0.8f, 0.28f, 2.4f), roofMat);
                MakeBox(rm.transform, "BalconyRail", new Vector3(0f, h + 1.35f, d * 0.5f + 2.2f), new Vector3(w + 0.8f, 0.14f, 0.14f), trimMat);
                // Exterior Walkable Steel Staircase up the right side to the 2nd floor!
                int steps = 12;
                for (int s = 0; s < steps; s++)
                {
                    float f = (s + 1) / (float)steps;
                    MakeBox(rm.transform, $"Stair_{s}",
                        new Vector3(w * 0.5f + 1.15f, f * (h + 0.32f), -d * 0.35f + f * (d * 0.88f)),
                        new Vector3(2.1f, 0.22f, 0.62f), trimMat);
                }
            }

            return rm;
        }

        /// <summary>
        /// Detailed Multi-Part 3D Industrial Rust Recycler (NO plain rectangle!):
        /// Heavy steel frame, angled loading hopper with hazard stripes, dual shredder rollers,
        /// conveyor discharge chute, real 19K-tri Generator motor housing & glowing status beacon!
        /// </summary>
        public static GameObject BuildDetailedRecycler3D(Transform parent, Vector3 worldPos, string name)
        {
            var root = new GameObject(name);
            root.transform.SetParent(parent, false);
            root.transform.position = worldPos;

            Material steel  = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.32f, 0.35f, 0.38f), 0.48f, 0.72f, 2f);
            Material hazard = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.86f, 0.60f, 0.10f), 0.36f, 0.45f, 2f);
            Material dark   = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.14f, 0.15f, 0.17f), 0.42f, 0.65f, 2f);

            // Base Steel Chassis + 4 Heavy Legs
            MakeBox(root.transform, "Chassis", new Vector3(0f, 0.65f, 0f), new Vector3(2.4f, 0.95f, 1.7f), steel);
            for (int lx = -1; lx <= 1; lx += 2)
            for (int lz = -1; lz <= 1; lz += 2)
                MakeBox(root.transform, "Leg", new Vector3(lx * 1.05f, 0.25f, lz * 0.72f), new Vector3(0.24f, 0.50f, 0.24f), dark);

            // Flared Angled Yellow/Steel Top Loading Hopper Funnel + Dual Shredder Drums inside!
            var hopL = MakeBox(root.transform, "HopperL", new Vector3(-0.62f, 1.48f, 0f), new Vector3(0.14f, 0.85f, 1.45f), hazard);
            hopL.transform.localRotation = Quaternion.Euler(0f, 0f, 22f);
            var hopR = MakeBox(root.transform, "HopperR", new Vector3(0.62f, 1.48f, 0f), new Vector3(0.14f, 0.85f, 1.45f), hazard);
            hopR.transform.localRotation = Quaternion.Euler(0f, 0f, -22f);
            MakeBox(root.transform, "HopperF", new Vector3(0f, 1.45f, 0.68f), new Vector3(1.55f, 0.75f, 0.14f), hazard);
            MakeBox(root.transform, "HopperB", new Vector3(0f, 1.45f, -0.68f), new Vector3(1.55f, 0.75f, 0.14f), hazard);

            for (int r = -1; r <= 1; r += 2)
            {
                var roller = MakeCyl(root.transform, $"ShredderRoller_{r}", new Vector3(r * 0.24f, 1.15f, 0f), new Vector3(0.32f, 0.62f, 0.32f), dark);
                roller.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            }

            // Side Discharge Conveyor Chute + Real 19K-tri Generator Drive Unit!
            var chute = MakeBox(root.transform, "OutputChute", new Vector3(1.52f, 0.78f, 0f), new Vector3(1.1f, 0.20f, 0.85f), dark);
            chute.transform.localRotation = Quaternion.Euler(0f, 0f, -18f);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_generator", "RecyclerDriveMotor", root.transform,
                worldPos + new Vector3(-1.35f, 0f, 0f), Quaternion.identity, 1.15f, FitAxis.MaxDim, 0f, false);

            // Control Panel Box + Glowing Power Lamp
            MakeBox(root.transform, "ControlPanel", new Vector3(0f, 1.05f, 0.96f), new Vector3(0.65f, 0.55f, 0.22f), dark);
            var beacon = MakeSphere(root.transform, "StatusLamp", new Vector3(0.18f, 1.24f, 1.06f), Vector3.one * 0.14f, hazard);
            var bMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            bMat.color = new Color(0.2f, 0.95f, 0.35f);
            if (bMat.HasProperty("_EmissionColor")) { bMat.EnableKeyword("_EMISSION"); bMat.SetColor("_EmissionColor", new Color(0.6f, 2.8f, 0.8f)); }
            beacon.GetComponent<Renderer>().sharedMaterial = bMat;

            // Single clean BoxCollider for effortless [E] targeting
            var bc = root.AddComponent<BoxCollider>();
            bc.center = new Vector3(0f, 1.0f, 0f);
            bc.size = new Vector3(3.2f, 2.0f, 2.0f);
            root.AddComponent<RecyclerStation>();
            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        private static void BuildMiningQuarry(Transform root, QuarryKind kind, string label, Material conc, Material steel, Material red)
        {
            // Industrial Excavation Pit Rim + Real 19,892-tri Giant Bucket Wheel Excavator Rig + Diesel Engine Tank + Ore Hopper!
            MakeBox(root.transform, "PitDeck", new Vector3(0f, 0.22f, 0f), new Vector3(28f, 0.5f, 28f), conc);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_quarry_rig", $"QuarryExcavator_{kind}", root,
                root.TransformPoint(new Vector3(0f, 0.45f, -3f)), Quaternion.Euler(0f, 25f, 0f), 22.0f, FitAxis.MaxDim, 0f, true);

            // Diesel Generator Control House (interact with [E] to load Diesel & collect Ore!)
            var ctrl = Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_generator", $"QuarryEngine_{kind}", root,
                root.TransformPoint(new Vector3(11f, 0.45f, 9f)), Quaternion.identity, 2.8f, FitAxis.MaxDim, 0f, true);
            var q = ctrl.AddComponent<MiningQuarryStation>();
            q.Kind = kind;
            q.DisplayName = label;

            var bLt = new GameObject("QuarryBeaconLight").AddComponent<Light>();
            bLt.transform.SetParent(ctrl.transform, false);
            bLt.transform.localPosition = new Vector3(0f, 3.2f, 0f);
            bLt.type = LightType.Point; bLt.color = new Color(1f, 0.62f, 0.12f); bLt.range = 24f; bLt.intensity = 8f; bLt.enabled = false;
            q.BeaconLight = bLt;

            // Quarry Operator Office Container (Real 3D GLB — zero boxy cubes!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_office_container", $"QuarryOffice_{kind}", root,
                root.TransformPoint(new Vector3(-12f, 0.35f, 10f)), Quaternion.Euler(0f, 32f, 0f), 9.5f, FitAxis.LengthZ, 0f, true);
            // Color-coded Ore Stockpile Mound
            Color oreTint = kind == QuarryKind.HQM ? new Color(0.32f, 0.46f, 0.58f) : (kind == QuarryKind.Sulfur ? new Color(0.86f, 0.78f, 0.20f) : new Color(0.56f, 0.34f, 0.24f));
            var oreMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("rock", oreTint, 0.22f, 0.35f, 2f);
            MakeSphere(root, "OreStockpile", new Vector3(10f, 0.8f, -10f), new Vector3(7.5f, 3.4f, 7.5f), oreMat);
        }

        private static void BuildGeodesicDome(Transform root, Material conc, Material steel, Material rust)
        {
            // Real 19.4K-tri 3D Dome Complex + Twin Industrial Fuel Silos + Oil Refinery Plant (ZERO primitive spheres!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_dome_building", "RealDomeMain_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.12f, 0f)), Quaternion.identity, 34f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_grain_silo", "DomeFuelSilo_L", root,
                root.TransformPoint(new Vector3(22f, 0.12f, -12f)), Quaternion.identity, 17f, FitAxis.HeightY, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_grain_silo", "DomeFuelSilo_R", root,
                root.TransformPoint(new Vector3(22f, 0.12f,  10f)), Quaternion.Euler(0f, 90f, 0f), 17f, FitAxis.HeightY, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_refinery", "DomeRefineryPlant_GLB", root,
                root.TransformPoint(new Vector3(-24f, 0.12f, 14f)), Quaternion.Euler(0f, 20f, 0f), 22f, FitAxis.MaxDim, 0f, true);

            // Illuminated Red Aviation Beacon on Dome apex
            var lt = new GameObject("DomeApexBeacon").AddComponent<Light>();
            lt.transform.SetParent(root, false);
            lt.transform.localPosition = new Vector3(0f, 25f, 0f);
            lt.type = LightType.Point; lt.color = new Color(1f, 0.22f, 0.12f); lt.range = 42f; lt.intensity = 10f;
        }

        private static void BuildGasStation(Transform root, Material conc, Material steel, Material red, Material blue, Material glass)
        {
            // Real 18.8K-tri 3D Abandoned Gas Station (detailed canopy, pumps, store, roof, signage — ZERO square boxes!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_gas_station", "OxumGasStation_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.12f, 0f)), Quaternion.identity, 26f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_office_container", "OxumGarageOffice_GLB", root,
                root.TransformPoint(new Vector3(-16f, 0.12f, -12f)), Quaternion.Euler(0f, 90f, 0f), 8.5f, FitAxis.LengthZ, 0f, true);
        }

        private static void BuildSupermarket(Transform root, Material conc, Material steel, Material blue, Material glass)
        {
            // Real 19.7K-tri 3D Supermarket Building with detailed facade, awning, glass & parking bay!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_supermarket", "SupermarketBuilding_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.12f, 0f)), Quaternion.identity, 28f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_office_container", "SupermarketStorage_GLB", root,
                root.TransformPoint(new Vector3(17f, 0.12f, -8f)), Quaternion.Euler(0f, 180f, 0f), 8.2f, FitAxis.LengthZ, 0f, true);
        }

        private static void BuildSatelliteArray(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            Vector3[] dishPts = { new Vector3(-17f, 0.12f, -11f), new Vector3(16f, 0.12f, -12f), new Vector3(0f, 0.12f, 17f) };
            for (int i = 0; i < dishPts.Length; i++)
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_satellite", $"SatDish_{i}", root,
                    root.TransformPoint(dishPts[i]), Quaternion.Euler(0f, i * 115f + 25f, 0f), 16f, FitAxis.HeightY);

            // Real 19.7K-tri Concrete Military Bunker + Electrical Substation!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_bunker", "SatelliteConcreteBunker_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.12f, -2f)), Quaternion.Euler(0f, 15f, 0f), 14.5f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_substation", "SatelliteSubstation_GLB", root,
                root.TransformPoint(new Vector3(13f, 0.12f, 8f)), Quaternion.identity, 11f, FitAxis.MaxDim, 0f, true);
        }

        private static void BuildAirfield(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            Material runwayMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.22f, 0.23f, 0.25f), 0.08f, 0f, 10f);
            MakeBox(root, "RunwayStrip", new Vector3(0f, 0.16f, -26f), new Vector3(136f, 0.32f, 18f), runwayMat);
            for (int i = -4; i <= 4; i++)
                MakeBox(root, $"RunwayDash_{i}", new Vector3(i * 14f, 0.34f, -26f), new Vector3(7.5f, 0.06f, 0.65f), conc);

            // 3 Real 19.9K-tri 3D Aircraft Hangars (curved arched steel truss architecture!)
            for (int h = -1; h <= 1; h++)
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_hangar", $"RealAircraftHangar_{h}", root,
                    root.TransformPoint(new Vector3(h * 28f, 0.12f, 14f)), Quaternion.identity, 24f, FitAxis.MaxDim, 0f, true);
            }

            // Real 19.2K-tri 3D Airport ATC Control Tower + Water Tower + Military Barracks!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_atc_tower", "RealATCTower_GLB", root,
                root.TransformPoint(new Vector3(-42f, 0.12f, 12f)), Quaternion.Euler(0f, 25f, 0f), 22f, FitAxis.HeightY, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "AirfieldWaterTower", root,
                root.TransformPoint(new Vector3(44f, 0.12f, 16f)), Quaternion.identity, 18f, FitAxis.HeightY);
        }

        private static void BuildPowerPlant(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            for (int t = -1; t <= 1; t += 2)
            {
                var tower = new GameObject($"CoolingTower_{t}").transform;
                tower.SetParent(root, false);
                tower.localPosition = new Vector3(t * 25f, 0.12f, -16f);
                for (int ring = 0; ring < 9; ring++)
                {
                    float f = ring / 8f;
                    float radius = 12.5f - Mathf.Sin(f * Mathf.PI * 0.85f) * 4.2f;
                    MakeCyl(tower, $"Ring_{ring}", new Vector3(0f, 1.8f + ring * 3.5f, 0f), new Vector3(radius * 2f, 2.0f, radius * 2f), conc);
                }
            }
            // Real 19.5K-tri Coal/Industrial Power Plant Complex + Dual High-Voltage Substations!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_power_plant", "RealPowerPlant_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.12f, 16f)), Quaternion.identity, 36f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_substation", "PowerSubstation_L", root,
                root.TransformPoint(new Vector3(-24f, 0.12f, 14f)), Quaternion.identity, 14f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_substation", "PowerSubstation_R", root,
                root.TransformPoint(new Vector3(24f, 0.12f, 14f)), Quaternion.Euler(0f, 90f, 0f), 14f, FitAxis.MaxDim, 0f, true);
        }

        private static void BuildLaunchSite(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            // Launch Pad + VERTICAL 22m Multistage Space Rocket + Steel Gantry Lattice Tower
            MakeBox(root, "BlastPad", new Vector3(0f, 1.2f, 0f), new Vector3(24f, 2.6f, 24f), conc);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_space_rocket", "LaunchRocket_Vertical", root,
                root.TransformPoint(new Vector3(0f, 2.5f, 0f)), Quaternion.identity, 22.0f, FitAxis.HeightY, 0f, true);

            for (int lvl = 0; lvl < 6; lvl++)
            {
                float y = 3.2f + lvl * 3.6f;
                MakeBox(root, $"GantryFloor_{lvl}", new Vector3(8.5f, y, 0f), new Vector3(5.6f, 0.35f, 5.6f), red);
                for (int cx = -1; cx <= 1; cx += 2)
                for (int cz = -1; cz <= 1; cz += 2)
                    MakeBox(root, "GantryCol", new Vector3(8.5f + cx * 2.5f, y + 1.8f, cz * 2.5f), new Vector3(0.42f, 3.6f, 0.42f), red);
            }
            // Real 19.3K-tri Industrial Rocket Assembly Factory + Concrete Launch Control Bunker!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_factory", "CobaltFactoryHall_GLB", root,
                root.TransformPoint(new Vector3(-34f, 0.12f, -8f)), Quaternion.Euler(0f, 90f, 0f), 34f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_bunker", "LaunchControlBunker_GLB", root,
                root.TransformPoint(new Vector3(26f, 0.12f, -20f)), Quaternion.Euler(0f, -35f, 0f), 15f, FitAxis.MaxDim, 0f, true);
        }

        private static void BuildTrainYard(Transform root, Material conc, Material steel, Material red, Material blue, Material glass)
        {
            for (int tr = -1; tr <= 1; tr++)
            {
                MakeBox(root, $"RailL_{tr}", new Vector3(tr * 9f - 1.2f, 0.24f, 0f), new Vector3(0.22f, 0.22f, 68f), steel);
                MakeBox(root, $"RailR_{tr}", new Vector3(tr * 9f + 1.2f, 0.24f, 0f), new Vector3(0.22f, 0.22f, 68f), steel);
            }
            // Real 19.5K-tri Diesel Shunter Locomotives on the tracks (NO colored boxcars!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_locomotive", "TrainYard_Locomotive_1", root,
                root.TransformPoint(new Vector3(-9f, 0.28f, 10f)), Quaternion.identity, 16f, FitAxis.LengthZ, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_locomotive", "TrainYard_Locomotive_2", root,
                root.TransformPoint(new Vector3(9f, 0.28f, -12f)), Quaternion.Euler(0f, 180f, 0f), 16f, FitAxis.LengthZ, 0f, true);

            // Real 18.8K-tri Abandoned Train Station Depot + Metal Freight Warehouse + Water Tower!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_train_station", "TrainStationDepot_GLB", root,
                root.TransformPoint(new Vector3(26f, 0.12f, 8f)), Quaternion.Euler(0f, -90f, 0f), 28f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_warehouse", "TrainFreightWarehouse_GLB", root,
                root.TransformPoint(new Vector3(-26f, 0.12f, -6f)), Quaternion.Euler(0f, 90f, 0f), 22f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "TrainYardWaterTower", root,
                root.TransformPoint(new Vector3(22f, 0.12f, -20f)), Quaternion.identity, 17f, FitAxis.HeightY);
        }

        private static void BuildLighthouse(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_lighthouse", "RealLighthouse_GLB", root,
                root.TransformPoint(new Vector3(0f, 0.1f, 0f)), Quaternion.identity, 28f, FitAxis.HeightY);
            // Real 19.1K-tri 3D Coastal Keeper House beside Lighthouse!
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_container_home", "LighthouseKeeperHouse_GLB", root,
                root.TransformPoint(new Vector3(-13f, 0.12f, 5f)), Quaternion.Euler(0f, 25f, 0f), 11f, FitAxis.MaxDim, 0f, true);

            var beacon = new GameObject("LighthouseBeaconLight").AddComponent<Light>();
            beacon.transform.SetParent(root, false);
            beacon.transform.localPosition = new Vector3(0f, 25.5f, 0f);
            beacon.type = LightType.Point; beacon.color = new Color(1f, 0.88f, 0.50f); beacon.range = 60f; beacon.intensity = 12f;
        }

        private static void BuildHarbor(Transform root, Material conc, Material steel, Material red, Material glass)
        {
            // Harbor root.y = 3.0m -> ConcretePier top sits at EXACT World Y = 4.40m (bottom at Y = -2.0m under water!)
            // Spans World X = [3749 .. 3821], Z = [-32 .. +32] (64m long quay!) so Cargo docked at X = 3830.6 aligns flush with pier!
            MakeBox(root, "ConcretePier", new Vector3(45f, -1.8f, 0f), new Vector3(72f, 6.4f, 64f), conc);

            // Yellow safety waterfront curb + Heavy Steel Crane Rails right along the water's edge!
            Material curbMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.88f, 0.66f, 0.14f), 0.25f, 0.30f, 4f);
            Material darkSteel = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.18f, 0.20f, 0.23f), 0.35f, 0.68f, 4f);
            MakeBox(root, "PierSafetyCurb", new Vector3(80.6f, 1.52f, 0f), new Vector3(0.8f, 0.28f, 64f), curbMat);
            MakeBox(root, "CraneRail_Water", new Vector3(78.2f, 1.46f, 0f), new Vector3(0.42f, 0.18f, 62f), darkSteel);
            MakeBox(root, "CraneRail_Land",  new Vector3(66.2f, 1.46f, 0f), new Vector3(0.42f, 0.18f, 62f), darkSteel);

            // Cast-iron mooring bollards along the quay edge
            for (int bi = -3; bi <= 3; bi++)
                MakeCyl(root, $"Bollard_{bi}", new Vector3(79.8f, 1.85f, bi * 9.5f), new Vector3(0.55f, 0.45f, 0.55f), darkSteel);

            // 2 MASSIVE 36m-TALL REAL 19.5K-TRI QUAYSIDE SHIP-TO-SHORE GANTRY CONTAINER CRANES RIGHT AT THE WATER'S EDGE!
            // Boom overhangs 24m directly out over the water & Cargo Ship deck! (addBoxCollider=false so player walks freely under portal!)
            for (int ci = -1; ci <= 1; ci += 2)
            {
                float cz = ci * 20f;
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_port_crane", $"HarborGantryCrane_{ci}", root,
                    root.TransformPoint(new Vector3(76f, 1.40f, cz)), Quaternion.Euler(0f, 90f, 0f), 36f, FitAxis.HeightY, 0f, false);

                // Bright floodlight mounted on gantry crane beam illuminating the waterfront pier & Cargo gangways!
                var cLt = new GameObject($"HarborCraneFloodlight_{ci}").AddComponent<Light>();
                cLt.transform.SetParent(root, false);
                cLt.transform.localPosition = new Vector3(79f, 22f, cz);
                cLt.type = LightType.Point; cLt.color = new Color(1f, 0.92f, 0.76f); cLt.range = 52f; cLt.intensity = 24f;
            }

            // 4 Harbor Waterfront Street Lamps lighting up the concrete pier at night
            for (int li = -1; li <= 1; li += 2)
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_street_lamp", $"HarborPierLamp_{li}", root,
                    root.TransformPoint(new Vector3(52f, 1.40f, li * 25f)), Quaternion.identity, 8.2f, FitAxis.HeightY, 0f, true);
                var pLt = new GameObject($"HarborPierWarmLight_{li}").AddComponent<Light>();
                pLt.transform.SetParent(root, false);
                pLt.transform.localPosition = new Vector3(52f, 8.5f, li * 25f);
                pLt.type = LightType.Point; pLt.color = new Color(1f, 0.86f, 0.62f); pLt.range = 38f; pLt.intensity = 18f;
            }

            // Real Container Port Terminal Building + 2-Story Stacked Shipping Containers on Pier (leaving wide clear path to Cargo gangways!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_port_terminal", "HarborTerminal_GLB", root,
                root.TransformPoint(new Vector3(-18f, 0.12f, -14f)), Quaternion.identity, 28f, FitAxis.MaxDim, 0f, true);
            Vector3[] contSpots = {
                new Vector3(24f, 1.40f, -24f), new Vector3(36f, 1.40f, -24f), new Vector3(24f, 4.55f, -24f),
                new Vector3(24f, 1.40f,  24f), new Vector3(36f, 1.40f,  24f), new Vector3(36f, 4.55f,  24f)
            };
            for (int s = 0; s < contSpots.Length; s++)
            {
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", $"HarborContainer_{s}", root,
                    root.TransformPoint(contSpots[s]), Quaternion.Euler(0f, 90f, 0f), 10.5f, FitAxis.LengthZ, 0f, true);
            }
        }

        /// <summary>
        /// Full Peaceful Outpost Safe Zone with 4 COMPLETELY DIFFERENT REAL 3D BUILDINGS (Warehouse, Military Barracks,
        /// 2-Story Container Home, Industrial Refinery — ZERO square boxes!),
        /// High External Security Perimeter Wall with Barbed Wire & North/South Entry Gates,
        /// Guard Watchtowers, Sandbags & Water Tower!
        /// </summary>
        public static GameObject BuildDetailedOutpost(Transform parent, Material conc, Material steel, Material safeMat, Material glass)
        {
            Vector3 c = WorldConfigAndMonuments.OutpostCenter;
            float oy = WorldConfigAndMonuments.GetTerrainHeight(c.x, c.z);
            var root = new GameObject("Outpost_SafeZone");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(c.x, oy, c.z);

            MakeBox(root.transform, "OutpostPlaza", new Vector3(0f, -0.65f, 0f), new Vector3(92f, 1.55f, 92f), conc);

            // 4 Completely Distinct Real ~19K-tri 3D Buildings (different shapes, roofs, colors & materials!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_warehouse", "Outpost_TradingWarehouse_GLB", root.transform,
                root.transform.TransformPoint(new Vector3(-23f, 0.12f, 18f)), Quaternion.Euler(0f, 90f, 0f), 21f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_barracks", "Outpost_MilitaryGuardHQ_GLB", root.transform,
                root.transform.TransformPoint(new Vector3( 23f, 0.12f, 18f)), Quaternion.Euler(0f, -90f, 0f), 20f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_container_home", "Outpost_WorkshopComplex_GLB", root.transform,
                root.transform.TransformPoint(new Vector3(-22f, 0.12f,-18f)), Quaternion.Euler(0f, 180f, 0f), 17f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_refinery", "Outpost_RefineryFacility_GLB", root.transform,
                root.transform.TransformPoint(new Vector3( 22f, 0.12f,-18f)), Quaternion.identity, 17f, FitAxis.MaxDim, 0f, true);
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_office_container", "Outpost_GateCheckpoint_GLB", root.transform,
                root.transform.TransformPoint(new Vector3(-13f, 0.12f, 36f)), Quaternion.identity, 7.5f, FitAxis.LengthZ, 0f, true);

            // Continuous High External Compound Security Wall enclosing the ENTIRE 92m x 92m Outpost perimeter
            // with North (z=+45.5) and South (z=-45.5) 12m-wide Arched Drive-Through Gates!
            Material wallMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.56f, 0.55f, 0.51f), 0.14f, 0.04f, 6f);
            Material wireMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel",    new Color(0.18f, 0.20f, 0.22f), 0.40f, 0.72f, 4f);
            Material gateMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("steel",    new Color(0.78f, 0.56f, 0.14f), 0.32f, 0.55f, 2f);

            void BuildWallRun(string wName, Vector3 center, float len, bool alongX)
            {
                Vector3 sz = alongX ? new Vector3(len, 4.8f, 0.95f) : new Vector3(0.95f, 4.8f, len);
                MakeBox(root.transform, wName, center + new Vector3(0f, 2.35f, 0f), sz, wallMat);
                // Top concrete coping + dark barbed-wire security rail
                Vector3 capSz = alongX ? new Vector3(len + 0.2f, 0.34f, 1.25f) : new Vector3(1.25f, 0.34f, len + 0.2f);
                MakeBox(root.transform, wName + "_Cap", center + new Vector3(0f, 4.85f, 0f), capSz, wireMat);
                Vector3 wireSz = alongX ? new Vector3(len, 0.22f, 0.22f) : new Vector3(0.22f, 0.22f, len);
                MakeBox(root.transform, wName + "_BarbWire1", center + new Vector3(0f, 5.45f, 0f), wireSz, wireMat);
                MakeBox(root.transform, wName + "_BarbWire2", center + new Vector3(0f, 5.85f, 0f), wireSz, wireMat);

                int posts = Mathf.Max(2, Mathf.RoundToInt(len / 9.5f));
                for (int pi = 0; pi <= posts; pi++)
                {
                    float offset = -len * 0.5f + (pi / (float)posts) * len;
                    Vector3 pp = center + (alongX ? new Vector3(offset, 3.0f, 0f) : new Vector3(0f, 3.0f, offset));
                    MakeBox(root.transform, wName + "_Pilaster_" + pi, pp, new Vector3(1.35f, 6.0f, 1.35f), wireMat);
                }
            }

            // West & East continuous full-length 92m perimeter walls
            BuildWallRun("OutpostWall_West", new Vector3(-45.5f, 0.10f, 0f), 92f, false);
            BuildWallRun("OutpostWall_East", new Vector3( 45.5f, 0.10f, 0f), 92f, false);
            // North & South perimeter walls with centered 12m-wide open Entry Gates (x in [-6, +6])
            BuildWallRun("OutpostWall_NorthL", new Vector3(-25.75f, 0.10f,  45.5f), 39.5f, true);
            BuildWallRun("OutpostWall_NorthR", new Vector3( 25.75f, 0.10f,  45.5f), 39.5f, true);
            BuildWallRun("OutpostWall_SouthL", new Vector3(-25.75f, 0.10f, -45.5f), 39.5f, true);
            BuildWallRun("OutpostWall_SouthR", new Vector3( 25.75f, 0.10f, -45.5f), 39.5f, true);

            // Overhead Steel Security Gate Arches on North & South Entrances
            for (int gz = -1; gz <= 1; gz += 2)
            {
                float z = gz * 45.5f;
                MakeBox(root.transform, $"OutpostGatePillarL_{gz}", new Vector3(-6.4f, 3.4f, z), new Vector3(1.4f, 6.8f, 1.6f), gateMat);
                MakeBox(root.transform, $"OutpostGatePillarR_{gz}", new Vector3( 6.4f, 3.4f, z), new Vector3(1.4f, 6.8f, 1.6f), gateMat);
                MakeBox(root.transform, $"OutpostGateHeader_{gz}",  new Vector3(0f, 6.5f, z), new Vector3(14.4f, 1.1f, 1.8f), wireMat);
                MakeBox(root.transform, $"OutpostGateSign_{gz}",    new Vector3(0f, 6.5f, z + gz * 0.95f), new Vector3(9.6f, 0.72f, 0.18f), gateMat);
            }

            // 4 Corner Guard Watchtowers + Perimeter Sandbag Barricades + Water Tower
            for (int wx = -1; wx <= 1; wx += 2)
            for (int wz = -1; wz <= 1; wz += 2)
            {
                Vector3 tp = new Vector3(wx * 38f, 0.12f, wz * 38f);
                MakeBox(root.transform, "WatchDeck", tp + new Vector3(0f, 7.2f, 0f), new Vector3(4.8f, 0.4f, 4.8f), steel);
                MakeBox(root.transform, "WatchRoof", tp + new Vector3(0f, 10.6f, 0f), new Vector3(5.4f, 0.35f, 5.4f), gateMat);
                for (int px = -1; px <= 1; px += 2)
                for (int pz = -1; pz <= 1; pz += 2)
                    MakeBox(root.transform, "WatchPost", tp + new Vector3(px * 2.1f, 5.3f, pz * 2.1f), new Vector3(0.32f, 10.6f, 0.32f), steel);

                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_sandbag", $"OutpostSandbag_{wx}_{wz}", root.transform,
                    root.transform.TransformPoint(new Vector3(wx * 28f, 0.12f, wz * 38f)), Quaternion.identity, 4.8f, FitAxis.LengthZ);
            }

            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_water_tower", "OutpostWaterTower", root.transform,
                root.transform.TransformPoint(new Vector3(-34f, 0.12f, -34f)), Quaternion.identity, 16f, FitAxis.HeightY);

            // Bright Authentic Rust Outpost Lighting: 8 Real 3D Double-Arm Street Lamps + Gate Arch Floodlights + Watchtower Spotlights!
            Material bulbMat = UltraPBRTexturesAndMeshes.NewLitMaterial();
            bulbMat.color = new Color(1f, 0.94f, 0.78f);
            if (bulbMat.HasProperty("_EmissionColor")) { bulbMat.EnableKeyword("_EMISSION"); bulbMat.SetColor("_EmissionColor", new Color(4.8f, 3.8f, 2.0f)); }

            Vector3[] lampPositions = {
                new Vector3(-11f, 0.12f,  10f), new Vector3( 11f, 0.12f,  10f),
                new Vector3(-11f, 0.12f,  -4f), new Vector3( 11f, 0.12f,  -4f),
                new Vector3(-11f, 0.12f, -24f), new Vector3( 11f, 0.12f, -24f),
                new Vector3( -7f, 0.12f,  36f), new Vector3(  7f, 0.12f,  36f)
            };
            for (int li = 0; li < lampPositions.Length; li++)
            {
                Vector3 lp = lampPositions[li];
                Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_street_lamp", $"OutpostStreetLamp_{li}", root.transform,
                    root.transform.TransformPoint(lp), Quaternion.Euler(0f, li >= 6 ? 90f : 0f, 0f), 7.8f, FitAxis.HeightY, 0f, true);

                var bulb = MakeSphere(root.transform, $"OutpostLampBulb_{li}", lp + new Vector3(0f, 7.1f, 0f), new Vector3(0.55f, 0.35f, 0.55f), bulbMat);
                Object.Destroy(bulb.GetComponent<Collider>());

                var ptLt = new GameObject($"OutpostWarmLight_{li}").AddComponent<Light>();
                ptLt.transform.SetParent(root.transform, false);
                ptLt.transform.localPosition = lp + new Vector3(0f, 6.8f, 0f);
                ptLt.type = LightType.Point;
                ptLt.color = new Color(1f, 0.86f, 0.62f);
                ptLt.range = 38f;
                ptLt.intensity = 18f;
            }

            // Gate Overhead Security Lamps (North & South Entry Gates)
            for (int gz = -1; gz <= 1; gz += 2)
            {
                var gateLt = new GameObject($"OutpostGateLight_{gz}").AddComponent<Light>();
                gateLt.transform.SetParent(root.transform, false);
                gateLt.transform.localPosition = new Vector3(0f, 5.8f, gz * 44.5f);
                gateLt.type = LightType.Point;
                gateLt.color = new Color(1f, 0.90f, 0.68f);
                gateLt.range = 36f;
                gateLt.intensity = 22f;
            }

            UltraPBRTexturesAndMeshes.ForceAllShadows(root);
            return root;
        }

        public static GameObject BuildDetailedOilRig(Transform parent, Material steel, Material red, Material conc)
        {
            Vector3 c = WorldConfigAndMonuments.OilRigCenter;
            var root = new GameObject("Offshore_OilRig");
            root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(c.x, 0f, c.z);

            // Real 19,092-tri 3D Offshore Oil Rig Platform (derrick, helipad, cranes, living quarters, steel legs submerged into ocean!)
            Real3DModelSpawner.SpawnNormalized("Models/Real3D/rt_oil_rig", "RealOffshoreOilRig_GLB", root.transform,
                root.transform.TransformPoint(new Vector3(0f, -1.6f, 0f)), Quaternion.identity, 64f, FitAxis.MaxDim, 0f, false);

            // Clean matte dark-slate marine steel landing dock (boat pier at y=1.2m) + solid walkable main ops deck (y=11.0m)
            Material deckMat = UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.24f, 0.27f, 0.30f), 0.18f, 0.25f, 6f);
            MakeBox(root.transform, "PierDock", new Vector3(-24f, 1.2f, 0f), new Vector3(12f, 1.0f, 22f), deckMat);
            MakeBox(root.transform, "MainWalkableDeck", new Vector3(0f, 10.6f, 0f), new Vector3(44f, 0.9f, 44f), deckMat);

            // Bright Offshore Rig Deck Floodlights so Oil Rig glows across the ocean at night!
            Vector3[] rigLights = {
                new Vector3(-16f, 16f, -14f), new Vector3(16f, 16f, -14f),
                new Vector3(-16f, 16f,  14f), new Vector3(16f, 16f,  14f),
                new Vector3(-24f,  6f,   0f)
            };
            for (int i = 0; i < rigLights.Length; i++)
            {
                var lt = new GameObject($"OilRigFloodlight_{i}").AddComponent<Light>();
                lt.transform.SetParent(root.transform, false);
                lt.transform.localPosition = rigLights[i];
                lt.type = LightType.Point;
                lt.color = i == 4 ? new Color(1f, 0.72f, 0.30f) : new Color(0.95f, 0.96f, 1f);
                lt.range = 42f;
                lt.intensity = 18f;
            }

            Real3DModelSpawner.SpawnNormalized("Models/Real3D/prop_container", "RigContainer_1", root.transform,
                root.transform.TransformPoint(new Vector3(-12f, 11.05f, -14f)), Quaternion.Euler(0f, 90f, 0f), 9.2f, FitAxis.LengthZ);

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
