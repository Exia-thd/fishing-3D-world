import * as THREE from 'three';
import { LureMotion } from './lureRhythm';
import { FightSim, FightTell, FightTackle, FightWorld } from './fightSim';

export type RodClass =
  | 'UltralightFinesse'
  | 'Baitcasting'
  | 'CarpFeeder'
  | 'Surfcasting'
  | 'FlyFishing'
  | 'IceFishing'
  | 'JiggingPopping'
  | 'OffshoreBigGame';

export type RodAction = 'ExtraFast' | 'Fast' | 'ModerateFast' | 'Moderate' | 'Slow';
export type ReelType = 'Spinning' | 'Baitcasting' | 'BigPit' | 'LeverDrag2Speed';
export type BrakeType = 'Magnetic' | 'Centrifugal' | 'DigitalControlDC';
export type LineMaterial = 'Monofilament' | 'Fluorocarbon' | 'PEBraid';
export type KnotType = 'SimpleClinch' | 'Palomar' | 'UniKnot' | 'FGKnot' | 'PRKnot';
export type HookType = 'JHook' | 'WormEWG' | 'CircleHook' | 'TrebleHook';
export type LureColumn = 'Topwater' | 'Subsurface' | 'BottomFinesse' | 'FlyNatural';

export interface RodSpec {
  id: string;
  name: string;
  rodClass: RodClass;
  power: string;
  action: RodAction;
  lengthMeters: number;
  baseEI: number;
  maxLoadKg: number;
}

export interface ReelSpec {
  id: string;
  name: string;
  reelType: ReelType;
  fullSpoolMm: number;
  coreMm: number;
  gearRatio: number;
  maxBaseDragKg: number;
  lineCapacityM: number;
  spoolInertia: number;
  brakeType: BrakeType;
  brakeDial: number;       // 0..1
  spoolTension: number;    // 0..1
  dragNormalized: number;  // 0..1
}

export interface LineSpec {
  name: string;
  material: LineMaterial;
  diameterMm: number;
  breakingKg: number;
  refractiveIndex: number; // Water=1.33, Fluoro=1.42, PE=1.51, Mono=1.53
  workingStretch: number;
  abrasionResistance: number;
  knotType: KnotType;
  hasFluoroLeader: boolean;
}

export interface LureSpec {
  id: string;
  name: string;
  column: LureColumn;
  lureType: string;
  massGrams: number;
  frontalAreaCm2: number;
  dragCoeff: number;
  targetDiveM: number;
  sinkRateMps: number;
  hookType: HookType;
  hookSize: string;
  colorHex: number;
}

export interface TackleLoadout {
  slotName: string;
  rod: RodSpec;
  reel: ReelSpec;
  line: LineSpec;
  lure: LureSpec;
}

export interface ElasticaResult {
  localPositions: THREE.Vector3[];
  tipDeflectionDeg: number;
  tipQuarterRatio: number;
  storedEnergyJ: number;
  shockDamping: number;
  tipWorldPos: THREE.Vector3;
}

export interface SpoolState {
  remainingLineM: number;
  fillFraction: number;
  currentDiameterMm: number;
  cmPerTurn: number;
  baseDragKg: number;
  effectiveDragKg: number;
  dragSurgePercent: number;
  dragTempC: number;
  isOverheating: boolean;
  isDepletionWarning: boolean;
}

export type AnglingPhase =
  | 'Idle'
  | 'ChargingCast'
  | 'LureInFlight'
  | 'Winding'
  | 'LureInWater'
  | 'BiteWindow'
  | 'FishHooked';

export const FIXED_DT = 1 / 120;
const GRAVITY = 9.80665;
/** Tốc độ thu dây khi bỏ chạy (m/s). */
const WIND_MPS = 15;
const AIR_DENSITY = 1.225;

