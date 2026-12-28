import * as THREE from 'three';
import type { Extent } from './terrain';

const CELL = 0.25, BIT = 0.125, BITS = 32;
/** Bán kính thân người khi chạm vật. */
export const BODY_R = 0.24;
/** Bước lên được bậc cao tới chừng này mà không cần nhảy. */
export const STEP = 0.55;

/** Va chạm lấy thẳng từ hình khối đã dựng: mỗi ô 25 cm nhớ những khoảng cao nào có vật, trong 4 m tính từ mặt đất.
 *  Nhờ vậy vật nào vẽ ra cũng chắn đường, không phải khai tay từng cái. Cỏ lá không vào đây. */
export class SolidGrid {
  private w: number; private h: number;
  private mask: Uint32Array; private base: Float32Array;

  constructor(private e: Extent, private ground: (x: number, z: number) => number) {
    this.w = Math.ceil((e.maxX - e.minX) / CELL); this.h = Math.ceil((e.maxZ - e.minZ) / CELL);
    this.mask = new Uint32Array(this.w * this.h); this.base = new Float32Array(this.w * this.h).fill(NaN);
  }
  private idx(x: number, z: number) { const i = Math.floor((x - this.e.minX) / CELL), j = Math.floor((z - this.e.minZ) / CELL); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  /** Mốc cao độ của ô. Ô vắt qua mép sàn phải lấy theo mặt sàn: lấy theo đáy nước thì lan can lọt ra ngoài tầm 4 m. */
  private floor(k: number, x: number, z: number) {
    let y = this.ground(x, z); if (y >= 0) return y;
    const x0 = this.e.minX + (k % this.w) * CELL, z0 = this.e.minZ + Math.floor(k / this.w) * CELL;
    for (let i = 0; i < 4; i++) y = Math.max(y, this.ground(x0 + (i & 1) * CELL, z0 + (i >> 1) * CELL));
    return Math.max(-2, y);
  }
  private mark(x: number, y: number, z: number) {
    const k = this.idx(x, z); if (k < 0) return;
    let b = this.base[k]; if (b !== b) b = this.base[k] = this.floor(k, x, z);
    const t = Math.floor((y - b) / BIT); if (t >= 0 && t < BITS) this.mask[k] |= 1 << t;
  }

  /** Rải điểm lên từng tam giác của mọi lưới trong `root` (ma trận thế giới phải tính xong). */
  public add(root: THREE.Object3D) {
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), box = new THREE.Box3(), E = this.e;
    root.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      const mat = m.material as THREE.Material; if (Array.isArray(mat) || mat.transparent || mat.alphaTest > 0) return;
      const g = m.geometry, p = g.attributes.position; if (!p) return;
      if (!g.boundingBox) g.computeBoundingBox(); box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);
      if (box.max.x < E.minX || box.min.x > E.maxX || box.max.z < E.minZ || box.min.z > E.maxZ || box.max.y < -2) return;
      const ix = g.index, n = ix ? ix.count : p.count, at = (v: THREE.Vector3, i: number) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld);
      for (let i = 0; i + 2 < n; i += 3) {
        at(a, i); at(b, i + 1); at(c, i + 2);
        if (Math.max(a.y, b.y, c.y) < -2 || Math.min(a.y, b.y, c.y) > 40) continue;
        ab.subVectors(b, a); ac.subVectors(c, a);
        const lb = ab.length(), lc = ac.length(), area = ab.clone().cross(ac).length() / 2;
        if (area > 150) continue; // núi, sàn bến rộng: đã có mặt đất hoặc sàn riêng lo
        const nu = Math.max(1, Math.ceil(lb / 0.18)), nv = Math.max(1, Math.ceil(lc / 0.18));
        for (let u = 0; u <= nu; u++) { const s = u / nu, e = Math.ceil((1 - s) * nv); for (let v = 0; v <= e; v++) { const t = Math.min(1 - s, v / nv); this.mark(a.x + ab.x * s + ac.x * t, a.y + ab.y * s + ac.y * t, a.z + ab.z * s + ac.z * t); } }
      }
    });
  }
  /** Phần gốc và rễ (dưới 2,6 m) của một loại cây, rải sẵn thành điểm để đóng dấu vào từng cây. */
  public static low(g: THREE.BufferGeometry): Float32Array {
    const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, out: number[] = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i + 2 < n; i += 3) {
      v.forEach((q, j) => q.fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j)); const [a, b, c] = v;
      if (Math.min(a.y, b.y, c.y) > 2.6) continue;
      const m = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / 0.2));
      for (let u = 0; u <= m; u++) for (let w = 0; w <= m - u; w++) { const s = u / m, t = w / m, y = a.y + (b.y - a.y) * s + (c.y - a.y) * t; if (y < 2.6) out.push(a.x + (b.x - a.x) * s + (c.x - a.x) * t, y, a.z + (b.z - a.z) * s + (c.z - a.z) * t); }
    }
    return new Float32Array(out);
  }
  public stamp(pts: Float32Array, x: number, y: number, z: number, k: number, ry: number) {
    const c = Math.cos(ry) * k, s = Math.sin(ry) * k;
    for (let i = 0; i < pts.length; i += 3) this.mark(x + pts[i] * c + pts[i + 2] * s, y + pts[i + 1] * k, z - pts[i] * s + pts[i + 2] * c);
  }
  /** Các mức có vật trong khoảng cao [y0, y1] ở ô k. */
  private band(k: number, y0: number, y1: number) {
    const m = this.mask[k]; if (!m) return 0;
    const b = this.base[k], lo = Math.max(0, Math.floor((y0 - b) / BIT)), hi = Math.min(BITS - 1, Math.floor((y1 - b) / BIT)); if (hi < lo) return 0;
    return (m >>> lo) & (hi - lo === 31 ? 0xffffffff : (1 << (hi - lo + 1)) - 1);
  }
  /** Thân người đứng ở độ cao y có đụng vật không. */
  public hits(x: number, z: number, y: number, r = BODY_R, foot = STEP, head = 1.6): boolean {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const d = i && j ? r * 0.71 : r, k = this.idx(x + i * d, z + j * d); if (k >= 0 && this.mask[k] && this.band(k, y + foot, y + head)) return true; }
    return false;
  }
  /** Mặt trên cao nhất đứng được, với tới từ độ cao y (đỉnh thùng, tảng đá, mạn thuyền); -Infinity nếu không có. */
  public top(x: number, z: number, y: number, reach: number): number {
    const k = this.idx(x, z); if (k < 0 || !this.mask[k]) return -Infinity;
    const b = this.base[k], hi = Math.min(BITS - 1, Math.floor((y + reach - b) / BIT)), m = this.mask[k]; if (hi < 0) return -Infinity;
    for (let t = hi; t >= 0; t--) if ((m >>> t) & 1) { if (t === BITS - 1) return Infinity; const top = b + (t + 0.6) * BIT; return top > b + 0.2 ? top : -Infinity; }
    return -Infinity;
  }
}
