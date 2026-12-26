import * as THREE from 'three';
import { NO_REFLECT_LAYER } from '../world/water';
import { MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import { computeLineVisibility, FishingPhysicsEngine } from '../physics/fishingPhysics';
import { BODIES, BodyKey, bodyOf } from '../fish/fishBodies';
import { FishBatch, fishKeyOf, fishVisual, RareMorph } from '../fish/fishMesh';
import { fishPullKg } from '../physics/fightSim';
import { EcoWeatherEngine } from './weather';

export { EcoWeatherEngine } from './weather';
export type { RareMorph } from '../fish/fishMesh';
export type HeroState = 'Patrol' | 'Approach' | 'Nibble' | 'Strike' | 'HookedFight';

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
  private jumpTimer = 9;
  private riseTimer = 1;
  private mapName = '';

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

  public populateForMap(map: MapManifestRecord, snags: THREE.Vector3[], bed: BedFn) {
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
      const weightKg = Math.max(0.12, sp.maxIGFAWeightKg * (0.035 + 0.93 * Math.pow(Math.random(), 2.7)));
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
        promoted: false, pressureMemory: 0, jumpT: 0, heading, pitch: 0, body, batch: fishKeyOf(sp), slot: 0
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

  public tick(dt: number, elapsed: number, anglerPos: THREE.Vector3, noiseRadius: number, shadow01: number, bed: BedFn) {
    const cur = this.eco.sampleCurrentXZ(this.physics.lurePos);
    const scare = noiseRadius * (0.75 + shadow01 * 0.45);

    for (const f of this.ambientFish) {
      if (f.promoted) continue;
      f.pressureMemory = Math.max(0, f.pressureMemory - 0.015 * dt);
      const cruise = 0.35 + 0.55 * Math.sqrt(f.lengthM);
      let speed = cruise * (0.75 + 0.35 * Math.sin(elapsed * 0.37 + f.phase));
      let turn = Math.sin(elapsed * 0.31 + f.phase * 3) * 0.5;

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
      if (bed(ax, az) > -minD || Math.abs(ax) > 62 || az > 82 || az < -16) {
        const l = bed(f.pos.x + Math.cos(f.heading) * look, f.pos.z - Math.sin(f.heading) * look);
        const r = bed(f.pos.x - Math.cos(f.heading) * look, f.pos.z + Math.sin(f.heading) * look);
        turn = Math.abs(f.pos.x) > 60 || f.pos.z > 80 ? this.steer(f.heading, Math.atan2(-f.pos.x, 34 - f.pos.z)) * 3 : l < r ? 2.6 : -2.6;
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
    if (this.hasHero) this.tickHero(dt, anglerPos, noiseRadius);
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
    return act * match * depth * show * size * (1.15 - vis * f.species.sensory.vision * 0.35) * (1 - d / 30);
  }

  private tickInterest(dt: number, bed: BedFn) {
    let sum = 0, best = 0;
    const qs: number[] = [];
    for (const f of this.ambientFish) { const q = f.jumpT > 0 ? 0 : this.interestOf(f, bed); qs.push(q); sum += q; best = Math.max(best, q); }
    if (sum <= 0) return;
    // Rủi ro theo giây: chờ trung vị ~6 s khi hợp mồi, ~15 s khi sai mồi.
    const rate = 0.03 + 0.1 * Math.min(1.5, best);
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
    this.heroState = 'Approach';
    this.heroPos.copy(f.pos);
    this.heroVel.copy(f.vel);
    this.heroWeightKg = f.weightKg;
    this.heroMorph = f.morph;
    this.timer = 0;
    this.nibblesLeft = Math.floor(Math.random() * 3) + (f.species.fightArchetype === 'BottomRoller' ? 1 : 0);
  }

  private tickHero(dt: number, anglerPos: THREE.Vector3, noiseRadius: number) {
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
    if (this.heroState !== 'Strike' && this.heroPos.distanceTo(anglerPos) < noiseRadius * 0.7) {
      this.onEvent?.(`${f.species.commonNameVI} giật mình vì tiếng bước chân! Cúi [C] để đi êm hơn.`, 'warn');
      this.release(true);
      return;
    }

    _v.copy(lure).sub(this.heroPos);
    const dist = _v.length();
    f.heading += this.steer(f.heading, Math.atan2(_v.x, _v.z)) * Math.min(1, 5 * dt);
    let speed = 0;
    if (this.heroState === 'Approach') {
      speed = Math.min(3.4, 0.5 + dist * 0.6 + f.lengthM * 0.4);
      if (dist < 0.35 + f.lengthM * 0.5) { this.heroState = 'Nibble'; this.timer = 0; }
      else if (this.timer > 14) { this.release(false); return; }
    } else if (this.heroState === 'Nibble') {
      // Lượn quanh rồi rỉa 0–3 lần trước khi táp thật.
      speed = dist > 0.3 + f.lengthM * 0.5 ? 1.1 : 0.05;
      if (this.timer > 0.75) {
        this.timer = -Math.random() * 0.9;
        if (this.nibblesLeft-- > 0) {
          this.physics.notifyNibble();
          this.onRise?.(lure, 0.3);
        } else {
          this.heroState = 'Strike';
          this.physics.notifyFishBite(this.heroPos, f.weightKg, f.species.fightArchetype, this.biteWindow(f));
          if (lure.y > -0.6) this.onSplash?.(lure, 0.9 + Math.min(1, f.lengthM));
        }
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
    f.pos.set((Math.random() - 0.5) * 90, -f.preferredDepthM, 62 + Math.random() * 14);
    f.weightKg = Math.max(0.12, f.species.maxIGFAWeightKg * (0.035 + 0.93 * Math.pow(Math.random(), 2.7)));
    f.lengthM = lengthCmOf(f.species, f.weightKg) / 100;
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
