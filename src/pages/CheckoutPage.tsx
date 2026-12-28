import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CreditCard,
  Landmark,
  Lock,
  Mail,
  MapPin,
  QrCode,
  Smartphone,
  User,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EventCover } from '../components/EventCover';
import { PillDropdown } from '../components/PillDropdown';
import { calculateTieredOrderFees, formatIDR } from '../data/pricingConfig';
import { createOrder, generateOrderId, getEventById } from '../data/storage';
import type { OrderItemLine, PaymentMethod } from '../types/tixfly';

const JERSEY_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  subtitle: string;
  defaultChannel: string;
  Icon: typeof QrCode;
}[] = [
  {
    id: 'qris',
    label: 'QRIS',
    subtitle: 'Instant scan with any Indonesian banking or e-wallet app.',
    defaultChannel: 'QRIS Instant',
    Icon: QrCode,
  },
  {
    id: 'va',
    label: 'Virtual Account',
    subtitle: 'BCA, Mandiri, BNI & BRI automated transfer verification.',
    defaultChannel: 'BCA Virtual Account',
    Icon: Landmark,
  },
  {
    id: 'ewallet',
    label: 'E-Wallet',
    subtitle: 'Quick mobile checkout via GoPay, OVO, or DANA.',
    defaultChannel: 'GoPay',
    Icon: Smartphone,
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    subtitle: 'Visa & Mastercard with 3D-Secure verification.',
    defaultChannel: 'Visa / Mastercard',
    Icon: CreditCard,
  },
];

