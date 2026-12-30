import { BODY_R, SolidGrid } from './solidGrid';
import * as THREE from 'three';
import { MapManifestRecord } from '../data/dataLoader';
import type { RealisticAssetManager } from '../assets/assetManager';
import { Atmosphere, SkyMood } from './atmosphere';
import type { WeatherLook } from './atmosphere';
import { analyticHeight, buildTerrain, extentOf, fbm, GroundSet, HeightField, noise2 } from './terrain';
import type { Extent, TerrainSet } from './terrain';
import { NavGrid } from '../stealth/navGrid';
import { buildZones, EMPTY_LAYOUT, Layout } from './zones';
import { FollowerMark } from './follower';
import { NO_REFLECT_LAYER, REFLECT_ONLY_LAYER, Water, waveAt } from './water';
import { TRAITS } from './mapTraits';
import type { MapTrait, Region, Stage } from './mapTraits';
import { nhaPho, nui } from './landmarks';
import { buildVillage, buildYards } from './chase';
import type { ChaseHost } from './chase';
import { foliageMaterial, grassTuft, makeRng, makeTree, Placement, PlantDef, Rng, scatter, TreeKind, windUniform } from './plants';
import { beCa, cargoShip, cauDan, container, duThuyen, denDuong, gheMay, haiDang, karstGeometry, Kit, leu, MatSet, nhaGo, nhaSan, pier, thuyenBuom, xuongBaLa } from './kit';

/** Mặt phẳng đứng được (cầu, sàn, đỉnh đá), có thể xoay. */
export interface Platform { x: number; z: number; hw: number; hd: number; ry: number; topY: number }
/** Trụ đứng chắn tầm nhìn; soft = bụi cây, đi xuyên được. */
export interface Obstacle { x: number; z: number; r: number; y0: number; y1: number; soft?: boolean; tree?: boolean }

/** Lưới băm 8 m: tra vật cản quanh một điểm mà không phải dò cả bản đồ. */
const CELL = 8, key = (i: number, j: number) => (i + 512) * 1024 + (j + 512);
class SpatialHash<T> {
  private m = new Map<number, T[]>();
  private static none: never[] = [];
  public add(o: T, x0: number, z0: number, x1: number, z1: number) { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j), l = this.m.get(k); if (l) l.push(o); else this.m.set(k, [o]); } }
  public at(x: number, z: number): T[] { return this.m.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? SpatialHash.none; }
  public clear() { this.m.clear(); }
}

export interface BiomeLook {
  ground: GroundSet; rockAt: number; shoreTop: number; clarityM: number; mood: SkyMood; tint?: number;
  trees: [TreeKind, number][]; far: TreeKind[]; treeCount: number; bushes: number; grass: number; grassCol: number; reeds: number; reedCol: number;
  rocks: number; rockKeys: string[]; water: [number, number]; depth: number;
}
const G = (top: string, shore: string, bed: string, rock: string, rockTint = 0xffffff, topTint = 0xffffff, shoreTint?: number): GroundSet => ({ shoreTint, top, shore, bed, rock, scale: [3.2, 3, 4, 7], rockTint, topTint });

const LOOK: Record<string, BiomeLook> = {
  SEAsiaMekong: { ground: G('leafy_grass', 'brown_mud_leaves_01', 'brown_mud_03', 'cliff_side', 0xffffff, 0xb4d880, 0x9a9c80), rockAt: 0.35, shoreTop: 0.55, clarityM: 2.6, depth: 14, mood: { zenith: 0x3a74b4, horizon: 0xc2d2d4, haze: 0.0026 }, tint: 0x51583c, trees: [['broad', 2], ['palm', 2], ['bamboo', 3], ['banana', 2]], far: ['broad', 'palm', 'rain'], treeCount: 46, bushes: 40, grass: 5200, grassCol: 0x7f9a3e, reeds: 380, reedCol: 0x8fa04a, rocks: 7, rockKeys: ['boulder_01', 'rock_07'], water: [0.7, 0.16] },
  AmazonCongo: { ground: G('forest_leaves_02', 'brown_mud_leaves_01', 'brown_mud_03', 'cliff_side', 0xd8c8b0, 0xa4c884), rockAt: 0.35, shoreTop: 0.5, clarityM: 2.2, depth: 18, mood: { zenith: 0x4a7ca8, horizon: 0xc4d0c4, haze: 0.0042 }, tint: 0x4a3f22, trees: [['rain', 4], ['palm', 1], ['banana', 2], ['broad', 2]], far: ['rain', 'broad'], treeCount: 74, bushes: 80, grass: 2600, grassCol: 0x55803a, reeds: 160, reedCol: 0x6f9040, rocks: 4, rockKeys: ['boulder_01', 'rock_moss'], water: [0.55, 0.12] },
  MangroveEstuary: { ground: G('brown_mud_leaves_01', 'brown_mud_03', 'brown_mud_03', 'cliff_side', 0xffffff, 0xd0d0b8), rockAt: 0.4, shoreTop: 0.8, clarityM: 2.4, depth: 12, mood: { zenith: 0x3f7cba, horizon: 0xc8d6d8, haze: 0.0030 }, tint: 0x4c5a40, trees: [['mangrove', 6], ['palm', 1]], far: ['mangrove', 'broad'], treeCount: 60, bushes: 26, grass: 1500, grassCol: 0x7a8f48, reeds: 220, reedCol: 0x7f9448, rocks: 2, rockKeys: ['boulder_01'], water: [0.75, 0.2] },
  TropicalCoralReef: { ground: G('leafy_grass', 'coast_sand_01', 'aerial_beach_01', 'marble_cliff_01', 0xb8b8b0, 0xbcd890, 0xf4e4c4), rockAt: 0.32, shoreTop: 2.3, clarityM: 13, depth: 22, mood: { zenith: 0x2468bc, horizon: 0xb8d6e0, haze: 0.0019 }, tint: 0x1f8f8c, trees: [['palm', 5], ['broad', 1]], far: ['palm', 'broad'], treeCount: 34, bushes: 34, grass: 1700, grassCol: 0x86a048, reeds: 0, reedCol: 0, rocks: 12, rockKeys: ['boulder_02', 'boulder_04', 'rock_09'], water: [0.85, 0.5] },
  NorthAmericaTemperate: { ground: G('leafy_grass', 'gravel_ground_01', 'brown_mud_03', 'rock_face_03', 0xb8b4ac, 0xb0d47c), rockAt: 0.34, shoreTop: 0.7, clarityM: 4, depth: 16, mood: { zenith: 0x2f6cb4, horizon: 0xbcd2e0, haze: 0.0018 }, tint: 0x35563f, trees: [['conifer', 4], ['broad', 3], ['birch', 1]], far: ['conifer', 'broad', 'conifer'], treeCount: 66, bushes: 36, grass: 4600, grassCol: 0x7e9446, reeds: 300, reedCol: 0x9a9a55, rocks: 10, rockKeys: ['boulder_01', 'rock_07', 'rock_moss'], water: [0.7, 0.18] },
  AlpineMountainStream: { ground: G('leafy_grass', 'gravel_ground_01', 'gravel_ground_01', 'rock_face_03', 0xaab0b4, 0x9ccc74), rockAt: 0.3, shoreTop: 0.9, clarityM: 7, depth: 6, mood: { zenith: 0x2360b0, horizon: 0xc4dcec, haze: 0.0016 }, tint: 0x3f7a78, trees: [['conifer', 6], ['birch', 1]], far: ['conifer'], treeCount: 80, bushes: 30, grass: 3800, grassCol: 0x86984a, reeds: 0, reedCol: 0, rocks: 22, rockKeys: ['boulder_01', 'rock_07', 'rock_moss', 'boulder_05'], water: [1.35, 0.7] },
  EuropeanCarpRiver: { ground: G('leafy_grass', 'brown_mud_leaves_01', 'brown_mud_03', 'cliff_side', 0xffffff, 0xacd078), rockAt: 0.36, shoreTop: 0.55, clarityM: 3.4, depth: 14, mood: { zenith: 0x447cb4, horizon: 0xc8d8de, haze: 0.0024 }, tint: 0x40543a, trees: [['birch', 4], ['willow', 2], ['broad', 3]], far: ['broad', 'birch', 'conifer'], treeCount: 58, bushes: 40, grass: 5400, grassCol: 0x7d9a44, reeds: 460, reedCol: 0xa09a5c, rocks: 5, rockKeys: ['boulder_01', 'rock_07'], water: [0.55, 0.12] },
  NordicFjord: { ground: G('leafy_grass', 'gravel_ground_01', 'gravel_ground_01', 'rock_face_03', 0xb4bcc4, 0xa4c47c), rockAt: 0.24, shoreTop: 0.9, clarityM: 8, depth: 30, mood: { zenith: 0x3e6a94, horizon: 0xb4c6d2, haze: 0.0022 }, tint: 0x1f4a58, trees: [['conifer', 3], ['birch', 1]], far: ['conifer'], treeCount: 36, bushes: 26, grass: 3400, grassCol: 0x8a9450, reeds: 0, reedCol: 0, rocks: 18, rockKeys: ['boulder_01', 'rock_09', 'boulder_05'], water: [0.9, 0.45] },
  ArcticIceTundra: { ground: G('snow_02', 'snow_02', 'gravel_ground_01', 'rock_face_03', 0xb8c4d0), rockAt: 0.36, shoreTop: 0.2, clarityM: 9, depth: 20, mood: { zenith: 0x4678ac, horizon: 0xd2e0ea, haze: 0.0032 }, tint: 0x1f4f62, trees: [['conifer', 1]], far: ['conifer'], treeCount: 22, bushes: 0, grass: 0, grassCol: 0, reeds: 0, reedCol: 0, rocks: 9, rockKeys: ['boulder_01', 'boulder_05'], water: [0.55, 0.4] },
  SurfAndRock: { ground: G('leafy_grass', 'coast_sand_01', 'aerial_beach_01', 'cliff_side', 0xb0a090, 0xc0d480), rockAt: 0.24, shoreTop: 2.0, clarityM: 6, depth: 18, mood: { zenith: 0x2f72b8, horizon: 0xc2d6de, haze: 0.0024 }, tint: 0x24606a, trees: [['palm', 1], ['broad', 1]], far: ['broad'], treeCount: 16, bushes: 44, grass: 3600, grassCol: 0x9a9a50, reeds: 0, reedCol: 0, rocks: 30, rockKeys: ['boulder_02', 'boulder_04', 'boulder_05', 'rock_09'], water: [1.3, 1.6] },
  OffshorePelagic: { ground: G('gravel_ground_01', 'gravel_ground_01', 'gravel_ground_01', 'rock_face_03'), rockAt: 0.9, shoreTop: 1, clarityM: 16, depth: 30, mood: { zenith: 0x1c5cb0, horizon: 0xb0cfe2, haze: 0.0014 }, tint: 0x0c3a66, trees: [], far: [], treeCount: 0, bushes: 0, grass: 0, grassCol: 0, reeds: 0, reedCol: 0, rocks: 0, rockKeys: [], water: [1.1, 1.1] },
  UrbanHarbor: { ground: G('concrete_floor_worn_001', 'concrete_floor_worn_001', 'brown_mud_03', 'concrete_floor_worn_001'), rockAt: 0.9, shoreTop: 0.6, clarityM: 3.2, depth: 15, mood: { zenith: 0x4c7298, horizon: 0xbcc8cc, haze: 0.0036 }, tint: 0x2f4a4a, trees: [], far: [], treeCount: 0, bushes: 0, grass: 0, grassCol: 0, reeds: 0, reedCol: 0, rocks: 0, rockKeys: [], water: [0.7, 0.4] }
};

const FALL: THREE.ShaderMaterialParameters = { uniforms: { uT: windUniform }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform vec2 uT; varying vec2 vU; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float s=n(vec2(vU.x*22.0,vU.y*5.0+uT.x*2.6))*0.6+n(vec2(vU.x*50.0,vU.y*11.0+uT.x*4.4))*0.4; float e=smoothstep(0.0,0.16,vU.x)*smoothstep(1.0,0.84,vU.x); gl_FragColor=vec4(mix(vec3(0.55,0.68,0.74),vec3(0.97),s),e*(0.45+0.55*s)*smoothstep(0.0,0.05,vU.y)); }' };
const SMALL = ['crate', 'plastic_crate', 'bucket', 'fishing_supplies'];
const LAMPS = 4;
/** Trộn nét riêng của bản đồ vào bảng màu chung của vùng. */
function lookOf(b: BiomeLook, t: MapTrait['look']): BiomeLook {
  if (!t) return b;
  const { zenith, horizon, haze, top, shore, rock, topTint, rockTint, shoreTint, ...rest } = t, g = b.ground;
  return { ...b, ...rest, mood: { ...b.mood, zenith: zenith ?? b.mood.zenith, horizon: horizon ?? b.mood.horizon, haze: haze ?? b.mood.haze }, ground: { ...g, top: top ?? g.top, shore: shore ?? g.shore, rock: rock ?? g.rock, topTint: topTint ?? g.topTint, rockTint: rockTint ?? g.rockTint, shoreTint: shoreTint ?? g.shoreTint } };
}

