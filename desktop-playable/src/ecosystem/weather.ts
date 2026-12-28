import * as THREE from 'three';
import { MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import { climateOf, hearMult, pickSky, sightMult, Sky, SKY } from './skyPlan';

export class EcoWeatherEngine {
  public timeOfDay = 6.6;
  public surfaceTempC = 27.5;
  public thermoclineDepthM = 7.5;
  public deepTempC = 17.0;
  public salinityPPT = 0.2;
  public turbidity01 = 0.30;
  public barometricHpa = 1011.2;
  public baroTrend3h = -2.1;
  public frontPhase: 'PreFrontFalling' | 'StableFair' | 'PostFrontHighClear' | 'ActiveStormFront' = 'PreFrontFalling';
  public tidalStage: 'Incoming' | 'Outgoing' | 'SlackHigh' | 'SlackLow' = 'Incoming';
  public solunarMult = 1.32;
  public windWorld = new THREE.Vector3(1.8, 0, -4.2);
  public cloudCover01 = 0.38;
  public lightIntensity01 = 0.78;

  // ───── Thời tiết ─────
  public sky: Sky = 'clear';
  public rain01 = 0; public fog01 = 0; public snow01 = 0;
  /** Đất ướt cỡ nào: ướt nhanh, khô chậm. */
  public wet01 = 0;
  /** Chớp đang loé, tắt dần trong nửa giây. */
  public flash01 = 0;
  /** Giữ nguyên một kiểu trời (dùng khi kiểm tra). */
  public locked = false;
  public onThunder?: (delaySec: number, near01: number) => void;
  private climate = climateOf('', '');
  private skyT = 0; private boltT = 6;
  public get hear() { return hearMult(this.rain01, this.windWorld.length()); }
  public get sight() { return sightMult(this.rain01, this.fog01, this.snow01, this.flash01); }
  /** Đổi trời. `now`: nhảy thẳng tới nơi, dùng lúc màn che đang phủ. */
  public setSky(s: Sky, now = false) {
    this.sky = s; this.skyT = 110 + Math.random() * 130; if (!now) return;
    const t = SKY[s]; this.cloudCover01 = t.cloud; this.rain01 = t.rain; this.fog01 = t.fog; this.snow01 = t.snow; this.wet01 = t.rain > 0 ? 1 : 0; this.flash01 = 0; this.windWorld.set(0.3, 0, -1).normalize().multiplyScalar(t.wind);
  }
  private tickSky(dt: number) {
    if ((this.skyT -= dt) <= 0 && !this.locked) this.setSky(pickSky(this.climate, this.sky));
    const t = SKY[this.sky], go = (v: number, to: number, r: number) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), r * dt);
    this.cloudCover01 = go(this.cloudCover01, t.cloud, 0.045);
    // Mây kéo tới trước rồi mưa mới rơi; tạnh mưa thì mây tan sau.
    this.rain01 = go(this.rain01, this.cloudCover01 > 0.72 ? t.rain : 0, 0.05); this.snow01 = go(this.snow01, t.snow, 0.05); this.fog01 = go(this.fog01, t.fog, 0.035);
    this.wet01 = this.rain01 > 0.1 ? Math.min(1, this.wet01 + dt * 0.06 * (0.5 + this.rain01)) : Math.max(0, this.wet01 - dt * 0.009);
    this.flash01 = Math.max(0, this.flash01 - dt * 2.4);
    if (this.sky === 'storm' && this.rain01 > 0.6 && (this.boltT -= dt) <= 0) { this.boltT = 7 + Math.random() * 13; const near = Math.random(); this.flash01 = 0.55 + 0.45 * near; this.onThunder?.(0.3 + (1 - near) * 2.6, near); }
  }

  public configureForMap(map: MapManifestRecord) {
    this.surfaceTempC = map.baseWaterTempC;
    this.deepTempC = Math.max(3.5, map.baseWaterTempC - 9.5);
    this.thermoclineDepthM = map.baseWaterTempC > 22 ? 7.5 : map.baseWaterTempC > 14 ? 10.5 : 15;
    this.salinityPPT = map.salinityPPT;
    this.climate = climateOf(map.mapId, map.biomeId); if (!this.locked) this.setSky(pickSky(this.climate, null), true);
    this.turbidity01 = map.salinityPPT > 30 ? 0.14 : map.salinityPPT > 2 ? 0.42 : 0.28;
  }

  public get sunElevationDeg(): number {
    return Math.sin(((this.timeOfDay - 6) / 12) * Math.PI) * 72;
  }

  public tick(dt: number, elapsedSec: number) {
    this.timeOfDay = (this.timeOfDay + (dt * 0.45) / 60) % 24;
    const wave = Math.sin(elapsedSec * 0.012);
    this.baroTrend3h += (wave * 2.6 - this.baroTrend3h) * dt * 0.05;
    this.barometricHpa = Math.max(990, Math.min(1032, this.barometricHpa + this.baroTrend3h * 0.002 * dt));

    this.tickSky(dt);
    this.frontPhase = this.sky === 'storm' ? 'ActiveStormFront' : this.sky === 'rain' || this.sky === 'cloudy' ? 'PreFrontFalling' : this.baroTrend3h > 1.4 ? 'PostFrontHighClear' : 'StableFair';

    const sun = Math.max(0, Math.sin((this.sunElevationDeg * Math.PI) / 180));
    this.lightIntensity01 = Math.max(0.05, Math.sqrt(sun) * (1 - this.cloudCover01 * 0.45));

    const tgtWind = SKY[this.sky].wind;
    const desWind = new THREE.Vector3(Math.sin(elapsedSec * 0.03) * 0.55, 0, -1).normalize().multiplyScalar(tgtWind);
    this.windWorld.lerp(desWind, dt * 0.12);

    const tidePhase = (this.timeOfDay / 12.42) * Math.PI * 2;
    const tv = Math.cos(tidePhase);
    this.tidalStage = Math.abs(tv) < 0.18 ? (Math.sin(tidePhase) >= 0 ? 'SlackHigh' : 'SlackLow') : tv > 0 ? 'Incoming' : 'Outgoing';

    const dawnDusk = Math.abs(this.timeOfDay - 6.2) < 1.6 || Math.abs(this.timeOfDay - 18) < 1.6 ? 0.3 : 0;
    this.solunarMult = 1.0 + dawnDusk + (Math.sin(this.timeOfDay * 0.52) > 0.4 ? 0.25 : 0);
  }

  public sampleTempC(depthM: number): number {
    const t = 1 / (1 + Math.exp(-(Math.max(0, depthM) - this.thermoclineDepthM) * 0.95));
    return this.surfaceTempC + (this.deepTempC - this.surfaceTempC) * t;
  }

  public sampleDO(depthM: number): number {
    const temp = this.sampleTempC(depthM);
    const sat = 12.2 - 5.0 * Math.max(0, Math.min(1, (temp - 4) / 28));
    const preDawn = Math.exp(-Math.pow((this.timeOfDay - 5.2) / 1.8, 2)) * 1.2;
    const deepDrop = depthM > this.thermoclineDepthM ? Math.min(3.0, (depthM - this.thermoclineDepthM) * 0.25) : 0;
    return Math.max(2.0, Math.min(14, sat - preDawn - deepDrop + this.windWorld.length() * 0.08));
  }

  public sampleCurrentXZ(pos: THREE.Vector3): THREE.Vector2 {
    const tf = this.salinityPPT > 0.5
      ? (this.tidalStage === 'Incoming' ? 1 : this.tidalStage === 'Outgoing' ? -1 : 0.15)
      : 0.72;
    return new THREE.Vector2(0.5 * tf, Math.sin(pos.x * 0.03 + pos.z * 0.02) * 0.24 * tf);
  }

  public activityMultiplier(sp: SpeciesRecord, depthM: number): number {
    const temp = this.sampleTempC(depthM);
    const doMg = this.sampleDO(depthM);
    const tOk = temp >= sp.tempMinC && temp <= sp.tempMaxC ? 1 : Math.max(0.3, 1 - Math.min(Math.abs(temp - sp.tempMinC), Math.abs(temp - sp.tempMaxC)) * 0.09);
    const doOk = doMg >= sp.minDO ? 1 : Math.max(0.35, doMg / Math.max(1, sp.minDO));
    const front = this.frontPhase === 'ActiveStormFront' ? 1.12 : this.frontPhase === 'PreFrontFalling' ? 1.22 + 0.2 * this.rain01 : this.frontPhase === 'PostFrontHighClear' && sp.hasSwimBladder ? 0.78 : 1.05;
    return Math.max(0.2, Math.min(2.3, tOk * doOk * front * this.solunarMult));
  }
}
