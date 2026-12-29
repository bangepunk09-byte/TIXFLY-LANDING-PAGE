import type { SeatTierId, StageLayoutStyle, VenuePresetId } from '../components/Seatmap3DPovViewer';

export type ZoneStructureType = 'flat' | 'platform' | 'tribune' | 'balcony';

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
}

export interface LocalSeatmapProject {
  id: string;
  name: string;
  updatedAt: number;
  venue: VenuePresetId;
  stageStyle: StageLayoutStyle;
  zones: SavedZoneData[];
  customSvgName?: string;
  customGlbName?: string;
  hasCustomGlb?: boolean;
}

const PROJECTS_KEY = 'tixfly_local_seatmap_projects_v1';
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
