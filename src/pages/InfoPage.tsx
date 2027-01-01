import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import aboutBannerImg from '../assets/images/hero_tixfly_stadium_1798460108204.jpg';
import { PlatformFeeInfoCard } from '../components/PlatformFeeInfoCard';
import { SmoothImage } from '../components/SmoothImage';
import {
  AddonsIllustration,
  DiscoveryIllustration,
  EcosystemIllustration,
  SolutionsHeroIllustration,
} from '../components/SolutionIllustrations';
import { INDUSTRIES } from '../data/mockEvents';
import { formatIDR } from '../data/pricingConfig';
import { useCmsData } from '../hooks/useCmsData';
import { localizeDefaultSiteCopy, useLanguage } from '../lib/i18n';

const SOLUTION_PILLARS = [
  {
    id: 'ecosystem',
    step: '01 · Core Engine',
    title: 'Ticketing Ecosystem',
    description:
      'Mandatory core ticketing with real-time quota management, instant unique QR issuance, and full transparency on creator-paid or buyer-paid service fees.',
    highlights: [
      'Multi-tier ticket pricing & live remaining quota',
      'Instant unique QR e-ticket generation per attendee',
      'Flexible fee responsibility (organizer or buyer)',
    ],
    ctaLabel: 'Launch Ticketing Setup',
    ctaTo: '/create-event',
    Illustration: EcosystemIllustration,
  },
  {
    id: 'discovery',
    step: '02 · Public Marketplace',
    title: 'Event Discovery Catalog',
    description:
      'Public event marketplace engineered so attendees can discover experiences by category, city, or date and complete ticket purchases in seconds without creating an account.',
    highlights: [
      'Zero-login guest checkout with email-first delivery',
      'Fast filtering by category, city, date, and price',
      'Real-time status indicators (Upcoming, Ongoing, Sold Out)',
    ],
    ctaLabel: 'Explore Event Catalog',
    ctaTo: '/events',
    Illustration: DiscoveryIllustration,
  },
  {
    id: 'addons',
    step: '03 · Operational Suite',
    title: 'Modular Add-ons',
    description:
      'Activate specialized event-day modules only when your format demands them — from gate QR check-in and race pack distribution to bag drop, cashless POS, and interactive seatmaps.',
    highlights: [
      'Every add-on ties directly to the attendee ticket ID',
      'Recommended automatically during event onboarding',
      'Pay-per-need modular pricing with full transparency',
    ],
    Illustration: AddonsIllustration,
  },
] as const;

