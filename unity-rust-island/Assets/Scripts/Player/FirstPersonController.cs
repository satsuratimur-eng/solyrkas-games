using UnityEngine;
using RustIsland.Core;

namespace RustIsland.Player
{
    [RequireComponent(typeof(CharacterController))]
    public class FirstPersonController : MonoBehaviour
    {
        [Header("Movement")]
        public float WalkSpeed = 5.8f;
        public float SprintSpeed = 8.8f;
        public float CrouchSpeed = 3.1f;
        public float JumpVelocity = 6.8f;
        public float Gravity = -18.5f;
        public float MouseSensitivity = 2.0f;

        [Header("Camera")]
        public Transform CameraPivot;
        public float StandEyeHeight = 1.64f;
        public float CrouchEyeHeight = 1.05f;

        private CharacterController _cc;
        private float _pitch;
        private float _velY;
        private bool _crouching;

        public bool ControlsLocked { get; set; }
        public bool IsInVehicle { get; set; }

        private void Awake()
        {
            _cc = GetComponent<CharacterController>();
            _cc.radius = 0.50f; // Prevents camera clipping into containers/walls
            _cc.height = 1.80f;
            _cc.center = new Vector3(0f, 0.90f, 0f);
            Cursor.lockState = CursorLockMode.Locked;
            Cursor.visible = false;
        }

        private void Update()
        {
            if (ControlsLocked) return;

            var mob = MobileTouchControls.Instance;
            bool useMob = MobileTouchControls.IsMobileActive && mob != null;

            // Free 360-degree camera look works BOTH on foot AND while driving cars or motorboats!
            float mx = useMob ? mob.LookDelta.x * MouseSensitivity : Input.GetAxis("Mouse X") * MouseSensitivity;
            float my = useMob ? mob.LookDelta.y * MouseSensitivity : Input.GetAxis("Mouse Y") * MouseSensitivity;
            transform.Rotate(Vector3.up * mx);
            _pitch = Mathf.Clamp(_pitch - my, IsInVehicle ? -58f : -85f, IsInVehicle ? 72f : 85f);
            if (CameraPivot != null)
            {
                CameraPivot.localRotation = Quaternion.Euler(_pitch, 0f, 0f);
                float targetY = IsInVehicle ? (StandEyeHeight + 0.18f) : (_crouching ? CrouchEyeHeight : StandEyeHeight);
                Vector3 lp = CameraPivot.localPosition;
                lp.y = Mathf.Lerp(lp.y, targetY, Time.deltaTime * 12f);
                CameraPivot.localPosition = lp;
            }

            if (IsInVehicle) return;

            _crouching = useMob ? mob.CrouchToggled : Input.GetKey(KeyCode.LeftControl);
            float moveX = useMob ? mob.MoveAxis.x : Input.GetAxisRaw("Horizontal");
            float moveY = useMob ? mob.MoveAxis.y : Input.GetAxisRaw("Vertical");
            bool sprinting = (useMob ? mob.SprintHeld : (Input.GetKey(KeyCode.LeftShift) && moveY > 0f)) && !_crouching;
            float spd = _crouching ? CrouchSpeed : (sprinting ? SprintSpeed : WalkSpeed);

            Vector3 move = (transform.forward * moveY + transform.right * moveX);
            if (move.sqrMagnitude > 1f) move.Normalize();
            bool inWater = transform.position.y < WorldConfigAndMonuments.WaterY - 0.35f;

            bool jumpPressed = Input.GetButtonDown("Jump") || (useMob && mob.JumpDown);
            if (_cc.isGrounded)
            {
                if (_velY < 0f) _velY = -2f;
                if (jumpPressed) _velY = JumpVelocity;
            }
            else if (inWater)
            {
                _velY = (Input.GetButton("Jump") || (useMob && mob.JumpDown)) ? 3.5f : -0.6f;
            }
            else
            {
                _velY += Gravity * Time.deltaTime;
            }

            Vector3 vel = move * spd + Vector3.up * _velY;
            _cc.Move(vel * Time.deltaTime);
        }
    }
}