export function CheckoutPage() {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const event = useMemo(() => (eventId ? getEventById(eventId) : undefined), [eventId]);

  const items: OrderItemLine[] = useMemo(() => {
    if (!event) return [];
    const raw = searchParams.get('items') ?? '';
    const parsed: OrderItemLine[] = [];

    for (const pair of raw.split(',')) {
      const [tierId, qtyStr] = pair.split(':');
      const qty = Math.max(0, Math.min(6, Number(qtyStr) || 0));
      if (!tierId || qty <= 0) continue;
      const tier = event.tickets.find((t) => t.id === tierId);
      if (!tier) continue;
      const available = Math.max(0, tier.quota - tier.sold);
      const safeQty = Math.min(qty, available);
      if (safeQty <= 0) continue;
      parsed.push({
        ticketCategoryId: tier.id,
        ticketName: tier.name,
        unitPrice: tier.price,
        quantity: safeQty,
        lineTotal: tier.price * safeQty,
      });
    }

    return parsed;
  }, [event, searchParams]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [jerseySize, setJerseySize] = useState('M');
  const [dob, setDob] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');

  if (!event || items.length === 0) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <div className="tixfly-card p-10">
            <h1 className="text-2xl font-extrabold text-ink">No Tickets Selected</h1>
            <p className="mt-2 text-sm text-muted">
              Choose your ticket tiers on the event page first to continue with guest checkout.
            </p>
            <Link
              to={event ? `/events/${event.slug}` : '/events'}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{event ? 'Return to Event' : 'Browse Events'}</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const totalTickets = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const fees = calculateTieredOrderFees(items);
  const buyerTotal =
    event.feeResponsibility === 'buyer' ? subtotal + fees.totalFees : subtotal;
  const organizerNet =
    event.feeResponsibility === 'creator'
      ? Math.max(0, subtotal - fees.totalFees)
      : subtotal;

  const needsJersey = event.requiredFields?.includes('jerseySize');
  const needsDob = event.requiredFields?.includes('dob');
  const needsPhone = event.requiredFields?.includes('phone');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error('Please enter a valid email address for your e-ticket delivery.');
      return;
    }
    if (needsPhone && !phone.trim()) {
      toast.error('Please provide a mobile phone number for event updates.');
      return;
    }

    const methodObj =
      PAYMENT_OPTIONS.find((p) => p.id === paymentMethod) ?? PAYMENT_OPTIONS[0];
    const now = new Date();
    const expires = new Date(now.getTime() + 15 * 60 * 1000);

    const order = createOrder({
      id: generateOrderId(),
      eventId: event.id,
      eventSlug: event.slug,
      eventTitle: event.title,
      eventDate: event.displayDate,
      eventTime: event.time,
      eventVenue: event.venue,
      eventCity: event.city,
      eventCoverImage: event.coverImage,
      eventPosterTheme: event.posterTheme,
      eventCategory: event.category,
      items,
      buyer: {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        jerseySize: needsJersey ? jerseySize : undefined,
        dob: needsDob ? dob || undefined : undefined,
      },
      feeResponsibility: event.feeResponsibility,
      subtotal,
      platformFee: fees.platformFee,
      gatewayFee: fees.gatewayFee,
      totalFees: fees.totalFees,
      buyerTotal,
      organizerNet,
      paymentMethod,
      paymentChannel: methodObj.defaultChannel,
      status: 'pending',
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      ticketIds: [],
    });

    navigate(`/payment/${order.id}`);
  };

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Tickets</span>
          </Link>

          <div className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
            <span className="rounded-full bg-brand px-3 py-1 text-white">1. Details</span>
            <span aria-hidden="true">→</span>
            <span className="rounded-full bg-surface2 px-3 py-1">2. Payment</span>
            <span aria-hidden="true">→</span>
            <span className="rounded-full bg-surface2 px-3 py-1">3. E-Ticket</span>
          </div>
        </div>

        <div className="mb-8">
          <h1 className="text-[clamp(1.9rem,3.4vw,2.75rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
            Guest Checkout
          </h1>
          <p className="mt-2 text-sm text-muted sm:text-base">
            No account or password needed. Your unique QR e-tickets will be issued immediately after payment.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10"
        >
          {/* Left: Attendee Details & Payment Method */}
          <div className="space-y-6">
            <section className="tixfly-card p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-ink">Attendee Information</h2>
                  <p className="text-xs text-muted">
                    Tickets and receipts will be linked to this email address.
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Full Name *
                  </span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Nadia Pratama"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Email Address *
                    </span>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Phone Number {needsPhone ? '*' : '(Optional)'}
                    </span>
                    <input
                      type="tel"
                      required={needsPhone}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none tabular-nums"
                    />
                  </label>
                </div>

                {(needsJersey || needsDob) && (
                  <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                    {needsJersey && (
                      <div>
                        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                          Race Jersey Size
                        </span>
                        <PillDropdown
                          ariaLabel="Jersey Size"
                          value={jerseySize}
                          onChange={setJerseySize}
                          options={JERSEY_SIZES.map((s) => ({
                            value: s,
                            label: `Size ${s}`,
                          }))}
                        />
                      </div>
                    )}
                    {needsDob && (
                      <label className="block">
                        <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                          Date of Birth
                        </span>
                        <input
                          type="date"
                          value={dob}
                          onChange={(e) => setDob(e.target.value)}
                          className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Payment Method */}
            <section className="tixfly-card p-6 sm:p-8">
              <h2 className="text-lg font-extrabold text-ink">Payment Method</h2>
              <p className="mt-1 text-xs text-muted">
                You will complete a simulated payment on the next screen — no real charge is made.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.Icon;
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPaymentMethod(opt.id)}
                      className={`flex flex-col items-start rounded-[16px] border p-4 text-left transition-all ${
                        active
                          ? 'border-brand bg-soft-purple/60 shadow-xs'
                          : 'border-border bg-surface2/45 hover:border-brand/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-brand dark:text-lime">
                          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                        </span>
                        <span
                          className={`h-4 w-4 rounded-full border-2 ${
                            active
                              ? 'border-brand bg-brand ring-2 ring-brand/25'
                              : 'border-muted/50'
                          }`}
                        />
                      </div>
                      <p className="mt-3 text-sm font-bold text-ink">{opt.label}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">
                        {opt.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right: Sticky Order Summary */}
          <aside className="lg:sticky lg:top-[96px]">
            <div className="tixfly-card overflow-hidden">
              <div className="flex gap-4 border-b border-border p-5">
                <div className="w-24 shrink-0 overflow-hidden rounded-xl">
                  <EventCover event={event} aspectClassName="aspect-[4/3]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                    {event.category}
                  </p>
                  <h2 className="mt-0.5 text-sm font-extrabold leading-snug text-ink line-clamp-2">
                    {event.title}
                  </h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted tabular-nums">
                    <Calendar className="h-3 w-3 shrink-0" />
                    <span className="truncate">{event.displayDate}</span>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{event.city}</span>
                  </p>
                </div>
              </div>

              <div className="p-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Ticket Summary
                </h3>
                <div className="mt-3 space-y-2.5">
                  {items.map((line) => (
                    <div
                      key={line.ticketCategoryId}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-ink">
                          {line.quantity}× {line.ticketName}
                        </p>
                        <p className="text-xs text-muted tabular-nums">
                          {formatIDR(line.unitPrice)} each
                        </p>
                      </div>
                      <span className="shrink-0 font-bold text-ink tabular-nums">
                        {formatIDR(line.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 space-y-2 border-t border-border pt-4 text-xs">
                  <div className="flex items-center justify-between text-muted">
                    <span>Subtotal ({totalTickets} {totalTickets === 1 ? 'pass' : 'passes'})</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatIDR(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Platform fee{' '}
                      {event.feeResponsibility === 'creator'
                        ? '(paid by host)'
                        : '(tiered)'}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {event.feeResponsibility === 'creator' ? 'Rp0' : formatIDR(fees.platformFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Payment gateway fee {event.feeResponsibility === 'creator' ? '(paid by host)' : ''}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {event.feeResponsibility === 'creator' ? 'Rp0' : formatIDR(fees.gatewayFee)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <span className="text-sm font-bold text-ink">Total Due</span>
                  <span className="text-2xl font-extrabold text-brand tabular-nums dark:text-lime">
                    {formatIDR(buyerTotal)}
                  </span>
                </div>

                <button
                  type="submit"
                  className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                >
                  <span>Proceed to Payment</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prototype sandbox checkout · Instant QR issuance</span>
                </p>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
}
