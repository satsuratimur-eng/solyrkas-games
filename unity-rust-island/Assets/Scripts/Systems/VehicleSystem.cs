using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Systems
{
    /// <summary>
    /// Modular Rust Pickup Car (5 Engine Part Slots x 3 Quality Tiers + Low-Grade Fuel + Headlights) & RHIB Motorboat.
    /// </summary>
    public class RustModularCar : MonoBehaviour
    {
        public int[] EnginePartTiers = new int[5]; // Carb, Crank, Piston, Spark, Valve (0 = missing, 1..3 = tier)
        public float FuelLowGrade = 0f;
        public bool HasDriver;
        public Light[] Headlights;

        private float _speed;

        public bool IsEngineReady
        {
            get
            {
                if (FuelLowGrade <= 0f) return false;
                for (int i = 0; i < 5; i++) if (EnginePartTiers[i] <= 0) return false;
                return true;
            }
        }

        public float AveragePartTier
        {
            get
            {
                float sum = 0f;
                for (int i = 0; i < 5; i++) sum += Mathf.Max(1, EnginePartTiers[i]);
                return sum / 5f;
            }
        }

        private void Update()
        {
            if (!HasDriver) return;
            var fps = FindFirstObjectByType<Player.FirstPersonController>();
            bool locked = fps != null && fps.ControlsLocked;
            var mob = Player.MobileTouchControls.Instance;
            bool useMob = Player.MobileTouchControls.IsMobileActive && mob != null;
            if (!locked && (Input.GetKeyDown(KeyCode.F) || (useMob && mob.HeadlightsDown)) && Headlights != null)
                foreach (var hl in Headlights) if (hl != null) hl.enabled = !hl.enabled;

            if (!IsEngineReady) return;
            float maxSpd = 20f + (AveragePartTier - 1f) * 9.5f;
            float accel = 13.5f + (AveragePartTier - 1f) * 5.6f;

            float throttle = locked ? 0f : (useMob ? mob.MoveAxis.y : Input.GetAxis("Vertical"));
            float steer = locked ? 0f : (useMob ? mob.MoveAxis.x : Input.GetAxis("Horizontal"));
            _speed = Mathf.Clamp(_speed + throttle * accel * Time.deltaTime, -9f, maxSpd);
            if (Mathf.Abs(throttle) < 0.05f) _speed = Mathf.MoveTowards(_speed, 0f, 8f * Time.deltaTime);

            float turnDeg = steer * 72f * Mathf.Clamp01(Mathf.Abs(_speed) / 4f) * Mathf.Sign(_speed) * Time.deltaTime;
            transform.Rotate(0f, turnDeg, 0f);
            if (fps != null && Mathf.Abs(turnDeg) > 0.0001f) fps.transform.Rotate(0f, turnDeg, 0f);
            Vector3 next = transform.position + transform.forward * (_speed * Time.deltaTime);
            float roadLift = WorldConfigAndMonuments.DistToRoadNetwork(next.x, next.z) < 7.5f ? 0.38f : 0.04f;
            next.y = WorldConfigAndMonuments.GetTerrainHeight(next.x, next.z) + roadLift;
            transform.position = next;

            if (Mathf.Abs(_speed) > 0.5f) FuelLowGrade = Mathf.Max(0f, FuelLowGrade - Time.deltaTime * (0.32f / AveragePartTier));
        }
    }

    public class RhibMotorboat : MonoBehaviour
    {
        public bool HasDriver;
        public float FuelLowGrade = 25f;
        private float _speed;

        private void Update()
        {
            if (!HasDriver || FuelLowGrade <= 0f) return;
            var fps = FindFirstObjectByType<Player.FirstPersonController>();
            bool locked = fps != null && fps.ControlsLocked;
            var mob = Player.MobileTouchControls.Instance;
            bool useMob = Player.MobileTouchControls.IsMobileActive && mob != null;
            float throttle = locked ? 0f : (useMob ? mob.MoveAxis.y : Input.GetAxis("Vertical"));
            float steer = locked ? 0f : (useMob ? mob.MoveAxis.x : Input.GetAxis("Horizontal"));
            _speed = Mathf.Clamp(_speed + throttle * 11f * Time.deltaTime, -6f, 24f);
            if (Mathf.Abs(throttle) < 0.05f) _speed = Mathf.MoveTowards(_speed, 0f, 5f * Time.deltaTime);

            float turnDeg = steer * 68f * Time.deltaTime;
            transform.Rotate(0f, turnDeg, 0f);
            if (fps != null && Mathf.Abs(turnDeg) > 0.0001f) fps.transform.Rotate(0f, turnDeg, 0f);
            Vector3 next = transform.position + transform.forward * (_speed * Time.deltaTime);
            if (WorldConfigAndMonuments.GetTerrainHeight(next.x, next.z) < 0.25f)
            {
                next.y = WorldConfigAndMonuments.WaterY + 0.08f + Mathf.Sin(Time.time * 3f) * 0.06f;
                transform.position = next;
            }
            if (Mathf.Abs(_speed) > 0.5f) FuelLowGrade = Mathf.Max(0f, FuelLowGrade - Time.deltaTime * 0.22f);
        }
    }
}
