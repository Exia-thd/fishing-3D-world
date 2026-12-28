/** Tải mô hình + vật liệu CC0 từ Poly Haven, giảm đa giác rồi gói thành GLB.  node tools/assets/fetch-polyhaven.mjs [thư mục tạm] */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, simplify, weld, quantize, flatten, join, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const root = path.resolve(import.meta.dirname, '../..');
const tmp = path.resolve(process.argv[2] ?? path.join(root, 'node_modules/.cache/polyhaven'));
// tên: số tam giác mong muốn
const MODELS = {
  boulder_01: 5000, namaqualand_boulder_02: 5000, namaqualand_boulder_04: 4500, namaqualand_boulder_05: 4500, rock_07: 3500, rock_09: 3500,
  rock_moss_set_01: 9000, dead_tree_trunk: 6000, dead_tree_trunk_02: 6000, tree_stump_01: 4000, wooden_bucket_01: 2500,
  ocean_buoy: 5000, wooden_crate_02: 3000, plastic_crate_01: 5000, Barrel_01: 2682, lifebuoy: 3500
};
const TEX = ['leafy_grass', 'forest_leaves_02', 'brown_mud_leaves_01', 'brown_mud_03', 'coast_sand_01', 'aerial_beach_01', 'cliff_side', 'rock_face_03', 'marble_cliff_01', 'snow_02', 'concrete_floor_worn_001', 'gravel_ground_01', 'bark_brown_02', 'corrugated_iron_02', 'thatch_roof_angled', 'weathered_brown_planks'];
const api = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': 'asset-fetch/1.0' } })).json();
const get = async (url, file) => {
  if (fs.existsSync(file)) return;
  const r = await fetch(url, { headers: { 'User-Agent': 'asset-fetch/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
};
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const tris = (d) => d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);

async function model(id, want) {
  const f = await api(id), g = f.gltf['1k'].gltf, dir = path.join(tmp, id);
  const main = path.join(dir, `${id}.gltf`);
  await Promise.all([get(g.url, main), ...Object.entries(g.include).map(([p, x]) => get(x.url, path.join(dir, p)))]);
  const doc = await io.read(main), before = tris(doc);
  await doc.transform(dedup(), flatten(), join(), weld());
  if (before > want) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / before, error: 0.05 }));
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = path.join(root, 'public/assets/ph', `${id}.glb`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await io.write(out, doc);
  console.log(id, Math.round(before), '→', Math.round(tris(doc)), (fs.statSync(out).size / 1e6).toFixed(2) + 'MB');
}
async function texture(id) {
  const f = await api(id);
  const picks = [
    ['Diffuse', 'diff', '2k'],
    ['nor_gl', 'nor', '2k'],
    ['arm', 'arm', '1k']
  ];
  for (const [k, s, res] of picks) {
    const entry = f[k]?.[res]?.jpg ?? f[k]?.['1k']?.jpg;
    if (!entry?.url) continue;
    const out = path.join(root, 'public/assets/tex', `${id}_${s}.jpg`);
    // Nâng cấp từ bản 1k cũ lên 2k nếu dung lượng nhỏ bất thường
    if (res === '2k' && fs.existsSync(out) && fs.statSync(out).size < 1600000) {
      fs.unlinkSync(out);
    }
    await get(entry.url, out);
  }
}
const only = process.argv[3]?.split(','); // chỉ làm lại vài mô hình
const jobs = [...Object.entries(MODELS).filter(([k]) => !only || only.includes(k)).map(([k, v]) => () => model(k, v)), ...(only ? [] : TEX.map(t => () => texture(t)))];
await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = jobs.shift());) try { await j(); } catch (e) { console.log('LỖI', e.message); } }));
