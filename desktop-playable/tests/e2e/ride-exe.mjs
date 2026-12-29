// Cảnh chạy xe trong bản exe: mở hai lần cùng hồ sơ tạm (lần đầu card đồ hoạ chưa có bộ nhớ đệm). Dùng: node tests/e2e/ride-exe.mjs <exe>
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import p from 'puppeteer-core';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cautromca-')); let bad = 0, c;
const kill = () => spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F']);
setTimeout(() => { console.log('QUÁ GIỜ'); kill(); process.exit(2); }, 150000).unref();
for (const run of [1, 2]) {
  c = spawn(process.argv[2], [`--remote-debugging-port=${9340 + run}`, `--user-data-dir=${dir}`, '--game-debug', '--game-offscreen'], { stdio: 'ignore' });
  let b; for (let k = 0; k < 60 && !b; k++) { await new Promise(r => setTimeout(r, 300)); b = await p.connect({ browserURL: `http://127.0.0.1:${9340 + run}`, defaultViewport: null }).catch(() => null); }
  const g = (await b.pages())[0], err = []; g.on('pageerror', e => err.push(e.message)); g.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await g.waitForFunction('window.__g && __g.ready()', { timeout: 40000 }); await g.evaluate(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); });
  await new Promise(r => setTimeout(r, 4000)); // như người chơi còn đứng ở màn hình chọn nhân vật
  for (const id of ['MAP_102', 'MAP_003', 'MAP_028']) {
    const r = await g.evaluate(async id => { const G = __g, t = performance.now(); await G.travel(G.maps.find(m => m.mapId === id)); return { ms: Math.round(performance.now() - t), broken: G.ride.broken, gaps: G.ride.gaps }; }, id);
    console.log(`lần mở ${run}`, id, JSON.stringify(r)); if (r.broken || (run === 2 && Math.max(0, ...r.gaps) > 250)) bad++; await new Promise(q => setTimeout(q, 1000));
  }
  if (err.length) { bad++; console.log('LỖI', err); }
  await g.close().catch(() => {}); await new Promise(r => setTimeout(r, 2500)); kill();
}
fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }); console.log(bad ? 'HỎNG' : 'ĐẠT'); process.exit(bad ? 1 : 0);
