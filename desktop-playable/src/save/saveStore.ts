import type { RareMorph } from '../fish/fishMesh';

/** Cầu nối do electron/preload.cjs cung cấp; khi chạy trong trình duyệt thì dùng localStorage. */
declare global {
  interface Window { desktopSave?: { load(): string | null; write(json: string): boolean } }
}

export interface QuestState {
  id: string; title: string; desc: string; kind: string;
  progress: number; target: number; rewardVnd: number; completed: boolean;
}
export interface SpeciesRecordEntry { count: number; bestKg: number; bestCm: number; mapName: string; firstAt: string }
export interface BasketFish { speciesId: string; weightKg: number; lengthCm: number; morph: RareMorph; valueVnd: number }

export interface SaveData {
  version: 2;
  cashVnd: number;
  xp: number;
  level: number;
  totalCaught: number;
  visitedMaps: string[];
  questDay: string;
  quests: QuestState[];
  records: Record<string, SpeciesRecordEntry>;
  basket: BasketFish[];
  upgrades: { rod: number[]; reel: number[]; line: number[] };
  ownedLures: string[];
  slotLure: string[];
  lastMapId: string;
  /** Số lần đã chỉ từng thao tác, và số trận thua liền gần nhất. */
  coach: Record<string, number>;
  lossStreak: number;
  settings: { character: string; freeRoam: boolean; fov: number; holdToReel: boolean; cameraOnlyLockOn: boolean; reflections: boolean; autoRes: boolean; volume: number; hintsAlways: boolean; juice: boolean };
}

const KEY = 'abyssal_horizon_save_v2';
const OLD_KEY = 'abyssal_horizon_poaching_save_v1';

export function freshSave(): SaveData {
  return {
    version: 2, cashVnd: 1500000, xp: 0, level: 1, totalCaught: 0, visitedMaps: ['MAP_001'], questDay: '', quests: [],
    records: {}, basket: [], upgrades: { rod: [0, 0, 0, 0], reel: [0, 0, 0, 0], line: [0, 0, 0, 0] },
    ownedLures: [], slotLure: ['', '', '', ''], lastMapId: 'MAP_001', coach: {}, lossStreak: 0,
    settings: { character: 'angler_m', freeRoam: false, fov: 66, holdToReel: true, cameraOnlyLockOn: true, reflections: true, autoRes: true, volume: 0.8, hintsAlways: false, juice: true }
  };
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Đọc mọi phiên bản cũ; trường hỏng hoặc thiếu được thay bằng mặc định thay vì mất cả file. */
export function parseSave(raw: string | null): SaveData {
  const base = freshSave();
  if (!raw) return base;
  let p: Partial<SaveData>;
  try { p = JSON.parse(raw); } catch { return base; }
  if (!p || typeof p !== 'object') return base;
  const four = (a: unknown) => [0, 1, 2, 3].map(i => Math.max(0, Math.min(3, Math.floor(num(Array.isArray(a) ? a[i] : 0, 0)))));
  return {
    ...base,
    cashVnd: Math.max(0, num(p.cashVnd, base.cashVnd)),
    xp: Math.max(0, num(p.xp, 0)),
    level: Math.max(1, Math.floor(num(p.level, 1))),
    totalCaught: Math.max(0, num(p.totalCaught, 0)),
    visitedMaps: Array.isArray(p.visitedMaps) && p.visitedMaps.length ? p.visitedMaps.filter(x => typeof x === 'string') : base.visitedMaps,
    questDay: p.version === 2 && typeof p.questDay === 'string' ? p.questDay : '',
    quests: p.version === 2 && Array.isArray(p.quests) ? p.quests : [],
    records: p.records && typeof p.records === 'object' ? p.records : {},
    basket: Array.isArray(p.basket) ? p.basket : [],
    upgrades: { rod: four(p.upgrades?.rod), reel: four(p.upgrades?.reel), line: four(p.upgrades?.line) },
    ownedLures: Array.isArray(p.ownedLures) ? p.ownedLures : [],
    slotLure: Array.isArray(p.slotLure) && p.slotLure.length === 4 ? p.slotLure : base.slotLure,
    lastMapId: typeof p.lastMapId === 'string' ? p.lastMapId : base.lastMapId,
    coach: Object.fromEntries(Object.entries(p.coach && typeof p.coach === 'object' ? p.coach : {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))),
    lossStreak: Math.max(0, num(p.lossStreak, 0)),
    settings: { ...base.settings, ...(p.settings ?? {}) }
  };
}

export class SaveStore {
  public readonly data: SaveData;
  private timer: number | undefined;

  constructor() {
    let raw: string | null = null;
    try { raw = window.desktopSave ? window.desktopSave.load() : localStorage.getItem(KEY); } catch {}
    if (!raw) { try { raw = localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY); } catch {} }
    this.data = parseSave(raw);
    window.addEventListener('pagehide', () => this.flush());
    window.addEventListener('beforeunload', () => this.flush());
  }
  /** Gộp nhiều thay đổi sát nhau thành một lần ghi. */
  public touch() {
    if (this.timer === undefined) this.timer = window.setTimeout(() => this.flush(), 400);
  }
  public flush() {
    if (this.timer !== undefined) { clearTimeout(this.timer); this.timer = undefined; }
    const json = JSON.stringify(this.data);
    try { if (window.desktopSave) window.desktopSave.write(json); else localStorage.setItem(KEY, json); }
    catch (e) { console.warn('[Save] Không ghi được file lưu:', e); }
  }
}
