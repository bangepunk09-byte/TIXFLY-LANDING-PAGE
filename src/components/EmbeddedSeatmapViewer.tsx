import { useMemo, useState } from 'react';
import { Box, Eye, Layers, MapPin, Plus, Users } from 'lucide-react';
import { formatIDR } from '../data/pricingConfig';
import { useLanguage } from '../lib/i18n';
import { getStageSvgPath, type EmbeddedEventSeatmap, type SavedZoneData } from '../lib/seatmapLocalStore';
import type { TicketCategory } from '../types/tixfly';
import {
  Seatmap3DPovViewer,
  TIER_COLORS,
  type SeatTierId,
  type StageLayoutStyle,
  type VenueZone3D,
  type ZoneSelection3D,
} from './Seatmap3DPovViewer';
import { getStairRatios } from './TribuneBuilderModal';

const VIEW_W = 600;
const VIEW_H = 540;

const STAGE_LABELS: Record<StageLayoutStyle, string> = {
  standard: 'End Stage',
  catwalk: 'Catwalk / T-Walk',
  thrust: 'Thrust Stage',
  'dual-wing': 'Dual Wing Festival',
  center: 'Center Stage 360°',
};

const FALLBACK_3D_SELECTION: ZoneSelection3D = {
  id: '__stage-preview__',
  label: 'STAGE OVERVIEW',
  tier: 'utility',
  nx: 0,
  nz: 0.45,
  elevation: 0.8,
  structure: 'flat',
  capacity: 0,
};

function makeRectPath(x: number, y: number, w: number, h: number, r = 8) {
  return `M${x + r},${y} h${w - r * 2} a${r},${r} 0 0 1 ${r},${r} v${h - r * 2} a${r},${r} 0 0 1 -${r},${r} h-${w - r * 2} a${r},${r} 0 0 1 -${r},-${r} v-${h - r * 2} a${r},${r} 0 0 1 ${r},-${r} z`;
}

