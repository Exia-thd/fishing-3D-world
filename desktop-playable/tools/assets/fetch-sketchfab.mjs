/** Tải và xử lý model Sketchfab (CC BY / CC0). Chỉ cần chạy lại khi muốn đổi model, kết quả đã nằm trong git.
 *  Dùng: SKETCHFAB_TOKEN=... node tools/assets/fetch-sketchfab.mjs <thư mục tạm> [tên,tên]
 *  File đã có sẵn trong thư mục tạm thì không cần token. */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, weld, flatten, join, meshopt, metalRough, textureCompress } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..'), tmp = path.resolve(process.argv[2]), only = process.argv[3]?.split(',');
// fish: hướng mõm trong file gốc, bill = phần mỏ vượt quá thân (tỷ lệ theo chiều dài)
const M = {
  snakehead: { uid: '59c93009e7b04e2484a5774c1c0ddb1d', tris: 4500, tex: 1024, fish: '-x', scan: true },
  barramundi: { uid: '699ae7b41ed14962a4d1afa008a8ba2a', tris: 4200, tex: 1024, fish: '+x' },
  sailfish: { uid: '5c7b14e21fba4eefad77c84edccfc9d2', tris: 4700, tex: 1024, fish: '+z', bill: 0.2 },
  marlin: { uid: '7d5e0636ff5e4d41820b30aefc0669ba', tris: 5000, tex: 1024, fish: '-z', bill: 0.2 },
  pike: { uid: '925bde79283242cf98b93d281259aa20', tris: 5000, tex: 1024, fish: '+z' },
  mahi: { uid: 'f19912cf44df4e0a8aa4890790e27b52', tris: 5000, tex: 1024, fish: '+z' },
  reel: { uid: '1761a2fbf3314970a7b12bc09d4d3098', tris: 6000, tex: 512, reel: true },
  tacklebox: { uid: 'cdadbdff6b2c48c394d0120ec0e2370b', tris: 4200, tex: 512, drop: /label/i }, // nhãn là ảnh không rõ nguồn
  vietboat: { uid: '0c84f61608354ea6bf5606b4490aa057', tris: 3600, tex: 1024 },
  oldboat: { uid: 'a9ce4ca0cac14f448c72bb94ad193437', tris: 5000, tex: 1024 },
  stilthouse: { uid: '73b917a1b8564feaad1583dfe263c40b', tris: 6600, tex: 1024 },
  lotus: { uid: '12768caa111f446b8796e70f9cc53a23', tris: 420, tex: 256, above: 0.6 }
};
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const mulP = (m, p, w = 1) => [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i] * w);
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const prims = doc => doc.getRoot().listMeshes().flatMap(m => m.listPrimitives());
const count = doc => prims(doc).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);

