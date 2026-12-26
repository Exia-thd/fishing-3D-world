/** Tài nguyên đi kèm bản phát hành (tính từ public/assets); mỗi mục có dòng giấy phép tương ứng trong ASSET_LICENSES.csv. */
export const SHIPPED = [
  'ph', 'tex', 'models/people',
  ...['fishing_supplies', 'fishing_lure_treble', 'coral_game_6k', 'snakehead', 'barramundi', 'sailfish', 'marlin', 'pike', 'mahi', 'reel', 'tacklebox', 'vietboat', 'oldboat', 'stilthouse', 'lotus'].map(n => `models/sketchfab/${n}.glb`)
];
