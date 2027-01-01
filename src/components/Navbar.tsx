import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  Printer,
  Settings2,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { getCurrentOrganizer, logoutOrganizer } from '../data/auth';
import { TIXFLY_PRODUCTS } from '../data/products';
import type { OrganizerAccount } from '../types/tixfly';
import { useLanguage, LanguageToggleButton } from '../lib/i18n';
import { useAuthModal } from './LoginModal';
import { useLiveEventAuth } from './LiveEventAuthContext';
import { MagneticWrap } from './MagneticWrap';
import { usePageTransition } from './PageTransition';
import { preloadImages } from './SmoothImage';
import { ThemeToggleButton, useThemeMode } from './ThemeToggle';
import { TixFlyLogo } from './TixFlyLogo';

interface DropdownItem {
  label: string;
  description: string;
  to: string;
}

const SOLUTIONS_MENU: DropdownItem[] = [
  {
    label: 'Ticketing Ecosystem',
    description: 'Mandatory core ticketing with real-time quota and instant QR issue.',
    to: '/solutions#ecosystem',
  },
  {
    label: 'Event Discovery Catalog',
    description: 'Public marketplace helping audiences discover and buy without login.',
    to: '/solutions#discovery',
  },
  {
    label: 'Modular Add-ons',
    description: 'Gate scanning, race pack collection, bag drop, POS, and seatmaps.',
    to: '/solutions#addons',
  },
];

