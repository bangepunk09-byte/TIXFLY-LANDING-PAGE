import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  RotateCcw,
  ScanFace,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import festivalCrowdImg from '../assets/images/photo_sim_festival_crowd_1798523234526.jpg';
import marathonFinishImg from '../assets/images/photo_sim_marathon_finish_1798523230682.jpg';
import podiumMedalImg from '../assets/images/photo_sim_podium_medal_1798523234291.jpg';
import sprintPairImg from '../assets/images/photo_sim_sprint_pair_1798523234218.jpg';
import { useLanguage } from '../lib/i18n';
import { preloadImages, SmoothImage } from './SmoothImage';

type SearchMode = 'bib' | 'selfie';
type SelfiePersona = 'runner-1042' | 'festival-clara';

interface TaggedPhotoItem {
  id: string;
  image: string;
  title: { en: string; id: string };
  locationZone: string;
  timestamp: string;
  bibs: string[];
  personas: SelfiePersona[];
  faceScore: string;
  photographer: string;
}

export const PHOTO_SIM_PRELOAD_ASSETS = [
  marathonFinishImg,
  sprintPairImg,
  podiumMedalImg,
  festivalCrowdImg,
];

const SAMPLE_TAGGED_PHOTOS: TaggedPhotoItem[] = [
  {
    id: 'ph-finish-1042',
    image: marathonFinishImg,
    title: {
      en: 'Finish Line Victory — #1042',
      id: 'Selebrasi Garis Finish — #1042',
    },
    locationZone: 'Finish Arch Gate A',
    timestamp: '07:42 WIB',
    bibs: ['1042'],
    personas: ['runner-1042'],
    faceScore: '99.4%',
    photographer: 'LensPro Official #04',
  },
  {
    id: 'ph-sprint-1042-1048',
    image: sprintPairImg,
    title: {
      en: 'Tree Boulevard Pace — #1042 & #1048',
      id: 'Pace Jalur Hijau — #1042 & #1048',
    },
    locationZone: 'KM 7 Split Point',
    timestamp: '07:18 WIB',
    bibs: ['1042', '1048'],
    personas: ['runner-1042'],
    faceScore: '98.7%',
    photographer: 'LensPro Official #02',
  },
  {
    id: 'ph-medal-1042',
    image: podiumMedalImg,
    title: {
      en: '10K Finisher Medal Portrait — #1042',
      id: 'Potret Medali Finisher 10K — #1042',
    },
    locationZone: 'Medal Area South',
    timestamp: '07:55 WIB',
    bibs: ['1042', '1109', '983'],
    personas: ['runner-1042'],
    faceScore: '99.1%',
    photographer: 'TixFly Snap Team #01',
  },
  {
    id: 'ph-festival-crowd',
    image: festivalCrowdImg,
    title: {
      en: 'Main Stage Sunset Crew',
      id: 'Momen Keramaian Main Stage Sunset',
    },
    locationZone: 'Main Lawn Front',
    timestamp: '18:24 WIB',
    bibs: [],
    personas: ['festival-clara'],
    faceScore: '98.9%',
    photographer: 'Harmoni Lens Crew',
  },
];

const QUICK_BIBS = ['1042', '1048', '1109', 'ALL'];

