import type { SaveStore } from '../save/saveStore';

/** Chữ chỉ phím chỉ đi cùng người chơi mấy lần đầu; sau đó phải đọc dây, cần, nước và tiếng. */
export type HintKey = 'cast' | 'work' | 'follow' | 'bite' | 'run' | 'lean' | 'tired' | 'shake' | 'refuse' | 'skiff' | 'tracks';
const TIMES: Record<HintKey, number> = { cast: 3, work: 4, follow: 4, bite: 3, run: 3, lean: 3, tired: 3, shake: 3, refuse: 6, skiff: 3, tracks: 3 };

/** Trong một trận, cá chạy rồi mệt rồi lại chạy vẫn tính là một lần dạy. */
const FIGHT = new Set<HintKey>(['run', 'lean', 'tired', 'shake']);

export class Coach {
  private last = new Map<HintKey, { at: number; on: boolean }>();
  private helpFight = false;
  constructor(private store: SaveStore, private now: () => number = () => performance.now() / 1000) {}
  public get always() { return this.store.data.settings.hintsAlways; }

  /** Gọi liên tục khi tình huống đang diễn ra. Mỗi lần gặp mới tính là một lần dạy. */
  public show(k: HintKey): boolean {
    if (this.always) return true;
    const t = this.now(), l = this.last.get(k);
    if (l && t - l.at < (FIGHT.has(k) ? 14 : 1.2)) { l.at = t; return l.on; }
    const seen = this.store.data.coach[k] ?? 0, on = seen < TIMES[k] || (this.helpFight && (FIGHT.has(k) || k === 'bite'));
    if (seen < TIMES[k]) { this.store.data.coach[k] = seen + 1; this.store.touch(); }
    this.last.set(k, { at: t, on });
    return on;
  }
  /** Mất hai con liền thì chỉ lại cách làm ở trận sau. */
  public lost() { this.store.data.lossStreak++; if (this.store.data.lossStreak >= 2) this.helpFight = true; this.store.touch(); }
  public landed() { this.store.data.lossStreak = 0; this.helpFight = false; this.store.touch(); }
}
