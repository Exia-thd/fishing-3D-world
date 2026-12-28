import * as THREE from 'three';
import type { TerrainShape } from './mapTraits';

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x: number, z: number, oct = 4): number {
  let a = 0.5, r = 0;
  for (let i = 0; i < oct; i++) { r += a * noise2(x, z); const t = x * 1.6 + z * 1.2; z = z * 1.6 - x * 1.2; x = t; a *= 0.5; }
  return r;
}
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Vùng đi lại được của một bản đồ, tính bằng mét. */
export interface Extent { minX: number; maxX: number; minZ: number; maxZ: number }
export function extentOf(biome: string, shape: TerrainShape): Extent {
  const e = (hx: number, minZ: number, maxZ: number): Extent => ({ minX: -hx, maxX: hx, minZ, maxZ });
  switch (biome) {
    case 'OffshorePelagic': return e(60, -40, 60);
    case 'UrbanHarbor': return e(190, -70, 130);
    case 'AlpineMountainStream': return e(76, -150, 170);
    case 'NordicFjord': return e(120, -160, 130);
    case 'ArcticIceTundra': return e(190, -160, 110);
    case 'SurfAndRock': return e(250, -165, 130);
    case 'TropicalCoralReef': return e(250, -150, 210);
    default: return e(shape.half ?? 300, -(shape.land ?? LAND), Math.min(300, (shape.width ?? 182) + 60));
  }
}
/** Bề sâu mặc định của dải đất sau bờ: đủ chỗ cho một cuộc rượt có đường vòng. */
const LAND = 170;
/** Sau lưng chỗ câu là một dải đất thoải để đi lại, rồi mới tới đồi dốc. */
const strip = (d: number, to: number) => (d < 18 ? d : d < to ? 18 + (d - 18) * 0.22 : 18 + (to - 18) * 0.22 + (d - to));

