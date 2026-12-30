import type { MapManifestRecord } from '../data/dataLoader';
import type { CatchRecord } from '../ecosystem/ecosystem';
import { bodyOf } from '../fish/fishBodies';
import { Character, characterOf, CHARACTERS, ownsCharacter } from '../character/characters';
import type { QuestState, SaveData, SaveStore } from '../save/saveStore';
import { BASE_PRICE, LURE_SHOP, MAX_TIER, requiredLevel, UpgradeKind, upgradePrice } from './catalog';

import { Difficulty, difficultyOf, PerkFx, perkFx, perkLevel, perkPrice, PERKS } from './perks';

export const formatVnd = (v: number) => Math.round(v).toLocaleString('vi-VN') + 'đ';

interface QuestDef { id: string; kind: string; title: string; desc: string; target: number; rewardVnd: number }
const POOL: QuestDef[] = [
  { id: 'q_catch_3', kind: 'catch', title: 'Khai cần', desc: 'Câu được 3 con cá', target: 3, rewardVnd: 500000 },
  { id: 'q_catch_6', kind: 'catch', title: 'Đầy giỏ', desc: 'Câu được 6 con cá', target: 6, rewardVnd: 1100000 },
  { id: 'q_big_8', kind: 'big8', title: 'Săn hàng nặng', desc: 'Câu 1 con từ 8 kg trở lên', target: 1, rewardVnd: 900000 },
  { id: 'q_big_25', kind: 'big25', title: 'Quái vật đáy hồ', desc: 'Câu 1 con từ 25 kg trở lên', target: 1, rewardVnd: 2200000 },
  { id: 'q_stealth', kind: 'stealth', title: 'Bóng ma bờ hồ', desc: 'Lên cá khi đang cúi [C]', target: 1, rewardVnd: 700000 },
  { id: 'q_escape', kind: 'escape', title: 'Chạy thoát thân', desc: 'Cắt đuôi bảo vệ 1 lần', target: 1, rewardVnd: 800000 },
  { id: 'q_counter', kind: 'counter', title: 'Phản xạ', desc: 'Đỡ đúng 4 cú lắc đầu [E]', target: 4, rewardVnd: 600000 },
  { id: 'q_explore', kind: 'explore', title: 'Đổi gió', desc: 'Câu cá ở 2 bản đồ khác nhau', target: 2, rewardVnd: 900000 },
  { id: 'q_species', kind: 'species', title: 'Sưu tầm', desc: 'Câu 3 loài khác nhau', target: 3, rewardVnd: 1000000 },
  { id: 'q_catfish', kind: 'catfish', title: 'Lão làng cá da trơn', desc: 'Câu 2 con cá da trơn', target: 2, rewardVnd: 800000 },
  { id: 'q_release', kind: 'release', title: 'Thả về sông', desc: 'Thả 2 con cá sau khi câu', target: 2, rewardVnd: 600000 },
  { id: 'q_record', kind: 'record', title: 'Vượt chính mình', desc: 'Phá 2 kỷ lục cá nhân', target: 2, rewardVnd: 900000 }
];
const PER_NIGHT = 2;

/** Chỉ tiêu một đêm: 800.000đ ở cấp 1, mỗi cấp thêm 200.000đ, tối đa 4 triệu; nhân thêm hệ số của mức khó. */
export const quotaFor = (level: number, mult = 1) => Math.round(Math.min(4000000, 800000 + (level - 1) * 200000) * mult / 10000) * 10000;
export const isNight = (h: number) => h >= 18 || h < 6;
export interface DawnReport { n: number; ok: boolean; delivered: number; quota: number; added: number; misses: number; debt: number; held: number; penalty: boolean }

/** Chọn việc phụ theo đêm: cùng một đêm luôn ra cùng bộ, qua đêm thì đổi. */
export function questsFor(day: string): QuestState[] {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = POOL.slice(), out: QuestDef[] = [];
  while (out.length < PER_NIGHT) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const q = pool.splice(h % pool.length, 1)[0];
    if (!out.some(o => o.id.split('_')[1] === q.id.split('_')[1])) out.push(q);
  }
  return out.map(q => ({ ...q, progress: 0, completed: false }));
}

export interface CatchOutcome { valueVnd: number; isNewSpecies: boolean; isRecord: boolean; prevBestKg: number }

export class Progression {
  public onQuestCompleted?: (q: QuestState) => void;
  public onLevelUp?: (level: number) => void;
  private sessionSpecies = new Set<string>();
  private sessionMaps = new Set<string>();

  constructor(private store: SaveStore) { this.refreshQuests(); }
  public get state(): SaveData { return this.store.data; }

