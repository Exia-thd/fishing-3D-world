import type { SaveData } from '../save/saveStore';

export type CharacterPresetId =
  | 'angler_m' | 'angler_f' | 'angler_w'
  | 'yta' | 'bep' | 'kysu' | 'thodien' | 'cuuhoa' | 'lamvuon' | 'cuubinh' | 'trinhsat' | 'thuyentruong' | 'tiendao'
  | 'boiloi' | 'luatsu' | 'chuvua' | 'lachlao' | 'dovat' | 'nhaitieng' | 'onglao' | 'sanca' | 'dimua' | 'thongtho';

/** Kỹ năng phải bấm G mới dùng; còn lại là kỹ năng có sẵn, luôn có tác dụng. */
export type ActiveSkill = 'nuocrut' | 'anvung' | 'giadang' | 'cupdien' | 'khoi' | 'bayday' | 'dotham' | 'xoa' | 'nhai';

/** Hệ số của kỹ năng có sẵn. Không ghi nghĩa là không đổi gì. */
export interface Trait {
  noise?: number; load?: number; regen?: number; skiff?: number; swim?: number; breath?: number; warm?: boolean; vault?: boolean;
  /** Cúi yên một chỗ thì coi như khuất trong bụi. */
  still?: boolean;
  fine?: number; alwaysBeg?: boolean; sell?: number; exit?: number; bite?: number; big?: number; rain?: boolean; freeExits?: boolean;
}
export type Unlock =
  | { kind: 'free' }
  | { kind: 'buy'; level: number; price: number }
  | { kind: 'deed'; text: string; target: number; now: (s: SaveData) => number };

export interface Character {
  id: CharacterPresetId; name: string; job: string; skill: string;
  /** Một câu nói kỹ năng làm gì. */
  say: string;
  active?: { id: ActiveSkill; cd: number }; trait?: Trait; unlock: Unlock;
}

const st = (k: string) => (s: SaveData) => s.stats[k] ?? 0;
const buy = (level: number, price: number): Unlock => ({ kind: 'buy', level, price });
const deed = (text: string, target: number, now: (s: SaveData) => number): Unlock => ({ kind: 'deed', text, target, now });
const heaviest = (s: SaveData) => Object.values(s.records).reduce((a, r) => Math.max(a, r.bestKg), 0);

