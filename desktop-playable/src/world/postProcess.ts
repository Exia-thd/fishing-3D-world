import * as THREE from 'three';

export type GraphicsQuality = 'medium' | 'high' | 'ultra';

const FULL_VS = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Bước 1: SSAO theo vòng xoắn Vogel + Contact Shadow theo hướng nắng từ Depth Buffer. */
const AO_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tDepth;
uniform mat4 uInvProj;
uniform mat4 uProj;
uniform vec2 uTexel;
uniform vec3 uSunView;
uniform float uSunOn;
uniform float uAoRadius;
uniform float uAoStrength;
uniform float uSamples;
uniform float uContactOn;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

vec3 getViewPos(vec2 uv, float d) {
  vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 v = uInvProj * clip;
  return v.xyz / max(v.w, 1e-5);
}

void main() {
  float dC = texture2D(tDepth, vUv).r;
  if (dC >= 0.99985) { gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0); return; }

  vec3 P = getViewPos(vUv, dC);
  float dist = -P.z;
  if (dist > 160.0) { gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0); return; }

  float dL = texture2D(tDepth, vUv - vec2(uTexel.x, 0.0)).r;
  float dR = texture2D(tDepth, vUv + vec2(uTexel.x, 0.0)).r;
  float dD = texture2D(tDepth, vUv - vec2(0.0, uTexel.y)).r;
  float dU = texture2D(tDepth, vUv + vec2(0.0, uTexel.y)).r;
  vec3 dx = abs(dR - dC) < abs(dL - dC)
    ? getViewPos(vUv + vec2(uTexel.x, 0.0), dR) - P
    : P - getViewPos(vUv - vec2(uTexel.x, 0.0), dL);
  vec3 dy = abs(dU - dC) < abs(dD - dC)
    ? getViewPos(vUv + vec2(0.0, uTexel.y), dU) - P
    : P - getViewPos(vUv - vec2(0.0, uTexel.y), dD);
  vec3 N = normalize(cross(dx, dy));

  float jitter = ign(gl_FragCoord.xy) * 6.2831853;
  float radius = uAoRadius * mix(0.6, 1.75, clamp(dist / 26.0, 0.0, 1.0));
  float screenR = clamp((radius * uProj[1][1]) / max(dist, 0.35), 0.004, 0.05);
  float aspect = uTexel.x / max(uTexel.y, 1e-6);

  float occ = 0.0;
  int Nsamp = int(uSamples);
  for (int i = 0; i < 10; i++) {
    if (i >= Nsamp) break;
    float fi = (float(i) + 0.5) / uSamples;
    float ang = float(i) * 2.3999632 + jitter;
    vec2 off = vec2(cos(ang) * aspect, sin(ang)) * (sqrt(fi) * screenR);
    vec2 suv = clamp(vUv + off, vec2(0.002), vec2(0.998));
    float sd = texture2D(tDepth, suv).r;
    if (sd >= 0.99985) continue;
    vec3 S = getViewPos(suv, sd);
    vec3 v = S - P;
    float len2 = dot(v, v);
    if (len2 < 1e-5) continue;
    float len = sqrt(len2);
    float ndv = dot(N, v / len) - 0.14;
    float falloff = smoothstep(radius * 2.1, radius * 0.18, len);
    occ += max(0.0, ndv) * falloff;
  }
  float ao = clamp(1.0 - (occ / max(uSamples, 1.0)) * uAoStrength, 0.25, 1.0);
  ao = mix(ao, 1.0, smoothstep(68.0, 150.0, dist));

  // Bóng tiếp xúc hướng nắng (Screen-Space Contact Shadow)
  float cShadow = 1.0;
  if (uContactOn > 0.5 && uSunOn > 0.05 && dist < 95.0) {
    float stepLen = mix(0.055, 0.22, clamp(dist / 42.0, 0.0, 1.0));
    float bias = mix(0.014, 0.085, clamp(dist / 42.0, 0.0, 1.0));
    float hit = 0.0;
    vec3 rayPos = P + N * (bias * 0.65);
    float jStep = 0.55 + 0.45 * ign(gl_FragCoord.xy + 19.3);
    for (int i = 1; i <= 4; i++) {
      vec3 sp = rayPos + uSunView * (stepLen * (float(i) - 0.35 + jStep * 0.35));
      vec4 sc = uProj * vec4(sp, 1.0);
      vec2 suv = (sc.xy / max(sc.w, 1e-4)) * 0.5 + 0.5;
      if (suv.x < 0.002 || suv.x > 0.998 || suv.y < 0.002 || suv.y > 0.998) break;
      float sd = texture2D(tDepth, suv).r;
      if (sd >= 0.99985) continue;
      float zSample = getViewPos(suv, sd).z;
      float dz = zSample - sp.z;
      if (dz > bias && dz < stepLen * 4.2) {
        hit = max(hit, smoothstep(stepLen * 4.2, bias, dz));
      }
    }
    float fade = smoothstep(92.0, 48.0, dist) * smoothstep(0.02, 0.22, dot(N, uSunView));
    cShadow = 1.0 - hit * 0.46 * uSunOn * fade;
  }

  gl_FragColor = vec4(ao, cShadow, 0.0, 1.0);
}`;

/** Bước 1b: Làm mịn AO + Contact Shadow có giữ cạnh theo độ sâu (nhanh, 5 điểm). */
const AO_BLUR_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tAo;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform vec2 uDir;

void main() {
  float d0 = texture2D(tDepth, vUv).r;
  vec2 c0 = texture2D(tAo, vUv).rg;
  if (d0 >= 0.99985) { gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
  vec2 sum = c0 * 0.34;
  float wSum = 0.34;
  for (int i = 1; i <= 2; i++) {
    vec2 off = uDir * uTexel * (float(i) * 1.65);
    float wt = i == 1 ? 0.23 : 0.10;
    vec2 u1 = clamp(vUv + off, vec2(0.002), vec2(0.998));
    vec2 u2 = clamp(vUv - off, vec2(0.002), vec2(0.998));
    float d1 = texture2D(tDepth, u1).r;
    float d2 = texture2D(tDepth, u2).r;
    float g1 = exp(-abs(d1 - d0) * 1500.0) * wt;
    float g2 = exp(-abs(d2 - d0) * 1500.0) * wt;
    sum += texture2D(tAo, u1).rg * g1 + texture2D(tAo, u2).rg * g2;
    wSum += g1 + g2;
  }
  vec2 res = sum / max(wSum, 1e-4);
  gl_FragColor = vec4(res.x, res.y, 0.0, 1.0);
}`;

