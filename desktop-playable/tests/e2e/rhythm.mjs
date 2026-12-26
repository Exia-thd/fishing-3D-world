// Rê đúng nhịp phải ăn hẳn giật loạn, để yên vẫn có cá: node tests/e2e/rhythm.mjs
import { open } from './lib.mjs';
const { b, g, errors } = await open(), R = {};
for (const style of ['spam', 'idle', 'smart']) {
R[style] = await g.evaluate(async (style, T) => {
  const G = __g, P = G.physics, m = G.mouse; G.guards.tick = () => {}; G.eco.timeOfDay = 6.5; G.menus.show('pause');
  G.prog.state.coach = { refuse: 99 };
  const o = { style, bites: 0, wait: [], refuse: {}, follow: 0 }; const rf = G.fishSys.onRefuse; G.fishSys.onRefuse = (w, k) => { o.refuse[w] = (o.refuse[w] ?? 0) + 1; }; G.fishSys.onFollow = () => o.follow++;
  let castAt = 0, prev = '', wet = 0, t = 0, tw = 0, dt = 1 / 30, idleSince = 0; const w0 = performance.now();
  P.resetToIdle(); P.equipSlot(0);
  for (; t < T && performance.now() - w0 < 13000; t += dt) {
    const ph = P.phase; G.eco.timeOfDay = 6.5;
    if (ph === 'Idle') { m.lmbHeld = false; if (t - castAt > 1) { m.lmbDown = m.lmbHeld = true; castAt = t; } }
    else if (ph === 'ChargingCast') { m.lmbHeld = true; if (P.castCharge01 > 0.6) { m.lmbHeld = false; m.lmbUp = true; } }
    else if (ph === 'LureInWater') {
      if (prev !== ph) { wet = t; tw = t; } o.wetSec = (o.wetSec ?? 0) + dt; const k = t - wet; m.lmbHeld = false;
      const want = style !== 'smart' ? style : G.fishSys.following ? G.fishSys.heroRhythm : 'stopgo';
      if (want === 'spam') { if (t - tw > 0.25) { tw = t; m.rmbDown = true; } }
      else if (want === 'steady') m.lmbHeld = true;
      else if (want === 'stopgo') m.lmbHeld = k % 2.4 < 1.1;
      else if (want === 'hop') { if (t - tw > 2.1) { tw = t; m.rmbDown = true; } }
      else if (want === 'pop') { if (t - tw > 1.3) { tw = t; m.rmbDown = true; } }
      if (k > 60) P.resetToIdle();
    } else if (ph === 'BiteWindow') { o.bites++; o.wait.push(Math.round(t - wet)); P.resetToIdle(); castAt = t; }
    else if (ph === 'FishHooked') P.resetToIdle();
    prev = ph; G.step(dt);
  }
  o.t = Math.round(t); o.perWetMin = +(o.bites / (o.wetSec / 60)).toFixed(2); o.wait.sort((a, b) => a - b); o.med = o.wait[o.wait.length >> 1]; delete o.wait; G.fishSys.onRefuse = rf; P.resetToIdle(); return o;
}, style, 900); console.log(JSON.stringify(R[style]));
}
const ok = R.smart.perWetMin >= 1.4 * Math.max(R.spam.perWetMin, R.idle.perWetMin) && R.idle.bites > 0 && R.idle.med < 45 && !errors.length;
console.log(ok ? 'ĐẠT' : 'HỎNG'); await b.close(); process.exit(ok ? 0 : 1);