export const CHARACTERS: Character[] = [
  { id: 'angler_m', name: 'Chú Tư', job: 'Cần thủ lâu năm', skill: 'Nước rút', say: 'Hồi 40 sức và chạy nhanh hơn hẳn trong 6 giây', active: { id: 'nuocrut', cd: 40 }, unlock: { kind: 'free' } },
  { id: 'angler_f', name: 'Lam', job: 'Dân đi rừng', skill: 'Chân nhẹ', say: 'Bước chân nhỏ tiếng hơn 35%', trait: { noise: 0.65 }, unlock: { kind: 'free' } },
  { id: 'angler_w', name: 'Bảy Gỗ', job: 'Thợ mộc', skill: 'Vác khoẻ', say: 'Vác cá nặng gần như không chậm lại', trait: { load: 0.2 }, unlock: { kind: 'free' } },

  { id: 'yta', name: 'Hạnh', job: 'Y tá', skill: 'Lấy lại hơi', say: 'Sức hồi nhanh hơn 70%', trait: { regen: 1.7 }, unlock: buy(1, 900000) },
  { id: 'lamvuon', name: 'Bác Sáu', job: 'Làm vườn', skill: 'Hoà vào cây cỏ', say: 'Cúi yên một chỗ là như đang nấp trong bụi, trừ khi họ tới sát', trait: { still: true }, unlock: buy(2, 1500000) },
  { id: 'dimua', name: 'Phong', job: 'Dân đi mưa', skill: 'Quen mưa gió', say: 'Trời mưa thì khó bị thấy, khó bị nghe hơn nữa và chạy nhanh hơn 8%', trait: { rain: true }, unlock: buy(2, 1800000) },
  { id: 'onglao', name: 'Ông Tám', job: 'Lão ngư', skill: 'Mát tay', say: 'Cá cắn câu nhanh hơn 60%', trait: { bite: 1.6 }, unlock: buy(3, 2500000) },
  { id: 'lachlao', name: 'Khôi', job: 'Dân thạo đường tắt', skill: 'Lách nhanh', say: 'Thoát ở lối ra chỉ mất 0,8 giây thay vì 2,2 giây', trait: { exit: 0.36 }, unlock: buy(4, 3200000) },
  { id: 'thodien', name: 'Bảy Điện', job: 'Thợ điện', skill: 'Cúp điện', say: 'Đánh rơi drone, đèn pin trong 35 m tắt 12 giây', active: { id: 'cupdien', cd: 60 }, unlock: buy(4, 3800000) },
  { id: 'chuvua', name: 'Bà Thu', job: 'Chủ vựa cá', skill: 'Được giá', say: 'Bán cá được thêm 20%', trait: { sell: 0.2 }, unlock: buy(5, 4500000) },
  { id: 'luatsu', name: 'Quang', job: 'Luật sư', skill: 'Biết luật', say: 'Phạt chỉ còn 30%, xin tha được mỗi lần bị bắt', trait: { fine: 0.3, alwaysBeg: true }, unlock: buy(6, 5500000) },
  { id: 'cuuhoa', name: 'Hùng', job: 'Lính cứu hoả', skill: 'Bình khói', say: 'Xả đám khói rộng 6 m, chắn mắt người gác và drone 9 giây', active: { id: 'khoi', cd: 45 }, unlock: buy(7, 7000000) },
  { id: 'kysu', name: 'Ngân', job: 'Kỹ sư công trình', skill: 'Giả dạng', say: 'Cất cần, đội mũ bảo hộ đi như người có việc: 12 giây họ không để ý nếu không tới sát 4 m', active: { id: 'giadang', cd: 55 }, unlock: buy(8, 9000000) },

  { id: 'bep', name: 'Mai', job: 'Bếp trưởng', skill: 'Ăn vụng', say: 'Ăn con cá nhỏ nhất trong giỏ: đầy sức, nhẹ người chạy nhanh 10 giây', active: { id: 'anvung', cd: 35 }, unlock: deed('Câu được 10 con cá', 10, s => s.totalCaught) },
  { id: 'tiendao', name: 'Tài', job: 'Tiền đạo', skill: 'Vượt rào', say: 'Trèo rào, trèo tường nhanh gấp đôi và không tốn sức', trait: { vault: true }, unlock: deed('Cắt đuôi người gác 4 lần', 4, st('esc')) },
  { id: 'boiloi', name: 'Linh', job: 'Tuyển thủ bơi', skill: 'Rái cá', say: 'Bơi nhanh hơn 45%, lặn lâu gấp đôi, không sợ nước lạnh', trait: { swim: 1.45, breath: 2, warm: true }, unlock: deed('Câu được 8 loài khác nhau', 8, s => Object.keys(s.records).length) },
  { id: 'thongtho', name: 'Cô Đào', job: 'Bán hàng rong', skill: 'Thông thổ', say: 'Không lối thoát nào bị canh', trait: { freeExits: true }, unlock: deed('Đủ chỉ tiêu 3 đêm', 3, st('nights')) },
  { id: 'nhaitieng', name: 'Trang', job: 'Diễn viên lồng tiếng', skill: 'Nhại tiếng', say: 'Ném tiếng động ra xa 35 m phía trước, ai nghe được thì chạy tới coi', active: { id: 'nhai', cd: 25 }, unlock: deed('Thả 6 con cá về nước', 6, st('freed')) },
  { id: 'sanca', name: 'Nam', job: 'Dân săn hàng', skill: 'Khoái cá to', say: 'Cá tới mồi to hơn hẳn', trait: { big: 0.6 }, unlock: deed('Câu một con từ 20 kg', 20, s => Math.floor(heaviest(s))) },
  { id: 'trinhsat', name: 'Vy', job: 'Trinh sát', skill: 'Dò thám', say: 'Thấy vị trí mọi người gác và drone trong 80 m suốt 10 giây', active: { id: 'dotham', cd: 40 }, unlock: deed('Mang cá ra mà không ai thấy mặt, 4 chuyến', 4, st('clean')) },
  { id: 'dovat', name: 'Lực', job: 'Đô vật', skill: 'Xô ngã', say: 'Xô ngã mọi người gác trong 3,5 m', active: { id: 'xoa', cd: 45 }, unlock: deed('Giằng ra được 4 lần', 4, st('freeGrip')) },
  { id: 'thuyentruong', name: 'Ông Long', job: 'Thuyền trưởng', skill: 'Tay chèo', say: 'Chèo xuồng nhanh hơn 40%, không tốn sức', trait: { skiff: 1.4 }, unlock: deed('Đặt chân tới 6 bản đồ', 6, s => s.visitedMaps.length) },
  { id: 'cuubinh', name: 'Thành', job: 'Cựu binh', skill: 'Bẫy dây', say: 'Căng sợi dây ngang đường, người gác đầu tiên chạy qua sẽ vấp ngã', active: { id: 'bayday', cd: 30 }, unlock: deed('Cắt đuôi người gác 10 lần', 10, st('esc')) }
];
export const isCharacter = (id: string): id is CharacterPresetId => CHARACTERS.some(c => c.id === id);
export const characterOf = (id: string): Character => CHARACTERS.find(c => c.id === id) ?? CHARACTERS[0];
export const ownsCharacter = (s: SaveData, id: string) => { const c = CHARACTERS.find(q => q.id === id); return !!c && (c.unlock.kind === 'free' || s.unlocked.includes(c.id)); };
