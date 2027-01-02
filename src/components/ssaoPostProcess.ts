import * as THREE from 'three';

export type RenderQualityMode = 'ultra' | 'balanced';

export interface SsaoPipeline {
  resize: (width: number, height: number, pixelRatio: number) => void;
  setQuality: (mode: RenderQualityMode) => void;
  getQuality: () => RenderQualityMode;
  render: (scene: THREE.Scene, camera: THREE.PerspectiveCamera, nightMix?: number) => void;
  dispose: () => void;
}

/**
 * Photorealistic WebGL2 Half-Res 3-Ring HBAO/SSAO + Bilateral Denoise + Bloom + CAS + ACES Pipeline.
 *
 * Performance & Quality Architecture (Three.js r188 compatible, zero external postprocessing deps):
 * - Pass 1 (Full-Res): HDR HalfFloat scene color + 32-bit hardware DepthTexture (`samples: 0`).
 * - Pass 2 (Half-Res): 16-tap (Ultra) / 8-tap (Balanced) 3-ring Normal-Oriented HBAO/GTAO
 *   storing `(ao, linearDepth)` -> 2.5x fewer depth reads than full-res 10-tap while capturing
 *   micro stud crevices, mid brick corners, AND wide floor-grounding contact shadows!
 * - Pass 3 (Half-Res): Separable edge-preserving cross-bilateral blur (H then V) keyed on linear
 *   depth -> velvety, grain-free ray-traced-style AO with zero silhouette halos.
 * - Pass 4 (Quarter-Res): High-threshold soft-knee bright-pass + separable 9-tap Gaussian bloom
 *   (keeps bright banner/stage signage razor crisp with zero ghosted text).
 * - Pass 5 (Full-Res): Sub-pixel FXAA + Contrast-Adaptive Sharpening + depth-aware AO upsample
 *   with multi-bounce tint + aerial depth haze + Golden-Hour/Night grading + Stephen Hill ACES
 *   Filmic tone mapping + exact IEC 61966-2-1 linear->sRGB + IGN dithering (zero sky banding).
 */