export function createDefaultSlots(): TackleLoadout[] {
  return [
    {
      slotName: '1: Baitcast DC (Lóc / Bass)',
      rod: {
        id: 'rod_bc_h_xf',
        name: 'Apex Baitcast 7\'0" H (Extra-Fast)',
        rodClass: 'Baitcasting',
        power: 'H',
        action: 'ExtraFast',
        lengthMeters: 2.13,
        baseEI: 65,
        maxLoadKg: 14
      },
      reel: {
        id: 'reel_dc',
        name: 'Apex DC-1000 Baitcaster',
        reelType: 'Baitcasting',
        fullSpoolMm: 34,
        coreMm: 16,
        gearRatio: 7.4,
        maxBaseDragKg: 9.0,
        lineCapacityM: 150,
        spoolInertia: 0.0000085,
        brakeType: 'DigitalControlDC',
        brakeDial: 0.5,
        spoolTension: 0.35,
        dragNormalized: 0.65
      },
      line: {
        name: 'PE Braid 22 kg + FG Fluoro Leader',
        material: 'PEBraid',
        diameterMm: 0.28,
        breakingKg: 22,
        refractiveIndex: 1.51,
        workingStretch: 0.02,
        abrasionResistance: 0.72,
        knotType: 'FGKnot',
        hasFluoroLeader: true
      },
      lure: {
        id: 'lure_frog',
        name: 'Hollow-Body Frog 18g (Nhái Hơi)',
        column: 'Topwater',
        lureType: 'HollowBodyFrog',
        massGrams: 18,
        frontalAreaCm2: 5.4,
        dragCoeff: 0.88,
        targetDiveM: 0,
        sinkRateMps: -0.45,
        hookType: 'WormEWG',
        hookSize: '4/0',
        colorHex: 0x38d86b
      }
    },
    {
      slotName: '2: Finesse UL (Suối / Trout / Bass)',
      rod: {
        id: 'rod_ul_mod',
        name: 'Sylph Finesse 6\'7" ML (Moderate)',
        rodClass: 'UltralightFinesse',
        power: 'ML',
        action: 'Moderate',
        lengthMeters: 2.01,
        baseEI: 44,
        maxLoadKg: 7.5
      },
      reel: {
        id: 'reel_ul',
        name: 'Sylph Finesse 2500',
        reelType: 'Spinning',
        fullSpoolMm: 45,
        coreMm: 22,
        gearRatio: 5.2,
        maxBaseDragKg: 5.5,
        lineCapacityM: 170,
        spoolInertia: 0.000006,
        brakeType: 'Magnetic',
        brakeDial: 0.35,
        spoolTension: 0.25,
        dragNormalized: 0.55
      },
      line: {
        name: 'Fluorocarbon 7.5 kg (RI 1.42)',
        material: 'Fluorocarbon',
        diameterMm: 0.22,
        breakingKg: 7.5,
        refractiveIndex: 1.42,
        workingStretch: 0.12,
        abrasionResistance: 0.90,
        knotType: 'Palomar',
        hasFluoroLeader: false
      },
      lure: {
        id: 'lure_crank',
        name: 'Lipped Crankbait 14g',
        column: 'Subsurface',
        lureType: 'LippedCrankbait',
        massGrams: 14,
        frontalAreaCm2: 5.1,
        dragCoeff: 0.85,
        targetDiveM: 2.6,
        sinkRateMps: -0.15,
        hookType: 'TrebleHook',
        hookSize: '#4',
        colorHex: 0xff8f2b
      }
    },
    {
      slotName: '3: Mekong Heavy 8000 (Tra Dầu / Cá Hô)',
      rod: {
        id: 'rod_mekong_slow',
        name: 'Mekong Titan 12\'0" 3.5lb TC (Slow Parabolic)',
        rodClass: 'CarpFeeder',
        power: 'XH',
        action: 'Slow',
        lengthMeters: 3.45,
        baseEI: 78,
        maxLoadKg: 35
      },
      reel: {
        id: 'reel_8000',
        name: 'Abyssal SW 8000 (66mm/28mm 5.6:1)',
        reelType: 'BigPit',
        fullSpoolMm: 66,
        coreMm: 28,
        gearRatio: 5.6,
        maxBaseDragKg: 12.0,
        lineCapacityM: 320,
        spoolInertia: 0.000018,
        brakeType: 'Magnetic',
        brakeDial: 0.45,
        spoolTension: 0.35,
        dragNormalized: 0.85
      },
      line: {
        name: 'Monofilament 28 kg (30% Shock Cushion)',
        material: 'Monofilament',
        diameterMm: 0.45,
        breakingKg: 28,
        refractiveIndex: 1.53,
        workingStretch: 0.26,
        abrasionResistance: 0.65,
        knotType: 'UniKnot',
        hasFluoroLeader: false
      },
      lure: {
        id: 'lure_feeder',
        name: 'Mekong Heavy Feeder Rig 115g (Circle Hook)',
        column: 'BottomFinesse',
        lureType: 'GroundbaitFeeder',
        massGrams: 115,
        frontalAreaCm2: 4.6,
        dragCoeff: 0.42,
        targetDiveM: 12,
        sinkRateMps: 2.2,
        hookType: 'CircleHook',
        hookSize: '6/0',
        colorHex: 0xdcb45c
      }
    },
    {
      slotName: '4: Reef Popping & Offshore (GT / Marlin)',
      rod: {
        id: 'rod_pop_xxh',
        name: 'Reef Crusher 8\'0" XXH (Fast)',
        rodClass: 'JiggingPopping',
        power: 'XXH',
        action: 'Fast',
        lengthMeters: 2.44,
        baseEI: 95,
        maxLoadKg: 48
      },
      reel: {
        id: 'reel_14000',
        name: 'Titan Lever-Drag 14000',
        reelType: 'LeverDrag2Speed',
        fullSpoolMm: 72,
        coreMm: 30,
        gearRatio: 6.2,
        maxBaseDragKg: 26,
        lineCapacityM: 400,
        spoolInertia: 0.000024,
        brakeType: 'Centrifugal',
        brakeDial: 0.4,
        spoolTension: 0.3,
        dragNormalized: 0.65
      },
      line: {
        name: 'PE Braid 48 kg + PR Fluoro Shock Leader',
        material: 'PEBraid',
        diameterMm: 0.42,
        breakingKg: 48,
        refractiveIndex: 1.51,
        workingStretch: 0.02,
        abrasionResistance: 0.85,
        knotType: 'PRKnot',
        hasFluoroLeader: true
      },
      lure: {
        id: 'lure_popper',
        name: 'Reef GT Popper 65g',
        column: 'Topwater',
        lureType: 'Popper',
        massGrams: 65,
        frontalAreaCm2: 7.2,
        dragCoeff: 0.78,
        targetDiveM: 0,
        sinkRateMps: -0.6,
        hookType: 'TrebleHook',
        hookSize: '5/0',
        colorHex: 0xff3b5c
      }
    }
  ];
}

