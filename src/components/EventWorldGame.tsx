import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Compass,
  ExternalLink,
  Eye,
  FerrisWheel,
  FileBarChart2,
  Flame,
  Footprints,
  Gauge,
  LayoutGrid,
  MapPin,
  Maximize2,
  Megaphone,
  Mic2,
  Minimize2,
  Moon,
  Music,
  Pause,
  Pin,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  Signal,
  SignalLow,
  Sparkles,
  Store,
  Sunset,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCreateEventModal } from './CreateEventModal';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BIOMES,
  CROWD_SCALE_OPTIONS,
  estimateHardwareAndBudget,
  EVENT_TYPE_LIST,
  EVENT_TYPES,
  GAME_MODULES,
  getModuleIdsForEventType,
  getModulesForEventType,
  isModuleAllowedForEventType,
  MODULE_CATEGORY_TABS,
  type BiomeId,
  type CrowdScaleId,
  type EventTypeId,
  type GameModuleId,
  type ModuleCategoryTab,
} from '../data/eventGameConfig';
import {
  buildModuleFieldCase,
  computeEcosystemImpact,
  formatShortIDR,
} from '../data/eventEcosystemTelemetry';
import { useLanguage } from '../lib/i18n';
import {
  buildGameModuleMesh,
  buildLowPolyBiomeWorld,
  groundHeightAt,
  type AnimatedWorldHandles,
} from './eventGameLowPolyBuilder';
import {
  buildJabodetabekLegoMap,
  JABODETABEK_REGIONS,
  type JabodetabekMapHandles,
} from './jabodetabekLegoMapBuilder';
import type { ObstacleBox } from './legoBrickPrimitives';
import { createSsaoPipeline, type SsaoPipeline } from './ssaoPostProcess';
import { EventWorldReportModal } from './EventWorldReportModal';

interface ActiveModuleInstance {
  moduleId: GameModuleId;
  group: THREE.Group;
  spinWheel?: THREE.Object3D;
  beacon: THREE.Mesh;
  hoverRing: THREE.Mesh;
  hitProxy: THREE.Mesh;
  spawnAnim: number;
  disposables: AnimatedWorldHandles['disposables'];
}

const ISO_CAM_POS = new THREE.Vector3(28.0, 21.6, 33.0);
const ISO_CAM_TARGET = new THREE.Vector3(0, 2.0, -1.2);

const MAP_CAM_POS = new THREE.Vector3(0, 21.5, 22.0);
const MAP_CAM_TARGET = new THREE.Vector3(0, 0.5, 0.8);

// Pre-allocated projection scratch vector outside React render / RAF loop
const _initProjVec = new THREE.Vector3();

function playProceduralChime(
  enabled: boolean,
  kind: 'place' | 'remove' | 'solve' | 'pin',
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      kind === 'solve'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'remove'
          ? [349.23, 261.63]
          : kind === 'pin'
            ? [587.33, 783.99]
            : [440, 587.33];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'remove' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.001, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.05 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.21);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 520);
  } catch {
    // Ignore audio context restrictions
  }
}

function disposeResourceSet(d: AnimatedWorldHandles['disposables']) {
  d.geometries.forEach((g) => g.dispose());
  d.materials.forEach((m) => m.dispose());
  d.textures.forEach((t) => t.dispose());
}

function pushRotatedBox(
  cx: number,
  cz: number,
  yaw: number,
  lx: number,
  lz: number,
  hw: number,
  hd: number,
  out: ObstacleBox[],
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const wx = cx + lx * cos + lz * sin;
  const wz = cz - lx * sin + lz * cos;
  const effHw = Math.abs(hw * cos) + Math.abs(hd * sin);
  const effHd = Math.abs(hw * sin) + Math.abs(hd * cos);
  out.push({ minX: wx - effHw, maxX: wx + effHw, minZ: wz - effHd, maxZ: wz + effHd });
}

function appendModuleCollisionBoxes(
  modId: GameModuleId,
  plot: { x: number; z: number; yaw: number },
  out: ObstacleBox[],
) {
  if (modId === 'qrCheckin') {
    // Only outer arch piers + flanking umbul-umbul and 2 center turnstiles collide -> 3 wide open walkthrough lanes!
    pushRotatedBox(plot.x, plot.z, plot.yaw, -3.72, 0.2, 1.05, 2.2, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, 3.72, 0.2, 1.05, 2.2, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, -0.94, 0, 0.14, 0.44, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, 0.94, 0, 0.14, 0.44, out);
  } else if (modId === 'multipleGates') {
    // Twin Left (local z=0) & Right (local z=41.6) road-end gates: only outer piers + 2 turnstiles collide -> 3 open lanes each!
    [0, 41.6].forEach((zOff) => {
      pushRotatedBox(plot.x, plot.z, plot.yaw, -2.65, zOff + 0.2, 0.54, 0.92, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, 2.65, zOff + 0.2, 0.54, 0.92, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, -0.76, zOff, 0.14, 0.42, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, 0.76, zOff, 0.14, 0.42, out);
    });
  } else if (modId === 'seatmap') {
    pushRotatedBox(plot.x, plot.z, plot.yaw, 0, 0, 3.85, 2.35, out);
  } else {
    pushRotatedBox(plot.x, plot.z, plot.yaw, 0, 0, 1.85, 1.65, out);
  }
}

