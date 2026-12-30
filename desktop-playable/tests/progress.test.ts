import { describe, expect, it } from 'vitest';
import bundle from '../../Assets/Resources/Data/fish_species_250.json';
import type { MapManifestRecord, SpeciesRecord } from '../src/data/dataLoader';
import { freshSave, parseSave, SaveStore } from '../src/save/saveStore';
import { buildLoadouts, LURE_SHOP } from '../src/progress/catalog';
import { isNight, Progression, questsFor, quotaFor } from '../src/progress/progression';
import { Coach, type HintKey } from '../src/ui/coach';
import { DIFFICULTIES, perkFx, perkPrice, PERKS } from '../src/progress/perks';
import type { CatchRecord } from '../src/ecosystem/ecosystem';

const species = bundle.species as unknown as SpeciesRecord[];
const store = () => ({ data: freshSave(), touch() {}, flush() {} }) as unknown as SaveStore;
const rec = (i: number, kg: number): CatchRecord => ({ species: species[i], weightKg: kg, lengthCm: 50, morph: 'Normal', isIGFATrophy: false, circleHookBonus: false, mapName: 'x', timeStr: 't' });

describe('mức khó và nâng cấp', () => {
  it('khó hơn thì đông người hơn, cá được giá hơn', () => {
    for (let i = 1; i < 4; i++) for (const k of ['wide', 'narrow', 'sight', 'speed', 'price', 'quota'] as const) expect(DIFFICULTIES[i][k]).toBeGreaterThan(DIFFICULTIES[i - 1][k]);
    expect(quotaFor(1, 1)).toBe(800000); expect(quotaFor(1, 1.5)).toBe(1200000);
  });
  it('còn cá trong giỏ thì không đổi được; giữa đêm thì chỉ tiêu không giảm', () => {
    const p = new Progression(store()); p.startNight(); expect(p.setDifficulty(3)).toBe(true); expect(p.state.night.quota).toBe(1200000);
    expect(p.setDifficulty(0)).toBe(true); expect(p.state.night.quota).toBe(1200000);
    p.keepFish(rec(0, 3)); expect(p.setDifficulty(3)).toBe(false); expect(p.state.settings.difficulty).toBe(0);
  });
  it('mua nâng cấp: trừ tiền, chặn theo cấp và tiền, có trần', () => {
    const p = new Progression(store()); expect(p.buyPerk('chay')).toBe(true); expect(p.state.cashVnd).toBe(1500000 - perkPrice(0)); expect(p.fx.run).toBeGreaterThan(1);
    p.state.cashVnd = 1e9; expect(p.buyPerk('chay')).toBe(false); p.state.level = 20;
    for (const q of PERKS) { for (let i = 0; i < 9; i++) p.buyPerk(q.id); expect(p.state.perks[q.id]).toBe(q.max); }
    expect(p.buyPerk('khong-co')).toBe(false); expect(p.fx.mash).toBe(4); expect(p.fx.load).toBeGreaterThan(0); expect(p.fx.fine).toBeGreaterThan(0);
    expect(Object.entries(perkFx({})).every(([k, v]) => k === 'trait' || Number.isFinite(v))).toBe(true);
  });
  it('file lưu cũ hoặc hỏng: mức Vừa, chưa nâng gì', () => {
    const o = JSON.parse(JSON.stringify(freshSave())); delete o.perks; delete o.settings.difficulty; const a = parseSave(JSON.stringify(o)); expect(a.settings.difficulty).toBe(1); expect(a.perks).toEqual({});
    const b = parseSave(JSON.stringify({ ...o, perks: { chay: 99, tai: -3, la: 2 }, settings: { difficulty: 'x' } })); expect(b.perks).toEqual({ chay: 5 }); expect(b.settings.difficulty).toBe(1);
  });
});
describe('tiến trình', () => {
  it('việc phụ đổi theo đêm và giữ nguyên trong đêm', () => {
    expect(questsFor('dem-3')).toEqual(questsFor('dem-3'));
    expect(questsFor('dem-3')).toHaveLength(2);
    expect(new Set(Array.from({ length: 14 }, (_, i) => questsFor(`dem-${i}`).map(q => q.id).join())).size).toBeGreaterThan(8);
    const s = store(), p = new Progression(s);
    s.data.quests[0].progress = 1;
    expect(p.refreshQuests()).toBe(false);
    p.startNight();
    expect(s.data.quests.every(q => q.progress === 0)).toBe(true);
  });
  it('giỏ cá: bán được tiền và tính vào chỉ tiêu, bị bắt thì mất', () => {
    const p = new Progression(store());
    p.keepFish(rec(0, 10));
    const v = p.basketValue, before = p.state.cashVnd;
    expect(v).toBeGreaterThan(200000);
    expect(p.sellBasket(2)).toBe(v * 2);
    expect(p.state.cashVnd).toBe(before + v * 2);
    expect(p.state.night.delivered).toBe(v * 2);
    p.keepFish(rec(1, 5));
    p.state.cashVnd = 100000; expect(p.fine).toBe(100000);
    p.state.cashVnd = 1500000; expect(p.fine).toBe(300000);
    p.state.cashVnd = 1e9; expect(p.fine).toBe(2000000);
    p.state.cashVnd = 8000000;
    expect(p.caught()).toEqual({ fine: 800000, lost: 1 });
    expect(p.state.basket).toHaveLength(0);
    expect(p.canBeg).toBe(true);
    expect(p.caught(false).fine).toBe(0);
    expect(p.canBeg).toBe(false);
  });
  it('chỉ tiêu theo cấp và giờ đêm', () => {
    expect([1, 2, 17, 40].map(l => quotaFor(l))).toEqual([800000, 1000000, 4000000, 4000000]);
    expect([5.9, 6, 12, 17.9, 18, 23].map(isNight)).toEqual([true, false, false, false, true, true]);
  });
  it('hụt ba đêm liền: nợ, giữ cần, màn phạt; không mất cấp, sổ cá hay đồ đã mua', () => {
    const p = new Progression(store()), s = p.state;
    s.level = 5; s.upgrades.line[1] = 2; s.records.x = { count: 1, bestKg: 1, bestCm: 1, mapName: '', firstAt: '' }; s.visitedMaps = ['a', 'b']; s.ownedLures = ['texas']; s.heat = { m: 2 };
    const keep = () => JSON.stringify([s.level, s.upgrades, s.records, s.visitedMaps, s.ownedLures]), k0 = keep();
    p.startNight(); s.night.delivered = 600000;
    expect(p.endNight()).toMatchObject({ ok: false, added: 1200000, debt: 1200000, misses: 1, held: -1, penalty: false });
    expect(s.heat.m).toBe(1);
    p.startNight(); expect(p.endNight()).toMatchObject({ misses: 2, held: 1, penalty: false });
    p.startNight(); expect(p.endNight()).toMatchObject({ misses: 3, penalty: true });
    expect(keep()).toBe(k0);
    p.labourDone();
    expect([s.debt, s.misses, s.heldSlot, s.penalty]).toEqual([0, 0, -1, '']);
  });
  it('đủ chỉ tiêu thì xoá chuỗi hụt, trả đủ nợ thì lấy lại cần', () => {
    const p = new Progression(store()), s = p.state;
    s.misses = 2; s.debt = 1000000; s.heldSlot = 3; s.cashVnd = 400000;
    p.startNight(); s.night.delivered = s.night.quota;
    expect(p.endNight()).toMatchObject({ ok: true, added: 0, misses: 0, held: 3 });
    expect(p.payDebt()).toBe(400000); expect(s.heldSlot).toBe(3);
    s.cashVnd = 5000000; expect(p.payDebt()).toBe(600000);
    expect([s.debt, s.heldSlot, s.cashVnd]).toEqual([0, -1, 4400000]);
  });
  it('chuyến trả nợ chỉ cho đồ cơ bản, thua cũng không mất nâng cấp', () => {
    const s = freshSave(), base = buildLoadouts(s)[0].line.breakingKg; s.upgrades.line[0] = 3;
    expect(buildLoadouts(s, true)[0].line.breakingKg).toBeCloseTo(base);
    expect(buildLoadouts(s)[0].line.breakingKg).toBeGreaterThan(base * 1.4);
  });
  it('đọc file lưu 7.0 không mất gì, trường mới có mặc định, trường hỏng thì bỏ', () => {
    const old = { version: 2, cashVnd: 7654321, xp: 50, level: 9, totalCaught: 80, visitedMaps: ['MAP_001', 'MAP_007'], questDay: '2026-12-26', quests: [], records: { a: { count: 2, bestKg: 3, bestCm: 4, mapName: 'm', firstAt: 't' } }, basket: [{ speciesId: 'a', weightKg: 2, lengthCm: 40, morph: 'Normal', valueVnd: 9 }], upgrades: { rod: [3, 0, 1, 0], reel: [1, 0, 0, 0], line: [2, 0, 0, 0] }, ownedLures: ['texas'], slotLure: ['texas', '', '', ''], lastMapId: 'MAP_007', coach: { cast: 3 }, lossStreak: 1, settings: { fov: 80, freeRoam: true } };
    const s = parseSave(JSON.stringify(old));
    expect(s).toMatchObject({ ...old, questDay: '2026-12-26' });
    expect(s).toMatchObject({ debt: 0, misses: 0, heldSlot: -1, penalty: '', heat: {}, stash: {}, hunted: '', night: { active: false } });
    expect(s.settings.relaxed).toBe(false);
    const bad = parseSave(JSON.stringify({ ...old, heat: { a: 'x', b: 99 }, stash: { a: 5 }, night: 'hỏng', penalty: 'gì đó', heldSlot: 77, clock: NaN, debt: -4 }));
    expect(bad).toMatchObject({ cashVnd: 7654321, heat: { b: 3 }, stash: {}, penalty: '', heldSlot: 3, debt: 0 });
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
  it('chữ nhắc lúc cá cắn và kéo cá không bao giờ ẩn, chữ khác thì ẩn dần', () => {
    let t = 0; const c = new Coach(store(), () => t), run = (k: HintKey) => Array.from({ length: 20 }, () => { t += 60; return c.show(k); });
    for (const k of ['bite', 'run', 'lean', 'tired', 'shake'] as HintKey[]) expect(run(k).every(Boolean)).toBe(true);
    expect(run('cast').filter(Boolean)).toHaveLength(3);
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

describe('mở hồ mới', () => {
  const maps = ['a', 'b', 'c', 'd', 'e', 'f'].map(mapId => ({ mapId, biomeId: 'SEAsiaMekong' })) as unknown as MapManifestRecord[];
  it('lên cấp thì chờ, thoát êm rồi hồ mới mở', () => {
    const p = new Progression(store()), can = () => maps.filter(m => p.canVisit(m, maps)).length, n0 = can(); p.state.level = 3;
    expect(can()).toBe(n0); const wait = p.waitingMaps(maps).length; expect(wait).toBeGreaterThan(0);
    expect(p.openMaps(maps, 0)).toEqual([]); expect(p.openMaps(maps, 1).length).toBe(1); expect(can()).toBe(n0 + 1);
    expect(p.openMaps(maps, 2).length).toBe(2); expect(p.waitingMaps(maps).length).toBe(wait - 3); p.openMaps(maps, 99); expect(can()).toBe(n0 + wait); expect(p.openMaps(maps, 2)).toEqual([]);
  });
  it('bản lưu cũ giữ nguyên hồ đã mở', () => { expect(parseSave(JSON.stringify({ version: 2, level: 7 })).mapLevel).toBe(7); expect(parseSave(JSON.stringify({ version: 2, level: 7, mapLevel: 5 })).mapLevel).toBe(5); });
});
