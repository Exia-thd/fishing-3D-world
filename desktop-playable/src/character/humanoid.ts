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
      if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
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
