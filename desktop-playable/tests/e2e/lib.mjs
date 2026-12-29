import p from 'puppeteer-core';
setTimeout(() => { console.log('QUÁ GIỜ'); process.exit(2); }, +(process.env.HAN ?? 75000)).unref();
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Bấm chơi rồi chờ đoạn chạy xe máy tới hồ kết thúc; trước đó game chưa nhận phím. */
export async function start(g) { await g.click('#btn-start-play'); await g.waitForFunction(() => { const r = document.getElementById('ride-cutscene'); return !r || !r.classList.contains('on'); }, { timeout: 60000, polling: 100 }); await sleep(500); }
export const URL0 = process.env.GAME_URL ?? 'http://localhost:4200/?debug';
/** Mở game trong Chrome thật (GPU qua D3D11), chờ nạp xong. */
/** Trời khoá ở quang mây để các bài đo tầm nhìn, tiếng động ra số ổn định; bài nào cần thời tiết thì truyền `sky`. */
export async function open({ sky = process.env.SKY ?? 'clear', play = true, uncapped = false, w = 1480, h = 900 } = {}) {
  const b = await p.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', `--window-size=${w},${h}`, ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])], defaultViewport: { width: w, height: h }, protocolTimeout: 180000 });
  const g = await b.newPage(), errors = [];
  g.on('pageerror', e => { errors.push(e.message); console.log('PAGEERR', e.message); });
  g.on('console', m => { if (['error', 'warn'].includes(m.type()) && !/^THREE\.WebGLProgram: Program Info Log:(?![\s\S]*error)[\s\S]*X3595/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 700)); } });
  g.on('response', r => { if (r.status() >= 400) console.log('404', r.url()); });
  // Khoá chuột GIẢ: Chrome chạy ẩn vẫn giam con trỏ thật của người đang dùng máy, nên không bao giờ gọi khoá thật.
  await g.evaluateOnNewDocument(() => {
    let el = null; const set = v => { if (el === v) return; el = v; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange'))); };
    Object.defineProperty(Document.prototype, 'pointerLockElement', { get: () => el, configurable: true });
    Element.prototype.requestPointerLock = function () { set(this); return Promise.resolve(); };
    Document.prototype.exitPointerLock = () => set(null);
  });
  await g.goto(URL0);
  await g.waitForFunction('window.__g && __g.ready() && document.getElementById("btn-start-play")', { timeout: 90000 });
  if (sky) await g.evaluate(s => { __g.eco.locked = true; __g.eco.setSky(s, true); }, sky);
  if (play) await start(g);
  return { b, g, errors };
}
