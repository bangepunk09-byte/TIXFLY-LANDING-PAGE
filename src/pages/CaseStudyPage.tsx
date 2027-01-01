import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Layers, MapPin, Users } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ScrollReveal } from '../components/ScrollReveal';
import { SmoothImage } from '../components/SmoothImage';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';

export function CaseStudyPage() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const caseStudies = cms.caseStudies;
  const { slug } = useParams();
  const activeStudy = slug ? caseStudies.find((c) => c.slug === slug) : undefined;

  if (!activeStudy) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[112px]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Portofolio & Studi Kasus' : 'Portfolio & Case Studies'}
            </p>
            <h1 className="mt-2 text-[clamp(2.15rem,4vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
              {isId ? 'Event Nyata yang Didukung TixFly.' : 'Real Events Powered by TixFly.'}
            </h1>
            <p className="mt-3 text-base text-muted sm:text-lg">
              {isId
                ? 'Lihat bagaimana penyelenggara menggabungkan ticketing inti dengan add-on modular di berbagai kota di Indonesia.'
                : 'Explore how organizers combine core ticketing with modular add-ons and view documentation from live events across Indonesia.'}
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {caseStudies.map((study, idx) => (
              <ScrollReveal key={study.slug} delay={Math.min(idx * 0.07, 0.28)} className="h-full">
                <Link
                  to={`/case-studies/${study.slug}`}
                  className="tixfly-card group flex h-full flex-col overflow-hidden"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-surface2">
                    <SmoothImage
                      src={study.heroImage}
                      alt={study.heroAlt}
                      referrerPolicy="no-referrer"
                      wrapperClassName="h-full w-full"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <p className="text-xs font-bold text-brand dark:text-lime">
                      {study.category} · {study.date}
                    </p>
                    <h2 className="mt-2 text-xl font-bold tracking-tight text-ink group-hover:text-brand">
                      {study.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {study.summary}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {study.productsUsed.slice(0, 3).map((p) => (
                        <span
                          key={p.name}
                          className="rounded-full bg-surface2 px-3 py-1 text-[11px] font-semibold text-ink"
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-auto pt-5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand dark:text-white">
                        <span>{isId ? 'Lihat Portofolio & Foto' : 'View Portfolio & Photos'}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[112px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Top Navigation + Portfolio Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/case-studies"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Semua Studi Kasus' : 'All Case Studies'}</span>
          </Link>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1">
            {caseStudies.map((study) => {
              const isActive = study.slug === activeStudy.slug;
              return (
                <Link
                  key={study.slug}
                  to={`/case-studies/${study.slug}`}
                  className={`relative inline-flex h-9 items-center rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-200 ${
                    isActive ? 'text-white' : 'text-ink/80 hover:text-brand'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="case-study-segmented-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{study.title}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Portfolio Hero Banner */}
        <section className="relative mt-6 overflow-hidden rounded-[28px] border border-border">
          <SmoothImage
            src={activeStudy.heroImage}
            alt={activeStudy.heroAlt}
            referrerPolicy="no-referrer"
            wrapperClassName="w-full"
            className="h-[340px] w-full object-cover sm:h-[420px]"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#120D2D]/95 via-[#171236]/60 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-lime">
              <span>{activeStudy.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Client: {activeStudy.client}
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {activeStudy.date}
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/90">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {activeStudy.location}
              </span>
            </div>

            <h1 className="mt-3 text-[clamp(2rem,4vw,3.35rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-white">
              {activeStudy.title}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">
              {activeStudy.summary}
            </p>
          </div>
        </section>

        {/* Key Results / Scale Metrics */}
        <section className="mt-8 grid gap-5 sm:grid-cols-3">
          {activeStudy.metrics.map((metric) => (
            <div key={metric.label} className="tixfly-card p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                {metric.label}
              </p>
              <p className="mt-2 text-3xl font-extrabold text-brand tabular-nums dark:text-lime">
                {metric.value}
              </p>
              <p className="mt-1.5 text-xs text-muted">{metric.note}</p>
            </div>
          ))}
        </section>

        {/* Products & Add-ons Deployed */}
        <section className="mt-14 border-t border-border pt-12">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>{isId ? 'Stack TixFly yang Dipakai' : 'TixFly Stack Used'}</span>
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {isId ? 'Produk & Add-on yang Digunakan' : 'Products & Add-ons Deployed'}
              </h2>
            </div>
            <Link
              to="/solutions"
              className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-border bg-surface px-5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand sm:self-auto"
            >
              <span>{isId ? 'Lihat Semua Solusi' : 'Explore All Solutions'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {activeStudy.productsUsed.map((product) => (
              <div key={product.name} className="tixfly-card flex flex-col p-6">
                <span
                  className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                    product.type === 'Core Platform'
                      ? 'bg-soft-purple text-brand dark:text-white'
                      : 'bg-soft-lime text-[#2D6A00] dark:text-lime'
                  }`}
                >
                  {product.type}
                </span>
                <h3 className="mt-3 text-lg font-bold text-ink">{product.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{product.role}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Challenge vs Solution */}
        <section className="mt-14 grid gap-6 border-t border-border pt-12 lg:grid-cols-2">
          <div className="tixfly-card p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">
              {isId ? 'Tantangan Operasional' : 'Operational Challenge'}
            </p>
            <h2 className="mt-2 text-xl font-extrabold text-ink">
              {isId ? 'Yang Perlu Diselesaikan' : 'What Needed Solving'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              {activeStudy.challenge}
            </p>
          </div>

          <div className="tixfly-card p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Eksekusi TixFly' : 'TixFly Execution'}
            </p>
            <h2 className="mt-2 text-xl font-extrabold text-ink">
              {isId ? 'Bagaimana Solusinya Berjalan' : 'How It Came Together'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              {activeStudy.solution}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-ink">
              <CheckCircle2 className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
              <span>
                {isId
                  ? 'Seluruh log peserta & add-on terhubung dalam satu workspace event'
                  : 'All attendee & add-on logs unified under one event workspace'}
              </span>
            </div>
          </div>
        </section>

        {/* Event Documentation Gallery */}
        <section className="mt-14 border-t border-border pt-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Arsip Lapangan' : 'Field Archive'}
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {isId ? 'Dokumentasi Event' : 'Event Documentation'}
            </h2>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {activeStudy.gallery.map((photo, idx) => (
              <figure key={idx} className="tixfly-card overflow-hidden">
                <div className="aspect-[4/3] overflow-hidden bg-surface2">
                  <SmoothImage
                    src={photo.src}
                    alt={photo.alt}
                    referrerPolicy="no-referrer"
                    wrapperClassName="h-full w-full"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="p-4 text-sm leading-relaxed text-muted">
                  {photo.caption}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Portfolio CTA */}
        <section className="mt-14 rounded-[24px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-8 text-white sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-tight">
              {isId ? 'Merencanakan event skala serupa?' : 'Planning a similar scale event?'}
            </h2>
            <p className="mt-2 text-sm text-white/85">
              {isId
                ? 'Mulai dari ticketing inti TixFly dan aktifkan hanya modul operasional yang dibutuhkan venue Anda.'
                : "Start with TixFly's core ticketing and activate only the operational tools your venue needs."}
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3 sm:mt-0 sm:shrink-0">
            <Link
              to="/#revenue-calculator"
              className="inline-flex h-11 items-center rounded-full border border-white/25 bg-white/10 px-5 text-xs font-bold text-white transition-colors hover:bg-white/20"
            >
              {isId ? 'Simulasi Pendapatan' : 'Simulate Revenue'}
            </Link>
            <Link
              to="/create-event"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-lime px-6 text-xs font-extrabold text-black transition-transform hover:scale-[1.02]"
            >
              <span>{isId ? 'Buat Event Anda' : 'Create Your Event'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