/** Bước 2a: Lọc vùng sáng HDR thực (>1.35) cho Bloom (RGB) + mặt nạ bầu trời cho tia nắng God Rays (Alpha). */
const BRIGHT_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform vec2 uSunUv;
uniform float uSunVis;
uniform float uThreshold;

vec3 softBright(vec3 c) {
  float l = max(c.r, max(c.g, c.b));
  float knee = 0.35;
  float rq = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
  rq = (rq * rq) / (4.0 * knee + 1e-4);
  float gain = max(rq, l - uThreshold) / max(l, 1e-4);
  return min(c * gain, vec3(5.0));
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
  vec3 bloom = softBright(avg);

  float sky = 0.0;
  if (uSunVis > 0.01) {
    float d = texture2D(tDepth, vUv).r;
    float isSky = step(0.9997, d);
    float distSun = length((vUv - uSunUv) * vec2(1.45, 1.0));
    sky = isSky * smoothstep(0.54, 0.02, distSun) * uSunVis;
  }
  gl_FragColor = vec4(bloom, sky);
}`;

/** Bước 2b/2c: Làm mờ Bloom tách trục (RGB) kết hợp kéo tia nắng hướng tâm (Alpha). */
const BLUR_SHAFT_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec2 uDir;
uniform vec2 uSunUv;
uniform float uSunVis;
uniform float uRadialScale;

void main() {
  vec3 b = texture2D(tSrc, vUv).rgb * 0.227027;
  b += (texture2D(tSrc, vUv + uDir * uTexel * 1.3846).rgb + texture2D(tSrc, vUv - uDir * uTexel * 1.3846).rgb) * 0.316216;
  b += (texture2D(tSrc, vUv + uDir * uTexel * 3.2307).rgb + texture2D(tSrc, vUv - uDir * uTexel * 3.2307).rgb) * 0.070270;

  float shaft = 0.0;
  if (uSunVis > 0.01) {
    vec2 delta = (uSunUv - vUv) * (uRadialScale / 6.0);
    vec2 uv = vUv;
    float decay = 1.0, acc = 0.0, w = 0.0;
    for (int i = 0; i < 6; i++) {
      acc += texture2D(tSrc, clamp(uv, vec2(0.002), vec2(0.998))).a * decay;
      w += decay;
      uv += delta;
      decay *= 0.86;
    }
    shaft = acc / max(w, 1e-4);
  }
  gl_FragColor = vec4(b, shaft);
}`;

