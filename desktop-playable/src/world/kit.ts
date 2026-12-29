import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { limb } from './plants';

export type MatKey = 'planks' | 'bark' | 'thatch' | 'iron' | 'concrete' | 'rock' | 'karst' | 'plain' | 'metal' | 'glass' | 'glow' | 'net';
export type MatSet = Record<MatKey, THREE.Material>;
export type V3 = [number, number, number];

const _c = new THREE.Color();

/** Bộ dựng công trình: mỗi hình được đặt bằng ma trận hiện hành rồi gộp theo vật liệu, nên cả ngôi nhà chỉ tốn vài lệnh vẽ. */
/** Ảnh vách đá ngả nâu đậm: nhân bù để màu chỉ định ra đúng màu nhìn thấy. */
export const ROCK_GAIN = new THREE.Color(1 / 0.24, 1 / 0.13, 1 / 0.062);
export class Kit {
  private bins = new Map<MatKey, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];

  public at(x: number, y: number, z: number, ry: number, fn: () => void, scale = 1, rx = 0, rz = 0) {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(scale, scale, scale)));
    fn();
    this.m = this.stack.pop()!;
  }
  public add(g: THREE.BufferGeometry, mat: MatKey, color = 0xffffff, jitter = 0) {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(this.m);
    const n = g.attributes.position.count;
    if (!g.attributes.color) {
      _c.setHex(color);
      if (mat === 'rock' && color !== 0xffffff) _c.multiply(ROCK_GAIN);
      if (jitter) _c.multiplyScalar(1 - jitter / 2 + Math.random() * jitter);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.set([_c.r, _c.g, _c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (this.bins.get(mat) ?? this.bins.set(mat, []).get(mat)!).push(g);
  }
  /** Hộp với UV theo mét để vân gỗ, tôn không bị kéo giãn. */
  public box(mat: MatKey, w: number, h: number, d: number, p: V3 = [0, 0, 0], color = 0xffffff, rot: V3 = [0, 0, 0], jitter = 0, uvScale = 0.5) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    const o = Math.random() * 3;
    for (let i = 0; i < uv.count; i++) { const [a, b] = dims[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a * uvScale + o, uv.getY(i) * b * uvScale + o); }
    g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); g.translate(...p);
    this.add(g, mat, color, jitter);
  }
  public cyl(mat: MatKey, r0: number, r1: number, h: number, p: V3 = [0, 0, 0], color = 0xffffff, rot: V3 = [0, 0, 0], sides = 10) {
    const g = new THREE.CylinderGeometry(r1, r0, h, sides);
    g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); g.translate(...p);
    this.add(g, mat, color);
  }
  /** Thanh nối hai điểm. */
  public bar(mat: MatKey, a: V3, b: V3, r: number, color = 0xffffff, sides = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.add(g, mat, color);
  }
  public rope(pts: V3[], r: number, color: number) { const g = limb(pts.map(p => new THREE.Vector3(...p)), r, r, 5, 10); this.add(g, 'plain', color); }
  public sphere(mat: MatKey, r: number, p: V3, color = 0xffffff, sy = 1) { const g = new THREE.SphereGeometry(r, 12, 8); g.scale(1, sy, 1); g.translate(...p); this.add(g, mat, color); }
  /** Mái dốc hai bên, đầu hồi hở. */
  public gable(mat: MatKey, w: number, d: number, rise: number, y: number, over: number, color: number, thick = 0.08) {
    const half = w / 2 + over, len = Math.hypot(half, rise * (half / (w / 2))), a = Math.atan2(rise, w / 2);
    for (const s of [-1, 1]) this.box(mat, len, thick, d + over * 2, [s * Math.cos(a) * len / 2, y + rise - Math.sin(a) * len / 2, 0], color, [0, 0, -s * a], 0.08);
  }
  /** Vỏ thuyền: nối các mặt cắt [z, nửa rộng mạn, cao mạn, nửa rộng đáy, cao đáy]. */
  public hull(mat: MatKey, st: number[][], color: number, inner: number, thick = 0.035) {
    const pos: number[] = [], uv: number[] = [];
    const prof = (s: number[], t: number, k: number): V3 => {
      const [z, w, top, bw, bot] = s, a = Math.abs(t);
      const x = a < 0.4 ? (a / 0.4) * bw : bw + (w - bw) * Math.pow((a - 0.4) / 0.6, 0.8), y = a < 0.4 ? bot : bot + (top - bot) * Math.pow((a - 0.4) / 0.6, 1.25);
      return [Math.sign(t) * Math.max(0, x - k), y + (a < 0.4 ? k : 0), z];
    };
    const T = [-1, -0.85, -0.7, -0.55, -0.4, 0, 0.4, 0.55, 0.7, 0.85, 1];
    const shell = (k: number, flip: boolean) => {
      for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < T.length - 1; j++) {
        const a = prof(st[i], T[j], k), b = prof(st[i + 1], T[j], k), c = prof(st[i + 1], T[j + 1], k), d = prof(st[i], T[j + 1], k);
        for (const q of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { pos.push(...q); uv.push(q[2] * 0.6, q[1] * 0.9 + q[0] * 0.5); }
      }
    };
    const mk = (k: number, flip: boolean, col: number) => {
      pos.length = uv.length = 0; shell(k, flip);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.slice(), 2));
      g.computeVertexNormals();
      this.add(g, mat, col);
    };
    mk(0, true, color); mk(thick, false, inner);
    for (const s of [-1, 1]) for (let i = 0; i < st.length - 1; i++) this.bar(mat, [s * st[i][1], st[i][2], st[i][0]], [s * st[i + 1][1], st[i + 1][2], st[i + 1][0]], 0.03, inner);
  }

  public build(mats: MatSet, shadow = true): THREE.Group {
    const out = new THREE.Group();
    for (const [k, list] of this.bins) {
      const g = mergeGeometries(list);
      list.forEach(x => x.dispose());
      if (!g) { console.warn('[Kit] không gộp được', k); continue; }
      const m = new THREE.Mesh(g, mats[k]);
      m.castShadow = shadow && k !== 'glow' && k !== 'glass';
      m.receiveShadow = true;
      out.add(m);
    }
    this.bins.clear();
    return out;
  }
}

