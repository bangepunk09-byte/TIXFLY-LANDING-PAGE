import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Armchair, CircleDot, LayoutGrid, Music2, Sparkles } from 'lucide-react';
import { formatIDR } from '../data/pricingConfig';
import {
  ZONE_META,
  type SeatPresetId,
  type SeatZoneId,
  type SeatmapConfig,
} from '../types/simulator';

const PRESET_LIST: Array<{ id: SeatPresetId; labelEn: string; labelId: string; icon: typeof Armchair }> = [
  { id: 'theater', labelEn: 'Theater', labelId: 'Teater', icon: Armchair },
  { id: 'arena', labelEn: 'Concert Arena', labelId: 'Arena Konser', icon: Music2 },
  { id: 'conference', labelEn: 'Classroom', labelId: 'Konferensi', icon: LayoutGrid },
  { id: 'gala', labelEn: 'Round Table', labelId: 'Meja Bundar', icon: CircleDot },
];

const ZONE_ORDER: SeatZoneId[] = ['vvip', 'vip', 'regular', 'economy'];

export function getSeatmapTotalSeats(cfg: SeatmapConfig): number {
  if (cfg.preset === 'gala') return cfg.tables * cfg.seatsPerTable;
  return cfg.rows * cfg.cols;
}

export function getRowLabel(idx: number): string {
  return String.fromCharCode(65 + (idx % 26));
}

/* ---------- Form Controls (Left Panel Tab 5) ---------- */

interface SeatmapControlsProps {
  config: SeatmapConfig;
  onChange: (next: SeatmapConfig) => void;
  isId: boolean;
}

