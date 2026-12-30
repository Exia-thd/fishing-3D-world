export type Shore = 'lap' | 'stream' | 'sea';
export type BgmMood = 'lobby' | 'day' | 'night' | 'chase' | 'none';
type Bed = Shore | 'frogs' | 'dawn' | 'cicada';
const BEDS: Bed[] = ['lap', 'stream', 'sea', 'frogs', 'dawn', 'cicada'];
const BGM_FILE: Record<Exclude<BgmMood, 'none'>, string> = {
  lobby: './assets/audio/bgm_lobby.mp3',
  day: './assets/audio/bgm_day.mp3',
  night: './assets/audio/bgm_night.mp3',
  chase: './assets/audio/bgm_chase.mp3'
};
const SPLASHES = ['splash1', 'splash3', 'splash4', 'splash5', 'splash6'], PLOPS = ['splash2', 'splash7'];

/** Nền thiên nhiên và tiếng nước là bản thu thật; tiếng máy, dây, bước chân, cảnh báo tạo bằng Web Audio. Bản thu chưa nạp xong thì dùng tiếng tổng hợp. */
export class FishingAudioSynth {
  private clips = new Map<string, AudioBuffer>();
  private beds = new Map<Bed, GainNode>();
  private shore: Shore = 'lap';
  private lastSplash = '';
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.8;
  private musicVol = 0.5;
  private bgm = new Map<Exclude<BgmMood, 'none'>, { el: HTMLAudioElement; vol: number }>();
  private bgmReady = false;
  private dcOsc: OscillatorNode | null = null;
  private dcGain: GainNode | null = null;
  private water: GainNode | null = null;
  private wind: GainNode | null = null;
  private rainHi: GainNode | null = null;
  private rainLo: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private dragTickAccum = 0;
  private warnT = 0;
  private birdT = 3;
  private stepT = 0;

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }
  public setMusicVolume(v: number) {
    this.musicVol = Math.max(0, Math.min(1, v));
  }

  /** Nhạc nền thích ứng theo ngữ cảnh (sảnh / câu ban ngày / câu đêm / rượt đuổi & cá khủng), chuyển âm mượt bằng crossfade. */
  public updateMusic(dt: number, mood: BgmMood, duck = 1) {
    if (typeof Audio === 'undefined') return;
    const cap = this.volume * this.musicVol * 0.52 * Math.max(0, Math.min(1, duck));
    if (mood !== 'none' && cap > 0.004 && !this.bgm.has(mood)) {
      const el = new Audio(BGM_FILE[mood]);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.bgm.set(mood, { el, vol: 0 });
    }
    const rate = Math.min(1, dt * 0.85);
    for (const [k, item] of this.bgm) {
      const target = k === mood ? cap : 0;
      if (target > 0.004 && item.el.paused && (this.bgmReady || this.ctx)) {
        void item.el.play().catch(() => {});
      }
      item.vol += (target - item.vol) * rate;
      if (item.vol < 0.002 && target === 0) {
        item.vol = 0;
        if (!item.el.paused) item.el.pause();
      }
      item.el.volume = Math.max(0, Math.min(1, item.vol));
    }
  }

  public unlock() {
    this.bgmReady = true;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.dcOsc = c.createOscillator();
    this.dcOsc.type = 'sawtooth';
    this.dcGain = c.createGain();
    this.dcGain.gain.value = 0;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 2400;
    this.dcOsc.connect(f); f.connect(this.dcGain); this.dcGain.connect(this.master);
    this.dcOsc.start();
    this.water = this.bed(420, 0.9, 0.17);
    this.wind = this.bed(240, 0.5, 0.07);
    this.rainHi = this.bed(5200, 0.35, 0.11); this.rainLo = this.bed(900, 0.4, 0.05);
    void this.loadClips();
  }

  public setShore(s: Shore) { this.shore = s; }

  private async loadClips() {
    await Promise.all([...BEDS, ...SPLASHES, ...PLOPS].map(async k => {
      try {
        const r = await fetch(`./assets/audio/${k}.webm`);
        if (!r.ok) return;
        const b = await this.ctx!.decodeAudioData(await r.arrayBuffer());
        this.clips.set(k, b);
        if ((BEDS as string[]).includes(k)) this.startBed(k as Bed, b);
      } catch { /* thiếu bản thu thì vẫn còn tiếng tổng hợp */ }
    }));
  }
  /** Trộn đuôi vào đầu bản thu để lặp mà không nghe thấy chỗ nối. */
  private startBed(k: Bed, b: AudioBuffer) {
    const c = this.ctx!, x = Math.floor(b.sampleRate * 1.6), n = b.length - x, o = c.createBuffer(b.numberOfChannels, n, b.sampleRate);
    for (let ch = 0; ch < b.numberOfChannels; ch++) {
      const s = b.getChannelData(ch), d = o.getChannelData(ch);
      d.set(s.subarray(0, n));
      for (let i = 0; i < x; i++) { const u = i / x; d[i] = s[i] * Math.sqrt(u) + s[n + i] * Math.sqrt(1 - u); }
    }
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = o; src.loop = true; g.gain.value = 0;
    src.connect(g); g.connect(this.master!); src.start(0, Math.random() * o.duration);
    this.beds.set(k, g);
  }
  private clip(k: string, vol: number, rate: number): boolean {
    const b = this.clips.get(k);
    if (!b || !this.ctx || !this.master) return false;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g); g.connect(this.master); s.start();
    return true;
  }
  private pick(l: string[]) { let k = l[Math.floor(Math.random() * l.length)]; if (k === this.lastSplash) k = l[(l.indexOf(k) + 1) % l.length]; return (this.lastSplash = k); }

  /** Một lớp nhiễu nền lọc qua bandpass, cường độ dập dềnh chậm. */
  private bed(freq: number, q: number, lfoHz: number): GainNode {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), sw = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    s.buffer = this.noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0; sw.gain.value = 0.7; lfo.frequency.value = lfoHz; lg.gain.value = 0.3;
    lfo.connect(lg); lg.connect(sw.gain); s.connect(f); f.connect(sw); sw.connect(g); g.connect(this.master!);
    s.start(); lfo.start();
    return g;
  }

  private tone(type: OscillatorType, f0: number, f1: number, vol: number, at: number, dur: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private burst(vol: number, f0: number, f1: number, dur: number) {
    if (!this.ctx || !this.master || !this.noise) return;
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 2, dur + 0.05);
  }

  public updateAmbience(dt: number, wave: number, windMps: number, night01: number, life01: number, hush: boolean, hour: number, warm: boolean) {
    if (!this.ctx || !this.water || !this.wind) return;
    if (hush) life01 = 0; // Ếch, dế, chim nín bặt khi có người tới gần: nghe thấy im là biết bảo vệ ở đâu đó.
    const t = this.ctx.currentTime;
    const near = (h: number, w: number) => Math.max(0, 1 - Math.abs(hour - h) / w), real = this.beds.has(this.shore);
    this.water.gain.setTargetAtTime((real ? 0.25 : 1) * (0.05 + Math.min(0.24, wave * 1.1)), t, 0.6);
    this.wind.gain.setTargetAtTime(Math.min(0.12, 0.012 * windMps), t, 0.8);
    for (const [k, g] of this.beds) {
      const v = k === this.shore ? 0.16 + Math.min(0.34, wave * 1.3)
        : k === 'frogs' ? (warm ? 0.42 * night01 * life01 : 0)
        : k === 'cicada' ? (warm ? 0.13 * near(13, 4) * life01 : 0)
        : k === 'dawn' ? 0.4 * Math.max(near(6.5, 3.5), near(17, 2.5) * 0.7, 0.12 * (1 - night01)) * life01 : 0;
      g.gain.setTargetAtTime(v, t, hush ? 0.25 : 1.4);
    }
    this.birdT -= dt;
    if (this.birdT > 0 || life01 <= 0) return;
    if (night01 > 0.5) {
      if (this.beds.has('frogs') && warm) { this.birdT = 2; return; }
      this.birdT = 0.45 + Math.random() * 1.5;
      for (let i = 0; i < 4; i++) this.tone('sine', 4300, 4200, 0.008 * life01, i * 0.045, 0.03);
    } else if (this.beds.has('dawn')) this.birdT = 5;
    else {
      this.birdT = 2.2 + Math.random() * 6;
      const f = 2100 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone('sine', f * (1 + Math.random() * 0.25), f * (0.85 + Math.random() * 0.4), 0.014 * life01, i * (0.09 + Math.random() * 0.05), 0.075);
    }
  }
  /** Mưa rào rào, càng to càng dày; giông thì có sấm. */
  public updateRain(rain01: number) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.rainHi?.gain.setTargetAtTime(0.2 * rain01, t, 0.6); this.rainLo?.gain.setTargetAtTime(0.16 * rain01 * rain01, t, 0.8);
  }
  public playThunder(delay: number, near01: number) {
    if (!this.ctx || !this.master || !this.noise) return; const c = this.ctx, t0 = c.currentTime + delay, v = 0.22 + 0.5 * near01;
    for (const [at, k, dur, cut] of [[0, 1, 0.5 + near01 * 0.5, 300 + 1500 * near01], [0.25, 0.8, 1.7, 220], [0.9, 0.55, 2.6, 130]] as const) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = t0 + at; s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.6; f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(60, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * k, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    }
  }
  public playZap() { this.tone('sawtooth', 1800, 60, 0.12, 0, 0.35); this.burst(0.14, 5200, 400, 0.18); }
  public playHiss() { this.burst(0.2, 6000, 900, 1.6); }
  /** Giọng gọi vọng lại từ xa. */
  public playVoice() { for (const [at, f] of [[0, 330], [0.24, 410], [0.7, 300], [0.94, 370]] as const) { this.tone('sawtooth', f, f * 0.82, 0.035, at, 0.2); this.tone('triangle', f * 2.1, f * 1.7, 0.03, at, 0.18); } }
  public updateSteps(dt: number, speed: number, crouch: boolean) {
    if (speed < 0.4) { this.stepT = 0.1; return; }
    this.stepT -= dt * (0.9 + speed * 0.42);
    if (this.stepT <= 0) { this.stepT = 0.62; this.burst(crouch ? 0.02 : 0.05, 700, 160, 0.09); }
  }
  /** Tiếng mái dầm gỗ khuấy nước êm ái khi chèo xuồng. */
  public playPaddle(fast = false) {
    if (!this.ctx || !this.master) return;
    this.burst(fast ? 0.095 : 0.06, fast ? 950 : 720, 210, fast ? 0.28 : 0.34);
    this.tone('sine', fast ? 145 : 120, 72, fast ? 0.032 : 0.02, 0.02, 0.16);
  }

  public updateDcWhine(pitch01: number) {
    if (!this.ctx || !this.dcOsc || !this.dcGain) return;
    const now = this.ctx.currentTime;
    if (pitch01 > 0.05) this.dcOsc.frequency.setTargetAtTime(1400 + pitch01 * 2100, now, 0.03);
    this.dcGain.gain.setTargetAtTime(pitch01 > 0.05 ? 0.03 * pitch01 : 0, now, 0.04);
  }
  /** Máy nhả dây kêu tạch tạch theo tốc độ dây chạy ra. */
  public updateDrag(dt: number, lineOutMps: number) {
    if (lineOutMps < 0.25) return;
    this.dragTickAccum += dt * Math.min(34, 7 + lineOutMps * 8);
    if (this.dragTickAccum >= 1) { this.dragTickAccum %= 1; this.tone('triangle', 1850 + Math.random() * 250, 1700, 0.045, 0, 0.024); }
  }
  /** load01 = lực căng / sức chịu của dây. Càng gần đứt kêu càng gấp. */
  public updateTensionWarning(dt: number, load01: number) {
    if (load01 < 0.78) { this.warnT = 0; return; }
    this.warnT -= dt;
    if (this.warnT > 0) return;
    this.warnT = Math.max(0.09, 0.42 - (load01 - 0.78) * 1.4);
    this.tone('square', 620 + load01 * 260, 560 + load01 * 260, 0.03, 0, 0.055);
  }

  // ───── Bên truy đuổi ─────
  private hum: { o: OscillatorNode[]; g: GainNode; p: StereoPannerNode; f: BiquadFilterNode }[] = [];
  private beatT = 0;
  /** Tiếng rè của drone và tiếng máy ca nô: nghe được từ xa, lệch trái phải theo hướng. */
  private engine(i: number, freqs: number[], type: OscillatorType, cut: number) {
    if (this.hum[i] || !this.ctx) return this.hum[i]; const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = cut;
    const o = freqs.map(q => { const s = c.createOscillator(); s.type = type; s.frequency.value = q; s.connect(f); s.start(); return s; }); f.connect(g); g.connect(p); p.connect(this.master!); return (this.hum[i] = { o, g, p, f });
  }
  public updatePursuit(dt: number, drone: { d: number; pan: number } | null, boat: { d: number; pan: number; v: number } | null, chase: boolean, near: number) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const a = this.engine(0, [182, 187, 366], 'sawtooth', 1500), b = this.engine(1, [58, 61, 117], 'sawtooth', 420);
    if (a) { a.g.gain.setTargetAtTime(drone ? 0.05 * Math.pow(Math.max(0, 1 - drone.d / 75), 1.6) : 0, t, 0.15); if (drone) { a.p.pan.setTargetAtTime(drone.pan * 0.8, t, 0.1); a.o[0].frequency.setTargetAtTime(182 + Math.sin(t * 5) * 5, t, 0.05); a.f.frequency.setTargetAtTime(700 + 1500 * Math.max(0, 1 - drone.d / 60), t, 0.2); } }
    if (b) { b.g.gain.setTargetAtTime(boat ? 0.13 * Math.pow(Math.max(0, 1 - boat.d / 130), 1.5) : 0, t, 0.2); if (boat) { b.p.pan.setTargetAtTime(boat.pan * 0.8, t, 0.1); const k = 0.8 + boat.v * 0.09; b.o[0].frequency.setTargetAtTime(58 * k, t, 0.2); b.o[1].frequency.setTargetAtTime(61 * k, t, 0.2); b.o[2].frequency.setTargetAtTime(117 * k, t, 0.2); } }
    if (chase) { this.beatT -= dt; if (this.beatT <= 0) { this.beatT = near < 10 ? 0.44 : near < 25 ? 0.6 : 0.8; const v = near < 25 ? 0.2 : 0.12; this.tone('sine', 72, 42, v, 0, 0.13); this.tone('sine', 62, 38, v * 0.7, 0.16, 0.14); } } else this.beatT = 0;
  }
  /** Tiếng máy xe số 4 thì + tiếng gió lướt trong cảnh chạy xe tới hồ câu. */
  public updateBike(speed01: number, rev: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.engine(2, [44, 88, 132], 'sawtooth', 360);
    if (m) {
      const on = speed01 > 0.01;
      m.g.gain.setTargetAtTime(on ? 0.055 + rev * 0.05 : 0, t, on ? 0.08 : 0.16);
      if (on) {
        const k = 0.78 + rev * 1.15;
        m.o[0].frequency.setTargetAtTime(44 * k, t, 0.07);
        m.o[1].frequency.setTargetAtTime(88 * k, t, 0.07);
        m.o[2].frequency.setTargetAtTime(132 * k, t, 0.07);
        m.f.frequency.setTargetAtTime(240 + rev * 560, t, 0.09);
      }
    }
    if (this.wind) this.wind.gain.setTargetAtTime(speed01 > 0.01 ? 0.03 + speed01 * 0.11 : 0, t, 0.15);
  }
  public playWhistle() { for (const at of [0, 0.42]) for (let i = 0; i < 6; i++) this.tone('sine', 2650 + (i % 2) * 190, 2700, 0.07, at + i * 0.045, 0.06); }
  public playRadio() { this.burst(0.06, 3400, 1800, 0.12); for (let i = 0; i < 7; i++) this.tone('square', 320 + Math.random() * 240, 300 + Math.random() * 160, 0.012, 0.14 + i * 0.1, 0.07); this.tone('sine', 1500, 1500, 0.03, 0.92, 0.08); }
  public playGrab() { this.burst(0.2, 900, 140, 0.22); this.tone('triangle', 150, 60, 0.2, 0, 0.2); }
  public playFree() { this.burst(0.16, 1800, 300, 0.2); this.tone('triangle', 240, 480, 0.08, 0, 0.18); }
  /** Vải áo bị giật: sột soạt ngắn, mỗi lần một cao độ. */
  public playTug() { const k = 0.85 + Math.random() * 0.4; this.burst(0.13, 2400 * k, 500, 0.11); this.tone('triangle', 130 * k, 80, 0.09, 0, 0.09); }
  public playFall() { this.burst(0.26, 520, 70, 0.3); this.tone('sine', 95, 38, 0.24, 0.05, 0.22); }
  public playThrow() { this.burst(0.06, 900, 2200, 0.16); }
  public playPick() { this.burst(0.08, 1300, 500, 0.08); this.tone('triangle', 260, 180, 0.05, 0.02, 0.06); }

  public silence() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [this.dcGain, this.water, this.wind, this.rainHi, this.rainLo, ...this.beds.values(), ...this.hum.map(h => h.g)]) g?.gain.setTargetAtTime(0, t, 0.1);
  }
  public playSplash(intensity = 1) {
    const big = Math.min(1.8, intensity);
    if (this.clip(this.pick(intensity < 0.55 ? PLOPS : SPLASHES), Math.min(0.75, 0.16 + 0.34 * big), (intensity < 0.55 ? 1.25 : 1.3 - 0.24 * big) * (0.94 + Math.random() * 0.12))) return;
    this.burst(Math.min(0.22, 0.12 * intensity), 1500, 220, 0.24 + 0.1 * intensity); }
  public playTwitch(surface: boolean) { this.burst(surface ? 0.07 : 0.025, surface ? 1100 : 600, 240, surface ? 0.13 : 0.08); if (surface) this.clip(this.pick(PLOPS), 0.22, 1.5 + Math.random() * 0.25); }
  /** Nước xoáy khi cá áp sát mồi. */
  public playSwirl(v = 1) { this.burst(0.09 * v, 420, 120, 0.5); }
  public playHookset() { this.burst(0.1, 2600, 900, 0.07); this.tone('triangle', 190, 70, 0.16, 0, 0.16); }
  /** Tiếng báo trước: sắp chạy = nước cuộn trầm, sắp lắc đầu = dây rung lách cách, sắp đổi hướng = dây rít nhẹ. */
  public playTell(kind: 'run' | 'turn' | 'shake') {
    if (kind === 'run') { this.burst(0.15, 260, 700, 0.55); this.tone('sine', 90, 150, 0.09, 0, 0.5); }
    else if (kind === 'shake') for (let i = 0; i < 5; i++) this.tone('triangle', 520, 380, 0.06, i * 0.09, 0.05);
    else this.tone('sine', 640, 900, 0.02, 0, 0.35);
  }
  public playNibble() { this.tone('sine', 420, 300, 0.05, 0, 0.07); }
  public playBite() { this.tone('sine', 760, 1180, 0.13, 0, 0.12); this.tone('sine', 760, 1180, 0.13, 0.15, 0.14); }
  public playCounterSurgeAlert() { this.tone('sine', 880, 1320, 0.11, 0, 0.18); }
  public playSnap() { this.tone('square', 2400, 180, 0.12, 0, 0.09); this.burst(0.16, 3200, 500, 0.14); }
  public playCoin() { this.tone('triangle', 1318, 1318, 0.06, 0, 0.1); this.tone('triangle', 1760, 1760, 0.06, 0.08, 0.2); }
  public playCatchFanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('triangle', f, f, 0.09, i * 0.09, 0.32)); }
}
