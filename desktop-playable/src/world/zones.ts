import * as THREE from 'three';
import { NavGrid } from '../stealth/navGrid';
import type { P2 } from '../stealth/navGrid';
import { Kit, leu, MatSet, nhaGo, nhaSan, pier, xuongBaLa } from './kit';
import type { Placement, Rng } from './plants';
import type { Extent } from './terrain';
import type { BiomeLook } from './worldBuilder';

export type HideKind = 'reed' | 'duct' | 'boat' | 'tarp' | 'floor';
/** Chỗ nấp. `roof`: có mái che nên drone soi nhiệt không thấy, bấm E để chui vào. Bụi lau thì chỉ cần cúi. */
export interface HideSpot { x: number; z: number; y: number; r: number; kind: HideKind; roof: boolean; ax: number; az: number }
export type ExitKind = 'moto' | 'path' | 'duct' | 'boat';
/** `bike`: chỗ dựng xe thật (điểm đứng của lối thoát có thể bị dời đi vài mét) và hướng đầu xe. */
export interface ExitSpot { x: number; z: number; y: number; kind: ExitKind; name: string; bike?: { x: number; y: number; z: number; ry: number } }
export interface StashSpot { x: number; z: number; y: number }
/** `rich` 0..1: khu càng sâu cá càng to, bảo vệ càng dày. */
export interface Zone { name: string; x: number; z: number; rich: number }
export interface Layout {
  zones: Zone[]; hides: HideSpot[]; exits: ExitSpot[]; stashes: StashSpot[]; routes: P2[][]; boats: { x: number; z: number; ry: number }[]; small: boolean;
  tower: { x: number; z: number; y: number } | null;
  /** Kéo mọi thứ về chỗ đi tới được, bỏ thứ bị kẹt. */
  settle(nav: NavGrid, spawn: P2): void;
}
export const EMPTY_LAYOUT: Layout = { zones: [], hides: [], exits: [], stashes: [], routes: [], boats: [], small: true, tower: null, settle() {} };

export const HIDE_VI: Record<HideKind, string> = { reed: 'bụi rậm', duct: 'ống cống', boat: 'dưới thuyền úp', tarp: 'dưới tấm bạt', floor: 'gầm sàn' };
const EXIT_VI: Record<ExitKind, string> = { moto: 'Xe máy giấu', path: 'Đường mòn ra lộ', duct: 'Cống thoát nước', boat: 'Thuyền người quen' };

interface ZoneHost {
  biome: string; seed: number; side: 1 | -1; look: BiomeLook; rng: Rng; extent: Extent; spawn: THREE.Vector3; isles: [number, number, number, number][]; mats: MatSet; bare: boolean; port?: string;
  surface(x: number, z: number): number; ground(x: number, z: number): number; blocked(x: number, z: number, y: number): boolean;
  finish(k: Kit, x: number, y: number, z: number, ry: number, float?: number): THREE.Group;
  solid(x: number, z: number, r: number, y0: number, y1: number, soft?: boolean): void;
  plat(x: number, z: number, w: number, d: number, topY: number, ry: number): void;
  wall(x: number, z: number, w: number, d: number, ry: number, y0: number, y1: number): void;
  /** Nền đường, trong nhà: đi được nhưng không đặt gì lên. */
  paved(x: number, z: number): boolean;
  keep(x: number, z: number, r: number): void; tufts(items: Placement[]): void; snag(x: number, y: number, z: number): void;
}

const NAMES: Record<string, string[]> = {
  SEAsiaMekong: ['Bến cũ', 'Xóm nhà sàn', 'Rừng lau', 'Bãi ghe', 'Trạm thuỷ lợi'], AmazonCongo: ['Bến gỗ', 'Làng ven sông', 'Rừng ngập', 'Bãi xuồng', 'Trạm kiểm lâm'],
  MangroveEstuary: ['Bến đáy', 'Xóm chài', 'Rừng đước', 'Bãi ghe', 'Trạm bảo tồn'], NorthAmericaTemperate: ['Bến gỗ', 'Khu nhà nghỉ', 'Đồng cỏ lác', 'Bãi thuyền', 'Trạm kiểm lâm'],
  EuropeanCarpRiver: ['Bến câu', 'Xóm bờ sông', 'Đồng lau', 'Bãi thuyền', 'Trạm cống'], AlpineMountainStream: ['Đầu suối', 'Lán gỗ', 'Bãi đá', 'Khúc quanh', 'Trạm kiểm lâm'],
  NordicFjord: ['Cầu cảng', 'Xóm chài', 'Sườn cỏ', 'Bãi thuyền', 'Trại cá'], TropicalCoralReef: ['Cầu cảng', 'Xóm biển', 'Bãi dừa', 'Bãi thuyền', 'Trạm bảo tồn'],
  SurfAndRock: ['Mũi đá', 'Xóm biển', 'Sườn cỏ', 'Bãi thuyền', 'Trạm gác biển'], ArcticIceTundra: ['Mép băng', 'Trại lều', 'Đồng tuyết', 'Bãi hàng', 'Trạm nghiên cứu'],
  UrbanHarbor: ['Mép bến', 'Bãi container', 'Kho hàng', 'Bến phụ', 'Khu cấm'], OffshorePelagic: ['Boong tàu']
};

