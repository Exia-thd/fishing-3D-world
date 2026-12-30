import { NO_PERKS, PerkFx } from '../progress/perks';
import * as THREE from 'three';
import { FishingPhysicsEngine, simulateCastPreview } from '../physics/fishingPhysics';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { STEP } from '../world/solidGrid';
import type { RealisticAssetManager } from '../assets/assetManager';
import type { FishBatch } from '../fish/fishMesh';
import type { HideSpot } from '../world/zones';
import { Humanoid } from './humanoid';
import type { CharacterPresetId } from './characters';

export type CameraRigState = 'CR_Exploration' | 'CR_StealthSight' | 'CR_CastAimOTS' | 'CR_DynamicFight' | 'CR_UnderwaterCam' | 'CR_Showcase';


export interface MouseState { lmbDown: boolean; lmbHeld: boolean; lmbUp: boolean; rmbDown: boolean; rmbHeld: boolean }

/** Chiếc xuồng người chơi lái được. */
export interface Skiff { obj: THREE.Object3D; x: number; z: number; ry: number; v: number }
export const BREATH_SEC = 20;

const ROD_SEGS = 40;
const LINE_PTS = 24;
const UP = new THREE.Vector3(0, 1, 0);
const damp = (cur: number, tgt: number, rate: number, dt: number) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));

/** Giây lao tới lúc vừa vùng ra, và góc máy quay nhìn ngang cảnh giằng co. */
const GRIP_FREE = 0.6, GRIP_CAM = 1.35, NO_KEYS = new Set<string>();
export interface Grip { phase: 'mash' | 'held' | 'free'; t: number; yank: number; yaw: number; side: number }
export class NarakaAnglerController {
  public root = new THREE.Group();
  public rodButtAnchor = new THREE.Group();

  public activeCharacterId: CharacterPresetId = 'angler_m';
  public rodStashed = false;
  public stamina = 100;
  public noiseRadiusM = 1.8;
  public shadow01 = 0.4;
  public surfaceLabel = 'Bờ cỏ';

  public isCrouching = false;
  public isClimbing = false;
  public baseFov = 66;
  public mouseSens = 1.0;
  public invertY = false;
  public cameraOnlyLockOn = true;
  public holdToReel = true;
  public lockOnEnabled = false;
  public underwaterToggle = false;
  public activeRig: CameraRigState = 'CR_Exploration';
  public polarizedActive = false;

  public yaw = 0;
  public pitch = 0.2;
  private freeYaw = 0;
  private freePitch = 0;
  private boom = 3.4;
  private boomClear = 3.4;
  private fov = 66;
  private pivot = new THREE.Vector3();
  private shakeAmt = 0;
  /** Người chơi vừa chạm chuột: máy ngừng tự xoay trong chốc lát. */
  private lookHold = 0;
  private lookAt = new THREE.Vector3();
  private showY = 0;
  /** Hướng ngắm lúc ném. Máy tự xoay theo cá thì xong việc phải tự trả về đây. */
  private aim: { yaw: number; pitch: number } | null = null;
  /** Con cá đang theo mồi, để camera dưới nước lấy cả hai vào khung. */
  public followFish: THREE.Vector3 | null = null;

  // ───── Trốn chạy ─────
  public swimming = false;
  public diving = false;
  public breath01 = 1;
  /** Chạy hết hơi: chỉ còn lết tới khi hồi được một phần ba sức. */
  public exhausted = false;
  public hidden: HideSpot | null = null;
  public skiff: Skiff | null = null;
  /** Đang ngồi trên xe máy ở lối thoát, chờ nổ máy; `back` là chỗ đứng trước khi leo lên. */
  public bike: { x: number; y: number; z: number; ry: number; back: THREE.Vector3 } | null = null;
  /** Số ký cá đang vác, càng nặng càng chậm. */
  public carryKg = 0;
  /** Tác dụng của các món nâng cấp đã mua. */
  public fx: PerkFx = NO_PERKS;
  /** Vừa quẳng bao cá: nhẹ người, chạy nhanh hơn trong chốc lát. */
  public boostT = 0;
  /** Chạy nhanh hơn bao nhiêu trong lúc còn boostT. */
  public boostK = 1.1;
  /** 0..1, đang mưa to cỡ nào; dân đi mưa thì chạy nhanh hơn. */
  public rain01 = 0;
  /** Bị níu áo: không cử động được. */
  public frozen = false;
  /** Cảnh giằng co: hướng muốn chạy, bên đặt máy quay, và lực giật còn dư sau mỗi cú đập E. */
  public grip: Grip | null = null;
  /** Thu dây xong thì cất luôn cần. */
  private stowAfter = false;
  /** Cắt dây bỏ con cá đang mắc. */
  public onCutLine?: () => void;
  public velocity = { x: 0, z: 0 };
  /** Đứng yên và giữ Space trong lúc nấp. */
  public hush = false;
  /** Nước lạnh cóng: bơi mất sức nhanh gấp đôi. */
  public coldWater = false;
  public onNoise?: (radiusM: number) => void;
  public onSplashIn?: (big: number) => void;
  public onPaddle?: (pos: THREE.Vector3, power: number) => void;
  private stashedBySwim = false;

  private oarPhase = 0;
  private oarSide = -1; // -1 = mạn phải (-X), +1 = mạn trái (+X)
  private oarSideSmooth = -1;
  private oarActive = 0;
  private oarDir = 1;
  private oarDipped = false;
  private skiffOar = new THREE.Group();

  private velY = 0;
  private rollTimer = 0;
  private readonly rollDuration = 0.78;
  private rollDir = new THREE.Vector3();
  private lastShiftTap = -9;
  private regenDelay = 0;
  private grounded = true;
  private airTime = 0;
  private clock = 0;
  private reelToggle = false;
  private reelSpin = 0;
  private strikeKick = 0;
  private armWeight = 1;
  private torsoBend = 0;
  private torsoTwist = 0;

  private human: Humanoid | null = null;
  private loadToken = 0;
  private catchFish: FishBatch | null = null;
  private catchLen = 0;
  private catchT = 0;

  private rodMesh!: THREE.InstancedMesh;
  private rodHandle = new THREE.Group();
  private reelCrank = new THREE.Group();
  private line!: THREE.Line;
  private arc!: THREE.Line;
  private lureRoot = new THREE.Group();
  private bobber = new THREE.Group();
  private marker!: THREE.Mesh;

