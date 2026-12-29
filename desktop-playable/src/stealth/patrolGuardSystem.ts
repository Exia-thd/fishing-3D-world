import { STEP } from '../world/solidGrid';
import * as THREE from 'three';
import type { RealisticAssetManager } from '../assets/assetManager';
import { NO_REFLECT_LAYER } from '../world/water';
import type { WorldSceneBuilder } from '../world/worldBuilder';
import { DIFFICULTIES, Difficulty, NO_PERKS, PerkFx } from '../progress/perks';
import type { HideSpot } from '../world/zones';
import type { Grip } from '../character/anglerController';
import { Humanoid } from '../character/humanoid';
import { Drone } from './drone';
import { Emitter, LightPool } from './lights';
import type { P2 } from './navGrid';
import { PatrolBoat } from './patrolBoat';
import type { EventKind, PlayerSense } from './senses';

export type GuardAlertState = 'Patrol' | 'Suspicious' | 'Chase' | 'Search' | 'Wary';
type Mood = 'patrol' | 'look' | 'chase' | 'search';

export interface Guard {
  id: number; root: THREE.Group; human: Humanoid; torch: Emitter; mood: Mood;
  route: P2[]; wp: number; wait: number; lookYaw: number; aware: number; sees: boolean; burst: number; speed: number;
  goal: P2 | null; path: P2[]; pi: number; pathFor: P2; pathT: number; fails: number;
  /** Danh sách chỗ phải lục, và đang lục dở. */
  todo: { p: P2; hide: HideSpot | null }[]; poke: number; pokeAt: HideSpot | null; pokeNoise: number;
  stun: number; stuckT: number; sx: number; sz: number; animT: number; shadow: boolean; hearT: number; doubt: P2; /** Giây đứng hô hoán trước khi co giò đuổi. */ wake: number;
  /** Giây kể từ lúc bị xô ngã, -1 là đang đứng vững. */ fall: number;
}

const COS_CALM = Math.cos(THREE.MathUtils.degToRad(40)), COS_HOT = Math.cos(THREE.MathUtils.degToRad(70)), COS_SIDE = Math.cos(THREE.MathUtils.degToRad(105));
/** Trong khoảng này (m) thì khoé mắt cũng bắt được người đứng thẳng; đang câu thì nghe được cả tiếng máy câu. */
const SIDE_M = 7, REEL_M = 6;
const HALF = THREE.MathUtils.degToRad(36), FAN_R = 8, FAN_A = 14, FANS = 3;
const TORCH = new THREE.CylinderGeometry(0.022, 0.016, 0.17, 10).rotateX(Math.PI / 2), TORCH_MAT = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.6 });
const UP = new THREE.Vector3(0, 1, 0);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const SAY = {
  what: ['Ai đó?', 'Hình như có tiếng động đằng kia.', 'Ê, có ai ở đó không?'], chase: ['Câu trộm! Đứng lại!', 'Nó kia rồi, chặn đầu lại!', 'Đứng lại! Bắt lấy nó!'], radio: ['Bộ đàm: "Đã rõ, tôi vòng ra chặn đầu."', 'Bộ đàm: "Nghe rồi, đang tới."'],
  lost: ['Mất dấu rồi. Toả ra tìm đi!', 'Nó trốn quanh đây thôi, lục kỹ vào.'], poke: ['Để tôi coi chỗ này.', 'Trốn trong đây hả?'], give: ['Thôi, nó chạy mất rồi.', 'Về vị trí. Đêm nay để ý kỹ vào.'], nothing: ['Chắc con cá quẫy.', 'Không có gì, đi tiếp thôi.']
};
/** Khoảng cách nhìn thấy (m) của mắt người gác: ban ngày xa, ban đêm chỉ tới cuối vệt đèn pin. */
export const sightRange = (light01: number, crouching: boolean, stashed: boolean) => (19 + 9 * light01) * (crouching ? 0.6 : 1) * (stashed ? 0.88 : 1);

/** Bên truy đuổi: người gác đi bộ, drone và ca nô, dùng chung một "tin báo" về chỗ thấy người chơi lần cuối. */
export class PatrolGuardSystem {
  public group = new THREE.Group();
  public alertMeter01 = 0;
  public globalState: GuardAlertState = 'Patrol';
  public nearestGuardDistM = 999;
  public seenNow = false;
  public guards: Guard[] = [];
  public drone: Drone;
  public boat: PatrolBoat;
  /** Đang có người gác lục đúng chỗ mình nấp: giữ Space để nín thở. */
  public inspect: { left01: number; noise01: number } | null = null;
  public watchedExit = -1;
  public chaseT = 0;
  /** Bao cá quẳng lại: người gác gần nhất phải dừng để nhặt. */
  public sack: THREE.Vector3 | null = null;
  public night01 = 0;
  /** Bị bắt mấy chuyến liền thì họ nhận ra mình chậm hơn một chút. */
  public mercy = 1;
  /** Mức khó và đồ nâng cấp của người chơi, main.ts gán vào trước khi rải người. */
  public tune: Difficulty = DIFFICULTIES[1];
  public fx: PerkFx = NO_PERKS;
  /** Trời ảnh hưởng tới mắt và tai: main.ts gán mỗi khung hình. */
  public air = { sight: 1, hear: 1, rain: 0 };
  /** Kỹ năng nhân vật: đám khói chắn mắt, giả dạng, đèn pin bị tắt. */
  public smokes: { x: number; z: number; t: number }[] = [];
  public disguiseT = 0; public darkT = 0; public darkAt = { x: 0, z: 0 };
  /** Dấu chân trên đất ướt, cũ trước mới sau; `age` là giây kể từ lúc in. */
  public tracks: () => { x: number; z: number; age: number }[] = () => [];
  public onTracks?: () => void;

