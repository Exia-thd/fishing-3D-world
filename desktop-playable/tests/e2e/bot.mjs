// Bot tự câu bằng đúng đường nhập liệu của người chơi, chạy nhanh hơn thời gian thực, không mớm cá.
// node tests/e2e/bot.mjs [vùng,vùng] [giây mô phỏng mỗi vùng]
import { open } from './lib.mjs';
const { b, g, errors } = await open(), only = process.argv[2]?.split(','), T = +(process.argv[3] ?? 300);
const biomes = await g.evaluate(() => [...new Set(__g.maps.map(m => m.biomeId))]); let bad = 0;
for (const bio of only ?? biomes) {
  const r = await g.evaluate(async (bio, T) => {
    const G = __g, P = G.physics, m = G.mouse; G.guards.tick = () => {}; G.eco.timeOfDay = 6.5; await G.loadMap(G.maps.find(q => q.biomeId === bio));
    G.menus.show('pause'); // dừng vòng vẽ, bot tự bước
    const o = { casts: 0, onLand: 0, bites: [], hooked: 0, landed: [], lost: [], fight: [], stuck: 0 }; let castAt = 0, f0 = 0, prev = '', react = 0, dt = 1 / 30, slot = { AlpineMountainStream: 1, OffshorePelagic: 3, SurfAndRock: 3 }[bio] ?? 0;
    P.equipSlot(slot); const ev = P.onEvent; P.onEvent = (s, k) => { if (/lên bờ/.test(s)) o.onLand++; ev?.(s, k); };
    const oc = G.fishSys.onCatch; G.fishSys.onCatch = rec => { oc(rec); o.landed.push(+rec.weightKg.toFixed(1)); o.fight.push(Math.round(t - f0)); G.finishCatch(false); };
    let t = 0; const w0 = performance.now();
    for (; t < T && performance.now() - w0 < 14000; t += dt) {
      G.keys.clear(); const ph = P.phase, F = P.fight;
      if (ph === 'Idle') { m.lmbHeld = false; if (prev === 'FishHooked' && o.fight.length + o.lost.length < o.hooked) o.lost.push(Math.round(t - f0)); if (t - castAt > 1) { m.lmbDown = m.lmbHeld = true; castAt = t; } }
      else if (ph === 'ChargingCast') { m.lmbHeld = true; if (P.castCharge01 > 0.5) { m.lmbHeld = false; m.lmbUp = true; o.casts++; castAt = t; } }
      else if (ph === 'LureInWater') { m.lmbHeld = (t - castAt) % 6 < 1.2; if (t - castAt > 45) { P.resetToIdle(); castAt = t; } react = t; }
      else if (ph === 'BiteWindow') { if (prev !== ph) o.bites.push(Math.round(t - castAt)); if (P.active.lure.hookType === 'CircleHook') m.lmbHeld = true; else if (t - react > 0.45) m.rmbDown = true; }
      else if (ph === 'FishHooked') {
        if (prev !== ph) { f0 = t; o.hooked++; }
        m.lmbHeld = F.stage !== 'Run' || F.stamina01 < 0.25; G.keys.add(F.lateral > 0 ? 'KeyA' : 'KeyD');
        if (P.counterSurgeActive || G.fishSys.heroLandable) G.pressed.add('KeyE');
        if (t - f0 > 200) { o.stuck++; (o.why ??= []).push([+G.fishSys.heroWeightKg.toFixed(0), +F.stamina01.toFixed(2), F.stage, +F.lineOutM.toFixed(1), ...F.pos.toArray().map(v => +v.toFixed(1)), F.beached, +G.world.sampleTerrainHeight(F.pos.x, F.pos.z).toFixed(2)]); P.resetToIdle(); }
      }
      prev = ph; G.step(dt);
      if (![P.lurePos.x, P.lurePos.y, G.camera.position.x, G.angler.root.position.y].every(Number.isFinite)) return { NaN: true, t };
    }
    G.fishSys.onCatch = oc; P.onEvent = ev; P.resetToIdle(); G.menus.show('none'); o.simSec = Math.round(t); return o;
  }, bio, T);
  const ok = !r.NaN && r.stuck === 0 && r.landed.length > 0; if (!ok) bad++;
  console.log(ok ? 'ĐẠT ' : 'XEM ', bio, JSON.stringify(r));
}
await b.close(); process.exit(bad || errors.length ? 1 : 0);
