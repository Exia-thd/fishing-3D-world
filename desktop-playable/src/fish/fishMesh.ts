import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SpeciesRecord } from '../data/dataLoader';
import { BODIES, BODY_KEYS, BodyDef, BodyKey, bodyOf, FinDef, hash01, lookOf } from './fishBodies';

export type RareMorph = 'Normal' | 'Albino' | 'Melanistic' | 'Xanthic' | 'LegendaryScarred';

const RINGS = 26, SIDES = 14;
const TAIL_START = 0.86; // thân chiếm 86% chiều dài, còn lại là vây đuôi

/** Nội suy trơn các trạm cắt thân. */
function sample(def: BodyDef, t: number): [number, number, number] {
  const st = def.st;
  let i = 0;
  while (i < st.length - 2 && t > st[i + 1][0]) i++;
  const p0 = st[Math.max(0, i - 1)], p1 = st[i], p2 = st[i + 1], p3 = st[Math.min(st.length - 1, i + 2)];
  const u = Math.max(0, Math.min(1, (t - p1[0]) / Math.max(1e-5, p2[0] - p1[0])));
  const c = (k: 1 | 2 | 3) => {
    const m1 = ((p2[k] - p0[k]) / Math.max(1e-5, p2[0] - p0[0])) * (p2[0] - p1[0]);
    const m2 = ((p3[k] - p1[k]) / Math.max(1e-5, p3[0] - p1[0])) * (p2[0] - p1[0]);
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2;
  };
  return [c(1), c(2), Math.max(0.002, c(3))];
}
const zOf = (t: number) => 0.5 - t * TAIL_START;

/** aPart: 0 thân, 1 vây, 2 mắt, 3 mỏ/râu. */
function finish(pos: number[], uv: number[], idx: number[], part: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(part), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function bodyGeo(def: BodyDef): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let r = 0; r <= RINGS; r++) {
    const t = Math.pow(r / RINGS, 1.15);
    const [top, bot, w] = sample(def, t);
    const cy = (top + bot) / 2, h = (top - bot) / 2;
    for (let s = 0; s <= SIDES; s++) {
      const a = (s / SIDES) * Math.PI * 2;
      const sx = Math.sin(a), cy1 = Math.cos(a);
      // hơi vuông hơn elip để thân có khối
      const sq = 1 / Math.pow(Math.pow(Math.abs(sx), 2.35) + Math.pow(Math.abs(cy1), 2.35), 1 / 2.35);
      pos.push(sx * w * sq, cy + cy1 * h * sq, zOf(t));
      uv.push(t, cy1 * 0.5 + 0.5);
    }
  }
  const n = SIDES + 1;
  for (let r = 0; r < RINGS; r++) for (let s = 0; s < SIDES; s++) {
    const a = r * n + s, b = a + n;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = finish(pos, uv, idx, 0);
  // hàn normal ở đường nối
  const nm = g.attributes.normal as THREE.BufferAttribute;
  for (let r = 0; r <= RINGS; r++) {
    const a = r * n, b = a + SIDES;
    const v = new THREE.Vector3(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize();
    nm.setXYZ(a, v.x, v.y, v.z); nm.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

function finHeight(shape: FinDef['shape'], u: number): number {
  if (shape === 'sail') return Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)), 0.55) * (1 - u * 0.45);
  if (shape === 'spiny') return Math.pow(Math.sin(Math.PI * (u * 0.9 + 0.08)), 0.7) * (0.86 + 0.14 * Math.abs(Math.sin(u * 28)));
  if (shape === 'sickle') return Math.pow(1 - u, 1.6) * Math.min(1, u * 9 + 0.25) + 0.12;
  return Math.pow(Math.sin(Math.PI * (u * 0.8 + 0.14)), 0.6);
}

