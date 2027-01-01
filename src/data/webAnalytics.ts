import { loadEvents, loadOrders, loadTickets } from './storage';

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d';
export type AnalyticsScope = 'all' | 'public' | 'ticketing' | 'features';
export type FeatureAnalyticsCategory =
  | 'all'
  | 'ticketing'
  | 'commerce'
  | 'engagement'
  | 'content';

export interface TrackedVisitRecord {
  id: string;
  path: string;
  title: string;
  timestamp: number;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  source: string;
  city: string;
  durationSec: number;
  isCurrentSession?: boolean;
}

interface StoredWebAnalytics {
  sessionId: string;
  visits: TrackedVisitRecord[];
  pathCounts: Record<string, number>;
}

const WEB_ANALYTICS_STORAGE_KEY = 'tixfly_web_analytics_v1';
const SESSION_ID_KEY = 'tixfly_web_session_id_v1';

function detectDevice(): 'Desktop' | 'Mobile' | 'Tablet' {
  if (typeof window === 'undefined') return 'Desktop';
  const w = window.innerWidth;
  if (w < 640) return 'Mobile';
  if (w < 1024) return 'Tablet';
  return 'Desktop';
}

function getPageTitleForPath(path: string): string {
  if (path === '/') return 'Homepage — TixFly Event Ecosystem';
  if (path === '/events') return 'Explore Events Catalog';
  if (path.startsWith('/events/')) return `Event Detail (${path.replace('/events/', '')})`;
  if (path === '/event-world') return '3D Event Ecosystem Simulator';
  if (path === '/products') return 'All TixFly Products';
  if (path.startsWith('/products/')) {
    const slug = path.replace('/products/', '');
    const map: Record<string, string> = {
      'tixfly-close-loop': 'Product — TixFly Close Loop',
      'tixfly-gamification': 'Product — TixFly Gamification',
      'tixfly-sport-mode': 'Product — TixFly Sport Mode',
      'tixfly-seatmap': 'Product — TixFly Seatmap 3D',
      posfly: 'Product — POSFly Cashless',
      'tixfly-handover': 'Product — TixFly Handover',
      'tixfly-photo-tagging': 'Product — AI Photo Tagging',
      'tixfly-anti-forgery-id': 'Product — Anti-Forgery ID',
    };
    return map[slug] ?? `Product — ${slug}`;
  }
  if (path.startsWith('/checkout')) return 'Ticket Checkout Flow';
  if (path.startsWith('/payment')) return 'Payment Confirmation';
  if (path.startsWith('/ticket/')) return 'Digital E-Ticket View';
  if (path === '/ticket-builder') return 'Ticket Artwork & Barcode Builder';
  if (path === '/solutions') return 'Modular Event Solutions';
  if (path === '/industries') return 'Event Industries';
  if (path.startsWith('/case-studies')) return 'Case Studies & ROI Proof';
  if (path === '/blog') return 'TixFly Editorial Blog';
  if (path === '/about') return 'About TixFly';
  if (path === '/contact') return 'Contact & Sales Inquiry';
  if (path.startsWith('/organizer')) return 'Organizer Dashboard & CMS';
  return path;
}

function getSessionId(): string {
  if (typeof window === 'undefined') return 'sess_ssr';
  try {
    let sid = window.sessionStorage.getItem(SESSION_ID_KEY);
    if (!sid) {
      sid = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      window.sessionStorage.setItem(SESSION_ID_KEY, sid);
    }
    return sid;
  } catch {
    return 'sess_local';
  }
}

