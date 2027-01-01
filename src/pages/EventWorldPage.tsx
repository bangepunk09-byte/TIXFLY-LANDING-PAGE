import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EventWorldGame } from '../components/EventWorldGame';
import { useLanguage } from '../lib/i18n';

export function EventWorldPage() {
  const { isId } = useLanguage();

  return (
    <main className="min-h-screen bg-bg pb-14 pt-[90px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-brand dark:text-lime">
              {isId ? 'Simulator Ekosistem TixFly 3D' : 'TixFly 3D Ecosystem Simulator'}
            </p>
            <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {isId
                ? 'Simulasi Cara Kerja Ekosistem TixFly di Lapangan'
                : 'See How TixFly Powers Your Live Event in 3D'}
            </h1>
            <p className="mt-0.5 text-xs text-muted sm:text-sm">
              {isId
                ? 'Pilih kategori & venue, lalu arahkan kursor ke bangunan 3D (POSFly, Gate QR, Close-Loop, Gamification, dll) untuk melihat transaksi pengunjung, poin, dan dampak terukurnya.'
                : 'Pick your event category and venue, then hover any 3D station to inspect live visitor purchases, points collected, and measurable operational impact.'}
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition-colors hover:border-brand hover:text-brand whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
            <span>{isId ? 'Lihat Katalog Produk' : 'Explore Product Catalog'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <EventWorldGame />
      </div>
    </main>
  );
}