  public get difficulty(): Difficulty { return difficultyOf(this.state); }
  public get fx(): PerkFx { return perkFx(this.state.perks, this.state.settings.character); }
  public get character(): Character { return characterOf(this.state.settings.character); }
  public onUnlock?: (c: Character) => void;
  public owns(id: string) { return ownsCharacter(this.state, id); }
  /** Đếm một việc đã làm rồi xem có mở thêm ai không. */
  public count(k: string, n = 1) { this.state.stats[k] = (this.state.stats[k] ?? 0) + n; this.checkUnlocks(); this.store.touch(); }
  public checkUnlocks() {
    for (const c of CHARACTERS) if (c.unlock.kind === 'deed' && !this.owns(c.id) && c.unlock.now(this.state) >= c.unlock.target) { this.state.unlocked.push(c.id); this.store.touch(); this.onUnlock?.(c); }
  }
  public buyCharacter(id: string): boolean {
    const s = this.state, c = CHARACTERS.find(q => q.id === id);
    if (!c || c.unlock.kind !== 'buy' || this.owns(id) || s.level < c.unlock.level || s.cashVnd < c.unlock.price) return false;
    s.cashVnd -= c.unlock.price; s.unlocked.push(c.id); this.store.touch(); return true;
  }
  /** Giỏ còn cá thì chưa đổi được, kẻo câu ở mức dễ rồi bán giá mức khó. Đang giữa đêm thì chỉ tiêu chỉ có thể tăng. */
  public setDifficulty(d: number): boolean {
    const s = this.state; if (s.basket.length || s.penalty || d === s.settings.difficulty) return false;
    s.settings.difficulty = d; if (s.night.active) s.night.quota = Math.max(s.night.quota, quotaFor(s.level, this.difficulty.quota));
    this.store.touch(); return true;
  }
  public buyPerk(id: string): boolean {
    const s = this.state, q = PERKS.find(k => k.id === id), t = s.perks[id] ?? 0;
    if (!q || t >= q.max || s.level < perkLevel(t) || s.cashVnd < perkPrice(t)) return false;
    s.cashVnd -= perkPrice(t); s.perks[id] = t + 1; this.store.touch(); return true;
  }

  /** Hai việc phụ cho mỗi đêm trong game. */
  public refreshQuests(): boolean {
    const day = `dem-${this.state.night.n}`;
    if (this.state.questDay === day && this.state.quests.length === PER_NIGHT) return false;
    this.state.questDay = day;
    this.state.quests = questsFor(day);
    this.sessionSpecies.clear();
    this.sessionMaps.clear();
    this.store.touch();
    return true;
  }

  public static valueOf(rec: CatchRecord): number {
    const morph = rec.morph === 'Normal' ? 1 : rec.morph === 'LegendaryScarred' ? 4 : 2.8;
    return Math.round((60000 + 52000 * Math.pow(rec.weightKg, 0.86)) * morph * (rec.isIGFATrophy ? 1.5 : 1) / 1000) * 1000;
  }

  public recordCatch(rec: CatchRecord, mapId: string, crouched: boolean): CatchOutcome {
    const s = this.state, id = rec.species.id, old = s.records[id];
    const isRecord = !!old && rec.weightKg > old.bestKg;
    s.records[id] = {
      count: (old?.count ?? 0) + 1,
      bestKg: Math.max(old?.bestKg ?? 0, rec.weightKg), bestCm: Math.max(old?.bestCm ?? 0, rec.lengthCm),
      mapName: !old || isRecord ? rec.mapName : old.mapName, firstAt: old?.firstAt ?? rec.timeStr
    };
    s.totalCaught++;
    this.addXp(Math.round(45 + 26 * Math.sqrt(rec.weightKg) + (old ? 0 : 60)));
    this.advance('catch');
    if (rec.weightKg >= 8) this.advance('big8');
    if (rec.weightKg >= 25) this.advance('big25');
    if (crouched) this.advance('stealth');
    if (isRecord) this.advance('record');
    if (bodyOf(rec.species) === 'catfish') this.advance('catfish');
    if (!this.sessionSpecies.has(id)) { this.sessionSpecies.add(id); this.advance('species'); }
    if (!this.sessionMaps.has(mapId)) { this.sessionMaps.add(mapId); this.advance('explore'); }
    this.checkUnlocks();
    this.store.touch();
    return { valueVnd: Progression.valueOf(rec), isNewSpecies: !old, isRecord, prevBestKg: old?.bestKg ?? 0 };
  }

