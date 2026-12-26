import * as THREE from 'three';
import type { TwoTierFishSystem } from '../ecosystem/ecosystem';

export type LiveScopeMode = 'Forward' | 'Down' | 'Perspective';
export const SONAR_LABEL: Record<LiveScopeMode, string> = { Forward: 'NHÌN TỚI', Down: 'DƯỚI MỒI', Perspective: 'TỪ TRÊN XUỐNG' };
interface Echo { bed: number; lure: number; fish: { d: number; s: number; hero: boolean }[] }
export interface SonarInput {
  origin: THREE.Vector3; yaw: number; lure: THREE.Vector3; lureWet: boolean;
  fish: TwoTierFishSystem; bed: (x: number, z: number) => number; salinityPPT: number;
}

export class LiveScopeSonar {
  public mode: LiveScopeMode = 'Forward';
  public displayRangeM = 45;
  public spotLock = false;
  public detectedFish = 0;
  private lockAt: THREE.Vector3 | null = null;
  private trail: Echo[] = [];
  private depthScale = 12;

  public cycleMode() {
    this.mode = this.mode === 'Forward' ? 'Down' : this.mode === 'Down' ? 'Perspective' : 'Forward';
    this.trail = [];
  }
  public adjustRange(delta: number) { this.displayRangeM = Math.max(15, Math.min(90, this.displayRangeM + delta)); }
  /** Khoá đầu dò vào chỗ mồi đang nằm (hoặc hướng đang nhìn) thay vì quay theo camera. */
  public toggleSpotLock(i: SonarInput) {
    this.spotLock = !this.spotLock;
    this.lockAt = this.spotLock ? (i.lureWet ? i.lure.clone() : i.origin.clone().add(new THREE.Vector3(Math.sin(i.yaw) * 20, 0, Math.cos(i.yaw) * 20))) : null;
  }
  public reset() { this.trail = []; this.spotLock = false; this.lockAt = null; }

  public render(ctx: CanvasRenderingContext2D, i: SonarInput) {
    const w = ctx.canvas.width, h = ctx.canvas.height, R = this.displayRangeM;
    ctx.fillStyle = '#071019';
    ctx.fillRect(0, 0, w, h);
    const yaw = this.lockAt ? Math.atan2(this.lockAt.x - i.origin.x, this.lockAt.z - i.origin.z) : i.yaw;
    this.detectedFish = 0;
    if (this.mode === 'Down') this.renderDown(ctx, i, w, h);
    else if (this.mode === 'Forward') this.renderForward(ctx, i, yaw, w, h, R);
    else this.renderPlan(ctx, i, yaw, w, h, R);
  }

  private grid(ctx: CanvasRenderingContext2D, w: number, h: number, depth: number, right: string) {
    ctx.strokeStyle = 'rgba(120,160,180,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let j = 1; j < 4; j++) { ctx.moveTo(0, (j / 4) * h); ctx.lineTo(w, (j / 4) * h); }
    ctx.stroke();
    ctx.fillStyle = '#8ba4b0';
    ctx.font = '10px "Segoe UI", sans-serif';
    ctx.fillText('0', 4, 11);
    ctx.fillText(`${(depth / 2).toFixed(0)}m`, 4, h / 2 - 3);
    ctx.fillText(`${depth.toFixed(0)}m sâu`, 4, h - 5);
    ctx.textAlign = 'right';
    ctx.fillText(right, w - 4, 11);
    ctx.textAlign = 'left';
  }
  private blip(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, hero: boolean) {
    const rx = Math.max(2, Math.min(11, len * 4.2));
    ctx.fillStyle = hero ? '#ff6a4d' : '#f4c04a';
    ctx.beginPath(); ctx.ellipse(x, y, rx, Math.max(1.4, rx * 0.42), 0, 0, 6.3); ctx.fill();
    this.detectedFish++;
  }
  private targets(i: SonarInput) { return i.fish.ambientFish.map(f => ({ p: f.pos, len: f.lengthM, hero: f.promoted })); }