// ───────────── Vật thể ─────────────

/** Xuồng ba lá miền Tây: dài, mỏng, đáy bằng, hai đầu vuốt. */
export function xuongBaLa(k: Kit, color = 0x7a5a3c, withOar = true) {
  k.hull('planks', [[-2.3, 0.1, 0.42, 0.06, 0.3], [-1.6, 0.42, 0.33, 0.28, 0.02], [-0.6, 0.56, 0.28, 0.4, -0.06], [0.6, 0.56, 0.28, 0.4, -0.06], [1.6, 0.42, 0.33, 0.28, 0.02], [2.3, 0.1, 0.42, 0.06, 0.3]], color, 0x9a7a54);
  for (const z of [-1.1, 0.1, 1.2]) k.box('planks', 0.95 - Math.abs(z) * 0.14, 0.03, 0.24, [0, 0.21, z], 0x9a7a54);
  if (withOar) {
    k.bar('planks', [0.28, 0.27, -1.3], [0.42, 0.36, 1.0], 0.02, 0xb89a70);
    k.box('planks', 0.15, 0.02, 0.5, [0.25, 0.26, -1.5], 0xb89a70, [0.04, 0.05, 0]);
  }
}

/** Ghe máy đánh cá sơn xanh đỏ, mũi cao, có ca-bin. */
export function gheMay(k: Kit, hullCol = 0x2f6f8f) {
  k.hull('planks', [[-3.6, 0.95, 0.95, 0.6, -0.15], [-2, 1.2, 0.85, 0.8, -0.45], [0, 1.3, 0.85, 0.85, -0.5], [2, 1.05, 1.05, 0.55, -0.4], [3.3, 0.5, 1.4, 0.15, 0.1], [4.0, 0.06, 1.75, 0.03, 0.95]], hullCol, 0x8d7458);
  k.box('planks', 2.1, 0.05, 5.4, [0, 0.32, -0.5], 0x9a7c58);
  k.box('planks', 1.5, 1.35, 1.7, [0, 1.0, -1.9], 0xe4ddc8);
  k.box('iron', 1.95, 0.06, 2.2, [0, 1.72, -1.9], 0x8a4a38);
  for (const s of [-1, 1]) { k.box('glass', 0.03, 0.45, 0.9, [s * 0.76, 1.25, -1.9], 0x22323a); k.bar('plain', [s * 1.14, 0.86, 1.2], [s * 0.55, 1.35, 3.1], 0.03, 0xb03a2a); }
  k.box('glass', 0.9, 0.42, 0.03, [0, 1.28, -1.04], 0x22323a);
  k.bar('metal', [0, 1.7, -1.6], [0, 3.6, -1.5], 0.035, 0xb8b8b0);
  k.bar('metal', [0, 3.2, -1.5], [0, 1.9, 1.9], 0.012, 0x777770);
  for (const s of [-1, 1]) k.sphere('plain', 0.055, [s * 0.36, 1.35, 3.42], 0xf4f1e6); // mắt thuyền
  k.sphere('plain', 0.16, [-0.7, 0.5, 0.8], 0xe07a28); k.sphere('plain', 0.16, [-0.45, 0.5, 1.05], 0xe8e4d8);
  k.rope([[0, 1.4, 3.6], [0.4, 0.5, 4.3], [0.8, 0.0, 4.9]], 0.018, 0xc9b88c);
}

