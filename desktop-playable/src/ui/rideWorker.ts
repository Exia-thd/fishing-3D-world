import { RideScene, type RideDrawInfo } from './rideScene';

/** Vẽ cảnh chạy xe trong luồng riêng: luồng chính bận dựng bản đồ mấy giây liền thì xe vẫn chạy mượt. */
export type RideIn = { t: 'canvas'; canvas: OffscreenCanvas } | { t: 'start' | 'warm'; info: RideDrawInfo; w: number; h: number } | { t: 'size'; w: number; h: number } | { t: 'loaded' } | { t: 'stop' };
export type RideOut = { t: 'state'; speed01: number; rev: number; remKm: number; gapM?: number; done01?: number } | { t: 'done'; gaps: number[] };

const post = (m: RideOut) => self.postMessage(m);
let g: OffscreenCanvasRenderingContext2D, scene: RideScene | null = null, quiet = false, raf = 0, last = 0, n = 0, gaps: number[] = [];
const size = (w: number, h: number) => { g.canvas.width = w; g.canvas.height = h; };
const loop = (now: number) => {
  if (!scene) return;
  if (now - last > 40) gaps.push(Math.round(now - last)); // để bài kiểm tra biết có khung nào bị khựng
  const s = scene.step(Math.min(0.05, Math.max(0.001, (now - last) / 1000))); last = now;
  if (s.done || (quiet && n > 40)) { scene = null; if (!quiet) post({ t: 'done', gaps }); return; }
  if (n++ % 3 === 0 && !quiet) post({ t: 'state', speed01: s.speed01, rev: s.rev, remKm: s.remKm, gapM: s.gapM, done01: s.done01 });
  raf = requestAnimationFrame(loop);
};
self.onmessage = (e: MessageEvent<RideIn>) => {
  const m = e.data;
  if (m.t === 'canvas') g = m.canvas.getContext('2d')!;
  else if (m.t === 'start' || m.t === 'warm') { quiet = m.t === 'warm'; cancelAnimationFrame(raf); size(m.w, m.h); scene = new RideScene(g, m.info); gaps = []; n = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
  else if (m.t === 'size') size(m.w, m.h);
  else if (m.t === 'loaded') { if (scene) scene.loadDone = true; }
  else { cancelAnimationFrame(raf); scene = null; }
};