  /** Lát cắt đứng theo hướng nhìn: trục ngang là khoảng cách, trục đứng là độ sâu. */
  private renderForward(ctx: CanvasRenderingContext2D, i: SonarInput, yaw: number, w: number, h: number, R: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), beds: number[] = [];
    let max = 4;
    for (let k = 0; k <= 54; k++) { const d = (k / 54) * R, b = Math.max(0, -i.bed(i.origin.x + fx * d, i.origin.z + fz * d)); beds.push(b); max = Math.max(max, b); }
    this.depthScale += (max * 1.12 - this.depthScale) * 0.2;
    const D = this.depthScale;
    ctx.fillStyle = '#4a3b2a';
    ctx.beginPath(); ctx.moveTo(0, h);
    beds.forEach((b, k) => ctx.lineTo((k / 54) * w, (b / D) * h));
    ctx.lineTo(w, h); ctx.fill();
    ctx.strokeStyle = '#d9a25c'; ctx.lineWidth = 2; ctx.beginPath();
    beds.forEach((b, k) => ctx.lineTo((k / 54) * w, (b / D) * h));
    ctx.stroke();
    const cone = Math.cos((20 * Math.PI) / 180);
    const at = (p: THREE.Vector3) => {
      const dx = p.x - i.origin.x, dz = p.z - i.origin.z, d = Math.hypot(dx, dz);
      return d > R || (d > 1 && (dx * fx + dz * fz) / d < cone) ? null : { x: (d / R) * w, y: Math.max(2, (-p.y / D) * h) };
    };
    ctx.fillStyle = '#8a7a5c';
    for (const s of i.fish.submergedSnags) { const q = at(s); if (q) ctx.fillRect(q.x - 3, q.y - 3, 6, 8); }
    for (const t of this.targets(i)) { const q = at(t.p); if (q) this.blip(ctx, q.x, q.y, t.len, t.hero); }
    if (i.lureWet) { const q = at(i.lure); if (q) { ctx.fillStyle = '#7de8ff'; ctx.beginPath(); ctx.arc(q.x, q.y, 3.4, 0, 6.3); ctx.fill(); } }
    this.grid(ctx, w, h, D, `${R}m`);
  }

  /** Máy dò cổ điển: chùm tia rọi thẳng xuống dưới mồi, hình cuộn dần theo thời gian. */
  private renderDown(ctx: CanvasRenderingContext2D, i: SonarInput, w: number, h: number) {
    const c = this.lockAt ?? (i.lureWet ? i.lure : i.origin.clone().add(new THREE.Vector3(Math.sin(i.yaw) * 8, 0, Math.cos(i.yaw) * 8)));
    const bed = Math.max(0, -i.bed(c.x, c.z)), e: Echo = { bed, lure: i.lureWet ? -i.lure.y : -1, fish: [] };
    for (const t of this.targets(i)) {
      const d = Math.hypot(t.p.x - c.x, t.p.z - c.z);
      if (d < 1.2 - t.p.y * 0.45 + t.len * 0.5) { e.fish.push({ d: -t.p.y, s: t.len, hero: t.hero }); this.detectedFish++; }
    }
    this.trail.push(e);
    const cols = Math.floor(w / 2);
    if (this.trail.length > cols) this.trail.splice(0, this.trail.length - cols);
    const max = this.trail.reduce((a, q) => Math.max(a, q.bed), 3) * 1.15;
    this.depthScale += (max - this.depthScale) * 0.2;
    const D = this.depthScale, x0 = w - this.trail.length * 2;
    this.trail.forEach((q, k) => {
      const x = x0 + k * 2, y = (q.bed / D) * h;
      ctx.fillStyle = '#4a3b2a'; ctx.fillRect(x, y, 2, h - y);
      ctx.fillStyle = '#d9a25c'; ctx.fillRect(x, y, 2, 3);
      for (const f of q.fish) { ctx.fillStyle = f.hero ? '#ff6a4d' : '#f4c04a'; ctx.fillRect(x, (f.d / D) * h - 1, 2, Math.max(2, Math.min(7, f.s * 3))); }
      if (q.lure >= 0) { ctx.fillStyle = '#7de8ff'; ctx.fillRect(x, (q.lure / D) * h, 2, 1.6); }
    });
    this.grid(ctx, w, h, D, `đáy ${bed.toFixed(1)}m`);
  }

  /** Bản đồ nhìn từ trên: người câu ở cạnh dưới, hình quạt mở về phía trước. */
  private renderPlan(ctx: CanvasRenderingContext2D, i: SonarInput, yaw: number, w: number, h: number, R: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), k = (h - 8) / R, cx = w / 2, cy = h - 4;
    for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) {
      const f = (cy - y) / k, s = (x - cx) / k, b = -i.bed(i.origin.x + fx * f - fz * s, i.origin.z + fz * f + fx * s);
      ctx.fillStyle = b <= 0 ? '#2f3a2a' : `hsl(203 ${45 + b}% ${Math.max(9, 34 - b * 1.7)}%)`;
      ctx.fillRect(x, y, 6, 6);
    }
    const at = (p: THREE.Vector3) => { const dx = p.x - i.origin.x, dz = p.z - i.origin.z, f = dx * fx + dz * fz, s = -dx * fz + dz * fx; return f < 0 || f > R || Math.abs(s * k) > cx ? null : { x: cx + s * k, y: cy - f * k }; };
    for (const t of this.targets(i)) { const q = at(t.p); if (q) this.blip(ctx, q.x, q.y, t.len * 0.8, t.hero); }
    if (i.lureWet) { const q = at(i.lure); if (q) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(q.x, q.y, 3, 0, 6.3); ctx.fill(); } }
    ctx.strokeStyle = 'rgba(230,240,245,0.2)'; ctx.fillStyle = '#b8c8d0'; ctx.font = '10px "Segoe UI", sans-serif';
    for (const r of [R / 3, (R * 2) / 3]) { ctx.beginPath(); ctx.arc(cx, cy, r * k, Math.PI, 0); ctx.stroke(); ctx.fillText(`${Math.round(r)}m`, cx + 3, cy - r * k - 2); }
  }
}
