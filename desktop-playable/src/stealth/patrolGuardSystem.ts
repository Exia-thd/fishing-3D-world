import * as THREE from 'three';
import type { RealisticAssetManager } from '../assets/assetManager';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { Humanoid } from '../character/humanoid';

export type GuardAlertState = 'Patrol' | 'Suspicious' | 'Chase';

interface Guard {
  root: THREE.Group;
  human: Humanoid;
  fan: THREE.Mesh;
  fanMat: THREE.MeshBasicMaterial;
  lamp: THREE.SpotLight;
  route: THREE.Vector3[];
  wp: number;
  wait: number;
  lookYaw: number;
  lastSeen: THREE.Vector3;
  sees: boolean;
  fanT: number;
}

const HALF_ANGLE = THREE.MathUtils.degToRad(34);
const COS_HALF = Math.cos(HALF_ANGLE);
const FAN_R = 8, FAN_A = 14;

/** Bảo vệ đi tuần: nhìn trong một hình quạt, bị cây, đá, nhà che khuất; ban đêm dùng đèn pin thật. */
const TORCH = new THREE.CylinderGeometry(0.022, 0.016, 0.17, 10).rotateX(Math.PI / 2), TORCH_MAT = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.6 });
export class PatrolGuardSystem {
  public group = new THREE.Group();
  public alertMeter01 = 0;
  public globalState: GuardAlertState = 'Patrol';
  public nearestGuardDistM = 999;
  public seenNow = false;

  private guards: Guard[] = [];
  private wasChased = false;
  private cooldown = 0;
  private lostT = 0;
  private token = 0;

  public onEvent?: (msg: string, kind?: 'info' | 'warn' | 'alert' | 'good') => void;
  public onPlayerCaught?: () => void;
  public onPlayerEscaped?: () => void;

  constructor(scene: THREE.Scene, private assets: RealisticAssetManager, private world: WorldSceneBuilder) { scene.add(this.group); }

  public get positions() { return this.guards.map(g => ({ pos: g.root.position, yaw: g.root.rotation.y })); }

  private clear() {
    for (const g of this.guards) {
      g.human.dispose();
      g.fan.geometry.dispose();
      g.fanMat.dispose();
      g.lamp.dispose();
      this.group.remove(g.root, g.fan, g.lamp, g.lamp.target);
    }
    this.guards = [];
    this.group.clear(); // cả đèn bù
  }

