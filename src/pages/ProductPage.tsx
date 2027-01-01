import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Grid2x2,
  Layers,
  LayoutGrid,
  ShieldCheck,
  Store,
  Timer,
  Wallet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useParams } from 'react-router-dom';
import { AntiForgeryLiveDemo } from '../components/AntiForgeryLiveDemo';
import { GamificationLiveDemo } from '../components/GamificationLiveDemo';
import { HandoverLiveDemo } from '../components/HandoverLiveDemo';
import { PhotoTaggingLiveDemo } from '../components/PhotoTaggingLiveDemo';
import { ScrollReveal } from '../components/ScrollReveal';
import { SeatmapLiveDemo } from '../components/SeatmapLiveDemo';
import { preloadImages, SmoothImage } from '../components/SmoothImage';
import { TIXFLY_PRODUCTS, getProductBySlug } from '../data/products';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';

function getProductIcon(slug: string) {
  switch (slug) {
    case 'tixfly-close-loop':
      return Wallet;
    case 'tixfly-gamification':
      return Award;
    case 'tixfly-sport-mode':
      return Timer;
    case 'tixfly-seatmap':
      return Grid2x2;
    case 'tixfly-handover':
      return ArrowLeftRight;
    case 'tixfly-photo-tagging':
      return Camera;
    case 'tixfly-anti-forgery-id':
      return ShieldCheck;
    case 'posfly':
    default:
      return Store;
  }
}

