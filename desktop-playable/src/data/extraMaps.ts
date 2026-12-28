import type { MapManifestRecord } from './dataLoader';

/** Bản đồ thêm riêng cho bản máy tính. Tệp CSV 100 bản đồ dùng chung với bản Unity nên không ghi vào đó. Địa danh hư cấu, địa hình dựng bằng code. */
const m = (mapId: string, displayNameVI: string, displayNameEN: string, region: string, lat: number, lon: number, waterTintHex: string, baseWaterTempC: number): MapManifestRecord => ({ mapId, biomeId: 'SEAsiaMekong', region, displayNameVI, displayNameEN, country: 'Việt Nam', lat, lon, elevationRangeMeters: 40, salinityPPT: 0.2, baseWaterTempC, waterTintHex, primaryStyle: 'Bottom', copernicusAttribution: '' });
export const EXTRA_MAPS: MapManifestRecord[] = [
  m('MAP_101', 'Làng Bến Rơm', 'Straw Wharf Village', 'Đồng bằng', 10.2, 105.9, '#5a6a48', 28.5),
  m('MAP_102', 'Rừng Già Suối Mây', 'Old Forest', 'Rừng già', 11.4, 107.4, '#2c4a34', 25),
  m('MAP_103', 'Thung Lũng Mùa Mưa', 'Monsoon Valley', 'Thung lũng', 15.6, 107.8, '#6a5c3c', 25.5)
];
