import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Eye,
  GripHorizontal,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  PAYMENT_CHANNELS,
  type PaymentChannelMeta,
} from '../data/paymentChannels';
import { useLanguage } from '../lib/i18n';
import { MagneticWrap } from './MagneticWrap';
import { ScrollReveal } from './ScrollReveal';
import { SmoothImage } from './SmoothImage';

export function PaymentLogoMark({ channel }: { channel: PaymentChannelMeta }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        className="text-xs font-extrabold tracking-tight leading-none whitespace-nowrap"
        style={{ color: channel.brandColor }}
      >
        {channel.name}
      </span>
    );
  }

  return (
    <SmoothImage
      src={channel.logoSrc}
      alt={channel.name}
      shimmer={false}
      loading="eager"
      decoding="sync"
      onError={() => setImgFailed(true)}
      wrapperClassName="flex items-center justify-center"
      className="max-h-7 w-auto max-w-[88px] object-contain"
    />
  );
}

export function CustomizablePaymentsSection() {
  const { isId } = useLanguage();
  const [selectedIds, setSelectedIds] = useState<string[]>(
    () => PAYMENT_CHANNELS.map((c) => c.id),
  );

  const toggleChannel = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <section className="border-t border-border bg-bg py-14 lg:py-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
          {/* Left Copy — Single concise headline + standardized subtitle + 1 CTA */}
          <ScrollReveal direction="left">
            <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
              {isId
                ? 'Pembayaran Fleksibel & Bebas Kustomisasi'
                : 'Seamless & Customizable Payments'}
            </h2>

            <p className="mt-3 max-w-md text-base leading-relaxed text-muted sm:text-lg">
              {isId
                ? 'Aktifkan semua metode pembayaran, atau pilih bank dan e-wallet langsung sesuai kebutuhan event Anda.'
                : 'Enable all payment methods, or customize every bank and e-wallet channel directly for your event.'}
            </p>

            <div className="mt-7">
              <MagneticWrap>
                <Link
                  to="/create-event"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.55)] transition-all hover:bg-brand-hover"
                >
                  <span>{isId ? 'Atur Metode di Wizard' : 'Configure Methods in Wizard'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </MagneticWrap>
            </div>
          </ScrollReveal>

          {/* Right Layered Card Preview */}
          <ScrollReveal direction="right" delay={0.08} className="relative pb-4">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-3 -z-10 mx-8 h-full rounded-[24px] border border-border/70 bg-surface2/55"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-6 -z-20 mx-14 h-full rounded-[24px] border border-border/50 bg-surface2/35"
            />

            <div className="tixfly-spotlight rounded-[24px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <p className="text-base font-bold tracking-tight text-ink">
                  {isId ? 'Custom your payment way' : 'Custom your payment way'}
                </p>
                <span className="text-xs font-bold tabular-nums text-brand dark:text-lime">
                  {selectedIds.length}/{PAYMENT_CHANNELS.length} {isId ? 'Dipilih' : 'Selected'}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {PAYMENT_CHANNELS.map((channel) => {
                  const active = selectedIds.includes(channel.id);
                  return (
                    <button
                      key={channel.id}
                      type="button"
                      onClick={() => toggleChannel(channel.id)}
                      aria-pressed={active}
                      className={`group relative flex h-13 items-center justify-center rounded-[12px] border bg-white px-3 transition-all ${
                        active
                          ? 'border-brand ring-2 ring-brand/25 shadow-xs'
                          : 'border-[#EAEAEA] opacity-40 grayscale hover:opacity-80'
                      }`}
                    >
                      <PaymentLogoMark channel={channel} />
                      {active && (
                        <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white shadow-xs">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

interface DemoCustomerRow {
  id: string;
  name: string;
  phone: string;
  balance: string;
  posSpend: string;
  gamificationPts: number;
  allTimeTx: number;
  habitScore: string;
  habitSummary: { en: string; id: string };
  eventTitle: string;
  eventDate: string;
  ticketName: string;
  ticketStatus: string;
}

const DEMO_CUSTOMERS: DemoCustomerRow[] = [
  {
    id: 'cust-1',
    name: 'Kemlah Putri',
    phone: '62881023153313',
    balance: 'Rp 185.000',
    posSpend: 'Rp 420.000',
    gamificationPts: 1480,
    allTimeTx: 6,
    habitScore: '94 / 100 · VIP Repeat',
    habitSummary: {
      en: 'High F&B POS spender & active Spin Wheel player across 3 festivals.',
      id: 'Pembeli FnB POS aktif & pemain rutin Spin Wheel di 3 festival.',
    },
    eventTitle: 'Jakarta Music Festival 2026',
    eventDate: '16 Aug 2026, 15:00',
    ticketName: 'VIP Lounge Pass',
    ticketStatus: 'Redeemed',
  },
  {
    id: 'cust-2',
    name: 'Nabila Kusuma',
    phone: '6281234567890',
    balance: 'Rp 75.000',
    posSpend: 'Rp 310.000',
    gamificationPts: 1640,
    allTimeTx: 5,
    habitScore: '91 / 100 · Explorer',
    habitSummary: {
      en: 'Visits 80% of sponsor booths & redeems merch vouchers via QRIS.',
      id: 'Mengunjungi 80% booth sponsor & tukar voucher merch via QRIS.',
    },
    eventTitle: 'Jakarta Running Festival 2026',
    eventDate: '11 Oct 2026, 05:30',
    ticketName: 'Half Marathon 21K',
    ticketStatus: 'Redeemed',
  },
  {
    id: 'cust-3',
    name: 'Andri Yoga',
    phone: '628123123123',
    balance: 'Rp 250.000',
    posSpend: 'Rp 590.000',
    gamificationPts: 920,
    allTimeTx: 4,
    habitScore: '88 / 100 · Top FnB',
    habitSummary: {
      en: 'Prefers Close Loop NFC top-ups & evening FnB combo stalls.',
      id: 'Sering top-up gelang NFC Close Loop & belanja kuliner malam.',
    },
    eventTitle: 'Jakarta Music Festival 2026',
    eventDate: '15 Aug 2026, 15:00',
    ticketName: '2-Day Festival Pass',
    ticketStatus: 'Redeemed',
  },
  {
    id: 'cust-4',
    name: 'Clara Wijaya',
    phone: '6281809320762',
    balance: 'Rp 40.000',
    posSpend: 'Rp 195.000',
    gamificationPts: 1290,
    allTimeTx: 3,
    habitScore: '85 / 100 · Early Bird',
    habitSummary: {
      en: 'Registers within 24h of ticket drop & refers friends.',
      id: 'Beli tiket di hari pertama rilis & aktif mengajak teman.',
    },
    eventTitle: 'Creative Conference 2027',
    eventDate: '22 Jan 2027, 08:30',
    ticketName: 'Auditorium Seat B-14',
    ticketStatus: 'Confirmed',
  },
];

export function CustomerDatabaseSection() {
  const { isId } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(DEMO_CUSTOMERS[0].id);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DEMO_CUSTOMERS;
    return DEMO_CUSTOMERS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q),
    );
  }, [searchQuery]);

  const activeCustomer =
    DEMO_CUSTOMERS.find((c) => c.id === selectedCustomerId) ?? DEMO_CUSTOMERS[0];

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden border-t border-border bg-surface2/45 py-12 lg:py-14"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          {/* Left Copy — Concise & standardized typography */}
          <ScrollReveal direction="left">
            <h2 className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
              {isId
                ? 'Ubah Satu Event Jadi Nilai Jangka Panjang'
                : 'Turn One Event into Ongoing Value'}
            </h2>

            <p className="mt-3 max-w-md text-base leading-relaxed text-muted sm:text-lg">
              {isId
                ? 'Data tiket, POSFly, dan Gamification otomatis menyatu dalam 1 Customer Database—membantu creator membaca habit audiens.'
                : 'Ticketing, POSFly, and Gamification flow into 1 unified Customer Database—giving you clear audience habit insights.'}
            </p>
            <p className="mt-3 max-w-md text-base leading-relaxed text-muted sm:text-lg">
              {isId
                ? 'Insight jelas, event berikutnya lebih tepat sasaran.'
                : 'Smarter next events, backed by your own audience data.'}
            </p>
          </ScrollReveal>

          {/* Right Customers Database + Draggable Overlapping Habit & Detail Popup */}
          <ScrollReveal direction="right" delay={0.08} className="relative">
            <div className="tixfly-spotlight rounded-[24px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="text-base font-bold text-ink">Customers Database</p>
                  <p className="text-xs text-muted">
                    {isId
                      ? 'Klik baris untuk melihat habit POS & Gamification'
                      : 'Select any row to inspect POS & Gamification habits'}
                  </p>
                </div>

                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isId ? 'Cari pelanggan...' : 'Search customer...'}
                    className="h-10 w-[190px] rounded-full border border-border bg-surface2 pl-9 pr-3.5 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none sm:w-[220px]"
                  />
                </label>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[540px] border-separate border-spacing-y-1 text-left text-sm">
                  <thead>
                    <tr className="text-xs font-bold uppercase tracking-wider text-muted">
                      <th className="py-2.5 pl-3.5 pr-2">#</th>
                      <th className="px-3 py-2.5">Name</th>
                      <th className="px-3 py-2.5">Saldo</th>
                      <th className="px-3 py-2.5">POS Spend</th>
                      <th className="px-3 py-2.5">Gamification</th>
                      <th className="py-2.5 pl-3 pr-3.5 text-right">All Tx</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => {
                      const selected = c.id === activeCustomer.id;
                      const rowBg = selected
                        ? 'bg-soft-purple/80 dark:bg-brand/25'
                        : 'hover:bg-surface2/75';
                      return (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedCustomerId(c.id)}
                          className={`group cursor-pointer transition-colors ${rowBg}`}
                        >
                          <td className="rounded-l-xl py-3 pl-3.5 pr-2">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                selected
                                  ? 'bg-brand text-white'
                                  : 'bg-surface2 text-muted group-hover:bg-brand/15 group-hover:text-brand dark:group-hover:text-lime'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-bold text-ink">{c.name}</p>
                            <p className="text-xs text-muted tabular-nums">{c.phone}</p>
                          </td>
                          <td className="px-3 py-3 font-semibold tabular-nums text-ink">
                            {c.balance}
                          </td>
                          <td className="px-3 py-3 font-semibold tabular-nums text-brand dark:text-lime">
                            {c.posSpend}
                          </td>
                          <td className="px-3 py-3 font-semibold tabular-nums text-ink">
                            {c.gamificationPts.toLocaleString()} pts
                          </td>
                          <td className="rounded-r-xl py-3 pl-3 pr-3.5 text-right font-extrabold tabular-nums text-ink">
                            {c.allTimeTx}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Compact Overlapping & Draggable Customer Habit & Detail Popup (bounded to section) */}
            <motion.div
              drag
              dragConstraints={sectionRef}
              dragElastic={0.06}
              dragMomentum={false}
              whileDrag={{ scale: 1.02 }}
              className="relative z-20 mt-3 cursor-grab select-none rounded-[20px] border border-brand/40 bg-surface/95 p-4 shadow-[0_22px_52px_-12px_rgba(0,0,0,0.52)] backdrop-blur-md active:cursor-grabbing sm:-mt-40 sm:ml-auto sm:mr-0 sm:max-w-[404px]"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-1.5">
                  <GripHorizontal
                    className="h-4 w-4 text-muted/80"
                    aria-hidden="true"
                  />
                  <Sparkles className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
                  <p className="text-xs font-bold text-ink sm:text-sm">Customer Habit &amp; Detail</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-0.5 text-[11px] font-extrabold text-black">
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  {activeCustomer.habitScore}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                <div>
                  <span className="text-muted">Name: </span>
                  <span className="font-bold text-ink">{activeCustomer.name}</span>
                </div>
                <div>
                  <span className="text-muted">Balance: </span>
                  <span className="font-bold text-ink tabular-nums">{activeCustomer.balance}</span>
                </div>
                <div>
                  <span className="text-muted">POS Spend: </span>
                  <span className="font-bold text-brand dark:text-lime tabular-nums">
                    {activeCustomer.posSpend}
                  </span>
                </div>
                <div>
                  <span className="text-muted">Gamification: </span>
                  <span className="font-bold text-ink tabular-nums">
                    {activeCustomer.gamificationPts.toLocaleString()} PTS
                  </span>
                </div>
              </div>

              <p className="mt-2.5 rounded-[12px] bg-surface2/80 px-3 py-2 text-xs leading-relaxed text-ink">
                <span className="font-bold text-brand dark:text-lime">
                  {isId ? 'Penilaian Habit: ' : 'Habit Assessment: '}
                </span>
                {isId ? activeCustomer.habitSummary.id : activeCustomer.habitSummary.en}
              </p>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    List Tickets · {activeCustomer.eventDate}
                  </p>
                  <p className="mt-0.5 truncate font-semibold text-ink">
                    {activeCustomer.eventTitle} · {activeCustomer.ticketName}
                  </p>
                </div>
                <span className="shrink-0 font-bold text-brand dark:text-lime">
                  {activeCustomer.ticketStatus}
                </span>
              </div>
            </motion.div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
