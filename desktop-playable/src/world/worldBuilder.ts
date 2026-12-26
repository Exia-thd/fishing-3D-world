import * as THREE from 'three';
import { BIOME_PROFILES, MapManifestRecord } from '../data/dataLoader';
import { RealisticAssetManager } from '../assets/assetManager';

export interface ClimbableRock {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export class WorldSceneBuilder {
  public worldGroup = new THREE.Group();
  public waterUniforms: {
    uTime: { value: number };
    uWaveAmp: { value: number };
    uCurrentXZ: { value: THREE.Vector2 };
    uPolarized: { value: number };
    uShallowColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
  public climbableRocks: ClimbableRock[] = [];
  public submergedSnags: THREE.Vector3[] = [];
  public patrolWaypoints: THREE.Vector3[][] = [];
  public spawnPoint = new THREE.Vector3(0, 1.5, -5.5);

  private currentBiomeId = 'SEAsiaMekong';
  private mapSeed = 101;
  private maxDepthM = 14;
  private splashes: { mesh: THREE.Mesh; age: number; maxAge: number }[] = [];
  private dockedBoat: THREE.Object3D | null = null;
  private dockedBoatBaseY = -0.25;

  constructor(private scene: THREE.Scene, private assets: RealisticAssetManager) {
    this.scene.add(this.worldGroup);
    this.waterUniforms = {
      uTime: { value: 0 },
      uWaveAmp: { value: 0.14 },
      uCurrentXZ: { value: new THREE.Vector2(0.4, 0.1) },
      uPolarized: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x286f6a) },
      uDeepColor: { value: new THREE.Color(0x072336) },
      uSkyColor: { value: new THREE.Color(0x9ed3f0) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.78, 0.35).normalize() }
    };
  }

  /**
   * 12 DISTINCT BIOME TOPOGRAPHIES so every biome looks & plays completely differently!
   */
  public sampleTerrainHeight = (x: number, z: number): number => {
    const s = this.mapSeed * 0.017;

    // 1. Offshore Pelagic: Deep ocean everywhere (player stands on big offshore platform/trawler!)
    if (this.currentBiomeId === 'OffshorePelagic') {
      return -22 - Math.sin(x * 0.05 + s) * 2.0;
    }

    // 2. Alpine Mountain Stream / Gorge: Narrow winding canyon with high steep rock walls on left & right!
    if (this.currentBiomeId === 'AlpineMountainStream') {
      const riverCenter = Math.sin(z * 0.06 + s) * 8.0;
      const distFromRiver = Math.abs(x - riverCenter);
      if (z < -1) {
        // Entry rocky bank behind player
        return Math.min(24, (-z) * 0.32 + Math.max(0, distFromRiver - 12) * 0.55);
      }
      if (distFromRiver < 16) {
        return -(1.0 + (1.0 - distFromRiver / 16) * 6.5);
      }
      return Math.min(28, (distFromRiver - 16) * 0.68 + Math.sin(z * 0.14) * 1.4);
    }

    // 3. Surf & Rock Headland: Jutting rocky peninsula extending out into ocean on 3 sides!
    if (this.currentBiomeId === 'SurfAndRock') {
      const peninsula = Math.exp(-Math.pow(x / 18, 2)) * 18 - z;
      if (peninsula > 0) {
        return Math.min(12, peninsula * 0.28 + Math.sin(x * 0.15 + z * 0.15) * 0.5);
      }
      return -Math.min(18, (-peninsula) * 0.35 + 1.0);
    }

    // 4. Urban Harbor: Flat concrete quay wall at z <= 1, sudden deep harbor basin drop at z > 1!
    if (this.currentBiomeId === 'UrbanHarbor') {
      if (z <= 1.2) return 1.5;
      return -Math.min(14, 3.5 + (z - 1.2) * 0.25);
    }

    // 5. Arctic Ice Tundra: Wide snow banks + flat frozen lake bed
    if (this.currentBiomeId === 'ArcticIceTundra') {
      if (z < -4) return Math.min(16, (-4 - z) * 0.28 + Math.sin(x * 0.08) * 1.2);
      return -Math.min(18, 2.5 + (z + 4) * 0.25);
    }

    // 6. Nordic Fjord: Dramatic steep canyon walls on left & right plunging into deep navy fjord!
    if (this.currentBiomeId === 'NordicFjord') {
      const sideCliff = Math.max(0, Math.abs(x) - 24) * 0.82;
      const shoreZ = Math.sin(x * 0.04 + s) * 3.5;
      const dW = z - shoreZ;
      if (dW < 0) return Math.min(34, -dW * 0.35 + sideCliff);
      return Math.max(-24, sideCliff - dW * 0.55 - 1.5);
    }

    // 7. Tropical Coral Reef (Vịnh Hạ Long / Phú Quốc): Curved sandy beach bay + shallow turquoise reef shelf!
    if (this.currentBiomeId === 'TropicalCoralReef') {
      const bayCurve = Math.pow(x / 46, 2) * 14 - 2;
      const dW = z - bayCurve;
      if (dW < 0) return Math.min(18, -dW * 0.26 + Math.sin(x * 0.09) * 0.8);
      return -Math.min(20, dW * 0.22 + 0.6);
    }

    // 8. Default Delta / Rainforest / Estuary / Temperate / Carp Lake with curved natural shore
    const shoreZ = Math.sin(x * 0.055 + s) * 5.2 + Math.cos(x * 0.11 - s) * 2.4;
    const distIntoWater = z - shoreZ;
    const macro = Math.sin(x * 0.04 + s) * Math.cos(z * 0.04 - s) * 2.1;
    const detail = Math.sin(x * 0.17 + z * 0.13) * 0.32;

    if (distIntoWater < 0) {
      return Math.min(20, -distIntoWater * 0.24) + macro * 0.45 + detail;
    }
    const shelf = Math.min(1, distIntoWater / 12) * 1.4;
    const drop = Math.min(1, Math.max(0, distIntoWater - 10) / 38) * (this.maxDepthM - 1.4);
    return -(shelf + drop + Math.abs(Math.sin(x * 0.06 + s) * Math.sin(z * 0.05)) * 1.5);
  };

  public sampleSurfaceWithRocks(x: number, z: number): number {
    let h = this.sampleTerrainHeight(x, z);
    for (const r of this.climbableRocks) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        h = Math.max(h, r.topY);
      }
    }
    return h;
  }

  public spawnSplash(pos: THREE.Vector3, scale = 1.0) {
    const geo = new THREE.RingGeometry(0.18, 0.44, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xf0fcff, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 0.09, pos.z);
    mesh.scale.setScalar(scale);
    this.worldGroup.add(mesh);
    this.splashes.push({ mesh, age: 0, maxAge: 1.25 });
  }

  public tick(dt: number, elapsedSec: number, windMag: number, currentXZ: THREE.Vector2, polarized: boolean, sunDir: THREE.Vector3) {
    this.waterUniforms.uTime.value = elapsedSec;
    this.waterUniforms.uWaveAmp.value = this.currentBiomeId === 'ArcticIceTundra' ? 0.02 : Math.max(0.06, Math.min(0.40, 0.06 + windMag * 0.022));
    this.waterUniforms.uCurrentXZ.value.copy(currentXZ);
    this.waterUniforms.uPolarized.value = polarized ? 1.0 : 0.0;
    this.waterUniforms.uSunDir.value.copy(sunDir).normalize();

    if (this.dockedBoat) {
      this.dockedBoat.position.y = this.dockedBoatBaseY + Math.sin(elapsedSec * 1.6) * 0.07;
      this.dockedBoat.rotation.z = Math.sin(elapsedSec * 1.2) * 0.03;
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.age += dt;
      const t = sp.age / sp.maxAge;
      sp.mesh.scale.addScalar(dt * 4.8);
      (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.92);
      if (sp.age >= sp.maxAge) {
        this.worldGroup.remove(sp.mesh);
        sp.mesh.geometry.dispose();
        (sp.mesh.material as THREE.Material).dispose();
        this.splashes.splice(i, 1);
      }
    }
  }

  private freezeStatic(obj: THREE.Object3D) {
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { o.matrixAutoUpdate = false; });
  }

  public async buildForMap(map: MapManifestRecord) {
    // Preload HDRI & PBR textures BEFORE clearing the previous world so map switches swap in 1 crisp frame!
    const hdriKey = this.pickHdriKey(map.biomeId);
    const useBeachTex = map.biomeId === 'TropicalCoralReef' || map.biomeId === 'SurfAndRock' || map.biomeId === 'MangroveEstuary';
    const [envTex, terrainPbr, woodPbr] = await Promise.all([
      this.assets.getHdri(hdriKey),
      this.assets.getPbrTextures(useBeachTex ? 'shore_pebbles' : 'grass_rock', 26),
      this.assets.getPbrTextures('pier_wood', 4)
    ]);

    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.climbableRocks = [];
    this.submergedSnags = [];
    this.patrolWaypoints = [];
    this.splashes = [];
    this.dockedBoat = null;
    this.currentBiomeId = map.biomeId;

    let hash = 0;
    for (let i = 0; i < map.mapId.length; i++) hash = (hash * 31 + map.mapId.charCodeAt(i)) | 0;
    this.mapSeed = Math.abs(hash) % 9973;

    const biome = BIOME_PROFILES[map.biomeId] ?? BIOME_PROFILES.SEAsiaMekong;
    this.maxDepthM = biome.maxDepthM;

    // 1. HDRI Skybox & IBL per Biome
    if (envTex) {
      this.scene.environment = envTex;
      this.scene.background = envTex;
      this.scene.backgroundBlurriness = 0.025;
      this.scene.backgroundIntensity = 1.05;
    } else {
      this.scene.background = new THREE.Color(biome.skyHorizonHex);
    }
    this.scene.fog = new THREE.FogExp2(biome.skyHorizonHex, 0.0034);

    const tint = new THREE.Color(map.waterTintHex);
    this.waterUniforms.uShallowColor.value.copy(tint).multiplyScalar(1.3);
    this.waterUniforms.uDeepColor.value.copy(tint).multiplyScalar(0.32);
    this.waterUniforms.uSkyColor.value.setHex(biome.skyHorizonHex);

    // 2. Sculpted PBR Terrain

    const tGeo = new THREE.PlaneGeometry(240, 240, 76, 76);
    tGeo.rotateX(-Math.PI / 2);
    tGeo.translate(0, 0, 28);
    const pos = tGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const dryTint = map.biomeId === 'ArcticIceTundra'
      ? new THREE.Color(0xeef5fc)
      : map.biomeId === 'UrbanHarbor'
        ? new THREE.Color(0x888d94)
        : new THREE.Color(0xffffff).lerp(new THREE.Color(biome.bankHex), 0.42);
    const wetSand = map.biomeId === 'ArcticIceTundra' ? new THREE.Color(0xd2e6f5) : new THREE.Color(0xcab992);
    const deepBed = new THREE.Color(0x283836);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.sampleTerrainHeight(x, z);
      pos.setY(i, y);
      if (y < -1.2) tmpCol.copy(deepBed);
      else if (y < 0.85) tmpCol.copy(wetSand).lerp(dryTint, (y + 1.2) / 2.05);
      else tmpCol.copy(dryTint);
      cols[i * 3] = tmpCol.r;
      cols[i * 3 + 1] = tmpCol.g;
      cols[i * 3 + 2] = tmpCol.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    tGeo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      tGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: map.biomeId === 'UrbanHarbor' ? null : (terrainPbr?.map ?? null),
        normalMap: map.biomeId === 'UrbanHarbor' ? null : (terrainPbr?.normalMap ?? null),
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.9,
        metalness: 0.02
      })
    );
    terrain.receiveShadow = true;
    this.worldGroup.add(terrain);
    this.freezeStatic(terrain);

    // 3. Clear-Shallow Photorealistic Water Surface (so player CAN SEE fish near surface!)
    const wGeo = new THREE.PlaneGeometry(260, 240, 64, 64);
    wGeo.rotateX(-Math.PI / 2);
    wGeo.translate(0, 0, 60);
    const wMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        uniform float uWaveAmp;
        uniform vec2 uCurrentXZ;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vWaveH;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float t = uTime * 1.35;
          float w1 = sin(wp.x * 0.16 + wp.z * 0.13 + t * 1.1) * uWaveAmp;
          float w2 = sin(wp.x * 0.42 - wp.z * 0.35 + t * 1.85) * (uWaveAmp * 0.42);
          float w3 = sin((wp.x + uCurrentXZ.x * uTime) * 1.35 + (wp.z + uCurrentXZ.y * uTime) * 1.15 + t * 3.0) * (uWaveAmp * 0.16);
          float h = w1 + w2 + w3;
          wp.y += h;
          float dx = cos(wp.x * 0.16 + wp.z * 0.13 + t * 1.1) * 0.16 * uWaveAmp + cos(wp.x * 0.42 - wp.z * 0.35 + t * 1.85) * 0.42 * (uWaveAmp * 0.42);
          float dz = cos(wp.x * 0.16 + wp.z * 0.13 + t * 1.1) * 0.13 * uWaveAmp - cos(wp.x * 0.42 - wp.z * 0.35 + t * 1.85) * 0.35 * (uWaveAmp * 0.42);
          vWorldPos = wp.xyz;
          vNormalW = normalize(vec3(-dx, 1.0, -dz));
          vWaveH = h;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunDir;
        uniform float uWaveAmp;
        uniform float uPolarized;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vWaveH;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float r1 = sin(vWorldPos.x * 5.2 + uTime * 2.6) * cos(vWorldPos.z * 4.8 - uTime * 2.1);
          float r2 = sin(vWorldPos.x * 9.5 - vWorldPos.z * 8.2 + uTime * 3.4);
          vec3 N = normalize(vNormalW + vec3(r1 * 0.04, 0.0, r2 * 0.04));

          float fresnel = pow(1.0 - max(dot(V, N), 0.0), 3.6) * mix(0.85, 0.18, uPolarized);
          float depthMix = clamp((vWorldPos.z - 2.0) / 48.0, 0.0, 1.0);
          vec3 waterBody = mix(uShallowColor, uDeepColor, depthMix);

          float caustics = pow(max(0.0, sin(vWorldPos.x * 1.9 + uTime * 1.7) * sin(vWorldPos.z * 2.1 - uTime * 1.5)), 4.0);
          waterBody += vec3(0.20, 0.32, 0.30) * caustics * (1.0 - depthMix) * 0.6;

          vec3 H = normalize(uSunDir + V);
          float sunSpec = pow(max(dot(N, H), 0.0), 160.0) * mix(1.3, 0.18, uPolarized);
          float shoreFoam = (1.0 - smoothstep(-1.5, 4.0, vWorldPos.z)) * (0.45 + 0.55 * sin(vWorldPos.x * 1.4 + uTime * 2.0));
          float crestFoam = smoothstep(uWaveAmp * 0.78, uWaveAmp * 1.38, vWaveH) * 0.5;
          float foam = clamp(shoreFoam * 0.35 + crestFoam, 0.0, 0.8);

          vec3 col = mix(waterBody, uSkyColor * 0.92, fresnel * 0.68);
          col += vec3(1.0, 0.96, 0.86) * sunSpec;
          col = mix(col, vec3(0.92, 0.97, 1.0), foam * 0.6);

          // Crystal clear shallows (0.38 alpha) so real 3D fish & coral reefs underneath pop clearly!
          float alpha = mix(0.38, 0.72, depthMix) * mix(1.0, 0.55, uPolarized);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.renderOrder = 10; // Render transparent water AFTER opaque underwater 3D fish & coral!
    this.worldGroup.add(waterMesh);
    this.freezeStatic(waterMesh);

    let seed = this.mapSeed + 23;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    // 4. BIOME-SPECIFIC SIGNATURE LANDMARKS (so EVERY biome feels instantly unique!)
    this.buildBiomeSignatureLandmarks(map, rand, woodPbr);

    // 5. Climbable Boulders (except OffshorePelagic & UrbanHarbor quay)
    if (map.biomeId !== 'OffshorePelagic' && map.biomeId !== 'UrbanHarbor') {
      const rockKeys = ['boulder', 'moss_rock'];
      const rockCount = Math.round(10 * biome.rockDensity) + 4;
      for (let i = 0; i < rockCount; i++) {
        const rx = (rand() - 0.5) * 86;
        const rz = -9 + rand() * 14;
        // Keep central spawn shoreline & forward dodge-roll corridor completely open!
        if (Math.abs(rx) < 6.0 && rz > -10 && rz < 4) continue;
        if (rx > 6 && rx < 16 && rz > -5 && rz < 14) continue;
        const ry = this.sampleTerrainHeight(rx, rz);
        if (ry < -0.5) continue;
        const targetH = 1.25 + rand() * 1.3;
        const res = this.assets.cloneProp(rockKeys[i % rockKeys.length], targetH, true);
        if (res) {
          res.obj.position.set(rx, ry - 0.2, rz);
          res.obj.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(res.obj);
          this.freezeStatic(res.obj);
          this.climbableRocks.push({
            minX: rx - res.halfW * 0.85, maxX: rx + res.halfW * 0.85,
            minZ: rz - res.halfD * 0.85, maxZ: rz + res.halfD * 0.85,
            topY: ry - 0.2 + res.height * 0.88
          });
        }
      }
    }

    // 6. Submerged Snags OR Coral Reefs
    const isCoralBiome = map.biomeId === 'TropicalCoralReef' || map.biomeId === 'SurfAndRock';
    for (let i = 0; i < 10; i++) {
      const sx = (rand() - 0.5) * 78;
      const sz = 14 + rand() * 48;
      const bedY = this.sampleTerrainHeight(sx, sz);
      this.submergedSnags.push(new THREE.Vector3(sx, bedY + 0.65, sz));
      const propKey = isCoralBiome ? 'coral_reef' : (i % 2 === 0 ? 'dead_log' : 'boulder');
      const res = this.assets.cloneProp(propKey, isCoralBiome ? 2.8 : 2.2, false);
      if (res) {
        res.obj.position.set(sx, bedY - 0.15, sz);
        res.obj.rotation.set(isCoralBiome ? 0 : 0.15, rand() * Math.PI * 2, 0);
        this.worldGroup.add(res.obj);
        this.freezeStatic(res.obj);
      }
    }

    // 7. Biome-Specific Trees & Shrubs (cover spots to hide from patrolling Security Guards!)
    if (biome.treeDensity > 0 && map.biomeId !== 'OffshorePelagic') {
      const isTropical = map.biomeId === 'TropicalCoralReef' || map.biomeId === 'MangroveEstuary' || map.biomeId === 'SEAsiaMekong' || map.biomeId === 'AmazonCongo';
      const treeKeys = isTropical ? ['tropical_tree', 'bank_tree', 'pine_tree'] : ['bank_tree', 'pine_tree'];
      const treeCount = Math.round(18 * biome.treeDensity) + 8;

      for (let i = 0; i < treeCount; i++) {
        let tx: number, tz: number;
        if (i < 10) {
          const side = i % 2 === 0 ? -1 : 1;
          tx = side * (18 + rand() * 36);
          tz = -12 + rand() * 14;
        } else {
          tx = (rand() - 0.5) * 130;
          tz = -11 - rand() * 38;
        }
        const ty = this.sampleTerrainHeight(tx, tz);
        if (ty < 0.25) continue;
        const res = this.assets.cloneProp(treeKeys[i % treeKeys.length], 6.5 + rand() * 5.0, i < 12);
        if (res) {
          res.obj.position.set(tx, ty - 0.25, tz);
          res.obj.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(res.obj);
          this.freezeStatic(res.obj);
        }
      }

      const bushCount = Math.round(18 * Math.max(0.3, biome.treeDensity));
      for (let i = 0; i < bushCount; i++) {
        const bx = (rand() - 0.5) * 90;
        const bz = -13 + rand() * 13;
        if (Math.abs(bx) < 5.0 && bz > -10 && bz < 3) continue;
        const by = this.sampleTerrainHeight(bx, bz);
        if (by < 0.25) continue;
        const res = this.assets.cloneProp(i % 2 === 0 ? 'shrub' : 'fern', 1.1 + rand() * 0.9, false);
        if (res) {
          res.obj.position.set(bx, by - 0.08, bz);
          res.obj.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(res.obj);
          this.freezeStatic(res.obj);
        }
      }
    }

    // 8. Setup Spawn Point & Security Guard Patrol Routes per Biome
    this.setupSpawnAndPatrolRoutes(map);
  }

  private buildBiomeSignatureLandmarks(
    map: MapManifestRecord,
    rand: () => number,
    woodPbr: Awaited<ReturnType<RealisticAssetManager['getPbrTextures']>>
  ) {
    const plankMat = new THREE.MeshStandardMaterial({
      map: woodPbr?.map ?? null,
      normalMap: woodPbr?.normalMap ?? null,
      roughnessMap: woodPbr?.roughnessMap ?? null,
      color: 0xb88b5a,
      roughness: 0.88
    });

    const placeStatic = (key: string, h: number, x: number, y: number, z: number, ry = 0, shadow = false) => {
      const r = this.assets.cloneProp(key, h, shadow);
      if (!r) return;
      r.obj.position.set(x, y, z);
      r.obj.rotation.y = ry;
      this.worldGroup.add(r.obj);
      this.freezeStatic(r.obj);
    };

    if (map.biomeId === 'TropicalCoralReef') {
      // Dramatic Ha Long Bay / Limestone Karst sea pillars rising out of turquoise water!
      for (let i = 0; i < 7; i++) {
        const kx = (i - 3) * 26 + (rand() - 0.5) * 10;
        const kz = 46 + rand() * 48;
        const kh = 16 + rand() * 20;
        const karst = this.assets.cloneProp(i % 2 === 0 ? 'moss_rock' : 'boulder', kh, false);
        if (karst) {
          karst.obj.position.set(kx, -2.5, kz);
          karst.obj.rotation.y = rand() * Math.PI * 2;
          this.worldGroup.add(karst.obj);
          this.freezeStatic(karst.obj);
        }
      }
      // Sandy beach fishing boat anchored right in the turquoise cove
      const b = this.assets.cloneProp('fishing_boat_modern', 4.5, true);
      if (b) { b.obj.position.set(16, -0.25, 14); b.obj.rotation.y = -0.45; this.worldGroup.add(b.obj); this.dockedBoat = b.obj; this.dockedBoatBaseY = -0.25; }
      return;
    }

    if (map.biomeId === 'OffshorePelagic') {
      // Offshore Fishing Rig / Big Trawler Deck floating in 360° open blue ocean!
      const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0x3b4d5c, roughness: 0.75, metalness: 0.35 }));
      deck.position.set(0, 0.75, -2);
      deck.receiveShadow = true;
      this.worldGroup.add(deck);
      this.freezeStatic(deck);
      this.climbableRocks.push({ minX: -8, maxX: 8, minZ: -8, maxZ: 4, topY: 1.48 });

      placeStatic('crate', 0.85, -5.5, 1.45, -5, 0.2);
      placeStatic('fishing_supplies', 0.9, 5.2, 1.45, -4.5, -0.4);
      placeStatic('lantern', 0.6, 6.8, 1.45, 2.8, 0);
      const glow = new THREE.PointLight(0xffb454, 4.5, 16, 1.6);
      glow.position.set(6.8, 2.2, 2.8);
      this.worldGroup.add(glow);

      const trawler = this.assets.cloneProp('fishing_boat_modern', 6.0, true);
      if (trawler) { trawler.obj.position.set(22, -0.3, 18); trawler.obj.rotation.y = -0.6; this.worldGroup.add(trawler.obj); this.dockedBoat = trawler.obj; this.dockedBoatBaseY = -0.3; }
      return;
    }

    if (map.biomeId === 'ArcticIceTundra') {
      // Walkable Frozen Ice Sheet over the lake with 3 cut circular Ice-Fishing Holes!
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xdff0ff, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.88 });
      const iceSheet = new THREE.Mesh(new THREE.BoxGeometry(90, 0.35, 26), iceMat);
      iceSheet.position.set(0, 0.12, 6);
      iceSheet.receiveShadow = true;
      this.worldGroup.add(iceSheet);
      this.freezeStatic(iceSheet);
      this.climbableRocks.push({ minX: -45, maxX: 45, minZ: -7, maxZ: 18, topY: 0.31 });

      // Dark blue ice-fishing holes cut into the ice!
      const holeMat = new THREE.MeshBasicMaterial({ color: 0x0a2b4a });
      for (const hx of [-8, 0, 8]) {
        const hole = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), holeMat);
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(hx, 0.32, 14);
        this.worldGroup.add(hole);
        this.freezeStatic(hole);
      }
      placeStatic('crate', 0.7, 3.2, 0.3, 11.5, 0.3);
      placeStatic('lantern', 0.55, 3.2, 1.0, 11.5, 0);
      return;
    }

    if (map.biomeId === 'UrbanHarbor') {
      // Concrete Harbor Quay Wall + Yellow Safety Bollards + Warm Harbor Streetlamps + Cargo Crates!
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x626870, roughness: 0.9 });
      const quay = new THREE.Mesh(new THREE.BoxGeometry(130, 3.2, 16), wallMat);
      quay.position.set(0, 0, -6.8);
      quay.receiveShadow = true;
      this.worldGroup.add(quay);
      this.freezeStatic(quay);
      this.climbableRocks.push({ minX: -65, maxX: 65, minZ: -15, maxZ: 1.2, topY: 1.62 });

      const bollardMat = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.4, metalness: 0.5 });
      for (let bx = -42; bx <= 42; bx += 14) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10), bollardMat);
        b.position.set(bx, 1.85, 0.6);
        this.worldGroup.add(b);
        this.freezeStatic(b);

        // Warm harbor light post
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), wallMat);
        pole.position.set(bx, 4.1, -3.5);
        this.worldGroup.add(pole);
        this.freezeStatic(pole);
        const l = new THREE.PointLight(0xffbd66, 5.5, 22, 1.5);
        l.position.set(bx, 6.5, -3.0);
        this.worldGroup.add(l);
      }
      placeStatic('crate', 1.1, -9, 1.6, -2.5, 0.15);
      placeStatic('barrel', 1.0, -7.2, 1.6, -2.2, 0);
      placeStatic('fishing_supplies', 0.85, 8, 1.6, -1.0, 0.4);
      const boat = this.assets.cloneProp('fishing_boat_modern', 5.2, true);
      if (boat) { boat.obj.position.set(18, -0.25, 10); boat.obj.rotation.y = -0.2; this.worldGroup.add(boat.obj); this.dockedBoat = boat.obj; this.dockedBoatBaseY = -0.25; }
      return;
    }

    if (map.biomeId === 'AlpineMountainStream') {
      // Mid-stream granite boulders creating roaring canyon rapids!
      for (let i = 0; i < 6; i++) {
        const bx = (rand() - 0.5) * 18;
        const bz = 10 + i * 9;
        placeStatic('boulder', 1.8 + rand() * 1.4, bx, -0.8, bz, rand() * 6.28, true);
      }
      placeStatic('fishing_supplies', 0.8, 5.5, this.sampleTerrainHeight(5.5, -5), -5, 0.4);
      return;
    }

    // Default Mekong / Amazon / Estuary / Temperate / Carp / Fjord / Surf: Wooden Pier + Boats + Lily Pads!
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.92 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.26, 14.5), plankMat);
    deck.position.set(9.5, 0.52, 4.5);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.worldGroup.add(deck);
    this.freezeStatic(deck);

    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.0, 10);
    for (let pz = -1.8; pz <= 11.2; pz += 3.2) {
      for (const px of [7.9, 11.1]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, -0.95, pz);
        this.worldGroup.add(post);
        this.freezeStatic(post);
      }
    }
    this.climbableRocks.push({ minX: 7.7, maxX: 11.3, minZ: -2.8, maxZ: 11.8, topY: 0.66 });

    placeStatic('crate', 0.65, 8.3, 0.65, 2.8, 0.35);
    placeStatic('bucket', 0.45, 10.6, 0.65, 9.8, 0);
    placeStatic('fishing_supplies', 0.85, 8.6, 0.65, 7.6, 0.5);
    placeStatic('lantern', 0.55, 10.9, 0.65, 11.1, 0);
    const glow = new THREE.PointLight(0xffb454, 4.0, 12, 1.8);
    glow.position.set(10.9, 1.15, 11.1);
    this.worldGroup.add(glow);

    // Floating Lily-Pad clusters on SE Asia / Amazon / Carp / Temperate lakes!
    if (map.biomeId === 'SEAsiaMekong' || map.biomeId === 'AmazonCongo' || map.biomeId === 'EuropeanCarpRiver' || map.biomeId === 'NorthAmericaTemperate') {
      const padMat = new THREE.MeshStandardMaterial({ color: 0x2f7a2c, roughness: 0.68 });
      const padGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.03, 10);
      for (let i = 0; i < 28; i++) {
        const lx = -30 + rand() * 54;
        const lz = 6 + rand() * 14;
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(lx, 0.04, lz);
        this.worldGroup.add(pad);
        this.freezeStatic(pad);
      }
    }

    const boatRes = this.assets.cloneProp('fishing_boat_modern', 4.4, true) || this.assets.cloneProp('motorboat', 3.0, true);
    if (boatRes) {
      boatRes.obj.position.set(16.4, -0.25, 10.2);
      boatRes.obj.rotation.y = -0.35;
      this.worldGroup.add(boatRes.obj);
      this.dockedBoat = boatRes.obj;
      this.dockedBoatBaseY = -0.25;
    }
    placeStatic('motorboat', 3.0, -24, -0.25, 28, 0.85);
  }

  private setupSpawnAndPatrolRoutes(map: MapManifestRecord) {
    if (map.biomeId === 'OffshorePelagic') {
      this.spawnPoint.set(0, 1.5, -1.5);
      // Coast Guard patrol boat sweeps across the horizon!
      this.patrolWaypoints = [
        [new THREE.Vector3(-6, 1.5, -6), new THREE.Vector3(6, 1.5, -6)]
      ];
      return;
    }
    if (map.biomeId === 'UrbanHarbor') {
      this.spawnPoint.set(0, 1.65, -2.5);
      this.patrolWaypoints = [
        [new THREE.Vector3(-28, 1.65, -2.5), new THREE.Vector3(-4, 1.65, -2.5), new THREE.Vector3(-4, 1.65, -8), new THREE.Vector3(-28, 1.65, -8)],
        [new THREE.Vector3(26, 1.65, -2.5), new THREE.Vector3(8, 1.65, -2.5), new THREE.Vector3(8, 1.65, -7), new THREE.Vector3(26, 1.65, -7)]
      ];
      return;
    }
    if (map.biomeId === 'ArcticIceTundra') {
      this.spawnPoint.set(0, 0.35, 8);
      this.patrolWaypoints = [
        [new THREE.Vector3(-24, 0.35, 3), new THREE.Vector3(24, 0.35, 3)]
      ];
      return;
    }

    this.spawnPoint.set(0, this.sampleSurfaceWithRocks(0, -5.5), -5.5);
    const pt = (x: number, z: number) => new THREE.Vector3(x, this.sampleSurfaceWithRocks(x, z), z);
    // 2 Security Guards patrolling left bank & right bank/pier!
    this.patrolWaypoints = [
      [pt(-26, -7), pt(-8, -6), pt(-8, -14), pt(-26, -13)],
      [pt(24, -7), pt(10, -5), pt(9.5, 5), pt(10, -5), pt(24, -12)]
    ];
  }

  private pickHdriKey(biomeId: string): string {
    if (biomeId === 'TropicalCoralReef' || biomeId === 'OffshorePelagic' || biomeId === 'SurfAndRock') return 'tropical_ocean';
    if (biomeId === 'NordicFjord' || biomeId === 'ArcticIceTundra') return 'arctic_fjord';
    if (biomeId === 'AmazonCongo' || biomeId === 'MangroveEstuary') return 'golden_dawn';
    return 'river_day';
  }
}
