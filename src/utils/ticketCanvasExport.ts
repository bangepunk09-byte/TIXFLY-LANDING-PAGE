import JsBarcode from 'jsbarcode';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import {
  isNarrowBandTemplate,
  mmToPx,
  PAPER_PRESETS,
  type BarcodeFormatType,
  type BarcodeZonePosition,
  type PaperPresetId,
  type TicketTemplateSpec,
} from '../data/ticketTemplates';

export interface TicketRenderOptions {
  template: TicketTemplateSpec;
  artworkImage: HTMLImageElement | null;
  artworkFit: 'cover' | 'contain';
  artworkZoom: number;
  artworkOffsetX: number; // -1..1
  artworkOffsetY: number; // -1..1
  baseBgColor: string;
  barcodeFormat: BarcodeFormatType;
  barcodeZone: BarcodeZonePosition;
  showQuietZoneBg: boolean;
  quietZoneColor: string;
  quietZonePaddingPct: number; // 0..0.2
  showCodeText: boolean;
  codeTextColor: string;
  /** Render bleed margin + corner crop marks */
  includeBleedMarks: boolean;
  /** Render faint structural perforation/slot guides in final export (false recommended for real print) */
  includeGuidesInExport: boolean;
  /** Optional simple header text stamped onto the artwork */
  overlayTitle?: string;
  overlaySubtitle?: string;
  overlayTextColor?: string;
  /** Optional custom uploaded barcode/QR image to stamp instead of generating QR/Code128 */
  customBarcodeImage?: HTMLImageElement | null;
  dpi?: number;
}

export interface BarcodeCardGeometry {
  boxW: number;
  boxH: number;
  pad: number;
  contentW: number;
  contentH: number;
  textGap: number;
  textH: number;
  sideBySide: boolean;
}

/**
 * Shared scale-invariant layout math (works identically in mm for live preview and px for 300 DPI export)
 * so top, right, bottom, and left white quiet-zone margins stay visually identical.
 */
export function computeBarcodeCardGeometry(params: {
  rawW: number;
  rawH: number;
  barcodeFormat: BarcodeFormatType;
  isNarrowBand: boolean;
  showCodeText: boolean;
  quietZonePaddingPct: number;
  customImageRatio?: number | null;
}): BarcodeCardGeometry {
  const {
    rawW,
    rawH,
    barcodeFormat,
    isNarrowBand,
    showCodeText,
    quietZonePaddingPct,
    customImageRatio = null,
  } = params;

  const padRatio = Math.min(0.18, Math.max(0.02, quietZonePaddingPct));
  const slotMin = Math.min(rawW, rawH);
  const pad = slotMin * padRatio;

  const isCustomSideBySide =
    isNarrowBand && showCodeText && customImageRatio != null && customImageRatio <= 1.35;
  const isQrSideBySide =
    isNarrowBand && showCodeText && customImageRatio == null && barcodeFormat === 'qr';

  if (isCustomSideBySide || isQrSideBySide) {
    const innerH = Math.max(slotMin * 0.25, rawH - pad * 2);
    const ratio = customImageRatio ?? 1;
    const contentW = Math.min(innerH * ratio, rawW * 0.46);
    const contentH = contentW / ratio;
    return {
      boxW: rawW,
      boxH: rawH,
      pad,
      contentW,
      contentH,
      textGap: pad * 0.7,
      textH: innerH * 0.36,
      sideBySide: true,
    };
  }

  // Standard QR code (tight symmetric white border around QR + optional serial text)
  if (customImageRatio == null && barcodeFormat === 'qr') {
    const textGap = showCodeText ? Math.max(slotMin * 0.03, pad * 0.34) : 0;
    const textH = showCodeText ? slotMin * 0.072 : 0;
    const qrSide = Math.max(
      slotMin * 0.25,
      Math.min(rawW - pad * 2, rawH - pad * 2 - textGap - textH),
    );
    return {
      boxW: qrSide + pad * 2,
      boxH: qrSide + textGap + textH + pad * 2,
      pad,
      contentW: qrSide,
      contentH: qrSide,
      textGap,
      textH,
      sideBySide: false,
    };
  }

  // Custom uploaded image (preserve aspect ratio with identical 4-sided quiet-zone margins)
  if (customImageRatio != null) {
    const textGap = showCodeText ? Math.max(slotMin * 0.03, pad * 0.34) : 0;
    const textH = showCodeText ? slotMin * 0.072 : 0;
    const availW = Math.max(slotMin * 0.25, rawW - pad * 2);
    const availH = Math.max(slotMin * 0.25, rawH - pad * 2 - textGap - textH);
    let contentW = availW;
    let contentH = availH;
    if (customImageRatio > availW / availH) {
      contentH = availW / customImageRatio;
    } else {
      contentW = availH * customImageRatio;
    }
    return {
      boxW: contentW + pad * 2,
      boxH: contentH + textGap + textH + pad * 2,
      pad,
      contentW,
      contentH,
      textGap,
      textH,
      sideBySide: false,
    };
  }

  // 1D Code 128 barcode
  const textGap = showCodeText ? Math.max(slotMin * 0.025, pad * 0.28) : 0;
  const textH = showCodeText ? Math.max(slotMin * 0.075, isNarrowBand ? rawH * 0.18 : rawH * 0.11) : 0;
  const innerW = Math.max(slotMin * 0.3, rawW - pad * 2);
  const innerH = Math.max(slotMin * 0.25, rawH - pad * 2 - textGap - textH);
  return {
    boxW: rawW,
    boxH: rawH,
    pad,
    contentW: innerW,
    contentH: innerH,
    textGap,
    textH,
    sideBySide: false,
  };
}

