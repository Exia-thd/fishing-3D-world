// Cắt, cân âm lượng và nén các bản thu gốc: node tools/assets/bake-audio.mjs <thư mục .ogg gốc>
// Nguồn và giấy phép từng bản thu nằm ở ASSET_LICENSES.csv (AUD_*). Chrome lo việc giải mã và nén nên không cần ffmpeg.
import p from 'puppeteer-core'; import fs from 'fs'; import path from 'path';
const src = process.argv[2], OUT = path.resolve('public/assets/audio');
const BEDS = { frogs: [1, 24, 180], dawn: [0, 30, 500], lap: [4, 24, 90], stream: [0.2, 17, 90], sea: [8, 30, 60], cicada: [1, 22, 700] }; // [bắt đầu, dài, lọc dưới Hz]
fs.mkdirSync(OUT, { recursive: true });
const b = await p.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] }), g = await b.newPage();
await g.evaluate(() => {
  window.dec = async b64 => new OfflineAudioContext(1, 1, 48000).decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer);
  window.cut = async (buf, at, len, hp, rmsDb, peak) => {
    const o = new OfflineAudioContext(buf.numberOfChannels, Math.round(len * 48000), 48000), s = o.createBufferSource(), f = o.createBiquadFilter(); s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; s.connect(f); f.connect(o.destination); s.start(0, at, len);
    const r = await o.startRendering(); let sum = 0, pk = 0, n = 0; for (let c = 0; c < r.numberOfChannels; c++) for (const v of r.getChannelData(c)) { sum += v * v; pk = Math.max(pk, Math.abs(v)); n++; }
    const k = rmsDb === null ? peak / pk : Math.min(peak / pk, 10 ** (rmsDb / 20) / Math.sqrt(sum / n)); for (let c = 0; c < r.numberOfChannels; c++) { const d = r.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= k * Math.min(1, i / 48, (d.length - i) / 2400); } return r; };
  window.enc = buf => new Promise(async res => {
    const a = new AudioContext({ sampleRate: 48000 }), s = a.createBufferSource(), d = a.createMediaStreamDestination(); d.channelCount = buf.numberOfChannels; s.buffer = buf; s.connect(d);
    const m = new MediaRecorder(d.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 72000 }), l = []; m.ondataavailable = e => l.push(e.data);
    m.onstop = async () => { const u = new Uint8Array(await new Blob(l).arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); a.close(); res(btoa(t)); };
    m.start(); s.start(a.currentTime + 0.03); s.onended = () => setTimeout(() => m.stop(), 60); });
});
const b64 = k => fs.readFileSync(path.join(src, k + '.ogg')).toString('base64');
const save = (k, d) => { fs.writeFileSync(path.join(OUT, k + '.webm'), Buffer.from(d, 'base64')); console.log(k, (Buffer.byteLength(d, 'base64') / 1024).toFixed(0) + ' KB'); };
await Promise.all([
  ...Object.entries(BEDS).map(async ([k, [at, len, hp]]) => save(k, await g.evaluate(async (d, at, len, hp) => enc(await cut(await dec(d), at, len, hp, -23, 0.85)), b64(k), at, len, hp))),
  (async () => { const l = await g.evaluate(async d => {
    const a = await dec(d), x = a.getChannelData(0), H = 960, e = []; for (let i = 0; i + H <= x.length; i += H) { let s = 0; for (let j = i; j < i + H; j++) s += x[j] * x[j]; e.push(10 * Math.log10(s / H + 1e-9)); }
    const hits = []; let quiet = 99; for (let i = 0; i < e.length; i++) { if (e[i] > -34 && quiet > 25) { let j = i, q = 0; while (j < e.length && q < 6) { q = e[j] < -47 ? q + 1 : 0; j++; } hits.push([Math.max(0, i * 0.02 - 0.03), Math.min(1.7, (j - i) * 0.02 + 0.1)]); i = j; quiet = 0; } quiet = e[i] < -45 ? quiet + 1 : 0; }
    return Promise.all(hits.slice(0, 8).map(async ([t, n]) => [t, n, await enc(await cut(a, t, n, 70, null, 0.8))])); }, b64('splash'));
    l.forEach(([t, n, d], i) => { console.log(t.toFixed(2), n.toFixed(2)); save('splash' + (i + 1), d); }); })()
]);
await b.close();
