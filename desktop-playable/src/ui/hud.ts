import type { FishingPhysicsEngine } from '../physics/fishingPhysics';
import { getEffectiveLineStrengthKg } from '../physics/fishingPhysics';
import type { TwoTierFishSystem, CatchRecord } from '../ecosystem/ecosystem';
import type { EcoWeatherEngine } from '../ecosystem/weather';
import type { NarakaAnglerController } from '../character/anglerController';
import type { PatrolGuardSystem } from '../stealth/patrolGuardSystem';
import type { Coach } from './coach';
import { RHYTHM_VI } from '../physics/lureRhythm';
import { CatchOutcome, formatVnd, Progression } from '../progress/progression';

export type ToastKind = 'info' | 'warn' | 'alert' | 'good';
export const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const MORPH_VI: Record<string, string> = { Normal: '', Albino: 'Bạch tạng', Melanistic: 'Hắc tố', Xanthic: 'Vàng kim', LegendaryScarred: 'Lão ngư sẹo' };

const HTML = `
<div class="hud" id="hud">
  <div class="tl">
    <div class="place" id="h-map"></div>
    <div class="env" id="h-env"></div>
    <div id="h-quests"></div>
  </div>
  <div class="tr">
    <div class="purse"><b id="h-cash"></b><span id="h-basket"></span></div>
    <div class="lvl"><span id="h-lvl"></span><i><u id="h-xp"></u></i></div>
    <div class="sonar" id="h-sonar">
      <canvas id="sonar-canvas" width="272" height="150"></canvas>
      <div class="sonar-row"><span id="h-sonar-mode"></span><span id="h-sonar-n"></span></div>
      <div class="keys"><kbd>V</kbd>chế độ <kbd>[</kbd><kbd>]</kbd>tầm <kbd>K</kbd><span id="h-sonar-lock"></span></div>
    </div>
  </div>
  <div class="guard" id="h-guard"><span id="h-guard-t"></span><i><u id="h-guard-b"></u></i></div>
  <div class="toast" id="hud-toast"></div>
  <div class="reticle" id="h-ret"><i></i><svg viewBox="0 0 60 60"><circle id="h-power" cx="30" cy="30" r="25" pathLength="100"/></svg></div>
  <div class="shake" id="h-shake"><b><kbd>E</kbd> Đỡ cú lắc đầu!</b><i><u id="h-shake-b"></u></i></div>
  <div class="bite" id="h-bite"><b id="h-bite-t"></b><i><u id="h-bite-b"></u></i></div>
  <div class="fight" id="h-fight">
    <div class="fight-top"><b id="h-f-name"></b><span id="h-f-stage"></span></div>
    <div class="lean"><span id="h-f-l"><kbd>A</kbd></span><div class="lean-fish" id="h-f-dir"></div><span id="h-f-r"><kbd>D</kbd></span></div>
    <div class="meter"><label>Sức cá</label><i><u id="h-f-sta" class="fish"></u></i><em id="h-f-dist"></em></div>
    <div class="meter big"><label>Căng dây</label><i class="tens"><s id="h-f-drag"></s><u id="h-f-ten"></u></i><em id="h-f-kg"></em></div>
    <div class="fight-tip" id="h-f-tip"></div>
  </div>
  <svg class="arc" id="h-arc" viewBox="0 0 200 40"><path d="M10 12 Q100 52 190 12" pathLength="100"/><path id="h-arc-v" d="M10 12 Q100 52 190 12" pathLength="100"/></svg>
  <div class="bl" id="h-body"><span id="h-pose"></span><i id="h-sta-w"><u id="h-sta"></u></i></div>
  <div class="bc"><div class="guide" id="action-guide"></div><div class="slots" id="h-slots"></div></div>
  <div class="br" id="h-tackle"></div>
  <div class="card" id="h-card"></div>
</div>
<div id="menu-root"></div>
<div id="cover"><div class="cover-in"><h1 id="cover-title">Câu Trộm Cá</h1><p id="load-status">Đang nạp…</p><i class="cover-bar"><u id="load-bar"></u></i></div></div>`;

export class Hud {
  private cache = new Map<string, string>();
  private els = new Map<string, HTMLElement>();
  private toastT = 0;
  public showSonar = true;
  /** Ghim bảng nhiệm vụ. Không ghim thì chỉ ló ra khi mới tới hoặc có tiến triển. */
  public showQuests = false;
  private questSeen = '';
  private questPeek = 0;
  public coach!: Coach;
  public get sonarVisible() { return this.cache.get('h-sonar.on') === '1'; }
  private env = { gpu: '', fps: 0 };

