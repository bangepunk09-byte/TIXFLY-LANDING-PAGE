import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  MapPin,
  Search,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { AnimatedNumber } from './AnimatedNumber';
import {
  buildWebAnalyticsSnapshot,
  formatDuration,
  type AnalyticsRange,
  type AnalyticsScope,
  type FeatureAnalyticsCategory,
  type TopPageRow,
} from '../data/webAnalytics';
import { useLanguage } from '../lib/i18n';

const RANGE_OPTIONS: Array<{ id: AnalyticsRange; en: string; idLabel: string }> = [
  { id: '24h', en: '24H', idLabel: '24 Jam' },
  { id: '7d', en: '7D', idLabel: '7 Hari' },
  { id: '30d', en: '30D', idLabel: '30 Hari' },
  { id: '90d', en: '90D', idLabel: '90 Hari' },
];

const SCOPE_OPTIONS: Array<{ id: AnalyticsScope; en: string; idLabel: string }> = [
  { id: 'all', en: 'All Traffic', idLabel: 'Semua Trafik' },
  { id: 'public', en: 'Public Web', idLabel: 'Web Publik' },
  { id: 'ticketing', en: 'Ticketing', idLabel: 'Ticketing' },
  { id: 'features', en: 'TixFly Features', idLabel: 'Fitur TixFly' },
];

const FEATURE_CAT_OPTIONS: Array<{
  id: FeatureAnalyticsCategory;
  en: string;
  idLabel: string;
}> = [
  { id: 'all', en: 'All Features', idLabel: 'Semua Fitur' },
  { id: 'ticketing', en: 'Ticketing & Access', idLabel: 'Tiket & Akses' },
  { id: 'commerce', en: 'Commerce & POS', idLabel: 'POS & Cashless' },
  { id: 'engagement', en: 'Engagement & 3D', idLabel: 'Engagement & 3D' },
  { id: 'content', en: 'Web & Tools', idLabel: 'Konten & Tools' },
];

function formatRelativeTime(ts: number, isId: boolean): string {
  const diffSec = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return isId ? `${diffSec} dtk lalu` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isId ? `${diffMin} mnt lalu` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return isId ? `${diffHr} jam lalu` : `${diffHr}h ago`;
}

