// Chơi trọn một vòng bằng chuột và phím thật: ném, cắn, đóng lưỡi, dòng, vớt, giữ cá, bán.
import { open, sleep } from './lib.mjs';
const out = process.argv[2], { b, g, errors } = await open(), shot = n => out && g.screenshot({ path: `${out}/c_${n}.jpg`, type: 'jpeg', quality: 86 });
const st = () => g.evaluate(() => ({ ph: __g.physics.phase, hero: __g.fishSys.heroState, land: __g.fishSys.heroLandable, card: document.getElementById('h-card').classList.contains('on'), shake: __g.physics.counterSurgeActive, f: __g.physics.fight && { s: __g.physics.fight.stamina01, st: __g.physics.fight.stage, lat: __g.physics.fight.lateral, load: __g.physics.lineTensionKg }, kg: __g.fishSys.heroWeightKg, sp: __g.fishSys.heroSpecies?.commonNameVI }));
await g.evaluate(() => { __g.guards.tick = () => {}; const o = __g.step; });
await g.keyboard.press('Digit1');
await g.mouse.move(740, 450); await sleep(100); await g.evaluate(() => { __g.angler.yaw = 0; __g.angler.pitch = 0.2; }); await g.mouse.down(); await sleep(420); await shot('charge'); await g.mouse.up(); await g.waitForFunction(() => __g.physics.phase === 'LureInWater', { timeout: 8000 }); await sleep(500); await shot('water');
// Đưa một con cỡ vừa tới gần mồi cho nhanh, phần còn lại để game tự chạy
await g.evaluate(() => { const l = __g.physics.lurePos, f = __g.fishSys.ambientFish.filter(f => f.weightKg > 2 && f.weightKg < 9)[0]; f.pos.set(l.x + 1.5, -0.6, l.z + 1.5); __g.fishSys.promote(f); });
let t0 = Date.now(), held = false, lean = '', fightShot = 0, s;
while (Date.now() - t0 < 60000) {
  s = await st();
  if (s.card) break;
  if (s.ph === 'BiteWindow') { await shot('bite'); await g.mouse.click(740, 450, { button: 'right', delay: 60 }); await sleep(120); continue; }
  if (s.ph === 'Idle') { console.log('MẤT CÁ', JSON.stringify(s)); break; }
  if (s.ph === 'FishHooked') {
    if (s.shake) await g.keyboard.press('KeyE');
    const want = s.f.st !== 'Run' || s.f.s < 0.3;
    if (want !== held) { held = want; await (want ? g.mouse.down() : g.mouse.up()); }
    const k = s.f.lat > 0 ? 'KeyA' : 'KeyD';
    if (k !== lean) { if (lean) await g.keyboard.up(lean); await g.keyboard.down(k); lean = k; }
    if (!fightShot && Date.now() - t0 > 6000) { fightShot = 1; await shot('fight'); }
    if (s.land) { await shot('land'); await g.keyboard.press('KeyE'); }
  }
  await sleep(90);
}
if (held) await g.mouse.up(); if (lean) await g.keyboard.up(lean);
console.log('Lên cá sau', ((Date.now() - t0) / 1000).toFixed(1), 's', JSON.stringify(s));
await sleep(1600); await shot('card');
await g.keyboard.press('KeyG'); await sleep(400);
const basket = await g.evaluate(() => __g.prog.state.basket.length);
// Cá chỉ bán được ở lối thoát: tới đó rồi giữ E
await g.evaluate(() => { const G = __g, e = G.world.layout.exits[0]; G.angler.root.position.set(e.x, G.world.sampleSurfaceWithRocks(e.x, e.z), e.z); }); await sleep(400);
const c0 = await g.evaluate(() => __g.prog.state.cashVnd); await g.keyboard.down('KeyE'); await g.waitForFunction(() => document.querySelector('#h-panel.on'), { timeout: 15000 }).catch(() => {}); await g.keyboard.up('KeyE'); await shot('sold'); const c1 = await g.evaluate(() => __g.prog.state.cashVnd);
await g.click('#h-panel [data-i="1"]'); await sleep(300);
for (const [k, n] of [['KeyB', 'shop'], ['KeyM', 'maps'], ['KeyH', 'log'], ['KeyO', 'settings']]) { await g.keyboard.press(k); await sleep(250); await shot(n); }
await g.click('[data-v=pause]'); await sleep(200); await shot('pause');
const t1 = await g.evaluate(() => __g.eco.timeOfDay); await sleep(700); const t2 = await g.evaluate(() => __g.eco.timeOfDay);
await g.click('[data-a=resume]'); await sleep(200);
const ok = { len: s.card, giữ: basket === 1, bán: c1 > c0, dừngThậtKhiMởMenu: t1 === t2, khôngLỗi: errors.length === 0 };
console.log(JSON.stringify(ok)); await b.close(); process.exit(Object.values(ok).every(Boolean) ? 0 : 1);
