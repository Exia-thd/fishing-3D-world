import { DIFFICULTIES } from './progress/perks';
import * as THREE from 'three';
import './styles.css';
import { loadCanonicalDatasets, MapManifestRecord } from './data/dataLoader';
import { FishingPhysicsEngine, getEffectiveLineStrengthKg } from './physics/fishingPhysics';
import { CatchRecord, EcoWeatherEngine, TwoTierFishSystem } from './ecosystem/ecosystem';
import { singleFish } from './fish/fishMesh';
import { WorldSceneBuilder } from './world/worldBuilder';
import { NO_REFLECT_LAYER } from './world/water';
import { PostPipeline } from './world/postProcess';
import { NarakaAnglerController } from './character/anglerController';
import { characterOf, CHARACTERS, isCharacter } from './character/characters';
import { unlockText } from './ui/people';
import { version } from '../package.json';
import { WeatherFx } from './world/weatherFx';
import { Footprints } from './world/footprints';
import { LiveScopeSonar, SONAR_LABEL, SonarInput } from './sonar/liveScopeSonar';
import { FishingAudioSynth } from './audio/soundSynth';
import { RealisticAssetManager } from './assets/assetManager';
import { PatrolGuardSystem } from './stealth/patrolGuardSystem';
import type { Panel } from './heist/trip';
import { HIDE_VI } from './world/zones';
import { Trip } from './heist/trip';
import { drawPaperMap } from './ui/paperMap';
import { MiniMap } from './ui/miniMap';
import { SaveStore } from './save/saveStore';
import { formatVnd, isNight, Progression } from './progress/progression';
import { applyLoadouts } from './progress/catalog';
import { Hud } from './ui/hud';
import { Coach } from './ui/coach';
import { RHYTHM_VI } from './physics/lureRhythm';
import { Menus, Tab } from './ui/menus';
import { RideCutscene } from './ui/rideCutscene';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hud = new Hud(document.getElementById('hud-root')!);
  const ride = new RideCutscene(document.getElementById('hud-root')!);
  hud.load('Đang mở sổ câu…', 5);

  const { species, maps } = await loadCanonicalDatasets();
  const store = new SaveStore(), prog = new Progression(store), cfg = prog.state.settings;
  const coach = hud.coach = new Coach(store);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // PostPipeline đảm nhận AgX Filmic Tone Mapping + FXAA/CAS ở bước cuối trên bộ đệm HDR tuyến tính.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.shadowMap.autoUpdate = false;
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)).replace(/^ANGLE \([^,]+,\s*/, '').replace(/\s*(\(0x|Direct3D).*$/, '') : 'WebGL2';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(cfg.fov, window.innerWidth / window.innerHeight, 0.12, 1600);
  camera.layers.enable(NO_REFLECT_LAYER);

  const assets = new RealisticAssetManager(renderer);
  const audio = new FishingAudioSynth(), physics = new FishingPhysicsEngine(), eco = new EcoWeatherEngine(), sonar = new LiveScopeSonar();
  const world = new WorldSceneBuilder(scene, assets, renderer);
  const post = new PostPipeline(renderer), sky = new WeatherFx(scene, world.sampleSurfaceWithRocks.bind(world)), prints = new Footprints(scene);
  await assets.ensureProps(['fishing_lure']);
  const fishSys = new TwoTierFishSystem(scene, species, eco, physics);
  const angler = new NarakaAnglerController(scene, camera, physics, world, assets);
  const guards = new PatrolGuardSystem(scene, assets, world);
  const trip = new Trip({
    world, angler, guards, prog, physics, eco, fish: fishSys, scene, mapId: () => current.mapId,
    toast: (m, k, sec) => hud.toast(m, k, sec), panel: p => showPanel(p),
    sound: k => ({ coin: () => audio.playCoin(), grab: () => audio.playGrab(), free: () => audio.playFree(), throw: () => audio.playThrow(), land: () => audio.playSplash(0.5), pick: () => audio.playPick(), tug: () => audio.playTug(), fall: () => audio.playFall(), zap: () => audio.playZap(), hiss: () => audio.playHiss(), voice: () => audio.playVoice(), radio: () => audio.playRadio() })[k](),
    loadoutChanged: () => applyLoadouts(physics, prog.state), reload: () => void travel(current), regroup: () => void guards.spawnForMap(heatNow(), Math.random(), angler.root.position.clone()),
    maps, fishName: id => species.find(q => q.id === id)?.commonNameVI ?? 'Cá lạ', travel: m => void travel(m), lobby: m => { angler.resetPosition(); if (m) selectedMap = m; backToTitle(); }, engine: rev => audio.updateBike(rev > 0 ? 0.3 : 0, rev),
    clip: c => new Promise<void>(done => {
      clearInput(); audio.silence();
      const foot = c.kind === 'path' || c.kind === 'duct';
      ride.start({ map: current, anglerName: characterOf(cfg.character).name, timeOfDay: eco.timeOfDay, rain01: eco.rain01, escape: c }, {
        onSpeed: (s, rev) => (foot ? audio.updateSteps(0.05, s * 5, false) : audio.updateBike(s, c.kind === 'boat' ? rev * 0.45 : rev)), onFinish: () => { audio.updateBike(0, 0); done(); }
      });
    })
  });
  fishSys.richAt = (x, z) => { let b = 0, d0 = 1e9; for (const q of world.layout.zones) { const d = Math.hypot(q.x - x, q.z - z); if (d < d0) { d0 = d; b = q.rich; } } return b; };
  applyLoadouts(physics, prog.state);

  hud.load('Đang gọi cần thủ dậy…', 25);
  /** `preview`: chỉ dựng hình cho coi, chưa phải của mình nên không lưu và không có kỹ năng. */
  const setCharacter = async (id: string, preview = false) => {
    const c = isCharacter(id) && (preview || prog.owns(id)) ? id : 'angler_m';
    await angler.setCharacter(c);
    if (preview && !prog.owns(c)) return;
    const free = !!prog.fx.trait.freeExits; cfg.character = c; prog.saveSettings();
    if (ready) { applyPerks(); if (free !== !!prog.fx.trait.freeExits) await guards.spawnForMap(heatNow()); }
  };
  let ready = false;
  await setCharacter(cfg.character);

  const maxDpr = () => Math.min(window.devicePixelRatio, cfg.quality === 'ultra' ? 1.5 : cfg.quality === 'high' ? 1.25 : cfg.quality === 'medium' ? 1.0 : 0.85);
  let res = 1, slowFor = 0;
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const dpr = maxDpr() * res;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    world.water.resize(w, h);
    post.resize(w, h, dpr);
  };
  let paintTitle = () => {};
  const applySettings = () => {
    angler.baseFov = cfg.fov;
    angler.mouseSens = cfg.mouseSens;
    angler.invertY = cfg.invertY;
    angler.holdToReel = cfg.holdToReel;
    angler.cameraOnlyLockOn = cfg.cameraOnlyLockOn;
    camera.fov = cfg.fov;
    camera.updateProjectionMatrix();
    renderer.toneMapping = cfg.quality === 'very_low' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    world.water.reflections = cfg.reflections && cfg.quality !== 'very_low';
    world.atmosphere.setShadowQuality(cfg.quality);
    world.water.setQuality(cfg.quality);
    sky.density = cfg.quality === 'ultra' ? 1 : cfg.quality === 'high' ? 0.8 : cfg.quality === 'medium' ? 0.45 : 0.22;
    post.setQuality(cfg.quality);
    audio.setVolume(cfg.volume);
    audio.setMusicVolume(cfg.musicVolume);
    res = 1;
    resize();
    paintTitle();
  };
  applySettings();
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', () => paintTitle());

  // ───── Nối các hệ thống ─────
  physics.onEvent = (m, k) => { if (k !== 'info' && k !== 'alert') hud.toast(m, k); }; // 'alert' đã có khung riêng giữa màn hình
  fishSys.onEvent = (m, k) => hud.toast(m, k);
  guards.onEvent = (m, k) => hud.toast(m, k);
  guards.onBark = (m, d) => hud.bark(m, d);
  guards.onRadio = () => audio.playRadio();
  guards.onWhistle = () => { audio.playWhistle(); angler.shake(0.3); };
  angler.onSplashIn = v => { world.spawnSplash(angler.root.position.clone().setY(0), v); audio.playSplash(v); };
  angler.onPaddle = (pos, power) => { world.spawnRipple(pos, 0.45 + power * 0.25); if (power > 0.5) world.spawnSplash(pos, 0.2 * power); audio.playPaddle(power > 0.75); };
  physics.onSplashdown = () => { world.spawnSplash(physics.lurePos, 0.8); audio.playSplash(0.7); guards.noise(physics.lurePos.x, physics.lurePos.z, 6); };
  physics.onCounterSurgePrompt = () => { audio.playCounterSurgeAlert(); angler.shake(0.35); };
  physics.onCounterSurge = () => prog.counterSurge();
  const snapped = physics.onLineSnapped;
  physics.onLineSnapped = () => { snapped?.(); audio.playSnap(); angler.shake(1); };
  fishSys.onSplash = (p, s) => { world.spawnSplash(p, s); if (p.distanceTo(angler.root.position) < 45) audio.playSplash(s * 0.8); };
  fishSys.onRise = (p, s) => { world.spawnRipple(p, s); if (physics.nibbleTimer > 0) audio.playNibble(); };
  angler.onCutLine = () => { audio.playSnap(); hud.toast('Cắt dây, bỏ con cá lại.', 'warn'); };
  angler.onStrikeAttempt = () => fishSys.spookOnEarlyStrike();
  angler.onLandPressed = () => fishSys.tryLand();
  physics.onTwitch = () => { const top = physics.active.lure.column === 'Topwater'; world.spawnRipple(physics.lurePos, top ? 0.4 : 0.15); audio.playTwitch(top); };
  fishSys.onFollow = () => audio.playSwirl(0.5);
  fishSys.onRefuse = (why, rhythm) => {
    if (!coach.show('refuse')) return;
    hud.toast(why === 'overwork' ? 'Giật dồn dập quá, cá sợ bỏ đi.' : why === 'bored' ? 'Mồi nằm yên lâu quá, cá chán.' : why === 'shore' ? 'Cá theo tới sát bờ rồi quay ra.' : `Cá chê cách rê này. Con đó thích ${RHYTHM_VI[rhythm]}.`, 'info', 3.4);
  };
  // Cá ra dấu trước khi chạy, đổi hướng, lắc đầu: nước sôi lên, cần rung, có tiếng.
  physics.onTell = kind => {
    const at = fishSys.heroPos.clone().setY(0);
    if (kind === 'shake') guards.noise(at.x, at.z, 12);
    world.spawnRipple(at, kind === 'shake' ? 0.9 : 0.6);
    if (kind !== 'turn' && fishSys.heroPos.y > -3) world.spawnSplash(at, kind === 'shake' ? 0.35 : 0.5);
    audio.playTell(kind);
  };
  // Khựng hình và quay chậm chỉ chạm vào thời gian của game, không đụng tới nhịp vẽ.
  let stopT = 0, slowT = 0, slowCd = 0, hadFight = false;
  const jumped = physics.onJump;
  physics.onJump = () => { jumped?.(); guards.noise(fishSys.heroPos.x, fishSys.heroPos.z, 18); if (cfg.juice && slowCd <= 0 && fishSys.heroWeightKg > 4) { slowT = 0.5; slowCd = 9; } };
  const timeScale = (dt: number) => {
    slowCd -= dt;
    if (stopT > 0) { stopT -= dt; return 0.04; }
    if (slowT > 0) { slowT -= dt; return 0.35; }
    return 1;
  };

  let shown: CatchRecord | null = null;
  fishSys.onCatch = rec => {
    const out = prog.recordCatch(rec, current.mapId, angler.isCrouching);
    shown = rec;
    coach.landed();
    audio.playCatchFanfare();
    angler.showCatch(singleFish(rec.species, rec.morph, rec.lengthCm / 100), rec.lengthCm / 100);
    hud.card(rec, { ...out, valueVnd: prog.saleValue(out.valueVnd, current.mapId) });
  };
  const finishCatch = (keep: boolean) => {
    if (!shown) return;
    if (keep) { prog.keepFish(shown); hud.toast(`${shown.species.commonNameVI} vào giỏ. Mang ra lối thoát để bán, bản đồ [M] có đánh dấu.`, 'good'); }
    else {
      const xp = prog.releaseFish(shown);
      hud.toast(`Đã thả ${shown.species.commonNameVI}. Nhận ${xp} kinh nghiệm.`, 'good');
      const p = angler.root.position.clone().add(new THREE.Vector3(Math.sin(angler.root.rotation.y) * 4, 0, Math.cos(angler.root.rotation.y) * 4));
      if (world.sampleTerrainHeight(p.x, p.z) < 0) { world.spawnSplash(p.setY(0), 1); audio.playSplash(1); }
    }
    shown = null;
    angler.hideCatch();
    hud.card(null);
  };
  hud.el('h-card').addEventListener('click', e => { const a = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null; if (a) finishCatch(a.dataset.act === 'keep'); });

  prog.onQuestCompleted = q => { audio.playCoin(); hud.toast(`Xong nhiệm vụ "${q.title}", thưởng ${formatVnd(q.rewardVnd)}`, 'good', 6); };
  prog.onLevelUp = l => hud.toast(`Lên cấp ${l}! ${prog.waitingMaps(maps).length ? 'Mang cá thoát ra được là mở hồ mới.' : 'Xem thêm nhân vật [P], nâng cấp [N].'}`, 'good', 6);
  prog.onUnlock = c => { audio.playCoin(); hud.toast(`Mở khoá ${c.name}, ${c.job.toLowerCase()}! Kỹ năng: ${c.skill}. Bấm [P] để đổi người.`, 'good', 8); };
  eco.onThunder = (d, near) => { audio.playThunder(d, near); if (near > 0.6) angler.shake(0.18); };
  guards.tracks = () => { const n = prints.now(); return prints.trail.map(q => ({ x: q.x, z: q.z, age: n - q.t })); };
  guards.onTracks = () => { if (coach.show('tracks')) hud.toast('Đất ướt in dấu chân, họ đang lần theo! Lội nước, đi trên sàn hoặc đi khom là đứt dấu.', 'warn', 6); };
  // ───── Đêm, chỉ tiêu và màn phạt ─────
  const queue: Panel[] = [];
  const slowHud = () => hud.slow({ map: current.displayNameVI, eco, p: physics, fish: fishSys, angler, guards, prog, trip, mapId: current.mapId });
  const mini = new MiniMap();
  /** Người gác chỉ hiện khi đang đuổi hoặc lục tìm mình, hoặc nhờ nâng cấp Tai mắt, kỹ năng dò thám. */
  const miniMarks = () => {
    const hot = guards.alarmed, me = angler.root.position, all = guards.guards.map(q => q.root.position);
    const near = (r: number) => all.filter(q => Math.hypot(q.x - me.x, q.z - me.z) < r);
    const chasers = hot ? [...(guards.drone.flying ? [guards.drone.pos] : []), ...(guards.boat.active ? [guards.boat.pos] : [])] : [];
    return { me, yaw: angler.yaw, watched: trip.knowsWatched ? guards.watchedExit : -1, hot, guards: hot || trip.skill.revealT > 0 ? all : prog.fx.intel >= 3 ? near(45) : [], chasers, skiffs: world.movers.filter(q => q !== angler.skiff), stashed: (i: number) => prog.stashOf(`${current.mapId}:${i}`).length > 0 };
  };
  const showPanel = (p: Panel) => {
    if (hud.panelOpen) { queue.push(p); return; }
    clearInput(); document.exitPointerLock();
    slowHud(); if (cfg.miniMap) mini.draw(hud.el('h-mini') as HTMLCanvasElement, world, miniMarks()); // thời gian sắp dừng: tiền và chỉ tiêu sau bảng phải là số mới
    hud.panel(p, () => { const n = queue.shift(); if (n) showPanel(n); else setTimeout(() => { if (!hud.panelOpen) lock(); }); });
  };
  const penaltyPanel = () => showPanel({
    title: 'Ba đêm liền không đủ cá', tone: 'bad', body: `<p>Đầu nậu hết kiên nhẫn. Nợ ${formatVnd(prog.state.debt)}. Chọn cách trả:</p><p>Cấp, sổ cá, bản đồ và đồ đã mua vẫn giữ nguyên, chọn cách nào cũng sạch nợ được.</p>`,
    buttons: [
      { label: 'Đi lao động công ích: nhặt 12 món rác, xoá hết nợ, không có tiền', act: () => { prog.setPenalty('labour'); eco.timeOfDay = 7; void travel(current); } },
      { label: 'Chuyến trả nợ: một đêm truy quét gắt nhất, đồ nghề cơ bản, mang ra một con cá lớn', act: () => { prog.setPenalty('heist'); eco.timeOfDay = 20; prog.state.basket = []; applyLoadouts(physics, prog.state); void travel(current); } }
    ]
  });
  const settleDawn = () => {
    const d = prog.endNight(); applyLoadouts(physics, prog.state);
    showPanel({
      title: d.ok ? `Đêm ${d.n}: đủ chỉ tiêu` : `Đêm ${d.n}: hụt chỉ tiêu`, tone: d.ok ? 'good' : 'bad',
      body: `<ul><li>Đã giao <b>${formatVnd(d.delivered)}</b> trên ${formatVnd(d.quota)}</li>${d.ok ? '' : `<li>Phần thiếu cộng 20%, nợ thêm <b>${formatVnd(d.added)}</b>. Tổng nợ ${formatVnd(d.debt)}</li>`}${!d.ok && d.misses === 1 ? '<li>Hụt thêm đêm nữa là bị giữ một bộ cần</li>' : ''}${d.misses === 2 ? `<li>Bị giữ bộ ${physics.slots[d.held]?.slotName.split('(')[0].replace(/^[^:]*:\s*/, '').trim()} tới khi trả đủ nợ, trả ở màn hình tạm dừng</li>` : ''}</ul>`,
      buttons: [{ label: 'Tiếp tục', act: () => { if (d.penalty) penaltyPanel(); } }]
    });
  };
  /** Theo dõi đồng hồ: 18 giờ mở đêm mới, 6 giờ sáng chốt sổ. */
  const watchClock = () => {
    const st = prog.state, h = eco.timeOfDay; st.clock = h;
    if (st.settings.relaxed && !st.penalty) { if (st.night.active) { st.night.active = false; st.night.delivered = 0; } return; }
    if (st.penalty === 'heist') { if (!isNight(h)) { eco.timeOfDay = 20; trip.heistTimeout(); } return; }
    if (st.penalty) return;
    if (!st.night.active && h >= 18) { prog.startNight(); hud.toast(`Đêm ${st.night.n} bắt đầu. Phải giao ${formatVnd(st.night.quota)} tiền cá trước 6 giờ sáng.`, 'alert', 7); }
    else if (st.night.active && !isNight(h)) settleDawn();
  };
  const rest = (h: number) => {
    const from = eco.timeOfDay, fwd = (h - from + 24) % 24; physics.resetToIdle();
    const over = prog.state.night.active && fwd >= (6 - from + 24) % 24;
    eco.timeOfDay = h; menus.show('none');
    if (over) settleDawn(); else lock();
    watchClock(); guards.stand(10); angler.resetPosition();
  };

  // ───── Bản đồ ─────
  let current: MapManifestRecord = maps.find(m => m.mapId === prog.state.lastMapId) ?? maps[0];
  let loading = true;
  const compileBoth = (what: THREE.Object3D) => {
    renderer.compile(what, camera, scene);
    renderer.setRenderTarget(world.water.reflectionTarget);
    renderer.compile(what, camera, scene);
    renderer.setRenderTarget(null);
  };
  /** Chuyến trả nợ luôn chơi ở mức nóng nhất. */
  const heatNow = () => (prog.state.penalty === 'heist' ? 3 : prog.heatOf(current.mapId));
  const applyPerks = () => { angler.fx = guards.fx = prog.fx; guards.tune = prog.difficulty; angler.rain01 = eco.rain01; fishSys.biteMult = prog.fx.trait.bite ?? 1; fishSys.bigBonus = prog.fx.trait.big ?? 0; if (prog.fx.intel >= 1) trip.knowsWatched = true; };
  const difficultyChanged = () => { applyPerks(); void guards.spawnForMap(heatNow()).then(() => trip.begin(false)); };
  /** Vẽ thử mọi vật kể cả vật sau lưng và vật đang ẩn vì ở xa, để hình khối và ảnh lên card đồ hoạ trước khi vào chơi, không dồn vào khung đầu tiên. */
  const uploadAll = async () => {
    const seen = new Set<string>(), todo: THREE.Mesh[] = [];
    scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return; const k = m.geometry.uuid + m.material.uuid; if (!seen.has(k)) { seen.add(k); todo.push(m); } });
    for (let i = 0; i < todo.length; i += 60) { // từng nhóm một, để cảnh xe máy còn chen được vào card đồ hoạ
      const part = todo.slice(i, i + 60).map(m => ({ m, v: m.visible, c: m.frustumCulled }));
      for (const p of part) { p.m.visible = true; p.m.frustumCulled = false; }
      draw();
      for (const p of part) { p.m.visible = p.v; p.m.frustumCulled = p.c; }
      await new Promise(r => setTimeout(r));
    }
    fresh = true;
  };
  const loadMap = async (map: MapManifestRecord) => {
    loading = true;
    angler.releaseInput();
    physics.resetToIdle();
    guards.group.visible = false;
    const [ok] = await Promise.all([world.buildForMap(map), assets.ensureFish(species.filter(s => s.biomes.includes(map.biomeId)))]);
    if (!ok) return;
    current = map;
    selectedMap = map;
    ride.progress('Đang thả cá & bố trí bờ hồ…', 68);
    eco.configureForMap(map);
    audio.setShore(map.biomeId === 'AlpineMountainStream' ? 'stream' : eco.salinityPPT > 30 ? 'sea' : 'lap');
    physics.world = { bedHeight: world.sampleTerrainHeight, snags: world.submergedSnags };
    angler.resetPosition();
    sonar.reset();
    fishSys.populateForMap(map, world.submergedSnags, world.sampleTerrainHeight);
    if (prog.state.hunted === map.mapId) { prog.setHunted(''); prog.addHeat(map.mapId, 1); hud.toast('Lần trước bỏ chạy giữa chừng, vùng này nóng thêm một nấc.', 'warn', 6); }
    applyPerks();
    await guards.spawnForMap(heatNow());
    trip.begin(true); prints.clear();
    guards.group.visible = true;
    prog.visitMap(map.mapId);
    step(1 / 60);
    // Biên dịch shader khi màn che còn đang hiện để vào game không khựng.
    ride.progress('Đang biên dịch ánh sáng & mặt nước…', 88);
    camera.updateMatrixWorld();
    // Ảnh soi bóng dùng bộ shader khác với màn hình, nên phải biên dịch cả hai, chạy song song.
    compileBoth(scene);
    const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[], t0 = performance.now();
    while (performance.now() - t0 < 15000 && !programs.every(p => p.isReady())) await new Promise(r => setTimeout(r, 12));
    mini.build(world);
    await uploadAll();
    guards.warm(draw);
    loading = false;
  };
  let selectedMap: MapManifestRecord = current;
  /** Chạy clip cỡi xe máy tới hồ câu song song với quá trình nạp bản đồ 3D. */
  const rideToMap = async (m: MapManifestRecord, needLoad: boolean) => {
    audio.unlock();
    audio.silence();
    let doneResolve!: () => void;
    const rideDone = new Promise<void>(r => { doneResolve = r; });
    ride.start(
      { map: m, anglerName: characterOf(cfg.character).name, timeOfDay: eco.timeOfDay, rain01: eco.rain01 },
      { onSpeed: (s, rev) => audio.updateBike(s, rev), onFinish: () => { audio.updateBike(0, 0); doneResolve(); } }
    );
    // Nhường 1 khung để cảnh xe máy hiện lên ngay lập tức trước khi nạp tài nguyên nặng.
    await new Promise(r => setTimeout(r, 140));
    if (needLoad) {
      ride.progress(`Đang nạp ${m.displayNameVI}…`, 28);
      try { await loadMap(m); } catch (e) { console.error(e); hud.toast('Không mở được bản đồ này.', 'warn'); loading = false; }
    } else {
      ride.progress(`Đang tiến gần ${m.displayNameVI}…`, 60);
      await new Promise(r => setTimeout(r, 420));
    }
    ride.markLoaded();
    await rideDone;
  };
  const travel = async (m: MapManifestRecord) => {
    menus.show('none');
    await rideToMap(m, true);
    lock();
  };

  // ───── Nhập liệu ─────
  const keys = new Set<string>(), pressed = new Set<string>(), look = { x: 0, y: 0 };
  const mouse = { lmbDown: false, lmbHeld: false, lmbUp: false, rmbDown: false, rmbHeld: false };
  let locked = false, title = true;
  let titleEl: HTMLDivElement | null = null;
  let setTitleVisible = (_on: boolean) => {};
  const isFullscreen = () => (window.desktopApp ? window.desktopApp.isFullscreen() : !!document.fullscreenElement);
  const setFullscreen = (on: boolean) => {
    if (window.desktopApp) window.desktopApp.setFullscreen(on);
    else if (on && !document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
    else if (!on && document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    if (title) paintTitle();
  };
  const clearInput = () => { keys.clear(); pressed.clear(); look.x = look.y = 0; mouse.lmbDown = mouse.lmbHeld = mouse.lmbUp = mouse.rmbDown = mouse.rmbHeld = false; angler.releaseInput(); };
  const lock = () => { audio.unlock(); if (!menus.open && !title) { const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } };
  const openMenu = (t: Tab, fromTitle = false) => {
    clearInput();
    menus.show(t, fromTitle);
    if (fromTitle) setTitleVisible(false);
    document.exitPointerLock();
  };
  const resume = () => {
    const wasTitle = menus.titleMode;
    menus.show('none');
    if (wasTitle || title) { setTitleVisible(true); paintTitle(); }
    else lock();
  };
  const backToTitle = () => {
    menus.show('none');
    clearInput();
    document.exitPointerLock();
    physics.resetToIdle();
    title = true;
    setTitleVisible(true);
    paintTitle();
  };
  const quitApp = () => { store.flush(); if (window.desktopApp) window.desktopApp.quit(); else window.close(); };
  let applyGfxBusy = false;
  const applyGraphics = async () => {
    if (applyGfxBusy) return;
    applyGfxBusy = true;
    const prevLoading = loading;
    loading = true;
    const qNames: Record<typeof cfg.quality, string> = { very_low: 'Rất thấp', medium: 'Vừa', high: 'Cao', ultra: 'Siêu thực' };
    hud.gfxLoad(true, `Đang áp dụng đồ hoạ: ${qNames[cfg.quality]}`, 'Đang điều chỉnh độ phân giải & bóng đổ…', 24);
    // Nhường 2 khung để lớp loading hiện mượt trên màn hình trước khi GPU biên dịch lại shader.
    await new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    try {
      applySettings();
      hud.gfxLoad(true, `Đang áp dụng đồ hoạ: ${qNames[cfg.quality]}`, 'Đang biên dịch shader ánh sáng & mặt nước…', 62);
      await new Promise<void>(r => requestAnimationFrame(() => r()));
      camera.updateMatrixWorld();
      compileBoth(scene);
      const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[], t0 = performance.now();
      while (performance.now() - t0 < 12000 && !programs.every(p => p.isReady())) {
        const done = programs.filter(p => p.isReady()).length;
        hud.gfxLoad(true, `Đang áp dụng đồ hoạ: ${qNames[cfg.quality]}`, 'Đang biên dịch shader ánh sáng & mặt nước…', 62 + (done / Math.max(1, programs.length)) * 30);
        await new Promise(r => setTimeout(r, 16));
      }
      fresh = true;
      draw();
      hud.gfxLoad(true, `Đang áp dụng đồ hoạ: ${qNames[cfg.quality]}`, 'Hoàn tất!', 100);
      await new Promise(r => setTimeout(r, 140));
    } finally {
      hud.gfxLoad(false);
      loading = prevLoading;
      applyGfxBusy = false;
    }
  };
  const menus: Menus = new Menus({
    maps, species, prog, store, physics, currentMap: () => current, info: () => hud.gpuLine,
    travel: m => void travel(m), resume, rest,
    chart: c => drawPaperMap(c, world, { player: { x: angler.root.position.x, z: angler.root.position.z, yaw: angler.yaw }, watched: trip.knowsWatched ? guards.watchedExit : -1, heat: heatNow(), stashed: i => prog.stashOf(`${current.mapId}:${i}`).length, guards: prog.fx.intel >= 2 ? guards.guards.map(q => q.root.position) : [] }),
    locked: () => (guards.alarmed ? 'Đang bị truy đuổi, cắt đuôi xong mới nghỉ hoặc đi nơi khác được.' : prog.state.penalty ? 'Đang trong màn phạt, xong mới nghỉ hoặc đi nơi khác được.' : ''),
    loadoutChanged: () => applyLoadouts(physics, prog.state), perksChanged: applyPerks, difficultyChanged, settingsChanged: applySettings, graphicsChanged: applyGraphics,
    setCharacter: async (id: string) => { await setCharacter(id); if (title) paintTitle(); },
    coin: () => audio.playCoin(),
    isFullscreen, setFullscreen, backToTitle, quitApp,
    selectedMap: () => selectedMap,
    pickTitleMap: (m: MapManifestRecord) => { selectedMap = m; resume(); }
  });

  document.addEventListener('pointerlockchange', () => {
    const was = locked;
    locked = document.pointerLockElement === canvas;
    // Bấm Esc: trình duyệt tự nhả chuột, mở luôn màn hình tạm dừng.
    if (was && !locked && !menus.open && !hud.panelOpen && !title && !loading && !ride.isOpen) openMenu('pause');
  });
  canvas.addEventListener('click', () => { if (!locked && !loading && !hud.panelOpen) lock(); });
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); store.flush(); } });
  let onTitleKey = (_code: string) => {};
  const TAB_KEYS: Record<string, Tab> = { KeyM: 'maps', KeyB: 'shop', Tab: 'shop', KeyN: 'skills', KeyH: 'log', KeyO: 'settings', KeyP: 'people' };
  window.addEventListener('keydown', e => {
    if (['Tab', 'Space', 'AltLeft', 'AltRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (ride.isOpen) { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') ride.skip(); return; }
    if (loading) return;
    if (title) { onTitleKey(e.code); return; }
    if (hud.panelOpen) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) hud.pickPanel(Number(n[1]) - 1); return; }
    if (e.code in TAB_KEYS && !shown && !trip.mash) { const t = TAB_KEYS[e.code]; if (menus.tab === t) resume(); else openMenu(t); return; }
    if (menus.open) { if (e.code === 'Escape') { if (menus.confirmingQuit) menus.cancelQuit(); else resume(); } return; }
    if (e.code === 'Escape' && !shown && !trip.mash) { openMenu('pause'); return; }
    if (shown) { if (e.code === 'KeyG' || e.code === 'Enter') finishCatch(true); else if (e.code === 'KeyT') finishCatch(false); return; }
    pressed.add(e.code);
    keys.add(e.code);
    switch (e.code) {
      case 'KeyL': hud.showSonar = !hud.showSonar; break;
      case 'KeyV': sonar.cycleMode(); break;
      case 'KeyK': sonar.toggleSpotLock(sonarInput()); break;
      case 'BracketLeft': sonar.adjustRange(-15); break;
      case 'BracketRight': sonar.adjustRange(15); break;
      case 'KeyJ': hud.showQuests = !hud.showQuests; break;
      case 'KeyI': cfg.quickKeys = !cfg.quickKeys; prog.saveSettings(); break;
      case 'KeyU': angler.underwaterToggle = !angler.underwaterToggle; break;
      case 'Backquote': angler.lockOnEnabled = !angler.lockOnEnabled; break;
      case 'KeyQ': angler.markCastSpot(); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': physics.equipSlot(Number(e.code[5]) - 1); break;
    }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  // Chrome thỉnh thoảng bắn ra một cú nhảy chuột rất lớn, bỏ qua.
  window.addEventListener('mousemove', e => { if (locked && Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) { look.x += e.movementX; look.y += e.movementY; } });
  window.addEventListener('mousedown', e => {
    if (!locked || menus.open || title) return;
    audio.unlock();
    if (e.button === 0) mouse.lmbDown = mouse.lmbHeld = true;
    if (e.button === 2) mouse.rmbDown = mouse.rmbHeld = true;
    if (e.button === 3) physics.triggerCounterSurge();
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0 && mouse.lmbHeld) { mouse.lmbHeld = false; mouse.lmbUp = true; }
    if (e.button === 2) mouse.rmbHeld = false;
  });
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('wheel', e => {
    if (menus.open || title || shown) return;
    physics.adjustDrag(e.deltaY < 0 ? 0.04 : -0.04);
  }, { passive: true });

  // ───── Vòng lặp ─────
  const sonarCtx = (hud.el('sonar-canvas') as HTMLCanvasElement).getContext('2d', { willReadFrequently: true })!; // vẽ bằng CPU: khung nhỏ, và không tranh GPU với cảnh 3D
  const sonarInput = (): SonarInput => ({
    origin: angler.root.position, yaw: angler.yaw, lure: physics.lurePos, fish: fishSys, bed: world.sampleTerrainHeight, salinityPPT: eco.salinityPPT,
    lureWet: physics.phase === 'LureInWater' || physics.phase === 'BiteWindow' || physics.phase === 'FishHooked'
  });
  let clockT = 1, last = performance.now(), elapsed = 0, hudT = 0, sonarT = 0, frames = 0, fpsT = 0, fps = 60, wasBite = false;
  const prev = new THREE.Vector3();

  // Máy yếu hoặc nóng máy: hạ nhẹ độ nét nhưng giữ tối thiểu 0.85 để hình không bao giờ bị vỡ hạt.
  function tuneResolution() {
    const full = maxDpr();
    if (!cfg.autoRes) { if (res !== 1) { res = 1; renderer.setPixelRatio(full); post.resize(window.innerWidth, window.innerHeight, full); } return; }
    slowFor = !loading && !menus.open && !document.hidden && fps < 32 ? slowFor + 1 : 0;
    if (slowFor >= 6 && res > 0.85) { res = Math.max(0.85, res - 0.08); slowFor = 0; const dpr = full * res; renderer.setPixelRatio(dpr); post.resize(window.innerWidth, window.innerHeight, dpr); }
  }

  function step(dt: number) {
    elapsed += dt;
    eco.tick(dt, elapsed);
    guards.air.sight = eco.sight; guards.air.hear = eco.hear; guards.air.rain = angler.rain01 = eco.rain01;
    const cur = eco.sampleCurrentXZ(physics.lurePos);
    physics.windWorld.copy(eco.windWorld);
    physics.currentXZ.copy(cur);
    if (!title) {
      prev.copy(angler.root.position);
      trip.tick(dt, keys, pressed);
      if (!trip.canFish) { mouse.lmbDown = false; pressed.delete('KeyX'); }
      angler.tick(dt, keys, pressed, look, mouse, fishSys.hasHero ? fishSys.heroWeightKg : 0, eco.sunElevationDeg);
      audio.updateSteps(dt, Math.hypot(angler.root.position.x - prev.x, angler.root.position.z - prev.z) / dt, angler.isCrouching);
      const at = angler.root.position; prints.tick(dt, at, angler.root.rotation.y, (eco.wet01 > 0.35 || world.biomeId === 'ArcticIceTundra') && !angler.isCrouching && !angler.hidden && !angler.skiff && at.y - world.sampleTerrainHeight(at.x, at.z) < 0.12 && world.biomeId !== 'UrbanHarbor', at.y < 0.03, world.biomeId === 'ArcticIceTundra');
      if (angler.frozen) guards.tickScuffle(dt, trip.senseOf(), angler.humanoid, angler.grip);
      else if (!shown) guards.tick(dt, trip.senseOf(), eco.lightIntensity01, world.atmosphere.night01, heatNow(), eco.windWorld.length());
      const pan = (p: THREE.Vector3) => { const dx = p.x - camera.position.x, dz = p.z - camera.position.z, d = Math.hypot(dx, dz) || 1; return (-Math.cos(angler.yaw) * dx + Math.sin(angler.yaw) * dz) / d; }, me = angler.root.position, dr = guards.drone, bo = guards.boat;
      audio.updatePursuit(dt, dr.flying ? { d: dr.pos.distanceTo(me), pan: pan(dr.pos) } : null, bo.active ? { d: bo.pos.distanceTo(me), pan: pan(bo.pos), v: bo.speed } : null, guards.hunting || !!guards.inspect, guards.nearestGuardDistM);
      if ((clockT -= dt) <= 0) { clockT = 1; watchClock(); }
    } else {
      // Màn hình mở đầu: máy quay lượn chậm quanh nhân vật
      const p = angler.root.position, a = 0.55 + Math.sin(elapsed * 0.12) * 0.22;
      angler.showGear(false);
      angler.humanoid?.play('idle', 1, 0.2);
      angler.humanoid?.update(dt); angler.root.rotation.y = Math.PI - a + 0.35; // quay mặt ra cho thấy đang chọn ai
      guards.lights.stage(p, angler.root.rotation.y, world.atmosphere.night01);
      camera.position.set(p.x + Math.sin(a) * 3.4, p.y + 1.7, p.z - Math.cos(a) * 3.4);
      camera.position.y = Math.max(camera.position.y, world.sampleTerrainHeight(camera.position.x, camera.position.z) + 0.6);
      camera.lookAt(p.x + 0.9, p.y + 1.35, p.z + 3);
    }
    pressed.clear();
    look.x = look.y = 0;
    mouse.lmbDown = mouse.lmbUp = mouse.rmbDown = false;
    world.tick(dt, elapsed, eco.windWorld.length(), cur, angler.polarizedActive, { timeOfDay: eco.timeOfDay, sunElevationDeg: eco.sunElevationDeg, cloudCover01: eco.cloudCover01, wx: { rain: eco.rain01, wet: eco.wet01, fog: eco.fog01, snow: eco.snow01, flash: eco.flash01 } }, angler.root.position);
    sky.tick(dt, eco.rain01, eco.snow01, eco.windWorld, camera.position); audio.updateRain(eco.rain01);
    fishSys.tick(dt, elapsed, angler.root.position, angler.noiseRadiusM, angler.shadow01, world.sampleTerrainHeight);

    const fighting = !!physics.fight;
    if (fighting !== hadFight) {
      hadFight = fighting;
      if (fighting) { if (cfg.juice) stopT = 0.075; angler.shake(0.3); audio.playHookset(); }
      else if (!shown) coach.lost();
    }
    const follow = fishSys.following;
    angler.followFish = follow ? fishSys.heroPos : null;
    world.follower.update(dt, elapsed, follow || fighting ? fishSys.heroPos : null, fishSys.heroHeading, fishSys.heroLengthM, Math.hypot(fishSys.heroVel.x, fishSys.heroVel.z), 1 - world.atmosphere.night01);

    audio.updateDcWhine(physics.dcWhinePitch);
    if (physics.phase === 'Winding') audio.updateDrag(dt, 3.4);
    audio.updateAmbience(dt, world.water.amp, eco.windWorld.length(), world.atmosphere.night01, world.look.treeCount > 30 ? 1 : 0.25, guards.nearestGuardDistM < 20, eco.timeOfDay, eco.surfaceTempC > 18);
    const bite = physics.phase === 'BiteWindow';
    if (bite && !wasBite) audio.playBite();
    wasBite = bite;
    if (physics.fight) {
      const load = physics.lineTensionKg / getEffectiveLineStrengthKg(physics.active.line, physics.abrasionWear01);
      audio.updateDrag(dt, physics.fight.lineSpeedMps);
      audio.updateTensionWarning(dt, load);
      if (load > 0.85) angler.shake(dt * 2.4);
    }
  }
  let tick = 0, fresh = true, wetView = true;
  /** Quay lưng vào bờ mà chạy thì không thấy nước, khỏi tốn công vẽ ảnh phản chiếu. */
  function seesWater() {
    const p = camera.position, e = camera.matrixWorld.elements, yaw = Math.atan2(-e[8], -e[10]), half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + 0.08;
    for (let a = -3; a <= 3; a++) { const s = Math.sin(yaw + (a / 3) * half), c = Math.cos(yaw + (a / 3) * half); for (const d of [0.5, 4, 9, 16, 26, 42, 70, 110, 170]) if (world.sampleTerrainHeight(p.x + s * d, p.z + c * d) < 0.02) return true; }
    return false;
  }
  function draw() {
    renderer.info.reset();
    // Hai phần nặng thay phiên nhau: khung này vẽ bóng đổ, khung sau vẽ bóng nước.
    const even = (tick++ & 1) === 0;
    const was = wetView; wetView = angler.underwaterToggle || seesWater();
    if ((wetView && (!even || !was)) || fresh || !world.water.reflections) world.water.renderReflection(renderer, scene, camera);
    renderer.shadowMap.needsUpdate = even || fresh;
    fresh = false;
    post.render(scene, camera, {
      sunDir: world.atmosphere.sunDir,
      sunColor: world.atmosphere.sun.color,
      day01: world.atmosphere.day01,
      night01: world.atmosphere.night01,
      exposure: world.atmosphere.exposure,
      cloud01: eco.cloudCover01
    });
  }

  // Mũi chỉ: có cá trong giỏ hoặc đang bị đuổi thì chỉ lối thoát gần nhất, đang bị đuổi thì chỉ thêm hai chỗ nấp.
  const _p = new THREE.Vector3();
  function updateMarks() {
    const me = angler.root.position, L = world.layout, hot = guards.alarmed, d = (q: { x: number; z: number }) => Math.hypot(q.x - me.x, q.z - me.z), list: { x: number; y: number; z: number; text: string; cls: string }[] = [];
    if (!shown && !angler.hidden && prog.state.penalty !== 'labour') {
      if (hot || prog.state.basket.length) { const e = L.exits.map((q, i) => ({ q, bad: trip.knowsWatched && i === guards.watchedExit })).sort((a, b) => d(a.q) + (a.bad ? 200 : 0) - d(b.q) - (b.bad ? 200 : 0))[0]; if (e) list.push({ x: e.q.x, y: e.q.y + 2.2, z: e.q.z, text: `${e.q.name} ${d(e.q).toFixed(0)} m`, cls: e.bad ? 'bad' : 'exit' }); }
      if (hot) for (const q of L.hides.filter(q => d(q) < 60 && d(q) > 1.5).sort((a, b) => d(a) - d(b)).slice(0, 2)) list.push({ x: q.x, y: q.y + 1.9, z: q.z, text: `${HIDE_VI[q.kind]} ${d(q).toFixed(0)} m`, cls: 'hide' });
      if (!hot && prog.fx.intel >= 3) { const q = guards.guards.map(k => k.root.position).filter(k => d(k) < 45).sort((a, b) => d(a) - d(b))[0]; if (q) list.push({ x: q.x, y: q.y + 2.1, z: q.z, text: `người gác ${d(q).toFixed(0)} m`, cls: 'guard' }); }
      if (trip.skill.revealT > 0) { for (const k of guards.guards.map(k => k.root.position).filter(k => d(k) < 80).sort((a, b) => d(a) - d(b)).slice(0, 5)) list.push({ x: k.x, y: k.y + 2.1, z: k.z, text: `gác ${d(k).toFixed(0)} m`, cls: 'guard' }); if (guards.drone.flying && d(guards.drone.pos) < 110) list.push({ x: guards.drone.pos.x, y: guards.drone.pos.y, z: guards.drone.pos.z, text: `drone ${d(guards.drone.pos).toFixed(0)} m`, cls: 'guard' }); }
    } else if (prog.state.penalty === 'labour') { const t = trip.trash.slice().sort((a, b) => d(a) - d(b))[0]; if (t) list.push({ x: t.x, y: t.m.position.y + 1.1, z: t.z, text: `rác ${d(t).toFixed(0)} m`, cls: 'exit' }); }
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < 9; i++) {
      const q = list[i]; if (!q) { hud.mark(i, null); continue; }
      _p.set(q.x, q.y, q.z).project(camera); const back = _p.z > 1; let x = (back ? -_p.x : _p.x) * 0.5 + 0.5, y = -_p.y * 0.5 + 0.5; if (back) y = 0.86;
      if (back) x = x < 0.5 ? 0.07 : 0.93;
      hud.mark(i, { x: Math.max(0.07, Math.min(0.93, x)) * w, y: Math.max(0.16, Math.min(0.86, y)) * h, text: q.text, cls: q.cls });
    }
  }

  const unlockOnce = () => audio.unlock();
  window.addEventListener('pointerdown', unlockOnce, { once: true });
  window.addEventListener('keydown', unlockOnce, { once: true });
  if (window.desktopApp) audio.unlock();

  const NO_KEYS = new Set<string>();
  function frame(now: number) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw);
    last = now;
    frames++; fpsT += raw;
    if (fpsT >= 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; hud.perf(fps, gpu); tuneResolution(); }
    if (document.hidden) { audio.silence(); audio.updateMusic(dt, 'none', 0); return; }
    if (ride.isOpen) { audio.updateMusic(dt, ride.escape?.hunted ? 'chase' : 'day', ride.escape?.hunted ? 0.7 : 0.34); return; }
    if (loading) { audio.updateMusic(dt, title ? 'lobby' : 'day', 0.45); return; }
    const paused = (menus.open && !title) || hud.panelOpen;
    hud.visible(!title && (!paused || hud.panelOpen));
    // Bị ghì chặt mà bảng chọn đang mở: thời gian dừng, nhưng hai người vẫn thở và vẫn níu nhau chứ không đứng hình.
    if (paused && angler.grip && !menus.open) { audio.silence(); audio.updateMusic(dt, 'chase', 0.55); look.x = look.y = 0; angler.tick(dt, NO_KEYS, NO_KEYS, look, mouse, 0, eco.sunElevationDeg); guards.tickScuffle(dt, trip.senseOf(), angler.humanoid, angler.grip); draw(); return; }
    if (paused) { audio.silence(); audio.updateMusic(dt, world.atmosphere.night01 > 0.45 ? 'night' : 'day', 0.42); return; } // Dừng hẳn: cá, bảo vệ, thời gian đều đứng yên, GPU nghỉ
    if (title) {
      audio.updateMusic(dt, 'lobby', menus.open ? 0.55 : 0.95);
    } else {
      const tense = guards.alarmed || (!!physics.fight && fishSys.heroWeightKg >= 10);
      const mood = tense ? 'chase' : world.atmosphere.night01 > 0.45 ? 'night' : 'day';
      const duck = guards.nearestGuardDistM < 20 && !guards.alarmed ? 0.42 : 1;
      audio.updateMusic(dt, mood, duck);
    }
    step(dt * timeScale(dt));
    draw();
    if (title) return;
    hud.fast(dt, physics, trip, guards);
    updateMarks();
    if ((hudT += dt) >= 0.1) { hudT = 0; slowHud(); }
    if (prog.state.settings.miniMap && (tick & 1)) mini.draw(hud.el('h-mini') as HTMLCanvasElement, world, miniMarks());
    if (hud.sonarVisible && (sonarT += dt) >= 0.1) {
      sonarT = 0;
      sonar.render(sonarCtx, sonarInput());
      hud.el('h-sonar-mode').textContent = `${SONAR_LABEL[sonar.mode]} · ${sonar.displayRangeM} m`;
      hud.el('h-sonar-n').textContent = `${sonar.detectedFish} cá`;
      hud.el('h-sonar-lock').textContent = sonar.spotLock ? 'đã khoá chỗ' : 'khoá chỗ';
    }
  }

  if (new URLSearchParams(location.search).has('debug')) {
    Object.assign(window, { __g: { THREE, renderer, scene, camera, physics, eco, world, fishSys, angler, guards, trip, prog, store, sonar, sky, prints, ride, setCharacter, watchClock, settleDawn, rest, penaltyPanel, maps, species, loadMap, travel, assets, keys, mouse, pressed, menus, hud, coach, audio, step, draw, finishCatch, fps: () => fps, res: () => res, ready: () => !loading } });
  }

  eco.timeOfDay = prog.state.clock;
  hud.load(current.displayNameVI, 55);
  await loadMap(current); ready = true; prog.checkUnlocks();
  setTimeout(() => { compileBoth(world.warmUp()); ride.warm({ map: current, anglerName: '', timeOfDay: eco.timeOfDay, rain01: 1 }); }, 300);
  sonar.render(sonarCtx, sonarInput()); // vẽ thử một lần khi màn che còn hiện, lần đầu trong lúc chơi khỏi khựng
  hud.load('Xong', 100);

  const t = (titleEl = document.createElement('div'));
  t.id = 'title';
  let pick = Math.max(0, CHARACTERS.findIndex(c => c.id === angler.activeCharacterId)), busy = false;
  const qualLabel: Record<typeof cfg.quality, string> = { very_low: 'Rất thấp', medium: 'Vừa', high: 'Cao', ultra: 'Siêu thực' };
  const startPlay = async () => {
    if (busy) return;
    busy = true;
    if (angler.activeCharacterId !== cfg.character) await setCharacter(cfg.character);
    title = false;
    menus.show('none');
    guards.lights.stage(null);
    t.classList.add('hide');
    await rideToMap(selectedMap, selectedMap.mapId !== current.mapId);
    angler.showGear(true);
    angler.resetPosition();
    busy = false;
    lock();
    if (prog.state.penalty === 'choose') penaltyPanel();
  };
  const stepPick = async (delta: number) => {
    if (busy) return;
    busy = true;
    pick = (pick + delta + CHARACTERS.length) % CHARACTERS.length;
    paintTitle();
    await setCharacter(CHARACTERS[pick].id, true);
    busy = false;
  };
  const stepMap = (delta: number) => {
    const avail = maps.filter(m => prog.canVisit(m, maps));
    if (!avail.length) return;
    const idx = Math.max(0, avail.findIndex(m => m.mapId === selectedMap.mapId));
    selectedMap = avail[(idx + delta + avail.length) % avail.length];
    paintTitle();
  };
  setTitleVisible = (on: boolean) => {
    if (!titleEl) return;
    if (on) {
      pick = Math.max(0, CHARACTERS.findIndex(c => c.id === angler.activeCharacterId));
      titleEl.classList.remove('hide');
    } else titleEl.classList.add('hide');
  };
  paintTitle = () => {
    if (!title) return;
    const idx = CHARACTERS.findIndex(c => c.id === angler.activeCharacterId);
    if (!busy && idx >= 0 && menus.open) pick = idx;
    const c = CHARACTERS[pick], own = prog.owns(c.id), n = CHARACTERS.filter(q => prog.owns(q.id)).length;
    const fs = isFullscreen();
    const sm = selectedMap, salt = sm.salinityPPT > 15 ? 'nước mặn' : sm.salinityPPT > 2 ? 'nước lợ' : 'nước ngọt';
    const openMapsCount = maps.filter(m => prog.canVisit(m, maps)).length;
    t.innerHTML = `
      <div class="title-top">
        <div class="title-meta"><span>v${version}</span><span>Cấp ${prog.state.level}</span><b>${formatVnd(prog.state.cashVnd)}</b><span>Đồ hoạ: ${qualLabel[cfg.quality]}</span></div>
        <button data-t="settings" title="Mở cài đặt (O)">⚙ Cài đặt<kbd>O</kbd></button>
        <button data-t="fs" title="Toàn màn hình (F11)">${fs ? '🗗 Cửa sổ' : '⛶ Toàn màn hình'}</button>
        <button data-t="mute" title="Bật/tắt âm thanh">${cfg.volume > 0 ? '🔊' : '🔇'}</button>
        <button data-t="escmenu" title="Menu Hệ thống (Esc)">☰ Hệ thống<kbd>Esc</kbd></button>
        <button data-t="quit" class="title-quit-top" title="Thoát game">⏻ Thoát</button>
      </div>
      <h1>Câu Trộm Cá</h1>
      <p>Câu trộm, bỏ giỏ, chạy ra lối thoát mới bán được. Có người gác, có drone, và có một món nợ phải trả mỗi đêm.</p>
      <div class="cast ${own ? '' : 'locked'}">
        <button data-n="-1" aria-label="Người trước">‹</button>
        <div><b>${c.name}</b><span>${c.job}</span><em>${c.active ? '<kbd>G</kbd>' : ''}${c.skill}: ${c.say}</em>${own ? '' : unlockText(c, prog)}</div>
        <button data-n="1" aria-label="Người sau">›</button>
        <footer class="cast-foot"><span>${pick + 1}/${CHARACTERS.length} · đã mở ${n} · <kbd>←</kbd><kbd>→</kbd> đổi người</span><button data-t="people" class="cast-all">Xem cả ${CHARACTERS.length} người</button></footer>
      </div>
      <div class="map-pick">
        <button data-m="-1" aria-label="Hồ trước">‹</button>
        <div class="map-pick-card" style="--tint:${/^#[0-9a-f]{6}$/i.test(sm.waterTintHex) ? sm.waterTintHex : '#3b5c49'}">
          <div><b>${sm.displayNameVI}</b><small>${sm.country} · ${salt} · ${sm.baseWaterTempC.toFixed(0)}°C · ${openMapsCount}/${maps.length} hồ</small></div>
          <button data-t="maps" class="map-pick-btn">Đổi hồ <kbd>M</kbd></button>
        </div>
        <button data-m="1" aria-label="Hồ sau">›</button>
      </div>
      <div class="who diff">${DIFFICULTIES.map(q => `<button data-d="${q.id}" class="${q === prog.difficulty ? 'act' : ''}" title="${q.note}" ${q !== prog.difficulty && (prog.state.basket.length || prog.state.penalty) ? 'disabled' : ''}>${q.name}</button>`).join('')}</div>
      <div class="title-acts">
        <button id="btn-start-play">${own ? (prog.state.totalCaught ? 'Lên xe câu tiếp' : 'Lên xe đi câu') : `Lên xe bằng ${characterOf(cfg.character).name}`}</button>
        <button data-t="maps" class="title-sec">Bản đồ</button>
        <button data-t="settings" class="title-sec">Cài đặt</button>
        <button data-t="controls" class="title-sec">Điều khiển</button>
        <button data-t="quit" class="title-sec quit">⏻ Thoát game</button>
      </div>`;
  };
  onTitleKey = (code: string) => {
    if (code === 'Escape') {
      if (menus.confirmingQuit) { menus.cancelQuit(); return; }
      if (menus.open) { resume(); return; }
      openMenu('pause', true); return;
    }
    if (code === 'KeyM') { if (menus.tab === 'maps') resume(); else openMenu('maps', true); return; }
    if (code === 'KeyO') { if (menus.tab === 'settings') resume(); else openMenu('settings', true); return; }
    if (code === 'KeyH') { if (menus.tab === 'controls') resume(); else openMenu('controls', true); return; }
    if (code === 'KeyP') { if (menus.tab === 'people') resume(); else openMenu('people', true); return; }
    if (menus.open) return;
    if (code === 'ArrowLeft' || code === 'KeyA') void stepPick(-1);
    else if (code === 'ArrowRight' || code === 'KeyD') void stepPick(1);
    else if (code === 'Enter') void startPlay();
  };
  paintTitle();
  t.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button');
    if (busy || !b) return;
    if (b.dataset.n) { await stepPick(Number(b.dataset.n)); }
    else if (b.dataset.m) { stepMap(Number(b.dataset.m)); }
    else if (b.dataset.buy) { if (prog.buyCharacter(b.dataset.buy)) { audio.unlock(); audio.playCoin(); await setCharacter(b.dataset.buy); } paintTitle(); }
    else if (b.dataset.d) { if (prog.setDifficulty(Number(b.dataset.d))) difficultyChanged(); paintTitle(); }
    else if (b.dataset.t === 'maps') openMenu('maps', true);
    else if (b.dataset.t === 'settings') openMenu('settings', true);
    else if (b.dataset.t === 'controls') openMenu('controls', true);
    else if (b.dataset.t === 'people') openMenu('people', true);
    else if (b.dataset.t === 'escmenu') openMenu('pause', true);
    else if (b.dataset.t === 'fs') setFullscreen(!isFullscreen());
    else if (b.dataset.t === 'mute') { cfg.volume = cfg.volume > 0 ? 0 : 0.8; prog.saveSettings(); applySettings(); }
    else if (b.dataset.t === 'quit') { setTitleVisible(false); menus.openQuitConfirm(true); }
    else if (b.id === 'btn-start-play') await startPlay();
  });
  hud.el('menu-root').after(t);
  hud.cover(false);
  last = performance.now();
  requestAnimationFrame(frame);
}

bootstrap().catch(err => {
  console.error('[CauTromCa] Không khởi động được:', err);
  const p = document.getElementById('load-status');
  if (p) p.textContent = `Không khởi động được game: ${err?.message ?? err}`;
});