// ───── Vật dựng riêng cho chuyện trốn chạy ─────
const ongCong = (k: Kit, r = 0.95, L = 4.4) => {
  for (const s of [-1, 1]) { k.add(new THREE.TorusGeometry(r, 0.12, 8, 20).translate(0, r, s * L / 2), 'concrete', 0xb8b4a8); k.add(new THREE.CircleGeometry(r * 0.97, 20).rotateY(s > 0 ? 0 : Math.PI).translate(0, r, s * (L / 2 - 0.05)), 'plain', 0x070808); }
  const g = new THREE.CylinderGeometry(r + 0.06, r + 0.06, L - 0.12, 20, 1, true).rotateX(Math.PI / 2).translate(0, r, 0); k.add(g, 'concrete', 0xa8a498);
};
const batPhu = (k: Kit) => { k.at(0, 0, 0, 0, () => k.gable('net', 2.3, 2.9, 0.55, 0.75, 0.12, 0x4f6250, 0.04)); k.box('net', 2.35, 0.8, 0.05, [0, 0.38, -1.45], 0x4a5c4c); for (const s of [-1, 1]) k.box('net', 0.05, 0.8, 2.95, [s * 1.17, 0.38, 0], 0x465848); k.box('plain', 1.9, 0.72, 0.03, [0, 0.36, 1.4], 0x0b0d0c); k.box('planks', 0.7, 0.55, 0.6, [1.5, 0.27, 0.8], 0x9a8262, [0, 0.4, 0]); };
const xeMay = (k: Kit) => {
  for (const z of [-0.62, 0.62]) { k.add(new THREE.TorusGeometry(0.28, 0.055, 8, 18).rotateY(Math.PI / 2).translate(0, 0.32, z), 'plain', 0x17181a); k.cyl('metal', 0.05, 0.05, 0.12, [0, 0.32, z], 0x9aa0a4, [0, 0, Math.PI / 2]); }
  k.box('plain', 0.2, 0.26, 0.5, [0, 0.52, 0], 0x2c2f33); k.box('plain', 0.24, 0.1, 0.72, [0, 0.8, -0.32], 0x1a1b1d); k.box('plain', 0.22, 0.2, 0.42, [0, 0.76, 0.2], 0x9a2f26);
  k.bar('metal', [0, 0.32, 0.62], [0, 1.02, 0.4], 0.03, 0xb8bcc0); k.bar('metal', [-0.32, 1.06, 0.34], [0.32, 1.06, 0.34], 0.02, 0x4a4d50); k.sphere('glow', 0.08, [0, 0.9, 0.52], 0xffe0a0); k.bar('metal', [0.14, 0.34, -0.1], [0.16, 0.36, -0.8], 0.04, 0xb8bcc0);
};
const bienDuong = (k: Kit) => { k.cyl('bark', 0.06, 0.05, 2.1, [0, 1.05, 0], 0x8a7458); k.box('planks', 1.1, 0.26, 0.05, [0.2, 1.75, 0], 0xc8b084, [0, 0, 0.05]); k.cyl('bark', 0.07, 0.06, 1.1, [-1.3, 0.55, 0.2], 0x8a7458); k.bar('metal', [-1.3, 1, 0.2], [0, 1, 0], 0.012, 0x8a8a84); k.sphere('glow', 0.06, [0.2, 1.98, 0.02], 0xffd08a); };
const mieng = (k: Kit) => { k.box('concrete', 3.4, 2.3, 0.5, [0, 1.15, -0.3], 0xa8a49a); k.add(new THREE.CircleGeometry(0.85, 22).translate(0, 0.95, -0.03), 'plain', 0x050606); k.add(new THREE.TorusGeometry(0.87, 0.09, 8, 22).translate(0, 0.95, -0.03), 'concrete', 0xc4c0b4); for (const s of [-1, 1]) k.box('concrete', 0.35, 1.5, 1.7, [s * 1.6, 0.7, 0.6], 0x9c988e); k.bar('metal', [0.5, 0.2, 0.05], [1.15, 1.6, 0.35], 0.025, 0x5a5e60); };
const hoGiau = (k: Kit) => { k.sphere('bark', 0.62, [0, -0.02, 0], 0x5a4632, 0.28); for (let i = 0; i < 5; i++) k.bar('bark', [Math.cos(i * 1.3) * 0.7, 0.05, Math.sin(i * 1.3) * 0.7], [-Math.cos(i * 1.3) * 0.5, 0.2, -Math.sin(i * 1.3) * 0.5], 0.025, 0x7a6448, 5); k.box('plain', 0.1, 0.02, 0.1, [0.3, 0.2, 0.2], 0xb8b0a0); };
const thapCanh = (k: Kit) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar('metal', [x * 1.3, -0.4, z * 1.3], [x * 0.8, 7, z * 0.8], 0.07, 0x7a8084);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { k.bar('metal', [-1.2 + i * 0.12, 0.4 + i * 2.2, s * 1.2], [1.1 - i * 0.12, 2.5 + i * 2.2, s * 1.05], 0.03, 0x7a8084); k.bar('metal', [s * 1.2, 0.4 + i * 2.2, -1.2], [s * 1.05, 2.5 + i * 2.2, 1.1], 0.03, 0x7a8084); }
  k.box('planks', 2.2, 0.12, 2.2, [0, 7, 0], 0x9a8464); k.box('plain', 1.8, 0.9, 0.06, [0, 7.5, 0.95], 0x5a6a5c); k.box('plain', 1.8, 0.9, 0.06, [0, 7.5, -0.95], 0x5a6a5c); k.box('iron', 2.5, 0.08, 2.5, [0, 9, 0], 0x6a4a3c); for (const x of [-1, 1]) for (const z of [-1, 1]) k.bar('metal', [x, 7, z], [x, 9, z], 0.04, 0x7a8084);
  k.box('plain', 0.24, 0.2, 0.46, [0, 6.6, 1.15], 0xe4e6e4); k.sphere('glow', 0.05, [0.08, 6.72, 1.36], 0xff3a2a);
};
const chotGac = (k: Kit) => { k.box('plain', 2, 2.3, 2, [0, 1.15, 0], 0xd8dcd4); k.box('plain', 2.02, 0.34, 2.02, [0, 0.5, 0], 0x3f7a52); k.box('glass', 1.5, 0.8, 2.04, [0, 1.6, 0], 0x24323a); k.box('iron', 2.6, 0.1, 2.6, [0, 2.36, 0], 0x5a6266); k.box('glow', 0.5, 0.1, 0.1, [0, 2.24, 1.22], 0xf4f8ff); };

