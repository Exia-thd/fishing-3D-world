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
  const c = spawn(process.execPath, [path.join(import.meta.dirname, f), ...a], { cwd: root, env: { HAN: '150000', ...process.env } }); let out = '';
  c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d);
  c.on('exit', code => { console.log(`${code ? 'HỎNG' : 'ĐẠT '} ${f} ${a.join(' ')}`); if (code) console.log(out); done(code ? 1 : 0); });
});
const P = 12, map = i => ['maps.mjs', String(i), String(P)], chase = (...b) => ['chase.mjs', b.join(','), '10'];
const waves = [
  [['feel.mjs']], [['heist.mjs'], ['skills.mjs']],
  [['escape.mjs'], ['sell.mjs']],
  [['guards.mjs'], ['catch.mjs'], ['pursuit.mjs']], [['scuffle.mjs'], ['patrol.mjs'], ['reach.mjs']],
  ...[['SEAsiaMekong,AmazonCongo,MangroveEstuary', 'TropicalCoralReef,NorthAmericaTemperate,AlpineMountainStream'], ['EuropeanCarpRiver,NordicFjord,ArcticIceTundra', 'SurfAndRock,OffshorePelagic,UrbanHarbor']].flatMap(l => ['clip.mjs', 'stuck.mjs'].map(f => l.map(b => [f, b]))),
  [['people.mjs']], [['clip.mjs', 'MAP_101,MAP_102,MAP_103'], ['stuck.mjs', 'MAP_101,MAP_102,MAP_103']],
  [['leak.mjs'], ['rhythm.mjs'], ['fightcam.mjs']],
  ...Array.from({ length: P / 2 }, (_, i) => [map(i * 2 + 1), map(i * 2 + 2)]),
  ...['SEAsiaMekong NordicFjord', 'UrbanHarbor ArcticIceTundra', 'AmazonCongo SurfAndRock', 'AlpineMountainStream MangroveEstuary', 'EuropeanCarpRiver TropicalCoralReef', 'NorthAmericaTemperate', 'MAP_101 MAP_102', 'MAP_103'].map(l => l.split(' ').map(b => chase(b))),
  [['electron-save.mjs'], ['bot.mjs', 'SEAsiaMekong,NorthAmericaTemperate', '200'], ['bot.mjs', 'ArcticIceTundra,AmazonCongo', '200']],
  [['bot.mjs', 'AlpineMountainStream,MangroveEstuary', '200'], ['bot.mjs', 'EuropeanCarpRiver,OffshorePelagic', '200'], ['bot.mjs', 'TropicalCoralReef,SurfAndRock', '200']],
  [['bot.mjs', 'NordicFjord', '200'], ['bot.mjs', 'UrbanHarbor', '200']],
];
let bad = 0; for (const w of waves) bad += (await Promise.all(w.map(run))).reduce((a, x) => a + x, 0);
srv?.kill(); console.log(bad ? `${bad} bài hỏng` : 'Tất cả đạt'); process.exit(bad ? 1 : 0);
