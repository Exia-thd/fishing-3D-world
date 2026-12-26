import type { MapManifestRecord } from '../data/dataLoader';
import type { CatchRecord } from '../ecosystem/ecosystem';
import { bodyOf } from '../fish/fishBodies';
import type { QuestState, SaveData, SaveStore } from '../save/saveStore';
import { LURE_SHOP, MAX_TIER, requiredLevel, UpgradeKind, upgradePrice } from './catalog';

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
const PER_DAY = 4;

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Chọn nhiệm vụ theo ngày: cùng ngày luôn ra cùng bộ, qua ngày thì đổi. */
export function questsFor(day: string): QuestState[] {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = POOL.slice(), out: QuestDef[] = [];
  while (out.length < PER_DAY) {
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

  constructor(private store: SaveStore, private now: () => Date = () => new Date()) { this.refreshDaily(); }
  public get state(): SaveData { return this.store.data; }

  public refreshDaily(): boolean {
    const day = dayKey(this.now());
    if (this.state.questDay === day && this.state.quests.length === PER_DAY) return false;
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
    this.store.touch();
    return xp;
  }
  public get basketValue() { return this.state.basket.reduce((a, f) => a + f.valueVnd, 0); }
  public sellBasket(): number {
    const v = this.basketValue;
    this.state.cashVnd += v;
    this.state.basket = [];
    this.store.touch();
    return v;
  }
  /** Bị bắt: mất giỏ cá và nộp phạt. */
  public caught(): { fine: number; lost: number } {
    const fine = Math.min(this.state.cashVnd, 300000), lost = this.state.basket.length;
    this.state.cashVnd -= fine;
    this.state.basket = [];
    this.store.touch();
    return { fine, lost };
  }
  public escaped(): number {
    this.state.cashVnd += 150000;
    this.addXp(50);
    this.advance('escape');
    this.store.touch();
    return 150000;
  }
  public counterSurge() { this.addXp(12); this.advance('counter'); this.store.touch(); }

  public visitMap(mapId: string) {
    if (!this.state.visitedMaps.includes(mapId)) this.state.visitedMaps.push(mapId);
    this.state.lastMapId = mapId;
    this.store.touch();
  }
  public canVisit(map: MapManifestRecord, all: MapManifestRecord[]) {
    return this.state.settings.freeRoam || this.state.visitedMaps.includes(map.mapId) || this.state.level >= requiredLevel(map, all);
  }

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