  constructor(private root: HTMLElement) { root.innerHTML = HTML; }
  public el(id: string): HTMLElement { let e = this.els.get(id); if (!e) this.els.set(id, (e = document.getElementById(id)!)); return e; }
  private set(id: string, html: string) { if (this.cache.get(id) !== html) { this.cache.set(id, html); this.el(id).innerHTML = html; } }
  private css(id: string, prop: string, v: string) { const k = id + prop; if (this.cache.get(k) !== v) { this.cache.set(k, v); this.el(id).style.setProperty(prop, v); } }
  private on(id: string, on: boolean, cls = 'on') { const k = id + '.' + cls, v = on ? '1' : ''; if (this.cache.get(k) !== v) { this.cache.set(k, v); this.el(id).classList.toggle(cls, on); } }
  private bar(id: string, v01: number) { this.css(id, 'width', `${(Math.max(0, Math.min(1, v01)) * 100).toFixed(1)}%`); }

  public load(msg: string, pct: number) { this.el('load-status').textContent = msg; this.el('load-bar').style.width = `${pct}%`; }
  public cover(on: boolean, title = '') { if (title) this.el('cover-title').textContent = title; this.el('cover').classList.toggle('off', !on); }
  public visible(on: boolean) { this.on('hud', !on, 'hidden'); }
  public toast(msg: string, kind: ToastKind = 'info', sec = 4.2) { const t = this.el('hud-toast'); t.textContent = msg; t.className = `toast on ${kind}`; this.toastT = sec; }
  public perf(fps: number, gpu: string) { this.env = { fps, gpu }; }

