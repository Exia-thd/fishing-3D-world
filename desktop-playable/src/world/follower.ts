import * as THREE from 'three';
import { NO_REFLECT_LAYER } from './water';

/**
 * Bóng cá dưới mặt nước và vệt rẽ nước phía sau nó. Nước đục, nhìn xiên thì mặt hồ toàn bóng trời,
 * nên con cá đang theo mồi hoặc đang dính câu cần một dấu đọc được từ xa.
 */
export class FollowerMark {
  readonly mesh: THREE.Mesh;
  private u = { uA: { value: 0 }, uWake: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(0x0a1512) }, uFoam: { value: new THREE.Color(0xdfeeee) } };

  constructor(scene: THREE.Scene) {
    const g = new THREE.PlaneGeometry(4, 7).rotateX(-Math.PI / 2).translate(0, 0, -2);
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uA, uWake, uTime; uniform vec3 uTint, uFoam; varying vec2 vP;
        void main(){
          // thân: bầu dục dài 1 đơn vị, đuôi vẫy
          vec2 p = vP; p.x += sin(p.y * 5.0 + uTime * 9.0) * 0.05 * smoothstep(0.2, -0.6, p.y);
          float w = mix(0.05, 0.17, smoothstep(-0.55, 0.1, p.y)) * smoothstep(0.62, 0.2, p.y);
          float body = smoothstep(w + 0.09, w * 0.4, abs(p.x)) * smoothstep(-0.68, -0.4, p.y) * smoothstep(0.62, 0.42, p.y) * uA;
          // vệt chữ V toả dần về sau
          float back = max(0.45 - vP.y, 0.0), arm = abs(abs(vP.x) - back * 0.33);
          float wake = smoothstep(0.11 + back * 0.03, 0.0, arm) * smoothstep(0.0, 0.5, back) * smoothstep(5.4, 1.0, back) * (0.65 + 0.35 * sin(back * 9.0 - uTime * 7.0)) * uWake;
          float a = max(body * 0.62, wake * 0.55);
          gl_FragColor = vec4(mix(uTint, uFoam, wake * 0.55 / max(a, 1e-3)), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.layers.set(NO_REFLECT_LAYER);
    scene.add(this.mesh);
  }

  /** `pos` null = không có con nào cần theo dõi, bóng mờ dần. */
  update(dt: number, time: number, pos: THREE.Vector3 | null, heading: number, lengthM: number, speed: number, day01: number) {
    const depth = pos ? Math.max(0, -pos.y) : 9, k = Math.min(1, 5 * dt);
    const shown = pos ? THREE.MathUtils.smoothstep(2.4 - depth, 0, 1.6) : 0;
    this.u.uA.value += (shown - this.u.uA.value) * k;
    this.u.uWake.value += (shown * THREE.MathUtils.smoothstep(speed, 0.25, 1.6) * (0.35 + 0.65 * day01) - this.u.uWake.value) * k;
    this.u.uTime.value = time;
    this.mesh.visible = this.u.uA.value > 0.01;
    if (!pos) return;
    this.mesh.position.set(pos.x, 0.05, pos.z);
    this.mesh.rotation.y = heading;
    this.mesh.scale.setScalar(Math.max(0.55, lengthM * 1.15));
  }
}
