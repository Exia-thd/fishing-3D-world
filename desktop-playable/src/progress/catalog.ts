import type { MapManifestRecord } from '../data/dataLoader';
import { createDefaultSlots, FishingPhysicsEngine, HookType, LureColumn, LureSpec, TackleLoadout } from '../physics/fishingPhysics';
import type { SaveData } from '../save/saveStore';

const lure = (id: string, name: string, lureType: string, column: LureColumn, massGrams: number, area: number, cd: number, dive: number, sink: number, hookType: HookType, hookSize: string, colorHex: number): LureSpec =>
  ({ id, name, lureType, column, massGrams, frontalAreaCm2: area, dragCoeff: cd, targetDiveM: dive, sinkRateMps: sink, hookType, hookSize, colorHex });

export interface LureOffer { spec: LureSpec; priceVnd: number; slots: number[]; hint: string }

/** Mồi mua thêm. Bốn mồi mặc định theo bộ cần luôn miễn phí. */
export const LURE_SHOP: LureOffer[] = [
  { spec: lure('live_worm', 'Mồi sống: trùn & cá con 22g', 'LiveBait', 'BottomFinesse', 22, 4.2, 0.6, 6, 1.1, 'CircleHook', '2/0', 0xb5653a), priceVnd: 180000, slots: [0, 1, 2], hint: 'Dễ dính nhất, hợp cá da trơn và cá săn đêm' },
  { spec: lure('jerk_minnow', 'Jerkbait bạc 16g', 'Jerkbait', 'Subsurface', 16, 4.6, 0.8, 1.6, -0.05, 'TrebleHook', '#3', 0xcfd8dc), priceVnd: 320000, slots: [0, 1], hint: 'Giật nhịp bằng chuột phải' },
  { spec: lure('walk_dog', 'Bút chì mặt nước 20g', 'WalkingBait', 'Topwater', 20, 4.8, 0.8, 0, -0.5, 'TrebleHook', '#2', 0xf2c14e), priceVnd: 350000, slots: [0, 3], hint: 'Cá săn mồi tầng mặt' },
  { spec: lure('texas', 'Trùn nhựa Texas 18g', 'TexasCarolinaRig', 'BottomFinesse', 18, 3.4, 0.6, 5, 0.9, 'WormEWG', '4/0', 0x5b3a78), priceVnd: 260000, slots: [0, 1], hint: 'Luồn gốc cây, ít vướng' },
  { spec: lure('dropshot', 'Drop-shot 10g', 'DropShot', 'BottomFinesse', 10, 2.8, 0.55, 7, 0.8, 'JHook', '#1', 0xff9eb5), priceVnd: 240000, slots: [1], hint: 'Cá nhát, nước trong' },
  { spec: lure('jighead', 'Jig-head cá nhựa 14g', 'JigHead', 'BottomFinesse', 14, 3.0, 0.55, 5, 1.0, 'JHook', '3/0', 0x9ccc65), priceVnd: 260000, slots: [0, 1], hint: 'Đa dụng, cá chẽm và cá hồng' },
  { spec: lure('spoon', 'Thìa bạc nhỏ 8g', 'MicroSpoon', 'Subsurface', 8, 2.4, 0.6, 1.4, 0.4, 'JHook', '#6', 0xe0e0e0), priceVnd: 160000, slots: [1], hint: 'Cá hồi suối' },
  { spec: lure('dryfly', 'Ruồi khô kèm phao 9g', 'DryFly', 'FlyNatural', 9, 3.8, 0.9, 0, -0.4, 'JHook', '#12', 0xd7b26d), priceVnd: 200000, slots: [1], hint: 'Cá hồi ăn mặt' },
  { spec: lure('nymph', 'Nhộng nymph 9g', 'Nymph', 'Subsurface', 9, 2.2, 0.6, 1.5, 0.5, 'JHook', '#10', 0x6d4c41), priceVnd: 200000, slots: [1], hint: 'Cá hồi, cá thymallus tầng giữa' },
  { spec: lure('streamer', 'Streamer lông 12g', 'Streamer', 'Subsurface', 12, 3.2, 0.7, 1.2, 0.3, 'JHook', '#2', 0x4db6ac), priceVnd: 280000, slots: [1], hint: 'Cá lớn nước lạnh' },
  { spec: lure('surf', 'Chì bãi + mồi mực 130g', 'SurfSinker', 'BottomFinesse', 130, 4.8, 0.45, 12, 2.4, 'CircleHook', '5/0', 0x9e9e9e), priceVnd: 420000, slots: [2, 3], hint: 'Ném xa ở bãi sóng, cảng' },
  { spec: lure('metaljig', 'Jig sắt dạ quang 90g', 'VerticalMetalJig', 'BottomFinesse', 90, 3.4, 0.5, 20, 2.6, 'JHook', '6/0', 0x7fdbff), priceVnd: 650000, slots: [2, 3], hint: 'Rạn sâu và ngoài khơi' },
  { spec: lure('buzz', 'Buzzbait 21g', 'Buzzbait', 'Topwater', 21, 6.2, 1.0, 0, -0.2, 'WormEWG', '5/0', 0xfff176), priceVnd: 300000, slots: [0], hint: 'Khuấy mặt nước, trời nhá nhem' }
];

