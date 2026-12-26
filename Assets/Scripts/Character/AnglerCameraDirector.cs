using UnityEngine;
using AbyssalHorizon.Physics;

namespace AbyssalHorizon.Character
{
    public enum CameraRigState
    {
        CR_Exploration,
        CR_StealthSight,
        CR_CastAimOTS,
        CR_DynamicFight,
        CR_UnderwaterCam
    }

    /// <summary>
    /// 5-State Gameplay Camera Director inspired by Naraka: Bladepoint with PC improvements:
    /// - Full PC FOV Slider (75 - 110 deg)
    /// - Alt Free-Look 360 orbit without rotating character
    /// - "Camera-Only Lock-on" tracking float/lure/fish with vertical damping while keeping full WASD freedom
    /// - Smooth transitions across CR_Exploration, CR_StealthSight, CR_CastAimOTS, CR_DynamicFight, CR_UnderwaterCam.
    /// </summary>
    public sealed class AnglerCameraDirector : MonoBehaviour
    {
        [Header("Core References")]
        [SerializeField] private Transform _anglerRoot;
        [SerializeField] private Camera _targetCamera;

        [Header("PC Settings & Naraka UX Fixes")]
        [Range(75f, 110f)] [SerializeField] private float _baseFov = 86f;
        [SerializeField] private bool _cameraOnlyLockOn = true;
        [SerializeField] private float _mouseSensitivity = 2.2f;
        [SerializeField] private float _minPitch = -55f;
        [SerializeField] private float _maxPitch = 72f;

        [Header("Live Rig State")]
        [SerializeField] private CameraRigState _activeRig = CameraRigState.CR_Exploration;
        [SerializeField] private bool _lockOnEnabled;
        [SerializeField] private bool _underwaterToggle;
        [SerializeField] private bool _polarizedGlareReductionActive;

        private float _yaw;
        private float _pitch = 16f;
        private float _freeLookYawOffset;
        private float _freeLookPitchOffset;
        private bool _isFreeLooking;

        private float _currentBoom = 3.8f;
        private Vector3 _currentOffset = new Vector3(0.45f, 1.75f, 0f);
        private float _currentFov = 86f;
        private Vector3 _smoothedPivotPos;

        public CameraRigState ActiveRig => _activeRig;
        public float BaseFov
        {
            get => _baseFov;
            set => _baseFov = Mathf.Clamp(value, 75f, 110f);
        }
        public bool CameraOnlyLockOn
        {
            get => _cameraOnlyLockOn;
            set => _cameraOnlyLockOn = value;
        }
        public bool LockOnEnabled => _lockOnEnabled;
        public bool PolarizedGlareReductionActive => _polarizedGlareReductionActive;
        public float OrbitYaw => _yaw;
        public float OrbitPitch => _pitch;
        public Camera TargetCamera => _targetCamera;

        public void Initialize(Transform anglerRoot, Camera cam)
        {
            _anglerRoot = anglerRoot;
            _targetCamera = cam;
            if (_anglerRoot != null)
            {
                _yaw = _anglerRoot.eulerAngles.y;
                _smoothedPivotPos = _anglerRoot.position + Vector3.up * 1.6f;
            }
        }

        public void ToggleLockOn() => _lockOnEnabled = !_lockOnEnabled;
        public void ToggleUnderwaterCam() => _underwaterToggle = !_underwaterToggle;

