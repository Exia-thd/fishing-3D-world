import * as THREE from 'three';

export type GraphicsQuality = 'very_low' | 'medium' | 'high' | 'ultra';

const FULL_VS = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Bước 1: Lọc vùng sáng HDR thực (>1.25) cho Bloom mềm (1/4 độ phân giải, dùng Karis average chống nhấp nháy). */
const BRIGHT_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform vec2 uTexel;
uniform float uThreshold;

vec3 softBright(vec3 c) {
  float l = max(c.r, max(c.g, c.b));
  float knee = 0.40;
  float rq = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
  rq = (rq * rq) / (4.0 * knee + 1e-4);
  float gain = max(rq, l - uThreshold) / max(l, 1e-4);
  return min(c * gain, vec3(4.5));
}

void main() {
  vec3 c0 = texture2D(tColor, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
  vec3 c1 = texture2D(tColor, vUv + uTexel * vec2( 0.5, -0.5)).rgb;
  vec3 c2 = texture2D(tColor, vUv + uTexel * vec2(-0.5,  0.5)).rgb;
  vec3 c3 = texture2D(tColor, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
  float w0 = 1.0 / (1.0 + max(c0.r, max(c0.g, c0.b)));
  float w1 = 1.0 / (1.0 + max(c1.r, max(c1.g, c1.b)));
  float w2 = 1.0 / (1.0 + max(c2.r, max(c2.g, c2.b)));
  float w3 = 1.0 / (1.0 + max(c3.r, max(c3.g, c3.b)));
  vec3 avg = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / max(w0 + w1 + w2 + w3, 1e-4);
  gl_FragColor = vec4(softBright(avg), 1.0);
}`;

/** Bước 2: Làm mờ Bloom Gaussian tách trục. */
const BLUR_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec2 uDir;

void main() {
  vec3 b = texture2D(tSrc, vUv).rgb * 0.227027;
  b += (texture2D(tSrc, vUv + uDir * uTexel * 1.3846).rgb + texture2D(tSrc, vUv - uDir * uTexel * 1.3846).rgb) * 0.316216;
  b += (texture2D(tSrc, vUv + uDir * uTexel * 3.2307).rgb + texture2D(tSrc, vUv - uDir * uTexel * 3.2307).rgb) * 0.070270;
  gl_FragColor = vec4(b, 1.0);
}`;

/** Bước 3: Tổng hợp cuối từ bộ đệm 4x MSAA HDR — Bloom + AgX Filmic cân bằng ngày/đêm + làm sắc nhẹ + Vignette. */
const COMPOSITE_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uNight;
uniform float uUnderwater;
uniform float uSharpen;

vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5 * x4 * x2
         - 40.14 * x4 * x
         + 31.96 * x4
         - 6.868 * x2 * x
         + 0.4298 * x2
         + 0.1191 * x
         - 0.00232;
}
vec3 agxFilmic(vec3 val, float night01) {
  const mat3 agxMat = mat3(
    0.842479062253094, 0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772, 0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104
  );
  const mat3 agxMatInv = mat3(
     1.19687900512017, -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433, 1.15107367264116
  );
  val = agxMat * max(val, vec3(0.0));
  val = clamp(log2(max(val, vec3(1e-5))), -12.47393, 4.026069);
  val = (val - (-12.47393)) / (4.026069 - (-12.47393));
  val = agxDefaultContrastApprox(val);
  val = clamp(agxMatInv * val, 0.0, 1.0);
  vec3 lumaW = vec3(0.2126, 0.7152, 0.0722);
  float l = dot(val, lumaW);
  val = pow(val, vec3(mix(1.06, 0.98, night01)));
  val = mix(vec3(l), val, mix(1.10, 1.04, night01));
  return clamp(val, 0.0, 1.0);
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  // Làm sắc vi mô rất nhẹ trên bề mặt chi tiết (cảnh đã có 4x MSAA phần cứng nên không làm răng cưa)
  if (uSharpen > 0.01) {
    vec3 n = texture2D(tColor, vUv + vec2(0.0, uTexel.y)).rgb;
    vec3 s = texture2D(tColor, vUv - vec2(0.0, uTexel.y)).rgb;
    vec3 e = texture2D(tColor, vUv + vec2(uTexel.x, 0.0)).rgb;
    vec3 w = texture2D(tColor, vUv - vec2(uTexel.x, 0.0)).rgb;
    vec3 avg = (n + s + e + w) * 0.25;
    float edge = abs(luma(c) - luma(avg));
    c = max(vec3(0.0), c + (c - avg) * (uSharpen * (1.0 - smoothstep(0.06, 0.25, edge))));
  }

  vec3 blm = texture2D(tBloom, vUv).rgb;
  c += blm * uBloomStrength;
  c *= uExposure;

  vec3 col = agxFilmic(c, uNight);

  // Chỉnh màu điện ảnh cân bằng ngày/đêm
  float l = luma(col);
  vec3 shadowTint = mix(vec3(0.96, 0.99, 1.04), vec3(0.92, 0.96, 1.06), uNight);
  vec3 hiTint = mix(vec3(1.03, 1.01, 0.96), vec3(0.97, 0.98, 1.02), uNight);
  col = clamp(col * mix(shadowTint, hiTint, smoothstep(0.10, 0.78, l)), 0.0, 1.0);
  col = mix(col, max(col, vec3(0.025, 0.034, 0.048)), uNight * 0.45);

  if (uUnderwater > 0.5) {
    col *= vec3(0.80, 1.02, 1.08);
  }

  vec2 centered = vUv * 2.0 - 1.0;
  float vig = 1.0 - dot(centered, centered) * (uUnderwater > 0.5 ? 0.24 : 0.11);
  col *= clamp(vig, 0.74, 1.0);

  gl_FragColor = vec4(col, 1.0);
}`;

/** Pipeline hậu kỳ HDR với 4x MSAA phần cứng (mịn mượt mọi cạnh gỗ, dây câu, lau sậy) + Bloom HDR + AgX Filmic. */
export class PostPipeline {
  private sceneRT: THREE.WebGLRenderTarget;
  private bloomRT1: THREE.WebGLRenderTarget;
  private bloomRT2: THREE.WebGLRenderTarget;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;

  private brightMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  private compMat: THREE.ShaderMaterial;

  private quality: GraphicsQuality = 'high';
  private w = 1280;
  private h = 720;
  private dpr = 1;

  constructor(private renderer: THREE.WebGLRenderer) {
    const maxSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
    this.sceneRT = new THREE.WebGLRenderTarget(64, 64, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: maxSamples
    });
    const bOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.bloomRT1 = new THREE.WebGLRenderTarget(16, 16, bOpts);
    this.bloomRT2 = new THREE.WebGLRenderTarget(16, 16, bOpts);

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: BRIGHT_FS, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: this.sceneRT.texture }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.28 } }
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false,
      uniforms: { tSrc: { value: this.bloomRT1.texture }, uTexel: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) } }
    });
    this.compMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: COMPOSITE_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.sceneRT.texture }, tBloom: { value: this.bloomRT1.texture },
        uTexel: { value: new THREE.Vector2() }, uExposure: { value: 1.0 }, uBloomStrength: { value: 0.20 },
        uNight: { value: 0 }, uUnderwater: { value: 0 }, uSharpen: { value: 0.22 }
      }
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  public setQuality(q: GraphicsQuality) {
    this.quality = q;
    const maxS = this.renderer.capabilities.maxSamples || 0;
    const wantS = q === 'ultra' ? Math.min(4, maxS) : q === 'high' ? Math.min(4, maxS) : Math.min(2, maxS);
    if (this.sceneRT.samples !== wantS) {
      this.sceneRT.dispose();
      this.sceneRT = new THREE.WebGLRenderTarget(64, 64, {
        type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: wantS
      });
      this.brightMat.uniforms.tColor.value = this.sceneRT.texture;
      this.compMat.uniforms.tColor.value = this.sceneRT.texture;
    }
    this.compMat.uniforms.uBloomStrength.value = q === 'ultra' ? 0.24 : q === 'high' ? 0.19 : 0.12;
    this.compMat.uniforms.uSharpen.value = q === 'ultra' ? 0.28 : q === 'high' ? 0.20 : 0.12;
    this.resize(this.w, this.h, this.dpr);
  }

  public resize(cssW: number, cssH: number, dpr: number) {
    this.w = cssW; this.h = cssH; this.dpr = dpr;
    const rw = Math.max(64, Math.round(cssW * dpr));
    const rh = Math.max(64, Math.round(cssH * dpr));
    const bw = Math.max(32, Math.round(rw * 0.25));
    const bh = Math.max(32, Math.round(rh * 0.25));

    this.sceneRT.setSize(rw, rh);
    this.bloomRT1.setSize(bw, bh);
    this.bloomRT2.setSize(bw, bh);

    (this.brightMat.uniforms.uTexel.value as THREE.Vector2).set(1 / rw, 1 / rh);
    (this.blurMat.uniforms.uTexel.value as THREE.Vector2).set(1 / bw, 1 / bh);
    (this.compMat.uniforms.uTexel.value as THREE.Vector2).set(1 / rw, 1 / rh);
  }

  public render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    env: { sunDir: THREE.Vector3; sunColor: THREE.Color; day01: number; night01: number; exposure: number; cloud01: number }
  ) {
    const r = this.renderer;
    if (this.quality === 'very_low') {
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = env.exposure;
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    const oldTM = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);

    // Bloom HDR (1/4 độ phân giải)
    this.quad.material = this.brightMat;
    r.setRenderTarget(this.bloomRT1);
    r.render(this.quadScene, this.quadCam);

    this.blurMat.uniforms.tSrc.value = this.bloomRT1.texture;
    (this.blurMat.uniforms.uDir.value as THREE.Vector2).set(1, 0);
    this.quad.material = this.blurMat;
    r.setRenderTarget(this.bloomRT2);
    r.render(this.quadScene, this.quadCam);

    this.blurMat.uniforms.tSrc.value = this.bloomRT2.texture;
    (this.blurMat.uniforms.uDir.value as THREE.Vector2).set(0, 1);
    r.setRenderTarget(this.bloomRT1);
    r.render(this.quadScene, this.quadCam);

    // Tổng hợp cuối ra màn hình
    this.compMat.uniforms.uExposure.value = env.exposure;
    this.compMat.uniforms.uNight.value = env.night01;
    this.compMat.uniforms.uUnderwater.value = camera.position.y < 0 ? 1 : 0;

    this.quad.material = this.compMat;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
    r.toneMapping = oldTM;
  }

  public dispose() {
    this.sceneRT.dispose();
    this.bloomRT1.dispose(); this.bloomRT2.dispose();
    this.brightMat.dispose(); this.blurMat.dispose(); this.compMat.dispose();
    this.quad.geometry.dispose();
  }
}