/** Generate a crisp QR code canvas at exact square pixel dimension */
export async function generateQrCanvas(
  code: string,
  sizePx: number,
  marginModules: number = 0,
): Promise<HTMLCanvasElement> {
  const safeSize = Math.max(512, Math.round(sizePx));
  const canvas = document.createElement('canvas');
  canvas.width = safeSize;
  canvas.height = safeSize;
  await QRCode.toCanvas(canvas, code || 'TIXFLY-SAMPLE', {
    width: safeSize,
    margin: marginModules,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#111111',
      light: '#ffffff00',
    },
  });
  return canvas;
}

/** Generate an infinitely sharp SVG QR data URL for live preview (zero aliasing!) */
export async function generateQrSvgDataUrl(
  code: string,
  marginModules: number = 0,
): Promise<string> {
  const svg = await QRCode.toString(code || 'TIXFLY-SAMPLE', {
    type: 'svg',
    margin: marginModules,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#111111',
      light: '#00000000',
    },
  });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Generate a crisp Code128 1D barcode canvas at high resolution */
export function generateCode128Canvas(
  code: string,
  targetWidthPx: number,
  targetHeightPx: number,
  marginPx: number = 0,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const safeCode = (code || 'TIXFLY-SAMPLE').trim().slice(0, 64);
  try {
    JsBarcode(canvas, safeCode, {
      format: 'CODE128',
      displayValue: false,
      background: 'transparent',
      lineColor: '#111111',
      margin: marginPx,
      width: Math.max(3, Math.round(targetWidthPx / Math.max(70, safeCode.length * 10))),
      height: Math.max(120, Math.round(targetHeightPx)),
    });
  } catch {
    JsBarcode(canvas, 'TIXFLY-ERR', {
      format: 'CODE128',
      displayValue: false,
      background: 'transparent',
      lineColor: '#111111',
      margin: marginPx,
      width: 4,
      height: Math.max(120, Math.round(targetHeightPx)),
    });
  }
  return canvas;
}

/** Compute artwork source/destination rect supporting cover/contain + zoom + pan */
function drawArtworkLayer(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain',
  zoom: number,
  offsetX: number,
  offsetY: number,
  bgColor: string,
) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, w, h);

  if (!img || !img.naturalWidth || !img.naturalHeight) {
    // Clean neutral default blueprint gradient if user hasn't uploaded artwork yet
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#1B143D');
    grad.addColorStop(0.55, '#3E1E94');
    grad.addColorStop(1, '#120C29');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle geometric accent lines
    ctx.save();
    ctx.strokeStyle = 'rgba(182, 245, 27, 0.22)';
    ctx.lineWidth = Math.max(1, h * 0.008);
    const pad = Math.min(w, h) * 0.08;
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);
    ctx.restore();
    return;
  }

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;

  if (fit === 'cover') {
    if (imgRatio > boxRatio) {
      drawH = h * zoom;
      drawW = drawH * imgRatio;
    } else {
      drawW = w * zoom;
      drawH = drawW / imgRatio;
    }
  } else {
    if (imgRatio > boxRatio) {
      drawW = w * zoom;
      drawH = drawW / imgRatio;
    } else {
      drawH = h * zoom;
      drawW = drawH * imgRatio;
    }
  }

  const extraX = Math.max(0, (drawW - w) * 0.5);
  const extraY = Math.max(0, (drawH - h) * 0.5);
  const drawX = x + (w - drawW) * 0.5 + offsetX * Math.max(extraX, w * 0.22);
  const drawY = y + (h - drawH) * 0.5 + offsetY * Math.max(extraY, h * 0.22);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