/** Thuyền buồm nâu Hạ Long. */
export function thuyenBuom(k: Kit) {
  k.hull('planks', [[-6, 1.7, 2.1, 1.1, -0.3], [-3, 2.0, 1.5, 1.3, -0.8], [1, 2.0, 1.4, 1.2, -0.8], [4.5, 1.2, 1.7, 0.5, -0.4], [6.6, 0.1, 2.6, 0.05, 1.2]], 0x5d3a26, 0x7d5a3c, 0.08);
  k.box('planks', 3.3, 0.08, 10, [0, 1.15, -0.8], 0x8a6844);
  k.box('planks', 2.8, 1.7, 4.4, [0, 2.05, -3.4], 0x7a4a2c); k.box('planks', 3.3, 0.12, 5, [0, 2.95, -3.4], 0x5a3622);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box('glow', 0.03, 0.5, 0.5, [s * 1.42, 2.15, -4.9 + i * 1.0], 0xffd9a0);
  for (const [z, H, W] of [[3.2, 7, 2.6], [0, 9, 3.6]] as const) {
    k.bar('planks', [0, 1, z], [0, H + 1.4, z], 0.09, 0x4a2f1e);
    const S = 7, pos: number[] = [], uv: number[] = [];
    const P = (i: number, j: number): V3 => { const v = i / S, w = W * (0.62 + 0.38 * Math.sin(v * 2.2 + 0.5)); return [0.12 + Math.sin(j * Math.PI) * 0.35, 1.9 + v * (H - 1.4) + (j - 0.4) * v * 1.1, z + (j - 0.36) * w * 1.5]; };
    for (let i = 0; i < S; i++) {
      for (let j = 0; j < 4; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(...P(i + a, (j + b) / 4)); uv.push((j + b) / 4, (i + a) / S); }
      k.bar('planks', P(i, 0), P(i, 1), 0.035, 0x4a2f1e, 5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    k.add(g, 'net', 0xb4562c);
  }
}

/** Thuyền buồm kiểu Tây: vỏ trắng, hai cánh buồm tam giác. */
export function duThuyen(k: Kit) {
  k.hull('plain', [[-5, 1.4, 1.2, 1.0, -0.3], [-2, 1.7, 1.15, 1.1, -0.6], [1.5, 1.5, 1.25, 0.8, -0.6], [5.4, 0.08, 1.6, 0.03, 0.4]], 0xf2f2ec, 0x2f4f6f, 0.1);
  k.box('planks', 2.5, 0.08, 6.6, [0, 1.12, -1.2], 0xc8a878); k.box('plain', 1.7, 0.7, 3, [0, 1.5, 0.2], 0xf6f6f2); k.box('glass', 1.74, 0.26, 2.2, [0, 1.6, 0.2], 0x24323a);
  k.bar('metal', [0, 1, 0.9], [0, 12.4, 0.9], 0.07, 0xe0e0dc); k.bar('metal', [0, 2.5, 0.9], [0, 2.4, -4.6], 0.06, 0xe0e0dc);
  const sail = (a: V3, b: V3, c: V3, bulge: number) => {
    const N = 8, pos: number[] = [], uv: number[] = [], P = (u: number, v: number): V3 => { const w = 1 - u - v; return [a[0] * w + b[0] * u + c[0] * v + bulge * 27 * u * v * w * 0.5 + bulge * 0.3 * Math.sin(Math.PI * u), a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const t = [[i, j], [i + 1, j], [i, j + 1]]; if (j < N - i - 1) t.push([i + 1, j], [i + 1, j + 1], [i, j + 1]); for (const [p, q] of t) { pos.push(...P(p / N, q / N)); uv.push(p / N, q / N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); k.add(g, 'net', 0xf6f4ec);
  };
  sail([0, 2.7, 0.8], [0, 12, 0.8], [0, 2.6, -4.4], 0.5); sail([0, 1.8, 5], [0, 10.6, 1.1], [0, 2.2, 1.3], 0.45);
}

/** Cầu ván: từng tấm lệch nhẹ, cọc hai bên. */
export function pier(k: Kit, w: number, len: number, y: number, drop: number, rail = false) {
  const n = Math.round(len / 0.24);
  for (let i = 0; i < n; i++) k.box('planks', w + (Math.random() - 0.5) * 0.14, 0.045, 0.215, [(Math.random() - 0.5) * 0.05, y + (Math.random() - 0.5) * 0.012, (i + 0.5) * 0.24], 0xc0a888, [0, (Math.random() - 0.5) * 0.02, 0], 0.35);
  for (const s of [-1, 1]) {
    k.box('planks', 0.1, 0.16, len, [s * (w / 2 - 0.18), y - 0.11, len / 2], 0x8a7050);
    for (let z = 0.3; z < len; z += 2.2) {
      const top = y + (rail || Math.round(z / 2.2) % 2 === 0 ? 0.75 : 0.18);
      k.cyl('bark', 0.085, 0.075, top + drop, [s * (w / 2 + 0.03), (top - drop) / 2, z], 0x9a8468);
      if (rail && z + 2.2 < len) k.bar('bark', [s * (w / 2 + 0.03), y + 0.7, z], [s * (w / 2 + 0.03), y + 0.68, z + 2.2], 0.035, 0xa89274);
    }
  }
}

/** Nhà sàn: cọc, sàn, vách ván, mái lá hoặc tôn, hiên trước (+z). */
export function nhaSan(k: Kit, o: { w: number; d: number; h: number; roof: 'thatch' | 'iron'; roofCol: number; wall: number; drop: number }) {
  const { w, d, h } = o;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) k.cyl('bark', 0.1, 0.09, h + o.drop, [(i - 1) * (w / 2 - 0.2), (h - o.drop) / 2, -d / 2 + 0.3 + j * ((d + 1.4) / 3)], 0x8a7458);
  k.box('planks', w + 0.3, 0.1, d + 1.9, [0, h, 0.75], 0xa88c68);
  const H = 2.1;
  k.box('planks', w, H, 0.06, [0, h + H / 2, -d / 2], o.wall);
  for (const s of [-1, 1]) {
    k.box('planks', 0.06, H, d, [s * w / 2, h + H / 2, 0], o.wall);
    k.box('glow', 0.03, 0.55, 0.7, [s * (w / 2 + 0.03), h + 1.25, 0.1], 0xffcf8a);
    k.box('planks', 0.06, 0.62, 0.42, [s * (w / 2 + 0.05), h + 1.25, 0.68], 0x5f7a72);
    k.box('planks', w / 2 - 0.45, H, 0.06, [s * (w / 4 + 0.22), h + H / 2, d / 2], o.wall);
    k.cyl('bark', 0.06, 0.06, H - 0.1, [s * (w / 2 - 0.05), h + H / 2, d / 2 + 1.5], 0x8a7458);
    k.bar('bark', [s * (w / 2 - 0.05), h + 0.72, d / 2 + 1.5], [s * 0.55, h + 0.72, d / 2 + 1.5], 0.035, 0x9a8468);
  }
  k.box('planks', 0.9, 0.35, 0.06, [0, h + H - 0.17, d / 2], o.wall);
  k.box('plain', 0.86, 1.75, 0.02, [0, h + 0.88, d / 2 - 0.35], 0x17120d);
  // tam giác đầu hồi
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry(), y0 = h + H, r = w * 0.36, z = (s * d) / 2;
    const p = s > 0 ? [-w / 2, y0, z, w / 2, y0, z, 0, y0 + r, z] : [w / 2, y0, z, -w / 2, y0, z, 0, y0 + r, z];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 2, 0, w / 4, r / 2], 2)); g.computeVertexNormals();
    k.add(g, 'planks', o.wall);
  }
  k.at(0, 0, 0.6, 0, () => k.gable(o.roof, w, d + 1.2, w * 0.36, h + H, 0.45, o.roofCol, o.roof === 'thatch' ? 0.2 : 0.05));
  k.sphere('glow', 0.09, [0, h + 1.85, d / 2 + 1.3], 0xffc060);
  k.cyl('plain', 0.24, 0.27, 0.6, [w / 2 - 0.3, h + 0.35, d / 2 + 0.6], 0x7d4a30); // lu nước
}