export function createSsaoPipeline(
  renderer: THREE.WebGLRenderer,
  initWidth: number,
  initHeight: number,
  initPixelRatio: number,
  initialQuality: RenderQualityMode = 'ultra',
): SsaoPipeline {
  let qualityMode: RenderQualityMode = initialQuality;

  const initBuf = new THREE.Vector2();
  renderer.getDrawingBufferSize(initBuf);
  const w = Math.max(2, initBuf.x || Math.floor(initWidth * initPixelRatio));
  const h = Math.max(2, initBuf.y || Math.floor(initHeight * initPixelRatio));

  const depthTexture = new THREE.DepthTexture(w, h);
  depthTexture.type = THREE.UnsignedIntType;
  depthTexture.minFilter = THREE.NearestFilter;
  depthTexture.magFilter = THREE.NearestFilter;

  // CRITICAL: samples MUST be 0 so WebGL2 writes real hardware depth into depthTexture!
  const target = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    depthTexture,
    samples: 0,
  });

  // Half-res ping-pong targets for fast, noise-free HBAO + bilateral denoise: (R = AO, G = viewDist)
  const aoW = Math.max(2, Math.floor(w * 0.5));
  const aoH = Math.max(2, Math.floor(h * 0.5));
  const aoOpts: THREE.RenderTargetOptions = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    samples: 0,
  };
  const aoTargetA = new THREE.WebGLRenderTarget(aoW, aoH, aoOpts);
  const aoTargetB = new THREE.WebGLRenderTarget(aoW, aoH, aoOpts);

  // Quarter-res ping-pong targets for silky separable Gaussian bloom (zero discrete ghost copies)
  const bloomW = Math.max(2, Math.floor(w * 0.25));
  const bloomH = Math.max(2, Math.floor(h * 0.25));
  const bloomOpts: THREE.RenderTargetOptions = {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    samples: 0,
  };
  const bloomTargetA = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);
  const bloomTargetB = new THREE.WebGLRenderTarget(bloomW, bloomH, bloomOpts);

  const postScene = new THREE.Scene();
  const aoGenScene = new THREE.Scene();
  const aoBlurScene = new THREE.Scene();
  const bloomExtractScene = new THREE.Scene();
  const bloomBlurScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const sharedVert = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  // Pass 2: Half-Resolution 3-Ring Normal-Oriented HBAO/GTAO Generator
  const aoUniforms = {
    tDepth: { value: depthTexture },
    uResolution: { value: new THREE.Vector2(w, h) },
    uAoResolution: { value: new THREE.Vector2(aoW, aoH) },
    uProjParams: { value: new THREE.Vector4(1, 1, -1, 1) },
    uNightMix: { value: 0.0 },
    uAoStrength: { value: 1.02 },
    uUltraQuality: { value: initialQuality === 'ultra' ? 1.0 : 0.0 },
  };
  const aoGenMat = new THREE.ShaderMaterial({
    uniforms: aoUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: sharedVert,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDepth;
      uniform vec2 uResolution;
      uniform vec2 uAoResolution;
      uniform vec4 uProjParams;
      uniform float uNightMix;
      uniform float uAoStrength;
      uniform float uUltraQuality;
      varying vec2 vUv;

      vec3 getViewPosFromDepth(vec2 uv, float rawDepth) {
        float zNdc = rawDepth * 2.0 - 1.0;
        float viewZ = uProjParams.w / (zNdc + uProjParams.z);
        vec2 ndc = uv * 2.0 - 1.0;
        return vec3(ndc * (-viewZ) * uProjParams.xy, viewZ);
      }

      vec3 getViewPos(vec2 uv) {
        return getViewPosFromDepth(uv, texture2D(tDepth, uv).x);
      }

      // Edge-safe geometric normal reconstruction from minimum depth delta neighbors
      vec3 getReconstructedNormal(vec2 uv, vec2 texel, vec3 vPosC) {
        vec2 uvL = clamp(uv - vec2(texel.x, 0.0), vec2(0.001), vec2(0.999));
        vec2 uvR = clamp(uv + vec2(texel.x, 0.0), vec2(0.001), vec2(0.999));
        vec2 uvD = clamp(uv - vec2(0.0, texel.y), vec2(0.001), vec2(0.999));
        vec2 uvU = clamp(uv + vec2(0.0, texel.y), vec2(0.001), vec2(0.999));

        vec3 dL = vPosC - getViewPos(uvL);
        vec3 dR = getViewPos(uvR) - vPosC;
        vec3 dD = vPosC - getViewPos(uvD);
        vec3 dU = getViewPos(uvU) - vPosC;

        vec3 dx = (abs(dL.z) < abs(dR.z)) ? dL : dR;
        vec3 dy = (abs(dD.z) < abs(dU.z)) ? dD : dU;

        vec3 cr = cross(dx, dy);
        float lenSq = dot(cr, cr);
        if (lenSq < 1e-10) return vec3(0.0, 0.0, 1.0);
        return cr * inversesqrt(lenSq);
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(2.0));
        vec2 fragUv = clamp(vUv, vec2(0.001), vec2(0.999));
        float rawDepth = texture2D(tDepth, fragUv).x;

        if (rawDepth >= 0.9985) {
          gl_FragColor = vec4(1.0, 290.0, 0.0, 1.0);
          return;
        }

        vec3 vPos = getViewPosFromDepth(fragUv, rawDepth);
        float dist = max(-vPos.z, 0.45);

        if (dist >= 104.0) {
          gl_FragColor = vec4(1.0, dist, 0.0, 1.0);
          return;
        }

        vec3 vNorm = getReconstructedNormal(fragUv, texel, vPos);

        // Interleaved gradient noise rotation on half-res pixel grid
        vec2 aoPixel = fragUv * uAoResolution;
        float noise = fract(52.9829189 * fract(dot(floor(aoPixel), vec2(0.06711056, 0.00583715))));
        float baseAngle = noise * 6.2831853;
        vec2 rotDir = vec2(cos(baseAngle), sin(baseAngle));
        // Golden angle (2.3999632 rad) rotation matrix (zero per-tap sin/cos)
        const mat2 goldenRot = mat2(-0.73736888, 0.67549029, -0.67549029, -0.73736888);

        // 3 physical occlusion scales in screen pixels:
        //  Ring 0: tight micro stud/bevel crevice AO
        //  Ring 1: medium brick/furniture/character corner AO
        //  Ring 2: wide architectural wall-to-floor grounding contact AO
        float rTightPx = clamp(120.0 / dist, 2.5, 10.5);
        float rMidPx   = clamp(310.0 / dist, 5.5, 22.0);
        float rWidePx  = clamp(680.0 / dist, 10.0, 38.0);

        float occ = 0.0;
        float sampleCount = (uUltraQuality > 0.5) ? 16.0 : 8.0;

        for (int i = 0; i < 16; i++) {
          if (uUltraQuality <= 0.5 && i >= 8) break;

          int ring = 0;
          float tLocal = 0.0;
          if (uUltraQuality > 0.5) {
            if (i < 5) {
              ring = 0;
              tLocal = (float(i) + 0.5) * 0.2;
            } else if (i < 11) {
              ring = 1;
              tLocal = (float(i - 5) + 0.5) * (1.0 / 6.0);
            } else {
              ring = 2;
              tLocal = (float(i - 11) + 0.5) * 0.2;
            }
          } else {
            if (i < 4) {
              ring = 0;
              tLocal = (float(i) + 0.5) * 0.25;
            } else {
              ring = 2;
              tLocal = (float(i - 4) + 0.5) * 0.25;
            }
          }

          float radiusPx = (ring == 0)
            ? mix(0.45, 1.0, sqrt(tLocal)) * rTightPx
            : (ring == 1)
              ? mix(0.35, 1.0, sqrt(tLocal)) * rMidPx
              : mix(0.40, 1.0, sqrt(tLocal)) * rWidePx;

          rotDir = goldenRot * rotDir;
          vec2 sampleUv = clamp(fragUv + rotDir * radiusPx * texel, vec2(0.002), vec2(0.998));

          float sDepth = texture2D(tDepth, sampleUv).x;
          if (sDepth >= 0.9992) continue;

          vec3 sPos = getViewPosFromDepth(sampleUv, sDepth);
          vec3 diff = sPos - vPos;
          float lenSq = dot(diff, diff);

          float maxWorldDist = (ring == 0) ? 0.62 : (ring == 1) ? 1.85 : 3.9;
          if (lenSq >= maxWorldDist * maxWorldDist || lenSq < 1e-6) continue;

          float invLen = inversesqrt(lenSq);
          float len = lenSq * invLen;
          float nDotD = dot(vNorm, diff) * invLen;
          float bias = (ring == 0) ? 0.16 : (ring == 1) ? 0.20 : 0.24;

          if (nDotD > bias) {
            float rangeFade = 1.0 - smoothstep(maxWorldDist * 0.22, maxWorldDist, len);
            float horizon = (nDotD - bias) / (1.0 - bias);
            // Contact thickening on tight micro-crevices + gentle wide floor grounding
            float ringWeight = (ring == 0) ? 1.25 : (ring == 1) ? 1.05 : 0.85;
            occ += horizon * rangeFade * ringWeight;
          }
        }

        occ *= (1.0 / sampleCount);
        float distFade = 1.0 - smoothstep(74.0, 108.0, dist);
        float strength = mix(uAoStrength, uAoStrength * 0.80, uNightMix) * distFade;
        float ao = clamp(1.0 - pow(max(occ * strength * 2.45, 0.0), 1.08), 0.28, 1.0);

        gl_FragColor = vec4(ao, dist, 0.0, 1.0);
      }
    `,
  });

  // Pass 3: Edge-Preserving Separable Cross-Bilateral Depth Blur (smooth flats, razor-sharp edges!)
  const aoBlurUniforms = {
    tAo: { value: aoTargetA.texture },
    uDirection: { value: new THREE.Vector2(1 / aoW, 0) },
  };
  const aoBlurMat = new THREE.ShaderMaterial({
    uniforms: aoBlurUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: sharedVert,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAo;
      uniform vec2 uDirection;
      varying vec2 vUv;

      void main() {
        vec2 center = texture2D(tAo, vUv).rg;
        float aoSum = center.r * 0.26;
        float wSum = 0.26;
        float cDist = center.g;
        // Relative depth threshold prevents bleeding AO across foreground->background silhouettes
        float depthSigma = max(0.28, cDist * 0.045);

        const float spatialW[3] = float[3](0.20, 0.12, 0.05);
        for (int i = 1; i <= 3; i++) {
          vec2 off = uDirection * float(i);
          float sw = spatialW[i - 1];

          vec2 sPos = texture2D(tAo, clamp(vUv + off, 0.002, 0.998)).rg;
          float dwPos = exp(-abs(sPos.g - cDist) / depthSigma);
          float wp = sw * dwPos;
          aoSum += sPos.r * wp;
          wSum += wp;

          vec2 sNeg = texture2D(tAo, clamp(vUv - off, 0.002, 0.998)).rg;
          float dwNeg = exp(-abs(sNeg.g - cDist) / depthSigma);
          float wn = sw * dwNeg;
          aoSum += sNeg.r * wn;
          wSum += wn;
        }

        gl_FragColor = vec4(aoSum / max(wSum, 1e-4), cDist, 0.0, 1.0);
      }
    `,
  });

  // Pass 4a: Quarter-res 4-tap box downsample + soft-knee bright-pass extraction
  const brightUniforms = {
    tInput: { value: target.texture },
    uSrcTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
    uNightMix: { value: 0.0 },
  };
  const brightPassMat = new THREE.ShaderMaterial({
    uniforms: brightUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: sharedVert,
    fragmentShader: /* glsl */ `
      uniform sampler2D tInput;
      uniform vec2 uSrcTexel;
      uniform float uNightMix;
      varying vec2 vUv;

      vec3 extractBright(vec3 c, float thresh, float knee) {
        float lum = max(c.r, max(c.g, c.b));
        float soft = clamp(lum - thresh + knee, 0.0, 2.0 * knee);
        soft = (soft * soft) / max(4.0 * knee, 1e-4);
        float contrib = max(soft, lum - thresh) / max(lum, 1e-4);
        return max(c * max(contrib, 0.0), vec3(0.0));
      }

      void main() {
        vec2 o = uSrcTexel;
        vec3 c = 0.25 * (
          texture2D(tInput, clamp(vUv + vec2(-o.x, -o.y), 0.001, 0.999)).rgb +
          texture2D(tInput, clamp(vUv + vec2( o.x, -o.y), 0.001, 0.999)).rgb +
          texture2D(tInput, clamp(vUv + vec2(-o.x,  o.y), 0.001, 0.999)).rgb +
          texture2D(tInput, clamp(vUv + vec2( o.x,  o.y), 0.001, 0.999)).rgb
        );
        // High threshold prevents bright white banner/sign text from entering bloom & ghosting
        float thresh = mix(1.72, 1.22, uNightMix);
        gl_FragColor = vec4(extractBright(c, thresh, 0.34), 1.0);
      }
    `,
  });

  // Pass 4b/4c: Separable 9-tap Gaussian blur (silky smooth glow, impossible to ghost text)
  const blurUniforms = {
    tInput: { value: bloomTargetA.texture },
    uDirection: { value: new THREE.Vector2(1 / bloomW, 0) },
  };
  const blurMat = new THREE.ShaderMaterial({
    uniforms: blurUniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: sharedVert,
    fragmentShader: /* glsl */ `
      uniform sampler2D tInput;
      uniform vec2 uDirection;
      varying vec2 vUv;

      void main() {
        vec3 sum = texture2D(tInput, vUv).rgb * 0.227027027;
        vec2 d1 = uDirection * 1.384615385;
        vec2 d2 = uDirection * 3.230769231;
        sum += texture2D(tInput, clamp(vUv + d1, 0.002, 0.998)).rgb * 0.316216216;
        sum += texture2D(tInput, clamp(vUv - d1, 0.002, 0.998)).rgb * 0.316216216;
        sum += texture2D(tInput, clamp(vUv + d2, 0.002, 0.998)).rgb * 0.070270270;
        sum += texture2D(tInput, clamp(vUv - d2, 0.002, 0.998)).rgb * 0.070270270;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });

  // Pass 5: Full-Res Photorealistic Composite (FXAA + CAS Sharpen + Bilateral AO + Bloom + Aerial Haze + ACES + sRGB + Dither)
  const uniforms = {
    tDiffuse: { value: target.texture },
    tDepth: { value: depthTexture },
    tAo: { value: aoTargetA.texture },
    tBloom: { value: bloomTargetA.texture },
    uResolution: { value: new THREE.Vector2(w, h) },
    uAoResolution: { value: new THREE.Vector2(aoW, aoH) },
    uProjParams: { value: new THREE.Vector4(1, 1, -1, 1) },
    uExposure: { value: 1.0 },
    uNightMix: { value: 0.0 },
    uUltraQuality: { value: initialQuality === 'ultra' ? 1.0 : 0.0 },
  };

  const postMat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: sharedVert,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform sampler2D tAo;
      uniform sampler2D tBloom;
      uniform vec2 uResolution;
      uniform vec2 uAoResolution;
      uniform vec4 uProjParams;
      uniform float uExposure;
      uniform float uNightMix;
      uniform float uUltraQuality;
      varying vec2 vUv;

      float getLinearDist(float rawDepth) {
        float zNdc = rawDepth * 2.0 - 1.0;
        float viewZ = uProjParams.w / (zNdc + uProjParams.z);
        return max(-viewZ, 0.45);
      }

      float getLuma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      // Clean sub-pixel FXAA smoothing (eliminates jagged edges with samples=0)
      vec3 sampleFxaa(vec2 uv, vec2 texel) {
        vec3 rgbM = texture2D(tDiffuse, uv).rgb;
        vec3 rgbNW = texture2D(tDiffuse, clamp(uv + vec2(-1.0, -1.0) * texel, 0.001, 0.999)).rgb;
        vec3 rgbNE = texture2D(tDiffuse, clamp(uv + vec2( 1.0, -1.0) * texel, 0.001, 0.999)).rgb;
        vec3 rgbSW = texture2D(tDiffuse, clamp(uv + vec2(-1.0,  1.0) * texel, 0.001, 0.999)).rgb;
        vec3 rgbSE = texture2D(tDiffuse, clamp(uv + vec2( 1.0,  1.0) * texel, 0.001, 0.999)).rgb;

        float lumaM  = getLuma(rgbM);
        float lumaNW = getLuma(rgbNW);
        float lumaNE = getLuma(rgbNE);
        float lumaSW = getLuma(rgbSW);
        float lumaSE = getLuma(rgbSE);

        float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
        float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
        float lumaRange = lumaMax - lumaMin;

        if (lumaRange < max(0.032, lumaMax * 0.075)) {
          return rgbM;
        }

        vec2 dir;
        dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
        dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-2.0), vec2(2.0)) * texel;

        vec3 rgbA = 0.5 * (
          texture2D(tDiffuse, clamp(uv + dir * (1.0 / 3.0 - 0.5), 0.001, 0.999)).rgb +
          texture2D(tDiffuse, clamp(uv + dir * (2.0 / 3.0 - 0.5), 0.001, 0.999)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tDiffuse, clamp(uv + dir * -0.5, 0.001, 0.999)).rgb +
          texture2D(tDiffuse, clamp(uv + dir *  0.5, 0.001, 0.999)).rgb
        );

        float lumaB = getLuma(rgbB);
        return (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
      }

      // Edge-aware bilateral upsample from half-res AO buffer (zero halos across foreground edges!)
      float sampleBilateralAo(vec2 uv, float cDist) {
        if (uUltraQuality <= 0.5) {
          return texture2D(tAo, uv).r;
        }
        vec2 aoTexel = 1.0 / max(uAoResolution, vec2(2.0));
        float sigma = max(0.32, cDist * 0.05);
        vec2 cAo = texture2D(tAo, uv).rg;
        float sum = cAo.r * 0.40;
        float wSum = 0.40;

        vec2 offsets[4];
        offsets[0] = vec2( aoTexel.x,  0.0);
        offsets[1] = vec2(-aoTexel.x,  0.0);
        offsets[2] = vec2( 0.0,  aoTexel.y);
        offsets[3] = vec2( 0.0, -aoTexel.y);

        for (int i = 0; i < 4; i++) {
          vec2 s = texture2D(tAo, clamp(uv + offsets[i], 0.002, 0.998)).rg;
          float dw = exp(-abs(s.g - cDist) / sigma) * 0.15;
          sum += s.r * dw;
          wSum += dw;
        }
        return sum / max(wSum, 1e-4);
      }

      // Subtle Contrast-Adaptive Sharpening for razor-crisp banners, faces & normal detail
      vec3 applyCrispSharpen(vec3 center, vec2 uv, vec2 texel, float strength) {
        vec3 n = texture2D(tDiffuse, clamp(uv + vec2(0.0,  texel.y), 0.001, 0.999)).rgb;
        vec3 s = texture2D(tDiffuse, clamp(uv - vec2(0.0,  texel.y), 0.001, 0.999)).rgb;
        vec3 e = texture2D(tDiffuse, clamp(uv + vec2(texel.x,  0.0), 0.001, 0.999)).rgb;
        vec3 w = texture2D(tDiffuse, clamp(uv - vec2(texel.x,  0.0), 0.001, 0.999)).rgb;
        vec3 avg = (n + s + e + w) * 0.25;
        vec3 detail = center - avg;
        float lumMax = max(getLuma(center), max(max(getLuma(n), getLuma(s)), max(getLuma(e), getLuma(w))));
        float lumMin = min(getLuma(center), min(min(getLuma(n), getLuma(s)), min(getLuma(e), getLuma(w))));
        // Suppress ringing on already high-contrast edges
        float adaptive = clamp(1.0 - (lumMax - lumMin) * 1.4, 0.15, 1.0);
        return max(center + detail * strength * adaptive, vec3(0.0));
      }

      // Stephen Hill RRT+ODT ACES Filmic Tone Mapping (cleaner highlight rolloff & color purity)
      vec3 acesFitted(vec3 color) {
        const mat3 ACESInput = mat3(
          0.59719, 0.07600, 0.02840,
          0.35458, 0.90834, 0.13383,
          0.04823, 0.01566, 0.83777
        );
        const mat3 ACESOutput = mat3(
           1.60475, -0.10208, -0.00327,
          -0.53108,  1.10813, -0.07276,
          -0.07367, -0.00605,  1.07602
        );
        vec3 v = ACESInput * color;
        vec3 a = v * (v + 0.0245786) - 0.000090537;
        vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
        return clamp(ACESOutput * (a / b), 0.0, 1.0);
      }

      // Exact IEC 61966-2-1 Linear -> sRGB transfer curve
      vec3 linearToSrgbExact(vec3 lin) {
        vec3 c = max(lin, vec3(0.0));
        vec3 lo = c * 12.92;
        vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
        return mix(lo, hi, step(vec3(0.0031308), c));
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(2.0));
        vec2 fragUv = clamp(gl_FragCoord.xy * texel, vec2(0.0005), vec2(0.9995));
        float rawDepth = texture2D(tDepth, fragUv).x;
        float dist = rawDepth < 0.9992 ? getLinearDist(rawDepth) : 290.0;

        // 1. Sub-pixel FXAA + ultra-subtle CAS sharpening (prevents fullscreen motion shimmer)
        vec3 color = sampleFxaa(fragUv, texel);
        if (uUltraQuality > 0.5 && rawDepth < 0.9985) {
          color = applyCrispSharpen(color, fragUv, texel, 0.06);
        }

        // 2. Photorealistic multi-bounce tinted Ambient Occlusion (bilateral upsample)
        float ao = rawDepth < 0.9992 ? sampleBilateralAo(fragUv, dist) : 1.0;
        vec3 aoBounceTint = mix(vec3(0.62, 0.69, 0.90), vec3(0.68, 0.72, 0.96), uNightMix);
        // Subtle physically-inspired multi-bounce approximation: dark albedo stays tinted, bright stays airy
        vec3 aoFactor = mix(aoBounceTint * 0.52, vec3(1.0), ao);
        color *= aoFactor;

        // 3. Subtle photographic aerial perspective depth haze (adds real architectural scale)
        if (rawDepth < 0.9992) {
          float haze = smoothstep(52.0, 185.0, dist) * mix(0.09, 0.16, uNightMix);
          vec3 hazeCol = mix(vec3(0.76, 0.85, 0.90), vec3(0.05, 0.06, 0.17), uNightMix);
          color = mix(color, hazeCol, haze);
        }

        // 4. Silky quarter-res separable Gaussian bloom (zero ghosting on bright text/banners)
        vec3 glow = texture2D(tBloom, fragUv).rgb;
        vec3 bloomTint = mix(vec3(1.06, 0.96, 0.84), vec3(1.0, 0.98, 1.08), uNightMix);
        float bloomWeight = mix(0.14, 0.36, uNightMix);
        color += glow * bloomTint * bloomWeight;

        // 5. Cinematic Golden-Hour ("Sore") & Istora Night Split-Toning + subtle vibrance
        float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
        float hiMask = smoothstep(0.30, 1.08, luma);
        float shMask = 1.0 - smoothstep(0.04, 0.52, luma);
        vec3 soreGrade = color * mix(vec3(1.0), vec3(1.045, 0.992, 0.93), hiMask)
                       + vec3(0.006, 0.007, 0.018) * shMask;
        vec3 nightGrade = color * mix(vec3(1.0), vec3(0.98, 1.01, 1.06), hiMask)
                        + vec3(0.006, 0.005, 0.024) * shMask;
        color = mix(soreGrade, nightGrade, uNightMix);

        // 6. Subtle optical lens vignette
        vec2 centered = fragUv - 0.5;
        float vig = 1.0 - dot(centered, centered) * mix(0.16, 0.32, uNightMix);
        color *= clamp(vig, 0.72, 1.0);

        // 7. Stephen Hill ACES Filmic tone mapping + gentle filmic vibrance + exact sRGB transfer
        color = acesFitted(color * uExposure * 1.06);
        float postLuma = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color = clamp(mix(vec3(postLuma), color, mix(1.05, 1.08, uNightMix)), 0.0, 1.0);
        color = mix(color, smoothstep(0.0, 1.0, color), 0.10);
        color = linearToSrgbExact(color);

        // 8. Interleaved gradient noise output dithering (+/- 0.5/255 eliminates 8-bit sky banding!)
        float dither = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        color = clamp(color + dither, 0.0, 1.0);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  postScene.add(new THREE.Mesh(quadGeo, postMat));
  aoGenScene.add(new THREE.Mesh(quadGeo, aoGenMat));
  aoBlurScene.add(new THREE.Mesh(quadGeo, aoBlurMat));
  bloomExtractScene.add(new THREE.Mesh(quadGeo, brightPassMat));
  bloomBlurScene.add(new THREE.Mesh(quadGeo, blurMat));

  const _drawSize = new THREE.Vector2();

  const syncTargetSizes = (rw: number, rh: number) => {
    if (target.width !== rw || target.height !== rh) {
      target.setSize(rw, rh);
    }
    const aw = Math.max(2, Math.floor(rw * 0.5));
    const ah = Math.max(2, Math.floor(rh * 0.5));
    if (aoTargetA.width !== aw || aoTargetA.height !== ah) {
      aoTargetA.setSize(aw, ah);
      aoTargetB.setSize(aw, ah);
    }
    const bw = Math.max(2, Math.floor(rw * 0.25));
    const bh = Math.max(2, Math.floor(rh * 0.25));
    if (bloomTargetA.width !== bw || bloomTargetA.height !== bh) {
      bloomTargetA.setSize(bw, bh);
      bloomTargetB.setSize(bw, bh);
    }
    uniforms.uResolution.value.set(rw, rh);
    uniforms.uAoResolution.value.set(aw, ah);
    aoUniforms.uResolution.value.set(rw, rh);
    aoUniforms.uAoResolution.value.set(aw, ah);
    brightUniforms.uSrcTexel.value.set(1 / rw, 1 / rh);
  };

  return {
    resize(width: number, height: number, pixelRatio: number) {
      renderer.getDrawingBufferSize(_drawSize);
      const rw = Math.max(2, _drawSize.x || Math.floor(width * pixelRatio));
      const rh = Math.max(2, _drawSize.y || Math.floor(height * pixelRatio));
      syncTargetSizes(rw, rh);
    },
    setQuality(mode: RenderQualityMode) {
      if (qualityMode === mode) return;
      qualityMode = mode;
      const ultraVal = mode === 'ultra' ? 1.0 : 0.0;
      aoUniforms.uUltraQuality.value = ultraVal;
      uniforms.uUltraQuality.value = ultraVal;
    },
    getQuality() {
      return qualityMode;
    },
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, nightMix = 0) {
      renderer.getDrawingBufferSize(_drawSize);
      const rw = Math.max(2, _drawSize.x);
      const rh = Math.max(2, _drawSize.y);
      syncTargetSizes(rw, rh);

      const pm = camera.projectionMatrix.elements;
      const p00Inv = pm[0] !== 0 ? 1.0 / pm[0] : 1.0;
      const p11Inv = pm[5] !== 0 ? 1.0 / pm[5] : 1.0;
      aoUniforms.uProjParams.value.set(p00Inv, p11Inv, pm[10], -pm[14]);
      uniforms.uProjParams.value.set(p00Inv, p11Inv, pm[10], -pm[14]);
      aoUniforms.uNightMix.value = nightMix;
      uniforms.uExposure.value = renderer.toneMappingExposure;
      uniforms.uNightMix.value = nightMix;
      brightUniforms.uNightMix.value = nightMix;

      const prevTone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;

      // 1. Render HDR scene + hardware depth
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);

      // 2. Half-res 3-ring HBAO/GTAO -> aoTargetA
      renderer.setRenderTarget(aoTargetA);
      renderer.render(aoGenScene, postCamera);

      // 3. Edge-preserving separable bilateral blur (H -> aoTargetB, V -> aoTargetA)
      const aoInvW = 1 / aoTargetA.width;
      const aoInvH = 1 / aoTargetA.height;
      aoBlurUniforms.tAo.value = aoTargetA.texture;
      aoBlurUniforms.uDirection.value.set(aoInvW, 0);
      renderer.setRenderTarget(aoTargetB);
      renderer.render(aoBlurScene, postCamera);

      aoBlurUniforms.tAo.value = aoTargetB.texture;
      aoBlurUniforms.uDirection.value.set(0, aoInvH);
      renderer.setRenderTarget(aoTargetA);
      renderer.render(aoBlurScene, postCamera);

      // 4. Quarter-res bright-pass extract -> bloomTargetA + separable Gaussian blur
      renderer.setRenderTarget(bloomTargetA);
      renderer.render(bloomExtractScene, postCamera);

      const bloomInvW = 1 / bloomTargetA.width;
      const bloomInvH = 1 / bloomTargetA.height;
      blurUniforms.tInput.value = bloomTargetA.texture;
      blurUniforms.uDirection.value.set(bloomInvW, 0);
      renderer.setRenderTarget(bloomTargetB);
      renderer.render(bloomBlurScene, postCamera);

      blurUniforms.tInput.value = bloomTargetB.texture;
      blurUniforms.uDirection.value.set(0, bloomInvH);
      renderer.setRenderTarget(bloomTargetA);
      renderer.render(bloomBlurScene, postCamera);

      // 5. Composite FXAA + CAS + bilateral AO + haze + bloom + ACES + sRGB + dither -> screen
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);

      renderer.toneMapping = prevTone;
    },
    dispose() {
      target.dispose();
      aoTargetA.dispose();
      aoTargetB.dispose();
      bloomTargetA.dispose();
      bloomTargetB.dispose();
      depthTexture.dispose();
      quadGeo.dispose();
      postMat.dispose();
      aoGenMat.dispose();
      aoBlurMat.dispose();
      brightPassMat.dispose();
      blurMat.dispose();
    },
  };
}
