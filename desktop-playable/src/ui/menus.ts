import { TRAITS } from '../world/mapTraits';
import { BIOME_PROFILES, MapManifestRecord, SpeciesRecord } from '../data/dataLoader';
import type { FishingPhysicsEngine } from '../physics/fishingPhysics';
import type { SaveData, SaveStore } from '../save/saveStore';
import { peoplePage } from './people';
import { formatVnd, Progression } from '../progress/progression';
import { LURE_SHOP, MAX_TIER, OPEN_MAPS, requiredLevel, UPGRADE_LABEL, UpgradeKind, upgradePrice } from '../progress/catalog';
import { DIFFICULTIES, perkLevel, perkPrice, PERKS } from '../progress/perks';
import { esc } from './hud';
import { LEGEND } from './paperMap';

export type Tab = 'none' | 'pause' | 'maps' | 'shop' | 'people' | 'skills' | 'log' | 'settings';
const TABS: [Tab, string, string][] = [['pause', 'Tạm dừng', 'Esc'], ['maps', 'Bản đồ', 'M'], ['shop', 'Cửa hàng', 'B'], ['people', 'Nhân vật', 'P'], ['skills', 'Nâng cấp', 'N'], ['log', 'Sổ cá', 'F'], ['settings', 'Cài đặt', 'O']];
const CONTROLS: [string, string][] = [
  ['W A S D', 'Đi lại'], ['Shift', 'Giữ để chạy, bấm đúp để lộn'], ['Space', 'Nhảy; đang nấp thì nín thở'], ['C', 'Cúi, đi êm; đang bơi thì lặn'],
  ['Chuột trái', 'Giữ để ném, giữ để thu dây'], ['Chuột phải', 'Nhấp mồi, giật đóng lưỡi, ghì cần'], ['Lăn chuột', 'Tăng giảm côn máy'], ['A / D', 'Khi dòng cá: ghì cần ngược hướng cá'],
  ['E', 'Đỡ cú lắc đầu, vớt cá, chui nấp, lên xuồng, thoát'], ['Z / R', 'Quẳng bao cá lại, ném đá dụ bảo vệ'], ['G', 'Kỹ năng riêng của nhân vật'], ['X', 'Cất hoặc rút cần'], ['1 – 4', 'Đổi bộ cần'], ['U', 'Nhìn dưới nước theo mồi'],
  ['L / V / K', 'Sonar: bật, đổi chế độ, khoá chỗ'], ['` / Q', 'Khoá nhìn mồi, đánh dấu chỗ ném'], ['J', 'Ẩn hiện nhiệm vụ'], ['F11', 'Toàn màn hình']
];

export interface MenuHost {
  maps: MapManifestRecord[]; species: SpeciesRecord[]; prog: Progression; store: SaveStore; physics: FishingPhysicsEngine;
  currentMap: () => MapManifestRecord; info: () => string;
  travel: (m: MapManifestRecord) => void; resume: () => void; rest: (hour: number) => void;
  chart: (c: HTMLCanvasElement) => void; locked: () => string;
  loadoutChanged: () => void; perksChanged: () => void; difficultyChanged: () => void; settingsChanged: () => void; setCharacter: (id: string) => Promise<void>; coin: () => void;
}

export class Menus {
  public tab: Tab = 'none';
  private biome = 'ALL';
  private logFilter: 'all' | 'here' | 'caught' = 'here';
  private slot = 0;
  private root = document.getElementById('menu-root')!;
  constructor(private h: MenuHost) {
    this.root.addEventListener('click', e => this.click((e.target as HTMLElement).closest('[data-a]') as HTMLElement | null));
    this.root.addEventListener('input', e => this.input(e.target as HTMLInputElement));
  }
  public get open() { return this.tab !== 'none'; }
  public show(tab: Tab) { this.tab = tab; if (tab === 'shop') this.slot = this.h.physics.activeSlotIdx; this.render(); }

