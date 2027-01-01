import * as THREE from 'three';
import type { ResourceTracker } from './legoBrickPrimitives';

export type PbrSurfaceKind =
  | 'lego'
  | 'metal'
  | 'grass'
  | 'sand'
  | 'tile'
  | 'paver'
  | 'wood'
  | 'fabric'
  | 'water'
  | 'rock';

export interface PbrTextureSet {
  map: THREE.DataTexture | null;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  normalScale: number;
  defaultRoughness: number;
  defaultMetalness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
}

const TEX_SIZE = 256;

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(
  u: number,
  v: number,
  freqX: number,
  freqY: number,
  seed: number,
): number {
  const px = u * freqX;
  const py = v * freqY;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const fx = smoothstep(px - x0);
  const fy = smoothstep(py - y0);

  const n00 = hash2D(x0, y0, freqX, seed);
  const n10 = hash2D(x0 + 1, y0, freqX, seed);
  const n01 = hash2D(x0, y0 + 1, freqX, seed);
  const n11 = hash2D(x0 + 1, y0 + 1, freqX, seed);

  const nx0 = n00 + (n10 - n00) * fx;
  const nx1 = n01 + (n11 - n01) * fx;
  return nx0 + (nx1 - nx0) * fy;
}

function tileableFbm(
  u: number,
  v: number,
  baseFreqX: number,
  baseFreqY: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, fx, fy, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

function configureDataTex(
  tex: THREE.DataTexture,
  isColor: boolean,
  repeat: boolean,
  anisotropy: number,
): THREE.DataTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar heightfield [0..1] into an OpenGL tangent-space Normal Map
 * using a seamless wrapping Sobel kernel.
 */
function buildNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeat: boolean,
  anisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const sx = repeat ? ((x % size) + size) % size : Math.max(0, Math.min(size - 1, x));
    const sy = repeat ? ((y % size) + size) % size : Math.max(0, Math.min(size - 1, y));
    return height[sy * size + sx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  return configureDataTex(tex, false, repeat, anisotropy);
}

function buildGrayscaleDataTex(
  values: Float32Array,
  size: number,
  isColor: boolean,
  repeat: boolean,
  anisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  return configureDataTex(tex, isColor, repeat, anisotropy);
}

function createLegoAbsSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const edgeDist = Math.min(u, 1 - u, v, 1 - v);
      // Crisp chamfered LEGO ABS injection mold edge bevel
      const bevel = Math.min(1, edgeDist / 0.042);
      const bevelSmooth = smoothstep(bevel);
      // Ultra-subtle ABS polymer micro-pebble grain
      const micro = tileableFbm(u, v, 24, 24, 3, 11) * 0.06;
      const macroSheen = tileableFbm(u, v, 4, 4, 2, 37) * 0.03;

      height[y * n + x] = 0.16 + bevelSmooth * 0.76 + micro + macroSheen;
      // Matte-satin sculpted voxel clay/ABS feel: crisp recessed seams, warm sunlit faces
      rough[y * n + x] = 0.8 + (1 - bevelSmooth) * 0.18 + (micro - 0.03) * 1.6;
      // Subtle ambient crevice darkening at voxel perimeter seam so stacked blocks separate crisply
      albedo[y * n + x] = 0.86 + bevelSmooth * 0.135 - micro * 0.22;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, false, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.4, false, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, false, aniso),
    normalScale: 0.44,
    defaultRoughness: 0.82,
    defaultMetalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.92,
    envMapIntensity: 0.24,
  };
}

function createBrushedMetalSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      // Stretched horizontal brushed machining lines
      const streak = tileableFbm(u, v, 4, 64, 3, 73);
      const fine = tileableValueNoise(u, v, 8, 128, 91);
      const h = streak * 0.65 + fine * 0.35;
      height[y * n + x] = h;
      rough[y * n + x] = 0.65 + h * 0.35;
      albedo[y * n + x] = 0.9 + h * 0.1;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 1.4, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.32,
    defaultRoughness: 0.28,
    defaultMetalness: 0.84,
    clearcoat: 0.18,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.15,
  };
}

function createGrassTurfSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const patch = tileableFbm(u, v, 4, 4, 3, 101);
      const blades = tileableFbm(u, v, 24, 24, 3, 131);
      // Crisp micro-voxel turf grid overlay matching sculpted voxel meadow tiles
      const voxU = Math.floor(u * 16);
      const voxV = Math.floor(v * 16);
      const voxCell = hash2D(voxU, voxV, 16, 173);
      const h = patch * 0.32 + blades * 0.4 + voxCell * 0.28;
      height[y * n + x] = h;
      rough[y * n + x] = 0.76 + (1 - h) * 0.22;
      // Calm velvety botanical moss-turf micro-voxel variation
      albedo[y * n + x] = 0.78 + patch * 0.1 + voxCell * 0.09 + blades * 0.04;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.8, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.64,
    defaultRoughness: 0.88,
    defaultMetalness: 0.0,
    clearcoat: 0,
    clearcoatRoughness: 0.94,
    envMapIntensity: 0.18,
  };
}

function createSandBeachSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const warp = tileableFbm(u, v, 4, 4, 2, 211) * 0.25;
      const ripple = 0.5 + 0.5 * Math.sin((u * 6 + v * 2 + warp) * Math.PI * 2);
      const grain = tileableValueNoise(u, v, 64, 64, 229);
      const sparkle = grain > 0.86 ? 0.38 : 0.86;
      height[y * n + x] = ripple * 0.62 + grain * 0.38;
      rough[y * n + x] = Math.min(0.98, sparkle + (1 - ripple) * 0.1);
      albedo[y * n + x] = 0.88 + ripple * 0.08 + grain * 0.06;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.4, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.58,
    defaultRoughness: 0.82,
    defaultMetalness: 0.02,
    clearcoat: 0.05,
    clearcoatRoughness: 0.7,
    envMapIntensity: 0.34,
  };
}

function createIndoorTileSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  const tiles = 4;
  for (let y = 0; y < n; y++) {
    const v = y / n;
    const tv = (v * tiles) % 1;
    const tileY = Math.floor(v * tiles);
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const tu = (u * tiles) % 1;
      const tileX = Math.floor(u * tiles);
      const edge = Math.min(tu, 1 - tu, tv, 1 - tv);
      const isGrout = edge < 0.026;
      const bevel = smoothstep(Math.min(1, edge / 0.045));
      const tileTone = hash2D(tileX, tileY, tiles, 307) * 0.05;
      const terrazzo = tileableValueNoise(u, v, 48, 48, 313);
      const fleck = terrazzo > 0.82 ? -0.07 : terrazzo < 0.16 ? 0.04 : 0;

      height[y * n + x] = isGrout ? 0.15 : 0.78 + bevel * 0.18 + terrazzo * 0.04;
      rough[y * n + x] = isGrout ? 0.96 : 0.42 + terrazzo * 0.14;
      albedo[y * n + x] = isGrout ? 0.76 : 0.92 + tileTone + fleck;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.2, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.48,
    defaultRoughness: 0.46,
    defaultMetalness: 0.05,
    clearcoat: 0.48,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.68,
  };
}

function createPaverWalkwaySet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  const cols = 4;
  const rows = 4;
  for (let y = 0; y < n; y++) {
    const v = y / n;
    const rowIdx = Math.floor(v * rows);
    const rv = (v * rows) % 1;
    const shiftU = (rowIdx % 2) * 0.5;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const su = (u * cols + shiftU) % cols;
      const colIdx = Math.floor(su);
      const ru = su % 1;
      const edge = Math.min(ru, 1 - ru, rv, 1 - rv);
      const joint = smoothstep(Math.min(1, edge / 0.06));
      const grit = tileableFbm(u, v, 32, 32, 3, 401);
      const blockVar = hash2D(colIdx, rowIdx, cols, 419) * 0.07;

      height[y * n + x] = 0.18 + joint * 0.66 + grit * 0.16;
      rough[y * n + x] = 0.78 + (1 - joint) * 0.18 + grit * 0.08;
      albedo[y * n + x] = 0.76 + joint * 0.17 + blockVar + (grit - 0.5) * 0.08;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.8, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.6,
    defaultRoughness: 0.78,
    defaultMetalness: 0.02,
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
    envMapIntensity: 0.3,
  };
}

function createWoodGrainSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  const planks = 4;
  for (let y = 0; y < n; y++) {
    const v = y / n;
    const plankIdx = Math.floor(v * planks);
    const pv = (v * planks) % 1;
    const seam = smoothstep(Math.min(1, Math.min(pv, 1 - pv) / 0.055));
    const plankVar = hash2D(plankIdx, 1, planks, 509) * 0.08;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const ringWarp = tileableFbm(u, v, 4, 8, 3, 521 + plankIdx * 7);
      const grain = 0.5 + 0.5 * Math.sin((v * 18 + ringWarp * 3.8) * Math.PI * 2);
      const fiber = tileableValueNoise(u, v, 64, 12, 541);
      const h = 0.15 + seam * (0.55 + grain * 0.2 + fiber * 0.1);
      height[y * n + x] = h;
      rough[y * n + x] = 0.68 + (1 - grain) * 0.2 + (1 - seam) * 0.12;
      albedo[y * n + x] = 0.76 + seam * (0.14 + grain * 0.09 + plankVar - fiber * 0.04);
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 2.5, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.55,
    defaultRoughness: 0.74,
    defaultMetalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.26,
  };
}

function createFabricCanopySet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      // Crisp ripstop woven canvas cross-hatch
      const warp = 0.5 + 0.5 * Math.sin(u * 64 * Math.PI * 2);
      const weft = 0.5 + 0.5 * Math.sin(v * 64 * Math.PI * 2);
      const weave = (warp + weft) * 0.5;
      const tensionFold = tileableFbm(u, v, 3, 3, 2, 613) * 0.22;

      height[y * n + x] = weave * 0.55 + tensionFold;
      rough[y * n + x] = 0.84 + (1 - weave) * 0.14;
      albedo[y * n + x] = 0.91 + weave * 0.06 + (tensionFold - 0.11) * 0.2;
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 1.8, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.44,
    defaultRoughness: 0.84,
    defaultMetalness: 0.0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.8,
    envMapIntensity: 0.24,
  };
}

function createWaterRippleSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const w1 = tileableFbm(u, v, 6, 6, 3, 701);
      const w2 = tileableFbm(u + 0.37, v + 0.19, 12, 8, 3, 733);
      const wave =
        0.5 +
        0.25 * Math.sin((u * 4 + v * 2 + w1 * 0.6) * Math.PI * 2) +
        0.25 * Math.cos((v * 5 - u * 2 + w2 * 0.5) * Math.PI * 2);
      const h = wave * 0.6 + w2 * 0.4;
      height[y * n + x] = h;
      rough[y * n + x] = 0.35 + (1 - h) * 0.35;
    }
  }

  return {
    map: null,
    normalMap: buildNormalFromHeight(height, n, 2.2, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.52,
    defaultRoughness: 0.18,
    defaultMetalness: 0.08,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  };
}

function createRockStoneSet(aniso: number): PbrTextureSet {
  const n = TEX_SIZE;
  const height = new Float32Array(n * n);
  const rough = new Float32Array(n * n);
  const albedo = new Float32Array(n * n);

  for (let y = 0; y < n; y++) {
    const v = y / n;
    for (let x = 0; x < n; x++) {
      const u = x / n;
      // Stratified horizontal sandstone & stepped voxel masonry cliff blocks
      const rowBand = Math.floor(v * 8);
      const colShift = (rowBand % 2) * 0.5;
      const su = (u * 6 + colShift) % 1;
      const sv = (v * 8) % 1;
      const joint = smoothstep(Math.min(1, Math.min(su, 1 - su, sv, 1 - sv) / 0.075));
      const blockTone = hash2D(Math.floor(u * 6 + colShift), rowBand, 8, 853);
      const strata = tileableFbm(u, v, 4, 10, 3, 809);
      const pits = tileableFbm(u, v, 24, 24, 3, 827);
      const h = 0.14 + joint * (0.48 + strata * 0.24 + pits * 0.14);
      height[y * n + x] = h;
      rough[y * n + x] = 0.74 + (1 - joint) * 0.22 + (1 - strata) * 0.06;
      albedo[y * n + x] = 0.74 + joint * (0.14 + blockTone * 0.12 + strata * 0.06);
    }
  }

  return {
    map: buildGrayscaleDataTex(albedo, n, true, true, aniso),
    normalMap: buildNormalFromHeight(height, n, 3.4, true, aniso),
    roughnessMap: buildGrayscaleDataTex(rough, n, false, true, aniso),
    normalScale: 0.74,
    defaultRoughness: 0.8,
    defaultMetalness: 0.02,
    clearcoat: 0.04,
    clearcoatRoughness: 0.75,
    envMapIntensity: 0.3,
  };
}

