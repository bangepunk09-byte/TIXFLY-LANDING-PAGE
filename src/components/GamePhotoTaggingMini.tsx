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
}

const PHOTOS: TaggedPhotoItem[] = [
  {
    id: 'ph-finish-1042',
    image: marathonFinishImg,
    title: { en: 'Finish Line — #1042', id: 'Garis Finish — #1042' },
    locationZone: 'Finish Arch A',
    timestamp: '07:42',
    bibs: ['1042'],
    personas: ['runner-1042'],
    faceScore: '99.4%',
  },
  {
    id: 'ph-sprint-1042-1048',
    image: sprintPairImg,
    title: { en: 'Boulevard Pace — #1042', id: 'Jalur Hijau — #1042' },
    locationZone: 'KM 7 Split',
    timestamp: '07:18',
    bibs: ['1042', '1048'],
    personas: ['runner-1042'],
    faceScore: '98.7%',
  },
  {
    id: 'ph-medal-1042',
    image: podiumMedalImg,
    title: { en: '10K Finisher Medal — #1042', id: 'Medali 10K — #1042' },
    locationZone: 'Medal Area',
    timestamp: '07:55',
    bibs: ['1042', '1109', '983'],
    personas: ['runner-1042'],
    faceScore: '99.1%',
  },
  {
    id: 'ph-festival-crowd',
    image: festivalCrowdImg,
    title: { en: 'Main Stage Sunset Crew', id: 'Main Stage Sunset' },
    locationZone: 'Main Lawn',
    timestamp: '18:24',
    bibs: [],
    personas: ['festival-clara'],
    faceScore: '98.9%',
  },
];

const QUICK_BIBS = ['1042', '1048', '1109', 'ALL'];

