import { packager } from '@electron/packager';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const outDir = path.resolve(appDir, '../release-win-x64/v5-fish-visible-fixed');

console.log('[PackWin] Packaging AbyssalHorizon3D.exe for win32 x64...');
const appPaths = await packager({
  dir: appDir,
  name: 'AbyssalHorizon3D',
  platform: 'win32',
  arch: 'x64',
  out: outDir,
  overwrite: true,
  asar: true,
  ignore: [
    /^\/src($|\/)/,
    /^\/public($|\/)/,
    /^\/scripts($|\/)/,
    /^\/node_modules($|\/)/,
    /^\/tsconfig\.json$/,
    /^\/vite\.config\.ts$/,
    /^\/package-lock\.json$/,
    /^\/index\.html$/
  ]
});

console.log('[PackWin] SUCCESS! Built at:', appPaths.join(', '));
