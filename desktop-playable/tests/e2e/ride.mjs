// Cảnh chạy xe lúc tải map có mượt không: đo khoảng cách giữa hai khung hình thật sự vẽ ra. Dùng: node tests/e2e/ride.mjs [MAP…]; PROFILE=1 để xem hàm nào chiếm máy.
import { open, sleep } from './lib.mjs';
const maps = process.argv.slice(2), { b, g, errors } = await open(); let bad = 0;
const cdp = process.env.PROFILE ? await g.createCDPSession() : null; if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); }
for (const id of maps.length ? maps : ['MAP_003', 'MAP_102', 'MAP_028', 'MAP_001']) {
  if (cdp) await cdp.send('Profiler.start');
  const r = await g.evaluate(async id => {
    const G = __g, ride = G.ride, t0 = performance.now(), main = [], bar = document.getElementById('ride-status'); let last = t0, on = true, says = [];
    const tick = n => { const s = bar.textContent; if (n - last > 40) main.push([Math.round(last - t0), Math.round(n - last), s]); last = n; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    ride.gaps = []; await G.travel(G.maps.find(m => m.mapId === id)); const vao = performance.now(); main.push('VÀO MAP'); await new Promise(r => setTimeout(r, 6000)); on = false;
    return { ms: Math.round(vao - t0), sau: Math.max(0, ...main.slice(main.indexOf('VÀO MAP') + 1).map(m => m[1])), main, ve: ride.gaps };
  }, id);
  if (cdp) {
    const { profile: p } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(p.nodes.map(n => [n.id, n])), par = new Map(); for (const n of p.nodes) for (const c of n.children ?? []) par.set(c, n.id);
    const tot = new Map(); p.samples.forEach((s, i) => { const dt = p.timeDeltas[i] / 1000, seen = new Set(); let k = s, top = true; while (k) { const f = by.get(k).callFrame, nm = `${f.functionName || '(ẩn danh)'}:${f.lineNumber}:${f.columnNumber}`; if (top) self.set(nm, (self.get(nm) ?? 0) + dt); top = false; if (!seen.has(nm)) { seen.add(nm); tot.set(nm, (tot.get(nm) ?? 0) + dt); } k = par.get(k); } });
    const show = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' | '); console.log('TỔNG', show(tot)); console.log('RIÊNG', show(self));
  }
  const max = Math.max(0, ...r.ve); if (max > 200 || r.sau > 120) bad++;
  console.log(id, `${r.ms} ms, cảnh xe khựng dài nhất ${Math.round(max)} ms, 6 giây đầu trong map khựng dài nhất ${r.sau} ms`, 'luồng chính:', JSON.stringify(r.main)); await sleep(1500);
}
console.log(bad || errors.length ? 'HỎNG' : 'ĐẠT', errors.length ? errors : ''); await b.close(); process.exit(bad || errors.length ? 1 : 0);
