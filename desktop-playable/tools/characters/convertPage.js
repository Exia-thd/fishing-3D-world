import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CLIPS = {
  Idle_Loop: 'idle', Walk_Loop: 'walk', Jog_Fwd_Loop: 'jog', Sprint_Loop: 'sprint', Crouch_Idle_Loop: 'crouch_idle', Crouch_Fwd_Loop: 'crouch_walk',
  Jump_Start: 'jump_start', Jump_Loop: 'jump_loop', Jump_Land: 'jump_land', Roll: 'roll', Interact: 'interact', Fixing_Kneeling: 'kneel'
};
// [xương Rocketbox, xương UAL, xương con dùng để đo hướng ở tư thế nghỉ (null = không chỉnh hướng)]
const side = (s) => [
  [`Bip01_${s}_Clavicle`, `DEF-shoulder${s}`, null],
  [`Bip01_${s}_UpperArm`, `DEF-upper_arm${s}`, [`Bip01_${s}_Forearm`, `DEF-forearm${s}`]],
  [`Bip01_${s}_Forearm`, `DEF-forearm${s}`, [`Bip01_${s}_Hand`, `DEF-hand${s}`]],
  [`Bip01_${s}_Hand`, `DEF-hand${s}`, 'parent'],
  [`Bip01_${s}_Thigh`, `DEF-thigh${s}`, [`Bip01_${s}_Calf`, `DEF-shin${s}`]],
  [`Bip01_${s}_Calf`, `DEF-shin${s}`, [`Bip01_${s}_Foot`, `DEF-foot${s}`]],
  [`Bip01_${s}_Foot`, `DEF-foot${s}`, null],
  [`Bip01_${s}_Toe0`, `DEF-toe${s}`, null]
];
const MAP = [
  ['Bip01_Pelvis', 'DEF-hips', null], ['Bip01_Spine', 'DEF-spine001', null], ['Bip01_Spine1', 'DEF-spine002', null], ['Bip01_Spine2', 'DEF-spine003', null],
  ['Bip01_Neck', 'DEF-neck', null], ['Bip01_Head', 'DEF-head', null], ...side('L'), ...side('R')
];

async function tex(url, size, mime, srgb) {
  const t = await new TGALoader().loadAsync(url);
  const { data, width, height } = t.image;
  const a = new OffscreenCanvas(width, height);
  a.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer ?? data), width, height), 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  // TGALoader trả ảnh theo chiều gốc trên-xuống; glTF cũng dùng gốc trên.
  g.drawImage(a, 0, 0, size, size);
  const out = new THREE.CanvasTexture(c);
  out.flipY = true;
  if (srgb) out.colorSpace = THREE.SRGBColorSpace;
  out.userData.mimeType = mime;
  return out;
}

/** Lấy clip từ một nhân vật đã chuyển: góc xoay từng khớp giữ nguyên, độ nhún của hông co theo chiều cao hông người mới. */
async function borrow(donor, fbx) {
  const d = await new GLTFLoader().loadAsync('/__people/' + donor + '.glb'), a = d.scene.getObjectByName('Bip01_Pelvis'), b = fbx.getObjectByName('Bip01_Pelvis');
  d.scene.updateMatrixWorld(true);
  const y = o => o.getWorldPosition(new THREE.Vector3()).y, k = (y(b) * 0.01) / y(a);
  for (const c of d.animations) for (const t of c.tracks) if (t.name === 'Bip01_Pelvis.position') for (let i = 0; i < t.values.length; i += 3) ['x', 'y', 'z'].forEach((e, n) => { t.values[i + n] = b.position[e] + (t.values[i + n] - a.position[e]) * k; });
  return d.animations;
}

window.convert = async (src, files, donor) => {
  const mgr = new THREE.LoadingManager();
  mgr.addHandler(/\.tga$/i, { load: () => new THREE.Texture(), setPath() { return this; } });
  const fbx = await new FBXLoader(mgr).loadAsync(`/__rb/${src}__${src}.fbx`);
  fbx.updateMatrixWorld(true);

  // 1. Vật liệu
  const mats = new Map();
  let skin = null;
  fbx.traverse(o => { if (o.isSkinnedMesh) skin = o; });
  for (const m of [].concat(skin.material)) {
    const pick = k => files.find(f => f.toLowerCase().endsWith(`__${m.name.toLowerCase()}_${k}.tga`));
    const color = pick('color'), normal = pick('normal');
    if (!color) { console.log('thiếu ảnh cho', m.name); continue; }
    const alpha = /opacity/i.test(m.name);
    mats.set(m.name, new THREE.MeshStandardMaterial({
      name: m.name, roughness: /head/i.test(m.name) ? 0.62 : 0.82, metalness: 0,
      map: await tex('/__rb/' + color, alpha ? 512 : 1024, alpha ? 'image/png' : 'image/jpeg', true),
      normalMap: normal ? await tex('/__rb/' + normal, 1024, 'image/jpeg', false) : null,
      alphaTest: alpha ? 0.45 : 0, side: alpha ? THREE.DoubleSide : THREE.FrontSide
    }));
  }
  skin.material = [].concat(skin.material).map(m => mats.get(m.name) ?? new THREE.MeshStandardMaterial({ name: m.name, color: 0x333333 }));
  if (skin.material.length === 1) skin.material = skin.material[0];
  const g0 = skin.geometry;
  for (const k of Object.keys(g0.attributes)) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g0.deleteAttribute(k);
  g0.morphAttributes = {};
  const groups = g0.groups.slice();
  skin.geometry = mergeVertices(g0, 1e-4);
  skin.geometry.groups = groups;
  skin.name = 'body';

  return pack(fbx, donor ? await borrow(donor, fbx) : await retarget(fbx));
};

