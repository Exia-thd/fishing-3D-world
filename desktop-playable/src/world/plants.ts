import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NO_REFLECT_LAYER } from './water';

export type Rng = () => number;
export const makeRng = (seed: number): Rng => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

type LeafKind = 'broad' | 'small' | 'needle' | 'bamboo' | 'frond' | 'willow' | 'grass';
const leafTex = new Map<LeafKind, { map: THREE.Texture; normal: THREE.Texture }>();

/** Vẽ cụm lá độ nét cao 512×512 kèm gân lá + biến thiên sắc độ và sinh luôn bản đồ pháp tuyến tương ứng. */
function leafTexture(kind: LeafKind): { map: THREE.Texture; normal: THREE.Texture } {
  const hit = leafTex.get(kind);
  if (hit) return hit;
  const N = 512, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!, r = makeRng(kind.length * 977 + kind.charCodeAt(0));
  const leaf = (x: number, y: number, a: number, L: number, W: number, tone: number) => {
    g.save(); g.translate(x, y); g.rotate(a);
    // Biến thiên sắc xanh tự nhiên (lá non vàng ấm, lá già trầm)
    const gr = Math.round(168 + tone * 78);
    const rd = Math.round(gr * (0.88 + tone * 0.14));
    const bl = Math.round(gr * (0.76 + (1 - tone) * 0.14));
    const grad = g.createLinearGradient(0, -W * 0.7, L, W * 0.7);
    grad.addColorStop(0, `rgb(${Math.round(rd * 0.78)},${Math.round(gr * 0.82)},${Math.round(bl * 0.76)})`);
    grad.addColorStop(0.55, `rgb(${rd},${gr},${bl})`);
    grad.addColorStop(1, `rgb(${Math.min(255, Math.round(rd * 1.1))},${Math.min(255, Math.round(gr * 1.08))},${Math.round(bl * 0.92)})`);
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.42, -W, L, 0); g.quadraticCurveTo(L * 0.42, W, 0, 0); g.fill();
    // Gân chính và gân phụ tạo nổi khối khi chuyển sang normal map
    g.strokeStyle = `rgba(235,245,210,.38)`; g.lineWidth = Math.max(1.2, W * 0.09); g.beginPath(); g.moveTo(L * 0.04, 0); g.lineTo(L * 0.92, 0); g.stroke();
    if (L > 36) {
      g.strokeStyle = `rgba(110,125,95,.32)`; g.lineWidth = 1;
      for (let v = 0.22; v < 0.82; v += 0.2) for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(L * v, 0); g.lineTo(L * (v + 0.15), s * W * 0.52); g.stroke();
      }
    }
    g.restore();
  };
  g.strokeStyle = '#6f6352'; g.lineCap = 'round';
  if (kind === 'broad' || kind === 'small') {
    const n = kind === 'broad' ? 120 : 230, L = kind === 'broad' ? 84 : 44, W = kind === 'broad' ? 27 : 16;
    for (let i = 0; i < 11; i++) { const a = r() * 6.28; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * 192, 256 + Math.sin(a) * 192); g.stroke(); }
    for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * (238 - L * 0.7); leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - 0.5) * 2, L * (0.7 + r() * 0.5), W * (0.7 + r() * 0.5), r()); }
  } else if (kind === 'needle') {
    g.lineWidth = 7; g.beginPath(); g.moveTo(256, 508); g.lineTo(256, 16); g.stroke();
    for (let b = 0; b < 15; b++) for (const s of [-1, 1]) {
      const y0 = 472 - b * 31, L = 224 * (1 - b / 16.5), dx = s * L, dy = -L * 0.42;
      g.lineWidth = 3.5; g.strokeStyle = '#6f6352'; g.beginPath(); g.moveTo(256, y0); g.lineTo(256 + dx, y0 + dy); g.stroke();
      for (let k = 0; k < L / 3.5; k++) { const u = k / (L / 3.5), v = Math.round(135 + r() * 105); g.strokeStyle = `rgb(${Math.round(v * 0.92)},${v},${Math.round(v * 0.85)})`; g.lineWidth = 2.6; const px = 256 + dx * u, py = y0 + dy * u; for (const t of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * 14, py + t * 18 - 6); g.stroke(); } }
    }
  } else if (kind === 'bamboo' || kind === 'willow') {
    const n = kind === 'bamboo' ? 42 : 76;
    g.lineWidth = 3.5; g.beginPath(); g.moveTo(256, 0); g.quadraticCurveTo(240, 256, 268, 512); g.stroke();
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; leaf(256, 12 + (i / n) * 410, s > 0 ? 0.72 + r() * 0.5 : Math.PI - 0.72 - r() * 0.5, (kind === 'bamboo' ? 176 : 92) * (0.7 + r() * 0.5), kind === 'bamboo' ? 18 : 9, r()); }
  } else if (kind === 'frond') {
    g.lineWidth = 10; g.strokeStyle = '#a4956b'; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 0); g.stroke();
    for (let i = 0; i < 72; i++) for (const s of [-1, 1]) {
      const u = i / 72, L = 248 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.12)), 0.6);
      leaf(256, 504 - u * 492, s > 0 ? -0.42 - r() * 0.1 : Math.PI + 0.42 + r() * 0.1, L, 10, r());
    }
  }
  const im = g.getImageData(0, 0, N, N);
  // Tạo bản đồ pháp tuyến từ chiều cao độ sáng + độ đục để từng chiếc lá bắt sáng 3D
  const hBuf = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const a = im.data[i * 4 + 3] / 255;
    hBuf[i] = a * (0.45 + 0.55 * (im.data[i * 4 + 1] / 255));
  }
  const nData = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xm = (x + N - 1) % N, xp = (x + 1) % N, ym = (y + N - 1) % N, yp = (y + 1) % N;
    const gx = (hBuf[y * N + xp] - hBuf[y * N + xm]) * 2.4;
    const gy = (hBuf[yp * N + x] - hBuf[ym * N + x]) * 2.4;
    const inv = 1 / Math.hypot(gx, gy, 1);
    const k = (y * N + x) * 4;
    nData[k] = Math.round((-gx * inv * 0.5 + 0.5) * 255);
    nData[k + 1] = Math.round((gy * inv * 0.5 + 0.5) * 255);
    nData[k + 2] = Math.round((inv * 0.5 + 0.5) * 255);
    nData[k + 3] = 255;
  }
  const normal = new THREE.DataTexture(nData, N, N);
  normal.magFilter = THREE.LinearFilter;
  normal.minFilter = THREE.LinearMipmapLinearFilter;
  normal.generateMipmaps = true;
  normal.anisotropy = 4;
  normal.needsUpdate = true;

  // Màu viền trong suốt lấy theo lá để mipmap không bị quầng đen
  for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3] < 8) { im.data[i] = 148; im.data[i + 1] = 166; im.data[i + 2] = 132; im.data[i + 3] = 1; }
  g.putImageData(im, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const pair = { map, normal };
  leafTex.set(kind, pair);
  return pair;
}

