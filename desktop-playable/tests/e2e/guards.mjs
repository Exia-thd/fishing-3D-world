// Bảo vệ: thấy → nghi → đuổi → bắt (phạt tiền, mất giỏ, về chỗ cũ); nấp thì cắt đuôi được; quay lưng thì không thấy.
import { open } from './lib.mjs';
const { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  const G = __g, S = G.guards, A = G.angler, st = G.prog.state, V = G.THREE.Vector3, out = [];
  G.eco.timeOfDay = 9; await G.loadMap(G.maps.find(m => m.biomeId === 'NorthAmericaTemperate')); G.menus.show('pause');
  st.cashVnd = 1500000; st.basket = [{ speciesId: 'x', weightKg: 1, lengthCm: 10, morph: 'Normal', valueVnd: 1 }];
  const N = S.guards.length, one = S.guards[0]; S.guards = [one]; const gp = one.root.position;
  const run = (sec, pos, crouch, fishing, until) => { let t = 0, max = 0; const seen = new Set(); for (; t < sec; t += 1 / 30) { S.tick(1 / 30, pos(), crouch, false, fishing, 0, 1, 0); max = Math.max(max, S.alertMeter01); seen.add(S.globalState); if (until?.()) break; } return { t: +t.toFixed(1), max: +max.toFixed(2), seen: [...seen] }; };
  const reset = () => { S.alertMeter01 = 0; S.wasChased = false; S.globalState = 'Patrol'; S.cooldown = 0; one.lookYaw = 0; };
  // chỗ trống trước mặt bảo vệ, nhìn thấy được
  const spot = d => { for (let a = 0; a < 6.28; a += 0.2) { const p = new V(gp.x + Math.sin(a) * d, 0, gp.z + Math.cos(a) * d); p.y = G.world.sampleSurfaceWithRocks(p.x, p.z); if (p.y > 0.2 && Math.abs(p.y - gp.y) < 1 && G.world.lineOfSight(gp, p, 1.5)) return { p, a }; } };
  let q = spot(7); reset(); one.root.rotation.y = q.a + Math.PI; one.wait = 99;
  out.push(['sau lưng, đứng yên 3 s', run(3, () => q.p, false, true)]);
  reset(); one.wait = 0; q = spot(7); one.root.rotation.y = q.a; let caught = 0; const oc = S.onPlayerCaught; S.onPlayerCaught = () => { caught++; oc(); };
  A.root.position.copy(q.p);
  out.push(['đứng câu trước mặt', run(25, () => q.p, false, true, () => caught), { caught, cash: st.cashVnd, basket: st.basket.length, backHome: A.root.position.distanceTo(q.p) > 1 }]);
  reset(); q = spot(7); one.root.rotation.y = q.a; let esc = 0; const oe = S.onPlayerEscaped; S.onPlayerEscaped = () => { esc++; oe(); };
  run(12, () => q.p, false, true, () => S.globalState === 'Chase'); const far = new V(gp.x + 60, 0, gp.z); out.push(['chạy xa', run(12, () => far, true, false, () => esc), { esc, cash: st.cashVnd }]);
  return { N, out };
});
console.log(JSON.stringify(r)); await b.close();
const [back, face, run] = r.out, ok = back[1].max < 0.3 && face[2].caught === 1 && face[2].cash === 1200000 && face[2].basket === 0 && face[2].backHome && face[1].seen.includes('Chase') && run[2].esc === 1 && !errors.length;
console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
