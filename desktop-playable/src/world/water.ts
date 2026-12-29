import * as THREE from 'three';
import { AIR, AIR_GLSL, setWaterFx, SKY_GLSL } from './atmosphere';

/** Vật thể chỉ camera chính thấy (cỏ, dây câu…), bỏ qua khi vẽ phản chiếu. */
export const NO_REFLECT_LAYER = 1;
/** Bản thô chỉ dùng để soi bóng (địa hình ít tam giác). */
export const REFLECT_ONLY_LAYER = 2;

const WAVES = [[0.16, 0.13, 1.49, 1], [0.42, -0.35, 2.5, 0.42], [1.35, 1.15, 4.05, 0.13]] as const;
export function waveAt(x: number, z: number, t: number, amp: number): number {
  let h = 0;
  for (const [kx, kz, w, a] of WAVES) h += Math.sin(x * kx + z * kz + t * w) * amp * a;
  return h;
}
const WAVES_GLSL = WAVES.map(([kx, kz, w, a]) => `{ float p = wp.x*${kx.toFixed(3)} + wp.z*${kz.toFixed(3)} + uTime*${w.toFixed(3)}; h += sin(p)*A*${a.toFixed(3)}; dx += cos(p)*A*${(a * kx).toFixed(4)}; dz += cos(p)*A*${(a * kz).toFixed(4)}; }`).join('\n');

