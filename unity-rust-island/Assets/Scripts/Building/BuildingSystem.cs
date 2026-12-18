using System;
using System.Collections.Generic;
using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Building
{
    public enum BuildTier { Twig = 0, Wood = 1, Stone = 2, Metal = 3, HQM = 4 }

    public class BuildingPiece : MonoBehaviour
    {
        public string PieceId;
        public string Kind; // foundation, tri_foundation, wall, doorway, window, floor, tri_floor, stairs, ext_wall_wood, ext_gate_wood, ext_wall_stone, ext_gate_stone, tc, repair_bench...
        public BuildTier Tier = BuildTier.Twig;
        public float Hp = 30f;
        public float MaxHp = 30f;
        public ulong OwnerId;
        public bool IsOpen;
        public bool HasCodeLock;
        public string PinCode;
        public Transform LeftGateLeaf;
        public Transform RightGateLeaf;
        public Collider CenterGateCollider;

        public static readonly float[] TierMaxHp = { 30f, 250f, 500f, 1000f, 2000f };

        /// <summary>
        /// Authentic Rust Soft-Side / Hard-Side detection for wall eco-raiding («выдалбливание стен»).
        /// </summary>
        public bool IsHittingSoftSide(Vector3 attackerEyePos)
        {
            if (Kind == "floor" || Kind == "tri_floor") return attackerEyePos.y < transform.position.y + 2.8f;
            if (Kind == "foundation" || Kind == "tri_foundation") return false;
            Vector3 local = transform.InverseTransformPoint(attackerEyePos);
            return local.z > 0f;
        }

        public void ToggleGateOrDoor()
        {
            IsOpen = !IsOpen;
            if (LeftGateLeaf != null) LeftGateLeaf.localRotation = Quaternion.Euler(0, IsOpen ? -88f : 0f, 0);
            if (RightGateLeaf != null) RightGateLeaf.localRotation = Quaternion.Euler(0, IsOpen ? 88f : 0f, 0);
            if (CenterGateCollider != null) CenterGateCollider.enabled = !IsOpen;
        }

        public void ApplyDamage(float dmg)
        {
            Hp -= dmg;
            if (Hp <= 0f)
            {
                BuildingSystem.Instance?.UnregisterPiece(this);
                Destroy(gameObject);
            }
        }

        public void UpgradeTier(BuildTier targetTier)
        {
            Tier = targetTier;
            MaxHp = TierMaxHp[(int)targetTier];
            Hp = MaxHp;
            ApplyTierVisual();
        }

        public void ApplyTierVisual()
        {
            Material mat = Tier switch
            {
                BuildTier.Twig  => UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(1.00f, 0.88f, 0.68f), 0.10f, 0f, 2f),
                BuildTier.Wood  => UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.95f, 0.78f, 0.56f), 0.16f, 0f, 2f),
                BuildTier.Stone => UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.84f, 0.83f, 0.80f), 0.15f, 0f, 2f),
                BuildTier.Metal => UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.62f, 0.65f, 0.70f), 0.45f, 0.65f, 2f),
                BuildTier.HQM   => UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.36f, 0.42f, 0.50f), 0.62f, 0.85f, 2f),
                _               => UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", Color.white, 0.15f, 0f, 2f)
            };
            Material trimMat = Tier switch
            {
                BuildTier.Twig  => UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.76f, 0.62f, 0.42f), 0.12f, 0f, 2f),
                BuildTier.Wood  => UltraPBRTexturesAndMeshes.GetPBRMaterial("bark", new Color(0.66f, 0.50f, 0.32f), 0.18f, 0f, 2f),
                BuildTier.Stone => UltraPBRTexturesAndMeshes.GetPBRMaterial("concrete", new Color(0.62f, 0.61f, 0.58f), 0.18f, 0f, 2f),
                BuildTier.Metal => UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.38f, 0.42f, 0.46f), 0.55f, 0.78f, 2f),
                BuildTier.HQM   => UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", new Color(0.22f, 0.26f, 0.34f), 0.72f, 0.90f, 2f),
                _               => UltraPBRTexturesAndMeshes.GetPBRMaterial("steel", Color.gray, 0.4f, 0.5f, 2f)
            };
            foreach (var r in GetComponentsInChildren<Renderer>(true))
            {
                if (r == null) continue;
                if (HasAncestorNamed(r.transform, "CodeLock") || HasAncestorNamed(r.transform, "Model3D_")) continue;
                r.sharedMaterial = r.name.Contains("Trim") ? trimMat : mat;
            }
        }

        private static bool HasAncestorNamed(Transform t, string token)
        {
            while (t != null)
            {
                if (t.name.Contains(token)) return true;
                t = t.parent;
            }
            return false;
        }
    }

    /// <summary>
    /// Full Rust Building Engine: 3.2m Grid Snapping, High External Wood/Stone Fences & Double Drive-Through Gates,
    /// Hammer Upgrade Wheel, Code Locks, Tool Cupboard (TC) 26m Upkeep & Decay Tick.
    /// </summary>
    public class BuildingSystem : MonoBehaviour
    {
        public static BuildingSystem Instance { get; private set; }
        public const float GridStep = 3.2f;
        public const float TcProtectionRadius = 26f;

        private readonly List<BuildingPiece> _pieces = new List<BuildingPiece>();
        private float _decayTickAcc;

        private void Awake() => Instance = this;

        public void RegisterPiece(BuildingPiece p) { if (!_pieces.Contains(p)) _pieces.Add(p); }
        public void UnregisterPiece(BuildingPiece p) => _pieces.Remove(p);

        public bool IsProtectedByToolCupboard(Vector3 pos)
        {
            for (int i = 0; i < _pieces.Count; i++)
            {
                if (_pieces[i] != null && _pieces[i].Kind == "tc" && Vector3.Distance(_pieces[i].transform.position, pos) <= TcProtectionRadius)
                    return true;
            }
            return false;
        }

        public void ExplodeSplash(Vector3 center, float raidDamage, float splashRadius)
        {
            var copy = new List<BuildingPiece>(_pieces);
            foreach (var p in copy)
            {
                if (p == null) continue;
                float d = Vector3.Distance(center, p.transform.position);
                if (d <= splashRadius)
                {
                    float falloff = Mathf.Lerp(1f, 0.35f, d / splashRadius);
                    p.ApplyDamage(raidDamage * falloff);
                }
            }
        }

        private void Update()
        {
            _decayTickAcc += Time.deltaTime;
            if (_decayTickAcc < 15f) return;
            _decayTickAcc = 0f;

            // Decay unprotected bases slowly outside TC radius
            var copy = new List<BuildingPiece>(_pieces);
            foreach (var p in copy)
            {
                if (p == null || p.Kind == "tc") continue;
                if (!IsProtectedByToolCupboard(p.transform.position))
                {
                    p.ApplyDamage(p.Tier == BuildTier.Twig ? 8f : 2.5f);
                }
            }
        }
    }
}
