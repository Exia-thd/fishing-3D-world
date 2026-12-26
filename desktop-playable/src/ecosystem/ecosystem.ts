import * as THREE from 'three';
import { MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import { computeLineVisibility, FishingPhysicsEngine } from '../physics/fishingPhysics';
import { RealisticAssetManager } from '../assets/assetManager';

export type RareMorph = 'Normal' | 'Albino' | 'Melanistic' | 'Xanthic' | 'LegendaryScarred';
export type HeroState = 'Patrol' | 'Investigate' | 'Strike' | 'HookedFight';

export interface AmbientFish {
  id: number;
  species: SpeciesRecord;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  weightKg: number;
  lengthM: number;
  morph: RareMorph;
  phaseOffset: number;
  preferredDepthM: number;
  promoted: boolean;
  pressureMemory: number;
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

export class EcoWeatherEngine {
  public timeOfDay = 6.6;
  public surfaceTempC = 27.5;
  public thermoclineDepthM = 7.5;
  public deepTempC = 17.0;
  public salinityPPT = 0.2;
  public turbidity01 = 0.30;
  public barometricHpa = 1011.2;
  public baroTrend3h = -2.1;
  public frontPhase: 'PreFrontFalling' | 'StableFair' | 'PostFrontHighClear' | 'ActiveStormFront' = 'PreFrontFalling';
  public tidalStage: 'Incoming' | 'Outgoing' | 'SlackHigh' | 'SlackLow' = 'Incoming';
  public solunarMult = 1.32;
  public windWorld = new THREE.Vector3(1.8, 0, -4.2);
  public cloudCover01 = 0.38;
  public lightIntensity01 = 0.78;

  public configureForMap(map: MapManifestRecord) {
    this.surfaceTempC = map.baseWaterTempC;
    this.deepTempC = Math.max(3.5, map.baseWaterTempC - 9.5);
    this.thermoclineDepthM = map.baseWaterTempC > 22 ? 7.5 : map.baseWaterTempC > 14 ? 10.5 : 15;
    this.salinityPPT = map.salinityPPT;
    this.turbidity01 = map.salinityPPT > 30 ? 0.14 : map.salinityPPT > 2 ? 0.42 : 0.28;
  }

  public get sunElevationDeg(): number {
    return Math.sin(((this.timeOfDay - 6) / 12) * Math.PI) * 72;
  }

  public tick(dt: number, elapsedSec: number) {
    this.timeOfDay = (this.timeOfDay + (dt * 0.45) / 60) % 24;
    const wave = Math.sin(elapsedSec * 0.012);
    this.baroTrend3h += (wave * 2.6 - this.baroTrend3h) * dt * 0.05;
    this.barometricHpa = Math.max(990, Math.min(1032, this.barometricHpa + this.baroTrend3h * 0.002 * dt));

    if (this.baroTrend3h <= -1.6) { this.frontPhase = 'PreFrontFalling'; this.cloudCover01 += (0.58 - this.cloudCover01) * dt * 0.1; }
    else if (this.barometricHpa < 998) { this.frontPhase = 'ActiveStormFront'; this.cloudCover01 += (0.88 - this.cloudCover01) * dt * 0.1; }
    else if (this.baroTrend3h > 1.4) { this.frontPhase = 'PostFrontHighClear'; this.cloudCover01 += (0.12 - this.cloudCover01) * dt * 0.1; }
    else { this.frontPhase = 'StableFair'; this.cloudCover01 += (0.30 - this.cloudCover01) * dt * 0.1; }

    const rawSun = Math.max(0.18, Math.sin((Math.max(10, this.sunElevationDeg) * Math.PI) / 180));
    this.lightIntensity01 = rawSun * (1 - this.cloudCover01 * 0.45);

    const tgtWind = this.frontPhase === 'PreFrontFalling' ? 7.0 : this.frontPhase === 'ActiveStormFront' ? 10.2 : 3.4;
    const desWind = new THREE.Vector3(Math.sin(elapsedSec * 0.03) * 0.55, 0, -1).normalize().multiplyScalar(tgtWind);
    this.windWorld.lerp(desWind, dt * 0.12);

    const tidePhase = (this.timeOfDay / 12.42) * Math.PI * 2;
    const tv = Math.cos(tidePhase);
    this.tidalStage = Math.abs(tv) < 0.18 ? (Math.sin(tidePhase) >= 0 ? 'SlackHigh' : 'SlackLow') : tv > 0 ? 'Incoming' : 'Outgoing';

    const dawnDusk = Math.abs(this.timeOfDay - 6.2) < 1.6 || Math.abs(this.timeOfDay - 18) < 1.6 ? 0.3 : 0;
    this.solunarMult = 1.0 + dawnDusk + (Math.sin(this.timeOfDay * 0.52) > 0.4 ? 0.25 : 0);
  }

  public sampleTempC(depthM: number): number {
    const t = 1 / (1 + Math.exp(-(Math.max(0, depthM) - this.thermoclineDepthM) * 0.95));
    return this.surfaceTempC + (this.deepTempC - this.surfaceTempC) * t;
  }

  public sampleDO(depthM: number): number {
    const temp = this.sampleTempC(depthM);
    const sat = 12.2 - 5.0 * Math.max(0, Math.min(1, (temp - 4) / 28));
    const preDawn = Math.exp(-Math.pow((this.timeOfDay - 5.2) / 1.8, 2)) * 1.2;
    const deepDrop = depthM > this.thermoclineDepthM ? Math.min(3.0, (depthM - this.thermoclineDepthM) * 0.25) : 0;
    return Math.max(2.0, Math.min(14, sat - preDawn - deepDrop + this.windWorld.length() * 0.08));
  }

  public sampleCurrentXZ(pos: THREE.Vector3): THREE.Vector2 {
    const tf = this.salinityPPT > 0.5
      ? (this.tidalStage === 'Incoming' ? 1 : this.tidalStage === 'Outgoing' ? -1 : 0.15)
      : 0.72;
    return new THREE.Vector2(0.5 * tf, Math.sin(pos.x * 0.03 + pos.z * 0.02) * 0.24 * tf);
  }

  public activityMultiplier(sp: SpeciesRecord, depthM: number): number {
    const temp = this.sampleTempC(depthM);
    const doMg = this.sampleDO(depthM);
    const tOk = temp >= sp.tempMinC && temp <= sp.tempMaxC ? 1 : Math.max(0.3, 1 - Math.min(Math.abs(temp - sp.tempMinC), Math.abs(temp - sp.tempMaxC)) * 0.09);
    const doOk = doMg >= sp.minDO ? 1 : Math.max(0.35, doMg / Math.max(1, sp.minDO));
    const front = this.frontPhase === 'PreFrontFalling' ? 1.32 : this.frontPhase === 'PostFrontHighClear' && sp.hasSwimBladder ? 0.78 : 1.05;
    return Math.max(0.2, Math.min(2.3, tOk * doOk * front * this.solunarMult));
  }
}

export class TwoTierFishSystem {
  public ambientFish: AmbientFish[] = [];
  public catchHistory: CatchRecord[] = [];
  public submergedSnags: THREE.Vector3[] = [];
  public activeBiomeSpecies: SpeciesRecord[] = [];

  public hasHero = false;
  public heroState: HeroState = 'Patrol';
  public heroSpecies: SpeciesRecord | null = null;
  public heroPos = new THREE.Vector3();
  public heroVel = new THREE.Vector3();
  public heroWeightKg = 0;
  public heroMorph: RareMorph = 'Normal';
  public heroStamina01 = 1;

  private heroSourceIdx = -1;
  private heroOxygenDebt = 0;
  private heroHeadshakeCd = 2.5;
  private heroInvestigateTimer = 0;
  private heroJumpTimer = 0;

  // Photorealistic PBR Fish Pool + Visible Surface Ripple Rings!
  private visibleFishGroup = new THREE.Group();
  private visibleFishMeshes: THREE.Object3D[] = [];
  private surfaceRings: THREE.Mesh[] = [];
  private fishMixers: THREE.AnimationMixer[] = [];
  private heroMixer: THREE.AnimationMixer | null = null;
  private heroContainer = new THREE.Group();
  private currentMapName = 'Hồ Trị An';
  private jumpAmbientTimer = 2.5;

  public onCatch?: (rec: CatchRecord) => void;
  public onEvent?: (msg: string, kind?: 'info' | 'warn' | 'alert' | 'good') => void;
  public onSplash?: (pos: THREE.Vector3, size: number) => void;

  constructor(
    private scene: THREE.Scene,
    private allSpecies: SpeciesRecord[],
    private eco: EcoWeatherEngine,
    private physics: FishingPhysicsEngine,
    private assets: RealisticAssetManager
  ) {
    this.scene.add(this.visibleFishGroup);
    this.scene.add(this.heroContainer);
    this.heroContainer.visible = false;

    this.physics.onLineSnapped = () => this.demoteHero(true);
    this.physics.onFishSpitHook = () => this.demoteHero(true);
  }

  public populateForMap(map: MapManifestRecord, snags: THREE.Vector3[], bedHeight: (x: number, z: number) => number) {
    this.currentMapName = map.displayNameVI;
    this.submergedSnags = snags;
    this.clearHero();
    this.ambientFish = [];

    while (this.visibleFishGroup.children.length > 0) {
      this.visibleFishGroup.remove(this.visibleFishGroup.children[0]);
    }
    this.visibleFishMeshes = [];
    this.surfaceRings = [];
    this.fishMixers = [];

    const matched = this.allSpecies.filter(s => s.biomes.includes(map.biomeId));
    this.activeBiomeSpecies = matched.length > 0 ? matched : this.allSpecies.slice(0, 16);

    const totalCount = 110;
    const pbrVisibleCount = 30; // 30 real 3D PBR fish clearly visible swimming near shore & mid-water!
    const ringGeo = new THREE.RingGeometry(0.62, 0.86, 24);
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < totalCount; i++) {
      const sp = this.activeBiomeSpecies[i % this.activeBiomeSpecies.length];
      const isSurfaceFeeder = i < 18;
      // Concentrate 18 surface fish right in the prime front bay (x = -24..+24, z = 5..26) so you IMMEDIATELY see real 3D fish swimming!
      const rx = isSurfaceFeeder ? (Math.random() - 0.5) * 42 : (Math.random() - 0.5) * 86;
      const rz = isSurfaceFeeder ? 5.5 + Math.random() * 22 : 12 + Math.random() * 54;
      const bedY = bedHeight(rx, rz);
      const avail = Math.max(0.6, -bedY);
      const prefD = isSurfaceFeeder
        ? 0.14 + Math.random() * 0.28
        : Math.max(0.55, Math.min(avail - 0.3, sp.depthMinM + Math.random() * Math.min(sp.depthMaxM - sp.depthMinM, avail)));
      const roll = Math.pow(Math.random(), 1.8);
      const weightKg = Math.max(1.2, sp.maxIGFAWeightKg * 0.12 + roll * sp.maxIGFAWeightKg * 0.85);
      // Generous, clearly visible real 3D fish sizes (0.95m - 2.3m) so you unmistakably see every fish model through the water!
      const lenM = Math.max(0.95, Math.min(2.35, Math.pow((weightKg * 1000) / Math.max(0.002, sp.allometryA), 1 / sp.allometryB) * 0.012));
      const morph = this.rollMorph(sp);

      this.ambientFish.push({
        id: i,
        species: sp,
        pos: new THREE.Vector3(rx, -prefD, rz),
        vel: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().multiplyScalar(1.4),
        weightKg,
        lengthM: lenM,
        morph,
        phaseOffset: Math.random() * 6.28,
        preferredDepthM: prefD,
        promoted: false,
        pressureMemory: 0
      });

      if (i < pbrVisibleCount) {
        const fishModelKey = this.pickFishModelKey(sp);
        const res = this.assets.cloneRealisticFish(fishModelKey, lenM, this.morphColor(morph, sp.habitat));
        if (res) {
          this.visibleFishGroup.add(res.obj);
          this.visibleFishMeshes.push(res.obj);
          if (res.mixer) this.fishMixers.push(res.mixer);
        }
        if (i < 12) {
          const rMat = new THREE.MeshBasicMaterial({ color: 0xb8f8ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
          const ring = new THREE.Mesh(ringGeo, rMat);
          ring.position.set(rx, 0.10, rz);
          ring.renderOrder = 11;
          this.visibleFishGroup.add(ring);
          this.surfaceRings.push(ring);
        }
      }
    }

    this.onEvent?.(`Hệ sinh thái ${map.displayNameVI}: ${totalCount} cá thật thuộc ${this.activeBiomeSpecies.length} loài.`, 'info');
  }

  public tick(dt: number, elapsedSec: number, anglerPos: THREE.Vector3, noiseRadius: number, shadow01: number, bedHeight: (x: number, z: number) => number) {
    const lureActive = this.physics.phase === 'LureInWater' || this.physics.phase === 'BiteWindow';
    const lurePos = this.physics.lurePos;
    const cur = this.eco.sampleCurrentXZ(lurePos);

    for (let i = 0; i < this.ambientFish.length; i++) {
      const f = this.ambientFish[i];
      if (f.promoted) {
        if (i < this.visibleFishMeshes.length) this.visibleFishMeshes[i].visible = false;
        continue;
      }

      f.pressureMemory = Math.max(0, f.pressureMemory - 0.015 * dt);

      const dxA = f.pos.x - anglerPos.x;
      const dzA = f.pos.z - anglerPos.z;
      const distA = Math.hypot(dxA, dzA);
      if (distA < noiseRadius * (0.75 + shadow01 * 0.45)) {
        const inv = 1 / Math.max(0.1, distA);
        f.vel.lerp(new THREE.Vector3(dxA * inv * 3.6, 0, dzA * inv * 3.6), 4 * dt);
        f.pressureMemory = Math.min(1, f.pressureMemory + 0.32 * dt);
      } else {
        const angle = Math.sin(elapsedSec * 0.45 + f.phaseOffset) * 0.55 * dt;
        const cs = Math.cos(angle), sn = Math.sin(angle);
        const vx = f.vel.x * cs - f.vel.z * sn;
        const vz = f.vel.x * sn + f.vel.z * cs;
        const des = new THREE.Vector3(vx, 0, vz).normalize().multiplyScalar(1.25).add(new THREE.Vector3(cur.x * 0.25, 0, cur.y * 0.25));
        if (Math.abs(f.pos.x) > 50 || f.pos.z < 7 || f.pos.z > 80) {
          des.set(-f.pos.x, 0, 40 - f.pos.z).normalize().multiplyScalar(1.9);
        }
        f.vel.lerp(des, 2.4 * dt);
      }

      f.pos.addScaledVector(f.vel, dt);
      const bedY = bedHeight(f.pos.x, f.pos.z);
      // Keep first 18 surface feeders right in the front clear-water zone so they're always visibly cruising!
      if (i < 18 && (Math.abs(f.pos.x) > 26 || f.pos.z < 5 || f.pos.z > 30)) {
        f.vel.lerp(new THREE.Vector3(-f.pos.x, 0, 15 - f.pos.z).normalize().multiplyScalar(1.8), 4 * dt);
      }
      const tgtY = i < 18 ? -f.preferredDepthM : Math.max(bedY + 0.35, Math.min(-0.35, -f.preferredDepthM));
      f.pos.y += (tgtY - f.pos.y) * Math.min(1, 2.8 * dt);

      if (!this.hasHero && lureActive && f.pressureMemory < 0.75) {
        const dLure = f.pos.distanceTo(lurePos);
        if (dLure < 22) {
          const act = this.eco.activityMultiplier(f.species, -f.pos.y);
          const lureMatch = f.species.preferredLures.includes(this.physics.active.lure.lureType) ? 1.45 : 1.0;
          const vis = computeLineVisibility(this.physics.active.line, this.eco.turbidity01);
          const curiosity = act * lureMatch * (0.65 + this.physics.presentationScore01 * 0.85) * (1.18 - vis * f.species.sensory.vision * 0.35);
          if (curiosity > 0.52) {
            f.promoted = true;
            this.promoteToHero(i, f);
            continue;
          }
        }
      }

      if (i < this.visibleFishMeshes.length) {
        const m = this.visibleFishMeshes[i];
        m.visible = true;
        m.position.copy(f.pos);
        m.lookAt(f.pos.x + f.vel.x, f.pos.y, f.pos.z + f.vel.z);
        m.rotateY(Math.sin(elapsedSec * 7.5 + f.phaseOffset) * 0.14);
      }
      if (i < this.surfaceRings.length) {
        const ring = this.surfaceRings[i];
        ring.visible = !f.promoted;
        ring.position.set(f.pos.x, 0.09, f.pos.z);
        const pulse = ((elapsedSec * 0.85 + f.phaseOffset) % 1);
        ring.scale.setScalar(0.6 + pulse * 1.9);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.65;
      }
    }

    // Periodic ambient fish jumping high out of the water so you literally see real 3D fish leaping!
    this.jumpAmbientTimer -= dt;
    if (this.jumpAmbientTimer <= 0 && this.ambientFish.length >= 18) {
      this.jumpAmbientTimer = 2.0 + Math.random() * 1.8;
      const jumper = this.ambientFish[Math.floor(Math.random() * 18)];
      if (!jumper.promoted) {
        jumper.pos.y = 1.15; // Clear high breach above water surface!
        this.onSplash?.(new THREE.Vector3(jumper.pos.x, 0, jumper.pos.z), 1.55);
      }
    }

    for (let m = 0; m < this.fishMixers.length; m++) {
      this.fishMixers[m].update(dt);
    }
    if (this.heroMixer) this.heroMixer.update(dt);

    if (this.hasHero) {
      this.tickHero(dt, elapsedSec, anglerPos, noiseRadius, lurePos, bedHeight);
    }
  }

  private promoteToHero(idx: number, f: AmbientFish) {
    this.hasHero = true;
    this.heroSourceIdx = idx;
    this.heroSpecies = f.species;
    this.heroState = 'Investigate';
    this.heroPos.copy(f.pos);
    this.heroVel.copy(f.vel);
    this.heroWeightKg = f.weightKg;
    this.heroMorph = f.morph;
    this.heroStamina01 = 1;
    this.heroOxygenDebt = 0;
    this.heroInvestigateTimer = 0;
    this.heroHeadshakeCd = 2.6;
    this.heroJumpTimer = 0;

    while (this.heroContainer.children.length > 0) {
      this.heroContainer.remove(this.heroContainer.children[0]);
    }
    const res = this.assets.cloneRealisticFish(this.pickFishModelKey(f.species), f.lengthM * 1.15, this.morphColor(f.morph, f.species.habitat));
    this.heroMixer = null;
    if (res) {
      this.heroContainer.add(res.obj);
      this.heroMixer = res.mixer;
    }
    this.heroContainer.visible = true;
    this.heroContainer.position.copy(this.heroPos);

    this.onEvent?.(`Cá đang tiếp cận mồi: ${f.species.commonNameVI} (~${f.weightKg.toFixed(1)} kg)!`, 'info');
  }

  private tickHero(dt: number, elapsedSec: number, anglerPos: THREE.Vector3, noiseRadius: number, lurePos: THREE.Vector3, bedHeight: (x: number, z: number) => number) {
    if (!this.heroSpecies) return;

    if (this.heroState === 'Investigate') {
      if (this.physics.phase !== 'LureInWater') { this.demoteHero(false); return; }
      if (this.heroPos.distanceTo(anglerPos) < noiseRadius * 0.7) {
        this.onEvent?.(`${this.heroSpecies.commonNameVI} giật mình bởi tiếng bước chân! Hãy cúi [C] để ẩn nấp.`, 'warn');
        this.demoteHero(true);
        return;
      }
      const toLure = lurePos.clone().sub(this.heroPos);
      const dist = toLure.length();
      this.heroVel.lerp(toLure.normalize().multiplyScalar(2.8), 4.5 * dt);
      this.heroPos.addScaledVector(this.heroVel, dt);
      this.heroInvestigateTimer += dt;

      if (dist < 1.2) {
        this.heroState = 'Strike';
        this.physics.notifyFishBite(this.heroPos);
        this.onSplash?.(this.heroPos, 1.0);
      } else if (dist > 26 || this.heroInvestigateTimer > 8.5) {
        this.demoteHero(false);
        return;
      }
    } else if (this.heroState === 'Strike') {
      if (this.physics.phase === 'FishHooked') {
        this.heroState = 'HookedFight';
        this.onSplash?.(this.heroPos, 1.5);
      } else if (this.physics.phase !== 'BiteWindow') {
        this.demoteHero(true);
        return;
      } else {
        this.heroPos.lerp(lurePos, 6 * dt);
      }
    } else if (this.heroState === 'HookedFight') {
      if (this.physics.phase !== 'FishHooked') { this.demoteHero(true); return; }
      this.simulateFight(dt, elapsedSec, anglerPos, bedHeight);
    }

    this.heroContainer.position.copy(this.heroPos);
    if (this.heroVel.lengthSq() > 0.04) {
      this.heroContainer.lookAt(this.heroPos.x + this.heroVel.x, this.heroPos.y + this.heroVel.y * 0.4, this.heroPos.z + this.heroVel.z);
      // Violent thrashing wiggle during fight!
      const thrash = this.heroState === 'HookedFight' ? 0.34 : 0.14;
      this.heroContainer.rotateY(Math.sin(elapsedSec * 18) * thrash);
    }
  }

  private simulateFight(dt: number, elapsedSec: number, anglerPos: THREE.Vector3, bedHeight: (x: number, z: number) => number) {
    if (!this.heroSpecies) return;
    const fromA = this.heroPos.clone().sub(anglerPos);
    const distA = fromA.length();
    const away = new THREE.Vector3(fromA.x, 0, fromA.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    away.normalize();

    const dragWork = Math.max(0.55, this.physics.lineTensionKg / Math.max(1.5, this.heroWeightKg * 0.42));
    this.heroOxygenDebt = Math.min(1, this.heroOxygenDebt + dragWork * 0.055 * dt);
    this.heroStamina01 = Math.max(0, 1 - this.heroOxygenDebt);

    let fightDir = away.clone();
    let burst = 1.0;
    let headshake = false;
    let rubbing = false;
    this.heroHeadshakeCd -= dt;
    const arch = this.heroSpecies.fightArchetype;

    if (arch === 'ReefDiver' || arch === 'CoverSnagger') {
      let bestD = 999;
      let snag: THREE.Vector3 | null = null;
      for (const s of this.submergedSnags) {
        const d = this.heroPos.distanceTo(s);
        if (d < bestD) { bestD = d; snag = s; }
      }
      if (snag && bestD < 24) fightDir = snag.clone().sub(this.heroPos).normalize();
      if (bestD < 2.5) rubbing = true;
      fightDir.y = -0.35;
      burst = 1.22;
    } else if (arch === 'PelagicSprinter') {
      fightDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(elapsedSec * 0.9) * 0.45);
      burst = 1.42;
    } else if (arch === 'BottomRoller') {
      fightDir.y = -0.45;
      fightDir.normalize();
      burst = 1.12;
    } else {
      fightDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(elapsedSec * 2.1) * 0.85);
      if (this.heroHeadshakeCd <= 0 && this.heroStamina01 > 0.22) {
        headshake = true;
        this.heroJumpTimer = 0.85;
        this.heroHeadshakeCd = 4.2 + Math.random() * 2.8;
        this.onSplash?.(new THREE.Vector3(this.heroPos.x, 0, this.heroPos.z), 1.8);
      }
    }

    if (this.heroHeadshakeCd <= 0 && !headshake && this.heroStamina01 > 0.25) {
      headshake = true;
      this.heroHeadshakeCd = 5.0 + Math.random() * 2.5;
    }

    const baseN = Math.max(20, Math.min(240, this.heroWeightKg * 6.2));
    const pullN = baseN * burst * (0.28 + 0.85 * this.heroStamina01);
    const anglerN = this.physics.lineTensionKg * 9.80665;
    const netSpd = (pullN - anglerN * 0.92) * 0.045;

    const desVel = netSpd >= 0
      ? fightDir.multiplyScalar(Math.max(0.6, Math.min(8.0, netSpd + 0.7)))
      : away.clone().multiplyScalar(-Math.max(1.1, Math.min(4.8, -netSpd + 1.4)));

    if (this.heroJumpTimer > 0) {
      this.heroJumpTimer -= dt;
      desVel.y = Math.sin((this.heroJumpTimer / 0.85) * Math.PI) * 5.2;
    }

    this.heroVel.lerp(desVel, 5 * dt);
    this.heroPos.addScaledVector(this.heroVel, dt);
    const bedY = bedHeight(this.heroPos.x, this.heroPos.z);
    this.heroPos.y = Math.max(bedY + 0.28, Math.min(this.heroJumpTimer > 0 ? 2.1 : -0.18, this.heroPos.y));

    this.physics.updateHookedFish(this.heroPos, pullN, headshake, rubbing);

    if (distA < 4.2 && this.heroStamina01 < 0.42) {
      const lengthCm = Math.pow((this.heroWeightKg * 1000) / Math.max(0.002, this.heroSpecies.allometryA), 1 / this.heroSpecies.allometryB);
      const rec: CatchRecord = {
        species: this.heroSpecies,
        weightKg: this.heroWeightKg,
        lengthCm,
        morph: this.heroMorph,
        isIGFATrophy: this.heroWeightKg >= this.heroSpecies.maxIGFAWeightKg * 0.7,
        circleHookBonus: this.physics.active.lure.hookType === 'CircleHook',
        mapName: this.currentMapName,
        timeStr: new Date().toLocaleTimeString()
      };
      this.catchHistory.unshift(rec);
      this.onCatch?.(rec);
      this.onEvent?.(`LÊN CÁ THÀNH CÔNG! ${rec.species.commonNameVI} — ${rec.weightKg.toFixed(2)} kg (${rec.lengthCm.toFixed(0)} cm) [${rec.morph}]!`, 'good');
      this.physics.resetToIdle();
      this.demoteHero(true);
    }
  }

  private demoteHero(addPressure: boolean) {
    if (this.hasHero && this.heroSourceIdx >= 0 && this.heroSourceIdx < this.ambientFish.length) {
      const a = this.ambientFish[this.heroSourceIdx];
      a.promoted = false;
      a.pos.set(this.heroPos.x, Math.min(-1.2, this.heroPos.y), Math.max(12, this.heroPos.z));
      if (addPressure) a.pressureMemory = 1.0;
    }
    this.clearHero();
  }

  private clearHero() {
    this.hasHero = false;
    this.heroSourceIdx = -1;
    this.heroSpecies = null;
    this.heroState = 'Patrol';
    this.heroContainer.visible = false;
  }

  private rollMorph(sp: SpeciesRecord): RareMorph {
    const r = Math.random();
    if (r < sp.rareMorphs.albino) return 'Albino';
    if (r < sp.rareMorphs.albino + sp.rareMorphs.melanistic) return 'Melanistic';
    if (r < sp.rareMorphs.albino + sp.rareMorphs.melanistic + sp.rareMorphs.xanthic) return 'Xanthic';
    if (r > 0.994) return 'LegendaryScarred';
    return 'Normal';
  }

  private pickFishModelKey(sp: SpeciesRecord): string {
    const n = (sp.commonNameEN + ' ' + sp.scientificName).toLowerCase();
    if (/catfish|pangasi|silurus|clarias|bagarius|wallago|piraiba|hemibagrus|ictalurus|brachyplatystoma/.test(n)) return 'catfish';
    if (/trout|salmon|char|grayling|taimen|oncorhynchus|salmo|salvelinus/.test(n)) return 'trout';
    if (/bass|snakehead|channa|perch|crappie|sunfish|pike|muskie|walleye|micropterus/.test(n)) return 'bass';
    if (/carp|barb|catlocarpio|bream|tench|roach|rudd|mahseer|cyprinus/.test(n)) return 'carp';
    if (/tuna|marlin|swordfish|sailfish|mackerel|wahoo|trevally|amberjack|thunnus|caranx/.test(n)) return 'tuna';
    return 'barramundi';
  }

  private morphColor(m: RareMorph, habitat: string): number {
    if (m === 'Albino') return 0xfff3dc;
    if (m === 'Melanistic') return 0x222831;
    if (m === 'Xanthic') return 0xffcf33;
    if (m === 'LegendaryScarred') return 0xf27d3b;
    if (habitat === 'CoralReef') return 0x36b5c9;
    if (habitat === 'OffshorePelagic') return 0x2a69b5;
    if (habitat === 'Coldwater') return 0x7cb8ad;
    return 0xdde6e3;
  }
}
