import {
  BIOMES,
  CROWD_SCALE_OPTIONS,
  EVENT_TYPES,
  GAME_MODULES,
  estimateHardwareAndBudget,
  evaluateSimulationHealth,
  getModuleIdsForEventType,
  isModuleAllowedForEventType,
  type BiomeId,
  type CrowdScaleId,
  type EventTypeId,
  type GameModuleId,
} from './eventGameConfig';

export function formatShortIDR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(2).replace(/\.00$/, '').replace('.', ',');
    return `${sign}Rp${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp${val} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}Rp${abs.toLocaleString('id-ID')}`;
}

export interface FieldActivityRecord {
  id: string;
  visitorName: string;
  visitorBadge: string;
  actionSummary: string;
  lineItems: string[];
  metricLabel: string;
  metricValue: string;
  pointsEarned: number;
  pointsBalanceLabel: string;
  statusTag: string;
  timeAgo: string;
}

export interface ModuleFieldCaseProfile {
  moduleId: GameModuleId;
  fieldFunctionHeadline: string;
  realCaseNarrative: string;
  beforeLabel: string;
  beforeValue: string;
  afterLabel: string;
  afterValue: string;
  deltaBadge: string;
  liveThroughputMetric: string;
  dashboardSyncNote: string;
  records: FieldActivityRecord[];
}

export interface EcosystemImpactSummary {
  totalAttendees: number;
  activeCount: number;
  isFullEcosystem: boolean;
  projectedTicketGross: number;
  projectedFnbMerchGross: number;
  cashlessUpliftAmount: number;
  leakagePreventedAmount: number;
  gateSecondsPerPax: number;
  gateClearanceMinutes: number;
  sponsorLiftPct: number;
  settlementTimeLabel: string;
  overallEfficiencyPct: number;
  health: ReturnType<typeof evaluateSimulationHealth>;
  estimatedAddonCost: number;
}

const SCALE_MULT: Record<CrowdScaleId, number> = {
  small: 0.45,
  medium: 1,
  large: 2.4,
};

function getCategoryCommerceMenu(eventType: EventTypeId, langId: 'en' | 'id') {
  const isId = langId === 'id';
  switch (eventType) {
    case 'sports':
      return {
        fnb1: isId ? '1x Isotonic Drink + Energy Gel (Rp55rb)' : '1x Isotonic + Energy Gel (Rp55k)',
        fnb2: isId ? '2x Cold Brew Recovery (Rp80rb)' : '2x Cold Brew Recovery (Rp80k)',
        merch1: isId ? '1x Official Finisher Tee (Rp220rb)' : '1x Official Finisher Tee (Rp220k)',
        merch2: isId ? '1x Running Cap & Medali Strap (Rp145rb)' : '1x Running Cap & Strap (Rp145k)',
        passLabel: 'Pelari BIB #1042',
        zoneName: isId ? 'Finish Recovery Zone' : 'Finish Recovery Zone',
        questGoal: isId ? '4/4 Pos Hidrasi & Sponsor' : '4/4 Hydration & Sponsor Booths',
        questPrize: isId ? 'Voucher Pijat Sport & +350 pts' : 'Sports Recovery Pass & +350 pts',
      };
    case 'conference':
      return {
        fnb1: isId ? '1x Executive Lunch Box + Latte (Rp115rb)' : '1x Executive Lunch + Latte (Rp115k)',
        fnb2: isId ? '2x Espresso Bar Networking (Rp75rb)' : '2x Espresso Bar (Rp75k)',
        merch1: isId ? '1x Workshop Playbook Hardcover (Rp180rb)' : '1x Workshop Playbook (Rp180k)',
        merch2: isId ? '1x Exclusive Summit Polo (Rp240rb)' : '1x Summit Polo Shirt (Rp240k)',
        passLabel: 'Delegate Track B',
        zoneName: isId ? 'Foyer Networking Hall' : 'Foyer Networking Hall',
        questGoal: isId ? '5/5 Sesi & Partner Showcase' : '5/5 Sessions & Partner Booths',
        questPrize: isId ? 'VIP Lounge Upgrade & +400 pts' : 'VIP Lounge Access & +400 pts',
      };
    case 'expo':
      return {
        fnb1: isId ? '2x Matcha Boba Tenant #12 (Rp84rb)' : '2x Matcha Boba Tenant #12 (Rp84k)',
        fnb2: isId ? '1x Gourmet Taco Platter (Rp95rb)' : '1x Gourmet Taco Platter (Rp95k)',
        merch1: isId ? '1x Limited Artisan Blindbox (Rp260rb)' : '1x Artisan Blindbox (Rp260k)',
        merch2: isId ? '1x Tote Bag + Enamel Pin Set (Rp130rb)' : '1x Tote & Pin Set (Rp130k)',
        passLabel: 'All-Day Expo Pass',
        zoneName: isId ? 'Paviliun Tenant B3' : 'Tenant Pavilion B3',
        questGoal: isId ? '6/6 Cap Kunjungan Booth' : '6/6 Exhibitor Stamps',
        questPrize: isId ? 'Cashback Voucher Rp50rb & +500 pts' : 'Rp50k Cashback & +500 pts',
      };
    case 'activation':
      return {
        fnb1: isId ? '1x Signature Brand Mocktail (Rp65rb)' : '1x Signature Mocktail (Rp65k)',
        fnb2: isId ? '2x Pop-Up Croffle Box (Rp90rb)' : '2x Pop-Up Croffle Box (Rp90k)',
        merch1: isId ? '1x Collab Drop Jacket (Rp450rb)' : '1x Collab Drop Jacket (Rp450k)',
        merch2: isId ? '1x Limited Collector Pouch (Rp150rb)' : '1x Collector Pouch (Rp150k)',
        passLabel: 'Brand VIP Guest',
        zoneName: isId ? 'Brand Pop-Up Lounge' : 'Brand Pop-Up Lounge',
        questGoal: isId ? '3/3 Demo Produk Interaktif' : '3/3 Product Demo Missions',
        questPrize: isId ? 'Free Merch Drop & +600 pts' : 'Free Merch Drop & +600 pts',
      };
    case 'themepark':
      return {
        fnb1: isId ? '2x Burger Combo + Funnel Cake (Rp165rb)' : '2x Burger Combo & Cake (Rp165k)',
        fnb2: isId ? '3x Gelato Cup Keluarga (Rp120rb)' : '3x Family Gelato Cups (Rp120k)',
        merch1: isId ? '1x Fast-Track Bracelet + Toy (Rp290rb)' : '1x Fast-Track Add-on (Rp290k)',
        merch2: isId ? '1x Rain Poncho & Souvenir Hat (Rp110rb)' : '1x Souvenir Hat Pack (Rp110k)',
        passLabel: 'Family Express Pass',
        zoneName: isId ? 'Plaza Wahana Utama' : 'Main Ride Plaza',
        questGoal: isId ? '5/5 Check-in Wahana' : '5/5 Attraction Check-ins',
        questPrize: isId ? '1x Skip-the-Line & +320 pts' : '1x Skip-the-Line & +320 pts',
      };
    case 'tours':
      return {
        fnb1: isId ? '2x Artisanal Picnic Basket (Rp185rb)' : '2x Artisanal Picnic (Rp185k)',
        fnb2: isId ? '2x Kopi Tubruk & Klepon Hangat (Rp68rb)' : '2x Local Coffee & Pastry (Rp68k)',
        merch1: isId ? '1x Cultural Tour Audio Kit (Rp140rb)' : '1x Audio Guide Kit (Rp140k)',
        merch2: isId ? '1x Batik Scarf Edisi Lokasi (Rp210rb)' : '1x Heritage Scarf (Rp210k)',
        passLabel: 'Guided Group A',
        zoneName: isId ? 'Pos Istirahat & Kurasi' : 'Curation Rest Stop',
        questGoal: isId ? '4/4 Checkpoint Destinasi' : '4/4 Trail Checkpoints',
        questPrize: isId ? 'Sertifikat & Lokal Voucher +280 pts' : 'Local Voucher & +280 pts',
      };
    case 'hybrid':
      return {
        fnb1: isId ? '1x Studio Cold Brew + Snack Pack (Rp85rb)' : '1x Studio Brew & Snack (Rp85k)',
        fnb2: isId ? '2x Iced Caramel Oat (Rp96rb)' : '2x Iced Caramel Oat (Rp96k)',
        merch1: isId ? '1x Creator Deskmat Edisi Terbatas (Rp275rb)' : '1x Creator Deskmat (Rp275k)',
        merch2: isId ? '1x Digital + Physical Swag Bundle (Rp195rb)' : '1x Swag Bundle (Rp195k)',
        passLabel: 'On-Site VIP Studio',
        zoneName: isId ? 'Live Broadcast Lounge' : 'Broadcast Lounge',
        questGoal: isId ? 'Q&A Polling + 3 Sponsor Code' : 'Live Q&A + 3 Sponsor Codes',
        questPrize: isId ? 'Meet & Greet Slot & +500 pts' : 'Meet & Greet Slot & +500 pts',
      };
    case 'music':
    default:
      return {
        fnb1: isId ? '2x Es Kopi Susu Festival (Rp70rb)' : '2x Festival Iced Latte (Rp70k)',
        fnb2: isId ? '1x Ayam Geprek Rice Box + Soda (Rp65rb)' : '1x Loaded Meal + Soda (Rp65k)',
        merch1: isId ? '1x Hoodie Official Tour 2026 (Rp340rb)' : '1x Official Tour Hoodie (Rp340k)',
        merch2: isId ? '1x Lightstick + Poster Pack (Rp175rb)' : '1x Lightstick & Poster (Rp175k)',
        passLabel: 'Festival Pass',
        zoneName: isId ? 'F&B & Merch Row A' : 'F&B & Merch Row A',
        questGoal: isId ? '5/5 Sponsor Stage Quest' : '5/5 Sponsor Stage Quests',
        questPrize: isId ? 'VIP Bar Drink + Priority Pit (+450 pts)' : 'VIP Drink + Pit Pass (+450 pts)',
      };
  }
}

