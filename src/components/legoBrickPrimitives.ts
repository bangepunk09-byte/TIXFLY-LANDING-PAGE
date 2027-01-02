import * as THREE from 'three';
import { LegoPbrTextureLibrary, type PbrSurfaceKind } from './legoPbrTextures';
import {
  applyProceduralVoxelMapping,
  type ProceduralMappingMode,
} from './proceduralVoxelMapping';

/**
 * TixFly Brand-First Sunlit Voxel Diorama Palette.
 * Preserves signature TixFly brand colors (#6043E8 Purple, #C6FF34 Electric Lime, #171236 Obsidian)
 * harmonized with warm sunlit terracotta, ochre sandstone, chartreuse-lime foliage,
 * slate cliff strata, crisp white cloud voxels, and sparkling turquoise-cerulean ocean tones.
 */
export const TIX_LEGO = {
  // Balanced TixFly Brand Colors harmonized with calm matte voxel diorama palette
  PURPLE: 0x5638ea,
  PURPLE_BRIGHT: 0x7052ff,
  INDIGO: 0x2f1d8c,
  DEEP: 0x1d1358,
  OBSIDIAN: 0x161233,
  LIME: 0x7ba872,
  LIME_MID: 0x628c61,
  LAVENDER: 0xd5c9ff,
  LAVENDER_MID: 0xab9af7,
  WHITE: 0xf6f6f1,
  LIGHT_GRAY: 0xc2ccd8,
  TRUSS_SILVER: 0xcad3df,
  MID_GRAY: 0x6f7e91,
  DARK_GRAY: 0x353f52,

  // Calm, Eye-Soothing Botanical Sage, Moss, Olive & Eucalyptus Greens + Warm Terracotta & Turquoise Sea
  GRASS_BRIGHT: 0x6a8e67,
  GRASS_FRESH: 0x587c58,
  GRASS_DARK: 0x3e5d47,
  PINE_DEEP: 0x2c4a3e,
  PINE_TEAL: 0x385e54,
  WOOD_WARM: 0x854e2e,
  WOOD_LIGHT: 0xb97e4a,
  SAND_WARM: 0xe6be73,
  SAND_TAN: 0xce9455,
  WATER_BLUE: 0x237fa6,
  WATER_TURQUOISE: 0x2ca2b8,
  ROCK_GRAY: 0x6b7885,
  SNOW_WHITE: 0xf4f7fa,

  // Dedicated Sunlit Voxel Diorama Accents (soothing botanical greens & earthy stone strata)
  TERRACOTTA: 0xbe7748,
  TERRACOTTA_DARK: 0x884f31,
  SANDSTONE_GOLD: 0xdba25e,
  SLATE_CLIFF: 0x586675,
  LEAF_SUNLIT: 0x7ea170,
  LEAF_MID: 0x547855,
  LEAF_DEEP: 0x345340,
  FOAM_WHITE: 0xf2f9fc,
  LAGOON_BRIGHT: 0x3ab0c2,
  BARK_RICH: 0x6b3d26,
  CLOUD_SHADE: 0xd6e4ee,

  // Sculpted Character & Warm Accents (natural matte skin, zero LEGO plastic yellow!)
  MINIFIG_YELLOW: 0xefc6a2,
  SUN_GOLD: 0xe8ad42,
  CORAL_RED: 0xd64842,
  CORAL_ORANGE: 0xe27642,
  FLAME_ORANGE: 0xe56b2e,
  SKY_CYAN: 0x2ea6d4,
  MAGENTA_POP: 0xcf3c84,
} as const;

export const STUD_PITCH = 0.72;
export const STUD_RADIUS = 0.2;
export const STUD_HEIGHT = 0.12;

export interface ResourceTracker {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
}

export function createResourceTracker(): ResourceTracker {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  return {
    geometries,
    materials,
    textures,
    trackGeo: <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    },
    trackMat: <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    },
    trackTex: <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    },
  };
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;

/**
 * Generates a soft radial ambient-occlusion contact shadow texture (cached globally).
 */
export function createContactShadowTexture(_tracker: ResourceTracker): THREE.CanvasTexture {
  if (sharedContactShadowTex) return sharedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, 'rgba(10, 8, 28, 0.72)');
    grad.addColorStop(0.45, 'rgba(10, 8, 28, 0.36)');
    grad.addColorStop(0.8, 'rgba(10, 8, 28, 0.09)');
    grad.addColorStop(1, 'rgba(10, 8, 28, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  sharedContactShadowTex = tex;
  return tex;
}

/**
 * Infers the most realistic procedural PBR surface finish automatically from color & metalness
 * whenever a caller does not specify an explicit `surface` override.
 */
function inferPbrSurface(color: number, metalness: number): PbrSurfaceKind {
  if (metalness >= 0.35) return 'metal';
  if (
    color === TIX_LEGO.WOOD_WARM ||
    color === TIX_LEGO.WOOD_LIGHT ||
    color === TIX_LEGO.BARK_RICH
  ) {
    return 'wood';
  }
  if (
    color === TIX_LEGO.ROCK_GRAY ||
    color === TIX_LEGO.DARK_GRAY ||
    color === TIX_LEGO.TERRACOTTA ||
    color === TIX_LEGO.TERRACOTTA_DARK ||
    color === TIX_LEGO.SANDSTONE_GOLD ||
    color === TIX_LEGO.SLATE_CLIFF
  ) {
    return 'rock';
  }
  if (
    color === TIX_LEGO.GRASS_BRIGHT ||
    color === TIX_LEGO.GRASS_FRESH ||
    color === TIX_LEGO.GRASS_DARK ||
    color === TIX_LEGO.PINE_DEEP ||
    color === TIX_LEGO.PINE_TEAL ||
    color === TIX_LEGO.LEAF_SUNLIT ||
    color === TIX_LEGO.LEAF_MID ||
    color === TIX_LEGO.LEAF_DEEP
  ) {
    return 'grass';
  }
  if (color === TIX_LEGO.SAND_WARM || color === TIX_LEGO.SAND_TAN) return 'sand';
  if (
    color === TIX_LEGO.WATER_BLUE ||
    color === TIX_LEGO.WATER_TURQUOISE ||
    color === TIX_LEGO.LAGOON_BRIGHT
  ) {
    return 'water';
  }
  return 'lego';
}

function surfaceToProceduralMode(surface: PbrSurfaceKind): ProceduralMappingMode {
  switch (surface) {
    case 'water':
      return 'water';
    case 'grass':
    case 'sand':
    case 'rock':
    case 'paver':
      return 'terrain';
    case 'wood':
      return 'wood';
    case 'fabric':
      return 'fabric';
    default:
      return 'voxel';
  }
}

/**
 * Shared cache of realistic PBR LEGO & Architectural materials per world/module build.
 * Synthesizes tangent-space Normal Maps, Roughness Maps, subtle Albedo AO/grain, and
 * physical ABS clearcoat so bricks, turf, pavers, metal trusses, fabric tents, and water
 * react authentically to studio lighting and environment reflections.
 */
export class LegoMaterialBank {
  private cache = new Map<string, THREE.MeshStandardMaterial>();
  private boxGeoCache = new Map<string, THREE.BoxGeometry>();
  private minifigFaceMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private tracker: ResourceTracker;
  private pbrLib: LegoPbrTextureLibrary;
  private contactShadowMat: THREE.MeshBasicMaterial | null = null;
  private contactShadowGeo: THREE.PlaneGeometry | null = null;

  constructor(tracker: ResourceTracker, maxAnisotropy = 4) {
    this.tracker = tracker;
    this.pbrLib = new LegoPbrTextureLibrary(tracker, maxAnisotropy);
  }

