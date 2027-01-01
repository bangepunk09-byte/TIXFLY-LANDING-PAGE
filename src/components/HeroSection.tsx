import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Compass, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCmsData } from '../hooks/useCmsData';
import { localizeDefaultHeroSlide, useLanguage } from '../lib/i18n';
import { MagneticWrap } from './MagneticWrap';
import { SmoothImage } from './SmoothImage';

export function HeroSection() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const slides = cms.heroSlides;
  const trustedLogos = cms.trustedLogos;
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(0);
  const safeIndex = slides.length > 0 ? index % slides.length : 0;
  const safePrev = slides.length > 0 ? prevIndex % slides.length : 0;
  const slide = slides[safeIndex];
  const localizedSlide = localizeDefaultHeroSlide(slide, isId);
  const marqueeBaseLogos =
    trustedLogos.length === 0
      ? []
      : trustedLogos.length < 6
        ? [...trustedLogos, ...trustedLogos]
        : trustedLogos;

  const goToSlide = (nextIdx: number) => {
    setIndex((current) => {
      const normalized = current % slides.length;
      if (normalized !== nextIdx) {
        setPrevIndex(normalized);
      }
      return nextIdx;
    });
  };

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((current) => {
        const normalized = current % slides.length;
        setPrevIndex(normalized);
        return (normalized + 1) % slides.length;
      });
    }, 7500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  const prevSlide = () =>
    goToSlide((safeIndex - 1 + slides.length) % slides.length);
  const nextSlide = () =>
    goToSlide((safeIndex + 1) % slides.length);

  const handleExploreScroll = () => {
    const target = document.getElementById('event-catalog');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="relative flex min-h-[640px] w-full items-end overflow-hidden bg-[#171236] lg:min-h-[700px]">
      {/* Seamless stacked photographic background crossfade (zero dark dip) */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {slides.map((s, idx) => {
          const isActive = idx === safeIndex;
          const isPrev = idx === safePrev && safePrev !== safeIndex;
          return (
            <motion.div
              key={s.id}
              initial={false}
              animate={{
                opacity: isActive || isPrev ? 1 : 0,
                scale: isActive ? 1 : 1.03,
              }}
              transition={{
                opacity: isActive
                  ? { duration: 0.85, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0 },
                scale: { duration: 1.6, ease: [0.22, 1, 0.36, 1] },
              }}
              style={{ zIndex: isActive ? 2 : isPrev ? 1 : 0 }}
              className="absolute inset-0 will-change-[opacity,transform]"
            >
              <SmoothImage
                src={s.image}
                alt={s.headline}
                shimmer={false}
                loading="eager"
                decoding="sync"
                referrerPolicy="no-referrer"
                wrapperClassName="h-full w-full"
                className="h-full w-full object-cover object-center lg:object-[center_35%]"
              />
            </motion.div>
          );
        })}
      </div>

      {/* Directional scrims for guaranteed WCAG AA headline & white logo legibility */}
      <div
        className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[#130E2E]/88 via-[#1D154B]/55 to-[#1D154B]/15"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#110C2B]/90 via-[#130E2E]/25 to-[#130E2E]/35"
        aria-hidden="true"
      />

      {/* Foreground container */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-col justify-end px-4 pb-8 pt-28 sm:px-6 lg:min-h-[700px] lg:px-10 lg:pb-10 lg:pt-28">
        {/* Locked-position vertical slide indicator (never shifts across slides) */}
        <div className="hidden lg:flex flex-col items-center gap-2.5 lg:absolute lg:right-11 lg:top-[230px]">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`View slide ${idx + 1}`}
              onClick={() => goToSlide(idx)}
              className={`rounded-full transition-all duration-300 ${
                idx === safeIndex
                  ? 'h-6 w-1.5 bg-lime'
                  : 'h-1.5 w-1.5 bg-white/55 hover:bg-white'
              }`}
            />
          ))}
        </div>

        {/* Fixed-height headline & description block so CTA & arrows stay locked */}
        <div className="max-w-3xl lg:min-h-[250px] lg:flex lg:flex-col lg:justify-end">
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={slide.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 className="whitespace-pre-line text-[clamp(2.35rem,4.7vw,4.15rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-white">
                {localizedSlide.headline}
              </h1>
              <p className="mt-5 max-w-2xl whitespace-pre-line text-base leading-relaxed text-white/90 sm:text-lg">
                {localizedSlide.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Action row: Create Event + Explore Events aligned horizontally with Left/Right arrows */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3.5">
            <MagneticWrap>
              <Link
                to="/create-event"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-sm font-bold text-black shadow-lg transition-all duration-200 hover:bg-lime active:scale-[0.98]"
              >
                <span>{isId ? 'Buat Event' : 'Create Event'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </MagneticWrap>
            <MagneticWrap>
              <button
                type="button"
                onClick={handleExploreScroll}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white shadow-[0_10px_28px_-8px_rgba(96,67,232,0.75)] transition-all duration-200 hover:bg-brand-hover active:scale-[0.98]"
              >
                <span>{isId ? 'Jelajahi Event' : 'Explore Events'}</span>
                <Compass className="h-4 w-4" aria-hidden="true" />
              </button>
            </MagneticWrap>
            <AnimatePresence initial={false}>
              {slide?.id === 'slide-anti-forgery' && (
                <motion.div
                  key="anti-forgery-cta"
                  initial={{ opacity: 0, x: -14, scale: 0.94, filter: 'blur(4px)' }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    scale: 1,
                    filter: 'blur(0px)',
                    transition: {
                      duration: 0.44,
                      delay: 0.16,
                      ease: [0.22, 1, 0.36, 1],
                    },
                  }}
                  exit={{
                    opacity: 0,
                    x: -10,
                    scale: 0.95,
                    filter: 'blur(4px)',
                    transition: {
                      duration: 0.32,
                      delay: 0,
                      ease: [0.4, 0, 0.2, 1],
                    },
                  }}
                  className="will-change-[opacity,transform,filter]"
                >
                  <Link
                    to="/products/tixfly-anti-forgery-id"
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-lime/45 bg-white/15 px-6 text-sm font-bold text-lime whitespace-nowrap backdrop-blur-md transition-all duration-200 hover:bg-lime hover:text-black active:scale-[0.98]"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isId ? 'Coba Anti Forgery ID' : 'Explore Anti Forgery ID'}</span>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={prevSlide}
              aria-label={isId ? 'Slide sebelumnya' : 'Previous slide'}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-black shadow-md transition-all hover:bg-white active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label={isId ? 'Slide berikutnya' : 'Next slide'}
              className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-black shadow-md transition-all hover:bg-lime active:scale-95"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Integrated white "Trusted by" horizontal marquee strip inside bottom of Hero */}
        <div className="mt-8 flex flex-col items-start gap-3 border-t border-white/15 pt-5 sm:flex-row sm:items-center sm:gap-8">
          <p className="shrink-0 text-xs font-bold tracking-wider text-white/80 uppercase whitespace-nowrap">
            {isId ? 'Dipercaya oleh' : 'Trusted by'}
          </p>

          <div className="tixfly-marquee-wrap relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
            <div className="tixfly-marquee-track items-center">
              {[0, 1].map((copyIdx) => (
                <div
                  key={copyIdx}
                  aria-hidden={copyIdx === 1 ? 'true' : undefined}
                  className="flex shrink-0 items-center gap-12 pr-12 sm:gap-16 sm:pr-16"
                >
                  {marqueeBaseLogos.map((partner, idx) => (
                    <div
                      key={`${copyIdx}-${partner.id}-${idx}`}
                      title={partner.category}
                      className="flex shrink-0 select-none items-center text-white/95 transition-opacity hover:opacity-100"
                    >
                      {partner.logoUrl ? (
                        <img
                          src={partner.logoUrl}
                          alt={copyIdx === 0 ? partner.name : ''}
                          referrerPolicy="no-referrer"
                          className="h-7 w-auto max-w-[140px] object-contain opacity-95 transition-opacity hover:opacity-100 sm:h-8"
                        />
                      ) : (
                        <span
                          className={
                            idx % 3 === 0
                              ? 'text-lg font-extrabold tracking-tight text-white whitespace-nowrap'
                              : idx % 3 === 1
                                ? 'text-sm font-bold tracking-[0.08em] text-white uppercase whitespace-nowrap'
                                : 'text-base font-bold tracking-[-0.02em] text-white whitespace-nowrap'
                          }
                        >
                          {partner.name}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
