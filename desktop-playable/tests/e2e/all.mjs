// Chạy mọi bài kiểm tra trong trình duyệt thật. Tự mở máy chủ dev nếu cổng 4200 chưa có.
// Bài đo khung hình và bài nạp 100 bản đồ chạy một mình (tranh GPU là sai số hoặc quá giờ); còn lại chạy song song tối đa 3.
import { spawn } from 'node:child_process';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..'), url = 'http://localhost:4200/', up = () => fetch(url).then(r => r.ok, () => false);
let srv;
if (!process.env.GAME_URL && !(await up())) {
  srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '4200', '--strictPort'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise(r => setTimeout(r, 500));
}
const run = ([f, ...a]) => new Promise(done => {
  const c = spawn(process.execPath, [path.join(import.meta.dirname, f), ...a], { cwd: root }); let out = '';
  c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d);
  c.on('exit', code => { console.log(`${code ? 'HỎNG' : 'ĐẠT '} ${f} ${a.join(' ')}`); if (code) console.log(out); done(code ? 1 : 0); });
});
const waves = [
  [['feel.mjs']],
  [['guards.mjs'], ['catch.mjs'], ['leak.mjs']],
  [['rhythm.mjs'], ['fightcam.mjs']],
  [['maps.mjs', '1', '6']], [['maps.mjs', '2', '6']],
  [['maps.mjs', '3', '6']], [['maps.mjs', '4', '6']],
  [['maps.mjs', '5', '6']], [['maps.mjs', '6', '6']],
  [['electron-save.mjs'], ['bot.mjs', 'SEAsiaMekong,NorthAmericaTemperate', '200'], ['bot.mjs', 'ArcticIceTundra,AmazonCongo', '200']],
  [['bot.mjs', 'AlpineMountainStream,MangroveEstuary', '200'], ['bot.mjs', 'EuropeanCarpRiver,OffshorePelagic', '200'], ['bot.mjs', 'TropicalCoralReef,SurfAndRock', '200']],
  [['bot.mjs', 'NordicFjord', '200'], ['bot.mjs', 'UrbanHarbor', '200']],
];
let bad = 0; for (const w of waves) bad += (await Promise.all(w.map(run))).reduce((a, x) => a + x, 0);
srv?.kill(); console.log(bad ? `${bad} bài hỏng` : 'Tất cả đạt'); process.exit(bad ? 1 : 0);
