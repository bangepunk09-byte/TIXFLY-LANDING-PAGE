import * as THREE from 'three';
import { LegoPbrTextureLibrary, type PbrSurfaceKind } from './legoPbrTextures';

/**
 * TixFly Brand-First LEGO ABS Plastic Palette.
 * Brand colors (#6043E8 Purple, #2B1D6B Deep Indigo, #C6FF34 Electric Lime,
 * #E9E2FF Lavender, #F8FAFC Crisp White, #171236 Obsidian) lead all structures,
 * trim bricks, stages, tents, flags, and TixFly modules.
 */
export const TIX_LEGO = {
  // Vibrant TixFly Brand LEGO Colors (rich saturation, never pale/washed-out)
  PURPLE: 0x5232e5,
  PURPLE_BRIGHT: 0x6b4bff,
  INDIGO: 0x2c1985,
  DEEP: 0x1b1054,
  OBSIDIAN: 0x14102e,
  LIME: 0xb6f51b,
  LIME_MID: 0x7fd110,
  LAVENDER: 0xcfc2ff,
  LAVENDER_MID: 0xa694f5,
  WHITE: 0xf0f4fa,
  LIGHT_GRAY: 0xb9c4d6,
  TRUSS_SILVER: 0xc6cfdc,
  MID_GRAY: 0x67748a,
  DARK_GRAY: 0x283044,

  // Calm, Eye-Pleasing Botanical LEGO Greens & Natural Diorama Tones
  GRASS_BRIGHT: 0x4b783c,
  GRASS_FRESH: 0x5c8a47,
  GRASS_DARK: 0x335c39,
  PINE_DEEP: 0x234c34,
  PINE_TEAL: 0x2b5f4f,
  WOOD_WARM: 0x7a4a2a,
  WOOD_LIGHT: 0xb3783d,
  SAND_WARM: 0xe7b64a,
  SAND_TAN: 0xcf9431,
  WATER_BLUE: 0x1565a3,
  WATER_TURQUOISE: 0x118ab5,
  ROCK_GRAY: 0x677385,
  SNOW_WHITE: 0xedf2f9,

  // Vibrant Classic LEGO Accents
  MINIFIG_YELLOW: 0xffc40c,
  SUN_GOLD: 0xffa800,
  CORAL_RED: 0xe02828,
  CORAL_ORANGE: 0xf06529,
  FLAME_ORANGE: 0xf25c05,
  SKY_CYAN: 0x0ea5e9,
  MAGENTA_POP: 0xd92680,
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

/**
 * Generates a soft radial ambient-occlusion contact shadow texture.
 */
export function createContactShadowTexture(tracker: ResourceTracker): THREE.CanvasTexture {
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
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Infers the most realistic procedural PBR surface finish automatically from color & metalness
 * whenever a caller does not specify an explicit `surface` override.
 */
function inferPbrSurface(color: number, metalness: number): PbrSurfaceKind {
  if (metalness >= 0.35) return 'metal';
  if (color === TIX_LEGO.WOOD_WARM || color === TIX_LEGO.WOOD_LIGHT) return 'wood';
  if (color === TIX_LEGO.ROCK_GRAY || color === TIX_LEGO.DARK_GRAY) return 'rock';
  if (
    color === TIX_LEGO.GRASS_BRIGHT ||
    color === TIX_LEGO.GRASS_FRESH ||
    color === TIX_LEGO.GRASS_DARK ||
    color === TIX_LEGO.PINE_DEEP ||
    color === TIX_LEGO.PINE_TEAL
  ) {
    return 'grass';
  }
  if (color === TIX_LEGO.SAND_WARM || color === TIX_LEGO.SAND_TAN) return 'sand';
  if (color === TIX_LEGO.WATER_BLUE || color === TIX_LEGO.WATER_TURQUOISE) return 'water';
  return 'lego';
}

/**
 * Shared cache of realistic PBR LEGO & Architectural materials per world/module build.
 * Synthesizes tangent-space Normal Maps, Roughness Maps, subtle Albedo AO/grain, and
 * physical ABS clearcoat so bricks, turf, pavers, metal trusses, fabric tents, and water
 * react authentically to studio lighting and environment reflections.
 */
export class LegoMaterialBank {
  private cache = new Map<string, THREE.MeshStandardMaterial>();
  private tracker: ResourceTracker;
  private pbrLib: LegoPbrTextureLibrary;
  private contactShadowMat: THREE.MeshBasicMaterial | null = null;
  private contactShadowGeo: THREE.PlaneGeometry | null = null;

  constructor(tracker: ResourceTracker, maxAnisotropy = 4) {
    this.tracker = tracker;
    this.pbrLib = new LegoPbrTextureLibrary(tracker, maxAnisotropy);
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
    const needsClone = repeatX !== 1 || repeatY !== 1 || surface === 'water';

    const colorMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.map, repeatX, repeatY)
        : pbrSet.map
      : null;
    const normalMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.normalMap, repeatX, repeatY)
        : pbrSet.normalMap
      : null;
    const roughnessMap = useMaps
      ? needsClone
        ? this.pbrLib.cloneWithRepeat(pbrSet.roughnessMap, repeatX, repeatY)
        : pbrSet.roughnessMap
      : null;

    const mat = this.tracker.trackMat(
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: effRough,
        metalness,
        clearcoat,
        clearcoatRoughness: pbrSet.clearcoatRoughness,
        envMapIntensity: pbrSet.envMapIntensity,
        map: colorMap,
        normalMap,
        normalScale: new THREE.Vector2(pbrSet.normalScale, pbrSet.normalScale),
        roughnessMap,
        transparent: opts?.transparent ?? false,
        opacity: opts?.opacity ?? 1,
        ...(opts?.emissive !== undefined
          ? {
              emissive: new THREE.Color(opts.emissive),
              emissiveIntensity: opts.emissiveIntensity ?? 0.48,
            }
          : {}),
      }),
    );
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
 * a custom GLSL Fresnel + longitudinal-fade additive ShaderMaterial (zero harsh edges).
 */
