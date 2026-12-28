import * as THREE from 'three';
import { characterOf } from '../character/characters';
import type { ActiveSkill, Character } from '../character/characters';
import type { TripHost } from './trip';

interface Smoke { x: number; z: number; t: number; puffs: THREE.Sprite[] }
interface Wire { x: number; z: number; ry: number; t: number; obj: THREE.Object3D }
export const SMOKE_R = 6, SMOKE_SEC = 9, WIRE_SEC = 90, WIRE_HALF = 2;

/** Ảnh cụm khói mềm vẽ một lần bằng canvas. */
function puffTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 30 * Math.sqrt(i / 26), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, q = g.createRadialGradient(x, y, 0, x, y, 30);
    q.addColorStop(0, 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

/** Kỹ năng bấm G của từng nhân vật. Hồi chiêu dùng chung, nên đổi người giữa chừng không được dùng lại ngay. */
export class SkillKit {
  public cd = 0; public cdMax = 1;
  /** Giây còn tác dụng, để giao diện hiện. */
  public activeT = 0;
  /** Đang thấy vị trí người gác. */
  public revealT = 0;
  public smokes: Smoke[] = [];
  public wire: Wire | null = null;
  private tex: THREE.Texture | null = null;

  constructor(private h: TripHost) { h.guards.smokes = this.smokes; }
  public get who(): Character { return characterOf(this.h.angler.activeCharacterId); }

  /** Vào bản đồ mới: dọn khói, dây, trả lại kỹ năng. */
  public reset() {
    for (const s of this.smokes.splice(0)) this.dropSmoke(s);
    this.dropWire(); this.cd = this.activeT = this.revealT = 0; this.h.guards.disguiseT = this.h.guards.darkT = 0;
  }

  public tick(dt: number, pressed: Set<string>, canUse: boolean) {
    this.cd = Math.max(0, this.cd - dt); this.activeT = Math.max(0, this.activeT - dt); this.revealT = Math.max(0, this.revealT - dt);
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i]; s.t += dt;
      if (s.t > SMOKE_SEC) { this.dropSmoke(s); this.smokes.splice(i, 1); continue; }
      const grow = Math.min(1, s.t / 0.9), op = 0.62 * Math.min(1, s.t * 3) * Math.min(1, (SMOKE_SEC - s.t) / 2.2), lit = 0.16 + 0.62 * this.h.world.atmosphere.day01;
      s.puffs.forEach((p, k) => { const a = k * 2.4 + s.t * 0.12, r = SMOKE_R * 0.82 * Math.sqrt(k / s.puffs.length) * grow; p.position.set(s.x + Math.cos(a) * r, p.userData.y + 0.35 + (k % 3) * 0.95 * grow, s.z + Math.sin(a) * r); p.scale.setScalar((2.7 + (k % 4) * 0.5) * (0.5 + grow)); (p.material as THREE.SpriteMaterial).opacity = op; (p.material as THREE.SpriteMaterial).color.setRGB(lit, lit, lit * 1.03); (p.material as THREE.SpriteMaterial).rotation = k + s.t * 0.1; });
    }
    if (this.wire) this.tickWire(dt);
    if (pressed.has('KeyG')) { pressed.delete('KeyG'); if (canUse) this.use(); }
  }

  private use() {
    const w = this.who, a = this.h.angler;
    if (!w.active) { this.h.toast(`${w.skill} là kỹ năng có sẵn, khỏi phải bấm: ${w.say.charAt(0).toLowerCase()}${w.say.slice(1)}.`, 'info', 5); return; }
    if (this.cd > 0) { this.h.toast(`${w.skill} chưa hồi, đợi thêm ${Math.ceil(this.cd)} giây.`, 'info', 2); return; }
    if (a.hidden || a.frozen || a.showingCatch) return;
    if (this.RUN[w.active.id]()) { this.cd = this.cdMax = w.active.cd; a.shake(0.12); }
  }

  /** Trả về false là chưa dùng được, không mất lượt. */
  private RUN: Record<ActiveSkill, () => boolean> = {
    nuocrut: () => { const a = this.h.angler; a.stamina = Math.min(100, a.stamina + 40); a.exhausted = false; a.boostT = 6; a.boostK = 1.22; this.activeT = 6; this.h.sound('free'); return true; },
    anvung: () => {
      const { prog, angler: a } = this.h, l = prog.state.basket;
      if (!l.length) { this.h.toast('Giỏ trống, không có cá để ăn.', 'info'); return false; }
      const i = l.reduce((b, f, k) => (f.weightKg < l[b].weightKg ? k : b), 0), f = l.splice(i, 1)[0]; prog.saveSettings();
      a.stamina = 100; a.exhausted = false; a.boostT = 10; a.boostK = 1.14; this.activeT = 10; this.h.sound('pick'); this.h.toast(`Ăn vội con cá ${f.weightKg.toFixed(1)} kg. Khoẻ hẳn!`, 'good'); return true;
    },
    giadang: () => {
      const { angler: a, guards, physics } = this.h;
      if (a.swimming || a.skiff) { this.h.toast('Lên bờ mới giả dạng được.', 'info'); return false; }
      if (guards.seenNow) { this.h.toast('Họ đang nhìn thẳng vào mình, giả dạng không kịp.', 'info'); return false; }
      if (physics.phase !== 'Idle') physics.resetToIdle(); a.rodStashed = true; guards.disguiseT = 12; this.activeT = 12; this.h.sound('pick'); this.h.toast('Đi thẳng lưng như người có việc. Đừng rút cần, đừng chạy, đừng tới sát họ.', 'good', 5); return true;
    },
    cupdien: () => {
      const { guards, angler } = this.h, p = angler.root.position, d = guards.drone, fly = d.flying && Math.hypot(d.pos.x - p.x, d.pos.z - p.z) < 60;
      if (!fly && guards.night01 < 0.3) { this.h.toast('Chưa có drone ở gần, mà ban ngày thì họ không cần đèn.', 'info'); return false; }
      if (fly) d.knock(75); guards.darkAt = { x: p.x, z: p.z }; guards.darkT = 12; this.activeT = 12; this.h.sound('zap'); this.h.toast(fly ? 'Drone mất điện, rơi rồi!' : 'Đèn pin quanh đây tắt hết.', 'good'); return true;
    },
    khoi: () => {
      this.tex ??= puffTexture(); const p = this.h.angler.root.position, puffs: THREE.Sprite[] = [];
      for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0 })); s.userData.y = p.y; s.renderOrder = 13; this.h.scene.add(s); puffs.push(s); }
      this.smokes.push({ x: p.x, z: p.z, t: 0, puffs }); this.activeT = SMOKE_SEC; this.h.sound('hiss'); return true;
    },
    bayday: () => {
      const { angler: a, world: W, scene } = this.h, p = a.root.position;
      if (a.swimming || a.skiff || p.y < 0) { this.h.toast('Phải có đất cứng mới căng dây được.', 'info'); return false; }
      this.dropWire(); const ry = a.root.rotation.y, g = W.buildProp(k => { for (const s of [-1, 1]) k.cyl('bark', 0.035, 0.03, 0.5, [s * WIRE_HALF, 0.2, 0], 0x8a7458); k.bar('metal', [-WIRE_HALF, 0.3, 0], [WIRE_HALF, 0.3, 0], 0.008, 0xd8dcd8); });
      g.position.copy(p); g.rotation.y = ry; scene.add(g); this.wire = { x: p.x, z: p.z, ry, t: 0, obj: g }; this.h.sound('pick'); this.h.toast('Đã căng dây. Dụ họ chạy qua đây.', 'good'); return true;
    },
    dotham: () => { this.revealT = this.activeT = 10; this.h.sound('radio'); return true; },
    xoa: () => {
      const n = this.h.guards.knock(this.h.angler.root.position, 3.5, 4.5);
      if (!n) { this.h.toast('Không có ai trong tầm tay.', 'info'); return false; }
      this.h.sound('free'); this.h.sound('fall'); this.h.angler.shake(0.6); this.h.toast(n > 1 ? `Xô ngã ${n} người, chạy!` : 'Xô ngã rồi, chạy!', 'good'); return true;
    },
    nhai: () => {
      const { angler: a, guards } = this.h, p = a.root.position, x = p.x + Math.sin(a.yaw) * 35, z = p.z + Math.cos(a.yaw) * 35, n = guards.decoy(x, z, 34);
      this.h.sound('voice'); this.h.toast(n ? `${n} người gác tưởng có ai đằng kia, đang chạy tới coi.` : 'Không ai ở gần đó để nghe.', n ? 'good' : 'info'); return true;
    }
  };

  private tickWire(dt: number) {
    const w = this.wire!, c = Math.cos(w.ry), s = Math.sin(w.ry); w.t += dt;
    for (const g of this.h.guards.guards) {
      if (g.stun > 0 || g.speed < 1) continue; const dx = g.root.position.x - w.x, dz = g.root.position.z - w.z;
      if (Math.abs(dx * c - dz * s) > WIRE_HALF + 0.2 || Math.abs(dx * s + dz * c) > 0.5) continue;
      this.h.guards.trip(g, 5); this.h.sound('fall'); this.h.toast('Có người vấp dây ngã rồi!', 'good'); this.dropWire(); return;
    }
    if (w.t > WIRE_SEC) this.dropWire();
  }
  private dropWire() { if (!this.wire) return; this.h.scene.remove(this.wire.obj); this.wire.obj.traverse(o => (o as THREE.Mesh).geometry?.dispose()); this.wire = null; }
  private dropSmoke(s: Smoke) { for (const p of s.puffs) { this.h.scene.remove(p); p.material.dispose(); } }
}
