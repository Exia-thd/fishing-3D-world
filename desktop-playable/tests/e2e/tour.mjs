// Các cảnh đặc biệt: đêm, dưới nước, bảo vệ soi đèn, cá to, sonar. node tests/e2e/tour.mjs <ra>
import { open, sleep } from './lib.mjs';
const out = process.argv[2], { b, g } = await open(), shot = n => g.screenshot({ path: `${out}/t_${n}.jpg`, type: 'jpeg', quality: 86 });
const go = (biome, h) => g.evaluate(async (x, h) => { __g.eco.timeOfDay = h; await __g.loadMap(__g.maps.find(m => m.biomeId === x)); }, biome, h);
await go('SEAsiaMekong', 21); await g.evaluate(() => { const gd = __g.guards.guards[0], p = __g.angler.root.position; gd.root.position.set(p.x - 5, p.y, p.z + 0.5); __g.guards.cooldown = 99; __g.angler.yaw = -0.8; }); await sleep(700); await shot('dem_baove');
await go('UrbanHarbor', 20.5); await sleep(700); await shot('dem_cang');
await go('SurfAndRock', 18.0); await sleep(700); await shot('hoanghon');
await go('TropicalCoralReef', 11); await g.evaluate(() => { const G = __g, p = G.physics; p.phase = 'LureInWater'; p.lurePos.set(2, -1.5, 17); G.angler.underwaterToggle = true; G.fishSys.ambientFish.slice(0, 14).forEach((f, i) => f.pos.set(2 + Math.sin(i) * 3, -1 - (i % 4) * 0.5, 19 + i * 0.4)); }); await sleep(900); await shot('duoinuoc');
await g.evaluate(() => { const G = __g; G.angler.underwaterToggle = false; G.physics.resetToIdle(); const sp = G.species.find(s => s.maxIGFAWeightKg > 90 && s.biomes.includes('SEAsiaMekong')); G.fishSys.onCatch({ species: sp, weightKg: 92, lengthCm: 205, morph: 'Normal', isIGFATrophy: true, circleHookBonus: false, mapName: 'x', timeStr: '' }); }); await sleep(1500); await shot('cato');
await g.keyboard.press('KeyT'); await g.keyboard.press('KeyV'); await g.keyboard.press('KeyV'); await sleep(600); await shot('sonar_tren');
await b.close();