/** Bản đồ pháp tuyến sóng lăn tăn 512×512 đa tần số, lặp liền mạch, có mipmap sắc nét. */
function rippleTexture(): THREE.DataTexture {
  const N = 512, h = new Float32Array(N * N);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const w = Array.from({ length: 68 }, () => {
    const k = 2 + Math.pow(rnd(), 1.55) * 44, a = rnd() * 6.283;
    return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), rnd() * 6.283, 1 / Math.pow(k, 1.22)];
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const [kx, ky, p, a] of w) v += Math.sin(((x * kx + y * ky) / N) * 6.28318 + p) * a;
    h[y * N + x] = v;
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const gx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    d.set([128 + Math.max(-127, Math.min(127, -gx * 240)), 128 + Math.max(-127, Math.min(127, -gy * 240)), 255, Math.max(0, Math.min(255, 128 + h[i] * 64))], i * 4);
  }
  const t = new THREE.DataTexture(d, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export class Water {
  public readonly mesh: THREE.Mesh;
  public amp = 0.1;
  public time = 0;
  public reflections = true;
  private reflScale = 0.56;
  private lastW = 1280;
  private lastH = 720;
  private mat: THREE.ShaderMaterial;
  public get reflectionTarget() { return this.rt; }
  private rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 });
  private cam = new THREE.PerspectiveCamera();
  private texMatrix = new THREE.Matrix4();
  private depthTex: THREE.DataTexture;

  constructor(scene: THREE.Scene) {
    this.depthTex = new THREE.DataTexture(new Float32Array([-10]), 1, 1, THREE.RedFormat, THREE.FloatType);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uAir: { value: AIR }, uTime: { value: 0 }, uAmp: { value: 0.1 }, uFlow: { value: new THREE.Vector2() }, uPolar: { value: 0 },
        uRipple: { value: rippleTexture() }, uDepth: { value: this.depthTex }, uDepthBox: { value: new THREE.Vector4(-130, -60, 260, 240) },
        uRefl: { value: this.rt.texture }, uReflOn: { value: 0 }, uTexM: { value: this.texMatrix }, uRough: { value: 0.5 }, uFoam: { value: 1 }
      },
      vertexShader: /* glsl */`
        uniform float uTime, uAmp; uniform mat4 uTexM;
        varying vec3 vW; varying vec3 vN; varying vec4 vR; varying float vH;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float far = length(wp.xz - cameraPosition.xz);
          float A = uAmp * exp(-far * 0.008), h = 0.0, dx = 0.0, dz = 0.0;
          ${WAVES_GLSL}
          vR = uTexM * vec4(wp.xyz, 1.0);
          wp.y += h; vH = h / max(uAmp, 0.01);
          vW = wp.xyz; vN = vec3(-dx, 1.0, -dz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        ${AIR_GLSL}${SKY_GLSL}
        uniform float uTime, uPolar, uReflOn, uRough, uFoam, uAmp; uniform vec2 uFlow; uniform sampler2D uRipple, uRefl, uDepth; uniform vec4 uDepthBox;
        varying vec3 vW; varying vec3 vN; varying vec4 vR; varying float vH;
        void main(){
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
          vec2 fl = uFlow * uTime * 0.35;
          vec4 a = texture2D(uRipple, (vW.xz - fl) * 0.34 + vec2(uTime * 0.021, uTime * 0.017));
          vec4 b = texture2D(uRipple, (vW.zx + fl.yx) * 0.13 - vec2(uTime * 0.012, uTime * 0.009));
          vec4 c = texture2D(uRipple, (vW.xz - fl) * 0.031 + vec2(uTime * 0.004, -uTime * 0.005));
          vec2 rip = (a.xy - 0.5) * 0.55 + (b.xy - 0.5) * 0.8 + (c.xy - 0.5) * 0.9;
          vec2 duv = (vW.xz - uDepthBox.xy) / uDepthBox.zw;
          float inside = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
          float depth = inside > 0.5 ? max(-texture2D(uDepth, duv).r + vH * 0.03, 0.0) : 12.0;
          float gust = smoothstep(0.35, 0.75, airNoise(vW.xz * 0.035 + uTime * 0.05));
          vec3 N = normalize(vN + vec3(rip.x, 0.0, rip.y) * uRough * mix(0.55, 1.15, gust) * mix(0.5, 1.0, smoothstep(0.0, 1.5, depth)));
          if (WX.x > 0.02 && dist < 60.0) { // hạt mưa rơi: vòng tròn nhỏ nở ra rồi tắt, mỗi ô một nhịp riêng
            vec2 q = vW.xz * 2.6, id = floor(q); vec2 o = vec2(0.0);
            for (int i = 0; i < 2; i++) { vec2 c2 = id + float(i) * 57.0; float r = airHash(c2), t = fract(uTime * (1.1 + r) + r * 7.0); vec2 f = fract(q + float(i) * 0.5) - 0.5 - (vec2(airHash(c2 + 3.0), airHash(c2 + 9.0)) - 0.5) * 0.5; float d = length(f); o += f / max(d, 0.02) * sin((d - t * 0.42) * 46.0) * smoothstep(0.09, 0.0, abs(d - t * 0.42)) * (1.0 - t); }
            N = normalize(N + vec3(o.x, 0.0, o.y) * 0.55 * WX.x * smoothstep(60.0, 12.0, dist));
          }
          if (cameraPosition.y < vW.y) {
            float up = clamp(dot(-V, vec3(0, 1, 0)), 0.0, 1.0);
            vec3 win = skyColor(normalize(vec3(-V.x, max(-V.y, 0.1), -V.z) + N * 0.3), 3, 0.0);
            float deep = 1.0 - exp(-dist * 0.16);
            vec3 lit = W_SCATTER * (1.15 + 0.7 * (a.a - 0.5)) + SUN_COL * 0.10 * smoothstep(0.55, 0.8, a.a * 0.5 + b.a * 0.5) * DAY;
            gl_FragColor = vec4(mix(mix(lit, win, smoothstep(0.55, 0.8, up + rip.x * 0.4)), W_SCATTER, deep), mix(0.94, 1.0, deep));
          } else {
            float nv = max(dot(N, V), 0.0);
            float F = (0.02 + 0.98 * pow(1.0 - nv, 5.0)) * mix(1.0, 0.45, uPolar);
            vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.015; R = normalize(R);
            vec3 refl;
            if (uReflOn < 0.5) refl = skyColor(R, 3, 0.0);
            else {
              vec2 uv = vR.xy / vR.w + N.xz * vec2(0.09, 0.14) / (1.0 + dist * 0.012);
              // Sóng kéo bóng dài theo chiều dọc: ba mẫu lệch nhau xoá mép bóng cắt cứng.
              float st = (0.012 + 0.05 * uRough) * (0.4 + 0.6 * gust);
              refl = texture2D(uRefl, clamp(uv, 0.001, 0.999)).rgb * 0.4
                + texture2D(uRefl, clamp(uv + vec2(N.z * 0.03, st), 0.001, 0.999)).rgb * 0.3
                + texture2D(uRefl, clamp(uv - vec2(N.x * 0.03, st), 0.001, 0.999)).rgb * 0.3;
              refl = min(refl, vec3(mix(6.0, 1.35, NIGHT)));
            }
            vec3 L = NIGHT > 0.6 ? MOON_DIR : SUN_DIR; vec3 LC = NIGHT > 0.6 ? vec3(0.28, 0.36, 0.50) : SUN_COL * (1.0 - CLOUDS * 0.68);
            float nh = max(dot(N, normalize(L + V)), 0.0);
            // Lấp lánh HDR 2 tầng ban ngày; ban đêm ánh trăng dịu không cháy trắng mặt nước
            float daySpec = (pow(nh, 1400.0) * 18.0 + pow(nh, 180.0) * 0.65);
            float nightSpec = (pow(nh, 320.0) * 1.4 + pow(nh, 70.0) * 0.22);
            float spec = mix(daySpec, nightSpec, NIGHT) * mix(1.0, 0.3, uPolar);
            // Tán xạ ánh sáng xuyên đỉnh sóng màu ngọc bích khi nhìn ngược nắng
            float sssWave = pow(clamp(dot(-V, L), 0.0, 1.0), 4.0) * smoothstep(-0.15, 0.95, vH) * (1.0 - F) * DAY * (1.0 - CLOUDS * 0.5);
            vec3 waveGlow = W_SCATTER * vec3(0.72, 1.45, 1.18) * (0.45 + 0.85 * SUN_COL) * sssWave * 0.85;
            // bọt: viền bờ chảy theo sóng + đầu sóng khi gió lớn
            float swash = sin(uTime * 0.55 + airNoise(vW.xz * 0.16) * 5.0);
            float edge = smoothstep(0.22, 0.0, depth) * inside;
            float line = smoothstep(0.055, 0.0, abs(depth - 0.12 - 0.08 * swash)) * smoothstep(0.25, 0.6, airNoise(vW.xz * 0.5 + 3.0)) * inside;
            float l1 = texture2D(uRipple, vW.xz * 0.19 + vec2(uTime * 0.010, -uTime * 0.014)).a, l2 = texture2D(uRipple, vW.zx * 0.23 - vec2(uTime * 0.012, uTime * 0.008)).a;
            float lace = smoothstep(0.88, 1.0, 1.0 - abs(l1 - l2)); // mạng bọt li ti thay vì mảng trắng
            float foam = (edge * (0.14 + 0.65 * lace) + line * (0.22 + 0.55 * lace)) * uFoam;
            foam += smoothstep(0.72, 1.22, vH) * smoothstep(0.48, 0.74, a.a) * smoothstep(0.16, 0.34, uAmp) * 0.85;
            foam = clamp(foam, 0.0, 0.88) * smoothstep(150.0, 40.0, dist);
            vec3 col = refl * F + LC * spec + waveGlow;
            float al = clamp(F + spec * 0.45 + sssWave * 0.18, 0.0, 1.0);
            col = col / max(al, 0.02);
            vec3 fc = (HORIZON * 0.55 + SUN_COL * 0.6) * (0.25 + 0.75 * DAY);
            col = mix(col, fc, foam / max(foam + al * (1.0 - foam), 1e-3)); al = foam + al * (1.0 - foam);
            // Xa thì nước đặc lại và tan vào chân trời
            float far = 1.0 - exp(-dist * 0.010);
            vec3 body = W_SCATTER * 0.9;
            float nal = mix(al, 1.0, far);
            col = (col * al + body * (nal - al)) / max(nal, 1e-3); al = nal;
            col = mix(col, fogColor(-V, dist), fogAmount(dist, 1.0));
            gl_FragColor = vec4(col, al * smoothstep(0.0, 0.17, depth));
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    // Lưới dày ở gần, thưa dần tới chân trời.
    const g = new THREE.PlaneGeometry(2, 2, 120, 120).rotateX(-Math.PI / 2), p = g.attributes.position;
    const warp = (v: number) => Math.sign(v) * (Math.abs(v) * 60 + Math.pow(Math.abs(v), 4) * 1500);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, warp(p.getX(i)), 0, warp(p.getZ(i)) + 22);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.layers.set(NO_REFLECT_LAYER);
    scene.add(this.mesh);
  }

  public setDepth(data: Float32Array<ArrayBuffer>, w: number, h: number, x0: number, z0: number, sx: number, sz: number) {
    this.depthTex.dispose();
    this.depthTex = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.FloatType);
    this.depthTex.magFilter = this.depthTex.minFilter = THREE.LinearFilter;
    this.depthTex.needsUpdate = true;
    this.mat.uniforms.uDepth.value = this.depthTex;
    (this.mat.uniforms.uDepthBox.value as THREE.Vector4).set(x0, z0, sx, sz);
  }
  public setStyle(rough: number, foam: number) { this.mat.uniforms.uRough.value = rough; this.mat.uniforms.uFoam.value = foam; }

  public update(time: number, amp: number, flow: THREE.Vector2, polar: boolean, dt: number, focus?: THREE.Vector3) {
    this.time = time;
    if (focus) this.mesh.position.set(Math.round(focus.x / 4) * 4, 0, Math.round(focus.z / 4) * 4); // lưới dày luôn ở quanh người chơi
    this.amp = amp;
    const u = this.mat.uniforms;
    u.uTime.value = time;
    u.uAmp.value = amp;
    (u.uFlow.value as THREE.Vector2).copy(flow);
    u.uPolar.value += ((polar ? 1 : 0) - u.uPolar.value) * Math.min(1, dt * 4);
  }

  public setQuality(level: 'very_low' | 'medium' | 'high' | 'ultra') {
    this.reflScale = level === 'ultra' ? 0.72 : level === 'high' ? 0.56 : level === 'medium' ? 0.42 : 0.25;
    this.resize(this.lastW, this.lastH);
  }
  public resize(w: number, h: number) {
    this.lastW = w; this.lastH = h;
    this.rt.setSize(Math.max(64, Math.round(w * this.reflScale)), Math.max(64, Math.round(h * this.reflScale)));
  }

  /** Vẽ cảnh soi gương qua mặt phẳng y = 0 với nửa độ phân giải. */
  public renderReflection(renderer: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera) {
    const on = this.reflections && main.position.y > 0.05;
    this.mat.uniforms.uReflOn.value = on ? 1 : 0;
    if (!on) return;
    const c = this.cam;
    main.updateMatrixWorld();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(main.quaternion);
    c.position.set(main.position.x, -main.position.y, main.position.z);
    c.up.set(0, 1, 0).applyQuaternion(main.quaternion);
    c.up.y *= -1;
    c.lookAt(c.position.x + dir.x, c.position.y - dir.y, c.position.z + dir.z);
    c.near = main.near; c.far = main.far;
    c.layers.set(0); c.layers.enable(REFLECT_ONLY_LAYER);
    c.updateMatrixWorld();
    c.projectionMatrix.copy(main.projectionMatrix);
    this.texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Mặt cắt gần nằm đúng trên mặt nước để phần chìm không lọt vào ảnh phản chiếu.
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02).applyMatrix4(c.matrixWorldInverse);
    const cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pm = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(cp.x) + pm[8]) / pm[0], (Math.sign(cp.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    cp.multiplyScalar(2 / cp.dot(q));
    pm[2] = cp.x; pm[6] = cp.y; pm[10] = cp.z + 1; pm[14] = cp.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    const shadows = renderer.shadowMap.autoUpdate, old = renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate = false;
    setWaterFx(false);
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    scene.matrixWorldAutoUpdate = false; renderer.render(scene, c); scene.matrixWorldAutoUpdate = true; // lượt vẽ chính ngay sau đó sẽ tính
    renderer.setRenderTarget(old);
    setWaterFx(true);
    renderer.shadowMap.autoUpdate = shadows;
  }
}
