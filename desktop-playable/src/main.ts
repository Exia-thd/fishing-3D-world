import * as THREE from 'three';
import './styles.css';
import { BIOME_PROFILES, loadCanonicalDatasets, MapManifestRecord, SpeciesRecord } from './data/dataLoader';
import { FishingPhysicsEngine, getEffectiveLineStrengthKg } from './physics/fishingPhysics';
import { EcoWeatherEngine, TwoTierFishSystem } from './ecosystem/ecosystem';
import { WorldSceneBuilder } from './world/worldBuilder';
import { CHARACTER_PRESETS, CharacterPresetId, NarakaAnglerController } from './character/anglerController';
import { LiveScopeSonar } from './sonar/liveScopeSonar';
import { FishingAudioSynth } from './audio/soundSynth';
import { RealisticAssetManager } from './assets/assetManager';
import { PatrolGuardSystem } from './stealth/patrolGuardSystem';
import { DailyQuestManager } from './quests/dailyQuests';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLDivElement;

  hudRoot.innerHTML = `
    <div id="loading-overlay" class="welcome-overlay">
      <div class="welcome-box glass">
        <h1>CÂU TRỘM CÁ 3D — ABYSSAL HORIZON</h1>
        <p id="load-status">Đang nạp 12 quần xã bản đồ, cá nổi mặt nước & đội Bảo vệ tuần tra...</p>
        <div class="bar-bg" style="height:12px;"><div id="load-bar" class="bar-fill" style="background:linear-gradient(90deg,#12c2b2,#3b9eff);width:8%;"></div></div>
      </div>
    </div>
  `;

  const setLoad = (msg: string, pct: number) => {
    const st = document.getElementById('load-status');
    const bar = document.getElementById('load-bar');
    if (st) st.textContent = msg;
    if (bar) bar.style.width = `${pct}%`;
  };

  const { species, maps } = await loadCanonicalDatasets();
  let currentMap: MapManifestRecord = maps[0];

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  let gpuName = 'WebGL2 GPU';
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rawGpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      gpuName = rawGpu.replace(/^ANGLE \(([^,]+),\s*/, '').replace(/Direct3D.*$/, '').trim().slice(0, 32) || gpuName;
    }
  } catch {}

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(86, window.innerWidth / window.innerHeight, 0.12, 420);

  const hemiLight = new THREE.HemisphereLight(0xd2eeff, 0x3f4732, 0.72);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff4de, 1.85);
  sunLight.position.set(42, 66, 36);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 190;
  sunLight.shadow.camera.left = -58;
  sunLight.shadow.camera.right = 58;
  sunLight.shadow.camera.top = 58;
  sunLight.shadow.camera.bottom = -58;
  scene.add(sunLight);

  const assets = new RealisticAssetManager(renderer);
  await assets.loadManifest(setLoad);

  const audio = new FishingAudioSynth();
  const physics = new FishingPhysicsEngine();
  const eco = new EcoWeatherEngine();
  const world = new WorldSceneBuilder(scene, assets);
  const fishSys = new TwoTierFishSystem(scene, species, eco, physics, assets);
  const angler = new NarakaAnglerController(scene, camera, physics, world, assets);
  const guards = new PatrolGuardSystem(scene, assets, world);
  const quests = new DailyQuestManager();
  const sonar = new LiveScopeSonar();

  // Default to Tactical Ranger (100% native GLTF Idle/Walk/Run!)
  await angler.setCharacter('ranger');

  let toastMsg = 'Chào mừng! Nhắm vào vòng tròn cá nổi mặt nước, giữ [LMB] để ném — coi chừng Bảo vệ đi tuần!';
  let toastKind: 'info' | 'warn' | 'alert' | 'good' = 'info';
  let toastTimer = 7;

  const showToast = (msg: string, kind: 'info' | 'warn' | 'alert' | 'good' = 'info') => {
    toastMsg = msg;
    toastKind = kind;
    toastTimer = 5.5;
  };

  physics.onEvent = (msg, kind) => {
    showToast(msg, kind);
    if (msg.includes('PERFECT COUNTER-SURGE')) quests.recordCounterSurge();
  };
  fishSys.onEvent = showToast;
  guards.onEvent = showToast;

  physics.onSplashdown = () => {
    world.spawnSplash(physics.lurePos, 1.2);
    audio.playSplash(1.0);
  };
  physics.onCounterSurgePrompt = () => audio.playCounterSurgeAlert();
  fishSys.onSplash = (pos, sc) => {
    world.spawnSplash(pos, sc);
    audio.playSplash(sc);
  };
  fishSys.onCatch = (rec) => {
    audio.playCatchFanfare();
    const earned = quests.recordCatch(rec.weightKg, rec.morph, angler.isCrouching);
    showToast(`💰 LÊN CÁ! ${rec.species.commonNameVI} (${rec.weightKg.toFixed(1)} kg) — Bán được +${DailyQuestManager.formatVnd(earned)}!`, 'good');
  };
  quests.onQuestCompleted = (q) => {
    audio.playCatchFanfare();
    showToast(`🏆 HOÀN THÀNH NHIỆM VỤ: ${q.title} (+${DailyQuestManager.formatVnd(q.rewardVnd)})!`, 'good');
  };
  guards.onPlayerCaught = () => {
    const fine = quests.recordGuardCaughtFine();
    physics.resetToIdle();
    angler.resetPosition();
    showToast(`🚨 BỊ BẢO VỆ BẮT QUẢ TANG CÂU TRỘM! Phạt -${DailyQuestManager.formatVnd(fine)}! Hãy cúi [C] hoặc cất cần [X]!`, 'warn');
  };
  guards.onPlayerEscaped = () => {
    const bonus = quests.recordGuardEscape();
    showToast(`🕶 THOÁT KHỎI BẢO VỆ TUẦN TRA! Thưởng lén lút +${DailyQuestManager.formatVnd(bonus)}!`, 'good');
  };

  const loadMap = async (map: MapManifestRecord) => {
    currentMap = map;
    eco.configureForMap(map);
    await world.buildForMap(map);
    angler.resetPosition();
    physics.resetToIdle();
    fishSys.populateForMap(map, world.submergedSnags, world.sampleTerrainHeight);
    await guards.spawnForMap(world.patrolWaypoints);
    quests.recordMapVisited(map.mapId);
    showToast(`📍 ${map.displayNameVI} (${map.biomeId}) — Coi chừng Bảo vệ tuần tra & nhắm vòng cá nổi!`, 'good');
  };

  await loadMap(currentMap);

  const keys = new Set<string>();
  const justPressed = new Set<string>();
  let lookDelta = { x: 0, y: 0 };
  let lmbDown = false, lmbHeld = false, lmbUp = false, rmbDown = false, rmbHeld = false;
  let pointerLocked = false;
  let showWelcome = true;
  let showSonar = true;
  let showQuests = true;
  let activeModal: 'none' | 'tackle' | 'maps' | 'fishpedia' = 'none';
  let biomeFilter = 'ALL';

  const requestLock = () => {
    audio.unlock();
    if (activeModal === 'none' && !showWelcome) canvas.requestPointerLock?.();
  };

  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === canvas;
  });

  canvas.addEventListener('click', () => {
    if (!showWelcome && activeModal === 'none' && !pointerLocked) requestLock();
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!keys.has(e.code)) justPressed.add(e.code);
    keys.add(e.code);

    if (showWelcome) return;
    if (e.code === 'Tab') {
      activeModal = activeModal === 'tackle' ? 'none' : 'tackle';
      if (activeModal !== 'none') document.exitPointerLock?.();
      renderModal();
    } else if (e.code === 'KeyM') {
      activeModal = activeModal === 'maps' ? 'none' : 'maps';
      if (activeModal !== 'none') document.exitPointerLock?.();
      renderModal();
    } else if (e.code === 'KeyF') {
      activeModal = activeModal === 'fishpedia' ? 'none' : 'fishpedia';
      if (activeModal !== 'none') document.exitPointerLock?.();
      renderModal();
    } else if (e.code === 'KeyL') showSonar = !showSonar;
    else if (e.code === 'KeyJ') showQuests = !showQuests;
    else if (e.code === 'KeyU') angler.underwaterToggle = !angler.underwaterToggle;
    else if (e.code === 'Backquote') angler.lockOnEnabled = !angler.lockOnEnabled;
    else if (e.code === 'KeyQ') angler.markCastSpot();
    else if (e.code === 'Digit1') physics.equipSlot(0);
    else if (e.code === 'Digit2') physics.equipSlot(1);
    else if (e.code === 'Digit3') physics.equipSlot(2);
    else if (e.code === 'Digit4') physics.equipSlot(3);
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('mousemove', (e) => {
    if (pointerLocked) { lookDelta.x += e.movementX; lookDelta.y += e.movementY; }
  });
  window.addEventListener('mousedown', (e) => {
    if (!pointerLocked || activeModal !== 'none' || showWelcome) return;
    audio.unlock();
    if (e.button === 0) { lmbDown = true; lmbHeld = true; }
    if (e.button === 2) { rmbDown = true; rmbHeld = true; }
    if (e.button === 3) physics.triggerCounterSurge();
    if (e.button === 4) angler.lockOnEnabled = !angler.lockOnEnabled;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) { lmbHeld = false; lmbUp = true; }
    if (e.button === 2) rmbHeld = false;
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => {
    if (activeModal !== 'none') return;
    const dir = e.deltaY < 0 ? 0.05 : -0.05;
    if (physics.phase === 'Idle' || physics.phase === 'ChargingCast') physics.adjustBrake(dir);
    else physics.adjustDrag(dir);
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  hudRoot.innerHTML = `
    <div class="top-bar glass">
      <div>
        <div class="title-badge">🎣 CÂU TRỘM CÁ 3D — ABYSSAL HORIZON</div>
        <div id="hud-map-title" style="font-size:11.5px;color:#e8f6ff;margin-top:2px;"></div>
      </div>
      <div class="sub-telemetry" id="hud-env-pills"></div>
      <div style="display:flex;gap:5px;pointer-events:auto;">
        <button class="btn" id="btn-open-maps">[M] 100 Maps</button>
        <button class="btn" id="btn-open-fish">[F] 262 Cá</button>
        <button class="btn" id="btn-open-tackle">[Tab] Nhân vật & Cần</button>
      </div>
    </div>

    <div id="stealth-eye" class="stealth-eye-bar glass safe">
      <div id="stealth-eye-lbl">🟢 AN TOÀN — Bảo vệ cách xa</div>
      <div class="bar-bg" style="margin:4px 0 0;height:6px;"><div id="stealth-alert-bar" class="bar-fill" style="background:#2ee68a;width:0%;"></div></div>
    </div>

    <div class="quest-panel glass" id="quest-panel">
      <div class="section-title">
        <span>📋 NHIỆM VỤ HẰNG NGÀY [J]</span>
        <span id="hud-cash-lbl" style="color:#ffd954;">1.500.000đ</span>
      </div>
      <div id="hud-level-lbl" style="font-size:10.5px;color:#9cd6eb;margin-bottom:4px;"></div>
      <div id="quest-list-body"></div>
    </div>

    <div id="hud-toast" class="toast glass info" style="display:none;top:140px;"></div>
    <div class="crosshair"></div>

    <div class="sonar-mfd glass" id="sonar-panel">
      <div class="sonar-header">
        <span id="sonar-mode-lbl">LIVESCOPE FORWARD (48m)</span>
        <span id="sonar-fish-lbl">Cá: 0</span>
      </div>
      <canvas class="sonar-canvas" id="sonar-canvas" width="270" height="158"></canvas>
      <div class="sonar-controls">
        <button class="btn" id="btn-sonar-mode">Chế độ</button>
        <button class="btn" id="btn-sonar-minus">-10m</button>
        <button class="btn" id="btn-sonar-plus">+10m</button>
        <button class="btn" id="btn-sonar-lock">Spot-Lock</button>
      </div>
    </div>

    <div id="counter-surge-box" class="counter-surge-banner" style="display:none;">
      <div style="font-size:18px;font-weight:800;color:#ffe14d;">⚡ CÁ LẮC ĐẦU! NHẤN [E] NGAY ĐỂ GIỮ LƯỠI! ⚡</div>
      <div class="bar-bg" style="margin-top:8px;height:10px;"><div id="cs-bar" class="bar-fill" style="background:#ffe14d;width:100%;"></div></div>
    </div>

    <div id="fish-fight-box" class="fish-fight-bar glass" style="display:none;bottom:188px;">
      <div class="section-title">
        <span id="fight-species-lbl" style="color:#ffad66;">ĐANG DÒNG CÁ</span>
        <span id="fight-weight-lbl"></span>
      </div>
      <div class="bar-bg"><div id="fight-stamina-bar" class="bar-fill" style="background:linear-gradient(90deg,#ff5e3a,#ffb833);width:100%;"></div></div>
    </div>

    <div id="action-guide" class="action-guide-banner">👉 Nhắm vào vòng cá nổi mặt nước, GIỮ CHUỘT TRÁI [LMB] để ném cần!</div>

    <div class="bottom-left glass">
      <div class="section-title"><span>LÉN LÚT & THỂ LỰC</span><span id="hud-rig-lbl">CR_Exploration</span></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;">
        <span id="hud-stamina-lbl">Thể lực: 100%</span>
        <span id="hud-surface-lbl">Bờ Sỏi</span>
      </div>
      <div class="bar-bg"><div id="stamina-bar" class="bar-fill" style="background:#2be084;width:100%;"></div></div>
      <div id="hud-stealth-lbl" style="font-size:11px;color:#b2d7eb;margin-bottom:5px;"></div>
      <div style="font-size:10.5px;color:#93bcd1;line-height:1.45;">
        <b>WASD</b> Đi • <b>Shift</b> Chạy trốn • <b>Space</b> Nhảy/Leo đá<br/>
        <b>C</b> Cúi ẩn nấp • <b>X</b> Cất/Rút cần giả đi dạo<br/>
        <b>M</b> Đổi 100 Map • <b>J</b> Nhiệm vụ • <b>L</b> Sonar • <b>Esc</b> Chuột
      </div>
    </div>

    <div class="bottom-center glass">
      <div class="section-title"><span id="hud-phase-lbl">SẴN SÀNG CÂU</span><span id="hud-rod-bend-lbl">Cong cần: 0°</span></div>
      <div id="hud-lure-lbl" style="font-size:11px;color:#cde7f5;"></div>
      <div class="bar-bg"><div id="action-bar" class="bar-fill" style="background:#32e6d6;width:0%;"></div></div>
      <div class="slots-row" id="slots-row"></div>
    </div>

    <div class="bottom-right glass">
      <div class="section-title"><span>DÂY CÂU & CÔN MÁY</span><span id="hud-brake-lbl">DC 50%</span></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;">
        <span id="hud-tension-lbl">Căng dây: 0.0 / 22.0 kg</span>
        <span id="hud-abrasion-lbl">Mài mòn: 0%</span>
      </div>
      <div class="bar-bg"><div id="tension-bar" class="bar-fill" style="background:#38d9f0;width:0%;"></div></div>
      <div style="display:flex;justify-content:space-between;font-size:11px;">
        <span id="hud-spool-lbl">Ống dây: 100%</span>
        <span id="hud-ipt-lbl">IPT: 79 cm</span>
      </div>
      <div class="bar-bg"><div id="spool-bar" class="bar-fill" style="background:#4ca6ff;width:100%;"></div></div>
      <div id="hud-drag-lbl" style="font-size:11px;color:#cde7f5;"></div>
      <div id="hud-warn-lbl"></div>
    </div>

    <div id="modal-container"></div>

    <div id="welcome-overlay" class="welcome-overlay">
      <div class="welcome-box glass" style="width:650px;">
        <h1>🎣 CÂU TRỘM CÁ 3D — ABYSSAL HORIZON</h1>
        <p><b>Lén lút câu trộm cá khủng trên 100 thủy vực (12 địa hình riêng biệt)</b> • <b>262 loài cá</b>!<br/>
        Coi chừng <b>Bảo vệ tuần tra với đèn pin</b> — cúi ẩn nấp [C] hoặc cất cần [X] để không bị phạt tiền!</p>
        <div style="margin-bottom:12px;">
          <div style="font-size:11px;color:#7ee3ff;font-weight:700;margin-bottom:6px;">CHỌN NHÂN VẬT CẦN THỦ:</div>
          <div id="welcome-char-row" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;"></div>
        </div>
        <div class="controls-grid">
          <div><span class="kbd">Giữ Chuột Trái [LMB]</span>: Tụ lực ném vào vòng cá nổi & Thu dây</div>
          <div><span class="kbd">Chuột Phải [RMB]</span>: Giật đóng lưỡi khi phao chìm!</div>
          <div><span class="kbd">C / X</span>: Cúi ẩn nấp / Cất cần giả đi dạo né Bảo vệ</div>
          <div><span class="kbd">WASD + Shift + Space</span>: Chạy trốn Bảo vệ & leo ghềnh đá</div>
          <div><span class="kbd">E (khi báo vàng)</span>: Counter-Surge giữ lưỡi cá nhảy</div>
          <div><span class="kbd">M / F / Tab / J</span>: 100 Map / 262 Cá / Nhân vật / Nhiệm vụ</div>
        </div>
        <button class="play-btn" id="btn-start-play">VÀO CÂU TRỘM NGAY (HỒ TRỊ AN — MAP 01 / 100)</button>
      </div>
    </div>
  `;

  const el = (id: string) => document.getElementById(id)!;

  const renderWelcomeChars = () => {
    const row = el('welcome-char-row');
    row.innerHTML = CHARACTER_PRESETS.map(c => `
      <button class="btn ${angler.activeCharacterId === c.id ? 'active' : ''}" data-wchar="${c.id}" style="padding:8px 6px;line-height:1.3;">
        <div>${c.label}</div>
      </button>
    `).join('');
    row.querySelectorAll('[data-wchar]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await angler.setCharacter((btn as HTMLElement).dataset.wchar as CharacterPresetId);
        renderWelcomeChars();
      });
    });
  };
  renderWelcomeChars();

  el('btn-start-play').addEventListener('click', () => {
    showWelcome = false;
    el('welcome-overlay').style.display = 'none';
    requestLock();
  });
  el('btn-open-maps').addEventListener('click', () => { activeModal = 'maps'; document.exitPointerLock?.(); renderModal(); });
  el('btn-open-fish').addEventListener('click', () => { activeModal = 'fishpedia'; document.exitPointerLock?.(); renderModal(); });
  el('btn-open-tackle').addEventListener('click', () => { activeModal = 'tackle'; document.exitPointerLock?.(); renderModal(); });
  el('btn-sonar-mode').addEventListener('click', () => sonar.cycleMode());
  el('btn-sonar-minus').addEventListener('click', () => sonar.adjustRange(-10, eco.salinityPPT));
  el('btn-sonar-plus').addEventListener('click', () => sonar.adjustRange(10, eco.salinityPPT));
  el('btn-sonar-lock').addEventListener('click', () => {
    sonar.spotLock = !sonar.spotLock;
    el('btn-sonar-lock').classList.toggle('active', sonar.spotLock);
  });

  const slotsRow = el('slots-row');
  physics.slots.forEach((s, idx) => {
    const div = document.createElement('div');
    div.className = 'slot-card';
    div.textContent = s.slotName.split('(')[0].trim();
    div.addEventListener('click', () => physics.equipSlot(idx));
    slotsRow.appendChild(div);
  });

  const modalContainer = el('modal-container');
  const closeModal = () => {
    activeModal = 'none';
    modalContainer.innerHTML = '';
    requestLock();
  };

  function renderModal() {
    if (activeModal === 'none') { modalContainer.innerHTML = ''; return; }

    if (activeModal === 'tackle') {
      modalContainer.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card glass">
            <div class="section-title"><span style="font-size:14px;">NHÂN VẬT, BỘ CẦN & CÀI ĐẶT PC</span><button class="btn" id="m-close">Đóng</button></div>
            <div style="font-size:12px;color:#74d9f5;font-weight:700;">CHỌN NHÂN VẬT CẦN THỦ:</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
              ${CHARACTER_PRESETS.map(c => `
                <button class="btn ${angler.activeCharacterId === c.id ? 'active' : ''}" data-char="${c.id}" style="padding:8px;text-align:left;">
                  <b>${c.label}</b><br/><span style="font-size:10px;opacity:0.85;">${c.desc}</span>
                </button>`).join('')}
            </div>
            <div class="list-row">
              <span><b>Góc nhìn FOV (75° – 110°)</b>: <span id="fov-val">${angler.baseFov}°</span></span>
              <input type="range" id="fov-slider" min="75" max="110" value="${angler.baseFov}" style="width:260px;" />
            </div>
            <div class="list-row">
              <label><input type="checkbox" id="chk-cam-lock" ${angler.cameraOnlyLockOn ? 'checked' : ''}/> <b>Camera-Only Lock-on</b></label>
              <label><input type="checkbox" id="chk-hold-reel" ${angler.holdToReel ? 'checked' : ''}/> <b>Giữ chuột trái để thu dây</b></label>
            </div>
            <div class="modal-scroll">
              ${physics.slots.map((s, i) => `
                <div class="list-row" style="cursor:pointer;" data-slot="${i}">
                  <div>
                    <b>${s.slotName}</b> — ${s.rod.name}<br/>
                    <span style="color:#9cc9e0;">Máy: ${s.reel.name} • Dây: ${s.line.name} • Mồi: ${s.lure.name} (${s.lure.hookType})</span>
                  </div>
                  <button class="btn ${physics.activeSlotIdx === i ? 'active' : ''}">${physics.activeSlotIdx === i ? 'Đang cầm' : 'Chọn'}</button>
                </div>
              `).join('')}
            </div>
          </div>
        </div>`;
      el('m-close').onclick = closeModal;
      modalContainer.querySelectorAll('[data-char]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const cid = (btn as HTMLElement).dataset.char as CharacterPresetId;
          await angler.setCharacter(cid);
          showToast(`Đã đổi nhân vật: ${CHARACTER_PRESETS.find(x => x.id === cid)?.label}`, 'good');
          renderModal();
        });
      });
      (el('fov-slider') as HTMLInputElement).oninput = (ev) => {
        angler.baseFov = Number((ev.target as HTMLInputElement).value);
        el('fov-val').textContent = `${angler.baseFov}°`;
      };
      (el('chk-cam-lock') as HTMLInputElement).onchange = (ev) => { angler.cameraOnlyLockOn = (ev.target as HTMLInputElement).checked; };
      (el('chk-hold-reel') as HTMLInputElement).onchange = (ev) => { angler.holdToReel = (ev.target as HTMLInputElement).checked; };
      modalContainer.querySelectorAll('[data-slot]').forEach(node => {
        node.addEventListener('click', () => { physics.equipSlot(Number((node as HTMLElement).dataset.slot)); renderModal(); });
      });
      return;
    }

    if (activeModal === 'maps') {
      const biomeKeys = ['ALL', ...Object.keys(BIOME_PROFILES)];
      const filtered = biomeFilter === 'ALL' ? maps : maps.filter(m => m.biomeId === biomeFilter);
      modalContainer.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card glass">
            <div class="section-title"><span style="font-size:14px;">100 BẢN ĐỒ THẾ GIỚI (12 ĐỊA HÌNH RIÊNG BIỆT)</span><button class="btn" id="m-close">Đóng</button></div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${biomeKeys.map(b => `<button class="btn ${biomeFilter === b ? 'active' : ''}" data-biome="${b}">${b === 'ALL' ? 'Tất cả (100)' : BIOME_PROFILES[b].nameVI.slice(0, 22)}</button>`).join('')}
            </div>
            <div class="modal-scroll">
              ${filtered.map(m => `
                <div class="list-row" style="cursor:pointer;" data-map="${m.mapId}">
                  <div>
                    <b>${m.mapId} • ${m.displayNameVI}</b> <span style="color:#7ee3ff;">(${m.country})</span><br/>
                    <span style="color:#9cc9e0;">Quần xã: ${BIOME_PROFILES[m.biomeId]?.nameVI || m.biomeId} • ${m.baseWaterTempC}°C • ${m.primaryStyle}</span>
                  </div>
                  <button class="btn ${currentMap.mapId === m.mapId ? 'active' : ''}">Dịch chuyển</button>
                </div>
              `).join('')}
            </div>
          </div>
        </div>`;
      el('m-close').onclick = closeModal;
      modalContainer.querySelectorAll('[data-biome]').forEach(btn => {
        btn.addEventListener('click', () => { biomeFilter = (btn as HTMLElement).dataset.biome || 'ALL'; renderModal(); });
      });
      modalContainer.querySelectorAll('[data-map]').forEach(row => {
        row.addEventListener('click', () => {
          const target = maps.find(x => x.mapId === (row as HTMLElement).dataset.map);
          closeModal();
          if (target) {
            showToast(`⏳ Đang di chuyển tới ${target.displayNameVI}...`, 'info');
            void loadMap(target);
          }
        });
      });
      return;
    }

    if (activeModal === 'fishpedia') {
      modalContainer.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card glass">
            <div class="section-title"><span style="font-size:14px;">FISHPEDIA IGFA — ${species.length} LOÀI CÁ & CHIẾN LỢI PHẨM (${fishSys.catchHistory.length} CON)</span><button class="btn" id="m-close">Đóng</button></div>
            ${fishSys.catchHistory.length > 0 ? `
              <div style="background:rgba(16,66,52,0.5);padding:8px 10px;border-radius:8px;font-size:12px;">
                <b>Vừa câu trộm được:</b> ${fishSys.catchHistory.slice(0, 4).map(c => `${c.species.commonNameVI} (${c.weightKg.toFixed(1)} kg, ${c.morph})`).join(' • ')}
              </div>` : ''}
            <div class="modal-scroll">
              ${species.map((sp: SpeciesRecord) => `
                <div class="list-row">
                  <div>
                    <b>${sp.id} • ${sp.commonNameVI}</b> (${sp.commonNameEN}) — <i style="color:#8cd4ee;">${sp.scientificName}</i><br/>
                    <span style="color:#9cc9e0;">Kỷ lục IGFA: <b>${sp.maxIGFAWeightKg} kg</b> • Nhiệt độ: ${sp.tempMinC}–${sp.tempMaxC}°C • Chiến đấu: ${sp.fightArchetype}</span>
                  </div>
                  <span class="pill">${sp.habitat}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>`;
      el('m-close').onclick = closeModal;
    }
  }

  const sonarCanvas = el('sonar-canvas') as HTMLCanvasElement;
  const sonarCtx = sonarCanvas.getContext('2d')!;
  let lastTime = performance.now();
  let elapsed = 0;
  let hudAccum = 0;
  let sonarAccum = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;
  let currentFps = 60;

  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;

    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      currentFps = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
    }

    eco.tick(dt, elapsed);
    const cur = eco.sampleCurrentXZ(physics.lurePos);
    physics.windWorld.copy(eco.windWorld);
    physics.currentXZ.copy(cur);

    const sunRad = (Math.max(12, eco.sunElevationDeg) * Math.PI) / 180;
    const sunDir = new THREE.Vector3(Math.cos(sunRad) * 0.65, Math.sin(sunRad), Math.cos(sunRad) * 0.55).normalize();
    sunLight.position.copy(sunDir).multiplyScalar(95);
    sunLight.intensity = 0.78 + eco.lightIntensity01 * 1.45;

    if (!showWelcome && activeModal === 'none') {
      angler.tick(
        dt,
        keys,
        justPressed,
        lookDelta,
        { lmbDown, lmbHeld, lmbUp, rmbDown, rmbHeld },
        fishSys.hasHero ? fishSys.heroWeightKg : 0,
        eco.sunElevationDeg
      );
      const activeFishing = !angler.rodStashed && physics.phase !== 'Idle';
      guards.tick(dt, angler.root.position, angler.isCrouching, angler.rodStashed, activeFishing, angler.noiseRadiusM);
    }

    justPressed.clear();
    lookDelta.x = 0; lookDelta.y = 0;
    lmbDown = false; lmbUp = false; rmbDown = false;

    world.tick(dt, elapsed, eco.windWorld.length(), cur, angler.polarizedActive, sunDir);
    fishSys.tick(dt, elapsed, angler.root.position, angler.noiseRadiusM, angler.shadow01, world.sampleTerrainHeight);

    audio.updateDcWhine(physics.dcWhinePitch);
    audio.updateDragScream(dt, physics.lineTensionKg, physics.lastSpool.effectiveDragKg, physics.phase === 'FishHooked');

    sonarAccum += dt;
    if (showSonar) {
      el('sonar-panel').style.display = 'block';
      if (sonarAccum >= 0.066) {
        sonarAccum = 0;
        const lureWet = physics.phase === 'LureInWater' || physics.phase === 'BiteWindow' || physics.phase === 'FishHooked';
        sonar.render(sonarCtx, angler.root.position, angler.yaw, physics.lurePos, lureWet, fishSys, eco, world.sampleTerrainHeight);
        el('sonar-mode-lbl').textContent = `LIVESCOPE ${sonar.mode.toUpperCase()} (${Math.round(sonar.displayRangeM)}m)`;
        el('sonar-fish-lbl').textContent = `Cá thật: ${sonar.detectedFish}`;
      }
    } else {
      el('sonar-panel').style.display = 'none';
    }

    if (physics.counterSurgeActive) {
      el('counter-surge-box').style.display = 'block';
      el('cs-bar').style.width = `${Math.max(0, Math.min(100, (physics.counterSurgeTimer / 0.85) * 100))}%`;
    } else {
      el('counter-surge-box').style.display = 'none';
    }

    hudAccum += dt;
    if (hudAccum >= 0.1) {
      hudAccum = 0;
      const hh = Math.floor(eco.timeOfDay);
      const mm = Math.floor((eco.timeOfDay - hh) * 60);
      el('hud-map-title').textContent = `${currentMap.mapId} • ${currentMap.displayNameVI} (${currentMap.country})  |  ${currentFps} FPS • ${gpuName}`;
      el('hud-env-pills').innerHTML = `
        <span class="pill">🕒 ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span>
        <span class="pill">🌡 ${eco.surfaceTempC.toFixed(1)}°C</span>
        <span class="pill">💨 Gió ${eco.windWorld.length().toFixed(1)} m/s</span>
        <span class="pill">🌊 ${eco.tidalStage}</span>
      `;

      // Stealth Guard Eye Bar
      const eyeBox = el('stealth-eye');
      const alertPct = Math.round(guards.alertMeter01 * 100);
      el('stealth-alert-bar').style.width = `${alertPct}%`;
      if (guards.globalState === 'Chase') {
        eyeBox.className = 'stealth-eye-bar glass chase';
        el('stealth-eye-lbl').textContent = `🚨 BẢO VỆ ĐANG RƯỢT ĐUỔI! (${guards.nearestGuardDistM.toFixed(0)}m) — CHẠY [Shift]!`;
        el('stealth-alert-bar').style.background = '#ff3838';
      } else if (guards.globalState === 'Suspicious') {
        eyeBox.className = 'stealth-eye-bar glass suspicious';
        el('stealth-eye-lbl').textContent = `👀 BẢO VỆ NGHI NGỜ (${alertPct}%) — Cách ${guards.nearestGuardDistM.toFixed(0)}m • Cúi [C] hoặc Cất cần [X]!`;
        el('stealth-alert-bar').style.background = '#ffb02e';
      } else {
        eyeBox.className = 'stealth-eye-bar glass safe';
        const distTxt = guards.nearestGuardDistM < 90 ? `Bảo vệ gần nhất: ${guards.nearestGuardDistM.toFixed(0)}m` : 'Không thấy bảo vệ';
        const poseTxt = angler.rodStashed ? 'Đang cất cần [X]' : angler.isCrouching ? 'Đang cúi ẩn nấp [C]' : 'Đang đứng';
        el('stealth-eye-lbl').textContent = `🟢 AN TOÀN (${poseTxt}) • ${distTxt}`;
        el('stealth-alert-bar').style.background = '#2ee68a';
      }

      // Daily Quests Panel
      el('quest-panel').style.display = showQuests ? 'block' : 'none';
      if (showQuests) {
        el('hud-cash-lbl').textContent = DailyQuestManager.formatVnd(quests.state.cashVnd);
        el('hud-level-lbl').textContent = `Cấp Cần Thủ: Lv.${quests.state.level} • Đã câu: ${quests.state.totalCaught} con • Map đã đi: ${quests.state.visitedMaps.length}/100`;
        el('quest-list-body').innerHTML = quests.state.quests.map(q => `
          <div class="quest-item ${q.completed ? 'done' : ''}">
            <div style="display:flex;justify-content:space-between;">
              <b>${q.completed ? '✅' : '🎯'} ${q.title}</b>
              <span style="color:#ffd954;">+${(q.rewardVnd / 1000).toFixed(0)}k</span>
            </div>
            <div style="color:#a8cde0;font-size:10.5px;">${q.desc} (${q.progress}/${q.target})</div>
          </div>
        `).join('');
      }

      // Crystal-Clear 1-Line Action Guide Banner (Zero confusion!)
      const guide = el('action-guide');
      guide.className = 'action-guide-banner';
      if (guards.globalState === 'Chase') {
        guide.className = 'action-guide-banner bite';
        guide.textContent = '🚨 CHẠY TRỐN BẢO VỆ! Giữ [Shift + WASD] chạy ra xa hoặc nhảy leo đá!';
      } else if (angler.rodStashed) {
        guide.textContent = '🕶 Đang cất cần giả đi dạo (An toàn trước Bảo vệ) — Nhấn [X] để rút cần câu lại!';
      } else if (physics.phase === 'Idle') {
        guide.textContent = '👉 Nhắm vào VÒNG TRÒN CÁ NỔI trên mặt nước — GIỮ CHUỘT TRÁI [LMB] để ném cần!';
      } else if (physics.phase === 'ChargingCast') {
        guide.textContent = `🎯 THẢ CHUỘT TRÁI [LMB] để ném (${Math.round(physics.castCharge01 * 100)}%) — Nhấn [C] nếu muốn hủy!`;
      } else if (physics.phase === 'LureInFlight') {
        guide.textContent = '💨 Mồi đang bay ra mặt hồ...';
      } else if (physics.phase === 'LureInWater') {
        guide.textContent = '🎣 Phao đang nổi! Giữ [LMB] thu dây chậm hoặc đợi cá lao tới kéo chìm phao!';
      } else if (physics.phase === 'BiteWindow') {
        guide.className = 'action-guide-banner bite';
        guide.textContent = physics.active.lure.hookType === 'CircleHook'
          ? '⚡ PHAO CHÌM — CÁ CẮN MỒI! GIỮ CHUỘT TRÁI [LMB] THU ĐỀU ĐỂ ĐÓNG LƯỠI CIRCLE HOOK!'
          : '⚡ PHAO CHÌM — CÁ CẮN MỒI! NHẤN CHUỘT PHẢI [RMB] NGAY ĐỂ GIẬT CẦN!';
      } else if (physics.phase === 'FishHooked') {
        guide.textContent = '🔥 ĐANG DÒNG CÁ! Giữ [LMB] kéo cá vào bờ • Cuộn chuột chỉnh côn • Thấy báo [E] bấm [E] ngay!';
      }

      el('hud-rig-lbl').textContent = `${angler.activeRig} (${angler.baseFov}°)`;
      el('hud-stamina-lbl').textContent = `Thể lực: ${angler.stamina.toFixed(0)}%`;
      el('hud-surface-lbl').textContent = angler.surfaceLabel;
      el('stamina-bar').style.width = `${angler.stamina}%`;
      el('hud-stealth-lbl').textContent = `Tiếng động: ${angler.noiseRadiusM.toFixed(1)}m • Bóng đổ: ${(angler.shadow01 * 100).toFixed(0)}%`;

      el('hud-phase-lbl').textContent = angler.rodStashed ? 'ĐANG CẤT CẦN [X]' : `TRẠNG THÁI: ${physics.phase.toUpperCase()}`;
      el('hud-rod-bend-lbl').textContent = `Cong cần: ${physics.lastElastica.tipDeflectionDeg.toFixed(1)}° | U = ${physics.lastElastica.storedEnergyJ.toFixed(1)} J`;
      const barPct = physics.phase === 'ChargingCast' ? physics.castCharge01 * 100 : physics.presentationScore01 * 100;
      el('hud-lure-lbl').textContent = `${physics.active.lure.name} • Dây ra: ${physics.paidOutLineM.toFixed(1)}m`;
      el('action-bar').style.width = `${barPct}%`;

      Array.from(slotsRow.children).forEach((ch, idx) => ch.classList.toggle('active', idx === physics.activeSlotIdx));

      const maxLine = getEffectiveLineStrengthKg(physics.active.line, physics.abrasionWear01);
      const sp = physics.lastSpool;
      const tPct = Math.min(100, (physics.lineTensionKg / Math.max(0.5, maxLine)) * 100);
      el('hud-brake-lbl').textContent = `${physics.active.reel.brakeType} ${(physics.active.reel.brakeDial * 100).toFixed(0)}%`;
      el('hud-tension-lbl').textContent = `Căng dây: ${physics.lineTensionKg.toFixed(2)} / ${maxLine.toFixed(1)} kg`;
      el('hud-abrasion-lbl').textContent = `Mài mòn: ${(physics.abrasionWear01 * 100).toFixed(0)}%`;
      el('tension-bar').style.width = `${tPct}%`;
      el('tension-bar').style.background = tPct > 82 ? '#ff4b3e' : tPct > 55 ? '#ffba33' : '#38d9f0';

      el('hud-spool-lbl').textContent = `Ống dây: ${(sp.fillFraction * 100).toFixed(1)}% (${sp.remainingLineM.toFixed(0)}m)`;
      el('hud-ipt-lbl').textContent = `IPT: ${sp.cmPerTurn.toFixed(1)} cm`;
      el('spool-bar').style.width = `${sp.fillFraction * 100}%`;
      el('spool-bar').style.background = sp.isDepletionWarning ? '#ff6a33' : '#4ca6ff';
      el('hud-drag-lbl').textContent = `Côn ${sp.baseDragKg.toFixed(1)} → ${sp.effectiveDragKg.toFixed(1)} kg (+${sp.dragSurgePercent.toFixed(0)}%)`;

      let warnHtml = '';
      if (sp.isDepletionWarning) warnHtml += `<div class="warning-txt">⚠ Cạn >50% ống dây! Hãy cuộn chuột nới côn!</div>`;
      if (sp.isOverheating) warnHtml += `<div class="danger-txt">🔥 Quá nhiệt bộ côn (${sp.dragTempC.toFixed(0)}°C)!</div>`;
      el('hud-warn-lbl').innerHTML = warnHtml;

      if (fishSys.hasHero && fishSys.heroState === 'HookedFight' && fishSys.heroSpecies) {
        el('fish-fight-box').style.display = 'block';
        el('fight-species-lbl').textContent = `ĐANG DÒNG CÁ: ${fishSys.heroSpecies.commonNameVI} (${fishSys.heroSpecies.fightArchetype})`;
        el('fight-weight-lbl').textContent = `${fishSys.heroWeightKg.toFixed(2)} kg [${fishSys.heroMorph}]`;
        el('fight-stamina-bar').style.width = `${fishSys.heroStamina01 * 100}%`;
      } else {
        el('fish-fight-box').style.display = 'none';
      }
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      const tEl = el('hud-toast');
      tEl.style.display = 'block';
      tEl.className = `toast glass ${toastKind}`;
      tEl.textContent = toastMsg;
    } else {
      el('hud-toast').style.display = 'none';
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(frame);
}

bootstrap().catch(err => console.error('[AbyssalHorizon] Bootstrap failed:', err));