  /**
   * Returns a cached BoxGeometry for identical (w, h, d) bricks within this build,
   * eliminating hundreds of duplicate GPU vertex buffers.
   */
  getBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}`;
    const existing = this.boxGeoCache.get(key);
    if (existing) return existing;
    const geo = this.tracker.trackGeo(new THREE.BoxGeometry(w, h, d));
    this.boxGeoCache.set(key, geo);
    return geo;
  }

  getMinifigFaceMat(faceTex: THREE.CanvasTexture): THREE.MeshStandardMaterial {
    const existing = this.minifigFaceMatCache.get(faceTex.uuid);
    if (existing) return existing;
    const mat = this.tracker.trackMat(
      new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.62,
        metalness: 0.02,
        envMapIntensity: 0.22,
      }),
    );
    this.minifigFaceMatCache.set(faceTex.uuid, mat);
    return mat;
  }

  plastic(
    color: number,
    opts?: {
      emissive?: number;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
      roughness?: number;
      metalness?: number;
      clearcoat?: number;
      noBump?: boolean;
      surface?: PbrSurfaceKind;
      uvRepeat?: [number, number];
    },
  ): THREE.MeshStandardMaterial {
    const requestedMetal = opts?.metalness ?? 0.03;
    const surface: PbrSurfaceKind =
      opts?.surface ?? inferPbrSurface(color, requestedMetal);
    const pbrSet = this.pbrLib.get(surface);

    const metalness =
      opts?.metalness !== undefined ? opts.metalness : pbrSet.defaultMetalness;
    const effRough =
      opts?.roughness !== undefined
        ? Math.max(0.14, opts.roughness)
        : pbrSet.defaultRoughness;
    const clearcoat =
      opts?.clearcoat !== undefined ? opts.clearcoat : pbrSet.clearcoat;
    const useMaps = !opts?.noBump;
    const repKey = opts?.uvRepeat ? `${opts.uvRepeat[0]}x${opts.uvRepeat[1]}` : '1x1';

    const key = [
      color.toString(16),
      surface,
      repKey,
      opts?.emissive ?? 'n',
      opts?.emissiveIntensity ?? 'n',
      opts?.transparent ? 't' : 'o',
      opts?.opacity ?? 1,
      effRough.toFixed(2),
      metalness.toFixed(2),
      clearcoat.toFixed(2),
      useMaps ? 'm' : 'nm',
    ].join(':');

    const existing = this.cache.get(key);
    if (existing) return existing;

    const repeatX = opts?.uvRepeat?.[0] ?? 1;
    const repeatY = opts?.uvRepeat?.[1] ?? 1;
    const isWater = surface === 'water';
    const needsClone = repeatX !== 1 || repeatY !== 1 || isWater;

    const colorMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.map, repeatX, repeatY, false)
        : pbrSet.map
      : null;
    const normalMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.normalMap, repeatX, repeatY, isWater)
        : pbrSet.normalMap
      : null;
    const roughnessMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.roughnessMap, repeatX, repeatY, false)
        : pbrSet.roughnessMap
      : null;

    const isOrganicMatte =
      surface === 'grass' ||
      surface === 'sand' ||
      surface === 'rock' ||
      surface === 'paver' ||
      surface === 'wood' ||
      surface === 'fabric';
    const isGlassyOrMetal = surface === 'water' || surface === 'metal';
    const isSatinPlastic = surface === 'lego' || surface === 'tile';
    const isTranslucentGlass =
      (opts?.transparent ?? false) && (opts?.opacity ?? 1) < 0.72 && !isWater;

    const finalRoughness = isWater
      ? Math.min(effRough, 0.12)
      : isTranslucentGlass
        ? 0.08
        : isGlassyOrMetal
          ? effRough
          : isOrganicMatte
            ? Math.max(0.78, effRough)
            : Math.max(0.42, effRough);

    const finalEnvIntensity = isWater
      ? Math.max(0.95, pbrSet.envMapIntensity)
      : isTranslucentGlass
        ? 1.05
        : surface === 'metal'
          ? Math.max(0.88, pbrSet.envMapIntensity)
          : isSatinPlastic
            ? 0.42
            : Math.min(0.24, pbrSet.envMapIntensity);

    const baseParams = {
      color,
      roughness: finalRoughness,
      metalness: surface === 'metal' ? metalness : isTranslucentGlass ? 0.05 : 0.0,
      envMapIntensity: finalEnvIntensity,
      map: colorMap,
      normalMap,
      normalScale: useMaps ? new THREE.Vector2(pbrSet.normalScale, pbrSet.normalScale) : undefined,
      roughnessMap,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      ...(opts?.emissive !== undefined
        ? {
            emissive: new THREE.Color(opts.emissive),
            emissiveIntensity: opts.emissiveIntensity ?? 0.48,
          }
        : {}),
    };

    // Photorealistic PBR stratification: physical clearcoat on water, glass, metals, and subtle satin sheen on sculpted booths/tiles; nature & fabric stay rich matte
    const physClearcoat = isWater
      ? Math.max(0.9, clearcoat)
      : isTranslucentGlass
        ? 0.92
        : surface === 'metal'
          ? Math.max(0.32, clearcoat)
          : isSatinPlastic && (opts?.emissiveIntensity ?? 0) <= 0.45
            ? Math.min(0.24, Math.max(0.16, clearcoat))
            : 0;
    const physClearcoatRough = isWater || isTranslucentGlass
      ? 0.06
      : surface === 'metal'
        ? 0.22
        : 0.28;
    const useClearcoat = physClearcoat >= 0.14;
    const mat = this.tracker.trackMat(
      useClearcoat
        ? new THREE.MeshPhysicalMaterial({
            ...baseParams,
            clearcoat: physClearcoat,
            clearcoatRoughness: physClearcoatRough,
          })
        : new THREE.MeshStandardMaterial(baseParams),
    );

    // Inject GPU World-Space Procedural Voxel/Terrain/Water Mapping (skips bright LEDs & frosted glass)
    const isBrightLed = (opts?.emissiveIntensity ?? 0) > 0.45;
    const isSheerGlass = (opts?.transparent ?? false) && (opts?.opacity ?? 1) < 0.72 && !isWater;
    if (!isBrightLed && !isSheerGlass) {
      const procMode = surfaceToProceduralMode(surface);
      applyProceduralVoxelMapping(mat, {
        mode: procMode,
        scale:
          procMode === 'water'
            ? 0.46
            : procMode === 'terrain'
              ? 1.05
              : procMode === 'wood'
                ? 1.3
                : 1.4,
        strength: procMode === 'water' ? 0.84 : procMode === 'terrain' ? 0.76 : 0.62,
        sunWarmth: procMode === 'terrain' ? 0.12 : 0.08,
      });
    }

    this.cache.set(key, mat);
    return mat;
  }

  /**
   * Places a soft radial Ambient Occlusion contact-shadow decal flush on y
   * beneath any LEGO tree, minifigure, stage, tent, truck, or module.
   */
  addContactShadow(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    opacity = 0.52,
  ) {
    if (!this.contactShadowGeo) {
      this.contactShadowGeo = this.tracker.trackGeo(new THREE.PlaneGeometry(1, 1));
      this.contactShadowGeo.rotateX(-Math.PI / 2);
    }
    if (!this.contactShadowMat) {
      const tex = createContactShadowTexture(this.tracker);
      this.contactShadowMat = this.tracker.trackMat(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
    }
    const mat =
      Math.abs(opacity - 0.52) < 0.04
        ? this.contactShadowMat
        : this.tracker.trackMat(
            new THREE.MeshBasicMaterial({
              map: this.contactShadowMat.map,
              transparent: true,
              opacity,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
            }),
          );
    const mesh = new THREE.Mesh(this.contactShadowGeo, mat);
    mesh.position.set(x, y + 0.014, z);
    mesh.scale.set(w, 1, d);
    mesh.renderOrder = 1;
    parent.add(mesh);
    return mesh;
  }
}

/**
 * Creates a smooth Istora-style cinematic volumetric spotlight beam cone using
 * a custom GLSL Fresnel + longitudinal-fade + animated haze shimmer additive ShaderMaterial.
 */
export function createVolumetricBeamMesh(
  tracker: ResourceTracker,
  colorHex: number,
  topRadius: number,
  bottomRadius: number,
  length: number,
): {
  mesh: THREE.Mesh;
  uniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
  };
} {
  const geo = tracker.trackGeo(
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 24, 1, true),
  );
  // Shift pivot to the lamp emitter at y = 0, pointing straight down (-Y)
  geo.translate(0, -length / 2, 0);

  const uniforms = {
    uColor: { value: new THREE.Color(colorHex) },
    uOpacity: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const mat = tracker.trackMat(
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          // Soft longitudinal fade: brightest near lamp lens, silky smooth dissolve at floor
          float topFade = smoothstep(1.0, 0.86, vUv.y);
          float bottomFade = pow(smoothstep(0.0, 0.88, vUv.y), 1.48);
          // Silky radial edge feathering via Fresnel dot product (no hard cone silhouette!)
          float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.85);
          // Subtle animated atmospheric light streaks inside the cone
          float streak = 0.85 + 0.15 * sin(vUv.x * 18.84955 + uTime * 0.48) * cos(vUv.y * 7.5 - uTime * 0.65);
          float alpha = topFade * bottomFade * fresnel * streak * uOpacity;
          gl_FragColor = vec4(uColor * (0.94 + 0.42 * vUv.y), alpha);
        }
      `,
    }),
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return { mesh, uniforms };
}

export interface VolumetricLightShaftHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uColor: { value: THREE.Color };
    uOpacity: { value: number };
    uTime: { value: number };
    uPhase: { value: number };
  };
  dayOpacity: number;
  nightOpacity: number;
  phase: number;
}

export interface VolumetricDustHandle {
  points: THREE.Points;
  material: THREE.PointsMaterial;
  basePositions: Float32Array;
  phases: Float32Array;
  dayOpacity: number;
  nightOpacity: number;
}

/**
 * Builds diagonal atmospheric volumetric light shafts (golden-hour god rays / indoor skylight beams)
 * aligned from light source origin toward target ground points with zero harsh cone edges.
 */
