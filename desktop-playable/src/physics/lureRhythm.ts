/**
 * Nhịp rê mồi. Ghi lại vài giây thao tác gần nhất rồi chấm xem giống nhịp nào.
 * Có cách rê sai: giật dồn dập làm mọi loài cá sợ, để yên quá lâu thì cá chán dần.
 */
export type Rhythm = 'steady' | 'stopgo' | 'hop' | 'pop' | 'still';
export const RHYTHM_VI: Record<Rhythm, string> = {
  steady: 'thu đều tay, không giật', stopgo: 'thu một đoạn rồi dừng', hop: 'nhấp một cái, chờ mồi chìm rồi nhấp tiếp',
  pop: 'nhấp mồi cách quãng cho nước bắn', still: 'để mồi nằm yên'
};

/** Kiểu đánh → nhịp ưa thích. Sáu kiểu cá nhân bốn nhịp, không viết riêng cho từng loài. */
const LIKES: Record<string, Rhythm> = {
  PelagicSprinter: 'steady', HeadshakeJumper: 'stopgo', Tailwalker: 'stopgo', CoverSnagger: 'pop', BottomRoller: 'hop', ReefDiver: 'hop'
};
const STILL_BAIT = new Set(['LiveBait', 'GroundbaitFeeder', 'SurfSinker']);
export const rhythmFor = (archetype: string, lureType: string): Rhythm => (STILL_BAIT.has(lureType) ? 'still' : LIKES[archetype] ?? 'stopgo');

const WINDOW = 3.6, STEP = 0.1, N = Math.round(WINDOW / STEP);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ramp = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const bump = (v: number, lo: number, mid0: number, mid1: number, hi: number) => Math.min(ramp(v, lo, mid0), 1 - ramp(v, mid1, hi));

export class LureMotion {
  private reel = new Uint8Array(N);
  private i = 0;
  private acc = 0;
  private filled = 0;
  private twitches: number[] = [];
  private t = 0;
  private reeling = false;
  /** Giây kể từ thao tác gần nhất. */
  public pauseSec = 0;

  public reset() { this.reel.fill(0); this.i = this.acc = this.filled = this.t = this.pauseSec = 0; this.twitches.length = 0; this.reeling = false; }
  public twitch() { this.twitches.push(this.t); this.pauseSec = 0; }

  public step(dt: number, reeling: boolean) {
    this.t += dt;
    this.reeling = reeling;
    this.pauseSec = reeling ? 0 : this.pauseSec + dt;
    this.acc += dt;
    while (this.acc >= STEP) { this.acc -= STEP; this.reel[this.i] = reeling ? 1 : 0; this.i = (this.i + 1) % N; this.filled = Math.min(N, this.filled + 1); }
    while (this.twitches.length && this.t - this.twitches[0] > WINDOW) this.twitches.shift();
  }

  /** Số lần giật mỗi giây, tính trên cả cửa sổ. */
  public get twitchRate() { return this.twitches.length / WINDOW; }
  /** Số lần giật trong `sec` giây vừa rồi. */
  public recentTwitches(sec: number) { let n = 0; for (const x of this.twitches) if (this.t - x <= sec) n++; return n; }
  private get reelFrac() { let n = 0; for (let k = 0; k < this.filled; k++) n += this.reel[k]; return this.filled ? n / this.filled : 0; }
  private get switches() {
    let n = 0;
    for (let k = 1; k < this.filled; k++) { const a = (this.i - k + N) % N, b = (this.i - k - 1 + N) % N; if (this.reel[a] !== this.reel[b]) n++; }
    return n;
  }
  /** 0 = bình thường, 1 = giật dồn dập làm cá sợ. */
  public get overwork01() { return ramp(Math.max(this.twitchRate, this.recentTwitches(1.5) / 1.5), 1.5, 2.4); }
  public get isIdle() { return this.pauseSec > 2.2 && this.twitches.length === 0; }
  public get isReeling() { return this.reeling; }

  /** 0..1: thao tác vừa rồi giống nhịp này tới đâu. */
  public score(k: Rhythm): number {
    const f = this.reelFrac, r = this.twitchRate, still = 1 - this.overwork01;
    let s = 0;
    if (k === 'steady') s = ramp(f, 0.4, 0.8) * (1 - ramp(r, 0.4, 1.2));
    else if (k === 'stopgo') s = bump(f, 0.1, 0.28, 0.72, 0.95) * ramp(this.switches, 0, 2) * (1 - ramp(r, 0.7, 1.4));
    else if (k === 'hop') s = bump(r, 0.1, 0.27, 0.85, 1.5) * (1 - ramp(f, 0.35, 0.8));
    else if (k === 'pop') s = bump(r, 0.2, 0.5, 1.2, 1.7) * (1 - ramp(f, 0.55, 0.95));
    else s = (1 - ramp(f, 0.1, 0.4)) * (1 - ramp(r, 0.25, 0.9));
    return clamp01(s) * still;
  }
}