/** Bè nuôi cá có nhà, thùng phuy nổi và lồng lưới: đặc trưng lòng hồ Trị An. */
export function beCa(k: Kit) {
  const W = 9, D = 7, y = 0.32;
  for (let i = 0; i <= 4; i++) { const x = -W / 2 + i * (W / 4); k.box('planks', 0.42, 0.07, D, [x, y, 0], 0xa89070, [0, 0, 0], 0.2); for (let j = 0; j < 4; j++) k.cyl('plain', 0.28, 0.28, 0.85, [x, 0.02, -D / 2 + 0.7 + j * 1.85], 0x2d62a8, [Math.PI / 2, 0, 0], 12); }
  for (let j = 0; j <= 3; j++) k.box('planks', W + 0.4, 0.07, 0.42, [0, y + 0.02, -D / 2 + j * (D / 3)], 0xa89070, [0, 0, 0], 0.2);
  k.at(-W / 2 + 1.6, y - 0.05, -D / 2 + 1.5, 0, () => {
    k.box('planks', 3, 0.08, 2.8, [0, 0.06, 0], 0x9c8260);
    for (const s of [-1, 1]) { k.box('iron', 0.04, 1.9, 2.4, [s * 1.3, 1.05, 0], 0x7fa0a8); k.box('glow', 0.03, 0.4, 0.5, [s * 1.33, 1.3, 0.3], 0xffcf8a); }
    k.box('iron', 2.6, 1.9, 0.04, [0, 1.05, -1.2], 0x7fa0a8);
    k.box('iron', 3.2, 0.05, 3.3, [0, 2.1, 0.15], 0x8a5a44, [0.09, 0, 0]);
    k.rope([[-1.3, 1.7, 1.5], [0, 1.45, 1.55], [1.3, 1.7, 1.5]], 0.012, 0xd8d0b8);
    for (const [x, c] of [[-0.7, 0xc84a3a], [0, 0xe8e2d0], [0.6, 0x3a6aa8]] as const) k.box('net', 0.42, 0.5, 0.02, [x, 1.25, 1.54], c);
  });
  k.bar('bark', [W / 2, 0, D / 2], [W / 2, 2.6, D / 2], 0.05, 0x9a8468);
  k.box('net', 0.6, 0.4, 0.02, [W / 2 + 0.32, 2.35, D / 2], 0xc8301f);
}