/** Draw structural crop marks outside the trim box */
function drawCropMarks(
  ctx: CanvasRenderingContext2D,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  bleedPx: number,
) {
  if (bleedPx <= 0) return;
  const markLen = Math.max(8, bleedPx * 0.85);
  const gap = Math.max(2, bleedPx * 0.18);

  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = Math.max(1, bleedPx * 0.045);

  const corners = [
    [trimX, trimY, -1, -1],
    [trimX + trimW, trimY, 1, -1],
    [trimX, trimY + trimH, -1, 1],
    [trimX + trimW, trimY + trimH, 1, 1],
  ] as const;

  for (const [cx, cy, dx, dy] of corners) {
    // Horizontal tick
    ctx.beginPath();
    ctx.moveTo(cx + dx * gap, cy);
    ctx.lineTo(cx + dx * (gap + markLen), cy);
    ctx.stroke();
    // Vertical tick
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * gap);
    ctx.lineTo(cx, cy + dy * (gap + markLen));
    ctx.stroke();
  }
  ctx.restore();
}

function drawTemplateGuides(
  ctx: CanvasRenderingContext2D,
  template: TicketTemplateSpec,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
) {
  ctx.save();
  for (const g of template.guides) {
    if (g.type === 'perforation-v') {
      const gx = trimX + g.x * trimW;
      ctx.setLineDash([Math.max(4, trimH * 0.025), Math.max(4, trimH * 0.02)]);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(1.5, trimW * 0.0022);
      ctx.beginPath();
      ctx.moveTo(gx, trimY);
      ctx.lineTo(gx, trimY + trimH);
      ctx.stroke();
    } else if (g.type === 'perforation-h') {
      const gy = trimY + g.y * trimH;
      ctx.setLineDash([Math.max(4, trimW * 0.025), Math.max(4, trimW * 0.02)]);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = Math.max(1.5, trimH * 0.0022);
      ctx.beginPath();
      ctx.moveTo(trimX, gy);
      ctx.lineTo(trimX + trimW, gy);
      ctx.stroke();
    } else if (g.type === 'slot-punch' && g.w && g.h) {
      const pw = g.w * trimW;
      const ph = g.h * trimH;
      const px = trimX + g.x * trimW - pw / 2;
      const py = trimY + g.y * trimH - ph / 2;
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.strokeStyle = 'rgba(17,17,17,0.5)';
      ctx.lineWidth = Math.max(1, ph * 0.08);
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, ph / 2);
      ctx.fill();
      ctx.stroke();
    } else if ((g.type === 'adhesive' || g.type === 'clasp') && g.w && g.h) {
      const zx = trimX + g.x * trimW;
      const zy = trimY + g.y * trimH;
      const zw = g.w * trimW;
      const zh = g.h * trimH;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(zx, zy, zw, zh);
      ctx.setLineDash([Math.max(4, zh * 0.08), Math.max(3, zh * 0.06)]);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, zh * 0.02);
      const edgeX = g.x < 0.5 ? zx + zw : zx;
      ctx.beginPath();
      ctx.moveTo(edgeX, zy);
      ctx.lineTo(edgeX, zy + zh);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Render one complete print-ready ticket onto an HTMLCanvasElement at exact DPI.
 */
export async function renderTicketToCanvas(
  code: string,
  options: TicketRenderOptions,
): Promise<HTMLCanvasElement> {
  const dpi = options.dpi ?? 300;
  const { template, barcodeFormat, barcodeZone } = options;

  const trimW = mmToPx(template.widthMm, dpi);
  const trimH = mmToPx(template.heightMm, dpi);
  const bleedPx = options.includeBleedMarks ? mmToPx(template.bleedMm, dpi) : 0;
  const extraMarkPad = options.includeBleedMarks && template.bleedMm > 0 ? mmToPx(4, dpi) : 0;

  const canvasW = trimW + bleedPx * 2 + extraMarkPad * 2;
  const canvasH = trimH + bleedPx * 2 + extraMarkPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // White paper background outside bleed marks
  if (extraMarkPad > 0) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  const artX = extraMarkPad;
  const artY = extraMarkPad;
  const artW = trimW + bleedPx * 2;
  const artH = trimH + bleedPx * 2;
  const trimX = extraMarkPad + bleedPx;
  const trimY = extraMarkPad + bleedPx;

  // 1. Draw artwork across bleed+trim area (or rounded trim if no bleed)
  drawArtworkLayer(
    ctx,
    options.artworkImage,
    artX,
    artY,
    artW,
    artH,
    options.artworkFit,
    options.artworkZoom,
    options.artworkOffsetX,
    options.artworkOffsetY,
    options.baseBgColor,
  );

  // 2. Optional clean overlay text strictly inside template.contentSafeRect (zero overlap!)
  const isNarrowBand = isNarrowBandTemplate(template);
  if (options.overlayTitle || options.overlaySubtitle) {
    const safe = template.contentSafeRect;
    const safeX = trimX + safe.left * trimW;
    const safeY = trimY + safe.top * trimH;
    const safeW = Math.max(20, (safe.right - safe.left) * trimW);
    const safeH = Math.max(16, (safe.bottom - safe.top) * trimH);
    const tx = safe.align === 'center' ? safeX + safeW / 2 : safeX;

    ctx.save();
    ctx.beginPath();
    ctx.rect(safeX, safeY, safeW, safeH);
    ctx.clip();
    ctx.fillStyle = options.overlayTextColor || '#FFFFFF';
    ctx.textAlign = safe.align;
    ctx.textBaseline = 'middle';

    const titleSize = Math.round(
      isNarrowBand ? safeH * 0.5 : Math.min(safeW * 0.14, safeH * 0.24),
    );
    const subSize = Math.round(titleSize * 0.48);

    if (options.overlayTitle && (!options.overlaySubtitle || isNarrowBand)) {
      ctx.font = `800 ${titleSize}px "Inter", system-ui, sans-serif`;
      ctx.fillText(options.overlayTitle, tx, safeY + safeH / 2, safeW);
    } else if (options.overlayTitle && options.overlaySubtitle) {
      const gap = titleSize * 0.25;
      const totalH = titleSize + gap + subSize;
      const startY = safeY + (safeH - totalH) / 2;
      ctx.font = `800 ${titleSize}px "Inter", system-ui, sans-serif`;
      ctx.fillText(options.overlayTitle, tx, startY + titleSize / 2, safeW);
      ctx.globalAlpha = 0.85;
      ctx.font = `600 ${subSize}px "Inter", system-ui, sans-serif`;
      ctx.fillText(options.overlaySubtitle, tx, startY + titleSize + gap + subSize / 2, safeW);
    } else if (options.overlaySubtitle) {
      ctx.font = `600 ${subSize}px "Inter", system-ui, sans-serif`;
      ctx.fillText(options.overlaySubtitle, tx, safeY + safeH / 2, safeW);
    }
    ctx.restore();
  }

  // 3. Render Barcode or QR Code inside trim-normalized slot with symmetric 4-sided quiet-zone margins
  const boxCenterX = trimX + barcodeZone.x * trimW;
  const boxCenterY = trimY + barcodeZone.y * trimH;
  const rawBoxW = barcodeZone.widthFrac * trimW;
  const rawBoxH = barcodeZone.heightFrac * trimH;

  const customImg =
    options.customBarcodeImage && options.customBarcodeImage.naturalWidth > 0
      ? options.customBarcodeImage
      : null;
  const customImageRatio = customImg
    ? customImg.naturalWidth / Math.max(1, customImg.naturalHeight)
    : null;

  const geom = computeBarcodeCardGeometry({
    rawW: rawBoxW,
    rawH: rawBoxH,
    barcodeFormat,
    isNarrowBand,
    showCodeText: options.showCodeText,
    quietZonePaddingPct: options.quietZonePaddingPct,
    customImageRatio,
  });

  const { boxW, boxH, pad, contentW, contentH, textH, sideBySide } = geom;

  ctx.save();
  ctx.translate(boxCenterX, boxCenterY);
  ctx.rotate((barcodeZone.rotation * Math.PI) / 180);

  if (options.showQuietZoneBg) {
    ctx.fillStyle = options.quietZoneColor || '#FFFFFF';
    const r = Math.min(boxW, boxH) * 0.08;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, r);
    ctx.fill();
  }

  const innerQrMargin = options.showQuietZoneBg ? 0 : 1;
  const innerBarMargin = options.showQuietZoneBg ? 0 : 4;

  if (customImg) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (sideBySide) {
      ctx.drawImage(customImg, -boxW / 2 + pad, -contentH / 2, contentW, contentH);
      const textLeft = -boxW / 2 + pad + contentW + geom.textGap;
      const textMaxW = Math.max(16, boxW / 2 - pad - textLeft);
      ctx.fillStyle = options.codeTextColor || '#111111';
      ctx.font = `700 ${Math.max(9, Math.round(textH))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, textLeft, 0, textMaxW);
    } else {
      ctx.drawImage(customImg, -contentW / 2, -boxH / 2 + pad, contentW, contentH);
      if (options.showCodeText) {
        ctx.fillStyle = options.codeTextColor || '#111111';
        const fontSize = Math.max(
          9,
          Math.min(Math.round(textH * 1.12), Math.round((boxW - pad * 2) / Math.max(8, code.length * 0.65))),
        );
        ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(code, 0, boxH / 2 - pad, boxW - pad * 2);
      }
    }
  } else if (sideBySide) {
    const qrCanvas = await generateQrCanvas(code, contentW * 1.4, innerQrMargin);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, -boxW / 2 + pad, -contentH / 2, contentW, contentH);

    const textLeft = -boxW / 2 + pad + contentW + geom.textGap;
    const textMaxW = Math.max(16, boxW / 2 - pad - textLeft);
    ctx.fillStyle = options.codeTextColor || '#111111';
    ctx.font = `700 ${Math.max(9, Math.round(textH))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, textLeft, 0, textMaxW);
  } else {
    if (barcodeFormat === 'qr') {
      const qrCanvas = await generateQrCanvas(code, contentW * 1.25, innerQrMargin);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrCanvas, -contentW / 2, -boxH / 2 + pad, contentW, contentH);
    } else {
      const barCanvas = generateCode128Canvas(code, contentW, contentH, innerBarMargin);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(barCanvas, -contentW / 2, -boxH / 2 + pad, contentW, contentH);
    }

    if (options.showCodeText) {
      ctx.fillStyle = options.codeTextColor || '#111111';
      const fontSize = Math.max(
        8,
        Math.min(
          Math.round(textH * (barcodeFormat === 'qr' ? 1.15 : 0.92)),
          Math.round((boxW - pad * 2) / Math.max(8, code.length * 0.65)),
        ),
      );
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(code, 0, boxH / 2 - pad, boxW - pad * 2);
    }
  }
  ctx.restore();

  // 4. Optional structural guides (perforation / slot / adhesive ends)
  if (options.includeGuidesInExport) {
    drawTemplateGuides(ctx, template, trimX, trimY, trimW, trimH);
  }

  // 5. Optional outer crop marks for print shop cutting
  if (options.includeBleedMarks && template.bleedMm > 0) {
    drawCropMarks(ctx, trimX, trimY, trimW, trimH, bleedPx);
  }

  return canvas;
}

