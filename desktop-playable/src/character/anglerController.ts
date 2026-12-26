import * as THREE from 'three';
import { FishingPhysicsEngine, simulateCastPreview } from '../physics/fishingPhysics';
import { WorldSceneBuilder } from '../world/worldBuilder';
import { RealisticAssetManager } from '../assets/assetManager';

export type CameraRigState =
  | 'CR_Exploration'
  | 'CR_StealthSight'
  | 'CR_CastAimOTS'
  | 'CR_DynamicFight'
  | 'CR_UnderwaterCam';

export type CharacterPresetId = 'male_realistic' | 'female_realistic' | 'ranger';

export const CHARACTER_PRESETS: Array<{ id: CharacterPresetId; label: string; desc: string }> = [
  { id: 'ranger', label: 'Nam Cần Thủ — Tactical Ranger', desc: 'Người thực bộ hoạt ảnh gốc Idle/Walk/Run siêu mượt' },
  { id: 'male_realistic', label: 'Nữ Cần Thủ — Tóc Dài (Avaturn)', desc: 'Người thật siêu thực + Hoạt ảnh Mixamo Idle/Walk/Run/Jump/Crouch' },
  { id: 'female_realistic', label: 'Nữ Cần Thủ — Thể Thao (Realistic)', desc: 'Nữ cần thủ năng động + Hoạt ảnh Mixamo đầy đủ' }
];

export class NarakaAnglerController {
  public root = new THREE.Group();
  public avatarContainer = new THREE.Group();
  public rodButtAnchor = new THREE.Group();

  public activeCharacterId: CharacterPresetId = 'ranger';
  public rodStashed = false; // Press [X] to stash rod & pretend to be an innocent walker near Guards!
  public stamina = 100;
  public noiseRadiusM = 1.8;
  public shadow01 = 0.4;
  public surfaceLabel = 'Bờ Sỏi';

  public isCrouching = false;
  public isSliding = false;
  public isClimbing = false;
  public baseFov = 86;
  public cameraOnlyLockOn = true;
  public holdToReel = true;
  public lockOnEnabled = false;
  public underwaterToggle = false;
  public activeRig: CameraRigState = 'CR_Exploration';
  public polarizedActive = false;

  public yaw = 0;
  public pitch = 0.22;
  private freeYaw = 0;
  private freePitch = 0;
  private currentBoom = 3.7;
  private currentFov = 86;
  private smoothedPivot = new THREE.Vector3();

  private velY = 0;
  private slideTimer = 0;
  private rollTimer = 0;
  private rollDuration = 0.44;
  private rollDir = new THREE.Vector3();
  private regenDelay = 0;
  private grounded = true;

  // Real Skeletal Rig & AnimationMixer references (100% real mocap clips, zero mangled Euler overrides!)
  private mixer: THREE.AnimationMixer | null = null;
  private animIdle: THREE.AnimationAction | null = null;
  private animWalk: THREE.AnimationAction | null = null;
  private animRun: THREE.AnimationAction | null = null;
  private currentAnim: THREE.AnimationAction | null = null;
  private rightHandBone: THREE.Bone | null = null;
  private characterFacesNegZ = false;