export function container(k: Kit, color: number) {
  const L = 6.06, H = 2.59, W = 2.44;
  k.box('plain', W - 0.08, H - 0.1, L - 0.08, [0, H / 2, 0], color, [0, 0, 0], 0);
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) k.box('plain', 0.05, H - 0.3, 0.115, [s * (W / 2 - 0.025), H / 2, -L / 2 + 0.28 + i * 0.22], color);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('plain', 0.14, H, 0.14, [sx * (W / 2 - 0.05), H / 2, sz * (L / 2 - 0.06)], color);
  for (const y of [0.07, H - 0.07]) for (const s of [-1, 1]) { k.box('plain', 0.12, 0.13, L, [s * (W / 2 - 0.05), y, 0], color); k.box('plain', W, 0.13, 0.12, [0, y, s * (L / 2 - 0.05)], color); }
  for (const x of [-0.75, -0.3, 0.3, 0.75]) k.cyl('metal', 0.02, 0.02, H - 0.3, [x, H / 2, L / 2 + 0.03], 0xa8a8a4, [0, 0, 0], 6);
}

/** Cẩu dàn bến cảng, chân đứng trên bờ, tay vươn ra biển (+z). */
export function cauDan(k: Kit, color = 0xd8642a) {
  const H = 26, W = 12, D = 13;
  for (const x of [-W / 2, W / 2]) {
    for (const z of [0, -D]) { k.box('plain', 0.9, H, 0.9, [x, H / 2, z], color); k.box('plain', 1.5, 1.1, 2.4, [x, 0.55, z], 0x40464c); }
    k.box('plain', 0.7, 0.8, D, [x, H * 0.42, -D / 2], color); k.box('plain', 0.8, 1, D, [x, H - 0.5, -D / 2], color);
    k.bar('plain', [x, H * 0.42, 0], [x, H - 1, -D], 0.22, color);
  }
  for (const z of [0, -D]) k.box('plain', W, 0.9, 0.8, [0, H - 0.5, z], color);
  for (const x of [-1.6, 1.6]) { k.box('plain', 0.5, 1.1, 44, [x, H + 0.4, 9], color); k.bar('plain', [0, H + 12, -1], [x, H + 0.9, 28], 0.09, color); k.bar('plain', [0, H + 12, -1], [x, H + 0.9, -12], 0.09, color); }
  for (let z = -12; z < 30; z += 3) k.box('plain', 3.4, 0.16, 0.2, [0, H + 0.4, z], color);
  for (const x of [-2.6, 2.6]) k.bar('plain', [x, H, 0], [0, H + 12, -1], 0.24, color);
  k.box('plain', 2.2, 2, 2.4, [0, H - 1.6, 12], 0xe6e4da); k.box('glass', 2.24, 0.9, 2.44, [0, H - 1.5, 12], 0x1d2a32);
  k.box('plain', 4.2, 3, 5, [0, H + 2, -8.5], 0xe6e4da);
  k.sphere('glow', 0.22, [0, H + 12.3, -1], 0xff4433);
}

