import * as THREE from 'three';
import { Kit } from './kit';
import type { MatSet } from './kit';
import type { Rng } from './plants';
import type { Extent } from './terrain';

/** Vật bày cho chuyện rượt đuổi: hàng rào nhảy qua được mà bảo vệ phải vòng, vách và cây rơm cắt tầm nhìn, nhà thông hai đầu để lách. */
export interface ChaseHost {
  biome: string; rng: Rng; extent: Extent; mats: MatSet; navCell: number;
  ground(x: number, z: number): number;
  free(x: number, z: number, pad: number): boolean;
  finish(k: Kit, x: number, y: number, z: number, ry: number): THREE.Group;
  solid(x: number, z: number, r: number, y0: number, y1: number, soft?: boolean): void;
  wall(x: number, z: number, w: number, d: number, ry: number, y0: number, y1: number): void;
  plat(x: number, z: number, w: number, d: number, topY: number, ry: number): void;
  keep(x: number, z: number, r: number): void;
  /** Ô lưới đường đi bị vật mảnh cắt ngang; lưới 2,5 m tự nó không thấy tấm phên dày 10 cm. */
  shut(x: number, z: number): void;
  /** Lối đi chắc chắn mở (trục nhà thông hai đầu). */
  pass(x: number, z: number): void;
  roof(x: number, z: number, hw: number, hd: number): void;
  lamp(x: number, y: number, z: number, power?: number): void;
}
export type ChaseTheme = 'village' | 'forest' | 'rain';
interface Style { fence: 'bamboo' | 'rail' | 'stone' | 'snow'; pile: 'hay' | 'logs' | 'crates' | 'rack'; wall: number; roof: number; roofMat: 'thatch' | 'iron'; shed: number }
const STYLE: Record<string, Style> = {
  SEAsiaMekong: { fence: 'bamboo', pile: 'hay', wall: 0xb8866a, roof: 0xb89c6c, roofMat: 'thatch', shed: 0xa88a62 }, AmazonCongo: { fence: 'bamboo', pile: 'logs', wall: 0xa87a58, roof: 0xa8925e, roofMat: 'thatch', shed: 0x94764e },
  MangroveEstuary: { fence: 'bamboo', pile: 'crates', wall: 0xa89a84, roof: 0x7a8a84, roofMat: 'iron', shed: 0x9a8260 }, TropicalCoralReef: { fence: 'stone', pile: 'crates', wall: 0xd8ccb0, roof: 0xb09a68, roofMat: 'thatch', shed: 0xb09a74 },
  NorthAmericaTemperate: { fence: 'rail', pile: 'logs', wall: 0x9a8e80, roof: 0x5a5f62, roofMat: 'iron', shed: 0x9a4436 }, EuropeanCarpRiver: { fence: 'stone', pile: 'hay', wall: 0xb0a488, roof: 0x8a5a48, roofMat: 'iron', shed: 0x8a745a },
  AlpineMountainStream: { fence: 'rail', pile: 'logs', wall: 0x9a968c, roof: 0x6a5a4c, roofMat: 'iron', shed: 0x7a5c40 }, NordicFjord: { fence: 'stone', pile: 'rack', wall: 0x90948f, roof: 0x4a5258, roofMat: 'iron', shed: 0x9c382c },
  SurfAndRock: { fence: 'stone', pile: 'crates', wall: 0xa8a090, roof: 0x707a7c, roofMat: 'iron', shed: 0x9aa09a }, ArcticIceTundra: { fence: 'snow', pile: 'crates', wall: 0xdce6ee, roof: 0x5a7486, roofMat: 'iron', shed: 0xb05a34 }
};

