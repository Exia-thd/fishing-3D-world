/**
 * Chuyển avatar Microsoft Rocketbox (MIT) + hoạt ảnh Universal Animation Library (CC0) thành GLB gọn cho game.
 *   node tools/characters/convert.mjs <thư mục rocketbox> <thư mục ra> [tên,tên] [--ual <UAL1.glb>]
 * Không có --ual thì mượn hoạt ảnh đã chuyển sẵn trong angler_f.glb / angler_m.glb (cùng bộ xương Bip01).
 * Trong thư mục rocketbox, mỗi tệp tên là <Avatar>__<tệp gốc>; ảnh "_color_acu" của lính lưu thành "_color", ảnh đầu của đầu bếp lưu thành "f110_A_head_*".
 * Chạy trong Chrome không giao diện vì FBXLoader/TGALoader/GLTFExporter cần DOM.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';

const argv = process.argv.slice(2), ui = argv.indexOf('--ual'), ual = ui >= 0 ? argv.splice(ui, 2)[1] : null;
const [rb, out, only] = argv;
const root = path.resolve(import.meta.dirname, '../..');
const vite = await createServer({
  configFile: false, root, server: { port: 4399, strictPort: true, hmr: false }, logLevel: 'warn',
  cacheDir: path.join(root, 'node_modules/.vite-tools'),
  plugins: [{
    name: 'src-files',
    configureServer(s) {
      s.middlewares.use('/__rb/', (q, r) => fs.createReadStream(path.join(rb, path.basename(decodeURIComponent(q.url)))).on('error', () => { r.statusCode = 404; r.end(); }).pipe(r));
      if (ual) s.middlewares.use('/__ual.glb', (q, r) => fs.createReadStream(ual).pipe(r));
      s.middlewares.use('/__people/', (q, r) => fs.createReadStream(path.join(root, 'public/assets/models/people', path.basename(q.url))).pipe(r));
      s.middlewares.use('/__convert', (q, r) => { r.setHeader('content-type', 'text/html'); r.end('<script type="module" src="/tools/characters/convertPage.js"></script>'); });
    }
  }]
});
await vite.listen();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'], protocolTimeout: 240000 });
try {
  const page = await browser.newPage();
  page.on('console', m => console.log(m.text()));
  page.on('pageerror', e => console.log('LỖI TRANG', e.message));
  await page.goto('http://localhost:4399/__convert');
  await page.waitForFunction('window.convert', { timeout: 60000 });
  fs.mkdirSync(out, { recursive: true });
  const files = fs.readdirSync(rb);
  const jobs = [
    ['Male_Adult_05', 'angler_m'], ['Female_Adult_04', 'angler_f'], ['Wood_Male_01', 'angler_w'], ['Security_Male_01', 'guard'],
    ['Medical_Female_01', 'yta'], ['Chef_Female_01', 'bep'], ['Construction_Female_01', 'kysu'], ['Construction_Male_03', 'thodien'], ['Fire_Male_01', 'cuuhoa'],
    ['Gardener_Male_01', 'lamvuon'], ['Military_Male_01', 'cuubinh'], ['Military_Female_01', 'trinhsat'], ['Pilot_Male_01', 'thuyentruong'], ['Sports_Male_03', 'tiendao'],
    ['Sports_Female_02', 'boiloi'], ['Business_Male_01', 'luatsu'], ['Business_Female_01', 'chuvua'], ['Male_Adult_18', 'lachlao'], ['Male_Adult_20', 'dovat'],
    ['Female_Adult_07', 'nhaitieng'], ['Male_Adult_03', 'onglao'], ['Male_Adult_04', 'sanca'], ['Male_Adult_17', 'dimua'], ['Female_Adult_05', 'thongtho']
  ].filter(([src, name]) => (only ? only.split(',').includes(name) : files.some(f => f.startsWith(src + '__'))));
  for (const [src, name] of jobs) {
    const donor = ual ? null : /Female/.test(src) ? 'angler_f' : 'angler_m';
    const b64 = await page.evaluate((s, f, d) => window.convert(s, f, d), src, files.filter(f => f.startsWith(src + '__')), donor);
    const p = path.join(out, name + '.glb'); fs.writeFileSync(p, Buffer.from(b64, 'base64')); console.log(name, (fs.statSync(p).size / 1e6).toFixed(2), 'MB');
  }
} finally { await browser.close(); await vite.close(); }
