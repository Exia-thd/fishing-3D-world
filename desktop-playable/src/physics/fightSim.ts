import * as THREE from 'three';

/**
 * Trận dòng cá — một nguồn sự thật duy nhất.
 * Vị trí cá, chiều dài dây và lực căng được giải trong cùng một bước 120 Hz, nên dây không bao giờ lệch khỏi
 * khoảng cách thật và một con cá đã kiệt sức luôn kéo vào được.
 */
export type FightStage = 'Run' | 'Struggle' | 'Tired';

export interface FightTackle {
  dragKg: number;        // lực côn hiện tại
  lineStrengthKg: number;
  lineCapacityM: number;
  reelSpeedMps: number;  // tốc độ thu dây khi không tải
  cushion01: number;     // độ êm của cần + dây (0 cứng, 1 rất êm)
  hookHold01: number;    // độ bám lưỡi
}

export interface FightInput {
  reeling: boolean;
  pumping: boolean;      // RMB: ghì cần, tăng lực giữ vượt côn
  lean: number;          // -1 trái, +1 phải (nhìn từ người câu ra cá)
}

export interface FightWorld {
  bedHeight: (x: number, z: number) => number;
  snags: THREE.Vector3[];
}

/** Dấu hiệu báo trước: sắp phóng chạy, sắp đổi hướng, sắp lắc đầu. */
export type FightTell = 'run' | 'turn' | 'shake';
const TELL_SEC = 0.7;

export type FightEnd = 'none' | 'snapped' | 'spooled' | 'spit';

export const FISH_SPEED = 3.4;

