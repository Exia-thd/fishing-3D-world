using System;
using UnityEngine;
using AbyssalHorizon.Physics;
#if HAS_UNITY_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace AbyssalHorizon.Character
{
    /// <summary>
    /// Naraka: Bladepoint-inspired Third-Person Angler Controller (grounded in real angling physics):
    /// - WASD 8-way locomotion & shallow wading
    /// - Space: tap jump / hold parkour rock & ledge vault-climb
    /// - Shift: tap sidestep brace/dodge / hold sprint (Stamina)
    /// - C / Ctrl: stealth crouch stalking / sprint-slide down riverbanks
    /// - Q: Utility Rope / Triangular Cast-Spot Marker
    /// - Alt: Free-Look 360 orbit; ~ / Mouse5: Camera-Only Lock-on
    /// - LMB: Focus Cast charge (C/Shift to Focus-Cancel) & Retrieve (Hold-to-Reel accessibility toggle or Twitch)
    /// - RMB: Hookset Strike / Rod Pump
    /// - E / Mouse4: Dedicated single-key Counter-Surge / Bow-to-the-Fish
    /// - Mouse Wheel: Drag / Baitcaster Brake dial; 1-4: Swap 4 equipped rod slots.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public sealed class NarakaAnglerController : MonoBehaviour
    {
        [Header("Locomotion & Parkour")]
        [SerializeField] private float _walkSpeed = 3.8f;
        [SerializeField] private float _sprintSpeed = 7.4f;
        [SerializeField] private float _crouchSpeed = 2.0f;
        [SerializeField] private float _slideSpeed = 8.2f;
        [SerializeField] private float _jumpHeight = 1.45f;
        [SerializeField] private float _gravity = -22f;
        [SerializeField] private float _maxClimbHeight = 2.15f;

        [Header("Accessibility & Feel")]
        [SerializeField] private bool _holdToReelAccessibility = true;
        [SerializeField] private bool _cursorLocked = true;

        private CharacterController _cc;
        private AnglerStealthComponent _stealth;
        private AnglerCameraDirector _cameraDirector;
        private FishingPhysicsSubsystem _physics;
        private ProceduralAnglerVisuals _visuals;

        private Vector3 _velocity;
        private bool _isCrouching;
        private bool _isSliding;
        private float _slideTimer;
        private bool _isClimbing;
        private Vector3 _climbTargetPos;
        private float _sidestepTimer;
        private Vector3 _sidestepDir;
        private bool _hasCastSpotMarker;
        private Vector3 _castSpotMarkerPos;
        private float _waterLevelY;
        private float _currentHookedFishKg;
        private Vector3 _currentWaterCurrentXZ;
        private float _sunElevationDeg = 42f;
        private Func<Vector3, float> _waterBedHeightQuery;

        public event Action OnToggleTackleBoxUI;
        public event Action OnToggleMapAtlasUI;
        public event Action OnToggleFishpediaUI;
        public event Action OnToggleLiveScopeUI;

        public bool HoldToReelAccessibility
        {
            get => _holdToReelAccessibility;
            set => _holdToReelAccessibility = value;
        }
        public bool IsCrouching => _isCrouching;
        public bool IsSliding => _isSliding;
        public bool IsClimbing => _isClimbing;
        public bool HasCastSpotMarker => _hasCastSpotMarker;
        public Vector3 CastSpotMarkerPos => _castSpotMarkerPos;
        public AnglerStealthComponent Stealth => _stealth;
        public AnglerCameraDirector CameraDirector => _cameraDirector;
        public FishingPhysicsSubsystem PhysicsSubsystem => _physics;

        public void WireDependencies(
            AnglerStealthComponent stealth,
            AnglerCameraDirector camDir,
            FishingPhysicsSubsystem physics,
            ProceduralAnglerVisuals visuals,
            float waterLevelY,
            Func<Vector3, float> waterBedHeightQuery)
        {
            _cc = GetComponent<CharacterController>();
            _stealth = stealth;
            _cameraDirector = camDir;
            _physics = physics;
            _visuals = visuals;
            _waterLevelY = waterLevelY;
            _waterBedHeightQuery = waterBedHeightQuery;
        }

        public void SetEnvironmentTelemetry(float waterLevelY, Vector2 currentXZ, float sunElevDeg, float hookedFishKg)
        {
            _waterLevelY = waterLevelY;
            _currentWaterCurrentXZ = new Vector3(currentXZ.x, 0f, currentXZ.y);
            _sunElevationDeg = sunElevDeg;
            _currentHookedFishKg = hookedFishKg;
        }

        public void SetCursorLock(bool locked)
        {
            _cursorLocked = locked;
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }

        private void Start()
        {
            if (_cc == null) _cc = GetComponent<CharacterController>();
            SetCursorLock(true);
        }

        private void Update()
        {
            if (_cc == null || _physics == null || _cameraDirector == null) return;

            float dt = Time.deltaTime;
            ReadInputs(
                out Vector2 moveInput,
                out Vector2 lookDelta,
                out bool jumpPressed,
                out bool jumpHeld,
                out bool sprintPressed,
                out bool sprintHeld,
                out bool crouchPressed,
                out bool altHeld,
                out bool lockOnPressed,
                out bool qMarkerPressed,
                out bool lmbDown,
                out bool lmbHeld,
                out bool lmbUp,
                out bool rmbDown,
                out bool rmbHeld,
                out bool counterSurgePressed,
                out float scrollDelta,
                out int slotSwitch,
                out bool underwaterPressed);

            // Handle UI toggles & Escape cursor unlock
            if (GetKeyDownSafe(KeyCode.Escape)) SetCursorLock(!_cursorLocked);
            if (GetKeyDownSafe(KeyCode.Tab)) { OnToggleTackleBoxUI?.Invoke(); SetCursorLock(false); }
            if (GetKeyDownSafe(KeyCode.M)) { OnToggleMapAtlasUI?.Invoke(); SetCursorLock(false); }
            if (GetKeyDownSafe(KeyCode.F)) { OnToggleFishpediaUI?.Invoke(); SetCursorLock(false); }
            if (GetKeyDownSafe(KeyCode.L)) OnToggleLiveScopeUI?.Invoke();

            if (!_cursorLocked) lookDelta = Vector2.zero;

            if (lockOnPressed) _cameraDirector.ToggleLockOn();
            if (underwaterPressed) _cameraDirector.ToggleUnderwaterCam();
            if (slotSwitch >= 0) _physics.EquipSlot(slotSwitch);

            // Drag / Baitcaster Brake Scroll Dial
            if (Mathf.Abs(scrollDelta) > 0.01f)
            {
                if (_physics.Phase == AnglingPhase.Idle || _physics.Phase == AnglingPhase.ChargingCast)
                    _physics.AdjustBaitcasterBrake(Mathf.Sign(scrollDelta) * 0.05f);
                else
                    _physics.AdjustDrag(Mathf.Sign(scrollDelta) * 0.05f);
            }

            // Q: Utility Rope / Triangular Reticle Cast-Spot Marker
            if (qMarkerPressed && _cameraDirector.TargetCamera != null)
            {
                Ray ray = new Ray(_cameraDirector.TargetCamera.transform.position, _cameraDirector.TargetCamera.transform.forward);
                if (UnityEngine.Physics.Raycast(ray, out RaycastHit hit, 95f))
                {
                    _hasCastSpotMarker = true;
                    _castSpotMarkerPos = hit.point;
                    _visuals?.SetCastSpotMarker(true, _castSpotMarkerPos);
                }
                else
                {
                    _hasCastSpotMarker = false;
                    _visuals?.SetCastSpotMarker(false, Vector3.zero);
                }
            }

            // 1. Focus-Cancel (Naraka C or Shift cancels Focus Cast instantly!)
            if (_physics.Phase == AnglingPhase.ChargingCast && (crouchPressed || sprintPressed))
            {
                _physics.CancelChargeCast();
                _visuals?.SetCastArcPreview(false, null);
            }
            else
            {
                // 2. Angling Action Context
                HandleAnglingInputs(lmbDown, lmbHeld, lmbUp, rmbDown, rmbHeld, counterSurgePressed);
            }

            // 3. Traversal, Parkour Climb, Slide & Sidestep Brace
            HandleTraversal(dt, moveInput, jumpPressed, jumpHeld, sprintPressed, sprintHeld, crouchPressed);

            // 4. Tick 120 Hz Fishing Physics Subsystem
            Vector3 rodButtPos = _visuals != null && _visuals.RodButtAnchor != null ? _visuals.RodButtAnchor.position : transform.position + Vector3.up * 1.2f;
            Quaternion rodButtRot = _visuals != null && _visuals.RodButtAnchor != null ? _visuals.RodButtAnchor.rotation : transform.rotation;
            float bedY = _waterBedHeightQuery != null ? _waterBedHeightQuery(_physics.LurePosition) : _waterLevelY - 4f;
            float thumbFeather = (_physics.Phase == AnglingPhase.LureInFlight && rmbHeld) ? 0.75f : 0f;

            _physics.StepSimulation(dt, rodButtPos, rodButtRot, thumbFeather, bedY);

            // 5. Update Camera Director & Visuals
            _cameraDirector.TickCamera(
                dt,
                lookDelta,
                altHeld,
                _isCrouching,
                _physics.Phase,
                _physics.LurePosition,
                _physics.LastElastica.TipDeflectionDegrees);

            bool isWading = transform.position.y < _waterLevelY + 0.15f;
            GroundSurfaceType surface = isWading ? GroundSurfaceType.ShallowWater
                : transform.position.y > _waterLevelY + 2.2f ? GroundSurfaceType.WetRock
                : GroundSurfaceType.Gravel;

            _stealth?.TickTelemetry(
                dt,
                new Vector2(_cc.velocity.x, _cc.velocity.z).magnitude,
                sprintHeld && !_isCrouching && _stealth.CurrentStamina > 1f,
                _isClimbing,
                _isCrouching,
                _isSliding,
                isWading,
                _currentWaterCurrentXZ.magnitude,
                _currentHookedFishKg,
                _physics.LineTensionKg,
                surface,
                _sunElevationDeg);

            if (_visuals != null)
            {
                _visuals.ApplyAnimTelemetry(new AnglerAnimTelemetry
                {
                    WorldVelocity = _cc.velocity,
                    SpeedNormalized = Mathf.Clamp01(new Vector2(_cc.velocity.x, _cc.velocity.z).magnitude / _sprintSpeed),
                    IsCrouching = _isCrouching,
                    IsSliding = _isSliding,
                    IsClimbing = _isClimbing,
                    IsWading = isWading,
                    EquippedRodClass = _physics.ActiveLoadout.Rod.RodClass,
                    AnglingPhase = _physics.Phase,
                    CastChargeRatio = _physics.CastCharge01,
                    RodTipPullVector = _physics.LurePosition - rodButtPos
                });

                _visuals.UpdateRodAndLineVisuals(_physics.LastElastica, _physics.LurePosition, _physics.Phase);

                // Wind-adjusted ballistic arc preview during CR_CastAimOTS
                if (_physics.Phase == AnglingPhase.ChargingCast)
                {
                    Vector3 aimFwd = Quaternion.Euler(0f, _cameraDirector.OrbitYaw, 0f) * Vector3.forward;
                    float elev = Mathf.Clamp(26f - _cameraDirector.OrbitPitch * 0.4f, 12f, 44f);
                    float previewSpeed = Mathf.Lerp(10f, 34f, _physics.CastCharge01);
                    var preview = AerodynamicCastSolver.SimulateCast(
                        _physics.ActiveLoadout.Lure,
                        _physics.ActiveLoadout.Reel,
                        _physics.ActiveLoadout.Line,
                        _physics.LastElastica.TipWorldPosition,
                        aimFwd,
                        elev,
                        previewSpeed,
                        _physics.WindWorldMps,
                        _waterLevelY);
                    _visuals.SetCastArcPreview(true, preview.SampledPath);
                }
                else
                {
                    _visuals.SetCastArcPreview(false, null);
                }
            }
        }

        private void HandleAnglingInputs(bool lmbDown, bool lmbHeld, bool lmbUp, bool rmbDown, bool rmbHeld, bool counterSurgePressed)
        {
            if (!_cursorLocked) return;

            if (counterSurgePressed)
                _physics.TriggerCounterSurge();

            switch (_physics.Phase)
            {
                case AnglingPhase.Idle:
                    if (lmbDown)
                        _physics.BeginChargeCast();
                    break;

                case AnglingPhase.ChargingCast:
                    if (lmbUp)
                    {
                        Vector3 aimFwd = Quaternion.Euler(0f, _cameraDirector.OrbitYaw, 0f) * Vector3.forward;
                        float elev = Mathf.Clamp(26f - _cameraDirector.OrbitPitch * 0.4f, 12f, 44f);
                        _physics.ReleaseCast(_physics.LastElastica.TipWorldPosition, aimFwd, elev);
                    }
                    break;

                case AnglingPhase.LureInWater:
                    bool reel = _holdToReelAccessibility ? lmbHeld : lmbDown;
                    _physics.SetRetrieveInput(reel, rmbDown, false);
                    break;

                case AnglingPhase.BiteWindow:
                    _physics.SetRetrieveInput(lmbHeld, false, false);
                    if (rmbDown)
                        _physics.AttemptHookset(true);
                    else if (lmbHeld && _physics.ActiveLoadout.Lure.Hook.HookType == HookType.CircleHook)
                        _physics.AttemptHookset(false);
                    break;

                case AnglingPhase.FishHooked:
                    _physics.SetRetrieveInput(lmbHeld, false, rmbHeld);
                    break;
            }
        }

        private void HandleTraversal(float dt, Vector2 moveInput, bool jumpPressed, bool jumpHeld, bool sprintPressed, bool sprintHeld, bool crouchPressed)
        {
            // Active parkour climb interpolation
            if (_isClimbing)
            {
                Vector3 next = Vector3.MoveTowards(transform.position, _climbTargetPos, 5.2f * dt);
                _cc.Move(next - transform.position);
                if (Vector3.Distance(transform.position, _climbTargetPos) < 0.12f)
                    _isClimbing = false;
                return;
            }

            Vector3 camFwd = Quaternion.Euler(0f, _cameraDirector.OrbitYaw, 0f) * Vector3.forward;
            Vector3 camRight = Quaternion.Euler(0f, _cameraDirector.OrbitYaw, 0f) * Vector3.right;
            Vector3 moveDir = (camFwd * moveInput.y + camRight * moveInput.x);
            if (moveDir.sqrMagnitude > 1f) moveDir.Normalize();

            bool grounded = _cc.isGrounded;
            if (grounded && _velocity.y < 0f)
                _velocity.y = -3f;

            // Crouch / Sprint-Slide
            if (crouchPressed)
            {
                if (sprintHeld && moveDir.sqrMagnitude > 0.25f && grounded)
                {
                    _isSliding = true;
                    _slideTimer = 0.65f;
                    _isCrouching = true;
                }
                else
                {
                    _isCrouching = !_isCrouching;
                    _isSliding = false;
                }
            }

            // Naraka Sidestep Brace (Shift tap during fight or exploration)
            if (sprintPressed && moveDir.sqrMagnitude > 0.1f && grounded && (_stealth == null || _stealth.ConsumeSidestepStamina()))
            {
                _sidestepTimer = 0.24f;
                _sidestepDir = moveDir;
            }

            // Parkour Ledge / Rock Climb (Space held near boulder/bank ledge)
            if ((jumpPressed || jumpHeld) && !_isClimbing && moveDir.sqrMagnitude > 0.1f)
            {
                if (TryDetectParkourLedge(moveDir, out Vector3 ledgePoint))
                {
                    _isClimbing = true;
                    _climbTargetPos = ledgePoint + Vector3.up * 0.1f;
                    _isCrouching = false;
                    return;
                }
            }

            if (jumpPressed && grounded)
            {
                _velocity.y = Mathf.Sqrt(_jumpHeight * -2f * _gravity);
                _isCrouching = false;
                _isSliding = false;
            }

            Vector3 horizVel;
            if (_sidestepTimer > 0f)
            {
                _sidestepTimer -= dt;
                horizVel = _sidestepDir * 9.0f;
            }
            else if (_isSliding)
            {
                _slideTimer -= dt;
                if (_slideTimer <= 0f) _isSliding = false;
                horizVel = transform.forward * _slideSpeed;
            }
            else
            {
                bool canSprint = sprintHeld && !_isCrouching && (_stealth == null || _stealth.CurrentStamina > 2f);
                float speed = _isCrouching ? _crouchSpeed : canSprint ? _sprintSpeed : _walkSpeed;
                if (_physics.Phase == AnglingPhase.FishHooked) speed *= 0.65f; // Brace footing during heavy fight
                horizVel = moveDir * speed;
            }

            // Shallow wading resistance (prevent walking into deep abyss without boat)
            Vector3 nextTestPos = transform.position + horizVel * dt;
            if (_waterBedHeightQuery != null)
            {
                float bedY = _waterBedHeightQuery(nextTestPos);
                float waterDepth = _waterLevelY - bedY;
                if (waterDepth > 1.05f)
                {
                    // Push back softly from deep drop-off
                    horizVel *= 0.1f;
                }
                else if (waterDepth > 0.2f)
                {
                    horizVel *= 0.72f; // Wading drag
                }
            }

            // Rotate angler smoothly toward movement or aim direction (Camera-Only Lock-on preserves full 360 WASD freedom!)
            if (_physics.Phase == AnglingPhase.ChargingCast || _physics.Phase == AnglingPhase.FishHooked)
            {
                Vector3 faceDir = _physics.Phase == AnglingPhase.FishHooked
                    ? (_physics.LurePosition - transform.position)
                    : camFwd;
                faceDir.y = 0f;
                if (faceDir.sqrMagnitude > 0.01f)
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(faceDir.normalized), 12f * dt);
            }
            else if (moveDir.sqrMagnitude > 0.05f)
            {
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(moveDir), 11f * dt);
            }

            _velocity.y += _gravity * dt;
            _cc.Move((horizVel + Vector3.up * _velocity.y) * dt);
        }

        private bool TryDetectParkourLedge(Vector3 moveDir, out Vector3 ledgeTop)
        {
            ledgeTop = Vector3.zero;
            Vector3 chest = transform.position + Vector3.up * 0.9f;
            if (!UnityEngine.Physics.Raycast(chest, moveDir, out RaycastHit wallHit, 0.95f))
                return false;

            Vector3 probeStart = wallHit.point + moveDir * 0.35f + Vector3.up * _maxClimbHeight;
            if (UnityEngine.Physics.Raycast(probeStart, Vector3.down, out RaycastHit topHit, _maxClimbHeight + 0.2f))
            {
                float climbHeight = topHit.point.y - transform.position.y;
                if (climbHeight > 0.55f && climbHeight <= _maxClimbHeight && topHit.normal.y > 0.65f)
                {
                    ledgeTop = topHit.point;
                    return true;
                }
            }
            return false;
        }

        private static void ReadInputs(
            out Vector2 move, out Vector2 look,
            out bool jumpPressed, out bool jumpHeld,
            out bool sprintPressed, out bool sprintHeld,
            out bool crouchPressed, out bool altHeld,
            out bool lockOnPressed, out bool qPressed,
            out bool lmbDown, out bool lmbHeld, out bool lmbUp,
            out bool rmbDown, out bool rmbHeld,
            out bool counterSurgePressed, out float scroll,
            out int slotSwitch, out bool underwaterPressed)
        {
            move = Vector2.zero;
            look = Vector2.zero;
            jumpPressed = jumpHeld = sprintPressed = sprintHeld = crouchPressed = altHeld = false;
            lockOnPressed = qPressed = lmbDown = lmbHeld = lmbUp = rmbDown = rmbHeld = counterSurgePressed = underwaterPressed = false;
            scroll = 0f;
            slotSwitch = -1;

#if HAS_UNITY_INPUT_SYSTEM
            var kb = Keyboard.current;
            var mouse = Mouse.current;
            if (kb != null)
            {
                float x = (kb.dKey.isPressed ? 1f : 0f) - (kb.aKey.isPressed ? 1f : 0f);
                float y = (kb.wKey.isPressed ? 1f : 0f) - (kb.sKey.isPressed ? 1f : 0f);
                move = new Vector2(x, y);
                jumpPressed = kb.spaceKey.wasPressedThisFrame;
                jumpHeld = kb.spaceKey.isPressed;
                sprintPressed = kb.leftShiftKey.wasPressedThisFrame;
                sprintHeld = kb.leftShiftKey.isPressed;
                crouchPressed = kb.cKey.wasPressedThisFrame || kb.leftCtrlKey.wasPressedThisFrame;
                altHeld = kb.leftAltKey.isPressed;
                lockOnPressed = kb.backquoteKey.wasPressedThisFrame;
                qPressed = kb.qKey.wasPressedThisFrame;
                counterSurgePressed = kb.eKey.wasPressedThisFrame;
                underwaterPressed = kb.uKey.wasPressedThisFrame;
                if (kb.digit1Key.wasPressedThisFrame) slotSwitch = 0;
                else if (kb.digit2Key.wasPressedThisFrame) slotSwitch = 1;
                else if (kb.digit3Key.wasPressedThisFrame) slotSwitch = 2;
                else if (kb.digit4Key.wasPressedThisFrame) slotSwitch = 3;
            }
            if (mouse != null)
            {
                look = mouse.delta.ReadValue() * 0.12f;
                lmbDown = mouse.leftButton.wasPressedThisFrame;
                lmbHeld = mouse.leftButton.isPressed;
                lmbUp = mouse.leftButton.wasReleasedThisFrame;
                rmbDown = mouse.rightButton.wasPressedThisFrame;
                rmbHeld = mouse.rightButton.isPressed;
                counterSurgePressed |= mouse.backButton.wasPressedThisFrame;     // Mouse4
                lockOnPressed |= mouse.forwardButton.wasPressedThisFrame;        // Mouse5
                scroll = mouse.scroll.ReadValue().y * 0.01f;
            }
#else
            move = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
            look = new Vector2(Input.GetAxis("Mouse X"), Input.GetAxis("Mouse Y"));
            jumpPressed = Input.GetKeyDown(KeyCode.Space);
            jumpHeld = Input.GetKey(KeyCode.Space);
            sprintPressed = Input.GetKeyDown(KeyCode.LeftShift);
            sprintHeld = Input.GetKey(KeyCode.LeftShift);
            crouchPressed = Input.GetKeyDown(KeyCode.C) || Input.GetKeyDown(KeyCode.LeftControl);
            altHeld = Input.GetKey(KeyCode.LeftAlt);
            lockOnPressed = Input.GetKeyDown(KeyCode.BackQuote) || Input.GetKeyDown(KeyCode.Mouse4);
            qPressed = Input.GetKeyDown(KeyCode.Q);
            lmbDown = Input.GetMouseButtonDown(0);
            lmbHeld = Input.GetMouseButton(0);
            lmbUp = Input.GetMouseButtonUp(0);
            rmbDown = Input.GetMouseButtonDown(1);
            rmbHeld = Input.GetMouseButton(1);
            counterSurgePressed = Input.GetKeyDown(KeyCode.E) || Input.GetKeyDown(KeyCode.Mouse3);
            scroll = Input.GetAxis("Mouse ScrollWheel");
            underwaterPressed = Input.GetKeyDown(KeyCode.U);
            if (Input.GetKeyDown(KeyCode.Alpha1)) slotSwitch = 0;
            else if (Input.GetKeyDown(KeyCode.Alpha2)) slotSwitch = 1;
            else if (Input.GetKeyDown(KeyCode.Alpha3)) slotSwitch = 2;
            else if (Input.GetKeyDown(KeyCode.Alpha4)) slotSwitch = 3;
#endif
        }

        private static bool GetKeyDownSafe(KeyCode key)
        {
#if HAS_UNITY_INPUT_SYSTEM
            var kb = Keyboard.current;
            if (kb == null) return false;
            return key switch
            {
                KeyCode.Escape => kb.escapeKey.wasPressedThisFrame,
                KeyCode.Tab => kb.tabKey.wasPressedThisFrame,
                KeyCode.M => kb.mKey.wasPressedThisFrame,
                KeyCode.F => kb.fKey.wasPressedThisFrame,
                KeyCode.L => kb.lKey.wasPressedThisFrame,
                _ => false
            };
#else
            return Input.GetKeyDown(key);
#endif
        }
    }
}
