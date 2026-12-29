// Bán cá ở lối thoát: đứng nguyên chỗ, không tải lại map, tiền ghi ở thẻ cá, giỏ và bảng phải khớp số tiền thật nhận. Dùng: node tests/e2e/sell.mjs [thư mục ảnh]
import { open, sleep } from './lib.mjs';
const { b, g, errors } = await open(), D = process.argv[2]; let bad = 0; const ok = (c, m) => { console.log(c ? 'đạt' : 'HỎNG', m); if (!c) bad++; };
const num = s => +String(s).replace(/\D/g, '');
for (const [diff, seen] of [[0, false], [2, true]]) {
  const before = await g.evaluate(async (diff, seen) => {
    const G = __g, s = G.prog.state; G.eco.timeOfDay = 21; s.clock = 21; const m = G.maps.find(q => q.mapId === 'MAP_102'); s.basket = []; s.settings.difficulty = diff; s.night.active = true; s.night.quota = 1e6; s.night.delivered = 467200; delete s.heat.MAP_102;
    await G.loadMap(m); s.basket.push({ speciesId: 'x', weightKg: 3.8, lengthCm: 60, morph: 'Normal', valueVnd: 627000 });
    const e = G.world.layout.exits.find((q, i) => q.kind !== 'boat' && i !== G.guards.watchedExit), p = G.angler.root.position; p.set(e.x + 1, G.world.sampleSurfaceWithRocks(e.x + 1, e.z), e.z); G.angler.yaw = 1; G.trip.spotted = seen; window.__loads = 0; const o = G.world.buildForMap.bind(G.world); G.world.buildForMap = (...a) => { __loads++; return o(...a); };
    return { cash: s.cashVnd, n: G.guards.guards.length };
  }, diff, seen);
  await sleep(600);
  const bag = await g.evaluate(() => document.getElementById('h-basket').textContent); if (D) await g.screenshot({ path: `${D}/sell-a${diff}.png` });
  const pos = await g.evaluate(() => { __g.keys.add('KeyE'); return __g.angler.root.position.toArray(); });
  await g.waitForFunction(() => document.getElementById('h-panel').classList.contains('on'), { timeout: 15000 }); await sleep(300); if (D) await g.screenshot({ path: `${D}/sell-b${diff}.png` });
  const r = await g.evaluate(() => ({ body: [...document.querySelectorAll('#h-panel li')].map(q => q.textContent), cash: __g.prog.state.cashVnd, hud: document.getElementById('h-cash').textContent, quota: document.getElementById('h-quota-v').textContent }));
  console.log(diff, bag, JSON.stringify(r)); const got = r.cash - before.cash;
  ok(num(bag.split('được')[1]) === got, `giỏ ghi đúng tiền nhận ${got}`); ok(r.body[0].replace(/\D/g, '').includes(String(got)), 'bảng ghi đúng'); ok(num(r.hud) === r.cash, 'tiền góc màn hình đã cập nhật'); ok(r.quota.startsWith(((467200 + got) / 1000).toFixed(0)), 'thanh chỉ tiêu đã cập nhật');
  await g.click('#h-panel [data-i="0"]'); await sleep(2500);
  const a = await g.evaluate(p => { const q = __g.angler.root.position, d = v => Math.hypot(v.x - q.x, v.z - q.z), W = __g.guards.watchedExit, e = __g.world.layout.exits[W]; return { move: Math.hypot(q.x - p[0], q.z - p[2]), loads: __loads, ride: __g.ride.isOpen, n: __g.guards.guards.length, near: Math.min(...__g.guards.guards.map(k => d(k.root.position))), watch: e ? d(e) : 99, heat: __g.prog.heatOf('MAP_102'), state: __g.guards.globalState }; }, pos);
  console.log(JSON.stringify(a)); ok(a.move < 0.5, 'đứng nguyên chỗ'); ok(a.loads === 0 && !a.ride, 'không tải lại map'); ok(a.near > 15, 'không có người gác sát bên'); ok(a.heat === (seen ? 1 : 0) && a.watch > 20 && a.state === 'Patrol', 'độ nóng và người canh đúng');
}
const t = await g.evaluate(() => { const c = document.getElementById('h-mini'), d = c.getContext('2d').getImageData(132, 40, 1, 1).data; return { on: c.classList.contains('on'), px: [...d] }; }); ok(t.on && t.px[3] === 255, 'bản đồ tròn có hình');
console.log(bad || errors.length ? 'HỎNG' : 'ĐẠT', errors); await b.close(); process.exit(bad || errors.length ? 1 : 0);
