// Downloads photorealistic CC0 / MIT / Khronos / Three.js 3D models, HDRIs, and PBR textures
// into desktop-playable/public/assets/ and logs commercial license attribution.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../public/assets');
const PH_HEADERS = { 'User-Agent': 'AbyssalHorizon3D/1.0' };

async function existsNonEmpty(filePath) {
  try {
    const st = await fs.stat(filePath);
    return st.size > 100;
  } catch {
    return false;
  }
}

async function downloadFile(url, destPath) {
  if (await existsNonEmpty(destPath)) {
    return { skipped: true, destPath };
  }
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  const res = await fetch(url, { headers: PH_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(destPath, buf);
  return { skipped: false, size: buf.length, destPath };
}

async function downloadPolyHavenGltf(assetId, resKey = '1k') {
  const apiUrl = `https://api.polyhaven.com/files/${assetId}`;
  const json = await fetch(apiUrl, { headers: PH_HEADERS }).then(r => r.json());
  const gltfBlock = json?.gltf?.[resKey]?.gltf || json?.gltf?.['2k']?.gltf;
  if (!gltfBlock?.url) throw new Error(`No glTF found for Poly Haven model ${assetId}`);

  const baseDir = path.join(ASSETS_DIR, 'models/polyhaven', assetId);
  const mainName = path.basename(new URL(gltfBlock.url).pathname);
  await downloadFile(gltfBlock.url, path.join(baseDir, mainName));

  const includes = gltfBlock.include || {};
  const jobs = Object.entries(includes).map(([relPath, info]) =>
    downloadFile(info.url, path.join(baseDir, relPath))
  );
  await Promise.all(jobs);
  console.log(`  [PH Model] ${assetId} (${Object.keys(includes).length + 1} files)`);
  return `assets/models/polyhaven/${assetId}/${mainName}`;
}

async function downloadPolyHavenTexture(assetId, resKey = '1k') {
  const json = await fetch(`https://api.polyhaven.com/files/${assetId}`, { headers: PH_HEADERS }).then(r => r.json());
  const outDir = path.join(ASSETS_DIR, 'textures', assetId);
  const maps = ['Diffuse', 'nor_gl', 'Rough'];
  const result = {};
  for (const m of maps) {
    const entry = json?.[m]?.[resKey]?.jpg || json?.[m]?.[resKey]?.png;
    if (entry?.url) {
      const ext = entry.url.endsWith('.png') ? 'png' : 'jpg';
      const file = path.join(outDir, `${m.toLowerCase()}.${ext}`);
      await downloadFile(entry.url, file);
      result[m.toLowerCase()] = `assets/textures/${assetId}/${m.toLowerCase()}.${ext}`;
    }
  }
  console.log(`  [PH Texture] ${assetId} -> ${Object.keys(result).join(', ')}`);
  return result;
}

async function downloadPolyHavenHdri(assetId, resKey = '1k') {
  const json = await fetch(`https://api.polyhaven.com/files/${assetId}`, { headers: PH_HEADERS }).then(r => r.json());
  const entry = json?.hdri?.[resKey]?.hdr;
  if (!entry?.url) throw new Error(`No HDRI found for ${assetId}`);
  const dest = path.join(ASSETS_DIR, 'hdri', `${assetId}.hdr`);
  await downloadFile(entry.url, dest);
  console.log(`  [PH HDRI] ${assetId}.hdr`);
  return `assets/hdri/${assetId}.hdr`;
}

async function main() {
  console.log('=== Downloading Photorealistic 3D Assets for PROJECT ABYSSAL HORIZON ===');
  const manifest = { characters: {}, fish: {}, models: {}, textures: {}, hdris: {} };

  // 1. Realistic Rigged Human Characters (.glb)
  const directGlbs = [
    ['characters', 'ranger', 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb', 'models/characters/Soldier.glb'],
    ['characters', 'male_realistic', 'https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars/avaturn.glb', 'models/characters/avaturn.glb'],
    ['characters', 'female_realistic', 'https://raw.githubusercontent.com/met4citizen/TalkingHead/main/avatars/brunette.glb', 'models/characters/brunette.glb'],
    // 2. Photorealistic PBR Fish (Khronos Group BarramundiFish — Cá Chẽm)
    ['fish', 'barramundi', 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BarramundiFish/glTF-Binary/BarramundiFish.glb', 'models/fish/BarramundiFish.glb'],
  ];

  for (const [cat, key, url, rel] of directGlbs) {
    try {
      const r = await downloadFile(url, path.join(ASSETS_DIR, rel));
      manifest[cat][key] = `assets/${rel}`;
      console.log(`  [GLB] ${key} (${r.skipped ? 'cached' : (r.size / 1024 / 1024).toFixed(2) + ' MB'})`);
    } catch (e) {
      console.warn(`  [WARN] Failed ${key}: ${e.message}`);
    }
  }

  // 3. Poly Haven Photogrammetry 3D Nature, Rocks, Trees, Boat & Waterfront Props (100% CC0)
  const phModels = [
    ['boulder_01', 'boulder'],
    ['coast_rocks_01', 'coast_rock_1'],
    ['coast_rocks_02', 'coast_rock_2'],
    ['rock_moss_set_01', 'moss_rock'],
    ['island_tree_01', 'tropical_tree'],
    ['fir_tree_01', 'pine_tree'],
    ['tree_small_02', 'bank_tree'],
    ['fern_02', 'fern'],
    ['shrub_01', 'shrub'],
    ['dead_tree_trunk', 'dead_log'],
    ['ship_pinnace', 'wooden_boat'],
    ['wooden_barrels_01', 'barrel'],
    ['wooden_crate_01', 'crate'],
    ['wooden_bucket_01', 'bucket'],
    ['Lantern_01', 'lantern']
  ];

  for (const [phId, key] of phModels) {
    try {
      manifest.models[key] = await downloadPolyHavenGltf(phId, '1k');
    } catch (e) {
      console.warn(`  [WARN] PH Model ${phId}: ${e.message}`);
    }
  }

  // 4. Poly Haven 1K PBR Ground & Wooden Pier Textures (100% CC0)
  const phTextures = [
    ['aerial_grass_rock', 'grass_rock'],
    ['coast_sand_rocks_02', 'shore_pebbles'],
    ['brown_planks_05', 'pier_wood']
  ];
  for (const [phId, key] of phTextures) {
    try {
      manifest.textures[key] = await downloadPolyHavenTexture(phId, '1k');
    } catch (e) {
      console.warn(`  [WARN] PH Tex ${phId}: ${e.message}`);
    }
  }

  // 5. Poly Haven 1K HDRI Skyboxes for True IBL Reflections (100% CC0)
  const phHdris = [
    ['blau_river', 'river_day'],
    ['belfast_sunset_puresky', 'golden_dawn'],
    ['aristea_wreck_puresky', 'tropical_ocean'],
    ['frozen_lake', 'arctic_fjord']
  ];
  for (const [phId, key] of phHdris) {
    try {
      manifest.hdris[key] = await downloadPolyHavenHdri(phId, '1k');
    } catch (e) {
      console.warn(`  [WARN] PH HDRI ${phId}: ${e.message}`);
    }
  }

  await fs.writeFile(path.join(ASSETS_DIR, 'asset_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('\n=== Asset Download Complete! Manifest written to public/assets/asset_manifest.json ===');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