export function GamePhotoTaggingMini({ isId }: { isId: boolean }) {
  const [searchMode, setSearchMode] = useState<SearchMode>('bib');
  const [bibQuery, setBibQuery] = useState('1042');
  const [selfiePersona, setSelfiePersona] = useState<SelfiePersona>('runner-1042');
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'ph-finish-1042',
    'ph-sprint-1042-1048',
    'ph-medal-1042',
  ]);

  useEffect(() => {
    preloadImages(PHOTOS.map((p) => p.image));
  }, []);

  const matchedPhotos = useMemo(() => {
    if (searchMode === 'selfie') {
      return PHOTOS.filter((p) => p.personas.includes(selfiePersona));
    }
    const clean = bibQuery.trim().replace(/^#/, '').toUpperCase();
    if (!clean || clean === 'ALL') return PHOTOS;
    return PHOTOS.filter((p) => p.bibs.some((b) => b.includes(clean)));
  }, [searchMode, bibQuery, selfiePersona]);

  const selectedMatchedCount = useMemo(
    () => matchedPhotos.filter((p) => selectedIds.includes(p.id)).length,
    [matchedPhotos, selectedIds],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const downloadFile = (photo: TaggedPhotoItem) => {
    const link = document.createElement('a');
    link.href = photo.image;
    link.download = `${photo.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(isId ? `Mengunduh ${photo.id}.jpg` : `Downloading ${photo.id}.jpg`);
  };

  const downloadBatch = () => {
    const targets = matchedPhotos.filter((p) => selectedIds.includes(p.id));
    if (targets.length === 0) {
      toast.info(isId ? 'Pilih minimal 1 foto dulu.' : 'Select at least 1 photo.');
      return;
    }
    const first = targets[0];
    const link = document.createElement('a');
    link.href = first.image;
    link.download = `${first.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(
      isId
        ? `${targets.length} foto HD siap diunduh tanpa watermark!`
        : `${targets.length} HD photo(s) downloaded!`,
    );
  };

  const reset = () => {
    setSearchMode('bib');
    setBibQuery('1042');
    setSelfiePersona('runner-1042');
    setSelectedIds(['ph-finish-1042', 'ph-sprint-1042-1048', 'ph-medal-1042']);
  };

  return (
    <div className="space-y-4">
      {/* Compact Single Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-[#0F0D22] p-0.5">
            <button
              type="button"
              onClick={() => setSearchMode('bib')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition ${
                searchMode === 'bib'
                  ? 'bg-[#6043E8] text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>{isId ? 'Cari BIB' : 'By BIB'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('selfie')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition ${
                searchMode === 'selfie'
                  ? 'bg-[#6043E8] text-white'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              <ScanFace className="h-3.5 w-3.5" />
              <span>Face Match</span>
            </button>
          </div>

          {searchMode === 'bib' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative w-28 sm:w-32">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
                <input
                  type="text"
                  value={bibQuery}
                  onChange={(e) => setBibQuery(e.target.value)}
                  placeholder="BIB..."
                  className="h-8 w-full rounded-xl border border-white/15 bg-[#0F0D22] pl-8 pr-2.5 text-xs font-bold text-white outline-none focus:border-[#B6F51B]"
                />
              </div>
              {QUICK_BIBS.map((bib) => {
                const active = bibQuery.trim().replace(/^#/, '').toUpperCase() === bib;
                return (
                  <button
                    key={bib}
                    type="button"
                    onClick={() => setBibQuery(bib)}
                    className={`h-8 rounded-xl px-2.5 text-[11px] font-bold tabular-nums whitespace-nowrap transition ${
                      active
                        ? 'bg-[#B6F51B] text-[#0F0D24]'
                        : 'bg-white/8 text-white/75 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {bib === 'ALL' ? (isId ? 'Semua' : 'All') : `#${bib}`}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelfiePersona('runner-1042')}
                className={`inline-flex h-8 items-center gap-2 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap transition ${
                  selfiePersona === 'runner-1042'
                    ? 'border-[#B6F51B] bg-[#B6F51B]/15 text-[#D9FF7A]'
                    : 'border-white/10 bg-white/5 text-white/75'
                }`}
              >
                <img src={podiumMedalImg} alt="" className="h-5 w-5 rounded-full object-cover" />
                <span>{isId ? 'Pelari #1042' : 'Runner #1042'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelfiePersona('festival-clara')}
                className={`inline-flex h-8 items-center gap-2 rounded-xl border px-2.5 text-xs font-bold whitespace-nowrap transition ${
                  selfiePersona === 'festival-clara'
                    ? 'border-[#B6F51B] bg-[#B6F51B]/15 text-[#D9FF7A]'
                    : 'border-white/10 bg-white/5 text-white/75'
                }`}
              >
                <img src={festivalCrowdImg} alt="" className="h-5 w-5 rounded-full object-cover" />
                <span>{isId ? 'Penonton Konser' : 'Festival Guest'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={reset}
            title="Reset"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-white/70 transition hover:bg-white/12 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={downloadBatch}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#B6F51B] px-3.5 text-xs font-black text-[#0F0D24] whitespace-nowrap transition hover:brightness-105"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isId ? `Unduh HD (${selectedMatchedCount})` : `Download (${selectedMatchedCount})`}
            </span>
          </button>
        </div>
      </div>

      {/* Photo Grid */}
      {matchedPhotos.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {matchedPhotos.map((photo) => {
            const isSelected = selectedIds.includes(photo.id);
            return (
              <div
                key={photo.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#191533] transition ${
                  isSelected
                    ? 'border-[#B6F51B]/60'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-[#0F0D22]">
                  <SmoothImage
                    src={photo.image}
                    alt={isId ? photo.title.id : photo.title.en}
                    shimmer={false}
                    loading="eager"
                    decoding="sync"
                    wrapperClassName="h-full w-full"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-black/70 px-2 py-0.5 text-[10px] font-extrabold text-[#D9FF7A] backdrop-blur-sm">
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>{photo.faceScore}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleSelect(photo.id)}
                      aria-label={isSelected ? 'Deselect photo' : 'Select photo'}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        isSelected
                          ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                          : 'border-white/40 bg-black/50 text-white hover:border-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {photo.bibs.length > 0 && (
                    <div className="absolute bottom-2 left-2.5 flex flex-wrap gap-1">
                      {photo.bibs.map((bib) => (
                        <span
                          key={bib}
                          className="rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-[#D9FF7A]"
                        >
                          #{bib}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  <div>
                    <p className="truncate text-xs font-extrabold text-white">
                      {isId ? photo.title.id : photo.title.en}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/55">
                      {photo.locationZone} · {photo.timestamp}
                    </p>
                  </div>

                  <div className="mt-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSelect(photo.id)}
                      className={`h-8 flex-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                        isSelected
                          ? 'bg-white/12 text-[#D9FF7A]'
                          : 'border border-white/12 bg-transparent text-white/75 hover:text-white'
                      }`}
                    >
                      {isSelected ? (isId ? 'Dipilih' : 'Selected') : isId ? 'Pilih' : 'Select'}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFile(photo)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-[#6043E8] px-3 text-[11px] font-bold text-white whitespace-nowrap transition hover:brightness-110"
                    >
                      <Download className="h-3 w-3" />
                      <span>HD</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center">
          <Camera className="h-6 w-6 text-white/45" />
          <p className="mt-2 text-xs font-bold text-white/80">
            {isId ? 'Foto BIB tidak ditemukan' : 'No matching BIB photos'}
          </p>
        </div>
      )}
    </div>
  );
}