export function ProductPage() {
  const { slug } = useParams();
  const { isId } = useLanguage();
  const cms = useCmsData();
  const activeProduct = getProductBySlug(slug);
  const prevSlugRef = useRef<string | undefined>(activeProduct?.slug);
  const [prevSlug, setPrevSlug] = useState<string | undefined>(undefined);
  const [demoReady, setDemoReady] = useState(false);

  useEffect(() => {
    if (activeProduct?.slug && activeProduct.slug !== prevSlugRef.current) {
      setPrevSlug(prevSlugRef.current);
      prevSlugRef.current = activeProduct.slug;
    }
  }, [activeProduct?.slug]);

  // Defer heavy interactive below-the-fold Live Demos by 2 frames so the hero opens at a locked 60fps
  useEffect(() => {
    if (!activeProduct?.slug) return;
    setDemoReady(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setDemoReady(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [activeProduct?.slug]);

  if (!activeProduct) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[112px]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          {/* Header */}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                {isId ? 'Ekosistem Produk TixFly' : 'TixFly Product Suite'}
              </p>
              <h1 className="mt-2 text-[clamp(2.15rem,4vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
                {isId
                  ? 'Satu Ekosistem Event, Delapan Modul Produk Terhubung.'
                  : 'One Event Ecosystem, Eight Connected Products.'}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
                {isId
                  ? 'Mulai dari ticketing inti, lalu aktifkan pembayaran cashless, gamifikasi, operasi event olahraga, denah kursi, POS tenant, serah terima tiket resmi, AI photo tagging, hingga deteksi E-KTP Anti Forgery ID.'
                  : 'Start with core ticketing, then activate cashless wallets, gamification, sports event operations, seatmaps, event POS, verified ticket handover, AI photo tagging, and Anti Forgery ID verification.'}
              </p>
            </div>

            <Link
              to="/create-event"
              className="inline-flex h-11 w-fit shrink-0 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(96,67,232,0.55)] transition-all hover:bg-brand-hover"
            >
              <span>{isId ? 'Buat Event Sekarang' : 'Create Event Now'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* 5 Products Overview Grid */}
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {TIXFLY_PRODUCTS.map((product, idx) => {
              const Icon = getProductIcon(product.slug);
              return (
                <ScrollReveal key={product.slug} delay={Math.min((idx % 6) * 0.05, 0.25)} className="h-full">
                  <Link
                    to={`/products/${product.slug}`}
                    onMouseEnter={() => preloadImages([product.heroImage])}
                    className="tixfly-card group flex h-full flex-col overflow-hidden transition-all"
                  >
                    <div className="relative aspect-[16/9] overflow-hidden bg-[#171236]">
                      <SmoothImage
                        src={product.heroImage}
                        alt={product.heroAlt}
                        referrerPolicy="no-referrer"
                        wrapperClassName="h-full w-full"
                        className="h-full w-full object-cover object-right transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#130E2E]/75 via-transparent to-transparent"
                        aria-hidden="true"
                      />
                      <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-lime backdrop-blur-md">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? product.classification.id : product.classification.en}</span>
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-extrabold tracking-tight text-ink transition-colors group-hover:text-brand dark:group-hover:text-lime">
                          {product.name}
                        </h2>
                        <span className="rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold tabular-nums text-muted shrink-0">
                          {product.features.length} {isId ? 'Fitur' : 'Features'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-brand dark:text-lime/90">
                        {product.subtitle}
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-muted">
                        {isId ? product.summary.id : product.summary.en}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {product.features.slice(0, 3).map((feat) => (
                          <span
                            key={feat.title}
                            className="rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-semibold text-ink/85"
                          >
                            {feat.title}
                          </span>
                        ))}
                        {product.features.length > 3 && (
                          <span className="rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-semibold text-muted">
                            +{product.features.length - 3}
                          </span>
                        )}
                      </div>

                      <div className="mt-auto pt-5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand dark:text-white">
                          <span>{isId ? 'Lihat Detail Produk' : 'Explore Product Detail'}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                    </div>
                  </Link>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  const ActiveIcon = getProductIcon(activeProduct.slug);
  const relatedStudy = activeProduct.relatedCaseStudy
    ? cms.caseStudies.find((c) => c.slug === activeProduct.relatedCaseStudy?.slug)
    : undefined;
  const featureGridCols =
    activeProduct.features.length === 8
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : 'sm:grid-cols-2 lg:grid-cols-3';

  return (
    <main className="min-h-screen bg-bg pb-24">
      {/* Full-bleed Photographic Hero matching Homepage Hero composition */}
      <section className="relative flex min-h-[580px] w-full flex-col justify-between overflow-hidden bg-[#171236] lg:min-h-[640px]">
        {/* Stacked seamless background photo crossfade (true smooth fade + gentle settle, zero hard-cut) */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {TIXFLY_PRODUCTS.map((item) => {
            const isActive = item.slug === activeProduct.slug;
            const isPrev = Boolean(prevSlug && item.slug === prevSlug && prevSlug !== activeProduct.slug);
            if (!isActive && !isPrev) return null;
            const isSwitching = Boolean(prevSlug && prevSlug !== activeProduct.slug);
            return (
              <motion.div
                key={item.slug}
                initial={
                  isActive
                    ? { opacity: isSwitching ? 0 : 0.85, scale: 1.04 }
                    : { opacity: 1, scale: 1 }
                }
                animate={{
                  opacity: 1,
                  scale: isActive ? 1 : 1.02,
                }}
                transition={{
                  opacity: isActive
                    ? { duration: isSwitching ? 0.45 : 0.36, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0.2 },
                  scale: { duration: 0.85, ease: [0.22, 1, 0.36, 1] },
                }}
                style={{ zIndex: isActive ? 2 : 1 }}
                className="absolute inset-0 will-change-[opacity,transform]"
              >
                <SmoothImage
                  src={item.heroImage}
                  alt={item.heroAlt}
                  shimmer={false}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  wrapperClassName="h-full w-full"
                  className="h-full w-full object-cover object-right lg:object-[70%_35%]"
                />
              </motion.div>
            );
          })}
        </div>

        {/* Directional gradient scrims for crisp left-side legibility + bright right-side photography */}
        <div
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[#130E2E]/95 via-[#171236]/72 to-[#1D154B]/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[#130E2E]/75 via-transparent to-[#110C2B]/85"
          aria-hidden="true"
        />

        {/* Hero Foreground Container */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between px-4 pb-12 pt-[100px] sm:px-6 lg:px-10 lg:pb-14 lg:pt-[104px]">
          {/* Top Bar: All Products Pill */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/products"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 text-xs font-semibold text-white whitespace-nowrap backdrop-blur-md transition-colors hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Semua Produk' : 'All Products'}</span>
            </Link>
          </div>

          {/* Left-aligned Hero Copy & Action Buttons */}
          <div className="mt-12 max-w-2xl">
            <motion.div
              key={activeProduct.slug}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="will-change-[opacity,transform]"
            >
                <div className="inline-flex items-center gap-2 rounded-full border border-lime/35 bg-lime/15 px-3.5 py-1.5 text-xs font-bold text-lime backdrop-blur-xs">
                  <ActiveIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? activeProduct.classification.id : activeProduct.classification.en}</span>
                </div>

                <h1 className="mt-4 text-[clamp(2.35rem,4.5vw,3.9rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-white">
                  {activeProduct.name}
                </h1>
                <p className="mt-2.5 text-base font-bold text-lime sm:text-xl">
                  {activeProduct.subtitle}
                </p>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
                  {isId ? activeProduct.summary.id : activeProduct.summary.en}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to={
                      activeProduct.slug === 'posfly'
                        ? `/purchase?product=${activeProduct.slug}&mode=standalone`
                        : `/purchase?product=${activeProduct.slug}`
                    }
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-black whitespace-nowrap shadow-lg transition-all duration-200 hover:bg-lime active:scale-[0.98]"
                  >
                    <span>
                      {activeProduct.slug === 'posfly'
                        ? isId
                          ? 'Beli & Aktifkan POSFly'
                          : 'Activate POSFly Now'
                        : isId
                          ? 'Beli & Aktifkan Modul'
                          : 'Activate Module Now'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>

                  <Link
                    to="/contact"
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white whitespace-nowrap shadow-[0_10px_28px_-8px_rgba(96,67,232,0.75)] transition-all duration-200 hover:bg-brand-hover active:scale-[0.98]"
                  >
                    <span>Request Demo</span>
                  </Link>
                </div>
              </motion.div>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6 lg:px-10">
        <motion.div
          key={activeProduct.slug}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
          className="will-change-[opacity,transform]"
        >
            {/* Core Value + Ideal Event Categories Strip */}
            <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="tixfly-card flex flex-col justify-center bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white sm:p-7">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-lime">
                  Core Value
                </p>
                <p className="mt-2 text-xl font-extrabold leading-snug tracking-tight text-white sm:text-2xl">
                  {activeProduct.coreValue}
                </p>
              </div>

              <div className="tixfly-card flex flex-col justify-center p-6 sm:p-7">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                  {isId ? 'Cocok Untuk Format Event' : 'Ideal For Event Formats'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeProduct.idealFor.map((category) => (
                    <Link
                      key={category}
                      to={`/events?category=${encodeURIComponent(category)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 py-1.5 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-brand hover:bg-soft-purple hover:text-brand dark:hover:text-lime"
                    >
                      <LayoutGrid className="h-3 w-3 text-brand dark:text-lime" aria-hidden="true" />
                      <span>{category}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {demoReady && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeProduct.slug === 'tixfly-gamification' && <GamificationLiveDemo />}
                {activeProduct.slug === 'tixfly-handover' && <HandoverLiveDemo />}
                {activeProduct.slug === 'tixfly-photo-tagging' && <PhotoTaggingLiveDemo />}
                {activeProduct.slug === 'tixfly-seatmap' && <SeatmapLiveDemo />}
                {activeProduct.slug === 'tixfly-anti-forgery-id' && <AntiForgeryLiveDemo />}
              </motion.div>
            )}

            {/* Core Capabilities Grid */}
            <section className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                    {isId ? 'Kapabilitas Modul' : 'Module Capabilities'}
                  </p>
                  <h2 className="mt-1.5 text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold tracking-[-0.025em] text-ink">
                    {isId ? activeProduct.featuresHeading.id : activeProduct.featuresHeading.en}
                  </h2>
                </div>
                <span className="rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-bold tabular-nums text-muted">
                  {activeProduct.features.length} {isId ? 'Kapabilitas Inti' : 'Core Capabilities'}
                </span>
              </div>

              <div className={`mt-6 grid gap-5 ${featureGridCols}`}>
                {activeProduct.features.map((feature, idx) => (
                  <ScrollReveal key={feature.title} delay={Math.min(idx * 0.05, 0.25)} className="h-full">
                    <div className="tixfly-card flex h-full flex-col p-6">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-soft-purple text-xs font-extrabold tabular-nums text-brand dark:bg-lime/15 dark:text-lime">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <CheckCircle2 className="h-4 w-4 text-brand/70 dark:text-lime/75" aria-hidden="true" />
                      </div>
                      <h3 className="mt-4 text-base font-extrabold tracking-tight text-ink">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {isId ? feature.description.id : feature.description.en}
                      </p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </section>

            {/* 3-Step Integration Workflow */}
            <section className="mt-12">
              <ScrollReveal>
                <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                  {isId ? 'Alur Operasional' : 'Operational Workflow'}
                </p>
                <h2 className="mt-1.5 text-[clamp(1.55rem,2.7vw,2.15rem)] font-extrabold tracking-[-0.025em] text-ink">
                  {isId
                    ? `Cara ${activeProduct.name} Bekerja di Event Anda`
                    : `How ${activeProduct.name} Connects to Your Event`}
                </h2>
              </ScrollReveal>

              <div className="mt-6 grid gap-5 md:grid-cols-3">
                {activeProduct.workflow.map((step, idx) => (
                  <ScrollReveal key={step.step} delay={idx * 0.07} className="h-full">
                    <div className="tixfly-card h-full p-6">
                      <span className="inline-flex rounded-full bg-brand px-3 py-1 text-[11px] font-extrabold tabular-nums text-white">
                        {isId ? `Langkah ${step.step}` : `Step ${step.step}`}
                      </span>
                      <h3 className="mt-4 text-lg font-bold tracking-tight text-ink">
                        {isId ? step.title.id : step.title.en}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted">
                        {isId ? step.detail.id : step.detail.en}
                      </p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </section>

            {/* Dedicated Related Case Study Section */}
            {relatedStudy && (
              <section className="mt-12">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                    {isId ? 'Studi Kasus Terkait' : 'Related Case Study'}
                  </p>
                  <h2 className="mt-1.5 text-[clamp(1.55rem,2.7vw,2.15rem)] font-extrabold tracking-[-0.025em] text-ink">
                    {isId
                      ? 'Lihat Implementasi di Event Nyata'
                      : 'See It in Action at a Live Event'}
                  </h2>
                </div>

                <Link
                  to={`/case-studies/${relatedStudy.slug}`}
                  className="tixfly-card group mt-6 grid overflow-hidden lg:grid-cols-[0.9fr_1.1fr]"
                >
                  <div className="relative min-h-[240px] overflow-hidden bg-surface2 lg:min-h-[300px]">
                    <SmoothImage
                      src={relatedStudy.heroImage}
                      alt={relatedStudy.heroAlt}
                      referrerPolicy="no-referrer"
                      wrapperClassName="h-full w-full"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>

                  <div className="flex flex-col justify-between p-6 sm:p-8">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand dark:text-lime">
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{relatedStudy.category}</span>
                        <span className="text-muted">·</span>
                        <span className="font-semibold text-muted">{relatedStudy.location}</span>
                      </div>

                      <h3 className="mt-3 text-2xl font-extrabold tracking-tight text-ink transition-colors group-hover:text-brand dark:group-hover:text-lime">
                        {relatedStudy.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
                        {relatedStudy.summary}
                      </p>

                      <div className="mt-6 grid gap-3 sm:grid-cols-3">
                        {relatedStudy.metrics.map((metric) => (
                          <div
                            key={metric.label}
                            className="rounded-[16px] border border-border bg-surface2/60 px-4 py-3"
                          >
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                              {metric.label}
                            </p>
                            <p className="mt-1 text-lg font-extrabold tabular-nums text-brand dark:text-lime">
                              {metric.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                      <span className="text-xs font-semibold text-muted">{relatedStudy.client}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand dark:text-white">
                        <span>{isId ? 'Lihat Studi Kasus Lengkap' : 'Read Full Case Study'}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              </section>
            )}

            {/* Bottom Ecosystem CTA Banner */}
            <section className="mt-14 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-8 text-white shadow-[0_24px_60px_-22px_rgba(81,62,221,0.55)] sm:p-10">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-lime">
                    {isId ? 'Modular Penuh · Dengan atau Tanpa Ticketing' : 'Modular Setup · With or Without Ticketing'}
                  </p>
                  <h2 className="mt-2 text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold leading-tight tracking-[-0.025em] text-white">
                    {isId
                      ? `Siap Mengaktifkan ${activeProduct.name} di Event Berikutnya?`
                      : `Ready to Deploy ${activeProduct.name} for Your Next Event?`}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/85 sm:text-base">
                    {isId
                      ? 'Gunakan bersama mesin tiket TixFly atau request khusus modul ini secara standalone (tanpa ticketing) dalam satu alur Send Request.'
                      : 'Combine this module with TixFly ticketing or request it standalone (without ticketing) through the same Send Request setup flow.'}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <Link
                    to={`/purchase?product=${activeProduct.slug}`}
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-7 text-sm font-extrabold text-black whitespace-nowrap transition-transform hover:scale-[1.02]"
                  >
                    <span>{isId ? 'Beli & Aktifkan Sekarang' : 'Activate Now'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/products"
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white whitespace-nowrap backdrop-blur-xs transition-colors hover:bg-white/20"
                  >
                    <span>
                      {isId
                        ? `Lihat Semua ${TIXFLY_PRODUCTS.length} Produk`
                        : `View All ${TIXFLY_PRODUCTS.length} Products`}
                    </span>
                  </Link>
                </div>
              </div>
            </section>
          </motion.div>
      </div>
    </main>
  );
}