function finGeo(def: BodyDef, f: FinDef): THREE.BufferGeometry[] {
  if (f.kind === 'dorsal' || f.kind === 'anal') {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const n = Math.max(5, Math.round((f.t1 - f.t0) * 34));
    for (let i = 0; i <= n; i++) {
      const u = i / n, t = f.t0 + (f.t1 - f.t0) * u;
      const [top, bot] = sample(def, t);
      const dir = f.kind === 'dorsal' ? 1 : -1;
      const base = f.kind === 'dorsal' ? top * 0.93 : bot * 0.93;
      const h = f.h * finHeight(f.shape, u);
      pos.push(0, base, zOf(t), 0, base + dir * h, zOf(t) - f.sweep * (h / f.h));
      uv.push(u, 0, u, 1);
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    return [finish(pos, uv, idx, 1)];
  }
  const out: THREE.BufferGeometry[] = [];
  const [top, bot, w] = sample(def, f.t0);
  for (const s of [-1, 1]) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const y0 = f.kind === 'pectoral' ? bot * 0.42 + top * 0.05 : bot * 0.86;
    const x0 = f.kind === 'pectoral' ? w * 0.9 : w * 0.35;
    const chord = f.h * 0.42;
    for (let i = 0; i <= 5; i++) {
      const u = i / 5; // gốc → chóp
      const c = chord * (1 - Math.pow(u, 1.8) * 0.82);
      const z = zOf(f.t0) - f.sweep * u * 1.1;
      const x = s * (x0 + f.h * u * (f.kind === 'pectoral' ? 0.82 : 0.4));
      const y = y0 - f.h * u * (f.kind === 'pectoral' ? 0.42 : 0.85);
      pos.push(x, y, z + c * 0.4, x, y - 0.004, z - c * 0.6);
      uv.push(0, u, 1, u);
      if (i < 5) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    out.push(finish(pos, uv, idx, 1));
  }
  return out;
}

function tailGeo(def: BodyDef): THREE.BufferGeometry {
  const { h, len, fork, lower = 1 } = def.tail;
  const [top, bot] = sample(def, 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const N = 12, M = 4;
  for (let i = 0; i <= N; i++) {
    const v = (i / N) * 2 - 1; // −1 dưới, +1 trên
    const side = v < 0 ? lower : 1;
    // fork > 0: thùy dài, giữa khuyết. fork < 0: đuôi tròn.
    const reach = fork >= 0 ? len * (1 - fork * (1 - Math.pow(Math.abs(v), 1.25))) : len * (1 + fork * Math.pow(Math.abs(v), 2.2));
    for (let j = 0; j <= M; j++) {
      const u = j / M;
      const y = THREE.MathUtils.lerp(v > 0 ? v * top : -v * bot, v * h * side, Math.pow(u, 0.8));
      pos.push(0, y, zOf(1) + 0.012 - (reach + 0.012) * u);
      uv.push(i / N, u);
      if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  }
  return finish(pos, uv, idx, 1);
}

function extras(def: BodyDef): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const tag = (g: THREE.BufferGeometry, part: number) => {
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(part), 1));
    return g;
  };
  const [et, ey, er] = def.eye;
  const [top, bot, w] = sample(def, et);
  const cy = (top + bot) / 2, h = (top - bot) / 2;
  const sq = 1 / Math.pow(Math.pow(Math.sqrt(Math.max(0, 1 - ey * ey)), 2.35) + Math.pow(Math.abs(ey), 2.35), 1 / 2.35);
  for (const s of [-1, 1]) {
    const e = new THREE.SphereGeometry(er, 10, 8);
    // uv.x = 1 ở tâm con ngươi (hướng ra ngoài)
    const p = e.attributes.position, u = e.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, Math.max(0, (p.getX(i) * s) / er), 0);
    const ex = ey >= 0.99 ? 0.045 : Math.sqrt(Math.max(0, 1 - ey * ey)) * w * sq * 0.9;
    e.translate(s * ex, cy + ey * h * sq * 0.95, zOf(et));
    out.push(tag(e, 2));
  }
  if (def.bill) {
    const b = new THREE.ConeGeometry(0.0095, def.bill, 7);
    b.rotateX(Math.PI / 2);
    b.translate(0, 0.004, 0.5 + def.bill * 0.46);
    out.push(tag(b, 3));
  }
  for (let i = 0; i < (def.barbels ?? 0); i++) for (const s of [-1, 1]) {
    const long = i === 0 ? 0.17 : 0.07;
    const [, bb, bw] = sample(def, 0.03);
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * bw * (0.85 - i * 0.2), bb * (i === 0 ? 0.1 : 0.9), zOf(0.025)),
      new THREE.Vector3(s * (bw + long * 0.45), bb - long * 0.12, zOf(0.0) + long * 0.05),
      new THREE.Vector3(s * (bw + long * 0.6), bb - long * 0.4, zOf(0.04) - long * 0.6)
    ]);
    out.push(tag(new THREE.TubeGeometry(c, 7, 0.0028, 4), 3));
  }
  return out;
}

const geoCache = new Map<BodyKey, THREE.BufferGeometry>();
export function fishGeometry(key: BodyKey): THREE.BufferGeometry {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const def = BODIES[key];
  const parts = [bodyGeo(def), tailGeo(def), ...def.fins.flatMap(f => finGeo(def, f)), ...extras(def)];
  const g = mergeGeometries(parts)!;
  parts.forEach(p => p.dispose());
  if (def.roll) g.rotateZ(def.roll);
  g.computeBoundingSphere();
  geoCache.set(key, g);
  return g;
}

