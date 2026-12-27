import * as THREE from 'three';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { caNo } from '../world/zones';
import { aimBeam, beamMesh, Emitter } from './lights';
import type { P2 } from './navGrid';
import type { PlayerSense } from './senses';

/** Ca nô tuần sông: đèn rọi 30 m quét vào bờ. Chỉ chạy được chỗ nước sâu, nên lội vào bãi cạn hay lau là thoát. */
export class PatrolBoat {
  public group = new THREE.Group();
  public pos = new THREE.Vector3(0, 0, 0);
  public yaw = 0;
  public active = false;
  public speed = 0;
  public expose01 = 0;
  public readonly light: Emitter = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, angle: 0.24, range: 42, power: 0 };
  private hull: THREE.Group;
  private beam = beamMesh(0xfff0d0);
  private loop: P2[] = []; private wp = 0; private path: P2[] = []; private pi = 0; private pathT = 0; private t = 0; private lampYaw = 0; private repT = 0; private wakeT = 0; private wait = 0;
  constructor(private world: WorldSceneBuilder, private report: (p: THREE.Vector3, first: boolean) => void, private say: (m: string) => void, private grab: () => void) {
    this.hull = world.buildProp(caNo); this.group.add(this.hull, this.beam); this.group.visible = false;
  }
  public reset(heat: number, always = false) {
    const W = this.world, S = W.spawnPoint, e = W.extent, n = W.waterNav; this.active = false; this.group.visible = false; this.expose01 = 0; this.light.power = 0; this.loop = []; this.path = []; this.speed = 0;
    if (W.biomeId === 'AlpineMountainStream') return;
    const near: P2[] = [], far: P2[] = [];
    for (let i = 0; i <= 8; i++) { const x = e.minX + 20 + ((e.maxX - e.minX - 40) * i) / 8; let z = S.z; while (z < e.maxZ && !n.isOpen(x, z)) z += 3; if (z >= e.maxZ - 8) continue; if (n.isOpen(x, z + 18)) near.push({ x, z: z + 14 }); if (n.isOpen(x, z + 52)) far.push({ x, z: z + 48 }); }
    this.loop = [...near, ...far.reverse()];
    if (this.loop.length < 3) { this.loop = []; return; }
    this.wait = heat >= 1 || always ? 25 : Infinity;
  }
  public get usable() { return this.loop.length > 0; }
  /** Gọi ra: từ đầu xa nhất của vòng tuần, để người chơi còn kịp nghe tiếng máy. */
  public launch(from: THREE.Vector3) {
    if (this.active || !this.loop.length) return;
    let b = -1; this.loop.forEach((p, i) => { const d = Math.hypot(p.x - from.x, p.z - from.z); if (d > b) { b = d; this.wp = i; } });
    this.pos.set(this.loop[this.wp].x, 0, this.loop[this.wp].z); this.active = true; this.group.visible = true; this.path = []; this.pathT = 0; this.say('Có tiếng máy nổ trên sông, ca nô tuần tra đang chạy.');
  }
  public tick(dt: number, p: PlayerSense, intel: P2 | null, night01: number) {
    this.t += dt;
    if (!this.active) { if (this.loop.length && (this.wait -= dt) <= 0) this.launch(p.pos); return; }
    const chase = intel !== null, d0 = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    // Đèn rọi: tuần thì quét qua lại, đang đuổi thì ghim vào chỗ được báo.
    const goal = chase ? Math.atan2(intel.x - this.pos.x, intel.z - this.pos.z) : this.yaw + (this.wp < this.loop.length / 2 ? 1 : -1) * 0.9 + Math.sin(this.t * 0.55) * 0.8;
    this.lampYaw += Math.atan2(Math.sin(goal - this.lampYaw), Math.cos(goal - this.lampYaw)) * Math.min(1, 1.6 * dt);
    const L = 30, bx = Math.sin(this.lampYaw), bz = Math.cos(this.lampYaw), dot = d0 > 0.1 ? (bx * (p.pos.x - this.pos.x) + bz * (p.pos.z - this.pos.z)) / d0 : 1;
    const eye = this.pos.clone().setY(0.2), hid = !!(p.hidden || p.reeds || p.diving);
    const sees = !hid && d0 < L * (p.swimming ? 0.6 : 1) * (p.crouching ? 0.75 : 1) && (dot > 0.965 || d0 < 6) && this.world.lineOfSight(eye, p.pos, p.swimming ? 1.5 : p.crouching ? 0.75 : 1.5);
    this.expose01 = THREE.MathUtils.clamp(this.expose01 + (sees ? dt / (chase ? 0.3 : 0.6 + d0 / 26) : -dt * 0.4), 0, 1);
    if (sees && this.expose01 >= 1 && (this.repT -= dt) <= 0) { this.report(p.pos, !chase); this.repT = 1; if (!chase) this.say('Loa ca nô: "Tắt đèn, bỏ cần xuống, giơ tay lên!"'); }
    if (d0 < 3.4 && !p.diving && !hid && (p.swimming || p.boating) && this.expose01 > 0.5) { this.grab(); return; }

    if ((this.pathT -= dt) <= 0) {
      const n = this.world.waterNav; this.pathT = chase ? 0.8 : 4;
      if (!chase && Math.hypot(this.loop[this.wp].x - this.pos.x, this.loop[this.wp].z - this.pos.z) < 9) this.wp = (this.wp + 1) % this.loop.length;
      const g = chase ? intel : this.loop[this.wp]; let q = n.path(this.pos.x, this.pos.z, g.x, g.z);
      if (!q && !chase) this.wp = (this.wp + 1) % this.loop.length;
      this.path = q ?? []; this.pi = 1;
    }
    const w = this.path[Math.min(this.pi, this.path.length - 1)]; let v = 0;
    if (w) { const dx = w.x - this.pos.x, dz = w.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 3) { if (this.pi < this.path.length - 1) this.pi++; else if (!chase) this.pathT = 0; } const want = Math.atan2(dx, dz), da = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += da * Math.min(1, 1.7 * dt); v = (d < 3 && this.pi >= this.path.length - 1 ? 0 : chase ? 7.5 : 4.6) * Math.max(0.25, Math.cos(da)); }
    this.speed += (v - this.speed) * Math.min(1, 1.3 * dt);
    const nx = this.pos.x + Math.sin(this.yaw) * this.speed * dt, nz = this.pos.z + Math.cos(this.yaw) * this.speed * dt;
    if (this.world.sampleTerrainHeight(nx, nz) < -0.8) { this.pos.x = nx; this.pos.z = nz; } else { this.speed *= 0.5; this.pathT = Math.min(this.pathT, 0.2); }
    this.pos.y = this.world.waveHeight(this.pos.x, this.pos.z);
    this.hull.position.copy(this.pos); this.hull.rotation.set(-this.speed * 0.012, this.yaw, Math.sin(this.t * 1.3) * 0.02);
    if (this.speed > 1.5 && (this.wakeT -= dt) <= 0) { this.wakeT = 0.28; this.world.spawnRipple(new THREE.Vector3(this.pos.x - Math.sin(this.yaw) * 3, 0, this.pos.z - Math.cos(this.yaw) * 3), 0.5 + this.speed * 0.1); }
    Object.assign(this.light, { x: this.pos.x + Math.sin(this.yaw), y: this.pos.y + 1.6, z: this.pos.z + Math.cos(this.yaw), tx: this.pos.x + bx * L, ty: 0.3, tz: this.pos.z + bz * L, power: 1500 });
    aimBeam(this.beam, this.light, L * 0.24);
    this.beam.material.uniforms.uK.value = 0.5 * night01; this.beam.material.uniforms.uC.value.setHex(chase ? 0xffb090 : 0xfff0d0);
  }
}
