import * as THREE from 'three';

export interface SsaoPipeline {
  resize: (width: number, height: number, pixelRatio: number) => void;
  render: (scene: THREE.Scene, camera: THREE.PerspectiveCamera, nightMix?: number) => void;
  dispose: () => void;
}

/**
 * Cinema-Grade WebGL2 Real-Time Normal-Oriented HBAO/SSAO + FXAA + Filmic Grading Pipeline.
 *
 * Key technical architecture (compatible with Three.js r188 without external SSAOPass):
 * - Pass 1: Renders HDR HalfFloat scene color + 32-bit hardware DepthTexture with `samples: 0`.
 *   (Crucial WebGL2 invariant: MSAA render targets do NOT resolve depth into a DepthTexture;
 *    keeping `samples: 0` guarantees a 100% genuine hardware depth buffer for true SSAO, while
 *    Pass 2 performs clean sub-pixel FXAA edge anti-aliasing!)
 * - Pass 2: Fullscreen post-process shader computes:
 *     1) Sub-pixel FXAA smoothing on color buffer edges.
 *     2) True View-Space Position reconstruction via `uProjectionInverse` + geometric normal
 *        reconstruction via `dFdx/dFdy` screen-space derivatives.
 *     3) 16-tap Dual-Ring Normal-Oriented Hemisphere SSAO (tight LEGO stud/brick crevice ring
 *        + architectural floor/wall grounding ring) with bilateral range falloff (zero halos).
 *     4) Dual-ring soft highlight bloom (Golden-Hour sunlit rim in Sore; Istora neon glow in Malam).
 *     5) Filmic Sore / Malam split-toning + ACES Filmic tone mapping + sRGB output.
 */
