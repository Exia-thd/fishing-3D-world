/** Nén mọi ảnh sang KTX2 (GPU giữ nguyên dạng nén, tốn khoảng 1/4 VRAM): public/assets/{tex,ph,models} → public/assets/gpu.
 *  Ảnh màu dùng ETC1S (nhỏ), ảnh pháp tuyến dùng UASTC (giữ chi tiết). Chỉ làm lại file đã đổi.  node tools/assets/compress-textures.mjs */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fork } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { encodeToKTX2 } from 'ktx2-encoder';
import sharp from 'sharp';
import { SHIPPED } from './shipped.mjs';

const A = path.resolve(import.meta.dirname, '../../public/assets'), OUT = path.join(A, 'gpu');
const p2 = n => Math.max(4, 2 ** Math.round(Math.log2(n)));
const decode = flip => async buf => { const i = sharp(buf), m = await i.metadata(); const { data, info } = await (flip ? i.flip() : i).resize(p2(m.width), p2(m.height), { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
const encode = (buf, kind, flip = false) => encodeToKTX2(new Uint8Array(buf), {
  generateMipmap: true, isKTX2File: true, imageDecoder: decode(flip), isPerceptual: kind === 'color', isSetKTX2SRGBTransferFunc: kind === 'color',
  ...(kind === 'normal' ? { isUASTC: true, needSupercompression: true, uastcLDRQualityLevel: 1, isNormalMap: true } : { isUASTC: false, qualityLevel: 200, compressionLevel: 1 })
});
async function one(rel) {
  const src = path.join(A, rel), t = Date.now();
  if (rel.endsWith('.jpg')) { // ảnh lặp trên đất, tường: lật sẵn theo chiều dọc để toạ độ UV giữ như cũ
    const out = path.join(OUT, rel.replace('.jpg', '.ktx2')); fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, await encode(fs.readFileSync(src), rel.includes('_nor') ? 'normal' : 'color', true)); return [out, t];
  }
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(src);
  for (const x of doc.getRoot().listTextures()) {
    const slots = listTextureSlots(x), kind = slots.some(s => /normal/i.test(s)) ? 'normal' : slots.some(s => /baseColor|emissive|specularColor|diffuse/i.test(s)) ? 'color' : 'data';
    x.setImage(await encode(x.getImage(), kind)).setMimeType('image/ktx2');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  const out = path.join(OUT, rel); fs.mkdirSync(path.dirname(out), { recursive: true }); await io.write(out, doc); return [out, t];
}
if (process.send) process.on('message', async rel => { try { const [o, t] = await one(rel); process.send({ rel, a: fs.statSync(path.join(A, rel)).size, b: fs.statSync(o).size, ms: Date.now() - t }); } catch (e) { process.send({ rel, err: e.stack }); } });
else {
  const walk = d => fs.statSync(path.join(A, d)).isDirectory() ? fs.readdirSync(path.join(A, d)).flatMap(f => walk(`${d}/${f}`)) : [d];
  const todo = SHIPPED.flatMap(walk).filter(f => /\.(jpg|glb)$/.test(f)).filter(f => { const o = path.join(OUT, f.replace('.jpg', '.ktx2')); return !fs.existsSync(o) || fs.statSync(o).mtimeMs < fs.statSync(path.join(A, f)).mtimeMs; });
  let a = 0, b = 0, bad = 0; const n = Math.min(todo.length, Math.max(1, Math.min(6, os.cpus().length - 2)));
  // wasm in rất nhiều nhật ký, nên worker chạy im lặng
  await Promise.all(Array.from({ length: n }, () => new Promise(done => {
    const w = fork(import.meta.filename, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }), next = () => { const f = todo.shift(); f ? w.send(f) : (w.disconnect(), w.kill(), done()); };
    w.on('message', m => { if (m.err) { bad++; console.log('LỖI', m.rel, m.err); } else { a += m.a; b += m.b; console.log(m.rel, (m.a / 1e6).toFixed(2), '→', (m.b / 1e6).toFixed(2), 'MB', m.ms + 'ms'); } next(); }); next();
  })));
  console.log(`xong ${(a / 1e6).toFixed(1)} → ${(b / 1e6).toFixed(1)} MB, lỗi ${bad}`); process.exit(bad ? 1 : 0);
}