/** Bộ xếp hình: gom mọi vật trong ô 80 m vào một khối, để cả xóm chỉ tốn vài chục lệnh vẽ. */
class Yard {
  private kits = new Map<string, Kit>();
  constructor(public h: ChaseHost) {}
  public at(x: number, z: number, y: number, ry: number, fn: (k: Kit) => void) {
    const key = `${Math.floor(x / 80)},${Math.floor(z / 80)}`; let k = this.kits.get(key); if (!k) this.kits.set(key, (k = new Kit()));
    const q = k; q.at(x, y, z, ry, () => fn(q));
  }
  public flush() { for (const k of this.kits.values()) this.h.finish(k, 0, 0, 0, 0); this.kits.clear(); }
  /** Dãy trụ mềm: chỉ để cắt tầm mắt, còn chặn người đã có lưới va chạm lo. */
  private screen(x: number, z: number, ry: number, len: number, top: number, shut = true) {
    const c = Math.cos(ry), s = Math.sin(ry), n = Math.max(1, Math.ceil(len / 0.62));
    for (let i = 0; i <= n; i++) { const t = -len / 2 + (len * i) / n, px = x + t * c, pz = z - t * s, y = this.h.ground(px, pz); this.h.solid(px, pz, 0.36, y - 0.5, y + top, true); }
    if (shut) for (let t = -len / 2; t <= len / 2; t += 0.3) this.h.shut(x + t * c, z - t * s);
  }
  private clear(x: number, z: number, ry: number, len: number, pad: number, tilt = 0.6): boolean {
    const c = Math.cos(ry), s = Math.sin(ry); let y0 = NaN;
    for (let t = -len / 2; t <= len / 2 + 0.01; t += Math.min(1.5, len / 2)) { const px = x + t * c, pz = z - t * s, y = this.h.ground(px, pz); if (y < 0.4 || !this.h.free(px, pz, pad) || (y0 === y0 && Math.abs(y - y0) > tilt)) return false; y0 = y; }
    return true;
  }
  /** Hàng rào thấp chừng 1,1 m: bấm Space là qua. `ry` là hướng của chiều dài. */
  public fence(x: number, z: number, ry: number, len: number, st: Style, check = true) {
    const { h } = this, n = Math.max(1, Math.round(len / 2.5)), L = len / n, c = Math.cos(ry), s = Math.sin(ry);
    if (check && !this.clear(x, z, ry, len, 0.3)) return false;
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (i + 0.5) * L, px = x + t * c, pz = z - t * s, a = h.ground(px - c * L / 2, pz + s * L / 2), b = h.ground(px + c * L / 2, pz - s * L / 2), y = (a + b) / 2, tilt = Math.atan2(b - a, L);
      this.at(px, pz, y, ry, k => k.at(0, 0, 0, 0, () => {
        if (st.fence === 'bamboo') { for (let j = 0; j < 7; j++) k.cyl('bark', 0.045, 0.04, 1.35, [-L / 2 + (j + 0.5) * L / 7, 0.46 + (j * 7 % 3) * 0.03, 0], j % 3 ? 0xb0985e : 0x98864e, [0, 0, 0], 5); for (const q of [0.42, 0.9]) k.cyl('bark', 0.04, 0.04, L + 0.1, [0, q, 0.05], 0xc0a868, [0, 0, Math.PI / 2], 5); }
        else if (st.fence === 'rail') { for (const q of [-L / 2, 0]) k.box('planks', 0.13, 1.5, 0.13, [q, 0.42, 0], 0x8a7458); for (const q of [0.35, 0.7, 1.04]) k.box('planks', L, 0.13, 0.05, [0, q, 0.07], 0x9a8464); }
        else if (st.fence === 'stone') { k.box('plain', L + 0.05, 1.3, 0.42, [0, 0.4, 0], 0x9a968a, [0, 0, 0], 0.1); k.box('plain', L + 0.08, 0.12, 0.52, [0, 1.06, 0], 0xb4b0a4); }
        else { k.box('plain', L + 0.06, 1.35, 0.7, [0, 0.42, 0], 0xe6eef4, [0, 0, 0], 0.04); k.sphere('plain', 0.42, [0, 1.02, 0], 0xeef4f8, 0.35); }
      }, 1, 0, tilt));
    }
    this.screen(x, z, ry, len, 1.12); if (check) for (let t = -len / 2; t <= len / 2; t += 2) h.keep(x + t * c, z - t * s, 1); return true;
  }
  /** Vách cao quá mắt: trèo được nhưng chậm, đứng sau là khuất. */
  public tall(x: number, z: number, ry: number, len: number, st: Style, check = true) {
    if (check && !this.clear(x, z, ry, len, 0.6, 0.35)) return false;
    const y = this.h.ground(x, z);
    this.at(x, z, y, ry, k => { if (st.fence === 'snow') k.box('plain', len, 2.4, 0.8, [0, 0.66, 0], 0xe2ebf2, [0, 0, 0], 0.03); else { k.box('plain', len, 2.4, 0.22, [0, 0.62, 0], st.wall, [0, 0, 0], 0.06); k.box('plain', len + 0.08, 0.1, 0.34, [0, 1.84, 0], 0xc4beb0); for (const q of [-1, 1]) k.box('plain', 0.34, 2.5, 0.34, [q * (len / 2 - 0.1), 0.68, 0], st.wall); } });
    this.screen(x, z, ry, len, 1.95); if (check) for (let t = -len / 2; t <= len / 2; t += 2) this.h.keep(x + t * Math.cos(ry), z - t * Math.sin(ry), 1.2); return true;
  }
  /** Đống to che kín người: cây rơm, chồng gỗ, kiện hàng, giàn phơi. */
  public pile(x: number, z: number, ry: number, st: Style, check = true) {
    if (check && !this.clear(x, z, ry, 4, 1, 0.5)) return false;
    const y = this.h.ground(x, z), s1 = 0.9 + this.h.rng() * 0.25;
    this.at(x, z, y, ry, k => {
      if (st.pile === 'hay') { k.cyl('thatch', 1.35 * s1, 1.6 * s1, 1.5, [0, 0.65, 0], 0xd8bc74, [0, 0, 0], 14); k.cyl('thatch', 1.62 * s1, 0.12, 1.7, [0, 2.2, 0], 0xcaa960, [0, 0, 0], 14); k.cyl('bark', 0.05, 0.04, 0.7, [0, 3.2, 0], 0x8a7458, [0, 0, 0], 5); }
      else if (st.pile === 'logs') { for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r; i++) { k.cyl('bark', 0.25, 0.23, 3.8, [0, 0.22 + r * 0.43, (i - (4 - r) / 2) * 0.5], 0x7a6248, [0, 0, Math.PI / 2], 8); for (const e of [-1, 1]) k.cyl('plain', 0.2, 0.2, 0.02, [e * 1.91, 0.22 + r * 0.43, (i - (4 - r) / 2) * 0.5], 0xc8a878, [0, 0, Math.PI / 2], 8); } }
      else if (st.pile === 'crates') { for (const [a, b, c, w, t] of [[-0.75, 0.6, 0, 1.3, 0.06], [0.72, 0.6, 0.1, 1.3, -0.1], [-0.1, 1.72, 0.05, 1.1, 0.24]]) { k.box('planks', w, w * 0.92, w, [a, b, c], 0xffe2b4, [0, t, 0], 0.1); for (const e of [-1, 1]) k.box('planks', w + 0.05, 0.1, w + 0.05, [a, b + e * w * 0.42, c], 0xe0c090, [0, t, 0]); } }
      else { for (const e of [-1.7, 1.7]) { k.bar('bark', [e, -0.2, -0.7], [e, 2.4, 0], 0.07, 0x8a7a66); k.bar('bark', [e, -0.2, 0.7], [e, 2.4, 0], 0.07, 0x8a7a66); } for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const q = 0.6 + i * 0.5; k.bar('bark', [-1.9, q, e * (2.4 - q) * 0.27], [1.9, q, e * (2.4 - q) * 0.27], 0.035, 0x9a8a74); for (let j = 0; j < 8; j++) k.box('plain', 0.2, 0.44, 0.06, [-1.6 + j * 0.45, q - 0.24, e * (2.4 - q) * 0.29], 0xc8c0aa); } }
    });
    this.screen(x, z, ry, st.pile === 'hay' ? 1.8 : 3.4, 1.9); if (check) this.h.keep(x, z, 2.4); return true;
  }
  /** Thân cây đổ: nhảy qua thì nhanh, đi vòng thì mất cả chục mét. */
  public log(x: number, z: number, ry: number, len: number) {
    if (!this.clear(x, z, ry, len, 0.4, 0.5)) return false;
    const c = Math.cos(ry), s = Math.sin(ry), a = this.h.ground(x - c * len / 2, z + s * len / 2), b = this.h.ground(x + c * len / 2, z - s * len / 2), r = 0.46 + this.h.rng() * 0.12;
    this.at(x, z, (a + b) / 2, ry, k => k.at(0, 0, 0, 0, () => { k.cyl('bark', r, r * 0.78, len, [0, r * 0.82, 0], 0x6a563e, [0, 0, Math.PI / 2], 11); for (const [t, l, w] of [[0.3, 1.3, 0.9], [-0.15, 0.9, -1], [0.42, 1.1, 0.5]]) k.bar('bark', [t * len, r, 0], [t * len + 0.4, r + 0.35 * l, w * l], 0.09, 0x5e4c36); for (let i = 0; i < 6; i++) k.sphere('net', 0.3, [-len / 2 + (i + 0.5) * len / 6, r * 1.55, (i % 2 - 0.5) * 0.3], 0x5a7a3a, 0.35); for (let i = 0; i < 6; i++) k.bar('bark', [-len / 2, r, 0], [-len / 2 - 0.35, r + Math.cos(i) * 1.05, Math.sin(i) * 1.05], 0.08, 0x54432f); }, 1, 0, Math.atan2(b - a, len)));
    this.screen(x, z, ry, len, r * 1.8); for (let t = -len / 2; t <= len / 2; t += 1.5) this.h.keep(x + t * c, z - t * s, 1.1); return true;
  }
  /** Chỉnh về giữa ô lưới đường đi, để trục nhà thông trùng với hàng ô mở. */
  public snap(x: number, z: number): [number, number] { const e = this.h.extent, c = this.h.navCell; return [e.minX + (Math.floor((x - e.minX) / c) + 0.5) * c, e.minZ + (Math.floor((z - e.minZ) / c) + 0.5) * c]; }
  /** Nhà thông hai đầu 6 × 7,5 m: chạy xuyên qua để cắt đuôi, drone không soi được trong mái. `turn`: trục cửa nằm ngang. */
  public through(x0: number, z0: number, turn: boolean, st: Style, check = true, brick = false) {
    const { h } = this, [x, z] = this.snap(x0, z0), W = 6, D = 7.5, ry = turn ? Math.PI / 2 : 0, dx = turn ? 1 : 0, dz = turn ? 0 : 1;
    let lo = 1e9, hi = -1e9; for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) { const px = x + (turn ? j * 2.4 : i * 3), pz = z + (turn ? i * 3 : j * 2.4), y = h.ground(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); if (check && !h.free(px, pz, 0.8)) return false; }
    if (lo < 0.4 || hi - lo > 0.75) return false;
    const y = h.ground(x, z), H = 2.7, mat = brick ? 'plain' : 'planks', col = brick ? st.wall : st.shed;
    this.at(x, z, y, ry, k => {
      for (const s of [-1, 1]) {
        k.box(mat, 0.14, H + 0.7, D, [s * W / 2, H / 2 - 0.35, 0], col); k.box('glow', 0.03, 0.6, 0.9, [s * (W / 2 + 0.08), 1.6, 1.6], 0xffcf8a);
        for (const e of [-1, 1]) { k.box(mat, W / 2 - 1.2, H + 0.7, 0.14, [s * (W / 4 + 0.6), H / 2 - 0.35, e * D / 2], col); k.box('planks', 0.12, H, 0.2, [s * 1.2, H / 2, e * D / 2], 0x6a543c); }
        const g = new THREE.BufferGeometry(), r = W * 0.34, q = s * D / 2; g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [-W / 2, H, q, W / 2, H, q, 0, H + r, q] : [W / 2, H, q, -W / 2, H, q, 0, H + r, q], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, W / 2, 0, W / 4, r / 2], 2)); g.computeVertexNormals(); k.add(g, mat, col);
      }
      for (const e of [-1, 1]) k.box(mat, 2.4, 0.4, 0.14, [0, H - 0.2, e * D / 2], col);
      k.gable(st.roofMat, W, D, W * 0.34, H, 0.5, st.roof, st.roofMat === 'thatch' ? 0.18 : 0.06);
      k.bar('plain', [0, H + 1.6, 0], [0, 2.5, 0], 0.012, 0x222222); k.sphere('glow', 0.09, [0, 2.42, 0], 0xffd08a);
      k.box('planks', 0.8, 0.08, 1.7, [-2.45, 0.8, -0.8], 0xa88c68); for (const e of [-1.5, -0.1]) k.box('planks', 0.7, 0.8, 0.08, [-2.45, 0.4, e], 0x8a7050); k.box('planks', 0.6, 1.9, 1.5, [2.6, 0.95, 1.9], 0x8a7050); k.cyl('plain', 0.3, 0.34, 0.75, [2.45, 0.38, -2.6], 0x7d4a30); k.box('thatch', 1, 0.7, 1, [-2.3, 0.35, 2.6], 0xc8ac68);
    });
    if (brick) { this.at(x, z, y, ry, k => k.box('plain', W, 0.1, D + 0.6, [0, -0.005, 0], 0xa89884)); h.plat(x, z, turn ? D : W, turn ? W : D, y + 0.045, 0); }
    const c = Math.cos(ry), s = Math.sin(ry), P = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    for (const e of [-1, 1]) { const [px, pz] = P(e * W / 2, 0); this.screen(px, pz, ry + Math.PI / 2, D - 0.4, 3, false); for (const q of [-1, 1]) { const [ax, az] = P(e * (W / 4 + 0.6), q * D / 2); this.screen(ax, az, ry, W / 2 - 1.5, 3, false); } }
    for (let i = -W / 2; i <= W / 2; i += 0.5) for (let j = -D / 2; j <= D / 2; j += 0.5) h.shut(...P(i, j));
    for (let t = -D / 2 - 2.6; t <= D / 2 + 2.6; t += 0.4) h.pass(x + dx * t, z + dz * t);
    h.roof(x, z, turn ? D / 2 : W / 2, turn ? W / 2 : D / 2); for (const t of [-2.4, 0, 2.4]) h.keep(x + dx * t, z + dz * t, 4.2);
    return true;
  }
}

