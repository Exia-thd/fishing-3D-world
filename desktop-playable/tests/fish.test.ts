import { describe, expect, it } from 'vitest';
import bundle from '../../Assets/Resources/Data/fish_species_250.json';
import type { SpeciesRecord } from '../src/data/dataLoader';
import { BODY_KEYS, bodyOf, hasExplicitBody } from '../src/fish/fishBodies';
import { fishGeometry } from '../src/fish/fishMesh';
import { lengthCmOf } from '../src/ecosystem/ecosystem';
import { freshSave, parseSave } from '../src/save/saveStore';

const species = bundle.species as unknown as SpeciesRecord[];

describe('cá', () => {
  it('mọi loài đều được gán dáng thân theo chi', () => {
    expect(species.filter(s => !hasExplicitBody(s)).map(s => s.scientificName)).toEqual([]);
    expect(new Set(species.map(bodyOf)).size).toBeGreaterThanOrEqual(18);
  });
  it('mỗi dáng có lưới hợp lệ, dài ~1 đơn vị và gọn nhẹ', () => {
    for (const k of BODY_KEYS) {
      const g = fishGeometry(k);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      const len = b.max.z - b.min.z;
      expect(len, k).toBeGreaterThan(0.85);
      expect(len, k).toBeLessThan(1.35);
      expect(g.index!.count / 3, k).toBeLessThan(2500);
      expect(Array.from(g.attributes.position.array).every(Number.isFinite), k).toBe(true);
    }
  });
  it('chiều dài thật nằm trong khoảng tự nhiên', () => {
    for (const s of species) {
      const cm = lengthCmOf(s, s.maxIGFAWeightKg);
      expect(cm, s.commonNameEN).toBeGreaterThan(20);
      expect(cm, s.commonNameEN).toBeLessThan(500);
    }
  });
});

describe('file lưu', () => {
  it('đọc được bản v1 và giữ tiền, cấp, bản đồ', () => {
    const s = parseSave(JSON.stringify({ cashVnd: 4200000, xp: 10, level: 5, totalCaught: 9, visitedMaps: ['MAP_001', 'MAP_028'], quests: [{ id: 'q' }] }));
    expect([s.version, s.cashVnd, s.level, s.visitedMaps.length, s.quests.length]).toEqual([2, 4200000, 5, 2, 0]);
  });
  it('file hỏng không làm sập game', () => {
    expect(parseSave('{{{')).toEqual(freshSave());
    expect(parseSave('{"cashVnd":"x","upgrades":{"rod":[9,-1]}}').upgrades.rod).toEqual([3, 0, 0, 0]);
  });
});