export interface ImpositionSheetResult {
  pageCanvases: HTMLCanvasElement[];
  perPage: number;
  cols: number;
  rows: number;
  paperLabel: string;
}

/**
 * Tile multiple finalized tickets onto standard A4 / A3 / A3+ print sheets with crop marks.
 */
export async function renderImpositionSheets(
  codes: string[],
  options: TicketRenderOptions,
  paperId: PaperPresetId = 'a4',
  perItemBarcodeImages?: Array<HTMLImageElement | null>,
): Promise<ImpositionSheetResult> {
  const sheetDpi = 200; // Crisp press-ready PDF/PNG sheet while keeping browser memory fast
  const paper = PAPER_PRESETS[paperId];
  const sheetW = mmToPx(paper.widthMm, sheetDpi);
  const sheetH = mmToPx(paper.heightMm, sheetDpi);
  const marginPx = mmToPx(8, sheetDpi);
  const gapPx = mmToPx(4, sheetDpi);

  const ticketW = mmToPx(options.template.widthMm, sheetDpi);
  const ticketH = mmToPx(options.template.heightMm, sheetDpi);

  const usableW = sheetW - marginPx * 2;
  const usableH = sheetH - marginPx * 2;

  const cols = Math.max(1, Math.floor((usableW + gapPx) / (ticketW + gapPx)));
  const rows = Math.max(1, Math.floor((usableH + gapPx) / (ticketH + gapPx)));
  const perPage = cols * rows;

  const totalPages = Math.ceil(codes.length / perPage);
  const pageCanvases: HTMLCanvasElement[] = [];

  for (let p = 0; p < totalPages; p++) {
    const sheet = document.createElement('canvas');
    sheet.width = sheetW;
    sheet.height = sheetH;
    const ctx = sheet.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sheetW, sheetH);

    // Subtle sheet header info
    ctx.fillStyle = '#666666';
    ctx.font = `600 ${Math.round(sheetDpi * 0.1)}px "Inter", system-ui, sans-serif`;
    ctx.fillText(
      `TixFly Print Sheet · ${options.template.shortName} (${options.template.widthMm}×${options.template.heightMm}mm) · ${paper.label} · Page ${p + 1}/${totalPages}`,
      marginPx,
      marginPx * 0.58,
    );

    const gridW = cols * ticketW + (cols - 1) * gapPx;
    const gridH = rows * ticketH + (rows - 1) * gapPx;
    const startX = (sheetW - gridW) / 2;
    const startY = (sheetH - gridH) / 2 + mmToPx(2, sheetDpi);

    const sliceStart = p * perPage;
    const slice = codes.slice(sliceStart, sliceStart + perPage);
    for (let i = 0; i < slice.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const dx = startX + col * (ticketW + gapPx);
      const dy = startY + row * (ticketH + gapPx);

      const ticketCanvas = await renderTicketToCanvas(slice[i], {
        ...options,
        customBarcodeImage: perItemBarcodeImages?.[sliceStart + i] ?? options.customBarcodeImage,
        includeBleedMarks: false,
        includeGuidesInExport: true,
        dpi: sheetDpi,
      });

      ctx.drawImage(ticketCanvas, dx, dy, ticketW, ticketH);

      // Thin cut border & corner tick marks for guillotine cutting
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx, dy, ticketW, ticketH);
      ctx.restore();
    }

    pageCanvases.push(sheet);
  }

  return {
    pageCanvases,
    perPage,
    cols,
    rows,
    paperLabel: paper.label,
  };
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function sanitizeFilename(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'ticket';
}

