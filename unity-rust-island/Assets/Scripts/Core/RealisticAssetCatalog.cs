using UnityEngine;

namespace RustIsland.Core
{
    /// <summary>
    /// Drop-in AAA Realistic Model Catalog (Unity Asset Store / Sketchfab PBR FBX/GLB Prefabs).
    /// Assign high-detail realistic models here; ProceduralIslandGenerator automatically instantiates them
    /// instead of fallback primitives with full URP PBR shading and MeshColliders.
    /// </summary>
    [CreateAssetMenu(fileName = "RealisticAssetCatalog", menuName = "Rust Island/Realistic Asset Catalog")]
    public class RealisticAssetCatalog : ScriptableObject
    {
        [Header("Realistic Biome Flora & Rocks (BOTD / SpeedTree / Megascans)")]
        public GameObject[] PineTreePrefabs;
        public GameObject[] BroadleafOakPrefabs;
        public GameObject[] DesertCactusPrefabs;
        public GameObject[] GrassTuftPrefabs;
        public GameObject[] FernBushPrefabs;
        public GameObject[] WildflowerPrefabs;
        public GameObject[] GraniteRockPrefabs;
        public GameObject[] OreNodePrefabs;

        [Header("Realistic Industrial Props & Vehicles")]
        public GameObject ShippingContainerPrefab;
        public GameObject AbandonedCarPrefab;
        public GameObject DrivableRustCarPrefab;
        public GameObject RhibMotorboatPrefab;
        public GameObject LootCrateWoodenPrefab;
        public GameObject LootCrateMilitaryPrefab;
        public GameObject LockedChinookCratePrefab;
        public GameObject OilBarrelPrefab;
        public GameObject ScrapBarrelPrefab;
        public GameObject RecyclerPrefab;

        [Header("Realistic NPCs, Wildlife & World Events")]
        public GameObject ScientistBluePrefab;
        public GameObject HeavyScientistArmoredPrefab;
        public GameObject BoarPrefab;
        public GameObject BearPrefab;
        public GameObject PatrolHelicopterPrefab;
        public GameObject PatrolHeliWreckPrefab;
        public GameObject CargoShip78mPrefab;
        public GameObject C130PlanePrefab;
        public GameObject AirdropParachuteCratePrefab;

        [Header("Realistic Building & Base Deployables")]
        public GameObject HighExternalWoodWallPrefab;
        public GameObject HighExternalWoodGatePrefab;
        public GameObject HighExternalStoneWallPrefab;
        public GameObject HighExternalStoneGatePrefab;
        public GameObject RepairBenchPrefab;
        public GameObject AutoTurretPrefab;
        public GameObject WindTurbinePrefab;
        public GameObject SolarPanelPrefab;

        [Header("PBR Materials (URP Lit)")]
        public Material AsphaltHighwayMaterial;
        public Material ConcreteMaterial;
        public Material RustedMetalMaterial;
        public Material HQMPlateMaterial;
        public Material PhysicalOceanMaterial;
    }
}
