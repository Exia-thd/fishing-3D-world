import * as THREE from 'three';
import type { NarakaAnglerController, Skiff } from '../character/anglerController';
import type { MapManifestRecord } from '../data/dataLoader';
import type { TwoTierFishSystem } from '../ecosystem/ecosystem';
import type { EcoWeatherEngine } from '../ecosystem/weather';
import type { FishingPhysicsEngine } from '../physics/fishingPhysics';
import { formatVnd, Progression } from '../progress/progression';
import type { BasketFish } from '../save/saveStore';
import type { PatrolGuardSystem } from '../stealth/patrolGuardSystem';
import type { EventKind, PlayerSense } from '../stealth/senses';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { baoCa, ExitKind, ExitSpot, HIDE_VI, HideSpot, racBo } from '../world/zones';
import { xuongBaLa } from '../world/kit';
import { SkillKit } from './skills';

export interface PanelButton { label: string; act: () => void; dim?: boolean }
export interface Panel { title: string; body: string; tone?: 'bad' | 'good' | 'plain'; buttons: PanelButton[] }
export interface TripHost {
  world: WorldSceneBuilder; angler: NarakaAnglerController; guards: PatrolGuardSystem; prog: Progression; physics: FishingPhysicsEngine; eco: EcoWeatherEngine; fish: TwoTierFishSystem; scene: THREE.Scene;
  mapId: () => string; toast: (m: string, k?: EventKind, sec?: number) => void; panel: (p: Panel) => void; sound: (k: 'coin' | 'grab' | 'free' | 'throw' | 'land' | 'pick' | 'tug' | 'fall' | 'zap' | 'hiss' | 'voice' | 'radio') => void;
  loadoutChanged: () => void; openMap: () => void; reload: () => void; /** Xếp lại người gác theo độ nóng mới mà không tải lại bản đồ. */ regroup: () => void;
  maps: MapManifestRecord[]; fishName: (id: string) => string; travel: (m: MapManifestRecord) => void;
  /** Tiếng xe nổ tại chỗ, 0 là tắt máy. */ engine: (rev: number) => void;
  /** Chiếu đoạn tẩu thoát, xong hoặc bấm bỏ qua thì trả về. */ clip: (c: GetawayInfo) => Promise<void>;
}
export interface GetawayInfo { kind: ExitKind; hunted: boolean; fish: number }
export interface Prompt { text: string; hold01: number }
interface Flying { m: THREE.Mesh; v: THREE.Vector3; t: number }

/** Giây thấy mình bị ghì xuống trước khi hiện bảng chọn. */
const HELD_SEC = 1.1;
const EXIT_SEC = 2.2, TRASH = 12;
/** Người gác thấy mình mà còn ở gần hơn chừng này mét thì chưa đi được; xa hơn thì vẫn đếm, nhưng chậm nửa. */
const TOO_CLOSE = 10;
const GOING: Record<ExitKind, string> = { moto: 'Đang nổ máy', boat: 'Đang xuống thuyền', path: 'Đang chuồn ra lộ', duct: 'Đang chui cống' };
const giay = (s: number) => `${Math.max(0.1, s).toFixed(1).replace('.', ',')} giây`;
const phut = (s: number) => (s < 60 ? `${Math.round(s)} giây` : `${Math.floor(s / 60)} phút ${Math.round(s % 60)} giây`);
const dist = (a: { x: number; z: number }, x: number, z: number) => Math.hypot(a.x - x, a.z - z);
const ROCK = new THREE.DodecahedronGeometry(0.09), ROCK_MAT = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.95 });

/** Một chuyến câu trộm: vào, câu, giấu, chạy, nấp, thoát. Lo mọi thứ bấm E quanh người chơi và cảnh bị tóm. */
export class Trip {
  public prompt: Prompt | null = null;
  /** Đang bị níu áo: đập E cho đủ trước khi hết giờ. */
  public mash: { left01: number; done01: number } | null = null;
  public skiffs: Skiff[] = [];
  public trash: { m: THREE.Object3D; x: number; z: number }[] = [];
  public trashTotal = 0;
  public heist: { targetKg: number } | null = null;
  /** Đã biết lối thoát nào bị canh (tận mắt thấy, hoặc nghe lỏm lúc đi lao động). */
  public knowsWatched = false;
  private group = new THREE.Group();
  private holdT = 0; private mashN = 0; private mashT = 0; private freed = 0; private rockT = 0; private spotted = false; private longest = 0;
  /** Đã bị giữ chặt: đếm nốt mấy nhịp rồi mới hiện bảng chọn. */
  private heldT = 0;
  private sackMesh: THREE.Object3D | null = null; private sackFish: BasketFish[] = [];
  private rocks: Flying[] = [];
  private sense: PlayerSense | null = null;