const VERT_PARS = /* glsl */`
attribute float aPart;
attribute vec3 iTop; attribute vec3 iSide; attribute vec3 iBelly; attribute vec3 iMark;
attribute vec4 iPat; attribute vec2 iSwim;
uniform vec4 uSwim; // amp, body, waves, flap
varying float vPart; varying vec2 vFuv; varying vec3 vTop; varying vec3 vSide; varying vec3 vBelly; varying vec3 vMark; varying vec4 vPat;
varying float vWorldY; varying float vViewDist;
`;
const VERT = /* glsl */`
vPart = aPart; vFuv = uv; vTop = iTop; vSide = iSide; vBelly = iBelly; vMark = iMark; vPat = iPat;
float along = 0.5 - position.z;                       // 0 mõm → 1 đuôi
float env = mix(smoothstep(0.35, 1.0, along), 0.25 + 0.75 * along, uSwim.y);
float wave = sin(iSwim.x - along * uSwim.z * 6.2831);
transformed.x += wave * env * uSwim.x * iSwim.y;
transformed.y += sin(iSwim.x - along * 3.0) * uSwim.w * smoothstep(0.05, 0.4, abs(position.x)) * iSwim.y;
`;
const FRAG_PARS = /* glsl */`
varying float vPart; varying vec2 vFuv; varying vec3 vTop; varying vec3 vSide; varying vec3 vBelly; varying vec3 vMark; varying vec4 vPat;
varying float vWorldY; varying float vViewDist;
float fScale; float fGlint;
float fh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fh(i), fh(i+vec2(1,0)), f.x), mix(fh(i+vec2(0,1)), fh(i+vec2(1,1)), f.x), f.y); }
float spots(vec2 p, float r){ vec2 i = floor(p), f = fract(p) - 0.5; float d = length(f - (vec2(fh(i), fh(i + 7.7)) - 0.5) * 0.45); return smoothstep(r, r * 0.55, d); }
`;
const FRAG_COLOR = /* glsl */`
float t = vFuv.x, v = vFuv.y; fScale = 0.0; fGlint = 0.0;
vec3 base;
if (vPart < 0.5) {
  float n = fn(vec2(t * 24.0, v * 9.0) + vPat.w * 40.0);
  base = mix(vSide, vTop, smoothstep(0.55, 0.86, v + (n - 0.5) * 0.10));
  base = mix(vBelly, base, smoothstep(0.16, 0.42, v + (n - 0.5) * 0.06));
  float onSide = smoothstep(0.12, 0.38, v), pt = vPat.x, m = 0.0;
  if (pt > 0.5 && pt < 1.5) m = smoothstep(0.1, 0.65, sin(t * vPat.y * 6.2831 + (n - 0.5) * 1.6 + vPat.w * 6.0)) * onSide * smoothstep(0.14, 0.24, t);
  else if (pt < 2.5 && pt > 1.5) m = spots(vec2(t * vPat.y, v * vPat.y * 0.42) + vPat.w * 9.0, 0.26) * smoothstep(0.34, 0.55, v);
  else if (pt < 3.5 && pt > 2.5) m = smoothstep(0.10, 0.035, abs(v - 0.52 - (n - 0.5) * 0.05)) * smoothstep(0.05, 0.16, t);
  else if (pt < 4.5 && pt > 3.5) m = smoothstep(0.48, 0.66, fn(vec2(t * vPat.y * 1.7, v * 3.4) + vPat.w * 30.0)) * onSide;
  else if (pt < 5.5 && pt > 4.5) m = smoothstep(0.35, 0.75, sin(v * vPat.y * 9.0)) * smoothstep(0.24, 0.4, v) * smoothstep(0.18, 0.26, t);
  else if (pt < 6.5 && pt > 5.5) m = spots(vec2(t * vPat.y, v * vPat.y * 0.42) + vPat.w * 9.0, 0.22) * onSide;
  else if (pt > 6.5) { float k = vPat.y; vec2 q = vec2((t - 0.5) * k * 2.0, (v - 0.5) * 3.4); float c = clamp(floor(q.x + 0.5), 0.0, k * 0.5); m = smoothstep(0.34, 0.26, length(vec2(q.x - c, q.y))); }
  base = mix(base, vMark, m * vPat.z);
  // vảy: lưới so le, mờ dần về đầu
  vec2 sc = vec2(t * 58.0, v * 26.0); sc.x += step(1.0, mod(sc.y, 2.0)) * 0.5;
  vec2 sf = fract(sc) - vec2(0.2, 0.5);
  fScale = smoothstep(0.30, 0.62, length(sf)) * smoothstep(0.22, 0.32, t) * smoothstep(9.0, 2.0, vViewDist);
  base *= 1.0 - fScale * 0.22;
  fGlint = (1.0 - fScale) * smoothstep(0.2, 0.5, v);
  // nắp mang và miệng
  float gill = smoothstep(0.012, 0.0, abs(t - 0.215 + (v - 0.5) * (v - 0.5) * 0.28)) * smoothstep(0.12, 0.3, v) * smoothstep(0.9, 0.7, v);
  float mouth = smoothstep(0.028, 0.008, abs(v - 0.36 + t * 0.6)) * smoothstep(0.085, 0.05, t);
  base *= 1.0 - 0.45 * gill - 0.65 * mouth;
} else if (vPart < 1.5) {
  base = mix(vSide, vTop, 0.55) * (0.72 + 0.28 * sin(vFuv.x * 60.0)) ;
  base = mix(base, vMark, 0.22 * smoothstep(0.55, 1.0, vFuv.y));
} else if (vPart < 2.5) {
  base = mix(vec3(0.85, 0.7, 0.32), vec3(0.01), smoothstep(0.76, 0.84, vFuv.x));
  base = mix(vec3(0.05), base, smoothstep(0.35, 0.5, vFuv.x));
} else base = vTop * 0.8;
diffuseColor.rgb = base;
`;