export function createVolumetricSunShafts(
  tracker: ResourceTracker,
  parent: THREE.Object3D,
  specs: Array<{
    from: [number, number, number];
    to: [number, number, number];
    topRadius: number;
    bottomRadius: number;
    colorHex: number;
    dayOpacity: number;
    nightOpacity: number;
    phase: number;
  }>,
): VolumetricLightShaftHandle[] {
  const handles: VolumetricLightShaftHandle[] = [];
  const upVec = new THREE.Vector3(0, -1, 0);
  const startVec = new THREE.Vector3();
  const endVec = new THREE.Vector3();
  const dirVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  for (const spec of specs) {
    startVec.set(spec.from[0], spec.from[1], spec.from[2]);
    endVec.set(spec.to[0], spec.to[1], spec.to[2]);
    dirVec.subVectors(endVec, startVec);
    const len = Math.max(1, dirVec.length());
    dirVec.normalize();
    quat.setFromUnitVectors(upVec, dirVec);

    const geo = tracker.trackGeo(
      new THREE.CylinderGeometry(spec.topRadius, spec.bottomRadius, len, 24, 1, true),
    );
    geo.translate(0, -len / 2, 0);

    const uniforms = {
      uColor: { value: new THREE.Color(spec.colorHex) },
      uOpacity: { value: spec.dayOpacity },
      uTime: { value: 0 },
      uPhase: { value: spec.phase },
    };

    const mat = tracker.trackMat(
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            // Soft entry from upper sky/truss and gentle fade near ground
            float topFade = smoothstep(1.0, 0.72, vUv.y);
            float bottomFade = pow(smoothstep(0.0, 0.85, vUv.y), 1.35);
            // Smooth volumetric Fresnel edge dissolution
            float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.15);
            // Drifting volumetric god-ray bands
            float bands = 0.76 + 0.24 * sin(vUv.x * 12.56637 + uPhase + uTime * 0.28)
                               * cos(vUv.y * 5.0 - uTime * 0.35 + uPhase);
            float alpha = topFade * bottomFade * fresnel * bands * uOpacity;
            gl_FragColor = vec4(uColor * (0.92 + 0.36 * vUv.y), alpha);
          }
        `,
      }),
    );

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startVec);
    mesh.quaternion.copy(quat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    parent.add(mesh);

    handles.push({
      mesh,
      uniforms,
      dayOpacity: spec.dayOpacity,
      nightOpacity: spec.nightOpacity,
      phase: spec.phase,
    });
  }

  return handles;
}

/**
 * Builds floating illuminated volumetric dust motes drifting softly through sunbeams and concert beams.
 */
export function createVolumetricDustMotes(
  tracker: ResourceTracker,
  parent: THREE.Object3D,
  opts: {
    count: number;
    radiusX: number;
    radiusZ: number;
    minY: number;
    maxY: number;
    size: number;
    colorHex: number;
    dayOpacity: number;
    nightOpacity: number;
    seed?: number;
  },
): VolumetricDustHandle {
  const { count, radiusX, radiusZ, minY, maxY, size, colorHex, dayOpacity, nightOpacity } = opts;
  let s = (opts.seed ?? 9137) % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const px = (rand() - 0.5) * 2 * radiusX;
    const py = minY + rand() * (maxY - minY);
    const pz = (rand() - 0.5) * 2 * radiusZ;
    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = pz;
    basePositions[i * 3] = px;
    basePositions[i * 3 + 1] = py;
    basePositions[i * 3 + 2] = pz;
    phases[i] = rand() * Math.PI * 2;
  }

  const geo = tracker.trackGeo(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = 64;
  moteCanvas.height = 64;
  const mCtx = moteCanvas.getContext('2d');
  if (mCtx) {
    const grad = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 245, 215, 0.58)');
    grad.addColorStop(1, 'rgba(255, 230, 180, 0.0)');
    mCtx.fillStyle = grad;
    mCtx.fillRect(0, 0, 64, 64);
  }
  const moteTex = tracker.trackTex(new THREE.CanvasTexture(moteCanvas));
  moteTex.colorSpace = THREE.SRGBColorSpace;

  const material = tracker.trackMat(
    new THREE.PointsMaterial({
      map: moteTex,
      color: colorHex,
      size,
      transparent: true,
      opacity: dayOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 11;
  parent.add(points);

  return {
    points,
    material,
    basePositions,
    phases,
    dayOpacity,
    nightOpacity,
  };
}

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
  minY?: number;
  maxY?: number;
}

/**
 * Strict Zero-Clipping Spatial Registry.
 * Every stage, tent, tree, truck, booth, lamp, water bed, and active TixFly module
 * registers here so neither props, LEGO minifigures, nor cameras can EVER penetrate an object.
 */
export class ObstacleRegistry {
  boxes: ObstacleBox[] = [];
  circles: ObstacleCircle[] = [];

  addBox(cx: number, cz: number, w: number, d: number, pad = 0.22, maxY = 6.5, minY = -2) {
    this.boxes.push({
      minX: cx - w / 2 - pad,
      maxX: cx + w / 2 + pad,
      minZ: cz - d / 2 - pad,
      maxZ: cz + d / 2 + pad,
      minY,
      maxY,
    });
  }

  addCircle(cx: number, cz: number, r: number, maxY = 10.5, minY = -2) {
    this.circles.push({ x: cx, z: cz, r, minY, maxY });
  }

  isBlocked(x: number, z: number, radius = 0.45): boolean {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if ((b.minY ?? -2) > 2.2) continue;
      if (
        x + radius > b.minX &&
        x - radius < b.maxX &&
        z + radius > b.minZ &&
        z - radius < b.maxZ
      ) {
        return true;
      }
    }
    for (let i = 0; i < this.circles.length; i++) {
      const c = this.circles[i];
      if ((c.minY ?? -2) > 2.2) continue;
      const minD = c.r + radius;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz < minD * minD) {
        return true;
      }
    }
    return false;
  }

  /**
   * Zero-allocation ground obstacle resolution into a caller-provided scratch object.
   */
  resolveInto(
    x: number,
    z: number,
    radius = 0.46,
    extraBoxes: ObstacleBox[] | undefined,
    out: { x: number; z: number; hit: boolean },
  ): { x: number; z: number; hit: boolean } {
    let rx = x;
    let rz = z;
    let hit = false;
    const radiusSq = radius * radius;

    const testBox = (b: ObstacleBox) => {
      if ((b.minY ?? -2) > 2.2) return;
      const closestX = rx < b.minX ? b.minX : rx > b.maxX ? b.maxX : rx;
      const closestZ = rz < b.minZ ? b.minZ : rz > b.maxZ ? b.maxZ : rz;
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radiusSq) {
        hit = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist + 0.02;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(rx - b.minX);
          const dRight = Math.abs(b.maxX - rx);
          const dTop = Math.abs(rz - b.minZ);
          const dBot = Math.abs(b.maxZ - rz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) rx = b.minX - radius - 0.02;
          else if (m === dRight) rx = b.maxX + radius + 0.02;
          else if (m === dTop) rz = b.minZ - radius - 0.02;
          else rz = b.maxZ + radius + 0.02;
        }
      }
    };

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.boxes.length; i++) {
        testBox(this.boxes[i]);
      }
      if (extraBoxes) {
        for (let i = 0; i < extraBoxes.length; i++) {
          testBox(extraBoxes[i]);
        }
      }
      for (let i = 0; i < this.circles.length; i++) {
        const c = this.circles[i];
        if ((c.minY ?? -2) > 2.2) continue;
        const minD = c.r + radius;
        const dx = rx - c.x;
        const dz = rz - c.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD) {
          hit = true;
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minD - dist + 0.02;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += minD + 0.05;
          }
        }
      }
    }

    out.x = rx;
    out.z = rz;
    out.hit = hit;
    return out;
  }

  /**
   * Zero-allocation 3D camera collision resolver supporting roofs, overhead arches, trees, stages & stands.
   */
  resolveCamera3D(
    x: number,
    y: number,
    z: number,
    radius = 0.95,
    extraBoxes: ObstacleBox[] | undefined,
    out: { x: number; y: number; z: number; hit: boolean },
  ): { x: number; y: number; z: number; hit: boolean } {
    let rx = x;
    let ry = y;
    let rz = z;
    let hit = false;
    const radiusSq = radius * radius;

    const testBox3D = (b: ObstacleBox) => {
      const bMinY = b.minY ?? -2;
      const bMaxY = b.maxY ?? 6.5;
      if (ry + radius <= bMinY || ry - radius >= bMaxY) return;

      const closestX = rx < b.minX ? b.minX : rx > b.maxX ? b.maxX : rx;
      const closestZ = rz < b.minZ ? b.minZ : rz > b.maxZ ? b.maxZ : rz;
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radiusSq) {
        hit = true;
        const topDist = bMaxY + radius - ry;
        if (topDist > 0 && topDist < 0.85 && ry > bMinY + 0.8) {
          ry = bMaxY + radius + 0.06;
          return;
        }
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist + 0.06;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dLeft = Math.abs(rx - b.minX);
          const dRight = Math.abs(b.maxX - rx);
          const dTop = Math.abs(rz - b.minZ);
          const dBot = Math.abs(b.maxZ - rz);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) rx = b.minX - radius - 0.06;
          else if (m === dRight) rx = b.maxX + radius + 0.06;
          else if (m === dTop) rz = b.minZ - radius - 0.06;
          else rz = b.maxZ + radius + 0.06;
        }
      }
    };

    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < this.boxes.length; i++) {
        testBox3D(this.boxes[i]);
      }
      if (extraBoxes) {
        for (let i = 0; i < extraBoxes.length; i++) {
          testBox3D(extraBoxes[i]);
        }
      }
      for (let i = 0; i < this.circles.length; i++) {
        const c = this.circles[i];
        const cMinY = c.minY ?? -2;
        const cMaxY = c.maxY ?? 10.5;
        if (ry + radius <= cMinY || ry - radius >= cMaxY) continue;
        const minD = c.r + radius;
        const dx = rx - c.x;
        const dz = rz - c.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD) {
          hit = true;
          const topDist = cMaxY + radius - ry;
          if (topDist > 0 && topDist < 0.85) {
            ry = cMaxY + radius + 0.06;
            continue;
          }
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = minD - dist + 0.06;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            rx += minD + 0.06;
          }
        }
      }
    }

    out.x = rx;
    out.y = ry;
    out.z = rz;
    out.hit = hit;
    return out;
  }

  /**
   * Pushes an agent smoothly out of any overlapping box or circle obstacle.
   * Runs 2 relaxation passes so corner intersections resolve cleanly with zero clipping.
   */
  resolve(
    x: number,
    z: number,
    radius = 0.46,
    extraBoxes?: ObstacleBox[],
  ): { x: number; z: number; hit: boolean } {
    return this.resolveInto(x, z, radius, extraBoxes, { x, z, hit: false });
  }
}

export interface StudInstance {
  x: number;
  y: number;
  z: number;
  color: number;
  scale?: number;
}

/**
 * Collects thousands of cylindrical LEGO studs across an entire diorama
 * and renders them in a single InstancedMesh draw call.
 */
export class StudBatcher {
  private studs: StudInstance[] = [];

  add(x: number, y: number, z: number, color: number, scale = 1) {
    this.studs.push({ x, y, z, color, scale });
  }

  addGridOnRect(
    cx: number,
    topY: number,
    cz: number,
    w: number,
    d: number,
    color: number,
    pitch = STUD_PITCH,
    scale = 1,
  ) {
    const cols = Math.max(1, Math.floor((w - 0.12) / pitch));
    const rows = Math.max(1, Math.floor((d - 0.12) / pitch));
    const startX = cx - ((cols - 1) * pitch) / 2;
    const startZ = cz - ((rows - 1) * pitch) / 2;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        this.studs.push({
          x: startX + c * pitch,
          y: topY,
          z: startZ + r * pitch,
          color,
          scale,
        });
      }
    }
  }

  flush(
    _parent: THREE.Object3D,
    _tracker: ResourceTracker,
    _mats: LegoMaterialBank,
    _castShadow = false,
  ) {
    // Pure sculpted voxel diorama style — circular LEGO studs are intentionally disabled!
    this.studs.length = 0;
  }
}

/**
 * Adds a satin-doff LEGO brick positioned with bottom resting cleanly on `bottomY`.
 * Optionally stamps top cylindrical studs into `studs`.
 */
export function addLegoBrick(
  parent: THREE.Object3D,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  x: number,
  bottomY: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
  opts?: {
    studs?: StudBatcher;
    studPitch?: number;
    studScale?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    noBump?: boolean;
    rotY?: number;
    surface?: PbrSurfaceKind;
    uvRepeat?: [number, number];
  },
): THREE.Mesh {
  const geo = mats.getBoxGeo(w, h, d);
  const mat = mats.plastic(color, {
    emissive: opts?.emissive,
    emissiveIntensity: opts?.emissiveIntensity,
    transparent: opts?.transparent,
    opacity: opts?.opacity,
    roughness: opts?.roughness,
    metalness: opts?.metalness,
    clearcoat: opts?.clearcoat,
    noBump: opts?.noBump,
    surface: opts?.surface,
    uvRepeat: opts?.uvRepeat,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, bottomY + h / 2, z);
  if (opts?.rotY) mesh.rotation.y = opts.rotY;
  mesh.castShadow = opts?.castShadow ?? true;
  mesh.receiveShadow = opts?.receiveShadow ?? true;
  parent.add(mesh);

  if (opts?.studs && !opts.rotY) {
    opts.studs.addGridOnRect(
      x,
      bottomY + h,
      z,
      w,
      d,
      color,
      opts.studPitch ?? STUD_PITCH,
      opts.studScale ?? 1,
    );
  }
  return mesh;
}

let sharedMinifigFaceTex: THREE.CanvasTexture | null = null;

/**
 * Shared LEGO smiling face CanvasTexture for minifigures (cached globally).
 */
export function createMinifigFaceTexture(_tracker: ResourceTracker): THREE.CanvasTexture {
  if (sharedMinifigFaceTex) return sharedMinifigFaceTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm natural peach skin tone (pure sculpted voxel character, zero LEGO yellow!)
    ctx.fillStyle = '#EFC6A2';
    ctx.fillRect(0, 0, 128, 128);
    // Crisp voxel character eyes
    ctx.fillStyle = '#1E1B2E';
    ctx.fillRect(42, 46, 12, 14);
    ctx.fillRect(74, 46, 12, 14);
    // Soft eye catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(45, 48, 4, 4);
    ctx.fillRect(77, 48, 4, 4);
    // Subtle friendly smile
    ctx.fillStyle = '#8C5242';
    ctx.fillRect(54, 74, 20, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sharedMinifigFaceTex = tex;
  return tex;
}

interface MinifigGeoPool {
  leg: THREE.BoxGeometry;
  hips: THREE.BoxGeometry;
  torso: THREE.BoxGeometry;
  chestPrint: THREE.BoxGeometry;
  arm: THREE.BoxGeometry;
  hand: THREE.BoxGeometry;
  head: THREE.BoxGeometry;
  capDome: THREE.BoxGeometry;
  capBrim: THREE.BoxGeometry;
  helmetDome: THREE.BoxGeometry;
  helmetRidge: THREE.BoxGeometry;
  helmetRim: THREE.BoxGeometry;
  hairTop: THREE.BoxGeometry;
  hairBack: THREE.BoxGeometry;
  pack: THREE.BoxGeometry;
  packPocket: THREE.BoxGeometry;
  alert: THREE.OctahedronGeometry;
}

let sharedMinifigGeos: MinifigGeoPool | null = null;

function getMinifigGeoPool(): MinifigGeoPool {
  if (sharedMinifigGeos) return sharedMinifigGeos;
  sharedMinifigGeos = {
    leg: new THREE.BoxGeometry(0.14, 0.34, 0.16),
    hips: new THREE.BoxGeometry(0.32, 0.09, 0.17),
    torso: new THREE.BoxGeometry(0.32, 0.38, 0.19),
    chestPrint: new THREE.BoxGeometry(0.22, 0.08, 0.02),
    arm: new THREE.BoxGeometry(0.09, 0.3, 0.1),
    hand: new THREE.BoxGeometry(0.085, 0.085, 0.09),
    head: new THREE.BoxGeometry(0.27, 0.27, 0.27),
    capDome: new THREE.BoxGeometry(0.29, 0.11, 0.29),
    capBrim: new THREE.BoxGeometry(0.26, 0.04, 0.16),
    helmetDome: new THREE.BoxGeometry(0.31, 0.14, 0.31),
    helmetRidge: new THREE.BoxGeometry(0.07, 0.05, 0.31),
    helmetRim: new THREE.BoxGeometry(0.34, 0.04, 0.34),
    hairTop: new THREE.BoxGeometry(0.31, 0.09, 0.3),
    hairBack: new THREE.BoxGeometry(0.3, 0.18, 0.09),
    pack: new THREE.BoxGeometry(0.26, 0.34, 0.14),
    packPocket: new THREE.BoxGeometry(0.2, 0.14, 0.06),
    alert: new THREE.OctahedronGeometry(0.16, 0),
  };
  return sharedMinifigGeos;
}

export interface LegoMinifigParts {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  alertSprite: THREE.Mesh;
}

/**
 * Articulated Sculpted Voxel Attendee Character (pure matte voxel blocks, zero LEGO studs/plastic!).
 */
export function buildLegoMinifig(
  _tracker: ResourceTracker,
  mats: LegoMaterialBank,
  faceTex: THREE.CanvasTexture,
  shirtColor: number,
  pantsColor: number,
  hatStyle: 'hair' | 'cap' | 'helmet' | 'none',
  hatColor: number,
  hasBackpack = false,
  seated = false,
): LegoMinifigParts {
  const group = new THREE.Group();
  const geos = getMinifigGeoPool();

  if (!seated) {
    mats.addContactShadow(group, 0, 0, 0, 0.72, 0.62, 0.48);
  }

  const skinMat = mats.plastic(TIX_LEGO.MINIFIG_YELLOW, {
    roughness: 0.78,
    clearcoat: 0,
    noBump: true,
    surface: 'fabric',
  });
  const shirtMat = mats.plastic(shirtColor, {
    roughness: 0.8,
    clearcoat: 0,
    noBump: true,
    surface: 'fabric',
  });
  const pantsMat = mats.plastic(pantsColor, {
    roughness: 0.84,
    clearcoat: 0,
    noBump: true,
    surface: 'fabric',
  });
  const hatMat = mats.plastic(hatColor, {
    roughness: 0.8,
    clearcoat: 0,
    noBump: true,
    surface: 'fabric',
  });

  // Legs (pivoted at hip for walking stride or bent 90 deg forward when seated)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.085, 0.34, 0);
  const leftLegMesh = new THREE.Mesh(geos.leg, pantsMat);
  leftLegMesh.position.y = -0.17;
  leftLegMesh.castShadow = !seated;
  leftLegPivot.add(leftLegMesh);
  if (seated) {
    leftLegPivot.rotation.x = -Math.PI / 2;
    leftLegPivot.position.z = 0.02;
  }

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.085, 0.34, 0);
  const rightLegMesh = new THREE.Mesh(geos.leg, pantsMat);
  rightLegMesh.position.y = -0.17;
  rightLegMesh.castShadow = !seated;
  rightLegPivot.add(rightLegMesh);
  if (seated) {
    rightLegPivot.rotation.x = -Math.PI / 2;
    rightLegPivot.position.z = 0.02;
  }

  const hips = new THREE.Mesh(geos.hips, pantsMat);
  hips.position.y = 0.36;
  hips.castShadow = !seated;

  // Crisp sculpted voxel torso
  const torso = new THREE.Mesh(geos.torso, shirtMat);
  torso.position.y = 0.59;
  torso.castShadow = true;

  // Subtle TixFly chest stripe badge
  const chestPrint = new THREE.Mesh(
    geos.chestPrint,
    mats.plastic(shirtColor === TIX_LEGO.LIME ? TIX_LEGO.DEEP : TIX_LEGO.LIME),
  );
  chestPrint.position.set(0, 0.63, 0.105);

  // Articulated voxel arms + block hands
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.21, 0.73, 0);
  const leftArmMesh = new THREE.Mesh(geos.arm, shirtMat);
  leftArmMesh.position.y = -0.13;
  leftArmMesh.rotation.z = 0.08;
  const leftHand = new THREE.Mesh(geos.hand, skinMat);
  leftHand.position.set(-0.015, -0.29, 0.01);
  leftArmPivot.add(leftArmMesh, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.21, 0.73, 0);
  const rightArmMesh = new THREE.Mesh(geos.arm, shirtMat);
  rightArmMesh.position.y = -0.13;
  rightArmMesh.rotation.z = -0.08;
  const rightHand = new THREE.Mesh(geos.hand, skinMat);
  rightHand.position.set(0.015, -0.29, 0.01);
  rightArmPivot.add(rightArmMesh, rightHand);

  // Square sculpted voxel head with face on +Z (face index 4 on BoxGeometry, ZERO headStud!)
  const headFaceMat = mats.getMinifigFaceMat(faceTex);
  const head = new THREE.Mesh(geos.head, [skinMat, skinMat, skinMat, skinMat, headFaceMat, skinMat]);
  head.position.y = 0.935;
  head.castShadow = !seated;

  group.add(leftLegPivot, rightLegPivot, hips, torso, chestPrint, leftArmPivot, rightArmPivot, head);

  // Voxel headgear
  if (hatStyle === 'cap') {
    const dome = new THREE.Mesh(geos.capDome, hatMat);
    dome.position.y = 1.09;
    const brim = new THREE.Mesh(geos.capBrim, hatMat);
    brim.position.set(0, 1.045, 0.14);
    group.add(dome, brim);
  } else if (hatStyle === 'helmet') {
    const dome = new THREE.Mesh(geos.helmetDome, hatMat);
    dome.position.y = 1.07;
    const ridge = new THREE.Mesh(geos.helmetRidge, hatMat);
    ridge.position.y = 1.15;
    const rim = new THREE.Mesh(geos.helmetRim, hatMat);
    rim.position.y = 1.01;
    group.add(dome, ridge, rim);
  } else if (hatStyle === 'hair') {
    const hairTop = new THREE.Mesh(geos.hairTop, hatMat);
    hairTop.position.set(0, 1.095, -0.01);
    const hairBack = new THREE.Mesh(geos.hairBack, hatMat);
    hairBack.position.set(0, 0.97, -0.135);
    group.add(hairTop, hairBack);
  }

  // Explorer backpack
  if (hasBackpack) {
    const pack = new THREE.Mesh(geos.pack, mats.plastic(TIX_LEGO.PURPLE));
    pack.position.set(0, 0.62, -0.16);
    pack.castShadow = !seated;
    const packPocket = new THREE.Mesh(geos.packPocket, mats.plastic(TIX_LEGO.LIME));
    packPocket.position.set(0, 0.56, -0.24);
    group.add(pack, packPocket);
  }

  // Simulation alert crystal
  const alertMat = mats.plastic(TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.65,
  });
  const alertSprite = new THREE.Mesh(geos.alert, alertMat);
  alertSprite.position.y = 1.56;
  alertSprite.visible = false;
  group.add(alertSprite);

  return {
    group,
    leftLeg: leftLegPivot,
    rightLeg: rightLegPivot,
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    alertSprite,
  };
}

/**
 * Sculpted Chunky Stepped Voxel Cloud directly inspired by the floating island artwork:
 * Pure sunlit white pyramid blocks with cool slate-blue underside shadow base + floating voxel puffs.
 */
export function buildLegoCloud(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  scale = 1,
): THREE.Group {
  const cloud = new THREE.Group();
  const whiteMat = mats.plastic(TIX_LEGO.WHITE, { roughness: 0.78 });
  const shadeMat = mats.plastic(TIX_LEGO.CLOUD_SHADE, { roughness: 0.84 });
  // Strictly non-overlapping vertical & horizontal voxel tiers (ZERO coplanar Z-fighting!)
  const layers: Array<[number, number, number, number, number, number, boolean]> = [
    // Cool-shaded underside base tier (y: -0.20 .. +0.20) + strictly separate side puffs
    [0, 0, 0, 4.2, 0.4, 1.78, true],
    [-2.52, 0.04, 0.14, 0.8, 0.34, 1.18, true],
    [2.52, 0.03, -0.1, 0.8, 0.34, 1.14, true],
    // Crisp sunlit white stepped pyramid tiers cleanly stacked (zero Y overlap!)
    [-0.1, 0.43, 0.02, 3.5, 0.46, 1.52, false],
    [-0.58, 0.89, -0.04, 2.0, 0.46, 1.28, false],
    [1.06, 0.87, 0.1, 1.2, 0.42, 1.02, false],
    [-0.24, 1.35, 0.0, 1.34, 0.46, 1.0, false],
    [-0.1, 1.77, -0.04, 0.7, 0.38, 0.68, false],
    // Tiny drifting micro-voxel cloud wisps cleanly clear of main cloud
    [-3.42, 0.56, 0.24, 0.52, 0.18, 0.34, false],
    [3.38, 0.78, -0.18, 0.42, 0.16, 0.32, false],
  ];
  for (const [x, y, z, w, h, d, isBase] of layers) {
    const b = new THREE.Mesh(mats.getBoxGeo(w, h, d), isBase ? shadeMat : whiteMat);
    b.position.set(x, y, z);
    cloud.add(b);
  }
  cloud.scale.setScalar(scale);
  return cloud;
}

/**
 * Seamless, Beveled Single-Mesh 3D Sculpted Teardrop Map Pin (inspired by image_cb817637.png).
 * Uses exact mathematical circle-to-tip tangents + circular cutout hole + smooth ExtrudeGeometry bevel,
 * completely eliminating intersecting Cone+Torus artifacts!
 * Bottom tip rests cleanly at y = 0; top crown reaches y ≈ 1.41 * scale.
 */
export function buildSeamlessMapPin(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  color: number,
  scale = 1,
): THREE.Group {
  const pinGroup = new THREE.Group();

  const R = 0.44;
  const cy = 0.92;
  const tipY = 0.02;
  // Exact tangent angle from tip (0, tipY) to upper circle (0, cy) of radius R
  const dy = cy - tipY;
  const sinAlpha = R / dy;
  const alpha = Math.asin(sinAlpha);
  const startAngle = -alpha; // right-side tangent point
  const endAngle = Math.PI + alpha; // left-side tangent point (CCW arc around top)

  const shape = new THREE.Shape();
  shape.moveTo(0, tipY);
  shape.lineTo(Math.cos(startAngle) * R, cy + Math.sin(startAngle) * R);
  shape.absarc(0, cy, R, startAngle, endAngle, false);
  shape.lineTo(0, tipY);

  // Clean circular through-hole in the pin head
  const hole = new THREE.Path();
  hole.absarc(0, cy, 0.185, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const depth = 0.18;
  const geo = tracker.trackGeo(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.055,
      bevelSegments: 4,
      curveSegments: 28,
    }),
  );
  // Center extrusion cleanly along Z = 0
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();

  const pinMat = mats.plastic(color, { roughness: 0.52, noBump: true });
  const pinMesh = new THREE.Mesh(geo, pinMat);
  pinMesh.castShadow = true;
  pinMesh.receiveShadow = true;
  pinGroup.add(pinMesh);

  pinGroup.scale.setScalar(scale);
  return pinGroup;
}

/**
 * Seamless 3D LEGO Map Pin Plot Marker (inspired directly by image_cb817637.png)
 * hovering over empty TixFly module plots so users immediately spot buildable slots!
 */
export function buildLegoPlotMarker(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  accentColor: number,
): { group: THREE.Group; pin: THREE.Object3D } {
  const group = new THREE.Group();

  // Studded square brick outline pad
  const padColor = TIX_LEGO.PURPLE;
  const padH = 0.14;
  const padOuter = 3.2;
  const thick = 0.32;

  const borders: Array<[number, number, number, number]> = [
    [0, -padOuter / 2 + thick / 2, padOuter, thick],
    [0, padOuter / 2 - thick / 2, padOuter, thick],
    [-padOuter / 2 + thick / 2, 0, thick, padOuter - thick * 2],
    [padOuter / 2 - thick / 2, 0, thick, padOuter - thick * 2],
  ];
  for (const [bx, bz, bw, bd] of borders) {
    addLegoBrick(group, tracker, mats, bx, 0, bz, bw, padH, bd, padColor, {
      castShadow: false,
      receiveShadow: true,
    });
  }

  // Crisp square voxel corner accents (zero circular LEGO studs!)
  const cornerMat = mats.plastic(TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.25,
    noBump: true,
  });
  const cornerVoxelGeo = tracker.trackGeo(new THREE.BoxGeometry(0.28, 0.12, 0.28));
  [
    [-1.44, -1.44],
    [1.44, -1.44],
    [-1.44, 1.44],
    [1.44, 1.44],
  ].forEach(([cx, cz]) => {
    const cs = new THREE.Mesh(cornerVoxelGeo, cornerMat);
    cs.position.set(cx, padH + 0.06, cz);
    group.add(cs);
  });

  // Ground contact shadow directly beneath the hovering sculpted pin
  mats.addContactShadow(group, 0, 0.01, 0, 1.1, 1.1, 0.36);

  // Seamless sculpted single-mesh teardrop map pin (ZERO intersecting cones/toruses!)
  const pin = buildSeamlessMapPin(tracker, mats, accentColor, 1.05);
  pin.position.y = 0.48;
  group.add(pin);

  return { group, pin };
}

/**
 * Sculpted Stepped Voxel Pine Tree with flared voxel roots, asymmetric tiered blocky boughs,
 * sunlit chartreuse-lime upper tips, and deep shadowed spruce underside voxels.
 */
export function buildLegoPineTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  colorHex: number,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  mats.addContactShadow(tree, 0, 0, 0, 2.95, 2.95, 0.54);

  // Flared gnarled voxel trunk & strictly non-overlapping root buttresses (zero coplanar seams!)
  addLegoBrick(tree, tracker, mats, 0, 0, 0, 0.54, 0.96, 0.54, TIX_LEGO.BARK_RICH, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, -0.44, 0.01, 0.08, 0.32, 0.42, 0.32, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.44, 0.01, -0.08, 0.32, 0.38, 0.32, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.06, 0.01, 0.44, 0.3, 0.32, 0.3, TIX_LEGO.BARK_RICH, { surface: 'wood' });

  const deepColor = colorHex === TIX_LEGO.PINE_TEAL ? TIX_LEGO.PINE_TEAL : TIX_LEGO.LEAF_DEEP;
  const midColor = TIX_LEGO.LEAF_MID;
  const topColor = TIX_LEGO.LEAF_SUNLIT;

  // Strictly stacked multi-tiered blocky voxel boughs (ZERO overlapping Y planes!)
  const voxelTiers: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.96, 0, 2.32, 0.44, 2.32, deepColor],
    [-0.12, 1.4, 0.1, 1.94, 0.44, 1.86, midColor],
    [0.08, 1.84, -0.08, 1.66, 0.42, 1.66, deepColor],
    [-0.06, 2.26, 0.06, 1.38, 0.42, 1.36, midColor],
    [0.04, 2.68, -0.04, 1.08, 0.4, 1.08, midColor],
    [-0.02, 3.08, 0.02, 0.78, 0.38, 0.78, topColor],
    [0, 3.46, 0, 0.46, 0.34, 0.46, topColor],
    // Cleanly proud asymmetric voxel accents flush outside the boughs (zero coplanar overlap!)
    [1.34, 1.04, 0.36, 0.34, 0.32, 0.48, topColor],
    [-1.24, 1.48, -0.34, 0.32, 0.32, 0.44, topColor],
    [0.86, 2.32, 0.38, 0.32, 0.28, 0.38, topColor],
  ];
  for (const [x, y, z, w, h, d, col] of voxelTiers) {
    addLegoBrick(tree, tracker, mats, x, y, z, w, h, d, col, { surface: 'grass' });
  }

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Iconic Sunlit Voxel Island Oak Tree directly inspired by the hero tree in image_a046d4cf.png:
 * Sculpted terracotta-chestnut trunk with flaring exposed voxel roots + dramatic multi-tiered
 * calm sunlit crown, moss mid-blocks, and deep shadowed lower canopy voxels.
 */
export function buildLegoOakTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  leafColor: number,
  accentLeafColor: number,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  mats.addContactShadow(tree, 0, 0, 0, 3.1, 3.1, 0.54);

  // Sculpted gnarled voxel roots & flaring terracotta-brown trunk (strictly non-overlapping!)
  addLegoBrick(tree, tracker, mats, 0, 0, 0, 0.7, 1.84, 0.7, TIX_LEGO.BARK_RICH, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, -0.56, 0.01, 0.14, 0.4, 0.68, 0.4, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.56, 0.01, -0.14, 0.4, 0.62, 0.4, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.1, 0.01, 0.56, 0.4, 0.54, 0.4, TIX_LEGO.BARK_RICH, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, -0.12, 0.01, -0.56, 0.38, 0.5, 0.38, TIX_LEGO.TERRACOTTA_DARK, { surface: 'wood' });
  // Outer root claws strictly abutting outside primary roots
  addLegoBrick(tree, tracker, mats, -0.92, 0.015, 0.24, 0.3, 0.28, 0.3, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.92, 0.015, -0.22, 0.3, 0.26, 0.3, TIX_LEGO.TERRACOTTA_DARK, { surface: 'wood' });
  // Branch elbows strictly outside the upper trunk
  addLegoBrick(tree, tracker, mats, -0.58, 1.38, 0.12, 0.42, 0.46, 0.4, TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  addLegoBrick(tree, tracker, mats, 0.58, 1.44, -0.12, 0.42, 0.4, 0.4, TIX_LEGO.BARK_RICH, { surface: 'wood' });

  const sunlit = accentLeafColor === TIX_LEGO.LIME ? TIX_LEGO.LEAF_SUNLIT : TIX_LEGO.LEAF_SUNLIT;
  const mid = leafColor === TIX_LEGO.GRASS_DARK ? TIX_LEGO.LEAF_MID : TIX_LEGO.LEAF_MID;
  const deep = TIX_LEGO.LEAF_DEEP;

  // Strictly stacked multi-cube voxel canopy (zero shared Y/X/Z coplanar faces!)
  const canopyBlocks: Array<[number, number, number, number, number, number, number]> = [
    // Deep shadowed lower canopy mass (y: 1.84 .. 2.40) + proud side wings
    [0, 1.84, 0, 2.48, 0.56, 2.28, deep],
    [-1.44, 1.92, 0.34, 0.38, 0.44, 0.96, deep],
    [1.44, 1.96, -0.32, 0.38, 0.42, 0.98, deep],
    // Calm mid-green stepped voxel volumes (y: 2.40 .. 2.98)
    [-0.14, 2.4, 0.1, 2.34, 0.58, 2.18, mid],
    [1.22, 2.46, 0.38, 0.36, 0.48, 0.88, mid],
    [-1.48, 2.5, -0.28, 0.34, 0.44, 0.86, mid],
    // Sunlit top voxel crown catching warm sunlight (y: 2.98 .. 4.30)
    [0.18, 2.98, -0.06, 1.92, 0.56, 1.78, sunlit],
    [-1.02, 3.04, 0.28, 0.46, 0.46, 0.92, sunlit],
    [0.06, 3.54, -0.04, 1.24, 0.44, 1.16, sunlit],
    [-0.2, 3.98, 0.1, 0.68, 0.34, 0.68, sunlit],
  ];
  for (const [x, y, z, w, h, d, col] of canopyBlocks) {
    addLegoBrick(tree, tracker, mats, x, y, z, w, h, d, col, { surface: 'grass' });
  }

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Sculpted Voxel Palm Tree with stepped leaning terracotta-wood trunk segments,
 * flared root anchor, warm coconuts, and layered sunlit-lime/emerald blocky fronds.
 */
export function buildLegoPalmTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  scale = 1,
  leanDir = 0.15,
): THREE.Group {
  const palm = new THREE.Group();
  mats.addContactShadow(palm, 0.25, 0, 0, 2.6, 2.6, 0.44);
  const trunkMat = mats.plastic(TIX_LEGO.WOOD_LIGHT, { surface: 'wood' });
  const rootMat = mats.plastic(TIX_LEGO.WOOD_WARM, { surface: 'wood' });
  const frondLightMat = mats.plastic(TIX_LEGO.LEAF_SUNLIT, { surface: 'grass' });
  const frondDeepMat = mats.plastic(TIX_LEGO.LEAF_MID, { surface: 'grass' });
  const cocoMat = mats.plastic(TIX_LEGO.BARK_RICH, { surface: 'wood' });

  // Flared voxel root base
  const rootBase = new THREE.Mesh(mats.getBoxGeo(0.68, 0.32, 0.68), rootMat);
  rootBase.position.set(0, 0.16, 0);
  rootBase.castShadow = true;
  rootBase.receiveShadow = true;
  palm.add(rootBase);

  for (let seg = 0; seg < 5; seg++) {
    const bw = 0.42 - seg * 0.032;
    const segMesh = new THREE.Mesh(mats.getBoxGeo(bw, 0.84, bw), seg % 2 === 0 ? trunkMat : rootMat);
    segMesh.position.set(seg * leanDir * 0.55, 0.44 + seg * 0.78, 0);
    segMesh.rotation.z = -leanDir * (seg + 1) * 0.24;
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    palm.add(segMesh);
  }

  const crown = new THREE.Group();
  crown.position.set(4 * leanDir * 0.55, 4.12, 0);

  // Blocky voxel coconuts
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(mats.getBoxGeo(0.28, 0.28, 0.28), cocoMat);
    coco.position.set(Math.cos(ang) * 0.24, -0.14, Math.sin(ang) * 0.24);
    crown.add(coco);
  }

  // 7 stepped sunlit voxel palm fronds
  for (let f = 0; f < 7; f++) {
    const ang = (f / 7) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.rotation.y = ang;
    const leaf1 = new THREE.Mesh(mats.getBoxGeo(1.12, 0.18, 0.48), f % 2 === 0 ? frondLightMat : frondDeepMat);
    leaf1.position.set(0.65, 0.14, 0);
    leaf1.rotation.z = 0.14;
    leaf1.castShadow = true;
    const leaf2 = new THREE.Mesh(mats.getBoxGeo(0.98, 0.15, 0.36), frondLightMat);
    leaf2.position.set(1.48, -0.08, 0);
    leaf2.rotation.z = -0.3;
    leaf2.castShadow = true;
    const leafTip = new THREE.Mesh(mats.getBoxGeo(0.48, 0.12, 0.24), frondDeepMat);
    leafTip.position.set(2.02, -0.36, 0);
    leafTip.rotation.z = -0.58;
    frond.add(leaf1, leaf2, leafTip);
    crown.add(frond);
  }
  palm.add(crown);
  palm.scale.setScalar(scale);
  return palm;
}

/**
 * Sculpted Stepped Sandstone, Terracotta & Slate Voxel Crag Spire with mossy grass caps
 * (directly modeled after the dramatic central & flank rocky outcrops in image_a046d4cf.png).
 */
export function buildVoxelRockCrag(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  scale = 1,
  seed = 17,
): THREE.Group {
  const crag = new THREE.Group();
  let s = (seed * 7919 + 101) % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Warm earthy brown rock strata (deep cocoa -> sienna -> umber -> terracotta -> sandstone)
  const strataCols = [
    TIX_LEGO.BARK_RICH,
    TIX_LEGO.TERRACOTTA_DARK,
    TIX_LEGO.WOOD_WARM,
    TIX_LEGO.TERRACOTTA,
    TIX_LEGO.SANDSTONE_GOLD,
  ];

  // Stepped wide base terrace with strictly non-overlapping upper blocks (ZERO Z-fighting!)
  addLegoBrick(crag, tracker, mats, 0, 0, 0, 2.84, 0.84, 2.52, TIX_LEGO.BARK_RICH, { surface: 'rock' });
  // Left shoulder: x in [-1.36, +0.02], Right ledge: x in [+0.08, +1.36] -> clean 0.06 gap!
  addLegoBrick(crag, tracker, mats, -0.67, 0.84, 0.04, 1.38, 0.94, 1.72, TIX_LEGO.TERRACOTTA_DARK, { surface: 'rock' });
  addLegoBrick(crag, tracker, mats, 0.72, 0.84, -0.18, 1.28, 0.62, 1.44, TIX_LEGO.TERRACOTTA, { surface: 'rock' });

  // Tall stepped earthy-brown sandstone monolith spire stacked cleanly above the left shoulder
  const tiers = 4 + Math.floor(rand() * 2);
  let curY = 1.78;
  for (let t = 0; t < tiers; t++) {
    const shrink = 1 - t * 0.19;
    const w = Math.max(0.54, 1.32 * shrink);
    const d = Math.max(0.54, 1.4 * shrink);
    const h = 0.7 + rand() * 0.32;
    const ox = -0.66 + (rand() - 0.5) * 0.18;
    const oz = 0.04 + (rand() - 0.5) * 0.18;
    const col = strataCols[Math.min(strataCols.length - 1, Math.floor((t / tiers) * strataCols.length) + 1)];
    addLegoBrick(crag, tracker, mats, ox, curY, oz, w, h, d, col, { surface: 'rock' });
    curY += h;
  }

  // Calm mossy voxel caps perched cleanly on top of the right ledge & front boulder (zero overlap!)
  addLegoBrick(crag, tracker, mats, 0.72, 1.46, -0.18, 1.34, 0.22, 1.48, TIX_LEGO.LEAF_SUNLIT, { surface: 'grass' });
  addLegoBrick(crag, tracker, mats, 0.92, 0.01, 1.56, 0.72, 0.52, 0.64, TIX_LEGO.WOOD_WARM, { surface: 'rock' });
  addLegoBrick(crag, tracker, mats, 0.92, 0.53, 1.56, 0.74, 0.16, 0.66, TIX_LEGO.LEAF_MID, { surface: 'grass' });

  crag.scale.setScalar(scale);
  return crag;
}

/**
 * Standalone Mossy Stepped Voxel Sea-Stack Islet rising from the turquoise ocean
 * with crisp non-overlapping white shoreline foam segments (zero Z-fighting!).
 */
export function buildVoxelSeaIslet(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  radius = 2.2,
  height = 2.4,
  seed = 31,
): THREE.Group {
  const islet = new THREE.Group();
  let s = (seed * 4871 + 53) % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Crisp non-overlapping white shoreline foam blocks resting cleanly above the water surface
  const foamMat = mats.plastic(TIX_LEGO.FOAM_WHITE, {
    roughness: 0.78,
    noBump: true,
    transparent: true,
    opacity: 0.86,
  });
  foamMat.depthWrite = false;
  foamMat.polygonOffset = true;
  foamMat.polygonOffsetFactor = -1;
  foamMat.polygonOffsetUnits = -1;
  const foamSegs = 10;
  for (let i = 0; i < foamSegs; i++) {
    const ang = (i / foamSegs) * Math.PI * 2;
    const rr = radius * (1.08 + (i % 2) * 0.08);
    const fw = radius * 0.42;
    const fd = radius * (0.24 + rand() * 0.1);
    const fm = new THREE.Mesh(mats.getBoxGeo(fw, 0.05, fd), foamMat);
    // Distinct Y micro-offset per ring slot ensures zero coplanar overlap
    fm.position.set(Math.cos(ang) * rr, 0.035 + (i % 4) * 0.007, Math.sin(ang) * rr);
    fm.rotation.y = -ang + Math.PI / 2;
    fm.receiveShadow = true;
    islet.add(fm);
  }

  // Clustered stepped earthy-brown rock & calm mossy vertical columns (strictly staggered!)
  const cols = 7;
  for (let c = 0; c < cols; c++) {
    const isCenter = c === 0;
    const ang = ((c - 1) / (cols - 1)) * Math.PI * 2;
    const dist = isCenter ? 0 : radius * 0.58;
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    const cw = radius * (isCenter ? 0.66 : 0.4 + (c % 2) * 0.08);
    const cd = radius * (isCenter ? 0.64 : 0.38 + ((c + 1) % 2) * 0.08);
    const ch = height * (isCenter ? 0.96 : 0.4 + rand() * 0.42);
    const rockH = ch * 0.44 + c * 0.025;
    const mossH = Math.max(0.28, ch - rockH);
    const baseY = -0.28 - c * 0.015;

    addLegoBrick(
      islet,
      tracker,
      mats,
      cx,
      baseY,
      cz,
      cw,
      rockH - baseY,
      cd,
      c % 2 === 0 ? TIX_LEGO.BARK_RICH : TIX_LEGO.TERRACOTTA_DARK,
      { surface: 'rock' },
    );
    addLegoBrick(
      islet,
      tracker,
      mats,
      cx,
      rockH,
      cz,
      cw * 0.94,
      mossH,
      cd * 0.94,
      c % 3 === 0 ? TIX_LEGO.LEAF_SUNLIT : c % 2 === 0 ? TIX_LEGO.LEAF_MID : TIX_LEGO.LEAF_DEEP,
      { surface: 'grass' },
    );
  }

  return islet;
}

/**
 * Builds a 100% solid, zero-Z-fighting tapered Floating Voxel Island Cliff Underbelly
 * with warm earthy brown/terracotta/sandstone strata + non-overlapping shoreline foam collar!
 */
export function buildFloatingIslandUnderbelly(
  parent: THREE.Object3D,
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  halfW: number,
  halfD: number,
  topY: number,
  waterY: number,
  seed = 77,
): void {
  let s = (seed * 6131 + 19) % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Warm earthy brown, sienna, terracotta & sandstone strata (zero cold grey Z-fighting!)
  const cliffColors = [
    TIX_LEGO.BARK_RICH,
    TIX_LEGO.TERRACOTTA_DARK,
    TIX_LEGO.WOOD_WARM,
    TIX_LEGO.TERRACOTTA,
    TIX_LEGO.SANDSTONE_GOLD,
  ];

  // 1. Cascading stepped cliff columns strictly OUTSIDE (halfW, halfD) and BELOW topY
  // Every column sits inside its own exact non-overlapping cell with distinct depth & topY!
  const countX = Math.max(4, Math.round((halfW * 2) / 3.8));
  const countZ = Math.max(4, Math.round((halfD * 2) / 3.8));
  const cellW = (halfW * 2) / countX;
  const cellD = (halfD * 2) / countZ;
  const spanY = Math.max(0.95, topY - waterY);

  const avoidWaterPlane = (y: number, minGap = 0.16) =>
    Math.abs(y - waterY) < minGap ? (y >= waterY ? waterY + minGap : waterY - minGap) : y;

  const placeEdgeCliff = (
    cx: number,
    cz: number,
    bw: number,
    bd: number,
    outDirX: number,
    outDirZ: number,
    idx: number,
    edgeBias: number,
  ) => {
    // Distinct staggered topY strictly below topY and clear of waterY so columns NEVER coplanar-fight!
    const colTopY = avoidWaterPlane(topY - 0.04 - (idx % 3) * 0.09, 0.14);
    const minSubmergedDrop = colTopY - (waterY - 0.48);
    const drop = Math.max(0.78, minSubmergedDrop, spanY * (0.86 + rand() * 0.34 + edgeBias * 0.22));
    const bottomY = colTopY - drop;
    const col = cliffColors[(idx + Math.floor(rand() * 2)) % cliffColors.length];
    addLegoBrick(parent, tracker, mats, cx, bottomY, cz, bw, drop, bd, col, {
      surface: 'rock',
      castShadow: false,
      receiveShadow: true,
    });

    // Sculpted sandstone relief tooth placed strictly PROUD outside the parent face (zero overlap!)
    if (rand() > 0.38) {
      const toothThick = 0.44 + rand() * 0.28;
      const toothH = Math.max(0.45, drop * (0.36 + rand() * 0.26));
      const toothTopY = avoidWaterPlane(colTopY - 0.2 - rand() * 0.24, 0.14);
      const tw = outDirX !== 0 ? toothThick : Math.max(0.6, bw * 0.52);
      const td = outDirZ !== 0 ? toothThick : Math.max(0.6, bd * 0.52);
      const tx = cx + outDirX * (bw * 0.5 + toothThick * 0.5 + 0.02);
      const tz = cz + outDirZ * (bd * 0.5 + toothThick * 0.5 + 0.02);
      addLegoBrick(parent, tracker, mats, tx, toothTopY - toothH, tz, tw, toothH, td, TIX_LEGO.SANDSTONE_GOLD, {
        surface: 'rock',
        castShadow: false,
      });
    }
  };

  // Front (+Z) & Back (-Z) perimeter cliffs strictly within [-halfW, +halfW]
  for (let i = 0; i < countX; i++) {
    const x = -halfW + (i + 0.5) * cellW;
    const bw = Math.max(0.8, cellW - 0.05);
    const centerFactor = 1 - Math.abs(x) / Math.max(1, halfW);

    const dFront = (i % 2 === 0 ? 1.65 : 2.15) + rand() * 0.3;
    placeEdgeCliff(x, halfD + dFront * 0.5 + 0.04, bw, dFront, 0, 1, i, centerFactor * 0.4);

    const dBack = (i % 2 === 1 ? 1.65 : 2.15) + rand() * 0.3;
    placeEdgeCliff(x, -(halfD + dBack * 0.5 + 0.04), bw, dBack, 0, -1, i + 7, centerFactor * 0.4);
  }

  // Left (-X) & Right (+X) perimeter cliffs strictly within [-halfD, +halfD]
  for (let j = 0; j < countZ; j++) {
    const z = -halfD + (j + 0.5) * cellD;
    const bd = Math.max(0.8, cellD - 0.05);
    const centerFactor = 1 - Math.abs(z) / Math.max(1, halfD);

    const wLeft = (j % 2 === 0 ? 1.65 : 2.15) + rand() * 0.3;
    placeEdgeCliff(-(halfW + wLeft * 0.5 + 0.04), z, wLeft, bd, -1, 0, j + 13, centerFactor * 0.4);

    const wRight = (j % 2 === 1 ? 1.65 : 2.15) + rand() * 0.3;
    placeEdgeCliff(halfW + wRight * 0.5 + 0.04, z, wRight, bd, 1, 0, j + 19, centerFactor * 0.4);
  }

  // 4 Dedicated Corner Cliff Pillars strictly in the outer corner quadrants (ZERO intersection with edges!)
  const cornerSize = 1.62;
  const corners: Array<[number, number, number]> = [
    [-(halfW + cornerSize * 0.5 + 0.08), -(halfD + cornerSize * 0.5 + 0.08), 1],
    [halfW + cornerSize * 0.5 + 0.08, -(halfD + cornerSize * 0.5 + 0.08), 2],
    [-(halfW + cornerSize * 0.5 + 0.08), halfD + cornerSize * 0.5 + 0.08, 3],
    [halfW + cornerSize * 0.5 + 0.08, halfD + cornerSize * 0.5 + 0.08, 4],
  ];
  for (const [cx, cz, idx] of corners) {
    const colTopY = avoidWaterPlane(topY - 0.14 - (idx % 2) * 0.08, 0.14);
    const drop = Math.max(0.78, colTopY - (waterY - 0.48), spanY * (0.88 + rand() * 0.25));
    addLegoBrick(
      parent,
      tracker,
      mats,
      cx,
      colTopY - drop,
      cz,
      cornerSize,
      drop,
      cornerSize,
      cliffColors[idx % cliffColors.length],
      { surface: 'rock', castShadow: false, receiveShadow: true },
    );
  }

  // 2. Stepped central tapering pedestal tiers tucked cleanly BELOW the island plinth & NEVER coplanar with waterY
  const tierStartY = avoidWaterPlane(topY - 0.36, 0.2);
  const depthTotal = Math.max(2.2, tierStartY - waterY + 1.55);
  const tiers = [
    { scaleW: 0.9, scaleD: 0.9, yOff: 0.34, col: TIX_LEGO.TERRACOTTA },
    { scaleW: 0.72, scaleD: 0.72, yOff: 0.68, col: TIX_LEGO.TERRACOTTA_DARK },
    { scaleW: 0.52, scaleD: 0.52, yOff: 1.0, col: TIX_LEGO.BARK_RICH },
  ];
  let prevY = tierStartY;
  for (const t of tiers) {
    const targetY = avoidWaterPlane(tierStartY - depthTotal * t.yOff, 0.18);
    const h = Math.max(0.38, prevY - targetY);
    addLegoBrick(
      parent,
      tracker,
      mats,
      0,
      targetY,
      0,
      halfW * 2 * t.scaleW,
      h,
      halfD * 2 * t.scaleD,
      t.col,
      { surface: 'rock', castShadow: false },
    );
    prevY = targetY;
  }

  // 3. Crisp Non-Overlapping Pixelated White Shoreline Foam Collar ringing the outer cliffs
  const foamMat = mats.plastic(TIX_LEGO.FOAM_WHITE, {
    roughness: 0.78,
    noBump: true,
    transparent: true,
    opacity: 0.84,
  });
  foamMat.depthWrite = false;
  foamMat.polygonOffset = true;
  foamMat.polygonOffsetFactor = -1;
  foamMat.polygonOffsetUnits = -1;
  const foamPad = 2.65;
  const foamStride = 2.5;
  let fIdx = 0;
  for (let x = -halfW - 1.2; x <= halfW + 1.2; x += foamStride) {
    const wF = 1.65 + rand() * 0.45;
    const dF = 0.68 + rand() * 0.42;
    const fy = waterY + 0.052 + (fIdx % 4) * 0.008;
    const mFront = new THREE.Mesh(mats.getBoxGeo(wF, 0.05, dF), foamMat);
    mFront.position.set(x, fy, halfD + foamPad + (rand() - 0.5) * 0.35);
    const mBack = new THREE.Mesh(mats.getBoxGeo(wF, 0.05, dF), foamMat);
    mBack.position.set(x, fy + 0.004, -halfD - foamPad + (rand() - 0.5) * 0.35);
    parent.add(mFront, mBack);
    fIdx++;
  }
  for (let z = -halfD - 1.2; z <= halfD + 1.2; z += foamStride) {
    const dF = 1.65 + rand() * 0.45;
    const wF = 0.68 + rand() * 0.42;
    const fy = waterY + 0.054 + (fIdx % 4) * 0.008;
    const mLeft = new THREE.Mesh(mats.getBoxGeo(wF, 0.05, dF), foamMat);
    mLeft.position.set(-halfW - foamPad + (rand() - 0.5) * 0.35, fy, z);
    const mRight = new THREE.Mesh(mats.getBoxGeo(wF, 0.05, dF), foamMat);
    mRight.position.set(halfW + foamPad + (rand() - 0.5) * 0.35, fy + 0.004, z);
    parent.add(mLeft, mRight);
    fIdx++;
  }
}

/**
 * TixFly LEGO Glamping Tent (Purple / White / Lime A-frame brick tent).
 */
export function buildLegoGlampingTent(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  primaryColor: number = TIX_LEGO.PURPLE,
  trimColor: number = TIX_LEGO.LIME,
): THREE.Group {
  const tent = new THREE.Group();
  mats.addContactShadow(tent, 0, 0, 0, 3.65, 3.45, 0.52);
  // Wooden studded deck platform
  addLegoBrick(tent, tracker, mats, 0, 0, 0, 3.0, 0.22, 2.8, TIX_LEGO.WOOD_LIGHT);
  // Stepped LEGO A-frame tent walls
  const tiers = [
    { y: 0.22, w: 2.5, h: 0.45, col: TIX_LEGO.WHITE },
    { y: 0.67, w: 2.05, h: 0.45, col: primaryColor },
    { y: 1.12, w: 1.55, h: 0.45, col: TIX_LEGO.WHITE },
    { y: 1.57, w: 1.05, h: 0.45, col: primaryColor },
    { y: 2.02, w: 0.55, h: 0.36, col: trimColor },
  ];
  for (const t of tiers) {
    addLegoBrick(tent, tracker, mats, 0, t.y, -0.1, t.w, t.h, 2.2, t.col);
  }
  // Dark doorway opening
  addLegoBrick(tent, tracker, mats, 0, 0.22, 1.02, 0.9, 1.25, 0.14, TIX_LEGO.DEEP);
  // Cute glowing lantern brick beside door
  addLegoBrick(tent, tracker, mats, 1.1, 0.22, 1.05, 0.26, 0.35, 0.26, TIX_LEGO.SUN_GOLD, {
    emissive: TIX_LEGO.SUN_GOLD,
    emissiveIntensity: 0.65,
  });
  return tent;
}

/**
 * TixFly LEGO Festival Food Truck / Shuttle Van (Purple, White & Lime bricks!).
 */
export function buildLegoFoodTruck(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  bodyColor: number = TIX_LEGO.PURPLE,
): THREE.Group {
  const van = new THREE.Group();
  mats.addContactShadow(van, 0, 0, 0, 2.75, 4.45, 0.56);
  // Chassis
  addLegoBrick(van, tracker, mats, 0, 0.26, 0, 2.0, 0.28, 3.8, TIX_LEGO.OBSIDIAN);
  // 4 LEGO tires + lime rims
  const wheelGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 12));
  const rimGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 10));
  const tireMat = mats.plastic(TIX_LEGO.OBSIDIAN, { roughness: 0.5 });
  const rimMat = mats.plastic(TIX_LEGO.LIME);
  [
    [-1.02, 1.15],
    [1.02, 1.15],
    [-1.02, -1.15],
    [1.02, -1.15],
  ].forEach(([wx, wz]) => {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(wx, 0.32, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.32, wz);
    van.add(tire, rim);
  });

  // Lower body
  addLegoBrick(van, tracker, mats, 0, 0.54, 0, 2.05, 0.68, 3.65, bodyColor);
  // Lime racing stripe
  addLegoBrick(van, tracker, mats, 0, 1.22, 0, 2.08, 0.16, 3.68, TIX_LEGO.LIME);
  // Upper white cabin
  addLegoBrick(van, tracker, mats, 0, 1.38, -0.1, 2.02, 0.78, 3.4, TIX_LEGO.WHITE);
  // Tinted translucent front windshield
  addLegoBrick(van, tracker, mats, 0, 1.44, 1.62, 1.75, 0.58, 0.12, TIX_LEGO.SKY_CYAN, {
    transparent: true,
    opacity: 0.72,
  });
  // Serving hatch awning on right side
  addLegoBrick(van, tracker, mats, 1.26, 1.85, -0.2, 0.65, 0.14, 1.9, TIX_LEGO.LIME);
  // Roof rack + TixFly sign brick
  addLegoBrick(van, tracker, mats, 0, 2.16, -0.1, 1.9, 0.2, 3.1, bodyColor);
  addLegoBrick(van, tracker, mats, 0, 2.36, -0.2, 0.24, 0.5, 1.8, TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.35,
  });
  // Headlights
  [-0.65, 0.65].forEach((hx) => {
    addLegoBrick(van, tracker, mats, hx, 0.78, 1.82, 0.32, 0.2, 0.08, TIX_LEGO.SUN_GOLD, {
      emissive: TIX_LEGO.SUN_GOLD,
      emissiveIntensity: 0.75,
    });
  });

  return van;
}

/**
 * Iconic TixFly LEGO Tower Crane hoisting a purple/lime brick module!
 * Directly inspired by image_bb1d55b5.png — brings vibrant event-builder storytelling!
 */
export function buildLegoTowerCrane(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
): { group: THREE.Group; jibGroup: THREE.Group } {
  const crane = new THREE.Group();

  // Heavy studded concrete + purple base plinth (strictly stacked, zero face overlap)
  addLegoBrick(crane, tracker, mats, 0, 0, 0, 2.6, 0.55, 2.6, TIX_LEGO.DARK_GRAY);
  addLegoBrick(crane, tracker, mats, 0, 0.55, 0, 1.8, 0.35, 1.8, TIX_LEGO.PURPLE);

  // Tall open lattice mast in TixFly Electric Lime & Purple
  // 4 corner columns at ±0.42 (0.16 thick -> inner edge ±0.34, outer edge ±0.50)
  // Recessed purple cross-braces span strictly between ±0.335 so ZERO coplanar Z-fighting occurs!
  const mastSegH = 0.95;
  const mastSegs = 9;
  for (let y = 0; y < mastSegs; y++) {
    const by = 0.9 + y * mastSegH;
    [-0.42, 0.42].forEach((cx) => {
      [-0.42, 0.42].forEach((cz) => {
        addLegoBrick(crane, tracker, mats, cx, by, cz, 0.16, mastSegH, 0.16, TIX_LEGO.LIME);
      });
    });
    // 4 recessed horizontal perimeter rails between the 4 corner columns (no overlap!)
    const railY = by + mastSegH - 0.14;
    addLegoBrick(crane, tracker, mats, 0, railY, 0.42, 0.67, 0.12, 0.12, TIX_LEGO.PURPLE);
    addLegoBrick(crane, tracker, mats, 0, railY, -0.42, 0.67, 0.12, 0.12, TIX_LEGO.PURPLE);
    addLegoBrick(crane, tracker, mats, 0.42, railY, 0, 0.12, 0.12, 0.67, TIX_LEGO.PURPLE);
    addLegoBrick(crane, tracker, mats, -0.42, railY, 0, 0.12, 0.12, 0.67, TIX_LEGO.PURPLE);
  }

  // Solid purple slewing turret collar cleanly capping the mast top (y = 9.45 .. 9.67)
  const mastTopY = 0.9 + mastSegs * mastSegH;
  addLegoBrick(crane, tracker, mats, 0, mastTopY, 0, 1.14, 0.22, 1.14, TIX_LEGO.PURPLE, {
    surface: 'metal',
  });

  // Rotating top jib assembly seated directly on the slewing ring
  const jibGroup = new THREE.Group();
  jibGroup.position.set(0, mastTopY + 0.22, 0);

  // Operator cab seated cleanly at y = 0 .. 0.96, z = 0.05 .. 1.05
  addLegoBrick(jibGroup, tracker, mats, 0, 0, 0.55, 1.08, 0.96, 1.0, TIX_LEGO.WHITE);
  // Crisp proud cyan windshield at z = 1.09 (zero intersection with cab front at z = 1.05)
  addLegoBrick(jibGroup, tracker, mats, 0, 0.24, 1.09, 0.82, 0.52, 0.06, TIX_LEGO.SKY_CYAN, {
    transparent: true,
    opacity: 0.78,
  });

  // Main horizontal boom arm seated cleanly ABOVE the cab (y = 0.96 .. 1.48, z = -1.7 .. +5.7)
  addLegoBrick(jibGroup, tracker, mats, 0, 0.96, 2.0, 0.72, 0.52, 7.4, TIX_LEGO.LIME);

  // Counterweight block mounted cleanly UNDER the rear tail of the boom (y = 0.26 .. 0.96, zero overlap!)
  addLegoBrick(jibGroup, tracker, mats, 0, 0.26, -1.75, 1.12, 0.7, 1.45, TIX_LEGO.DEEP);

  // Peak A-frame mast & glowing TixFly lime pennant cleanly above the boom (y = 1.48 .. 2.98)
  addLegoBrick(jibGroup, tracker, mats, 0, 1.48, 0, 0.48, 1.5, 0.48, TIX_LEGO.PURPLE);
  addLegoBrick(jibGroup, tracker, mats, 0, 2.28, 0.86, 0.1, 0.62, 1.18, TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.42,
  });

  // Under-boom trolley + continuous steel hoist cable + hook physically gripping the module (zero floating gap!)
  const loadZ = 4.35;
  addLegoBrick(jibGroup, tracker, mats, 0, 0.76, loadZ, 0.58, 0.2, 0.72, TIX_LEGO.OBSIDIAN, {
    surface: 'metal',
  });
  addLegoBrick(jibGroup, tracker, mats, 0, -1.96, loadZ, 0.09, 2.72, 0.09, TIX_LEGO.OBSIDIAN, {
    surface: 'metal',
  });
  addLegoBrick(jibGroup, tracker, mats, 0, -2.18, loadZ, 0.42, 0.22, 0.42, TIX_LEGO.DARK_GRAY, {
    surface: 'metal',
  });

  // Hoisted modular purple/white/lime event block directly attached to the hook (top at y = -2.18)
  addLegoBrick(jibGroup, tracker, mats, 0, -2.58, loadZ, 2.05, 0.4, 1.56, TIX_LEGO.LIME);
  addLegoBrick(jibGroup, tracker, mats, 0, -3.13, loadZ, 2.05, 0.55, 1.56, TIX_LEGO.WHITE);
  addLegoBrick(jibGroup, tracker, mats, 0, -3.58, loadZ, 2.05, 0.45, 1.56, TIX_LEGO.PURPLE);
  // Proud window pane on hoisted module front face (loadZ + 0.78 = 5.13 -> pane at 5.17, zero overlap!)
  addLegoBrick(jibGroup, tracker, mats, 0, -3.02, loadZ + 0.82, 0.76, 0.4, 0.06, TIX_LEGO.SKY_CYAN);

  crane.add(jibGroup);
  return { group: crane, jibGroup };
}

/**
 * TixFly LEGO Expo Sponsor Booth (for dense bustling Convention & Expo Hall!).
 */
export function buildLegoSponsorBooth(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  primaryColor: number,
  accentColor: number,
): THREE.Group {
  const booth = new THREE.Group();
  mats.addContactShadow(booth, 0, 0, 0, 4.2, 3.2, 0.48);
  // Carpeted brick floor tile
  addLegoBrick(booth, tracker, mats, 0, 0, 0, 3.6, 0.14, 2.6, TIX_LEGO.LAVENDER);
  // Back display wall with horizontal LEGO stripes
  addLegoBrick(booth, tracker, mats, 0, 0.14, -1.05, 3.5, 0.8, 0.34, primaryColor);
  addLegoBrick(booth, tracker, mats, 0, 0.94, -1.05, 3.5, 0.95, 0.34, TIX_LEGO.WHITE);
  addLegoBrick(booth, tracker, mats, 0, 1.89, -1.05, 3.5, 0.55, 0.34, accentColor);
  // Side wing pillar (cleanly clears back display wall at z=-1.05, d=0.34 -> maxZ=-0.88)
  addLegoBrick(booth, tracker, mats, -1.55, 0.14, 0.18, 0.34, 2.3, 1.96, primaryColor);
  addLegoBrick(booth, tracker, mats, 0, 2.44, -0.2, 3.6, 0.36, 1.9, TIX_LEGO.DEEP);
  addLegoBrick(booth, tracker, mats, 0, 2.52, 0.76, 3.2, 0.18, 0.12, accentColor, {
    emissive: accentColor,
    emissiveIntensity: 0.45,
  });
  // Glowing TV display brick on back wall
  addLegoBrick(booth, tracker, mats, 0.25, 1.05, -0.82, 1.5, 0.82, 0.12, TIX_LEGO.OBSIDIAN);
  addLegoBrick(booth, tracker, mats, 0.25, 1.13, -0.74, 1.32, 0.66, 0.06, accentColor, {
    emissive: accentColor,
    emissiveIntensity: 0.5,
  });
  // Reception counter + brochures
  addLegoBrick(booth, tracker, mats, 0.25, 0.14, 0.55, 1.9, 0.82, 0.65, TIX_LEGO.WHITE);
  addLegoBrick(booth, tracker, mats, 0.25, 0.96, 0.55, 2.0, 0.1, 0.74, primaryColor);
  // Mini potted brick plant
  addLegoBrick(booth, tracker, mats, 1.4, 0.14, 0.75, 0.44, 0.42, 0.44, TIX_LEGO.WHITE);
  addLegoBrick(booth, tracker, mats, 1.4, 0.56, 0.75, 0.56, 0.46, 0.56, TIX_LEGO.GRASS_BRIGHT);
  return booth;
}

/**
 * TixFly LEGO Feather Flag Banner (Purple/Lime vertical festival banner).
 */
export function buildLegoFlag(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  flagColor: number = TIX_LEGO.PURPLE,
  stripeColor: number = TIX_LEGO.LIME,
): THREE.Group {
  const flag = new THREE.Group();
  addLegoBrick(flag, tracker, mats, 0, 0, 0, 0.52, 0.18, 0.52, TIX_LEGO.DARK_GRAY);
  const pole = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 3.4, 8)),
    mats.plastic(TIX_LEGO.WHITE),
  );
  pole.position.y = 1.75;
  pole.castShadow = true;
  flag.add(pole);

  addLegoBrick(flag, tracker, mats, 0.36, 1.45, 0, 0.62, 1.7, 0.1, flagColor);
  addLegoBrick(flag, tracker, mats, 0.36, 2.05, 0, 0.64, 0.34, 0.12, stripeColor, {
    emissive: stripeColor,
    emissiveIntensity: 0.35,
  });
  return flag;
}

/**
 * TixFly LEGO Street Lamp / Festival String-Light Pole.
 */
export function buildLegoLampPost(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  height = 3.2,
): THREE.Group {
  const lamp = new THREE.Group();
  mats.addContactShadow(lamp, 0, 0, 0, 1.05, 1.05, 0.46);
  addLegoBrick(lamp, tracker, mats, 0, 0, 0, 0.48, 0.28, 0.48, TIX_LEGO.DEEP);
  const pole = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.07, 0.1, height, 8)),
    mats.plastic(TIX_LEGO.OBSIDIAN),
  );
  pole.position.y = 0.28 + height / 2;
  pole.castShadow = true;
  lamp.add(pole);

  // Warm glowing LEGO lantern cap (scales up smoothly at night!)
  const bulbMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      color: TIX_LEGO.SUN_GOLD,
      emissive: new THREE.Color(0xffcf6e),
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.02,
    }),
  );
  const bulb = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.42)), bulbMat);
  bulb.position.set(0, 0.49 + height, 0);
  bulb.userData.nightGlow = true;
  bulb.userData.dayEmissive = 0.45;
  bulb.userData.nightEmissive = 2.6;
  lamp.add(bulb);
  addLegoBrick(lamp, tracker, mats, 0, 0.7 + height, 0, 0.56, 0.16, 0.56, TIX_LEGO.PURPLE);
  return lamp;
}
