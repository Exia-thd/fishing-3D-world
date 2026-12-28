// Bot rượt đuổi, chạy đúng đường nhập liệu của người chơi: con chạy thẳng phải hay bị tóm, con biết núp phải hay thoát.
// Đo ngày 2026-12-27, bị nhìn thẳng mặt ở 13 m: con biết núp thoát khoảng 56 % ở mức Dễ, 37 % Vừa, 21 % Khó, 0 % Ác mộng (nâng cấp hết: 3/7); con chạy thẳng ở mức Vừa bị tóm khoảng 87 %.
// Mỗi vùng chỉ chạy chục lượt nên rất nhiễu; ngưỡng ở cuối chỉ để bắt lúc hỏng hẳn, đừng dùng nó để cân độ khó.
// node tests/e2e/chase.mjs <vùng,vùng> <số lượt mỗi kiểu> [giờ] [mức khó 0–3] [full = đã nâng cấp hết]
import { open } from './lib.mjs';
const { b, g, errors } = await open(), list = (process.argv[2] ?? 'SEAsiaMekong').split(','), N = +(process.argv[3] ?? 12), hour = +(process.argv[4] ?? 21); let bad = 0;
for (const bio of list) {
  const r = await g.evaluate(async (bio, N, hour, diff, full) => {
    const G = __g, S = G.guards, A = G.angler, W = G.world, V = G.THREE.Vector3; G.prog.state.settings.relaxed = true; G.prog.state.penalty = ''; G.prog.state.settings.difficulty = diff; if (full) G.prog.state.perks = { chay: 5, ben: 5, em: 5, ao: 5, phoi: 5, balo: 5, tay: 5, tai: 3, mieng: 5 }; G.eco.timeOfDay = hour; await G.loadMap(G.maps.find(m => m.biomeId === bio || m.mapId === bio)); G.menus.show('pause');
    const dt = 1 / 30, out = {}, w0 = performance.now(), ft = G.fishSys.tick, wt = W.tick; G.fishSys.tick = () => {}; let k9 = 0; W.tick = (...a) => { if (k9++ % 15 === 0) wt.apply(W, a); }; let caught = 0, esc = 0, last = 0; const oc = S.onPlayerCaught, oe = S.onPlayerEscaped; S.onPlayerCaught = () => { caught++; }; S.onPlayerEscaped = s => { esc++; last = s; };
    let stuckMax = 0, cheat = 0, skip = 0;
    for (const [ki, kind] of ['thẳng', 'núp'].entries()) { const until = w0 + 17000 * (ki + 1);
      const res = { bị: 0, thoát: 0, hếtGiờ: 0, giây: [] }; out[kind] = res;
      for (let n = 0; n < N && performance.now() < until; n++) {
        G.eco.timeOfDay = hour; S.stand(0); S.wary = 0; S.drone.reset(0); S.boat.reset(0); A.resetPosition(); caught = esc = 0; G.keys.clear();
        // đứng cách một người gác 13 m, ngay trước mặt họ
        const gd = S.guards[n % S.guards.length], gp = gd.root.position; let spot = null;
        for (let k = 0; k < 60 && !spot; k++) { const a = Math.random() * 6.28, p = { x: gp.x + Math.sin(a) * 13, z: gp.z + Math.cos(a) * 13 }; if (W.nav.isOpen(p.x, p.z) && W.nav.path(gp.x, gp.z, p.x, p.z)) { const v = new V(p.x, W.sampleSurfaceWithRocks(p.x, p.z), p.z); if (W.lineOfSight(gp, v, 1.5)) { spot = v; gd.root.rotation.y = a; } } }
        if (!spot) continue; A.root.position.copy(spot); A.rodStashed = true; G.trip.begin(false); G.prog.state.basket = kind === 'núp' ? [{ speciesId: 'x', weightKg: 4, lengthCm: 60, morph: 'Normal', valueVnd: 200000 }] : [];
        let path = null, pi = 0, goal = null, t = 0, think = 0, chase = 0, used = false; const tried = new Set(), stuck = new Map();
        const run = to => { path = W.nav.path(A.root.position.x, A.root.position.z, to.x, to.z); pi = 1; goal = to; };
        for (; t < 170 && performance.now() < until + 3000; t += dt) {
          G.keys.clear(); G.pressed.clear(); if (S.globalState === 'Chase') chase += dt;
          if (kind === 'núp' && S.hunting && S.nearestGuardDistM < 7 && G.prog.state.basket.length) G.pressed.add('KeyZ'); // quẳng bao cá, đúng công cụ game cho
          if (S.hunting || S.alarmed) {
            const p = A.root.position;
            if (kind === 'thẳng') { if (!path || pi >= path.length) { const a = Math.atan2(p.x - gp.x, p.z - gp.z) + (Math.random() - .5), q = W.nav.nearest(p.x + Math.sin(a) * 60, p.z + Math.cos(a) * 60, 12); if (q >= 0) run(W.nav.at(q)); } }
            else if (A.hidden) { if (S.inspect) G.keys.add('Space'); }
            else if (A.isCrouching && W.layout.hides.some(h => h.kind === 'reed' && Math.hypot(h.x - p.x, h.z - p.z) < h.r * .6)) { if (S.inspect) G.keys.add('Space'); }
            else {
              if (path && (think += dt) > 1 && S.guards.some(q => { const x = q.root.position.x - p.x, z = q.root.position.z - p.z, d = Math.hypot(x, z), w = path[Math.min(pi, path.length - 1)], a = w.x - p.x, b = w.z - p.z; return d < 14 && d < Math.hypot(goal.x - p.x, goal.z - p.z) && (x * a + z * b) / (d * Math.hypot(a, b) + .01) > .6; })) { if (goal.h) tried.add(goal.h); path = null; goal = null; }
              if (!path || pi >= path.length) {
                if (goal && goal.h && Math.hypot(goal.x - p.x, goal.z - p.z) < 3) { const h = goal.h; tried.add(h); if (!S.seenNow && S.nearestGuardDistM > 6 && Math.hypot(S.intel.x - p.x, S.intel.z - p.z) > 5) { if (h.kind === 'reed') G.pressed.add('KeyC'); else G.pressed.add('KeyE'); } path = null; goal = null; }
                else { const near = S.guards.reduce((a, q) => Math.hypot(q.root.position.x - p.x, q.root.position.z - p.z) < Math.hypot(a.root.position.x - p.x, a.root.position.z - p.z) ? q : a).root.position;
                  const c = W.layout.hides.filter(h => !tried.has(h) && (() => { const ax = h.x - p.x, az = h.z - p.z, bx = near.x - p.x, bz = near.z - p.z; return (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) + .01) < .35; })()).map(h => ({ h, s: Math.hypot(h.x - p.x, h.z - p.z) - 1.1 * Math.hypot(h.x - near.x, h.z - near.z) + Math.abs(Math.hypot(h.x - p.x, h.z - p.z) - 35) * .5 })).sort((a, b) => a.s - b.s)[0]; if (c) run({ x: c.h.kind === 'reed' ? c.h.x : c.h.ax, z: c.h.kind === 'reed' ? c.h.z : c.h.az, h: c.h });
                  if (!c || !path) { tried.clear(); const a = Math.atan2(p.x - near.x, p.z - near.z) + (Math.random() - .5), q = W.nav.nearest(p.x + Math.sin(a) * 25, p.z + Math.cos(a) * 25, 12); if (q >= 0) run(W.nav.at(q)); } think = 0; }
              }
            }
            if (path && pi < path.length) { const q = path[pi]; if (Math.hypot(q.x - p.x, q.z - p.z) < 1) pi++; else { A.yaw = Math.atan2(q.x - p.x, q.z - p.z); G.keys.add('KeyW'); G.keys.add('ShiftLeft'); if (A.isCrouching) G.pressed.add('KeyC'); } }
          }
          const I0 = S.intel.x; const sensed = S.globalState;
          G.step(dt); if (sensed === 'Search' && S.intel.x !== I0 && !S.seenNow && S.globalState === 'Search') cheat++;
          for (const q of S.guards) { const m = q.speed > .5 ? 1 : 0, o = stuck.get(q) ?? { x: q.root.position.x, z: q.root.position.z, t: 0 }; if (m && Math.hypot(o.x - q.root.position.x, o.z - q.root.position.z) < .4) o.t += dt; else { o.t = 0; o.x = q.root.position.x; o.z = q.root.position.z; } stuckMax = Math.max(stuckMax, o.t); stuck.set(q, o); }
          if (![A.root.position.y, G.camera.position.x].every(Number.isFinite)) return { NaN: 1 };
          if (caught && kind === 'núp' && !used) { used = true; caught = 0; S.cooldown = 0; A.leaveHide(); G.trip.breakFree(3.8, 5); path = null; goal = null; } // người chơi được giằng ra một lần mỗi chuyến
          if (caught || esc || (t > 9 && !chase && !S.alarmed)) break;
        }
        if (!caught && !esc && !chase) { n--; if (++skip > 60) break; continue; } if (caught) { const w = A.hidden ? (S.guards.length ? "trongChỗNấp" : "") : A.isCrouching ? "trongLau" : "đangChạy"; (res.vì ??= {})[w] = (res.vì[w] ?? 0) + 1; } if (caught) res.bị++; else if (esc) res.thoát++; else res.hếtGiờ++; res.giây.push(Math.round(caught ? chase : last || t)); if (A.hidden) A.leaveHide();
      }
      res.giây.sort((a, b) => a - b); res.giữa = res.giây[res.giây.length >> 1]; res.giây = res.giây.join(' ');
    }
    S.onPlayerCaught = oc; S.onPlayerEscaped = oe; G.fishSys.tick = ft; W.tick = wt; S.stand(20); A.resetPosition(); G.menus.show('none'); return { ...out, kẹt: +stuckMax.toFixed(1), cheat };
  }, bio, N, hour, +(process.argv[5] ?? 1), process.argv[6] === 'full');
  const a = r['thẳng'], c = r['núp'], n1 = a.bị + a.thoát + a.hếtGiờ, n2 = c.bị + c.thoát + c.hếtGiờ, ok = !r.NaN && n1 > 2 && n2 > 2 && a.bị / n1 >= 0.2 && c.thoát / n2 >= 0.1 && r.kẹt < 5 && !r.cheat;
  if (!ok) bad++; console.log(ok ? 'ĐẠT ' : 'XEM ', bio, JSON.stringify(r));
}
await b.close(); process.exit(bad || errors.length ? 1 : 0);
