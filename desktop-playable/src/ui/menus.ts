import { TRAITS } from '../world/mapTraits';
import { BIOME_PROFILES, MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import type { FishingPhysicsEngine } from '../physics/fishingPhysics';
import { freshSave, SaveData, SaveStore } from '../save/saveStore';
import { peoplePage } from './people';
import { formatVnd, Progression } from '../progress/progression';
import { version } from '../../package.json';
import { LURE_SHOP, MAX_TIER, OPEN_MAPS, requiredLevel, UPGRADE_LABEL, UpgradeKind, upgradePrice } from '../progress/catalog';
import { DIFFICULTIES, perkLevel, perkPrice, PERKS } from '../progress/perks';
import { esc } from './hud';
import { LEGEND } from './paperMap';

export type Tab = 'none' | 'pause' | 'maps' | 'shop' | 'people' | 'skills' | 'log' | 'settings' | 'controls';
const TABS: [Tab, string, string][] = [['pause', 'Hệ thống', 'Esc'], ['maps', 'Bản đồ', 'M'], ['shop', 'Cửa hàng', 'B'], ['people', 'Nhân vật', 'P'], ['skills', 'Nâng cấp', 'N'], ['log', 'Sổ cá', 'H'], ['settings', 'Cài đặt', 'O'], ['controls', 'Điều khiển', '']];
const TITLE_TABS: [Tab, string, string][] = [['pause', 'Hệ thống', 'Esc'], ['maps', 'Bản đồ', 'M'], ['people', 'Nhân vật', 'P'], ['settings', 'Cài đặt', 'O'], ['controls', 'Điều khiển', 'H']];

const MOVE_CONTROLS: [string, string][] = [
  ['W A S D', 'Đi lại'],
  ['Shift', 'Giữ để chạy, bấm đúp để lộn'],
  ['Space', 'Nhảy; đang nấp thì giữ để nín thở'],
  ['C', 'Cúi đi êm; đang bơi thì lặn'],
  ['E', 'Đỡ cú lắc đầu, vớt cá, chui nấp, lên xuồng, thoát'],
  ['Z / R', 'Quẳng bao cá giữ chân người đuổi / ném đá dụ'],
  ['G', 'Kích hoạt kỹ năng riêng của nhân vật'],
  ['X', 'Cất hoặc rút cần (đang mắc cá thì cắt dây)']
];
const FISH_CONTROLS: [string, string][] = [
  ['Chuột trái', 'Giữ rồi thả để ném; giữ để thu dây'],
  ['Chuột phải', 'Nhấp mồi, giật đóng lưỡi, ghì cần'],
  ['Lăn chuột', 'Tăng giảm lực côn máy'],
  ['A / D', 'Khi dòng cá: ghì cần ngược hướng cá chạy'],
  ['1 – 4', 'Đổi nhanh 4 bộ cần'],
  ['U', 'Nhìn dưới nước theo mồi'],
  ['L / V / K', 'Sonar: bật tắt, đổi chế độ, khoá chỗ'],
  ['` / Q', 'Khoá góc nhìn mồi, đánh dấu chỗ ném'],
  ['H', 'Mở sổ cá'],
  ['J / I / F11', 'Ẩn hiện nhiệm vụ / bảng phím / toàn màn hình']
];

const QUALITY_INFO: Record<SaveData['settings']['quality'], string> = {
  very_low: 'Cho máy không có card rời: tắt hậu kỳ, tắt phản chiếu nước, giảm bóng đổ và hạt mưa để đạt FPS cao nhất.',
  medium: 'Nhẹ máy: khử răng cưa 2x MSAA, chỉnh màu AgX và phản chiếu nước cơ bản.',
  high: 'Cân bằng: khử răng cưa 4x MSAA sắc nét, Bloom HDR, bóng 2048px và phản chiếu mượt.',
  ultra: 'Chất lượng tối đa: 4x MSAA + siêu nét, bóng 3072px và phản chiếu độ phân giải cao.'
};

export interface MenuHost {
  maps: MapManifestRecord[]; species: SpeciesRecord[]; prog: Progression; store: SaveStore; physics: FishingPhysicsEngine;
  currentMap: () => MapManifestRecord; info: () => string;
  travel: (m: MapManifestRecord) => void; resume: () => void; rest: (hour: number) => void;
  chart: (c: HTMLCanvasElement) => void; locked: () => string;
  loadoutChanged: () => void; perksChanged: () => void; difficultyChanged: () => void; settingsChanged: () => void; graphicsChanged?: () => Promise<void>; setCharacter: (id: string) => Promise<void>; coin: () => void;
  isFullscreen?: () => boolean; setFullscreen?: (on: boolean) => void; backToTitle?: () => void; quitApp?: () => void;
  selectedMap?: () => MapManifestRecord; pickTitleMap?: (m: MapManifestRecord) => void;
}

export class Menus {
  public tab: Tab = 'none';
  public titleMode = false;
  private confirmQuit = false;
  private biome = 'ALL';
  private logFilter: 'all' | 'here' | 'caught' = 'here';
  private slot = 0;
  private root = document.getElementById('menu-root')!;
  constructor(private h: MenuHost) {
    this.root.addEventListener('click', e => this.click((e.target as HTMLElement).closest('[data-a]') as HTMLElement | null));
    this.root.addEventListener('input', e => this.input(e.target as HTMLInputElement));
  }
  public get open() { return this.tab !== 'none'; }
  public get confirmingQuit() { return this.confirmQuit; }
  public cancelQuit() { if (this.confirmQuit) { this.confirmQuit = false; this.render(); } }
  public openQuitConfirm(fromTitle = false) {
    if (this.tab === 'none') { this.tab = 'pause'; this.titleMode = fromTitle; }
    this.confirmQuit = true;
    this.render();
  }
  public show(tab: Tab, fromTitle = false) {
    this.tab = tab;
    this.titleMode = tab !== 'none' && fromTitle;
    this.confirmQuit = false;
    if (tab === 'shop') this.slot = this.h.physics.activeSlotIdx;
    this.render();
  }

  private render() {
    if (this.tab === 'none') { this.root.innerHTML = ''; return; }
    const old = this.root.querySelector('.scroll')?.scrollTop ?? 0, same = this.root.dataset.tab === this.tab;
    this.root.dataset.tab = this.tab;
    const quitModal = this.confirmQuit ? `<div class="nk-confirm-wrap" data-a="cancelquit"><div class="nk-confirm" data-a="noop">
      <div class="nk-confirm-tag">HỆ THỐNG</div>
      <h2>THOÁT TRÒ CHƠI?</h2>
      <p>Tiến trình câu cá, tiền và trang bị của bạn đã được tự động lưu an toàn.</p>
      <div class="nk-confirm-acts">
        <button data-a="cancelquit" class="nk-cbtn">Hủy bỏ <kbd>Esc</kbd></button>
        <button data-a="quit" class="nk-cbtn nk-cdanger">⏻ Thoát game ngay</button>
      </div>
    </div></div>` : '';
    if (this.tab === 'pause') {
      this.root.innerHTML = `${this.pause()}${quitModal}`;
      return;
    }
    const body = this.tab === 'maps' ? this.maps()
      : this.tab === 'shop' ? this.shop()
      : this.tab === 'people' ? peoplePage(this.h.prog, this.titleMode ? '' : this.h.locked())
      : this.tab === 'skills' ? this.skills()
      : this.tab === 'log' ? this.log()
      : this.tab === 'settings' ? this.settings()
      : this.controls();
    const tabs = this.titleMode ? TITLE_TABS : TABS;
    const closeLabel = this.titleMode ? 'Quay lại sảnh' : 'Câu tiếp';
    this.root.innerHTML = `<div class="menu ${this.titleMode ? 'title-overlay' : ''}"><nav>${tabs.map(([t, l, k]) => `<button data-a="tab" data-v="${t}" class="${t === this.tab ? 'act' : ''}">${l}${k ? `<kbd>${k}</kbd>` : ''}</button>`).join('')}<span class="grow"></span><b class="cash">${formatVnd(this.h.prog.state.cashVnd)}</b>${this.h.quitApp ? `<button data-a="askquit" class="nav-quit" title="Thoát game">⏻ Thoát</button>` : ''}<button data-a="resume" class="primary">${closeLabel}</button></nav><div class="scroll">${body}</div></div>${quitModal}`;
    const c = this.root.querySelector('canvas.chart') as HTMLCanvasElement | null; if (c && !this.titleMode) this.h.chart(c);
    if (same) this.root.querySelector('.scroll')!.scrollTop = old;
  }

  private controls() {
    return `<section class="cols">
      <div><h3>Di chuyển, Ẩn nấp & Tương tác</h3><dl class="controls">${MOVE_CONTROLS.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></div>
      <div><h3>Câu cá, Sonar & Hệ thống</h3><dl class="controls">${FISH_CONTROLS.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
      <p class="note">Mẹo nhanh: trong màn hình chọn nhân vật có thể dùng phím <kbd>←</kbd> <kbd>→</kbd> (hoặc <kbd>A</kbd> <kbd>D</kbd>) để duyệt nhanh các nhân vật, bấm <kbd>O</kbd> mở Cài đặt và <kbd>Enter</kbd> để vào câu ngay.</p></div>
    </section>`;
  }

  /** Menu ESC kiểu Naraka: cột thao tác sắc nét không cần cuộn, Cài đặt / Về sảnh / Thoát game luôn thấy ngay. */
  private pause() {
    const s = this.h.prog.state;
    const lk = this.titleMode ? '' : this.h.locked(), g = s.night;
    const curMap = this.h.currentMap();
    const btn = (act: string, val: string, label: string, sub: string, kbd = '', cls = '', dis = false) =>
      `<button class="nk-btn ${cls}" data-a="${act}" ${val ? `data-v="${val}"` : ''} ${dis ? 'disabled' : ''}><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span>${kbd ? `<kbd>${kbd}</kbd>` : ''}</button>`;

    const rail = `<aside class="nk-rail">
      <div class="nk-brand">
        <img src="./favicon.png" class="nk-ico" alt="" />
        <div><span>HỆ THỐNG</span><small>CÂU TRỘM CÁ 3D · v${version}</small></div>
      </div>
      <div class="nk-list">
        ${btn('resume', '', this.titleMode ? 'QUAY LẠI SẢNH' : 'TIẾP TỤC CÂU', this.titleMode ? 'Tiếp tục chọn nhân vật & hồ câu' : 'Đóng menu và câu tiếp', 'Esc', 'nk-primary')}
        ${btn('tab', 'maps', 'BẢN ĐỒ & ĐỔI HỒ', `${s.visitedMaps.length}/${this.h.maps.length} địa điểm đã ghé`, 'M')}
        ${this.titleMode ? '' : btn('tab', 'shop', 'CỬA HÀNG & MỒI CÂU', `Đang có ${formatVnd(s.cashVnd)}`, 'B')}
        ${btn('tab', 'people', 'NHÂN VẬT', 'Đổi nhân vật & xem kỹ năng riêng', 'P')}
        ${this.titleMode ? '' : btn('tab', 'skills', 'NÂNG CẤP & MỨC KHÓ', `Cấp ${s.level} · Nâng cấp bản thân`, 'N')}
        ${this.titleMode ? '' : btn('tab', 'log', 'SỔ CÁ', `${Object.keys(s.records).length}/${this.h.species.length} loài đã câu`, 'H')}
        ${btn('tab', 'settings', 'CÀI ĐẶT', 'Đồ hoạ, Toàn màn hình, Âm thanh, Chuột', 'O')}
        ${btn('tab', 'controls', 'HƯỚNG DẪN ĐIỀU KHIỂN', 'Xem toàn bộ phím tắt câu cá & lẩn trốn', this.titleMode ? 'H' : '')}
        <div class="nk-sep"></div>
        ${!this.titleMode && this.h.backToTitle ? btn('title', '', 'VỀ SẢNH CHÍNH', lk ? lk : 'Chọn lại nhân vật, bản đồ & độ khó', '', 'nk-lobby', !!lk) : ''}
        ${this.h.quitApp ? btn('askquit', '', '⏻ THOÁT GAME', 'Lưu tự động và thoát về Desktop', '', 'nk-quit') : ''}
      </div>
    </aside>`;

    if (this.titleMode) {
      return `<div class="nk-overlay nk-center">${rail}</div>`;
    }

    const side = `<section class="nk-side">
      <div class="nk-card nk-head">
        <div><span class="nk-kicker">ĐỊA ĐIỂM HIỆN TẠI</span><h2>${esc(curMap.displayNameVI)}</h2><small>${esc(curMap.country)} · Cấp ${s.level} · Đã câu ${s.totalCaught} con</small></div>
        <div class="nk-purse"><span>TIỀN MẶT</span><b class="cash">${formatVnd(s.cashVnd)}</b></div>
      </div>
      <div class="nk-card">
        <div class="nk-ctitle"><span>NGHỈ TỚI THỜI ĐIỂM</span><small>${lk ? esc(lk) : 'Bình minh & hoàng hôn cá ăn mạnh nhất'}</small></div>
        <div class="nk-times">${[[5.6, 'Bình minh', '05:36'], [11, 'Trưa', '11:00'], [17.1, 'Hoàng hôn', '17:06'], [21, 'Đêm', '21:00']].map(([v, l, tm]) => `<button data-a="rest" data-v="${v}" ${lk ? 'disabled' : ''}><b>${l}</b><small>${tm}</small></button>`).join('')}</div>
      </div>
      ${s.settings.relaxed ? '' : `<div class="nk-card">
        <div class="nk-ctitle"><span>${g.active ? `CHỈ TIÊU ĐÊM ${g.n}` : 'CHỈ TIÊU ĐÊM TỚI'}</span><b class="cash">${formatVnd(g.delivered)} / ${formatVnd(g.quota)}</b></div>
        ${s.debt > 0 ? `<div class="nk-debt"><div><b>Đang nợ ${formatVnd(s.debt)}</b><small>${s.heldSlot >= 0 ? 'Trả đủ để chuộc lại bộ cần bị giữ' : `Đã hụt ${s.misses} đêm liền`}</small></div><button data-a="debt" ${s.cashVnd > 0 ? '' : 'disabled'}>Trả ${formatVnd(Math.min(s.debt, s.cashVnd))}</button></div>` : `<small class="nk-note">Hụt 1 đêm cộng 20% vào nợ · 2 đêm bị giữ cần · 3 đêm vào màn phạt.</small>`}
      </div>`}
      <div class="nk-card">
        <div class="nk-ctitle"><span>VIỆC PHỤ ĐÊM NAY</span><small>${s.quests.filter(q => q.completed).length}/${s.quests.length} hoàn thành</small></div>
        ${s.quests.map(q => `<div class="nk-qrow ${q.completed ? 'done' : ''}"><div><b>${esc(q.title)}</b><small>${esc(q.desc)}</small></div><span>${q.completed ? '✓ Xong' : `${q.progress}/${q.target}`}</span><b class="cash">${formatVnd(q.rewardVnd)}</b></div>`).join('')}
      </div>
      <div class="nk-foot">${esc(this.h.info() || 'Đang đo khung hình…')}</div>
    </section>`;

    return `<div class="nk-overlay"><div class="nk-shell">${rail}${side}</div></div>`;
  }

  private maps() {
    const { maps, prog } = this.h, cur = (this.titleMode ? this.h.selectedMap?.() ?? this.h.currentMap() : this.h.currentMap()).mapId;
    const list = this.biome === 'ALL' ? [...maps].sort((a, b) => +OPEN_MAPS.includes(b.mapId) - +OPEN_MAPS.includes(a.mapId)) : maps.filter(m => m.biomeId === this.biome);
    const lk = this.titleMode ? '' : this.h.locked();
    const header = this.titleMode
      ? `<h3>Chọn hồ câu (${maps.length} địa điểm)</h3><p class="note">Chọn điểm đến rồi bấm <b>Lên xe đi câu</b> để chạy xe máy tới bờ hồ.</p>`
      : `<canvas class="chart"></canvas><div class="legend">${LEGEND}</div>${lk ? `<p class="note">${esc(lk)}</p>` : ''}`;
    return `${header}<div class="chips"><button data-a="biome" data-v="ALL" class="${this.biome === 'ALL' ? 'act' : ''}">Tất cả ${maps.length}</button>${Object.values(BIOME_PROFILES).map(b => `<button data-a="biome" data-v="${b.biomeId}" class="${this.biome === b.biomeId ? 'act' : ''}">${esc(b.nameVI)}</button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-set="freeRoam" ${prog.state.settings.freeRoam ? 'checked' : ''}> Đi tự do, bỏ qua yêu cầu cấp</label>
      <div class="grid">${list.map(m => {
        const ok = prog.canVisit(m, maps), here = m.mapId === cur, seen = prog.state.visitedMaps.includes(m.mapId);
        return `<button class="mapcard ${here ? 'here' : ''}" data-a="go" data-v="${m.mapId}" ${ok && (!here || this.titleMode) && !lk ? '' : 'disabled'} style="--tint:${/^#[0-9a-f]{6}$/i.test(m.waterTintHex) ? m.waterTintHex : '#456'}"><b>${esc(m.displayNameVI)}</b><small>${esc(m.country)} · ${m.baseWaterTempC.toFixed(0)}°C · ${m.salinityPPT > 15 ? 'nước mặn' : m.salinityPPT > 2 ? 'nước lợ' : 'nước ngọt'}</small><i>${esc(TRAITS[m.mapId]?.note ?? '')}</i><em>${prog.heatOf(m.mapId) ? `Nóng ${prog.heatOf(m.mapId)}/3 · ` : ''}${here ? (this.titleMode ? 'Đang chọn' : 'Đang ở đây') : !ok ? (prog.state.level >= requiredLevel(m, maps) ? 'Chờ mở: mang cá thoát ra' : `Cần cấp ${requiredLevel(m, maps)}`) : seen ? 'Đã đến' : 'Mở'}</em></button>`;
      }).join('')}</div>`;
  }

  private shop() {
    const { physics, prog } = this.h, s = prog.state, i = this.slot, l = physics.slots[i];
    const kinds: UpgradeKind[] = ['rod', 'reel', 'line'];
    const stat: Record<UpgradeKind, string> = { rod: `${l.rod.name}, tải ${l.rod.maxLoadKg.toFixed(0)} kg`, reel: `${l.reel.name}, côn tối đa ${l.reel.maxBaseDragKg.toFixed(0)} kg, ${l.reel.lineCapacityM} m dây`, line: `${l.line.name}, chịu ${l.line.breakingKg.toFixed(0)} kg` };
    const lures = LURE_SHOP.filter(o => o.slots.includes(i));
    return `<div class="line sell"><div><b>Giỏ cá: ${s.basket.length} con</b><small>${s.basket.length ? 'Mang ra một lối thoát mới bán được. Bản đồ [M] có đánh dấu.' : 'Câu được cá rồi chọn Giữ, mang ra lối thoát để bán'}</small></div><span class="cash">${formatVnd(prog.basketValue)}</span></div>
      <div class="chips">${physics.slots.map((q, k) => `<button data-a="slot" data-v="${k}" class="${k === i ? 'act' : ''}">${esc(q.slotName)}</button>`).join('')}</div>
      <section class="cols"><div><h3>Nâng cấp bộ cần</h3>${kinds.map(k => {
        const t = s.upgrades[k][i], max = t >= MAX_TIER, price = upgradePrice(i, k, t);
        return `<div class="line"><div><b>${UPGRADE_LABEL[k]} <span class="pips">${'●'.repeat(t)}${'○'.repeat(MAX_TIER - t)}</span></b><small>${esc(stat[k])}</small></div><button data-a="up" data-v="${k}" ${max || s.cashVnd < price ? 'disabled' : ''}>${max ? 'Tối đa' : formatVnd(price)}</button></div>`;
      }).join('')}</div>
      <div><h3>Mồi cho bộ cần này</h3><div class="line"><div><b>Mồi theo bộ</b><small>Có sẵn, không mất tiền</small></div><button data-a="lure" data-v="" class="${s.slotLure[i] ? '' : 'act'}">${s.slotLure[i] ? 'Dùng' : 'Đang dùng'}</button></div>
      ${lures.map(o => { const own = s.ownedLures.includes(o.spec.id), on = s.slotLure[i] === o.spec.id; return `<div class="line"><div><b>${esc(o.spec.name)}</b><small>${esc(o.hint)}</small></div><button data-a="lure" data-v="${o.spec.id}" class="${on ? 'act' : ''}" ${!own && s.cashVnd < o.priceVnd ? 'disabled' : ''}>${on ? 'Đang dùng' : own ? 'Dùng' : formatVnd(o.priceVnd)}</button></div>`; }).join('')}</div></section>`;
  }

  private skills() {
    const { prog } = this.h, s = prog.state, d = prog.difficulty, block = this.h.locked() || (s.basket.length ? 'Trong giỏ còn cá, bán hoặc giấu xong mới đổi mức khó được.' : '');
    const gia = (v: number) => (v === 1 ? 'giá thường' : `giá ${v > 1 ? '+' : '−'}${Math.round(Math.abs(v - 1) * 100)}%`);
    return `<h3>Mức khó</h3><div class="diffs">${DIFFICULTIES.map(q => `<button data-a="diff" data-v="${q.id}" class="${q === d ? 'act' : ''}" ${q !== d && block ? 'disabled' : ''}><b>${q.name}</b><small>${q.note}</small><em>${q.narrow}–${q.wide} người gác · cá ${gia(q.price)} · chỉ tiêu ×${String(q.quota).replace('.', ',')}</em></button>`).join('')}</div>${block ? `<p class="note">${esc(block)}</p>` : ''}
      <h3>Nâng cấp bản thân</h3><div class="perks">${PERKS.map(q => {
        const t = s.perks[q.id] ?? 0, max = t >= q.max, price = perkPrice(t), low = s.level < perkLevel(t);
        return `<div class="line"><div><b>${q.name} <span class="pips">${'●'.repeat(t)}${'○'.repeat(q.max - t)}</span></b><small>${t ? `Đang có: ${q.say(t)}` : 'Chưa nâng'}</small>${max ? '' : `<small class="next">Bậc tới: ${q.say(t + 1)}</small>`}</div><button data-a="perk" data-v="${q.id}" ${max || low || s.cashVnd < price ? 'disabled' : ''}>${max ? 'Tối đa' : low ? `Cần cấp ${perkLevel(t)}` : formatVnd(price)}</button></div>`;
      }).join('')}</div>`;
  }

  private log() {
    const rec = this.h.prog.state.records, biome = this.h.currentMap().biomeId;
    const list = this.h.species.filter(s => this.logFilter === 'all' || (this.logFilter === 'here' ? s.biomes.includes(biome) : !!rec[s.id]));
    const f: [typeof this.logFilter, string][] = [['here', 'Ở vùng này'], ['caught', `Đã câu ${Object.keys(rec).length}`], ['all', `Tất cả ${this.h.species.length}`]];
    return `<div class="chips">${f.map(([v, l]) => `<button data-a="logf" data-v="${v}" class="${this.logFilter === v ? 'act' : ''}">${l}</button>`).join('')}</div>
      ${list.length ? '' : '<p class="note">Chưa có con nào. Ra bờ ném thử một cần đi.</p>'}
      ${list.map(s => { const r = rec[s.id]; return `<div class="line fish ${r ? 'got' : ''}"><div><b>${esc(s.commonNameVI)}</b><small><i>${esc(s.scientificName)}</i> · sâu ${s.depthMinM}–${s.depthMaxM} m · kỷ lục thế giới ${s.maxIGFAWeightKg} kg</small></div>${r ? `<span>${Number(r.count)} con</span><span class="cash">${Number(r.bestKg).toFixed(1)} kg · ${Number(r.bestCm).toFixed(0)} cm</span><small class="where">${esc(String(r.mapName))}</small>` : '<span class="dim">Chưa câu được</span>'}</div>`; }).join('')}`;
  }

  private settings() {
    const s = this.h.prog.state.settings;
    const fs = this.h.isFullscreen?.() ?? false;
    const chk = (k: keyof SaveData['settings'], l: string) => `<label class="check"><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`;
    return `<section class="cols">
      <div>
        <h3>Hiển thị</h3>
        <div class="chips">
          <button data-a="fs" data-v="0" class="${!fs ? 'act' : ''}">Cửa sổ</button>
          <button data-a="fs" data-v="1" class="${fs ? 'act' : ''}">Toàn màn hình <kbd>F11</kbd></button>
        </div>
        <h3>Chất lượng đồ hoạ</h3>
        <div class="chips">${([['very_low', 'Rất thấp'], ['medium', 'Vừa'], ['high', 'Cao'], ['ultra', 'Siêu thực']] as const).map(([v, l]) => `<button data-a="qual" data-v="${v}" class="${s.quality === v ? 'act' : ''}">${l}</button>`).join('')}</div>
        <p class="note">${QUALITY_INFO[s.quality]}</p>
        <label class="range">Góc nhìn (FOV) <output>${s.fov}°</output><input type="range" min="50" max="95" value="${s.fov}" data-set="fov"></label>
        ${chk('reflections', 'Mặt nước phản chiếu cảnh vật (tắt đi nếu máy yếu)')}
        ${chk('autoRes', 'Tự giảm độ nét khi khung hình tụt dưới 45 FPS')}
        <p class="note dim">Thiết bị: ${esc(this.h.info() || 'Đang đo khung hình…')}</p>

        <h3>Âm thanh & Chuột</h3>
        <div class="set-row">
          <label class="range">Âm lượng tổng <output>${Math.round(s.volume * 100)}%</output><input type="range" min="0" max="100" value="${Math.round(s.volume * 100)}" data-set="volume"></label>
          <button data-a="mute" class="chip-btn">${s.volume > 0 ? 'Tắt tiếng' : 'Bật tiếng'}</button>
        </div>
        <label class="range">Nhạc nền (BGM) <output>${Math.round(s.musicVolume * 100)}%</output><input type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}" data-set="musicVolume"></label>
        <label class="range">Độ nhạy chuột <output>${Math.round(s.mouseSens * 100)}%</output><input type="range" min="40" max="200" step="5" value="${Math.round(s.mouseSens * 100)}" data-set="mouseSens"></label>
        ${chk('invertY', 'Đảo trục dọc chuột (Invert Y)')}
      </div>
      <div>
        <h3>Lối chơi & Trợ năng</h3>
        ${chk('holdToReel', 'Giữ chuột trái để thu dây (bỏ chọn: bấm để bật tắt)')}
        ${chk('cameraOnlyLockOn', 'Khoá góc nhìn theo phao / cá khi bật phím `')}
        ${chk('hintsAlways', 'Luôn hiện chỉ dẫn phím và bảng thông số')}
        ${chk('miniMap', 'Hiện bản đồ tròn ở góc phải màn hình')}
        ${chk('quickKeys', 'Hiện bảng phím nhanh bên phải màn hình (phím I)')}
        ${chk('juice', 'Khựng hình lúc đóng lưỡi, quay chậm khi cá lớn nhảy')}
        ${chk('freeRoam', 'Đi tự do mọi bản đồ (bỏ qua yêu cầu cấp)')}
        ${chk('relaxed', 'Câu thong thả: không chỉ tiêu đêm, không nợ, bị bắt chỉ mất cá')}
        <div class="row set-foot">
          <button data-a="resetset">Khôi phục mặc định</button>
          ${this.titleMode && this.h.quitApp ? `<button data-a="quit" class="danger">Thoát game</button>` : ''}
        </div>
        <details class="credits"><summary>Ghi công & bản quyền tài nguyên</summary><p class="note">Hai mươi bốn nhân vật: Microsoft Rocketbox (MIT). Hoạt ảnh: Quaternius (CC0). Đá, gỗ, vật liệu nền: Poly Haven (CC0). Trên Sketchfab, giấy phép CC BY 4.0, đã giảm lưới và nén ảnh: Fishing Supplies Set (FrodoUndead), Blue Fishing Lure (davidg.dev), Coral (rkuhlf), Barramundi fish (Beeapo), Sailfish (Mateus Schwaab), Blue Marlin (An Evil Sonic), Northern Pike (Nullified), mahi mahi (fishdohnfish1019name), Spinning Reel (SiBeRiEIIIkA), Fishing Tackle Box (Sebastian Webster), Viet Boat (jojo_kyduyen), Old Boat (donnichols), Stilt house in DenHung (Wang Sh D), Stylized Lotus Flower (Kigha). Cá lóc: ffish.asia / floraZia.com (CC0). Nhạc nền (CC BY 4.0): "Guzheng City", "Morning", "Midnight Tale", "Hot Pursuit" — Kevin MacLeod (incompetech.com). Âm thanh thiên nhiên từ Wikimedia Commons, đã cắt và cân âm lượng: ếch đêm (ElemePodcast, CC BY 4.0), chim rừng sáng sớm (DivyaCM, CC BY 4.0), sóng biển (Luftrum, CC BY 3.0), ve (Ngguls, CC0), sóng bờ, suối, tiếng quẫy nước (earthcalling, stephan, gradha, phạm vi công cộng).</p></details>
      </div>
    </section>`;
  }

  private input(t: HTMLInputElement) {
    const k = t.dataset.set, s = this.h.prog.state.settings;
    if (!k) return;
    if (k === 'fov') { s.fov = Number(t.value); t.parentElement!.querySelector('output')!.textContent = `${s.fov}°`; }
    else if (k === 'volume') { s.volume = Number(t.value) / 100; t.parentElement!.querySelector('output')!.textContent = `${t.value}%`; }
    else if (k === 'musicVolume') { s.musicVolume = Number(t.value) / 100; t.parentElement!.querySelector('output')!.textContent = `${t.value}%`; }
    else if (k === 'mouseSens') { s.mouseSens = Number(t.value) / 100; t.parentElement!.querySelector('output')!.textContent = `${t.value}%`; }
    else if (k === 'reflections' || k === 'autoRes' || k === 'holdToReel' || k === 'cameraOnlyLockOn' || k === 'freeRoam' || k === 'relaxed' || k === 'hintsAlways' || k === 'quickKeys' || k === 'miniMap' || k === 'juice' || k === 'invertY') s[k] = t.checked;
    this.h.prog.saveSettings();
    if (k === 'reflections' && this.h.graphicsChanged) void this.h.graphicsChanged().then(() => this.render());
    else this.h.settingsChanged();
    if (k === 'freeRoam' && this.tab === 'maps') this.render();
  }

  private click(b: HTMLElement | null) {
    if (!b || (b as HTMLButtonElement).disabled) return;
    const v = b.dataset.v ?? '', p = this.h.prog;
    switch (b.dataset.a) {
      case 'tab': this.show(v as Tab, this.titleMode); return;
      case 'resume': this.h.resume(); return;
      case 'rest': if (!this.h.locked()) this.h.rest(Number(v)); return;
      case 'biome': this.biome = v; break;
      case 'logf': this.logFilter = v as 'all'; break;
      case 'go': {
        if (!this.titleMode && this.h.locked()) return;
        const m = this.h.maps.find(q => q.mapId === v);
        if (m && p.canVisit(m, this.h.maps)) {
          if (this.titleMode && this.h.pickTitleMap) this.h.pickTitleMap(m);
          else this.h.travel(m);
        }
        return;
      }
      case 'slot': this.slot = Number(v); if (this.h.physics.phase === 'Idle') this.h.physics.equipSlot(this.slot); break;
      case 'debt': if (p.payDebt() > 0) { this.h.coin(); this.h.loadoutChanged(); } break;
      case 'up': if (p.buyUpgrade(this.slot, v as UpgradeKind)) { this.h.coin(); this.h.loadoutChanged(); } break;
      case 'perk': if (p.buyPerk(v)) { this.h.coin(); this.h.perksChanged(); } break;
      case 'diff': if (!this.h.locked() && p.setDifficulty(Number(v))) this.h.difficultyChanged(); break;
      case 'lure':
        if (v && !p.state.ownedLures.includes(v)) { if (!p.buyLure(v)) break; this.h.coin(); }
        p.equipLure(this.slot, v); this.h.loadoutChanged(); break;
      case 'buychar': if (p.buyCharacter(v)) { this.h.coin(); void this.h.setCharacter(v).then(() => this.render()); } return;
      case 'char': if (!p.owns(v) || (!this.titleMode && this.h.locked())) return; void this.h.setCharacter(v).then(() => this.render()); return;
      case 'qual':
        if ((v === 'very_low' || v === 'medium' || v === 'high' || v === 'ultra') && p.state.settings.quality !== v) {
          p.state.settings.quality = v;
          p.saveSettings();
          this.render();
          if (this.h.graphicsChanged) void this.h.graphicsChanged().then(() => this.render());
          else this.h.settingsChanged();
        }
        return;
      case 'fs':
        this.h.setFullscreen?.(v === '1');
        break;
      case 'mute':
        p.state.settings.volume = p.state.settings.volume > 0 ? 0 : 0.8;
        p.saveSettings();
        this.h.settingsChanged();
        break;
      case 'resetset': {
        const def = freshSave().settings;
        const keepChar = p.state.settings.character, keepDiff = p.state.settings.difficulty;
        const needGfx = p.state.settings.quality !== def.quality || p.state.settings.reflections !== def.reflections;
        Object.assign(p.state.settings, def, { character: keepChar, difficulty: keepDiff });
        p.saveSettings();
        this.render();
        if (needGfx && this.h.graphicsChanged) void this.h.graphicsChanged().then(() => this.render());
        else this.h.settingsChanged();
        return;
      }
      case 'title':
        if (!this.h.locked()) this.h.backToTitle?.();
        return;
      case 'noop':
        return;
      case 'askquit':
        this.confirmQuit = true;
        break;
      case 'cancelquit':
        this.confirmQuit = false;
        break;
      case 'quit':
        this.confirmQuit = false;
        this.h.quitApp?.();
        return;
    }
    this.render();
  }
}
