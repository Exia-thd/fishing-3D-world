import type { SaveData } from '../save/saveStore';
import { characterOf } from '../character/characters';
import type { Trait } from '../character/characters';

/** Một mức khó. Càng khó thì đông người gác, tinh mắt, dai hơn, nhưng cá trộm được giá hơn. */
export interface Difficulty {
  id: number; name: string; note: string;
  /** Số người gác ở bản đồ rộng, bản đồ hẹp, và trên tàu. */
  wide: number; narrow: number; ship: number;
  /** Nhiều nhất bao nhiêu người cùng đuổi một lúc; số còn lại giữ chỗ. */
  pack: number;
  sight: number; speed: number; notice: number; search: number;
  /** Nhân vào thời gian chờ drone: nhỏ hơn 1 là ra sớm hơn. */
  drone: number; boat: boolean; price: number; quota: number;
}
export const DIFFICULTIES: Difficulty[] = [
  { id: 0, name: 'Dễ', note: 'Ít người gác, họ chậm nhận ra mình', wide: 5, narrow: 4, ship: 1, pack: 2, sight: 0.82, speed: 0.92, notice: 1.4, search: 0.8, drone: 1.6, boat: false, price: 0.8, quota: 0.7 },
  { id: 1, name: 'Vừa', note: 'Khu nào cũng có người đi tuần', wide: 8, narrow: 6, ship: 1, pack: 3, sight: 0.95, speed: 1, notice: 1.1, search: 1, drone: 1, boat: false, price: 1, quota: 1 },
  { id: 2, name: 'Khó', note: 'Đông hơn, tinh mắt hơn, ca nô tuần sẵn trên sông', wide: 11, narrow: 8, ship: 2, pack: 5, sight: 1.12, speed: 1.03, notice: 0.82, search: 1.25, drone: 0.65, boat: true, price: 1.35, quota: 1.25 },
  { id: 3, name: 'Ác mộng', note: 'Lộ mặt là cả đội dồn tới, chạy thẳng không kịp', wide: 14, narrow: 10, ship: 2, pack: 6, sight: 1.22, speed: 1.06, notice: 0.68, search: 1.5, drone: 0.4, boat: true, price: 1.8, quota: 1.5 }
];
export const difficultyOf = (s: SaveData) => DIFFICULTIES[s.settings.difficulty] ?? DIFFICULTIES[1];

export type PerkId = 'chay' | 'ben' | 'em' | 'ao' | 'phoi' | 'balo' | 'tay' | 'tai' | 'mieng';
export interface Perk { id: PerkId; name: string; max: number; /** Mô tả tác dụng khi đang ở bậc t (t từ 1). */ say: (t: number) => string }
const pct = (v: number) => `${String(Math.round(v * 1000) / 10).replace('.', ',')}%`;
export const PERKS: Perk[] = [
  { id: 'chay', name: 'Giày chạy', max: 5, say: t => `Chạy nhanh hơn ${pct(0.015 * t)}` },
  { id: 'ben', name: 'Sức bền', max: 5, say: t => `Chạy, bơi tốn sức ít hơn ${pct(0.07 * t)}` },
  { id: 'em', name: 'Đế êm', max: 5, say: t => `Bước chân nhỏ tiếng hơn ${pct(0.1 * t)}` },
  { id: 'ao', name: 'Áo tối màu', max: 5, say: t => `Người gác phải tới gần hơn ${pct(0.04 * t)} mới thấy` },
  { id: 'phoi', name: 'Buồng phổi', max: 5, say: t => `Lặn lâu hơn ${pct(0.2 * t)}, nấp thở nhẹ hơn khi bị lục` },
  { id: 'balo', name: 'Ba lô đeo vai', max: 5, say: t => `Cá nặng làm chậm ít hơn ${pct(0.16 * t)}` },
  { id: 'tay', name: 'Khoẻ tay', max: 5, say: t => `Giằng ra chỉ cần đập E ${mashOf(t)} lần${t >= 4 ? ', mỗi chuyến giằng được hai lần' : ''}` },
  { id: 'tai', name: 'Tai mắt', max: 3, say: t => ['Vào chuyến là biết lối thoát nào bị canh', 'Thêm: bản đồ giấy hiện người gác', 'Thêm: có mũi chỉ tới người gác ở gần'][t - 1] },
  { id: 'mieng', name: 'Mối quen', max: 5, say: t => `Bán cá được thêm ${pct(0.04 * t)}, bị bắt nộp phạt ít hơn ${pct(0.12 * t)}` }
];
const mashOf = (t: number) => 8 - Math.min(4, t);
const PRICE = [500000, 1100000, 2200000, 4000000, 7000000], LEVEL = [1, 2, 4, 6, 9];
export const perkPrice = (tier: number) => PRICE[Math.min(4, tier)];
export const perkLevel = (tier: number) => LEVEL[Math.min(4, tier)];

/** Tác dụng gộp của mọi món đã mua và kỹ năng có sẵn của nhân vật; mọi hệ số bằng 1 (hoặc 0) khi chưa mua gì. */
export interface PerkFx { run: number; drain: number; noise: number; sight: number; breath: number; hush: number; load: number; mash: number; frees: number; intel: number; sell: number; fine: number; /** Kỹ năng có sẵn của nhân vật đang chơi. */ trait: Trait }
export function perkFx(p: Partial<Record<string, number>>, who = ''): PerkFx {
  const t = (id: PerkId) => p[id] ?? 0, q: Trait = (who && characterOf(who).trait) || {};
  return {
    run: 1 + 0.015 * t('chay'), drain: 1 - 0.07 * t('ben'), noise: (1 - 0.1 * t('em')) * (q.noise ?? 1), sight: 1 - 0.04 * t('ao'), breath: (1 + 0.2 * t('phoi')) * (q.breath ?? 1), hush: 1 + 0.25 * t('phoi'),
    load: (1 - 0.16 * t('balo')) * (q.load ?? 1), mash: mashOf(t('tay')), frees: t('tay') >= 4 ? 2 : 1, intel: t('tai'), sell: 1 + 0.04 * t('mieng') + (q.sell ?? 0), fine: (1 - 0.12 * t('mieng')) * (q.fine ?? 1), trait: q
  };
}
export const NO_PERKS = perkFx({});