export function EventWorldGame() {
  const { openCreateEventModal } = useCreateEventModal();
  const { isId } = useLanguage();
  const langId: 'en' | 'id' = isId ? 'id' : 'en';

  const placeholderRef = useRef<HTMLDivElement>(null);
  const arenaSectionRef = useRef<HTMLElement>(null);
  const fsTimerRef = useRef<number | null>(null);
  const fsRafRef = useRef<number | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const popupCardRef = useRef<HTMLDivElement>(null);
  const popupArrowRef = useRef<HTMLDivElement>(null);
  const pointerInsidePopupRef = useRef(false);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  // Step 1: Event Category Picker -> Step 2: 3D Jabodetabek Venue Map -> Step 3: Live Ecosystem 3D Simulator
  const [eventType, setEventType] = useState<EventTypeId>('music');
  const [showEventTypePicker, setShowEventTypePicker] = useState(true);
  const [viewMode, setViewMode] = useState<'map' | 'arena'>('map');
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>('day');
  const [selectedBiome, setSelectedBiome] = useState<BiomeId>('stadium');
  const [hoveredMapBiome, setHoveredMapBiome] = useState<BiomeId | null>(null);
  const [crowdScale, setCrowdScale] = useState<CrowdScaleId>('medium');

  // Ecosystem Mode: 'tixfly' (all category-allowed products active) vs 'manual' (comparison without TixFly)
  const [simulationMode, setSimulationMode] = useState<'tixfly' | 'manual'>('tixfly');
  const [placedModules, setPlacedModules] = useState<GameModuleId[]>(() =>
    getModuleIdsForEventType('music'),
  );
  const [activeModuleTab, setActiveModuleTab] = useState<ModuleCategoryTab>('commerce');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [walkMode, setWalkMode] = useState(false);

  // Interactive 3D Station Field-Case Inspection State
  const [hoveredModuleId, setHoveredModuleId] = useState<GameModuleId | null>(null);
  const [pinnedModuleId, setPinnedModuleId] = useState<GameModuleId | null>(null);
  const [feedPaused, setFeedPaused] = useState(false);
  const [liveRecordIndex, setLiveRecordIndex] = useState(0);
  const [showImpactModal, setShowImpactModal] = useState(false);
  const [showReportSummaryModal, setShowReportSummaryModal] = useState(false);
  const [showMetricsPopover, setShowMetricsPopover] = useState(false);
  const [showHintBanner, setShowHintBanner] = useState(true);
  const inspectedGateSideRef = useRef<'west' | 'east'>('west');

  const availableModules = useMemo(() => getModulesForEventType(eventType), [eventType]);
  const availableModuleIds = useMemo(
    () => availableModules.map((m) => m.id),
    [availableModules],
  );

  const rawInspectedId =
    simulationMode === 'tixfly' ? (pinnedModuleId ?? hoveredModuleId) : null;
  const inspectedModuleId =
    rawInspectedId && isModuleAllowedForEventType(rawInspectedId, eventType)
      ? rawInspectedId
      : null;

  const biome = BIOMES[selectedBiome];
  const activeEventType = EVENT_TYPES[eventType];
  const activeRegionMeta = useMemo(
    () => JABODETABEK_REGIONS.find((r) => r.biomeId === selectedBiome) ?? JABODETABEK_REGIONS[0],
    [selectedBiome],
  );
  const targetAttendees = useMemo(
    () => CROWD_SCALE_OPTIONS.find((s) => s.id === crowdScale)?.attendees ?? 2000,
    [crowdScale],
  );

  // Visible 3D crowd count: bustling festival minifigures roaming stations immediately!
  const visibleVisitorCount = useMemo(() => {
    if (crowdScale === 'small') return 22;
    if (crowdScale === 'large') return 40;
    return 32;
  }, [crowdScale]);

  const ecosystemImpact = useMemo(
    () =>
      computeEcosystemImpact(
        eventType,
        selectedBiome,
        crowdScale,
        placedModules,
        simulationMode,
      ),
    [eventType, selectedBiome, crowdScale, placedModules, simulationMode],
  );

  const manualBaseline = useMemo(
    () =>
      computeEcosystemImpact(
        eventType,
        selectedBiome,
        crowdScale,
        [],
        'manual',
      ),
    [eventType, selectedBiome, crowdScale],
  );

  const estimator = useMemo(
    () => estimateHardwareAndBudget(selectedBiome, placedModules, crowdScale),
    [selectedBiome, placedModules, crowdScale],
  );

  const inspectedFieldCase = useMemo(() => {
    if (!inspectedModuleId) return null;
    return buildModuleFieldCase(
      inspectedModuleId,
      eventType,
      selectedBiome,
      crowdScale,
      langId,
    );
  }, [inspectedModuleId, eventType, selectedBiome, crowdScale, langId]);

  // Reset rotating record index whenever inspected station changes
  useEffect(() => {
    setLiveRecordIndex(0);
    setFeedPaused(false);
  }, [inspectedModuleId]);

  // Auto-cycle live visitor field cases every 3.4s while popup is open
  useEffect(() => {
    if (!inspectedFieldCase || feedPaused || inspectedFieldCase.records.length <= 1) return;
    const id = window.setInterval(() => {
      setLiveRecordIndex((idx) => (idx + 1) % inspectedFieldCase.records.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [inspectedFieldCase, feedPaused]);

  // Dismiss helper chip automatically after hovering first module
  useEffect(() => {
    if (inspectedModuleId && showHintBanner) {
      setShowHintBanner(false);
    }
  }, [inspectedModuleId, showHintBanner]);

  // Close pinned popup with Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedModuleId(null);
        setHoveredModuleId(null);
        setShowMetricsPopover(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Mutable refs for 60fps Three.js loop
  const sceneStateRef = useRef({
    viewMode,
    timeOfDay,
    eventType,
    biomeId: selectedBiome,
    hoveredMapBiome,
    placedModules,
    simulationMode,
    walkMode,
    controlsCollapsed,
    visibleVisitorCount,
    hoveredModuleId,
    pinnedModuleId,
    inspectedModuleId,
    soundEnabled,
  });
  sceneStateRef.current = {
    viewMode,
    timeOfDay,
    eventType,
    biomeId: selectedBiome,
    hoveredMapBiome,
    placedModules,
    simulationMode,
    walkMode,
    controlsCollapsed,
    visibleVisitorCount,
    hoveredModuleId,
    pinnedModuleId,
    inspectedModuleId,
    soundEnabled,
  };

  const threeHandlesRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    rimLight: THREE.DirectionalLight;
    istoraSpotLeft: THREE.SpotLight;
    istoraSpotRight: THREE.SpotLight;
    mapContainer: THREE.Group;
    worldContainer: THREE.Group;
    modulesContainer: THREE.Group;
    mapAnim: JabodetabekMapHandles | null;
    worldAnim: AnimatedWorldHandles | null;
    activeModules: Map<GameModuleId, ActiveModuleInstance>;
    cameraGoalPos: THREE.Vector3 | null;
    cameraGoalTarget: THREE.Vector3 | null;
    walkYaw: number;
    walkPitch: number;
    keysPressed: Record<string, boolean>;
    nightMix: number;
  } | null>(null);

  const positionPopupAboveBooth = useCallback(
    (
      camera: THREE.Camera,
      container: HTMLDivElement,
      targetBiome: BiomeId,
      moduleId: GameModuleId,
      collapsed: boolean,
    ) => {
      const card = popupCardRef.current;
      if (!card) return;
      const plot = BIOMES[targetBiome].plots.find((p) => p.moduleId === moduleId);
      if (!plot) return;

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const anchorX =
        moduleId === 'multipleGates' && inspectedGateSideRef.current === 'east'
          ? -plot.x
          : plot.x;
      const yBase = groundHeightAt(targetBiome, anchorX, plot.z);
      const anchorOffsetY = moduleId === 'qrCheckin' ? 4.65 : moduleId === 'seatmap' ? 3.35 : 4.35;
      _initProjVec.set(anchorX, yBase + anchorOffsetY, plot.z).project(camera);
      const isVisible = _initProjVec.z <= 1;
      const sx = (_initProjVec.x * 0.5 + 0.5) * cw;
      const sy = (-_initProjVec.y * 0.5 + 0.5) * ch;

      const cardW = card.offsetWidth || Math.min(336, cw - 24);
      const cardH = card.offsetHeight || 275;
      const dockReserve = collapsed ? 52 : 140;
      const minTop = 58;
      const maxTop = Math.max(minTop, ch - cardH - dockReserve);

      const left = THREE.MathUtils.clamp(sx - cardW / 2, 12, Math.max(12, cw - cardW - 12));
      const top = THREE.MathUtils.clamp(sy - cardH - 14, minTop, maxTop);

      card.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
      card.style.opacity = isVisible ? '1' : '0';

      if (popupArrowRef.current) {
        const arrowX = THREE.MathUtils.clamp(sx - left, 22, Math.max(22, cardW - 22));
        const distAboveBooth = sy - (top + cardH);
        popupArrowRef.current.style.left = `${Math.round(arrowX)}px`;
        popupArrowRef.current.style.opacity = isVisible && distAboveBooth >= -20 ? '1' : '0';
      }
    },
    [],
  );

  // Sync popup position immediately when inspectedModuleId mounts
  useEffect(() => {
    const h = threeHandlesRef.current;
    const container = mountRef.current;
    if (!inspectedModuleId || !h || !container) return;
    positionPopupAboveBooth(h.camera, container, selectedBiome, inspectedModuleId, controlsCollapsed);
  }, [inspectedModuleId, selectedBiome, controlsCollapsed, positionPopupAboveBooth]);

  const focusCameraOnZone = useCallback(
    (moduleId: GameModuleId) => {
      const h = threeHandlesRef.current;
      if (!h || viewMode !== 'arena') return;
      const plot = BIOMES[selectedBiome].plots.find((p) => p.moduleId === moduleId);
      if (!plot) return;
      setWalkMode(false);
      h.cameraGoalTarget = new THREE.Vector3(plot.x, 2.75, plot.z);
      const offsetX = plot.x >= 0 ? 8.2 : -8.2;
      h.cameraGoalPos = new THREE.Vector3(
        THREE.MathUtils.clamp(plot.x + offsetX, -34, 34),
        11.8,
        THREE.MathUtils.clamp(plot.z + 13.5, -24, 34),
      );
    },
    [selectedBiome, viewMode],
  );

  // Synchronize 3D module booth meshes cleanly with placedModules & eventType
  const syncPlacedModulesToScene = useCallback(
    (
      targetBiome: BiomeId,
      targetEventType: EventTypeId,
      targetModules: GameModuleId[],
      language: 'en' | 'id',
      animateDrop = true,
    ) => {
      const h = threeHandlesRef.current;
      if (!h) return;
      const cfg = BIOMES[targetBiome];
      const maxAniso = h.renderer.capabilities.getMaxAnisotropy();
      const allowed = targetModules.filter((id) => isModuleAllowedForEventType(id, targetEventType));

      for (const [id, inst] of Array.from(h.activeModules.entries())) {
        if (!allowed.includes(id)) {
          h.modulesContainer.remove(inst.group);
          disposeResourceSet(inst.disposables);
          h.activeModules.delete(id);
        }
      }

      for (const id of allowed) {
        if (h.activeModules.has(id)) continue;
        const plot = cfg.plots.find((p) => p.moduleId === id) ?? {
          moduleId: id,
          x: 0,
          z: 4,
          yaw: 0,
        };
        const built = buildGameModuleMesh(id, maxAniso, language);
        const targetY = groundHeightAt(targetBiome, plot.x, plot.z);
        if (animateDrop) {
          built.group.position.set(plot.x, targetY + 3.2, plot.z);
          built.group.scale.setScalar(0.15);
        } else {
          built.group.position.set(plot.x, targetY, plot.z);
          built.group.scale.setScalar(1);
        }
        built.group.rotation.y = plot.yaw;
        built.group.userData.targetY = targetY;
        h.modulesContainer.add(built.group);
        h.activeModules.set(id, {
          moduleId: id,
          group: built.group,
          spinWheel: built.spinWheel,
          beacon: built.beacon,
          hoverRing: built.hoverRing,
          hitProxy: built.hitProxy,
          spawnAnim: animateDrop ? 0 : 1,
          disposables: built.disposables,
        });
      }
    },
    [],
  );

  // Rebuild 3D Jabodetabek Map when language changes
  const rebuildJabodetabekMap = useCallback((language: 'en' | 'id') => {
    const h = threeHandlesRef.current;
    if (!h) return;
    if (h.mapAnim) {
      disposeResourceSet(h.mapAnim.disposables);
    }
    while (h.mapContainer.children.length > 0) {
      h.mapContainer.remove(h.mapContainer.children[0]);
    }
    const maxAniso = h.renderer.capabilities.getMaxAnisotropy();
    const builtMap = buildJabodetabekLegoMap(maxAniso, language);
    h.mapContainer.add(builtMap.mapGroup);
    h.mapAnim = builtMap;
  }, []);

  // Rebuild 3D biome venue whenever biome, eventType, or language changes
  const rebuildBiomeInScene = useCallback(
    (targetBiome: BiomeId, targetEventType: EventTypeId, language: 'en' | 'id') => {
      const h = threeHandlesRef.current;
      if (!h) return;
      const cfg = BIOMES[targetBiome];

      if (h.worldAnim) {
        disposeResourceSet(h.worldAnim.disposables);
      }
      while (h.worldContainer.children.length > 0) {
        h.worldContainer.remove(h.worldContainer.children[0]);
      }

      const maxAniso = h.renderer.capabilities.getMaxAnisotropy();
      const { worldGroup, handles } = buildLowPolyBiomeWorld(
        targetBiome,
        targetEventType,
        maxAniso,
        language,
      );
      h.worldContainer.add(worldGroup);
      h.worldAnim = handles;

      const desiredModules = sceneStateRef.current.placedModules.filter((id) =>
        isModuleAllowedForEventType(id, targetEventType),
      );
      for (const [, inst] of h.activeModules) {
        h.modulesContainer.remove(inst.group);
        disposeResourceSet(inst.disposables);
      }
      h.activeModules.clear();

      for (const modId of desiredModules) {
        const plot = cfg.plots.find((p) => p.moduleId === modId) ?? {
          moduleId: modId,
          x: 0,
          z: 4,
          yaw: 0,
        };
        const built = buildGameModuleMesh(modId, maxAniso, language);
        const gy = groundHeightAt(targetBiome, plot.x, plot.z);
        built.group.position.set(plot.x, gy, plot.z);
        built.group.rotation.y = plot.yaw;
        built.group.userData.targetY = gy;
        h.modulesContainer.add(built.group);
        h.activeModules.set(modId, {
          moduleId: modId,
          group: built.group,
          spinWheel: built.spinWheel,
          beacon: built.beacon,
          hoverRing: built.hoverRing,
          hitProxy: built.hitProxy,
          spawnAnim: 1,
          disposables: built.disposables,
        });
      }
    },
    [],
  );

  // Switch scene containers, lighting & camera cleanly between Jabodetabek 3D Map and Ecosystem Simulator Arena
  useEffect(() => {
    const h = threeHandlesRef.current;
    if (!h) return;

    if (viewMode === 'map') {
      h.mapContainer.visible = true;
      h.worldContainer.visible = false;
      h.modulesContainer.visible = false;
      h.scene.background = new THREE.Color(0x0c4c80);
      h.scene.fog = new THREE.Fog(0x0c4c80, 48, 120);
      h.sunLight.color.setHex(0xffc98b);
      h.sunLight.intensity = 1.85;
      h.sunLight.position.set(-22, 18, 16);
      h.hemiLight.color.setHex(0xb8c8f5);
      h.hemiLight.groundColor.setHex(0x1f3a5c);
      h.rimLight.color.setHex(0xff9b54);
      h.rimLight.intensity = 0.52;
      h.controls.enabled = true;
      h.controls.minDistance = 15;
      h.controls.maxDistance = 38;
      h.cameraGoalPos = MAP_CAM_POS.clone();
      h.cameraGoalTarget = MAP_CAM_TARGET.clone();
    } else {
      const cfg = BIOMES[selectedBiome];
      h.mapContainer.visible = false;
      h.worldContainer.visible = true;
      h.modulesContainer.visible = simulationMode === 'tixfly';
      h.scene.background = new THREE.Color(cfg.skyColor);
      h.scene.fog = new THREE.Fog(cfg.fogColor, 62, 175);
      h.sunLight.color.setHex(cfg.sunColor);
      h.sunLight.intensity = cfg.sunIntensity;
      h.hemiLight.color.setHex(cfg.hemiSky);
      h.hemiLight.groundColor.setHex(cfg.hemiGround);
      h.controls.minDistance = 14;
      h.controls.maxDistance = 64;
      h.cameraGoalPos = ISO_CAM_POS.clone();
      h.cameraGoalTarget = ISO_CAM_TARGET.clone();
    }
  }, [viewMode, selectedBiome, simulationMode]);

  // Sync placedModules array -> 3D structures with crisp brick snap-drop animation
  useEffect(() => {
    syncPlacedModulesToScene(selectedBiome, eventType, placedModules, langId, viewMode === 'arena');
  }, [placedModules, selectedBiome, eventType, langId, viewMode, syncPlacedModulesToScene]);

  useEffect(() => {
    rebuildBiomeInScene(selectedBiome, eventType, langId);
  }, [selectedBiome, eventType, langId, rebuildBiomeInScene]);

  useEffect(() => {
    rebuildJabodetabekMap(langId);
  }, [langId, rebuildJabodetabekMap]);

  // Handle Walk Mode toggle -> camera glide
  useEffect(() => {
    const h = threeHandlesRef.current;
    if (!h || viewMode !== 'arena') return;
    h.controls.enabled = !walkMode;
    if (walkMode) {
      setHoveredModuleId(null);
      setPinnedModuleId(null);
      const startY = groundHeightAt(sceneStateRef.current.biomeId, 0, 19.2) + 1.75;
      h.cameraGoalPos = new THREE.Vector3(0, startY, 19.2);
      h.cameraGoalTarget = null;
      h.walkYaw = 0;
      h.walkPitch = -0.05;
    } else {
      h.cameraGoalPos = ISO_CAM_POS.clone();
      h.cameraGoalTarget = ISO_CAM_TARGET.clone();
    }
  }, [walkMode, viewMode]);

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 320);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglReady(false);
    };
    const onContextRestored = () => {
      setWebglReady(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.25, 260);
    camera.position.copy(MAP_CAM_POS);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.28;
    controls.minDistance = 14;
    controls.maxDistance = 64;
    controls.target.copy(MAP_CAM_TARGET);
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0x9aa4df, 0x5c3b2a, 0.58);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const shadowRes = Math.min(4096, renderer.capabilities.maxTextureSize || 2048);
    const sunLight = new THREE.DirectionalLight(0xffb86b, 2.15);
    sunLight.position.set(-26, 13.5, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 3;
    sunLight.shadow.camera.far = 115;
    sunLight.shadow.camera.left = -34;
    sunLight.shadow.camera.right = 34;
    sunLight.shadow.camera.top = 34;
    sunLight.shadow.camera.bottom = -34;
    sunLight.shadow.radius = 3.8;
    sunLight.shadow.bias = -0.00048;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xff914d, 0.78);
    rimLight.position.set(20, 11, -22);
    scene.add(rimLight);

    const istoraSpotLeft = new THREE.SpotLight(0x7c4dff, 0, 42, 0.48, 0.85, 1.35);
    istoraSpotLeft.position.set(-4.4, 7.6, -6.2);
    istoraSpotLeft.target.position.set(-1.5, 0.4, 3.5);
    scene.add(istoraSpotLeft, istoraSpotLeft.target);

    const istoraSpotRight = new THREE.SpotLight(0x38bdf8, 0, 42, 0.48, 0.85, 1.35);
    istoraSpotRight.position.set(4.4, 7.6, -6.2);
    istoraSpotRight.target.position.set(1.5, 0.4, 3.5);
    scene.add(istoraSpotRight, istoraSpotRight.target);

    let ssaoPipeline: SsaoPipeline | null = null;
    if (!isSoftwareGl) {
      try {
        ssaoPipeline = createSsaoPipeline(
          renderer,
          initW,
          initH,
          Math.min(window.devicePixelRatio, 2),
        );
      } catch {
        ssaoPipeline = null;
      }
    }

    const mapContainer = new THREE.Group();
    const worldContainer = new THREE.Group();
    const modulesContainer = new THREE.Group();
    worldContainer.visible = false;
    modulesContainer.visible = false;
    scene.add(mapContainer, worldContainer, modulesContainer);

    const handlesObj = {
      scene,
      camera,
      renderer,
      controls,
      sunLight,
      hemiLight,
      rimLight,
      istoraSpotLeft,
      istoraSpotRight,
      mapContainer,
      worldContainer,
      modulesContainer,
      mapAnim: null as JabodetabekMapHandles | null,
      worldAnim: null as AnimatedWorldHandles | null,
      activeModules: new Map<GameModuleId, ActiveModuleInstance>(),
      cameraGoalPos: null as THREE.Vector3 | null,
      cameraGoalTarget: null as THREE.Vector3 | null,
      walkYaw: 0,
      walkPitch: -0.05,
      keysPressed: {} as Record<string, boolean>,
      nightMix: 0,
    };
    threeHandlesRef.current = handlesObj;

    controls.addEventListener('start', () => {
      handlesObj.cameraGoalPos = null;
      handlesObj.cameraGoalTarget = null;
    });

    scene.background = new THREE.Color(0x09538f);
    scene.fog = new THREE.Fog(0x09538f, 44, 110);
    rebuildJabodetabekMap(langId);
    rebuildBiomeInScene(sceneStateRef.current.biomeId, sceneStateRef.current.eventType, langId);
    syncPlacedModulesToScene(
      sceneStateRef.current.biomeId,
      sceneStateRef.current.eventType,
      sceneStateRef.current.placedModules,
      langId,
      false,
    );
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster for 3D Jabodetabek Map Pins + 3D Ecosystem Station Hover & Pin
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const hitProxiesScratch: THREE.Object3D[] = [];
    let draggingLook = false;
    let pointerDownX = 0;
    let pointerDownY = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let lastHoverCheckMs = 0;

    const getHitBiomeFromEvent = (e: PointerEvent): BiomeId | null => {
      if (sceneStateRef.current.viewMode !== 'map' || !handlesObj.mapAnim) return null;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(handlesObj.mapAnim.hitTargets, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.biomeId as BiomeId) ?? null;
      }
      return null;
    };

    const getHitModuleFromEvent = (e: PointerEvent): GameModuleId | null => {
      const snap = sceneStateRef.current;
      if (snap.viewMode !== 'arena' || snap.walkMode || snap.simulationMode !== 'tixfly') {
        return null;
      }
      hitProxiesScratch.length = 0;
      for (const [, inst] of handlesObj.activeModules) {
        hitProxiesScratch.push(inst.hitProxy);
      }
      if (hitProxiesScratch.length === 0) return null;
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitProxiesScratch, true);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const modId = (hitObj.userData.moduleId as GameModuleId) ?? null;
        if (modId === 'multipleGates' && (hitObj.userData.gateSide === 'west' || hitObj.userData.gateSide === 'east')) {
          inspectedGateSideRef.current = hitObj.userData.gateSide;
        }
        return modId;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      if (sceneStateRef.current.viewMode === 'arena' && sceneStateRef.current.walkMode) {
        draggingLook = true;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
      }
    };

    const onCanvasPointerMove = (e: PointerEvent) => {
      const snap = sceneStateRef.current;
      if (snap.viewMode === 'map') {
        const hit = getHitBiomeFromEvent(e);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        if (hit !== snap.hoveredMapBiome) {
          setHoveredMapBiome(hit);
        }
        return;
      }

      if (snap.walkMode) {
        canvas.style.cursor = 'move';
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheckMs < 36) return;
      lastHoverCheckMs = now;

      const hitMod = getHitModuleFromEvent(e);
      canvas.style.cursor = hitMod ? 'pointer' : 'grab';
      if (hitMod !== snap.hoveredModuleId) {
        setHoveredModuleId(hitMod);
      }
    };

    const onCanvasPointerLeave = () => {
      if (sceneStateRef.current.viewMode === 'arena' && !pointerInsidePopupRef.current) {
        setHoveredModuleId(null);
      }
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (!draggingLook || !sceneStateRef.current.walkMode) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      handlesObj.walkYaw -= dx * 0.0045;
      handlesObj.walkPitch = THREE.MathUtils.clamp(
        handlesObj.walkPitch - dy * 0.0035,
        -0.45,
        0.45,
      );
    };

    const onCanvasPointerUp = (e: PointerEvent) => {
      draggingLook = false;
      const moveDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moveDist >= 8) return;

      const snap = sceneStateRef.current;
      if (snap.viewMode === 'map') {
        const hit = getHitBiomeFromEvent(e);
        if (hit) {
          setSelectedBiome(hit);
          playProceduralChime(snap.soundEnabled, 'pin');
        }
        return;
      }

      if (snap.viewMode === 'arena' && !snap.walkMode && snap.simulationMode === 'tixfly') {
        const hitMod = getHitModuleFromEvent(e);
        if (hitMod) {
          setPinnedModuleId((prev) => (prev === hitMod ? null : hitMod));
          playProceduralChime(snap.soundEnabled, 'pin');
        } else {
          setPinnedModuleId(null);
        }
      }
    };

    const onWindowPointerUp = () => {
      draggingLook = false;
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (sceneStateRef.current.viewMode !== 'map') return;
      const hit = getHitBiomeFromEvent(e as unknown as PointerEvent);
      if (hit) {
        setSelectedBiome(hit);
        setPinnedModuleId(null);
        setHoveredModuleId(null);
        setViewMode('arena');
        playProceduralChime(sceneStateRef.current.soundEnabled, 'solve');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      handlesObj.keysPressed[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      handlesObj.keysPressed[e.code] = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onCanvasPointerMove);
    canvas.addEventListener('pointerleave', onCanvasPointerLeave);
    canvas.addEventListener('pointerup', onCanvasPointerUp);
    canvas.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(container.clientWidth || entry.contentRect.width, 200);
      const ht = Math.max(container.clientHeight || entry.contentRect.height, 200);
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
      camera.aspect = w / ht;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, ht, false);
      if (ssaoPipeline) {
        ssaoPipeline.resize(w, ht, dpr);
      }
    });
    resizeObserver.observe(container);

    // Pre-allocated math scratch objects (zero allocations per frame)
    const _lookTarget = new THREE.Vector3();
    const _projVec = new THREE.Vector3();
    const _daySky = new THREE.Color();
    const _dayFog = new THREE.Color();
    const _daySun = new THREE.Color();
    const _dayHemiSky = new THREE.Color();
    const _dayHemiGnd = new THREE.Color();
    const _nightSky = new THREE.Color(0x0a0820);
    const _nightFog = new THREE.Color(0x0f0c29);
    const _nightMoon = new THREE.Color(0x6d8eff);
    const _nightHemiSky = new THREE.Color(0x28245c);
    const _nightHemiGnd = new THREE.Color(0x100d24);
    const _soreRim = new THREE.Color(0xff914d);
    const _nightRim = new THREE.Color(0x7c8fff);
    const _spotColorL1 = new THREE.Color(0x8b5cf6);
    const _spotColorL2 = new THREE.Color(0x38bdf8);
    const _spotColorR1 = new THREE.Color(0xf59e0b);
    const _spotColorR2 = new THREE.Color(0xb6f51b);
    const _tmpCol = new THREE.Color();
    const activeModuleBoxes: ObstacleBox[] = [];
    const activePlotCenters: Array<{ x: number; z: number; radius: number }> = [];
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const stateSnap = sceneStateRef.current;

      // ================================================================
      // MODE A: INTERACTIVE 3D LEGO JABODETABEK VENUE MAP
      // ================================================================
      if (stateSnap.viewMode === 'map' && handlesObj.mapAnim) {
        let pIdx = 0;
        for (const [bId, pin] of handlesObj.mapAnim.pins) {
          const isSelected = bId === stateSnap.biomeId;
          const isHovered = bId === stateSnap.hoveredMapBiome;
          const targetLift = isSelected ? 0.58 : isHovered ? 0.36 : 0;
          const bob = Math.sin(elapsed * 2.6 + pIdx * 0.9) * (isSelected ? 0.16 : 0.09);
          pin.pinGroup.position.y = THREE.MathUtils.damp(
            pin.pinGroup.position.y,
            pin.baseY + targetLift + bob,
            9,
            delta,
          );
          const targetScale = isSelected ? 1.24 : isHovered ? 1.14 : 1.0;
          const nextS = THREE.MathUtils.damp(pin.pinGroup.scale.x, targetScale, 10, delta);
          pin.pinGroup.scale.setScalar(nextS);
          pin.ringMesh.visible = isSelected || isHovered;
          if (pin.ringMesh.visible) {
            const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
            pin.ringMesh.scale.setScalar(isSelected ? pulse * 1.12 : 0.95);
          }
          pIdx++;
        }
      }

      // ================================================================
      // MODE B: LIVE TIXFLY ECOSYSTEM SIMULATOR ARENA
      // ================================================================
      const anim = handlesObj.worldAnim;
      if (stateSnap.viewMode === 'arena' && anim) {
        for (let i = 0; i < anim.clouds.length; i++) {
          const c = anim.clouds[i];
          c.mesh.position.x = c.baseX + Math.sin(elapsed * c.speed + c.phase) * 3.5;
          c.mesh.position.y += Math.sin(elapsed * 0.7 + c.phase) * 0.002;
        }
        for (let i = 0; i < anim.wildlife.length; i++) {
          const w = anim.wildlife[i];
          if (w.head) {
            w.head.rotation.x = Math.sin(elapsed * 1.4 + w.phase) * 0.14;
          } else {
            w.group.position.y = -0.05 + Math.sin(elapsed * 1.6 + w.phase) * 0.08;
            w.group.rotation.z = Math.sin(elapsed * 1.1 + w.phase) * 0.04;
          }
        }
        if (anim.waterMesh && anim.waterBaseY) {
          const posAttr = anim.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
          const base = anim.waterBaseY;
          const ampX = stateSnap.biomeId === 'beach' ? 0.08 : 0.014;
          const ampZ = stateSnap.biomeId === 'beach' ? 0.06 : 0.012;
          for (let i = 0; i < posAttr.count; i++) {
            const vx = posAttr.getX(i);
            const vz = posAttr.getZ(i);
            posAttr.setY(
              i,
              base[i] +
                Math.sin(vx * 0.45 + elapsed * 1.8) * ampX +
                Math.cos(vz * 0.4 + elapsed * 1.4) * ampZ,
            );
          }
          posAttr.needsUpdate = true;
          const waterMat = anim.waterMesh.material;
          if (waterMat instanceof THREE.MeshStandardMaterial && waterMat.normalMap) {
            waterMat.normalMap.offset.set(elapsed * 0.045, elapsed * 0.028);
          }
        }

        for (let i = 0; i < anim.bandPerformers.length; i++) {
          const bp = anim.bandPerformers[i];
          const beat = elapsed * 4.4 + bp.phase;
          if (bp.role === 'drummer') {
            bp.leftArm.rotation.x = -0.82 - Math.abs(Math.sin(beat * 1.45)) * 0.56;
            bp.rightArm.rotation.x = -0.82 - Math.abs(Math.cos(beat * 1.45)) * 0.56;
            bp.group.position.y = bp.baseY + Math.abs(Math.sin(beat * 0.75)) * 0.035;
            bp.group.rotation.y = bp.baseRotY + Math.sin(beat * 0.45) * 0.09;
          } else if (bp.role === 'vocalist') {
            bp.leftArm.rotation.x = -0.85 + Math.sin(beat * 0.7) * 0.14;
            bp.rightArm.rotation.x = -2.05 + Math.sin(beat * 1.1) * 0.36;
            bp.group.position.y = bp.baseY + Math.abs(Math.sin(beat * 0.85)) * 0.06;
            bp.group.rotation.y = bp.baseRotY + Math.sin(beat * 0.52) * 0.22;
          } else if (bp.role === 'guitarist' || bp.role === 'bassist') {
            const strumSpeed = bp.role === 'guitarist' ? 2.8 : 1.9;
            bp.leftArm.rotation.x = -0.78 + Math.sin(beat * 0.9) * 0.12;
            bp.rightArm.rotation.x = -0.88 + Math.sin(beat * strumSpeed) * 0.28;
            bp.group.position.y = bp.baseY + Math.abs(Math.sin(beat * 0.7)) * 0.045;
            bp.group.rotation.y = bp.baseRotY + Math.sin(beat * 0.55) * 0.18;
          } else {
            // keyboardist
            bp.leftArm.rotation.x = -0.95 + Math.sin(beat * 1.9) * 0.22;
            bp.rightArm.rotation.x = -0.95 + Math.cos(beat * 2.15) * 0.22;
            bp.group.position.y = bp.baseY + Math.abs(Math.sin(beat * 0.65)) * 0.03;
            bp.group.rotation.y = bp.baseRotY + Math.sin(beat * 0.48) * 0.12;
          }
        }

        for (let i = 0; i < anim.craneJibs.length; i++) {
          anim.craneJibs[i].rotation.y = Math.sin(elapsed * 0.35 + i) * 0.42;
        }

        // Disable crisis beacons cleanly — pure positive ecosystem operations!
        for (const [, incBeacon] of anim.incidentBeacons) {
          incBeacon.group.visible = false;
        }

        // Subtle plot marker on empty slots if a user disabled any product in custom mode
        let pinIdx = 0;
        for (const [modId, marker] of anim.plotMarkers) {
          const isOccupied =
            stateSnap.simulationMode === 'tixfly' && stateSnap.placedModules.includes(modId);
          marker.group.visible = !isOccupied && stateSnap.simulationMode === 'tixfly';
          if (marker.group.visible) {
            marker.pin.rotation.y = elapsed * 1.4 + pinIdx * 0.8;
            marker.pin.position.y = marker.baseY + Math.sin(elapsed * 2.6 + pinIdx) * 0.14;
          }
          pinIdx++;
        }

        // Dynamic collision boxes for active TixFly LEGO stations (gates stay passable through open lanes!)
        const activeBiomeCfg = BIOMES[stateSnap.biomeId];
        activeModuleBoxes.length = 0;
        activePlotCenters.length = 0;
        const allowedPlaced = stateSnap.placedModules.filter((mId) =>
          isModuleAllowedForEventType(mId, stateSnap.eventType),
        );
        if (stateSnap.simulationMode === 'tixfly') {
          for (const modId of allowedPlaced) {
            const plot = activeBiomeCfg.plots.find((p) => p.moduleId === modId);
            if (plot) {
              if (modId !== 'qrCheckin' && modId !== 'multipleGates') {
                activePlotCenters.push({
                  x: plot.x,
                  z: plot.z,
                  radius: modId === 'seatmap' ? 4.15 : 2.45,
                });
              }
              appendModuleCollisionBoxes(modId, plot, activeModuleBoxes);
            }
          }
        }

        const isPointClear = (px: number, pz: number, r = 0.56) => {
          if (Math.abs(px) > 22.5 || pz < -19.0 || pz > 18.8) return false;
          if (anim.obstacles.isBlocked(px, pz, r)) return false;
          for (let b = 0; b < activeModuleBoxes.length; b++) {
            const box = activeModuleBoxes[b];
            if (px + r > box.minX && px - r < box.maxX && pz + r > box.minZ && pz - r < box.maxZ) {
              return false;
            }
          }
          return true;
        };

        // Bustling LEGO Minifigures visiting active stations with predictive collision-free steering
        const visLimit = stateSnap.visibleVisitorCount;
        const simBoost = stateSnap.simulationMode === 'tixfly' ? 1.2 : 0.65;
        const activeCount = Math.min(visLimit, anim.visitors.length);

        const isTargetSpacedFromPeers = (cx: number, cz: number, selfIdx: number) => {
          for (let j = 0; j < activeCount; j++) {
            if (j === selfIdx) continue;
            const other = anim.visitors[j];
            if (Math.hypot(other.targetX - cx, other.targetZ - cz) < 1.3) {
              return false;
            }
          }
          return true;
        };

        for (let i = 0; i < anim.visitors.length; i++) {
          const v = anim.visitors[i];
          v.alertSprite.visible = false;
          if (i >= visLimit) {
            v.group.visible = false;
            continue;
          }
          v.group.visible = true;

          const dx = v.targetX - v.x;
          const dz = v.targetZ - v.z;
          const dist = Math.hypot(dx, dz);

          const pickSafeTarget = () => {
            if (stateSnap.simulationMode === 'tixfly' && allowedPlaced.length > 0 && i % 4 !== 0) {
              const targetMod =
                stateSnap.inspectedModuleId && i % 5 === 0
                  ? stateSnap.inspectedModuleId
                  : allowedPlaced[(i + Math.floor(elapsed * 0.35)) % allowedPlaced.length];
              const plot = activeBiomeCfg.plots.find((p) => p.moduleId === targetMod);
              if (plot) {
                if (targetMod === 'qrCheckin' || targetMod === 'multipleGates') {
                  // Guide visitors straight through the widened gate lanes (both West & East for multipleGates!)
                  const lanes =
                    targetMod === 'qrCheckin' ? [-1.65, 0, 1.65] : [-1.45, 0, 1.45];
                  const lx = lanes[(i + Math.floor(elapsed * 0.5)) % lanes.length];
                  let gx = plot.x;
                  let gz = plot.z;
                  let gYaw = plot.yaw;
                  if (targetMod === 'multipleGates' && i % 2 === 1) {
                    gx = -plot.x;
                    gYaw = -plot.yaw;
                  }
                  const goingIn =
                    targetMod === 'multipleGates'
                      ? Math.abs(v.x) > Math.abs(gx)
                      : v.z > gz;
                  const lz =
                    targetMod === 'multipleGates'
                      ? goingIn
                        ? 2.25
                        : -1.85
                      : goingIn
                        ? -2.65
                        : 2.15;
                  const cosY = Math.cos(gYaw);
                  const sinY = Math.sin(gYaw);
                  const cx = gx + lx * cosY + lz * sinY;
                  const cz = gz - lx * sinY + lz * cosY;
                  if (isPointClear(cx, cz, 0.56)) {
                    v.targetX = cx;
                    v.targetZ = cz;
                    return;
                  }
                } else {
                  const baseRad = targetMod === 'seatmap' ? 4.55 : 2.65;
                  for (let k = 0; k < 10; k++) {
                    const ang = i * 2.39996 + k * 0.72 + Math.floor(elapsed * 0.2) * 0.55;
                    const rad = baseRad + (k % 3) * 0.38;
                    const cx = plot.x + Math.cos(ang) * rad;
                    const cz = plot.z + Math.sin(ang) * rad;
                    if (isPointClear(cx, cz, 0.68) && isTargetSpacedFromPeers(cx, cz, i)) {
                      v.targetX = cx;
                      v.targetZ = cz;
                      return;
                    }
                  }
                }
              }
            }
            for (let k = 0; k < 16; k++) {
              const cx = Math.sin(i * 3.1 + elapsed * 0.55 + k * 1.65) * 19.5;
              const cz = 2.0 + Math.cos(i * 2.2 + elapsed * 0.45 + k * 2.05) * 15.8;
              if (isPointClear(cx, cz, 0.72) && isTargetSpacedFromPeers(cx, cz, i)) {
                v.targetX = cx;
                v.targetZ = cz;
                return;
              }
            }
            v.targetX = ((i % 5) - 2) * 1.4;
            v.targetZ = 3.2 + ((i % 3) - 1) * 1.3;
          };

          if (dist < 0.45) {
            v.waitTimer -= delta;
            v.leftLeg.rotation.x = THREE.MathUtils.damp(v.leftLeg.rotation.x, 0, 10, delta);
            v.rightLeg.rotation.x = THREE.MathUtils.damp(v.rightLeg.rotation.x, 0, 10, delta);
            v.leftArm.rotation.x = THREE.MathUtils.damp(v.leftArm.rotation.x, 0, 10, delta);
            v.rightArm.rotation.x = THREE.MathUtils.damp(v.rightArm.rotation.x, 0, 10, delta);

            if (v.waitTimer <= 0) {
              v.waitTimer = 0.9 + ((i * 37) % 10) * 0.25;
              pickSafeTarget();
            }
          } else {
            const desiredX = dx / dist;
            const desiredZ = dz / dist;

            // Predictive social-force steering: yield & pass cleanly to the right before colliding
            let steerX = desiredX;
            let steerZ = desiredZ;
            const avoidRadius = 2.25;

            for (let j = 0; j < activeCount; j++) {
              if (j === i) continue;
              const other = anim.visitors[j];
              const ox = v.x - other.x;
              const oz = v.z - other.z;
              const pd = Math.hypot(ox, oz);
              if (pd < avoidRadius && pd > 0.001) {
                const ux = ox / pd;
                const uz = oz / pd;
                const weight = Math.pow((avoidRadius - pd) / avoidRadius, 1.75);
                // Personal space repulsion
                steerX += ux * weight * 1.7;
                steerZ += uz * weight * 1.7;

                // Forward-cone sidestep (right-hand passing rule) prevents head-on deadlock
                const aheadDot = (-ox * desiredX + -oz * desiredZ) / pd;
                if (aheadDot > 0.15) {
                  steerX += -desiredZ * weight * 1.45;
                  steerZ += desiredX * weight * 1.45;
                }
              }
            }

            // Gentle curve around active booth centers (gates excluded so visitors pass through!)
            for (let p = 0; p < activePlotCenters.length; p++) {
              const pc = activePlotCenters[p];
              const px = v.x - pc.x;
              const pz = v.z - pc.z;
              const pDist = Math.hypot(px, pz);
              if (pDist < pc.radius && pDist > 0.01) {
                const pWeight = (pc.radius - pDist) / pc.radius;
                steerX += (px / pDist) * pWeight * 1.35;
                steerZ += (pz / pDist) * pWeight * 1.35;
              }
            }

            const steerLen = Math.hypot(steerX, steerZ);
            const moveX = steerLen > 0.001 ? steerX / steerLen : desiredX;
            const moveZ = steerLen > 0.001 ? steerZ / steerLen : desiredZ;

            const stepDist = Math.min(dist, v.speed * simBoost * delta);
            const nextX = THREE.MathUtils.clamp(v.x + moveX * stepDist, -22.5, 22.5);
            const nextZ = THREE.MathUtils.clamp(v.z + moveZ * stepDist, -19.0, 18.8);

            const resolved = anim.obstacles.resolve(nextX, nextZ, 0.54, activeModuleBoxes);
            const movedDist = Math.hypot(resolved.x - v.x, resolved.z - v.z);
            v.x = THREE.MathUtils.clamp(resolved.x, -22.5, 22.5);
            v.z = THREE.MathUtils.clamp(resolved.z, -19.0, 18.8);

            if (resolved.hit && movedDist < stepDist * 0.28) {
              pickSafeTarget();
            } else {
              const targetYaw = Math.atan2(moveX, moveZ);
              const yawDiff = Math.atan2(
                Math.sin(targetYaw - v.group.rotation.y),
                Math.cos(targetYaw - v.group.rotation.y),
              );
              v.group.rotation.y += yawDiff * (1 - Math.exp(-9 * delta));
            }

            const stride = Math.sin(elapsed * 8.0 * simBoost + v.phase) * 0.48;
            v.leftLeg.rotation.x = stride;
            v.rightLeg.rotation.x = -stride;
            v.leftArm.rotation.x = -stride * 0.7;
            v.rightArm.rotation.x = stride * 0.7;
          }

          const standCheck = anim.obstacles.resolve(v.x, v.z, 0.52, activeModuleBoxes);
          v.x = THREE.MathUtils.clamp(standCheck.x, -22.5, 22.5);
          v.z = THREE.MathUtils.clamp(standCheck.z, -19.0, 18.8);
        }

        // 2-pass hard personal-space separation solver so minifigs never overlap
        const minPersonDist = 1.06;
        const minPersonDistSq = minPersonDist * minPersonDist;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < activeCount; i++) {
            const a = anim.visitors[i];
            for (let j = i + 1; j < activeCount; j++) {
              const b = anim.visitors[j];
              const dx = b.x - a.x;
              const dz = b.z - a.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < minPersonDistSq) {
                if (dSq > 0.0001) {
                  const d = Math.sqrt(dSq);
                  const push = (minPersonDist - d) * 0.52;
                  const ux = (dx / d) * push;
                  const uz = (dz / d) * push;
                  a.x -= ux;
                  a.z -= uz;
                  b.x += ux;
                  b.z += uz;
                } else {
                  a.x -= 0.45;
                  b.x += 0.45;
                }
              }
            }
          }
        }
        for (let i = 0; i < activeCount; i++) {
          const a = anim.visitors[i];
          const finalPos = anim.obstacles.resolve(a.x, a.z, 0.52, activeModuleBoxes);
          a.x = THREE.MathUtils.clamp(finalPos.x, -22.5, 22.5);
          a.z = THREE.MathUtils.clamp(finalPos.z, -19.0, 18.8);
          a.group.position.set(a.x, groundHeightAt(stateSnap.biomeId, a.x, a.z), a.z);
        }

        // Placed TixFly LEGO Stations: Snap-Drop + Spin Wheel + Hover Ring Highlights
        const activeInspect = stateSnap.inspectedModuleId;
        for (const [mId, inst] of handlesObj.activeModules) {
          if (inst.spawnAnim < 1) {
            inst.spawnAnim = Math.min(1, inst.spawnAnim + delta * 3.8);
            const t = inst.spawnAnim;
            const elastic =
              t === 1
                ? 1
                : 1 - Math.pow(2, -10 * t) * Math.cos((t * 10 - 0.75) * ((2 * Math.PI) / 3));
            inst.group.scale.setScalar(Math.max(0.12, elastic));
            const targetY =
              typeof inst.group.userData.targetY === 'number'
                ? inst.group.userData.targetY
                : inst.group.position.y;
            const dropEase = 1 - Math.pow(1 - t, 3);
            inst.group.position.y = targetY + (1 - dropEase) * 3.2;
          }
          const isInspected = mId === activeInspect;
          if (inst.spinWheel) {
            inst.spinWheel.rotation.z -= delta * (isInspected ? 3.8 : 2.1);
          }
          inst.beacon.rotation.y += delta * (isInspected ? 3.6 : 1.8);
          inst.beacon.position.y = (isInspected ? 4.45 : 4.05) + Math.sin(elapsed * 2.8) * 0.14;
          inst.beacon.scale.setScalar(isInspected ? 1.38 : 1.0);

          inst.hoverRing.visible = isInspected;
          if (isInspected) {
            const ringScale = 1 + Math.sin(elapsed * 4.2) * 0.05;
            inst.hoverRing.scale.setScalar(ringScale);
          }
        }
      }

      // Camera Controls (Map Orbit / Arena Orbit / Arena Walk Mode)
      if (stateSnap.viewMode === 'arena' && stateSnap.walkMode && anim) {
        const moveSpeed = 7.2 * delta;
        const keys = handlesObj.keysPressed;
        let fwd = 0;
        let strafe = 0;
        if (keys.KeyW || keys.ArrowUp) fwd += 1;
        if (keys.KeyS || keys.ArrowDown) fwd -= 1;
        if (keys.KeyA || keys.ArrowLeft) strafe -= 1;
        if (keys.KeyD || keys.ArrowRight) strafe += 1;

        if (handlesObj.cameraGoalPos) {
          camera.position.lerp(handlesObj.cameraGoalPos, 1 - Math.exp(-8 * delta));
          if (camera.position.distanceTo(handlesObj.cameraGoalPos) < 0.15) {
            handlesObj.cameraGoalPos = null;
          }
        } else {
          const sinY = Math.sin(handlesObj.walkYaw);
          const cosY = Math.cos(handlesObj.walkYaw);
          const stepX = (-sinY * fwd + cosY * strafe) * moveSpeed;
          const stepZ = (-cosY * fwd - sinY * strafe) * moveSpeed;
          const rawX = THREE.MathUtils.clamp(camera.position.x + stepX, -22.5, 22.5);
          const rawZ = THREE.MathUtils.clamp(camera.position.z + stepZ, -19.0, 19.2);

          const camRes = anim.obstacles.resolve(rawX, rawZ, 0.68, activeModuleBoxes);
          camera.position.x = camRes.x;
          camera.position.z = camRes.z;
          const targetEyeY = groundHeightAt(stateSnap.biomeId, camRes.x, camRes.z) + 1.75;
          camera.position.y = THREE.MathUtils.damp(camera.position.y, targetEyeY, 10, delta);
        }

        _lookTarget.set(
          camera.position.x - Math.sin(handlesObj.walkYaw) * Math.cos(handlesObj.walkPitch) * 6,
          camera.position.y + Math.sin(handlesObj.walkPitch) * 6,
          camera.position.z - Math.cos(handlesObj.walkYaw) * Math.cos(handlesObj.walkPitch) * 6,
        );
        camera.lookAt(_lookTarget);
      } else {
        if (handlesObj.cameraGoalPos && handlesObj.cameraGoalTarget) {
          const alpha = 1 - Math.exp(-7 * delta);
          camera.position.lerp(handlesObj.cameraGoalPos, alpha);
          controls.target.lerp(handlesObj.cameraGoalTarget, alpha);
          if (camera.position.distanceTo(handlesObj.cameraGoalPos) < 0.14) {
            handlesObj.cameraGoalPos = null;
            handlesObj.cameraGoalTarget = null;
          }
        }
        controls.update();
      }

      // Sync projected 2D position of active 3D Field-Case Popup cleanly above the booth roof
      if (
        stateSnap.viewMode === 'arena' &&
        stateSnap.inspectedModuleId &&
        popupCardRef.current &&
        container
      ) {
        positionPopupAboveBooth(
          camera,
          container,
          stateSnap.biomeId,
          stateSnap.inspectedModuleId,
          stateSnap.controlsCollapsed,
        );
      }

      // Day <-> Night Lighting Choreography
      const targetNight = stateSnap.viewMode === 'arena' && stateSnap.timeOfDay === 'night' ? 1 : 0;
      handlesObj.nightMix = THREE.MathUtils.damp(handlesObj.nightMix, targetNight, 3.0, delta);
      const nm = handlesObj.nightMix;

      if (stateSnap.viewMode === 'arena') {
        const bCfg = BIOMES[stateSnap.biomeId];
        _daySky.setHex(bCfg.skyColor);
        _dayFog.setHex(bCfg.fogColor);
        _daySun.setHex(bCfg.sunColor);
        _dayHemiSky.setHex(bCfg.hemiSky);
        _dayHemiGnd.setHex(bCfg.hemiGround);

        if (!(scene.background instanceof THREE.Color)) {
          scene.background = new THREE.Color();
        }
        scene.background.copy(_daySky).lerp(_nightSky, nm);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.copy(_dayFog).lerp(_nightFog, nm);
        }

        sunLight.color.copy(_daySun).lerp(_nightMoon, nm);
        sunLight.intensity = THREE.MathUtils.lerp(bCfg.sunIntensity, 0.36, nm);
        sunLight.position.set(
          THREE.MathUtils.lerp(-26, -16, nm),
          THREE.MathUtils.lerp(13.5, 24, nm),
          THREE.MathUtils.lerp(14, -14, nm),
        );

        hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, nm);
        hemiLight.groundColor.copy(_dayHemiGnd).lerp(_nightHemiGnd, nm);
        hemiLight.intensity = THREE.MathUtils.lerp(0.62, 0.36, nm);

        rimLight.color.copy(_soreRim).lerp(_nightRim, nm);
        rimLight.intensity = THREE.MathUtils.lerp(0.78, 0.44, nm);
        scene.environmentIntensity = THREE.MathUtils.lerp(0.42, 0.22, nm);
        renderer.toneMappingExposure = THREE.MathUtils.lerp(0.98, 1.1, nm);

        const spotWaveL = 0.5 + 0.5 * Math.sin(elapsed * 0.28);
        const spotWaveR = 0.5 + 0.5 * Math.sin(elapsed * 0.24 + 2.1);
        istoraSpotLeft.intensity = nm * (58 + 14 * Math.sin(elapsed * 0.6));
        istoraSpotLeft.color.copy(_spotColorL1).lerp(_spotColorL2, spotWaveL);
        istoraSpotLeft.target.position.set(
          Math.sin(elapsed * 0.32) * 7.2,
          0.42,
          1.5 + Math.cos(elapsed * 0.24) * 5.8,
        );
        istoraSpotLeft.target.updateMatrixWorld();

        istoraSpotRight.intensity = nm * (56 + 14 * Math.cos(elapsed * 0.55));
        istoraSpotRight.color.copy(_spotColorR1).lerp(_spotColorR2, spotWaveR);
        istoraSpotRight.target.position.set(
          Math.sin(elapsed * 0.29 + 2.6) * 7.2,
          0.42,
          1.8 + Math.sin(elapsed * 0.22 + 1.2) * 5.4,
        );
        istoraSpotRight.target.updateMatrixWorld();

        if (anim) {
          for (let i = 0; i < anim.beamFixtures.length; i++) {
            const f = anim.beamFixtures[i];
            const t = elapsed * f.sweepSpeed + f.phase;
            f.pivot.rotation.y = f.baseYaw + Math.sin(t) * f.sweepAmpYaw;
            f.pivot.rotation.x = f.basePitch + Math.sin(t * 0.72 + 1.1) * f.sweepAmpPitch;

            const cMix = 0.5 + 0.5 * Math.sin(elapsed * 0.25 + f.phase);
            _tmpCol.copy(f.colorA).lerp(f.colorB, cMix);
            f.beamUniforms.uColor.value.copy(_tmpCol);
            const breathe = 0.88 + 0.12 * Math.sin(elapsed * 0.7 + f.phase);
            f.beamUniforms.uOpacity.value = nm * f.maxOpacity * breathe;

            f.lensMat.color.copy(_tmpCol);
            f.lensMat.emissive.copy(_tmpCol);
            f.lensMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 2.8, nm);
          }

          for (let i = 0; i < anim.nightPointLights.length; i++) {
            const pl = anim.nightPointLights[i];
            const pulse = 0.86 + 0.14 * Math.sin(elapsed * 0.9 + pl.phase);
            pl.light.intensity = nm * pl.maxIntensity * pulse;
            if (pl.altColor) {
              const cm = 0.5 + 0.5 * Math.sin(elapsed * 0.22 + pl.phase);
              pl.light.color.copy(pl.baseColor).lerp(pl.altColor, cm);
            }
          }

          for (let i = 0; i < anim.nightGlows.length; i++) {
            const ng = anim.nightGlows[i];
            ng.mat.emissiveIntensity = THREE.MathUtils.lerp(ng.dayEmissive, ng.nightEmissive, nm);
          }

          if (anim.starField) {
            const sm = anim.starField.material as THREE.PointsMaterial;
            sm.opacity = nm * (0.78 + 0.14 * Math.sin(elapsed * 1.1));
            anim.starField.rotation.y = elapsed * 0.008;
          }

          if (anim.sunsetSun) {
            const sunVis = Math.max(0, 1 - nm * 1.35);
            anim.sunsetSun.visible = sunVis > 0.01;
            anim.sunsetSun.position.y = THREE.MathUtils.lerp(11.5, -5.5, nm);
            for (const ch of anim.sunsetSun.children) {
              if (ch instanceof THREE.Mesh && ch.material instanceof THREE.MeshBasicMaterial) {
                ch.material.opacity = sunVis * 0.96;
              } else if (ch instanceof THREE.Sprite && ch.material instanceof THREE.SpriteMaterial) {
                ch.material.opacity = sunVis * 0.88;
              }
            }
          }
        }
      } else {
        istoraSpotLeft.intensity = 0;
        istoraSpotRight.intensity = 0;
        scene.environmentIntensity = 0.42;
        renderer.toneMappingExposure = 0.96;
      }

      if (ssaoPipeline) {
        ssaoPipeline.render(scene, camera, stateSnap.viewMode === 'arena' ? nm : 0);
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerleave', onCanvasPointerLeave);
      canvas.removeEventListener('pointerup', onCanvasPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();
      if (ssaoPipeline) ssaoPipeline.dispose();
      if (handlesObj.mapAnim) disposeResourceSet(handlesObj.mapAnim.disposables);
      if (handlesObj.worldAnim) disposeResourceSet(handlesObj.worldAnim.disposables);
      for (const [, inst] of handlesObj.activeModules) {
        disposeResourceSet(inst.disposables);
      }
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      threeHandlesRef.current = null;
    };
  }, [langId, positionPopupAboveBooth, rebuildBiomeInScene, rebuildJabodetabekMap, syncPlacedModulesToScene]);

  const toggleModuleInEcosystem = (moduleId: GameModuleId) => {
    if (!isModuleAllowedForEventType(moduleId, eventType)) return;
    setSimulationMode('tixfly');
    setPlacedModules((prev) => {
      const exists = prev.includes(moduleId);
      if (exists) {
        if (pinnedModuleId === moduleId) setPinnedModuleId(null);
        if (hoveredModuleId === moduleId) setHoveredModuleId(null);
        playProceduralChime(soundEnabled, 'remove');
        return prev.filter((id) => id !== moduleId);
      }
      playProceduralChime(soundEnabled, 'place');
      return [...prev, moduleId];
    });
  };

  const applyAllEcosystem = () => {
    setSimulationMode('tixfly');
    setPlacedModules(getModuleIdsForEventType(eventType));
    playProceduralChime(soundEnabled, 'solve');
  };

  const applyCategoryPriorityModules = () => {
    setSimulationMode('tixfly');
    setPlacedModules(
      activeEventType.priorityModules.filter((id) => isModuleAllowedForEventType(id, eventType)),
    );
    setPinnedModuleId(null);
    playProceduralChime(soundEnabled, 'place');
  };

  const enterSelectedArena = () => {
    setSimulationMode('tixfly');
    setPlacedModules(getModuleIdsForEventType(eventType));
    setHoveredModuleId(null);
    setPinnedModuleId(null);
    setShowMetricsPopover(false);
    setShowImpactModal(false);
    setTimeOfDay('day');
    setWalkMode(false);
    setViewMode('arena');
    playProceduralChime(soundEnabled, 'solve');
  };

  const returnToJabodetabekMap = () => {
    setWalkMode(false);
    setHoveredModuleId(null);
    setPinnedModuleId(null);
    setShowImpactModal(false);
    setShowMetricsPopover(false);
    setViewMode('map');
    playProceduralChime(soundEnabled, 'pin');
  };

  const resetCameraToIso = () => {
    setWalkMode(false);
    setPinnedModuleId(null);
    setHoveredModuleId(null);
    if (threeHandlesRef.current) {
      threeHandlesRef.current.cameraGoalPos = ISO_CAM_POS.clone();
      threeHandlesRef.current.cameraGoalTarget = ISO_CAM_TARGET.clone();
    }
    playProceduralChime(soundEnabled, 'pin');
  };

  const handleSelectEventType = (id: EventTypeId, syncSuggestedBiome = true) => {
    const prevAllowedCount = getModuleIdsForEventType(eventType).length;
    setEventType(id);
    setPlacedModules((prev) => {
      const nextFiltered = prev.filter((modId) => isModuleAllowedForEventType(modId, id));
      if (id === 'sports' && prev.length >= prevAllowedCount && !nextFiltered.includes('racePack')) {
        return [...nextFiltered, 'racePack'];
      }
      return nextFiltered;
    });
    if (syncSuggestedBiome && viewMode === 'map') {
      setSelectedBiome(EVENT_TYPES[id].suggestedBiome);
    }
    setPinnedModuleId(null);
    setHoveredModuleId(null);
    setShowEventTypePicker(false);
    playProceduralChime(soundEnabled, 'pin');
  };

  const handleProceedToCreateEvent = () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) {
        void doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        void doc.webkitExitFullscreen();
      }
    }
    openCreateEventModal({
      modules:
        estimator.createEventAddonIds.length > 0
          ? estimator.createEventAddonIds
          : undefined,
      category: activeEventType.createEventCategory,
      venue: biome.defaultVenueName,
      city: biome.defaultCity,
      scale: crowdScale,
    });
  };

  const renderEventTypeIcon = (id: EventTypeId, className = 'h-4 w-4') => {
    if (id === 'music') return <Music className={className} aria-hidden="true" />;
    if (id === 'sports') return <Trophy className={className} aria-hidden="true" />;
    if (id === 'activation') return <Megaphone className={className} aria-hidden="true" />;
    if (id === 'expo') return <LayoutGrid className={className} aria-hidden="true" />;
    if (id === 'themepark') return <FerrisWheel className={className} aria-hidden="true" />;
    if (id === 'hybrid') return <Radio className={className} aria-hidden="true" />;
    if (id === 'conference') return <Mic2 className={className} aria-hidden="true" />;
    return <Flame className={className} aria-hidden="true" />;
  };

  const modulesInActiveTab = useMemo(
    () => availableModules.filter((m) => m.tab === activeModuleTab),
    [availableModules, activeModuleTab],
  );

  const inspectedModuleMeta = inspectedModuleId ? GAME_MODULES[inspectedModuleId] : null;
  const activeFieldRecord =
    inspectedFieldCase?.records[liveRecordIndex % inspectedFieldCase.records.length] ?? null;

  const [fsSettlePulse, setFsSettlePulse] = useState(false);
  const nativeFsActiveRef = useRef(false);
  const fsSettleTimerRef = useRef<number | null>(null);

  const triggerFsSettle = useCallback(() => {
    setFsSettlePulse(true);
    if (fsSettleTimerRef.current !== null) {
      window.clearTimeout(fsSettleTimerRef.current);
    }
    fsSettleTimerRef.current = window.setTimeout(() => {
      setFsSettlePulse(false);
      fsSettleTimerRef.current = null;
    }, 260);
  }, []);

  const clearFullscreenInlineStyles = useCallback((el: HTMLElement) => {
    el.style.position = '';
    el.style.zIndex = '';
    el.style.top = '';
    el.style.left = '';
    el.style.right = '';
    el.style.bottom = '';
    el.style.width = '';
    el.style.height = '';
    el.style.borderRadius = '';
    el.style.transition = '';
    el.style.willChange = '';
  }, []);

  const enterFallbackFullscreen = useCallback(() => {
    const placeholder = placeholderRef.current;
    const el = arenaSectionRef.current;
    if (!placeholder || !el) {
      setIsFullscreen(true);
      return;
    }

    if (fsTimerRef.current !== null) {
      window.clearTimeout(fsTimerRef.current);
      fsTimerRef.current = null;
    }
    if (fsRafRef.current !== null) {
      window.cancelAnimationFrame(fsRafRef.current);
      fsRafRef.current = null;
    }

    const rect = placeholder.getBoundingClientRect();
    el.style.position = 'fixed';
    el.style.zIndex = '90';
    el.style.top = `${rect.top}px`;
    el.style.left = `${rect.left}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.borderRadius = '26px';
    el.style.transition = 'none';
    el.style.willChange = 'top, left, width, height, border-radius';

    void el.offsetWidth;

    setIsFullscreen(true);
    document.body.style.overflow = 'hidden';

    fsRafRef.current = window.requestAnimationFrame(() => {
      fsRafRef.current = window.requestAnimationFrame(() => {
        el.style.transition =
          'top 420ms cubic-bezier(0.22, 1, 0.36, 1), left 420ms cubic-bezier(0.22, 1, 0.36, 1), width 420ms cubic-bezier(0.22, 1, 0.36, 1), height 420ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 420ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.top = '0px';
        el.style.left = '0px';
        el.style.width = `${window.innerWidth}px`;
        el.style.height = `${window.innerHeight}px`;
        el.style.borderRadius = '0px';

        fsTimerRef.current = window.setTimeout(() => {
          clearFullscreenInlineStyles(el);
          fsTimerRef.current = null;
        }, 440);
      });
    });
  }, [clearFullscreenInlineStyles]);

  const exitFallbackFullscreen = useCallback(() => {
    const placeholder = placeholderRef.current;
    const el = arenaSectionRef.current;
    if (!placeholder || !el) {
      setIsFullscreen(false);
      document.body.style.overflow = '';
      return;
    }

    if (fsTimerRef.current !== null) {
      window.clearTimeout(fsTimerRef.current);
      fsTimerRef.current = null;
    }
    if (fsRafRef.current !== null) {
      window.cancelAnimationFrame(fsRafRef.current);
      fsRafRef.current = null;
    }

    const rect = placeholder.getBoundingClientRect();
    el.style.position = 'fixed';
    el.style.zIndex = '90';
    el.style.top = '0px';
    el.style.left = '0px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.width = `${window.innerWidth}px`;
    el.style.height = `${window.innerHeight}px`;
    el.style.borderRadius = '0px';
    el.style.transition = 'none';
    el.style.willChange = 'top, left, width, height, border-radius';

    void el.offsetWidth;

    setIsFullscreen(false);

    fsRafRef.current = window.requestAnimationFrame(() => {
      fsRafRef.current = window.requestAnimationFrame(() => {
        el.style.transition =
          'top 380ms cubic-bezier(0.22, 1, 0.36, 1), left 380ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1), height 380ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 380ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.top = `${rect.top}px`;
        el.style.left = `${rect.left}px`;
        el.style.width = `${rect.width}px`;
        el.style.height = `${rect.height}px`;
        el.style.borderRadius = '26px';

        fsTimerRef.current = window.setTimeout(() => {
          clearFullscreenInlineStyles(el);
          document.body.style.overflow = '';
          fsTimerRef.current = null;
        }, 400);
      });
    });
  }, [clearFullscreenInlineStyles]);

  const enterFullscreen = useCallback(() => {
    const el = arenaSectionRef.current as
      | (HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!el) {
      setIsFullscreen(true);
      return;
    }

    // Use true native browser Fullscreen API synchronously in user gesture (hides browser & website UI completely)
    try {
      const req = el.requestFullscreen
        ? el.requestFullscreen({ navigationUI: 'hide' })
        : el.webkitRequestFullscreen
          ? el.webkitRequestFullscreen()
          : null;

      if (req && typeof (req as Promise<void>).then === 'function') {
        triggerFsSettle();
        void (req as Promise<void>)
          .then(() => {
            nativeFsActiveRef.current = true;
            setIsFullscreen(true);
          })
          .catch(() => {
            nativeFsActiveRef.current = false;
            enterFallbackFullscreen();
          });
        return;
      }
      if (el.webkitRequestFullscreen) {
        triggerFsSettle();
        nativeFsActiveRef.current = true;
        setIsFullscreen(true);
        return;
      }
    } catch {
      // Fallback to seamless viewport fullscreen if native fullscreen is blocked
    }

    enterFallbackFullscreen();
  }, [enterFallbackFullscreen, triggerFsSettle]);

  const exitFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      triggerFsSettle();
      try {
        if (doc.exitFullscreen) {
          void doc.exitFullscreen().catch(() => {
            nativeFsActiveRef.current = false;
            setIsFullscreen(false);
          });
          return;
        }
        if (doc.webkitExitFullscreen) {
          void doc.webkitExitFullscreen();
          return;
        }
      } catch {
        nativeFsActiveRef.current = false;
        setIsFullscreen(false);
        return;
      }
    }

    exitFallbackFullscreen();
  }, [exitFallbackFullscreen, triggerFsSettle]);

  const toggleFullscreen = useCallback(() => {
    playProceduralChime(soundEnabled, 'pin');
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen, soundEnabled]);

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onFullscreenChange = () => {
      const currentFsEl = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      const isNowNative = currentFsEl === arenaSectionRef.current;
      if (isNowNative) {
        nativeFsActiveRef.current = true;
        if (arenaSectionRef.current) clearFullscreenInlineStyles(arenaSectionRef.current);
        setIsFullscreen(true);
        triggerFsSettle();
      } else if (nativeFsActiveRef.current) {
        nativeFsActiveRef.current = false;
        if (arenaSectionRef.current) clearFullscreenInlineStyles(arenaSectionRef.current);
        document.body.style.overflow = '';
        setIsFullscreen(false);
        triggerFsSettle();
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, [clearFullscreenInlineStyles, triggerFsSettle]);

  useEffect(() => {
    if (!isFullscreen || nativeFsActiveRef.current) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showReportSummaryModal) {
        setShowReportSummaryModal(false);
        return;
      }
      if (showImpactModal) {
        setShowImpactModal(false);
        return;
      }
      if (showEventTypePicker) {
        setShowEventTypePicker(false);
        return;
      }
      exitFullscreen();
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [exitFullscreen, isFullscreen, showEventTypePicker, showImpactModal, showReportSummaryModal]);

  useEffect(() => {
    return () => {
      if (fsTimerRef.current !== null) window.clearTimeout(fsTimerRef.current);
      if (fsRafRef.current !== null) window.cancelAnimationFrame(fsRafRef.current);
      if (fsSettleTimerRef.current !== null) window.clearTimeout(fsSettleTimerRef.current);
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div
      ref={placeholderRef}
      className="relative h-[calc(100vh-88px)] min-h-[650px] w-full"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[85] bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ${
          isFullscreen && !nativeFsActiveRef.current ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <section
        ref={arenaSectionRef}
        aria-label="TixFly 3D LEGO Ecosystem Simulator"
        className={`overflow-hidden bg-[#0C4C80] transition-[border-radius,transform] duration-300 ease-out ${
          isFullscreen
            ? nativeFsActiveRef.current
              ? 'relative h-screen w-screen rounded-none border-0 shadow-none'
              : 'fixed inset-0 z-[90] h-[100dvh] w-[100vw] rounded-none border-0 shadow-none'
            : 'relative h-full w-full rounded-[26px] border border-border shadow-[0_24px_60px_-24px_rgba(17,14,38,0.3)]'
        }`}
      >
        {/* Subtle Seamless Fullscreen Transition Veil */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-40 bg-[#0A0820]/35 transition-opacity duration-300 ease-out ${
            fsSettlePulse ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {/* Full-Viewport Interactive 3D WebGL Canvas */}
        <div ref={mountRef} className="h-full w-full" />

      {!webglReady && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface p-8 text-center">
          <Compass className="h-10 w-10 text-brand" />
          <p className="mt-3 text-base font-bold text-ink">
            {isId ? 'Pratinjau 3D Membutuhkan Dukungan WebGL' : '3D Viewport Requires WebGL Support'}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted">
            {isId
              ? 'Anda tetap dapat melihat katalog modul atau langsung membuat event di TixFly Studio.'
              : 'You can still explore the product catalog or create your event directly in TixFly Studio.'}
          </p>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 1: ALL 8 OFFICIAL TIXFLY EVENT CATEGORIES PICKER               */}
      {/* =================================================================== */}
      {showEventTypePicker && (
        <div className="absolute inset-0 z-25 flex items-center justify-center bg-black/74 p-4">
          <div className="max-h-[92%] w-full max-w-5xl overflow-y-auto rounded-[24px] border border-border bg-surface p-6 text-ink shadow-[0_32px_90px_-16px_rgba(0,0,0,0.65)] sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="text-xs font-bold text-brand dark:text-lime">
                  {viewMode === 'map'
                    ? isId
                      ? 'Langkah 1 dari 3 · Pilih Kategori Event'
                      : 'Step 1 of 3 · Choose Event Category'
                    : isId
                      ? 'Ganti Kategori Event · Skenario & Produk Menyesuaikan Langsung'
                      : 'Switch Event Category · Live Telemetry Adapts Automatically'}
                </p>
                <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                  {isId
                    ? 'Mau Simulasi Ekosistem TixFly untuk Event Apa?'
                    : 'Which Event Category Are You Simulating?'}
                </h1>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
                  {isId
                    ? 'Lihat bagaimana seluruh ekosistem TixFly (Ticketing, QR Gate, POSFly, Close-Loop, Gamification, hingga Analytics) bekerja nyata di lapangan dengan angka dampak terukur.'
                    : 'See how the complete TixFly ecosystem runs live in your venue — hover any 3D feature station to inspect visitor purchases, point rewards, and measurable ROI.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEventTypePicker(false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime"
              >
                <span>
                  {viewMode === 'map'
                    ? isId
                      ? 'Lanjut ke Peta Venue'
                      : 'Continue to Venue Map'
                    : isId
                      ? 'Tutup'
                      : 'Close'}
                </span>
                {viewMode === 'map' ? (
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {EVENT_TYPE_LIST.map((ev) => {
                const isSelected = eventType === ev.id;
                const suggestedRegion =
                  JABODETABEK_REGIONS.find((r) => r.biomeId === ev.suggestedBiome)?.areaLabel ?? '';
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => handleSelectEventType(ev.id, viewMode === 'map')}
                    className={`group flex flex-col items-start justify-between rounded-[18px] border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-brand bg-brand/12 ring-1 ring-brand/40'
                        : 'border-border bg-surface2/55 hover:border-brand/60 hover:bg-surface2'
                    }`}
                  >
                    <div className="w-full">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                            isSelected
                              ? 'bg-brand text-white'
                              : 'bg-surface text-muted group-hover:text-brand dark:group-hover:text-lime'
                          }`}
                        >
                          {renderEventTypeIcon(ev.id, 'h-4 w-4')}
                        </span>
                        {isSelected && (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <h2 className="mt-3 text-sm font-extrabold text-ink group-hover:text-brand dark:group-hover:text-lime">
                        {ev.name[langId]}
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                        {ev.tagline[langId]}
                      </p>
                    </div>
                    <div className="mt-3 flex w-full items-center justify-between gap-2 border-t border-border/80 pt-2.5 text-[11px] font-bold">
                      <span className="truncate text-ink/80">{ev.centerpieceLabel[langId]}</span>
                      <span className="shrink-0 text-[10px] font-bold text-brand dark:text-lime">
                        {suggestedRegion}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 2: INTERACTIVE 3D JABODETABEK VENUE MAP (ALL 5 VENUES)         */}
      {/* =================================================================== */}
      {viewMode === 'map' && !showEventTypePicker && (
        <>
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2.5 sm:inset-x-4 sm:top-4">
            <div className="pointer-events-auto rounded-[18px] border border-border bg-surface px-4 py-3 text-ink shadow-[0_14px_36px_-12px_rgba(0,0,0,0.4)]">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-bold text-brand dark:text-lime">
                  {isId ? 'Langkah 2 · Pilih Venue 3D' : 'Step 2 · Choose 3D Venue'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowEventTypePicker(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface2 px-2.5 py-0.5 text-[11px] font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime"
                >
                  {renderEventTypeIcon(eventType, 'h-3 w-3')}
                  <span>{activeEventType.name[langId]}</span>
                  <span className="text-brand dark:text-lime">· {isId ? 'Ganti' : 'Change'}</span>
                </button>
              </div>
              <h1 className="mt-0.5 text-base font-extrabold tracking-tight text-ink sm:text-lg">
                {isId
                  ? 'Pilih Lokasi Venue di Peta Jabodetabek'
                  : 'Select Your Jabodetabek Event Venue'}
              </h1>
              <p className="mt-0.5 text-[11px] text-muted">
                {isId
                  ? 'Klik pin lokasi di peta (atau 2x klik) + tentukan target pengunjung untuk melihat simulasi ekosistem TixFly.'
                  : 'Click a map pin (or double-click) and set crowd size to launch the live TixFly ecosystem simulator.'}
              </p>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label="Toggle audio"
                title={soundEnabled ? (isId ? 'Matikan Audio' : 'Mute Audio') : isId ? 'Nyalakan Audio' : 'Unmute Audio'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-ink shadow-md transition-colors hover:border-brand hover:text-brand dark:hover:text-lime"
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? (isId ? 'Keluar Full Screen' : 'Exit Full Screen') : isId ? 'Mode Full Screen' : 'Full Screen'}
                aria-pressed={isFullscreen}
                title={isFullscreen ? (isId ? 'Keluar Full Screen (Esc)' : 'Exit Full Screen (Esc)') : isId ? 'Layar Penuh' : 'Full Screen'}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition-all ${
                  isFullscreen
                    ? 'border-brand bg-brand text-white hover:bg-brand-hover'
                    : 'border-border bg-surface text-ink hover:border-brand hover:text-brand dark:hover:text-lime'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
            <div className="pointer-events-auto w-full max-w-[1100px] rounded-[22px] border border-border bg-surface p-4 text-ink shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)]">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {JABODETABEK_REGIONS.map((reg) => {
                  const bCfg = BIOMES[reg.biomeId];
                  const active = selectedBiome === reg.biomeId;
                  return (
                    <button
                      key={reg.biomeId}
                      type="button"
                      onClick={() => {
                        setSelectedBiome(reg.biomeId);
                        playProceduralChime(soundEnabled, 'pin');
                      }}
                      className={`flex flex-col items-start rounded-[14px] border p-3 text-left transition-all ${
                        active
                          ? 'border-brand bg-brand/12 ring-1 ring-brand/35'
                          : 'border-border bg-surface2/60 hover:border-brand/55 hover:bg-surface2'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold tracking-wide text-brand dark:text-lime">
                          {reg.areaLabel}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/25"
                          style={{ backgroundColor: `#${reg.pinColor.toString(16).padStart(6, '0')}` }}
                        />
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-xs font-extrabold leading-snug text-ink">
                        {bCfg.name[langId]}
                      </p>
                      <p className="mt-1 line-clamp-1 text-[11px] font-medium text-muted">
                        {bCfg.signalLevel === 'blank'
                          ? isId
                            ? 'Blank Spot Sinyal'
                            : 'No Signal Zone'
                          : bCfg.signalLevel === 'weak'
                            ? isId
                              ? 'Sinyal Padat / Pesisir'
                              : 'Congested Signal'
                            : isId
                              ? 'Wi-Fi Venue Stabil'
                              : 'Strong Venue Wi-Fi'}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <MapPin className="h-3 w-3" aria-hidden="true" />
                      {activeRegionMeta.areaLabel}
                    </span>
                    <span className="text-sm font-extrabold text-ink">{biome.name[langId]}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                      {biome.signalLevel === 'blank' ? (
                        <WifiOff className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
                      ) : biome.signalLevel === 'weak' ? (
                        <SignalLow className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      ) : (
                        <Signal className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                      )}
                      {biome.signalStatus[langId]}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs font-medium text-muted">
                    {isId ? 'Tantangan Venue:' : 'Venue Challenge:'}{' '}
                    <span className="font-bold text-ink">{biome.challenges[0]?.problem[langId]}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="flex items-center gap-1 rounded-full border border-border bg-surface2 px-2.5 py-1">
                    <Users className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                    {CROWD_SCALE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCrowdScale(opt.id)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors ${
                          crowdScale === opt.id ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={enterSelectedArena}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-6 text-xs font-extrabold text-black shadow-md transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0"
                  >
                    <span>
                      {isId ? 'Buka Simulasi Ekosistem 3D' : 'Launch 3D Ecosystem View'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* =================================================================== */}
      {/* STEP 3: LIVE TIXFLY ECOSYSTEM FIELD SIMULATOR HUD                   */}
      {/* =================================================================== */}
      {viewMode === 'arena' && (
        <>
          {/* TOP BAR: Compact Venue Switcher (Left) + Ecosystem vs Manual Switcher & Metrics (Right) */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
            {/* Top Left Control Pill */}
            <div className="pointer-events-auto flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-2 text-ink shadow-md">
              <button
                type="button"
                onClick={returnToJabodetabekMap}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-surface2 px-2.5 text-[11px] font-bold text-ink transition-colors hover:bg-brand hover:text-white whitespace-nowrap shrink-0"
              >
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>{isId ? 'Venue' : 'Venues'}</span>
              </button>

              <span className="max-w-[120px] truncate px-1 text-xs font-extrabold text-ink sm:max-w-[165px]">
                {activeRegionMeta.areaLabel}
              </span>

              <span title={biome.signalStatus[langId]} className="inline-flex shrink-0 items-center">
                {biome.signalLevel === 'blank' ? (
                  <WifiOff className="h-3 w-3 text-red-500" aria-hidden="true" />
                ) : biome.signalLevel === 'weak' ? (
                  <SignalLow className="h-3 w-3 text-amber-500" aria-hidden="true" />
                ) : (
                  <Signal className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                )}
              </span>

              <span className="h-4 w-px bg-border" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setShowEventTypePicker(true)}
                className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-bold text-brand transition-colors hover:bg-brand/12 dark:text-lime whitespace-nowrap shrink-0"
              >
                {renderEventTypeIcon(eventType, 'h-3 w-3')}
                <span className="hidden sm:inline">{activeEventType.shortName[langId]}</span>
                <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTimeOfDay((t) => (t === 'day' ? 'night' : 'day'));
                  playProceduralChime(soundEnabled, 'pin');
                }}
                aria-label="Toggle Day and Night lighting"
                title={timeOfDay === 'night' ? (isId ? 'Malam' : 'Night') : isId ? 'Sore' : 'Sunset'}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors shrink-0 ${
                  timeOfDay === 'night'
                    ? 'bg-brand text-lime'
                    : 'bg-amber-500/15 text-amber-600 hover:bg-amber-500/25 dark:text-amber-300'
                }`}
              >
                {timeOfDay === 'night' ? <Moon className="h-3.5 w-3.5" /> : <Sunset className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Top Center-Right: Before / After Mode Toggle + Measurable Score Pill */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
              <div className="flex h-10 items-center rounded-full border border-border bg-surface p-1 shadow-md">
                <button
                  type="button"
                  onClick={() => {
                    setSimulationMode('tixfly');
                    playProceduralChime(soundEnabled, 'solve');
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    simulationMode === 'tixfly'
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Sparkles className="h-3 w-3 text-lime" aria-hidden="true" />
                  <span>
                    {isId ? `Pakai TixFly (${placedModules.length})` : `TixFly Active (${placedModules.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimulationMode('manual');
                    setHoveredModuleId(null);
                    setPinnedModuleId(null);
                    playProceduralChime(soundEnabled, 'remove');
                  }}
                  className={`inline-flex h-8 items-center rounded-full px-3 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    simulationMode === 'manual'
                      ? 'bg-red-600 text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <span>{isId ? 'Tanpa TixFly' : 'No TixFly'}</span>
                </button>
              </div>

              {/* Measurable Quick Telemetry Dropdown */}
              <div className="relative flex flex-col items-end">
                <button
                  type="button"
                  onClick={() => setShowMetricsPopover((v) => !v)}
                  className="flex h-10 items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 text-ink shadow-md transition-colors hover:border-brand/60 whitespace-nowrap"
                >
                  <Gauge
                    className={`h-3.5 w-3.5 ${
                      simulationMode === 'tixfly' ? 'text-brand dark:text-lime' : 'text-red-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-extrabold tabular-nums text-ink">
                    {ecosystemImpact.gateSecondsPerPax}s/pax
                  </span>
                  <span className="h-4 w-px bg-border" aria-hidden="true" />
                  <span
                    className={`text-xs font-extrabold tabular-nums ${
                      simulationMode === 'tixfly'
                        ? 'text-emerald-600 dark:text-lime'
                        : 'text-red-500'
                    }`}
                  >
                    {ecosystemImpact.overallEfficiencyPct}%
                  </span>
                  <ChevronDown
                    className={`h-3 w-3 text-muted transition-transform ${showMetricsPopover ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {showMetricsPopover && (
                  <div className="mt-2 w-[300px] rounded-[18px] border border-border bg-surface p-4 text-ink shadow-xl">
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <span className="text-xs font-extrabold text-ink">
                        {simulationMode === 'tixfly'
                          ? isId
                            ? 'Dampak Terukur Ekosistem'
                            : 'Measurable Ecosystem Impact'
                          : isId
                            ? 'Kondisi Operasional Manual'
                            : 'Manual Ops Baseline'}
                      </span>
                      <span className="text-[11px] font-bold tabular-nums text-brand dark:text-lime">
                        {targetAttendees.toLocaleString('id-ID')} pax
                      </span>
                    </div>

                    <div className="mt-3 space-y-2.5 text-xs tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">
                          {isId ? 'Omzet F&B & Merch' : 'F&B & Merch GMV'}
                        </span>
                        <span className="font-extrabold text-ink">
                          {formatShortIDR(ecosystemImpact.projectedFnbMerchGross)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">
                          {isId ? 'Kebocoran Dicegah' : 'Leakage Prevented'}
                        </span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatShortIDR(ecosystemImpact.leakagePreventedAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">
                          {isId ? 'Habis Antre Gate' : 'Peak Gate Clear'}
                        </span>
                        <span className="font-extrabold text-ink">
                          {ecosystemImpact.gateClearanceMinutes} {isId ? 'mnt' : 'min'} (
                          {ecosystemImpact.gateSecondsPerPax}s/pax)
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">
                          {isId ? 'Kenaikan Trafik Sponsor' : 'Sponsor Lift'}
                        </span>
                        <span className="font-extrabold text-brand dark:text-lime">
                          +{ecosystemImpact.sponsorLiftPct}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">
                          {isId ? 'Settlement EO' : 'EO Settlement'}
                        </span>
                        <span className="font-extrabold text-ink">
                          {ecosystemImpact.settlementTimeLabel}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMetricsPopover(false);
                        setShowImpactModal(true);
                      }}
                      className="mt-3.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-brand text-xs font-extrabold text-white transition-opacity hover:opacity-90"
                    >
                      <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Bandingkan Before vs After' : 'Compare Before vs After'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Top-Right Executive Summary Report Dashboard Trigger */}
              <button
                type="button"
                onClick={() => {
                  setShowMetricsPopover(false);
                  setShowReportSummaryModal(true);
                  playProceduralChime(soundEnabled, 'pin');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand/60 bg-brand px-3.5 text-xs font-extrabold text-white shadow-md transition-opacity hover:opacity-95 whitespace-nowrap"
              >
                <FileBarChart2 className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                <span>{isId ? 'Rekap Report' : 'Report Summary'}</span>
              </button>

              {/* Seamless Fullscreen Toggle */}
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? (isId ? 'Keluar Full Screen' : 'Exit Full Screen') : isId ? 'Mode Full Screen' : 'Full Screen'}
                aria-pressed={isFullscreen}
                title={isFullscreen ? (isId ? 'Keluar Full Screen (Esc)' : 'Exit Full Screen (Esc)') : isId ? 'Layar Penuh' : 'Full Screen'}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition-all shrink-0 ${
                  isFullscreen
                    ? 'border-lime/70 bg-brand text-lime hover:opacity-95'
                    : 'border-border bg-surface text-ink hover:border-brand hover:text-brand dark:hover:text-lime'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* HELPFUL GUIDANCE CHIP WHEN NO STATION HOVERED YET */}
          {simulationMode === 'tixfly' && !inspectedModuleId && showHintBanner && (
            <div className="pointer-events-none absolute left-1/2 top-[62px] z-10 -translate-x-1/2">
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-brand/45 bg-surface px-4 py-1.5 text-xs font-bold text-ink shadow-md">
                <Eye className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Arahkan kursor (hover) atau klik bangunan 3D untuk melihat cara kerja & transaksi pengunjung di lapangan'
                    : 'Hover or click any 3D LEGO station to inspect live visitor transactions & field impact'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowHintBanner(false)}
                  aria-label="Dismiss tip"
                  className="text-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* MANUAL MODE COMPARISON BANNER WHEN TOGGLED OFF */}
          {simulationMode === 'manual' && (
            <div className="pointer-events-none absolute left-1/2 top-[62px] z-10 -translate-x-1/2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-full border border-red-500/45 bg-surface px-4 py-1.5 text-xs font-bold text-ink shadow-lg">
                <span className="text-red-600 dark:text-red-400">
                  {isId
                    ? `Mode Tanpa TixFly: Gate 18 dtk/orang (${ecosystemImpact.gateClearanceMinutes} mnt antri), potensi bocor ${formatShortIDR(manualBaseline.projectedFnbMerchGross * 0.1)}, rekap H+5`
                    : `No TixFly Mode: 18s/guest entry (${ecosystemImpact.gateClearanceMinutes}m queue), higher cash leak, H+5 manual recon`}
                </span>
                <button
                  type="button"
                  onClick={() => setSimulationMode('tixfly')}
                  className="rounded-full bg-lime px-3 py-0.5 text-[11px] font-extrabold text-black"
                >
                  {isId ? 'Aktifkan Ekosistem' : 'Enable TixFly'}
                </button>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* FLOATING 3D-TRACKED FIELD-CASE POPUP DIRECTLY ABOVE BOOTH!        */}
          {/* ================================================================= */}
          {inspectedFieldCase && inspectedModuleMeta && activeFieldRecord && (
            <div
              ref={popupCardRef}
              onPointerEnter={() => {
                pointerInsidePopupRef.current = true;
              }}
              onPointerLeave={() => {
                pointerInsidePopupRef.current = false;
                if (!pinnedModuleId) {
                  setHoveredModuleId(null);
                }
              }}
              style={{ top: 0, left: 0 }}
              className="absolute z-20 w-[min(336px,calc(100%-24px))] rounded-[18px] border border-brand/55 bg-surface p-3 text-ink shadow-[0_22px_54px_-12px_rgba(0,0,0,0.68)] transition-[opacity] duration-150"
            >
              {/* Downward Pointer Caret Anchoring Popup to Top of 3D Booth */}
              <div
                ref={popupArrowRef}
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b border-r border-brand/55 bg-surface transition-opacity duration-150"
              />

              {/* Popup Header: Product Name + Delta Metric Pill + Pin/Close */}
              <div className="flex items-start justify-between gap-2 border-b border-border pb-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: inspectedModuleMeta.accentHex }}
                    />
                    <span className="text-[10px] font-bold text-muted">
                      {inspectedModuleMeta.categoryLabel[langId]}
                    </span>
                    <span className="rounded-full bg-lime/20 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-700 dark:text-lime">
                      {inspectedFieldCase.deltaBadge}
                    </span>
                  </div>
                  <h2 className="mt-0.5 truncate text-sm font-extrabold text-ink">
                    {inspectedModuleMeta.name}
                  </h2>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedModuleId((prev) =>
                        prev === inspectedModuleMeta.id ? null : inspectedModuleMeta.id,
                      )
                    }
                    title={
                      pinnedModuleId === inspectedModuleMeta.id
                        ? isId
                          ? 'Lepas Pin'
                          : 'Unpin'
                        : isId
                          ? 'Pin Popup agar tetap terbuka'
                          : 'Pin Popup'
                    }
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                      pinnedModuleId === inspectedModuleMeta.id
                        ? 'border-brand bg-brand text-white'
                        : 'border-border bg-surface2 text-muted hover:text-ink'
                    }`}
                  >
                    <Pin className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      pointerInsidePopupRef.current = false;
                      setPinnedModuleId(null);
                      setHoveredModuleId(null);
                    }}
                    aria-label="Close station inspector"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-ink"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Plain-English Function at the Venue */}
              <p className="mt-1.5 text-[11px] font-bold leading-snug text-ink">
                {inspectedFieldCase.fieldFunctionHeadline}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-muted">
                {inspectedFieldCase.realCaseNarrative}
              </p>

              {/* LIVE VISITOR ACTIVITY CARD (Purchases, Items, Points Collected!) */}
              <div className="mt-2 rounded-xl border border-border bg-surface2/80 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                    {isId ? 'Aktivitas Pengunjung di Booth' : 'Live Booth Activity'}
                  </span>
                  <div className="flex items-center gap-1">
                    {inspectedFieldCase.records.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setLiveRecordIndex(
                              (idx) =>
                                (idx - 1 + inspectedFieldCase.records.length) %
                                inspectedFieldCase.records.length,
                            )
                          }
                          aria-label="Previous visitor log"
                          className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface text-muted hover:text-ink"
                        >
                          <ChevronLeft className="h-2.5 w-2.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFeedPaused((p) => !p)}
                          aria-label={feedPaused ? 'Resume feed' : 'Pause feed'}
                          className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface text-muted hover:text-ink"
                        >
                          {feedPaused ? (
                            <Play className="h-2 w-2" />
                          ) : (
                            <Pause className="h-2 w-2" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLiveRecordIndex(
                              (idx) => (idx + 1) % inspectedFieldCase.records.length,
                            )
                          }
                          aria-label="Next visitor log"
                          className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-surface text-muted hover:text-ink"
                        >
                          <ChevronRight className="h-2.5 w-2.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Visitor Name + Pass + Timestamp */}
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-extrabold text-ink">
                      {activeFieldRecord.visitorName}
                    </p>
                    <p className="truncate text-[9.5px] font-semibold text-muted">
                      {activeFieldRecord.visitorBadge} · {activeFieldRecord.actionSummary}
                    </p>
                  </div>
                  <span className="shrink-0 text-[9.5px] font-semibold text-muted">
                    {activeFieldRecord.timeAgo}
                  </span>
                </div>

                {/* Itemized Purchases / Actions */}
                <ul className="mt-1.5 space-y-0.5 border-t border-border/70 pt-1.5">
                  {activeFieldRecord.lineItems.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1 text-[10.5px] text-ink/90">
                      <CheckCircle2
                        className="mt-0.5 h-2.5 w-2.5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Metric Value + Loyalty Points Collected */}
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg bg-surface px-2 py-1.5 tabular-nums">
                  <div>
                    <p className="text-[9px] font-semibold text-muted">
                      {activeFieldRecord.metricLabel}
                    </p>
                    <p className="text-[11px] font-extrabold text-ink">
                      {activeFieldRecord.metricValue}
                    </p>
                  </div>
                  <div className="text-right">
                    {activeFieldRecord.pointsEarned > 0 ? (
                      <p className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600 dark:text-lime">
                        <Coins className="h-2.5 w-2.5" aria-hidden="true" />+
                        {activeFieldRecord.pointsEarned} pts
                      </p>
                    ) : (
                      <p className="inline-flex items-center gap-1 text-[11px] font-extrabold text-brand dark:text-lime">
                        <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                        Verified
                      </p>
                    )}
                    <p className="text-[9px] font-semibold text-muted">
                      {activeFieldRecord.pointsBalanceLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* Compact Before vs After Impact Strip */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="rounded-lg border border-border bg-surface2/45 px-2 py-1">
                  <p className="truncate text-[9px] font-semibold text-muted">
                    {inspectedFieldCase.beforeLabel}
                  </p>
                  <p className="truncate font-bold text-red-500">{inspectedFieldCase.beforeValue}</p>
                </div>
                <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/8 px-2 py-1">
                  <p className="truncate text-[9px] font-semibold text-muted">
                    {inspectedFieldCase.afterLabel}
                  </p>
                  <p className="truncate font-bold text-emerald-600 dark:text-emerald-400">
                    {inspectedFieldCase.afterValue}
                  </p>
                </div>
              </div>

              {/* Dashboard Sync Note + Product Detail / Focus Booth */}
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-1.5">
                <Link
                  to={`/products/${inspectedModuleMeta.productSlug}`}
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold text-brand hover:underline dark:text-lime"
                >
                  <span>{isId ? 'Detail Produk' : 'Product Spec'}</span>
                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => focusCameraOnZone(inspectedModuleMeta.id)}
                  className="inline-flex h-6 items-center gap-1 rounded-full border border-border bg-surface2 px-2 text-[10px] font-bold text-ink hover:border-brand"
                >
                  <Eye className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{isId ? 'Zoom Booth' : 'Focus Booth'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* BOTTOM ECOSYSTEM EXPLORER DOCK (COLLAPSIBLE!)                    */}
          {/* ================================================================= */}
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              controlsCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
            }`}
          >
            <button
              type="button"
              onClick={() => setControlsCollapsed((v) => !v)}
              aria-label={controlsCollapsed ? 'Show ecosystem dock' : 'Hide ecosystem dock'}
              className="pointer-events-auto mb-1.5 inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-[11px] font-bold text-ink shadow-md hover:border-brand"
            >
              {controlsCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {controlsCollapsed
                  ? isId
                    ? `Ekosistem TixFly (${placedModules.length}/${availableModuleIds.length} Fitur)`
                    : `TixFly Ecosystem (${placedModules.length}/${availableModuleIds.length} Features)`
                  : isId
                    ? 'Sembunyikan Panel Fitur'
                    : 'Minimize Controls'}
              </span>
            </button>

            <div className="pointer-events-auto w-full max-w-[1060px] rounded-[20px] border border-border bg-surface p-3 text-ink shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)]">
              {/* Row 1: Category tabs + presets + utilities + Measurable Impact CTA */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {MODULE_CATEGORY_TABS.map((tab) => {
                    const tabMods = availableModules.filter((m) => m.tab === tab.id);
                    const activeInTab = tabMods.filter((m) => placedModules.includes(m.id)).length;
                    const active = activeModuleTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveModuleTab(tab.id)}
                        className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-brand text-white'
                            : 'text-muted hover:bg-surface2 hover:text-ink'
                        }`}
                      >
                        <span>{tab.label[langId]}</span>
                        <span className={`text-[10px] tabular-nums ${active ? 'text-lime' : 'opacity-70'}`}>
                          {activeInTab}/{tabMods.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={
                      placedModules.length === availableModuleIds.length
                        ? applyCategoryPriorityModules
                        : applyAllEcosystem
                    }
                    className="inline-flex h-7 items-center rounded-full border border-border bg-surface2 px-2.5 text-[10px] font-bold text-ink hover:border-brand whitespace-nowrap"
                  >
                    {placedModules.length === availableModuleIds.length
                      ? isId
                        ? 'Filter Prioritas'
                        : 'Priority Only'
                      : isId
                        ? `Aktifkan Semua (${availableModuleIds.length})`
                        : `Enable All (${availableModuleIds.length})`}
                  </button>

                  <button
                    type="button"
                    onClick={() => setWalkMode((v) => !v)}
                    title={walkMode ? 'Exit Walk Mode' : 'First-Person Walk (WASD)'}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                      walkMode
                        ? 'border-brand bg-brand text-white'
                        : 'border-border bg-surface2 text-muted hover:text-ink'
                    }`}
                  >
                    <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((v) => !v)}
                    aria-label="Toggle audio"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-ink"
                  >
                    {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={resetCameraToIso}
                    aria-label="Reset camera view"
                    title={isId ? 'Reset Kamera' : 'Reset Camera'}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-brand"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowImpactModal(true)}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full bg-lime px-3.5 text-[11px] font-extrabold text-black shadow-sm transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0"
                  >
                    <BarChart3 className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Dampak Terukur' : 'Impact Report'}</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Hoverable & Clickable Feature Chips (Hover = Field Preview, Click = Pin & Zoom, Check = Include/Exclude) */}
              <div
                className={`mt-2 grid gap-1.5 ${
                  modulesInActiveTab.length === 5
                    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                    : modulesInActiveTab.length === 4
                      ? 'grid-cols-2 lg:grid-cols-4'
                      : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {modulesInActiveTab.map((mod) => {
                  const isPlaced = placedModules.includes(mod.id);
                  const isInspected = inspectedModuleId === mod.id;

                  return (
                    <div
                      key={mod.id}
                      onMouseEnter={() => {
                        if (isPlaced && simulationMode === 'tixfly' && !pinnedModuleId) {
                          setHoveredModuleId(mod.id);
                        }
                      }}
                      onMouseLeave={() => {
                        if (!pinnedModuleId && hoveredModuleId === mod.id && !pointerInsidePopupRef.current) {
                          setHoveredModuleId(null);
                        }
                      }}
                      className={`flex h-9 items-center justify-between gap-1.5 rounded-xl border px-2.5 transition-all ${
                        isInspected
                          ? 'border-lime bg-brand/16 ring-1 ring-lime/60'
                          : isPlaced
                            ? 'border-brand/60 bg-brand/10 hover:border-brand'
                            : 'border-border bg-surface2/45 opacity-60 hover:opacity-90'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!isPlaced) {
                            toggleModuleInEcosystem(mod.id);
                          }
                          setSimulationMode('tixfly');
                          setPinnedModuleId(mod.id);
                          focusCameraOnZone(mod.id);
                          playProceduralChime(soundEnabled, 'pin');
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: mod.accentHex }}
                        />
                        <span className="truncate text-[11px] font-extrabold text-ink">
                          {mod.shortName}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleModuleInEcosystem(mod.id)}
                        aria-label={isPlaced ? `Disable ${mod.shortName}` : `Enable ${mod.shortName}`}
                        title={
                          isPlaced
                            ? isId
                              ? 'Aktif di simulasi (klik untuk matikan)'
                              : 'Active in simulation (click to disable)'
                            : isId
                              ? 'Nonaktif (klik untuk aktifkan)'
                              : 'Inactive (click to enable)'
                        }
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isPlaced
                            ? 'border-brand bg-brand text-white'
                            : 'border-border bg-surface text-muted hover:border-brand'
                        }`}
                      >
                        {isPlaced ? <Check className="h-3 w-3" aria-hidden="true" /> : <span className="text-[10px] font-bold">+</span>}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* =================================================================== */}
      {/* MEASURABLE ECOSYSTEM IMPACT REPORT MODAL (BEFORE VS WITH TIXFLY)    */}
      {/* =================================================================== */}
      {showImpactModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#120D29]/78 p-4">
          <div className="max-h-[92%] w-full max-w-3xl overflow-y-auto rounded-[24px] border border-border bg-surface p-6 text-ink shadow-[0_32px_80px_-16px_rgba(0,0,0,0.55)] sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-lime">
                  <Award className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold text-brand dark:text-lime">
                    {activeRegionMeta.areaLabel} · {activeEventType.name[langId]} ·{' '}
                    {targetAttendees.toLocaleString('id-ID')} {isId ? 'Pengunjung' : 'Attendees'}
                  </p>
                  <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                    {isId
                      ? 'Laporan Dampak Terukur Ekosistem TixFly'
                      : 'Measurable TixFly Ecosystem Impact Report'}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImpactModal(false)}
                aria-label="Close impact report"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 4 Quantitative KPI Cards */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-[16px] border border-border bg-surface2/55 p-3.5">
                <p className="text-[11px] font-semibold text-muted">
                  {isId ? 'Proyeksi Omzet F&B+Merch' : 'Projected F&B+Merch'}
                </p>
                <p className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  {formatShortIDR(ecosystemImpact.projectedFnbMerchGross)}
                </p>
                <p className="text-[10px] font-bold text-emerald-500">
                  +{formatShortIDR(ecosystemImpact.cashlessUpliftAmount)} cashless lift
                </p>
              </div>
              <div className="rounded-[16px] border border-border bg-surface2/55 p-3.5">
                <p className="text-[11px] font-semibold text-muted">
                  {isId ? 'Kebocoran Dicegah' : 'Leakage Saved'}
                </p>
                <p className="mt-1 text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatShortIDR(ecosystemImpact.leakagePreventedAmount)}
                </p>
                <p className="text-[10px] font-bold text-muted">
                  {isId ? 'Dari calo & bocor kasir' : 'From scalpers & POS leaks'}
                </p>
              </div>
              <div className="rounded-[16px] border border-border bg-surface2/55 p-3.5">
                <p className="text-[11px] font-semibold text-muted">
                  {isId ? 'Kecepatan Gate' : 'Gate Throughput'}
                </p>
                <p className="mt-1 text-lg font-extrabold text-brand tabular-nums dark:text-lime">
                  {ecosystemImpact.gateSecondsPerPax} {isId ? 'dtk/org' : 's/pax'}
                </p>
                <p className="text-[10px] font-bold text-muted">
                  {isId
                    ? `vs ${manualBaseline.gateSecondsPerPax} dtk manual`
                    : `vs ${manualBaseline.gateSecondsPerPax}s manual`}
                </p>
              </div>
              <div className="rounded-[16px] border border-border bg-surface2/55 p-3.5">
                <p className="text-[11px] font-semibold text-muted">
                  {isId ? 'Trafik Sponsor & Settlement' : 'Sponsor & Recon'}
                </p>
                <p className="mt-1 text-lg font-extrabold text-ink tabular-nums">
                  +{ecosystemImpact.sponsorLiftPct}%
                </p>
                <p className="text-[10px] font-bold text-brand dark:text-lime">
                  {ecosystemImpact.settlementTimeLabel}
                </p>
              </div>
            </div>

            {/* Structured Before vs With TixFly Matrix */}
            <div className="mt-5 rounded-[18px] border border-border bg-surface2/45 p-4">
              <h3 className="flex items-center gap-2 text-xs font-extrabold text-ink">
                <TrendingUp className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                <span>
                  {isId
                    ? `Perbandingan Terukur: Tanpa TixFly vs ${placedModules.length} Modul TixFly`
                    : `Measurable Comparison: Manual Ops vs ${placedModules.length} TixFly Products`}
                </span>
              </h3>

              <div className="mt-3 divide-y divide-border text-xs">
                {[
                  {
                    metric: isId ? 'Waktu Antre Puncak di Gate' : 'Peak Gate Clearance',
                    before: `${manualBaseline.gateClearanceMinutes} ${isId ? 'menit antre' : 'min queue'} (${manualBaseline.gateSecondsPerPax}s/pax)`,
                    after: `${ecosystemImpact.gateClearanceMinutes} ${isId ? 'menit lancar' : 'min smooth'} (${ecosystemImpact.gateSecondsPerPax}s/pax)`,
                  },
                  {
                    metric: isId ? 'Belanja Pengunjung (POSFly + Close-Loop)' : 'Visitor Cashless Spend',
                    before: `${formatShortIDR(manualBaseline.projectedFnbMerchGross)} (${isId ? 'rawan selisih kas' : 'cash errors'})`,
                    after: `${formatShortIDR(ecosystemImpact.projectedFnbMerchGross)} (+${formatShortIDR(ecosystemImpact.cashlessUpliftAmount)})`,
                  },
                  {
                    metric: isId ? 'Keamanan Tiket & Kebocoran Tenant' : 'Fraud & Tenant Leakage',
                    before: isId ? 'Potensi kebocoran 10–14%' : '10–14% revenue leakage risk',
                    after: isId
                      ? `Hemat ${formatShortIDR(ecosystemImpact.leakagePreventedAmount)}`
                      : `${formatShortIDR(ecosystemImpact.leakagePreventedAmount)} protected`,
                  },
                  {
                    metric: isId ? 'Kunjungan Booth Sponsor & Earned Media' : 'Sponsor Visits & Sharing',
                    before: isId ? '18% pasif, tanpa atribusi jelas' : '18% passive, unmeasured',
                    after: `+${ecosystemImpact.sponsorLiftPct}% ${isId ? 'trafik booth & foto AI' : 'booth & AI photo lift'}`,
                  },
                  {
                    metric: isId ? 'Tutup Buku & Laporan ke EO' : 'Settlement & Reporting',
                    before: isId ? 'H+5 rekap Excel manual' : 'H+5 manual spreadsheets',
                    after: ecosystemImpact.settlementTimeLabel,
                  },
                ].map((row) => (
                  <div key={row.metric} className="grid grid-cols-1 gap-1.5 py-2.5 sm:grid-cols-3 sm:items-center">
                    <span className="font-bold text-ink">{row.metric}</span>
                    <span className="text-red-500 tabular-nums">{row.before}</span>
                    <span className="font-extrabold text-emerald-600 tabular-nums dark:text-lime">
                      {row.after}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="text-xs text-muted">
                {isId
                  ? `Menggunakan ${placedModules.length} produk TixFly · Add-on dapat dipotong dari revenue event.`
                  : `Configured with ${placedModules.length} TixFly products · Add-ons can deduct from event revenue.`}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImpactModal(false)}
                  className="inline-flex h-10 items-center rounded-full border border-border bg-surface2 px-4 text-xs font-extrabold text-ink hover:border-brand"
                >
                  {isId ? 'Kembali ke 3D' : 'Back to 3D'}
                </button>
                <button
                  type="button"
                  onClick={handleProceedToCreateEvent}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-6 text-xs font-extrabold text-black shadow-md transition-transform hover:scale-[1.02]"
                >
                  <span>{isId ? 'Buat Event dengan Setup Ini' : 'Create Event with This Setup'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Executive Summary Report Dashboard Modal (All Features Recap) */}
      <EventWorldReportModal
        open={showReportSummaryModal}
        onClose={() => setShowReportSummaryModal(false)}
        biomeId={selectedBiome}
        eventType={eventType}
        crowdScale={crowdScale}
        placedModules={placedModules}
        simulationMode={simulationMode}
        ecosystemImpact={ecosystemImpact}
        manualBaseline={manualBaseline}
        langId={langId}
        onInspectModuleIn3D={(modId) => {
          setSimulationMode('tixfly');
          if (!placedModules.includes(modId)) {
            setPlacedModules((prev) => [...prev, modId]);
          }
          setPinnedModuleId(modId);
          focusCameraOnZone(modId);
        }}
        onLaunchCreateEvent={handleProceedToCreateEvent}
      />
      </section>
    </div>
  );
}
