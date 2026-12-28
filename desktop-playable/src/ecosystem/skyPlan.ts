/** Kiểu trời, và mỗi vùng hay gặp kiểu nào. */
export type Sky = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow';
export const SKY_VI: Record<Sky, string> = { clear: 'Quang mây', cloudy: 'Nhiều mây', rain: 'Mưa', storm: 'Mưa giông', fog: 'Sương mù', snow: 'Tuyết rơi' };
export interface SkyTarget { cloud: number; rain: number; fog: number; snow: number; wind: number }
export const SKY: Record<Sky, SkyTarget> = {
  clear: { cloud: 0.22, rain: 0, fog: 0, snow: 0, wind: 3.6 }, cloudy: { cloud: 0.68, rain: 0, fog: 0.06, snow: 0, wind: 6 },
  rain: { cloud: 0.92, rain: 0.7, fog: 0.12, snow: 0, wind: 6.4 }, storm: { cloud: 1, rain: 1, fog: 0.18, snow: 0, wind: 11.5 },
  fog: { cloud: 0.55, rain: 0, fog: 1, snow: 0, wind: 1.4 }, snow: { cloud: 0.85, rain: 0, fog: 0.3, snow: 1, wind: 4.5 }
};
type Climate = Partial<Record<Sky, number>>;
const CLIMATE: Record<string, Climate> = {
  SEAsiaMekong: { clear: 5, cloudy: 3, rain: 3, storm: 1.4, fog: 0.8 }, AmazonCongo: { clear: 3, cloudy: 3, rain: 4, storm: 1.6, fog: 1.4 }, MangroveEstuary: { clear: 4, cloudy: 3, rain: 3, storm: 1.2, fog: 1 },
  TropicalCoralReef: { clear: 7, cloudy: 2, rain: 1.6, storm: 1 }, NorthAmericaTemperate: { clear: 5, cloudy: 3, rain: 2, storm: 0.8, fog: 1.2 }, AlpineMountainStream: { clear: 4, cloudy: 3, rain: 2, storm: 0.6, fog: 1.6 },
  EuropeanCarpRiver: { clear: 3, cloudy: 4, rain: 2.4, storm: 0.5, fog: 2 }, NordicFjord: { clear: 3, cloudy: 4, rain: 2.6, storm: 0.6, fog: 1.6 }, ArcticIceTundra: { clear: 4, cloudy: 2, snow: 4, fog: 1 },
  SurfAndRock: { clear: 5, cloudy: 3, rain: 2, storm: 1.4, fog: 0.6 }, OffshorePelagic: { clear: 6, cloudy: 3, rain: 1.6, storm: 1 }, UrbanHarbor: { clear: 3, cloudy: 4, rain: 3, storm: 0.8, fog: 1.6 }
};
const BY_MAP: Record<string, Climate> = { MAP_102: { cloudy: 3, fog: 4, rain: 2, clear: 2 }, MAP_103: { rain: 5, storm: 3 } };
export const climateOf = (mapId: string, biome: string): Climate => BY_MAP[mapId] ?? CLIMATE[biome] ?? CLIMATE.SEAsiaMekong;
/** Rút thăm kiểu trời kế tiếp. Không lặp lại kiểu đang có nếu còn kiểu khác. */
export function pickSky(c: Climate, now: Sky | null, r = Math.random()): Sky {
  const l = (Object.entries(c) as [Sky, number][]).filter(([k]) => k !== now), pool = l.length ? l : (Object.entries(c) as [Sky, number][]);
  let q = r * pool.reduce((a, [, w]) => a + w, 0); for (const [k, w] of pool) if ((q -= w) <= 0) return k;
  return pool[pool.length - 1][0];
}
/** Mưa rào át tiếng chân, mưa và sương che mắt. */
export const hearMult = (rain: number, wind: number) => 1 - 0.5 * rain - 0.1 * Math.min(1, Math.max(0, wind - 6) / 6);
export const sightMult = (rain: number, fog: number, snow: number, flash: number) => { const m = (1 - 0.28 * rain) * (1 - 0.42 * fog) * (1 - 0.2 * snow); return m + (1.05 - m) * Math.min(1, flash) * 0.8; };