export function SimulatorSeatmapControls({ config, onChange, isId }: SeatmapControlsProps) {
  const [brushZone, setBrushZone] = useState<SeatZoneId>('vip');
  const totalSeats = getSeatmapTotalSeats(config);

  const cycleRowZone = (rowIdx: number) => {
    onChange({
      ...config,
      rowZones: {
        ...config.rowZones,
        [rowIdx]: brushZone,
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Live Seat Count Banner */}
      <div className="flex items-center justify-between gap-4 rounded-[18px] border border-brand/25 bg-soft-purple/55 p-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
            {isId ? 'Total Kapasitas Kursi' : 'Live Seat Capacity'}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {isId
              ? 'Perubahan otomatis animasi di panel preview kanan.'
              : 'Updates animate smoothly inside the right Seatmap canvas.'}
          </p>
        </div>
        <motion.p
          key={totalSeats}
          initial={{ scale: 0.85, opacity: 0.5 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-3xl font-extrabold text-brand tabular-nums dark:text-lime"
        >
          {totalSeats}
        </motion.p>
      </div>

      {/* Preset Layout Picker */}
      <div>
        <span className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-muted">
          {isId ? 'Pilih Preset Layout' : 'Layout Preset'}
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          {PRESET_LIST.map((preset) => {
            const Icon = preset.icon;
            const active = config.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...config, preset: preset.id })}
                className={`flex items-center gap-2.5 rounded-[14px] border px-3.5 py-3 text-left text-xs font-bold transition-all ${
                  active
                    ? 'border-brand bg-soft-purple text-brand shadow-xs dark:text-lime'
                    : 'border-border bg-surface2/55 text-ink hover:border-brand/40'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{isId ? preset.labelId : preset.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders */}
      {config.preset === 'gala' ? (
        <div className="space-y-4 rounded-[18px] border border-border bg-surface2/45 p-4">
          <SliderField
            label={isId ? 'Jumlah Meja Bundar' : 'Round Tables'}
            value={config.tables}
            min={3}
            max={16}
            onChange={(tables) => onChange({ ...config, tables })}
          />
          <SliderField
            label={isId ? 'Kursi per Meja' : 'Seats per Table'}
            value={config.seatsPerTable}
            min={4}
            max={12}
            onChange={(seatsPerTable) => onChange({ ...config, seatsPerTable })}
          />
        </div>
      ) : (
        <div className="space-y-4 rounded-[18px] border border-border bg-surface2/45 p-4">
          <SliderField
            label={isId ? 'Jumlah Baris (A–L)' : 'Row Count (A–L)'}
            value={config.rows}
            min={3}
            max={12}
            onChange={(rows) => onChange({ ...config, rows })}
          />
          <SliderField
            label={isId ? 'Kursi per Baris' : 'Seats per Row'}
            value={config.cols}
            min={4}
            max={18}
            onChange={(cols) => onChange({ ...config, cols })}
          />
          <SliderField
            label={isId ? 'Jumlah Lorong (Aisle)' : 'Center Aisles'}
            value={config.aisles}
            min={0}
            max={2}
            onChange={(aisles) => onChange({ ...config, aisles })}
          />
        </div>
      )}

      {/* Zone Brush Painter */}
      {config.preset !== 'gala' && (
        <div className="space-y-3 rounded-[18px] border border-border bg-surface2/45 p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-brand dark:text-lime" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink">
              {isId ? 'Zone Painter (Warnai Baris)' : 'Zone Painter (Click Row to Paint)'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {ZONE_ORDER.map((z) => {
              const meta = ZONE_META[z];
              const active = brushZone === z;
              return (
                <button
                  key={z}
                  type="button"
                  onClick={() => setBrushZone(z)}
                  className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-bold transition-all ${
                    active ? 'border-ink bg-surface text-ink shadow-xs scale-[1.03]' : 'border-border bg-surface2 text-muted'
                  }`}
                >
                  <span style={{ backgroundColor: meta.color }} className="h-2.5 w-2.5 rounded-full" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {Array.from({ length: config.rows }, (_, idx) => {
              const rowZone = config.rowZones[idx] ?? 'regular';
              const meta = ZONE_META[rowZone];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => cycleRowZone(idx)}
                  style={{
                    borderColor: meta.color,
                    backgroundColor: meta.bgSoft,
                  }}
                  className="inline-flex h-8 min-w-[48px] items-center justify-center rounded-full border px-2.5 text-[11px] font-extrabold text-ink transition-transform active:scale-95"
                >
                  {getRowLabel(idx)} · {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-ink">{label}</span>
        <span className="rounded-full bg-surface px-2.5 py-0.5 font-extrabold text-brand tabular-nums dark:text-lime">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-border accent-[#6043E8]"
      />
    </label>
  );
}

/* ---------- Live Animated Canvas (Right Panel Preview Tab 3) ---------- */

interface SeatmapCanvasProps {
  config: SeatmapConfig;
  basePrice: number;
  eventTitle: string;
  isId: boolean;
}

export function SimulatorSeatmapCanvas({
  config,
  basePrice,
  eventTitle,
  isId,
}: SeatmapCanvasProps) {
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [hoveredInfo, setHoveredInfo] = useState<{ label: string; zone: SeatZoneId; price: number } | null>(null);

  const toggleSeat = (seatId: string) => {
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((id) => id !== seatId) : [...prev, seatId],
    );
  };

  const totalSeats = getSeatmapTotalSeats(config);
  const safeBasePrice = Math.max(basePrice, 50_000);

  const aisleIndices = useMemo(() => {
    if (config.aisles === 0) return new Set<number>();
    if (config.aisles === 1) return new Set<number>([Math.floor(config.cols / 2)]);
    return new Set<number>([
      Math.floor(config.cols / 3),
      Math.floor((config.cols * 2) / 3),
    ]);
  }, [config.aisles, config.cols]);

  return (
    <div className="space-y-4">
      {/* Stage Bar */}
      <div className="mx-auto flex w-full max-w-[460px] flex-col items-center">
        <div className="flex h-10 w-full items-center justify-center rounded-b-[28px] rounded-t-[10px] border border-brand/40 bg-gradient-to-r from-[#171236] via-brand to-[#171236] text-[11px] font-extrabold uppercase tracking-[0.2em] text-lime shadow-[0_12px_28px_-10px_rgba(96,67,232,0.75)]">
          STAGE · {(eventTitle || 'MAIN ARENA').slice(0, 22)}
        </div>
      </div>

      {/* Seat Grid / Gala Tables */}
      <div className="relative overflow-x-auto rounded-[22px] border border-border bg-[#0C0B16] px-4 py-6">
        {config.preset === 'gala' ? (
          <div className="mx-auto grid max-w-[540px] grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
            {Array.from({ length: config.tables }, (_, tIdx) => {
              const zone: SeatZoneId = tIdx < 2 ? 'vvip' : tIdx < 5 ? 'vip' : 'regular';
              const meta = ZONE_META[zone];
              return (
                <motion.div
                  key={`tbl-${tIdx}-${config.seatsPerTable}`}
                  initial={{ scale: 0.65, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20, delay: Math.min(tIdx * 0.03, 0.25) }}
                  className="relative mx-auto flex h-24 w-24 items-center justify-center"
                >
                  <div
                    style={{ borderColor: meta.color, backgroundColor: meta.bgSoft }}
                    className="flex h-12 w-12 items-center justify-center rounded-full border-2 text-[10px] font-extrabold text-white tabular-nums"
                  >
                    T-{tIdx + 1}
                  </div>
                  {Array.from({ length: config.seatsPerTable }, (_, sIdx) => {
                    const angle = (sIdx / config.seatsPerTable) * Math.PI * 2 - Math.PI / 2;
                    const x = Math.cos(angle) * 38;
                    const y = Math.sin(angle) * 38;
                    const seatId = `T${tIdx + 1}-${sIdx + 1}`;
                    const picked = selectedSeats.includes(seatId);
                    return (
                      <motion.button
                        key={seatId}
                        type="button"
                        onClick={() => toggleSeat(seatId)}
                        onMouseEnter={() =>
                          setHoveredInfo({
                            label: seatId,
                            zone,
                            price: Math.round(safeBasePrice * meta.priceMultiplier),
                          })
                        }
                        onMouseLeave={() => setHoveredInfo(null)}
                        style={{
                          transform: `translate(${x}px, ${y}px)`,
                          backgroundColor: picked ? '#FFFFFF' : meta.color,
                        }}
                        className="absolute h-3.5 w-3.5 rounded-full border border-black/40 transition-transform hover:scale-125"
                        aria-label={`Table ${tIdx + 1} seat ${sIdx + 1}`}
                      />
                    );
                  })}
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto flex w-fit flex-col items-center gap-2">
            {config.preset === 'arena' && (
              <div className="mb-2 flex h-12 w-full min-w-[240px] items-center justify-center rounded-[14px] border border-lime/40 bg-lime/10 text-[10px] font-extrabold uppercase tracking-[0.18em] text-lime">
                {isId ? 'AREA FESTIVAL / STANDING' : 'FESTIVAL STANDING PIT'}
              </div>
            )}

            {Array.from({ length: config.rows }, (_, rIdx) => {
              const rowLetter = getRowLabel(rIdx);
              const zone = config.rowZones[rIdx] ?? (rIdx === 0 ? 'vvip' : rIdx < 3 ? 'vip' : rIdx < 6 ? 'regular' : 'economy');
              const meta = ZONE_META[zone];
              // Subtle theater curve offset
              const curveOffset = config.preset === 'theater' ? Math.max(0, rIdx) * 1.2 : 0;

              return (
                <div
                  key={`row-${rIdx}`}
                  style={{ marginTop: curveOffset > 0 ? 1 : 0 }}
                  className="flex items-center gap-2"
                >
                  <span className="w-4 text-right text-[10px] font-extrabold text-white/45 tabular-nums">
                    {rowLetter}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: config.cols }, (_, cIdx) => {
                      const seatId = `${rowLetter}-${String(cIdx + 1).padStart(2, '0')}`;
                      const picked = selectedSeats.includes(seatId);
                      const addAisleBefore = aisleIndices.has(cIdx);
                      const distFromCenter = Math.abs(cIdx - (config.cols - 1) / 2);
                      const arcY = config.preset === 'theater' ? distFromCenter * distFromCenter * 0.22 : 0;

                      return (
                        <div key={seatId} className={`flex items-center ${addAisleBefore ? 'ml-4' : ''}`}>
                          <motion.button
                            type="button"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1, y: arcY }}
                            transition={{
                              type: 'spring',
                              stiffness: 320,
                              damping: 22,
                              delay: Math.min((rIdx * 0.025) + (cIdx * 0.01), 0.35),
                            }}
                            whileHover={{ scale: 1.35 }}
                            whileTap={{ scale: 0.88 }}
                            onClick={() => toggleSeat(seatId)}
                            onMouseEnter={() =>
                              setHoveredInfo({
                                label: seatId,
                                zone,
                                price: Math.round(safeBasePrice * meta.priceMultiplier),
                              })
                            }
                            onMouseLeave={() => setHoveredInfo(null)}
                            style={{
                              backgroundColor: picked ? '#FFFFFF' : meta.color,
                              boxShadow: picked ? `0 0 12px ${meta.color}` : 'none',
                            }}
                            className={`h-4 w-4 rounded-t-[6px] rounded-b-[2px] border border-black/30 sm:h-[18px] sm:w-[18px] ${
                              config.preset === 'conference' ? 'rounded-[3px]' : ''
                            }`}
                            aria-label={`Seat ${seatId} ${meta.label}`}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <span className="w-4 text-left text-[10px] font-extrabold text-white/45 tabular-nums">
                    {rowLetter}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hover Tooltip + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-border bg-surface2/60 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {ZONE_ORDER.map((z) => (
            <span key={z} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
              <span style={{ backgroundColor: ZONE_META[z].color }} className="h-2.5 w-2.5 rounded-full" />
              {ZONE_META[z].label}
            </span>
          ))}
        </div>

        <div className="text-[11px] font-bold text-ink tabular-nums">
          {hoveredInfo ? (
            <span>
              {hoveredInfo.label} · {ZONE_META[hoveredInfo.zone].label} · {formatIDR(hoveredInfo.price)}
            </span>
          ) : selectedSeats.length > 0 ? (
            <span className="text-brand dark:text-lime">
              {selectedSeats.length} {isId ? 'kursi dipilih' : 'selected'} ({selectedSeats.slice(0, 3).join(', ')}
              {selectedSeats.length > 3 ? '...' : ''})
            </span>
          ) : (
            <span className="text-muted">
              {totalSeats} {isId ? 'kursi · klik kursi untuk tes pilih' : 'seats · click seats to test select'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
