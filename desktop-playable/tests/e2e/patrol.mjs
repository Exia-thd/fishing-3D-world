// Người gác đi tuần ngang qua người đang câu: đếm lượt đi sát bên mà không để ý, và vì lý do gì.
import { open } from './lib.mjs';
const { b, g, errors } = await open();
const r = await g.evaluate(async () => {
  const G = __g, S = G.guards, A = G.angler, W = G.world, V = G.THREE.Vector3, st = G.prog.state, out = {}, dt = 1 / 20, T0 = performance.now();
  G.menus.show('pause'); await G.loadMap(G.maps.find(m => m.mapId === 'MAP_001'));
  const nav = W.nav, reach = nav.flood([nav.nearest(W.spawnPoint.x, W.spawnPoint.z)]), shore = [];
  for (let k = 0; k < reach.length; k++) if (reach[k] >= 0) { const p = nav.at(k), h = W.sampleTerrainHeight(p.x, p.z); if (h > 0 && h < 0.7) shore.push(p); }
  const cg = S.onPlayerCaught, ce = S.onPlayerEscaped;
  for (const [lv, night, pose] of [[0, 1, 'đứng'], [0, 0, 'đứng'], [1, 1, 'đứng'], [0, 1, 'cúi']]) {
    st.settings.difficulty = lv; S.tune = G.prog.difficulty;
    const o = { lượt: 0, đểÝ: 0, nhậnRa: 0, tóm: 0, lờ: 0, vìSao: {}, gầnNhấtMàLờ: 99 };
    await S.spawnForMap(0, 0.5); let caught = 0; S.onPlayerCaught = () => { caught++; }; S.onPlayerEscaped = () => {};
    for (let n = 0; n < 14 && performance.now() - T0 < 60000; n++) {
      const gd = S.guards[n % S.guards.length], q = gd.route[n % gd.route.length], s = shore.slice().sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0];
      S.stand(0); caught = 0; const pos = new V(s.x, W.sampleSurfaceWithRocks(s.x, s.z), s.z), sense = { pos, vel: { x: 0, z: 0 }, crouching: pose === 'cúi', rodStashed: false, fishing: true, noiseM: 2, hidden: null, reeds: null, diving: false, swimming: false, boating: false, canopy: true, hush: false };
      sense.reeds = pose === 'cúi' ? W.layout.hides.find(h => h.kind === 'reed' && Math.hypot(h.x - s.x, h.z - s.z) < h.r) ?? null : null;
      S.guards.forEach(x => { const i = Math.floor(Math.random() * x.route.length), p = x.route[i]; x.root.position.set(p.x, W.sampleSurfaceWithRocks(p.x, p.z), p.z); x.wp = (i + 1) % x.route.length; });
      const near = new Map(); let end = 0;
      for (let t = 0; t < 180; t += dt) {
        S.tick(dt, sense, night ? 0 : 1, night, 0, 0); S.drone.state = 'off';
        for (const x of S.guards) {
          const gp = x.root.position, d = Math.hypot(gp.x - pos.x, gp.z - pos.z); let e = near.get(x);
          if (d < 12 && !e) near.set(x, e = { min: 99, top: 0, why: {} });
          if (!e) continue;
          e.min = Math.min(e.min, d); e.top = Math.max(e.top, x.aware);
          if (!x.sees && d < 12) { const yaw = x.root.rotation.y + x.lookYaw, c = (Math.sin(yaw) * (pos.x - gp.x) + Math.cos(yaw) * (pos.z - gp.z)) / d, los = W.lineOfSight(gp, pos, sense.crouching ? .75 : 1.5), w = sense.reeds ? 'bụi' : !los ? 'bị che' : c < Math.cos(40 * Math.PI / 180) ? 'ngoài góc nhìn' : 'quá tầm'; e.why[w] = (e.why[w] ?? 0) + dt; }
          if (d > 15) { near.delete(x); o.lượt++; if (e.top > 0.35) o.đểÝ++; else { o.lờ++; const w = Object.entries(e.why).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '?'; const m = w === 'bị che' ? 'gầnNhấtBịChe' : 'gầnNhấtMàLờ'; o[m] = Math.min(o[m] ?? 99, +e.min.toFixed(1)); /* có vách chắn giữa thì không thấy là đúng */ o.vìSao[w] = (o.vìSao[w] ?? 0) + 1; } }
        }
        if (S.globalState === 'Chase' && !end) { end = t; o.nhậnRa++; o.lượt++; }
        if (caught) { o.tóm++; break; }
        if (end && t > end + 40) { (o.rượtMàKhôngTóm ??= []).push(S.guards.map(x => +Math.hypot(x.root.position.x - pos.x, x.root.position.z - pos.z).toFixed(1) + x.mood[0]).sort((a,b)=>parseFloat(a)-parseFloat(b)).slice(0, 2).join(' ') + ' y' + pos.y.toFixed(1)); break; }
      }
    }
    out[`${G.prog.difficulty.name}, ${night ? 'đêm' : 'ngày'}, ${pose}`] = o;
  }
  S.onPlayerCaught = cg; S.onPlayerEscaped = ce; return out;
});
console.log(JSON.stringify(r, null, 1)); await b.close();
const bad = Object.entries(r).filter(([k, o]) => o.nhậnRa < 6 || o.rượtMàKhôngTóm || (!k.includes('cúi') && o.gầnNhấtMàLờ < 6)).map(([k]) => k); console.log(bad.length || errors.length ? 'HỎNG ' + bad : 'ĐẠT'); process.exit(bad.length || errors.length ? 1 : 0);