/** Export every ticket in the batch as individual 300 DPI PNG files inside one ZIP download */
export async function exportBatchZip(
  codes: string[],
  options: TicketRenderOptions,
  onProgress?: (current: number, total: number) => void,
  perItemBarcodeImages?: Array<HTMLImageElement | null>,
): Promise<void> {
  const zip = new JSZip();
  const folderName = `tixfly-${sanitizeFilename(options.template.shortName)}-300dpi`;
  const folder = zip.folder(folderName);
  if (!folder) throw new Error('Unable to create ZIP archive');

  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    onProgress?.(i + 1, codes.length);
    const canvas = await renderTicketToCanvas(code, {
      ...options,
      customBarcodeImage: perItemBarcodeImages?.[i] ?? options.customBarcodeImage,
    });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob) {
      folder.file(`${String(i + 1).padStart(3, '0')}_${sanitizeFilename(code)}.png`, blob);
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${folderName}.zip`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Export multi-page print sheets inside one ZIP or single PNG if 1 page */
export async function exportPrintSheets(
  codes: string[],
  options: TicketRenderOptions,
  paperId: PaperPresetId,
  perItemBarcodeImages?: Array<HTMLImageElement | null>,
): Promise<ImpositionSheetResult> {
  const result = await renderImpositionSheets(codes, options, paperId, perItemBarcodeImages);
  if (result.pageCanvases.length === 1) {
    downloadCanvasPng(
      result.pageCanvases[0],
      `tixfly-sheet-${paperId}-${sanitizeFilename(options.template.shortName)}.png`,
    );
  } else {
    const zip = new JSZip();
    for (let i = 0; i < result.pageCanvases.length; i++) {
      const blob = await new Promise<Blob | null>((resolve) =>
        result.pageCanvases[i].toBlob(resolve, 'image/png'),
      );
      if (blob) {
        zip.file(
          `sheet-${paperId}-page-${String(i + 1).padStart(2, '0')}.png`,
          blob,
        );
      }
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tixfly-sheets-${paperId}-${sanitizeFilename(options.template.shortName)}.zip`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return result;
}
