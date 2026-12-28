import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { fishModelOf, hasFishModel, registerFishModel, releaseFishModels } from '../fish/fishMesh';
import { bodyOf } from '../fish/fishBodies';
import type { SpeciesRecord } from '../data/dataLoader';
import type { CharacterPresetId } from '../character/characters';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Chỉ còn tài nguyên có giấy phép rõ ràng; mỗi mục khớp một dòng trong ASSET_LICENSES.csv. */
const ROOT = './assets/gpu/'; // bản nén KTX2 do tools/assets/compress-textures.mjs tạo
const PH = (n: string) => `ph/${n}.glb`, SF = (n: string) => `models/sketchfab/${n}.glb`;
export const PROPS: Record<string, string> = {
  boulder_01: PH('boulder_01'), boulder_02: PH('namaqualand_boulder_02'), boulder_04: PH('namaqualand_boulder_04'), boulder_05: PH('namaqualand_boulder_05'),
  rock_07: PH('rock_07'), rock_09: PH('rock_09'), rock_moss: PH('rock_moss_set_01'),
  dead_trunk: PH('dead_tree_trunk'), dead_trunk_02: PH('dead_tree_trunk_02'), stump: PH('tree_stump_01'),
  lifebuoy: PH('lifebuoy'), buoy: PH('ocean_buoy'), crate: PH('wooden_crate_02'), plastic_crate: PH('plastic_crate_01'), drum: PH('Barrel_01'),
  bucket: PH('wooden_bucket_01'),
  fishing_supplies: SF('fishing_supplies'),
  fishing_lure: SF('fishing_lure_treble'),
  coral_reef: SF('coral_game_6k'),
  tacklebox: SF('tacklebox'), vietboat: SF('vietboat'), oldboat: SF('oldboat'), stilthouse: SF('stilthouse'), lotus: SF('lotus')
};
export type PersonId = CharacterPresetId | 'guard';

interface Entry { gltf: GLTF; size: THREE.Vector3; template: THREE.Group }
export interface PropClone { obj: THREE.Object3D; halfW: number; halfD: number; height: number }

export class RealisticAssetManager {
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private ktx = new KTX2Loader().setTranscoderPath(import.meta.env.DEV ? '/node_modules/three/examples/jsm/libs/basis/' : './basis/');
  private props = new Map<string, Promise<Entry | null>>();
  private ready = new Map<string, Entry>();
  private people = new Map<PersonId, Promise<GLTF | null>>();
  private ground = new Map<string, { map: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture }>();
  private pendingTex: Promise<unknown>[] = [];

  constructor(renderer: THREE.WebGLRenderer) {
    this.anisotropy = renderer.capabilities.getMaxAnisotropy();
    this.ktx.detectSupport(renderer);
    this.loader.setKTX2Loader(this.ktx);
  }
  private anisotropy: number;

  /** Nạp đúng những gì một bản đồ cần; mỗi file chỉ tải một lần. */
  public async ensureProps(keys: string[]): Promise<void> { await Promise.all(keys.map(k => this.loadProp(k))); }

