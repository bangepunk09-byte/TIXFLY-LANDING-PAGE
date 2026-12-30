import { Link } from 'react-router-dom';
import { useCmsData } from '../hooks/useCmsData';
import { localizeDefaultSiteCopy, useLanguage } from '../lib/i18n';
import { useAuthModal } from './LoginModal';
import { usePageTransition } from './PageTransition';
import { TixFlyLogo } from './TixFlyLogo';

export function Footer() {
  const { openLoginModal } = useAuthModal();
  const { triggerLogoReturnHome } = usePageTransition();
  const cms = useCmsData();
  const { isId } = useLanguage();
  const copy = localizeDefaultSiteCopy(cms.siteCopy, isId);
  return (
    <footer className="border-t border-border bg-surface text-ink">
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Link
              to="/"
              onClick={triggerLogoReturnHome}
              aria-label="TixFly Home"
              className="inline-block rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <TixFlyLogo variant="dark" />
            </Link>
            <p className="mt-4 text-[11px] font-bold tracking-[0.08em] text-brand uppercase">
              {isId ? 'Ubah cara lama. Buat segalanya bergerak cepat.' : 'Break the ordinary. Keep things moving.'}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {isId
                ? 'Satu ekosistem ticketing terhubung untuk penyelenggara dan pengunjung — mulai dari tiket inti, tambah modul add-on saat dibutuhkan.'
                : 'One connected event ticketing ecosystem for organizers and attendees — ticketing first, modular add-ons whenever you need them.'}
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                title="Instagram"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2/50 text-muted transition-all hover:border-brand hover:bg-brand/10 hover:text-brand dark:hover:text-lime dark:hover:border-lime/50 dark:hover:bg-lime/10"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                title="LinkedIn"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2/50 text-muted transition-all hover:border-brand hover:bg-brand/10 hover:text-brand dark:hover:text-lime dark:hover:border-lime/50 dark:hover:bg-lime/10"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                </svg>
              </a>
              <a
                href="https://threads.net"
                target="_blank"
                rel="noreferrer"
                aria-label="Threads"
                title="Threads"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2/50 text-muted transition-all hover:border-brand hover:bg-brand/10 hover:text-brand dark:hover:text-lime dark:hover:border-lime/50 dark:hover:bg-lime/10"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221Z" />
                </svg>
              </a>
              <a
                href="https://tiktok.com"
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
                title="TikTok"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2/50 text-muted transition-all hover:border-brand hover:bg-brand/10 hover:text-brand dark:hover:text-lime dark:hover:border-lime/50 dark:hover:bg-lime/10"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-ink uppercase">
              {isId ? 'Produk' : 'Products'}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <Link to="/products/tixfly-close-loop" className="transition-colors hover:text-brand">
                  TixFly Close Loop
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-gamification" className="transition-colors hover:text-brand">
                  TixFly Gamification
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-sport-mode" className="transition-colors hover:text-brand">
                  TixFly Sport Mode
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-seatmap" className="transition-colors hover:text-brand">
                  TixFly Seatmap
                </Link>
              </li>
              <li>
                <Link to="/products/posfly" className="transition-colors hover:text-brand">
                  POSFly
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-handover" className="transition-colors hover:text-brand">
                  TixFly Handover
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-photo-tagging" className="transition-colors hover:text-brand">
                  TixFly Photo Tagging
                </Link>
              </li>
              <li>
                <Link to="/products/tixfly-anti-forgery-id" className="transition-colors hover:text-brand">
                  TixFly Anti Forgery ID
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-ink uppercase">
              {isId ? 'Solusi' : 'Solutions'}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <Link to="/industries" className="transition-colors hover:text-brand">
                  Music & Concerts
                </Link>
              </li>
              <li>
                <Link to="/events?category=Arena%20%26%20Sports" className="transition-colors hover:text-brand">
                  Arena & Sports
                </Link>
              </li>
              <li>
                <Link to="/events?category=Conference%20%26%20Seminars" className="transition-colors hover:text-brand">
                  {isId ? 'Konferensi' : 'Conferences'}
                </Link>
              </li>
              <li>
                <Link to="/events?category=Exhibitions%20%26%20Expos" className="transition-colors hover:text-brand">
                  Exhibitions & Expos
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-ink uppercase">
              {isId ? 'Blog & Panduan' : 'Blog & Guides'}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <Link to="/blog" className="transition-colors hover:text-brand">
                  TixFly Blog
                </Link>
              </li>
              <li>
                <Link to="/events" className="transition-colors hover:text-brand">
                  {isId ? 'Temukan Event' : 'Discover Events'}
                </Link>
              </li>
              <li>
                <Link to="/case-studies/jakarta-music-festival" className="transition-colors hover:text-brand">
                  {isId ? 'Studi Kasus: JMF' : 'Case Study: JMF'}
                </Link>
              </li>
              <li>
                <Link to="/case-studies/jakarta-running-festival" className="transition-colors hover:text-brand">
                  {isId ? 'Studi Kasus: JRF' : 'Case Study: JRF'}
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openLoginModal}
                  className="transition-colors hover:text-brand"
                >
                  {isId ? 'Login Organizer' : 'Organizer Login'}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-ink uppercase">
              {isId ? 'Perusahaan' : 'Company'}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <Link to="/about" className="transition-colors hover:text-brand">
                  {isId ? 'Tentang Kami' : 'About Us'}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-brand">
                  {isId ? 'Kontak' : 'Contact'}
                </Link>
              </li>
              <li>
                <Link to="/about#terms" className="transition-colors hover:text-brand">
                  {isId ? 'Syarat & Ketentuan' : 'Terms & Conditions'}
                </Link>
              </li>
              <li>
                <Link to="/about#privacy" className="transition-colors hover:text-brand">
                  {isId ? 'Kebijakan Privasi' : 'Privacy Policy'}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 text-xs text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} TixFly. {isId ? 'Hak cipta dilindungi.' : 'All rights reserved.'}</p>
          <p className="text-[11px] font-medium">
            {copy.footerTagline}
          </p>
        </div>
      </div>
    </footer>
  );
}