export function SolutionsPage() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const addons = cms.addons;

  const pillars = isId
    ? SOLUTION_PILLARS.map((p) => {
        if (p.id === 'ecosystem') {
          return {
            ...p,
            step: '01 · Mesin Inti',
            title: 'Ekosistem Ticketing',
            description:
              'Mesin tiket inti wajib dengan manajemen kuota real-time, penerbitan QR unik instan, dan transparansi biaya platform.',
            highlights: [
              'Harga tiket multi-tier & kuota tersisa real-time',
              'Pembuatan e-ticket QR unik instan untuk setiap peserta',
              'Penanggung biaya fleksibel (organizer atau pembeli)',
            ],
            ctaLabel: 'Mulai Setup Ticketing',
          };
        }
        if (p.id === 'discovery') {
          return {
            ...p,
            step: '02 · Marketplace Publik',
            title: 'Katalog Penemuan Event',
            description:
              'Marketplace publik yang memudahkan pengunjung menemukan event berdasarkan kategori, kota, atau tanggal dan membeli tanpa login.',
            highlights: [
              'Checkout tamu tanpa login dengan pengiriman via email',
              'Filter cepat berdasarkan kategori, kota, tanggal, dan harga',
              'Status ketersediaan real-time (Mendatang, Berlangsung, Habis)',
            ],
            ctaLabel: 'Jelajahi Katalog Event',
          };
        }
        return {
          ...p,
          step: '03 · Paket Operasional',
          title: 'Add-on Modular',
          description:
            'Aktifkan modul operasional khusus hanya saat format event Anda membutuhkannya — dari scan QR gate hingga RPC, bag drop, POS cashless, dan denah kursi.',
          highlights: [
            'Setiap add-on terhubung langsung ke ID tiket peserta',
            'Direkomendasikan otomatis saat setup event',
            'Harga modular sesuai kebutuhan dengan rincian transparan',
          ],
        };
      })
    : SOLUTION_PILLARS;

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[116px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Hero with transparent right-side illustration */}
        <div className="grid items-center gap-10 pb-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.15rem,4vw,3.4rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
              {isId ? 'Tiket Pertama. Add-on Saat Dibutuhkan.' : 'Ticketing First. Add-ons When Needed.'}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              {isId
                ? 'Setiap event berjalan di atas mesin tiket inti TixFly. Aktifkan modul operasional hanya saat skala atau format event Anda membutuhkannya.'
                : "Every event runs on TixFly's core ticketing engine. Activate modular operational tools only when your audience scale or format calls for them."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/create-event"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
              >
                <span>{isId ? 'Buat Event' : 'Create Event'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/events"
                className="inline-flex h-12 items-center rounded-full border border-border bg-surface px-7 text-sm font-bold text-ink transition-colors hover:border-brand/40"
              >
                {isId ? 'Jelajahi Event' : 'Explore Events'}
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center lg:justify-end">
            {cms.solutionIllustrations.hero ? (
              <img
                src={cms.solutionIllustrations.hero}
                alt="TixFly solutions illustration"
                referrerPolicy="no-referrer"
                className="max-h-[360px] w-full max-w-[480px] object-contain"
              />
            ) : (
              <SolutionsHeroIllustration />
            )}
          </div>
        </div>

        {/* 3 Solution Pillars — matching the 3 Solutions menu items, each with right-side illustration (no background) */}
        <section aria-label="TixFly Solution Pillars">
          {pillars.map((pillar) => {
            const Illustration = pillar.Illustration;
            return (
              <div
                key={pillar.id}
                id={pillar.id}
                className="scroll-mt-24 grid items-center gap-10 border-t border-border py-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:py-14"
              >
                <div className="max-w-2xl">
                  <p className="text-xs font-bold uppercase tracking-wider text-brand">
                    {pillar.step}
                  </p>
                  <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                    {pillar.title}
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-muted">
                    {pillar.description}
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {pillar.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-ink/90">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {'ctaLabel' in pillar && 'ctaTo' in pillar && (
                    <div className="mt-7">
                      <Link
                        to={pillar.ctaTo}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                      >
                        <span>{pillar.ctaLabel}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center lg:justify-end">
                  {cms.solutionIllustrations[pillar.id] ? (
                    <img
                      src={cms.solutionIllustrations[pillar.id]}
                      alt={`${pillar.title} illustration`}
                      referrerPolicy="no-referrer"
                      className="max-h-[320px] w-full max-w-[440px] object-contain"
                    />
                  ) : (
                    <Illustration />
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <section id="addons-library" className="scroll-mt-24 border-t border-border pt-12">
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-ink">
                {isId ? 'Pustaka Add-on Modular' : 'Modular Add-ons Library'}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {isId
                  ? 'Setiap modul memiliki label kecocokan agar TixFly bisa merekomendasikan alat yang tepat saat setup event.'
                  : 'Each module carries suitability labels so TixFly recommends the right tools during event setup.'}
              </p>
            </div>
          </div>

          <PlatformFeeInfoCard className="mt-6 max-w-2xl" />

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {addons.map((addon) => (
              <div key={addon.id} className="tixfly-card flex flex-col p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                    {addon.model.replaceAll('_', ' ')}
                  </p>
                  <span className="rounded-full bg-soft-purple px-2.5 py-0.5 text-[11px] font-semibold text-brand dark:text-white">
                    {addon.label}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-ink">{addon.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{addon.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {addon.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-medium text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="mt-auto pt-5 text-sm font-bold text-ink tabular-nums">
                  {addon.model === 'fixed_per_person'
                    ? `${formatIDR(addon.price)} / ${isId ? 'orang' : 'person'}`
                    : addon.model === 'fixed_per_ticket'
                      ? `${formatIDR(addon.price)} / ${isId ? 'tiket' : 'ticket'}`
                      : `${isId ? 'Mulai dari' : 'From'} ${formatIDR(addon.price)}`}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}


export function IndustriesPage() {
  const { isId } = useLanguage();
  return (
    <main className="min-h-screen bg-bg pb-24 pt-[116px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="max-w-3xl">
          <h1 className="text-[clamp(2.15rem,4vw,3.4rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            {isId ? 'Dibangun untuk Setiap Jenis Event' : 'Built for Every Kind of Event'}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            {isId
              ? 'Pilih industri di bawah untuk menjelajahi event aktif atau melihat add-on operasional yang paling sering dipakai organizer.'
              : 'Select an industry below to explore live events in that category or see which operational add-ons organizers activate most often.'}
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {INDUSTRIES.map((ind) => (
            <Link
              key={ind.id}
              to={`/events?category=${encodeURIComponent(ind.name)}`}
              className="tixfly-card group flex flex-col p-6"
            >
              <h2 className="text-lg font-bold text-ink transition-colors group-hover:text-brand">
                {ind.name}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-muted">{ind.description}</p>
              <p className="mt-auto pt-5 text-xs font-semibold text-brand">
                Recommended: {ind.recommendedTools.join(' · ')}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

export function AboutPage() {
  const cms = useCmsData();
  const { isId } = useLanguage();
  const copy = localizeDefaultSiteCopy(cms.siteCopy, isId);
  return (
    <main className="min-h-screen bg-bg pb-24 pt-[112px]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        {/* Rounded Header Banner */}
        <div className="relative mb-10 overflow-hidden rounded-[28px] border border-border">
          <SmoothImage
            src={cms.siteCopy.aboutBannerImage || aboutBannerImg}
            alt="Packed stadium concert crowd lit by purple and lime stage beams at a TixFly-powered event"
            referrerPolicy="no-referrer"
            wrapperClassName="w-full"
            className="h-52 w-full object-cover sm:h-64 lg:h-72"
          />
          <div
            className="absolute inset-0 bg-gradient-to-tr from-[#171236]/90 via-deep-purple/45 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-lime">
              {copy.aboutTagline}
            </p>
            <p className="mt-1.5 max-w-2xl whitespace-pre-line text-sm font-medium text-white/90 sm:text-base">
              {copy.aboutSubline}
            </p>
          </div>
        </div>

        <h1 className="whitespace-pre-line text-[clamp(2.15rem,4vw,3.4rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
          {copy.aboutHeadline}
        </h1>
        <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-muted">
          {copy.aboutLead}
        </p>

        <div className="mt-12 grid gap-8 border-t border-border pt-10 sm:grid-cols-3">
          <div>
            <p className="text-3xl font-extrabold text-brand tabular-nums">200+</p>
            <p className="mt-1 text-sm text-muted">
              {isId ? 'Pengalaman event terselenggara di Indonesia' : 'Experiences delivered across Indonesia'}
            </p>
          </div>
          <div>
            <p className="text-3xl font-extrabold text-brand tabular-nums">100%</p>
            <p className="mt-1 text-sm text-muted">
              {isId ? 'Checkout tamu tanpa wajib membuat akun' : 'Guest checkout with zero forced sign-ups'}
            </p>
          </div>
          <div>
            <p className="text-3xl font-extrabold text-brand tabular-nums">{cms.addons.length}</p>
            <p className="mt-1 text-sm text-muted">
              {isId ? 'Add-on modular yang terhubung ke ticketing' : 'Modular add-ons connected to ticketing'}
            </p>
          </div>
        </div>

        <section id="terms" className="mt-16 scroll-mt-24 border-t border-border pt-10">
          <h2 className="text-xl font-bold text-ink">
            {isId ? 'Syarat & Ketentuan' : 'Terms & Conditions'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {isId
              ? 'Tiket yang diterbitkan melalui TixFly membawa kode QR unik yang berlaku untuk satu kali validasi masuk kecuali ditentukan lain oleh penyelenggara event. Penanggung biaya layanan ditampilkan secara transparan sebelum konfirmasi pembayaran.'
              : 'Tickets issued through TixFly carry unique QR identifiers valid for single-entry validation unless stated otherwise by the event organizer. Fee responsibility (creator-paid or buyer-paid) is displayed transparently before payment confirmation.'}
          </p>
        </section>

        <section id="privacy" className="mt-10 scroll-mt-24 border-t border-border pt-10">
          <h2 className="text-xl font-bold text-ink">
            {isId ? 'Kebijakan Privasi' : 'Privacy Policy'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {isId
              ? 'Alamat email peserta dikumpulkan hanya untuk mengirimkan e-ticket digital, bukti transaksi, dan pembaruan jadwal event penting. Prototipe ini menyimpan data contoh secara lokal di browser Anda.'
              : 'Attendee email addresses are collected strictly for delivering digital tickets, order receipts, and essential event schedule updates. This prototype stores sample state locally in your browser via localStorage.'}
          </p>
        </section>
      </div>
    </main>
  );
}

export function ContactPage() {
  const { isId } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || !message.trim()) {
      toast.error(
        isId
          ? 'Mohon lengkapi nama, email valid, dan pesan Anda.'
          : 'Please fill in your name, a valid email address, and your message.',
      );
      return;
    }
    setSubmitted(true);
    toast.success(
      isId
        ? 'Pesan terkirim! Tim partnership kami akan segera menghubungi Anda.'
        : 'Inquiry sent! Our event partnerships team will respond shortly.',
    );
  };

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[116px]">
      <div className="mx-auto grid max-w-[1440px] gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-10">
        <div>
          <h1 className="text-[clamp(2.15rem,4vw,3.25rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            {isId ? 'Hubungi Tim TixFly' : 'Talk to the TixFly Team'}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            {isId
              ? 'Merencanakan festival multi-panggung, lomba lari kota, atau konferensi skala besar? Ceritakan kebutuhan event Anda.'
              : 'Planning a multi-stage festival, city marathon, or custom enterprise conference? Tell us about your event requirements.'}
          </p>

          <div className="mt-8 space-y-4 text-sm text-ink">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-brand" />
              <span>hello@tixfly.example</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-brand" />
              <span>+62 21 5550 1920</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-brand" />
              <span>SCBD District, South Jakarta</span>
            </div>
          </div>
        </div>

        <div className="tixfly-card p-6 sm:p-8">
          {submitted ? (
            <div className="flex flex-col items-center py-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-brand" />
              <h2 className="mt-4 text-xl font-bold text-ink">
                {isId ? 'Pesan diterima' : 'Message received'}
              </h2>
              <p className="mt-2 max-w-sm text-sm text-muted">
                {isId
                  ? `Terima kasih, ${name}. Kami telah mencatat pertanyaan Anda dan mengirim konfirmasi ke ${email}.`
                  : `Thanks, ${name}. We've logged your inquiry and sent a confirmation note to ${email}.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setName('');
                  setEmail('');
                  setMessage('');
                  setSubmitted(false);
                }}
                className="mt-6 h-10 rounded-full border border-border px-5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
              >
                {isId ? 'Kirim pesan lain' : 'Send another message'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {isId ? 'Nama Lengkap' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Raka Pratama"
                  className="h-11 w-full rounded-[12px] border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {isId ? 'Email Kerja' : 'Work Email'}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="raka@organization.com"
                  className="h-11 w-full rounded-[12px] border border-border bg-surface px-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  {isId ? 'Detail Event' : 'Event Details'}
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    isId
                      ? 'Bagikan perkiraan kapasitas, jadwal event, dan add-on yang dibutuhkan...'
                      : "Share expected capacity, event dates, and add-ons you're interested in..."
                  }
                  className="w-full rounded-[12px] border border-border bg-surface p-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-bold text-white hover:bg-brand-hover"
              >
                <span>{isId ? 'Kirim Pertanyaan' : 'Send Inquiry'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