  /** Kỹ năng phím G của nhân vật. */
  public skill: SkillKit;
  private stillT = 0;
  /** Đã đếm được bao lâu ở lối thoát. Buông tay hay bị áp sát thì tụt dần chứ không mất sạch. */
  private exitT = 0; private exitAt: ExitSpot | null = null;
  private log = { sec: 0, chases: 0, caught0: 0, xp0: 0, lv0: 1 };

  constructor(private h: TripHost) {
    this.skill = new SkillKit(h);
    h.scene.add(this.group);
    const { guards, angler, prog } = h;
    guards.onChaseStart = () => { this.spotted = true; this.log.chases++; prog.setHunted(h.mapId()); };
    guards.onPlayerEscaped = sec => {
      this.longest = Math.max(this.longest, sec); prog.setHunted('');
      const xp = prog.escaped(); h.toast(`Cắt đuôi được rồi, họ tìm ${Math.round(sec)} giây không ra. +${xp} kinh nghiệm.`, 'good', 5);
      this.searchStash();
    };
    guards.onPlayerCaught = by => this.caught(by);
    guards.onSackTaken = () => { if (!this.sackMesh) return; h.toast(`Bảo vệ nhặt mất bao cá ${this.sackFish.length} con.`, 'warn'); this.clearSack(); };
    angler.onNoise = r => guards.noise(angler.root.position.x, angler.root.position.z, r);
  }

  /** Gọi mỗi khi vào bản đồ hoặc bắt đầu chuyến mới ở cùng chỗ. */
  public begin(freshMap: boolean) {
    const { world: W, prog } = this.h;
    this.freed = 0; this.spotted = false; this.longest = 0; this.mash = null; this.heldT = 0; this.prompt = null; this.holdT = 0; this.knowsWatched = prog.fx.intel >= 1;
    this.skill.reset(); this.stillT = 0; this.exitT = 0; this.offBike(); this.newLog();
    this.clearSack(); for (const r of this.rocks) this.h.scene.remove(r.m); this.rocks = [];
    this.h.angler.coldWater = W.biomeId === 'ArcticIceTundra' || W.biomeId === 'NordicFjord';
    if (freshMap) { for (const s of this.skiffs) this.discard(s.obj); this.skiffs = []; }
    if (!this.skiffs.length) this.skiffs = W.layout.boats.map((b, i) => {
      const obj = W.buildProp(k => xuongBaLa(k, [0x6a5238, 0x4f6a72, 0x7a4a36][i % 3], false), true);
      const restOar = W.buildProp(k => { k.bar('planks', [0.28, 0.27, -1.3], [0.42, 0.36, 1.0], 0.02, 0xb89a70); k.box('planks', 0.15, 0.02, 0.5, [0.25, 0.26, -1.5], 0xb89a70, [0.04, 0.05, 0]); }, false);
      restOar.name = 'restOar'; obj.add(restOar);
      this.group.add(obj);
      return { obj, x: b.x, z: b.z, ry: b.ry, v: 0 };
    });
    else this.skiffs.forEach((s, i) => { const b = W.layout.boats[i]; if (b && s !== this.h.angler.skiff) Object.assign(s, { x: b.x, z: b.z, ry: b.ry, v: 0 }); });
    W.movers = this.skiffs;
    for (const t of this.trash) this.discard(t.m); this.trash = []; this.trashTotal = 0; this.heist = null;
    if (prog.state.penalty === 'labour') this.setupLabour();
    else if (prog.state.penalty === 'heist') this.setupHeist();
  }
  private newLog() { const p = this.h.prog; this.log = { sec: 0, chases: 0, caught0: p.state.totalCaught, xp0: p.totalXp, lv0: p.state.level }; }
  private offBike() { if (this.exitAt) this.h.engine(0); this.exitAt = null; this.h.angler.leaveBike(); }
  private setupLabour() {
    const W = this.h.world, S = W.spawnPoint, reach = W.nav.flood([W.nav.nearest(S.x, S.z)]), cells: number[] = [];
    for (let k = 0; k < reach.length; k++) if (reach[k] >= 0) { const p = W.nav.at(k), d = dist(p, S.x, S.z); if (d > 5 && d < 62 && W.sampleTerrainHeight(p.x, p.z) < 1.9) cells.push(k); }
    const pick: { x: number; z: number }[] = [];
    for (let i = 0; i < 400 && pick.length < TRASH && cells.length; i++) { const p = W.nav.at(cells[Math.floor(Math.random() * cells.length)]); if (pick.every(q => dist(q, p.x, p.z) > (i > 200 ? 2 : 7))) pick.push(p); }
    pick.forEach((p, i) => { const m = W.buildProp(racBo(i)); m.position.set(p.x, W.sampleSurfaceWithRocks(p.x, p.z), p.z); m.rotation.y = i; this.group.add(m); this.trash.push({ m, x: p.x, z: p.z }); });
    this.trashTotal = this.trash.length; this.h.angler.rodStashed = true; this.h.guards.stand(1e9);
  }
  private setupHeist() {
    const w = this.h.fish.ambientFish.map(f => f.weightKg).sort((a, b) => a - b);
    this.heist = { targetKg: Math.max(2, Math.min(12, Math.round((w[Math.floor(w.length * 0.6)] ?? 5) * 2) / 2)) };
  }
  public get canFish() { return this.h.prog.state.penalty !== 'labour'; }

