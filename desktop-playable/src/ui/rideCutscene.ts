import { BIOME_PROFILES, MapManifestRecord } from '../data/dataLoader';
import type { Getaway } from './rideScene';
import type { RideIn, RideOut } from './rideWorker';

export interface RideSceneInfo {
  map: MapManifestRecord;
  anglerName: string;
  timeOfDay: number;
  rain01: number;
  /** Có thì là đoạn tẩu thoát chứ không phải chạy tới hồ. */
  escape?: Getaway;
}
const AWAY = { moto: 'Rồ ga vọt ra lộ', path: 'Băng đường mòn ra lộ', duct: 'Chui cống ra ngoài', boat: 'Lên thuyền người quen ra giữa hồ' };

/**
 * Cảnh cắt điện ảnh cỡi xe máy chạy ven đường tới hồ câu trong lúc nạp bản đồ.
 * Hình vẽ ở luồng riêng (rideWorker.ts) nên luồng chính bận tới đâu xe vẫn chạy; ở đây chỉ lo chữ, nút và tiếng máy.
 */
export class RideCutscene {
  private wrap: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private worker: Worker;
  private broken = false;
  /** Những khung vẽ cách nhau quá 40 ms của chuyến vừa rồi, cho bài kiểm tra. */
  public gaps: number[] = [];
  private titleEl: HTMLElement;
  private subEl: HTMLElement;
  private statusEl: HTMLElement;
  private distEl: HTMLElement;
  private barEl: HTMLElement;
  private skipBtn: HTMLButtonElement;

  private active = false;
  /** Đang chiếu đoạn tẩu thoát, null là đang chạy tới hồ. */
  public escape: Getaway | null = null;
  private loadPct = 0;
  private loadDone = false;
  private onSpeed?: (speed01: number, rev: number) => void;
  private onFinish?: () => void;

