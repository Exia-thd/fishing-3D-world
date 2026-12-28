import { EXTRA_MAPS } from './extraMaps';
import speciesBundle from '../../../Assets/Resources/Data/fish_species_250.json';
import mapsCsvRaw from '../../../Assets/Resources/Data/100_maps_manifest.csv?raw';

export interface SpeciesRecord {
  id: string;
  scientificName: string;
  commonNameEN: string;
  commonNameVI: string;
  habitat: string;
  biomes: string[];
  tempMinC: number;
  tempMaxC: number;
  minDO: number;
  depthMinM: number;
  depthMaxM: number;
  salinityMinPPT: number;
  salinityMaxPPT: number;
  hasSwimBladder: boolean;
  maxIGFAWeightKg: number;
  naturalMaxWeightKg: number;
  allometryA: number;
  allometryB: number;
  rareMorphs: { albino: number; melanistic: number; xanthic: number };
  sensory: { vision: number; lateralLine: number; olfaction: number };
  preferredLures: string[];
  fightArchetype: string;
  igfaNote: string;
}

export interface MapManifestRecord {
  mapId: string;
  biomeId: string;
  region: string;
  displayNameVI: string;
  displayNameEN: string;
  country: string;
  lat: number;
  lon: number;
  elevationRangeMeters: number;
  salinityPPT: number;
  baseWaterTempC: number;
  waterTintHex: string;
  primaryStyle: string;
  copernicusAttribution: string;
}

export interface BiomeVisualProfile {
  biomeId: string;
  nameVI: string;
  bankHex: number;
  rockHex: number;
  foliageHex: number;
  skyTopHex: number;
  skyHorizonHex: number;
  rockDensity: number;
  treeDensity: number;
  lilyDensity: number;
  maxDepthM: number;
}

