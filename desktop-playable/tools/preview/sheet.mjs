// Ghép nhiều ảnh thành một tấm để soi nhanh: node tools/preview/sheet.mjs <ra.jpg> <cột> <ảnh...>
import p from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path';
const [out, cols, ...f] = process.argv.slice(2);
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), g = await b.newPage();
const w = 860; await g.setViewport({ width: w * +cols, height: Math.ceil(f.length / +cols) * Math.round(w * 900 / 1480) });
await g.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},1fr)}div{position:relative}img{width:100%;display:block}b{position:absolute;left:40%;top:4px;font:16px sans-serif;color:#fff;background:#000a}</style>${f.map(x => `<div><img src="data:image/jpeg;base64,${fs.readFileSync(x).toString('base64')}"><b>${path.basename(x, '.jpg')}</b></div>`).join('')}`);
await g.screenshot({ path: out, type: 'jpeg', quality: 82 }); await b.close();
