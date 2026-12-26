import { describe, expect, it } from 'vitest';
import { NavGrid } from '../src/stealth/navGrid';
import { sightRange } from '../src/stealth/patrolGuardSystem';

const box = { minX: 0, maxX: 100, minZ: 0, maxZ: 60 };
describe('lưới tìm đường', () => {
  it('đi vòng qua tường, không xuyên', () => {
    const n = new NavGrid(box, 2, (x, z) => !(x > 48 && x < 52 && z < 50)), p = n.path(10, 10, 90, 10)!;
    expect(Math.max(...p.map(q => q.z))).toBeGreaterThan(50);
    for (let i = 1; i < p.length; i++) expect(n.clear(p[i - 1].x, p[i - 1].z, p[i].x, p[i].z) || Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z) < 3).toBe(true);
    expect(p.at(-1)).toEqual({ x: 90, z: 10 });
  });
  it('kín đường thì trả null, loang chỉ tới chỗ đi được', () => {
    const n = new NavGrid(box, 2, x => !(x > 48 && x < 52));
    expect(n.path(10, 10, 90, 10)).toBeNull();
    const d = n.flood([n.nearest(10, 10)]);
    expect(d[n.idx(40, 40)]).toBeGreaterThan(0); expect(d[n.idx(90, 40)]).toBe(-1);
  });
  it('bản đồ rộng nhiều vật cản: mỗi ô xét nhiều nhất một lần, đường gần như ngắn nhất', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, W = 260, H = 110;
    const wall = new Set<number>(); for (let i = 0; i < W * H * 0.28; i++) wall.add(Math.floor(rnd() * W * H));
    const n = new NavGrid({ minX: 0, maxX: W * 2, minZ: 0, maxZ: H * 2 }, 2, (x, z) => !wall.has(Math.floor(z / 2) * W + Math.floor(x / 2)));
    let found = 0;
    for (let i = 0; i < 120; i++) {
      const a = [rnd() * W * 2, rnd() * H * 2, rnd() * W * 2, rnd() * H * 2], p = n.path(a[0], a[1], a[2], a[3]);
      expect(n.visited).toBeLessThanOrEqual(W * H);
      if (!p) continue; found++;
      const steps = n.flood([n.nearest(a[0], a[1])])[n.nearest(a[2], a[3], 8)], len = p.slice(1).reduce((s, q, j) => s + Math.hypot(q.x - p[j].x, q.z - p[j].z), 0);
      expect(len).toBeLessThanOrEqual(steps * 2 + 6); // steps: đường ngắn nhất chỉ đi bốn hướng
    }
    expect(found).toBeGreaterThan(80);
  });
  it('tầm mắt người gác: đêm ngắn hơn ngày, cúi thì ngắn hơn đứng', () => {
    expect(sightRange(1, false, false)).toBeCloseTo(28); expect(sightRange(0.05, false, false)).toBeLessThan(20);
    expect(sightRange(0.05, true, false)).toBeLessThan(12);
  });
});
