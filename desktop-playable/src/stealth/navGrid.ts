import type { Extent } from '../world/terrain';

export interface P2 { x: number; z: number }
/** Lưới ô vuông để tìm đường và lấy mẫu chỗ đứng. Đi bộ và thuyền dùng hai lưới riêng. */
export class NavGrid {
  public readonly w: number; public readonly h: number;
  public readonly open: Uint8Array;
  private g: Float32Array; private from: Int32Array; private stamp: Uint32Array; private run = 0;
  private heap: number[] = []; private f: Float32Array;
  /** Số ô đã xét ở lần tìm đường gần nhất (để kiểm tra: không được vượt số ô của lưới). */
  public visited = 0;
  private done: Uint32Array;

  constructor(public readonly e: Extent, public readonly cell: number, free: (x: number, z: number) => boolean) {
    this.w = Math.ceil((e.maxX - e.minX) / cell); this.h = Math.ceil((e.maxZ - e.minZ) / cell);
    const n = this.w * this.h;
    this.open = new Uint8Array(n); this.g = new Float32Array(n); this.f = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Uint32Array(n); this.done = new Uint32Array(n);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.open[j * this.w + i] = free(this.cx(i), this.cz(j)) ? 1 : 0;
  }
  private cx(i: number) { return this.e.minX + (i + 0.5) * this.cell; }
  private cz(j: number) { return this.e.minZ + (j + 0.5) * this.cell; }
  public idx(x: number, z: number): number {
    const i = Math.floor((x - this.e.minX) / this.cell), j = Math.floor((z - this.e.minZ) / this.cell);
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }
  public at(k: number): P2 { return { x: this.cx(k % this.w), z: this.cz(Math.floor(k / this.w)) }; }
  public isOpen(x: number, z: number) { const k = this.idx(x, z); return k >= 0 && this.open[k] === 1; }
  /** Ô trống gần nhất, -1 nếu quanh đó không có. */
  public nearest(x: number, z: number, rings = 6): number {
    const i0 = Math.max(0, Math.min(this.w - 1, Math.floor((x - this.e.minX) / this.cell))), j0 = Math.max(0, Math.min(this.h - 1, Math.floor((z - this.e.minZ) / this.cell)));
    let best = -1, bd = Infinity;
    for (let r = 0; r <= rings && best < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h || Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || !this.open[j * this.w + i]) continue;
      const d = Math.hypot(this.cx(i) - x, this.cz(j) - z);
      if (d < bd) { bd = d; best = j * this.w + i; }
    }
    return best;
  }
  /** Số bước từ các ô gốc tới mọi ô trống; -1 là không tới được. */
  public flood(seeds: number[], through?: (k: number) => boolean): Int32Array {
    const d = new Int32Array(this.w * this.h).fill(-1), q: number[] = [];
    for (const s of seeds) if (s >= 0 && d[s] < 0) { d[s] = 0; q.push(s); }
    for (let a = 0; a < q.length; a++) {
      const k = q[a], i = k % this.w;
      for (const n of [i > 0 ? k - 1 : -1, i < this.w - 1 ? k + 1 : -1, k - this.w, k + this.w]) if (n >= 0 && n < d.length && d[n] < 0 && (through ? through(n) : this.open[n])) { d[n] = d[k] + 1; q.push(n); }
    }
    return d;
  }
  private push(k: number) {
    const h = this.heap, f = this.f; let c = h.push(k) - 1;
    while (c > 0) { const p = (c - 1) >> 1; if (f[h[p]] <= f[k]) break; h[c] = h[p]; c = p; }
    h[c] = k;
  }
  private pop(): number {
    const h = this.heap, f = this.f, top = h[0], last = h.pop()!;
    if (h.length) { let c = 0; for (;;) { let n = c * 2 + 1; if (n >= h.length) break; if (n + 1 < h.length && f[h[n + 1]] < f[h[n]]) n++; if (f[h[n]] >= f[last]) break; h[c] = h[n]; c = n; } h[c] = last; }
    return top;
  }
  /** Đi thẳng được giữa hai điểm mà không chạm ô bít. */
  public clear(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (this.cell * 0.4));
    for (let i = 1; i <= n; i++) if (!this.isOpen(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
    return true;
  }
  /** A* tám hướng, kéo thẳng những khúc đi thẳng được. Trả về null nếu không có đường. */
  public path(ax: number, az: number, bx: number, bz: number): P2[] | null {
    const s = this.nearest(ax, az), t = this.nearest(bx, bz, 8);
    if (s < 0 || t < 0) return null;
    const W = this.w, run = ++this.run, tx = t % W, tz = Math.floor(t / W), { g, f, from, stamp, open, done } = this;
    const est = (k: number) => { const dx = Math.abs((k % W) - tx), dz = Math.abs(Math.floor(k / W) - tz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    this.heap.length = 0; stamp[s] = run; g[s] = 0; from[s] = -1; f[s] = est(s); this.push(s);
    let ok = false; this.visited = 0;
    while (this.heap.length) {
      const k = this.pop();
      if (k === t) { ok = true; break; }
      if (done[k] === run) continue; // bản trùng còn sót trong hàng đợi
      done[k] = run; this.visited++;
      const i = k % W, j = Math.floor(k / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const a = i + di, b = j + dj;
        if ((!di && !dj) || a < 0 || b < 0 || a >= W || b >= this.h) continue;
        const n = b * W + a;
        if (!open[n] || (di && dj && (!open[j * W + a] || !open[b * W + i]))) continue;
        const c = Math.fround(g[k] + (di && dj ? 1.414 : 1)); // cùng độ chính xác với g, không thì ô cũ bị coi là "tốt hơn" mãi
        if (done[n] === run || (stamp[n] === run && g[n] <= c)) continue;
        stamp[n] = run; g[n] = c; from[n] = k; f[n] = c + est(n); this.push(n);
      }
    }
    if (!ok) return null;
    const raw: P2[] = [];
    for (let k = t; k >= 0; k = from[k]) raw.push(this.at(k));
    raw.reverse();
    const out = [raw[0]];
    for (let i = 0; i < raw.length - 1;) {
      let j = Math.min(raw.length - 1, i + 14);
      while (j > i + 1 && !this.clear(raw[i].x, raw[i].z, raw[j].x, raw[j].z)) j--;
      out.push(raw[j]); i = j;
    }
    if (this.isOpen(bx, bz)) out[out.length - 1] = { x: bx, z: bz };
    return out;
  }
}