export class WorldSceneBuilder {
  public worldGroup = new THREE.Group();
  private stillCount = 0;
  public atmosphere: Atmosphere;
  public water: Water;
  public follower: FollowerMark;
  public platforms: Platform[] = [];
  public obstacles: Obstacle[] = [];
  public submergedSnags: THREE.Vector3[] = [];
  /** Khu, chỗ nấp, lối thoát, hố giấu và tuyến tuần của bản đồ. */
  public layout: Layout = EMPTY_LAYOUT;
  public extent: Extent = extentOf('SEAsiaMekong', {});
  public nav!: NavGrid;
  public waterNav!: NavGrid;
  /** Va chạm tự lấy từ hình khối; `movers` là xuồng người chơi lái được, chỗ đậu thay đổi. */
  private grid: SolidGrid | null = null;
  private gridDone = 0;
  private roots = new WeakMap<THREE.BufferGeometry, Float32Array>();
  public movers: { x: number; z: number; ry: number }[] = [];
  private obHash = new SpatialHash<Obstacle>();
  private platHash = new SpatialHash<Platform>();
  private terrain: TerrainSet | null = null;
  private lods: { m: THREE.Object3D; x: number; z: number; r: number; min: number; max: number }[] = [];
  private lodT = 0;
  private reserve: [number, number, number][] = [];
  /** Mái che [x, z, nửa rộng, nửa dài], nền đường, điểm có vách mảnh, trục cửa thông, ô lưới có hàng rào. */
  private roofs: [number, number, number, number][] = []; private roads = new Set<string>(); private thin: [number, number][] = []; private passes: [number, number][] = []; private fences = new Set<number>();
  /** Các điểm dọc hàng rào, tường: để vẽ lên bản đồ giấy. */
  public get fenceMarks(): readonly [number, number][] { return this.thin; }
  public spawnPoint = new THREE.Vector3(0, 1.5, -5.5);
  public walkBounds = { minX: -60, maxX: 60, minZ: -38, maxZ: 40 };
  public look: BiomeLook = LOOK.SEAsiaMekong;
  public biomeId = 'SEAsiaMekong';

  private field = new HeightField((x, z) => analyticHeight('SEAsiaMekong', x, z, 1, 14), extentOf('OffshorePelagic', {}));
  private seed = 1;
  private trait: MapTrait = { note: '' };
  /** Lật trái phải bố cục để hai bản đồ cùng vùng không giống nhau. */
  private side: 1 | -1 = 1;
  private clears: [number, number, number][] = [];
  public isles: [number, number, number, number][] = [];
  private aurora: THREE.ShaderMaterial | null = null;
  private token = 0;
  private floats: { o: THREE.Object3D; y: number; k: number; ph: number }[] = [];
  private rings: { m: THREE.Mesh; age: number; life: number; grow: number; op: number }[] = [];
  private drops!: THREE.Points;
  private dropVel: THREE.Vector3[] = [];
  private dropNext = 0;
  private ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private ringTex: THREE.CanvasTexture;
  private dropTex: THREE.CanvasTexture;
  private mats: MatSet;
  private glow: THREE.MeshStandardMaterial;
  private lamps: THREE.PointLight[] = [];
  private lampPower: number[] = [];
  private treeCache = new Map<string, PlantDef>();
  private barkMat: THREE.MeshStandardMaterial;
  private leafMats = new Map<string, THREE.Material>();
  private beam: THREE.Mesh | null = null;
  private time = 0;

