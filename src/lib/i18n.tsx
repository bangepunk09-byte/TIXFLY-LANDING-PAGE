import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export type Language = 'en' | 'id';

const LANG_STORAGE_KEY = 'tixfly_lang_v1';

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  isId: boolean;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  isId: false,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'id' ? 'id' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event('tixfly-lang-change'));
  }, [lang]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'id' : 'en'));

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, isId: lang === 'id' }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

/** Crisp circular Indonesian Flag (Merah-Putih) SVG */
function IndonesiaFlag({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} rounded-full`} aria-hidden="true">
      <clipPath id="tixfly-flag-id">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#tixfly-flag-id)">
        <rect width="24" height="12" y="0" fill="#E11D2E" />
        <rect width="24" height="12" y="12" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

/** Crisp circular UK / English Flag SVG */
function EnglishFlag({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} rounded-full`} aria-hidden="true">
      <clipPath id="tixfly-flag-en">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#tixfly-flag-en)">
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4.6" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.2" />
        <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6.4" />
        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

interface LanguageToggleButtonProps {
  useLightSurface?: boolean;
}

export function LanguageToggleButton({ useLightSurface = false }: LanguageToggleButtonProps) {
  const { lang, toggleLang } = useLanguage();
  const isId = lang === 'id';

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={isId ? 'Switch language to English' : 'Ganti bahasa ke Bahasa Indonesia'}
      title={isId ? 'Bahasa Indonesia (klik untuk English)' : 'English (click for Bahasa Indonesia)'}
      className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full transition-all duration-200 active:scale-95 ${
        useLightSurface
          ? 'border border-white/30 bg-white/20 backdrop-blur-md hover:bg-white/30'
          : 'border border-border bg-surface2 hover:border-brand/50'
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={lang}
          initial={{ scale: 0.72, opacity: 0, rotate: -25 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.72, opacity: 0, rotate: 25 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full shadow-xs ring-1 ring-black/10"
        >
          {isId ? <IndonesiaFlag className="h-6 w-6" /> : <EnglishFlag className="h-6 w-6" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/**
 * Helper to translate well-known default English CMS strings cleanly into Indonesian
 * when the user switches to Bahasa Indonesia (custom user edits in CMS stay untouched).
 */
export function localizeDefaultHeroSlide(
  slide: { id: string; headline: string; description: string },
  isId: boolean,
): { headline: string; description: string } {
  if (!isId) return { headline: slide.headline, description: slide.description };
  const MAP: Record<string, { headline: string; description: string }> = {
    'Own Your Platform, Expand Your Audience, Scale Your Growth.': {
      headline: 'Miliki Platform Sendiri, Perluas Audiens, Tumbuhkan Event Anda.',
      description:
        'Ekosistem berbasis data untuk ticketing, engagement audiens, dan operasional event dalam satu tempat.',
    },
    'Move Ten Thousand Guests Through Every Gate Without Friction.': {
      headline: 'Akses Masuk Lancar untuk Puluhan Ribu Pengunjung Tanpa Hambatan.',
      description:
        'Validasi QR super cepat, routing multi-zona, dan pantauan penjualan real-time yang dirancang untuk konser & festival.',
    },
    'Race Day Check-In, Jersey Packs, and Bag Drop in One Flow.': {
      headline: 'Check-In Lomba, Pengambilan Jersey, dan Bag Drop dalam Satu Alur.',
      description:
        'Berikan pengalaman terhubung bagi pelari dan sponsor mulai dari registrasi online hingga garis finis.',
    },
    'Fraud-Free Ticket Exchange, Verified Instantly with Anti Forgery ID.': {
      headline: 'Penukaran Tiket Aman Tanpa Fraudster, Terverifikasi Anti Forgery ID.',
      description:
        'Jamin keamanan event Anda dari calo dan identitas palsu. Deteksi keaslian fisik E-KTP asli atau palsu seketika lewat fitur keamanan fisik dan spesifikasi kartu.',
    },
    'One Ecosystem for Ticketing and Every Event Experience.': {
      headline: 'Satu Ekosistem untuk Tiket dan Setiap Pengalaman Event.',
      description:
        'Buat, jual, dan kelola event dari satu platform terhubung. Mulai dari tiket inti lalu aktifkan add-on operasional hanya saat dibutuhkan.',
    },
    'Seamless Entry for Thousands, Zero Chaos at the Gate.': {
      headline: 'Akses Masuk Lancar untuk Ribuan Pengunjung, Tanpa Antre.',
      description:
        'Validasi QR instan, routing multi-gate, dan kontrol kuota real-time yang terhubung langsung ke setiap tiket peserta.',
    },
    'Ticketing First. Operational Add-ons Whenever You Scale.': {
      headline: 'Mulai dari Tiket. Tambah Modul Operasional Sesuai Skala.',
      description:
        'Dari Race Pack Collection dan Bag Drop hingga POS cashless serta denah kursi interaktif — aktifkan hanya alat yang dibutuhkan event Anda.',
    },
    'Discover Live Experiences Without Creating an Account.': {
      headline: 'Temukan Pengalaman Seru Tanpa Perlu Membuat Akun.',
      description:
        'Pengunjung dapat menjelajahi konser, lari, pameran, dan konferensi lalu checkout sebagai tamu dengan e-ticket QR instan.',
    },
  };
  return MAP[slide.headline] ?? { headline: slide.headline, description: slide.description };
}

export function localizeDefaultSiteCopy<T extends {
  ctaHeadline: string;
  ctaDescription: string;
  ctaButtonLabel: string;
  aboutTagline: string;
  aboutSubline: string;
  aboutHeadline: string;
  aboutLead: string;
  footerTagline: string;
}>(copy: T, isId: boolean): T {
  if (!isId) return copy;
  return {
    ...copy,
    ctaHeadline:
      copy.ctaHeadline === 'Ready to Create Your Next Event?'
        ? 'Siap Membuat Event Anda Berikutnya?'
        : copy.ctaHeadline,
    ctaDescription:
      copy.ctaDescription ===
      'Everything you need to create, manage, and sell tickets. Start building your event with TixFly.'
        ? 'Semua yang Anda butuhkan untuk membuat, mengelola, dan menjual tiket. Mulai bangun event Anda bersama TixFly.'
        : copy.ctaDescription,
    ctaButtonLabel:
      copy.ctaButtonLabel === 'Create Your Event' ? 'Buat Event Anda' : copy.ctaButtonLabel,
    aboutTagline: copy.aboutTagline === 'About TixFly' ? 'Tentang TixFly' : copy.aboutTagline,
    aboutSubline:
      copy.aboutSubline === 'Ticketing first, modular operations whenever your event scales.'
        ? 'Ticketing sebagai inti, modul operasional saat event Anda berkembang.'
        : copy.aboutSubline,
    aboutHeadline:
      copy.aboutHeadline === 'Break the Ordinary. Keep Things Moving.'
        ? 'Ubah Cara Lama. Buat Segalanya Bergerak Cepat.'
        : copy.aboutHeadline,
    aboutLead:
      copy.aboutLead ===
      'TixFly was designed around a straightforward belief: event organizers should own their audience relationships, operate ticketing with full financial clarity, and activate complex venue operations only when needed.'
        ? 'TixFly dirancang dengan keyakinan sederhana: penyelenggara event harus memiliki hubungan langsung dengan audiensnya, mengelola tiket dengan transparansi finansial penuh, dan mengaktifkan modul operasional venue hanya saat benar-benar dibutuhkan.'
        : copy.aboutLead,
    footerTagline:
      copy.footerTagline === 'Ticketing First. Add-ons When Needed. One Connected Platform.'
        ? 'Tiket Pertama. Add-on Saat Dibutuhkan. Satu Platform Terhubung.'
        : copy.footerTagline,
  };
}
