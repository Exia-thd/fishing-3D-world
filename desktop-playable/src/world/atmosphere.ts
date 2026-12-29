import * as THREE from 'three';

/**
 * Trời, sương và nước dùng chung một mảng uniform. Mảng được truyền theo tham chiếu vào mọi vật liệu có sương,
 * nên vật nằm dưới mặt nước tự tối và ngả màu đúng theo độ sâu của chính nó (cá nổi vẫn rõ dù đáy hồ rất sâu).
 */
export const AIR = new Float32Array(9 * 4);
const set4 = (i: number, a: number, b: number, c: number, d: number) => { AIR[i * 4] = a; AIR[i * 4 + 1] = b; AIR[i * 4 + 2] = c; AIR[i * 4 + 3] = d; };
set4(0, 0, 1, 0, 1);

export const AIR_GLSL = /* glsl */`
uniform vec4 uAir[9];
#define SUN_DIR uAir[0].xyz
#define DAY uAir[0].w
#define SUN_COL uAir[1].xyz
#define AIR_TIME uAir[1].w
#define ZENITH uAir[2].xyz
#define CLOUDS uAir[2].w
#define HORIZON uAir[3].xyz
#define FOG_D uAir[3].w
#define W_ABSORB uAir[4].xyz
#define W_ON uAir[4].w
#define W_SCATTER uAir[5].xyz
#define NIGHT uAir[5].w
#define MOON_DIR uAir[6].xyz
#define FOG_START uAir[6].w
#define FOG_DEEP uAir[7].w
#define GLOW uAir[7].xyz
#define WX uAir[8] // x mưa, y đất ướt, z sương, w chớp
float airHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float airNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(airHash(i), airHash(i+vec2(1,0)), f.x), mix(airHash(i+vec2(0,1)), airHash(i+vec2(1,1)), f.x), f.y); }
vec3 hazeColor(vec3 d){
  float s = max(dot(d, SUN_DIR), 0.0);
  return HORIZON + GLOW * (pow(s, 5.0) * 0.55 + pow(s, 40.0) * 0.4);
}
// Sương che vật thể: gần thì trong, tầm giữa ngả xanh sẫm nên rừng còn màu, rất xa mới tan vào chân trời.
float fogAmount(float air, float hgt){ return 1.0 - exp(-max(air - FOG_START, 0.0) * FOG_D * hgt); }
vec3 fogColor(vec3 d, float dist){
  float s = max(dot(d, SUN_DIR), 0.0);
  vec3 deep = mix(HORIZON, ZENITH, 0.42) * 0.62 + GLOW * pow(s, 6.0) * 0.35;
  return mix(hazeColor(d), deep, FOG_DEEP * (1.0 - smoothstep(170.0, 620.0, dist)));
}
`;