/** Mép nước (z) theo x: dương là nước lấn vào bờ. Mỗi kiểu địa hình một dáng bờ riêng. */
export function analyticHeight(biome: string, x: number, z: number, seed: number, maxDepth: number, shape: TerrainShape = NO_SHAPE): number {
  let h = baseHeight(biome, x, z, seed, maxDepth, shape);
  if (shape.terrace && h > 1) { const q = h / shape.terrace, f = Math.floor(q); h = (f + sm(0.74, 1, q - f)) * shape.terrace; }
  if (shape.isles) for (const [ix, iz, r, top] of shape.isles) {
    const d = Math.hypot(x - ix, z - iz) / (r * (0.8 + 0.4 * noise2(x * 0.09 + ix, z * 0.09 + iz)));
    if (d < 2.6) h = Math.max(h, d < 1 ? top * Math.pow(1 - d, 0.72) * (0.8 + 0.4 * noise2(x * 0.13, z * 0.13)) : -(d - 1) * r * 0.36);
  }
  return h;
}
const NO_SHAPE: TerrainShape = {};
function baseHeight(biome: string, x: number, z: number, seed: number, maxDepth: number, shape: TerrainShape): number {
  const rel = shape.relief ?? 1, reach = biome === 'AlpineMountainStream' ? 95 : (shape.land ?? LAND) - 5, inland = (d: number) => strip(d, reach);
  const s = seed * 0.017;
  const n = (fbm(x * 0.045 + s, z * 0.045 - s, 4) - 0.47) * 2;
  const fine = (fbm(x * 0.31 + s, z * 0.31, 3) - 0.44) * 0.5;

  switch (biome) {
    case 'OffshorePelagic': return -26 + n * 4;
    case 'UrbanHarbor': {
      if (z <= 1.2) return 1.5;
      const basin = -Math.min(maxDepth, 4.2 + (z - 1.2) * 0.2) + n * 0.8;
      const far = z - (shape.width ?? 150);
      return far > 0 ? 2.2 : basin;
    }
    case 'AlpineMountainStream': {
      const c = Math.sin(z * 0.055 + s) * 9 + Math.sin(z * 0.021) * 6 - Math.sin(s) * 9, w = 13 + 3 * Math.sin(z * 0.08 + s * 2);
      const d = Math.abs(x - c);
      const behind = Math.max(0, -z - 1.5);
      const bed = -(0.5 + (1 - Math.min(1, d / w)) * (2.6 + 2.4 * noise2(x * 0.09, z * 0.07 + s))) + fine;
      const bank = (d - w) * 0.16 + Math.pow(Math.max(0, inland(Math.max(0, d - w + 9)) - 16), 1.28) * 0.42 * rel + n * Math.min(4, d * 0.09);
      const river = d < w ? bed : bank;
      const entry = behind * 0.13 + n * 0.5 + fine + Math.max(0, d - 20) * 0.35 * rel;
      const h = z < -1.5 ? Math.max(river, 0) * sm(0, 14, behind) * 0.4 + entry + 0.15 : river + sm(6, -1.5, z) * Math.max(0, 0.25 - river) * sm(-1.4, 5.5, 4 - z);
      return Math.min(95, h + Math.max(0, z - 150) * 0.35 * Math.min(1, rel));
    }
    case 'SurfAndRock': {
      if (shape.coast === 'beach') { // bãi cát dài thẳng, có rãnh sâu ngoài doi cát
        const p = 2 - z + n * 1.6;
        return p > 0 ? Math.min(7, p * 0.085 + Math.pow(Math.max(0, inland(p) - 14), 1.3) * 0.06 + n * Math.min(1, p * 0.05)) : Math.max(-maxDepth, p * 0.17 - 0.1 + 0.9 * sm(16, 26, -p) * sm(40, 30, -p)) + fine * 0.4;
      }
      const p = Math.exp(-Math.pow(x / 20, 2)) * 15 - z + n * 3.4;
      if (p > 0) return Math.min(15, inland(p) * 0.23 + Math.pow(inland(p), 1.4) * 0.012) + fine * Math.min(1, p) * 1.6;
      return Math.max(-maxDepth, p * 0.3 - 0.15) + fine;
    }
    case 'ArcticIceTundra':
      if (z < -4) return Math.min(38, inland(-4 - z) * 0.17 + 0.25 + Math.max(0, inland(-z) - 32) * 0.4) + n * 1.2 * sm(-4, -16, z) + fine * 0.3;
      return Math.max(-maxDepth, -2.6 - (z + 4) * 0.2) + n + Math.max(0, z - 170) * 0.35;
    case 'NordicFjord': {
      const shore = n * 3, d = z - shore;
      const wall = Math.pow(Math.max(0, Math.abs(x) - 34 - 66 * sm(75, 15, z)), 1.18) * 0.72 * rel * (0.75 + 0.6 * noise2(z * 0.02 + s, x * 0.004));
      const crag = (fbm(x * 0.06, z * 0.06 + s, 5) - 0.45) * Math.min(18, wall * 0.5);
      if (d < 0) return Math.min(110, inland(-d) * 0.2 + Math.max(0, inland(-d) - 26) * 0.55 + wall * 0.9 + crag) + fine + 0.1;
      return Math.min(130, Math.max(-maxDepth, -0.3 - d * 0.42) + wall * 1.1 + crag + 0) + Math.min(1, Math.max(0, z - 215) / 90) * (22 + 95 * noise2(x * 0.011 + s, z * 0.009)) * rel;
    }
    case 'TropicalCoralReef': {
      const ax = Math.abs(x), bay = Math.pow(Math.min(ax, 70) / 46, 2) * 13 + Math.max(0, ax - 70) * 0.22 - 2 + n * 2.2, d = z - bay;
      if (d < 0) return Math.min(shape.reef === 'sand' ? 2.6 : 26, -d * 0.05 + inland(-d) * 0.07 + Math.pow(Math.max(0, inland(-d) - 13), 1.25) * 0.24) + n * Math.min(1.4, -d * 0.05) + fine * 0.3 * Math.min(1, -d * 0.2);
      const reef = sm(12, 24, d) * sm(48, 34, d) * 2.2 * noise2(x * 0.12, z * 0.12);
      return -Math.min(maxDepth, d * 0.115 + Math.pow(Math.max(0, d - 26), 1.3) * 0.07) + reef + fine * 0.6 * sm(1, 6, d);
    }
  }
  // Hồ, sông, đầm: bờ lượn, bãi thoải, thềm rồi tụt sâu, bờ bên kia có đồi
  const flat = biome === 'MangroveEstuary' || biome === 'SEAsiaMekong';
  const shore = Math.sin(x * 0.05 + s) * 4.6 + Math.cos(x * 0.105 - s) * 2.2 + n * 2.2, d = z - shore;
  let h = 0;
  if (d < 0) h = Math.min(30, inland(-d) * (flat ? 0.085 : 0.12) + Math.pow(Math.max(0, inland(-d) - 18), 1.3) * (flat ? 0.05 : 0.13)) + n * Math.min(1.5, -d * 0.07) + fine * Math.min(1, -d * 0.25);
  if (d < 0 && shape.plain) h += (shape.plain - h) * sm(13, 26, -d) * (1 - sm(reach - 4, reach + 24, -d)); // san nền cho xóm làng
  if (d >= 0) {
    const shelf = d * 0.13 * (1 - sm(8, 16, d)) + 1.5 * sm(5, 15, d);
    h = -(shelf + sm(12, 46, d) * (maxDepth - 1.5) * (0.75 + 0.35 * noise2(x * 0.03 + s, z * 0.03))) + fine * 0.7 * sm(0.5, 5, d);
  }
  const W = shape.width ?? 182, wob = Math.min(1, W / 182), far = z - (W + wob * (22 * Math.sin(x * 0.013 + s) + 14 * n)), side = Math.abs(x) - (Math.max(325, (shape.half ?? 300) + 25, W * 0.85) + 20 * Math.sin(z * 0.02 + s));
  const rise = Math.max(far, side);
  const hill = rise > 0 ? Math.min(60 * Math.max(1, rel), rise * 0.2 * Math.min(1, rel) + rel * Math.pow(rise, 1.15) * (flat ? 0.05 : 0.16) * (0.5 + noise2(x * 0.012, z * 0.012 + s))) : rise * 0.16;
  return rise > -70 ? Math.max(h, hill) : h;
}

