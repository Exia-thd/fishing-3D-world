// Giác quan của người gác: thấy trước mặt chứ không thấy sau lưng, nhận ra nhanh khi gần, nghe tiếng thì đi coi, bộ đàm trễ 3 giây, lục chỗ nấp thì nín thở được, chui vào trước mắt họ thì lộ.
import { open } from './lib.mjs';
const { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  const G = __g, S = G.guards, A = G.angler, W = G.world, V = G.THREE.Vector3, o = {}, dt = 1 / 30; G.prog.state.settings.relaxed = true; G.eco.timeOfDay = 9; await G.loadMap(G.maps.find(m => m.biomeId === 'NorthAmericaTemperate')); G.menus.show('pause');
  let caught = 0, esc = 0; const oc = S.onPlayerCaught, oe = S.onPlayerEscaped; S.onPlayerCaught = () => { caught++; }; S.onPlayerEscaped = () => { esc++; };
  const all = S.guards, one = all[0], gp = one.root.position, far = new V(0, 0, 9999);
  const at = (p, x = {}) => ({ pos: p, vel: { x: 0, z: 0 }, crouching: false, rodStashed: true, fishing: false, noiseM: 0, hidden: null, reeds: null, diving: false, swimming: false, boating: false, canopy: true, hush: false, ...x });
  const reset = () => { S.stand(0); S.cooldown = 0; S.drone.enabled = false; S.drone.state = 'off'; S.boat.loop = []; S.boat.active = false; caught = esc = 0; for (const q of S.guards) { q.lookYaw = 0; q.stun = 0; } };
  const run = (sec, s, until) => { let t = 0; for (; t < sec; t += dt) { S.tick(dt, s, 1, 0, 0, 0); if (until?.()) break; } return +t.toFixed(2); };
  const spot = d => { for (let k = 0; k < 400; k++) { const a = Math.random() * 6.28, p = new V(gp.x + Math.sin(a) * d, 0, gp.z + Math.cos(a) * d); p.y = W.sampleSurfaceWithRocks(p.x, p.z); if (W.nav.isOpen(p.x, p.z) && W.nav.clear(gp.x, gp.z, p.x, p.z) && W.lineOfSight(gp, p, 0.75)) return { p, a }; } throw 'không có chỗ ' + d; };
  S.guards = [one];
  let q = spot(8); reset(); one.root.rotation.y = q.a + Math.PI; one.wait = 99; run(2.5, at(q.p)); o.sauLưngKhôngThấy = S.globalState === 'Patrol' && one.aware === 0;
  const face = d => { q = spot(d); reset(); one.root.rotation.y = q.a; one.wait = 99; return run(8, at(q.p), () => S.globalState === 'Chase'); };
  const gần = face(4), xa = face(20); o.gầnNhậnRaNhanh = gần < 1.1; o.xaNhậnRaChậm = xa > 1.3 && xa < 5; o.giây = [gần, xa];
  q = spot(4); reset(); one.root.rotation.y = q.a; one.wait = 99; run(30, at(q.p), () => caught); o.đứngYênThìBịTóm = caught === 1;
  // tiếng động: đi coi, không báo động
  q = spot(12); reset(); one.root.rotation.y = q.a + Math.PI; one.wait = 99; S.noise(q.p.x, q.p.z, 15); run(9, at(far), () => Math.hypot(gp.x - q.p.x, gp.z - q.p.z) < 2.2); o.nghềTiếngThìĐiCoi = Math.hypot(gp.x - q.p.x, gp.z - q.p.z) < 2.5 && S.globalState === 'Suspicious'; run(8, at(far)); o.coiXongThìThôi = one.mood === 'patrol'; reset(); one.wait = 99; o.xaKhôngNghe = S.noise(gp.x + 40, gp.z, 15) === 0;
  // bộ đàm trễ: người thứ hai chưa đuổi ngay
  S.guards = all.slice(0, 2); reset(); q = spot(10); one.root.rotation.y = q.a; one.wait = 99; all[1].root.position.set(...(() => { const h = W.layout.routes.flat().sort((a, b) => Math.hypot(b.x - q.p.x, b.z - q.p.z) - Math.hypot(a.x - q.p.x, a.z - q.p.z))[0]; return [h.x, W.sampleSurfaceWithRocks(h.x, h.z), h.z]; })()); run(8, at(q.p), () => S.globalState === 'Chase'); const m0 = all[1].mood; S.cooldown = 99; let radio = 0; S.onRadio = () => radio++; run(3.6, at(q.p), () => caught); o.bộĐàmTrễ = m0 !== 'chase' && radio === 1 && all[1].mood === 'chase';
  // mất dấu thì lục, không ai biết chỗ thật
  S.guards = [one]; reset(); q = spot(10); one.root.rotation.y = q.a; one.wait = 99; run(8, at(q.p), () => S.globalState === 'Chase'); let peek = 0; const ghost = at(far); Object.defineProperty(ghost, 'pos', { get: () => { peek++; return far; } }); run(14, ghost, () => S.globalState === 'Search'); o.mấtDấuThìLụcSoát = S.globalState === 'Search'; run(60, ghost, () => esc); o.lụcXongThìBỏCuộc = esc === 1 && S.globalState === 'Wary';
  // lục đúng chỗ mình nấp
  const h = W.layout.hides.find(x => x.roof), poke = (hush, burned) => { reset(); S.globalState = 'Search'; S.searchT = 40; S.intel = { x: h.x, z: h.z, vx: 0, vz: 0, age: 10, radio: 0 }; gp.set(h.ax, W.sampleSurfaceWithRocks(h.ax, h.az), h.az); S.burned = burned ? h : null; one.mood = 'search'; one.todo = [{ p: { x: h.ax, z: h.az }, hide: h }]; one.fails = 0; let ins = 0; const s = at(new V(h.x, h.y, h.z), { hidden: h, crouching: true, hush }); run(3.2, s, () => { if (S.inspect) ins++; return caught; }); return { ins: ins > 0, caught }; };
  const p1 = poke(true, false), p2 = poke(false, false), p3 = poke(true, true); o.nínThởThìQua = p1.ins && !p1.caught; o.cựaQuậyThìLộ = p2.caught === 1; o.thấyChuiVàoThìLộ = p3.caught === 1;
  S.guards = all; S.onPlayerCaught = oc; S.onPlayerEscaped = oe; S.stand(20); return o;
});
console.log(JSON.stringify(r)); await b.close(); const ok = Object.values(r).every(v => v !== false) && !errors.length; console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
