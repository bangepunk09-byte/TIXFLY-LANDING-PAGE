import { pricingConfig } from './pricingConfig';
import type { EventCategory } from '../types/tixfly';

export type BiomeId = 'forest' | 'mountain' | 'beach' | 'stadium' | 'indoor';

export type EventTypeId =
  | 'music'
  | 'sports'
  | 'activation'
  | 'expo'
  | 'themepark'
  | 'hybrid'
  | 'conference'
  | 'tours';

export type ModuleCategoryTab = 'security' | 'commerce' | 'experience' | 'data';

export type GameModuleId =
  | 'qrCheckin'
  | 'multipleGates'
  | 'antiForgery'
  | 'handover'
  | 'posFly'
  | 'closeLoop'
  | 'customBranding'
  | 'seatmap'
  | 'gamification'
  | 'photoTagging'
  | 'racePack'
  | 'bagDrop'
  | 'sessionMgmt'
  | 'certificate'
  | 'advancedAnalytics';

export type CrowdScaleId = 'small' | 'medium' | 'large';

export interface EventTypeConfig {
  id: EventTypeId;
  name: { en: string; id: string };
  shortName: { en: string; id: string };
  tagline: { en: string; id: string };
  centerpieceLabel: { en: string; id: string };
  suggestedBiome: BiomeId;
  createEventCategory: EventCategory;
  priorityModules: GameModuleId[];
  accentHex: string;
  defaultTicketPrice: number;
  defaultVipPrice: number;
}

export const EVENT_TYPES: Record<EventTypeId, EventTypeConfig> = {
  music: {
    id: 'music',
    name: { en: 'Music & Concerts', id: 'Music & Concerts' },
    shortName: { en: 'Music & Concerts', id: 'Music & Concerts' },
    tagline: {
      en: 'High-volume drops, multi-tier passes, seatmaps, and rapid gate scanning for festivals and stadium tours.',
      id: 'Tiket volume tinggi, multi-tier pass, seatmap, dan gate cepat untuk festival & tur konser stadion.',
    },
    centerpieceLabel: {
      en: 'Pro Open-Truss LEGO Concert Stage',
      id: 'Panggung Konser Open-Truss LEGO',
    },
    suggestedBiome: 'stadium',
    createEventCategory: 'Music & Concerts',
    priorityModules: ['antiForgery', 'handover', 'multipleGates', 'posFly', 'closeLoop'],
    accentHex: '#5232E5',
    defaultTicketPrice: 250_000,
    defaultVipPrice: 650_000,
  },
  sports: {
    id: 'sports',
    name: { en: 'Arena & Sports', id: 'Arena & Sports' },
    shortName: { en: 'Arena & Sports', id: 'Arena & Sports' },
    tagline: {
      en: 'Built for marathons, leagues, and arena matches with race pack collection and digital bag drop.',
      id: 'Dirancang untuk maraton, liga, dan pertandingan arena dengan race pack collection & bag drop digital.',
    },
    centerpieceLabel: {
      en: 'Start/Finish Race Gantry & Podium',
      id: 'Gantry Start/Finish & Podium Juara',
    },
    suggestedBiome: 'mountain',
    createEventCategory: 'Arena & Sports',
    priorityModules: ['racePack', 'bagDrop', 'photoTagging', 'qrCheckin', 'closeLoop'],
    accentHex: '#E03E3E',
    defaultTicketPrice: 175_000,
    defaultVipPrice: 350_000,
  },
  activation: {
    id: 'activation',
    name: { en: 'Brand Activation', id: 'Brand Activation' },
    shortName: { en: 'Brand Activation', id: 'Brand Activation' },
    tagline: {
      en: 'Turn pop-ups and product launches into measurable audience acquisition with quest check-ins and instant capture.',
      id: 'Ubah pop-up & peluncuran produk jadi akuisisi audiens terukur lewat gamification quest & AI photo booth.',
    },
    centerpieceLabel: {
      en: 'Pop-Up Brand Launch Arch & Demo Cube',
      id: 'Arch Pop-Up Brand & Cube Peluncuran',
    },
    suggestedBiome: 'beach',
    createEventCategory: 'Brand Activation',
    priorityModules: ['customBranding', 'gamification', 'photoTagging', 'advancedAnalytics', 'posFly'],
    accentHex: '#D92680',
    defaultTicketPrice: 100_000,
    defaultVipPrice: 300_000,
  },
  expo: {
    id: 'expo',
    name: { en: 'Exhibitions & Expos', id: 'Exhibitions & Expos' },
    shortName: { en: 'Exhibitions & Expos', id: 'Exhibitions & Expos' },
    tagline: {
      en: 'Coordinate thousands of daily visitors, exhibitor booths, and cashless merchant transactions smoothly.',
      id: 'Kelola ribuan pengunjung harian, booth eksibitor, dan transaksi tenant cashless secara mulus.',
    },
    centerpieceLabel: {
      en: 'Grand Showcase Pavilion & Bazaar Hub',
      id: 'Paviliun Pameran Utama & Area Bazaar',
    },
    suggestedBiome: 'indoor',
    createEventCategory: 'Exhibitions & Expos',
    priorityModules: ['posFly', 'advancedAnalytics', 'gamification', 'multipleGates', 'qrCheckin'],
    accentHex: '#84CC16',
    defaultTicketPrice: 85_000,
    defaultVipPrice: 225_000,
  },
  themepark: {
    id: 'themepark',
    name: { en: 'Theme Park & Attractions', id: 'Theme Park & Attractions' },
    shortName: { en: 'Theme Park', id: 'Theme Park' },
    tagline: {
      en: 'Timed-entry passes, daily capacity caps, and fast QR turnstile validation built for recurring foot traffic.',
      id: 'Tiket timed-entry, kuota harian, dan validasi turnstile QR cepat untuk trafik pengunjung tinggi.',
    },
    centerpieceLabel: {
      en: 'LEGO Castle Gate & Coaster Loop Hub',
      id: 'Gerbang Kastil LEGO & Loop Coaster',
    },
    suggestedBiome: 'beach',
    createEventCategory: 'Theme Park & Attractions',
    priorityModules: ['multipleGates', 'closeLoop', 'posFly', 'photoTagging', 'bagDrop'],
    accentHex: '#0EA5E9',
    defaultTicketPrice: 150_000,
    defaultVipPrice: 320_000,
  },
  hybrid: {
    id: 'hybrid',
    name: { en: 'Hybrid & Virtual Events', id: 'Hybrid & Virtual Events' },
    shortName: { en: 'Hybrid & Virtual', id: 'Hybrid & Virtual' },
    tagline: {
      en: 'Blend in-person halls with live digital access using unified ticket credentials and single-source analytics.',
      id: 'Gabungkan venue offline dengan siaran digital live menggunakan kredensial tiket & analitik terpadu.',
    },
    centerpieceLabel: {
      en: 'XR Broadcast LED Studio & Camera Rig',
      id: 'Studio Broadcast LED XR & Rig Kamera',
    },
    suggestedBiome: 'indoor',
    createEventCategory: 'Hybrid & Virtual Events',
    priorityModules: ['sessionMgmt', 'advancedAnalytics', 'certificate', 'qrCheckin', 'customBranding'],
    accentHex: '#7C3AED',
    defaultTicketPrice: 120_000,
    defaultVipPrice: 400_000,
  },
  conference: {
    id: 'conference',
    name: { en: 'Conference & Seminars', id: 'Conference & Seminars' },
    shortName: { en: 'Conference', id: 'Konferensi' },
    tagline: {
      en: 'Run multi-track keynotes, breakout registration, automated certificates, and executive attendance reports.',
      id: 'Jalankan keynote multi-track, registrasi sesi breakout, sertifikat otomatis, dan laporan kehadiran.',
    },
    centerpieceLabel: {
      en: 'Executive Keynote Auditorium Stage',
      id: 'Panggung Auditorium Keynote Eksekutif',
    },
    suggestedBiome: 'indoor',
    createEventCategory: 'Conference & Seminars',
    priorityModules: ['seatmap', 'sessionMgmt', 'certificate', 'advancedAnalytics', 'qrCheckin'],
    accentHex: '#4F46E5',
    defaultTicketPrice: 200_000,
    defaultVipPrice: 550_000,
  },
  tours: {
    id: 'tours',
    name: { en: 'Tours & Experiences', id: 'Tours & Experiences' },
    shortName: { en: 'Tours & Camp', id: 'Tours & Camp' },
    tagline: {
      en: 'Sell scheduled slots for curated city walks, culinary trails, glamping retreats, and cultural gatherings.',
      id: 'Kelola slot terjadwal untuk glamping, jelajah alam, wisata kuliner, dan gathering komunitas.',
    },
    centerpieceLabel: {
      en: 'Timber Amphitheater & Campfire Gazebo',
      id: 'Amfiteater Kayu & Gazebo Api Unggun',
    },
    suggestedBiome: 'forest',
    createEventCategory: 'Tours & Experiences',
    priorityModules: ['closeLoop', 'posFly', 'bagDrop', 'photoTagging', 'qrCheckin'],
    accentHex: '#D97706',
    defaultTicketPrice: 180_000,
    defaultVipPrice: 450_000,
  },
};

