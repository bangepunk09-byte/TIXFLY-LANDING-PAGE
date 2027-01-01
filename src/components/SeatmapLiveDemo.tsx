import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
} from 'react';
import {
  Armchair,
  Box,
  Building2,
  CalendarPlus,
  Check,
  Copy,
  Download,
  Eraser,
  Eye,
  FileJson,
  FlipHorizontal2,
  FolderOpen,
  Globe,
  HardDrive,
  Layers,
  Lock,
  Move,
  Music,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Store,
  Trash2,
  Undo2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useCreateEventModal } from './CreateEventModal';
import { getCurrentOrganizer } from '../data/auth';
import { formatIDR } from '../data/pricingConfig';
import { loadEvents, saveEvents } from '../data/storage';
import {
  EVENT_PROP_CATALOG,
  type EventPropCategory,
  type EventPropLibraryItem,
  type EventPropPlacement,
} from '../lib/eventPropCatalog';
import { useLanguage } from '../lib/i18n';
import {
  buildTierSummaryFromZones,
  getStageSvgPath,
  listLocalProjects,
  loadLocalGlbBlob,
  removeLocalProject,
  saveEventEmbedDraft,
  saveLocalGlbBlob,
  upsertLocalProject,
  type EmbeddedEventSeatmap,
  type LocalSeatmapProject,
  type SavedZoneData,
  type ZoneStructureType,
} from '../lib/seatmapLocalStore';
import {
  TIER_ORDER,
  VIEW_H,
  VIEW_W,
  createIstoraZones,
  getPresetZones,
  makeRectPath,
  makeWedgePath,
  parseSvgToZones,
  polarToCart,
  polygonBounds,
  syncNormalizedFromRect,
} from '../lib/seatmapPresetsAndSvg';
import type { EventItem, OrganizerAccount } from '../types/tixfly';
import { useAuthModal } from './LoginModal';
import { PillActionDropdown, PillDropdown } from './PillDropdown';
import {
  Seatmap3DPovViewer,
  TIER_COLORS,
  type SeatTierId,
  type StageLayoutStyle,
  type VenuePresetId,
  type ZoneSelection3D,
} from './Seatmap3DPovViewer';
import {
  TribuneBuilderModal,
  getStairRatios,
  makeTribuneWedgePath,
} from './TribuneBuilderModal';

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

function flipMirrorLabel(label: string, side: 'L' | 'R'): string {
  const clean = label.trim();
  const opp = side === 'R' ? 'L' : 'R';
  if (/\bLEFT\b/i.test(clean)) return clean.replace(/\bLEFT\b/i, 'RIGHT').slice(0, 14);
  if (/\bRIGHT\b/i.test(clean)) return clean.replace(/\bRIGHT\b/i, 'LEFT').slice(0, 14);
  if (/\bKIRI\b/i.test(clean)) return clean.replace(/\bKIRI\b/i, 'KANAN').slice(0, 14);
  if (/\bKANAN\b/i.test(clean)) return clean.replace(/\bKANAN\b/i, 'KIRI').slice(0, 14);
  if (/\bWEST\b/i.test(clean)) return clean.replace(/\bWEST\b/i, 'EAST').slice(0, 14);
  if (/\bEAST\b/i.test(clean)) return clean.replace(/\bEAST\b/i, 'WEST').slice(0, 14);
  if (new RegExp(`\\b${opp}\\b`, 'i').test(clean)) {
    return clean.replace(new RegExp(`\\b${opp}\\b`, 'i'), side).slice(0, 14);
  }
  return `${clean} ${side}`.slice(0, 14);
}

function buildMirroredRectOrPoly(source: MapZone, pairId: string): MapZone {
  const cx = source.shape === 'polygon' && source.points ? polygonBounds(source.points).cx : source.x + source.w / 2;
  const side: 'L' | 'R' = cx <= VIEW_W / 2 ? 'R' : 'L';
  if (source.shape === 'polygon' && source.points && source.points.length >= 3) {
    const mirroredPts: Array<[number, number]> = source.points.map(([px, py]) => [VIEW_W - px, py]);
    return syncNormalizedFromRect({
      ...source,
      id: pairId,
      mirrorPairId: source.id,
      label: flipMirrorLabel(source.label, side),
      points: mirroredPts,
      pathD: undefined,
    });
  }
  const mx = Math.max(12, Math.min(VIEW_W - source.w - 12, VIEW_W - (source.x + source.w)));
  return syncNormalizedFromRect({
    ...source,
    id: pairId,
    mirrorPairId: source.id,
    label: flipMirrorLabel(source.label, side),
    x: mx,
    pathD: undefined,
    shape: 'rect',
  });
}

function syncMirroredCounterpart(list: MapZone[], changedId: string): MapZone[] {
  const changed = list.find((z) => z.id === changedId);
  if (!changed || !changed.mirrorPairId) return list;
  const partnerId = changed.mirrorPairId;
  return list.map((z) => {
    if (z.id !== partnerId) return z;
    if (changed.shape === 'polygon' && changed.points && changed.points.length >= 3) {
      const mirroredPts: Array<[number, number]> = changed.points.map(([px, py]) => [VIEW_W - px, py]);
      return syncNormalizedFromRect({
        ...z,
        points: mirroredPts,
        shape: 'polygon',
        tier: changed.tier,
        elevation: changed.elevation,
        structure: changed.structure,
        isStanding: changed.isStanding,
        isUtility: changed.isUtility,
        capacity: changed.capacity,
      });
    }
    if (changed.shape === 'wedge' && changed.tribuneMeta?.cx !== undefined && changed.tribuneMeta?.cy !== undefined) {
      const m = changed.tribuneMeta;
      const oppCx = VIEW_W - m.cx!;
      const shiftX = oppCx - (z.tribuneMeta?.cx ?? oppCx);
      const nextCx = oppCx;
      const nextCy = m.cy!;
      const startDeg = 360 - (m.endDeg ?? 180);
      const endDeg = 360 - (m.startDeg ?? 180);
      const midDeg = (startDeg + endDeg) * 0.5;
      const midR = ((m.rInner ?? 150) + (m.rOuter ?? 210)) * 0.5;
      const labelPos = polarToCart(nextCx, nextCy, midR, midDeg);
      return {
        ...z,
        x: z.x + shiftX,
        y: changed.y,
        lx: labelPos.x,
        ly: labelPos.y,
        nx: Math.max(-0.9, Math.min(0.9, (labelPos.x / VIEW_W - 0.5) * 1.85)),
        nz: Math.max(-0.75, Math.min(0.9, (labelPos.y / VIEW_H - 0.48) * 1.78)),
        pathD: makeTribuneWedgePath(
          nextCx,
          nextCy,
          m.rInner ?? 150,
          m.rOuter ?? 210,
          startDeg,
          endDeg,
        ),
        tier: changed.tier,
        elevation: changed.elevation,
        structure: changed.structure,
        isStanding: changed.isStanding,
        isUtility: changed.isUtility,
        capacity: changed.capacity,
        tribuneMeta: {
          ...m,
          cx: nextCx,
          cy: nextCy,
          startDeg,
          endDeg,
        },
      };
    }
    const mx = Math.max(12, Math.min(VIEW_W - changed.w - 12, VIEW_W - (changed.x + changed.w)));
    return syncNormalizedFromRect({
      ...z,
      x: mx,
      y: changed.y,
      w: changed.w,
      h: changed.h,
      pathD: undefined,
      shape: 'rect',
      tier: changed.tier,
      elevation: changed.elevation,
      structure: changed.structure,
      isStanding: changed.isStanding,
      isUtility: changed.isUtility,
      capacity: changed.capacity,
    });
  });
}

const PX_PER_METER = 10;

function propPixelsFromMeters(wMeters: number, dMeters: number): { w: number; h: number } {
  return {
    w: Math.max(18, Math.min(240, Math.round(wMeters * PX_PER_METER))),
    h: Math.max(18, Math.min(240, Math.round(dMeters * PX_PER_METER))),
  };
}

function syncMirroredPropCounterpart(
  list: EventPropPlacement[],
  changedId: string,
): EventPropPlacement[] {
  const changed = list.find((p) => p.id === changedId);
  if (!changed || !changed.mirrorPairId) return list;
  const partnerId = changed.mirrorPairId;
  return list.map((p) => {
    if (p.id !== partnerId) return p;
    const mx = Math.max(12, Math.min(VIEW_W - changed.w - 12, VIEW_W - (changed.x + changed.w)));
    return {
      ...p,
      x: mx,
      y: changed.y,
      w: changed.w,
      h: changed.h,
      widthMeters: changed.widthMeters,
      depthMeters: changed.depthMeters,
      heightScale: changed.heightScale,
      rotY: -changed.rotY,
    };
  });
}

const PROP_CATEGORY_TABS: Array<{
  id: 'all' | EventPropCategory;
  labelId: string;
  labelEn: string;
}> = [
  { id: 'all', labelId: 'Semua', labelEn: 'All' },
  { id: 'music', labelId: 'Alat Musik', labelEn: 'Music Gear' },
  { id: 'booth', labelId: 'Booth & Gate', labelEn: 'Booth & Gate' },
  { id: 'furniture', labelId: 'Meja & Lounge', labelEn: 'Tables & Sofa' },
  { id: 'stage', labelId: 'Rigging & Stage', labelEn: 'Stage & Truss' },
];

const PROP_CATEGORY_HEX: Record<Exclude<EventPropCategory, 'all'>, string> = {
  music: '#C6FF34',
  booth: '#7C3AED',
  furniture: '#38BDF8',
  stage: '#A855F7',
};