  public readonly lights = new LightPool();
  private fans: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; g: Guard | null; t: number }[] = [];
  private token = 0; private grace = 0; private cooldown = 0; private wary = 0; private searchT = 0; private pathBudget = 0; private clock = 0; private barkT = 0; private hushOk = 0;
  /** Tin báo: chỗ thấy lần cuối, hướng chạy, và bao lâu nữa thì người khác nghe được qua bộ đàm. */
  private intel = { x: 0, z: 0, vx: 0, vz: 0, age: 999, radio: 0 };
  private burned: HideSpot | null = null;
  /** Người đang níu áo. */
  public holder: Guard | null = null;
  private seen = { range: 20, light01: 1 };

  public onEvent?: (msg: string, kind?: EventKind) => void;
  public onBark?: (msg: string, dist: number) => void;
  public onRadio?: () => void;
  public onWhistle?: () => void;
  public onPlayerCaught?: (by: 'guard' | 'boat') => void;
  public onPlayerEscaped?: (sec: number) => void;
  public onChaseStart?: () => void;
  public onSackTaken?: () => void;

  constructor(scene: THREE.Scene, private assets: RealisticAssetManager, private world: WorldSceneBuilder) {
    this.drone = new Drone(world, (p, first) => this.report(p.x, p.z, first), m => this.onEvent?.(m, 'alert'));
    this.boat = new PatrolBoat(world, (p, first) => this.report(p.x, p.z, first), m => this.onEvent?.(m, 'alert'), () => this.grab('boat'));
    this.group.add(this.lights.group, this.drone.group, this.boat.group);
    for (let i = 0; i < FANS; i++) this.fans.push(this.makeFan());
    scene.add(this.group);
  }
  public get positions() { return this.guards.map(g => ({ pos: g.root.position, yaw: g.root.rotation.y })); }
  public get alarmed() { return this.globalState === 'Chase' || this.globalState === 'Search'; }
  public get hunting() { return this.globalState === 'Chase'; }

  private makeFan() {
    const pts = (FAN_R + 1) * (FAN_A + 1), idx: number[] = [], col = new Float32Array(pts * 4);
    for (let r = 0; r <= FAN_R; r++) for (let a = 0; a <= FAN_A; a++) {
      const i = r * (FAN_A + 1) + a, edge = 1 - Math.pow(Math.abs((a / FAN_A) * 2 - 1), 6);
      col.set([1, 1, 1, (1 - r / FAN_R) * edge * (r === 0 ? 0.2 : 1)], i * 4);
      if (r < FAN_R && a < FAN_A) idx.push(i, i + FAN_A + 1, i + 1, i + 1, i + FAN_A + 1, i + FAN_A + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0.3, vertexColors: true, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; this.group.add(m);
    return { m, mat, g: null as Guard | null, t: 0 };
  }
  private clear() { for (const g of this.guards) { g.human.dispose(); this.group.remove(g.root); } this.guards = []; for (const f of this.fans) { f.g = null; f.m.visible = false; } }

  /** `heat` 0..3: độ nóng của vùng này sau mấy lần bị lộ. */
  public async spawnForMap(heat = 0, seed = Math.random(), S: P2 = this.world.spawnPoint) {
    const token = ++this.token, L = this.world.layout;
    this.calm(); this.wary = 0; this.grace = L.small ? 6 : 10; this.cooldown = 3; this.sack = null;
    const gltf = await this.assets.loadPerson('guard');
    if (token !== this.token) return;
    this.clear();
    this.drone.reset(heat, this.tune.drone); this.boat.reset(heat, this.tune.boat);
    if (!gltf) return;
    const wide = this.world.extent.maxX - this.world.extent.minX > 400, n = L.small ? this.tune.ship : (wide ? this.tune.wide : this.tune.narrow) + Math.min(2, heat), R = L.routes.length;
    // Khu cấm (tuyến cuối cùng) luôn có người; còn lại chia đều, hết tuyến thì hai người đi chung một vòng ở hai đầu
    const order = L.routes.map((_, i) => i).sort((a, b) => (b === R - 1 ? 1 : 0) - (a === R - 1 ? 1 : 0) || hyp(L.routes[a][0], S) - hyp(L.routes[b][0], S)), routes = R ? Array.from({ length: n }, (_, i) => L.routes[order[i % R]]) : [];
    // Mỗi chuyến có một lối thoát bị canh, nên đường về hôm nay chưa chắc là đường về hôm qua.
    this.watchedExit = L.small || L.exits.length < 3 || this.fx.trait.freeExits ? -1 : Math.floor(seed * L.exits.length) % L.exits.length;
    if (this.watchedExit >= 0 && hyp(L.exits[this.watchedExit], S) < 25) this.watchedExit = (this.watchedExit + 1) % L.exits.length; // không canh đúng chỗ người chơi vừa giao cá
    if (heat >= 1 && this.watchedExit >= 0) { const e = L.exits[this.watchedExit], pts: P2[] = []; for (let a = 0; a < 4; a++) { const k = this.world.nav.nearest(e.x + Math.cos(a * 1.57) * 11, e.z + Math.sin(a * 1.57) * 11, 3); if (k >= 0) pts.push(this.world.nav.at(k)); } if (pts.length > 1) routes[routes.length - 1] = pts; }
    routes.forEach((route, id) => {
      const root = new THREE.Group(), human = new Humanoid(gltf, true);
      root.add(human.root); human.play('walk', 1, 0);
      let s = 0; route.forEach((p, i) => { if (hyp(p, S) > hyp(route[s], S)) s = i; });
      const lap = Math.floor(id / Math.max(1, R)); if (lap) { const far = route.map((p, i) => ({ i, d: hyp(p, S), m: Math.min(...this.guards.map(g => hyp(g.root.position, p))) })).filter(q => q.d > (L.small ? 0 : 40)).sort((a, b) => b.m - a.m); if (far.length) s = far[0].i; }
      const start = route[s]; root.position.set(start.x, this.world.sampleSurfaceWithRocks(start.x, start.z), start.z);
      const torch = new THREE.Mesh(TORCH, TORCH_MAT); torch.position.set(-0.24, 1.1, 0.42); root.add(torch);
      this.group.add(root);
      this.guards.push({ id, root, human, torch: { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, angle: HALF * 0.85, range: 28, power: 110 }, mood: 'patrol', route, wp: (s + 1) % route.length, wait: 0, lookYaw: 0, aware: 0, sees: false, burst: 4.5, speed: 0, goal: null, path: [], pi: 0, pathFor: { x: 0, z: 0 }, pathT: 0, fails: 0, todo: [], poke: 0, pokeAt: null, pokeNoise: 0, stun: 0, stuckT: 0, sx: start.x, sz: start.z, animT: 0, shadow: true, hearT: 0, doubt: { ...start }, wake: 0, fall: -1 });
    });
  }
  /** Vẽ thử một người gác lúc màn chờ còn hiện, để lần đầu họ bước vào khung hình không khựng. */
  public warm(draw: () => void) {
    const g = this.guards[0]; if (!g) { draw(); return; }
    const v = g.root.visible, l: THREE.Object3D[] = []; g.root.visible = true; g.root.traverse(o => { if (o.frustumCulled) { l.push(o); o.frustumCulled = false; } });
    const fan = this.fans[0].m, fv = fan.visible; fan.visible = true; // hình quạt tầm nhìn cũng phải vẽ thử: lần đầu tốn cỡ 250 ms
    draw(); fan.visible = fv; g.root.visible = v; for (const o of l) o.frustumCulled = true;
  }
  private calm() { this.alertMeter01 = 0; this.globalState = 'Patrol'; this.chaseT = 0; this.searchT = 0; this.intel.age = 999; this.inspect = null; this.burned = null; for (const g of this.guards) { g.mood = 'patrol'; g.aware = 0; g.todo = []; g.poke = 0; g.pokeAt = null; g.goal = null; g.path = []; g.stun = 0; if (g.fall >= 0 || g === this.holder) this.standUp(g); } this.holder = null; }
  private torchOf(g: Guard) { return g.root.children.find(o => (o as THREE.Mesh).geometry === TORCH)!; }
  private standUp(g: Guard) { g.fall = -1; g.human.root.rotation.x = 0; g.human.root.position.set(0, 0, 0); this.torchOf(g).visible = true; }
  /** Sau khi bị bắt hoặc thoát hẳn: ai về chỗ nấy, cho người chơi vài giây thở. Ai đang ở sát người chơi (`S`) thì về đầu xa của tuyến, chứ không đứng cạnh mà làm ngơ. */
  public stand(sec = 12, S: P2 = this.world.spawnPoint) {
    this.calm();
    if (sec > 0 && !this.world.layout.small) for (const g of this.guards) if (hyp(g.root.position, S) < 45) {
      let s = 0; g.route.forEach((p, i) => { if (hyp(p, S) > hyp(g.route[s], S)) s = i; });
      const p = g.route[s]; g.root.position.set(p.x, this.world.sampleSurfaceWithRocks(p.x, p.z), p.z); g.wp = (s + 1) % g.route.length; g.wait = 0; g.sx = p.x; g.sz = p.z;
    }
    this.wary = 0; this.grace = sec; this.cooldown = 4; this.sack = null;
  }
  private bark(l: string[], g?: Guard) { if (this.barkT > 0) return; this.barkT = 2.2; this.onBark?.(pick(l), g ? Math.hypot(g.root.position.x - this.px, g.root.position.z - this.pz) : 0); }
  private px = 0; private pz = 0;

  /** Có người (hoặc drone, ca nô) thấy rõ người chơi ở đây. Người khác nghe được sau 3 giây. */
  private report(x: number, z: number, first: boolean, vx = 0, vz = 0) {
    const I = this.intel; if (this.globalState !== 'Chase' || first && I.age > 4) I.radio = 3;
    I.x = x; I.z = z; I.vx = vx; I.vz = vz; I.age = 0;
    if (this.globalState !== 'Chase') {
      const again = this.globalState === 'Search';
      this.globalState = 'Chase'; this.searchT = 0;
      if (!again) { this.chaseT = 0; this.onWhistle?.(); this.onChaseStart?.(); this.onEvent?.('BỊ PHÁT HIỆN! Chạy [Shift], khuất mắt họ rồi chạy thêm một đoạn hãy chui vào chỗ nấp.', 'warn'); }
      for (const g of this.guards) { g.poke = 0; g.pokeAt = null; g.todo = []; }
    }
  }
  /** Tiếng động ở một chỗ: ai nghe được thì để ý và đi coi, chứ không biết ngay là ai. */
  public noise(x: number, z: number, radius: number) {
    let heard = 0;
    for (const g of this.guards) {
      const d = Math.hypot(g.root.position.x - x, g.root.position.z - z);
      if (d > radius * this.air.hear || g.mood === 'chase' || g.stun > 0) continue;
      heard++; g.aware = Math.min(0.85, Math.max(g.aware, 0.4)); g.doubt = { x, z }; g.wait = 0; g.poke = 0; g.pokeAt = null;
      if (g.mood === 'search') g.todo.unshift({ p: { x, z }, hide: null }); else g.mood = 'look';
      g.goal = { x, z }; this.bark(SAY.what, g);
    }
    return heard;
  }
  /** Chui vào chỗ nấp ngay trước mắt họ thì chỗ đó coi như lộ. */
  public enteredHide(h: HideSpot, seen: boolean) { if (seen) this.burned = h; else if (this.burned === h && this.globalState !== 'Chase') this.burned = null; }
  /** Vừa giằng ra: người đứng sát bị đẩy ngã một lúc. */
  public shove(p: THREE.Vector3, sec: number) { for (const g of this.guards) if (Math.hypot(g.root.position.x - p.x, g.root.position.z - p.z) < 4) g.stun = Math.max(g.stun, sec); if (this.holder) { this.holder.stun = Math.max(this.holder.stun, sec); this.holder.fall = 0; this.holder = null; } this.cooldown = sec; this.report(p.x, p.z, true); }
  /** Làm một người vấp ngã. */
  public trip(g: Guard, sec: number) { g.stun = Math.max(g.stun, sec); g.fall = 0; g.path = []; g.goal = null; }
  /** Xô ngã mọi người trong tầm; họ biết ngay mình là ai. */
  public knock(p: THREE.Vector3, r: number, sec: number) { const l = this.guards.filter(g => g.stun <= 0 && Math.hypot(g.root.position.x - p.x, g.root.position.z - p.z) < r); for (const g of l) this.trip(g, sec); if (l.length) { this.cooldown = Math.max(this.cooldown, 1.5); this.report(p.x, p.z, true); } return l.length; }
  /** Tiếng người giả ở xa: ai chưa nhìn thấy mình thì chạy tới đó, kể cả đang đuổi. */
  public decoy(x: number, z: number, r: number) {
    let n = this.noise(x, z, r / Math.max(0.3, this.air.hear));
    if (this.globalState === 'Chase' && !this.seenNow) { Object.assign(this.intel, { x, z, vx: 0, vz: 0, age: Math.max(3, this.intel.age) }); n += this.guards.filter(g => g.mood === 'chase').length; }
    return n;
  }
  private inSmoke(ax: number, az: number, bx: number, bz: number) {
    for (const s of this.smokes) { if (s.t < 0.35) continue; const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, u = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.z - az) * dz) / L)); if (Math.hypot(ax + dx * u - s.x, az + dz * u - s.z) < 5) return true; }
    return false;
  }
  public dropSack(p: THREE.Vector3) { this.sack = p.clone(); }

  public canSee(g: Guard, p: PlayerSense, range: number, cosHalf: number): boolean {
    const gp = g.root.position, dx = p.pos.x - gp.x, dz = p.pos.z - gp.z, d = Math.hypot(dx, dz);
    if (p.hidden || p.diving) return false;
    if (p.reeds && d > (g.mood === 'chase' && g.sees ? 4 : 0.8)) return false; // thấy chui vào thì vẫn biết, còn đi ngang thì không
    if (this.disguiseT > 0 && !p.fishing && p.rodStashed && g.mood !== 'chase' && d > 4) return false;
    if (this.smokes.length && d > 1.6 && this.inSmoke(gp.x, gp.z, p.pos.x, p.pos.z)) return false;
    if (this.darkT > 0 && Math.hypot(gp.x - this.darkAt.x, gp.z - this.darkAt.z) < 35) range *= 1 - 0.5 * this.night01;
    if (d > range * (p.swimming ? 0.62 : 1)) return false;
    const yaw = g.root.rotation.y + g.lookYaw;
    const wide = d > SIDE_M ? cosHalf : Math.min(cosHalf, p.crouching ? COS_HOT : COS_SIDE);
    if (d > (p.crouching ? 1.2 : 2.2) && (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d < wide) return false;
    return this.world.lineOfSight(gp, p.pos, p.swimming ? 1.45 : p.crouching ? 0.75 : 1.5);
  }

  public tick(dt: number, p: PlayerSense, light01: number, night01: number, heat = 0, windMps = 3) {
    this.clock += dt; this.night01 = night01; this.px = p.pos.x; this.pz = p.pos.z;
    this.darkT = Math.max(0, this.darkT - dt); this.disguiseT = this.globalState === 'Chase' || (this.disguiseT > 0 && p.fishing) ? 0 : Math.max(0, this.disguiseT - dt);
    const wetPro = this.fx.trait.rain ? this.air.rain : 0, hear = this.air.hear * (1 - 0.4 * wetPro);
    this.cooldown = Math.max(0, this.cooldown - dt); this.grace = Math.max(0, this.grace - dt); this.barkT = Math.max(0, this.barkT - dt);
    const I = this.intel; I.age += dt; if (I.radio > 0 && (I.radio -= dt) <= 0 && this.globalState === 'Chase') { this.onRadio?.(); this.bark(SAY.radio); }
    this.pathBudget = 1; this.nearestGuardDistM = 999; this.seenNow = false; this.inspect = null; this.hushOk = p.hush ? 1 : 0;
    const wary = this.wary > 0 ? 1.18 : 1, base = sightRange(light01, p.crouching, p.rodStashed) * wary * this.tune.sight * this.fx.sight * this.air.sight * (1 - 0.22 * wetPro), chase = this.globalState === 'Chase';
    let top = 0;

    // Ai đuổi thẳng, ai vòng chặn: xếp theo khoảng cách tới chỗ thấy lần cuối
    const rank = chase ? this.guards.slice().sort((a, b) => hyp(a.root.position, I) - hyp(b.root.position, I)) : this.guards;
    rank.forEach((g, order) => {
      const gp = g.root.position, d = Math.hypot(p.pos.x - gp.x, p.pos.z - gp.z);
      this.nearestGuardDistM = Math.min(this.nearestGuardDistM, d);
      const hot = g.mood === 'chase', range = hot ? base * 1.15 : base;
      g.sees = this.grace <= 0 && g.stun <= 0 && this.canSee(g, p, range, hot ? COS_HOT : COS_CALM);
      if (g.sees) {
        this.seenNow = true;
        // Từ lúc lọt vào mắt tới lúc bị nhận ra: 0,5 giây khi sát bên, hơn 2,5 giây ở cuối tầm nhìn.
        const u = Math.min(1, d / range), need = (0.5 + 2.4 * Math.pow(u, 1.5)) * (p.fishing ? 0.8 : 1) * (p.rodStashed && !p.crouching ? 1.35 : 1) * (this.alarmed ? 0.45 : 1) * this.mercy * this.tune.notice;
        g.aware = Math.min(1, g.aware + dt / need); g.doubt = { x: p.pos.x, z: p.pos.z };
        if (g.aware >= 1) { if (g.mood !== 'chase') { g.mood = 'chase'; if (this.globalState === 'Patrol' || this.globalState === 'Suspicious' || this.globalState === 'Wary') g.wake = 0.9; this.bark(SAY.chase, g); if (p.reeds || p.hidden) this.burned = p.hidden ?? p.reeds; } this.report(p.pos.x, p.pos.z, !chase, p.vel.x, p.vel.z); }
      } else {
        g.aware = Math.max(0, g.aware - dt * (hot ? 0.12 : 0.17));
        // Bước chân: chạy nghe xa, đi khom gần như không nghe
        const ear = Math.max(p.crouching ? 0 : Math.min(15, p.noiseM * 0.6) * hear, p.fishing && !p.reeds ? REEL_M * (p.crouching ? 0.5 : 1) * this.fx.noise * hear : 0);
        if ((g.hearT -= dt) <= 0 && this.grace <= 0 && !p.hidden && d < ear) { g.hearT = 0.7; g.aware = Math.min(0.9, g.aware + 0.2); g.doubt = { x: p.pos.x, z: p.pos.z }; if (hot) { I.x = p.pos.x; I.z = p.pos.z; I.age = Math.min(I.age, 1); } else if (g.mood === 'patrol' && g.aware > 0.35) { g.mood = 'look'; g.goal = null; g.wait = 0; this.bark(SAY.what, g); } }
      }
      top = Math.max(top, g.aware);
      this.think(g, order, dt, p, d);
      this.walk(g, dt, p);
      this.pose(g, dt, d);
    });
    this.drone.tick(dt, this.grace > 0 || this.disguiseT > 0 || this.inSmoke(p.pos.x, p.pos.z, p.pos.x, p.pos.z) ? { ...p, canopy: true } : p, heat, this.alarmed, windMps, night01);
    this.boat.tick(dt, p, chase && I.radio <= 0 && I.age < 9 ? I : null, night01);
    top = Math.max(top, this.drone.expose01, this.boat.expose01);
    if (chase && !this.boat.active && this.boat.usable && (p.swimming || p.boating)) this.boat.launch(p.pos);

    if (this.globalState === 'Chase') {
      this.chaseT += dt; top = 1;
      if (!this.seenNow && I.age < 3 && I.age > 0.05) { I.x += I.vx * dt; I.z += I.vz * dt; } // đoán theo hướng chạy lúc mất dấu, có thể sai
      if (!this.seenNow && I.age > 5.5 && (I.age > 9 || this.guards.some(g => hyp(g.root.position, I) < 4))) this.startSearch();
    } else if (this.globalState === 'Search') {
      this.chaseT += dt; this.searchT -= dt; top = Math.max(top, 0.3 + 0.6 * Math.min(1, this.searchT / 40));
      if (this.searchT <= 0) { const sec = this.chaseT; this.bark(SAY.give); this.calm(); this.wary = 120; this.globalState = 'Wary'; this.onPlayerEscaped?.(sec); }
    } else {
      this.wary = Math.max(0, this.wary - dt);
      this.globalState = this.guards.some(g => g.mood === 'look') || top >= 0.35 ? 'Suspicious' : this.wary > 0 ? 'Wary' : 'Patrol';
    }
    this.alertMeter01 = top;
    this.updateLights(dt, p, base, light01);
  }

  private startSearch() {
    this.globalState = 'Search'; this.searchT = (35 + Math.random() * 15) * this.tune.search; this.bark(SAY.lost);
    const I = this.intel, W = this.world, sp = Math.hypot(I.vx, I.vz), ax = I.x + (sp > 0.5 ? (I.vx / sp) * 9 : 0), az = I.z + (sp > 0.5 ? (I.vz / sp) * 9 : 0);
    // Lục theo suy đoán: chỗ nấp gần hướng chạy nhất, xen mấy điểm bất kỳ. Không ai được mách chỗ thật.
    const hides = W.layout.hides.map(h => ({ h, s: Math.hypot(h.x - ax, h.z - az) + Math.random() * 14 })).filter(q => Math.hypot(q.h.x - I.x, q.h.z - I.z) < 34).sort((a, b) => a.s - b.s).map(q => q.h);
    if (this.burned && hides.includes(this.burned)) { hides.splice(hides.indexOf(this.burned), 1); hides.unshift(this.burned); }
    // Đất ướt thì còn dấu chân: hai người gần nhất lần theo từ chỗ mất dấu tới dấu cuối cùng.
    const prints = this.tracks().filter(q => q.age < I.age + 1.5), steps = prints.filter((_, i) => i % 6 === 5 || i === prints.length - 1);
    if (steps.length > 1) { this.bark(['Đất còn in dấu chân đây này!']); this.onTracks?.(); }
    this.guards.slice().sort((a, b) => hyp(a.root.position, I) - hyp(b.root.position, I)).forEach((g, i) => {
      if (i > 2 && i >= this.tune.pack - 1 && g.mood !== 'chase') return;
      if (i >= this.tune.pack) { g.mood = 'patrol'; g.goal = null; return; }
      g.mood = 'search'; g.goal = null; g.todo = [{ p: { x: I.x + (Math.random() - 0.5) * i * 8, z: I.z + (Math.random() - 0.5) * i * 8 }, hide: null }]; g.aware = Math.min(g.aware, 0.6);
      if (i < 2 && steps.length > 1) { const e = steps[steps.length - 1], at = W.layout.hides.filter(h => Math.hypot(h.x - e.x, h.z - e.z) < h.r + 2).sort((a, b) => hyp(a, e) - hyp(b, e))[0]; for (const q of steps) g.todo.push({ p: { x: q.x, z: q.z }, hide: null }); if (at) g.todo.push({ p: { x: at.ax, z: at.az }, hide: at }); }
      for (let k = i; k < Math.min(hides.length, 5); k += 3) g.todo.push({ p: { x: hides[k].ax, z: hides[k].az }, hide: hides[k] });
      for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 8 + Math.random() * 20, c = W.nav.nearest(ax + Math.cos(a) * r, az + Math.sin(a) * r, 4); if (c >= 0) g.todo.push({ p: W.nav.at(c), hide: null }); }
    });
  }

  private grab(by: 'guard' | 'boat', g?: Guard) {
    if (this.cooldown > 0) return; this.cooldown = 6;
    const at = { x: this.px, z: this.pz }; this.holder = by === 'guard' ? g ?? this.guards.slice().sort((a, b) => hyp(a.root.position, at) - hyp(b.root.position, at))[0] ?? null : null;
    this.onPlayerCaught?.(by);
  }

  /** Lúc giằng co: người níu áo bám sau lưng, mấy người khác lại gần vây quanh, không ai đứng hình. */
  public tickScuffle(dt: number, p: PlayerSense, body: Humanoid | null, grip: Grip | null) {
    this.clock += dt; this.pathBudget = 1; this.nearestGuardDistM = 999; this.px = p.pos.x; this.pz = p.pos.z;
    for (const g of this.guards) {
      const gp = g.root.position, d = Math.hypot(p.pos.x - gp.x, p.pos.z - gp.z);
      this.nearestGuardDistM = Math.min(this.nearestGuardDistM, d);
      if (g === this.holder && grip) { this.hold(g, dt, p, body, grip); continue; }
      if (g.stun > 0) { g.stun -= dt; g.speed = 0; g.goal = null; }
      else if (g.mood === 'chase') {
        g.speed = d > 2.8 && d < 60 ? 2.6 : 0; g.goal = g.speed ? { x: p.pos.x, z: p.pos.z } : null;
        if (!g.speed) g.root.rotation.y += wrap(Math.atan2(p.pos.x - gp.x, p.pos.z - gp.z) - g.root.rotation.y) * Math.min(1, 6 * dt);
      }
      this.walk(g, dt, p); this.pose(g, dt, d);
    }
    this.updateLights(dt, p, this.seen.range, this.seen.light01);
  }
  /** Hai tay níu vai áo, người ngả ra sau ghì lại; mỗi cú giật thì bị kéo chúi tới. */
  private hold(g: Guard, dt: number, p: PlayerSense, body: Humanoid | null, grip: Grip) {
    const gp = g.root.position, h = g.human, r = h.root, held = grip.phase === 'held', e = grip.yank * grip.yank, k = 1 - Math.exp(-13 * dt), fx = Math.sin(grip.yaw), fz = Math.cos(grip.yaw), gap = held ? 0.42 : 0.35;
    const nx = p.pos.x - fx * gap, nz = p.pos.z - fz * gap; gp.x += (nx - gp.x) * k; gp.z += (nz - gp.z) * k; gp.y += (Math.max(-1, this.world.sampleSurfaceWithRocks(gp.x, gp.z)) - gp.y) * k;
    g.root.rotation.y += wrap(grip.yaw - g.root.rotation.y) * k; g.speed = 0; g.goal = null; g.lookYaw *= 1 - k; g.root.visible = true; this.torchOf(g).visible = false;
    r.rotation.x += ((held ? 0.1 : -0.1 + e * 0.22) - r.rotation.x) * k; r.position.z += ((held ? 0 : -0.08 + e * 0.2) - r.position.z) * k;
    h.play(held ? 'idle' : 'walk', held ? 1 : 0.55 + e * 1.4, 0.15); h.update(dt); g.root.updateMatrixWorld(true);
    const side = new THREE.Vector3(fz, 0, -fx), fwd = new THREE.Vector3(fx, 0, fz);
    h.bendTorso(side, held ? 0.45 : 0.2 + e * 0.2); h.bendTorso(UP, Math.sin(grip.t * 11 - 0.5) * (held ? 0.03 : 0.1 + e * 0.15));
    if (!body) return;
    const down = UP.clone().multiplyScalar(-1);
    for (const [s, k2] of [['L', 1], ['R', -1]] as const) {
      const at = body.bone(s + '_UpperArm').getWorldPosition(new THREE.Vector3()).addScaledVector(side, -k2 * 0.05).addScaledVector(fwd, -0.13); at.y += 0.05;
      h.reach(s, at, s === 'R' ? fwd.clone().cross(down) : down.clone().cross(fwd), fwd, down.clone().multiplyScalar(0.8).addScaledVector(side, k2), 0.75);
    }
  }
  /** Ngã ngửa ra sau, nằm một lúc rồi lồm cồm bò dậy. */
  private tumble(g: Guard, dt: number) {
    const T = (g.fall += dt), h = g.human, r = h.root, ss = THREE.MathUtils.smoothstep, down = ss(T, 0, 0.5) * (1 - ss(T, 2, 2.9)), yaw = g.root.rotation.y;
    if (T < 0.45) this.step(g, -Math.sin(yaw), -Math.cos(yaw), 2.4 * (1 - T / 0.45), dt);
    r.rotation.x = -1.32 * down; r.position.y = 0.1 * down; r.position.z = 0.45 * down;
    h.play(T < 2.2 ? 'crouch_idle' : 'kneel', T < 2.2 ? 2 : 1, T < 2.2 ? 0.15 : 0.4); this.torchOf(g).visible = T > 2.9;
    if (T > 3.2 || g.stun <= 0) this.standUp(g);
  }

  private think(g: Guard, order: number, dt: number, p: PlayerSense, d: number) {
    const gp = g.root.position, I = this.intel;
    if (g.stun > 0) { g.stun -= dt; g.goal = null; g.speed = 0; if (g.stun <= 0 && this.sack && Math.hypot(this.sack.x - gp.x, this.sack.z - gp.z) < 2.6) { this.sack = null; this.onSackTaken?.(); } return; }
    if (this.globalState === 'Chase') {
      const knows = g.sees || g.mood === 'chase' || (I.radio <= 0 && order < this.tune.pack);
      if (knows) {
        g.mood = 'chase';
        if (this.sack && Math.hypot(this.sack.x - gp.x, this.sack.z - gp.z) < 2.2) { g.stun = 6; this.bark(['Bao cá của nó đây rồi, giữ lấy!'], g); return; }
        const lead = g.sees || order < 2 ? Math.min(0.5, d * 0.04) : 4.2; // người thứ ba, thứ tư chạy chặn đầu
        g.goal = g.sees && d < 14 ? { x: p.pos.x, z: p.pos.z } : { x: I.x + I.vx * lead, z: I.z + I.vz * lead };
        // Còn thấy thì rượt hết sức; khuất mắt rồi thì vừa chạy vừa ngó, nên cắt tầm nhìn đáng giá hơn chạy thẳng
        const blind = !this.seenNow && I.age > 1.2, spr = !blind && g.burst > 0 && (d < 26 || !g.sees); g.burst = spr ? g.burst - dt : Math.min(4.5, g.burst + dt * 0.45); if (g.burst <= 0) g.burst = -2.5;
        g.speed = (g.wake > 0 ? 1.5 : spr ? 6.3 : blind ? 4.1 : 5.1) * this.tune.speed; g.wake -= dt;
        const reach = Math.abs(p.pos.y - gp.y) < 1.7 && !p.hidden && !p.boating && !(p.swimming && p.pos.y < -1.2 && this.world.sampleTerrainHeight(p.pos.x, p.pos.z) < -1.6);
        const still = Math.hypot(p.vel.x, p.vel.z) < 0.5; // đứng yên thì với tay là túm được, kể cả khi vướng mép đá
        if (d < (still ? 1.9 : 1.35) && reach && (g.sees || !p.reeds)) this.grab('guard', g);
        else if (p.hidden && p.hidden === this.burned && Math.hypot(p.hidden.x - gp.x, p.hidden.z - gp.z) < p.hidden.r + 1.4) this.grab('guard', g);
        return;
      }
    }
    if (g.mood === 'chase') { g.mood = 'patrol'; g.goal = null; }
    if (g.mood === 'search') {
      g.speed = 3.1;
      if (g.pokeAt) { // đang lục một chỗ nấp
        const h = g.pokeAt, mine = p.hidden === h || p.reeds === h; g.goal = null; g.speed = 0; g.poke -= dt;
        g.root.rotation.y += wrap(Math.atan2(h.x - gp.x, h.z - gp.z) - g.root.rotation.y) * Math.min(1, 6 * dt);
        if (mine) {
          if (!this.hushOk) g.pokeNoise += dt;
          this.inspect = { left01: Math.max(0, g.poke / 2.4), noise01: Math.min(1, g.pokeNoise / (0.7 * this.fx.hush)) };
          if (h === this.burned || g.pokeNoise > 0.7 * this.fx.hush) { this.burned = h; g.pokeAt = null; this.bark(['Đây rồi! Ra đây!'], g); this.report(p.pos.x, p.pos.z, true); g.mood = 'chase'; this.grab('guard', g); return; }
        }
        if (g.poke <= 0) { g.pokeAt = null; g.todo.shift(); }
        return;
      }
      const job = g.todo[0];
      if (!job) { g.goal = null; g.speed = 0; if ((g.wait -= dt) <= 0) { g.wait = 3; const a = Math.random() * 6.28, c = this.world.nav.nearest(I.x + Math.cos(a) * 16, I.z + Math.sin(a) * 16, 4); if (c >= 0) g.todo.push({ p: this.world.nav.at(c), hide: null }); } return; }
      g.goal = job.p;
      if (hyp(gp, job.p) < (job.hide ? 2 : 1.2) || g.fails > 2) { if (job.hide && g.fails <= 2 && hyp(gp, job.hide) < job.hide.r + 2.5) { g.pokeAt = job.hide; g.poke = 2.4; g.pokeNoise = 0; this.bark(SAY.poke, g); } else { g.todo.shift(); } g.fails = 0; }
      return;
    }
    if (g.mood === 'look') {
      g.speed = 2.3; g.goal = g.doubt;
      if (hyp(gp, g.doubt) < 1.5 || g.fails > 2) { g.goal = null; g.speed = 0; g.wait += dt; if (g.wait > 3.2) { g.wait = 0; g.fails = 0; g.mood = 'patrol'; g.aware = Math.min(g.aware, 0.2); this.bark(SAY.nothing, g); } }
      return;
    }
    if (g.aware > 0.4 && this.grace <= 0) { g.mood = 'look'; g.wait = 0; g.fails = 0; this.bark(SAY.what, g); return; }
    if (g.wait > 0) { g.wait -= dt; g.goal = null; g.speed = 0; return; }
    g.speed = this.wary > 0 ? 1.9 : 1.45; g.goal = g.route[g.wp];
    if (hyp(gp, g.goal) < 1.2 || g.fails > 2) { g.fails = 0; g.wp = (g.wp + 1) % g.route.length; g.wait = 2 + Math.random() * 2.5; g.goal = null; g.speed = 0; }
  }

  private step(g: Guard, ax: number, az: number, v: number, dt: number) {
    const gp = g.root.position, nx = gp.x + ax * v * dt, nz = gp.z + az * v * dt, land = this.world.sampleSurfaceWithRocks(nx, nz), top = this.world.footing(nx, nz, gp.y, STEP), ny = top < Infinity ? top : land; // bước lên đá thấp, không đi xuyên chân đá
    if (land < (g.mood === 'chase' ? -1.25 : -0.42) || ny - gp.y > 0.8 || this.world.blocked(nx, nz, Math.max(gp.y, ny))) return false;
    gp.set(nx, gp.y + (ny - gp.y) * Math.min(1, 14 * dt), nz);
    return true;
  }
  private walk(g: Guard, dt: number, p: PlayerSense) {
    const gp = g.root.position, t = g.goal; let v = g.speed;
    g.lookYaw += ((g.mood === 'chase' ? 0 : v < 0.1 ? Math.sin(this.clock * 1.15 + g.id) * 0.9 : g.mood === 'search' ? Math.sin(this.clock * 1.8 + g.id) * 0.5 : Math.sin(this.clock * 0.5 + g.id) * 0.22) - g.lookYaw) * Math.min(1, 3 * dt);
    if (!t || v < 0.05) { g.speed = 0; g.stuckT = 0; return; }
    const nav = this.world.nav, turn = Math.min(0.9, Math.max(0.36, nav.cell * 0.6)), direct = (hyp(gp, t) < 16 && nav.clear(gp.x, gp.z, t.x, t.z)) || (g.sees && hyp(gp, t) < (g.mood === 'chase' ? 9 : 5) && (hyp(gp, t) < 1.6 || !this.world.fenced(gp.x, gp.z, t.x, t.z))); // thấy rõ trước mặt thì lội thẳng ra, lưới đường đi chỉ có trên bờ
    let to: P2 = t;
    if (!direct) {
      g.pathT -= dt;
      if ((g.pathT <= 0 || (!g.path.length && g.pathT < 0.6)) && this.pathBudget > 0 && (!g.path.length || hyp(g.pathFor, t) > 1.8)) {
        this.pathBudget--; g.pathT = g.mood === 'chase' ? 0.55 : 1.5; g.pathFor = { ...t }; const q = nav.path(gp.x, gp.z, t.x, t.z); g.path = q ?? []; g.pi = q && q.length > 1 ? 1 : 0; if (!q) g.fails++;
      }
      while (g.pi < g.path.length - 1 && hyp(gp, g.path[g.pi]) < turn) g.pi++;
      // Hết đường (lưới đi chỉ có trên bờ) mà người bị rượt đã ở gần thì cứ lội thẳng ra, không đứng trên bờ nhìn
      const end = !g.path.length || (g.pi >= g.path.length - 1 && hyp(gp, g.path[g.pi]) < 0.9);
      if (!(end && g.mood === 'chase' && hyp(gp, t) < 9)) { if (!g.path.length) { g.speed = 0; return; } to = g.path[g.pi]; }
    } else { g.path = []; g.pathT = 0; }
    const dx = to.x - gp.x, dz = to.z - gp.z, d = Math.hypot(dx, dz);
    if (d < 0.35) { if (!direct && g.pi >= g.path.length - 1) { g.fails++; g.path = []; } g.speed = 0; return; }
    if (gp.y < -0.15) v *= 0.68; // lội nước thì ai cũng chậm
    const ux = dx / d, uz = dz / d;
    if (!(this.step(g, ux, uz, v, dt) || this.step(g, ux * 0.4 - uz, uz * 0.4 + ux, v, dt) || this.step(g, ux * 0.4 + uz, uz * 0.4 - ux, v, dt))) v = 0;
    g.speed = v;
    g.root.rotation.y += wrap(Math.atan2(dx, dz) - g.root.rotation.y) * Math.min(1, (g.mood === 'chase' ? 9 : 5) * dt);
    // Kẹt quá 1,5 giây thì tìm đường khác; vẫn kẹt thì nhích về ô trống gần nhất
    if ((g.stuckT += dt) > 1.4) {
      if (Math.hypot(gp.x - g.sx, gp.z - g.sz) < 0.5) { g.path = []; g.pathT = 0; g.fails++; const k = nav.nearest(gp.x, gp.z, 2); if (k >= 0) { const q = nav.at(k); if (hyp(q, gp) < 3.4 && (hyp(gp, p.pos) > 6 || g.fails > 1)) gp.set(q.x, this.world.sampleSurfaceWithRocks(q.x, q.z), q.z); } }
      g.stuckT = 0; g.sx = gp.x; g.sz = gp.z;
    }
  }

  private pose(g: Guard, dt: number, d: number) {
    const h = g.human, v = g.speed, far = d > 120;
    g.root.visible = !far; if (far) return;
    const sh = d < 38; if (sh !== g.shadow) { g.shadow = sh; h.root.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = sh; o.layers.set(sh ? 0 : NO_REFLECT_LAYER); } }); }
    if (g.fall >= 0) this.tumble(g, dt);
    else if (g.stun > 0 || g.pokeAt) h.play('kneel', 1, 0.3); else if (v > 4) h.play('sprint', v / 6.2); else if (v > 1.7) h.play('jog', v / 3.4); else if (v > 0.1) h.play('walk', v / 1.45); else h.play('idle', 1);
    g.animT += dt; const every = d < 30 ? 0 : d < 70 ? 1 / 22 : 1 / 11;
    if (g.animT >= every) { h.update(g.animT); g.animT = 0; }
  }

  private updateLights(dt: number, p: PlayerSense, range: number, light01: number) {
    this.seen.range = range; this.seen.light01 = light01;
    const em: Emitter[] = [];
    for (const g of this.guards) {
      const q = g.root.position, yaw = g.root.rotation.y + g.lookYaw, fx = Math.sin(yaw), fz = Math.cos(yaw), e = g.torch;
      e.x = q.x + fx * 0.45 - fz * 0.24; e.y = q.y + 1.12; e.z = q.z + fz * 0.45 + fx * 0.24; e.tx = q.x + fx * 9; e.ty = q.y + 0.1; e.tz = q.z + fz * 9; if (!(this.darkT > 0 && Math.hypot(q.x - this.darkAt.x, q.z - this.darkAt.z) < 35)) em.push(e);
    }
    if (this.drone.flying) em.push(this.drone.light); if (this.boat.active) em.push(this.boat.light);
    this.lights.update(em, p.pos, this.night01, dt);
    const near = this.guards.filter(g => g !== this.holder && Math.hypot(g.root.position.x - p.pos.x, g.root.position.z - p.pos.z) < 48).sort((a, b) => hyp(a.root.position, p.pos) - hyp(b.root.position, p.pos)).slice(0, FANS);
    for (const f of this.fans) if (f.g && !near.includes(f.g)) { f.g = null; f.m.visible = false; }
    for (const g of near) if (!this.fans.some(f => f.g === g)) { const f = this.fans.find(q => !q.g); if (f) { f.g = g; f.t = 0; f.m.visible = true; } }
    for (const f of this.fans) if (f.g) {
      const g = f.g, hot = g.mood === 'chase', warm = hot || g.mood !== 'patrol' || g.aware > 0.3;
      f.mat.color.setHex(hot ? 0xff4a3a : warm ? 0xff9d3a : 0xffe2a0); f.mat.opacity = (hot ? 0.46 : warm ? 0.4 : 0.24) * (1 - this.night01 * 0.6) * (0.6 + 0.4 * light01 + 0.4 * this.night01);
      if ((f.t -= dt) <= 0) { f.t = 0.09; this.spreadFan(f.m, g, Math.min(24, range)); }
    }
  }
  /** Trải hình quạt tầm nhìn theo mặt đất, bị cây, đá, nhà chắn thì ngắn lại. */
  private spreadFan(m: THREE.Mesh, g: Guard, range: number) {
    const p = g.root.position, yaw = g.root.rotation.y + g.lookYaw, pos = m.geometry.attributes.position as THREE.BufferAttribute, probe = new THREE.Vector3();
    for (let a = 0; a <= FAN_A; a++) {
      const ang = yaw + ((a / FAN_A) * 2 - 1) * HALF, hit = this.world.firstOccluder(p, probe.set(p.x + Math.sin(ang) * range, p.y, p.z + Math.cos(ang) * range)), stop = hit === null ? range : Math.max(0.6, hit);
      for (let r = 0; r <= FAN_R; r++) { const d = 0.5 + (stop - 0.5) * (r / FAN_R), x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d; pos.setXYZ(r * (FAN_A + 1) + a, x, Math.max(0.05, this.world.sampleSurfaceWithRocks(x, z)) + 0.06, z); }
    }
    pos.needsUpdate = true;
  }
}