export function evalActionRigidityRatio(action: RodAction, s: number): number {
  const u = Math.max(0, Math.min(1, s));
  switch (action) {
    case 'ExtraFast':
      return u < 0.75 ? 4.2 + (2.2 - 4.2) * (u / 0.75) : 0.18 + (0.025 - 0.18) * ((u - 0.75) / 0.25);
    case 'Fast':
      return u < 0.7 ? 3.1 + (1.55 - 3.1) * (u / 0.7) : 0.24 + (0.04 - 0.24) * ((u - 0.7) / 0.3);
    case 'ModerateFast':
      return 2.05 + (0.2 - 2.05) * Math.pow(u, 1.35);
    case 'Moderate':
      return 1.32 + (0.38 - 1.32) * Math.pow(u, 1.15);
    case 'Slow':
      return 0.88 + (0.62 - 0.88) * u;
  }
}

export function solveRodElastica(
  rod: RodSpec,
  buttWorldPos: THREE.Vector3,
  buttWorldQuat: THREE.Quaternion,
  tipForceWorldN: THREE.Vector3
): ElasticaResult {
  const N = 40;
  const L = Math.max(0.6, rod.lengthMeters);
  const ds = L / N;
  const baseEI = Math.max(2, rod.baseEI);

  const invQ = buttWorldQuat.clone().invert();
  const localForce = tipForceWorldN.clone().applyQuaternion(invQ);
  const fPerp = Math.hypot(localForce.x, localForce.y);
  const fAxial = localForce.z;
  const bendDir =
    fPerp > 1e-4
      ? new THREE.Vector3(localForce.x / fPerp, localForce.y / fPerp, 0)
      : new THREE.Vector3(0, -1, 0);

  const ei = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    ei[i] = Math.max(0.15, baseEI * evalActionRigidityRatio(rod.action, (i + 0.5) / N));
  }

  const thetas = new Float32Array(N + 1);
  const nextThetas = new Float32Array(N + 1);
  const xs = new Float32Array(N + 1);
  const ys = new Float32Array(N + 1);

  for (let iter = 0; iter < 40; iter++) {
    xs[0] = 0;
    ys[0] = 0;
    for (let i = 0; i < N; i++) {
      const m = 0.5 * (thetas[i] + thetas[i + 1]);
      xs[i + 1] = xs[i] + Math.cos(m) * ds;
      ys[i + 1] = ys[i] + Math.sin(m) * ds;
    }
    nextThetas[0] = 0;
    let maxD = 0;
    for (let i = 0; i < N; i++) {
      const dx = xs[N] - 0.5 * (xs[i] + xs[i + 1]);
      const dy = ys[N] - 0.5 * (ys[i] + ys[i + 1]);
      const moment = Math.max(0, dx * fPerp - dy * fAxial);
      const kappa = Math.min(3.2, moment / ei[i]);
      nextThetas[i + 1] = Math.min(2.35, nextThetas[i] + kappa * ds);
    }
    for (let i = 1; i <= N; i++) {
      const upd = thetas[i] + (nextThetas[i] - thetas[i]) * 0.35;
      maxD = Math.max(maxD, Math.abs(upd - thetas[i]));
      thetas[i] = upd;
    }
    if (maxD < 1e-4) break;
  }

  xs[0] = 0;
  ys[0] = 0;
  let storedU = 0;
  for (let i = 0; i < N; i++) {
    const m = 0.5 * (thetas[i] + thetas[i + 1]);
    xs[i + 1] = xs[i] + Math.cos(m) * ds;
    ys[i + 1] = ys[i] + Math.sin(m) * ds;
    const k = (thetas[i + 1] - thetas[i]) / ds;
    storedU += 0.5 * ei[i] * k * k * ds;
  }

  const localPositions: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    localPositions.push(new THREE.Vector3(bendDir.x * ys[i], bendDir.y * ys[i], xs[i]));
  }

  const tipWorldPos = localPositions[N].clone().applyQuaternion(buttWorldQuat).add(buttWorldPos);
  const tipAngle = thetas[N];
  const qIdx = Math.floor(N * 0.75);
  const tipQuarterRatio = tipAngle > 1e-4 ? (tipAngle - thetas[qIdx]) / tipAngle : 0;

  return {
    localPositions,
    tipDeflectionDeg: (tipAngle * 180) / Math.PI,
    tipQuarterRatio,
    storedEnergyJ: storedU,
    shockDamping: Math.min(1, storedU / 36),
    tipWorldPos
  };
}

export function evaluateSpool(reel: ReelSpec, remainingLineM: number, dragTempC = 25): SpoolState {
  const cap = Math.max(1, reel.lineCapacityM);
  const rem = Math.max(0, Math.min(cap, remainingLineM));
  const fill = rem / cap;
  const dFull = Math.max(10, reel.fullSpoolMm);
  const dCore = Math.max(4, Math.min(dFull - 1, reel.coreMm));
  const dCurr = Math.sqrt(dCore * dCore + fill * (dFull * dFull - dCore * dCore));
  const cmPerTurn = Math.PI * (dCurr * 0.1) * reel.gearRatio;
  const baseDragKg = reel.maxBaseDragKg * Math.max(0.05, Math.min(1, reel.dragNormalized));
  const mult = dFull / Math.max(1, dCurr);
  let effDrag = baseDragKg * mult;
  if (dragTempC > 115) effDrag *= 1.12;
  return {
    remainingLineM: rem,
    fillFraction: fill,
    currentDiameterMm: dCurr,
    cmPerTurn,
    baseDragKg,
    effectiveDragKg: effDrag,
    dragSurgePercent: (mult - 1) * 100,
    dragTempC,
    isOverheating: dragTempC > 95,
    isDepletionWarning: fill < 0.5
  };
}

