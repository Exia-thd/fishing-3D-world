// Phân bố thời gian khung hình khi đang chơi, bỏ giới hạn 60 Hz: node tests/e2e/pace.mjs MAP_001,MAP_xxx [giờ]
import { open, sleep } from './lib.mjs';
const { b, g } = await open({ uncapped: true }), hour = +(process.argv[3] ?? 8.2);
await g.mouse.move(740, 450);
for (const id of process.argv[2].split(',')) {
  await g.evaluate(async (id, h) => { const G = __g; G.guards.tick = () => {}; G.eco.timeOfDay = h; G.prog.state.settings.autoRes = false; const m = G.maps.find(q => q.mapId === id || q.biomeId === id); if (m.mapId !== G.prog.state.lastMapId) await G.loadMap(m); }, id, hour);
  await sleep(2500); await g.mouse.down(); await sleep(350); await g.mouse.up();
  const r = await g.evaluate(() => new Promise(done => { const t = []; let l = performance.now(), n = 0; const s = l; const f = now => { t.push(now - l); l = now; __g.angler.yaw = 0.5 * Math.sin((now - s) / 1800); if (now - s < 12000) requestAnimationFrame(f); else { t.shift(); const o = [...t].sort((a, b) => a - b), q = p => +o[Math.floor(o.length * p)].toFixed(1); done({ fps: Math.round(t.length / 12), p50: q(.5), p95: q(.95), p99: q(.99), max: q(.9999), ok: +(t.filter(v => v <= 16.7).length / t.length).toFixed(3), calls: __g.renderer.info.render.calls }); } }; requestAnimationFrame(f); }));
  console.log(id, JSON.stringify(r)); await g.evaluate(() => __g.physics.resetToIdle());
}
await b.close(); process.exit(0);