export const windUniform = { value: new THREE.Vector2(0, 0.4) }; // x: thời gian, y: biên độ

/** Vật liệu lá PBR: pháp tuyến từng lá, rung vi mô theo gió, và tán xạ ánh sáng xuyên lá (Subsurface Translucency). */
export function foliageMaterial(kind: LeafKind, color: number, sway: number): THREE.MeshStandardMaterial {
  const pair = kind === 'grass' ? null : leafTexture(kind);
  const m = new THREE.MeshStandardMaterial({
    map: pair?.map ?? null,
    normalMap: pair?.normal ?? null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color,
    alphaTest: kind === 'grass' ? 0 : 0.42,
    side: THREE.DoubleSide,
    roughness: kind === 'grass' ? 0.84 : 0.82,
    metalness: 0.0,
    envMapIntensity: kind === 'grass' ? 0.38 : 0.45,
    vertexColors: true
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = windUniform;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uWind;\nvarying float vLeafTip;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif
        float bendK = ${sway.toFixed(3)} * uWind.y * ${kind === 'grass' ? 'position.y * position.y' : '(0.25 + position.y * 0.09)'};
        float ph = uWind.x * 1.6 + ip.x * 0.35 + ip.z * 0.27 + position.y * 0.6;
        float flutter = sin(uWind.x * 4.8 + position.x * 5.2 + position.z * 4.7 + ip.x) * ${kind === 'grass' ? '0.015 * position.y' : '0.025'} * uWind.y;
        transformed.x += (sin(ph) + 0.35 * sin(ph * 2.7 + position.x * 2.0)) * bendK + flutter;
        transformed.z += cos(ph * 0.83) * bendK * 0.7 - flutter * 0.6;
        ${kind === 'grass' ? '// Bụi cỏ sát ống kính thì thu nhỏ lại, kẻo một cọng cỏ che nửa màn hình\n        transformed *= smoothstep(0.75, 1.5, distance((modelMatrix * vec4(ip, 1.0)).xz, cameraPosition.xz));' : ''}
        vLeafTip = ${kind === 'grass' ? 'clamp(position.y * 2.4, 0.0, 1.0)' : '1.0'};`);
    // Mặt sau lá giữ pháp tuyến hướng ra tán + ánh sáng nắng xuyên qua lá xanh ấm (Subsurface Translucency)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLeafTip;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef USE_FOG
        {
          vec3 _sunV = normalize((viewMatrix * vec4(SUN_DIR, 0.0)).xyz);
          float _back = pow(clamp(dot(geometryViewDir, -_sunV + geometryNormal * 0.35), 0.0, 1.0), 3.2);
          float _wrap = clamp(dot(geometryNormal, _sunV) * 0.4 + 0.45, 0.0, 1.0);
          vec3 _sss = diffuseColor.rgb * vec3(0.88, 1.05, 0.30) * min(SUN_COL, vec3(1.4)) * DAY * (_back * 0.36 + _wrap * 0.06) * vLeafTip;
          reflectedLight.directDiffuse += _sss;
          // Ban đêm giữ sắc lá trầm hài hoà với sương đêm, tránh cây xa bị đốm trắng/đen gắt
          reflectedLight.indirectDiffuse *= mix(1.0, 0.72, NIGHT);
          reflectedLight.indirectSpecular *= mix(1.0, 0.25, NIGHT);
        }
        #endif`);
  };
  m.customProgramCacheKey = () => `leaf-pbr-${kind}-${sway}`;
  return m;
}

