// Tẩu thoát: leo lên xe, đếm ngược, đoạn phim chạy thoát, tổng kết, rồi mới mở hồ mới. Dùng: node tests/e2e/escape.mjs [thư mục ảnh]
import { open, sleep } from './lib.mjs';
const { b, g, errors } = await open(), D = process.argv[2]; let bad = 0; const ok = (c, m) => { console.log(c ? 'đạt' : 'HỎNG', m); if (!c) bad++; };
const ev = (f, ...a) => g.evaluate(f, ...a), shot = n => D && g.screenshot({ path: `${D}/esc-${n}.jpg`, type: 'jpeg', quality: 85 }), until = (f, ms = 15000) => g.waitForFunction(f, { timeout: ms, polling: 30 }).then(() => true, () => false);
const E = on => ev(on => { if (on) __g.keys.add('KeyE'); else __g.keys.delete('KeyE'); }, on), at = () => ev(() => ({ t: __g.trip.exitT, bike: !!__g.angler.bike, p: __g.angler.root.position.toArray(), txt: __g.trip.prompt?.text ?? '' }));
await ev(async () => { const G = __g; G.eco.timeOfDay = 21; G.prog.state.clock = 21; await G.loadMap(G.maps.find(m => m.mapId === 'MAP_102')); const gt = G.guards.tick.bind(G.guards); G.see = null; G.guards.tick = (...a) => { if (G.see === null) { G.guards.seenNow = false; G.guards.nearestGuardDistM = 99; } else { G.guards.seenNow = true; G.guards.nearestGuardDistM = G.see; } };
  G.go = kind => { const e = G.world.layout.exits.find(q => q.kind === kind); if (!e) return null; const x = e.x + 0.9, z = e.z + 0.9; G.angler.root.position.set(x, G.world.sampleSurfaceWithRocks(x, z), z); if (e.bike) { G.angler.yaw = e.bike.ry + 2.4; G.angler.pitch = 0.12; } const s = G.prog.state; s.basket = [['a', 3.8, 627000], ['b', 1.2, 150000]].map(([, w, v], i) => ({ speciesId: G.species[i].id, weightKg: w, lengthCm: 60, morph: 'Normal', valueVnd: v })); return e.name; }; });
