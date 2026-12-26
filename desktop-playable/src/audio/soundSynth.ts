// Procedural Web Audio Synthesizer: DC Baitcaster Whine, Splash, Drag Clicker, Counter-Surge Bell & Catch Fanfare
export class FishingAudioSynth {
  private ctx: AudioContext | null = null;
  private dcOsc: OscillatorNode | null = null;
  private dcGain: GainNode | null = null;
  private dragTickAccum = 0;

  public unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.dcOsc = this.ctx.createOscillator();
      this.dcOsc.type = 'sawtooth';
      this.dcGain = this.ctx.createGain();
      this.dcGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2400;
      this.dcOsc.connect(filter);
      filter.connect(this.dcGain);
      this.dcGain.connect(this.ctx.destination);
      this.dcOsc.start();
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateDcWhine(pitch01: number) {
    if (!this.ctx || !this.dcOsc || !this.dcGain) return;
    const now = this.ctx.currentTime;
    if (pitch01 > 0.05) {
      this.dcOsc.frequency.setTargetAtTime(1400 + pitch01 * 2100, now, 0.03);
      this.dcGain.gain.setTargetAtTime(0.035 * pitch01, now, 0.03);
    } else {
      this.dcGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  public updateDragScream(dt: number, tensionKg: number, effectiveDragKg: number, isHooked: boolean) {
    if (!this.ctx || !isHooked || tensionKg < effectiveDragKg * 0.92) return;
    this.dragTickAccum += dt * (14 + tensionKg * 1.8);
    if (this.dragTickAccum >= 1) {
      this.dragTickAccum -= 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1850 + Math.random() * 250, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);
    }
  }

  public playSplash(intensity = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.22, 0.12 * intensity), now);
    src.connect(lp); lp.connect(gain); gain.connect(this.ctx.destination);
    src.start(now);
  }

  public playCounterSurgeAlert() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); osc.stop(now + 0.2);
  }

  public playCatchFanfare() {
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.09, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.32);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.09); osc.stop(now + idx * 0.09 + 0.35);
    });
  }
}
