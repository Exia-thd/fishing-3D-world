import * as THREE from 'three';
import { NO_REFLECT_LAYER } from '../world/water';

/** Một nguồn sáng của bên truy đuổi: đèn pin, đèn ca nô, đèn drone. */
export interface Emitter { x: number; y: number; z: number; tx: number; ty: number; tz: number; angle: number; range: number; power: number }

/** Số đèn thật trong cảnh phải giữ nguyên, đổi là mọi shader biên dịch lại. Nên chỉ có đúng 2 đèn, luôn soi cho hai nguồn gần người chơi nhất. */
export class LightPool {
  public group = new THREE.Group();
  private lamps = [0, 1].map(() => new THREE.SpotLight(0xffe6b8, 0, 26, 0.5, 0.55, 1.4));
  private owner: (Emitter | null)[] = [null, null];
  constructor() { for (const l of this.lamps) this.group.add(l, l.target); }
  private cone: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> | null = null;
  /** Đèn sân khấu lúc chọn nhân vật: một đèn rọi từ trên xuống, một đèn dịu trước mặt cho khỏi tối mắt. Mượn hai đèn pin đang rảnh nên không phải biên dịch lại shader. `null` là tắt. */
  public stage(p: THREE.Vector3 | null, yaw = 0, night01 = 0) {
    if (!p) { for (const l of this.lamps) l.intensity = 0; if (this.cone) { this.group.remove(this.cone); this.cone.geometry.dispose(); this.cone.material.dispose(); this.cone = null; } return; }
    if (!this.cone) this.group.add((this.cone = beamMesh(0xffe9c4)));
    const s = Math.sin(yaw), c = Math.cos(yaw), [top, face] = this.lamps, set = (l: THREE.SpotLight, d: number, y: number, ty: number, angle: number, power: number) => { l.position.set(p.x + s * d, p.y + y, p.z + c * d); l.target.position.set(p.x, p.y + ty, p.z); l.target.updateMatrixWorld(); l.angle = angle; l.distance = 14; l.intensity = power; };
    set(top, 0.75, 5.4, 0, 0.3, 90 + 60 * (1 - night01)); set(face, 3, 2.6, 1.35, 0.32, 5);
    aimBeam(this.cone, { x: p.x + s * 0.75, y: p.y + 5.4, z: p.z + c * 0.75, tx: p.x, ty: p.y, tz: p.z, angle: 0, range: 0, power: 0 }, 1.5); this.cone.material.uniforms.uK.value = 0.08 + 0.2 * night01;
  }
  public update(list: Emitter[], near: THREE.Vector3, night01: number, dt: number) {
    const d = (e: Emitter) => Math.hypot(e.x - near.x, e.z - near.z), best = list.filter(e => e.power > 0).sort((a, b) => d(a) - d(b)).slice(0, 2);
    for (let i = 0; i < 2; i++) if (this.owner[i] && !best.includes(this.owner[i]!)) this.owner[i] = null;
    for (const e of best) if (!this.owner.includes(e)) { const k = this.owner.indexOf(null); if (k >= 0) { this.owner[k] = e; this.lamps[k].intensity = 0; } }
    this.lamps.forEach((l, i) => {
      const e = this.owner[i];
      if (!e) { l.intensity = 0; return; }
      l.position.set(e.x, e.y, e.z); l.target.position.set(e.tx, e.ty, e.tz); l.target.updateMatrixWorld();
      l.angle = e.angle; l.distance = e.range;
      l.intensity += (e.power * night01 - l.intensity) * Math.min(1, 6 * dt);
    });
  }
}

/** Luồng sáng giả nhìn thấy được trong sương, rẻ hơn đèn thật rất nhiều. */
export function beamMesh(color: number): THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial> {
  const g = new THREE.CylinderGeometry(0.02, 1, 1, 64, 1, true).translate(0, -0.5, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = -position.y; vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(normalize(vN), vV)), 1.6); gl_FragColor = vec4(uC * uK * e * pow(1.0 - vY, 1.2) * 0.6, 1.0); }'
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 13; o.layers.set(NO_REFLECT_LAYER);
  return o;
}
const D = new THREE.Vector3(0, -1, 0), T = new THREE.Vector3();
export function aimBeam(o: THREE.Mesh, e: Emitter, radius: number) {
  T.set(e.tx - e.x, e.ty - e.y, e.tz - e.z); const L = Math.max(0.1, T.length());
  o.position.set(e.x, e.y, e.z); o.quaternion.setFromUnitVectors(D, T.divideScalar(L)); o.scale.set(radius, L, radius);
}
