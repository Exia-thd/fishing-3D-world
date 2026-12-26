// Nạp một vùng rồi in các hàm tốn thời gian nhất: node tests/e2e/loadtime.mjs <vùng>
import { open } from './lib.mjs';
const { b, g } = await open({ play: false }), bio = process.argv[2] ?? 'EuropeanCarpRiver', c = await g.createCDPSession();
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 });
for (const pass of [1, 2]) {
  await c.send('Profiler.start'); const ms = await g.evaluate(async (bio, i) => { const l = __g.maps.filter(m => m.biomeId === bio), t = performance.now(); await __g.loadMap(l[i]); return Math.round(performance.now() - t); }, bio, pass);
  const { profile: p } = await c.send('Profiler.stop'), self = new Map(), dt = p.timeDeltas, id = new Map(p.nodes.map(n => [n.id, n])); p.samples.forEach((s, i) => { const n = id.get(s).callFrame, k = `${n.functionName || '?'} ${n.url.split('/').pop().split('?')[0]}:${n.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + dt[i] / 1000); });
  console.log(bio, 'lần', pass, ms, 'ms'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log('  ', Math.round(v), k);
}
await b.close(); process.exit(0);
