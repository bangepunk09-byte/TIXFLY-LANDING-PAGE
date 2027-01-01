import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Landmark,
  Layers,
  Loader2,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { HoldToConfirmButton } from '../components/HoldToConfirmButton';
import { triggerTixFlyConfetti } from '../lib/confetti';
import { getCurrentOrganizer } from '../data/auth';
import {
  PRODUCT_SLUG_TO_ADDON_IDS,
  calculateAddonBundleTotal,
  calculateAddonLineCost,
  createPackageOrder,
  getAddonUnitQuantity,
  provisionPackageOrder,
  updatePackageOrderPaymentMethod,
  type PackageOrderRecord,
} from '../data/packageProvisioning';
import { DEFAULT_SELECTED_PAYMENT_IDS } from '../data/paymentChannels';
import { formatIDR, loadCalculatorDraft } from '../data/pricingConfig';
import { loadEvents } from '../data/storage';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';
import type { EventCategory, PaymentMethod } from '../types/tixfly';

interface DraftTier {
  id: string;
  name: string;
  price: string;
  quota: string;
}

const CATEGORIES: EventCategory[] = [
  'Music & Concerts',
  'Arena & Sports',
  'Brand Activation',
  'Exhibitions & Expos',
  'Theme Park & Attractions',
  'Hybrid & Virtual Events',
  'Conference & Seminars',
  'Tours & Experiences',
];