/** Ca nô tuần tra và drone: dựng bằng code nên không phải nợ giấy phép model nào. */
export const caNo = (k: Kit) => {
  k.hull('plain', [[-2.9, 1.0, 0.72, 0.75, -0.12], [-1, 1.12, 0.74, 0.8, -0.3], [1.2, 0.95, 0.86, 0.45, -0.26], [2.7, 0.4, 1.05, 0.12, 0.1], [3.4, 0.05, 1.2, 0.02, 0.6]], 0xe8ece8, 0x3f5a68, 0.1);
  k.box('plain', 2.05, 0.09, 4.2, [0, 0.3, -0.6], 0x5a666a); k.box('plain', 1.5, 0.62, 0.7, [0, 0.68, 0.35], 0xe8ece8); k.box('glass', 1.5, 0.5, 0.05, [0, 1.2, 0.62], 0x2a3a42, [-0.35, 0, 0]);
  k.box('plain', 0.5, 0.75, 0.42, [0, 0.72, -3.05], 0x1c1f22); k.cyl('metal', 0.05, 0.05, 0.8, [0, 0, -3.1], 0x4a4e52);
  for (const s of [-1, 1]) { k.box('plain', 0.03, 0.16, 2.6, [s * 1.12, 0.52, -0.6], 0x2f7a4c); k.bar('metal', [s * 0.8, 0.8, -1.7], [s * 0.8, 1.9, -1.7], 0.03, 0xb8bcc0); }
  k.bar('metal', [-0.8, 1.9, -1.7], [0.8, 1.9, -1.7], 0.03, 0xb8bcc0); k.sphere('glow', 0.12, [-0.45, 1.98, -1.7], 0x4a8aff, 0.8); k.sphere('glow', 0.12, [0.45, 1.98, -1.7], 0xff4a3a, 0.8); k.sphere('glow', 0.13, [0, 1.12, 1.0], 0xfff4d8);
};
export const drone = (k: Kit) => {
  k.sphere('plain', 0.26, [0, 0, 0], 0x2a2e33, 0.5); k.box('plain', 0.3, 0.1, 0.55, [0, 0.02, 0], 0x3a4046); k.sphere('glass', 0.11, [0, -0.16, 0.16], 0x101416); k.box('glow', 0.1, 0.04, 0.03, [0, 0.03, 0.29], 0xff3a2a); k.box('glow', 0.1, 0.04, 0.03, [0, 0.03, -0.29], 0x4affa0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.bar('plain', [x * 0.1, 0.02, z * 0.1], [x * 0.5, 0.08, z * 0.5], 0.025, 0x2a2e33); k.cyl('plain', 0.04, 0.04, 0.1, [x * 0.5, 0.1, z * 0.5], 0x15181b); k.cyl('glass', 0.3, 0.3, 0.006, [x * 0.5, 0.17, z * 0.5], 0x8a9498, [0, 0, 0], 16); k.bar('plain', [x * 0.2, -0.05, z * 0.14], [x * 0.26, -0.3, z * 0.16], 0.012, 0x2a2e33); }
};
export const baoCa = (k: Kit) => { k.sphere('net', 0.32, [0, 0.24, 0], 0xb8a888, 0.85); k.cyl('net', 0.09, 0.14, 0.18, [0, 0.55, 0], 0xa89878); k.bar('plain', [-0.1, 0.5, 0], [0.1, 0.5, 0.02], 0.03, 0x3f6a8a); };
export const racBo = (i: number) => (k: Kit) => { if (i % 3 === 0) { k.add(new THREE.TorusKnotGeometry(0.42, 0.05, 40, 5, 2, 5).scale(1, 0.4, 1).translate(0, 0.16, 0), 'net', 0x4f8a7a); k.sphere('plain', 0.08, [0.3, 0.2, 0.1], 0xe07a28); } else if (i % 3 === 1) { k.cyl('plain', 0.06, 0.06, 0.26, [0, 0.07, 0], 0x6fb0c8, [0, 0.4, Math.PI / 2]); k.cyl('plain', 0.06, 0.05, 0.24, [0.2, 0.07, 0.2], 0x9ac8a0, [Math.PI / 2, 0, 0.3]); } else { k.box('plain', 0.4, 0.26, 0.3, [0, 0.13, 0], 0xe4e2d8, [0, 0.5, 0.12]); k.sphere('net', 0.2, [0.3, 0.14, 0], 0x3a6ab0, 0.7); } };