  public keepFish(rec: CatchRecord) {
    this.state.basket.push({ speciesId: rec.species.id, weightKg: rec.weightKg, lengthCm: rec.lengthCm, morph: rec.morph, valueVnd: Progression.valueOf(rec) });
    this.store.touch();
  }
  public releaseFish(rec: CatchRecord): number {
    const xp = Math.round(50 + 22 * Math.sqrt(rec.weightKg));
    this.addXp(xp);
    this.advance('release');
    this.count('freed');
    this.store.touch();
    return xp;
  }
  public get basketValue() { return this.state.basket.reduce((a, f) => a + f.valueVnd, 0); }
  public get basketKg() { return this.state.basket.reduce((a, f) => a + f.weightKg, 0); }
  /** Giá thật lúc bán ở đây: tính cả mức khó, mối quen và vùng đang truy quét. Chỗ nào ghi tiền cá cũng phải dùng số này. */
  public saleMult(mapId: string) { return (this.heatOf(mapId) >= 3 ? 2 : 1) * this.difficulty.price * this.fx.sell; }
  public saleValue(vnd: number, mapId: string) { return Math.round(vnd * this.saleMult(mapId)); }
  /** Bán cả giỏ ở lối thoát. Tiền về túi mình, đồng thời tính vào chỉ tiêu đêm nay. */
  public sellBasket(mult = 1): number {
    const v = Math.round(this.basketValue * mult);
    this.state.cashVnd += v;
    this.state.night.delivered += v;
    this.state.basket = [];
    this.store.touch();
    return v;
  }
  public get fine() { return this.state.settings.relaxed ? 0 : Math.min(this.state.cashVnd, Math.round(Math.max(300000, Math.min(2000000, this.state.cashVnd * 0.1)) * this.fx.fine / 1000) * 1000); }
  /** Bị bắt: mất giỏ cá và nộp phạt 10% tiền mặt (300 nghìn tới 2 triệu). Xin tha thì khỏi nộp. */
  public caught(pay = true): { fine: number; lost: number } {
    const fine = pay ? this.fine : 0, lost = this.state.basket.length;
    if (!pay) this.state.night.begged = true;
    this.state.cashVnd -= fine;
    this.state.basket = [];
    this.store.touch();
    return { fine, lost };
  }
  public escaped(): number {
    this.addXp(80);
    this.advance('escape');
    this.count('esc');
    this.store.touch();
    return 80;
  }
  /** Giỏ nhẹ và chưa xin lần nào trong đêm thì còn xin tha được. */
  public get canBeg() { return !!this.fx.trait.alwaysBeg || (this.basketKg < 5 && !this.state.night.begged); }

  // ───── Độ nóng và hốc giấu cá ─────
  public heatOf(mapId: string) { return this.state.heat[mapId] ?? 0; }
  public addHeat(mapId: string, d: number) { const v = Math.max(0, Math.min(3, this.heatOf(mapId) + d)); if (v) this.state.heat[mapId] = v; else delete this.state.heat[mapId]; this.store.touch(); return v; }
  public setHunted(mapId: string) { this.state.hunted = mapId; this.store.touch(); }
  public stashOf(key: string) { return this.state.stash[key] ?? []; }
  public hideFish(key: string) { const n = this.state.basket.length; this.state.stash[key] = [...this.stashOf(key), ...this.state.basket]; this.state.basket = []; this.store.touch(); return n; }
  public takeFish(key: string) { const l = this.stashOf(key); this.state.basket.push(...l); delete this.state.stash[key]; this.store.touch(); return l.length; }
  public loseStash(key: string) { const n = this.stashOf(key).length; delete this.state.stash[key]; this.store.touch(); return n; }

  // ───── Chỉ tiêu mỗi đêm ─────
  public startNight() {
    const s = this.state; s.night.n++; s.night.active = true; s.night.begged = false; s.night.quota = quotaFor(s.level, this.difficulty.quota);
    this.refreshQuests(); this.store.touch();
  }
  /** Trời sáng: đủ thì sạch, thiếu thì phần thiếu cộng 20% vào nợ. Hai đêm liền bị giữ cần, ba đêm liền vào màn phạt. */
  public endNight(): DawnReport {
    const s = this.state, g = s.night, short = Math.max(0, g.quota - g.delivered), ok = short === 0, delivered = g.delivered;
    g.active = false; g.delivered = 0;
    for (const k of Object.keys(s.heat)) this.addHeat(k, -1);
    const added = ok ? 0 : Math.round(short * 1.2 / 1000) * 1000;
    if (ok) { s.misses = 0; this.addXp(150); this.count('nights'); } else { s.debt += added; s.misses++; }
    if (s.misses >= 2 && s.heldSlot < 0) { const u = s.upgrades, score = (i: number) => (u.rod[i] + u.reel[i] + u.line[i]) * 1e9 + BASE_PRICE[i]; s.heldSlot = [0, 1, 2, 3].reduce((a, i) => (score(i) > score(a) ? i : a), 0); }
    if (s.misses >= 3) s.penalty = 'choose';
    this.store.touch();
    return { n: g.n, ok, delivered, quota: g.quota, added, misses: s.misses, debt: s.debt, held: s.heldSlot, penalty: s.penalty === 'choose' };
  }
  public setPenalty(p: SaveData['penalty']) { this.state.penalty = p; this.store.touch(); }
  private clean() { const s = this.state; s.debt = 0; s.misses = 0; s.heldSlot = -1; s.penalty = ''; this.store.touch(); }
  public payDebt(): number { const s = this.state, v = Math.min(s.cashVnd, s.debt); s.cashVnd -= v; s.debt -= v; if (s.debt <= 0 && v > 0) this.clean(); this.store.touch(); return v; }
  /** Xong màn lao động: sạch nợ, lấy lại cần, không có tiền. */
  public labourDone() { this.clean(); }
  public heistWon(): number { this.clean(); this.state.cashVnd += 1000000; this.addXp(300); this.store.touch(); return 1000000; }
  public counterSurge() { this.addXp(12); this.advance('counter'); this.store.touch(); }

