import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazyWithRetry';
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
  Crosshair,
  ExternalLink,
  Eye,
  FerrisWheel,
  FileBarChart2,
  Flame,
  Footprints,
  Gamepad2,
  LayoutGrid,
  Lock,
  LogIn,
  MapPin,
  Maximize2,
  Megaphone,
  Mic2,
  Minimize2,
  Moon,
  Music,
  Orbit,
  Pause,
  Pin,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Signal,
  SignalLow,
  Sparkles,
  Store,
  Sunset,
  Ticket,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { useCreateEventModal } from './CreateEventModal';
import { useAuthModal } from './LoginModal';
import { GameControllerHud, GamepadLegendPopover } from './GameControllerHud';
import { playCelebrationFanfare, spawnConfettiBurst } from '../lib/celebration';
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
import { createResourceTracker, type ObstacleBox } from './legoBrickPrimitives';
import { createVoxelSkyDome, updateProceduralMappingTime } from './proceduralVoxelMapping';
import { createSsaoPipeline, type SsaoPipeline } from './ssaoPostProcess';
import { useLiveEventAuth } from './LiveEventAuthContext';
import { FNB_TENANTS, type FnbTenantSpec } from './legoVenueSurroundings';
import {
  createFreshGatePass,
  createOrGetGatePass,
  getLiveEventTicketCode,
  recordLiveEventPoints,
  subscribeGatePass,
  type GatePassDoc,
} from '../lib/liveEventStore';

const EventWorldReportModal = lazyWithRetry(() =>
  import('./EventWorldReportModal').then((m) => ({ default: m.EventWorldReportModal })),
);
const LiveBoothMiniGameModal = lazyWithRetry(() =>
  import('./LiveBoothMiniGameModal').then((m) => ({ default: m.LiveBoothMiniGameModal })),
);
const MyTicketModal = lazyWithRetry(() =>
  import('./LiveBoothMiniGameModal').then((m) => ({ default: m.MyTicketModal })),
);
const LiveLeaderboardDrawer = lazyWithRetry(() =>
  import('./LiveLeaderboardDrawer').then((m) => ({ default: m.LiveLeaderboardDrawer })),
);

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
    // Only outer arch piers + flanking umbul-umbul and 2 widened center turnstiles collide -> 3 wide open walkthrough lanes!
    pushRotatedBox(plot.x, plot.z, plot.yaw, -4.27, 0.2, 1.05, 2.2, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, 4.27, 0.2, 1.05, 2.2, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, -1.32, 0, 0.14, 0.44, out);
    pushRotatedBox(plot.x, plot.z, plot.yaw, 1.32, 0, 0.14, 0.44, out);
  } else if (modId === 'multipleGates') {
    // Twin Left (local z=0) & Right (local z=41.6) widened road-end gates: 3 passable lanes each!
    [0, 41.6].forEach((zOff) => {
      pushRotatedBox(plot.x, plot.z, plot.yaw, -3.45, zOff + 0.2, 0.54, 0.92, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, 3.45, zOff + 0.2, 0.54, 0.92, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, -1.22, zOff, 0.14, 0.42, out);
      pushRotatedBox(plot.x, plot.z, plot.yaw, 1.22, zOff, 0.14, 0.42, out);
    });
  } else if (modId === 'seatmap') {
    pushRotatedBox(plot.x, plot.z, plot.yaw, 0, 0, 3.35, 1.95, out);
  } else {
    pushRotatedBox(plot.x, plot.z, plot.yaw, 0, 0, 1.45, 1.25, out);
  }
}

interface NormalizedGamepadState {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  l2: number;
  r2: number;
  l1: boolean;
  r1: boolean;
  cross: boolean;
  circle: boolean;
  square: boolean;
  triangle: boolean;
  l3: boolean;
  r3: boolean;
  options: boolean;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
}

function parseDualSenseGamepad(pad: Gamepad): NormalizedGamepadState {
  const deadzone = (v: number) =>
    Math.abs(v) < 0.13 ? 0 : (v - Math.sign(v) * 0.13) / 0.87;
  const isRawDualSenseHid = pad.mapping !== 'standard' && pad.axes.length >= 6;

  const lx = deadzone(pad.axes[0] ?? 0);
  const ly = deadzone(pad.axes[1] ?? 0);
  const rx = deadzone(pad.axes[2] ?? 0);
  const ry = deadzone(isRawDualSenseHid ? (pad.axes[5] ?? 0) : (pad.axes[3] ?? 0));

  let l2 = pad.buttons[6]?.value ?? 0;
  let r2 = pad.buttons[7]?.value ?? 0;
  if (isRawDualSenseHid) {
    // On raw DualSense HID, axes[3] & axes[4] carry analog triggers in [-1, 1] when buttons[6/7] act digital
    if (l2 === 0 && typeof pad.axes[3] === 'number') {
      l2 = Math.max(0, Math.min(1, (pad.axes[3] + 1) * 0.5));
    }
    if (r2 === 0 && typeof pad.axes[4] === 'number') {
      r2 = Math.max(0, Math.min(1, (pad.axes[4] + 1) * 0.5));
    }
  }

  let dpadUp = Boolean(pad.buttons[12]?.pressed);
  let dpadDown = Boolean(pad.buttons[13]?.pressed);
  let dpadLeft = Boolean(pad.buttons[14]?.pressed);
  let dpadRight = Boolean(pad.buttons[15]?.pressed);

  // Raw HID D-Pad HAT switch in axes[9] (neutral is ~ +1.2857, active is [-1.0 .. +1.0])
  if (pad.mapping !== 'standard' && pad.axes.length >= 10) {
    const hat = pad.axes[9];
    if (hat <= 1.05 && hat >= -1.05) {
      if ((hat >= -1.05 && hat <= -0.6) || (hat >= 0.85 && hat <= 1.05)) dpadUp = true;
      if (hat >= -0.82 && hat <= -0.05) dpadRight = true;
      if (hat >= -0.22 && hat <= 0.52) dpadDown = true;
      if (hat >= 0.34 && hat <= 1.05) dpadLeft = true;
    }
  }

  // Raw DualSense HID shifts face buttons: 0=Square, 1=Cross, 2=Circle, 3=Triangle
  const cross = Boolean((isRawDualSenseHid ? pad.buttons[1] : pad.buttons[0])?.pressed);
  const circle = Boolean((isRawDualSenseHid ? pad.buttons[2] : pad.buttons[1])?.pressed);
  const square = Boolean((isRawDualSenseHid ? pad.buttons[0] : pad.buttons[2])?.pressed);
  const triangle = Boolean(pad.buttons[3]?.pressed);

  return {
    lx,
    ly,
    rx,
    ry,
    l2,
    r2,
    l1: Boolean(pad.buttons[4]?.pressed),
    r1: Boolean(pad.buttons[5]?.pressed),
    cross,
    circle,
    square,
    triangle,
    l3: Boolean(pad.buttons[10]?.pressed),
    r3: Boolean(pad.buttons[11]?.pressed),
    options: Boolean(pad.buttons[9]?.pressed),
    dpadUp,
    dpadDown,
    dpadLeft,
    dpadRight,
  };
}

