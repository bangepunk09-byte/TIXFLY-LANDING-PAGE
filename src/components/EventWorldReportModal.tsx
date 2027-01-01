import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Download,
  Eye,
  FileBarChart2,
  Gauge,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  BIOMES,
  EVENT_TYPES,
  GAME_MODULES,
  MODULE_CATEGORY_TABS,
  getModulesForEventType,
  type BiomeId,
  type CrowdScaleId,
  type EventTypeId,
  type GameModuleId,
  type ModuleCategoryTab,
} from '../data/eventGameConfig';
import {
  buildModuleFieldCase,
  formatShortIDR,
  type EcosystemImpactSummary,
  type ModuleFieldCaseProfile,
} from '../data/eventEcosystemTelemetry';

interface EventWorldReportModalProps {
  open: boolean;
  onClose: () => void;
  biomeId: BiomeId;
  eventType: EventTypeId;
  crowdScale: CrowdScaleId;
  placedModules: GameModuleId[];
  simulationMode: 'tixfly' | 'manual';
  ecosystemImpact: EcosystemImpactSummary;
  manualBaseline: EcosystemImpactSummary;
  langId: 'en' | 'id';
  onInspectModuleIn3D: (moduleId: GameModuleId) => void;
  onLaunchCreateEvent: () => void;
}

interface ModuleReportRow {
  moduleId: GameModuleId;
  isActive: boolean;
  tab: ModuleCategoryTab;
  name: string;
  shortName: string;
  categoryLabel: string;
  accentHex: string;
  fieldCase: ModuleFieldCaseProfile;
}

interface EventAttendeeHabit {
  id: string;
  name: string;
  phone: string;
  balance: string;
  posSpend: string;
  gamificationPts: number;
  allTimeTx: number;
  habitScore: string;
  habitSummary: string;
  eventTitle: string;
  eventDate: string;
  ticketName: string;
  ticketStatus: string;
}

interface PosCategoryHabit {
  id: string;
  name: string;
  sharePct: number;
  revenue: number;
  txCount: number;
  avgBasket: number;
  habitTag: string;
  barClass: string;
}

interface TenantStandingRow {
  rank: number;
  name: string;
  category: string;
  revenue: number;
  txCount: number;
  avgBasket: number;
  sharePct: number;
  deltaLabel: string;
}

