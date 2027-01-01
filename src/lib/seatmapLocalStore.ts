import type { SeatTierId, StageLayoutStyle, VenuePresetId } from '../components/Seatmap3DPovViewer';
import type { EventPropPlacement } from './eventPropCatalog';

export type ZoneStructureType = 'flat' | 'platform' | 'tribune' | 'balcony';
export type TribuneStairPlacement = 'even' | 'sides' | 'center';

export interface TribuneMeta {
  model: 'straight' | 'curved';
  stairCount: number;
  stairPlacement: TribuneStairPlacement;
  steps: number;
  levelIndex: number;
  totalLevels: number;
  /** Curved wedge parameters in 600x540 SVG viewBox coordinates */
  cx?: number;
  cy?: number;
  rInner?: number;
  rOuter?: number;
  startDeg?: number;
  endDeg?: number;
}

export interface SavedZoneData {
  id: string;
  label: string;
  tier: SeatTierId;
  nx: number;
  nz: number;
  nw: number;
  nd: number;
  elevation: number;
  structure?: ZoneStructureType;
  isStanding?: boolean;
  isUtility?: boolean;
  rotY?: number;
  shape?: 'rect' | 'wedge' | 'polygon';
  pathD?: string;
  points?: Array<[number, number]>;
  lx: number;
  ly: number;
  x: number;
  y: number;
  w: number;
  h: number;
  capacity: number;
  sublabel?: string;
  mirrorPairId?: string;
  tribuneMeta?: TribuneMeta;
}

export interface LocalSeatmapProject {
  id: string;
  name: string;
  updatedAt: number;
  venue: VenuePresetId;
  stageStyle: StageLayoutStyle;
  zones: SavedZoneData[];
  propItems?: EventPropPlacement[];
  customSvgName?: string;
  customGlbName?: string;
  hasCustomGlb?: boolean;
}

export interface EmbeddedEventSeatmap {
  id: string;
  name: string;
  venue: VenuePresetId;
  stageStyle: StageLayoutStyle;
  zones: SavedZoneData[];
  propItems?: EventPropPlacement[];
  totalCapacity: number;
  updatedAt: number;
}

const PROJECTS_KEY = 'tixfly_local_seatmap_projects_v1';
const EMBED_DRAFT_KEY = 'tixfly_seatmap_embed_draft_v1';
const DB_NAME = 'tixfly_seatmap_local_db';
const STORE_NAME = 'glb_files';

function openGlbDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalGlbBlob(projectId: string, buffer: ArrayBuffer): Promise<void> {
  const db = await openGlbDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(buffer, projectId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadLocalGlbBlob(projectId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openGlbDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(projectId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as ArrayBuffer | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteLocalGlbBlob(projectId: string): Promise<void> {
  try {
    const db = await openGlbDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(projectId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

export function listLocalProjects(): LocalSeatmapProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalSeatmapProject[]) : [];
  } catch {
    return [];
  }
}

export function upsertLocalProject(project: LocalSeatmapProject): LocalSeatmapProject[] {
  const existing = listLocalProjects().filter((p) => p.id !== project.id);
  const next = [project, ...existing].slice(0, 24);
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(next));
  return next;
}

export async function removeLocalProject(projectId: string): Promise<LocalSeatmapProject[]> {
  const next = listLocalProjects().filter((p) => p.id !== projectId);
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(next));
  await deleteLocalGlbBlob(projectId);
  return next;
}

export function saveEventEmbedDraft(layout: EmbeddedEventSeatmap): void {
  try {
    localStorage.setItem(EMBED_DRAFT_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadEventEmbedDraft(): EmbeddedEventSeatmap | null {
  try {
    const raw = localStorage.getItem(EMBED_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmbeddedEventSeatmap;
    if (!parsed || !Array.isArray(parsed.zones)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearEventEmbedDraft(): void {
  try {
    localStorage.removeItem(EMBED_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

const DEFAULT_TIER_PRICES: Record<SeatTierId, { label: string; price: number }> = {
  vvip: { label: 'VVIP', price: 2_850_000 },
  vip: { label: 'VIP', price: 1_950_000 },
  cat1: { label: 'CAT 1', price: 1_250_000 },
  cat2: { label: 'CAT 2', price: 850_000 },
  festival: { label: 'STANDING', price: 1_100_000 },
  utility: { label: 'FOH', price: 0 },
};

export function buildTierSummaryFromZones(zones: SavedZoneData[]): Array<{
  tier: SeatTierId;
  name: string;
  price: number;
  quota: number;
  zoneCount: number;
}> {
  const grouped = new Map<SeatTierId, { quota: number; zoneCount: number }>();
  for (const z of zones) {
    if (z.isUtility || z.tier === 'utility' || z.capacity <= 0) continue;
    const cur = grouped.get(z.tier) ?? { quota: 0, zoneCount: 0 };
    cur.quota += z.capacity;
    cur.zoneCount += 1;
    grouped.set(z.tier, cur);
  }
  const order: SeatTierId[] = ['vvip', 'vip', 'cat1', 'cat2', 'festival'];
  return order
    .filter((t) => grouped.has(t))
    .map((t) => {
      const info = grouped.get(t)!;
      const meta = DEFAULT_TIER_PRICES[t];
      return {
        tier: t,
        name: meta.label,
        price: meta.price,
        quota: info.quota,
        zoneCount: info.zoneCount,
      };
    });
}

export function getStageSvgPath(stageStyle: StageLayoutStyle, venue: VenuePresetId): string {
  if (venue === 'istora') {
    return stageStyle === 'catwalk'
      ? 'M226,125 H374 V188 H311 V253 H317 Q323,253 323,259 V282 Q323,288 317,288 H283 Q277,288 277,282 V259 Q277,253 283,253 H289 V188 H226 Z'
      : 'M226,125 H374 V188 H226 Z';
  }
  if (venue === 'balai-sarbini') {
    return 'M172,114 A142,102 0 0,1 428,114 L444,126 Q300,142 156,126 Z';
  }
  switch (stageStyle) {
    case 'catwalk':
      return 'M242,26 H358 V94 H314 V192 H330 Q336,192 336,198 V238 Q336,244 330,244 H270 Q264,244 264,238 V198 Q264,192 270,192 H286 V94 H242 Z';
    case 'thrust':
      return 'M242,26 H358 V94 H338 V150 Q338,158 330,158 H270 Q262,158 262,150 V94 H242 Z';
    case 'dual-wing':
      return 'M222,26 H378 L412,56 V96 H364 V88 H236 V96 H188 V56 Z';
    default:
      return 'M242,26 H358 L372,56 V94 H228 V56 Z';
  }
}

