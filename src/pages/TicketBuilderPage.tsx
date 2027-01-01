import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Move,
  Printer,
  QrCode,
  RotateCw,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  isNarrowBandTemplate,
  mmToPx,
  PAPER_PRESETS,
  SAMPLE_BATCH_CODES,
  TEMPLATE_BY_ID,
  TICKET_TEMPLATES,
  type BarcodeFormatType,
  type BarcodeZonePosition,
  type PaperPresetId,
  type TicketTemplateId,
} from '../data/ticketTemplates';
import { useLanguage } from '../lib/i18n';
import {
  computeBarcodeCardGeometry,
  downloadCanvasPng,
  exportBatchZip,
  exportPrintSheets,
  generateCode128Canvas,
  generateQrSvgDataUrl,
  renderTicketToCanvas,
  sanitizeFilename,
  type TicketRenderOptions,
} from '../utils/ticketCanvasExport';

import {
  AUTOSAVE_PROJECT_ID,
  calculateProjectSizeBytes,
  clearAllLocalBarcodes,
  deleteLocalBarcode,
  deleteSavedProject,
  formatStorageBytes,
  loadAllLocalBarcodes,
  loadAutoSaveProject,
  loadSavedProjects,
  putLocalBarcodes,
  saveTicketProject,
  type StoredBarcodeRecord,
  type StoredTicketProject,
} from '../utils/localBarcodeStore';

type BuilderToolTab = 'template' | 'artwork' | 'barcode' | 'print';
type BarcodeSourceMode = 'generate' | 'upload';

interface UploadedBarcodeItem {
  id: string;
  label: string;
  dataUrl: string;
  blob: Blob;
  sizeBytes: number;
  image: HTMLImageElement;
}

function stripFileExt(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '').trim() || 'BARCODE';
}

function parseCodesText(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line, idx, arr) => {
      // Skip common CSV header row
      if (idx === 0 && /^(code|barcode|ticket[_\s]?id|serial|qr)$/i.test(line)) return false;
      return arr.indexOf(line) === idx;
    });
}

