import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Globe2,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EmbeddedSeatmapViewer } from '../components/EmbeddedSeatmapViewer';
import { EventCover } from '../components/EventCover';
import { calculateTieredOrderFees, formatIDR, pricingConfig } from '../data/pricingConfig';
import { getAvailableTicketCount, getEventBySlug } from '../data/storage';

const STATUS_BADGE: Record<
  string,
  { label: string; className: string }
> = {
  upcoming: {
    label: 'Upcoming',
    className: 'bg-soft-purple text-brand dark:text-white',
  },
  ongoing: {
    label: 'Live Now',
    className: 'bg-soft-lime text-[#2D6A00] dark:text-lime',
  },
  'sold-out': {
    label: 'Sold Out',
    className: 'bg-surface2 text-muted',
  },
  completed: {
    label: 'Completed',
    className: 'bg-surface2 text-muted',
  },
};

export function EventDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const event = useMemo(() => (slug ? getEventBySlug(slug) : undefined), [slug]);

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [focusedTierId, setFocusedTierId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (!event) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <div className="tixfly-card p-10">
            <h1 className="text-2xl font-extrabold text-ink">Event Not Found</h1>
            <p className="mt-2 text-sm text-muted">
              This event link may be outdated or the event has been removed.
            </p>
            <Link
              to="/events"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Events</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isPurchasable = event.status === 'upcoming' || event.status === 'ongoing';
  const totalRemaining = getAvailableTicketCount(event);
  const statusBadge = STATUS_BADGE[event.status] ?? STATUS_BADGE.upcoming;

  const selectedCount = event.tickets.reduce(
    (sum, t) => sum + (quantities[t.id] ?? 0),
    0,
  );
  const subtotal = event.tickets.reduce(
    (sum, t) => sum + (quantities[t.id] ?? 0) * t.price,
    0,
  );
  const selectedLines = event.tickets
    .filter((t) => (quantities[t.id] ?? 0) > 0)
    .map((t) => ({ unitPrice: t.price, quantity: quantities[t.id] ?? 0 }));
  const fees = calculateTieredOrderFees(selectedLines);
  const estimatedTotal =
    event.feeResponsibility === 'buyer' ? subtotal + fees.totalFees : subtotal;

  const updateQty = (tierId: string, maxAllowed: number, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(maxAllowed, (prev[tierId] ?? 0) + delta));
      return { ...prev, [tierId]: next };
    });
  };

  const handleShare = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    toast.success('Event link copied to clipboard.');
  };

  const handleCheckout = () => {
    if (selectedCount === 0) {
      toast.error('Please select at least 1 ticket to continue.');
      return;
    }
    const serialized = event.tickets
      .filter((t) => (quantities[t.id] ?? 0) > 0)
      .map((t) => `${t.id}:${quantities[t.id]}`)
      .join(',');
    navigate(`/checkout/${event.id}?items=${encodeURIComponent(serialized)}`);
  };

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/events"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All Events</span>
          </Link>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Share Event</span>
          </button>
        </div>

        {/* Main 2-column layout */}
        <div className="grid items-start gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10">
          {/* Left Column: Event Content */}
          <div className="space-y-8">
            <div className="overflow-hidden rounded-[26px] border border-border bg-surface">
              <EventCover event={event} aspectClassName="aspect-[16/9]" />
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                  <span className={`inline-flex items-center rounded-full px-3 py-1 ${statusBadge.className}`}>
                    {statusBadge.label}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-surface2 px-3 py-1 text-ink">
                    {event.category}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface2 px-3 py-1 text-muted capitalize">
                    <Globe2 className="h-3 w-3" aria-hidden="true" />
                    {event.format}
                  </span>
                </div>

                <h1 className="mt-4 text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
                  {event.title}
                </h1>

                <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                      <Calendar className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Date &amp; Time
                      </p>
                      <p className="text-sm font-bold text-ink tabular-nums">
                        {event.displayDate}
                      </p>
                      <p className="text-xs text-muted tabular-nums">{event.time}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                      <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Location
                      </p>
                      <p className="text-sm font-bold text-ink">{event.venue}</p>
                      <p className="text-xs text-muted">{event.city}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {event.seatmapLayout && event.seatmapLayout.zones.length > 0 && (
              <EmbeddedSeatmapViewer
                layout={event.seatmapLayout}
                eventTitle={event.title}
                tickets={event.tickets}
                selectedQuantities={quantities}
                onSelectZoneTicket={(tierId) => setFocusedTierId(tierId)}
                onIncrementZoneTicket={(tierId) => {
                  if (!isPurchasable) return;
                  const targetTier = event.tickets.find((t) => t.id === tierId);
                  if (!targetTier) return;
                  const left = Math.max(0, targetTier.quota - targetTier.sold);
                  const maxPerOrder = Math.min(left, 6);
                  if (maxPerOrder <= 0) return;
                  setFocusedTierId(tierId);
                  updateQty(tierId, maxPerOrder, 1);
                  toast.success(`Added 1 × ${targetTier.name}`);
                }}
              />
            )}

            {/* About & Highlights */}
            <section className="tixfly-card p-6 sm:p-8">
              <h2 className="text-xl font-extrabold tracking-tight text-ink">
                About This Event
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                {event.description}
              </p>

              {event.highlights.length > 0 && (
                <div className="mt-6 border-t border-border pt-6">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-ink">
                    Event Highlights
                  </h3>
                  <ul className="mt-3.5 space-y-2.5">
                    {event.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-ink/90">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-lime"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface2 text-ink">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Hosted by
                    </p>
                    <p className="text-sm font-bold text-ink">{event.organizerName}</p>
                  </div>
                </div>

                {event.activatedAddons.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {event.activatedAddons.map((addonId) => {
                      const addon = pricingConfig.addons[addonId];
                      if (!addon) return null;
                      const qtyCount =
                        addon.model === 'fixed_per_person'
                          ? event.addonQuantities?.[addonId] ?? addon.defaultQuantity ?? 1
                          : null;
                      return (
                        <span
                          key={addonId}
                          className="inline-flex items-center gap-1 rounded-full bg-surface2 px-3 py-1 text-[11px] font-semibold text-ink"
                        >
                          <Sparkles className="h-3 w-3 text-brand dark:text-lime" aria-hidden="true" />
                          {addon.name}
                          {qtyCount ? ` (${qtyCount} ${addon.unitLabel ?? 'org'})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Schedule */}
            {event.schedule.length > 0 && (
              <section className="tixfly-card p-6 sm:p-8">
                <h2 className="text-xl font-extrabold tracking-tight text-ink">
                  Event Schedule
                </h2>
                <div className="mt-5 divide-y divide-border">
                  {event.schedule.map((slot, idx) => (
                    <div
                      key={`${slot.time}-${idx}`}
                      className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-purple px-3 py-1 text-xs font-bold text-brand tabular-nums dark:text-white">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {slot.time}
                        </span>
                        <span className="text-sm font-bold text-ink">{slot.title}</span>
                      </div>
                      {slot.stage && (
                        <span className="text-xs font-medium text-muted sm:text-right">
                          {slot.stage}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* FAQs & Terms */}
            {(event.faqs.length > 0 || event.terms.length > 0) && (
              <section className="tixfly-card p-6 sm:p-8">
                {event.faqs.length > 0 && (
                  <>
                    <h2 className="text-xl font-extrabold tracking-tight text-ink">
                      Frequently Asked Questions
                    </h2>
                    <div className="mt-4 divide-y divide-border">
                      {event.faqs.map((faq, idx) => {
                        const isOpen = openFaq === idx;
                        return (
                          <div key={faq.question} className="py-3">
                            <button
                              type="button"
                              onClick={() => setOpenFaq(isOpen ? null : idx)}
                              aria-expanded={isOpen}
                              className="flex w-full items-center justify-between gap-4 py-1 text-left text-sm font-bold text-ink hover:text-brand"
                            >
                              <span>{faq.question}</span>
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                                  isOpen ? 'rotate-180 text-brand' : ''
                                }`}
                              />
                            </button>
                            {isOpen && (
                              <p className="mt-2 pr-6 text-sm leading-relaxed text-muted">
                                {faq.answer}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}

                {event.terms.length > 0 && (
                  <div className={event.faqs.length > 0 ? 'mt-6 border-t border-border pt-6' : ''}>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-ink">
                      Terms &amp; Entry Policy
                    </h3>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted sm:text-sm">
                      {event.terms.map((term) => (
                        <li key={term}>{term}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Column: Sticky Ticket Selector */}
          <aside className="lg:sticky lg:top-[96px]">
            <div className="tixfly-card p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                    <Ticket className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-ink">
                      Select Tickets
                    </h2>
                    <p className="text-xs text-muted tabular-nums">
                      {isPurchasable
                        ? `${totalRemaining.toLocaleString('id-ID')} passes available`
                        : 'Ticket sales closed'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {event.tickets.map((tier) => {
                  const left = Math.max(0, tier.quota - tier.sold);
                  const qty = quantities[tier.id] ?? 0;
                  const maxPerOrder = Math.min(left, 6);
                  const disabled = !isPurchasable || left === 0;

                  return (
                    <div
                      key={tier.id}
                      className={`rounded-[18px] border p-4 transition-colors ${
                        qty > 0
                          ? 'border-brand bg-soft-purple/50'
                          : focusedTierId === tier.id
                            ? 'border-brand/70 bg-soft-purple/25 ring-2 ring-brand/25'
                            : 'border-border bg-surface2/55'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-ink">{tier.name}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-muted">
                            {tier.description}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-extrabold text-brand tabular-nums dark:text-lime">
                          {tier.price === 0 ? 'Free' : formatIDR(tier.price)}
                        </span>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                        <span className="text-[11px] font-semibold text-muted tabular-nums">
                          {left === 0
                            ? 'Sold out'
                            : left < 50
                              ? `Only ${left} left`
                              : `${left.toLocaleString('id-ID')} remaining`}
                        </span>

                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={disabled || qty === 0}
                            onClick={() => updateQty(tier.id, maxPerOrder, -1)}
                            aria-label={`Decrease quantity for ${tier.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-extrabold text-ink tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            disabled={disabled || qty >= maxPerOrder}
                            onClick={() => updateQty(tier.id, maxPerOrder, 1)}
                            aria-label={`Increase quantity for ${tier.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Summary */}
              <div className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
                <div className="flex items-center justify-between text-muted">
                  <span>Subtotal ({selectedCount} {selectedCount === 1 ? 'ticket' : 'tickets'})</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatIDR(subtotal)}
                  </span>
                </div>

                {selectedCount > 0 && (
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Service &amp; payment fee{' '}
                      {event.feeResponsibility === 'creator' ? '(covered by host)' : ''}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {event.feeResponsibility === 'creator'
                        ? 'Rp0'
                        : formatIDR(fees.totalFees)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="text-sm font-bold text-ink">Estimated Total</span>
                  <span className="text-xl font-extrabold text-brand tabular-nums dark:text-lime">
                    {formatIDR(estimatedTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={!isPurchasable || selectedCount === 0}
                onClick={handleCheckout}
                className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
              >
                <span>
                  {!isPurchasable
                    ? event.status === 'sold-out'
                      ? 'Sold Out'
                      : 'Event Ended'
                    : 'Continue to Guest Checkout'}
                </span>
                {isPurchasable && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>

              <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
                <ShieldCheck className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                <span>No account needed · Instant QR e-ticket delivery</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
