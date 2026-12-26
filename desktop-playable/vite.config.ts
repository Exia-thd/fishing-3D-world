import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

// Automatically syncs Unity's canonical 262-species JSON & 100-maps CSV into public/data/
function syncCanonicalDataPlugin() {
  return {
    name: 'sync-canonical-data',
    buildStart() {
      const srcDir = path.resolve(__dirname, '../Assets/Resources/Data');
      const dstDir = path.resolve(__dirname, 'public/data');
      fs.mkdirSync(dstDir, { recursive: true });
      for (const f of ['fish_species_250.json', '100_maps_manifest.csv']) {
        const src = path.join(srcDir, f);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(dstDir, f));
        }
      }
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [syncCanonicalDataPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022'
  }
});
