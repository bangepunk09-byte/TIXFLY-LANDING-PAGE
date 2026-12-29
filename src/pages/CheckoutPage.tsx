import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
  CreditCard,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Mic2,
  Music2,
  QrCode,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Ticket,
  Trophy,
  User,
} from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckoutFormBuilder } from '../components/CheckoutFormBuilder';
import { EventCover } from '../components/EventCover';
import { PillDropdown } from '../components/PillDropdown';
import {
  CATEGORY_CHECKOUT_TEMPLATES,
  resolveEventCheckoutFields,
  type CategoryCheckoutTemplate,
} from '../data/checkoutFormTemplates';
import { calculateTieredOrderFees, formatIDR } from '../data/pricingConfig';
import {
  createOrder,
  generateOrderId,
  getEventById,
  updateEventCheckoutFields,
} from '../data/storage';
import { useLanguage } from '../lib/i18n';
import type {
  CheckoutResponseEntry,
  CustomCheckoutField,
  OrderItemLine,
  PaymentMethod,
} from '../types/tixfly';

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  subtitleEn: string;
  subtitleId: string;
  defaultChannel: string;
  Icon: typeof QrCode;
}[] = [
  {
    id: 'qris',
    label: 'QRIS',
    subtitleEn: 'Instant scan with any Indonesian banking or e-wallet app.',
    subtitleId: 'Scan instan lewat semua aplikasi mobile banking & e-wallet.',
    defaultChannel: 'QRIS Instant',
    Icon: QrCode,
  },
  {
    id: 'va',
    label: 'Virtual Account',
    subtitleEn: 'BCA, Mandiri, BNI & BRI automated transfer verification.',
    subtitleId: 'Verifikasi otomatis BCA, Mandiri, BNI & BRI.',
    defaultChannel: 'BCA Virtual Account',
    Icon: Landmark,
  },
  {
    id: 'ewallet',
    label: 'E-Wallet',
    subtitleEn: 'Quick mobile checkout via GoPay, OVO, or DANA.',
    subtitleId: 'Bayar praktis lewat GoPay, OVO, atau DANA.',
    defaultChannel: 'GoPay',
    Icon: Smartphone,
  },
  {
    id: 'card',
    label: 'Credit / Debit Card',
    subtitleEn: 'Visa & Mastercard with 3D-Secure verification.',
    subtitleId: 'Visa & Mastercard dengan proteksi 3D-Secure.',
    defaultChannel: 'Visa / Mastercard',
    Icon: CreditCard,
  },
];

function getCategoryIcon(iconKey: CategoryCheckoutTemplate['iconKey']) {
  switch (iconKey) {
    case 'music':
      return Music2;
    case 'sports':
      return Trophy;
    case 'conference':
      return Mic2;
    case 'expo':
      return Store;
    case 'brand':
      return Sparkles;
    case 'park':
      return Ticket;
    case 'virtual':
      return Radio;
    case 'tour':
      return Compass;
  }
}

