import * as THREE from 'three';
import './styles.css';
import { loadCanonicalDatasets, MapManifestRecord } from './data/dataLoader';
import { FishingPhysicsEngine, getEffectiveLineStrengthKg } from './physics/fishingPhysics';
import { CatchRecord, EcoWeatherEngine, TwoTierFishSystem } from './ecosystem/ecosystem';
import { singleFish } from './fish/fishMesh';
import { WorldSceneBuilder } from './world/worldBuilder';
import { NO_REFLECT_LAYER } from './world/water';
import { CHARACTER_PRESETS, CharacterPresetId, NarakaAnglerController } from './character/anglerController';
import { LiveScopeSonar, SONAR_LABEL, SonarInput } from './sonar/liveScopeSonar';
import { FishingAudioSynth } from './audio/soundSynth';
import { RealisticAssetManager } from './assets/assetManager';
import { PatrolGuardSystem } from './stealth/patrolGuardSystem';
import { SaveStore } from './save/saveStore';
import { formatVnd, Progression } from './progress/progression';
import { applyLoadouts } from './progress/catalog';
import { Hud } from './ui/hud';
import { Coach } from './ui/coach';
import { RHYTHM_VI } from './physics/lureRhythm';
import { Menus, Tab } from './ui/menus';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hud = new Hud(document.getElementById('hud-root')!);
  hud.load('Đang mở sổ câu…', 5);

  const { species, maps } = await loadCanonicalDatasets();
  const store = new SaveStore(), prog = new Progression(store), cfg = prog.state.settings;
  const coach = hud.coach = new Coach(store);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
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
  await assets.ensureProps(['fishing_lure']);
  const fishSys = new TwoTierFishSystem(scene, species, eco, physics);
  const angler = new NarakaAnglerController(scene, camera, physics, world, assets);
  const guards = new PatrolGuardSystem(scene, assets, world);
  applyLoadouts(physics, prog.state);

  hud.load('Đang gọi cần thủ dậy…', 25);
  const setCharacter = async (id: string) => {
    const c = CHARACTER_PRESETS.some(p => p.id === id) ? (id as CharacterPresetId) : 'angler_m';
    await angler.setCharacter(c);
    cfg.character = c;
    prog.saveSettings();
  };
  await setCharacter(cfg.character);

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    world.water.resize(w, h);
  };
  const applySettings = () => {
    angler.baseFov = cfg.fov;
    angler.holdToReel = cfg.holdToReel;
    angler.cameraOnlyLockOn = cfg.cameraOnlyLockOn;
    world.water.reflections = cfg.reflections;
    audio.setVolume(cfg.volume);
  };
  applySettings();
  resize();
  window.addEventListener('resize', resize);

  // ───── Nối các hệ thống ─────
  physics.onEvent = (m, k) => { if (k !== 'info' && k !== 'alert') hud.toast(m, k); }; // 'alert' đã có khung riêng giữa màn hình
  fishSys.onEvent = (m, k) => hud.toast(m, k);
  guards.onEvent = (m, k) => hud.toast(m, k);
  physics.onSplashdown = () => { world.spawnSplash(physics.lurePos, 0.8); audio.playSplash(0.7); };
  physics.onCounterSurgePrompt = () => { audio.playCounterSurgeAlert(); angler.shake(0.35); };
  physics.onCounterSurge = () => prog.counterSurge();
  const snapped = physics.onLineSnapped;
  physics.onLineSnapped = () => { snapped?.(); audio.playSnap(); angler.shake(1); };
  fishSys.onSplash = (p, s) => { world.spawnSplash(p, s); if (p.distanceTo(angler.root.position) < 45) audio.playSplash(s * 0.8); };
  fishSys.onRise = (p, s) => { world.spawnRipple(p, s); if (physics.nibbleTimer > 0) audio.playNibble(); };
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
    world.spawnRipple(at, kind === 'shake' ? 0.9 : 0.6);
    if (kind !== 'turn' && fishSys.heroPos.y > -3) world.spawnSplash(at, kind === 'shake' ? 0.35 : 0.5);
    audio.playTell(kind);
  };
  // Khựng hình và quay chậm chỉ chạm vào thời gian của game, không đụng tới nhịp vẽ.
  let stopT = 0, slowT = 0, slowCd = 0, hadFight = false;
  const jumped = physics.onJump;
  physics.onJump = () => { jumped?.(); if (cfg.juice && slowCd <= 0 && fishSys.heroWeightKg > 4) { slowT = 0.5; slowCd = 9; } };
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
    hud.card(rec, out);
  };
  const finishCatch = (keep: boolean) => {
    if (!shown) return;
    if (keep) { prog.keepFish(shown); hud.toast(`${shown.species.commonNameVI} vào giỏ. Bán ở cửa hàng [B].`, 'good'); }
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
  prog.onLevelUp = l => hud.toast(`Lên cấp ${l}! Có thể đã mở thêm bản đồ [M].`, 'good', 6);
  guards.onPlayerCaught = () => {
    const { fine, lost } = prog.caught();
    if (shown) { shown = null; angler.hideCatch(); hud.card(null); }
    physics.resetToIdle();
    angler.resetPosition();
    hud.toast(`Bị bảo vệ bắt! Phạt ${formatVnd(fine)}${lost ? ` và tịch thu ${lost} con cá trong giỏ` : ''}.`, 'alert', 7);
  };
  guards.onPlayerEscaped = () => hud.toast(`Cắt đuôi được bảo vệ, thưởng ${formatVnd(prog.escaped())}`, 'good');

  // ───── Bản đồ ─────
  let current: MapManifestRecord = maps.find(m => m.mapId === prog.state.lastMapId) ?? maps[0];
  let loading = true;
  const compileBoth = (what: THREE.Object3D) => {
    renderer.compile(what, camera, scene);
    renderer.setRenderTarget(world.water.reflectionTarget);
    renderer.compile(what, camera, scene);
    renderer.setRenderTarget(null);
  };
  const loadMap = async (map: MapManifestRecord) => {
    loading = true;
    angler.releaseInput();
    physics.resetToIdle();
    guards.group.visible = false;
    const [ok] = await Promise.all([world.buildForMap(map), assets.ensureFish(species.filter(s => s.biomes.includes(map.biomeId)))]);
    if (!ok) return;
    current = map;
    eco.configureForMap(map);
    audio.setShore(map.biomeId === 'AlpineMountainStream' ? 'stream' : eco.salinityPPT > 30 ? 'sea' : 'lap');
    physics.world = { bedHeight: world.sampleTerrainHeight, snags: world.submergedSnags };
    angler.resetPosition();
    sonar.reset();
    fishSys.populateForMap(map, world.submergedSnags, world.sampleTerrainHeight);
    await guards.spawnForMap(world.patrolWaypoints);
    guards.group.visible = true;
    prog.visitMap(map.mapId);
    step(1 / 60);
    // Biên dịch shader khi màn che còn đang hiện để vào game không khựng.
    camera.updateMatrixWorld();
    // Ảnh soi bóng dùng bộ shader khác với màn hình, nên phải biên dịch cả hai, chạy song song.
    compileBoth(scene);
    const programs = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[], t0 = performance.now();
    while (performance.now() - t0 < 15000 && !programs.every(p => p.isReady())) await new Promise(r => setTimeout(r, 12));
    draw();
    loading = false;
  };
  const travel = async (m: MapManifestRecord) => {
    menus.show('none');
    hud.load(`${m.country}…`, 60);
    hud.cover(true, m.displayNameVI);
    await new Promise(r => setTimeout(r, 460));
    try { await loadMap(m); } catch (e) { console.error(e); hud.toast('Không mở được bản đồ này.', 'warn'); loading = false; }
    hud.cover(false);
    lock();
  };

  // ───── Nhập liệu ─────
  const keys = new Set<string>(), pressed = new Set<string>(), look = { x: 0, y: 0 };
  const mouse = { lmbDown: false, lmbHeld: false, lmbUp: false, rmbDown: false, rmbHeld: false };
  let locked = false, title = true;
  const clearInput = () => { keys.clear(); pressed.clear(); look.x = look.y = 0; mouse.lmbDown = mouse.lmbHeld = mouse.lmbUp = mouse.rmbDown = mouse.rmbHeld = false; angler.releaseInput(); };
  const lock = () => { audio.unlock(); if (!menus.open && !title) { const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } };
  const openMenu = (t: Tab) => { clearInput(); menus.show(t); document.exitPointerLock(); };
  const resume = () => { menus.show('none'); lock(); };
  const menus: Menus = new Menus({
    maps, species, prog, store, physics, currentMap: () => current, info: () => hud.gpuLine,
    travel: m => void travel(m), resume,
    rest: h => { eco.timeOfDay = h; physics.resetToIdle(); resume(); },
    loadoutChanged: () => applyLoadouts(physics, prog.state), settingsChanged: applySettings, setCharacter, coin: () => audio.playCoin()
  });

  document.addEventListener('pointerlockchange', () => {
    const was = locked;
    locked = document.pointerLockElement === canvas;
    // Bấm Esc: trình duyệt tự nhả chuột, mở luôn màn hình tạm dừng.
    if (was && !locked && !menus.open && !title && !loading) openMenu('pause');
  });
  canvas.addEventListener('click', () => { if (!locked && !loading) lock(); });
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); store.flush(); } });
  const TAB_KEYS: Record<string, Tab> = { KeyM: 'maps', KeyB: 'shop', Tab: 'shop', KeyF: 'log', KeyO: 'settings' };
  window.addEventListener('keydown', e => {
    if (['Tab', 'Space', 'AltLeft', 'AltRight'].includes(e.code)) e.preventDefault();
    if (e.repeat || title || loading) return;
    if (e.code in TAB_KEYS && !shown) { const t = TAB_KEYS[e.code]; if (menus.tab === t) resume(); else openMenu(t); return; }
    if (menus.open) { if (e.code === 'Escape') resume(); return; }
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
  let last = performance.now(), elapsed = 0, hudT = 0, sonarT = 0, frames = 0, fpsT = 0, fps = 60, dayT = 0, wasBite = false;
  const prev = new THREE.Vector3();

  // Máy yếu hoặc nóng máy: hạ độ nét từng nấc để giữ nhịp, ưu tiên mượt hơn nét.
  const fullRes = Math.min(window.devicePixelRatio, 1.5);
  let res = 1, slowFor = 0;
  function tuneResolution() {
    if (!cfg.autoRes) { if (res !== 1) { res = 1; renderer.setPixelRatio(fullRes); } return; }
    slowFor = !loading && !menus.open && !document.hidden && fps < 50 ? slowFor + 1 : 0;
    if (slowFor >= 4 && res > 0.65) { res -= 0.1; slowFor = 0; renderer.setPixelRatio(fullRes * res); }
  }

  function step(dt: number) {
    elapsed += dt;
    eco.tick(dt, elapsed);
    const cur = eco.sampleCurrentXZ(physics.lurePos);
    physics.windWorld.copy(eco.windWorld);
    physics.currentXZ.copy(cur);
    if (!title) {
      prev.copy(angler.root.position);
      angler.tick(dt, keys, pressed, look, mouse, fishSys.hasHero ? fishSys.heroWeightKg : 0, eco.sunElevationDeg);
      audio.updateSteps(dt, Math.hypot(angler.root.position.x - prev.x, angler.root.position.z - prev.z) / dt, angler.isCrouching);
      if (!shown) guards.tick(dt, angler.root.position, angler.isCrouching, angler.rodStashed, !angler.rodStashed && physics.phase !== 'Idle', angler.noiseRadiusM, eco.lightIntensity01, world.atmosphere.night01);
    } else {
      // Màn hình mở đầu: máy quay lượn chậm quanh nhân vật
      const p = angler.root.position, a = 0.55 + Math.sin(elapsed * 0.12) * 0.22;
      angler.humanoid?.play('idle', 1, 0.2);
      angler.humanoid?.update(dt);
      camera.position.set(p.x + Math.sin(a) * 3.4, p.y + 1.7, p.z - Math.cos(a) * 3.4);
      camera.position.y = Math.max(camera.position.y, world.sampleTerrainHeight(camera.position.x, camera.position.z) + 0.6);
      camera.lookAt(p.x + 0.9, p.y + 1.35, p.z + 3);
    }
    pressed.clear();
    look.x = look.y = 0;
    mouse.lmbDown = mouse.lmbUp = mouse.rmbDown = false;
    world.tick(dt, elapsed, eco.windWorld.length(), cur, angler.polarizedActive, { timeOfDay: eco.timeOfDay, sunElevationDeg: eco.sunElevationDeg, cloudCover01: eco.cloudCover01 }, angler.root.position);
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
  let tick = 0, fresh = true;
  function draw() {
    renderer.info.reset();
    // Hai phần nặng thay phiên nhau: khung này vẽ bóng đổ, khung sau vẽ bóng nước.
    const even = (tick++ & 1) === 0;
    if (!even || fresh || !world.water.reflections) world.water.renderReflection(renderer, scene, camera);
    renderer.shadowMap.needsUpdate = even || fresh;
    fresh = false;
    renderer.render(scene, camera);
  }

  function frame(now: number) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw);
    last = now;
    frames++; fpsT += raw;
    if (fpsT >= 0.5) { fps = Math.round(frames / fpsT); frames = 0; fpsT = 0; hud.perf(fps, gpu); tuneResolution(); }
    if (loading) return;
    const paused = menus.open || document.hidden;
    hud.visible(!title && !paused);
    if (paused) { audio.silence(); return; } // Dừng hẳn: cá, bảo vệ, thời gian đều đứng yên, GPU nghỉ
    step(dt * timeScale(dt));
    draw();
    if (title) return;
    hud.fast(dt, physics);
    if ((hudT += dt) >= 0.1) { hudT = 0; hud.slow({ map: current.displayNameVI, eco, p: physics, fish: fishSys, angler, guards, prog }); }
    if (hud.sonarVisible && (sonarT += dt) >= 0.1) {
      sonarT = 0;
      sonar.render(sonarCtx, sonarInput());
      hud.el('h-sonar-mode').textContent = `${SONAR_LABEL[sonar.mode]} · ${sonar.displayRangeM} m`;
      hud.el('h-sonar-n').textContent = `${sonar.detectedFish} cá`;
      hud.el('h-sonar-lock').textContent = sonar.spotLock ? 'đã khoá chỗ' : 'khoá chỗ';
    }
    if ((dayT += dt) > 30) { dayT = 0; if (prog.refreshDaily()) hud.toast('Sang ngày mới, có nhiệm vụ mới.', 'good'); }
  }

  if (new URLSearchParams(location.search).has('debug')) {
    Object.assign(window, { __g: { THREE, renderer, scene, camera, physics, eco, world, fishSys, angler, guards, prog, store, sonar, maps, species, loadMap, travel, assets, keys, mouse, pressed, menus, hud, coach, audio, step, draw, finishCatch, fps: () => fps, res: () => res, ready: () => !loading } });
  }

  hud.load(current.displayNameVI, 55);
  await loadMap(current);
  setTimeout(() => compileBoth(world.warmUp()), 300);
  sonar.render(sonarCtx, sonarInput()); // vẽ thử một lần khi màn che còn hiện, lần đầu trong lúc chơi khỏi khựng
  hud.load('Xong', 100);

  const t = document.createElement('div');
  t.id = 'title';
  const paint = () => {
    t.innerHTML = `<h1>Câu Trộm Cá</h1><p>${current.displayNameVI}. Bảo vệ đang đi tuần, bán được cá trước khi bị bắt thì là của mình.</p>
      <div class="who">${CHARACTER_PRESETS.map(c => `<button data-c="${c.id}" class="${c.id === angler.activeCharacterId ? 'act' : ''}">${c.label}</button>`).join('')}</div>
      <button id="btn-start-play">${prog.state.totalCaught ? 'Câu tiếp' : 'Bắt đầu câu'}</button>`;
  };
  paint();
  t.addEventListener('click', async e => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.c) { await setCharacter(b.dataset.c); paint(); }
    else if (b?.id === 'btn-start-play') { title = false; t.remove(); angler.resetPosition(); lock(); }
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
