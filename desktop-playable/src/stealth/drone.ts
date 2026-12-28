import * as THREE from 'three';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { drone } from '../world/zones';
import { aimBeam, beamMesh, Emitter } from './lights';
import type { PlayerSense } from './senses';

const HIGH = 18, BEAM = 7, BATTERY = 90;
/** Drone bay theo đường bờ cố định, tiếng rè đi trước luồng đèn vài giây. Nó chỉ báo vị trí, không bắt được ai. */
export class Drone {
  public group = new THREE.Group();
  public pos = new THREE.Vector3(0, -99, 0);
  public state: 'off' | 'sweep' | 'track' | 'home' = 'off';
  public battery = 0;
  public expose01 = 0;
  public enabled = true;
  public readonly light: Emitter = { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, angle: 0.37, range: 34, power: 0 };
  private body: THREE.Group;
  private beam = beamMesh(0xcfe4ff);
  private spot: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private shore: { x: number; z: number }[] = [];
  private i = 0; private dir = 1; private wait = 150; private pace = 1; private lostT = 0; private repT = 0;
  private mark = new THREE.Vector3(); private home = new THREE.Vector3(); private vx = 0; private vz = 0; private t = 0;

  constructor(private world: WorldSceneBuilder, private report: (p: THREE.Vector3, first: boolean) => void, private say: (m: string) => void) {
    this.body = world.buildProp(drone); this.body.scale.setScalar(1.5);
    this.spot = new THREE.Mesh(new THREE.CircleGeometry(BEAM, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    this.spot.renderOrder = 9; this.spot.frustumCulled = false;
    this.group.add(this.body, this.beam, this.spot); this.group.visible = false;
  }
  /** Bị cắt điện: rơi thẳng xuống, lâu mới có chiếc khác. */
  public knock(sec: number) { this.state = 'off'; this.group.visible = false; this.light.power = 0; this.expose01 = 0; this.wait = Math.max(this.wait, sec); }
  public get flying() { return this.state !== 'off'; }
  public reset(heat: number, k = 1) {
    this.pace = k;
    const W = this.world, e = W.extent, S = W.spawnPoint;
    this.state = 'off'; this.group.visible = false; this.expose01 = 0; this.light.power = 0; this.pos.y = -99;
    this.enabled = !W.layout.small; this.wait = ([150, 110, 75, 45][heat] ?? 45) * k; this.shore = [];
    for (let x = e.minX + 14; x <= e.maxX - 14; x += 12) { let z = Math.max(e.minZ + 6, S.z - 60); while (z < Math.min(e.maxZ, S.z + 90) && W.sampleSurfaceWithRocks(x, z) > -0.2) z += 1.5; if (z < Math.min(e.maxZ, S.z + 90)) this.shore.push({ x, z: z - 3 }); }
    const h = W.layout.tower ?? { x: W.layout.zones.at(-1)?.x ?? 0, z: W.layout.zones.at(-1)?.z ?? 0, y: 6 };
    this.home.set(h.x, h.y + 3, h.z);
    if (this.shore.length < 4) this.enabled = false;
  }
  public launch() { if (!this.enabled || this.state !== 'off') return; this.state = 'sweep'; this.battery = BATTERY; this.pos.copy(this.home); this.group.visible = true; let b = 1e9; this.shore.forEach((p, i) => { const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (d < b) { b = d; this.i = i; } }); this.dir = this.i > this.shore.length / 2 ? -1 : 1; this.say('Có tiếng rè rè đằng xa, drone tuần bờ vừa cất cánh.'); }

  /** Đang bị đèn drone soi trúng không. Lau chỉ che được ban ngày, ban đêm nó soi nhiệt. */
  private sees(p: PlayerSense, night01: number) {
    if (Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) > BEAM + 0.5) return false;
    return !(p.hidden || p.canopy || p.diving || (p.reeds && night01 < 0.5));
  }
  public tick(dt: number, p: PlayerSense, heat: number, alarmed: boolean, wind: number, night01: number) {
    this.t += dt;
    if (this.state === 'off') {
      this.expose01 = 0;
      if (!this.enabled) return;
      this.wait -= dt * (alarmed ? 2.5 : 1);
      if (this.wait <= 0 && wind < 8.5) this.launch();
      return;
    }
    this.battery -= dt;
    if ((this.battery <= 0 || wind > 9.6) && this.state !== 'home') { this.state = 'home'; this.say(this.battery <= 0 ? 'Drone cạn pin, đang quay về.' : 'Gió lớn quá, drone phải quay về.'); }
    let tx = 0, tz = 0, v = 7;
    const seen = this.state !== 'home' && this.sees(p, night01);
    if (seen) { this.expose01 = Math.min(1, this.expose01 + dt / 1.1); this.lostT = 0; } else { this.expose01 = Math.max(0, this.expose01 - dt * 0.5); this.lostT += dt; }
    if (this.state === 'sweep') {
      const q = this.shore[this.i], d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z);
      if (d < 4) { if (this.i + this.dir < 0 || this.i + this.dir >= this.shore.length) this.dir *= -1; this.i += this.dir; }
      tx = this.shore[this.i].x; tz = this.shore[this.i].z;
      if (this.expose01 >= 1) { this.state = 'track'; this.repT = 3; this.mark.copy(p.pos); this.report(p.pos, true); this.say('Loa trên drone: "Đứng yên! Anh kia, đứng yên tại chỗ!"'); }
    } else if (this.state === 'track') {
      if (seen) { this.mark.set(p.pos.x + p.vel.x * 0.5, p.pos.y, p.pos.z + p.vel.z * 0.5); if ((this.repT -= dt) <= 0) { this.repT = 3; this.report(p.pos, false); } }
      const r = Math.min(10, this.lostT * 1.6); // mất dấu thì xoáy trôn ốc quanh chỗ cuối cùng
      tx = this.mark.x + Math.cos(this.lostT * 0.9) * r; tz = this.mark.z + Math.sin(this.lostT * 0.9) * r; v = 6.2;
      if (this.lostT > 13) this.state = 'sweep';
    } else { tx = this.home.x; tz = this.home.z; v = 9; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(v, d * 1.6);
    this.vx += ((dx / d) * s - this.vx) * Math.min(1, 1.8 * dt); this.vz += ((dz / d) * s - this.vz) * Math.min(1, 1.8 * dt);
    this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
    if (this.state === 'home' && d < 3) { this.pos.y -= 5 * dt; if (this.pos.y <= this.home.y) { this.state = 'off'; this.group.visible = false; this.light.power = 0; this.wait = ([240, 170, 120, 80][heat] ?? 80) * this.pace; return; } }
    else { const want = Math.max(0, this.world.sampleTerrainHeight(this.pos.x, this.pos.z)) + HIGH; this.pos.y += (want - this.pos.y) * Math.min(1, 1.2 * dt); }

    const gy = Math.max(0.05, this.world.sampleSurfaceWithRocks(this.pos.x, this.pos.z)), hot = this.state === 'track';
    this.body.position.copy(this.pos); this.body.position.y += Math.sin(this.t * 2.2) * 0.12;
    this.body.rotation.set(this.vz * 0.035, Math.atan2(this.vx, this.vz), -this.vx * 0.035);
    Object.assign(this.light, { x: this.pos.x, y: this.pos.y - 0.4, z: this.pos.z, tx: this.pos.x, ty: gy, tz: this.pos.z, power: 900 });
    aimBeam(this.beam, this.light, BEAM);
    const col = hot ? 0xff8a6a : 0xcfe4ff;
    this.beam.material.uniforms.uC.value.setHex(col); this.beam.material.uniforms.uK.value = 0.12 + 0.5 * night01;
    this.spot.position.set(this.pos.x, gy + 0.12, this.pos.z); this.spot.material.color.setHex(col); this.spot.material.opacity = 0.16 + 0.1 * night01;
  }
}