  /** Trả về true nếu cú giật đã bị "ăn" (cá đang rỉa nên hoảng bỏ đi). */
  public onStrikeAttempt?: () => boolean;
  /** Bấm E khi không có cú lắc đầu nào cần đỡ. */
  public onLandPressed?: () => boolean;

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private physics: FishingPhysicsEngine,
    private world: WorldSceneBuilder,
    private assets: RealisticAssetManager
  ) {
    this.scene.add(this.root);
    this.root.add(this.rodButtAnchor);
    this.buildGear();
    this.resetPosition();
  }

  public async setCharacter(id: CharacterPresetId): Promise<void> {
    const token = ++this.loadToken;
    const gltf = await this.assets.loadPerson(id);
    if (!gltf || token !== this.loadToken) return;
    this.human?.dispose();
    this.human = new Humanoid(gltf);
    if (id !== this.activeCharacterId) this.assets.dropPerson(this.activeCharacterId);
    this.activeCharacterId = id;
    this.root.add(this.human.root);
    this.human.play('idle', 1, 0);
  }

  public get humanoid() { return this.human; }
  /** Màn hình mở đầu chưa cầm cần, giấu hết đồ câu đi. */
  public showGear(on: boolean) { this.rodMesh.visible = this.rodButtAnchor.visible = this.line.visible = this.lureRoot.visible = on; }

  public resetPosition() {
    this.root.position.copy(this.world.spawnPoint);
    this.root.rotation.y = 0;
    this.yaw = 0;
    this.pitch = 0.2;
    this.aim = null;
    this.velY = 0;
    this.isCrouching = false;
    this.rollTimer = 0;
    this.leaveAll();
    this.stowAfter = false;
    this.stamina = 100;
    this.pivot.copy(this.root.position).add(new THREE.Vector3(0, 1.55, 0));
  }

  private leaveAll() { const ro = this.skiff?.obj.getObjectByName('restOar'); if (ro) ro.visible = true; this.skiffOar.visible = false; this.grip = null; this.swimming = this.diving = this.exhausted = this.frozen = this.hush = false; this.hidden = null; this.skiff = null; this.bike = null; this.breath01 = 1; this.boostT = 0; if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; } this.setBody(true); this.standUp(); }
  /** Bỏ ngay tư thế ngồi hoặc bơi: màn hình chính và lúc tạm dừng không chạy `animate` nên không tự trả về được. */
  private standUp() { const h = this.human; if (!h) return; h.root.rotation.x = 0; h.root.position.y = h.root.position.z = 0; h.play('idle', 1, 0); h.update(0.01); }
  private setBody(on: boolean) { if (this.human) this.human.root.visible = on; }
  private putAway() { if (this.physics.phase !== 'Idle') this.physics.resetToIdle(); if (!this.rodStashed) { this.rodStashed = true; this.stashedBySwim = true; } }

  public enterHide(h: HideSpot) { this.putAway(); this.hidden = h; this.isCrouching = true; this.rollTimer = 0; this.velY = 0; this.velocity = { x: 0, z: 0 }; this.root.position.set(h.x, h.y, h.z); this.setBody(false); }
  public leaveHide() {
    const h = this.hidden; if (!h) return;
    this.hidden = null; this.hush = false; this.setBody(true); this.root.position.set(h.ax, this.world.sampleSurfaceWithRocks(h.ax, h.az), h.az);
    if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; }
  }
  public mountBike(b: { x: number; y: number; z: number; ry: number }) {
    if (this.bike) return;
    this.putAway(); this.isCrouching = false; this.rollTimer = 0; this.velY = 0; this.velocity = { x: 0, z: 0 };
    this.bike = { ...b, back: this.root.position.clone() };
  }
  /** Xuống xe, đứng lại đúng chỗ trước khi leo lên. */
  public leaveBike() {
    const b = this.bike; if (!b) return;
    this.bike = null; this.root.position.copy(b.back); this.standUp();
    if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; }
  }
  private tickBike(dt: number, look: { x: number; y: number }, mouse: MouseState) {
    const b = this.bike!, p = this.root.position, k = 1 - Math.exp(-13 * dt), s = Math.sin(b.ry), c = Math.cos(b.ry), shiver = Math.sin(this.clock * 70) * 0.004;
    p.x += (b.x - s * 0.3 - p.x) * k; p.z += (b.z - c * 0.3 - p.z) * k; p.y += (b.y + 0.44 + shiver - p.y) * k;
    this.velocity = { x: 0, z: 0 }; this.root.rotation.y = this.lerpAngle(this.root.rotation.y, b.ry, k);
    this.animate(dt, 0); this.updateRod(dt, mouse);
    const h = this.human;
    if (h) { // hai tay nắm ghi đông
      const side = new THREE.Vector3(c, 0, -s), bar = new THREE.Vector3(b.x + s * 0.34, b.y + 1.06, b.z + c * 0.34);
      for (const [q, m] of [['L', 1], ['R', -1]] as const) h.gripRod(q, bar.clone().addScaledVector(side, 0.26 * m), side.clone().multiplyScalar(-m), new THREE.Vector3(0, -1, 0).addScaledVector(side, 0.7 * m), 1);
    }
    this.tickCamera(dt, look, false);
  }
  public enterSkiff(b: Skiff) {
    this.skiff = b; this.swimming = this.diving = false; this.isCrouching = false; this.velY = 0;
    if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; }
    this.root.rotation.y = b.ry;
    this.oarActive = 0; this.oarDipped = false;
    const ro = b.obj.getObjectByName('restOar'); if (ro) ro.visible = false;
  }
  /** Bước lên bờ gần nhất; quanh đó không có chỗ đứng thì nhảy xuống nước. */
  public leaveSkiff() {
    const b = this.skiff; if (!b) return;
    const ro = b.obj.getObjectByName('restOar'); if (ro) ro.visible = true;
    this.skiffOar.visible = false;
    this.skiff = null; b.v = 0;
    if (this.physics.phase !== 'Idle') this.physics.resetToIdle();
    for (let d = 1.2; d < 4; d += 0.4) for (let a = 0; a < 12; a++) { const x = b.x + Math.sin(a * 0.524) * d, z = b.z + Math.cos(a * 0.524) * d, y = this.world.sampleSurfaceWithRocks(x, z); if (y > -0.7 && y < 1.6 && !this.world.blocked(x, z, y)) { this.root.position.set(x, y, z); return; } }
    this.root.position.set(b.x + Math.cos(b.ry) * 1.3, -1, b.z - Math.sin(b.ry) * 1.3); this.onSplashIn?.(0.8);
  }

  /** Người gác vừa níu được áo từ phía `from`. */
  public startGrip(from: THREE.Vector3, held: boolean) {
    const p = this.root.position;
    if (this.swimming) { this.swimming = this.diving = false; p.x = from.x + (p.x - from.x) * 0.4; p.z = from.z + (p.z - from.z) * 0.4; if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; } }
    const d = Math.hypot(p.x - from.x, p.z - from.z), yaw = d > 0.05 ? Math.atan2(p.x - from.x, p.z - from.z) : this.root.rotation.y;
    // Đặt máy bên nào thoáng hơn để thấy rõ cả hai người.
    const eye = p.clone().setY(p.y + 1.2), room = (s: number) => this.world.cameraClearance(eye, new THREE.Vector3(-Math.sin(yaw + s * GRIP_CAM), 0.12, -Math.cos(yaw + s * GRIP_CAM)).normalize(), 3);
    this.grip = { phase: held ? 'held' : 'mash', t: 0, yank: 0, yaw, side: room(1) >= room(-1) ? 1 : -1 };
    this.isCrouching = false; this.isClimbing = false; this.rollTimer = 0; this.aim = null; this.frozen = true;
  }
  /** Một cú giật mạnh khi đập E. */
  public yank() { if (this.grip) { this.grip.yank = 1; this.shake(0.22); } }
  /** Vùng ra được: lao tới nửa giây rồi trả quyền điều khiển. */
  public endGrip() { if (this.grip) Object.assign(this.grip, { phase: 'free', t: 0, yank: 1 }); else this.frozen = false; }

  private tickGrip(dt: number, look: { x: number; y: number }, mouse: MouseState) {
    const g = this.grip!, p = this.root.position, free = g.phase === 'free', x0 = p.x, z0 = p.z;
    g.t += dt; g.yank = Math.max(0, g.yank - dt * 4.5);
    this.root.rotation.y = this.lerpAngle(this.root.rotation.y, g.yaw, 1 - Math.exp(-12 * dt));
    this.move(dt, new THREE.Vector3(Math.sin(g.yaw), 0, Math.cos(g.yaw)).multiplyScalar(free ? 2 + 7 * Math.min(1, g.t / GRIP_FREE) : 0), NO_KEYS);
    this.velocity = { x: (p.x - x0) / dt, z: (p.z - z0) / dt };
    this.poseGrip(dt); this.updateRod(dt, mouse); this.tickCamera(dt, look, false);
    if (free && g.t >= GRIP_FREE) { this.grip = null; this.frozen = false; }
  }
  /** Chân cào đất, người chúi về trước, vai giật qua giật lại, tay trái với ra sau gỡ tay người gác. */
  private poseGrip(dt: number) {
    const h = this.human, g = this.grip!; if (!h) return;
    const held = g.phase === 'held', free = g.phase === 'free', r = h.root, e = g.yank * g.yank, wob = Math.sin(g.t * 11);
    r.rotation.x = damp(r.rotation.x, held ? 0.1 : free ? 0.16 : 0.06 + e * 0.1, 14, dt);
    r.position.y = damp(r.position.y, 0, 10, dt); r.position.z = damp(r.position.z, held ? 0 : free ? 0 : e * 0.14, 16, dt);
    if (held) h.play('kneel', 1, 0.35); else h.play('sprint', free ? 1.15 : 0.6 + e * 0.9, 0.12);
    h.update(dt); this.root.updateMatrixWorld(true);
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
    h.bendTorso(side, held ? 0.35 + Math.sin(g.t * 4) * 0.03 : free ? 0.15 : 0.12 + e * 0.2);
    h.bendTorso(UP, held ? wob * 0.05 : free ? Math.sin(Math.min(1, g.t / 0.3) * Math.PI) * -0.8 : wob * (0.2 + e * 0.45));
    if (!held && !free) {
      h.turnHead(UP, g.side * -0.5);
      const at = h.bone('L_UpperArm').getWorldPosition(new THREE.Vector3()).addScaledVector(side, -0.1 + wob * 0.03).add(new THREE.Vector3(0, 0.06, 0));
      const back = new THREE.Vector3(0, 0, -1).applyQuaternion(this.root.quaternion).addScaledVector(side, -0.8).normalize();
      h.reach('L', at, UP.clone().multiplyScalar(-1).cross(back), back, new THREE.Vector3(0, 0.2, 0).addScaledVector(side, 1), 0.7);
    }
  }

  /** Bỏ câu để chạy: mồi về thật nhanh, đang mắc cá thì cắt dây. */
  private dropFishing(stow: boolean) {
    const p = this.physics;
    if (p.phase === 'FishHooked') { if (stow) { this.onCutLine?.(); p.resetToIdle(); this.rodStashed = true; } return; }
    if (p.phase === 'Winding') { if (stow) this.stowAfter = true; return; }
    if (p.quickWind()) this.stowAfter = stow; else if (stow) { p.resetToIdle(); this.rodStashed = true; }
  }
  private tickWinding() { if (this.stowAfter && this.physics.phase === 'Idle') { this.stowAfter = false; this.rodStashed = true; } }

  /** Mất tiêu điểm cửa sổ hoặc mở menu: nhả mọi thứ đang giữ. */
  public releaseInput() {
    if (this.physics.phase === 'ChargingCast') this.physics.cancelChargeCast();
    this.physics.setRetrieveInput(false, false, false);
    this.physics.fightLean = 0;
    this.reelToggle = false;
  }

  public shake(amount: number) { this.shakeAmt = Math.min(1, this.shakeAmt + amount); }

  public showCatch(fish: FishBatch, lengthM: number) {
    this.hideCatch();
    this.catchFish = fish;
    this.catchLen = lengthM;
    this.catchT = 0;
    this.root.add(fish.mesh);
    this.isCrouching = false;
  }
  public hideCatch() {
    if (!this.catchFish) return;
    this.root.remove(this.catchFish.mesh);
    this.catchFish.dispose();
    this.catchFish = null;
  }
  public get showingCatch() { return this.catchFish !== null; }

  private buildGear() {
    const cork = new THREE.MeshStandardMaterial({ color: 0xb68d5c, roughness: 0.86, metalness: 0.02 });
    const carbon = new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.24, metalness: 0.55, envMapIntensity: 1.4 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xc8b07a, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.5 });
    const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, z: number) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 14), mat);
      m.rotation.x = Math.PI / 2;
      m.position.z = z;
      m.castShadow = true;
      return m;
    };
    this.rodHandle.add(cyl(0.014, 0.013, 0.2, cork, -0.16), cyl(0.011, 0.011, 0.12, carbon, 0), cyl(0.0125, 0.009, 0.16, cork, 0.15), cyl(0.017, 0.017, 0.02, metal, -0.27), cyl(0.0145, 0.0145, 0.014, metal, -0.055), cyl(0.0132, 0.0132, 0.014, metal, 0.065));
    // Máy câu đứng: chân bắt dưới cán, tay quay xoay quanh trục riêng.
    this.reelCrank.position.set(0, -0.095, 0.011);
    this.rodHandle.add(this.reelCrank);
    void this.assets.loadReel().then(parts => parts?.forEach(p => {
      const m = new THREE.Mesh(p.geo, p.mat);
      m.castShadow = true;
      if (/crank/.test(p.name)) this.reelCrank.add(m);
      else { m.position.set(0, -0.012, 0.02); this.rodHandle.add(m); }
    }));
    this.rodButtAnchor.add(this.rodHandle);

    const seg = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
    seg.rotateX(Math.PI / 2);
    this.rodMesh = new THREE.InstancedMesh(seg, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.25 }), ROD_SEGS);
    const c = new THREE.Color();
    for (let i = 0; i < ROD_SEGS; i++) this.rodMesh.setColorAt(i, c.setHex(i > 35 ? 0xe8662a : i % 9 === 8 ? 0x8a6a34 : 0x20262e));
    this.rodMesh.castShadow = true;
    this.rodMesh.frustumCulled = false;
    this.scene.add(this.rodMesh);

    const mkLine = (n: number, color: number, opacity: number) => {
      const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
      l.frustumCulled = false;
      this.scene.add(l);
      return l;
    };
    this.line = mkLine(LINE_PTS, 0xeaf6fa, 0.75);
    this.line.renderOrder = 12;
    this.arc = mkLine(36, 0xffe9a8, 0.8);
    this.arc.visible = false;

    const real = this.assets.cloneProp('fishing_lure', 0.05, false);
    if (real) this.lureRoot.add(real.obj);
    else this.lureRoot.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fbf4a, roughness: 0.3 })));
    this.scene.add(this.lureRoot);

    const red = new THREE.MeshStandardMaterial({ color: 0xe03a28, emissive: 0x4a0d06, roughness: 0.35 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf2f2ec, roughness: 0.4 });
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), red);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xffd23c, emissive: 0x6b5205 }));
    stick.position.y = 0.14;
    this.bobber.add(top, bot, stick);
    this.bobber.visible = false;
    this.scene.add(this.bobber);

    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.8 }));
    this.marker.visible = false;
    this.scene.add(this.marker);

    // Mái dầm gỗ chèo xuồng ba lá (trục +Y từ bản mái tới tay cầm chữ T)
    const wood = new THREE.MeshStandardMaterial({ color: 0x9b7248, roughness: 0.68, metalness: 0.03 });
    const wetWood = new THREE.MeshStandardMaterial({ color: 0x6e4e2e, roughness: 0.42, metalness: 0.04 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x463426, roughness: 0.82 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 1.16, 10), wood);
    shaft.position.y = 0.08; shaft.castShadow = true;
    const tGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 8), gripMat);
    tGrip.rotation.z = Math.PI / 2; tGrip.position.y = 0.67; tGrip.castShadow = true;
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.16, 10), gripMat);
    wrap.position.y = 0.06;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.045, 0.15, 8), wood);
    neck.position.y = -0.46; neck.castShadow = true;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.018), wetWood);
    blade.position.y = -0.73; blade.castShadow = true;
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.34, 0.028), wood);
    spine.position.y = -0.66;
    this.skiffOar.add(shaft, tGrip, wrap, neck, blade, spine);
    this.skiffOar.visible = false;
    this.scene.add(this.skiffOar);
  }

  public markCastSpot() {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.marker.visible = false;
    if (dir.y > -0.02) return;
    const t = -this.camera.position.y / dir.y;
    if (t < 1 || t > 95) return;
    const hit = this.camera.position.clone().addScaledVector(dir, t);
    if (this.world.sampleTerrainHeight(hit.x, hit.z) > -0.2) return;
    this.marker.position.set(hit.x, 0.07, hit.z);
    this.marker.visible = true;
  }

  private castElevDeg() { return Math.max(12, Math.min(44, 27 - ((this.pitch * 180) / Math.PI) * 0.45)); }

  public tick(dt: number, keys: Set<string>, pressed: Set<string>, look: { x: number; y: number }, mouse: MouseState, hookedKg: number, sunElevDeg: number) {
    this.clock += dt;
    if (this.catchFish) {
      this.tickShowcase(dt);
      return;
    }
    if (this.frozen && this.grip) { this.tickGrip(dt, look, mouse); return; }
    if (this.frozen) { this.velocity = { x: 0, z: 0 }; this.animate(dt, 0); this.updateRod(dt, mouse); this.tickCamera(dt, look, false); return; }
    if (this.hidden) { this.tickHidden(dt, keys, look); this.updateRod(dt, mouse); return; }
    if (this.bike) { this.tickBike(dt, look, mouse); return; }
    if (this.skiff) { this.tickSkiff(dt, keys, pressed, look, mouse, sunElevDeg); return; }
    this.boostT = Math.max(0, this.boostT - dt); if (this.boostT <= 0) this.boostK = 1.1;
    const phase0 = this.physics.phase;
    const fighting = phase0 === 'FishHooked';
    const moveF = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const moveR = fighting ? 0 : strafe;
    this.physics.fightLean = fighting ? strafe : 0;
    const sprintHeld = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const shiftTap = pressed.has('ShiftLeft') || pressed.has('ShiftRight');
    let crouchPressed = pressed.has('KeyC') || pressed.has('ControlLeft');

    if (pressed.has('KeyX') && !this.swimming) {
      this.stashedBySwim = false;
      if (this.rodStashed) this.rodStashed = false; else this.dropFishing(true);
    }
    // Bỏ chạy lúc dây còn ngoài nước thì tự thu nhanh, cần vẫn cầm trên tay.
    if (sprintHeld && (moveF || moveR) && !fighting && !this.swimming) this.dropFishing(false);
    this.tickWinding();

    if (!this.rodStashed) {
      if (this.physics.phase === 'ChargingCast' && (crouchPressed || mouse.rmbDown)) {
        // Phím này chỉ để hủy ném, không đồng thời cúi người.
        this.physics.cancelChargeCast();
        crouchPressed = false;
      } else this.handleFishing(mouse, pressed);
    }

    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const move = fwd.clone().multiplyScalar(moveF).addScaledVector(right, moveR);
    if (move.lengthSq() > 1) move.normalize();
    const moving = move.lengthSq() > 0.04;

    if (this.swimming) { if (crouchPressed) this.diving = !this.diving && this.breath01 > 0.15; }
    else if (crouchPressed) this.isCrouching = !this.isCrouching;

    // Giữ Shift để chạy, bấm đúp Shift để lộn.
    if (shiftTap) {
      if (this.clock - this.lastShiftTap < 0.28 && this.rollTimer <= 0 && this.grounded && !this.swimming && this.stamina >= 12 && !fighting) {
        this.stamina -= 12;
        this.regenDelay = 0.7;
        this.rollTimer = this.rollDuration;
        this.rollDir.copy(moving ? move : fwd).normalize();
        this.lastShiftTap = -9;
      } else this.lastShiftTap = this.clock;
    }
    if (pressed.has('Space') && this.grounded && !this.swimming && this.rollTimer <= 0) {
      this.velY = 5.6;
      this.grounded = false;
      this.isCrouching = false;
    }

    let speed = 0;
    const vel = new THREE.Vector3();
    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
      const u = 1 - this.rollTimer / this.rollDuration;
      speed = 6.4 * (1 - u * u * 0.6);
      vel.copy(this.rollDir).multiplyScalar(speed);
    } else {
      if (this.stamina <= 1) this.exhausted = true; else if (this.stamina > 33) this.exhausted = false;
      const sprint = sprintHeld && moving && !this.isCrouching && !fighting, load = 1 - Math.min(0.26, this.carryKg / 170) * this.fx.load;
      const max = this.swimming ? (sprint && !this.exhausted ? 2.1 : 1.6) * (this.fx.trait.swim ?? 1) : this.isCrouching ? 1.7 : sprint ? (this.exhausted ? 4.3 : 6.4) * this.fx.run * load * (this.boostT > 0 ? this.boostK : 1) * (this.fx.trait.rain ? 1 + 0.08 * this.rain01 : 1) : 3.1;
      speed = move.length() * max * (fighting ? 0.45 : this.physics.phase === 'ChargingCast' ? 0.4 : 1) * (this.root.position.y < -0.05 && !this.swimming ? 0.6 : 1);
      if (moving) vel.copy(move).normalize().multiplyScalar(speed);
    }
    const x0 = this.root.position.x, z0 = this.root.position.z;
    if (this.swimming) this.swim(dt, vel, keys); else this.move(dt, vel, keys);
    this.velocity = { x: (this.root.position.x - x0) / dt, z: (this.root.position.z - z0) / dt };

    // Hướng mặt
    let face: number | null = null;
    if (this.rollTimer > 0) face = Math.atan2(this.rollDir.x, this.rollDir.z);
    else if (fighting || this.physics.phase === 'BiteWindow') { const d = this.physics.lurePos.clone().sub(this.root.position); face = Math.atan2(d.x, d.z); }
    else if (this.physics.phase === 'ChargingCast' || (this.physics.phase === 'LureInFlight')) face = this.yaw;
    else if (moving) face = Math.atan2(move.x, move.z);
    else if (this.physics.phase === 'LureInWater') { const d = this.physics.lurePos.clone().sub(this.root.position); face = Math.atan2(d.x, d.z); }
    if (face !== null) this.root.rotation.y = this.lerpAngle(this.root.rotation.y, face, 1 - Math.exp(-(this.rollTimer > 0 ? 25 : 9) * dt));

    this.updateStealthStats(dt, speed, sprintHeld && moving, hookedKg, sunElevDeg);
    this.animate(dt, speed);
    this.updateRod(dt, mouse);
    this.tickCamera(dt, look, keys.has('AltLeft') || keys.has('AltRight'));
  }

  /** Trong chỗ nấp: không thấy người, chỉ xoay máy nhìn quanh. Giữ Space để nín thở. */
  private tickHidden(dt: number, keys: Set<string>, look: { x: number; y: number }) {
    this.velocity = { x: 0, z: 0 }; this.hush = keys.has('Space') && Math.abs(look.x) + Math.abs(look.y) < 60;
    this.stamina = Math.min(100, this.stamina + 16 * (this.fx.trait.regen ?? 1) * dt); if (this.stamina > 33) this.exhausted = false;
    this.noiseRadiusM = damp(this.noiseRadiusM, 0.4, 7, dt); this.shadow01 = damp(this.shadow01, 0.1, 6, dt); this.surfaceLabel = 'Đang nấp';
    this.tickCamera(dt, look, false);
  }

  private tickSkiff(dt: number, keys: Set<string>, pressed: Set<string>, look: { x: number; y: number }, mouse: MouseState, sunElevDeg: number) {
    const b = this.skiff!, idle = this.physics.phase === 'Idle';
    if (pressed.has('KeyX')) { this.stashedBySwim = false; if (this.rodStashed) this.rodStashed = false; else this.dropFishing(true); }
    if (!idle && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && (keys.has('KeyW') || keys.has('KeyS'))) this.dropFishing(false);
    this.tickWinding();
    if (!this.rodStashed) { if (this.physics.phase === 'ChargingCast' && mouse.rmbDown) this.physics.cancelChargeCast(); else this.handleFishing(mouse, pressed); }
    const f = idle ? (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 0.5 : 0) : 0, turn = idle ? (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0) : 0;
    this.physics.fightLean = this.physics.phase === 'FishHooked' ? (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) : 0;
    const fast = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && f > 0 && this.stamina > 2;
    const oar = this.fx.trait.skiff ?? 1; b.v += (f * (fast ? 5.5 : 4) * oar - b.v) * (1 - Math.exp(-(f ? 0.9 : 0.6) * dt)); b.ry += turn * dt * (0.55 + Math.min(1, Math.abs(b.v) * 0.3) * 0.5);
    const nx = b.x + Math.sin(b.ry) * b.v * dt, nz = b.z + Math.cos(b.ry) * b.v * dt, q = this.world.walkBounds;
    if (nx > q.minX && nx < q.maxX && nz > q.minZ && nz < q.maxZ && this.world.sampleTerrainHeight(nx + Math.sin(b.ry) * 1.4, nz + Math.cos(b.ry) * 1.4) < -0.4 && !(this.hullHits(nx, nz, b) && !this.hullHits(b.x, b.z, b))) { this.velocity = { x: (nx - b.x) / dt, z: (nz - b.z) / dt }; b.x = nx; b.z = nz; } else { b.v *= 0.4; this.velocity = { x: 0, z: 0 }; }
    this.stamina = THREE.MathUtils.clamp(this.stamina + (fast ? (oar > 1 ? 0 : -7) : 13) * dt, 0, 100); if (this.stamina > 33) this.exhausted = false;

    // Nhịp chèo mái dầm đồng bộ với W/S/A/D và tốc độ xuồng
    const rowing = idle && (Math.abs(f) > 0.05 || Math.abs(turn) > 0.05);
    if (turn > 0.05) this.oarSide = -1; // quẹo trái -> khua mái bên phải
    else if (turn < -0.05) this.oarSide = 1; // quẹo phải -> khua mái bên trái
    if (f < -0.05) this.oarDir = -1; else if (f > 0.05 || Math.abs(turn) > 0.05) this.oarDir = 1;
    this.oarSideSmooth = damp(this.oarSideSmooth, this.oarSide, 7, dt);
    this.oarActive = damp(this.oarActive, rowing ? 1 : 0, rowing ? 8 : 5, dt);
    if (this.oarActive > 0.05) {
      const strokeRate = fast ? 5.9 : Math.abs(f) > 0.05 ? 4.3 : 3.5;
      this.oarPhase = (this.oarPhase + dt * strokeRate * this.oarDir) % (Math.PI * 2);
      if (this.oarPhase < 0) this.oarPhase += Math.PI * 2;
    }

    const strokeSin = Math.sin(this.oarPhase);
    const strokeRoll = this.oarActive * strokeSin * this.oarSideSmooth * 0.028;
    const wave = this.world.waveHeight(b.x, b.z);
    b.obj.position.set(b.x, wave + 0.04, b.z); b.obj.rotation.set(-b.v * 0.008, b.ry, turn * 0.035 + strokeRoll);
    // Ngồi ngay trên tấm ván giữa xuồng (z = +0.06) thay vì đứng lướt trên đáy
    this.root.position.set(b.x + Math.sin(b.ry) * 0.06, wave + 0.04, b.z + Math.cos(b.ry) * 0.06);
    const p = this.physics.phase, toLure = p === 'LureInWater' || p === 'BiteWindow' || p === 'FishHooked', d = this.physics.lurePos.clone().sub(this.root.position);
    this.root.rotation.y = this.lerpAngle(this.root.rotation.y, toLure ? Math.atan2(d.x, d.z) : p === 'Idle' ? b.ry : this.yaw, 1 - Math.exp(-7 * dt));
    if (pressed.has('KeyC') && idle) this.isCrouching = !this.isCrouching;
    this.updateStealthStats(dt, 0, false, 0, sunElevDeg); this.noiseRadiusM = 1.2 + Math.abs(b.v) * 1.3; this.surfaceLabel = 'Trên xuồng';
    this.grounded = true; this.animate(dt, 0); this.updateRod(dt, mouse, fast); this.tickCamera(dt, look, keys.has('AltLeft') || keys.has('AltRight'));
  }

  /** Mũi, giữa và đuôi xuồng có đụng cọc, thuyền khác, bè cá không. */
  private hullHits(x: number, z: number, b: Skiff) { const s = Math.sin(b.ry), c = Math.cos(b.ry); return [1.5, 0, -1.3].some(d => this.world.bumps(x + s * d, z + c * d, -0.45, b)); }
  private startSwim() { this.swimming = true; this.isCrouching = false; this.rollTimer = 0; this.putAway(); this.onSplashIn?.(this.velY < -3 ? 1.4 : 0.6); this.onNoise?.(this.velY < -3 ? 18 : 6); this.velY = 0; this.grounded = true; }
  /** Đang chạm vỏ va chạm ở vị trí hiện tại thì cho phép trượt ra ngoài miễn không đâm sâu vào lõi vật. */
  private canSlipOut(nx: number, nz: number, testY: number, curY: number): boolean {
    const pos = this.root.position;
    if (!this.world.bumps(nx, nz, testY)) return true;
    if (this.world.trapped(pos.x, pos.z, curY) || this.world.hitsCore(pos.x, pos.z, curY)) return true;
    return this.world.bumps(pos.x, pos.z, curY) && !this.world.hitsCore(nx, nz, testY);
  }
  private swim(dt: number, vel: THREE.Vector3, keys: Set<string>) {
    const pos = this.root.position, b = this.world.walkBounds;
    const go = (x: number, z: number) => {
      const s = this.world.sampleSurfaceWithRocks(x, z);
      const testY = s > -0.1 ? s : pos.y + 0.25;
      if (!this.canSlipOut(x, z, testY, pos.y + 0.25)) return false;
      if (s > -0.1) { if (s - pos.y > (this.diving ? 0 : 3.2) || (s > 0.35 && !keys.has('Space'))) return false; this.swimming = this.diving = false; pos.set(x, s, z); if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; } return true; }
      pos.x = x; pos.z = z; return true;
    };
    const nx = THREE.MathUtils.clamp(pos.x + vel.x * dt, b.minX, b.maxX), nz = THREE.MathUtils.clamp(pos.z + vel.z * dt, b.minZ, b.maxZ);
    if (!go(nx, nz) && !go(nx, pos.z)) go(pos.x, nz);
    if (!this.swimming) return;
    // Dùng đúng đáy địa hình để quyết định đứng lên, tránh sàn cầu gỗ phía trên mặt nước kéo kẹt người bơi bên dưới.
    const bed = this.world.sampleTerrainHeight(pos.x, pos.z);
    if (bed > -0.95) { this.swimming = this.diving = false; pos.y = bed; if (this.stashedBySwim) { this.stashedBySwim = false; this.rodStashed = false; } return; }
    if (this.diving) { this.breath01 -= dt / (BREATH_SEC * this.fx.breath); if (this.breath01 <= 0) { this.breath01 = 0; this.diving = false; this.onNoise?.(8); this.onSplashIn?.(0.4); } }
    else this.breath01 = Math.min(1, this.breath01 + dt / 5);
    pos.y = damp(pos.y, this.diving ? Math.max(bed + 0.1, -2.9) : Math.max(bed, -1.45 + this.world.waveHeight(pos.x, pos.z)), 5, dt);
  }

  private handleFishing(mouse: MouseState, pressed: Set<string>) {
    const p = this.physics;
    if (pressed.has('KeyE') && !p.triggerCounterSurge() && p.phase === 'FishHooked' && this.onLandPressed?.()) return;
    if (p.phase === 'Idle') {
      this.reelToggle = false;
      if (mouse.lmbDown && this.rollTimer <= 0) p.beginChargeCast();
      return;
    }
    if (p.phase === 'ChargingCast') {
      if (mouse.lmbUp || !mouse.lmbHeld) this.aim ??= { yaw: this.yaw, pitch: this.pitch };
      if (mouse.lmbUp || !mouse.lmbHeld) p.releaseCast(p.lastElastica.tipWorldPos, new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), this.castElevDeg());
      return;
    }
    if (p.phase === 'LureInFlight' || p.phase === 'Winding') return;
    if (!this.holdToReel && mouse.lmbDown) this.reelToggle = !this.reelToggle;
    const reel = this.holdToReel ? mouse.lmbHeld : this.reelToggle;
    if (p.phase === 'LureInWater') {
      let twitch = false;
      if (mouse.rmbDown) { this.strikeKick = 1; twitch = !this.onStrikeAttempt?.(); }
      p.setRetrieveInput(reel, twitch, false);
    } else if (p.phase === 'BiteWindow') {
      p.setRetrieveInput(reel, false, false);
      if (mouse.rmbDown) { this.strikeKick = 1; p.attemptHookset(true); }
      else if (reel && p.active.lure.hookType === 'CircleHook') p.attemptHookset(false);
    } else if (p.phase === 'FishHooked') p.setRetrieveInput(reel, false, mouse.rmbHeld);
  }

  /** Vật mảnh như hàng rào: thân người chạm trước khi chân tới, nên phải đu lên ngang đỉnh rồi mới bước qua. */
  private vault(dt: number, vel: THREE.Vector3, keys: Set<string>): boolean {
    if (!keys.has('Space')) return false; const pos = this.root.position, L = Math.hypot(vel.x, vel.z); if (L < 0.5) return false;
    let top = -Infinity; for (const d of [0.25, 0.4, 0.55]) { const x = pos.x + (vel.x / L) * d, z = pos.z + (vel.z / L) * d, t = this.world.footing(x, z, pos.y); if (t < pos.y + 2.01) top = Math.max(top, t); else return false; }
    if (top <= pos.y + 0.02 || this.world.bumps(pos.x + (vel.x / L) * 0.4, pos.z + (vel.z / L) * 0.4, top)) return false;
    this.isClimbing = true; this.velY = 0; pos.y = Math.min(top, pos.y + (this.fx.trait.vault ? 10 : 5) * dt); return true;
  }

  private move(dt: number, vel: THREE.Vector3, keys: Set<string>) {
    const pos = this.root.position;
    this.isClimbing = false;
    const tryStep = (nx: number, nz: number) => {
      // Đi/lội bình thường chỉ xét bậc cao tối đa STEP (0.55m), tránh mạn thuyền hoặc sàn cầu gỗ phía trên đầu chặn bước chân.
      const surf = this.world.footing(nx, nz, pos.y, STEP);
      if (surf < -1.0) { if (this.world.layout.small) return false; pos.x = nx; pos.z = nz; if (pos.y < 0.4 || !this.grounded) { if (pos.y < 0.1) this.startSwim(); } return true; } // quá thắt lưng thì bơi
      const up = surf - pos.y;
      if (up <= 0.55 && this.canSlipOut(nx, nz, Math.max(pos.y, surf), pos.y)) { pos.x = nx; pos.z = nz; return true; }
      if (keys.has('Space') || !this.grounded) {
        const climb = this.world.footing(nx, nz, pos.y, 2.0), cup = climb - pos.y;
        if (cup > 0.55 && cup <= 2.0 && this.canSlipOut(nx, nz, climb, pos.y)) {
          this.isClimbing = true;
          pos.x = nx; pos.z = nz;
          pos.y = Math.min(climb, pos.y + (this.fx.trait.vault ? 10 : 5) * dt);
          this.velY = 0;
          return true;
        }
      }
      return false;
    };
    const b = this.world.walkBounds;
    const nx = THREE.MathUtils.clamp(pos.x + vel.x * dt, b.minX, b.maxX), nz = THREE.MathUtils.clamp(pos.z + vel.z * dt, b.minZ, b.maxZ);
    if (vel.lengthSq() > 0 && !tryStep(nx, nz) && !this.vault(dt, vel, keys) && !tryStep(nx, pos.z)) tryStep(pos.x, nz);
    const foot = this.world.footing(pos.x, pos.z, pos.y, STEP), ground = foot < Infinity ? foot : pos.y; // vật cao quá tầm lưới: đứng yên trên đó
    if (ground < -1.0 && pos.y < -0.6 && !this.world.layout.small) { this.startSwim(); return; }
    if (!this.isClimbing) {
      this.velY -= 17 * dt;
      pos.y += this.velY * dt;
      if (pos.y <= ground || (this.grounded && pos.y - ground < 0.35 && this.velY <= 0)) {
        pos.y = this.grounded ? damp(pos.y, ground, 22, dt) : ground;
        if (pos.y < ground) pos.y = ground;
        if (!this.grounded && this.velY < -4) this.onNoise?.(this.surfaceLabel === 'Sàn gỗ / đá' ? 10 : 6);
        this.velY = 0;
        this.grounded = true;
        this.airTime = 0;
      } else { this.airTime += dt; if (this.airTime > 0.12) this.grounded = false; }
    }
  }

  private updateStealthStats(dt: number, speed: number, sprint: boolean, hookedKg: number, sunElevDeg: number) {
    const y = this.root.position.y;
    const wading = y < 0.02;
    this.surfaceLabel = this.swimming ? (this.diving ? 'Lặn' : 'Bơi') : wading ? 'Lội nước' : this.world.surfaceNameAt(this.root.position.x, this.root.position.z);
    let drain = 0;
    if (this.swimming) drain += (sprint ? 9 : speed > 0.2 ? 3.2 : 1.2) * (this.coldWater && !this.fx.trait.warm ? 2 : 1);
    if (sprint && !this.isCrouching && !this.exhausted && speed > 4) drain += 9.5 * (this.boostT > 0 ? 0.6 : 1);
    if (this.isClimbing && !this.fx.trait.vault) drain += 18;
    if (hookedKg > 20 && this.physics.lineTensionKg > 4) drain += Math.min(14, this.physics.lineTensionKg * 0.5);
    if (drain > 0) { this.stamina = Math.max(0, this.stamina - drain * this.fx.drain * dt); this.regenDelay = 0.75; }
    else if (this.regenDelay > 0) this.regenDelay -= dt;
    else this.stamina = Math.min(100, this.stamina + (this.isCrouching ? 20 : this.exhausted && speed > 3.4 ? 6 : 15) * (this.fx.trait.regen ?? 1) * dt);
    const stance = this.isCrouching ? 0.35 : sprint ? 1.5 : 1;
    this.noiseRadiusM = damp(this.noiseRadiusM, THREE.MathUtils.clamp((0.8 + speed * 2) * (wading ? 1.9 : 1.2) * stance * this.fx.noise, 0.6, 24), 7, dt);
    if (this.swimming) this.noiseRadiusM = this.diving ? 0.4 : 2 + speed * 3;
    // 1 = phơi giữa nắng, ~0.15 = đêm tối
    const light = 0.18 + 0.82 * THREE.MathUtils.smoothstep(sunElevDeg, -6, 25);
    const cover = this.world.coverAt(this.root.position.x, this.root.position.z);
    this.shadow01 = damp(this.shadow01, light * (this.isCrouching ? 0.45 : 1) * (1 - cover * 0.55), 6, dt);
  }

  private animate(dt: number, speed: number) {
    const h = this.human;
    if (!h) return;
    const flat = this.swimming && speed > 0.3 ? 1 : 0; // bơi thì duỗi người nằm sấp trên mặt nước
    const seated = this.skiff || this.bike ? 1 : 0;
    h.root.rotation.x = damp(h.root.rotation.x, flat * 1.32, 6, dt);
    h.root.position.y = damp(h.root.position.y, seated ? -0.46 : flat * 1.12, seated ? 12 : 6, dt);
    h.root.position.z = damp(h.root.position.z, seated ? -0.04 : -flat * 0.9, seated ? 12 : 6, dt);
    if (this.swimming) h.play(flat ? 'jog' : 'walk', flat ? 0.75 : 0.5, 0.3);
    else if (seated) h.play('idle', 0.85, 0.2);
    else if (this.rollTimer > 0) h.play('roll', h.duration('roll') / this.rollDuration, 0.08, true);
    else if (!this.grounded || this.isClimbing) h.play('jump_loop', 1, 0.15);
    else if (this.isCrouching) speed > 0.2 ? h.play('crouch_walk', speed / 1.5, 0.2) : h.play('crouch_idle', 1, 0.25);
    else if (speed > 4.6) h.play('sprint', speed / 6.2, 0.18);
    else if (speed > 1.9) h.play('jog', speed / 3.4, 0.18);
    else if (speed > 0.15) h.play('walk', speed / 1.45, 0.2);
    else h.play('idle', 1, 0.25);
    h.update(dt);
    if (seated) {
      const xAxis = new THREE.Vector3(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y));
      h.poseSeated(xAxis, UP, 1);
    }
  }

  /** Đặt cần hoặc mái chèo, uốn thân và cho hai tay nắm đúng chỗ; sau đó mới chạy vật lý. */
  private updateRod(dt: number, mouse: MouseState, fastRow = false) {
    const p = this.physics, phase = p.phase, a = this.rodButtAnchor;
    const onSkiff = !!this.skiff, rowingMode = onSkiff && phase === 'Idle';
    const low = onSkiff ? 0.42 : this.isCrouching ? 0.38 : 0;
    this.strikeKick = Math.max(0, this.strikeKick - dt * 3.2);
    const kick = Math.sin(Math.min(1, this.strikeKick) * Math.PI);

    // [x (âm = bên phải), y, z, ngửa cần, xoay ngang]
    let t: [number, number, number, number, number] = [-0.17, 1.02, 0.24, -0.62, 0.05];
    let bend = 0, twist = 0;
    if (rowingMode) {
      const c = Math.cos(this.oarPhase), act = this.oarActive;
      bend = 0.08 + act * 0.22 * c;
      twist = act * (-this.oarSideSmooth * 0.18 * c);
    } else if (phase === 'ChargingCast') {
      const u = p.castCharge01;
      t = [-0.24, 1.24 + u * 0.12, 0.2 - u * 0.14, -1.05 - u * 1.25, 0];
      bend = -0.12 * u; twist = -0.3 * u;
    } else if (phase === 'LureInFlight') { t = [-0.12, 1.2, 0.4, -0.42, 0]; bend = 0.14; twist = 0.12; }
    else if (phase === 'LureInWater' || phase === 'BiteWindow') t = [-0.1, 1.0, 0.25, -0.55 - kick * 0.75, 0];
    else if (phase === 'FishHooked') {
      const pump = mouse.rmbHeld ? 0.28 : 0, load = Math.min(1, p.lastElastica.tipDeflectionDeg / 80);
      t = [-0.04, 0.96, 0.2, -0.82 - pump - kick * 0.4 + Math.sin(this.clock * 21) * 0.012 * load + (p.fight && p.fight.tellT > 0 ? Math.sin(this.clock * 52) * 0.035 : 0), -p.fightLean * 0.75];
      bend = -0.1 - load * 0.16 - pump * 0.3; twist = -p.fightLean * 0.35;
    } else if (this.human && !this.grounded) t[3] = -0.9;
    const rate = phase === 'LureInFlight' ? 26 : 11;
    a.position.set(damp(a.position.x, t[0], rate, dt), damp(a.position.y, t[1] - low, rate, dt), damp(a.position.z, t[2] + (this.isCrouching ? 0.1 : 0), rate, dt));
    a.rotation.order = 'YXZ';
    a.rotation.x = damp(a.rotation.x, t[3], rate, dt);
    a.rotation.y = damp(a.rotation.y, t[4], rate, dt);
    this.torsoBend = damp(this.torsoBend, bend, 9, dt);
    this.torsoTwist = damp(this.torsoTwist, twist, 9, dt);

    const winding = phase === 'Winding', reeling = !this.rodStashed && !rowingMode && (winding || (phase === 'LureInWater' || phase === 'BiteWindow' || phase === 'FishHooked') && (this.holdToReel ? mouse.lmbHeld : this.reelToggle));
    if (reeling) this.reelSpin += dt * (winding ? 30 : phase === 'FishHooked' ? 9 : 12);
    this.reelCrank.rotation.x = this.reelSpin;

    // Khi lộn hoặc leo thì cầm cần sát người bằng một tay.
    const busy = this.rollTimer > 0 || this.isClimbing || (this.frozen && this.grip !== null);
    this.armWeight = damp(this.armWeight, this.rodStashed || busy || rowingMode ? 0 : 1, 14, dt);
    this.root.updateMatrixWorld(true);
    const h = this.human;
    if (h) {
      const xAxis = new THREE.Vector3(Math.cos(this.root.rotation.y), 0, -Math.sin(this.root.rotation.y));
      h.bendTorso(xAxis, this.torsoBend);
      h.bendTorso(UP, this.torsoTwist);
      if (busy && !this.rodStashed) {
        // Cần đi theo bàn tay phải trong lúc lộn.
        const hp = h.bone('R_Hand').getWorldPosition(new THREE.Vector3());
        a.position.copy(this.root.worldToLocal(hp));
        a.updateMatrixWorld(true);
      }
    }
    const q = a.getWorldQuaternion(new THREE.Quaternion()), base = a.getWorldPosition(new THREE.Vector3());
    if (onSkiff) {
      this.updateSkiffOar(rowingMode, fastRow);
    } else {
      this.skiffOar.visible = false;
    }
    if (h && this.armWeight > 0.02) {
      const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
      const down = new THREE.Vector3(0, -1, 0);
      h.gripRod('R', base.clone().addScaledVector(axis, 0.0), axis, down.clone().addScaledVector(side, -0.7), this.armWeight);
      const crank = reeling ? this.reelCrank.localToWorld(new THREE.Vector3(0.082, 0, 0.047)) : base.clone().addScaledVector(axis, phase === 'ChargingCast' ? -0.2 : 0.16);
      h.gripRod('L', crank, axis, down.clone().addScaledVector(side, 0.8), this.armWeight, reeling ? 0.8 : 1);
    }

    const feather = phase === 'LureInFlight' && mouse.rmbHeld ? 0.8 : 0;
    p.step(dt, base, q, feather, -10);
    this.drawGear(base, q, rowingMode);
  }

  /** Điều khiển mái dầm gỗ: hai tay nắm chèo theo vòng kéo nước, lúc câu thì đặt gọn dọc mạn xuồng. */
  private updateSkiffOar(inHand: boolean, fast: boolean) {
    const b = this.skiff!;
    this.skiffOar.visible = true;
    if (!inHand) {
      // Đang ném/dòng cá: đặt mái dầm nằm gọn dọc mạn xuồng
      b.obj.updateMatrixWorld(true);
      const p0 = new THREE.Vector3(0.32, 0.29, -0.55).applyMatrix4(b.obj.matrixWorld);
      const p1 = new THREE.Vector3(0.41, 0.34, 0.95).applyMatrix4(b.obj.matrixWorld);
      const upDir = p1.clone().sub(p0).normalize();
      const side = new THREE.Vector3().crossVectors(upDir, UP).normalize();
      const fwd = new THREE.Vector3().crossVectors(side, upDir).normalize();
      this.skiffOar.position.copy(p0).addScaledVector(upDir, 0.73);
      this.skiffOar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, upDir, fwd));
      this.oarDipped = false;
      return;
    }

    const act = this.oarActive, sideS = this.oarSideSmooth;
    const s = Math.sin(this.oarPhase), c = Math.cos(this.oarPhase);
    const breath = Math.sin(this.clock * 1.9) * 0.018;
    // Điểm tâm bản mái (y = -0.73) và đỉnh tay cầm (y = +0.67) trong hệ toạ độ nhân vật
    const bladeRest = new THREE.Vector3(sideS * 0.56, 0.22 + breath, 0.26);
    const topRest = new THREE.Vector3(-sideS * 0.06, 0.70 + breath, 0.36);
    const bladeRow = new THREE.Vector3(sideS * (0.64 + 0.08 * Math.max(0, s)), -0.02 - 0.34 * s, 0.08 + 0.56 * c);
    const topRow = new THREE.Vector3(sideS * (0.02 - 0.07 * c), 0.84 - 0.10 * s, 0.36 + 0.18 * c);

    const pBlade = bladeRest.lerp(bladeRow, act).applyMatrix4(this.root.matrixWorld);
    const pTop = topRest.lerp(topRow, act).applyMatrix4(this.root.matrixWorld);
    const upDir = pTop.clone().sub(pBlade).normalize();
    const boatFwd = new THREE.Vector3(Math.sin(b.ry), 0, Math.cos(b.ry));
    const rightVec = new THREE.Vector3().crossVectors(upDir, boatFwd).normalize();
    const fwdVec = new THREE.Vector3().crossVectors(rightVec, upDir).normalize();
    this.skiffOar.position.copy(pBlade).addScaledVector(upDir, 0.73);
    this.skiffOar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rightVec, upDir, fwdVec));

    // Khi bản mái nhúng xuống mặt nước kéo ngược: tạo gợn sóng, tia nước và tiếng khuấy dầm
    const dipped = act > 0.35 && s > 0.25;
    if (dipped && !this.oarDipped) {
      this.onPaddle?.(new THREE.Vector3(pBlade.x, 0.02, pBlade.z), fast ? 0.95 : 0.6);
    }
    this.oarDipped = dipped;

    const h = this.human;
    if (h) {
      const charLeft = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
      const down = new THREE.Vector3(0, -1, 0);
      const lowHand: 'L' | 'R' = sideS < 0 ? 'R' : 'L';
      const highHand: 'L' | 'R' = sideS < 0 ? 'L' : 'R';
      const lowSign = lowHand === 'L' ? 1 : -1;
      const highSign = highHand === 'L' ? 1 : -1;
      const pLow = pBlade.clone().addScaledVector(upDir, 0.78);
      const pHigh = pBlade.clone().addScaledVector(upDir, 1.32);
      h.gripRod(lowHand, pLow, upDir, down.clone().addScaledVector(charLeft, lowSign * 0.85), 1, 0.95);
      h.gripRod(highHand, pHigh, upDir.clone().negate(), down.clone().addScaledVector(charLeft, highSign * 0.85), 1, 0.9);
    }
  }

  private drawGear(base: THREE.Vector3, q: THREE.Quaternion, hideForOar = false) {
    const p = this.physics, show = !this.rodStashed && !hideForOar;
    this.rodHandle.visible = this.rodMesh.visible = this.line.visible = show;
    this.lureRoot.visible = show;
    const pts = p.lastElastica.localPositions;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), rq = new THREE.Quaternion(), s = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
    if (show) {
      for (let i = 0; i < ROD_SEGS; i++) {
        a.copy(pts[i]).applyQuaternion(q).add(base);
        b.copy(pts[i + 1]).applyQuaternion(q).add(base);
        const len = a.distanceTo(b), r = 0.0085 * (1 - (i / ROD_SEGS) * 0.8);
        rq.setFromUnitVectors(z, s.copy(b).sub(a).normalize());
        m.compose(a.add(b).multiplyScalar(0.5), rq, s.set(r, r, len * 1.03));
        this.rodMesh.setMatrixAt(i, m);
      }
      this.rodMesh.instanceMatrix.needsUpdate = true;
    }

    const phase = p.phase, wet = phase === 'LureInWater' || phase === 'BiteWindow';
    this.lureRoot.position.copy(p.lurePos);
    if (p.lureVel.lengthSq() > 0.04) this.lureRoot.lookAt(a.copy(p.lurePos).add(p.lureVel));
    this.bobber.visible = show && wet;
    if (this.bobber.visible) {
      const t = this.clock;
      const nib = p.nibbleTimer > 0 ? Math.abs(Math.sin(p.nibbleTimer * 16)) * 0.075 : 0;
      const dip = phase === 'BiteWindow' ? -0.24 + Math.sin(t * 24) * 0.03 : Math.sin(t * 2.6) * 0.015 - nib;
      this.bobber.position.set(p.lurePos.x, this.world.waveHeight(p.lurePos.x, p.lurePos.z) + 0.015 + dip, p.lurePos.z);
      this.bobber.rotation.set(Math.sin(t * 1.7) * 0.12 + nib * 3, 0, Math.cos(t * 1.3) * 0.12);
    }

    const tip = p.lastElastica.tipWorldPos, end = this.bobber.visible ? this.bobber.position : p.lurePos;
    const dist = tip.distanceTo(end), taut = Math.min(1, p.lineTensionKg / 2.5);
    const sag = phase === 'LureInFlight' ? 0.5 : (1 - taut) * Math.min(1.1, dist * 0.05);
    const attr = this.line.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < LINE_PTS; i++) {
      const u = i / (LINE_PTS - 1);
      a.copy(tip).lerp(end, u);
      a.y -= Math.sin(u * Math.PI) * sag;
      attr.setXYZ(i, a.x, a.y, a.z);
    }
    attr.needsUpdate = true;

    this.arc.visible = phase === 'ChargingCast';
    if (this.arc.visible) {
      const spd = (12 + 24 * Math.max(0.15, p.castCharge01)) * THREE.MathUtils.clamp(18 / Math.max(3, p.active.lure.massGrams), 0.75, 1.18);
      const arc = simulateCastPreview(p.active.lure, tip, new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), this.castElevDeg(), spd, p.windWorld, 0);
      const at = this.arc.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < 36; i++) { const c = arc[Math.min(i, arc.length - 1)]; at.setXYZ(i, c.x, c.y, c.z); }
      at.needsUpdate = true;
    }
  }

  /** Bế cá trước ngực, cá quá dài thì đặt xuống đất và quỳ bên cạnh. */
  private tickShowcase(dt: number) {
    this.catchT += dt;
    const h = this.human, fish = this.catchFish!, L = this.catchLen, big = L > 1.45;
    this.rodHandle.visible = this.rodMesh.visible = this.line.visible = this.lureRoot.visible = this.bobber.visible = false;
    h?.play(big ? 'crouch_idle' : 'idle', big ? 0.6 : 1, 0.25);
    h?.update(dt);
    const wig = Math.sin(this.catchT * 13) * Math.exp(-(this.catchT % 3.2) * 2.2);
    fish.mesh.position.set(0, big ? 0.1 + L * 0.085 : 1.12, big ? 0.52 + L * 0.03 : 0.36 + L * 0.02);
    fish.mesh.rotation.set(0, Math.PI / 2, big ? 0.12 : 0.06);
    fish.set(0, new THREE.Matrix4().makeScale(L, L, L), this.catchT * 9, Math.abs(wig) * 0.8 + 0.05);
    fish.commit();
    this.root.updateMatrixWorld(true);
    if (h && big) { // cúi xuống, hai tay đặt lên lưng cá
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion), c = fish.mesh.getWorldPosition(new THREE.Vector3());
      for (const [s, k] of [['L', 1], ['R', -1]] as const) h.reach(s, c.clone().addScaledVector(side, k * 0.27).addScaledVector(fwd, -0.03).add(new THREE.Vector3(0, L * 0.085, 0)), side.clone().multiplyScalar(-k), fwd.clone().addScaledVector(side, -k * 0.3).normalize(), new THREE.Vector3(0, -0.4, 0).addScaledVector(side, k), 0.15);
    }
    if (h && !big) {
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion);
      const c = fish.mesh.getWorldPosition(new THREE.Vector3());
      const reach = Math.min(0.26, Math.max(0.08, L * 0.24)), under = -0.03 - L * 0.085;
      for (const [s, k] of [['L', 1], ['R', -1]] as const) {
        // Lòng bàn tay ngửa đỡ dưới bụng cá
        const at = c.clone().addScaledVector(side, k * reach).addScaledVector(fwd, -0.07).add(new THREE.Vector3(0, under, 0));
        h.reach(s, at, side.clone().multiplyScalar(k), fwd.clone().addScaledVector(side, -k * 0.35).normalize(), new THREE.Vector3(0, -1, 0).addScaledVector(side, k * 0.8), 0.3);
      }
    }
    this.activeRig = 'CR_Showcase';
    this.polarizedActive = false;
    const ang = this.root.rotation.y + 0.35 + Math.sin(this.catchT * 0.25) * 0.25, r = 1.9 + L * 0.6;
    const eye = new THREE.Vector3(Math.sin(ang) * r, big ? 1.1 : 1.45, Math.cos(ang) * r).add(this.root.position);
    eye.y = Math.max(eye.y, this.world.sampleSurfaceWithRocks(eye.x, eye.z) + 0.4, 0.5);
    // Lia máy vòng quanh người từ góc dòng cá sang góc khoe cá: không cắt cảnh, không đi xuyên người.
    const o = this.root.position, c0 = this.camera.position, k = 1 - Math.exp(-4.5 * dt);
    const a1 = this.lerpAngle(Math.atan2(c0.x - o.x, c0.z - o.z), ang, k), r1 = THREE.MathUtils.lerp(Math.hypot(c0.x - o.x, c0.z - o.z), r, k);
    c0.set(o.x + Math.sin(a1) * r1, 0, o.z + Math.cos(a1) * r1).setY(Math.max(THREE.MathUtils.lerp(this.showY, eye.y, k), this.world.sampleSurfaceWithRocks(c0.x, c0.z) + 0.4));
    this.showY = c0.y;
    this.lookAt.lerp(eye.set(o.x, o.y + (big ? 0.6 : 1.12), o.z), 1 - Math.exp(-(2 + this.catchT * 14) * dt));
    this.camera.lookAt(this.lookAt);
    this.setFov(damp(this.camera.fov, 44, 5, dt));
  }

  private setFov(f: number) {
    if (Math.abs(this.camera.fov - f) < 0.01) return;
    this.camera.fov = f;
    this.camera.updateProjectionMatrix();
  }

  private tickCamera(dt: number, look: { x: number; y: number }, alt: boolean) {
    const p = this.physics.phase;
    const wet = p === 'LureInWater' || p === 'BiteWindow' || p === 'FishHooked';
    this.activeRig = this.underwaterToggle && wet ? 'CR_UnderwaterCam' : p === 'FishHooked' ? 'CR_DynamicFight' : p === 'ChargingCast' ? 'CR_CastAimOTS' : this.isCrouching ? 'CR_StealthSight' : 'CR_Exploration';
    this.polarizedActive = this.activeRig === 'CR_StealthSight' || this.activeRig === 'CR_CastAimOTS';

    const sens = 0.0022 * this.mouseSens;
    const ySign = this.invertY ? -1 : 1;
    this.lookHold = Math.abs(look.x) + Math.abs(look.y) > 1 ? 1.5 : Math.max(0, this.lookHold - dt);
    if (this.lookHold > 1.4) this.aim = null;
    if ((p === 'Idle' || p === 'ChargingCast') && this.aim) {
      this.yaw = this.lerpAngle(this.yaw, this.aim.yaw, 1 - Math.exp(-7 * dt));
      this.pitch = damp(this.pitch, this.aim.pitch, 7, dt);
    }
    if (this.grip) {
      // Máy vòng sang ngang để thấy hai người giằng nhau; buông ra thì freeYaw tự trả về sau lưng.
      this.yaw = this.lerpAngle(this.yaw, this.grip.yaw, 1 - Math.exp(-9 * dt));
      this.pitch = damp(this.pitch, 0.12, 6, dt);
      this.freeYaw = damp(this.freeYaw, this.grip.phase === 'free' && this.grip.t > GRIP_FREE * 0.6 ? 0 : this.grip.side * GRIP_CAM, 7, dt);
      this.freePitch = damp(this.freePitch, 0, 10, dt);
    } else if (alt) {
      this.freeYaw -= look.x * sens;
      this.freePitch = THREE.MathUtils.clamp(this.freePitch + look.y * sens * ySign, -0.7, 0.7);
    } else {
      this.freeYaw = damp(this.freeYaw, 0, 10, dt);
      this.freePitch = damp(this.freePitch, 0, 10, dt);
      this.yaw -= look.x * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch + look.y * sens * ySign, -0.55, 1.15);
    }
    if (this.lockOnEnabled && !alt && wet) {
      const d = this.physics.lurePos.clone().sub(this.root.position);
      d.y -= 1.55;
      this.yaw = this.lerpAngle(this.yaw, Math.atan2(d.x, d.z), 4.5 * dt);
      this.pitch = damp(this.pitch, THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)) + 0.14, -0.2, 0.65), 2.5, dt);
    } else if (p === 'FishHooked' && !alt && this.lookHold <= 0) {
      // Dòng cá: người câu lệch trái, cá lệch phải, cả hai cùng trong khung.
      const d = this.physics.lurePos.clone().sub(this.pivot), far = Math.hypot(d.x, d.z);
      this.yaw = this.lerpAngle(this.yaw, Math.atan2(d.x, d.z) + 0.17, 1 - Math.exp(-3.2 * dt));
      this.pitch = damp(this.pitch, THREE.MathUtils.clamp(Math.atan2(1.7, far) * 1.05 + 0.05, 0.1, 0.52), 2.6, dt);
    }

    if (this.activeRig === 'CR_UnderwaterCam') {
      // Nhìn ngang từ bên hông mồi, để thấy cả mồi lẫn con đang bám phía sau.
      const back = this.physics.lurePos.clone().sub(this.root.position).setY(0).normalize();
      const mid = this.physics.lurePos.clone(), f = this.followFish;
      let r = 1;
      if (f && f.distanceTo(mid) < 7) { r = 0.75 + f.distanceTo(mid) * 0.75; mid.lerp(f, 0.5); }
      const eye = mid.clone().addScaledVector(back, -r * 0.72).add(new THREE.Vector3(back.z * r * 0.75, -0.1, -back.x * r * 0.75));
      eye.y = Math.max(this.world.sampleTerrainHeight(eye.x, eye.z) + 0.3, Math.min(-0.3, eye.y));
      this.camera.position.lerp(eye, 1 - Math.exp(-7 * dt));
      this.lookAt.lerp(mid.setY(Math.min(-0.25, mid.y)), 1 - Math.exp(-9 * dt));
      this.camera.lookAt(this.lookAt);
      this.setFov(damp(this.camera.fov, 62, 8, dt));
      return;
    }

    let boom = 3.3, shoulder = 0.52, height = 1.58, fov = this.baseFov;
    // Có con đang bám mồi: mắt dồn về phía đó, khung hình khép dần lại.
    if (this.followFish && wet) {
      fov -= 13; shoulder = 0.8;
      if (!alt && this.lookHold <= 0) {
        const d = this.physics.lurePos.clone().sub(this.pivot);
        if (Math.hypot(d.x, d.z) > 6) this.yaw = this.lerpAngle(this.yaw, Math.atan2(d.x, d.z) + 0.03, 1 - Math.exp(-1.6 * dt));
        this.pitch = damp(this.pitch, THREE.MathUtils.clamp(Math.atan2(2, Math.hypot(d.x, d.z)), 0.05, 0.45), 1.6, dt);
      }
    }
    if (this.activeRig === 'CR_StealthSight') { boom = 2.7; shoulder = 0.55; height = 1.12; }
    else if (this.activeRig === 'CR_CastAimOTS') { boom = 2.4; shoulder = 0.68; height = 1.62; fov -= 6; }
    else if (this.activeRig === 'CR_DynamicFight') {
      const k = Math.min(1, this.physics.lastElastica.tipDeflectionDeg / 95);
      boom = 4.1 + k * 0.6; shoulder = 1.05 + k * 0.1; height = 1.8; fov += this.physics.fight?.stage === 'Run' ? 4 : k * 2;
    }
    if (this.grip) { boom = this.grip.phase === 'free' ? 4 : 2.9; shoulder = 0; height = this.grip.phase === 'held' ? 1.05 : 1.2; fov -= 10; }
    else if (this.hidden) { boom = 4.4; shoulder = 0.3; height = 1.9; } else if (this.swimming) { boom = 4; height = 2.1; } else if (this.skiff) { boom = Math.max(boom, 4.3); height = Math.max(1.15, height - 0.18); }
    if (this.bike) { boom = 4.4; shoulder = 1.25; height = 1.05; }
    this.boom = damp(this.boom, boom, 6.5, dt);
    this.fov = damp(this.fov, fov, 6.5, dt);

    const fy = this.yaw + this.freeYaw, fp = THREE.MathUtils.clamp(this.pitch + this.freePitch, -0.55, 1.15);
    const right = new THREE.Vector3(-Math.cos(fy), 0, Math.sin(fy));
    const dir = new THREE.Vector3(Math.sin(fy) * Math.cos(fp), -Math.sin(fp), Math.cos(fy) * Math.cos(fp));
    const want = this.root.position.clone().add(new THREE.Vector3(0, height, 0)).addScaledVector(right, shoulder);
    if (this.grip) want.add(new THREE.Vector3(Math.sin(this.grip.yaw), 0, Math.cos(this.grip.yaw)).multiplyScalar(this.grip.phase === 'free' ? -1.1 : -0.25)); // lùi về phía người gác
    this.pivot.x = damp(this.pivot.x, want.x, 18, dt);
    this.pivot.y = damp(this.pivot.y, want.y, 12, dt);
    this.pivot.z = damp(this.pivot.z, want.z, 18, dt);

    // Vào gần thì tức thì, lùi ra thì từ từ, để không xuyên cây đá mà cũng không giật.
    const clear = this.hidden ? this.boom : this.world.cameraClearance(this.pivot, dir.clone().negate(), this.boom);
    this.boomClear = clear < this.boomClear ? clear : damp(this.boomClear, clear, 4, dt);
    const eye = this.pivot.clone().addScaledVector(dir, -this.boomClear);
    eye.y = Math.max(eye.y, this.world.sampleTerrainHeight(eye.x, eye.z) + 0.35, 0.28);
    if (this.shakeAmt > 0.001) {
      const k = this.shakeAmt * 0.045, t = this.clock;
      eye.addScaledVector(right, Math.sin(t * 47) * k).y += Math.sin(t * 61) * k;
      this.shakeAmt = damp(this.shakeAmt, 0, 5, dt);
    }
    this.camera.position.copy(eye);
    this.showY = eye.y;
    this.camera.lookAt(this.pivot.clone().addScaledVector(dir, 12));
    this.lookAt.copy(this.pivot).addScaledVector(dir, 4);
    this.setFov(this.fov);
  }

  private lerpAngle(a: number, b: number, t: number) {
    return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, t);
  }
}
