import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
} from 'react';
import {
  Box,
  Building2,
  Check,
  Copy,
  Download,
  Eye,
  FolderOpen,
  HardDrive,
  Lock,
  Move,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { getCurrentOrganizer } from '../data/auth';
import { formatIDR } from '../data/pricingConfig';
import { useLanguage } from '../lib/i18n';
import {
  listLocalProjects,
  loadLocalGlbBlob,
  removeLocalProject,
  saveLocalGlbBlob,
  upsertLocalProject,
  type LocalSeatmapProject,
  type SavedZoneData,
  type ZoneStructureType,
} from '../lib/seatmapLocalStore';
import type { OrganizerAccount } from '../types/tixfly';
import { useAuthModal } from './LoginModal';
import {
  Seatmap3DPovViewer,
  TIER_COLORS,
  type SeatTierId,
  type StageLayoutStyle,
  type VenuePresetId,
} from './Seatmap3DPovViewer';

const VIEW_W = 600;
const VIEW_H = 540;
const TIER_ORDER: SeatTierId[] = ['vvip', 'vip', 'cat1', 'cat2', 'festival', 'utility'];

type MapZone = SavedZoneData;

const STRUCTURE_OPTIONS: Array<{
  id: ZoneStructureType;
  labelId: string;
  labelEn: string;
  defaultElev: number;
}> = [
  { id: 'flat', labelId: 'Lantai', labelEn: 'Floor', defaultElev: 0 },
  { id: 'platform', labelId: 'Platform', labelEn: 'Platform', defaultElev: 0.6 },
  { id: 'tribune', labelId: 'Tribun', labelEn: 'Tribune', defaultElev: 3.2 },
  { id: 'balcony', labelId: 'Balkon Atas', labelEn: 'Balcony', defaultElev: 6.5 },
];

function resolveZoneStructureLabel(z: MapZone, isId: boolean): string {
  const s: ZoneStructureType =
    z.structure ??
    (z.elevation >= 5.2
      ? 'balcony'
      : z.elevation >= 1.6
        ? 'tribune'
        : z.elevation >= 0.25
          ? 'platform'
          : 'flat');
  const found = STRUCTURE_OPTIONS.find((opt) => opt.id === s) ?? STRUCTURE_OPTIONS[0];
  return isId ? found.labelId : found.labelEn;
}

function getEffectiveStructure(z: MapZone): ZoneStructureType {
  if (z.structure) return z.structure;
  if (z.elevation >= 5.2) return 'balcony';
  if (z.elevation >= 1.6) return 'tribune';
  if (z.elevation >= 0.25) return 'platform';
  return 'flat';
}

function makeRectPath(x: number, y: number, w: number, h: number, r = 8) {
  return `M${x + r},${y} h${w - r * 2} a${r},${r} 0 0 1 ${r},${r} v${h - r * 2} a${r},${r} 0 0 1 -${r},${r} h-${w - r * 2} a${r},${r} 0 0 1 -${r},-${r} v-${h - r * 2} a${r},${r} 0 0 1 ${r},-${r} z`;
}

function makePolygonPath(pts: Array<[number, number]>) {
  if (pts.length < 3) return '';
  return `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')} Z`;
}

function polygonBounds(pts: Array<[number, number]>) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    sumX += x;
    sumY += y;
  }
  return {
    x: minX,
    y: minY,
    w: Math.max(24, maxX - minX),
    h: Math.max(24, maxY - minY),
    cx: sumX / pts.length,
    cy: sumY / pts.length,
  };
}

