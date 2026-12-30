import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { SHIPPED } from './tools/assets/shipped.mjs';

/** public/assets còn chứa mô hình cũ không được dùng thương mại, nên không chép nguyên thư mục public. */
function shipAssets(): Plugin {
  let out = 'dist';
  return {
    name: 'ship-assets',
    apply: 'build',
    configResolved(c) { out = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      for (const rel of SHIPPED) {
        const src = path.resolve(__dirname, 'public/assets/gpu', rel);
        if (!fs.existsSync(src)) this.error(`Thiếu tài nguyên ${rel}. Chạy "npm run assets" trước khi build.`);
        fs.cpSync(src, path.resolve(out, 'assets/gpu', rel), { recursive: true });
      }
      fs.cpSync(path.resolve(__dirname, 'public/assets/audio'), path.resolve(out, 'assets/audio'), { recursive: true });
      fs.cpSync(path.resolve(__dirname, 'node_modules/three/examples/jsm/libs/basis'), path.resolve(out, 'basis'), { recursive: true, filter: f => !f.endsWith('.md') });
      fs.copyFileSync(path.resolve(__dirname, '../ASSET_LICENSES.csv'), path.resolve(out, 'ASSET_LICENSES.csv'));
      fs.copyFileSync(path.resolve(__dirname, 'public/favicon.png'), path.resolve(out, 'favicon.png'));
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [shipAssets()],
  server: { watch: { ignored: ['**/tests/**', '**/tools/**'] } },
  build: { outDir: 'dist', emptyOutDir: true, copyPublicDir: false, target: 'es2022', chunkSizeWarningLimit: 1500 }
});