const tint = (g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => number) => {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
};

let lowPoly = false;
/** Ống thuôn dọc theo đường cong: thân, cành, rễ. */
export function limb(pts: THREE.Vector3[], r0: number, r1: number, sides0 = 8, segs0 = 7): THREE.BufferGeometry {
  const sides = lowPoly ? 4 : Math.max(sides0, 7), segs = lowPoly ? Math.min(3, segs0) : segs0;
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, segs, 1, sides, false), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const len = curve.getLength();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), r = r0 + (r1 - r0) * u;
    p.setXYZ(i, p.getX(i) + n.getX(i) * (r - 1), p.getY(i) + n.getY(i) * (r - 1), p.getZ(i) + n.getZ(i) * (r - 1));
    uv.setXY(i, uv.getY(i) * Math.max(1, Math.round(r0 * 5)), u * len * 0.5);
  }
  return g;
}

/** Thẻ lá đặt tại một điểm, pháp tuyến toả ra từ tâm tán để đổ bóng mềm. */
function card(w: number, h: number, at: THREE.Vector3, e: THREE.Euler, center: THREE.Vector3, pivotBottom = false): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  if (pivotBottom) g.translate(0, h / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(center).normalize(); v.y += 0.35; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

export interface PlantDef { wood: THREE.BufferGeometry | null; leaf: THREE.BufferGeometry | null; leafKind: LeafKind; leafColor: number; sway: number; height: number; trunkR: number; bark: number }
export type TreeKind = 'broad' | 'rain' | 'palm' | 'conifer' | 'bamboo' | 'mangrove' | 'birch' | 'willow' | 'bush' | 'banana';

export function makeTree(kind: TreeKind, seed: number, far = false): PlantDef {
  lowPoly = far;
  const r = makeRng(seed + kind.length * 31), wood: THREE.BufferGeometry[] = [], leaf: THREE.BufferGeometry[] = [], V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const def = (o: Partial<PlantDef>): PlantDef => {
    const W = wood.length ? mergeGeometries(wood)! : null, L = leaf.length ? mergeGeometries(leaf)! : null;
    lowPoly = false;
    wood.forEach(g => g.dispose()); leaf.forEach(g => g.dispose());
    return { wood: W, leaf: L, leafKind: 'broad', leafColor: 0x5d8a3a, sway: 0.1, height: 8, trunkR: 0.3, bark: 0x8a7a66, ...o };
  };
  const clump = (at: THREE.Vector3, size0: number, n0: number, c: THREE.Vector3, R: number) => {
    const n = far ? Math.ceil(n0 / 2) : n0, size = far ? size0 * 1.38 : size0;
    for (let i = 0; i < n; i++) {
      const g = card(size * (0.8 + r() * 0.5), size * (0.8 + r() * 0.5), at.clone().add(V((r() - 0.5) * size * 0.8, (r() - 0.5) * size * 0.6, (r() - 0.5) * size * 0.8)), new THREE.Euler((r() - 0.5) * 1.5, r() * 6.28, (r() - 0.5) * 1.2), c);
      leaf.push(tint(g, (x, y, z) => 0.68 + 0.36 * Math.min(1, Math.hypot(x - c.x, (y - c.y) * 1.15, z - c.z) / R)));
    }
  };

  if (kind === 'palm') {
    const H = 7 + r() * 3, lean = (r() - 0.3) * 3.2, a = r() * 6.28, top = V(Math.cos(a) * lean, H, Math.sin(a) * lean);
    wood.push(limb([V(0, -0.4, 0), V(top.x * 0.12, H * 0.35, top.z * 0.12), V(top.x * 0.5, H * 0.72, top.z * 0.5), top], 0.2, 0.11, 8, 10));
    const N = far ? 9 : 17;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * 6.28 + r() * 0.3, up = i % 3 === 0 ? 0.9 : i % 3 === 1 ? 0.45 : 0.0, L = 2.9 + r() * 0.7, S = far ? 3 : 6;
      const g = new THREE.PlaneGeometry(far ? 1.9 : 1.25, 1, 2, S), p = g.attributes.position, nn = g.attributes.normal;
      for (let k = 0; k < p.count; k++) {
        const u = p.getY(k) + 0.5, x = p.getX(k), out = Math.sin(u * 1.45) * L * (1 - up * 0.18), y = up * u * 2 - u * u * (1.7 + (1 - up) * 1.2) - Math.abs(x) * 0.42;
        const cs = Math.cos(ang), sn = Math.sin(ang);
        p.setXYZ(k, top.x + cs * out - sn * x, H + y, top.z + sn * out + cs * x);
        const q = V(cs * 0.4 - sn * x * 0.7, 1, sn * 0.4 + cs * x * 0.7).normalize();
        nn.setXYZ(k, q.x, q.y, q.z);
      }
      leaf.push(tint(g, (_x, y) => 0.72 + 0.28 * Math.min(1, Math.max(0, (y - H + 2.5) / 3))));
    }
    if (r() > 0.4) for (let i = 0; i < 5; i++) { const b = new THREE.SphereGeometry(0.13, 7, 6); b.translate(top.x + Math.cos(i * 1.3) * 0.26, H - 0.28, top.z + Math.sin(i * 1.3) * 0.26); wood.push(b); }
    return def({ leafKind: 'frond', leafColor: 0x6f9440, sway: 0.16, height: H, trunkR: 0.22, bark: 0x9c8f7c });
  }
  if (kind === 'bamboo') {
    for (let i = 0; i < (far ? 7 : 17); i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.9, H = 6 + r() * 4, tx = Math.cos(a) * (d + H * 0.24), tz = Math.sin(a) * (d + H * 0.24);
      wood.push(limb([V(Math.cos(a) * d, -0.2, Math.sin(a) * d), V(Math.cos(a) * (d + 0.25), H * 0.55, Math.sin(a) * (d + 0.25)), V(tx, H, tz)], 0.05, 0.015, 5, 6));
      for (let k = 0; k < 9; k++) {
        const u = 0.4 + r() * 0.6, e = Math.pow(u, 2.2);
        leaf.push(tint(card(1.25, 1.35, V(Math.cos(a) * (d + (H * 0.24) * e), H * u - 0.35, Math.sin(a) * (d + (H * 0.24) * e)), new THREE.Euler((r() - 0.5) * 0.9, r() * 6.28, (r() - 0.5) * 0.8), V(0, H * 0.4, 0)), () => 0.6 + u * 0.4));
      }
    }
    return def({ leafKind: 'bamboo', leafColor: 0x86a548, sway: 0.2, height: 9, trunkR: 0.9, bark: 0x9aa552 });
  }
  if (kind === 'conifer') {
    const H = 9 + r() * 6;
    wood.push(limb([V(0, -0.4, 0), V(0, H * 0.5, 0), V(0.05, H, 0)], 0.24, 0.03, 7, 5));
    const rings = far ? 7 : 13, fat = far ? 1.5 : 1;
    for (let k = 0; k < rings; k++) {
      const u = k / (rings - 1), y = H * (0.14 + 0.84 * u), L = (1 - u) * H * 0.27 + 0.45, n = Math.round(8 - u * 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + k * 1.1 + r() * 0.4, g = new THREE.PlaneGeometry(L * 0.95 * fat, L, 1, far ? 1 : 2);
        g.translate(0, L / 2, 0); g.rotateX(Math.PI / 2 + 0.28 + (1 - u) * 0.18); g.rotateY(a); g.translate(0, y, 0);
        const p = g.attributes.position, nn = g.attributes.normal, v = V(0, 0, 0);
        for (let q = 0; q < p.count; q++) { v.set(p.getX(q), L * 0.6, p.getZ(q)).normalize(); nn.setXYZ(q, v.x, v.y, v.z); }
        leaf.push(tint(g, (x, _y, z) => 0.45 + 0.6 * Math.min(1, Math.hypot(x, z) / L)));
      }
    }
    leaf.push(tint(card(0.9, 1.3, V(0, H - 0.5, 0), new THREE.Euler(0, 0, 0), V(0, H - 3, 0), true), () => 1));
    return def({ leafKind: 'needle', leafColor: 0x3d5f3c, sway: 0.05, height: H, trunkR: 0.28, bark: 0x6a5848 });
  }
  if (kind === 'bush') {
    const c = V(0, 0.25, 0);
    for (let i = 0; i < (far ? 6 : 13); i++) { const a = r() * 6.28, d = r() * 0.5; clump(V(Math.cos(a) * d, 0.28 + r() * 0.5, Math.sin(a) * d), far ? 0.72 : 0.7, 1, c, 0.95); }
    return def({ leafKind: 'broad', leafColor: 0x64863c, sway: 0.09, height: 1.1, trunkR: 0 });
  }
  if (kind === 'banana') {
    for (let s = 0; s < 3; s++) {
      const bx = (r() - 0.5) * 1.1, bz = (r() - 0.5) * 1.1, H = 1.7 + r() * 1.1;
      wood.push(limb([V(bx, -0.2, bz), V(bx, H * 0.6, bz), V(bx, H, bz)], 0.14, 0.07, 7, 3));
      for (let i = 0; i < 7; i++) {
        const ang = i * 2.4 + r(), L = 1.7 + r() * 0.6, g = new THREE.PlaneGeometry(0.62, 1, 2, 5), p = g.attributes.position, nn = g.attributes.normal, uv = g.attributes.uv;
        for (let k = 0; k < p.count; k++) {
          const u = p.getY(k) + 0.5, x = p.getX(k) * Math.pow(Math.sin(Math.PI * (u * 0.94 + 0.04)), 0.5), out = u * L * 0.8, y = u * 1.25 - u * u * 1.45 + Math.abs(x) * 0.25;
          p.setXYZ(k, bx + Math.cos(ang) * out - Math.sin(ang) * x, H + y, bz + Math.sin(ang) * out + Math.cos(ang) * x);
          nn.setXYZ(k, Math.cos(ang) * 0.3, 0.95, Math.sin(ang) * 0.3);
          uv.setXY(k, 0.5 + p.getX(k) * 0.001, 0.5);
        }
        leaf.push(tint(g, () => 0.85 + r() * 0.15));
      }
    }
    return def({ leafKind: 'grass', leafColor: 0x7ba43c, sway: 0.03, height: 3.4, trunkR: 0.3, bark: 0x93a058 });
  }

  // Cây tán lá rộng và các biến thể
  const P = {
    broad: { H: 4.2, spread: 2.7, R: 3.2, n: 9, size: 1.75, tr: 0.27, kind: 'broad' as LeafKind, col: 0x587f34, bark: 0x7d6f5e },
    rain: { H: 11, spread: 4.6, R: 5.2, n: 12, size: 2.6, tr: 0.55, kind: 'broad' as LeafKind, col: 0x3f6d2f, bark: 0x857a6a },
    mangrove: { H: 3.1, spread: 2.3, R: 2.6, n: 9, size: 1.45, tr: 0.15, kind: 'broad' as LeafKind, col: 0x54823a, bark: 0x7c6a58 },
    birch: { H: 6.2, spread: 1.8, R: 2.9, n: 11, size: 1.5, tr: 0.15, kind: 'small' as LeafKind, col: 0x86a040, bark: 0xe4e2da },
    willow: { H: 4.6, spread: 2.5, R: 3.2, n: 11, size: 1.5, tr: 0.34, kind: 'small' as LeafKind, col: 0x8aa44c, bark: 0x6f6252 }
  }[kind];
  const H = P.H * (0.85 + r() * 0.35), bx = (r() - 0.5) * 0.9, bz = (r() - 0.5) * 0.9, crown = V(bx, H + P.R * 0.35, bz);
  if (kind === 'mangrove') {
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28 + r() * 0.4, d = 0.8 + r() * 1.1; wood.push(limb([V(Math.cos(a) * d, -1.6, Math.sin(a) * d), V(Math.cos(a) * d * 0.72, 0.55, Math.sin(a) * d * 0.72), V(0, 1.25 + r() * 0.5, 0)], 0.035, 0.05, 5, 5)); }
    wood.push(limb([V(0, 0.9, 0), V(bx * 0.4, H * 0.6, bz * 0.4), V(bx, H, bz)], P.tr, P.tr * 0.5, 7, 5));
  } else wood.push(limb([V(0, -0.5, 0), V(bx * 0.3, H * 0.45, bz * 0.3), V(bx, H, bz)], P.tr, P.tr * 0.5, 9, 6));
  if (kind === 'rain') for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.3; wood.push(limb([V(Math.cos(a) * 1.7, -0.4, Math.sin(a) * 1.7), V(Math.cos(a) * 0.75, 0.6, Math.sin(a) * 0.75), V(0, 3.1, 0)], 0.1, 0.34, 5, 5)); }
  for (let i = 0; i < P.n; i++) {
    const a = i * 2.4 + r() * 0.5, u = kind === 'birch' ? 0.35 + (i / P.n) * 0.65 : 0.6 + r() * 0.4, d = P.spread * (0.45 + r() * 0.55);
    const s = V(bx * u, H * u, bz * u), e = V(s.x + Math.cos(a) * d, H + (r() - 0.25) * P.R * 0.8 - (kind === 'birch' ? (1 - u) * H * 0.55 : 0), s.z + Math.sin(a) * d);
    wood.push(limb([s, s.clone().lerp(e, 0.5).add(V(0, 0.25, 0)), e], P.tr * 0.36, 0.02, 5, 4));
    clump(e, P.size, 5, crown, P.R);
    clump(s.clone().lerp(e, 0.62).add(V(0, 0.35, 0)), P.size * 0.85, 3, crown, P.R);
    if (kind === 'willow') for (let k = 0; k < 6; k++) { const L = 2.2 + r() * 1.4; leaf.push(tint(card(0.8, L, e.clone().add(V((r() - 0.5) * 1.3, -L / 2, (r() - 0.5) * 1.3)), new THREE.Euler(0, r() * 6.28, 0), crown), () => 0.8 + r() * 0.2)); }
  }
  clump(crown.clone().add(V(0, P.R * 0.25, 0)), P.size * 1.15, 9, crown, P.R);
  return def({ leafKind: P.kind, leafColor: P.col, bark: P.bark, height: H + P.R, trunkR: P.tr, sway: kind === 'willow' ? 0.14 : 0.08 });
}