  private loadProp(key: string): Promise<Entry | null> {
    let p = this.props.get(key);
    if (!p) this.props.set(key, (p = this.fetchProp(key)));
    return p;
  }
  /** Đá quét ảnh có hàng chục nghìn tam giác một hòn. Gần thì dùng bản vừa, xa thì bản nhẹ; chi tiết còn lại đã có trong ảnh bề mặt. */
  private async lighten(scene: THREE.Object3D) {
    const heavy: THREE.Mesh[] = [];
    scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.index && m.geometry.index.count > 36000 && !(m as THREE.SkinnedMesh).isSkinnedMesh) heavy.push(m); });
    if (!heavy.length) return;
    await MeshoptSimplifier.ready;
    for (const m of heavy) {
      const g = m.geometry, src = g.attributes.position, n = src.count, pos = new Float32Array(n * 3), idx = new Uint32Array(g.index!.array);
      for (let i = 0; i < n; i++) { pos[i * 3] = src.getX(i); pos[i * 3 + 1] = src.getY(i); pos[i * 3 + 2] = src.getZ(i); }
      const make = (tris: number, err: number) => { const [out] = MeshoptSimplifier.simplify(idx, pos, 3, tris * 3, err), q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(out, 1)); return q; };
      const lod = new THREE.LOD(), far = m.clone(); lod.position.copy(m.position); lod.quaternion.copy(m.quaternion); lod.scale.copy(m.scale);
      far.geometry = make(2200, 0.06); const near = m.clone(); near.geometry = make(11000, 0.02);
      for (const q of [near, far]) { q.position.set(0, 0, 0); q.quaternion.identity(); q.scale.set(1, 1, 1); }
      lod.addLevel(near, 0); lod.addLevel(far, 24, 0.08); m.parent!.add(lod); m.removeFromParent();
    }
    scene.updateMatrixWorld(true);
  }
  private async fetchProp(key: string): Promise<Entry | null> {
    const url = PROPS[key];
    if (!url) { console.warn('[Assets] chưa khai báo', key); return null; }
    try {
      const gltf = await this.loader.loadAsync(ROOT + url);
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat.transparent) { mat.transparent = false; mat.alphaTest = 0.4; mat.depthWrite = true; }
        if (mat.alphaTest > 0) mat.side = THREE.DoubleSide;
        if (mat.map) mat.map.anisotropy = this.anisotropy;
      });
      await this.lighten(gltf.scene);
      const box = new THREE.Box3().setFromObject(gltf.scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      const template = new THREE.Group(), inner = gltf.scene, s = 1 / Math.max(1e-4, size.y);
      inner.scale.multiplyScalar(s);
      inner.position.set(-c.x * s, -box.min.y * s, -c.z * s);
      template.add(inner);
      const e = { gltf, size, template };
      this.ready.set(key, e);
      return e;
    } catch (err) { console.warn('[Assets] không nạp được', key, err); return null; }
  }

  /** Bản sao có chiều cao `height` mét, gốc toạ độ ở chân vật. */
  public cloneProp(key: string, height = 1, castShadow = false): PropClone | null {
    const e = this.ready.get(key);
    if (!e) return null;
    const obj = e.template.clone(true), k = height / Math.max(1e-4, e.size.y);
    obj.scale.setScalar(height);
    obj.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = castShadow; });
    return { obj, halfW: e.size.x * k * 0.5, halfD: e.size.z * k * 0.5, height };
  }
  /** Các lưới đã chuẩn hoá về cao 1 m, dùng cho InstancedMesh. */
  public propMeshes(key: string): { geo: THREE.BufferGeometry; mat: THREE.Material; matrix: THREE.Matrix4 }[] {
    const e = this.ready.get(key), out: { geo: THREE.BufferGeometry; mat: THREE.Material; matrix: THREE.Matrix4 }[] = [];
    e?.template.updateMatrixWorld(true);
    e?.template.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) out.push({ geo: m.geometry, mat: m.material as THREE.Material, matrix: m.matrixWorld.clone() }); });
    return out;
  }

  public loadPerson(id: PersonId): Promise<GLTF | null> {
    let p = this.people.get(id);
    const get = () => this.loader.loadAsync(`${ROOT}models/people/${id}.glb`);
    if (!p) this.people.set(id, (p = get().catch(get).catch(e => { console.warn('[Assets] không nạp được nhân vật', id, e); return null; })));
    return p;
  }

  /** Đổi sang người khác thì trả lại bộ nhớ của người cũ: hai mươi mấy người mà giữ hết thì card 3 GB không chịu nổi. */
  public dropPerson(id: PersonId) {
    const p = this.people.get(id); if (!p) return; this.people.delete(id);
    void p.then(g => g?.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of [m.material].flat()) { for (const v of Object.values(q)) if (v instanceof THREE.Texture) v.dispose(); q.dispose(); } }));
  }

  /** Bộ ảnh màu + pháp tuyến + ARM (AO/Roughness/Metallic) lặp vô hạn. */
  public groundTexture(name: string): { map: THREE.Texture; normal: THREE.Texture; arm: THREE.Texture } {
    let t = this.ground.get(name);
    if (!t) {
      // Trả về ngay một texture rỗng để vật liệu gắn vào, dữ liệu nén chép vào sau khi tải xong.
      const load = (s: string) => {
        const x = new THREE.CompressedTexture([], 4, 4);
        this.pendingTex.push(this.ktx.loadAsync(`${ROOT}tex/${name}_${s}.ktx2`).then(t => {
          x.copy(t as THREE.CompressedTexture);
          x.wrapS = x.wrapT = THREE.RepeatWrapping;
          x.anisotropy = this.anisotropy;
          x.needsUpdate = true;
        }, () => console.warn('[Assets] thiếu ảnh', name, s)));
        return x;
      };
      this.ground.set(name, (t = { map: load('diff'), normal: load('nor'), arm: load('arm') }));
    }
    return t;
  }
  /** Trả bộ nhớ GPU của mọi thứ dùng chung; bản trên RAM còn nguyên nên bản đồ sau cần gì sẽ tự nạp lại nấy. */
  public releaseGpu() {
    releaseFishModels();
    for (const t of this.ground.values()) { t.map.dispose(); t.normal.dispose(); t.arm.dispose(); }
    for (const e of this.ready.values()) e.template.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const v of Object.values(m.material)) if (v instanceof THREE.Texture) v.dispose();
    });
  }
  /** Model cá thật cho các loài sắp xuất hiện; loài nào thiếu file thì vẫn có thân dựng bằng code. */
  public async ensureFish(species: SpeciesRecord[]): Promise<void> {
    const need = new Map<string, SpeciesRecord>();
    for (const s of species) { const m = fishModelOf(s); if (m && !hasFishModel(m)) need.set(m, s); }
    await Promise.all([...need].map(async ([name, sp]) => {
      try {
        const mesh = this.meshesOf(await this.loader.loadAsync(ROOT + SF(name)))[0];
        registerFishModel(name, bodyOf(sp), mesh.geo, mesh.mat);
      } catch (e) { console.warn('[Assets] không nạp được cá', name, e); }
    }));
  }
  /** Máy câu hai mảnh: thân và tay quay. */
  public async loadReel() {
    try { return this.meshesOf(await this.loader.loadAsync(ROOT + SF('reel'))); } catch (e) { console.warn('[Assets] không nạp được máy câu', e); return null; }
  }
  /** Đỉnh trong GLB được lượng tử hoá; trải ra số thực kèm biến đổi của nút để shader đọc đúng toạ độ. */
  private meshesOf(gltf: GLTF) {
    const out: { name: string; geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = new THREE.BufferGeometry(), a = m.geometry.attributes;
      for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
        const s = a[k], f = new Float32Array(s.count * n);
        for (let i = 0; i < s.count; i++) { f[i * n] = s.getX(i); f[i * n + 1] = s.getY(i); if (n === 3) f[i * n + 2] = s.getZ(i); }
        g.setAttribute(k, new THREE.BufferAttribute(f, n));
      }
      g.setIndex(m.geometry.index);
      const mat = m.material as THREE.MeshStandardMaterial;
      const t = mat.map; // KHR_texture_transform đi kèm lượng tử hoá UV
      if (t) { t.updateMatrix(); const uv = g.attributes.uv as THREE.BufferAttribute; if (!t.matrix.equals(new THREE.Matrix3())) { uv.applyMatrix3(t.matrix); for (const x of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.aoMap]) if (x) { x.offset.set(0, 0); x.repeat.set(1, 1); x.rotation = 0; x.updateMatrix(); } } t.anisotropy = this.anisotropy; }
      out.push({ name: o.name || o.parent?.name || '', geo: g.applyMatrix4(m.matrixWorld), mat });
    });
    return out;
  }
  public async texturesReady() { await Promise.all(this.pendingTex); this.pendingTex = []; }
}
