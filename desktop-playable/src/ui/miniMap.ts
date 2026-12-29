import type { WorldSceneBuilder } from '../world/worldBuilder';
import { layGround } from './paperMap';

interface P { x: number; z: number }
export interface MiniMarks { me: P; yaw: number; watched: number; hot: boolean; guards: P[]; chasers: P[]; skiffs: P[]; stashed: (i: number) => boolean }

/** Bản đồ tròn ở góc màn hình, xoay theo hướng nhìn: phía trước mặt luôn ở trên. Nền vẽ sẵn một lần lúc tải map, mỗi khung chỉ dán lại. */
export class MiniMap {
  private base = document.createElement('canvas');
  private s = 2;
  private reach = 46;

  public build(W: WorldSceneBuilder) {
    const e = W.extent, w = e.maxX - e.minX, h = e.maxZ - e.minZ; this.s = Math.min(6, 1100 / Math.max(w, h)); this.reach = W.layout.small ? 18 : 46;
    this.base.width = Math.round(w * this.s); this.base.height = Math.round(h * this.s);
    layGround(this.base.getContext('2d')!, W, this.s, (y, slope, n) => {
      if (y < 0) { const q = Math.min(1, -y / 6); return [46 - 24 * q + n, 92 - 44 * q + n, 108 - 40 * q + n]; }
      const q = Math.min(1, y / 20); return [112 - 34 * q + slope + n, 116 - 38 * q + slope + n, 82 - 26 * q + slope + n];
    }, { tree: 'rgba(28, 58, 34, .55)', built: 'rgba(205, 184, 146, .95)', fence: 'rgba(224, 206, 170, .8)' });
  }

  public draw(c: HTMLCanvasElement, W: WorldSceneBuilder, m: MiniMarks) {
    const g = c.getContext('2d')!, mid = c.width / 2, R = mid - 5, k = R / this.reach, e = W.extent, L = W.layout, cos = Math.cos(m.yaw), sin = Math.sin(m.yaw);
    g.clearRect(0, 0, c.width, c.height);
    g.save(); g.beginPath(); g.arc(mid, mid, R, 0, 7); g.clip();
    g.fillStyle = '#1b2a2c'; g.fillRect(0, 0, c.width, c.height);
    g.translate(mid, mid); g.rotate(m.yaw); g.scale(k / this.s, k / this.s);
    g.drawImage(this.base, -(e.maxX - m.me.x) * this.s, -(e.maxZ - m.me.z) * this.s); // nền vẽ lật cả hai trục, giống bản đồ giấy
    g.restore();
    /** Toạ độ trên hình; `rim` thì vật ở xa vẫn bám vào vành để chỉ hướng. */
    const at = (p: P, rim = false): [number, number] | null => {
      const a = (m.me.x - p.x) * k, b = (m.me.z - p.z) * k; let x = a * cos - b * sin, y = a * sin + b * cos; const d = Math.hypot(x, y), far = R - 9;
      if (d > far) { if (!rim) return null; x *= far / d; y *= far / d; }
      return [mid + x, mid + y];
    };
    const dot = (p: P, r: number, col: string) => { const q = at(p); if (!q) return; g.fillStyle = col; g.strokeStyle = 'rgba(0, 0, 0, .7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke(); };
    for (const q of L.hides) dot(q, q.roof ? 5 : 4, q.roof ? '#b79be8' : '#93c763');
    for (const q of m.skiffs) dot(q, 3.5, '#d9a066');
    L.stashes.forEach((q, i) => { if (m.stashed(i)) dot(q, 5, '#f2c65a'); });
    L.exits.forEach((q, i) => {
      const p = at(q, true)!, bad = i === m.watched; g.fillStyle = bad ? '#c4321f' : '#2fa868'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.rect(p[0] - 6, p[1] - 6, 12, 12); g.fill(); g.stroke();
      if (bad) { g.fillStyle = '#fff'; g.font = '700 11px "Segoe UI"'; g.textAlign = 'center'; g.fillText('!', p[0], p[1] + 4); }
    });
    for (const q of m.guards) dot(q, 5.5, '#ff4a36');
    for (const q of m.chasers) dot(q, 6.5, '#ff9a2e');
    g.fillStyle = '#fff'; g.strokeStyle = '#e2451f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(mid, mid - 11); g.lineTo(mid + 7, mid + 8); g.lineTo(mid, mid + 4); g.lineTo(mid - 7, mid + 8); g.closePath(); g.stroke(); g.fill();
    g.strokeStyle = m.hot ? '#ff4a36' : 'rgba(238, 241, 234, .55)'; g.lineWidth = m.hot ? 5 : 3; g.beginPath(); g.arc(mid, mid, R, 0, 7); g.stroke();
  }
}