const PAYMENT_TABS: Array<{ id: PaymentMethod; label: string; Icon: typeof QrCode }> = [
  { id: 'qris', label: 'QRIS', Icon: QrCode },
  { id: 'va', label: 'Virtual Account', Icon: Landmark },
  { id: 'ewallet', label: 'E-Wallet', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
];

export function PackagePurchasePage() {
  const { isId } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cms = useCmsData();

  const currentOrg = useMemo(() => getCurrentOrganizer(), []);
  const calculatorDraft = useMemo(() => loadCalculatorDraft(), []);
  const existingEvents = useMemo(() => loadEvents(), []);

  const targetEventIdParam = searchParams.get('eventId') || '';
  const upgradingEvent = useMemo(
    () => (targetEventIdParam ? existingEvents.find((e) => e.id === targetEventIdParam) : undefined),
    [existingEvents, targetEventIdParam],
  );

  const addonsById = useMemo(
    () => Object.fromEntries(cms.addons.map((a) => [a.id, a])),
    [cms.addons],
  );

  // Resolve pre-selected modules from ?product=, ?module=, or ?modules=
  const initialAddons = useMemo(() => {
    const out = new Set<string>();
    const productParam = searchParams.get('product');
    if (productParam && PRODUCT_SLUG_TO_ADDON_IDS[productParam]) {
      PRODUCT_SLUG_TO_ADDON_IDS[productParam].forEach((id) => out.add(id));
    }
    const moduleParam = searchParams.get('module');
    if (moduleParam) out.add(moduleParam);
    const modulesParam = searchParams.get('modules');
    if (modulesParam) {
      modulesParam
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
        .forEach((id) => out.add(id));
    }
    return Array.from(out).filter((id) => Boolean(addonsById[id]));
  }, [addonsById, searchParams]);

  const [setupMode, setSetupMode] = useState<'ticketing' | 'standalone'>(() =>
    searchParams.get('mode') === 'standalone' ? 'standalone' : 'ticketing',
  );
  const [eventTitle, setEventTitle] = useState<string>(
    upgradingEvent?.title || 'TixFly Launch Festival 2027',
  );
  const [category, setCategory] = useState<EventCategory>(
    upgradingEvent?.category || 'Music & Concerts',
  );
  const [venue, setVenue] = useState<string>(upgradingEvent?.venue || 'Senayan Park');
  const [city, setCity] = useState<string>(upgradingEvent?.city || 'Jakarta');
  const [startDate, setStartDate] = useState<string>(
    upgradingEvent?.date || new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10),
  );
  const [clientName, setClientName] = useState<string>(
    currentOrg?.clientName || 'Harmoni Event Studio',
  );
  const [picName, setPicName] = useState<string>(currentOrg?.picName || 'Nadia Putri');
  const [email, setEmail] = useState<string>(currentOrg?.email || 'organizer@tixfly.id');
  const [picWhatsapp, setPicWhatsapp] = useState<string>(
    currentOrg?.picWhatsapp || '081288990011',
  );

  const [tiers, setTiers] = useState<DraftTier[]>(() => {
    if (calculatorDraft?.tiers?.length) {
      return calculatorDraft.tiers.map((t) => ({
        id: t.id,
        name: t.name,
        price: t.price,
        quota: t.quantity,
      }));
    }
    return [
      { id: 't-1', name: 'Early Bird', price: '85000', quota: '250' },
      { id: 't-2', name: 'VIP Access', price: '250000', quota: '100' },
    ];
  });
  const [feeResponsibility, setFeeResponsibility] = useState<'creator' | 'buyer'>(() =>
    calculatorDraft?.feeBearer === 'buyer' ? 'buyer' : 'creator',
  );

  const [selectedAddons, setSelectedAddons] = useState<string[]>(initialAddons);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(() => ({
    manPower: upgradingEvent?.addonQuantities?.manPower ?? addonsById.manPower?.defaultQuantity ?? 10,
  }));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');

  // Step 2: Created invoice awaiting payment confirmation -> instant auto-provision
  const [pendingOrder, setPendingOrder] = useState<PackageOrderRecord | null>(null);
  const [provisioning, setProvisioning] = useState<boolean>(false);

  const addonList = cms.addons;

  const totalQuota = useMemo(
    () =>
      setupMode === 'standalone'
        ? 500
        : tiers.reduce((sum, t) => sum + Math.max(0, Number(t.quota) || 0), 0),
    [setupMode, tiers],
  );

  const addonTotal = useMemo(
    () => calculateAddonBundleTotal(selectedAddons, totalQuota, addonsById, addonQuantities),
    [addonsById, addonQuantities, selectedAddons, totalQuota],
  );

  const toggleAddon = (id: string) => {
    if (upgradingEvent?.activatedAddons?.includes(id)) return;
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const setAddonHeadcount = (id: string, nextValue: number, min = 1, max = 250) => {
    const clamped = Math.max(min, Math.min(max, Math.round(nextValue) || min));
    setAddonQuantities((prev) => ({ ...prev, [id]: clamped }));
    if (!upgradingEvent?.activatedAddons?.includes(id)) {
      setSelectedAddons((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  };

  const addTier = () => {
    if (tiers.length >= 5) return;
    setTiers((prev) => [
      ...prev,
      { id: `t-${Date.now()}`, name: `Tier ${prev.length + 1}`, price: '150000', quota: '100' },
    ]);
  };

  const updateTier = (id: string, field: keyof Omit<DraftTier, 'id'>, value: string) => {
    setTiers((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]: field === 'price' || field === 'quota' ? value.replace(/\D/g, '') : value,
            }
          : row,
      ),
    );
  };

  const removeTier = (id: string) => {
    setTiers((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const runInstantProvision = (orderId: string) => {
    setProvisioning(true);
    window.setTimeout(() => {
      const result = provisionPackageOrder(orderId);
      setProvisioning(false);
      if (!result) {
        toast.error(isId ? 'Gagal mengaktifkan workspace.' : 'Failed to provision workspace.');
        return;
      }
      triggerTixFlyConfetti({ originY: 0.45, count: 80 });
      toast.success(
        isId
          ? `Pembayaran beres! Dashboard "${result.event.title}" langsung siap dipakai.`
          : `Activated! Dashboard for "${result.event.title}" is live.`,
      );
      navigate('/organizer?provisioned=1');
    }, 650);
  };

  const handleCheckoutOrActivate = () => {
    if (!upgradingEvent && (!eventTitle.trim() || !clientName.trim() || !email.trim())) {
      toast.error(
        isId
          ? 'Lengkapi Nama Event, Nama EO/Brand, dan Email terlebih dahulu.'
          : 'Please complete Event Name, Organization Name, and Email.',
      );
      return;
    }

    if (upgradingEvent && selectedAddons.length === 0) {
      toast.error(
        isId
          ? 'Pilih minimal 1 modul baru untuk ditambahkan ke event ini.'
          : 'Select at least 1 new module to add.',
      );
      return;
    }

    const order = createPackageOrder({
      setupMode,
      existingEventId: upgradingEvent?.id,
      clientName: clientName.trim() || currentOrg?.clientName || 'TixFly Client',
      picName: picName.trim() || currentOrg?.picName || 'Event Lead',
      email: email.trim() || currentOrg?.email || 'organizer@tixfly.id',
      picWhatsapp: picWhatsapp.trim() || '081200000000',
      eventTitle: upgradingEvent?.title || eventTitle.trim(),
      category,
      format: 'offline',
      venue: venue.trim() || 'Main Venue',
      city: city.trim() || 'Jakarta',
      startDate,
      endDate: startDate,
      tiers: tiers.map((t) => ({
        id: t.id,
        name: t.name.trim() || 'General Admission',
        price: Number(t.price) || 0,
        quota: Math.max(1, Number(t.quota) || 100),
      })),
      feeResponsibility,
      selectedAddons,
      addonQuantities,
      paymentChannels: DEFAULT_SELECTED_PAYMENT_IDS,
      paymentMethod,
      addonTotal,
      totalDueNow: addonTotal,
    });

    if (order.totalDueNow <= 0) {
      // Zero-upfront Core Ticketing -> activate immediately straight to Dashboard!
      runInstantProvision(order.id);
      return;
    }

    setPendingOrder(order);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="min-h-screen bg-bg pb-20 pt-[100px] text-ink">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Beli Paket & Aktivasi Instan' : 'Package Checkout & Auto-Provisioning'}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-[1.85rem]">
              {upgradingEvent
                ? isId
                  ? `Tambah Modul ke "${upgradingEvent.title}"`
                  : `Add Modules to "${upgradingEvent.title}"`
                : isId
                  ? 'Beli Paket TixFly → Dashboard Langsung Jadi'
                  : 'Purchase TixFly Package → Instant Dashboard'}
            </h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              {isId
                ? 'Begitu pembayaran selesai, akun organizer, event aktif, dan modul yang kamu pilih langsung terpasang otomatis.'
                : 'Once payment completes, your organizer workspace, live event, and purchased modules activate automatically.'}
            </p>
          </div>

          <Link
            to={upgradingEvent ? '/organizer' : '/products'}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink hover:border-brand hover:text-brand dark:hover:text-lime"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{upgradingEvent ? (isId ? 'Kembali ke Dashboard' : 'Back to Dashboard') : (isId ? 'Lihat Produk' : 'Browse Products')}</span>
          </Link>
        </div>

        {/* STEP 2: PAYMENT SCREEN -> ONE-CLICK INSTANT PROVISION */}
        {pendingOrder ? (
          <div className="mx-auto mt-8 grid max-w-4xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="tixfly-card p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                    Invoice · {pendingOrder.id}
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-ink">
                    {isId ? 'Selesaikan Pembayaran' : 'Complete Payment'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="text-xs font-bold text-muted hover:text-ink"
                >
                  {isId ? 'Ubah Paket' : 'Edit Package'}
                </button>
              </div>

              {/* Payment Method Tabs */}
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PAYMENT_TABS.map(({ id, label, Icon }) => {
                  const active = paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(id);
                        const updated = updatePackageOrderPaymentMethod(pendingOrder.id, id);
                        if (updated) setPendingOrder(updated);
                      }}
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
                        active
                          ? 'border-brand bg-brand text-white'
                          : 'border-border bg-surface2 text-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 rounded-[18px] border border-border bg-surface2/55 p-5">
                {paymentMethod === 'qris' ? (
                  <div className="flex flex-col items-center text-center">
                    <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/10">
                      <QrCode className="h-28 w-28 text-[#111]" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-xs font-bold text-ink">
                      QRIS TixFly · {pendingOrder.clientName}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {isId
                        ? 'Simulasi pembayaran instan. Klik tombol hijau di kanan untuk konfirmasi lunas & aktifkan dashboard otomatis.'
                        : 'Instant payment simulation. Click Activate below to simulate webhook settlement.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    <p className="font-bold text-ink">
                      {paymentMethod === 'va'
                        ? 'BCA / Mandiri Virtual Account · 8801 9920 4412 001'
                        : paymentMethod === 'ewallet'
                          ? 'GoPay / OVO / DANA Instant Checkout'
                          : 'Visa / Mastercard Corporate Settlement'}
                    </p>
                    <p className="text-muted">
                      {isId
                        ? 'Begitu pembayaran diterima sistem, workspace & modul otomatis menyala tanpa setup manual.'
                        : 'As soon as settlement is confirmed, your workspace and modules go live immediately.'}
                    </p>
                  </div>
                )}
              </div>
            </section>

            <aside className="flex flex-col justify-between rounded-[22px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white shadow-xl">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-lime">
                  {isId ? 'Ringkasan Aktivasi' : 'Activation Summary'}
                </p>
                <h3 className="mt-1.5 text-lg font-extrabold">{pendingOrder.eventTitle}</h3>
                <p className="mt-0.5 text-xs text-white/75">
                  {pendingOrder.clientName} · {pendingOrder.email}
                </p>

                <div className="mt-5 space-y-2 border-t border-white/15 pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-white/75">
                      {pendingOrder.setupMode === 'standalone'
                        ? 'Standalone Modules'
                        : `Core Ticketing (${totalQuota.toLocaleString('id-ID')} tix)`}
                    </span>
                    <span className="font-bold text-lime">Rp0 Upfront</span>
                  </div>
                  {pendingOrder.selectedAddons.map((id) => {
                    const addon = addonsById[id];
                    if (!addon) return null;
                    const cost = calculateAddonLineCost(addon, totalQuota, pendingOrder.addonQuantities);
                    const qtySuffix =
                      addon.model === 'fixed_per_person'
                        ? ` (${getAddonUnitQuantity(addon, totalQuota, pendingOrder.addonQuantities)} org)`
                        : '';
                    return (
                      <div key={id} className="flex justify-between gap-2">
                        <span className="truncate text-white/85">
                          {addon.name}
                          {qtySuffix}
                        </span>
                        <span className="font-semibold tabular-nums">{formatIDR(cost)}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-4">
                  <span className="text-xs font-semibold text-white/80">
                    {isId ? 'Total Dibayar Sekarang' : 'Total Due Now'}
                  </span>
                  <span className="text-2xl font-extrabold text-lime tabular-nums">
                    {formatIDR(pendingOrder.totalDueNow)}
                  </span>
                </div>
              </div>

              <HoldToConfirmButton
                label={isId ? 'Bayar & Aktifkan Dashboard Sekarang' : 'Pay & Activate Dashboard'}
                loadingLabel={isId ? 'Menyiapkan Dashboard...' : 'Provisioning Dashboard...'}
                holdHint={isId ? 'Tahan untuk bayar & aktifkan' : 'Hold to pay & activate'}
                loading={provisioning}
                onConfirm={() => runInstantProvision(pendingOrder.id)}
                variant="lime"
                size="lg"
                fullWidth
                className="mt-6"
                icon={<ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
              />
            </aside>
          </div>
        ) : (
          /* STEP 1: CONFIGURE PACKAGE + ADD-ONS */
          <div className="mt-7 grid gap-6 lg:grid-cols-[1.12fr_0.88fr]">
            <div className="space-y-6">
              {!upgradingEvent && (
                <section className="tixfly-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        {isId ? '1. Info Acara & Akun Organizer' : '1. Event & Organizer Info'}
                      </h2>
                      <p className="text-xs text-muted">
                        {isId
                          ? 'Akun dashboard otomatis dibuatkan dari data ini saat pembayaran selesai.'
                          : 'Your dashboard workspace is provisioned directly from these details.'}
                      </p>
                    </div>

                    <div className="inline-flex rounded-full border border-border bg-surface2 p-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setSetupMode('ticketing')}
                        className={`rounded-full px-3 py-1 transition-colors ${
                          setupMode === 'ticketing' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        Ticketing + Modul
                      </button>
                      <button
                        type="button"
                        onClick={() => setSetupMode('standalone')}
                        className={`rounded-full px-3 py-1 transition-colors ${
                          setupMode === 'standalone' ? 'bg-brand text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        Modul Saja
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Nama Event' : 'Event Title'}
                      </span>
                      <input
                        type="text"
                        value={eventTitle}
                        onChange={(e) => setEventTitle(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Kategori' : 'Category'}
                      </span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as EventCategory)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Tanggal Acara' : 'Event Date'}
                      </span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">Venue</span>
                      <input
                        type="text"
                        value={venue}
                        onChange={(e) => setVenue(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Kota' : 'City'}
                      </span>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Nama EO / Brand' : 'Organization / Brand'}
                      </span>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Nama PIC' : 'PIC Name'}
                      </span>
                      <input
                        type="text"
                        value={picName}
                        onChange={(e) => setPicName(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">
                        {isId ? 'Email Dashboard' : 'Dashboard Email'}
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-muted">WhatsApp PIC</span>
                      <input
                        type="tel"
                        value={picWhatsapp}
                        onChange={(e) => setPicWhatsapp(e.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                      />
                    </label>
                  </div>
                </section>
              )}

              {/* Ticket Tiers Setup (when ticketing enabled) */}
              {!upgradingEvent && setupMode === 'ticketing' && (
                <section className="tixfly-card p-6">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-4">
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        {isId ? '2. Kategori & Kuota Tiket' : '2. Ticket Tiers & Quota'}
                      </h2>
                      <p className="text-xs text-muted">
                        {calculatorDraft
                          ? isId
                            ? 'Otomatis diambil dari simulasi Kalkulator kamu.'
                            : 'Pre-filled automatically from your Revenue Calculator.'
                          : isId
                            ? 'Langsung aktif di halaman penjualan publik setelah lunas.'
                            : 'Published immediately to your event page once active.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addTier}
                      disabled={tiers.length >= 5}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-surface2 px-3 text-[11px] font-bold text-ink hover:border-brand disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Tambah' : 'Add'}</span>
                    </button>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {tiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="grid grid-cols-[1.2fr_0.9fr_0.7fr_auto] items-center gap-2"
                      >
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => updateTier(tier.id, 'name', e.target.value)}
                          placeholder="Tier Name"
                          className="h-9 rounded-lg border border-border bg-surface2 px-2.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={tier.price}
                          onChange={(e) => updateTier(tier.id, 'price', e.target.value)}
                          placeholder="Price"
                          className="h-9 rounded-lg border border-border bg-surface2 px-2.5 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={tier.quota}
                          onChange={(e) => updateTier(tier.id, 'quota', e.target.value)}
                          placeholder="Qty"
                          className="h-9 rounded-lg border border-border bg-surface2 px-2.5 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={tiers.length <= 1}
                          onClick={() => removeTier(tier.id)}
                          aria-label="Remove tier"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-red-500 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                    <span className="font-semibold text-muted">
                      {isId ? 'Penanggung Fee Platform' : 'Platform Fee'}
                    </span>
                    <div className="flex gap-2 font-bold">
                      <button
                        type="button"
                        onClick={() => setFeeResponsibility('creator')}
                        className={`rounded-full px-3 py-1 text-[11px] ${
                          feeResponsibility === 'creator'
                            ? 'bg-brand text-white'
                            : 'bg-surface2 text-muted'
                        }`}
                      >
                        Organizer
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeeResponsibility('buyer')}
                        className={`rounded-full px-3 py-1 text-[11px] ${
                          feeResponsibility === 'buyer'
                            ? 'bg-brand text-white'
                            : 'bg-surface2 text-muted'
                        }`}
                      >
                        {isId ? 'Pembeli' : 'Buyer'}
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Modular Add-Ons Selection */}
              <section className="tixfly-card p-6">
                <div className="border-b border-border pb-4">
                  <h2 className="text-base font-extrabold text-ink">
                    {upgradingEvent
                      ? isId
                        ? 'Pilih Modul Tambahan'
                        : 'Select Additional Modules'
                      : isId
                        ? '3. Pilih Modul Fitur Tambahan (Opsional)'
                        : '3. Select Modular Add-Ons (Optional)'}
                  </h2>
                  <p className="text-xs text-muted">
                    {isId
                      ? 'Setiap modul yang dipilih langsung terbuka dan siap dipakai di Dashboard.'
                      : 'Selected modules unlock automatically inside your Dashboard.'}
                  </p>
                </div>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {addonList.map((addon) => {
                    const alreadyOwned = Boolean(
                      upgradingEvent?.activatedAddons?.includes(addon.id),
                    );
                    const selected = alreadyOwned || selectedAddons.includes(addon.id);
                    const isPerPerson = addon.model === 'fixed_per_person';
                    const unitQty = getAddonUnitQuantity(addon, totalQuota, addonQuantities);
                    const computedPrice = calculateAddonLineCost(addon, totalQuota, addonQuantities);
                    const minQty = addon.minQuantity ?? 1;
                    const maxQty = addon.maxQuantity ?? 250;

                    return (
                      <div
                        key={addon.id}
                        role="button"
                        tabIndex={alreadyOwned ? -1 : 0}
                        aria-disabled={alreadyOwned}
                        onClick={() => {
                          if (!alreadyOwned) toggleAddon(addon.id);
                        }}
                        onKeyDown={(e) => {
                          if (!alreadyOwned && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            toggleAddon(addon.id);
                          }
                        }}
                        className={`flex flex-col items-start rounded-[16px] border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-brand bg-brand/8'
                            : 'border-border bg-surface2/45 hover:border-brand/50'
                        } ${alreadyOwned ? 'opacity-65 cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <span className="text-xs font-extrabold text-ink">{addon.name}</span>
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-brand bg-brand text-white'
                                : 'border-border bg-surface'
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                          {addon.description}
                        </p>
                        <p className="mt-2.5 text-xs font-extrabold text-brand tabular-nums dark:text-lime">
                          {alreadyOwned
                            ? isId
                              ? 'Sudah Aktif'
                              : 'Already Active'
                            : isPerPerson
                              ? `${formatIDR(addon.price)}/${isId ? 'org' : 'pax'} · ${unitQty} = ${formatIDR(computedPrice)}`
                              : addon.model === 'fixed_per_ticket'
                                ? `${formatIDR(addon.price)}/tix (${formatIDR(computedPrice)})`
                                : formatIDR(addon.price)}
                        </p>

                        {isPerPerson && !alreadyOwned && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-border/80 bg-surface px-2.5 py-1.5"
                          >
                            <span className="text-[10px] font-bold text-muted">
                              {isId ? 'Jumlah Man Power:' : 'Headcount:'}
                            </span>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAddonHeadcount(addon.id, unitQty - 1, minQty, maxQty)}
                                aria-label={isId ? 'Kurangi jumlah orang' : 'Decrease headcount'}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-surface2 text-xs font-extrabold text-ink hover:border-brand"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={minQty}
                                max={maxQty}
                                value={unitQty}
                                onChange={(e) => setAddonHeadcount(addon.id, Number(e.target.value), minQty, maxQty)}
                                aria-label={isId ? 'Jumlah Man Power' : 'Man Power Headcount'}
                                className="h-6 w-12 rounded-md border border-border bg-surface2 text-center text-[11px] font-extrabold text-ink tabular-nums focus:border-brand focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setAddonHeadcount(addon.id, unitQty + 1, minQty, maxQty)}
                                aria-label={isId ? 'Tambah jumlah orang' : 'Increase headcount'}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-white hover:bg-brand-hover"
                              >
                                +
                              </button>
                              <span className="text-[10px] font-semibold text-muted">
                                {isId ? 'org' : 'pax'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* RIGHT STICKY SUMMARY */}
            <aside className="lg:sticky lg:top-[100px] lg:self-start">
              <div className="rounded-[24px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white shadow-[0_22px_50px_-20px_rgba(81,62,221,0.6)]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-lime">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Ringkasan Paket TixFly' : 'Package Summary'}</span>
                </div>

                <h2 className="mt-2 text-xl font-extrabold">{eventTitle || 'Untitled Event'}</h2>
                <p className="mt-0.5 text-xs text-white/75">
                  {setupMode === 'standalone'
                    ? isId
                      ? 'Modul Operasional Standalone'
                      : 'Standalone Operational Modules'
                    : `${totalQuota.toLocaleString('id-ID')} ${isId ? 'kuota tiket' : 'tickets'} · ${city}`}
                </p>

                <div className="mt-5 space-y-2 border-t border-white/15 pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-white/80">
                      {isId ? 'Sistem Ticketing & Dashboard' : 'Core Ticketing & Dashboard'}
                    </span>
                    <span className="font-bold text-lime">Rp0</span>
                  </div>

                  {selectedAddons.length === 0 ? (
                    <p className="text-[11px] text-white/65">
                      {isId
                        ? 'Tidak ada add-on berbayar — workspace langsung aktif gratis!'
                        : 'No paid add-ons — activate workspace immediately for Rp0!'}
                    </p>
                  ) : (
                    selectedAddons.map((id) => {
                      const addon = addonsById[id];
                      if (!addon) return null;
                      const cost = calculateAddonLineCost(addon, totalQuota, addonQuantities);
                      const qtySuffix =
                        addon.model === 'fixed_per_person'
                          ? ` (${getAddonUnitQuantity(addon, totalQuota, addonQuantities)} org)`
                          : '';
                      return (
                        <div key={id} className="flex justify-between gap-2">
                          <span className="truncate text-white/85">
                            {addon.name}
                            {qtySuffix}
                          </span>
                          <span className="font-semibold tabular-nums">{formatIDR(cost)}</span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="mt-5 flex items-baseline justify-between border-t border-white/15 pt-4">
                  <span className="text-xs font-semibold text-white/80">
                    {isId ? 'Total Paket Sekarang' : 'Total Due Now'}
                  </span>
                  <span className="text-3xl font-extrabold text-lime tabular-nums">
                    {formatIDR(addonTotal)}
                  </span>
                </div>

                {addonTotal > 0 ? (
                  <button
                    type="button"
                    disabled={provisioning}
                    onClick={handleCheckoutOrActivate}
                    className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-extrabold text-black transition-transform hover:scale-[1.01] disabled:opacity-70"
                  >
                    {provisioning ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{isId ? 'Mengaktifkan Dashboard...' : 'Activating Dashboard...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{isId ? 'Lanjut ke Pembayaran' : 'Proceed to Payment'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                ) : (
                  <HoldToConfirmButton
                    label={
                      isId ? 'Aktifkan Dashboard Gratis Sekarang' : 'Activate Dashboard Free Now'
                    }
                    loadingLabel={isId ? 'Mengaktifkan Dashboard...' : 'Activating Dashboard...'}
                    holdHint={isId ? 'Tahan untuk aktifkan' : 'Hold to activate'}
                    loading={provisioning}
                    onConfirm={handleCheckoutOrActivate}
                    variant="lime"
                    size="lg"
                    fullWidth
                    className="mt-5"
                    icon={<Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  />
                )}

                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-white/70">
                  <CheckCircle2 className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                  <span>
                    {isId
                      ? 'Langsung tersambung ke Dashboard, Event Publik & Ticket Builder'
                      : 'Instantly bridges into Dashboard, Live Event & Ticket Builder'}
                  </span>
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
