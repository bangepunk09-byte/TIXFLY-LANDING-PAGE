import * as THREE from 'three';
import type { ResourceTracker } from './legoBrickPrimitives';

export type ProceduralMappingMode = 'voxel' | 'terrain' | 'water' | 'wood' | 'fabric';

const MODE_ID: Record<ProceduralMappingMode, number> = {
  voxel: 0,
  terrain: 1,
  water: 2,
  wood: 3,
  fabric: 4,
};

/**
 * Shared global time uniform so every procedurally mapped 3D surface across the app
 * (water caustics, shimmer, atmospheric sky scatter) animates in lockstep with zero per-frame allocations.
 */
export const sharedProceduralTimeUniform = { value: 0 };

export function updateProceduralMappingTime(elapsedSeconds: number): void {
  sharedProceduralTimeUniform.value = elapsedSeconds;
}

export interface ProceduralVoxelMapOptions {
  mode?: ProceduralMappingMode;
  /** World-space frequency of voxel seams / strata / caustics (default 1.35) */
  scale?: number;
  /** Procedural shading intensity 0..1 (default 0.72) */
  strength?: number;
  /** Optional warm sunlit top tint boost */
  sunWarmth?: number;
}

/**
 * Injects GPU World-Space Triplanar Procedural Mapping into any Three.js MeshStandardMaterial
 * or MeshPhysicalMaterial via `onBeforeCompile`, preserving full PBR lighting, shadows, and IBL.
 *
 * Effects synthesized per fragment in world space (zero UV stretching):
 *  - Stepped voxel block seams & subtle micro-bevel crevice AO
 *  - Geological horizontal sandstone/rock strata on vertical cliff faces
 *  - Slope-dependent sunlit chartreuse/golden warmth on upward faces vs cool sky-tinted shadows
 *  - Animated sparkling turquoise water caustics & geometric wave shimmer
 *  - Procedural roughness micro-variation across individual voxel facets
 */
