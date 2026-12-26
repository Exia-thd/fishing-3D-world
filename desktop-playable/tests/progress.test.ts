import { describe, expect, it } from 'vitest';
import bundle from '../../Assets/Resources/Data/fish_species_250.json';
import type { SpeciesRecord } from '../src/data/dataLoader';
import { freshSave, SaveStore } from '../src/save/saveStore';
import { buildLoadouts, LURE_SHOP } from '../src/progress/catalog';
import { Progression, questsFor } from '../src/progress/progression';
import type { CatchRecord } from '../src/ecosystem/ecosystem';

const species = bundle.species as unknown as SpeciesRecord[];
const store = () => ({ data: freshSave(), touch() {}, flush() {} }) as unknown as SaveStore;
const rec = (i: number, kg: number): CatchRecord => ({ species: species[i], weightKg: kg, lengthCm: 50, morph: 'Normal', isIGFATrophy: false, circleHookBonus: false, mapName: 'x', timeStr: 't' });

describe('tiến trình', () => {
  it('nhiệm vụ đổi theo ngày và giữ nguyên trong ngày', () => {
    expect(questsFor('2026-12-26')).toEqual(questsFor('2026-12-26'));
    const sets = new Set(Array.from({ length: 14 }, (_, i) => questsFor(`2026-12-${i + 10}`).map(q => q.id).join()));
    expect(sets.size).toBeGreaterThan(8);
    let day = new Date(2026, 11, 26);
    const s = store(), p = new Progression(s, () => day);
    s.data.quests[0].progress = 1;
    expect(p.refreshDaily()).toBe(false);
    day = new Date(2026, 11, 27);
    expect(p.refreshDaily()).toBe(true);
    expect(s.data.quests.every(q => q.progress === 0)).toBe(true);
  });
  it('giỏ cá: bán được tiền, bị bắt thì mất', () => {
    const p = new Progression(store());
    const c0 = p.state.cashVnd;
    p.recordCatch(rec(0, 10), 'MAP_001', false); p.keepFish(rec(0, 10));
    const v = p.basketValue;
    expect(v).toBeGreaterThan(200000);
    expect(p.state.cashVnd).toBeGreaterThanOrEqual(c0);
    const before = p.state.cashVnd;
    expect(p.sellBasket()).toBe(v);
    expect(p.state.cashVnd).toBe(before + v);
    p.keepFish(rec(1, 5));
    expect(p.caught()).toEqual({ fine: 300000, lost: 1 });
    expect(p.state.basket).toHaveLength(0);
  });
  it('ghi kỷ lục cá nhân', () => {
    const p = new Progression(store());
    expect(p.recordCatch(rec(2, 5), 'a', false).isNewSpecies).toBe(true);
    expect(p.recordCatch(rec(2, 4), 'a', false).isRecord).toBe(false);
    expect(p.recordCatch(rec(2, 6), 'a', false)).toMatchObject({ isRecord: true, prevBestKg: 5 });
    expect(p.state.records[species[2].id]).toMatchObject({ count: 3, bestKg: 6 });
  });
  it('nâng cấp trừ đúng tiền, không cộng dồn, không mua khi thiếu tiền', () => {
    const p = new Progression(store());
    p.state.cashVnd = 1e9;
    const base = buildLoadouts(p.state)[0].line.breakingKg;
    for (let i = 0; i < 3; i++) expect(p.buyUpgrade(0, 'line')).toBe(true);
    expect(p.buyUpgrade(0, 'line')).toBe(false);
    expect(buildLoadouts(p.state)[0].line.breakingKg).toBeCloseTo(base * 1.54);
    expect(buildLoadouts(p.state)[0].line.breakingKg).toBeCloseTo(base * 1.54);
    p.state.cashVnd = 10;
    expect(p.buyUpgrade(1, 'rod')).toBe(false);
    expect(p.buyLure('live_worm')).toBe(false);
  });
  it('mồi trong cửa hàng phủ hết loại mồi mà cá thích', () => {
    const have = new Set([...LURE_SHOP.map(l => l.spec.lureType), 'HollowBodyFrog', 'LippedCrankbait', 'GroundbaitFeeder', 'Popper']);
    expect([...new Set(species.flatMap(s => s.preferredLures))].filter(l => !have.has(l))).toEqual([]);
  });
});