  // ───── Mỗi khung hình ─────
  private reedsAt(p: THREE.Vector3): HideSpot | null { for (const q of this.h.world.layout.hides) if (q.kind === 'reed' && dist(q, p.x, p.z) < q.r) return q; return null; }
  public senseOf(): PlayerSense {
    const { angler: a, physics, world } = this.h, p = a.root.position, v = a.velocity;
    return (this.sense = {
      pos: p, vel: v, crouching: a.isCrouching, rodStashed: a.rodStashed, fishing: !a.rodStashed && physics.phase !== 'Idle', noiseM: a.noiseRadiusM,
      hidden: a.hidden, reeds: a.isCrouching && !a.hidden && !a.skiff ? this.reedsAt(p) ?? (this.stillT > 0.8 && physics.phase === 'Idle' ? this.grass(p) : null) : null, diving: a.diving, swimming: a.swimming, boating: !!a.skiff, canopy: !a.skiff && world.canopyAt(p.x, p.z), hush: a.hush || (a.isCrouching && Math.hypot(v.x, v.z) < 0.1 && this.holdingSpace)
    });
  }
  private holdingSpace = false;
  /** Bác làm vườn cúi yên: coi như có một bụi cỏ ngay tại chỗ. */
  private grassSpot: HideSpot = { x: 0, z: 0, y: 0, r: 1.5, kind: 'reed', roof: false, ax: 0, az: 0 };
  private grass(p: THREE.Vector3) { const g = this.grassSpot; g.x = g.ax = p.x; g.z = g.az = p.z; g.y = p.y; return g; }
  private losses = 0;
  /** Bị lộ đang ở trong bụi lau hay không, để giao diện nhắc. */
  public get inReeds() { return !!this.sense?.reeds; }

