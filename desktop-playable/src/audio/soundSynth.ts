/** Toàn bộ âm thanh tạo bằng Web Audio: tiếng máy, tiếng nước, nền gió/chim/dế và cảnh báo dây sắp đứt. */
export class FishingAudioSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.8;
  private dcOsc: OscillatorNode | null = null;
  private dcGain: GainNode | null = null;
  private water: GainNode | null = null;
  private wind: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private dragTickAccum = 0;
  private warnT = 0;
  private birdT = 3;
  private stepT = 0;

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  public unlock() {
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
  }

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

  public updateAmbience(dt: number, wave: number, windMps: number, night01: number, life01: number) {
    if (!this.ctx || !this.water || !this.wind) return;
    const t = this.ctx.currentTime;
    this.water.gain.setTargetAtTime(0.05 + Math.min(0.24, wave * 1.1), t, 0.6);
    this.wind.gain.setTargetAtTime(Math.min(0.12, 0.012 * windMps), t, 0.8);
    this.birdT -= dt;
    if (this.birdT > 0 || life01 <= 0) return;
    if (night01 > 0.5) {
      this.birdT = 0.45 + Math.random() * 1.5;
      for (let i = 0; i < 4; i++) this.tone('sine', 4300, 4200, 0.008 * life01, i * 0.045, 0.03);
    } else {
      this.birdT = 2.2 + Math.random() * 6;
      const f = 2100 + Math.random() * 1700, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) this.tone('sine', f * (1 + Math.random() * 0.25), f * (0.85 + Math.random() * 0.4), 0.014 * life01, i * (0.09 + Math.random() * 0.05), 0.075);
    }
  }
  public updateSteps(dt: number, speed: number, crouch: boolean) {
    if (speed < 0.4) { this.stepT = 0.1; return; }
    this.stepT -= dt * (0.9 + speed * 0.42);
    if (this.stepT <= 0) { this.stepT = 0.62; this.burst(crouch ? 0.02 : 0.05, 700, 160, 0.09); }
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

  public silence() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [this.dcGain, this.water, this.wind]) g?.gain.setTargetAtTime(0, t, 0.1);
  }
  public playSplash(intensity = 1) { this.burst(Math.min(0.22, 0.12 * intensity), 1500, 220, 0.24 + 0.1 * intensity); }
  public playNibble() { this.tone('sine', 420, 300, 0.05, 0, 0.07); }
  public playBite() { this.tone('sine', 760, 1180, 0.13, 0, 0.12); this.tone('sine', 760, 1180, 0.13, 0.15, 0.14); }
  public playCounterSurgeAlert() { this.tone('sine', 880, 1320, 0.11, 0, 0.18); }
  public playSnap() { this.tone('square', 2400, 180, 0.12, 0, 0.09); this.burst(0.16, 3200, 500, 0.14); }
  public playCoin() { this.tone('triangle', 1318, 1318, 0.06, 0, 0.1); this.tone('triangle', 1760, 1760, 0.06, 0.08, 0.2); }
  public playCatchFanfare() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone('triangle', f, f, 0.09, i * 0.09, 0.32)); }
}