/** Rải cụm vật rượt đuổi khắp dải đất sau bờ, mỗi cụm là một vòng chạy có lối vào, lối ra. */
export function buildYards(h: ChaseHost, theme?: ChaseTheme) {
  const st = STYLE[h.biome]; if (!st) return;
  const { rng, extent: E } = h, Y = new Yard(h), sx = theme === 'forest' ? 24 : 34, sz = theme === 'forest' ? 24 : 31, alpine = h.biome === 'AlpineMountainStream';
  const zMax = -20, bright = theme === 'rain' ? { ...st, roofMat: 'iron' as const, roof: 0x6f8a86 } : st;
  for (let z = zMax; z > E.minZ + 12; z -= sz) for (let x = E.minX + 16; x < E.maxX - 12; x += sx) {
    if (theme === 'village' && Math.abs(x) < 140 && z < -40) continue; // xóm đã có tường rào riêng
    const px = x + (rng() - 0.5) * sx * 0.5, pz = z + (rng() - 0.5) * sz * 0.5, ry = Math.floor(rng() * 4) * Math.PI / 4, q = rng();
    if (theme === 'forest') { // rừng: thân đổ là chính, thỉnh thoảng một lán bỏ hoang
      if (q < 0.1 && Y.through(px, pz, rng() < 0.5, st)) continue;
      Y.log(px, pz, ry + rng() * 0.5, 8 + rng() * 6); if (q > 0.45) Y.log(px + 7, pz - 8, ry + 1.2, 6 + rng() * 4); if (q > 0.85) Y.pile(px - 7, pz + 4, ry, { ...st, pile: 'logs' });
      continue;
    }
    if (q < (theme === 'rain' ? 0.4 : 0.28)) { if (Y.through(px, pz, rng() < 0.5, bright)) { Y.fence(px + 9, pz, Math.PI / 2, 10, st); Y.fence(px - 4, pz - 9, 0, 10, st); if (rng() < 0.6) Y.pile(px - 8, pz + 3, ry, st); continue; } }
    if (q < 0.6) { // sân rào ba mặt, chừa hai góc để chạy ra
      Y.fence(px, pz - 6, 0, 10, st); Y.fence(px - 7, pz + 1, Math.PI / 2, 10, st); Y.fence(px + 7, pz + 1, Math.PI / 2, 10, st); Y.pile(px + 1, pz + 1, ry, st);
    } else if (q < 0.85) { Y.tall(px - 3, pz - 3, 0, 5, st); Y.tall(px + 4, pz + 2, Math.PI / 2, 5, st); Y.fence(px - 2, pz + 5, 0, 10, st); Y.pile(px - 7, pz + 1, ry, st); }
    else { if (alpine || st.pile === 'logs') Y.log(px, pz, ry, 9); else Y.fence(px, pz, ry, 12.5, st); Y.pile(px + 5, pz - 5, ry, st); Y.pile(px - 5, pz + 5, ry + 0.7, st); }
  }
  Y.flush();
}