/** Bụi cỏ gồm nhiều lá thuôn; `tall` cho lau sậy. */
export function grassTuft(blades: number, h: number, w: number, spread: number, seed: number): THREE.BufferGeometry {
  const r = makeRng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (let b = 0; b < blades; b++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, f = r() * 6.28, H = h * (0.55 + r() * 0.6), bend = (0.15 + r() * 0.5) * H, tone = 0.75 + r() * 0.35;
    const cx = Math.cos(f) * w, cz = Math.sin(f) * w, base = pos.length / 3;
    for (let k = 0; k <= 3; k++) {
      const u = k / 3, t = 1 - Math.pow(u, 1.6), ox = -Math.sin(f) * bend * u * u, oz = Math.cos(f) * bend * u * u;
      for (const s of k === 3 ? [0] : [-1, 1]) { pos.push(x + ox + cx * s * t, H * u, z + oz + cz * s * t); nor.push(ox * 0.4, 1, oz * 0.4); const c = tone * (0.28 + 0.68 * u); col.push(c * (0.88 + 0.16 * u), c * (0.96 + 0.04 * u), c * (0.76 - 0.06 * u)); }
    }
    for (let k = 0; k < 2; k++) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    idx.push(base + 4, base + 5, base + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export interface Placement { x: number; y: number; z: number; s: number; r: number; tint?: number }

/** Vỏ hình khối riêng, dữ liệu dùng chung. Hai InstancedMesh chung một hình khối thì mỗi lệnh vẽ đều phải gắn lại hết bộ đệm. */
function shareGeo(g: THREE.BufferGeometry) {
  const o = new THREE.BufferGeometry(); o.index = g.index; Object.assign(o.attributes, g.attributes); o.groups = g.groups; o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; o.userData.shared = true; return o;
}
/** Gom các vị trí thành nhiều InstancedMesh theo ô để camera bỏ qua phần khuất. */
export function scatter(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, items: Placement[], o: { cell?: number; shadow?: boolean; reflect?: boolean; vary?: number } = {}) {
  const cells = new Map<string, Placement[]>(), size = o.cell ?? 40;
  for (const p of items) { const k = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(p); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  for (const list of cells.values()) {
    const im = new THREE.InstancedMesh(cells.size > 1 ? shareGeo(geo) : geo, mat, list.length);
    list.forEach((p, i) => {
      im.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.r), new THREE.Vector3(p.s, p.s, p.s)));
      const v = o.vary ?? 0, h = hashOf(p.x, p.z);
      im.setColorAt(i, c.setRGB(1 - v * h * 0.5 + v * 0.25, 1 - v * h * 0.3 + v * 0.1, 1 - v * h * 0.6));
    });
    im.computeBoundingSphere();
    im.castShadow = !!o.shadow;
    im.receiveShadow = size < 100; // cây xa nằm ngoài vùng bóng, khỏi tính
    if (o.reflect === false) im.layers.set(NO_REFLECT_LAYER);
    group.add(im);
  }
}
const hashOf = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
