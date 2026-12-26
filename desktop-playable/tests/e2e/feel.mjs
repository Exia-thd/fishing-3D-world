// Cảm giác chơi: khung hình không khựng ở lần quăng đầu, mất focus thì nhả phím, nhân vật không nghiêng ngả.
import { open, sleep } from './lib.mjs';
const { b, g, errors } = await open();
await g.evaluate(() => { __g.guards.tick = () => {}; let l = performance.now(); window.__ft = []; const f = n => { __ft.push([Math.round(n), Math.round(n - l), __g.physics.phase]); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await g.mouse.move(740, 450); await sleep(1500);
await g.mouse.down(); await sleep(900); await g.mouse.up(); await sleep(5000);
const slow = await g.evaluate(() => __ft.slice(5).filter(f => f[1] > 60)), n = await g.evaluate(() => __ft.length);
// Đo trên xương: góc giữa hướng hông→đầu và phương thẳng đứng, cả lúc đứng lẫn lúc đi.
const tiltMax = () => g.evaluate(async () => { let m = 0; const V = __g.THREE.Vector3, a = new V(), c = new V(); for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); const h = __g.angler.humanoid; h.bone('Pelvis').getWorldPosition(a); h.bone('Head').getWorldPosition(c); c.sub(a); m = Math.max(m, Math.acos(c.y / c.length()) * 57.3); } return +m.toFixed(1); });
await g.evaluate(() => __g.physics.resetToIdle());
const tilts = {};
for (const id of ['angler_f', 'angler_w', 'angler_m']) { await g.evaluate(id => __g.angler.setCharacter(id), id); await sleep(500); tilts[id] = await tiltMax(); }
await g.keyboard.down('KeyS'); await sleep(700); tilts.walk = await tiltMax(); const walk = tilts.walk; delete tilts.walk; const tilt = Math.max(...Object.values(tilts)), p1 = await g.evaluate(() => __g.angler.root.position.toArray());
await g.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(600); const p2 = await g.evaluate(() => __g.angler.root.position.toArray()); await sleep(600);
const p3 = await g.evaluate(() => __g.angler.root.position.toArray()), d = (a, c) => +Math.hypot(a[0] - c[0], a[2] - c[2]).toFixed(2), start = d(p1, p2), after = d(p2, p3), held = await g.evaluate(() => __g.keys.size);
console.log(JSON.stringify({ n, slow, tilts, walk, start, after, held })); await b.close();
const ok = slow.every(f => f[1] < 150) && tilt < 10 && walk < 30 && after < 0.05 && held === 0 && !errors.length; console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
