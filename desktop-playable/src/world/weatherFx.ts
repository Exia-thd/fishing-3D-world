import * as THREE from 'three';
import { AIR, AIR_GLSL } from './atmosphere';
import { NO_REFLECT_LAYER } from './water';

const BOX = new THREE.Vector3(26, 15, 26), DROPS = 3400, SPLASH = 200;
const wrap = (v: number, m: number) => ((v % m) + m) % m;

/** Mưa và tuyết là mấy nghìn vệt mỏng chỉ nằm quanh máy quay; hạt nào ra khỏi hộp thì vòng lại phía bên kia, nên không tốn gì theo cỡ bản đồ. */
export class WeatherFx {
  private group = new THREE.Group();
  private fall: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private splash: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private off = new THREE.Vector3(); private born: THREE.InstancedBufferAttribute; private next = 0; private acc = 0; private t = 0;
  /** Bao nhiêu phần hạt được vẽ, theo mức đồ hoạ. */
  public density = 1;

  constructor(scene: THREE.Scene, private groundAt: (x: number, z: number) => number) {
    const quad = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
    const g = quad(DROPS), a = new Float32Array(DROPS * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4));
    this.fall = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uAir: { value: AIR }, uOff: { value: this.off }, uWind: { value: new THREE.Vector2() }, uSnow: { value: 0 }, uAmt: { value: 0 }, uBox: { value: BOX } },
      vertexShader: /* glsl */`
        attribute vec4 aR; uniform vec3 uOff, uBox; uniform vec2 uWind; uniform float uSnow, uAmt; varying float vA; varying vec2 vU; uniform vec4 uAir[9];
        void main(){
          vec3 p = aR.xyz * uBox + uOff * vec3(1.0, 0.8 + 0.4 * aR.w, 1.0);
          if (uSnow > 0.5) p.xz += vec2(sin(uAir[1].w * 1.3 + aR.w * 40.0), cos(uAir[1].w * 1.1 + aR.x * 40.0)) * 0.35;
          p = mod(p - cameraPosition + uBox * 0.5, uBox) - uBox * 0.5 + cameraPosition;
          vec3 v = p - cameraPosition; float d = length(v);
          vec3 dir = normalize(vec3(uWind.x, -9.0, uWind.y)), side = normalize(cross(dir, v));
          if (uSnow > 0.5) { dir = normalize(cross(side, v)); }
          float w = uSnow > 0.5 ? 0.012 + 0.012 * aR.w : 0.0035 + 0.0009 * d, l = uSnow > 0.5 ? w * 2.0 : 0.34 + 0.4 * aR.w;
          vU = vec2(position.x, position.y * 2.0 - 1.0);
          vA = smoothstep(0.5, 1.8, d) * smoothstep(13.0, 7.0, d) * step(aR.w, uAmt * 1.02) * step(0.0, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * w - dir * (position.y - 0.5) * l, 1.0);
        }`,
      fragmentShader: /* glsl */`${AIR_GLSL} varying float vA; varying vec2 vU; uniform float uSnow;
        void main(){ float a = uSnow > 0.5 ? smoothstep(1.0, 0.3, length(vU)) * 0.85 : (1.0 - vU.x * vU.x) * (1.0 - abs(vU.y)) * 0.42;
          vec3 c = (HORIZON * 0.9 + ZENITH * 0.35) * (uSnow > 0.5 ? 1.5 : 1.15) + 0.03 + WX.w * vec3(0.7, 0.8, 1.0); gl_FragColor = vec4(c, a * vA); if (gl_FragColor.a < 0.004) discard; }`
    }));
    const s = quad(SPLASH), b = new Float32Array(SPLASH * 4).fill(-99); this.born = new THREE.InstancedBufferAttribute(b, 4); this.born.setUsage(THREE.DynamicDrawUsage); s.setAttribute('aB', this.born);
    this.splash = new THREE.Mesh(s, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAir: { value: AIR }, uT: { value: 0 } },
      vertexShader: /* glsl */`attribute vec4 aB; uniform float uT; varying float vK; varying vec2 vU;
        void main(){ vK = (uT - aB.w) / 0.34; vU = vec2(position.x, position.y * 2.0 - 1.0); float r = vK < 1.0 ? 0.025 + 0.085 * vK : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(aB.xyz + vec3(vU.x * r, 0.0, vU.y * r), 1.0); }`,
      fragmentShader: /* glsl */`${AIR_GLSL} varying float vK; varying vec2 vU; void main(){ float d = length(vU); float a = smoothstep(0.55, 0.8, d) * smoothstep(1.0, 0.85, d) * (1.0 - vK) * 0.5; if (a < 0.01 || vK > 1.0) discard; gl_FragColor = vec4(HORIZON * 1.1 + 0.05, a); }`
    }));
    for (const m of [this.fall, this.splash]) { m.frustumCulled = false; m.renderOrder = 14; m.layers.set(NO_REFLECT_LAYER); this.group.add(m); }
    scene.add(this.group); this.group.visible = false;
  }

  public tick(dt: number, rain: number, snow: number, wind: THREE.Vector3, cam: THREE.Vector3) {
    this.t += dt; const on = rain > 0.02 || snow > 0.02; this.group.visible = on && cam.y > 0; if (!on) return;
    const isSnow = snow > rain, u = this.fall.material.uniforms, k = isSnow ? 0.5 : 0.45, amt = isSnow ? snow : rain;
    u.uSnow.value = isSnow ? 1 : 0; u.uAmt.value = amt; u.uWind.value.set(wind.x * k, wind.z * k);
    this.fall.geometry.instanceCount = Math.max(1, Math.round(DROPS * this.density * (isSnow ? 0.7 : 1)));
    const v = isSnow ? 1.5 : 11; // hộp quấn vòng nên phần bù chỉ cần giữ trong bội số nhỏ, khỏi mất độ chính xác khi chơi lâu
    this.off.x = wrap(this.off.x + wind.x * k * dt * (isSnow ? 1 : v / 9), BOX.x); this.off.z = wrap(this.off.z + wind.z * k * dt * (isSnow ? 1 : v / 9), BOX.z); this.off.y = wrap(this.off.y - v * dt, BOX.y * 5);
    this.splash.visible = !isSnow; if (isSnow) return;
    this.splash.material.uniforms.uT.value = this.t; this.acc += dt * 560 * rain * this.density; let n = Math.min(40, Math.floor(this.acc)); this.acc -= n; if (n <= 0) return;
    for (; n > 0; n--) { const a = Math.random() * 6.283, r = 1 + 10 * Math.sqrt(Math.random()), x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r; this.born.setXYZW(this.next++ % SPLASH, x, Math.max(0, this.groundAt(x, z)) + 0.025, z, this.t); }
    this.born.needsUpdate = true;
  }
}
