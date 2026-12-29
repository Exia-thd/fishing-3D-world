import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ClipName = 'idle' | 'walk' | 'jog' | 'sprint' | 'crouch_idle' | 'crouch_walk' | 'jump_start' | 'jump_loop' | 'jump_land' | 'roll' | 'interact' | 'kneel';
type Side = 'L' | 'R';

interface Arm {
  upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone;
  index: THREE.Bone; middle: THREE.Bone; pinky: THREE.Bone;
  fingers: THREE.Bone[]; thumb: THREE.Bone[]; rest: Map<THREE.Bone, THREE.Quaternion>;
}

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();

/** Nâng cấp vật liệu nhân vật lên chuẩn PBR thực tế: tán xạ dưới da (SSS), bóng mắt/tóc, vân vải dệt, và viền ánh sáng môi trường. */
function enhanceCharacterMaterial(mat: THREE.MeshStandardMaterial) {
  if (mat.userData.pbrUpgraded) return;
  mat.userData.pbrUpgraded = true;
  const name = (mat.name || '').toLowerCase();
  const isHead = name.includes('head');
  const isHair = name.includes('opacity') || name.includes('hair');
  const isEquip = name.includes('equipment');

  if (mat.map) mat.map.anisotropy = 8;
  if (mat.normalMap) {
    mat.normalMap.anisotropy = 8;
    mat.normalScale.set(isHead ? 1.55 : 1.75, isHead ? 1.55 : 1.75);
  }
  mat.envMapIntensity = isHead ? 1.05 : isHair ? 0.95 : 0.95;
  if (isHead) { mat.roughness = 0.48; mat.metalness = 0.0; }
  else if (isHair) { mat.roughness = 0.52; mat.alphaTest = 0.35; mat.side = THREE.DoubleSide; }
  else if (isEquip) { mat.roughness = 0.42; mat.metalness = 0.28; }
  else { mat.roughness = 0.78; mat.metalness = 0.02; }

  const kind = isHead ? 1 : isHair ? 2 : isEquip ? 3 : 0;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCharUv;\nvarying float vCharH;\nvarying vec3 vCharN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_UV\nvCharUv = uv;\n#else\nvCharUv = vec2(0.0);\n#endif\nvCharH = (modelMatrix * vec4(transformed, 1.0)).y - modelMatrix[3].y;\nvCharN = normalize(objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vCharUv;
        varying float vCharH;
        varying vec3 vCharN;
        float charHash(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
        float charSkinMask(vec3 c) {
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / max(mx, 1e-3);
          float warm = smoothstep(0.015, 0.075, c.r - c.b) * smoothstep(0.0, 0.045, c.r - c.g);
          float lum = smoothstep(0.07, 0.16, mx) * smoothstep(0.88, 0.62, mx);
          return clamp(warm * lum * smoothstep(0.10, 0.24, sat) * smoothstep(0.75, 0.48, sat), 0.0, 1.0);
        }
      `)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float _cKind = ${kind.toFixed(1)};
        float _skin = _cKind < 1.5 ? charSkinMask(diffuseColor.rgb) : 0.0;
        float _lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        // Tạo độ tương phản vi mô & vân vải/lỗ chân lông
        if (_cKind < 0.5) {
          float weave = sin(vCharUv.x * 920.0) * sin(vCharUv.y * 920.0) * 0.5 + 0.5;
          float cloth = 1.0 - _skin;
          diffuseColor.rgb *= mix(1.0, 0.94 + weave * 0.11, cloth);
          // Bóng tiếp đất nhẹ ở ống quần / giày
          diffuseColor.rgb *= mix(0.84, 1.0, smoothstep(0.02, 0.42, vCharH));
        } else if (_cKind > 0.5 && _cKind < 1.5) {
          // Khuôn mặt: cân bằng màu da tự nhiên, tránh bệt xám
          float pore = charHash(floor(vCharUv * 512.0));
          diffuseColor.rgb *= mix(1.0, 0.96 + pore * 0.07, _skin);
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(max(diffuseColor.rgb, vec3(0.001)), vec3(0.95)) * vec3(1.03, 0.99, 0.97), _skin * 0.55);
        }
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (_cKind > 0.5 && _cKind < 1.5) {
          // Đầu: da mịn hơi bóng dầu nhẹ (0.44), mắt/môi bóng hơn (0.18), tóc nhám hơn (0.58)
          float eyeOrLip = smoothstep(0.55, 0.78, _lum) * (1.0 - _skin);
          float hairPart = (1.0 - _skin) * (1.0 - eyeOrLip);
          float poreR = (charHash(floor(vCharUv * 420.0)) - 0.5) * 0.08;
          roughnessFactor = clamp(_skin * (0.44 + poreR) + eyeOrLip * 0.18 + hairPart * 0.58, 0.14, 0.85);
        } else if (_cKind < 0.5) {
          // Thân: da tay (0.46), đồ da/giày tối màu (0.36), vải dệt (0.82)
          float darkLeather = smoothstep(0.11, 0.03, _lum) * (1.0 - _skin);
          float clothWeave = (sin(vCharUv.x * 920.0) * sin(vCharUv.y * 920.0)) * 0.05;
          roughnessFactor = clamp(mix(0.82 + clothWeave, 0.36, darkLeather), 0.28, 0.92);
          roughnessFactor = mix(roughnessFactor, 0.46, _skin);
        } else if (_cKind > 2.5) {
          // Trang bị bảo vệ: da bóng / kim loại khoá thắt lưng
          roughnessFactor = clamp(mix(0.32, 0.58, _lum), 0.22, 0.72);
        }
      `)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #ifdef USE_FOG
        {
          vec3 _sunV = normalize((viewMatrix * vec4(SUN_DIR, 0.0)).xyz);
          float _ndl = dot(geometryNormal, _sunV);
          float _ndv = max(dot(geometryNormal, geometryViewDir), 0.0);
          float _fres = pow(1.0 - _ndv, 3.2);
          // 1. Tán xạ dưới da (Pre-integrated SSS) cho mặt & tay
          if (_skin > 0.02) {
            float sssTerm = smoothstep(-0.38, 0.16, _ndl) * smoothstep(0.62, 0.02, _ndl);
            float sssBack = pow(clamp(dot(geometryViewDir, -_sunV + geometryNormal * 0.45), 0.0, 1.0), 3.0);
            vec3 sssCol = vec3(0.58, 0.18, 0.09) * SUN_COL * DAY;
            reflectedLight.directDiffuse += diffuseColor.rgb * sssCol * _skin * (sssTerm * 0.52 + sssBack * 0.28);
          }
          // 2. Ánh bóng tóc bất đẳng hướng (Anisotropic hair sheen)
          if ((_cKind > 0.5 && _cKind < 2.5) && _skin < 0.3) {
            vec3 _H = normalize(_sunV + geometryViewDir);
            vec3 _T = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            float _th = dot(_T, _H);
            float _aniso = pow(max(0.0, sqrt(max(0.0, 1.0 - _th * _th))), 20.0) * smoothstep(-0.2, 0.4, _ndl);
            reflectedLight.directSpecular += (SUN_COL * DAY + vec3(0.2, 0.24, 0.32) * NIGHT) * _aniso * 0.24 * (1.0 - _skin);
            if (_cKind > 1.5) {
              // Tóc ngược sáng ánh nắng ấm ở viền
              float _back = pow(clamp(dot(geometryViewDir, -_sunV), 0.0, 1.0), 4.0);
              reflectedLight.directDiffuse += diffuseColor.rgb * SUN_COL * DAY * _back * 0.45;
            }
          }
          // 3. Viền vải mềm (Cloth sheen) & rim light điện ảnh
          float _clothMask = _cKind < 0.5 ? (1.0 - _skin) : 0.0;
          vec3 _rimCol = mix(HORIZON, SUN_COL, 0.35 * DAY) * (0.28 + 0.72 * DAY) + vec3(0.18, 0.26, 0.4) * NIGHT;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * _rimCol * _fres * (0.14 + _clothMask * 0.18);
          // 4. Đổ bóng hốc sâu nhẹ từ pháp tuyến
          float _cavity = clamp(0.82 + 0.18 * dot(normalize(vCharN), vec3(0.0, 0.75, 0.66)), 0.72, 1.05);
          reflectedLight.indirectDiffuse *= _cavity;
        }
        #endif
      `);
  };
  mat.customProgramCacheKey = () => `char-pbr-${kind}`;
  mat.needsUpdate = true;
}

/** Xoay một xương thêm một góc cho trước, tính trong không gian thế giới. */
function rotateWorld(b: THREE.Object3D, dq: THREE.Quaternion) {
  b.parent!.getWorldQuaternion(q3);
  b.getWorldQuaternion(q2).premultiply(dq);
  b.quaternion.copy(q3.invert().multiply(q2));
  b.updateWorldMatrix(false, true);
}

/** Avatar Rocketbox + clip đã nướng sẵn; phủ IK hai tay lên trên hoạt ảnh toàn thân. */
export class Humanoid {
  public readonly root: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<ClipName, THREE.AnimationAction>();
  private current: ClipName | null = null;
  private arms: Record<Side, Arm>;
  private bones = new Map<string, THREE.Bone>();

  /** `cull`: bỏ qua khi ra ngoài khung hình (người gác). Nhân vật chính luôn ở trong khung nên khỏi. */
  constructor(gltf: GLTF, cull = false) {
    this.root = SkeletonUtils.clone(gltf.scene);
    this.shareSkeleton();
    this.root.traverse(o => {
      if ((o as THREE.Bone).isBone && !this.bones.has(o.name)) this.bones.set(o.name, o as THREE.Bone);
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        const m = (o as THREE.Mesh).material;
        for (const x of Array.isArray(m) ? m : [m]) {
          if ((x as THREE.MeshStandardMaterial)?.isMeshStandardMaterial) enhanceCharacterMaterial(x as THREE.MeshStandardMaterial);
        }
      }
    });
    if (cull) {
      this.root.updateMatrixWorld(true);
      this.root.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5).applyMatrix4(m.matrixWorld.clone().invert()); m.frustumCulled = true; } });
    }
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const c of gltf.animations) this.actions.set(c.name as ClipName, this.mixer.clipAction(c));
    this.arms = { L: this.findArm('L'), R: this.findArm('R') };
  }

  /** Bản sao của three cho mỗi mảnh lưới một khung xương riêng dù chung xương, nên mỗi khung hình tính và gửi trùng cả chục lần. */
  private shareSkeleton() {
    const got: THREE.Skeleton[] = [];
    this.root.traverse(o => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const k = m.skeleton, same = got.find(q => q.bones.length === k.bones.length && q.bones.every((b, i) => b === k.bones[i]) && q.boneInverses.every((v, i) => v.equals(k.boneInverses[i])));
      if (same) m.skeleton = same; else got.push(k);
    });
  }

  public bone(name: string) { return this.bones.get('Bip01_' + name)!; }

  private findArm(s: Side): Arm {
    const b = (n: string) => this.bone(`${s}_${n}`);
    const fingers: THREE.Bone[] = [], thumb: THREE.Bone[] = [], rest = new Map<THREE.Bone, THREE.Quaternion>();
    for (let f = 0; f < 5; f++) for (const j of ['', '1', '2']) {
      const x = this.bone(`${s}_Finger${f}${j}`);
      if (x) { (f === 0 ? thumb : fingers).push(x); rest.set(x, x.quaternion.clone()); }
    }
    return { upper: b('UpperArm'), fore: b('Forearm'), hand: b('Hand'), index: b('Finger1'), middle: b('Finger2'), pinky: b('Finger4'), fingers, thumb, rest };
  }

  public play(name: ClipName, timeScale = 1, fade = 0.2, once = false) {
    const next = this.actions.get(name);
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name) return;
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    next.fadeIn(fade).play();
    if (this.current) this.actions.get(this.current)!.fadeOut(fade);
    this.current = name;
  }
  public duration(name: ClipName) { return this.actions.get(name)?.getClip().duration ?? 1; }
  public get clip() { return this.current; }

  public update(dt: number) {
    this.mixer.update(dt);
    // Ngón tay không có trong clip nên phải trả về tư thế nghỉ trước khi nắm lại.
    for (const a of [this.arms.L, this.arms.R]) for (const [b, q] of a.rest) b.quaternion.copy(q);
    this.root.updateWorldMatrix(true, true);
  }

  /** Nghiêng thân trên quanh trục thế giới, chia đều cho hai đốt sống. */
  public bendTorso(axis: THREE.Vector3, angle: number) {
    if (Math.abs(angle) < 1e-3) return;
    q1.setFromAxisAngle(axis, angle / 2);
    const dq = q1.clone();
    rotateWorld(this.bone('Spine1'), dq);
    rotateWorld(this.bone('Spine2'), dq);
  }
  /** Tư thế ngồi vững trên sạp xuồng: đùi duỗi ra trước, cẳng chân gập xuống đặt gọn trên đáy xuồng. */
  public poseSeated(sideAxis: THREE.Vector3, upAxis: THREE.Vector3, weight = 1) {
    if (weight <= 0.01) return;
    const lt = this.bone('L_Thigh'), rt = this.bone('R_Thigh'), lc = this.bone('L_Calf'), rc = this.bone('R_Calf');
    const lf = this.bone('L_Foot'), rf = this.bone('R_Foot');
    if (!lt || !rt || !lc || !rc) return;
    // Xoay đùi lên phía trước (-1.36 rad quanh trục +X trái) và hơi mở hai đầu gối cho tự nhiên
    rotateWorld(lt, q1.setFromAxisAngle(sideAxis, -1.36 * weight).clone());
    rotateWorld(lt, q1.setFromAxisAngle(upAxis, 0.14 * weight).clone());
    rotateWorld(rt, q1.setFromAxisAngle(sideAxis, -1.36 * weight).clone());
    rotateWorld(rt, q1.setFromAxisAngle(upAxis, -0.14 * weight).clone());
    // Gập cẳng chân hướng xuống đáy xuồng (+1.46 rad)
    rotateWorld(lc, q1.setFromAxisAngle(sideAxis, 1.46 * weight).clone());
    rotateWorld(rc, q1.setFromAxisAngle(sideAxis, 1.46 * weight).clone());
    if (lf) rotateWorld(lf, q1.setFromAxisAngle(sideAxis, -0.12 * weight).clone());
    if (rf) rotateWorld(rf, q1.setFromAxisAngle(sideAxis, -0.12 * weight).clone());
  }
  public turnHead(axis: THREE.Vector3, angle: number) { rotateWorld(this.bone('Head'), new THREE.Quaternion().setFromAxisAngle(axis, angle)); }

  /**
   * Nắm một thanh tròn: `grip` là điểm trên trục thanh, `axis` là hướng ngón trỏ chỉ dọc thanh.
   * `pole` là hướng khuỷu tay chĩa ra.
   */
  public gripRod(side: Side, grip: THREE.Vector3, axis: THREE.Vector3, pole: THREE.Vector3, weight = 1, curl = 1) {
    if (weight <= 0.01) return;
    const a = this.arms[side];
    const before = [a.upper.quaternion.clone(), a.fore.quaternion.clone(), a.hand.quaternion.clone()];
    // Lặp 2 lần vì vị trí cổ tay phụ thuộc hướng cẳng tay.
    for (let k = 0; k < 2; k++) {
      const wrist = a.hand.getWorldPosition(v1), elbow = a.fore.getWorldPosition(v2);
      const finger = wrist.clone().sub(elbow);
      finger.addScaledVector(axis, -finger.dot(axis)).normalize();
      const palm = side === 'R' ? v3.copy(axis).cross(finger) : v3.copy(finger).cross(axis);
      const target = v4.copy(grip).addScaledVector(finger, -0.085).addScaledVector(palm, -0.022);
      this.solveArm(a, target, pole);
      this.orientHand(a, axis, finger);
    }
    if (weight < 1) {
      a.upper.quaternion.slerp(before[0], 1 - weight);
      a.fore.quaternion.slerp(before[1], 1 - weight);
      a.hand.quaternion.slerp(before[2], 1 - weight);
      a.upper.updateWorldMatrix(false, true);
    }
    this.curlFingers(side, curl * weight);
  }

  /** Đưa tay tới một điểm với lòng bàn tay hướng theo `palmDir` (đỡ cá, khoe cá). */
  public reach(side: Side, target: THREE.Vector3, axis: THREE.Vector3, finger: THREE.Vector3, pole: THREE.Vector3, curl = 0.35) {
    const a = this.arms[side];
    this.solveArm(a, v4.copy(target), pole);
    this.orientHand(a, axis, finger.clone().addScaledVector(axis, -finger.dot(axis)).normalize());
    this.curlFingers(side, curl);
  }

  private solveArm(a: Arm, target: THREE.Vector3, pole: THREE.Vector3) {
    const S = a.upper.getWorldPosition(new THREE.Vector3()), E = a.fore.getWorldPosition(new THREE.Vector3()), H = a.hand.getWorldPosition(new THREE.Vector3());
    const l1 = S.distanceTo(E), l2 = E.distanceTo(H);
    const dir = target.clone().sub(S);
    const d = Math.min(l1 + l2 - 0.004, Math.max(Math.abs(l1 - l2) + 0.02, dir.length()));
    dir.normalize();
    const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = S.clone().addScaledVector(dir, l1 * cosA).addScaledVector(bend, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    rotateWorld(a.upper, q1.setFromUnitVectors(v5.copy(E).sub(S).normalize(), elbow.clone().sub(S).normalize()).clone());
    const E2 = a.fore.getWorldPosition(new THREE.Vector3()), H2 = a.hand.getWorldPosition(new THREE.Vector3());
    const goal = S.clone().addScaledVector(dir, d);
    rotateWorld(a.fore, q1.setFromUnitVectors(H2.sub(E2).normalize(), goal.sub(E2).normalize()).clone());
  }

  private basis(out: THREE.Matrix4, axis: THREE.Vector3, finger: THREE.Vector3) {
    const x = axis.clone().normalize(), z = finger.clone().addScaledVector(x, -finger.dot(x)).normalize();
    return out.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
  }
  private orientHand(a: Arm, axis: THREE.Vector3, finger: THREE.Vector3) {
    const h = a.hand.getWorldPosition(new THREE.Vector3());
    const curAxis = a.index.getWorldPosition(new THREE.Vector3()).sub(a.pinky.getWorldPosition(new THREE.Vector3()));
    const curFinger = a.middle.getWorldPosition(new THREE.Vector3()).sub(h);
    this.basis(m1, curAxis, curFinger);
    this.basis(m2, axis, finger);
    rotateWorld(a.hand, q1.setFromRotationMatrix(m2.multiply(m1.transpose())).clone());
  }
  private curlFingers(side: Side, amount: number) {
    const a = this.arms[side];
    const h = a.hand.getWorldPosition(new THREE.Vector3());
    const across = a.index.getWorldPosition(new THREE.Vector3()).sub(a.pinky.getWorldPosition(new THREE.Vector3())).normalize();
    const finger = a.middle.getWorldPosition(new THREE.Vector3()).sub(h).normalize();
    const palm = side === 'R' ? across.clone().cross(finger) : finger.clone().cross(across);
    const ax = finger.cross(palm).normalize();
    a.fingers.forEach((b, i) => rotateWorld(b, q1.setFromAxisAngle(ax, [0.85, 1.15, 0.8][i % 3] * amount).clone()));
    a.thumb.forEach((b, i) => rotateWorld(b, q1.setFromAxisAngle(ax, [0.25, 0.4, 0.5][i] * amount).clone()));
  }

  public dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.root.removeFromParent(); this.root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose(); }); }
}