export function buildModuleFieldCase(
  moduleId: GameModuleId,
  eventType: EventTypeId,
  biomeId: BiomeId,
  crowdScale: CrowdScaleId,
  langId: 'en' | 'id',
): ModuleFieldCaseProfile {
  const isId = langId === 'id';
  const mod = GAME_MODULES[moduleId];
  const ev = EVENT_TYPES[eventType];
  const biome = BIOMES[biomeId];
  const menu = getCategoryCommerceMenu(eventType, langId);
  const scaleMult = SCALE_MULT[crowdScale];
  const isOfflineTerrain = biome.signalLevel !== 'strong';
  const signalNote = isOfflineTerrain
    ? isId
      ? `Area ${biome.name[langId]} punya risiko ${biome.signalStatus.id.toLowerCase()}, namun perangkat TixFly tetap menyimpan log lokal & auto-sync.`
      : `${biome.name[langId]} has ${biome.signalStatus.en.toLowerCase()}, so TixFly buffers locally and auto-syncs.`
    : isId
      ? `Berjalan sinkron penuh di jaringan ${biome.name[langId]} dengan dashboard EO real-time.`
      : `Runs seamlessly on ${biome.name[langId]} network with live EO dashboard sync.`;

  switch (moduleId) {
    case 'posFly': {
      const avgOrder = 195_000;
      const dailyGmv = Math.round(avgOrder * 340 * scaleMult);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Kasir F&B & Merch terintegrasi Close-Loop — nol kebocoran omzet tenant'
          : 'Unified F&B & Merch POS synced to Close-Loop — zero tenant revenue leakage',
        realCaseNarrative: isId
          ? `Setiap pengunjung jajan atau beli merchandise di ${menu.zoneName}, daftar item, pajak/bagi hasil EO, dan poin loyalitas pengunjung langsung tercatat otomatis ke dashboard tanpa rekap manual akhir malam. ${signalNote}`
          : `Every food, drink, or merch checkout at ${menu.zoneName} itemizes SKUs, automatically splits EO revenue share, and credits loyalty points straight to the visitor's pass. ${signalNote}`,
        beforeLabel: isId ? 'Kasir Manual / Cash' : 'Manual Cash / Excel',
        beforeValue: isId ? '8–14% potensi bocor · H+5 rekap' : '8–14% cash leak · H+5 recon',
        afterLabel: isId ? 'Dengan POSFly' : 'With POSFly',
        afterValue: isId ? `0% bocor · ${formatShortIDR(dailyGmv)} live` : `0% leak · ${formatShortIDR(dailyGmv)} live`,
        deltaBadge: isId ? '+34% Omzet Tenant' : '+34% Tenant GMV',
        liveThroughputMetric: isId
          ? `${Math.round(14 * scaleMult)} trx/menit · Rata-rata 8 dtk bayar`
          : `${Math.round(14 * scaleMult)} tx/min · 8s checkout`,
        dashboardSyncNote: isId
          ? 'Split fee tenant-EO, stok SKU kritis, dan jam belanja puncak langsung tampil di laporan EO.'
          : 'Tenant-EO split, low SKU alerts, and peak spending hours update live in EO BI.',
        records: [
          {
            id: 'pos-1',
            visitorName: 'Nadia Rahma',
            visitorBadge: menu.passLabel,
            actionSummary: isId ? `Checkout ${menu.zoneName}` : `Checkout at ${menu.zoneName}`,
            lineItems: [menu.fnb1, menu.merch1],
            metricLabel: isId ? 'Total Belanja' : 'Order Total',
            metricValue: 'Rp410.000',
            pointsEarned: 410,
            pointsBalanceLabel: isId ? 'Saldo: 1.240 pts' : 'Balance: 1,240 pts',
            statusTag: isId ? 'Tap Gelang Close-Loop · Lunas' : 'Close-Loop Tap · Paid',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'pos-2',
            visitorName: 'Dimas Pratama',
            visitorBadge: 'VIP Pass #089',
            actionSummary: isId ? 'Beli Paket Merch + Minuman' : 'Merch & Drink Bundle',
            lineItems: [menu.merch2, menu.fnb2],
            metricLabel: isId ? 'Total Belanja' : 'Order Total',
            metricValue: 'Rp245.000',
            pointsEarned: 245,
            pointsBalanceLabel: isId ? 'Saldo: 890 pts' : 'Balance: 890 pts',
            statusTag: isId ? 'Struk WA + Split EO Otomatis' : 'WA Receipt + Auto Split',
            timeAgo: isId ? '18 dtk lalu' : '18s ago',
          },
          {
            id: 'pos-3',
            visitorName: 'Ayu Lestari',
            visitorBadge: 'Reguler Pass',
            actionSummary: isId ? 'Redeem Promo Poin + Top-Up Item' : 'Point Discount + Item Buy',
            lineItems: [menu.fnb1, isId ? 'Potongan 200 pts (-Rp20rb)' : '200 pts Discount (-Rp20k)'],
            metricLabel: isId ? 'Total Bayar Net' : 'Net Paid',
            metricValue: 'Rp45.000',
            pointsEarned: 45,
            pointsBalanceLabel: isId ? 'Saldo: 315 pts' : 'Balance: 315 pts',
            statusTag: isOfflineTerrain
              ? isId
                ? 'Offline Cache Synced'
                : 'Offline Cache Synced'
              : 'QRIS / Tap Lunas',
            timeAgo: isId ? '42 dtk lalu' : '42s ago',
          },
          {
            id: 'pos-4',
            visitorName: 'Rizky Fauzan',
            visitorBadge: menu.passLabel,
            actionSummary: isId ? 'Belanja Grup (3 Tiket Terhubung)' : 'Group Order (3 Linked Passes)',
            lineItems: [menu.fnb2, menu.merch1],
            metricLabel: isId ? 'Total Belanja' : 'Order Total',
            metricValue: 'Rp420.000',
            pointsEarned: 420,
            pointsBalanceLabel: isId ? 'Saldo: 1.650 pts' : 'Balance: 1,650 pts',
            statusTag: isId ? 'Sync Dashboard EO H+0' : 'Synced to EO H+0',
            timeAgo: isId ? '1 mnt lalu' : '1m ago',
          },
        ],
      };
    }

    case 'closeLoop': {
      const floatVolume = Math.round(285_000_000 * scaleMult);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Gelang/QR Tiket jadi dompet cashless offline-first + kumpul poin belanja'
          : 'Wristband/QR acts as an offline-first cashless wallet with instant point rewards',
        realCaseNarrative: isId
          ? `Di ${biome.name[langId]}, sinyal seluler sering tersendat saat ramai. Close-Loop menyimpan saldo terenkripsi di gelang/QR sehingga tap bayar hanya 0.6 detik tanpa gagal sinyal, plus otomatis memberi poin setiap jajan.`
          : `At ${biome.name[langId]}, cellular networks clog during peaks. Close-Loop stores encrypted balance on RFID/QR so taps complete in 0.6s offline, awarding loyalty points on every spend.`,
        beforeLabel: isId ? 'QRIS Biasa / Tunai' : 'Standard QRIS / Cash',
        beforeValue: isId ? '35–90 dtk antri · Sering timeout' : '35–90s queue · Signal drops',
        afterLabel: isId ? 'Dengan Close-Loop' : 'With Close-Loop',
        afterValue: isId ? `0.6 dtk/tap · ${formatShortIDR(floatVolume)}` : `0.6s tap · ${formatShortIDR(floatVolume)}`,
        deltaBadge: isId ? '0% Gagal Sinyal' : '0% Signal Failure',
        liveThroughputMetric: isId ? '0.6 dtk tap NFC · Auto-refund saldo sisa' : '0.6s NFC tap · Auto-refund balance',
        dashboardSyncNote: isId
          ? 'Total saldo mengendap, top-up QRIS/VA, dan pola jam belanja terbaca langsung di dashboard keuangan EO.'
          : 'Deposit float, top-up channels, and spend velocity stream live to finance dashboard.',
        records: [
          {
            id: 'cl-1',
            visitorName: 'Kevin Tanoto',
            visitorBadge: 'RFID Band #4412',
            actionSummary: isId ? 'Top-Up Saldo Sebelum Masuk Arena' : 'Pre-Event Wallet Top-Up',
            lineItems: [
              isId ? 'Isi Saldo Rp500.000 via QRIS' : 'Top-Up Rp500,000 via QRIS',
              isId ? 'Bonus Poin Early Top-Up (+100 pts)' : 'Early Top-Up Bonus (+100 pts)',
            ],
            metricLabel: isId ? 'Saldo Aktif' : 'Active Balance',
            metricValue: 'Rp500.000',
            pointsEarned: 100,
            pointsBalanceLabel: isId ? 'Total Poin: 540 pts' : 'Total Points: 540 pts',
            statusTag: isId ? 'Terhubung ke Tiket Utama' : 'Bound to Primary Ticket',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'cl-2',
            visitorName: 'Gita Nirmala',
            visitorBadge: 'Wristband #2190',
            actionSummary: isId ? `Tap Bayar Tanpa Sinyal (${biome.name[langId]})` : `Offline Tap Payment`,
            lineItems: [menu.fnb1, isId ? 'Sisa Saldo Rp310.000' : 'Remaining Balance Rp310k'],
            metricLabel: isId ? 'Kecepatan Tap' : 'Tap Speed',
            metricValue: '0.6 dtk',
            pointsEarned: 70,
            pointsBalanceLabel: isId ? 'Total Poin: 780 pts' : 'Total Points: 780 pts',
            statusTag: isId ? 'Offline Signed Token · Sah' : 'Offline Token · Valid',
            timeAgo: isId ? '14 dtk lalu' : '14s ago',
          },
          {
            id: 'cl-3',
            visitorName: 'Fajar Hidayat',
            visitorBadge: 'VIP Band #0114',
            actionSummary: isId ? 'Tukar 500 Poin ke Saldo Belanja' : 'Redeem 500 Pts to Wallet',
            lineItems: [
              isId ? 'Konversi 500 pts → Voucher Rp50rb' : '500 pts → Rp50k Wallet Credit',
              isId ? 'Bisa dipakai di semua tenant POSFly' : 'Usable across all POSFly booths',
            ],
            metricLabel: isId ? 'Nilai Ditukar' : 'Redeemed Value',
            metricValue: 'Rp50.000',
            pointsEarned: 0,
            pointsBalanceLabel: isId ? 'Sisa Poin: 420 pts' : 'Pts Left: 420 pts',
            statusTag: isId ? 'Saldo Langsung Bertambah' : 'Instant Credit Applied',
            timeAgo: isId ? '36 dtk lalu' : '36s ago',
          },
        ],
      };
    }

    case 'qrCheckin': {
      const ratePerMin = Math.round(44 * scaleMult);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Scan QR multi-perangkat kecepatan tinggi (tetap jalan saat offline)'
          : 'High-speed multi-device QR scanning with full offline resilience',
        realCaseNarrative: isId
          ? `Di gate utama ${ev.name[langId]}, petugas memindai QR E-Ticket dari WhatsApp hanya dalam 1.8 detik per pengunjung. Jika sinyal di ${biome.name[langId]} mendadak drop, scanner tidak macet karena daftar validasi sudah tersimpan lokal.`
          : `At the main entrance of ${ev.name[langId]}, staff scan WhatsApp E-Tickets in 1.8s per guest. Even if ${biome.name[langId]} drops signal, local encrypted validation keeps lines moving.`,
        beforeLabel: isId ? 'Cek Daftar Excel / Kertas' : 'Spreadsheet / Paper List',
        beforeValue: isId ? '18–25 dtk/orang · Antrean mengular' : '18–25s/guest · Gate bottleneck',
        afterLabel: isId ? 'Dengan QR Check-in' : 'With QR Check-in',
        afterValue: isId ? `1.8 dtk/orang · ${ratePerMin} pax/mnt` : `1.8s/guest · ${ratePerMin} pax/min`,
        deltaBadge: isId ? '10x Lebih Cepat' : '10x Faster Entry',
        liveThroughputMetric: isId ? '1.8 dtk/scan · Anti double-scan otomatis' : '1.8s/scan · Auto anti-duplication',
        dashboardSyncNote: isId
          ? 'Grafik kedatangan pengunjung per jam & rasio no-show tampil real-time di dashboard.'
          : 'Hourly arrival curve & no-show ratio update live on EO dashboard.',
        records: [
          {
            id: 'qr-1',
            visitorName: 'Putri Devina',
            visitorBadge: menu.passLabel,
            actionSummary: isId ? 'Check-in Gate Utama A-02' : 'Checked In Gate A-02',
            lineItems: [
              isId ? '1x Tiket Reguler #TX-90218' : '1x Regular Pass #TX-90218',
              isId ? 'Bonus Check-in Awal Sebelum Jam Puncak' : 'Early Arrival Check-in Bonus',
            ],
            metricLabel: isId ? 'Durasi Scan' : 'Scan Time',
            metricValue: '1.6 dtk',
            pointsEarned: 50,
            pointsBalanceLabel: isId ? 'Saldo: 50 pts' : 'Balance: 50 pts',
            statusTag: isId ? 'Masuk Sukses · QR Terkunci' : 'Admitted · QR Locked',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'qr-2',
            visitorName: 'Chandra Kusuma',
            visitorBadge: 'Grup 4 Orang',
            actionSummary: isId ? 'Check-in Cepat 4 Tiket Sekaligus' : 'Batch Check-in (4 Passes)',
            lineItems: [
              isId ? '4x Tiket Terverifikasi dalam 1 Pesanan' : '4x Linked Passes Verified',
              isId ? 'Langsung terbit akses keluar-masuk zona' : 'Zone access instantly activated',
            ],
            metricLabel: isId ? 'Total Waktu 4 Pax' : '4-Pax Scan Time',
            metricValue: '5.4 dtk',
            pointsEarned: 120,
            pointsBalanceLabel: isId ? 'Saldo: 320 pts' : 'Balance: 320 pts',
            statusTag: isOfflineTerrain ? 'Offline Buffer Ready' : 'Cloud Synced',
            timeAgo: isId ? '9 dtk lalu' : '9s ago',
          },
          {
            id: 'qr-3',
            visitorName: 'Bagas Wijaya',
            visitorBadge: 'Screenshot Test',
            actionSummary: isId ? 'Sistem Deteksi Duplikat QR' : 'Duplicate Screenshot Blocked',
            lineItems: [
              isId ? 'QR #TX-77412 sudah masuk pk 16:04 WIB' : 'QR #TX-77412 already scanned 16:04',
              isId ? 'Layar scanner langsung merah + alarm halus' : 'Instant duplicate red alert on PDA',
            ],
            metricLabel: isId ? 'Status Keamanan' : 'Security Check',
            metricValue: isId ? 'Diblokir 0.4 dtk' : 'Blocked 0.4s',
            pointsEarned: 0,
            pointsBalanceLabel: isId ? '1x Tiket Ilegal Dicegah' : '1 Duplicate Blocked',
            statusTag: isId ? 'Anti Double-Entry Aktif' : 'Double-Entry Prevented',
            timeAgo: isId ? '31 dtk lalu' : '31s ago',
          },
        ],
      };
    }

    case 'multipleGates': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Pecah jalur VIP, Reguler, dan Tenant agar antrean tidak saling bertabrakan'
          : 'Dedicated VIP, General, and Crew lanes with live crowd balancing',
        realCaseNarrative: isId
          ? `Saat pintu dibuka serentak untuk ${CROWD_SCALE_OPTIONS.find((s) => s.id === crowdScale)?.label}, sistem mengarahkan pemegang tiket VIP, Reguler, dan Media ke gate masing-masing serta memperingatkan tim jika salah satu gate melebihi kapasitas.`
          : `When doors open for ${CROWD_SCALE_OPTIONS.find((s) => s.id === crowdScale)?.label}, attendees automatically route to VIP, Regular, or Crew lanes while dashboard monitors live gate load.`,
        beforeLabel: isId ? '1 Pintu Campur Semua Tier' : 'Single Mixed Entrance',
        beforeValue: isId ? '45 mnt antri VIP & GA campur' : '45m mixed VIP/GA congestion',
        afterLabel: isId ? 'Dengan Multiple Gates' : 'With Multiple Gates',
        afterValue: isId ? '6 mnt habis antrean per wave' : '6m wave clearance per lane',
        deltaBadge: isId ? '85% Lebih Lancar' : '85% Less Queueing',
        liveThroughputMetric: isId ? '4 Jalur Terpisah · Beban Gate Seimbang' : '4 Segregated Lanes · Balanced Load',
        dashboardSyncNote: isId
          ? 'Peta beban tiap gate (Gate A 72%, Gate VIP 38%, Gate B 64%) memudahkan EO geser petugas.'
          : 'Live per-gate utilization helps ops redeploy marshals in real time.',
        records: [
          {
            id: 'mg-1',
            visitorName: 'Siti Maulida',
            visitorBadge: 'VVIP Express',
            actionSummary: isId ? 'Masuk via Jalur Khusus Gate VIP-1' : 'Entered via VIP-1 Express',
            lineItems: [
              isId ? 'Validasi Zona VIP Priority Only' : 'VIP Priority Zone Validated',
              isId ? 'Waktu tunggu antrean: 0 menit' : 'Queue wait time: 0 minutes',
            ],
            metricLabel: isId ? 'Beban Gate VIP-1' : 'VIP-1 Load',
            metricValue: '34% (Lancar)',
            pointsEarned: 80,
            pointsBalanceLabel: isId ? 'Welcome Bonus: +80 pts' : 'Welcome: +80 pts',
            statusTag: isId ? 'Rute VIP Terverifikasi' : 'VIP Route Verified',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'mg-2',
            visitorName: 'Raka Aditya',
            visitorBadge: 'Salah Jalur Dialihkan',
            actionSummary: isId ? 'Tiket Reguler Dicegah Masuk Gate VIP' : 'GA Pass Routed Back to Gate B',
            lineItems: [
              isId ? 'Scanner Gate VIP menolak kategori Reguler' : 'VIP Gate rejected GA tier politely',
              isId ? 'Diarahkan otomatis ke Gate B (antrean 2 mnt)' : 'Directed to Gate B (2m wait)',
            ],
            metricLabel: isId ? 'Akurasi Zona' : 'Zone Accuracy',
            metricValue: '100%',
            pointsEarned: 0,
            pointsBalanceLabel: isId ? 'Zero Salah Masuk Area' : 'Zero Zone Mixing',
            statusTag: isId ? 'Auto Zone Lock Aktif' : 'Zone Lock Enforced',
            timeAgo: isId ? '22 dtk lalu' : '22s ago',
          },
          {
            id: 'mg-3',
            visitorName: 'Aldi Kurniawan',
            visitorBadge: 'Crew & Tenant',
            actionSummary: isId ? 'Akses Loading Barang via Service Gate' : 'Vendor Access via Service Gate',
            lineItems: [
              isId ? 'Scan Badge Tenant Booth #04' : 'Tenant Badge #04 Scanned',
              isId ? 'Terpisah total dari jalur penonton umum' : 'Separated from visitor corridors',
            ],
            metricLabel: isId ? 'Beban Gate B' : 'Gate B Load',
            metricValue: '61% (Normal)',
            pointsEarned: 0,
            pointsBalanceLabel: isId ? 'Audit Jam Masuk Crew' : 'Crew Entry Logged',
            statusTag: isId ? 'Vendor Log Tersimpan' : 'Vendor Log Saved',
            timeAgo: isId ? '49 dtk lalu' : '49s ago',
          },
        ],
      };
    }

    case 'antiForgery': {
      const blockedCount = Math.round(28 * scaleMult);
      const savedLoss = Math.round(blockedCount * ev.defaultVipPrice);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Verifikasi E-KTP + Wajah saat beli & masuk — basmi calo & tiket palsu'
          : 'E-KTP & biometric check at purchase & gate — stops scalpers and fake IDs',
        realCaseNarrative: isId
          ? `Untuk event high-demand ${ev.name[langId]}, sistem mengunci 1 E-KTP per kuota pembeli dan mencocokkan nama/foto saat check-in. Calo borongan atau PDF tiket editan langsung ditolak sistem sebelum lolos ke dalam venue.`
          : `For high-demand ${ev.name[langId]}, 1 national ID locks per ticket quota and verifies holder face/ID at entry, rejecting bulk bots and doctored PDF tickets.`,
        beforeLabel: isId ? 'Tiket PDF Bebas Duplikat' : 'Unverified PDF Tickets',
        beforeValue: isId ? 'Calo borong + tiket palsu lolos' : 'Scalper bots & fake PDFs',
        afterLabel: isId ? 'Dengan Anti-Forgery ID' : 'With Anti-Forgery ID',
        afterValue: isId ? `${blockedCount} calo diblokir · Hemat ${formatShortIDR(savedLoss)}` : `${blockedCount} blocked · Saved ${formatShortIDR(savedLoss)}`,
        deltaBadge: isId ? '99.4% Akurasi ID' : '99.4% ID Match',
        liveThroughputMetric: isId ? `${blockedCount} percobaan curang ditolak hari ini` : `${blockedCount} fraud attempts stopped`,
        dashboardSyncNote: isId
          ? 'Log percobaan NIK ganda, IP bot, dan daftar blacklist terpantau langsung oleh tim keamanan EO.'
          : 'Duplicate NIK attempts and blocked bot signatures appear in live security audit.',
        records: [
          {
            id: 'af-1',
            visitorName: 'Raka Aditya',
            visitorBadge: 'E-KTP Match 99.4%',
            actionSummary: isId ? 'Verifikasi E-KTP & Wajah di Pintu VIP' : 'ID & Face Match at VIP Door',
            lineItems: [
              isId ? 'NIK ••••••••0912 cocok dengan pemilik tiket' : 'ID ••••••••0912 matched ticket owner',
              isId ? 'Waktu verifikasi optik: 1.9 detik' : 'Optical check completed in 1.9s',
            ],
            metricLabel: isId ? 'Skor Kecocokan' : 'Match Score',
            metricValue: '99.4%',
            pointsEarned: 50,
            pointsBalanceLabel: isId ? 'Verified Fan Badge' : 'Verified Fan Badge',
            statusTag: isId ? 'Identitas Asli Terkonfirmasi' : 'Identity Confirmed',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'af-2',
            visitorName: 'Akun Bot #8812',
            visitorBadge: 'DITOLAK SISTEM',
            actionSummary: isId ? 'Upaya Borong 12 Tiket pakai 1 NIK' : 'Bulk Attempt (12 Tickets / 1 ID)',
            lineItems: [
              isId ? 'Deteksi pola NIK identik + proxy reseller' : 'Duplicate ID + reseller proxy flagged',
              isId ? 'Kuota otomatis dilepas kembali ke fans asli' : 'Inventory instantly returned to fans',
            ],
            metricLabel: isId ? 'Kerugian Dicegah' : 'Scalp Prevented',
            metricValue: formatShortIDR(ev.defaultVipPrice * 4),
            pointsEarned: 0,
            pointsBalanceLabel: isId ? 'Masuk Blacklist Otomatis' : 'Auto Blacklisted',
            statusTag: isId ? 'Scalper Blocked 100%' : 'Scalper Blocked',
            timeAgo: isId ? '25 dtk lalu' : '25s ago',
          },
        ],
      };
    }

    case 'handover': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Pindah tangan tiket resmi antar pembeli pakai KYC — QR lama hangus otomatis'
          : 'Official KYC peer-to-peer ticket transfer — old QR instantly invalidated',
        realCaseNarrative: isId
          ? `Pembeli yang berhalangan hadir bisa memindahkan tiket ke teman secara resmi di TixFly. Sistem verifikasi KYC penerima, menerbitkan QR baru atas nama penerima, dan menghanguskan QR penjual sehingga nol penipuan tiket ganda.`
          : `Ticket holders who can't attend transfer passes safely via TixFly KYC. A fresh QR is issued to the recipient while the seller's old QR is permanently voided.`,
        beforeLabel: isId ? 'Jual Putus via Medsos' : 'Risky Social Media Resale',
        beforeValue: isId ? '1 QR dijual ke 5 korban penipuan' : '1 QR sold to multiple victims',
        afterLabel: isId ? 'Dengan Official Handover' : 'With Official Handover',
        afterValue: isId ? '100% QR lama hangus · 0 sengketa' : '100% old QR voided · 0 fraud',
        deltaBadge: isId ? 'Zero Penipuan Oper Tiket' : 'Zero Transfer Scam',
        liveThroughputMetric: isId
          ? `${Math.round(42 * scaleMult)} transfer resmi selesai tanpa antre loket`
          : `${Math.round(42 * scaleMult)} safe transfers processed`,
        dashboardSyncNote: isId
          ? 'Data nama peserta terbaru untuk asuransi, race pack, atau VIP welcome kit otomatis terganti.'
          : 'Attendee roster updates automatically for insurance, RPC, or VIP welcome kits.',
        records: [
          {
            id: 'ho-1',
            visitorName: 'Siti Maulida ← Andi B.',
            visitorBadge: 'KYC Verified',
            actionSummary: isId ? 'Oper Tiket Resmi Selesai (30 dtk)' : 'Official Transfer Completed',
            lineItems: [
              isId ? 'QR Lama #TX-4409 (Andi) → HANGUS' : 'Old QR #TX-4409 (Andi) → VOID',
              isId ? 'QR Baru #TX-99102 (Siti) → AKTIF' : 'New QR #TX-99102 (Siti) → ACTIVE',
            ],
            metricLabel: isId ? 'Status Keamanan' : 'Audit Status',
            metricValue: isId ? '1 Pemilik Sah' : '1 Valid Owner',
            pointsEarned: 30,
            pointsBalanceLabel: isId ? 'Bonus Penerima Baru: +30 pts' : 'New Holder: +30 pts',
            statusTag: isId ? 'Roster Peserta Diperbarui' : 'Roster Auto-Updated',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'ho-2',
            visitorName: 'Hendra W. ← Rina K.',
            visitorBadge: 'Switch Name + Size',
            actionSummary: isId ? 'Transfer Tiket + Update Ukuran/Kursi' : 'Transfer + Metadata Sync',
            lineItems: [
              isId ? 'Hak masuk & poin venue berpindah penuh' : 'Entry rights & pass linked',
              isId ? 'E-Ticket baru terkirim ke WhatsApp penerima' : 'Fresh E-Ticket sent to WhatsApp',
            ],
            metricLabel: isId ? 'Biaya Admin Loket' : 'Desk Handling',
            metricValue: 'Rp0 (Self-Serve)',
            pointsEarned: 30,
            pointsBalanceLabel: isId ? 'Saldo: 30 pts' : 'Balance: 30 pts',
            statusTag: isId ? 'Self-Service via Link TixFly' : 'Self-Serve Link',
            timeAgo: isId ? '50 dtk lalu' : '50s ago',
          },
        ],
      };
    }

    case 'gamification': {
      const activePlayers = Math.round(1150 * scaleMult);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Misi check-in booth sponsor, kumpul poin, & spin wheel berhadiah langsung'
          : 'Sponsor booth check-in quests, point collection, and live spin-to-win wheel',
        realCaseNarrative: isId
          ? `Supaya pengunjung tidak cuma numpuk di satu panggung/ruangan, mereka scan QR misi di tiap booth sponsor (${menu.questGoal}), kumpulkan ratusan poin, lalu putar Spin Wheel atau tukar voucher F&B di POSFly.`
          : `Prevent dead zones across the venue: visitors scan quest QRs at sponsor booths (${menu.questGoal}), collect points, and spin the live wheel or spend rewards at POSFly.`,
        beforeLabel: isId ? 'Booth Sponsor Sepi Pengunjung' : 'Empty Corner Sponsor Booths',
        beforeValue: isId ? 'Hanya 18% pengunjung mampir' : 'Only 18% booth traffic',
        afterLabel: isId ? 'Dengan Gamification' : 'With Gamification',
        afterValue: isId ? '+185% trafik sponsor · Poin aktif' : '+185% sponsor visits · Points',
        deltaBadge: '+185% Traffic Sponsor',
        liveThroughputMetric: isId
          ? `${activePlayers.toLocaleString('id-ID')} peserta main · 4.2 booth dikunjungi/orang`
          : `${activePlayers.toLocaleString('id-ID')} players · 4.2 booths/guest`,
        dashboardSyncNote: isId
          ? 'Laporan leads tiap sponsor (jumlah scan unik + durasi kunjungan + klaim hadiah) siap ekspor.'
          : 'Per-sponsor lead captures, unique scans, and prize redemptions ready for ROI report.',
        records: [
          {
            id: 'gm-1',
            visitorName: 'Ayu Lestari',
            visitorBadge: 'Quest Finisher',
            actionSummary: isId ? 'Selesai Misi & Putar Prize Wheel' : 'Completed Quest + Spin Wheel',
            lineItems: [
              menu.questGoal,
              `${isId ? 'Hadiah Didapat:' : 'Won:'} ${menu.questPrize}`,
            ],
            metricLabel: isId ? 'Poin Terkumpul' : 'Points Earned',
            metricValue: '+450 pts',
            pointsEarned: 450,
            pointsBalanceLabel: isId ? 'Total Poin: 1.480 pts' : 'Total Points: 1,480 pts',
            statusTag: isId ? 'Voucher Langsung Aktif di Wallet' : 'Voucher Synced to Wallet',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'gm-2',
            visitorName: 'Bagas Wijaya',
            visitorBadge: 'Rank #7 Leaderboard',
            actionSummary: isId ? 'Scan QR Booth Sponsor Otomotif & Kopi' : 'Scanned 2 Partner Booth QRs',
            lineItems: [
              isId ? 'Booth Sponsor #01 (+120 pts) & #04 (+150 pts)' : 'Booth #01 (+120 pts) & #04 (+150 pts)',
              isId ? 'Data lead otomatis tercatat untuk sponsor' : 'Opt-in lead shared with sponsor',
            ],
            metricLabel: isId ? 'Poin Sesi Ini' : 'Session Points',
            metricValue: '+270 pts',
            pointsEarned: 270,
            pointsBalanceLabel: isId ? 'Total Poin: 920 pts' : 'Total Points: 920 pts',
            statusTag: isId ? 'Leaderboard Live Diperbarui' : 'Live Leaderboard Updated',
            timeAgo: isId ? '19 dtk lalu' : '19s ago',
          },
        ],
      };
    }

    case 'photoTagging': {
      const photosMatched = Math.round(4800 * scaleMult);
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Kamera venue kirim ribuan foto HD langsung ke WhatsApp peserta lewat Selfie AI'
          : 'AI matches thousands of photographer shots to guests via quick selfie or BIB',
        realCaseNarrative: isId
          ? `Fotografer acara upload ribuan foto langsung ke cloud TixFly. Pengunjung cukup upload 1 selfie (atau masukkan nomor BIB), dalam hitungan detik AI menemukan semua foto mereka siap download atau dibeli paket HD-nya via Close-Loop.`
          : `Event photographers upload directly to TixFly. Visitors drop one selfie or BIB number and AI delivers every matching HD photo in seconds for instant share or add-on purchase.`,
        beforeLabel: isId ? 'Link Google Drive Mentah' : 'Messy Shared Drive Folders',
        beforeValue: isId ? 'Cari manual di 8.000 file (H+3)' : 'Manual search in 8,000 files',
        afterLabel: isId ? 'Dengan AI Photo Tagging' : 'With AI Photo Tagging',
        afterValue: isId ? `3.2 dtk ketemu · ${photosMatched.toLocaleString('id-ID')} foto` : `3.2s match · ${photosMatched.toLocaleString('id-ID')} shots`,
        deltaBadge: isId ? '94% Foto Terklaim' : '94% Photo Claim Rate',
        liveThroughputMetric: isId ? '3.2 dtk face match · Auto watermark logo sponsor' : '3.2s match · Auto sponsor frame',
        dashboardSyncNote: isId
          ? 'Memonitor total foto yang diunduh, dibagikan ke IG Story (earned media), dan omzet paket foto HD.'
          : 'Tracks photo downloads, social shares, and HD pack add-on revenue.',
        records: [
          {
            id: 'pt-1',
            visitorName: 'Nadia Rahma',
            visitorBadge: 'Selfie AI Match',
            actionSummary: isId ? 'Klaim 9 Foto HD Momen Panggung/Finish' : 'Matched 9 HD Event Photos',
            lineItems: [
              isId ? '9x Foto HD ditemukan dalam 2.9 detik' : '9x HD Shots matched in 2.9s',
              isId ? 'Auto frame logo sponsor + kirim via WA' : 'Branded sponsor frame + sent to WA',
            ],
            metricLabel: isId ? 'Paket Foto HD' : 'HD Pack Purchase',
            metricValue: 'Rp75.000',
            pointsEarned: 75,
            pointsBalanceLabel: isId ? 'Bonus Share IG: +75 pts' : 'Social Share: +75 pts',
            statusTag: isId ? 'Terkirim ke WhatsApp' : 'Delivered via WhatsApp',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'pt-2',
            visitorName: 'Dimas Pratama',
            visitorBadge: menu.passLabel,
            actionSummary: isId ? 'Match Wajah + Nomor Registrasi' : 'Face + Tag Match Complete',
            lineItems: [
              isId ? '5x Foto Candid Area Utama' : '5x Main Arena Candid Shots',
              isId ? 'Gratis 1 foto resolusi sosmed · Upsell HD siap bayar' : '1 free social shot · HD upsell ready',
            ],
            metricLabel: isId ? 'Kecepatan AI' : 'AI Speed',
            metricValue: '3.1 dtk',
            pointsEarned: 40,
            pointsBalanceLabel: isId ? 'Reward Share: +40 pts' : 'Share Bonus: +40 pts',
            statusTag: isId ? 'AI Face Index Terverifikasi' : 'AI Index Verified',
            timeAgo: isId ? '27 dtk lalu' : '27s ago',
          },
        ],
      };
    }

    case 'seatmap': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Peta kursi interaktif pilih nomor kursi presisi — cegah double booking & konflik zona'
          : 'Interactive live seatmap locking exact rows & blocks — zero double-seat conflicts',
        realCaseNarrative: isId
          ? `Untuk kategori ber-kursi di ${ev.name[langId]}, pembeli memilih blok, baris, dan nomor kursi sendiri di layar saat checkout. Kursi otomatis terkunci real-time selama 10 menit pembayaran sehingga tidak pernah ada kursi kembar saat hari-H.`
          : `Seated sections lock exact row and seat numbers at checkout with a 10-minute payment hold, guaranteeing zero double-booked seats on event day.`,
        beforeLabel: isId ? 'Kursi Bebas / Assign Manual' : 'Manual Excel Seat Assignment',
        beforeValue: isId ? 'Rebutan kursi & komplain bentrok' : 'Seat disputes & manual fixes',
        afterLabel: isId ? 'Dengan Seatmap Live' : 'With Live Seatmap',
        afterValue: isId ? '100% presisi per nomor kursi' : '100% exact seat-level lock',
        deltaBadge: isId ? '+28% Konversi VIP' : '+28% VIP Conversion',
        liveThroughputMetric: isId ? 'VIP Tier A 98% terisi · 0 konflik kursi' : 'VIP Tier A 98% filled · 0 conflicts',
        dashboardSyncNote: isId
          ? 'Heatmap keterisian tiap blok kursi membantu EO buka blok baru atau sesuaikan harga tier.'
          : 'Block-level heatmaps guide pricing and staggered section releases.',
        records: [
          {
            id: 'sm-1',
            visitorName: 'Chandra Kusuma',
            visitorBadge: 'VVIP Front Row',
            actionSummary: isId ? 'Check-in Kursi Blok A · Row 2 (#14–#15)' : 'Seated Block A · Row 2 (#14–#15)',
            lineItems: [
              isId ? '2x Kursi Berdampingan (A-02-14 & A-02-15)' : '2x Adjacent Seats (A-02-14 & 15)',
              isId ? 'Termasuk akses lounge & pelayan meja' : 'Includes lounge access',
            ],
            metricLabel: isId ? 'Okupansi Blok A' : 'Block A Occupancy',
            metricValue: '98% Penuh',
            pointsEarned: 200,
            pointsBalanceLabel: isId ? 'VIP Loyalty: +200 pts' : 'VIP Points: +200 pts',
            statusTag: isId ? 'Seat Lock Tervalidasi' : 'Seat Lock Validated',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'sm-2',
            visitorName: 'Putri Devina',
            visitorBadge: 'Tribune Barat',
            actionSummary: isId ? 'Konfirmasi Posisi Tribun via Gate Barat' : 'Confirmed West Tribune Entry',
            lineItems: [
              isId ? 'Kursi W-11-08 terkunci permanen ke QR' : 'Seat W-11-08 bound to QR',
              isId ? 'Petunjuk lorong & tangga tampil di E-Ticket' : 'Aisle & stair routing shown on pass',
            ],
            metricLabel: isId ? 'Konflik Kursi' : 'Seat Conflicts',
            metricValue: '0 Kasus',
            pointsEarned: 50,
            pointsBalanceLabel: isId ? 'Check-in Bonus: +50 pts' : 'Bonus: +50 pts',
            statusTag: isId ? 'Panduan Aisle Otomatis' : 'Auto Aisle Guidance',
            timeAgo: isId ? '33 dtk lalu' : '33s ago',
          },
        ],
      };
    }

    case 'racePack': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Serah-terima BIB, chip timing, & stok ukuran jersey otomatis tanpa salah size'
          : 'BIB assignment, timing chip pairing, and automated jersey size inventory control',
        realCaseNarrative: isId
          ? `Petugas cukup scan QR peserta: layar langsung memunculkan ukuran jersey (S/M/L/XL), nomor BIB yang dipasangkan, serta pengurangan stok gudang real-time. Pengambilan untuk teman via surat kuasa digital juga tercatat rapi.`
          : `Staff scan the attendee QR and immediately see confirmed jersey size, paired BIB chip ID, and live warehouse stock deduction — including verified proxy pickup.`,
        beforeLabel: isId ? 'Daftar Kertas & Coret Spidol' : 'Paper Roster & Manual Size',
        beforeValue: isId ? 'Antri 30 mnt · Jersey sering habis/tukar' : '30m line · Frequent size errors',
        afterLabel: isId ? 'Dengan TixFly RPC' : 'With TixFly RPC',
        afterValue: isId ? '28 dtk/peserta · Stok size akurat' : '28s/guest · Live size tracking',
        deltaBadge: isId ? '0 Salah Ukuran Jersey' : 'Zero Size Mismatch',
        liveThroughputMetric: isId ? '28 dtk/paket · Stok S/M/L/XL real-time' : '28s/pack · Real-time size inventory',
        dashboardSyncNote: isId
          ? 'Progres pengambilan kit (%) dan sisa stok tiap ukuran jersey terpantau live oleh panitia logistik.'
          : 'Kit pickup % and remaining size counts update live for logistics.',
        records: [
          {
            id: 'rp-1',
            visitorName: 'Bagas Wijaya',
            visitorBadge: 'BIB #1042',
            actionSummary: isId ? 'Ambil Kit Lengkap (Jersey L + Chip)' : 'Picked Up Kit (Jersey L + Chip)',
            lineItems: [
              isId ? '1x Jersey Size L (Stok sisa: 142 pcs)' : '1x Jersey Size L (142 left)',
              isId ? '1x BIB #1042 + Timing Tag terpasang' : '1x BIB #1042 + Timing Chip paired',
            ],
            metricLabel: isId ? 'Durasi Layanan' : 'Handover Time',
            metricValue: '24 dtk',
            pointsEarned: 100,
            pointsBalanceLabel: isId ? 'Kit Bonus: +100 pts' : 'Kit Bonus: +100 pts',
            statusTag: isId ? 'Tanda Terima Digital Ditandatangani' : 'Digital Receipt Signed',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'rp-2',
            visitorName: 'Gita Nirmala',
            visitorBadge: 'Pengambilan Wakil',
            actionSummary: isId ? 'Ambil 2 Kit dengan Surat Kuasa Digital' : 'Proxy Pickup Verified (2 Kits)',
            lineItems: [
              isId ? 'Kit 1: Size S (BIB #2019) & Kit 2: Size M (#2020)' : 'Kit 1: S (#2019) & Kit 2: M (#2020)',
              isId ? 'KTP pengambil difoto & diarsipkan otomatis' : 'Proxy ID captured automatically',
            ],
            metricLabel: isId ? 'Status Inventori' : 'Inventory Sync',
            metricValue: '-2 Paket',
            pointsEarned: 80,
            pointsBalanceLabel: isId ? 'Saldo: 440 pts' : 'Balance: 440 pts',
            statusTag: isId ? 'Audit Log Pengambil Sah' : 'Verified Proxy Log',
            timeAgo: isId ? '41 dtk lalu' : '41s ago',
          },
        ],
      };
    }

    case 'bagDrop': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Penitipan barang tanpa kupon kertas — pasang foto tas & rak langsung ke QR tiket'
          : 'Tagless digital bag drop — pairs locker shelf & bag photo straight to visitor QR',
        realCaseNarrative: isId
          ? `Tidak ada lagi kupon kertas hilang atau tertukar tas. Petugas scan gelang/QR peserta dan tempel QR loker (mis. Rak B-14); saat ambil kembali, pemilik cukup tunjukkan QR tiket dan cocokkan foto tasnya di layar.`
          : `No lost paper claim stubs. Staff pair the visitor QR with a shelf code (e.g. Rack B-14) and optional bag photo; retrieval takes 15 seconds on exit.`,
        beforeLabel: isId ? 'Kupon Kertas Manual' : 'Paper Claim Tickets',
        beforeValue: isId ? 'Kupon hilang / antre cari tas 12 mnt' : 'Lost stubs & 12m bag search',
        afterLabel: isId ? 'Dengan Digital Bag Drop' : 'With Digital Bag Drop',
        afterValue: isId ? '14 dtk ambil tas · 0 salah serah' : '14s retrieval · 0 mix-ups',
        deltaBadge: isId ? 'Zero Salah Serah Tas' : 'Zero Misplaced Bags',
        liveThroughputMetric: isId ? 'Slot terisi 68% · Rata-rata 14 dtk ambil' : '68% lockers used · 14s pickup',
        dashboardSyncNote: isId
          ? 'Jumlah tas masih tertinggal menjelang penutupan venue langsung terlihat untuk tim sweep.'
          : 'Unclaimed bag alerts show up clearly before venue closing sweep.',
        records: [
          {
            id: 'bd-1',
            visitorName: 'Kevin Tanoto',
            visitorBadge: 'Loker Rak B-14',
            actionSummary: isId ? 'Titip Ransel & Jaket ke Rak B-14' : 'Dropped Backpack at Rack B-14',
            lineItems: [
              isId ? 'Scan QR Tiket ↔ Barcode Rak B-14' : 'Ticket QR paired ↔ Rack B-14',
              isId ? 'Foto verifikasi tas tersimpan aman' : 'Verification bag photo stored',
            ],
            metricLabel: isId ? 'Proses Titip' : 'Drop Time',
            metricValue: '12 dtk',
            pointsEarned: 25,
            pointsBalanceLabel: isId ? 'Locker Pass Aktif' : 'Locker Active',
            statusTag: isId ? 'Status: Tersimpan di Loker B-14' : 'Stored in Rack B-14',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
          {
            id: 'bd-2',
            visitorName: 'Nadia Rahma',
            visitorBadge: 'Loker Rak A-03',
            actionSummary: isId ? 'Pengambilan Tas Selesai Terverifikasi' : 'Verified Bag Retrieval',
            lineItems: [
              isId ? 'Scan QR → Rak A-03 otomatis kosong kembali' : 'QR Scan → Rack A-03 freed',
              isId ? 'Konfirmasi serah-terima berstempel waktu' : 'Timestamped handover recorded',
            ],
            metricLabel: isId ? 'Proses Ambil' : 'Pickup Time',
            metricValue: '14 dtk',
            pointsEarned: 0,
            pointsBalanceLabel: isId ? 'Slot Tersedia +1' : '+1 Slot Freed',
            statusTag: isId ? 'Ambil Tas Sukses' : 'Retrieved Cleanly',
            timeAgo: isId ? '39 dtk lalu' : '39s ago',
          },
        ],
      };
    }

    case 'customBranding': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Domain sendiri, E-Ticket WhatsApp, & halaman checkout full warna brand event'
          : 'Your custom domain, WhatsApp E-Tickets, and fully white-labeled brand storefront',
        realCaseNarrative: isId
          ? `Dari halaman beli tiket (tiket.eventkamu.id), bukti bayar, hingga layar self-check-in di venue tampil sepenuhnya membawa identitas visual ${ev.name[langId]} dan logo sponsor utama—meningkatkan rasa percaya pembeli & nilai jual sponsor.`
          : `Every touchpoint—custom ticketing URL, WhatsApp pass, and on-site screens—carries ${ev.name[langId]} and headline sponsor branding, elevating buyer trust and sponsor value.`,
        beforeLabel: isId ? 'Link Generik Pihak Ketiga' : 'Generic 3rd-Party Link',
        beforeValue: isId ? 'Kurang trust & minim slot sponsor' : 'Lower trust & no sponsor slot',
        afterLabel: isId ? 'Dengan Custom Branding' : 'With Custom Branding',
        afterValue: isId ? '+41% konversi checkout · White-label' : '+41% checkout trust · White-label',
        deltaBadge: isId ? '+41% Trust & Sponsor Slot' : '+41% Conversion Lift',
        liveThroughputMetric: isId ? '100% Domain & WA Pengirim Brand Sendiri' : '100% Brand Domain & WA Identity',
        dashboardSyncNote: isId
          ? 'Tayangan logo sponsor di E-Ticket & email konfirmasi ikut terhitung dalam laporan impresi.'
          : 'Sponsor logo impressions across tickets & emails are auto-tallied.',
        records: [
          {
            id: 'cb-1',
            visitorName: 'Fajar Hidayat',
            visitorBadge: 'Checkout Domain Resmi',
            actionSummary: isId ? 'Beli Tiket di Portal White-Label' : 'Purchased on Custom Domain',
            lineItems: [
              isId ? 'E-Ticket WhatsApp atas nama resmi event' : 'Official Branded WhatsApp E-Ticket',
              isId ? 'Logo 2 Sponsor Utama tercetak tajam di pass' : '2 Headline Sponsor logos displayed',
            ],
            metricLabel: isId ? 'Kecepatan Checkout' : 'Checkout Speed',
            metricValue: '42 dtk',
            pointsEarned: 100,
            pointsBalanceLabel: isId ? 'Member Tier Resmi' : 'Official Member',
            statusTag: isId ? 'White-Label 100%' : '100% White-Label',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
        ],
      };
    }

    case 'sessionMgmt': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Atur kuota per ruang kelas, panel diskusi, atau workshop biar tidak overcapacity'
          : 'Manage per-room & multi-track workshop capacity so breakout rooms never overflow',
        realCaseNarrative: isId
          ? `Di event multi-sesi ${ev.name[langId]}, peserta memilih jadwal sesi di tiap ruangan. Scanner pintu ruangan otomatis mengecek apakah kuota kursi kelas masih tersedia & menghitung absensi peserta per pembicara.`
          : `During multi-track ${ev.name[langId]}, attendees reserve room sessions in advance. Door tablets check remaining room capacity and log attendance per speaker.`,
        beforeLabel: isId ? 'Absen Ruangan Manual' : 'Manual Door Headcounts',
        beforeValue: isId ? 'Ruang penuh sesak & absen hilang' : 'Overflowing rooms & lost logs',
        afterLabel: isId ? 'Dengan Session Mgmt' : 'With Session Mgmt',
        afterValue: isId ? 'Kuota room presisi · Absen otomatis' : 'Exact room caps · Auto check-in',
        deltaBadge: isId ? '100% Akurasi Kehadiran Sesi' : '100% Session Attendance',
        liveThroughputMetric: isId ? 'Track A 94% penuh · Track B 78% terisi' : 'Track A 94% full · Track B 78%',
        dashboardSyncNote: isId
          ? 'Data durasi hadir peserta tiap sesi menjadi syarat otomatis penerbitan E-Certificate.'
          : 'Per-session attendance records feed directly into auto E-Certificate eligibility.',
        records: [
          {
            id: 'ss-1',
            visitorName: 'Ayu Lestari',
            visitorBadge: 'Track B · Room Garuda',
            actionSummary: isId ? 'Check-in Sesi "Future Stage Tech"' : 'Checked In "Future Stage Tech"',
            lineItems: [
              isId ? 'Kursi Ruangan Garuda: #182 dari 200' : 'Garuda Room Cap: #182 of 200',
              isId ? 'Terpenuhi syarat minimum 2 sesi untuk sertifikat' : 'Met 2-session certificate rule',
            ],
            metricLabel: isId ? 'Kapasitas Room' : 'Room Capacity',
            metricValue: '91% Terisi',
            pointsEarned: 150,
            pointsBalanceLabel: isId ? 'Session Points: +150 pts' : 'Session Pts: +150 pts',
            statusTag: isId ? 'Layak E-Certificate' : 'Certificate Eligible',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
        ],
      };
    }

    case 'certificate': {
      return {
        moduleId,
        fieldFunctionHeadline: isId
          ? 'Terbitkan ribuan E-Certificate PDF ber-QR verifikasi otomatis begitu acara selesai'
          : 'Auto-generate verifiable QR E-Certificates immediately based on check-in logs',
        realCaseNarrative: isId
          ? `Panitia tidak perlu edit Canva/MailMerge satu per satu selama 2 minggu. Peserta yang check-in di gate & sesi langsung mendapat tautan download sertifikat resmi berstempel verifikasi TixFly secara instan.`
          : `Zero manual MailMerge or PDF editing after the event. Every verified checked-in attendee receives an instant download link with a verifiable authenticity QR code.`,
        beforeLabel: isId ? 'Kirim Email Manual 7–14 Hari' : 'Manual MailMerge (7–14 Days)',
        beforeValue: isId ? 'Banyak salah ketik nama & lambat' : 'Name typos & weeks of delay',
        afterLabel: isId ? 'Dengan Auto Certificate' : 'With Auto Certificate',
        afterValue: isId ? 'Terbit < 1 menit · Nol typo' : 'Issued < 1 min · Zero typos',
        deltaBadge: isId ? 'Hemat 32 Jam Kerja Admin' : 'Saves 32 Admin Hours',
        liveThroughputMetric: isId ? '100% sinkron dengan nama & sesi check-in' : '100% synced to check-in roster',
        dashboardSyncNote: isId
          ? 'Memonitor rasio peserta yang sudah mengunduh & membagikan sertifikat ke LinkedIn.'
          : 'Tracks certificate downloads and LinkedIn verification clicks.',
        records: [
          {
            id: 'cf-1',
            visitorName: 'Rizky Fauzan',
            visitorBadge: 'Verified Attendee',
            actionSummary: isId ? 'E-Certificate Resmi Terbit Otomatis' : 'Official E-Certificate Issued',
            lineItems: [
              isId ? 'ID Sertifikat: CERT-TX-2026-0842' : 'Cert ID: CERT-TX-2026-0842',
              isId ? 'Terverifikasi hadir di Gate Utama & 3 Sesi' : 'Verified at Gate + 3 Sessions',
            ],
            metricLabel: isId ? 'Waktu Terbit' : 'Issue Delay',
            metricValue: '0.8 dtk',
            pointsEarned: 100,
            pointsBalanceLabel: isId ? 'Completion Bonus: +100 pts' : 'Bonus: +100 pts',
            statusTag: isId ? 'Siap Unduh & Bagikan' : 'Ready to Download',
            timeAgo: isId ? 'Baru saja' : 'Just now',
          },
        ],
      };
    }

    case 'advancedAnalytics':
    default: {
      const avgSpend = 265_000;
      const stationCount = getModuleIdsForEventType(eventType).length;
      return {
        moduleId: 'advancedAnalytics',
        fieldFunctionHeadline: isId
          ? 'Otak data EO: lacak spending habit F&B, heatmap gate, hingga konversi sponsor real-time'
          : 'Unified EO command intelligence: F&B spending habits, gate heatmaps & sponsor ROI',
        realCaseNarrative: isId
          ? `Semua modul (Gate, POSFly, Close-Loop, Gamification, Photo) menyatu ke satu layar BI. EO tahu persis jam berapa penonton paling boros belanja, menu apa terlaris, kategori usia dominan, dan sponsor mana paling banyak dikunjungi.`
          : `Gate, POSFly, Close-Loop, and Gamification telemetry merge into one BI view — revealing peak spend hours, top SKUs, visitor personas, and verified sponsor ROI.`,
        beforeLabel: isId ? 'Data Terpisah di Banyak File' : 'Fragmented Spreadsheets',
        beforeValue: isId ? 'Tidak tahu kebiasaan belanja audiens' : 'Zero visibility into on-site habits',
        afterLabel: isId ? 'Dengan Advanced Analytics' : 'With Advanced Analytics',
        afterValue: isId ? `Avg spend ${formatShortIDR(avgSpend)}/pax terpetakan` : `Avg ${formatShortIDR(avgSpend)}/guest mapped`,
        deltaBadge: isId ? 'Keputusan H+0 Real-Time' : 'Live H+0 Decisions',
        liveThroughputMetric: isId ? 'Peak Spend: 19:30–21:00 · Repeat Buyers 38%' : 'Peak: 19:30–21:00 · 38% Repeat',
        dashboardSyncNote: isId
          ? 'Laporan eksekutif PDF siap kirim ke sponsor & investor langsung setelah event ditutup.'
          : 'Investor & sponsor-ready executive PDF exports in one click.',
        records: [
          {
            id: 'an-1',
            visitorName: isId ? 'Insight Segmen VIP vs GA' : 'VIP vs GA Segment Insight',
            visitorBadge: 'Live BI Cohort',
            actionSummary: isId ? 'Pola Belanja Pengunjung Terpetakan' : 'Visitor Spending Habit Mapped',
            lineItems: [
              isId ? 'VIP belanja F&B+Merch 2.6x lebih tinggi dari GA' : 'VIP spends 2.6x more on F&B/Merch',
              isId ? 'Jam beli puncak: 19:30 WIB setelah act kedua' : 'Peak impulse spend window: 19:30 WIB',
            ],
            metricLabel: isId ? 'Rata-Rata Belanja/Pax' : 'Avg Spend / Guest',
            metricValue: formatShortIDR(avgSpend),
            pointsEarned: 0,
            pointsBalanceLabel: isId ? `Data Tersinkron dari ${stationCount} Booth` : `Synced from ${stationCount} Stations`,
            statusTag: isId ? 'Laporan Sponsor Siap Ekspor' : 'Sponsor Report Ready',
            timeAgo: isId ? 'Update Langsung' : 'Live Feed',
          },
        ],
      };
    }
  }
}