function polarToCart(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function toVenueZone3D(z: SavedZoneData): VenueZone3D {
  return {
    id: z.id,
    label: z.label,
    tier: z.tier,
    nx: z.nx,
    nz: z.nz,
    nw: z.nw,
    nd: z.nd,
    elevation: z.elevation,
    structure: z.structure,
    isStanding: z.isStanding,
    isUtility: z.isUtility,
    rotY: z.rotY,
    shape: z.shape,
    points: z.points,
    capacity: z.capacity,
    tribuneMeta: z.tribuneMeta,
  };
}

function toZoneSelection3D(z: SavedZoneData): ZoneSelection3D {
  return {
    id: z.id,
    label: z.label,
    tier: z.tier,
    nx: z.nx,
    nz: z.nz,
    elevation: z.elevation,
    structure: z.structure,
    isStanding: z.isStanding,
    capacity: z.capacity,
    tribuneMeta: z.tribuneMeta,
  };
}

function matchZoneToTicket(
  zone: SavedZoneData | null,
  tickets?: TicketCategory[],
): TicketCategory | null {
  if (!zone || zone.isUtility || zone.tier === 'utility' || !tickets || tickets.length === 0) {
    return null;
  }
  const byName = (patterns: RegExp[]) =>
    tickets.find((t) => patterns.some((p) => p.test(t.name)));

  if (zone.tier === 'vvip') {
    return byName([/\bvvip\b/i, /front/i]) ?? tickets[tickets.length - 1];
  }
  if (zone.tier === 'vip') {
    return byName([/\bvip\b/i, /lounge/i, /table/i]) ?? tickets[Math.min(1, tickets.length - 1)];
  }
  if (zone.tier === 'cat1') {
    return byName([/cat\s*1/i, /regular/i, /tribune/i]) ?? tickets[Math.min(1, tickets.length - 1)];
  }
  if (zone.tier === 'cat2') {
    return byName([/cat\s*2/i, /economy/i, /general/i, /\bga\b/i]) ?? tickets[0];
  }
  if (zone.tier === 'festival') {
    return byName([/festival/i, /standing/i, /general/i, /\bga\b/i]) ?? tickets[0];
  }
  return tickets[0];
}

interface EmbeddedSeatmapViewerProps {
  layout: EmbeddedEventSeatmap;
  eventTitle: string;
  compact?: boolean;
  tickets?: TicketCategory[];
  selectedQuantities?: Record<string, number>;
  onSelectZoneTicket?: (tierId: string) => void;
  onIncrementZoneTicket?: (tierId: string) => void;
}

export function EmbeddedSeatmapViewer({
  layout,
  eventTitle,
  compact = false,
  tickets,
  selectedQuantities,
  onSelectZoneTicket,
  onIncrementZoneTicket,
}: EmbeddedSeatmapViewerProps) {
  const { isId } = useLanguage();
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');

  const selectableZones = useMemo(
    () => layout.zones.filter((z) => !z.isUtility && z.tier !== 'utility'),
    [layout.zones],
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => selectableZones[0]?.id ?? layout.zones[0]?.id ?? '',
  );

  const selectedZone = useMemo(
    () => layout.zones.find((z) => z.id === selectedId) ?? selectableZones[0] ?? layout.zones[0] ?? null,
    [layout.zones, selectableZones, selectedId],
  );

  const matchedTicket = useMemo(
    () => matchZoneToTicket(selectedZone, tickets),
    [selectedZone, tickets],
  );

  const handleSelectZone = (zoneId: string) => {
    setSelectedId(zoneId);
    const zone = layout.zones.find((z) => z.id === zoneId) ?? null;
    const matched = matchZoneToTicket(zone, tickets);
    if (matched && onSelectZoneTicket) {
      onSelectZoneTicket(matched.id);
    }
  };

  const zones3D = useMemo(() => layout.zones.map(toVenueZone3D), [layout.zones]);
  const selectedZone3D = useMemo(
    () => (selectedZone ? toZoneSelection3D(selectedZone) : FALLBACK_3D_SELECTION),
    [selectedZone],
  );

  const activeTiers = useMemo(() => {
    const present = new Set<SeatTierId>();
    for (const z of layout.zones) {
      if (!z.isUtility && z.tier !== 'utility') present.add(z.tier);
    }
    return (['vvip', 'vip', 'cat1', 'cat2', 'festival'] as SeatTierId[]).filter((t) =>
      present.has(t),
    );
  }, [layout.zones]);

  return (
    <section
      className={compact ? 'tixfly-card p-4 sm:p-5' : 'tixfly-card p-6 sm:p-8'}
      aria-label={`Seatmap for ${eventTitle}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-purple px-3 py-1 text-[11px] font-bold text-brand dark:bg-brand/20 dark:text-lime">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              {STAGE_LABELS[layout.stageStyle] ?? 'Custom Stage'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1 text-[11px] font-semibold text-ink tabular-nums">
              <Users className="h-3 w-3 text-brand dark:text-lime" aria-hidden="true" />
              {layout.totalCapacity.toLocaleString('id-ID')} {isId ? 'kursi / pax' : 'seats'}
            </span>
          </div>
          <h2 className={compact ? 'mt-2 text-base font-extrabold tracking-tight text-ink' : 'mt-2.5 text-xl font-extrabold tracking-tight text-ink'}>
            {isId ? 'Denah Venue & Zona Tiket' : 'Venue Seatmap & Zone View'}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {layout.name} ·{' '}
            {isId
              ? 'Klik area zona untuk melihat detail kapasitas, elevasi, dan POV 3D.'
              : 'Click any zone to inspect capacity, elevation, and 3D stage POV.'}
          </p>
        </div>

        <div className="inline-flex items-center rounded-full border border-border bg-surface2 p-1">
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
              viewMode === '2d'
                ? 'bg-brand text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>2D Map</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
              viewMode === '3d'
                ? 'bg-brand text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3D POV</span>
          </button>
        </div>
      </div>

      <div className={compact ? 'mt-3.5' : 'mt-5'}>
        {viewMode === '2d' ? (
          <div className={`overflow-hidden rounded-[20px] border border-white/10 bg-[#0C0B16] ${compact ? 'p-2.5' : 'p-3 sm:p-4'}`}>
            <svg
              viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
              className={`mx-auto w-full select-none ${compact ? 'max-h-[340px]' : 'max-h-[420px]'}`}
              role="img"
              aria-label={layout.name}
            >
              <rect width={VIEW_W} height={VIEW_H} rx={16} fill="#0C0B16" />

              {layout.venue === 'balai-sarbini' && (
                <g style={{ pointerEvents: 'none' }}>
                  <circle
                    cx={VIEW_W / 2}
                    cy={268}
                    r={254}
                    fill="#090814"
                    stroke="rgba(96,67,232,0.38)"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M 402.8 198.7 A 124 124 0 1 1 197.2 198.7"
                    fill="none"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={VIEW_W / 2}
                    cy={268}
                    r={187}
                    fill="none"
                    stroke="rgba(255,255,255,0.09)"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                </g>
              )}

              {layout.venue === 'ice-bsd' && (
                <g style={{ pointerEvents: 'none' }}>
                  <path
                    d="M 32,20 H 568 L 548,468 Q 300,528 52,468 Z"
                    fill="#090814"
                    stroke="rgba(124,58,237,0.48)"
                    strokeWidth="1.6"
                  />
                  <rect
                    x={178}
                    y={28}
                    width={244}
                    height={356}
                    rx={6}
                    fill="#100D22"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="1.1"
                  />
                  <line x1={178} y1={143} x2={422} y2={143} stroke="rgba(255,255,255,0.16)" strokeDasharray="5 4" />
                  <line x1={178} y1={261} x2={422} y2={261} stroke="rgba(255,255,255,0.16)" strokeDasharray="5 4" />
                  <rect x={398} y={160} width={12} height={84} rx={3} fill="#1C163A" stroke="#C6FF34" strokeWidth="1.4" />
                  <rect x={398} y={278} width={12} height={88} rx={3} fill="#1C163A" stroke="#C6FF34" strokeWidth="1.4" />
                </g>
              )}

              {layout.venue !== 'ice-bsd' &&
                (layout.stageStyle === 'center' ? (
                  <g>
                    <rect
                      x={layout.venue === 'istora' ? 264 : 248}
                      y={layout.venue === 'istora' ? 231 : 220}
                      width={layout.venue === 'istora' ? 72 : 104}
                      height={layout.venue === 'istora' ? 78 : 100}
                      rx={10}
                      fill="#161428"
                      stroke="#C6FF34"
                      strokeWidth="2"
                    />
                    <text
                      x={300}
                      y={267}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10.5"
                      fontWeight="900"
                      letterSpacing="1.4"
                    >
                      STAGE
                    </text>
                    <text
                      x={300}
                      y={281}
                      textAnchor="middle"
                      fill="#C6FF34"
                      fontSize="9.5"
                      fontWeight="800"
                      letterSpacing="1"
                    >
                      360°
                    </text>
                  </g>
                ) : (
                  <g>
                    <path
                      d={getStageSvgPath(layout.stageStyle, layout.venue)}
                      fill="#1B1734"
                      stroke="#C6FF34"
                      strokeWidth="1.9"
                      strokeLinejoin="round"
                    />
                    <text
                      x={300}
                      y={
                        layout.venue === 'istora'
                          ? 161
                          : layout.venue === 'balai-sarbini'
                            ? 90
                            : layout.stageStyle === 'dual-wing'
                              ? 68
                              : 76
                      }
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize={layout.venue === 'istora' ? '13' : '16'}
                      fontWeight="900"
                      letterSpacing="2.2"
                    >
                      STAGE
                    </text>
                  </g>
                ))}

              {layout.zones.map((z) => {
                const meta = TIER_COLORS[z.tier];
                const isSelected = selectedZone?.id === z.id;
                const path = z.pathD ?? makeRectPath(z.x, z.y, z.w, z.h, 8);
                const availW = Math.max(24, z.w - 10);
                const fitFontSize =
                  z.shape === 'wedge'
                    ? Math.max(7.2, Math.min(9.2, Math.floor(42 / Math.max(3, z.label.length * 0.56))))
                    : Math.max(
                        7.5,
                        Math.min(12, Math.floor(availW / Math.max(1, z.label.length * 0.65))),
                      );
                const tm = z.tribuneMeta;
                const stairRatios = tm ? getStairRatios(tm.stairCount, tm.stairPlacement) : [];
                return (
                  <g
                    key={z.id}
                    onClick={() => handleSelectZone(z.id)}
                    className="cursor-pointer"
                  >
                    <path
                      d={path}
                      fill={meta.color}
                      fillOpacity={isSelected ? 0.92 : z.isUtility ? 0.45 : 0.72}
                      stroke={isSelected ? '#C6FF34' : '#FFFFFF'}
                      strokeOpacity={isSelected ? 1 : 0.55}
                      strokeWidth={isSelected ? 2.6 : 1.2}
                    />
                    {tm &&
                      stairRatios.map((ratio, idx) => {
                        if (
                          z.shape === 'wedge' &&
                          tm.cx !== undefined &&
                          tm.cy !== undefined &&
                          tm.rInner !== undefined &&
                          tm.rOuter !== undefined &&
                          tm.startDeg !== undefined &&
                          tm.endDeg !== undefined
                        ) {
                          const deg = tm.startDeg + (tm.endDeg - tm.startDeg) * ratio;
                          const pIn = polarToCart(tm.cx, tm.cy, tm.rInner + 2, deg);
                          const pOut = polarToCart(tm.cx, tm.cy, tm.rOuter - 2, deg);
                          return (
                            <line
                              key={idx}
                              x1={pIn.x}
                              y1={pIn.y}
                              x2={pOut.x}
                              y2={pOut.y}
                              stroke="#0C0B16"
                              strokeWidth="4"
                              strokeLinecap="round"
                              style={{ pointerEvents: 'none' }}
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
                              stroke="#0C0B16"
                              strokeWidth="4"
                              style={{ pointerEvents: 'none' }}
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
                            stroke="#0C0B16"
                            strokeWidth="4"
                            style={{ pointerEvents: 'none' }}
                          />
                        );
                      })}
                    <text
                      x={z.lx}
                      y={z.ly + 3.5}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize={fitFontSize}
                      fontWeight="800"
                      style={{ pointerEvents: 'none' }}
                    >
                      {z.label}
                    </text>
                  </g>
                );
              })}

              {(layout.propItems ?? []).map((p) => {
                const cx = p.x + p.w / 2;
                const cy = p.y + p.h / 2;
                return (
                  <g
                    key={p.id}
                    transform={`rotate(${-p.rotY} ${cx} ${cy})`}
                    style={{ pointerEvents: 'none' }}
                  >
                    <rect
                      x={p.x}
                      y={p.y}
                      width={p.w}
                      height={p.h}
                      rx={5}
                      fill="#181330"
                      fillOpacity={0.92}
                      stroke="#7C3AED"
                      strokeWidth="1.4"
                    />
                    {p.w >= 26 && p.h >= 22 && (
                      <text
                        x={cx}
                        y={cy + 3}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={Math.max(6.5, Math.min(9.5, p.w / Math.max(4, p.label.length * 0.6)))}
                        fontWeight="800"
                      >
                        {p.label.slice(0, 12)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <Seatmap3DPovViewer
            venue={layout.venue}
            stageStyle={layout.stageStyle}
            zones={zones3D}
            propItems={layout.propItems ?? []}
            selectedZone={selectedZone3D}
            viewportMode={compact ? 'landscape' : 'stretch'}
            onSelectZone={handleSelectZone}
          />
        )}
      </div>

      {/* Selected Zone Info, Buyer Quick-Select & Tier Legend */}
      <div className="mt-4 space-y-3 rounded-[16px] border border-border bg-surface2/55 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {selectedZone ? (
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: TIER_COLORS[selectedZone.tier].color }}
              />
              <span className="font-extrabold text-ink">{selectedZone.label}</span>
              <span className="rounded-full bg-surface px-2.5 py-0.5 font-semibold text-muted">
                {TIER_COLORS[selectedZone.tier].label}
              </span>
              <span className="font-semibold text-ink tabular-nums">
                {selectedZone.capacity > 0
                  ? `${selectedZone.capacity.toLocaleString('id-ID')} ${isId ? 'kursi' : 'seats'}`
                  : 'Technical / FOH'}
              </span>
              <span className="text-muted tabular-nums">
                Elev +{selectedZone.elevation.toFixed(1)}m
              </span>
              {viewMode === '2d' && (
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-brand/35 bg-soft-purple/60 px-2.5 text-[11px] font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:text-lime"
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  <span>{isId ? 'Lihat POV 3D' : 'View 3D POV'}</span>
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted">
              {isId ? 'Pilih zona pada denah' : 'Select a zone on the map'}
            </span>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {activeTiers.map((tierId) => (
              <span
                key={tierId}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: TIER_COLORS[tierId].color }}
                />
                {TIER_COLORS[tierId].label}
              </span>
            ))}
          </div>
        </div>

        {matchedTicket && onIncrementZoneTicket && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-2.5 text-xs">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-ink">
                {matchedTicket.name}{' '}
                <span className="font-extrabold text-brand tabular-nums dark:text-lime">
                  · {matchedTicket.price === 0 ? 'Free' : formatIDR(matchedTicket.price)}
                </span>
              </p>
              <p className="text-[10px] text-muted tabular-nums">
                {Math.max(0, matchedTicket.quota - matchedTicket.sold).toLocaleString('id-ID')}{' '}
                {isId ? 'tiket tersisa' : 'passes remaining'}
                {(selectedQuantities?.[matchedTicket.id] ?? 0) > 0 &&
                  ` · ${selectedQuantities?.[matchedTicket.id]} ${isId ? 'di keranjang' : 'in cart'}`}
              </p>
            </div>

            <button
              type="button"
              disabled={matchedTicket.quota - matchedTicket.sold <= 0}
              onClick={() => onIncrementZoneTicket(matchedTicket.id)}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-lime px-3.5 text-[11px] font-extrabold text-black transition-transform hover:scale-[1.02] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Pilih Tiket Zona Ini' : 'Select Zone Ticket'}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
