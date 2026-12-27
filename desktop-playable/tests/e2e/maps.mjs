// Nạp đủ 100 bản đồ: chỗ đứng khô và không kẹt, có nước trong tầm ném, có cá, có bảo vệ, có đủ chỗ nấp, lối thoát đi tới được, hốc giấu, tuyến tuần thông, không lỗi. node tests/e2e/maps.mjs <phần 1..n> <n>
import { open } from './lib.mjs';
const { b, g, errors } = await open(), part = +(process.argv[2] ?? 1) - 1, n = +(process.argv[3] ?? 1);
const ids = await g.evaluate((p, n) => __g.maps.map(m => m.mapId).filter((_, i) => i % n === p), part, n); let bad = 0;
for (const id of ids) {
  const t0 = Date.now(), before = errors.length, r = await g.evaluate(async id => {
    const G = __g, W = G.world; G.guards.tick = () => {}; G.prog.state.settings.difficulty = 3; await G.loadMap(G.maps.find(m => m.mapId === id));
    const p = G.angler.root.position; let water = 0; for (let d = 2; d < 45; d++) if (W.sampleTerrainHeight(p.x, p.z + d) < -0.8) { water = d; break; }
    return { y: +p.y.toFixed(1), water, stuck: W.blocked(p.x, p.z, p.y), fish: G.fishSys.ambientFish.length, guards: G.guards.guards.length, close: W.layout.small ? 99 : Math.round(Math.min(...G.guards.guards.map(q => Math.hypot(q.root.position.x - p.x, q.root.position.z - p.z)))), small: W.layout.small, hides: W.layout.hides.length, near: W.layout.small || W.layout.hides.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 32), exits: W.layout.exits.filter(e => W.layout.small || W.nav.path(p.x, p.z, e.x, e.z)).length, stash: W.layout.stashes.length, zones: W.layout.zones.length, routes: W.layout.small || W.layout.routes.every(q => q.every((a, i) => i === 0 || W.nav.path(q[i - 1].x, q[i - 1].z, a.x, a.z))) };
  }, id);
  const why = [r.y < 0.05 && 'đứng dưới nước', !r.water && 'không có nước trong tầm ném', r.stuck && 'kẹt', r.fish < 5 && 'ít cá', r.guards < (r.small ? 2 : 10) && 'thiếu bảo vệ', r.close < 22 && 'bảo vệ đứng sát bến', r.hides < (r.small ? 2 : 8) && 'thiếu chỗ nấp', !r.near && 'gần bến không có chỗ nấp', r.exits < (r.small ? 1 : 3) && 'thiếu lối thoát', !r.small && r.stash < 2 && 'thiếu hốc giấu', !r.small && r.zones < 3 && 'thiếu khu', !r.routes && 'tuyến tuần bị cắt', errors.length > before && 'lỗi'].filter(Boolean);
  if (process.env.VERBOSE) console.log(id, Date.now() - t0, 'ms');
  if (why.length) { bad++; console.log(id, why.join(', '), JSON.stringify(r)); }
}
console.log(`${ids.length - bad}/${ids.length} bản đồ đạt`); await b.close(); process.exit(bad ? 1 : 0);
