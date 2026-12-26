import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Chỉ còn tài nguyên có giấy phép rõ ràng; mỗi mục khớp một dòng trong ASSET_LICENSES.csv. */
const PH = (n: string) => `assets/ph/${n}.glb`;
export const PROPS: Record<string, string> = {
  boulder_01: PH('boulder_01'), boulder_02: PH('namaqualand_boulder_02'), boulder_04: PH('namaqualand_boulder_04'), boulder_05: PH('namaqualand_boulder_05'),
  rock_07: PH('rock_07'), rock_09: PH('rock_09'), rock_moss: PH('rock_moss_set_01'),
  dead_trunk: PH('dead_tree_trunk'), dead_trunk_02: PH('dead_tree_trunk_02'), stump: PH('tree_stump_01'),
  lifebuoy: PH('lifebuoy'), buoy: PH('ocean_buoy'), crate: PH('wooden_crate_02'), plastic_crate: PH('plastic_crate_01'), drum: PH('Barrel_01'),
  bucket: PH('wooden_bucket_01'),
  fishing_supplies: 'assets/models/sketchfab/fishing_supplies.glb',
  fishing_lure: 'assets/models/sketchfab/fishing_lure_treble.glb',
  coral_reef: 'assets/models/sketchfab/coral_game_6k.glb'
};
export type PersonId = 'angler_m' | 'angler_f' | 'angler_w' | 'guard';

interface Entry { gltf: GLTF; size: THREE.Vector3; template: THREE.Group }
export interface PropClone { obj: THREE.Object3D; halfW: number; halfD: number; height: number }

export class RealisticAssetManager {
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private texLoader = new THREE.TextureLoader();
  private props = new Map<string, Promise<Entry | null>>();
  private ready = new Map<string, Entry>();
  private people = new Map<PersonId, Promise<GLTF | null>>();
  private ground = new Map<string, { map: THREE.Texture; normal: THREE.Texture }>();
  private pendingTex: Promise<unknown>[] = [];

  constructor(private anisotropy = 8) {}

  /** Nạp đúng những gì một bản đồ cần; mỗi file chỉ tải một lần. */
  public async ensureProps(keys: string[]): Promise<void> { await Promise.all(keys.map(k => this.loadProp(k))); }

  private loadProp(key: string): Promise<Entry | null> {
    let p = this.props.get(key);
    if (!p) this.props.set(key, (p = this.fetchProp(key)));
    return p;
  }
  private async fetchProp(key: string): Promise<Entry | null> {
    const url = PROPS[key];
    if (!url) { console.warn('[Assets] chưa khai báo', key); return null; }
    try {
      const gltf = await this.loader.loadAsync('./' + url);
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
    if (!p) this.people.set(id, (p = this.loader.loadAsync(`./assets/models/people/${id}.glb`).catch(e => { console.warn('[Assets] không nạp được nhân vật', id, e); return null; })));
    return p;
  }

  /** Cặp ảnh màu + pháp tuyến lặp vô hạn. */
  public groundTexture(name: string): { map: THREE.Texture; normal: THREE.Texture } {
    let t = this.ground.get(name);
    if (!t) {
      const load = (s: string, srgb: boolean) => {
        let done!: () => void;
        this.pendingTex.push(new Promise<void>(r => (done = r)));
        const x = this.texLoader.load(`./assets/tex/${name}_${s}.jpg`, () => done(), undefined, () => { console.warn('[Assets] thiếu ảnh', name, s); done(); });
        x.wrapS = x.wrapT = THREE.RepeatWrapping;
        x.anisotropy = this.anisotropy;
        if (srgb) x.colorSpace = THREE.SRGBColorSpace;
        return x;
      };
      this.ground.set(name, (t = { map: load('diff', true), normal: load('nor', false) }));
    }
    return t;
  }
  /** Trả bộ nhớ GPU của mọi thứ dùng chung; bản trên RAM còn nguyên nên bản đồ sau cần gì sẽ tự nạp lại nấy. */
  public releaseGpu() {
    for (const t of this.ground.values()) { t.map.dispose(); t.normal.dispose(); }
    for (const e of this.ready.values()) e.template.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const v of Object.values(m.material)) if (v instanceof THREE.Texture) v.dispose();
    });
  }
  public async texturesReady() { await Promise.all(this.pendingTex); this.pendingTex = []; }
}
