import type { BiomeVisualProfile, MapManifestRecord } from '../data/dataLoader';

/** Phần vẽ của cảnh chạy xe. Không đụng tới trang web để chạy được trong luồng riêng (rideWorker.ts). */
export interface RideDrawInfo { map: MapManifestRecord; biome: BiomeVisualProfile; timeOfDay: number; rain01: number; escape?: Getaway }
/** Đoạn tẩu thoát: đi bằng gì, có ai đuổi theo không, mang ra mấy con cá. */
export interface Getaway { kind: 'moto' | 'path' | 'duct' | 'boat'; hunted: boolean; fish: number }
export const ESCAPE_SEC = 5.4;
/** `gapM`: đã bỏ xa người đuổi bao nhiêu mét, `done01`: đoạn tẩu thoát chiếu được tới đâu. */
export interface RideState { speed01: number; rev: number; remKm: number; done: boolean; gapM?: number; done01?: number }

interface DustPuff { x: number; y: number; vx: number; vy: number; r: number; a: number; dark: boolean }
interface PropTree { x: number; h: number; w: number; kind: number; seed: number }

const hexRgb = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const parseHex = (s: string, fallback = 0x3b5c49): [number, number, number] => {
  const m = /^#([0-9a-f]{6})$/i.exec(s);
  return hexRgb(m ? parseInt(m[1], 16) : fallback);
};
const mixRgb = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t)
];
const rgba = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

export class RideScene {
  private elapsed = 0;
  private distScroll = 0;
  private wheelAngle = 0;
  private speed01 = 0.25;
  private finishing = false;
  private finishT = 0;
  public loadDone = false;
  private dust: DustPuff[] = [];
  private farTrees = Array.from({ length: 18 }, (_, i) => ({
    x: i * 115 + Math.random() * 60, h: 70 + Math.random() * 65, w: 38 + Math.random() * 36, kind: i % 3, seed: Math.random() * 10
  }));
  private nearTrees = Array.from({ length: 9 }, (_, i) => ({
    x: i * 240 + Math.random() * 90, h: 155 + Math.random() * 95, w: 72 + Math.random() * 48, kind: i % 2, seed: Math.random() * 10
  }));
  private posts = Array.from({ length: 12 }, (_, i) => i * 190);
  private rainDrops = Array.from({ length: 75 }, () => ({ x: Math.random(), y: Math.random(), l: 14 + Math.random() * 18 }));

  constructor(private g: OffscreenCanvasRenderingContext2D, private info: RideDrawInfo) {}

  public step(dt: number): RideState {
    this.elapsed += dt;
    if (this.info.escape) return this.stepEscape(dt, this.info.escape);

    // Thời lượng tối thiểu 2.6 giây để clip chạy xe mượt mà, sau đó khi đã nạp xong sẽ giảm ga dừng tới bờ trong 0.9 giây.
    if (this.loadDone && this.elapsed >= 2.55 && !this.finishing) {
      this.finishing = true;
      this.finishT = 0;
    }
    if (this.finishing) {
      this.finishT += dt;
      const u = Math.min(1, this.finishT / 0.95);
      this.speed01 = Math.max(0, (1 - u * u) * 0.95);
      if (u >= 1) {
        return { speed01: 0, rev: 0, remKm: 0, done: true };
      }
    } else {
      // Tăng ga chuyển số 1 → 2 → 3 lúc mới xuất phát
      const accel = Math.min(1, this.elapsed / 1.15);
      this.speed01 = 0.25 + 0.75 * (1 - Math.pow(1 - accel, 2.2));
    }

    // Quãng đường đếm ngược tới bờ hồ
    const remKm = this.finishing
      ? Math.max(0, (1 - this.finishT / 0.95) * 0.15)
      : Math.max(0.15, 1.8 * (1 - Math.min(0.92, this.elapsed / 3.4)));

    // Vòng tua chuyển số ảo (nghe tiếng máy lên ga cực thật)
    const rev = this.finishing
      ? 0.2 + this.speed01 * 0.55
      : this.elapsed < 0.65 ? 0.35 + (this.elapsed / 0.65) * 0.55
      : this.elapsed < 1.35 ? 0.45 + ((this.elapsed - 0.65) / 0.7) * 0.45
      : 0.72 + Math.sin(this.elapsed * 2.1) * 0.06;

    const pxSpeed = 540 * this.speed01;
    this.distScroll += pxSpeed * dt;
    this.wheelAngle += (pxSpeed * dt) / 28;

    this.draw(dt);
    return { speed01: this.speed01, rev, remKm, done: false };
  }

  /** Rồ ga vọt đi, người đuổi tụt lại dần, cuối cùng phóng khuất khỏi khung hình. */
  private stepEscape(dt: number, e: Getaway): RideState {
    const t = this.elapsed, on = Math.min(1, t / 1.3), foot = e.kind === 'path' || e.kind === 'duct';
    this.speed01 = 0.3 + 0.7 * (1 - Math.pow(1 - on, 2));
    const px = (foot ? 330 : e.kind === 'boat' ? 380 : 620) * this.speed01;
    this.distScroll += px * dt; this.wheelAngle += (px * dt) / 28;
    if (t >= ESCAPE_SEC) return { speed01: 0, rev: 0, remKm: 0, done: true, gapM: this.gapPx() / 7, done01: 1 };
    this.draw(dt);
    const rev = t < 0.6 ? 0.4 + t : t < 1.4 ? 0.5 + (t - 0.6) * 0.6 : t < 2.6 ? 0.55 + (t - 1.4) * 0.3 : 0.86;
    return { speed01: this.speed01, rev, remKm: 0, done: false, gapM: this.gapPx() / 7, done01: t / ESCAPE_SEC };
  }
  private gapPx() { return 135 + 30 * this.elapsed * this.elapsed; }

