import type { CustomCheckoutField, EventCategory, EventItem } from '../types/tixfly';

export interface CategoryCheckoutTemplate {
  category: EventCategory;
  badgeEn: string;
  badgeId: string;
  titleEn: string;
  titleId: string;
  subtitleEn: string;
  subtitleId: string;
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  iconKey:
    | 'music'
    | 'sports'
    | 'conference'
    | 'expo'
    | 'brand'
    | 'park'
    | 'virtual'
    | 'tour';
  fields: CustomCheckoutField[];
}

export const CATEGORY_CHECKOUT_TEMPLATES: Record<EventCategory, CategoryCheckoutTemplate> = {
  'Music & Concerts': {
    category: 'Music & Concerts',
    badgeEn: 'Concert Gate & Wristband Form',
    badgeId: 'Form Gate Konser & Wristband',
    titleEn: 'Concert Entry & Wristband Verification',
    titleId: 'Verifikasi Gate & Penukaran Wristband',
    subtitleEn:
      'Required for anti-scalping ID checks, wave entry routing, and official concert merch pickup.',
    subtitleId:
      'Digunakan untuk verifikasi ID anti-calo, alur masuk gate, dan pengambilan merch resmi konser.',
    accentBgClass: 'bg-[#E11D84]/12',
    accentTextClass: 'text-[#E11D84] dark:text-[#FF62B5]',
    accentBorderClass: 'border-[#E11D84]/35',
    iconKey: 'music',
    fields: [
      {
        id: 'concert_id_number',
        label: 'National ID / Passport (Last 6 Digits)',
        labelId: 'No. KTP / SIM / Paspor (6 Digit Terakhir)',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. 884210',
        placeholderId: 'contoh: 884210',
        isCategoryDefault: true,
      },
      {
        id: 'concert_entry_wave',
        label: 'Preferred Arrival Wave',
        labelId: 'Gelombang Kedatangan / Gate Wave',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Wave 1 · Open Gate Early Entry',
          'Wave 2 · Pre-Show (1 Hour Before)',
          'Wave 3 · Main Act Arrival',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'concert_merch',
        label: 'Lightstick / Official Merch Pre-Book',
        labelId: 'Pre-Book Lightstick / Merch Resmi',
        type: 'select',
        required: false,
        enabled: true,
        options: [
          'No Merch Needed',
          'Official Lightstick (Venue Pickup)',
          'Tour T-Shirt (M / L)',
          'Tour T-Shirt (XL / XXL)',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'concert_emergency',
        label: 'Emergency Contact Phone',
        labelId: 'No. Kontak Darurat',
        type: 'tel',
        required: true,
        enabled: true,
        placeholder: '0812xxxxxxxx',
        placeholderId: '0812xxxxxxxx',
        isCategoryDefault: true,
      },
      {
        id: 'concert_policy',
        label: 'I agree to bring matching original ID for wristband redemption at the gate.',
        labelId: 'Saya siap menunjukkan kartu identitas asli saat penukaran wristband di gate.',
        type: 'checkbox',
        required: true,
        enabled: true,
        isCategoryDefault: true,
      },
    ],
  },

  'Arena & Sports': {
    category: 'Arena & Sports',
    badgeEn: 'Athlete & Race Pack Manifest',
    badgeId: 'Profil Atlet & Race Pack (RPC)',
    titleEn: 'Race Pack, BIB & Medical Safety Details',
    titleId: 'Data Race Pack, Nomor BIB & Keselamatan Medis',
    subtitleEn:
      'Synced directly with TixFly Race Pack Collection (RPC), BIB numbering, and medical response lanes.',
    subtitleId:
      'Terhubung otomatis dengan modul Race Pack Collection (RPC), cetak nama BIB, dan tim medis lapangan.',
    accentBgClass: 'bg-[#A3E635]/15',
    accentTextClass: 'text-[#3F6212] dark:text-[#C6FF34]',
    accentBorderClass: 'border-[#84CC16]/40',
    iconKey: 'sports',
    fields: [
      {
        id: 'sports_jersey',
        label: 'Race Jersey Size',
        labelId: 'Ukuran Jersey Race Pack',
        type: 'select',
        required: true,
        enabled: true,
        options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        isCategoryDefault: true,
      },
      {
        id: 'sports_bib_name',
        label: 'BIB Print Name (Max 12 Chars)',
        labelId: 'Nama di Nomor BIB (Maks 12 Huruf)',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. RAKA RUNS',
        placeholderId: 'contoh: RAKA RUNS',
        isCategoryDefault: true,
      },
      {
        id: 'sports_blood_type',
        label: 'Blood Type (Medical)',
        labelId: 'Golongan Darah (Medis)',
        type: 'select',
        required: true,
        enabled: true,
        options: ['A', 'B', 'AB', 'O', 'Unknown'],
        isCategoryDefault: true,
      },
      {
        id: 'sports_corral',
        label: 'Estimated Pace / Start Corral',
        labelId: 'Target Pace / Wave Start',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Wave A · Fast Pace (< 5:00/km)',
          'Wave B · Steady Pace (5:00 - 6:30/km)',
          'Wave C · Recreational (6:30 - 8:00/km)',
          'Wave D · Fun Run / Walk',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'sports_emergency',
        label: 'Emergency Contact (Name & Phone)',
        labelId: 'Kontak Darurat (Nama & No. HP)',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. Budi · 0813xxxxxxxx',
        placeholderId: 'contoh: Budi · 0813xxxxxxxx',
        isCategoryDefault: true,
      },
      {
        id: 'sports_club',
        label: 'Running Club / Community',
        labelId: 'Komunitas / Klub Olahraga',
        type: 'text',
        required: false,
        enabled: true,
        placeholder: 'e.g. Indorunners Jakarta',
        placeholderId: 'contoh: Indorunners Jakarta',
        isCategoryDefault: true,
      },
    ],
  },

  'Conference & Seminars': {
    category: 'Conference & Seminars',
    badgeEn: 'Delegate Badge & E-Certificate Form',
    badgeId: 'Profil Delegasi & E-Sertifikat',
    titleEn: 'Delegate Credentials & Session Track',
    titleId: 'Data Peserta Konferensi & Jalur Sesi',
    subtitleEn:
      'Used to print your networking lanyard badge, assign breakout rooms, and issue verified e-certificates.',
    subtitleId:
      'Digunakan untuk cetak badge lanyard, alokasi ruang breakout, dan penerbitan e-sertifikat otomatis.',
    accentBgClass: 'bg-[#38BDF8]/14',
    accentTextClass: 'text-[#0284C7] dark:text-[#38BDF8]',
    accentBorderClass: 'border-[#38BDF8]/35',
    iconKey: 'conference',
    fields: [
      {
        id: 'conf_company',
        label: 'Company / Organization',
        labelId: 'Perusahaan / Institusi',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. PT Karya Digital Nusantara',
        placeholderId: 'contoh: PT Karya Digital Nusantara',
        isCategoryDefault: true,
      },
      {
        id: 'conf_role',
        label: 'Job Title / Role',
        labelId: 'Jabatan / Profesi',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. Product Designer',
        placeholderId: 'contoh: Product Designer',
        isCategoryDefault: true,
      },
      {
        id: 'conf_cert_name',
        label: 'Full Name Printed on Certificate',
        labelId: 'Nama Lengkap untuk E-Sertifikat',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'Include academic title if needed',
        placeholderId: 'Sertakan gelar jika diperlukan',
        isCategoryDefault: true,
      },
      {
        id: 'conf_track',
        label: 'Primary Breakout Track',
        labelId: 'Minat Sesi Breakout Utama',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Keynote & Leadership',
          'Product & Design Systems',
          'Engineering & AI Architecture',
          'Growth, Marketing & Partnerships',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'conf_dietary',
        label: 'Catering / Dietary Preference',
        labelId: 'Preferensi Konsumsi / Diet',
        type: 'select',
        required: false,
        enabled: true,
        options: ['Regular Halal', 'Vegetarian', 'Vegan', 'Nut / Seafood Allergy'],
        isCategoryDefault: true,
      },
    ],
  },

  'Exhibitions & Expos': {
    category: 'Exhibitions & Expos',
    badgeEn: 'Expo Visitor & B2B Badge',
    badgeId: 'Form Pengunjung Expo & B2B',
    titleEn: 'Exhibition Visitor Profile & Slot',
    titleId: 'Profil Pengunjung & Slot Kunjungan Expo',
    subtitleEn:
      'Helps route B2B buyers, press passes, and timed hall entry smoothly with zero queue buildup.',
    subtitleId:
      'Memisahkan jalur visitor umum, trade buyer B2B, dan media agar antrean hall tetap lancar.',
    accentBgClass: 'bg-[#F59E0B]/14',
    accentTextClass: 'text-[#B45309] dark:text-[#FBBF24]',
    accentBorderClass: 'border-[#F59E0B]/35',
    iconKey: 'expo',
    fields: [
      {
        id: 'expo_visitor_type',
        label: 'Visitor Classification',
        labelId: 'Kategori Pengunjung',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Public Visitor',
          'Trade Buyer / B2B',
          'Media / Press',
          'VIP / Exhibitor Guest',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'expo_company',
        label: 'Company / Brand Name',
        labelId: 'Nama Perusahaan / Brand',
        type: 'text',
        required: false,
        enabled: true,
        placeholder: 'Optional for public visitors',
        placeholderId: 'Opsional untuk pengunjung umum',
        isCategoryDefault: true,
      },
      {
        id: 'expo_interest',
        label: 'Main Pavilion Interest',
        labelId: 'Paviliun / Area Minat Utama',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Main Showcase & New Launches',
          'Business Matching Lounge',
          'Curated Marketplace & Retail',
          'Talkshow & Live Demo Stage',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'expo_slot',
        label: 'Preferred Visit Time Slot',
        labelId: 'Slot Jam Kunjungan',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Morning (10:00 - 13:00)',
          'Afternoon (13:00 - 16:30)',
          'Evening (16:30 - 20:00)',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'expo_matchmaking',
        label: 'Opt-in to exhibitor B2B catalog & digital lead scan.',
        labelId: 'Izinkan scan QR badge saya untuk katalog & business matching exhibitor.',
        type: 'checkbox',
        required: false,
        enabled: true,
        isCategoryDefault: true,
      },
    ],
  },

  'Brand Activation': {
    category: 'Brand Activation',
    badgeEn: 'VIP Drop & Experience Access',
    badgeId: 'Form Akses VIP & Brand Drop',
    titleEn: 'Activation Batch & Guest Kit',
    titleId: 'Slot Sesi Experience & Goodie Kit',
    subtitleEn:
      'Reserve your timed pop-up experience slot, exclusive merch sizing, and social tag perks.',
    subtitleId:
      'Amankan slot sesi pop-up, ukuran goodie kit eksklusif, dan akses konten interaktif brand.',
    accentBgClass: 'bg-[#A855F7]/14',
    accentTextClass: 'text-[#7C3AED] dark:text-[#C084FC]',
    accentBorderClass: 'border-[#A855F7]/35',
    iconKey: 'brand',
    fields: [
      {
        id: 'brand_social',
        label: 'Instagram / TikTok Handle',
        labelId: 'Username Instagram / TikTok',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: '@yourhandle',
        placeholderId: '@usernamekamu',
        isCategoryDefault: true,
      },
      {
        id: 'brand_slot',
        label: 'Experience Session Batch',
        labelId: 'Pilih Batch Sesi Experience',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Batch 1 · 11:00 - 12:30',
          'Batch 2 · 13:30 - 15:00',
          'Batch 3 · 16:00 - 17:30',
          'Batch 4 · 18:30 - 20:00',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'brand_kit_size',
        label: 'Complimentary Apparel / Kit Size',
        labelId: 'Ukuran Apparel / Goodie Kit',
        type: 'select',
        required: false,
        enabled: true,
        options: ['S', 'M', 'L', 'XL', 'All Size'],
        isCategoryDefault: true,
      },
      {
        id: 'brand_media_consent',
        label: 'I consent to event photography & brand recap media appearance.',
        labelId: 'Saya menyetujui dokumentasi foto/video selama acara brand activation berlangsung.',
        type: 'checkbox',
        required: true,
        enabled: true,
        isCategoryDefault: true,
      },
    ],
  },

  'Theme Park & Attractions': {
    category: 'Theme Park & Attractions',
    badgeEn: 'Park Entry & Attraction Pass',
    badgeId: 'Form Tiket Wahana & Taman Hiburan',
    titleEn: 'Visit Date & Group Pass Details',
    titleId: 'Jadwal Kunjungan & Detail Rombongan',
    subtitleEn:
      'Pick your entry session and group profile for fast gate scanning and attraction readiness.',
    subtitleId:
      'Pilih tanggal kunjungan, sesi masuk wahana, dan kebutuhan rombongan keluarga Anda.',
    accentBgClass: 'bg-[#06B6D4]/14',
    accentTextClass: 'text-[#0E7490] dark:text-[#22D3EE]',
    accentBorderClass: 'border-[#06B6D4]/35',
    iconKey: 'park',
    fields: [
      {
        id: 'park_visit_date',
        label: 'Preferred Visit Date',
        labelId: 'Tanggal Kunjungan',
        type: 'date',
        required: true,
        enabled: true,
        isCategoryDefault: true,
      },
      {
        id: 'park_session',
        label: 'Entry Window',
        labelId: 'Sesi Masuk Taman',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Full Day Access (09:00 - 21:00)',
          'Morning Session (09:00 - 14:00)',
          'Sunset & Night Parade (16:00 - 21:00)',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'park_group_type',
        label: 'Visitor Group Type',
        labelId: 'Tipe Rombongan',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Adults / Friends',
          'Family with Kids (< 120 cm)',
          'Couple',
          'School / Corporate Outing',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'park_assist',
        label: 'Facility Request (Stroller / Locker)',
        labelId: 'Kebutuhan Fasilitas (Stroller / Loker)',
        type: 'select',
        required: false,
        enabled: true,
        options: [
          'None',
          'Reserve Smart Locker Info',
          'Kids Stroller / Wheelchair Assistance',
        ],
        isCategoryDefault: true,
      },
    ],
  },

  'Hybrid & Virtual Events': {
    category: 'Hybrid & Virtual Events',
    badgeEn: 'Live Stream & Hybrid Access',
    badgeId: 'Form Akses Virtual & Hybrid Stream',
    titleEn: 'Streaming Profile & Q&A Access',
    titleId: 'Profil Streaming & Prioritas Q&A',
    subtitleEn:
      'Your unique stream access link and interactive chat identity will be tied to this registration.',
    subtitleId:
      'Link akses live stream unik dan identitas ruang chat Q&A akan dikirim sesuai data ini.',
    accentBgClass: 'bg-[#6366F1]/14',
    accentTextClass: 'text-[#4F46E5] dark:text-[#818CF8]',
    accentBorderClass: 'border-[#6366F1]/35',
    iconKey: 'virtual',
    fields: [
      {
        id: 'virt_mode',
        label: 'Attendance Mode',
        labelId: 'Mode Kehadiran',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Online Live Stream (Interactive)',
          'On-Site Studio / Hybrid Venue',
          'On-Demand VOD Replay Only',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'virt_handle',
        label: 'Stream Chat / Q&A Display Name',
        labelId: 'Nama Tampilan di Chat & Q&A',
        type: 'text',
        required: true,
        enabled: true,
        placeholder: 'e.g. Nadia · Studio Jakarta',
        placeholderId: 'contoh: Nadia · Studio Jakarta',
        isCategoryDefault: true,
      },
      {
        id: 'virt_timezone',
        label: 'Local Timezone (For Reminders)',
        labelId: 'Zona Waktu (Pengingat Jadwal)',
        type: 'select',
        required: true,
        enabled: true,
        options: ['WIB (UTC+7)', 'WITA (UTC+8)', 'WIT (UTC+9)', 'SGT / MYT (UTC+8)', 'Other / Global'],
        isCategoryDefault: true,
      },
      {
        id: 'virt_question',
        label: 'Early Question for Speakers (Optional)',
        labelId: 'Pertanyaan Awal untuk Pembicara (Opsional)',
        type: 'textarea',
        required: false,
        enabled: true,
        placeholder: 'Submit a topic or question to prioritize during live Q&A...',
        placeholderId: 'Tulis pertanyaan atau topik yang ingin dibahas saat live Q&A...',
        isCategoryDefault: true,
      },
    ],
  },

  'Tours & Experiences': {
    category: 'Tours & Experiences',
    badgeEn: 'Traveler & Safety Manifest',
    badgeId: 'Manifest Peserta Tour & Keselamatan',
    titleEn: 'Meeting Point, Guide & Safety Details',
    titleId: 'Titik Kumpul, Bahasa Guide & Keamanan',
    subtitleEn:
      'Shared with your trip coordinator for seamless pickup, dietary prep, and safety manifest.',
    subtitleId:
      'Dikirim ke koordinator perjalanan untuk penjemputan tepat waktu, konsumsi, dan manifest keselamatan.',
    accentBgClass: 'bg-[#14B8A6]/14',
    accentTextClass: 'text-[#0F766E] dark:text-[#2DD4BF]',
    accentBorderClass: 'border-[#14B8A6]/35',
    iconKey: 'tour',
    fields: [
      {
        id: 'tour_pickup',
        label: 'Pickup / Meeting Point',
        labelId: 'Titik Kumpul / Penjemputan',
        type: 'select',
        required: true,
        enabled: true,
        options: [
          'Main Meeting Gate / Lobby',
          'Central City Shuttle Point',
          'Direct Arrival at Experience Site',
        ],
        isCategoryDefault: true,
      },
      {
        id: 'tour_lang',
        label: 'Preferred Guide Language',
        labelId: 'Bahasa Pemandu (Tour Guide)',
        type: 'select',
        required: true,
        enabled: true,
        options: ['Bahasa Indonesia', 'English', 'Bilingual (ID / EN)'],
        isCategoryDefault: true,
      },
      {
        id: 'tour_dietary',
        label: 'Allergies / Special Mobility Notes',
        labelId: 'Catatan Alergi / Makanan / Kesehatan',
        type: 'text',
        required: false,
        enabled: true,
        placeholder: 'e.g. Vegetarian, asthma inhaler, none',
        placeholderId: 'contoh: Vegetarian, alergi seafood, atau tidak ada',
        isCategoryDefault: true,
      },
      {
        id: 'tour_emergency',
        label: 'Emergency Family Contact',
        labelId: 'Nomor Darurat Keluarga',
        type: 'tel',
        required: true,
        enabled: true,
        placeholder: '0812xxxxxxxx',
        placeholderId: '0812xxxxxxxx',
        isCategoryDefault: true,
      },
      {
        id: 'tour_waiver',
        label: 'I confirm I am fit to join and agree to the tour safety briefing.',
        labelId: 'Saya dalam kondisi sehat dan menyetujui prosedur keselamatan selama tour.',
        type: 'checkbox',
        required: true,
        enabled: true,
        isCategoryDefault: true,
      },
    ],
  },
};

export function getDefaultCheckoutFieldsForCategory(
  category: EventCategory,
): CustomCheckoutField[] {
  const tpl = CATEGORY_CHECKOUT_TEMPLATES[category] ?? CATEGORY_CHECKOUT_TEMPLATES['Music & Concerts'];
  return tpl.fields.map((f) => ({
    ...f,
    options: f.options ? [...f.options] : undefined,
    enabled: f.enabled ?? true,
  }));
}

export function resolveEventCheckoutFields(event: Pick<EventItem, 'category' | 'checkoutFields'>): CustomCheckoutField[] {
  if (event.checkoutFields && event.checkoutFields.length > 0) {
    return event.checkoutFields;
  }
  return getDefaultCheckoutFieldsForCategory(event.category);
}
