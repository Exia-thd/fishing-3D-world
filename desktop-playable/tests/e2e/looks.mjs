// Chụp nhiều cảnh × giờ rồi ghép một tấm: node tests/e2e/looks.mjs <ra.jpg> "MAP_001@8.2,MAP_001@17.7,..." [js chạy trước khi chụp]
import sharp from 'sharp';
import { open, sleep } from './lib.mjs';
const [out, list, js] = process.argv.slice(2), { b, g, errors } = await open(), tiles = [], W = 740, H = 450; let i = 0;
for (const it of list.split(',')) {
  const [id, h] = it.split('@');
  await g.evaluate(async (id, h, js) => { __g.guards.tick = () => {}; __g.eco.timeOfDay = h; await __g.loadMap(__g.maps.find(m => m.mapId === id || m.biomeId === id)); if (js) await eval(`(async () => { ${js} })()`); }, id, +h, js);
  await sleep(1000);
  console.log(it, await g.evaluate(() => JSON.stringify({ fps: __g.fps(), calls: __g.renderer.info.render.calls, tris: __g.renderer.info.render.triangles })));
  tiles.push({ input: await sharp(await g.screenshot({ type: 'jpeg', quality: 90 })).resize(W, H).toBuffer(), left: (i % 2) * W, top: (i >> 1) * H }); i++;
}
await b.close();
await sharp({ create: { width: W * 2, height: H * Math.ceil(i / 2), channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 86 }).toFile(out);
process.exit(errors.length ? 1 : 0);
