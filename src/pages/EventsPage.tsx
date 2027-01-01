import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  QrCode,
  RotateCcw,
  Search,
  Tag,
  Ticket,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { EventCard } from '../components/EventCard';
import { useEventPurchaseModal } from '../components/EventPurchaseModal';
import { PillDropdown } from '../components/PillDropdown';
import { ScrollReveal } from '../components/ScrollReveal';
import { preloadImages } from '../components/SmoothImage';
import { INDUSTRIES } from '../data/mockEvents';
import { formatIDR } from '../data/pricingConfig';
import { loadEvents, loadTickets } from '../data/storage';
import { useLanguage } from '../lib/i18n';
import type { EventStatus } from '../types/tixfly';

type SortOption = 'popular' | 'upcoming' | 'price-asc' | 'newest';
type PriceRange = 'all' | 'under-200k' | '200k-400k' | 'above-400k';

export function EventsPage() {
  const { isId } = useLanguage();
  const { openEventPurchaseModal } = useEventPurchaseModal();
  const [searchParams, setSearchParams] = useSearchParams();
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    const onUpdated = () => setRefreshVersion((v) => v + 1);
    window.addEventListener('tixfly-provisioned', onUpdated);
    return () => window.removeEventListener('tixfly-provisioned', onUpdated);
  }, []);

  const events = useMemo(() => {
    void refreshVersion;
    return loadEvents();
  }, [refreshVersion]);
  const myTickets = useMemo(() => {
    void refreshVersion;
    return loadTickets();
  }, [refreshVersion]);

  const initialCategory = searchParams.get('category') || 'all';
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(initialCategory);
  const [city, setCity] = useState('all');
  const [month, setMonth] = useState('all');
  const [status, setStatus] = useState<'all' | EventStatus>('all');
  const [priceRange, setPriceRange] = useState<PriceRange>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerDir, setBannerDir] = useState<1 | -1>(1);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [ticketsDrawerOpen, setTicketsDrawerOpen] = useState(false);

  const featuredBanners = useMemo(() => {
    const liveWithPhoto = events
      .filter(
        (e) =>
          (e.status === 'upcoming' || e.status === 'ongoing') &&
          Boolean(e.coverImage) &&
          e.posterTheme !== 'comedy',
      )
      .sort((a, b) => b.popularityScore - a.popularityScore);
    if (liveWithPhoto.length > 0) return liveWithPhoto.slice(0, 4);
    return events.slice(0, 4);
  }, [events]);

  const activeBanner =
    featuredBanners[bannerIdx % Math.max(1, featuredBanners.length)] ?? events[0];

  // Preload all featured banner images immediately so every transition is zero-flicker
  useEffect(() => {
    preloadImages(
      featuredBanners
        .map((b) => b.coverImage)
        .filter((src): src is string => Boolean(src)),
    );
  }, [featuredBanners]);

  useEffect(() => {
    if (bannerPaused || featuredBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerDir(1);
      setBannerIdx((prev) => (prev + 1) % featuredBanners.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [bannerPaused, featuredBanners.length]);

  const goPrevBanner = () => {
    setBannerDir(-1);
    setBannerIdx((prev) => (prev - 1 + featuredBanners.length) % featuredBanners.length);
  };

  const goNextBanner = () => {
    setBannerDir(1);
    setBannerIdx((prev) => (prev + 1) % featuredBanners.length);
  };

  const goToBanner = (idx: number) => {
    if (idx === bannerIdx) return;
    setBannerDir(idx > bannerIdx ? 1 : -1);
    setBannerIdx(idx);
  };

  const cities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city))).sort(),
    [events],
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: events.length };
    for (const ev of events) {
      map[ev.category] = (map[ev.category] ?? 0) + 1;
    }
    return map;
  }, [events]);

  useEffect(() => {
    if (!ticketsDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTicketsDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ticketsDrawerOpen]);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory === 'all') {
      nextParams.delete('category');
    } else {
      nextParams.set('category', nextCategory);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const resetAll = () => {
    setSearch('');
    setCategory('all');
    setCity('all');
    setMonth('all');
    setStatus('all');
    setPriceRange('all');
    setSortBy('popular');
    setSearchParams({}, { replace: true });
  };

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();

    const matches = events.filter((event) => {
      if (category !== 'all' && event.category !== category) return false;
      if (city !== 'all' && event.city !== city) return false;
      if (month !== 'all' && !event.date.startsWith(month)) return false;
      if (status !== 'all' && event.status !== status) return false;

      if (priceRange === 'under-200k' && event.startingPrice >= 200_000) return false;
      if (
        priceRange === '200k-400k' &&
        (event.startingPrice < 200_000 || event.startingPrice > 400_000)
      ) {
        return false;
      }
      if (priceRange === 'above-400k' && event.startingPrice <= 400_000) return false;

      if (query) {
        const haystack =
          `${event.title} ${event.venue} ${event.city} ${event.category} ${event.organizerName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'popular') return b.popularityScore - a.popularityScore;
      if (sortBy === 'price-asc') return a.startingPrice - b.startingPrice;
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
      return a.date.localeCompare(b.date);
    });
  }, [events, search, category, city, month, status, priceRange, sortBy]);

  const hasActiveFilters =
    search.trim() !== '' ||
    category !== 'all' ||
    city !== 'all' ||
    month !== 'all' ||
    status !== 'all' ||
    priceRange !== 'all';

  return (
    <main className="min-h-screen bg-bg pb-24">
      {/* 1. Dedicated Ticket Marketplace Widescreen Banner */}
      <section className="relative z-20 bg-[#140F33] pb-8 pt-[92px] text-white lg:pb-10 lg:pt-[100px]">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top_right,rgba(96,67,232,0.32),transparent_60%),radial-gradient(ellipse_at_bottom_left,rgba(198,255,52,0.10),transparent_50%)]"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          {activeBanner && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
              onMouseEnter={() => setBannerPaused(true)}
              onMouseLeave={() => setBannerPaused(false)}
              className="group relative h-[260px] w-full overflow-hidden rounded-[22px] border border-white/15 bg-[#1C1642] shadow-[0_22px_50px_-18px_rgba(0,0,0,0.6)] sm:h-[330px] sm:rounded-[26px] lg:h-[390px]"
            >
              {/* Seamless Overlapping Banner Artwork (zero-blink, preloaded crossfade + directional glide) */}
              <div className="absolute inset-0 overflow-hidden bg-[#161136]">
                <AnimatePresence initial={false} custom={bannerDir}>
                  <motion.div
                    key={activeBanner.id}
                    custom={bannerDir}
                    variants={{
                      enter: (dir: number) => ({
                        opacity: 0,
                        x: dir > 0 ? '4%' : '-4%',
                        scale: 1.04,
                        zIndex: 2,
                      }),
                      center: {
                        opacity: 1,
                        x: '0%',
                        scale: 1,
                        zIndex: 2,
                      },
                      exit: (dir: number) => ({
                        opacity: 0.35,
                        x: dir > 0 ? '-3%' : '3%',
                        scale: 1.01,
                        zIndex: 1,
                      }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{
                      duration: 0.72,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ willChange: 'transform, opacity' }}
                    className="absolute inset-0"
                  >
                    {activeBanner.coverImage ? (
                      <img
                        src={activeBanner.coverImage}
                        alt={activeBanner.title}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#2B2450] via-[#513EDD] to-[#6043E8]" />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Measured Directional Scrim for WCAG AA Contrast */}
              <div
                className="pointer-events-none absolute inset-0 z-[5] bg-gradient-to-r from-[#0D0922]/92 via-[#0D0922]/55 to-[#0D0922]/15"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-0 z-[5] bg-gradient-to-t from-[#0D0922]/85 via-transparent to-[#0D0922]/25"
                aria-hidden="true"
              />

              {/* Top-Right Quick Access to My E-Tickets */}
              <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-5">
                <button
                  type="button"
                  onClick={() => setTicketsDrawerOpen(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-white/20 bg-black/45 px-3.5 text-xs font-bold text-white whitespace-nowrap backdrop-blur-md transition-colors hover:bg-black/65"
                >
                  <Ticket className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                  <span>{isId ? 'E-Tiket Saya' : 'My E-Tickets'}</span>
                  <span className="tabular-nums text-lime">({myTickets.length})</span>
                </button>
              </div>

              {/* Main Banner Overlay Content (synchronized smooth cross-glide) */}
              <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:px-16 sm:py-8 lg:px-20 lg:py-10">
                <div className="relative max-w-2xl">
                  <AnimatePresence initial={false} mode="popLayout" custom={bannerDir}>
                    <motion.div
                      key={activeBanner.id}
                      custom={bannerDir}
                      variants={{
                        enter: (dir: number) => ({
                          opacity: 0,
                          x: dir > 0 ? 20 : -20,
                        }),
                        center: {
                          opacity: 1,
                          x: 0,
                        },
                        exit: (dir: number) => ({
                          opacity: 0,
                          x: dir > 0 ? -16 : 16,
                        }),
                      }}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      style={{ willChange: 'transform, opacity' }}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
                        <span className="text-lime">{activeBanner.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{activeBanner.displayDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeBanner.city}</span>
                      </div>

                      <h1 className="mt-2 text-[clamp(1.55rem,3.4vw,2.85rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-white [text-wrap:balance]">
                        {activeBanner.title}
                      </h1>

                      <p className="mt-2 hidden max-w-xl line-clamp-2 text-sm text-white/80 sm:block">
                        {activeBanner.venue}, {activeBanner.city} · {activeBanner.time}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-4 sm:mt-5">
                        <Link
                          to={`/events/${activeBanner.slug}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                              return;
                            }
                            e.preventDefault();
                            openEventPurchaseModal(activeBanner.slug);
                          }}
                          className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-5 text-xs font-extrabold text-black whitespace-nowrap shrink-0 transition-transform hover:opacity-95 active:scale-[0.98] sm:h-11 sm:px-6 sm:text-sm"
                        >
                          <span>{isId ? 'Beli Tiket' : 'Buy Tickets'}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>

                        <div className="text-xs text-white/80 sm:text-sm">
                          <span className="text-white/65">
                            {isId ? 'Mulai dari ' : 'From '}
                          </span>
                          <strong className="font-extrabold text-white tabular-nums">
                            {formatIDR(activeBanner.startingPrice)}
                          </strong>
                        </div>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Left / Right Carousel Arrows */}
              {featuredBanners.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevBanner}
                    aria-label={isId ? 'Banner sebelumnya' : 'Previous banner'}
                    className="absolute left-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition-all hover:bg-black/65 sm:inline-flex"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextBanner}
                    aria-label={isId ? 'Banner berikutnya' : 'Next banner'}
                    className="absolute right-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur-md transition-all hover:bg-black/65 sm:inline-flex"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>

                  {/* Slide Indicator Dots */}
                  <div className="absolute bottom-5 right-5 z-20 flex items-center gap-1.5 sm:bottom-8 sm:right-8">
                    {featuredBanners.map((ev, idx) => {
                      const active = ev.id === activeBanner.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => goToBanner(idx)}
                          aria-label={`${isId ? 'Tampilkan banner' : 'Show banner'} ${ev.title}`}
                          aria-current={active ? 'true' : undefined}
                          className={`h-1.5 rounded-full transition-all duration-200 ${
                            active
                              ? 'w-7 bg-lime'
                              : 'w-2 bg-white/40 hover:bg-white/70'
                          }`}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* Integrated Marketplace Search & Filter Bar */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 grid gap-2.5 rounded-[24px] border border-white/15 bg-surface p-2.5 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45)] md:grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)] lg:rounded-full"
          >
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-4 h-4 w-4 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isId
                    ? 'Cari konser, lari, expo, kota, atau venue...'
                    : 'Search concerts, runs, expos, city, or venue...'
                }
                className="h-11 w-full rounded-full bg-surface2 pl-10 pr-4 text-sm text-ink placeholder:text-muted transition-colors focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </label>

            <PillDropdown
              value={city}
              onChange={setCity}
              ariaLabel={isId ? 'Filter kota' : 'Filter by city'}
              icon={<MapPin className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Kota' : 'All Cities' },
                ...cities.map((c) => ({ value: c, label: c })),
              ]}
            />

            <PillDropdown
              value={month}
              onChange={setMonth}
              ariaLabel={isId ? 'Filter bulan' : 'Filter by month'}
              icon={<CalendarDays className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Bulan' : 'Any Month' },
                { value: '2026-11', label: 'Nov 2026' },
                { value: '2026-12', label: isId ? 'Des 2026' : 'Dec 2026' },
                { value: '2027-01', label: 'Jan 2027' },
                { value: '2027-02', label: 'Feb 2027' },
                { value: '2027-03', label: 'Mar 2027' },
                { value: '2027-04', label: 'Apr 2027' },
              ]}
            />

            <PillDropdown
              value={priceRange}
              onChange={(val) => setPriceRange(val as PriceRange)}
              ariaLabel={isId ? 'Filter harga tiket' : 'Filter by ticket price'}
              icon={<Tag className="h-4 w-4" />}
              options={[
                { value: 'all', label: isId ? 'Semua Harga' : 'Any Price' },
                { value: 'under-200k', label: isId ? 'Di bawah Rp200.000' : 'Under Rp200.000' },
                { value: '200k-400k', label: 'Rp200.000 – Rp400.000' },
                { value: 'above-400k', label: isId ? 'Di atas Rp400.000' : 'Above Rp400.000' },
              ]}
            />

            <PillDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val as SortOption)}
              ariaLabel={isId ? 'Urutkan event' : 'Sort events'}
              align="right"
              icon={<ArrowUpDown className="h-3.5 w-3.5" />}
              options={[
                { value: 'popular', label: isId ? 'Paling Populer' : 'Most Popular' },
                { value: 'upcoming', label: isId ? 'Tanggal Terdekat' : 'Soonest Date' },
                { value: 'price-asc', label: isId ? 'Harga Termurah' : 'Lowest Price' },
                { value: 'newest', label: isId ? 'Terbaru' : 'Newest Added' },
              ]}
            />
          </motion.div>
        </div>
      </section>

      {/* 2. Category Interactive Strip + Marketplace Catalog Grid */}
      <section className="mx-auto max-w-[1440px] px-4 pt-9 sm:px-6 lg:px-10">
        {/* Category Horizontal Filter Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.46, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              category === 'all'
                ? 'bg-brand text-white'
                : 'border border-border bg-surface text-ink hover:border-brand/40'
            }`}
          >
            <span>{isId ? 'Semua Kategori' : 'All Categories'}</span>
            <span className="tabular-nums opacity-75">({categoryCounts.all ?? 0})</span>
          </button>

          {INDUSTRIES.map((ind) => {
            const count = categoryCounts[ind.name] ?? 0;
            const active = category === ind.name;
            return (
              <button
                key={ind.id}
                type="button"
                onClick={() => handleCategoryChange(ind.name)}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-brand text-white'
                    : 'border border-border bg-surface text-ink hover:border-brand/40'
                }`}
              >
                <span>{ind.shortLabel}</span>
                <span className="tabular-nums opacity-70">({count})</span>
              </button>
            );
          })}
        </motion.div>

        {/* Status Segmented Tabs + Count & Reset */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.46, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5"
        >
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1">
            {(
              [
                { id: 'all', label: isId ? 'Semua Status' : 'All' },
                { id: 'upcoming', label: isId ? 'Mendatang' : 'Upcoming' },
                { id: 'ongoing', label: isId ? 'Berlangsung' : 'Ongoing' },
                { id: 'sold-out', label: isId ? 'Habis' : 'Sold Out' },
                { id: 'completed', label: isId ? 'Selesai' : 'Completed' },
              ] as const
            ).map((tab) => {
              const active = status === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatus(tab.id)}
                  className={`relative h-8 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="events-status-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-sm text-muted">
            <span>
              <strong className="font-bold text-ink tabular-nums">
                {filteredEvents.length}
              </strong>{' '}
              {isId
                ? 'event siap dipesan'
                : filteredEvents.length === 1
                  ? 'event available'
                  : 'events available'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Uniform 3-Column Event Ticket Grid with Smooth Staggered Fade-In */}
        <AnimatePresence mode="wait">
          {filteredEvents.length > 0 ? (
            <motion.div
              key={`${category}-${status}-${city}-${month}-${priceRange}-${sortBy}-${search.trim().toLowerCase()}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filteredEvents.map((event, idx) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.48,
                    delay: Math.min(idx * 0.055, 0.35),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="h-full"
                >
                  <EventCard event={event} />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="events-empty-state"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="mt-10 flex flex-col items-center justify-center rounded-[20px] border border-border bg-surface px-6 py-20 text-center"
            >
              <Search className="h-8 w-8 text-brand/60" />
              <h2 className="mt-4 text-xl font-bold text-ink">
                {isId ? 'Tidak ada event yang cocok' : 'No events match your filters'}
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted">
                {isId
                  ? 'Hapus satu atau lebih filter untuk melihat semua tiket event yang tersedia di TixFly Marketplace.'
                  : 'Clear one or more active filters to view all official events on TixFly Marketplace.'}
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{isId ? 'Tampilkan Semua Event' : 'Show All Events'}</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 3. Buyer Assurance & Organizer Listing Strip */}
      <ScrollReveal direction="up" delay={0.06}>
        <section className="mx-auto mt-16 max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-8 border-t border-border pt-10 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <p className="text-sm font-extrabold text-ink">
                {isId ? 'Checkout Tanpa Login' : 'Zero-Login Guest Checkout'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isId
                  ? 'Beli tiket langsung pakai nama & email tanpa hambatan buat akun.'
                  : 'Select tiers, enter your email, and receive tickets in seconds.'}
              </p>
            </div>
            <div>
              <p className="text-sm font-extrabold text-ink">
                {isId ? 'E-Tiket QR Unik Instan' : 'Instant Unique QR E-Ticket'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isId
                  ? 'Setiap tiket punya kode QR anti-duplikasi yang siap dipindai di gate.'
                  : 'Every pass carries a verified single-entry QR code ready at the venue gate.'}
              </p>
            </div>
            <div>
              <p className="text-sm font-extrabold text-ink">
                {isId ? 'Form Registrasi Unik per Kategori' : 'Tailored Category Registration'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isId
                  ? 'Data konser, jersey lari, hingga sertifikat konferensi tercatat rapi otomatis.'
                  : 'Concert IDs, race jersey sizes, and delegate details captured cleanly at checkout.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 rounded-[20px] border border-border bg-surface p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-extrabold text-ink">
                {isId ? 'Ingin jual tiket event Anda?' : 'Hosting an upcoming event?'}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {isId
                  ? 'Tayangkan event di marketplace dalam hitungan menit.'
                  : 'Publish your event and start selling with instant QR ticketing.'}
              </p>
            </div>
            <Link
              to="/create-event"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-5 text-xs font-bold text-white whitespace-nowrap shrink-0 hover:bg-brand-hover"
            >
              <span>{isId ? 'Buat Event' : 'Create Event'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
        </section>
      </ScrollReveal>

      {/* Slide-Over My E-Tickets Drawer (Local Browser Storage) */}
      <AnimatePresence>
        {ticketsDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setTicketsDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl"
              aria-label={isId ? 'Daftar E-Tiket Saya' : 'My E-Tickets'}
            >
              <div className="flex items-center justify-between border-b border-border px-6 py-5">
                <div>
                  <h2 className="text-base font-extrabold text-ink">
                    {isId ? 'E-Tiket Saya' : 'My E-Tickets'}
                  </h2>
                  <p className="text-xs text-muted">
                    {isId
                      ? 'Tiket QR yang pernah dibeli di perangkat ini'
                      : 'QR passes purchased in this browser'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTicketsDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2 text-ink hover:border-brand/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {myTickets.length > 0 ? (
                  <div className="space-y-3">
                    {myTickets.map((ticket) => (
                      <Link
                        key={ticket.id}
                        to={`/ticket/${ticket.id}`}
                        onClick={() => setTicketsDrawerOpen(false)}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface2/55 p-4 transition-colors hover:border-brand/50 hover:bg-surface2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-brand dark:text-lime">
                            {ticket.ticketName} · {ticket.eventDate}
                          </p>
                          <p className="mt-0.5 truncate text-sm font-bold text-ink">
                            {ticket.eventTitle}
                          </p>
                          <p className="mt-1 text-xs text-muted tabular-nums">
                            {ticket.id} · {ticket.holderName}
                          </p>
                        </div>
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/12 text-brand dark:text-lime">
                          <QrCode className="h-5 w-5" aria-hidden="true" />
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <Ticket className="h-9 w-9 text-muted/60" aria-hidden="true" />
                    <p className="mt-3 text-sm font-bold text-ink">
                      {isId ? 'Belum ada e-tiket tersimpan' : 'No e-tickets yet'}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-muted">
                      {isId
                        ? 'Pilih event di marketplace lalu selesaikan checkout untuk menerbitkan e-tiket QR instan.'
                        : 'Pick any event from the marketplace and complete guest checkout to mint an instant QR pass.'}
                    </p>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}