export function cargoShip(k: Kit, seed: number) {
  const L = 60, cols = [0x9c3b2e, 0x2f5f8a, 0x3f7a55, 0xc08a2e, 0x7c7f84, 0x7a3f6a];
  k.hull('plain', [[-L / 2, 5.5, 6.5, 3.5, -1], [-L / 2 + 6, 7, 6, 6, -3], [L / 2 - 14, 7, 6, 6, -3], [L / 2 - 4, 3.4, 7.6, 1.5, -2], [L / 2 + 1, 0.2, 9, 0.1, 1]], 0x20303e, 0x5a4a42, 0.15);
  k.box('plain', 13, 0.3, L - 12, [0, 5.4, -2], 0x6a4a40);
  k.at(0, 5.5, -L / 2 + 6, 0, () => { k.box('plain', 11, 9, 6, [0, 4.5, 0], 0xe8e6de); for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) k.box('glow', 0.8, 0.7, 0.05, [-4.4 + i * 1.75, 2 + f * 2.5, 3.03], 0xffdf9a); k.box('glass', 12.4, 1.3, 5, [0, 9.4, 0.6], 0x1d2a32); k.cyl('plain', 1.2, 1, 4, [0, 11.5, -2], 0xb0402e); });
  let s = seed;
  for (let z = 0; z < 5; z++) for (let x = 0; x < 4; x++) { const h = 1 + ((s = (s * 48271) % 2147483647) % 3); for (let y = 0; y < h; y++) k.box('plain', 2.44, 2.5, 6, [(x - 1.5) * 2.7, 6.9 + y * 2.6, -12 + z * 6.6], cols[(s = (s * 48271) % 2147483647) % 6]); }
}