/** Đưa mọi đỉnh về không gian thế giới, nướng luôn tư thế xương, bỏ xương và hoạt ảnh. */
function bake(doc) {
  const seen = new Set();
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh || seen.has(mesh)) continue; seen.add(mesh);
    const skin = n.getSkin(), W = n.getWorldMatrix();
    const J = skin?.listJoints().map((j, i) => mul(j.getWorldMatrix(), skin.getInverseBindMatrices().getElement(i, [])));
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION').clone(), N = p.getAttribute('NORMAL')?.clone(), ji = p.getAttribute('JOINTS_0'), jw = p.getAttribute('WEIGHTS_0');
      for (let i = 0; i < P.getCount(); i++) {
        let m = W;
        if (J && ji) { const a = ji.getElement(i, []), w = jw.getElement(i, []), s = w[0] + w[1] + w[2] + w[3] || 1; m = new Array(16).fill(0); for (let k = 0; k < 4; k++) if (w[k]) J[a[k]].forEach((v, q) => { m[q] += (v * w[k]) / s; }); }
        P.setElement(i, mulP(m, P.getElement(i, [])));
        if (N) { const v = mulP(m, N.getElement(i, []), 0), l = Math.hypot(...v) || 1; N.setElement(i, v.map(x => x / l)); }
      }
      p.setAttribute('POSITION', P); if (N) p.setAttribute('NORMAL', N);
      for (const s of p.listSemantics()) if (/JOINTS|WEIGHTS|TANGENT|COLOR|TEXCOORD_[1-9]/.test(s)) p.setAttribute(s, null);
    }
    n.setSkin(null);
  }
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0], meshes = [...seen];
  doc.getRoot().listAnimations().forEach(a => a.dispose()); doc.getRoot().listNodes().forEach(n => n.dispose());
  for (const m of meshes) scene.addChild(doc.createNode(m.getName()).setMesh(m));
}
/** Bản quét có ảnh cắt vụn: giảm lưới theo hình học rồi chiếu lại màu gốc từ hai bên thân (trái ở nửa trên ảnh, phải ở nửa dưới). */
async function rescan(doc, tris) {
  const p = prims(doc)[0], P = p.getAttribute('POSITION').getArray(), U = p.getAttribute('TEXCOORD_0'), I = p.getIndices().getArray(), W = 1024, H = 512, tex = doc.getRoot().listTextures()[0];
  const src = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }), img = Buffer.alloc(W * W * 3), zb = new Float32Array(W * W).fill(-1e9);
  let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
  const px = z => (0.52 - z) / 1.04 * W, py = y => (0.02 + 0.96 * (hi - y) / (hi - lo)) * H;
  for (let t = 0; t < I.length; t += 3) {
    const v = [0, 1, 2].map(k => { const i = I[t + k], u = U.getElement(i, []); return { x: P[i * 3], X: px(P[i * 3 + 2]), Y: py(P[i * 3 + 1]), u }; }), [a, b, c] = v, D = (b.X - a.X) * (c.Y - a.Y) - (c.X - a.X) * (b.Y - a.Y);
    if (Math.abs(D) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a.Y, b.Y, c.Y))); y <= Math.min(H - 1, Math.ceil(Math.max(a.Y, b.Y, c.Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(a.X, b.X, c.X))); x <= Math.min(W - 1, Math.ceil(Math.max(a.X, b.X, c.X))); x++) {
      const w1 = ((x - a.X) * (c.Y - a.Y) - (c.X - a.X) * (y - a.Y)) / D, w2 = ((b.X - a.X) * (y - a.Y) - (x - a.X) * (b.Y - a.Y)) / D, w0 = 1 - w1 - w2; if (Math.min(w0, w1, w2) < -0.02) continue;
      const d = w0 * a.x + w1 * b.x + w2 * c.x, g = k => { const q = w0 * a.u[k] + w1 * b.u[k] + w2 * c.u[k]; return Math.min(0.9999, Math.max(0, q)); }, si = (Math.floor(g(1) * src.info.height) * src.info.width + Math.floor(g(0) * src.info.width)) * 3;
      for (const [side, dep] of [[0, d], [1, -d]]) { const o = (y + side * H) * W + x; if (dep > zb[o]) { zb[o] = dep; src.data.copy(img, o * 3, si, si + 3); } }
    }
  }
  // loang màu ra nền để mép không bị viền đen
  for (let r = 0; r < 24; r++) { const add = []; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (zb[o] > -1e8) continue; for (const q of [o - 1, o + 1, o - W, o + W]) if (zb[q] > -1e8) { add.push([o, q]); break; } } for (const [o, q] of add) { img.copy(img, o * 3, q * 3, q * 3 + 3); } for (const [o] of add) zb[o] = 0; }
  // gộp đỉnh theo vị trí, giảm lưới, tính pháp tuyến mượt
  const ids = new Map(), pos = [], re = new Uint32Array(P.length / 3); for (let i = 0; i < re.length; i++) { const k = [0, 1, 2].map(q => P[i * 3 + q].toFixed(4)).join(); let id = ids.get(k); if (id === undefined) { ids.set(k, (id = pos.length / 3)); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } re[i] = id; }
  const F = new Float32Array(pos), J = MeshoptSimplifier.simplify(Uint32Array.from(I, i => re[i]), F, 3, tris * 3, 0.05)[0], N = new Float32Array(F.length), at = i => [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]], fn = [];
  for (let t = 0; t < J.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => at(J[t + k])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; fn.push(n[0]); for (let k = 0; k < 3; k++) n.forEach((v, q) => { N[J[t + k] * 3 + q] += v; }); }
  const op = [], on = [], ou = []; for (let t = 0; t < J.length; t++) { const i = J[t], side = fn[Math.floor(t / 3)] >= 0 ? 0 : 1, l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; op.push(...at(i)); on.push(N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l); ou.push(px(F[i * 3 + 2]) / W, (py(F[i * 3 + 1]) / H + side) / 2); }
  const B = doc.getRoot().listBuffers()[0], A = (t, a) => doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(B);
  p.setAttribute('POSITION', A('VEC3', op)).setAttribute('NORMAL', A('VEC3', on)).setAttribute('TEXCOORD_0', A('VEC2', ou)).setIndices(null);
  tex.setImage(new Uint8Array(await sharp(img, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: 90 }).toBuffer())).setMimeType('image/jpeg');
  await doc.transform(weld());
}
/** Tách tay quay khỏi thân máy, đổi sang mét và toạ độ của cán cần (đầu cần là +z), gốc tay quay nằm ở trục quay. */
function splitReel(doc) {
  const mesh = doc.getRoot().listMeshes()[0], p = mesh.listPrimitives()[0], P = p.getAttribute('POSITION'), I = p.getIndices().getArray(), par = Array.from({ length: P.getCount() }, (_, i) => i), at = i => P.getElement(i, []), f = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, seen = new Map();
  par.forEach((_, i) => { const k = at(i).map(v => v.toFixed(4)).join(); seen.has(k) ? (par[f(i)] = f(seen.get(k))) : seen.set(k, i); });
  for (let t = 0; t < I.length; t += 3) { par[f(I[t])] = f(I[t + 1]); par[f(I[t + 1])] = f(I[t + 2]); }
  const box = new Map(); for (const i of I) { const b = box.get(f(i)) ?? { lo: [9, 9, 9], hi: [-9, -9, -9] }; at(i).forEach((v, k) => { b.lo[k] = Math.min(b.lo[k], v); b.hi[k] = Math.max(b.hi[k], v); }); box.set(f(i), b); }
  const crank = i => { const b = box.get(f(i)); return b.lo[0] < -0.4 || (b.lo[0] < -0.15 && b.hi[0] < -0.11 && b.lo[2] > 0.3 && b.hi[0] > -0.2); }, A = [], B = [];
  for (let t = 0; t < I.length; t += 3) (crank(I[t]) ? A : B).push(I[t], I[t + 1], I[t + 2]);
  const K = 0.13, mk = (name, idx, o) => { const q = p.clone(), V = P.clone(), N = p.getAttribute('NORMAL').clone(); for (let i = 0; i < V.getCount(); i++) { const [x, y, z] = V.getElement(i, []), n = N.getElement(i, []); V.setElement(i, [-(x - o[0]) * K, (y - o[1]) * K, -(z - o[2]) * K]); N.setElement(i, [-n[0], n[1], -n[2]]); } q.setAttribute('POSITION', V).setAttribute('NORMAL', N).setIndices(p.getIndices().clone().setArray(new Uint32Array(idx))); doc.getRoot().getDefaultScene().addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(q))); };
  mk('reel_body', B, [0, 0.66, 0.36]); mk('reel_crank', A, [0, 0.02, 0.43]);
  doc.getRoot().listNodes().filter(n => n.getMesh() === mesh).forEach(n => n.dispose()); mesh.dispose(); doc.getRoot().listMaterials().forEach(m => m.setAlphaMode('OPAQUE'));
  console.log('tay quay', A.length / 3, 'thân', B.length / 3);
}
const each = (doc, fn) => { const done = new Set(); for (const p of prims(doc)) for (const s of ['POSITION', 'NORMAL']) { const a = p.getAttribute(s); if (a && !done.has(a)) { done.add(a); for (let i = 0; i < a.getCount(); i++) a.setElement(i, fn(a.getElement(i, []), s === 'NORMAL')); } } };
const bounds = doc => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; each(doc, (p, n) => { if (!n) p.forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); return p; }); return { lo, hi }; };