export function TicketBuilderPage() {
  const { isId } = useLanguage();
  const langId: 'id' | 'en' = isId ? 'id' : 'en';

  const [activeTab, setActiveTab] = useState<BuilderToolTab>('template');
  const [templateId, setTemplateId] = useState<TicketTemplateId>('stub-landscape');
  const template = TEMPLATE_BY_ID[templateId];

  // Artwork layer state
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);
  const [artworkBlob, setArtworkBlob] = useState<Blob | null>(null);
  const [artworkName, setArtworkName] = useState<string>('');
  const [artworkImage, setArtworkImage] = useState<HTMLImageElement | null>(null);
  const [artworkFit, setArtworkFit] = useState<'cover' | 'contain'>('cover');
  const [artworkZoom, setArtworkZoom] = useState<number>(1);
  const [artworkOffsetX, setArtworkOffsetX] = useState<number>(0);
  const [artworkOffsetY, setArtworkOffsetY] = useState<number>(0);
  const [baseBgColor, setBaseBgColor] = useState<string>('#1B143D');
  const [overlayTitle, setOverlayTitle] = useState<string>('');
  const [overlaySubtitle, setOverlaySubtitle] = useState<string>('');
  const [overlayTextColor, setOverlayTextColor] = useState<string>('#FFFFFF');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Barcode / QR & Batch state
  const [barcodeSource, setBarcodeSource] = useState<BarcodeSourceMode>('generate');
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormatType>(template.defaultFormat);
  const [barcodeZone, setBarcodeZone] = useState<BarcodeZonePosition>(template.defaultBarcode);
  const [codesInput, setCodesInput] = useState<string>(SAMPLE_BATCH_CODES.join('\n'));
  const [uploadedBarcodes, setUploadedBarcodes] = useState<UploadedBarcodeItem[]>([]);
  const [savedLocallyFlag, setSavedLocallyFlag] = useState<boolean>(true);
  const [isDraggingBarcode, setIsDraggingBarcode] = useState<boolean>(false);
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [showQuietZoneBg, setShowQuietZoneBg] = useState<boolean>(true);
  const [quietZoneColor, setQuietZoneColor] = useState<string>('#FFFFFF');
  const [quietZonePaddingPct, setQuietZonePaddingPct] = useState<number>(0.11);
  const [showCodeText, setShowCodeText] = useState<boolean>(true);
  const [codeTextColor, setCodeTextColor] = useState<string>('#111111');

  // Print & Export options
  const [showGuidesPreview, setShowGuidesPreview] = useState<boolean>(true);
  const [includeBleedMarks, setIncludeBleedMarks] = useState<boolean>(true);
  const [includeGuidesInExport, setIncludeGuidesInExport] = useState<boolean>(false);
  const [paperPreset, setPaperPreset] = useState<PaperPresetId>('a4');
  const [exporting, setExporting] = useState<'single' | 'sheet' | 'zip' | null>(null);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );

  // Offline Projects & Auto-Save state
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectName, setActiveProjectName] = useState<string>('');
  const [savedProjects, setSavedProjects] = useState<StoredTicketProject[]>([]);
  const [projectModalOpen, setProjectModalOpen] = useState<boolean>(false);
  const [projectNameDraft, setProjectNameDraft] = useState<string>('');
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<number | null>(null);
  const [isSavingProject, setIsSavingProject] = useState<boolean>(false);

  const objectUrlsRef = useRef<Set<string>>(new Set());
  const uploadedCountRef = useRef<number>(0);
  const hasHydratedRef = useRef<boolean>(false);

  const trackObjectUrl = useCallback((blob: Blob) => {
    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeObjectUrl = useCallback((url: string) => {
    if (!url.startsWith('blob:')) return;
    URL.revokeObjectURL(url);
    objectUrlsRef.current.delete(url);
  }, []);

  useEffect(() => {
    uploadedCountRef.current = uploadedBarcodes.length;
  }, [uploadedBarcodes.length]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const decodeBarcodeRecords = useCallback(
    async (records: StoredBarcodeRecord[]): Promise<UploadedBarcodeItem[]> => {
      const loaded = await Promise.all(
        records.map(
          (rec) =>
            new Promise<UploadedBarcodeItem | null>((resolve) => {
              const url = trackObjectUrl(rec.blob);
              const img = new Image();
              img.onload = () =>
                resolve({
                  id: rec.id,
                  label: rec.label,
                  dataUrl: url,
                  blob: rec.blob,
                  sizeBytes: rec.sizeBytes,
                  image: img,
                });
              img.onerror = () => {
                revokeObjectUrl(url);
                resolve(null);
              };
              img.src = url;
            }),
        ),
      );
      return loaded.filter((x): x is UploadedBarcodeItem => x !== null);
    },
    [revokeObjectUrl, trackObjectUrl],
  );

  const applyProjectSnapshot = useCallback(
    async (proj: StoredTicketProject) => {
      // Revoke old preview URLs cleanly before loading new snapshot
      setArtworkUrl((prev) => {
        if (prev) revokeObjectUrl(prev);
        return null;
      });
      setUploadedBarcodes((prev) => {
        prev.forEach((item) => revokeObjectUrl(item.dataUrl));
        return [];
      });

      const resolvedTemplateId = TEMPLATE_BY_ID[proj.templateId] ? proj.templateId : 'stub-landscape';
      setTemplateId(resolvedTemplateId);
      setArtworkName(proj.artworkName || '');
      setArtworkFit(proj.artworkFit ?? 'cover');
      setArtworkZoom(proj.artworkZoom ?? 1);
      setArtworkOffsetX(proj.artworkOffsetX ?? 0);
      setArtworkOffsetY(proj.artworkOffsetY ?? 0);
      setBaseBgColor(proj.baseBgColor || '#1B143D');
      setOverlayTitle(proj.overlayTitle || '');
      setOverlaySubtitle(proj.overlaySubtitle || '');
      setOverlayTextColor(proj.overlayTextColor || '#FFFFFF');
      setBarcodeSource(proj.barcodeSource ?? 'generate');
      setBarcodeFormat(proj.barcodeFormat ?? TEMPLATE_BY_ID[resolvedTemplateId].defaultFormat);
      setBarcodeZone(proj.barcodeZone ?? TEMPLATE_BY_ID[resolvedTemplateId].defaultBarcode);
      setCodesInput(proj.codesInput || SAMPLE_BATCH_CODES.join('\n'));
      setShowQuietZoneBg(proj.showQuietZoneBg ?? true);
      setQuietZoneColor(proj.quietZoneColor || '#FFFFFF');
      setQuietZonePaddingPct(proj.quietZonePaddingPct ?? 0.11);
      setShowCodeText(proj.showCodeText ?? true);
      setCodeTextColor(proj.codeTextColor || '#111111');
      setShowGuidesPreview(proj.showGuidesPreview ?? true);
      setIncludeBleedMarks(proj.includeBleedMarks ?? true);
      setIncludeGuidesInExport(proj.includeGuidesInExport ?? false);
      setPaperPreset(proj.paperPreset ?? 'a4');
      setPreviewIdx(0);

      if (proj.artworkBlob) {
        const artUrl = trackObjectUrl(proj.artworkBlob);
        const artImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = artUrl;
        });
        if (artImg) {
          setArtworkBlob(proj.artworkBlob);
          setArtworkUrl(artUrl);
          setArtworkImage(artImg);
        } else {
          revokeObjectUrl(artUrl);
          setArtworkBlob(null);
          setArtworkUrl(null);
          setArtworkImage(null);
        }
      } else {
        setArtworkBlob(null);
        setArtworkUrl(null);
        setArtworkImage(null);
      }

      if (proj.uploadedBarcodes?.length) {
        const decoded = await decodeBarcodeRecords(proj.uploadedBarcodes);
        setUploadedBarcodes(decoded);
      } else {
        setUploadedBarcodes([]);
      }

      if (!proj.isAutoSave) {
        setActiveProjectId(proj.id);
        setActiveProjectName(proj.name);
        setProjectNameDraft(proj.name);
      }
    },
    [decodeBarcodeRecords, revokeObjectUrl, trackObjectUrl],
  );

  // Restore saved offline projects + autosaved workspace draft on mount (100% on-device)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [projects, draft, legacyBarcodes] = await Promise.all([
          loadSavedProjects(),
          loadAutoSaveProject(),
          loadAllLocalBarcodes(),
        ]);
        if (cancelled) return;

        setSavedProjects(projects);

        if (draft) {
          await applyProjectSnapshot(draft);
          if (!cancelled) {
            setLastAutoSavedAt(draft.updatedAt);
            setSavedLocallyFlag(true);
          }
        } else if (legacyBarcodes.length > 0) {
          const valid = await decodeBarcodeRecords(legacyBarcodes);
          if (!cancelled && valid.length > 0) {
            setUploadedBarcodes(valid);
            setSavedLocallyFlag(true);
          }
        }
      } catch {
        if (!cancelled) setSavedLocallyFlag(false);
      } finally {
        if (!cancelled) hasHydratedRef.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applyProjectSnapshot, decodeBarcodeRecords]);

  const buildProjectSnapshot = useCallback(
    (id: string, name: string, isAutoSave: boolean): StoredTicketProject => {
      const barcodeRecords: StoredBarcodeRecord[] = uploadedBarcodes.map((item, idx) => ({
        id: item.id,
        label: item.label,
        blob: item.blob,
        sizeBytes: item.sizeBytes,
        createdAt: idx + 1,
      }));
      return {
        id,
        name,
        isAutoSave,
        updatedAt: Date.now(),
        templateId,
        artworkBlob,
        artworkName,
        artworkFit,
        artworkZoom,
        artworkOffsetX,
        artworkOffsetY,
        baseBgColor,
        overlayTitle,
        overlaySubtitle,
        overlayTextColor,
        barcodeSource,
        barcodeFormat,
        barcodeZone,
        codesInput,
        uploadedBarcodes: barcodeRecords,
        showQuietZoneBg,
        quietZoneColor,
        quietZonePaddingPct,
        showCodeText,
        codeTextColor,
        showGuidesPreview,
        includeBleedMarks,
        includeGuidesInExport,
        paperPreset,
        totalSizeBytes: calculateProjectSizeBytes(artworkBlob, barcodeRecords),
      };
    },
    [
      artworkBlob,
      artworkFit,
      artworkName,
      artworkOffsetX,
      artworkOffsetY,
      artworkZoom,
      barcodeFormat,
      barcodeSource,
      barcodeZone,
      baseBgColor,
      codesInput,
      includeBleedMarks,
      includeGuidesInExport,
      overlaySubtitle,
      overlayTextColor,
      overlayTitle,
      paperPreset,
      quietZoneColor,
      quietZonePaddingPct,
      showCodeText,
      showGuidesPreview,
      showQuietZoneBg,
      codeTextColor,
      templateId,
      uploadedBarcodes,
    ],
  );

  // Automatic debounced offline auto-save so no ticket design is ever lost on refresh/offline
  useEffect(() => {
    if (!hasHydratedRef.current) return;
    const timer = window.setTimeout(async () => {
      try {
        const snapshot = buildProjectSnapshot(
          AUTOSAVE_PROJECT_ID,
          activeProjectName || 'Auto-Saved Draft',
          true,
        );
        await saveTicketProject(snapshot);
        setLastAutoSavedAt(snapshot.updatedAt);
        setSavedLocallyFlag(true);
      } catch {
        setSavedLocallyFlag(false);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeProjectName, buildProjectSnapshot]);

  const totalStoredBytes = useMemo(
    () => uploadedBarcodes.reduce((sum, item) => sum + item.sizeBytes, 0),
    [uploadedBarcodes],
  );

  // Parsed batch codes (switches seamlessly between Generate list and Uploaded barcode images!)
  const codes = useMemo(() => {
    if (barcodeSource === 'upload' && uploadedBarcodes.length > 0) {
      return uploadedBarcodes.map((b) => b.label);
    }
    const parsed = parseCodesText(codesInput);
    return parsed.length > 0 ? parsed : ['TIX-2026-SAMPLE-001'];
  }, [barcodeSource, uploadedBarcodes, codesInput]);

  const activeUploadedBarcode =
    barcodeSource === 'upload' ? (uploadedBarcodes[previewIdx] ?? null) : null;

  useEffect(() => {
    if (previewIdx >= codes.length) {
      setPreviewIdx(Math.max(0, codes.length - 1));
    }
  }, [codes.length, previewIdx]);

  const activeCode = codes[previewIdx] ?? codes[0];

  // Switch template -> apply default barcode slot & suitable barcode format
  const handleSelectTemplate = (id: TicketTemplateId) => {
    const next = TEMPLATE_BY_ID[id];
    setTemplateId(id);
    setBarcodeFormat(next.defaultFormat);
    setBarcodeZone({ ...next.defaultBarcode });
  };

  // Load uploaded artwork image file into an HTMLImageElement + preserve raw Blob for offline project saving
  const loadArtworkFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        toast.error(isId ? 'Pilih file gambar (PNG, JPG, WebP, SVG).' : 'Please select an image file.');
        return;
      }
      const url = trackObjectUrl(file);
      const img = new Image();
      img.onload = () => {
        setArtworkUrl((prev) => {
          if (prev) revokeObjectUrl(prev);
          return url;
        });
        setArtworkBlob(file);
        setArtworkImage(img);
        setArtworkName(file.name);
        setArtworkZoom(1);
        setArtworkOffsetX(0);
        setArtworkOffsetY(0);
        toast.success(isId ? `Artwork "${file.name}" dimuat.` : `Loaded "${file.name}".`);
      };
      img.onerror = () => {
        revokeObjectUrl(url);
        toast.error(isId ? 'Gagal membaca gambar artwork.' : 'Failed to load image file.');
      };
      img.src = url;
    },
    [isId, revokeObjectUrl, trackObjectUrl],
  );

  const handleImportCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCodesText(text);
      if (parsed.length === 0) {
        toast.error(isId ? 'Tidak ada kode barcode ditemukan di file.' : 'No codes found in file.');
        return;
      }
      setCodesInput(parsed.join('\n'));
      setPreviewIdx(0);
      toast.success(
        isId ? `${parsed.length} kode tiket diimpor.` : `Imported ${parsed.length} ticket codes.`,
      );
    };
    reader.readAsText(file);
  };

  const handleUploadBarcodeFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        toast.error(
          isId
            ? 'Pilih file gambar barcode/QR (PNG, JPG, WebP, SVG).'
            : 'Please choose barcode/QR image files.',
        );
        return;
      }

      const startIdx = uploadedCountRef.current;
      const loadedItems: UploadedBarcodeItem[] = [];
      const recordsToPersist: StoredBarcodeRecord[] = [];
      const baseTime = Date.now();

      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const url = trackObjectUrl(file);
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = url;
        });
        if (!img) {
          revokeObjectUrl(url);
          continue;
        }

        const id = `${baseTime}-${i}-${Math.random().toString(36).slice(2, 7)}`;
        const label = stripFileExt(file.name);
        loadedItems.push({
          id,
          label,
          dataUrl: url,
          blob: file,
          sizeBytes: file.size,
          image: img,
        });
        recordsToPersist.push({
          id,
          label,
          blob: file,
          sizeBytes: file.size,
          createdAt: baseTime + i,
        });
      }

      if (loadedItems.length === 0) return;

      let persisted = true;
      try {
        await putLocalBarcodes(recordsToPersist);
      } catch {
        persisted = false;
      }

      setUploadedBarcodes((prev) => [...prev, ...loadedItems]);
      setSavedLocallyFlag(persisted);
      setBarcodeSource('upload');
      setPreviewIdx(startIdx);

      if (persisted) {
        toast.success(
          isId
            ? `${loadedItems.length} gambar barcode disimpan offline di perangkat.`
            : `Saved ${loadedItems.length} barcode image(s) offline on this device.`,
        );
      } else {
        toast.message(
          isId
            ? 'Barcode dimuat untuk sesi ini (penyimpanan offline browser tidak tersedia).'
            : 'Loaded for this session (offline browser storage unavailable).',
        );
      }
    },
    [isId, revokeObjectUrl, trackObjectUrl],
  );

  const handleRemoveUploadedBarcode = (id: string) => {
    setUploadedBarcodes((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokeObjectUrl(target.dataUrl);
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        setSavedLocallyFlag(false);
      }
      return next;
    });
    deleteLocalBarcode(id).catch(() => {});
  };

  const handleClearUploadedBarcodes = () => {
    setUploadedBarcodes((prev) => {
      prev.forEach((item) => revokeObjectUrl(item.dataUrl));
      return [];
    });
    setSavedLocallyFlag(false);
    setPreviewIdx(0);
    clearAllLocalBarcodes().catch(() => {});
    toast.success(
      isId
        ? 'Semua gambar barcode offline dihapus dari perangkat.'
        : 'Cleared offline barcode images from this device.',
    );
  };

  // Offline Project CRUD Handlers
  const handleSaveProjectAs = async (rawName: string, overwriteActive = false) => {
    const cleanName = rawName.trim() || `${template.shortName} (${codes.length})`;
    setIsSavingProject(true);
    try {
      const id = overwriteActive && activeProjectId ? activeProjectId : `proj-${Date.now()}`;
      const snapshot = buildProjectSnapshot(id, cleanName, false);
      await saveTicketProject(snapshot);
      const updatedList = await loadSavedProjects();
      setSavedProjects(updatedList);
      setActiveProjectId(id);
      setActiveProjectName(cleanName);
      setProjectNameDraft(cleanName);
      setLastAutoSavedAt(snapshot.updatedAt);
      toast.success(
        isId
          ? `Proyek "${cleanName}" disimpan offline di perangkat.`
          : `Saved project "${cleanName}" offline on device.`,
      );
      setProjectModalOpen(false);
    } catch {
      toast.error(isId ? 'Gagal menyimpan proyek offline.' : 'Failed to save offline project.');
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleQuickSave = () => {
    if (activeProjectId && activeProjectName) {
      void handleSaveProjectAs(activeProjectName, true);
    } else {
      setProjectNameDraft(`${template.shortName} · ${new Date().toLocaleDateString()}`);
      setProjectModalOpen(true);
    }
  };

  const handleLoadProject = async (proj: StoredTicketProject) => {
    await applyProjectSnapshot(proj);
    setProjectModalOpen(false);
    toast.success(
      isId ? `Proyek "${proj.name}" dimuat.` : `Loaded project "${proj.name}".`,
    );
  };

  const handleDeleteProject = async (proj: StoredTicketProject) => {
    try {
      await deleteSavedProject(proj.id);
      setSavedProjects((prev) => prev.filter((p) => p.id !== proj.id));
      if (activeProjectId === proj.id) {
        setActiveProjectId(null);
        setActiveProjectName('');
      }
      toast.success(isId ? `Proyek "${proj.name}" dihapus.` : `Deleted "${proj.name}".`);
    } catch {
      toast.error(isId ? 'Gagal menghapus proyek.' : 'Failed to delete project.');
    }
  };

  const handleStartBlankProject = () => {
    const def = TEMPLATE_BY_ID['stub-landscape'];
    setArtworkUrl((prev) => {
      if (prev) revokeObjectUrl(prev);
      return null;
    });
    setUploadedBarcodes((prev) => {
      prev.forEach((item) => revokeObjectUrl(item.dataUrl));
      return [];
    });
    setArtworkBlob(null);
    setArtworkImage(null);
    setArtworkName('');
    setArtworkFit('cover');
    setArtworkZoom(1);
    setArtworkOffsetX(0);
    setArtworkOffsetY(0);
    setBaseBgColor('#1B143D');
    setOverlayTitle('');
    setOverlaySubtitle('');
    setOverlayTextColor('#FFFFFF');
    setTemplateId(def.id);
    setBarcodeSource('generate');
    setBarcodeFormat(def.defaultFormat);
    setBarcodeZone({ ...def.defaultBarcode });
    setCodesInput(SAMPLE_BATCH_CODES.join('\n'));
    setPreviewIdx(0);
    setActiveProjectId(null);
    setActiveProjectName('');
    setProjectNameDraft('');
    setProjectModalOpen(false);
    toast.success(isId ? 'Kanvas baru siap digunakan.' : 'Started a fresh ticket project.');
  };

  // Live preview barcode data URL (uploaded image OR razor-sharp SVG QR / high-res Code128!)
  const [liveBarcodeDataUrl, setLiveBarcodeDataUrl] = useState<string>('');
  useEffect(() => {
    if (barcodeSource === 'upload') {
      setLiveBarcodeDataUrl(activeUploadedBarcode?.dataUrl ?? '');
      return;
    }
    let cancelled = false;
    (async () => {
      if (barcodeFormat === 'qr') {
        const svgUrl = await generateQrSvgDataUrl(activeCode, showQuietZoneBg ? 0 : 1);
        if (!cancelled) setLiveBarcodeDataUrl(svgUrl);
      } else {
        const c = generateCode128Canvas(activeCode, 960, 280, showQuietZoneBg ? 0 : 4);
        if (!cancelled) setLiveBarcodeDataUrl(c.toDataURL('image/png'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeCode, barcodeFormat, barcodeSource, activeUploadedBarcode, showQuietZoneBg]);

  // Direct drag-to-position barcode box on the live mockup!
  const mockupRef = useRef<HTMLDivElement>(null);
  const [mockupWidthPx, setMockupWidthPx] = useState<number>(0);

  useEffect(() => {
    const el = mockupRef.current;
    if (!el) return;
    const updateWidth = () => setMockupWidthPx(el.getBoundingClientRect().width);
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [templateId]);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  const handleBarcodePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const box = mockupRef.current?.getBoundingClientRect();
    if (!box) return;
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: barcodeZone.x,
      origY: barcodeZone.y,
      rectW: box.width,
      rectH: box.height,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleBarcodePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.rectW;
    const dy = (e.clientY - d.startY) / d.rectH;
    setBarcodeZone((prev) => ({
      ...prev,
      x: Math.min(0.95, Math.max(0.05, d.origX + dx)),
      y: Math.min(0.95, Math.max(0.05, d.origY + dy)),
    }));
  };

  const handleBarcodePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = null;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const buildRenderOptions = (): TicketRenderOptions => ({
    template,
    artworkImage,
    artworkFit,
    artworkZoom,
    artworkOffsetX,
    artworkOffsetY,
    baseBgColor,
    barcodeFormat,
    barcodeZone,
    showQuietZoneBg,
    quietZoneColor,
    quietZonePaddingPct,
    showCodeText,
    codeTextColor,
    includeBleedMarks,
    includeGuidesInExport,
    overlayTitle: overlayTitle.trim() || undefined,
    overlaySubtitle: overlaySubtitle.trim() || undefined,
    overlayTextColor,
    customBarcodeImage: activeUploadedBarcode?.image ?? null,
    dpi: 300,
  });

  const batchBarcodeImages =
    barcodeSource === 'upload' && uploadedBarcodes.length > 0
      ? uploadedBarcodes.map((b) => b.image)
      : undefined;

  const handleExportSingle = async () => {
    setExporting('single');
    try {
      const canvas = await renderTicketToCanvas(activeCode, buildRenderOptions());
      downloadCanvasPng(
        canvas,
        `tixfly-${sanitizeFilename(template.shortName)}-${sanitizeFilename(activeCode)}-300dpi.png`,
      );
      toast.success(isId ? 'Final artwork 300 DPI siap cetak diunduh.' : '300 DPI PNG exported.');
    } catch {
      toast.error(isId ? 'Gagal mengekspor PNG.' : 'Failed to export PNG.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPrintSheet = async () => {
    setExporting('sheet');
    try {
      const res = await exportPrintSheets(
        codes,
        buildRenderOptions(),
        paperPreset,
        batchBarcodeImages,
      );
      toast.success(
        isId
          ? `Lembar cetak ${res.paperLabel} siap (${res.perPage}/lembar, ${res.pageCanvases.length} hal).`
          : `Exported ${res.paperLabel} sheet (${res.perPage}/page, ${res.pageCanvases.length} pages).`,
      );
    } catch {
      toast.error(isId ? 'Gagal membuat lembar cetak.' : 'Failed to generate print sheets.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportAllZip = async () => {
    setExporting('zip');
    setExportProgress({ current: 0, total: codes.length });
    try {
      await exportBatchZip(
        codes,
        buildRenderOptions(),
        (current, total) => {
          setExportProgress({ current, total });
        },
        batchBarcodeImages,
      );
      toast.success(
        isId
          ? `Semua ${codes.length} final artwork 300 DPI berhasil diekspor (.ZIP).`
          : `Exported all ${codes.length} print-ready artworks (.ZIP).`,
      );
    } catch {
      toast.error(isId ? 'Gagal mengekspor arsip ZIP.' : 'Failed to export ZIP archive.');
    } finally {
      setExporting(null);
      setExportProgress(null);
    }
  };

  const trimPxW = mmToPx(template.widthMm, 300);
  const trimPxH = mmToPx(template.heightMm, 300);
  const isWideWristband = isNarrowBandTemplate(template);
  const aspectRatioCss = `${template.widthMm} / ${template.heightMm}`;
  const isPortraitTicket = template.heightMm > template.widthMm;

  const customPreviewRatio =
    barcodeSource === 'upload' && activeUploadedBarcode?.image?.naturalWidth
      ? activeUploadedBarcode.image.naturalWidth /
        Math.max(1, activeUploadedBarcode.image.naturalHeight)
      : null;

  const previewGeom = computeBarcodeCardGeometry({
    rawW: barcodeZone.widthFrac * template.widthMm,
    rawH: barcodeZone.heightFrac * template.heightMm,
    barcodeFormat,
    isNarrowBand: isWideWristband,
    showCodeText,
    quietZonePaddingPct,
    customImageRatio: customPreviewRatio,
  });

  const isSideBySideQr = previewGeom.sideBySide;
  const previewBarWidthPct = (previewGeom.boxW / template.widthMm) * 100;
  const previewBarHeightPct = (previewGeom.boxH / template.heightMm) * 100;
  const fallbackMockupW = isWideWristband ? 820 : isPortraitTicket ? 340 : 680;
  const pxPerMm = (mockupWidthPx > 0 ? mockupWidthPx : fallbackMockupW) / template.widthMm;
  const previewPadPx = previewGeom.pad * pxPerMm;
  const previewGapPx = previewGeom.textGap * pxPerMm;
  const previewContentWPx = previewGeom.contentW * pxPerMm;
  const previewContentHPx = previewGeom.contentH * pxPerMm;
  const previewTextHPx = previewGeom.textH * pxPerMm;
  const previewRadiusPx = Math.max(
    4,
    Math.round(Math.min(previewGeom.boxW, previewGeom.boxH) * pxPerMm * 0.08),
  );

  const safe = template.contentSafeRect;

  return (
    <main className="min-h-screen bg-bg pb-16 pt-[96px] text-ink">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Compact Studio Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-brand dark:text-lime">
                Ticket Artwork &amp; Barcode Builder
              </span>
              {activeProjectName && (
                <>
                  <span className="text-muted" aria-hidden="true">·</span>
                  <span className="font-bold text-ink">{activeProjectName}</span>
                </>
              )}
              {lastAutoSavedAt && (
                <>
                  <span className="text-muted" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-medium text-muted tabular-nums">
                    <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                    <span>
                      {isId ? 'Tersimpan offline' : 'Saved offline'}{' '}
                      {new Date(lastAutoSavedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
              {template.name[langId]}
            </h1>
            <p className="mt-1 text-xs font-medium text-muted tabular-nums">
              {template.widthMm} × {template.heightMm} mm · {trimPxW} × {trimPxH} px (300 DPI)
              {template.bleedMm > 0 ? ` · ${isId ? 'Bleed' : 'Bleed'} ${template.bleedMm} mm` : ''} ·{' '}
              {template.materialHint[langId]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!projectNameDraft) {
                  setProjectNameDraft(
                    activeProjectName || `${template.shortName} · ${new Date().toLocaleDateString()}`,
                  );
                }
                setProjectModalOpen(true);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId ? 'Proyek' : 'Projects'}
                {savedProjects.length > 0 ? ` (${savedProjects.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={handleQuickSave}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Simpan' : 'Save'}</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleExportSingle}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-50 dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exporting === 'single' ? (isId ? 'Memproses...' : 'Exporting...') : 'PNG 300 DPI'}</span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleExportPrintSheet}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-50 dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {exporting === 'sheet'
                  ? isId
                    ? 'Menyusun...'
                    : 'Imposing...'
                  : `${isId ? 'Cetak Lembar' : 'Print Sheet'} ${paperPreset.toUpperCase()}`}
              </span>
            </button>

            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleExportAllZip}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-lime px-5 text-xs font-extrabold text-black shadow-xs transition-transform hover:scale-[1.02] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {exporting === 'zip' && exportProgress
                  ? `${exportProgress.current}/${exportProgress.total}`
                  : isId
                    ? `Export Semua (${codes.length} ZIP)`
                    : `Export All (${codes.length} ZIP)`}
              </span>
            </button>
          </div>
        </header>

        {/* Main Split Minimalist Studio */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[348px_1fr]">
          {/* LEFT COMPACT TOOL RAIL */}
          <aside className="flex flex-col rounded-[22px] border border-border bg-surface">
            {/* 4 Clean Tabs */}
            <div className="grid grid-cols-4 border-b border-border p-1.5 gap-1">
              {(
                [
                  { id: 'template', label: isId ? 'Bentuk' : 'Shape', icon: Layers },
                  { id: 'artwork', label: 'Artwork', icon: ImageIcon },
                  { id: 'barcode', label: 'Barcode', icon: QrCode },
                  { id: 'print', label: isId ? 'Cetak' : 'Print', icon: SlidersHorizontal },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-[14px] py-2 text-[11px] font-bold transition-colors ${
                      active
                        ? 'bg-brand text-white'
                        : 'text-muted hover:bg-surface2 hover:text-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 p-4 space-y-4">
              {/* TAB 1: STANDARD SHAPES & SIZES */}
              {activeTab === 'template' && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-muted">
                    {isId
                      ? 'Pilih ukuran cetak standar industri (mm @ 300 DPI).'
                      : 'Choose standard print-shop ticket dimensions (mm @ 300 DPI).'}
                  </p>
                  <div className="space-y-2">
                    {TICKET_TEMPLATES.map((tpl) => {
                      const active = tpl.id === templateId;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleSelectTemplate(tpl.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-[14px] border px-3 py-2.5 text-left transition-all ${
                            active
                              ? 'border-brand bg-brand/10 ring-1 ring-brand/30'
                              : 'border-border bg-surface2/45 hover:border-brand/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-extrabold text-ink">
                              {tpl.shortName}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-muted tabular-nums">
                              {tpl.widthMm} × {tpl.heightMm} mm · {tpl.defaultFormat.toUpperCase()}
                            </p>
                          </div>
                          {/* Tiny true-ratio silhouette icon */}
                          <span
                            className={`shrink-0 rounded-[3px] border ${
                              active ? 'border-brand bg-brand/25' : 'border-border bg-surface'
                            }`}
                            style={{
                              width: tpl.widthMm >= tpl.heightMm ? 34 : Math.max(12, Math.round((34 * tpl.widthMm) / tpl.heightMm)),
                              height: tpl.heightMm > tpl.widthMm ? 32 : Math.max(8, Math.round((34 * tpl.heightMm) / tpl.widthMm)),
                            }}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: UPLOAD & FIT ARTWORK */}
              {activeTab === 'artwork' && (
                <div className="space-y-4">
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) loadArtworkFile(file);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-[16px] border border-dashed px-4 py-6 text-center transition-colors ${
                      isDraggingFile
                        ? 'border-brand bg-brand/10'
                        : 'border-border bg-surface2/50 hover:border-brand/60'
                    }`}
                  >
                    <Upload className="h-5 w-5 text-brand dark:text-lime" aria-hidden="true" />
                    <p className="mt-2 text-xs font-extrabold text-ink">
                      {artworkName
                        ? artworkName
                        : isId
                          ? 'Upload Artwork / Desain Tiket'
                          : 'Upload Ticket Artwork'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      PNG, JPG, WebP, SVG
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) loadArtworkFile(file);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  {artworkUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setArtworkUrl((prev) => {
                          if (prev) revokeObjectUrl(prev);
                          return null;
                        });
                        setArtworkBlob(null);
                        setArtworkImage(null);
                        setArtworkName('');
                      }}
                      className="inline-flex w-full h-8 items-center justify-center gap-1.5 rounded-full border border-border bg-surface2 text-[11px] font-bold text-red-500 hover:border-red-400"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>{isId ? 'Hapus Artwork' : 'Remove Artwork'}</span>
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['cover', 'contain'] as const).map((fit) => (
                      <button
                        key={fit}
                        type="button"
                        onClick={() => setArtworkFit(fit)}
                        className={`h-8 rounded-full border text-[11px] font-bold capitalize transition-colors ${
                          artworkFit === fit
                            ? 'border-brand bg-brand text-white'
                            : 'border-border bg-surface2 text-muted hover:text-ink'
                        }`}
                      >
                        {fit}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3 border-t border-border pt-3">
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">Zoom</span>
                        <span className="tabular-nums text-ink">{Math.round(artworkZoom * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.4}
                        step={0.02}
                        value={artworkZoom}
                        onChange={(e) => setArtworkZoom(Number(e.target.value))}
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">{isId ? 'Geser Kiri / Kanan' : 'Pan X'}</span>
                        <span className="tabular-nums text-ink">{Math.round(artworkOffsetX * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.02}
                        value={artworkOffsetX}
                        onChange={(e) => setArtworkOffsetX(Number(e.target.value))}
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">{isId ? 'Geser Atas / Bawah' : 'Pan Y'}</span>
                        <span className="tabular-nums text-ink">{Math.round(artworkOffsetY * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.02}
                        value={artworkOffsetY}
                        onChange={(e) => setArtworkOffsetY(Number(e.target.value))}
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-muted">{isId ? 'Warna Latar' : 'Base Color'}</span>
                      <input
                        type="color"
                        value={baseBgColor}
                        onChange={(e) => setBaseBgColor(e.target.value)}
                        className="h-7 w-10 cursor-pointer rounded border border-border bg-transparent"
                      />
                    </div>
                  </div>

                  {/* Optional Quick Text Stamp */}
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-[11px] font-bold text-ink">
                      {isId ? 'Teks Tambahan (Opsional)' : 'Optional Text Stamp'}
                    </p>
                    <input
                      type="text"
                      value={overlayTitle}
                      onChange={(e) => setOverlayTitle(e.target.value)}
                      placeholder={isId ? 'Contoh: JAKARTA LIVE FEST' : 'e.g. JAKARTA LIVE FEST'}
                      className="h-9 w-full rounded-xl border border-border bg-surface2 px-3 text-xs text-ink outline-none focus:border-brand"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={overlaySubtitle}
                        onChange={(e) => setOverlaySubtitle(e.target.value)}
                        placeholder={isId ? 'VIP · 12 Des 2026' : 'VIP · Dec 12, 2026'}
                        className="h-9 flex-1 rounded-xl border border-border bg-surface2 px-3 text-xs text-ink outline-none focus:border-brand"
                      />
                      <input
                        type="color"
                        value={overlayTextColor}
                        onChange={(e) => setOverlayTextColor(e.target.value)}
                        aria-label="Text color"
                        className="h-9 w-10 shrink-0 cursor-pointer rounded-xl border border-border bg-transparent"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: BARCODE / QR (GENERATE OR LOCAL IMAGE UPLOAD!) */}
              {activeTab === 'barcode' && (
                <div className="space-y-4">
                  {/* Source Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1 rounded-full bg-surface2 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setBarcodeSource('generate');
                        setPreviewIdx(0);
                      }}
                      className={`h-8 rounded-full text-[11px] font-extrabold transition-colors ${
                        barcodeSource === 'generate'
                          ? 'bg-brand text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {isId ? 'Generate / CSV' : 'Generate / CSV'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBarcodeSource('upload');
                        setPreviewIdx(0);
                      }}
                      className={`h-8 rounded-full text-[11px] font-extrabold transition-colors ${
                        barcodeSource === 'upload'
                          ? 'bg-brand text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {isId ? 'Upload Gambar' : 'Upload Image'}
                      {uploadedBarcodes.length > 0 ? ` (${uploadedBarcodes.length})` : ''}
                    </button>
                  </div>

                  {barcodeSource === 'generate' ? (
                    <>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['qr', 'code128'] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setBarcodeFormat(fmt)}
                            className={`h-9 rounded-full border text-xs font-extrabold transition-colors ${
                              barcodeFormat === fmt
                                ? 'border-brand bg-brand text-white'
                                : 'border-border bg-surface2 text-muted hover:text-ink'
                            }`}
                          >
                            {fmt === 'qr' ? 'QR Code' : 'Barcode 1D'}
                          </button>
                        ))}
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <label htmlFor="batch-codes" className="text-[11px] font-bold text-ink">
                            {isId ? 'Daftar Kode Tiket' : 'Ticket Codes Batch'}
                          </label>
                          <span className="text-[11px] font-bold text-brand tabular-nums dark:text-lime">
                            {codes.length} {isId ? 'kode' : 'codes'}
                          </span>
                        </div>
                        <textarea
                          id="batch-codes"
                          rows={6}
                          value={codesInput}
                          onChange={(e) => setCodesInput(e.target.value)}
                          placeholder={
                            isId
                              ? 'Satu kode per baris atau pisah koma...'
                              : 'One code per line or comma-separated...'
                          }
                          className="w-full rounded-xl border border-border bg-surface2 p-3 font-mono text-[11px] leading-relaxed text-ink outline-none focus:border-brand"
                        />
                      </div>

                      <div className="flex gap-2">
                        <label className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-border bg-surface2 px-3 text-[11px] font-bold text-ink hover:border-brand">
                          <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isId ? 'Impor CSV / TXT' : 'Import CSV / TXT'}</span>
                          <input
                            type="file"
                            accept=".csv,.txt"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleImportCsv(file);
                              e.currentTarget.value = '';
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setCodesInput(SAMPLE_BATCH_CODES.join('\n'));
                            setPreviewIdx(0);
                          }}
                          className="h-9 rounded-full border border-border bg-surface px-3 text-[11px] font-bold text-muted hover:text-ink"
                        >
                          {isId ? 'Reset' : 'Sample'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingBarcode(true);
                        }}
                        onDragLeave={() => setIsDraggingBarcode(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDraggingBarcode(false);
                          if (e.dataTransfer.files?.length) {
                            handleUploadBarcodeFiles(e.dataTransfer.files);
                          }
                        }}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-[16px] border border-dashed px-4 py-5 text-center transition-colors ${
                          isDraggingBarcode
                            ? 'border-brand bg-brand/10'
                            : 'border-border bg-surface2/50 hover:border-brand/60'
                        }`}
                      >
                        <Upload className="h-5 w-5 text-brand dark:text-lime" aria-hidden="true" />
                        <p className="mt-2 text-xs font-extrabold text-ink">
                          {isId ? 'Upload Gambar Barcode / QR' : 'Upload Barcode / QR Images'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {isId ? 'Bisa pilih banyak file sekaligus (PNG/JPG/SVG)' : 'Single or batch (PNG/JPG/SVG)'}
                        </p>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          onChange={(e) => {
                            if (e.target.files?.length) {
                              handleUploadBarcodeFiles(e.target.files);
                            }
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>

                      {uploadedBarcodes.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-ink tabular-nums">
                              {uploadedBarcodes.length}{' '}
                              {isId ? 'gambar siap pakai' : 'images loaded'}
                            </span>
                            <button
                              type="button"
                              onClick={handleClearUploadedBarcodes}
                              className="font-bold text-red-500 hover:underline"
                            >
                              {isId ? 'Hapus Semua' : 'Clear All'}
                            </button>
                          </div>

                          <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
                            {uploadedBarcodes.map((item, idx) => {
                              const active = idx === previewIdx;
                              return (
                                <div
                                  key={item.id}
                                  className={`flex items-center gap-2 rounded-xl border p-1.5 transition-colors ${
                                    active
                                      ? 'border-brand bg-brand/10'
                                      : 'border-border bg-surface2/50 hover:border-brand/45'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setPreviewIdx(idx)}
                                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                  >
                                    <img
                                      src={item.dataUrl}
                                      alt={item.label}
                                      className="h-9 w-9 shrink-0 rounded-md bg-white object-contain p-0.5 ring-1 ring-black/10"
                                    />
                                    <span className="truncate font-mono text-[11px] font-bold text-ink">
                                      {item.label}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveUploadedBarcode(item.id)}
                                    aria-label={`Remove ${item.label}`}
                                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-red-500/10 hover:text-red-500"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] leading-relaxed text-muted">
                        {savedLocallyFlag && uploadedBarcodes.length > 0
                          ? isId
                            ? `Tersimpan offline di perangkat (${formatStorageBytes(totalStoredBytes)}). Tetap ada meski halaman ditutup atau tanpa internet.`
                            : `Saved offline on this device (${formatStorageBytes(totalStoredBytes)}). Persists across reloads and offline use.`
                          : isId
                            ? 'Disimpan offline di perangkat (IndexedDB, tanpa server). Kapasitas jauh lebih besar dan tetap ada meski tanpa internet.'
                            : 'Stored offline on this device (IndexedDB, no server). Much larger capacity and stays available offline.'}
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* TAB 4: POSITION, SAFE ZONES & PRINT OPTIONS */}
              {activeTab === 'print' && (
                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-ink">
                        {isId ? 'Posisi & Ukuran Barcode' : 'Barcode Slot'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setBarcodeZone((prev) => ({
                            ...prev,
                            rotation: (((prev.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                          }))
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-surface2 px-2.5 text-[11px] font-bold text-ink hover:border-brand"
                      >
                        <RotateCw className="h-3 w-3" aria-hidden="true" />
                        <span className="tabular-nums">{barcodeZone.rotation}°</span>
                      </button>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">X</span>
                        <span className="tabular-nums text-ink">{Math.round(barcodeZone.x * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.95}
                        step={0.005}
                        value={barcodeZone.x}
                        onChange={(e) => setBarcodeZone((p) => ({ ...p, x: Number(e.target.value) }))}
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">Y</span>
                        <span className="tabular-nums text-ink">{Math.round(barcodeZone.y * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.95}
                        step={0.005}
                        value={barcodeZone.y}
                        onChange={(e) => setBarcodeZone((p) => ({ ...p, y: Number(e.target.value) }))}
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">{isId ? 'Lebar Area' : 'Width'}</span>
                        <span className="tabular-nums text-ink">
                          {Math.round(barcodeZone.widthFrac * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.9}
                        step={0.01}
                        value={barcodeZone.widthFrac}
                        onChange={(e) =>
                          setBarcodeZone((p) => ({ ...p, widthFrac: Number(e.target.value) }))
                        }
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-muted">{isId ? 'Tinggi Area' : 'Height'}</span>
                        <span className="tabular-nums text-ink">
                          {Math.round(barcodeZone.heightFrac * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.08}
                        max={0.94}
                        step={0.01}
                        value={barcodeZone.heightFrac}
                        onChange={(e) =>
                          setBarcodeZone((p) => ({ ...p, heightFrac: Number(e.target.value) }))
                        }
                        className="mt-1 w-full accent-brand"
                      />
                    </div>
                  </div>

                  {/* Quiet Zone & Code Text Options */}
                  <div className="space-y-2.5 border-t border-border pt-3 text-xs font-semibold">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-ink">{isId ? 'Kotak Putih Barcode' : 'White Quiet Zone'}</span>
                      <input
                        type="checkbox"
                        checked={showQuietZoneBg}
                        onChange={(e) => setShowQuietZoneBg(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    {showQuietZoneBg && (
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-muted">{isId ? 'Padding / Warna' : 'Padding / Fill'}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0.02}
                            max={0.18}
                            step={0.01}
                            value={quietZonePaddingPct}
                            onChange={(e) => setQuietZonePaddingPct(Number(e.target.value))}
                            className="w-20 accent-brand"
                          />
                          <input
                            type="color"
                            value={quietZoneColor}
                            onChange={(e) => setQuietZoneColor(e.target.value)}
                            className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent"
                          />
                        </div>
                      </div>
                    )}
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-ink">{isId ? 'Tampilkan Teks Kode' : 'Show Serial Text'}</span>
                      <input
                        type="checkbox"
                        checked={showCodeText}
                        onChange={(e) => setShowCodeText(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    {showCodeText && (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted">{isId ? 'Warna Teks' : 'Text Color'}</span>
                        <input
                          type="color"
                          value={codeTextColor}
                          onChange={(e) => setCodeTextColor(e.target.value)}
                          className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent"
                        />
                      </div>
                    )}
                  </div>

                  {/* Bleed / Cut Marks & Paper Sheet Preset */}
                  <div className="space-y-2.5 border-t border-border pt-3 text-xs font-semibold">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-ink">{isId ? 'Tampilkan Garis Bantu' : 'Show Preview Guides'}</span>
                      <input
                        type="checkbox"
                        checked={showGuidesPreview}
                        onChange={(e) => setShowGuidesPreview(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-ink">
                        {isId ? 'Bleed & Crop Marks Export' : 'Export Bleed & Crop Marks'}
                      </span>
                      <input
                        type="checkbox"
                        checked={includeBleedMarks}
                        onChange={(e) => setIncludeBleedMarks(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-ink">
                        {isId ? 'Sertakan Garis Sobek di Export' : 'Include Guides in Export'}
                      </span>
                      <input
                        type="checkbox"
                        checked={includeGuidesInExport}
                        onChange={(e) => setIncludeGuidesInExport(e.target.checked)}
                        className="h-4 w-4 accent-brand"
                      />
                    </label>

                    <div className="pt-1">
                      <p className="mb-1.5 text-[11px] font-bold text-muted">
                        {isId ? 'Ukuran Kertas Imposisi' : 'Print Sheet Paper'}
                      </p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(Object.keys(PAPER_PRESETS) as PaperPresetId[]).map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setPaperPreset(pid)}
                            className={`h-8 rounded-full border text-[11px] font-bold uppercase transition-colors ${
                              paperPreset === pid
                                ? 'border-brand bg-brand text-white'
                                : 'border-border bg-surface2 text-muted hover:text-ink'
                            }`}
                          >
                            {pid === 'a3plus' ? 'A3+' : pid}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT EXPANSIVE LIVE MOCKUP WORKBENCH */}
          <section className="flex min-h-[540px] flex-col rounded-[22px] border border-border bg-surface2/45 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Move className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                <span>
                  {isId
                    ? 'Geser kotak barcode langsung di mockup · Ekspor otomatis 300 DPI'
                    : 'Drag barcode box directly on mockup · Exports crisp 300 DPI'}
                </span>
              </span>
              <span className="font-mono text-ink">{activeCode}</span>
            </div>

            {/* Centered Live Physical Ticket Mockup with External Safe-Zone Labels */}
            <div className="my-auto flex w-full flex-col items-center justify-center py-8">
              <div
                className="relative w-full"
                style={{
                  maxWidth: isWideWristband ? '920px' : isPortraitTicket ? '340px' : '740px',
                }}
              >
                {/* Clean External Guide Callouts Above Trim Edge (Zero Overlap!) */}
                {showGuidesPreview && template.guides.length > 0 && (
                  <div className="pointer-events-none relative mb-2 h-4 w-full">
                    {template.guides.map((g, i) => {
                      if (g.type === 'perforation-v') {
                        return (
                          <span
                            key={i}
                            className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold uppercase tracking-wider text-muted"
                            style={{ left: `${g.x * 100}%` }}
                          >
                            {g.label[langId]}
                          </span>
                        );
                      }
                      if ((g.type === 'adhesive' || g.type === 'clasp') && g.w) {
                        const centerPct = (g.x + g.w / 2) * 100;
                        return (
                          <span
                            key={i}
                            className={`absolute bottom-0 whitespace-nowrap text-[9px] font-bold uppercase tracking-wider text-muted ${
                              g.x < 0.5 ? 'left-0' : 'right-0'
                            }`}
                            style={
                              centerPct > 12 && centerPct < 88
                                ? { left: `${centerPct}%`, transform: 'translateX(-50%)' }
                                : undefined
                            }
                          >
                            {g.label[langId]}
                          </span>
                        );
                      }
                      return null;
                    })}
                  </div>
                )}

                <div
                  ref={mockupRef}
                  className="relative w-full select-none overflow-hidden shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
                  style={{
                    aspectRatio: aspectRatioCss,
                    borderRadius: `${Math.min(16, template.cornerRadiusMm * 3)}px`,
                    backgroundColor: baseBgColor,
                  }}
                >
                  {/* Artwork Layer */}
                  {artworkUrl ? (
                    <img
                      src={artworkUrl}
                      alt="Ticket artwork preview"
                      draggable={false}
                      className="pointer-events-none h-full w-full"
                      style={{
                        objectFit: artworkFit,
                        transform: `translate(${artworkOffsetX * 22}%, ${artworkOffsetY * 22}%) scale(${artworkZoom})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  ) : (
                    <div className="pointer-events-none h-full w-full bg-gradient-to-br from-[#1B143D] via-[#3E1E94] to-[#120C29]" />
                  )}

                  {/* Safe-Zone Constrained Placeholder OR Optional Text Stamp (Mathematically Never Overlaps!) */}
                  <div
                    className={`pointer-events-none absolute flex flex-col overflow-hidden ${
                      safe.vAlign === 'center' ? 'justify-center' : 'justify-start'
                    } ${safe.align === 'center' ? 'items-center text-center' : 'items-start text-left'}`}
                    style={{
                      left: `${safe.left * 100}%`,
                      top: `${safe.top * 100}%`,
                      width: `${(safe.right - safe.left) * 100}%`,
                      height: `${(safe.bottom - safe.top) * 100}%`,
                    }}
                  >
                    {overlayTitle || overlaySubtitle ? (
                      <div className="max-w-full" style={{ color: overlayTextColor }}>
                        {overlayTitle && (
                          <p
                            className={`max-w-full truncate font-extrabold leading-tight tracking-tight ${
                              isWideWristband
                                ? 'text-xs sm:text-sm'
                                : isPortraitTicket
                                  ? 'text-lg sm:text-xl'
                                  : 'text-base sm:text-2xl'
                            }`}
                          >
                            {overlayTitle}
                          </p>
                        )}
                        {overlaySubtitle && !isWideWristband && (
                          <p className="mt-1 max-w-full truncate text-[11px] font-semibold opacity-85 sm:text-xs">
                            {overlaySubtitle}
                          </p>
                        )}
                      </div>
                    ) : !artworkUrl ? (
                      <div className="max-w-full">
                        {isWideWristband ? (
                          <p className="truncate text-[10px] font-bold uppercase tracking-wider text-lime/90 sm:text-xs">
                            {template.shortName} · {template.widthMm}×{template.heightMm}mm ·{' '}
                            <span className="font-semibold normal-case text-white/80">
                              {isId ? 'Upload artwork di tab Artwork' : 'Upload artwork in Artwork tab'}
                            </span>
                          </p>
                        ) : (
                          <>
                            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-lime/90 sm:text-[11px]">
                              {template.shortName} · {template.widthMm}×{template.heightMm}mm
                            </p>
                            <p className="mt-1 text-xs font-extrabold leading-snug text-white/95 sm:text-base">
                              {isId ? 'Upload artwork di tab Artwork' : 'Upload artwork in Artwork tab'}
                            </p>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* Structural Print Guides (Clean Dashed Edges Only — No Cramped Inside Text!) */}
                  {showGuidesPreview &&
                    template.guides.map((g, i) => {
                      if (g.type === 'perforation-v') {
                        return (
                          <div
                            key={i}
                            className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-white/60"
                            style={{ left: `${g.x * 100}%` }}
                          />
                        );
                      }
                      if (g.type === 'perforation-h') {
                        return (
                          <div
                            key={i}
                            className="pointer-events-none absolute inset-x-0 flex items-center justify-end border-t-2 border-dashed border-white/60 pr-2"
                            style={{ top: `${g.y * 100}%` }}
                          >
                            <span className="-mt-4 rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/90">
                              {g.label[langId]}
                            </span>
                          </div>
                        );
                      }
                      if (g.type === 'slot-punch' && g.w && g.h) {
                        return (
                          <div
                            key={i}
                            className="pointer-events-none absolute rounded-full border border-black/40 bg-white/90 shadow-inner"
                            style={{
                              left: `${g.x * 100}%`,
                              top: `${g.y * 100}%`,
                              width: `${g.w * 100}%`,
                              height: `${g.h * 100}%`,
                              transform: 'translate(-50%, -50%)',
                            }}
                          />
                        );
                      }
                      if ((g.type === 'adhesive' || g.type === 'clasp') && g.w && g.h) {
                        return (
                          <div
                            key={i}
                            className={`pointer-events-none absolute inset-y-0 bg-black/32 border-white/50 border-dashed ${
                              g.x < 0.5 ? 'border-r' : 'border-l'
                            }`}
                            style={{ left: `${g.x * 100}%`, width: `${g.w * 100}%` }}
                          />
                        );
                      }
                      return null;
                    })}

                  {/* Interactive Draggable Barcode / QR Zone */}
                  <div
                    onPointerDown={handleBarcodePointerDown}
                    onPointerMove={handleBarcodePointerMove}
                    onPointerUp={handleBarcodePointerUp}
                    title={isId ? 'Geser untuk atur posisi barcode' : 'Drag to position barcode'}
                    className={`absolute flex cursor-grab items-center justify-center shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)] ring-2 ring-lime/0 transition-shadow hover:ring-lime active:cursor-grabbing ${
                      isSideBySideQr ? 'flex-row' : 'flex-col'
                    }`}
                    style={{
                      left: `${barcodeZone.x * 100}%`,
                      top: `${barcodeZone.y * 100}%`,
                      width: `${previewBarWidthPct}%`,
                      height: `${previewBarHeightPct}%`,
                      transform: `translate(-50%, -50%) rotate(${barcodeZone.rotation}deg)`,
                      backgroundColor: showQuietZoneBg ? quietZoneColor : 'transparent',
                      padding: `${previewPadPx}px`,
                      gap: `${previewGapPx}px`,
                      borderRadius: `${previewRadiusPx}px`,
                      border: showQuietZoneBg ? '1px solid rgba(0,0,0,0.08)' : 'none',
                      touchAction: 'none',
                    }}
                  >
                    {liveBarcodeDataUrl ? (
                      <img
                        src={liveBarcodeDataUrl}
                        alt={activeCode}
                        draggable={false}
                        className={`pointer-events-none shrink-0 ${
                          barcodeFormat === 'code128' && barcodeSource !== 'upload' && !isSideBySideQr
                            ? 'w-full object-fill'
                            : 'object-contain'
                        }`}
                        style={{
                          width:
                            barcodeFormat === 'code128' &&
                            barcodeSource !== 'upload' &&
                            !isSideBySideQr
                              ? '100%'
                              : `${previewContentWPx}px`,
                          height: `${previewContentHPx}px`,
                        }}
                      />
                    ) : (
                      <div className="pointer-events-none flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-2 text-center text-[#555]">
                        <Upload className="h-4 w-4 opacity-70" aria-hidden="true" />
                        {!isWideWristband && (
                          <span className="text-[9px] font-bold leading-tight">
                            {isId ? 'Upload Barcode' : 'Upload Barcode'}
                          </span>
                        )}
                      </div>
                    )}
                    {showCodeText && (
                      <span
                        className={`pointer-events-none truncate font-mono font-semibold ${
                          isSideBySideQr
                            ? 'min-w-0 flex-1 text-left tracking-wide'
                            : 'block w-full shrink-0 text-center tracking-[0.09em]'
                        }`}
                        style={{
                          color: codeTextColor,
                          height: isSideBySideQr ? undefined : `${previewTextHPx}px`,
                          fontSize: isSideBySideQr
                            ? `${Math.max(7, previewTextHPx)}px`
                            : `${Math.max(7, previewTextHPx * 1.08)}px`,
                          lineHeight: isSideBySideQr ? 1 : `${previewTextHPx * 1.08}px`,
                        }}
                      >
                        {activeCode}
                      </span>
                    )}
                  </div>
                </div>

                {/* Subtle Physical Dimension Ruler Below Mockup */}
                <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-muted tabular-nums">
                  <span>0 mm</span>
                  <span>
                    {template.widthMm} × {template.heightMm} mm · {trimPxW} × {trimPxH} px @ 300 DPI
                  </span>
                  <span>{template.widthMm} mm</span>
                </div>
              </div>
            </div>

            {/* Slim Batch Preview Navigator */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={previewIdx <= 0}
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  aria-label="Previous ticket"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-ink hover:border-brand disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[68px] text-center text-xs font-extrabold tabular-nums text-ink">
                  {previewIdx + 1} / {codes.length}
                </span>
                <button
                  type="button"
                  disabled={previewIdx >= codes.length - 1}
                  onClick={() => setPreviewIdx((i) => Math.min(codes.length - 1, i + 1))}
                  aria-label="Next ticket"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-ink hover:border-brand disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <p className="text-[11px] font-medium text-muted">
                {template.specLabel[langId]} ·{' '}
                {barcodeSource === 'upload'
                  ? isId
                    ? 'Gambar Barcode Lokal'
                    : 'Local Barcode Image'
                  : barcodeFormat === 'qr'
                    ? 'QR Code'
                    : 'Code 128'}
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* OFFLINE PROJECTS MODAL */}
      {projectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={() => setProjectModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isId ? 'Proyek Tiket Offline' : 'Offline Ticket Projects'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[22px] border border-border bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-extrabold text-ink">
                  {isId ? 'Proyek Tiket Offline' : 'Offline Ticket Projects'}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {isId
                    ? 'Disimpan langsung di perangkat ini (artwork, barcode & pengaturan).'
                    : 'Stored directly on this device (artwork, barcodes & settings).'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProjectModalOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Save Current Workspace Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveProjectAs(projectNameDraft, false);
              }}
              className="mt-4 space-y-2.5"
            >
              <label className="block text-[11px] font-bold text-ink">
                {isId ? 'Simpan Desain Saat Ini' : 'Save Current Workspace'}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={projectNameDraft}
                  onChange={(e) => setProjectNameDraft(e.target.value)}
                  placeholder={isId ? 'Contoh: Tiket VIP Day 1' : 'e.g. VIP Concert Day 1'}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink outline-none focus:border-brand"
                />
                {activeProjectId && (
                  <button
                    type="button"
                    disabled={isSavingProject}
                    onClick={() => void handleSaveProjectAs(projectNameDraft, true)}
                    className="h-10 rounded-full border border-border bg-surface2 px-4 text-xs font-bold text-ink hover:border-brand disabled:opacity-50 whitespace-nowrap"
                  >
                    {isId ? 'Timpa' : 'Update'}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSavingProject}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Simpan Baru' : 'Save New'}</span>
                </button>
              </div>
            </form>

            {/* Saved Offline Projects List */}
            <div className="mt-5 border-t border-border pt-4">
              <div className="mb-2.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-ink">
                  {isId ? 'Daftar Proyek Tersimpan' : 'Saved Projects'} ({savedProjects.length})
                </span>
                <button
                  type="button"
                  onClick={handleStartBlankProject}
                  className="inline-flex items-center gap-1 font-bold text-brand hover:underline dark:text-lime"
                >
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Buat Kanvas Baru' : 'New Blank'}</span>
                </button>
              </div>

              {savedProjects.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  {isId
                    ? 'Belum ada proyek tersimpan. Pekerjaan terakhirmu tetap otomatis tersimpan offline.'
                    : 'No named projects yet. Your latest workspace still auto-saves offline.'}
                </p>
              ) : (
                <div className="max-h-[260px] divide-y divide-border overflow-y-auto pr-1">
                  {savedProjects.map((proj) => {
                    const tpl = TEMPLATE_BY_ID[proj.templateId];
                    const itemCount =
                      proj.barcodeSource === 'upload' && proj.uploadedBarcodes?.length
                        ? `${proj.uploadedBarcodes.length} ${isId ? 'gambar' : 'img'}`
                        : `${parseCodesText(proj.codesInput).length} ${isId ? 'kode' : 'codes'}`;
                    const isActive = proj.id === activeProjectId;
                    return (
                      <div
                        key={proj.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-extrabold text-ink">
                            {proj.name}
                            {isActive && (
                              <span className="ml-2 font-semibold text-brand dark:text-lime">
                                · {isId ? 'Aktif' : 'Active'}
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted tabular-nums">
                            {tpl ? tpl.shortName : proj.templateId} · {itemCount} ·{' '}
                            {formatStorageBytes(proj.totalSizeBytes || 0)} ·{' '}
                            {new Date(proj.updatedAt).toLocaleString([], {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleLoadProject(proj)}
                            className="h-8 rounded-full border border-border bg-surface2 px-3.5 text-[11px] font-bold text-ink hover:border-brand hover:text-brand dark:hover:text-lime"
                          >
                            {isId ? 'Buka' : 'Load'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProject(proj)}
                            aria-label={`Delete ${proj.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-red-500/10 hover:text-red-500"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