/** Lưới độ cao nướng sẵn 1 m: tra cứu O(1) cho cá, vật lý, bảo vệ và camera. */
export class HeightField {
  public readonly x0: number; public readonly z0: number; public readonly w: number; public readonly h: number;
  public data: Float32Array<ArrayBuffer>;
  constructor(private fn: (x: number, z: number) => number, e: Extent) {
    this.x0 = e.minX - 24; this.z0 = e.minZ - 24; this.w = e.maxX - e.minX + 49; this.h = e.maxZ - e.minZ + 49;
    this.data = new Float32Array(this.w * this.h);
    this.bake();
  }
  public bake() { for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.data[j * this.w + i] = this.fn(this.x0 + i, this.z0 + j); }
  public sample(x: number, z: number): number {
    const fx = x - this.x0, fz = z - this.z0;
    if (!(fx >= 0 && fz >= 0 && fx < this.w - 1 && fz < this.h - 1)) return this.fn(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.w + i, d = this.data;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.w] * (1 - u) + d[k + this.w + 1] * u) * v;
  }
}

export interface GroundSet { top: string; shore: string; bed: string; rock: string; scale: [number, number, number, number]; rockTint: number; topTint: number; shoreTint?: number }

interface TerrainOpts { rockAt: number; shoreTop: number }
/** Một mảnh lưới theo hai dãy toạ độ; pháp tuyến lấy thẳng từ trường độ cao nên các mảnh khớp sáng với nhau. */
function patch(field: HeightField, xs: number[], zs: number[], opts: TerrainOpts, o: { skirt?: number; hole?: Extent; eps: number }): THREE.BufferGeometry {
  const nx = xs.length, nz = zs.length, pos: number[] = [], nor: number[] = [], w: number[] = [], idx: number[] = [], e = o.eps;
  const put = (x: number, z: number, drop: number) => {
    const y = field.sample(x, z), gx = (field.sample(x + e, z) - field.sample(x - e, z)) / (2 * e), gz = (field.sample(x, z + e) - field.sample(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz);
    const j = (noise2(x * 0.22, z * 0.22) - 0.5) * 0.9, rock = sm(opts.rockAt - 0.1, opts.rockAt + 0.12, 1 - 1 / l + j * 0.1);
    const top = sm(opts.shoreTop * 0.45, opts.shoreTop * 1.35, y + j * opts.shoreTop * 0.7), bed = sm(-0.25, -1.6, y + j * 0.4), rest = 1 - rock;
    pos.push(x, y - drop, z); nor.push(-gx / l, 1 / l, -gz / l); w.push(rest * top, rest * (1 - top) * (1 - bed), rest * (1 - top) * bed, rock);
  };
  const inside = (x: number, z: number) => !!o.hole && x > o.hole.minX && x < o.hole.maxX && z > o.hole.minZ && z < o.hole.maxZ;
  for (const z of zs) for (const x of xs) put(x, z, inside(x, z) ? 1.5 : 0);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (inside(xs[i], zs[j]) && inside(xs[i + 1], zs[j]) && inside(xs[i], zs[j + 1]) && inside(xs[i + 1], zs[j + 1])) continue;
    const k = j * nx + i;
    idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  if (o.skirt) { // viền rủ xuống che khe hở giữa hai mức chi tiết
    const ring: number[] = [];
    for (let i = 0; i < nx; i++) ring.push(i);
    for (let j = 1; j < nz; j++) ring.push(j * nx + nx - 1);
    for (let i = nx - 2; i >= 0; i--) ring.push((nz - 1) * nx + i);
    for (let j = nz - 2; j >= 0; j--) ring.push(j * nx);
    const b0 = pos.length / 3;
    for (const r of ring) put(pos[r * 3], pos[r * 3 + 2], o.skirt);
    for (let i = 0; i < ring.length - 1; i++) idx.push(ring[i], ring[i + 1], b0 + i, ring[i + 1], b0 + i + 1, b0 + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Dãy toạ độ: đều trong vùng chơi, giãn dần ra xa. */
function spread(a: number, b: number, step: number, reach: number): number[] {
  const mid = range(a, b, Math.max(1, Math.round((b - a) / step))), out = [0];
  for (let d = 7, at = 0; at < reach; d *= 1.2) out.push((at += d));
  return [...out.slice(1).reverse().map(v => a - v), ...mid, ...out.slice(1).map(v => b + v)];
}

export interface TerrainSet { group: THREE.Group; rough: THREE.Mesh; update(x: number, z: number): void; dispose(): void }
export type GroundTex = { map: THREE.Texture; normal: THREE.Texture; arm?: THREE.Texture };
/** Vùng chơi chia ô 64 m ba mức chi tiết; bên ngoài là một lưới thưa tới dãy đồi xa; bóng nước dùng một bản thô riêng. */
export function buildTerrain(field: HeightField, e: Extent, set: GroundSet, tex: (n: string) => GroundTex, opts: TerrainOpts): TerrainSet {
  const mat = groundMaterial(set, tex), group = new THREE.Group(), cells: { x: number; z: number; r: number; lod: THREE.Mesh[] }[] = [];
  const mesh = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; return m; };
  const nx = Math.max(1, Math.round((e.maxX - e.minX) / 64)), nz = Math.max(1, Math.round((e.maxZ - e.minZ) / 64)), sx = (e.maxX - e.minX) / nx, sz = (e.maxZ - e.minZ) / nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x0 = e.minX + i * sx, z0 = e.minZ + j * sz;
    const lod = [64, 22, 8].map((n, k) => { const m = mesh(patch(field, range(x0, x0 + sx, n), range(z0, z0 + sz, n), opts, { skirt: 0.5 + k * 0.9, eps: [0.8, 1.6, 4][k] })); m.visible = k === 2; group.add(m); return m; });
    cells.push({ x: x0 + sx / 2, z: z0 + sz / 2, r: Math.hypot(sx, sz) / 2, lod });
  }
  const far = mesh(patch(field, spread(e.minX, e.maxX, 60, 380), spread(e.minZ, e.maxZ, 60, 380), opts, { hole: e, eps: 5 }));
  group.add(far);
  const rough = mesh(patch(field, spread(e.minX, e.maxX, 9, 380), spread(e.minZ, e.maxZ, 9, 380), opts, { eps: 5 }));
  rough.receiveShadow = false;
  return {
    group, rough,
    update(x, z) { for (const c of cells) { const d = Math.hypot(c.x - x, c.z - z) - c.r, k = d < 26 ? 0 : d < 110 ? 1 : 2; for (let i = 0; i < 3; i++) c.lod[i].visible = i === k; } },
    dispose() { for (const c of cells) for (const m of c.lod) m.geometry.dispose(); far.geometry.dispose(); rough.geometry.dispose(); mat.dispose(); }
  };
}

function groundMaterial(set: GroundSet, tex: (n: string) => GroundTex): THREE.MeshStandardMaterial {
  const T = [set.top, set.shore, set.bed, set.rock].map(tex);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    T.forEach((t, i) => {
      sh.uniforms['uC' + i] = { value: t.map };
      sh.uniforms['uN' + i] = { value: t.normal };
      sh.uniforms['uA' + i] = { value: t.arm ?? t.map };
    });
    sh.uniforms.uSc = { value: new THREE.Vector4(...set.scale.map(v => 1 / v)) };
    sh.uniforms.uRockTint = { value: new THREE.Color(set.rockTint) };
    sh.uniforms.uTopTint = { value: new THREE.Color(set.topTint) };
    sh.uniforms.uShoreTint = { value: set.shoreTint === undefined ? new THREE.Color(1, 1, 1) : new THREE.Color(set.shoreTint).multiplyScalar(2.6) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vWt; varying vec3 vP; varying vec3 vGN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWt = aW; vP = position; vGN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vWt; varying vec3 vP; varying vec3 vGN; uniform vec4 uSc; uniform vec3 uRockTint, uTopTint, uShoreTint;
      uniform sampler2D uC0,uC1,uC2,uC3,uN0,uN1,uN2,uN3,uA0,uA1,uA2,uA3;
      vec3 gNrm; float gRough; float gAo;
      float tH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float tN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(tH(i),tH(i+vec2(1,0)),f.x),mix(tH(i+vec2(0,1)),tH(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `
        vec4 wt = vWt;
        float camDist = length(vP - cameraPosition);
        float nearK = smoothstep(34.0, 6.0, camDist);
        float macro = tN(vP.xz*0.045)*0.58 + tN(vP.xz*0.17)*0.42;
        // Trộn sắc nét theo độ cao/AO giữa cỏ, sỏi, bùn và vách đá thay vì mờ nhoè
        vec3 col = vec3(0.0), nn = vec3(0.0);
        float aoSum = 0.0, rghSum = 0.0, wTot = 0.0;
        #define LAYER(W,C,N,A,S,TINT) if (W > 0.004) { \
          vec2 u = vP.xz*S; \
          vec3 c1 = texture2D(C,u).rgb, c2 = texture2D(C,(u.yx*0.37+0.31)).rgb; \
          vec3 arm = texture2D(A,u).rgb; \
          float hBias = (arm.r * 0.55 + dot(c1, vec3(0.3,0.5,0.2)) * 0.45); \
          float bw = W * (0.55 + 0.9 * hBias); \
          vec3 n1 = texture2D(N,u).xyz*2.0-1.0; \
          if (nearK > 0.02) { vec3 nd = texture2D(N, u * 3.2 + 0.17).xyz*2.0-1.0; n1 = normalize(vec3(n1.xy + nd.xy * 0.32 * nearK, n1.z)); } \
          col += bw * mix(c1,c2,0.34) * TINT; \
          nn += bw * n1; \
          aoSum += bw * clamp(arm.r, 0.35, 1.0); \
          rghSum += bw * clamp(arm.g, 0.35, 0.98); \
          wTot += bw; \
        }
        LAYER(wt.x,uC0,uN0,uA0,uSc.x,uTopTint)
        LAYER(wt.y,uC1,uN1,uA1,uSc.y,uShoreTint)
        LAYER(wt.z,uC2,uN2,uA2,uSc.z,vec3(1.0))
        if (wt.w > 0.004) {
          vec3 an = pow(abs(normalize(vGN)), vec3(4.0)); an /= an.x+an.y+an.z;
          vec3 rc = texture2D(uC3,vP.zy*uSc.w).rgb*an.x + texture2D(uC3,vP.xz*uSc.w).rgb*an.y + texture2D(uC3,vP.xy*uSc.w).rgb*an.z;
          vec2 far2 = (an.x > an.z ? vP.zy : vP.xy)*uSc.w*0.19;
          rc = mix(rc, texture2D(uC3, far2).rgb, 0.48);
          vec3 rn = texture2D(uN3,vP.zy*uSc.w).xyz*an.x + texture2D(uN3,vP.xz*uSc.w).xyz*an.y + texture2D(uN3,vP.xy*uSc.w).xyz*an.z;
          vec3 ra = texture2D(uA3,vP.zy*uSc.w).rgb*an.x + texture2D(uA3,vP.xz*uSc.w).rgb*an.y + texture2D(uA3,vP.xy*uSc.w).rgb*an.z;
          float bw = wt.w * (0.7 + 0.65 * ra.r);
          col += bw * rc * uRockTint;
          nn += bw * (rn*2.0-1.0);
          aoSum += bw * clamp(ra.r, 0.32, 1.0);
          rghSum += bw * clamp(ra.g, 0.45, 0.96);
          wTot += bw;
        }
        float invW = 1.0 / max(wTot, 1e-4);
        col *= invW; nn *= invW; gAo = aoSum * invW; gRough = rghSum * invW;
        // Mép nước ướt: tối màu hơn, bóng phản chiếu bầu trời thực tế
        float wet = smoothstep(0.42, 0.02, vP.y);
        // Mưa: đất sậm lại, chỗ trũng và phẳng đọng thành vũng soi được trời
        float pool = WX.y * smoothstep(0.52, 0.66, tN(vP.xz * 0.32) * 0.7 + tN(vP.xz * 1.1) * 0.3) * smoothstep(0.93, 0.985, normalize(vGN).y);
        float puddle = max(wet * smoothstep(0.45, 0.78, tN(vP.xz * 0.65)), pool);
        float microAo = mix(0.66, 1.04, gAo);
        diffuseColor.rgb = col * microAo * mix(0.80, 1.14, macro) * mix(1.0, 0.56, wet);
        gNrm = mix(nn, vec3(0.0, 0.0, 1.0), puddle * 0.65);
        gRough = mix(gRough, mix(0.26, 0.11, puddle), max(wet, pool)); diffuseColor.rgb *= 1.0 - 0.42 * pool * (1.0 - wet);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.10, 0.98);')
      .replace('#include <normal_fragment_maps>', `
        vec3 wn = normalize(vGN); vec3 tx = normalize(vec3(1,0,0) - wn*wn.x), tz = cross(tx, wn);
        normal = normalize((viewMatrix * vec4(normalize(wn*max(gNrm.z,0.22) + (tx*gNrm.x + tz*gNrm.y)*1.12), 0.0)).xyz);`);
  };
  return mat;
}
