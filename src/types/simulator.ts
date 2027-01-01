import type { StandardizedSchedule } from '../components/DateTimeRangePicker';
import type { EventCategory } from './tixfly';

export type LandingThemeId = 'purple' | 'lime' | 'midnight' | 'sunset' | 'ocean';
export type SeatPresetId = 'theater' | 'arena' | 'conference' | 'gala';
export type SeatZoneId = 'vvip' | 'vip' | 'regular' | 'economy';
export type TicketPriceMode = 'regular' | 'ihg' | 'old';

export interface SimThemeMeta {
  id: LandingThemeId;
  label: string;
  accent: string;
  accentSoft: string;
  gradientFrom: string;
  gradientTo: string;
  onAccent: string;
}

export const LANDING_THEMES: SimThemeMeta[] = [
  {
    id: 'purple',
    label: 'TixFly Purple',
    accent: '#6043E8',
    accentSoft: 'rgba(96, 67, 232, 0.14)',
    gradientFrom: '#171236',
    gradientTo: '#6043E8',
    onAccent: '#FFFFFF',
  },
  {
    id: 'lime',
    label: 'Electric Lime',
    accent: '#C6FF34',
    accentSoft: 'rgba(198, 255, 52, 0.16)',
    gradientFrom: '#11160A',
    gradientTo: '#3D570A',
    onAccent: '#000000',
  },
  {
    id: 'midnight',
    label: 'Midnight Slate',
    accent: '#94A3B8',
    accentSoft: 'rgba(148, 163, 184, 0.18)',
    gradientFrom: '#090D16',
    gradientTo: '#1E293B',
    onAccent: '#090D16',
  },
  {
    id: 'sunset',
    label: 'Stage Coral',
    accent: '#FF5A79',
    accentSoft: 'rgba(255, 90, 121, 0.16)',
    gradientFrom: '#290E1A',
    gradientTo: '#9D174D',
    onAccent: '#FFFFFF',
  },
  {
    id: 'ocean',
    label: 'Neon Cyan',
    accent: '#22D3EE',
    accentSoft: 'rgba(34, 211, 238, 0.16)',
    gradientFrom: '#081C24',
    gradientTo: '#0E7490',
    onAccent: '#041216',
  },
];

export const ZONE_META: Record<
  SeatZoneId,
  { label: string; color: string; bgSoft: string; priceMultiplier: number }
> = {
  vvip: { label: 'VVIP', color: '#C6FF34', bgSoft: 'rgba(198,255,52,0.18)', priceMultiplier: 2.2 },
  vip: { label: 'VIP', color: '#6043E8', bgSoft: 'rgba(96,67,232,0.22)', priceMultiplier: 1.5 },
  regular: { label: 'Regular', color: '#38BDF8', bgSoft: 'rgba(56,189,248,0.18)', priceMultiplier: 1 },
  economy: { label: 'Economy', color: '#94A3B8', bgSoft: 'rgba(148,163,184,0.18)', priceMultiplier: 0.75 },
};

export interface SeatmapConfig {
  preset: SeatPresetId;
  rows: number;
  cols: number;
  aisles: number;
  tables: number;
  seatsPerTable: number;
  rowZones: Record<number, SeatZoneId>;
}

export interface SimTicketCategory {
  id: string;
  name: string;
  quantity: number;
  price: number;
  description: string;
  hashtag: string;
  sellingStart: string;
  sellingEnd: string;
  dynamicPrice: boolean;
  point: boolean;
  bundling: boolean;
  showQuota: boolean;
  multipleRedeem: boolean;
  addon: boolean;
  priceMode: TicketPriceMode;
  ots: boolean;
  multiTap: boolean;
  ticketImage?: string;
  wristbandImage?: string;
  lanyardImage?: string;
}

export interface SimulatorToggles {
  withUniquePhone: boolean;
  sendTicketWa: boolean;
  chargeWaFeeToCustomer: boolean;
  sendTicketEmail: boolean;
  sendEmailToAttendee: boolean;
  refundableEvent: boolean;
  refundFeeChargedToClient: boolean;
  adminFeeRefundable: boolean;
  chargePlatformFeeToCustomer: boolean;
  dynamicInstructor: boolean;
  manualRedeem: boolean;
  withSeatingPlan: boolean;
  minimalAttendee: boolean;
  reminder: boolean;
  curationEvent: boolean;
  needValidation: boolean;
  customPaymentMethod: boolean;
  multipleFormRegistration: boolean;
  cinemaMode: boolean;
  redeemIncludeBindingTicket: boolean;
  rpcDashboard: boolean;
  racePackCollection: boolean;
}

export const REGISTRATION_FIELD_OPTIONS = [
  'Name',
  'Phone Number',
  'Email',
  'Age',
  'Birth Date',
  'T-shirt Size',
  'Nama Organisasi',
  'Jabatan di Organisasi',
  'Nama PT',
  'Jabatan',
  'Upload KTP',
  'Nama Kontak Darurat',
  'Nomor Kontak Darurat',
  'Ukuran Jersey',
  'Upload Foto',
  'Sesi',
  'Upload CV',
  'Informasi Pendidikan',
  'Tujuan Karir',
  'Consent Privacy Data',
] as const;

