import { useMemo, useState } from 'react';
import { getPresetZones, VIEW_H, VIEW_W } from '../lib/seatmapPresetsAndSvg';
import type { SavedZoneData } from '../lib/seatmapLocalStore';
import {
  Seatmap3DPovViewer,
  TIER_COLORS,
  type StageLayoutStyle,
  type VenuePresetId,
  type ZoneSelection3D,
} from './Seatmap3DPovViewer';

const VENUES: Array<{ id: Exclude<VenuePresetId, 'custom-svg'>; name: string }> = [
  { id: 'istora', name: 'Istora Senayan' },
  { id: 'balai-sarbini', name: 'Balai Sarbini' },
  { id: 'ice-bsd', name: 'ICE BSD Hall' },
];

export function GameSeatmapMini({ isId }: { isId: boolean }) {
  const [venue, setVenue] = useState<Exclude<VenuePresetId, 'custom-svg'>>('istora');
  const [stageStyle, setStageStyle] = useState<StageLayoutStyle>('center');
  const [zones, setZones] = useState<SavedZoneData[]>(() => getPresetZones('istora', 'center', false));
  const [selectedId, setSelectedId] = useState<string>('ist-royal');
  const [expanded3D, setExpanded3D] = useState(false);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedId) ?? zones[0],
    [zones, selectedId],
  );

  const selectedZone3D = useMemo<ZoneSelection3D>(
    () =>
      selectedZone
        ? {
            id: selectedZone.id,
            label: selectedZone.label,
            tier: selectedZone.tier,
            nx: selectedZone.nx,
            nz: selectedZone.nz,
            elevation: selectedZone.elevation,
            structure: selectedZone.structure,
            isStanding: selectedZone.isStanding,
            capacity: selectedZone.capacity,
            tribuneMeta: selectedZone.tribuneMeta,
          }
        : {
            id: 'stage-overview',
            label: 'STAGE',
            tier: 'utility',
            nx: 0,
            nz: 0.45,
            elevation: 0,
            structure: 'flat',
          },
    [selectedZone],
  );

  const totalSeats = useMemo(
    () => zones.reduce((sum, z) => sum + (z.isUtility ? 0 : z.capacity), 0),
    [zones],
  );

  const switchVenue = (nextVenue: Exclude<VenuePresetId, 'custom-svg'>) => {
    const nextStage: StageLayoutStyle = nextVenue === 'istora' ? 'center' : 'standard';
    const nextZones = getPresetZones(nextVenue, nextStage, false);
    setVenue(nextVenue);
    setStageStyle(nextStage);
    setZones(nextZones);
    const first =
      nextZones.find(
        (z) => z.id === 'ist-royal' || z.id === 'bs-plat-c' || z.id === 'ice-main-stage',
      ) ?? nextZones[0];
    setSelectedId(first?.id ?? '');
  };

  const switchIstoraStage = (nextStyle: StageLayoutStyle) => {
    setStageStyle(nextStyle);
    const nextZones = getPresetZones('istora', nextStyle, false);
    setZones(nextZones);
    const first = nextZones.find((z) => z.id === 'ist-royal') ?? nextZones[0];
    setSelectedId(first?.id ?? '');
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Venue & Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {VENUES.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => switchVenue(v.id)}
              className={`h-8 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition ${
                venue === v.id
                  ? 'bg-[#6043E8] text-white'
                  : 'border border-white/12 bg-white/5 text-white/75 hover:text-white'
              }`}
            >
              {v.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {venue === 'istora' && (
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0F0D22] p-0.5">
              <button
                type="button"
                onClick={() => switchIstoraStage('center')}
                className={`h-7 rounded-lg px-2.5 text-[11px] font-bold transition ${
                  stageStyle === 'center' ? 'bg-[#B6F51B] text-[#0F0D24]' : 'text-white/65 hover:text-white'
                }`}
              >
                360° Center
              </button>
              <button
                type="button"
                onClick={() => switchIstoraStage('standard')}
                className={`h-7 rounded-lg px-2.5 text-[11px] font-bold transition ${
                  stageStyle !== 'center' ? 'bg-[#B6F51B] text-[#0F0D24]' : 'text-white/65 hover:text-white'
                }`}
              >
                End Stage
              </button>
            </div>
          )}
          <span className="rounded-xl bg-white/8 px-2.5 py-1 text-[11px] font-bold text-[#D9FF7A] tabular-nums">
            {zones.length} {isId ? 'zona' : 'zones'} · {totalSeats.toLocaleString('id-ID')}
          </span>
        </div>
      </div>

      {/* 2D Map + 3D Zone POV */}
      <div className="grid gap-3.5 lg:grid-cols-[0.86fr_1.14fr]">
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0F0D22] p-3.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-white/65">
            <span>{isId ? 'Klik zona untuk cek POV 3D' : 'Tap any zone for 3D POV'}</span>
            {selectedZone && (
              <span className="text-[#D9FF7A]">{selectedZone.label}</span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="my-2 aspect-[10/9] w-full select-none"
          >
            {stageStyle === 'center' && venue === 'istora' ? (
              <g>
                <rect
                  x={264}
                  y={231}
                  width={72}
                  height={78}
                  rx={10}
                  fill="#171236"
                  stroke="#B6F51B"
                  strokeWidth={2}
                />
                <text
                  x={300}
                  y={274}
                  textAnchor="middle"
                  fill="#D9FF7A"
                  fontSize="11"
                  fontWeight="900"
                >
                  STAGE 360°
                </text>
              </g>
            ) : (
              <g>
                <rect
                  x={220}
                  y={42}
                  width={160}
                  height={38}
                  rx={8}
                  fill="#171236"
                  stroke="#B6F51B"
                  strokeWidth={2}
                />
                <text
                  x={300}
                  y={66}
                  textAnchor="middle"
                  fill="#D9FF7A"
                  fontSize="12"
                  fontWeight="900"
                >
                  STAGE
                </text>
              </g>
            )}

            {zones.map((z) => {
              const isSelected = z.id === selectedZone?.id;
              const fill = TIER_COLORS[z.tier].color;
              return (
                <g
                  key={z.id}
                  onClick={() => setSelectedId(z.id)}
                  className="cursor-pointer"
                >
                  {z.pathD ? (
                    <path
                      d={z.pathD}
                      fill={fill}
                      fillOpacity={isSelected ? 0.95 : 0.72}
                      stroke={isSelected ? '#B6F51B' : '#FFFFFF'}
                      strokeOpacity={isSelected ? 1 : 0.4}
                      strokeWidth={isSelected ? 2.6 : 1.1}
                    />
                  ) : (
                    <rect
                      x={z.x}
                      y={z.y}
                      width={z.w}
                      height={z.h}
                      rx={8}
                      fill={fill}
                      fillOpacity={isSelected ? 0.95 : 0.72}
                      stroke={isSelected ? '#B6F51B' : '#FFFFFF'}
                      strokeOpacity={isSelected ? 1 : 0.4}
                      strokeWidth={isSelected ? 2.6 : 1.1}
                    />
                  )}
                  <text
                    x={z.lx}
                    y={z.ly + 4}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={Math.max(8, Math.min(11.5, Math.floor((z.w - 6) / Math.max(1, z.label.length * 0.65))))}
                    fontWeight="800"
                  >
                    {z.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {selectedZone && (
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
              <span className="font-extrabold text-white">{selectedZone.label}</span>
              <span className="font-bold text-[#D9FF7A] tabular-nums">
                {TIER_COLORS[selectedZone.tier].label} · {selectedZone.capacity} {isId ? 'kursi' : 'seats'}
              </span>
            </div>
          )}
        </div>

        <div className="min-h-[340px] overflow-hidden rounded-2xl border border-white/10 bg-[#0B091B] sm:min-h-[380px]">
          <Seatmap3DPovViewer
            venue={venue}
            stageStyle={stageStyle}
            zones={zones}
            selectedZone={selectedZone3D}
            courtSeating={false}
            expanded={expanded3D}
            onToggleExpand={() => setExpanded3D((p) => !p)}
            onSelectZone={setSelectedId}
          />
        </div>
      </div>
    </div>
  );
}
