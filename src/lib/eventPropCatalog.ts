export type EventPropCategory = 'all' | 'music' | 'booth' | 'furniture' | 'stage';

export interface EventPropLibraryItem {
  id: string;
  nameId: string;
  nameEn: string;
  category: Exclude<EventPropCategory, 'all'>;
  descriptionId: string;
  descriptionEn: string;
  defaultWidthM: number;
  defaultDepthM: number;
  defaultHeightScale: number;
  accentColor: string;
  tags: string[];
  source: 'tixfly-3d' | 'api-glb';
  modelUrl?: string;
}

export interface EventPropPlacement {
  id: string;
  assetId: string;
  label: string;
  category: Exclude<EventPropCategory, 'all'>;
  /** 2D SVG canvas position & pixel footprint (600x540 viewBox) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Real-world resize dimensions in meters + height scale */
  widthMeters: number;
  depthMeters: number;
  heightScale: number;
  rotY: number;
  accentColor?: string;
  modelUrl?: string;
  mirrorPairId?: string;
}

export const EVENT_PROP_CATALOG: EventPropLibraryItem[] = [
  // 1. ALAT MUSIK & AUDIO GEAR
  {
    id: 'music-drum-kit',
    nameId: 'Seperangkat Drum Kit',
    nameEn: 'Full Drum Kit Set',
    category: 'music',
    descriptionId: 'Kick drum, snare, tom, hi-hat & simbal lengkap dengan stand.',
    descriptionEn: 'Complete kick, snare, toms, hi-hat & brass cymbals with stands.',
    defaultWidthM: 3.0,
    defaultDepthM: 2.4,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['drum', 'band', 'musik', 'music', 'percussion', 'alat musik'],
    source: 'tixfly-3d',
  },
  {
    id: 'music-keyboard',
    nameId: 'Stage Keyboard & Stand',
    nameEn: 'Stage Keyboard & Stand',
    category: 'music',
    descriptionId: 'Keyboard 88-key di atas X-stand + pedal & monitor lantai.',
    descriptionEn: '88-key stage synth on X-stand with pedal & floor wedge monitor.',
    defaultWidthM: 2.0,
    defaultDepthM: 1.4,
    defaultHeightScale: 1,
    accentColor: '#A855F7',
    tags: ['keyboard', 'piano', 'synth', 'band', 'musik', 'alat musik'],
    source: 'tixfly-3d',
  },
  {
    id: 'music-guitar-amp',
    nameId: 'Gitar Listrik & Amp Stack',
    nameEn: 'Guitar Rig & Amp Stack',
    category: 'music',
    descriptionId: 'Kabinet speaker 4x12, head amp, & gitar di stand panggung.',
    descriptionEn: '4x12 amp cabinet stack with guitar on stage stand.',
    defaultWidthM: 1.8,
    defaultDepthM: 1.5,
    defaultHeightScale: 1,
    accentColor: '#E11D84',
    tags: ['guitar', 'gitar', 'amp', 'band', 'musik', 'alat musik'],
    source: 'tixfly-3d',
  },
  {
    id: 'music-dj-booth',
    nameId: 'DJ Booth & Turntable',
    nameEn: 'DJ Booth & Turntable',
    category: 'music',
    descriptionId: 'Meja DJ berpanel LED ungu + dual deck controller & monitor.',
    descriptionEn: 'Illuminated purple DJ facade desk with dual decks & monitors.',
    defaultWidthM: 3.2,
    defaultDepthM: 1.8,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['dj', 'turntable', 'mixer', 'musik', 'music', 'stage'],
    source: 'tixfly-3d',
  },
  {
    id: 'music-pa-tower',
    nameId: 'Sound System / Line Array',
    nameEn: 'Line Array PA Tower',
    category: 'music',
    descriptionId: 'Menara truss + 4 box line array gantung & dual subwoofer.',
    descriptionEn: 'Rigging tower with 4 curved line-array boxes & dual subwoofers.',
    defaultWidthM: 2.2,
    defaultDepthM: 2.2,
    defaultHeightScale: 1,
    accentColor: '#7C3AED',
    tags: ['speaker', 'sound', 'audio', 'pa', 'subwoofer', 'musik'],
    source: 'tixfly-3d',
  },

  // 2. BOOTH PAMERAN, F&B & GATE EXPO
  {
    id: 'booth-gate-arch',
    nameId: 'Gate Booth / Entrance Arch',
    nameEn: 'Main Gate Entrance Arch',
    category: 'booth',
    descriptionId: 'Gerbang masuk utama truss menyala + counter tiket & sensor.',
    descriptionEn: 'Illuminated entrance truss gate portal with check-in kiosks.',
    defaultWidthM: 8.0,
    defaultDepthM: 2.4,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['gate', 'entrance', 'arch', 'gerbang', 'portal', 'expo'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-expo-2x2',
    nameId: 'Booth Pameran Small (2x2m)',
    nameEn: 'Small Expo Booth (2x2m)',
    category: 'booth',
    descriptionId: 'Booth shell-scheme kompak ukuran 2x2m + meja display.',
    descriptionEn: 'Compact 2x2m exhibition shell-scheme booth with front desk.',
    defaultWidthM: 2.4,
    defaultDepthM: 2.4,
    defaultHeightScale: 1,
    accentColor: '#7C3AED',
    tags: ['booth', 'pameran', 'expo', 'small', '2x2', 'tenant'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-expo-3x3',
    nameId: 'Booth Pameran Standard (3x3m)',
    nameEn: 'Standard Expo Booth (3x3m)',
    category: 'booth',
    descriptionId: 'Booth 3x3m dengan fascia atap, backdrop, & barstool.',
    descriptionEn: '3x3m expo booth with overhead fascia, backdrop & barstools.',
    defaultWidthM: 3.4,
    defaultDepthM: 3.4,
    defaultHeightScale: 1,
    accentColor: '#A855F7',
    tags: ['booth', 'pameran', 'expo', 'standard', '3x3', 'sponsor'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-expo-6x3',
    nameId: 'Booth Pavilion Besar (6x3m)',
    nameEn: 'Large Island Pavilion (6x3m)',
    category: 'booth',
    descriptionId: 'Pavilion sponsor besar 6x3m lengkap menara logo & lounge.',
    descriptionEn: '6x3m sponsor pavilion booth with branding tower & lounge.',
    defaultWidthM: 6.2,
    defaultDepthM: 3.4,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['booth', 'pavilion', 'island', '6x3', 'expo', 'sponsor', 'activation'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-fnb-kiosk',
    nameId: 'Booth F&B Gazebo Full Ungu + Screen',
    nameEn: 'Full-Purple F&B Gazebo Tent + Screen',
    category: 'booth',
    descriptionId: 'Tenda gazebo F&B full ungu, half side-wall, counter, vertical flag & LED screen.',
    descriptionEn: 'Full-purple peaked gazebo F&B tent with half walls, counter, flag & LED menu screen.',
    defaultWidthM: 3.6,
    defaultDepthM: 2.6,
    defaultHeightScale: 1,
    accentColor: '#7C3AED',
    tags: ['fnb', 'food', 'beverage', 'kiosk', 'tenant', 'makanan', 'booth', 'gazebo', 'tenda'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-registration',
    nameId: 'Counter Registrasi / Ticket Box',
    nameEn: 'Registration & Check-In Desk',
    category: 'booth',
    descriptionId: 'Meja registrasi panjang dengan terminal scan & tiang antrean.',
    descriptionEn: 'Multi-station registration desk with ticket scanners & stanchions.',
    defaultWidthM: 5.2,
    defaultDepthM: 2.0,
    defaultHeightScale: 1,
    accentColor: '#38BDF8',
    tags: ['registrasi', 'ticket', 'check-in', 'counter', 'gate', 'desk'],
    source: 'tixfly-3d',
  },
  {
    id: 'booth-escalator',
    nameId: 'Eskalator Hall / Foyer',
    nameEn: 'Dual Foyer Escalator',
    category: 'booth',
    descriptionId: 'Unit eskalator ganda untuk foyer hall atau akses lantai atas.',
    descriptionEn: 'Dual sloped escalator assembly with smoked balustrade rails.',
    defaultWidthM: 3.4,
    defaultDepthM: 7.4,
    defaultHeightScale: 1,
    accentColor: '#64748B',
    tags: ['escalator', 'eskalator', 'tangga', 'foyer', 'ice bsd'],
    source: 'tixfly-3d',
  },

  // 3. MEJA, KURSI & LOUNGE
  {
    id: 'furn-round-banquet',
    nameId: 'Meja Bundar Banquet (6 Kursi)',
    nameEn: 'Round Banquet Table (6 Seats)',
    category: 'furniture',
    descriptionId: 'Meja bundar gala/conference lengkap dengan 6 kursi ungu.',
    descriptionEn: 'Round banquet table surrounded by 6 padded purple chairs.',
    defaultWidthM: 2.6,
    defaultDepthM: 2.6,
    defaultHeightScale: 1,
    accentColor: '#7C3AED',
    tags: ['meja', 'table', 'banquet', 'round', 'kursi', 'gala'],
    source: 'tixfly-3d',
  },
  {
    id: 'furn-conf-table',
    nameId: 'Meja Conference / F&B (6 Kursi)',
    nameEn: 'Conference / Dining Table Set',
    category: 'furniture',
    descriptionId: 'Meja panjang serbaguna dengan 6 kursi untuk meeting / F&B.',
    descriptionEn: 'Long conference or dining table with 6 ergonomic chairs.',
    defaultWidthM: 3.4,
    defaultDepthM: 2.0,
    defaultHeightScale: 1,
    accentColor: '#38BDF8',
    tags: ['meja', 'table', 'conference', 'meeting', 'dining', 'fnb'],
    source: 'tixfly-3d',
  },
  {
    id: 'furn-cocktail-table',
    nameId: 'Cocktail High Table Set',
    nameEn: 'Cocktail High-Top Tables',
    category: 'furniture',
    descriptionId: 'Sepasang meja bar tinggi untuk area networking & F&B standing.',
    descriptionEn: 'Pair of tall cocktail bistro tables with barstools for networking.',
    defaultWidthM: 2.8,
    defaultDepthM: 1.6,
    defaultHeightScale: 1,
    accentColor: '#E11D84',
    tags: ['meja', 'cocktail', 'bar', 'table', 'networking', 'fnb'],
    source: 'tixfly-3d',
  },
  {
    id: 'furn-vip-sofa',
    nameId: 'VIP Lounge Sofa Set',
    nameEn: 'VIP Lounge Sofa & Table',
    category: 'furniture',
    descriptionId: 'Sofa L-shape VIP, meja kopi, & karpet untuk VVIP / Green Room.',
    descriptionEn: 'L-shaped VIP lounge sofa, dark glass table & purple accent rug.',
    defaultWidthM: 3.8,
    defaultDepthM: 3.0,
    defaultHeightScale: 1,
    accentColor: '#A855F7',
    tags: ['sofa', 'vip', 'vvip', 'lounge', 'meja', 'green room'],
    source: 'tixfly-3d',
  },
  {
    id: 'furn-barricade',
    nameId: 'Barikade / Crowd Barrier',
    nameEn: 'Mojo Crowd Barricade Row',
    category: 'furniture',
    descriptionId: 'Rangkaian barikade pengaman depan panggung atau jalur antrean.',
    descriptionEn: 'Interlocking stage barricade row with lime safety strip.',
    defaultWidthM: 5.0,
    defaultDepthM: 1.0,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['barikade', 'barrier', 'pagar', 'crowd', 'antrean'],
    source: 'tixfly-3d',
  },

  // 4. PANGGUNG, VIDEOTRON & RIGGING
  {
    id: 'stage-videotron-totem',
    nameId: 'Videotron LED Display',
    nameEn: 'LED Videotron Screen Tower',
    category: 'stage',
    descriptionId: 'Layar videotron LED raksasa dengan rangka truss untuk jadwal, sponsor & live feed.',
    descriptionEn: 'Standing LED videotron billboard on truss plinth for schedules & sponsors.',
    defaultWidthM: 4.4,
    defaultDepthM: 1.4,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['videotron', 'led', 'screen', 'layar', 'sponsor', 'billboard', 'display'],
    source: 'tixfly-3d',
  },
  {
    id: 'stage-lectern-podium',
    nameId: 'Podium Pembicara & Monitor',
    nameEn: 'Speaker Podium & Monitors',
    category: 'stage',
    descriptionId: 'Podium seminar/conference lengkap mic & 2 wedge monitor.',
    descriptionEn: 'Conference presenter lectern with gooseneck mic & floor monitors.',
    defaultWidthM: 2.2,
    defaultDepthM: 1.6,
    defaultHeightScale: 1,
    accentColor: '#C6FF34',
    tags: ['podium', 'lectern', 'conference', 'seminar', 'speaker', 'stage'],
    source: 'tixfly-3d',
  },
  {
    id: 'stage-lighting-truss',
    nameId: 'Truss Lighting Pod',
    nameEn: 'Overhead Lighting Truss',
    category: 'stage',
    descriptionId: 'Tiang & palang truss lengkap 4 lampu sorot moving-head.',
    descriptionEn: 'Box truss bridge with 4 moving-head concert spotlight fixtures.',
    defaultWidthM: 5.5,
    defaultDepthM: 1.6,
    defaultHeightScale: 1,
    accentColor: '#7C3AED',
    tags: ['truss', 'lighting', 'lampu', 'rigging', 'stage'],
    source: 'tixfly-3d',
  },
];