export type RegistrationField = (typeof REGISTRATION_FIELD_OPTIONS)[number];

export interface SimulatorState {
  // Basic & branding
  eventName: string;
  category: EventCategory;
  slug: string;
  location: string;
  city: string;
  eventTag: string;
  eventType: 'Offline' | 'Online' | 'Hybrid';
  description: string;
  terms: string;
  thumbnail?: string;
  banner?: string;
  landingTheme: LandingThemeId;

  // Schedules
  eventSchedule: StandardizedSchedule;
  regStartDate: string;
  regEndDate: string;
  openGateTime: string;
  closeGateTime: string;

  // Ticketing & Fees
  ticketType: 'Ticket' | 'Voucher' | 'Pass' | 'Seat Ticket';
  limitQtyPerTx: number;
  taxName: string;
  taxPercentage: number;
  serviceFeeName: string;
  serviceFeeType: 'fix' | 'percent';
  serviceFeeAmount: number;

  // Toggles & Forms
  toggles: SimulatorToggles;
  patronFields: string[];
  attendeeFields: string[];

  // Ticket Categories
  categories: SimTicketCategory[];

  // Seatmap
  seatmap: SeatmapConfig;
}

export const DEFAULT_SIMULATOR_STATE: SimulatorState = {
  eventName: 'Jazz Love Fest 2027',
  category: 'Music & Concerts',
  slug: 'jazz-love-fest-2027',
  location: 'Istora Senayan, GBK',
  city: 'Jakarta',
  eventTag: 'Featured',
  eventType: 'Offline',
  description:
    'An unforgettable night of live contemporary jazz, soulful vocals, and curated culinary stalls under the lights of Senayan.',
  terms:
    '1. Valid QR e-ticket is required for single entry.\n2. Doors open 90 minutes before first set.\n3. Purchased tickets follow the selected refund policy.',
  landingTheme: 'purple',

  eventSchedule: {
    startDate: '2027-03-06',
    endDate: '2027-03-06',
    startTime: '16:00',
    endTime: '22:30',
    timezone: 'WIB',
  },
  regStartDate: '2027-01-10',
  regEndDate: '2027-03-06',
  openGateTime: '15:00',
  closeGateTime: '21:30',

  ticketType: 'Ticket',
  limitQtyPerTx: 4,
  taxName: 'PB1 Tax',
  taxPercentage: 0,
  serviceFeeName: 'Platform Fee',
  serviceFeeType: 'fix',
  serviceFeeAmount: 3000,

  toggles: {
    withUniquePhone: false,
    sendTicketWa: true,
    chargeWaFeeToCustomer: false,
    sendTicketEmail: true,
    sendEmailToAttendee: false,
    refundableEvent: false,
    refundFeeChargedToClient: false,
    adminFeeRefundable: false,
    chargePlatformFeeToCustomer: true,
    dynamicInstructor: false,
    manualRedeem: false,
    withSeatingPlan: true,
    minimalAttendee: false,
    reminder: true,
    curationEvent: false,
    needValidation: false,
    customPaymentMethod: false,
    multipleFormRegistration: false,
    cinemaMode: false,
    redeemIncludeBindingTicket: false,
    rpcDashboard: false,
    racePackCollection: false,
  },
  patronFields: ['Name', 'Phone Number', 'Email'],
  attendeeFields: ['Name', 'Phone Number', 'Email'],

  categories: [
    {
      id: 'cat-1',
      name: 'Early Bird Festival',
      quantity: 250,
      price: 95000,
      description: 'General standing access with fast QR check-in.',
      hashtag: '#JazzNight',
      sellingStart: '2027-01-10',
      sellingEnd: '2027-02-20',
      dynamicPrice: false,
      point: false,
      bundling: false,
      showQuota: true,
      multipleRedeem: false,
      addon: false,
      priceMode: 'regular',
      ots: true,
      multiTap: false,
    },
    {
      id: 'cat-2',
      name: 'VIP Lounge Pass',
      quantity: 120,
      price: 350000,
      description: 'Front-stage seated deck, priority lane & drink voucher.',
      hashtag: '#VIPJazz',
      sellingStart: '2027-01-10',
      sellingEnd: '2027-03-06',
      dynamicPrice: false,
      point: true,
      bundling: false,
      showQuota: true,
      multipleRedeem: false,
      addon: true,
      priceMode: 'regular',
      ots: false,
      multiTap: true,
    },
  ],

  seatmap: {
    preset: 'theater',
    rows: 7,
    cols: 12,
    aisles: 1,
    tables: 8,
    seatsPerTable: 8,
    rowZones: {
      0: 'vvip',
      1: 'vip',
      2: 'vip',
      3: 'regular',
      4: 'regular',
      5: 'regular',
      6: 'economy',
    },
  },
};

export function getThemeMeta(id: LandingThemeId): SimThemeMeta {
  return LANDING_THEMES.find((t) => t.id === id) ?? LANDING_THEMES[0];
}
