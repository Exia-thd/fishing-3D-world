// Downloads curated photorealistic 3D GLB models from Sketchfab v3 API using SKETCHFAB_TOKEN env var.
// Updates public/assets/asset_manifest.json and logs attribution safely (never stores API token).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../public/assets');
const MANIFEST_PATH = path.join(ASSETS_DIR, 'asset_manifest.json');

const TOKEN = process.env.SKETCHFAB_TOKEN;
if (!TOKEN) {
  console.error('ERROR: Set SKETCHFAB_TOKEN environment variable before running this script.');
  process.exit(1);
}

const SKETCHFAB_TARGETS = [
  // Realistic Human Character
  { category: 'characters', key: 'sketchfab_man', uid: 'b730b58e1ffa418daf84e10a822ec08b', rel: 'models/sketchfab/realistic_man.glb', label: 'High Quality Realistic Man (hammer.gamedev)' },

  // Multi-Species Real Photogrammetry & PBR Fish (including ffish.asia CC0!)
  { category: 'fish', key: 'catfish', uid: '51e0cc7840c54790bfd674d70dfb6bab', rel: 'models/sketchfab/fish_catfish_ffish.glb', label: 'CC0 Ariake Stream Catfish (ffish.asia)' },
  { category: 'fish', key: 'bass', uid: '87a588ddfe904fc8a578082fcc5ebb66', rel: 'models/sketchfab/fish_largemouth_bass.glb', label: 'Largemouth Bass (faerbogdan99)' },
  { category: 'fish', key: 'trout', uid: 'c34b0bdf58be422ca42af1f5a6106a00', rel: 'models/sketchfab/fish_trout.glb', label: 'Bull/Stream Trout (E.A.Cornell)' },
  { category: 'fish', key: 'carp', uid: '3e1b80c3653f43349252aab3b4fb1d86', rel: 'models/sketchfab/fish_carp_koi.glb', label: 'Carp / Koi Fish (sdpm)' },
  { category: 'fish', key: 'tuna', uid: 'c5fad940863f47f784d792ca95e16b42', rel: 'models/sketchfab/fish_tuna.glb', label: 'Tuna Fish (dhjwdwd)' },

  // Fishing Boat, Pier Supplies, Real Lure & Smithsonian CC0 Coral Reefs
  { category: 'models', key: 'fishing_boat_modern', uid: 'df26b8cdb8a44f40b77454ecffd6bab2', rel: 'models/sketchfab/fishing_boat.glb', label: 'Fishing Boat (stokhuis)' },
  { category: 'models', key: 'motorboat', uid: 'f077cd59f3884336806e7361cde454a3', rel: 'models/sketchfab/motorboat.glb', label: 'Motorboat (ITZCLIX2)' },
  { category: 'models', key: 'fishing_supplies', uid: '8742c7af23584443a42c24e52d25b60c', rel: 'models/sketchfab/fishing_supplies.glb', label: 'Fishing Supplies Set (FrodoUndead)' },
  { category: 'models', key: 'fishing_lure', uid: '1803688419f14b3eb961326006ea038b', rel: 'models/sketchfab/fishing_lure_treble.glb', label: 'Blue Fishing Lure with Treble Hooks (davidg.dev)' },
  { category: 'models', key: 'coral_pocillopora', uid: '925b1db06f1d407f8bbca23d91031049', rel: 'models/sketchfab/coral_pocillopora.glb', label: 'Pocillopora Damicornis Coral (Smithsonian CC0)' },
  { category: 'models', key: 'coral_stylaster', uid: '4f1ddd8352944d16bf3b821b3e71b473', rel: 'models/sketchfab/coral_stylaster.glb', label: 'Stylaster Sanguineus Coral (Smithsonian CC0)' }
];

async function existsNonEmpty(p) {
  try { return (await fs.stat(p)).size > 1024; } catch { return false; }
}

async function downloadSketchfabGlb(item) {
  const dest = path.join(ASSETS_DIR, item.rel);
  if (await existsNonEmpty(dest)) {
    console.log(`  [CACHED] ${item.key} -> ${item.rel}`);
    return true;
  }

  const dlRes = await fetch(`https://api.sketchfab.com/v3/models/${item.uid}/download`, {
    headers: { Authorization: `Token ${TOKEN}` }
  });
  if (!dlRes.ok) {
    console.warn(`  [SKIP] ${item.key} (${item.uid}): HTTP ${dlRes.status}`);
    return false;
  }
  const dlJson = await dlRes.json();
  const glbUrl = dlJson?.glb?.url;
  if (!glbUrl) {
    console.warn(`  [SKIP] ${item.key}: No GLB archive available`);
    return false;
  }

  const fileRes = await fetch(glbUrl);
  if (!fileRes.ok) {
    console.warn(`  [SKIP] ${item.key}: Download failed HTTP ${fileRes.status}`);
    return false;
  }
  const buf = Buffer.from(await fileRes.arrayBuffer());
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, buf);
  console.log(`  [SKETCHFAB OK] ${item.key} (${(buf.length / 1024 / 1024).toFixed(2)} MB) — ${item.label}`);
  return true;
}

async function main() {
  console.log('=== Downloading Curated Sketchfab Realistic 3D Models ===');
  const manifest = JSON.parse(await fs.readFile(MANIFEST_PATH, 'utf8'));

  for (const item of SKETCHFAB_TARGETS) {
    try {
      const ok = await downloadSketchfabGlb(item);
      if (ok) {
        manifest[item.category][item.key] = `assets/${item.rel}`;
      }
    } catch (e) {
      console.warn(`  [WARN] ${item.key}:`, e.message);
    }
  }

  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n=== Updated public/assets/asset_manifest.json with Sketchfab models! ===');
}

main().catch(err => { console.error(err); process.exit(1); });