  // Detailed 3D Fishing Rod + Bright Floating Red/White Bobber (Phao câu!)
  private rodSegments: THREE.Mesh[] = [];
  private rodHandleGroup = new THREE.Group();
  private fishingLine!: THREE.Line;
  private arcLine!: THREE.Line;
  private lureVisualRoot = new THREE.Group();
  private bobberMesh = new THREE.Group();
  private markerMesh!: THREE.Mesh;

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private physics: FishingPhysicsEngine,
    private world: WorldSceneBuilder,
    private assets: RealisticAssetManager
  ) {
    this.scene.add(this.root);
    this.root.add(this.avatarContainer);
    this.root.add(this.rodButtAnchor);
    this.buildFishingGearVisuals();
    this.resetPosition();
  }

  public async setCharacter(charId: CharacterPresetId): Promise<void> {
    this.activeCharacterId = charId;
    while (this.avatarContainer.children.length > 0) {
      this.avatarContainer.remove(this.avatarContainer.children[0]);
    }
    this.mixer = null;
    this.animIdle = this.animWalk = this.animRun = this.currentAnim = null;
    this.rightHandBone = null;

    const loaded = await this.assets.cloneCharacter(charId);
    if (!loaded) return;

    const { root: charRoot, animations, gltfRetargetClips } = loaded;
    this.characterFacesNegZ = charId === 'ranger';
    if (this.characterFacesNegZ) {
      charRoot.rotation.y = Math.PI;
    }

    this.avatarContainer.add(charRoot);

    charRoot.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const b = obj as THREE.Bone;
        const n = b.name.toLowerCase();
        if (n.includes('righthand') && !n.includes('thumb') && !n.includes('index') && !n.includes('middle') && !n.includes('ring') && !n.includes('pinky')) {
          this.rightHandBone = b;
        }
      }
    });

    // Use 100% clean GLTF Y-up Idle/Walk/Run clips (NEVER Z-up FBX!) so running posture is 100% upright & natural!
    this.mixer = new THREE.AnimationMixer(charRoot);

    if (animations.length > 0) {
      for (const clip of animations) {
        const low = clip.name.toLowerCase();
        if (low.includes('idle')) this.animIdle = this.mixer.clipAction(clip);
        else if (low.includes('walk')) this.animWalk = this.mixer.clipAction(clip);
        else if (low.includes('run')) this.animRun = this.mixer.clipAction(clip);
      }
    } else {
      if (gltfRetargetClips.idle) this.animIdle = this.mixer.clipAction(gltfRetargetClips.idle);
      if (gltfRetargetClips.walk) this.animWalk = this.mixer.clipAction(gltfRetargetClips.walk);
      if (gltfRetargetClips.run) this.animRun = this.mixer.clipAction(gltfRetargetClips.run);
    }

    if (this.animIdle) {
      this.animIdle.play();
      this.currentAnim = this.animIdle;
    }
  }

  public resetPosition() {
    this.root.position.copy(this.world.spawnPoint);
    this.yaw = 0;
    this.pitch = 0.22;
    this.velY = 0;
    this.smoothedPivot.copy(this.root.position).add(new THREE.Vector3(0, 1.55, 0));
  }

  private buildFishingGearVisuals() {
    this.rodButtAnchor.position.set(0.30, 1.12, 0.36);

    // Realistic Cork Handle + Metallic Reel Seat + Baitcaster/Spinning Reel Body
    const corkMat = new THREE.MeshStandardMaterial({ color: 0xb68b57, roughness: 0.85 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.32, metalness: 0.72 });
    const goldAccent = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.25, metalness: 0.88 });

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.021, 0.36, 10), corkMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = -0.10;
    const reelBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.085), carbonMat);
    reelBody.position.set(0, 0.04, 0.04);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.055, 12), goldAccent);
    spool.rotation.z = Math.PI / 2;
    spool.position.set(0, 0.045, 0.04);

    this.rodHandleGroup.add(grip, reelBody, spool);
    this.rodButtAnchor.add(this.rodHandleGroup);

    // 40 Tapered 3D Carbon Rod Blank Cylinders (real 3D thickness, not thin 1px wireframe!)
    const segGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    segGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const mat = i >= 34
        ? new THREE.MeshStandardMaterial({ color: 0xff6b2b, emissive: 0x421506, roughness: 0.35 }) // high-vis tip!
        : carbonMat;
      const m = new THREE.Mesh(segGeo, mat);
      m.castShadow = true;
      this.scene.add(m);
      this.rodSegments.push(m);
    }

    // Catenary Fishing Line
    const lineGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 18 }, () => new THREE.Vector3()));
    this.fishingLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xd9faff, transparent: true, opacity: 0.85 }));
    this.fishingLine.frustumCulled = false;
    this.scene.add(this.fishingLine);

    // Wind-adjusted Cast Arc Preview
    const arcGeo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 36 }, () => new THREE.Vector3()));
    this.arcLine = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: 0x42f5df, transparent: true, opacity: 0.85 }));
    this.arcLine.visible = false;
    this.arcLine.frustumCulled = false;
    this.scene.add(this.arcLine);

    // Realistic Sketchfab 3D Hard Lure with Treble Hooks (fallback to glossy lure if unavailable)
    const realLure = this.assets.cloneProp('fishing_lure', 0.16, false);
    if (realLure) {
      this.lureVisualRoot.add(realLure.obj);
    } else {
      const fallback = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.04, 0.12, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0x38d86b, roughness: 0.18, metalness: 0.45 })
      );
      fallback.rotation.x = Math.PI / 2;
      this.lureVisualRoot.add(fallback);
    }
    this.scene.add(this.lureVisualRoot);

    // High-visibility Red/White Floating Bobber (Phao câu) on water surface!
    const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff2e2e, emissive: 0x660b0b, roughness: 0.2 }));
    bobTop.position.y = 0.08;
    const bobBot = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
    bobBot.rotation.x = Math.PI;
    bobBot.position.y = -0.05;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xffe63b }));
    antenna.position.y = 0.24;
    this.bobberMesh.add(bobTop, bobBot, antenna);
    this.bobberMesh.visible = false;
    this.scene.add(this.bobberMesh);

    // Naraka Triangular Cast-Spot Marker (Q)
    this.markerMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.85, 3),
      new THREE.MeshBasicMaterial({ color: 0x2ef2b8, wireframe: true })
    );
    this.markerMesh.rotation.x = Math.PI;
    this.markerMesh.visible = false;
    this.scene.add(this.markerMesh);
  }

  public markCastSpot() {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    if (dir.y < -0.02) {
      const t = (0.05 - this.camera.position.y) / dir.y;
      if (t > 1 && t < 95) {
        const hit = this.camera.position.clone().addScaledVector(dir, t);
        this.markerMesh.position.set(hit.x, 0.55, hit.z);
        this.markerMesh.visible = true;
        return;
      }
    }
    this.markerMesh.visible = false;
  }

  public tick(
    dt: number,
    keys: Set<string>,
    justPressed: Set<string>,
    lookDelta: { x: number; y: number },
    mouseState: { lmbDown: boolean; lmbHeld: boolean; lmbUp: boolean; rmbDown: boolean; rmbHeld: boolean },
    hookedFishKg: number,
    sunElevDeg: number
  ) {
    const moveF = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const moveR = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const sprintHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const sprintPressed = justPressed.has('ShiftLeft') || justPressed.has('ShiftRight');
    const crouchPressed = justPressed.has('KeyC') || justPressed.has('ControlLeft');
    const jumpPressed = justPressed.has('Space');
    const altHeld = keys.has('AltLeft') || keys.has('AltRight');

    // Press [X] to stash/unstash rod (stealth disguise when Security Guard patrols past!)
    if (justPressed.has('KeyX')) {
      this.rodStashed = !this.rodStashed;
      if (this.rodStashed && this.physics.phase !== 'Idle') {
        this.physics.resetToIdle();
      }
    }

    // Focus-Cancel or Angling Controls (disabled when rod is stashed!)
    if (this.rodStashed) {
      // Innocently walking without fishing rod visible!
    } else if (this.physics.phase === 'ChargingCast' && (crouchPressed || sprintPressed)) {
      this.physics.cancelChargeCast();
    } else {
      if (justPressed.has('KeyE')) this.physics.triggerCounterSurge();
      if (this.physics.phase === 'Idle' && mouseState.lmbDown) this.physics.beginChargeCast();
      else if (this.physics.phase === 'ChargingCast' && mouseState.lmbUp) {
        const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        const elev = Math.max(12, Math.min(44, 27 - ((this.pitch * 180) / Math.PI) * 0.45));
        this.physics.releaseCast(this.physics.lastElastica.tipWorldPos, fwd, elev);
      } else if (this.physics.phase === 'LureInWater') {
        const reel = this.holdToReel ? mouseState.lmbHeld : mouseState.lmbDown;
        this.physics.setRetrieveInput(reel, mouseState.rmbDown, false);
      } else if (this.physics.phase === 'BiteWindow') {
        this.physics.setRetrieveInput(mouseState.lmbHeld, false, false);
        if (mouseState.rmbDown) this.physics.attemptHookset(true);
        else if (mouseState.lmbHeld && this.physics.active.lure.hookType === 'CircleHook') this.physics.attemptHookset(false);
      } else if (this.physics.phase === 'FishHooked') {
        this.physics.setRetrieveInput(mouseState.lmbHeld, false, mouseState.rmbHeld);
      }
    }

    // Traversal + Parkour Rock Climb + Slide + Sidestep
    const camFwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const camRight = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const moveDir = camFwd.clone().multiplyScalar(moveF).addScaledVector(camRight, moveR);
    if (moveDir.lengthSq() > 1) moveDir.normalize();

    if (crouchPressed) {
      if (sprintHeld && moveDir.lengthSq() > 0.1 && this.grounded) {
        this.isSliding = true;
        this.slideTimer = 0.6;
        this.isCrouching = true;
      } else {
        this.isCrouching = !this.isCrouching;
        this.isSliding = false;
      }
    }

    // Naraka Forward Dodge-Roll on Shift tap: ALWAYS rolls STRAIGHT FORWARD along movement (or camera forward if idle)!
    if (sprintPressed && this.rollTimer <= 0 && this.grounded && this.stamina >= 12) {
      this.stamina = Math.max(0, this.stamina - 12);
      this.regenDelay = 0.7;
      this.rollTimer = this.rollDuration;
      if (moveDir.lengthSq() > 0.05) {
        this.rollDir.copy(moveDir).normalize();
      } else {
        // Default straight forward along camera view direction (never sideways!)
        this.rollDir.copy(camFwd).normalize();
      }
      // Face the roll direction immediately so forward somersault goes straight ahead!
      this.root.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.z);
    }

    if (jumpPressed && this.grounded) {
      this.velY = 7.5;
      this.grounded = false;
      this.isCrouching = false;
      this.isSliding = false;
    }

    let horizSpeed = 0;
    let vx = 0, vz = 0;
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
      const rollProgress = 1 - this.rollTimer / this.rollDuration;
      // Forward somersault pivoted cleanly around waist (y = 0.9m) along local +Z (never clips underground or rolls sideways!)
      const a = rollProgress * Math.PI * 2;
      const waistH = 0.90;
      this.avatarContainer.rotation.x = a;
      this.avatarContainer.position.y = waistH * (1 - Math.cos(a)) + Math.sin(rollProgress * Math.PI) * 0.22;
      this.avatarContainer.position.z = -waistH * Math.sin(a);
      vx = this.rollDir.x * 9.8;
      vz = this.rollDir.z * 9.8;
      horizSpeed = 9.8;
      if (this.rollTimer <= 0) {
        this.avatarContainer.rotation.x = 0;
        this.avatarContainer.position.set(0, 0, 0);
      }
    } else if (this.isSliding) {
      this.avatarContainer.rotation.x = 0;
      this.avatarContainer.position.set(0, 0, 0);
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.isSliding = false;
      const f = new THREE.Vector3(Math.sin(this.root.rotation.y), 0, Math.cos(this.root.rotation.y));
      vx = f.x * 8.0;
      vz = f.z * 8.0;
      horizSpeed = 8.0;
    } else {
      this.avatarContainer.rotation.x = 0;
      this.avatarContainer.position.set(0, 0, 0);
      const canSprint = sprintHeld && !this.isCrouching && this.stamina > 2;
      const spd = (this.isCrouching ? 2.1 : canSprint ? 7.0 : 3.9) * (this.physics.phase === 'FishHooked' ? 0.62 : 1);
      vx = moveDir.x * spd;
      vz = moveDir.z * spd;
      horizSpeed = moveDir.length() * spd;
    }

    const nextX = Math.max(-68, Math.min(68, this.root.position.x + vx * dt));
    const nextZ = Math.max(-44, Math.min(28, this.root.position.z + vz * dt));
    const nextSurfY = this.world.sampleSurfaceWithRocks(nextX, nextZ);
    const bedY = this.world.sampleTerrainHeight(nextX, nextZ);
    const stepDiff = nextSurfY - this.root.position.y;
    this.isClimbing = false;

    if (-bedY <= 1.05 || nextSurfY >= -0.1) {
      if (stepDiff <= 0.65) {
        this.root.position.x = nextX;
        this.root.position.z = nextZ;
      } else if (stepDiff <= 2.4 && (keys.has('Space') || !this.grounded)) {
        this.isClimbing = true;
        this.root.position.x = nextX;
        this.root.position.z = nextZ;
        this.root.position.y = Math.min(nextSurfY, this.root.position.y + 5.8 * dt);
        this.velY = 0;
      }
    }

    const groundY = this.world.sampleSurfaceWithRocks(this.root.position.x, this.root.position.z);
    if (!this.isClimbing) {
      this.velY -= 20 * dt;
      this.root.position.y += this.velY * dt;
      if (this.root.position.y <= groundY) {
        this.root.position.y = groundY;
        this.velY = 0;
        this.grounded = true;
      }
    }

    if (this.rollTimer > 0) {
      // Lock facing straight along forward roll direction!
      this.root.rotation.y = Math.atan2(this.rollDir.x, this.rollDir.z);
    } else if (this.physics.phase === 'ChargingCast' || this.physics.phase === 'FishHooked') {
      const tgt = this.physics.phase === 'FishHooked' ? this.physics.lurePos.clone().sub(this.root.position) : camFwd;
      this.root.rotation.y = this.lerpAngle(this.root.rotation.y, Math.atan2(tgt.x, tgt.z), 10 * dt);
    } else if (moveDir.lengthSq() > 0.04) {
      this.root.rotation.y = this.lerpAngle(this.root.rotation.y, Math.atan2(moveDir.x, moveDir.z), 10 * dt);
    }

    // Stamina & Stealth Telemetry
    const wading = this.root.position.y < 0.12;
    this.surfaceLabel = wading ? 'Lội Suối Nông' : this.root.position.y > 1.8 ? 'Ghềnh Đá Cao' : 'Bờ Sỏi Ven Nước';
    let drain = 0;
    if (sprintHeld && !this.isCrouching && horizSpeed > 1) drain += 14;
    if (this.isClimbing) drain += 18;
    if (hookedFishKg > 20 && this.physics.lineTensionKg > 4) drain += this.physics.lineTensionKg * 0.7;
    if (drain > 0) { this.stamina = Math.max(0, this.stamina - drain * dt); this.regenDelay = 0.75; }
    else if (this.regenDelay > 0) this.regenDelay -= dt;
    else this.stamina = Math.min(100, this.stamina + (this.isCrouching ? 20 : 15) * dt);

    const surfMult = wading ? 2.1 : this.root.position.y > 1.8 ? 1.05 : 1.35;
    const stanceMult = this.isCrouching ? 0.35 : this.isSliding ? 1.5 : sprintHeld ? 1.85 : 1.0;
    this.noiseRadiusM += (Math.max(0.6, Math.min(26, (0.8 + horizSpeed * 2.0) * surfMult * stanceMult)) - this.noiseRadiusM) * Math.min(1, 7 * dt);
    const sunF = Math.max(0, Math.min(1, 1 - Math.max(10, Math.min(80, sunElevDeg)) / 90));
    this.shadow01 += (((0.35 + 0.65 * sunF) * (this.isCrouching ? 0.35 : 1)) - this.shadow01) * Math.min(1, 6 * dt);

    // Drive Realistic Skeletal Character Animation (AnimationMixer OR Humanoid Bone Rig!)
    this.updateRealisticSkeletalAnimation(dt, horizSpeed);
    this.root.updateMatrixWorld(true);

    // Mount Rod Butt Anchor cleanly onto the real human character's right hand (with smooth fallback)!
    if (this.rightHandBone) {
      const handWorld = new THREE.Vector3();
      this.rightHandBone.getWorldPosition(handWorld);
      const localHand = this.root.worldToLocal(handWorld);
      this.rodButtAnchor.position.lerp(new THREE.Vector3(localHand.x, Math.max(0.65, localHand.y), localHand.z + 0.08), Math.min(1, 18 * dt));
    } else {
      this.rodButtAnchor.position.set(0.28, this.isCrouching ? 0.88 : 1.12, 0.34);
    }

    const tgtRodPitch = this.physics.phase === 'ChargingCast'
      ? -0.58 - this.physics.castCharge01 * 1.35
      : this.physics.phase === 'FishHooked' ? -0.96 : -0.44;
    this.rodButtAnchor.rotation.x += (tgtRodPitch - this.rodButtAnchor.rotation.x) * Math.min(1, 10 * dt);
    this.rodButtAnchor.updateMatrixWorld(true);

    // Step 120 Hz Fishing Physics
    const buttPos = new THREE.Vector3();
    const buttQuat = new THREE.Quaternion();
    this.rodButtAnchor.getWorldPosition(buttPos);
    this.rodButtAnchor.getWorldQuaternion(buttQuat);
    const lureBedY = this.world.sampleTerrainHeight(this.physics.lurePos.x, this.physics.lurePos.z);
    const feather = this.physics.phase === 'LureInFlight' && mouseState.rmbHeld ? 0.8 : 0;
    this.physics.step(dt, buttPos, buttQuat, feather, lureBedY);

    // Render 40-Segment 3D Tapered Carbon Elastica Rod (hidden when stashed with [X]!)
    this.rodHandleGroup.visible = !this.rodStashed;
    this.fishingLine.visible = !this.rodStashed;
    this.lureVisualRoot.visible = !this.rodStashed;
    const pts = this.physics.lastElastica.localPositions;
    const prevWp = new THREE.Vector3();
    const nextWp = new THREE.Vector3();
    const mid = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const mesh = this.rodSegments[i];
      mesh.visible = !this.rodStashed;
      if (this.rodStashed) continue;
      prevWp.copy(pts[i]).applyQuaternion(buttQuat).add(buttPos);
      nextWp.copy(pts[i + 1]).applyQuaternion(buttQuat).add(buttPos);
      mid.copy(prevWp).add(nextWp).multiplyScalar(0.5);
      const segLen = Math.max(0.01, prevWp.distanceTo(nextWp));
      const radius = 0.014 * (1 - (i / 40) * 0.72);
      mesh.position.copy(mid);
      mesh.lookAt(nextWp);
      mesh.scale.set(radius, radius, segLen * 1.05);
    }

    this.lureVisualRoot.position.copy(this.physics.lurePos);
    if (this.physics.lureVel.lengthSq() > 0.04) {
      this.lureVisualRoot.lookAt(this.physics.lurePos.clone().add(this.physics.lureVel));
    }

    // Update Floating Bobber (bobs gently on water; plunges down sharply when fish bites!)
    const showBobber = !this.rodStashed && (this.physics.phase === 'LureInWater' || this.physics.phase === 'BiteWindow');
    this.bobberMesh.visible = showBobber;
    if (showBobber) {
      const biteDip = this.physics.phase === 'BiteWindow' ? -0.26 + Math.sin(performance.now() * 0.03) * 0.09 : Math.sin(performance.now() * 0.004) * 0.04;
      this.bobberMesh.position.set(this.physics.lurePos.x, 0.06 + biteDip, this.physics.lurePos.z);
    }

    const lineAttr = this.fishingLine.geometry.attributes.position as THREE.BufferAttribute;
    const tip = this.physics.lastElastica.tipWorldPos;
    const sag = this.physics.phase === 'FishHooked' ? 0.04 : 0.42;
    const distTip = tip.distanceTo(this.physics.lurePos);
    for (let i = 0; i < 18; i++) {
      const u = i / 17;
      const p = tip.clone().lerp(this.physics.lurePos, u);
      p.y -= Math.sin(u * Math.PI) * sag * Math.min(1, distTip / 14);
      lineAttr.setXYZ(i, p.x, p.y, p.z);
    }
    lineAttr.needsUpdate = true;

    if (this.physics.phase === 'ChargingCast') {
      const elev = Math.max(12, Math.min(44, 27 - ((this.pitch * 180) / Math.PI) * 0.45));
      const spd = (12 + 24 * Math.max(0.15, this.physics.castCharge01)) * Math.max(0.75, Math.min(1.18, 18 / Math.max(3, this.physics.active.lure.massGrams)));
      const arcPts = simulateCastPreview(this.physics.active.lure, tip, camFwd, elev, spd, this.physics.windWorld, 0);
      const aAttr = this.arcLine.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 36; i++) {
        const pt = arcPts[Math.min(i, arcPts.length - 1)];
        aAttr.setXYZ(i, pt.x, pt.y, pt.z);
      }
      aAttr.needsUpdate = true;
      this.arcLine.visible = true;
    } else {
      this.arcLine.visible = false;
    }

    this.tickCamera(dt, lookDelta, altHeld);
  }

  private updateRealisticSkeletalAnimation(dt: number, horizSpeed: number) {
    if (!this.mixer) return;

    let desired = this.animIdle;
    if (horizSpeed > 4.6 && this.animRun) desired = this.animRun;
    else if (horizSpeed > 0.35 && this.animWalk) desired = this.animWalk;

    if (desired && desired !== this.currentAnim) {
      desired.reset().fadeIn(0.16).play();
      this.currentAnim?.fadeOut(0.16);
      this.currentAnim = desired;
    }

    // Scale walk/run animation speed proportionally to movement speed for crisp foot-grounding!
    if (this.currentAnim === this.animRun) {
      this.animRun!.timeScale = Math.max(0.85, Math.min(1.35, horizSpeed / 6.2));
    } else if (this.currentAnim === this.animWalk) {
      this.animWalk!.timeScale = Math.max(0.7, Math.min(1.3, horizSpeed / 3.2));
    } else if (this.currentAnim) {
      this.currentAnim.timeScale = 1.0;
    }

    this.mixer.update(dt);
    // Clean crouch lowering without distorting spine/hip skeleton
    const tgtScaleY = this.isCrouching ? 0.78 : 1.0;
    this.avatarContainer.scale.y += (tgtScaleY - this.avatarContainer.scale.y) * Math.min(1, 10 * dt);
  }

  private tickCamera(dt: number, lookDelta: { x: number; y: number }, altHeld: boolean) {
    const p = this.physics.phase;
    if (this.underwaterToggle && (p === 'LureInWater' || p === 'BiteWindow' || p === 'FishHooked')) this.activeRig = 'CR_UnderwaterCam';
    else if (p === 'FishHooked') this.activeRig = 'CR_DynamicFight';
    else if (p === 'ChargingCast') this.activeRig = 'CR_CastAimOTS';
    else if (this.isCrouching) this.activeRig = 'CR_StealthSight';
    else this.activeRig = 'CR_Exploration';

    this.polarizedActive = this.activeRig === 'CR_StealthSight' || this.activeRig === 'CR_CastAimOTS';

    const sens = 0.0024;
    if (altHeld) {
      this.freeYaw -= lookDelta.x * sens;
      this.freePitch = Math.max(-0.7, Math.min(0.7, this.freePitch + lookDelta.y * sens));
    } else {
      this.freeYaw *= Math.max(0, 1 - 10 * dt);
      this.freePitch *= Math.max(0, 1 - 10 * dt);
      this.yaw -= lookDelta.x * sens;
      this.pitch = Math.max(-0.55, Math.min(1.15, this.pitch + lookDelta.y * sens));
    }

    if (this.lockOnEnabled && !altHeld && p !== 'Idle' && p !== 'ChargingCast') {
      const toT = this.physics.lurePos.clone().sub(this.root.position.clone().add(new THREE.Vector3(0, 1.55, 0)));
      if (toT.lengthSq() > 1) {
        const desiredYaw = Math.atan2(toT.x, toT.z);
        this.yaw = this.lerpAngle(this.yaw, desiredYaw, 4.5 * dt);
        const desiredPitch = Math.max(-0.2, Math.min(0.65, -Math.atan2(toT.y, Math.hypot(toT.x, toT.z)) + 0.14));
        this.pitch += (desiredPitch - this.pitch) * Math.min(1, 2.5 * dt);
      }
    }

    if (this.activeRig === 'CR_UnderwaterCam') {
      const back = this.physics.lurePos.clone().sub(this.root.position).setY(0).normalize();
      const targetPos = this.physics.lurePos.clone().addScaledVector(back, -2.5).add(new THREE.Vector3(0, 0.45, 0));
      this.camera.position.lerp(targetPos, Math.min(1, 8 * dt));
      this.camera.lookAt(this.physics.lurePos);
      this.camera.fov += (72 - this.camera.fov) * Math.min(1, 8 * dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    let tgtBoom = 3.7;
    let shoulderX = 0.48;
    let pivotY = 1.65;
    let tgtFov = this.baseFov;

    if (this.activeRig === 'CR_StealthSight') {
      tgtBoom = 2.9; shoulderX = 0.56; pivotY = 1.22; tgtFov = Math.max(70, this.baseFov - 6);
    } else if (this.activeRig === 'CR_CastAimOTS') {
      tgtBoom = 2.35; shoulderX = 0.78; pivotY = 1.62; tgtFov = Math.max(68, this.baseFov - 10);
    } else if (this.activeRig === 'CR_DynamicFight') {
      const bf = Math.min(1, this.physics.lastElastica.tipDeflectionDeg / 95);
      tgtBoom = 4.2 + bf * 1.4; shoulderX = 0.9 + bf * 0.55; pivotY = 1.75; tgtFov = Math.min(112, this.baseFov + bf * 8);
    }

    this.currentBoom += (tgtBoom - this.currentBoom) * Math.min(1, 6.5 * dt);
    this.currentFov += (tgtFov - this.currentFov) * Math.min(1, 6.5 * dt);

    const fy = this.yaw + this.freeYaw;
    const fp = Math.max(-0.55, Math.min(1.15, this.pitch + this.freePitch));
    const rightVec = new THREE.Vector3(-Math.cos(fy), 0, Math.sin(fy));
    const lookDir = new THREE.Vector3(Math.sin(fy) * Math.cos(fp), -Math.sin(fp), Math.cos(fy) * Math.cos(fp));

    const pivot = this.root.position.clone().add(new THREE.Vector3(0, pivotY, 0)).addScaledVector(rightVec, shoulderX);
    this.smoothedPivot.lerp(pivot, Math.min(1, 14 * dt));

    const camPos = this.smoothedPivot.clone().addScaledVector(lookDir, -this.currentBoom);
    const camGround = this.world.sampleTerrainHeight(camPos.x, camPos.z);
    if (camPos.y < camGround + 0.45) camPos.y = camGround + 0.45;

    this.camera.position.copy(camPos);
    this.camera.lookAt(this.smoothedPivot.clone().addScaledVector(lookDir, 12));
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();
  }

  private lerpAngle(a: number, b: number, t: number): number {
    const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * Math.min(1, t);
  }
}
