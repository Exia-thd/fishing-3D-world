import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/** Chỉ những thứ này được đi kèm bản phát hành; mỗi mục có dòng giấy phép tương ứng trong ASSET_LICENSES.csv. */
const SHIPPED = [
  'ph', 'tex', 'models/people',
  'models/sketchfab/fishing_supplies.glb', 'models/sketchfab/fishing_lure_treble.glb', 'models/sketchfab/coral_game_6k.glb'
];
/** public/assets còn chứa mô hình cũ không được dùng thương mại, nên không chép nguyên thư mục public. */
function shipAssets(): Plugin {
  return {
    name: 'ship-assets',
    apply: 'build',
    closeBundle() {
      for (const rel of SHIPPED) {
        const src = path.resolve(__dirname, 'public/assets', rel);
        if (!fs.existsSync(src)) this.error(`Thiếu tài nguyên ${rel}. Chạy "npm run assets" trước khi build.`);
        fs.cpSync(src, path.resolve(__dirname, 'dist/assets', rel), { recursive: true });
      }
      fs.copyFileSync(path.resolve(__dirname, '../ASSET_LICENSES.csv'), path.resolve(__dirname, 'dist/ASSET_LICENSES.csv'));
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [shipAssets()],
  server: { watch: { ignored: ['**/tests/**', '**/tools/**'] } },
  build: { outDir: 'dist', emptyOutDir: true, copyPublicDir: false, target: 'es2022', chunkSizeWarningLimit: 1500 }
});
