import { useMemo, useState } from 'react';
import { ArrowUpDown, CalendarDays, MapPin, RotateCcw, Search, SlidersHorizontal, Tag } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EventCard } from '../components/EventCard';
import { PillDropdown } from '../components/PillDropdown';
import { INDUSTRIES } from '../data/mockEvents';
import { loadEvents } from '../data/storage';
import { useLanguage } from '../lib/i18n';
import type { EventStatus } from '../types/tixfly';

type SortOption = 'popular' | 'newest' | 'upcoming';
type PriceRange = 'all' | 'under-200k' | '200k-400k' | 'above-400k';

export function EventsPage() {
  const { isId } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const events = useMemo(() => loadEvents(), []);

  const initialCategory = searchParams.get('category') || 'all';
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(initialCategory);
  const [city, setCity] = useState('all');
  const [month, setMonth] = useState('all');
  const [status, setStatus] = useState<'all' | EventStatus>('all');
  const [priceRange, setPriceRange] = useState<PriceRange>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const cities = useMemo(
    () => Array.from(new Set(events.map((e) => e.city))).sort(),
    [events],
  );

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
    <main className="min-h-screen bg-bg pb-24 pt-[112px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Catalog Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.15rem,4vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
              {isId ? 'Jelajahi Event' : 'Explore Events'}
            </h1>
            <p className="mt-3 text-base text-muted sm:text-lg">
              {isId
                ? 'Temukan pengalaman baru, pilih event favorit Anda, dan pesan tiket tanpa perlu membuat akun.'
                : 'Discover experiences, find your favorite events, and book your tickets. No account required to browse.'}
            </p>
          </div>

          <div className="flex items-center gap-3 text-sm text-muted">
            <span className="font-bold text-ink tabular-nums">
              {filteredEvents.length}
            </span>
            <span>
              {isId
                ? 'event ditampilkan'
                : filteredEvents.length === 1
                  ? 'event shown'
                  : 'events shown'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAll}
                className="ml-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Status segmented tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1">
            {(
              [
                { id: 'all', label: isId ? 'Semua Status' : 'All Statuses' },
                { id: 'upcoming', label: isId ? 'Mendatang' : 'Upcoming' },
                { id: 'ongoing', label: isId ? 'Berlangsung' : 'Ongoing' },
                { id: 'sold-out', label: isId ? 'Habis' : 'Sold Out' },
                { id: 'completed', label: isId ? 'Selesai' : 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatus(tab.id)}
                className={`h-9 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                  status === tab.id
                    ? 'bg-brand text-white shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <PillDropdown
            value={sortBy}
            onChange={(val) => setSortBy(val as SortOption)}
            ariaLabel={isId ? 'Urutkan event' : 'Sort events'}
            prefixLabel={isId ? 'Urut:' : 'Sort:'}
            align="right"
            variant="surface"
            icon={<ArrowUpDown className="h-3.5 w-3.5" />}
            className="w-full sm:w-auto sm:min-w-[200px]"
            options={[
              { value: 'popular', label: isId ? 'Popularitas' : 'Popularity' },
              { value: 'upcoming', label: isId ? 'Tanggal Terdekat' : 'Upcoming Date' },
              { value: 'newest', label: isId ? 'Terbaru' : 'Newest Added' },
            ]}
          />
        </div>

        {/* Pill-standardized search & filter controls */}
        <div className="mt-5 grid gap-2.5 rounded-[28px] border border-border bg-surface p-2.5 shadow-[var(--shadow-card)] md:grid-cols-2 lg:grid-cols-[1.45fr_repeat(4,1fr)] lg:rounded-full">
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 h-4 w-4 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isId ? 'Cari event, venue, atau organizer...' : 'Search event, venue, or organizer...'}
              className="h-11 w-full rounded-full bg-surface2 pl-10 pr-4 text-sm text-ink placeholder:text-muted transition-colors focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </label>

          <PillDropdown
            value={category}
            onChange={handleCategoryChange}
            ariaLabel={isId ? 'Filter kategori' : 'Filter by category'}
            icon={<SlidersHorizontal className="h-4 w-4" />}
            options={[
              { value: 'all', label: isId ? 'Semua Kategori' : 'All Categories' },
              ...INDUSTRIES.map((ind) => ({ value: ind.name, label: ind.name })),
            ]}
          />

          <PillDropdown
            value={city}
            onChange={setCity}
            ariaLabel={isId ? 'Filter lokasi' : 'Filter by location'}
            icon={<MapPin className="h-4 w-4" />}
            options={[
              { value: 'all', label: isId ? 'Semua Kota' : 'All Cities' },
              ...cities.map((c) => ({ value: c, label: c })),
            ]}
          />

          <PillDropdown
            value={month}
            onChange={setMonth}
            ariaLabel={isId ? 'Filter tanggal' : 'Filter by date'}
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
            align="right"
            icon={<Tag className="h-4 w-4" />}
            options={[
              { value: 'all', label: isId ? 'Semua Harga' : 'Any Price' },
              { value: 'under-200k', label: isId ? 'Di bawah Rp200.000' : 'Under Rp200.000' },
              { value: '200k-400k', label: 'Rp200.000 – Rp400.000' },
              { value: 'above-400k', label: isId ? 'Di atas Rp400.000' : 'Above Rp400.000' },
            ]}
          />
        </div>

        {/* Event grid */}
        {filteredEvents.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center justify-center rounded-[20px] border border-border bg-surface px-6 py-20 text-center">
            <Search className="h-8 w-8 text-brand/60" />
            <h2 className="mt-4 text-xl font-bold text-ink">
              {isId ? 'Tidak ada event yang cocok' : 'No events match your filters'}
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted">
              {isId
                ? 'Hapus satu atau lebih filter untuk melihat semua event TixFly.'
                : 'Clear one or more active filters to view upcoming, ongoing, and past TixFly events.'}
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{isId ? 'Tampilkan Semua Event' : 'Show All Events'}</span>
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
