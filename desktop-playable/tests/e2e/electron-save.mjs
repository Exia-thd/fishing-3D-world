// Mở bản Electron 3 lần liên tiếp với cùng một hồ sơ tạm: tiền, cá trong giỏ và cài đặt phải còn nguyên.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import p from 'puppeteer-core';
import electron from 'electron';
const root = path.resolve(import.meta.dirname, '../..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cautromca-')), exe = process.argv[2];
setTimeout(() => { console.log('QUÁ GIỜ'); process.exit(2); }, 85000).unref();
const seen = [];
for (let i = 1; i <= 3; i++) {
  const port = 9330 + i, c = spawn(exe ?? electron, [...(exe ? [] : [root]), `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--game-debug', '--game-offscreen'], { stdio: 'ignore' });
  let b; for (let k = 0; k < 60 && !b; k++) { await new Promise(r => setTimeout(r, 300)); b = await p.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null }).catch(() => null); }
  const g = (await b.pages())[0], err = []; g.on('pageerror', e => err.push(e.message));
  await g.waitForFunction('window.__g && __g.ready()', { timeout: 40000 });
  seen.push(await g.evaluate(i => { const s = __g.prog.state, r = { cash: s.cashVnd, basket: s.basket.length, fov: s.settings.fov, bridge: !!window.desktopSave }; s.cashVnd += 1000 * i; s.settings.fov = 70 + i; s.basket.push({ speciesId: 'x', weightKg: 1, lengthCm: 10, morph: 'Normal', valueVnd: 1 }); __g.store.touch(); return r; }, i));
  if (err.length) console.log('LỖI', err);
  await g.close({ runBeforeUnload: false }).catch(() => {}); // đóng cửa sổ như người chơi bấm X
  await new Promise(r => { const t = setTimeout(() => { spawnSync('taskkill', ['/PID', String(c.pid), '/T', '/F']); r(); }, 6000); c.on('exit', () => { clearTimeout(t); r(); }); });
}
console.log(JSON.stringify(seen)); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
const ok = seen[0].cash === 1500000 && seen[1].cash === 1501000 && seen[2].cash === 1503000 && seen[2].basket === 2 && seen[2].fov === 72 && seen.every(s => s.bridge);
console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