  /** Cảnh thoát thân bằng xe máy, thuyền hoặc chạy bộ. `lake`: mép trên và mép dưới mặt hồ. */
  private drawEscape(g: OffscreenCanvasRenderingContext2D, e: Getaway, W: number, s: number, roadTopY: number, roadBotY: number, horY: number, night: number, golden: number, dt: number) {
    const t = this.elapsed, out = Math.max(0, (t - (ESCAPE_SEC - 1.25)) / 1.25), boat = e.kind === 'boat', foot = e.kind === 'path' || e.kind === 'duct';
    const x = W * (0.42 + Math.sin(t * 0.9) * 0.012) + out * out * W * 0.85, roadY = roadTopY + (roadBotY - roadTopY) * 0.5;
    if (foot && this.distScroll < 900) this.drawDoor(g, e.kind, W * 0.3 - this.distScroll * s, roadY + 16 * s, s * 1.18, night);
    if (e.hunted) for (const [k, d, sp] of [[0, 0, 13], [1, 95, 12.2]] as const) {
      // Thuyền ra giữa hồ thì họ chỉ chạy dọc bờ mà rọi đèn theo
      const gx = x - out * out * W * 0.85 - (this.gapPx() + d) * s, tired = Math.min(1, Math.max(0, (t - 2.2) / 1.4));
      if (gx < -160 * s) continue;
      this.drawRunner(g, gx, roadY + (18 + k * 8) * s, s * 1.12, t * sp * (1 - tired * 0.35) + k * 1.7, '#365468', { torch: boat ? -0.32 : -0.03, night });
      if (k === 0 && t > 0.35 && t < 2.1) {
        g.font = `700 ${Math.round(21 * s)}px "Segoe UI", sans-serif`; g.textAlign = 'center'; const w = g.measureText('Đứng lại!').width + 22 * s, by = roadY - 122 * s;
        g.fillStyle = 'rgba(12,18,20,0.82)'; g.beginPath(); g.roundRect(gx - w / 2, by - 22 * s, w, 32 * s, 7 * s); g.fill(); g.fillStyle = '#ffd9c8'; g.fillText('Đứng lại!', gx, by + 1 * s);
      }
    }
    if (boat) this.drawBoat(g, x, horY + (roadTopY - horY) * 0.62 + Math.sin(t * 3.1) * 2.5 * s, s * 0.98, e.fish > 0, night);
    else if (foot) this.drawRunner(g, x, roadY + 16 * s, s * 1.22, t * 13.5, '#5a4a39', { sack: e.fish > 0, hat: true, night });
    else {
      const bounce = Math.sin(t * 21) * 2.4 * s + Math.sin(t * 7) * 1.1 * s, wheelie = Math.max(0, 1 - Math.abs(t - 0.75) / 0.5) * 0.16;
      this.drawMotorbikeAndRider(g, x, roadY + bounce, s * 1.18, night, golden, dt, wheelie, e.fish > 0);
    }
  }
  /** Miệng cống hoặc biển đường mòn vừa chui ra, trôi dần về phía sau. */
  private drawDoor(g: OffscreenCanvasRenderingContext2D, kind: Getaway['kind'], x: number, y: number, s: number, night: number) {
    const lit = (c: [number, number, number]) => rgba(mixRgb(c, [16, 20, 24], 0.35 + night * 0.4));
    if (kind === 'duct') {
      g.fillStyle = lit([150, 146, 136]); g.fillRect(x - 100 * s, y - 128 * s, 130 * s, 132 * s); g.fillStyle = lit([176, 172, 160]); g.fillRect(x - 106 * s, y - 136 * s, 142 * s, 10 * s);
      g.fillStyle = '#050708'; g.beginPath(); g.arc(x - 34 * s, y - 52 * s, 50 * s, 0, Math.PI * 2); g.fill(); g.strokeStyle = lit([190, 186, 174]); g.lineWidth = 7 * s; g.stroke();
    } else {
      g.strokeStyle = lit([132, 110, 82]); g.lineWidth = 8 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 120 * s); g.stroke();
      g.fillStyle = lit([198, 174, 128]); g.fillRect(x - 44 * s, y - 122 * s, 104 * s, 28 * s); g.fillStyle = '#2a2018'; g.font = `700 ${Math.round(15 * s)}px "Segoe UI", sans-serif`; g.textAlign = 'center'; g.fillText('RA LỘ →', x + 8 * s, y - 103 * s);
    }
  }
  /** Người chạy nhìn ngang. `y` là mặt đất dưới chân. */
  private drawRunner(g: OffscreenCanvasRenderingContext2D, x: number, y: number, s: number, ph: number, cloth: string, o: { torch?: number; sack?: boolean; hat?: boolean; night: number }) {
    const up = Math.abs(Math.cos(ph)) * 7 * s, hipX = x, hipY = y - 50 * s - up, shX = x + 15 * s, shY = hipY - 38 * s;
    g.fillStyle = 'rgba(0,0,0,0.42)'; g.beginPath(); g.ellipse(x, y + 3 * s, 32 * s, 5 * s, 0, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round';
    const limb = (ax: number, ay: number, a: number, l1: number, bend: number, l2: number, w: number, col: string) => {
      const kx = ax + Math.sin(a) * l1 * s, ky = ay + Math.cos(a) * l1 * s, fx = kx + Math.sin(a + bend) * l2 * s, fy = ky + Math.cos(a + bend) * l2 * s;
      g.strokeStyle = col; g.lineWidth = w * s; g.beginPath(); g.moveTo(ax, ay); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke(); return [fx, fy] as const;
    };
    const leg = (p: number, col: string) => { const a = Math.sin(p) * 0.95 + 0.12; const [fx, fy] = limb(hipX, hipY, a, 27, -0.25 - Math.max(0, Math.cos(p)) * 1.35, 27, 10, col); g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 9 * s, fy + 1 * s); g.lineWidth = 7 * s; g.stroke(); };
    leg(ph + Math.PI, '#28333a');
    if (!o.sack) limb(shX, shY, Math.sin(ph) * 0.9, 20, 1.3, 18, 7.5, '#28333a');
    leg(ph, '#34424b');
    g.strokeStyle = cloth; g.lineWidth = 19 * s; g.beginPath(); g.moveTo(hipX, hipY - 2 * s); g.lineTo(shX - 1 * s, shY + 5 * s); g.stroke();
    if (o.sack) { g.fillStyle = rgba(mixRgb([176, 160, 120], [34, 38, 44], o.night * 0.6)); g.beginPath(); g.ellipse(shX - 26 * s, shY + 10 * s + up * 0.4, 25 * s, 18 * s, 0.6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#6f6448'; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(shX - 6 * s, shY - 2 * s); g.lineTo(shX + 8 * s, shY + 4 * s); g.stroke(); }
    const hx = shX + 7 * s, hy = shY - 17 * s;
    g.fillStyle = '#8a6a52'; g.beginPath(); g.arc(hx, hy, 9.5 * s, 0, Math.PI * 2); g.fill();
    if (o.hat) { g.fillStyle = '#c2ab74'; g.beginPath(); g.moveTo(hx - 20 * s, hy - 2 * s); g.lineTo(hx + 1 * s, hy - 19 * s); g.lineTo(hx + 21 * s, hy - 1 * s); g.closePath(); g.fill(); }
    else { g.fillStyle = '#26404f'; g.beginPath(); g.arc(hx, hy - 1.5 * s, 10.5 * s, Math.PI, 0); g.fill(); g.fillRect(hx, hy - 3 * s, 17 * s, 3.5 * s); }
    if (o.torch === undefined) { limb(shX, shY, o.sack ? 0.9 : -Math.sin(ph) * 0.9, 18, 1.5, 16, 7.5, cloth); return; }
    const [tx, ty] = limb(shX, shY, 1.15, 20, 0.45, 18, 7.5, cloth), a = o.torch + Math.sin(ph * 0.5) * 0.05, L = 330 * s, k = 0.2 + o.night * 0.4;
    const b = g.createRadialGradient(tx, ty, 4 * s, tx, ty, L); b.addColorStop(0, `rgba(255,244,205,${k.toFixed(2)})`); b.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = b; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(a - 0.15) * L, ty + Math.sin(a - 0.15) * L); g.lineTo(tx + Math.cos(a + 0.15) * L, ty + Math.sin(a + 0.15) * L); g.closePath(); g.fill();
    g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(tx, ty, 4 * s, 0, Math.PI * 2); g.fill();
  }
  /** Thuyền ba lá có người quen cầm lái, mình ngồi thụp phía trước. */
  private drawBoat(g: OffscreenCanvasRenderingContext2D, x: number, y: number, s: number, sack: boolean, night: number) {
    const t = this.elapsed, tilt = -0.05 + Math.sin(t * 2.6) * 0.015;
    g.strokeStyle = `rgba(225,238,245,${(0.5 - night * 0.2).toFixed(2)})`; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const u = (t * 1.5 + i / 7) % 1; g.lineWidth = (3.4 - 2.6 * u) * s; g.beginPath(); g.moveTo(x - (92 + u * 250) * s, y + (6 + u * 13) * s); g.lineTo(x - (118 + u * 300) * s, y + (7 + u * 15) * s); g.stroke(); }
    g.save(); g.translate(x, y); g.rotate(tilt);
    g.strokeStyle = '#30383c'; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(-84 * s, -26 * s); g.lineTo(-108 * s, 9 * s); g.stroke();
    g.fillStyle = '#23292c'; g.fillRect(-98 * s, -36 * s, 20 * s, 15 * s);
    if (sack) { g.fillStyle = rgba(mixRgb([176, 160, 120], [34, 38, 44], night * 0.6)); g.beginPath(); g.ellipse(-4 * s, -17 * s, 24 * s, 15 * s, 0, 0, Math.PI * 2); g.fill(); }
    const man = (px: number, lean: number, cloth: string, crouch: number) => {
      const hx = px + lean * 34 * s, hy = (-62 + crouch) * s;
      g.strokeStyle = cloth; g.lineWidth = 18 * s; g.beginPath(); g.moveTo(px, -13 * s); g.lineTo(hx, hy + 17 * s); g.stroke();
      g.fillStyle = '#8a6a52'; g.beginPath(); g.arc(hx + 3 * s, hy, 9.5 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c2ab74'; g.beginPath(); g.moveTo(hx - 18 * s, hy - 2 * s); g.lineTo(hx + 3 * s, hy - 19 * s); g.lineTo(hx + 24 * s, hy - 1 * s); g.closePath(); g.fill(); return [hx, hy] as const;
    };
    const [ax, ay] = man(-54 * s, 0.1, '#3a4a50', 0); g.strokeStyle = '#32424a'; g.lineWidth = 7 * s; g.beginPath(); g.moveTo(ax, ay + 20 * s); g.lineTo(-84 * s, -30 * s); g.stroke();
    man(42 * s, 0.35, '#5a4a39', 14);
    g.fillStyle = '#4c3a2a'; g.beginPath(); g.moveTo(-92 * s, -18 * s); g.quadraticCurveTo(0, -6 * s, 108 * s, -27 * s); g.quadraticCurveTo(82 * s, 11 * s, 48 * s, 12 * s); g.lineTo(-74 * s, 12 * s); g.closePath(); g.fill();
    g.strokeStyle = rgba(night > 0.55 ? [120, 145, 175] : [205, 165, 110], 0.7); g.lineWidth = 2.4 * s; g.beginPath(); g.moveTo(-92 * s, -18 * s); g.quadraticCurveTo(0, -6 * s, 108 * s, -27 * s); g.stroke();
    g.restore();
  }

  private draw(dt: number) {
    const g = this.g;
    const W = this.g.canvas.width, H = this.g.canvas.height;
    const s = Math.min(W / 1280, H / 720);
    const biome = this.info.biome;
    const hr = this.info.timeOfDay;
    const night = hr < 5.2 || hr > 19.2 ? 1 : hr < 6.4 ? 1 - (hr - 5.2) / 1.2 : hr > 17.8 ? (hr - 17.8) / 1.4 : 0;
    const dusk = Math.max(0, 1 - Math.abs(hr - 17.4) / 1.8) + Math.max(0, 1 - Math.abs(hr - 6.0) / 1.5);
    const golden = Math.min(1, dusk);

    const baseTop = hexRgb(biome.skyTopHex);
    const baseHor = hexRgb(biome.skyHorizonHex);
    const skyTop = mixRgb(mixRgb(baseTop, [52, 66, 108], golden * 0.55), [9, 16, 34], night);
    const skyHor = mixRgb(mixRgb(baseHor, [242, 152, 86], golden * 0.8), [24, 38, 58], night);
    const waterCol = mixRgb(parseHex(this.info.map.waterTintHex), [16, 28, 42], night * 0.72);
    const foliageCol = mixRgb(hexRgb(biome.foliageHex), [14, 24, 22], night * 0.76);
    const bankCol = mixRgb(hexRgb(biome.bankHex), [18, 22, 20], night * 0.76);

    const horY = H * 0.56;
    const roadTopY = H * 0.69;
    const roadBotY = H * 0.89;

    // 1. Bầu trời + Mặt trời / Trăng + Sao
    const skyGrad = g.createLinearGradient(0, 0, 0, horY);
    skyGrad.addColorStop(0, rgba(skyTop));
    skyGrad.addColorStop(1, rgba(skyHor));
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, W, horY + 4);

    // Đĩa mặt trời / trăng có hào quang
    const sunX = W * 0.74 - this.elapsed * 6 * s;
    const sunY = horY - H * (0.14 + (1 - golden) * 0.16);
    const glowR = 170 * s;
    const glow = g.createRadialGradient(sunX, sunY, 4 * s, sunX, sunY, glowR);
    if (night > 0.55) {
      glow.addColorStop(0, 'rgba(225,238,255,0.85)');
      glow.addColorStop(0.2, 'rgba(150,185,235,0.28)');
      glow.addColorStop(1, 'rgba(150,185,235,0)');
    } else {
      glow.addColorStop(0, golden > 0.3 ? 'rgba(255,220,155,0.95)' : 'rgba(255,248,228,0.92)');
      glow.addColorStop(0.22, golden > 0.3 ? 'rgba(255,152,78,0.42)' : 'rgba(255,235,195,0.26)');
      glow.addColorStop(1, 'rgba(255,160,80,0)');
    }
    g.fillStyle = glow;
    g.fillRect(sunX - glowR, sunY - glowR, glowR * 2, glowR * 2);

    // Mây nhiều tầng mềm mại có viền nắng ấm
    const cloudCol = mixRgb([240, 245, 250], [255, 202, 148], golden * 0.72);
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 320 - this.distScroll * 0.045) % (W + 420) + W + 420) % (W + 420) - 210;
      const cy = H * (0.16 + (i % 3) * 0.085);
      const cw = (120 + (i % 3) * 45) * s, ch = (26 + (i % 2) * 12) * s;
      for (const [ox, oy, rx, ry, al] of [[-0.35, 0.1, 0.65, 0.8, 0.18], [0, -0.15, 0.85, 1.0, 0.24], [0.38, 0.12, 0.6, 0.75, 0.17]] as const) {
        const cg = g.createRadialGradient(cx + cw * ox, cy + ch * oy, 2, cx + cw * ox, cy + ch * oy, cw * rx);
        cg.addColorStop(0, rgba(cloudCol, (night > 0.6 ? 0.14 : 0.34) * al * 3));
        cg.addColorStop(1, rgba(cloudCol, 0));
        g.fillStyle = cg;
        g.beginPath(); g.ellipse(cx + cw * ox, cy + ch * oy, cw * rx, ch * ry * 1.4, 0, 0, Math.PI * 2); g.fill();
      }
    }

    // 2. Hai tầng núi / Đảo đá vôi / Đường chân trời xa mờ sương theo vùng sinh thái
    const isKarst = this.info.map.biomeId === 'TropicalCoralReef';
    const isUrban = this.info.map.biomeId === 'UrbanHarbor';
    const isArctic = this.info.map.biomeId === 'ArcticIceTundra';
    const drawRidge = (speedK: number, baseH: number, amp: number, col: [number, number, number], seed: number) => {
      g.fillStyle = rgba(col);
      g.beginPath();
      g.moveTo(0, horY + 4);
      const step = 36 * s;
      const off = (this.distScroll * speedK) % (step * 32);
      for (let x = -step * 2; x <= W + step * 2; x += step) {
        const k = Math.floor((x + off) / step) + seed;
        const h = isUrban
          ? (baseH + Math.abs(Math.sin(k * 1.9)) * amp) * s
          : isKarst
            ? (Math.sin(k * 0.7) > 0.08 ? baseH + Math.abs(Math.cos(k * 1.1)) * amp * 1.35 : 6) * s
            : (baseH + Math.sin(k * 0.38) * amp * 0.55 + Math.cos(k * 0.85) * amp * 0.45 + Math.sin(k * 1.7) * amp * 0.18) * s;
        g.lineTo(x - (off % step), horY - Math.max(4 * s, h));
      }
      g.lineTo(W + step, horY + 4);
      g.closePath();
      g.fill();
    };
    drawRidge(0.055, 42, 58, mixRgb(mixRgb(foliageCol, skyHor, 0.68), [20, 30, 44], night * 0.5), 3);
    drawRidge(0.11, 22, 40, mixRgb(mixRgb(foliageCol, skyHor, 0.42), [14, 22, 34], night * 0.6), 19);

    // Sương mù mỏng sát mặt hồ tạo chiều sâu điện ảnh
    const mist = g.createLinearGradient(0, horY - 46 * s, 0, horY + 24 * s);
    mist.addColorStop(0, rgba(skyHor, 0));
    mist.addColorStop(0.55, rgba(skyHor, night > 0.6 ? 0.18 : 0.34));
    mist.addColorStop(1, rgba(skyHor, 0));
    g.fillStyle = mist;
    g.fillRect(0, horY - 46 * s, W, 70 * s);

    // 3. Mặt hồ lấp lánh hiện ra dần dọc bên đường khi xe chạy tới gần bờ câu
    const lakeGrad = g.createLinearGradient(0, horY, 0, roadTopY);
    lakeGrad.addColorStop(0, rgba(mixRgb(waterCol, skyHor, 0.35)));
    lakeGrad.addColorStop(1, rgba(waterCol));
    g.fillStyle = lakeGrad;
    g.fillRect(0, horY, W, roadTopY - horY + 4);

    // Vệt nắng lấp lánh trên mặt hồ
    g.fillStyle = rgba(night > 0.55 ? [175, 205, 245] : golden > 0.3 ? [255, 198, 128] : [255, 250, 232], 0.36);
    for (let i = 0; i < 16; i++) {
      const ry = horY + (i / 16) * (roadTopY - horY);
      const rw = (18 + i * 7.5) * s;
      const rx = sunX + Math.sin(this.elapsed * 3.2 + i * 1.7) * 16 * s - rw * 0.5;
      g.fillRect(rx, ry, rw, 2 * s);
    }

    // 4. Rặng cây ven hồ chi tiết (dừa quạt tán, tán lá nhiều cụm, hoặc thông tầng)
    const farSpan = W + 280;
    const isTropical = this.info.map.biomeId === 'SEAsiaMekong' || this.info.map.biomeId === 'TropicalCoralReef' || this.info.map.biomeId === 'AmazonCongo' || this.info.map.biomeId === 'MangroveEstuary';
    for (const tr of this.info.escape?.kind === 'boat' ? [] : this.farTrees) { // thuyền ra giữa hồ thì không có cây che
      const tx = ((tr.x - this.distScroll * 0.34) % farSpan + farSpan) % farSpan - 120;
      const ty = roadTopY - 4 * s;
      const th = tr.h * s * (isArctic ? 0.85 : 1.08);
      const tw = tr.w * s;
      const darkLeaf = mixRgb(foliageCol, [8, 14, 10], 0.45);
      const litLeaf = mixRgb(foliageCol, golden > 0.3 ? [195, 165, 92] : [130, 165, 95], 0.25 * (1 - night));
      if (isTropical && tr.kind === 0) {
        // Cây dừa nghiêng với 6 tàu lá cong mềm
        const topX = tx + (tr.seed > 5 ? 16 : -12) * s, topY = ty - th;
        g.strokeStyle = rgba(mixRgb([78, 62, 46], [18, 18, 22], night * 0.72), 0.94);
        g.lineWidth = 4.6 * s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + (topX - tx) * 0.3, ty - th * 0.55, topX, topY); g.stroke();
        g.strokeStyle = rgba(darkLeaf, 0.94); g.lineWidth = 3.2 * s;
        for (let f = 0; f < 6; f++) {
          const ang = -Math.PI * 0.92 + (f / 5) * Math.PI * 1.15 + (tr.seed * 0.04);
          const len = (26 + (f % 2) * 10) * s;
          g.beginPath(); g.moveTo(topX, topY);
          g.quadraticCurveTo(topX + Math.cos(ang) * len * 0.65, topY + Math.sin(ang) * len * 0.45 - 6 * s, topX + Math.cos(ang) * len, topY + Math.sin(ang) * len + 10 * s);
          g.stroke();
        }
      } else if (isTropical) {
        // Tán cây lá rộng nhiều cụm hữu cơ (không còn hình tròn đơn điệu)
        g.strokeStyle = rgba(mixRgb([68, 54, 42], [16, 16, 20], night * 0.72), 0.92);
        g.lineWidth = 5 * s;
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 2 * s, ty - th * 0.68); g.stroke();
        const cx = tx + 2 * s, cy = ty - th * 0.78;
        g.fillStyle = rgba(darkLeaf, 0.94);
        for (const [ox, oy, rr] of [[-0.42, 0.14, 0.44], [0.42, 0.16, 0.42], [0, -0.18, 0.52], [-0.2, -0.04, 0.48], [0.22, -0.02, 0.46]] as const) {
          g.beginPath(); g.arc(cx + tw * ox, cy + tw * oy, tw * rr, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = rgba(litLeaf, 0.48);
        g.beginPath(); g.arc(cx + tw * 0.18, cy - tw * 0.18, tw * 0.34, 0, Math.PI * 2); g.fill();
      } else {
        // Cây thông nhiều tầng
        g.fillStyle = rgba(darkLeaf, 0.94);
        for (let k = 0; k < 3; k++) {
          const y0 = ty - th * (0.22 + k * 0.25), top = ty - th * (0.62 + k * 0.2), half = tw * (0.56 - k * 0.13);
          g.beginPath(); g.moveTo(tx, top); g.lineTo(tx - half, y0); g.lineTo(tx + half, y0); g.closePath(); g.fill();
        }
      }
    }

    // 5. Dải bờ sẫm ngược sáng + Mặt đường nhựa ướt phản chiếu ánh trời & đèn pha
    g.fillStyle = rgba(mixRgb(bankCol, [8, 12, 11], 0.72));
    g.fillRect(0, roadTopY - 8 * s, W, 16 * s);
    const roadGrad = g.createLinearGradient(0, roadTopY, 0, H);
    roadGrad.addColorStop(0, rgba(mixRgb(skyHor, [18, 22, 26], 0.74)));
    roadGrad.addColorStop(0.45, rgba(mixRgb(isArctic ? [125, 142, 158] : [30, 34, 38], [10, 14, 18], night * 0.65)));
    roadGrad.addColorStop(1, rgba([9, 13, 15], 1));
    g.fillStyle = roadGrad;
    g.fillRect(0, roadTopY, W, H - roadTopY);

    // Ánh trời phản chiếu dọc mặt đường ướt
    const roadSheen = g.createRadialGradient(sunX, roadTopY + (roadBotY - roadTopY) * 0.4, 10 * s, sunX, roadTopY + (roadBotY - roadTopY) * 0.4, 240 * s);
    roadSheen.addColorStop(0, rgba(night > 0.55 ? [140, 175, 220] : golden > 0.3 ? [255, 175, 95] : [220, 232, 240], 0.22));
    roadSheen.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = roadSheen;
    g.fillRect(0, roadTopY, W, roadBotY - roadTopY);

    // Vạch đường mềm mại trôi nhanh
    const dashSpan = 140 * s;
    const dashOff = (this.distScroll * 1.18) % dashSpan;
    g.fillStyle = rgba([230, 220, 185], 0.26);
    for (let x = -dashSpan; x < W + dashSpan; x += dashSpan) {
      g.fillRect(x - dashOff, (roadTopY + roadBotY) * 0.495, 58 * s, 3 * s);
    }
    // Cột mốc ven đường (tối ngược sáng + phản quang cam nhẹ)
    const postSpan = W + 240;
    for (const p of this.posts) {
      const px = ((p - this.distScroll * 0.92) % postSpan + postSpan) % postSpan - 80;
      g.fillStyle = 'rgba(20,25,28,0.85)';
      g.fillRect(px, roadTopY - 20 * s, 5.5 * s, 22 * s);
      g.fillStyle = 'rgba(240,110,65,0.82)';
      g.fillRect(px, roadTopY - 19 * s, 5.5 * s, 4 * s);
    }

    // 6. Vẽ chiếc xe máy + Cần thủ cầm lái + Bao cần câu cột sau yên!
    if (this.info.escape) this.drawEscape(g, this.info.escape, W, s, roadTopY, roadBotY, horY, night, golden, dt);
    else {
    const bikeX = W * (0.35 + (this.finishing ? this.finishT * 0.08 : Math.sin(this.elapsed * 0.9) * 0.015));
    const bounce = Math.sin(this.elapsed * 19) * 2.2 * s * this.speed01 + Math.sin(this.elapsed * 7) * 1.1 * s;
    const bikeY = roadTopY + (roadBotY - roadTopY) * 0.50 + bounce;
    this.drawMotorbikeAndRider(g, bikeX, bikeY, s * 1.18, night, golden, dt);
    }

    // 7. Hàng cây tiền cảnh lướt nhanh tạo cảm giác tốc độ (motion-blurred silhouettes)
    const nearSpan = W + 520;
    for (const tr of this.nearTrees) {
      const tx = ((tr.x - this.distScroll * 1.68) % nearSpan + nearSpan) % nearSpan - 220;
      g.fillStyle = rgba(mixRgb(foliageCol, [6, 10, 8], 0.72), 0.34);
      g.beginPath();
      g.ellipse(tx, H * 0.95, tr.w * 1.15 * s, tr.h * 0.42 * s, 0, 0, Math.PI * 2);
      g.fill();
    }

    // 8. Mưa rơi chéo theo tốc độ xe (nếu bản đồ đang mưa)
    if (this.info.rain01 > 0.08) {
      g.strokeStyle = `rgba(210,232,245,${(0.28 + this.info.rain01 * 0.38).toFixed(2)})`;
      g.lineWidth = 1.3 * s;
      g.beginPath();
      for (const rd of this.rainDrops) {
        rd.x = (rd.x - dt * (0.55 + this.speed01 * 0.65) + 1) % 1;
        rd.y = (rd.y + dt * 1.45) % 1;
        const rx = rd.x * W, ry = rd.y * H;
        g.moveTo(rx, ry);
        g.lineTo(rx - rd.l * (0.5 + this.speed01 * 0.6) * s, ry + rd.l * s);
      }
      g.stroke();
    }

    // 9. Vệt gió tốc độ nhẹ + Vignette điện ảnh
    if (this.speed01 > 0.35) {
      g.strokeStyle = `rgba(255,255,255,${((this.speed01 - 0.35) * 0.14).toFixed(3)})`;
      g.lineWidth = 1.2 * s;
      for (let i = 0; i < 6; i++) {
        const sx = ((i * 270 - this.distScroll * 2.1) % (W + 200) + W + 200) % (W + 200) - 100;
        const sy = H * (0.28 + (i * 0.11) % 0.46);
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - (45 + this.speed01 * 65) * s, sy); g.stroke();
      }
    }
    const vig = g.createRadialGradient(W * 0.5, H * 0.5, H * 0.25, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,10,12,0.48)');
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
  }

  private drawMotorbikeAndRider(g: OffscreenCanvasRenderingContext2D, bx: number, by: number, s: number, night: number, golden: number, dt: number, wheelie = 0, sack = false) {
    // Sinh bụi đường & khói ống pô sau bánh xe
    if (this.speed01 > 0.08 && Math.random() < 0.75) {
      this.dust.push({
        x: bx - 54 * s, y: by + 10 * s + (Math.random() - 0.5) * 6 * s,
        vx: -(120 + this.speed01 * 210) * s, vy: -(12 + Math.random() * 26) * s,
        r: (4 + Math.random() * 5) * s, a: 0.42, dark: Math.random() < 0.45
      });
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += 16 * s * dt; p.a -= 0.72 * dt;
      if (p.a <= 0) { this.dust.splice(i, 1); continue; }
      g.fillStyle = p.dark ? `rgba(175,165,148,${p.a.toFixed(3)})` : `rgba(218,224,228,${(p.a * 0.65).toFixed(3)})`;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }

    // Bóng xe dưới mặt đường + phản chiếu vệt sáng đèn pha trên mặt nhựa ướt
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.ellipse(bx + 2 * s, by + 23 * s, 72 * s, 10 * s, 0, 0, Math.PI * 2);
    g.fill();
    const beamA = Math.min(0.75, 0.22 + night * 0.48 + golden * 0.24);
    const beam = g.createLinearGradient(bx + 54 * s, by - 28 * s, bx + 460 * s, by + 22 * s);
    beam.addColorStop(0, `rgba(255,238,185,${beamA.toFixed(3)})`);
    beam.addColorStop(0.45, `rgba(255,215,140,${(beamA * 0.34).toFixed(3)})`);
    beam.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(bx + 52 * s, by - 31 * s);
    g.lineTo(bx + 470 * s, by - 64 * s);
    g.lineTo(bx + 470 * s, by + 34 * s);
    g.lineTo(bx + 52 * s, by - 19 * s);
    g.closePath();
    g.fill();
    // Hào quang đèn hậu đỏ hắt xuống mặt đường phía sau
    const tailG = g.createRadialGradient(bx - 56 * s, by - 18 * s, 2 * s, bx - 56 * s, by - 10 * s, 44 * s);
    tailG.addColorStop(0, `rgba(255,68,45,${(this.finishing ? 0.55 : 0.28).toFixed(2)})`);
    tailG.addColorStop(1, 'rgba(255,40,20,0)');
    g.fillStyle = tailG;
    g.fillRect(bx - 100 * s, by - 58 * s, 88 * s, 88 * s);

    g.save();
    g.translate(bx, by);
    g.rotate(this.finishing ? 0.045 * Math.sin(Math.min(1, this.finishT / 0.8) * Math.PI) : -0.02 * this.speed01);
    if (wheelie) { g.translate(-44 * s, 0); g.rotate(-wheelie); g.translate(44 * s, 0); } // bốc đầu lúc rồ ga
    if (sack) { g.fillStyle = rgba(mixRgb([176, 160, 120], [34, 38, 44], night * 0.6)); g.beginPath(); g.ellipse(-56 * s, -47 * s, 26 * s, 17 * s, -0.25, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#6f6448'; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(-66 * s, -60 * s); g.lineTo(-50 * s, -31 * s); g.stroke(); }

    const drawWheel = (wx: number, wy: number) => {
      g.fillStyle = '#0f1215';
      g.beginPath(); g.arc(wx, wy, 22 * s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#5a636a'; g.lineWidth = 2.6 * s;
      g.beginPath(); g.arc(wx, wy, 14 * s, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(180,192,202,0.45)'; g.lineWidth = 1.2 * s;
      for (let k = 0; k < 8; k++) {
        const a = this.wheelAngle + (k * Math.PI) / 4;
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + Math.cos(a) * 14 * s, wy + Math.sin(a) * 14 * s); g.stroke();
      }
      g.fillStyle = '#9aa3aa';
      g.beginPath(); g.arc(wx, wy, 3.8 * s, 0, Math.PI * 2); g.fill();
    };
    drawWheel(-44 * s, 0);
    drawWheel(48 * s, 0);

    // Ống pô & phuộc kim loại sẫm ánh thép
    g.strokeStyle = '#7c858c'; g.lineWidth = 4.8 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8 * s, 3 * s); g.lineTo(-56 * s, -4 * s); g.stroke();
    g.strokeStyle = '#6c767e'; g.lineWidth = 4 * s;
    g.beginPath(); g.moveTo(48 * s, 0); g.lineTo(31 * s, -42 * s); g.stroke();

    // Khung xe ngược sáng tông trầm điện ảnh (đỏ rượu sẫm + viền ánh sáng phía trên)
    g.fillStyle = '#5d211a';
    g.beginPath();
    g.moveTo(-54 * s, -22 * s); g.lineTo(-14 * s, -22 * s); g.lineTo(14 * s, -12 * s);
    g.lineTo(36 * s, -34 * s); g.lineTo(44 * s, -24 * s); g.lineTo(22 * s, 2 * s); g.lineTo(-22 * s, 2 * s);
    g.closePath();
    g.fill();
    g.fillStyle = '#14181b';
    g.beginPath(); g.roundRect(-48 * s, -30 * s, 44 * s, 10 * s, 4 * s); g.fill();

    // Thùng đồ câu & bó cần câu ngược sáng rung theo gió
    g.fillStyle = '#1d2a24';
    g.fillRect(-58 * s, -41 * s, 20 * s, 16 * s);
    g.strokeStyle = 'rgba(242,198,90,0.45)'; g.lineWidth = 1.2 * s;
    g.strokeRect(-58 * s, -41 * s, 20 * s, 16 * s);
    const tipVib = Math.sin(this.elapsed * 24) * 3.5 * s * this.speed01;
    g.strokeStyle = '#141a1e'; g.lineWidth = 2.6 * s;
    g.beginPath(); g.moveTo(-46 * s, -34 * s); g.quadraticCurveTo(-82 * s, -60 * s, -118 * s, -72 * s + tipVib); g.stroke();
    g.strokeStyle = 'rgba(240,120,70,0.75)'; g.lineWidth = 1.5 * s;
    g.beginPath(); g.moveTo(-48 * s, -36 * s); g.quadraticCurveTo(-78 * s, -52 * s, -108 * s, -60 * s - tipVib * 0.7); g.stroke();

    // Đèn pha & đèn hậu rực sáng
    g.fillStyle = '#fff6d6';
    g.beginPath(); g.arc(44 * s, -30 * s, 5.2 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = this.finishing ? '#ff3b28' : '#e03524';
    g.beginPath(); g.arc(-55 * s, -23 * s, 3.6 * s, 0, Math.PI * 2); g.fill();

    // Bóng dáng cần thủ ngược sáng điện ảnh (tông tối sang trọng + viền sáng nắng/trăng trên mũ & lưng)
    g.strokeStyle = '#1a1d20'; g.lineWidth = 10 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-14 * s, -28 * s); g.lineTo(6 * s, -14 * s); g.lineTo(2 * s, 6 * s); g.stroke();
    g.strokeStyle = '#262b28'; g.lineWidth = 17 * s;
    g.beginPath(); g.moveTo(-14 * s, -30 * s); g.lineTo(2 * s, -64 * s); g.stroke();
    const flap = Math.sin(this.elapsed * 22) * 3 * s * this.speed01;
    g.fillStyle = '#1c211f';
    g.beginPath(); g.moveTo(-18 * s, -48 * s); g.lineTo(-32 * s, -38 * s + flap); g.lineTo(-22 * s, -30 * s); g.closePath(); g.fill();
    g.strokeStyle = '#1d2623'; g.lineWidth = 7.5 * s;
    g.beginPath(); g.moveTo(2 * s, -60 * s); g.lineTo(18 * s, -47 * s); g.lineTo(31 * s, -41 * s); g.stroke();
    // Đầu & nón bảo hiểm có viền sáng điện ảnh
    g.fillStyle = '#23282e';
    g.beginPath(); g.arc(8 * s, -77 * s, 11.5 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = night > 0.55 ? 'rgba(175,205,245,0.45)' : 'rgba(255,215,150,0.65)';
    g.lineWidth = 1.6 * s;
    g.beginPath(); g.arc(8 * s, -77 * s, 11.5 * s, -Math.PI * 0.65, Math.PI * 0.1); g.stroke();
    g.fillStyle = '#5f879c';
    g.fillRect(14 * s, -81 * s, 7 * s, 4.5 * s);

    g.restore();
  }
}
