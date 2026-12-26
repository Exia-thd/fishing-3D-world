import * as THREE from 'three';
import { EcoWeatherEngine, TwoTierFishSystem } from '../ecosystem/ecosystem';

export type LiveScopeMode = 'Forward' | 'Down' | 'Perspective';

export class LiveScopeSonar {
  public mode: LiveScopeMode = 'Forward';
  public displayRangeM = 48;
  public maxDepthM = 20;
  public spotLock = false;
  public detectedFish = 0;

  public cycleMode() {
    this.mode = this.mode === 'Forward' ? 'Down' : this.mode === 'Down' ? 'Perspective' : 'Forward';
  }

  public adjustRange(delta: number, salinityPPT: number) {
    const maxR = salinityPPT > 15 ? 107 : 152;
    this.displayRangeM = Math.max(15, Math.min(maxR, this.displayRangeM + delta));
  }

  public render(
    ctx: CanvasRenderingContext2D,
    origin: THREE.Vector3,
    yawRad: number,
    lurePos: THREE.Vector3,
    lureWet: boolean,
    fishSys: TwoTierFishSystem,
    eco: EcoWeatherEngine,
    bedHeight: (x: number, z: number) => number
  ) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const maxR = Math.min(this.displayRangeM, eco.salinityPPT > 15 ? 107 : 152);

    // Dark marine MFD background + range/depth grid
    ctx.fillStyle = '#06111e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(42, 118, 156, 0.24)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const gx = (i / 6) * w;
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let j = 1; j < 5; j++) {
      const gy = (j / 5) * h;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    const fwdX = Math.sin(yawRad);
    const fwdZ = Math.cos(yawRad);
    const halfConeCos = Math.cos(((this.mode === 'Perspective' ? 62 : this.mode === 'Down' ? 30 : 24) * Math.PI) / 180);

    // 1. Real Underwater Bathymetry Contour
    ctx.beginPath();
    ctx.strokeStyle = '#3896cc';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 48; i++) {
      const frac = i / 48;
      const dist = frac * maxR;
      const by = bedHeight(origin.x + fwdX * dist, origin.z + fwdZ * dist);
      const depth = Math.max(0.1, -by);
      const px = frac * w;
      const py = Math.min(h - 2, (depth / this.maxDepthM) * h);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const project = (p: THREE.Vector3): { x: number; y: number } | null => {
      if (p.y > 0.25) return null;
      const dx = p.x - origin.x;
      const dz = p.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxR) return null;
      if (this.mode !== 'Down' && dist > 0.6) {
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        if (dot < halfConeCos) return null;
      }
      return {
        x: (dist / maxR) * w,
        y: Math.max(3, Math.min(h - 3, (-p.y / this.maxDepthM) * h))
      };
    };

    // 2. Real Submerged Snags / Coral Reefs
    ctx.fillStyle = '#e06924';
    for (const snag of fishSys.submergedSnags) {
      const pt = project(snag);
      if (!pt) continue;
      ctx.fillRect(pt.x - 3, pt.y - 4, 6, 8);
    }

    // 3. Real Tier-1 & Tier-2 Spatial Fish (Zero fake blips!)
    this.detectedFish = 0;
    for (const f of fishSys.ambientFish) {
      if (f.promoted) continue;
      const pt = project(f.pos);
      if (!pt) continue;
      this.detectedFish++;
      const r = Math.max(2.2, Math.min(5, f.lengthM * 3.2));
      const grad = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r + 1.5);
      grad.addColorStop(0, '#fff4a8');
      grad.addColorStop(0.55, '#ffb71c');
      grad.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r + 1.5, 0, Math.PI * 2); ctx.fill();
    }

    if (fishSys.hasHero) {
      const pt = project(fishSys.heroPos);
      if (pt) {
        this.detectedFish++;
        ctx.fillStyle = '#ff4b3e';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 4. Real Lure Return (Cyan ping)
    if (lureWet) {
      const lp = project(lurePos);
      if (lp) {
        ctx.fillStyle = '#52fff0';
        ctx.beginPath(); ctx.arc(lp.x, lp.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Depth & Range scale labels
    ctx.fillStyle = '#8ccbe8';
    ctx.font = '10px monospace';
    ctx.fillText(`0m`, 4, 11);
    ctx.fillText(`${Math.round(this.maxDepthM)}m`, 4, h - 4);
    ctx.fillText(`${Math.round(maxR)}m`, w - 30, 11);
  }
}
