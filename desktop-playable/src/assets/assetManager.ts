import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface AssetManifest {
  characters: Record<string, string>;
  animations?: Record<string, string>;
  fish: Record<string, string>;
  models: Record<string, string>;
  textures: Record<string, { diffuse?: string; nor_gl?: string; rough?: string }>;
  hdris: Record<string, string>;
}

export interface PbrTextureSet {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
}

interface CachedGltfEntry {
  gltf: GLTF;
  hasSkin: boolean;
  size: THREE.Vector3;
  center: THREE.Vector3;
  minY: number;
  unitNormalizedTemplate: THREE.Group | null;
}

export class RealisticAssetManager {
  private gltfLoader = new GLTFLoader();
  private rgbeLoader = new RGBELoader();
  private texLoader = new THREE.TextureLoader();
  private pmrem: THREE.PMREMGenerator;

  public manifest: AssetManifest | null = null;
  private gltfCache = new Map<string, CachedGltfEntry>();
  private nativeSoldierClips = new Map<string, THREE.AnimationClip>();
  private hdriCache = new Map<string, THREE.Texture>();
  private pbrCache = new Map<string, PbrTextureSet>();

  constructor(renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();
  }

  public async loadManifest(onProgress?: (label: string, pct: number) => void): Promise<void> {
    try {
      onProgress?.('Đang nạp model 3D, bảo vệ tuần tra & 12 quần xã...', 8);
      const res = await fetch('./assets/asset_manifest.json');
      if (!res.ok) return;
      this.manifest = (await res.json()) as AssetManifest;

      const tasks: Array<() => Promise<void>> = [];

      if (this.manifest.hdris.river_day) {
        tasks.push(async () => { await this.getHdri('river_day'); });
      }
      for (const texKey of Object.keys(this.manifest.textures)) {
        tasks.push(async () => { await this.getPbrTextures(texKey, texKey === 'pier_wood' ? 4 : 26); });
      }
      // Always preload Soldier.glb FIRST so its clean GLTF Y-up Idle/Walk/Run clips are ready for all avatars & patrolling guards!
      if (this.manifest.characters.ranger) {
        tasks.push(async () => {
          const entry = await this.loadGltf(this.manifest!.characters.ranger);
          if (entry?.gltf.animations) {
            for (const c of entry.gltf.animations) {
              const low = c.name.toLowerCase();
              if (low.includes('idle')) this.nativeSoldierClips.set('idle', c);
              else if (low.includes('walk')) this.nativeSoldierClips.set('walk', c);
              else if (low.includes('run')) this.nativeSoldierClips.set('run', c);
            }
          }
        });
      }
      for (const fishKey of Object.keys(this.manifest.fish)) {
        const url = this.manifest.fish[fishKey];
        if (url) tasks.push(async () => { await this.loadGltf(url); });
      }
      for (const propKey of Object.keys(this.manifest.models)) {
        const url = this.manifest.models[propKey];
        if (url) tasks.push(async () => { await this.loadGltf(url); });
      }

      let done = 0;
      const total = Math.max(1, tasks.length);
      for (let i = 0; i < tasks.length; i += 4) {
        await Promise.all(
          tasks.slice(i, i + 4).map(async (fn) => {
            try { await fn(); } catch (e) { console.warn('[AssetManager] Optional asset skipped:', e); }
            done++;
            onProgress?.(`Đang nạp tài nguyên 3D (${done}/${total})...`, 12 + Math.round((done / total) * 84));
          })
        );
      }
      onProgress?.('Sẵn sàng vào hồ câu trộm!', 100);
    } catch (err) {
      console.warn('[AssetManager] Manifest fallback:', err);
    }
  }