export function denDuong(k: Kit, h = 5.4) {
  k.cyl('metal', 0.11, 0.07, h, [0, h / 2, 0], 0x4a5258, [0, 0, 0], 8);
  k.cyl('concrete', 0.24, 0.2, 0.4, [0, 0.2, 0]);
  k.bar('metal', [0, h - 0.05, 0], [0, h + 0.35, 1.3], 0.045, 0x4a5258);
  k.box('metal', 0.26, 0.1, 0.62, [0, h + 0.36, 1.5], 0x3a4248); k.box('glow', 0.2, 0.03, 0.5, [0, h + 0.3, 1.5], 0xffd89a);
}

export function haiDang(k: Kit) {
  k.cyl('concrete', 5, 4.6, 1.4, [0, 0.4, 0], 0xc8c2b4, [0, 0, 0], 20);
  for (let i = 0; i < 5; i++) k.cyl('plain', 2.5 - i * 0.24, 2.5 - (i + 1) * 0.24, 3.2, [0, 2.7 + i * 3.2, 0], i % 2 ? 0xb8382c : 0xf0ece2, [0, 0, 0], 24);
  k.cyl('metal', 1.95, 1.95, 0.2, [0, 17.2, 0], 0x3a3f44, [0, 0, 0], 20);
  k.cyl('glass', 0.95, 0.95, 1.7, [0, 18.1, 0], 0x90a4ac, [0, 0, 0], 12); k.sphere('glow', 0.42, [0, 18.1, 0], 0xfff0c0);
  k.cyl('plain', 1.35, 0.1, 1.1, [0, 19.5, 0], 0xb8382c, [0, 0, 0], 20);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; k.bar('metal', [Math.cos(a) * 1.85, 17.2, Math.sin(a) * 1.85], [Math.cos(a) * 1.85, 18.1, Math.sin(a) * 1.85], 0.02, 0x3a3f44, 4); }
}

/** Nhà gỗ kiểu Bắc Âu hoặc lều câu vùng núi. */
export function nhaGo(k: Kit, w: number, d: number, wall: number, roof: number, stilts = 0) {
  if (stilts) for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) k.cyl('bark', 0.13, 0.12, stilts + 2.5, [x * (w / 2 - 0.2), -(stilts + 2.5) / 2 + 0.1, z * (d / 2 - 0.2)], 0x7a6a58);
  k.box('planks', w + 0.2, 0.18, d + 0.2, [0, 0, 0], 0x6a5844);
  k.box('planks', w, 2.4, d, [0, 1.3, 0], wall, [0, 0, 0], 0);
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry(), r = w * 0.5, y0 = 2.5, z = (s * d) / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [-w / 2, y0, z, w / 2, y0, z, 0, y0 + r, z] : [w / 2, y0, z, -w / 2, y0, z, 0, y0 + r, z], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / 2, 0, w / 4, r / 2], 2)); g.computeVertexNormals(); k.add(g, 'planks', wall);
    for (const x of [-w * 0.28, w * 0.28]) { k.box('glow', 0.7, 0.8, 0.03, [x, 1.5, z + s * 0.02], 0xffd9a0); for (const e of [-1, 1]) k.box('plain', 0.07, 0.95, 0.06, [x + e * 0.38, 1.5, z + s * 0.03], 0xf2efe6); for (const e of [-1, 1]) k.box('plain', 0.83, 0.07, 0.06, [x, 1.5 + e * 0.44, z + s * 0.03], 0xf2efe6); }
    for (const x of [-1, 1]) k.box('plain', 0.12, 2.5, 0.12, [x * w / 2, 1.3, z], 0xf2efe6);
  }
  k.box('plain', 0.85, 1.85, 0.05, [0, 1.0, d / 2 + 0.03], 0x3c4a44);
  k.gable('iron', w, d, w * 0.5, 2.5, 0.35, roof);
  k.box('concrete', 0.5, 1.2, 0.5, [w * 0.2, 2.5 + w * 0.42, -d * 0.2], 0x9a8a80);
}