  public async spawnForMap(routes: THREE.Vector3[][]) {
    const token = ++this.token;
    this.alertMeter01 = 0;
    this.globalState = 'Patrol';
    this.wasChased = false;
    this.cooldown = 3;
    const gltf = await this.assets.loadPerson('guard');
    if (token !== this.token) return;
    this.clear();
    if (!gltf) return;
    for (const route of routes) {
      if (!route || route.length < 2) continue;
      const root = new THREE.Group(), human = new Humanoid(gltf);
      root.add(human.root);
      human.play('walk', 1, 0);
      root.position.copy(route[0]);
      const torch = new THREE.Mesh(TORCH, TORCH_MAT);
      torch.position.set(-0.24, 1.1, 0.42);
      root.add(torch);

      const pts = (FAN_R + 1) * (FAN_A + 1), idx: number[] = [], col = new Float32Array(pts * 4);
      for (let r = 0; r <= FAN_R; r++) for (let a = 0; a <= FAN_A; a++) {
        const i = r * (FAN_A + 1) + a, edge = 1 - Math.pow(Math.abs((a / FAN_A) * 2 - 1), 6);
        col.set([1, 1, 1, (1 - r / FAN_R) * edge * (r === 0 ? 0.2 : 1)], i * 4);
        if (r < FAN_R && a < FAN_A) idx.push(i, i + FAN_A + 1, i + 1, i + 1, i + FAN_A + 1, i + FAN_A + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
      geo.setIndex(idx);
      const fanMat = new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0.3, vertexColors: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const fan = new THREE.Mesh(geo, fanMat);
      fan.frustumCulled = false;
      fan.renderOrder = 9;

      const lamp = new THREE.SpotLight(0xffe6b8, 0, 26, HALF_ANGLE * 0.85, 0.55, 1.4);
      this.group.add(root, fan, lamp, lamp.target);
      this.guards.push({ root, human, fan, fanMat, lamp, route, wp: 1, wait: 0, lookYaw: 0, lastSeen: route[0].clone(), sees: false, fanT: 0 });
    }
    // Luôn đủ 2 đèn: số đèn trong cảnh đổi thì mọi shader phải biên dịch lại, mất vài giây.
    for (let i = this.guards.length; i < 2; i++) { const off = new THREE.SpotLight(0, 0, 1); this.group.add(off, off.target); }
  }

  public tick(dt: number, player: THREE.Vector3, crouching: boolean, rodStashed: boolean, fishing: boolean, noiseM: number, light01: number, night01: number) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.nearestGuardDistM = 999;
    this.seenNow = false;
    let rate = -0.2, chasing = false;
    // Đêm tối nhìn kém hơn ngoài quầng đèn; cúi hoặc cất cần thì khó bị để ý hơn.
    const range = (crouching ? 8 : rodStashed ? 9.5 : 14) * (0.72 + 0.28 * light01);
    const suspicion = fishing ? 1.5 : rodStashed ? 0.22 : 0.8;

    for (const g of this.guards) {
      const gp = g.root.position;
      const dx = player.x - gp.x, dz = player.z - gp.z, dist = Math.hypot(dx, dz);
      this.nearestGuardDistM = Math.min(this.nearestGuardDistM, dist);
      const yaw = g.root.rotation.y + g.lookYaw;
      const dot = dist > 0.1 ? (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / dist : 1;
      g.sees = dist < range && dot > COS_HALF && this.world.lineOfSight(gp, player, crouching ? 0.75 : 1.5);
      const hears = !crouching && dist < Math.min(9, noiseM * 0.6);
      if (g.sees) {
        this.seenNow = true;
        rate = Math.max(rate, 0.38 * Math.max(0.3, 1.35 - dist / range) * suspicion * (0.55 + 0.45 * light01));
        g.lastSeen.copy(player);
      } else if (hears) { rate = Math.max(rate, 0.12); g.lastSeen.copy(player); }

      let speed = 0, target: THREE.Vector3 | null = null;
      const chase = this.alertMeter01 >= 0.98 && dist < 34;
      if (chase) {
        chasing = true;
        target = g.sees || dist < 6 ? player : g.lastSeen;
        speed = 5.1;
        if (dist < 1.5 && this.cooldown <= 0 && Math.abs(player.y - gp.y) < 1.6) {
          this.cooldown = 6;
          this.alertMeter01 = 0;
          this.wasChased = false;
          this.globalState = 'Patrol';
          this.onPlayerCaught?.();
          return;
        }
      } else if (this.alertMeter01 >= 0.3 && dist < 24) { target = g.lastSeen; speed = 2; }
      else if (g.wait > 0) g.wait -= dt;
      else {
        target = g.route[g.wp];
        speed = 1.45;
        if (Math.hypot(target.x - gp.x, target.z - gp.z) < 0.6) { g.wp = (g.wp + 1) % g.route.length; g.wait = 2 + Math.random() * 2; target = null; }
      }
      g.lookYaw += ((speed < 0.1 ? Math.sin(performance.now() * 0.0011) * 0.8 : 0) - g.lookYaw) * Math.min(1, 3 * dt);

      let moved = 0;
      if (target) {
        const tx = target.x - gp.x, tz = target.z - gp.z, d = Math.hypot(tx, tz);
        if (d > 0.5) {
          const step = (ax: number, az: number) => {
            const nx = gp.x + ax * speed * dt, nz = gp.z + az * speed * dt, ny = this.world.sampleSurfaceWithRocks(nx, nz);
            if (ny < -0.4 || ny - gp.y > 0.7 || this.world.blocked(nx, nz, gp.y)) return false;
            gp.set(nx, gp.y + (ny - gp.y) * Math.min(1, 14 * dt), nz);
            return true;
          };
          const ux = tx / d, uz = tz / d;
          // Vướng cây thì lách sang bên.
          if (step(ux, uz) || step(ux * 0.4 - uz, uz * 0.4 + ux) || step(ux * 0.4 + uz, uz * 0.4 - ux)) moved = speed;
          const want = Math.atan2(tx, tz);
          g.root.rotation.y += Math.atan2(Math.sin(want - g.root.rotation.y), Math.cos(want - g.root.rotation.y)) * Math.min(1, 6 * dt);
        }
      }
      moved > 4 ? g.human.play('sprint', 0.85) : moved > 1.7 ? g.human.play('jog', 0.65) : moved > 0.1 ? g.human.play('walk', 1) : g.human.play('idle', 1);
      g.human.update(dt);
      this.updateLight(g, dt, yaw, range, night01, chase);
    }

    const prev = this.alertMeter01;
    this.alertMeter01 = THREE.MathUtils.clamp(this.alertMeter01 + rate * dt, 0, 1);
    if (this.alertMeter01 >= 0.98) {
      this.globalState = 'Chase';
      this.lostT = 0;
      if (!this.wasChased) { this.wasChased = true; this.onEvent?.('BỊ PHÁT HIỆN! Chạy [Shift] hoặc nấp sau cây, đá.', 'warn'); }
    } else if (this.alertMeter01 >= 0.3) {
      this.globalState = this.wasChased && chasing ? 'Chase' : 'Suspicious';
      if (prev < 0.3) this.onEvent?.('Bảo vệ thấy khả nghi. Cúi [C] hoặc cất cần [X].', 'alert');
    } else {
      this.globalState = 'Patrol';
      if (this.wasChased && (this.lostT += dt) > 0.5) { this.wasChased = false; this.onPlayerEscaped?.(); }
    }
  }

  private updateLight(g: Guard, dt: number, yaw: number, range: number, night01: number, chase: boolean) {
    const p = g.root.position, fx = Math.sin(yaw), fz = Math.cos(yaw);
    g.lamp.position.set(p.x + fx * 0.45 - fz * 0.24, p.y + 1.12, p.z + fz * 0.45 + fx * 0.24);
    g.lamp.target.position.set(p.x + fx * 9, p.y + 0.1, p.z + fz * 9);
    g.lamp.target.updateMatrixWorld();
    g.lamp.intensity = 95 * night01;
    g.fanMat.color.setHex(chase ? 0xff4a3a : this.alertMeter01 >= 0.3 ? 0xff9d3a : 0xffe2a0);
    g.fanMat.opacity = (chase ? 0.5 : this.alertMeter01 >= 0.3 ? 0.42 : 0.24) * (1 - night01 * 0.6);
    // Trải quạt theo mặt đất, 12 lần mỗi giây là đủ mượt.
    if ((g.fanT -= dt) > 0) return;
    g.fanT = 0.08;
    const pos = g.fan.geometry.attributes.position as THREE.BufferAttribute;
    for (let a = 0; a <= FAN_A; a++) {
      const ang = yaw + ((a / FAN_A) * 2 - 1) * HALF_ANGLE;
      let stop = range;
      const probe = new THREE.Vector3(p.x + Math.sin(ang) * range, p.y, p.z + Math.cos(ang) * range);
      const hit = this.world.firstOccluder(p, probe);
      if (hit !== null) stop = Math.max(0.6, hit);
      for (let r = 0; r <= FAN_R; r++) {
        const d = 0.5 + (stop - 0.5) * (r / FAN_R), x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
        pos.setXYZ(r * (FAN_A + 1) + a, x, Math.max(0.05, this.world.sampleSurfaceWithRocks(x, z)) + 0.06, z);
      }
    }
    pos.needsUpdate = true;
  }
}