export const EVENT_TYPE_LIST: EventTypeConfig[] = [
  EVENT_TYPES.music,
  EVENT_TYPES.sports,
  EVENT_TYPES.activation,
  EVENT_TYPES.expo,
  EVENT_TYPES.themepark,
  EVENT_TYPES.hybrid,
  EVENT_TYPES.conference,
  EVENT_TYPES.tours,
];

export interface BiomePlot {
  moduleId: GameModuleId;
  x: number;
  z: number;
  yaw: number;
}

export interface BiomeChallenge {
  id: string;
  title: { en: string; id: string };
  problem: { en: string; id: string };
  solution: { en: string; id: string };
  requiredModules: GameModuleId[];
}

export interface BiomeConfig {
  id: BiomeId;
  name: { en: string; id: string };
  tagline: { en: string; id: string };
  signalStatus: { en: string; id: string };
  signalLevel: 'blank' | 'weak' | 'strong';
  recommendedCategory: EventCategory;
  defaultVenueName: string;
  defaultCity: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  grassTop: number;
  grassAlt: number;
  cliffColor: number;
  waterColor: number;
  accentTint: string;
  criticalModules: GameModuleId[];
  recommendedModules: GameModuleId[];
  challenges: BiomeChallenge[];
  plots: BiomePlot[];
}

export interface GameModuleConfig {
  id: GameModuleId;
  tab: ModuleCategoryTab;
  name: string;
  shortName: string;
  categoryLabel: { en: string; id: string };
  description: { en: string; id: string };
  impactHint: { en: string; id: string };
  productSlug: string;
  createEventAddonIds: string[];
  estimatedPrice: number;
  roiBonus: number;
  roiLabel?: { en: string; id: string };
  priceModelLabel: { en: string; id: string };
  accentHex: string;
  hardwareSpec: (scale: CrowdScaleId) => string;
}

export const MODULE_CATEGORY_TABS: Array<{
  id: ModuleCategoryTab;
  label: { en: string; id: string };
}> = [
  { id: 'security', label: { en: 'Entry & Security', id: 'Gerbang & Keamanan' } },
  { id: 'commerce', label: { en: 'POS & Brand', id: 'POS, Cashless & Brand' } },
  { id: 'experience', label: { en: 'Venue Experience', id: 'Pengalaman Venue' } },
  { id: 'data', label: { en: 'Sessions & Data', id: 'Sesi & Analitik' } },
];

export const CROWD_SCALE_OPTIONS: Array<{
  id: CrowdScaleId;
  label: string;
  attendees: number;
  badge: { en: string; id: string };
}> = [
  {
    id: 'small',
    label: '500',
    attendees: 500,
    badge: { en: 'Intimate (500 pax)', id: 'Intimate (500 orang)' },
  },
  {
    id: 'medium',
    label: '2.000',
    attendees: 2000,
    badge: { en: 'Mid-Scale (2.000 pax)', id: 'Menengah (2.000 orang)' },
  },
  {
    id: 'large',
    label: '5.000+',
    attendees: 5000,
    badge: { en: 'Festival (5.000+ pax)', id: 'Festival (5.000+ orang)' },
  },
];