export const SKY_GLSL = /* glsl */`
float airFbm(vec2 p, int oct){ float a = 0.5, r = 0.0; for (int i = 0; i < 6; i++) { if (i >= oct) break; r += a * airNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return r; }
float airHG(float cosT, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * 3.14159 * pow(max(1.0 + g2 - 2.0 * g * cosT, 0.05), 1.5)); }
vec3 skyColor(vec3 d, int oct, float disc){
  float h = max(d.y, 0.0);
  float s = max(dot(d, SUN_DIR), 0.0);
  // Bầu trời Rayleigh/Mie nhiều tầng: sâu xanh đỉnh đầu, rực ấm chân trời lúc bình minh/hoàng hôn
  vec3 c = mix(hazeColor(d), ZENITH, 1.0 - exp(-h * 3.1));
  float mie = airHG(s, 0.72) * 0.42 + pow(s, 9.0) * 0.22;
  c += GLOW * mie * (1.0 - h * 0.55);
  c += SUN_COL * (smoothstep(0.99982, 0.99993, s) * 36.0 * disc + pow(s, 650.0) * 2.2 * disc);
  // trăng và sao
  float m = max(dot(d, MOON_DIR), 0.0);
  c += vec3(0.75, 0.84, 0.98) * NIGHT * (smoothstep(0.9995, 0.99968, m) * 2.2 * disc + pow(m, 110.0) * 0.09);
  if (NIGHT > 0.02 && disc > 0.5) {
    vec2 sp = d.xz / (1.0 + d.y) * 210.0; vec2 id = floor(sp); float r = airHash(id);
    vec2 o = fract(sp) - 0.5 - (vec2(airHash(id + 3.1), airHash(id + 9.7)) - 0.5) * 0.7;
    c += NIGHT * step(0.952, r) * smoothstep(0.13, 0.0, length(o)) * (0.35 + 0.65 * airHash(id + 1.7)) * smoothstep(0.02, 0.25, h) * vec3(0.82, 0.90, 1.0);
  }
  if (h > 0.004) {
    // Tầng 1: mây tích khối (Cumulus) có viền ánh bạc ngược sáng (Henyey-Greenstein silver lining)
    vec2 p = d.xz / (h + 0.085) * 0.58 + vec2(AIR_TIME * 0.0032, AIR_TIME * 0.0011);
    float n = airFbm(p, oct);
    float detail = oct >= 5 ? (airNoise(p * 4.5 + vec2(AIR_TIME * 0.006, 0.0)) - 0.5) * 0.11 : 0.0;
    float lo = mix(0.64, 0.29, CLOUDS);
    float dens = smoothstep(lo, lo + 0.25, n + detail);
    float lit = clamp((n - airFbm(p + SUN_DIR.xz * 0.14, max(oct - 2, 2))) * 3.1 + 0.58, 0.0, 1.0);
    float silver = airHG(s, 0.78) * (1.0 - dens * 0.65) * 1.15;
    vec3 shadowBase = mix(ZENITH * 0.62, HORIZON * 0.78, 0.52) * mix(0.76, 0.40, CLOUDS);
    vec3 sunTop = SUN_COL * 1.08 + HORIZON * 0.34;
    vec3 cloud = mix(shadowBase, sunTop, lit) + (SUN_COL * 0.75 + GLOW * 0.5) * silver * (0.25 + 0.75 * DAY);
    cloud += WX.w * vec3(0.55, 0.65, 0.9) * (0.35 + 0.9 * n);
    c = mix(c, cloud, dens * smoothstep(0.0, 0.15, h) * mix(0.84, 0.96, CLOUDS));
    // Tầng 2: mây ti mỏng tầng cao (Cirrus)
    if (oct >= 5) {
      vec2 p2 = d.xz / (h + 0.18) * 1.35 + vec2(AIR_TIME * 0.0015, -AIR_TIME * 0.0008);
      float cir = smoothstep(0.60, 0.84, airFbm(vec2(p2.x * 0.55, p2.y * 1.8), 4));
      vec3 cirCol = mix(HORIZON, SUN_COL * 1.1 + vec3(0.15), 0.55 * DAY) * (0.35 + 0.65 * DAY);
      c = mix(c, cirCol, cir * 0.28 * smoothstep(0.05, 0.32, h) * (1.0 - dens * 0.7));
    }
  }
  // Mưa và sương: mây kéo kín thành một tấm xám, không còn hở nắng hay sao
  float shut = clamp(max(WX.x * 1.25, WX.z * 0.85), 0.0, 0.97);
  if (shut > 0.01) { vec2 q = d.xz / (h + 0.22) * 0.9 + vec2(AIR_TIME * 0.012, AIR_TIME * 0.004); float m = airFbm(q, min(oct, 4)); vec3 lid = mix(HORIZON * 0.95, ZENITH * 1.25, smoothstep(0.0, 0.55, h)) * mix(0.72, 1.2, m) + WX.w * vec3(0.6, 0.7, 0.95) * (0.25 + 1.1 * m * m); c = mix(c, lid, shut); }
  return c;
}
`;

