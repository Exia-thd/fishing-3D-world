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
  const rel = shape.relief ?? 1;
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
      const bank = (d - w) * 0.16 + Math.pow(Math.max(0, d - w - 7), 1.28) * 0.42 * rel + n * Math.min(4, d * 0.09);
      const river = d < w ? bed : bank;
      const entry = behind * 0.13 + n * 0.5 + fine + Math.max(0, d - 20) * 0.35 * rel;
      const h = z < -1.5 ? Math.max(river, 0) * sm(0, 14, behind) * 0.4 + entry + 0.15 : river + sm(6, -1.5, z) * Math.max(0, 0.25 - river) * sm(-1.4, 5.5, 4 - z);
      return Math.min(95, h + Math.max(0, z - 150) * 0.35 * Math.min(1, rel));
    }
    case 'SurfAndRock': {
      if (shape.coast === 'beach') { // bãi cát dài thẳng, có rãnh sâu ngoài doi cát
        const p = 2 - z + n * 1.6;
        return p > 0 ? Math.min(7, p * 0.085 + Math.pow(Math.max(0, p - 14), 1.3) * 0.06 + n * Math.min(1, p * 0.05)) : Math.max(-maxDepth, p * 0.17 - 0.1 + 0.9 * sm(16, 26, -p) * sm(40, 30, -p)) + fine * 0.4;
      }
      const p = Math.exp(-Math.pow(x / 20, 2)) * 15 - z + n * 3.4;
      if (p > 0) return Math.min(15, p * 0.23 + Math.pow(p, 1.4) * 0.012) + fine * Math.min(1, p) * 1.6;
      return Math.max(-maxDepth, p * 0.3 - 0.15) + fine;
    }
    case 'ArcticIceTundra':
      if (z < -4) return Math.min(38, (-4 - z) * 0.17 + 0.25 + Math.max(0, -z - 32) * 0.4) + n * 1.2 * sm(-4, -16, z) + fine * 0.3;
      return Math.max(-maxDepth, -2.6 - (z + 4) * 0.2) + n + Math.max(0, z - 170) * 0.35;
    case 'NordicFjord': {
      const shore = n * 3, d = z - shore;
      const wall = Math.pow(Math.max(0, Math.abs(x) - 34), 1.18) * 0.72 * rel * (0.75 + 0.6 * noise2(z * 0.02 + s, x * 0.004));
      const crag = (fbm(x * 0.06, z * 0.06 + s, 5) - 0.45) * Math.min(18, wall * 0.5);
      if (d < 0) return Math.min(110, -d * 0.2 + Math.max(0, -d - 26) * 0.55 + wall * 0.9 + crag) + fine + 0.1;
      return Math.min(130, Math.max(-maxDepth, -0.3 - d * 0.42) + wall * 1.1 + crag + 0) + Math.min(1, Math.max(0, z - 215) / 90) * (22 + 95 * noise2(x * 0.011 + s, z * 0.009)) * rel;
    }
    case 'TropicalCoralReef': {
      const bay = Math.pow(x / 46, 2) * 13 - 2 + n * 2.2, d = z - bay;
      if (d < 0) return Math.min(shape.reef === 'sand' ? 2.6 : 26, -d * 0.12 + Math.pow(Math.max(0, -d - 13), 1.25) * 0.24) + n * Math.min(1.4, -d * 0.05) + fine * 0.3 * Math.min(1, -d * 0.2);
      const reef = sm(12, 24, d) * sm(48, 34, d) * 2.2 * noise2(x * 0.12, z * 0.12);
      return -Math.min(maxDepth, d * 0.115 + Math.pow(Math.max(0, d - 26), 1.3) * 0.07) + reef + fine * 0.6 * sm(1, 6, d);
    }
  }
  // Hồ, sông, đầm: bờ lượn, bãi thoải, thềm rồi tụt sâu, bờ bên kia có đồi
  const flat = biome === 'MangroveEstuary' || biome === 'SEAsiaMekong';
  const shore = Math.sin(x * 0.05 + s) * 4.6 + Math.cos(x * 0.105 - s) * 2.2 + n * 2.2, d = z - shore;
  let h: number;
  if (d < 0) h = Math.min(30, -d * (flat ? 0.085 : 0.12) + Math.pow(Math.max(0, -d - 18), 1.3) * (flat ? 0.05 : 0.13)) + n * Math.min(1.5, -d * 0.07) + fine * Math.min(1, -d * 0.25);
  else {
    const shelf = d * 0.13 * (1 - sm(8, 16, d)) + 1.5 * sm(5, 15, d);
    h = -(shelf + sm(12, 46, d) * (maxDepth - 1.5) * (0.75 + 0.35 * noise2(x * 0.03 + s, z * 0.03))) + fine * 0.7 * sm(0.5, 5, d);
  }
  const W = shape.width ?? 182, wob = Math.min(1, W / 182), far = z - (W + wob * (22 * Math.sin(x * 0.013 + s) + 14 * n)), side = Math.abs(x) - (Math.max(185, W * 0.85) + 20 * Math.sin(z * 0.02 + s));
  const rise = Math.max(far, side);
  const hill = rise > 0 ? Math.min(60 * Math.max(1, rel), rise * 0.2 * Math.min(1, rel) + rel * Math.pow(rise, 1.15) * (flat ? 0.05 : 0.16) * (0.5 + noise2(x * 0.012, z * 0.012 + s))) : rise * 0.16;
  return rise > -70 ? Math.max(h, hill) : h;
}

