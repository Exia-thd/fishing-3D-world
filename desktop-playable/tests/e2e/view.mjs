// Chụp một góc tự chọn: node tests/e2e/view.mjs <vùng> <ra.jpg> "<js chạy trước khi chụp>" [giờ]
import { open, sleep } from './lib.mjs';
const [biome, out, js, hour] = process.argv.slice(2), { b, g } = await open();
await g.evaluate(async (biome, js, hour) => { __g.guards.tick = () => {}; __g.eco.timeOfDay = +(hour ?? 8.2); await __g.loadMap(__g.maps.find(m => m.biomeId === biome || m.mapId === biome)); if (js) await eval(`(async () => { ${js} })()`); }, biome, js, hour);
await sleep(900); await g.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
