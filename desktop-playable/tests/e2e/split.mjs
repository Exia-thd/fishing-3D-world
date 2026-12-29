// Mọi khu câu và lối thoát phải đi bộ tới được từ chỗ xuất phát. Dùng: node tests/e2e/split.mjs [phần] [số phần]
import { open } from './lib.mjs';
const [part = 0, of = 1] = process.argv.slice(2).map(Number), { b, g } = await open(); let bad = 0, n = 0;
const ids = await g.evaluate(() => __g.maps.map(m => m.mapId));
for (const id of ids.filter((_, i) => i % of === part)) {
  const r = await g.evaluate(async id => {
    const G = __g, W = G.world; await G.loadMap(G.maps.find(m => m.mapId === id));
    const N = W.nav, d = N.flood([N.nearest(W.spawnPoint.x, W.spawnPoint.z)]), L = W.layout, ok = p => { for (let i = -6; i <= 6; i += 2) for (let j = -6; j <= 6; j += 2) { const k = N.idx(p.x + i, p.z + j); if (k >= 0 && d[k] >= 0) return true; } return false; }; // cầu tàu cao 0,7 m phải nhảy lên: tới được chân cầu là đủ
    return { small: L.small, exits: L.exits.length, cut: L.zones.filter(z => !ok(z)).map(z => `${z.name} (${z.x | 0},${z.z | 0})`) };
  }, id);
  n++; if (r.cut.length || (!r.small && r.exits < 3)) { bad++; console.log(id, 'lối thoát', r.exits, 'khu bị cắt:', r.cut.join('; ')); }
}
console.log(`${n} bản đồ, ${bad} hỏng`); console.log(bad ? 'HỎNG' : 'ĐẠT'); await b.close(); process.exit(bad ? 1 : 0);
