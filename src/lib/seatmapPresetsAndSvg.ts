import type {
  SeatTierId,
  StageLayoutStyle,
  VenuePresetId,
} from '../components/Seatmap3DPovViewer';
import type {
  EmbeddedEventSeatmap,
  SavedZoneData,
  ZoneStructureType,
} from './seatmapLocalStore';
import type { SeatZoneId, SeatmapConfig } from '../types/simulator';

export const VIEW_W = 600;
export const VIEW_H = 540;
export const TIER_ORDER: SeatTierId[] = ['vvip', 'vip', 'cat1', 'cat2', 'festival', 'utility'];

export function makeRectPath(x: number, y: number, w: number, h: number, r = 8): string {
  return `M${x + r},${y} h${w - r * 2} a${r},${r} 0 0 1 ${r},${r} v${h - r * 2} a${r},${r} 0 0 1 -${r},${r} h-${w - r * 2} a${r},${r} 0 0 1 -${r},-${r} v-${h - r * 2} a${r},${r} 0 0 1 ${r},-${r} z`;
}

export function makePolygonPath(pts: Array<[number, number]>): string {
  if (pts.length < 3) return '';
  return `M ${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ')} Z`;
}

export function polygonBounds(pts: Array<[number, number]>) {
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

export function polarToCart(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function makeWedgePath(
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

export function syncNormalizedFromRect(z: SavedZoneData): SavedZoneData {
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

/** 1. ISTORA SENAYAN — 1:1 Proportional 2D Layout matching real 3D coordinates (zero overlaps) */
export function createIstoraZones(
  stageStyle: StageLayoutStyle = 'center',
  courtSeating = true,
): SavedZoneData[] {
  const isCenter = stageStyle === 'center';
  const raw: Array<Omit<SavedZoneData, 'nx' | 'nz' | 'nw' | 'nd'>> = [];

  if (courtSeating) {
    if (isCenter) {
      raw.push(
        {
          id: 'ist-floor-n',
          label: 'COURT N',
          sublabel: '+22cm',
          tier: 'vvip',
          x: 234,
          y: 145,
          w: 132,
          h: 70,
          lx: 300,
          ly: 180,
          elevation: 0.25,
          structure: 'platform',
          capacity: 340,
        },
        {
          id: 'ist-floor-s',
          label: 'COURT S',
          sublabel: '+22cm',
          tier: 'vvip',
          x: 234,
          y: 325,
          w: 132,
          h: 70,
          lx: 300,
          ly: 360,
          elevation: 0.25,
          structure: 'platform',
          capacity: 340,
        },
        {
          id: 'ist-floor-w',
          label: 'COURT W',
          tier: 'vvip',
          x: 200,
          y: 220,
          w: 49,
          h: 100,
          lx: 224.5,
          ly: 270,
          elevation: 0.25,
          structure: 'platform',
          capacity: 340,
        },
        {
          id: 'ist-floor-e',
          label: 'COURT E',
          tier: 'vvip',
          x: 351,
          y: 220,
          w: 49,
          h: 100,
          lx: 375.5,
          ly: 270,
          elevation: 0.25,
          structure: 'platform',
          capacity: 340,
        },
      );
    } else if (stageStyle === 'catwalk') {
      raw.push(
        {
          id: 'ist-pit-l',
          label: 'FLOOR L',
          sublabel: 'VVIP',
          tier: 'vvip',
          x: 204,
          y: 208,
          w: 66,
          h: 84,
          lx: 237,
          ly: 250,
          elevation: 0.2,
          structure: 'platform',
          capacity: 280,
        },
        {
          id: 'ist-pit-r',
          label: 'FLOOR R',
          sublabel: 'VVIP',
          tier: 'vvip',
          x: 330,
          y: 208,
          w: 66,
          h: 84,
          lx: 363,
          ly: 250,
          elevation: 0.2,
          structure: 'platform',
          capacity: 280,
        },
        {
          id: 'ist-floor-bl',
          label: 'VIP FL L',
          sublabel: '+36cm',
          tier: 'vip',
          x: 204,
          y: 309,
          w: 66,
          h: 81,
          lx: 237,
          ly: 349.5,
          elevation: 0.4,
          structure: 'platform',
          capacity: 280,
        },
        {
          id: 'ist-ctrl',
          label: 'FOH',
          tier: 'utility',
          x: 278,
          y: 332,
          w: 44,
          h: 36,
          lx: 300,
          ly: 350,
          elevation: 0.6,
          structure: 'platform',
          isUtility: true,
          capacity: 0,
        },
        {
          id: 'ist-floor-br',
          label: 'VIP FL R',
          sublabel: '+36cm',
          tier: 'vip',
          x: 330,
          y: 309,
          w: 66,
          h: 81,
          lx: 363,
          ly: 349.5,
          elevation: 0.4,
          structure: 'platform',
          capacity: 280,
        },
      );
    } else {
      raw.push(
        {
          id: 'ist-floor-fl',
          label: 'VVIP FL L',
          sublabel: 'Seated',
          tier: 'vvip',
          x: 204,
          y: 208,
          w: 88,
          h: 84,
          lx: 248,
          ly: 250,
          elevation: 0.2,
          structure: 'platform',
          capacity: 320,
        },
        {
          id: 'ist-floor-fr',
          label: 'VVIP FL R',
          sublabel: 'Seated',
          tier: 'vvip',
          x: 308,
          y: 208,
          w: 88,
          h: 84,
          lx: 352,
          ly: 250,
          elevation: 0.2,
          structure: 'platform',
          capacity: 320,
        },
        {
          id: 'ist-floor-bl',
          label: 'VIP FL L',
          sublabel: '+36cm',
          tier: 'vip',
          x: 204,
          y: 309,
          w: 66,
          h: 81,
          lx: 237,
          ly: 349.5,
          elevation: 0.4,
          structure: 'platform',
          capacity: 260,
        },
        {
          id: 'ist-ctrl',
          label: 'FOH',
          tier: 'utility',
          x: 278,
          y: 332,
          w: 44,
          h: 36,
          lx: 300,
          ly: 350,
          elevation: 0.6,
          structure: 'platform',
          isUtility: true,
          capacity: 0,
        },
        {
          id: 'ist-floor-br',
          label: 'VIP FL R',
          sublabel: '+36cm',
          tier: 'vip',
          x: 330,
          y: 309,
          w: 66,
          h: 81,
          lx: 363,
          ly: 349.5,
          elevation: 0.4,
          structure: 'platform',
          capacity: 260,
        },
      );
    }
  }

  raw.push(
    {
      id: 'ist-vip-wn',
      label: 'VIP W-N',
      tier: 'vip',
      x: 91,
      y: isCenter ? 154 : 192,
      w: 91,
      h: isCenter ? 84 : 46,
      lx: 136.5,
      ly: isCenter ? 196 : 215,
      elevation: 3.7,
      structure: 'tribune',
      capacity: isCenter ? 430 : 280,
    },
    {
      id: 'ist-royal',
      label: 'ROYAL BOX',
      sublabel: 'VVIP',
      tier: 'vvip',
      x: 91,
      y: 244,
      w: 91,
      h: 52,
      lx: 136.5,
      ly: 270,
      elevation: 4.4,
      structure: 'balcony',
      capacity: 180,
    },
    {
      id: 'ist-vip-ws',
      label: 'VIP W-S',
      tier: 'vip',
      x: 91,
      y: 302,
      w: 91,
      h: 84,
      lx: 136.5,
      ly: 344,
      elevation: 3.7,
      structure: 'tribune',
      capacity: 440,
    },
    {
      id: 'ist-vip-en',
      label: 'VIP E-N',
      tier: 'vip',
      x: 418,
      y: isCenter ? 154 : 192,
      w: 91,
      h: isCenter ? 113 : 75,
      lx: 463.5,
      ly: isCenter ? 210.5 : 229.5,
      elevation: 3.7,
      structure: 'tribune',
      capacity: isCenter ? 575 : 420,
    },
    {
      id: 'ist-vip-es',
      label: 'VIP E-S',
      tier: 'vip',
      x: 418,
      y: 273,
      w: 91,
      h: 113,
      lx: 463.5,
      ly: 329.5,
      elevation: 3.7,
      structure: 'tribune',
      capacity: 575,
    },
  );

  if (isCenter) {
    raw.push(
      {
        id: 'ist-trib-n',
        label: 'NORTH',
        sublabel: 'Tribune',
        tier: 'cat1',
        x: 218,
        y: 20,
        w: 164,
        h: 91,
        lx: 300,
        ly: 65.5,
        elevation: 3.9,
        structure: 'tribune',
        capacity: 1220,
      },
      {
        id: 'ist-corner-nw',
        label: 'NW CORNER',
        tier: 'cat2',
        shape: 'polygon',
        points: [
          [91, 20],
          [212, 20],
          [212, 111],
          [182, 111],
          [182, 148],
          [91, 148],
        ],
        x: 91,
        y: 20,
        w: 121,
        h: 128,
        lx: 140,
        ly: 70,
        elevation: 4.1,
        structure: 'tribune',
        capacity: 630,
      },
      {
        id: 'ist-corner-ne',
        label: 'NE CORNER',
        tier: 'cat2',
        shape: 'polygon',
        points: [
          [388, 20],
          [509, 20],
          [509, 148],
          [418, 148],
          [418, 111],
          [388, 111],
        ],
        x: 388,
        y: 20,
        w: 121,
        h: 128,
        lx: 460,
        ly: 70,
        elevation: 4.1,
        structure: 'tribune',
        capacity: 630,
      },
    );
  }

  raw.push(
    {
      id: 'ist-trib-s',
      label: 'SOUTH',
      sublabel: 'Tribune',
      tier: 'cat1',
      x: 218,
      y: 429,
      w: 164,
      h: 91,
      lx: 300,
      ly: 474.5,
      elevation: 3.9,
      structure: 'tribune',
      capacity: 1220,
    },
    {
      id: 'ist-corner-sw',
      label: 'SW CORNER',
      tier: 'cat2',
      shape: 'polygon',
      points: [
        [91, 392],
        [182, 392],
        [182, 429],
        [212, 429],
        [212, 520],
        [91, 520],
      ],
      x: 91,
      y: 392,
      w: 121,
      h: 128,
      lx: 140,
      ly: 472,
      elevation: 4.1,
      structure: 'tribune',
      capacity: 630,
    },
    {
      id: 'ist-corner-se',
      label: 'SE CORNER',
      tier: 'cat2',
      shape: 'polygon',
      points: [
        [418, 392],
        [509, 392],
        [509, 520],
        [388, 520],
        [388, 429],
        [418, 429],
      ],
      x: 388,
      y: 392,
      w: 121,
      h: 128,
      lx: 460,
      ly: 472,
      elevation: 4.1,
      structure: 'tribune',
      capacity: 630,
    },
  );

  return raw.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
}

/** 2. BALAI SARBINI — Circular Horseshoe Auditorium */
export function createBalaiSarbiniZones(): SavedZoneData[] {
  const cx = VIEW_W / 2;
  const cy = 268;
  const zones: SavedZoneData[] = [];

  const pitBlocks: Array<{
    id: string;
    label: string;
    sublabel?: string;
    tier: SeatTierId;
    x: number;
    y: number;
    w: number;
    h: number;
    elevation: number;
    capacity: number;
  }> = [
    { id: 'bs-pit-fl', label: 'PIT FRONT L', tier: 'vvip', x: 222, y: 146, w: 72, h: 102, elevation: 0.08, capacity: 140 },
    { id: 'bs-pit-fr', label: 'PIT FRONT R', tier: 'vvip', x: 306, y: 146, w: 72, h: 102, elevation: 0.08, capacity: 140 },
    { id: 'bs-pit-bl', label: 'PIT BACK L', tier: 'vip', x: 222, y: 254, w: 72, h: 106, elevation: 0.14, capacity: 140 },
    { id: 'bs-pit-br', label: 'PIT BACK R', tier: 'vip', x: 306, y: 254, w: 72, h: 106, elevation: 0.14, capacity: 140 },
  ];
  pitBlocks.forEach((f) => {
    zones.push(
      syncNormalizedFromRect({
        ...f,
        lx: f.x + f.w / 2,
        ly: f.y + f.h / 2,
        structure: 'flat',
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
  });

  const innerDefs: Array<{
    id: string;
    label: string;
    tier: SeatTierId;
    rIn: number;
    startDeg: number;
    endDeg: number;
    elevation: number;
    capacity: number;
  }> = [
    { id: 'bs-vip-r', label: 'VIP R', tier: 'vip', rIn: 130, startDeg: 58, endDeg: 100, elevation: 2.2, capacity: 82 },
    { id: 'bs-silver-r1', label: 'CAT 1 R1', tier: 'cat1', rIn: 130, startDeg: 104, endDeg: 134, elevation: 2.4, capacity: 68 },
    { id: 'bs-silver-r2', label: 'CAT 1 R2', tier: 'cat1', rIn: 130, startDeg: 138, endDeg: 164, elevation: 2.4, capacity: 62 },
    { id: 'bs-plat-c', label: 'PLAT C', tier: 'vvip', rIn: 136, startDeg: 168, endDeg: 192, elevation: 2.6, capacity: 64 },
    { id: 'bs-silver-l2', label: 'CAT 1 L2', tier: 'cat1', rIn: 130, startDeg: 196, endDeg: 222, elevation: 2.4, capacity: 62 },
    { id: 'bs-silver-l1', label: 'CAT 1 L1', tier: 'cat1', rIn: 130, startDeg: 226, endDeg: 256, elevation: 2.4, capacity: 68 },
    { id: 'bs-vip-l', label: 'VIP L', tier: 'vip', rIn: 130, startDeg: 260, endDeg: 302, elevation: 2.2, capacity: 82 },
  ];
  for (const w of innerDefs) {
    const midDeg = (w.startDeg + w.endDeg) / 2;
    const labelPos = polarToCart(cx, cy, (w.rIn + 182) * 0.5, midDeg);
    zones.push({
      id: w.id,
      label: w.label,
      tier: w.tier,
      pathD: makeWedgePath(cx, cy, w.rIn, 182, w.startDeg, w.endDeg),
      lx: labelPos.x,
      ly: labelPos.y,
      x: labelPos.x - 18,
      y: labelPos.y - 16,
      w: 36,
      h: 32,
      nx: (labelPos.x / VIEW_W - 0.5) * 1.85,
      nz: (labelPos.y / VIEW_H - 0.48) * 1.78,
      nw: 0.24,
      nd: 0.22,
      elevation: w.elevation,
      structure: 'tribune',
      capacity: w.capacity,
      shape: 'wedge',
    });
  }

  const outerDefs: Array<{
    id: string;
    label: string;
    tier: SeatTierId;
    rIn: number;
    rOut: number;
    startDeg: number;
    endDeg: number;
    elevation: number;
    capacity: number;
    isUtility?: boolean;
  }> = [
    { id: 'bs-trib-r1', label: 'TRIBUN R1', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 56, endDeg: 92, elevation: 5.2, capacity: 112 },
    { id: 'bs-trib-r2', label: 'TRIBUN R2', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 96, endDeg: 130, elevation: 5.2, capacity: 108 },
    { id: 'bs-trib-r3', label: 'TRIBUN R3', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 134, endDeg: 163, elevation: 5.2, capacity: 96 },
    { id: 'bs-foh', label: 'FOH', tier: 'utility', rIn: 192, rOut: 238, startDeg: 167, endDeg: 193, elevation: 4.25, capacity: 0, isUtility: true },
    { id: 'bs-trib-l3', label: 'TRIBUN L3', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 197, endDeg: 226, elevation: 5.2, capacity: 96 },
    { id: 'bs-trib-l2', label: 'TRIBUN L2', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 230, endDeg: 264, elevation: 5.2, capacity: 108 },
    { id: 'bs-trib-l1', label: 'TRIBUN L1', tier: 'cat2', rIn: 192, rOut: 244, startDeg: 268, endDeg: 304, elevation: 5.2, capacity: 112 },
  ];
  for (const w of outerDefs) {
    const midDeg = (w.startDeg + w.endDeg) / 2;
    const midR = (w.rIn + w.rOut) * 0.5;
    const labelPos = polarToCart(cx, cy, midR, midDeg);
    zones.push({
      id: w.id,
      label: w.label,
      tier: w.tier,
      pathD: makeWedgePath(cx, cy, w.rIn, w.rOut, w.startDeg, w.endDeg),
      lx: labelPos.x,
      ly: labelPos.y,
      x: labelPos.x - 18,
      y: labelPos.y - 16,
      w: 36,
      h: 32,
      nx: (labelPos.x / VIEW_W - 0.5) * 1.85,
      nz: (labelPos.y / VIEW_H - 0.48) * 1.78,
      nw: 0.24,
      nd: 0.22,
      elevation: w.elevation,
      structure: w.isUtility ? 'platform' : 'tribune',
      isUtility: w.isUtility,
      capacity: w.capacity,
      shape: 'wedge',
    });
  }

  return zones;
}

/** 3. ICE BSD HALL — Nusantara Hall 1/2/3 + Expo Concourse Conference Layout */
export function createIceBsdZones(): SavedZoneData[] {
  const raw: Array<Omit<SavedZoneData, 'nx' | 'nz' | 'nw' | 'nd'>> = [
    { id: 'ice-fnb', label: 'F&B EXPO', sublabel: 'Hall 3', tier: 'cat2', x: 186, y: 36, w: 228, h: 102, lx: 300, ly: 87, elevation: 0.08, structure: 'flat', isStanding: true, capacity: 320 },
    { id: 'ice-stage-2', label: 'STAGE 2', sublabel: 'Breakout Hall', tier: 'cat1', x: 186, y: 148, w: 228, h: 108, lx: 300, ly: 202, elevation: 0.12, structure: 'platform', capacity: 420 },
    { id: 'ice-main-stage', label: 'MAIN STAGE', sublabel: 'Nusantara 1', tier: 'vvip', x: 186, y: 266, w: 228, h: 112, lx: 300, ly: 322, elevation: 0.12, structure: 'platform', capacity: 560 },
    { id: 'ice-vvip', label: 'VVIP LOUNGE', sublabel: 'Green Room', tier: 'vip', x: 58, y: 52, w: 110, h: 96, lx: 113, ly: 100, elevation: 0.12, structure: 'platform', capacity: 80 },
    { id: 'ice-expert', label: 'EXPERT CLASS', sublabel: '3 Class Pods', tier: 'vip', x: 58, y: 168, w: 110, h: 176, lx: 113, ly: 256, elevation: 0.12, structure: 'platform', capacity: 180 },
    { id: 'ice-expo-s', label: 'EXPO 2×2m', sublabel: 'Small Booths', tier: 'cat2', x: 432, y: 66, w: 108, h: 96, lx: 486, ly: 114, elevation: 0.06, structure: 'flat', isStanding: true, capacity: 120 },
    { id: 'ice-expo-m', label: 'EXPO 3×3m', sublabel: 'Std Booths', tier: 'cat1', x: 432, y: 176, w: 108, h: 108, lx: 486, ly: 230, elevation: 0.06, structure: 'flat', isStanding: true, capacity: 160 },
    { id: 'ice-expo-l', label: 'EXPO 6×3m', sublabel: 'Pavilion', tier: 'festival', x: 432, y: 298, w: 108, h: 92, lx: 486, ly: 344, elevation: 0.06, structure: 'flat', isStanding: true, capacity: 180 },
    { id: 'ice-activation', label: 'ACTIVATION', sublabel: 'Brand Booth', tier: 'festival', x: 162, y: 394, w: 140, h: 52, lx: 232, ly: 420, elevation: 0.06, structure: 'flat', isStanding: true, capacity: 140 },
    { id: 'ice-reg', label: 'CHECK-IN', sublabel: 'Reg Desk', tier: 'utility', x: 314, y: 394, w: 106, h: 52, lx: 367, ly: 420, elevation: 0.06, structure: 'platform', isUtility: true, capacity: 0 },
    { id: 'ice-gate', label: 'MAIN GATE', sublabel: 'Entrance', tier: 'vvip', x: 214, y: 458, w: 172, h: 42, lx: 300, ly: 479, elevation: 0.06, structure: 'flat', isStanding: true, capacity: 100 },
  ];
  return raw.map((z) => syncNormalizedFromRect({ ...z, nx: 0, nz: 0, nw: 0, nd: 0 }));
}

export function createCenterArenaZones(prefix: string): SavedZoneData[] {
  const raw: Array<Omit<SavedZoneData, 'nx' | 'nz' | 'nw' | 'nd'>> = [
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

export function getPresetZones(
  id: Exclude<VenuePresetId, 'custom-svg'>,
  stageStyle?: StageLayoutStyle,
  courtSeating = true,
): SavedZoneData[] {
  if (id === 'balai-sarbini') return createBalaiSarbiniZones();
  if (id === 'istora') return createIstoraZones(stageStyle ?? 'center', courtSeating);
  return createIceBsdZones();
}

export const VENUE_TEMPLATE_LIST: Array<{
  id: Exclude<VenuePresetId, 'custom-svg'>;
  name: string;
  city: string;
  subtitleId: string;
  subtitleEn: string;
  defaultStageStyle: StageLayoutStyle;
}> = [
  {
    id: 'istora',
    name: 'Istora Senayan',
    city: 'Jakarta',
    subtitleId: 'Arena Indoor Tribun + Court Seating (360° / End Stage)',
    subtitleEn: 'Indoor Tribune Arena + Court Seating (360° / End Stage)',
    defaultStageStyle: 'center',
  },
  {
    id: 'balai-sarbini',
    name: 'Balai Sarbini',
    city: 'Jakarta',
    subtitleId: 'Auditorium Horseshoe Dome + Orchestra Pit + Balkon',
    subtitleEn: 'Circular Horseshoe Dome + Orchestra Pit + Balcony',
    defaultStageStyle: 'standard',
  },
  {
    id: 'ice-bsd',
    name: 'ICE BSD Hall',
    city: 'Tangerang',
    subtitleId: 'Nusantara Hall 1/2/3 + Expo Booth & Conference Layout',
    subtitleEn: 'Nusantara Hall 1/2/3 + Expo Booth & Conference Layout',
    defaultStageStyle: 'standard',
  },
];

export function buildEmbeddedSeatmapFromPreset(
  venue: Exclude<VenuePresetId, 'custom-svg'>,
  stageStyle?: StageLayoutStyle,
  courtSeating = true,
): EmbeddedEventSeatmap {
  const meta = VENUE_TEMPLATE_LIST.find((v) => v.id === venue) ?? VENUE_TEMPLATE_LIST[0];
  const resolvedStage = stageStyle ?? meta.defaultStageStyle;
  const zones = getPresetZones(venue, resolvedStage, courtSeating);
  const totalCapacity = zones.reduce((sum, z) => sum + (z.isUtility ? 0 : z.capacity), 0);
  return {
    id: `tpl-${venue}-${resolvedStage}`,
    name: `${meta.name} — ${meta.city}`,
    venue,
    stageStyle: resolvedStage,
    zones,
    totalCapacity,
    updatedAt: Date.now(),
  };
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

export function parseSvgToZones(svgText: string): {
  zones: SavedZoneData[];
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

  const zones: SavedZoneData[] = [];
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

  Array.from(svgEl.querySelectorAll('rect')).forEach((el, idx) => {
    if (el.hasAttribute('data-outline') || el.hasAttribute('data-prop-id')) return;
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

const SIM_TO_SEAT_TIER: Record<SeatZoneId, SeatTierId> = {
  vvip: 'vvip',
  vip: 'vip',
  regular: 'cat1',
  economy: 'cat2',
};

const TIER_ELEVATION: Record<SeatTierId, { elev: number; structure: ZoneStructureType }> = {
  vvip: { elev: 0.25, structure: 'flat' },
  vip: { elev: 0.9, structure: 'platform' },
  cat1: { elev: 1.75, structure: 'tribune' },
  cat2: { elev: 2.8, structure: 'tribune' },
  festival: { elev: 0.15, structure: 'flat' },
  utility: { elev: 0.4, structure: 'flat' },
};

/**
 * Converts Quick Builder (rows/cols/tables) into an interactive EmbeddedEventSeatmap
 * with 2D SVG blocks & 3D POV zones so events created via Quick Builder show full
 * interactive 2D + 3D seatmaps on the public event landing page.
 */
export function buildEmbeddedSeatmapFromQuickBuilder(
  config: SeatmapConfig,
  eventName = 'Event Seatmap',
): EmbeddedEventSeatmap {
  const zones: SavedZoneData[] = [];

  if (config.preset === 'gala') {
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(config.tables))));
    const rowCount = Math.ceil(config.tables / cols);
    const padX = 72;
    const topY = 128;
    const availW = VIEW_W - padX * 2;
    const availH = VIEW_H - topY - 42;
    const cellW = availW / cols;
    const cellH = availH / Math.max(1, rowCount);

    for (let t = 0; t < config.tables; t++) {
      const col = t % cols;
      const row = Math.floor(t / cols);
      const simZone: SeatZoneId = t < 2 ? 'vvip' : t < 5 ? 'vip' : 'regular';
      const tier = SIM_TO_SEAT_TIER[simZone];
      const boxW = Math.min(104, cellW - 14);
      const boxH = Math.min(92, cellH - 14);
      const x = padX + col * cellW + (cellW - boxW) / 2;
      const y = topY + row * cellH + (cellH - boxH) / 2;
      const meta = TIER_ELEVATION[tier];

      zones.push(
        syncNormalizedFromRect({
          id: `qb-table-${t + 1}`,
          label: `TABLE ${t + 1}`,
          tier,
          shape: 'rect',
          x,
          y,
          w: boxW,
          h: boxH,
          lx: x + boxW / 2,
          ly: y + boxH / 2,
          elevation: meta.elev,
          structure: meta.structure,
          isStanding: false,
          isUtility: false,
          capacity: config.seatsPerTable,
          nx: 0,
          nz: 0,
          nw: 0,
          nd: 0,
        }),
      );
    }

    const totalCapacity = config.tables * config.seatsPerTable;
    return {
      id: `qb-gala-${Date.now().toString(36)}`,
      name: `${eventName || 'Event'} · Gala Tables`,
      venue: 'custom-svg',
      stageStyle: 'standard',
      zones,
      totalCapacity,
      updatedAt: Date.now(),
    };
  }

  // Row-based layouts: group contiguous rows sharing the same tier into clean clickable blocks
  const tierForRow = (r: number): SeatTierId => {
    const zId: SeatZoneId =
      config.rowZones[r] ??
      (r === 0 ? 'vvip' : r < 3 ? 'vip' : r < 6 ? 'regular' : 'economy');
    return SIM_TO_SEAT_TIER[zId];
  };

  interface RowGroup {
    tier: SeatTierId;
    startRow: number;
    endRow: number;
  }

  const groups: RowGroup[] = [];
  for (let r = 0; r < config.rows; r++) {
    const t = tierForRow(r);
    const last = groups[groups.length - 1];
    if (last && last.tier === t) {
      last.endRow = r;
    } else {
      groups.push({ tier: t, startRow: r, endRow: r });
    }
  }

  let currentY = 122;
  if (config.preset === 'arena') {
    const festH = 66;
    zones.push(
      syncNormalizedFromRect({
        id: 'qb-festival-pit',
        label: 'FESTIVAL PIT',
        tier: 'festival',
        shape: 'rect',
        x: 108,
        y: currentY,
        w: 384,
        h: festH,
        lx: 300,
        ly: currentY + festH / 2,
        elevation: 0.15,
        structure: 'flat',
        isStanding: true,
        isUtility: false,
        capacity: Math.max(80, config.cols * 14),
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      }),
    );
    currentY += festH + 14;
  }

  const availH = VIEW_H - currentY - 34;
  const gapY = 10;
  const totalUnitH = Math.max(24, availH - Math.max(0, groups.length - 1) * gapY);
  const splits = config.aisles > 0 ? config.aisles + 1 : 1;
  const tierNames: Record<SeatTierId, string> = {
    vvip: 'VVIP',
    vip: 'VIP',
    cat1: 'REGULAR',
    cat2: 'ECONOMY',
    festival: 'STANDING',
    utility: 'FOH',
  };

  let cursorY = currentY;
  groups.forEach((g, gIdx) => {
    const rowSpan = g.endRow - g.startRow + 1;
    const h = Math.max(30, (rowSpan / config.rows) * totalUnitH);
    const totalW = 468;
    const startX = (VIEW_W - totalW) / 2;
    const gapX = splits > 1 ? 14 : 0;
    const blockW = (totalW - gapX * (splits - 1)) / splits;
    const rowRange =
      g.startRow === g.endRow
        ? `ROW ${String.fromCharCode(65 + g.startRow)}`
        : `${String.fromCharCode(65 + g.startRow)}-${String.fromCharCode(65 + g.endRow)}`;
    const meta = TIER_ELEVATION[g.tier];
    const perBlockSeats = Math.max(1, Math.round((rowSpan * config.cols) / splits));

    for (let s = 0; s < splits; s++) {
      const bx = startX + s * (blockW + gapX);
      const secSuffix = splits > 1 ? ` ${String.fromCharCode(65 + s)}` : '';
      zones.push(
        syncNormalizedFromRect({
          id: `qb-grp-${gIdx}-${s}`,
          label: `${tierNames[g.tier]}${secSuffix} (${rowRange})`,
          tier: g.tier,
          shape: 'rect',
          x: bx,
          y: cursorY,
          w: blockW,
          h,
          lx: bx + blockW / 2,
          ly: cursorY + h / 2,
          elevation: meta.elev,
          structure: meta.structure,
          isStanding: false,
          isUtility: false,
          capacity: perBlockSeats,
          tribuneMeta:
            meta.structure === 'tribune'
              ? {
                  model: 'straight',
                  stairCount: Math.max(1, config.aisles),
                  stairPlacement: 'even',
                  steps: Math.max(3, rowSpan * 2),
                  levelIndex: gIdx,
                  totalLevels: groups.length,
                }
              : undefined,
          nx: 0,
          nz: 0,
          nw: 0,
          nd: 0,
        }),
      );
    }

    cursorY += h + gapY;
  });

  const totalCapacity = zones.reduce((sum, z) => sum + z.capacity, 0);
  return {
    id: `qb-${config.preset}-${Date.now().toString(36)}`,
    name: `${eventName || 'Event'} · ${config.preset.toUpperCase()}`,
    venue: 'custom-svg',
    stageStyle: config.preset === 'arena' ? 'catwalk' : 'standard',
    zones,
    totalCapacity,
    updatedAt: Date.now(),
  };
}