function buildPosCategoryAndTenantStandings(
  eventType: EventTypeId,
  fnbMerchGross: number,
  totalAttendees: number,
  langId: 'en' | 'id',
): {
  categories: PosCategoryHabit[];
  tenants: TenantStandingRow[];
  totalPosTx: number;
} {
  const isId = langId === 'id';
  const gross = Math.max(12_000_000, fnbMerchGross);

  type RawCat = { id: string; en: string; idLabel: string; share: number; basket: number; tagEn: string; tagId: string; barClass: string };
  type RawTenant = { name: string; catEn: string; catId: string; share: number; basket: number; delta: string };

  const presets: Record<EventTypeId, { cats: RawCat[]; tenants: RawTenant[] }> = {
    music: {
      cats: [
        { id: 'bev', en: 'Cold Drinks & Iced Coffee', idLabel: 'Minuman Dingin & Kopi', share: 38, basket: 42000, tagEn: 'Peak 18:00–21:00 · High repeat', tagId: 'Peak 18:00–21:00 · Sering repeat', barClass: 'bg-lime' },
        { id: 'food', en: 'Street Food & Light Bites', idLabel: 'Street Food & Snack', share: 31, basket: 58000, tagEn: 'Pre-headliner dinner rush', tagId: 'Ramai jelang headliner', barClass: 'bg-sky-400' },
        { id: 'merch', en: 'Official Artist & Fest Merch', idLabel: 'Merchandise Resmi', share: 19, basket: 185000, tagEn: 'Highest ticket per order', tagId: 'Nilai belanja tertinggi/tx', barClass: 'bg-purple-400' },
        { id: 'addon', en: 'VIP Lounge & Beverage Bundle', idLabel: 'Paket VIP & Add-on', share: 12, basket: 135000, tagEn: 'Group orders (3–4 pax)', tagId: 'Transaksi rombongan (3–4 org)', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Matcha Pop & Cold Brew', catEn: 'Cold Drinks', catId: 'Minuman Dingin', share: 0.24, basket: 45000, delta: '+38% vs avg' },
        { name: 'Burger Lab Express', catEn: 'Street Food', catId: 'Street Food', share: 0.21, basket: 64000, delta: '+29% vs avg' },
        { name: 'Official Merch Studio', catEn: 'Merchandise', catId: 'Merchandise', share: 0.19, basket: 190000, delta: '+24% vs avg' },
        { name: 'Snack Box & Fries Co.', catEn: 'Light Bites', catId: 'Snack', share: 0.14, basket: 48000, delta: '+11% vs avg' },
        { name: 'Gelato Bar Sunset', catEn: 'Dessert', catId: 'Dessert', share: 0.11, basket: 42000, delta: '+6% vs avg' },
      ],
    },
    sports: {
      cats: [
        { id: 'hyd', en: 'Isotonic & Recovery Drinks', idLabel: 'Isotonik & Minuman Recovery', share: 41, basket: 36000, tagEn: 'Immediate post-finish spike', tagId: 'Lonjakan langsung pasca finish', barClass: 'bg-lime' },
        { id: 'fuel', en: 'Healthy Bowls & Energy Snacks', idLabel: 'Healthy Bowl & Energy Snack', share: 26, basket: 62000, tagEn: '07:00–09:30 breakfast rush', tagId: 'Ramai sarapan 07:00–09:30', barClass: 'bg-sky-400' },
        { id: 'gear', en: 'Finisher Apparel & Running Gear', idLabel: 'Apparel Finisher & Gear Lari', share: 22, basket: 210000, tagEn: 'High NFC wristband checkout', tagId: 'Banyak bayar via NFC wristband', barClass: 'bg-purple-400' },
        { id: 'rec', en: 'Ice Bath & Recovery Add-on', idLabel: 'Recovery Zone & Add-on', share: 11, basket: 95000, tagEn: 'Half-marathon runners favorite', tagId: 'Favorit pelari kategori 21K', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'HydroPulse Bar', catEn: 'Isotonic & Drinks', catId: 'Minuman Isotonik', share: 0.26, basket: 38000, delta: '+42% vs avg' },
        { name: 'Finisher Pro Apparel', catEn: 'Running Gear', catId: 'Apparel & Gear', share: 0.22, basket: 215000, delta: '+31% vs avg' },
        { name: 'GreenFuel Protein Bowl', catEn: 'Healthy Food', catId: 'Makanan Sehat', share: 0.18, basket: 65000, delta: '+19% vs avg' },
        { name: 'Kopi Pagi Espresso', catEn: 'Coffee Bar', catId: 'Kopi', share: 0.15, basket: 40000, delta: '+14% vs avg' },
        { name: 'ColdPlunge Recovery Hub', catEn: 'Recovery', catId: 'Recovery', share: 0.10, basket: 95000, delta: '+8% vs avg' },
      ],
    },
    conference: {
      cats: [
        { id: 'coffee', en: 'Specialty Coffee & Tea', idLabel: 'Kopi Spesialti & Teh', share: 39, basket: 48000, tagEn: 'Repeat across morning & break', tagId: 'Repeat saat pagi & jeda sesi', barClass: 'bg-lime' },
        { id: 'lunch', en: 'Artisan Lunch & Pastries', idLabel: 'Makan Siang & Pastry', share: 32, basket: 78000, tagEn: 'Peak 11:45–13:15 networking', tagId: 'Puncak 11:45–13:15 networking', barClass: 'bg-sky-400' },
        { id: 'books', en: 'Playbooks & Workshop Kits', idLabel: 'Buku & Kit Workshop', share: 18, basket: 165000, tagEn: 'Driven by keynote speakers', tagId: 'Naik tajam usai sesi keynote', barClass: 'bg-purple-400' },
        { id: 'tech', en: 'Desk & Tech Accessories', idLabel: 'Aksesoris Kerja & Tech', share: 11, basket: 120000, tagEn: 'Impulse buys near lounge', tagId: 'Belanja cepat di area lounge', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Kopi Kota Roastery', catEn: 'Specialty Coffee', catId: 'Kopi Spesialti', share: 0.27, basket: 49000, delta: '+44% vs avg' },
        { name: 'Bento & Artisan Bake', catEn: 'Lunch & Pastry', catId: 'Makan Siang', share: 0.22, basket: 82000, delta: '+27% vs avg' },
        { name: 'Summit Book & Kit Store', catEn: 'Publications', catId: 'Buku & Kit', share: 0.18, basket: 170000, delta: '+21% vs avg' },
        { name: 'Matcha Pop Tea Lounge', catEn: 'Tea & Refreshment', catId: 'Teh & Minuman', share: 0.14, basket: 46000, delta: '+12% vs avg' },
        { name: 'Nomad Desk Merch', catEn: 'Tech Merch', catId: 'Aksesoris Tech', share: 0.10, basket: 125000, delta: '+5% vs avg' },
      ],
    },
    expo: {
      cats: [
        { id: 'drink', en: 'Artisan Coffee & Cold Drinks', idLabel: 'Kopi & Minuman Dingin', share: 34, basket: 44000, tagEn: 'Steady traffic all day', tagId: 'Stabil ramai sepanjang hari', barClass: 'bg-lime' },
        { id: 'food', en: 'Grab-and-Go Food Hall', idLabel: 'Makanan Cepat Saji', share: 30, basket: 66000, tagEn: 'High midday family & group spend', tagId: 'Tinggi di jam makan siang', barClass: 'bg-sky-400' },
        { id: 'collect', en: 'Limited Collectibles & Merch', idLabel: 'Koleksi Terbatas & Merch', share: 24, basket: 225000, tagEn: 'Fast sell-out in first 4 hrs', tagId: 'Cepat habis di 4 jam pertama', barClass: 'bg-purple-400' },
        { id: 'print', en: 'Art Prints & Expo Catalogs', idLabel: 'Art Print & Katalog Expo', share: 12, basket: 95000, tagEn: 'Bundled with QRIS cashback', tagId: 'Sering dibeli paket QRIS', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Exclusive Drop Pavilion', catEn: 'Collectibles', catId: 'Koleksi & Merch', share: 0.25, basket: 230000, delta: '+41% vs avg' },
        { name: 'Matcha Pop & Espresso', catEn: 'Beverages', catId: 'Minuman', share: 0.22, basket: 45000, delta: '+28% vs avg' },
        { name: 'Snack Box Craft Kitchen', catEn: 'Food Hall', catId: 'Kuliner', share: 0.19, basket: 68000, delta: '+20% vs avg' },
        { name: 'Gelato Bar Artisan', catEn: 'Dessert', catId: 'Dessert', share: 0.14, basket: 48000, delta: '+13% vs avg' },
        { name: 'Gallery Print Shop', catEn: 'Prints & Books', catId: 'Print & Katalog', share: 0.11, basket: 98000, delta: '+7% vs avg' },
      ],
    },
    activation: {
      cats: [
        { id: 'sig', en: 'Signature Drinks & Mocktails', idLabel: 'Minuman Signature & Kopi', share: 37, basket: 46000, tagEn: 'Boosted by quest drink vouchers', tagId: 'Didorong voucher quest sponsor', barClass: 'bg-lime' },
        { id: 'bite', en: 'Festival Snacks & Finger Food', idLabel: 'Snack & Finger Food', share: 31, basket: 54000, tagEn: 'High repeat around stage area', tagId: 'Repeat tinggi dekat area acara', barClass: 'bg-sky-400' },
        { id: 'collab', en: 'Brand Collab Limited Merch', idLabel: 'Merch Kolaborasi Brand', share: 22, basket: 175000, tagEn: 'Strong point-redemption uplift', tagId: 'Naik berkat tukar poin game', barClass: 'bg-purple-400' },
        { id: 'photo', en: 'Instant Print & Custom Add-on', idLabel: 'Cetak Foto & Custom Add-on', share: 10, basket: 65000, tagEn: 'Popular with Gen-Z groups', tagId: 'Favorit pengunjung berkelompok', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Matcha Pop Collab Bar', catEn: 'Signature Drinks', catId: 'Minuman Signature', share: 0.25, basket: 48000, delta: '+39% vs avg' },
        { name: 'Brand Drop Capsule Store', catEn: 'Collab Merch', catId: 'Merch Kolaborasi', share: 0.22, basket: 180000, delta: '+30% vs avg' },
        { name: 'Snack Box Street Bites', catEn: 'Street Snacks', catId: 'Snack', share: 0.19, basket: 56000, delta: '+18% vs avg' },
        { name: 'Gelato Bar Pop-Up', catEn: 'Dessert', catId: 'Dessert', share: 0.14, basket: 44000, delta: '+12% vs avg' },
        { name: 'SnapPrint Custom Booth', catEn: 'Photo & Print', catId: 'Foto & Custom', share: 0.10, basket: 65000, delta: '+6% vs avg' },
      ],
    },
    themepark: {
      cats: [
        { id: 'cold', en: 'Cold Drinks & Gelato', idLabel: 'Minuman Dingin & Gelato', share: 36, basket: 44000, tagEn: 'Peak 12:00–16:00 sunny hours', tagId: 'Puncak 12:00–16:00 siang', barClass: 'bg-lime' },
        { id: 'fam', en: 'Family Meals & Combo Snacks', idLabel: 'Paket Makan Keluarga & Snack', share: 33, basket: 92000, tagEn: 'High multi-item baskets', tagId: 'Keranjang belanja multi-item', barClass: 'bg-sky-400' },
        { id: 'souv', en: 'Character Souvenirs & Plush', idLabel: 'Suvenir & Karakter', share: 19, basket: 155000, tagEn: 'Spike before exit (17:00–19:00)', tagId: 'Ramai sebelum pulang', barClass: 'bg-purple-400' },
        { id: 'fast', en: 'Fast-Track & Locker Rentals', idLabel: 'Fast-Track & Sewa Loker', share: 12, basket: 85000, tagEn: 'Quick NFC tap upgrades', tagId: 'Upgrade cepat via tap NFC', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Gelato Bar & Slushie', catEn: 'Drinks & Gelato', catId: 'Minuman & Gelato', share: 0.24, basket: 46000, delta: '+36% vs avg' },
        { name: 'Snack Box Family Diner', catEn: 'Family Meals', catId: 'Makan Keluarga', share: 0.23, basket: 96000, delta: '+29% vs avg' },
        { name: 'WonderPark Souvenir', catEn: 'Souvenirs', catId: 'Suvenir', share: 0.19, basket: 160000, delta: '+22% vs avg' },
        { name: 'Matcha Pop Refresh', catEn: 'Cold Drinks', catId: 'Minuman Dingin', share: 0.14, basket: 42000, delta: '+11% vs avg' },
        { name: 'Express Pass Kiosk', catEn: 'Add-on Pass', catId: 'Add-on Wahana', share: 0.11, basket: 85000, delta: '+7% vs avg' },
      ],
    },
    hybrid: {
      cats: [
        { id: 'ref', en: 'Coffee & All-Day Refreshments', idLabel: 'Kopi & Minuman Segar', share: 35, basket: 45000, tagEn: 'Consistent across live segments', tagId: 'Ramai di tiap jeda segmen', barClass: 'bg-lime' },
        { id: 'bite', en: 'Quick Bites & Bento Bowls', idLabel: 'Quick Bites & Bento', share: 31, basket: 68000, tagEn: 'Fast QR pickup between sessions', tagId: 'Pickup cepat antar sesi', barClass: 'bg-sky-400' },
        { id: 'kit', en: 'Creator Merch & Event Kits', idLabel: 'Merch Kreator & Event Kit', share: 22, basket: 175000, tagEn: 'Strong on-site + online bundle', tagId: 'Tinggi di paket on-site', barClass: 'bg-purple-400' },
        { id: 'addon', en: 'VIP Backstage & Studio Add-on', idLabel: 'Add-on Studio & VIP', share: 12, basket: 125000, tagEn: 'High margin upsell at venue', tagId: 'Upsell margin tertinggi', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Matcha Pop Studio Bar', catEn: 'Coffee & Drinks', catId: 'Kopi & Minuman', share: 0.25, basket: 46000, delta: '+35% vs avg' },
        { name: 'Creator Merch Hub', catEn: 'Merch & Kits', catId: 'Merch & Kit', share: 0.22, basket: 180000, delta: '+28% vs avg' },
        { name: 'Snack Box Express', catEn: 'Quick Bites', catId: 'Makanan Cepat', share: 0.19, basket: 70000, delta: '+19% vs avg' },
        { name: 'Gelato Bar Lounge', catEn: 'Dessert', catId: 'Dessert', share: 0.14, basket: 45000, delta: '+11% vs avg' },
        { name: 'Studio Upgrade Desk', catEn: 'VIP Add-on', catId: 'Add-on VIP', share: 0.10, basket: 125000, delta: '+6% vs avg' },
      ],
    },
    tours: {
      cats: [
        { id: 'local', en: 'Local Culinary & Drinks', idLabel: 'Kuliner Lokal & Minuman', share: 38, basket: 58000, tagEn: 'Top attraction at rest stops', tagId: 'Favorit utama di titik singgah', barClass: 'bg-lime' },
        { id: 'pack', en: 'Hydration & Travel Snacks', idLabel: 'Hidrasi & Snack Perjalanan', share: 28, basket: 40000, tagEn: 'Morning departure rush', tagId: 'Ramai saat keberangkatan pagi', barClass: 'bg-sky-400' },
        { id: 'craft', en: 'Local Crafts & Souvenirs', idLabel: 'Kriya Lokal & Oleh-oleh', share: 22, basket: 145000, tagEn: 'High cashless spend at finale', tagId: 'Belanja tinggi di akhir tur', barClass: 'bg-purple-400' },
        { id: 'gear', en: 'Audio Guide & Gear Rental', idLabel: 'Sewa Audio Guide & Gear', share: 12, basket: 75000, tagEn: 'Instant QR deposit return', tagId: 'Deposit & klaim cepat via QR', barClass: 'bg-emerald-400' },
      ],
      tenants: [
        { name: 'Dapur Nusantara Pop-Up', catEn: 'Local Culinary', catId: 'Kuliner Lokal', share: 0.26, basket: 62000, delta: '+40% vs avg' },
        { name: 'Kriya & Oleh-Oleh Corner', catEn: 'Local Crafts', catId: 'Oleh-oleh', share: 0.22, basket: 150000, delta: '+30% vs avg' },
        { name: 'Matcha Pop Cold Bar', catEn: 'Hydration', catId: 'Minuman Segar', share: 0.19, basket: 42000, delta: '+18% vs avg' },
        { name: 'Snack Box Travel Pack', catEn: 'Travel Snacks', catId: 'Snack', share: 0.14, basket: 44000, delta: '+11% vs avg' },
        { name: 'Explorer Gear & Guide', catEn: 'Gear Rental', catId: 'Sewa Gear', share: 0.10, basket: 75000, delta: '+6% vs avg' },
      ],
    },
  };

  const selected = presets[eventType] ?? presets.music;
  const categories: PosCategoryHabit[] = selected.cats.map((c) => {
    const revenue = Math.round((gross * c.share) / 100);
    const txCount = Math.max(Math.round(totalAttendees * 0.04), Math.round(revenue / c.basket));
    return {
      id: c.id,
      name: isId ? c.idLabel : c.en,
      sharePct: c.share,
      revenue,
      txCount,
      avgBasket: c.basket,
      habitTag: isId ? c.tagId : c.tagEn,
      barClass: c.barClass,
    };
  });

  const tenants: TenantStandingRow[] = selected.tenants.map((t, idx) => {
    const revenue = Math.round(gross * t.share);
    const txCount = Math.max(24, Math.round(revenue / t.basket));
    return {
      rank: idx + 1,
      name: t.name,
      category: isId ? t.catId : t.catEn,
      revenue,
      txCount,
      avgBasket: t.basket,
      sharePct: Math.round(t.share * 100),
      deltaLabel: t.delta,
    };
  });

  const totalPosTx = categories.reduce((acc, c) => acc + c.txCount, 0);
  return { categories, tenants, totalPosTx };
}

function buildEventAttendeeHabits(
  eventType: EventTypeId,
  biomeName: string,
  langId: 'en' | 'id',
): {
  attendees: EventAttendeeHabit[];
  dominantHabit: string;
  peakWindow: string;
  repeatPotentialPct: number;
} {
  const isId = langId === 'id';

  switch (eventType) {
    case 'sports':
      return {
        dominantHabit: isId
          ? 'Hydration POS & klaim foto AI pelari (82% aktif)'
          : 'Hydration POS & AI race photo claims (82% active)',
        peakWindow: isId ? '06:30–09:00 WIB (pasca finish)' : '06:30–09:00 (post-finish)',
        repeatPotentialPct: 76,
        attendees: [
          {
            id: 'att-1',
            name: 'Nabila Kusuma',
            phone: '6281234567890',
            balance: 'Rp 120.000',
            posSpend: 'Rp 365.000',
            gamificationPts: 1640,
            allTimeTx: 6,
            habitScore: '95 / 100 · Finisher VIP',
            habitSummary: isId
              ? 'Ambil race pack <30 dtk, rutin beli minuman isotonik & klaim 14 foto AI lari.'
              : 'Collects race pack in <30s, buys recovery drinks & claims 14 AI race shots.',
            eventTitle: `${biomeName} Run 2026`,
            eventDate: '11 Oct 2026, 05:30',
            ticketName: 'Half Marathon 21K',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-2',
            name: 'Kemlah Putri',
            phone: '62881023153313',
            balance: 'Rp 185.000',
            posSpend: 'Rp 420.000',
            gamificationPts: 1480,
            allTimeTx: 5,
            habitScore: '92 / 100 · Top Merch',
            habitSummary: isId
              ? 'Belanja finisher tee & kopi recovery via NFC wristband segera setelah garis finish.'
              : 'Purchases finisher tee & recovery coffee via NFC wristband right after finish line.',
            eventTitle: `${biomeName} Run 2026`,
            eventDate: '11 Oct 2026, 05:30',
            ticketName: '10K Open Category',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-3',
            name: 'Andri Yoga',
            phone: '628123123123',
            balance: 'Rp 250.000',
            posSpend: 'Rp 510.000',
            gamificationPts: 1120,
            allTimeTx: 4,
            habitScore: '89 / 100 · Booth Explorer',
            habitSummary: isId
              ? 'Tukar bag drop tanpa antre & menyelesaikan 4/4 quest booth hidrasi sponsor.'
              : 'Uses instant QR bag drop & completes 4/4 sponsor hydration quests.',
            eventTitle: `${biomeName} Run 2026`,
            eventDate: '11 Oct 2026, 05:30',
            ticketName: 'Half Marathon 21K',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-4',
            name: 'Clara Wijaya',
            phone: '6281809320762',
            balance: 'Rp 65.000',
            posSpend: 'Rp 215.000',
            gamificationPts: 1290,
            allTimeTx: 3,
            habitScore: '86 / 100 · Early Bird',
            habitSummary: isId
              ? 'Daftar di hari pertama rilis & aktif bagikan foto AI ke media sosial.'
              : 'Registers on day-1 launch & shares AI finish photos immediately.',
            eventTitle: `${biomeName} Run 2026`,
            eventDate: '11 Oct 2026, 05:30',
            ticketName: '5K Fun Run',
            ticketStatus: 'Confirmed',
          },
        ],
      };

    case 'conference':
      return {
        dominantHabit: isId
          ? 'Sesi breakout + scan booth partner & espresso bar (79% aktif)'
          : 'Breakout sessions + partner booth scans & espresso bar (79% active)',
        peakWindow: isId ? '11:30–13:30 WIB (networking break)' : '11:30–13:30 (networking break)',
        repeatPotentialPct: 72,
        attendees: [
          {
            id: 'att-1',
            name: 'Clara Wijaya',
            phone: '6281809320762',
            balance: 'Rp 150.000',
            posSpend: 'Rp 340.000',
            gamificationPts: 1520,
            allTimeTx: 5,
            habitScore: '94 / 100 · Power Delegate',
            habitSummary: isId
              ? 'Hadir di 5/5 sesi breakout, aktif scan booth partner & langsung unduh e-sertifikat.'
              : 'Attends 5/5 breakout tracks, scans partner booths & downloads instant e-certificate.',
            eventTitle: `${biomeName} Summit 2026`,
            eventDate: '22 Jan 2027, 08:30',
            ticketName: 'Auditorium Seat B-14',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-2',
            name: 'Kemlah Putri',
            phone: '62881023153313',
            balance: 'Rp 210.000',
            posSpend: 'Rp 460.000',
            gamificationPts: 1380,
            allTimeTx: 6,
            habitScore: '91 / 100 · VIP Repeat',
            habitSummary: isId
              ? 'Sering transaksi di espresso bar & beli playbook hardcover lewat POSFly.'
              : 'Frequent espresso bar buyer & purchases workshop playbooks via POSFly.',
            eventTitle: `${biomeName} Summit 2026`,
            eventDate: '22 Jan 2027, 08:30',
            ticketName: 'VIP Executive Pass',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-3',
            name: 'Andri Yoga',
            phone: '628123123123',
            balance: 'Rp 95.000',
            posSpend: 'Rp 290.000',
            gamificationPts: 980,
            allTimeTx: 4,
            habitScore: '87 / 100 · Networker',
            habitSummary: isId
              ? 'Paling aktif di lounge networking siang & menukar poin untuk voucher merch.'
              : 'Most active during midday networking lounge & redeems points for merch.',
            eventTitle: `${biomeName} Summit 2026`,
            eventDate: '22 Jan 2027, 08:30',
            ticketName: 'Pro Track Delegate',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-4',
            name: 'Nabila Kusuma',
            phone: '6281234567890',
            balance: 'Rp 75.000',
            posSpend: 'Rp 185.000',
            gamificationPts: 1210,
            allTimeTx: 3,
            habitScore: '85 / 100 · Early Bird',
            habitSummary: isId
              ? 'Check-in cepat di gate utama & rutin mengunjungi 80% booth partner teknologi.'
              : 'Fast main-gate check-in & visits 80% of tech partner booths.',
            eventTitle: `${biomeName} Summit 2026`,
            eventDate: '22 Jan 2027, 08:30',
            ticketName: 'Standard Conference Pass',
            ticketStatus: 'Confirmed',
          },
        ],
      };

    default:
      return {
        dominantHabit: isId
          ? 'Top-up Close-Loop FnB & main Spin Wheel sponsor (78% aktif)'
          : 'Close-Loop F&B spend & sponsor Spin Wheel play (78% active)',
        peakWindow: isId ? '17:30–20:30 WIB (jelang headliner)' : '17:30–20:30 (pre-headliner)',
        repeatPotentialPct: 74,
        attendees: [
          {
            id: 'att-1',
            name: 'Kemlah Putri',
            phone: '62881023153313',
            balance: 'Rp 185.000',
            posSpend: 'Rp 420.000',
            gamificationPts: 1480,
            allTimeTx: 6,
            habitScore: '94 / 100 · VIP Repeat',
            habitSummary: isId
              ? 'Pembeli F&B POS aktif & pemain rutin Spin Wheel di 3 festival berturut-turut.'
              : 'High F&B POS spender & active Spin Wheel player across 3 festivals.',
            eventTitle: `${biomeName} Live 2026`,
            eventDate: '16 Aug 2026, 15:00',
            ticketName: 'VIP Lounge Pass',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-2',
            name: 'Nabila Kusuma',
            phone: '6281234567890',
            balance: 'Rp 75.000',
            posSpend: 'Rp 310.000',
            gamificationPts: 1640,
            allTimeTx: 5,
            habitScore: '91 / 100 · Explorer',
            habitSummary: isId
              ? 'Mengunjungi 80% booth sponsor & rutin menukar poin untuk voucher merch QRIS.'
              : 'Visits 80% of sponsor booths & redeems merch vouchers via QRIS.',
            eventTitle: `${biomeName} Live 2026`,
            eventDate: '16 Aug 2026, 15:00',
            ticketName: 'Festival Zone A',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-3',
            name: 'Andri Yoga',
            phone: '628123123123',
            balance: 'Rp 250.000',
            posSpend: 'Rp 590.000',
            gamificationPts: 920,
            allTimeTx: 4,
            habitScore: '88 / 100 · Top F&B',
            habitSummary: isId
              ? 'Sering top-up gelang NFC Close-Loop & belanja kuliner malam tanpa antre.'
              : 'Prefers Close-Loop NFC top-ups & evening F&B combo stalls.',
            eventTitle: `${biomeName} Live 2026`,
            eventDate: '15 Aug 2026, 15:00',
            ticketName: '2-Day Festival Pass',
            ticketStatus: 'Redeemed',
          },
          {
            id: 'att-4',
            name: 'Clara Wijaya',
            phone: '6281809320762',
            balance: 'Rp 40.000',
            posSpend: 'Rp 195.000',
            gamificationPts: 1290,
            allTimeTx: 3,
            habitScore: '85 / 100 · Early Bird',
            habitSummary: isId
              ? 'Beli tiket di hari pertama rilis & aktif mengajak teman ikut tantangan poin.'
              : 'Registers within 24h of ticket drop & refers friends to point quests.',
            eventTitle: `${biomeName} Live 2026`,
            eventDate: '16 Aug 2026, 15:00',
            ticketName: 'Early Entry Pass',
            ticketStatus: 'Confirmed',
          },
        ],
      };
  }
}

export function EventWorldReportModal({
  open,
  onClose,
  biomeId,
  eventType,
  crowdScale,
  placedModules,
  simulationMode,
  ecosystemImpact,
  manualBaseline,
  langId,
  onInspectModuleIn3D,
  onLaunchCreateEvent,
}: EventWorldReportModalProps) {
  const isId = langId === 'id';
  const [activeSection, setActiveSection] = useState<'overview' | 'customers' | 'products'>('overview');
  const [selectedTab, setSelectedTab] = useState<'all' | ModuleCategoryTab>('all');
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('att-1');

  const biome = BIOMES[biomeId];
  const activeEventType = EVENT_TYPES[eventType];

  const habitData = useMemo(
    () => buildEventAttendeeHabits(eventType, biome.name[langId], langId),
    [eventType, biome, langId],
  );

  const posInsights = useMemo(
    () =>
      buildPosCategoryAndTenantStandings(
        eventType,
        ecosystemImpact.projectedFnbMerchGross,
        ecosystemImpact.totalAttendees,
        langId,
      ),
    [eventType, ecosystemImpact.projectedFnbMerchGross, ecosystemImpact.totalAttendees, langId],
  );

  const posTelemetryLive =
    simulationMode === 'tixfly' &&
    (placedModules.includes('posFly') || placedModules.includes('closeLoop'));

  const filteredAttendees = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return habitData.attendees;
    return habitData.attendees.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.phone.includes(q) ||
        a.ticketName.toLowerCase().includes(q),
    );
  }, [habitData.attendees, customerSearch]);

  const activeCustomer =
    habitData.attendees.find((a) => a.id === selectedCustomerId) ?? habitData.attendees[0];

  const allReportRows = useMemo<ModuleReportRow[]>(() => {
    const allowedMods = getModulesForEventType(eventType);
    return allowedMods.map((mod) => ({
      moduleId: mod.id,
      isActive: simulationMode === 'tixfly' && placedModules.includes(mod.id),
      tab: mod.tab,
      name: mod.name,
      shortName: mod.shortName,
      categoryLabel: mod.categoryLabel[langId],
      accentHex: mod.accentHex,
      fieldCase: buildModuleFieldCase(mod.id, eventType, biomeId, crowdScale, langId),
    }));
  }, [eventType, biomeId, crowdScale, langId, placedModules, simulationMode]);

  const filteredRows = useMemo(() => {
    if (selectedTab === 'all') return allReportRows;
    return allReportRows.filter((row) => row.tab === selectedTab);
  }, [allReportRows, selectedTab]);

  if (!open) return null;

  const activeCount = allReportRows.filter((r) => r.isActive).length;
  const totalGrossGmv =
    ecosystemImpact.projectedTicketGross + ecosystemImpact.projectedFnbMerchGross;
  const avgSpendPerPax = Math.round(
    ecosystemImpact.projectedFnbMerchGross / Math.max(1, ecosystemImpact.totalAttendees),
  );

  const pillars = [
    {
      key: 'transaction',
      label: isId ? 'Transaksi & POS' : 'Commerce & POS',
      score: ecosystemImpact.health.transactionScore,
      barClass: 'bg-lime',
    },
    {
      key: 'crowdFlow',
      label: isId ? 'Arus & Gate' : 'Crowd & Gates',
      score: ecosystemImpact.health.crowdFlowScore,
      barClass: 'bg-sky-400',
    },
    {
      key: 'engagement',
      label: isId ? 'Engagement' : 'Engagement',
      score: ecosystemImpact.health.engagementScore,
      barClass: 'bg-purple-400',
    },
    {
      key: 'security',
      label: isId ? 'Keamanan' : 'Security',
      score: ecosystemImpact.health.securityScore,
      barClass: 'bg-emerald-400',
    },
  ];

  const handleExportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const headers = ['Product', 'Category', 'Status', 'Direct Result', 'Impact'];
    const lines = [
      headers.map(esc).join(','),
      ...allReportRows.map((r) =>
        [
          r.name,
          r.categoryLabel,
          r.isActive ? 'Active' : 'Off',
          r.isActive ? r.fieldCase.afterValue : r.fieldCase.beforeValue,
          r.isActive ? r.fieldCase.deltaBadge : 'Manual baseline',
        ]
          .map(esc)
          .join(','),
      ),
      '',
      ['POS Category', 'Share %', 'Revenue (IDR)', 'Transactions', 'Habit Note'].map(esc).join(','),
      ...posInsights.categories.map((c) =>
        [c.name, `${c.sharePct}%`, String(c.revenue), String(c.txCount), c.habitTag]
          .map(esc)
          .join(','),
      ),
      '',
      ['Tenant Rank', 'Tenant Name', 'Category', 'POS Revenue (IDR)', 'Transactions', 'Performance']
        .map(esc)
        .join(','),
      ...posInsights.tenants.map((t) =>
        [`#${t.rank}`, t.name, t.category, String(t.revenue), String(t.txCount), t.deltaLabel]
          .map(esc)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tixfly-summary-${biomeId}-${eventType}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Ringkasan Laporan Event' : 'Event Report Summary'}
    >
      <div
        className="flex max-h-[76vh] sm:max-h-[600px] w-full max-w-5xl flex-col overflow-hidden rounded-[20px] border border-border bg-surface text-ink shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-surface2/60 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-lime shadow-sm">
              <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold tracking-tight text-ink sm:text-base">
                {isId ? 'Ringkasan Laporan & Habit Event' : 'Event Report & Audience Habit Summary'}
              </h2>
              <p className="text-[11px] text-muted">
                <span>{activeEventType.name[langId]}</span>
                <span aria-hidden="true"> · </span>
                <span>{biome.name[langId]}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {ecosystemImpact.totalAttendees.toLocaleString('id-ID')}{' '}
                  {isId ? 'pengunjung' : 'attendees'}
                </span>
                <span aria-hidden="true"> · </span>
                <span
                  className={
                    simulationMode === 'tixfly'
                      ? 'font-bold text-brand dark:text-lime'
                      : 'font-bold text-red-500'
                  }
                >
                  {simulationMode === 'tixfly'
                    ? `${activeCount}/${allReportRows.length} ${isId ? 'Aktif' : 'Active'}`
                    : isId
                      ? 'Mode Manual'
                      : 'Manual Baseline'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isId ? 'Tutup laporan' : 'Close report'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted transition-colors hover:border-brand hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section Switcher Bar (keeps popup short & scannable) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 sm:px-5">
          <div className="inline-flex items-center gap-1 rounded-full bg-surface2 p-1">
            <button
              type="button"
              onClick={() => setActiveSection('overview')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                activeSection === 'overview'
                  ? 'bg-brand text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {isId ? 'Ringkasan & POS' : 'Overview & POS'}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('customers')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                activeSection === 'customers'
                  ? 'bg-brand text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {isId ? 'Customers & Habit' : 'Customers & Habits'} ({habitData.attendees.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('products')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                activeSection === 'products'
                  ? 'bg-brand text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {isId ? 'Laporan Produk' : 'Product Reports'} ({allReportRows.length})
            </button>
          </div>

          <span className="hidden text-[11px] font-medium text-muted md:inline">
            {activeSection === 'overview'
              ? isId
                ? 'KPI utama, habit belanja POS, & klasemen tenant'
                : 'Key KPIs, POS spending mix & top tenants'
              : activeSection === 'customers'
                ? isId
                  ? 'Pilih baris pengunjung untuk detail habit & tiket'
                  : 'Select an attendee to inspect POS & gamification habits'
                : isId
                  ? 'Klik tombol 3D untuk lompat ke lokasi modul di arena'
                  : 'Click 3D to jump directly to any station in the arena'}
          </span>
        </div>

        {/* Compact Scrollable Dashboard Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          {activeSection === 'overview' && (
            <div className="space-y-3.5">
              {/* SECTION 1: Compact 4 Executive KPI Cards */}
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                {/* KPI 1: Total Projected GMV */}
                <div className="rounded-xl border border-border bg-surface2/55 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>{isId ? 'Total Proyeksi GMV' : 'Projected Total GMV'}</span>
                    <TrendingUp className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-ink">
                    {formatShortIDR(totalGrossGmv)}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted tabular-nums">
                    <span>
                      {isId ? 'Tiket' : 'Tickets'}:{' '}
                      <strong className="text-ink">
                        {formatShortIDR(ecosystemImpact.projectedTicketGross)}
                      </strong>
                    </span>
                    <span>
                      F&amp;B:{' '}
                      <strong className="text-ink">
                        {formatShortIDR(ecosystemImpact.projectedFnbMerchGross)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* KPI 2: Revenue Saved & Cashless Uplift */}
                <div className="rounded-xl border border-border bg-surface2/55 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>{isId ? 'Proteksi & Uplift' : 'Protected & Uplift'}</span>
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  </div>
                  <div className="mt-1 text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +
                    {formatShortIDR(
                      ecosystemImpact.leakagePreventedAmount + ecosystemImpact.cashlessUpliftAmount,
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted tabular-nums">
                    <span>
                      {isId ? 'Saved' : 'Saved'}:{' '}
                      <strong className="text-ink">
                        {formatShortIDR(ecosystemImpact.leakagePreventedAmount)}
                      </strong>
                    </span>
                    <span>
                      Uplift:{' '}
                      <strong className="text-ink">
                        +{formatShortIDR(ecosystemImpact.cashlessUpliftAmount)}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* KPI 3: Gate Throughput & Settlement */}
                <div className="rounded-xl border border-border bg-surface2/55 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>{isId ? 'Gate & Settlement' : 'Gate Speed & Recon'}</span>
                    <Gauge className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-xl font-extrabold tabular-nums text-ink">
                      {ecosystemImpact.gateSecondsPerPax}s/pax
                    </span>
                    <span className="text-xs font-bold text-muted line-through tabular-nums">
                      {manualBaseline.gateSecondsPerPax}s
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted tabular-nums">
                    <span>
                      Clear:{' '}
                      <strong className="text-ink">
                        {ecosystemImpact.gateClearanceMinutes} {isId ? 'mnt' : 'min'}
                      </strong>
                    </span>
                    <span>
                      Recon:{' '}
                      <strong className="text-brand dark:text-lime">
                        {ecosystemImpact.settlementTimeLabel}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* KPI 4: 4-Pillar Operational Readiness */}
                <div className="rounded-xl border border-border bg-surface2/55 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>{isId ? 'Skor Efisiensi' : 'Overall Efficiency'}</span>
                    <BarChart3 className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between">
                    <span className="text-xl font-extrabold tabular-nums text-brand dark:text-lime">
                      {ecosystemImpact.overallEfficiencyPct}%
                    </span>
                    <span className="text-[11px] font-bold text-muted tabular-nums">
                      Sponsor +{ecosystemImpact.sponsorLiftPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-x-2.5 gap-y-1">
                    {pillars.map((p) => (
                      <div key={p.key} className="flex items-center gap-1.5 text-[10px]">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                          <div
                            className={`h-full rounded-full ${p.barClass}`}
                            style={{ width: `${Math.min(100, Math.max(4, p.score))}%` }}
                          />
                        </div>
                        <span className="w-6 text-right font-extrabold tabular-nums text-ink">
                          {p.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Compact Event-Wide Audience Habit Strip */}
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-surface2/30 px-3.5 py-2.5 sm:grid-cols-3 sm:gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-muted">
                    {isId ? 'Rata-rata Belanja F&B / Pengunjung' : 'Avg On-Site Spend / Attendee'}
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold tabular-nums text-ink">
                    {formatShortIDR(avgSpendPerPax)}
                    <span className="ml-1.5 font-medium text-muted">· {habitData.peakWindow}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted">
                    {isId ? 'Habit Dominan di Venue' : 'Dominant On-Site Habit'}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-ink">{habitData.dominantHabit}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted">
                    {isId ? 'Potensi Repeat & Trafik Sponsor' : 'Repeat & Sponsor Pull'}
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold tabular-nums text-brand dark:text-lime">
                    {habitData.repeatPotentialPct}% {isId ? 'repeat' : 'repeat'}
                    <span className="ml-1.5 font-semibold text-muted">
                      · +{ecosystemImpact.sponsorLiftPct}% {isId ? 'booth' : 'booth visits'}
                    </span>
                  </p>
                </div>
              </div>

              {/* POS Spending Category Habits & Tenant Performance Standings */}
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_1.15fr]">
                {/* Left: POS Category Spending Habits */}
                <div className="flex flex-col justify-between rounded-xl border border-border bg-surface2/35 p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                      <div className="flex items-center gap-1.5">
                        <ShoppingBag
                          className="h-4 w-4 text-brand dark:text-lime"
                          aria-hidden="true"
                        />
                        <h3 className="text-xs font-extrabold text-ink sm:text-sm">
                          {isId ? 'Habit Belanja per Kategori (POS)' : 'POS Category Spending Habits'}
                        </h3>
                      </div>
                      <span
                        className={`text-[11px] font-bold tabular-nums ${
                          posTelemetryLive ? 'text-brand dark:text-lime' : 'text-amber-500'
                        }`}
                      >
                        {posTelemetryLive
                          ? `${posInsights.totalPosTx.toLocaleString('id-ID')} tx`
                          : isId
                            ? 'Est. manual'
                            : 'Manual est.'}
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-2.5">
                      {posInsights.categories.map((cat, idx) => (
                        <div key={cat.id}>
                          <div className="flex items-baseline justify-between gap-2 text-xs">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate font-bold text-ink">{cat.name}</span>
                              {idx === 0 && (
                                <span className="shrink-0 rounded-full bg-lime px-1.5 py-0.5 text-[9px] font-extrabold text-black">
                                  #1
                                </span>
                              )}
                            </div>
                            <div className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
                              <span className="font-extrabold text-ink">
                                {formatShortIDR(cat.revenue)}
                              </span>
                              <span className="w-8 text-right text-[11px] font-extrabold text-brand dark:text-lime">
                                {cat.sharePct}%
                              </span>
                            </div>
                          </div>

                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-border">
                            <div
                              className={`h-full rounded-full ${cat.barClass}`}
                              style={{ width: `${Math.min(100, Math.max(8, cat.sharePct))}%` }}
                            />
                          </div>

                          <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-muted">
                            <span className="truncate">{cat.habitTag}</span>
                            <span className="shrink-0 tabular-nums">
                              {cat.txCount.toLocaleString('id-ID')} tx · Avg{' '}
                              <strong className="text-ink">
                                Rp {cat.avgBasket.toLocaleString('id-ID')}
                              </strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted">
                    <span>{isId ? 'Sumber Data' : 'Data Source'}</span>
                    <span className="font-bold text-ink">
                      {posTelemetryLive
                        ? isId
                          ? 'POSFly & Close-Loop Real-Time'
                          : 'POSFly & Close-Loop Live Sync'
                        : isId
                          ? 'Proyeksi Baseline Manual'
                          : 'Manual Baseline Estimate'}
                    </span>
                  </div>
                </div>

                {/* Right: Tenant Performance Standings */}
                <div className="flex flex-col rounded-xl border border-border bg-surface2/35 p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                    <div className="flex items-center gap-1.5">
                      <Store className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                      <h3 className="text-xs font-extrabold text-ink sm:text-sm">
                        {isId ? 'Klasemen Performa Tenant' : 'Tenant Performance Standings'}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-[10px] font-extrabold text-brand dark:bg-lime/15 dark:text-lime">
                      <Trophy className="h-3 w-3" aria-hidden="true" />
                      {isId ? 'Top 5' : 'Top 5'}
                    </span>
                  </div>

                  <div className="mt-2 flex-1 overflow-x-auto">
                    <table className="w-full min-w-[400px] border-separate border-spacing-y-0.5 text-left text-xs">
                      <thead>
                        <tr className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          <th className="py-1 pl-2 pr-1">#</th>
                          <th className="px-2 py-1">{isId ? 'Tenant' : 'Tenant'}</th>
                          <th className="px-2 py-1 text-right">{isId ? 'Omzet POS' : 'POS Sales'}</th>
                          <th className="px-2 py-1 text-right">Tx</th>
                          <th className="py-1 pl-2 pr-2 text-right">{isId ? 'Performa' : 'Lift'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {posInsights.tenants.map((t) => {
                          const isLeader = t.rank === 1;
                          return (
                            <tr
                              key={t.name}
                              className={
                                isLeader
                                  ? 'bg-soft-purple/75 dark:bg-brand/25'
                                  : 'hover:bg-surface2/80'
                              }
                            >
                              <td className="rounded-l-lg py-1.5 pl-2 pr-1">
                                <span
                                  className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-extrabold tabular-nums ${
                                    isLeader
                                      ? 'bg-lime text-black'
                                      : t.rank === 2
                                        ? 'bg-brand text-white'
                                        : 'bg-surface text-muted'
                                  }`}
                                >
                                  {t.rank}
                                </span>
                              </td>
                              <td className="px-2 py-1.5">
                                <p className="font-bold text-ink">{t.name}</p>
                                <p className="text-[10px] text-muted">
                                  {t.category} · {t.sharePct}%
                                </p>
                              </td>
                              <td className="px-2 py-1.5 text-right font-extrabold tabular-nums text-ink">
                                {formatShortIDR(t.revenue)}
                              </td>
                              <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-muted">
                                {t.txCount.toLocaleString('id-ID')}
                              </td>
                              <td className="rounded-r-lg py-1.5 pl-2 pr-2 text-right font-extrabold tabular-nums whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                {t.deltaLabel}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'customers' && (
            <div className="grid grid-cols-1 items-stretch gap-3.5 lg:grid-cols-[1.3fr_0.9fr]">
              {/* Left: Customers Database Table */}
              <div className="flex flex-col rounded-xl border border-border bg-surface2/35 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div>
                    <h3 className="text-sm font-extrabold text-ink">Customers Database</h3>
                    <p className="text-[11px] text-muted">
                      {isId
                        ? 'Pilih baris untuk melihat habit POS & Gamification'
                        : 'Select any row to inspect POS & Gamification habits'}
                    </p>
                  </div>

                  <label className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder={isId ? 'Cari pengunjung...' : 'Search customer...'}
                      className="h-8 w-[170px] rounded-full border border-border bg-surface pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none sm:w-[195px]"
                    />
                  </label>
                </div>

                <div className="mt-2 flex-1 overflow-x-auto">
                  {filteredAttendees.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                      <p className="text-xs font-semibold text-muted">
                        {isId
                          ? 'Pengunjung tidak ditemukan untuk kata kunci tersebut.'
                          : 'No attendees match that search.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setCustomerSearch('')}
                        className="mt-1.5 text-xs font-bold text-brand hover:underline dark:text-lime"
                      >
                        {isId ? 'Reset pencarian' : 'Reset search'}
                      </button>
                    </div>
                  ) : (
                    <table className="w-full min-w-[460px] border-separate border-spacing-y-0.5 text-left text-xs">
                      <thead>
                        <tr className="text-[10px] font-bold uppercase tracking-wider text-muted">
                          <th className="py-1.5 pl-2 pr-1">#</th>
                          <th className="px-2 py-1.5">Name</th>
                          <th className="px-2 py-1.5">Saldo</th>
                          <th className="px-2 py-1.5">POS Spend</th>
                          <th className="px-2 py-1.5">Gamification</th>
                          <th className="py-1.5 pl-2 pr-2 text-right">All Tx</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAttendees.map((c) => {
                          const selected = c.id === activeCustomer.id;
                          return (
                            <tr
                              key={c.id}
                              onClick={() => setSelectedCustomerId(c.id)}
                              className={`group cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-soft-purple/80 dark:bg-brand/25'
                                  : 'hover:bg-surface2/80'
                              }`}
                            >
                              <td className="rounded-l-lg py-2 pl-2 pr-1">
                                <span
                                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                                    selected
                                      ? 'bg-brand text-white'
                                      : 'bg-surface text-muted group-hover:bg-brand/15 group-hover:text-brand dark:group-hover:text-lime'
                                  }`}
                                >
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              </td>
                              <td className="px-2 py-2">
                                <p className="font-bold text-ink">{c.name}</p>
                                <p className="text-[10px] text-muted tabular-nums">{c.phone}</p>
                              </td>
                              <td className="px-2 py-2 font-semibold tabular-nums text-ink">
                                {c.balance}
                              </td>
                              <td className="px-2 py-2 font-bold tabular-nums text-brand dark:text-lime">
                                {c.posSpend}
                              </td>
                              <td className="px-2 py-2 font-semibold tabular-nums text-ink">
                                {c.gamificationPts.toLocaleString()} pts
                              </td>
                              <td className="rounded-r-lg py-2 pl-2 pr-2 text-right font-extrabold tabular-nums text-ink">
                                {c.allTimeTx}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Right: Customer Habit & Detail Spotlight */}
              <div className="flex flex-col justify-between rounded-xl border border-brand/45 bg-surface p-3.5 shadow-sm">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                    <div className="flex items-center gap-1.5">
                      <Sparkles
                        className="h-4 w-4 text-brand dark:text-lime"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-extrabold text-ink">
                        {isId ? 'Habit & Detail Pengunjung' : 'Customer Habit & Detail'}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2 py-0.5 text-[10px] font-extrabold text-black whitespace-nowrap">
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      {activeCustomer.habitScore}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <span className="text-muted">Name: </span>
                      <span className="font-bold text-ink">{activeCustomer.name}</span>
                    </div>
                    <div>
                      <span className="text-muted">Balance: </span>
                      <span className="font-bold tabular-nums text-ink">
                        {activeCustomer.balance}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted">POS Spend: </span>
                      <span className="font-bold tabular-nums text-brand dark:text-lime">
                        {activeCustomer.posSpend}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted">Gamification: </span>
                      <span className="font-bold tabular-nums text-ink">
                        {activeCustomer.gamificationPts.toLocaleString()} PTS
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl bg-surface2/80 px-3 py-2.5 text-xs leading-relaxed text-ink">
                    <span className="font-bold text-brand dark:text-lime">
                      Habit Assessment:{' '}
                    </span>
                    {activeCustomer.habitSummary}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      List Tickets · {activeCustomer.eventDate}
                    </p>
                    <p className="mt-0.5 truncate font-semibold text-ink">
                      {activeCustomer.eventTitle} · {activeCustomer.ticketName}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-brand dark:text-lime">
                    {activeCustomer.ticketStatus}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeSection === 'products' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                <h3 className="text-sm font-extrabold text-ink">
                  {isId ? 'Laporan Langsung per Produk' : 'Direct Product Reports'}
                </h3>

                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-surface2 p-1">
                  <button
                    type="button"
                    onClick={() => setSelectedTab('all')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                      selectedTab === 'all'
                        ? 'bg-brand text-white shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {isId ? 'Semua' : 'All'} ({allReportRows.length})
                  </button>
                  {MODULE_CATEGORY_TABS.map((t) => {
                    const count = allReportRows.filter((r) => r.tab === t.id).length;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTab(t.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                          selectedTab === t.id
                            ? 'bg-brand text-white shadow-sm'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {t.label[langId]} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact High-Density Direct Product Table */}
              <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                <table className="w-full min-w-[580px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-surface2/55 text-[10px] font-bold uppercase tracking-wider text-muted">
                      <th className="py-2 pl-3.5 pr-3">{isId ? 'Produk' : 'Product'}</th>
                      <th className="px-3 py-2">{isId ? 'Hasil Lapangan' : 'Direct Result'}</th>
                      <th className="px-3 py-2 text-right">{isId ? 'Dampak' : 'Impact'}</th>
                      <th className="py-2 pl-3 pr-3.5 text-right">3D</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredRows.map((row) => {
                      const modMeta = GAME_MODULES[row.moduleId];
                      return (
                        <tr
                          key={row.moduleId}
                          className={`transition-colors hover:bg-surface2/55 ${
                            row.isActive ? '' : 'opacity-60'
                          }`}
                        >
                          <td className="py-2 pl-3.5 pr-3">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-ink">{row.name}</span>
                              <span className="text-[10px] font-semibold text-muted">
                                ·{' '}
                                {row.isActive
                                  ? isId
                                    ? 'Aktif'
                                    : 'Active'
                                  : isId
                                    ? 'Nonaktif'
                                    : 'Off'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2 font-medium tabular-nums text-ink">
                            {row.isActive ? row.fieldCase.afterValue : row.fieldCase.beforeValue}
                          </td>
                          <td className="px-3 py-2 text-right font-extrabold tabular-nums whitespace-nowrap">
                            <span
                              className={
                                row.isActive ? 'text-brand dark:text-lime' : 'text-red-500'
                              }
                            >
                              {row.isActive ? row.fieldCase.deltaBadge : 'Manual'}
                            </span>
                          </td>
                          <td className="py-1.5 pl-3 pr-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onInspectModuleIn3D(modMeta.id);
                              }}
                              aria-label={`${isId ? 'Lihat di 3D' : 'View in 3D'}: ${row.name}`}
                              className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-surface2/60 px-2 text-[11px] font-bold text-ink transition-colors hover:border-brand hover:bg-brand hover:text-white whitespace-nowrap"
                            >
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              <span>3D</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Compact Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-surface2/60 px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-semibold text-muted">
              {isId
                ? `Estimasi Paket (${activeCount} fitur):`
                : `Estimated Bundle (${activeCount} features):`}
            </span>
            <strong className="tabular-nums text-brand dark:text-lime">
              {formatShortIDR(ecosystemImpact.estimatedAddonCost)}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-full border border-border bg-surface px-3.5 text-xs font-bold text-muted transition-colors hover:text-ink whitespace-nowrap"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchCreateEvent();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-extrabold text-white shadow-sm transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <span>{isId ? 'Terapkan ke Event Saya' : 'Apply to My Event'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