/** Lưới độ cao nướng sẵn 1 m: tra cứu O(1) cho cá, vật lý, bảo vệ và camera. */
export class HeightField {
  public readonly x0 = -132; public readonly z0 = -72; public readonly w = 265; public readonly h = 257;
  public data = new Float32Array(this.w * this.h);
  constructor(private fn: (x: number, z: number) => number) { this.bake(); }
  public bake() { for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.data[j * this.w + i] = this.fn(this.x0 + i, this.z0 + j); }
  public sample(x: number, z: number): number {
    const fx = x - this.x0, fz = z - this.z0;
    if (!(fx >= 0 && fz >= 0 && fx < this.w - 1 && fz < this.h - 1)) return this.fn(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.w + i, d = this.data;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.w] * (1 - u) + d[k + this.w + 1] * u) * v;
  }
}

export interface GroundSet { top: string; shore: string; bed: string; rock: string; scale: [number, number, number, number]; rockTint: number; topTint: number; shoreTint?: number }

/** Lưới địa hình: dày quanh người chơi, thưa dần tới dãy đồi phía xa, trộn 4 lớp vật liệu. */
export function buildTerrain(field: HeightField, set: GroundSet, tex: (n: string) => { map: THREE.Texture; normal: THREE.Texture }, opts: { rockAt: number; shoreTop: number; detail?: number }): THREE.Mesh {
  const N = opts.detail ?? 230, g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
  const warp = (v: number) => Math.sign(v) * (Math.abs(v) * 78 + Math.pow(Math.abs(v), 3) * 330);
  for (let i = 0; i < p.count; i++) {
    const x = warp(p.getX(i)), z = warp(p.getZ(i)) + 18;
    p.setXYZ(i, x, field.sample(x, z), z);
  }
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  const w = new Float32Array(p.count * 4), nm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const j = (noise2(x * 0.22, z * 0.22) - 0.5) * 0.9;
    const rock = sm(opts.rockAt - 0.1, opts.rockAt + 0.12, 1 - nm.getY(i) + j * 0.1);
    const top = sm(opts.shoreTop * 0.45, opts.shoreTop * 1.35, y + j * opts.shoreTop * 0.7);
    const bed = sm(-0.25, -1.6, y + j * 0.4);
    const rest = 1 - rock;
    w.set([rest * top, rest * (1 - top) * (1 - bed), rest * (1 - top) * bed, rock], i * 4);
  }
  g.setAttribute('aW', new THREE.BufferAttribute(w, 4));
  const T = [set.top, set.shore, set.bed, set.rock].map(tex);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    T.forEach((t, i) => { sh.uniforms['uC' + i] = { value: t.map }; sh.uniforms['uN' + i] = { value: t.normal }; });
    sh.uniforms.uSc = { value: new THREE.Vector4(...set.scale.map(v => 1 / v)) };
    sh.uniforms.uRockTint = { value: new THREE.Color(set.rockTint) };
    sh.uniforms.uTopTint = { value: new THREE.Color(set.topTint) };
    sh.uniforms.uShoreTint = { value: set.shoreTint === undefined ? new THREE.Color(1, 1, 1) : new THREE.Color(set.shoreTint).multiplyScalar(2.6) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vWt; varying vec3 vP; varying vec3 vGN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWt = aW; vP = position; vGN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vWt; varying vec3 vP; varying vec3 vGN; uniform vec4 uSc; uniform vec3 uRockTint, uTopTint, uShoreTint;
      uniform sampler2D uC0,uC1,uC2,uC3,uN0,uN1,uN2,uN3; vec3 gNrm;
      float tH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float tN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(tH(i),tH(i+vec2(1,0)),f.x),mix(tH(i+vec2(0,1)),tH(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `
        vec4 wt = vWt; vec3 col = vec3(0.0), nn = vec3(0.0); float macro = tN(vP.xz*0.045)*0.6 + tN(vP.xz*0.17)*0.4;
        // hai tỉ lệ chồng nhau để không lộ ô gạch lặp
        #define LAYER(W,C,N,S) if (W > 0.004) { vec2 u = vP.xz*S; vec3 c1 = texture2D(C,u).rgb, c2 = texture2D(C,(u.yx*0.37+0.31)).rgb; col += W*mix(c1,c2,0.38); nn += W*(texture2D(N,u).xyz*2.0-1.0); }
        LAYER(wt.x,uC0,uN0,uSc.x) 
        col *= mix(vec3(1.0), uTopTint, step(0.004, wt.x));
        vec3 bf = col; LAYER(wt.y,uC1,uN1,uSc.y) col = bf + (col - bf) * uShoreTint; LAYER(wt.z,uC2,uN2,uSc.z)
        if (wt.w > 0.004) {
          vec3 an = pow(abs(normalize(vGN)), vec3(4.0)); an /= an.x+an.y+an.z;
          vec3 rc = texture2D(uC3,vP.zy*uSc.w).rgb*an.x + texture2D(uC3,vP.xz*uSc.w).rgb*an.y + texture2D(uC3,vP.xy*uSc.w).rgb*an.z;
          vec2 far2 = (an.x > an.z ? vP.zy : vP.xy)*uSc.w*0.19; // tỉ lệ thứ hai xoá vân lặp trên vách lớn
          rc = mix(rc, texture2D(uC3, far2).rgb, 0.55);
          vec3 rn = texture2D(uN3,vP.zy*uSc.w).xyz*an.x + texture2D(uN3,vP.xz*uSc.w).xyz*an.y + texture2D(uN3,vP.xy*uSc.w).xyz*an.z;
          col += wt.w*rc*uRockTint; nn += wt.w*(rn*2.0-1.0);
        }
        float wet = smoothstep(0.28, 0.02, vP.y);
        diffuseColor.rgb = col * mix(0.78, 1.14, macro) * mix(1.0, 0.62, wet);
        gNrm = nn;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.74, smoothstep(0.28, 0.02, vP.y));')
      .replace('#include <normal_fragment_maps>', `
        vec3 wn = normalize(vGN); vec3 tx = normalize(vec3(1,0,0) - wn*wn.x), tz = cross(tx, wn);
        normal = normalize((viewMatrix * vec4(normalize(wn*max(gNrm.z,0.25) + (tx*gNrm.x + tz*gNrm.y)*0.85), 0.0)).xyz);`);
  };
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}