// Module-level singleton caches so procedural PBR maps are synthesized ONCE per session
// and shared across the Jabodetabek Map, every Biome Arena, and all 14 TixFly modules.
const globalPbrSets = new Map<PbrSurfaceKind, PbrTextureSet>();
const globalRepeatCache = new Map<string, THREE.DataTexture>();

/**
 * Shared singleton-backed library of 10 procedural PBR texture sets (Normal + Roughness + Albedo AO/grain).
 * Base sets and static UV-repeat clones persist across biome/module switches so switching venues
 * or snapping modules never stalls the main thread or duplicates VRAM textures.
 */
export class LegoPbrTextureLibrary {
  private tracker: ResourceTracker;
  private anisotropy: number;

  constructor(tracker: ResourceTracker, maxAnisotropy = 4) {
    this.tracker = tracker;
    this.anisotropy = Math.max(1, Math.min(16, maxAnisotropy));
  }

  get(kind: PbrSurfaceKind): PbrTextureSet {
    const existing = globalPbrSets.get(kind);
    if (existing) return existing;

    let created: PbrTextureSet;
    switch (kind) {
      case 'metal':
        created = createBrushedMetalSet(this.anisotropy);
        break;
      case 'grass':
        created = createGrassTurfSet(this.anisotropy);
        break;
      case 'sand':
        created = createSandBeachSet(this.anisotropy);
        break;
      case 'tile':
        created = createIndoorTileSet(this.anisotropy);
        break;
      case 'paver':
        created = createPaverWalkwaySet(this.anisotropy);
        break;
      case 'wood':
        created = createWoodGrainSet(this.anisotropy);
        break;
      case 'fabric':
        created = createFabricCanopySet(this.anisotropy);
        break;
      case 'water':
        created = createWaterRippleSet(this.anisotropy);
        break;
      case 'rock':
        created = createRockStoneSet(this.anisotropy);
        break;
      case 'lego':
      default:
        created = createLegoAbsSet(this.anisotropy);
        break;
    }

    globalPbrSets.set(kind, created);
    return created;
  }

  /**
   * Returns a UV-repeat texture handle sharing the same underlying ImageData.
   * Static repeat variants are globally cached; animated textures (e.g. scrolling water normalMap)
   * pass `uniqueInstance = true` so their offset animates independently and disposes cleanly.
   */
  cloneWithRepeat<T extends THREE.DataTexture | null>(
    tex: T,
    rx: number,
    ry: number,
    uniqueInstance = false,
  ): T {
    if (!tex) return tex;
    if (!uniqueInstance) {
      const cacheKey = `${tex.uuid}:${rx.toFixed(2)}:${ry.toFixed(2)}`;
      const cached = globalRepeatCache.get(cacheKey);
      if (cached) return cached as T;

      const cloned = tex.clone();
      cloned.wrapS = THREE.RepeatWrapping;
      cloned.wrapT = THREE.RepeatWrapping;
      cloned.repeat.set(rx, ry);
      cloned.colorSpace = tex.colorSpace;
      cloned.anisotropy = this.anisotropy;
      cloned.needsUpdate = true;
      globalRepeatCache.set(cacheKey, cloned);
      return cloned as T;
    }

    const cloned = this.tracker.trackTex(tex.clone());
    cloned.wrapS = THREE.RepeatWrapping;
    cloned.wrapT = THREE.RepeatWrapping;
    cloned.repeat.set(rx, ry);
    cloned.colorSpace = tex.colorSpace;
    cloned.anisotropy = this.anisotropy;
    cloned.needsUpdate = true;
    return cloned as T;
  }
}
