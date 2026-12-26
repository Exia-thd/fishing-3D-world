// Mổ xẻ thời gian vẽ của một vùng: node tests/e2e/profile.mjs <vùng>
import { open } from './lib.mjs';
const { b, g } = await open({ uncapped: true });
g.on('response', r => { if (r.status() >= 400) console.log('404', r.url()); });
for (const biome of process.argv[2].split(',')) {
console.log('==', biome);
console.log(await g.evaluate(async biome => {
  const G = __g; G.guards.tick = () => {}; G.eco.timeOfDay = 8.2;
  await G.loadMap(G.maps.find(m => m.biomeId === biome));
  await new Promise(r => setTimeout(r, 500));
  G.menus.show('pause'); // dừng vòng lặp để đo riêng
  const gl = G.renderer.getContext(), px = new Uint8Array(4);
  // Xen kẽ có/không có từng nhóm rồi lấy trung vị, để GPU laptop tự hạ xung không làm lệch số.
  const one = () => { const a = performance.now(); G.draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  const med = l => l.sort((a, b) => a - b)[l.length >> 1];
  const ab = (off, on, n = 9) => { const A = [], B = []; for (let i = 0; i < n; i++) { one(); A.push(one()); off(); one(); B.push(one()); on(); } return [med(A), med(B)].map(v => +v.toFixed(1)); };
  const o = {
    refl: ab(() => { G.world.water.reflections = false; }, () => { G.world.water.reflections = true; }),
    shadow: ab(() => { G.renderer.shadowMap.autoUpdate = false; }, () => { G.renderer.shadowMap.autoUpdate = true; }),
    halfRes: ab(() => { G.renderer.setPixelRatio(0.5); }, () => { G.renderer.setPixelRatio(1); }),
    noWorld: ab(() => { G.world.worldGroup.visible = false; }, () => { G.world.worldGroup.visible = true; }) };
  const rows = [];
  const kids = [...G.world.worldGroup.children, G.fishSys.group, G.world.water.mesh, G.angler.root];
  const groups = new Map();
  for (const k of kids) { let tr = 0; k.traverse(m => { if (m.isMesh) tr += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); });
    const key = k === G.fishSys.group ? 'fish' : k === G.world.water.mesh ? 'water' : k === G.angler.root ? 'player' : k.isInstancedMesh ? 'inst:' + k.material.uuid.slice(0, 4) + ':' + Math.round(tr / k.count) + 'tri' : k.isMesh ? 'mesh' : 'kit/prop'; const e = groups.get(key) ?? { n: 0, tr: 0, l: [] }; e.n++; e.tr += tr; e.l.push(k); groups.set(key, e); }
  for (const [key, e] of groups) { if (e.tr < 20000 && key !== 'water') continue; const [x, y] = ab(() => e.l.forEach(k => k.visible = false), () => e.l.forEach(k => k.visible = true), 5); rows.push([key, e.n, Math.round(e.tr / 1000) + 'k', (x - y).toFixed(1) + 'ms'].join(' ')); }
  G.menus.show('none');
  return JSON.stringify(o) + '\n' + rows.join('\n');
}, biome)); }
await b.close();
