import { Character, CHARACTERS } from '../character/characters';
import { formatVnd } from '../progress/progression';
import type { Progression } from '../progress/progression';
import { esc } from './hud';

/** Điều kiện mở khoá, kèm nút mua hoặc thanh tiến độ. */
export function unlockText(c: Character, p: Progression): string {
  const u = c.unlock, s = p.state;
  if (u.kind === 'buy') { const low = s.level < u.level; return `<button data-a="buychar" data-v="${c.id}" data-buy="${c.id}" class="buy" ${low || s.cashVnd < u.price ? 'disabled' : ''}>${low ? `Cần cấp ${u.level} · ` : ''}${formatVnd(u.price)}</button>`; }
  if (u.kind === 'deed') { const n = Math.min(u.target, u.now(s)); return `<div class="deed"><span>${esc(u.text)}</span><b>${n}/${u.target}</b><i><u style="width:${(n / u.target) * 100}%"></u></i></div>`; }
  return '';
}
export function peoplePage(p: Progression, lock: string): string {
  const now = p.state.settings.character, own = CHARACTERS.filter(c => p.owns(c.id)).length;
  return `<h3>Nhân vật, đã mở ${own}/${CHARACTERS.length}</h3><p class="note">${lock ? esc(lock.replace(/, .*$/, ', xong mới đổi người được.')) : 'Mỗi người một kỹ năng riêng. Kỹ năng có dấu <kbd>G</kbd> phải bấm mới dùng, còn lại lúc nào cũng có tác dụng.'}</p>
    <div class="people">${CHARACTERS.map(c => { const has = p.owns(c.id), on = c.id === now; return `<div class="person ${has ? '' : 'locked'} ${on ? 'on' : ''}"><div><b>${esc(c.name)}</b><small>${esc(c.job)}</small></div><p><strong>${c.active ? '<kbd>G</kbd>' : ''}${esc(c.skill)}</strong>${esc(c.say)}${c.active ? `. Hồi ${c.active.cd} giây` : ''}</p>${has ? `<button data-a="char" data-v="${c.id}" class="${on ? 'act' : ''}" ${lock && !on ? 'disabled' : ''}>${on ? 'Đang chơi' : 'Chọn'}</button>` : unlockText(c, p)}</div>`; }).join('')}</div>`;
}
