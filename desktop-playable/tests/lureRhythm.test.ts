import { describe, expect, it } from 'vitest';
import { LureMotion, Rhythm, rhythmFor } from '../src/physics/lureRhythm';

const DT = 1 / 60;
function run(sec: number, reel: (t: number) => boolean, twitchEvery = 0) {
  const m = new LureMotion(); let next = twitchEvery;
  for (let t = 0; t < sec; t += DT) { if (twitchEvery && t >= next) { m.twitch(); next += twitchEvery; } m.step(DT, reel(t)); }
  return m;
}
const ALL: Rhythm[] = ['steady', 'stopgo', 'hop', 'pop'];
const best = (m: LureMotion) => ALL.reduce((a, b) => (m.score(b) > m.score(a) ? b : a));

describe('nhịp rê mồi', () => {
  it('mỗi cách rê được nhận đúng nhịp', () => {
    expect(best(run(8, () => true))).toBe('steady');
    expect(best(run(8, t => t % 2 < 1))).toBe('stopgo');
    expect(best(run(8, () => false, 2.4))).toBe('hop');
    expect(best(run(8, () => false, 0.95))).toBe('pop');
  });
  it('giật dồn dập bị trừ ở mọi nhịp', () => {
    const spam = run(8, () => false, 0.25);
    expect(spam.overwork01).toBe(1);
    for (const k of ALL) expect(spam.score(k)).toBe(0);
  });
  it('mồi sống thì để yên là đúng', () => {
    const idle = run(8, () => false);
    expect(rhythmFor('PelagicSprinter', 'LiveBait')).toBe('still');
    expect(idle.score('still')).toBe(1);
    expect(idle.isIdle).toBe(true);
    for (const k of ALL) expect(idle.score(k)).toBe(0);
  });
});
