import { PERKS } from '../progress/perks';
import type { RareMorph } from '../fish/fishMesh';

/** Cầu nối do electron/preload.cjs cung cấp; khi chạy trong trình duyệt thì dùng localStorage. */
declare global {
  interface Window {
    desktopSave?: { load(): string | null; write(json: string): boolean };
    desktopApp?: { isFullscreen(): boolean; setFullscreen(on: boolean): boolean; quit(): void };
  }
}

export interface QuestState {
  id: string; title: string; desc: string; kind: string;
  progress: number; target: number; rewardVnd: number; completed: boolean;
}
export interface SpeciesRecordEntry { count: number; bestKg: number; bestCm: number; mapName: string; firstAt: string }
export interface BasketFish { speciesId: string; weightKg: number; lengthCm: number; morph: RareMorph; valueVnd: number }

export interface NightState { n: number; active: boolean; delivered: number; quota: number; begged: boolean }
/** Màn phạt: chọn một trong hai, đi lao động công ích, hoặc chuyến trả nợ. */
export type Penalty = '' | 'choose' | 'labour' | 'heist';

export interface SaveData {
  version: 2;
  cashVnd: number;
  xp: number;
  level: number;
  /** Hồ cần tới cấp này thì mở sẵn (người mới: cấp 1; bản lưu cũ: cấp lúc nâng bản). Hồ khác mở dần trong `openedMaps`. */
  mapLevel: number;
  openedMaps: string[];
  totalCaught: number;
  visitedMaps: string[];
  questDay: string;
  quests: QuestState[];
  records: Record<string, SpeciesRecordEntry>;
  basket: BasketFish[];
  upgrades: { rod: number[]; reel: number[]; line: number[] };
  /** Bậc từng món nâng cấp nhân vật. */
  perks: Record<string, number>;
  /** Nhân vật đã mở khoá, và các con số đếm dùng để mở khoá. */
  unlocked: string[];
  stats: Record<string, number>;
  ownedLures: string[];
  slotLure: string[];
  lastMapId: string;
  /** Số lần đã chỉ từng thao tác, và số trận thua liền gần nhất. */
  coach: Record<string, number>;
  lossStreak: number;
  /** Giờ trong game, giữ lại để thoát giữa đêm thì lần sau chơi tiếp. */
  clock: number;
  night: NightState;
  debt: number;
  misses: number;
  /** Bộ cần đang bị chủ nợ giữ, -1 là không. */
  heldSlot: number;
  penalty: Penalty;
  /** Độ nóng 0..3 của từng bản đồ. */
  heat: Record<string, number>;
  /** Cá giấu ở hốc, khoá là "mã bản đồ:số hốc". */
  stash: Record<string, BasketFish[]>;
  /** Đang bị rượt ở bản đồ nào; tắt game giữa chừng thì vùng đó nóng thêm. */
  hunted: string;
  settings: { relaxed: boolean; difficulty: number; character: string; freeRoam: boolean; fov: number; holdToReel: boolean; cameraOnlyLockOn: boolean; reflections: boolean; autoRes: boolean; volume: number; musicVolume: number; hintsAlways: boolean; quickKeys: boolean; miniMap: boolean; juice: boolean; quality: 'very_low' | 'medium' | 'high' | 'ultra'; mouseSens: number; invertY: boolean };
}

const KEY = 'abyssal_horizon_save_v2';
const OLD_KEY = 'abyssal_horizon_poaching_save_v1';