export function PhotoTaggingLiveDemo() {
  const { isId } = useLanguage();
  const [searchMode, setSearchMode] = useState<SearchMode>('bib');
  const [bibQuery, setBibQuery] = useState('1042');
  const [selfiePersona, setSelfiePersona] = useState<SelfiePersona>('runner-1042');
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'ph-finish-1042',
    'ph-sprint-1042-1048',
    'ph-medal-1042',
  ]);

  useEffect(() => {
    preloadImages(PHOTO_SIM_PRELOAD_ASSETS);
  }, []);

  const matchedPhotos = useMemo(() => {
    if (searchMode === 'selfie') {
      return SAMPLE_TAGGED_PHOTOS.filter((p) => p.personas.includes(selfiePersona));
    }
    const clean = bibQuery.trim().replace(/^#/, '').toUpperCase();
    if (!clean || clean === 'ALL') {
      return SAMPLE_TAGGED_PHOTOS;
    }
    return SAMPLE_TAGGED_PHOTOS.filter((p) => p.bibs.some((b) => b.includes(clean)));
  }, [searchMode, bibQuery, selfiePersona]);

  const selectedMatchedCount = useMemo(
    () => matchedPhotos.filter((p) => selectedIds.includes(p.id)).length,
    [matchedPhotos, selectedIds],
  );

  const allMatchedSelected =
    matchedPhotos.length > 0 && selectedMatchedCount === matchedPhotos.length;

  const handleSelectBib = (bib: string) => {
    setSearchMode('bib');
    setBibQuery(bib);
  };

  const handleSelectSelfie = (persona: SelfiePersona) => {
    setSearchMode('selfie');
    setSelfiePersona(persona);
  };

  const togglePhotoSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAllMatched = () => {
    if (matchedPhotos.length === 0) return;
    if (allMatchedSelected) {
      const matchedSet = new Set(matchedPhotos.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !matchedSet.has(id)));
      return;
    }
    setSelectedIds((prev) => Array.from(new Set([...prev, ...matchedPhotos.map((p) => p.id)])));
  };

  const triggerDownloadFile = (photo: TaggedPhotoItem) => {
    const link = document.createElement('a');
    link.href = photo.image;
    link.download = `${photo.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(
      isId
        ? `Mengunduh foto HD ${photo.id}.jpg...`
        : `Downloading HD photo ${photo.id}.jpg...`,
    );
  };

  const handleDownloadSelected = () => {
    const targets = matchedPhotos.filter((p) => selectedIds.includes(p.id));
    if (targets.length === 0) {
      toast.info(
        isId
          ? 'Pilih minimal 1 foto untuk diunduh.'
          : 'Select at least 1 photo to download.',
      );
      return;
    }
    targets.slice(0, 1).forEach((photo) => {
      const link = document.createElement('a');
      link.href = photo.image;
      link.download = `${photo.id}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
    toast.success(
      isId
        ? `${targets.length} foto HD siap diunduh tanpa watermark!`
        : `${targets.length} HD photo(s) downloaded directly!`,
    );
  };

  const handleResetDemo = () => {
    setSearchMode('bib');
    setBibQuery('1042');
    setSelfiePersona('runner-1042');
    setSelectedIds(['ph-finish-1042', 'ph-sprint-1042-1048', 'ph-medal-1042']);
    toast.success(isId ? 'Simulasi Photo Tagging direset.' : 'Photo Tagging simulator reset.');
  };

  return (
    <section className="mt-10">
      <div className="tixfly-card overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Simulasi Interaktif Langsung' : 'Interactive Live Simulator'}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">
              {isId
                ? 'Cari Foto Event via BIB atau Selfie, Langsung Unduh HD'
                : 'Find Your Event Photos by BIB or Selfie & Download HD'}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              {isId
                ? 'Peserta tinggal memasukkan nomor BIB atau selfie untuk menemukan semua momennya secara otomatis dan langsung mengunduh file HD.'
                : 'Participants enter their BIB number or snap a quick selfie to pull every matched moment and download original HD photos immediately.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface2 px-4 text-xs font-bold text-ink transition-colors hover:border-brand/50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Reset Demo' : 'Reset Demo'}</span>
            </button>
          </div>
        </div>

        {/* Equal-height controls row */}
        <div className="mt-6 grid gap-5 lg:grid-cols-[1.25fr_0.75fr] lg:items-stretch">
          <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-surface2/55 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full border border-border bg-surface p-1">
                <button
                  type="button"
                  onClick={() => setSearchMode('bib')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-all ${
                    searchMode === 'bib'
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Cari Nomor BIB' : 'Search by BIB'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('selfie')}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-all ${
                    searchMode === 'selfie'
                      ? 'bg-brand text-white shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  <ScanFace className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'AI Face Match (Selfie)' : 'AI Face Match (Selfie)'}</span>
                </button>
              </div>

              <span className="text-xs font-bold tabular-nums text-brand dark:text-lime">
                {matchedPhotos.length} {isId ? 'foto ditemukan' : 'matched photos'}
              </span>
            </div>

            {searchMode === 'bib' ? (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    value={bibQuery}
                    onChange={(e) => setBibQuery(e.target.value)}
                    placeholder={
                      isId ? 'Ketik nomor BIB (misal 1042)...' : 'Type BIB number (e.g. 1042)...'
                    }
                    className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm font-bold text-ink placeholder:font-normal placeholder:text-muted focus:border-brand focus:outline-none"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_BIBS.map((bib) => {
                    const isActive = bibQuery.trim().replace(/^#/, '').toUpperCase() === bib;
                    return (
                      <button
                        key={bib}
                        type="button"
                        onClick={() => handleSelectBib(bib)}
                        className={`h-9 rounded-full px-3.5 text-xs font-bold tabular-nums transition-colors ${
                          isActive
                            ? 'bg-lime text-black'
                            : 'border border-border bg-surface text-ink hover:border-brand/50'
                        }`}
                      >
                        {bib === 'ALL' ? (isId ? 'Semua' : 'All') : `#${bib}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleSelectSelfie('runner-1042')}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                    selfiePersona === 'runner-1042'
                      ? 'border-brand bg-soft-purple/70 shadow-xs'
                      : 'border-border bg-surface hover:border-brand/40'
                  }`}
                >
                  <img
                    src={podiumMedalImg}
                    alt="Runner 1042 reference selfie"
                    loading="eager"
                    decoding="sync"
                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-brand/40"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-ink">
                      {isId ? 'Selfie Pelari #1042' : 'Runner #1042 Selfie'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      3{' '}
                      {isId
                        ? 'foto marathon cocok · 99.4% akurat'
                        : 'marathon shots · 99.4% confidence'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSelfie('festival-clara')}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                    selfiePersona === 'festival-clara'
                      ? 'border-brand bg-soft-purple/70 shadow-xs'
                      : 'border-border bg-surface hover:border-brand/40'
                  }`}
                >
                  <img
                    src={festivalCrowdImg}
                    alt="Festival guest reference selfie"
                    loading="eager"
                    decoding="sync"
                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-brand/40"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-ink">
                      {isId ? 'Selfie Pengunjung Konser' : 'Festival Attendee Selfie'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      1{' '}
                      {isId
                        ? 'momen panggung · 98.9% akurat'
                        : 'stage crowd shot · 98.9% confidence'}
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Equal-height HD Photo Download Summary Card (Zero Pricing) */}
          <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime">
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Galeri Unduh HD' : 'HD Photo Downloader'}</span>
              </span>
              <button
                type="button"
                onClick={handleToggleSelectAllMatched}
                className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-white/20"
              >
                {allMatchedSelected
                  ? isId
                    ? 'Batal Pilih'
                    : 'Clear All'
                  : isId
                    ? 'Pilih Semua'
                    : 'Select All'}
              </button>
            </div>

            <div className="my-3 flex items-baseline justify-between gap-2">
              <span className="text-xs text-white/80">
                {isId ? 'Foto dipilih untuk diunduh' : 'Selected photos ready for HD download'}
              </span>
              <span className="text-2xl font-extrabold tabular-nums text-white">
                {selectedMatchedCount}{' '}
                <span className="text-sm font-bold text-white/75">
                  / {matchedPhotos.length}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadSelected}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 text-xs font-extrabold text-black transition-transform hover:scale-[1.01] active:scale-[0.99]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isId
                  ? `Unduh ${selectedMatchedCount} Foto HD`
                  : `Download ${selectedMatchedCount} HD Photo${selectedMatchedCount === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>
        </div>

        {/* Matched Photos Grid (Instant render, no fake loading delay, no pricing/watermark lock) */}
        <div className="mt-6">
          {matchedPhotos.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {matchedPhotos.map((photo) => {
                const isSelected = selectedIds.includes(photo.id);
                return (
                  <div
                    key={photo.id}
                    className={`group flex flex-col overflow-hidden rounded-2xl border bg-surface transition-all ${
                      isSelected
                        ? 'border-brand shadow-sm'
                        : 'border-border hover:border-brand/40'
                    }`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#171236]">
                      <SmoothImage
                        src={photo.image}
                        alt={isId ? photo.title.id : photo.title.en}
                        shimmer={false}
                        loading="eager"
                        decoding="sync"
                        wrapperClassName="h-full w-full"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />

                      {/* Top AI match badge & selection toggle */}
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-extrabold text-lime backdrop-blur-md">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>{photo.faceScore} MATCH</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => togglePhotoSelection(photo.id)}
                          aria-label={isSelected ? 'Deselect photo' : 'Select photo'}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            isSelected
                              ? 'border-brand bg-brand text-white'
                              : 'border-white/50 bg-black/45 text-white hover:bg-brand'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </button>
                      </div>

                      {/* BIB chips bottom-left */}
                      {photo.bibs.length > 0 && (
                        <div className="absolute bottom-2.5 left-3 flex flex-wrap gap-1">
                          {photo.bibs.map((bib) => (
                            <span
                              key={bib}
                              className="rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-lime backdrop-blur-xs"
                            >
                              #{bib}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <p className="text-sm font-extrabold text-ink">
                        {isId ? photo.title.id : photo.title.en}
                      </p>
                      <p className="mt-1 text-[11px] text-muted">
                        {photo.locationZone} · {photo.timestamp}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{photo.photographer}</p>

                      <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
                        <button
                          type="button"
                          onClick={() => togglePhotoSelection(photo.id)}
                          className={`inline-flex h-8 items-center rounded-full px-3.5 text-[11px] font-bold transition-colors ${
                            isSelected
                              ? 'bg-soft-purple text-brand dark:bg-lime/20 dark:text-lime'
                              : 'border border-border bg-surface2 text-ink hover:border-brand'
                          }`}
                        >
                          {isSelected
                            ? isId
                              ? 'Terpilih'
                              : 'Selected'
                            : isId
                              ? 'Pilih'
                              : 'Select'}
                        </button>

                        <button
                          type="button"
                          onClick={() => triggerDownloadFile(photo)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand px-3.5 text-[11px] font-bold text-white transition-colors hover:bg-brand-hover"
                        >
                          <Download className="h-3 w-3" aria-hidden="true" />
                          <span>{isId ? 'Unduh HD' : 'Download HD'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface2/40 p-8 text-center">
              <Camera className="h-7 w-7 text-muted" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold text-ink">
                {isId ? 'Tidak ada foto BIB yang cocok' : 'No matching BIB photos found'}
              </p>
              <p className="mt-1 text-xs text-muted">
                {isId
                  ? 'Coba masukkan #1042, #1048, atau klik Semua.'
                  : 'Try entering #1042, #1048, or click All.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