export const BIOME_PROFILES: Record<string, BiomeVisualProfile> = {
  SEAsiaMekong: { biomeId: 'SEAsiaMekong', nameVI: 'Đồng Bằng Sông & Kênh Rạch ĐNÁ', bankHex: 0x5c4f33, rockHex: 0x625d54, foliageHex: 0x2d6b29, skyTopHex: 0x2a7ec4, skyHorizonHex: 0xb7dbe6, rockDensity: 0.65, treeDensity: 0.9, lilyDensity: 0.95, maxDepthM: 14 },
  AmazonCongo: { biomeId: 'AmazonCongo', nameVI: 'Rừng Mưa Nhiệt Đới Amazon & Congo', bankHex: 0x473d28, rockHex: 0x525048, foliageHex: 0x1e5c24, skyTopHex: 0x266fa8, skyHorizonHex: 0xaad4c8, rockDensity: 0.45, treeDensity: 1.0, lilyDensity: 0.85, maxDepthM: 18 },
  MangroveEstuary: { biomeId: 'MangroveEstuary', nameVI: 'Rừng Ngập Mặn & Cửa Sông Nước Lợ', bankHex: 0x524938, rockHex: 0x666459, foliageHex: 0x296133, skyTopHex: 0x2b7cb8, skyHorizonHex: 0xb8d8e6, rockDensity: 0.4, treeDensity: 0.9, lilyDensity: 0.35, maxDepthM: 12 },
  TropicalCoralReef: { biomeId: 'TropicalCoralReef', nameVI: 'Rạn San Hô & Đảo Đá Vôi Nhiệt Đới', bankHex: 0xd8c89e, rockHex: 0x7d8480, foliageHex: 0x387a33, skyTopHex: 0x1273cc, skyHorizonHex: 0xade3fa, rockDensity: 0.95, treeDensity: 0.55, lilyDensity: 0, maxDepthM: 22 },
  NorthAmericaTemperate: { biomeId: 'NorthAmericaTemperate', nameVI: 'Hồ & Sông Ôn Đới Bắc Mỹ', bankHex: 0x565c3d, rockHex: 0x75736b, foliageHex: 0x38662e, skyTopHex: 0x3072b8, skyHorizonHex: 0xb8d2eb, rockDensity: 0.7, treeDensity: 0.85, lilyDensity: 0.65, maxDepthM: 16 },
  AlpineMountainStream: { biomeId: 'AlpineMountainStream', nameVI: 'Suối Núi Cao & Thung Lũng Đá', bankHex: 0x6b6d61, rockHex: 0x858a8f, foliageHex: 0x295733, skyTopHex: 0x2465b5, skyHorizonHex: 0xc2ddf5, rockDensity: 1.0, treeDensity: 0.75, lilyDensity: 0, maxDepthM: 11 },
  EuropeanCarpRiver: { biomeId: 'EuropeanCarpRiver', nameVI: 'Hồ Rừng Bạch Dương & Sông Châu Âu', bankHex: 0x526138, rockHex: 0x73736b, foliageHex: 0x477533, skyTopHex: 0x3e76b0, skyHorizonHex: 0xbfd4e0, rockDensity: 0.45, treeDensity: 0.8, lilyDensity: 0.7, maxDepthM: 14 },
  NordicFjord: { biomeId: 'NordicFjord', nameVI: 'Vịnh Hẹp Bắc Âu & Biển Lạnh', bankHex: 0x575c61, rockHex: 0x59616b, foliageHex: 0x244733, skyTopHex: 0x2b5073, skyHorizonHex: 0xa3bdd6, rockDensity: 1.0, treeDensity: 0.45, lilyDensity: 0, maxDepthM: 24 },
  ArcticIceTundra: { biomeId: 'ArcticIceTundra', nameVI: 'Hồ Đóng Băng & Lãnh Nguyên Bắc Cực', bankHex: 0xd6e0eb, rockHex: 0x858f9e, foliageHex: 0x38574d, skyTopHex: 0x426f9e, skyHorizonHex: 0xc7dbf0, rockDensity: 0.7, treeDensity: 0.3, lilyDensity: 0, maxDepthM: 20 },
  SurfAndRock: { biomeId: 'SurfAndRock', nameVI: 'Bờ Biển Sóng Lớn & Ghềnh Đá', bankHex: 0xc7b88f, rockHex: 0x6b6b70, foliageHex: 0x426b38, skyTopHex: 0x2272b8, skyHorizonHex: 0xb3d6f0, rockDensity: 0.95, treeDensity: 0.25, lilyDensity: 0, maxDepthM: 18 },
  OffshorePelagic: { biomeId: 'OffshorePelagic', nameVI: 'Đại Dương Khơi & Rãnh Biển Sâu', bankHex: 0x4d5761, rockHex: 0x596166, foliageHex: 0x335938, skyTopHex: 0x1055a6, skyHorizonHex: 0x94c7f5, rockDensity: 0.25, treeDensity: 0.0, lilyDensity: 0, maxDepthM: 26 },
  UrbanHarbor: { biomeId: 'UrbanHarbor', nameVI: 'Đô Thị Cảng Biển & Hồ Nhân Tạo', bankHex: 0x707375, rockHex: 0x7a7a80, foliageHex: 0x3d663d, skyTopHex: 0x3b6387, skyHorizonHex: 0xa8bdd1, rockDensity: 0.55, treeDensity: 0.2, lilyDensity: 0.1, maxDepthM: 15 }
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let inQ = false;
  let cur = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (c === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}

export async function loadCanonicalDatasets(): Promise<{ species: SpeciesRecord[]; maps: MapManifestRecord[] }> {
  const lines = mapsCsvRaw.trim().split(/\r?\n/);
  const maps: MapManifestRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const c = splitCsvLine(lines[i]);
    if (c.length < 15) continue;
    maps.push({
      mapId: c[0],
      biomeId: c[1],
      region: c[2],
      displayNameVI: c[3],
      displayNameEN: c[4],
      country: c[5] === 'Vietnam' ? 'Việt Nam' : c[5],
      lat: parseFloat(c[6]) || 11.1,
      lon: parseFloat(c[7]) || 107.1,
      elevationRangeMeters: parseFloat(c[8]) || 65,
      salinityPPT: parseFloat(c[10]) || 0.2,
      baseWaterTempC: parseFloat(c[11]) || 27.5,
      waterTintHex: c[12] || '#3b5c49',
      primaryStyle: c[13],
      copernicusAttribution: c[14]
    });
  }
  return { species: speciesBundle.species as SpeciesRecord[], maps: [...maps, ...EXTRA_MAPS] };
}
