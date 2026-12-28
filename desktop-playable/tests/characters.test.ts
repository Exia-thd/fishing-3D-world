import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterOf, isCharacter } from '../src/character/characters';
import { Progression } from '../src/progress/progression';
import { requiredLevel } from '../src/progress/catalog';
import { climateOf, hearMult, pickSky, sightMult } from '../src/ecosystem/skyPlan';
import { EXTRA_MAPS } from '../src/data/extraMaps';
import { TRAITS } from '../src/world/mapTraits';
import { freshSave, parseSave, SaveStore } from '../src/save/saveStore';

const make = () => new Progression({ data: freshSave(), touch() {}, flush() {} } as unknown as SaveStore);
describe('nhân vật', () => {
  it('ba người cũ có sẵn, hai mươi người mới, mỗi người một kỹ năng riêng', () => {
    expect(CHARACTERS.length).toBe(23); expect(CHARACTERS.filter(c => c.unlock.kind === 'free').length).toBe(3);
    for (const f of [(c: typeof CHARACTERS[0]) => c.id, (c: typeof CHARACTERS[0]) => c.name, (c: typeof CHARACTERS[0]) => c.skill]) expect(new Set(CHARACTERS.map(f)).size).toBe(23);
    const how = CHARACTERS.map(c => c.active?.id ?? Object.keys(c.trait ?? {}).join()); expect(new Set(how).size).toBe(23);
    for (const c of CHARACTERS) expect(!!c.active !== !!c.trait).toBe(true);
  });
  it('mua: đủ cấp và đủ tiền mới được, trừ đúng tiền, không mua hai lần', () => {
    for (const c of CHARACTERS) if (c.unlock.kind === 'buy') {
      const p = make(), { level, price } = c.unlock; p.state.cashVnd = price; p.state.level = level - 1; expect(p.buyCharacter(c.id)).toBe(false);
      p.state.level = level; p.state.cashVnd = price - 1; expect(p.buyCharacter(c.id)).toBe(false); p.state.cashVnd = price + 5; expect(p.buyCharacter(c.id)).toBe(true); expect(p.state.cashVnd).toBe(5); expect(p.owns(c.id)).toBe(true);
      p.state.cashVnd = 1e9; expect(p.buyCharacter(c.id)).toBe(false);
    }
    expect(make().buyCharacter('bep')).toBe(false); expect(make().buyCharacter('ma')).toBe(false);
  });
  it('việc phải làm: đúng mốc mới mở, và báo một lần', () => {
    const marks: Record<string, (p: Progression, n: number) => void> = {
      bep: (p, n) => { p.state.totalCaught = n; }, tiendao: (p, n) => { p.state.stats.esc = n; }, cuubinh: (p, n) => { p.state.stats.esc = n; }, thongtho: (p, n) => { p.state.stats.nights = n; }, nhaitieng: (p, n) => { p.state.stats.freed = n; }, trinhsat: (p, n) => { p.state.stats.clean = n; }, dovat: (p, n) => { p.state.stats.freeGrip = n; },
      boiloi: (p, n) => { p.state.records = Object.fromEntries(Array.from({ length: n }, (_, i) => ['f' + i, { count: 1, bestKg: 1, bestCm: 1, mapName: '', firstAt: '' }])); }, sanca: (p, n) => { p.state.records = { a: { count: 1, bestKg: n, bestCm: 1, mapName: '', firstAt: '' } }; }, thuyentruong: (p, n) => { p.state.visitedMaps = Array.from({ length: n }, (_, i) => 'M' + i); }
    };
    for (const c of CHARACTERS) if (c.unlock.kind === 'deed') { const p = make(), got: string[] = []; p.onUnlock = q => got.push(q.id); marks[c.id](p, c.unlock.target - 1); p.checkUnlocks(); expect(p.owns(c.id), c.id).toBe(false); marks[c.id](p, c.unlock.target); p.checkUnlocks(); p.checkUnlocks(); expect(p.owns(c.id), c.id).toBe(true); expect(got.filter(i => i === c.id).length).toBe(1); }
  });
  it('lưu rồi mở lại vẫn còn; bản lưu cũ không có mục này vẫn chạy', () => {
    const s = freshSave(); s.unlocked = ['yta', 'cuuhoa']; s.stats = { esc: 3 }; const q = parseSave(JSON.stringify(s))!; expect(q.unlocked).toEqual(['yta', 'cuuhoa']); expect(q.stats.esc).toBe(3);
    const old = JSON.parse(JSON.stringify(s)); delete old.unlocked; delete old.stats; const o = parseSave(JSON.stringify(old))!; expect(o.unlocked).toEqual([]); expect(o.stats).toEqual({});
    expect(isCharacter('khong-co')).toBe(false); expect(characterOf('khong-co').id).toBe('angler_m');
  });
});
describe('thời tiết và bản đồ mới', () => {
  it('mưa át tiếng, sương che mắt, chớp thì lộ', () => { expect(hearMult(1, 11)).toBeLessThan(0.55); expect(hearMult(0, 3)).toBe(1); expect(sightMult(0, 1, 0, 0)).toBeLessThan(0.6); expect(sightMult(1, 0, 0, 1)).toBeGreaterThan(sightMult(1, 0, 0, 0)); });
  it('thung lũng mưa chỉ có mưa; vùng băng không có mưa', () => { let now = null as ReturnType<typeof pickSky> | null; for (let i = 0; i < 200; i++) { now = pickSky(climateOf('MAP_103', 'SEAsiaMekong'), now); expect(['rain', 'storm']).toContain(now); expect(['rain', 'storm']).not.toContain(pickSky(climateOf('x', 'ArcticIceTundra'), null)); } });
  it('ba bản đồ mới mở từ cấp 1 và có cách bày riêng', () => { expect(EXTRA_MAPS.length).toBe(3); expect(new Set(EXTRA_MAPS.map(m => TRAITS[m.mapId].chase)).size).toBe(3); for (const m of EXTRA_MAPS) expect(requiredLevel(m, EXTRA_MAPS)).toBe(1); });
});