  private render() {
    if (this.tab === 'none') { this.root.innerHTML = ''; return; }
    const old = this.root.querySelector('.scroll')?.scrollTop ?? 0, same = this.root.dataset.tab === this.tab;
    this.root.dataset.tab = this.tab;
    const body = this.tab === 'maps' ? this.maps() : this.tab === 'shop' ? this.shop() : this.tab === 'people' ? peoplePage(this.h.prog, this.h.locked()) : this.tab === 'skills' ? this.skills() : this.tab === 'log' ? this.log() : this.tab === 'settings' ? this.settings() : this.pause();
    this.root.innerHTML = `<div class="menu"><nav>${TABS.map(([t, l, k]) => `<button data-a="tab" data-v="${t}" class="${t === this.tab ? 'act' : ''}">${l}<kbd>${k}</kbd></button>`).join('')}<span class="grow"></span><b class="cash">${formatVnd(this.h.prog.state.cashVnd)}</b><button data-a="resume" class="primary">Câu tiếp</button></nav><div class="scroll">${body}</div></div>`;
    const c = this.root.querySelector('canvas.chart') as HTMLCanvasElement | null; if (c) this.h.chart(c);
    if (same) this.root.querySelector('.scroll')!.scrollTop = old;
  }

  private pause() {
    const s = this.h.prog.state;
    const lk = this.h.locked(), g = s.night;
    return `<section class="cols"><div><h3>Điều khiển</h3><dl class="controls">${CONTROLS.map(([k, d]) => `<dt>${esc(k)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></div>
      <div><h3>Nghỉ tới</h3><div class="row">${[[5.6, 'Bình minh'], [11, 'Trưa'], [17.1, 'Hoàng hôn'], [21, 'Đêm']].map(([v, l]) => `<button data-a="rest" data-v="${v}" ${lk ? 'disabled' : ''}>${l}</button>`).join('')}</div>
      <p class="note">${lk ? esc(lk) : 'Bình minh và hoàng hôn cá ăn mạnh nhất. Ban đêm khó bị nhìn thấy hơn, nhưng drone soi được thân nhiệt. Nghỉ qua 6 giờ sáng là chốt sổ đêm nay.'}</p>
      ${s.settings.relaxed ? '' : `<h3>Sổ nợ</h3><div class="line"><div><b>${g.active ? `Đêm ${g.n}` : 'Đêm tới'}</b><small>Hụt một đêm: phần thiếu cộng 20% vào nợ. Hai đêm liền: bị giữ một bộ cần. Ba đêm liền: vào màn phạt.</small></div><span class="cash">${formatVnd(g.delivered)} / ${formatVnd(g.quota)}</span></div>${s.debt > 0 ? `<div class="line"><div><b>Đang nợ ${formatVnd(s.debt)}</b><small>${s.heldSlot >= 0 ? 'Trả đủ thì lấy lại được bộ cần đang bị giữ' : `Đã hụt ${s.misses} đêm liền`}</small></div><button data-a="debt" ${s.cashVnd > 0 ? '' : 'disabled'}>Trả ${formatVnd(Math.min(s.debt, s.cashVnd))}</button></div>` : ''}`}
      <h3>Việc phụ đêm nay</h3>${s.quests.map(q => `<div class="line"><div><b>${esc(q.title)}</b><small>${esc(q.desc)}</small></div><span>${q.completed ? 'Đã xong' : `${q.progress}/${q.target}`}</span><span class="cash">${formatVnd(q.rewardVnd)}</span></div>`).join('')}
      <h3>Thành tích</h3><p class="note">Cấp ${s.level} · đã câu ${s.totalCaught} con · ${Object.keys(s.records).length}/${this.h.species.length} loài · ${s.visitedMaps.length}/${this.h.maps.length} bản đồ</p>
      <p class="note dim">${esc(this.h.info())}</p></div></section>`;
  }

  private maps() {
    const { maps, prog } = this.h, cur = this.h.currentMap().mapId, list = this.biome === 'ALL' ? [...maps].sort((a, b) => +OPEN_MAPS.includes(b.mapId) - +OPEN_MAPS.includes(a.mapId)) : maps.filter(m => m.biomeId === this.biome);
    const lk = this.h.locked();
    return `<canvas class="chart"></canvas><div class="legend">${LEGEND}</div>${lk ? `<p class="note">${esc(lk)}</p>` : ''}<div class="chips"><button data-a="biome" data-v="ALL" class="${this.biome === 'ALL' ? 'act' : ''}">Tất cả ${maps.length}</button>${Object.values(BIOME_PROFILES).map(b => `<button data-a="biome" data-v="${b.biomeId}" class="${this.biome === b.biomeId ? 'act' : ''}">${esc(b.nameVI)}</button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-set="freeRoam" ${prog.state.settings.freeRoam ? 'checked' : ''}> Đi tự do, bỏ qua yêu cầu cấp</label>
      <div class="grid">${list.map(m => {
        const ok = prog.canVisit(m, maps), here = m.mapId === cur, seen = prog.state.visitedMaps.includes(m.mapId);
        return `<button class="mapcard ${here ? 'here' : ''}" data-a="go" data-v="${m.mapId}" ${ok && !here && !lk ? '' : 'disabled'} style="--tint:${/^#[0-9a-f]{6}$/i.test(m.waterTintHex) ? m.waterTintHex : '#456'}"><b>${esc(m.displayNameVI)}</b><small>${esc(m.country)} · ${m.baseWaterTempC.toFixed(0)}°C · ${m.salinityPPT > 15 ? 'nước mặn' : m.salinityPPT > 2 ? 'nước lợ' : 'nước ngọt'}</small><i>${esc(TRAITS[m.mapId]?.note ?? '')}</i><em>${prog.heatOf(m.mapId) ? `Nóng ${prog.heatOf(m.mapId)}/3 · ` : ''}${here ? 'Đang ở đây' : !ok ? `Cần cấp ${requiredLevel(m, maps)}` : seen ? 'Đã đến' : 'Mở'}</em></button>`;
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
    const chk = (k: keyof SaveData['settings'], l: string) => `<label class="check"><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}> ${l}</label>`;
    return `<section class="cols"><div><h3>Hình và tiếng</h3><div class="chips">${([['medium', 'Đồ hoạ: Vừa'], ['high', 'Đồ hoạ: Cao (GTA V)'], ['ultra', 'Đồ hoạ: Siêu thực']] as const).map(([v, l]) => `<button data-a="qual" data-v="${v}" class="${s.quality === v ? 'act' : ''}">${l}</button>`).join('')}</div>
      <label class="range">Góc nhìn <output>${s.fov}°</output><input type="range" min="50" max="95" value="${s.fov}" data-set="fov"></label>
      <label class="range">Âm lượng <output>${Math.round(s.volume * 100)}%</output><input type="range" min="0" max="100" value="${Math.round(s.volume * 100)}" data-set="volume"></label>
      ${chk('reflections', 'Mặt nước phản chiếu cảnh vật (tắt đi nếu máy yếu)')}${chk('autoRes', 'Tự giảm độ nét khi khung hình tụt dưới 50')}
      <h3>Cách chơi</h3>${chk('holdToReel', 'Giữ chuột trái để thu dây (bỏ chọn: bấm để bật tắt)')}${chk('hintsAlways', 'Luôn hiện chỉ dẫn phím và bảng thông số (bỏ chọn: chỉ hiện mấy lần đầu)')}${chk('quickKeys', 'Bảng phím nhanh bên phải màn hình (phím H)')}${chk('juice', 'Khựng hình lúc đóng lưỡi, quay chậm khi cá lớn nhảy')}${chk('freeRoam', 'Đi tự do mọi bản đồ')}${chk('relaxed', 'Câu thong thả: không chỉ tiêu, không nợ, bị bắt chỉ mất cá')}<h3>Ghi công</h3><p class="note">Hai mươi bốn nhân vật: Microsoft Rocketbox (MIT). Hoạt ảnh: Quaternius (CC0). Đá, gỗ, vật liệu nền: Poly Haven (CC0). Trên Sketchfab, giấy phép CC BY 4.0, đã giảm lưới và nén ảnh: Fishing Supplies Set (FrodoUndead), Blue Fishing Lure (davidg.dev), Coral (rkuhlf), Barramundi fish (Beeapo), Sailfish (Mateus Schwaab), Blue Marlin (An Evil Sonic), Northern Pike (Nullified), mahi mahi (fishdohnfish1019name), Spinning Reel (SiBeRiEIIIkA), Fishing Tackle Box (Sebastian Webster), Viet Boat (jojo_kyduyen), Old Boat (donnichols), Stilt house in DenHung (Wang Sh D), Stylized Lotus Flower (Kigha). Cá lóc: ffish.asia / floraZia.com (CC0). Âm thanh từ Wikimedia Commons, đã cắt và cân âm lượng: ếch đêm (ElemePodcast, CC BY 4.0), chim rừng sáng sớm (DivyaCM, CC BY 4.0), sóng biển (Luftrum, CC BY 3.0), ve (Ngguls, CC0), sóng bờ, suối, tiếng quẫy nước (earthcalling, stephan, gradha, phạm vi công cộng).</p></div></section>`;
  }

  private input(t: HTMLInputElement) {
    const k = t.dataset.set, s = this.h.prog.state.settings;
    if (!k) return;
    if (k === 'fov') { s.fov = Number(t.value); t.parentElement!.querySelector('output')!.textContent = `${s.fov}°`; }
    else if (k === 'volume') { s.volume = Number(t.value) / 100; t.parentElement!.querySelector('output')!.textContent = `${t.value}%`; }
    else if (k === 'reflections' || k === 'autoRes' || k === 'holdToReel' || k === 'freeRoam' || k === 'relaxed' || k === 'hintsAlways' || k === 'quickKeys' || k === 'juice') s[k] = t.checked;
    this.h.prog.saveSettings();
    this.h.settingsChanged();
    if (k === 'freeRoam' && this.tab === 'maps') this.render();
  }

  private click(b: HTMLElement | null) {
    if (!b || (b as HTMLButtonElement).disabled) return;
    const v = b.dataset.v ?? '', p = this.h.prog;
    switch (b.dataset.a) {
      case 'tab': this.show(v as Tab); return;
      case 'resume': this.h.resume(); return;
      case 'rest': if (!this.h.locked()) this.h.rest(Number(v)); return;
      case 'biome': this.biome = v; break;
      case 'logf': this.logFilter = v as 'all'; break;
      case 'go': { if (this.h.locked()) return; const m = this.h.maps.find(q => q.mapId === v); if (m && p.canVisit(m, this.h.maps)) this.h.travel(m); return; }
      case 'slot': this.slot = Number(v); if (this.h.physics.phase === 'Idle') this.h.physics.equipSlot(this.slot); break;
      case 'debt': if (p.payDebt() > 0) { this.h.coin(); this.h.loadoutChanged(); } break;
      case 'up': if (p.buyUpgrade(this.slot, v as UpgradeKind)) { this.h.coin(); this.h.loadoutChanged(); } break;
      case 'perk': if (p.buyPerk(v)) { this.h.coin(); this.h.perksChanged(); } break;
      case 'diff': if (!this.h.locked() && p.setDifficulty(Number(v))) this.h.difficultyChanged(); break;
      case 'lure':
        if (v && !p.state.ownedLures.includes(v)) { if (!p.buyLure(v)) break; this.h.coin(); }
        p.equipLure(this.slot, v); this.h.loadoutChanged(); break;
      case 'buychar': if (p.buyCharacter(v)) { this.h.coin(); void this.h.setCharacter(v); } break;
      case 'char': if (!p.owns(v) || this.h.locked()) return; void this.h.setCharacter(v).then(() => this.render()); return;
      case 'qual':
        if (v === 'medium' || v === 'high' || v === 'ultra') {
          p.state.settings.quality = v;
          p.saveSettings();
          this.h.settingsChanged();
        }
        break;
    }
    this.render();
  }
}
