import { useMemo, useState } from 'react';
import { Check, Layers, Sparkles, Users, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import {
  getStageSvgPath,
  type SavedZoneData,
  type TribuneMeta,
  type TribuneStairPlacement,
  type ZoneStructureType,
} from '../lib/seatmapLocalStore';
import { PillDropdown } from './PillDropdown';
import { TIER_COLORS, type SeatTierId, type StageLayoutStyle, type VenuePresetId } from './Seatmap3DPovViewer';

const VIEW_W = 600;
const VIEW_H = 540;

export type TribuneShapeModel = 'straight' | 'curved' | 'corner-l' | 'u-shape';
export type TribunePositionSide = 'south' | 'west' | 'east' | 'north';

interface TribuneBuilderModalProps {
  open: boolean;
  onClose: () => void;
  stageStyle: StageLayoutStyle;
  venue: VenuePresetId;
  mirrorMode: boolean;
  existingCount: number;
  onGenerate: (generatedZones: SavedZoneData[]) => void;
}

function polarToCart(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function makeTribuneWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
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

export function getStairRatios(count: number, placement: TribuneStairPlacement): number[] {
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
  // 'even' — distributed evenly inside tribune separating blocks
  return Array.from({ length: count }, (_, i) => (i + 1) / (count + 1));
}

function makeNormalizedRect(
  z: Omit<SavedZoneData, 'nx' | 'nz' | 'nw' | 'nd' | 'lx' | 'ly'>,
): SavedZoneData {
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

function buildCurvedWedgeZone(params: {
  id: string;
  label: string;
  sublabel?: string;
  tier: SeatTierId;
  cx: number;
  cy: number;
  rInner: number;
  rOuter: number;
  startDeg: number;
  endDeg: number;
  elevation: number;
  structure: ZoneStructureType;
  capacity: number;
  tribuneMeta: TribuneMeta;
  mirrorPairId?: string;
}): SavedZoneData {
  const midDeg = (params.startDeg + params.endDeg) / 2;
  const midR = (params.rInner + params.rOuter) / 2;
  const labelPos = polarToCart(params.cx, params.cy, midR, midDeg);
  const pathD = makeTribuneWedgePath(
    params.cx,
    params.cy,
    params.rInner,
    params.rOuter,
    params.startDeg,
    params.endDeg,
  );
  // Bounding estimate for 2D label fit & bounding box
  const samples: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= 6; i++) {
    const deg = params.startDeg + ((params.endDeg - params.startDeg) * i) / 6;
    samples.push(polarToCart(params.cx, params.cy, params.rInner, deg));
    samples.push(polarToCart(params.cx, params.cy, params.rOuter, deg));
  }
  const minX = Math.min(...samples.map((p) => p.x));
  const maxX = Math.max(...samples.map((p) => p.x));
  const minY = Math.min(...samples.map((p) => p.y));
  const maxY = Math.max(...samples.map((p) => p.y));

  return {
    id: params.id,
    label: params.label,
    sublabel: params.sublabel,
    tier: params.tier,
    shape: 'wedge',
    pathD,
    x: minX,
    y: minY,
    w: Math.max(40, maxX - minX),
    h: Math.max(36, maxY - minY),
    lx: labelPos.x,
    ly: labelPos.y,
    nx: Math.max(-0.9, Math.min(0.9, (labelPos.x / VIEW_W - 0.5) * 1.85)),
    nz: Math.max(-0.75, Math.min(0.9, (labelPos.y / VIEW_H - 0.48) * 1.78)),
    nw: Math.max(0.2, Math.min(1.25, ((maxX - minX) / VIEW_W) * 1.85)),
    nd: Math.max(0.18, Math.min(0.95, ((maxY - minY) / VIEW_H) * 1.75)),
    elevation: params.elevation,
    structure: params.structure,
    capacity: params.capacity,
    mirrorPairId: params.mirrorPairId,
    tribuneMeta: params.tribuneMeta,
  };
}

export function TribuneBuilderModal({
  open,
  onClose,
  stageStyle,
  venue,
  mirrorMode,
  existingCount,
  onGenerate,
}: TribuneBuilderModalProps) {
  const { isId } = useLanguage();

  const [name, setName] = useState(`TRIBUNE ${existingCount + 1}`);
  const [tier, setTier] = useState<SeatTierId>('cat1');
  const [shapeModel, setShapeModel] = useState<TribuneShapeModel>('curved');
  const [side, setSide] = useState<TribunePositionSide>('south');
  const [arcSpanDeg, setArcSpanDeg] = useState('110');
  const [radiusPreset, setRadiusPreset] = useState<'near' | 'mid' | 'far'>('mid');
  const [capacity, setCapacity] = useState(600);
  const [stairCount, setStairCount] = useState('2');
  const [stairPlacement, setStairPlacement] = useState<TribuneStairPlacement>('even');
  const [levels, setLevels] = useState('1');
  const [baseElev, setBaseElev] = useState('1.2');
  const [stepsPerLevel, setStepsPerLevel] = useState('8');
  const [mirrorSide, setMirrorSide] = useState(false);

  const parsedLevels = Math.max(1, Math.min(3, Number(levels) || 1));
  const parsedStairs = Math.max(0, Math.min(8, Number(stairCount) || 0));
  const parsedBaseElev = Math.max(0.4, Number(baseElev) || 1.2);
  const parsedSteps = Math.max(4, Math.min(20, Number(stepsPerLevel) || 8));
  const parsedArc = Math.max(45, Math.min(165, Number(arcSpanDeg) || 110));

  const previewZones = useMemo<SavedZoneData[]>(() => {
    const cleanName = (name.trim() || `TRIBUNE ${existingCount + 1}`).toUpperCase().slice(0, 12);
    const totalCap = Math.max(20, Math.min(15000, capacity || 200));
    const stamp = Date.now().toString(36);
    const result: SavedZoneData[] = [];

    // Share capacity across levels (Level 1 slightly denser than upper balcony decks)
    const levelWeights =
      parsedLevels === 1 ? [1] : parsedLevels === 2 ? [0.58, 0.42] : [0.46, 0.32, 0.22];

    const addRectPairIfMirror = (baseZone: SavedZoneData, suffix: string) => {
      if (mirrorSide && (side === 'west' || side === 'east')) {
        const pairId = `${baseZone.id}-m-${suffix}`;
        const oppSide = side === 'west' ? 'E' : 'W';
        const mainSide = side === 'west' ? 'W' : 'E';
        const main: SavedZoneData = {
          ...baseZone,
          mirrorPairId: pairId,
          label: `${baseZone.label} ${mainSide}`.slice(0, 14),
        };
        const mx = Math.max(12, Math.min(VIEW_W - baseZone.w - 12, VIEW_W - (baseZone.x + baseZone.w)));
        const twin = makeNormalizedRect({
          ...baseZone,
          id: pairId,
          mirrorPairId: baseZone.id,
          label: `${baseZone.label} ${oppSide}`.slice(0, 14),
          x: mx,
        });
        result.push(main, twin);
      } else {
        result.push(baseZone);
      }
    };

    if (shapeModel === 'curved') {
      const stagePivotY = stageStyle === 'center' ? 270 : 120;
      const baseInnerR =
        stageStyle === 'center'
          ? radiusPreset === 'near'
            ? 122
            : radiusPreset === 'mid'
              ? 156
              : 188
          : radiusPreset === 'near'
            ? 150
            : radiusPreset === 'mid'
              ? 205
              : 256;
      const centerDeg =
        side === 'south' ? 180 : side === 'north' ? 0 : side === 'east' ? 90 : 270;
      const halfSpan = parsedArc / 2;
      const startDeg = centerDeg - halfSpan;
      const endDeg = centerDeg + halfSpan;
      const ringDepth = parsedLevels === 1 ? 76 : parsedLevels === 2 ? 56 : 44;
      const ringGap = 10;

      for (let lv = 0; lv < parsedLevels; lv++) {
        const rIn = baseInnerR + lv * (ringDepth + ringGap);
        const rOut = Math.min(272 + lv * 50, rIn + ringDepth);
        const elev = Number((parsedBaseElev + lv * 3.4).toFixed(1));
        const struct: ZoneStructureType = elev >= 5.0 || lv >= 1 ? 'balcony' : 'tribune';
        const lvCap = Math.max(10, Math.round(totalCap * levelWeights[lv]));
        const label = parsedLevels > 1 ? `${cleanName} L${lv + 1}`.slice(0, 14) : cleanName;

        const meta: TribuneMeta = {
          model: 'curved',
          stairCount: parsedStairs,
          stairPlacement,
          steps: parsedSteps,
          levelIndex: lv + 1,
          totalLevels: parsedLevels,
          cx: VIEW_W / 2,
          cy: stagePivotY,
          rInner: rIn,
          rOuter: rOut,
          startDeg,
          endDeg,
        };

        const wedge = buildCurvedWedgeZone({
          id: `tb-c-${stamp}-${lv + 1}`,
          label,
          sublabel: parsedLevels > 1 ? `Level ${lv + 1}` : undefined,
          tier,
          cx: VIEW_W / 2,
          cy: stagePivotY,
          rInner: rIn,
          rOuter: rOut,
          startDeg,
          endDeg,
          elevation: elev,
          structure: struct,
          capacity: lvCap,
          tribuneMeta: meta,
        });
        result.push(wedge);

        if (mirrorSide && (side === 'west' || side === 'east')) {
          const oppCenter = side === 'west' ? 90 : 270;
          const oppStart = oppCenter - halfSpan;
          const oppEnd = oppCenter + halfSpan;
          const pairId = `${wedge.id}-m`;
          wedge.mirrorPairId = pairId;
          wedge.label = `${label} ${side === 'west' ? 'W' : 'E'}`.slice(0, 14);
          result.push(
            buildCurvedWedgeZone({
              id: pairId,
              label: `${label} ${side === 'west' ? 'E' : 'W'}`.slice(0, 14),
              sublabel: wedge.sublabel,
              tier,
              cx: VIEW_W / 2,
              cy: stagePivotY,
              rInner: rIn,
              rOuter: rOut,
              startDeg: oppStart,
              endDeg: oppEnd,
              elevation: elev,
              structure: struct,
              capacity: lvCap,
              mirrorPairId: wedge.id,
              tribuneMeta: { ...meta, startDeg: oppStart, endDeg: oppEnd },
            }),
          );
        }
      }
      return result;
    }

    if (shapeModel === 'u-shape') {
      // Generates Left + Center + Right U-shape tribune wrapping stage per level
      for (let lv = 0; lv < parsedLevels; lv++) {
        const elev = Number((parsedBaseElev + lv * 3.4).toFixed(1));
        const struct: ZoneStructureType = elev >= 5.0 || lv >= 1 ? 'balcony' : 'tribune';
        const lvCap = Math.max(30, Math.round(totalCap * levelWeights[lv]));
        const sideCap = Math.round(lvCap * 0.3);
        const centerCap = Math.max(10, lvCap - sideCap * 2);
        const inset = lv * 54;
        const blockT = parsedLevels === 1 ? 74 : 50;
        const metaBase: TribuneMeta = {
          model: 'straight',
          stairCount: parsedStairs,
          stairPlacement,
          steps: parsedSteps,
          levelIndex: lv + 1,
          totalLevels: parsedLevels,
        };
        const suffix = parsedLevels > 1 ? ` L${lv + 1}` : '';

        const leftW = makeNormalizedRect({
          id: `tb-ul-${stamp}-${lv}`,
          label: `${cleanName.slice(0, 8)} W${suffix}`.slice(0, 14),
          tier,
          shape: 'rect',
          x: Math.max(18, 114 - inset),
          y: 168,
          w: blockT,
          h: 210 + lv * 24,
          elevation: elev,
          structure: struct,
          capacity: sideCap,
          tribuneMeta: metaBase,
        });
        const rightW = makeNormalizedRect({
          id: `tb-ur-${stamp}-${lv}`,
          mirrorPairId: leftW.id,
          label: `${cleanName.slice(0, 8)} E${suffix}`.slice(0, 14),
          tier,
          shape: 'rect',
          x: Math.min(VIEW_W - blockT - 18, VIEW_W - (114 - inset) - blockT),
          y: 168,
          w: blockT,
          h: 210 + lv * 24,
          elevation: elev,
          structure: struct,
          capacity: sideCap,
          tribuneMeta: metaBase,
        });
        leftW.mirrorPairId = rightW.id;

        const backC = makeNormalizedRect({
          id: `tb-uc-${stamp}-${lv}`,
          label: `${cleanName.slice(0, 8)} C${suffix}`.slice(0, 14),
          tier,
          shape: 'rect',
          x: 170 - lv * 24,
          y: Math.min(VIEW_H - blockT - 16, 366 + lv * (blockT + 8)),
          w: 260 + lv * 48,
          h: blockT,
          elevation: elev,
          structure: struct,
          capacity: centerCap,
          tribuneMeta: metaBase,
        });
        result.push(leftW, backC, rightW);
      }
      return result;
    }

    if (shapeModel === 'corner-l') {
      const isLeft = side !== 'east';
      const isTop = side === 'north';
      for (let lv = 0; lv < parsedLevels; lv++) {
        const elev = Number((parsedBaseElev + lv * 3.4).toFixed(1));
        const struct: ZoneStructureType = elev >= 5.0 || lv >= 1 ? 'balcony' : 'tribune';
        const lvCap = Math.max(20, Math.round(totalCap * levelWeights[lv]));
        const suffix = parsedLevels > 1 ? ` L${lv + 1}` : '';
        const off = lv * 18;
        const pts: Array<[number, number]> = isLeft
          ? isTop
            ? [
                [46, 32],
                [244 - off, 32],
                [244 - off, 108],
                [128, 108],
                [128, 224 - off],
                [46, 224 - off],
              ]
            : [
                [46, 316 + off],
                [128, 316 + off],
                [128, 432],
                [244 - off, 432],
                [244 - off, 506],
                [46, 506],
              ]
          : [
              [472, 316 + off],
              [554, 316 + off],
              [554, 506],
              [356 + off, 506],
              [356 + off, 432],
              [472, 432],
            ];
        const minX = Math.min(...pts.map((p) => p[0]));
        const maxX = Math.max(...pts.map((p) => p[0]));
        const minY = Math.min(...pts.map((p) => p[1]));
        const maxY = Math.max(...pts.map((p) => p[1]));
        const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        const cornerZone: SavedZoneData = {
          id: `tb-l-${stamp}-${lv}`,
          label: `${cleanName}${suffix}`.slice(0, 14),
          tier,
          shape: 'polygon',
          points: pts,
          pathD: `M ${pts.map(([x, y]) => `${x},${y}`).join(' L ')} Z`,
          x: minX,
          y: minY,
          w: maxX - minX,
          h: maxY - minY,
          lx: cx,
          ly: cy,
          nx: (cx / VIEW_W - 0.5) * 1.85,
          nz: (cy / VIEW_H - 0.48) * 1.78,
          nw: ((maxX - minX) / VIEW_W) * 1.85,
          nd: ((maxY - minY) / VIEW_H) * 1.75,
          elevation: elev,
          structure: struct,
          capacity: lvCap,
          tribuneMeta: {
            model: 'straight',
            stairCount: parsedStairs,
            stairPlacement,
            steps: parsedSteps,
            levelIndex: lv + 1,
            totalLevels: parsedLevels,
          },
        };
        result.push(cornerZone);
      }
      return result;
    }

    // Default: Straight Rectangular Block(s) per level
    const depth = parsedLevels === 1 ? 84 : parsedLevels === 2 ? 58 : 44;
    const gap = 10;
    for (let lv = 0; lv < parsedLevels; lv++) {
      const elev = Number((parsedBaseElev + lv * 3.4).toFixed(1));
      const struct: ZoneStructureType = elev >= 5.0 || lv >= 1 ? 'balcony' : 'tribune';
      const lvCap = Math.max(10, Math.round(totalCap * levelWeights[lv]));
      const suffix = parsedLevels > 1 ? ` L${lv + 1}` : '';
      const meta: TribuneMeta = {
        model: 'straight',
        stairCount: parsedStairs,
        stairPlacement,
        steps: parsedSteps,
        levelIndex: lv + 1,
        totalLevels: parsedLevels,
      };

      let x = 150;
      let y = 356 + lv * (depth + gap);
      let w = 300;
      let h = depth;

      if (side === 'north') {
        x = 150;
        y = Math.max(24, 96 - lv * (depth + gap));
        w = 300;
        h = depth;
      } else if (side === 'west') {
        x = Math.max(24, 108 - lv * (depth + gap));
        y = 174;
        w = depth;
        h = 220;
      } else if (side === 'east') {
        x = Math.min(VIEW_W - depth - 24, 412 + lv * (depth + gap));
        y = 174;
        w = depth;
        h = 220;
      } else {
        y = Math.min(VIEW_H - depth - 18, 344 + lv * (depth + gap));
      }

      const blockZone = makeNormalizedRect({
        id: `tb-s-${stamp}-${lv}`,
        label: `${cleanName}${suffix}`.slice(0, 14),
        sublabel: parsedLevels > 1 ? `Level ${lv + 1}` : undefined,
        tier,
        shape: 'rect',
        x,
        y,
        w,
        h,
        elevation: elev,
        structure: struct,
        capacity: lvCap,
        tribuneMeta: meta,
      });
      addRectPairIfMirror(blockZone, String(lv));
    }

    return result;
  }, [
    name,
    existingCount,
    capacity,
    parsedLevels,
    parsedStairs,
    stairPlacement,
    parsedSteps,
    parsedBaseElev,
    parsedArc,
    shapeModel,
    side,
    radiusPreset,
    stageStyle,
    tier,
    mirrorSide,
  ]);

  if (!open) return null;

  const totalPreviewSeats = previewZones.reduce((s, z) => s + z.capacity, 0);
  const estRows = parsedLevels * parsedSteps;
  const estPerRow = Math.max(4, Math.round(totalPreviewSeats / Math.max(1, estRows)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-border bg-surface shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Kuesioner Tribune Builder (2D & 3D)' : 'Tribune Builder Questionnaire'}
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-ink">
              {isId
                ? 'Rancang Tribun Otomatis dari Spesifikasi Venue'
                : 'Generate Custom Tribune from Venue Specs'}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {isId
                ? 'Pilih model bentuk, kapasitas penonton, jumlah tangga akses, dan jumlah level — langsung jadi di denah 2D & model 3D.'
                : 'Choose shape, seat capacity, stair aisles, and tier levels — instantly generated in 2D and 3D.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tribune builder"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Left Questionnaire + Right Live Blueprint Preview */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Structured Questionnaire */}
          <div className="space-y-4">
            {/* Q1: Identity & Position */}
            <div className="rounded-2xl border border-border bg-surface2/45 p-4">
              <p className="text-xs font-extrabold text-ink">
                01. {isId ? 'Nama Tribun, Kategori & Posisi' : 'Tribune Name, Tier & Side'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Nama Tribun' : 'Name'}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, 12))}
                    placeholder="TRIBUNE A"
                    className="h-9 w-full rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink focus:border-brand focus:outline-none"
                  />
                </label>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Kategori Tier' : 'Ticket Tier'}
                  </span>
                  <PillDropdown
                    value={tier}
                    onChange={(v) => setTier(v as SeatTierId)}
                    ariaLabel="Tribune tier"
                    size="sm"
                    variant="surface"
                    options={(['vvip', 'vip', 'cat1', 'cat2', 'festival'] as SeatTierId[]).map(
                      (t) => ({ value: t, label: TIER_COLORS[t].label }),
                    )}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Posisi dari Stage' : 'Side vs Stage'}
                  </span>
                  <PillDropdown
                    value={side}
                    onChange={(v) => {
                      const next = v as TribunePositionSide;
                      setSide(next);
                      if (mirrorMode && (next === 'west' || next === 'east')) {
                        setMirrorSide(true);
                      }
                    }}
                    disabled={shapeModel === 'u-shape'}
                    ariaLabel="Tribune side"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: 'south', label: isId ? 'Depan (South)' : 'Front (South)' },
                      { value: 'west', label: isId ? 'Sisi Kiri (West)' : 'Left Wing (West)' },
                      { value: 'east', label: isId ? 'Sisi Kanan (East)' : 'Right Wing (East)' },
                      { value: 'north', label: isId ? 'Belakang (North)' : 'Rear (North)' },
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Q2: Model / Bentuk Tribun */}
            <div className="rounded-2xl border border-border bg-surface2/45 p-4">
              <p className="text-xs font-extrabold text-ink">
                02. {isId ? 'Model / Bentuk Tribunnya Mau Seperti Apa?' : 'What Shape Model Do You Need?'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Model Bentuk' : 'Shape Model'}
                  </span>
                  <PillDropdown
                    value={shapeModel}
                    onChange={(v) => setShapeModel(v as TribuneShapeModel)}
                    ariaLabel="Tribune shape model"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: 'curved', label: isId ? 'Melengkung (Curved Arc)' : 'Curved Arc' },
                      { value: 'straight', label: isId ? 'Lurus (Straight Block)' : 'Straight Block' },
                      { value: 'u-shape', label: isId ? 'Tapal Kuda (U-Shape 3 Sisi)' : 'U-Shape (3 Sides)' },
                      { value: 'corner-l', label: isId ? 'Sudut L (Corner L)' : 'Corner L-Shape' },
                    ]}
                  />
                </div>

                {shapeModel === 'curved' ? (
                  <div>
                    <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                      {isId ? 'Lebar Sudut Lengkungan' : 'Arc Sweep Angle'}
                    </span>
                    <PillDropdown
                      value={arcSpanDeg}
                      onChange={setArcSpanDeg}
                      ariaLabel="Arc angle"
                      size="sm"
                      variant="surface"
                      options={[
                        { value: '55', label: isId ? '55° · Busur Sempit' : '55° · Narrow Arc' },
                        { value: '85', label: isId ? '85° · Busur Sedang' : '85° · Medium Arc' },
                        { value: '110', label: isId ? '110° · Busur Lebar' : '110° · Wide Arc' },
                        { value: '145', label: isId ? '145° · Setengah Arena' : '145° · Semi-Circular' },
                      ]}
                    />
                  </div>
                ) : (
                  <div className="flex items-end">
                    <p className="text-[11px] leading-relaxed text-muted">
                      {shapeModel === 'u-shape'
                        ? isId
                          ? 'Otomatis membuat blok kiri, tengah, dan kanan mengelilingi panggung.'
                          : 'Automatically wraps left, center, and right wings around stage.'
                        : isId
                          ? 'Blok tegas presisi & mudah digeser atau di-mirror kiri-kanan.'
                          : 'Clean architectural block ready to drag or mirror symmetrically.'}
                    </p>
                  </div>
                )}

                {shapeModel === 'curved' && (
                  <div className="sm:col-span-2">
                    <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                      {isId ? 'Jarak Radius dari Panggung' : 'Distance Radius from Stage'}
                    </span>
                    <PillDropdown
                      value={radiusPreset}
                      onChange={(v) => setRadiusPreset(v as 'near' | 'mid' | 'far')}
                      ariaLabel="Curved radius preset"
                      size="sm"
                      variant="surface"
                      options={[
                        { value: 'near', label: isId ? 'Dekat Panggung (Ringside)' : 'Near Stage (Ringside)' },
                        { value: 'mid', label: isId ? 'Jarak Menengah (Tribun Utama)' : 'Medium Distance (Main Bowl)' },
                        { value: 'far', label: isId ? 'Jarak Jauh (Belakang Floor)' : 'Rear Grandstand' },
                      ]}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Q3: Kapasitas Penonton */}
            <div className="rounded-2xl border border-border bg-surface2/45 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-ink">
                  03. {isId ? 'Kapasitas Penontonnya Berapa Orang?' : 'Total Spectator Capacity'}
                </p>
                <span className="text-[11px] font-bold tabular-nums text-brand dark:text-lime">
                  ±{estPerRow} {isId ? 'kursi/baris' : 'seats/row'} · {estRows} {isId ? 'baris' : 'rows'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[140px]">
                  <Users className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                  <input
                    type="number"
                    min={20}
                    max={15000}
                    step={25}
                    value={capacity}
                    onChange={(e) => setCapacity(Math.max(20, Math.min(15000, Number(e.target.value) || 0)))}
                    className="h-9 w-full rounded-full border border-border bg-surface pl-9 pr-3.5 text-xs font-extrabold tabular-nums text-ink focus:border-brand focus:outline-none"
                  />
                </div>
                {[250, 500, 1000, 2000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCapacity(val)}
                    className={`h-9 rounded-full border px-3 text-xs font-bold tabular-nums transition-colors ${
                      capacity === val
                        ? 'border-brand bg-brand text-white dark:border-lime dark:bg-lime dark:text-black'
                        : 'border-border bg-surface text-ink hover:border-brand/50'
                    }`}
                  >
                    {val.toLocaleString('id-ID')}
                  </button>
                ))}
              </div>
            </div>

            {/* Q4 & Q5: Tangga + Jumlah Level */}
            <div className="rounded-2xl border border-border bg-surface2/45 p-4">
              <p className="text-xs font-extrabold text-ink">
                04. {isId ? 'Berapa Tangga Sirkulasi & Berapa Level?' : 'How Many Stair Aisles & Levels?'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Jumlah Tangga / Aisle' : 'Staircase Count'}
                  </span>
                  <PillDropdown
                    value={stairCount}
                    onChange={setStairCount}
                    ariaLabel="Staircase count"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: '0', label: isId ? '0 Tangga (Tanpa Sekat)' : '0 Stairs (Solid)' },
                      { value: '1', label: isId ? '1 Tangga (2 Blok)' : '1 Stair (2 Blocks)' },
                      { value: '2', label: isId ? '2 Tangga (3 Blok)' : '2 Stairs (3 Blocks)' },
                      { value: '3', label: isId ? '3 Tangga (4 Blok)' : '3 Stairs (4 Blocks)' },
                      { value: '4', label: isId ? '4 Tangga (5 Blok)' : '4 Stairs (5 Blocks)' },
                      { value: '6', label: isId ? '6 Tangga (7 Blok)' : '6 Stairs (7 Blocks)' },
                    ]}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Posisi Tangga' : 'Stair Placement'}
                  </span>
                  <PillDropdown
                    value={stairPlacement}
                    onChange={(v) => setStairPlacement(v as TribuneStairPlacement)}
                    disabled={parsedStairs === 0}
                    ariaLabel="Stair placement"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: 'even', label: isId ? 'Merata (Antar Blok)' : 'Evenly Spaced' },
                      { value: 'sides', label: isId ? 'Sisi Kiri & Kanan' : 'Outer Sides' },
                      { value: 'center', label: isId ? 'Tengah (Center Aisle)' : 'Center Aisle' },
                    ]}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Jumlah Level / Tingkat' : 'Tribune Levels'}
                  </span>
                  <PillDropdown
                    value={levels}
                    onChange={setLevels}
                    ariaLabel="Tribune levels"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: '1', label: isId ? '1 Level (Single Tier)' : '1 Level (Single Tier)' },
                      { value: '2', label: isId ? '2 Level (Lower + Upper)' : '2 Levels (Lower + Upper)' },
                      { value: '3', label: isId ? '3 Level (Lower + Mid + Balcony)' : '3 Levels (Multi-Tier)' },
                    ]}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Anak Tangga per Level' : 'Riser Steps / Level'}
                  </span>
                  <PillDropdown
                    value={stepsPerLevel}
                    onChange={setStepsPerLevel}
                    ariaLabel="Steps per level"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: '6', label: isId ? '6 Baris (Pendek)' : '6 Steps (Compact)' },
                      { value: '8', label: isId ? '8 Baris (Standar)' : '8 Steps (Standard)' },
                      { value: '12', label: isId ? '12 Baris (Tinggi)' : '12 Steps (Tall)' },
                      { value: '16', label: isId ? '16 Baris (Stadion)' : '16 Steps (Arena)' },
                    ]}
                  />
                </div>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                    {isId ? 'Ketinggian Awal Lantai 1' : 'Starting Elevation'}
                  </span>
                  <PillDropdown
                    value={baseElev}
                    onChange={setBaseElev}
                    ariaLabel="Starting elevation"
                    size="sm"
                    variant="surface"
                    options={[
                      { value: '0.5', label: '+0.5m (Low Riser)' },
                      { value: '1.2', label: '+1.2m (Standard Tribune)' },
                      { value: '2.6', label: '+2.6m (Elevated Bowl)' },
                      { value: '4.5', label: '+4.5m (Upper Deck)' },
                    ]}
                  />
                </div>

                {(side === 'west' || side === 'east') && shapeModel !== 'u-shape' && shapeModel !== 'corner-l' && (
                  <label className="flex cursor-pointer items-center gap-2 self-end rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={mirrorSide}
                      onChange={(e) => setMirrorSide(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#6043E8]"
                    />
                    <span>{isId ? 'Mirror Kiri ↔ Kanan otomatis' : 'Auto-mirror Left ↔ Right'}</span>
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Right: Live Architectural Blueprint Preview & Specs */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-[#0C0B16] p-4 text-white">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#C6FF34]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Pratinjau Blueprint' : 'Live Blueprint'}</span>
                </span>
                <span className="tabular-nums text-[11px] font-bold text-white/75">
                  {previewZones.length} {isId ? 'blok zona' : 'zones'} ·{' '}
                  {totalPreviewSeats.toLocaleString('id-ID')} {isId ? 'kursi' : 'seats'}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                className="mx-auto w-full rounded-xl bg-[#080712] border border-white/10"
              >
                {stageStyle === 'center' ? (
                  <rect
                    x={248}
                    y={220}
                    width={104}
                    height={100}
                    rx={12}
                    fill="#161428"
                    stroke="#C6FF34"
                    strokeWidth="2"
                  />
                ) : (
                  <path
                    d={getStageSvgPath(stageStyle, venue)}
                    fill="#1B1734"
                    stroke="#C6FF34"
                    strokeWidth="2"
                  />
                )}
                <text
                  x={300}
                  y={stageStyle === 'center' ? 274 : 76}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="13"
                  fontWeight="900"
                  letterSpacing="2"
                >
                  STAGE
                </text>

                {previewZones.map((z) => {
                  const color = TIER_COLORS[z.tier].color;
                  const path =
                    z.pathD ??
                    `M${z.x + 8},${z.y} h${z.w - 16} a8,8 0 0 1 8,8 v${z.h - 16} a8,8 0 0 1 -8,8 h-${z.w - 16} a8,8 0 0 1 -8,-8 v-${z.h - 16} a8,8 0 0 1 8,-8 z`;
                  const meta = z.tribuneMeta;
                  const stairRatios = meta ? getStairRatios(meta.stairCount, meta.stairPlacement) : [];

                  return (
                    <g key={z.id}>
                      <path
                        d={path}
                        fill={color}
                        fillOpacity="0.72"
                        stroke="#C6FF34"
                        strokeWidth="1.8"
                      />
                      {/* Staircase aisle indicators */}
                      {meta &&
                        stairRatios.map((ratio, idx) => {
                          if (
                            z.shape === 'wedge' &&
                            meta.cx !== undefined &&
                            meta.cy !== undefined &&
                            meta.rInner !== undefined &&
                            meta.rOuter !== undefined &&
                            meta.startDeg !== undefined &&
                            meta.endDeg !== undefined
                          ) {
                            const deg = meta.startDeg + (meta.endDeg - meta.startDeg) * ratio;
                            const pIn = polarToCart(meta.cx, meta.cy, meta.rInner + 2, deg);
                            const pOut = polarToCart(meta.cx, meta.cy, meta.rOuter - 2, deg);
                            return (
                              <line
                                key={idx}
                                x1={pIn.x}
                                y1={pIn.y}
                                x2={pOut.x}
                                y2={pOut.y}
                                stroke="#080712"
                                strokeWidth="4.5"
                                strokeLinecap="round"
                              />
                            );
                          }
                          if (z.w >= z.h) {
                            const sx = z.x + z.w * ratio;
                            return (
                              <line
                                key={idx}
                                x1={sx}
                                y1={z.y + 2}
                                x2={sx}
                                y2={z.y + z.h - 2}
                                stroke="#080712"
                                strokeWidth="4.5"
                              />
                            );
                          }
                          const sy = z.y + z.h * ratio;
                          return (
                            <line
                              key={idx}
                              x1={z.x + 2}
                              y1={sy}
                              x2={z.x + z.w - 2}
                              y2={sy}
                              stroke="#080712"
                              strokeWidth="4.5"
                            />
                          );
                        })}

                      <text
                        x={z.lx}
                        y={z.ly + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="800"
                      >
                        {z.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-white/65">{isId ? 'Struktur' : 'Structure'}</span>
                <span className="font-bold text-white">
                  {parsedLevels} Level · {parsedSteps} {isId ? 'baris/level' : 'steps/level'} ·{' '}
                  {parsedStairs} {isId ? 'tangga' : 'stairs'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-white/65">{isId ? 'Ketinggian Tier' : 'Elevations'}</span>
                <span className="font-bold tabular-nums text-[#C6FF34]">
                  {previewZones
                    .filter((z, idx, arr) => arr.findIndex((o) => o.elevation === z.elevation) === idx)
                    .map((z) => `+${z.elevation.toFixed(1)}m`)
                    .join(' → ')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface2/40 px-6 py-4">
          <div className="flex items-center gap-2 text-xs text-muted">
            <Layers className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
            <span>
              {isId
                ? `Akan menambahkan ${previewZones.length} zona tribun (${totalPreviewSeats.toLocaleString('id-ID')} kursi) ke 2D & 3D.`
                : `Will add ${previewZones.length} tribune zones (${totalPreviewSeats.toLocaleString('id-ID')} seats) to 2D & 3D.`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink hover:border-brand/50"
            >
              {isId ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => {
                onGenerate(previewZones);
                onClose();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-lime px-5 text-xs font-extrabold text-black transition-transform hover:scale-[1.02]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{isId ? 'Buat Tribun ke Canvas 3D' : 'Add Tribune to 3D Canvas'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
