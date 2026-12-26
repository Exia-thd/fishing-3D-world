// Chụp mỗi vùng một tấm và đo FPS. Dùng: node tests/e2e/shots.mjs <thư mục ra> [vùng,vùng]
import { open, sleep } from './lib.mjs';
const out = process.argv[2], only = process.argv[3]?.split(',');
const { b, g } = await open({ uncapped: true });
const list = await g.evaluate(() => { const s = {}; for (const m of __g.maps) s[m.biomeId] ??= m.mapId; return s; });
for (const [biome, id] of Object.entries(list)) {
  if (only && !only.includes(biome)) continue;
  const t0 = Date.now();
  await g.evaluate(async id => { __g.guards.tick = () => {}; __g.prog.state.settings.autoRes = false; __g.eco.timeOfDay = 8.2; await __g.loadMap(__g.maps.find(m => m.mapId === id)); }, id);
  const load = Date.now() - t0;
  await sleep(1600);
  const s = await g.evaluate(() => ({ fps: __g.fps(), calls: __g.renderer.info.render.calls, tris: __g.renderer.info.render.triangles, tex: __g.renderer.info.memory.textures, geo: __g.renderer.info.memory.geometries }));
  await g.screenshot({ path: `${out}/${biome}.jpg`, type: 'jpeg', quality: 85 });
  console.log(biome, `nạp ${load}ms`, JSON.stringify(s));
}
await b.close();