function createCinematicDroneCurves() {
  // Silky sweeping orbital spiral with wide turning radii and gentle elevation waves (zero tight bends or sudden dips)
  const posPoints = [
    new THREE.Vector3(21.5, 14.8, 21.5),  // 0: South-East golden establishing wide
    new THREE.Vector3(11.5, 10.6, 23.5),  // 1: Gentle descent toward South approach
    new THREE.Vector3(0.0, 8.2, 22.0),    // 2: Sweeping pass over South Gate arch
    new THREE.Vector3(-10.8, 7.2, 16.0),  // 3: Low West F&B boulevard glide
    new THREE.Vector3(-16.0, 7.6, 4.5),   // 4: Wide arc past West booths & courtyard
    new THREE.Vector3(-15.5, 9.4, -7.5),  // 5: Smooth ascent toward Stage Left wing
    new THREE.Vector3(-6.8, 11.4, -15.2), // 6: Elevated crane sweep behind Stage Left
    new THREE.Vector3(5.2, 11.2, -15.5),  // 7: Main Stage panorama pan
    new THREE.Vector3(15.0, 9.2, -7.5),   // 8: Smooth descending arc along East Stage
    new THREE.Vector3(16.5, 7.6, 4.8),    // 9: East F&B & Sponsor low glide
    new THREE.Vector3(17.8, 10.0, 15.8),  // 10: Graceful lift out of South-East plaza
    new THREE.Vector3(24.5, 15.2, 11.0),  // 11: Wide 360deg halo orbit SE
    new THREE.Vector3(24.0, 18.8, -10.5), // 12: High NE aerial panorama
    new THREE.Vector3(0.0, 20.6, -24.0),  // 13: North skyline pinnacle
    new THREE.Vector3(-23.5, 18.4, -10.0),// 14: High NW golden sunset arc
    new THREE.Vector3(-22.0, 15.6, 13.5), // 15: SW courtyard reveal
    new THREE.Vector3(-3.5, 15.0, 23.5),  // 16: Seamless reconnect to SE start
  ];

  // Smooth central focal trajectory so camera never whips left/right suddenly
  const lookPoints = [
    new THREE.Vector3(0.0, 2.6, 1.0),     // 0: Center courtyard anchor
    new THREE.Vector3(-0.8, 2.5, 3.5),    // 1: South Gate entry
    new THREE.Vector3(-1.5, 2.5, 4.5),    // 2: Plaza center
    new THREE.Vector3(-2.5, 2.6, 1.5),    // 3: West F&B & courtyard
    new THREE.Vector3(-2.0, 2.8, -2.5),   // 4: Lead toward Stage
    new THREE.Vector3(0.0, 3.2, -4.5),    // 5: Stage focal zone
    new THREE.Vector3(0.8, 3.1, -4.0),    // 6: Main Stage & audience
    new THREE.Vector3(1.5, 3.0, -3.5),    // 7: Stage Right sweep
    new THREE.Vector3(1.8, 2.7, -1.0),    // 8: East courtyard
    new THREE.Vector3(1.5, 2.5, 2.0),     // 9: East booths & plaza
    new THREE.Vector3(0.5, 2.6, 1.5),     // 10: Rising view of South plaza
    new THREE.Vector3(0.0, 2.8, -0.5),    // 11: Full venue center
    new THREE.Vector3(0.0, 3.0, -1.5),    // 12: Stage & venue silhouette
    new THREE.Vector3(0.0, 3.0, -1.0),    // 13: Whole island overview
    new THREE.Vector3(0.0, 2.8, 0.0),     // 14: Sunset overview
    new THREE.Vector3(0.0, 2.7, 1.0),     // 15: Courtyard glow
    new THREE.Vector3(0.0, 2.6, 1.2),     // 16: Reconnect smoothly to anchor
  ];

  const posCurve = new THREE.CatmullRomCurve3(posPoints, true, 'centripetal', 0.5);
  const lookCurve = new THREE.CatmullRomCurve3(lookPoints, true, 'centripetal', 0.5);
  return { posCurve, lookCurve };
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
  const [controlsCollapsed, setControlsCollapsed] = useState(true);
  const [navMode, setNavMode] = useState<'orbit' | 'walk' | 'drone'>('orbit');
  const walkMode = navMode === 'walk';
  const droneMode = navMode === 'drone';
  const [droneAutoPlay, setDroneAutoPlay] = useState(false);
  const [showOnScreenSticks, setShowOnScreenSticks] = useState(true);
  const [showGamepadLegend, setShowGamepadLegend] = useState(false);
  const [gamepadBlockedReason, setGamepadBlockedReason] = useState<string | null>(null);
  const [gamepadInfo, setGamepadInfo] = useState<{ connected: boolean; name: string | null }>({
    connected: false,
    name: null,
  });
  const connectedGamepadIdRef = useRef<string | null>(null);
  const droneAltSpanRef = useRef<HTMLSpanElement | null>(null);
  const droneSpeedSpanRef = useRef<HTMLSpanElement | null>(null);
  const droneHorizonRef = useRef<HTMLDivElement | null>(null);

  const [sceneLoading, setSceneLoading] = useState<{
    active: boolean;
    progress: number;
    title: string;
    subtitle: string;
  }>(() => ({
    active: true,
    progress: 14,
    title: isId ? 'Menyiapkan simulator 3D' : 'Preparing 3D simulator',
    subtitle: isId ? 'Menginisialisasi dunia & pencahayaan…' : 'Initializing 3D world & lighting…',
  }));
  const loadingArenaRef = useRef(false);
  const initialMapBuiltRef = useRef(false);
  const isSoftwareGlRef = useRef(false);
  const launchArenaRef = useRef<
    (targetBiome: BiomeId, targetEventType: EventTypeId, language: 'en' | 'id', resetModules?: boolean) => void
  >(() => {});

  // Interactive 3D Station Field-Case Inspection State
  const [hoveredModuleId, setHoveredModuleId] = useState<GameModuleId | null>(null);
  const [pinnedModuleId, setPinnedModuleId] = useState<GameModuleId | null>(null);
  const [feedPaused, setFeedPaused] = useState(false);
  const [liveRecordIndex, setLiveRecordIndex] = useState(0);
  const [showImpactModal, setShowImpactModal] = useState(false);
  const [showReportSummaryModal, setShowReportSummaryModal] = useState(false);
  const [nearbyModuleId, setNearbyModuleId] = useState<GameModuleId | null>(null);
  const [nearbyFnbTenant, setNearbyFnbTenant] = useState<FnbTenantSpec | null>(null);
  const [liveGameModuleId, setLiveGameModuleId] = useState<GameModuleId | null>(null);
  const [activeFnbTenant, setActiveFnbTenant] = useState<FnbTenantSpec | null>(null);
  const [showMyTicketModal, setShowMyTicketModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gatePass, setGatePass] = useState<GatePassDoc | null>(null);
  const [gatePassLoading, setGatePassLoading] = useState(false);
  const prevTopSpenderUidRef = useRef<string | null>(null);
  const prevTopPointsUidRef = useRef<string | null>(null);
  const inspectedGateSideRef = useRef<'west' | 'east'>('west');
  const nearbyModuleRef = useRef<GameModuleId | null>(null);
  const nearbyFnbRef = useRef<FnbTenantSpec | null>(null);
  const gateUnlockedRef = useRef(false);
  gateUnlockedRef.current = gateUnlocked;
  const lastGateToastMsRef = useRef(0);
  const liveGameOpenRef = useRef(false);
  liveGameOpenRef.current = liveGameModuleId !== null || activeFnbTenant !== null || showMyTicketModal;

  const { openLoginModal } = useAuthModal();
  const {
    user: liveUser,
    isSigningIn: isLiveSigningIn,
    spenderBoard,
    pointsBoard,
    mySpender,
    myPoints,
    signInWithGoogle,
  } = useLiveEventAuth();

  // Issue or restore the signed-in user's GatePass for mobile QR scanning
  useEffect(() => {
    if (!liveUser || !liveUser.emailVerified) {
      setGatePass(null);
      setGateUnlocked(false);
      return;
    }

    let cancelled = false;
    setGatePassLoading(true);
    const ticketCode = getLiveEventTicketCode(liveUser.uid);

    void createOrGetGatePass(liveUser, ticketCode)
      .then((pass) => {
        if (cancelled) return;
        setGatePass(pass);
        if (pass.status === 'verified') {
          setGateUnlocked(true);
        } else {
          try {
            const saved = window.localStorage.getItem(`tixfly_gate_unlocked_${liveUser.uid}`);
            setGateUnlocked(saved === '1');
          } catch {
            setGateUnlocked(false);
          }
        }
      })
      .catch(() => {
        // Fallback silently if offline
      })
      .finally(() => {
        if (!cancelled) setGatePassLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [liveUser]);

  // Real-time listener: the instant the phone verifies the pass, unlock the 3D South Gate!
  useEffect(() => {
    if (!gatePass?.passId || !liveUser || !liveUser.emailVerified) return;

    const unsub = subscribeGatePass(
      gatePass.passId,
      (latest) => {
        if (!latest) return;
        setGatePass(latest);
        if (latest.status === 'verified') {
          const wasUnlocked = gateUnlockedRef.current;
          setGateUnlocked(true);
          try {
            window.localStorage.setItem(`tixfly_gate_unlocked_${liveUser.uid}`, '1');
          } catch {
            // Ignore storage errors
          }

          if (!wasUnlocked) {
            playCelebrationFanfare(sceneStateRef.current.soundEnabled, 'gate');
            spawnConfettiBurst(46);
            toast.success(
              liveBoardPayloadRef.current.langId === 'id'
                ? 'Tiket & Anti-Forgery lolos! Gate Selatan terbuka!'
                : 'Ticket & Anti-Forgery verified! South Gate unlocked!',
            );

            // Award +150 PTS check-in bonus only once per user
            const bonusKey = `tixfly_gate_bonus_${liveUser.uid}`;
            let alreadyClaimed = false;
            try {
              alreadyClaimed = window.localStorage.getItem(bonusKey) === '1';
            } catch {
              alreadyClaimed = false;
            }
            if (!alreadyClaimed) {
              try {
                window.localStorage.setItem(bonusKey, '1');
              } catch {
                // Ignore storage errors
              }
              void recordLiveEventPoints(liveUser, {
                moduleId: 'qrCheckin',
                label: `Mobile Gate Check-in (${latest.ticketCode})`,
                pointsDelta: 150,
                checkinDelta: 1,
              }).catch(() => {});
            }
          }
        }
      },
      () => {
        // Ignore transient offline snapshot errors
      },
    );

    return () => unsub();
  }, [gatePass?.passId, liveUser]);

  const handleResetGatePass = useCallback(async () => {
    if (!liveUser || !liveUser.emailVerified) return;
    setGatePassLoading(true);
    try {
      const fresh = await createFreshGatePass(liveUser, getLiveEventTicketCode(liveUser.uid));
      setGatePass(fresh);
      setGateUnlocked(false);
      try {
        window.localStorage.removeItem(`tixfly_gate_unlocked_${liveUser.uid}`);
      } catch {
        // Ignore
      }
      toast.info(
        liveBoardPayloadRef.current.langId === 'id'
          ? 'QR baru dibuat! Silakan scan ulang pakai HP.'
          : 'New QR issued! Scan again with your phone.',
      );
    } catch {
      toast.error(
        liveBoardPayloadRef.current.langId === 'id'
          ? 'Gagal membuat QR baru.'
          : 'Failed to create new QR.',
      );
    } finally {
      setGatePassLoading(false);
    }
  }, [liveUser]);

  const liveBoardPayloadRef = useRef({
    spenderRows: spenderBoard,
    pointsRows: pointsBoard,
    currentUid: liveUser?.uid ?? null,
    isSignedIn: Boolean(liveUser && liveUser.emailVerified),
    langId,
  });
  liveBoardPayloadRef.current = {
    spenderRows: spenderBoard,
    pointsRows: pointsBoard,
    currentUid: liveUser?.uid ?? null,
    isSignedIn: Boolean(liveUser && liveUser.emailVerified),
    langId,
  };

  useEffect(() => {
    const uid = liveUser?.uid ?? null;
    const topSpender = spenderBoard[0]?.uid ?? null;
    if (
      uid &&
      topSpender === uid &&
      prevTopSpenderUidRef.current !== null &&
      prevTopSpenderUidRef.current !== uid
    ) {
      playCelebrationFanfare(sceneStateRef.current.soundEnabled, 'rank1');
      spawnConfettiBurst(58);
      toast.success(
        isId
          ? 'Kamu naik ke #1 Top Spender POSFly!'
          : 'You hit #1 Top Spender POSFly!',
      );
    }
    prevTopSpenderUidRef.current = topSpender;
  }, [isId, liveUser?.uid, spenderBoard]);

  useEffect(() => {
    const uid = liveUser?.uid ?? null;
    const topPoints = pointsBoard[0]?.uid ?? null;
    if (
      uid &&
      topPoints === uid &&
      prevTopPointsUidRef.current !== null &&
      prevTopPointsUidRef.current !== uid
    ) {
      playCelebrationFanfare(sceneStateRef.current.soundEnabled, 'rank1');
      spawnConfettiBurst(58);
      toast.success(
        isId
          ? 'Kamu naik ke #1 Top Points Gamification!'
          : 'You hit #1 Top Points Gamification!',
      );
    }
    prevTopPointsUidRef.current = topPoints;
  }, [isId, liveUser?.uid, pointsBoard]);

  const handleTouchLeftStick = useCallback((x: number, y: number) => {
    if (!threeHandlesRef.current) return;
    if (Math.abs(x) > 0.08 || Math.abs(y) > 0.08) {
      setDroneAutoPlay((prev) => (prev ? false : prev));
    }
    threeHandlesRef.current.touchInput.moveX = x;
    threeHandlesRef.current.touchInput.moveY = y;
  }, []);

  const handleTouchRightStick = useCallback((x: number, y: number) => {
    if (!threeHandlesRef.current) return;
    if (Math.abs(x) > 0.08 || Math.abs(y) > 0.08) {
      setDroneAutoPlay((prev) => (prev ? false : prev));
    }
    threeHandlesRef.current.touchInput.lookX = x;
    threeHandlesRef.current.touchInput.lookY = y;
  }, []);

  const handleTouchLookSwipe = useCallback((dx: number, dy: number) => {
    const h = threeHandlesRef.current;
    if (!h || liveGameOpenRef.current) return;
    setDroneAutoPlay((prev) => (prev ? false : prev));
    h.walkYaw -= dx * 0.0055;
    const maxPitch = sceneStateRef.current.navMode === 'drone' ? 1.05 : 0.45;
    h.walkPitch = THREE.MathUtils.clamp(h.walkPitch - dy * 0.0042, -maxPitch, maxPitch);
  }, []);

  const handleTouchAltitude = useCallback((dir: number) => {
    if (!threeHandlesRef.current) return;
    if (dir !== 0) {
      setDroneAutoPlay((prev) => (prev ? false : prev));
    }
    threeHandlesRef.current.touchInput.altDir = dir;
  }, []);

  const handleTouchBoost = useCallback((active: boolean) => {
    if (!threeHandlesRef.current) return;
    if (active) {
      setDroneAutoPlay((prev) => (prev ? false : prev));
    }
    threeHandlesRef.current.touchInput.boost = active;
  }, []);

  const toggleDroneAutoTour = useCallback(() => {
    const h = threeHandlesRef.current;
    setDroneAutoPlay((wasPlaying) => {
      if (wasPlaying) {
        if (h) {
          h.camera.fov = 40;
          h.camera.updateProjectionMatrix();
        }
        playProceduralChime(sceneStateRef.current.soundEnabled, 'pin');
        return false;
      }
      setHoveredModuleId(null);
      setPinnedModuleId(null);
      setNavMode('drone');
      if (h) {
        h.cameraGoalPos = null;
        h.cameraGoalTarget = null;
        h.droneTourT = 0;
        h.droneEntryElapsed = 0;
        h.droneVel.set(0, 0, 0);
        h.droneRoll = 0;
        h.droneEntryStartPos.copy(h.camera.position);
        h.dronePosCur.copy(h.camera.position);
        // Preserve current camera gaze target for seamless zero-jump start blend
        const curDir = new THREE.Vector3(0, 0, -1).applyQuaternion(h.camera.quaternion);
        const focusDist = THREE.MathUtils.clamp(
          h.camera.position.distanceTo(ISO_CAM_TARGET),
          10,
          30,
        );
        const curLook =
          sceneStateRef.current.navMode === 'orbit'
            ? h.controls.target.clone()
            : h.camera.position.clone().addScaledVector(curDir, focusDist);
        h.droneEntryStartLook.copy(curLook);
        h.droneLookCur.copy(curLook);
      }
      playProceduralChime(sceneStateRef.current.soundEnabled, 'solve');
      return true;
    });
  }, []);

  useEffect(() => {
    const syncConnectedGamepad = (announce: boolean) => {
      let pads: (Gamepad | null)[] = [];
      try {
        pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
        setGamepadBlockedReason(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gamepad API restricted';
        setGamepadBlockedReason(msg);
        setGamepadInfo({ connected: false, name: null });
        connectedGamepadIdRef.current = null;
        return;
      }

      let found: Gamepad | null = null;
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected) {
          found = p;
          if (/dualsense|ps5|wireless controller|sony|054c/i.test(p.id)) break;
        }
      }

      const nextId = found ? `${found.index}:${found.id}` : null;
      if (nextId !== connectedGamepadIdRef.current) {
        connectedGamepadIdRef.current = nextId;
        setGamepadInfo({
          connected: Boolean(found),
          name: found ? found.id.replace(/\s*\(STANDARD GAMEPAD.*?\)/i, '').trim() : null,
        });
        if (announce && found) {
          toast.success(
            isId
              ? `Kontroler terhubung: ${found.id.slice(0, 32)}`
              : `Controller connected: ${found.id.slice(0, 32)}`,
          );
        }
      }
    };

    syncConnectedGamepad(false);
    const pollTimer = window.setInterval(() => syncConnectedGamepad(false), 750);
    const onConnect = () => syncConnectedGamepad(true);
    const onDisconnect = () => syncConnectedGamepad(false);
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [isId]);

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

  // Close pinned popup with Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedModuleId(null);
        setHoveredModuleId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Mutable refs for 60fps Three.js loop
  const sceneStateRef = useRef({
    viewMode,
    showEventTypePicker,
    timeOfDay,
    eventType,
    biomeId: selectedBiome,
    hoveredMapBiome,
    placedModules,
    simulationMode,
    navMode,
    walkMode,
    droneMode,
    droneAutoPlay,
    controlsCollapsed,
    visibleVisitorCount,
    hoveredModuleId,
    pinnedModuleId,
    inspectedModuleId,
    soundEnabled,
  });
  sceneStateRef.current = {
    viewMode,
    showEventTypePicker,
    timeOfDay,
    eventType,
    biomeId: selectedBiome,
    hoveredMapBiome,
    placedModules,
    simulationMode,
    navMode,
    walkMode,
    droneMode,
    droneAutoPlay,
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
    droneVel: THREE.Vector3;
    droneRoll: number;
    droneTourT: number;
    droneEntryElapsed: number;
    droneEntryStartPos: THREE.Vector3;
    droneEntryStartLook: THREE.Vector3;
    dronePosCur: THREE.Vector3;
    droneTourPosCurve: THREE.CatmullRomCurve3;
    droneTourLookCurve: THREE.CatmullRomCurve3;
    droneLookCur: THREE.Vector3;
    touchInput: {
      moveX: number;
      moveY: number;
      lookX: number;
      lookY: number;
      altDir: number;
      boost: boolean;
    };
    prevGpButtons: Record<string, boolean>;
    prevGpNavDir: number;
    keysPressed: Record<string, boolean>;
    nightMix: number;
    builtArenaKey: string;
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
      setNavMode('orbit');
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
      handles.leaderboardScreens.update(liveBoardPayloadRef.current);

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
      h.builtArenaKey = `${targetBiome}:${targetEventType}:${language}`;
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
      if (h.scene.background instanceof THREE.Color) {
        h.scene.background.setHex(0x6ec5d4);
      } else {
        h.scene.background = new THREE.Color(0x6ec5d4);
      }
      if (h.scene.fog instanceof THREE.Fog) {
        h.scene.fog.color.setHex(0xb8e6dc);
        h.scene.fog.near = 58;
        h.scene.fog.far = 160;
      } else {
        h.scene.fog = new THREE.Fog(0xb8e6dc, 58, 160);
      }
      h.sunLight.color.setHex(0xffe8bc);
      h.sunLight.intensity = 1.98;
      h.sunLight.position.set(-24, 21, 16);
      h.hemiLight.color.setHex(0x80cde0);
      h.hemiLight.groundColor.setHex(0x5e4938);
      h.rimLight.color.setHex(0xffdfa2);
      h.rimLight.intensity = 0.68;
      h.controls.enabled = true;
      h.controls.minDistance = 15;
      h.controls.maxDistance = 38;
      h.cameraGoalPos = MAP_CAM_POS.clone();
      h.cameraGoalTarget = MAP_CAM_TARGET.clone();
    } else {
      const cfg = BIOMES[selectedBiome];
      // Lazily build the 3D arena only when entering arena view (avoids blocking initial map load & map pin clicks!)
      const desiredArenaKey = `${selectedBiome}:${eventType}:${langId}`;
      if (h.builtArenaKey !== desiredArenaKey && !loadingArenaRef.current) {
        rebuildBiomeInScene(selectedBiome, eventType, langId);
      }
      h.mapContainer.visible = false;
      h.worldContainer.visible = true;
      h.modulesContainer.visible = simulationMode === 'tixfly';
      if (h.scene.background instanceof THREE.Color) {
        h.scene.background.setHex(cfg.skyColor);
      } else {
        h.scene.background = new THREE.Color(cfg.skyColor);
      }
      if (h.scene.fog instanceof THREE.Fog) {
        h.scene.fog.color.setHex(cfg.fogColor);
        h.scene.fog.near = 62;
        h.scene.fog.far = 175;
      } else {
        h.scene.fog = new THREE.Fog(cfg.fogColor, 62, 175);
      }
      h.sunLight.color.setHex(cfg.sunColor);
      h.sunLight.intensity = cfg.sunIntensity;
      h.hemiLight.color.setHex(cfg.hemiSky);
      h.hemiLight.groundColor.setHex(cfg.hemiGround);
      h.controls.minDistance = 14;
      h.controls.maxDistance = 64;
      h.cameraGoalPos = ISO_CAM_POS.clone();
      h.cameraGoalTarget = ISO_CAM_TARGET.clone();
    }
  }, [viewMode, selectedBiome, eventType, langId, simulationMode, rebuildBiomeInScene]);

  // Sync placedModules array -> 3D structures with crisp brick snap-drop animation (only when arena is active)
  useEffect(() => {
    if (viewMode !== 'arena' || loadingArenaRef.current) return;
    syncPlacedModulesToScene(selectedBiome, eventType, placedModules, langId, true);
  }, [placedModules, selectedBiome, eventType, langId, viewMode, syncPlacedModulesToScene]);

  // Rebuild biome with loading bar if user changes biome, eventType, or language while inside arena
  useEffect(() => {
    if (viewMode !== 'arena' || loadingArenaRef.current) return;
    const h = threeHandlesRef.current;
    if (!h) return;
    const desiredArenaKey = `${selectedBiome}:${eventType}:${langId}`;
    if (h.builtArenaKey !== desiredArenaKey) {
      launchArenaRef.current(selectedBiome, eventType, langId, false);
    }
  }, [viewMode, selectedBiome, eventType, langId]);

  useEffect(() => {
    if (!initialMapBuiltRef.current) return;
    rebuildJabodetabekMap(langId);
  }, [langId, rebuildJabodetabekMap]);

  // Handle Navigation Mode toggle (Orbit / Walk / Drone) -> camera glide
  useEffect(() => {
    const h = threeHandlesRef.current;
    if (!h || viewMode !== 'arena') return;
    h.controls.enabled = navMode === 'orbit';
    h.droneVel.set(0, 0, 0);
    h.droneRoll = 0;
    h.camera.up.set(0, 1, 0);
    if (navMode !== 'drone') {
      setDroneAutoPlay(false);
      if (Math.abs(h.camera.fov - 40) > 0.05) {
        h.camera.fov = 40;
        h.camera.updateProjectionMatrix();
      }
    }
    if (navMode === 'walk') {
      setHoveredModuleId(null);
      setPinnedModuleId(null);
      const spawnZ = gateUnlockedRef.current ? 14.5 : 19.6;
      const startY = groundHeightAt(sceneStateRef.current.biomeId, 0, spawnZ) + 1.75;
      h.cameraGoalPos = new THREE.Vector3(0, startY, spawnZ);
      h.cameraGoalTarget = null;
      h.walkYaw = 0;
      h.walkPitch = -0.04;
    } else if (navMode === 'drone') {
      setHoveredModuleId(null);
      setPinnedModuleId(null);
      if (!sceneStateRef.current.droneAutoPlay) {
        h.cameraGoalPos = new THREE.Vector3(0, 13.5, 22.0);
        h.cameraGoalTarget = null;
        h.walkYaw = 0;
        h.walkPitch = -0.32;
      }
    } else {
      h.cameraGoalPos = ISO_CAM_POS.clone();
      h.cameraGoalTarget = ISO_CAM_TARGET.clone();
    }
  }, [navMode, viewMode]);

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

    isSoftwareGlRef.current = isSoftwareGl;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      setSceneLoading((s) => ({ ...s, active: false }));
      return;
    }

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 320);
    const isMobileGpu =
      window.innerWidth < 768 || (navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
    const getOptimalDpr = () =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobileGpu ? 1.25 : 1.5);
    const initDpr = getOptimalDpr();

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(initDpr);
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
    const skyTracker = createResourceTracker();
    const skyDome = createVoxelSkyDome(skyTracker, 215);
    scene.add(skyDome.mesh);

    let envTex: THREE.Texture | null = null;
    scene.environmentIntensity = 0.52;

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.75, 290);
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

    const hemiLight = new THREE.HemisphereLight(0x7cd3ec, 0x6b4c34, 0.78);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    // 2048x2048 on desktop (1024 on mobile) with tightened +-32 frustum gives higher shadow texel density at zero extra GPU cost
    const shadowRes = isMobileGpu
      ? 1024
      : Math.min(2048, renderer.capabilities.maxTextureSize || 2048);
    const sunLight = new THREE.DirectionalLight(0xffbd75, 2.28);
    sunLight.position.set(-26, 13.5, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 92;
    sunLight.shadow.camera.left = -32;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -32;
    sunLight.shadow.radius = 2.6;
    sunLight.shadow.bias = -0.00038;
    sunLight.shadow.normalBias = 0.026;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xff9b5e, 0.84);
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
          initDpr,
          isMobileGpu ? 'balanced' : 'ultra',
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

    const { posCurve: droneTourPosCurve, lookCurve: droneTourLookCurve } = createCinematicDroneCurves();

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
      droneVel: new THREE.Vector3(),
      droneRoll: 0,
      droneTourT: 0,
      droneEntryElapsed: 3.2,
      droneEntryStartPos: new THREE.Vector3(28, 21.6, 33),
      droneEntryStartLook: new THREE.Vector3(0, 2, 0),
      dronePosCur: new THREE.Vector3(21.5, 14.8, 21.5),
      droneTourPosCurve,
      droneTourLookCurve,
      droneLookCur: new THREE.Vector3(0, 2.5, 1),
      touchInput: {
        moveX: 0,
        moveY: 0,
        lookX: 0,
        lookY: 0,
        altDir: 0,
        boost: false,
      },
      prevGpButtons: {} as Record<string, boolean>,
      prevGpNavDir: 0,
      keysPressed: {} as Record<string, boolean>,
      nightMix: 0,
      builtArenaKey: '',
    };
    threeHandlesRef.current = handlesObj;

    controls.addEventListener('start', () => {
      handlesObj.cameraGoalPos = null;
      handlesObj.cameraGoalTarget = null;
    });

    scene.background = new THREE.Color(0x6ec5d4);
    scene.fog = new THREE.Fog(0xb8e6dc, 58, 160);
    // Initial 3D boot runs in staged frames below so the loading bar animates smoothly without freezing UI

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

    const getHitFnbFromEvent = (e: PointerEvent): FnbTenantSpec | null => {
      const snap = sceneStateRef.current;
      const targets = handlesObj.worldAnim?.fnbHitTargets;
      if (snap.viewMode !== 'arena' || !targets || targets.length === 0) {
        return null;
      }
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.fnbTenant as FnbTenantSpec) ?? null;
      }
      return null;
    };

    const getHitModuleFromEvent = (e: PointerEvent): GameModuleId | null => {
      const snap = sceneStateRef.current;
      if (snap.viewMode !== 'arena' || snap.navMode !== 'orbit' || snap.simulationMode !== 'tixfly') {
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
      arenaSectionRef.current?.focus({ preventScroll: true });
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      if (sceneStateRef.current.viewMode === 'arena' && sceneStateRef.current.navMode !== 'orbit') {
        if (sceneStateRef.current.droneAutoPlay) {
          setDroneAutoPlay(false);
        }
        draggingLook = true;
        lastPtrX = e.clientX;
        lastPtrY = e.clientY;
      }
    };

    const onCanvasPointerMove = (e: PointerEvent) => {
      const snap = sceneStateRef.current;
      if (snap.viewMode === 'map') {
        const now = performance.now();
        if (now - lastHoverCheckMs < 36) return;
        lastHoverCheckMs = now;
        const hit = getHitBiomeFromEvent(e);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        if (hit !== snap.hoveredMapBiome) {
          setHoveredMapBiome(hit);
        }
        return;
      }

      if (snap.navMode !== 'orbit') {
        canvas.style.cursor = 'move';
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheckMs < 36) return;
      lastHoverCheckMs = now;

      const hitFnb = getHitFnbFromEvent(e);
      const hitMod = getHitModuleFromEvent(e);
      canvas.style.cursor = hitMod || hitFnb ? 'pointer' : 'grab';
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
      if (!draggingLook || sceneStateRef.current.navMode === 'orbit') return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      handlesObj.walkYaw -= dx * 0.0045;
      const maxPitch = sceneStateRef.current.navMode === 'drone' ? 1.05 : 0.45;
      handlesObj.walkPitch = THREE.MathUtils.clamp(
        handlesObj.walkPitch - dy * 0.0035,
        -maxPitch,
        maxPitch,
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

      if (snap.viewMode === 'arena') {
        // Direct click on any of the 6 purple F&B booths opens POSFly Cashier right away (Orbit, Walk, or Drone)
        const hitFnb = getHitFnbFromEvent(e);
        if (hitFnb) {
          setPinnedModuleId(null);
          setHoveredModuleId(null);
          setLiveGameModuleId(null);
          setActiveFnbTenant(hitFnb);
          playProceduralChime(snap.soundEnabled, 'pin');
          return;
        }

        if (snap.navMode === 'orbit' && snap.simulationMode === 'tixfly') {
          const hitMod = getHitModuleFromEvent(e);
          if (hitMod) {
            setPinnedModuleId((prev) => (prev === hitMod ? null : hitMod));
            playProceduralChime(snap.soundEnabled, 'pin');
          } else {
            setPinnedModuleId(null);
          }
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
        launchArenaRef.current(hit, sceneStateRef.current.eventType, langId, true);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (liveGameOpenRef.current) return;
      handlesObj.keysPressed[e.code] = true;
      if (
        e.code === 'KeyE' &&
        sceneStateRef.current.viewMode === 'arena' &&
        sceneStateRef.current.navMode !== 'orbit'
      ) {
        if (nearbyFnbRef.current) {
          e.preventDefault();
          setLiveGameModuleId(null);
          setActiveFnbTenant(nearbyFnbRef.current);
        } else if (nearbyModuleRef.current) {
          e.preventDefault();
          setActiveFnbTenant(null);
          setLiveGameModuleId(nearbyModuleRef.current);
        }
      }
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
      const dpr = getOptimalDpr();
      currentDpr = dpr;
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
    const _autoPos = new THREE.Vector3();
    const _autoLook = new THREE.Vector3();
    const _blendPos = new THREE.Vector3();
    const _blendLook = new THREE.Vector3();
    const _autoTan = new THREE.Vector3();
    const _autoTanNext = new THREE.Vector3();
    const _autoRight = new THREE.Vector3();
    const _autoUp = new THREE.Vector3();
    const _autoFwd = new THREE.Vector3();
    const _orbitOffset = new THREE.Vector3();
    const _orbitRight = new THREE.Vector3();
    const _autoCross = new THREE.Vector3();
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
    const _volDaySunCol = new THREE.Color(0xffd287);
    const _volNightMoonCol = new THREE.Color(0x7c6bff);
    const _volIndoorDayCol = new THREE.Color(0xffe6ba);
    const _volIndoorNightCol = new THREE.Color(0x8b6cff);
    const _dustDayCol = new THREE.Color(0xffe4ad);
    const _dustNightCol = new THREE.Color(0xc4b5fd);
    const _resolveOut = { x: 0, z: 0, hit: false };
    const activeModuleBoxes: ObstacleBox[] = [];
    const activePlotCenters: Array<{ x: number; z: number; radius: number }> = [];
    let cachedAllowedPlaced: GameModuleId[] = [];
    const cachedPlotByMod = new Map<GameModuleId, (typeof BIOMES)['stadium']['plots'][number]>();
    let cachedLayoutKey = '';
    let lastWaterUpdate = -1;
    let lastNightWasActive = true;
    let lastWorldAnimRef: AnimatedWorldHandles | null = null;
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let loopRunning = false;
    let isTabVisible = !document.hidden;
    let isInViewport = true;
    // Adaptive performance controller (zero React re-renders): steps DPR & HBAO quality smoothly under sustained GPU load
    let currentDpr = initDpr;
    let emaFrameMs = 16.6;
    let lastAdaptiveAdjustAt = 0;
    let lastTickNow = performance.now();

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
      const nowMs = performance.now();
      const rawFrameMs = Math.min(nowMs - lastTickNow, 120);
      lastTickNow = nowMs;
      const delta = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      updateProceduralMappingTime(elapsed);
      const stateSnap = sceneStateRef.current;

      if (!isSoftwareGl && ssaoPipeline && rawFrameMs > 2) {
        emaFrameMs = emaFrameMs * 0.92 + rawFrameMs * 0.08;
        if (nowMs - lastAdaptiveAdjustAt > 2400) {
          const targetMaxDpr = getOptimalDpr();
          const slowThreshold = isMobileGpu ? 32 : 25;
          const fastThreshold = isMobileGpu ? 19 : 14;
          if (emaFrameMs > slowThreshold) {
            if (ssaoPipeline.getQuality() === 'ultra') {
              ssaoPipeline.setQuality('balanced');
              lastAdaptiveAdjustAt = nowMs;
            } else if (currentDpr > 1.0) {
              currentDpr = Math.max(1.0, Number((currentDpr - 0.25).toFixed(2)));
              const cw = Math.max(container?.clientWidth ?? 200, 200);
              const ch = Math.max(container?.clientHeight ?? 200, 200);
              renderer.setPixelRatio(currentDpr);
              renderer.setSize(cw, ch, false);
              ssaoPipeline.resize(cw, ch, currentDpr);
              lastAdaptiveAdjustAt = nowMs;
            }
          } else if (emaFrameMs < fastThreshold) {
            if (currentDpr < targetMaxDpr) {
              currentDpr = Math.min(targetMaxDpr, Number((currentDpr + 0.25).toFixed(2)));
              const cw = Math.max(container?.clientWidth ?? 200, 200);
              const ch = Math.max(container?.clientHeight ?? 200, 200);
              renderer.setPixelRatio(currentDpr);
              renderer.setSize(cw, ch, false);
              ssaoPipeline.resize(cw, ch, currentDpr);
              lastAdaptiveAdjustAt = nowMs;
            } else if (!isMobileGpu && ssaoPipeline.getQuality() === 'balanced') {
              ssaoPipeline.setQuality('ultra');
              lastAdaptiveAdjustAt = nowMs;
            }
          }
        }
      }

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
          // Subtle upward volumetric pin beacon shimmer (brightens on hover/selection)
          pin.beamUniforms.uTime.value = elapsed;
          const targetPinBeamOp = isSelected ? 0.34 : isHovered ? 0.25 : 0.12;
          const pinBreathe = 0.88 + 0.12 * Math.sin(elapsed * 1.6 + pIdx * 1.1);
          pin.beamUniforms.uOpacity.value = THREE.MathUtils.damp(
            pin.beamUniforms.uOpacity.value,
            targetPinBeamOp * pinBreathe,
            7,
            delta,
          );
          pIdx++;
        }

        // Animate Jabodetabek Map golden-hour volumetric sun shafts
        const mapShafts = handlesObj.mapAnim.volumetricShafts;
        for (let i = 0; i < mapShafts.length; i++) {
          const sh = mapShafts[i];
          sh.uniforms.uTime.value = elapsed;
          const sway = 0.84 + 0.16 * Math.sin(elapsed * 0.45 + sh.phase);
          sh.uniforms.uOpacity.value = sh.dayOpacity * sway;
        }

        // Gently drift golden volumetric dust motes above the Jabodetabek map
        const mDust = handlesObj.mapAnim.dustMotes;
        const mPosAttr = mDust.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        const mArr = mPosAttr.array as Float32Array;
        const mBase = mDust.basePositions;
        const mPhases = mDust.phases;
        for (let i = 0; i < mPhases.length; i++) {
          const idx3 = i * 3;
          const ph = mPhases[i];
          mArr[idx3] = mBase[idx3] + Math.sin(elapsed * 0.32 + ph) * 0.45;
          mArr[idx3 + 1] = mBase[idx3 + 1] + Math.sin(elapsed * 0.42 + ph * 1.3) * 0.35;
          mArr[idx3 + 2] = mBase[idx3 + 2] + Math.cos(elapsed * 0.28 + ph) * 0.45;
        }
        mPosAttr.needsUpdate = true;
        mDust.material.opacity = mDust.dayOpacity * (0.85 + 0.15 * Math.sin(elapsed * 0.9));

        // Gently drift the stepped white voxel clouds overhead
        const mapClouds = handlesObj.mapAnim.clouds;
        for (let i = 0; i < mapClouds.length; i++) {
          const c = mapClouds[i];
          c.mesh.position.x = c.baseX + Math.sin(elapsed * c.speed + c.phase) * 2.8;
          c.mesh.position.y += Math.sin(elapsed * 0.65 + c.phase) * 0.0016;
        }
      }

      // ================================================================
      // MODE B: LIVE TIXFLY ECOSYSTEM SIMULATOR ARENA
      // ================================================================
      const anim = handlesObj.worldAnim;
      if (anim !== lastWorldAnimRef) {
        lastWorldAnimRef = anim;
        lastNightWasActive = true;
        lastWaterUpdate = -1;
      }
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
          // Throttle CPU vertex-wave geometry upload to ~30Hz (visually identical, 50% fewer GPU buffer uploads)
          if (elapsed - lastWaterUpdate >= 0.032) {
            lastWaterUpdate = elapsed;
            const posAttr = anim.waterMesh.geometry.attributes.position as THREE.BufferAttribute;
            const base = anim.waterBaseY;
            const ampX = stateSnap.biomeId === 'beach' ? 0.08 : 0.014;
            const ampZ = stateSnap.biomeId === 'beach' ? 0.06 : 0.012;
            const tX = elapsed * 1.8;
            const tZ = elapsed * 1.4;
            for (let i = 0; i < posAttr.count; i++) {
              const vx = posAttr.getX(i);
              const vz = posAttr.getZ(i);
              posAttr.setY(
                i,
                base[i] +
                  Math.sin(vx * 0.45 + tX) * ampX +
                  Math.cos(vz * 0.4 + tZ) * ampZ,
              );
            }
            posAttr.needsUpdate = true;
          }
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

        // Dynamic collision boxes & plot lookup cached across frames (recomputed only when biome/event/modules change!)
        const layoutKey = `${stateSnap.biomeId}|${stateSnap.eventType}|${stateSnap.simulationMode}|${stateSnap.placedModules.join(',')}`;
        if (layoutKey !== cachedLayoutKey) {
          cachedLayoutKey = layoutKey;
          const activeBiomeCfg = BIOMES[stateSnap.biomeId];
          activeModuleBoxes.length = 0;
          activePlotCenters.length = 0;
          cachedPlotByMod.clear();
          for (let p = 0; p < activeBiomeCfg.plots.length; p++) {
            const pl = activeBiomeCfg.plots[p];
            cachedPlotByMod.set(pl.moduleId, pl);
          }
          cachedAllowedPlaced = stateSnap.placedModules.filter((mId) =>
            isModuleAllowedForEventType(mId, stateSnap.eventType),
          );
          if (stateSnap.simulationMode === 'tixfly') {
            for (let m = 0; m < cachedAllowedPlaced.length; m++) {
              const modId = cachedAllowedPlaced[m];
              const plot = cachedPlotByMod.get(modId);
              if (plot) {
                if (modId !== 'qrCheckin' && modId !== 'multipleGates') {
                  activePlotCenters.push({
                    x: plot.x,
                    z: plot.z,
                    radius: modId === 'seatmap' ? 3.55 : 1.95,
                  });
                }
                appendModuleCollisionBoxes(modId, plot, activeModuleBoxes);
              }
            }
          }
        }
        const allowedPlaced = cachedAllowedPlaced;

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

        // Calm, structured LEGO Minifigures strolling walkway lanes & booth front aprons
        const visLimit = stateSnap.visibleVisitorCount;
        const simBoost = stateSnap.simulationMode === 'tixfly' ? 1.02 : 0.6;
        const activeCount = Math.min(visLimit, anim.visitors.length);
        const peerSpaceSq = 1.25 * 1.25;
        const avoidRadius = 1.55;
        const avoidRadiusSq = avoidRadius * avoidRadius;

        const walkwayNodes: ReadonlyArray<{ x: number; z: number }> = [
          { x: 0, z: 13.8 }, // Inside South Gate
          { x: -3.2, z: 12.8 },
          { x: 3.2, z: 12.8 },
          { x: -7.5, z: 7.4 }, // West South Promenade
          { x: 0, z: 7.4 }, // Center Plaza
          { x: 7.5, z: 7.4 }, // East South Promenade
          { x: -12.6, z: 2.0 }, // West Cross-Road
          { x: -4.2, z: 2.0 },
          { x: 4.2, z: 2.0 },
          { x: 12.6, z: 2.0 }, // East Cross-Road
          { x: -6.2, z: -5.2 }, // West Stage Apron
          { x: 0, z: -5.5 }, // Center Stage Viewing
          { x: 6.2, z: -5.2 }, // East Stage Apron
        ];

        const isTargetSpacedFromPeers = (cx: number, cz: number, selfIdx: number) => {
          for (let j = 0; j < activeCount; j++) {
            if (j === selfIdx) continue;
            const other = anim.visitors[j];
            const ddx = other.targetX - cx;
            const ddz = other.targetZ - cz;
            if (ddx * ddx + ddz * ddz < peerSpaceSq) {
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
          const distSq = dx * dx + dz * dz;

          const pickSafeTarget = () => {
            // 1) Visit purple F&B tenant front aprons naturally
            if (i % 6 === 1) {
              const t = FNB_TENANTS[(i + Math.floor(elapsed * 0.2)) % FNB_TENANTS.length];
              const cx = t.x + ((i % 3) - 1) * 0.45;
              const cz = t.z - 1.55;
              if (isPointClear(cx, cz, 0.44) && isTargetSpacedFromPeers(cx, cz, i)) {
                v.targetX = cx;
                v.targetZ = cz;
                return;
              }
            }

            // 2) Visit active TixFly booth front aprons neatly
            if (stateSnap.simulationMode === 'tixfly' && allowedPlaced.length > 0 && i % 4 !== 0) {
              const targetMod =
                stateSnap.inspectedModuleId && i % 5 === 0
                  ? stateSnap.inspectedModuleId
                  : allowedPlaced[(i + Math.floor(elapsed * 0.25)) % allowedPlaced.length];
              const plot = cachedPlotByMod.get(targetMod);
              if (plot) {
                if (targetMod === 'qrCheckin' || targetMod === 'multipleGates') {
                  const lanes =
                    targetMod === 'qrCheckin' ? [-1.65, 0, 1.65] : [-1.45, 0, 1.45];
                  const lx = lanes[(i + Math.floor(elapsed * 0.4)) % lanes.length];
                  let gx = plot.x;
                  const gz = plot.z;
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
                  if (isPointClear(cx, cz, 0.44)) {
                    v.targetX = cx;
                    v.targetZ = cz;
                    return;
                  }
                } else {
                  const frontDist = targetMod === 'seatmap' ? 3.9 : 2.35;
                  const sideSpread = ((i % 3) - 1) * 0.85;
                  const fx = plot.x + Math.sin(plot.yaw) * frontDist + Math.cos(plot.yaw) * sideSpread;
                  const fz = plot.z + Math.cos(plot.yaw) * frontDist - Math.sin(plot.yaw) * sideSpread;
                  if (isPointClear(fx, fz, 0.46) && isTargetSpacedFromPeers(fx, fz, i)) {
                    v.targetX = fx;
                    v.targetZ = fz;
                    return;
                  }
                }
              }
            }

            // 3) Stroll along structured arena walkway nodes (zero erratic zig-zag!)
            for (let k = 0; k < walkwayNodes.length; k++) {
              const node = walkwayNodes[(i * 3 + k + Math.floor(elapsed * 0.18)) % walkwayNodes.length];
              const cx = node.x + (((i + k) % 3) - 1) * 0.9;
              const cz = node.z + (((i * 2 + k) % 3) - 1) * 0.75;
              if (isPointClear(cx, cz, 0.46) && isTargetSpacedFromPeers(cx, cz, i)) {
                v.targetX = cx;
                v.targetZ = cz;
                return;
              }
            }

            v.targetX = ((i % 5) - 2) * 1.4;
            v.targetZ = 3.2 + ((i % 3) - 1) * 1.3;
          };

          if (distSq < 0.22) {
            v.waitTimer -= delta;
            v.leftLeg.rotation.x = THREE.MathUtils.damp(v.leftLeg.rotation.x, 0, 10, delta);
            v.rightLeg.rotation.x = THREE.MathUtils.damp(v.rightLeg.rotation.x, 0, 10, delta);
            v.leftArm.rotation.x = THREE.MathUtils.damp(v.leftArm.rotation.x, 0, 10, delta);
            v.rightArm.rotation.x = THREE.MathUtils.damp(v.rightArm.rotation.x, 0, 10, delta);

            if (v.waitTimer <= 0) {
              v.waitTimer = 1.6 + ((i * 37) % 10) * 0.32;
              pickSafeTarget();
            }
          } else {
            const dist = Math.sqrt(distSq);
            const desiredX = dx / dist;
            const desiredZ = dz / dist;

            // Smooth right-hand social-force steering
            let steerX = desiredX;
            let steerZ = desiredZ;

            for (let j = 0; j < activeCount; j++) {
              if (j === i) continue;
              const other = anim.visitors[j];
              const ox = v.x - other.x;
              const oz = v.z - other.z;
              const pDistSq = ox * ox + oz * oz;
              if (pDistSq < avoidRadiusSq && pDistSq > 0.000001) {
                const pd = Math.sqrt(pDistSq);
                const ux = ox / pd;
                const uz = oz / pd;
                const tWeight = (avoidRadius - pd) / avoidRadius;
                const weight = tWeight * tWeight;
                steerX += ux * weight * 1.3;
                steerZ += uz * weight * 1.3;

                // Right-hand passing lane prevents head-on bumping
                const aheadDot = (-ox * desiredX - oz * desiredZ) / pd;
                if (aheadDot > 0.2) {
                  steerX += -desiredZ * weight * 1.2;
                  steerZ += desiredX * weight * 1.2;
                }
              }
            }

            // Gentle curve around active booth centers
            for (let p = 0; p < activePlotCenters.length; p++) {
              const pc = activePlotCenters[p];
              const px = v.x - pc.x;
              const pz = v.z - pc.z;
              const pDistSq = px * px + pz * pz;
              if (pDistSq < pc.radius * pc.radius && pDistSq > 0.0001) {
                const pDist = Math.sqrt(pDistSq);
                const pWeight = (pc.radius - pDist) / pc.radius;
                steerX += (px / pDist) * pWeight * 1.15;
                steerZ += (pz / pDist) * pWeight * 1.15;
              }
            }

            const steerLen = Math.sqrt(steerX * steerX + steerZ * steerZ);
            const moveX = steerLen > 0.001 ? steerX / steerLen : desiredX;
            const moveZ = steerLen > 0.001 ? steerZ / steerLen : desiredZ;

            const stepDist = Math.min(dist, v.speed * simBoost * 0.85 * delta);
            const nextX = THREE.MathUtils.clamp(v.x + moveX * stepDist, -22.5, 22.5);
            const nextZ = THREE.MathUtils.clamp(v.z + moveZ * stepDist, -19.0, 18.8);

            anim.obstacles.resolveInto(nextX, nextZ, 0.42, activeModuleBoxes, _resolveOut);
            const movedX = _resolveOut.x - v.x;
            const movedZ = _resolveOut.z - v.z;
            const movedDistSq = movedX * movedX + movedZ * movedZ;
            v.x = THREE.MathUtils.clamp(_resolveOut.x, -22.5, 22.5);
            v.z = THREE.MathUtils.clamp(_resolveOut.z, -19.0, 18.8);

            const stuckThreshold = stepDist * 0.25;
            if (_resolveOut.hit && movedDistSq < stuckThreshold * stuckThreshold) {
              pickSafeTarget();
            } else {
              const targetYaw = Math.atan2(moveX, moveZ);
              const yawDiff = Math.atan2(
                Math.sin(targetYaw - v.group.rotation.y),
                Math.cos(targetYaw - v.group.rotation.y),
              );
              v.group.rotation.y += yawDiff * (1 - Math.exp(-8 * delta));
            }

            const stride = Math.sin(elapsed * 7.2 * simBoost + v.phase) * 0.44;
            v.leftLeg.rotation.x = stride;
            v.rightLeg.rotation.x = -stride;
            v.leftArm.rotation.x = -stride * 0.65;
            v.rightArm.rotation.x = stride * 0.65;
          }
        }

        // Personal-space separation solver so minifigs never overlap
        const minPersonDist = 0.94;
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
                  const push = (minPersonDist - d) * 0.5;
                  const ux = (dx / d) * push;
                  const uz = (dz / d) * push;
                  a.x -= ux;
                  a.z -= uz;
                  b.x += ux;
                  b.z += uz;
                } else {
                  a.x -= 0.4;
                  b.x += 0.4;
                }
              }
            }
          }
        }
        for (let i = 0; i < activeCount; i++) {
          const a = anim.visitors[i];
          anim.obstacles.resolveInto(a.x, a.z, 0.42, activeModuleBoxes, _resolveOut);
          a.x = THREE.MathUtils.clamp(_resolveOut.x, -22.5, 22.5);
          a.z = THREE.MathUtils.clamp(_resolveOut.z, -19.0, 18.8);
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

      // Poll PS5 DualSense / Standard Gamepad API (USB + Bluetooth HID, all simulator screens)
      let gpLx = 0;
      let gpLy = 0;
      let gpRx = 0;
      let gpRy = 0;
      let gpL2 = 0;
      let gpR2 = 0;
      let gpL1 = false;
      let gpR1 = false;
      if (typeof navigator.getGamepads === 'function') {
        let pads: (Gamepad | null)[] = [];
        try {
          pads = Array.from(navigator.getGamepads());
        } catch {
          pads = [];
        }
        let activePad: Gamepad | null = null;
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected) {
            activePad = p;
            if (/dualsense|ps5|wireless controller|sony|054c/i.test(p.id)) break;
          }
        }
        if (activePad) {
          const activeIdKey = `${activePad.index}:${activePad.id}`;
          if (connectedGamepadIdRef.current !== activeIdKey) {
            connectedGamepadIdRef.current = activeIdKey;
            setGamepadBlockedReason(null);
            setGamepadInfo({
              connected: true,
              name: activePad.id.replace(/\s*\(STANDARD GAMEPAD.*?\)/i, '').trim(),
            });
          }

          const gp = parseDualSenseGamepad(activePad);
          gpLx = gp.lx;
          gpLy = gp.ly;
          gpRx = gp.rx;
          gpRy = gp.ry;
          gpL2 = gp.l2;
          gpR2 = gp.r2;
          gpL1 = gp.l1;
          gpR1 = gp.r1;

          // D-Pad digital assist on Left Stick
          if (gp.dpadUp) gpLy = -1;
          if (gp.dpadDown) gpLy = 1;
          if (gp.dpadLeft) gpLx = -1;
          if (gp.dpadRight) gpLx = 1;

          const edgePressed = (key: string, nowP: boolean) => {
            const wasP = handlesObj.prevGpButtons[key] ?? false;
            handlesObj.prevGpButtons[key] = nowP;
            return nowP && !wasP;
          };

          const crossHit = edgePressed('cross', gp.cross);
          const circleHit = edgePressed('circle', gp.circle);
          const squareHit = edgePressed('square', gp.square);
          const triHit = edgePressed('triangle', gp.triangle);
          const l3Hit = edgePressed('l3', gp.l3);
          const r3Hit = edgePressed('r3', gp.r3);
          const optHit = edgePressed('options', gp.options);

          const rawNavDir =
            gp.dpadRight || gp.dpadDown || gpLx > 0.55 || gpLy > 0.55
              ? 1
              : gp.dpadLeft || gp.dpadUp || gpLx < -0.55 || gpLy < -0.55
                ? -1
                : 0;
          const navStep = rawNavDir !== 0 && handlesObj.prevGpNavDir === 0 ? rawNavDir : 0;
          handlesObj.prevGpNavDir = rawNavDir;

          if (stateSnap.showEventTypePicker) {
            if (navStep !== 0) {
              const curIdx = EVENT_TYPE_LIST.findIndex((item) => item.id === stateSnap.eventType);
              const nextIdx =
                (Math.max(0, curIdx) + navStep + EVENT_TYPE_LIST.length) % EVENT_TYPE_LIST.length;
              setEventType(EVENT_TYPE_LIST[nextIdx].id);
              playProceduralChime(stateSnap.soundEnabled, 'pin');
            }
            if (crossHit) {
              setShowEventTypePicker(false);
              playProceduralChime(stateSnap.soundEnabled, 'solve');
            }
            if (circleHit) {
              setShowEventTypePicker(false);
            }
          } else if (stateSnap.viewMode === 'map') {
            if (navStep !== 0) {
              const curIdx = JABODETABEK_REGIONS.findIndex(
                (reg) => reg.biomeId === stateSnap.biomeId,
              );
              const nextIdx =
                (Math.max(0, curIdx) + navStep + JABODETABEK_REGIONS.length) %
                JABODETABEK_REGIONS.length;
              setSelectedBiome(JABODETABEK_REGIONS[nextIdx].biomeId);
              playProceduralChime(stateSnap.soundEnabled, 'pin');
            }
            if (crossHit) {
              launchArenaRef.current(stateSnap.biomeId, stateSnap.eventType, langId, true);
            }
            if (triHit) {
              setShowEventTypePicker(true);
            }
          } else if (stateSnap.viewMode === 'arena') {
            if (triHit && !liveGameOpenRef.current) {
              setDroneAutoPlay(false);
              setNavMode((m) => (m === 'orbit' ? 'walk' : m === 'walk' ? 'drone' : 'orbit'));
              playProceduralChime(stateSnap.soundEnabled, 'pin');
            }
            if (squareHit && !liveGameOpenRef.current) {
              toggleDroneAutoTour();
            }
            if ((l3Hit || optHit) && !liveGameOpenRef.current) {
              setTimeOfDay((t) => (t === 'day' ? 'night' : 'day'));
              playProceduralChime(stateSnap.soundEnabled, 'pin');
            }
            if (r3Hit && !liveGameOpenRef.current) {
              setDroneAutoPlay(false);
              setNavMode('orbit');
              handlesObj.cameraGoalPos = ISO_CAM_POS.clone();
              handlesObj.cameraGoalTarget = ISO_CAM_TARGET.clone();
              playProceduralChime(stateSnap.soundEnabled, 'pin');
            }
            if (crossHit && !liveGameOpenRef.current) {
              if (stateSnap.navMode === 'orbit') {
                setNavMode('walk');
                playProceduralChime(stateSnap.soundEnabled, 'pin');
              } else if (nearbyFnbRef.current) {
                setLiveGameModuleId(null);
                setActiveFnbTenant(nearbyFnbRef.current);
              } else if (nearbyModuleRef.current) {
                setActiveFnbTenant(null);
                setLiveGameModuleId(nearbyModuleRef.current);
              }
            }
            if (circleHit) {
              if (liveGameOpenRef.current) {
                setLiveGameModuleId(null);
                setActiveFnbTenant(null);
                setShowMyTicketModal(false);
              } else if (stateSnap.droneAutoPlay) {
                setDroneAutoPlay(false);
                playProceduralChime(stateSnap.soundEnabled, 'pin');
              } else if (stateSnap.navMode !== 'orbit') {
                setNavMode('orbit');
                playProceduralChime(stateSnap.soundEnabled, 'pin');
              }
            }
          }
        }
      }

      // Camera Controls (Map Orbit / Arena Orbit / Arena Walk Mode / Arena Drone FPV + Cinematic Orbital Tour)
      if (stateSnap.viewMode === 'arena' && (stateSnap.navMode === 'walk' || stateSnap.navMode === 'drone') && anim) {
        const isDrone = stateSnap.navMode === 'drone';
        const keys = handlesObj.keysPressed;
        const touch = handlesObj.touchInput;
        let kbFwd = 0;
        let kbStrafe = 0;
        let kbYaw = 0;
        let kbAlt = 0;
        if (!liveGameOpenRef.current) {
          if (keys.KeyW || keys.ArrowUp) kbFwd += 1;
          if (keys.KeyS || keys.ArrowDown) kbFwd -= 1;
          if (keys.KeyA || keys.ArrowLeft) kbStrafe -= 1;
          if (keys.KeyD || keys.ArrowRight) kbStrafe += 1;
          if (isDrone) {
            if (keys.KeyQ) kbYaw += 1;
            if (keys.KeyE) kbYaw -= 1;
            if (keys.Space || keys.KeyR) kbAlt += 1;
            if (keys.KeyC || keys.KeyF || keys.ControlLeft) kbAlt -= 1;
          }
        }

        const analogFwd = liveGameOpenRef.current
          ? 0
          : THREE.MathUtils.clamp(kbFwd - touch.moveY - gpLy, -1.25, 1.25);
        const analogStrafe = liveGameOpenRef.current
          ? 0
          : THREE.MathUtils.clamp(kbStrafe + touch.moveX + gpLx, -1.25, 1.25);
        const boostActive =
          !liveGameOpenRef.current &&
          (Boolean(keys.ShiftLeft || keys.ShiftRight) || touch.boost || gpR1 || (!isDrone && gpR2 > 0.35));

        const manualOverrideDetected =
          Math.abs(analogFwd) > 0.14 ||
          Math.abs(analogStrafe) > 0.14 ||
          Math.abs(gpRx) > 0.16 ||
          Math.abs(gpRy) > 0.16 ||
          Math.abs(kbYaw) > 0 ||
          Math.abs(kbAlt) > 0 ||
          Math.abs(touch.altDir) > 0;

        if (isDrone && stateSnap.droneAutoPlay && manualOverrideDetected && !liveGameOpenRef.current) {
          setDroneAutoPlay(false);
        }

        if (isDrone && stateSnap.droneAutoPlay && !manualOverrideDetected) {
          // Quintic smoothstep entry ramp (3.2s) -> zero abrupt jump from Orbit/Walk/Drone start pose
          handlesObj.droneEntryElapsed = Math.min(3.2, handlesObj.droneEntryElapsed + delta);
          const et = handlesObj.droneEntryElapsed / 3.2;
          const entryEase = et * et * et * (et * (et * 6 - 15) + 10);

          // Continuous constant-arc orbital progression with subtle cosine breathing (zero step jumps)
          const uCur = handlesObj.droneTourT % 1;
          const baseRate = 0.0115;
          const smoothMod = 1 + 0.1 * Math.cos(uCur * Math.PI * 2);
          const rampSpeed = 0.18 + 0.82 * entryEase;
          handlesObj.droneTourT = (handlesObj.droneTourT + delta * baseRate * smoothMod * rampSpeed) % 1;
          const u = handlesObj.droneTourT;
          const uAhead = (u + 0.024) % 1;

          handlesObj.droneTourPosCurve.getPointAt(u, _autoPos);
          handlesObj.droneTourLookCurve.getPointAt(u, _autoLook);
          handlesObj.droneTourPosCurve.getTangentAt(u, _autoTan);
          handlesObj.droneTourPosCurve.getTangentAt(uAhead, _autoTanNext);

          _blendPos.copy(handlesObj.droneEntryStartPos).lerp(_autoPos, entryEase);
          _blendLook.copy(handlesObj.droneEntryStartLook).lerp(_autoLook, entryEase);

          // Two-stage exponential damping eliminates any micro-jerk along curve segments
          handlesObj.dronePosCur.lerp(_blendPos, 1 - Math.exp(-3.4 * delta));
          camera.position.lerp(handlesObj.dronePosCur, 1 - Math.exp(-4.0 * delta));
          const minSafeY = groundHeightAt(stateSnap.biomeId, camera.position.x, camera.position.z) + 2.6;
          if (camera.position.y < minSafeY) camera.position.y = minSafeY;

          handlesObj.droneLookCur.lerp(_blendLook, 1 - Math.exp(-2.8 * delta));

          // Ultra-gentle studio gimbal roll (max ~1.8deg) damped smoothly
          _autoCross.crossVectors(_autoTan, _autoTanNext);
          const targetGymbalRoll = THREE.MathUtils.clamp(_autoCross.y * 1.4, -0.032, 0.032) * entryEase;
          handlesObj.droneRoll = THREE.MathUtils.damp(handlesObj.droneRoll, targetGymbalRoll, 1.8, delta);

          _autoFwd.subVectors(handlesObj.droneLookCur, camera.position).normalize();
          _autoRight.crossVectors(_autoFwd, THREE.Object3D.DEFAULT_UP).normalize();
          _autoUp.crossVectors(_autoRight, _autoFwd).normalize();
          const sinR = Math.sin(handlesObj.droneRoll);
          const cosR = Math.cos(handlesObj.droneRoll);
          camera.up.set(
            _autoUp.x * cosR + _autoRight.x * sinR,
            _autoUp.y * cosR + _autoRight.y * sinR,
            _autoUp.z * cosR + _autoRight.z * sinR,
          );
          camera.lookAt(handlesObj.droneLookCur);

          // Subtle continuous cinema lens breathing (zero sudden zoom steps)
          const targetFov = 40.0 + 1.4 * Math.sin(u * Math.PI * 2);
          const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 1.4, delta);
          if (Math.abs(nextFov - camera.fov) > 0.02) {
            camera.fov = nextFov;
            camera.updateProjectionMatrix();
          }

          // Sync walkYaw & walkPitch continuously so manual pause transitions seamlessly
          handlesObj.walkYaw = Math.atan2(-_autoFwd.x, -_autoFwd.z);
          handlesObj.walkPitch = Math.asin(THREE.MathUtils.clamp(_autoFwd.y, -0.94, 0.94));
        } else {
          // Restore standard 40deg cinema FOV when manually flying
          if (Math.abs(camera.fov - 40) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, 40, 5.5, delta);
            camera.updateProjectionMatrix();
          }

          // Virtual Right Stick + Gamepad Right Stick camera rotation
          if (!liveGameOpenRef.current) {
            const lookYawRate = touch.lookX * 2.1 + gpRx * 2.35 - kbYaw * 1.65;
            const lookPitchRate = touch.lookY * 1.45 + gpRy * 1.65;
            if (Math.abs(lookYawRate) > 0.001) {
              handlesObj.walkYaw -= lookYawRate * delta;
            }
            if (Math.abs(lookPitchRate) > 0.001) {
              const maxPitch = isDrone ? 1.05 : 0.45;
              handlesObj.walkPitch = THREE.MathUtils.clamp(
                handlesObj.walkPitch - lookPitchRate * delta,
                -maxPitch,
                maxPitch,
              );
            }
          }

          if (isDrone) {
            if (handlesObj.cameraGoalPos) {
              camera.position.lerp(handlesObj.cameraGoalPos, 1 - Math.exp(-7.5 * delta));
              if (camera.position.distanceTo(handlesObj.cameraGoalPos) < 0.2) {
                handlesObj.cameraGoalPos = null;
              }
            } else {
              const maxHorizontal = boostActive ? 20.5 : 11.8;
              const maxVertical = boostActive ? 12.0 : 8.2;
              const sinY = Math.sin(handlesObj.walkYaw);
              const cosY = Math.cos(handlesObj.walkYaw);
              const desiredVx = (-sinY * analogFwd + cosY * analogStrafe) * maxHorizontal;
              const desiredVz = (-cosY * analogFwd - sinY * analogStrafe) * maxHorizontal;
              const altInput = liveGameOpenRef.current
                ? 0
                : THREE.MathUtils.clamp(kbAlt + touch.altDir + (gpR2 - gpL2) - (gpL1 ? 0.8 : 0), -1.2, 1.2);
              const desiredVy = altInput * maxVertical;

              handlesObj.droneVel.x = THREE.MathUtils.damp(handlesObj.droneVel.x, desiredVx, 6.2, delta);
              handlesObj.droneVel.y = THREE.MathUtils.damp(handlesObj.droneVel.y, desiredVy, 6.8, delta);
              handlesObj.droneVel.z = THREE.MathUtils.damp(handlesObj.droneVel.z, desiredVz, 6.2, delta);

              camera.position.x = THREE.MathUtils.clamp(
                camera.position.x + handlesObj.droneVel.x * delta,
                -38.0,
                38.0,
              );
              camera.position.z = THREE.MathUtils.clamp(
                camera.position.z + handlesObj.droneVel.z * delta,
                -34.0,
                38.0,
              );
              const floorY = groundHeightAt(stateSnap.biomeId, camera.position.x, camera.position.z) + 1.35;
              camera.position.y = THREE.MathUtils.clamp(
                camera.position.y + handlesObj.droneVel.y * delta,
                floorY,
                42.0,
              );

              // Subtle FPV banking tilt on strafe/turn
              const targetRoll = THREE.MathUtils.clamp(
                -analogStrafe * 0.075 - (touch.lookX + gpRx) * 0.035,
                -0.11,
                0.11,
              );
              handlesObj.droneRoll = THREE.MathUtils.damp(handlesObj.droneRoll, targetRoll, 7.5, delta);

              if (droneAltSpanRef.current) {
                droneAltSpanRef.current.textContent = `${camera.position.y.toFixed(1)}m`;
              }
              if (droneSpeedSpanRef.current) {
                const spd = handlesObj.droneVel.length();
                droneSpeedSpanRef.current.textContent = `${spd.toFixed(1)} m/s`;
              }
              if (droneHorizonRef.current) {
                const deg = (handlesObj.droneRoll * 180) / Math.PI;
                droneHorizonRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
              }
            }
          } else {
            camera.up.set(0, 1, 0);
            const moveSpeed = (boostActive ? 10.6 : 7.2) * delta;
            if (handlesObj.cameraGoalPos) {
              camera.position.lerp(handlesObj.cameraGoalPos, 1 - Math.exp(-8 * delta));
              if (camera.position.distanceTo(handlesObj.cameraGoalPos) < 0.15) {
                handlesObj.cameraGoalPos = null;
              }
            } else {
              const sinY = Math.sin(handlesObj.walkYaw);
              const cosY = Math.cos(handlesObj.walkYaw);
              const stepX = (-sinY * analogFwd + cosY * analogStrafe) * moveSpeed;
              const stepZ = (-cosY * analogFwd - sinY * analogStrafe) * moveSpeed;
              const rawX = THREE.MathUtils.clamp(camera.position.x + stepX, -22.5, 22.5);
              let rawZ = THREE.MathUtils.clamp(camera.position.z + stepZ, -19.0, 20.6);

              // Soft South Gate barrier until user scans their QR e-ticket
              if (!gateUnlockedRef.current && camera.position.z >= 16.9 && rawZ < 17.2 && Math.abs(rawX) < 5.0) {
                rawZ = 17.2;
                const nowMs = performance.now();
                if (nowMs - lastGateToastMsRef.current > 3500) {
                  lastGateToastMsRef.current = nowMs;
                  toast.info(
                    liveBoardPayloadRef.current.langId === 'id'
                      ? 'Tekan E untuk tampilkan Tiket QR, lalu scan pakai HP!'
                      : 'Press E to show your QR Ticket, then scan with your phone!',
                  );
                }
              }

              const camRes = anim.obstacles.resolve(rawX, rawZ, 0.45, activeModuleBoxes);
              camera.position.x = camRes.x;
              camera.position.z = camRes.z;
              const targetEyeY = groundHeightAt(stateSnap.biomeId, camRes.x, camRes.z) + 1.75;
              camera.position.y = THREE.MathUtils.damp(camera.position.y, targetEyeY, 10, delta);
            }
          }
        }

        // Proximity check for both 6 purple F&B tenants (direct POSFly ordering) and TixFly booths
        const canInteractAtHeight =
          !isDrone || camera.position.y - groundHeightAt(stateSnap.biomeId, camera.position.x, camera.position.z) < 6.8;
        let closestMod: GameModuleId | null = null;
        let closestFnb: FnbTenantSpec | null = null;
        let closestDistSq = 4.9 * 4.9;
        let fnbBestDistSq = 4.25 * 4.25;

        if (canInteractAtHeight && !stateSnap.droneAutoPlay) {
          for (let i = 0; i < FNB_TENANTS.length; i++) {
            const t = FNB_TENANTS[i];
            const dx = camera.position.x - t.x;
            const dz = camera.position.z - (t.z - 0.8);
            const dSq = dx * dx + dz * dz;
            if (dSq < fnbBestDistSq) {
              fnbBestDistSq = dSq;
              closestFnb = t;
            }
          }

          if (stateSnap.simulationMode === 'tixfly') {
            const activePlots = BIOMES[stateSnap.biomeId].plots;
            for (let i = 0; i < activePlots.length; i++) {
              const p = activePlots[i];
              if (!stateSnap.placedModules.includes(p.moduleId)) continue;
              const dx = camera.position.x - p.x;
              const dz = camera.position.z - p.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < closestDistSq) {
                closestDistSq = dSq;
                closestMod = p.moduleId;
              }
            }
          }

          // If gate is still locked and player is standing near South Gate arch, prioritize gate scan prompt in Walk Mode
          if (!isDrone && !gateUnlockedRef.current && camera.position.z >= 15.6 && Math.abs(camera.position.x) < 5.2) {
            closestMod = 'qrCheckin';
            closestFnb = null;
          } else if (closestFnb && (!closestMod || fnbBestDistSq < closestDistSq * 0.95)) {
            closestMod = null;
          } else {
            closestFnb = null;
          }
        }

        if (closestMod !== nearbyModuleRef.current) {
          nearbyModuleRef.current = closestMod;
          setNearbyModuleId(closestMod);
        }
        if ((closestFnb?.id ?? null) !== (nearbyFnbRef.current?.id ?? null)) {
          nearbyFnbRef.current = closestFnb;
          setNearbyFnbTenant(closestFnb);
        }

        if (!stateSnap.droneAutoPlay) {
          if (isDrone) {
            const sinY = Math.sin(handlesObj.walkYaw);
            const cosY = Math.cos(handlesObj.walkYaw);
            camera.up.set(
              cosY * Math.sin(handlesObj.droneRoll),
              Math.cos(handlesObj.droneRoll),
              -sinY * Math.sin(handlesObj.droneRoll),
            );
          } else {
            camera.up.set(0, 1, 0);
          }

          _lookTarget.set(
            camera.position.x - Math.sin(handlesObj.walkYaw) * Math.cos(handlesObj.walkPitch) * 6,
            camera.position.y + Math.sin(handlesObj.walkPitch) * 6,
            camera.position.z - Math.cos(handlesObj.walkYaw) * Math.cos(handlesObj.walkPitch) * 6,
          );
          camera.lookAt(_lookTarget);
        }
      } else {
        camera.up.set(0, 1, 0);
        // Allow PS5 DualSense sticks to smoothly orbit horizontally, pitch vertically & zoom in Overview & 3D Map modes
        if (
          !stateSnap.showEventTypePicker &&
          !liveGameOpenRef.current &&
          (gpLx || gpLy || gpRx || gpRy || gpR2 || gpL2)
        ) {
          _orbitOffset.copy(camera.position).sub(controls.target);
          const yawTurn = (gpRx * 1.65 + (stateSnap.viewMode === 'arena' ? gpLx * 0.75 : 0)) * delta;
          if (Math.abs(yawTurn) > 0.0004) {
            _orbitOffset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yawTurn);
          }
          const pitchTurn = gpRy * 1.15 * delta;
          if (Math.abs(pitchTurn) > 0.0004) {
            _orbitRight.crossVectors(_orbitOffset, THREE.Object3D.DEFAULT_UP).normalize();
            if (_orbitRight.lengthSq() > 0.001) {
              const curPolar = Math.acos(
                THREE.MathUtils.clamp(_orbitOffset.y / Math.max(_orbitOffset.length(), 0.001), -1, 1),
              );
              const nextPolar = THREE.MathUtils.clamp(
                curPolar - pitchTurn,
                controls.minPolarAngle,
                controls.maxPolarAngle,
              );
              _orbitOffset.applyAxisAngle(_orbitRight, nextPolar - curPolar);
            }
          }
          const zoomDelta = (gpLy * 14 + (gpL2 - gpR2) * 16) * delta;
          if (Math.abs(zoomDelta) > 0.001) {
            const nextLen = THREE.MathUtils.clamp(
              _orbitOffset.length() + zoomDelta,
              controls.minDistance,
              controls.maxDistance,
            );
            _orbitOffset.setLength(nextLen);
          }
          camera.position.copy(controls.target).add(_orbitOffset);
        }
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
        sunLight.intensity = THREE.MathUtils.lerp(bCfg.sunIntensity * 1.06, 0.38, nm);
        sunLight.position.set(
          THREE.MathUtils.lerp(-26, -16, nm),
          THREE.MathUtils.lerp(13.5, 24, nm),
          THREE.MathUtils.lerp(14, -14, nm),
        );

        hemiLight.color.copy(_dayHemiSky).lerp(_nightHemiSky, nm);
        hemiLight.groundColor.copy(_dayHemiGnd).lerp(_nightHemiGnd, nm);
        hemiLight.intensity = THREE.MathUtils.lerp(0.78, 0.38, nm);

        rimLight.color.copy(_soreRim).lerp(_nightRim, nm);
        rimLight.intensity = THREE.MathUtils.lerp(0.74, 0.48, nm);
        scene.environmentIntensity = THREE.MathUtils.lerp(0.44, 0.26, nm);
        renderer.toneMappingExposure = THREE.MathUtils.lerp(0.96, 1.09, nm);
        skyDome.uniforms.uNightMix.value = nm;

        const nightActive = nm > 0.003;
        if (nightActive) {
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
        } else if (lastNightWasActive) {
          istoraSpotLeft.intensity = 0;
          istoraSpotRight.intensity = 0;
        }

        if (anim) {
          // 1. Always-active Cinematic Stage Volumetric Spotlights (subtle atmospheric haze by day, dramatic concert beams at night!)
          for (let i = 0; i < anim.beamFixtures.length; i++) {
            const f = anim.beamFixtures[i];
            const t = elapsed * f.sweepSpeed + f.phase;
            f.pivot.rotation.y = f.baseYaw + Math.sin(t) * f.sweepAmpYaw;
            f.pivot.rotation.x = f.basePitch + Math.sin(t * 0.72 + 1.1) * f.sweepAmpPitch;

            const cMix = 0.5 + 0.5 * Math.sin(elapsed * 0.25 + f.phase);
            _tmpCol.copy(f.colorA).lerp(f.colorB, cMix);
            f.beamUniforms.uColor.value.copy(_tmpCol);
            f.beamUniforms.uTime.value = elapsed;
            const breathe = 0.88 + 0.12 * Math.sin(elapsed * 0.7 + f.phase);
            // Soft visible volumetric shaft even during golden-hour daytime (0.28x), booming at night (1.42x)
            const timeScale = THREE.MathUtils.lerp(0.28, 1.42, nm);
            f.beamUniforms.uOpacity.value = timeScale * f.maxOpacity * breathe;

            for (let c = 0; c < f.pivot.children.length; c++) {
              const child = f.pivot.children[c];
              if (child instanceof THREE.Mesh && child.material instanceof THREE.ShaderMaterial) {
                child.visible = true;
              }
            }

            f.lensMat.color.copy(_tmpCol);
            f.lensMat.emissive.copy(_tmpCol);
            f.lensMat.emissiveIntensity = THREE.MathUtils.lerp(0.85, 3.0, nm);
          }

          // 2. Atmospheric Volumetric Sunbeams (Golden-Hour God Rays -> Night Moonlight/Concert Haze Shafts)
          const isIndoorBiome = stateSnap.biomeId === 'indoor';
          _tmpCol
            .copy(isIndoorBiome ? _volIndoorDayCol : _volDaySunCol)
            .lerp(isIndoorBiome ? _volIndoorNightCol : _volNightMoonCol, nm);
          for (let i = 0; i < anim.volumetricShafts.length; i++) {
            const sh = anim.volumetricShafts[i];
            sh.uniforms.uTime.value = elapsed;
            sh.uniforms.uColor.value.copy(_tmpCol);
            const targetOp = THREE.MathUtils.lerp(sh.dayOpacity, sh.nightOpacity, nm);
            const sway = 0.84 + 0.16 * Math.sin(elapsed * 0.42 + sh.phase);
            sh.uniforms.uOpacity.value = targetOp * sway;
          }

          // 3. Illuminated Volumetric Dust Motes drifting through sunbeams & stage spotlights
          const vDust = anim.volumetricDust;
          const dPosAttr = vDust.points.geometry.getAttribute('position') as THREE.BufferAttribute;
          const dArr = dPosAttr.array as Float32Array;
          const dBase = vDust.basePositions;
          const dPhases = vDust.phases;
          for (let i = 0; i < dPhases.length; i++) {
            const idx3 = i * 3;
            const ph = dPhases[i];
            dArr[idx3] = dBase[idx3] + Math.sin(elapsed * 0.35 + ph) * 0.55;
            dArr[idx3 + 1] = dBase[idx3 + 1] + Math.sin(elapsed * 0.48 + ph * 1.4) * 0.42;
            dArr[idx3 + 2] = dBase[idx3 + 2] + Math.cos(elapsed * 0.31 + ph) * 0.55;
          }
          dPosAttr.needsUpdate = true;
          vDust.material.color.copy(_dustDayCol).lerp(_dustNightCol, nm);
          vDust.material.opacity =
            THREE.MathUtils.lerp(vDust.dayOpacity, vDust.nightOpacity, nm) *
            (0.86 + 0.14 * Math.sin(elapsed * 0.85));

          if (nightActive) {
            for (let i = 0; i < anim.nightPointLights.length; i++) {
              const pl = anim.nightPointLights[i];
              const pulse = 0.86 + 0.14 * Math.sin(elapsed * 0.9 + pl.phase);
              pl.light.intensity = nm * pl.maxIntensity * pulse;
              if (pl.altColor) {
                const cm = 0.5 + 0.5 * Math.sin(elapsed * 0.22 + pl.phase);
                pl.light.color.copy(pl.baseColor).lerp(pl.altColor, cm);
              }
            }
          } else if (lastNightWasActive) {
            for (let i = 0; i < anim.nightPointLights.length; i++) {
              anim.nightPointLights[i].light.intensity = 0;
            }
          }

          if (nightActive || lastNightWasActive) {
            for (let i = 0; i < anim.nightGlows.length; i++) {
              const ng = anim.nightGlows[i];
              ng.mat.emissiveIntensity = THREE.MathUtils.lerp(ng.dayEmissive, ng.nightEmissive, nm);
            }
          }

          if (anim.starField) {
            const showStars = nm > 0.01;
            anim.starField.visible = showStars;
            if (showStars) {
              const sm = anim.starField.material as THREE.PointsMaterial;
              sm.opacity = nm * (0.78 + 0.14 * Math.sin(elapsed * 1.1));
              anim.starField.rotation.y = elapsed * 0.008;
            }
          }

          if (anim.sunsetSun && (nightActive || lastNightWasActive)) {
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
        lastNightWasActive = nightActive;
      } else {
        istoraSpotLeft.intensity = 0;
        istoraSpotRight.intensity = 0;
        scene.environmentIntensity = 0.46;
        renderer.toneMappingExposure = 0.96;
        skyDome.uniforms.uNightMix.value = 0;
      }

      if (ssaoPipeline) {
        ssaoPipeline.render(scene, camera, stateSnap.viewMode === 'arena' ? nm : 0);
      } else {
        renderer.render(scene, camera);
      }

      if (!isTabVisible || !isInViewport) {
        loopRunning = false;
        return;
      }
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    const startLoopIfActive = () => {
      if (disposed || loopRunning || !isTabVisible || !isInViewport) return;
      loopRunning = true;
      clock.getDelta();
      lastTickNow = performance.now();
      tick();
    };

    const stopLoop = () => {
      loopRunning = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && isInViewport) {
        startLoopIfActive();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isInViewport = entry.isIntersecting;
        if (isInViewport && isTabVisible) {
          startLoopIfActive();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    const waitInitFrames = (count = 2) =>
      new Promise<void>((resolve) => {
        let left = count;
        const step = () => {
          left -= 1;
          if (left <= 0 || disposed) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

    void (async () => {
      const initId = langId === 'id';
      setSceneLoading({
        active: true,
        progress: 22,
        title: initId ? 'Menyiapkan simulator 3D' : 'Preparing 3D simulator',
        subtitle: initId ? 'Menyiapkan mesin WebGL & langit 3D…' : 'Initializing WebGL & 3D sky…',
      });
      await waitInitFrames(2);
      if (disposed) return;

      setSceneLoading({
        active: true,
        progress: 48,
        title: initId ? 'Menyiapkan simulator 3D' : 'Preparing 3D simulator',
        subtitle: initId ? 'Meracik pencahayaan & refleksi…' : 'Baking studio lighting & reflections…',
      });
      await waitInitFrames(2);
      if (disposed) return;

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();

      setSceneLoading({
        active: true,
        progress: 72,
        title: initId ? 'Menyiapkan simulator 3D' : 'Preparing 3D simulator',
        subtitle: initId ? 'Menyiapkan peta Jabodetabek 3D…' : 'Building 3D Jabodetabek venue map…',
      });
      await waitInitFrames(2);
      if (disposed) return;

      rebuildJabodetabekMap(langId);
      initialMapBuiltRef.current = true;
      if (sceneStateRef.current.viewMode === 'arena') {
        rebuildBiomeInScene(sceneStateRef.current.biomeId, sceneStateRef.current.eventType, langId);
        mapContainer.visible = false;
        worldContainer.visible = true;
        modulesContainer.visible = sceneStateRef.current.simulationMode === 'tixfly';
      }

      setSceneLoading({
        active: true,
        progress: 92,
        title: initId ? 'Menyiapkan simulator 3D' : 'Preparing 3D simulator',
        subtitle: initId ? 'Menghaluskan shader & bayangan…' : 'Compiling shaders & shadows…',
      });
      await waitInitFrames(2);
      if (disposed) return;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      startLoopIfActive();

      setSceneLoading((s) => ({ ...s, progress: 100 }));
      await waitInitFrames(3);
      if (!disposed) {
        setSceneLoading((s) => ({ ...s, active: false }));
      }
    })();

    return () => {
      disposed = true;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver.disconnect();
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
      disposeResourceSet({
        geometries: skyTracker.geometries,
        materials: skyTracker.materials,
        textures: skyTracker.textures,
      });
      envTex?.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      threeHandlesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionPopupAboveBooth, rebuildBiomeInScene, rebuildJabodetabekMap]);

  // Keep twin flanking 3D leaderboard screens synced live with Firestore & Google auth state
  useEffect(() => {
    const h = threeHandlesRef.current;
    if (!h?.worldAnim?.leaderboardScreens) return;
    h.worldAnim.leaderboardScreens.update({
      spenderRows: spenderBoard,
      pointsRows: pointsBoard,
      currentUid: liveUser?.uid ?? null,
      isSignedIn: Boolean(liveUser && liveUser.emailVerified),
      langId,
    });
  }, [spenderBoard, pointsBoard, liveUser, langId, selectedBiome, eventType, viewMode]);

  // Clear nearby prompts whenever returning to orbit overview
  useEffect(() => {
    if (navMode === 'orbit') {
      nearbyModuleRef.current = null;
      nearbyFnbRef.current = null;
      setNearbyModuleId(null);
      setNearbyFnbTenant(null);
    }
  }, [navMode]);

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

  const waitPaintFrames = useCallback(
    (count = 2) =>
      new Promise<void>((resolve) => {
        let rem = count;
        const step = () => {
          rem -= 1;
          if (rem <= 0) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    [],
  );

  const launchArenaWithProgress = useCallback(
    async (
      targetBiome: BiomeId,
      targetEventType: EventTypeId,
      language: 'en' | 'id',
      resetModules = true,
    ) => {
      const h = threeHandlesRef.current;
      if (!h) {
        setViewMode('arena');
        return;
      }

      const biomeLabel = BIOMES[targetBiome].name[language];
      const eventLabel = EVENT_TYPES[targetEventType].shortName[language];
      loadingArenaRef.current = true;

      setSceneLoading({
        active: true,
        progress: 18,
        title: language === 'id' ? 'Menyiapkan venue kamu' : 'Preparing your venue',
        subtitle: `${biomeLabel} · ${eventLabel}`,
      });
      await waitPaintFrames(2);

      setSceneLoading({
        active: true,
        progress: 46,
        title: language === 'id' ? 'Menyiapkan venue kamu' : 'Preparing your venue',
        subtitle:
          language === 'id'
            ? 'Membangun panggung, arena & booth F&B…'
            : 'Building stage, plaza & F&B booths…',
      });
      await waitPaintFrames(2);

      const desiredArenaKey = `${targetBiome}:${targetEventType}:${language}`;
      if (h.builtArenaKey !== desiredArenaKey) {
        rebuildBiomeInScene(targetBiome, targetEventType, language);
      }

      setSceneLoading({
        active: true,
        progress: 82,
        title: language === 'id' ? 'Menyiapkan venue kamu' : 'Preparing your venue',
        subtitle:
          language === 'id'
            ? 'Menempatkan seluruh modul ekosistem TixFly…'
            : 'Placing TixFly ecosystem stations…',
      });
      await waitPaintFrames(2);

      setSelectedBiome(targetBiome);
      setEventType(targetEventType);
      if (resetModules) {
        setSimulationMode('tixfly');
        setPlacedModules(getModuleIdsForEventType(targetEventType));
      }
      setHoveredModuleId(null);
      setPinnedModuleId(null);
      setShowImpactModal(false);
      setControlsCollapsed(true);
      setTimeOfDay('day');
      setDroneAutoPlay(false);
      setNavMode('orbit');
      setViewMode('arena');

      if (!isSoftwareGlRef.current) {
        h.mapContainer.visible = false;
        h.worldContainer.visible = true;
        h.modulesContainer.visible = resetModules || sceneStateRef.current.simulationMode === 'tixfly';
        h.renderer.compile(h.scene, h.camera);
      }

      setSceneLoading((s) => ({ ...s, progress: 100 }));
      await waitPaintFrames(3);

      loadingArenaRef.current = false;
      setSceneLoading((s) => ({ ...s, active: false }));
      playProceduralChime(sceneStateRef.current.soundEnabled, 'solve');
    },
    [rebuildBiomeInScene, waitPaintFrames],
  );

  launchArenaRef.current = (b, ev, lang, resetModules = true) => {
    void launchArenaWithProgress(b, ev, lang, resetModules);
  };

  const enterSelectedArena = () => {
    void launchArenaWithProgress(selectedBiome, eventType, langId, true);
  };

  const returnToJabodetabekMap = () => {
    setDroneAutoPlay(false);
    setNavMode('orbit');
    setHoveredModuleId(null);
    setPinnedModuleId(null);
    setShowImpactModal(false);
    setViewMode('map');
    playProceduralChime(soundEnabled, 'pin');
  };

  const resetCameraToIso = () => {
    setDroneAutoPlay(false);
    setNavMode('orbit');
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
      className="relative mx-auto aspect-video w-full max-w-[min(100%,calc((100dvh-108px)*16/9))] min-h-[260px]"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[85] bg-black/70 backdrop-blur-[2px] transition-opacity duration-300 ${
          isFullscreen && !nativeFsActiveRef.current ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <section
        ref={arenaSectionRef}
        tabIndex={0}
        aria-label="TixFly 3D Voxel Ecosystem Simulator"
        className={`overflow-hidden bg-[#0C4C80] outline-none transition-[border-radius,transform] duration-300 ease-out ${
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

      {/* Smooth Staged 3D Loading Overlay */}
      <div
        aria-live="polite"
        aria-busy={sceneLoading.active}
        className={`absolute inset-0 z-50 flex items-center justify-center bg-[#0B091A]/88 px-4 backdrop-blur-md transition-opacity duration-300 ${
          sceneLoading.active ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="w-[min(420px,100%)] rounded-2xl border border-white/12 bg-[#141129]/95 p-6 text-white shadow-2xl">
          <div className="text-xs font-bold text-[#B6F51B]">
            TixFly 3D Simulator
          </div>
          <h2 className="mt-1 text-lg font-extrabold tracking-tight text-white sm:text-xl">
            {sceneLoading.title}
          </h2>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6043E8] to-[#B6F51B] transition-[width] duration-300 ease-out"
              style={{ width: `${sceneLoading.progress}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="truncate text-white/70">{sceneLoading.subtitle}</span>
            <span className="shrink-0 font-extrabold text-[#B6F51B] tabular-nums">
              {sceneLoading.progress}%
            </span>
          </div>
        </div>
      </div>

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
          {/* SLIM TOP BAR: Venue Switcher (Left) + Unified Login/Ticket, Mode, Report, Fullscreen, Play (Right) */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
            {/* Left Slim Pill (hidden during Play cinema tour for zero obstruction) */}
            <div
              className={`flex h-9 items-center gap-1 rounded-full border border-border/80 bg-surface/92 px-1.5 text-ink shadow-md backdrop-blur-md transition-opacity duration-200 ${
                droneAutoPlay ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={returnToJabodetabekMap}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-surface2 px-2.5 text-[11px] font-bold text-ink transition-colors hover:bg-brand hover:text-white whitespace-nowrap shrink-0"
              >
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>{isId ? 'Peta' : 'Map'}</span>
              </button>

              <span className="max-w-[115px] truncate px-1.5 text-xs font-extrabold text-ink sm:max-w-[165px]">
                {activeRegionMeta.areaLabel}
              </span>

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

            {/* Right Slim Cluster */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {!droneAutoPlay && (
                <>
                  {/* Single Unified Auth / Ticket Pill */}
                  {liveUser && liveUser.emailVerified ? (
                    <button
                      type="button"
                      onClick={() => setShowMyTicketModal(true)}
                      title={isId ? 'Lihat Tiket QR & Poin' : 'View QR Ticket & Points'}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-extrabold shadow-md backdrop-blur-md transition whitespace-nowrap ${
                        gateUnlocked
                          ? 'border-emerald-400/50 bg-[#121024]/90 text-emerald-300 hover:bg-[#191633]'
                          : 'border-[#B6F51B]/60 bg-[#121024]/90 text-[#D9FF7A] hover:bg-[#191633]'
                      }`}
                    >
                      <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="tabular-nums">
                        {(myPoints?.gamificationPoints ?? 0).toLocaleString('id-ID')}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openLoginModal()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-surface/92 px-3 text-[11px] font-extrabold text-ink shadow-md backdrop-blur-md transition hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap"
                    >
                      <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isId ? 'Login' : 'Sign In'}</span>
                    </button>
                  )}

                  {/* Compact Mode Switch */}
                  <div className="hidden h-9 items-center rounded-full border border-border/80 bg-surface/92 p-0.5 shadow-md backdrop-blur-md sm:flex">
                    <button
                      type="button"
                      onClick={() => {
                        setSimulationMode('tixfly');
                        playProceduralChime(soundEnabled, 'solve');
                      }}
                      className={`inline-flex h-7 items-center rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                        simulationMode === 'tixfly'
                          ? 'bg-brand text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      TixFly
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSimulationMode('manual');
                        setHoveredModuleId(null);
                        setPinnedModuleId(null);
                        playProceduralChime(soundEnabled, 'remove');
                      }}
                      className={`inline-flex h-7 items-center rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                        simulationMode === 'manual'
                          ? 'bg-red-600 text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      Manual
                    </button>
                  </div>

                  {/* Compact Leaderboard & History Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeaderboardModal(true);
                      playProceduralChime(soundEnabled, 'pin');
                    }}
                    title={isId ? 'Leaderboard & Riwayat' : 'Leaderboard & History'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-surface/92 text-ink shadow-md backdrop-blur-md transition hover:border-brand hover:text-brand dark:hover:text-lime shrink-0"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  </button>

                  {/* Report Summary Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowReportSummaryModal(true);
                      playProceduralChime(soundEnabled, 'pin');
                    }}
                    title={isId ? 'Rekap Report' : 'Report Summary'}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-3 text-[11px] font-extrabold text-white shadow-md transition-opacity hover:opacity-95 whitespace-nowrap"
                  >
                    <FileBarChart2 className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                    <span className="hidden md:inline">{isId ? 'Report' : 'Report'}</span>
                  </button>

                  {/* Fullscreen Toggle */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? (isId ? 'Keluar Full Screen' : 'Exit Full Screen') : isId ? 'Mode Full Screen' : 'Full Screen'}
                    aria-pressed={isFullscreen}
                    title={isFullscreen ? (isId ? 'Keluar Full Screen (Esc)' : 'Exit Full Screen (Esc)') : isId ? 'Layar Penuh' : 'Full Screen'}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all shrink-0 ${
                      isFullscreen
                        ? 'border-lime/70 bg-brand text-lime hover:opacity-95'
                        : 'border-border/80 bg-surface/92 text-ink hover:border-brand hover:text-brand dark:hover:text-lime'
                    }`}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </>
              )}

              {/* Top-Right Cinematic Orbital Drone Play / Pause Button */}
              <button
                type="button"
                onClick={toggleDroneAutoTour}
                aria-pressed={droneAutoPlay}
                title={
                  droneAutoPlay
                    ? isId
                      ? 'Jeda Tur Drone Sinematik'
                      : 'Pause Cinematic Drone Tour'
                    : isId
                      ? 'Putar Tur Drone Orbital Sinematik'
                      : 'Play Cinematic Orbital Drone Tour'
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-black shadow-md backdrop-blur-md transition-all whitespace-nowrap shrink-0 ${
                  droneAutoPlay
                    ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0B091A] ring-2 ring-[#B6F51B]/40 hover:brightness-105'
                    : 'border-brand/70 bg-brand text-white hover:bg-brand-hover'
                }`}
              >
                {droneAutoPlay ? (
                  <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current text-lime" aria-hidden="true" />
                )}
                <span>{droneAutoPlay ? (isId ? 'Jeda' : 'Pause') : 'Play'}</span>
              </button>
            </div>
          </div>

          {/* MANUAL MODE COMPARISON BANNER (ONLY WHEN TOGGLED OFF) */}
          {simulationMode === 'manual' && (
            <div className="pointer-events-none absolute left-1/2 top-[56px] z-10 -translate-x-1/2">
              <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-red-500/45 bg-surface/95 px-3.5 py-1 text-[11px] font-bold text-ink shadow-lg backdrop-blur-md whitespace-nowrap">
                <span className="text-red-600 dark:text-red-400">
                  {isId ? 'Mode Manual (Tanpa TixFly)' : 'Manual Mode (No TixFly)'}
                </span>
                <button
                  type="button"
                  onClick={() => setSimulationMode('tixfly')}
                  className="rounded-full bg-lime px-2.5 py-0.5 text-[10px] font-extrabold text-black"
                >
                  {isId ? 'Aktifkan' : 'Enable'}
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
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLiveGameModuleId(inspectedModuleMeta.id)}
                    className="inline-flex h-6 items-center gap-1 rounded-full bg-lime px-2.5 text-[10px] font-black text-black hover:brightness-105"
                  >
                    {liveUser && liveUser.emailVerified ? (
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    )}
                    <span>{isId ? 'Mainkan' : 'Play Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => focusCameraOnZone(inspectedModuleMeta.id)}
                    className="inline-flex h-6 items-center gap-1 rounded-full border border-border bg-surface2 px-2 text-[10px] font-bold text-ink hover:border-brand"
                  >
                    <Eye className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>{isId ? 'Zoom' : 'Focus'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* SIMPLIFIED BOTTOM BAR + COLLAPSIBLE ECOSYSTEM DRAWER              */}
          {/* ================================================================= */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
            {/* Walk / Drone Proximity Interaction Prompt — stacked cleanly above bottom bar */}
            {viewMode === 'arena' &&
              (walkMode || droneMode) &&
              (nearbyFnbTenant || nearbyModuleId) &&
              !liveGameModuleId &&
              !activeFnbTenant &&
              !showMyTicketModal && (
                <button
                  type="button"
                  onClick={() => {
                    if (nearbyFnbTenant) {
                      setLiveGameModuleId(null);
                      setActiveFnbTenant(nearbyFnbTenant);
                    } else if (nearbyModuleId) {
                      setActiveFnbTenant(null);
                      setLiveGameModuleId(nearbyModuleId);
                    }
                  }}
                  className="pointer-events-auto mb-2 inline-flex items-center gap-2.5 rounded-full border border-[#B6F51B]/75 bg-[#121024]/95 px-5 py-2.5 text-sm font-black text-white shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:scale-[1.03]"
                >
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#B6F51B] text-xs font-black text-[#0F0D24]">
                    E
                  </span>
                  <span>
                    {nearbyFnbTenant
                      ? isId
                        ? `Order di ${nearbyFnbTenant.name} (POSFly)`
                        : `Order at ${nearbyFnbTenant.name} (POSFly)`
                      : nearbyModuleId === 'qrCheckin' && !gateUnlocked
                        ? isId
                          ? 'Tampilkan Tiket QR Gate'
                          : 'Show Gate QR Ticket'
                        : liveUser && liveUser.emailVerified
                          ? isId
                            ? `Mainkan ${GAME_MODULES[nearbyModuleId!].shortName}`
                            : `Play ${GAME_MODULES[nearbyModuleId!].shortName}`
                          : isId
                            ? `Login · ${GAME_MODULES[nearbyModuleId!].shortName}`
                            : `Sign In · ${GAME_MODULES[nearbyModuleId!].shortName}`}
                  </span>
                  {liveUser && liveUser.emailVerified ? (
                    nearbyFnbTenant ? (
                      <ShoppingBag className="h-4 w-4 text-[#FDBA74]" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-[#B6F51B]" />
                    )
                  ) : (
                    <Lock className="h-4 w-4 text-[#FDBA74]" />
                  )}
                </button>
              )}

            {/* Collapsible Ecosystem Feature Drawer (Closed by Default) */}
            <div
              className={`mb-2 w-full max-w-[1060px] overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                controlsCollapsed
                  ? 'pointer-events-none max-h-0 opacity-0'
                  : 'pointer-events-auto max-h-[min(380px,62%)] opacity-100'
              }`}
            >
              <div className="w-full rounded-[20px] border border-border bg-surface/95 p-3 text-ink shadow-[0_20px_50px_-14px_rgba(0,0,0,0.45)] backdrop-blur-md">
                {/* Row 1: Category tabs + presets + Impact Report */}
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
                      onClick={() => setShowEventTypePicker(true)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-surface2 px-2.5 text-[10px] font-bold text-ink hover:border-brand whitespace-nowrap"
                    >
                      {renderEventTypeIcon(eventType, 'h-3 w-3')}
                      <span>{activeEventType.shortName[langId]}</span>
                    </button>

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
                      onClick={() => setShowImpactModal(true)}
                      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-lime px-3 text-[11px] font-extrabold text-black shadow-sm transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0"
                    >
                      <BarChart3 className="h-3 w-3" aria-hidden="true" />
                      <span>{isId ? 'Dampak' : 'Impact'}</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: Hoverable & Clickable Feature Chips */}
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

            {/* Always-Visible Slim Bottom Control Bar (hidden cleanly during Play cinema tour) */}
            {!droneAutoPlay && (
            <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-border/80 bg-surface/92 p-1 text-ink shadow-lg backdrop-blur-md">
              {/* 3-Way Camera Mode Segmented Control: Overview | Walk | Drone */}
              <div className="flex items-center gap-0.5 rounded-full bg-surface2/85 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setNavMode('orbit');
                    playProceduralChime(soundEnabled, 'pin');
                  }}
                  title={isId ? 'Kamera Overview' : 'Overview Camera'}
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    navMode === 'orbit'
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{isId ? 'Overview' : 'Orbit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNavMode((m) => (m === 'walk' ? 'orbit' : 'walk'));
                    playProceduralChime(soundEnabled, 'pin');
                  }}
                  title={isId ? 'Mode Jalan (WASD / Joystik / PS5)' : 'Walk Mode (WASD / Joystick / PS5)'}
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    walkMode
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Footprints className={`h-3.5 w-3.5 ${walkMode ? 'text-lime' : ''}`} aria-hidden="true" />
                  <span>{isId ? 'Jalan' : 'Walk'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNavMode((m) => (m === 'drone' ? 'orbit' : 'drone'));
                    playProceduralChime(soundEnabled, 'pin');
                  }}
                  title={isId ? 'Kamera Drone FPV (Joystik / Space-C / PS5)' : 'Drone FPV Camera (Joystick / Space-C / PS5)'}
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                    droneMode
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Crosshair className={`h-3.5 w-3.5 ${droneMode ? 'text-lime' : ''}`} aria-hidden="true" />
                  <span>Drone</span>
                </button>
              </div>

              <span className="h-4 w-px bg-border" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setControlsCollapsed((v) => !v)}
                aria-label={controlsCollapsed ? 'Show ecosystem dock' : 'Hide ecosystem dock'}
                className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  !controlsCollapsed
                    ? 'bg-brand/15 text-brand dark:text-lime'
                    : 'text-ink hover:bg-surface2'
                }`}
              >
                {controlsCollapsed ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isId ? `Fitur (${placedModules.length})` : `Features (${placedModules.length})`}
                </span>
              </button>

              {(walkMode || droneMode) && (
                <>
                  <span className="h-4 w-px bg-border" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setShowOnScreenSticks((v) => !v)}
                    aria-pressed={showOnScreenSticks}
                    title={
                      showOnScreenSticks
                        ? isId
                          ? 'Sembunyikan Joystik Layar'
                          : 'Hide Virtual Joysticks'
                        : isId
                          ? 'Tampilkan Joystik Layar'
                          : 'Show Virtual Joysticks'
                    }
                    className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      showOnScreenSticks
                        ? 'bg-lime text-black'
                        : 'text-muted hover:bg-surface2 hover:text-ink'
                    }`}
                  >
                    <span>{isId ? 'Joystik' : 'Sticks'}</span>
                  </button>
                </>
              )}

              <span className="h-4 w-px bg-border" aria-hidden="true" />

              <button
                type="button"
                onClick={() => setShowGamepadLegend((v) => !v)}
                aria-pressed={showGamepadLegend}
                title={
                  gamepadInfo.connected
                    ? `PS5 DualSense / Gamepad: ${gamepadInfo.name ?? 'Connected'}`
                    : isId
                      ? 'Panduan Kontroler & Stik PS5'
                      : 'PS5 DualSense & Controls Guide'
                }
                className={`inline-flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                  gamepadInfo.connected
                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-lime'
                    : showGamepadLegend
                      ? 'bg-brand/15 text-brand dark:text-lime'
                      : 'text-muted hover:bg-surface2 hover:text-ink'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                {gamepadInfo.connected && <span className="hidden md:inline">PS5</span>}
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label="Toggle audio"
                title={soundEnabled ? (isId ? 'Matikan Suara' : 'Mute Audio') : isId ? 'Aktifkan Suara' : 'Unmute Audio'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-ink"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={resetCameraToIso}
                aria-label="Reset camera view"
                title={isId ? 'Reset Kamera' : 'Reset Camera'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-brand dark:hover:text-lime"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            )}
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
      {showReportSummaryModal && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* Digital Live Event E-Ticket QR Modal */}
      {showMyTicketModal && (
        <Suspense fallback={null}>
          <MyTicketModal
            isOpen={showMyTicketModal}
            onClose={() => setShowMyTicketModal(false)}
            user={liveUser}
            gateUnlocked={gateUnlocked}
            gatePass={gatePass}
            gatePassLoading={gatePassLoading}
            langId={langId}
            onResetGatePass={handleResetGatePass}
          />
        </Suspense>
      )}

      {/* Interactive Live Event Booth & F&B Mini-Game Modal (Google-auth gated) */}
      {(liveGameModuleId !== null || activeFnbTenant !== null) && (
        <Suspense fallback={null}>
          <LiveBoothMiniGameModal
            moduleId={liveGameModuleId}
            activeFnbTenant={activeFnbTenant}
            isOpen={liveGameModuleId !== null || activeFnbTenant !== null}
            onClose={() => {
              setLiveGameModuleId(null);
              setActiveFnbTenant(null);
            }}
            user={liveUser}
            isSigningIn={isLiveSigningIn}
            onSignInGoogle={signInWithGoogle}
            langId={langId}
            mySpender={mySpender}
            myPoints={myPoints}
            spenderBoard={spenderBoard}
            pointsBoard={pointsBoard}
            gateUnlocked={gateUnlocked}
            gatePass={gatePass}
            gatePassLoading={gatePassLoading}
            onResetGatePass={handleResetGatePass}
          />
        </Suspense>
      )}
      {/* Dual MLBB-Style Virtual Joysticks & FPV Drone HUD (hidden cleanly during Play auto-tour) */}
      {viewMode === 'arena' &&
        (navMode === 'walk' || navMode === 'drone') &&
        !droneAutoPlay &&
        !liveGameModuleId &&
        !activeFnbTenant &&
        !showMyTicketModal &&
        !showLeaderboardModal && (
          <GameControllerHud
            mode={navMode}
            autoPlay={false}
            isId={isId}
            showSticks={showOnScreenSticks}
            altSpanRef={droneAltSpanRef}
            speedSpanRef={droneSpeedSpanRef}
            horizonRef={droneHorizonRef}
            onLeftStickChange={handleTouchLeftStick}
            onRightStickChange={handleTouchRightStick}
            onLookSwipe={handleTouchLookSwipe}
            onAltitudeChange={handleTouchAltitude}
            onBoostChange={handleTouchBoost}
          />
        )}

      {viewMode === 'arena' && showGamepadLegend && (
        <GamepadLegendPopover
          isId={isId}
          connectedName={gamepadInfo.name}
          blockedReason={gamepadBlockedReason}
          onClose={() => setShowGamepadLegend(false)}
        />
      )}

      {/* Live Top 10 Leaderboard & Personal Activity History */}
      {showLeaderboardModal && (
        <Suspense fallback={null}>
          <LiveLeaderboardDrawer
            isOpen={showLeaderboardModal}
            onClose={() => setShowLeaderboardModal(false)}
            user={liveUser}
            isId={isId}
            spenderBoard={spenderBoard}
            pointsBoard={pointsBoard}
            onOpenLogin={() => openLoginModal()}
          />
        </Suspense>
      )}
      </section>
    </div>
  );
}