  constructor(private scene: THREE.Scene, private assets: RealisticAssetManager, renderer: THREE.WebGLRenderer) {
    this.atmosphere = new Atmosphere(scene, renderer);
    this.water = new Water(scene);
    this.follower = new FollowerMark(scene);
    scene.add(this.worldGroup);
    // Cả nghìn vật trong bản đồ đứng yên: mỗi khung chỉ tính lại vài thứ trôi trên nước và những gì thêm vào sau khi dựng xong.
    const G = this.worldGroup, full = G.updateMatrixWorld.bind(G);
    G.updateMatrixWorld = force => {
      if (force || !this.stillCount) { full(force); return; }
      for (const f of this.floats) f.o.updateMatrixWorld(); this.beam?.updateMatrixWorld();
      for (let i = this.stillCount; i < G.children.length; i++) G.children[i].updateMatrixWorld();
    };
    const T = (n: string, o: THREE.MeshStandardMaterialParameters = {}) => { const t = assets.groundTexture(n); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, roughnessMap: t.arm, normalScale: new THREE.Vector2(0.82, 0.82), vertexColors: true, roughness: 0.94, ...o }); };
    const V = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    this.glow = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xffc070, emissiveIntensity: 0 });
    this.barkMat = T('bark_brown_02', { roughness: 1.0, normalScale: new THREE.Vector2(1.1, 1.1) });
    this.mats = {
      planks: T('weathered_brown_planks', { side: THREE.DoubleSide }), bark: this.barkMat, thatch: T('thatch_roof_angled', { roughness: 1 }), iron: T('corrugated_iron_02', { roughness: 0.82, metalness: 0.25 }),
      concrete: T('concrete_floor_worn_001'), rock: T('cliff_side'), karst: T('marble_cliff_01', { roughness: 0.98 }), plain: V({ roughness: 0.56, side: THREE.DoubleSide }), metal: V({ roughness: 0.34, metalness: 0.82, envMapIntensity: 1.35 }),
      glass: V({ roughness: 0.06, metalness: 0.25, envMapIntensity: 1.9 }), glow: this.glow, net: V({ roughness: 1, side: THREE.DoubleSide })
    };
    for (let i = 0; i < LAMPS; i++) { const l = new THREE.PointLight(0xffa954, 0, 30, 1.45); this.lamps.push(l); scene.add(l); }
    // Kết cấu gợn sóng tròn mềm và giọt nước tròn mịn (hết bị hình vuông trắng và vòng tròn cứng)
    const mkCircle = (ring: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d')!;
      if (ring) {
        const gr = g.createRadialGradient(64, 64, 34, 64, 64, 62);
        gr.addColorStop(0, 'rgba(215,232,240,0)');
        gr.addColorStop(0.58, 'rgba(215,232,240,0.32)');
        gr.addColorStop(0.76, 'rgba(235,245,250,0.52)');
        gr.addColorStop(0.9, 'rgba(215,232,240,0.16)');
        gr.addColorStop(1, 'rgba(215,232,240,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      } else {
        const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60);
        gr.addColorStop(0, 'rgba(245,252,255,0.95)');
        gr.addColorStop(0.45, 'rgba(220,238,248,0.55)');
        gr.addColorStop(1, 'rgba(220,238,248,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      }
      return new THREE.CanvasTexture(c);
    };
    this.ringTex = mkCircle(true);
    this.dropTex = mkCircle(false);
    // Một gợn ẩn giữ sẵn bộ shader: không có nó thì con cá quẫy đầu tiên làm khựng gần 100 ms.
    const keep = new THREE.Mesh(this.ringGeo, this.ringMat(0)); keep.visible = false; keep.position.y = -90; scene.add(keep);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(260 * 3).fill(-50), 3));
    this.drops = new THREE.Points(g, new THREE.PointsMaterial({ map: this.dropTex, color: 0xe8f4f8, size: 0.16, transparent: true, opacity: 0.72, depthWrite: false }));
    this.drops.frustumCulled = false;
    this.drops.layers.set(NO_REFLECT_LAYER);
    this.dropVel = Array.from({ length: 260 }, () => new THREE.Vector3());
    scene.add(this.drops);
  }

  /** Mỗi vật liệu dùng chung một mảnh nhỏ, để biên dịch shader sẵn trong lúc người chơi còn ở màn hình mở đầu. */
  public warmUp(): THREE.Group {
    const k = new Kit(), g = new THREE.Group();
    for (const m of Object.keys(this.mats) as (keyof MatSet)[]) k.box(m, 1, 1, 1);
    g.add(k.build(this.mats, true), k.build(this.mats, false));
    return g;
  }

  /** Dựng một vật bằng bộ vật liệu chung, dùng cho ca nô, drone, bao cá. */
  public buildProp(fn: (k: Kit) => void, shadow = false): THREE.Group { const k = new Kit(); fn(k); return k.build(this.mats, shadow); }

  // ───── Tra cứu ─────
  public sampleTerrainHeight = (x: number, z: number): number => this.field.sample(x, z);

  private platformAt(x: number, z: number): number {
    let top = -Infinity;
    for (const p of this.platHash.at(x, z)) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.ry), s = Math.sin(p.ry);
      if (Math.abs(dx * c - dz * s) <= p.hw && Math.abs(dx * s + dz * c) <= p.hd) top = Math.max(top, p.topY);
    }
    return top;
  }
  public sampleSurfaceWithRocks(x: number, z: number): number { return Math.max(this.field.sample(x, z), this.platformAt(x, z)); }

  public blocked(x: number, z: number, y: number): boolean {
    for (const o of this.obHash.at(x, z)) if (!o.soft && o.y1 > y + 2 && o.y0 < y + 1.6) { const dx = x - o.x, dz = z - o.z, r = o.r + 0.26; if (dx * dx + dz * dz < r * r) return true; }
    return !!this.grid?.hits(x, z, y);
  }
  /** Tâm người đã nằm lọt trong vật (vừa bị đẩy, vừa xuống xuồng): khi đó mới cho bước xuyên ra ngoài. */
  public trapped(x: number, z: number, y: number): boolean {
    if (this.grid?.hits(x, z, y, 0)) return true;
    for (const o of this.obHash.at(x, z)) if (!o.soft && o.y1 > y + 2 && o.y0 < y + 1.6 && Math.hypot(x - o.x, z - o.z) < o.r) return true;
    return y < 0.3 && this.movers.some(m => Math.hypot(x - m.x, z - m.z) < 1.6);
  }
  /** Lõi thân người (bán kính nhỏ hơn vỏ va chạm) có đâm sâu vào vật không: dùng để trượt thoát ra khi bị kẹt mép vật mà vẫn không xuyên tường. */
  public hitsCore(x: number, z: number, y: number): boolean {
    if (this.grid?.hits(x, z, y, 0.06)) return true;
    for (const o of this.obHash.at(x, z)) if (!o.soft && o.y1 > y + 2 && o.y0 < y + 1.6 && Math.hypot(x - o.x, z - o.z) < o.r + 0.04) return true;
    if (y < 0.3) for (const m of this.movers) { const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > 9) continue; const s = Math.sin(m.ry), c = Math.cos(m.ry), u = Math.max(-1.5, Math.min(1.5, dx * s + dz * c)); if (Math.hypot(dx - s * u, dz - c * u) < 0.42) return true; }
    return false;
  }
  /** Như `blocked`, thêm xuồng đang đậu. `skip`: chiếc mình đang ngồi. */
  public bumps(x: number, z: number, y: number, skip: object | null = null): boolean {
    if (this.blocked(x, z, y)) return true;
    if (y < 0.3) for (const m of this.movers) { if (m === skip) continue; const dx = x - m.x, dz = z - m.z; if (dx * dx + dz * dz > 9) continue; const s = Math.sin(m.ry), c = Math.cos(m.ry), u = Math.max(-1.5, Math.min(1.5, dx * s + dz * c)); if (Math.hypot(dx - s * u, dz - c * u) < 0.5 + BODY_R) return true; }
    return false;
  }
  /** Chỗ đặt chân tính cả đỉnh vật (thùng, đá, mạn thuyền) với tới được từ độ cao y. */
  public footing(x: number, z: number, y: number, reach = 2): number { return Math.max(this.sampleSurfaceWithRocks(x, z), this.grid?.top(x, z, y, reach) ?? -Infinity); }
  /** Đưa hình vừa dựng vào lưới va chạm. */
  private solidify() {
    const L = this.worldGroup.children;
    for (let i = this.gridDone; i < L.length; i++) { const o = L[i]; if (o === this.terrain?.group || o === this.terrain?.rough || (o as THREE.InstancedMesh).isInstancedMesh) continue; o.updateMatrixWorld(true); this.grid!.add(o); }
    this.gridDone = L.length;
  }
  public coverAt(x: number, z: number): number {
    let c = 0;
    for (const o of this.obHash.at(x, z)) { const d = Math.hypot(x - o.x, z - o.z) - o.r; if (d < 1.3) c = Math.max(c, 1 - Math.max(0, d) / 1.3); }
    return c;
  }
  private hitObstacle(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number | null {
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    let best: number | null = null;
    if (L2 < 0.01) return null;
    const L = Math.sqrt(L2), n = Math.ceil(L / 4);
    let cell: Obstacle[] | null = null;
    for (let s = 0; s <= n; s++) { const list = this.obHash.at(ax + (dx * s) / n, az + (dz * s) / n); if (list === cell) continue; cell = list; for (const o of list) {
      const t = ((o.x - ax) * dx + (o.z - az) * dz) / L2;
      if (t <= 0.02 || t >= 0.98) continue;
      const px = ax + dx * t - o.x, pz = az + dz * t - o.z;
      if (px * px + pz * pz > o.r * o.r) continue;
      const y = ay + (by - ay) * t;
      if (y > o.y0 && y < o.y1 && (best === null || t < best)) best = t;
    } }
    return best;
  }
  public lineOfSight(from: THREE.Vector3, to: THREE.Vector3, targetH: number): boolean {
    const ay = from.y + 1.62, by = to.y + targetH;
    if (this.hitObstacle(from.x, ay, from.z, to.x, by, to.z) !== null) return false;
    const n = Math.max(10, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 2.5));
    for (let i = 1; i < n; i++) { const t = i / n; if (this.sampleSurfaceWithRocks(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t) > ay + (by - ay) * t) return false; }
    return true;
  }
  /** Khoảng cách tới vật chắn đầu tiên ở tầm ngực, null nếu thoáng. */
  public firstOccluder(a: THREE.Vector3, b: THREE.Vector3): number | null {
    const t = this.hitObstacle(a.x, a.y + 1.1, a.z, b.x, a.y + 1.1, b.z);
    return t === null ? null : t * Math.hypot(b.x - a.x, b.z - a.z);
  }
  public cameraClearance(pivot: THREE.Vector3, dir: THREE.Vector3, max: number): number {
    for (let d = 0.35; d <= max; d += 0.15) {
      const x = pivot.x + dir.x * d, y = pivot.y + dir.y * d, z = pivot.z + dir.z * d;
      const top = this.platformAt(x, z);
      if (this.field.sample(x, z) > y - 0.2 || (top > y - 0.15 && top - y < 1.2)) return Math.max(0.5, d - 0.25);
      for (const o of this.obHash.at(x, z)) if (!o.soft && y > o.y0 && y < o.y1 + 0.1) { const dx = x - o.x, dz = z - o.z, r = o.r + 0.18; if (dx * dx + dz * dz < r * r) return Math.max(0.5, d - 0.25); }
    }
    return max;
  }
  /** Có tán cây lớn che trên đầu: drone không nhìn xuống được. */
  public canopyAt(x: number, z: number): boolean { for (const [a, b, hw, hd] of this.roofs) if (Math.abs(x - a) < hw && Math.abs(z - b) < hd) return true; for (const o of this.obHash.at(x, z)) if (o.tree && Math.hypot(x - o.x, z - o.z) < 2.4) return true; return false; }
  public waveHeight(x: number, z: number) { return waveAt(x, z, this.water.time, this.water.amp); }
  public surfaceNameAt(x: number, z: number): string {
    if (this.platformAt(x, z) > this.field.sample(x, z)) return this.biomeId === 'ArcticIceTundra' ? 'Mặt băng' : this.biomeId === 'UrbanHarbor' ? 'Bê tông' : 'Sàn gỗ / đá';
    const y = this.field.sample(x, z), top = y > this.look.shoreTop;
    const t = top ? this.look.ground.top : this.look.ground.shore;
    return /sand|beach/.test(t) ? 'Bãi cát' : /mud/.test(t) ? 'Bùn ven bờ' : /snow/.test(t) ? 'Tuyết' : /gravel/.test(t) ? 'Bờ sỏi' : /concrete/.test(t) ? 'Bê tông' : /leaves/.test(t) ? 'Lá mục' : 'Bờ cỏ';
  }

  // ───── Hiệu ứng mặt nước ─────
  private ringMat(op: number) { return new THREE.MeshBasicMaterial({ map: this.ringTex, color: 0xdcecf2, transparent: true, opacity: op * 0.78, depthWrite: false }); }
  private ring(x: number, z: number, r0: number, life: number, grow: number, op: number) {
    if (this.rings.length > 40) return;
    const m = new THREE.Mesh(this.ringGeo, this.ringMat(op));
    m.position.set(x, 0.035, z);
    m.scale.setScalar(r0);
    m.renderOrder = 11;
    m.layers.set(NO_REFLECT_LAYER);
    this.scene.add(m);
    this.rings.push({ m, age: 0, life, grow, op });
  }
  public spawnRipple(pos: THREE.Vector3, size: number) { this.ring(pos.x, pos.z, size * 0.25, 2.2, size * 0.75, 0.34); this.ring(pos.x, pos.z, size * 0.08, 2.6, size * 0.5, 0.24); }
  public spawnSplash(pos: THREE.Vector3, scale = 1) {
    this.ring(pos.x, pos.z, 0.18 * scale, 1.6, 1.9 * scale, 0.6);
    this.ring(pos.x, pos.z, 0.06 * scale, 2.1, 1.25 * scale, 0.45);
    const p = this.drops.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < Math.min(60, 26 * scale); i++) {
      const k = this.dropNext++ % 260, a = Math.random() * 6.28, s = Math.random() * 1.5 * scale;
      p.setXYZ(k, pos.x + Math.cos(a) * 0.1, 0.05, pos.z + Math.sin(a) * 0.1);
      this.dropVel[k].set(Math.cos(a) * s, (1.4 + Math.random() * 2.4) * Math.sqrt(scale), Math.sin(a) * s);
    }
  }

  public tick(dt: number, elapsed: number, wind: number, current: THREE.Vector2, polarized: boolean, env: { timeOfDay: number; sunElevationDeg: number; cloudCover01: number; wx?: WeatherLook }, focus: THREE.Vector3) {
    this.time = elapsed;
    if ((this.lodT -= dt) <= 0) { this.lodT = 0.2; this.updateLod(focus.x, focus.z); }
    const open = this.biomeId === 'OffshorePelagic' || this.biomeId === 'SurfAndRock';
    const amp = this.biomeId === 'ArcticIceTundra' ? 0.02 : THREE.MathUtils.clamp((open ? 0.11 : 0.022) + wind * (open ? 0.016 : 0.0075), 0.02, 0.34);
    this.water.update(elapsed, amp, current, polarized, dt, focus);
    this.atmosphere.update(elapsed, env.timeOfDay, env.sunElevationDeg, env.cloudCover01, focus, env.wx);
    windUniform.value.set(elapsed, 0.35 + wind * 0.13);
    const n = this.atmosphere.night01;
    this.glow.emissiveIntensity = n * 1.85;
    this.lamps.forEach((l, i) => (l.intensity = (this.lampPower[i] ?? 0) * n));
    if (this.aurora) { this.aurora.uniforms.uT.value = elapsed; this.aurora.uniforms.uK.value = n * (1 - env.cloudCover01 * 0.8); }
    if (this.beam) { this.beam.rotation.y = elapsed * 0.7; (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.1 * n; this.beam.visible = n > 0.02; }

    for (const f of this.floats) {
      f.o.position.y = f.y + this.waveHeight(f.o.position.x, f.o.position.z) * f.k + Math.sin(elapsed * 1.1 + f.ph) * 0.012;
      f.o.rotation.z = Math.sin(elapsed * 0.9 + f.ph) * 0.018 * f.k;
      f.o.rotation.x = Math.sin(elapsed * 0.7 + f.ph * 2) * 0.012 * f.k;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      r.m.scale.addScalar(dt * r.grow);
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r.age / r.life) * r.op;
      if (r.age >= r.life) { this.scene.remove(r.m); (r.m.material as THREE.Material).dispose(); this.rings.splice(i, 1); }
    }
    const p = this.drops.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 260; i++) if (p.getY(i) > -1) { const v = this.dropVel[i]; v.y -= 9.8 * dt; const y = p.getY(i) + v.y * dt; p.setXYZ(i, p.getX(i) + v.x * dt, y < 0 ? -50 : y, p.getZ(i) + v.z * dt); }
    p.needsUpdate = true;
  }

  // ───── Dựng bản đồ ─────
  private clearWorld() {
    for (const r of this.rings) { this.scene.remove(r.m); (r.m.material as THREE.Material).dispose(); }
    this.rings = [];
    this.worldGroup.traverse(o => {
      const m = o as THREE.Mesh;
      if ((o as THREE.InstancedMesh).isInstancedMesh) { (o as THREE.InstancedMesh).dispose(); if (m.geometry.userData.shared) m.geometry.dispose(); }
      if (o.userData.own && m.isMesh) { m.geometry.dispose(); if (o.userData.ownMat) (m.material as THREE.Material).dispose(); }
    });
    this.worldGroup.clear(); this.stillCount = 0;
    this.terrain?.dispose(); this.terrain = null;
    this.assets.releaseGpu();
    this.roads.clear(); this.obHash.clear(); this.platHash.clear(); this.lods = []; this.reserve = []; this.layout = EMPTY_LAYOUT;
    this.grid = null; this.gridDone = 0;
    this.platforms = []; this.obstacles = []; this.submergedSnags = []; this.floats = []; this.lampPower = []; this.clears = []; this.beam = null; this.aurora = null;
  }

  /** Trả về false nếu trong lúc nạp đã có bản đồ khác được yêu cầu. */
  public async buildForMap(map: MapManifestRecord): Promise<boolean> {
    const token = ++this.token, trait = TRAITS[map.mapId] ?? { note: '' }, look = lookOf(LOOK[map.biomeId] ?? LOOK.SEAsiaMekong, trait.look);
    const models = this.modelsOf(trait);
    const coral = map.biomeId === 'TropicalCoralReef';
    [look.ground.top, look.ground.shore, look.ground.bed, look.ground.rock].forEach(t => this.assets.groundTexture(t));
    await Promise.all([
      this.assets.ensureProps([...look.rockKeys, ...SMALL, 'stump', 'dead_trunk', 'dead_trunk_02', ...(coral ? ['coral_reef'] : []), ...models, 'tacklebox', ...(map.biomeId === 'SEAsiaMekong' ? ['lotus'] : []), ...(['OffshorePelagic', 'UrbanHarbor', 'SurfAndRock'].includes(map.biomeId) ? ['lifebuoy', 'buoy', 'drum'] : [])]),
      this.assets.texturesReady()
    ]);
    if (token !== this.token) return false;

    // Dựng một mạch mất 2–4 giây, nên cứ xong một phần lại nhường cho giao diện và tiếng máy xe. Khung hình chính đang tắt nên không ai đọc bản đồ dở dang.
    const busy = async () => { await new Promise(r => setTimeout(r)); return token !== this.token; };
    this.clearWorld();
    this.look = look;
    this.trait = trait;
    this.biomeId = map.biomeId;
    let h = 0;
    for (const c of map.mapId) h = (h * 31 + c.charCodeAt(0)) | 0;
    this.seed = Math.abs(h) % 997;
    this.side = this.seed % 2 ? 1 : -1;
    const shape = { ...trait.shape, isles: trait.shape?.isles?.map(([x, z, r, t]) => [x * this.side, z, r, t] as [number, number, number, number]) };
    this.extent = extentOf(map.biomeId, shape);
    // Hồ và sông rộng nào chưa có đảo thì thêm một cồn đất để chèo ra trốn.
    if (['SEAsiaMekong', 'AmazonCongo', 'NorthAmericaTemperate', 'EuropeanCarpRiver'].includes(map.biomeId) && (shape.width ?? 182) > 140 && !shape.isles?.some(i => i[3] >= 4)) shape.isles = [...(shape.isles ?? []), [-105 * this.side, 74, 17, 5]];
    this.isles = shape.isles ?? [];
    this.field = new HeightField((x, z) => analyticHeight(this.biomeId, x, z, this.seed, look.depth, shape), this.extent);
    if (await busy()) return false;
    const rng = makeRng(this.seed + 11);

    const tint = new THREE.Color(look.tint ?? map.waterTintHex).lerp(new THREE.Color(map.waterTintHex), 0.25);
    this.atmosphere.setBiome(look.mood, tint, look.clarityM);
    this.water.setStyle(look.water[0], look.water[1]);
    this.water.setDepth(this.field.data, this.field.w, this.field.h, this.field.x0 - 0.5, this.field.z0 - 0.5, this.field.w, this.field.h);

    const ground = (this.terrain = buildTerrain(this.field, this.extent, look.ground, n => this.assets.groundTexture(n), { rockAt: look.rockAt, shoreTop: look.shoreTop }));
    ground.group.traverse(o => o.layers.set(NO_REFLECT_LAYER));
    ground.rough.layers.set(REFLECT_ONLY_LAYER);
    this.worldGroup.add(ground.group, ground.rough);

    if (await busy()) return false;
    this.spawnPoint.set(0, 0, -5.5);
    this.walkBounds = { minX: this.extent.minX + 2, maxX: this.extent.maxX - 2, minZ: this.extent.minZ + 2, maxZ: this.extent.maxZ - 2 };
    this.buildLandmarks(rng, map);
    this.isleTrees(rng);
    trait.marks?.(this.stage(rng));
    if (await busy()) return false;
    this.roofs = []; this.thin = []; this.passes = []; this.fences.clear();
    const chase = this.chaseHost(rng); let garden: { x: number; z: number }[] = [];
    if (trait.chase === 'village') garden = buildVillage(chase);
    if (trait.beam) this.addBeam(trait.beam[0] * this.side, trait.beam[1], trait.beam[2]);
    this.spawnPoint.y = this.sampleSurfaceWithRocks(this.spawnPoint.x, this.spawnPoint.z);
    this.grid = new SolidGrid(this.extent, (x, z) => this.sampleSurfaceWithRocks(x, z)); this.solidify();
    if (await busy()) return false;
    this.layout = buildZones({
      biome: this.biomeId, seed: this.seed, side: this.side, look, rng, extent: this.extent, spawn: this.spawnPoint, isles: this.isles, mats: this.mats, bare: !!trait.bare, port: trait.port,
      surface: (x, z) => this.sampleSurfaceWithRocks(x, z), ground: (x, z) => this.y(x, z), blocked: (x, z, y) => this.blocked(x, z, y), paved: (x, z) => this.canopyAt(x, z) || this.roads.has(`${Math.floor(x)},${Math.floor(z)}`),
      finish: (k, x, y, z, ry, float) => this.finish(k, x, y, z, ry, float), solid: (x, z, r, y0, y1, soft) => this.solid(x, z, r, y0, y1, soft), plat: (x, z, w, d, y, ry) => this.plat(x, z, w, d, y, ry),
      wall: (x, z, w, d, ry, y0, y1) => this.wall(x, z, w, d, ry, y0, y1), keep: (x, z, r) => { this.reserve.push([x, z, r]); }, tufts: items => this.tufts(items), snag: (x, y, z) => { this.submergedSnags.push(new THREE.Vector3(x, y, z)); }
    });
    if (await busy()) return false;
    if (garden.length) this.gardenTrees(garden, rng);
    buildYards(chase, trait.chase);
    if (await busy()) return false;
    this.placeRocks(rng);
    this.placeSnags(rng);
    this.solidify();
    if (await busy()) return false;
    this.placePlants(rng);
    if (await busy()) return false;
    this.nav = this.makeNav(this.layout.small ? 0.25 : 2.5); this.seal(); // lối đi bên hông tàu chỉ rộng nửa mét
    this.waterNav = new NavGrid(this.extent, 5, (x, z) => this.y(x, z) < -1.1 && this.platformAt(x, z) < -1 && !this.blocked(x, z, -0.6));
    if (await busy()) return false;
    this.layout.settle(this.nav, this.spawnPoint);
    this.updateLod(this.spawnPoint.x, this.spawnPoint.z);
    this.lamps.forEach((l, i) => { if (this.lampPower[i] === undefined) l.position.set(0, -80, 0); });
    this.worldGroup.updateMatrixWorld(true);
    this.worldGroup.traverse(o => { o.matrixAutoUpdate = false; });
    for (const f of this.floats) { f.o.matrixAutoUpdate = true; }
    if (this.beam) this.beam.matrixAutoUpdate = true;
    this.stillCount = this.worldGroup.children.length;
    return true;
  }

  private chaseHost(rng: Rng): ChaseHost {
    return {
      biome: this.biomeId, rng, extent: this.extent, mats: this.mats, navCell: 2.5, ground: (x, z) => this.y(x, z), free: (x, z, pad) => this.open(x, z, pad) && Math.hypot(x - this.spawnPoint.x, z - this.spawnPoint.z) > 14,
      finish: (k, x, y, z, ry) => { const g = this.finish(k, x, y, z, ry); g.traverse(o => o.layers.set(NO_REFLECT_LAYER)); return g; }, solid: (x, z, r, y0, y1, soft) => this.solid(x, z, r, y0, y1, soft), wall: (x, z, w, d, ry, y0, y1) => this.wall(x, z, w, d, ry, y0, y1),
      plat: (x, z, w, d, y, ry) => { this.plat(x, z, w, d, y, ry); for (let i = Math.floor(x - w / 2); i <= x + w / 2; i++) for (let j = Math.floor(z - d / 2); j <= z + d / 2; j++) this.roads.add(`${i},${j}`); },
      keep: (x, z, r) => { this.reserve.push([x, z, r]); }, shut: (x, z) => { this.thin.push([x, z]); }, pass: (x, z) => { this.passes.push([x, z]); }, roof: (x, z, hw, hd) => { this.roofs.push([x, z, hw, hd]); }, lamp: (x, y, z, p) => this.lamp(x, y, z, p)
    };
  }
  private gardenTrees(at: { x: number; z: number }[], rng: Rng) {
    const by: Partial<Record<TreeKind, Placement[]>> = {};
    for (const p of at) { if (!this.open(p.x, p.z, 0.4)) continue; const k: TreeKind = rng() < 0.45 ? 'banana' : rng() < 0.5 ? 'palm' : 'broad'; (by[k] ??= []).push({ x: p.x, y: this.y(p.x, p.z) - 0.05, z: p.z, s: 0.7 + rng() * 0.35, r: rng() * 6.28 }); }
    for (const [k, l] of Object.entries(by)) this.trees(k as TreeKind, l!, 2, true);
  }
  /** Đóng những ô bị hàng rào, vách mảnh cắt ngang; mở trục nhà thông hai đầu. */
  private seal() {
    const n = this.nav; for (const [x, z] of this.thin) { const k = n.idx(x, z); if (k >= 0) { n.open[k] = 0; this.fences.add(k); } }
    for (const [x, z] of this.passes) { const k = n.idx(x, z), y = this.sampleSurfaceWithRocks(x, z); if (k >= 0 && !this.blocked(x, z, y)) { n.open[k] = 1; this.fences.delete(k); } }
  }
  /** Giữa hai điểm có hàng rào, vách mảnh chắn: người gác phải đi vòng. */
  public fenced(ax: number, az: number, bx: number, bz: number): boolean {
    if (!this.fences.size) return false; const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.8);
    for (let i = 0; i <= n; i++) if (this.fences.has(this.nav.idx(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n))) return true; return false;
  }
  private makeNav(cell: number) {
    const b = this.walkBounds;
    return new NavGrid(this.extent, cell, (x, z) => {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
      const y = this.sampleSurfaceWithRocks(x, z);
      if (y < -0.35 || this.blocked(x, z, y)) return false;
      if (this.layout.small) return true; // boong tàu phẳng, sát mép vẫn đi được
      const dx = this.sampleSurfaceWithRocks(x + 1, z) - y, dz = this.sampleSurfaceWithRocks(x, z + 1) - y;
      return Math.abs(dx) < 1.15 && Math.abs(dz) < 1.15;
    });
  }
  /** Bật bản chi tiết ở gần, bản đơn giản ở xa, ẩn hẳn cỏ ngoài tầm nhìn. */
  private updateLod(x: number, z: number) {
    this.terrain?.update(x, z);
    for (const l of this.lods) { const d = Math.max(0, Math.hypot(l.x - x, l.z - z) - l.r); l.m.visible = d >= l.min && d < l.max; }
  }
  private lodSince(from: number, min: number, max: number) {
    for (let i = from; i < this.worldGroup.children.length; i++) { const m = this.worldGroup.children[i] as THREE.InstancedMesh, s = m.boundingSphere; if (s) this.lods.push({ m, x: s.center.x, z: s.center.z, r: s.radius * 0.7, min, max }); }
  }
  /** Bụi lau cao quá đầu, dày đủ để chui vào. */
  private tufts(items: Placement[]) { this.grass('h', grassTuft(17, 1.9, 0.024, 0.36, 13), this.look.reedCol || this.look.grassCol || 0x8f9a50, 0.05, items, 40, false, 150); }
  private y(x: number, z: number) { return this.field.sample(x, z); }
  private finish(k: Kit, x: number, y: number, z: number, ry = 0, floating = 0, shadow = true): THREE.Group {
    const g = k.build(this.mats, shadow);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.traverse(o => { o.userData.own = true; });
    this.worldGroup.add(g);
    if (floating) this.floats.push({ o: g, y, k: floating, ph: x + z });
    return g;
  }
  private lamp(x: number, y: number, z: number, power = 26) { const i = this.lampPower.length; if (i < LAMPS) { this.lamps[i].position.set(x, y, z); this.lampPower.push(power); } }
  private prop(key: string, h: number, x: number, y: number, z: number, ry = 0, shadow = true) {
    const r = this.assets.cloneProp(key, h, shadow);
    if (r) {
      r.obj.position.set(x, y, z); r.obj.rotation.y = ry; this.worldGroup.add(r.obj);
      if (h < 1.1 || y + h < 0.3 || z < -4) r.obj.traverse(o => o.layers.set(NO_REFLECT_LAYER)); // đồ nhỏ, đồ chìm: bóng nước không thấy
    }
    return r;
  }
  private plat(x: number, z: number, w: number, d: number, topY: number, ry = 0) { const p = { x, z, hw: w / 2, hd: d / 2, ry, topY }, c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = (w * c + d * s) / 2, ez = (w * s + d * c) / 2; this.platforms.push(p); this.platHash.add(p, x - ex, z - ez, x + ex, z + ez); }
  private solid(x: number, z: number, r: number, y0: number, y1: number, soft = false, tree = false) { const o = { x, z, r, y0, y1, soft, tree }, m = r + 1.6; this.obstacles.push(o); this.obHash.add(o, x - m, z - m, x + m, z + m); }
  /** Rải trụ chắn dọc một hình chữ nhật (nhà, container). */
  private wall(x: number, z: number, w: number, d: number, ry: number, y0: number, y1: number) {
    const r = Math.min(w, d) / 2, L = Math.max(w, d), n = Math.max(1, Math.ceil(L / (r * 1.2))), c = Math.cos(ry), s = Math.sin(ry);
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : -L / 2 + r + ((L - 2 * r) * i) / (n - 1), lx = w > d ? t : 0, lz = w > d ? 0 : t; this.solid(x + lx * c + lz * s, z - lx * s + lz * c, r * 1.08, y0, y1); }
  }
  /** Vùng cần thoáng: quanh chỗ đứng, trước mặt và trên các công trình. */
  private open(x: number, z: number, pad = 0): boolean {
    const dx = x - this.spawnPoint.x, dz = z - this.spawnPoint.z;
    if (dx * dx + dz * dz < Math.pow(4.5 + pad, 2)) return false;
    if (Math.abs(dx) < 5 + pad && dz > 0 && dz < 60) return false;
    for (const [rx, rz, r] of this.reserve) if ((x - rx) * (x - rx) + (z - rz) * (z - rz) < (r + pad) * (r + pad)) return false;
    for (const p of this.platforms) if (Math.hypot(x - p.x, z - p.z) < Math.hypot(p.hw, p.hd) + 0.4 + pad * 0.4) return false;
    for (const o of this.obHash.at(x, z)) if (!o.soft && Math.hypot(x - o.x, z - o.z) < o.r + 0.5 + pad * 0.6) return false;
    return true;
  }

  private buildLandmarks(rng: Rng, map: MapManifestRecord) {
    switch (this.biomeId) {
      case 'TropicalCoralReef': return this.buildHaLong(rng);
      case 'OffshorePelagic': return this.buildOffshore();
      case 'ArcticIceTundra': return this.buildArctic(rng);
      case 'UrbanHarbor': return this.buildHarbor(rng);
      case 'AlpineMountainStream': return this.buildAlpine(rng);
      case 'NordicFjord': return this.buildFjord();
      case 'SurfAndRock': return this.buildSurf();
      case 'SEAsiaMekong': return this.buildMekong(rng, map);
      case 'AmazonCongo': return this.buildAmazon(rng);
      case 'MangroveEstuary': return this.buildMangrove(rng);
      default: return this.buildLake(rng);
    }
  }

  private addPier(x: number, z0: number, w: number, len: number, rail = false) {
    x *= this.side;
    const k = new Kit(), y = 0.62;
    pier(k, w, len, y, 3.4, rail);
    this.finish(k, x, 0, z0);
    this.plat(x, z0 + len / 2, w, len, y + 0.03);
    this.prop('crate', 0.42, x - w * 0.28, y + 0.03, z0 + len * 0.55, 0.3);
    this.prop('bucket', 0.34, x + w * 0.3, y + 0.03, z0 + len - 0.8);
    this.prop('tacklebox', 0.3, x + w * 0.24, y + 0.03, z0 + len * 0.7, 0.8);
    const l = new Kit();
    l.cyl('bark', 0.05, 0.045, 2.1, [0, 1.05, 0], 0x9a8468); l.bar('metal', [0, 2.0, 0], [0.34, 2.0, 0], 0.012, 0x333333); l.sphere('glow', 0.085, [0.32, 1.84, 0], 0xffc878, 1.3); l.cyl('metal', 0.1, 0.03, 0.07, [0.32, 1.97, 0], 0x3a3a3a);
    this.finish(l, x + w / 2 - 0.1, y, z0 + len - 0.3, Math.PI);
    this.lamp(x + w / 2 - 0.42, y + 1.8, z0 + len - 0.3, 20);
  }
  private boat(fn: (k: Kit) => void, x: number, z: number, ry: number, y = 0, k = 1) { const kit = new Kit(); fn(kit); return this.finish(kit, x * this.side, y, z, ry * this.side, k); }
  private house(x: number, z: number, ry: number, o: Parameters<typeof nhaSan>[1]) {
    x *= this.side; ry *= this.side;
    const y = Math.max(this.y(x, z), 0.05), k = new Kit();
    nhaSan(k, o);
    this.finish(k, x, y, z, ry);
    this.wall(x, z, o.w, o.d, ry, y + o.h - 0.1, y + o.h + 3.4);
    this.lamp(x + Math.sin(ry) * (o.d / 2 + 1.4), y + o.h + 1.8, z + Math.cos(ry) * (o.d / 2 + 1.4), 30);
  }

  private buildMekong(rng: Rng, map: MapManifestRecord) {
    this.addPier(9.5, -2.2, 1.9, 12.5);
    if (this.trait.bare) return this.floatingPlants(rng, 11, 0.7);
    this.house(-22, 13, 1.0, { w: 4.6, d: 4.4, h: 1.5, roof: 'thatch', roofCol: 0xc9b184, wall: 0xb39674, drop: 4 });
    this.house(27, -8, -0.4, { w: 4.2, d: 4, h: 1.4, roof: 'iron', roofCol: 0x9a6a54, wall: 0x9db0a0, drop: 1.5 });
    this.boat(k => xuongBaLa(k), 6.9, 5.2, 0.12, 0.02);
    this.boat(k => xuongBaLa(k, 0x5f6f52), -14.5, 3.6, 1.1, 0.02);
    this.boat(k => gheMay(k), 17.5, 13, -2.5, 0.1);
    // Hồ thuỷ điện (Trị An, Dầu Tiếng…) có làng bè; các sông thì có thêm ghe.
    const lake = /Hồ/.test(map.displayNameVI) || this.seed % 2 === 0;
    if (lake) for (const [x, z, r] of [[-34, 46, 0.2], [-22, 58, -0.15], [-46, 62, 0.4], [38, 66, -0.3], [52, 54, 0.1]]) { this.boat(beCa, x, z, r, 0, 0.5); this.submergedSnags.push(new THREE.Vector3(x * this.side, -1.2, z)); }
    else { this.boat(k => gheMay(k, 0x3f7a4c), -28, 40, 1.9, 0.1); this.boat(k => gheMay(k, 0x9a4a34), 34, 52, -1.7, 0.1); }
    this.boat(k => xuongBaLa(k), -26, 50, 0.9, 0.02); this.boat(k => xuongBaLa(k), 26, 40, -0.6, 0.02);
    this.floatingPlants(rng, 15, 0.7);
  }

  /** Lục bình trôi thành dề và đầm sen ven bờ. */
  private floatingPlants(rng: Rng, mats: number, lotus: number) {
    const leaf = new THREE.CircleGeometry(0.11, 9).rotateX(-Math.PI / 2 + 0.35), hy: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.05 + i * 0.022, g = leaf.clone(); g.rotateY(a); g.translate(Math.cos(a) * d, 0.09 + (i % 3) * 0.035, Math.sin(a) * d); hy.push(g); }
    const hyg = mergeWithColor(hy), flower = mergeWithColor([new THREE.ConeGeometry(0.045, 0.16, 6).translate(0, 0.27, 0)]);
    const A: Placement[] = [], F: Placement[] = [], P: Placement[] = [], L: Placement[] = [], S: Placement[] = [];
    for (let m = 0; m < mats; m++) {
      let x = 0, z = 0, ok = false;
      for (let t = 0; t < 14 && !ok; t++) { x = (rng() - 0.5) * 100; z = 4 + rng() * 52; ok = this.y(x, z) < -0.35 && !(Math.abs(x) < 11 && z < 40) && this.platformAt(x, z) < 0; }
      if (!ok) continue;
      const R = 1 + rng() * 2.6, n = Math.round(R * R * 26);
      for (let i = 0; i < n; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * R, p = { x: x + Math.cos(a) * d * 1.5, y: 0, z: z + Math.sin(a) * d, s: 0.8 + rng() * 0.7, r: rng() * 6.28 }; A.push(p); if (rng() < 0.05) F.push(p); }
    }
    for (let i = 0; i < 520 * lotus; i++) {
      const side = rng() < 0.62 ? -1 : 1, x = side * (13 + rng() * 26), z = 1 + rng() * 15, h = this.y(x, z);
      if (h > -0.25 || h < -1.7 || noise2(x * 0.16 + 5, z * 0.16) < 0.42 || this.platformAt(x, z) > 0) continue;
      const up = rng() < 0.45;
      P.push({ x, y: up ? 0.22 + rng() * 0.4 : 0.015, z, s: 0.7 + rng() * 0.7, r: rng() * 6.28 });
      if (up) S.push({ x, y: 0, z, s: 1, r: 0 });
      if (rng() < 0.1) L.push({ x: x + 0.2, y: 0.62 + rng() * 0.25, z, s: 0.9 + rng() * 0.4, r: rng() * 6.28 });
    }
    const vc = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide, vertexColors: true });
    const pad = new THREE.CircleGeometry(0.36, 18, 0.16, 6.0).rotateX(-Math.PI / 2), pp = pad.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setY(i, Math.hypot(pp.getX(i), pp.getZ(i)) * 0.16);
    pad.computeVertexNormals();
    const petals = Array.from({ length: 11 }, (_, i) => { const g = new THREE.SphereGeometry(0.1, 6, 5); g.scale(0.42, 1.15, 0.16); g.translate(0, 0.1, 0); g.rotateX(0.25 + (i % 2) * 0.4); g.rotateY((i / 11) * 6.28); return g; });
    this.instanced(hyg, vc(0x5f8f34), A, 0.35); this.instanced(flower, vc(0xa88ad0), F); this.instanced(mergeWithColor([pad]), vc(0x4f8a3c), P, 0.3);
    this.instanced(mergeWithColor([new THREE.CylinderGeometry(0.012, 0.012, 1.2, 4).translate(0, -0.25, 0)]), vc(0x5a7a3a), S);
    if (this.assets.propMeshes('lotus').length && this.biomeId === 'SEAsiaMekong') this.scatterProp('lotus', L.map(p => ({ ...p, y: p.y - 0.06, s: p.s * 0.2 })), { cell: 60 });
    else this.instanced(mergeWithColor(petals), vc(0xf0a0b8), L);
  }
  private instanced(g: THREE.BufferGeometry, m: THREE.Material, items: Placement[], vary = 0.2, reflect = true) {
    if (!items.length) { g.dispose(); m.dispose(); return; }
    const before = this.worldGroup.children.length;
    scatter(this.worldGroup, g, m, items, { cell: 60, vary, reflect });
    for (let i = before; i < this.worldGroup.children.length; i++) this.worldGroup.children[i].userData.own = this.worldGroup.children[i].userData.ownMat = true;
  }

  private scatterProp(key: string, items: Placement[], o: Parameters<typeof scatter>[4]) {
    const before = this.worldGroup.children.length;
    for (const m of this.assets.propMeshes(key)) scatter(this.worldGroup, m.geo.clone().applyMatrix4(m.matrix), m.mat, items, o);
    for (let i = before; i < this.worldGroup.children.length; i++) this.worldGroup.children[i].userData.own = true;
  }

  private buildAmazon(rng: Rng) {
    this.addPier(9.5, -2, 1.6, 9);
    if (!this.trait.bare) this.house(-23, 14, 1.0, { w: 4.4, d: 4.2, h: 1.9, roof: 'thatch', roofCol: 0xa8946a, wall: 0x9a8260, drop: 4.5 });
    this.boat(k => xuongBaLa(k, 0x6a4a30), 7, 4.4, 0.1, 0.02); this.boat(k => xuongBaLa(k, 0x6a4a30), -12, 5, 0.7, 0.02);
    // Lá súng khổng lồ Victoria amazonica: vành cong lên
    const V: Placement[] = [], R = 1.15, prof = [[0, 0.02], [R * 0.93, 0.02], [R, 0.05], [R * 1.015, 0.19]].map(p => new THREE.Vector2(p[0], p[1]));
    for (let i = 0; i < 46; i++) { const x = (rng() - 0.5) * 80, z = 6 + rng() * 34; if (this.y(x, z) < -0.6 && Math.abs(x) > 8 && !V.some(q => Math.hypot(q.x - x, q.z - z) < 2.3)) V.push({ x, y: 0, z, s: 0.55 + rng() * 0.6, r: rng() * 6.28 }); }
    this.instanced(mergeWithColor([new THREE.LatheGeometry(prof, 26)]), new THREE.MeshStandardMaterial({ color: 0x55843a, roughness: 0.6, side: THREE.DoubleSide, vertexColors: true }), V, 0.25);
    this.floatingPlants(rng, 9, 0);
  }

  private buildMangrove(rng: Rng) {
    this.addPier(9.5, -2, 1.5, 14, true);
    if (!this.trait.bare) this.house(-22, 14, 1.0, { w: 4.4, d: 4, h: 1.8, roof: 'thatch', roofCol: 0xb09a70, wall: 0xa08a68, drop: 4.5 });
    if (!this.trait.bare) this.boat(k => gheMay(k, 0x2f7f6f), 17, 11, -2.6, 0.1);
    this.boat(k => xuongBaLa(k), 7.2, 7, 0.1, 0.02);
    // Đước mọc thẳng dưới nước nông, chừa luồng trước mặt
    const at: Placement[] = [];
    for (let i = 0; i < 190; i++) { const x = (rng() - 0.5) * 118, z = -4 + rng() * 60, h = this.y(x, z); if (h < 0.3 && h > -1.5 && Math.abs(x) > 12 + z * 0.12 && noise2(x * 0.07, z * 0.07) > 0.4 && this.open(x, z, 1)) at.push({ x, y: h + 0.5, z, s: 0.8 + rng() * 0.5, r: rng() * 6.28 }); }
    this.trees('mangrove', at, 3, true);
    for (let i = 0; i < at.length; i += 9) this.submergedSnags.push(new THREE.Vector3(at[i].x, at[i].y, at[i].z));
    if (this.trait.bare) return;
    // Đáy vuông tôm: hàng cọc lưới
    const k = new Kit();
    for (let i = 0; i < 16; i++) { k.cyl('bark', 0.05, 0.04, 3.4, [i * 1.1, 0, 0], 0x8a7860); if (i < 15) k.box('net', 1.08, 0.9, 0.012, [i * 1.1 + 0.55, 0.55, 0], 0x6f7a6a); }
    this.finish(k, 24, -0.6, 30, -0.35);
  }

  private buildLake(rng: Rng) {
    const eu = this.biomeId === 'EuropeanCarpRiver';
    this.addPier(9.5, -2, 2, eu ? 8 : 12.5, !eu);
    const [wall, roof] = this.trait.house ?? (eu ? [0xb8a888, 0x7a5a4a] : [0x8a6244, 0x4a5a50]);
    if (!this.trait.bare) this.cabin(eu ? -20 : -18, -13, 0.5, wall, roof, 0.4);
    this.boat(b => xuongBaLa(b, eu ? 0x4a6a4a : 0x8a3f30), 6.6, 4.6, 0.15, 0.03);
    this.boat(b => xuongBaLa(b, 0x3f5f7a), -30, 34, 0.8, 0.03);
    if (eu) { // chòi câu cá chép: lều + giá cần
      const t = new Kit(); leu(t, 0x55633c); const tx = 5.6 * this.side, tz = -9; this.finish(t, tx, this.y(tx, tz), tz, -0.4 * this.side); this.solid(tx, tz, 1, 0, this.y(tx, tz) + 1.5);
      const w = new Kit(); w.hull('planks', [[-3, 0.8, 0.7, 0.7, -0.2], [0, 1.1, 0.6, 0.9, -0.2], [3, 0.8, 0.7, 0.7, -0.2]], 0x2f4f3f, 0x8a7a60); w.box('planks', 1.7, 1.0, 3.2, [0, 1.1, 0], 0xb03a30); w.box('planks', 2, 0.08, 3.5, [0, 1.65, 0], 0xe8e2d0);
      if (!this.trait.bare) this.finish(w, 34 * this.side, 0.1, 44, 1.2, 0.5);
    }
    this.floatingPlants(rng, eu ? 6 : 8, eu ? 0.5 : 0.4);
  }

  private buildAlpine(rng: Rng) {
    if (!this.trait.bare) this.cabin(-15, -14, 0.6, 0x7a5236, 0x3f4a4c, 0.5);
    // Đá giữa dòng, mỗi hòn là một chỗ đứng
    for (let i = 0; i < 17; i++) {
      const z = 5 + i * 5.2 + rng() * 2, x = (rng() - 0.5) * 24, h = this.y(x, z);
      if (h > -0.3 || (Math.abs(x) < 3.4 && z < 26)) continue;
      const H = -h + 0.5 + rng() * 1.1, r = this.prop(this.look.rockKeys[i % 4], H, x, h - 0.15, z, rng() * 6.28);
      if (r) { this.plat(x, z, r.halfW * 1.3, r.halfD * 1.3, h - 0.15 + H * 0.86); this.solid(x, z, Math.min(r.halfW, r.halfD) * 0.8, h, h + H * 0.85); this.submergedSnags.push(new THREE.Vector3(x, h * 0.5, z)); }
    }
    // Thác đổ cuối thung lũng
    const wz = 118, wx = Math.sin(wz * 0.055 + this.seed * 0.017) * 9 + Math.sin(wz * 0.021) * 6 - Math.sin(this.seed * 0.017) * 9;
    if (!this.trait.bare) this.fall(wx, wz, 7, 17);
  }

  private buildFjord() {
    this.addPier(9.5, -1.5, 2.2, 11, true);
    if (this.trait.bare) return;
    // Làng chài rorbu đỏ trên cọc
    for (const [x0, z, r0, c] of [[-17, 9, 1.0, 0xa8332a], [-21, 17, 1.15, 0xb8842e], [-24, 26, 1.25, 0xa8332a], [24, 13, -1.0, 0xa8332a], [27, 22, -1.2, 0xe8e2d4]] as const) {
      const x = x0 * this.side, r = r0 * this.side;
      const k = new Kit(), y = Math.max(1.4, this.y(x, z) + 0.4); nhaGo(k, 4.6, 5.6, c, 0x3f464c, 5); this.finish(k, x, y, z, r); this.wall(x, z, 4.6, 5.6, r, y - 1, y + 4.4);
    }
    this.lamp(-14 * this.side, 3.2, 10.6, 34); this.lamp(21 * this.side, 3.2, 14.6, 34);
    this.boat(k => gheMay(k, 0xe8e6de), 15.5, 7, -2.7, 0.1); this.boat(k => gheMay(k, 0x3a78a0), -12, 21, 0.8, 0.1);
  }

  private buildSurf() {
    this.prop('tacklebox', 0.3, 1.6, this.y(1.6, -5), -5, 0.4);
    if (this.trait.bare) return;
    const k = new Kit(), x = -36 * this.side, z = 58; haiDang(k);
    const base = 2.4;
    const isl = this.assets.cloneProp('boulder_04', 6, true);
    if (isl) { isl.obj.position.set(x, -3.6, z); isl.obj.scale.set(11, 6.8, 11); this.worldGroup.add(isl.obj); }
    this.finish(k, x, base, z);
    this.solid(x, z, 4, -2, base + 20);
    this.addBeam(x, base + 18.1, z);
    this.boat(b => gheMay(b), 34, 46, -0.9, 0.1);
  }
  private addBeam(x: number, y: number, z: number) {
    const cone = new THREE.CylinderGeometry(0.4, 5, 70, 18, 1, true).translate(0, -35, 0).rotateX(-Math.PI / 2);
    this.beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    this.beam.position.set(x, y, z); this.beam.userData.own = this.beam.userData.ownMat = true; this.beam.renderOrder = 12;
    this.worldGroup.add(this.beam);
  }

  private buildOffshore() {
    const k = new Kit(), W = 6.4, L = 15; // tàu câu mực vỏ thép, người chơi đứng ở mũi
    k.hull('plain', [[-L + 3, 2.6, 1.5, 2.2, -1.2], [-6, 3.2, 1.5, 2.7, -1.8], [0, 3.2, 1.5, 2.5, -1.8], [3.4, 2.2, 1.9, 1.0, -1.4], [6, 0.15, 2.6, 0.05, 0.4]], 0x1f4a78, 0xd8d8d0, 0.12);
    k.box('planks', W - 0.3, 0.12, 13.6, [0, 1.42, -5.2], 0xb09a78); k.box('planks', 4.4, 0.12, 2.2, [0, 1.42, 2.4], 0xb09a78); k.box('planks', 2.2, 0.12, 1.2, [0, 1.42, 3.8], 0xb09a78);
    k.box('plain', 4, 2.3, 4, [0, 2.6, -8], 0xf0eee6); k.box('glass', 4.05, 0.75, 3.2, [0, 3.0, -7.7], 0x1d2a32); k.box('plain', 4.5, 0.12, 4.8, [0, 3.8, -7.9], 0x2a5a8a);
    k.box('plain', 0.8, 1.8, 0.04, [0.9, 2.35, -5.98], 0x2a4a66);
    k.bar('metal', [0, 3.8, -8], [0, 8.6, -8], 0.07, 0xc8c8c4); k.bar('metal', [-1.2, 7.2, -8], [1.2, 7.2, -8], 0.03, 0xc8c8c4); k.box('plain', 1.1, 0.14, 0.2, [0, 8.7, -8], 0xf0f0f0);
    for (const s of [-1, 1]) {
      const rail: [number, number, number][] = [[s * 3.05, 0, -11.5], [s * 3.1, 0, -6], [s * 3.1, 0, 0], [s * 2.35, 0, 2.6], [s * 0.7, 0.45, 5.1]];
      for (let i = 0; i < rail.length - 1; i++) for (const h of [2.0, 2.4]) k.bar('metal', [rail[i][0], h + rail[i][1], rail[i][2]], [rail[i + 1][0], h + rail[i + 1][1], rail[i + 1][2]], 0.02, 0xe0e0dc);
      for (const r of rail) k.bar('metal', [r[0], 1.4, r[2]], [r[0], 2.4 + r[1], r[2]], 0.022, 0xe0e0dc);
      k.bar('metal', [s * 3.1, 3.5, -10.6], [s * 3.1, 3.5, -1.5], 0.03, 0xc0c0bc);
      for (let i = 0; i < 6; i++) k.sphere('glow', 0.15, [s * 3.1, 3.3, -10 + i * 1.6], 0xf4f8ff, 1.35);
      for (const z of [-10.6, -6, -1.5]) k.bar('metal', [s * 3.05, 1.4, z], [s * 3.1, 3.5, z], 0.03, 0xc0c0bc);
      k.cyl('metal', 0.045, 0.04, 0.4, [s * 2.7, 1.68, -3.2], 0x888888); k.bar('plain', [s * 2.7, 1.7, -3.2], [s * 4.6, 4.2, -2.6], 0.014, 0x222222);
    }
    this.finish(k, 0, 0, 0);
    this.prop('crate', 0.6, -2.2, 1.48, -4.4, 0.2); this.prop('drum', 0.85, 1.2, 1.48, -5.2, 0); this.prop('plastic_crate', 0.35, 2.2, 1.48, -2.2, 0.3); this.prop('fishing_supplies', 0.42, -1.9, 1.48, -1.6, -0.4); this.prop('lifebuoy', 0.7, 0.3, 2.3, -5.92, 0);
    this.plat(0, -5, 5.6, 13, 1.48); this.plat(0, 2.4, 3.8, 2.4, 1.48); this.plat(0, 3.8, 1.8, 1, 1.48);
    this.wall(0, -8, 4, 4, 0, 1.4, 3.9);
    this.lamp(3.1, 3.4, -4, 40); this.lamp(-3.1, 3.4, -4, 40);
    this.spawnPoint.set(0, 1.48, 1.2);
    this.walkBounds = { minX: -2.8, maxX: 2.8, minZ: -11.2, maxZ: 4.2 };
    const b = this.prop('buoy', 3.2, 24, -0.9, 40); if (b) this.floats.push({ o: b.obj, y: -0.9, k: 1, ph: 2 });
    this.boat(x => { x.at(0, 0, 0, 0, () => cargoShip(x, 77)); }, -170, 330, 1.2, 0, 0.1);
    for (const s of [[14, -6, 24], [-18, -9, 33], [30, -8, 50]]) this.submergedSnags.push(new THREE.Vector3(s[0], s[1], s[2]));
  }

  private buildArctic(rng: Rng) {
    // Thềm băng: đi được tới mép z = 5, phía ngoài là nước mở với băng trôi
    const floe = (w: number, d: number, th: number, sd: number) => {
      const N = 26, s = new THREE.Shape();
      for (let i = 0; i <= N; i++) { const a = (i / N) * 6.283, r = 0.86 + 0.28 * noise2(Math.cos(a) * 2.2 + sd, Math.sin(a) * 2.2 + sd), x = Math.cos(a) * w * r / 2, y = Math.sin(a) * d * r / 2; i ? s.lineTo(x, y) : s.moveTo(x, y); }
      return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.07, bevelSegments: 1 }).rotateX(-Math.PI / 2);
    };
    const ice = new Kit();
    const shape = new THREE.Shape(); shape.moveTo(-200, 9); for (let x = -200; x <= 200; x += 1.5) shape.lineTo(x, -(4.9 + (fbm(x * 0.21 + this.seed, 3, 3) - 0.45) * 2.4 * (Math.abs(x) > 5 ? 1 : 0.15))); shape.lineTo(200, 9);
    ice.add(new THREE.ExtrudeGeometry(shape, { depth: 0.42, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.05, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -0.2, 0), 'plain', 0xdcecf6);
    this.finish(ice, 0, 0, 0);
    this.plat(0, -2, 400, 13.2, 0.27);
    const F = [0, 1, 2].map(i => { const k = new Kit(); k.add(floe(1, 1, 0.28 + i * 0.05, i * 7), 'plain', 0xe2f0f8); return k.build(this.mats, false).children[0] as THREE.Mesh; });
    for (let i = 0; i < 110; i++) {
      const x = (rng() - 0.5) * 370, z = 9 + rng() * 120, s = 1.2 + rng() * rng() * 9;
      if (Math.abs(x) < 9 && z < 50) continue;
      const m = new THREE.Mesh(F[i % 3].geometry, this.mats.plain); m.scale.set(s, 0.8 + s * 0.08, s * (0.6 + rng() * 0.5)); m.position.set(x, -0.17, z); m.rotation.y = rng() * 6.28; m.receiveShadow = true; m.userData.own = true;
      this.worldGroup.add(m); this.floats.push({ o: m, y: -0.17, k: 1, ph: rng() * 6 });
    }
    if (!this.trait.bare) {
      const t = new Kit(); leu(t, 0xd8602c); this.finish(t, -9, 0.27, -4, 0.5); this.solid(-9, -4, 1, 0, 1.8);
      const h = new Kit(); nhaGo(h, 2.6, 3, 0x9a4a34, 0x5a6268); this.finish(h, 11, 0.36, -5, -0.3); this.wall(11, -5, 2.6, 3, -0.3, 0, 4);
      this.lamp(11, 2.4, -2.6, 28); this.lamp(-8, 1.6, -2.4, 18);
    }
    this.prop('crate', 0.5, 3.4, 0.27, 1.5, 0.3); this.prop('fishing_supplies', 0.42, -2.7, 0.27, 0.6, 0.4);
    this.spawnPoint.set(0, 0.27, 0.5);
  }

  private buildHarbor(rng: Rng) {
    const k = new Kit(), cols = [0xa83a2c, 0x2f5f8f, 0x3a7a54, 0xc88a2a, 0x8a8d90, 0x7a4468, 0xd8d4c8];
    // Mép bến: tường, đệm va, bích neo, gờ vàng đen
    k.box('concrete', 400, 5, 1.1, [0, -1.02, 1.0], 0xb8b4aa); k.box('concrete', 400, 0.22, 0.34, [0, 1.6, 1.35], 0xc8c4b8);
    for (let x = -198; x < 198; x += 1.6) k.box('plain', 0.8, 0.225, 0.345, [x, 1.602, 1.352], 0xd8a820);
    for (let x = -192; x <= 192; x += 6) for (let i = 0; i < 2; i++) { k.add(new THREE.TorusGeometry(0.42, 0.17, 8, 14).rotateY(0).translate(x, 0.45 - i * 0.1, 1.72), 'plain', 0x1b1c1e); }
    for (let x = -192; x <= 180; x += 12) { k.cyl('metal', 0.2, 0.17, 0.5, [x + 3, 1.75, 0.5], 0x3a3e42, [0, 0, 0], 12); k.cyl('metal', 0.29, 0.29, 0.1, [x + 3, 2.02, 0.5], 0x3a3e42, [0, 0, 0], 12); }
    const port = this.trait.port;
    if (!port) for (const z of [-3.6, -16.6]) k.box('metal', 400, 0.04, 0.09, [0, 1.52, z], 0x6a6a68);
    this.finish(k, 0, 0, 0);
    this.plat(0, -35, 400, 72.4, 1.5);
    const stack = new Kit();
    if (!port) for (let r = 0; r < 6; r++) for (let i = -25; i <= 25; i++) {
      const x = i * 7.1 + (rng() - 0.5) * 0.4, z = -11 - r * 9, n = 1 + Math.floor(rng() * 3.4);
      if (Math.abs(x) < 6 && r === 0) continue;
      if (rng() < 0.18 + (r > 2 || Math.abs(i) > 8 ? 0.2 : 0) || i % 6 === 3) continue;
      for (let y = 0; y < n; y++) stack.at(x, 1.5 + y * 2.6, z, Math.PI / 2 + (rng() - 0.5) * 0.02, () => container(stack, cols[Math.floor(rng() * cols.length)]));
      this.wall(x, z, 6.1, 2.44, 0, 1.5, 1.5 + n * 2.6);
    }
    this.finish(stack, 0, 0, 0);
    if (!port) {
      const c = new Kit(); c.at(-34, 1.5, -3.6, 0, () => cauDan(c)); c.at(40, 1.5, -3.6, 0, () => cauDan(c, 0x2f6fa8)); this.finish(c, 0, 0, 0);
      for (const x of [-40, -28, 34, 46]) this.solid(x, -3.6, 0.7, 1.4, 28);
    }
    const l = new Kit(); for (let i = -14; i <= 13; i++) { l.at(i * 13 + 4, 1.5, -6.2, 0, () => denDuong(l)); this.solid(i * 13 + 4, -6.2, 0.12, 1.4, 7); } this.finish(l, 0, 0, 0);
    for (const x of [4, -9, 17, -22]) this.lamp(x, 6.6, -4.6, 85);
    this.prop('drum', 0.88, 7.4, 1.5, -1.6); this.prop('drum', 0.88, 8.1, 1.5, -1.3, 1); this.prop('plastic_crate', 0.35, -3.2, 1.5, -0.6, 0.3); this.prop('crate', 0.62, -7, 1.5, -2, 0.2); this.prop('fishing_supplies', 0.42, 2.4, 1.5, -1, 0.4); this.prop('lifebuoy', 0.7, 4.0, 2.3, -6.02);
    if (!port) this.boat(b => cargoShip(b, 5 + this.seed), 62, 52, 1.35, 0, 0.1);
    if (port !== 'canal') this.boat(b => gheMay(b, 0x8a2f28), 17, 7.5, 1.5, 0.1);
    this.spawnPoint.set(0, 1.5, -1.2);
    this.walkBounds.minZ = port === 'canal' ? -19 : -66;
    if (port === 'canal') { // hàng cây và dãy nhà phố sau lưng
      const at: Placement[] = []; for (let i = -16; i <= 16; i++) if (i) at.push({ x: i * 11, y: 1.45, z: -8.5, s: 0.8 + rng() * 0.15, r: rng() * 6.28 });
      this.trees('broad', at, 3, true);
      const b = new Kit(); nhaPho(66, 7)(b); this.finish(b, 0, 1.5, -26);
      this.wall(0, -26, 400, 12, 0, 1.4, 16);
    }
    if (port === 'canal' || port === 'dam') return;
    // Bờ bên kia: kho bãi và nhà cao tầng sáng đèn
    const city = new Kit();
    for (let i = 0; i < 44; i++) {
      const x = -230 + i * 10.8 + rng() * 5, z = 175 + rng() * 60, h = 8 + Math.pow(rng(), 2) * 62, w = 8 + rng() * 9;
      city.box('plain', w, h, w * 0.8, [x, h / 2, z], [0x9aa0a4, 0xb0aca0, 0x8a9298, 0xa89c90][i % 4]);
      for (let f = 0; f < Math.min(18, h / 3.2); f++) for (let q = 0; q < 4; q++) if (rng() < 0.5) city.box('glow', w * 0.15, 1.1, 0.1, [x - w * 0.36 + q * w * 0.24, 3 + f * 3.1, z - w * 0.4 - 0.06], 0xffdca0);
    }
    this.finish(city, 0, 1, 0, 0, 0, false);
  }

  private buildHaLong(rng: Rng) {
    this.addPier(9.5, -1.5, 2, 13);
    if (!this.trait.bare) {
      this.karst([[-34, 58, 9, 26], [-8, 96, 13, 38], [30, 74, 10, 30], [58, 104, 15, 44], [-62, 92, 14, 40], [-30, 140, 18, 52], [18, 150, 14, 36], [90, 150, 20, 56], [-100, 140, 20, 50], [48, 200, 26, 62], [-60, 220, 28, 58], [0, 240, 22, 46], [130, 220, 28, 60], [-140, 230, 30, 56], [44, 44, 4.5, 11], [-52, 40, 4, 9]], 1, rng);
      this.boat(thuyenBuom, -17, 44, 1.0, 0.1, 0.6); this.boat(thuyenBuom, 46, 128, -0.8, 0.1, 0.6);
      this.boat(b => gheMay(b), 17, 11, -2.5, 0.1);
    }
    this.boat(b => xuongBaLa(b), 7, 5.5, 0.1, 0.02);
    const c: Placement[] = [];
    for (let i = 0; i < 90; i++) { const x = (rng() - 0.5) * 90, z = 9 + rng() * 34, h = this.y(x, z); if (h < -1.1 && h > -6) c.push({ x, y: h - 0.05, z, s: 0.5 + rng() * 1.1, r: rng() * 6.28 }); }
    this.scatterProp('coral_reef', c, { cell: 60, vary: 0.5, reflect: false });
  }

  /** Núi đá vôi mọc từ mặt nước, cây bụi bám trên đỉnh. */
  private karst(spots: [number, number, number, number][], green: number, rng: Rng) {
    const at: Placement[] = [], k = new Kit();
    spots.forEach(([x0, z, r, h], i) => {
      const x = x0 * this.side, near = z < 110, q = karstGeometry(r, h, this.seed * 0.1 + i * 3.7, noise2, near ? 1.5 : 0.9);
      const g = q.rock.toNonIndexed(); q.rock.dispose(); g.translate(x, 0, z); g.computeVertexNormals(); k.add(g, 'karst', green < 0.5 ? this.look.ground.rockTint : 0xffffff);
      for (const t of q.tops) if (rng() < (near ? 0.8 : 0.42) * green) at.push({ x: x + t.x, y: t.y, z: z + t.z, s: 1.5 + rng() * 1.6, r: rng() * 6.28 });
      this.submergedSnags.push(new THREE.Vector3(x, -3, z - r));
      this.clears.push([x, z, r + 3]);
    });
    this.finish(k, 0, 0, 0, 0, 0, false);
    this.bushesAt(at, false);
  }

  // ───── Nét riêng từng bản đồ ─────
  /** Chạy thử phần bày cảnh để biết cần nạp mô hình nào. */
  private modelsOf(t: MapTrait): string[] {
    const need = new Set<string>(), no = () => {};
    t.marks?.({ seed: 1, put: no, range: no, trees: no, karst: no, rocks: no, fall: no, aurora: no, house: no, sf: () => { need.add('stilthouse'); }, boat: k => { if (k === 'viet') need.add('vietboat'); else if (k === 'go') need.add('oldboat'); } });
    return [...need];
  }
  private cabin(x: number, z: number, ry: number, wall: number, roof: number, stilts: number) {
    x *= this.side; ry *= this.side;
    const k = new Kit(), y = Math.max(this.y(x, z), stilts > 0.5 ? 0.6 : 0.2) + stilts;
    nhaGo(k, 5, 6, wall, roof, stilts + 0.6);
    this.finish(k, x, y, z, ry); this.wall(x, z, 5, 6, ry, y - 1, y + 4.2);
    this.lamp(x + Math.sin(ry) * 4, y + 2, z + Math.cos(ry) * 4, 26);
  }
  private isleTrees(rng: Rng) {
    const far = this.look.far, by = new Map<TreeKind, Placement[]>();
    if (far.length) for (const [x0, z0, r, top] of this.trait.shape?.isles ?? []) if (top >= 4) for (let i = 0; i < r * 2.4; i++) {
      const a = rng() * 6.28, d = Math.sqrt(rng()) * r, x = x0 * this.side + Math.cos(a) * d, z = z0 + Math.sin(a) * d, y = this.y(x, z), k = far[i % far.length];
      if (y > 0.7) (by.get(k) ?? by.set(k, []).get(k)!).push({ x, y: y - 0.2, z, s: 0.65 + rng() * 0.5, r: rng() * 6.28 });
    }
    for (const [k, l] of by) this.trees(k, l, 2, false);
  }
  private stage(rng: Rng): Stage {
    const S = this.side, ground = (x: number, z: number) => Math.max(0, this.y(x, z));
    const put: Stage['put'] = (fn, x, z, ry = 0, o = {}) => {
      const k = new Kit(), far = Math.hypot(x, z) > 90, px = x * S, y = o.y ?? ground(px, z) - 0.05, ang = ry * S, sc = o.s ?? 1;
      const cA = Math.cos(ang), sA = Math.sin(ang);
      fn(k, { x: px, y, z, ry: ang, scale: sc, yAt: (lx: number, lz = 0) => this.y(px + (lx * cA + lz * sA) * sc, z + (-lx * sA + lz * cA) * sc) - y });
      const g = this.finish(k, px, y, z, ang, o.float ?? 0, !far); g.scale.setScalar(sc);
      if (o.r) this.solid(px, z, o.r * sc, y - 1, y + 14);
      if (o.clear) this.clears.push([px, z, o.clear * sc]);
    };
    const model = (key: string, h: number, x: number, y: number, z: number, ry: number) => this.prop(key, h, x * S, y, z, ry * S);
    return {
      seed: this.seed, put,
      range: (n, z, r, h, o = {}) => { for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2, v = noise2(i * 3.1 + this.seed, z); put(nui(r * (0.85 + v * 0.4), h * (0.72 + v * 0.5), { seed: i * 2.3 + this.seed, ...o }), u * r * 1.12, z + (v - 0.5) * 50 + Math.abs(u) * -8, i * 1.3, { y: 0 }); } },
      boat: (kind, x, z, ry, color) => {
        if (kind === 'ghe') this.boat(k => gheMay(k, color), x, z, ry, 0.1); else if (kind === 'xuong') this.boat(k => xuongBaLa(k, color), x, z, ry, 0.02); else if (kind === 'buom') this.boat(duThuyen, x, z, ry, 0.1, 0.6);
        else { const m = model(kind === 'viet' ? 'vietboat' : 'oldboat', kind === 'viet' ? 1.5 : 0.75, x, -0.22, z, ry); if (m) this.floats.push({ o: m.obj, y: -0.22, k: 0.9, ph: x + z }); }
      },
      sf: (x, z, ry) => { const y = Math.max(this.y(x * S, z), -1.2); model('stilthouse', 6.2, x, y, z, ry); this.wall(x * S, z, 5, 5, ry * S, 0.5, 6); this.lamp((x + Math.sin(ry) * 4) * S, 3.2, z + Math.cos(ry) * 4, 28); },
      house: (x, z, ry, wall = 0x8a6244, roof = 0x4a5a50, stilts = 0.4) => this.cabin(x, z, ry, wall, roof, stilts),
      trees: (kind, n, q: Region, s = 1) => {
        const at: Placement[] = [], near = q.z1 < 80;
        for (let i = 0; i < n * 14 && at.length < n; i++) {
          const x = (q.x0 + rng() * (q.x1 - q.x0)) * S, z = q.z0 + rng() * (q.z1 - q.z0), y = this.y(x, z);
          if (-y < (q.dmin ?? -99) || -y > (q.dmax ?? 99) || Math.abs(x) < 8 + z * 0.1 && z > -8 || z < 40 && !this.open(x, z, 1) || at.some(p => Math.hypot(p.x - x, p.z - z) < 2.2)) continue;
          at.push({ x, y: y + (kind === 'mangrove' && y < 0 ? 0.5 : -0.1), z, s: s * (0.8 + rng() * 0.45), r: rng() * 6.28 });
          if (y < -0.3 && z < 60 && at.length % 5 === 0) this.submergedSnags.push(new THREE.Vector3(x, y + 0.5, z));
        }
        this.trees(kind, at, 2, near);
      },
      karst: (list, green = 1) => this.karst(list, green, rng),
      rocks: (n, q, h0, h1) => {
        const keys = this.look.rockKeys.length ? this.look.rockKeys : ['boulder_01'];
        for (let i = 0, c = 0; i < n * 12 && c < n; i++) {
          const x = (q.x0 + rng() * (q.x1 - q.x0)) * S, z = q.z0 + rng() * (q.z1 - q.z0), y = this.y(x, z);
          if (-y < (q.dmin ?? -99) || -y > (q.dmax ?? 99) || Math.abs(x) < 9 && z < 50 || z < 40 && !this.open(x, z, 2)) continue;
          const show = h0 + rng() * (h1 - h0), H = Math.max(0, -y) + show, r = this.prop(keys[i % keys.length], H, x, y - H * 0.06, z, rng() * 6.28, z < 45);
          if (!r) return;
          c++; this.solid(x, z, Math.min(r.halfW, r.halfD) * 0.7, y, y + H * 0.85); this.submergedSnags.push(new THREE.Vector3(x, Math.max(y + 0.5, -2), z));
        }
      },
      fall: (x, z, w, h) => this.fall(x * S, z, w, h),
      aurora: () => this.addAurora()
    };
  }
  /** Thác bám theo sườn dốc nếu có, không thì đổ thẳng từ vách đá. */
  private fall(x: number, z: number, w: number, h: number) {
    const path: THREE.Vector3[] = [], grad = (a: number, b: number) => { const v = new THREE.Vector2(this.y(a + 1.5, b) - this.y(a - 1.5, b), this.y(a, b + 1.5) - this.y(a, b - 1.5)); return v.lengthSq() > 1e-5 ? v.normalize() : v.set(Math.sign(x), 0); };
    let a = x, b = z;
    for (let i = 0; i < 70 && this.y(a, b) < h; i++) { const g = grad(a, b); a += g.x * 1.5; b += g.y * 1.5; }
    const ok = this.y(a, b) > h * 0.55, d0 = new THREE.Vector2();
    if (ok) for (let i = 0; i < 90; i++) { const y = this.y(a, b); path.push(new THREE.Vector3(a, Math.max(y, -0.1) + 0.5, b)); if (y < -0.2) break; const g = grad(a, b); d0.lerp(g, i ? 0.35 : 1).normalize(); a -= d0.x * 1.3; b -= d0.y * 1.3; }
    if (!ok || path.length < 4) {
      const rk = this.look.rockKeys.includes('rock_moss') ? 'rock_moss' : this.look.rockKeys[0] ?? 'boulder_01', back = new THREE.Vector2(x, z).normalize();
      path.length = 0; for (let i = 0; i <= 12; i++) { const v = i / 12; path.push(new THREE.Vector3(x - back.x * v * v * 3, h * (1 - v) - 0.2, z - back.y * v * v * 3)); }
      for (const [q, k, s] of [[-0.62, 1.2, 0.3], [0.62, 1.15, 2.1], [0, 1.02, 4]]) this.prop(rk, h * k + 2, x + back.y * w * q, -2, z - back.x * w * q + 2.5, s + x, false);
    }
    const n = path.length, C = 7, pos: number[] = [], uv: number[] = [], idx: number[] = [], t = new THREE.Vector3();
    path.forEach((p, i) => {
      t.subVectors(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]);
      const L = Math.hypot(t.x, t.z) || 1, nx = -t.z / L, nz = t.x / L, W = w * (0.6 + 0.55 * i / (n - 1));
      for (let c = 0; c <= C; c++) { const u = c / C - 0.5, X = p.x + nx * u * W, Z = p.z + nz * u * W; pos.push(X, ok ? Math.max(this.y(X, Z), -0.1) + 0.45 + noise2(X * 0.8, Z * 0.8 + i) * 0.4 : p.y + noise2(X, i * 0.7) * 0.4, Z); uv.push(c / C, 1 - i / (n - 1)); if (c < C && i < n - 1) { const q = i * (C + 1) + c; idx.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(FALL)); m.renderOrder = 11; m.userData.own = m.userData.ownMat = true;
    this.worldGroup.add(m); this.clears.push([x, z, w * 0.7 + 2]);
  }
  private addAurora() {
    const N = 90, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let b = 0; b < 3; b++) for (let i = 0; i <= N; i++) {
      const u = i / N, x = (u - 0.5) * 1300, z = 560 + b * 120 + Math.sin(u * 9 + b * 2) * 90 + Math.sin(u * 23 + b) * 26, q = pos.length / 3;
      pos.push(x, 150 + b * 30, z, x + 20, 400 + b * 40 + Math.sin(u * 13 + b) * 50, z + 60); uv.push(u + b * 0.37, 0, u + b * 0.37, 1);
      if (i < N) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.aurora = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: `uniform float uT, uK; varying vec2 vU; float h(float p){ return fract(sin(p*127.1)*43758.5); } float n(float p){ float i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
      void main(){ float ray = 0.35+0.65*n(vU.x*150.0+uT*0.35), band = smoothstep(0.3,0.75,n(vU.x*7.0-uT*0.05)); float fall = smoothstep(0.0,0.09,vU.y)*pow(1.0-vU.y,1.8); vec3 c = mix(vec3(0.12,0.95,0.45),vec3(0.45,0.2,0.75),smoothstep(0.25,0.85,vU.y)); gl_FragColor = vec4(c*ray*band*fall*uK*0.75, 1.0); }` });
    const m = new THREE.Mesh(g, this.aurora); m.frustumCulled = false; m.userData.own = m.userData.ownMat = true; this.worldGroup.add(m);
  }

  // ───── Đá, gỗ chìm, cây cỏ ─────
  private placeRocks(rng: Rng) {
    const L = this.look;
    const wide = this.extent.maxX > 100, total = Math.round(L.rocks * (wide ? 2.2 : 1));
    for (let i = 0, n = 0; i < total * 6 && n < total; i++) {
      const home = n < L.rocks || !wide, x = (rng() - 0.5) * (home ? 100 : this.extent.maxX * 1.9), z = home ? -24 + rng() * 34 : (this.extent.minZ + 30) + rng() * (-22 - this.extent.minZ), y = this.y(x, z);
      if (y < -0.9 || !this.open(x, z, 1.6)) continue;
      const H = 0.7 + rng() * rng() * 2.4, r = this.prop(L.rockKeys[i % L.rockKeys.length], H, x, y - H * 0.14, z, rng() * 6.28);
      if (!r) continue;
      n++;
      const top = y + H * 0.72, w = Math.min(r.halfW, r.halfD);
      if (H < 2.1) this.plat(x, z, w * 1.5, w * 1.5, top);
      this.solid(x, z, w * 0.85, y - 1, top);
    }
    for (let i = 0; i < 3 && L.treeCount > 20; i++) { const x = (rng() - 0.5) * 60, z = -9 - rng() * 14; if (this.open(x, z, 1)) { this.prop('stump', 0.6 + rng() * 0.3, x, this.y(x, z) - 0.05, z, rng() * 6.28); } }
  }
  private placeSnags(rng: Rng) {
    if (this.biomeId === 'OffshorePelagic') return;
    for (let i = 0; i < (this.extent.maxX > 100 ? 30 : 11); i++) {
      const x = (rng() - 0.5) * (i < 11 ? 80 : this.extent.maxX * 1.9), z = 13 + rng() * 46, y = this.y(x, z);
      if (y > -0.8) continue;
      this.submergedSnags.push(new THREE.Vector3(x, y + 0.6, z));
      const wood = this.look.treeCount > 20 && i % 3 !== 2, key = wood ? (i % 2 ? 'dead_trunk' : 'dead_trunk_02') : this.look.rockKeys[0];
      // Vài thân cây chết nhô khỏi mặt nước để thấy được chỗ cá núp
      if (key) this.prop(key, wood ? Math.min(2.6, -y * (i % 4 === 0 ? 1.25 : 0.55) + 0.3) : Math.min(2.2, -y * 0.5), x, y - 0.12, z, rng() * 6.28, false);
    }
  }
  private plant(kind: TreeKind, v: number, far: boolean): PlantDef { const k = `${kind}${v}${far}`; let d = this.treeCache.get(k); if (!d) this.treeCache.set(k, (d = makeTree(kind, v * 101 + 7, far))); return d; }
  private trees(kind: TreeKind, items: Placement[], variants: number, near: boolean, size = near ? 34 : 130, reflect = true, lod = near && kind !== 'bush') {
    if (lod) { // cùng một cụm cây: gần thì đủ lá và đổ bóng, xa thì dùng bản nhẹ
      const a = this.worldGroup.children.length;
      this.trees(kind, items, variants, false, size, reflect, false);
      const b = this.worldGroup.children.length;
      this.trees(kind, items, variants, true, size, reflect, false);
      const later = this.worldGroup.children.slice(b), before = this.worldGroup.children.slice(a, b);
      for (const [list, min, max] of [[before, 44, 1e9], [later, 0, 44]] as const) for (const o of list) { const m = o as THREE.InstancedMesh, q = m.boundingSphere!; this.lods.push({ m, x: q.center.x, z: q.center.z, r: q.radius * 0.7, min, max }); }
      return;
    }
    for (let v = 0; v < variants; v++) {
      const list = items.filter((_, i) => i % variants === v), d = this.plant(kind, v, !near && kind !== 'bush' || size >= 100);
      if (!list.length) continue;
      if (d.wood) { let m = this.leafMats.get('bark' + d.bark); if (!m) { m = this.barkMat.clone(); (m as THREE.MeshStandardMaterial).vertexColors = false; (m as THREE.MeshStandardMaterial).color.setHex(d.bark).multiplyScalar(1.5); this.leafMats.set('bark' + d.bark, m); } scatter(this.worldGroup, d.wood, m, list, { cell: size, shadow: near, reflect }); }
      if (d.leaf) { const lk = d.leafKind + d.leafColor; let m = this.leafMats.get(lk); if (!m) this.leafMats.set(lk, (m = foliageMaterial(d.leafKind, d.leafColor, d.sway))); scatter(this.worldGroup, d.leaf, m, list, { cell: size, shadow: near, vary: 0.45, reflect }); }
      if (near && d.wood && this.grid) { let pts = this.roots.get(d.wood); if (!pts) this.roots.set(d.wood, (pts = SolidGrid.low(d.wood))); for (const p of list) this.grid.stamp(pts, p.x, p.y, p.z, p.s, p.r); }
      if (near) for (const p of list) if (d.trunkR > 0) this.solid(p.x, p.z, Math.max(0.16, d.trunkR * p.s), p.y - 1, p.y + Math.max(2.8, d.height * p.s * (kind === 'bamboo' ? 0.7 : 0.55)), false, d.height * p.s > 4 && kind !== 'palm' && kind !== 'birch');
    }
  }
  private bushesAt(items: Placement[], near: boolean) { const before = this.worldGroup.children.length; this.trees('bush', items, 3, false, near ? 34 : 130, !near); if (near) this.lodSince(before, 0, 130); if (near) for (const p of items) this.solid(p.x, p.z, 0.62 * p.s, p.y - 0.5, p.y + 1.02 * p.s, true); }

  private placePlants(rng: Rng) {
    const L = this.look, total = L.trees.reduce((a, t) => a + t[1], 0), by = new Map<TreeKind, Placement[]>();
    const put = (k: TreeKind, p: Placement) => { (by.get(k) ?? by.set(k, []).get(k)!).push(p); };
    const E = this.extent, W = E.maxX - E.minX, span = W > 160 ? W / 150 : 1, deep = Math.min(1.5, Math.max(1, -E.minZ / 125)), many = Math.round(L.treeCount * Math.min(4.6, 0.6 + span) * deep), grid = new Map<string, Placement[]>();
    const crowd = (x: number, z: number) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (grid.get(`${i + a},${j + b}`)?.some(p => Math.hypot(p.x - x, p.z - z) < 1.9)) return true; return false; };
    for (let i = 0, n = 0; i < many * 9 && n < many; i++) {
      const home = n < L.treeCount * 0.6, x = home ? (rng() - 0.5) * 110 : E.minX + rng() * W, z = home ? -3 - Math.pow(rng(), 0.8) * 44 : this.biomeId === 'AlpineMountainStream' ? E.minZ + rng() * (E.maxZ - E.minZ) : -3 + rng() * (E.minZ + 3), y = this.y(x, z);
      if (y < 0.35 || y > 34 || !this.open(x, z, 1.4) || (Math.abs(x) < 7 && z > -13)) continue;
      const slope = Math.abs(this.y(x + 1, z) - y) + Math.abs(this.y(x, z + 1) - y);
      if (slope > (this.biomeId === 'AlpineMountainStream' || this.biomeId === 'NordicFjord' ? 2.6 : 1.7) || crowd(x, z)) continue;
      let t = rng() * total, kind = L.trees[0][0];
      for (const [k, w] of L.trees) if ((t -= w) <= 0) { kind = k; break; }
      const p = { x, y: y - 0.05, z, s: 0.8 + rng() * 0.5, r: rng() * 6.28 }, gk = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
      put(kind, p); (grid.get(gk) ?? grid.set(gk, []).get(gk)!).push(p); n++;
    }
    for (const [k, list] of by) this.trees(k, list, list.length > 5 ? 3 : 2, true);

    // Rừng trên đồi và hai bên bờ xa
    const farBy = new Map<TreeKind, Placement[]>(), z0 = Math.min(130, (this.trait.shape?.width ?? 182) * 0.9);
    if (L.far.length) for (let i = 0; i < 2600; i++) {
      const side = i % 3 === 0, X = E.maxX, x = side ? (rng() < 0.5 ? -1 : 1) * (X - 4 + rng() * 190) : (rng() - 0.5) * (2 * X + 160), z = side ? E.minZ - 60 + rng() * 330 : i % 3 === 1 ? z0 + rng() * 210 : E.minZ + 4 - rng() * 120, y = this.y(x, z);
      if (y < 0.6 || (Math.abs(x) < X && z < 40 && z > E.minZ + 6) || y > 75 || this.clears.some(c => Math.hypot(x - c[0], z - c[1]) < c[2])) continue;
      const slope = Math.abs(this.y(x + 2, z) - y) / 2;
      if (slope > 1.15) continue;
      const k = L.far[Math.floor(rng() * L.far.length)];
      (farBy.get(k) ?? farBy.set(k, []).get(k)!).push({ x, y: y - 0.2, z, s: 1 + rng() * 0.6, r: rng() * 6.28 });
    }
    for (const [k, list] of farBy) this.trees(k, list.slice(0, 760), 2, false);

    const B: Placement[] = [];
    const nb = Math.round(L.bushes * Math.min(4, 0.5 + span * 0.9) * deep);
    for (let i = 0; i < nb * 5 && B.length < nb; i++) {
      const home = B.length < L.bushes * 0.7, x = home ? (rng() - 0.5) * 92 : E.minX + rng() * W, z = -1 - rng() * (home ? 26 : -E.minZ - 24), y = this.y(x, z);
      if (y < 0.25 || y > 14 || !this.open(x, z, 0.4) || (Math.abs(x) < 4.5 && z > -11)) continue;
      const p = { x, y: y - 0.04, z, s: 0.8 + rng() * 0.6, r: rng() * 6.28 };
      B.push(p);
    }
    this.bushesAt(B, true);
    if (L.grass) {
      // Cả dải bờ đều có cỏ, nhưng mỗi lúc chỉ hiện quanh người chơi.
      const g: Placement[] = [], cx = this.spawnPoint.x, home = L.grass, all = Math.round(L.grass * Math.min(5.5, 1 + span * 1.05) * deep);
      for (let i = 0; i < all * 3 && g.length < all; i++) {
        const u = Math.pow(rng(), 0.75) * 46, a = rng() * 6.28, far = i > home * 1.6, x = far ? E.minX + rng() * W : cx + Math.cos(a) * u * 1.25, z = far ? 6 - rng() * (-E.minZ - 4) : this.spawnPoint.z + Math.sin(a) * u * 0.85 - 3, y = this.y(x, z);
        if (y < L.shoreTop * 0.55 || y > 16 || this.platformAt(x, z) > y || Math.abs(this.y(x + 1, z) - y) + Math.abs(this.y(x, z + 1) - y) > 0.9 || noise2(x * 0.3, z * 0.3) + noise2(x * 0.07, z * 0.07) < 0.62) continue;
        g.push({ x, y: y - 0.03, z, s: 0.65 + rng() * 0.75, r: rng() * 6.28 });
      }
      this.grass('g', grassTuft(11, 0.36, 0.013, 0.24, 5), L.grassCol, 0.55, g, 20, false, 54);
    }
    if (L.reeds) {
      const g: Placement[] = [];
      const nr = Math.round(L.reeds * Math.min(4.5, 0.4 + span)); for (let i = 0; i < nr * 14 && g.length < nr; i++) { const x = g.length < L.reeds * 0.6 ? (rng() - 0.5) * 118 : E.minX + rng() * W, z = -8 + rng() * 28, y = this.y(x, z); if (y < -0.75 || y > 0.12 || (Math.abs(x) < 7.5) || noise2(x * 0.11 + 9, z * 0.11) < 0.45 || this.platformAt(x, z) > 0) continue; g.push({ x, y: y - 0.05, z, s: 0.8 + rng() * 0.6, r: rng() * 6.28 }); }
      this.grass('r', grassTuft(15, 1.75, 0.02, 0.34, 9), L.reedCol, 0.05, g, 34, true, 190);
      for (let i = 0; i < g.length; i += 2) this.solid(g[i].x, g[i].z, 0.5, g[i].y, g[i].y + 1.5, true);
    }
    if (L.clarityM > 2 && this.biomeId !== 'OffshorePelagic' && this.biomeId !== 'UrbanHarbor') { // rong dưới nước
      const g: Placement[] = [];
      for (let i = 0; i < 1500 && g.length < 420; i++) { const x = (rng() - 0.5) * 80, z = 1 + rng() * 30, y = this.y(x, z); if (y > -0.7 || y < -4.5 || noise2(x * 0.14, z * 0.14 + 3) < 0.52) continue; g.push({ x, y, z, s: 0.5 + rng() * 0.6 * Math.min(2, -y), r: rng() * 6.28 }); }
      this.grass('w', grassTuft(12, 0.8, 0.02, 0.3, 21), 0x4f7038, 0.35, g, 50, false, 90);
    }
  }
  private grass(id: string, geo: THREE.BufferGeometry, color: number, sway: number, items: Placement[], cell: number, reflect = false, reach = 1e9) {
    let m = this.leafMats.get('grass' + id + color);
    if (!m) this.leafMats.set('grass' + id + color, (m = foliageMaterial('grass', color, sway)));
    const before = this.worldGroup.children.length;
    if (!items.length) { geo.dispose(); return; }
    scatter(this.worldGroup, geo, m, items, { cell, vary: 0.4, reflect });
    this.lodSince(before, 0, reach);
    for (let i = before; i < this.worldGroup.children.length; i++) this.worldGroup.children[i].userData.own = true;
  }
}

function mergeWithColor(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const k: number[] = [], n: number[] = [], c: number[] = [];
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; k.push(...(g.attributes.position.array as Float32Array)); n.push(...(g.attributes.normal.array as Float32Array)); g0.dispose(); }
  for (let i = 0; i < k.length / 3; i++) c.push(1, 1, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(k, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