  /**
   * Retargets Soldier.glb's native GLTF Y-up Idle/Walk/Run animations cleanly onto Avaturn / Brunette
   * (both are Y-up meters GLTF Mixamo rigs!). Keeps ONLY quaternion tracks (excluding Hips root tilt drift)
   * so running & walking postures stay 100% upright and anatomically accurate!
   */
  public getRetargetedGltfClips(targetRoot: THREE.Object3D): Record<string, THREE.AnimationClip> {
    const boneMap = new Map<string, string>();
    targetRoot.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        const clean = obj.name.replace(/^mixamorig:?/i, '').toLowerCase();
        if (!boneMap.has(clean)) boneMap.set(clean, obj.name);
      }
    });

    const out: Record<string, THREE.AnimationClip> = {};
    for (const [key, srcClip] of this.nativeSoldierClips.entries()) {
      const newTracks: THREE.KeyframeTrack[] = [];
      for (const track of srcClip.tracks) {
        if (!track.name.endsWith('.quaternion')) continue;
        const dotIdx = track.name.lastIndexOf('.');
        const rawBone = track.name.slice(0, dotIdx);
        const prop = track.name.slice(dotIdx);
        const clean = rawBone.replace(/^mixamorig:?/i, '').toLowerCase();
        const actualBoneName = boneMap.get(clean);
        if (!actualBoneName) continue;

        const cloned = track.clone();
        cloned.name = `${actualBoneName}${prop}`;
        newTracks.push(cloned);
      }
      if (newTracks.length > 0) {
        out[key] = new THREE.AnimationClip(key, srcClip.duration, newTracks);
      }
    }
    return out;
  }

  public async loadGltf(url: string): Promise<CachedGltfEntry | null> {
    if (this.gltfCache.has(url)) return this.gltfCache.get(url)!;
    try {
      const gltf = await this.gltfLoader.loadAsync(`./${url}`);
      gltf.scene.updateMatrixWorld(true);

      let hasSkin = false;
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.SkinnedMesh).isSkinnedMesh) hasSkin = true;
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = false;
          m.receiveShadow = true;
          if (m.material && !Array.isArray(m.material)) {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat.transparent || mat.alphaTest > 0) mat.side = THREE.DoubleSide;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      let unitTemplate: THREE.Group | null = null;
      if (!hasSkin && size.y > 0.001) {
        unitTemplate = new THREE.Group();
        const inner = gltf.scene.clone(true);
        const s = 1.0 / size.y;
        inner.scale.multiplyScalar(s);
        inner.updateMatrixWorld(true);
        const b2 = new THREE.Box3().setFromObject(inner);
        const c2 = new THREE.Vector3();
        b2.getCenter(c2);
        inner.position.set(-c2.x, -b2.min.y, -c2.z);
        unitTemplate.add(inner);
      }

      const entry: CachedGltfEntry = { gltf, hasSkin, size, center, minY: box.min.y, unitNormalizedTemplate: unitTemplate };
      this.gltfCache.set(url, entry);
      return entry;
    } catch (e) {
      console.warn(`[AssetManager] GLTF load failed (${url}):`, e);
      return null;
    }
  }

  public cloneProp(modelKey: string, targetHeightMeters = 1.0, castShadow = false): { obj: THREE.Object3D; halfW: number; halfD: number; height: number } | null {
    const url = this.manifest?.models?.[modelKey];
    if (!url) return null;
    const entry = this.gltfCache.get(url);
    if (!entry) return null;

    const scaleY = entry.size.y > 0.001 ? targetHeightMeters / entry.size.y : 1;
    let wrapper: THREE.Object3D;

    if (entry.hasSkin) {
      const skinnedClone = SkeletonUtils.clone(entry.gltf.scene);
      skinnedClone.scale.multiplyScalar(scaleY);
      skinnedClone.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(skinnedClone);
      const c2 = new THREE.Vector3();
      b2.getCenter(c2);
      skinnedClone.position.set(-c2.x, -b2.min.y, -c2.z);
      const grp = new THREE.Group();
      grp.add(skinnedClone);
      wrapper = grp;
    } else if (entry.unitNormalizedTemplate) {
      wrapper = entry.unitNormalizedTemplate.clone(true);
      wrapper.scale.setScalar(targetHeightMeters);
    } else {
      wrapper = entry.gltf.scene.clone(true);
    }

    if (castShadow) {
      wrapper.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    }

    return {
      obj: wrapper,
      halfW: entry.size.x * scaleY * 0.5,
      halfD: entry.size.z * scaleY * 0.5,
      height: targetHeightMeters
    };
  }

  public async cloneCharacter(charKey: string, tintGuard = false): Promise<{ root: THREE.Object3D; animations: THREE.AnimationClip[]; gltfRetargetClips: Record<string, THREE.AnimationClip> } | null> {
    const url = this.manifest?.characters?.[charKey];
    if (!url) return null;
    const entry = await this.loadGltf(url);
    if (!entry) return null;

    const root = SkeletonUtils.clone(entry.gltf.scene);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        if (tintGuard && m.material && !Array.isArray(m.material)) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.color.lerp(new THREE.Color(0x1e4ea8), 0.55); // Security guard dark-blue uniform tint!
          m.material = mat;
        }
      }
    });

    if (entry.size.y > 0.1) {
      const s = 1.78 / entry.size.y;
      root.scale.multiplyScalar(s);
      root.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(root);
      root.position.y -= b2.min.y;
    }

    const gltfRetargetClips = entry.gltf.animations.length === 0 ? this.getRetargetedGltfClips(root) : {};
    return { root, animations: entry.gltf.animations || [], gltfRetargetClips };
  }

  public cloneRealisticFish(fishKey: string, targetLengthMeters = 1.0, tintHex?: number): { obj: THREE.Object3D; mixer: THREE.AnimationMixer | null } | null {
    const url = this.manifest?.fish?.[fishKey] || this.manifest?.fish?.barramundi;
    if (!url) return null;
    const entry = this.gltfCache.get(url);
    if (!entry) return null;

    const clone = entry.hasSkin ? SkeletonUtils.clone(entry.gltf.scene) : entry.gltf.scene.clone(true);
    const maxAxis = Math.max(entry.size.x, entry.size.y, entry.size.z);
    const s = maxAxis > 0.001 ? targetLengthMeters / maxAxis : 1;
    clone.scale.multiplyScalar(s);
    clone.updateMatrixWorld(true);

    const b2 = new THREE.Box3().setFromObject(clone);
    const c2 = new THREE.Vector3();
    b2.getCenter(c2);
    clone.position.sub(c2);

    const wrapper = new THREE.Group();
    if (entry.size.x > entry.size.z * 1.15) {
      clone.rotation.y = Math.PI / 2;
    } else if (fishKey === 'barramundi') {
      clone.rotation.y = Math.PI;
    }
    wrapper.add(clone);

    // Ensure every fish model has bright wet-scale PBR visibility underwater (never dark/culled!)
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        mesh.renderOrder = 2;
        if (mesh.material && !Array.isArray(mesh.material)) {
          const baseMat = mesh.material as THREE.MeshStandardMaterial;
          if (tintHex !== undefined && tintHex !== 0xdde6e3) {
            const mat = baseMat.clone();
            mat.color.lerp(new THREE.Color(tintHex), 0.35);
            mat.envMapIntensity = 1.6;
            mesh.material = mat;
          } else {
            baseMat.envMapIntensity = 1.6;
          }
        }
      }
    });

    let mixer: THREE.AnimationMixer | null = null;
    if (entry.hasSkin && entry.gltf.animations && entry.gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(clone);
      const swimClip = entry.gltf.animations.find(a => /swim/i.test(a.name)) || entry.gltf.animations[0];
      const action = mixer.clipAction(swimClip);
      action.time = Math.random() * Math.max(0.5, swimClip.duration);
      action.play();
    }

    return { obj: wrapper, mixer };
  }

  public async getHdri(hdriKey: string): Promise<THREE.Texture | null> {
    if (this.hdriCache.has(hdriKey)) return this.hdriCache.get(hdriKey)!;
    const url = this.manifest?.hdris?.[hdriKey];
    if (!url) return null;
    try {
      const raw = await this.rgbeLoader.loadAsync(`./${url}`);
      raw.mapping = THREE.EquirectangularReflectionMapping;
      const env = this.pmrem.fromEquirectangular(raw).texture;
      raw.dispose();
      this.hdriCache.set(hdriKey, env);
      return env;
    } catch (e) {
      console.warn(`[AssetManager] HDRI load failed (${hdriKey}):`, e);
      return null;
    }
  }

  public async getPbrTextures(texKey: string, repeat = 16): Promise<PbrTextureSet | null> {
    if (this.pbrCache.has(texKey)) return this.pbrCache.get(texKey)!;
    const entry = this.manifest?.textures?.[texKey];
    if (!entry) return null;

    const loadTex = async (rel?: string, isSrgb = false): Promise<THREE.Texture | null> => {
      if (!rel) return null;
      const tex = await this.texLoader.loadAsync(`./${rel}`);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    };

    const set: PbrTextureSet = {
      map: await loadTex(entry.diffuse, true),
      normalMap: await loadTex(entry.nor_gl, false),
      roughnessMap: await loadTex(entry.rough, false)
    };
    this.pbrCache.set(texKey, set);
    return set;
  }
}