async function retarget(fbx) {
  const ual = await new GLTFLoader().loadAsync('/__ual.glb'); ual.scene.updateMatrixWorld(true);
  // 2. Chuyển hoạt ảnh theo chênh lệch xoay so với tư thế nghỉ, tính trong không gian thế giới
  const T = new Map(), Sx = new Map();
  fbx.traverse(o => { if (o.isBone && !T.has(o.name)) T.set(o.name, o); });
  ual.scene.traverse(o => { if (o.isBone) Sx.set(o.name, o); });
  const wq = o => o.getWorldQuaternion(new THREE.Quaternion()), wp = o => o.getWorldPosition(new THREE.Vector3());
  const maps = [];
  const align = new Map();
  for (const [t, s, dir] of MAP) {
    const tb = T.get(t), sb = Sx.get(s);
    if (!tb || !sb) { console.log('THIẾU XƯƠNG', t, s, !!tb, !!sb); continue; }
    let a = new THREE.Quaternion();
    if (dir === 'parent') a = align.get(tb.parent.name).clone();
    else if (dir) {
      const td = wp(T.get(dir[0])).sub(wp(tb)).normalize(), sd = wp(Sx.get(dir[1])).sub(wp(sb)).normalize();
      a.setFromUnitVectors(td, sd);
    }
    align.set(t, a);
    maps.push({ tb, sb, pre: wq(sb).invert().multiply(a).multiply(wq(tb)) });
  }
  const order = [];
  fbx.traverse(o => { const m = maps.find(x => x.tb === o); if (m) order.push(m); });
  const hipT = T.get('Bip01_Pelvis'), hipS = Sx.get('DEF-hips');
  const hipRestS = wp(hipS), hipRestT = wp(hipT), ratio = hipRestT.y / hipRestS.y;
  const restLocal = new Map(order.map(m => [m.tb, m.tb.quaternion.clone()]));
  const hipLocal = hipT.position.clone();

  const mixer = new THREE.AnimationMixer(ual.scene);
  const clips = [];
  for (const [from, to] of Object.entries(CLIPS)) {
    const clip = ual.animations.find(c => c.name === from);
    if (!clip) { console.log('thiếu clip', from); continue; }
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    const n = Math.max(2, Math.round(clip.duration * 24) + 1);
    const times = [], q = new Map(order.map(m => [m, []])), p = [];
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * clip.duration;
      times.push(t);
      mixer.setTime(Math.min(t, clip.duration - 1e-4));
      ual.scene.updateMatrixWorld(true);
      for (const m of order) {
        const w = wq(m.sb).multiply(m.pre);
        const pw = wq(m.tb.parent);
        m.tb.quaternion.copy(pw.invert().multiply(w));
        if (m.tb === hipT) {
          const w2 = wp(hipS).sub(hipRestS).multiplyScalar(ratio).add(hipRestT);
          m.tb.position.copy(m.tb.parent.worldToLocal(w2));
          p.push(...m.tb.position.toArray());
        }
        m.tb.updateMatrixWorld(true);
        const arr = q.get(m), k = arr.length, c = m.tb.quaternion;
        const flip = k >= 4 && arr[k - 4] * c.x + arr[k - 3] * c.y + arr[k - 2] * c.z + arr[k - 1] * c.w < 0 ? -1 : 1;
        arr.push(c.x * flip, c.y * flip, c.z * flip, c.w * flip);
      }
    }
    const tracks = order.map(m => new THREE.QuaternionKeyframeTrack(`${m.tb.name}.quaternion`, times, q.get(m)));
    tracks.push(new THREE.VectorKeyframeTrack('Bip01_Pelvis.position', times, p));
    clips.push(new THREE.AnimationClip(to, clip.duration, tracks));
  }
  for (const m of order) m.tb.quaternion.copy(restLocal.get(m.tb));
  hipT.position.copy(hipLocal);
  return clips;
}

async function pack(fbx, clips) {
  const root = new THREE.Group();
  root.name = 'character';
  fbx.scale.multiplyScalar(0.01);
  root.add(fbx);
  root.updateMatrixWorld(true);
  const buf = await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, onlyVisible: false });
  let s = ''; const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
  return btoa(s);
}
