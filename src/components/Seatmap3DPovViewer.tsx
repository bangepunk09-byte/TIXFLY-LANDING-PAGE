import { memo, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { useLanguage } from '../lib/i18n';

export type VenuePresetId = 'istora' | 'gbk' | 'ice-bsd' | 'custom-svg';
export type StageLayoutStyle = 'standard' | 'catwalk' | 'center';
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
}

export interface Seatmap3DPovViewerProps {
  venue: VenuePresetId;
  stageStyle: StageLayoutStyle;
  zones: VenueZone3D[];
  selectedZone: ZoneSelection3D;
  customGlbBuffer?: ArrayBuffer | null;
  customGlbName?: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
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
    stageZ: -25,
    stageW: 22,
    stageD: 10.5,
    stageH: 1.45,
  },
  gbk: {
    halfW: 54,
    halfD: 54,
    stageZ: -28,
    stageW: 24,
    stageD: 11,
    stageH: 1.6,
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
    halfW: 38,
    halfD: 44,
    stageZ: -29,
    stageW: 22,
    stageD: 10.5,
    stageH: 1.45,
  },
};

const GBK_BOWL = {
  fieldR: 32.5,
  lowerInnerR: 33.2,
  lowerSteps: 10,
  lowerStepD: 1.15,
  lowerStepH: 0.56,
  lowerBaseY: 0.9,
  concourseD: 2.6,
  upperSteps: 12,
  upperStepD: 1.2,
  upperStepH: 0.65,
  upperGapY: 1.2,
};

const GBK_LOWER_OUTER_R = GBK_BOWL.lowerInnerR + GBK_BOWL.lowerSteps * GBK_BOWL.lowerStepD; // 44.7
const GBK_LOWER_TOP_Y = GBK_BOWL.lowerBaseY + GBK_BOWL.lowerSteps * GBK_BOWL.lowerStepH; // 6.5
const GBK_UPPER_INNER_R = GBK_LOWER_OUTER_R + GBK_BOWL.concourseD; // 47.3
const GBK_UPPER_BASE_Y = GBK_LOWER_TOP_Y + GBK_BOWL.upperGapY; // 7.7
const GBK_UPPER_OUTER_R = GBK_UPPER_INNER_R + GBK_BOWL.upperSteps * GBK_BOWL.upperStepD; // 61.7
const GBK_UPPER_TOP_Y = GBK_UPPER_BASE_Y + GBK_BOWL.upperSteps * GBK_BOWL.upperStepH; // 15.5

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function gbkTribuneSurfaceY(radius: number): number {
  if (radius < GBK_BOWL.lowerInnerR) return 0;
  if (radius <= GBK_LOWER_OUTER_R) {
    const t = (radius - GBK_BOWL.lowerInnerR) / (GBK_LOWER_OUTER_R - GBK_BOWL.lowerInnerR);
    return (
      GBK_BOWL.lowerBaseY +
      Math.floor(Math.min(0.999, Math.max(0, t)) * GBK_BOWL.lowerSteps) * GBK_BOWL.lowerStepH +
      GBK_BOWL.lowerStepH
    );
  }
  if (radius < GBK_UPPER_INNER_R) return GBK_LOWER_TOP_Y;
  const t = (radius - GBK_UPPER_INNER_R) / (GBK_UPPER_OUTER_R - GBK_UPPER_INNER_R);
  return (
    GBK_UPPER_BASE_Y +
    Math.floor(Math.min(0.999, Math.max(0, t)) * GBK_BOWL.upperSteps) * GBK_BOWL.upperStepH +
    GBK_BOWL.upperStepH
  );
}

