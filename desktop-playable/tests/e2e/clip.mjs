// Đi thẳng vào vật thể: bắn tia vào hình thật rồi cho nhân vật bước tới, bước qua được mặt vật là đi xuyên. node tests/e2e/clip.mjs [vùng,vùng]
import { open } from './lib.mjs';
const { b, g, errors } = await open(), only = process.argv[2]?.split(',');
const ids = await g.evaluate(() => { const s = {}; for (const m of __g.maps) { s[m.biomeId] ??= m.mapId; if (+m.mapId.slice(4) > 100) s[m.mapId] = m.mapId; } return s; });
let hits = 0, thru = 0, lost = 0;
for (const [bio, id] of Object.entries(ids)) {
  if (only && !only.includes(bio)) continue;
  const r = await g.evaluate(async ([id, old]) => {
    const G = __g, V = G.THREE.Vector3, W = G.world, A = G.angler, P = A.root.position, none = new Set(); G.menus.show('pause'); const t0 = performance.now(); await G.loadMap(G.maps.find(m => m.mapId === id)); if (old) W.grid = null; const ms = Math.round(performance.now() - t0);
    const list = []; W.worldGroup.traverse(o => { if (!o.isMesh || o.material.transparent || o.material.alphaTest > 0) return; if (o.isInstancedMesh && ![...W.leafMats].some(([k, m]) => k.startsWith('bark') && m === o.material)) return; let p = o; while (p.parent !== W.worldGroup && p.parent) p = p.parent; if (p === W.terrain.group || p === W.terrain.rough) return; if (o.isInstancedMesh) o.computeBoundingSphere(); else { o.geometry.computeBoundingSphere(); } list.push(o); });
    // lưới gộp quá lớn (cảng: 339 nghìn tam giác) thì cắt thành ô 12 m, không thì mỗi tia mất cả phần tư giây
    for (let i = list.length - 1; i >= 0; i--) { const o = list[i], g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; if (o.isInstancedMesh || n < 9000) continue; const cut = new Map(), v = [new V(), new V(), new V()]; for (let t = 0; t + 2 < n; t += 3) { v.forEach((q, j) => q.fromBufferAttribute(p, ix ? ix.getX(t + j) : t + j)); const key = Math.floor((v[0].x + v[1].x + v[2].x) / 36) + ',' + Math.floor((v[0].z + v[1].z + v[2].z) / 36); let a = cut.get(key); if (!a) cut.set(key, a = []); for (const q of v) a.push(q.x, q.y, q.z); } list.splice(i, 1); for (const a of cut.values()) { const q = new G.THREE.BufferGeometry(); q.setAttribute('position', new G.THREE.Float32BufferAttribute(a, 3)); q.computeBoundingSphere(); const m = new G.THREE.Mesh(q, o.material); m.name = o.name; m.matrixWorld.copy(o.matrixWorld); m.layers.mask = o.layers.mask; list.push(m); } }
    const vis = list.map(o => o.visible); const near = [], S = new G.THREE.Sphere();
    const nav = W.nav, ok = nav.flood([nav.nearest(W.spawnPoint.x, W.spawnPoint.z)]), cells = []; ok.forEach((v, k) => { if (v >= 0) cells.push(nav.at(k)); });
    const R = new G.THREE.Raycaster(); R.layers.enableAll(); let hits = 0; const thru = {}; let n = 0, T = performance.now();
    // nửa số lần thử lấy chỗ đứng sát các vật nhỏ, để vật nào cũng được thử
    const cent = list.filter(o => !o.isInstancedMesh).map(o => S.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).clone()).filter(s => s.radius < 9 && s.center.y - s.radius < 3);
    while (performance.now() - T < (hits < 15 ? 14000 : 4500) && n < 6000) {
      n++; let x, z; if (cent.length && n % 2) { const s = cent[Math.floor(Math.random() * cent.length)], a = Math.random() * 6.28, d = s.radius * Math.random() + 0.8; x = s.center.x + Math.sin(a) * d; z = s.center.z + Math.cos(a) * d; } else { const c = cells[Math.floor(Math.random() * cells.length)]; x = c.x + Math.random() * 2 - 1; z = c.z + Math.random() * 2 - 1; }
      const y = W.sampleSurfaceWithRocks(x, z); if (y < -0.6 || W.blocked(x, z, y)) continue;
      const a = Math.random() * 6.283, dir = new V(Math.sin(a), 0, Math.cos(a)); let best = null;
      const c = list.filter(o => { S.copy(o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); return S.center.distanceTo(P.set(x, y + 1, z)) < S.radius + 2; });
      if (!c.length) continue;
      // chỗ đứng phải thoáng: không nằm sẵn trong vật
      R.near = 0; R.far = 1.4; let inside = false; for (let q = 0; q < 4 && !inside; q++) { R.set(new V(x, y + 0.9, z), new V(Math.sin(q * 1.57), 0, Math.cos(q * 1.57))); R.far = 0.35; inside = R.intersectObjects(c, false).length > 0; } if (inside) continue; R.far = 1.4;
      for (const h of [0.75, 1.05, 1.35]) { R.set(new V(x, y + h, z), dir); const q = R.intersectObjects(c, false)[0]; if (q && (!best || q.distance < best.distance)) best = q; }
      if (!best) continue; hits++;
      A.leaveAll?.(); P.set(x, y, z); A.velY = 0; A.grounded = true; let far = 0, over = Infinity; const px = -dir.z, pz = dir.x; for (let i = 0; i < 50; i++) { A.move(1 / 30, dir.clone().multiplyScalar(1.6), none); if (Math.abs((P.x - x) * px + (P.z - z) * pz) > 0.12) break; far = Math.max(far, (P.x - x) * dir.x + (P.z - z) * dir.z); if (over === Infinity && far > best.distance + 0.12) over = P.y; if (A.swimming) break; }
      // so độ cao đúng lúc vượt mặt vật: trèo qua đỉnh tảng đá rồi bước xuống bên kia không phải là xuyên
      if (far > best.distance + 0.12 && over < best.point.y - 0.2) { const m = Object.entries(W.mats).find(([, v]) => v === best.object.material)?.[0] ?? (best.object.isInstancedMesh ? 'cây' : 'mẫu ' + (best.object.material.name || best.object.name)); const q = best.object, s = S.copy(q.isInstancedMesh ? q.boundingSphere : q.geometry.boundingSphere).applyMatrix4(q.matrixWorld), k = `${m} r${s.radius.toFixed(0)}`; (thru[k] ??= { n: 0, at: [] }).n++; if (thru[k].at.length < 1) thru[k].at.push([best.point.x, best.point.y - y, best.point.z].map(v => +v.toFixed(1))); }
    }
    A.leaveAll?.(); // mọi chỗ cần bấm E phải còn tới được
    const L = W.layout.small ? { hides: [], exits: [], routes: [] } : W.layout, can = (p, r) => { for (let i = 0; i < 400; i++) { const a = Math.random() * 6.28, d = Math.random() * r, k = nav.idx(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); if (k >= 0 && ok[k] >= 0) return true; } return false; };
    const lost = [...L.hides.filter(h => h.roof && !can(h, h.r + 1.5)).map(h => h.kind), ...L.exits.filter(e => !can(e, 3.5)).map(e => e.kind)];
    return { ms, n, hits, thru: Object.fromEntries(Object.entries(thru).sort((a, b) => b[1].n - a[1].n).slice(0, 7).map(([k, v]) => [k, v.n + ' @' + v.at])), bad: Object.values(thru).reduce((a, v) => a + v.n, 0), lost, need: [L.hides.length, L.exits.length, L.routes.length], kín: +(1 - cells.length / nav.open.length).toFixed(2) };
  }, [id, !!process.env.CU]);
  hits += r.hits; thru += r.bad; lost += r.lost.length; console.log(bio, id, JSON.stringify(r));
}
console.log(`đi xuyên ${thru}/${hits} = ${(thru / Math.max(1, hits) * 100).toFixed(1)} %, chỗ không tới được ${lost}`);
const pass = thru / Math.max(1, hits) < 0.04 && hits >= 30 && !lost && errors.filter(e => !/X3595/.test(e)).length === 0; console.log(pass ? 'ĐẠT' : 'HỎNG'); await b.close(); process.exit(pass ? 0 : 1);
