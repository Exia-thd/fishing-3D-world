import * as THREE from 'three';
import { NO_REFLECT_LAYER } from '../world/water';
import { MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import { computeLineVisibility, FishingPhysicsEngine } from '../physics/fishingPhysics';
import { BODIES, BodyKey, bodyOf } from '../fish/fishBodies';
import { FishBatch, fishKeyOf, fishVisual, RareMorph } from '../fish/fishMesh';
import { fishPullKg } from '../physics/fightSim';
import { rhythmFor, Rhythm } from '../physics/lureRhythm';
import { EcoWeatherEngine } from './weather';

export { EcoWeatherEngine } from './weather';
export type { RareMorph } from '../fish/fishMesh';
/** Patrol → Notice (quay đầu) → Follow (bám sau mồi) → Inspect (ngắm sát) → Commit/Nibble → Strike, hoặc bỏ đi giữa chừng. */
export type HeroState = 'Patrol' | 'Notice' | 'Follow' | 'Inspect' | 'Nibble' | 'Commit' | 'Strike' | 'HookedFight';
export type RefuseWhy = 'overwork' | 'wrong' | 'bored' | 'shore';

export interface AmbientFish {
  id: number;
  species: SpeciesRecord;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  weightKg: number;
  lengthM: number;
  morph: RareMorph;
  phase: number;
  preferredDepthM: number;
  promoted: boolean;
  pressureMemory: number;
  jumpT: number;
  heading: number;
  pitch: number;
  body: BodyKey;
  batch: string;
  slot: number;
  refusals: number;
  /** Vừa bỏ mồi nhưng còn quanh quẩn: giây còn lại và chỗ lượn. */
  lingerT: number;
  lingerAt: THREE.Vector3;
}

export interface CatchRecord {
  species: SpeciesRecord;
  weightKg: number;
  lengthCm: number;
  morph: RareMorph;
  isIGFATrophy: boolean;
  circleHookBonus: boolean;
  mapName: string;
  timeStr: string;
}

export const FISH_COUNT = 110;

export const lengthCmOf = (sp: SpeciesRecord, weightKg: number) =>
  Math.pow((weightKg * 1000) / Math.max(0.002, sp.allometryA), 1 / sp.allometryB);

const lureDepth = (column: string) => (column === 'Topwater' ? 0.1 : column === 'Subsurface' ? 2.4 : 99);

type BedFn = (x: number, z: number) => number;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(), _v = new THREE.Vector3();

export class TwoTierFishSystem {
  public ambientFish: AmbientFish[] = [];
  public submergedSnags: THREE.Vector3[] = [];
  public activeBiomeSpecies: SpeciesRecord[] = [];

  public hasHero = false;
  public heroState: HeroState = 'Patrol';
  public heroSpecies: SpeciesRecord | null = null;
  public heroPos = new THREE.Vector3();
  public heroVel = new THREE.Vector3();
  public heroWeightKg = 0;
  public heroMorph: RareMorph = 'Normal';
  public get heroStamina01() { return this.physics.fight?.stamina01 ?? 1; }
  public get heroLandable() { return this.heroState === 'HookedFight' && !!this.physics.fight?.landable; }

  public group = new THREE.Group();
  private batches = new Map<string, FishBatch>();
  private hero: AmbientFish | null = null;
  private timer = 0;
  private nibblesLeft = 0;
  /** Mức hứng thú 0..1 của con đang theo mồi: tăng khi rê đúng nhịp nó thích, giảm khi rê sai. */
  public interest01 = 0;
  public get heroRhythm(): Rhythm { return rhythmFor(this.heroSpecies?.fightArchetype ?? '', this.physics.active.lure.lureType); }
  public get heroLengthM() { return this.hero?.lengthM ?? 0; }
  public get heroHeading() { return this.hero?.heading ?? 0; }
  public get following() { return this.hasHero && (this.heroState === 'Follow' || this.heroState === 'Inspect' || this.heroState === 'Commit' || this.heroState === 'Notice'); }
  private overT = 0;
  private wakeT = 0;
  private followSec = 0;
  public onRefuse?: (why: RefuseWhy, rhythm: Rhythm) => void;
  public onFollow?: () => void;
  private jumpTimer = 9;
  private riseTimer = 1;
  private mapName = '';
  /** Đàn cá đi theo quanh người câu: ra khỏi tầm này thì chuyển về chỗ nước gần hơn. */
  private cx = 0; private cz = 0; private moveT = 0;
  /** 0..1, khu càng sâu cá càng to. */
  public richAt: (x: number, z: number) => number = () => 0;

  /** Kỹ năng nhân vật: cá cắn mau hơn, cá to hơn. */
  public biteMult = 1; public bigBonus = 0;
  public onCatch?: (rec: CatchRecord) => void;
  public onEvent?: (msg: string, kind?: 'info' | 'warn' | 'alert' | 'good') => void;
  public onSplash?: (pos: THREE.Vector3, size: number) => void;
  public onRise?: (pos: THREE.Vector3, size: number) => void;

  constructor(
    scene: THREE.Scene,
    private allSpecies: SpeciesRecord[],
    private eco: EcoWeatherEngine,
    private physics: FishingPhysicsEngine
  ) {
    scene.add(this.group);
    this.physics.onLineSnapped = () => this.release(true);
    this.physics.onFishSpitHook = () => this.release(true);
    this.physics.onBiteMissed = () => this.release(true);
    this.physics.onHooked = () => {
      if (!this.hero) return;
      this.heroState = 'HookedFight';
      this.onSplash?.(this.heroPos, 1.5);
    };
    this.physics.onJump = () => this.onSplash?.(this.heroPos, 1.8);
  }

  private rollWeight(sp: SpeciesRecord, rich: number) { return Math.max(0.12, sp.maxIGFAWeightKg * (0.035 + 0.93 * Math.pow(Math.random(), 2.7 - 0.85 * (rich + this.bigBonus)))); }
  /** Đưa con cá ở quá xa về vùng nước quanh người câu, ngoài tầm nhìn xuống nước. */
  private relocate(f: AmbientFish, bed: BedFn, r0 = 16, r1 = 72): boolean {
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = this.cx + Math.sin(a) * r, z = this.cz + Math.cos(a) * r, d = -bed(x, z);
      if (d < Math.max(0.8, f.lengthM * 0.3 + 0.6)) continue;
      f.weightKg = this.rollWeight(f.species, this.richAt(x, z)); f.lengthM = lengthCmOf(f.species, f.weightKg) / 100;
      f.pos.set(x, -Math.min(d - 0.25, f.preferredDepthM), z); f.pressureMemory = f.refusals = f.lingerT = 0;
      return true;
    }
    return false;
  }

  public populateForMap(map: MapManifestRecord, snags: THREE.Vector3[], bed: BedFn) {
    this.cx = 0; this.cz = -5.5;
    this.mapName = map.displayNameVI;
    this.submergedSnags = snags;
    this.clearHero();
    this.disposeBatches();
    this.ambientFish = [];

    const matched = this.allSpecies.filter(s => s.biomes.includes(map.biomeId));
    this.activeBiomeSpecies = matched.length > 0 ? matched : this.allSpecies.slice(0, 16);

    const perBody = new Map<string, AmbientFish[]>();
    for (let i = 0; i < FISH_COUNT; i++) {
      const sp = this.activeBiomeSpecies[i % this.activeBiomeSpecies.length];
      const weightKg = this.rollWeight(sp, 0);
      const lengthM = lengthCmOf(sp, weightKg) / 100;
      const need = Math.max(0.5, lengthM * 0.3 + 0.3);
      // Nửa đàn ở tầm ném gần, nửa còn lại rải ra xa.
      let x = 0, z = 30;
      for (let k = 0; k < 24; k++) {
        const near = i % 2 === 0;
        x = (Math.random() - 0.5) * (near ? 56 : 104);
        z = near ? 1 + Math.random() * 34 : 14 + Math.random() * 62;
        if (bed(x, z) < -need - 0.3) break;
      }
      const avail = Math.max(need, -bed(x, z));
      const surfaceLover = sp.preferredLures.some(l => l === 'Popper' || l === 'HollowBodyFrog' || l === 'WalkingBait' || l === 'DryFly');
      const depth = surfaceLover && i % 3 !== 2
        ? 0.25 + lengthM * 0.2 + Math.random() * 1.1
        : Math.min(avail - 0.25, sp.depthMinM + Math.random() * Math.max(0.5, Math.min(sp.depthMaxM, avail) - sp.depthMinM));
      const heading = Math.random() * 6.28;
      const body = bodyOf(sp);
      const f: AmbientFish = {
        id: i, species: sp, pos: new THREE.Vector3(x, -depth, z),
        vel: new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)),
        weightKg, lengthM, morph: this.rollMorph(sp), phase: Math.random() * 6.28, preferredDepthM: depth,
        promoted: false, pressureMemory: 0, jumpT: 0, heading, pitch: 0, body, batch: fishKeyOf(sp), slot: 0, refusals: 0, lingerT: 0, lingerAt: new THREE.Vector3()
      };
      this.ambientFish.push(f);
      const list = perBody.get(f.batch) ?? [];
      f.slot = list.length;
      list.push(f);
      perBody.set(f.batch, list);
    }
    for (const [key, list] of perBody) {
      const b = new FishBatch(key, list.map(f => fishVisual(f.species, f.morph)));
      this.batches.set(key, b);
      b.mesh.layers.set(NO_REFLECT_LAYER);
      this.group.add(b.mesh);
    }
    this.writeMatrices(0);
  }

  private lastBed: BedFn = () => -5;
  public tick(dt: number, elapsed: number, anglerPos: THREE.Vector3, noiseRadius: number, shadow01: number, bed: BedFn) {
    const cur = this.eco.sampleCurrentXZ(this.physics.lurePos);
    this.lastBed = bed; this.cx = anglerPos.x; this.cz = anglerPos.z;
    if ((this.moveT -= dt) <= 0) { this.moveT = 0.12; let n = 0; for (const f of this.ambientFish) if (!f.promoted && n < 6 && Math.hypot(f.pos.x - this.cx, f.pos.z - this.cz) > 96) { this.relocate(f, bed); n++; } }
    const scare = noiseRadius * (0.75 + shadow01 * 0.45);

    for (const f of this.ambientFish) {
      if (f.promoted) continue;
      f.pressureMemory = Math.max(0, f.pressureMemory - 0.015 * dt);
      f.lingerT = Math.max(0, f.lingerT - dt);
      const cruise = 0.35 + 0.55 * Math.sqrt(f.lengthM);
      let speed = cruise * (0.75 + 0.35 * Math.sin(elapsed * 0.37 + f.phase));
      let turn = Math.sin(elapsed * 0.31 + f.phase * 3) * 0.5;
      if (f.lingerT > 0) { // lượn vòng quanh chỗ vừa bỏ mồi, chờ cơ hội thứ hai
        const lx = f.lingerAt.x - f.pos.x, lz = f.lingerAt.z - f.pos.z;
        if (lx * lx + lz * lz > 9) turn = this.steer(f.heading, Math.atan2(lx, lz)) * 2;
      }

      const dxA = f.pos.x - anglerPos.x, dzA = f.pos.z - anglerPos.z;
      if (dxA * dxA + dzA * dzA < scare * scare) {
        turn = this.steer(f.heading, Math.atan2(dxA, dzA)) * 4;
        speed = cruise * 4;
        f.pressureMemory = Math.min(1, f.pressureMemory + 0.32 * dt);
      }
      // Nhìn trước mũi: gần bờ hoặc ra khỏi vùng câu thì quay về chỗ sâu.
      const look = 1.2 + f.lengthM * 1.5;
      const ax = f.pos.x + Math.sin(f.heading) * look, az = f.pos.z + Math.cos(f.heading) * look;
      const minD = Math.max(0.45, f.lengthM * 0.25 + 0.25);
      if (bed(ax, az) > -minD || Math.hypot(ax - this.cx, az - this.cz) > 84) {
        const l = bed(f.pos.x + Math.cos(f.heading) * look, f.pos.z - Math.sin(f.heading) * look);
        const r = bed(f.pos.x - Math.cos(f.heading) * look, f.pos.z + Math.sin(f.heading) * look);
        turn = Math.hypot(f.pos.x - this.cx, f.pos.z - this.cz) > 82 ? this.steer(f.heading, Math.atan2(this.cx - f.pos.x, this.cz - f.pos.z)) * 3 : l < r ? 2.6 : -2.6;
        speed *= 0.7;
      }
      f.heading += turn * dt;
      const k = Math.min(1, 2.6 * dt);
      f.vel.x += (Math.sin(f.heading) * speed + cur.x * 0.1 - f.vel.x) * k;
      f.vel.z += (Math.cos(f.heading) * speed + cur.y * 0.1 - f.vel.z) * k;
      const nx = f.pos.x + f.vel.x * dt, nz = f.pos.z + f.vel.z * dt;
      const by = bed(nx, nz);
      if (by < -minD * 0.8) { f.pos.x = nx; f.pos.z = nz; }
      const top = -0.12 - f.lengthM * 0.14;
      const want = Math.min(top, Math.max(by + 0.12 + f.lengthM * 0.14, -f.preferredDepthM));
      const y0 = f.pos.y;
      if (f.jumpT > 0) {
        const T = 0.85;
        f.jumpT -= dt;
        const u = 1 - Math.max(0, f.jumpT) / T;
        f.pos.y = -0.25 + Math.sin(u * Math.PI) * 1.25;
        f.pitch = Math.cos(u * Math.PI) * 0.95;
        if (f.jumpT <= 0) this.onSplash?.(f.pos, 1.0);
      } else {
        f.pos.y += (want - f.pos.y) * Math.min(1, 0.8 * dt);
        f.pitch += ((f.pos.y - y0) / Math.max(1e-3, dt) * 0.6 - f.pitch) * Math.min(1, 4 * dt);
      }
      f.phase += dt * (4 + (Math.hypot(f.vel.x, f.vel.z) / Math.max(0.15, f.lengthM)) * 3.4);
    }

    this.tickSurface(dt);
    if (this.hasHero) this.tickHero(dt, anglerPos, noiseRadius, bed);
    else if (this.physics.phase === 'LureInWater') this.tickInterest(dt, bed);
    this.writeMatrices(elapsed);
  }

  /** Cá quẫy và cá nhảy ngoài tự nhiên: gợi ý chỗ có cá mà không cần vẽ vòng tròn lên mặt nước. */
  private tickSurface(dt: number) {
    if ((this.riseTimer -= dt) <= 0) {
      this.riseTimer = 0.7 + Math.random() * 1.6;
      const c = this.ambientFish.filter(f => !f.promoted && f.pos.y > -1.3);
      const f = c[Math.floor(Math.random() * c.length)];
      if (f) this.onRise?.(f.pos, 0.35 + Math.min(1.2, f.lengthM) * 0.55);
    }
    if ((this.jumpTimer -= dt) <= 0) {
      this.jumpTimer = 9 + Math.random() * 14;
      const c = this.ambientFish.filter(f => !f.promoted && f.pos.y > -1.6 && f.lengthM < 1.5 && f.body !== 'ray' && f.body !== 'flatfish' && f.body !== 'eel');
      const f = c[Math.floor(Math.random() * c.length)];
      if (f) { f.jumpT = 0.85; this.onSplash?.(f.pos, 0.9); }
    }
  }

  /** Độ hấp dẫn 0..~1.6 của mồi đối với một con cá. */
  public interestOf(f: AmbientFish, bed: BedFn): number {
    const lure = this.physics.active.lure, lp = this.physics.lurePos;
    const d = Math.hypot(f.pos.x - lp.x, f.pos.z - lp.z);
    if (d > 24 || f.pressureMemory > 0.75) return 0;
    const again = f.lingerT > 0 ? 2.2 : 1;
    const act = this.eco.activityMultiplier(f.species, -f.pos.y);
    const match = f.species.preferredLures.includes(lure.lureType) ? 1.5 : 0.55;
    const wantD = Math.min(lureDepth(lure.column), -bed(lp.x, lp.z));
    const dz = Math.abs(-f.pos.y - wantD);
    const depth = 0.3 + 0.7 * Math.exp(-Math.pow(dz / 3.2, 2));
    const vis = computeLineVisibility(this.physics.active.line, this.eco.turbidity01);
    const show = 0.45 + this.physics.presentationScore01 * 0.85;
    // Mồi nhỏ, dây nhỏ ít gọi được cá quá sức bộ cần.
    const over = fishPullKg(f.weightKg) / this.physics.active.line.breakingKg;
    const size = over > 0.9 ? Math.max(0.12, 1 - (over - 0.9) * 1.6) : 1;
    return again * act * match * depth * show * size * (1.15 - vis * f.species.sensory.vision * 0.35) * (1 - d / 30);
  }

  private tickInterest(dt: number, bed: BedFn) {
    let sum = 0, best = 0;
    const qs: number[] = [];
    const idle = this.physics.motion.isIdle, over = this.physics.motion.overwork01;
    // Để mồi nằm yên vẫn có cá tới, nhưng chậm hơn và thường là cá nhỏ.
    for (const f of this.ambientFish) { const q = f.jumpT > 0 ? 0 : this.interestOf(f, bed) * (idle ? 1 / (1 + f.weightKg * 0.12) : 1); qs.push(q); sum += q; best = Math.max(best, q); }
    if (sum <= 0) return;
    // Rủi ro theo giây: chờ trung vị ~9 s khi hợp mồi, ~20 s khi sai mồi.
    const rate = (0.035 + 0.085 * Math.min(1.5, best)) * (1 - over * 0.8) * this.biteMult;
    if (Math.random() > rate * dt) return;
    let r = Math.random() * qs.reduce((a, q) => a + q * q, 0);
    for (let i = 0; i < qs.length; i++) {
      r -= qs[i] * qs[i];
      if (r <= 0) { this.promote(this.ambientFish[i]); return; }
    }
  }

  private promote(f: AmbientFish) {
    this.hero = f;
    f.promoted = true;
    this.hasHero = true;
    this.heroSpecies = f.species;
    this.heroState = 'Notice';
    this.interest01 = 0.3 + 0.08 * Math.random() + (f.lingerT > 0 ? 0.12 : 0);
    this.overT = this.followSec = 0;
    f.lingerT = 0;
    this.heroPos.copy(f.pos);
    this.heroVel.copy(f.vel);
    this.heroWeightKg = f.weightKg;
    this.heroMorph = f.morph;
    this.timer = 0;
    this.nibblesLeft = Math.floor(Math.random() * 3) + (f.species.fightArchetype === 'BottomRoller' ? 1 : 0);
  }

  private tickHero(dt: number, anglerPos: THREE.Vector3, noiseRadius: number, bed: BedFn) {
    const f = this.hero!, lure = this.physics.lurePos, phase = this.physics.phase;
    this.timer += dt;

    if (this.heroState === 'HookedFight') {
      const fight = this.physics.fight;
      if (phase !== 'FishHooked' || !fight) { this.release(true); return; }
      this.heroPos.copy(fight.pos);
      this.heroPos.y += fight.jumpY;
      this.heroVel.copy(fight.vel);
      const sp = Math.hypot(this.heroVel.x, this.heroVel.z);
      if (sp > 0.15) {
        // Đầu cá bị dây ghì về phía người câu khi đang được thu vào.
        let h = Math.atan2(this.heroVel.x, this.heroVel.z);
        if (fight.lineSpeedMps < -0.1) h = Math.atan2(anglerPos.x - this.heroPos.x, anglerPos.z - this.heroPos.z);
        f.heading += this.steer(f.heading, h) * Math.min(1, 6 * dt);
      }
      f.pitch += (Math.max(-1, Math.min(1, fight.jumpY > 0.05 ? fight.vel.y * 0.25 : 0)) - f.pitch) * Math.min(1, 10 * dt);
      f.phase += dt * (6 + 16 * fight.stamina01 * (fight.stage === 'Tired' ? 0.35 : 1) + (fight.headshake ? 14 : 0));
      return this.syncHero();
    }

    if (phase !== 'LureInWater' && phase !== 'BiteWindow') { this.release(false); return; }
    if (this.heroState !== 'Strike' && this.heroState !== 'Commit' && this.heroPos.distanceTo(anglerPos) < noiseRadius * 0.7) {
      this.onEvent?.(`${f.species.commonNameVI} giật mình vì tiếng bước chân! Cúi [C] để đi êm hơn.`, 'warn');
      this.release(true);
      return;
    }

    _v.copy(lure).sub(this.heroPos);
    const dist = _v.length();
    f.heading += this.steer(f.heading, Math.atan2(_v.x, _v.z)) * Math.min(1, 5 * dt);
    let speed = 0;
    if (this.heroState === 'Notice') {
      if (this.timer > 0.6) { this.heroState = 'Follow'; this.timer = 0; this.onFollow?.(); }
    } else if (this.heroState === 'Follow' || this.heroState === 'Inspect') {
      this.tickFollow(dt, f, lure, anglerPos, bed);
      return;
    } else if (this.heroState === 'Commit') {
      speed = 5 + f.lengthM * 2;
      if (dist < 0.3 + f.lengthM * 0.35 || this.timer > 0.6) { this.strike(f, lure); return; }
    } else if (this.heroState === 'Nibble') {
      // Lượn quanh rồi rỉa 0–3 lần trước khi táp thật.
      speed = dist > 0.3 + f.lengthM * 0.5 ? 1.1 : 0.05;
      if (this.timer > 0.75) {
        this.timer = -Math.random() * 0.9;
        if (this.nibblesLeft-- > 0) {
          this.physics.notifyNibble();
          this.onRise?.(lure, 0.3);
        } else { this.strike(f, lure); return; }
      }
    } else if (this.heroState === 'Strike') {
      this.heroPos.lerp(lure, Math.min(1, 6 * dt));
    }
    if (speed > 0 && dist > 1e-3) {
      this.heroVel.copy(_v).multiplyScalar(speed / dist);
      this.heroPos.addScaledVector(this.heroVel, dt);
    }
    f.pitch += (Math.max(-0.7, Math.min(0.7, Math.atan2(_v.y, Math.max(0.6, Math.hypot(_v.x, _v.z))))) - f.pitch) * Math.min(1, 4 * dt);
    f.phase += dt * (5 + speed * 4);
    this.syncHero();
  }

  private strike(f: AmbientFish, lure: THREE.Vector3) {
    this.heroState = 'Strike';
    this.physics.notifyFishBite(this.heroPos, f.weightKg, f.species.fightArchetype, this.biteWindow(f));
    if (lure.y > -0.6) this.onSplash?.(lure, 0.9 + Math.min(1, f.lengthM));
    this.syncHero();
  }

  /** Cá bám sau mồi. Người chơi làm nó thích hơn hoặc chê đi bằng chính nhịp tay của mình. */
  private tickFollow(dt: number, f: AmbientFish, lure: THREE.Vector3, anglerPos: THREE.Vector3, bed: BedFn) {
    const m = this.physics.motion, want = this.heroRhythm, inspecting = this.heroState === 'Inspect';
    this.followSec += dt;
    const match = f.species.preferredLures.includes(this.physics.active.lure.lureType) ? 1 : 0.72;
    const s = Math.max(m.score(want), 0.45 * this.physics.presentationScore01), over = m.overwork01;
    let d: number;
    if (over > 0.05) d = -0.42 * over;
    else if (inspecting && m.pauseSec > 0.25 && m.pauseSec < 3) d = 0.32;   // đang ngắm mà mồi khựng lại: khó cưỡng
    else if (want !== 'still' && m.isIdle) d = 0.035;
    else d = (s - 0.27) * 0.23 * (s > 0.27 ? match : 1);
    this.interest01 = Math.max(0, Math.min(1, this.interest01 + d * dt));

    this.overT = over > 0.85 ? this.overT + dt : 0;
    if (inspecting && m.recentTwitches(0.7) >= 3) { this.refuse(f, 'overwork'); return; }
    if (this.interest01 <= 0.03 || this.overT > 1.1) { this.refuse(f, over > 0.3 ? 'overwork' : 'wrong'); return; }
    if (this.followSec > 55 || (inspecting && this.timer > 7)) { this.refuse(f, 'bored'); return; }
    if (this.followSec > 1.5 && (Math.hypot(lure.x - anglerPos.x, lure.z - anglerPos.z) < 4.2 || bed(lure.x, lure.z) > -0.3 - f.lengthM * 0.15)) { this.refuse(f, 'shore'); return; }

    // Đứng sau mồi, phía xa người câu; càng thích càng sát.
    const ox = lure.x - anglerPos.x, oz = lure.z - anglerPos.z, ol = Math.max(0.1, Math.hypot(ox, oz));
    const gap = (inspecting ? 0.28 : THREE.MathUtils.lerp(2.1, 0.9, this.interest01)) + f.lengthM * 0.5;
    const sway = Math.sin(this.followSec * 1.3 + f.id) * (inspecting ? 0.12 : 0.55);
    const tx = lure.x + (ox / ol) * gap - (oz / ol) * sway, tz = lure.z + (oz / ol) * gap + (ox / ol) * sway;
    const by = bed(this.heroPos.x, this.heroPos.z);
    const ty = Math.max(by + 0.12 + f.lengthM * 0.14, Math.min(-0.16 - f.lengthM * 0.12, lure.y - 0.08));
    const dx = tx - this.heroPos.x, dz = tz - this.heroPos.z, far = Math.hypot(dx, dz);
    const sp = Math.min(4.2, far * 1.9), k = Math.min(1, 5 * dt);
    this.heroVel.x += ((far > 0.02 ? (dx / far) * sp : 0) - this.heroVel.x) * k;
    this.heroVel.z += ((far > 0.02 ? (dz / far) * sp : 0) - this.heroVel.z) * k;
    this.heroPos.x += this.heroVel.x * dt; this.heroPos.z += this.heroVel.z * dt;
    const y0 = this.heroPos.y;
    this.heroPos.y += (ty - this.heroPos.y) * Math.min(1, 1.3 * dt);
    const v = Math.hypot(this.heroVel.x, this.heroVel.z);
    f.vel.set(this.heroVel.x, 0, this.heroVel.z);
    f.pitch += (THREE.MathUtils.clamp((this.heroPos.y - y0) / Math.max(1e-3, dt) * 0.5, -0.6, 0.6) - f.pitch) * Math.min(1, 4 * dt);
    f.phase += dt * (3.5 + v * 5 / Math.max(0.3, f.lengthM) + this.interest01 * 4);

    // Nước đục nên phải có dấu trên mặt: vệt gợn khi cá nổi, bong bóng khi cá đi sát đáy.
    if ((this.wakeT -= dt) <= 0) {
      const shallow = this.heroPos.y > -1.4;
      this.wakeT = shallow ? 0.42 : 1.1;
      if (far < 6) this.onRise?.(this.heroPos, shallow ? 0.22 + f.lengthM * 0.3 : 0.12);
    }
    const near = Math.hypot(lure.x - this.heroPos.x, lure.z - this.heroPos.z) < 1.5 + f.lengthM * 0.6;
    if (!inspecting && this.interest01 > 0.72 && near) { this.heroState = 'Inspect'; this.timer = 0; }
    else if (inspecting) {
      if (this.interest01 < 0.5) { this.heroState = 'Follow'; }
      else if (this.timer > 0.7 && this.interest01 > 0.9) {
        this.timer = 0;
        this.heroState = want === 'still' ? 'Nibble' : 'Commit';
      }
    }
    this.syncHero();
  }

  private refuse(f: AmbientFish, why: RefuseWhy) {
    this.onRefuse?.(why, this.heroRhythm);
    if (this.heroPos.y > -1.6) this.onSplash?.(this.heroPos, 0.35 + Math.min(0.5, f.lengthM * 0.3));
    f.refusals++;
    const again = f.refusals < 2 && why !== 'shore';
    f.lingerAt.copy(this.heroPos);
    this.release(!again);
    if (again) f.lingerT = 11; else f.refusals = 0;
    // quẫy đuôi phóng đi một đoạn rồi mới chậm lại
    f.vel.set(Math.sin(f.heading) * 3.2, 0, Math.cos(f.heading) * 3.2);
  }

  /** Cá dạn để lâu, cá nhanh và nhỏ nhả nhanh. */
  private biteWindow(f: AmbientFish): number {
    const base = f.species.fightArchetype === 'BottomRoller' ? 1.6 : f.species.fightArchetype === 'PelagicSprinter' ? 0.95 : 1.2;
    return Math.max(0.7, base + Math.min(0.4, f.weightKg * 0.01) - f.species.sensory.vision * 0.15);
  }

  /** Người chơi giật cần khi cá mới rỉa: cá hoảng bỏ đi. */
  public spookOnEarlyStrike(): boolean {
    if (this.heroState !== 'Nibble') return false;
    this.onEvent?.('Giật sớm quá! Đợi phao chìm hẳn rồi hãy giật.', 'warn');
    this.release(true);
    return true;
  }

  /** Vớt cá khi đã mệt và gần bờ. */
  public tryLand(): boolean {
    const f = this.hero;
    if (!f || !this.heroLandable) return false;
    const rec: CatchRecord = {
      species: f.species, weightKg: f.weightKg, lengthCm: lengthCmOf(f.species, f.weightKg), morph: f.morph,
      isIGFATrophy: f.weightKg >= f.species.maxIGFAWeightKg * 0.7,
      circleHookBonus: this.physics.active.lure.hookType === 'CircleHook',
      mapName: this.mapName, timeStr: new Date().toLocaleString('vi-VN')
    };
    this.physics.resetToIdle();
    // Con cá này rời hồ, một con khác cùng loài bơi vào từ xa.
    this.clearHero();
    this.relocate(f, this.lastBed, 45, 80);
    this.onCatch?.(rec);
    return true;
  }

  private syncHero() { this.hero!.pos.copy(this.heroPos); }

  private release(pressure: boolean) {
    if (this.hero) {
      this.hero.pos.y = Math.min(-0.4, this.hero.pos.y);
      if (pressure) this.hero.pressureMemory = 1;
      this.hero.heading += Math.PI * (0.7 + Math.random() * 0.6);
    }
    this.clearHero();
  }

  private clearHero() {
    if (this.hero) this.hero.promoted = false;
    this.hero = null;
    this.hasHero = false;
    this.heroSpecies = null;
    this.heroState = 'Patrol';
  }

  private writeMatrices(elapsed: number) {
    for (const f of this.ambientFish) {
      const b = this.batches.get(f.batch)!;
      const fast = Math.hypot(f.vel.x, f.vel.z) / Math.max(0.2, f.lengthM);
      const hooked = f.promoted && this.heroState === 'HookedFight';
      const amp = hooked ? 0.7 + 1.1 * this.heroStamina01 : Math.min(1.3, 0.55 + fast * 0.35);
      // Cá mệt ngửa bụng dần
      const roll = hooked && this.heroStamina01 < 0.2 ? (1 - this.heroStamina01 / 0.2) * 1.1 * Math.sin(elapsed * 1.7) : 0;
      _e.set(-f.pitch, f.heading, roll);
      _s.setScalar(f.lengthM * (BODIES[f.body].bill ? 0.86 : 1));
      b.set(f.slot, _m.compose(f.pos, _q.setFromEuler(_e), _s), f.phase, amp);
    }
    for (const b of this.batches.values()) b.commit();
  }

  private steer(from: number, to: number) { return Math.atan2(Math.sin(to - from), Math.cos(to - from)); }

  private disposeBatches() {
    for (const b of this.batches.values()) { this.group.remove(b.mesh); b.dispose(); }
    this.batches.clear();
  }

  private rollMorph(sp: SpeciesRecord): RareMorph {
    const r = Math.random(), m = sp.rareMorphs;
    if (r < m.albino) return 'Albino';
    if (r < m.albino + m.melanistic) return 'Melanistic';
    if (r < m.albino + m.melanistic + m.xanthic) return 'Xanthic';
    if (r > 0.994) return 'LegendaryScarred';
    return 'Normal';
  }
}