export function buildZones(h: ZoneHost): Layout {
  if (h.biome === 'OffshorePelagic') return shipLayout(h);
  const { rng, extent: E, spawn: S } = h, C = 4, plants = !['ArcticIceTundra', 'UrbanHarbor'].includes(h.biome);
  const nav = new NavGrid(E, C, (x, z) => {
    if (x < E.minX + 6 || x > E.maxX - 6 || z < E.minZ + 6 || z > E.maxZ - 6 || (h.biome === 'UrbanHarbor' && z < (h.port === 'canal' ? -17 : -63))) return false;
    const y = h.surface(x, z);
    return y > -0.3 && !h.blocked(x, z, y) && Math.abs(h.surface(x + 1, z) - y) < 0.9 && Math.abs(h.surface(x, z + 1) - y) < 0.9;
  });
  const reach = nav.flood([nav.nearest(S.x, S.z)]), wet: number[] = [];
  for (let k = 0; k < reach.length; k++) { const p = nav.at(k); if (h.surface(p.x, p.z) < -0.35) wet.push(k); }
  const sea = nav.flood(wet, () => true), land: number[] = [];
  for (let k = 0; k < reach.length; k++) if (reach[k] >= 0) land.push(k);
  const used: [number, number, number][] = [];
  const spare = (x: number, z: number, r: number) => {
    if (h.paved(x, z) || Math.hypot(x - S.x, z - S.z) < 8 + r || used.some(u => Math.hypot(u[0] - x, u[1] - z) < u[2] + r)) return false;
    const y = h.ground(x, z);
    for (let a = 0; a < 8; a++) { const q = a * 0.785, px = x + Math.cos(q) * r, pz = z + Math.sin(q) * r, g = h.ground(px, pz); if (h.paved(px, pz) || Math.abs(g - y) > 0.3 + r * 0.42 || h.blocked(px, pz, g) || h.surface(px, pz) > g + 0.3) return false; }
    return !h.blocked(x, z, y);
  };
  const take = (x: number, z: number, r: number) => { used.push([x, z, r]); h.keep(x, z, r); };
  /** Chọn ngẫu nhiên trong các ô đạt điều kiện, ưu tiên xa những điểm đã có. */
  const choose = (ok: (p: P2, k: number) => boolean, away: P2[], tries = 160, r = 1.6): P2 | null => {
    let best: P2 | null = null, bs = -1, hit = 0;
    for (let i = 0; i < tries * 8 && hit < tries && land.length; i++) {
      const k = land[Math.floor(rng() * land.length)], p = nav.at(k);
      if (!ok(p, k)) continue;
      hit++;
      const s = away.length ? Math.min(...away.map(a => Math.hypot(a.x - p.x, a.z - p.z))) : rng();
      if (s > bs && (r < 0 || spare(p.x, p.z, r))) { bs = s; best = p; }
    }
    return best;
  };
  const toWater = (x: number, z: number): number | null => { let b: number | null = null, bd = 40; for (let a = 0; a < 24; a++) { const q = a * 0.2618; for (let d = 1; d < bd; d++) if (h.ground(x + Math.sin(q) * d, z + Math.cos(q) * d) < -0.4) { bd = d; b = q; break; } } return b; };
  const dist = (p: P2, q: P2) => Math.hypot(p.x - q.x, p.z - q.z), names = NAMES[h.biome] ?? NAMES.SEAsiaMekong;

  // ── Năm khu trải dọc bờ, khu xa nhất là khu canh gắt và cá to
  const zones: Zone[] = [{ name: names[0], x: S.x, z: S.z, rich: 0 }];
  for (let i = 1; i < 5; i++) { const p = choose((p, k) => sea[k] >= 1 && sea[k] <= 3 && Math.hypot(p.x - S.x, p.z - S.z) > 30, zones, 260, -1); if (p) zones.push({ name: names[i], x: p.x, z: p.z, rich: 0 }); }
  zones.sort((a, b) => dist(a, S) - dist(b, S));
  zones.forEach((z, i) => { z.name = names[Math.min(i, names.length - 1)]; z.rich = zones.length > 1 ? i / (zones.length - 1) : 0; });

  const hides: HideSpot[] = [], exits: ExitSpot[] = [], stashes: StashSpot[] = [], boats: Layout['boats'] = [], reeds: Placement[] = [];
  const hide = (kind: HideKind, x: number, z: number, r: number, roof: boolean) => hides.push({ x, z, y: h.surface(x, z), r, kind, roof, ax: x, az: z });
  const thicket = (x: number, z: number, r: number) => {
    const n = Math.round(r * r * 3.4), y0 = h.ground(x, z);
    for (let i = 0; i < n; i++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; reeds.push({ x: px, y: h.ground(px, pz) - 0.06, z: pz, s: 0.85 + rng() * 0.4, r: rng() * 6.283 }); }
    h.solid(x, z, r * 0.86, y0 - 0.5, y0 + 1.75, true);
    hide('reed', x, z, r, false); take(x, z, r * 0.8);
  };
  const cover = (x: number, z: number, i: number) => {
    const y = h.ground(x, z), w = toWater(x, z), ry = (w ?? rng() * 6.28) + (rng() - 0.5) * 0.5, k = new Kit();
    if (i % 3 === 0) { ongCong(k); h.finish(k, x, y - 0.12, z, ry); for (const s of [-1.4, 0, 1.4]) h.solid(x + Math.sin(ry) * s, z + Math.cos(ry) * s, 0.95, y - 0.5, y + 1.9); hide('duct', x, z, 2.9, true); take(x, z, 2.6); }
    else if (i % 3 === 1 && h.biome !== 'UrbanHarbor') { k.at(0, 0.6, 0, 0, () => xuongBaLa(k, [0x7a5a3c, 0x5f6f52, 0x8a3f30][i % 3]), 1.15, 0, Math.PI); h.finish(k, x, y, z, ry); h.solid(x, z, 0.8, y - 0.5, y + 1.0, true); hide('boat', x, z, 2.6, true); take(x, z, 2.4); }
    else { batPhu(k); h.finish(k, x, y, z, ry); h.solid(x, z, 1.05, y - 0.5, y + 1.25, true); hide('tarp', x, z, 2.7, true); take(x, z, 2.3); }
  };

  // ── Lối thoát trước, vì mọi thứ khác phải chừa chỗ
  const exit = (kind: ExitKind, p: P2 | null) => {
    if (!p) return;
    const k = new Kit(), w = toWater(p.x, p.z) ?? 0, y = h.surface(p.x, p.z);
    if (kind === 'moto') { k.at(0, 0, 0, 0.5, () => xeMay(k)); h.finish(k, p.x, y, p.z, w + Math.PI); if (plants) for (let i = 0; i < 26; i++) { const a = rng() * 6.28, d = 1.1 + rng() * 0.9, px = p.x + Math.cos(a) * d, pz = p.z + Math.sin(a) * d; reeds.push({ x: px, y: h.ground(px, pz) - 0.1, z: pz, s: 0.55 + rng() * 0.2, r: a }); } }
    else if (kind === 'path') { bienDuong(k); h.finish(k, p.x, y, p.z, w); }
    else if (kind === 'duct') { mieng(k); h.finish(k, p.x, y - 0.1, p.z, w); h.wall(p.x - Math.sin(w) * 0.3, p.z - Math.cos(w) * 0.3, 3.4, 0.6, w, y - 1, y + 2.2); }
    else { let d = 2; while (d < 14 && h.ground(p.x + Math.sin(w) * d, p.z + Math.cos(w) * d) > -0.45) d++; xuongBaLa(k, 0x4a5a4a); k.cyl('plain', 0.2, 0.12, 0.62, [0, 0.62, -1.3], 0x3f4a56); k.sphere('plain', 0.12, [0, 1.06, -1.3], 0xc89a78); k.cyl('thatch', 0.28, 0.02, 0.16, [0, 1.2, -1.3], 0xd8c090); k.sphere('glow', 0.07, [0.1, 0.75, 1.9], 0xffc060); h.finish(k, p.x + Math.sin(w) * (d + 1.2), 0.04, p.z + Math.cos(w) * (d + 1.2), w + 1.3, 0.6); }
    exits.push({ x: p.x, z: p.z, y, kind, name: EXIT_VI[kind], ...(kind === 'moto' ? { bike: { x: p.x, y, z: p.z, ry: w + Math.PI + 0.5 } } : {}) }); take(p.x, p.z, 2.6);
  };
  const R = Math.min(1, (E.maxX - E.minX) / 500), ring = (a: number, b: number) => (p: P2) => { const d = dist(p, S); return d > a * R + 12 && d < b * R + 40; };
  const inner = (kind: ExitKind, a: number, b: number, s0: number, s1: number) => { const near = ring(a, b); exit(kind, choose((p, k) => near(p) && sea[k] >= s0 && sea[k] <= s1, exits, 160, 2) ?? choose((p, k) => dist(p, S) > 28 && sea[k] >= 1, exits, 200, 1.4)); };
  inner('moto', 45, 110, 6, 18); inner('path', 120, 280, 6, 26); inner('duct', 90, 260, 2, 9); inner('boat', 60, 240, 1, 2);

  // ── Mỗi khu một dáng riêng
  const warm = ['SEAsiaMekong', 'AmazonCongo', 'MangroveEstuary'].includes(h.biome), house = (p: P2, ry: number, i: number) => {
    const y = Math.max(h.ground(p.x, p.z), 0.1), k = new Kit();
    if (warm) { nhaSan(k, { w: 4.4, d: 4.2, h: 1.45, roof: i % 2 ? 'iron' : 'thatch', roofCol: i % 2 ? 0x9a6a54 : 0xc0a878, wall: [0xb39674, 0x9db0a0, 0xa88a68][i % 3], drop: 1.6 }); h.finish(k, p.x, y, p.z, ry); hide('floor', p.x, p.z, 3.2, true); h.wall(p.x, p.z, 4.4, 4.2, ry, y + 1.3, y + 4.8); }
    else { const col = h.biome === 'NordicFjord' ? [0xa8332a, 0xb8842e, 0xe8e2d4] : h.biome === 'ArcticIceTundra' ? [0x9a4a34, 0x3f6a7a, 0xb08a3a] : [0x8a6244, 0x7a5236, 0x9a8264]; nhaGo(k, 4.6, 5.2, col[i % 3], 0x4a5258, 0.8); h.finish(k, p.x, y + 0.2, p.z, ry); h.wall(p.x, p.z, 4.6, 5.2, ry, y - 0.5, y + 4.4); }
    take(p.x, p.z, 4.2);
  };
  const near = (z: Zone, a: number, b: number, s0: number, s1: number, r: number) => choose((p, k) => { const d = dist(p, z); return d >= a && d <= b && sea[k] >= s0 && sea[k] <= s1; }, used.map(u => ({ x: u[0], z: u[1] })), 60, r);
  let tower: Layout['tower'] = null, n = 0;
  zones.forEach((z, i) => {
    const w = toWater(z.x, z.z);
    if (i > 0 && w !== null && h.biome !== 'UrbanHarbor' && h.biome !== 'ArcticIceTundra' && h.biome !== 'AlpineMountainStream') { // cầu câu của khu
      let d = 0; while (d < 20 && h.ground(z.x + Math.sin(w) * d, z.z + Math.cos(w) * d) > 0.15) d++;
      const x = z.x + Math.sin(w) * (d - 1.5), q = z.z + Math.cos(w) * (d - 1.5), len = 10, k = new Kit();
      if (h.ground(x + Math.sin(w) * 8, q + Math.cos(w) * 8) < -0.5) { pier(k, 1.8, len, 0.62, 3.2, i % 2 === 0); h.finish(k, x, 0, q, w); h.plat(x + Math.sin(w) * len / 2, q + Math.cos(w) * len / 2, 1.8, len, 0.65, w); take(x + Math.sin(w) * 3, q + Math.cos(w) * 3, 4); h.snag(x + Math.sin(w) * (len + 3) + Math.cos(w) * 3, -1.3, q + Math.cos(w) * (len + 3) - Math.sin(w) * 3); if (i % 2) boats.push({ x: x + Math.sin(w) * 7 + Math.cos(w) * 2.2, z: q + Math.cos(w) * 7 - Math.sin(w) * 2.2, ry: w }); }
    }
    if (i === 1 && !h.bare && h.biome !== 'UrbanHarbor') for (let j = 0; j < 4; j++) { const p = near(z, 8, 42, 1, 8, 3.6); if (p) house(p, toWater(p.x, p.z) ?? 0, j); }
    if (i === 2 && plants) for (let j = 0; j < 7; j++) { const p = near(z, 4, 46, 1, 9, 2.6); if (p) thicket(p.x, p.z, 2.7 + rng() * 1.5); }
    if (i === 3) for (let j = 0; j < 4; j++) { const p = near(z, 5, 36, 1, 7, 2.2); if (p) cover(p.x, p.z, j + 1); }
    if (i === zones.length - 1) { // khu cấm: tháp camera, chốt gác
      const p = near(z, 6, 30, 2, 9, 2.4); if (p) { const y = h.ground(p.x, p.z), k = new Kit(); thapCanh(k); h.finish(k, p.x, y, p.z, toWater(p.x, p.z) ?? 0); for (const a of [-1, 1]) for (const b of [-1, 1]) h.solid(p.x + a * 1.1, p.z + b * 1.1, 0.14, y - 1, y + 7); tower = { x: p.x, z: p.z, y: y + 6.6 }; take(p.x, p.z, 2.6); }
      const g = near(z, 8, 34, 2, 9, 2.2); if (g) { const y = h.ground(g.x, g.z), k = new Kit(); chotGac(k); h.finish(k, g.x, y, g.z, toWater(g.x, g.z) ?? 0); h.wall(g.x, g.z, 2, 2, 0, y - 0.5, y + 2.4); take(g.x, g.z, 2.4); }
      if (h.biome === 'NordicFjord' || h.biome === 'ArcticIceTundra') { const t = near(z, 6, 30, 2, 9, 2); if (t) { const k = new Kit(); leu(k, 0x3f6a5a); h.finish(k, t.x, h.ground(t.x, t.z), t.z, 1); take(t.x, t.z, 2); } }
    }
  });
  // ── Rải chỗ nấp cho kín: đứng câu ở đâu cũng có một chỗ gần đó
  const want = Math.max(10, Math.min(46, Math.round(land.length / 170)));
  for (let i = 0; i < want * 2 && hides.length < want + 8; i++) {
    const shore = i % 3 !== 2, p = choose((_, k) => (shore ? sea[k] >= 1 && sea[k] <= 5 : sea[k] > 5), hides.length ? hides : [S], 26, plants && i % 2 === 0 ? 2.4 : 2.1);
    if (!p) continue;
    if (plants && n % 2 === 0) thicket(p.x, p.z, 2.4 + rng() * 1.2); else cover(p.x, p.z, n >> 1);
    n++;
  }
  // chỗ câu đầu tiên luôn có một bụi rậm hoặc tấm bạt trong vòng 25 m
  if (!hides.some(q => dist(q, S) < 26)) { const p = choose((q, k) => dist(q, S) > 9 && dist(q, S) < 26 && sea[k] >= 1, hides, 200, 1.7); if (p) { if (plants) thicket(p.x, p.z, 2.3); else cover(p.x, p.z, 2); } }
  for (let i = 0; i < 3; i++) { const p = choose((q, k) => dist(q, S) > 22 && sea[k] >= 2 && sea[k] <= 12, [...stashes, ...exits, S], 90, 1.2); if (p) { const y = h.ground(p.x, p.z), k = new Kit(); hoGiau(k); h.finish(k, p.x, y, p.z, rng() * 6); stashes.push({ x: p.x, z: p.z, y }); take(p.x, p.z, 1.4); } }
  if (reeds.length) h.tufts(reeds);

  // ── Thuyền của mình ở bến đầu
  if (h.biome !== 'AlpineMountainStream') {
    let bx = S.x - 5.5 * h.side, bz = S.z + 2; while (bz < S.z + 34 && h.surface(bx, bz) > -0.55) bz += 0.5;
    if (h.surface(bx, bz + 1) < -0.5) boats.unshift({ x: bx, z: bz + 1.4, ry: 0.4 });
  }
  const out: Layout = { zones, hides, exits, stashes, routes: [], boats, small: false, tower, settle(fin, sp) {
    const ok = fin.flood([fin.nearest(sp.x, sp.z)]), good: number[] = [], snap = (x: number, z: number, m: number) => { let b: P2 | null = null, bd = m; const c = fin.cell, r = Math.ceil(m / c); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const k = fin.idx(x + i * c, z + j * c); if (k < 0 || ok[k] < 0) continue; const p = fin.at(k), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b as P2 | null; };
    for (let k = 0; k < ok.length; k++) if (ok[k] >= 0) good.push(k);
    out.hides = hides.filter(q => { const p = snap(q.x, q.z, q.r + 3); if (p) { q.ax = p.x; q.az = p.z; } return !!p; });
    out.exits = exits.filter(q => { const p = snap(q.x, q.z, 6); if (p) { q.x = p.x; q.z = p.z; } return !!p; });
    out.stashes = stashes.filter(q => !!snap(q.x, q.z, 4));
    // Tuyến tuần: vòng khép quanh mỗi khu, nửa sát nước nửa phía trong; khu cấm có thêm một vòng
    const rr = makeLocalRng(h.seed), loop = (z: Zone, a: number, b: number) => {
      const pts: P2[] = []; for (let i = 0; i < 6; i++) { const an = (i / 6) * 6.283; let best: P2 | null = null, bs = 1e9; for (let t = 0; t < 26; t++) { const p = fin.at(good[Math.floor(rr() * good.length)]), d = Math.hypot(p.x - z.x, p.z - z.z), q = Math.atan2(p.z - z.z, p.x - z.x), s = Math.abs(Math.atan2(Math.sin(q - an), Math.cos(q - an))) * 30 + Math.max(0, a - d, d - b) * 1.5; if (s < bs) { bs = s; best = p; } } if (best && !pts.some(q => Math.hypot(q.x - best!.x, q.z - best!.z) < 8)) pts.push(best); }
      if (pts.length > 1) out.routes.push(pts);
    };
    out.routes = [];
    for (const z of zones) loop(z, 24, 62);
    // Tuyến nối hai khu cạnh nhau, để quãng giữa cũng có người qua lại
    const mid = (a: Zone, b: Zone, u: number) => snap(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u, 24);
    const along = zones.slice().sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < along.length; i++) { const pts: P2[] = []; for (const u of [0.15, 0.5, 0.85]) { const p = mid(along[i], along[i + 1], u); if (p && !pts.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 8)) pts.push(p); } if (pts.length > 1) out.routes.push(pts); }
    loop(zones[zones.length - 1], 8, 34);
  } };
  return out;
}
const makeLocalRng = (s: number) => () => { s = (Math.imul(s | 0, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; };

/** Ngoài khơi chỉ có một con tàu: một người gác, hai chỗ nấp và xuồng cao su ở mạn làm lối thoát. */
function shipLayout(h: ZoneHost): Layout {
  const k = new Kit(); k.at(-1.6, 0, 0, 0, () => batPhu(k), 0.62); k.at(-2.2, 0, 7.1, 0, () => batPhu(k), 0.6); h.finish(k, 0, 1.48, -3.4 - 7.1 + 0.4, 0);
  const b = new Kit(); xuongBaLa(b, 0xc8682a); h.finish(b, 4.6, 0.05, -6, 0.1, 0.8);
  const y = 1.48, hides: HideSpot[] = [{ x: -1.6, z: -10.1, y, r: 1.5, kind: 'tarp', roof: true, ax: -0.4, az: -10.8 }, { x: -2.2, z: -3, y, r: 1.4, kind: 'tarp', roof: true, ax: -0.8, az: -2.6 }];
  return { zones: [{ name: 'Boong tàu', x: 0, z: 0, rich: 1 }], hides, exits: [{ x: 2.5, z: -6, y, kind: 'boat', name: 'Xuồng ở mạn tàu' }], stashes: [], routes: [[{ x: 0.4, z: -10.9 }, { x: 2.6, z: -10.7 }, { x: 2.6, z: -4 }, { x: 0.4, z: -1.2 }, { x: -0.6, z: -4 }, { x: 0.4, z: -1.2 }, { x: 2.6, z: -4 }, { x: 2.6, z: -10.7 }]], boats: [], small: true, tower: null, settle() {} };
}