export interface FishVisual { tint: THREE.Vector4; top: THREE.Color; side: THREE.Color; belly: THREE.Color; mark: THREE.Color; pat: THREE.Vector4 }

export function fishVisual(sp: SpeciesRecord, morph: RareMorph): FishVisual {
  const k = lookOf(sp);
  const c = (hex: number, salt: number) => {
    const col = new THREE.Color(hex);
    col.offsetHSL((hash01(sp.id, salt) - 0.5) * 0.045, (hash01(sp.id, salt + 1) - 0.5) * 0.1, (hash01(sp.id, salt + 2) - 0.5) * 0.06);
    return col;
  };
  const v: FishVisual = { top: c(k.top, 1), side: c(k.side, 4), belly: c(k.belly, 7), mark: c(k.mark, 10), pat: new THREE.Vector4(k.pattern, k.freq, k.strength, hash01(sp.id, 20)), tint: new THREE.Vector4(1, 1, 1, 0) };
  const own = MODEL_OF[sp.scientificName]?.[1];
  if (own) setTint(v, own[0], own[1]);
  const mix = (hex: number, a: number) => { const t = new THREE.Color(hex); v.top.lerp(t, a); v.side.lerp(t, a); v.belly.lerp(t, a * 0.7); v.mark.lerp(t, a * 0.8); setTint(v, hex, a); };
  if (morph === 'Albino') mix(0xfff0dc, 0.86);
  else if (morph === 'Melanistic') mix(0x14171b, 0.84);
  else if (morph === 'Xanthic') mix(0xffc21e, 0.74);
  else if (morph === 'LegendaryScarred') { mix(0xb8541e, 0.45); v.pat.set(4, 12, 0.7, 0.3); }
  return v;
}

function makeMaterial(key: BodyKey): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  const s = BODIES[key].swim;
  const uSwim = { value: new THREE.Vector4(s.amp, s.body, s.waves, s.flap ?? 0) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSwim = uSwim;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvViewDist = -mvPosition.z; vWorldY = 0.0;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + fScale * 0.25 - fGlint * 0.12; if (vPart > 1.5 && vPart < 2.5) roughnessFactor = 0.08;');
  };
  m.customProgramCacheKey = () => 'fish';
  return m;
}
const matCache = new Map<BodyKey, THREE.MeshStandardMaterial>();
const materialOf = (k: BodyKey) => { let m = matCache.get(k); if (!m) matCache.set(k, (m = makeMaterial(k))); return m; };

const setTint = (v: FishVisual, hex: number, a: number) => { const c = new THREE.Color(hex); v.tint.set(c.r, c.g, c.b, a); };