export type UpgradeKind = 'rod' | 'reel' | 'line';
export const UPGRADE_LABEL: Record<UpgradeKind, string> = { rod: 'Thân cần', reel: 'Máy câu', line: 'Dây câu' };
export const MAX_TIER = 3;
export const BASE_PRICE = [900000, 700000, 1600000, 2600000];
export const upgradePrice = (slot: number, kind: UpgradeKind, tier: number) =>
  Math.round((BASE_PRICE[slot] * (kind === 'line' ? 0.5 : 1) * [1, 2.6, 6.5][Math.min(2, tier)]) / 10000) * 10000;

/** Dựng 4 bộ cần từ file lưu. Luôn tính lại từ bản gốc để nâng cấp không cộng dồn sai. */
export function buildLoadouts(save: SaveData, bare = false): TackleLoadout[] {
  return createDefaultSlots().map((s, i) => {
    const zero = [0, 0, 0, 0], { rod, reel, line } = bare ? { rod: zero, reel: zero, line: zero } : save.upgrades; // chuyến trả nợ chỉ được dùng đồ cơ bản
    s.rod.maxLoadKg *= 1 + 0.12 * rod[i];
    s.rod.baseEI *= 1 + 0.08 * rod[i];
    s.reel.maxBaseDragKg *= 1 + 0.15 * reel[i];
    s.reel.lineCapacityM = Math.round(s.reel.lineCapacityM * (1 + 0.2 * reel[i]));
    s.line.breakingKg *= 1 + 0.18 * line[i];
    const chosen = LURE_SHOP.find(l => l.spec.id === save.slotLure[i] && l.slots.includes(i) && save.ownedLures.includes(l.spec.id));
    if (chosen) s.lure = { ...chosen.spec };
    return s;
  });
}

export function applyLoadouts(physics: FishingPhysicsEngine, save: SaveData) {
  physics.lockedSlot = save.heldSlot;
  const dials = physics.slots.map(s => [s.reel.dragNormalized, s.reel.brakeDial]);
  physics.slots = buildLoadouts(save, save.penalty === 'heist');
  physics.slots.forEach((s, i) => { if (dials[i]) [s.reel.dragNormalized, s.reel.brakeDial] = dials[i]; });
  if (physics.phase === 'Idle') physics.equipSlot(physics.activeSlotIdx === save.heldSlot ? (save.heldSlot === 0 ? 1 : 0) : physics.activeSlotIdx, true);
}

const BIOME_LEVEL: Record<string, number> = {
  SEAsiaMekong: 1, UrbanHarbor: 1, EuropeanCarpRiver: 2, NorthAmericaTemperate: 2, TropicalCoralReef: 3, MangroveEstuary: 3,
  AlpineMountainStream: 4, SurfAndRock: 5, NordicFjord: 6, AmazonCongo: 7, ArcticIceTundra: 8, OffshorePelagic: 9
};
/** Bản đồ rượt đuổi dựng riêng: mở sẵn từ đầu. */
export const OPEN_MAPS = ['MAP_101', 'MAP_102', 'MAP_103'];
export function requiredLevel(map: MapManifestRecord, all: MapManifestRecord[]): number {
  if (OPEN_MAPS.includes(map.mapId)) return 1;
  const idx = all.filter(m => m.biomeId === map.biomeId).findIndex(m => m.mapId === map.mapId);
  return (BIOME_LEVEL[map.biomeId] ?? 1) + Math.floor(Math.max(0, idx) / 2);
}
