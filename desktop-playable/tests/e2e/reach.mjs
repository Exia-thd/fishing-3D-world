// Đứng ở đâu thì người gác đuổi tới mà vẫn không tóm được: lội nước, sàn cao, xuồng.
import { open } from './lib.mjs';
const { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  const G = __g, S = G.guards, W = G.world, V = G.THREE.Vector3, out = {}, dt = 1 / 20; G.menus.show('pause');
  await G.loadMap(G.maps.find(m => m.mapId === 'MAP_001')); G.prog.state.settings.difficulty = 1; S.tune = G.prog.difficulty; const nav = W.nav, reach = nav.flood([nav.nearest(W.spawnPoint.x, W.spawnPoint.z)]), cells = [];
  for (let k = 0; k < reach.length; k++) if (reach[k] >= 0) cells.push(nav.at(k));
  const cg = S.onPlayerCaught; const pool = {};
  for (let i = 0; i < 60000; i++) { const c = cells[Math.floor(Math.random() * cells.length)], x = c.x + (Math.random() - .5) * 14, z = c.z + (Math.random() - .5) * 14, y = W.sampleSurfaceWithRocks(x, z); if (y > 3 || W.blocked(x, z, y)) continue; const k = y < -1.3 ? null : y < -.9 ? 'nước sâu 0,9-1,3' : y < -.4 ? 'nước 0,4-0,9' : y < 0 ? 'mép nước' : y - W.sampleTerrainHeight(x, z) > .3 ? 'đứng trên đá, cầu' : 'bờ'; if (k && (pool[k] ??= []).length < 12) pool[k].push(new V(x, y, z)); }
  for (const [k, l] of Object.entries(pool)) { const o = out[k] = { thử: l.length, tóm: 0, hụt: [] };
    for (const pos of l) { S.stand(0); S.cooldown = 0; let c = 0; S.onPlayerCaught = () => c++; const x = S.guards[0], n = nav.at(nav.nearest(pos.x, pos.z, 20) >= 0 ? nav.nearest(pos.x, pos.z, 20) : nav.nearest(W.spawnPoint.x, W.spawnPoint.z)); const all = S.guards; S.guards = [x]; x.root.position.set(n.x, W.sampleSurfaceWithRocks(n.x, n.z), n.z); x.mood = 'chase'; S.report(pos.x, pos.z, true); let min = 99, t = 0;
      const s = { pos, vel: { x: 0, z: 0 }, crouching: false, rodStashed: false, fishing: true, noiseM: 2, hidden: null, reeds: null, diving: false, swimming: false, boating: false, canopy: true, hush: false };
      for (; t < 20 && !c; t += dt) { S.tick(dt, s, 1, 0, 0, 0); S.drone.state = 'off'; min = Math.min(min, Math.hypot(x.root.position.x - pos.x, x.root.position.z - pos.z)); }
      S.guards = all; if (c) o.tóm++; else o.hụt.push(`${min.toFixed(1)}m y${pos.y.toFixed(1)}`); } }
  S.onPlayerCaught = cg; return out;
});
console.log(JSON.stringify(r)); await b.close(); const n = Object.values(r).reduce((a, o) => a + o.thử, 0), ok = n > 30 && Object.values(r).reduce((a, o) => a + o.tóm, 0) >= n * 0.93 && !errors.length; console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
