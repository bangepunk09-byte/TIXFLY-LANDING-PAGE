import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Compass,
  Grid2x2,
  MapPin,
  Mic2,
  MonitorPlay,
  Music2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trophy,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { INDUSTRIES } from '../data/mockEvents';
import { useCmsData } from '../hooks/useCmsData';
import { localizeDefaultSiteCopy, useLanguage } from '../lib/i18n';
import type { EventCategory, EventItem } from '../types/tixfly';
import { EventCard } from './EventCard';
import { MagneticWrap } from './MagneticWrap';
import { PillDropdown } from './PillDropdown';
import { ScrollReveal } from './ScrollReveal';

const INDUSTRY_ICONS: Record<EventCategory, typeof Music2> = {
  'Music & Concerts': Music2,
  'Arena & Sports': Trophy,
  'Brand Activation': Sparkles,
  'Exhibitions & Expos': Grid2x2,
  'Theme Park & Attractions': Ticket,
  'Hybrid & Virtual Events': MonitorPlay,
  'Conference & Seminars': Building2,
  'Tours & Experiences': Compass,
};

interface LandingSectionsProps {
  events: EventItem[];
}

export function EventIndustriesSection() {
  const navigate = useNavigate();
  const { isId } = useLanguage();
  const [hoveredIndustry, setHoveredIndustry] = useState(INDUSTRIES[0]);

  // Exact staggered 3-row composition matching the visual reference
  const row1 = INDUSTRIES.slice(0, 3);
  const row2 = INDUSTRIES.slice(3, 6);
  const row3 = INDUSTRIES.slice(6, 8);

  const handleSelectIndustry = (name: EventCategory) => {
    navigate(`/events?category=${encodeURIComponent(name)}`);
  };

  return (
    <section className="tixfly-diagonal-bg bg-bg py-12 lg:py-14">
      <div className="mx-auto max-w-[1440px] px-4 text-center sm:px-6 lg:px-10">
        <ScrollReveal>
          <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold tracking-[-0.03em] text-brand">
            {isId ? 'Dibangun untuk Setiap Jenis Event' : 'Built for Every Kind of Event'}
          </h2>
          <p className="mx-auto mt-2.5 max-w-2xl text-base text-muted sm:text-lg">
            {isId
              ? 'Mulai dari konser hingga konferensi — lihat bagaimana penyelenggara seperti Anda memanfaatkan TixFly.'
              : 'From concerts to conferences — see how organizers like you put TixFly to work.'}
          </p>
        </ScrollReveal>

        {/* Expressive interactive button cluster matching reference */}
        <ScrollReveal delay={0.08} className="mt-7 flex flex-col items-center gap-3">
          {[row1, row2, row3].map((row, rowIdx) => (
            <div
              key={rowIdx}
              className="flex flex-wrap items-center justify-center gap-3"
            >
              {row.map((ind) => {
                const Icon = INDUSTRY_ICONS[ind.name] ?? Grid2x2;
                const isActive = hoveredIndustry.id === ind.id;
                return (
                  <button
                    key={ind.id}
                    type="button"
                    onMouseEnter={() => setHoveredIndustry(ind)}
                    onFocus={() => setHoveredIndustry(ind)}
                    onClick={() => handleSelectIndustry(ind.name)}
                    className={`inline-flex h-12 items-center gap-2.5 rounded-full px-6 text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 active:scale-[0.98] ${
                      isActive
                        ? 'bg-deep-purple text-white shadow-[0_12px_26px_-10px_rgba(81,62,221,0.65)] -translate-y-0.5'
                        : 'bg-brand text-white/95 hover:bg-deep-purple'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-lime" aria-hidden="true" />
                    <span>{ind.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </ScrollReveal>

        {/* Active category insight bar */}
        <ScrollReveal delay={0.14}>
          <div className="tixfly-card mx-auto mt-6 max-w-2xl px-6 py-4 text-left sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <p className="text-sm font-bold text-ink">{hoveredIndustry.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {hoveredIndustry.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectIndustry(hoveredIndustry.name)}
              className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-full border border-brand/30 bg-soft-purple px-4 text-xs font-bold text-brand dark:text-white whitespace-nowrap shrink-0 transition-colors hover:bg-brand hover:text-white sm:mt-0"
            >
              <span>{isId ? 'Lihat Event' : 'Browse Events'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

type PreviewTab = 'all' | 'upcoming' | 'ongoing' | 'popular';

export function EventCatalogPreview({ events }: LandingSectionsProps) {
  const { isId } = useLanguage();
  const [activeTab, setActiveTab] = useState<PreviewTab>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('all');

  const cities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city))).sort(),
    [events],
  );

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    let list = events.filter((e) => e.status !== 'completed');

    if (activeTab === 'upcoming') {
      list = list.filter((e) => e.status === 'upcoming');
    } else if (activeTab === 'ongoing') {
      list = list.filter((e) => e.status === 'ongoing');
    } else if (activeTab === 'popular') {
      list = [...list].sort((a, b) => b.popularityScore - a.popularityScore);
    }

    if (categoryFilter !== 'all') {
      list = list.filter((e) => e.category === categoryFilter);
    }
    if (locationFilter !== 'all') {
      list = list.filter((e) => e.city === locationFilter);
    }
    if (dateFilter !== 'all') {
      list = list.filter((e) => e.date.startsWith(dateFilter));
    }
    if (query) {
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(query) ||
          e.venue.toLowerCase().includes(query) ||
          e.city.toLowerCase().includes(query) ||
          e.category.toLowerCase().includes(query),
      );
    }

    return list.slice(0, 6);
  }, [events, activeTab, search, categoryFilter, locationFilter, dateFilter]);

  const resetFilters = () => {
    setActiveTab('all');
    setSearch('');
    setCategoryFilter('all');
    setLocationFilter('all');
    setDateFilter('all');
  };

  return (
    <section
      id="event-catalog"
      className="scroll-mt-[75px] border-t border-border bg-surface2/55 py-12 lg:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <ScrollReveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold tracking-[-0.03em] text-ink">
              {isId ? 'Temukan Event Seru Terkini' : "Discover What's Happening"}
            </h2>
            <p className="mt-3 text-base text-muted sm:text-lg">
              {isId
                ? 'Cari pengalaman berikutnya. Jelajahi event dan dapatkan tiket Anda bersama TixFly.'
                : 'Find your next experience. Explore events and get your tickets with TixFly.'}
            </p>
          </div>

          {/* Interactive segmented tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface p-1.5 shadow-xs">
            {(
              [
                { id: 'all', label: isId ? 'Semua Event' : 'All Events' },
                { id: 'upcoming', label: isId ? 'Mendatang' : 'Upcoming' },
                { id: 'ongoing', label: isId ? 'Berlangsung' : 'Ongoing' },
                { id: 'popular', label: isId ? 'Populer' : 'Popular' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-9 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="home-catalog-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {/* Pill-standardized filter bar */}
        <ScrollReveal delay={0.07}>
          <div className="mt-6 grid gap-2.5 rounded-[28px] border border-border bg-surface p-2.5 shadow-[var(--shadow-card)] md:grid-cols-[1.6fr_1fr_0.9fr_0.9fr] lg:rounded-full">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-4 h-4 w-4 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isId ? 'Cari konser, lari, venue...' : 'Search concerts, runs, venues...'}
                className="h-11 w-full rounded-full bg-surface2 pl-10 pr-4 text-sm text-ink placeholder:text-muted transition-colors focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </label>

            <PillDropdown
              value={categoryFilter}
              onChange={setCategoryFilter}
              ariaLabel={isId ? 'Filter kategori' : 'Filter by category'}
              icon={<SlidersHorizontal className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Kategori' : 'All Categories' },
                ...INDUSTRIES.map((ind) => ({ value: ind.name, label: ind.name })),
              ]}
            />

            <PillDropdown
              value={locationFilter}
              onChange={setLocationFilter}
              ariaLabel={isId ? 'Filter kota' : 'Filter by location'}
              icon={<MapPin className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Kota' : 'All Cities' },
                ...cities.map((city) => ({ value: city, label: city })),
              ]}
            />

            <PillDropdown
              value={dateFilter}
              onChange={setDateFilter}
              ariaLabel={isId ? 'Filter bulan' : 'Filter by month'}
              align="right"
              icon={<CalendarDays className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Tanggal' : 'Any Date' },
                { value: '2026-12', label: isId ? 'Des 2026' : 'Dec 2026' },
                { value: '2027-01', label: 'Jan 2027' },
                { value: '2027-02', label: 'Feb 2027' },
                { value: '2027-03', label: 'Mar 2027' },
                { value: '2027-04', label: 'Apr 2027' },
              ]}
            />
          </div>
        </ScrollReveal>

        {/* Event card grid */}
        {filteredEvents.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event, idx) => (
              <ScrollReveal key={event.id} delay={Math.min(idx * 0.06, 0.24)} className="h-full">
                <EventCard event={event} />
              </ScrollReveal>
            ))}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center justify-center rounded-[20px] border border-border bg-surface px-6 py-16 text-center">
            <Mic2 className="h-8 w-8 text-brand/60" />
            <p className="mt-4 text-lg font-bold text-ink">
              {isId ? 'Tidak ada event yang cocok' : 'No matching events found'}
            </p>
            <p className="mt-1 text-sm text-muted">
              {isId
                ? 'Coba ubah kata kunci pencarian, kota, atau filter tanggal.'
                : 'Try widening your search keyword, city, or date filter.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 h-10 rounded-full bg-brand px-5 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              {isId ? 'Reset Filter' : 'Reset Filters'}
            </button>
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <MagneticWrap>
            <Link
              to="/events"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-brand bg-surface px-7 text-sm font-bold text-brand dark:text-white transition-all duration-200 hover:bg-brand hover:text-white"
            >
              <span>{isId ? 'Jelajahi Semua Event' : 'Explore All Events'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </MagneticWrap>
        </div>
      </div>
    </section>
  );
}

const HOW_IT_WORKS_STEPS = [
  {
    number: '01.',
    title: 'Build Your Event Requirements',
    description:
      'Pick your event category, enter schedule details, and get tailored modular product recommendations automatically.',
  },
  {
    number: '02.',
    title: 'Configure Tickets, Payments & Banks',
    description:
      'Set ticket tiers, quotas, and pick your preferred banks, QRIS, e-wallets, or custom payment channels upfront.',
  },
  {
    number: '03.',
    title: 'Send Request to TixFly',
    description:
      'Submit your tailored requirement via Send Request — TixFly provisions your ticketing site, payment gateways, and modules.',
  },
  {
    number: '04.',
    title: 'Analyze Habits in 1 Database',
    description:
      'Track ticket sales, POS transactions, and Gamification scores in one Customer Database for smarter future events.',
  },
];

export function HowItWorksSection() {
  const { isId } = useLanguage();
  const steps = isId
    ? [
        {
          number: '01.',
          title: 'Susun Requirement Event',
          description:
            'Pilih kategori event, jadwal, dan dapatkan rekomendasi modul produk operasional yang paling pas secara otomatis.',
        },
        {
          number: '02.',
          title: 'Atur Tiket, Pembayaran & Bank',
          description:
            'Tentukan kategori tiket, kuota, serta pilih bank, QRIS, e-wallet, dan kanal pembayaran custom sejak awal.',
        },
        {
          number: '03.',
          title: 'Kirim Request ke Sistem',
          description:
            'Klik Send Request dengan seluruh kebutuhan yang sudah disusun — sistem TixFly langsung menyiapkan produk & modul Anda.',
        },
        {
          number: '04.',
          title: 'Pantau 1 Database Pelanggan',
          description:
            'Data tiket, POS, dan gamifikasi menyatu dalam 1 database untuk membaca habit audiens demi event berikutnya.',
        },
      ]
    : HOW_IT_WORKS_STEPS;

  return (
    <section className="border-t border-border bg-surface py-14 lg:py-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <ScrollReveal className="max-w-2xl">
          <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
            {isId
              ? 'Semua yang Dibutuhkan untuk Mewujudkan Event Anda.'
              : 'Everything You Need to Bring Your Event to Life.'}
          </h2>
          <p className="mt-3 text-base text-muted sm:text-lg">
            {isId
              ? 'Mulai dari tiket inti wajib dan aktifkan alur operasional tambahan hanya saat dibutuhkan.'
              : 'Start with mandatory core ticketing and activate extra workflows only when your event demands them.'}
          </p>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, idx) => (
            <ScrollReveal key={step.number} delay={idx * 0.08} className="h-full">
              <div className="tixfly-card flex h-full flex-col p-6">
                <span className="text-2xl font-extrabold text-brand tabular-nums dark:text-lime">
                  {step.number}
                </span>
                <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  {step.description}
                </p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function OrganizerCtaSection() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const copy = localizeDefaultSiteCopy(cms.siteCopy, isId);
  const bgImage = cms.siteCopy.ctaBannerImage;

  return (
    <section className="bg-surface pb-6 pt-4 lg:pb-8">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <ScrollReveal direction="scale">
          <div className="tixfly-spotlight relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand px-8 py-14 text-white shadow-[0_28px_60px_-24px_rgba(81,62,221,0.55)] sm:px-12 lg:flex lg:items-center lg:justify-between lg:px-16 lg:py-20">
            {bgImage && (
              <>
                <img
                  src={bgImage}
                  alt=""
                  referrerPolicy="no-referrer"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#171236]/92 via-deep-purple/78 to-brand/68"
                  aria-hidden="true"
                />
              </>
            )}

            <div className="relative z-10 max-w-3xl">
              <h2 className="whitespace-pre-line text-[clamp(1.9rem,3.6vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
                {copy.ctaHeadline}
              </h2>
              <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-white/85 sm:text-lg">
                {copy.ctaDescription}
              </p>
            </div>

            <div className="relative z-10 mt-8 shrink-0 lg:mt-0">
              <MagneticWrap>
                <Link
                  to="/create-event"
                  className="inline-flex h-13 items-center gap-2 rounded-full bg-lime px-8 text-sm font-extrabold text-black shadow-lg transition-all duration-200 hover:bg-white active:scale-[0.98]"
                >
                  <span>{copy.ctaButtonLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </MagneticWrap>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

export function EventWorldBannerSection() {
  const { isId } = useLanguage();

  return (
    <section
      aria-label={isId ? 'TixFly 3D Event World Game' : 'TixFly 3D Event World Game'}
      className="bg-surface pb-20 pt-4 lg:pb-24"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <ScrollReveal direction="scale">
          <Link
            to="/event-world"
            className="tixfly-spotlight group relative block overflow-hidden rounded-[28px] border border-brand/25 bg-[#1B153D] px-8 py-12 text-white shadow-[0_24px_56px_-22px_rgba(23,18,54,0.52)] transition-transform duration-300 hover:-translate-y-1 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-16 lg:py-16"
          >
            <img
              src="/assets/aistudio/image_f946d9d5.png"
              alt={isId ? 'Pratinjau dunia LEGO 3D TixFly Event World' : 'TixFly 3D LEGO Event World diorama preview'}
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#120D2B]/94 via-[#1D154B]/82 to-[#1D154B]/38"
            />

            <div className="relative z-10 max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-lime">
                {isId
                  ? 'Simulator Event 3D Interaktif · Preview Venue Live'
                  : 'Interactive 3D Event Simulator · Live Venue Preview'}
              </p>
              <h2 className="mt-2.5 text-[clamp(1.75rem,3.1vw,2.65rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
                {isId
                  ? 'Lihat Seluruh Ekosistem Eventmu Berjalan Live di 3D.'
                  : 'See Your Entire Event Ecosystem Run Live in 3D.'}
              </h2>
              <p className="mt-3.5 text-sm leading-relaxed text-white/85 sm:text-base">
                {isId
                  ? 'Pilih jenis event dan venue, pantau langsung alur gate, POS, hingga pergerakan audiens secara real-time, lalu cek proyeksi GMV, habit belanja pengunjung, dan performa tenant sebelum hari-H.'
                  : 'Pick your event type and venue, watch ticketing, gates, POS, and crowd flow work together in real time, and preview projected GMV, audience spending habits, and top tenant performance before event day.'}
              </p>
            </div>

            <div className="relative z-10 mt-7 shrink-0 lg:mt-0">
              <span className="inline-flex h-13 items-center gap-2.5 rounded-full bg-lime px-8 text-sm font-extrabold text-black shadow-lg transition-colors duration-200 group-hover:bg-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{isId ? 'Coba Simulator 3D' : 'Try 3D Simulator'}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </div>
          </Link>
        </ScrollReveal>
      </div>
    </section>
  );
}