const CASE_STUDIES_MENU: DropdownItem[] = [
  {
    label: 'Jakarta Music Festival',
    description: 'Managing 6,500+ multi-tier concert attendees across 4 outdoor stages.',
    to: '/case-studies/jakarta-music-festival',
  },
  {
    label: 'Jakarta Running Festival',
    description: 'Coordinating 10,000 runners with QR race pack collection and bag drop.',
    to: '/case-studies/jakarta-running-festival',
  },
  {
    label: 'Creative Conference 2027',
    description: 'Hybrid auditorium seating, breakout tracks, and digital certificates.',
    to: '/case-studies/creative-conference-2027',
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function HotFlameIcon({ className = 'h-4 w-4' }: { className?: string }) {
  const uid = useId();
  const outerGradId = `${uid}-flame-outer`;
  const innerGradId = `${uid}-flame-inner`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0 overflow-visible`}
    >
      <defs>
        <linearGradient id={outerGradId} x1="12" y1="22" x2="12" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF2E00" />
          <stop offset="48%" stopColor="#FF6B00" />
          <stop offset="100%" stopColor="#FFC700" />
        </linearGradient>
        <linearGradient id={innerGradId} x1="12" y1="21" x2="12" y2="9" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9E00" />
          <stop offset="55%" stopColor="#FFE14D" />
          <stop offset="100%" stopColor="#FFFBE0" />
        </linearGradient>
      </defs>
      <circle cx="15.5" cy="5.5" r="1.25" fill="#FFD43B" className="tixfly-flame-spark" />
      <path
        className="tixfly-flame-outer"
        d="M12.3 2.1C12.8 5.2 10.6 7.3 9.7 9.1C8.8 10.9 9.2 12.4 9.2 12.4C7.9 11.4 7.7 9.5 7.7 9.5C5.6 11.2 4.8 13.7 5.2 16.2C5.7 19.3 8.5 21.6 12 21.6C15.9 21.6 19 18.6 19 14.7C19 10.4 15.8 6.4 12.3 2.1Z"
        fill={`url(#${outerGradId})`}
      />
      <path
        className="tixfly-flame-inner"
        d="M12.2 10.1C12.3 12 11.1 13.1 10.7 14.3C10.3 15.4 10.7 16.4 10.7 16.4C9.9 15.9 9.8 14.8 9.8 14.8C8.8 15.7 8.5 17 8.9 18.3C9.4 19.7 10.6 20.6 12.1 20.6C14 20.6 15.5 19.1 15.5 17.2C15.5 14.8 13.9 12.4 12.2 10.1Z"
        fill={`url(#${innerGradId})`}
      />
    </svg>
  );
}

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const isHeroPage =
    location.pathname === '/' ||
    location.pathname === '/events' ||
    /^\/products\/[^/]+$/.test(location.pathname);
  const [scrolled, setScrolled] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileProductsOpen, setMobileProductsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() =>
    getCurrentOrganizer(),
  );
  const closeTimerRef = useRef<number | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const { isDark, toggleTheme } = useThemeMode();
  const { isId } = useLanguage();
  const { openLoginModal } = useAuthModal();
  const { signOutUser } = useLiveEventAuth();
  const { triggerLogoReturnHome } = usePageTransition();

  const solutionsMenu: DropdownItem[] = isId
    ? [
        {
          label: 'Ekosistem Ticketing',
          description: 'Mesin tiket inti wajib dengan kuota real-time dan penerbitan QR instan.',
          to: '/solutions#ecosystem',
        },
        {
          label: 'Katalog Penemuan Event',
          description: 'Marketplace publik agar pengunjung mudah menemukan & membeli tiket tanpa login.',
          to: '/solutions#discovery',
        },
        {
          label: 'Add-on Modular',
          description: 'Scan QR gate, race pack collection, bag drop, POS, dan denah kursi.',
          to: '/solutions#addons',
        },
      ]
    : SOLUTIONS_MENU;

  const caseStudiesMenu: DropdownItem[] = isId
    ? [
        {
          label: 'Jakarta Music Festival',
          description: 'Mengelola 6.500+ pengunjung konser multi-tier di 4 panggung outdoor.',
          to: '/case-studies/jakarta-music-festival',
        },
        {
          label: 'Jakarta Running Festival',
          description: 'Mengatur 10.000 pelari dengan race pack collection QR dan bag drop.',
          to: '/case-studies/jakarta-running-festival',
        },
        {
          label: 'Creative Conference 2027',
          description: 'Kursi auditorium hybrid, kelas breakout, dan sertifikat digital otomatis.',
          to: '/case-studies/creative-conference-2027',
        },
      ]
    : CASE_STUDIES_MENU;

  useEffect(() => {
    const syncAuth = () => {
      setOrganizer(getCurrentOrganizer());
      setAvatarFailed(false);
    };
    window.addEventListener('tixfly-auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('tixfly-auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMobileProductsOpen(false);
    setActiveDropdown(null);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  const handleLogout = () => {
    logoutOrganizer();
    void signOutUser();
    setAccountOpen(false);
    setMobileOpen(false);
    toast.success(isId ? 'Berhasil keluar.' : 'Signed out successfully.');
    if (location.pathname.startsWith('/organizer')) {
      navigate('/');
    }
  };

  const displayName = organizer?.picName || organizer?.clientName || 'Account';
  const avatarInitials = getInitials(displayName);

  const useLightText = isHeroPage && !scrolled && !mobileOpen;

  const openMenu = (name: string) => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setActiveDropdown(name);
  };

  const closeMenuImmediately = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setActiveDropdown(null);
  };

  const scheduleClose = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setActiveDropdown(null), 160);
  };

  const headerBgClasses = useLightText
    ? 'bg-transparent border-b border-transparent'
    : 'bg-surface/95 backdrop-blur-md border-b border-border shadow-[0_4px_24px_-16px_rgba(0,0,0,0.12)]';

  const centerPillBgClasses = useLightText
    ? 'bg-white/25 backdrop-blur-md border border-white/30'
    : 'bg-surface2/90 border border-border/80';

  const centerPillTextClasses = useLightText ? 'text-white' : 'text-ink';

  const activeItemClasses = useLightText
    ? 'bg-white text-black shadow-xs'
    : 'bg-surface text-brand shadow-xs';

  const openDropdownClasses = useLightText
    ? 'bg-white/20 text-white'
    : 'bg-surface/80 text-brand';

  const idleItemClasses = useLightText
    ? 'text-white/95 hover:text-white hover:bg-white/15'
    : 'text-ink/80 hover:text-brand hover:bg-surface/70';

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${headerBgClasses}`}
      />
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:px-10">
        {/* Zone 1: Brand wordmark */}
        <Link
          to="/"
          onClick={triggerLogoReturnHome}
          aria-label="TixFly Home"
          className="inline-flex h-11 shrink-0 items-center justify-self-start rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <TixFlyLogo
            variant={useLightText ? 'light' : 'dark'}
            className="translate-y-[1.5px]"
          />
        </Link>

        {/* Zone 2: Floating rounded navigation container */}
        <nav
          aria-label="Primary navigation"
          className={`relative hidden lg:flex lg:justify-self-center h-11 items-center gap-1.5 rounded-full px-2 transition-colors duration-200 ${centerPillTextClasses}`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 -z-10 rounded-full transition-colors duration-200 ${centerPillBgClasses}`}
          />
          {/* Solutions */}
          <div
            className="relative"
            onMouseEnter={() => openMenu('solutions')}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              onClick={() =>
                setActiveDropdown((prev) => (prev === 'solutions' ? null : 'solutions'))
              }
              aria-expanded={activeDropdown === 'solutions'}
              className={`inline-flex h-[30px] items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                location.pathname === '/solutions'
                  ? activeItemClasses
                  : activeDropdown === 'solutions'
                    ? openDropdownClasses
                    : idleItemClasses
              }`}
            >
              <span>{isId ? 'Solusi' : 'Solutions'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  activeDropdown === 'solutions' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              aria-hidden={activeDropdown !== 'solutions'}
              className={`absolute left-0 top-full mt-3 w-[340px] origin-top-left transform-gpu rounded-[24px] border border-border bg-surface p-2 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.18)] transition-[opacity,transform,visibility] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
                activeDropdown === 'solutions'
                  ? 'pointer-events-auto visible translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none invisible translate-y-1.5 scale-[0.985] opacity-0'
              }`}
            >
              {solutionsMenu.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  tabIndex={activeDropdown === 'solutions' ? 0 : -1}
                  className="block rounded-[16px] px-4 py-3 transition-colors hover:bg-soft-purple"
                >
                  <p className="text-sm font-semibold text-ink">{item.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          {/* Product */}
          <div
            className="relative"
            onMouseEnter={() => openMenu('product')}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              onClick={() => {
                setActiveDropdown((prev) => (prev === 'product' ? null : 'product'));
              }}
              aria-expanded={activeDropdown === 'product'}
              className={`inline-flex h-[30px] items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                location.pathname.startsWith('/products')
                  ? activeItemClasses
                  : activeDropdown === 'product'
                    ? openDropdownClasses
                    : idleItemClasses
              }`}
            >
              <span>{isId ? 'Produk' : 'Product'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  activeDropdown === 'product' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              aria-hidden={activeDropdown !== 'product'}
              className={`absolute left-0 top-full mt-3 max-h-[78vh] w-[368px] origin-top-left transform-gpu overflow-y-auto rounded-[24px] border border-border bg-surface p-2 text-ink shadow-[0_22px_48px_-14px_rgba(0,0,0,0.22)] transition-[opacity,transform,visibility] duration-220 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform] ${
                activeDropdown === 'product'
                  ? 'pointer-events-auto visible translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none invisible translate-y-2 scale-[0.975] opacity-0'
              }`}
            >
              <div className="space-y-0.5">
                {TIXFLY_PRODUCTS.map((product) => (
                  <Link
                    key={product.slug}
                    to={`/products/${product.slug}`}
                    onMouseEnter={() => preloadImages([product.heroImage])}
                    onClick={closeMenuImmediately}
                    tabIndex={activeDropdown === 'product' ? 0 : -1}
                    className={`block rounded-[16px] px-4 py-2.5 transition-[background-color,transform] duration-150 ease-out hover:translate-x-0.5 hover:bg-soft-purple ${
                      location.pathname === `/products/${product.slug}`
                        ? 'bg-soft-purple/75'
                        : ''
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">{product.name}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {product.subtitle}
                    </p>
                  </Link>
                ))}
              </div>
              <div className="mt-1.5 border-t border-border pt-1.5">
                <Link
                  to="/products"
                  onClick={closeMenuImmediately}
                  tabIndex={activeDropdown === 'product' ? 0 : -1}
                  className="flex items-center justify-between rounded-[14px] px-4 py-2.5 text-sm font-bold text-brand transition-colors hover:bg-soft-purple dark:text-lime"
                >
                  <span>
                    {isId
                      ? `Lihat Semua ${TIXFLY_PRODUCTS.length} Produk`
                      : `View All ${TIXFLY_PRODUCTS.length} Products`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Case Studies */}
          <div
            className="relative"
            onMouseEnter={() => openMenu('case-studies')}
            onMouseLeave={scheduleClose}
          >
            <button
              type="button"
              onClick={() =>
                setActiveDropdown((prev) =>
                  prev === 'case-studies' ? null : 'case-studies',
                )
              }
              aria-expanded={activeDropdown === 'case-studies'}
              className={`inline-flex h-[30px] items-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                location.pathname.startsWith('/case-studies')
                  ? activeItemClasses
                  : activeDropdown === 'case-studies'
                    ? openDropdownClasses
                    : idleItemClasses
              }`}
            >
              <span>{isId ? 'Studi Kasus' : 'Case Studies'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${
                  activeDropdown === 'case-studies' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              aria-hidden={activeDropdown !== 'case-studies'}
              className={`absolute left-0 top-full mt-3 w-[340px] origin-top-left transform-gpu rounded-[24px] border border-border bg-surface p-2 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.18)] transition-[opacity,transform,visibility] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-[opacity,transform] ${
                activeDropdown === 'case-studies'
                  ? 'pointer-events-auto visible translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none invisible translate-y-1.5 scale-[0.985] opacity-0'
              }`}
            >
              {caseStudiesMenu.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  tabIndex={activeDropdown === 'case-studies' ? 0 : -1}
                  className="block rounded-[16px] px-4 py-3 transition-colors hover:bg-soft-purple"
                >
                  <p className="text-sm font-semibold text-ink">{item.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>
                </Link>
              ))}
            </div>
          </div>

          <Link
            to="/events"
            className={`inline-flex h-[30px] items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
              location.pathname.startsWith('/events')
                ? activeItemClasses
                : idleItemClasses
            }`}
          >
            <HotFlameIcon className="h-[15px] w-[15px]" />
            <span>Event</span>
          </Link>

          <Link
            to="/blog"
            className={`inline-flex h-[30px] items-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
              location.pathname === '/blog' ? activeItemClasses : idleItemClasses
            }`}
          >
            Blog
          </Link>

          <Link
            to="/about"
            className={`inline-flex h-[30px] items-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
              location.pathname === '/about' ? activeItemClasses : idleItemClasses
            }`}
          >
            {isId ? 'Tentang Kami' : 'About Us'}
          </Link>
        </nav>

        {/* Zone 3: Right actions — theme switcher + EN/ID flag switcher + Log In or circular Account Avatar */}
        <div className="hidden h-11 shrink-0 items-center gap-2 lg:flex lg:justify-self-end">
          <ThemeToggleButton
            isDark={isDark}
            onToggle={toggleTheme}
            useLightSurface={useLightText}
          />
          <LanguageToggleButton useLightSurface={useLightText} />
          {organizer ? (
            <div ref={accountRef} className="relative flex h-11 items-center">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                aria-label={displayName}
                title={displayName}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full shrink-0 transition-all duration-200 ${
                  useLightText
                    ? 'border border-white/30 bg-white/20 text-white backdrop-blur-md hover:bg-white/30'
                    : 'border border-border bg-surface text-ink shadow-xs hover:border-brand/50'
                } ${accountOpen ? 'ring-2 ring-lime/60' : ''}`}
              >
                {organizer.avatarUrl && !avatarFailed ? (
                  <img
                    src={organizer.avatarUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-lime/45"
                  />
                ) : (
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand to-deep-purple text-xs font-extrabold text-lime ring-2 ring-lime/40">
                    {avatarInitials}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {accountOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-full mt-3 w-[264px] rounded-[24px] border border-border bg-surface p-2 text-ink shadow-[0_20px_48px_-14px_rgba(0,0,0,0.3)]"
                  >
                    <div className="border-b border-border px-3.5 py-3">
                      <p className="truncate text-sm font-extrabold text-ink">
                        {organizer.clientName}
                      </p>
                      <p className="truncate text-xs text-muted">
                        PIC: {organizer.picName} · {organizer.email}
                      </p>
                    </div>

                    <div className="py-1.5 space-y-0.5">
                      <Link
                        to="/organizer"
                        className="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-soft-purple hover:text-brand dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-brand dark:text-lime" />
                        <span>{isId ? 'Dashboard Organizer' : 'Organizer Dashboard'}</span>
                      </Link>
                      <Link
                        to="/organizer?tab=cms"
                        className="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-soft-purple hover:text-brand dark:hover:text-white"
                      >
                        <Settings2 className="h-4 w-4 text-brand dark:text-lime" />
                        <span>{isId ? 'Kelola Konten (CMS)' : 'Content Manager (CMS)'}</span>
                      </Link>
                      <Link
                        to="/create-event"
                        className="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-soft-purple hover:text-brand dark:hover:text-white"
                      >
                        <PlusCircle className="h-4 w-4 text-brand dark:text-lime" />
                        <span>{isId ? 'Buat Event Baru' : 'Create New Event'}</span>
                      </Link>
                      <Link
                        to="/ticket-builder"
                        className="flex items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-soft-purple hover:text-brand dark:hover:text-white"
                      >
                        <Printer className="h-4 w-4 text-brand dark:text-lime" />
                        <span>Ticket Builder</span>
                      </Link>
                    </div>

                    <div className="border-t border-border pt-1.5">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-[14px] px-3.5 py-2.5 text-sm font-semibold text-red-500 transition-colors hover:bg-red-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>{isId ? 'Keluar' : 'Log Out'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <MagneticWrap maxOffset={7} strength={0.2}>
              <button
                type="button"
                onClick={openLoginModal}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-[13px] font-semibold text-white whitespace-nowrap shrink-0 shadow-[0_6px_18px_-6px_rgba(96,67,232,0.55)] transition-all duration-200 hover:bg-brand-hover active:scale-[0.98]"
              >
                <span>{isId ? 'Masuk' : 'Log In'}</span>
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </MagneticWrap>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex h-11 items-center gap-2 lg:hidden">
          <ThemeToggleButton
            isDark={isDark}
            onToggle={toggleTheme}
            useLightSurface={useLightText}
          />
          <LanguageToggleButton useLightSurface={useLightText} />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              useLightText
                ? 'bg-white/20 text-white backdrop-blur-md'
                : 'bg-surface2 text-ink'
            }`}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="border-b border-border bg-surface px-4 pb-6 pt-3 shadow-lg lg:hidden"
          >
            <nav className="flex flex-col space-y-1">
              <Link
                to="/solutions"
                className={`flex h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                  location.pathname === '/solutions'
                    ? 'bg-soft-purple text-brand'
                    : 'text-ink hover:bg-surface2'
                }`}
              >
                {isId ? 'Solusi' : 'Solutions'}
              </Link>

              {/* Mobile Product Accordion (right after Solutions) */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileProductsOpen((prev) => !prev);
                  }}
                  aria-expanded={mobileProductsOpen}
                  className={`flex h-11 w-full items-center justify-between rounded-full px-4 text-sm font-semibold transition-colors ${
                    location.pathname.startsWith('/products')
                      ? 'bg-soft-purple text-brand'
                      : 'text-ink hover:bg-surface2'
                  }`}
                >
                  <span>{isId ? 'Produk' : 'Product'}</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      mobileProductsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {mobileProductsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="mt-1 ml-3 flex flex-col space-y-1 border-l border-border pl-3 pb-1">
                        {TIXFLY_PRODUCTS.map((product) => (
                          <Link
                            key={product.slug}
                            to={`/products/${product.slug}`}
                            onClick={() => setMobileOpen(false)}
                            className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                              location.pathname === `/products/${product.slug}`
                                ? 'bg-soft-purple text-brand'
                                : 'text-muted hover:bg-surface2 hover:text-ink'
                            }`}
                          >
                            {product.name}
                          </Link>
                        ))}
                        <Link
                          to="/products"
                          onClick={() => setMobileOpen(false)}
                          className="rounded-full px-3.5 py-2 text-xs font-bold text-brand dark:text-lime"
                        >
                          {isId
                            ? `Semua ${TIXFLY_PRODUCTS.length} Produk →`
                            : `All ${TIXFLY_PRODUCTS.length} Products →`}
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {[
                { label: isId ? 'Studi Kasus' : 'Case Studies', to: '/case-studies' },
                { label: 'Event', to: '/events' },
                { label: 'Blog', to: '/blog' },
                { label: isId ? 'Tentang Kami' : 'About Us', to: '/about' },
                { label: isId ? 'Kontak' : 'Contact', to: '/contact' },
              ].map((link) => {
                const isActive =
                  link.to === '/events'
                    ? location.pathname.startsWith('/events')
                    : location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-soft-purple text-brand'
                        : 'text-ink hover:bg-surface2'
                    }`}
                  >
                    {link.to === '/events' && <HotFlameIcon className="h-4 w-4" />}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4">
              {organizer ? (
                <>
                  <div className="flex items-center gap-3 rounded-[18px] border border-border bg-surface2/60 p-3">
                    {organizer.avatarUrl && !avatarFailed ? (
                      <img
                        src={organizer.avatarUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-lime/40"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-deep-purple text-xs font-extrabold text-lime">
                        {avatarInitials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">{displayName}</p>
                      <p className="truncate text-xs text-muted">{organizer.clientName}</p>
                    </div>
                  </div>
                  <Link
                    to="/organizer"
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>{isId ? 'Dashboard Organizer' : 'Organizer Dashboard'}</span>
                  </Link>
                  <Link
                    to="/create-event"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-lime text-sm font-bold text-black hover:opacity-95"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>{isId ? 'Buat Event Baru' : 'Create Event'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-11 items-center justify-center gap-2 rounded-full border border-red-500/30 text-sm font-semibold text-red-500"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{isId ? 'Keluar' : 'Log Out'}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openLoginModal();
                    }}
                    className="flex h-11 items-center justify-center rounded-full border border-brand/30 bg-surface text-sm font-semibold text-brand"
                  >
                    {isId ? 'Masuk' : 'Log In'}
                  </button>
                  <Link
                    to="/create-event"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    <span>{isId ? 'Buat Event' : 'Create Event'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
