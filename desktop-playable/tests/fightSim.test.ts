import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FightSim, FightTackle } from '../src/physics/fightSim';
import { createDefaultSlots, getEffectiveLineStrengthKg, evaluateSpool } from '../src/physics/fishingPhysics';

const rngOf = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const bed = (_x: number, z: number) => (z < 0 ? -z * 0.24 : -Math.min(14, 0.1 + z * 0.3));
const angler = new THREE.Vector3(0, 1.5, -3);
const ARCH = ['HeadshakeJumper', 'Tailwalker', 'ReefDiver', 'PelagicSprinter', 'BottomRoller', 'CoverSnagger'];

export function tackleOf(slot: number, lineOut: number, drag?: number): FightTackle {
  const s = createDefaultSlots()[slot];
  if (drag !== undefined) s.reel.dragNormalized = drag;
  const sp = evaluateSpool(s.reel, s.reel.lineCapacityM - lineOut);
  return { dragKg: sp.baseDragKg, lineStrengthKg: getEffectiveLineStrengthKg(s.line, 0), lineCapacityM: s.reel.lineCapacityM, reelSpeedMps: (sp.cmPerTurn / 100) * 1.45, cushion01: Math.min(1, s.line.workingStretch / 0.3) * 0.5 + 0.3, hookHold01: s.lure.hookType === 'TrebleHook' ? 0.72 : 0.84 };
}

/** Người chơi giả: skill = xác suất nghiêng đúng và bấm E kịp. */
function play(slot: number, kg: number, arch: string, skill: number, seed: number) {
  const r = rngOf(seed);
  const f = new FightSim(kg, arch, new THREE.Vector3(3, -0.5, 24), angler, r);
  const world = { bedHeight: bed, snags: [new THREE.Vector3(14, -5, 34)] };
  let gap = 0, react = 0;
  f.onHeadshake = () => { react = r() < skill ? 0.45 : 9; };
  for (let t = 0; t < 420; t += 1 / 120) {
    if (f.headshake && (react -= 1 / 120) <= 0) f.bow();
    const end = f.step(1 / 120, angler, tackleOf(slot, f.lineOutM), { reeling: f.stage !== 'Run', pumping: false, lean: r() < skill ? -f.lateral : 0 }, world);
    gap = Math.max(gap, Math.abs(f.lineOutM - f.pos.distanceTo(angler)));
    if (end !== 'none') return { end, t, gap };
    if (f.landable) return { end: 'landed', t, gap };
  }
  return { end: 'timeout', t: 420, gap };
}
function batch(slot: number, kg: number, skill = 0.75) {
  const runs = Array.from({ length: 30 }, (_, i) => play(slot, kg, ARCH[i % 6], skill, 1000 + i * 77));
  const win = runs.filter(x => x.end === 'landed');
  const count = runs.reduce<Record<string, number>>((m, x) => ((m[x.end] = (m[x.end] || 0) + 1), m), {});
  const med = win.map(x => x.t).sort((a, b) => a - b)[Math.floor(win.length / 2)] ?? 0;
  return { rate: win.length / runs.length, med, count, gap: Math.max(...runs.map(x => x.gap)) };
}

describe('trận dòng cá', () => {
  it('bảng cân bằng', () => {
    const rows: string[] = [];
    for (let s = 0; s < 4; s++) for (const kg of [1, 2, 5, 12, 26, 60, 118]) { const b = batch(s, kg); rows.push(`cần ${s + 1} | ${kg} kg | thắng ${(b.rate * 100).toFixed(0)}% | ${b.med.toFixed(0)}s | ${JSON.stringify(b.count)} | lệch dây ${b.gap.toFixed(1)}`); }
    console.log(rows.join('\n'));
  }, 30000);
  it('không trận nào bị treo, dây không lệch khoảng cách thật', () => {
    for (let s = 0; s < 4; s++) for (const kg of [2, 26, 118]) {
      const b = batch(s, kg);
      expect(b.count.timeout ?? 0).toBe(0);
      expect(b.gap).toBeLessThan(6);
    }
  });
  it('đúng cần thì thắng 65-95%', () => {
    // cá nhỏ dễ là chủ ý, nên trần tỷ lệ thắng chỉ áp cho cá lớn
    for (const [s, kg] of [[1, 2], [0, 5], [1, 12], [0, 26], [3, 60]] as const) {
      const b = batch(s, kg);
      expect(b.rate, `cần ${s + 1} ${kg}kg`).toBeGreaterThanOrEqual(0.65);
      if (kg >= 12) expect(b.rate, `cần ${s + 1} ${kg}kg`).toBeLessThanOrEqual(0.95);
    }
  });
  it('sai cần thì khó hẳn, chơi giỏi thì hơn chơi dở', () => {
    expect(batch(1, 60).rate).toBeLessThan(0.35);
    expect(batch(0, 12, 0.95).rate).toBeGreaterThan(batch(0, 12, 0.1).rate);
  });
});