export function CmsWebAnalyticsPanel() {
  const { isId } = useLanguage();
  const langId: 'en' | 'id' = isId ? 'id' : 'en';

  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [scope, setScope] = useState<AnalyticsScope>('all');
  const [chartMode, setChartMode] = useState<'traffic' | 'conversions'>('traffic');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [pageSearch, setPageSearch] = useState('');
  const [pageSort, setPageSort] = useState<'pageviews' | 'uniqueVisitors' | 'avgTimeSec' | 'conversionPct'>('pageviews');
  const [featureCat, setFeatureCat] = useState<FeatureAnalyticsCategory>('all');
  const [featureSearch, setFeatureSearch] = useState('');
  const [selectedFeatureId, setSelectedFeatureId] = useState<string>('ticketing');
  const [refreshTick, setRefreshTick] = useState(0);

  // Sync live whenever a route pageview or order updates in this browser
  useEffect(() => {
    const onUpdate = () => setRefreshTick((t) => t + 1);
    window.addEventListener('tixfly-analytics-update', onUpdate);
    window.addEventListener('storage', onUpdate);
    return () => {
      window.removeEventListener('tixfly-analytics-update', onUpdate);
      window.removeEventListener('storage', onUpdate);
    };
  }, []);

  const snapshot = useMemo(
    () => buildWebAnalyticsSnapshot(range, scope, langId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [range, scope, langId, refreshTick],
  );

  const filteredPages = useMemo<TopPageRow[]>(() => {
    const q = pageSearch.trim().toLowerCase();
    const list = q
      ? snapshot.topPages.filter(
          (p) => p.path.toLowerCase().includes(q) || p.title.toLowerCase().includes(q),
        )
      : snapshot.topPages;
    return [...list].sort((a, b) => b[pageSort] - a[pageSort]);
  }, [snapshot.topPages, pageSearch, pageSort]);

  const filteredFeatures = useMemo(() => {
    const q = featureSearch.trim().toLowerCase();
    return snapshot.featureMatrix.filter((f) => {
      if (featureCat !== 'all' && f.category !== featureCat) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.categoryLabel.toLowerCase().includes(q) ||
        f.insight.toLowerCase().includes(q)
      );
    });
  }, [snapshot.featureMatrix, featureCat, featureSearch]);

  const activeFeature =
    filteredFeatures.find((f) => f.id === selectedFeatureId) ??
    snapshot.featureMatrix.find((f) => f.id === selectedFeatureId) ??
    snapshot.featureMatrix[0];

  // SVG chart geometry
  const chartW = 760;
  const chartH = 220;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const series = snapshot.series;
  const maxPrimary = Math.max(
    1,
    ...series.map((pt) => (chartMode === 'traffic' ? pt.pageviews : pt.conversions)),
  );
  const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW;

  const pointsPrimary = series.map((pt, i) => {
    const val = chartMode === 'traffic' ? pt.pageviews : pt.conversions;
    const x = padL + i * stepX;
    const y = padT + innerH - (val / (maxPrimary * 1.12)) * innerH;
    return { x, y, pt };
  });

  const pointsSecondary = series.map((pt, i) => {
    const x = padL + i * stepX;
    const y = padT + innerH - (pt.visitors / (maxPrimary * 1.12)) * innerH;
    return { x, y, pt };
  });

  const linePathPrimary = pointsPrimary
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPathPrimary = `${linePathPrimary} L ${(padL + innerW).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${padL.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const linePathSecondary = pointsSecondary
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const inspectedIdx = hoveredIdx !== null ? hoveredIdx : series.length - 1;
  const inspectedPoint = series[inspectedIdx] ?? series[0];

  // Device Donut SVG segments
  const donutR = 44;
  const donutCirc = 2 * Math.PI * donutR;
  let donutOffset = 0;
  const donutSegments = snapshot.devices.map((d) => {
    const len = (d.sharePct / 100) * donutCirc;
    const seg = { ...d, dashArray: `${len} ${donutCirc - len}`, dashOffset: -donutOffset };
    donutOffset += len;
    return seg;
  });

  const handleExportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const rows: string[] = [
      ['TixFly Web Analytics Report', `Range: ${range.toUpperCase()}`, `Scope: ${scope}`]
        .map(esc)
        .join(','),
      '',
      ['KPI', 'Value'].map(esc).join(','),
      ['Active Visitors Now', snapshot.activeVisitorsNow].map(esc).join(','),
      ['Unique Website Visitors', snapshot.uniqueVisitors].map(esc).join(','),
      ['Total Pageviews', snapshot.totalPageviews].map(esc).join(','),
      ['Avg Session Duration', formatDuration(snapshot.avgSessionDurationSec)].map(esc).join(','),
      ['Bounce Rate', `${snapshot.bounceRatePct}%`].map(esc).join(','),
      ['Web Conversion Rate', `${snapshot.conversionRatePct}%`].map(esc).join(','),
      '',
      ['Top Page Path', 'Page Title', 'Pageviews', 'Unique Visitors', 'Avg Time', 'Bounce %', 'Conv %']
        .map(esc)
        .join(','),
      ...snapshot.topPages.map((p) =>
        [
          p.path,
          p.title,
          p.pageviews,
          p.uniqueVisitors,
          formatDuration(p.avgTimeSec),
          `${p.bounceRatePct}%`,
          `${p.conversionPct}%`,
        ]
          .map(esc)
          .join(','),
      ),
      '',
      ['TixFly Feature', 'Category', 'Pageviews', 'Interactive Users', 'Primary Metric', 'Conv %', 'Growth %']
        .map(esc)
        .join(','),
      ...snapshot.featureMatrix.map((f) =>
        [
          f.name,
          f.categoryLabel,
          f.pageviews,
          f.interactiveUsers,
          f.primaryMetricValue,
          `${f.conversionPct}%`,
          `+${f.deltaPct}%`,
        ]
          .map(esc)
          .join(','),
      ),
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tixfly-web-analytics-${range}-${scope}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(isId ? 'Laporan Web Analytics berhasil diunduh (CSV).' : 'Web Analytics CSV exported.');
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Visitor Focus Header + Range & Scope Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
            {isId ? 'Analitik Pengunjung Web & Ekosistem TixFly' : 'Website Visitor & TixFly Ecosystem Analytics'}
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            <span>
              {isId
                ? 'Pantau trafik pengunjung web, sumber kunjungan, halaman terpopuler, hingga performa seluruh fitur TixFly.'
                : 'Monitor website visitors, acquisition channels, top pages, and performance across every TixFly feature.'}
            </span>
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-ink tabular-nums">
              {snapshot.liveSessionPageviews}{' '}
              {isId ? 'kunjungan sesi ini tercatat langsung' : 'live visits tracked this session'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Segmented Filter */}
          <div
            className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-surface2/70 p-1"
            role="group"
            aria-label={isId ? 'Filter area trafik' : 'Traffic scope filter'}
          >
            {SCOPE_OPTIONS.map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`relative h-8 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-scope-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-brand"
                    />
                  )}
                  <span className="relative z-10">{isId ? opt.idLabel : opt.en}</span>
                </button>
              );
            })}
          </div>

          {/* Date Range Segmented Filter */}
          <div
            className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-surface2/70 p-1"
            role="group"
            aria-label={isId ? 'Rentang waktu' : 'Date range'}
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`relative h-8 rounded-lg px-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-surface dark:text-black' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-range-pill"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-ink dark:bg-lime"
                    />
                  )}
                  <span className="relative z-10">{isId ? opt.idLabel : opt.en}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Export CSV' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: Primary Website Visitor KPI Strip (5 Core Metrics) */}
      <div className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        {/* KPI 1: Active Visitors Now */}
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-muted">
            {isId ? 'Pengunjung Aktif Saat Ini' : 'Active Visitors Now'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
              <AnimatedNumber value={snapshot.activeVisitorsNow} />
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {isId ? 'Online' : 'Live'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            {isId ? 'Aktif dalam 5 menit terakhir' : 'Active in the last 5 minutes'}
          </p>
        </div>

        {/* KPI 2: Unique Website Visitors */}
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-muted">
            {isId ? 'Pengunjung Unik Web' : 'Unique Web Visitors'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
              <AnimatedNumber value={snapshot.uniqueVisitors} />
            </span>
            <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              +{snapshot.visitorsDeltaPct}%
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {isId ? 'Periode dibanding sebelumnya' : 'vs. previous period'}
          </p>
        </div>

        {/* KPI 3: Total Pageviews */}
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-muted">
            {isId ? 'Total Pageviews' : 'Total Pageviews'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
              <AnimatedNumber value={snapshot.totalPageviews} />
            </span>
            <span className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              +{snapshot.pageviewsDeltaPct}%
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            {snapshot.pagesPerSession} {isId ? 'halaman / sesi' : 'pages / session'}
          </p>
        </div>

        {/* KPI 4: Avg Session & Bounce Rate */}
        <div className="p-4 sm:p-5">
          <p className="text-xs font-semibold text-muted">
            {isId ? 'Rata-rata Durasi & Bounce' : 'Avg. Duration & Bounce'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-ink sm:text-3xl">
              <AnimatedNumber
                value={snapshot.avgSessionDurationSec}
                format={(v) => formatDuration(Math.round(v))}
              />
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            Bounce <strong className="text-ink">{snapshot.bounceRatePct}%</strong>{' '}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              ({snapshot.bounceDeltaPct}%)
            </span>
          </p>
        </div>

        {/* KPI 5: Conversion Rate */}
        <div className="col-span-2 p-4 sm:col-span-1 sm:p-5">
          <p className="text-xs font-semibold text-muted">
            {isId ? 'Konversi Web ke Aksi' : 'Web-to-Action Conversion'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold tabular-nums text-brand dark:text-lime sm:text-3xl">
              <AnimatedNumber
                value={snapshot.conversionRatePct}
                format={(v) => `${v.toFixed(1)}%`}
              />
            </span>
          </div>
          <p className="mt-1.5 text-xs text-muted tabular-nums">
            <strong className="text-ink">
              <AnimatedNumber value={snapshot.totalConversions} />
            </strong>{' '}
            {isId ? 'order & lead EO' : 'orders & EO leads'}
          </p>
        </div>
      </div>

      {/* SECTION 2: Interactive Website Visitor Traffic Trend Chart */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-ink sm:text-base">
              {isId ? 'Tren Kunjungan Website' : 'Website Visitor Traffic Trend'}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {isId
                ? 'Arahkan kursor ke titik grafik untuk melihat rincian pengunjung unik, pageviews, dan konversi.'
                : 'Hover any point on the chart to inspect unique visitors, pageviews, and conversions.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-surface2/70 p-1">
              <button
                type="button"
                onClick={() => setChartMode('traffic')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  chartMode === 'traffic'
                    ? 'bg-brand text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {isId ? 'Pengunjung & Pageviews' : 'Visitors & Pageviews'}
              </button>
              <button
                type="button"
                onClick={() => setChartMode('conversions')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  chartMode === 'conversions'
                    ? 'bg-brand text-white'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {isId ? 'Konversi & Order' : 'Conversions & Orders'}
              </button>
            </div>
          </div>
        </div>

        {/* Live Inspected Point Readout Strip */}
        {inspectedPoint && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 tabular-nums">
              <span className="font-bold text-ink">{inspectedPoint.label}</span>
              <span className="text-muted">
                {isId ? 'Pageviews' : 'Pageviews'}:{' '}
                <strong className="text-brand dark:text-lime">
                  {inspectedPoint.pageviews.toLocaleString('id-ID')}
                </strong>
              </span>
              <span className="text-muted">
                {isId ? 'Pengunjung Unik' : 'Unique Visitors'}:{' '}
                <strong className="text-ink">
                  {inspectedPoint.visitors.toLocaleString('id-ID')}
                </strong>
              </span>
              <span className="text-muted">
                {isId ? 'Konversi' : 'Conversions'}:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {inspectedPoint.conversions.toLocaleString('id-ID')}
                </strong>
              </span>
              <span className="text-muted">
                Bounce: <strong className="text-ink">{inspectedPoint.bounceRatePct}%</strong>
              </span>
            </div>

            <div className="flex items-center gap-4 text-[11px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-3 rounded-xs bg-brand dark:bg-lime" />
                {chartMode === 'traffic'
                  ? isId
                    ? 'Pageviews'
                    : 'Pageviews'
                  : isId
                    ? 'Konversi'
                    : 'Conversions'}
              </span>
              {chartMode === 'traffic' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-3 rounded-xs bg-sky-400" />
                  {isId ? 'Pengunjung Unik' : 'Unique Visitors'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Responsive Interactive SVG Chart */}
        <div className="mt-4 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-[220px] w-full min-w-[520px] select-none"
            role="img"
            aria-label={isId ? 'Grafik tren pengunjung website' : 'Website visitor traffic chart'}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="cmsTrafficGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines + Y axis ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + innerH - t * innerH;
              const tickVal = Math.round(maxPrimary * 1.12 * t);
              const label =
                tickVal >= 1000 ? `${(tickVal / 1000).toFixed(tickVal >= 10000 ? 0 : 1)}k` : String(tickVal);
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    className="stroke-border"
                    strokeDasharray={t === 0 ? undefined : '3 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-muted text-[10px] font-medium tabular-nums"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Area + Primary Line */}
            <path
              d={areaPathPrimary}
              className="text-brand dark:text-lime"
              fill="url(#cmsTrafficGrad)"
            />
            <path
              d={linePathPrimary}
              fill="none"
              className="stroke-brand dark:stroke-lime"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Secondary Line (Unique Visitors when in traffic mode) */}
            {chartMode === 'traffic' && (
              <path
                d={linePathSecondary}
                fill="none"
                className="stroke-sky-400"
                strokeWidth={2}
                strokeDasharray="5 3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Active vertical guide */}
            {pointsPrimary[inspectedIdx] && (
              <line
                x1={pointsPrimary[inspectedIdx].x}
                x2={pointsPrimary[inspectedIdx].x}
                y1={padT}
                y2={padT + innerH}
                className="stroke-border"
                strokeWidth={1.5}
              />
            )}

            {/* Interactive Hover Columns + Data Dots + X-axis Labels */}
            {pointsPrimary.map((p, idx) => {
              const isSelected = idx === inspectedIdx;
              const colW = series.length > 1 ? innerW / series.length : innerW;
              return (
                <g
                  key={p.pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                  className="cursor-pointer"
                >
                  <rect
                    x={p.x - colW / 2}
                    y={padT}
                    width={colW}
                    height={innerH + padB}
                    fill="transparent"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isSelected ? 5 : 3}
                    className="fill-brand stroke-surface dark:fill-lime"
                    strokeWidth={2}
                  />
                  {chartMode === 'traffic' && pointsSecondary[idx] && (
                    <circle
                      cx={pointsSecondary[idx].x}
                      cy={pointsSecondary[idx].y}
                      r={isSelected ? 4.5 : 2.5}
                      className="fill-sky-400 stroke-surface"
                      strokeWidth={1.5}
                    />
                  )}
                  <text
                    x={p.x}
                    y={chartH - 8}
                    textAnchor="middle"
                    className={`text-[10px] tabular-nums ${
                      isSelected ? 'fill-ink font-bold' : 'fill-muted font-medium'
                    }`}
                  >
                    {p.pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* SECTION 3: 3-Column Audience Acquisition, Devices & Geographic Cities */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Traffic Sources / Channels */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-ink">
                  {isId ? 'Sumber Trafik Pengunjung' : 'Visitor Traffic Channels'}
                </h3>
                <p className="text-xs text-muted">
                  {isId ? 'Asal kunjungan & rasio konversi' : 'Acquisition share & conversion rate'}
                </p>
              </div>
              <Globe className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>

            <div className="mt-4 space-y-3.5">
              {snapshot.sources.map((src) => (
                <div key={src.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-ink">{src.label}</span>
                    <span className="shrink-0 font-bold tabular-nums text-ink">
                      {src.visitors.toLocaleString('id-ID')}{' '}
                      <span className="text-muted font-medium">({src.sharePct}%)</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface2">
                    <div
                      className={`h-full rounded-full ${src.barClass}`}
                      style={{ width: `${src.sharePct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-muted tabular-nums">
                    <span>
                      {isId ? 'Durasi' : 'Avg time'}: {formatDuration(src.avgDurationSec)}
                    </span>
                    <span>
                      Conv:{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {src.conversionPct}%
                      </strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Device & Performance Breakdown */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-ink">
                  {isId ? 'Perangkat & Kecepatan Web' : 'Devices & Load Speed'}
                </h3>
                <p className="text-xs text-muted">
                  {isId ? 'Distribusi mobile, desktop & tablet' : 'Mobile, desktop & tablet share'}
                </p>
              </div>
              <Smartphone className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>

            <div className="mt-5 flex items-center justify-center gap-6">
              <svg viewBox="0 0 110 110" className="h-28 w-28 shrink-0">
                <g transform="rotate(-90 55 55)">
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.device}
                      cx={55}
                      cy={55}
                      r={donutR}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={12}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                    />
                  ))}
                </g>
                <text
                  x="55"
                  y="52"
                  textAnchor="middle"
                  className="fill-ink text-base font-extrabold tabular-nums"
                >
                  68%
                </text>
                <text x="55" y="66" textAnchor="middle" className="fill-muted text-[10px] font-semibold">
                  Mobile
                </text>
              </svg>

              <div className="flex-1 space-y-3">
                {snapshot.devices.map((d) => {
                  const Icon =
                    d.device === 'Mobile'
                      ? Smartphone
                      : d.device === 'Desktop'
                        ? Laptop
                        : Tablet;
                  return (
                    <div key={d.device} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                        <div>
                          <p className="font-bold text-ink">{d.device}</p>
                          <p className="text-[11px] text-muted tabular-nums">
                            {d.avgLoadSec}s load · {d.conversionPct}% conv
                          </p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-extrabold text-ink">{d.sharePct}%</p>
                        <p className="text-[11px] text-muted">
                          {d.visitors.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-border pt-3 text-xs text-muted">
            {isId
              ? 'Mayoritas pembeli tiket mengakses via Mobile (68%), sementara EO membuka 3D Simulator & CMS lewat Desktop.'
              : 'Most ticket buyers browse on Mobile (68%), while organizers inspect the 3D Simulator & CMS on Desktop.'}
          </div>
        </div>

        {/* Card 3: Top Visitor Cities */}
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-ink">
                  {isId ? 'Kota Pengunjung Teratas' : 'Top Visitor Cities'}
                </h3>
                <p className="text-xs text-muted">
                  {isId ? 'Lokasi pengunjung & fitur paling diminati' : 'Geographic spread & top feature interest'}
                </p>
              </div>
              <MapPin className="h-4 w-4 text-muted" aria-hidden="true" />
            </div>

            <div className="mt-3 divide-y divide-border/70">
              {snapshot.cities.map((c, idx) => (
                <div key={c.city} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">
                      <span className="mr-1.5 text-muted tabular-nums">{idx + 1}.</span>
                      {c.city}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {c.region} · {c.topInterest}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="font-extrabold text-ink">{c.visitors.toLocaleString('id-ID')}</p>
                    <p className="text-[11px] font-semibold text-brand dark:text-lime">
                      {c.sharePct}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: Top Visited Pages + Live Recent Visitor Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_0.9fr]">
        {/* Left: Top Visited Pages Table */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
            <div>
              <h3 className="text-sm font-extrabold text-ink sm:text-base">
                {isId ? 'Halaman Web Paling Banyak Dikunjungi' : 'Top Visited Website Pages'}
              </h3>
              <p className="text-xs text-muted">
                {isId
                  ? 'Gabungan trafik historis & kunjungan langsung dari browser ini'
                  : 'Combines historical traffic with live pageviews recorded in this browser'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
                <input
                  type="text"
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  placeholder={isId ? 'Cari halaman...' : 'Search page...'}
                  className="h-9 w-[170px] rounded-xl border border-border bg-surface2/50 pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                />
              </label>

              <select
                value={pageSort}
                onChange={(e) => setPageSort(e.target.value as typeof pageSort)}
                aria-label={isId ? 'Urutkan halaman' : 'Sort pages'}
                className="h-9 rounded-xl border border-border bg-surface2/50 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
              >
                <option value="pageviews">{isId ? 'Sort: Pageviews' : 'Sort: Pageviews'}</option>
                <option value="uniqueVisitors">{isId ? 'Sort: Pengunjung' : 'Sort: Visitors'}</option>
                <option value="avgTimeSec">{isId ? 'Sort: Durasi' : 'Sort: Avg Time'}</option>
                <option value="conversionPct">{isId ? 'Sort: Konversi' : 'Sort: Conv %'}</option>
              </select>
            </div>
          </div>

          <div className="mt-2 overflow-x-auto">
            {filteredPages.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                {isId ? 'Tidak ada halaman yang cocok dengan pencarian.' : 'No pages match your search.'}
              </div>
            ) : (
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-bold text-muted">
                    <th className="py-2.5 pr-3">{isId ? 'Halaman' : 'Page'}</th>
                    <th className="px-2.5 py-2.5 text-right">Pageviews</th>
                    <th className="px-2.5 py-2.5 text-right">{isId ? 'Unik' : 'Unique'}</th>
                    <th className="px-2.5 py-2.5 text-right">{isId ? 'Durasi' : 'Avg Time'}</th>
                    <th className="px-2.5 py-2.5 text-right">Bounce</th>
                    <th className="py-2.5 pl-2.5 text-right">Conv</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredPages.slice(0, 10).map((page) => (
                    <tr key={page.path} className="transition-colors hover:bg-surface2/55">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={page.path}
                            className="font-bold text-ink hover:text-brand dark:hover:text-lime"
                          >
                            {page.title}
                          </Link>
                          <ExternalLink className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                          <span>{page.path}</span>
                          {page.liveTrackedHits > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                +{page.liveTrackedHits} {isId ? 'sesi ini' : 'this session'}
                              </span>
                            </>
                          )}
                        </p>
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-extrabold tabular-nums text-ink">
                        {page.pageviews.toLocaleString('id-ID')}
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-muted">
                        {page.uniqueVisitors.toLocaleString('id-ID')}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums text-ink">
                        {formatDuration(page.avgTimeSec)}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums text-muted">
                        {page.bounceRatePct}%
                      </td>
                      <td className="py-2.5 pl-2.5 text-right font-bold tabular-nums text-brand dark:text-lime">
                        {page.conversionPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Recent Live Web Visitor Activity */}
        <div className="flex flex-col rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between border-b border-border pb-3.5">
            <div>
              <h3 className="text-sm font-extrabold text-ink sm:text-base">
                {isId ? 'Aktivitas Pengunjung Terbaru' : 'Recent Visitor Activity'}
              </h3>
              <p className="text-xs text-muted">
                {isId ? 'Log kunjungan halaman terakhir secara real-time' : 'Latest page visit stream in real time'}
              </p>
            </div>
            <Clock className="h-4 w-4 text-muted" aria-hidden="true" />
          </div>

          <div className="mt-2 flex-1 divide-y divide-border/70">
            {snapshot.recentVisits.map((v) => (
              <div key={v.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">
                    {v.title}
                    {v.isCurrentSession && (
                      <span className="ml-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        · {isId ? 'Sesi Anda' : 'Your Session'}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {v.path} · {v.source} · {v.city} · {v.device}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="font-semibold text-ink">{formatRelativeTime(v.timestamp, isId)}</p>
                  <p className="text-[11px] text-muted">{formatDuration(v.durationSec)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION 5: Web Visitor -> TixFly Ecosystem Conversion Funnel */}
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
          <div>
            <h3 className="text-sm font-extrabold text-ink sm:text-base">
              {isId
                ? 'Funnel Konversi Pengunjung Web ke Ekosistem TixFly'
                : 'Web Visitor to TixFly Ecosystem Funnel'}
            </h3>
            <p className="text-xs text-muted">
              {isId
                ? 'Alur perjalanan pengunjung mulai dari membuka web hingga checkout tiket atau aktivasi paket EO'
                : 'End-to-end journey from first website visit through interactive feature demos to completed orders'}
            </p>
          </div>
          <span className="text-xs font-bold tabular-nums text-brand dark:text-lime">
            {isId ? 'Konversi Total' : 'Overall Conversion'}: {snapshot.conversionRatePct}%
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5">
          {snapshot.funnel.map((step, idx) => (
            <div
              key={step.id}
              className="flex flex-col justify-between rounded-xl border border-border/80 bg-surface2/40 p-3.5"
            >
              <div>
                <p className="text-[11px] font-bold text-muted tabular-nums">
                  0{idx + 1}. {step.rateFromStartPct}% {isId ? 'dari total' : 'of total'}
                </p>
                <p className="mt-1 text-xs font-bold leading-snug text-ink">{step.label}</p>
              </div>
              <div className="mt-3">
                <p className="text-xl font-extrabold tabular-nums text-ink">
                  {step.count.toLocaleString('id-ID')}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-brand dark:bg-lime"
                    style={{ width: `${Math.max(6, step.rateFromStartPct)}%` }}
                  />
                </div>
                {idx > 0 && (
                  <p className="mt-1.5 text-[11px] text-muted tabular-nums">
                    {isId ? 'Lolos tahap:' : 'Step pass:'}{' '}
                    <strong className="text-ink">{step.stepConversionPct}%</strong>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 6: Comprehensive All-Feature TixFly Analytics Matrix */}
      <div className="rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h3 className="text-sm font-extrabold text-ink sm:text-base">
              {isId ? 'Analitik Lengkap Seluruh Fitur TixFly' : 'Complete TixFly Feature Analytics'}
            </h3>
            <p className="text-xs text-muted">
              {isId
                ? 'Performa kunjungan, interaksi demo, dan konversi di seluruh 12 fitur & produk TixFly — klik baris untuk lihat insight.'
                : 'Traffic, interactive demo usage, and conversion across all 12 TixFly products & modules — click any row for insight.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted" />
              <input
                type="text"
                value={featureSearch}
                onChange={(e) => setFeatureSearch(e.target.value)}
                placeholder={isId ? 'Cari fitur TixFly...' : 'Search TixFly feature...'}
                className="h-9 w-[180px] rounded-xl border border-border bg-surface2/50 pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
              />
            </label>

            <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-surface2/70 p-1">
              {FEATURE_CAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFeatureCat(opt.id)}
                  className={`h-7 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    featureCat === opt.id
                      ? 'bg-brand text-white'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {isId ? opt.idLabel : opt.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Feature Behavioral Insight Banner (Single Elevation, Hairline Border) */}
        {activeFeature && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface2/55 px-4 py-3 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-ink">
                <span>{activeFeature.name}</span>
                <span aria-hidden="true" className="mx-1.5 text-muted">
                  ·
                </span>
                <span className="text-brand dark:text-lime">{activeFeature.categoryLabel}</span>
              </p>
              <p className="mt-0.5 text-muted">{activeFeature.insight}</p>
            </div>
            <Link
              to={activeFeature.slugPath}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime whitespace-nowrap shrink-0"
            >
              <span>{isId ? 'Buka Halaman Fitur' : 'Open Feature Page'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* High-Density 12-Feature Matrix Table */}
        <div className="mt-3 overflow-x-auto">
          {filteredFeatures.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted">
              {isId ? 'Tidak ada fitur yang sesuai filter.' : 'No features match your filter.'}
            </div>
          ) : (
            <table className="w-full min-w-[740px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] font-bold text-muted">
                  <th className="py-2.5 pr-3">{isId ? 'Fitur / Produk TixFly' : 'TixFly Feature / Product'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Kunjungan Web' : 'Web Views'}</th>
                  <th className="px-3 py-2.5 text-right">{isId ? 'Pengguna Interaktif' : 'Engaged Users'}</th>
                  <th className="px-3 py-2.5">{isId ? 'Metrik Utama Fitur' : 'Key Feature Outcome'}</th>
                  <th className="px-3 py-2.5 text-right">Conv %</th>
                  <th className="py-2.5 pl-3 text-right">{isId ? 'Tren' : 'Growth'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredFeatures.map((feat) => {
                  const selected = activeFeature?.id === feat.id;
                  return (
                    <tr
                      key={feat.id}
                      onClick={() => setSelectedFeatureId(feat.id)}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-soft-purple/70 dark:bg-brand/20' : 'hover:bg-surface2/55'
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <p className="font-bold text-ink">{feat.name}</p>
                        <p className="text-[11px] text-muted">
                          {feat.categoryLabel} · {feat.slugPath}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-extrabold tabular-nums text-ink">
                        {feat.pageviews.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3 text-muted" aria-hidden="true" />
                          {feat.interactiveUsers.toLocaleString('id-ID')}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-bold tabular-nums text-ink">{feat.primaryMetricValue}</p>
                        <p className="text-[11px] text-muted">{feat.primaryMetricLabel}</p>
                      </td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums text-brand dark:text-lime">
                        {feat.conversionPct}%
                      </td>
                      <td className="py-3 pl-3 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        <span className="inline-flex items-center gap-0.5">
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          +{feat.deltaPct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
