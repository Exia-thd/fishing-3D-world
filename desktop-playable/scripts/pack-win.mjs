import { packager } from '@electron/packager';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
// Mỗi phiên bản một thư mục riêng, không đè lên bản cũ.
const { version } = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
const outDir = path.resolve(appDir, `../release-win-x64/v${version}`);

console.log('[PackWin] Packaging AbyssalHorizon3D.exe for win32 x64...');
const appPaths = await packager({
  dir: appDir,
  name: 'AbyssalHorizon3D',
  icon: path.join(appDir, 'electron', 'icon.ico'),
  platform: 'win32',
  arch: 'x64',
  out: outDir,
  overwrite: process.argv.includes('--force'),
  asar: true,
  ignore: [
    /^\/src($|\/)/,
    /^\/public($|\/)/,
    /^\/scripts($|\/)/,
    /^\/tools($|\/)/,
    /^\/tests($|\/)/,
    /^\/node_modules($|\/)/,
    /^\/tsconfig\.json$/,
    /^\/vite\.config\.ts$/,
    /^\/package-lock\.json$/,
    /^\/index\.html$/
  ]
});

console.log('[PackWin] SUCCESS! Built at:', appPaths.join(', '));