const FOG_APPLY = /* glsl */`
#ifdef USE_FOG
{
  vec3 ray = vAirW - cameraPosition; float dist = length(ray); vec3 c = gl_FragColor.rgb;
  float air = dist;
  if (W_ON > 0.5 && (vAirW.y < 0.0 || cameraPosition.y < 0.0)) {
    float down = max(-vAirW.y, 0.0), path;
    if (cameraPosition.y < 0.0) path = vAirW.y < 0.0 ? dist : dist * cameraPosition.y / (cameraPosition.y - vAirW.y);
    else path = min(dist * down / max(cameraPosition.y + down, 1e-3), down * 1.5); // khúc xạ giới hạn góc nhìn dưới nước
    air = max(0.0, dist - path);
    if (cameraPosition.y < 0.0) path = max(0.0, path - 0.6) * 0.5; // máy quay dưới nước nhìn rõ hơn mắt thường, để thấy con cá đang bám mồi
    float t1 = airNoise(vAirW.xz * 1.7 + vec2(AIR_TIME * 0.55, AIR_TIME * 0.3)), t2 = airNoise(vAirW.xz * 1.9 - vec2(AIR_TIME * 0.42, AIR_TIME * 0.5) + 7.0);
    float caus = pow(1.0 - abs(t1 - t2), 9.0) * smoothstep(0.02, 0.4, down) * exp(-down * 0.32) * DAY;
    c *= 1.0 + caus * 1.5;
    vec3 T = exp(-W_ABSORB * (path + down * 0.55));
    c = c * T + W_SCATTER * (1.0 - exp(-W_ABSORB * path * 1.15)) * exp(-down * 0.035);
  }
  float f = fogAmount(air, exp(-max(min(vAirW.y, 90.0), 0.0) * 0.011));
  gl_FragColor.rgb = mix(c, fogColor(ray / max(dist, 1e-3), dist), clamp(f, 0.0, 1.0));
}
#endif
`;

/** Trời mưa thì mọi mặt ngửa lên đều sậm và bóng hơn, không phải sửa từng vật liệu. */
const WET_APPLY = /* glsl */`
#ifdef USE_FOG
if (WX.y > 0.01 && vAirW.y > 0.0) { float up = smoothstep(-0.15, 0.75, dot(normal, viewMatrix[1].xyz)) * WX.y; float dry = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb *= 1.0 - 0.34 * up * (1.0 - 0.6 * smoothstep(0.5, 0.95, dry)); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.36), up * 0.75); }
#endif
`;

let patched = false;
/** Phải gọi trước khi biên dịch vật liệu đầu tiên. */
export function installAtmosphere() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAirW;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vAirW = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vAirW;\n${AIR_GLSL}\n#endif`;
  C.fog_fragment = '';
  C.opaque_fragment += FOG_APPLY;
  C.lights_physical_fragment = WET_APPLY + C.lights_physical_fragment;
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'points', 'dashed', 'sprite'] as const) {
    const lib = (THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>)[k];
    if (lib) lib.uniforms.uAir = { value: AIR };
  }
}

export interface WeatherLook { rain: number; wet: number; fog: number; snow: number; flash: number }
const FAIR: WeatherLook = { rain: 0, wet: 0, fog: 0, snow: 0, flash: 0 };
export interface SkyMood { zenith: number; horizon: number; haze: number }
const C = (h: number) => new THREE.Color(h);
const lerp3 = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);