export const GAME_MODULES: Record<GameModuleId, GameModuleConfig> = {
  // 1. ENTRY & SECURITY (4 modules)
  qrCheckin: {
    id: 'qrCheckin',
    tab: 'security',
    name: 'Advanced QR Check-in',
    shortName: 'QR Check-in',
    categoryLabel: { en: 'Fast Offline Scan', id: 'Scan QR Cepat' },
    description: {
      en: 'High-speed multi-device QR scanning with offline sync so entry lines keep moving even without signal.',
      id: 'Scan QR cepat multi-perangkat dengan sinkronisasi offline agar antrean gerbang tetap lancar.',
    },
    impactHint: {
      en: 'Cuts gate check-in time to 1.8 sec/guest with offline fallback.',
      id: 'Percepat check-in jadi 1,8 detik/orang dengan mode offline.',
    },
    productSlug: 'tixfly-anti-forgery-id',
    createEventAddonIds: ['qrCheckin'],
    estimatedPrice: pricingConfig.addons.qrCheckin.price,
    roiBonus: 0,
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#38BDF8',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '12x Handheld QR Scanners + Offline Sync'
        : scale === 'medium'
          ? '6x Handheld QR Scanners'
          : '2x Handheld QR Check-in Devices',
  },
  multipleGates: {
    id: 'multipleGates',
    tab: 'security',
    name: 'Multiple Gate Management',
    shortName: 'Multiple Gates',
    categoryLabel: { en: 'Zone Lane Routing', id: 'Pisah Jalur VIP & GA' },
    description: {
      en: 'Zone-based entry routing separating VIP, Festival, and General Admission across balanced gate lanes.',
      id: 'Pemisahan jalur masuk VIP, Festival, dan Reguler dengan load balancing antar gerbang secara real-time.',
    },
    impactHint: {
      en: 'Eliminates single-door bottlenecks during peak crowd surge.',
      id: 'Hilangkan penumpukan ribuan orang di satu pintu saat jam puncak.',
    },
    productSlug: 'tixfly-anti-forgery-id',
    createEventAddonIds: ['multipleGates'],
    estimatedPrice: pricingConfig.addons.multipleGates.price,
    roiBonus: 0,
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#0EA5E9',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '4x Zone Gate Arches (North, East, South, VIP)'
        : '2x Separated Gate Lanes (VIP + Regular)',
  },
  antiForgery: {
    id: 'antiForgery',
    tab: 'security',
    name: 'TixFly Anti Forgery ID',
    shortName: 'Anti Forgery ID',
    categoryLabel: { en: 'E-KTP Fraud Check', id: 'Deteksi E-KTP Asli' },
    description: {
      en: 'Instant physical E-KTP authenticity check & face-to-ID matching to stop scalpers and edited IDs at exchange counters.',
      id: 'Deteksi keaslian fisik E-KTP & cocokkan wajah di loket penukaran gelang untuk memblokir calo dan KTP palsu.',
    },
    impactHint: {
      en: 'Blocks forged KTPs, screen replays, and scalper wristband swaps.',
      id: 'Blokir KTP editan, fotokopi, dan calo di loket penukaran tiket.',
    },
    productSlug: 'tixfly-anti-forgery-id',
    createEventAddonIds: ['qrCheckin', 'multipleGates'],
    estimatedPrice: 1_500_000,
    roiBonus: 500_000,
    roiLabel: { en: 'Fraud refund losses prevented', id: 'Kerugian komplain fraud dicegah' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#EF4444',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '6x Optical E-KTP Authenticity Counters + Biometric Match'
        : '2x E-KTP Verification Desk Readers',
  },
  handover: {
    id: 'handover',
    tab: 'security',
    name: 'TixFly Official Handover',
    shortName: 'Handover KYC',
    categoryLabel: { en: 'Safe Ticket Transfer', id: 'Oper Tiket Resmi' },
    description: {
      en: 'Verified attendee-to-attendee ticket transfer with masked ID check, KTP KYC, and fresh QR re-issuance.',
      id: 'Jalur resmi serah terima & oper tiket antar pengunjung dengan verifikasi KTP KYC dan penerbitan ulang QR baru.',
    },
    impactHint: {
      en: 'Stops secondary-market ticket scams & invalidates old QR codes.',
      id: 'Hapus penipuan tiket operan di medsos & nonaktifkan QR lama.',
    },
    productSlug: 'tixfly-handover',
    createEventAddonIds: ['ticketHandover'],
    estimatedPrice: pricingConfig.addons.ticketHandover.price,
    roiBonus: 500_000,
    roiLabel: { en: 'Official transfer admin recovery', id: 'Pemulihan biaya transfer resmi' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#14B8A6',
    hardwareSpec: () => 'Official Handover KYC Desk + Instant QR Re-issue',
  },

  // 2. COMMERCE, CASHLESS & BRAND (3 modules)
  posFly: {
    id: 'posFly',
    tab: 'commerce',
    name: 'POSFly Central POS',
    shortName: 'POSFly Kasir',
    categoryLabel: { en: 'Central Tenant POS', id: 'Kasir Tenant Terpusat' },
    description: {
      en: 'Centralized tablet POS for all F&B & merch tenants supporting QRIS, offline queuing, and unified settlement.',
      id: 'Kasir tablet terpusat untuk seluruh tenant F&B & merch — dukung QRIS, antrean offline, dan rekonsiliasi omzet real-time.',
    },
    impactHint: {
      en: 'Stops tenant revenue leakage & centralizes F&B checkout data.',
      id: 'Tutup kebocoran omzet tenant & satukan data transaksi F&B.',
    },
    productSlug: 'posfly',
    createEventAddonIds: ['posSystem'],
    estimatedPrice: pricingConfig.addons.posSystem.price,
    roiBonus: 2_500_000,
    roiLabel: { en: 'Tenant revenue leak recovered', id: 'Omzet bocor tenant terselamatkan' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#C6FF34',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '14x POSFly Tablet Terminals + Central Cashier Hub'
        : scale === 'medium'
          ? '8x POSFly Tenant Terminals'
          : '4x POSFly Tenant Terminals',
  },
  closeLoop: {
    id: 'closeLoop',
    tab: 'commerce',
    name: 'TixFly Close Loop',
    shortName: 'Close-Loop Wallet',
    categoryLabel: { en: 'Offline NFC/QR Pay', id: 'Dompet Tiket Offline' },
    description: {
      en: 'Turns every QR ticket or NFC wristband into a closed-loop e-wallet that pays booths even in blank-signal zones.',
      id: 'Ubah QR tiket atau gelang NFC jadi dompet cashless tertutup — tetap lancar bayar di area blank spot atau tanpa HP.',
    },
    impactHint: {
      en: 'Solves blank-signal payment timeouts & boosts F&B spend velocity.',
      id: 'Atasi gagal bayar saat sinyal mati & percepat transaksi jajan.',
    },
    productSlug: 'tixfly-close-loop',
    createEventAddonIds: ['posSystem'],
    estimatedPrice: 2_000_000,
    roiBonus: 1_500_000,
    roiLabel: { en: 'Offline F&B spend unlocked', id: 'Transaksi F&B offline pulih' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#6043E8',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '6x NFC/QR Top-Up Stations + Offline Mesh Sync'
        : '3x NFC/QR Top-Up Readers + Dormant Reconciliation',
  },
  customBranding: {
    id: 'customBranding',
    tab: 'commerce',
    name: 'Custom Branding',
    shortName: 'Custom Branding',
    categoryLabel: { en: 'White-Label Microsite', id: 'Microsite & Tiket Brand' },
    description: {
      en: 'White-label event page, official email domain, and custom branded e-tickets tailored for flagship & corporate events.',
      id: 'Microsite white-label, domain email resmi, dan desain e-ticket eksklusif agar trust pembeli & sponsor maksimal.',
    },
    impactHint: {
      en: 'Elevates corporate trust & lifts ticket checkout conversion.',
      id: 'Naikkan kepercayaan klien korporat & konversi pembelian tiket.',
    },
    productSlug: 'tixfly-gamification',
    createEventAddonIds: ['customBranding'],
    estimatedPrice: pricingConfig.addons.customBranding.price,
    roiBonus: 2_500_000,
    roiLabel: { en: 'Flagship sponsor & conversion lift', id: 'Bonus sponsor flagship & konversi' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#A855F7',
    hardwareSpec: () => 'White-Label Microsite + Official Domain + Custom Pass UI',
  },

  // 3. VENUE & AUDIENCE EXPERIENCE (5 modules)
  seatmap: {
    id: 'seatmap',
    tab: 'experience',
    name: 'TixFly Seatmap',
    shortName: 'Seatmap & VIP',
    categoryLabel: { en: 'Reserved Seating', id: 'Kursi & Tribun Bernomor' },
    description: {
      en: 'Interactive numbered seating tiers with real-time checkout seat locks and dedicated VIP sponsor block holds.',
      id: 'Denah kursi & tribun bernomor real-time untuk mencegah bentrok posisi VIP, reguler, dan tamu undangan.',
    },
    impactHint: {
      en: 'Maximizes VIP tier yield & eliminates auditorium seat disputes.',
      id: 'Optimalkan harga zona VIP/VVIP & hapus rebutan kursi.',
    },
    productSlug: 'tixfly-seatmap',
    createEventAddonIds: [],
    estimatedPrice: 0,
    roiBonus: 2_000_000,
    roiLabel: { en: 'VIP & VVIP tier yield uplift', id: 'Tambahan yield kursi VIP/VVIP' },
    priceModelLabel: { en: 'included in studio', id: 'termasuk di studio' },
    accentHex: '#8B5CF6',
    hardwareSpec: () => 'Interactive Digital Seatmap + Usher Zone Tablets',
  },
  gamification: {
    id: 'gamification',
    tab: 'experience',
    name: 'TixFly Gamification',
    shortName: 'Gamification Hub',
    categoryLabel: { en: 'Sponsor Quest & Wheel', id: 'Misi Booth & Spin Wheel' },
    description: {
      en: 'Interactive booth QR quests, digital Spin Wheel, leaderboard, and queue control driving visitors to every sponsor.',
      id: 'Misi scan QR antar booth, Spin Wheel hadiah langsung, dan leaderboard agar booth sponsor pinggir ikut ramai.',
    },
    impactHint: {
      en: 'Boosts sponsor booth visits by +180% & prevents dead zones.',
      id: 'Sebar keramaian ke seluruh booth & puaskan KPI sponsor.',
    },
    productSlug: 'tixfly-gamification',
    createEventAddonIds: ['gamification'],
    estimatedPrice: pricingConfig.addons.gamification.price,
    roiBonus: 1_750_000,
    roiLabel: { en: 'Sponsor traffic KPI bonus', id: 'Bonus insentif KPI sponsor' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#F59E0B',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '1x Spin Wheel Totem + 15x Booth QR Checkpoints'
        : '1x Spin Wheel Totem + 8x Booth QR Checkpoints',
  },
  photoTagging: {
    id: 'photoTagging',
    tab: 'experience',
    name: 'AI Photo Tagging',
    shortName: 'AI Photo Tagging',
    categoryLabel: { en: 'Face & BIB Discovery', id: 'Foto AI Wajah & BIB' },
    description: {
      en: 'Selfie face-match & BIB OCR auto-indexing so attendees find and download HD event photos straight from their ticket.',
      id: 'Pengindeksan foto otomatis berbasis selfie wajah & nomor BIB agar peserta langsung unduh foto HD momennya.',
    },
    impactHint: {
      en: 'Eliminates Drive backlog & sparks organic social sharing.',
      id: 'Hapus antrean link Google Drive & picu viral organik di medsos.',
    },
    productSlug: 'tixfly-photo-tagging',
    createEventAddonIds: ['photoTagging'],
    estimatedPrice: pricingConfig.addons.photoTagging.price,
    roiBonus: 750_000,
    roiLabel: { en: 'Viral reach & media partner bonus', id: 'Bonus viralitas & media partner' },
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#EC4899',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '4x Photographer Ingestion Hubs + AI Face/BIB Cloud'
        : '2x Camera Ingestion Spots + AI Selfie Gallery',
  },
  racePack: {
    id: 'racePack',
    tab: 'experience',
    name: 'Race Pack Collection (RPC)',
    shortName: 'Race Pack (RPC)',
    categoryLabel: { en: 'BIB & Jersey Handover', id: 'Klaim BIB & Jersey' },
    description: {
      en: 'QR-verified Race Pack redemption tracking runner jersey sizes, BIB numbers, timing chips, and live stock.',
      id: 'Verifikasi QR pengambilan Race Pack, ukuran jersey, nomor BIB, dan timing chip tanpa kertas manual.',
    },
    impactHint: {
      en: 'Cuts kit pickup to 35 sec/runner with zero duplicate claims.',
      id: 'Percepat klaim kit jadi 35 detik/pelari tanpa klaim ganda.',
    },
    productSlug: 'tixfly-sport-mode',
    createEventAddonIds: ['racePackCollection'],
    estimatedPrice: 1_250_000,
    roiBonus: 0,
    priceModelLabel: { en: 'Rp5rb / tiket', id: 'Rp5rb / tiket' },
    accentHex: '#10B981',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '8x RPC Counter Tablets + Live Jersey Stock Sync'
        : '3x RPC Verification Counters',
  },
  bagDrop: {
    id: 'bagDrop',
    tab: 'experience',
    name: 'Bag Drop Management',
    shortName: 'Bag Drop Loker',
    categoryLabel: { en: 'Tagless Digital Locker', id: 'Penitipan Tas QR' },
    description: {
      en: 'Tagless digital locker pairing linked directly to attendee ticket QR codes for zero mismatched bags.',
      id: 'Penitipan tas & jaket digital tanpa stiker kertas terhubung langsung ke QR tiket (anti tas tertukar).',
    },
    impactHint: {
      en: 'Clears gear clutter & guarantees 100% accurate bag claim.',
      id: 'Bebaskan arena dari tas menumpuk & 100% akurat saat ambil.',
    },
    productSlug: 'tixfly-sport-mode',
    createEventAddonIds: ['bagDrop'],
    estimatedPrice: pricingConfig.addons.bagDrop.price,
    roiBonus: 0,
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#059669',
    hardwareSpec: (scale) =>
      scale === 'large'
        ? '200-Slot Modular QR Bag Rack + 4x Staff Readers'
        : '80-Slot Modular QR Bag Rack',
  },

  // 4. SESSIONS & DATA INTELLIGENCE (3 modules)
  sessionMgmt: {
    id: 'sessionMgmt',
    tab: 'data',
    name: 'Session Management',
    shortName: 'Session Control',
    categoryLabel: { en: 'Multi-Track Rooms', id: 'Ruang & Jadwal Sesi' },
    description: {
      en: 'Per-room breakout reservation, speaker schedule control, and real-time door capacity enforcement.',
      id: 'Pengaturan kapasitas tiap ruang workshop/breakout & jadwal pembicara agar ruangan tidak overbooked.',
    },
    impactHint: {
      en: 'Prevents workshop overcrowding & balances multi-track rooms.',
      id: 'Cegah ruang workshop membludak & atur antrean sesi rapi.',
    },
    productSlug: 'tixfly-seatmap',
    createEventAddonIds: ['sessionManagement'],
    estimatedPrice: pricingConfig.addons.sessionManagement.price,
    roiBonus: 0,
    priceModelLabel: { en: 'per event', id: 'per event' },
    accentHex: '#6366F1',
    hardwareSpec: () => 'Multi-Track Door Tablets + Live Room Capacity Boards',
  },
  certificate: {
    id: 'certificate',
    tab: 'data',
    name: 'Certificate Management',
    shortName: 'Auto Certificate',
    categoryLabel: { en: 'Automated PDF Certs', id: 'Sertifikat Otomatis' },
    description: {
      en: 'Automatically generates and delivers verified personalized PDF certificates the moment attendees scan in.',
      id: 'Terbitkan & kirim sertifikat PDF personal otomatis begitu peserta check-in QR (tanpa input manual).',
    },
    impactHint: {
      en: 'Saves 2 weeks of manual admin work & delights seminar guests.',
      id: 'Hemat 2 minggu kerja admin & peserta langsung terima sertifikat.',
    },
    productSlug: 'tixfly-seatmap',
    createEventAddonIds: ['certificateManagement'],
    estimatedPrice: 1_000_000,
    roiBonus: 500_000,
    roiLabel: { en: 'Admin & certification package savings', id: 'Hemat biaya admin sertifikat' },
    priceModelLabel: { en: 'Rp3,5rb / tiket', id: 'Rp3,5rb / tiket' },
    accentHex: '#2563EB',
    hardwareSpec: () => 'Automated Check-in Trigger + Instant PDF Certificate Portal',
  },
  advancedAnalytics: {
    id: 'advancedAnalytics',
    tab: 'data',
    name: 'Advanced Analytics',
    shortName: 'Analytics & Habit',
    categoryLabel: { en: 'Spending & BI Data', id: 'Data Habit & BI' },
    description: {
      en: 'Live audience spending habits from POS, cohort retention, zone heatmaps, and exportable sponsor BI reports.',
      id: 'Tarik data kebiasaan belanja dari POS, retensi pengunjung, heatmap zona, dan laporan BI eksekutif untuk sponsor.',
    },
    impactHint: {
      en: 'Unlocks real-time spending habit insights & proves sponsor ROI.',
      id: 'Buka insight habit belanja pengunjung & bukti ROI sponsor.',
    },
    productSlug: 'posfly',
    createEventAddonIds: ['advancedAnalytics'],
    estimatedPrice: pricingConfig.addons.advancedAnalytics.price,
    roiBonus: 2_000_000,
    roiLabel: { en: 'Sponsor data & renewal payout', id: 'Dana sponsor dari laporan BI' },
    priceModelLabel: { en: 'per month', id: 'per bulan' },
    accentHex: '#06B6D4',
    hardwareSpec: () => 'Live BI Command Dashboard + POS Spending Habit Telemetry',
  },
};

export const GAME_MODULE_LIST: GameModuleConfig[] = [
  // Security
  GAME_MODULES.qrCheckin,
  GAME_MODULES.multipleGates,
  GAME_MODULES.antiForgery,
  GAME_MODULES.handover,
  // Commerce
  GAME_MODULES.posFly,
  GAME_MODULES.closeLoop,
  GAME_MODULES.customBranding,
  // Experience
  GAME_MODULES.seatmap,
  GAME_MODULES.gamification,
  GAME_MODULES.photoTagging,
  GAME_MODULES.racePack,
  GAME_MODULES.bagDrop,
  // Data
  GAME_MODULES.sessionMgmt,
  GAME_MODULES.certificate,
  GAME_MODULES.advancedAnalytics,
];

export function isModuleAllowedForEventType(
  moduleId: GameModuleId,
  eventType: EventTypeId,
): boolean {
  if (moduleId === 'racePack') return eventType === 'sports';
  if (moduleId === 'seatmap') return eventType !== 'sports';
  return true;
}

export function getModulesForEventType(eventType: EventTypeId): GameModuleConfig[] {
  return GAME_MODULE_LIST.filter((m) => isModuleAllowedForEventType(m.id, eventType));
}

export function getModuleIdsForEventType(eventType: EventTypeId): GameModuleId[] {
  return getModulesForEventType(eventType).map((m) => m.id);
}

/**
 * Expanded 15-module plot grid organized cleanly by functional zone
 * (with extra horizontal clearance for the wide walkthrough QR Check-In / Multiple Gates
 * arches and the 10x5 audience chair layout, strictly clear of stage, walkways & water).
 */
const STANDARD_15_PLOTS: BiomePlot[] = [
  // Zone 1 — South Main Entry & Security Plaza (wide symmetrical spacing around Main Gate)
  { moduleId: 'qrCheckin', x: 0, z: 16.5, yaw: 0 },
  { moduleId: 'antiForgery', x: -9.2, z: 16.0, yaw: Math.PI * 0.08 },
  { moduleId: 'handover', x: 9.2, z: 16.0, yaw: -Math.PI * 0.08 },

  // Zone 1B — Twin Side Entry Gates at the West & East Cross-Road Ends (far from Main Gate!)
  { moduleId: 'multipleGates', x: -20.8, z: 3.2, yaw: Math.PI / 2 },

  // Zone 2 — Commerce, POS & Brand Street (West Wing, cleanly clear of cross-road & West Gate)
  { moduleId: 'closeLoop', x: -15.6, z: 9.2, yaw: Math.PI * 0.24 },
  { moduleId: 'posFly', x: -15.4, z: -2.4, yaw: Math.PI * 0.34 },
  { moduleId: 'customBranding', x: -15.6, z: -8.6, yaw: Math.PI * 0.28 },

  // Zone 3 — Center Audience Seating Area (10x5 Regular Chairs)
  { moduleId: 'seatmap', x: 0, z: -4.8, yaw: 0 },

  // Zone 4 — Engagement, Logistics & Sports Wing (East Wing, cleanly clear of cross-road & East Gate)
  { moduleId: 'gamification', x: 15.6, z: 9.0, yaw: -Math.PI * 0.24 },
  { moduleId: 'photoTagging', x: 15.4, z: -2.4, yaw: -Math.PI * 0.34 },
  { moduleId: 'bagDrop', x: 15.6, z: -8.6, yaw: -Math.PI * 0.28 },
  { moduleId: 'racePack', x: 9.6, z: -3.2, yaw: -Math.PI * 0.14 },

  // Zone 5 — Sessions, Credentials & Analytics Hub (North Ops Flanks)
  { moduleId: 'sessionMgmt', x: -10.4, z: -10.4, yaw: Math.PI * 0.18 },
  { moduleId: 'certificate', x: -9.6, z: -3.2, yaw: Math.PI * 0.14 },
  { moduleId: 'advancedAnalytics', x: 10.4, z: -10.4, yaw: -Math.PI * 0.18 },
];

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  forest: {
    id: 'forest',
    name: { en: 'Pine Forest & Glamping', id: 'Hutan Pinus & Glamping' },
    tagline: {
      en: 'Blank Cellular Signal · Cashless Without Internet',
      id: 'Area Blank Spot Sinyal · Transaksi Tanpa Internet',
    },
    signalStatus: {
      en: 'No Cellular Signal (Blank Spot)',
      id: 'Sinyal Lemah / Blank Spot',
    },
    signalLevel: 'blank',
    recommendedCategory: 'Music & Concerts',
    defaultVenueName: 'Sentul Pine Forest Clearing',
    defaultCity: 'Sentul, Bogor',
    skyColor: 0xe6ad85,
    fogColor: 0xdca583,
    fogDensity: 0.0034,
    sunColor: 0xffb666,
    sunIntensity: 2.15,
    hemiSky: 0x9aa4df,
    hemiGround: 0x5c3b2a,
    grassTop: 0x5c8a47,
    grassAlt: 0x4b783c,
    cliffColor: 0x7a4e32,
    waterColor: 0x1e84b8,
    accentTint: '#4B783C',
    criticalModules: ['closeLoop', 'posFly', 'qrCheckin'],
    recommendedModules: ['closeLoop', 'posFly', 'qrCheckin', 'bagDrop', 'photoTagging'],
    challenges: [
      {
        id: 'forest-signal',
        title: { en: 'Blank Cellular Signal', id: 'Blank Spot Sinyal Seluler' },
        problem: {
          en: 'Standard QRIS & online bank apps timeout inside dense forest valleys.',
          id: 'QRIS & m-banking gagal loading di tengah lembah hutan.',
        },
        solution: {
          en: 'Deploy Close-Loop Wallet + POSFly so tickets act as offline e-wallets!',
          id: 'Pasang Close-Loop Wallet + POSFly: bayar F&B cukup scan tiket secara offline!',
        },
        requiredModules: ['closeLoop', 'posFly'],
      },
      {
        id: 'forest-entry',
        title: { en: 'Open Forest Trails', id: 'Jalur Masuk Terbuka' },
        problem: {
          en: 'Without offline gate verification, entry queues pile up at the trailhead.',
          id: 'Tanpa gate check-in offline, antrean menumpuk di jalur masuk hutan.',
        },
        solution: {
          en: 'Place Advanced QR Check-in at the wooden entrance bridge.',
          id: 'Pasang Advanced QR Check-in di jembatan masuk utama.',
        },
        requiredModules: ['qrCheckin'],
      },
    ],
    plots: STANDARD_15_PLOTS,
  },
  mountain: {
    id: 'mountain',
    name: { en: 'Mountain Ridge & Trail', id: 'Pegunungan & Trail Run' },
    tagline: {
      en: 'High Altitude · Gear Drop & Blank-Spot Wallet',
      id: 'Medan Tinggi · Penitipan Tas & Tiket e-Wallet',
    },
    signalStatus: {
      en: 'Intermittent Valley Signal',
      id: 'Sinyal Terputus di Puncak',
    },
    signalLevel: 'blank',
    recommendedCategory: 'Arena & Sports',
    defaultVenueName: 'Puncak Highland Trail Basecamp',
    defaultCity: 'Puncak, Bogor',
    skyColor: 0xdca395,
    fogColor: 0xd29c94,
    fogDensity: 0.0036,
    sunColor: 0xffba70,
    sunIntensity: 2.2,
    hemiSky: 0x93a2e6,
    hemiGround: 0x573f38,
    grassTop: 0x5ea856,
    grassAlt: 0x79b86c,
    cliffColor: 0x8f7a6d,
    waterColor: 0x22a6e0,
    accentTint: '#2E8B6D',
    criticalModules: ['closeLoop', 'racePack', 'bagDrop', 'photoTagging'],
    recommendedModules: ['closeLoop', 'racePack', 'bagDrop', 'photoTagging', 'qrCheckin'],
    challenges: [
      {
        id: 'mountain-bag',
        title: { en: 'Runners Carrying Jackets & Packs', id: 'Pelari Bawa Jaket & Tas' },
        problem: {
          en: 'Cold highland mornings mean 80% of runners need secure bag drop & fast BIB pickup.',
          id: 'Udara pegunungan dingin: peserta butuh titip jaket & klaim BIB cepat.',
        },
        solution: {
          en: 'Install Bag Drop & Race Pack (RPC) paired with ticket QR.',
          id: 'Pasang Bag Drop & Race Pack (RPC) terhubung ke QR tiket.',
        },
        requiredModules: ['bagDrop', 'racePack'],
      },
      {
        id: 'mountain-offline',
        title: { en: 'Mountain Refreshment Payments', id: 'Transaksi Pos Puncak' },
        problem: {
          en: 'Runners carry no wallet & mobile data drops along the ridge.',
          id: 'Pelari tidak bawa dompet & sinyal internet drop di pos ketinggian.',
        },
        solution: {
          en: 'Close-Loop Wallet lets participants buy warm drinks with their BIB/Ticket QR.',
          id: 'Close-Loop Wallet memungkinkan belanja minuman hangat pakai QR tiket.',
        },
        requiredModules: ['closeLoop', 'posFly'],
      },
    ],
    plots: STANDARD_15_PLOTS,
  },
  beach: {
    id: 'beach',
    name: { en: 'Tropical Sunset Beach', id: 'Pantai & Sunset Club' },
    tagline: {
      en: 'Waterfront Sand · Tap Wristband Without Phone',
      id: 'Area Pasir & Air · Tap Gelang Tanpa Bawa HP',
    },
    signalStatus: {
      en: '4G Coastal (Phone-Free Guests)',
      id: '4G Pesisir (Tamu Tanpa HP/Dompet)',
    },
    signalLevel: 'weak',
    recommendedCategory: 'Music & Concerts',
    defaultVenueName: 'PIK / Ancol Sunset Beach Club',
    defaultCity: 'Jakarta Utara',
    skyColor: 0xf29f6d,
    fogColor: 0xe7986e,
    fogDensity: 0.0033,
    sunColor: 0xffa44d,
    sunIntensity: 2.28,
    hemiSky: 0xa79ae0,
    hemiGround: 0x7a4c2d,
    grassTop: 0xf2cf8d,
    grassAlt: 0xe6be79,
    cliffColor: 0xc29357,
    waterColor: 0x06b6d4,
    accentTint: '#0891B2',
    criticalModules: ['closeLoop', 'posFly', 'photoTagging'],
    recommendedModules: ['closeLoop', 'posFly', 'photoTagging', 'gamification', 'qrCheckin'],
    challenges: [
      {
        id: 'beach-cashless',
        title: { en: 'Phone-Free Beachgoers', id: 'Pengunjung Main Air Tanpa Dompet' },
        problem: {
          en: 'Beach guests leave phones & wallets in lockers, hurting F&B bar revenue.',
          id: 'Tamu main air & pasir enggan bawa HP/dompet sehingga omzet bar turun.',
        },
        solution: {
          en: 'Close-Loop NFC Wristband + POSFly turns waterproof wristbands into instant tap pay.',
          id: 'Gelang NFC Close-Loop + POSFly bikin beli minum tinggal tap di bar pantai!',
        },
        requiredModules: ['closeLoop', 'posFly'],
      },
      {
        id: 'beach-moments',
        title: { en: 'Sunset Photo Viral Value', id: 'Momen Sunset & AI Gallery' },
        problem: {
          en: 'Guests wait days for event photographers to upload Google Drive links.',
          id: 'Foto sunset dari fotografer sering menumpuk & telat dibagikan.',
        },
        solution: {
          en: 'AI Photo Tagging matches every sunset guest via selfie in seconds.',
          id: 'AI Photo Tagging antarkan foto HD langsung ke peserta lewat selfie.',
        },
        requiredModules: ['photoTagging'],
      },
    ],
    plots: STANDARD_15_PLOTS,
  },
  stadium: {
    id: 'stadium',
    name: { en: 'City Park & Open Stadium', id: 'Taman Kota & Stadion' },
    tagline: {
      en: 'High Crowd Surge · Anti-Scalping & Seat Control',
      id: 'Massa Ribuan Orang · Anti-Calo & Kontrol Tribun',
    },
    signalStatus: {
      en: 'Congested 5G Tower Surge',
      id: 'Padat Traffic Jaringan Saat Puncak',
    },
    signalLevel: 'weak',
    recommendedCategory: 'Music & Concerts',
    defaultVenueName: 'GBK Senayan Festival Park',
    defaultCity: 'Jakarta Pusat',
    skyColor: 0xdda286,
    fogColor: 0xd49c88,
    fogDensity: 0.0034,
    sunColor: 0xffb769,
    sunIntensity: 2.18,
    hemiSky: 0x98a4e4,
    hemiGround: 0x543a32,
    grassTop: 0x5fb04c,
    grassAlt: 0x73c25b,
    cliffColor: 0x7c8594,
    waterColor: 0x3b82f6,
    accentTint: '#6043E8',
    criticalModules: ['antiForgery', 'handover', 'multipleGates', 'posFly'],
    recommendedModules: ['antiForgery', 'handover', 'multipleGates', 'posFly', 'advancedAnalytics'],
    challenges: [
      {
        id: 'stadium-scalpers',
        title: { en: 'Scalpers & Forged E-KTP', id: 'Marak Calo & KTP Palsu' },
        problem: {
          en: 'Sold-out city shows trigger fake ID ticket swaps and duplicate QR scams.',
          id: 'Konser besar rawan penukaran gelang pakai KTP editan & transfer ilegal.',
        },
        solution: {
          en: 'Combine Anti-Forgery E-KTP detection with Official Handover KYC.',
          id: 'Gabungkan Anti-Forgery E-KTP + Official Handover biar bebas fraudster.',
        },
        requiredModules: ['antiForgery', 'handover'],
      },
      {
        id: 'stadium-surge',
        title: { en: 'Network Congestion at Peak Hour', id: 'Sinyal Lemot Saat Puncak Konser' },
        problem: {
          en: '5,000+ phones simultaneously choke mobile payment & e-ticket loading.',
          id: '5.000+ HP di satu titik membuat jaringan operator lambat saat jajan.',
        },
        solution: {
          en: 'Close-Loop Wallet + POSFly Offline keeps F&B sales moving smoothly.',
          id: 'Close-Loop Wallet + POSFly pastikan F&B tetap lancar saat BTS padat.',
        },
        requiredModules: ['closeLoop', 'posFly'],
      },
    ],
    plots: STANDARD_15_PLOTS,
  },
  indoor: {
    id: 'indoor',
    name: { en: 'Convention & Expo Hall', id: 'Convention & Expo Hall' },
    tagline: {
      en: 'Sponsor Engagement · Reserved Hall & POS Expo',
      id: 'Engagement Sponsor · Kursi VIP & POS Pameran',
    },
    signalStatus: {
      en: 'Dedicated Venue Wi-Fi',
      id: 'Wi-Fi Venue & Jaringan Stabil',
    },
    signalLevel: 'strong',
    recommendedCategory: 'Exhibitions & Expos',
    defaultVenueName: 'ICE BSD Convention Pavilion',
    defaultCity: 'Tangerang',
    skyColor: 0xa392c4,
    fogColor: 0x9788ba,
    fogDensity: 0.0031,
    sunColor: 0xffcf99,
    sunIntensity: 1.88,
    hemiSky: 0xbcb3e8,
    hemiGround: 0x45385c,
    grassTop: 0xe8e6f3,
    grassAlt: 0xd9d5ec,
    cliffColor: 0x4c486e,
    waterColor: 0x6043e8,
    accentTint: '#513EDD',
    criticalModules: ['posFly', 'advancedAnalytics', 'gamification', 'seatmap'],
    recommendedModules: ['posFly', 'advancedAnalytics', 'gamification', 'seatmap', 'sessionMgmt'],
    challenges: [
      {
        id: 'indoor-booth',
        title: { en: 'Uneven Sponsor Booth Traffic', id: 'Booth Pojok Sepi Pengunjung' },
        problem: {
          en: 'Visitors stay near the keynote stage while back-row sponsor booths sit empty.',
          id: 'Peserta hanya numpuk di panggung utama, booth tenant ujung sepi.',
        },
        solution: {
          en: 'Deploy TixFly Gamification quests & Spin Wheel to route traffic everywhere.',
          id: 'Aktifkan Gamification Quest & Spin Wheel agar seluruh booth ramai!',
        },
        requiredModules: ['gamification'],
      },
      {
        id: 'indoor-seating',
        title: { en: 'VIP & Keynote Seating Order', id: 'Pengaturan Kursi Keynote & VIP' },
        problem: {
          en: 'Unassigned auditorium seats cause VIP frustration before keynotes.',
          id: 'Kursi tanpa penomoran bikin tamu VVIP dan sponsor berebut baris depan.',
        },
        solution: {
          en: 'Add TixFly Seatmap for instant reserved seating & block holds.',
          id: 'Pasang TixFly Seatmap untuk denah kursi VIP bernomor anti bentrok.',
        },
        requiredModules: ['seatmap'],
      },
    ],
    plots: STANDARD_15_PLOTS,
  },
};

export const BIOME_LIST: BiomeConfig[] = [
  BIOMES.forest,
  BIOMES.mountain,
  BIOMES.beach,
  BIOMES.stadium,
  BIOMES.indoor,
];

export interface SimulationHealth {
  transactionScore: number;
  crowdFlowScore: number;
  engagementScore: number;
  securityScore: number;
  overallScore: number;
  solvedChallenges: string[];
  activeWarnings: Array<{
    title: { en: string; id: string };
    hint: { en: string; id: string };
    suggestedModule: GameModuleId;
  }>;
}

export function evaluateSimulationHealth(
  biomeId: BiomeId,
  placedModules: GameModuleId[],
  scale: CrowdScaleId,
  incidentPenalties?: {
    transaction?: number;
    crowdFlow?: number;
    engagement?: number;
    security?: number;
  },
): SimulationHealth {
  const biome = BIOMES[biomeId];
  const has = (m: GameModuleId) => placedModules.includes(m);
  const scalePenalty = scale === 'large' ? 10 : scale === 'medium' ? 4 : 0;

  // 1. Revenue, POS & Data Score
  let transactionScore = biome.signalLevel === 'blank' ? 22 : biome.signalLevel === 'weak' ? 44 : 58;
  if (has('posFly')) transactionScore += 28;
  if (has('closeLoop')) transactionScore += biome.signalLevel === 'blank' ? 44 : 26;
  if (has('advancedAnalytics')) transactionScore += 18;
  if (has('customBranding')) transactionScore += 12;
  if (has('posFly') && has('advancedAnalytics')) transactionScore += 8;
  transactionScore -= incidentPenalties?.transaction ?? 0;
  transactionScore = Math.max(10, Math.min(100, transactionScore - (has('closeLoop') ? 0 : scalePenalty)));

  // 2. Crowd Flow & Venue Operations Score
  let crowdFlowScore = 36 - scalePenalty;
  if (has('qrCheckin')) crowdFlowScore += 24;
  if (has('multipleGates')) crowdFlowScore += 22;
  if (has('seatmap')) crowdFlowScore += biomeId === 'indoor' || biomeId === 'stadium' ? 22 : 12;
  if (has('bagDrop')) crowdFlowScore += biomeId === 'mountain' || biomeId === 'forest' ? 18 : 10;
  if (has('racePack')) crowdFlowScore += biomeId === 'mountain' ? 20 : 10;
  if (has('sessionMgmt')) crowdFlowScore += biomeId === 'indoor' ? 20 : 10;
  crowdFlowScore -= incidentPenalties?.crowdFlow ?? 0;
  crowdFlowScore = Math.max(10, Math.min(100, crowdFlowScore));

  // 3. Audience Engagement & Brand Score
  let engagementScore = 34;
  if (has('gamification')) engagementScore += 28;
  if (has('photoTagging')) engagementScore += 24;
  if (has('customBranding')) engagementScore += 20;
  if (has('certificate')) engagementScore += 16;
  if (has('advancedAnalytics')) engagementScore += 10;
  if (has('seatmap')) engagementScore += 8;
  engagementScore -= incidentPenalties?.engagement ?? 0;
  engagementScore = Math.max(10, Math.min(100, engagementScore));

  // 4. Security & Anti-Fraud Trust Score
  let securityScore = 34 - Math.floor(scalePenalty * 0.6);
  if (has('antiForgery')) securityScore += 34;
  if (has('handover')) securityScore += 26;
  if (has('qrCheckin')) securityScore += 16;
  if (has('multipleGates')) securityScore += 10;
  if (has('bagDrop')) securityScore += 8;
  if (has('closeLoop')) securityScore += 8;
  securityScore -= incidentPenalties?.security ?? 0;
  securityScore = Math.max(10, Math.min(100, securityScore));

  const overallScore = Math.round(
    (transactionScore + crowdFlowScore + engagementScore + securityScore) / 4,
  );

  const solvedChallenges: string[] = [];
  const activeWarnings: SimulationHealth['activeWarnings'] = [];

  for (const ch of biome.challenges) {
    const isSolved = ch.requiredModules.every((req) => has(req));
    if (isSolved) {
      solvedChallenges.push(ch.id);
    } else {
      const missing = ch.requiredModules.find((req) => !has(req)) ?? ch.requiredModules[0];
      activeWarnings.push({
        title: ch.title,
        hint: ch.solution,
        suggestedModule: missing,
      });
    }
  }

  return {
    transactionScore,
    crowdFlowScore,
    engagementScore,
    securityScore,
    overallScore,
    solvedChallenges,
    activeWarnings,
  };
}

export function estimateHardwareAndBudget(
  biomeId: BiomeId,
  placedModules: GameModuleId[],
  scale: CrowdScaleId,
) {
  const biome = BIOMES[biomeId];
  const attendees =
    CROWD_SCALE_OPTIONS.find((s) => s.id === scale)?.attendees ?? 2000;

  const createEventAddonIds = Array.from(
    new Set(placedModules.flatMap((id) => GAME_MODULES[id].createEventAddonIds)),
  );

  const totalAddonEstimate = placedModules.reduce(
    (sum, modId) => sum + GAME_MODULES[modId].estimatedPrice,
    0,
  );

  const uniqueAddonCost = totalAddonEstimate;

  const missingRecommended = biome.recommendedModules.filter(
    (m) => !placedModules.includes(m),
  );

  return {
    attendees,
    placedCount: placedModules.length,
    createEventAddonIds,
    totalAddonEstimate,
    uniqueAddonCost,
    missingRecommended,
  };
}