export function applyProceduralVoxelMapping<T extends THREE.MeshStandardMaterial>(
  material: T,
  options: ProceduralVoxelMapOptions = {},
): T {
  const mode = options.mode ?? 'voxel';
  const modeNum = MODE_ID[mode];
  const scale = options.scale ?? (mode === 'water' ? 0.55 : mode === 'terrain' ? 1.15 : 1.45);
  const strength = options.strength ?? (mode === 'water' ? 0.85 : 0.68);
  const sunWarmth = options.sunWarmth ?? (mode === 'terrain' ? 0.24 : 0.14);

  const cacheTag = `proc_voxel_v2_${mode}_${scale.toFixed(2)}_${strength.toFixed(2)}`;
  material.customProgramCacheKey = () => cacheTag;

  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uProcTime = sharedProceduralTimeUniform;
    shader.uniforms.uProcScale = { value: scale };
    shader.uniforms.uProcStrength = { value: strength };
    shader.uniforms.uProcWarmth = { value: sunWarmth };
    shader.uniforms.uProcMode = { value: modeNum };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vProcWorldPos;
        varying vec3 vProcWorldNormal;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vec4 procWp = modelMatrix * instanceMatrix * vec4( transformed, 1.0 );
          vec3 procWn = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal );
        #else
          vec4 procWp = modelMatrix * vec4( transformed, 1.0 );
          vec3 procWn = normalize( mat3( modelMatrix ) * objectNormal );
        #endif
        vProcWorldPos = procWp.xyz;
        vProcWorldNormal = procWn;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uProcTime;
        uniform float uProcScale;
        uniform float uProcStrength;
        uniform float uProcWarmth;
        uniform int uProcMode;
        varying vec3 vProcWorldPos;
        varying vec3 vProcWorldNormal;

        float procHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float procNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(procHash3(i + vec3(0.0,0.0,0.0)), procHash3(i + vec3(1.0,0.0,0.0)), f.x),
              mix(procHash3(i + vec3(0.0,1.0,0.0)), procHash3(i + vec3(1.0,1.0,0.0)), f.x),
              f.y
            ),
            mix(
              mix(procHash3(i + vec3(0.0,0.0,1.0)), procHash3(i + vec3(1.0,0.0,1.0)), f.x),
              mix(procHash3(i + vec3(0.0,1.0,1.0)), procHash3(i + vec3(1.0,1.0,1.0)), f.x),
              f.y
            ),
            f.z
          );
        }

        float procVoxelCell(vec3 p) {
          vec3 cell = floor(p);
          return procHash3(cell);
        }

        float procSeamMask(vec3 p, float thickness) {
          vec3 f = fract(p);
          vec3 d = min(f, 1.0 - f);
          float edge = min(min(d.x, d.y), d.z);
          return smoothstep(0.0, thickness, edge);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 pW = vProcWorldPos;
          vec3 nW = normalize(vProcWorldNormal);
          float upMask = smoothstep(0.48, 0.88, nW.y);
          float sideMask = 1.0 - abs(nW.y);
          float downMask = smoothstep(-0.35, -0.82, nW.y);

          if (uProcMode == 2) {
            // WATER MODE: Animated turquoise-cerulean geometric wave facets + sparkling caustics
            vec2 wp = pW.xz * uProcScale;
            float t = uProcTime * 0.75;
            float w1 = sin(wp.x * 1.9 + t + cos(wp.y * 1.4 - t * 0.65));
            float w2 = cos(wp.y * 2.3 - t * 0.85 + sin(wp.x * 1.6 + t * 0.5));
            float ridge = pow(max(0.0, 0.5 + 0.25 * (w1 + w2)), 2.2);
            float nMacro = procNoise3(vec3(wp * 0.45, t * 0.22));
            float nMicro = procNoise3(vec3(wp * 2.1 + vec2(t * 0.35, -t * 0.28), 1.7));
            float caustic = smoothstep(0.56, 0.88, ridge * 0.68 + nMicro * 0.42);
            vec3 deepCol = diffuseColor.rgb * vec3(0.76, 0.88, 1.04);
            vec3 brightCol = mix(diffuseColor.rgb * vec3(1.12, 1.28, 1.22), vec3(0.78, 0.98, 1.0), 0.38);
            vec3 waterMapped = mix(deepCol, brightCol, clamp(nMacro * 0.55 + caustic * 0.58, 0.0, 1.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, waterMapped, uProcStrength);
          } else if (uProcMode == 1) {
            // TERRAIN MODE: Stratified terracotta/sandstone voxel cliff mapping + sunlit mossy top
            vec3 vp = pW * uProcScale;
            float cellTone = procVoxelCell(vp * 0.92);
            float seam = procSeamMask(vp * 0.92, 0.055);
            float nMacro = procNoise3(vp * 0.32);
            float nMicro = procNoise3(vp * 2.6);
            float strata = 0.5 + 0.5 * sin(pW.y * 3.4 + nMacro * 2.8);

            // Side cliffs: warm terracotta/slate geological bands + carved block seams
            float sideMod = mix(0.84, 1.13, strata * 0.55 + cellTone * 0.45);
            sideMod *= mix(0.84, 1.0, seam);

            // Upward sunlit faces: gentle velvety voxel cell variation (zero neon blowout)
            float topMod = mix(0.91, 1.09, nMacro * 0.55 + cellTone * 0.32 + nMicro * 0.13);
            vec3 mapped = diffuseColor.rgb * mix(sideMod, topMod, upMask);

            // Soft neutral-cream sunlit lift on tops, cool slate tint in overhangs/shadows
            mapped += vec3(0.032, 0.030, 0.022) * upMask * uProcWarmth;
            mapped *= mix(vec3(1.0), vec3(0.84, 0.88, 0.96), downMask * 0.52);
            diffuseColor.rgb = mix(diffuseColor.rgb, mapped, uProcStrength);
          } else if (uProcMode == 3) {
            // WOOD MODE: World-space vertical bark & timber grain + carved voxel facets
            vec3 wp = vec3(pW.x * 2.4, pW.y * 0.65, pW.z * 2.4) * uProcScale;
            float grain = procNoise3(wp);
            float ring = 0.5 + 0.5 * sin((pW.x + pW.z) * 7.5 + grain * 4.0);
            float seam = procSeamMask(pW * uProcScale, 0.045);
            float modVal = mix(0.83, 1.12, ring * 0.5 + grain * 0.5) * mix(0.88, 1.0, seam);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * modVal, uProcStrength);
          } else if (uProcMode == 4) {
            // FABRIC / TYVEK MODE: Fine world-space procedural weave
            float wx = 0.5 + 0.5 * sin(pW.x * 42.0 * uProcScale + pW.z * 14.0);
            float wy = 0.5 + 0.5 * sin(pW.y * 42.0 * uProcScale - pW.z * 14.0);
            float weave = (wx + wy) * 0.5;
            float micro = procNoise3(pW * 12.0 * uProcScale);
            float modVal = mix(0.92, 1.07, weave * 0.55 + micro * 0.45);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * modVal, uProcStrength * 0.75);
          } else {
            // VOXEL / ARCHITECTURAL MODE: Subtle per-block tonal shift + crisp bevel crevice AO + sunlit warmth
            vec3 vp = pW * uProcScale;
            float cellTone = procVoxelCell(vp);
            float seam = procSeamMask(vp, 0.042);
            float nMicro = procNoise3(vp * 3.1);
            float modVal = mix(0.91, 1.08, cellTone * 0.58 + nMicro * 0.42) * mix(0.91, 1.0, seam);
            vec3 mapped = diffuseColor.rgb * modVal;
            mapped += vec3(0.026, 0.024, 0.018) * upMask * uProcWarmth;
            mapped *= mix(vec3(1.0), vec3(0.91, 0.94, 1.02), sideMask * 0.22 + downMask * 0.35);
            diffuseColor.rgb = mix(diffuseColor.rgb, mapped, uProcStrength);
          }

          // Subtle luminance-preserving 3D saturation lift (keeps matte palette soothing yet richer)
          float procLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = clamp(mix(vec3(procLuma), diffuseColor.rgb, 1.16), 0.0, 1.0);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float pR = procNoise3(vProcWorldPos * uProcScale * 1.85);
          float rShift = (pR - 0.5) * (uProcMode == 2 ? 0.22 : 0.14) * uProcStrength;
          roughnessFactor = clamp(roughnessFactor + rShift, 0.06, 0.98);
        }`,
      );
  };

  material.needsUpdate = true;
  return material;
}

export interface VoxelSkyDomeHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uZenithDay: { value: THREE.Color };
    uMidDay: { value: THREE.Color };
    uHorizonDay: { value: THREE.Color };
    uZenithNight: { value: THREE.Color };
    uHorizonNight: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uNightMix: { value: number };
    uTime: { value: number };
  };
}

/**
 * Creates the iconic cerulean-teal to luminous golden-cream sunlit voxel horizon sky dome
 * matching the reference artwork (image_a046d4cf.png), smoothly transitioning into starry twilight at night.
 */
export function createVoxelSkyDome(
  tracker: ResourceTracker,
  radius = 190,
): VoxelSkyDomeHandle {
  const uniforms = {
    uZenithDay: { value: new THREE.Color(0x277f99) },
    uMidDay: { value: new THREE.Color(0x64bcc4) },
    uHorizonDay: { value: new THREE.Color(0xfff1be) },
    uZenithNight: { value: new THREE.Color(0x09081d) },
    uHorizonNight: { value: new THREE.Color(0x1f194b) },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.34, 0.45).normalize() },
    uNightMix: { value: 0 },
    uTime: sharedProceduralTimeUniform,
  };

  const geo = tracker.trackGeo(new THREE.SphereGeometry(radius, 32, 20));
  const mat = tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenithDay;
        uniform vec3 uMidDay;
        uniform vec3 uHorizonDay;
        uniform vec3 uZenithNight;
        uniform vec3 uHorizonNight;
        uniform vec3 uSunDir;
        uniform float uNightMix;
        uniform float uTime;
        varying vec3 vDir;

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.25, 1.0);

          // Day gradient: warm luminous golden-cream horizon -> turquoise-mint mid -> cerulean-teal zenith
          float lowBand = smoothstep(-0.04, 0.24, h);
          float highBand = smoothstep(0.18, 0.72, h);
          vec3 dayCol = mix(uHorizonDay, uMidDay, lowBand);
          dayCol = mix(dayCol, uZenithDay, highBand);

          // Subtle golden sun scatter glow near horizon
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float sunHalo = pow(sunDot, 5.0) * 0.28 + pow(sunDot, 24.0) * 0.35;
          dayCol += vec3(1.0, 0.89, 0.62) * sunHalo * (1.0 - highBand * 0.45);

          // Soft atmospheric mist right along water horizon line
          float mist = exp(-abs(h - 0.01) * 14.0) * 0.28;
          dayCol = mix(dayCol, vec3(1.0, 0.96, 0.82), mist);

          // Night gradient
          vec3 nightCol = mix(uHorizonNight, uZenithNight, smoothstep(-0.05, 0.58, h));
          nightCol += vec3(0.28, 0.24, 0.62) * pow(sunDot, 6.0) * 0.14;

          vec3 finalCol = mix(dayCol, nightCol, clamp(uNightMix, 0.0, 1.0));
          float skyLuma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
          finalCol = clamp(mix(vec3(skyLuma), finalCol, 1.1), 0.0, 1.0);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    }),
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;

  return { mesh, uniforms };
}