/** Bước 3: Tổng hợp cuối — 1 lần AgX Punchy (đã ở không gian sRGB, không bị double-gamma!) + Chỉnh màu GTA V + FXAA/CAS siêu nhanh. */
const COMPOSITE_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tAo;
uniform sampler2D tBloom;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uShaftStrength;
uniform vec3 uSunColor;
uniform float uDay;
uniform float uNight;
uniform float uUnderwater;
uniform float uAoEnable;
uniform float uSharpen;

// AgX Punchy (Khronos/Blender) — đầu ra đã là display-ready sRGB chuẩn, giữ màu tối sâu và nắng trong trẻo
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
vec3 agxPunchy(vec3 val) {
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
  // AgX Punchy look: bóng sâu chắc, trung tính giàu sức sống hơn
  vec3 lumaW = vec3(0.2126, 0.7152, 0.0722);
  float l = dot(val, lumaW);
  val = pow(val, vec3(1.16));
  val = mix(vec3(l), val, 1.18);
  return clamp(val, 0.0, 1.0);
}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float fastLuma(vec3 hdr) {
  float l = luma(max(hdr, vec3(0.0))) * uExposure;
  return l / (1.0 + l);
}

void main() {
  vec2 aoCs = texture2D(tAo, vUv).rg;
  vec4 blm = texture2D(tBloom, vUv);
  float dC = texture2D(tDepth, vUv).r;
  float isSky = step(0.9998, dC);

  vec3 hdrC = texture2D(tColor, vUv).rgb;
  vec3 hdrNW = texture2D(tColor, vUv + vec2(-uTexel.x,  uTexel.y)).rgb;
  vec3 hdrNE = texture2D(tColor, vUv + vec2( uTexel.x,  uTexel.y)).rgb;
  vec3 hdrSW = texture2D(tColor, vUv + vec2(-uTexel.x, -uTexel.y)).rgb;
  vec3 hdrSE = texture2D(tColor, vUv + vec2( uTexel.x, -uTexel.y)).rgb;

  // FXAA hướng cạnh chuẩn (dựa trên 4 góc chéo giúp làm mịn cầu tàu, dây câu và cành cây cực mượt) + CAS làm sắc vi mô
  float lC = fastLuma(hdrC), lNW = fastLuma(hdrNW), lNE = fastLuma(hdrNE), lSW = fastLuma(hdrSW), lSE = fastLuma(hdrSE);
  float lMin = min(lC, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lC, max(max(lNW, lNE), max(lSW, lSE)));
  float contrast = lMax - lMin;

  vec3 c = hdrC;
  if (contrast > 0.038) {
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * uTexel;
    vec3 rgbA = 0.5 * (texture2D(tColor, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tColor, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 rgbB = rgbA * 0.5 + 0.25 * (texture2D(tColor, vUv + dir * -0.5).rgb + texture2D(tColor, vUv + dir * 0.5).rgb);
    float lB = fastLuma(rgbB);
    c = (lB < lMin || lB > lMax) ? rgbA : rgbB;
  } else if (uSharpen > 0.01 && isSky < 0.5) {
    vec3 avg4 = (hdrNW + hdrNE + hdrSW + hdrSE) * 0.25;
    float sharpK = uSharpen * (1.0 - smoothstep(0.02, 0.038, contrast));
    c = max(vec3(0.0), c + (c - avg4) * sharpK);
  }

  // Áp dụng SSAO + Contact Shadow lên cảnh 3D (không chạm bầu trời)
  if (uAoEnable > 0.5 && isSky < 0.5) {
    float hi = smoothstep(0.75, 2.4, luma(c));
    float aoMix = mix(aoCs.x, 1.0, hi * 0.45);
    c *= aoMix * aoCs.y;
  }

  // Cộng Bloom HDR & Tia nắng xuyên tán cây
  c += blm.rgb * uBloomStrength;
  c += uSunColor * blm.a * uShaftStrength * (1.0 - uUnderwater);
  c *= uExposure;

  // Chuyển sang sRGB bằng AgX Punchy (1 lần duy nhất mỗi pixel!)
  vec3 col = agxPunchy(c);

  // Chỉnh màu điện ảnh kiểu GTA V: bóng râm xanh mát sâu, vùng nắng vàng ấm tự nhiên
  float l = luma(col);
  vec3 shadowTint = mix(vec3(0.94, 0.98, 1.05), vec3(0.90, 0.96, 1.08), uNight);
  vec3 hiTint = mix(vec3(1.04, 1.01, 0.95), vec3(0.94, 0.98, 1.05), uNight);
  col = clamp(col * mix(shadowTint, hiTint, smoothstep(0.10, 0.78, l)), 0.0, 1.0);

  if (uUnderwater > 0.5) {
    col *= vec3(0.80, 1.02, 1.08);
  }

  // Viền tối điện ảnh dịu nhẹ
  vec2 centered = vUv * 2.0 - 1.0;
  float vig = 1.0 - dot(centered, centered) * (uUnderwater > 0.5 ? 0.26 : 0.14);
  col *= clamp(vig, 0.70, 1.0);

  gl_FragColor = vec4(col, 1.0);
}`;

/** Pipeline hậu kỳ HDR gọn nhẹ: Depth SSAO + Contact Shadows + Bloom + Tia nắng God Rays + AgX Punchy + FXAA/CAS. */
export class PostPipeline {
  private sceneRT: THREE.WebGLRenderTarget;
  private aoRT1: THREE.WebGLRenderTarget;
  private aoRT2: THREE.WebGLRenderTarget;
  private bloomRT1: THREE.WebGLRenderTarget;
  private bloomRT2: THREE.WebGLRenderTarget;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;

  private aoMat: THREE.ShaderMaterial;
  private blurAoMat: THREE.ShaderMaterial;
  private brightMat: THREE.ShaderMaterial;
  private blurShaftMat: THREE.ShaderMaterial;
  private compMat: THREE.ShaderMaterial;

  private quality: GraphicsQuality = 'high';
  private w = 1280;
  private h = 720;
  private dpr = 1;
  private invProj = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();

  constructor(private renderer: THREE.WebGLRenderer) {
    const depth = new THREE.DepthTexture(64, 64, THREE.UnsignedIntType);
    depth.minFilter = THREE.NearestFilter;
    depth.magFilter = THREE.NearestFilter;

    this.sceneRT = new THREE.WebGLRenderTarget(64, 64, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthTexture: depth
    });
    const halfOpts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.aoRT1 = new THREE.WebGLRenderTarget(32, 32, halfOpts);
    this.aoRT2 = new THREE.WebGLRenderTarget(32, 32, halfOpts);
    this.bloomRT1 = new THREE.WebGLRenderTarget(16, 16, halfOpts);
    this.bloomRT2 = new THREE.WebGLRenderTarget(16, 16, halfOpts);

    this.aoMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: AO_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tDepth: { value: depth }, uInvProj: { value: this.invProj }, uProj: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) }, uSunView: { value: new THREE.Vector3(0, 1, 0) },
        uSunOn: { value: 1 }, uAoRadius: { value: 1.0 }, uAoStrength: { value: 1.55 }, uSamples: { value: 6 }, uContactOn: { value: 1 }
      }
    });
    this.blurAoMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: AO_BLUR_FS, depthTest: false, depthWrite: false,
      uniforms: { tAo: { value: this.aoRT1.texture }, tDepth: { value: depth }, uTexel: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) } }
    });
    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: BRIGHT_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.sceneRT.texture }, tDepth: { value: depth }, uTexel: { value: new THREE.Vector2() },
        uSunUv: { value: new THREE.Vector2(0.5, 0.5) }, uSunVis: { value: 0 }, uThreshold: { value: 1.38 }
      }
    });
    this.blurShaftMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: BLUR_SHAFT_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tSrc: { value: this.bloomRT1.texture }, uTexel: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) },
        uSunUv: { value: new THREE.Vector2(0.5, 0.5) }, uSunVis: { value: 0 }, uRadialScale: { value: 0.42 }
      }
    });
    this.compMat = new THREE.ShaderMaterial({
      vertexShader: FULL_VS, fragmentShader: COMPOSITE_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.sceneRT.texture }, tDepth: { value: depth }, tAo: { value: this.aoRT2.texture }, tBloom: { value: this.bloomRT1.texture },
        uTexel: { value: new THREE.Vector2() }, uExposure: { value: 1.0 }, uBloomStrength: { value: 0.22 }, uShaftStrength: { value: 0.22 },
        uSunColor: { value: new THREE.Color(0xffe0aa) }, uDay: { value: 1 }, uNight: { value: 0 }, uUnderwater: { value: 0 }, uAoEnable: { value: 1 }, uSharpen: { value: 0.42 }
      }
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  public setQuality(q: GraphicsQuality) {
    this.quality = q;
    this.aoMat.uniforms.uSamples.value = q === 'ultra' ? 10 : 6;
    this.aoMat.uniforms.uAoStrength.value = q === 'ultra' ? 1.65 : 1.55;
    this.aoMat.uniforms.uContactOn.value = q === 'medium' ? 0 : 1;
    this.compMat.uniforms.uAoEnable.value = q === 'medium' ? 0 : 1;
    this.compMat.uniforms.uBloomStrength.value = q === 'ultra' ? 0.26 : q === 'high' ? 0.21 : 0.14;
    this.compMat.uniforms.uShaftStrength.value = q === 'ultra' ? 0.26 : q === 'high' ? 0.20 : 0.0;
    this.compMat.uniforms.uSharpen.value = q === 'ultra' ? 0.48 : q === 'high' ? 0.40 : 0.25;
    this.resize(this.w, this.h, this.dpr);
  }

  public resize(cssW: number, cssH: number, dpr: number) {
    this.w = cssW; this.h = cssH; this.dpr = dpr;
    const rw = Math.max(64, Math.round(cssW * dpr));
    const rh = Math.max(64, Math.round(cssH * dpr));
    const aoScale = this.quality === 'ultra' ? 0.55 : 0.42;
    const aw = Math.max(32, Math.round(rw * aoScale));
    const ah = Math.max(32, Math.round(rh * aoScale));
    const bw = Math.max(32, Math.round(rw * 0.25));
    const bh = Math.max(32, Math.round(rh * 0.25));

    this.sceneRT.setSize(rw, rh);
    this.aoRT1.setSize(aw, ah);
    this.aoRT2.setSize(aw, ah);
    this.bloomRT1.setSize(bw, bh);
    this.bloomRT2.setSize(bw, bh);

    (this.aoMat.uniforms.uTexel.value as THREE.Vector2).set(1 / aw, 1 / ah);
    (this.blurAoMat.uniforms.uTexel.value as THREE.Vector2).set(1 / aw, 1 / ah);
    (this.brightMat.uniforms.uTexel.value as THREE.Vector2).set(1 / rw, 1 / rh);
    (this.blurShaftMat.uniforms.uTexel.value as THREE.Vector2).set(1 / bw, 1 / bh);
    (this.compMat.uniforms.uTexel.value as THREE.Vector2).set(1 / rw, 1 / rh);
  }

  public render(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    env: { sunDir: THREE.Vector3; sunColor: THREE.Color; day01: number; night01: number; exposure: number; cloud01: number }
  ) {
    const r = this.renderer;
    const oldTM = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);

    camera.getWorldDirection(this.tmpDir);
    const sunDot = this.tmpDir.dot(env.sunDir);
    const sunVis = this.quality === 'medium'
      ? 0
      : THREE.MathUtils.smoothstep(sunDot, 0.14, 0.74) * env.day01 * (1 - env.cloud01 * 0.65) * (camera.position.y > 0.02 ? 1 : 0);
    this.tmpV.copy(camera.position).addScaledVector(env.sunDir, 500).project(camera);
    const sunUvX = this.tmpV.x * 0.5 + 0.5;
    const sunUvY = this.tmpV.y * 0.5 + 0.5;

    if (this.quality !== 'medium') {
      this.invProj.copy(camera.projectionMatrixInverse);
      (this.aoMat.uniforms.uProj.value as THREE.Matrix4).copy(camera.projectionMatrix);
      (this.aoMat.uniforms.uSunView.value as THREE.Vector3)
        .copy(env.sunDir)
        .transformDirection(camera.matrixWorldInverse)
        .normalize();
      this.aoMat.uniforms.uSunOn.value = env.day01 * (1 - env.cloud01 * 0.55);

      this.quad.material = this.aoMat;
      r.setRenderTarget(this.aoRT1);
      r.render(this.quadScene, this.quadCam);

      this.blurAoMat.uniforms.tAo.value = this.aoRT1.texture;
      (this.blurAoMat.uniforms.uDir.value as THREE.Vector2).set(1, 0);
      this.quad.material = this.blurAoMat;
      r.setRenderTarget(this.aoRT2);
      r.render(this.quadScene, this.quadCam);

      this.blurAoMat.uniforms.tAo.value = this.aoRT2.texture;
      (this.blurAoMat.uniforms.uDir.value as THREE.Vector2).set(0, 1);
      r.setRenderTarget(this.aoRT1);
      r.render(this.quadScene, this.quadCam);
      this.compMat.uniforms.tAo.value = this.aoRT1.texture;
    }

    (this.brightMat.uniforms.uSunUv.value as THREE.Vector2).set(sunUvX, sunUvY);
    this.brightMat.uniforms.uSunVis.value = sunVis;
    this.quad.material = this.brightMat;
    r.setRenderTarget(this.bloomRT1);
    r.render(this.quadScene, this.quadCam);

    (this.blurShaftMat.uniforms.uSunUv.value as THREE.Vector2).set(sunUvX, sunUvY);
    this.blurShaftMat.uniforms.uSunVis.value = sunVis;
    this.blurShaftMat.uniforms.tSrc.value = this.bloomRT1.texture;
    (this.blurShaftMat.uniforms.uDir.value as THREE.Vector2).set(1, 0);
    this.blurShaftMat.uniforms.uRadialScale.value = 0.40;
    this.quad.material = this.blurShaftMat;
    r.setRenderTarget(this.bloomRT2);
    r.render(this.quadScene, this.quadCam);

    this.blurShaftMat.uniforms.tSrc.value = this.bloomRT2.texture;
    (this.blurShaftMat.uniforms.uDir.value as THREE.Vector2).set(0, 1);
    this.blurShaftMat.uniforms.uRadialScale.value = 0.22;
    r.setRenderTarget(this.bloomRT1);
    r.render(this.quadScene, this.quadCam);

    this.compMat.uniforms.uExposure.value = env.exposure;
    this.compMat.uniforms.uDay.value = env.day01;
    this.compMat.uniforms.uNight.value = env.night01;
    this.compMat.uniforms.uUnderwater.value = camera.position.y < 0 ? 1 : 0;
    (this.compMat.uniforms.uSunColor.value as THREE.Color).copy(env.sunColor).lerp(new THREE.Color(0xffb45c), 0.35);

    this.quad.material = this.compMat;
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
    r.toneMapping = oldTM;
  }

  public dispose() {
    this.sceneRT.depthTexture?.dispose();
    this.sceneRT.dispose();
    this.aoRT1.dispose(); this.aoRT2.dispose();
    this.bloomRT1.dispose(); this.bloomRT2.dispose();
    this.aoMat.dispose(); this.blurAoMat.dispose(); this.brightMat.dispose(); this.blurShaftMat.dispose(); this.compMat.dispose();
    this.quad.geometry.dispose();
  }
}