for (const [n, o] of Object.entries(M)) {
  if (only && !only.includes(n)) continue;
  const src = path.join(tmp, n, `${n}.glb`);
  if (!fs.existsSync(src)) {
    const r = await fetch(`https://api.sketchfab.com/v3/models/${o.uid}/download`, { headers: { Authorization: `Token ${process.env.SKETCHFAB_TOKEN}` } });
    if (!r.ok) { console.log(n, 'không tải được', r.status); continue; }
    fs.mkdirSync(path.dirname(src), { recursive: true });
    fs.writeFileSync(src, Buffer.from(await (await fetch((await r.json()).glb.url)).arrayBuffer()));
  }
  const doc = await io.read(src), t0 = count(doc);
  if (o.drop) doc.getRoot().listNodes().filter(x => o.drop.test(x.getName())).forEach(x => x.dispose());
  await doc.transform(metalRough());
  doc.getRoot().listExtensionsUsed().filter(e => e.extensionName === 'KHR_materials_unlit').forEach(e => e.dispose()); // unlit làm prune cắt mất pháp tuyến
  bake(doc);
  await doc.transform(prune(), dedup(), flatten(), join(), weld());
  if (o.above) { // chỉ giữ phần trên (bông sen không cuống)
    const { lo, hi } = bounds(doc), y0 = lo[1] + (hi[1] - lo[1]) * o.above;
    for (const p of prims(doc)) { const P = p.getAttribute('POSITION'), I = p.getIndices(), out = [], q = []; for (let i = 0; i < I.getCount(); i += 3) { const t = [0, 1, 2].map(k => I.getScalar(i + k)); if (t.every(v => P.getElement(v, q)[1] > y0)) out.push(...t); } I.setArray(new Uint32Array(out)); }
  }
  const t1 = count(doc);
  if (!o.scan && t1 > o.tris) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: o.tris / t1, error: 0.03 }));
  if (o.fish) {
    const rot = { '+z': p => p, '-z': ([x, y, z]) => [-x, y, -z], '+x': ([x, y, z]) => [-z, y, x], '-x': ([x, y, z]) => [z, y, -x] }[o.fish];
    each(doc, rot);
    const { lo, hi } = bounds(doc), L = hi[2] - lo[2], k = (1 + (o.bill ?? 0)) / L, cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2;
    each(doc, ([x, y, z], nrm) => nrm ? [x, y, z] : [(x - cx) * k, (y - cy) * k, (z - lo[2]) * k - 0.5]); // đuôi ở -0.5, mõm ở +0.5
  }
  if (o.reel) splitReel(doc);
  if (o.scan) await rescan(doc, o.tris);
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [o.tex, o.tex], quality: 88, slots: /^(?!.*(baseColor)).*$/ }));
  await doc.transform(textureCompress({ encoder: sharp, resize: [o.tex, o.tex], quality: 90, slots: /baseColor/ }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = path.join(root, 'public/assets/models/sketchfab', `${n}.glb`); await io.write(out, doc);
  const b = bounds(doc);
  console.log(n, Math.round(t0), '→', Math.round(count(doc)), (fs.statSync(out).size / 1e6).toFixed(2) + 'MB', 'vật liệu', doc.getRoot().listMaterials().map(m => `${m.getAlphaMode()}${m.getNormalTexture() ? '+n' : ''}`).join(','));
}
