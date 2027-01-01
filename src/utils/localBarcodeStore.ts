import type {
  BarcodeFormatType,
  BarcodeZonePosition,
  PaperPresetId,
  TicketTemplateId,
} from '../data/ticketTemplates';

const DB_NAME = 'tixfly_ticket_builder_db';
const DB_VERSION = 2;
const BARCODE_STORE_NAME = 'uploaded_barcodes';
const PROJECT_STORE_NAME = 'ticket_projects';
export const AUTOSAVE_PROJECT_ID = 'autosave_draft';

export interface StoredBarcodeRecord {
  id: string;
  label: string;
  blob: Blob;
  sizeBytes: number;
  createdAt: number;
}

export interface StoredTicketProject {
  id: string;
  name: string;
  isAutoSave: boolean;
  updatedAt: number;
  templateId: TicketTemplateId;
  artworkBlob: Blob | null;
  artworkName: string;
  artworkFit: 'cover' | 'contain';
  artworkZoom: number;
  artworkOffsetX: number;
  artworkOffsetY: number;
  baseBgColor: string;
  overlayTitle: string;
  overlaySubtitle: string;
  overlayTextColor: string;
  barcodeSource: 'generate' | 'upload';
  barcodeFormat: BarcodeFormatType;
  barcodeZone: BarcodeZonePosition;
  codesInput: string;
  uploadedBarcodes: StoredBarcodeRecord[];
  showQuietZoneBg: boolean;
  quietZoneColor: string;
  quietZonePaddingPct: number;
  showCodeText: boolean;
  codeTextColor: string;
  showGuidesPreview: boolean;
  includeBleedMarks: boolean;
  includeGuidesInExport: boolean;
  paperPreset: PaperPresetId;
  totalSizeBytes: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BARCODE_STORE_NAME)) {
        db.createObjectStore(BARCODE_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PROJECT_STORE_NAME)) {
        db.createObjectStore(PROJECT_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadAllLocalBarcodes(): Promise<StoredBarcodeRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BARCODE_STORE_NAME, 'readonly');
    const store = tx.objectStore(BARCODE_STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as StoredBarcodeRecord[]) ?? [];
      rows.sort((a, b) => a.createdAt - b.createdAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read local barcodes'));
  });
}

export async function putLocalBarcodes(records: StoredBarcodeRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BARCODE_STORE_NAME, 'readwrite');
    const store = tx.objectStore(BARCODE_STORE_NAME);
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save local barcodes'));
  });
}

export async function deleteLocalBarcode(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BARCODE_STORE_NAME, 'readwrite');
    tx.objectStore(BARCODE_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete local barcode'));
  });
}

export async function clearAllLocalBarcodes(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BARCODE_STORE_NAME, 'readwrite');
    tx.objectStore(BARCODE_STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clear local barcodes'));
  });
}

export async function loadAutoSaveProject(): Promise<StoredTicketProject | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE_NAME, 'readonly');
    const req = tx.objectStore(PROJECT_STORE_NAME).get(AUTOSAVE_PROJECT_ID);
    req.onsuccess = () => resolve((req.result as StoredTicketProject | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to load autosave project'));
  });
}

export async function loadSavedProjects(): Promise<StoredTicketProject[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE_NAME, 'readonly');
    const req = tx.objectStore(PROJECT_STORE_NAME).getAll();
    req.onsuccess = () => {
      const rows = ((req.result as StoredTicketProject[]) ?? []).filter(
        (p) => !p.isAutoSave && p.id !== AUTOSAVE_PROJECT_ID,
      );
      rows.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(rows);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to load saved projects'));
  });
}

export async function saveTicketProject(project: StoredTicketProject): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE_NAME, 'readwrite');
    tx.objectStore(PROJECT_STORE_NAME).put(project);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save ticket project'));
  });
}

export async function deleteSavedProject(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECT_STORE_NAME, 'readwrite');
    tx.objectStore(PROJECT_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete ticket project'));
  });
}

export function calculateProjectSizeBytes(
  artworkBlob: Blob | null,
  barcodes: Array<{ sizeBytes: number }>,
): number {
  const artSize = artworkBlob?.size ?? 0;
  const barSize = barcodes.reduce((sum, b) => sum + b.sizeBytes, 0);
  return artSize + barSize;
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