// 1. Leo xe và đếm ngược
await ev(() => __g.go('moto')); await sleep(500); const p0 = (await at()).p; await shot('0-dung');
await E(true); await sleep(1100); const a = await at(); await shot('1-xe'); ok(a.bike && a.t > 0.5 && /nổ máy/.test(a.txt), `giữ E là lên xe, nổ máy: ${a.txt}`);
await ev(() => { __g.see = 5; }); await sleep(150); const c0 = await at(); await sleep(500); const c = await at(); ok(Math.abs(c.t - c0.t) < 0.02 && /áp sát/.test(c.txt), 'người gác áp sát thì đứng đếm, không mất công');
await ev(() => { __g.see = 25; }); await sleep(100); const d0 = await at(); await sleep(400); const d = await at(); ok(d.t > d0.t + 0.1 && d.t < d0.t + 0.35, `bị thấy từ xa vẫn đếm, chậm nửa: ${d.txt}`);
await E(false); await sleep(250); const e = await at(); ok(!e.bike && e.t > 0.4 && Math.hypot(e.p[0] - p0[0], e.p[2] - p0[2]) < 0.05, 'buông tay thì xuống xe đúng chỗ, còn giữ một phần');
// 2. Thoát khi đang bị đuổi, vừa lên cấp
const before = await ev(() => { const G = __g, s = G.prog.state; G.see = null; s.mapLevel = 1; s.openedMaps = []; s.level = 4; s.visitedMaps = ['MAP_102']; s.settings.freeRoam = false; G.guards.globalState = 'Chase'; G.trip.spotted = true; G.trip.log.chases = 2; G.trip.longest = 41; return { cash: s.cashVnd, open: G.maps.filter(m => G.prog.canVisit(m, G.maps)).length, wait: G.prog.waitingMaps(G.maps).length }; });
ok(before.wait > 0, `lên cấp 4 mà chưa thoát: ${before.wait} hồ còn khoá`);
await E(true); ok(await until(() => __g.ride.isOpen), 'hết giờ thì chiếu đoạn chạy thoát'); const t0 = Date.now(); ok(await ev(c => __g.prog.state.cashVnd > c, before.cash), 'tiền đã ghi trước khi chiếu'); ok(!(await ev(() => __g.hudPanel ?? document.querySelector('#h-panel.on'))), 'chưa hiện bảng nào');
for (const [n, ms] of [['2a', 900], ['2b', 1500], ['2c', 2300]]) { await sleep(ms); await shot(n); }
ok(await until(() => document.querySelector('#h-panel.on')), 'xong phim thì ra tổng kết'); console.log('phim dài', Date.now() - t0, 'ms, khựng', JSON.stringify(await ev(() => __g.ride.gaps))); await sleep(500); await shot('3-tongket');
const s1 = await ev(() => document.querySelector('#h-panel').innerText); console.log(s1); ok(/Tổng kết bữa câu/.test(s1) && /hồ mới mở/i.test(s1), 'tổng kết có nút xem hồ mới');
await g.keyboard.press('Digit1'); await sleep(300); const s2 = await ev(() => document.querySelector('#h-panel.on')?.innerText ?? ''); console.log(s2); await shot('4-moho'); ok(/Mở khoá/i.test(s2), 'sau tổng kết mới tới mở khoá hồ');
ok(await ev(n => __g.maps.filter(m => __g.prog.canVisit(m, __g.maps)).length === n, before.open + 1), 'bị rượt mà thoát: mở đúng 1 hồ');
await g.keyboard.press('Digit3'); await sleep(400); const f = await at(); ok(!(await ev(() => !!document.querySelector('#h-panel.on') || __g.menus.open)) && Math.hypot(f.p[0] - p0[0], f.p[2] - p0[2]) < 0.05, 'chọn ở lại thì đứng nguyên chỗ');
// 3. Ba lối kia, không bị đuổi; bỏ qua bằng Space
for (const k of ['boat', 'path', 'duct']) {
  const name = await ev(k => __g.go(k), k); if (!name) { console.log('không có lối', k); continue; } if (k !== 'path') await ev(() => { __g.guards.globalState = 'Chase'; });
  await sleep(200); await E(true); ok(await until(() => __g.ride.isOpen), name); await sleep(700); await shot(`5-${k}-a`); await sleep(1300); await shot(`5-${k}-b`); await g.keyboard.press('Space'); ok(await until(() => document.querySelector('#h-panel.on'), 1500), 'Space bỏ qua'); await sleep(450); if (k === 'boat') await shot('6-tongket'); await g.keyboard.press('Digit1'); await sleep(200); if (await ev(() => !!document.querySelector('#h-panel.on'))) { await g.keyboard.press('Digit3'); await sleep(200); }
}
// 4. Đi thẳng tới hồ vừa mở
await ev(() => { const s = __g.prog.state; s.openedMaps = []; s.visitedMaps = ['MAP_102']; __g.go('moto'); }); await E(true); await until(() => __g.ride.isOpen); await g.keyboard.press('Space'); await until(() => document.querySelector('#h-panel.on')); ok(await ev(() => __g.prog.state.openedMaps.length === 2), 'không bị ai thấy: mở 2 hồ'); await g.keyboard.press('Digit1'); await sleep(200); await shot('7-moho2'); await g.keyboard.press('Digit1');
ok(await until(() => __g.ride.isOpen && !__g.ride.escape, 3000), 'chạy xe tới hồ mới'); ok(await until(() => __g.ready() && !__g.ride.isOpen, 40000) && await ev(() => __g.prog.state.lastMapId !== 'MAP_102' && !__g.angler.bike), 'tới nơi');
console.log(bad || errors.length ? 'HỎNG' : 'ĐẠT', errors); await b.close(); process.exit(bad || errors.length ? 1 : 0);
