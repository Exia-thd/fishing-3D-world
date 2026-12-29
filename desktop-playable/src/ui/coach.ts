import type { SaveStore } from '../save/saveStore';

/** Chữ chỉ phím chỉ đi cùng người chơi mấy lần đầu, trừ lúc cá cắn và lúc kéo cá: chỉ có vài giây để bấm, quên phím là mất cá nên luôn nhắc. */
export type HintKey = 'cast' | 'work' | 'follow' | 'bite' | 'run' | 'lean' | 'tired' | 'shake' | 'refuse' | 'skiff' | 'tracks';
const TIMES: Record<HintKey, number> = { cast: 3, work: 4, follow: 4, bite: Infinity, run: Infinity, lean: Infinity, tired: Infinity, shake: Infinity, refuse: 6, skiff: 3, tracks: 3 };

export class Coach {
  private last = new Map<HintKey, { at: number; on: boolean }>();
  constructor(private store: SaveStore, private now: () => number = () => performance.now() / 1000) {}
  public get always() { return this.store.data.settings.hintsAlways; }

  /** Gọi liên tục khi tình huống đang diễn ra. Mỗi lần gặp mới tính là một lần dạy. */
  public show(k: HintKey): boolean {
    if (this.always || TIMES[k] === Infinity) return true;
    const t = this.now(), l = this.last.get(k);
    if (l && t - l.at < 1.2) { l.at = t; return l.on; }
    const seen = this.store.data.coach[k] ?? 0, on = seen < TIMES[k];
    if (seen < TIMES[k]) { this.store.data.coach[k] = seen + 1; this.store.touch(); }
    this.last.set(k, { at: t, on });
    return on;
  }
  public lost() { this.store.data.lossStreak++; this.store.touch(); }
  public landed() { this.store.data.lossStreak = 0; this.store.touch(); }
}
