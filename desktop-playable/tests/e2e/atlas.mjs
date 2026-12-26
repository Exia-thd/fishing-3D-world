// Chụp một loạt bản đồ rồi ghép thành một tấm: node tests/e2e/atlas.mjs <ra.jpg> <từ> <đến> (hoặc <1,5,9> -) [giờ] [độ ngẩng]
import sharp from 'sharp';
import { open, sleep } from './lib.mjs';
const [out, a, z, hour, pitch] = process.argv.slice(2), { b, g, errors } = await open({ w: 960, h: 600 });
const nums = z === '-' ? a.split(',').map(Number) : Array.from({ length: +z - +a + 1 }, (_, i) => +a + i), ids = nums.map(n => 'MAP_' + String(n).padStart(3, '0')), W = 640, H = 400, C = 3, tiles = [];
await g.addStyleTag({ content: '#hud, .hud, #ui { visibility: hidden !important }' });
for (const [i, id] of ids.entries()) {
  const t0 = Date.now();
  const s = await g.evaluate(async (id, h, p) => { __g.guards.tick = () => {}; __g.eco.timeOfDay = h; await __g.loadMap(__g.maps.find(m => m.mapId === id)); return id; }, id, +(hour ?? 8.2), pitch);
  const load = Date.now() - t0; await sleep(700);
  const st = await g.evaluate(() => ({ fps: Math.round(__g.fps()), calls: __g.renderer.info.render.calls, tris: __g.renderer.info.render.triangles }));
  console.log(s, load + 'ms', JSON.stringify(st));
  const img = await sharp(await g.screenshot({ type: 'jpeg', quality: 85 })).resize(W, H).composite([{ input: Buffer.from(`<svg width="90" height="26"><rect width="90" height="26" fill="#000a"/><text x="8" y="19" font-size="16" fill="#fff" font-family="Arial">${id}</text></svg>`), left: 0, top: 0 }]).jpeg().toBuffer();
  tiles.push({ input: img, left: (i % C) * W, top: Math.floor(i / C) * H });
}
await b.close();
await sharp({ create: { width: C * W, height: Math.ceil(ids.length / C) * H, channels: 3, background: '#111' } }).composite(tiles).jpeg({ quality: 84 }).toFile(out);
process.exit(errors.length ? 1 : 0);