  /** Thứ phải mượt thì cập nhật mỗi khung hình, còn lại 10 lần mỗi giây. */
  public fast(dt: number, p: FishingPhysicsEngine) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.el('hud-toast').classList.remove('on');
    const charging = p.phase === 'ChargingCast';
    this.on('h-ret', charging, 'charging');
    if (charging) this.css('h-power', 'stroke-dashoffset', (100 - p.castCharge01 * 100).toFixed(1));
    if (this.questPeek > 0) this.questPeek -= dt;
    this.on('h-shake', p.counterSurgeActive && this.coach.show('shake'));
    if (p.counterSurgeActive && p.fight) this.bar('h-shake-b', p.fight.headshakeTimer / 0.95);
    const bite = p.phase === 'BiteWindow';
    this.on('h-bite', bite && this.coach.show('bite'));
    if (bite) {
      this.set('h-bite-t', p.active.lure.hookType === 'CircleHook' ? 'Cá cắn! Giữ chuột trái, thu đều tay' : 'Cá cắn! Bấm chuột phải');
      this.bar('h-bite-b', p.biteTimer / p.biteWindowSec);
    }
    const f = p.fight;
    this.on('h-fight', !!f && this.coach.always);
    if (!f) this.on('h-arc', false);
    if (f) {
      const max = getEffectiveLineStrengthKg(p.active.line, p.abrasionWear01), load = p.lineTensionKg / max;
      const hot = load > 0.85 ? '#ff5340' : load > 0.65 ? '#f5b03a' : '#dfe9df';
      this.on('h-arc', !this.coach.always && load > 0.5);
      this.css('h-arc-v', 'stroke-dashoffset', (100 - Math.min(1, load) * 100).toFixed(1));
      this.css('h-arc-v', 'stroke', hot);
      this.bar('h-f-ten', load);
      this.css('h-f-ten', 'background', load > 0.85 ? '#ff5340' : load > 0.65 ? '#f5b03a' : '#6fd08c');
      this.css('h-f-drag', 'left', `${Math.min(100, (p.lastSpool.effectiveDragKg / max) * 100).toFixed(1)}%`);
      this.set('h-f-kg', `${p.lineTensionKg.toFixed(1)}/${max.toFixed(0)} kg`);
      this.on('h-fight', load > 0.85, 'danger');
    }
  }

  public slow(s: { map: string; eco: EcoWeatherEngine; p: FishingPhysicsEngine; fish: TwoTierFishSystem; angler: NarakaAnglerController; guards: PatrolGuardSystem; prog: Progression }) {
    const { eco, p, fish, angler, guards, prog } = s, st = prog.state;
    const hh = Math.floor(eco.timeOfDay), mm = Math.floor((eco.timeOfDay - hh) * 60);
    this.set('h-map', esc(s.map));
    this.set('h-env', `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · nước ${eco.surfaceTempC.toFixed(0)}°C · gió ${eco.windWorld.length().toFixed(0)} m/s`);
    const all = this.coach.always, idle = p.phase === 'Idle' || p.phase === 'ChargingCast';
    const qs = s.map + st.quests.map(q => `${q.progress}${q.completed}`).join();
    if (qs !== this.questSeen) { this.questSeen = qs; this.questPeek = 9; }
    this.on('h-quests', all || this.showQuests || this.questPeek > 0);
    this.set('h-quests', st.quests.map(q => `<div class="q ${q.completed ? 'done' : ''}"><span>${esc(q.desc)}</span><b>${q.completed ? 'xong' : `${q.progress}/${q.target}`}</b></div>`).join(''));
    this.set('h-cash', formatVnd(st.cashVnd));
    this.set('h-basket', st.basket.length ? `Giỏ ${st.basket.length} con · ${formatVnd(prog.basketValue)}` : 'Giỏ trống');
    this.set('h-lvl', `Cấp ${st.level}`);
    this.bar('h-xp', st.xp / (st.level * 200));

    // Bảo vệ: chỉ hiện khi có chuyện
    const near = guards.nearestGuardDistM, chase = guards.globalState === 'Chase', sus = guards.globalState === 'Suspicious' || guards.alertMeter01 > 0.02;
    this.on('h-guard', chase || sus || near < 24);
    this.on('h-guard', chase, 'chase');
    this.on('h-guard', sus && !chase, 'sus');
    this.set('h-guard-t', chase ? `Bảo vệ đuổi theo, cách ${near.toFixed(0)} m` : sus ? `Bảo vệ đang để ý, cách ${near.toFixed(0)} m` : `Bảo vệ cách ${near.toFixed(0)} m`);
    this.bar('h-guard-b', guards.alertMeter01);

    this.on('h-body', all || angler.isCrouching || angler.rodStashed || angler.stamina < 99 || near < 30, 'show');
    this.on('h-slots', all || idle, 'show');
    this.on('h-tackle', all || idle || p.lastSpool.isDepletionWarning || p.lastSpool.isOverheating || p.abrasionWear01 > 0.15, 'show');
    this.set('h-pose', `${angler.isCrouching ? 'Đang cúi' : angler.rodStashed ? 'Đã cất cần' : 'Đứng'} · tiếng động ${angler.noiseRadiusM.toFixed(0)} m`);
    this.on('h-sta-w', angler.stamina < 99);
    this.bar('h-sta', angler.stamina / 100);

    this.set('h-slots', p.slots.map((l, i) => `<div class="slot ${i === p.activeSlotIdx ? 'act' : ''}"><kbd>${i + 1}</kbd>${esc(l.slotName.split('(')[0].replace(/^[^:]*:\s*/, '').trim())}</div>`).join(''));
    const wet = p.phase === 'LureInWater' || p.phase === 'BiteWindow' || p.phase === 'FishHooked', sp = p.lastSpool;
    this.set('h-tackle', `<div>${esc(p.active.lure.name)}</div><div>${wet ? `Dây ra ${p.paidOutLineM.toFixed(0)} m · ` : ''}Côn ${sp.effectiveDragKg.toFixed(1)} kg</div>${sp.isDepletionWarning ? '<div class="bad">Sắp hết dây trong ống</div>' : ''}${sp.isOverheating ? `<div class="bad">Bố thắng nóng ${sp.dragTempC.toFixed(0)}°C</div>` : ''}${p.abrasionWear01 > 0.15 ? `<div class="bad">Dây xước ${(p.abrasionWear01 * 100).toFixed(0)}%</div>` : ''}`);
    this.on('h-sonar', this.showSonar && (all || (wet && !p.fight)));
    this.guide(p, fish, angler, chase);

    const f = p.fight;
    if (f && fish.heroSpecies) {
      this.set('h-f-name', `${esc(fish.heroSpecies.commonNameVI)} · khoảng ${Math.max(1, Math.round(fish.heroWeightKg))} kg`);
      this.set('h-f-stage', fish.heroLandable ? 'Sát bờ' : f.stage === 'Run' ? 'Đang chạy' : f.stage === 'Struggle' ? 'Đang giằng' : 'Đang mệt');
      this.bar('h-f-sta', f.stamina01);
      this.set('h-f-dist', `${f.lineOutM.toFixed(0)} m`);
      this.css('h-f-dir', 'transform', `scaleX(${f.lateral > 0 ? 1 : -1})`);
      this.on('h-f-l', f.lateral > 0, 'want'); this.on('h-f-r', f.lateral <= 0, 'want');
      this.on('h-f-dir', f.leanQuality > 0.4, 'good');
      this.set('h-f-tip', fish.heroLandable ? '<kbd>E</kbd> Vớt cá!' : f.stage === 'Run' ? 'Cá chạy: thả chuột trái, để máy nhả dây' : f.stage === 'Struggle' ? `Ghì cần sang ${f.lateral > 0 ? 'trái <kbd>A</kbd>' : 'phải <kbd>D</kbd>'}, thu từng nhịp` : 'Cá mệt: giữ chuột trái thu nhanh');
      this.on('h-f-tip', fish.heroLandable, 'land');
    }
  }

  private guide(p: FishingPhysicsEngine, fish: TwoTierFishSystem, a: NarakaAnglerController, chase: boolean) {
    let t = '';
    if (a.showingCatch) t = '';
    else if (chase) t = '<kbd>Shift</kbd> Chạy khuất tầm nhìn của bảo vệ';
    else if (a.rodStashed) t = '<kbd>X</kbd> Rút cần ra câu tiếp';
    else if (p.phase === 'Idle' || p.phase === 'ChargingCast') { if (this.coach.show('cast')) t = p.phase === 'Idle' ? 'Giữ chuột trái để ném' : 'Thả chuột để ném · chuột phải để hủy'; }
    else if (p.phase === 'LureInWater') {
      if (fish.following) { if (this.coach.show('follow')) t = `Có cá bám theo mồi: ${RHYTHM_VI[fish.heroRhythm]}`; }
      else if (p.nibbleTimer > 0) t = this.coach.show('follow') ? 'Cá đang rỉa, đợi phao chìm hẳn' : '';
      else if (this.coach.show('work')) t = 'Chuột trái: thu dây · chuột phải: nhấp mồi · <kbd>U</kbd> nhìn dưới nước';
    } else if (p.fight && fish.heroLandable) t = '<kbd>E</kbd> Vớt cá';
    else if (p.fight && !this.coach.always) {
      const f = p.fight, k = f.stage === 'Run' ? 'run' : f.stage === 'Struggle' ? 'lean' : 'tired';
      if (this.coach.show(k)) t = k === 'run' ? 'Cá chạy: thả chuột trái cho máy nhả dây' : k === 'lean' ? `Giữ ${f.lateral > 0 ? '<kbd>A</kbd>' : '<kbd>D</kbd>'} ghì cần ngược hướng cá, thu từng nhịp` : 'Cá mệt: giữ chuột trái thu nhanh';
    }
    this.on('action-guide', t !== '');
    if (t) this.set('action-guide', t);
  }

  public card(rec: CatchRecord | null, out?: CatchOutcome) {
    const c = this.el('h-card');
    c.classList.toggle('on', !!rec);
    if (!rec || !out) return;
    const tags = [out.isNewSpecies ? 'Loài mới' : '', out.isRecord ? `Kỷ lục cá nhân, trước đây ${out.prevBestKg.toFixed(1)} kg` : '', rec.isIGFATrophy ? 'Cỡ kỷ lục IGFA' : '', MORPH_VI[rec.morph] ?? ''].filter(Boolean);
    c.innerHTML = `<h2>${esc(rec.species.commonNameVI)}</h2><p class="sci">${esc(rec.species.scientificName)}</p>
      <div class="nums"><div><b>${rec.weightKg < 10 ? rec.weightKg.toFixed(2) : rec.weightKg.toFixed(1)}</b> kg</div><div><b>${rec.lengthCm.toFixed(0)}</b> cm</div></div>
      ${tags.length ? `<ul>${tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      <div class="acts"><button data-act="keep"><kbd>G</kbd> Giữ, bán được ${formatVnd(out.valueVnd)}</button><button data-act="free"><kbd>T</kbd> Thả, nhận thêm kinh nghiệm</button></div>`;
  }
  public get gpuLine() { return `${this.env.fps} FPS · ${this.env.gpu}`; }
}