/** Lực kéo tối đa (kg) theo cân nặng: cá lớn khỏe hơn nhưng không tuyến tính. */
export const fishPullKg = (weightKg: number) => 1.7 * Math.pow(Math.max(0.2, weightKg), 0.75);
/** Số giây cá chịu được nếu bị ghì hết lực. */
export const fishEnduranceSec = (weightKg: number) => 4.2 * Math.pow(Math.max(0.2, weightKg), 0.6);

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class FightSim {
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  stamina01 = 1;
  stage: FightStage = 'Run';
  tensionKg = 0;
  lineOutM = 0;
  lineSpeedMps = 0;      // >0 dây chạy ra, <0 đang thu vào
  slackSec = 0;
  overloadSec = 0;
  lateral = 1;           // hướng ngang cá đang chạy (dấu)
  headshake = false;     // đang chờ người chơi phản xạ
  headshakeTimer = 0;
  leanQuality = 0;       // -1 nghiêng sai, +1 nghiêng đúng
  jumpY = 0;
  abrasion01 = 0;
  beached = false;
  landable = false;
  end: FightEnd = 'none';
  elapsed = 0;

  onHeadshake?: () => void;
  onJump?: () => void;
  onMissedShake?: () => void;
  onTell?: (kind: FightTell, lateral: number) => void;
  /** Giây còn lại của dấu hiệu đang diễn ra (cần rung, nước sôi). */
  tellT = 0;
  tellKind: FightTell | null = null;

  private queued: { stage: FightStage; stageT: number; lateral: number } | null = null;
  private queuedFlip = false; // giữ dạng "đổi hay không", vì vật cản có thể bẻ hướng cá giữa chừng
  private shakeTold = false;
  private stageT = 0;
  private shakeCd = 3;
  private spike = 0;
  private jumpT = 0;

  constructor(
    public readonly weightKg: number,
    public readonly archetype: string,
    start: THREE.Vector3,
    angler: THREE.Vector3,
    private rng: () => number = Math.random
  ) {
    this.pos.copy(start);
    this.lineOutM = Math.max(1, this.pos.distanceTo(angler));
    this.stageT = 1.6 + rng() * 1.4;
    this.lateral = rng() < 0.5 ? -1 : 1;
  }

  private pickNext(): { stage: FightStage; stageT: number; lateral: number } {
    const s = this.stamina01;
    const r = this.rng();
    const lateral = this.rng() < 0.55 ? -this.lateral : this.lateral;
    if (s < 0.12) return { stage: 'Tired', stageT: 4, lateral };
    const sprinter = this.archetype === 'PelagicSprinter';
    let stage: FightStage;
    if (this.stage === 'Run') {
      stage = r < 0.75 - s * 0.25 ? 'Tired' : 'Struggle';
      return { stage, lateral, stageT: stage === 'Tired' ? 1.8 + (1 - s) * 2.6 : 2 + r * 2 };
    }
    if (this.stage === 'Struggle') {
      stage = r < 0.35 + s * 0.35 ? 'Run' : 'Tired';
      return { stage, lateral, stageT: stage === 'Run' ? (sprinter ? 2.6 : 1.3) + s * 1.8 : 1.6 + (1 - s) * 2.4 };
    }
    stage = r < 0.30 + s * 0.3 ? 'Run' : 'Struggle';
    return { stage, lateral, stageT: stage === 'Run' ? (sprinter ? 2.4 : 1.2) + s * 1.6 : 1.8 + r * 1.8 };
  }
  private tell(kind: FightTell, lateral: number) { this.tellKind = kind; this.tellT = TELL_SEC; this.onTell?.(kind, lateral); }

  /** Người chơi bấm E đúng lúc cá lắc đầu. */
  bow(): boolean {
    if (!this.headshake) return false;
    this.headshake = false;
    this.spike = 0;
    this.stamina01 = Math.max(0, this.stamina01 - 0.05);
    return true;
  }

  step(dt: number, angler: THREE.Vector3, tackle: FightTackle, input: FightInput, world: FightWorld): FightEnd {
    if (this.end !== 'none') return this.end;
    this.elapsed += dt;
    this.stageT -= dt;
    if (this.tellT > 0 && (this.tellT -= dt) <= 0) this.tellKind = null;
    // Chọn trước hành động kế tiếp để cá kịp ra dấu, người chơi kịp đọc.
    if (!this.queued && this.stageT <= TELL_SEC) {
      this.queued = this.pickNext();
      this.queuedFlip = this.queued.lateral !== this.lateral;
      if (this.queued.stage === 'Run') this.tell('run', this.queued.lateral);
      else if (this.queued.stage === 'Struggle' && this.queued.lateral !== this.lateral) this.tell('turn', this.queued.lateral);
    }
    if (this.stageT <= 0 && this.queued) { ({ stage: this.stage, stageT: this.stageT } = this.queued); if (this.queuedFlip) this.lateral *= -1; this.queued = null; }

    const dx = this.pos.x - angler.x, dz = this.pos.z - angler.z;
    const hd = Math.max(0.01, Math.hypot(dx, dz));
    const ox = dx / hd, oz = dz / hd;        // hướng ra xa
    const rx = -oz, rz = ox;                 // bên phải khi nhìn ra cá
    const pull = fishPullKg(this.weightKg);
    const s = this.stamina01;

    // 1. Cá muốn gì
    const arch = this.archetype;
    let out = this.stage === 'Run' ? 1.0 : this.stage === 'Struggle' ? 0.5 : 0.16;
    let side = this.stage === 'Run' ? 0.45 : this.stage === 'Struggle' ? 0.95 : 0.2;
    let wantY = -0.6;
    if (arch === 'PelagicSprinter') { out *= this.stage === 'Run' ? 1.25 : 1; side *= 0.7; }
    if (arch === 'BottomRoller') { wantY = -99; side *= 0.75; out *= 0.95; }
    if (arch === 'HeadshakeJumper' || arch === 'Tailwalker') wantY = -0.35;
    let snagDist = 99;
    if (arch === 'ReefDiver' || arch === 'CoverSnagger') {
      wantY = -99;
      let bx = 0, bz = 0;
      for (const sn of world.snags) {
        const d = Math.hypot(sn.x - this.pos.x, sn.z - this.pos.z);
        if (d < snagDist) { snagDist = d; bx = sn.x - this.pos.x; bz = sn.z - this.pos.z; }
      }
      if (snagDist < 25 && snagDist > 0.5 && this.stage !== 'Tired') {
        this.lateral = Math.sign(bx * rx + bz * rz) || this.lateral;
        side = Math.max(side, 0.8);
      }
    }
    const vigor = 0.12 + 0.88 * s;
    const thrust = pull * out * vigor;       // lực kéo dọc dây (kg)

    // 2. Nghiêng cần: ngược hướng cá là đúng
    const lateralActive = this.stage !== 'Tired';
    this.leanQuality = Math.abs(input.lean) < 0.2 || !lateralActive ? 0 : Math.sign(input.lean) === -this.lateral ? 1 : -1;

    // 3. Lắc đầu
    this.shakeCd -= dt;
    if (this.headshake) {
      this.headshakeTimer -= dt;
      if (this.headshakeTimer <= 0) {
        this.headshake = false;
        this.spike = 1;
        this.onMissedShake?.();
        const looseness = clamp(this.tensionKg / Math.max(0.1, tackle.dragKg), 0, 1.4);
        const risk = (1 - tackle.hookHold01) * (0.5 + 0.6 * looseness) * (1.15 - tackle.cushion01 * 0.7);
        if (this.rng() < risk) return (this.end = 'spit');
      }
    } else if (s > 0.15 && this.stage !== 'Tired' && !this.shakeTold && this.shakeCd <= TELL_SEC) {
      this.shakeTold = true;
      this.shakeCd = TELL_SEC;
      this.tell('shake', this.lateral);
    } else if (this.shakeCd <= 0 && this.shakeTold) {
      this.shakeTold = false;
      const jumper = arch === 'HeadshakeJumper' || arch === 'Tailwalker';
      this.shakeCd = (jumper ? 5 : 9) + this.rng() * (jumper ? 4 : 6);
      this.headshake = true;
      this.headshakeTimer = 0.95;
      this.onHeadshake?.();
      if (jumper) { this.jumpT = arch === 'Tailwalker' ? 1.15 : 0.85; this.onJump?.(); }
    }
    this.spike = Math.max(0, this.spike - dt * 2.2);

    // 4. Giải lực dây. Tốc độ cá dọc dây: v = FISH_SPEED * (thrust - T) / pull
    const hold = tackle.dragKg * (input.pumping ? 1.45 : 1);
    const dist = this.pos.distanceTo(angler);
    const slack = this.lineOutM - dist;
    const reel = input.reeling ? tackle.reelSpeedMps * (input.pumping ? 1.25 : 1) : 0;
    let T = 0, vOut = 0;
    if (slack > 0.12) {
      vOut = FISH_SPEED * (thrust / pull);
      this.lineOutM = Math.max(dist, this.lineOutM - reel * dt);
      this.slackSec += dt;
    } else {
      this.slackSec = 0;
      // Cá đã kiệt thì lật bụng, trôi vào nhẹ hẳn. T cần để kéo cá vào với tốc độ máy; vượt côn thì côn trượt.
      const need = thrust + (reel / FISH_SPEED) * pull * 0.55;
      T = Math.min(need, hold);
      vOut = clamp((FISH_SPEED * (thrust - T)) / (pull * (thrust > T ? 1 : 0.55 * clamp(s / 0.12, 0.3, 1))), -Math.max(reel, 0), FISH_SPEED * 1.4);
      if (T < hold && !input.reeling) vOut = 0;
    }

    const lateralMul = this.leanQuality > 0 ? 0.35 : this.leanQuality < 0 ? 1.25 : 1;
    const vSide = FISH_SPEED * 0.55 * side * vigor * this.lateral * lateralMul;

    // 5. Di chuyển, không bao giờ lên bờ
    let nx = this.pos.x + (ox * vOut + rx * vSide) * dt;
    let nz = this.pos.z + (oz * vOut + rz * vSide) * dt;
    const minDepth = 0.35;
    this.beached = false;
    if (world.bedHeight(nx, nz) > -minDepth) {
      // thử chỉ đi dọc dây, rồi chỉ đi ngang
      const ax = this.pos.x + ox * vOut * dt, az = this.pos.z + oz * vOut * dt;
      const bx = this.pos.x + rx * vSide * dt, bz = this.pos.z + rz * vSide * dt;
      if (world.bedHeight(ax, az) <= -minDepth) { nx = ax; nz = az; this.lateral *= -1; }
      else if (world.bedHeight(bx, bz) <= -minDepth) { nx = bx; nz = bz; this.beached = vOut < 0; }
      else { nx = this.pos.x; nz = this.pos.z; this.beached = vOut <= 0; this.lateral *= -1; }
    }
    if (Math.hypot(nx - angler.x, nz - angler.z) < 2.2 && vOut < 0) { nx = this.pos.x; nz = this.pos.z; }
    this.vel.set((nx - this.pos.x) / dt, 0, (nz - this.pos.z) / dt);
    this.pos.x = nx; this.pos.z = nz;

    const bed = world.bedHeight(nx, nz);
    const deepest = Math.min(-0.2, bed + 0.3);
    const lift = hd < 12 ? 1 - hd / 12 : 0;
    const rising = this.tellKind === 'shake';
    const targetY = clamp(rising ? -0.2 : wantY * (1 - lift) - 0.3 * lift, deepest, -0.2);
    if (this.jumpT > 0) {
      this.jumpT -= dt;
      const dur = arch === 'Tailwalker' ? 1.15 : 0.85;
      this.jumpY = Math.sin(clamp(this.jumpT / dur, 0, 1) * Math.PI) * 1.5;
      this.vel.y = Math.cos((1 - this.jumpT / dur) * Math.PI) * 4;
    } else this.jumpY = 0;
    this.pos.y += (targetY - this.pos.y) * Math.min(1, (rising ? 5 : 1.4) * dt);
    this.pos.y = clamp(this.pos.y, deepest, -0.15);

    // 6. Dây luôn bám khoảng cách thật
    const before = this.lineOutM;
    const nd = this.pos.distanceTo(angler);
    if (slack <= 0.12) this.lineOutM = vOut < 0 && this.beached ? nd : Math.max(nd, Math.min(this.lineOutM, nd + 0.1));
    this.lineSpeedMps = (this.lineOutM - before) / dt;

    // 7. Lực căng hiển thị = lực dây + cú giật; đây là thứ làm đứt dây
    const shock = this.spike * pull * 0.9 * vigor * (1.15 - tackle.cushion01 * 0.75);
    const lean = 1 + (this.leanQuality > 0 ? 0.08 : this.leanQuality < 0 ? 0.18 : 0);
    const target = T * lean + shock;
    this.tensionKg += (target - this.tensionKg) * Math.min(1, 14 * dt);

    if (snagDist < 2.2) this.abrasion01 = Math.min(1, this.abrasion01 + 0.07 * dt);

    // 8. Mệt: ghì càng nặng càng nhanh mệt
    const load = clamp(this.tensionKg / pull, 0, 1.15);
    const leanMul = this.leanQuality > 0 ? 1.45 : this.leanQuality < 0 ? 0.7 : 1;
    const effort = this.stage === 'Run' ? 1.25 : this.stage === 'Struggle' ? 1 : 0.55;
    this.stamina01 = clamp(this.stamina01 - ((0.12 + 0.95 * load) * leanMul * effort / fishEnduranceSec(this.weightKg)) * dt, 0, 1);
    if (this.slackSec > 0.5) this.stamina01 = Math.min(1, this.stamina01 + 0.02 * dt);

    // 9. Kết cục
    if (this.tensionKg > tackle.lineStrengthKg) this.overloadSec += dt; else this.overloadSec = Math.max(0, this.overloadSec - dt * 2);
    if (this.overloadSec > 0.35 || this.tensionKg > tackle.lineStrengthKg * 1.3) return (this.end = 'snapped');
    if (this.lineOutM >= tackle.lineCapacityM - 0.5) return (this.end = 'spooled');
    if (this.slackSec > 2.2 && this.rng() < 0.35 * dt) return (this.end = 'spit');

    this.landable = this.stamina01 < 0.22 && (hd < 5 || (this.beached && hd < 30));
    return 'none';
  }
}