export function leu(k: Kit, color: number) {
  const w = 2.2, d = 2.4, h = 1.5, pos: number[] = [];
  const A: V3 = [-w / 2, 0, d / 2], B: V3 = [w / 2, 0, d / 2], T1: V3 = [0, h, d / 2 - 0.25], C1: V3 = [-w / 2, 0, -d / 2], D1: V3 = [w / 2, 0, -d / 2], T2: V3 = [0, h, -d / 2 + 0.25];
  for (const t of [[C1, A, T1], [C1, T1, T2], [B, D1, T2], [B, T2, T1], [D1, C1, T2], [A, B, T1]]) t.forEach(p => pos.push(...p));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0.2), 2)); g.computeVertexNormals();
  k.add(g, 'net', color);
  k.bar('metal', [0, 0, d / 2 - 0.2], [0, h + 0.05, d / 2 - 0.25], 0.02, 0xaaaaaa);
}

/** Đảo đá vôi: vách dựng đứng có rãnh, chân bị sóng khoét, đỉnh phủ cây. */
export function karstGeometry(r: number, h: number, seed: number, n2: (x: number, z: number) => number, detail = 1): { rock: THREE.BufferGeometry; tops: THREE.Vector3[] } {
  const A = Math.round(56 * detail), H = Math.round(30 * detail), pos: number[] = [], uv: number[] = [], idx: number[] = [], tops: THREE.Vector3[] = [], col: number[] = [];
  const lobe = (a: number) => 1 + 0.26 * Math.sin(a * 2 + seed) + 0.16 * Math.sin(a * 3 + seed * 2.3) + 0.08 * Math.sin(a * 5 + seed);
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const v = j / H, a = ((i % A) / A) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const flute = (n2(a * 4.5 + seed, v * 3 + seed) - 0.5) * 0.3 + (n2(a * 11 + seed, v * 8) - 0.5) * 0.14;
    const dome = Math.pow(Math.max(0, 1 - Math.pow(v, 3.4)), 0.55), notch = 1 - 0.16 * Math.exp(-Math.pow((v * h - 1.6) / 1.1, 2));
    const rr = r * lobe(a) * (0.62 + 0.38 * Math.pow(1 - v, 0.7)) * dome * notch * (1 + flute);
    const y = v * h * (0.82 + 0.32 * n2(c * 1.4 + seed * 3, s * 1.4 + seed)) - 3;
    pos.push(c * rr, y, s * rr); uv.push((i / A) * r * 0.9, v * h * 0.16);
    const green = v > 0.5 ? Math.min(1, (v - 0.5) * 2.2) * n2(a * 6 + seed, v * 9) : n2(a * 9, v * 6 + seed) > 0.72 ? 0.4 : 0;
    const wet = y < 1.2 ? 0.55 : 1, t = 0.8 + 0.35 * n2(a * 8, v * 14);
    col.push(t * wet * (1 - green * 0.55), t * wet * (1 - green * 0.25), t * wet * (1 - green * 0.72));
    if (v > 0.45 && i < A && n2(i * 3.7 + seed, j * 5.3) > (v > 0.8 ? 0.52 : 0.72)) tops.push(new THREE.Vector3(c * rr * 0.96, y - 0.2, s * rr * 0.96));
    if (i < A && j < H) { const k = j * (A + 1) + i, u = k + A + 1; idx.push(k, u, k + 1, k + 1, u, u + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return { rock: g, tops };
}