function polarToCart(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function makeWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
) {
  const p1 = polarToCart(cx, cy, rOuter, startDeg);
  const p2 = polarToCart(cx, cy, rOuter, endDeg);
  const p3 = polarToCart(cx, cy, rInner, endDeg);
  const p4 = polarToCart(cx, cy, rInner, startDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function syncNormalizedFromRect(z: MapZone): MapZone {
  if (z.shape === 'polygon' && z.points && z.points.length >= 3) {
    const b = polygonBounds(z.points);
    return {
      ...z,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      lx: b.cx,
      ly: b.cy,
      pathD: makePolygonPath(z.points),
      nx: Math.max(-0.9, Math.min(0.9, (b.cx / VIEW_W - 0.5) * 1.85)),
      nz: Math.max(-0.75, Math.min(0.9, (b.cy / VIEW_H - 0.48) * 1.78)),
      nw: Math.max(0.18, Math.min(1.25, (b.w / VIEW_W) * 1.85)),
      nd: Math.max(0.16, Math.min(0.95, (b.h / VIEW_H) * 1.75)),
    };
  }
  const cx = z.x + z.w / 2;
  const cy = z.y + z.h / 2;
  return {
    ...z,
    lx: cx,
    ly: cy,
    nx: Math.max(-0.9, Math.min(0.9, (cx / VIEW_W - 0.5) * 1.85)),
    nz: Math.max(-0.7, Math.min(0.9, (cy / VIEW_H - 0.48) * 1.78)),
    nw: Math.max(0.18, Math.min(1.25, (z.w / VIEW_W) * 1.85)),
    nd: Math.max(0.16, Math.min(0.95, (z.h / VIEW_H) * 1.75)),
  };
}

/** 1. ISTORA SENAYAN — Non-overlapping concert floorplan */
function createIstoraZones(): MapZone[] {
  const raw: Array<Omit<MapZone, 'nx' | 'nz' | 'nw' | 'nd'>> = [
    {
      id: 'ist-sl',
      label: 'SL',
      sublabel: 'Standing',
      tier: 'festival',
      x: 132,
      y: 132,
      w: 112,
      h: 132,
      lx: 184,
      ly: 196,
      elevation: 0,
      structure: 'flat',
      isStanding: true,
      capacity: 600,
      pathD: 'M132,158 L194,132 L248,132 L248,194 L216,194 L216,264 L132,264 Z',
    },
    {
      id: 'ist-sr',
      label: 'SR',
      sublabel: 'Standing',
      tier: 'festival',
      x: 356,
      y: 132,
      w: 112,
      h: 132,
      lx: 416,
      ly: 196,
      elevation: 0,
      structure: 'flat',
      isStanding: true,
      capacity: 600,
      pathD: 'M352,132 L406,132 L468,158 L468,264 L384,264 L384,194 L352,194 Z',
    },
    {
      id: 'ist-a1',
      label: 'A1',
      sublabel: 'Platform +40 cm',
      tier: 'vvip',
      x: 138,
      y: 280,
      w: 154,
      h: 82,
      lx: 215,
      ly: 321,
      elevation: 0.4,
      structure: 'platform',
      capacity: 220,
    },
    {
      id: 'ist-a2',
      label: 'A2',
      sublabel: 'Platform +40 cm',
      tier: 'vvip',
      x: 308,
      y: 280,
      w: 154,
      h: 82,
      lx: 385,
      ly: 321,
      elevation: 0.4,
      structure: 'platform',
      capacity: 220,
    },
    {
      id: 'ist-b1',
      label: 'B1',
      sublabel: '+60 cm',
      tier: 'vip',
      x: 170,
      y: 374,
      w: 84,
      h: 50,
      lx: 212,
      ly: 399,
      elevation: 0.6,
      structure: 'platform',
      capacity: 110,
    },
    {
      id: 'ist-ctrl',
      label: 'Control',
      sublabel: 'FOH',
      tier: 'utility',
      x: 262,
      y: 374,
      w: 76,
      h: 50,
      lx: 300,
      ly: 399,
      elevation: 0.6,
      structure: 'platform',
      isUtility: true,
      capacity: 0,
    },
    {
      id: 'ist-b2',
      label: 'B2',
      sublabel: '+60 cm',
      tier: 'vip',
      x: 346,
      y: 374,
      w: 84,
      h: 50,
      lx: 388,
      ly: 399,
      elevation: 0.6,
      structure: 'platform',
      capacity: 110,
    },
    {
      id: 'ist-b',
      label: 'B',
      tier: 'festival',
      x: 38,
      y: 236,
      w: 82,
      h: 72,
      lx: 79,
      ly: 272,
      elevation: 2.2,
      structure: 'tribune',
      capacity: 180,
    },
    {
      id: 'ist-h',
      label: 'H',
      tier: 'festival',
      x: 480,
      y: 236,
      w: 82,
      h: 72,
      lx: 521,
      ly: 272,
      elevation: 2.2,
      structure: 'tribune',
      capacity: 180,
    },
    {
      id: 'ist-c',
      label: 'C',
      tier: 'vip',
      x: 38,
      y: 318,
      w: 82,
      h: 122,
      lx: 79,
      ly: 379,
      elevation: 3.1,
      structure: 'tribune',
      capacity: 260,
    },
    {
      id: 'ist-g',
      label: 'G',
      tier: 'vip',
      x: 480,
      y: 318,
      w: 82,
      h: 122,
      lx: 521,
      ly: 379,
      elevation: 3.1,
      structure: 'tribune',
      capacity: 260,
    },
    {
      id: 'ist-d',
      label: 'D',
      tier: 'cat1',
      x: 92,
      y: 444,
      w: 158,
      h: 64,
      lx: 171,
      ly: 476,
      elevation: 3.8,
      structure: 'tribune',
      capacity: 380,
    },
    {
      id: 'ist-e',
      label: 'E',
      tier: 'cat1',
      x: 258,
      y: 444,
      w: 84,
      h: 64,
      lx: 300,
      ly: 476,
      elevation: 3.8,
      structure: 'tribune',
      capacity: 240,
    },
    {
      id: 'ist-f',
      label: 'F',
      tier: 'cat1',
      x: 350,
      y: 444,
      w: 158,
      h: 64,
      lx: 429,
      ly: 476,
      elevation: 3.8,
      structure: 'tribune',
      capacity: 380,
    },
  ];
  return raw.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
}

/** 2. STADION UTAMA GBK — Circular 360° Radial Sector Bowl */
function createGbkZones(): MapZone[] {
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2;
  const zones: MapZone[] = [];

  const floorDefs = [
    { id: 'gbk-s1', label: 'S1', x: 344, y: 190, w: 44, h: 42 },
    { id: 'gbk-s2', label: 'S2', x: 344, y: 240, w: 44, h: 60 },
    { id: 'gbk-s3', label: 'S3', x: 344, y: 308, w: 44, h: 42 },
    { id: 'gbk-s4', label: 'S4', x: 212, y: 308, w: 44, h: 42 },
    { id: 'gbk-s5', label: 'S5', x: 212, y: 240, w: 44, h: 60 },
    { id: 'gbk-s6', label: 'S6', x: 212, y: 190, w: 44, h: 42 },
  ];
  floorDefs.forEach((f) => {
    zones.push(
      syncNormalizedFromRect({
        ...f,
        tier: 'vvip',
        lx: f.x + f.w / 2,
        ly: f.y + f.h / 2,
        elevation: 0,
        isStanding: true,
        capacity: 850,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
  });

  const innerCount = 16;
  for (let i = 0; i < innerCount; i++) {
    const startDeg = i * (360 / innerCount) + 1.25;
    const endDeg = (i + 1) * (360 / innerCount) - 1.25;
    const midDeg = (startDeg + endDeg) / 2;
    const labelPos = polarToCart(cx, cy, 160, midDeg);
    zones.push({
      id: `gbk-in-${i + 1}`,
      label: `${101 + i}`,
      tier: 'cat1',
      pathD: makeWedgePath(cx, cy, 138, 182, startDeg, endDeg),
      lx: labelPos.x,
      ly: labelPos.y,
      x: labelPos.x - 16,
      y: labelPos.y - 16,
      w: 32,
      h: 32,
      nx: (labelPos.x / VIEW_W - 0.5) * 1.85,
      nz: (labelPos.y / VIEW_H - 0.5) * 1.85,
      nw: 0.22,
      nd: 0.2,
      elevation: 3.8,
      capacity: 1200,
      shape: 'wedge',
    });
  }

  const outerCount = 24;
  for (let i = 0; i < outerCount; i++) {
    const startDeg = i * (360 / outerCount) + 0.95;
    const endDeg = (i + 1) * (360 / outerCount) - 0.95;
    const midDeg = (startDeg + endDeg) / 2;
    const labelPos = polarToCart(cx, cy, 220, midDeg);
    zones.push({
      id: `gbk-out-${i + 1}`,
      label: `${201 + i}`,
      tier: 'cat2',
      pathD: makeWedgePath(cx, cy, 194, 246, startDeg, endDeg),
      lx: labelPos.x,
      ly: labelPos.y,
      x: labelPos.x - 14,
      y: labelPos.y - 14,
      w: 28,
      h: 28,
      nx: (labelPos.x / VIEW_W - 0.5) * 1.9,
      nz: (labelPos.y / VIEW_H - 0.5) * 1.9,
      nw: 0.2,
      nd: 0.2,
      elevation: 11.2,
      capacity: 1650,
      shape: 'wedge',
    });
  }

  return zones;
}

/** 3. ICE BSD HALL */
function createIceBsdZones(stageStyle: StageLayoutStyle = 'standard'): MapZone[] {
  if (stageStyle === 'catwalk') {
    const rawCatwalk: Array<Omit<MapZone, 'nx' | 'nz' | 'nw' | 'nd'>> = [
      { id: 'ice-vvip-l', label: 'VVIP L', sublabel: 'Pit', tier: 'vvip', x: 64, y: 146, w: 170, h: 112, lx: 149, ly: 202, elevation: 0, structure: 'flat', isStanding: true, capacity: 420 },
      { id: 'ice-vvip-r', label: 'VVIP R', sublabel: 'Pit', tier: 'vvip', x: 366, y: 146, w: 170, h: 112, lx: 451, ly: 202, elevation: 0, structure: 'flat', isStanding: true, capacity: 420 },
      { id: 'ice-vip-l', label: 'VIP LEFT', tier: 'vip', x: 64, y: 278, w: 192, h: 86, lx: 160, ly: 321, elevation: 0.8, structure: 'platform', capacity: 520 },
      { id: 'ice-ctrl', label: 'FOH', tier: 'utility', x: 268, y: 286, w: 64, h: 70, lx: 300, ly: 321, elevation: 0.8, structure: 'platform', isUtility: true, capacity: 0 },
      { id: 'ice-vip-r', label: 'VIP RIGHT', tier: 'vip', x: 344, y: 278, w: 192, h: 86, lx: 440, ly: 321, elevation: 0.8, structure: 'platform', capacity: 520 },
      { id: 'ice-cat1-l', label: 'CAT 1 L', tier: 'cat1', x: 64, y: 380, w: 226, h: 66, lx: 177, ly: 413, elevation: 2.2, structure: 'tribune', capacity: 680 },
      { id: 'ice-cat1-r', label: 'CAT 1 R', tier: 'cat1', x: 310, y: 380, w: 226, h: 66, lx: 423, ly: 413, elevation: 2.2, structure: 'tribune', capacity: 680 },
      { id: 'ice-cat2', label: 'CAT 2 RISER', tier: 'cat2', x: 96, y: 460, w: 408, h: 56, lx: 300, ly: 488, elevation: 3.8, structure: 'tribune', capacity: 900 },
    ];
    return rawCatwalk.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
  }

  const raw: Array<Omit<MapZone, 'nx' | 'nz' | 'nw' | 'nd'>> = [
    { id: 'ice-vvip-a', label: 'VVIP A', tier: 'vvip', x: 74, y: 146, w: 142, h: 92, lx: 145, ly: 192, elevation: 0.3, structure: 'platform', capacity: 320 },
    { id: 'ice-vvip-b', label: 'VVIP B', tier: 'vvip', x: 229, y: 146, w: 142, h: 92, lx: 300, ly: 192, elevation: 0.3, structure: 'platform', capacity: 320 },
    { id: 'ice-vvip-c', label: 'VVIP C', tier: 'vvip', x: 384, y: 146, w: 142, h: 92, lx: 455, ly: 192, elevation: 0.3, structure: 'platform', capacity: 320 },
    { id: 'ice-vip-l', label: 'VIP LEFT', tier: 'vip', x: 64, y: 256, w: 196, h: 96, lx: 162, ly: 304, elevation: 0.9, structure: 'platform', capacity: 540 },
    { id: 'ice-ctrl', label: 'FOH', tier: 'utility', x: 270, y: 270, w: 60, h: 68, lx: 300, ly: 304, elevation: 0.9, structure: 'platform', isUtility: true, capacity: 0 },
    { id: 'ice-vip-r', label: 'VIP RIGHT', tier: 'vip', x: 340, y: 256, w: 196, h: 96, lx: 438, ly: 304, elevation: 0.9, structure: 'platform', capacity: 540 },
    { id: 'ice-cat1-l', label: 'CAT 1 L', tier: 'cat1', x: 64, y: 372, w: 226, h: 70, lx: 177, ly: 407, elevation: 2.2, structure: 'tribune', capacity: 680 },
    { id: 'ice-cat1-r', label: 'CAT 1 R', tier: 'cat1', x: 310, y: 372, w: 226, h: 70, lx: 423, ly: 407, elevation: 2.2, structure: 'tribune', capacity: 680 },
    { id: 'ice-cat2', label: 'CAT 2 RISER', tier: 'cat2', x: 96, y: 456, w: 408, h: 58, lx: 300, ly: 485, elevation: 3.8, structure: 'tribune', capacity: 900 },
  ];
  return raw.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
}

function createCenterArenaZones(prefix: string): MapZone[] {
  const raw: Array<Omit<MapZone, 'nx' | 'nz' | 'nw' | 'nd'>> = [
    { id: `${prefix}-c-n`, label: 'NORTH PIT', tier: 'vvip', x: 196, y: 112, w: 208, h: 56, lx: 300, ly: 140, elevation: 0, structure: 'flat', isStanding: true, capacity: 380 },
    { id: `${prefix}-c-s`, label: 'SOUTH PIT', tier: 'vvip', x: 196, y: 372, w: 208, h: 56, lx: 300, ly: 400, elevation: 0, structure: 'flat', isStanding: true, capacity: 380 },
    { id: `${prefix}-c-w1`, label: 'WEST A', tier: 'vip', x: 148, y: 184, w: 104, h: 80, lx: 200, ly: 224, elevation: 0.4, structure: 'platform', capacity: 280 },
    { id: `${prefix}-c-w2`, label: 'WEST B', tier: 'vip', x: 148, y: 276, w: 104, h: 80, lx: 200, ly: 316, elevation: 0.4, structure: 'platform', capacity: 280 },
    { id: `${prefix}-c-e1`, label: 'EAST A', tier: 'vip', x: 348, y: 184, w: 104, h: 80, lx: 400, ly: 224, elevation: 0.4, structure: 'platform', capacity: 280 },
    { id: `${prefix}-c-e2`, label: 'EAST B', tier: 'vip', x: 348, y: 276, w: 104, h: 80, lx: 400, ly: 316, elevation: 0.4, structure: 'platform', capacity: 280 },
    { id: `${prefix}-c-top`, label: 'TRIBUNE N', tier: 'cat1', x: 120, y: 38, w: 360, h: 56, lx: 300, ly: 66, elevation: 3.0, structure: 'tribune', capacity: 620 },
    { id: `${prefix}-c-bot`, label: 'TRIBUNE S', tier: 'cat1', x: 120, y: 446, w: 360, h: 56, lx: 300, ly: 474, elevation: 3.0, structure: 'tribune', capacity: 620 },
    { id: `${prefix}-c-left`, label: 'WING W', tier: 'cat2', x: 42, y: 136, w: 86, h: 268, lx: 85, ly: 270, elevation: 3.6, structure: 'tribune', capacity: 450 },
    { id: `${prefix}-c-right`, label: 'WING E', tier: 'cat2', x: 472, y: 136, w: 86, h: 268, lx: 515, ly: 270, elevation: 3.6, structure: 'tribune', capacity: 450 },
  ];
  return raw.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
}

function getPresetZones(
  id: Exclude<VenuePresetId, 'custom-svg'>,
  stageStyle?: StageLayoutStyle,
): MapZone[] {
  if (id === 'gbk') return createGbkZones();
  if (stageStyle === 'center') return createCenterArenaZones(id);
  if (id === 'ice-bsd') return createIceBsdZones(stageStyle ?? 'standard');
  return createIstoraZones();
}

function inferTierFromFill(fill: string | null, idx: number): SeatTierId {
  const f = (fill ?? '').toLowerCase();
  if (f.includes('e11d') || f.includes('c6ff') || f.includes('pink')) return 'vvip';
  if (f.includes('7c3a') || f.includes('6043') || f.includes('purple')) return 'vip';
  if (f.includes('38bd') || f.includes('0ea5')) return 'cat1';
  if (f.includes('2563') || f.includes('1d4e')) return 'cat2';
  if (f.includes('a855') || f.includes('f43f')) return 'festival';
  return TIER_ORDER[idx % 5];
}

function readAttrCascade(el: Element, attr: string): string | null {
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const val = cur.getAttribute(attr);
    if (val) return val;
    cur = cur.parentElement;
  }
  return null;
}

function getParentGroupHints(el: Element): string {
  const parts: string[] = [];
  let cur = el.parentElement;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const id = cur.getAttribute('id') || cur.getAttribute('data-label') || cur.getAttribute('class');
    if (id) parts.push(id);
    cur = cur.parentElement;
  }
  return parts.join(' ');
}

function inferSvgStructureAndElevation(
  el: Element,
  rawLabel: string,
  cyRatio: number,
): { structure: ZoneStructureType; elevation: number; isStanding: boolean } {
  const attrStruct = (readAttrCascade(el, 'data-structure') ?? '').toLowerCase();
  const attrElevRaw = readAttrCascade(el, 'data-elevation');
  const attrLevelRaw = readAttrCascade(el, 'data-level');
  const hints = `${rawLabel} ${getParentGroupHints(el)}`.toLowerCase();

  let structure: ZoneStructureType | undefined;
  if (attrStruct === 'flat' || attrStruct === 'platform' || attrStruct === 'tribune' || attrStruct === 'balcony') {
    structure = attrStruct;
  } else if (attrLevelRaw) {
    const lv = Number(attrLevelRaw);
    if (Number.isFinite(lv) && lv >= 2) structure = 'balcony';
  }

  let elevation: number | undefined;
  if (attrElevRaw !== null) {
    const parsedElev = Number(attrElevRaw);
    if (Number.isFinite(parsedElev)) {
      elevation = Math.max(0, Math.min(12, Number(parsedElev.toFixed(1))));
    }
  }

  if (!structure) {
    if (/balkon|balcony|upper|mezzanine|lt[\s_-]?[23]|level[\s_-]?[23]|tier[\s_-]?[23]|deck/i.test(hints)) {
      structure = 'balcony';
      if (elevation === undefined) {
        elevation = /lt[\s_-]?3|level[\s_-]?3|tier[\s_-]?3/i.test(hints) ? 9.0 : 6.4;
      }
    } else if (/tribun|tribune|bleacher|bowl|riser|tiered|cat[\s_-]?[12]/i.test(hints)) {
      structure = 'tribune';
      if (elevation === undefined) elevation = 3.2;
    } else if (/floor|standing|pit|festival|mosh/i.test(hints)) {
      structure = 'flat';
      if (elevation === undefined) elevation = 0;
    } else if (/platform|vip|vvip|foh|control|\+\s*\d+\s*cm/i.test(hints)) {
      structure = 'platform';
      const cmMatch = hints.match(/\+\s*(\d+)\s*cm/i);
      if (elevation === undefined) {
        elevation = cmMatch ? Math.min(12, Number((Number(cmMatch[1]) / 100).toFixed(1))) : 0.6;
      }
    } else if (elevation !== undefined) {
      structure = elevation >= 5.2 ? 'balcony' : elevation >= 1.6 ? 'tribune' : elevation >= 0.25 ? 'platform' : 'flat';
    } else if (cyRatio >= 0.7) {
      structure = 'tribune';
      elevation = Number((2.4 + (cyRatio - 0.7) * 5.0).toFixed(1));
    } else if (cyRatio >= 0.42) {
      structure = 'platform';
      elevation = 0.6;
    } else {
      structure = 'flat';
      elevation = 0;
    }
  }

  if (elevation === undefined) {
    elevation =
      structure === 'balcony' ? 6.4 : structure === 'tribune' ? 3.2 : structure === 'platform' ? 0.6 : 0;
  }

  return {
    structure,
    elevation,
    isStanding: structure === 'flat' && elevation < 0.2,
  };
}

function parseSvgTier(el: Element, idx: number): SeatTierId {
  const attrTier = (readAttrCascade(el, 'data-tier') ?? '').toLowerCase() as SeatTierId;
  if (TIER_ORDER.includes(attrTier)) return attrTier;
  return inferTierFromFill(el.getAttribute('fill') || el.getAttribute('style'), idx);
}

function parseSvgToZones(svgText: string): {
  zones: MapZone[];
  detectedStageStyle?: StageLayoutStyle;
} {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return { zones: [] };

  let vbX = 0;
  let vbY = 0;
  let vbW = Number(svgEl.getAttribute('width')?.replace(/[^\d.]/g, '')) || VIEW_W;
  let vbH = Number(svgEl.getAttribute('height')?.replace(/[^\d.]/g, '')) || VIEW_H;
  const vbRaw = svgEl.getAttribute('viewBox');
  if (vbRaw) {
    const nums = vbRaw.split(/[\s,]+/).map(Number).filter(Number.isFinite);
    if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
      [vbX, vbY, vbW, vbH] = nums;
    }
  }

  const mapX = (x: number) => ((x - vbX) / vbW) * VIEW_W;
  const mapY = (y: number) => ((y - vbY) / vbH) * VIEW_H;

  const zones: MapZone[] = [];
  let detectedStageStyle: StageLayoutStyle | undefined;

  const checkIfStage = (rawLabel: string, cyRatio: number) => {
    if (!/stage|panggung|catwalk|runway/i.test(rawLabel)) return false;
    if (/catwalk|runway/i.test(rawLabel)) {
      detectedStageStyle = 'catwalk';
    } else if (cyRatio >= 0.34 && cyRatio <= 0.66) {
      detectedStageStyle = 'center';
    } else if (!detectedStageStyle) {
      detectedStageStyle = 'standard';
    }
    return true;
  };

  // 1. <rect> zones
  Array.from(svgEl.querySelectorAll('rect')).forEach((el, idx) => {
    const rw = Number(el.getAttribute('width') ?? 0);
    const rh = Number(el.getAttribute('height') ?? 0);
    if (rw < 14 || rh < 12 || (rw > vbW * 0.9 && rh > vbH * 0.9)) return;
    const rawLabel = el.getAttribute('data-label') || el.getAttribute('id') || `ZONE ${zones.length + 1}`;
    const rx = Number(el.getAttribute('x') ?? 0);
    const ry = Number(el.getAttribute('y') ?? 0);
    const sy = mapY(ry);
    const sh = Math.max(28, (rh / vbH) * VIEW_H);
    const cyRatio = (sy + sh / 2) / VIEW_H;

    if (checkIfStage(rawLabel, cyRatio) || /bg|background|canvas|grid|frame|border/i.test(rawLabel)) return;

    const sx = mapX(rx);
    const sw = Math.max(36, (rw / vbW) * VIEW_W);
    const { structure, elevation, isStanding } = inferSvgStructureAndElevation(el, rawLabel, cyRatio);
    const tier = parseSvgTier(el, zones.length);
    const capAttr = Number(el.getAttribute('data-capacity'));

    zones.push(
      syncNormalizedFromRect({
        id: `svg-rect-${idx}`,
        label: rawLabel.replace(/[-_]+/g, ' ').toUpperCase().slice(0, 14),
        tier,
        x: sx,
        y: sy,
        w: sw,
        h: sh,
        lx: sx + sw / 2,
        ly: sy + sh / 2,
        elevation,
        structure,
        isStanding,
        isUtility: tier === 'utility',
        capacity: Number.isFinite(capAttr) && capAttr >= 0 ? capAttr : tier === 'utility' ? 0 : 260,
        shape: 'rect',
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
  });

  // 2. <polygon> zones
  Array.from(svgEl.querySelectorAll('polygon')).forEach((el, idx) => {
    const rawPts = (el.getAttribute('points') ?? '').trim();
    const nums = rawPts.split(/[\s,]+/).map(Number).filter(Number.isFinite);
    if (nums.length < 6) return;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      pts.push([mapX(nums[i]), mapY(nums[i + 1])]);
    }
    const b = polygonBounds(pts);
    if (b.w < 18 || b.h < 14 || (b.w > VIEW_W * 0.9 && b.h > VIEW_H * 0.9)) return;
    const rawLabel = el.getAttribute('data-label') || el.getAttribute('id') || `POLY ${idx + 1}`;
    const cyRatio = b.cy / VIEW_H;
    if (checkIfStage(rawLabel, cyRatio) || /bg|background|canvas|border/i.test(rawLabel)) return;

    const { structure, elevation, isStanding } = inferSvgStructureAndElevation(el, rawLabel, cyRatio);
    const tier = parseSvgTier(el, zones.length);
    const capAttr = Number(el.getAttribute('data-capacity'));

    zones.push(
      syncNormalizedFromRect({
        id: `svg-poly-${idx}`,
        label: rawLabel.replace(/[-_]+/g, ' ').toUpperCase().slice(0, 14),
        tier,
        shape: 'polygon',
        points: pts,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        lx: b.cx,
        ly: b.cy,
        elevation,
        structure,
        isStanding,
        isUtility: tier === 'utility',
        capacity: Number.isFinite(capAttr) && capAttr >= 0 ? capAttr : tier === 'utility' ? 0 : 280,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
  });

  // 3. <circle> & <ellipse> zones (sampled to 16-point polygons for automatic 3D extrusion)
  Array.from(svgEl.querySelectorAll('circle, ellipse')).forEach((el, idx) => {
    const cx = Number(el.getAttribute('cx') ?? 0);
    const cy = Number(el.getAttribute('cy') ?? 0);
    const isCircle = el.tagName.toLowerCase() === 'circle';
    const rx = Number(el.getAttribute(isCircle ? 'r' : 'rx') ?? 0);
    const ry = Number(el.getAttribute(isCircle ? 'r' : 'ry') ?? 0);
    if (rx < 10 || ry < 10 || (rx * 2 > vbW * 0.88 && ry * 2 > vbH * 0.88)) return;

    const rawLabel = el.getAttribute('data-label') || el.getAttribute('id') || `ZONE ${zones.length + 1}`;
    const cyRatio = mapY(cy) / VIEW_H;
    if (checkIfStage(rawLabel, cyRatio) || /bg|background|canvas|ring|border/i.test(rawLabel)) return;

    const pts: Array<[number, number]> = [];
    const segs = 16;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      pts.push([mapX(cx + Math.cos(a) * rx), mapY(cy + Math.sin(a) * ry)]);
    }
    const b = polygonBounds(pts);
    const { structure, elevation, isStanding } = inferSvgStructureAndElevation(el, rawLabel, cyRatio);
    const tier = parseSvgTier(el, zones.length);
    const capAttr = Number(el.getAttribute('data-capacity'));

    zones.push(
      syncNormalizedFromRect({
        id: `svg-oval-${idx}`,
        label: rawLabel.replace(/[-_]+/g, ' ').toUpperCase().slice(0, 14),
        tier,
        shape: 'polygon',
        points: pts,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        lx: b.cx,
        ly: b.cy,
        elevation,
        structure,
        isStanding,
        isUtility: tier === 'utility',
        capacity: Number.isFinite(capAttr) && capAttr >= 0 ? capAttr : tier === 'utility' ? 0 : 240,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
  });

  // 4. <path> zones (Figma/Illustrator Bezier & curved vector shapes sampled cleanly into 3D polygons)
  const pathEls = Array.from(svgEl.querySelectorAll('path')).filter((el) => {
    const d = (el.getAttribute('d') ?? '').trim();
    const fill = (el.getAttribute('fill') ?? '').toLowerCase();
    return d.length >= 6 && fill !== 'none';
  });

  if (pathEls.length > 0 && typeof document !== 'undefined') {
    const svgNS = 'http://www.w3.org/2000/svg';
    const tempSvg = document.createElementNS(svgNS, 'svg');
    tempSvg.setAttribute('style', 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none');
    tempSvg.setAttribute('width', String(vbW));
    tempSvg.setAttribute('height', String(vbH));
    document.body.appendChild(tempSvg);

    try {
      pathEls.forEach((el, idx) => {
        const d = (el.getAttribute('d') ?? '').trim();
        const probe = document.createElementNS(svgNS, 'path');
        probe.setAttribute('d', d);
        tempSvg.appendChild(probe);

        let totalLen = 0;
        try {
          totalLen = probe.getTotalLength();
        } catch {
          totalLen = 0;
        }
        if (totalLen < 36) return;

        const samples = 20;
        const pts: Array<[number, number]> = [];
        for (let i = 0; i < samples; i++) {
          const pt = probe.getPointAtLength((i / samples) * totalLen);
          const mx = mapX(pt.x);
          const my = mapY(pt.y);
          if (Number.isFinite(mx) && Number.isFinite(my)) {
            pts.push([mx, my]);
          }
        }
        if (pts.length < 3) return;

        const b = polygonBounds(pts);
        if (b.w < 18 || b.h < 14 || (b.w > VIEW_W * 0.9 && b.h > VIEW_H * 0.9)) return;

        const rawLabel = el.getAttribute('data-label') || el.getAttribute('id') || `ZONE ${zones.length + 1}`;
        const cyRatio = b.cy / VIEW_H;
        if (checkIfStage(rawLabel, cyRatio) || /bg|background|canvas|grid|frame|border/i.test(rawLabel)) return;

        const { structure, elevation, isStanding } = inferSvgStructureAndElevation(el, rawLabel, cyRatio);
        const tier = parseSvgTier(el, zones.length);
        const capAttr = Number(el.getAttribute('data-capacity'));

        zones.push(
          syncNormalizedFromRect({
            id: `svg-path-${idx}`,
            label: rawLabel.replace(/[-_]+/g, ' ').toUpperCase().slice(0, 14),
            tier,
            shape: 'polygon',
            points: pts,
            x: b.x,
            y: b.y,
            w: b.w,
            h: b.h,
            lx: b.cx,
            ly: b.cy,
            elevation,
            structure,
            isStanding,
            isUtility: tier === 'utility',
            capacity: Number.isFinite(capAttr) && capAttr >= 0 ? capAttr : tier === 'utility' ? 0 : 280,
            nx: 0,
            nz: 0,
            nw: 0,
            nd: 0,
          }),
        );
      });
    } finally {
      if (tempSvg.parentNode) tempSvg.parentNode.removeChild(tempSvg);
    }
  }

  return {
    zones: zones.slice(0, 48),
    detectedStageStyle,
  };
}

function exportZonesToSvg(venueName: string, zones: MapZone[], stageStyle: StageLayoutStyle): string {
  const stageBlock =
    stageStyle === 'center'
      ? `<rect id="stage" x="272" y="184" width="56" height="172" rx="10" fill="#513EDD" stroke="#C6FF34" stroke-width="2" />`
      : stageStyle === 'catwalk'
        ? `<g id="stage-catwalk"><rect id="stage" x="155" y="28" width="290" height="72" rx="14" fill="#513EDD" stroke="#C6FF34" stroke-width="2" /><rect id="catwalk" x="284" y="100" width="32" height="110" fill="#513EDD" /></g>`
        : `<rect id="stage" x="155" y="28" width="290" height="72" rx="14" fill="#513EDD" stroke="#C6FF34" stroke-width="2" />`;

  const items = zones
    .map((z) => {
      const color = TIER_COLORS[z.tier].color;
      const struct = getEffectiveStructure(z);
      const attrs = `id="${z.label}" data-label="${z.label}" data-tier="${z.tier}" data-structure="${struct}" data-elevation="${z.elevation}" data-capacity="${z.capacity}"`;
      if (z.shape === 'polygon' && z.points && z.points.length >= 3) {
        const ptStr = z.points.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ');
        return `<polygon ${attrs} points="${ptStr}" fill="${color}" fill-opacity="0.78" stroke="#FFFFFF" stroke-width="1.5" />`;
      }
      if (z.pathD) {
        return `<path ${attrs} d="${z.pathD}" fill="${color}" fill-opacity="0.72" stroke="#FFFFFF" stroke-width="1.5" />`;
      }
      return `<rect ${attrs} x="${Math.round(z.x)}" y="${Math.round(z.y)}" width="${Math.round(z.w)}" height="${Math.round(z.h)}" rx="10" fill="${color}" fill-opacity="0.78" stroke="#FFFFFF" stroke-width="1.5" />`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="${VIEW_W}" height="${VIEW_H}">
  <!-- Exported from TixFly Seatmap Layout Builder (${venueName}) · Supports data-structure (flat|platform|tribune|balcony) & data-elevation (meters) -->
  <rect id="bg-canvas" width="${VIEW_W}" height="${VIEW_H}" fill="#0C0B16" />
  ${stageBlock}
  ${items}
</svg>`;
}

const VENUE_TABS: Array<{ id: Exclude<VenuePresetId, 'custom-svg'>; name: string }> = [
  { id: 'istora', name: 'Istora Senayan' },
  { id: 'gbk', name: 'Stadion Utama GBK' },
  { id: 'ice-bsd', name: 'ICE BSD Hall' },
];

export function SeatmapLiveDemo() {
  const { isId } = useLanguage();
  const { openLoginModal } = useAuthModal();
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() => getCurrentOrganizer());
  const svgUploadRef = useRef<HTMLInputElement | null>(null);
  const glbUploadRef = useRef<HTMLInputElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [mode, setMode] = useState<'preview' | 'builder'>('preview');
  const [builderTool, setBuilderTool] = useState<'select' | 'pen'>('select');

  useEffect(() => {
    const syncAuth = () => {
      const current = getCurrentOrganizer();
      setOrganizer(current);
      if (!current) {
        setMode('preview');
        setBuilderTool('select');
        setPenPoints([]);
        setShowLocalSaves(false);
      }
    };
    window.addEventListener('tixfly-auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('tixfly-auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  const requireBuilderAuth = (onAuthorized: () => void) => {
    if (!organizer) {
      toast.info(
        isId
          ? 'Login akun organizer dulu untuk mengakses fitur Layout Builder.'
          : 'Please log in with an organizer account to access Layout Builder.',
      );
      openLoginModal(() => {
        setOrganizer(getCurrentOrganizer());
        onAuthorized();
      });
      return;
    }
    onAuthorized();
  };

  const handleOpenBuilderMode = () => {
    requireBuilderAuth(() => setMode('builder'));
  };
  const [venue, setVenue] = useState<VenuePresetId>('istora');
  const [stageStyle, setStageStyle] = useState<StageLayoutStyle>('catwalk');

  // Instant 2D zones vs deferred 3D zones (dragging never stalls WebGL!)
  const [zones, setZones] = useState<MapZone[]>(() => createIstoraZones());
  const [zones3D, setZones3D] = useState<MapZone[]>(() => createIstoraZones());
  const [selectedId, setSelectedId] = useState<string>('ist-a1');
  const [customSvgName, setCustomSvgName] = useState('');
  const [customGlbBuffer, setCustomGlbBuffer] = useState<ArrayBuffer | null>(null);
  const [customGlbName, setCustomGlbName] = useState('');
  const [expanded3D, setExpanded3D] = useState(false);

  // Pen tool state
  const [penPoints, setPenPoints] = useState<Array<[number, number]>>([]);
  const [penCursor, setPenCursor] = useState<[number, number] | null>(null);

  // Local-only project saves (localStorage + IndexedDB — zero cloud!)
  const [savedProjects, setSavedProjects] = useState<LocalSeatmapProject[]>(() => listLocalProjects());
  const [showLocalSaves, setShowLocalSaves] = useState(false);
  const [projectName, setProjectName] = useState('');

  const dragRef = useRef<{
    zoneId: string;
    startPx: number;
    startPy: number;
    origX: number;
    origY: number;
    origPoints?: Array<[number, number]>;
    moved: boolean;
  } | null>(null);

  const commitZones = useCallback((next: MapZone[]) => {
    setZones(next);
    setZones3D(next);
  }, []);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedId) ?? zones[0],
    [zones, selectedId],
  );

  const selectedZone3D = useMemo(
    () => ({
      id: selectedZone.id,
      label: selectedZone.label,
      tier: selectedZone.tier,
      nx: selectedZone.nx,
      nz: selectedZone.nz,
      elevation: selectedZone.elevation,
      structure: selectedZone.structure,
      isStanding: selectedZone.isStanding,
      capacity: selectedZone.capacity,
    }),
    [
      selectedZone.id,
      selectedZone.label,
      selectedZone.tier,
      selectedZone.nx,
      selectedZone.nz,
      selectedZone.elevation,
      selectedZone.structure,
      selectedZone.isStanding,
      selectedZone.capacity,
    ],
  );

  const handleToggleExpand = useCallback(() => {
    setExpanded3D((prev) => !prev);
  }, []);

  const totalCapacity = useMemo(
    () => zones.reduce((sum, z) => sum + (z.isUtility ? 0 : z.capacity), 0),
    [zones],
  );

  const finishPenPolygon = useCallback(() => {
    if (penPoints.length < 3) {
      toast.error(isId ? 'Minimal 3 titik untuk membuat zona poligon.' : 'Place at least 3 points to close a zone.');
      return;
    }
    const b = polygonBounds(penPoints);
    const newPoly = syncNormalizedFromRect({
      id: `poly-${Date.now()}`,
      label: `ZONE ${zones.length + 1}`,
      tier: 'vip',
      shape: 'polygon',
      points: penPoints,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      lx: b.cx,
      ly: b.cy,
      elevation: 0.6,
      capacity: 250,
      nx: 0,
      nz: 0,
      nw: 0,
      nd: 0,
    });
    const next = [...zones, newPoly];
    commitZones(next);
    setSelectedId(newPoly.id);
    setPenPoints([]);
    setPenCursor(null);
    setBuilderTool('select');
    toast.success(
      isId
        ? `Zona poligon ${newPoly.label} selesai & langsung tampil di 3D!`
        : `Polygon ${newPoly.label} created and synced to 3D!`,
    );
  }, [penPoints, zones, commitZones, isId]);

  // Keyboard shortcuts for Pen Tool (Enter = finish, Backspace = undo point, Esc = cancel)
  useEffect(() => {
    if (mode !== 'builder' || builderTool !== 'pen') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && penPoints.length >= 3) {
        e.preventDefault();
        finishPenPolygon();
      } else if (e.key === 'Escape') {
        setPenPoints([]);
        setPenCursor(null);
      } else if ((e.key === 'Backspace' || e.key === 'z') && penPoints.length > 0 && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setPenPoints((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, builderTool, penPoints.length, finishPenPolygon]);

  const handleSwitchVenue = (nextVenue: Exclude<VenuePresetId, 'custom-svg'>) => {
    const defaultStage: StageLayoutStyle =
      nextVenue === 'gbk' ? 'center' : nextVenue === 'istora' ? 'catwalk' : 'standard';
    const nextZones = getPresetZones(nextVenue, defaultStage);
    setVenue(nextVenue);
    commitZones(nextZones);
    setCustomSvgName('');
    setCustomGlbBuffer(null);
    setCustomGlbName('');
    setPenPoints([]);
    setStageStyle(defaultStage);
    const firstPick = nextZones.find((z) => z.tier === 'vvip') ?? nextZones[0];
    setSelectedId(firstPick.id);
  };

  const handleSwitchStageStyle = (nextStyle: StageLayoutStyle) => {
    setStageStyle(nextStyle);
    if (venue === 'custom-svg' || venue === 'gbk') return;
    const nextZones = getPresetZones(venue, nextStyle);
    commitZones(nextZones);
    const firstPick = nextZones.find((z) => z.tier === 'vvip') ?? nextZones[0];
    setSelectedId(firstPick.id);
  };

  const updateSelectedZone = (patch: Partial<MapZone>) => {
    const next = zones.map((z) => {
      if (z.id !== selectedZone.id) return z;
      const merged = { ...z, ...patch };
      return merged.shape === 'wedge' ? merged : syncNormalizedFromRect(merged);
    });
    commitZones(next);
  };

  const handleAddZone = () => {
    const count = zones.length + 1;
    const newZone = syncNormalizedFromRect({
      id: `custom-${Date.now()}`,
      label: `ZONE ${count}`,
      tier: 'vip',
      shape: 'rect',
      x: 230,
      y: 250,
      w: 140,
      h: 72,
      lx: 300,
      ly: 286,
      elevation: 0.8,
      capacity: 200,
      nx: 0,
      nz: 0,
      nw: 0,
      nd: 0,
    });
    commitZones([...zones, newZone]);
    setSelectedId(newZone.id);
    setMode('builder');
    setBuilderTool('select');
    toast.success(isId ? `Zona ${newZone.label} ditambahkan — geser di denah!` : `${newZone.label} added!`);
  };

  const handleDuplicateZone = () => {
    const isPoly = selectedZone.shape === 'polygon' && selectedZone.points;
    const copy: MapZone = syncNormalizedFromRect({
      ...selectedZone,
      id: `dup-${Date.now()}`,
      label: `${selectedZone.label} B`.slice(0, 14),
      x: Math.min(VIEW_W - selectedZone.w - 12, selectedZone.x + 24),
      y: Math.min(VIEW_H - selectedZone.h - 12, selectedZone.y + 24),
      points: isPoly
        ? selectedZone.points!.map(([px, py]) => [Math.min(VIEW_W - 12, px + 24), Math.min(VIEW_H - 12, py + 24)])
        : undefined,
      pathD: undefined,
      shape: isPoly ? 'polygon' : 'rect',
    });
    commitZones([...zones, copy]);
    setSelectedId(copy.id);
  };

  const handleDeleteZone = () => {
    if (zones.length <= 1) return;
    const next = zones.filter((z) => z.id !== selectedZone.id);
    commitZones(next);
    setSelectedId(next[0].id);
    toast.success(isId ? `Zona ${selectedZone.label} dihapus.` : `Deleted ${selectedZone.label}.`);
  };

  const getSvgCoords = (clientX: number, clientY: number): [number, number] | null => {
    const svgEl = svgRef.current;
    if (!svgEl) return null;
    const rect = svgEl.getBoundingClientRect();
    const snap = (n: number) => Math.round(n / 6) * 6;
    const px = Math.max(12, Math.min(VIEW_W - 12, snap(((clientX - rect.left) / rect.width) * VIEW_W)));
    const py = Math.max(12, Math.min(VIEW_H - 12, snap(((clientY - rect.top) / rect.height) * VIEW_H)));
    return [px, py];
  };

  const handleSvgClickCanvas = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (mode !== 'builder' || builderTool !== 'pen') return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    // Close polygon if clicking close to the starting vertex (when >= 3 points)
    if (penPoints.length >= 3) {
      const [sx, sy] = penPoints[0];
      if (Math.hypot(coords[0] - sx, coords[1] - sy) <= 14) {
        finishPenPolygon();
        return;
      }
    }
    setPenPoints((prev) => [...prev, coords]);
  };

  const handleSvgDoubleClick = () => {
    if (mode === 'builder' && builderTool === 'pen' && penPoints.length >= 3) {
      finishPenPolygon();
    }
  };

  const handleSvgPointerDown = (e: PointerEvent<SVGGElement>, zone: MapZone) => {
    if (mode === 'builder' && builderTool === 'pen') return; // let click fall through to Pen Tool
    e.stopPropagation();
    setSelectedId(zone.id);
    if (mode !== 'builder' || zone.shape === 'wedge') return;

    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    dragRef.current = {
      zoneId: zone.id,
      startPx: coords[0],
      startPy: coords[1],
      origX: zone.x,
      origY: zone.y,
      origPoints: zone.points ? zone.points.map(([px, py]) => [px, py]) : undefined,
      moved: false,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handleSvgPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

    if (mode === 'builder' && builderTool === 'pen') {
      setPenCursor(coords);
      return;
    }

    const drag = dragRef.current;
    if (!drag || mode !== 'builder') return;

    const dx = coords[0] - drag.startPx;
    const dy = coords[1] - drag.startPy;
    if (dx === 0 && dy === 0) return;
    drag.moved = true;

    // Update ONLY 2D SVG during pointer move (60fps zero-lag!), sync to 3D on pointerUp!
    setZones((prev) =>
      prev.map((z) => {
        if (z.id !== drag.zoneId) return z;
        if (z.shape === 'polygon' && drag.origPoints) {
          const shifted: Array<[number, number]> = drag.origPoints.map(([px, py]) => [
            Math.max(12, Math.min(VIEW_W - 12, px + dx)),
            Math.max(12, Math.min(VIEW_H - 12, py + dy)),
          ]);
          return syncNormalizedFromRect({ ...z, points: shifted });
        }
        const nx = Math.max(12, Math.min(VIEW_W - z.w - 12, drag.origX + dx));
        const ny = Math.max(96, Math.min(VIEW_H - z.h - 12, drag.origY + dy));
        return syncNormalizedFromRect({
          ...z,
          x: nx,
          y: ny,
          pathD: undefined,
          shape: 'rect',
        });
      }),
    );
  };

  const handleSvgPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved) {
      // Commit final dragged positions to 3D viewer once on drop!
      setZones((current) => {
        setZones3D(current);
        return current;
      });
    }
  };

  const handleUploadSvg = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { zones: parsed, detectedStageStyle } = parseSvgToZones(String(reader.result ?? ''));
      if (parsed.length === 0) {
        toast.error(
          isId
            ? 'SVG belum berisi bentuk zona (<rect>, <polygon>, <path>, atau <circle>). Coba export contoh SVG dari builder dulu.'
            : 'No readable zone shapes (<rect>, <polygon>, <path>, or <circle>) found in SVG.',
        );
        return;
      }
      setVenue('custom-svg');
      if (detectedStageStyle) {
        setStageStyle(detectedStageStyle);
      }
      setCustomSvgName(file.name);
      commitZones(parsed);
      setSelectedId(parsed[0].id);
      const tribCount = parsed.filter((z) => z.structure === 'tribune' || z.structure === 'balcony').length;
      toast.success(
        isId
          ? `${parsed.length} zona SVG otomatis jadi 3D${tribCount > 0 ? ` (${tribCount} tribun/balkon)` : ''}!`
          : `${parsed.length} SVG zones auto-converted to 3D${tribCount > 0 ? ` (${tribCount} tribune/balcony)` : ''}!`,
      );
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUploadGlb = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast.error(isId ? 'Ukuran file .glb maksimal 25 MB agar tetap ringan.' : 'Max .glb size is 25 MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const buf = reader.result as ArrayBuffer;
      setCustomGlbBuffer(buf);
      setCustomGlbName(file.name);
      toast.success(
        isId
          ? `Model 3D ${file.name} dimuat lokal! Klik Save Lokal untuk menyimpannya di browser.`
          : `3D model ${file.name} loaded locally!`,
      );
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleSaveLocalProject = async () => {
    const id = `proj-${Date.now()}`;
    const label =
      projectName.trim() ||
      `${venue.toUpperCase()} ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
    const project: LocalSeatmapProject = {
      id,
      name: label,
      updatedAt: Date.now(),
      venue,
      stageStyle,
      zones,
      customSvgName: customSvgName || undefined,
      customGlbName: customGlbName || undefined,
      hasCustomGlb: Boolean(customGlbBuffer),
    };
    try {
      if (customGlbBuffer) {
        await saveLocalGlbBlob(id, customGlbBuffer);
      }
      const nextList = upsertLocalProject(project);
      setSavedProjects(nextList);
      setProjectName('');
      setShowLocalSaves(true);
      toast.success(
        isId
          ? `"${label}" tersimpan 100% lokal di browser (tanpa cloud)!`
          : `"${label}" saved locally in browser storage!`,
      );
    } catch {
      toast.error(isId ? 'Gagal menyimpan ke penyimpanan lokal browser.' : 'Failed to save to local browser storage.');
    }
  };

  const handleLoadLocalProject = async (proj: LocalSeatmapProject) => {
    setVenue(proj.venue);
    setStageStyle(proj.stageStyle);
    commitZones(proj.zones);
    setSelectedId(proj.zones[0]?.id ?? 'ist-a1');
    setCustomSvgName(proj.customSvgName ?? '');
    if (proj.hasCustomGlb) {
      const buf = await loadLocalGlbBlob(proj.id);
      setCustomGlbBuffer(buf);
      setCustomGlbName(buf ? proj.customGlbName ?? 'local.glb' : '');
    } else {
      setCustomGlbBuffer(null);
      setCustomGlbName('');
    }
    toast.success(isId ? `Layout lokal "${proj.name}" dimuat!` : `Loaded local project "${proj.name}"!`);
  };

  const handleDeleteLocalProject = async (projId: string) => {
    const nextList = await removeLocalProject(projId);
    setSavedProjects(nextList);
    toast.success(isId ? 'Layout lokal dihapus.' : 'Deleted local layout.');
  };

  const handleExportSvg = () => {
    const content = exportZonesToSvg(venue, zones, stageStyle);
    const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tixfly-${venue}-layout.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(isId ? 'Layout SVG berhasil diexport!' : 'Exported venue layout SVG!');
  };

  const activeTierMeta = TIER_COLORS[selectedZone.tier];

  return (
    <section className="mt-10">
      <div className="tixfly-card overflow-hidden p-6 sm:p-8">
        {/* Header + Mode Switch + Local Import/Save Actions */}
        <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              Zone Seatmap & Layout Builder
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
              {isId
                ? 'Pilih Zona untuk POV 3D atau Rancang Denah Sendiri'
                : 'Click Any Zone for 3D POV or Build a Custom Layout'}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              {isId
                ? 'Klik zona untuk cek POV 3D setinggi mata asli, gambar zona bebas pakai Pen Tool, atau import file SVG & 3D (.glb) lalu simpan 100% lokal di perangkat Anda.'
                : 'Click any zone for real human-height 3D POV, draw custom polygon zones with Pen Tool, or import SVG & 3D (.glb) saved 100% locally in your browser.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-border bg-surface2 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('preview');
                  setBuilderTool('select');
                  setPenPoints([]);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  mode === 'preview' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Cek POV' : 'Preview POV'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenBuilderMode}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  mode === 'builder' && organizer
                    ? 'bg-lime text-black'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {organizer ? (
                  <Move className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Layout Builder</span>
              </button>
            </div>

            <input
              ref={svgUploadRef}
              type="file"
              accept=".svg,image/svg+xml"
              onChange={handleUploadSvg}
              className="hidden"
            />
            <input
              ref={glbUploadRef}
              type="file"
              accept=".glb,.gltf"
              onChange={handleUploadGlb}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => requireBuilderAuth(() => svgUploadRef.current?.click())}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-bold text-ink hover:border-brand/50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import SVG</span>
            </button>
            <button
              type="button"
              onClick={() => requireBuilderAuth(() => glbUploadRef.current?.click())}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-bold text-ink hover:border-brand/50"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import 3D (.glb)</span>
            </button>
            <button
              type="button"
              onClick={() => requireBuilderAuth(handleExportSvg)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-bold text-ink hover:border-brand/50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export SVG</span>
            </button>
            <button
              type="button"
              onClick={() => requireBuilderAuth(() => setShowLocalSaves((prev) => !prev))}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                showLocalSaves && organizer
                  ? 'border-brand bg-brand/15 text-brand dark:border-lime dark:text-lime'
                  : 'border-border bg-surface2 text-ink hover:border-brand/50'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId ? 'Simpan Lokal' : 'Local Saves'} ({savedProjects.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchVenue('istora')}
              aria-label="Reset venue"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2 text-ink hover:border-brand/50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 100% Local-Only Browser Storage Drawer (Zero Cloud, Auth-Protected) */}
        {showLocalSaves && organizer && (
          <div className="mt-4 rounded-2xl border border-border bg-surface2/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-ink">
                <HardDrive className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Penyimpanan 100% Lokal di Browser (localStorage + IndexedDB · Tanpa Cloud)'
                    : '100% Local Browser Storage (localStorage + IndexedDB · Zero Cloud)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value.slice(0, 32))}
                  placeholder={isId ? 'Nama layout lokal...' : 'Local layout name...'}
                  className="h-9 w-48 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveLocalProject}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Simpan Sekarang' : 'Save Locally'}</span>
                </button>
              </div>
            </div>

            {savedProjects.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadLocalProject(proj)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-brand dark:hover:text-lime"
                    >
                      <FolderOpen className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink">{proj.name}</p>
                        <p className="truncate text-[10px] text-muted">
                          {proj.zones.length} {isId ? 'zona' : 'zones'}
                          {proj.hasCustomGlb ? ` · 3D ${proj.customGlbName}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLocalProject(proj.id)}
                      aria-label="Delete saved layout"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-muted">
                {isId
                  ? 'Belum ada layout tersimpan. Klik "Simpan Sekarang" untuk menyimpan denah, zona Pen Tool, SVG, dan model 3D (.glb) langsung di browser Anda.'
                  : 'No local saves yet. Click "Save Locally" to store your zones, Pen Tool polygons, SVG, and 3D (.glb) directly in this browser.'}
              </p>
            )}
          </div>
        )}

        {/* Venue Tabs + Stage Style */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {VENUE_TABS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => handleSwitchVenue(v.id)}
                className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-bold transition-all ${
                  venue === v.id && !customGlbBuffer
                    ? 'border-brand bg-brand text-white'
                    : 'border-border bg-surface2/60 text-ink hover:border-brand/50'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{v.name}</span>
              </button>
            ))}
            {customSvgName && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-lime/50 bg-lime/15 px-3 text-xs font-bold text-[#2D6A00] dark:text-lime">
                SVG: {customSvgName}
              </span>
            )}
            {customGlbName && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 px-3 text-xs font-bold text-brand dark:text-lime">
                3D: {customGlbName}
                <button
                  type="button"
                  onClick={() => {
                    setCustomGlbBuffer(null);
                    setCustomGlbName('');
                  }}
                  aria-label="Remove custom 3D model"
                  className="ml-0.5 hover:opacity-75"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(venue === 'gbk'
              ? ([{ id: 'center', label: '360° Center' }] as const)
              : ([
                  { id: 'standard', label: 'End Stage' },
                  { id: 'catwalk', label: 'T-Catwalk' },
                  { id: 'center', label: '360° Center' },
                ] as const)
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSwitchStageStyle(opt.id)}
                className={`h-8 rounded-full px-3 text-[11px] font-bold transition-colors ${
                  stageStyle === opt.id
                    ? 'bg-lime text-black'
                    : 'border border-border bg-surface2 text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Layout Builder Toolbar + Pen Tool Controls (Auth-Protected) */}
        {mode === 'builder' && organizer && (
          <div className="mt-4 space-y-3 rounded-2xl border border-brand/30 bg-soft-purple/40 p-4 dark:bg-surface2/65">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* Tool Switch: Select/Drag vs Pen Tool */}
                <div className="inline-flex rounded-full border border-border bg-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBuilderTool('select');
                      setPenPoints([]);
                      setPenCursor(null);
                    }}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                      builderTool === 'select' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Move className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Geser' : 'Select'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderTool('pen')}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                      builderTool === 'pen' ? 'bg-lime text-black' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pen Tool</span>
                  </button>
                </div>

                {builderTool === 'pen' ? (
                  <>
                    <button
                      type="button"
                      disabled={penPoints.length < 3}
                      onClick={finishPenPolygon}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-bold text-black disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isId ? `Selesai (${penPoints.length} titik)` : `Finish (${penPoints.length} pts)`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={penPoints.length === 0}
                      onClick={() => setPenPoints((p) => p.slice(0, -1))}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink disabled:opacity-40"
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Undo</span>
                    </button>
                    <button
                      type="button"
                      disabled={penPoints.length === 0}
                      onClick={() => {
                        setPenPoints([]);
                        setPenCursor(null);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-500/30 bg-surface px-3 text-xs font-bold text-red-500 disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Batal' : 'Clear'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleAddZone}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Tambah Blok' : 'Add Rect'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicateZone}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/50"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Duplikat' : 'Duplicate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteZone}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-500/30 bg-surface px-3.5 text-xs font-bold text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus' : 'Delete'}</span>
                    </button>
                  </>
                )}
              </div>

              <span className="text-[11px] font-semibold text-muted">
                {builderTool === 'pen'
                  ? isId
                    ? 'Klik titik di denah · klik titik pertama / Enter / double-click untuk tutup bentuk'
                    : 'Click to place points · click first point / Enter / double-click to close shape'
                  : isId
                    ? 'Geser blok di denah kiri · lepas klik untuk sync instan ke 3D'
                    : 'Drag blocks smoothly · release to sync cleanly to 3D'}
              </span>
            </div>

            {builderTool === 'select' && (
              <div className="space-y-3 border-t border-border pt-3">
                {/* 3D Structure & Level Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    {isId ? 'Struktur 3D & Level Zona' : '3D Zone Structure & Level'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STRUCTURE_OPTIONS.map((opt) => {
                      const active = getEffectiveStructure(selectedZone) === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedZone.shape === 'wedge'}
                          onClick={() =>
                            updateSelectedZone({
                              structure: opt.id,
                              elevation: opt.defaultElev,
                              isStanding: opt.id === 'flat',
                            })
                          }
                          className={`h-8 rounded-full px-3 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                            active
                              ? 'bg-brand text-white dark:bg-lime dark:text-black'
                              : 'border border-border bg-surface text-muted hover:text-ink'
                          }`}
                        >
                          {isId ? opt.labelId : opt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                      {isId ? 'Nama Zona' : 'Zone Label'}
                    </span>
                    <input
                      type="text"
                      value={selectedZone.label}
                      onChange={(e) => updateSelectedZone({ label: e.target.value.slice(0, 14) })}
                      className="h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-brand focus:outline-none"
                    />
                  </label>

                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                      {isId ? 'Tier Warna' : 'Tier Color'}
                    </span>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {TIER_ORDER.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => updateSelectedZone({ tier: t, isUtility: t === 'utility' })}
                          title={TIER_COLORS[t].label}
                          style={{ backgroundColor: TIER_COLORS[t].color }}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            selectedZone.tier === t ? 'scale-110 border-white' : 'border-transparent opacity-70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Elevasi' : 'Elevation'}</span>
                      <span className="tabular-nums text-ink">+{Math.round(selectedZone.elevation * 100)} cm</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.2}
                      value={selectedZone.elevation}
                      onChange={(e) => {
                        const elev = Number(e.target.value);
                        const curStruct = getEffectiveStructure(selectedZone);
                        const nextStruct: ZoneStructureType =
                          elev <= 0.05
                            ? 'flat'
                            : curStruct === 'flat'
                              ? elev >= 5.2
                                ? 'balcony'
                                : elev >= 1.6
                                  ? 'tribune'
                                  : 'platform'
                              : curStruct;
                        updateSelectedZone({
                          elevation: elev,
                          structure: nextStruct,
                          isStanding: nextStruct === 'flat',
                        });
                      }}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Lebar' : 'Width'}</span>
                      <span className="tabular-nums text-ink">{Math.round(selectedZone.w)}px</span>
                    </span>
                    <input
                      type="range"
                      min={48}
                      max={420}
                      step={4}
                      disabled={selectedZone.shape === 'polygon' || selectedZone.shape === 'wedge'}
                      value={selectedZone.w}
                      onChange={(e) =>
                        updateSelectedZone({ w: Number(e.target.value), pathD: undefined, shape: 'rect' })
                      }
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#6043E8] disabled:opacity-40"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Kapasitas' : 'Capacity'}</span>
                      <span className="tabular-nums text-ink">{selectedZone.capacity}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={2000}
                      step={20}
                      value={selectedZone.capacity}
                      onChange={(e) => updateSelectedZone({ capacity: Number(e.target.value) })}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main 2-Column Split: 2D SVG Map + Ultra-Fast 3D POV Viewer */}
        <div
          className={`mt-5 grid gap-5 ${
            expanded3D ? 'grid-cols-1' : 'lg:grid-cols-[0.95fr_1.05fr] lg:items-stretch'
          }`}
        >
          {!expanded3D && (
            <div className="flex flex-col justify-between rounded-[22px] border border-border bg-[#0C0B16] p-4">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-white/80">
                <span className="font-bold">
                  {mode === 'builder'
                    ? builderTool === 'pen'
                      ? isId
                        ? 'Pen Tool aktif — klik titik-titik untuk menggambar zona poligon'
                        : 'Pen Tool active — click points to draw a custom zone polygon'
                      : isId
                        ? 'Drag blok untuk atur posisi layout'
                        : 'Drag blocks to reposition layout'
                    : isId
                      ? 'Klik blok zona untuk lihat POV 3D'
                      : 'Click any zone block to view 3D POV'}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-[#C6FF34]">
                  {zones.length} {isId ? 'zona' : 'zones'} · {totalCapacity.toLocaleString('id-ID')} cap
                </span>
              </div>

              <svg
                ref={svgRef}
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                onClick={handleSvgClickCanvas}
                onDoubleClick={handleSvgDoubleClick}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerLeave={handleSvgPointerUp}
                className={`mx-auto w-full max-w-[520px] select-none touch-none ${
                  mode === 'builder' && builderTool === 'pen' ? 'cursor-crosshair' : ''
                }`}
                role="img"
                aria-label="Zone-based venue seatmap"
              >
                {mode === 'builder' && (
                  <defs>
                    <pattern id="builderGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                      <path
                        d="M 24 0 L 0 0 0 24"
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                      />
                    </pattern>
                  </defs>
                )}
                {mode === 'builder' && (
                  <rect width={VIEW_W} height={VIEW_H} fill="url(#builderGrid)" rx="16" />
                )}

                {venue === 'gbk' && (
                  <circle
                    cx={VIEW_W / 2}
                    cy={VIEW_H / 2}
                    r={252}
                    fill="#0D1A3A"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="2"
                  />
                )}

                {/* Main Stage Shape */}
                {stageStyle === 'center' || venue === 'gbk' ? (
                  <g>
                    <rect
                      x={272}
                      y={184}
                      width={56}
                      height={172}
                      rx={10}
                      fill="#161428"
                      stroke="#C6FF34"
                      strokeWidth="2"
                    />
                    <text
                      x={300}
                      y={274}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="11"
                      fontWeight="800"
                      letterSpacing="1.5"
                    >
                      STAGE
                    </text>
                  </g>
                ) : (
                  <g>
                    <path
                      d="M178,24 H422 L442,60 H456 V112 H144 V60 H158 Z"
                      fill="#64748B"
                      fillOpacity="0.45"
                      stroke="#FFFFFF"
                      strokeOpacity="0.6"
                      strokeWidth="1.5"
                    />
                    <text
                      x={300}
                      y={76}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="17"
                      fontWeight="900"
                      letterSpacing="2.4"
                    >
                      STAGE
                    </text>
                    {stageStyle === 'catwalk' && (
                      <>
                        <rect x={284} y={112} width={32} height={90} fill="#64748B" fillOpacity="0.45" />
                        <rect
                          x={256}
                          y={202}
                          width={88}
                          height={60}
                          rx={6}
                          fill="#64748B"
                          fillOpacity="0.52"
                          stroke="#C6FF34"
                          strokeWidth="1.5"
                        />
                      </>
                    )}
                  </g>
                )}

                {/* Solid Zone Shapes */}
                {zones.map((z) => {
                  const meta = TIER_COLORS[z.tier];
                  const isActive = z.id === selectedZone.id;
                  const path = z.pathD ?? makeRectPath(z.x, z.y, z.w, z.h, 8);
                  return (
                    <g
                      key={z.id}
                      onPointerDown={(e) => handleSvgPointerDown(e, z)}
                      className={
                        mode === 'builder' && builderTool === 'pen'
                          ? 'cursor-crosshair'
                          : mode === 'builder' && z.shape !== 'wedge'
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-pointer'
                      }
                    >
                      <path
                        d={path}
                        fill={meta.color}
                        fillOpacity={isActive ? 0.92 : z.isUtility ? 0.45 : 0.68}
                        stroke={isActive ? '#C6FF34' : '#FFFFFF'}
                        strokeOpacity={isActive ? 1 : 0.55}
                        strokeWidth={isActive ? 2.8 : 1.2}
                      />
                      <text
                        x={z.lx}
                        y={z.sublabel ? z.ly - 4 : z.ly + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={z.shape === 'wedge' ? '10' : '13'}
                        fontWeight="800"
                        style={{ pointerEvents: 'none' }}
                      >
                        {z.label}
                      </text>
                      {z.sublabel && (
                        <text
                          x={z.lx}
                          y={z.ly + 11}
                          textAnchor="middle"
                          fill="rgba(255,255,255,0.85)"
                          fontSize="9"
                          fontWeight="600"
                          style={{ pointerEvents: 'none' }}
                        >
                          {z.sublabel}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Live Pen Tool Polygon Preview */}
                {mode === 'builder' && builderTool === 'pen' && penPoints.length > 0 && (
                  <g style={{ pointerEvents: 'none' }}>
                    {penPoints.length >= 3 && (
                      <polygon
                        points={penPoints.map(([x, y]) => `${x},${y}`).join(' ')}
                        fill="#C6FF34"
                        fillOpacity="0.18"
                      />
                    )}
                    <polyline
                      points={[...penPoints, ...(penCursor ? [penCursor] : [])]
                        .map(([x, y]) => `${x},${y}`)
                        .join(' ')}
                      fill="none"
                      stroke="#C6FF34"
                      strokeWidth="2.2"
                      strokeDasharray="6 4"
                    />
                    {penPoints.map(([px, py], i) => (
                      <circle
                        key={`${px}-${py}-${i}`}
                        cx={px}
                        cy={py}
                        r={i === 0 && penPoints.length >= 3 ? 7 : 4.5}
                        fill={i === 0 ? '#C6FF34' : '#FFFFFF'}
                        stroke="#0C0B16"
                        strokeWidth="2"
                      />
                    ))}
                  </g>
                )}
              </svg>

              {/* Selected Zone Summary Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white">
                <div>
                  <p className="font-extrabold">
                    {selectedZone.label}
                    {selectedZone.sublabel ? ` · ${selectedZone.sublabel}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/65">
                    {activeTierMeta.label} · {resolveZoneStructureLabel(selectedZone, isId)} ·{' '}
                    {selectedZone.elevation > 0
                      ? `+${Math.round(selectedZone.elevation * 100)} cm`
                      : isId
                        ? 'Lantai Dasar'
                        : 'Floor Level'}{' '}
                    {selectedZone.capacity > 0 ? `· ${selectedZone.capacity} cap` : ''}
                  </p>
                </div>
                <span className="text-sm font-extrabold tabular-nums text-[#C6FF34]">
                  {selectedZone.isUtility ? 'FOH / Non-Sale' : formatIDR(activeTierMeta.price)}
                </span>
              </div>
            </div>
          )}

          {/* Right: Memoized Ultra-Fast Live 3D Zone POV Viewer */}
          <Seatmap3DPovViewer
            venue={venue}
            stageStyle={stageStyle}
            zones={zones3D}
            selectedZone={selectedZone3D}
            customGlbBuffer={customGlbBuffer}
            customGlbName={customGlbName}
            expanded={expanded3D}
            onToggleExpand={handleToggleExpand}
          />
        </div>
      </div>
    </section>
  );
}