export function CheckoutPage() {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isId } = useLanguage();

  const [eventVersion, setEventVersion] = useState(0);
  const event = useMemo(
    () => (eventId ? getEventById(eventId) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [eventId, eventVersion],
  );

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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [showCustomizer, setShowCustomizer] = useState(false);

  const [checkoutFields, setCheckoutFields] = useState<CustomCheckoutField[]>(() =>
    event ? resolveEventCheckoutFields(event) : [],
  );

  const [fieldValues, setFieldValues] = useState<Record<string, string | boolean>>({});

  useEffect(() => {
    if (!event) return;
    const resolved = resolveEventCheckoutFields(event);
    setCheckoutFields(resolved);
    setFieldValues((prev) => {
      const next = { ...prev };
      for (const f of resolved) {
        if (next[f.id] === undefined) {
          if (f.type === 'select' && f.options && f.options.length > 0) {
            next[f.id] = f.options[0];
          } else if (f.type === 'checkbox') {
            next[f.id] = false;
          } else {
            next[f.id] = '';
          }
        }
      }
      return next;
    });
  }, [event]);

  const handleUpdateCustomFields = (nextFields: CustomCheckoutField[]) => {
    setCheckoutFields(nextFields);
    if (event) {
      updateEventCheckoutFields(event.id, nextFields);
      setEventVersion((v) => v + 1);
    }
    setFieldValues((prev) => {
      const next = { ...prev };
      for (const f of nextFields) {
        if (next[f.id] === undefined) {
          next[f.id] =
            f.type === 'select' && f.options?.[0]
              ? f.options[0]
              : f.type === 'checkbox'
                ? false
                : '';
        }
      }
      return next;
    });
  };

  if (!event || items.length === 0) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <div className="tixfly-card p-10">
            <h1 className="text-2xl font-extrabold text-ink">
              {isId ? 'Belum Ada Tiket Dipilih' : 'No Tickets Selected'}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {isId
                ? 'Pilih kategori tiket di halaman event terlebih dahulu untuk lanjut ke checkout.'
                : 'Choose your ticket tiers on the event page first to continue with guest checkout.'}
            </p>
            <Link
              to={event ? `/events/${event.slug}` : '/events'}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{event ? (isId ? 'Kembali ke Event' : 'Return to Event') : isId ? 'Jelajahi Event' : 'Browse Events'}</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const categoryTemplate =
    CATEGORY_CHECKOUT_TEMPLATES[event.category] ??
    CATEGORY_CHECKOUT_TEMPLATES['Music & Concerts'];
  const CategoryIcon = getCategoryIcon(categoryTemplate.iconKey);
  const activeFields = checkoutFields.filter((f) => f.enabled ?? true);

  const totalTickets = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const fees = calculateTieredOrderFees(items);
  const buyerTotal =
    event.feeResponsibility === 'buyer' ? subtotal + fees.totalFees : subtotal;
  const organizerNet =
    event.feeResponsibility === 'creator'
      ? Math.max(0, subtotal - fees.totalFees)
      : subtotal;

  const needsPhone = event.requiredFields?.includes('phone') ?? true;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      toast.error(isId ? 'Mohon isi nama lengkap Anda.' : 'Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error(
        isId
          ? 'Masukkan alamat email yang valid untuk pengiriman e-tiket.'
          : 'Please enter a valid email address for your e-ticket delivery.',
      );
      return;
    }
    if (needsPhone && !phone.trim()) {
      toast.error(
        isId
          ? 'Masukkan nomor WhatsApp/HP untuk info event.'
          : 'Please provide a mobile phone number for event updates.',
      );
      return;
    }

    // Validate unique category & custom fields
    const collectedResponses: CheckoutResponseEntry[] = [];
    for (const field of activeFields) {
      const label = isId ? field.labelId ?? field.label : field.label;
      const val = fieldValues[field.id];

      if (field.type === 'checkbox') {
        if (field.required && val !== true) {
          toast.error(
            isId
              ? `Mohon centang persetujuan: "${label}"`
              : `Please confirm: "${label}"`,
          );
          return;
        }
        if (val === true) {
          collectedResponses.push({
            fieldId: field.id,
            label,
            value: isId ? 'Disetujui' : 'Confirmed',
          });
        }
      } else {
        const strVal = String(val ?? '').trim();
        if (field.required && !strVal) {
          toast.error(
            isId ? `Kolom "${label}" wajib diisi.` : `Please complete "${label}".`,
          );
          return;
        }
        if (strVal) {
          collectedResponses.push({
            fieldId: field.id,
            label,
            value: strVal,
          });
        }
      }
    }

    const jerseyResponse = collectedResponses.find((r) => r.fieldId === 'sports_jersey');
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
        jerseySize: jerseyResponse?.value,
        customResponses: collectedResponses,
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
            <span>{isId ? 'Ubah Tiket' : 'Edit Tickets'}</span>
          </Link>

          <div className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
            <span className="rounded-full bg-brand px-3 py-1 text-white">
              {isId ? '1. Data Peserta' : '1. Details'}
            </span>
            <span aria-hidden="true">→</span>
            <span className="rounded-full bg-surface2 px-3 py-1">
              {isId ? '2. Pembayaran' : '2. Payment'}
            </span>
            <span aria-hidden="true">→</span>
            <span className="rounded-full bg-surface2 px-3 py-1">3. E-Ticket</span>
          </div>
        </div>

        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${categoryTemplate.accentBgClass} ${categoryTemplate.accentTextClass} ${categoryTemplate.accentBorderClass}`}
            >
              <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {event.category} · {isId ? categoryTemplate.badgeId : categoryTemplate.badgeEn}
            </span>
            <h1 className="mt-2.5 text-[clamp(1.9rem,3.4vw,2.75rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
              {isId ? 'Form Pembelian Tiket' : 'Ticket Registration & Checkout'}
            </h1>
            <p className="mt-1.5 text-sm text-muted sm:text-base">
              {isId
                ? 'Tanpa wajib buat akun. E-tiket QR unik langsung terbit setelah pembayaran dikonfirmasi.'
                : 'No account or password needed. Your unique QR e-tickets will be issued immediately after payment.'}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10"
        >
          {/* Left: Attendee Core Info + Unique Category Form + Payment Method */}
          <div className="space-y-6">
            {/* 1. Core Contact Information */}
            <section className="tixfly-card p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-ink">
                    {isId ? 'Data Pemesan Utama' : 'Primary Buyer Contact'}
                  </h2>
                  <p className="text-xs text-muted">
                    {isId
                      ? 'E-tiket QR dan bukti pembayaran dikirim ke email ini.'
                      : 'Tickets and receipts will be linked to this email address.'}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    {isId ? 'Nama Lengkap *' : 'Full Name *'}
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
                      {isId ? 'Alamat Email *' : 'Email Address *'}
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
                      {isId ? 'No. WhatsApp / HP' : 'Phone Number'}{' '}
                      {needsPhone ? '*' : isId ? '(Opsional)' : '(Optional)'}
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
              </div>
            </section>

            {/* 2. Unique Category-Specific & Customizable Form Section */}
            <section
              className={`tixfly-card border p-6 sm:p-8 ${categoryTemplate.accentBorderClass}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${categoryTemplate.accentBgClass} ${categoryTemplate.accentTextClass}`}
                  >
                    <CategoryIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${categoryTemplate.accentTextClass}`}
                    >
                      {isId ? categoryTemplate.badgeId : categoryTemplate.badgeEn}
                    </p>
                    <h2 className="mt-0.5 text-lg font-extrabold text-ink">
                      {isId ? categoryTemplate.titleId : categoryTemplate.titleEn}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">
                      {isId ? categoryTemplate.subtitleId : categoryTemplate.subtitleEn}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomizer((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                    showCustomizer
                      ? 'border-brand bg-brand text-white'
                      : 'border-border bg-surface2 text-ink hover:border-brand/50'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Custom Form' : 'Customize Form'}</span>
                </button>
              </div>

              {/* Optional Inline Organizer Customizer */}
              {showCustomizer && (
                <div className="mt-5">
                  <CheckoutFormBuilder
                    category={event.category}
                    fields={checkoutFields}
                    onChange={handleUpdateCustomFields}
                    compact
                  />
                </div>
              )}

              {/* Dynamic Unique Category + Custom Fields */}
              {activeFields.length > 0 ? (
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {activeFields.map((field) => {
                    const label = isId ? field.labelId ?? field.label : field.label;
                    const placeholder = isId
                      ? field.placeholderId ?? field.placeholder ?? ''
                      : field.placeholder ?? '';
                    const val = fieldValues[field.id];
                    const fullSpan =
                      field.type === 'checkbox' || field.type === 'textarea';

                    if (field.type === 'checkbox') {
                      return (
                        <label
                          key={field.id}
                          className="sm:col-span-2 flex cursor-pointer items-start gap-3 rounded-[14px] border border-border bg-surface2/50 p-3.5 text-xs leading-relaxed text-ink transition-colors hover:border-brand/40"
                        >
                          <input
                            type="checkbox"
                            checked={val === true}
                            onChange={(e) =>
                              setFieldValues((prev) => ({
                                ...prev,
                                [field.id]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 accent-[#6043E8]"
                          />
                          <span className="font-semibold">
                            {label}
                            {field.required && <span className="ml-1 text-brand dark:text-lime">*</span>}
                          </span>
                        </label>
                      );
                    }

                    if (field.type === 'select' && field.options && field.options.length > 0) {
                      return (
                        <div key={field.id} className="block">
                          <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                            <span>
                              {label} {field.required ? '*' : ''}
                            </span>
                            {!field.isCategoryDefault && (
                              <span className="rounded bg-lime/20 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2D6A00] dark:text-lime">
                                Custom
                              </span>
                            )}
                          </span>
                          <PillDropdown
                            ariaLabel={label}
                            value={String(val || field.options[0])}
                            onChange={(nextVal) =>
                              setFieldValues((prev) => ({ ...prev, [field.id]: nextVal }))
                            }
                            options={field.options.map((opt) => ({
                              value: opt,
                              label: opt,
                            }))}
                          />
                        </div>
                      );
                    }

                    if (field.type === 'textarea') {
                      return (
                        <label key={field.id} className="sm:col-span-2 block">
                          <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                            <span>
                              {label} {field.required ? '*' : ''}
                            </span>
                            {!field.isCategoryDefault && (
                              <span className="rounded bg-lime/20 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2D6A00] dark:text-lime">
                                Custom
                              </span>
                            )}
                          </span>
                          <textarea
                            rows={3}
                            required={field.required}
                            value={String(val ?? '')}
                            onChange={(e) =>
                              setFieldValues((prev) => ({
                                ...prev,
                                [field.id]: e.target.value,
                              }))
                            }
                            placeholder={placeholder}
                            className="w-full rounded-[12px] border border-border bg-surface2/55 px-4 py-3 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                          />
                        </label>
                      );
                    }

                    return (
                      <label
                        key={field.id}
                        className={fullSpan ? 'sm:col-span-2 block' : 'block'}
                      >
                        <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted">
                          <span>
                            {label} {field.required ? '*' : ''}
                          </span>
                          {!field.isCategoryDefault && (
                            <span className="rounded bg-lime/20 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2D6A00] dark:text-lime">
                              Custom
                            </span>
                          )}
                        </span>
                        <input
                          type={field.type === 'date' ? 'date' : field.type === 'tel' ? 'tel' : 'text'}
                          required={field.required}
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          placeholder={placeholder}
                          className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-xs text-muted">
                  {isId
                    ? 'Semua field tambahan dinonaktifkan. Klik "Custom Form" untuk mengaktifkan atau menambah pertanyaan.'
                    : 'All extra fields are turned off. Click "Customize Form" to enable or add questions.'}
                </p>
              )}
            </section>

            {/* 3. Payment Method */}
            <section className="tixfly-card p-6 sm:p-8">
              <h2 className="text-lg font-extrabold text-ink">
                {isId ? 'Metode Pembayaran' : 'Payment Method'}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {isId
                  ? 'Pembayaran simulasi pada halaman berikutnya — tidak ada tagihan sungguhan.'
                  : 'You will complete a simulated payment on the next screen — no real charge is made.'}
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
                        {isId ? opt.subtitleId : opt.subtitleEn}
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
                  {isId ? 'Ringkasan Tiket' : 'Ticket Summary'}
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
                          {formatIDR(line.unitPrice)} {isId ? 'per tiket' : 'each'}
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
                    <span>
                      Subtotal ({totalTickets} {isId ? 'tiket' : totalTickets === 1 ? 'pass' : 'passes'})
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatIDR(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Platform fee{' '}
                      {event.feeResponsibility === 'creator'
                        ? isId
                          ? '(ditanggung organizer)'
                          : '(paid by host)'
                        : '(tiered)'}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {event.feeResponsibility === 'creator' ? 'Rp0' : formatIDR(fees.platformFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>
                      Payment gateway fee{' '}
                      {event.feeResponsibility === 'creator'
                        ? isId
                          ? '(ditanggung organizer)'
                          : '(paid by host)'
                        : ''}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                      {event.feeResponsibility === 'creator' ? 'Rp0' : formatIDR(fees.gatewayFee)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <span className="text-sm font-bold text-ink">
                    {isId ? 'Total Bayar' : 'Total Due'}
                  </span>
                  <span className="text-2xl font-extrabold text-brand tabular-nums dark:text-lime">
                    {formatIDR(buyerTotal)}
                  </span>
                </div>

                <button
                  type="submit"
                  className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                >
                  <span>{isId ? 'Lanjut Pembayaran' : 'Proceed to Payment'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isId
                      ? 'Simulasi checkout aman · E-tiket QR terbit instan'
                      : 'Prototype sandbox checkout · Instant QR issuance'}
                  </span>
                </p>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
}
