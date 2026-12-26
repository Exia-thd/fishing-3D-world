/**
 * Chuyển avatar Microsoft Rocketbox (MIT) + hoạt ảnh Universal Animation Library (CC0) thành GLB gọn cho game.
 *   node tools/characters/convert.mjs <thư mục rocketbox> <UAL1.glb> <thư mục ra> [--dump]
 * Chạy trong Chrome không giao diện vì FBXLoader/TGALoader/GLTFExporter cần DOM.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';

const [rb, ual, out] = process.argv.slice(2);
const dump = process.argv.includes('--dump');
const root = path.resolve(import.meta.dirname, '../..');
const vite = await createServer({
  configFile: false, root, server: { port: 4399, strictPort: true, hmr: false }, logLevel: 'warn',
  cacheDir: path.join(root, 'node_modules/.vite-tools'),
  plugins: [{
    name: 'src-files',
    configureServer(s) {
      s.middlewares.use('/__rb/', (q, r) => fs.createReadStream(path.join(rb, path.basename(decodeURIComponent(q.url)))).on('error', () => { r.statusCode = 404; r.end(); }).pipe(r));
      s.middlewares.use('/__ual.glb', (q, r) => fs.createReadStream(ual).pipe(r));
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
  const jobs = [['Male_Adult_05', 'angler_m'], ['Female_Adult_04', 'angler_f'], ['Wood_Male_01', 'angler_w'], ['Security_Male_01', 'guard']];
  for (const [src, name] of dump ? jobs.slice(0, 1) : jobs) {
    const b64 = await page.evaluate((s, f, d) => window.convert(s, f, d), src, files.filter(f => f.startsWith(src + '__')), dump);
    if (b64) { const p = path.join(out, name + '.glb'); fs.writeFileSync(p, Buffer.from(b64, 'base64')); console.log(name, (fs.statSync(p).size / 1e6).toFixed(2), 'MB'); }
  }
} finally { await browser.close(); await vite.close(); }