export function computeEcosystemImpact(
  eventType: EventTypeId,
  biomeId: BiomeId,
  crowdScale: CrowdScaleId,
  activeModules: GameModuleId[],
  simulationMode: 'tixfly' | 'manual',
): EcosystemImpactSummary {
  const ev = EVENT_TYPES[eventType];
  const scaleObj = CROWD_SCALE_OPTIONS.find((s) => s.id === crowdScale) ?? CROWD_SCALE_OPTIONS[1];
  const totalAttendees = scaleObj.attendees;
  const scopedModules = activeModules.filter((id) => isModuleAllowedForEventType(id, eventType));
  const activeCount = simulationMode === 'manual' ? 0 : scopedModules.length;
  const effectiveModules = simulationMode === 'manual' ? ([] as GameModuleId[]) : scopedModules;

  const avgTicketPrice = Math.round(ev.defaultTicketPrice * 0.78 + ev.defaultVipPrice * 0.22);
  const projectedTicketGross = totalAttendees * avgTicketPrice;

  const hasPos = effectiveModules.includes('posFly');
  const hasCloseLoop = effectiveModules.includes('closeLoop');
  const hasGamification = effectiveModules.includes('gamification');
  const hasAntiForgery = effectiveModules.includes('antiForgery');
  const hasQr = effectiveModules.includes('qrCheckin');
  const hasGates = effectiveModules.includes('multipleGates');
  const hasBranding = effectiveModules.includes('customBranding');

  // Measurable cashless spending per attendee based on deployed ecosystem
  const baseFnbPerPax = 85_000;
  const posLift = hasPos ? 1.18 : 1.0;
  const closeLoopLift = hasCloseLoop ? 1.14 : 1.0;
  const gameLift = hasGamification ? 1.08 : 1.0;
  const totalFnbMultiplier = posLift * closeLoopLift * gameLift;

  const baseFnbGross = totalAttendees * baseFnbPerPax;
  const projectedFnbMerchGross = Math.round(baseFnbGross * totalFnbMultiplier);
  const cashlessUpliftAmount = Math.max(0, projectedFnbMerchGross - baseFnbGross);

  // Leakage & fraud prevention calculation (manual leaks ~10% F&B + ~4% scalped/duplicate entries)
  const fnbLeakRateSaved = hasPos ? 0.1 : hasCloseLoop ? 0.06 : 0;
  const entryFraudRateSaved = hasAntiForgery && hasQr ? 0.05 : hasQr ? 0.025 : 0;
  const leakagePreventedAmount = Math.round(
    projectedFnbMerchGross * fnbLeakRateSaved + projectedTicketGross * entryFraudRateSaved,
  );

  // Gate throughput speed (seconds per person)
  const gateSecondsPerPax =
    simulationMode === 'manual'
      ? 18.0
      : hasQr && hasGates
        ? 1.8
        : hasQr
          ? 2.8
          : 11.5;

  // Approximate minutes to clear 60% peak arrival burst across lanes
  const lanes = simulationMode === 'manual' ? 2 : hasGates ? 8 : 4;
  const gateClearanceMinutes = Math.max(
    4,
    Math.round(((totalAttendees * 0.6 * gateSecondsPerPax) / lanes) / 60),
  );

  // Sponsor & engagement lift
  const sponsorLiftPct =
    simulationMode === 'manual'
      ? 0
      : (hasGamification ? 115 : 0) + (hasBranding ? 42 : 0) + (effectiveModules.includes('photoTagging') ? 28 : 0);

  const health = evaluateSimulationHealth(biomeId, effectiveModules, crowdScale);
  const budgetEstimate = estimateHardwareAndBudget(biomeId, effectiveModules, crowdScale);

  const settlementTimeLabel =
    hasPos && hasCloseLoop
      ? 'H+0 Real-Time'
      : hasPos || hasCloseLoop
        ? 'H+1 Auto'
        : 'H+5 Manual';

  return {
    totalAttendees,
    activeCount,
    isFullEcosystem:
      simulationMode === 'tixfly' && activeCount === getModuleIdsForEventType(eventType).length,
    projectedTicketGross,
    projectedFnbMerchGross,
    cashlessUpliftAmount,
    leakagePreventedAmount,
    gateSecondsPerPax,
    gateClearanceMinutes,
    sponsorLiftPct,
    settlementTimeLabel,
    overallEfficiencyPct: simulationMode === 'manual' ? 34 : health.overallScore,
    health,
    estimatedAddonCost: budgetEstimate.totalAddonEstimate,
  };
}
