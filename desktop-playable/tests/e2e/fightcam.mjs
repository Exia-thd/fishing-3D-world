// Dụ, đóng lưỡi, dòng một con: người câu và cá phải cùng trong khung ít nhất 90% trận. node tests/e2e/fightcam.mjs [thư mục ảnh] [giờ]
import { open, sleep } from './lib.mjs';
const out = process.argv[2], hour = +(process.argv[3] ?? 7), { b, g, errors } = await open(), shot = n => out && g.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86 });
await g.evaluate(async h => { __g.guards.tick = () => {}; __g.eco.timeOfDay = h; }, hour);
await g.keyboard.press('Digit1'); await g.mouse.move(740, 450);
await g.evaluate(() => { const G = __g, P = G.physics, m = G.mouse; G.angler.yaw = 0; G.angler.pitch = .2; let c = 0, last = 0;
  window.__s = { n: 0, both: 0, ft: [], l: performance.now() }; const V = G.THREE.Vector3;
  const f = now => { requestAnimationFrame(f); const S = window.__s; S.ft.push(now - S.l); S.l = now;
    if (P.phase === 'Idle' && !S.done) { m.lmbDown = m.lmbHeld = true; } else if (P.phase === 'ChargingCast') { if (P.castCharge01 > .55) { m.lmbHeld = false; m.lmbUp = true; } else m.lmbHeld = true; }
    else if (P.phase === 'LureInWater') { const h = G.fishSys.following ? G.fishSys.heroRhythm : 'stopgo'; m.lmbHeld = h === 'steady' || h === 'stopgo' && now % 2400 < 1100; if ((h === 'hop' && now - last > 2100) || (h === 'pop' && now - last > 1300)) { last = now; m.rmbDown = true; } }
    else if (P.phase === 'BiteWindow') { m.rmbDown = true; }
    else if (P.phase === 'FishHooked') { S.done = 1; const F = P.fight; S.n++; const inF = v => { v.project(G.camera); return Math.abs(v.x) < .98 && Math.abs(v.y) < .98 && v.z < 1; }; const a = inF(G.angler.root.position.clone().add(new V(0, 1.4, 0))), q = inF(G.fishSys.heroPos.clone()); if (a && q) S.both++; else (S.miss ??= []).length < 6 && S.miss.push([a, q, +F.lineOutM.toFixed(1), F.stage]);
      m.lmbHeld = F.stage !== 'Run' || F.stamina01 < .25; G.keys.delete('KeyA'); G.keys.delete('KeyD'); G.keys.add(F.lateral > 0 ? 'KeyA' : 'KeyD'); if (P.counterSurgeActive || G.fishSys.heroLandable && S.n > 300) G.pressed.add('KeyE'); }
  }; requestAnimationFrame(f); });
const w = (fn, t) => g.waitForFunction(fn, { timeout: t, polling: 60 }).then(() => 1, () => 0);
if (await w(() => __g.fishSys.following, 22000)) { await sleep(1700); await shot('1-theo'); await g.evaluate(() => { __g.angler.underwaterToggle = true; }); await sleep(800); await shot('2-duoinuoc'); await g.evaluate(() => { __g.angler.underwaterToggle = false; }); }
if (await w(() => __g.physics.phase === 'FishHooked', 14000)) { await sleep(1200); await shot('3-dong'); await sleep(2600); await shot('4-dong'); await w(() => document.getElementById('h-card').classList.contains('on') || __g.physics.phase === 'Idle', 16000); await sleep(150); await shot('5-lencam'); await sleep(900); await shot('6-khoe'); }
const r = await g.evaluate(() => { const S = __s, a = S.ft.slice(30).sort((x, y) => x - y); return { frames: S.n, both: +(S.both / S.n).toFixed(3), miss: S.miss, p95ms: +a[Math.floor(a.length * .95)].toFixed(1), hero: __g.fishSys.heroSpecies?.commonNameVI, ph: __g.physics.phase }; }); console.log(JSON.stringify(r)); await b.close();
const ok = r.frames > 60 && r.both >= 0.9 && !errors.length; console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
