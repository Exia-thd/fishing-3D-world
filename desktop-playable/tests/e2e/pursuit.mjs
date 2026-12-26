// Drone và ca nô: soi trúng thì báo, có mái hoặc lặn thì không thấy, ca nô không lên cạn, tóm được người đang bơi. Có thư mục thì chụp hình.
import { open, sleep } from './lib.mjs';
const out = process.argv[2], { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  const G = __g, S = G.guards, W = G.world, V = G.THREE.Vector3, o = {}; G.prog.state.settings.relaxed = true; G.eco.timeOfDay = 22; G.menus.show('pause'); for (let i = 0; i < 20; i++) G.step(1 / 30);
  const D = S.drone, B = S.boat, base = p => ({ pos: p, vel: { x: 0, z: 0 }, crouching: false, rodStashed: true, fishing: false, noiseM: 0, hidden: null, reeds: null, diving: false, swimming: false, boating: false, canopy: false, hush: false });
  let rep = 0; const r0 = D.report, b0 = B.report; D.report = () => rep++; B.report = () => rep++;
  const under = (extra, night = 1) => { D.reset(0); D.launch(); D.pos.set(20, 18, -2); rep = 0; const p = new V(20, W.sampleSurfaceWithRocks(20, -2), -2); for (let t = 0; t < 2.4; t += 1 / 30) { p.x = D.pos.x; p.z = D.pos.z; D.tick(1 / 30, { ...base(p), ...extra }, 0, false, 3, night); } return rep; };
  const hide = W.layout.hides.find(h => h.roof), reed = W.layout.hides.find(h => h.kind === 'reed');
  o.đứngDướiĐèn = under({}) > 0; o.cóMái = under({ hidden: hide }) === 0; o.dướiTán = under({ canopy: true }) === 0; o.lặn = under({ diving: true, swimming: true }) === 0; o.lauBanĐêm = under({ reeds: reed, crouching: true }) > 0; o.lauBanNgày = under({ reeds: reed, crouching: true }, 0) === 0;
  D.reset(0); D.launch(); const far = base(new V(900, 0, 900)); let t = 0, xs = []; for (; t < 200 && D.flying; t += 1 / 30) { D.tick(1 / 30, far, 0, false, 3, 1); xs.push(D.pos.x); } o.hếtPinThìVề = t > 85 && t < 160; o.quétDọcBờ = Math.max(...xs) - Math.min(...xs) > 150;
  D.reset(0); D.launch(); for (let i = 0; i < 30; i++) D.tick(1 / 30, far, 0, false, 3, 1); D.tick(1 / 30, far, 0, false, 12, 1); o.gióLớnThìVề = D.state === 'home';
  B.reset(1); B.launch(new V(0, 0, 0)); let dry = 0, run = 0, px = B.pos.x, pz = B.pos.z; for (t = 0; t < 150; t += 1 / 30) { B.tick(1 / 30, far, null, 1); if (W.sampleTerrainHeight(B.pos.x, B.pos.z) > -0.7) dry++; run += Math.hypot(B.pos.x - px, B.pos.z - pz); px = B.pos.x; pz = B.pos.z; } o.caNôKhôngLênCạn = dry === 0; o.caNôĐiTuần = run > 300; o.quãng = Math.round(run);
  let caught = 0; const oc = S.onPlayerCaught; S.onPlayerCaught = by => { if (by === 'boat') caught++; }; S.cooldown = 0; const sw = W.waterNav.at(W.waterNav.nearest(B.pos.x + 40, B.pos.z, 20)), sp = { ...base(new V(sw.x, -1.45, sw.z)), swimming: true }; for (t = 0; t < 60 && !caught; t += 1 / 30) B.tick(1 / 30, sp, sw, 1); o.caNôTómNgườiBơi = caught > 0; o.sau = Math.round(t);
  S.onPlayerCaught = oc; D.report = r0; B.report = b0; return o;
});
console.log(JSON.stringify(r));
if (out) for (const h of [22, 10]) { await g.evaluate(h => { const G = __g, S = G.guards, W = G.world; document.getElementById('hud-root').style.visibility = 'hidden'; G.eco.timeOfDay = h; S.stand(99); S.drone.reset(0); S.drone.launch(); S.boat.reset(1); S.boat.launch(G.angler.root.position); G.angler.resetPosition(); S.drone.pos.set(7, 16, 3); S.boat.pos.set(-16, 0, 20); S.boat.yaw = 1.2; S.boat.lampYaw = 2.6; S.boat.path = []; for (let i = 0; i < 12; i++) G.step(1 / 60); const c = G.camera; c.position.set(-7, 3.2, -11); c.lookAt(-3, 4, 12); c.updateMatrixWorld(); for (let i = 0; i < 4; i++) G.draw(); }, h); await sleep(80); await g.evaluate(() => __g.draw()); await g.screenshot({ path: `${out}/p_${h}.jpg`, type: 'jpeg', quality: 88 }); }
await b.close(); const ok = Object.values(r).every(v => v !== false) && !errors.length; console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