export function loadStoredWebAnalytics(): StoredWebAnalytics {
  const fallback: StoredWebAnalytics = {
    sessionId: getSessionId(),
    visits: [],
    pathCounts: {},
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(WEB_ANALYTICS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredWebAnalytics>;
    return {
      sessionId: parsed.sessionId ?? fallback.sessionId,
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      pathCounts: parsed.pathCounts && typeof parsed.pathCounts === 'object' ? parsed.pathCounts : {},
    };
  } catch {
    return fallback;
  }
}

export function recordWebPageView(pathname: string): void {
  if (typeof window === 'undefined') return;
  // Normalize trailing slash except root
  const normalizedPath = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  try {
    const current = loadStoredWebAnalytics();
    const now = Date.now();
    const lastVisit = current.visits[0];
    // Deduplicate instant double-renders in StrictMode within 1.2s for same path
    if (lastVisit && lastVisit.path === normalizedPath && now - lastVisit.timestamp < 1200) {
      return;
    }

    // Update previous visit duration
    if (lastVisit && lastVisit.isCurrentSession) {
      const elapsedSec = Math.max(4, Math.min(900, Math.round((now - lastVisit.timestamp) / 1000)));
      lastVisit.durationSec = elapsedSec;
    }

    const ref = document.referrer;
    let source = 'Direct';
    if (ref) {
      try {
        const host = new URL(ref).hostname;
        if (host.includes('google')) source = 'Organic Search';
        else if (host.includes('instagram') || host.includes('tiktok') || host.includes('facebook'))
          source = 'Social Media';
        else if (host.includes(window.location.hostname)) source = 'Internal Navigation';
        else source = `Referral (${host})`;
      } catch {
        source = 'Direct';
      }
    }

    const entry: TrackedVisitRecord = {
      id: `pv_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      path: normalizedPath,
      title: getPageTitleForPath(normalizedPath),
      timestamp: now,
      device: detectDevice(),
      source,
      city: 'Jakarta',
      durationSec: 18,
      isCurrentSession: true,
    };

    const nextVisits = [entry, ...current.visits].slice(0, 60);
    const nextCounts = {
      ...current.pathCounts,
      [normalizedPath]: (current.pathCounts[normalizedPath] ?? 0) + 1,
    };

    const payload: StoredWebAnalytics = {
      sessionId: getSessionId(),
      visits: nextVisits,
      pathCounts: nextCounts,
    };
    window.localStorage.setItem(WEB_ANALYTICS_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new Event('tixfly-analytics-update'));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface TrafficTimePoint {
  label: string;
  visitors: number;
  pageviews: number;
  conversions: number;
  bounceRatePct: number;
}

export interface TrafficSourceRow {
  id: string;
  label: string;
  visitors: number;
  sharePct: number;
  conversionPct: number;
  avgDurationSec: number;
  barClass: string;
}

export interface DeviceMetricRow {
  device: 'Mobile' | 'Desktop' | 'Tablet';
  sharePct: number;
  visitors: number;
  conversionPct: number;
  avgLoadSec: number;
  color: string;
}

export interface GeoCityRow {
  city: string;
  region: string;
  visitors: number;
  sharePct: number;
  topInterest: string;
}

export interface TopPageRow {
  path: string;
  title: string;
  scope: Exclude<AnalyticsScope, 'all'>;
  pageviews: number;
  uniqueVisitors: number;
  avgTimeSec: number;
  bounceRatePct: number;
  conversionPct: number;
  liveTrackedHits: number;
}

export interface FunnelStepRow {
  id: string;
  label: string;
  count: number;
  rateFromStartPct: number;
  stepConversionPct: number;
}

export interface FeatureAnalyticsRow {
  id: string;
  name: string;
  slugPath: string;
  category: Exclude<FeatureAnalyticsCategory, 'all'>;
  categoryLabel: string;
  pageviews: number;
  interactiveUsers: number;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  conversionPct: number;
  deltaPct: number;
  insight: string;
}

export interface WebAnalyticsSnapshot {
  activeVisitorsNow: number;
  uniqueVisitors: number;
  visitorsDeltaPct: number;
  totalPageviews: number;
  pageviewsDeltaPct: number;
  pagesPerSession: number;
  avgSessionDurationSec: number;
  bounceRatePct: number;
  bounceDeltaPct: number;
  conversionRatePct: number;
  totalConversions: number;
  liveSessionPageviews: number;
  series: TrafficTimePoint[];
  sources: TrafficSourceRow[];
  devices: DeviceMetricRow[];
  cities: GeoCityRow[];
  topPages: TopPageRow[];
  funnel: FunnelStepRow[];
  featureMatrix: FeatureAnalyticsRow[];
  recentVisits: TrackedVisitRecord[];
}

const RANGE_MULTIPLIERS: Record<AnalyticsRange, number> = {
  '24h': 0.055,
  '7d': 0.28,
  '30d': 1.0,
  '90d': 2.84,
};

const SCOPE_MULTIPLIERS: Record<AnalyticsScope, number> = {
  all: 1.0,
  public: 0.48,
  ticketing: 0.31,
  features: 0.21,
};

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${rem.toString().padStart(2, '0')}s`;
}

export function buildWebAnalyticsSnapshot(
  range: AnalyticsRange,
  scope: AnalyticsScope,
  langId: 'en' | 'id',
): WebAnalyticsSnapshot {
  const isId = langId === 'id';
  const stored = loadStoredWebAnalytics();
  const orders = loadOrders();
  const events = loadEvents();
  const tickets = loadTickets();

  const liveTrackedTotal = Object.values(stored.pathCounts).reduce((a, b) => a + b, 0);
  const paidOrdersCount = orders.filter((o) => o.status === 'paid').length;
  const totalSoldTickets = events.reduce(
    (sum, ev) => sum + ev.tickets.reduce((tSum, t) => tSum + t.sold, 0),
    0,
  );

  const rMul = RANGE_MULTIPLIERS[range];
  const sMul = SCOPE_MULTIPLIERS[scope];
  const factor = rMul * sMul;

  const baseUnique30d = 48_620;
  const uniqueVisitors = Math.max(12, Math.round(baseUnique30d * factor) + Math.min(liveTrackedTotal, 1));
  const pagesPerSession =
    scope === 'ticketing' ? 4.8 : scope === 'features' ? 3.9 : scope === 'public' ? 2.7 : 3.6;
  const totalPageviews = Math.round(uniqueVisitors * pagesPerSession) + liveTrackedTotal;
  const avgSessionDurationSec =
    scope === 'features' ? 248 : scope === 'ticketing' ? 214 : scope === 'public' ? 142 : 196;
  const bounceRatePct =
    scope === 'ticketing' ? 21.4 : scope === 'features' ? 26.8 : scope === 'public' ? 38.2 : 31.4;
  const conversionRatePct =
    scope === 'ticketing' ? 9.4 : scope === 'features' ? 6.2 : scope === 'public' ? 3.8 : 5.6;
  const totalConversions =
    Math.max(4, Math.round((uniqueVisitors * conversionRatePct) / 100)) + paidOrdersCount;

  // Build clean time series points tailored to selected range
  const series: TrafficTimePoint[] = (() => {
    const patterns: Record<AnalyticsRange, { labels: string[]; weights: number[] }> = {
      '24h': {
        labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
        weights: [0.42, 0.28, 0.22, 0.45, 0.88, 1.15, 1.32, 1.24, 1.48, 1.72, 1.64, 1.2],
      },
      '7d': {
        labels: isId
          ? ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        weights: [0.84, 0.92, 1.04, 1.12, 1.34, 1.46, 1.28],
      },
      '30d': {
        labels: ['D-28', 'D-25', 'D-22', 'D-19', 'D-16', 'D-13', 'D-10', 'D-7', 'D-4', 'D-2', 'D-1', isId ? 'Hari Ini' : 'Today'],
        weights: [0.76, 0.82, 0.89, 0.94, 0.88, 1.02, 1.09, 1.15, 1.22, 1.18, 1.29, 1.36],
      },
      '90d': {
        labels: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9', 'W10', 'W11', 'W12'],
        weights: [0.68, 0.72, 0.78, 0.85, 0.91, 0.96, 1.04, 1.08, 1.16, 1.21, 1.28, 1.34],
      },
    };
    const cfg = patterns[range];
    const sumW = cfg.weights.reduce((a, b) => a + b, 0);
    return cfg.labels.map((label, idx) => {
      const w = cfg.weights[idx] / sumW;
      const v = Math.max(1, Math.round(uniqueVisitors * w));
      const pv = Math.max(v, Math.round(v * (pagesPerSession + ((idx % 3) - 1) * 0.14)));
      const conv = Math.max(1, Math.round((v * conversionRatePct) / 100));
      const br = Number(Math.max(16, bounceRatePct + ((idx % 4) - 1.5) * 1.6).toFixed(1));
      return { label, visitors: v, pageviews: pv, conversions: conv, bounceRatePct: br };
    });
  })();

  const rawSources = [
    {
      id: 'organic',
      label: isId ? 'Pencarian Organik (Google)' : 'Organic Search (Google)',
      share: 34,
      conv: 6.4,
      dur: 218,
      barClass: 'bg-brand dark:bg-lime',
    },
    {
      id: 'social',
      label: isId ? 'Media Sosial (Instagram & TikTok)' : 'Social Media (IG & TikTok)',
      share: 27,
      conv: 5.1,
      dur: 174,
      barClass: 'bg-sky-400',
    },
    {
      id: 'direct',
      label: isId ? 'Akses Langsung (Direct)' : 'Direct Traffic',
      share: 19,
      conv: 7.2,
      dur: 236,
      barClass: 'bg-emerald-400',
    },
    {
      id: 'whatsapp',
      label: isId ? 'Share WhatsApp & Komunitas' : 'WhatsApp & Community Shares',
      share: 12,
      conv: 8.6,
      dur: 205,
      barClass: 'bg-purple-400',
    },
    {
      id: 'referral',
      label: isId ? 'Partner Embed & Press' : 'Partner Embeds & Press',
      share: 8,
      conv: 4.5,
      dur: 162,
      barClass: 'bg-amber-400',
    },
  ];
  const sources: TrafficSourceRow[] = rawSources.map((s) => ({
    id: s.id,
    label: s.label,
    visitors: Math.round((uniqueVisitors * s.share) / 100),
    sharePct: s.share,
    conversionPct: s.conv,
    avgDurationSec: s.dur,
    barClass: s.barClass,
  }));

  const devices: DeviceMetricRow[] = [
    {
      device: 'Mobile',
      sharePct: 68,
      visitors: Math.round(uniqueVisitors * 0.68),
      conversionPct: 5.9,
      avgLoadSec: 1.2,
      color: '#B8F22C',
    },
    {
      device: 'Desktop',
      sharePct: 27,
      visitors: Math.round(uniqueVisitors * 0.27),
      conversionPct: 7.4,
      avgLoadSec: 0.9,
      color: '#6D4AFF',
    },
    {
      device: 'Tablet',
      sharePct: 5,
      visitors: Math.round(uniqueVisitors * 0.05),
      conversionPct: 4.3,
      avgLoadSec: 1.1,
      color: '#38BDF8',
    },
  ];

  const cities: GeoCityRow[] = [
    {
      city: 'Jakarta',
      region: 'DKI Jakarta',
      sharePct: 39,
      visitors: Math.round(uniqueVisitors * 0.39),
      topInterest: isId ? 'Konser & 3D Simulator' : 'Concerts & 3D Simulator',
    },
    {
      city: 'Tangerang / BSD',
      region: 'Banten',
      sharePct: 18,
      visitors: Math.round(uniqueVisitors * 0.18),
      topInterest: isId ? 'Expo Hall & Seatmap' : 'Expo Hall & Seatmap',
    },
    {
      city: 'Bandung',
      region: 'West Java',
      sharePct: 14,
      visitors: Math.round(uniqueVisitors * 0.14),
      topInterest: isId ? 'POSFly & Close-Loop' : 'POSFly & Close-Loop',
    },
    {
      city: 'Surabaya',
      region: 'East Java',
      sharePct: 11,
      visitors: Math.round(uniqueVisitors * 0.11),
      topInterest: isId ? 'Tiket Online & Gate QR' : 'Ticketing & QR Gates',
    },
    {
      city: 'Denpasar / Bali',
      region: 'Bali',
      sharePct: 10,
      visitors: Math.round(uniqueVisitors * 0.1),
      topInterest: isId ? 'Festival Pantai & NFC' : 'Beach Festivals & NFC',
    },
    {
      city: 'Yogyakarta',
      region: 'DI Yogyakarta',
      sharePct: 8,
      visitors: Math.round(uniqueVisitors * 0.08),
      topInterest: isId ? 'Sport Mode & Photo AI' : 'Sport Mode & Photo AI',
    },
  ];

  const rawPages: Array<{
    path: string;
    title: string;
    scope: Exclude<AnalyticsScope, 'all'>;
    pv30d: number;
    uvRatio: number;
    avgTime: number;
    bounce: number;
    conv: number;
  }> = [
    { path: '/', title: isId ? 'Beranda Utama TixFly' : 'TixFly Homepage', scope: 'public', pv30d: 36400, uvRatio: 0.72, avgTime: 148, bounce: 34.2, conv: 4.8 },
    { path: '/events', title: isId ? 'Katalog Event Aktif' : 'Explore Events Catalog', scope: 'ticketing', pv30d: 29800, uvRatio: 0.66, avgTime: 194, bounce: 24.6, conv: 8.9 },
    { path: '/event-world', title: isId ? 'Simulator Ekosistem 3D' : '3D Event Ecosystem Simulator', scope: 'features', pv30d: 21450, uvRatio: 0.74, avgTime: 312, bounce: 18.4, conv: 7.6 },
    { path: '/checkout', title: isId ? 'Checkout & Pembayaran Tiket' : 'Ticket Checkout & Payment', scope: 'ticketing', pv30d: 16820, uvRatio: 0.78, avgTime: 226, bounce: 16.2, conv: 14.2 },
    { path: '/products/posfly', title: 'POSFly — Cashless Event POS', scope: 'features', pv30d: 12940, uvRatio: 0.76, avgTime: 205, bounce: 25.1, conv: 6.8 },
    { path: '/products/tixfly-seatmap', title: 'TixFly Seatmap — 3D POV', scope: 'features', pv30d: 11880, uvRatio: 0.75, avgTime: 238, bounce: 22.8, conv: 7.4 },
    { path: '/products/tixfly-close-loop', title: 'TixFly Close-Loop e-Wallet', scope: 'features', pv30d: 10620, uvRatio: 0.77, avgTime: 216, bounce: 24.2, conv: 6.9 },
    { path: '/products/tixfly-photo-tagging', title: 'TixFly AI Photo Tagging', scope: 'features', pv30d: 9440, uvRatio: 0.79, avgTime: 224, bounce: 23.5, conv: 6.1 },
    { path: '/products/tixfly-gamification', title: 'TixFly Gamification & Quests', scope: 'features', pv30d: 8910, uvRatio: 0.75, avgTime: 198, bounce: 26.4, conv: 5.9 },
    { path: '/products/tixfly-anti-forgery-id', title: 'TixFly Anti-Forgery & QR Gate', scope: 'features', pv30d: 8140, uvRatio: 0.77, avgTime: 186, bounce: 27.2, conv: 5.7 },
    { path: '/products/tixfly-sport-mode', title: 'TixFly Sport Mode (Race & Bib)', scope: 'features', pv30d: 7520, uvRatio: 0.76, avgTime: 204, bounce: 25.9, conv: 6.3 },
    { path: '/products/tixfly-handover', title: 'TixFly Handover Transfer', scope: 'features', pv30d: 6180, uvRatio: 0.78, avgTime: 172, bounce: 28.1, conv: 5.2 },
    { path: '/ticket-builder', title: isId ? 'Builder Desain Tiket & Barcode' : 'Ticket Artwork & Barcode Builder', scope: 'ticketing', pv30d: 7850, uvRatio: 0.74, avgTime: 264, bounce: 21.0, conv: 8.1 },
    { path: '/case-studies', title: isId ? 'Studi Kasus & Dampak EO' : 'Organizer Case Studies', scope: 'public', pv30d: 9230, uvRatio: 0.75, avgTime: 210, bounce: 29.4, conv: 5.5 },
    { path: '/blog', title: isId ? 'Artikel & Insight Industri' : 'Blog & Event Insights', scope: 'public', pv30d: 8460, uvRatio: 0.81, avgTime: 192, bounce: 36.8, conv: 3.4 },
  ];

  const topPages: TopPageRow[] = rawPages
    .filter((p) => scope === 'all' || p.scope === scope)
    .map((p) => {
      // Sum live tracked hits matching prefix for dynamic paths like /checkout/:id
      const liveHits = Object.entries(stored.pathCounts).reduce((acc, [recordedPath, count]) => {
        if (recordedPath === p.path || (p.path !== '/' && recordedPath.startsWith(`${p.path}/`))) {
          return acc + count;
        }
        return acc;
      }, 0);
      const pv = Math.max(liveHits, Math.round(p.pv30d * rMul) + liveHits);
      const uv = Math.max(liveHits > 0 ? 1 : 0, Math.round(pv * p.uvRatio));
      return {
        path: p.path,
        title: p.title,
        scope: p.scope,
        pageviews: pv,
        uniqueVisitors: uv,
        avgTimeSec: p.avgTime,
        bounceRatePct: p.bounce,
        conversionPct: p.conv,
        liveTrackedHits: liveHits,
      };
    })
    .sort((a, b) => b.pageviews - a.pageviews);

  // Full web-to-ecosystem funnel
  const funnelCounts = [
    uniqueVisitors,
    Math.round(uniqueVisitors * 0.64),
    Math.round(uniqueVisitors * 0.34),
    Math.round(uniqueVisitors * 0.125),
    totalConversions,
  ];
  const funnelLabels = isId
    ? [
        'Total Pengunjung Web',
        'Lihat Event & Fitur TixFly',
        'Interaksi (3D Sim / Seatmap / POS)',
        'Mulai Checkout / Paket EO',
        'Transaksi Lunas & Lead Aktif',
      ]
    : [
        'Total Web Visitors',
        'Event & Product Explorers',
        'Interactive Try (3D Sim / Seatmap / POS)',
        'Checkout & EO Package Started',
        'Completed Orders & Active EO Leads',
      ];
  const funnel: FunnelStepRow[] = funnelCounts.map((count, idx) => ({
    id: `step-${idx + 1}`,
    label: funnelLabels[idx],
    count,
    rateFromStartPct: Number(((count / Math.max(1, funnelCounts[0])) * 100).toFixed(1)),
    stepConversionPct:
      idx === 0
        ? 100
        : Number(((count / Math.max(1, funnelCounts[idx - 1])) * 100).toFixed(1)),
  }));

  // Comprehensive All-Feature TixFly Analytics Matrix
  const featureMatrix: FeatureAnalyticsRow[] = [
    {
      id: 'ticketing',
      name: isId ? 'Ticketing & Checkout Online' : 'Online Ticketing & Checkout',
      slugPath: '/events',
      category: 'ticketing',
      categoryLabel: isId ? 'Tiket & Akses' : 'Ticketing & Access',
      pageviews: Math.round(46620 * rMul) + (stored.pathCounts['/events'] ?? 0),
      interactiveUsers: Math.round(11240 * rMul) + paidOrdersCount,
      primaryMetricLabel: isId ? 'Tiket Terjual / Aktif' : 'Sold / Active Tickets',
      primaryMetricValue: `${(Math.round(totalSoldTickets * Math.min(1, rMul + 0.15)) + tickets.length).toLocaleString('id-ID')} pax`,
      conversionPct: 8.9,
      deltaPct: 24.6,
      insight: isId
        ? '68% transaksi tiket diselesaikan dari perangkat mobile via QRIS & VA.'
        : '68% of ticket checkouts complete on mobile via QRIS & virtual accounts.',
    },
    {
      id: 'event-world',
      name: isId ? 'Simulator Ekosistem 3D' : '3D Event Ecosystem Simulator',
      slugPath: '/event-world',
      category: 'engagement',
      categoryLabel: isId ? 'Engagement & 3D' : 'Engagement & 3D',
      pageviews: Math.round(21450 * rMul) + (stored.pathCounts['/event-world'] ?? 0),
      interactiveUsers: Math.round(14820 * rMul),
      primaryMetricLabel: isId ? 'Rata-rata Durasi Eksplorasi' : 'Avg. 3D Exploration Time',
      primaryMetricValue: '5m 12s',
      conversionPct: 7.6,
      deltaPct: 41.2,
      insight: isId
        ? 'Pengunjung yang membuka Report Summary di 3D 3,2x lebih mungkin membuat event.'
        : 'Visitors opening the 3D Report Summary convert to Create Event 3.2x more often.',
    },
    {
      id: 'seatmap',
      name: 'TixFly Seatmap (2D & 3D POV)',
      slugPath: '/products/tixfly-seatmap',
      category: 'ticketing',
      categoryLabel: isId ? 'Tiket & Akses' : 'Ticketing & Access',
      pageviews: Math.round(11880 * rMul) + (stored.pathCounts['/products/tixfly-seatmap'] ?? 0),
      interactiveUsers: Math.round(8190 * rMul),
      primaryMetricLabel: isId ? 'Preview Kursi 3D POV' : '3D Seat POV Previews',
      primaryMetricValue: `${Math.round(19400 * rMul).toLocaleString('id-ID')} views`,
      conversionPct: 7.4,
      deltaPct: 19.8,
      insight: isId
        ? 'Preview pandangan panggung meningkatkan pemilihan kursi VIP & Kategori 1 sebesar +28%.'
        : 'Stage-view seat previews lift VIP & Category 1 seat selection by +28%.',
    },
    {
      id: 'posfly',
      name: 'POSFly (Cashless Tenant POS)',
      slugPath: '/products/posfly',
      category: 'commerce',
      categoryLabel: isId ? 'POS & Cashless' : 'Commerce & POS',
      pageviews: Math.round(12940 * rMul) + (stored.pathCounts['/products/posfly'] ?? 0),
      interactiveUsers: Math.round(7420 * rMul),
      primaryMetricLabel: isId ? 'Simulasi Omzet Tenant POS' : 'Simulated Tenant POS GMV',
      primaryMetricValue: `Rp ${(Math.round(247 * Math.max(0.2, rMul) * 10) / 10).toLocaleString('id-ID')} jt`,
      conversionPct: 6.8,
      deltaPct: 31.4,
      insight: isId
        ? 'Kategori Minuman Dingin & Kopi mendominasi 38% total transaksi POS di venue.'
        : 'Cold Drinks & Coffee lead at 38% of total venue POS transactions.',
    },
    {
      id: 'close-loop',
      name: 'TixFly Close-Loop (Ticket e-Wallet)',
      slugPath: '/products/tixfly-close-loop',
      category: 'commerce',
      categoryLabel: isId ? 'POS & Cashless' : 'Commerce & POS',
      pageviews: Math.round(10620 * rMul) + (stored.pathCounts['/products/tixfly-close-loop'] ?? 0),
      interactiveUsers: Math.round(6310 * rMul),
      primaryMetricLabel: isId ? 'Adopsi Top-up Offline' : 'Offline Top-up Adoption',
      primaryMetricValue: '84.5% NFC/QR',
      conversionPct: 6.9,
      deltaPct: 27.1,
      insight: isId
        ? 'Paling banyak dicari oleh EO festival outdoor & area pantai/pegunungan.'
        : 'Highest demand from outdoor music, beach, and mountain festival organizers.',
    },
    {
      id: 'anti-forgery',
      name: 'Anti-Forgery ID & QR Multi-Gate',
      slugPath: '/products/tixfly-anti-forgery-id',
      category: 'ticketing',
      categoryLabel: isId ? 'Tiket & Akses' : 'Ticketing & Access',
      pageviews: Math.round(8140 * rMul) + (stored.pathCounts['/products/tixfly-anti-forgery-id'] ?? 0),
      interactiveUsers: Math.round(4920 * rMul),
      primaryMetricLabel: isId ? 'Kecepatan Validasi Gate' : 'Gate Scan Velocity',
      primaryMetricValue: '1.8s / pax',
      conversionPct: 5.7,
      deltaPct: 16.4,
      insight: isId
        ? 'Traffic naik signifikan dari pencarian solusi anti-calo & tiket duplikat.'
        : 'Strong search inflow from organizers seeking anti-scalping & duplicate protection.',
    },
    {
      id: 'gamification',
      name: 'TixFly Gamification & Sponsor',
      slugPath: '/products/tixfly-gamification',
      category: 'engagement',
      categoryLabel: isId ? 'Engagement & 3D' : 'Engagement & 3D',
      pageviews: Math.round(8910 * rMul) + (stored.pathCounts['/products/tixfly-gamification'] ?? 0),
      interactiveUsers: Math.round(6080 * rMul),
      primaryMetricLabel: isId ? 'Kenaikan Kunjungan Sponsor' : 'Sponsor Booth Uplift',
      primaryMetricValue: '+185% visits',
      conversionPct: 5.9,
      deltaPct: 22.9,
      insight: isId
        ? 'Brand activation & festival mencari fitur Spin Wheel dan poin quest sponsor.'
        : 'Brand activations & festivals drive high engagement on Spin Wheel & quest demos.',
    },
    {
      id: 'photo-tagging',
      name: 'TixFly AI Photo Tagging',
      slugPath: '/products/tixfly-photo-tagging',
      category: 'engagement',
      categoryLabel: isId ? 'Engagement & 3D' : 'Engagement & 3D',
      pageviews: Math.round(9440 * rMul) + (stored.pathCounts['/products/tixfly-photo-tagging'] ?? 0),
      interactiveUsers: Math.round(6840 * rMul),
      primaryMetricLabel: isId ? 'Demo Pencocokan Wajah AI' : 'AI Face-Match Demo Runs',
      primaryMetricValue: `${Math.round(5280 * rMul).toLocaleString('id-ID')} scans`,
      conversionPct: 6.1,
      deltaPct: 35.8,
      insight: isId
        ? 'Demo live foto selfie memiliki tingkat share organik tertinggi ke media sosial.'
        : 'Live selfie-match demo drives the highest organic social referral traffic.',
    },
    {
      id: 'sport-mode',
      name: 'TixFly Sport Mode (Race Pack & Bag)',
      slugPath: '/products/tixfly-sport-mode',
      category: 'ticketing',
      categoryLabel: isId ? 'Tiket & Akses' : 'Ticketing & Access',
      pageviews: Math.round(7520 * rMul) + (stored.pathCounts['/products/tixfly-sport-mode'] ?? 0),
      interactiveUsers: Math.round(4410 * rMul),
      primaryMetricLabel: isId ? 'Klaim Race Pack & Bib' : 'Race Pack & Bib Flow',
      primaryMetricValue: '<30s pickup',
      conversionPct: 6.3,
      deltaPct: 29.5,
      insight: isId
        ? 'Lonjakan kunjungan terjadi setiap kuartal jelang musim marathon & fun run.'
        : 'Traffic peaks ahead of seasonal 5K/10K/Half-Marathon organizer launches.',
    },
    {
      id: 'handover',
      name: 'TixFly Handover (Ticket Transfer)',
      slugPath: '/products/tixfly-handover',
      category: 'ticketing',
      categoryLabel: isId ? 'Tiket & Akses' : 'Ticketing & Access',
      pageviews: Math.round(6180 * rMul) + (stored.pathCounts['/products/tixfly-handover'] ?? 0),
      interactiveUsers: Math.round(3290 * rMul),
      primaryMetricLabel: isId ? 'Rasio Transfer Resmi' : 'Verified Transfer Rate',
      primaryMetricValue: '99.4% safe',
      conversionPct: 5.2,
      deltaPct: 14.1,
      insight: isId
        ? 'Sering dilihat bersamaan dengan halaman Anti-Forgery ID oleh EO konser besar.'
        : 'Frequently co-viewed with Anti-Forgery ID by large-scale concert promoters.',
    },
    {
      id: 'ticket-builder',
      name: isId ? 'Ticket Artwork & Barcode Builder' : 'Ticket Artwork & Barcode Builder',
      slugPath: '/ticket-builder',
      category: 'content',
      categoryLabel: isId ? 'Konten & Tools' : 'Web & Tools',
      pageviews: Math.round(7850 * rMul) + (stored.pathCounts['/ticket-builder'] ?? 0),
      interactiveUsers: Math.round(5120 * rMul),
      primaryMetricLabel: isId ? 'Desain Tiket Diunduh' : 'Ticket Templates Exported',
      primaryMetricValue: `${Math.round(3140 * rMul).toLocaleString('id-ID')} ZIP`,
      conversionPct: 8.1,
      deltaPct: 18.7,
      insight: isId
        ? 'Tool gratis ini menjadi pintu masuk organik favorit bagi EO komunitas & kampus.'
        : 'High-intent free utility driving recurring organic visits from community EOs.',
    },
    {
      id: 'cms-content',
      name: isId ? 'Blog, Studi Kasus & Branding Web' : 'Blog, Case Studies & Web CMS',
      slugPath: '/case-studies',
      category: 'content',
      categoryLabel: isId ? 'Konten & Tools' : 'Web & Tools',
      pageviews:
        Math.round(17690 * rMul) +
        (stored.pathCounts['/case-studies'] ?? 0) +
        (stored.pathCounts['/blog'] ?? 0),
      interactiveUsers: Math.round(10890 * rMul),
      primaryMetricLabel: isId ? 'CTR ke Buat Event' : 'CTR to Create Event',
      primaryMetricValue: '4.6% CTR',
      conversionPct: 4.6,
      deltaPct: 12.3,
      insight: isId
        ? 'Studi kasus Jakarta Music Festival & Running Festival menyumbang 62% klik CTA.'
        : 'Jakarta Music & Running Festival case studies drive 62% of editorial CTA clicks.',
    },
  ];

  // Combine REAL tracked visits from this browser session with realistic recent web visitor logs
  const now = Date.now();
  const sampleRecent: TrackedVisitRecord[] = [
    {
      id: 'rec-1',
      path: '/event-world',
      title: '3D Event Ecosystem Simulator',
      timestamp: now - 45_000,
      device: 'Desktop',
      source: 'Organic Search',
      city: 'Jakarta',
      durationSec: 284,
    },
    {
      id: 'rec-2',
      path: '/products/posfly',
      title: 'Product — POSFly Cashless',
      timestamp: now - 115_000,
      device: 'Mobile',
      source: 'Social Media',
      city: 'Tangerang / BSD',
      durationSec: 176,
    },
    {
      id: 'rec-3',
      path: '/events',
      title: 'Explore Events Catalog',
      timestamp: now - 190_000,
      device: 'Mobile',
      source: 'WhatsApp Share',
      city: 'Bandung',
      durationSec: 215,
    },
    {
      id: 'rec-4',
      path: '/products/tixfly-seatmap',
      title: 'Product — TixFly Seatmap 3D',
      timestamp: now - 310_000,
      device: 'Desktop',
      source: 'Direct',
      city: 'Surabaya',
      durationSec: 248,
    },
    {
      id: 'rec-5',
      path: '/products/tixfly-photo-tagging',
      title: 'Product — AI Photo Tagging',
      timestamp: now - 440_000,
      device: 'Mobile',
      source: 'Social Media',
      city: 'Denpasar / Bali',
      durationSec: 192,
    },
    {
      id: 'rec-6',
      path: '/ticket-builder',
      title: 'Ticket Artwork & Barcode Builder',
      timestamp: now - 590_000,
      device: 'Desktop',
      source: 'Organic Search',
      city: 'Yogyakarta',
      durationSec: 304,
    },
  ];

  const recentVisits = [...stored.visits.slice(0, 6), ...sampleRecent].slice(0, 10);

  return {
    activeVisitorsNow: Math.max(1, 38 + Math.min(14, liveTrackedTotal) + (scope === 'all' ? 0 : -14)),
    uniqueVisitors,
    visitorsDeltaPct: range === '24h' ? 14.2 : range === '7d' ? 18.6 : range === '30d' ? 26.4 : 38.1,
    totalPageviews,
    pageviewsDeltaPct: range === '24h' ? 16.8 : range === '7d' ? 21.3 : range === '30d' ? 29.7 : 42.5,
    pagesPerSession,
    avgSessionDurationSec,
    bounceRatePct,
    bounceDeltaPct: -4.2,
    conversionRatePct,
    totalConversions,
    liveSessionPageviews: liveTrackedTotal,
    series,
    sources,
    devices,
    cities,
    topPages,
    funnel,
    featureMatrix,
    recentVisits,
  };
}