// ───── Cá dùng model thật ─────
/** Loài → [model, sắc riêng nếu mượn model của loài gần nhất]. Loài không có ở đây dùng thân dựng bằng code. */
const MODEL_OF: Record<string, [string, [number, number]?]> = {
  'Channa striata': ['snakehead'], 'Channa lucius': ['snakehead', [0x8a6a40, 0.28]],
  'Lates calcarifer': ['barramundi'], 'Lates niloticus': ['barramundi', [0x8d8f7a, 0.35]],
  'Istiophorus platypterus': ['sailfish'], 'Coryphaena hippurus': ['mahi'],
  'Makaira nigricans': ['marlin'], 'Kajikia audax': ['marlin', [0x3f78b8, 0.22]], 'Kajikia albida': ['marlin', [0xc8d6dc, 0.25]],
  'Esox lucius': ['pike'], 'Esox masquinongy': ['pike', [0xa3a48c, 0.4]]
};
export const fishModelOf = (sp: SpeciesRecord): string | null => MODEL_OF[sp.scientificName]?.[0] ?? null;
const models = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>();
export const hasFishModel = (name: string) => models.has(name);
export function registerFishModel(name: string, body: BodyKey, geo: THREE.BufferGeometry, src: THREE.MeshStandardMaterial) {
  const s = BODIES[body].swim, uSwim = { value: new THREE.Vector4(s.amp, s.body, s.waves, 0) };
  const mat = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSwim = uSwim;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iTint; attribute vec2 iSwim; uniform vec4 uSwim; varying vec4 vTint;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTint = iTint; float along = 0.5 - position.z;
        transformed.x += sin(iSwim.x - along * uSwim.z * 6.2831) * mix(smoothstep(0.35, 1.0, along), 0.25 + 0.75 * along, uSwim.y) * uSwim.x * iSwim.y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.35 + 1.1 * l), vTint.a); }');
  };
  mat.customProgramCacheKey = () => 'fishModel';
  models.set(name, { geo, mat });
}
/** Trả bộ nhớ GPU khi đổi bản đồ; dữ liệu gốc còn trong RAM nên lần sau tự nạp lại. */
export function releaseFishModels() { for (const m of models.values()) { m.mat.map?.dispose(); m.mat.normalMap?.dispose(); } }
/** Khoá gộp lô: tên model nếu đã nạp, không thì dáng thân dựng sẵn. */
export const fishKeyOf = (sp: SpeciesRecord): string => { const m = fishModelOf(sp); return m && models.has(m) ? m : bodyOf(sp); };

/** Một lô cá cùng dáng, vẽ bằng một draw call. */
export class FishBatch {
  readonly mesh: THREE.InstancedMesh;
  private swim: THREE.InstancedBufferAttribute;

  constructor(readonly key: string, visuals: FishVisual[]) {
    const n = visuals.length;
    const g = new THREE.BufferGeometry();
    const model = models.get(key), src = model?.geo ?? fishGeometry(key as BodyKey);
    for (const name of Object.keys(src.attributes)) g.setAttribute(name, src.attributes[name]);
    g.setIndex(src.index);
    if (model) g.setAttribute('iTint', new THREE.InstancedBufferAttribute(new Float32Array(visuals.flatMap(v => v.tint.toArray())), 4));
    else {
      const col = (pick: (v: FishVisual) => THREE.Color) => new THREE.InstancedBufferAttribute(new Float32Array(visuals.flatMap(v => pick(v).toArray())), 3);
      g.setAttribute('iTop', col(v => v.top)); g.setAttribute('iSide', col(v => v.side));
      g.setAttribute('iBelly', col(v => v.belly)); g.setAttribute('iMark', col(v => v.mark));
      g.setAttribute('iPat', new THREE.InstancedBufferAttribute(new Float32Array(visuals.flatMap(v => v.pat.toArray())), 4));
    }
    this.swim = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.swim.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iSwim', this.swim);
    this.mesh = new THREE.InstancedMesh(g, model?.mat ?? materialOf(key as BodyKey), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }
  set(i: number, m: THREE.Matrix4, phase: number, amp: number) { this.mesh.setMatrixAt(i, m); this.swim.setXY(i, phase, amp); }
  commit() { this.mesh.instanceMatrix.needsUpdate = true; this.swim.needsUpdate = true; }
  dispose() {
    // geometry gốc dùng chung nên chỉ giải phóng phần riêng của lô này
    for (const k of ['iTop', 'iSide', 'iBelly', 'iMark', 'iPat', 'iTint', 'iSwim']) this.mesh.geometry.deleteAttribute(k);
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

/** Một con cá đơn lẻ (màn khoe cá, sổ cá). */
export function singleFish(sp: SpeciesRecord, morph: RareMorph, lengthM: number): FishBatch {
  const b = new FishBatch(fishKeyOf(sp), [fishVisual(sp, morph)]);
  b.set(0, new THREE.Matrix4().makeScale(lengthM, lengthM, lengthM), 0, 0.4);
  b.commit();
  return b;
}
export { BODY_KEYS };