  public tick(dt: number, keys: Set<string>, pressed: Set<string>) {
    const { angler: a, physics, guards, prog, world: W } = this.h, p = a.root.position;
    this.prompt = null; this.rockT -= dt; this.log.sec += dt; this.holdingSpace = keys.has('Space');
    this.stillT = a.fx.trait.still && a.isCrouching && !a.swimming && Math.hypot(a.velocity.x, a.velocity.z) < 0.25 ? this.stillT + dt : 0;
    this.skill.tick(dt, pressed, !this.mash && this.heldT <= 0 && physics.phase !== 'FishHooked' && prog.state.penalty !== 'labour');
    if (a.isCrouching && this.reedsAt(p) && guards.inspect) pressed.delete('Space'); // nín thở chứ không nhảy bật dậy
    a.carryKg = a.skiff ? 0 : prog.basketKg;
    for (const s of this.skiffs) if (a.skiff !== s) { s.obj.position.set(s.x, W.waveHeight(s.x, s.z) + 0.04, s.z); s.obj.rotation.set(0, s.ry, 0); }
    this.tickRocks(dt);
    if (this.mash) { this.tickMash(dt, pressed); return; }
    if (this.heldT > 0) { if ((this.heldT -= dt) <= 0) { this.heldT = 0; this.choose('guard'); } return; }
    if (a.grip) return;
    if (this.exitAt && !keys.has('KeyE')) this.offBike();
    if (!this.exitAt) this.exitT = Math.max(0, this.exitT - dt * 1.2);
    if (a.showingCatch || physics.phase === 'FishHooked' || physics.phase === 'BiteWindow') { this.holdT = 0; return; }
    if (guards.watchedExit >= 0 && !this.knowsWatched) { const e = W.layout.exits[guards.watchedExit]; if (dist(e, p.x, p.z) < 42) { this.knowsWatched = true; this.h.toast(`${e.name} đang có người canh. Tìm lối khác, hoặc dụ họ đi chỗ khác.`, 'alert', 6); } }

    const E = pressed.has('KeyE'), ate = () => pressed.delete('KeyE');
    if (a.hidden) { this.prompt = { text: guards.inspect ? '' : '<kbd>E</kbd> Chui ra', hold01: 0 }; if (E) { ate(); a.leaveHide(); } return; }
    if (pressed.has('KeyZ')) this.dropSack();
    if (pressed.has('KeyR')) this.throwRock();
    if (this.sackMesh && dist(this.sackMesh.position, p.x, p.z) < 2) { this.prompt = { text: '<kbd>E</kbd> Nhặt lại bao cá', hold01: 0 }; if (E) { ate(); prog.state.basket.push(...this.sackFish); prog.saveSettings(); this.clearSack(); guards.sack = null; this.h.sound('pick'); } return; }

    for (const t of this.trash) if (dist(t, p.x, p.z) < 1.9) { this.hold(dt, keys, 0.8, 'Nhặt rác', () => { this.discard(t.m); this.trash.splice(this.trash.indexOf(t), 1); this.h.sound('pick'); if (!this.trash.length) this.labourDone(); }); return; }
    if (prog.state.penalty === 'labour') { this.holdT = 0; return; }

    const L = W.layout, exit = this.exitAt ?? L.exits.find(e => dist(e, p.x, p.z) < (e.kind === 'boat' ? 3.6 : 2.8));
    if (exit) {
      const sec = EXIT_SEC * (a.fx.trait.exit ?? 1), n = prog.state.basket.length;
      if (!keys.has('KeyE')) { this.prompt = { text: `Giữ <kbd>E</kbd> Tẩu thoát bằng ${exit.name.toLowerCase()}${n ? `, bán ${n} con cá` : ''}`, hold01: this.exitT / sec }; return; }
      if (!this.exitAt) { this.exitAt = exit; if (exit.bike && dist(exit.bike, p.x, p.z) < 5) a.mountBike(exit.bike); }
      const close = guards.seenNow && guards.nearestGuardDistM < TOO_CLOSE;
      this.exitT += close ? 0 : guards.seenNow ? dt / 2 : dt;
      if (a.bike) this.h.engine(0.25 + 0.6 * Math.min(1, this.exitT / sec));
      this.prompt = { text: close ? 'Họ áp sát quá, chưa đi được!' : `${GOING[exit.kind]}… ${giay((sec - this.exitT) * (guards.seenNow ? 2 : 1))}${guards.seenNow ? ' (bị thấy nên chậm hơn)' : ''}`, hold01: Math.min(1, this.exitT / sec) };
      if (this.exitT >= sec) { this.exitT = 0; keys.delete('KeyE'); this.offBike(); this.leave(exit); }
      return;
    }
    if (a.skiff) { this.prompt = { text: '', hold01: 0 }; if (E) { ate(); a.leaveSkiff(); } return; }
    const hide = a.swimming ? undefined : L.hides.find(q => q.roof && dist(q, p.x, p.z) < q.r + 0.4 && Math.abs(p.y - q.y) < 1.8);
    if (hide) { this.prompt = { text: `<kbd>E</kbd> Chui vào ${HIDE_VI[hide.kind]}`, hold01: 0 }; if (E) { ate(); const seen = guards.seenNow; a.enterHide(hide); guards.enteredHide(hide, seen); if (seen) this.h.toast('Họ thấy mình chui vào rồi! Ra chỗ khác ngay.', 'warn'); } return; }
    const skiff = this.skiffs.find(s => dist(s, p.x, p.z) < 3.2);
    if (skiff) { this.prompt = { text: '<kbd>E</kbd> Lên xuồng', hold01: 0 }; if (E) { ate(); a.enterSkiff(skiff); } return; }
    const i = L.stashes.findIndex(s => dist(s, p.x, p.z) < 2);
    if (i >= 0) {
      const key = `${this.h.mapId()}:${i}`, has = prog.stashOf(key).length, mine = prog.state.basket.length;
      if (mine) this.prompt = { text: `<kbd>E</kbd> Giấu ${mine} con vào hốc${has ? ` (đang có ${has})` : ''}`, hold01: 0 }; else if (has) this.prompt = { text: `<kbd>E</kbd> Lấy lại ${has} con đã giấu`, hold01: 0 }; else this.prompt = { text: 'Hốc trống, có cá thì giấu được ở đây', hold01: 0 };
      if (E) { ate(); if (mine) { prog.hideFish(key); this.h.toast('Đã giấu cá. Bị bắt cũng không mất, nhưng họ lục quanh đây thì có thể lộ.', 'good'); this.h.sound('pick'); } else if (has) { prog.takeFish(key); this.h.sound('pick'); } }
      return;
    }
    this.holdT = 0;
  }
  private hold(dt: number, keys: Set<string>, sec: number, text: string, done: () => void) {
    this.holdT = keys.has('KeyE') ? this.holdT + dt : 0;
    this.prompt = { text: `Giữ <kbd>E</kbd> ${text}`, hold01: Math.min(1, this.holdT / sec) };
    if (this.holdT >= sec) { this.holdT = 0; keys.delete('KeyE'); done(); }
  }