export function createSsaoPipeline(
  renderer: THREE.WebGLRenderer,
  initWidth: number,
  initHeight: number,
  initPixelRatio: number,
): SsaoPipeline {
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

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    tDiffuse: { value: target.texture },
    tDepth: { value: depthTexture },
    uResolution: { value: new THREE.Vector2(w, h) },
    uProjectionInverse: { value: new THREE.Matrix4() },
    uCameraNear: { value: 0.25 },
    uCameraFar: { value: 260.0 },
    uExposure: { value: 1.0 },
    uNightMix: { value: 0.0 },
    uAoStrength: { value: 0.88 },
  };

  const postMat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform sampler2D tDepth;
      uniform vec2 uResolution;
      uniform mat4 uProjectionInverse;
      uniform float uCameraNear;
      uniform float uCameraFar;
      uniform float uExposure;
      uniform float uNightMix;
      uniform float uAoStrength;

      varying vec2 vUv;

      // Reconstruct true 3D view-space position from hardware depth buffer
      vec3 getViewPos(vec2 uv) {
        float z = texture2D(tDepth, uv).x;
        vec4 clipPos = vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
        vec4 viewPos = uProjectionInverse * clipPos;
        return viewPos.xyz / max(viewPos.w, 0.00001);
      }

      // Edge-safe per-pixel geometric normal from smallest adjacent depth deltas (zero 2x2 quad seams)
      vec3 getReconstructedNormal(vec2 uv, vec2 texel, vec3 vPosC) {
        vec2 uvL = clamp(uv - vec2(texel.x, 0.0), vec2(0.001), vec2(0.999));
        vec2 uvR = clamp(uv + vec2(texel.x, 0.0), vec2(0.001), vec2(0.999));
        vec2 uvD = clamp(uv - vec2(0.0, texel.y), vec2(0.001), vec2(0.999));
        vec2 uvU = clamp(uv + vec2(0.0, texel.y), vec2(0.001), vec2(0.999));

        vec3 pL = getViewPos(uvL);
        vec3 pR = getViewPos(uvR);
        vec3 pD = getViewPos(uvD);
        vec3 pU = getViewPos(uvU);

        vec3 dL = vPosC - pL;
        vec3 dR = pR - vPosC;
        vec3 dD = vPosC - pD;
        vec3 dU = pU - vPosC;

        vec3 dx = (abs(dL.z) < abs(dR.z)) ? dL : dR;
        vec3 dy = (abs(dD.z) < abs(dU.z)) ? dD : dU;

        vec3 cr = cross(dx, dy);
        float lenSq = dot(cr, cr);
        if (lenSq < 1e-10) {
          return vec3(0.0, 0.0, 1.0);
        }
        return cr * inversesqrt(lenSq);
      }

      // Fast luminance for FXAA edge detection
      float getLuma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      // Clean sub-pixel FXAA smoothing (eliminates jagged edges cleanly with samples=0)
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

        if (lumaRange < max(0.035, lumaMax * 0.08)) {
          return rgbM;
        }

        vec2 dir;
        dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
        dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * texel;

        vec3 rgbA = 0.5 * (
          texture2D(tDiffuse, clamp(uv + dir * (1.0 / 3.0 - 0.5), 0.001, 0.999)).rgb +
          texture2D(tDiffuse, clamp(uv + dir * (2.0 / 3.0 - 0.5), 0.001, 0.999)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tDiffuse, clamp(uv + dir * -0.5, 0.001, 0.999)).rgb +
          texture2D(tDiffuse, clamp(uv + dir *  0.5, 0.001, 0.999)).rgb
        );

        float lumaB = getLuma(rgbB);
        if (lumaB < lumaMin || lumaB > lumaMax) {
          return rgbA;
        }
        return rgbB;
      }

      // ACES Filmic Tone Mapping
      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 texel = 1.0 / max(uResolution, vec2(2.0));
        // Exact pixel-center UV synchronized with drawingBuffer resolution
        vec2 fragUv = clamp(gl_FragCoord.xy * texel, vec2(0.0005), vec2(0.9995));
        vec3 color = sampleFxaa(fragUv, texel);
        float rawDepth = texture2D(tDepth, fragUv).x;

        // 1. True View-Space Normal-Oriented Dual-Ring Hemisphere SSAO!
        float ao = 1.0;
        if (rawDepth < 0.9992) {
          vec3 vPos = getViewPos(fragUv);
          float dist = max(-vPos.z, 0.5);
          vec3 vNorm = getReconstructedNormal(fragUv, texel, vPos);

          // Interleaved gradient noise
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float baseAngle = noise * 6.2831853;

          // Dual-scale screen radius: tight brick/stud crevices + wide architectural corners
          float tightRadiusPx = clamp(150.0 / dist, 3.0, 11.0);
          float wideRadiusPx  = clamp(460.0 / dist, 7.0, 28.0);

          float occ = 0.0;
          const int SAMPLES = 16;
          for (int i = 0; i < SAMPLES; i++) {
            float fi = float(i) + 0.5;
            bool isTight = (i < 8);
            float fracR = isTight
              ? sqrt((float(i) + 0.5) / 8.0) * tightRadiusPx
              : sqrt((float(i - 8) + 0.5) / 8.0) * wideRadiusPx;
            float theta = baseAngle + fi * 2.3999632;
            vec2 offset = vec2(cos(theta), sin(theta)) * fracR * texel;
            vec2 sampleUv = clamp(fragUv + offset, vec2(0.002), vec2(0.998));

            float sDepth = texture2D(tDepth, sampleUv).x;
            if (sDepth >= 0.9992) continue;

            vec3 sPos = getViewPos(sampleUv);
            vec3 diff = sPos - vPos;
            float lenSq = dot(diff, diff);
            float len = sqrt(lenSq) + 0.0001;
            vec3 dir = diff / len;

            // Normal-oriented horizon occlusion (only occludes geometry ABOVE the surface plane!)
            float nDotD = dot(vNorm, dir);
            float bias = isTight ? 0.14 : 0.18;
            float maxWorldDist = isTight ? 0.85 : 2.65;

            if (nDotD > bias && len < maxWorldDist) {
              float distFalloff = 1.0 - smoothstep(maxWorldDist * 0.28, maxWorldDist, len);
              float horizon = clamp((nDotD - bias) / (1.0 - bias), 0.0, 1.0);
              occ += horizon * distFalloff * (isTight ? 1.15 : 0.95);
            }
          }

          occ /= float(SAMPLES);
          float strength = mix(uAoStrength, uAoStrength * 0.78, uNightMix);
          ao = clamp(1.0 - pow(occ * strength * 2.35, 1.05), 0.34, 1.0);
        }

        // 2. Dual-Ring Soft Highlight Bloom (Golden-Hour sunlit rim in Sore + Istora neon bloom in Malam)
        vec2 bStep1 = 3.2 * texel;
        vec2 bStep2 = 7.5 * texel;
        float bloomThresh = mix(0.96, 0.68, uNightMix);
        vec3 glow = vec3(0.0);
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(bStep1.x, 0.0), 0.001, 0.999)).rgb - bloomThresh, 0.0);
        glow += max(texture2D(tDiffuse, clamp(fragUv - vec2(bStep1.x, 0.0), 0.001, 0.999)).rgb - bloomThresh, 0.0);
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(0.0, bStep1.y), 0.001, 0.999)).rgb - bloomThresh, 0.0);
        glow += max(texture2D(tDiffuse, clamp(fragUv - vec2(0.0, bStep1.y), 0.001, 0.999)).rgb - bloomThresh, 0.0);
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(bStep2.x, bStep2.y), 0.001, 0.999)).rgb - bloomThresh, 0.0) * 0.65;
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(-bStep2.x, bStep2.y), 0.001, 0.999)).rgb - bloomThresh, 0.0) * 0.65;
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(bStep2.x, -bStep2.y), 0.001, 0.999)).rgb - bloomThresh, 0.0) * 0.65;
        glow += max(texture2D(tDiffuse, clamp(fragUv + vec2(-bStep2.x, -bStep2.y), 0.001, 0.999)).rgb - bloomThresh, 0.0) * 0.65;

        vec3 bloomTint = mix(vec3(1.08, 0.94, 0.78), vec3(1.0, 0.98, 1.06), uNightMix);
        float bloomWeight = mix(0.10, 0.21, uNightMix);
        color += glow * bloomTint * bloomWeight;

        // 3. Apply photographic cool-indigo tinted Ambient Occlusion into crevices & contact corners!
        vec3 aoCreviceTint = mix(vec3(0.68, 0.73, 0.92), vec3(0.74, 0.78, 0.96), uNightMix);
        vec3 aoFactor = mix(aoCreviceTint * 0.56, vec3(1.0), ao);
        color *= aoFactor;

        // 4. Cinematic Golden-Hour ("Sore") & Istora Night Split-Toning
        float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
        float hiMask = smoothstep(0.32, 1.05, luma);
        float shMask = 1.0 - smoothstep(0.04, 0.55, luma);
        vec3 soreGrade = color * mix(vec3(1.0), vec3(1.05, 0.99, 0.92), hiMask)
                       + vec3(0.008, 0.006, 0.022) * shMask;
        vec3 nightGrade = color * mix(vec3(1.0), vec3(0.98, 1.01, 1.06), hiMask)
                        + vec3(0.006, 0.005, 0.024) * shMask;
        color = mix(soreGrade, nightGrade, uNightMix);

        // 5. Subtle cinematic lens vignette
        vec2 centered = fragUv - 0.5;
        float vig = 1.0 - dot(centered, centered) * mix(0.18, 0.34, uNightMix);
        color *= clamp(vig, 0.72, 1.0);

        // 6. ACES Filmic tone mapping + gentle filmic contrast polish + sRGB transfer
        color = acesFilm(color * uExposure);
        color = mix(color, smoothstep(0.0, 1.0, color), 0.12);
        color = pow(max(color, vec3(0.0)), vec3(1.0 / 2.2));

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(quadGeo, postMat);
  postScene.add(quad);

  const _drawSize = new THREE.Vector2();

  return {
    resize(width: number, height: number, pixelRatio: number) {
      renderer.getDrawingBufferSize(_drawSize);
      const rw = Math.max(2, _drawSize.x || Math.floor(width * pixelRatio));
      const rh = Math.max(2, _drawSize.y || Math.floor(height * pixelRatio));
      if (target.width !== rw || target.height !== rh) {
        target.setSize(rw, rh);
      }
      uniforms.uResolution.value.set(rw, rh);
    },
    render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, nightMix = 0) {
      // Guarantee exact 1:1 buffer lock every frame (prevents NearestFilter depth row seams on DPR/zoom changes)
      renderer.getDrawingBufferSize(_drawSize);
      const bw = Math.max(2, _drawSize.x);
      const bh = Math.max(2, _drawSize.y);
      if (target.width !== bw || target.height !== bh) {
        target.setSize(bw, bh);
      }
      uniforms.uResolution.value.set(bw, bh);
      uniforms.uCameraNear.value = camera.near;
      uniforms.uCameraFar.value = camera.far;
      uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
      uniforms.uExposure.value = renderer.toneMappingExposure;
      uniforms.uNightMix.value = nightMix;

      const prevTone = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;

      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);

      renderer.setRenderTarget(null);
      renderer.render(postScene, postCamera);

      renderer.toneMapping = prevTone;
    },
    dispose() {
      target.dispose();
      depthTexture.dispose();
      quadGeo.dispose();
      postMat.dispose();
    },
  };
}