function createStageScreenTexture(venueName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#140F38');
    grad.addColorStop(0.5, '#513EDD');
    grad.addColorStop(1, '#1A1142');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 4; i++) {
      const x = 64 + i * 128;
      const beam = ctx.createRadialGradient(x, 0, 8, x, 130, 150);
      beam.addColorStop(0, i % 2 === 0 ? 'rgba(198,255,52,0.28)' : 'rgba(124,92,255,0.34)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#C6FF34';
    ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('TIXFLY LIVE STAGE', canvas.width / 2, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 38px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(venueName.toUpperCase(), canvas.width / 2, 140);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('ZONE 3D SIGHTLINE PREVIEW', canvas.width / 2, 182);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
}) {
  const structure = resolveZoneStructure(z);
  if (structure === 'flat') {
    return { structure, baseY: 0, rise: 0.08, steps: 1, povSurfaceY: 0.08 };
  }
  if (structure === 'platform') {
    const deckH = Math.max(0.28, Math.min(z.elevation || 0.45, 1.5));
    return { structure, baseY: 0, rise: deckH, steps: 1, povSurfaceY: deckH };
  }
  if (structure === 'tribune') {
    const baseY = Math.max(0.45, Math.min(z.elevation * 0.35, 2.2));
    const rise = Math.max(2.1, Math.min(Math.max(z.elevation, 2.2) * 0.9, 4.2));
    return { structure, baseY, rise, steps: 6, povSurfaceY: baseY + rise * 0.68 };
  }
  // Balcony: elevated floating upper level with 4 stepped tiers
  const baseY = Math.max(5.0, z.elevation);
  const rise = 2.4;
  return { structure, baseY, rise, steps: 4, povSurfaceY: baseY + rise * 0.62 };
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
  const b = VENUE_BOUNDS[venue];
  const isCenterStage = stageStyle === 'center' || venue === 'gbk';
  const stageTargetZ = isCenterStage ? 0 : b.stageZ + b.stageD * 0.12;
  const metrics = resolveZoneMetrics(zone);

  let x = zone.nx * (b.halfW * 0.78);
  let z = zone.nz * (b.halfD * 0.78);
  let surfaceY = metrics.povSurfaceY;

  if (venue === 'gbk') {
    if (zone.id.startsWith('gbk-in-')) {
      const angle = Math.atan2(zone.nz, zone.nx);
      const r = (GBK_BOWL.lowerInnerR + GBK_LOWER_OUTER_R) * 0.5;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      surfaceY = gbkTribuneSurfaceY(r);
    } else if (zone.id.startsWith('gbk-out-')) {
      const angle = Math.atan2(zone.nz, zone.nx);
      const r = (GBK_UPPER_INNER_R + GBK_UPPER_OUTER_R) * 0.5;
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      surfaceY = gbkTribuneSurfaceY(r);
    } else {
      const signX = zone.nx >= 0 ? 1 : -1;
      x = signX * Math.max(16.5, Math.abs(zone.nx * 36));
      z = zone.nz * 30;
      surfaceY = 0;
    }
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
        const mapMat = m as THREE.MeshBasicMaterial;
        if (mapMat.map) textures.add(mapMat.map);
      }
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
  selectedZone,
  customGlbBuffer = null,
  customGlbName = '',
  expanded = false,
  onToggleExpand,
}: Seatmap3DPovViewerProps) {
  const { isId } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<'pov' | 'overview'>('pov');
  const [dockOpen, setDockOpen] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [glbError, setGlbError] = useState('');

  const stateRef = useRef({
    venue,
    stageStyle,
    zones,
    selectedZone,
    cameraMode,
    customGlbBuffer,
  });
  stateRef.current = { venue, stageStyle, zones, selectedZone, cameraMode, customGlbBuffer };

  const rebuildVenueRef = useRef<(() => void) | null>(null);
  const rebuildZonesRef = useRef<(() => void) | null>(null);
  const updateHighlightsRef = useRef<(() => void) | null>(null);
  const moveCameraRef = useRef<((mode: 'pov' | 'overview', immediate?: boolean) => void) | null>(
    null,
  );

  // 1. Rebuild static venue/stage/GLB ONLY when venue, stageStyle, or custom GLB changes
  useEffect(() => {
    rebuildVenueRef.current?.();
  }, [venue, stageStyle, customGlbBuffer]);

  // 2. Rebuild zone structures ONLY when zones geometry or stage orientation changes
  useEffect(() => {
    rebuildZonesRef.current?.();
  }, [venue, stageStyle, zones]);

  // 3. Zero-rebuild instant material swap on selection or POV <-> Overview switch (<0.1ms!)
  useEffect(() => {
    updateHighlightsRef.current?.();
  }, [selectedZone.id, cameraMode]);

  // 4. Smoothly glide camera on zone selection, structure, or camera mode switch
  useEffect(() => {
    moveCameraRef.current?.(cameraMode, false);
  }, [
    selectedZone.id,
    selectedZone.nx,
    selectedZone.nz,
    selectedZone.elevation,
    selectedZone.structure,
    venue,
    stageStyle,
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
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = false;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    let lost = false;
    let destroyed = false;
    let animatingCamera = false;
    let rafId = 0;
    let inTick = false;
    let lastTime = performance.now();

    const onContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      animatingCamera = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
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

    function tick(now: number) {
      rafId = 0;
      if (destroyed || lost) return;
      inTick = true;

      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let keepRunning = false;

      if (animatingCamera) {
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

      const dampingChanged = controls.update();
      if (camera.position.y < 0.85) camera.position.y = 0.85;
      renderer.render(scene, camera);

      inTick = false;

      // Strictly at most 1 RAF ever scheduled (prevents exponential RAF fork-bomb!)
      if ((keepRunning || (controls.enableDamping && dampingChanged)) && !destroyed && !lost && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function requestRender() {
      if (destroyed || lost || inTick || rafId !== 0) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    controls.addEventListener('change', () => {
      if (!inTick) requestRender();
    });
    controls.addEventListener('start', () => {
      animatingCamera = false;
    });

    function buildStaticVenue() {
      disposeGroup(staticVenueGroup, sharedGeos);
      setGlbError('');
      const { venue: vId, stageStyle: stStyle, customGlbBuffer: glbBuf } = stateRef.current;
      const b = VENUE_BOUNDS[vId];

      const venueDisplayName =
        vId === 'istora'
          ? 'Istora Senayan'
          : vId === 'gbk'
            ? 'Stadion Utama GBK'
            : vId === 'ice-bsd'
              ? 'ICE BSD Hall'
              : 'Custom Layout';

      const bgHex = vId === 'gbk' ? 0x0b1633 : 0x0c0b1d;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, vId === 'gbk' ? 0.0024 : 0.003);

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
      const floorGeo =
        vId === 'gbk'
          ? new THREE.CircleGeometry(GBK_UPPER_OUTER_R + 4, 48)
          : new THREE.PlaneGeometry(b.halfW * 2.15, b.halfD * 2.15);
      const floor = new THREE.Mesh(
        floorGeo,
        new THREE.MeshLambertMaterial({
          color: vId === 'gbk' ? 0x0e2340 : 0x17152b,
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      staticVenueGroup.add(floor);

      // Venue architecture: Stepped open-air stadium tribune for GBK, clean grid for halls
      if (vId === 'gbk') {
        const pitchRingRadii = [18.5, 25.5, GBK_BOWL.fieldR];
        pitchRingRadii.forEach((radius, idx) => {
          const ringGeo = new THREE.RingGeometry(radius - 0.14, radius + 0.14, 64);
          const ringMat = new THREE.MeshBasicMaterial({
            color: idx === 2 ? 0x6043e8 : 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: idx === 2 ? 0.48 : 0.18,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.025;
          staticVenueGroup.add(ring);
        });

        // Lower Bowl (10 stepped concrete tiers — 1 single draw call)
        const lowerPts: THREE.Vector2[] = [
          new THREE.Vector2(GBK_BOWL.lowerInnerR, 0),
          new THREE.Vector2(GBK_BOWL.lowerInnerR, GBK_BOWL.lowerBaseY),
        ];
        for (let s = 0; s < GBK_BOWL.lowerSteps; s++) {
          const rStart = GBK_BOWL.lowerInnerR + s * GBK_BOWL.lowerStepD;
          const rEnd = rStart + GBK_BOWL.lowerStepD;
          const yTop = GBK_BOWL.lowerBaseY + (s + 1) * GBK_BOWL.lowerStepH;
          lowerPts.push(new THREE.Vector2(rStart, yTop), new THREE.Vector2(rEnd, yTop));
        }
        lowerPts.push(
          new THREE.Vector2(GBK_UPPER_INNER_R, GBK_LOWER_TOP_Y),
          new THREE.Vector2(GBK_UPPER_INNER_R, 0),
        );
        const lowerBowl = new THREE.Mesh(
          new THREE.LatheGeometry(lowerPts, 48),
          new THREE.MeshLambertMaterial({
            color: 0x26385d,
            flatShading: true,
            side: THREE.DoubleSide,
          }),
        );
        staticVenueGroup.add(lowerBowl);

        // Upper Bowl (12 stepped concrete tiers — 1 single draw call)
        const upperPts: THREE.Vector2[] = [
          new THREE.Vector2(GBK_UPPER_INNER_R, GBK_LOWER_TOP_Y),
          new THREE.Vector2(GBK_UPPER_INNER_R, GBK_UPPER_BASE_Y),
        ];
        for (let s = 0; s < GBK_BOWL.upperSteps; s++) {
          const rStart = GBK_UPPER_INNER_R + s * GBK_BOWL.upperStepD;
          const rEnd = rStart + GBK_BOWL.upperStepD;
          const yTop = GBK_UPPER_BASE_Y + (s + 1) * GBK_BOWL.upperStepH;
          upperPts.push(new THREE.Vector2(rStart, yTop), new THREE.Vector2(rEnd, yTop));
        }
        upperPts.push(
          new THREE.Vector2(GBK_UPPER_OUTER_R + 1.4, GBK_UPPER_TOP_Y),
          new THREE.Vector2(GBK_UPPER_OUTER_R + 1.4, GBK_UPPER_TOP_Y + 0.65),
          new THREE.Vector2(GBK_UPPER_OUTER_R + 2.2, GBK_UPPER_TOP_Y + 0.65),
          new THREE.Vector2(GBK_UPPER_OUTER_R + 2.2, 0),
        );
        const upperBowl = new THREE.Mesh(
          new THREE.LatheGeometry(upperPts, 48),
          new THREE.MeshLambertMaterial({
            color: 0x1e2e4f,
            flatShading: true,
            side: THREE.DoubleSide,
          }),
        );
        staticVenueGroup.add(upperBowl);

        // Fascia LED ribbon rings
        const fasciaDefs = [
          { r: GBK_BOWL.lowerInnerR - 0.08, y: GBK_BOWL.lowerBaseY, color: 0x38bdf8, opacity: 0.72 },
          { r: GBK_UPPER_INNER_R - 0.08, y: GBK_UPPER_BASE_Y - 0.25, color: 0x6043e8, opacity: 0.82 },
          { r: GBK_UPPER_OUTER_R + 1.35, y: GBK_UPPER_TOP_Y + 0.65, color: 0xc6ff34, opacity: 0.42 },
        ];
        for (const f of fasciaDefs) {
          const ribbon = new THREE.Mesh(
            new THREE.TorusGeometry(f.r, 0.14, 6, 72),
            new THREE.MeshBasicMaterial({ color: f.color, transparent: true, opacity: f.opacity }),
          );
          ribbon.rotation.x = Math.PI / 2;
          ribbon.position.y = f.y;
          staticVenueGroup.add(ribbon);
        }

        // Merged radial aisle dividers (1 draw call for all 40 aisles!)
        const aislePositions: number[] = [];
        for (let i = 0; i < 16; i++) {
          const ang = ((i * (360 / 16) - 90) * Math.PI) / 180;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          for (let s = 0; s < GBK_BOWL.lowerSteps; s++) {
            const r0 = GBK_BOWL.lowerInnerR + s * GBK_BOWL.lowerStepD;
            const r1 = r0 + GBK_BOWL.lowerStepD;
            const y0 = GBK_BOWL.lowerBaseY + (s + 1) * GBK_BOWL.lowerStepH + 0.04;
            aislePositions.push(ca * r0, y0, sa * r0, ca * r1, y0, sa * r1);
            if (s < GBK_BOWL.lowerSteps - 1) {
              aislePositions.push(ca * r1, y0, sa * r1, ca * r1, y0 + GBK_BOWL.lowerStepH, sa * r1);
            }
          }
        }
        for (let i = 0; i < 24; i++) {
          const ang = ((i * (360 / 24) - 90) * Math.PI) / 180;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          for (let s = 0; s < GBK_BOWL.upperSteps; s++) {
            const r0 = GBK_UPPER_INNER_R + s * GBK_BOWL.upperStepD;
            const r1 = r0 + GBK_BOWL.upperStepD;
            const y0 = GBK_UPPER_BASE_Y + (s + 1) * GBK_BOWL.upperStepH + 0.04;
            aislePositions.push(ca * r0, y0, sa * r0, ca * r1, y0, sa * r1);
            if (s < GBK_BOWL.upperSteps - 1) {
              aislePositions.push(ca * r1, y0, sa * r1, ca * r1, y0 + GBK_BOWL.upperStepH, sa * r1);
            }
          }
        }
        const aisleGeo = new THREE.BufferGeometry();
        aisleGeo.setAttribute('position', new THREE.Float32BufferAttribute(aislePositions, 3));
        staticVenueGroup.add(
          new THREE.LineSegments(
            aisleGeo,
            new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.25 }),
          ),
        );
      } else {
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
      }

      // Main Stage (standard real-world 1.45m–1.60m deck height!)
      const isCenter = stStyle === 'center' || vId === 'gbk';
      const stageGroup = new THREE.Group();
      stageGroup.position.set(0, 0, isCenter ? 0 : b.stageZ);

      const deckW = isCenter ? 10.4 : b.stageW;
      const deckD = isCenter ? 18 : b.stageD;
      const deck = new THREE.Mesh(
        unitBoxGeo,
        new THREE.MeshLambertMaterial({ color: 0x1d1a34 }),
      );
      deck.scale.set(deckW, b.stageH, deckD);
      deck.position.y = b.stageH / 2;
      stageGroup.add(deck);

      // Subtle lighter stage top surface so deck plane reads clearly from human eye level
      const deckTop = new THREE.Mesh(
        new THREE.PlaneGeometry(deckW - 0.5, deckD - 0.5),
        new THREE.MeshLambertMaterial({ color: 0x2b264c }),
      );
      deckTop.rotation.x = -Math.PI / 2;
      deckTop.position.y = b.stageH + 0.02;
      stageGroup.add(deckTop);

      // Crisp lime perimeter strip along stage deck lip
      const strip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
      strip.scale.set(deckW + 0.22, 0.14, deckD + 0.22);
      strip.position.y = b.stageH - 0.09;
      stageGroup.add(strip);

      // Subtle human-scale stage monitor wedges & performer mic stand reference
      const micMat = new THREE.MeshBasicMaterial({ color: 0xc6ff34 });
      const micPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), micMat);
      micPole.position.set(0, b.stageH + 0.8, isCenter ? 0 : deckD * 0.28);
      stageGroup.add(micPole);

      const monMat = new THREE.MeshLambertMaterial({ color: 0x111022 });
      const monOffsets = isCenter
        ? [
            [-deckW / 2 + 0.8, -3.5],
            [-deckW / 2 + 0.8, 3.5],
            [deckW / 2 - 0.8, -3.5],
            [deckW / 2 - 0.8, 3.5],
          ]
        : [
            [-4.5, deckD / 2 - 0.8],
            [-1.5, deckD / 2 - 0.8],
            [1.5, deckD / 2 - 0.8],
            [4.5, deckD / 2 - 0.8],
          ];
      for (const [mx, mz] of monOffsets) {
        const mon = new THREE.Mesh(unitBoxGeo, monMat);
        mon.scale.set(0.95, 0.36, 0.52);
        mon.position.set(mx, b.stageH + 0.18, mz);
        stageGroup.add(mon);
      }

      if (stStyle === 'catwalk' && !isCenter) {
        const tipD = 6.8;
        const tipW = 8.0;
        const runwayLen = 12.0;
        const runway = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x201c3e }));
        runway.scale.set(3.6, b.stageH, runwayLen);
        runway.position.set(0, b.stageH / 2, deckD / 2 + runwayLen / 2);
        stageGroup.add(runway);

        const tip = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x26214e }));
        tip.scale.set(tipW, b.stageH, tipD);
        tip.position.set(0, b.stageH / 2, deckD / 2 + runwayLen + tipD / 2);
        stageGroup.add(tip);

        const tipLip = new THREE.Mesh(unitBoxGeo, new THREE.MeshBasicMaterial({ color: 0xc6ff34 }));
        tipLip.scale.set(tipW + 0.18, 0.14, tipD + 0.18);
        tipLip.position.set(0, b.stageH - 0.09, deckD / 2 + runwayLen + tipD / 2);
        stageGroup.add(tipLip);
      }

      const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      const ledTex = createStageScreenTexture(venueDisplayName);
      ledTex.anisotropy = maxAniso;

      if (isCenter) {
        const cubeH = 3.6;
        const cubeW = 7.4;
        const cubeY = b.stageH + 7.2;
        const trussY = cubeY + cubeH / 2 + 1.1;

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
          new THREE.TorusGeometry(7.2, 0.3, 6, 28),
          new THREE.MeshLambertMaterial({ color: 0xa4accf }),
        );
        rig.rotation.x = Math.PI / 2;
        rig.position.y = trussY;
        stageGroup.add(rig);

        const cableMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
        const cableGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6);
        const cornerOff = cubeW * 0.46;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const cable = new THREE.Mesh(cableGeo, cableMat);
            cable.position.set(sx * cornerOff, cubeY + cubeH / 2 + 0.58, sz * cornerOff);
            stageGroup.add(cable);
          }
        }
      } else {
        const ledW = deckW * 0.8;
        const ledH = 7.2;
        const screen = new THREE.Mesh(
          new THREE.PlaneGeometry(ledW, ledH),
          new THREE.MeshBasicMaterial({ map: ledTex }),
        );
        screen.position.set(0, b.stageH + ledH / 2 + 0.35, -deckD * 0.25);
        stageGroup.add(screen);

        const backFrame = new THREE.Mesh(unitBoxGeo, new THREE.MeshLambertMaterial({ color: 0x100e1c }));
        backFrame.scale.set(ledW + 0.7, ledH + 0.7, 0.55);
        backFrame.position.set(0, b.stageH + ledH / 2 + 0.35, -deckD * 0.25 - 0.32);
        stageGroup.add(backFrame);

        const towerMat = new THREE.MeshLambertMaterial({ color: 0x5c6084 });
        for (const side of [-1, 1]) {
          const tower = new THREE.Mesh(unitBoxGeo, towerMat);
          tower.scale.set(0.95, ledH + 3.2, 0.95);
          tower.position.set(side * (deckW / 2 + 0.45), (ledH + 3.2) / 2, -deckD * 0.2);
          stageGroup.add(tower);
        }
      }

      staticVenueGroup.add(stageGroup);
      requestRender();
    }

    function buildZones() {
      disposeGroup(zonesGroup, sharedGeos);
      zoneVisuals.clear();
      const { venue: vId, zones: zList } = stateRef.current;
      const b = VENUE_BOUNDS[vId];

      for (const zItem of zList) {
        const tierInfo = TIER_COLORS[zItem.tier];

        if (vId === 'gbk' && zItem.shape === 'wedge') {
          const isLower = zItem.id.startsWith('gbk-in-');
          const count = isLower ? 16 : 24;
          const idxNum = Math.max(1, Number(zItem.id.split('-').pop()) || 1) - 1;
          const startDeg = idxNum * (360 / count) + (isLower ? 1.25 : 0.95);
          const endDeg = (idxNum + 1) * (360 / count) - (isLower ? 1.25 : 0.95);
          const steps = isLower ? GBK_BOWL.lowerSteps : GBK_BOWL.upperSteps;
          const stepD = isLower ? GBK_BOWL.lowerStepD : GBK_BOWL.upperStepD;
          const stepH = isLower ? GBK_BOWL.lowerStepH : GBK_BOWL.upperStepH;
          const baseR = isLower ? GBK_BOWL.lowerInnerR : GBK_UPPER_INNER_R;
          const baseY = isLower ? GBK_BOWL.lowerBaseY : GBK_UPPER_BASE_Y;

          const a0 = ((startDeg - 90) * Math.PI) / 180;
          const a1 = ((endDeg - 90) * Math.PI) / 180;
          const pts: number[] = [];
          for (const ang of [a0, a1]) {
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            for (let s = 0; s < steps; s++) {
              const r0 = baseR + s * stepD + 0.08;
              const r1 = r0 + stepD - 0.16;
              const yTop = baseY + (s + 1) * stepH + 0.12;
              pts.push(ca * r0, yTop, sa * r0, ca * r1, yTop, sa * r1);
              if (s < steps - 1) {
                pts.push(ca * r1, yTop, sa * r1, ca * r1, yTop + stepH, sa * r1);
              }
            }
          }
          const rIn = baseR + 0.2;
          const rOut = baseR + steps * stepD - 0.2;
          const yIn = baseY + stepH + 0.12;
          const yOut = baseY + steps * stepH + 0.12;
          pts.push(
            Math.cos(a0) * rIn, yIn, Math.sin(a0) * rIn,
            Math.cos(a1) * rIn, yIn, Math.sin(a1) * rIn,
            Math.cos(a0) * rOut, yOut, Math.sin(a0) * rOut,
            Math.cos(a1) * rOut, yOut, Math.sin(a1) * rOut,
          );
          const secGeo = new THREE.BufferGeometry();
          secGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
          const borderMat = new THREE.LineBasicMaterial({
            color: tierInfo.hex,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
          });
          const secLine = new THREE.LineSegments(secGeo, borderMat);
          zonesGroup.add(secLine);
          zoneVisuals.set(zItem.id, { borderMat, baseHex: tierInfo.hex, isWedge: true, wedgeObj: secLine });
          continue;
        }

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
            return new THREE.Vector2(
              vId === 'gbk' ? nx * 36 : nx * (b.halfW * 0.78),
              -(vId === 'gbk' ? nz * 30 : nz * (b.halfD * 0.78)),
            );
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

        // Standard rectangular zone: supports Flat, Platform, Stepped 3D Tribune (facing stage), & Floating Upper Balcony!
        const cx =
          vId === 'gbk'
            ? (zItem.nx >= 0 ? 1 : -1) * Math.max(15.5, Math.abs(zItem.nx * 36))
            : zItem.nx * (b.halfW * 0.78);
        const cz = vId === 'gbk' ? zItem.nz * 30 : zItem.nz * (b.halfD * 0.78);
        const bw = vId === 'gbk' ? 6.6 : Math.max(3.6, zItem.nw * (b.halfW * 0.78));
        const bd = vId === 'gbk' ? Math.max(4.6, zItem.nd * 26) : Math.max(3.2, zItem.nd * (b.halfD * 0.78));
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

        const isCenter = stateRef.current.stageStyle === 'center' || vId === 'gbk';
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
      const info = zoneWorldPose(z, vId, stStyle);

      markerGroup.position.set(info.pos.x, info.surfaceY + 0.28, info.pos.z);

      if (mode === 'pov') {
        _targetPos.copy(info.pos);
        _targetLook.copy(info.look);
        controls.minDistance = 0.5;
        controls.maxDistance = vId === 'gbk' ? 95 : 65;
        controls.maxPolarAngle = Math.PI * 0.72;
        beaconPin.visible = false;
        beaconStem.visible = false;
        beaconRing.visible = false;
      } else {
        const span = vId === 'gbk' ? GBK_UPPER_OUTER_R * 1.12 : Math.max(b.halfW, b.halfD);
        _targetPos.set(span * 0.72, span * 0.9, span * 1.24);
        _targetLook.set(0, vId === 'gbk' ? 4 : 2, stStyle === 'center' || vId === 'gbk' ? 0 : -6);
        controls.minDistance = 12;
        controls.maxDistance = vId === 'gbk' ? 220 : 160;
        controls.maxPolarAngle = Math.PI * 0.485;
        beaconPin.visible = true;
        beaconStem.visible = true;
        beaconRing.visible = true;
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

    rebuildVenueRef.current = buildStaticVenue;
    rebuildZonesRef.current = buildZones;
    updateHighlightsRef.current = updateZoneHighlights;
    moveCameraRef.current = moveCamera;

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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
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

  return (
    <div
      className={`relative min-h-[460px] overflow-hidden rounded-[22px] border border-border bg-[#0B0A1A] ${
        expanded ? 'h-[620px] w-full' : 'h-[460px] w-full lg:h-full lg:min-h-[540px]'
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

      {/* Top minimal HUD */}
      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="rounded-xl border border-white/15 bg-[#100D26]/92 px-3.5 py-2 text-white">
          <p className="text-[11px] font-bold text-[#C6FF34]">
            {cameraMode === 'pov'
              ? isId
                ? 'POV 3D dari Zona'
                : '3D Zone POV'
              : isId
                ? 'Overview 3D Venue'
                : '3D Venue Overview'}
            {customGlbName ? ` · 3D: ${customGlbName}` : ''}
          </p>
          <p className="mt-0.5 text-xs font-extrabold tabular-nums">
            {selectedZone.label} ·{' '}
            {selectedZone.elevation > 0
              ? `+${Math.round(selectedZone.elevation * 100)} cm`
              : 'Floor Level'}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <span
            style={{ color: tierMeta.color }}
            className="rounded-xl border border-white/15 bg-[#100D26]/92 px-3 py-1.5 text-[11px] font-extrabold tabular-nums"
          >
            {tierMeta.label} · ±{info.distanceMeters}m
          </span>

          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={expanded ? 'Exit fullscreen' : 'Expand 3D view'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-[#100D26]/92 text-white transition-colors hover:border-[#C6FF34] hover:text-[#C6FF34]"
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

      {/* Collapsible bottom dock */}
      <div className="absolute bottom-4 left-1/2 z-10 flex w-fit max-w-[94%] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((prev) => !prev)}
          className="mb-1.5 inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-white/15 bg-[#100D26]/92 px-3 text-[10px] font-bold text-white/85 whitespace-nowrap transition-colors hover:text-[#C6FF34]"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
              <span>{isId ? 'Sembunyikan Kontrol' : 'Hide Controls'}</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
              <span>{isId ? 'Tampilkan Kontrol' : 'Show Controls'}</span>
            </>
          )}
        </button>

        {dockOpen && (
          <div className="flex flex-nowrap items-center justify-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-[#100D26]/92 p-1.5">
            <button
              type="button"
              onClick={() => setCameraMode('pov')}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                cameraMode === 'pov'
                  ? 'bg-[#C6FF34] text-black'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'POV Zona' : 'Zone POV'}</span>
            </button>

            <button
              type="button"
              onClick={() => setCameraMode('overview')}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                cameraMode === 'overview'
                  ? 'bg-[#6043E8] text-white'
                  : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Overview 3D</span>
            </button>

            <button
              type="button"
              onClick={() => moveCameraRef.current?.(cameraMode, false)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold text-white/80 whitespace-nowrap transition-colors hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Fokus Panggung' : 'Reset View'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