        public void TickCamera(
            float dt,
            Vector2 lookDelta,
            bool altFreeLookHeld,
            bool isCrouching,
            AnglingPhase anglingPhase,
            Vector3 lureOrFishWorldPos,
            float rodTipBendDegrees)
        {
            if (_anglerRoot == null || _targetCamera == null) return;

            // 1. Evaluate 5-State Rig Selection (State-Tree equivalent)
            if (_underwaterToggle && (anglingPhase == AnglingPhase.LureInWater || anglingPhase == AnglingPhase.BiteWindow || anglingPhase == AnglingPhase.FishHooked))
                _activeRig = CameraRigState.CR_UnderwaterCam;
            else if (anglingPhase == AnglingPhase.FishHooked)
                _activeRig = CameraRigState.CR_DynamicFight;
            else if (anglingPhase == AnglingPhase.ChargingCast)
                _activeRig = CameraRigState.CR_CastAimOTS;
            else if (isCrouching)
                _activeRig = CameraRigState.CR_StealthSight;
            else
                _activeRig = CameraRigState.CR_Exploration;

            _polarizedGlareReductionActive = _activeRig == CameraRigState.CR_StealthSight || _activeRig == CameraRigState.CR_CastAimOTS;

            // 2. Orbit / Alt Free-Look Input
            _isFreeLooking = altFreeLookHeld;
            if (_isFreeLooking)
            {
                _freeLookYawOffset += lookDelta.x * _mouseSensitivity;
                _freeLookPitchOffset = Mathf.Clamp(_freeLookPitchOffset - lookDelta.y * _mouseSensitivity, -45f, 45f);
            }
            else
            {
                _freeLookYawOffset = Mathf.Lerp(_freeLookYawOffset, 0f, 10f * dt);
                _freeLookPitchOffset = Mathf.Lerp(_freeLookPitchOffset, 0f, 10f * dt);
                _yaw += lookDelta.x * _mouseSensitivity;
                _pitch = Mathf.Clamp(_pitch - lookDelta.y * _mouseSensitivity, _minPitch, _maxPitch);
            }

            // 3. Optional "Camera-Only Lock-on" tracking float/lure/fish smoothly with vertical damping
            bool shouldTrackTarget = _lockOnEnabled && anglingPhase != AnglingPhase.Idle && anglingPhase != AnglingPhase.ChargingCast;
            if (shouldTrackTarget && !_isFreeLooking)
            {
                Vector3 toTarget = lureOrFishWorldPos - (_anglerRoot.position + Vector3.up * 1.6f);
                if (toTarget.sqrMagnitude > 1f)
                {
                    Quaternion lookRot = Quaternion.LookRotation(toTarget.normalized, Vector3.up);
                    Vector3 e = lookRot.eulerAngles;
                    float targetPitch = e.x > 180f ? e.x - 360f : e.x;
                    _yaw = Mathf.LerpAngle(_yaw, e.y, 4.5f * dt);
                    _pitch = Mathf.Lerp(_pitch, Mathf.Clamp(targetPitch + 10f, -20f, 45f), 2.5f * dt); // vertical damping
                }
            }

            // 4. Underwater Follow Camera (CR_UnderwaterCam)
            if (_activeRig == CameraRigState.CR_UnderwaterCam)
            {
                Vector3 backFromAngler = (lureOrFishWorldPos - _anglerRoot.position);
                backFromAngler.y = 0f;
                if (backFromAngler.sqrMagnitude < 0.01f) backFromAngler = _anglerRoot.forward;
                backFromAngler.Normalize();

                Vector3 desiredUnderPos = lureOrFishWorldPos - backFromAngler * 2.6f + Vector3.up * 0.45f;
                _targetCamera.transform.position = Vector3.Lerp(_targetCamera.transform.position, desiredUnderPos, 8f * dt);
                Quaternion desiredUnderRot = Quaternion.LookRotation((lureOrFishWorldPos - _targetCamera.transform.position).normalized, Vector3.up);
                _targetCamera.transform.rotation = Quaternion.Slerp(_targetCamera.transform.rotation, desiredUnderRot, 8f * dt);
                _targetCamera.fieldOfView = Mathf.Lerp(_targetCamera.fieldOfView, 72f, 8f * dt);
                return;
            }

            // 5. Target Rig Parameters (Boom, Shoulder Offset, FOV)
            float targetBoom = 3.8f;
            Vector3 targetOffset = new Vector3(0.45f, 1.75f, 0f);
            float targetFov = _baseFov;

            switch (_activeRig)
            {
                case CameraRigState.CR_Exploration:
                    targetBoom = 3.8f; // 340-420 cm boom per spec
                    targetOffset = new Vector3(0.40f, 1.78f, 0f);
                    targetFov = _baseFov;
                    break;

                case CameraRigState.CR_StealthSight:
                    targetBoom = 3.0f;
                    targetOffset = new Vector3(0.55f, 1.20f, 0f);
                    targetFov = Mathf.Clamp(_baseFov - 6f, 70f, 105f);
                    break;

                case CameraRigState.CR_CastAimOTS:
                    targetBoom = 2.35f;
                    targetOffset = new Vector3(0.78f, 1.72f, 0f);
                    targetFov = Mathf.Clamp(_baseFov - 10f, 68f, 100f);
                    break;

                case CameraRigState.CR_DynamicFight:
                    // Dynamically widens boom & lateral offset with Elastica bend angle + distance to fish
                    float bendFactor = Mathf.Clamp01(rodTipBendDegrees / 95f);
                    float distFactor = Mathf.Clamp01(Vector3.Distance(_anglerRoot.position, lureOrFishWorldPos) / 60f);
                    targetBoom = Mathf.Lerp(4.2f, 5.6f, 0.5f * bendFactor + 0.5f * distFactor);
                    targetOffset = new Vector3(Mathf.Lerp(0.85f, 1.45f, bendFactor), 1.85f, 0f);
                    targetFov = Mathf.Clamp(_baseFov + bendFactor * 8f, 75f, 114f);
                    break;
            }

            _currentBoom = Mathf.Lerp(_currentBoom, targetBoom, 6.5f * dt);
            _currentOffset = Vector3.Lerp(_currentOffset, targetOffset, 6.5f * dt);
            _currentFov = Mathf.Lerp(_currentFov, targetFov, 6.5f * dt);

            float finalYaw = _yaw + _freeLookYawOffset;
            float finalPitch = Mathf.Clamp(_pitch + _freeLookPitchOffset, _minPitch, _maxPitch);
            Quaternion camRot = Quaternion.Euler(finalPitch, finalYaw, 0f);

            Vector3 pivotTarget = _anglerRoot.position + Vector3.up * _currentOffset.y + (Quaternion.Euler(0f, finalYaw, 0f) * Vector3.right) * _currentOffset.x;
            _smoothedPivotPos = Vector3.Lerp(_smoothedPivotPos, pivotTarget, 14f * dt);

            Vector3 desiredCamPos = _smoothedPivotPos - (camRot * Vector3.forward) * _currentBoom;

            // Simple terrain/rock collision push-in so camera never clips inside cliffs
            if (UnityEngine.Physics.SphereCast(_smoothedPivotPos, 0.22f, (desiredCamPos - _smoothedPivotPos).normalized, out RaycastHit hit, _currentBoom, ~0, QueryTriggerInteraction.Ignore))
            {
                if (!hit.transform.IsChildOf(_anglerRoot))
                    desiredCamPos = _smoothedPivotPos + (desiredCamPos - _smoothedPivotPos).normalized * Mathf.Max(0.8f, hit.distance - 0.15f);
            }

            _targetCamera.transform.position = desiredCamPos;
            _targetCamera.transform.rotation = camRot;
            _targetCamera.fieldOfView = _currentFov;
        }
    }
}