export function createVolumetricBeamMesh(
  tracker: ResourceTracker,
  colorHex: number,
  topRadius: number,
  bottomRadius: number,
  length: number,
): { mesh: THREE.Mesh; uniforms: { uColor: { value: THREE.Color }; uOpacity: { value: number } } } {
  const geo = tracker.trackGeo(
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 24, 1, true),
  );
  // Shift pivot to the lamp emitter at y = 0, pointing straight down (-Y)
  geo.translate(0, -length / 2, 0);

  const uniforms = {
    uColor: { value: new THREE.Color(colorHex) },
    uOpacity: { value: 0.0 },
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
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          // Soft longitudinal fade: brightest near lamp lens, silky smooth dissolve at floor
          float topFade = smoothstep(1.0, 0.88, vUv.y);
          float bottomFade = pow(smoothstep(0.0, 0.86, vUv.y), 1.55);
          // Silky radial edge feathering via Fresnel dot product (no hard cone silhouette!)
          float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
          float alpha = topFade * bottomFade * fresnel * uOpacity;
          gl_FragColor = vec4(uColor * (0.9 + 0.35 * vUv.y), alpha);
        }
      `,
    }),
  );

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return { mesh, uniforms };
}

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
}

/**
 * Strict Zero-Clipping Spatial Registry.
 * Every stage, tent, tree, truck, booth, lamp, water bed, and active TixFly module
 * registers here so neither props nor LEGO minifigures can EVER penetrate an object.
 */
export class ObstacleRegistry {
  boxes: ObstacleBox[] = [];
  circles: ObstacleCircle[] = [];

  addBox(cx: number, cz: number, w: number, d: number, pad = 0.22) {
    this.boxes.push({
      minX: cx - w / 2 - pad,
      maxX: cx + w / 2 + pad,
      minZ: cz - d / 2 - pad,
      maxZ: cz + d / 2 + pad,
    });
  }

  addCircle(cx: number, cz: number, r: number) {
    this.circles.push({ x: cx, z: cz, r });
  }

  isBlocked(x: number, z: number, radius = 0.45): boolean {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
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
   * Pushes an agent smoothly out of any overlapping box or circle obstacle.
   * Runs 2 relaxation passes so corner intersections resolve cleanly with zero clipping.
   */
  resolve(
    x: number,
    z: number,
    radius = 0.46,
    extraBoxes?: ObstacleBox[],
  ): { x: number; z: number; hit: boolean } {
    let rx = x;
    let rz = z;
    let hit = false;

    const testBox = (b: ObstacleBox) => {
      const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hit = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist + 0.02;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Inside box center — push out through nearest face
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

    return { x: rx, z: rz, hit };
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
    parent: THREE.Object3D,
    tracker: ResourceTracker,
    mats: LegoMaterialBank,
    castShadow = false,
  ) {
    if (this.studs.length === 0) return;
    const geo = tracker.trackGeo(
      new THREE.CylinderGeometry(STUD_RADIUS, STUD_RADIUS * 1.03, STUD_HEIGHT, 10),
    );
    // Glossy-satin ABS white base material multiplied by per-instance vibrant color
    const mat = mats.plastic(0xffffff, {
      roughness: 0.36,
      clearcoat: 0.42,
      noBump: true,
      surface: 'lego',
    });
    const mesh = new THREE.InstancedMesh(geo, mat, this.studs.length);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const colorObj = new THREE.Color();
    for (let i = 0; i < this.studs.length; i++) {
      const s = this.studs[i];
      const sc = s.scale ?? 1;
      dummy.position.set(s.x, s.y + (STUD_HEIGHT * sc) / 2, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      colorObj.setHex(s.color);
      mesh.setColorAt(i, colorObj);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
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
  const geo = tracker.trackGeo(new THREE.BoxGeometry(w, h, d));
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

/**
 * Shared LEGO smiling face CanvasTexture for minifigures.
 */
export function createMinifigFaceTexture(tracker: ResourceTracker): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFCF24';
    ctx.fillRect(0, 0, 128, 128);
    // Classic LEGO eyes
    ctx.fillStyle = '#171236';
    ctx.beginPath();
    ctx.arc(48, 52, 6, 0, Math.PI * 2);
    ctx.arc(80, 52, 6, 0, Math.PI * 2);
    ctx.fill();
    // White specular dots in eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(50, 50, 2, 0, Math.PI * 2);
    ctx.arc(82, 50, 2, 0, Math.PI * 2);
    ctx.fill();
    // Warm LEGO smile arc
    ctx.strokeStyle = '#171236';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 62, 16, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  const tex = tracker.trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
 * Authentic articulated LEGO Minifigure!
 * Cylindrical head + top stud + smile + hair/cap/helmet + torso + legs + C-hands + optional backpack.
 */
export function buildLegoMinifig(
  tracker: ResourceTracker,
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
  // Grounded AO contact shadow beneath standing LEGO minifigures (skip when seated on a chair)
  if (!seated) {
    mats.addContactShadow(group, 0, 0, 0, 0.72, 0.62, 0.48);
  }

  const yellowMat = mats.plastic(TIX_LEGO.MINIFIG_YELLOW, {
    roughness: 0.34,
    clearcoat: 0.42,
    noBump: true,
    surface: 'lego',
  });
  const shirtMat = mats.plastic(shirtColor, {
    roughness: 0.38,
    clearcoat: 0.35,
    noBump: true,
    surface: 'lego',
  });
  const pantsMat = mats.plastic(pantsColor, {
    roughness: 0.44,
    clearcoat: 0.28,
    noBump: true,
    surface: 'lego',
  });
  const hatMat = mats.plastic(hatColor, {
    roughness: 0.38,
    clearcoat: 0.35,
    noBump: true,
    surface: 'lego',
  });

  // Legs (pivoted at hip for walking stride or bent 90 deg forward when seated)
  const legGeo = tracker.trackGeo(new THREE.BoxGeometry(0.145, 0.34, 0.16));
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.085, 0.34, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.17;
  leftLegMesh.castShadow = true;
  leftLegPivot.add(leftLegMesh);
  if (seated) {
    leftLegPivot.rotation.x = -Math.PI / 2;
    leftLegPivot.position.z = 0.02;
  }

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.085, 0.34, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.17;
  rightLegMesh.castShadow = true;
  rightLegPivot.add(rightLegMesh);
  if (seated) {
    rightLegPivot.rotation.x = -Math.PI / 2;
    rightLegPivot.position.z = 0.02;
  }

  // Hip connector brick
  const hips = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.09, 0.17)),
    pantsMat,
  );
  hips.position.y = 0.36;
  hips.castShadow = true;

  // Classic LEGO torso (slightly wider base, crisp chest)
  const torso = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.38, 4)),
    shirtMat,
  );
  torso.rotation.y = Math.PI / 4;
  torso.scale.set(1.18, 1, 0.72);
  torso.position.y = 0.59;
  torso.castShadow = true;

  // White/Lime TixFly chest stripe badge
  const chestPrint = new THREE.Mesh(
    tracker.trackGeo(new THREE.BoxGeometry(0.22, 0.08, 0.02)),
    mats.plastic(shirtColor === TIX_LEGO.LIME ? TIX_LEGO.DEEP : TIX_LEGO.LIME),
  );
  chestPrint.position.set(0, 0.63, 0.122);

  // Articulated arms + yellow C-hands
  const armGeo = tracker.trackGeo(new THREE.BoxGeometry(0.09, 0.3, 0.1));
  const handGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8));

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.21, 0.73, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  leftArmMesh.position.y = -0.13;
  leftArmMesh.rotation.z = 0.12;
  const leftHand = new THREE.Mesh(handGeo, yellowMat);
  leftHand.position.set(-0.02, -0.29, 0.02);
  leftArmPivot.add(leftArmMesh, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.21, 0.73, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.position.y = -0.13;
  rightArmMesh.rotation.z = -0.12;
  const rightHand = new THREE.Mesh(handGeo, yellowMat);
  rightHand.position.set(0.02, -0.29, 0.02);
  rightArmPivot.add(rightArmMesh, rightHand);

  // Cylindrical LEGO head with printed smiling face (satin-doff finish)
  const headFaceMat = tracker.trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.62,
      metalness: 0.02,
      envMapIntensity: 0.22,
    }),
  );
  const head = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.26, 12)),
    [headFaceMat, yellowMat, yellowMat],
  );
  head.position.y = 0.94;
  // Rotate cylinder so UV center faces +Z
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;

  // Classic LEGO head stud
  const headStud = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10)),
    yellowMat,
  );
  headStud.position.y = 1.095;

  group.add(leftLegPivot, rightLegPivot, hips, torso, chestPrint, leftArmPivot, rightArmPivot, head, headStud);

  // Headgear
  if (hatStyle === 'cap') {
    const dome = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.145, 0.16, 0.12, 10)),
      hatMat,
    );
    dome.position.y = 1.1;
    const brim = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.16)),
      hatMat,
    );
    brim.position.set(0, 1.05, 0.12);
    group.add(dome, brim);
  } else if (hatStyle === 'helmet') {
    const dome = new THREE.Mesh(
      tracker.trackGeo(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hatMat,
    );
    dome.position.y = 1.02;
    const ridge = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.06, 0.05, 0.3)),
      hatMat,
    );
    ridge.position.y = 1.19;
    const rim = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.035, 10)),
      hatMat,
    );
    rim.position.y = 1.03;
    group.add(dome, ridge, rim);
  } else if (hatStyle === 'hair') {
    const hairTop = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.09, 0.3)),
      hatMat,
    );
    hairTop.position.set(0, 1.105, -0.01);
    const hairBack = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.31, 0.17, 0.09)),
      hatMat,
    );
    hairBack.position.set(0, 0.975, -0.125);
    group.add(hairTop, hairBack);
  }

  // Explorer backpack (like image_f946d9d5.png!)
  if (hasBackpack) {
    const pack = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.26, 0.34, 0.14)),
      mats.plastic(TIX_LEGO.PURPLE),
    );
    pack.position.set(0, 0.62, -0.16);
    pack.castShadow = true;
    const packPocket = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.2, 0.14, 0.06)),
      mats.plastic(TIX_LEGO.LIME),
    );
    packPocket.position.set(0, 0.56, -0.24);
    group.add(pack, packPocket);
  }

  // Simulation alert crystal (floating LEGO stud gem above head)
  const alertMat = mats.plastic(TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.75,
  });
  const alertSprite = new THREE.Mesh(
    tracker.trackGeo(new THREE.OctahedronGeometry(0.16, 0)),
    alertMat,
  );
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
 * Stepped LEGO Brick Cloud (inspired directly by image_bb1d55b5.png).
 */
export function buildLegoCloud(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  scale = 1,
): THREE.Group {
  const cloud = new THREE.Group();
  const whiteMat = mats.plastic(TIX_LEGO.WHITE, { roughness: 0.3, clearcoat: 0.45 });
  const lavMat = mats.plastic(TIX_LEGO.LAVENDER, { roughness: 0.35, clearcoat: 0.4 });
  const layers: Array<[number, number, number, number, number, number, boolean]> = [
    [0, 0, 0, 3.6, 0.45, 1.5, true],
    [-0.4, 0.45, 0, 2.5, 0.45, 1.35, false],
    [0.8, 0.45, 0.08, 1.5, 0.45, 1.15, false],
    [-0.2, 0.9, 0, 1.4, 0.42, 1.05, false],
  ];
  for (const [x, y, z, w, h, d, isBase] of layers) {
    const b = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(w, h, d)), isBase ? lavMat : whiteMat);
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

  // Corner electric lime studs
  const cornerMat = mats.plastic(TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.35,
    noBump: true,
  });
  const cornerStudGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12));
  [
    [-1.44, -1.44],
    [1.44, -1.44],
    [-1.44, 1.44],
    [1.44, 1.44],
  ].forEach(([cx, cz]) => {
    const cs = new THREE.Mesh(cornerStudGeo, cornerMat);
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
 * LEGO Stacked Brick Pine Tree (directly inspired by image_f946d9d5.png).
 */
export function buildLegoPineTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  colorHex: number,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  mats.addContactShadow(tree, 0, 0, 0, 2.75, 2.75, 0.54);
  const trunk = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.1, 8)),
    mats.plastic(TIX_LEGO.WOOD_WARM),
  );
  trunk.position.y = 0.55;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const leafMat = mats.plastic(colorHex, { roughness: 0.62 });
  const tiers = [
    { y: 1.05, r: 1.25, h: 0.42 },
    { y: 1.52, r: 1.05, h: 0.42 },
    { y: 1.98, r: 0.84, h: 0.4 },
    { y: 2.42, r: 0.64, h: 0.38 },
    { y: 2.84, r: 0.42, h: 0.36 },
    { y: 3.22, r: 0.22, h: 0.32 },
  ];
  tiers.forEach((t, idx) => {
    const plate = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(t.r * 0.78, t.r, t.h, 8)),
      leafMat,
    );
    plate.position.y = t.y;
    plate.rotation.y = idx * 0.35;
    plate.castShadow = true;
    plate.receiveShadow = true;
    tree.add(plate);
  });

  // Top LEGO stud finial
  const topStud = new THREE.Mesh(
    tracker.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 8)),
    leafMat,
  );
  topStud.position.y = 3.44;
  tree.add(topStud);

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * LEGO Blocky Layered Plate Oak Tree (directly inspired by image_2a99499f.png & image_bb1d55b5.png).
 */
export function buildLegoOakTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  leafColor: number,
  accentLeafColor: number,
  scale = 1,
): THREE.Group {
  const tree = new THREE.Group();
  mats.addContactShadow(tree, 0, 0, 0, 2.85, 2.85, 0.52);
  const trunkMat = mats.plastic(TIX_LEGO.WOOD_WARM);
  const trunk = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(0.55, 1.85, 0.55)), trunkMat);
  trunk.position.y = 0.92;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Stacked stepped LEGO leaf plates
  const leafPlates: Array<[number, number, number, number, number, number, number]> = [
    [0, 1.8, 0, 2.35, 0.38, 2.15, leafColor],
    [0.25, 2.18, -0.15, 2.05, 0.38, 2.25, accentLeafColor],
    [-0.15, 2.56, 0.1, 1.75, 0.38, 1.65, leafColor],
    [0, 2.94, 0, 1.15, 0.34, 1.15, accentLeafColor],
  ];
  for (const [x, y, z, w, h, d, col] of leafPlates) {
    addLegoBrick(tree, tracker, mats, x, y, z, w, h, d, col);
  }
  // Top crown studs
  const studGeo = tracker.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 8));
  const topMat = mats.plastic(accentLeafColor);
  [
    [-0.28, -0.28],
    [0.28, -0.28],
    [-0.28, 0.28],
    [0.28, 0.28],
  ].forEach(([sx, sz]) => {
    const st = new THREE.Mesh(studGeo, topMat);
    st.position.set(sx, 3.33, sz);
    tree.add(st);
  });

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * LEGO Palm Tree with segmented curved brown cylinder bricks & glossy green fronds.
 */
export function buildLegoPalmTree(
  tracker: ResourceTracker,
  mats: LegoMaterialBank,
  scale = 1,
  leanDir = 0.15,
): THREE.Group {
  const palm = new THREE.Group();
  mats.addContactShadow(palm, 0.25, 0, 0, 2.5, 2.5, 0.44);
  const trunkMat = mats.plastic(TIX_LEGO.WOOD_LIGHT);
  const frondMat = mats.plastic(TIX_LEGO.GRASS_BRIGHT);
  const cocoMat = mats.plastic(TIX_LEGO.WOOD_WARM);

  for (let seg = 0; seg < 5; seg++) {
    const cyl = new THREE.Mesh(
      tracker.trackGeo(new THREE.CylinderGeometry(0.2 - seg * 0.018, 0.24 - seg * 0.018, 0.85, 8)),
      trunkMat,
    );
    cyl.position.set(seg * leanDir * 0.55, 0.42 + seg * 0.78, 0);
    cyl.rotation.z = -leanDir * (seg + 1) * 0.25;
    cyl.castShadow = true;
    palm.add(cyl);
  }

  const crown = new THREE.Group();
  crown.position.set(4 * leanDir * 0.55, 4.1, 0);

  // Coconuts
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(tracker.trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), cocoMat);
    coco.position.set(Math.cos(ang) * 0.22, -0.15, Math.sin(ang) * 0.22);
    crown.add(coco);
  }

  // 6 LEGO stepped palm fronds
  for (let f = 0; f < 6; f++) {
    const ang = (f / 6) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.rotation.y = ang;
    const leaf1 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.1, 0.12, 0.46)), frondMat);
    leaf1.position.set(0.65, 0.12, 0);
    leaf1.rotation.z = 0.14;
    leaf1.castShadow = true;
    const leaf2 = new THREE.Mesh(tracker.trackGeo(new THREE.BoxGeometry(1.0, 0.11, 0.36)), frondMat);
    leaf2.position.set(1.5, -0.08, 0);
    leaf2.rotation.z = -0.32;
    leaf2.castShadow = true;
    frond.add(leaf1, leaf2);
    crown.add(frond);
  }
  palm.add(crown);
  palm.scale.setScalar(scale);
  return palm;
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

  // Heavy studded concrete + purple base plinth
  addLegoBrick(crane, tracker, mats, 0, 0, 0, 2.6, 0.55, 2.6, TIX_LEGO.DARK_GRAY);
  addLegoBrick(crane, tracker, mats, 0, 0.55, 0, 1.8, 0.35, 1.8, TIX_LEGO.PURPLE);

  // Tall lattice mast in TixFly Electric Lime & Purple
  for (let y = 0; y < 9; y++) {
    const by = 0.9 + y * 0.95;
    [-0.42, 0.42].forEach((cx) => {
      [-0.42, 0.42].forEach((cz) => {
        addLegoBrick(crane, tracker, mats, cx, by, cz, 0.16, 0.95, 0.16, TIX_LEGO.LIME);
      });
    });
    // Horizontal brace ring
    addLegoBrick(crane, tracker, mats, 0, by + 0.82, 0, 1.0, 0.12, 1.0, TIX_LEGO.PURPLE);
  }

  // Rotating top jib assembly
  const jibGroup = new THREE.Group();
  jibGroup.position.set(0, 9.65, 0);

  // Operator cab in crisp white + cyan window
  addLegoBrick(jibGroup, tracker, mats, 0, -0.2, 0.65, 1.1, 1.05, 1.1, TIX_LEGO.WHITE);
  addLegoBrick(jibGroup, tracker, mats, 0, 0.05, 1.2, 0.85, 0.55, 0.1, TIX_LEGO.SKY_CYAN, {
    transparent: true,
    opacity: 0.72,
  });

  // Main boom arm extending forward + counterweight back
  addLegoBrick(jibGroup, tracker, mats, 0, 0.85, 2.2, 0.75, 0.55, 7.6, TIX_LEGO.LIME);
  // Counterweight blocks
  addLegoBrick(jibGroup, tracker, mats, 0, 0.45, -2.0, 1.1, 0.85, 1.4, TIX_LEGO.DEEP);
  // Peak mast + TixFly flag
  addLegoBrick(jibGroup, tracker, mats, 0, 1.4, 0, 0.5, 1.6, 0.5, TIX_LEGO.PURPLE);
  addLegoBrick(jibGroup, tracker, mats, 0, 2.35, 0.65, 0.12, 0.65, 1.2, TIX_LEGO.LIME, {
    emissive: TIX_LEGO.LIME,
    emissiveIntensity: 0.4,
  });

  // Cable & suspended TixFly LEGO building module!
  addLegoBrick(jibGroup, tracker, mats, 0, -1.9, 4.4, 0.08, 2.8, 0.08, TIX_LEGO.OBSIDIAN);
  // Hoisted modular purple/white/lime event block
  addLegoBrick(jibGroup, tracker, mats, 0, -3.5, 4.4, 2.1, 0.45, 1.6, TIX_LEGO.PURPLE);
  addLegoBrick(jibGroup, tracker, mats, 0, -3.05, 4.4, 2.1, 0.55, 1.6, TIX_LEGO.WHITE);
  addLegoBrick(jibGroup, tracker, mats, 0, -2.5, 4.4, 2.1, 0.4, 1.6, TIX_LEGO.LIME);
  addLegoBrick(jibGroup, tracker, mats, 0, -2.95, 5.22, 0.75, 0.42, 0.08, TIX_LEGO.SKY_CYAN);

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
