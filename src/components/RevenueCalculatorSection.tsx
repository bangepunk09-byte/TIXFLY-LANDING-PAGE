import { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Plus, RotateCcw, Ticket, Trash2 } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { useCreateEventModal } from './CreateEventModal';
import { MagneticWrap } from './MagneticWrap';
import { PlatformFeeInfoCard } from './PlatformFeeInfoCard';
import { useLanguage } from '../lib/i18n';
import { ScrollReveal } from './ScrollReveal';
import {
  calculateTieredOrderFees,
  clearCalculatorDraft,
  formatIDR,
  getUnitFeeMeta,
  loadCalculatorDraft,
  pricingConfig,
  saveCalculatorDraft,
} from '../data/pricingConfig';

interface TierRow {
  id: string;
  name: string;
  price: string;
  quantity: string;
}

type FeeBearer = 'organizer' | 'buyer';

const INITIAL_TIERS: TierRow[] = [
  { id: 'tier-1', name: 'Early Bird', price: '85000', quantity: '150' },
  { id: 'tier-2', name: 'General Admission', price: '150000', quantity: '200' },
];

export function RevenueCalculatorSection() {
  const { isId } = useLanguage();
  const { openCreateEventModal } = useCreateEventModal();
  const [tiers, setTiers] = useState<TierRow[]>(() => {
    const draft = loadCalculatorDraft();
    return draft?.tiers ?? INITIAL_TIERS;
  });
  const [feeBearer, setFeeBearer] = useState<FeeBearer>(() => {
    const draft = loadCalculatorDraft();
    return draft?.feeBearer ?? 'organizer';
  });

  const { flatThreshold, flatFee, aboveRate } = pricingConfig.ticketing;

  const persistDraft = (nextTiers: TierRow[], nextBearer: FeeBearer) => {
    saveCalculatorDraft({ tiers: nextTiers, feeBearer: nextBearer });
  };

  const summary = useMemo(() => {
    const lines = tiers.map((row) => ({
      unitPrice: Math.max(0, Number(row.price.replace(/\D/g, '')) || 0),
      quantity: Math.max(0, Number(row.quantity.replace(/\D/g, '')) || 0),
    }));

    const result = calculateTieredOrderFees(lines);
    const netPayout =
      feeBearer === 'organizer'
        ? Math.max(0, result.subtotal - result.platformFee)
        : result.subtotal;
    const buyerTotal =
      feeBearer === 'buyer'
        ? result.subtotal + result.platformFee
        : result.subtotal;

    return {
      grossSales: result.subtotal,
      totalTickets: result.ticketCount,
      serviceFee: result.platformFee,
      flatTicketCount: result.flatTicketCount,
      percentTicketCount: result.percentTicketCount,
      netPayout,
      buyerTotal,
    };
  }, [tiers, feeBearer]);

  const addTier = () => {
    if (tiers.length >= 5) return;
    const nextIndex = tiers.length + 1;
    const nextTiers: TierRow[] = [
      ...tiers,
      {
        id: `tier-${Date.now()}-${nextIndex}`,
        name: nextIndex === 3 ? 'VIP Pass' : `Tier ${nextIndex}`,
        price: nextIndex === 3 ? '350000' : '100000',
        quantity: nextIndex === 3 ? '80' : '100',
      },
    ];
    setTiers(nextTiers);
    persistDraft(nextTiers, feeBearer);
  };

  const removeTier = (id: string) => {
    if (tiers.length <= 1) return;
    const nextTiers = tiers.filter((item) => item.id !== id);
    setTiers(nextTiers);
    persistDraft(nextTiers, feeBearer);
  };

  const updateTier = (id: string, field: keyof Omit<TierRow, 'id'>, value: string) => {
    const nextTiers = tiers.map((item) => {
      if (item.id !== id) return item;
      if (field === 'price' || field === 'quantity') {
        return { ...item, [field]: value.replace(/\D/g, '') };
      }
      return { ...item, [field]: value };
    });
    setTiers(nextTiers);
    persistDraft(nextTiers, feeBearer);
  };

  const updateFeeBearer = (nextBearer: FeeBearer) => {
    setFeeBearer(nextBearer);
    persistDraft(tiers, nextBearer);
  };

  const resetCalculator = () => {
    setTiers(INITIAL_TIERS);
    setFeeBearer('organizer');
    clearCalculatorDraft();
  };

  return (
    <section
      id="revenue-calculator"
      aria-labelledby="revenue-calculator-heading"
      className="border-t border-border bg-surface py-14 lg:py-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <ScrollReveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2
              id="revenue-calculator-heading"
              className="text-[clamp(1.9rem,3.4vw,2.85rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink"
            >
              {isId ? 'Kalkulator Pendapatan Event' : 'Event Revenue Calculator'}
            </h2>
            <p className="mt-3 text-base text-muted sm:text-lg">
              {isId
                ? 'Simulasikan penjualan tiket kotor, biaya platform bertingkat, dan estimasi hasil bersih secara real-time.'
                : 'Simulate gross ticket sales, tiered platform fees, and your estimated net payout in real time.'}
            </p>
          </div>

          <button
            type="button"
            onClick={resetCalculator}
            className="inline-flex h-10 items-center gap-2 self-start rounded-full border border-border bg-surface2/70 px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset Contoh' : 'Reset Example'}</span>
          </button>
        </ScrollReveal>

        <ScrollReveal delay={0.08}>
        <div className="tixfly-card mt-8 grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-10">
          {/* Left Column: Ticket Tiers & Fee Model */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                  <Ticket className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">
                    {isId ? 'Kategori Tiket' : 'Ticket Categories'}
                  </h3>
                  <p className="text-xs text-muted">
                    {isId
                      ? `Biaya berubah otomatis di batas ${formatIDR(flatThreshold)} per tiket.`
                      : `Fee switches automatically at ${formatIDR(flatThreshold)} per ticket.`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={addTier}
                disabled={tiers.length >= 5}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink whitespace-nowrap shrink-0 transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Tambah Tier' : 'Add Tier'}</span>
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {tiers.map((tier, idx) => {
                const numericPrice = Math.max(0, Number(tier.price.replace(/\D/g, '')) || 0);
                const feeMeta = getUnitFeeMeta(numericPrice);

                return (
                  <div
                    key={tier.id}
                    className="rounded-[18px] border border-border bg-surface2/55 p-4 transition-colors focus-within:border-brand/50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={tier.name}
                        onChange={(e) => updateTier(tier.id, 'name', e.target.value)}
                        placeholder={`Ticket Tier ${idx + 1}`}
                        aria-label={`Ticket tier ${idx + 1} name`}
                        className="h-10 w-full rounded-[12px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                      />
                      <span
                        className={`hidden shrink-0 rounded-full px-3 py-1 text-[11px] font-bold tabular-nums sm:inline-flex ${
                          feeMeta.type === 'flat'
                            ? 'bg-soft-lime text-[#2D6A00] dark:text-lime'
                            : feeMeta.type === 'percent'
                              ? 'bg-soft-purple text-brand dark:text-white'
                              : 'bg-surface text-muted'
                        }`}
                      >
                        {feeMeta.label}
                      </span>
                      {tiers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTier(tier.id)}
                          aria-label={`Remove ${tier.name || `Tier ${idx + 1}`}`}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-muted transition-colors hover:border-red-500/40 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {isId ? 'Harga (IDR)' : 'Price (IDR)'}
                        </span>
                        <div className="flex h-10 items-center rounded-[12px] border border-border bg-surface px-3.5 focus-within:border-brand">
                          <span className="mr-2 text-xs font-semibold text-muted">Rp</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tier.price}
                            onChange={(e) => updateTier(tier.id, 'price', e.target.value)}
                            placeholder="0"
                            className="w-full bg-transparent text-sm font-bold text-ink tabular-nums focus:outline-none"
                          />
                        </div>
                      </label>

                      <label className="block">
                        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {isId ? 'Jumlah Tiket' : 'Ticket Quantity'}
                        </span>
                        <div className="flex h-10 items-center rounded-[12px] border border-border bg-surface px-3.5 focus-within:border-brand">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tier.quantity}
                            onChange={(e) => updateTier(tier.id, 'quantity', e.target.value)}
                            placeholder="0"
                            className="w-full bg-transparent text-sm font-bold text-ink tabular-nums focus:outline-none"
                          />
                          <span className="ml-2 text-xs font-medium text-muted">tix</span>
                        </div>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Fee Responsibility Selector */}
            <div className="mt-5 rounded-[18px] border border-border bg-surface2/55 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                {isId ? 'Penanggung Biaya Platform' : 'Platform Fee Responsibility'}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updateFeeBearer('organizer')}
                  aria-pressed={feeBearer === 'organizer'}
                  className={`flex flex-col items-start rounded-[14px] border p-3.5 text-left transition-all ${
                    feeBearer === 'organizer'
                      ? 'border-brand bg-soft-purple/70 shadow-xs'
                      : 'border-border bg-surface hover:border-brand/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-ink">
                      {isId ? 'Ditanggung Organizer' : 'Paid by Organizer'}
                    </span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 ${
                        feeBearer === 'organizer'
                          ? 'border-brand bg-brand ring-2 ring-brand/25'
                          : 'border-muted/50'
                      }`}
                    />
                  </div>
                  <span className="mt-1.5 text-xs leading-relaxed text-muted">
                    {isId
                      ? 'Biaya bertingkat dipotong dari total penjualan tiket kotor.'
                      : 'Tiered fee is deducted from your gross ticket sales.'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => updateFeeBearer('buyer')}
                  aria-pressed={feeBearer === 'buyer'}
                  className={`flex flex-col items-start rounded-[14px] border p-3.5 text-left transition-all ${
                    feeBearer === 'buyer'
                      ? 'border-brand bg-soft-purple/70 shadow-xs'
                      : 'border-border bg-surface hover:border-brand/40'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-ink">
                      {isId ? 'Ditanggung Pembeli' : 'Paid by Buyer'}
                    </span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 ${
                        feeBearer === 'buyer'
                          ? 'border-brand bg-brand ring-2 ring-brand/25'
                          : 'border-muted/50'
                      }`}
                    />
                  </div>
                  <span className="mt-1.5 text-xs leading-relaxed text-muted">
                    {isId
                      ? 'Biaya bertingkat ditambahkan transparan saat checkout pembeli.'
                      : 'Tiered fee is added transparently at attendee checkout.'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Live Revenue Breakdown */}
          <div className="flex flex-col justify-between gap-4 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-lime text-[#2D6A00] dark:text-lime">
                  <Calculator className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-ink">
                    {isId ? 'Ringkasan Pendapatan' : 'Revenue Summary'}
                  </h3>
                  <p className="text-xs text-muted tabular-nums">
                    {isId
                      ? `Kalkulasi langsung dari ${summary.totalTickets.toLocaleString('id-ID')} tiket.`
                      : `Live calculation across ${summary.totalTickets.toLocaleString('id-ID')} tickets.`}
                  </p>
                </div>
              </div>

              <PlatformFeeInfoCard />

              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-[16px] border border-border bg-surface2/55 px-4 py-3.5">
                  <div>
                    <p className="text-xs font-medium text-muted">
                      {isId ? 'Total Penjualan Tiket (GMV)' : 'Total Ticket Sales (GMV)'}
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-ink tabular-nums">
                      <AnimatedNumber value={summary.grossSales} format={(v) => formatIDR(Math.round(v))} />
                    </p>
                  </div>
                  <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted tabular-nums">
                    <AnimatedNumber value={summary.totalTickets} /> {isId ? 'tiket' : 'tix'}
                  </span>
                </div>

                <div className="rounded-[16px] border border-border bg-surface2/55 px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-muted">
                        {isId ? 'Total Biaya Platform (Tiering)' : 'Total Platform Fee (Tiered)'}
                      </p>
                      <p
                        className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                          summary.serviceFee === 0
                            ? 'text-muted'
                            : feeBearer === 'organizer'
                              ? 'text-ink'
                              : 'text-brand dark:text-lime'
                        }`}
                      >
                        <AnimatedNumber
                          value={summary.serviceFee}
                          format={(v) => {
                            const rounded = Math.round(v);
                            if (rounded === 0) return formatIDR(0);
                            return `${feeBearer === 'organizer' ? '-' : '+'}${formatIDR(rounded)}`;
                          }}
                        />
                      </p>
                    </div>
                    <span className="text-right text-xs font-semibold text-muted">
                      {feeBearer === 'organizer'
                        ? isId ? 'Ditanggung organizer' : 'Paid by organizer'
                        : isId ? 'Ditanggung pembeli' : 'Paid by buyer'}
                    </span>
                  </div>
                  {(summary.flatTicketCount > 0 || summary.percentTicketCount > 0) && (
                    <div className="mt-2.5 flex flex-wrap gap-2 border-t border-border/70 pt-2.5 text-[11px] font-medium text-muted tabular-nums">
                      {summary.flatTicketCount > 0 && (
                        <span>
                          {summary.flatTicketCount.toLocaleString('id-ID')} {isId ? 'tiket' : 'tix'} × {formatIDR(flatFee)} flat
                        </span>
                      )}
                      {summary.flatTicketCount > 0 && summary.percentTicketCount > 0 && (
                        <span aria-hidden="true">·</span>
                      )}
                      {summary.percentTicketCount > 0 && (
                        <span>
                          {summary.percentTicketCount.toLocaleString('id-ID')} {isId ? 'tiket' : 'tix'} × {aboveRate}%
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Highlighted Net Payout Card */}
            <div className="rounded-[20px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white shadow-[0_18px_38px_-18px_rgba(81,62,221,0.65)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-lime">
                  {isId ? 'Estimasi Pendapatan Bersih' : 'Estimated Net Payout'}
                </p>
                {feeBearer === 'buyer' && summary.grossSales > 0 && (
                  <span className="text-xs font-medium text-white/80 tabular-nums">
                    {isId ? 'Total pembeli' : 'Buyer total'}:{' '}
                    <AnimatedNumber value={summary.buyerTotal} format={(v) => formatIDR(Math.round(v))} />
                  </span>
                )}
              </div>

              <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                <AnimatedNumber value={summary.netPayout} format={(v) => formatIDR(Math.round(v))} />
              </p>

              <p className="mt-2 text-xs leading-relaxed text-white/80">
                {feeBearer === 'organizer'
                  ? isId
                    ? 'Jumlah bersih yang diterima setelah dikurangi biaya platform TixFly.'
                    : 'Net amount settled after deducting the tiered TixFly platform fee.'
                  : isId
                    ? 'Anda menerima 100% harga tiket; pembeli menanggung biaya platform saat checkout.'
                    : 'You keep 100% of ticket face value; buyers cover the tiered platform fee at checkout.'}
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <MagneticWrap className="flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      persistDraft(tiers, feeBearer);
                      openCreateEventModal();
                    }}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-extrabold text-black transition-transform hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <span>{isId ? 'Buat Event & Aktifkan Paket' : 'Create Event & Launch Package'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </MagneticWrap>
              </div>
            </div>
          </div>
        </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