const TILE = [0x9a4c38, 0xa85a3e, 0x8a4234, 0x7a8a8c], PAINT = [0xe4d8b4, 0xd8c08a, 0xb8ccc0, 0xdcb8a0, 0xc4d0d8, 0xe8e2d4];
/** Nhà cấp bốn mái ngói, hiên cột, cửa sổ sáng đèn ban đêm. Cửa quay về +z. */
const nhaNgoi = (k: Kit, w: number, d: number, col: number, roof: number) => {
  k.box('plain', w + 0.4, 0.75, d + 2, [0, -0.2, 0.7], 0xa8a090); k.box('plain', w, 2.9, d, [0, 1.6, 0], col);
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry(), r = w * 0.3, z = (s * d) / 2; g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [-w / 2, 3.05, z, w / 2, 3.05, z, 0, 3.05 + r, z] : [w / 2, 3.05, z, -w / 2, 3.05, z, 0, 3.05 + r, z], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 2, 0, w / 4, r / 2], 2)); g.computeVertexNormals(); k.add(g, 'plain', col);
    k.box('glow', 1, 1, 0.04, [s * w * 0.3, 1.75, d / 2 + 0.03], 0xffd9a0); for (const e of [-1, 1]) { k.box('planks', 0.42, 1.15, 0.06, [s * w * 0.3 + e * 0.74, 1.75, d / 2 + 0.05], 0x4f7a72); k.box('glow', 0.04, 0.9, 0.8, [s * (w / 2 + 0.03), 1.75, e * d * 0.24], 0xffd9a0); }
    k.box('plain', 0.24, 2.6, 0.24, [s * (w / 2 - 0.1), 1.4, d / 2 + 1.45], 0xe4ddcc);
  }
  k.box('planks', 1.3, 2.1, 0.06, [0, 1.25, d / 2 + 0.04], 0x6a4a34); k.at(0, 0, 0.5, 0, () => k.gable('iron', w, d + 1.4, w * 0.3, 3.05, 0.45, roof)); k.sphere('glow', 0.09, [0, 2.6, d / 2 + 0.8], 0xffc878);
};
/** Đình làng: nền cao, tám cột, mái lớn, chạy xuyên được bốn phía. */
const dinh = (k: Kit) => { k.box('plain', 15.4, 0.5, 10.4, [0, -0.08, 0], 0xb0a896); for (const x of [-6.6, -2.4, 2.4, 6.6]) for (const z of [-4.2, 4.2]) { k.cyl('bark', 0.24, 0.22, 3.6, [x, 1.9, z], 0x8a3a2a, [0, 0, 0], 10); k.cyl('plain', 0.36, 0.34, 0.24, [x, 0.26, z], 0xc4beb0, [0, 0, 0], 10); } k.at(0, 0, 0, Math.PI / 2, () => { k.gable('iron', 10.4, 15, 3.2, 3.6, 1, 0x8a4234); k.gable('iron', 4, 15.8, 1.1, 6, 0.5, 0x7a382c); }); k.box('planks', 3, 1.1, 1.2, [0, 0.72, -3.6], 0x7a3a28); k.cyl('plain', 0.24, 0.3, 0.4, [0, 1.48, -3.6], 0xc8a040); for (const x of [-4.5, 4.5]) k.sphere('glow', 0.24, [x, 3, 0], 0xff9a50, 1.2); };
const gieng = (k: Kit) => { k.cyl('plain', 0.95, 0.95, 0.95, [0, 0.4, 0], 0xa8a294, [0, 0, 0], 18); k.cyl('plain', 0.76, 0.76, 0.02, [0, 0.885, 0], 0x101a1c, [0, 0, 0], 18); for (const s of [-1, 1]) k.bar('bark', [s * 0.85, 0, 0], [s * 0.85, 2.1, 0], 0.06, 0x7a6448); k.bar('bark', [-1, 2.05, 0], [1, 2.05, 0], 0.05, 0x7a6448); k.at(0, 0, 0, 0, () => k.gable('iron', 1.3, 2, 0.45, 2.1, 0.15, 0x9a4c38)); };

