export type TicketTemplateId =
  | 'stub-landscape'
  | 'portrait-vip'
  | 'wristband-tyvek'
  | 'wristband-fabric'
  | 'badge-a6'
  | 'card-cr80'
  | 'voucher-mini'
  | 'thermal-pos';

export type BarcodeFormatType = 'qr' | 'code128';

export type BarcodeZonePosition = {
  /** Normalized X center (0..1) relative to trim area width */
  x: number;
  /** Normalized Y center (0..1) relative to trim area height */
  y: number;
  /** Width fraction of trim area (0.04..0.95) for barcode box */
  widthFrac: number;
  /** Height fraction of trim area (0.08..0.95) */
  heightFrac: number;
  /** Rotation in degrees */
  rotation: 0 | 90 | 180 | 270;
};

/** Guaranteed non-overlapping artwork text area inside the trim box (fractions 0..1) */
export interface ContentSafeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  align: 'left' | 'center';
  vAlign: 'top' | 'center';
}

export interface TicketTemplateSafeZone {
  type: 'perforation-v' | 'perforation-h' | 'slot-punch' | 'adhesive' | 'clasp' | 'tear-stub';
  label: { id: string; en: string };
  /** Position/size normalized relative to trim box (0..1) */
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface TicketTemplateSpec {
  id: TicketTemplateId;
  category: 'ticket' | 'wristband' | 'pass' | 'voucher';
  name: { id: string; en: string };
  shortName: string;
  specLabel: { id: string; en: string };
  /** Physical trim width in millimeters */
  widthMm: number;
  /** Physical trim height in millimeters */
  heightMm: number;
  /** Standard print bleed on each side in millimeters */
  bleedMm: number;
  /** Rounded corner radius in mm for die-cut items */
  cornerRadiusMm: number;
  /** Default barcode format suited for this shape */
  defaultFormat: BarcodeFormatType;
  /** Default barcode box placement inside the trim box */
  defaultBarcode: BarcodeZonePosition;
  /** Safe text/logo region strictly clear of guides & default barcode */
  contentSafeRect: ContentSafeRect;
  /** Structural print guides (perforation, punch hole, adhesive/clasp ends) */
  guides: TicketTemplateSafeZone[];
  /** Material note shown in spec line */
  materialHint: { id: string; en: string };
}

export const PRINT_DPI = 300;
export const MM_TO_PX_300 = PRINT_DPI / 25.4;

export function mmToPx(mm: number, dpi: number = PRINT_DPI): number {
  return Math.round((mm * dpi) / 25.4);
}

export function isNarrowBandTemplate(template: TicketTemplateSpec): boolean {
  return template.heightMm <= 26 || template.widthMm / template.heightMm >= 6;
}

export const TICKET_TEMPLATES: TicketTemplateSpec[] = [
  {
    id: 'stub-landscape',
    category: 'ticket',
    name: {
      id: 'Tiket Konser Standar (Stub Sobek)',
      en: 'Standard Concert Ticket (Stub)',
    },
    shortName: 'Concert Stub',
    specLabel: {
      id: 'Standar Event · Perforasi 142 mm',
      en: 'Event Standard · Perf at 142 mm',
    },
    widthMm: 200,
    heightMm: 70,
    bleedMm: 3,
    cornerRadiusMm: 2,
    defaultFormat: 'qr',
    defaultBarcode: {
      x: 0.855,
      y: 0.5,
      widthFrac: 0.22,
      heightFrac: 0.68,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.06,
      top: 0.14,
      right: 0.66,
      bottom: 0.86,
      align: 'left',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'perforation-v',
        label: { id: 'Garis Sobek', en: 'Tear Line' },
        x: 0.71,
        y: 0,
        h: 1,
      },
    ],
    materialHint: {
      id: 'Art Carton 260–310 gsm',
      en: 'Art Carton 260–310 gsm',
    },
  },
  {
    id: 'portrait-vip',
    category: 'ticket',
    name: {
      id: 'Tiket VIP Vertikal (Portrait)',
      en: 'Portrait VIP Ticket',
    },
    shortName: 'Portrait VIP',
    specLabel: {
      id: 'Standar Vertikal · Perforasi 132 mm',
      en: 'Portrait Standard · Perf at 132 mm',
    },
    widthMm: 85,
    heightMm: 175,
    bleedMm: 3,
    cornerRadiusMm: 3,
    defaultFormat: 'code128',
    defaultBarcode: {
      x: 0.5,
      y: 0.878,
      widthFrac: 0.8,
      heightFrac: 0.16,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.09,
      top: 0.1,
      right: 0.91,
      bottom: 0.7,
      align: 'center',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'perforation-h',
        label: { id: 'Garis Sobek', en: 'Tear Line' },
        x: 0,
        y: 0.755,
        w: 1,
      },
    ],
    materialHint: {
      id: 'Art Carton 310 gsm / Matte Laminated',
      en: 'Art Carton 310 gsm / Matte Laminated',
    },
  },
  {
    id: 'wristband-tyvek',
    category: 'wristband',
    name: {
      id: 'Gelang Tyvek / PVC (250 × 20 mm)',
      en: 'Tyvek / PVC Wristband (250 × 20 mm)',
    },
    shortName: 'Tyvek 20mm',
    specLabel: {
      id: 'Gelang Konser Standar · Lem 25 mm',
      en: 'Concert Wristband · 25 mm Adhesive',
    },
    widthMm: 250,
    heightMm: 20,
    bleedMm: 2,
    cornerRadiusMm: 1.5,
    defaultFormat: 'code128',
    defaultBarcode: {
      x: 0.75,
      y: 0.5,
      widthFrac: 0.25,
      heightFrac: 0.76,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.125,
      top: 0.12,
      right: 0.59,
      bottom: 0.88,
      align: 'left',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'adhesive',
        label: { id: 'Area Lem 25mm', en: 'Adhesive 25mm' },
        x: 0,
        y: 0,
        w: 0.1,
        h: 1,
      },
      {
        type: 'adhesive',
        label: { id: 'Overlap', en: 'Overlap' },
        x: 0.91,
        y: 0,
        w: 0.09,
        h: 1,
      },
    ],
    materialHint: {
      id: 'Tyvek / Synthetic Waterproof',
      en: 'Tyvek / Synthetic Waterproof',
    },
  },
  {
    id: 'wristband-fabric',
    category: 'wristband',
    name: {
      id: 'Gelang Kain Festival (250 × 15 mm)',
      en: 'Fabric Festival Wristband (250 × 15 mm)',
    },
    shortName: 'Fabric 15mm',
    specLabel: {
      id: 'Sublimasi Kain · Kunci Ring 20 mm',
      en: 'Sublimation Cloth · 20 mm Clasp',
    },
    widthMm: 250,
    heightMm: 15,
    bleedMm: 2,
    cornerRadiusMm: 1,
    defaultFormat: 'qr',
    defaultBarcode: {
      x: 0.825,
      y: 0.5,
      widthFrac: 0.16,
      heightFrac: 0.82,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.105,
      top: 0.1,
      right: 0.71,
      bottom: 0.9,
      align: 'left',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'clasp',
        label: { id: 'Kunci 20mm', en: 'Clasp 20mm' },
        x: 0,
        y: 0,
        w: 0.08,
        h: 1,
      },
      {
        type: 'clasp',
        label: { id: 'Kunci 20mm', en: 'Clasp 20mm' },
        x: 0.92,
        y: 0,
        w: 0.08,
        h: 1,
      },
    ],
    materialHint: {
      id: 'Satin / Polyester Sublimation + Tag PVC',
      en: 'Satin / Polyester Sublimation + PVC Tag',
    },
  },
  {
    id: 'badge-a6',
    category: 'pass',
    name: {
      id: 'ID Pass / Lanyard Badge A6',
      en: 'Lanyard Badge A6 (105 × 148 mm)',
    },
    shortName: 'Badge A6',
    specLabel: {
      id: 'Standar ISO A6 · Lubang Lanyard Atas',
      en: 'ISO A6 Standard · Top Slot Punch',
    },
    widthMm: 105,
    heightMm: 148,
    bleedMm: 3,
    cornerRadiusMm: 4,
    defaultFormat: 'qr',
    defaultBarcode: {
      x: 0.5,
      y: 0.76,
      widthFrac: 0.44,
      heightFrac: 0.31,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.09,
      top: 0.15,
      right: 0.91,
      bottom: 0.56,
      align: 'center',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'slot-punch',
        label: { id: 'Lubang Tali', en: 'Slot Punch' },
        x: 0.5,
        y: 0.055,
        w: 0.14,
        h: 0.032,
      },
    ],
    materialHint: {
      id: 'PVC 0.76mm / Art Carton + Mika',
      en: 'PVC 0.76mm / Art Carton + Sleeve',
    },
  },
  {
    id: 'card-cr80',
    category: 'pass',
    name: {
      id: 'Kartu ID / PVC Pass (CR80)',
      en: 'PVC ID Pass Card (CR80)',
    },
    shortName: 'CR80 Card',
    specLabel: {
      id: 'ISO/IEC 7810 · Ukuran KTP/ATM',
      en: 'ISO/IEC 7810 · Credit Card Size',
    },
    widthMm: 85.6,
    heightMm: 54,
    bleedMm: 2,
    cornerRadiusMm: 3.18,
    defaultFormat: 'qr',
    defaultBarcode: {
      x: 0.78,
      y: 0.55,
      widthFrac: 0.32,
      heightFrac: 0.52,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.07,
      top: 0.22,
      right: 0.57,
      bottom: 0.88,
      align: 'left',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'slot-punch',
        label: { id: 'Slot', en: 'Slot' },
        x: 0.5,
        y: 0.085,
        w: 0.15,
        h: 0.065,
      },
    ],
    materialHint: {
      id: 'PVC Solid 0.76 mm (UV Print)',
      en: 'Solid PVC 0.76 mm (UV Print)',
    },
  },
  {
    id: 'voucher-mini',
    category: 'voucher',
    name: {
      id: 'Voucher F&B / Merch / RPC',
      en: 'F&B / Merch / RPC Voucher',
    },
    shortName: 'Voucher',
    specLabel: {
      id: 'Standar Kupon Event (150 × 65 mm)',
      en: 'Event Coupon Standard (150 × 65 mm)',
    },
    widthMm: 150,
    heightMm: 65,
    bleedMm: 3,
    cornerRadiusMm: 2,
    defaultFormat: 'code128',
    defaultBarcode: {
      x: 0.79,
      y: 0.5,
      widthFrac: 0.34,
      heightFrac: 0.5,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.06,
      top: 0.14,
      right: 0.53,
      bottom: 0.86,
      align: 'left',
      vAlign: 'center',
    },
    guides: [
      {
        type: 'perforation-v',
        label: { id: 'Batas Arsip', en: 'Stub Cut' },
        x: 0.58,
        y: 0,
        h: 1,
      },
    ],
    materialHint: {
      id: 'Art Paper 150 gsm / Art Carton 210 gsm',
      en: 'Art Paper 150 gsm / Art Carton 210 gsm',
    },
  },
  {
    id: 'thermal-pos',
    category: 'voucher',
    name: {
      id: 'Struk / Tiket Thermal 80 mm',
      en: '80 mm Thermal POS Ticket',
    },
    shortName: 'Thermal 80mm',
    specLabel: {
      id: 'Roll Printer Kasir Standar (80 × 120 mm)',
      en: 'Standard POS Printer Roll (80 × 120 mm)',
    },
    widthMm: 80,
    heightMm: 120,
    bleedMm: 0,
    cornerRadiusMm: 0,
    defaultFormat: 'qr',
    defaultBarcode: {
      x: 0.5,
      y: 0.72,
      widthFrac: 0.48,
      heightFrac: 0.32,
      rotation: 0,
    },
    contentSafeRect: {
      left: 0.09,
      top: 0.09,
      right: 0.91,
      bottom: 0.5,
      align: 'center',
      vAlign: 'center',
    },
    guides: [],
    materialHint: {
      id: 'Kertas Thermal 80 × 80 mm (Hitam Putih)',
      en: '80 mm Thermal Paper Roll',
    },
  },
];

export const TEMPLATE_BY_ID: Record<TicketTemplateId, TicketTemplateSpec> = Object.fromEntries(
  TICKET_TEMPLATES.map((t) => [t.id, t]),
) as Record<TicketTemplateId, TicketTemplateSpec>;

export const SAMPLE_BATCH_CODES = [
  'TIX-2026-VIP-0001',
  'TIX-2026-VIP-0002',
  'TIX-2026-VIP-0003',
  'TIX-2026-REG-0101',
  'TIX-2026-REG-0102',
  'TIX-2026-REG-0103',
];

export const PAPER_PRESETS = {
  a4: { label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  a3: { label: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  a3plus: { label: 'A3+ (329 × 483 mm)', widthMm: 329, heightMm: 483 },
} as const;

export type PaperPresetId = keyof typeof PAPER_PRESETS;
