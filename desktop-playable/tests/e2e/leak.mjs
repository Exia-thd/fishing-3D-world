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
const ok = r.at(-1)[0] <= r[2][0] + 1 && r.at(-1)[1] <= r[2][1] + 2 && !errors.length; console.log(ok ? 'ĐẠT' : 'RÒ'); process.exit(ok ? 0 : 1);
