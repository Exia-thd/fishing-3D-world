import type { WorldSceneBuilder } from '../world/worldBuilder';
import { HIDE_VI } from '../world/zones';

export interface MapMarks { player: { x: number; z: number; yaw: number }; watched: number; heat: number; stashed: (i: number) => number; guards?: { x: number; z: number }[] }
/** Vẽ đất, nước, cây, nhà, hàng rào của bản đồ đang chơi; dùng chung cho bản đồ giấy và bản đồ tròn. Cả hai trục đều lật: phía nước ở trên. */
export function layGround(g: CanvasRenderingContext2D, W: WorldSceneBuilder, s: number, shade: (y: number, slope: number, n: number) => [number, number, number], ink: { tree: string; built: string; fence: string }) {
  const e = W.extent, cw = g.canvas.width, ch = g.canvas.height, X = (x: number) => cw - (x - e.minX) * s, Y = (z: number) => ch - (z - e.minZ) * s;
  const img = g.createImageData(cw, ch), d = img.data;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const x = e.minX + (cw - i) / s, z = e.minZ + (ch - j) / s, y = W.sampleTerrainHeight(x, z), k = (j * cw + i) * 4;
    const c = shade(y, (W.sampleTerrainHeight(x + 2, z) - y) * 9, ((i * 7919 + j * 104729) % 13) - 6);
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = ink.tree; for (const o of W.obstacles) if (o.tree) { g.beginPath(); g.arc(X(o.x), Y(o.z), 2.4 * s, 0, 7); g.fill(); }
  g.fillStyle = ink.built;
  for (const p of W.platforms) { if (p.hw > 60) continue; g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(-p.ry); g.fillRect(-p.hw * s, -p.hd * s, Math.max(2, p.hw * 2 * s), Math.max(2, p.hd * 2 * s)); g.restore(); }
  g.fillStyle = ink.fence; for (const [x, z] of W.fenceMarks) g.fillRect(X(x) - 0.8, Y(z) - 0.8, 1.6, 1.6);
}
/** Bản đồ giấy vẽ từ chính địa hình đang chơi: bờ nước, khu, lối thoát, chỗ nấp, hốc giấu. */
export function drawPaperMap(c: HTMLCanvasElement, W: WorldSceneBuilder, m: MapMarks) {
  const e = W.extent, L = W.layout, w = e.maxX - e.minX, h = e.maxZ - e.minZ, g = c.getContext('2d')!;
  const s = Math.min(1120 / w, 430 / h), cw = c.width = Math.round(w * s), ch = c.height = Math.round(h * s);
  // Nhìn từ trên xuống, nước ở phía trên: người chơi quay mặt ra nước thì phải là bên phải... trục x phải lật lại.
  const X = (x: number) => cw - (x - e.minX) * s, Y = (z: number) => ch - (z - e.minZ) * s;
  layGround(g, W, s, (y, slope, n) => {
    if (y < 0) { const q = Math.min(1, -y / 7); return y > -0.5 ? [96 + n, 108 + n, 98 + n] : [148 - 46 * q + n, 172 - 36 * q + n, 166 - 20 * q + n]; }
    const q = Math.min(1, y / 22); return [219 - 26 * q + slope + n, 206 - 34 * q + slope + n, 168 - 34 * q + slope + n];
  }, { tree: 'rgba(60, 84, 48, .3)', built: 'rgba(80, 60, 34, .8)', fence: 'rgba(96, 62, 34, .55)' });
  const dot = (x: number, z: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Y(z), r, 0, 7); g.fill(); g.strokeStyle = '#2a241a'; g.lineWidth = 1; g.stroke(); };
  for (const q of L.hides) { dot(q.x, q.z, q.roof ? 4.5 : 4, q.roof ? '#6d5a92' : '#6f8f45'); }
  L.stashes.forEach((q, i) => { g.fillStyle = m.stashed(i) ? '#c8601f' : '#8a6a44'; g.strokeStyle = '#2a241a'; const x = X(q.x), y = Y(q.z); g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.closePath(); g.fill(); g.stroke(); });
  g.textAlign = 'center'; g.lineJoin = 'round';
  const label = (t: string, x: number, y: number, col: string, font: string) => { g.font = font; const half = g.measureText(t).width / 2 + 4, px = Math.max(half, Math.min(cw - half, x)); g.lineWidth = 4; g.strokeStyle = 'rgba(238, 228, 198, .92)'; g.strokeText(t, px, y); g.fillStyle = col; g.fillText(t, px, y); };
  for (const z of L.zones) label(z.name, X(z.x), Y(z.z) - 14, '#3a3020', 'italic 700 16px Cambria, "Times New Roman", serif');
  L.exits.forEach((q, i) => { const bad = m.watched === i, x = X(q.x), y = Y(q.z); g.fillStyle = bad ? '#a5281c' : '#1f6b46'; g.fillRect(x - 7, y - 7, 14, 14); g.fillStyle = '#fff'; g.font = '700 11px "Segoe UI"'; g.fillText(bad ? '!' : '→', x, y + 4); label(bad ? `${q.name} (bị canh)` : q.name, x, y + 21, bad ? '#8f1f14' : '#124a2f', '600 12px "Segoe UI", sans-serif'); });
  for (const q of m.guards ?? []) dot(q.x, q.z, 5, '#c22a1c');
  const px = X(m.player.x), py = Y(m.player.z); g.save(); g.translate(px, py); g.rotate(-m.player.yaw); g.fillStyle = '#e2451f'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
}
export const LEGEND = `<span class="k me">bạn</span><span class="k ex">lối thoát</span><span class="k ro">chỗ nấp có mái (${[HIDE_VI.duct, HIDE_VI.boat, HIDE_VI.tarp].join(', ')})</span><span class="k re">${HIDE_VI.reed}, cúi xuống là khuất</span><span class="k st">hốc giấu cá</span><span class="k gu">người gác (cần nâng cấp Tai mắt)</span>`;
