import { memo, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  Footprints,
  ImagePlus,
  Maximize2,
  Minimize2,
  RotateCcw,
  Route,
  SlidersHorizontal,
  Store,
  Users,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { useLanguage } from '../lib/i18n';
import type { EventPropPlacement } from '../lib/eventPropCatalog';
import type { TribuneMeta } from '../lib/seatmapLocalStore';
import {
  buildBalaiSarbini3D,
  balaiSarbiniZoneWorldPose,
  BALAI_SARBINI_DIMS,
} from './balaiSarbini3DBuilder';
import { placeScaledPropInGroup } from './eventProp3DBuilder';
import {
  buildIceBsdExpo3D,
  iceBsdZoneWorldPose,
  type BoothBookingStatus,
  type ExpoBoothUnit,
  type IceBsdExpoController,
} from './iceBsdExpo3DBuilder';
import {
  buildIstoraSenayan3D,
  istoraZoneWorldPose,
  type IstoraCrowdController,
} from './istora3DBuilder';
import { createStandardSpectatorMeshes, type SpectatorPlacement } from './spectatorModel3D';
import { createBrandedStageScreenTexture } from './stageScreenLogo';
import {
  buildFloatingIslandUnderbelly,
  buildLegoCloud,
  buildLegoOakTree,
  buildVoxelRockCrag,
  buildVoxelSeaIslet,
  createResourceTracker,
  LegoMaterialBank,
  TIX_LEGO,
} from './legoBrickPrimitives';
import {
  applyProceduralVoxelMapping,
  createVoxelSkyDome,
  updateProceduralMappingTime,
} from './proceduralVoxelMapping';

/**
 * Applies world-space GPU procedural voxel mapping to architectural PBR materials
 * across 3D venues without modifying emissive LED screens, glass, or textured logos.
 */
function applyVenueProceduralMapping(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of matList) {
      if (
        !(m instanceof THREE.MeshStandardMaterial) &&
        !(m instanceof THREE.MeshPhysicalMaterial)
      ) {
        continue;
      }
      if (m.userData?._procVoxelMapped) continue;
      if (m.map) continue;
      if (m.emissiveIntensity > 0.45) continue;
      if (m.transparent && m.opacity < 0.72) continue;
      m.userData = { ...(m.userData ?? {}), _procVoxelMapped: true };
      applyProceduralVoxelMapping(m, {
        mode: 'voxel',
        scale: 0.75,
        strength: 0.4,
        sunWarmth: 0.14,
      });
    }
  });
}

export type VenuePresetId = 'istora' | 'balai-sarbini' | 'ice-bsd' | 'custom-svg';
export type StageLayoutStyle = 'standard' | 'catwalk' | 'thrust' | 'center' | 'dual-wing';
export type SeatTierId = 'vvip' | 'vip' | 'cat1' | 'cat2' | 'festival' | 'utility';

export const TIER_COLORS: Record<
  SeatTierId,
  { label: string; color: string; hex: number; price: number }
> = {
  vvip: { label: 'VVIP', color: '#E11D84', hex: 0xe11d84, price: 2_850_000 },
  vip: { label: 'VIP', color: '#7C3AED', hex: 0x7c3aed, price: 1_950_000 },
  cat1: { label: 'CAT 1', color: '#38BDF8', hex: 0x38bdf8, price: 1_250_000 },
  cat2: { label: 'CAT 2', color: '#2563EB', hex: 0x2563eb, price: 850_000 },
  festival: { label: 'STANDING', color: '#A855F7', hex: 0xa855f7, price: 1_100_000 },
  utility: { label: 'FOH / STAGE', color: '#64748B', hex: 0x64748b, price: 0 },
};

export type ZoneStructure3D = 'flat' | 'platform' | 'tribune' | 'balcony';

export interface ZoneSelection3D {
  id: string;
  label: string;
  tier: SeatTierId;
  /** Normalized venue coords (-1..1) */
  nx: number;
  nz: number;
  /** Height in meters above arena floor */
  elevation: number;
  structure?: ZoneStructure3D;
  isStanding?: boolean;
  capacity?: number;
  tribuneMeta?: TribuneMeta;
}

export interface VenueZone3D {
  id: string;
  label: string;
  tier: SeatTierId;
  nx: number;
  nz: number;
  nw: number;
  nd: number;
  elevation: number;
  structure?: ZoneStructure3D;
  isStanding?: boolean;
  isUtility?: boolean;
  rotY?: number;
  shape?: 'rect' | 'wedge' | 'polygon';
  /** Custom polygon vertices in 600x540 SVG viewBox coordinates */
  points?: Array<[number, number]>;
  capacity?: number;
  tribuneMeta?: TribuneMeta;
}

export interface Seatmap3DPovViewerProps {
  venue: VenuePresetId;
  stageStyle: StageLayoutStyle;
  zones: VenueZone3D[];
  propItems?: EventPropPlacement[];
  selectedPropId?: string;
  selectedZone: ZoneSelection3D;
  courtSeating?: boolean;
  customGlbBuffer?: ArrayBuffer | null;
  customGlbName?: string;
  expanded?: boolean;
  viewportMode?: 'stretch' | 'landscape';
  onToggleExpand?: () => void;
  onSelectZone?: (zoneId: string) => void;
}

interface ZoneVisualEntry {
  padMat?: THREE.MeshLambertMaterial;
  borderMat: THREE.Material & { color: THREE.Color; opacity: number };
  baseHex: number;
  isWedge: boolean;
  isSolidStructure?: boolean;
  solidDefaultHex?: number;
  wedgeObj?: THREE.Object3D;
}

const VIEW_W = 600;
const VIEW_H = 540;

/**
 * Standard real-world concert stage deck heights (1.45m–1.6m) so standing/seated human eye level
 * (1.68m standing / 1.30m + riser seated) sits naturally at or just above the stage deck lip.
 */
const VENUE_BOUNDS: Record<
  VenuePresetId,
  {
    halfW: number;
    halfD: number;
    stageZ: number;
    stageW: number;
    stageD: number;
    stageH: number;
  }
> = {
  istora: {
    halfW: 36,
    halfD: 42,
    stageZ: -16.8,
    stageW: 22,
    stageD: 9.4,
    stageH: 1.2,
  },
  'balai-sarbini': {
    halfW: 31,
    halfD: 31,
    stageZ: BALAI_SARBINI_DIMS.stageZ,
    stageW: 20.6,
    stageD: 8.4,
    stageH: BALAI_SARBINI_DIMS.stageH,
  },
  'ice-bsd': {
    halfW: 38,
    halfD: 46,
    stageZ: -31,
    stageW: 24,
    stageD: 10.5,
    stageH: 1.45,
  },
  'custom-svg': {
    halfW: 34,
    halfD: 38,
    stageZ: -21,
    stageW: 11.6,
    stageD: 6.2,
    stageH: 1.25,
  },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function createStageScreenTexture(
  venueName: string,
  onReady?: () => void,
  aspectRatio = 8.4 / 4.4,
): THREE.CanvasTexture {
  return createBrandedStageScreenTexture({
    title: venueName,
    subtitle: 'Zone 3D Sightline Preview',
    maxAniso: 4,
    aspectRatio,
    onReady,
  });
}

function resolveZoneStructure(z: {
  structure?: ZoneStructure3D;
  isStanding?: boolean;
  elevation: number;
}): ZoneStructure3D {
  if (z.structure) return z.structure;
  if (z.isStanding || z.elevation <= 0.15) return 'flat';
  if (z.elevation >= 5.2) return 'balcony';
  if (z.elevation >= 1.6) return 'tribune';
  return 'platform';
}

function resolveZoneMetrics(z: {
  structure?: ZoneStructure3D;
  isStanding?: boolean;
  elevation: number;
  tribuneMeta?: TribuneMeta;
}) {
  const structure = resolveZoneStructure(z);
  const customSteps = z.tribuneMeta?.steps;
  if (structure === 'flat') {
    return { structure, baseY: 0, rise: 0.08, steps: 1, povSurfaceY: 0.08 };
  }
  if (structure === 'platform') {
    const deckH = Math.max(0.28, Math.min(z.elevation || 0.45, 1.5));
    return { structure, baseY: 0, rise: deckH, steps: 1, povSurfaceY: deckH };
  }
  if (structure === 'tribune') {
    const baseY = Math.max(0.45, Math.min(z.elevation * 0.45, 2.8));
    const steps = customSteps ? Math.max(4, Math.min(20, customSteps)) : 6;
    const rise = Math.max(2.1, Math.min(steps * 0.42, 5.2));
    return { structure, baseY, rise, steps, povSurfaceY: baseY + rise * 0.68 };
  }
  // Balcony: elevated floating upper level with stepped tiers
  const baseY = Math.max(4.6, z.elevation);
  const steps = customSteps ? Math.max(4, Math.min(16, customSteps)) : 4;
  const rise = Math.max(2.2, Math.min(steps * 0.36, 4.4));
  return { structure, baseY, rise, steps, povSurfaceY: baseY + rise * 0.62 };
}

function getStairRatios3D(count: number, placement: 'even' | 'sides' | 'center'): number[] {
  if (count <= 0) return [];
  if (placement === 'center') {
    if (count === 1) return [0.5];
    return Array.from({ length: count }, (_, i) => 0.35 + ((i + 0.5) / count) * 0.3);
  }
  if (placement === 'sides') {
    if (count === 1) return [0.1];
    if (count === 2) return [0.09, 0.91];
    return Array.from({ length: count }, (_, i) => 0.08 + (i / (count - 1)) * 0.84);
  }
  return Array.from({ length: count }, (_, i) => (i + 1) / (count + 1));
}

/**
 * Converts a 2D zone into a realistic, comfortable human-eye-height 3D camera pose.
 * Guarantees natural stage-to-eye clearance and aligns camera height with real platforms, tribunes, & balconies.
 */
function zoneWorldPose(
  zone: ZoneSelection3D,
  venue: VenuePresetId,
  stageStyle: StageLayoutStyle,
) {
  if (venue === 'istora') {
    const customIstoraPose = istoraZoneWorldPose(zone, stageStyle);
    if (customIstoraPose) return customIstoraPose;
  }
  if (venue === 'balai-sarbini') {
    const customBsPose = balaiSarbiniZoneWorldPose(zone);
    if (customBsPose) return customBsPose;
  }
  if (venue === 'ice-bsd') {
    const customIcePose = iceBsdZoneWorldPose(zone);
    if (customIcePose) return customIcePose;
  }

  const b = VENUE_BOUNDS[venue];
  const isCenterStage = stageStyle === 'center';
  const stageTargetZ = isCenterStage ? 0 : b.stageZ + b.stageD * 0.12;
  const metrics = resolveZoneMetrics(zone);

  let x = zone.nx * (b.halfW * 0.78);
  let z = zone.nz * (b.halfD * 0.78);
  const surfaceY = metrics.povSurfaceY;

  if (
    zone.tribuneMeta?.model === 'curved' &&
    zone.tribuneMeta.cx !== undefined &&
    zone.tribuneMeta.cy !== undefined &&
    zone.tribuneMeta.rInner !== undefined &&
    zone.tribuneMeta.rOuter !== undefined &&
    zone.tribuneMeta.startDeg !== undefined &&
    zone.tribuneMeta.endDeg !== undefined
  ) {
    const svgToWorldScaleX = (1.85 / VIEW_W) * (b.halfW * 0.78);
    const svgToWorldScaleZ = (1.78 / VIEW_H) * (b.halfD * 0.78);
    const worldScale = (svgToWorldScaleX + svgToWorldScaleZ) * 0.5;
    const worldCx = (zone.tribuneMeta.cx / VIEW_W - 0.5) * 1.85 * (b.halfW * 0.78);
    const worldCz = (zone.tribuneMeta.cy / VIEW_H - 0.48) * 1.78 * (b.halfD * 0.78);
    const rPos = (zone.tribuneMeta.rInner + (zone.tribuneMeta.rOuter - zone.tribuneMeta.rInner) * 0.6) * worldScale;
    const midRad = (((zone.tribuneMeta.startDeg + zone.tribuneMeta.endDeg) * 0.5) * Math.PI) / 180;
    x = worldCx + Math.sin(midRad) * rPos;
    z = worldCz - Math.cos(midRad) * rPos;
  } else if (isCenterStage) {
    const radial = Math.hypot(x, z);
    if (radial < 14.5) {
      const ang = Math.atan2(z || 1, x || 0.01);
      x = Math.cos(ang) * 14.5;
      z = Math.sin(ang) * 14.5;
    }
  } else {
    const stageFrontZ = b.stageZ + b.stageD / 2;
    if (z < stageFrontZ + 4.5) {
      z = stageFrontZ + 4.5;
    }
    if (stageStyle === 'catwalk' && Math.abs(x) < 7.8 && z < stageFrontZ + 22) {
      x = (x >= 0 ? 1 : -1) * 9.5;
    } else if (stageStyle === 'thrust' && Math.abs(x) < 7.2 && z < stageFrontZ + 11) {
      x = (x >= 0 ? 1 : -1) * 8.5;
    }
  }

  // Real human eye heights: ~1.68m standing adult, ~1.30m seated adult
  const eyeOffset = zone.isStanding && metrics.structure === 'flat' ? 1.68 : 1.3;
  const y = surfaceY + eyeOffset;

  const distFromCenter = Math.hypot(x, z - stageTargetZ);
  const stageTargetY = isCenterStage
    ? surfaceY > 3
      ? b.stageH + 2.4
      : b.stageH + 3.4
    : surfaceY > 4
      ? b.stageH + 2.2
      : b.stageH + 2.8;
  const distanceMeters = Math.max(6, Math.round(distFromCenter));

  return {
    pos: new THREE.Vector3(x, y, z),
    look: new THREE.Vector3(0, stageTargetY, stageTargetZ),
    surfaceY,
    distanceMeters,
  };
}

function disposeGroup(group: THREE.Group, skipGeos?: Set<THREE.BufferGeometry>) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !skipGeos?.has(mesh.geometry)) geometries.add(mesh.geometry);
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        materials.add(m);
        const mapMat = m as THREE.MeshStandardMaterial;
        if (mapMat.map) textures.add(mapMat.map);
        if (mapMat.aoMap) textures.add(mapMat.aoMap);
      }
    }
    const inst = obj as THREE.InstancedMesh;
    if (inst.isInstancedMesh && typeof inst.dispose === 'function') {
      inst.dispose();
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
  group.clear();
}