export function computeLineVisibility(line: LineSpec, turbidity01: number): number {
  const activeRI = line.hasFluoroLeader ? 1.42 : line.refractiveIndex;
  const mismatch = Math.abs(activeRI - 1.33);
  const diamF = Math.min(1, line.diameterMm / 0.5);
  const clarity = Math.max(0, 1 - turbidity01 * 0.78);
  return Math.max(0.08, Math.min(1, 0.08 + (mismatch * 2.8 + diamF * 0.35) * clarity));
}

export function getKnotFactor(material: LineMaterial, knot: KnotType): number {
  if (material === 'PEBraid') {
    const map: Record<KnotType, number> = {
      SimpleClinch: 0.4,
      UniKnot: 0.68,
      Palomar: 0.78,
      FGKnot: 0.88,
      PRKnot: 0.92
    };
    return map[knot];
  }
  const map: Record<KnotType, number> = {
    SimpleClinch: 0.76,
    UniKnot: 0.85,
    Palomar: 0.9,
    FGKnot: 0.88,
    PRKnot: 0.9
  };
  return map[knot];
}

export function getEffectiveLineStrengthKg(line: LineSpec, abrasionWear01: number): number {
  const knot = getKnotFactor(line.material, line.knotType);
  const wear = 1 - Math.max(0, Math.min(1, abrasionWear01)) * (1 - line.abrasionResistance * 0.5);
  return Math.max(0.3, line.breakingKg * knot * wear);
}

export function simulateCastPreview(
  lure: LureSpec,
  launchPos: THREE.Vector3,
  aimFwdXZ: THREE.Vector3,
  elevDeg: number,
  speedMps: number,
  windWorld: THREE.Vector3,
  waterY = 0
): THREE.Vector3[] {
  const fwd = aimFwdXZ.clone().setY(0);
  if (fwd.lengthSq() < 1e-5) fwd.set(0, 0, 1);
  fwd.normalize();
  const rad = (elevDeg * Math.PI) / 180;
  const vel = fwd.clone().multiplyScalar(speedMps * Math.cos(rad)).add(new THREE.Vector3(0, speedMps * Math.sin(rad), 0));
  const pos = launchPos.clone();
  const massKg = Math.max(0.001, lure.massGrams * 0.001);
  const areaM2 = Math.max(0.00002, lure.frontalAreaCm2 * 0.0001);
  const pts: THREE.Vector3[] = [pos.clone()];

  for (let i = 0; i < 600; i++) {
    const vRel = vel.clone().sub(windWorld);
    const vRelMag = vRel.length();
    const drag = vRel.multiplyScalar(-0.5 * AIR_DENSITY * lure.dragCoeff * areaM2 * vRelMag);
    vel.x += (drag.x / massKg) * FIXED_DT;
    vel.y += (drag.y / massKg - GRAVITY) * FIXED_DT;
    vel.z += (drag.z / massKg) * FIXED_DT;
    pos.addScaledVector(vel, FIXED_DT);
    if (i % 6 === 0 && pts.length < 36) pts.push(pos.clone());
    if (pos.y <= waterY && vel.y < 0) {
      pos.y = waterY;
      pts.push(pos.clone());
      break;
    }
  }
  return pts;
}

export class FishingPhysicsEngine {
  public slots: TackleLoadout[] = createDefaultSlots();
  public activeSlotIdx = 0;
  public phase: AnglingPhase = 'Idle';
  public castCharge01 = 0;
  public lineTensionKg = 0;
  public presentationScore01 = 0;
  public abrasionWear01 = 0;
  public paidOutLineM = 0;
  public remainingLineM = 150;
  public lurePos = new THREE.Vector3();
  public lureVel = new THREE.Vector3();
  public windWorld = new THREE.Vector3(1.8, 0, -3.5);
  public currentXZ = new THREE.Vector2(0.35, 0.1);
  public counterSurgeActive = false;
  public counterSurgeTimer = 0;
  public dcWhinePitch = 0;
  public backlashSeverity = 0;
  public lastElastica!: ElasticaResult;
  public lastSpool!: SpoolState;

  private dragTempC = 25;
  private spoolOmega = 0;
  private accumulator = 0;
  private twitchTimer = 0;
  /** Vài giây rê mồi gần nhất, cá dựa vào đây để thích hay chê. */
  public readonly motion = new LureMotion();
  public onTwitch?: () => void;
  private isReeling = false;
  private isPumping = false;
  /** Trận dòng cá đang diễn ra (null khi không có cá dính lưỡi). */
  public fight: FightSim | null = null;
  public world: FightWorld = { bedHeight: () => -10, snags: [] };
  public fightLean = 0;
  public nibbleTimer = 0;     // phao nhấp nhô khi cá rỉa thử
  public biteTimer = 0;       // thời gian còn lại để đóng lưỡi
  public biteWindowSec = 1.2;
  private pendingFish = { weightKg: 1, archetype: 'BottomRoller', pos: new THREE.Vector3() };