export function freshSave(): SaveData {
  return {
    version: 2, cashVnd: 1500000, xp: 0, level: 1, mapLevel: 1, openedMaps: [], totalCaught: 0, visitedMaps: ['MAP_001'], questDay: '', quests: [],
    records: {}, basket: [], upgrades: { rod: [0, 0, 0, 0], reel: [0, 0, 0, 0], line: [0, 0, 0, 0] },
    perks: {}, unlocked: [], stats: {}, ownedLures: [], slotLure: ['', '', '', ''], lastMapId: 'MAP_001', coach: {}, lossStreak: 0,
    clock: 16.5, night: { n: 0, active: false, delivered: 0, quota: 800000, begged: false }, debt: 0, misses: 0, heldSlot: -1, penalty: '', heat: {}, stash: {}, hunted: '',
    settings: { relaxed: false, difficulty: 1, character: 'angler_m', freeRoam: false, fov: 66, holdToReel: true, cameraOnlyLockOn: true, reflections: true, autoRes: true, volume: 0.8, musicVolume: 0.5, hintsAlways: false, quickKeys: true, miniMap: true, juice: true, quality: 'high', mouseSens: 1.0, invertY: false }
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
  const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}), ng = obj(p.night);
  const four = (a: unknown) => [0, 1, 2, 3].map(i => Math.max(0, Math.min(3, Math.floor(num(Array.isArray(a) ? a[i] : 0, 0)))));
  return {
    ...base,
    cashVnd: Math.max(0, num(p.cashVnd, base.cashVnd)),
    xp: Math.max(0, num(p.xp, 0)),
    level: Math.max(1, Math.floor(num(p.level, 1))),
    mapLevel: Math.max(1, Math.floor(num(p.mapLevel, num(p.level, 1)))), // bản lưu cũ: hồ nào đã mở thì vẫn mở
    openedMaps: Array.isArray(p.openedMaps) ? p.openedMaps.filter(x => typeof x === 'string') : [],
    totalCaught: Math.max(0, num(p.totalCaught, 0)),
    visitedMaps: Array.isArray(p.visitedMaps) && p.visitedMaps.length ? p.visitedMaps.filter(x => typeof x === 'string') : base.visitedMaps,
    questDay: p.version === 2 && typeof p.questDay === 'string' ? p.questDay : '',
    quests: p.version === 2 && Array.isArray(p.quests) ? p.quests : [],
    records: p.records && typeof p.records === 'object' ? p.records : {},
    basket: Array.isArray(p.basket) ? p.basket : [],
    upgrades: { rod: four(p.upgrades?.rod), reel: four(p.upgrades?.reel), line: four(p.upgrades?.line) },
    perks: Object.fromEntries(PERKS.map(q => [q.id, Math.max(0, Math.min(q.max, Math.floor(num(obj(p.perks)[q.id], 0))))] as const).filter(([, v]) => v > 0)),
    unlocked: Array.isArray(p.unlocked) ? p.unlocked.filter(x => typeof x === 'string') : [],
    stats: Object.fromEntries(Object.entries(obj(p.stats)).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0)) as Record<string, number>,
    ownedLures: Array.isArray(p.ownedLures) ? p.ownedLures : [],
    slotLure: Array.isArray(p.slotLure) && p.slotLure.length === 4 ? p.slotLure : base.slotLure,
    lastMapId: typeof p.lastMapId === 'string' ? p.lastMapId : base.lastMapId,
    coach: Object.fromEntries(Object.entries(p.coach && typeof p.coach === 'object' ? p.coach : {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))),
    lossStreak: Math.max(0, num(p.lossStreak, 0)),
    clock: Math.max(0, Math.min(23.99, num(p.clock, base.clock))),
    night: { n: Math.max(0, num(ng.n, 0)), active: ng.active === true, delivered: Math.max(0, num(ng.delivered, 0)), quota: Math.max(0, num(ng.quota, base.night.quota)), begged: ng.begged === true },
    debt: Math.max(0, num(p.debt, 0)), misses: Math.max(0, Math.floor(num(p.misses, 0))),
    heldSlot: Math.max(-1, Math.min(3, Math.floor(num(p.heldSlot, -1)))),
    penalty: p.penalty === 'choose' || p.penalty === 'labour' || p.penalty === 'heist' ? p.penalty : '',
    heat: Object.fromEntries(Object.entries(obj(p.heat)).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Math.max(0, Math.min(3, v as number))])),
    stash: Object.fromEntries(Object.entries(obj(p.stash)).filter(([, v]) => Array.isArray(v))) as SaveData['stash'],
    hunted: typeof p.hunted === 'string' ? p.hunted : '',
    settings: {
      ...base.settings,
      ...(p.settings ?? {}),
      difficulty: Math.max(0, Math.min(3, Math.floor(num(p.settings?.difficulty, 1)))),
      quality: p.settings?.quality === 'very_low' || p.settings?.quality === 'medium' || p.settings?.quality === 'high' || p.settings?.quality === 'ultra' ? p.settings.quality : 'high',
      mouseSens: Math.max(0.4, Math.min(2.0, num(p.settings?.mouseSens, 1.0))),
      musicVolume: Math.max(0, Math.min(1, num(p.settings?.musicVolume, base.settings.musicVolume))),
      invertY: p.settings?.invertY === true
    }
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