export class Atmosphere {
  public readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  public readonly hemi = new THREE.HemisphereLight(0xffffff, 0x445540, 0.4);
  public readonly sunDir = new THREE.Vector3(0, 1, 0);
  public night01 = 0;
  public day01 = 1;
  public exposure = 1.08;
  private shadowSpan = 44;
  private dome: THREE.Mesh;
  private skyScene = new THREE.Scene();
  private pmrem: THREE.PMREMGenerator;
  private env: THREE.WebGLRenderTarget | null = null;
  private envKey = '';
  private mood: SkyMood = { zenith: 0x2a68b0, horizon: 0xb4cfdd, haze: 0.0016 };
  private absorb = new THREE.Vector3(0.4, 0.3, 0.4);
  private scatter = C(0x2c4a3c);

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer) {
    installAtmosphere();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAir: { value: AIR }, uDisc: { value: 1 } }, side: THREE.BackSide, depthWrite: false, depthTest: true,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `${AIR_GLSL}${SKY_GLSL} uniform float uDisc; varying vec3 vD; void main(){ vec3 d = normalize(vD); gl_FragColor = vec4(cameraPosition.y < 0.0 && uDisc > 0.5 ? W_SCATTER * (0.75 + 0.6 * clamp(d.y + 0.2, 0.0, 1.0)) : skyColor(d, 6, uDisc), 1.0);\n if (uDisc < 0.5) gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.22, 0.24, 0.17), smoothstep(0.06, -0.3, d.y)); // đất không sáng bằng trời\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 5; // sau vật đặc để khỏi tô thừa
    scene.add(this.dome);
    const envMat = mat.clone();
    envMat.uniforms.uAir = { value: AIR };
    envMat.uniforms.uDisc = { value: 0 };
    this.skyScene.add(new THREE.Mesh(this.dome.geometry, envMat));

    scene.background = null;
    scene.fog = new THREE.FogExp2(0xffffff, 0.001); // chỉ để bật USE_FOG, giá trị thật nằm trong AIR
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -this.shadowSpan; s.right = s.top = this.shadowSpan; s.near = 1; s.far = 230;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.028;
    scene.add(this.sun, this.sun.target, this.hemi);
  }

  public setShadowQuality(level: 'very_low' | 'medium' | 'high' | 'ultra') {
    const res = level === 'ultra' ? 3072 : level === 'high' ? 2048 : level === 'medium' ? 1536 : 1024;
    this.shadowSpan = level === 'ultra' ? 54 : level === 'high' ? 44 : level === 'medium' ? 36 : 26;
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -this.shadowSpan; s.right = s.top = this.shadowSpan;
    s.updateProjectionMatrix();
    if (this.sun.shadow.mapSize.width !== res) {
      this.sun.shadow.mapSize.set(res, res);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  public setBiome(mood: SkyMood, tint: THREE.Color, clarityM: number) {
    this.mood = mood;
    // clarityM: độ sâu mà đáy còn thấy lờ mờ. Kênh nào màu nước đậm thì kênh đó bị hấp thụ ít hơn.
    const m = Math.max(tint.r, tint.g, tint.b, 0.02), k = 2.0 / clarityM;
    this.absorb.set(k * (1.7 - tint.r / m), k * (1.6 - tint.g / m), k * (1.7 - tint.b / m));
    this.scatter.copy(tint);
    this.envKey = '';
  }

  public update(elapsed: number, timeOfDay: number, elevDeg: number, cloud01: number, focus: THREE.Vector3, wx: WeatherLook = FAIR) {
    const el = THREE.MathUtils.degToRad(elevDeg), az = ((timeOfDay - 6) / 12) * Math.PI;
    this.sunDir.set(Math.cos(az) * Math.cos(el), Math.sin(el), 0.62 * Math.cos(el * 0.5)).normalize();
    const day = THREE.MathUtils.smoothstep(elevDeg, -7, 14), low = 1 - THREE.MathUtils.smoothstep(Math.abs(elevDeg - 1), 0, 20);
    const night = 1 - THREE.MathUtils.smoothstep(elevDeg, -11, 1);
    this.day01 = day; this.night01 = night;

    const gloom = Math.min(0.85, wx.rain * 0.72 + wx.snow * 0.25);
    const zen = lerp3(C(0x0b1630), lerp3(C(this.mood.zenith), C(0x4d6296), low * 0.5), day).lerp(C(0x7d8890).multiplyScalar(0.25 + 0.75 * day), cloud01 * 0.45 * day * (1 - low * 0.7)).lerp(C(0x4a5359).multiplyScalar(0.12 + 0.88 * day), gloom);
    const hor = lerp3(C(0x1b2a42), lerp3(C(this.mood.horizon), C(0xf2ae6c), low * 0.72), day).lerp(C(0xaeb6ba).multiplyScalar(0.2 + 0.7 * day), cloud01 * 0.4 * day * (1 - low * 0.7)).lerp(C(0x7d868a).multiplyScalar(0.1 + 0.9 * day), Math.max(gloom, wx.fog * 0.6 * day));
    const sunCol = lerp3(C(0xfff3df), C(0xff8a3c), low * 0.9).multiplyScalar(THREE.MathUtils.smoothstep(elevDeg, -3, 6));
    const glow = lerp3(C(0xfff0d0), C(0xff7a30), low).multiplyScalar((0.35 + low * 0.75) * THREE.MathUtils.smoothstep(elevDeg, -9, 3) * (1 - cloud01 * 0.45));
    const moon = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();
    set4(0, this.sunDir.x, this.sunDir.y, this.sunDir.z, day);
    set4(1, sunCol.r, sunCol.g, sunCol.b, elapsed);
    set4(2, zen.r, zen.g, zen.b, cloud01);
    // Vùng cố ý mù (sương từ 0.008) giữ nguyên; vùng thường thì sương lùi ra xa và mỏng đi.
    const thick = THREE.MathUtils.smoothstep(this.mood.haze, 0.0045, 0.008);
    set4(3, hor.r, hor.g, hor.b, this.mood.haze * THREE.MathUtils.lerp(0.36, 0.5, thick) * (1 + cloud01 * 0.7) + wx.rain * 0.0042 + wx.fog * 0.021 + wx.snow * 0.011);
    const lit = 0.07 + 0.93 * day * (1 - cloud01 * 0.3);
    set4(4, this.absorb.x, this.absorb.y, this.absorb.z, 1);
    set4(5, this.scatter.r * lit, this.scatter.g * lit, this.scatter.b * lit, night);
    set4(6, moon.x, moon.y, moon.z, 55 * (1 - thick) * (1 - Math.min(1, wx.fog * 0.92 + wx.rain * 0.45 + wx.snow * 0.6)));
    set4(8, wx.rain, wx.wet, wx.fog, wx.flash);
    set4(7, glow.r, glow.g, glow.b, (1 - thick) * (1 - 0.7 * wx.fog));

    const useSun = elevDeg > -4;
    const dir = useSun ? this.sunDir.clone().setY(Math.max(this.sunDir.y, 0.12)).normalize() : moon;
    this.sun.color.copy(useSun ? sunCol : C(0x88a8dc));
    this.sun.intensity = useSun ? 4.9 * (1 - cloud01 * 0.62) * (1 - 0.72 * Math.max(wx.rain, wx.fog * 0.75, wx.snow * 0.5)) * THREE.MathUtils.smoothstep(elevDeg, -4, 8) : 1.05 * night * (1 - 0.6 * wx.rain);
    // Bám theo người chơi nhưng nhảy theo ô texel để bóng không rung.
    const mapRes = Math.max(1024, this.sun.shadow.mapSize.width);
    const step = (this.shadowSpan * 2) / mapRes * 6, fx = Math.round(focus.x / step) * step, fz = Math.round((focus.z + 10) / step) * step;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 110);
    this.hemi.color.copy(zen).lerp(hor, 0.45);
    this.hemi.groundColor.copy(C(0x3a4838).lerp(C(0x18222a), night));
    this.hemi.intensity = 0.30 + 0.46 * night + 0.32 * low * (1 - night) + 0.35 * wx.rain * day + wx.flash * 3.2;
    this.exposure = 1.02 + night * 0.44 + low * (1 - night) * 0.22;
    this.renderer.toneMappingExposure = this.exposure;

    // Ánh sáng môi trường chỉ nướng lại khi trời đổi đủ nhiều.
    const key = [Math.round(elevDeg / (Math.abs(elevDeg) < 14 ? 2 : 6)), timeOfDay > 12, Math.round(cloud01 * 5), Math.round(gloom * 4), this.mood.horizon].join();
    if (key !== this.envKey) {
      this.envKey = key;
      const old = this.env;
      const tm = this.renderer.toneMapping;
      this.renderer.toneMapping = THREE.NoToneMapping;
      this.env = this.pmrem.fromScene(this.skyScene, 0, 0.1, 10);
      this.renderer.toneMapping = tm;
      this.scene.environment = this.env.texture;
      this.scene.environmentIntensity = 0.96 - night * 0.28;
      old?.dispose();
    }
  }
}
export const setWaterFx = (on: boolean) => { AIR[4 * 4 + 3] = on ? 1 : 0; };
