import * as THREE from 'three';
import { NO_REFLECT_LAYER } from './water';

export interface Print { x: number; z: number; t: number }
const MAX = 90, LIFE = 60, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** Dấu chân in trên đất ướt hoặc tuyết. Người gác mất dấu thì lần theo; xuống nước, đi trên sàn cứng hoặc đi khom thì đứt dấu. */
export class Footprints {
  /** Dấu chưa nhạt, cũ trước mới sau. */
  public trail: Print[] = [];
  private mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private n = 0; private left = false; private lx = 0; private lz = 0; private clock = 0;

  constructor(scene: THREE.Scene) {
    const g = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2).scale(0.055, 1, 0.14);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x120e0a, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), MAX);
    this.mesh.frustumCulled = false; this.mesh.layers.set(NO_REFLECT_LAYER); this.mesh.renderOrder = 4; scene.add(this.mesh); this.clear();
  }
  public clear() { this.trail = []; this.n = 0; _m.makeScale(0, 0, 0); for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, _m); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; }
  public now() { return this.clock; }

  /** `soft`: mặt đất đang in được dấu; `broken`: đang ở dưới nước nên dấu đứt hẳn. */
  public tick(dt: number, p: THREE.Vector3, yaw: number, soft: boolean, broken: boolean, white: boolean) {
    this.clock += dt;
    while (this.trail.length && this.clock - this.trail[0].t > LIFE) this.trail.shift();
    if (broken) { this.trail.length = 0; this.lx = p.x; this.lz = p.z; return; }
    if (Math.hypot(p.x - this.lx, p.z - this.lz) < 0.78) return;
    this.lx = p.x; this.lz = p.z; if (!soft) return;
    this.left = !this.left; const s = this.left ? 0.1 : -0.1;
    _p.set(p.x + Math.cos(yaw) * s, p.y + 0.02, p.z - Math.sin(yaw) * s); _q.setFromAxisAngle(_up, yaw); _s.set(1, 1, 1);
    this.mesh.setMatrixAt(this.n++ % MAX, _m.compose(_p, _q, _s)); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = true;
    this.mesh.material.color.setHex(white ? 0x7f97ad : 0x120e0a);
    this.trail.push({ x: p.x, z: p.z, t: this.clock });
  }
}