  public visitMap(mapId: string) {
    if (!this.state.visitedMaps.includes(mapId)) this.state.visitedMaps.push(mapId);
    this.state.lastMapId = mapId;
    this.checkUnlocks();
    this.store.touch();
  }
  public canVisit(map: MapManifestRecord, all: MapManifestRecord[]) {
    return this.state.settings.freeRoam || this.state.visitedMaps.includes(map.mapId) || this.state.openedMaps.includes(map.mapId) || this.state.mapLevel >= requiredLevel(map, all);
  }
  /** Đủ cấp nhưng còn chờ: mỗi chuyến mang cá ra được mới mở thêm. Hồ cần cấp thấp đứng trước. */
  public waitingMaps(all: MapManifestRecord[]) { return all.filter(m => !this.canVisit(m, all) && requiredLevel(m, all) <= this.state.level).sort((a, b) => requiredLevel(a, all) - requiredLevel(b, all)); }
  /** Mở `n` hồ đang chờ và trả về danh sách; hồ thứ hai ưu tiên vùng khác cho đỡ trùng cảnh. */
  public openMaps(all: MapManifestRecord[], n: number) {
    const wait = this.waitingMaps(all), out: MapManifestRecord[] = [];
    while (out.length < n && wait.length) { const i = Math.max(0, wait.findIndex(m => out.every(o => o.biomeId !== m.biomeId))); out.push(...wait.splice(i, 1)); }
    this.state.openedMaps.push(...out.map(m => m.mapId)); this.store.touch(); return out;
  }
  /** Cấp gần nhất sẽ có thêm hồ, 0 nếu đã mở hết. */
  public nextMapLevel(all: MapManifestRecord[]) { const l = all.map(m => requiredLevel(m, all)).filter(r => r > this.state.level); return l.length ? Math.min(...l) : 0; }
  /** Tổng kinh nghiệm từ đầu tới giờ, để tính một chuyến được bao nhiêu. */
  public get totalXp() { const s = this.state; return 100 * s.level * (s.level - 1) + s.xp; }

  public buyUpgrade(slot: number, kind: UpgradeKind): boolean {
    const t = this.state.upgrades[kind][slot];
    if (t >= MAX_TIER) return false;
    const price = upgradePrice(slot, kind, t);
    if (this.state.cashVnd < price) return false;
    this.state.cashVnd -= price;
    this.state.upgrades[kind][slot] = t + 1;
    this.store.touch();
    return true;
  }
  public buyLure(id: string): boolean {
    const o = LURE_SHOP.find(l => l.spec.id === id);
    if (!o || this.state.ownedLures.includes(id) || this.state.cashVnd < o.priceVnd) return false;
    this.state.cashVnd -= o.priceVnd;
    this.state.ownedLures.push(id);
    this.store.touch();
    return true;
  }
  public equipLure(slot: number, id: string) { this.state.slotLure[slot] = id; this.store.touch(); }
  public saveSettings() { this.store.touch(); }

  private advance(kind: string) {
    for (const q of this.state.quests) {
      if (q.kind !== kind || q.completed) continue;
      q.progress = Math.min(q.target, q.progress + 1);
      if (q.progress >= q.target) {
        q.completed = true;
        this.state.cashVnd += q.rewardVnd;
        this.addXp(120);
        this.onQuestCompleted?.(q);
      }
    }
  }
  private addXp(n: number) {
    const s = this.state;
    s.xp += n;
    while (s.xp >= s.level * 200) { s.xp -= s.level * 200; s.level++; this.onLevelUp?.(s.level); }
  }
}
