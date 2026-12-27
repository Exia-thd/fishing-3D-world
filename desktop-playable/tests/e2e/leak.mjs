// Đổi bản đồ 20 lần, quay lại đúng bản đồ đầu: số texture và lưới trên GPU không được tăng.
import { open, sleep } from './lib.mjs';
const { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  __g.guards.tick = () => {}; const s = {}, one = []; for (const m of __g.maps) if (!s[m.biomeId]) { s[m.biomeId] = 1; one.push(m); }
  const pair = [one[0], one[3], one[7], one[11]], log = [], w = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i <= 20; i++) { await __g.loadMap(pair[i % 4]); if (i % 4 === 0) { await w(500); log.push([__g.renderer.info.memory.textures, __g.renderer.info.memory.geometries, __g.renderer.info.programs.length]); } }
  return log;
});
console.log(JSON.stringify(r)); await b.close();
// Số texture lên xuống vài cái tuỳ người gác nào đang lọt vào khung hình, nên so mức cao nhất của nửa đầu với nửa sau; rò thật thì tăng đều mỗi vòng.
const top = (l, k) => Math.max(...l.map(q => q[k])), ok = top(r.slice(4), 0) <= top(r.slice(1, 4), 0) + 1 && top(r.slice(4), 1) <= top(r.slice(1, 4), 1) + 2 && !errors.length; console.log(ok ? 'ĐẠT' : 'RÒ'); process.exit(ok ? 0 : 1);