function renderPropCategoryIcon(category: EventPropCategory, className = 'h-3.5 w-3.5') {
  if (category === 'music') return <Music className={className} aria-hidden="true" />;
  if (category === 'booth') return <Store className={className} aria-hidden="true" />;
  if (category === 'furniture') return <Armchair className={className} aria-hidden="true" />;
  return <Layers className={className} aria-hidden="true" />;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function exportZonesToSvg(
  venueName: VenuePresetId,
  zones: MapZone[],
  stageStyle: StageLayoutStyle,
  propItems: EventPropPlacement[] = [],
): string {
  const venueBackdrop =
    venueName === 'balai-sarbini'
      ? `<g id="venue-outline-balai-sarbini">
    <circle cx="${VIEW_W / 2}" cy="268" r="254" fill="none" stroke="rgba(96,67,232,0.55)" stroke-width="1.6" />
    <path d="M 402.8 198.7 A 124 124 0 1 1 197.2 198.7" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1.2" stroke-linecap="round" />
    <circle cx="${VIEW_W / 2}" cy="268" r="187" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="4 4" />
  </g>`
      : venueName === 'istora'
        ? `<g id="venue-outline-istora">
    <rect data-outline="true" x="182" y="111" width="236" height="318" rx="8" fill="none" stroke="rgba(96,67,232,0.55)" stroke-width="1.5" />${
      stageStyle !== 'center'
        ? `
    <path d="M91,20 H509 V186 H418 V111 H182 V186 H91 Z" fill="none" stroke="rgba(148,163,184,0.35)" stroke-dasharray="4 4" />
    <text x="300" y="68" text-anchor="middle" fill="#94A3B8" font-size="10" font-weight="800" letter-spacing="1.6">BACKSTAGE</text>`
        : ''
    }
  </g>`
        : venueName === 'ice-bsd'
          ? `<g id="venue-outline-ice-bsd">
    <path d="M 32,20 H 568 L 548,468 Q 300,528 52,468 Z" fill="none" stroke="rgba(124,58,237,0.65)" stroke-width="1.6" />
    <rect data-outline="true" x="178" y="28" width="244" height="356" rx="6" fill="none" stroke="rgba(148,163,184,0.35)" stroke-width="1.1" />
    <line x1="178" y1="143" x2="422" y2="143" stroke="rgba(148,163,184,0.35)" stroke-dasharray="5 4" />
    <line x1="178" y1="261" x2="422" y2="261" stroke="rgba(148,163,184,0.35)" stroke-dasharray="5 4" />
    <rect id="stage-hall-2" data-label="STAGE 2" x="398" y="160" width="12" height="84" rx="3" fill="#1C163A" stroke="#C6FF34" stroke-width="1.4" />
    <rect id="stage-hall-1" data-label="STAGE 1" x="398" y="278" width="12" height="88" rx="3" fill="#1C163A" stroke="#C6FF34" stroke-width="1.4" />
    <rect data-outline="true" x="64" y="386" width="62" height="36" rx="5" fill="none" stroke="rgba(148,163,184,0.45)" />
    <line x1="74" y1="414" x2="116" y2="394" stroke="#94A3B8" stroke-width="1.6" />
    <text x="95" y="432" text-anchor="middle" fill="#94A3B8" font-size="7" font-weight="700">ESCALATOR</text>
    <rect data-outline="true" x="474" y="386" width="62" height="36" rx="5" fill="none" stroke="rgba(148,163,184,0.45)" />
    <line x1="484" y1="394" x2="526" y2="414" stroke="#94A3B8" stroke-width="1.6" />
    <text x="505" y="432" text-anchor="middle" fill="#94A3B8" font-size="7" font-weight="700">ESCALATOR</text>
    <text x="300" y="520" text-anchor="middle" fill="#7C3AED" font-size="8" font-weight="800" letter-spacing="1.4">NUSANTARA HALL 1-3 CONCOURSE FOYER</text>
  </g>`
          : '';

  const stageBlock =
    venueName === 'ice-bsd'
      ? ''
      : stageStyle === 'center'
        ? (() => {
            const sx = venueName === 'istora' ? 264 : venueName === 'custom-svg' ? 248 : 272;
            const sy = venueName === 'istora' ? 231 : venueName === 'custom-svg' ? 220 : 184;
            const sw = venueName === 'istora' ? 72 : venueName === 'custom-svg' ? 104 : 56;
            const sh = venueName === 'istora' ? 78 : venueName === 'custom-svg' ? 100 : 172;
            return `<g id="stage-group">
    <rect id="stage" data-label="STAGE 360" x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="10" fill="#161428" stroke="#C6FF34" stroke-width="2" />
    <text x="300" y="267" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="900" letter-spacing="1.4">STAGE</text>
    <text x="300" y="281" text-anchor="middle" fill="#C6FF34" font-size="9.5" font-weight="800" letter-spacing="1">360°</text>
  </g>`;
          })()
        : (() => {
            const textY =
              venueName === 'istora'
                ? 161
                : venueName === 'balai-sarbini'
                  ? 90
                  : stageStyle === 'dual-wing'
                    ? 68
                    : 76;
            const fontSize = venueName === 'istora' ? 13 : 16;
            return `<g id="stage-group">
    <path id="stage-${escapeXml(stageStyle)}" data-label="STAGE" d="${getStageSvgPath(stageStyle, venueName)}" fill="#1B1734" stroke="#C6FF34" stroke-width="1.85" stroke-linejoin="round" />
    <text x="300" y="${textY}" text-anchor="middle" fill="#FFFFFF" font-size="${fontSize}" font-weight="900" letter-spacing="2.2">STAGE</text>
  </g>`;
          })();

  const items = zones
    .map((z) => {
      const color = TIER_COLORS[z.tier].color;
      const struct = getEffectiveStructure(z);
      const safeLabel = escapeXml(z.label);
      const attrs = `id="${safeLabel}" data-label="${safeLabel}" data-tier="${z.tier}" data-structure="${struct}" data-elevation="${z.elevation}" data-capacity="${z.capacity}"`;
      const fillOpacity = z.isUtility ? '0.68' : '0.86';
      const shapeEl =
        z.shape === 'polygon' && z.points && z.points.length >= 3
          ? `<polygon ${attrs} points="${z.points.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')}" fill="${color}" fill-opacity="${fillOpacity}" stroke="#FFFFFF" stroke-opacity="0.72" stroke-width="1.3" />`
          : z.pathD
            ? `<path ${attrs} d="${z.pathD}" fill="${color}" fill-opacity="${fillOpacity}" stroke="#FFFFFF" stroke-opacity="0.72" stroke-width="1.3" />`
            : `<rect ${attrs} x="${Math.round(z.x)}" y="${Math.round(z.y)}" width="${Math.round(z.w)}" height="${Math.round(z.h)}" rx="8" fill="${color}" fill-opacity="${fillOpacity}" stroke="#FFFFFF" stroke-opacity="0.72" stroke-width="1.3" />`;

      const tm = z.tribuneMeta;
      const stairRatios = tm ? getStairRatios(tm.stairCount, tm.stairPlacement) : [];
      const stairsSvg =
        tm && stairRatios.length > 0
          ? stairRatios
              .map((ratio) => {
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
                  return `<line data-stair="true" x1="${pIn.x.toFixed(1)}" y1="${pIn.y.toFixed(1)}" x2="${pOut.x.toFixed(1)}" y2="${pOut.y.toFixed(1)}" stroke="#161428" stroke-width="4" stroke-linecap="round" />`;
                }
                if (z.w >= z.h) {
                  const sx = z.x + z.w * ratio;
                  return `<line data-stair="true" x1="${sx.toFixed(1)}" y1="${(z.y + 2).toFixed(1)}" x2="${sx.toFixed(1)}" y2="${(z.y + z.h - 2).toFixed(1)}" stroke="#161428" stroke-width="4" />`;
                }
                const sy = z.y + z.h * ratio;
                return `<line data-stair="true" x1="${(z.x + 2).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(z.x + z.w - 2).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#161428" stroke-width="4" />`;
              })
              .join('\n    ')
          : '';

      const availW = z.id.startsWith('ist-corner-') ? 82 : Math.max(24, z.w - 10);
      const fitFontSize =
        z.shape === 'wedge'
          ? Math.max(7.2, Math.min(9.2, Math.floor(42 / Math.max(3, z.label.length * 0.56))))
          : Math.max(7.5, Math.min(12, Math.floor(availW / Math.max(1, z.label.length * 0.65))));
      const showSublabel = Boolean(z.sublabel && z.h >= 48 && availW >= 54 && fitFontSize >= 8.5);
      const labelY = showSublabel ? z.ly - 3 : z.ly + 3.5;

      const labelSvg = `<text x="${z.lx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="${fitFontSize}" font-weight="800">${safeLabel}</text>`;
      const sublabelSvg = showSublabel
        ? `\n    <text x="${z.lx.toFixed(1)}" y="${(z.ly + 11).toFixed(1)}" text-anchor="middle" fill="#F1F5F9" font-size="8.5" font-weight="600">${escapeXml(z.sublabel ?? '')}</text>`
        : '';

      return `<g data-zone-group="true">
    ${shapeEl}${stairsSvg ? `\n    ${stairsSvg}` : ''}
    ${labelSvg}${sublabelSvg}
  </g>`;
    })
    .join('\n  ');

  const propsSvg = propItems
    .map((p) => {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const accent = PROP_CATEGORY_HEX[p.category];
      const safePropLabel = escapeXml(p.label.slice(0, 14));
      const fontSize = Math.max(6.5, Math.min(9.5, p.w / Math.max(4, p.label.length * 0.6)));
      const showDim = p.h >= 34 && p.w >= 38;
      return `<g transform="rotate(${-p.rotY} ${cx.toFixed(1)} ${cy.toFixed(1)})" data-prop-group="true">
    <rect data-prop-id="${escapeXml(p.id)}" x="${Math.round(p.x)}" y="${Math.round(p.y)}" width="${Math.round(p.w)}" height="${Math.round(p.h)}" rx="5" fill="#181330" fill-opacity="0.92" stroke="${accent}" stroke-width="1.4" />
    <line x1="${cx.toFixed(1)}" y1="${(p.y + 3).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(p.y - 4).toFixed(1)}" stroke="${accent}" stroke-width="1.8" />
    ${
      p.w >= 24 && p.h >= 20
        ? `<text x="${cx.toFixed(1)}" y="${(showDim ? cy - 1 : cy + 3).toFixed(1)}" text-anchor="middle" fill="#FFFFFF" font-size="${fontSize.toFixed(1)}" font-weight="800">${safePropLabel}</text>`
        : ''
    }${
      showDim
        ? `\n    <text x="${cx.toFixed(1)}" y="${(cy + 10).toFixed(1)}" text-anchor="middle" fill="#CBD5E1" font-size="7" font-weight="600">${p.widthMeters.toFixed(1)}×${p.depthMeters.toFixed(1)}m</text>`
        : ''
    }
  </g>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="${VIEW_W}" height="${VIEW_H}" font-family="Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif" style="background:transparent">
  <!-- Exported from TixFly Seatmap Layout Builder (${escapeXml(venueName)} · ${escapeXml(stageStyle)} · Transparent Background) -->
  ${venueBackdrop}
  ${stageBlock}
  ${items}
  ${propsSvg}
</svg>`;
}

const BLANK_STAGE_PREVIEW_ZONE: ZoneSelection3D = {
  id: '__stage-preview__',
  label: 'STAGE OVERVIEW',
  tier: 'utility',
  nx: 0,
  nz: 0.45,
  elevation: 0,
  structure: 'flat',
};

const BUILDER_STAGE_OPTIONS: Array<{
  id: StageLayoutStyle;
  labelId: string;
  labelEn: string;
}> = [
  { id: 'standard', labelId: 'End Stage', labelEn: 'End Stage' },
  { id: 'catwalk', labelId: 'T-Walk / Catwalk', labelEn: 'T-Walk / Catwalk' },
  { id: 'thrust', labelId: 'Thrust (Menjorok)', labelEn: 'Thrust Stage' },
  { id: 'dual-wing', labelId: 'Festival Dual Wing', labelEn: 'Festival Dual Wing' },
  { id: 'center', labelId: '360° Panggung Tengah', labelEn: '360° Center Stage' },
];

const VENUE_TABS: Array<{ id: Exclude<VenuePresetId, 'custom-svg'>; name: string }> = [
  { id: 'istora', name: 'Istora Senayan' },
  { id: 'balai-sarbini', name: 'Balai Sarbini' },
  { id: 'ice-bsd', name: 'ICE BSD Hall' },
];

export function SeatmapLiveDemo() {
  const { isId } = useLanguage();
  const navigate = useNavigate();
  const { openCreateEventModal } = useCreateEventModal();
  const { openLoginModal } = useAuthModal();
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() => getCurrentOrganizer());
  const svgUploadRef = useRef<HTMLInputElement | null>(null);
  const glbUploadRef = useRef<HTMLInputElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [mode, setMode] = useState<'preview' | 'builder'>('preview');
  const [builderTool, setBuilderTool] = useState<'select' | 'pen'>('select');
  const [mirrorMode, setMirrorMode] = useState(true);

  useEffect(() => {
    const syncAuth = () => {
      const current = getCurrentOrganizer();
      setOrganizer(current);
      if (!current) {
        setMode('preview');
        setBuilderTool('select');
        setPenPoints([]);
        setShowLocalSaves(false);
        setShowEmbedModal(false);
        setShowTribuneBuilder(false);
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
    const currentOrg = organizer ?? getCurrentOrganizer();
    if (!currentOrg) {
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

  const [venue, setVenue] = useState<VenuePresetId>('istora');
  const [stageStyle, setStageStyle] = useState<StageLayoutStyle>('center');
  const [courtSeating, setCourtSeating] = useState(false);

  // Instant 2D zones & props vs deferred 3D (dragging never stalls WebGL!)
  const [zones, setZones] = useState<MapZone[]>(() => createIstoraZones('center', false));
  const [zones3D, setZones3D] = useState<MapZone[]>(() => createIstoraZones('center', false));
  const zonesRef = useRef<MapZone[]>(zones);
  zonesRef.current = zones;

  const [propItems, setPropItems] = useState<EventPropPlacement[]>([]);
  const [propItems3D, setPropItems3D] = useState<EventPropPlacement[]>([]);
  const propItemsRef = useRef<EventPropPlacement[]>(propItems);
  propItemsRef.current = propItems;

  const [selectedId, setSelectedId] = useState<string>('ist-royal');
  const [selectedPropId, setSelectedPropId] = useState<string>('');
  const [history, setHistory] = useState<{
    undo: Array<{ zones: MapZone[]; props: EventPropPlacement[] }>;
    redo: Array<{ zones: MapZone[]; props: EventPropPlacement[] }>;
  }>({
    undo: [],
    redo: [],
  });
  const [customSvgName, setCustomSvgName] = useState('');
  const [customGlbBuffer, setCustomGlbBuffer] = useState<ArrayBuffer | null>(null);
  const [customGlbName, setCustomGlbName] = useState('');
  const [expanded3D, setExpanded3D] = useState(false);

  // API-backed 3D Event Asset Library state
  const [showPropLibrary, setShowPropLibrary] = useState(true);
  const [libraryItems, setLibraryItems] = useState<EventPropLibraryItem[]>(EVENT_PROP_CATALOG);
  const [libraryCategory, setLibraryCategory] = useState<'all' | EventPropCategory>('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [glbUrlInput, setGlbUrlInput] = useState('');

  // Preserve preview preset when jumping to blank Layout Builder so presets are never modified
  const previewSnapshotRef = useRef<{
    venue: Exclude<VenuePresetId, 'custom-svg'>;
    stageStyle: StageLayoutStyle;
    courtSeating: boolean;
  }>({ venue: 'istora', stageStyle: 'center', courtSeating: false });

  // Pen tool state
  const [penPoints, setPenPoints] = useState<Array<[number, number]>>([]);
  const [penCursor, setPenCursor] = useState<[number, number] | null>(null);

  // Tribune Builder Questionnaire Modal
  const [showTribuneBuilder, setShowTribuneBuilder] = useState(false);

  // Local-only project saves (localStorage + IndexedDB — zero cloud!)
  const [savedProjects, setSavedProjects] = useState<LocalSeatmapProject[]>(() => listLocalProjects());
  const [showLocalSaves, setShowLocalSaves] = useState(false);
  const [projectName, setProjectName] = useState('');

  // Embed to Event modal state
  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedLayoutName, setEmbedLayoutName] = useState('');
  const [syncTiersOnEmbed, setSyncTiersOnEmbed] = useState(true);
  const [availableEvents, setAvailableEvents] = useState<EventItem[]>(() => loadEvents());
  const [selectedEmbedEventId, setSelectedEmbedEventId] = useState<string>('');

  const dragRef = useRef<
    | {
        type: 'zone';
        zoneId: string;
        startPx: number;
        startPy: number;
        origX: number;
        origY: number;
        origCx?: number;
        origCy?: number;
        origPoints?: Array<[number, number]>;
        origZones: MapZone[];
        origProps: EventPropPlacement[];
        moved: boolean;
      }
    | {
        type: 'resize-zone';
        zoneId: string;
        startPx: number;
        startPy: number;
        origW: number;
        origH: number;
        origZones: MapZone[];
        origProps: EventPropPlacement[];
        moved: boolean;
      }
    | {
        type: 'prop';
        propId: string;
        startPx: number;
        startPy: number;
        origX: number;
        origY: number;
        origZones: MapZone[];
        origProps: EventPropPlacement[];
        moved: boolean;
      }
    | {
        type: 'resize-prop';
        propId: string;
        startPx: number;
        startPy: number;
        origW: number;
        origH: number;
        origZones: MapZone[];
        origProps: EventPropPlacement[];
        moved: boolean;
      }
    | null
  >(null);

  const pushUndo = useCallback(
    (snapshotZones: MapZone[], snapshotProps: EventPropPlacement[] = propItemsRef.current) => {
      setHistory((prev) => ({
        undo: [...prev.undo.slice(-29), { zones: snapshotZones, props: snapshotProps }],
        redo: [],
      }));
    },
    [],
  );

  const commitZones = useCallback((next: MapZone[]) => {
    setZones(next);
    setZones3D(next);
  }, []);

  const commitProps = useCallback((next: EventPropPlacement[]) => {
    setPropItems(next);
    setPropItems3D(next);
  }, []);

  // Fetch 3D Event Asset Library from Express API (/api/3d-library)
  useEffect(() => {
    if (mode !== 'builder' || !organizer || !showPropLibrary) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      setLibraryLoading(true);
      try {
        const params = new URLSearchParams();
        if (libraryCategory !== 'all') params.set('category', libraryCategory);
        if (libraryQuery.trim()) params.set('q', libraryQuery.trim());
        const res = await fetch(`/api/3d-library?${params.toString()}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error('Library API unavailable');
        const data = (await res.json()) as { items?: EventPropLibraryItem[] };
        if (Array.isArray(data.items)) {
          setLibraryItems(data.items);
        }
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') return;
        const q = libraryQuery.trim().toLowerCase();
        setLibraryItems(
          EVENT_PROP_CATALOG.filter((item) => {
            if (libraryCategory !== 'all' && item.category !== libraryCategory) return false;
            if (!q) return true;
            return (
              item.nameEn.toLowerCase().includes(q) ||
              item.nameId.toLowerCase().includes(q) ||
              item.tags.some((t) => t.toLowerCase().includes(q))
            );
          }),
        );
      } finally {
        setLibraryLoading(false);
      }
    }, 160);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [mode, organizer, showPropLibrary, libraryCategory, libraryQuery]);

  const handleOpenBuilderMode = () => {
    requireBuilderAuth(() => {
      if (venue !== 'custom-svg') {
        previewSnapshotRef.current = {
          venue,
          stageStyle,
          courtSeating,
        };
        // Start completely from 0 without altering existing venue presets!
        setVenue('custom-svg');
        setStageStyle('standard');
        commitZones([]);
        commitProps([]);
        setSelectedId('');
        setSelectedPropId('');
        setHistory({ undo: [], redo: [] });
        setCustomSvgName('');
        setCustomGlbBuffer(null);
        setCustomGlbName('');
      }
      setBuilderTool('select');
      setPenPoints([]);
      setMode('builder');
    });
  };

  const handleBackToPreviewMode = () => {
    setMode('preview');
    setBuilderTool('select');
    setPenPoints([]);
    setSelectedPropId('');
    // If custom builder canvas is still empty (0 zones & 0 props), restore preset preview cleanly
    if (venue === 'custom-svg' && zones.length === 0 && propItems.length === 0) {
      const snap = previewSnapshotRef.current;
      const nextZones = getPresetZones(snap.venue, snap.stageStyle, snap.courtSeating);
      setVenue(snap.venue);
      setStageStyle(snap.stageStyle);
      setCourtSeating(snap.courtSeating);
      commitZones(nextZones);
      commitProps([]);
      const firstPick =
        nextZones.find((z) => z.id === 'ist-royal' || z.id === 'ice-main-stage') ??
        nextZones.find((z) => z.tier === 'vvip') ??
        nextZones[0];
      setSelectedId(firstPick?.id ?? '');
    }
  };

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.undo.length === 0) return prev;
      const target = prev.undo[prev.undo.length - 1];
      const currentSnapshot = { zones: zonesRef.current, props: propItemsRef.current };
      commitZones(target.zones);
      commitProps(target.props);
      setSelectedId((cur) => (target.zones.some((z) => z.id === cur) ? cur : target.zones[0]?.id ?? ''));
      setSelectedPropId((cur) => (target.props.some((p) => p.id === cur) ? cur : ''));
      return {
        undo: prev.undo.slice(0, -1),
        redo: [...prev.redo.slice(-29), currentSnapshot],
      };
    });
  }, [commitZones, commitProps]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (prev.redo.length === 0) return prev;
      const target = prev.redo[prev.redo.length - 1];
      const currentSnapshot = { zones: zonesRef.current, props: propItemsRef.current };
      commitZones(target.zones);
      commitProps(target.props);
      setSelectedId((cur) => (target.zones.some((z) => z.id === cur) ? cur : target.zones[0]?.id ?? ''));
      setSelectedPropId((cur) => (target.props.some((p) => p.id === cur) ? cur : ''));
      return {
        undo: [...prev.undo.slice(-29), currentSnapshot],
        redo: prev.redo.slice(0, -1),
      };
    });
  }, [commitZones, commitProps]);

  const selectedProp = useMemo<EventPropPlacement | null>(
    () => propItems.find((p) => p.id === selectedPropId) ?? null,
    [propItems, selectedPropId],
  );

  const selectedZone = useMemo<MapZone | null>(
    () => (zones.length === 0 ? null : zones.find((z) => z.id === selectedId) ?? zones[0]),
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
        : BLANK_STAGE_PREVIEW_ZONE,
    [selectedZone],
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
    pushUndo(zones);
    const b = polygonBounds(penPoints);
    const newId = `poly-${Date.now()}`;
    const newPoly = syncNormalizedFromRect({
      id: newId,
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
    const offCenter = Math.abs(b.cx - VIEW_W / 2) > 20;
    if (mirrorMode && offCenter) {
      const pairId = `${newId}-m`;
      const mainLinked: MapZone = {
        ...newPoly,
        mirrorPairId: pairId,
        label: flipMirrorLabel(newPoly.label, b.cx <= VIEW_W / 2 ? 'L' : 'R'),
      };
      const mirrorPoly = buildMirroredRectOrPoly(mainLinked, pairId);
      commitZones([...zones, mainLinked, mirrorPoly]);
      setSelectedId(mainLinked.id);
      toast.success(
        isId
          ? `Poligon simetris ${mainLinked.label} + ${mirrorPoly.label} dibuat!`
          : `Symmetric polygons ${mainLinked.label} + ${mirrorPoly.label} created!`,
      );
    } else {
      commitZones([...zones, newPoly]);
      setSelectedId(newPoly.id);
      toast.success(
        isId
          ? `Zona poligon ${newPoly.label} selesai & langsung tampil di 3D!`
          : `Polygon ${newPoly.label} created and synced to 3D!`,
      );
    }
    setPenPoints([]);
    setPenCursor(null);
    setBuilderTool('select');
  }, [penPoints, zones, commitZones, pushUndo, mirrorMode, isId]);

  // Keyboard shortcuts for Pen Tool, Undo (Ctrl+Z) & Redo (Ctrl+Shift+Z / Ctrl+Y)
  useEffect(() => {
    if (mode !== 'builder' || !organizer) return;
    const onKey = (e: KeyboardEvent) => {
      const inInput =
        e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if ((e.metaKey || e.ctrlKey) && !inInput) {
        const key = e.key.toLowerCase();
        if (key === 'z' && e.shiftKey) {
          e.preventDefault();
          handleRedo();
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          handleRedo();
          return;
        }
        if (key === 'z') {
          e.preventDefault();
          handleUndo();
          return;
        }
      }
      if (builderTool !== 'pen') return;
      if (e.key === 'Enter' && penPoints.length >= 3) {
        e.preventDefault();
        finishPenPolygon();
      } else if (e.key === 'Escape') {
        setPenPoints([]);
        setPenCursor(null);
      } else if ((e.key === 'Backspace' || e.key === 'z') && penPoints.length > 0 && !inInput) {
        e.preventDefault();
        setPenPoints((prev) => prev.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, organizer, builderTool, penPoints.length, finishPenPolygon, handleUndo, handleRedo]);

  const handleSwitchVenue = (nextVenue: Exclude<VenuePresetId, 'custom-svg'>) => {
    const defaultStage: StageLayoutStyle = nextVenue === 'istora' ? 'center' : 'standard';
    const nextZones = getPresetZones(nextVenue, defaultStage, courtSeating);
    setMode('preview');
    setVenue(nextVenue);
    commitZones(nextZones);
    commitProps([]);
    setSelectedPropId('');
    setCustomSvgName('');
    setCustomGlbBuffer(null);
    setCustomGlbName('');
    setPenPoints([]);
    setStageStyle(defaultStage);
    const firstPick =
      nextZones.find(
        (z) =>
          z.id === 'ist-royal' ||
          z.id === 'bs-plat-c' ||
          z.id === 'bs-vip-i' ||
          z.id === 'ice-main-stage',
      ) ??
      nextZones.find((z) => z.tier === 'vvip') ??
      nextZones[0];
    setSelectedId(firstPick?.id ?? '');
  };

  const handleSwitchStageStyle = (nextStyle: StageLayoutStyle) => {
    setStageStyle(nextStyle);
    // In Layout Builder / custom-svg / fixed-hall presets (Balai Sarbini & ICE BSD), keep zones as-is!
    if (
      mode === 'builder' ||
      venue === 'custom-svg' ||
      venue === 'balai-sarbini' ||
      venue === 'ice-bsd'
    ) {
      return;
    }
    const nextZones = getPresetZones(venue, nextStyle, courtSeating);
    commitZones(nextZones);
    const firstPick =
      nextZones.find((z) => z.id === 'ist-royal') ??
      nextZones.find((z) => z.tier === 'vvip') ??
      nextZones[0];
    setSelectedId(firstPick?.id ?? '');
  };

  const handleToggleCourtSeating = () => {
    const nextCourt = !courtSeating;
    setCourtSeating(nextCourt);
    if (venue === 'istora') {
      const nextZones = getPresetZones('istora', stageStyle, nextCourt);
      commitZones(nextZones);
      if (!nextZones.some((z) => z.id === selectedId)) {
        const firstPick =
          nextZones.find((z) => z.id === 'ist-royal') ??
          nextZones.find((z) => z.tier === 'vvip') ??
          nextZones[0];
        setSelectedId(firstPick?.id ?? '');
      }
    }
  };

  const updateSelectedZone = (patch: Partial<MapZone>, recordUndo = false) => {
    if (!selectedZone) return;
    if (recordUndo) pushUndo(zones);
    const updated = zones.map((z) => {
      if (z.id !== selectedZone.id) return z;
      const merged = { ...z, ...patch };
      return merged.shape === 'wedge' ? merged : syncNormalizedFromRect(merged);
    });
    const finalZones =
      mirrorMode && !('label' in patch && Object.keys(patch).length === 1)
        ? syncMirroredCounterpart(updated, selectedZone.id)
        : updated;
    commitZones(finalZones);
  };

  const handleAddZone = (preset: 'block' | 'tribune' | 'foh' = 'block') => {
    pushUndo(zones);
    const rowOffset = (zones.length % 4) * 34;
    const baseY = Math.min(390, (stageStyle === 'center' ? 116 : 190) + rowOffset);
    const baseId = `custom-${Date.now()}`;

    if (preset === 'foh') {
      const foh = syncNormalizedFromRect({
        id: baseId,
        label: 'FOH',
        tier: 'utility',
        shape: 'rect',
        x: 266,
        y: Math.min(430, baseY + 120),
        w: 68,
        h: 44,
        lx: 300,
        ly: Math.min(430, baseY + 120) + 22,
        elevation: 0.6,
        structure: 'platform',
        isUtility: true,
        capacity: 0,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      });
      commitZones([...zones, foh]);
      setSelectedId(foh.id);
      setMode('builder');
      setBuilderTool('select');
      return;
    }

    const isTrib = preset === 'tribune';
    const w = isTrib ? 140 : 124;
    const h = isTrib ? 86 : 74;

    if (mirrorMode) {
      const leftX = 76;
      const pairId = `${baseId}-m`;
      const leftZone = syncNormalizedFromRect({
        id: baseId,
        mirrorPairId: pairId,
        label: `${isTrib ? 'TRIB' : 'VIP'} L`,
        tier: isTrib ? 'cat1' : 'vip',
        shape: 'rect',
        x: leftX,
        y: baseY,
        w,
        h,
        lx: leftX + w / 2,
        ly: baseY + h / 2,
        elevation: isTrib ? 3.2 : 0.4,
        structure: isTrib ? 'tribune' : 'platform',
        capacity: isTrib ? 350 : 200,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      });
      const rightZone = buildMirroredRectOrPoly(leftZone, pairId);
      commitZones([...zones, leftZone, rightZone]);
      setSelectedId(leftZone.id);
      toast.success(
        isId
          ? `Pasangan simetris ${leftZone.label} ↔ ${rightZone.label} ditambahkan!`
          : `Symmetric pair ${leftZone.label} ↔ ${rightZone.label} added!`,
      );
    } else {
      const newZone = syncNormalizedFromRect({
        id: baseId,
        label: `ZONE ${zones.length + 1}`,
        tier: isTrib ? 'cat1' : 'vip',
        shape: 'rect',
        x: (VIEW_W - w) / 2,
        y: baseY,
        w,
        h,
        lx: VIEW_W / 2,
        ly: baseY + h / 2,
        elevation: isTrib ? 3.2 : 0.6,
        structure: isTrib ? 'tribune' : 'platform',
        capacity: isTrib ? 350 : 250,
        nx: 0,
        nz: 0,
        nw: 0,
        nd: 0,
      });
      commitZones([...zones, newZone]);
      setSelectedId(newZone.id);
      toast.success(isId ? `Zona ${newZone.label} ditambahkan!` : `${newZone.label} added!`);
    }
    setMode('builder');
    setBuilderTool('select');
  };

  const handleMirrorSelected = () => {
    if (!selectedZone) return;
    if (selectedZone.mirrorPairId && zones.some((z) => z.id === selectedZone.mirrorPairId)) {
      pushUndo(zones);
      const next = zones.map((z) =>
        z.id === selectedZone.id || z.id === selectedZone.mirrorPairId
          ? { ...z, mirrorPairId: undefined }
          : z,
      );
      commitZones(next);
      toast.info(isId ? 'Link mirror dilepas — kedua sisi kini bisa diedit terpisah.' : 'Mirror link detached.');
      return;
    }
    pushUndo(zones);
    const pairId = `${selectedZone.id}-m-${Date.now().toString(36).slice(-3)}`;
    const mirrorObj = buildMirroredRectOrPoly(selectedZone, pairId);
    const updated = zones.map((z) =>
      z.id === selectedZone.id ? { ...z, mirrorPairId: pairId } : z,
    );
    commitZones([...updated, mirrorObj]);
    setMirrorMode(true);
    toast.success(
      isId
        ? `Objek mirror ${mirrorObj.label} dibuat & otomatis tersinkron!`
        : `Mirrored ${mirrorObj.label} created & synced!`,
    );
  };

  const handleCenterSelected = () => {
    if (!selectedZone || selectedZone.shape === 'wedge') return;
    pushUndo(zones);
    if (selectedZone.shape === 'polygon' && selectedZone.points) {
      const b = polygonBounds(selectedZone.points);
      const dx = VIEW_W / 2 - b.cx;
      const centeredPts: Array<[number, number]> = selectedZone.points.map(([px, py]) => [px + dx, py]);
      commitZones(
        zones.map((z) =>
          z.id === selectedZone.id
            ? syncNormalizedFromRect({ ...z, mirrorPairId: undefined, points: centeredPts })
            : z.id === selectedZone.mirrorPairId
              ? { ...z, mirrorPairId: undefined }
              : z,
        ),
      );
      return;
    }
    const cx = Math.round((VIEW_W - selectedZone.w) / 2);
    commitZones(
      zones.map((z) =>
        z.id === selectedZone.id
          ? syncNormalizedFromRect({ ...z, mirrorPairId: undefined, x: cx, pathD: undefined, shape: 'rect' })
          : z.id === selectedZone.mirrorPairId
            ? { ...z, mirrorPairId: undefined }
            : z,
      ),
    );
  };

  const handleClearCanvas = () => {
    if (zones.length === 0 && propItems.length === 0) return;
    pushUndo(zones, propItems);
    commitZones([]);
    commitProps([]);
    setSelectedId('');
    setSelectedPropId('');
    setPenPoints([]);
    toast.info(isId ? 'Kanvas dikosongkan ke 0 objek.' : 'Canvas cleared to 0 objects.');
  };

  // --- 3D Event Asset Library Prop CRUD + Drag & Drop + Resize ---
  const handleAddProp = (item: EventPropLibraryItem, dropCoords?: [number, number]) => {
    pushUndo(zones, propItems);
    const dims = propPixelsFromMeters(item.defaultWidthM, item.defaultDepthM);
    const defaultY =
      item.category === 'music' && stageStyle !== 'center'
        ? 68
        : Math.min(430, 180 + (propItems.length % 5) * 44);
    const rawX = dropCoords ? dropCoords[0] - dims.w / 2 : (VIEW_W - dims.w) / 2;
    const rawY = dropCoords ? dropCoords[1] - dims.h / 2 : defaultY - dims.h / 2;
    const x = Math.max(12, Math.min(VIEW_W - dims.w - 12, Math.round(rawX)));
    const y = Math.max(16, Math.min(VIEW_H - dims.h - 16, Math.round(rawY)));
    const baseId = `prop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

    const mainProp: EventPropPlacement = {
      id: baseId,
      assetId: item.id,
      label: isId ? item.nameId : item.nameEn,
      category: item.category,
      x,
      y,
      w: dims.w,
      h: dims.h,
      widthMeters: item.defaultWidthM,
      depthMeters: item.defaultDepthM,
      heightScale: item.defaultHeightScale ?? 1,
      rotY: 0,
      accentColor: item.accentColor,
      modelUrl: item.modelUrl,
    };

    const offCenter = Math.abs(x + dims.w / 2 - VIEW_W / 2) > 22;
    if (mirrorMode && offCenter) {
      const mirrorId = `${baseId}-m`;
      const mirrorX = Math.max(12, Math.min(VIEW_W - dims.w - 12, VIEW_W - (x + dims.w)));
      const linkedMain: EventPropPlacement = { ...mainProp, mirrorPairId: mirrorId };
      const linkedMirror: EventPropPlacement = {
        ...mainProp,
        id: mirrorId,
        x: mirrorX,
        rotY: -mainProp.rotY,
        mirrorPairId: baseId,
      };
      commitProps([...propItems, linkedMain, linkedMirror]);
      setSelectedPropId(linkedMain.id);
      toast.success(
        isId
          ? `${mainProp.label} + pasangan mirror ditambahkan ke 3D!`
          : `Added symmetric pair for ${mainProp.label}!`,
      );
    } else {
      commitProps([...propItems, mainProp]);
      setSelectedPropId(mainProp.id);
      toast.success(
        isId
          ? `${mainProp.label} ditambahkan ke kanvas & 3D!`
          : `${mainProp.label} added to canvas & 3D!`,
      );
    }
    setBuilderTool('select');
  };

  const handleAddExternalGlbProp = () => {
    const cleanUrl = glbUrlInput.trim();
    if (!/^https?:\/\/.+/i.test(cleanUrl)) {
      toast.error(
        isId
          ? 'Masukkan URL model 3D (.glb/.gltf) yang valid (http/https).'
          : 'Enter a valid http/https .glb/.gltf model URL.',
      );
      return;
    }
    const labelMatch = cleanUrl.split('/').pop()?.replace(/\.(glb|gltf).*$/i, '') || 'External 3D';
    const customItem: EventPropLibraryItem = {
      id: 'expo-booth-3x3',
      nameEn: labelMatch.slice(0, 18),
      nameId: labelMatch.slice(0, 18),
      descriptionId: 'Model 3D eksternal (.glb) via URL API',
      descriptionEn: 'External .glb 3D model via URL API',
      category: 'stage',
      defaultWidthM: 3.5,
      defaultDepthM: 3.5,
      defaultHeightScale: 1,
      accentColor: '#A855F7',
      tags: ['glb', 'external', 'api'],
      modelUrl: cleanUrl,
      source: 'api-glb',
    };
    handleAddProp(customItem);
    setGlbUrlInput('');
  };

  const updateSelectedProp = (patch: Partial<EventPropPlacement>, recordUndo = false) => {
    if (!selectedProp) return;
    if (recordUndo) pushUndo(zones, propItems);
    const updated = propItems.map((p) => {
      if (p.id !== selectedProp.id) return p;
      const merged = { ...p, ...patch };
      if ('widthMeters' in patch || 'depthMeters' in patch) {
        const dims = propPixelsFromMeters(merged.widthMeters, merged.depthMeters);
        merged.w = dims.w;
        merged.h = dims.h;
      }
      return merged;
    });
    const finalProps =
      mirrorMode && !('label' in patch && Object.keys(patch).length === 1)
        ? syncMirroredPropCounterpart(updated, selectedProp.id)
        : updated;
    commitProps(finalProps);
  };

  const handleMirrorSelectedProp = () => {
    if (!selectedProp) return;
    if (selectedProp.mirrorPairId && propItems.some((p) => p.id === selectedProp.mirrorPairId)) {
      pushUndo(zones, propItems);
      commitProps(
        propItems.map((p) =>
          p.id === selectedProp.id || p.id === selectedProp.mirrorPairId
            ? { ...p, mirrorPairId: undefined }
            : p,
        ),
      );
      toast.info(isId ? 'Link mirror prop dilepas.' : 'Prop mirror unlinked.');
      return;
    }
    pushUndo(zones, propItems);
    const pairId = `${selectedProp.id}-m`;
    const mx = Math.max(12, Math.min(VIEW_W - selectedProp.w - 12, VIEW_W - (selectedProp.x + selectedProp.w)));
    const mirrorCopy: EventPropPlacement = {
      ...selectedProp,
      id: pairId,
      x: mx,
      rotY: -selectedProp.rotY,
      mirrorPairId: selectedProp.id,
    };
    const next = propItems.map((p) =>
      p.id === selectedProp.id ? { ...p, mirrorPairId: pairId } : p,
    );
    commitProps([...next, mirrorCopy]);
    setMirrorMode(true);
    toast.success(isId ? 'Objek prop dimirror simetris kiri↔kanan!' : 'Prop mirrored symmetrically!');
  };

  const handleDuplicateProp = () => {
    if (!selectedProp) return;
    pushUndo(zones, propItems);
    const copy: EventPropPlacement = {
      ...selectedProp,
      id: `prop-${Date.now().toString(36)}`,
      mirrorPairId: undefined,
      x: Math.min(VIEW_W - selectedProp.w - 12, selectedProp.x + 22),
      y: Math.min(VIEW_H - selectedProp.h - 12, selectedProp.y + 22),
    };
    commitProps([...propItems, copy]);
    setSelectedPropId(copy.id);
  };

  const handleDeleteProp = () => {
    if (!selectedProp) return;
    pushUndo(zones, propItems);
    const removeIds = new Set([selectedProp.id]);
    if (mirrorMode && selectedProp.mirrorPairId) {
      removeIds.add(selectedProp.mirrorPairId);
    }
    const next = propItems
      .filter((p) => !removeIds.has(p.id))
      .map((p) => (p.mirrorPairId && removeIds.has(p.mirrorPairId) ? { ...p, mirrorPairId: undefined } : p));
    commitProps(next);
    setSelectedPropId(next[0]?.id ?? '');
    toast.success(isId ? `${selectedProp.label} dihapus.` : `Deleted ${selectedProp.label}.`);
  };

  const handleDuplicateZone = () => {
    if (!selectedZone) return;
    pushUndo(zones);
    const isPoly = selectedZone.shape === 'polygon' && selectedZone.points;
    const copy: MapZone = syncNormalizedFromRect({
      ...selectedZone,
      id: `dup-${Date.now()}`,
      mirrorPairId: undefined,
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
    if (!selectedZone) return;
    pushUndo(zones);
    const removeIds = new Set([selectedZone.id]);
    if (mirrorMode && selectedZone.mirrorPairId) {
      removeIds.add(selectedZone.mirrorPairId);
    }
    const next = zones
      .filter((z) => !removeIds.has(z.id))
      .map((z) => (z.mirrorPairId && removeIds.has(z.mirrorPairId) ? { ...z, mirrorPairId: undefined } : z));
    commitZones(next);
    setSelectedId(next[0]?.id ?? '');
    toast.success(
      isId
        ? removeIds.size > 1
          ? `Pasangan simetris ${selectedZone.label} dihapus.`
          : `Zona ${selectedZone.label} dihapus.`
        : `Deleted ${selectedZone.label}.`,
    );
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

  const handleCanvasDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (mode !== 'builder' || !organizer) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleCanvasDrop = (e: DragEvent<HTMLDivElement>) => {
    if (mode !== 'builder' || !organizer) return;
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-tixfly-prop');
    if (!raw) return;
    try {
      const item = JSON.parse(raw) as EventPropLibraryItem;
      const coords = getSvgCoords(e.clientX, e.clientY) ?? [VIEW_W / 2, VIEW_H / 2];
      handleAddProp(item, coords);
    } catch {
      // Ignore invalid drag payload
    }
  };

  const handleSvgClickCanvas = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (mode !== 'builder' || builderTool !== 'pen') return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;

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
    if (mode === 'builder' && builderTool === 'pen') return;
    e.stopPropagation();
    setSelectedPropId('');
    setSelectedId(zone.id);
    if (mode !== 'builder') return;
    // Preset venue curved wedges stay locked; custom Tribune Builder wedges can be dragged smoothly
    if (zone.shape === 'wedge' && !zone.tribuneMeta) return;

    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    dragRef.current = {
      type: 'zone',
      zoneId: zone.id,
      startPx: coords[0],
      startPy: coords[1],
      origX: zone.x,
      origY: zone.y,
      origCx: zone.tribuneMeta?.cx,
      origCy: zone.tribuneMeta?.cy,
      origPoints: zone.points ? zone.points.map(([px, py]) => [px, py]) : undefined,
      origZones: zones,
      origProps: propItems,
      moved: false,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handleZoneResizePointerDown = (e: PointerEvent<SVGCircleElement>, zone: MapZone) => {
    if (mode !== 'builder' || builderTool !== 'select' || zone.shape === 'wedge' || zone.shape === 'polygon') return;
    e.stopPropagation();
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    dragRef.current = {
      type: 'resize-zone',
      zoneId: zone.id,
      startPx: coords[0],
      startPy: coords[1],
      origW: zone.w,
      origH: zone.h,
      origZones: zones,
      origProps: propItems,
      moved: false,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handlePropPointerDown = (e: PointerEvent<SVGGElement>, prop: EventPropPlacement) => {
    if (mode === 'builder' && builderTool === 'pen') return;
    e.stopPropagation();
    setSelectedPropId(prop.id);
    if (mode !== 'builder') return;
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    dragRef.current = {
      type: 'prop',
      propId: prop.id,
      startPx: coords[0],
      startPy: coords[1],
      origX: prop.x,
      origY: prop.y,
      origZones: zones,
      origProps: propItems,
      moved: false,
    };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };

  const handlePropResizePointerDown = (e: PointerEvent<SVGCircleElement>, prop: EventPropPlacement) => {
    if (mode !== 'builder' || builderTool !== 'select') return;
    e.stopPropagation();
    const coords = getSvgCoords(e.clientX, e.clientY);
    if (!coords) return;
    dragRef.current = {
      type: 'resize-prop',
      propId: prop.id,
      startPx: coords[0],
      startPy: coords[1],
      origW: prop.w,
      origH: prop.h,
      origZones: zones,
      origProps: propItems,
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

    if (drag.type === 'prop') {
      setPropItems((prev) => {
        const updated = prev.map((p) => {
          if (p.id !== drag.propId) return p;
          return {
            ...p,
            x: Math.max(12, Math.min(VIEW_W - p.w - 12, drag.origX + dx)),
            y: Math.max(12, Math.min(VIEW_H - p.h - 12, drag.origY + dy)),
          };
        });
        return mirrorMode ? syncMirroredPropCounterpart(updated, drag.propId) : updated;
      });
      return;
    }

    if (drag.type === 'resize-prop') {
      setPropItems((prev) => {
        const updated = prev.map((p) => {
          if (p.id !== drag.propId) return p;
          const nextW = Math.max(18, Math.min(240, drag.origW + dx));
          const nextH = Math.max(18, Math.min(240, drag.origH + dy));
          return {
            ...p,
            w: nextW,
            h: nextH,
            widthMeters: Number((nextW / PX_PER_METER).toFixed(2)),
            depthMeters: Number((nextH / PX_PER_METER).toFixed(2)),
          };
        });
        return mirrorMode ? syncMirroredPropCounterpart(updated, drag.propId) : updated;
      });
      return;
    }

    if (drag.type === 'resize-zone') {
      setZones((prev) => {
        const updated = prev.map((z) => {
          if (z.id !== drag.zoneId) return z;
          const nextW = Math.max(40, Math.min(460, drag.origW + dx));
          const nextH = Math.max(32, Math.min(320, drag.origH + dy));
          return syncNormalizedFromRect({
            ...z,
            w: nextW,
            h: nextH,
            pathD: undefined,
            shape: 'rect',
          });
        });
        return mirrorMode ? syncMirroredCounterpart(updated, drag.zoneId) : updated;
      });
      return;
    }

    setZones((prev) => {
      const updated = prev.map((z) => {
        if (z.id !== drag.zoneId) return z;
        if (
          z.shape === 'wedge' &&
          z.tribuneMeta &&
          drag.origCx !== undefined &&
          drag.origCy !== undefined
        ) {
          const m = z.tribuneMeta;
          const nextCx = drag.origCx + dx;
          const nextCy = drag.origCy + dy;
          const midDeg = ((m.startDeg ?? 180) + (m.endDeg ?? 180)) * 0.5;
          const midR = ((m.rInner ?? 150) + (m.rOuter ?? 210)) * 0.5;
          const labelPos = polarToCart(nextCx, nextCy, midR, midDeg);
          return {
            ...z,
            x: drag.origX + dx,
            y: drag.origY + dy,
            lx: labelPos.x,
            ly: labelPos.y,
            nx: Math.max(-0.9, Math.min(0.9, (labelPos.x / VIEW_W - 0.5) * 1.85)),
            nz: Math.max(-0.75, Math.min(0.9, (labelPos.y / VIEW_H - 0.48) * 1.78)),
            pathD: makeTribuneWedgePath(
              nextCx,
              nextCy,
              m.rInner ?? 150,
              m.rOuter ?? 210,
              m.startDeg ?? 120,
              m.endDeg ?? 240,
            ),
            tribuneMeta: {
              ...m,
              cx: nextCx,
              cy: nextCy,
            },
          };
        }
        if (z.shape === 'polygon' && drag.origPoints) {
          const shifted: Array<[number, number]> = drag.origPoints.map(([px, py]) => [
            Math.max(12, Math.min(VIEW_W - 12, px + dx)),
            Math.max(12, Math.min(VIEW_H - 12, py + dy)),
          ]);
          return syncNormalizedFromRect({ ...z, points: shifted });
        }
        const nx = Math.max(12, Math.min(VIEW_W - z.w - 12, drag.origX + dx));
        const ny = Math.max(48, Math.min(VIEW_H - z.h - 12, drag.origY + dy));
        return syncNormalizedFromRect({
          ...z,
          x: nx,
          y: ny,
          pathD: undefined,
          shape: 'rect',
        });
      });
      return mirrorMode ? syncMirroredCounterpart(updated, drag.zoneId) : updated;
    });
  };

  const handleSvgPointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.moved) {
      pushUndo(drag.origZones, drag.origProps);
      if (drag.type === 'prop' || drag.type === 'resize-prop') {
        setPropItems((current) => {
          setPropItems3D(current);
          return current;
        });
      } else {
        setZones((current) => {
          setZones3D(current);
          return current;
        });
      }
    }
  };

  const handleUploadSvg = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = String(reader.result ?? '');
      // Support importing portable .json layout files as well as .svg
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsedJson = JSON.parse(rawText) as { stageStyle?: StageLayoutStyle; zones?: MapZone[] };
          if (!Array.isArray(parsedJson.zones)) throw new Error('Invalid layout JSON');
          pushUndo(zones);
          setVenue('custom-svg');
          if (parsedJson.stageStyle) setStageStyle(parsedJson.stageStyle);
          setCustomSvgName(file.name);
          commitZones(parsedJson.zones);
          setSelectedId(parsedJson.zones[0]?.id ?? '');
          setMode('builder');
          toast.success(
            isId
              ? `${parsedJson.zones.length} zona JSON dimuat ke Layout Builder!`
              : `Loaded ${parsedJson.zones.length} JSON zones into Layout Builder!`,
          );
          return;
        } catch {
          toast.error(isId ? 'File JSON layout tidak valid.' : 'Invalid layout JSON file.');
          return;
        }
      }

      const { zones: parsed, detectedStageStyle } = parseSvgToZones(rawText);
      if (parsed.length === 0) {
        toast.error(
          isId
            ? 'SVG belum berisi bentuk zona (<rect>, <polygon>, <path>, atau <circle>). Coba export contoh SVG dari builder dulu.'
            : 'No readable zone shapes (<rect>, <polygon>, <path>, or <circle>) found in SVG.',
        );
        return;
      }
      pushUndo(zones);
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
      propItems,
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
    commitProps(proj.propItems ?? []);
    setSelectedId(proj.zones[0]?.id ?? '');
    setSelectedPropId('');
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
    const content = exportZonesToSvg(venue, zones, stageStyle, propItems);
    const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tixfly-${venue}-${stageStyle}-layout.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(
      isId
        ? 'Layout SVG transparan (lengkap dengan label) berhasil diexport!'
        : 'Exported full transparent venue layout SVG with labels!',
    );
  };

  const handleExportJson = () => {
    const payload = {
      name: embedLayoutName.trim() || `TixFly ${venue} (${stageStyle})`,
      venue,
      stageStyle,
      totalCapacity,
      zones,
      propItems,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tixfly-${venue}-${stageStyle}-layout.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(isId ? 'Layout JSON berhasil diexport!' : 'Exported layout JSON!');
  };

  const buildCurrentEmbedPayload = (): EmbeddedEventSeatmap => ({
    id: `seatmap-${Date.now().toString(36)}`,
    name:
      embedLayoutName.trim() ||
      (venue === 'custom-svg'
        ? `Custom Layout (${zones.length} Zona)`
        : `${venue.toUpperCase()} Layout`),
    venue,
    stageStyle,
    zones,
    propItems,
    totalCapacity,
    updatedAt: Date.now(),
  });

  const myEvents = useMemo(() => {
    const currentOrg = organizer ?? getCurrentOrganizer();
    if (!currentOrg) return [];
    const orgEmail = currentOrg.email.toLowerCase();
    return availableEvents.filter((evt) => evt.organizerEmail.toLowerCase() === orgEmail);
  }, [availableEvents, organizer]);

  const handleOpenEmbedModal = () => {
    requireBuilderAuth(() => {
      if (zones.length === 0) {
        toast.error(
          isId
            ? 'Tambahkan minimal 1 zona penonton dulu sebelum embed ke event.'
            : 'Add at least 1 audience zone before embedding to an event.',
        );
        return;
      }
      const latest = loadEvents();
      setAvailableEvents(latest);
      const currentOrg = organizer ?? getCurrentOrganizer();
      const orgEvents = currentOrg
        ? latest.filter(
            (evt) => evt.organizerEmail.toLowerCase() === currentOrg.email.toLowerCase(),
          )
        : [];
      setSelectedEmbedEventId((prev) =>
        orgEvents.some((e) => e.id === prev) ? prev : orgEvents[0]?.id ?? '',
      );
      setEmbedLayoutName(
        (prev) => prev || `Custom Layout (${totalCapacity.toLocaleString('id-ID')} Kursi)`,
      );
      setShowEmbedModal(true);
    });
  };

  const handleEmbedCreateNewEvent = () => {
    const payload = buildCurrentEmbedPayload();
    saveEventEmbedDraft(payload);
    setShowEmbedModal(false);
    toast.success(
      isId
        ? 'Layout disiapkan! Lanjutkan isi detail event di popup.'
        : 'Layout attached! Complete your event details in the popup.',
    );
    openCreateEventModal({ seatmap: true });
  };

  const handleEmbedToExistingEvent = (evt: EventItem) => {
    const payload = buildCurrentEmbedPayload();
    const tierSummary = buildTierSummaryFromZones(zones);
    const updatedEvents = loadEvents().map((item) => {
      if (item.id !== evt.id) return item;
      const syncedTickets =
        syncTiersOnEmbed && tierSummary.length > 0
          ? tierSummary.map((t, idx) => ({
              id: `${item.id}-sm-${idx + 1}`,
              name: t.name,
              description: `Seated / Zone access (${t.zoneCount} zona · ${t.quota.toLocaleString('id-ID')} kursi).`,
              price: t.price,
              quota: t.quota,
              sold: 0,
              salesStart: item.tickets[0]?.salesStart ?? new Date().toISOString().slice(0, 10),
              salesEnd: item.date,
            }))
          : item.tickets;
      const nextStarting =
        syncedTickets.length > 0 ? Math.min(...syncedTickets.map((t) => t.price)) : item.startingPrice;
      const nextAddons = item.activatedAddons.includes('seatmap')
        ? item.activatedAddons
        : [...item.activatedAddons, 'seatmap'];
      return {
        ...item,
        tickets: syncedTickets,
        startingPrice: nextStarting,
        activatedAddons: nextAddons,
        seatmapLayout: payload,
      };
    });
    saveEvents(updatedEvents);
    setAvailableEvents(updatedEvents);
    setShowEmbedModal(false);
    toast.success(
      isId
        ? `Layout (${totalCapacity.toLocaleString('id-ID')} kursi) berhasil di-embed ke "${evt.title}"!`
        : `Embedded layout into "${evt.title}"!`,
      {
        action: {
          label: isId ? 'Buka Event' : 'View Event',
          onClick: () => navigate(`/events/${evt.slug}`),
        },
      },
    );
  };

  const activeTierMeta = selectedZone ? TIER_COLORS[selectedZone.tier] : TIER_COLORS.utility;
  const tierSummaryList = useMemo(() => buildTierSummaryFromZones(zones), [zones]);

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

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface2 p-1">
              <button
                type="button"
                onClick={handleBackToPreviewMode}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  mode === 'preview' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Cek POV' : 'Preview POV'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenBuilderMode}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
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
              accept=".svg,image/svg+xml,.json,application/json"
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
            <PillActionDropdown
              label="Import / Export"
              ariaLabel="Import or export seatmap layout"
              icon={
                organizer ? (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                )
              }
              items={[
                {
                  id: 'import-svg',
                  section: 'Import',
                  label: 'Import SVG / JSON',
                  icon: <Upload className="h-3.5 w-3.5" />,
                  onSelect: () => requireBuilderAuth(() => svgUploadRef.current?.click()),
                },
                {
                  id: 'import-glb',
                  section: 'Import',
                  label: 'Import 3D (.glb)',
                  icon: <Box className="h-3.5 w-3.5" />,
                  onSelect: () => requireBuilderAuth(() => glbUploadRef.current?.click()),
                },
                {
                  id: 'export-svg',
                  section: 'Export',
                  label: 'Export SVG',
                  icon: <Download className="h-3.5 w-3.5" />,
                  onSelect: () => requireBuilderAuth(handleExportSvg),
                },
                {
                  id: 'export-json',
                  section: 'Export',
                  label: 'Export JSON',
                  icon: <FileJson className="h-3.5 w-3.5" />,
                  onSelect: () => requireBuilderAuth(handleExportJson),
                },
              ]}
            />
            <button
              type="button"
              onClick={handleOpenEmbedModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-xs font-extrabold text-black transition-transform hover:scale-[1.02]"
            >
              {organizer ? (
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isId ? 'Embed ke Event' : 'Embed to Event'}</span>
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
              {organizer ? (
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              )}
              <span>
                {isId ? 'Simpan Lokal' : 'Local Saves'} ({savedProjects.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchVenue('istora')}
              aria-label="Reset venue"
              title={isId ? 'Kembali ke Preset Istora' : 'Back to Istora Preset'}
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
          <div className="flex flex-wrap items-center gap-2.5">
            {venue === 'custom-svg' && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-lime/60 bg-lime/15 px-3.5 text-xs font-extrabold text-[#2D6A00] dark:text-lime">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Canvas Custom (Mulai dari 0)' : 'Custom Canvas (From Scratch)'}</span>
              </span>
            )}
            {VENUE_TABS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => handleSwitchVenue(v.id)}
                className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 text-xs font-bold transition-all ${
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
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-lime/50 bg-lime/15 px-3.5 text-xs font-bold text-[#2D6A00] dark:text-lime">
                File: {customSvgName}
              </span>
            )}
            {customGlbName && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 px-3.5 text-xs font-bold text-brand dark:text-lime">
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
            {(venue === 'balai-sarbini'
              ? ([{ id: 'standard', label: 'Full Auditorium' }] as const)
              : venue === 'ice-bsd'
                ? ([{ id: 'standard', label: 'Conference & Expo' }] as const)
                : venue === 'istora'
                  ? ([
                      {
                        id: 'center',
                        label: isId ? 'Full 360° (Panggung Tengah)' : 'Full 360° (Center Stage)',
                      },
                      {
                        id: 'standard',
                        label: isId ? 'Setengah (Panggung Biasa)' : 'Half Arena (End Stage)',
                      },
                      {
                        id: 'catwalk',
                        label: isId ? 'Setengah + Catwalk' : 'Half + Catwalk',
                      },
                    ] as const)
                  : venue === 'custom-svg' || mode === 'builder'
                    ? BUILDER_STAGE_OPTIONS.map((o) => ({
                        id: o.id,
                        label: isId ? o.labelId : o.labelEn,
                      }))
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
                className={`h-9 rounded-full px-3.5 text-xs font-bold transition-colors ${
                  stageStyle === opt.id
                    ? 'bg-lime text-black'
                    : 'border border-border bg-surface2 text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {venue === 'istora' && (
              <button
                type="button"
                onClick={handleToggleCourtSeating}
                className={`h-9 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                  courtSeating
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                    : 'border-border bg-surface2 text-muted hover:text-ink'
                }`}
              >
                {courtSeating
                  ? isId
                    ? '+ Kursi Lapangan: ON'
                    : '+ Court Seating: ON'
                  : isId
                    ? '+ Kursi Lapangan: OFF'
                    : '+ Court Seating: OFF'}
              </button>
            )}
          </div>
        </div>

        {/* Layout Builder Toolbar + Mirror Mode + Pen Tool Controls (Auth-Protected) */}
        {mode === 'builder' && organizer && (
          <div className="mt-4 space-y-3.5 rounded-2xl border border-brand/30 bg-soft-purple/40 p-4 sm:p-5 dark:bg-surface2/65">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Tool Switch: Select/Drag vs Pen Tool */}
                <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBuilderTool('select');
                      setPenPoints([]);
                      setPenCursor(null);
                    }}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                      builderTool === 'select' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Move className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Geser' : 'Select'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderTool('pen')}
                    className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                      builderTool === 'pen' ? 'bg-lime text-black' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pen Tool</span>
                  </button>
                </div>

                {/* Live Symmetry Mirror Toggle */}
                <button
                  type="button"
                  onClick={() => setMirrorMode((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                    mirrorMode
                      ? 'border-lime bg-lime text-black'
                      : 'border-border bg-surface text-muted hover:text-ink'
                  }`}
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{mirrorMode ? 'Mirror Simetris: ON' : 'Mirror Simetris: OFF'}</span>
                </button>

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
                      <span>Undo Titik</span>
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
                      onClick={() => handleAddZone('block')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Blok Zona' : 'Zone'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTribuneBuilder(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Tribune Builder' : 'Tribune'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddZone('foh')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>FOH</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPropLibrary((prev) => !prev)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                        showPropLibrary
                          ? 'border-brand bg-brand/15 text-brand dark:border-lime dark:text-lime'
                          : 'border-border bg-surface text-ink hover:border-brand/50'
                      }`}
                    >
                      <Store className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isId ? 'Library 3D Event' : '3D Library'} ({propItems.length})
                      </span>
                    </button>

                    {selectedZone && !selectedProp && (
                      <>
                        <button
                          type="button"
                          onClick={handleMirrorSelected}
                          disabled={selectedZone.shape === 'wedge' && !selectedZone.tribuneMeta}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-brand/50 disabled:opacity-40"
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {selectedZone.mirrorPairId
                              ? isId
                                ? 'Lepas Mirror'
                                : 'Unlink Mirror'
                              : isId
                                ? 'Mirror Kiri↔Kanan'
                                : 'Mirror ↔'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCenterSelected}
                          disabled={selectedZone.shape === 'wedge'}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-brand/50 disabled:opacity-40"
                        >
                          <span>{isId ? 'Rata Tengah' : 'Center X'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDuplicateZone}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-brand/50"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Duplikat' : 'Duplicate'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteZone}
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-500/30 bg-surface px-3 text-xs font-bold text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Hapus' : 'Delete'}</span>
                        </button>
                      </>
                    )}

                    <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-border bg-surface p-1">
                      <button
                        type="button"
                        disabled={history.undo.length === 0}
                        onClick={handleUndo}
                        title="Undo (Ctrl+Z)"
                        className="inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-bold text-ink transition-colors hover:bg-surface2 disabled:opacity-40"
                      >
                        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Undo</span>
                      </button>
                      <button
                        type="button"
                        disabled={history.redo.length === 0}
                        onClick={handleRedo}
                        title="Redo (Ctrl+Shift+Z)"
                        className="inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-bold text-ink transition-colors hover:bg-surface2 disabled:opacity-40"
                      >
                        <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Redo</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={zones.length === 0 && propItems.length === 0}
                      onClick={handleClearCanvas}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-muted hover:text-red-500 disabled:opacity-40"
                    >
                      <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Mulai 0' : 'Clear (0)'}</span>
                    </button>
                  </>
                )}
              </div>

              <span className="text-[11px] font-semibold text-muted">
                {builderTool === 'pen'
                  ? isId
                    ? 'Klik titik di denah · klik titik pertama / Enter / double-click untuk tutup'
                    : 'Click to place points · click first point / Enter / double-click to close'
                  : mirrorMode
                    ? isId
                      ? 'Mirror aktif: drag / resize 1 sisi, sisi sebelahnya otomatis ikut'
                      : 'Mirror ON: drag/resize one side to mirror automatically'
                    : isId
                      ? 'Drag objek / sudut kanan-bawah untuk resize · langsung sync ke 3D'
                      : 'Drag objects or bottom-right corner handle to resize live in 3D'}
              </span>
            </div>

            {/* API-Powered 3D Event Asset Library Drawer */}
            {showPropLibrary && builderTool === 'select' && (
              <div className="space-y-3.5 border-t border-border pt-3.5">
                <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    {PROP_CATEGORY_TABS.map((cat) => {
                      const active = libraryCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setLibraryCategory(cat.id)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                            active
                              ? 'bg-brand text-white dark:bg-lime dark:text-black'
                              : 'border border-border bg-surface text-muted hover:text-ink'
                          }`}
                        >
                          {cat.id !== 'all' && renderPropCategoryIcon(cat.id, 'h-3.5 w-3.5')}
                          <span>{isId ? cat.labelId : cat.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-0 flex-1 sm:w-52 sm:flex-none">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={libraryQuery}
                        onChange={(e) => setLibraryQuery(e.target.value.slice(0, 40))}
                        placeholder={isId ? 'Cari drum, booth, gate...' : 'Search music, booth...'}
                        className="h-9 w-full rounded-full border border-border bg-surface pr-3.5 pl-8.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </div>

                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
                      <div className="relative min-w-0 flex-1 sm:w-44 sm:flex-none">
                        <Globe
                          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                          aria-hidden="true"
                        />
                        <input
                          type="url"
                          value={glbUrlInput}
                          onChange={(e) => setGlbUrlInput(e.target.value)}
                          placeholder="https://.../model.glb"
                          className="h-9 w-full rounded-full border border-border bg-surface pr-3 pl-8.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddExternalGlbProp}
                        className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/60"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>.GLB URL</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                  {libraryLoading && libraryItems.length === 0 ? (
                    <span className="col-span-full py-2 text-xs text-muted">
                      {isId ? 'Memuat aset 3D dari API...' : 'Loading 3D assets from API...'}
                    </span>
                  ) : libraryItems.length === 0 ? (
                    <span className="col-span-full py-2 text-xs text-muted">
                      {isId ? 'Tidak ada objek cocok dengan pencarian.' : 'No matching 3D props found.'}
                    </span>
                  ) : (
                    libraryItems.map((item) => (
                      <button
                        key={`${item.id}-${item.modelUrl ?? 'proc'}`}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-tixfly-prop', JSON.stringify(item));
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() => handleAddProp(item)}
                        title={
                          isId
                            ? `Drag ke denah atau klik untuk tambah ${item.nameId}`
                            : `Drag onto canvas or click to add ${item.nameEn}`
                        }
                        className="group flex w-full min-w-0 cursor-grab items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-brand active:cursor-grabbing dark:hover:border-lime"
                      >
                        <span
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-black"
                          style={{ backgroundColor: PROP_CATEGORY_HEX[item.category] }}
                        >
                          {renderPropCategoryIcon(item.category, 'h-4 w-4')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-ink">
                            {isId ? item.nameId : item.nameEn}
                          </p>
                          <p className="truncate text-[11px] font-semibold tabular-nums text-muted">
                            {item.defaultWidthM}×{item.defaultDepthM}m · Drag / Click
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {builderTool === 'select' && selectedProp ? (
              <div className="space-y-3.5 border-t border-border pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-black"
                      style={{ backgroundColor: PROP_CATEGORY_HEX[selectedProp.category] }}
                    >
                      {renderPropCategoryIcon(selectedProp.category, 'h-3.5 w-3.5')}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-ink">
                      {isId ? 'Edit & Resize Objek 3D' : 'Edit & Resize 3D Prop'}
                    </span>
                    {selectedProp.mirrorPairId && mirrorMode && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-lime/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#2D6A00] dark:text-lime">
                        <FlipHorizontal2 className="h-3 w-3" aria-hidden="true" />
                        {isId ? 'Tersinkron Mirror' : 'Mirror Linked'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleMirrorSelectedProp}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/50"
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{selectedProp.mirrorPairId ? 'Unlink Mirror' : 'Mirror ↔'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicateProp}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-brand/50"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Duplikat' : 'Duplicate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteProp}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-500/30 bg-surface px-3.5 text-xs font-bold text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Hapus' : 'Delete'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                      {isId ? 'Nama Objek' : 'Prop Label'}
                    </span>
                    <input
                      type="text"
                      value={selectedProp.label}
                      onChange={(e) => updateSelectedProp({ label: e.target.value.slice(0, 20) })}
                      className="h-9 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-brand focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Lebar (m)' : 'Width (m)'}</span>
                      <span className="tabular-nums text-ink">{selectedProp.widthMeters.toFixed(1)} m</span>
                    </span>
                    <input
                      type="range"
                      min={0.8}
                      max={18}
                      step={0.2}
                      value={selectedProp.widthMeters}
                      onChange={(e) => updateSelectedProp({ widthMeters: Number(e.target.value) })}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Panjang (m)' : 'Depth (m)'}</span>
                      <span className="tabular-nums text-ink">{selectedProp.depthMeters.toFixed(1)} m</span>
                    </span>
                    <input
                      type="range"
                      min={0.8}
                      max={18}
                      step={0.2}
                      value={selectedProp.depthMeters}
                      onChange={(e) => updateSelectedProp({ depthMeters: Number(e.target.value) })}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Skala Tinggi' : 'Height Scale'}</span>
                      <span className="tabular-nums text-ink">{Math.round(selectedProp.heightScale * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.1}
                      value={selectedProp.heightScale}
                      onChange={(e) => updateSelectedProp({ heightScale: Number(e.target.value) })}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Rotasi' : 'Rotation'}</span>
                      <span className="tabular-nums text-ink">{selectedProp.rotY}°</span>
                    </span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={15}
                      value={selectedProp.rotY}
                      onChange={(e) => updateSelectedProp({ rotY: Number(e.target.value) })}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>
                </div>
              </div>
            ) : builderTool === 'select' && selectedZone ? (
              <div className="space-y-3.5 border-t border-border pt-3.5">
                {/* 3D Structure & Level Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      {isId ? 'Struktur 3D & Level Zona' : '3D Zone Structure & Level'}
                    </span>
                    {selectedZone.mirrorPairId && mirrorMode && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-lime/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#2D6A00] dark:text-lime">
                        <FlipHorizontal2 className="h-3 w-3" aria-hidden="true" />
                        {isId ? 'Tersinkron Mirror' : 'Mirror Linked'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {STRUCTURE_OPTIONS.map((opt) => {
                      const active = getEffectiveStructure(selectedZone) === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={selectedZone.shape === 'wedge'}
                          onClick={() =>
                            updateSelectedZone(
                              {
                                structure: opt.id,
                                elevation: opt.defaultElev,
                                isStanding: opt.id === 'flat',
                              },
                              true,
                            )
                          }
                          className={`h-9 rounded-full px-3.5 text-xs font-bold transition-colors disabled:opacity-40 ${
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

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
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
                          onClick={() => updateSelectedZone({ tier: t, isUtility: t === 'utility' }, true)}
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
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8]"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Lebar' : 'Width'}</span>
                      <span className="tabular-nums text-ink">{Math.round(selectedZone.w)}px</span>
                    </span>
                    <input
                      type="range"
                      min={40}
                      max={460}
                      step={4}
                      disabled={selectedZone.shape === 'polygon' || selectedZone.shape === 'wedge'}
                      value={selectedZone.w}
                      onChange={(e) =>
                        updateSelectedZone({ w: Number(e.target.value), pathD: undefined, shape: 'rect' })
                      }
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8] disabled:opacity-40"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Tinggi' : 'Height'}</span>
                      <span className="tabular-nums text-ink">{Math.round(selectedZone.h)}px</span>
                    </span>
                    <input
                      type="range"
                      min={32}
                      max={320}
                      step={4}
                      disabled={selectedZone.shape === 'polygon' || selectedZone.shape === 'wedge'}
                      value={selectedZone.h}
                      onChange={(e) =>
                        updateSelectedZone({ h: Number(e.target.value), pathD: undefined, shape: 'rect' })
                      }
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#6043E8] disabled:opacity-40"
                    />
                  </label>

                  <div>
                    <span className="mb-1 flex justify-between text-[10px] font-bold uppercase text-muted">
                      <span>{isId ? 'Kursi / Penonton' : 'Seats / Crowd'}</span>
                      <span className="tabular-nums text-ink">{selectedZone.capacity.toLocaleString('id-ID')}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={25000}
                        step={10}
                        disabled={selectedZone.isUtility}
                        value={selectedZone.capacity}
                        onChange={(e) =>
                          updateSelectedZone({
                            capacity: Math.max(0, Math.min(25000, Number(e.target.value) || 0)),
                          })
                        }
                        className="h-9 w-24 rounded-xl border border-border bg-surface px-2.5 text-xs font-extrabold tabular-nums text-ink focus:border-brand focus:outline-none disabled:opacity-40"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[100, 250, 500].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            disabled={selectedZone.isUtility}
                            onClick={() => updateSelectedZone({ capacity: preset }, true)}
                            className="h-9 rounded-xl border border-border bg-surface px-2.5 text-xs font-bold text-muted hover:border-brand hover:text-ink disabled:opacity-40"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              builderTool === 'select' && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">
                  <span>
                    {isId
                      ? 'Kanvas dimulai dari 0 objek (preset venue tetap aman). Pilih model panggung, tambah zona, atau drag & drop aset 3D (musik, booth, gate, meja) ke denah.'
                      : 'Starting with a clean 0-object canvas (venue presets stay safe). Add zones, use Pen Tool, or drag & drop 3D event assets onto the canvas.'}
                  </span>
                </div>
              )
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
            <div
              onDragOver={handleCanvasDragOver}
              onDrop={handleCanvasDrop}
              className="flex flex-col justify-between rounded-[22px] border border-border bg-[#0C0B16] p-4"
            >
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-white/80">
                <span className="font-bold">
                  {mode === 'builder'
                    ? builderTool === 'pen'
                      ? isId
                        ? 'Pen Tool aktif — klik titik-titik untuk menggambar zona poligon'
                        : 'Pen Tool active — click points to draw a custom zone polygon'
                      : isId
                        ? 'Drag zona/aset 3D atau tarik sudut kanan-bawah untuk resize'
                        : 'Drag zones/props or pull corner handle to resize'
                    : isId
                      ? 'Klik blok zona untuk lihat POV 3D'
                      : 'Click any zone block to view 3D POV'}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-[#C6FF34]">
                  {zones.length} {isId ? 'zona' : 'zones'}
                  {propItems.length > 0 ? ` · ${propItems.length} 3D` : ''} ·{' '}
                  {totalCapacity.toLocaleString('id-ID')} {isId ? 'kursi' : 'seats'}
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

                {/* Vertical Center Mirror Symmetry Guide */}
                {mode === 'builder' && mirrorMode && (
                  <g style={{ pointerEvents: 'none' }}>
                    <line
                      x1={VIEW_W / 2}
                      y1={14}
                      x2={VIEW_W / 2}
                      y2={VIEW_H - 18}
                      stroke="#C6FF34"
                      strokeOpacity="0.32"
                      strokeWidth="1.25"
                      strokeDasharray="5 5"
                    />
                    <text
                      x={VIEW_W / 2}
                      y={VIEW_H - 6}
                      textAnchor="middle"
                      fill="rgba(198,255,52,0.55)"
                      fontSize="8"
                      fontWeight="800"
                      letterSpacing="1.4"
                    >
                      MIRROR AXIS
                    </text>
                  </g>
                )}

                {venue === 'balai-sarbini' && (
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

                {venue === 'ice-bsd' && (
                  <g style={{ pointerEvents: 'none' }}>
                    {/* Tapered Nusantara Hall Concourse Shell matching ICE BSD blueprint */}
                    <path
                      d="M 32,20 H 568 L 548,468 Q 300,528 52,468 Z"
                      fill="#090814"
                      stroke="rgba(124,58,237,0.48)"
                      strokeWidth="1.6"
                    />
                    {/* Central Divided Hall 3 / Hall 2 / Hall 1 Core */}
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
                    <line
                      x1={178}
                      y1={143}
                      x2={422}
                      y2={143}
                      stroke="rgba(255,255,255,0.16)"
                      strokeDasharray="5 4"
                    />
                    <line
                      x1={178}
                      y1={261}
                      x2={422}
                      y2={261}
                      stroke="rgba(255,255,255,0.16)"
                      strokeDasharray="5 4"
                    />
                    {/* Conference Stage Lime Strips inside Hall 1 & Hall 2 */}
                    <rect
                      x={398}
                      y={160}
                      width={12}
                      height={84}
                      rx={3}
                      fill="#1C163A"
                      stroke="#C6FF34"
                      strokeWidth="1.4"
                    />
                    <rect
                      x={398}
                      y={278}
                      width={12}
                      height={88}
                      rx={3}
                      fill="#1C163A"
                      stroke="#C6FF34"
                      strokeWidth="1.4"
                    />
                    {/* West & East Foyer Escalators */}
                    <g>
                      <rect
                        x={64}
                        y={386}
                        width={62}
                        height={36}
                        rx={5}
                        fill="#141129"
                        stroke="rgba(255,255,255,0.16)"
                      />
                      <line x1={74} y1={414} x2={116} y2={394} stroke="#94A3B8" strokeWidth="1.6" />
                      <text x={95} y={432} textAnchor="middle" fill="rgba(255,255,255,0.52)" fontSize="7" fontWeight="700">
                        ESCALATOR
                      </text>
                      <rect
                        x={474}
                        y={386}
                        width={62}
                        height={36}
                        rx={5}
                        fill="#141129"
                        stroke="rgba(255,255,255,0.16)"
                      />
                      <line x1={484} y1={394} x2={526} y2={414} stroke="#94A3B8" strokeWidth="1.6" />
                      <text x={505} y={432} textAnchor="middle" fill="rgba(255,255,255,0.52)" fontSize="7" fontWeight="700">
                        ESCALATOR
                      </text>
                    </g>
                    <text x={300} y={520} textAnchor="middle" fill="rgba(198,255,52,0.72)" fontSize="8" fontWeight="800" letterSpacing="1.4">
                      NUSANTARA HALL 1–3 · CONCOURSE FOYER
                    </text>
                  </g>
                )}

                {venue === 'istora' && (
                  <g>
                    {/* Dark Black Istora Court Outline (no text, exact 3D court proportions) */}
                    <rect
                      x={182}
                      y={111}
                      width={236}
                      height={318}
                      rx={8}
                      fill="#090814"
                      stroke="rgba(96,67,232,0.4)"
                      strokeWidth="1.5"
                    />
                    {stageStyle !== 'center' && (
                      <g style={{ pointerEvents: 'none' }}>
                        <path
                          d="M91,20 H509 V186 H418 V111 H182 V186 H91 Z"
                          fill="#121024"
                          fillOpacity="0.9"
                          stroke="rgba(255,255,255,0.14)"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={300}
                          y={68}
                          textAnchor="middle"
                          fill="rgba(255,255,255,0.42)"
                          fontSize="10"
                          fontWeight="800"
                          letterSpacing="1.6"
                        >
                          {isId ? 'BACKSTAGE · DITUTUP' : 'BACKSTAGE · CLOSED'}
                        </text>
                      </g>
                    )}
                  </g>
                )}

                {/* Main Concert Stage Shape (skipped on ICE BSD Expo preset which has Hall 1/2 stages) */}
                {venue !== 'ice-bsd' &&
                  (stageStyle === 'center' ? (
                    <g>
                      <rect
                        x={venue === 'istora' ? 264 : venue === 'custom-svg' ? 248 : 272}
                        y={venue === 'istora' ? 231 : venue === 'custom-svg' ? 220 : 184}
                        width={venue === 'istora' ? 72 : venue === 'custom-svg' ? 104 : 56}
                        height={venue === 'istora' ? 78 : venue === 'custom-svg' ? 100 : 172}
                        rx={10}
                        fill="#161428"
                        stroke="#C6FF34"
                        strokeWidth="2"
                      />
                      {venue === 'istora' || venue === 'custom-svg' ? (
                        <>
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
                        </>
                      ) : (
                        <text
                          x={300}
                          y={273}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="800"
                          letterSpacing="1.2"
                        >
                          STAGE 360°
                        </text>
                      )}
                    </g>
                  ) : (
                    <g>
                      <path
                        d={getStageSvgPath(stageStyle, venue)}
                        fill="#1B1734"
                        stroke="#C6FF34"
                        strokeOpacity="0.92"
                        strokeWidth="1.85"
                        strokeLinejoin="round"
                      />
                      <text
                        x={300}
                        y={
                          venue === 'istora'
                            ? 161
                            : venue === 'balai-sarbini'
                              ? 90
                              : stageStyle === 'dual-wing'
                                ? 68
                                : 76
                        }
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={venue === 'istora' ? '13' : '16'}
                        fontWeight="900"
                        letterSpacing="2.2"
                      >
                        STAGE
                      </text>
                    </g>
                  ))}

                {/* Empty Canvas Helper Hint */}
                {zones.length === 0 && propItems.length === 0 && (
                  <g style={{ pointerEvents: 'none' }}>
                    <rect
                      x={130}
                      y={stageStyle === 'center' ? 350 : 286}
                      width={340}
                      height={74}
                      rx={14}
                      fill="rgba(255,255,255,0.03)"
                      stroke="rgba(255,255,255,0.16)"
                      strokeDasharray="5 5"
                    />
                    <text
                      x={300}
                      y={stageStyle === 'center' ? 383 : 319}
                      textAnchor="middle"
                      fill="rgba(255,255,255,0.75)"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {isId ? 'Kanvas Kosong (0 Objek)' : 'Blank Canvas (0 Objects)'}
                    </text>
                    <text
                      x={300}
                      y={stageStyle === 'center' ? 403 : 339}
                      textAnchor="middle"
                      fill="rgba(198,255,52,0.85)"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {isId
                        ? 'Tambah zona atau drag aset 3D (musik, booth, meja) ke sini'
                        : 'Add zones or drag 3D event props onto the canvas'}
                    </text>
                  </g>
                )}

                {/* Solid Zone Shapes */}
                {zones.map((z) => {
                  const meta = TIER_COLORS[z.tier];
                  const isActive = !selectedProp && selectedZone ? z.id === selectedZone.id : false;
                  const path = z.pathD ?? makeRectPath(z.x, z.y, z.w, z.h, 8);
                  const availW = z.id.startsWith('ist-corner-') ? 82 : Math.max(24, z.w - 10);
                  const fitFontSize =
                    z.shape === 'wedge'
                      ? Math.max(7.2, Math.min(9.2, Math.floor(42 / Math.max(3, z.label.length * 0.56))))
                      : Math.max(7.5, Math.min(12, Math.floor(availW / Math.max(1, z.label.length * 0.65))));
                  const showSublabel = Boolean(z.sublabel && z.h >= 48 && availW >= 54 && fitFontSize >= 8.5);
                  const tm = z.tribuneMeta;
                  const stairRatios = tm ? getStairRatios(tm.stairCount, tm.stairPlacement) : [];
                  return (
                    <g
                      key={z.id}
                      onPointerDown={(e) => handleSvgPointerDown(e, z)}
                      className={
                        mode === 'builder' && builderTool === 'pen'
                          ? 'cursor-crosshair'
                          : mode === 'builder' && (z.shape !== 'wedge' || Boolean(z.tribuneMeta))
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
                        y={showSublabel ? z.ly - 3 : z.ly + 3.5}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize={fitFontSize}
                        fontWeight="800"
                        style={{ pointerEvents: 'none' }}
                      >
                        {z.label}
                      </text>
                      {showSublabel && (
                        <text
                          x={z.lx}
                          y={z.ly + 11}
                          textAnchor="middle"
                          fill="rgba(255,255,255,0.85)"
                          fontSize="8.5"
                          fontWeight="600"
                          style={{ pointerEvents: 'none' }}
                        >
                          {z.sublabel}
                        </text>
                      )}
                      {isActive && mode === 'builder' && builderTool === 'select' && z.shape !== 'wedge' && z.shape !== 'polygon' && (
                        <circle
                          cx={z.x + z.w}
                          cy={z.y + z.h}
                          r={6}
                          fill="#C6FF34"
                          stroke="#0C0B16"
                          strokeWidth="2"
                          onPointerDown={(e) => handleZoneResizePointerDown(e, z)}
                          className="cursor-nwse-resize"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Placed 3D Event Asset Library Props (Music, Booths, Gates, Furniture, Rigging) */}
                {propItems.map((p) => {
                  const isActive = p.id === selectedPropId;
                  const cx = p.x + p.w / 2;
                  const cy = p.y + p.h / 2;
                  const accent = PROP_CATEGORY_HEX[p.category];
                  return (
                    <g
                      key={p.id}
                      transform={`rotate(${-p.rotY} ${cx} ${cy})`}
                      onPointerDown={(e) => handlePropPointerDown(e, p)}
                      className={
                        mode === 'builder' && builderTool === 'select'
                          ? 'cursor-grab active:cursor-grabbing'
                          : 'cursor-pointer'
                      }
                    >
                      <rect
                        x={p.x}
                        y={p.y}
                        width={p.w}
                        height={p.h}
                        rx={5}
                        fill="#181330"
                        fillOpacity={0.92}
                        stroke={isActive ? '#C6FF34' : accent}
                        strokeWidth={isActive ? 2.4 : 1.4}
                      />
                      <line
                        x1={cx}
                        y1={p.y + 3}
                        x2={cx}
                        y2={p.y - 4}
                        stroke={isActive ? '#C6FF34' : accent}
                        strokeWidth="1.8"
                        style={{ pointerEvents: 'none' }}
                      />
                      {p.w >= 26 && p.h >= 22 && (
                        <text
                          x={cx}
                          y={cy + 3}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize={Math.max(6.5, Math.min(9.5, p.w / Math.max(4, p.label.length * 0.6)))}
                          fontWeight="800"
                          style={{ pointerEvents: 'none' }}
                        >
                          {p.label.slice(0, 12)}
                        </text>
                      )}
                      {isActive && mode === 'builder' && builderTool === 'select' && (
                        <circle
                          cx={p.x + p.w}
                          cy={p.y + p.h}
                          r={5.5}
                          fill="#C6FF34"
                          stroke="#0C0B16"
                          strokeWidth="2"
                          onPointerDown={(e) => handlePropResizePointerDown(e, p)}
                          className="cursor-nwse-resize"
                        />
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

              {/* Selected Zone / Prop Summary Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-white">
                {selectedProp ? (
                  <>
                    <div>
                      <p className="font-extrabold">{selectedProp.label}</p>
                      <p className="mt-0.5 text-[11px] text-white/65">
                        3D Library Asset · {selectedProp.widthMeters.toFixed(1)}×{selectedProp.depthMeters.toFixed(1)}m · {selectedProp.rotY}°
                      </p>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-[#C6FF34]">
                      {Math.round(selectedProp.heightScale * 100)}% H
                    </span>
                  </>
                ) : selectedZone ? (
                  <>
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
                        {selectedZone.capacity > 0
                          ? `· ${selectedZone.capacity.toLocaleString('id-ID')} ${isId ? 'kursi' : 'seats'}`
                          : ''}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums text-[#C6FF34]">
                      {selectedZone.isUtility ? 'FOH / Non-Sale' : formatIDR(activeTierMeta.price)}
                    </span>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="font-extrabold">
                        {isId ? 'Belum Ada Zona (0)' : 'No Zones Yet (0)'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/65">
                        {isId
                          ? 'Tambahkan zona atau drag aset 3D di atas untuk mulai merancang denah.'
                          : 'Add zones or drag 3D event assets above to build your layout.'}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-[#C6FF34]">
                      0 {isId ? 'kursi' : 'seats'}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Right: Memoized Ultra-Fast Live 3D Zone POV Viewer */}
          <Seatmap3DPovViewer
            venue={venue}
            stageStyle={stageStyle}
            zones={zones3D}
            propItems={propItems3D}
            selectedPropId={selectedPropId}
            selectedZone={selectedZone3D}
            courtSeating={courtSeating}
            customGlbBuffer={customGlbBuffer}
            customGlbName={customGlbName}
            expanded={expanded3D}
            onToggleExpand={handleToggleExpand}
            onSelectZone={(zoneId) => setSelectedId(zoneId)}
          />
        </div>
      </div>

      {/* Tribune Builder Questionnaire Modal */}
      {organizer && (
        <TribuneBuilderModal
          open={showTribuneBuilder}
          onClose={() => setShowTribuneBuilder(false)}
          stageStyle={stageStyle}
          venue={venue}
          mirrorMode={mirrorMode}
          existingCount={zones.length}
          onGenerate={(generated) => {
            pushUndo(zones);
            const nextZones = [...zones, ...generated];
            commitZones(nextZones);
            if (generated[0]) setSelectedId(generated[0].id);
            setMode('builder');
            setBuilderTool('select');
            toast.success(
              isId
                ? `${generated.length} zona tribun (${generated.reduce((s, z) => s + z.capacity, 0).toLocaleString('id-ID')} kursi) berhasil dibuat!`
                : `Generated ${generated.length} tribune zones!`,
            );
          }}
        />
      )}

      {/* Direct Embed to Event Modal (Auth-Protected & Filtered to User's Own Events) */}
      {showEmbedModal && organizer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl overflow-hidden rounded-[24px] border border-border bg-surface p-6 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#2D6A00] dark:text-lime">
                  <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Embed ke Event Akun Anda' : 'Embed to Your Events'}</span>
                </span>
                <h3 className="mt-2.5 text-xl font-extrabold text-ink">
                  {isId ? 'Pilih Event Tujuan untuk Seatmap Ini' : 'Select Target Event for This Seatmap'}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  {isId
                    ? `Masuk sebagai ${organizer.clientName} (${organizer.email}). Pilih salah satu event milik Anda atau buat event baru.`
                    : `Signed in as ${organizer.clientName} (${organizer.email}). Pick one of your events or create a new one.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                aria-label="Close embed modal"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface2 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-border bg-surface2/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="min-w-[200px] flex-1">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                      {isId ? 'Nama Layout' : 'Layout Name'}
                    </span>
                    <input
                      type="text"
                      value={embedLayoutName}
                      onChange={(e) => setEmbedLayoutName(e.target.value.slice(0, 48))}
                      placeholder="Contoh: Main Hall Concert Setup"
                      className="h-10 w-full rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink focus:border-brand focus:outline-none"
                    />
                  </label>
                  <div className="flex items-center gap-3 text-xs">
                    <div className="rounded-xl border border-border bg-surface px-3 py-2">
                      <p className="text-[10px] font-bold uppercase text-muted">
                        {isId ? 'Total Penonton' : 'Total Seats'}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 font-extrabold tabular-nums text-brand dark:text-lime">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {totalCapacity.toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-surface px-3 py-2">
                      <p className="text-[10px] font-bold uppercase text-muted">
                        {isId ? 'Zona' : 'Zones'}
                      </p>
                      <p className="mt-0.5 font-extrabold tabular-nums text-ink">{zones.length}</p>
                    </div>
                  </div>
                </div>

                {tierSummaryList.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                    {tierSummaryList.map((t) => (
                      <span
                        key={t.tier}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-bold text-ink"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: TIER_COLORS[t.tier].color }}
                        />
                        {t.name}: {t.quota.toLocaleString('id-ID')} {isId ? 'kursi' : 'seats'}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* User's Owned Events Selector (e.g., if user owns 2 events) */}
              <div className="rounded-2xl border border-border bg-surface2/35 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-ink">
                    {isId
                      ? `Event Milik Anda (${myEvents.length})`
                      : `Your Events (${myEvents.length})`}
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={syncTiersOnEmbed}
                      onChange={(e) => setSyncTiersOnEmbed(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[#6043E8]"
                    />
                    <span>{isId ? 'Sinkronkan kuota & tier tiket' : 'Sync ticket tiers & quotas'}</span>
                  </label>
                </div>

                {myEvents.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <PillDropdown
                        value={selectedEmbedEventId}
                        onChange={setSelectedEmbedEventId}
                        ariaLabel="Select target event"
                        size="sm"
                        variant="surface"
                        className="min-w-[230px] flex-1"
                        options={myEvents.map((ev) => ({
                          value: ev.id,
                          label: `${ev.title} (${ev.displayDate})`,
                        }))}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const target = myEvents.find((e) => e.id === selectedEmbedEventId) ?? myEvents[0];
                          if (target) handleEmbedToExistingEvent(target);
                        }}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Embed ke Event Terpilih' : 'Embed Selected Event'}</span>
                      </button>
                    </div>

                    <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                      {myEvents.map((evt) => {
                        const isPicked = evt.id === selectedEmbedEventId;
                        return (
                          <div
                            key={evt.id}
                            onClick={() => setSelectedEmbedEventId(evt.id)}
                            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                              isPicked
                                ? 'border-brand bg-brand/10 dark:border-lime dark:bg-lime/10'
                                : 'border-border bg-surface hover:border-brand/40'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-ink">{evt.title}</p>
                              <p className="truncate text-[11px] text-muted">
                                {evt.venue} · {evt.displayDate}
                                {evt.seatmapLayout ? ` · ✓ ${evt.seatmapLayout.name}` : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEmbedToExistingEvent(evt);
                              }}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-brand bg-brand/10 px-3.5 text-[11px] font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:border-lime dark:bg-lime/10 dark:text-lime dark:hover:bg-lime dark:hover:text-black"
                            >
                              <span>{isId ? 'Embed di Sini' : 'Embed Here'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-3 text-xs text-muted">
                    {isId
                      ? 'Akun ini belum memiliki event aktif. Klik "Buat Event Baru" di bawah untuk langsung membuat event dengan seatmap ini.'
                      : 'No events found on this account yet. Click "New Event" below to create one with this seatmap.'}
                  </p>
                )}
              </div>

              {/* Create New Event with Embedded Layout */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lime/50 bg-lime/10 p-4">
                <div>
                  <p className="text-sm font-extrabold text-ink">
                    {isId ? 'Atau Buat Event Baru Pakai Layout Ini' : 'Or Create New Event with This Layout'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {isId
                      ? 'Buka wizard pembuatan event dengan seatmap & kuota kursi otomatis terpasang.'
                      : 'Opens the event creation wizard with this seatmap & seat quotas pre-loaded.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleEmbedCreateNewEvent}
                  className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-lime px-5 text-xs font-extrabold text-black transition-transform hover:scale-[1.02]"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Buat Event Baru' : 'New Event'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