  // ───── Mồi nhử ─────
  private dropSack() {
    const { prog, angler, guards, world: W } = this.h, l = prog.state.basket;
    if (this.sackMesh || angler.skiff || angler.swimming) return;
    if (!l.length) { this.h.toast('Giỏ trống, không có gì để quẳng.', 'info'); return; }
    this.sackFish = l.splice(0); prog.saveSettings();
    this.sackMesh = W.buildProp(baoCa, true); const p = angler.root.position; this.sackMesh.position.set(p.x, W.sampleSurfaceWithRocks(p.x, p.z), p.z); this.group.add(this.sackMesh);
    guards.dropSack(this.sackMesh.position); angler.boostT = 8; angler.stamina = Math.min(100, angler.stamina + 25); angler.exhausted = false; this.h.sound('throw');
    this.h.toast('Quẳng bao cá lại! Người đuổi gần nhất sẽ dừng để nhặt.', 'good');
  }
  public clearSack() { if (this.sackMesh) this.discard(this.sackMesh); this.sackMesh = null; this.sackFish = []; }
  private throwRock() {
    if (this.rockT > 0) return; this.rockT = 3;
    const a = this.h.angler, m = new THREE.Mesh(ROCK, ROCK_MAT), s = Math.sin(a.yaw), c = Math.cos(a.yaw), up = Math.max(3.5, 6.5 - a.pitch * 6);
    m.position.copy(a.root.position).add(new THREE.Vector3(s * 0.4, 1.7, c * 0.4)); this.h.scene.add(m); this.rocks.push({ m, v: new THREE.Vector3(s * 14, up, c * 14), t: 0 }); this.h.sound('throw');
  }
  private tickRocks(dt: number) {
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i], q = r.m.position; r.v.y -= 11 * dt; q.addScaledVector(r.v, dt); r.t += dt;
      const g = this.h.world.sampleSurfaceWithRocks(q.x, q.z), wet = g < 0;
      if (q.y > Math.max(0, g) && r.t < 5) continue;
      if (wet) this.h.world.spawnSplash(q.clone().setY(0), 0.6);
      this.h.sound(wet ? 'land' : 'pick'); const n = this.h.guards.noise(q.x, q.z, 15); if (n) this.h.toast(`${n} người gác nghe tiếng, đang đi coi.`, 'good');
      this.h.scene.remove(r.m); this.rocks.splice(i, 1);
    }
  }
  /** Lục tìm quanh hốc giấu thì có thể lộ. */
  private searchStash() {
    const L = this.h.world.layout, p = this.h.angler.root.position;
    L.stashes.forEach((s, i) => { const key = `${this.h.mapId()}:${i}`; if (this.h.prog.stashOf(key).length && dist(s, p.x, p.z) < 45 && Math.random() < 0.35) { const n = this.h.prog.loseStash(key); this.h.toast(`Họ lục ra hốc giấu cá, mất ${n} con.`, 'warn', 6); } });
  }

  // ───── Bị tóm ─────
  private caught(by: 'guard' | 'boat') {
    const { angler: a, physics } = this.h;
    if (this.mash || this.heldT > 0) return;
    this.offBike(); this.exitT = 0; physics.resetToIdle(); a.leaveHide(); if (by === 'guard') a.leaveSkiff();
    a.frozen = true; a.shake(0.8); this.h.sound('grab'); const can = this.freed < this.h.prog.fx.frees, q = this.h.guards.holder; if (q) a.startGrip(q.root.position, !can);
    if (by === 'guard' && can) { this.freed++; this.mashN = 0; this.mashT = 2.2; this.mash = { left01: 1, done01: 0 }; }
    else if (q) this.heldT = HELD_SEC; else this.choose(by);
  }
  private tickMash(dt: number, pressed: Set<string>) {
    if (pressed.delete('KeyE')) { this.mashN++; this.h.angler.yank(); this.h.sound('tug'); }
    this.mashT -= dt; this.mash = { left01: Math.max(0, this.mashT / 2.2), done01: Math.min(1, this.mashN / this.h.prog.fx.mash) };
    if (this.mashN >= this.h.prog.fx.mash) { this.mash = null; this.h.prog.count('freeGrip'); this.breakFree(3.8, 5); this.h.toast('Giằng ra được rồi, chạy!' + (this.freed < this.h.prog.fx.frees ? '' : ' Lần sau họ giữ chặt hơn.'), 'good'); }
    else if (this.mashT <= 0) { this.mash = null; const g = this.h.angler.grip; if (g) { g.phase = 'held'; g.t = 0; this.heldT = HELD_SEC; } else this.choose('guard'); }
  }
  private breakFree(stun: number, boost: number) {
    const a = this.h.angler, fell = !!this.h.guards.holder; a.endGrip(); a.boostT = boost; a.stamina = Math.max(a.stamina, 60); a.exhausted = false; this.h.guards.shove(a.root.position, stun); this.h.sound('free'); if (fell) this.h.sound('fall');
  }
  private choose(by: 'guard' | 'boat') {
    this.losses++; this.h.guards.mercy = this.losses >= 2 ? 1.4 : 1;
    const { prog } = this.h, n = prog.state.basket.length, heist = !!this.heist, b: PanelButton[] = [];
    if (heist) { this.h.panel({ title: 'Hỏng chuyến trả nợ', tone: 'bad', body: '<p>Bị bắt khi chưa mang cá ra. Còn một cách để sạch nợ: đi lao động công ích.</p>', buttons: [{ label: 'Đi lao động', act: () => this.heistLost() }] }); return; }
    b.push({ label: prog.fine ? `Nộp phạt ${formatVnd(prog.fine)}${n ? ` và mất ${n} con cá` : ''}` : n ? `Giao nộp ${n} con cá` : 'Chịu thua, về bến', act: () => { const o = prog.caught(true); this.home(); this.h.toast(`Đã nộp ${formatVnd(o.fine)}${o.lost ? `, mất ${o.lost} con cá` : ''}.`, 'alert', 6); } });
    if (n && by === 'guard') b.push({ label: 'Quẳng hết cá lại rồi vùng chạy (vùng này nóng thêm một nấc)', act: () => { prog.state.basket = []; prog.addHeat(this.h.mapId(), 1); this.breakFree(4, 8); this.h.toast('Vùng ra được! Họ vẫn còn đuổi, chạy tiếp đi.', 'warn'); } });
    if (prog.canBeg && !prog.state.settings.relaxed) b.push({ label: `Xin tha: mất cá trong giỏ, khỏi nộp tiền ${prog.fx.trait.alwaysBeg ? '(có luật sư, lần nào cũng được)' : '(mỗi đêm một lần)'}`, act: () => { prog.caught(false); this.home(); this.h.toast('"Thôi về đi, lần sau tôi lập biên bản đó."', 'info', 6); } });
    this.h.panel({ title: by === 'boat' ? 'Ca nô áp sát, hết đường chạy' : 'Bị tóm rồi', tone: 'bad', body: `<p>${n ? `Trong giỏ có ${n} con, đáng ${formatVnd(prog.saleValue(prog.basketValue, this.h.mapId()))}.` : 'May là giỏ đang trống.'}${this.stashedHere() ? ' Cá giấu trong hốc thì vẫn còn.' : ''}</p>`, buttons: b });
  }
  /** Gỡ vật tự dựng và trả bộ nhớ GPU của nó. */
  private discard(o: THREE.Object3D) { this.group.remove(o); o.traverse(q => (q as THREE.Mesh).geometry?.dispose()); }
  private stashedHere() { return this.h.world.layout.stashes.some((_, i) => this.h.prog.stashOf(`${this.h.mapId()}:${i}`).length > 0); }
  /** Về lại bến đầu, bên truy đuổi nguội. */
  private home() { const { angler, guards, prog, physics } = this.h; physics.resetToIdle(); angler.resetPosition(); guards.stand(10); prog.setHunted(''); this.begin(false); }

  // ───── Thoát, bán, màn phạt ─────
  /** Xong một chuyến mà vẫn đứng nguyên chỗ cũ câu tiếp: người gác nguội và dạt ra xa, đồ đạc và xuồng để yên. */
  private newWatch() { this.knowsWatched = this.h.prog.fx.intel >= 1; this.h.regroup(); }
  private carryOn() {
    const { angler: a, guards, prog, physics } = this.h; physics.resetToIdle(); a.stamina = 100; a.exhausted = false;
    guards.stand(20, a.root.position); prog.setHunted(''); this.freed = 0; this.spotted = false; this.longest = 0; this.heist = null;
    for (const t of this.trash) this.discard(t.m); this.trash = []; this.trashTotal = 0; this.newLog();
  }
  /** Thoát xong: chiếu đoạn chạy thoát, rồi tổng kết, rồi mới tới hồ mới mở. Tiền và cấp đã ghi trước đó nên tắt game giữa chừng cũng không mất. */
  private async getaway(info: GetawayInfo, coin: boolean, unseen: boolean, sum: Panel) {
    const { prog } = this.h, maps = this.h.maps, fresh = prog.openMaps(maps, info.fish ? (unseen ? 2 : 1) : 0), left = prog.waitingMaps(maps).length;
    await this.h.clip(info);
    if (coin) this.h.sound('coin');
    const stay: PanelButton[] = [{ label: 'Quay lại đây câu tiếp', act: () => {} }, { label: 'Về bến đầu', act: () => this.home(), dim: true }, { label: 'Đổi hồ khác', act: () => this.h.openMap(), dim: true }];
    if (!fresh.length) { this.h.panel({ ...sum, buttons: stay }); return; }
    const first = fresh[0];
    this.h.panel({ ...sum, buttons: [{ label: fresh.length > 1 ? 'Xem 2 hồ mới mở khoá' : 'Xem hồ mới mở khoá', act: () => this.h.panel({
      title: fresh.length > 1 ? 'Mở khoá 2 hồ mới' : 'Mở khoá hồ mới', tone: 'good', body: `<p>${fresh.length > 1 ? 'Cả chuyến không ai thấy mặt nên được chỉ tới hai chỗ:' : 'Mang được cá ra, có người chỉ thêm chỗ câu:'}</p><ul>${fresh.map(m => `<li><b>${m.displayNameVI}</b>, ${m.country}</li>`).join('')}</ul>${left ? `<p>Còn ${left} hồ đủ cấp đang chờ. Mỗi chuyến mang cá ra được mở 1 hồ, không bị ai thấy thì 2 hồ.</p>` : ''}`,
      buttons: [{ label: `Tới ngay ${first.displayNameVI}`, act: () => this.h.travel(first) }, { label: 'Chọn trên bản đồ', act: () => this.h.openMap(), dim: true }, { label: 'Quay lại đây câu tiếp', act: () => {}, dim: true }]
    }) }] });
  }
  /** Phần chung của bảng tổng kết: cá đã bán, chuyến kéo dài bao lâu, được bao nhiêu kinh nghiệm. */
  private tripRows(sold: BasketFish[], mult: number) {
    const { prog } = this.h, l = this.log, top = sold.slice().sort((a, b) => b.valueVnd - a.valueVnd), lv = prog.state.level, next = prog.nextMapLevel(this.h.maps), wait = prog.waitingMaps(this.h.maps).length;
    return [
      sold.length > 1 ? `Đáng giá nhất: ${top.slice(0, 3).map(f => `${this.h.fishName(f.speciesId)} ${f.weightKg.toFixed(1)} kg (${formatVnd(f.valueVnd * mult)})`).join(', ')}` : sold.length ? `${this.h.fishName(top[0].speciesId)}, dài ${top[0].lengthCm.toFixed(0)} cm` : '',
      `Câu được ${prog.state.totalCaught - l.caught0} con trong ${phut(l.sec)}`,
      `Kinh nghiệm +${prog.totalXp - l.xp0}, ${lv > l.lv0 ? `lên cấp <b>${lv}</b>` : `đang cấp ${lv}`}${!wait && next ? `. Cấp ${next} thì có hồ mới` : ''}`
    ];
  }
  private leave(e: ExitSpot) {
    const { prog, guards } = this.h, map = this.h.mapId(), n = prog.state.basket.length, kg = prog.basketKg, heat = prog.heatOf(map), hunted = guards.alarmed;
    if (this.heist) {
      const top = prog.state.basket.reduce((a, f) => Math.max(a, f.weightKg), 0);
      if (top < this.heist.targetKg) { this.h.toast(`Phải có một con từ ${this.heist.targetKg} kg. Con to nhất trong giỏ mới ${top.toFixed(1)} kg.`, 'warn', 6); return; }
      const m = prog.saleMult(map), sold = prog.state.basket, unseen = !this.spotted; prog.sellBasket(m); const bonus = prog.heistWon(), more = this.tripRows(sold, m).filter(Boolean); this.h.loadoutChanged(); this.carryOn(); this.newWatch();
      void this.getaway({ kind: e.kind, hunted, fish: n }, true, unseen, { title: 'Sạch nợ', tone: 'good', body: `<p>Con cá ${top.toFixed(1)} kg đủ trả hết. Đầu nậu còn dúi thêm ${formatVnd(bonus)} và trả lại đồ nghề.</p><ul>${more.map(r => `<li>${r}</li>`).join('')}</ul>`, buttons: [] }); return;
    }
    this.losses = 0; guards.mercy = 1;
    if (hunted) prog.escaped();
    const D = prog.difficulty, mult = heat >= 3 ? 2 : 1, each = prog.saleMult(map), sold = prog.state.basket, v = prog.sellBasket(each), s = prog.state;
    if (this.spotted) prog.addHeat(map, 1); else if (n) prog.count('clean');
    const nh = prog.heatOf(map); this.longest = Math.max(this.longest, hunted ? guards.chaseT : 0);
    const spotted = this.spotted, long = this.longest, times = this.log.chases, [fish, caught, xp] = this.tripRows(sold, each); this.carryOn(); if (nh !== heat) this.newWatch();
    const q = s.night, rows = [v ? `Bán ${n} con, ${kg.toFixed(1)} kg: <b>${formatVnd(v)}</b>${mult > 1 ? ' (giá gấp đôi vì vùng đang truy quét)' : ''}${D.price !== 1 ? `, mức ${D.name} ${D.price > 1 ? '+' : '−'}${Math.round(Math.abs(D.price - 1) * 100)}%` : ''}${prog.fx.sell > 1 ? `, mối quen +${Math.round((prog.fx.sell - 1) * 100)}%` : ''}` : 'Về tay không', fish, caught, !spotted ? 'Không ai thấy mặt' : `Bị rượt${times > 1 ? ` ${times} lần` : ''}, lâu nhất ${Math.round(long)} giây rồi cũng thoát`, xp, `Tiền trong túi: <b>${formatVnd(s.cashVnd)}</b>`, s.settings.relaxed ? '' : `Chỉ tiêu ${q.active ? 'đêm nay' : 'đêm tới'}: ${formatVnd(q.delivered)} / ${formatVnd(q.quota)}${q.delivered >= q.quota ? ', đủ rồi' : ''}`, spotted ? `Độ nóng ở đây: ${nh}/3${nh >= 3 ? '. Truy quét: đông người gác hơn, giá cá gấp đôi' : ''}` : ''].filter(Boolean);
    void this.getaway({ kind: e.kind, hunted, fish: n }, v > 0, !spotted, { title: 'Tổng kết bữa câu', tone: 'good', body: `<p>${spotted ? 'Thoát được' : 'Thoát êm'} bằng ${e.name.toLowerCase()}.</p><ul>${rows.map(r => `<li>${r}</li>`).join('')}</ul>`, buttons: [] });
  }
  private labourDone() {
    const { prog, angler } = this.h; prog.labourDone(); this.h.loadoutChanged(); angler.rodStashed = false; this.carryOn(); this.h.sound('coin');
    this.h.panel({ title: 'Xong công ích, sạch nợ', tone: 'good', body: '<p>Bờ nước sạch hẳn. Lúc nhặt rác anh nghe lỏm được chuyến này họ đứng canh lối nào, bản đồ [M] đã đánh dấu.</p>', buttons: [{ label: 'Ra câu tiếp', act: () => {} }] });
    this.knowsWatched = true;
  }
  private heistLost() { this.h.prog.state.basket = []; this.h.prog.setPenalty('labour'); this.h.loadoutChanged(); this.heist = null; this.home(); this.h.reload(); }
  /** Trời sáng mà chưa mang được cá ra. */
  public heistTimeout() { if (this.heist) this.h.panel({ title: 'Trời sáng rồi', tone: 'bad', body: '<p>Chưa mang được con cá ra. Đi lao động công ích để xoá nợ.</p>', buttons: [{ label: 'Đi lao động', act: () => this.heistLost() }] }); }
}
