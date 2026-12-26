// In bố cục trốn chạy của mỗi vùng: node tests/e2e/layout.mjs [mã,mã] [thư mục ảnh]
import { open, sleep } from './lib.mjs';
const { b, g } = await open({ play: false }), only = process.argv[2]?.split(','), out = process.argv[3];
const list = await g.evaluate(() => { const s = {}; for (const m of __g.maps) s[m.biomeId] ??= m.mapId; return s; });
for (const [biome, id] of Object.entries(list)) {
  if (only?.[0] && !only.includes(biome)) continue;
  const r = await g.evaluate(async id => {
    const G = __g, t0 = performance.now(); G.guards.tick = () => {}; G.eco.timeOfDay = 9; await G.loadMap(G.maps.find(m => m.mapId === id)); const ms = Math.round(performance.now() - t0), W = G.world, L = W.layout, S = W.spawnPoint;
    const len = r => { let s = 0; for (let i = 0; i < r.length; i++) { const p = W.nav.path(r[i].x, r[i].z, r[(i + 1) % r.length].x, r[(i + 1) % r.length].z); if (!p) return -1; for (let j = 1; j < p.length; j++) s += Math.hypot(p[j].x - p[j - 1].x, p[j].z - p[j - 1].z); } return Math.round(s); };
    const kinds = {}; for (const h of L.hides) kinds[h.kind] = (kinds[h.kind] ?? 0) + 1;
    return { ms, zones: L.zones.map(z => `${z.name} ${Math.round(Math.hypot(z.x - S.x, z.z - S.z))}m`), hides: kinds, exits: L.exits.map(e => { const p = W.nav.path(S.x, S.z, e.x, e.z); let s = 0; if (p) for (let j = 1; j < p.length; j++) s += Math.hypot(p[j].x - p[j - 1].x, p[j].z - p[j - 1].z); return `${e.kind} ${p ? Math.round(s) : 'KHÔNG TỚI'}m`; }), stash: L.stashes.length, routes: L.routes.map(len), boats: L.boats.length, tower: !!L.tower, obst: W.obstacles.length, walk: W.nav.open.reduce((a, v) => a + v, 0) * W.nav.cell ** 2 };
  }, id);
  console.log(biome, JSON.stringify(r));
  if (out) for (const [n, h] of [['bay', 70], ['dat', 0]]) {
    await g.evaluate(h => { const G = __g; G.menus.show('pause'); document.getElementById('hud-root').style.visibility = 'hidden'; const S = G.world.spawnPoint, c = G.camera, z = G.world.layout.zones; G.angler.root.position.copy(S); for (let i = 0; i < 3; i++) G.step(1 / 60); if (h) { c.position.set(S.x - 10, h, S.z - 85); c.lookAt(S.x, 0, S.z + 45); } else { const q = z[Math.min(2, z.length - 1)], y = G.world.sampleSurfaceWithRocks(q.x, q.z - 14); c.position.set(q.x - 9, Math.max(y, 0) + 4.5, q.z - 16); c.lookAt(q.x, 1, q.z + 6); } c.updateMatrixWorld(); for (let i = 0; i < 2; i++) G.draw(); }, h);
    await sleep(60); await g.evaluate(() => { __g.draw(); }); await g.screenshot({ path: `${out}/${biome}_${n}.jpg`, type: 'jpeg', quality: 82 });
  }
  await g.evaluate(() => { __g.menus.show('none'); });
}
await b.close(); process.exit(0);