export const Seatmap3DPovViewer = memo(function Seatmap3DPovViewer({
  venue,
  stageStyle,
  zones,
  propItems = [],
  selectedPropId = '',
  selectedZone,
  courtSeating = true,
  customGlbBuffer = null,
  customGlbName = '',
  expanded = false,
  viewportMode = 'stretch',
  onToggleExpand,
  onSelectZone,
}: Seatmap3DPovViewerProps) {
  const { isId } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<'pov' | 'overview'>('pov');
  const [crowdMode, setCrowdMode] = useState<'on' | 'live' | 'off'>('on');
  const [crowdStats, setCrowdStats] = useState<{ seats: number; spectators: number } | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [glbError, setGlbError] = useState('');

  // ICE BSD Interactive Tenant & Sponsor Controls
  const [expoBooths, setExpoBooths] = useState<ExpoBoothUnit[]>([]);
  const [selectedBoothId, setSelectedBoothId] = useState<string | null>(null);
  const [boothViewMode, setBoothViewMode] = useState<'visitor' | 'inside'>('visitor');
  const [boothStatusFilter, setBoothStatusFilter] = useState<'all' | BoothBookingStatus>('all');
  const [trafficFlowOn, setTrafficFlowOn] = useState(false);
  const [walkMode, setWalkMode] = useState(false);
  const [expoToolsOpen, setExpoToolsOpen] = useState(false);
  const [sponsorLogoName, setSponsorLogoName] = useState('');
  const sponsorLogoImgRef = useRef<HTMLImageElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const stateRef = useRef({
    venue,
    stageStyle,
    zones,
    propItems,
    selectedPropId,
    selectedZone,
    cameraMode,
    courtSeating,
    crowdMode,
    customGlbBuffer,
    walkMode,
    boothViewMode,
    boothStatusFilter,
    trafficFlowOn,
  });
  stateRef.current = {
    venue,
    stageStyle,
    zones,
    propItems,
    selectedPropId,
    selectedZone,
    cameraMode,
    courtSeating,
    crowdMode,
    customGlbBuffer,
    walkMode,
    boothViewMode,
    boothStatusFilter,
    trafficFlowOn,
  };

  const rebuildVenueRef = useRef<(() => void) | null>(null);
  const rebuildZonesRef = useRef<(() => void) | null>(null);
  const updateHighlightsRef = useRef<(() => void) | null>(null);
  const updateCrowdModeRef = useRef<(() => void) | null>(null);
  const moveCameraRef = useRef<((mode: 'pov' | 'overview', immediate?: boolean) => void) | null>(
    null,
  );
  const expoCtrlRef = useRef<IceBsdExpoController | null>(null);
  const moveToBoothRef = useRef<((boothId: string, viewMode: 'visitor' | 'inside') => void) | null>(
    null,
  );
  const syncWalkModeRef = useRef<((enabled: boolean) => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());

  // 1. Rebuild static venue/stage/GLB ONLY when venue, stageStyle, courtSeating, or custom GLB changes
  useEffect(() => {
    rebuildVenueRef.current?.();
  }, [venue, stageStyle, courtSeating, customGlbBuffer]);

  // 2. Rebuild zone structures & placed 3D props when zones, props, or stage orientation changes
  useEffect(() => {
    rebuildZonesRef.current?.();
  }, [venue, stageStyle, zones, propItems, selectedPropId, crowdMode]);

  // 3. Zero-rebuild instant material swap on selection or POV <-> Overview switch (<0.1ms!)
  useEffect(() => {
    updateHighlightsRef.current?.();
  }, [selectedZone.id, cameraMode]);

  // 3b. Toggle crowd visibility or live animation without rebuilding geometry
  useEffect(() => {
    updateCrowdModeRef.current?.();
  }, [crowdMode]);

  // 3c. Sync ICE BSD Expo status filter, selected halo, and traffic flow overlay cleanly without rebuild
  useEffect(() => {
    if (venue !== 'ice-bsd' || customGlbBuffer) return;
    expoCtrlRef.current?.setBoothStatusFilter(boothStatusFilter);
    requestRenderRef.current?.();
  }, [boothStatusFilter, venue, customGlbBuffer]);

  useEffect(() => {
    if (venue !== 'ice-bsd' || customGlbBuffer) return;
    expoCtrlRef.current?.setTrafficFlowVisible(trafficFlowOn);
    requestRenderRef.current?.();
  }, [trafficFlowOn, venue, customGlbBuffer]);

  useEffect(() => {
    if (venue !== 'ice-bsd' || customGlbBuffer) return;
    expoCtrlRef.current?.highlightSelectedBooth(selectedBoothId);
    requestRenderRef.current?.();
  }, [selectedBoothId, venue, customGlbBuffer]);

  // Reset ICE BSD booth selection & close drawer when switching venue
  useEffect(() => {
    if (venue !== 'ice-bsd') {
      setSelectedBoothId(null);
      setExpoToolsOpen(false);
    }
    setWalkMode(false);
  }, [venue]);

  // Toggle between OrbitControls & true first-person mouse-look + WASD walk
  useEffect(() => {
    syncWalkModeRef.current?.(walkMode);
  }, [walkMode]);

  // 4. Smoothly glide camera on zone selection, structure, or camera mode switch
  useEffect(() => {
    setSelectedBoothId(null);
    moveCameraRef.current?.(cameraMode, false);
  }, [
    selectedZone.id,
    selectedZone.nx,
    selectedZone.nz,
    selectedZone.elevation,
    selectedZone.structure,
    venue,
    stageStyle,
    courtSeating,
    cameraMode,
  ]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = Math.max(mount.clientWidth, 300);
    const height = Math.max(mount.clientHeight, 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0a1a);
    scene.fog = new THREE.FogExp2(0x0b0a1a, 0.0028);

    // Natural 58° human-comfort FOV
    const camera = new THREE.PerspectiveCamera(58, width / height, 0.35, 340);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
        stencil: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    const isSoftwareGl = (() => {
      try {
        const gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    // Procedural Studio Environment Map so PBR metals, glossy stage & curved heads catch realistic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.28;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // GPU-only Crisp Bloom + OutputPass (zero DoF blur!)
    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.16, 0.4, 1.08));
      composer.addPass(new OutputPass());
    }

    let lost = false;
    let destroyed = false;
    let animatingCamera = false;
    let rafId = 0;
    let timerId = 0;
    let inTick = false;
    let lastTime = performance.now();
    const startClock = performance.now();
    let istoraCrowd: IstoraCrowdController | null = null;
    let customCrowd: { setCrowdVisible: (v: boolean) => void; animateCrowd: (t: number) => void } | null = null;

    function afterDraw(cb: () => void) {
      if (destroyed || lost) return;
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (destroyed || lost) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              timerId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(cb, 80);
            }
          };
          timerId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // Fallback below if WebGL1
      }
      timerId = window.setTimeout(cb, 80);
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      animatingCamera = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = 0;
      }
      setContextLost(true);
    };
    const onContextRestored = () => {
      lost = false;
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Ultra-fast Lambert lighting (zero PBR shader overhead!)
    const hemiLight = new THREE.HemisphereLight(0xd2dcff, 0x181430, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
    keyLight.position.set(28, 54, 32);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8b6dff, 0.7);
    rimLight.position.set(-30, 26, -38);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.12;
    controls.enablePan = false;
    controls.minDistance = 0.5;
    controls.maxDistance = 160;
    controls.maxPolarAngle = Math.PI * 0.72;

    const staticVenueGroup = new THREE.Group();
    const zonesGroup = new THREE.Group();
    const markerGroup = new THREE.Group();
    scene.add(staticVenueGroup, zonesGroup, markerGroup);

    // Single shared unit cube geometry reused across ALL rectangular pads, borders, & stage parts!
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    const sharedGeos = new Set<THREE.BufferGeometry>([unitBoxGeo]);

    const zoneVisuals = new Map<string, ZoneVisualEntry>();

    // Overview active-zone marker beacon
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.75, 24),
      new THREE.MeshBasicMaterial({
        color: 0xc6ff34,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      }),
    );
    beaconRing.rotation.x = -Math.PI / 2;
    markerGroup.add(beaconRing);

    const beaconPin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshBasicMaterial({ color: 0xc6ff34 }),
    );
    beaconPin.position.y = 3.6;
    markerGroup.add(beaconPin);

    const beaconStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6),
      new THREE.MeshBasicMaterial({ color: 0xc6ff34, transparent: true, opacity: 0.72 }),
    );
    beaconStem.position.y = 1.6;
    markerGroup.add(beaconStem);

    const walkForwardVec = new THREE.Vector3();
    const walkRightVec = new THREE.Vector3();
    const walkUpVec = new THREE.Vector3(0, 1, 0);
    const walkEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    let isLookingWithMouse = false;
    let lookLastX = 0;
    let lookLastY = 0;

    function applyWalkMovement(forwardDelta: number, strafeDelta: number) {
      camera.getWorldDirection(walkForwardVec);
      walkForwardVec.y = 0;
      if (walkForwardVec.lengthSq() < 0.0001) walkForwardVec.set(0, 0, -1);
      walkForwardVec.normalize();
      walkRightVec.crossVectors(walkForwardVec, walkUpVec).normalize();

      const dx = walkForwardVec.x * forwardDelta + walkRightVec.x * strafeDelta;
      const dz = walkForwardVec.z * forwardDelta + walkRightVec.z * strafeDelta;

      const vb = VENUE_BOUNDS[stateRef.current.venue];
      const maxX = Math.max(24, vb.halfW - 2.5);
      const maxZ = Math.max(26, vb.halfD + 1.5);
      const nextX = THREE.MathUtils.clamp(camera.position.x + dx, -maxX, maxX);
      const nextZ = THREE.MathUtils.clamp(camera.position.z + dz, -maxZ, maxZ);

      camera.position.set(nextX, 1.72, nextZ);
      animatingCamera = false;
    }

    function tick(now: number) {
      rafId = 0;
      if (destroyed || lost) return;
      inTick = true;

      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      updateProceduralMappingTime((now - startClock) / 1000);

      let keepRunning = false;

      if (stateRef.current.walkMode) {
        if (pressedKeysRef.current.size > 0) {
          const keys = pressedKeysRef.current;
          const fwd =
            (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
            (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
          const strafe =
            (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
            (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
          if (fwd !== 0 || strafe !== 0) {
            const walkSpeed = 8.4;
            applyWalkMovement(fwd * walkSpeed * delta, strafe * walkSpeed * delta);
            keepRunning = true;
          }
        }
      } else if (animatingCamera) {
        const lambda = 12;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, lambda, delta);

        if (
          camera.position.distanceTo(_targetPos) < 0.08 &&
          controls.target.distanceTo(_targetLook) < 0.08
        ) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          animatingCamera = false;
        } else {
          keepRunning = true;
        }
      }

      const isBuiltVenue =
        stateRef.current.venue === 'istora' ||
        stateRef.current.venue === 'balai-sarbini' ||
        stateRef.current.venue === 'ice-bsd';
      const activeCrowd = isBuiltVenue ? istoraCrowd : customCrowd;
      const crowdLive =
        !stateRef.current.customGlbBuffer &&
        stateRef.current.crowdMode === 'live' &&
        Boolean(activeCrowd);
      if (crowdLive && activeCrowd) {
        activeCrowd.animateCrowd((now - startClock) / 1000);
        keepRunning = true;
      }

      const dampingChanged = !stateRef.current.walkMode && controls.update();
      if (camera.position.y < 0.85) camera.position.y = 0.85;
      if (composer && !isSoftwareGl) composer.render();
      else renderer.render(scene, camera);

      inTick = false;

      if (
        (keepRunning || (!stateRef.current.walkMode && controls.enableDamping && dampingChanged)) &&
        !destroyed &&
        !lost &&
        rafId === 0
      ) {
        if (isSoftwareGl && crowdLive) {
          afterDraw(() => {
            if (!destroyed && !lost && rafId === 0) {
              rafId = requestAnimationFrame(tick);
            }
          });
        } else {
          rafId = requestAnimationFrame(tick);
        }
      }
    }

    function requestRender() {
      if (destroyed || lost || inTick || rafId !== 0) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
    requestRenderRef.current = requestRender;

    syncWalkModeRef.current = (enabled: boolean) => {
      if (enabled) {
        controls.enabled = false;
        animatingCamera = false;
        if (camera.position.y > 4.2) {
          const zStart = stateRef.current.venue === 'ice-bsd' ? 35.5 : 14.0;
          camera.position.set(0, 1.72, zStart);
          camera.lookAt(0, 1.68, zStart - 12);
        } else {
          camera.position.y = 1.72;
        }
        walkEuler.setFromQuaternion(camera.quaternion, 'YXZ');
        walkEuler.x = THREE.MathUtils.clamp(walkEuler.x, -0.58, 0.58);
        walkEuler.z = 0;
        camera.quaternion.setFromEuler(walkEuler);
        markerGroup.visible = false;
        requestRender();
      } else {
        isLookingWithMouse = false;
        pressedKeysRef.current.clear();
        camera.getWorldDirection(walkForwardVec);
        controls.target.copy(camera.position).addScaledVector(walkForwardVec, 8);
        controls.enabled = true;
        controls.update();
        requestRender();
      }
    };

    controls.addEventListener('change', () => {
      if (!inTick && !stateRef.current.walkMode) requestRender();
    });
    controls.addEventListener('start', () => {
      animatingCamera = false;
    });

    // Raycast Click-to-Inspect Expo Booths inside ICE BSD 3D View + First-Person Mouse Look ("Nengok")
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;

    const findExpoBoothIdAtPointer = (clientX: number, clientY: number): string | null => {
      if (stateRef.current.venue !== 'ice-bsd' || stateRef.current.customGlbBuffer) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(staticVenueGroup.children, true);
      for (const hit of hits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData?.expoBoothId === 'string') {
            return cur.userData.expoBoothId;
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      if (stateRef.current.walkMode) {
        isLookingWithMouse = true;
        lookLastX = e.clientX;
        lookLastY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (stateRef.current.walkMode) {
        isLookingWithMouse = false;
        renderer.domElement.style.cursor = 'crosshair';
      }
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const hitBoothId = findExpoBoothIdAtPointer(e.clientX, e.clientY);
      if (hitBoothId) {
        setWalkMode(false);
        setSelectedBoothId(hitBoothId);
        moveToBoothRef.current?.(hitBoothId, stateRef.current.boothViewMode);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.walkMode) {
        if (isLookingWithMouse) {
          const dx = e.clientX - lookLastX;
          const dy = e.clientY - lookLastY;
          lookLastX = e.clientX;
          lookLastY = e.clientY;
          walkEuler.y -= dx * 0.0042;
          walkEuler.x = THREE.MathUtils.clamp(walkEuler.x - dy * 0.0036, -0.58, 0.58);
          walkEuler.z = 0;
          camera.quaternion.setFromEuler(walkEuler);
          requestRender();
        } else {
          renderer.domElement.style.cursor = 'grab';
        }
        return;
      }
      if (stateRef.current.venue !== 'ice-bsd' || stateRef.current.customGlbBuffer) {
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      const hoverId = findExpoBoothIdAtPointer(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hoverId ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    const onWindowPointerUp = () => {
      isLookingWithMouse = false;
    };
    window.addEventListener('pointerup', onWindowPointerUp);

    const onKeyDown = (e: KeyboardEvent) => {
      if (!stateRef.current.walkMode) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ) {
        e.preventDefault();
        pressedKeysRef.current.add(e.code);
        requestRender();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (pressedKeysRef.current.has(e.code)) {
        pressedKeysRef.current.delete(e.code);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function buildStaticVenue() {
      disposeGroup(staticVenueGroup, sharedGeos);
      istoraCrowd = null;
      expoCtrlRef.current = null;
      setExpoBooths([]);
      setCrowdStats(null);
      setGlbError('');
      const {
        venue: vId,
        stageStyle: stStyle,
        courtSeating: hasCourtSeats,
        crowdMode: cMode,
        customGlbBuffer: glbBuf,
      } = stateRef.current;
      const b = VENUE_BOUNDS[vId];

      const venueDisplayName =
        vId === 'istora'
          ? 'Istora Senayan'
          : vId === 'balai-sarbini'
            ? 'Balai Sarbini'
            : vId === 'ice-bsd'
              ? 'ICE BSD Hall'
              : 'Custom Layout';

      const isDarkConcertVenue =
        vId === 'istora' || vId === 'balai-sarbini' || vId === 'ice-bsd';
      const bgHex = isDarkConcertVenue ? 0x030208 : 0x0c0b1d;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, isDarkConcertVenue ? 0.0046 : 0.003);

      // Standardized dark arena & conference expo fill across Istora, Balai Sarbini & ICE BSD
      if (isDarkConcertVenue && !glbBuf) {
        scene.environmentIntensity = vId === 'ice-bsd' ? 0.11 : 0.08;
        hemiLight.color.setHex(vId === 'ice-bsd' ? 0x3b2f6e : 0x1f1938);
        hemiLight.groundColor.setHex(0x020105);
        hemiLight.intensity = vId === 'ice-bsd' ? 0.42 : 0.2;
        keyLight.color.setHex(0xb8b2d4);
        keyLight.intensity = vId === 'ice-bsd' ? 0.28 : 0.08;
        keyLight.position.set(16, 42, 18);
        rimLight.color.setHex(0x5b21b6);
        rimLight.intensity = vId === 'ice-bsd' ? 0.26 : 0.14;

        const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
        if (vId === 'ice-bsd') {
          const iceRes = buildIceBsdExpo3D({
            group: staticVenueGroup,
            unitBoxGeo,
            maxAniso,
            onTextureReady: requestRender,
          });
          istoraCrowd = iceRes;
          expoCtrlRef.current = iceRes.expoController;
          setExpoBooths(iceRes.expoController.boothUnits);
          if (sponsorLogoImgRef.current) {
            iceRes.expoController.applySponsorLogo(sponsorLogoImgRef.current);
          }
          iceRes.expoController.setBoothStatusFilter(stateRef.current.boothStatusFilter);
          iceRes.expoController.setTrafficFlowVisible(stateRef.current.trafficFlowOn);
        } else {
          istoraCrowd =
            vId === 'istora'
              ? buildIstoraSenayan3D({
                  group: staticVenueGroup,
                  stageStyle: stStyle,
                  courtSeating: hasCourtSeats,
                  unitBoxGeo,
                  maxAniso,
                  selectedZoneId: stateRef.current.selectedZone.id,
                  onTextureReady: requestRender,
                })
              : buildBalaiSarbini3D({
                  group: staticVenueGroup,
                  unitBoxGeo,
                  maxAniso,
                  onTextureReady: requestRender,
                });
        }
        istoraCrowd.setCrowdVisible(cMode !== 'off');
        const declaredTotal = stateRef.current.zones.reduce(
          (acc, z) => acc + (z.isUtility ? 0 : z.capacity ?? 0),
          0,
        );
        const resolvedSeats = declaredTotal > 0 ? declaredTotal : istoraCrowd.seatCount;
        const fillRatio =
          istoraCrowd.seatCount > 0
            ? Math.min(1, istoraCrowd.spectatorCount / istoraCrowd.seatCount)
            : 0.92;
        setCrowdStats({
          seats: resolvedSeats,
          spectators:
            declaredTotal > 0
              ? Math.round(resolvedSeats * fillRatio)
              : istoraCrowd.spectatorCount,
        });
        applyVenueProceduralMapping(staticVenueGroup);
        requestRender();
        return;
      } else {
        scene.environmentIntensity = 0.56;
        hemiLight.color.setHex(0x78cee2);
        hemiLight.groundColor.setHex(0x6b4b32);
        hemiLight.intensity = 1.15;
        keyLight.color.setHex(0xffe4a6);
        keyLight.intensity = 1.45;
        keyLight.position.set(28, 54, 32);
        rimLight.color.setHex(0xffd78a);
        rimLight.intensity = 0.75;
      }

      // If user imported a local 3D .glb file, load and auto-scale it cleanly onto Y=0
      if (glbBuf) {
        const loader = new GLTFLoader();
        loader.parse(
          glbBuf.slice(0),
          '',
          (gltf) => {
            if (destroyed) return;
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            const maxSpan = Math.max(size.x, size.z, 0.001);
            const targetSpan = Math.max(b.halfW, b.halfD) * 1.8;
            const scale = targetSpan / maxSpan;
            root.scale.setScalar(scale);
            root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
            staticVenueGroup.add(root);

            // Base matte reference floor underneath custom GLB
            const baseFloor = new THREE.Mesh(
              new THREE.PlaneGeometry(targetSpan * 1.4, targetSpan * 1.4),
              new THREE.MeshLambertMaterial({ color: 0x131124 }),
            );
            baseFloor.rotation.x = -Math.PI / 2;
            baseFloor.position.y = -0.04;
            staticVenueGroup.add(baseFloor);
            requestRender();
          },
          () => {
            if (!destroyed) {
              setGlbError('File .glb gagal diparse — pastikan format glTF 2.0 binary valid.');
            }
          },
        );
        requestRender();
        return;
      }

      // Open-air clean floor (zero walls or ceiling!)
      const floorGeo = new THREE.PlaneGeometry(b.halfW * 2.15, b.halfD * 2.15);
      const floor = new THREE.Mesh(
        floorGeo,
        new THREE.MeshLambertMaterial({
          color: 0x17152b,
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      staticVenueGroup.add(floor);

      const gridSize = Math.max(b.halfW, b.halfD) * 2.05;
      const floorGrid = new THREE.GridHelper(gridSize, 20, 0x342f59, 0x221e3e);
      floorGrid.position.y = 0.01;
      const gridMats = Array.isArray(floorGrid.material) ? floorGrid.material : [floorGrid.material];
      for (const gm of gridMats) gm.depthWrite = false;
      staticVenueGroup.add(floorGrid);

      const pW = b.halfW * 2.12;
      const pD = b.halfD * 2.12;
      const pThick = 0.28;
      const pMat = new THREE.MeshBasicMaterial({
        color: 0x6043e8,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const pBars: Array<[number, number, number, number]> = [
        [pW, pThick, 0, -pD / 2],
        [pW, pThick, 0, pD / 2],
        [pThick, pD, -pW / 2, 0],
        [pThick, pD, pW / 2, 0],
      ];
      for (const [bw, bd, bx, bz] of pBars) {
        const bar = new THREE.Mesh(unitBoxGeo, pMat);
        bar.scale.set(bw, 0.04, bd);
        bar.position.set(bx, 0.04, bz);
        staticVenueGroup.add(bar);
      }

      // Main Stage (standard real-world 1.45m–1.60m deck height!)
      const isCenter = stStyle === 'center';
      const stageGroup = new THREE.Group();
      stageGroup.position.set(0, 0, isCenter ? 0 : b.stageZ);

      const deckW = isCenter ? 9.6 : stStyle === 'dual-wing' ? b.stageW + 6.4 : b.stageW;
      const deckD = isCenter ? 14.0 : b.stageD;
      const deck = new THREE.Mesh(
        unitBoxGeo,
        new THREE.MeshLambertMaterial({ color: 0x1d1a34 }),
      );
      deck.scale.set(deckW, b.stageH, deckD);
      deck.position.y = b.stageH / 2;
      stageGroup.add(deck);

      const deckTop = new THREE.Mesh(
        new THREE.PlaneGeometry(deckW - 0.4, deckD - 0.4),
        new THREE.MeshLambertMaterial({ color: 0x2b264c }),
      );
      deckTop.rotation.x = -Math.PI / 2;
      deckTop.position.y = b.stageH + 0.02;
      stageGroup.add(deckTop);

      const strip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
      strip.scale.set(deckW + 0.16, 0.1, deckD + 0.16);
      strip.position.y = b.stageH - 0.07;
      stageGroup.add(strip);

      if (stStyle === 'catwalk' && !isCenter) {
        const tipD = 4.6;
        const tipW = 5.4;
        const runwayLen = 9.0;
        const runway = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x201c3e }));
        runway.scale.set(2.8, b.stageH, runwayLen);
        runway.position.set(0, b.stageH / 2, deckD / 2 + runwayLen / 2);
        stageGroup.add(runway);

        const runwayLip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
        runwayLip.scale.set(2.94, 0.1, runwayLen + 0.14);
        runwayLip.position.set(0, b.stageH - 0.07, deckD / 2 + runwayLen / 2);
        stageGroup.add(runwayLip);

        const tip = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x26214e }));
        tip.scale.set(tipW, b.stageH, tipD);
        tip.position.set(0, b.stageH / 2, deckD / 2 + runwayLen + tipD / 2);
        stageGroup.add(tip);

        const tipLip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
        tipLip.scale.set(tipW + 0.14, 0.1, tipD + 0.14);
        tipLip.position.set(0, b.stageH - 0.07, deckD / 2 + runwayLen + tipD / 2);
        stageGroup.add(tipLip);
      } else if (stStyle === 'thrust' && !isCenter) {
        const thrustW = 6.2;
        const thrustD = 5.4;
        const thrust = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x241f46 }));
        thrust.scale.set(thrustW, b.stageH, thrustD);
        thrust.position.set(0, b.stageH / 2, deckD / 2 + thrustD / 2);
        stageGroup.add(thrust);

        const thrustLip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
        thrustLip.scale.set(thrustW + 0.14, 0.1, thrustD + 0.14);
        thrustLip.position.set(0, b.stageH - 0.07, deckD / 2 + thrustD / 2);
        stageGroup.add(thrustLip);
      } else if (stStyle === 'dual-wing' && !isCenter) {
        const wingMat = new THREE.MeshLambertMaterial({ color: 0x16132b });
        const wingScreenMat = new THREE.MeshBasicMaterial({ color: 0x513edd });
        for (const side of [-1, 1]) {
          const wingGroup = new THREE.Group();
          wingGroup.position.set(side * (deckW / 2 - 1.7), b.stageH + 2.25, -deckD * 0.12);
          wingGroup.rotation.y = side * -0.24;

          const wingFrame = new THREE.Mesh(unitBoxGeo, wingMat);
          wingFrame.scale.set(3.2, 4.1, 0.4);
          wingGroup.add(wingFrame);

          const wingFace = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 3.65), wingScreenMat);
          wingFace.position.z = 0.22;
          wingGroup.add(wingFace);

          stageGroup.add(wingGroup);
        }
      }

      const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      const ledAspect = isCenter ? 5.4 / 2.6 : 8.4 / 4.4;
      const ledTex = createStageScreenTexture(venueDisplayName, requestRender, ledAspect);
      ledTex.anisotropy = maxAniso;

      if (isCenter) {
        const cubeH = 2.6;
        const cubeW = 5.4;
        const cubeY = b.stageH + 6.4;
        const trussY = cubeY + cubeH / 2 + 1.0;

        const screenMat = new THREE.MeshBasicMaterial({ map: ledTex });
        const capMat = new THREE.MeshLambertMaterial({ color: 0x141228 });
        const cube = new THREE.Mesh(unitBoxGeo, [
          screenMat,
          screenMat,
          capMat,
          capMat,
          screenMat,
          screenMat,
        ]);
        cube.scale.set(cubeW, cubeH, cubeW);
        cube.position.y = cubeY;
        stageGroup.add(cube);

        const rig = new THREE.Mesh(
          new THREE.TorusGeometry(6.2, 0.24, 6, 28),
          new THREE.MeshLambertMaterial({ color: 0xa4accf }),
        );
        rig.rotation.x = Math.PI / 2;
        rig.position.y = trussY;
        stageGroup.add(rig);

        const cableMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
        const cableGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.15, 6);
        const cornerOff = cubeW * 0.46;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cable = new THREE.Mesh(cableGeo, cableMat);
            cable.position.set(sx * cornerOff, cubeY + cubeH / 2 + 0.55, sz * cornerOff);
            stageGroup.add(cable);
          }
        }
      } else {
        // Real-world ~8m wide concert LED screen proportioned accurately to drum kit (3m), booths (3.4m) & people (1.72m)
        const ledW = 8.4;
        const ledH = 4.4;
        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(ledW, ledH),
          new THREE.MeshBasicMaterial({ map: ledTex }),
        );
        screen.position.set(0, b.stageH + ledH / 2 + 0.35, -deckD * 0.28);
        stageGroup.add(screen);

        const backFrame = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x100e1c }));
        backFrame.scale.set(ledW + 0.55, ledH + 0.55, 0.45);
        backFrame.position.set(0, b.stageH + ledH / 2 + 0.35, -deckD * 0.28 - 0.26);
        stageGroup.add(backFrame);

        const towerMat = new THREE.MeshLambertMaterial({ color: 0x5c6084 });
        for (const side of [-1, 1]) {
          const tower = new THREE.Mesh(unitBoxGeo, towerMat);
          tower.scale.set(0.6, ledH + 2.4, 0.6);
          tower.position.set(side * (deckW / 2 + 0.32), (ledH + 2.4) / 2, -deckD * 0.24);
          stageGroup.add(tower);
        }
      }

      staticVenueGroup.add(stageGroup);

      // Enrich open-air custom layout with floating sunlit voxel island diorama surround (zero obstruction!)
      scene.background = new THREE.Color(0x6ec5d4);
      scene.fog = new THREE.FogExp2(0xb8e6dc, 0.0022);
      const voxelTracker = createResourceTracker();
      const voxelMats = new LegoMaterialBank(voxelTracker, Math.min(renderer.capabilities.getMaxAnisotropy(), 4));
      const skyDome = createVoxelSkyDome(voxelTracker, 240);
      staticVenueGroup.add(skyDome.mesh);

      const oceanDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(160, 165, 1.2, 36),
        voxelMats.plastic(0x1896b8, {
          surface: 'water',
          roughness: 0.22,
          uvRepeat: [32, 32],
        }),
      );
      oceanDisc.position.y = -2.8;
      staticVenueGroup.add(oceanDisc);

      buildFloatingIslandUnderbelly(
        staticVenueGroup,
        voxelTracker,
        voxelMats,
        b.halfW * 1.1,
        b.halfD * 1.1,
        -0.14,
        -2.2,
        907,
      );

      const ringIslets: Array<[number, number, number, number]> = [
        [b.halfW + 18, -b.halfD - 10, 3.6, 4.2],
        [-b.halfW - 18, -b.halfD - 10, 3.8, 4.4],
        [b.halfW + 22, 6, 3.2, 3.7],
        [-b.halfW - 22, 8, 3.5, 4.0],
        [b.halfW + 14, b.halfD + 16, 3.4, 3.8],
        [-b.halfW - 14, b.halfD + 16, 3.3, 3.6],
        [0, b.halfD + 24, 3.0, 3.4],
        [0, -b.halfD - 24, 3.8, 4.5],
      ];
      for (let i = 0; i < ringIslets.length; i++) {
        const [ix, iz, ir, ih] = ringIslets[i];
        const islet = buildVoxelSeaIslet(voxelTracker, voxelMats, ir, ih, i * 19 + 7);
        islet.position.set(ix, -2.2, iz);
        staticVenueGroup.add(islet);
      }

      const cornerCrags: Array<[number, number, number]> = [
        [-b.halfW - 2.4, -b.halfD - 2.4, 1.4],
        [b.halfW + 2.4, -b.halfD - 2.4, 1.35],
        [-b.halfW - 2.6, b.halfD + 2.2, 1.25],
        [b.halfW + 2.6, b.halfD + 2.2, 1.3],
      ];
      for (let i = 0; i < cornerCrags.length; i++) {
        const [cx, cz, sc] = cornerCrags[i];
        const crag = buildVoxelRockCrag(voxelTracker, voxelMats, sc, i * 23 + 11);
        crag.position.set(cx, -0.05, cz);
        staticVenueGroup.add(crag);

        const oak = buildLegoOakTree(voxelTracker, voxelMats, TIX_LEGO.LEAF_SUNLIT, TIX_LEGO.LEAF_MID, 1.15);
        oak.position.set(cx + (cx > 0 ? 1.8 : -1.8), -0.05, cz + (cz > 0 ? -2.2 : 2.2));
        staticVenueGroup.add(oak);
      }

      const skyClouds: Array<[number, number, number, number]> = [
        [-38, 15.8, -36, 1.85],
        [-10, 18.2, -42, 2.1],
        [24, 16.8, -38, 1.95],
        [44, 14.8, -4, 1.65],
        [-44, 15.4, 8, 1.75],
        [18, 17.5, -46, 1.8],
      ];
      for (const [cx, cy, cz, sc] of skyClouds) {
        const cloud = buildLegoCloud(voxelTracker, voxelMats, sc);
        cloud.position.set(cx, cy, cz);
        staticVenueGroup.add(cloud);
      }

      applyVenueProceduralMapping(staticVenueGroup);
      requestRender();
    }

    function buildZones() {
      disposeGroup(zonesGroup, sharedGeos);
      zoneVisuals.clear();
      customCrowd = null;
      const {
        venue: vId,
        zones: zList,
        propItems: pItems = [],
        selectedPropId: activePropId,
        customGlbBuffer: glbBuf,
        crowdMode: cMode,
        stageStyle: stStyle,
      } = stateRef.current;
      const b = VENUE_BOUNDS[vId];

      // Collect standardized spectator placements for Custom Builder & Tribune Builder zones
      const customSpectators: SpectatorPlacement[] = [];
      const totalDeclaredSeats = zList.reduce((acc, z) => acc + (z.isUtility ? 0 : z.capacity ?? 0), 0);
      if (!glbBuf && totalDeclaredSeats > 0) {
        const fillRatio = vId === 'custom-svg' ? 1 : 0.92;
        setCrowdStats({
          seats: totalDeclaredSeats,
          spectators: Math.round(totalDeclaredSeats * fillRatio),
        });
      }

      for (const zItem of zList) {
        // Preset architectural Istora, Balai Sarbini & ICE BSD Expo zones are sculpted in their 3D builders!
        if (
          (vId === 'istora' && !glbBuf && zItem.id.startsWith('ist-')) ||
          (vId === 'balai-sarbini' && !glbBuf && zItem.id.startsWith('bs-')) ||
          (vId === 'ice-bsd' && !glbBuf && zItem.id.startsWith('ice-'))
        ) {
          continue;
        }
        const tierInfo = TIER_COLORS[zItem.tier];

        const metrics = resolveZoneMetrics(zItem);
        const isSolid = metrics.structure !== 'flat';
        const solidDefaultHex =
          metrics.structure === 'balcony'
            ? 0x2b2754
            : metrics.structure === 'tribune'
              ? 0x25355a
              : 0x201d38;

        // Custom SVG (<path>/<polygon>/<circle>) or Pen Tool Polygon in 3D with automatic multi-level extrusion!
        if (zItem.shape === 'polygon' && zItem.points && zItem.points.length >= 3) {
          const worldPts = zItem.points.map(([px, py]) => {
            const nx = (px / VIEW_W - 0.5) * 1.85;
            const nz = (py / VIEW_H - 0.48) * 1.78;
            return new THREE.Vector2(nx * (b.halfW * 0.78), -(nz * (b.halfD * 0.78)));
          });
          const shape = new THREE.Shape(worldPts);

          const padMat = new THREE.MeshLambertMaterial({
            color: isSolid ? solidDefaultHex : 0x1d1b30,
            transparent: !isSolid,
            opacity: isSolid ? 1 : 0.25,
            side: THREE.DoubleSide,
            depthWrite: isSolid,
          });

          let topBorderY = 0.14;
          if (metrics.structure === 'flat') {
            const shapeGeo = new THREE.ShapeGeometry(shape);
            const padMesh = new THREE.Mesh(shapeGeo, padMat);
            padMesh.rotation.x = -Math.PI / 2;
            padMesh.position.y = 0.12;
            zonesGroup.add(padMesh);
            topBorderY = 0.16;
          } else if (metrics.structure === 'platform') {
            const extGeo = new THREE.ExtrudeGeometry(shape, { depth: metrics.rise, bevelEnabled: false });
            const mesh = new THREE.Mesh(extGeo, padMat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = 0;
            zonesGroup.add(mesh);
            topBorderY = metrics.rise + 0.06;
          } else if (metrics.structure === 'tribune') {
            // Solid multi-tier terraced polygon (3 ascending levels!)
            const tierCount = 3;
            const totalH = metrics.baseY + metrics.rise;
            const extGeo = new THREE.ExtrudeGeometry(shape, {
              depth: totalH * 0.72,
              bevelEnabled: false,
            });
            const mesh = new THREE.Mesh(extGeo, padMat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = 0;
            zonesGroup.add(mesh);
            // Add subtle inner horizontal step rings on top
            for (let t = 1; t < tierCount; t++) {
              const sFactor = 1 - t * 0.14;
              const ringPts = worldPts.map((pt) => {
                const cxP = worldPts.reduce((acc, p) => acc + p.x, 0) / worldPts.length;
                const cyP = worldPts.reduce((acc, p) => acc + p.y, 0) / worldPts.length;
                return new THREE.Vector2(cxP + (pt.x - cxP) * sFactor, cyP + (pt.y - cyP) * sFactor);
              });
              const subShape = new THREE.Shape(ringPts);
              const subGeo = new THREE.ExtrudeGeometry(subShape, {
                depth: (totalH * 0.28) / tierCount,
                bevelEnabled: false,
              });
              const subMesh = new THREE.Mesh(subGeo, padMat);
              subMesh.rotation.x = -Math.PI / 2;
              subMesh.position.y = totalH * 0.72 + ((t - 1) * (totalH * 0.28)) / tierCount;
              zonesGroup.add(subMesh);
            }
            topBorderY = totalH + 0.08;
          } else {
            // Balcony: floating elevated polygon slab open underneath!
            const slabThick = 0.65;
            const extGeo = new THREE.ExtrudeGeometry(shape, { depth: slabThick, bevelEnabled: false });
            const mesh = new THREE.Mesh(extGeo, padMat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = metrics.baseY;
            zonesGroup.add(mesh);
            topBorderY = metrics.baseY + slabThick + 0.08;
          }

          const borderPts: number[] = [];
          for (let i = 0; i < worldPts.length; i++) {
            const p0 = worldPts[i];
            const p1 = worldPts[(i + 1) % worldPts.length];
            borderPts.push(p0.x, topBorderY, -p0.y, p1.x, topBorderY, -p1.y);
          }
          const bGeo = new THREE.BufferGeometry();
          bGeo.setAttribute('position', new THREE.Float32BufferAttribute(borderPts, 3));
          const borderMat = new THREE.LineBasicMaterial({
            color: tierInfo.hex,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          });
          zonesGroup.add(new THREE.LineSegments(bGeo, borderMat));
          zoneVisuals.set(zItem.id, {
            padMat,
            borderMat,
            baseHex: tierInfo.hex,
            isWedge: false,
            isSolidStructure: isSolid,
            solidDefaultHex,
          });
          continue;
        }

        // Custom Curved Wedge Tribune from Tribune Builder (true LatheGeometry steps + stairs + curved spectators)
        if (
          zItem.shape === 'wedge' &&
          zItem.tribuneMeta?.model === 'curved' &&
          zItem.tribuneMeta.cx !== undefined &&
          zItem.tribuneMeta.cy !== undefined &&
          zItem.tribuneMeta.rInner !== undefined &&
          zItem.tribuneMeta.rOuter !== undefined &&
          zItem.tribuneMeta.startDeg !== undefined &&
          zItem.tribuneMeta.endDeg !== undefined
        ) {
          const tm = zItem.tribuneMeta;
          const svgToWorldScaleX = (1.85 / VIEW_W) * (b.halfW * 0.78);
          const svgToWorldScaleZ = (1.78 / VIEW_H) * (b.halfD * 0.78);
          const worldScale = (svgToWorldScaleX + svgToWorldScaleZ) * 0.5;
          const worldCx = (tm.cx! / VIEW_W - 0.5) * 1.85 * (b.halfW * 0.78);
          const worldCz = (tm.cy! / VIEW_H - 0.48) * 1.78 * (b.halfD * 0.78);
          const rIn = Math.max(4, tm.rInner! * worldScale);
          const rOut = Math.max(rIn + 2.5, tm.rOuter! * worldScale);
          const startDeg = tm.startDeg!;
          const endDeg = tm.endDeg!;
          const stepCount = metrics.steps;
          const isBalcony = metrics.structure === 'balcony';
          const stepBottomY = isBalcony ? metrics.baseY - 0.45 : 0;

          const profile: THREE.Vector2[] = [];
          const ringStep = (rOut - rIn) / stepCount;
          profile.push(new THREE.Vector2(rIn, stepBottomY));
          for (let s = 0; s < stepCount; s++) {
            const frac = (s + 1) / stepCount;
            const yTop = metrics.baseY + frac * metrics.rise;
            const r0 = rIn + s * ringStep;
            const r1 = rIn + (s + 1) * ringStep;
            profile.push(new THREE.Vector2(r0, yTop));
            profile.push(new THREE.Vector2(r1, yTop));
          }
          profile.push(new THREE.Vector2(rOut, stepBottomY));
          profile.push(new THREE.Vector2(rIn, stepBottomY));

          const phiStart = ((180 - endDeg) * Math.PI) / 180;
          const phiLength = Math.max(0.08, ((endDeg - startDeg) * Math.PI) / 180);
          const arcSegs = Math.max(12, Math.round(((endDeg - startDeg) / 180) * 32));
          const latheGeo = new THREE.LatheGeometry(profile, arcSegs, phiStart, phiLength);

          const padMat = new THREE.MeshLambertMaterial({
            color: solidDefaultHex,
          });
          const wedgeMesh = new THREE.Mesh(latheGeo, padMat);
          wedgeMesh.position.set(worldCx, 0, worldCz);
          zonesGroup.add(wedgeMesh);

          // Front LED Fascia Arc facing the stage
          const fasciaProf = [
            new THREE.Vector2(rIn - 0.14, metrics.baseY + (isBalcony ? -0.15 : 0.1)),
            new THREE.Vector2(rIn + 0.08, metrics.baseY + (isBalcony ? -0.15 : 0.1)),
            new THREE.Vector2(rIn + 0.08, metrics.baseY + (isBalcony ? 0.35 : 0.42)),
            new THREE.Vector2(rIn - 0.14, metrics.baseY + (isBalcony ? 0.35 : 0.42)),
          ];
          const fasciaGeo = new THREE.LatheGeometry(fasciaProf, arcSegs, phiStart, phiLength);
          const borderMat = new THREE.MeshBasicMaterial({
            color: tierInfo.hex,
            transparent: true,
            opacity: 0.9,
          });
          const fasciaMesh = new THREE.Mesh(fasciaGeo, borderMat);
          fasciaMesh.position.set(worldCx, 0, worldCz);
          zonesGroup.add(fasciaMesh);

          // Radial Concrete Staircases along stairRatios
          const stairRatios = getStairRatios3D(tm.stairCount, tm.stairPlacement);
          const stairMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
          for (const ratio of stairRatios) {
            const deg = startDeg + (endDeg - startDeg) * ratio;
            const rad = (deg * Math.PI) / 180;
            const dirX = Math.sin(rad);
            const dirZ = -Math.cos(rad);
            for (let s = 0; s < stepCount; s++) {
              const rMid = rIn + (s + 0.5) * ringStep;
              const yTop = metrics.baseY + ((s + 1) / stepCount) * metrics.rise;
              const tread = new THREE.Mesh(unitBoxGeo, stairMat);
              tread.scale.set(0.95, 0.22, ringStep * 1.05);
              tread.position.set(worldCx + dirX * rMid, yTop + 0.08, worldCz + dirZ * rMid);
              tread.rotation.y = -rad;
              zonesGroup.add(tread);
            }
          }

          zoneVisuals.set(zItem.id, {
            padMat,
            borderMat,
            baseHex: tierInfo.hex,
            isWedge: false,
            isSolidStructure: true,
            solidDefaultHex,
          });

          // Standardized Curved Spectator Crowd respecting staircase gaps!
          if (!zItem.isUtility && (zItem.capacity ?? 0) > 0 && cMode !== 'off') {
            const cap = Math.max(10, zItem.capacity ?? 100);
            const targetCount = Math.min(340, Math.max(16, Math.round(cap / 6)));
            const arcSpan = Math.max(15, endDeg - startDeg);
            const cols = Math.max(4, Math.ceil(targetCount / stepCount));
            const targetStageZ = stStyle === 'center' ? 0 : b.stageZ;
            let placed = 0;
            for (let s = 0; s < stepCount && placed < targetCount && customSpectators.length < 2200; s++) {
              const frac = (s + 1) / stepCount;
              const rPos = rIn + (s + 0.55) * ringStep;
              const yBase = metrics.baseY + frac * metrics.rise;
              for (let c = 0; c < cols && placed < targetCount && customSpectators.length < 2200; c++) {
                const cf = (c + 0.5) / cols;
                // Skip spectators placed on a concrete staircase aisle
                if (stairRatios.some((sr) => Math.abs(cf - sr) * arcSpan < 3.6)) continue;
                const deg = startDeg + cf * arcSpan;
                const rad = (deg * Math.PI) / 180;
                const px = worldCx + Math.sin(rad) * rPos;
                const pz = worldCz - Math.cos(rad) * rPos;
                const yaw = Math.atan2(-px, targetStageZ - pz);
                customSpectators.push({ x: px, y: yBase, z: pz, yaw });
                placed++;
              }
            }
          }
          continue;
        }

        // Standard rectangular zone: supports Flat, Platform, Stepped 3D Tribune (facing stage), & Floating Upper Balcony!
        const cx = zItem.nx * (b.halfW * 0.78);
        const cz = zItem.nz * (b.halfD * 0.78);
        const bw = Math.max(3.6, zItem.nw * (b.halfW * 0.78));
        const bd = Math.max(3.2, zItem.nd * (b.halfD * 0.78));
        const rotY = zItem.rotY ?? 0;

        const zoneGroup = new THREE.Group();
        zoneGroup.position.set(cx, 0, cz);
        zoneGroup.rotation.y = rotY;

        const padMat = new THREE.MeshLambertMaterial({
          color: isSolid ? solidDefaultHex : 0x1d1b30,
          transparent: !isSolid,
          opacity: isSolid ? 1 : 0.25,
          depthWrite: isSolid,
        });
        const borderMat = new THREE.MeshBasicMaterial({
          color: tierInfo.hex,
          transparent: true,
          opacity: 0.85,
        });

        const isCenter = stateRef.current.stageStyle === 'center';
        const stageZ = isCenter ? 0 : b.stageZ;
        const dxStage = 0 - cx;
        const dzStage = stageZ - cz;

        if (metrics.structure === 'tribune' || metrics.structure === 'balcony') {
          // Determine which side faces the stage so concrete stairs always ascend AWAY from the stage!
          const isSideWing = Math.abs(dxStage) > Math.abs(dzStage) * 1.15;
          const stepCount = metrics.steps;
          const isBalcony = metrics.structure === 'balcony';

          for (let s = 0; s < stepCount; s++) {
            const frac = (s + 1) / stepCount;
            const stepTopY = metrics.baseY + frac * metrics.rise;
            const stepBottomY = isBalcony ? metrics.baseY - 0.35 : 0;
            const stepH = Math.max(0.35, stepTopY - stepBottomY);

            const stepMesh = new THREE.Mesh(unitBoxGeo, padMat);
            if (isSideWing) {
              // Ascend along X away from stage center X=0 (dir = -1 for left wing, +1 for right wing)
              const ascendDir = cx >= 0 ? 1 : -1;
              const sliceW = bw / stepCount;
              const localX = ascendDir * (-bw / 2 + (s + 0.5) * sliceW);
              stepMesh.scale.set(sliceW * 0.99, stepH, bd);
              stepMesh.position.set(localX, stepBottomY + stepH / 2, 0);
            } else {
              // Ascend along Z away from stageZ (dir = +1 when zone is south of stage, -1 when north)
              const ascendDir = cz >= stageZ ? 1 : -1;
              const sliceD = bd / stepCount;
              const localZ = ascendDir * (-bd / 2 + (s + 0.5) * sliceD);
              stepMesh.scale.set(bw, stepH, sliceD * 0.99);
              stepMesh.position.set(0, stepBottomY + stepH / 2, localZ);
            }
            zoneGroup.add(stepMesh);
          }

          // Render Concrete Staircases along straight tribune if configured via Tribune Builder
          const stairRatios = zItem.tribuneMeta
            ? getStairRatios3D(zItem.tribuneMeta.stairCount, zItem.tribuneMeta.stairPlacement)
            : [];
          if (stairRatios.length > 0) {
            const stairMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
            for (const ratio of stairRatios) {
              for (let s = 0; s < stepCount; s++) {
                const frac = (s + 1) / stepCount;
                const stepTopY = metrics.baseY + frac * metrics.rise;
                const tread = new THREE.Mesh(unitBoxGeo, stairMat);
                if (isSideWing) {
                  const ascendDir = cx >= 0 ? 1 : -1;
                  const sliceW = bw / stepCount;
                  const localX = ascendDir * (-bw / 2 + (s + 0.5) * sliceW);
                  const localZ = (ratio - 0.5) * bd;
                  tread.scale.set(sliceW * 1.02, 0.18, 1.05);
                  tread.position.set(localX, stepTopY + 0.08, localZ);
                } else {
                  const ascendDir = cz >= stageZ ? 1 : -1;
                  const sliceD = bd / stepCount;
                  const localZ = ascendDir * (-bd / 2 + (s + 0.5) * sliceD);
                  const localX = (ratio - 0.5) * bw;
                  tread.scale.set(1.05, 0.18, sliceD * 1.02);
                  tread.position.set(localX, stepTopY + 0.08, localZ);
                }
                zoneGroup.add(tread);
              }
            }
          }

          // Crisp front LED fascia ribbon facing the stage (marks active color & balcony front edge)
          const fascia = new THREE.Mesh(unitBoxGeo, borderMat);
          const fasciaY = isBalcony ? metrics.baseY + 0.12 : metrics.baseY + 0.32;
          if (isSideWing) {
            const frontX = cx >= 0 ? -bw / 2 : bw / 2;
            fascia.scale.set(0.18, isBalcony ? 0.42 : 0.24, bd);
            fascia.position.set(frontX, fasciaY, 0);
          } else {
            const frontZ = cz >= stageZ ? -bd / 2 : bd / 2;
            fascia.scale.set(bw, isBalcony ? 0.42 : 0.24, 0.18);
            fascia.position.set(0, fasciaY, frontZ);
          }
          zoneGroup.add(fascia);
        } else {
          // Flat floor or low solid Platform (+40cm / +60cm)
          const slabH = metrics.structure === 'platform' ? metrics.rise : 0.08;
          const padBaseY = metrics.structure === 'platform' ? 0 : 0.08;
          const pad = new THREE.Mesh(unitBoxGeo, padMat);
          pad.scale.set(bw, slabH, bd);
          pad.position.y = padBaseY + slabH / 2;
          zoneGroup.add(pad);

          const borderW = 0.22;
          const borderH = 0.045;
          const borderY = padBaseY + slabH + borderH / 2 + 0.02;
          const frameBars: Array<[number, number, number, number]> = [
            [bw, borderW, 0, -bd / 2 + borderW / 2],
            [bw, borderW, 0, bd / 2 - borderW / 2],
            [borderW, Math.max(0.1, bd - borderW * 2), -bw / 2 + borderW / 2, 0],
            [borderW, Math.max(0.1, bd - borderW * 2), bw / 2 - borderW / 2, 0],
          ];
          for (const [fw, fd, fx, fz] of frameBars) {
            const bar = new THREE.Mesh(unitBoxGeo, borderMat);
            bar.scale.set(fw, borderH, fd);
            bar.position.set(fx, borderY, fz);
            zoneGroup.add(bar);
          }
        }

        zonesGroup.add(zoneGroup);
        zoneVisuals.set(zItem.id, {
          padMat,
          borderMat,
          baseHex: tierInfo.hex,
          isWedge: false,
          isSolidStructure: isSolid,
          solidDefaultHex,
        });

        // Populate proportional standardized 3D purple spectators for Custom Layout Builder & ICE BSD (respecting staircases!)
        if ((vId === 'custom-svg' || vId === 'ice-bsd') && !glbBuf && !zItem.isUtility && (zItem.capacity ?? 0) > 0 && cMode !== 'off') {
          const cap = Math.max(10, zItem.capacity ?? 100);
          const count = Math.min(260, Math.max(12, Math.round(cap / 7)));
          const cols = Math.max(3, Math.round(Math.sqrt((count * bw) / Math.max(1, bd))));
          const rows = Math.max(2, Math.ceil(count / cols));
          const spanX = Math.max(1.2, bw - 1.0);
          const spanZ = Math.max(1.2, bd - 1.0);
          const isSideWing = Math.abs(dxStage) > Math.abs(dzStage) * 1.15;
          const stairRatios = zItem.tribuneMeta
            ? getStairRatios3D(zItem.tribuneMeta.stairCount, zItem.tribuneMeta.stairPlacement)
            : [];
          let placed = 0;

          for (let r = 0; r < rows && placed < count && customSpectators.length < 2200; r++) {
            const rf = rows === 1 ? 0.5 : r / (rows - 1);
            let localY = metrics.structure === 'flat' ? 0.16 : metrics.rise + 0.04;
            if (metrics.structure === 'tribune' || metrics.structure === 'balcony') {
              if (isSideWing) {
                const frac = cx >= 0 ? rf : 1 - rf;
                localY = metrics.baseY + (0.2 + frac * 0.8) * metrics.rise + 0.04;
              } else {
                const frac = cz >= stageZ ? rf : 1 - rf;
                localY = metrics.baseY + (0.2 + frac * 0.8) * metrics.rise + 0.04;
              }
            }
            for (let c = 0; c < cols && placed < count && customSpectators.length < 2200; c++) {
              const cf = cols === 1 ? 0.5 : c / (cols - 1);
              if (
                stairRatios.length > 0 &&
                stairRatios.some((sr) =>
                  isSideWing ? Math.abs(rf - sr) * bd < 1.3 : Math.abs(cf - sr) * bw < 1.3,
                )
              ) {
                continue;
              }
              const px = cx + (cf - 0.5) * spanX;
              const pz = cz + (rf - 0.5) * spanZ;
              const yaw = Math.atan2(-px, stageZ - pz);
              customSpectators.push({ x: px, y: localY, z: pz, yaw });
              placed++;
            }
          }
        }
      }

      if (vId === 'custom-svg' && !glbBuf && customSpectators.length > 0 && cMode !== 'off') {
        const stdCrowd = createStandardSpectatorMeshes(customSpectators, { visible: true });
        zonesGroup.add(stdCrowd.bodyMesh, stdCrowd.headMesh);
        customCrowd = {
          setCrowdVisible: (visible: boolean) => {
            stdCrowd.bodyMesh.visible = visible;
            stdCrowd.headMesh.visible = visible;
          },
          animateCrowd: stdCrowd.animateCrowd,
        };
      }

      // Render dragged & resized 3D Library Props (Music Gear, Booths, Gates, Tables, Lounge, Rigging, or API GLBs)
      if (!glbBuf && pItems.length > 0) {
        const gltfLoader = new GLTFLoader();
        for (const prop of pItems) {
          const propCx = ((prop.x + prop.w / 2) / VIEW_W - 0.5) * 1.85 * (b.halfW * 0.78);
          const propCz = ((prop.y + prop.h / 2) / VIEW_H - 0.48) * 1.78 * (b.halfD * 0.78);
          const isStageProp = prop.category === 'music' || prop.assetId === 'stage-lectern-podium';
          const floorBaseY =
            isStageProp && Math.abs(propCx) < b.stageW * 0.55 && Math.abs(propCz - b.stageZ) < b.stageD * 0.65
              ? b.stageH
              : 0;

          if (prop.id === activePropId) {
            const selRing = new THREE.Mesh(
              new THREE.RingGeometry(
                Math.max(prop.widthMeters, prop.depthMeters) * 0.52,
                Math.max(prop.widthMeters, prop.depthMeters) * 0.58,
                24,
              ),
              new THREE.MeshBasicMaterial({ color: 0xc6ff34, side: THREE.DoubleSide }),
            );
            selRing.rotation.x = -Math.PI / 2;
            selRing.position.set(propCx, floorBaseY + 0.04, propCz);
            zonesGroup.add(selRing);
          }

          if (prop.modelUrl) {
            const proxyUrl = `/api/3d-library/proxy-glb?url=${encodeURIComponent(prop.modelUrl)}`;
            gltfLoader.load(
              proxyUrl,
              (gltf) => {
                if (destroyed) return;
                const root = gltf.scene;
                const box = new THREE.Box3().setFromObject(root);
                const size = new THREE.Vector3();
                const center = new THREE.Vector3();
                box.getSize(size);
                box.getCenter(center);
                const sx = prop.widthMeters / Math.max(size.x, 0.05);
                const sz = prop.depthMeters / Math.max(size.z, 0.05);
                const sy = ((sx + sz) * 0.5) * prop.heightScale;
                root.scale.set(sx, sy, sz);
                root.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);
                const holder = new THREE.Group();
                holder.position.set(propCx, floorBaseY, propCz);
                holder.rotation.y = (prop.rotY * Math.PI) / 180;
                holder.add(root);
                zonesGroup.add(holder);
                requestRender();
              },
              undefined,
              () => {
                if (destroyed) return;
                placeScaledPropInGroup(zonesGroup, prop.assetId, {
                  x: propCx,
                  y: floorBaseY,
                  z: propCz,
                  widthMeters: prop.widthMeters,
                  depthMeters: prop.depthMeters,
                  heightScale: prop.heightScale,
                  rotY: (prop.rotY * Math.PI) / 180,
                  onTextureReady: requestRender,
                });
                requestRender();
              },
            );
          } else {
            placeScaledPropInGroup(zonesGroup, prop.assetId, {
              x: propCx,
              y: floorBaseY,
              z: propCz,
              widthMeters: prop.widthMeters,
              depthMeters: prop.depthMeters,
              heightScale: prop.heightScale,
              rotY: (prop.rotY * Math.PI) / 180,
              onTextureReady: requestRender,
            });
          }
        }
      }

      updateZoneHighlights();
    }

    function updateZoneHighlights() {
      const { selectedZone: activeZ, cameraMode: cMode } = stateRef.current;
      const isPov = cMode === 'pov';
      for (const [id, entry] of zoneVisuals.entries()) {
        const isSelected = id === activeZ.id;
        if (entry.isWedge) {
          if (entry.wedgeObj) entry.wedgeObj.visible = isSelected || !isPov;
          entry.borderMat.color.setHex(isSelected ? 0xc6ff34 : entry.baseHex);
          entry.borderMat.opacity = isSelected ? 1 : 0.45;
        } else if (entry.isSolidStructure) {
          // Real 3D concrete platforms, stepped tribunes, and upper balconies stay solid & clean
          if (entry.padMat) {
            entry.padMat.color.setHex(
              isSelected && !isPov ? entry.baseHex : entry.solidDefaultHex ?? 0x25355a,
            );
          }
          entry.borderMat.color.setHex(isSelected ? 0xc6ff34 : entry.baseHex);
          entry.borderMat.opacity = isSelected ? 1 : isPov ? 0.65 : 0.85;
        } else {
          if (entry.padMat) {
            entry.padMat.color.setHex(isSelected ? entry.baseHex : 0x1d1b30);
            entry.padMat.opacity = isPov ? (isSelected ? 0.3 : 0.14) : isSelected ? 0.52 : 0.34;
          }
          entry.borderMat.color.setHex(isSelected ? 0xc6ff34 : entry.baseHex);
          entry.borderMat.opacity = isSelected ? 0.98 : isPov ? 0.4 : 0.78;
        }
      }
      requestRender();
    }

    function moveCamera(mode: 'pov' | 'overview', immediate = false) {
      const { selectedZone: z, venue: vId, stageStyle: stStyle } = stateRef.current;
      const b = VENUE_BOUNDS[vId];
      const isBlankPreview = z.id === '__stage-preview__';
      const info = zoneWorldPose(z, vId, stStyle);

      markerGroup.visible = !isBlankPreview;
      markerGroup.position.set(info.pos.x, info.surfaceY + 0.28, info.pos.z);

      if (mode === 'pov' && !isBlankPreview) {
        _targetPos.copy(info.pos);
        _targetLook.copy(info.look);
        controls.minDistance = 0.5;
        controls.maxDistance = 65;
        controls.maxPolarAngle = Math.PI * 0.72;
        beaconPin.visible = false;
        beaconStem.visible = false;
        beaconRing.visible = false;
      } else if (vId === 'ice-bsd') {
        _targetPos.set(-34, 40, 48);
        _targetLook.set(0, 1, -2);
        controls.minDistance = 12;
        controls.maxDistance = 160;
        controls.maxPolarAngle = Math.PI * 0.485;
        beaconPin.visible = !isBlankPreview;
        beaconStem.visible = !isBlankPreview;
        beaconRing.visible = !isBlankPreview;
      } else {
        const span = Math.max(b.halfW, b.halfD);
        _targetPos.set(isBlankPreview ? 0 : span * 0.72, span * 0.82, span * 1.15);
        _targetLook.set(0, 2, stStyle === 'center' ? 0 : -4);
        controls.minDistance = 12;
        controls.maxDistance = 160;
        controls.maxPolarAngle = Math.PI * 0.485;
        beaconPin.visible = !isBlankPreview;
        beaconStem.visible = !isBlankPreview;
        beaconRing.visible = !isBlankPreview;
      }

      if (immediate) {
        camera.position.copy(_targetPos);
        controls.target.copy(_targetLook);
        controls.update();
        animatingCamera = false;
      } else {
        animatingCamera = true;
      }
      requestRender();
    }

    function moveToBooth(boothId: string, viewMode: 'visitor' | 'inside') {
      const units = expoCtrlRef.current?.boothUnits ?? [];
      const unit = units.find((u) => u.id === boothId);
      if (!unit) return;
      if (viewMode === 'inside') {
        _targetPos.copy(unit.insidePos);
        _targetLook.copy(unit.insideLook);
      } else {
        _targetPos.copy(unit.visitorPos);
        _targetLook.copy(unit.visitorLook);
      }
      markerGroup.visible = false;
      controls.minDistance = 0.5;
      controls.maxDistance = 65;
      controls.maxPolarAngle = Math.PI * 0.72;
      animatingCamera = true;
      requestRender();
    }

    function updateCrowdMode() {
      const visible = stateRef.current.crowdMode !== 'off';
      if (istoraCrowd) istoraCrowd.setCrowdVisible(visible);
      if (customCrowd) customCrowd.setCrowdVisible(visible);
      requestRender();
    }

    rebuildVenueRef.current = buildStaticVenue;
    rebuildZonesRef.current = buildZones;
    updateHighlightsRef.current = updateZoneHighlights;
    updateCrowdModeRef.current = updateCrowdMode;
    moveCameraRef.current = moveCamera;
    moveToBoothRef.current = moveToBooth;

    buildStaticVenue();
    buildZones();
    moveCamera(stateRef.current.cameraMode, true);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer?.setSize(w, h);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        requestRender();
      }
    });
    resizeObserver.observe(mount);

    return () => {
      destroyed = true;
      resizeObserver.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      composer?.dispose();
      envRT.dispose();
      disposeGroup(staticVenueGroup, sharedGeos);
      disposeGroup(zonesGroup, sharedGeos);
      disposeGroup(markerGroup, sharedGeos);
      unitBoxGeo.dispose();
      zoneVisuals.clear();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [reloadKey]);

  const info = zoneWorldPose(selectedZone, venue, stageStyle);
  const tierMeta = TIER_COLORS[selectedZone.tier];
  const isIceExpo = venue === 'ice-bsd' && !customGlbBuffer;
  const selectedBooth = expoBooths.find((b) => b.id === selectedBoothId) ?? null;

  const handleSponsorLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        sponsorLogoImgRef.current = img;
        setSponsorLogoName(file.name);
        expoCtrlRef.current?.applySponsorLogo(img);
        requestRenderRef.current?.();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleClearSponsorLogo = () => {
    sponsorLogoImgRef.current = null;
    setSponsorLogoName('');
    expoCtrlRef.current?.applySponsorLogo(null);
    requestRenderRef.current?.();
  };

  const handleSelectBooth = (id: string) => {
    if (!id) {
      setSelectedBoothId(null);
      return;
    }
    setSelectedBoothId(id);
    moveToBoothRef.current?.(id, boothViewMode);
  };

  const handleBoothPerspective = (mode: 'visitor' | 'inside') => {
    setBoothViewMode(mode);
    if (selectedBoothId) {
      moveToBoothRef.current?.(selectedBoothId, mode);
    }
  };

  const selectableZones = zones.filter((z) => !z.isUtility && z.tier !== 'utility');
  const tierGroups = (['vvip', 'vip', 'cat1', 'cat2', 'festival'] as SeatTierId[])
    .map((tier) => ({
      tier,
      meta: TIER_COLORS[tier],
      zones: selectableZones.filter((z) => z.tier === tier),
    }))
    .filter((g) => g.zones.length > 0);

  const seatingShortcuts =
    tierGroups.length === 1 && selectableZones.length > 1
      ? selectableZones.slice(0, 6).map((z) => ({
          key: z.id,
          label: z.label,
          color: TIER_COLORS[z.tier].color,
          active: selectedZone.id === z.id,
          zones: [z],
        }))
      : tierGroups.map((g) => ({
          key: g.tier,
          label: g.meta.label,
          color: g.meta.color,
          active: selectedZone.tier === g.tier,
          zones: g.zones,
        }));

  const handleShortcutClick = (shortcutZones: VenueZone3D[]) => {
    if (shortcutZones.length === 0) return;
    const currentIdx = shortcutZones.findIndex((z) => z.id === selectedZone.id);
    const nextZone =
      currentIdx >= 0 && shortcutZones.length > 1
        ? shortcutZones[(currentIdx + 1) % shortcutZones.length]
        : shortcutZones[0];
    setWalkMode(false);
    setSelectedBoothId(null);
    setCameraMode('pov');
    onSelectZone?.(nextZone.id);
  };

  const isLandscape = viewportMode === 'landscape';

  return (
    <div
      className={`overflow-hidden rounded-[22px] border border-border bg-[#0B0A1A] w-full ${
        isLandscape ? 'self-start' : 'flex h-full flex-col'
      }`}
    >
      {/* 3D POV Canvas Viewport — 16:9 landscape only in Create Event, stretches to match 2D seatmap card elsewhere */}
      <div
        className={`relative w-full overflow-hidden bg-[#0B0A1A] ${
          isLandscape
            ? `aspect-video ${expanded ? 'max-h-[82vh]' : ''}`
            : expanded
              ? 'min-h-[520px] flex-1 sm:min-h-[600px] max-h-[82vh]'
              : 'min-h-[420px] flex-1 sm:min-h-[500px]'
        }`}
      >
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {(contextLost || glbError) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0B0A1A]/95 p-6 text-center text-white">
          <p className="text-sm font-bold">
            {glbError ||
              (isId ? 'Konteks WebGL terputus sementara.' : 'WebGL context was temporarily interrupted.')}
          </p>
          {contextLost && (
            <button
              type="button"
              onClick={() => {
                setContextLost(false);
                setReloadKey((k) => k + 1);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C6FF34] px-4 text-xs font-bold text-black hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Muat Ulang 3D' : 'Reload 3D View'}</span>
            </button>
          )}
        </div>
      )}

      {/* Hidden sponsor logo upload input */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleSponsorLogoUpload}
        className="hidden"
      />

      {/* Top minimal 1-line HUD */}
      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex h-8 max-w-full items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-[#100D26]/95 px-3.5 text-white">
          <span className="shrink-0 text-[11px] font-bold text-[#C6FF34]">
            {selectedBooth
              ? `${selectedBooth.code} · ${selectedBooth.categoryLabel}`
              : cameraMode === 'pov'
                ? isId
                  ? 'POV 3D Zona'
                  : '3D Zone POV'
                : isId
                  ? 'Overview 3D Venue'
                  : '3D Venue Overview'}
            {customGlbName ? ` · 3D: ${customGlbName}` : ''}
          </span>
          <span className="shrink-0 text-[11px] text-white/35" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-[11px] font-extrabold tabular-nums">
            {selectedBooth
              ? `${selectedBooth.tenantName} · ${selectedBooth.dimensions}`
              : `${selectedZone.label} · ${
                  selectedZone.elevation > 0
                    ? `+${Math.round(selectedZone.elevation * 100)} cm`
                    : 'Floor Level'
                }`}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {!customGlbBuffer && crowdStats && (
            <span className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-[#100D26]/95 px-3.5 text-[11px] font-bold text-white/85 tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#C6FF34]" aria-hidden="true" />
              <span>
                {crowdMode === 'off'
                  ? `${crowdStats.seats.toLocaleString('id-ID')} ${isId ? 'kursi' : 'seats'}`
                  : `${crowdStats.spectators.toLocaleString('id-ID')} ${isId ? 'penonton 3D' : '3D crowd'}`}
              </span>
            </span>
          )}
          <span
            style={{ color: tierMeta.color }}
            className="inline-flex h-8 items-center rounded-full border border-white/15 bg-[#100D26]/95 px-3.5 text-[11px] font-extrabold tabular-nums"
          >
            {tierMeta.label} · ±{info.distanceMeters}m
          </span>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={expanded ? 'Exit fullscreen' : 'Expand 3D view'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#100D26]/95 text-white transition-colors hover:border-[#C6FF34] hover:text-[#C6FF34]"
            >
              {expanded ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* ICE BSD Interactive Booth Inspector Card (appears cleanly when user clicks/picks a booth) */}
      {isIceExpo && selectedBooth && (
        <div className="absolute left-4 top-20 z-10 w-[290px] rounded-xl border border-white/15 bg-[#100D26]/95 p-3.5 text-white shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold">
                <span className="text-[#C6FF34]">{selectedBooth.code}</span>
                <span className="text-white/40">·</span>
                <span
                  className={
                    selectedBooth.status === 'available'
                      ? 'text-[#C6FF34]'
                      : selectedBooth.status === 'reserved'
                        ? 'text-amber-400'
                        : 'text-violet-300'
                  }
                >
                  {selectedBooth.status === 'available'
                    ? isId
                      ? 'Tersedia'
                      : 'Available'
                    : selectedBooth.status === 'reserved'
                      ? 'Reserved'
                      : isId
                        ? 'Terisi'
                        : 'Booked'}
                </span>
              </div>
              <p className="mt-0.5 text-sm font-extrabold">{selectedBooth.tenantName}</p>
              <p className="text-[11px] text-white/70">{selectedBooth.categoryLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBoothId(null)}
              aria-label="Close booth inspector"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 text-white/70 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-y border-white/10 py-2 text-[11px] tabular-nums">
            <span className="text-white/75">{selectedBooth.dimensions}</span>
            <span className="text-white/30">·</span>
            <span className="font-bold text-[#C6FF34]">{selectedBooth.priceIdr}</span>
            <span className="text-white/30">·</span>
            <span className="text-white/75">{selectedBooth.powerSpec.split('·')[0].trim()}</span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handleBoothPerspective('visitor')}
              className={`h-8 rounded-lg px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                boothViewMode === 'visitor'
                  ? 'bg-[#C6FF34] text-black'
                  : 'border border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
              }`}
            >
              {isId ? 'Dari Lorong' : 'From Aisle'}
            </button>
            <button
              type="button"
              onClick={() => handleBoothPerspective('inside')}
              className={`h-8 rounded-lg px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                boothViewMode === 'inside'
                  ? 'bg-[#6043E8] text-white'
                  : 'border border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
              }`}
            >
              {isId ? 'Dari Dalam Booth' : 'Inside Booth'}
            </button>
          </div>
        </div>
      )}

        {/* Helper Hint while First-Person Walk Mode is active */}
        {walkMode && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-400/35 bg-[#100D26]/95 px-3.5 py-1 text-[11px] font-bold text-emerald-300 shadow-lg">
            <Footprints className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isId
                ? 'WASD / Panah: Jalan · Drag Mouse: Nengok'
                : 'WASD / Arrows: Walk · Drag Mouse: Look Around'}
            </span>
          </div>
        )}

        {/* Expandable Expo Tools Popover Panel */}
        {isIceExpo && expoToolsOpen && (
          <div className="absolute bottom-3 left-1/2 z-10 w-[340px] max-w-[calc(100vw-2.5rem)] -translate-x-1/2 rounded-2xl border border-white/15 bg-[#100D26]/95 p-3 text-white shadow-2xl sm:w-[420px]">
            <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#C6FF34]">
                <Store className="h-3.5 w-3.5" aria-hidden="true" />
                {isId ? 'Navigasi Booth & Sponsor' : 'Booth & Sponsor Tools'}
              </span>
              <button
                type="button"
                onClick={() => setExpoToolsOpen(false)}
                aria-label="Close expo tools"
                className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase text-white/60">
                  {isId ? 'Pilih Booth Tenant' : 'Pick Tenant Booth'}
                </span>
                <select
                  value={selectedBoothId ?? ''}
                  onChange={(e) => {
                    handleSelectBooth(e.target.value);
                    setExpoToolsOpen(false);
                  }}
                  aria-label={isId ? 'Pilih booth tenant' : 'Select tenant booth'}
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#181338] px-3 text-sm font-bold text-white outline-none focus:border-[#C6FF34]"
                >
                  <option value="" className="bg-[#100D26]">
                    {isId ? 'Pilih Booth...' : 'Select Booth...'}
                  </option>
                  {expoBooths.map((bUnit) => (
                    <option key={bUnit.id} value={bUnit.id} className="bg-[#100D26]">
                      {bUnit.code} · {bUnit.tenantName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase text-white/60">
                  {isId ? 'Filter Status' : 'Status Filter'}
                </span>
                <select
                  value={boothStatusFilter}
                  onChange={(e) =>
                    setBoothStatusFilter(e.target.value as 'all' | BoothBookingStatus)
                  }
                  aria-label={isId ? 'Filter status booth' : 'Filter booth status'}
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#181338] px-3 text-sm font-bold text-white outline-none focus:border-[#C6FF34]"
                >
                  <option value="all">{isId ? 'Semua Status' : 'All Status'}</option>
                  <option value="available">{isId ? 'Tersedia' : 'Available'}</option>
                  <option value="reserved">Reserved</option>
                  <option value="booked">{isId ? 'Terisi' : 'Booked'}</option>
                </select>
              </label>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <div className="inline-flex h-9 flex-1 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                    sponsorLogoName
                      ? 'bg-[#6043E8] text-white'
                      : 'border border-white/15 bg-white/5 text-white/90 hover:bg-white/10'
                  }`}
                >
                  <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {sponsorLogoName
                      ? isId
                        ? 'Ganti Logo Sponsor'
                        : 'Swap Sponsor Logo'
                      : isId
                        ? 'Upload Logo Sponsor'
                        : 'Upload Sponsor Logo'}
                  </span>
                </button>
                {sponsorLogoName && (
                  <button
                    type="button"
                    onClick={handleClearSponsorLogo}
                    aria-label="Clear sponsor logo"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/75 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setTrafficFlowOn((prev) => !prev)}
                className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                  trafficFlowOn
                    ? 'bg-[#C6FF34] text-black'
                    : 'border border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
                }`}
              >
                <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isId ? 'Alur Pengunjung' : 'Flow Path'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Single-Line Controls Bar + Seating Category Shortcuts Beside It */}
      <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto border-t border-white/10 bg-[#100D26] px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Left: Camera & Scene Controls (strictly 1 line) */}
        <div className="flex shrink-0 flex-nowrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setWalkMode(false);
              setSelectedBoothId(null);
              setCameraMode('pov');
            }}
            className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
              cameraMode === 'pov' && !selectedBooth && !walkMode
                ? 'bg-[#C6FF34] text-black'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{isId ? 'POV' : 'POV'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWalkMode(false);
              setSelectedBoothId(null);
              setCameraMode('overview');
            }}
            className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
              cameraMode === 'overview' && !selectedBooth && !walkMode
                ? 'bg-[#6043E8] text-white'
                : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Overview</span>
          </button>

          {isIceExpo && (
            <>
              <button
                type="button"
                onClick={() =>
                  setWalkMode((prev) => {
                    const next = !prev;
                    if (next) {
                      setSelectedBoothId(null);
                      setExpoToolsOpen(false);
                    }
                    return next;
                  })
                }
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  walkMode
                    ? 'bg-emerald-400 text-black'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <Footprints className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{isId ? 'Jalan' : 'Walk'}</span>
              </button>

              <button
                type="button"
                onClick={() => setExpoToolsOpen((prev) => !prev)}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  expoToolsOpen || selectedBoothId || trafficFlowOn || sponsorLogoName
                    ? 'bg-white/15 text-[#C6FF34]'
                    : 'text-white/85 hover:bg-white/10'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Expo</span>
              </button>
            </>
          )}

          {!customGlbBuffer && (
            <button
              type="button"
              onClick={() =>
                setCrowdMode((prev) =>
                  prev === 'on' ? 'live' : prev === 'live' ? 'off' : 'on',
                )
              }
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                crowdMode === 'live'
                  ? 'bg-emerald-500 text-black'
                  : crowdMode === 'on'
                    ? 'bg-white/15 text-white'
                    : 'text-white/60 hover:bg-white/10'
              }`}
            >
              <Users className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {crowdMode === 'live'
                  ? 'Live'
                  : crowdMode === 'on'
                    ? isId
                      ? 'Penuh'
                      : 'Full'
                    : isId
                      ? 'Kosong'
                      : 'Off'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setWalkMode(false);
              setSelectedBoothId(null);
              moveCameraRef.current?.(cameraMode, false);
            }}
            aria-label={isId ? 'Fokus Ulang Kamera' : 'Reset Camera'}
            title={isId ? 'Fokus Ulang Kamera' : 'Reset Camera'}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-white/80 whitespace-nowrap transition-colors hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Right (directly beside controls): Seating Category Shortcuts */}
        {seatingShortcuts.length > 0 && (
          <div className="flex shrink-0 flex-nowrap items-center gap-1 border-l border-white/15 pl-2.5">
            {seatingShortcuts.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleShortcutClick(item.zones)}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold whitespace-nowrap transition-all ${
                  item.active
                    ? 'border-[#C6FF34] bg-[#C6FF34]/15 text-[#C6FF34]'
                    : 'border-white/15 bg-white/5 text-white/85 hover:border-white/35 hover:bg-white/10'
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