  public onEvent?: (msg: string, kind?: 'info' | 'warn' | 'alert' | 'good') => void;
  public onLineSnapped?: () => void;
  public onFishSpitHook?: () => void;
  public onBiteMissed?: () => void;
  public onHooked?: () => void;
  public onJump?: () => void;
  public onTell?: (kind: FightTell, lateral: number) => void;
  public onSplashdown?: (distM: number) => void;
  public onCounterSurgePrompt?: () => void;
  public onCounterSurge?: () => void;

  constructor() {
    this.equipSlot(0, true);
  }

  public get active(): TackleLoadout {
    return this.slots[this.activeSlotIdx];
  }

  /** Bộ cần đang bị chủ nợ giữ, -1 là không. */
  public lockedSlot = -1;

  public equipSlot(idx: number, force = false) {
    if (!force && idx === this.lockedSlot) { this.emit('Bộ cần này đang bị chủ nợ giữ. Trả đủ nợ mới lấy lại được.', 'warn'); return; }
    if (!force && this.phase !== 'Idle') { this.emit('Thu mồi về trước rồi mới đổi cần!', 'warn'); return; }
    this.activeSlotIdx = Math.max(0, Math.min(this.slots.length - 1, idx));
    this.remainingLineM = this.active.reel.lineCapacityM;
    this.paidOutLineM = 0;
    this.abrasionWear01 = 0;
    this.lineTensionKg = 0;
    this.dragTempC = 25;
    this.phase = 'Idle';
    this.counterSurgeActive = false;
    this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);
    this.lastElastica = solveRodElastica(this.active.rod, new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(0, -0.2, 0));
    this.emit(`Đã trang bị ${this.active.slotName}`, 'info');
  }

  public adjustDrag(delta: number) {
    this.active.reel.dragNormalized = Math.max(0.05, Math.min(1, this.active.reel.dragNormalized + delta));
    this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);
  }

  public adjustBrake(delta: number) {
    this.active.reel.brakeDial = Math.max(0, Math.min(1, this.active.reel.brakeDial + delta));
  }

  public beginChargeCast() {
    if (this.phase !== 'Idle') return;
    this.phase = 'ChargingCast';
    this.castCharge01 = 0;
  }

  public cancelChargeCast() {
    if (this.phase !== 'ChargingCast') return;
    this.phase = 'Idle';
    this.castCharge01 = 0;
    this.emit('Focus-Cancel! Hủy cú ném tức thì.', 'info');
  }

  public releaseCast(rodTipPos: THREE.Vector3, aimFwdXZ: THREE.Vector3, elevDeg: number) {
    if (this.phase !== 'ChargingCast') return;
    const speed = (12 + 24 * Math.max(0.15, this.castCharge01)) * Math.max(0.75, Math.min(1.18, 18 / Math.max(3, this.active.lure.massGrams)));
    const fwd = aimFwdXZ.clone().setY(0).normalize();
    const rad = (Math.max(10, Math.min(46, elevDeg)) * Math.PI) / 180;
    this.lurePos.copy(rodTipPos);
    this.lureVel.set(fwd.x * speed * Math.cos(rad), speed * Math.sin(rad), fwd.z * speed * Math.cos(rad));
    this.paidOutLineM = 0.5;
    this.remainingLineM = this.active.reel.lineCapacityM;
    this.backlashSeverity = 0;
    const rMeters = Math.max(0.005, this.active.reel.fullSpoolMm * 0.0005);
    this.spoolOmega = speed / rMeters;
    this.phase = 'LureInFlight';
    this.castCharge01 = 0;
    this.emit(`Ném mồi ${speed.toFixed(1)} m/s @ ${elevDeg.toFixed(0)}° (gió ${this.windWorld.length().toFixed(1)} m/s)`, 'info');
  }

  public setRetrieveInput(reeling: boolean, twitchPulse: boolean, pumping: boolean) {
    this.isReeling = reeling;
    this.isPumping = pumping;
    if (twitchPulse && this.phase === 'LureInWater') {
      this.twitchTimer = 0.35;
      this.motion.twitch();
      this.onTwitch?.();
    }
  }

  /** Cá rỉa thử: phao rung nhẹ, giật lúc này là hụt. */
  public notifyNibble() {
    if (this.phase === 'LureInWater') this.nibbleTimer = 0.45;
  }

  public notifyFishBite(fishPos: THREE.Vector3, weightKg: number, archetype: string, windowSec: number) {
    if (this.phase !== 'LureInWater') return;
    this.phase = 'BiteWindow';
    this.nibbleTimer = 0;
    this.biteWindowSec = this.active.lure.hookType === 'CircleHook' ? windowSec + 0.9 : windowSec;
    this.biteTimer = this.biteWindowSec;
    this.pendingFish = { weightKg, archetype, pos: fishPos.clone() };
    const tip = this.active.lure.hookType === 'CircleHook'
      ? 'CÁ CẮN! Giữ LMB thu đều cho Circle Hook tự đóng (KHÔNG giật mạnh RMB)!'
      : 'CÁ CẮN! Nhấn chuột phải [RMB] để giật đóng lưỡi!';
    this.emit(tip, 'alert');
  }

  private startFight(): true {
    const p = this.pendingFish;
    this.phase = 'FishHooked';
    this.fight = new FightSim(p.weightKg, p.archetype, p.pos, this.lastElastica.tipWorldPos);
    this.fight.onHeadshake = () => {
      this.counterSurgeActive = true;
      this.onCounterSurgePrompt?.();
    };
    this.fight.onMissedShake = () => { this.counterSurgeActive = false; this.emit('Hụt nhịp! Dây bị giật mạnh.', 'warn'); };
    this.fight.onJump = () => this.onJump?.();
    this.fight.onTell = (k, lat) => this.onTell?.(k, lat);
    this.paidOutLineM = this.fight.lineOutM;
    this.onHooked?.();
    return true;
  }

  public fightTackle(): FightTackle {
    const a = this.active;
    return {
      dragKg: this.lastSpool.effectiveDragKg,
      lineStrengthKg: getEffectiveLineStrengthKg(a.line, this.abrasionWear01),
      lineCapacityM: a.reel.lineCapacityM,
      reelSpeedMps: this.lastSpool.cmPerTurn * 0.01 * 1.45,
      cushion01: Math.min(1, a.line.workingStretch / 0.3) * 0.5 + Math.min(1, this.lastElastica.storedEnergyJ / 35) * 0.5,
      hookHold01: a.lure.hookType === 'TrebleHook' ? 0.72 : a.lure.hookType === 'CircleHook' ? 0.92 : 0.84
    };
  }

  public attemptHookset(hardStrikeRMB: boolean): boolean {
    if (this.phase !== 'BiteWindow') return false;
    const hook = this.active.lure.hookType;
    if (hook === 'CircleHook') {
      if (hardStrikeRMB) {
        this.emit('Giật mạnh làm tuột Circle Hook! Hãy giữ LMB thu đều thay vì giật RMB.', 'warn');
        this.phase = 'LureInWater';
        this.onBiteMissed?.();
        return false;
      }
      this.startFight();
      this.emit('Circle Hook tự đóng gọn khóe miệng! (+Thưởng Bảo Tồn)', 'good');
      return true;
    }
    if (!hardStrikeRMB && hook !== 'TrebleHook') return false;
    this.startFight();
    this.emit('Đóng lưỡi!', 'info');
    return true;
  }

  public triggerCounterSurge(): boolean {
    if (this.phase !== 'FishHooked' || !this.counterSurgeActive) return false;
    if (!this.fight?.bow()) return false;
    this.counterSurgeActive = false;
    this.counterSurgeTimer = 0;
    this.onCounterSurge?.();
    this.emit('Đỡ đúng nhịp.', 'info');
    return true;
  }

  /** Thu dây thật nhanh để chạy: mồi lướt trên mặt nước về, không câu kéo gì nữa. */
  public quickWind(): boolean {
    if (this.phase !== 'LureInFlight' && this.phase !== 'LureInWater' && this.phase !== 'BiteWindow') return false;
    this.phase = 'Winding'; this.nibbleTimer = 0; this.isReeling = this.isPumping = false; this.dcWhinePitch = 0;
    return true;
  }

  public resetToIdle() {
    this.phase = 'Idle';
    this.paidOutLineM = 0;
    this.remainingLineM = this.active.reel.lineCapacityM;
    this.lineTensionKg = 0;
    this.counterSurgeActive = false;
    this.fight = null;
    this.fightLean = 0;
    this.nibbleTimer = 0;
    this.isReeling = false;
    this.isPumping = false;
    this.dcWhinePitch = 0;
    this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);
  }

  public step(dt: number, rodButtPos: THREE.Vector3, rodButtQuat: THREE.Quaternion, thumbFeather01: number, waterBedY: number) {
    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= FIXED_DT) {
      this.fixedStep(rodButtPos, rodButtQuat, thumbFeather01, waterBedY);
      this.accumulator -= FIXED_DT;
    }
  }

  private fixedStep(rodButtPos: THREE.Vector3, rodButtQuat: THREE.Quaternion, thumbFeather01: number, bedY: number) {
    const rodTipApprox = new THREE.Vector3(0, 0, this.active.rod.lengthMeters).applyQuaternion(rodButtQuat).add(rodButtPos);

    if (this.phase === 'ChargingCast') {
      this.castCharge01 = Math.min(1, this.castCharge01 + FIXED_DT * 0.9);
      const backForce = new THREE.Vector3(0, -18 * this.castCharge01, -26 * this.castCharge01).applyQuaternion(rodButtQuat);
      this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, backForce);
      this.lurePos.copy(this.lastElastica.tipWorldPos).add(new THREE.Vector3(0, -0.35, 0));
      this.dcWhinePitch = 0;
      return;
    }

    if (this.phase === 'LureInFlight') {
      const mKg = Math.max(0.001, this.active.lure.massGrams * 0.001);
      const area = Math.max(0.00002, this.active.lure.frontalAreaCm2 * 0.0001);
      const vRel = this.lureVel.clone().sub(this.windWorld);
      const vRelMag = vRel.length();
      const drag = vRel.multiplyScalar(-0.5 * AIR_DENSITY * this.active.lure.dragCoeff * area * vRelMag);

      // Baitcaster spool inertia & DC 1000Hz / Magnetic / Centrifugal brake
      let backTensionN = 0.05;
      if (this.active.reel.reelType === 'Baitcasting') {
        const r = Math.max(0.005, this.active.reel.fullSpoolMm * 0.0005);
        const lureSpd = this.lureVel.length();
        const spoolSpd = this.spoolOmega * r;
        const mismatch = spoolSpd - lureSpd;
        let brakeT = 0;
        if (this.active.reel.brakeType === 'Magnetic') brakeT = 0.000018 * this.active.reel.brakeDial * this.spoolOmega;
        else if (this.active.reel.brakeType === 'Centrifugal') brakeT = 0.000000028 * this.active.reel.brakeDial * this.spoolOmega * this.spoolOmega;
        else {
          brakeT = Math.max(0.000002 * this.spoolOmega, 0.000012 * this.active.reel.brakeDial * this.spoolOmega + (mismatch > 0.25 ? 0.00016 * mismatch : 0));
          this.dcWhinePitch = Math.min(1, this.spoolOmega / 1700);
        }
        const totalT = brakeT + 0.00045 * this.active.reel.spoolTension + 0.008 * thumbFeather01;
        if (mismatch <= 0) {
          this.spoolOmega = lureSpd / r;
          backTensionN = totalT / r;
        } else {
          this.spoolOmega = Math.max(0, this.spoolOmega - (totalT / this.active.reel.spoolInertia) * FIXED_DT);
          this.backlashSeverity = Math.min(1, this.backlashSeverity + mismatch * FIXED_DT * 0.45);
          backTensionN = this.backlashSeverity > 0.65 ? 3.0 * this.backlashSeverity : 0.03;
        }
      } else {
        this.dcWhinePitch = 0;
      }

      const dirBack = rodTipApprox.clone().sub(this.lurePos);
      if (dirBack.lengthSq() > 1e-4) dirBack.normalize().multiplyScalar(backTensionN);

      this.lureVel.x += ((drag.x + dirBack.x) / mKg) * FIXED_DT;
      this.lureVel.y += ((drag.y + dirBack.y) / mKg - GRAVITY) * FIXED_DT;
      this.lureVel.z += ((drag.z + dirBack.z) / mKg) * FIXED_DT;

      const stepDist = this.lureVel.length() * FIXED_DT;
      this.lurePos.addScaledVector(this.lureVel, FIXED_DT);
      this.paidOutLineM += stepDist;
      this.remainingLineM = Math.max(0, this.active.reel.lineCapacityM - this.paidOutLineM);
      this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);
      this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, new THREE.Vector3(0, -1.5, 0));

      const ground = this.world.bedHeight(this.lurePos.x, this.lurePos.z);
      if (ground > -0.08 && this.lurePos.y <= ground && this.lureVel.y < 0) {
        this.resetToIdle();
        this.emit('Mồi rơi lên bờ! Xoay ra mặt nước rồi ném lại.', 'warn');
        return;
      }
      if (this.lurePos.y <= 0) {
        this.lurePos.y = 0;
        this.lureVel.multiplyScalar(0.15);
        this.phase = 'LureInWater';
        this.dcWhinePitch = 0;
        this.motion.reset();
        this.presentationScore01 = 0.3;
        this.onSplashdown?.(this.paidOutLineM);
        this.emit(
          this.backlashSeverity > 0.35
            ? `Rơi mồi tại ${this.paidOutLineM.toFixed(1)} m (Rối nhẹ ${(this.backlashSeverity * 100).toFixed(0)}% — tăng phanh hoặc hãm ngón cái RMB!)`
            : `Ném chuẩn xác ${this.paidOutLineM.toFixed(1)} m! Giữ LMB thu dây / RMB tạo nhịp Twitch.`,
          'info'
        );
      }
      return;
    }

    if (this.phase === 'Winding') {
      const to = rodTipApprox.clone().sub(this.lurePos), dist = to.length();
      if (dist < 1.6) { this.resetToIdle(); return; }
      // Cộng thêm quãng còn lại để dây dài hay ngắn cũng về trong khoảng hai giây, kể cả khi đang chạy ra xa.
      this.lureVel.copy(to).multiplyScalar((WIND_MPS + dist * 0.35) / dist);
      this.lurePos.addScaledVector(this.lureVel, FIXED_DT);
      const bed = this.world.bedHeight(this.lurePos.x, this.lurePos.z);
      this.lurePos.y = Math.max(this.lurePos.y, bed + 0.08, dist > 6 ? -0.05 : -9);
      this.paidOutLineM = dist; this.remainingLineM = Math.max(0, this.active.reel.lineCapacityM - dist);
      this.lineTensionKg = 1.6;
      this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, this.lurePos.clone().sub(rodTipApprox).normalize().multiplyScalar(1.6 * GRAVITY));
      return;
    }

    if (this.phase === 'LureInWater' || this.phase === 'BiteWindow') {
      this.nibbleTimer = Math.max(0, this.nibbleTimer - FIXED_DT);
      if (this.phase === 'BiteWindow') {
        this.biteTimer -= FIXED_DT;
        if (this.biteTimer <= 0) {
          this.phase = 'LureInWater';
          this.emit('Chậm tay, cá nhả mồi rồi!', 'warn');
          this.onBiteMissed?.();
        }
      }
      bedY = this.world.bedHeight(this.lurePos.x, this.lurePos.z);
      const toTip = rodTipApprox.clone().sub(this.lurePos);
      const dist = toTip.length();
      const pullDir = dist > 1e-4 ? toTip.multiplyScalar(1 / dist) : new THREE.Vector3(0, 0, -1);

      let retrieveSpd = 0;
      if (this.isReeling) {
        retrieveSpd = (this.lastSpool.cmPerTurn * 0.01) * 1.45;
        this.paidOutLineM = Math.max(0, this.paidOutLineM - retrieveSpd * FIXED_DT);
        this.remainingLineM = Math.min(this.active.reel.lineCapacityM, this.active.reel.lineCapacityM - this.paidOutLineM);
        this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);
      }

      let targetY = 0;
      if (this.active.lure.column === 'Topwater') targetY = -0.03;
      else if (this.active.lure.column === 'Subsurface') targetY = Math.max(bedY + 0.3, -(this.isReeling ? this.active.lure.targetDiveM : 0.4));
      else targetY = this.isReeling ? Math.min(-0.35, this.lurePos.y + 0.65 * FIXED_DT) : bedY + 0.16;

      const twitch = this.twitchTimer > 0 ? 1.8 : 0;
      this.twitchTimer = Math.max(0, this.twitchTimer - FIXED_DT);

      const desX = pullDir.x * (retrieveSpd + twitch) + this.currentXZ.x * 0.45;
      const desZ = pullDir.z * (retrieveSpd + twitch) + this.currentXZ.y * 0.45;
      const desY = (targetY - this.lurePos.y) * 2.5 - this.active.lure.sinkRateMps * 0.18;

      this.lureVel.lerp(new THREE.Vector3(desX, desY, desZ), 6 * FIXED_DT);
      this.lurePos.addScaledVector(this.lureVel, FIXED_DT);
      this.lurePos.y = Math.max(bedY + 0.1, Math.min(0.05, this.lurePos.y));

      this.motion.step(FIXED_DT, this.isReeling);
      const m = this.motion;
      const now = Math.max(m.score('steady'), m.score('stopgo'), m.score('hop'), m.score('pop'), 0.2 * (1 - m.overwork01));
      this.presentationScore01 += (now - this.presentationScore01) * Math.min(1, 1.6 * FIXED_DT);

      this.lineTensionKg = Math.max(0.08, Math.min(3.5, retrieveSpd * 0.45 + (this.phase === 'BiteWindow' ? 1.1 : 0.12)));
      const tipForce = this.lurePos.clone().sub(rodTipApprox).normalize().multiplyScalar(this.lineTensionKg * GRAVITY);
      this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, tipForce);

      if ((dist < 2.4 || bedY > -0.12) && this.isReeling && this.phase === 'LureInWater') {
        this.resetToIdle();
        this.emit('Đã thu mồi về bờ.', 'info');
      }
      return;
    }

    if (this.phase === 'FishHooked' && this.fight) {
      const f = this.fight;
      f.abrasion01 = this.abrasionWear01;
      const end = f.step(FIXED_DT, rodTipApprox, this.fightTackle(), { reeling: this.isReeling, pumping: this.isPumping, lean: this.fightLean }, this.world);
      this.abrasionWear01 = f.abrasion01;
      this.lurePos.copy(f.pos);
      this.lurePos.y += f.jumpY;
      this.lureVel.copy(f.vel);
      this.lineTensionKg = f.tensionKg;
      this.paidOutLineM = f.lineOutM;
      this.remainingLineM = Math.max(0, this.active.reel.lineCapacityM - f.lineOutM);
      this.counterSurgeActive = f.headshake;
      this.counterSurgeTimer = f.headshakeTimer;

      // Đĩa côn nóng lên khi dây bị kéo ra
      if (f.lineSpeedMps > 0.05) this.dragTempC += f.tensionKg * GRAVITY * f.lineSpeedMps * 0.02 * FIXED_DT;
      this.dragTempC += (25 - this.dragTempC) * 0.08 * FIXED_DT;
      this.dragTempC = Math.max(20, Math.min(160, this.dragTempC));
      this.lastSpool = evaluateSpool(this.active.reel, this.remainingLineM, this.dragTempC);

      const dirToFish = this.lurePos.clone().sub(rodTipApprox).normalize();
      this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, dirToFish.multiplyScalar(f.tensionKg * GRAVITY));

      if (end !== 'none') {
        const t = f.tensionKg;
        const max = getEffectiveLineStrengthKg(this.active.line, this.abrasionWear01);
        this.resetToIdle();
        if (end === 'spit') {
          this.emit('Cá văng lưỡi! Giữ dây căng và bấm [E] khi cá lắc đầu.', 'warn');
          this.onFishSpitHook?.();
        } else {
          this.emit(end === 'spooled' ? 'Cá kéo hết sạch dây! Cần cần khỏe hơn cho con này.' : `ĐỨT DÂY! ${t.toFixed(1)} kg vượt sức dây ${max.toFixed(1)} kg. Nới côn bằng con lăn.`, 'warn');
          this.onLineSnapped?.();
        }
      }
      return;
    }

    // Idle
    this.lurePos.copy(rodTipApprox).add(new THREE.Vector3(0, -0.45, 0));
    this.lineTensionKg = Math.max(0, this.lineTensionKg - 15 * FIXED_DT);
    this.lastElastica = solveRodElastica(this.active.rod, rodButtPos, rodButtQuat, new THREE.Vector3(0, -this.active.lure.massGrams * 0.00981, 0));
  }

  private emit(msg: string, kind: 'info' | 'warn' | 'alert' | 'good') {
    this.onEvent?.(msg, kind);
  }
}