  constructor(parent: HTMLElement) {
    this.wrap = document.createElement('div');
    this.wrap.id = 'ride-cutscene';
    this.wrap.innerHTML = `
      <canvas id="ride-canvas"></canvas>
      <div class="ride-bar-top"></div>
      <div class="ride-bar-bot">
        <div class="ride-info">
          <div class="ride-kicker"><span id="ride-dist">1,8 km tới bờ hồ</span></div>
          <h2 id="ride-title">Hồ Trị An</h2>
          <p id="ride-sub"></p>
        </div>
        <div class="ride-prog">
          <div class="ride-prog-row"><span id="ride-status">Đang khởi hành…</span><button id="ride-skip" class="hide">Bỏ qua <kbd>Space</kbd></button></div>
          <i><u id="ride-bar"></u></i>
        </div>
      </div>`;
    parent.appendChild(this.wrap);
    this.canvas = this.wrap.querySelector('#ride-canvas') as HTMLCanvasElement;
    this.worker = new Worker(new URL('./rideWorker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = e => this.hear(e.data as RideOut);
    this.worker.onerror = e => { console.error('Cảnh chạy xe hỏng', e.message); this.broken = true; if (this.active && this.loadDone) this.closeNow(); };
    const off = this.canvas.transferControlToOffscreen();
    this.worker.postMessage({ t: 'canvas', canvas: off } satisfies RideIn, [off]);
    this.titleEl = this.wrap.querySelector('#ride-title')!;
    this.subEl = this.wrap.querySelector('#ride-sub')!;
    this.statusEl = this.wrap.querySelector('#ride-status')!;
    this.distEl = this.wrap.querySelector('#ride-dist')!;
    this.barEl = this.wrap.querySelector('#ride-bar')!;
    this.skipBtn = this.wrap.querySelector('#ride-skip') as HTMLButtonElement;
    this.skipBtn.addEventListener('click', () => this.skip());
    window.addEventListener('resize', () => { if (this.active) this.tell({ t: 'size', ...this.size() }); });
  }

  public get isOpen() { return this.active; }
  private tell(m: RideIn) { this.worker.postMessage(m); }
  private hear(m: RideOut) {
    if (!this.active) return;
    if (m.t === 'done') { this.gaps = m.gaps; this.closeNow(); return; }
    if (this.escape) {
      const e = this.escape, gap = Math.round(m.gapM ?? 0), u = m.done01 ?? 0;
      this.distEl.textContent = u > 0.72 ? 'Thoát rồi!' : e.hunted ? `Bỏ xa họ ${gap} m` : 'Không ai hay biết';
      this.statusEl.textContent = u > 0.72 ? (e.fish ? `Mang ra trót lọt ${e.fish} con cá` : 'Về tới chỗ an toàn') : e.hunted ? 'Họ đang đuổi theo…' : 'Lặng lẽ rời bờ hồ…';
      this.barEl.style.width = `${(u * 100).toFixed(0)}%`;
    } else this.distEl.textContent = m.remKm < 0.05 ? 'Đã tới bờ hồ!' : `${m.remKm.toFixed(1).replace('.', ',')} km tới bờ hồ`;
    this.onSpeed?.(m.speed01, m.rev);
  }

  public start(info: RideSceneInfo, hooks?: { onSpeed?: (speed01: number, rev: number) => void; onFinish?: () => void }) {
    this.onSpeed = hooks?.onSpeed;
    this.onFinish = hooks?.onFinish;
    this.active = true;
    this.loadPct = 8;
    this.loadDone = false;
    this.gaps = [];
    this.escape = info.escape ?? null;

    const salt = info.map.salinityPPT > 15 ? 'nước mặn' : info.map.salinityPPT > 2 ? 'nước lợ' : 'nước ngọt';
    this.titleEl.textContent = info.map.displayNameVI;
    this.subEl.textContent = `${info.anglerName} đang chạy xe tới điểm câu · ${info.map.country} · ${salt} · ${info.map.baseWaterTempC.toFixed(0)}°C`;
    this.statusEl.textContent = 'Đang nạp bản đồ & địa hình…';
    this.barEl.style.width = '8%';
    this.skipBtn.classList.add('hide');
    if (info.escape) {
      this.loadDone = true; this.skipBtn.classList.remove('hide'); this.barEl.style.width = '0%';
      this.titleEl.textContent = 'Tẩu thoát!'; this.subEl.textContent = `${AWAY[info.escape.kind]} · ${info.map.displayNameVI}`;
      this.distEl.textContent = info.escape.hunted ? 'Đang bị đuổi' : 'Không ai hay biết'; this.statusEl.textContent = '';
    }

    this.wrap.classList.add('on');
    this.wrap.classList.remove('fade');
    this.send('start', info);
    if (info.escape && this.broken) this.closeNow();
  }

  /** Vẽ nháp vài khung khi còn ở màn hình chọn nhân vật: lần vẽ đầu card đồ hoạ mất gần nửa giây chuẩn bị. */
  public warm(info: RideSceneInfo) { if (!this.active) this.send('warm', info); }
  private send(t: 'start' | 'warm', info: RideSceneInfo) {
    this.tell({ t, info: { map: info.map, biome: BIOME_PROFILES[info.map.biomeId] ?? BIOME_PROFILES.SEAsiaMekong, timeOfDay: info.timeOfDay, rain01: info.rain01, escape: info.escape }, ...this.size() });
  }

  public progress(msg: string, pct: number) {
    if (!this.active) return;
    this.loadPct = Math.max(this.loadPct, Math.min(100, pct));
    this.statusEl.textContent = msg;
    this.barEl.style.width = `${this.loadPct.toFixed(0)}%`;
  }

  /** Báo đã nạp xong bản đồ: cho phép bấm Space bỏ qua ngay, hoặc tự thắng xe dừng tới bờ sau clip ngắn. */
  public markLoaded() {
    if (!this.active) return;
    this.loadDone = true;
    this.progress('Đã tới bờ hồ, chuẩn bị xuống xe…', 100);
    this.skipBtn.classList.remove('hide');
    if (this.broken) this.closeNow(); else this.tell({ t: 'loaded' });
  }

  public skip() {
    if (!this.active || !this.loadDone) return;
    this.closeNow();
  }

  private closeNow() {
    if (!this.active) return;
    this.active = false;
    this.tell({ t: 'stop' });
    this.wrap.classList.add('fade');
    this.onSpeed?.(0, 0);
    setTimeout(() => {
      if (!this.active) this.wrap.classList.remove('on', 'fade');
    }, 340);
    const cb = this.onFinish;
    this.onFinish = undefined;
    cb?.();
  }

  private size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    return { w: Math.max(320, Math.round(window.innerWidth * dpr)), h: Math.max(200, Math.round(window.innerHeight * dpr)) };
  }
}