/** Cả một xóm sau bờ: lô 15 × 17,5 m, ngõ 5 m chằng chịt, nhà kín xen nhà thông và sân có rào. Trả về chỗ đặt cây trong vườn. */
export function buildVillage(h: ChaseHost): { x: number; z: number }[] {
  const { rng } = h, Y = new Yard(h), st: Style = { ...STYLE.SEAsiaMekong, roofMat: 'iron' }, garden: { x: number; z: number }[] = [], NX = 13, NZ = 6, PX = 20, PZ = 22.5;
  const [X0] = Y.snap(-PX * NX / 2, 0), Z0 = Y.snap(0, -46)[1], y = h.ground(0, Z0 - 40);
  const road = new Kit(), pave = (x: number, z: number, w: number, d: number) => { road.box('plain', w, 0.1, d, [x, y - 0.005, z], 0x9c8660); const n = Math.ceil(Math.max(w, d) / 7.5); for (let i = 0; i < n; i++) { const t = -0.5 + (i + 0.5) / n; h.plat(x + (w > d ? t * w : 0), z + (w > d ? 0 : t * d), w > d ? w / n : w, w > d ? d : d / n, y + 0.045, 0); } };
  // Ngõ: đường ngang mỗi hàng, đường dọc cách một lô một, cộng đường cái xuống bến
  for (let j = 0; j <= NZ; j++) pave(X0 + PX * NX / 2, Z0 - j * PZ + PZ / 2, PX * NX + 4, 3.4);
  for (let i = 0; i <= NX; i++) pave(X0 + i * PX, Z0 - PZ * (NZ - 1) / 2, i % 3 ? 2.6 : 3.8, PZ * NZ - 3.4);
  h.finish(road, 0, 0, 0, 0).traverse(o => { o.castShadow = false; });
  const mid = Math.floor(NX / 2);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const [cx, cz] = Y.snap(X0 + (i + 0.5) * PX, Z0 - j * PZ), q = rng(), s = rng() < 0.5 ? 1 : -1;
    if (j === 2 && i === mid) { // sân đình
      const k = new Kit(); k.at(cx, y, cz, 0, () => dinh(k)); k.at(cx + 5.4, y, cz + 7.2, 0.3, () => gieng(k)); h.finish(k, 0, 0, 0, 0); h.plat(cx, cz, 15.4, 10.4, y + 0.17, 0); h.roof(cx, cz, 7.7, 5.2); h.lamp(cx - 4.5, y + 3, cz, 40); h.lamp(cx + 4.5, y + 3, cz, 40);
      for (const x of [-6.6, -2.4, 2.4, 6.6]) for (const z of [-4.2, 4.2]) h.solid(cx + x, cz + z, 0.24, y, y + 3.6); continue;
    }
    if (q < 0.5) { // nhà kín, quay mặt ra ngõ trước hoặc ngõ sau
      const w = 6 + Math.floor(rng() * 3), d = 6, k = PAINT[Math.floor(rng() * PAINT.length)], r = TILE[Math.floor(rng() * TILE.length)], hx = cx + s * (rng() * 2.4);
      Y.at(hx, cz, y, s > 0 ? 0 : Math.PI, kit => nhaNgoi(kit, w, d, k, r));
      h.wall(hx, cz, w, d, 0, y - 0.5, y + 4.4); garden.push({ x: cx - s * 6.4, z: cz + s * 6.8 });
      if (rng() < 0.5) Y.pile(cx - s * 5.6, cz - s * 6, rng() * 3, st, false);
    } else if (q < 0.76) { Y.through(cx, cz, rng() < 0.45, { ...st, wall: PAINT[Math.floor(rng() * PAINT.length)], roof: TILE[Math.floor(rng() * TILE.length)] }, false, true); garden.push({ x: cx + s * 6.3, z: cz - s * 7 }); }
    else if (q < 0.9) { Y.pile(cx - 3, cz + 3, 0, { ...st, pile: 'hay' }, false); Y.pile(cx + 3.5, cz - 3, 1.57, { ...st, pile: rng() < 0.5 ? 'logs' : 'crates' }, false); for (const [a, b] of [[4, 5], [-5, -5], [0, 6.5]]) garden.push({ x: cx + a, z: cz + b }); }
    else for (const [a, b] of [[-5, -5], [0, -5], [5, -5], [-5, 0], [5, 1], [-4, 5], [2, 5]]) garden.push({ x: cx + a, z: cz + b });
    // Rào quanh lô: mỗi cạnh một kiểu, luôn chừa ít nhất hai cạnh hở
    const sides = [0, 1, 2, 3].sort(() => rng() - 0.5).slice(0, 2);
    for (const e of sides) { const hor = e < 2, o = e % 2 ? 1 : -1, x = cx + (hor ? 0 : o * 7.9), z = cz + (hor ? o * 9.1 : 0), len = hor ? 10 : 12.5, ry = hor ? 0 : Math.PI / 2; if (rng() < 0.32) Y.tall(x, z, ry, len * 0.6, { ...st, wall: 0xc4b498 }, false); else Y.fence(x, z, ry, len, st, false); }
  }
  h.lamp(X0 + 3 * PX, y + 3.4, Z0 + PZ / 2, 46); Y.flush();
  return garden;
}
