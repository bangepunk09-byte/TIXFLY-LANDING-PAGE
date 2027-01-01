import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  LayoutGrid,
  Lock,
  LogIn,
  Plus,
  Send,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckoutFormBuilder } from '../components/CheckoutFormBuilder';
import {
  DateTimeRangePicker,
  formatDateRangeLabel,
  formatTimeRangeLabel,
  type StandardizedSchedule,
} from '../components/DateTimeRangePicker';
import { PaymentLogoMark } from '../components/EcosystemShowcaseSections';
import { useAuthModal } from '../components/LoginModal';
import { PlatformFeeInfoCard } from '../components/PlatformFeeInfoCard';
import { getCurrentOrganizer } from '../data/auth';
import { getDefaultCheckoutFieldsForCategory } from '../data/checkoutFormTemplates';
import { INDUSTRIES } from '../data/mockEvents';
import {
  DEFAULT_SELECTED_PAYMENT_IDS,
  PAYMENT_CHANNELS,
} from '../data/paymentChannels';
import {
  calculateAddonLineCost,
  getAddonUnitQuantity,
} from '../data/packageProvisioning';
import {
  DEFAULT_MICROSITE_URL,
  calculateTieredOrderFees,
  clearCalculatorDraft,
  formatIDR,
  getUnitFeeMeta,
  loadCalculatorDraft,
  pricingConfig,
  recommendAddonsForEvent,
} from '../data/pricingConfig';
import { loadEvents, saveEvents } from '../data/storage';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';
import {
  buildTierSummaryFromZones,
  clearEventEmbedDraft,
  loadEventEmbedDraft,
  type EmbeddedEventSeatmap,
} from '../lib/seatmapLocalStore';
import type {
  CustomCheckoutField,
  EventCategory,
  EventFormat,
  EventItem,
  OrganizerAccount,
} from '../types/tixfly';

type AudienceScale = 'small' | 'medium' | 'large';

interface DraftTicketTier {
  id: string;
  name: string;
  price: string;
  quota: string;
}

const getSteps = (isStandalone: boolean) =>
  [
    { id: 1, label: 'Mode & Category' },
    { id: 2, label: 'Event & Client Info' },
    { id: 3, label: isStandalone ? 'Payments & Banks' : 'Tickets, Payments & Fees' },
    { id: 4, label: isStandalone ? 'Modules & Send Request' : 'Add-ons & Send Request' },
  ] as const;

export function CreateEventPage() {
  const { isId } = useLanguage();
  const { openLoginModal, openRegisterModal } = useAuthModal();
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() =>
    getCurrentOrganizer(),
  );
  const cms = useCmsData();
  const [searchParams] = useSearchParams();
  const initialMode =
    searchParams.get('mode') === 'standalone' ? 'standalone' : 'ticketing';
  const initialModule = searchParams.get('module');
  const initialModulesParam = searchParams.get('modules');
  const initialCategoryParam = searchParams.get('category') as EventCategory | null;
  const initialScaleParam = searchParams.get('scale') as AudienceScale | null;
  const initialVenueParam = searchParams.get('venue');
  const initialCityParam = searchParams.get('city');
  const validCategory =
    initialCategoryParam && INDUSTRIES.some((i) => i.name === initialCategoryParam)
      ? initialCategoryParam
      : 'Music & Concerts';
  const validScale: AudienceScale =
    initialScaleParam === 'small' || initialScaleParam === 'medium' || initialScaleParam === 'large'
      ? initialScaleParam
      : 'medium';

  const [setupMode, setSetupMode] = useState<'ticketing' | 'standalone'>(initialMode);
  const [step, setStep] = useState(1);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const steps = useMemo(() => getSteps(setupMode === 'standalone'), [setupMode]);

  const goToStep = (next: number) => {
    setStepDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  // Step 1
  const [category, setCategory] = useState<EventCategory>(validCategory);
  const [format, setFormat] = useState<EventFormat>('offline');
  const [scale, setScale] = useState<AudienceScale>(validScale);
  const [checkoutFields, setCheckoutFields] = useState<CustomCheckoutField[]>(() =>
    getDefaultCheckoutFieldsForCategory(validCategory),
  );

  const handleSelectCategory = (nextCat: EventCategory) => {
    setCategory(nextCat);
    setCheckoutFields((prev) => {
      const userCustomOnly = prev.filter((f) => !f.isCategoryDefault);
      return [...getDefaultCheckoutFieldsForCategory(nextCat), ...userCustomOnly];
    });
  };

  // Step 2 (pre-filled from Organizer Registration)
  const [title, setTitle] = useState('');
  const [schedule, setSchedule] = useState<StandardizedSchedule>({
    startDate: '2027-04-18',
    endDate: '2027-04-18',
    startTime: '16:00',
    endTime: '22:00',
    timezone: 'WIB',
  });
  const [venue, setVenue] = useState(initialVenueParam ?? '');
  const [city, setCity] = useState(initialCityParam ?? 'Jakarta');
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState(organizer?.clientName ?? '');
  const [picName, setPicName] = useState(organizer?.picName ?? '');
  const [picWhatsapp, setPicWhatsapp] = useState(organizer?.picWhatsapp ?? '');
  const [pksData, setPksData] = useState(organizer?.pksData ?? '');
  const [micrositeUrl, setMicrositeUrl] = useState(
    organizer?.micrositeUrl ?? DEFAULT_MICROSITE_URL,
  );

  useEffect(() => {
    const syncAuth = () => setOrganizer(getCurrentOrganizer());
    window.addEventListener('tixfly-auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('tixfly-auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!organizer) return;
    setClientName((prev) => prev || organizer.clientName || '');
    setPicName((prev) => prev || organizer.picName || '');
    setPicWhatsapp((prev) => prev || organizer.picWhatsapp || '');
    setPksData((prev) => prev || organizer.pksData || '');
    setMicrositeUrl((prev) =>
      prev && prev !== DEFAULT_MICROSITE_URL
        ? prev
        : organizer.micrositeUrl || DEFAULT_MICROSITE_URL,
    );
  }, [organizer]);

  const defaultTiers: DraftTicketTier[] = [
    { id: 't-1', name: 'Early Bird', price: '75000', quota: '150' },
    { id: 't-2', name: 'General Admission', price: '150000', quota: '300' },
  ];

  // Step 3 — Automatically load simulation from Revenue Calculator or embedded Seatmap Builder
  const hasSeatmapEmbedParam = searchParams.get('seatmap') === 'embed';
  const initialDraft = useMemo(() => loadCalculatorDraft(), []);
  const initialEmbedDraft = useMemo(() => loadEventEmbedDraft(), []);
  const [embeddedSeatmap, setEmbeddedSeatmap] = useState<EmbeddedEventSeatmap | null>(
    () => initialEmbedDraft,
  );
  const embedTierSummary = useMemo(
    () => (initialEmbedDraft ? buildTierSummaryFromZones(initialEmbedDraft.zones) : []),
    [initialEmbedDraft],
  );
  const preferEmbedTiers = Boolean(
    initialEmbedDraft && embedTierSummary.length > 0 && (hasSeatmapEmbedParam || !initialDraft),
  );
  const [loadedFromSimulator, setLoadedFromSimulator] = useState(
    Boolean(initialDraft && !preferEmbedTiers),
  );
  const [feeResponsibility, setFeeResponsibility] = useState<'creator' | 'buyer'>(() =>
    initialDraft ? (initialDraft.feeBearer === 'organizer' ? 'creator' : 'buyer') : 'buyer',
  );
  const [tiers, setTiers] = useState<DraftTicketTier[]>(() => {
    if (preferEmbedTiers) {
      return embedTierSummary.map((t, idx) => ({
        id: `map-${t.tier}-${idx + 1}`,
        name: t.name,
        price: String(t.price),
        quota: String(t.quota),
      }));
    }
    if (!initialDraft) return defaultTiers;
    return initialDraft.tiers.map((t, idx) => ({
      id: t.id || `sim-${idx + 1}`,
      name: t.name || `Tier ${idx + 1}`,
      price: t.price.replace(/\D/g, ''),
      quota: t.quantity.replace(/\D/g, ''),
    }));
  });

  const step3Simulation = useMemo(() => {
    const lines = tiers.map((t) => ({
      unitPrice: Math.max(0, Number(t.price.replace(/\D/g, '')) || 0),
      quantity: Math.max(0, Number(t.quota.replace(/\D/g, '')) || 0),
    }));
    const result = calculateTieredOrderFees(lines);
    const netPayout =
      feeResponsibility === 'creator'
        ? Math.max(0, result.subtotal - result.platformFee)
        : result.subtotal;
    const buyerTotal =
      feeResponsibility === 'buyer'
        ? result.subtotal + result.platformFee
        : result.subtotal;
    return { ...result, netPayout, buyerTotal };
  }, [tiers, feeResponsibility]);

  // Step 3 (part B) — Custom Payment Methods & Bank Setup
  const [selectedPaymentChannels, setSelectedPaymentChannels] = useState<string[]>(
    () => DEFAULT_SELECTED_PAYMENT_IDS,
  );
  const [customPaymentNote, setCustomPaymentNote] = useState('');

  const togglePaymentChannel = (id: string) => {
    setSelectedPaymentChannels((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Step 4 — Smart add-on recommendations synced with live CMS catalog
  const addonSuggestions = useMemo(
    () => recommendAddonsForEvent(category, format, scale, cms.addons),
    [category, format, scale, cms.addons],
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>(() => {
    const base: string[] = [];
    if (initialModulesParam) {
      initialModulesParam
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
        .forEach((m) => {
          if (!base.includes(m)) base.push(m);
        });
    } else if (initialModule) {
      base.push(initialModule);
    } else if (initialMode === 'standalone') {
      base.push('posSystem');
    }
    return base;
  });
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(() => ({
    manPower: pricingConfig.addons.manPower?.defaultQuantity ?? 10,
  }));
  const [submittedRequest, setSubmittedRequest] = useState<{
    id: string;
    slug: string;
    title: string;
    channelsCount: number;
    addonsCount: number;
    addonCost: number;
    addonsList: string[];
    mode: 'ticketing' | 'standalone';
  } | null>(null);

  const estimatedTotalTickets = tiers.reduce(
    (sum, t) => sum + (Number(t.quota.replace(/\D/g, '')) || 0),
    0,
  );

  const selectedAddonObjects = useMemo(() => {
    const all = [...addonSuggestions.recommended, ...addonSuggestions.optional];
    return all.filter((a) => selectedAddons.includes(a.id));
  }, [addonSuggestions, selectedAddons]);

  const addonTotalCost = useMemo(() => {
    return selectedAddonObjects.reduce(
      (sum, addon) => sum + calculateAddonLineCost(addon, estimatedTotalTickets, addonQuantities),
      0,
    );
  }, [selectedAddonObjects, estimatedTotalTickets, addonQuantities]);

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const setAddonHeadcount = (id: string, nextValue: number, min = 1, max = 250) => {
    const clamped = Math.max(min, Math.min(max, Math.round(nextValue) || min));
    setAddonQuantities((prev) => ({ ...prev, [id]: clamped }));
    setSelectedAddons((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const addTier = () => {
    if (tiers.length >= 5) return;
    setTiers((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        name: `Tier ${prev.length + 1}`,
        price: '100000',
        quota: '100',
      },
    ]);
  };

  const removeTier = (id: string) => {
    setTiers((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== id) : prev));
  };

  const updateTier = (id: string, field: keyof Omit<DraftTicketTier, 'id'>, value: string) => {
    setTiers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (field === 'price' || field === 'quota') {
          return { ...t, [field]: value.replace(/\D/g, '') };
        }
        return { ...t, [field]: value };
      }),
    );
  };

  const handleNext = () => {
    if (step === 2) {
      if (!title.trim() || !venue.trim() || !city.trim()) {
        toast.error('Please fill in Event Title, Venue, and City.');
        return;
      }
      if (!clientName.trim() || !picName.trim() || !picWhatsapp.trim()) {
        toast.error('Please fill in Nama Client, Nama PIC, and No WhatsApp (PIC).');
        return;
      }
    }
    if (step === 3) {
      if (setupMode === 'ticketing') {
        const validTiers = tiers.filter((t) => t.name.trim() && Number(t.quota) > 0);
        if (validTiers.length === 0) {
          toast.error('Add at least one ticket tier with quota greater than 0.');
          return;
        }
      }
      if (selectedPaymentChannels.length === 0 && !customPaymentNote.trim()) {
        toast.error('Select at least one payment method / bank or enter a custom payment setup note.');
        return;
      }
    }
    goToStep(Math.min(4, step + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendRequest = () => {
    if (setupMode === 'standalone' && selectedAddons.length === 0) {
      toast.error('Select at least one standalone product module (e.g. POS System / POSFly) before sending request.');
      return;
    }

    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${slugBase || 'custom-event'}-${Date.now().toString(36).slice(-4)}`;
    const id = `evt-${Date.now().toString(36)}`;

    const builtTickets =
      setupMode === 'standalone'
        ? []
        : tiers
            .filter((t) => t.name.trim() && Number(t.quota) > 0)
            .map((t, idx) => ({
              id: `${id}-t${idx + 1}`,
              name: t.name.trim(),
              description: `Access pass for ${t.name.trim()}.`,
              price: Number(t.price) || 0,
              quota: Number(t.quota) || 100,
              sold: 0,
              salesStart: new Date().toISOString().slice(0, 10),
              salesEnd: schedule.endDate,
            }));

    const startingPrice =
      builtTickets.length > 0 ? Math.min(...builtTickets.map((t) => t.price)) : 0;
    const displayDate = formatDateRangeLabel(schedule.startDate, schedule.endDate);
    const timeLabel = formatTimeRangeLabel(
      schedule.startTime,
      schedule.endTime,
      schedule.timezone,
    );

    const requestedEvent: EventItem = {
      id,
      slug,
      title: title.trim(),
      category,
      status: 'upcoming',
      format,
      date: schedule.startDate,
      displayDate,
      time: timeLabel,
      venue: venue.trim(),
      city: city.trim(),
      posterTheme: 'purple',
      startingPrice,
      tickets: builtTickets,
      popularityScore: 80,
      createdAt: new Date().toISOString().slice(0, 10),
      organizerName: clientName.trim() || 'TixFly Organizer',
      organizerEmail: organizer?.email ?? 'hello@tixfly.id',
      description:
        description.trim() ||
        `Presented by ${clientName.trim()}. Tickets issued with instant unique QR validation via TixFly.`,
      highlights: [
        'Instant unique QR e-ticket delivered via guest checkout',
        pksData.trim()
          ? `Registered client PKS: ${pksData.trim()}`
          : 'Transparent 2-tier TixFly platform fee model',
        `Microsite: ${micrositeUrl.trim() || DEFAULT_MICROSITE_URL}`,
      ],
      schedule: [
        { time: 'Doors Open', title: 'QR Check-in & Entry', stage: venue.trim() },
      ],
      faqs: [
        {
          question: 'Do I need an account to buy tickets?',
          answer: 'No. TixFly uses zero-login guest checkout with instant email e-ticket delivery.',
        },
      ],
      terms: ['Tickets are valid for single-entry QR verification unless stated otherwise.'],
      checkoutFields,
      feeResponsibility,
      activatedAddons: selectedAddons,
      addonQuantities,
      paymentChannels: selectedPaymentChannels,
      customPaymentNote: customPaymentNote.trim() || undefined,
      requestStatus: 'active',
      setupMode,
      seatmapLayout: setupMode === 'ticketing' && embeddedSeatmap ? embeddedSeatmap : undefined,
    };

    const existing = loadEvents();
    saveEvents([requestedEvent, ...existing]);
    clearCalculatorDraft();
    clearEventEmbedDraft();
    setSubmittedRequest({
      id,
      slug,
      title: requestedEvent.title,
      channelsCount: selectedPaymentChannels.length,
      addonsCount: selectedAddons.length,
      addonCost: addonTotalCost,
      addonsList: selectedAddons,
      mode: setupMode,
    });
    toast.success('Workspace provisioned! Event & modules are now synced with your Dashboard.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!organizer) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[116px]">
        <div className="mx-auto max-w-[560px] px-4 sm:px-6">
          <div className="rounded-[26px] border border-border bg-surface p-8 text-center shadow-[0_24px_60px_-24px_rgba(0,0,0,0.22)] sm:p-10">
            <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-soft-purple text-brand dark:text-lime">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </div>

            <h1 className="mt-5 text-2xl font-extrabold tracking-[-0.025em] text-ink [text-wrap:balance]">
              {isId
                ? 'Login Diperlukan untuk Membuat Event'
                : 'Sign In Required to Create an Event'}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              {isId
                ? 'Akses pembuatan event, pengaturan tiket, form checkout, dan modul operasional hanya tersedia untuk akun organizer yang sudah login.'
                : 'Event creation, ticket tier setup, custom checkout forms, and operational modules are available exclusively to signed-in organizers.'}
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => openLoginModal(() => {})}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{isId ? 'Masuk Sekarang' : 'Log In to Continue'}</span>
              </button>
              <button
                type="button"
                onClick={() => openRegisterModal(() => {})}
                className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface2 px-6 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand dark:hover:text-lime"
              >
                {isId ? 'Daftar Akun Organizer' : 'Register Organizer'}
              </button>
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <Link
                to="/events"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-brand dark:hover:text-lime"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Kembali ke Event Marketplace' : 'Back to Event Marketplace'}</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exit Setup</span>
          </Link>
        </div>

        {/* Stepper Progress */}
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
            Personalized Event Setup
          </p>
          <h1 className="mt-1 text-[clamp(1.85rem,3.4vw,2.65rem)] font-extrabold tracking-[-0.03em] text-ink">
            Create &amp; Configure Your Event
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {steps.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step) goToStep(s.id);
                  }}
                  className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-brand text-white shadow-xs'
                      : done
                        ? 'bg-soft-lime text-[#2D6A00] dark:text-lime'
                        : 'border border-border bg-surface text-muted'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <span>{s.id}.</span>}
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="tixfly-card overflow-x-clip p-6 sm:p-8">
          {submittedRequest ? (
            <div className="py-6 text-center sm:py-10">
              <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-full bg-soft-lime text-[#2D6A00] dark:bg-lime/15 dark:text-lime">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                Request Sent to TixFly System
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                {submittedRequest.title}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Your {submittedRequest.mode === 'standalone' ? 'standalone module requirement (no ticketing)' : 'event ticketing requirements'}, selected payment methods &amp; banks ({submittedRequest.channelsCount} channels), and {submittedRequest.addonsCount} modular product(s) have been submitted. The TixFly system &amp; onboarding team will provision your environment and notify PIC {picName || 'you'} shortly.
              </p>

              <div className="mx-auto mt-7 max-w-lg rounded-[18px] border border-border bg-surface2/55 p-5 text-left text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Deployment Mode</span>
                  <span className="font-bold text-ink">
                    {submittedRequest.mode === 'standalone'
                      ? 'Standalone Product Only (No Ticketing)'
                      : 'Event Ticketing + Modules'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Payment &amp; Banks Enabled</span>
                  <span className="font-bold text-ink">{submittedRequest.channelsCount} channels</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Modular Products Requested</span>
                  <span className="font-bold text-ink">
                    {submittedRequest.addonsCount === 0
                      ? 'Core Ticketing Only'
                      : `${submittedRequest.addonsCount} product(s)`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted">Provisioning Status</span>
                  <span className="font-extrabold text-emerald-500">
                    {submittedRequest.addonCost > 0
                      ? 'Event Ready · Modules Awaiting Settlement'
                      : 'Active & Ready in Dashboard'}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                {submittedRequest.addonCost > 0 && (
                  <Link
                    to={`/purchase?eventId=${submittedRequest.id}&modules=${submittedRequest.addonsList.join(',')}`}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-lime px-6 text-sm font-extrabold text-black hover:scale-[1.01]"
                  >
                    <span>Pay Modules &amp; Auto-Unlock ({formatIDR(submittedRequest.addonCost)})</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
                <Link
                  to="/organizer?provisioned=1"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
                >
                  <span>Go to Organizer Dashboard</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to={`/events/${submittedRequest.slug}`}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
                >
                  <span>Preview Event Page</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
          <AnimatePresence mode="wait" initial={false} custom={stepDirection}>
            <motion.div
              key={`wizard-step-${step}`}
              custom={stepDirection}
              initial={{ opacity: 0, x: stepDirection * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: stepDirection * -20 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
          {/* Step 1: Deployment Mode, Category, Format & Audience Scale */}
          {step === 1 && (
            <div className="space-y-7">
              <div>
                <h2 className="text-lg font-extrabold text-ink">
                  What would you like to deploy?
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Use TixFly with ticketing, or request standalone operational modules like POSFly or Close Loop without ticket sales.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSetupMode('ticketing')}
                    className={`flex items-start gap-3.5 rounded-[16px] border p-4 text-left transition-all ${
                      setupMode === 'ticketing'
                        ? 'border-brand bg-soft-purple/60 shadow-xs'
                        : 'border-border bg-surface2/45 hover:border-brand/40'
                    }`}
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                      <Ticket className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-ink">Ticketing + Modular Products</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Sell tickets online with optional cashless POS, Gamification, Seatmap, or Handover modules.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSetupMode('standalone');
                      if (selectedAddons.length === 0) {
                        setSelectedAddons(['posSystem']);
                      }
                    }}
                    className={`flex items-start gap-3.5 rounded-[16px] border p-4 text-left transition-all ${
                      setupMode === 'standalone'
                        ? 'border-brand bg-soft-purple/60 shadow-xs'
                        : 'border-border bg-surface2/45 hover:border-brand/40'
                    }`}
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime text-black">
                      <Store className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-ink">Standalone Product Only (No Ticketing)</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Order POSFly (Expo &amp; FnB POS), Close Loop Cashless, Gamification, or other modules on their own.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="border-t border-border pt-6">
                <h2 className="text-lg font-extrabold text-ink">
                  What kind of event or activation are you organizing?
                </h2>
                <p className="mt-1 text-xs text-muted">
                  TixFly uses your category, format, and scale to recommend the right modular products.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {INDUSTRIES.map((ind) => {
                    const active = category === ind.name;
                    return (
                      <button
                        key={ind.id}
                        type="button"
                        onClick={() => handleSelectCategory(ind.name)}
                        className={`flex flex-col items-start rounded-[16px] border p-4 text-left transition-all ${
                          active
                            ? 'border-brand bg-soft-purple/60 shadow-xs'
                            : 'border-border bg-surface2/45 hover:border-brand/40'
                        }`}
                      >
                        <p className="text-sm font-bold text-ink">{ind.shortLabel}</p>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted line-clamp-2">
                          {ind.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Event Format
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(['offline', 'online', 'hybrid'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFormat(f)}
                        className={`h-10 rounded-full border px-5 text-xs font-semibold capitalize transition-all ${
                          format === f
                            ? 'border-brand bg-brand text-white'
                            : 'border-border bg-surface text-ink hover:border-brand/40'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Expected Audience Scale
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'small', label: '< 500 attendees' },
                        { id: 'medium', label: '500 – 2,500' },
                        { id: 'large', label: '2,500+ large' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setScale(s.id)}
                        className={`h-10 rounded-full border px-4 text-xs font-semibold transition-all ${
                          scale === s.id
                            ? 'border-brand bg-brand text-white'
                            : 'border-border bg-surface text-ink hover:border-brand/40'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Event & Client Info */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-extrabold text-ink">
                  Event Details &amp; Client Registration Info
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Pre-filled from your organizer profile where available.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Event Title *
                  </span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Bandung Sound Showcase 2027"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>

                <div className="sm:col-span-2">
                  <DateTimeRangePicker value={schedule} onChange={setSchedule} />
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Venue *
                  </span>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g. Sabuga Convention Hall"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    City *
                  </span>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jakarta / Bandung / Bali"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Event Description
                  </span>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Briefly describe your event experience..."
                    className="w-full rounded-[12px] border border-border bg-surface2/55 p-3.5 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>
              </div>

              <div className="border-t border-border pt-6">
                <h3 className="text-sm font-bold text-ink">Client &amp; PIC Details</h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Nama Client *
                    </span>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Nama PIC *
                    </span>
                    <input
                      type="text"
                      value={picName}
                      onChange={(e) => setPicName(e.target.value)}
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      No WhatsApp (PIC) *
                    </span>
                    <input
                      type="tel"
                      value={picWhatsapp}
                      onChange={(e) => setPicWhatsapp(e.target.value)}
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Data PKS (Optional)
                    </span>
                    <input
                      type="text"
                      value={pksData}
                      onChange={(e) => setPksData(e.target.value)}
                      placeholder="Optional PKS ref / link"
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Microsite URL
                    </span>
                    <input
                      type="url"
                      value={micrositeUrl}
                      onChange={(e) => setMicrositeUrl(e.target.value)}
                      placeholder={DEFAULT_MICROSITE_URL}
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Ticket Tiers & Platform Fee Tiering + Payment Setup */}
          {step === 3 && (
            <div className="space-y-6">
              {setupMode === 'standalone' ? (
                <div className="rounded-[18px] border border-brand/30 bg-soft-purple/45 p-5 dark:bg-brand/15">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                      <Store className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold text-ink">
                        Standalone Module Mode — No Ticket Selling Setup Needed
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Ticket tiers and ticketing platform fees are skipped automatically. Select the payment channels and banks below so your POSFly / Close Loop terminals accept payments seamlessly from day one.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-ink">
                    Ticket Categories &amp; Fee Responsibility
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Every ticket automatically uses TixFly&apos;s 2-tier platform fee model.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addTier}
                  disabled={tiers.length >= 5}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Tier</span>
                </button>
              </div>

              <PlatformFeeInfoCard />

              {embeddedSeatmap && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-brand/35 bg-soft-purple/45 px-4 py-3 text-xs dark:bg-brand/15">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                      <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-extrabold text-ink">
                        Seatmap Terpasang: {embeddedSeatmap.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                        {embeddedSeatmap.zones.length} zona · {embeddedSeatmap.totalCapacity.toLocaleString('id-ID')} total kursi · Stage {embeddedSeatmap.stageStyle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const synced = buildTierSummaryFromZones(embeddedSeatmap.zones);
                        if (synced.length === 0) {
                          toast.info('Tambahkan kapasitas kursi di zona layout terlebih dulu.');
                          return;
                        }
                        setTiers(
                          synced.map((t, idx) => ({
                            id: `map-${t.tier}-${idx + 1}`,
                            name: t.name,
                            price: String(t.price),
                            quota: String(t.quota),
                          })),
                        );
                        toast.success('Kuota & kategori tiket disinkronkan dari Seatmap Layout.');
                      }}
                      className="rounded-full border border-brand/30 bg-surface px-3 py-1.5 text-[11px] font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:text-lime"
                    >
                      Sync Kuota
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearEventEmbedDraft();
                        setEmbeddedSeatmap(null);
                        toast.info('Seatmap layout dilepas dari draft event.');
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted hover:text-ink"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>Lepas</span>
                    </button>
                  </div>
                </div>
              )}

              {loadedFromSimulator && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-lime/40 bg-soft-lime/35 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#2D6A00] dark:text-lime">
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Auto-loaded from your Revenue Calculator simulation ({step3Simulation.ticketCount.toLocaleString('id-ID')} tickets,{' '}
                      {feeResponsibility === 'creator' ? 'Paid by Organizer' : 'Paid by Buyer'}).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearCalculatorDraft();
                      setTiers(defaultTiers);
                      setFeeResponsibility('buyer');
                      setLoadedFromSimulator(false);
                      toast.success('Reset to default ticket tiers.');
                    }}
                    className="rounded-full border border-current/25 px-3 py-1 text-[11px] font-bold transition-opacity hover:opacity-80"
                  >
                    Reset Default
                  </button>
                </div>
              )}

              <div className="space-y-3">
                {tiers.map((tier, idx) => {
                  const unitPrice = Math.max(0, Number(tier.price.replace(/\D/g, '')) || 0);
                  const feeMeta = getUnitFeeMeta(unitPrice);
                  return (
                    <div
                      key={tier.id}
                      className="rounded-[16px] border border-border bg-surface2/55 p-4"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="text"
                          value={tier.name}
                          onChange={(e) => updateTier(tier.id, 'name', e.target.value)}
                          placeholder={`Tier ${idx + 1}`}
                          className="h-10 min-w-[180px] flex-1 rounded-[12px] border border-border bg-surface px-3.5 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
                        />
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold tabular-nums ${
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
                            aria-label="Remove tier"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Price (IDR)
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tier.price}
                            onChange={(e) => updateTier(tier.id, 'price', e.target.value)}
                            className="h-10 w-full rounded-[12px] border border-border bg-surface px-3.5 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Quota
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={tier.quota}
                            onChange={(e) => updateTier(tier.id, 'quota', e.target.value)}
                            className="h-10 w-full rounded-[12px] border border-border bg-surface px-3.5 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                {(
                  [
                    {
                      id: 'buyer',
                      title: 'Paid by Buyer',
                      desc: 'Tiered platform fee is added transparently during guest checkout.',
                    },
                    {
                      id: 'creator',
                      title: 'Paid by Organizer',
                      desc: 'Buyers pay exact ticket face value; fee is deducted from payout.',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFeeResponsibility(opt.id)}
                    className={`rounded-[16px] border p-4 text-left transition-all ${
                      feeResponsibility === opt.id
                        ? 'border-brand bg-soft-purple/60'
                        : 'border-border bg-surface2/45 hover:border-brand/40'
                    }`}
                  >
                    <p className="text-sm font-bold text-ink">{opt.title}</p>
                    <p className="mt-1 text-xs text-muted">{opt.desc}</p>
                  </button>
                ))}
              </div>
                </>
              )}

              {/* Payment Methods & Settlement Banks Configuration */}
              <div className={setupMode === 'standalone' ? '' : 'border-t border-border pt-6'}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                      <h3 className="text-sm font-extrabold text-ink">
                        Payment Methods &amp; Preferred Banks
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Choose any payment channels &amp; banks you want active from day one, or add a custom setup request below.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentChannels(PAYMENT_CHANNELS.map((c) => c.id))}
                      className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-[11px] font-bold text-ink transition-colors hover:border-brand hover:text-brand"
                    >
                      Select All ({PAYMENT_CHANNELS.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPaymentChannels([])}
                      className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:text-ink"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                  {PAYMENT_CHANNELS.map((channel) => {
                    const checked = selectedPaymentChannels.includes(channel.id);
                    return (
                      <button
                        key={channel.id}
                        type="button"
                        onClick={() => togglePaymentChannel(channel.id)}
                        aria-pressed={checked}
                        className={`relative flex h-12 items-center justify-center rounded-[12px] border bg-white px-3 transition-all ${
                          checked
                            ? 'border-brand ring-2 ring-brand/30 shadow-xs'
                            : 'border-[#EAEAEA] opacity-45 grayscale hover:opacity-80'
                        }`}
                      >
                        <PaymentLogoMark channel={channel} />
                        {checked && (
                          <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white shadow-xs">
                            <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <label className="mt-4 block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Custom Payment Method / Settlement Bank Note (Optional)
                  </span>
                  <input
                    type="text"
                    value={customPaymentNote}
                    onChange={(e) => setCustomPaymentNote(e.target.value)}
                    placeholder="e.g. Settlement to Bank Mandiri Corporate, custom EDC, or specific corporate VA..."
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 px-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </label>
              </div>

              {/* Unique Category-Specific & Custom Ticket Checkout Form Builder */}
              {setupMode === 'ticketing' && (
                <div className="border-t border-border pt-6">
                  <div className="mb-3">
                    <h3 className="text-base font-extrabold text-ink">
                      Ticket Buyer Form · {category}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">
                      Each event category comes with its own unique registration fields. Customize or add your own custom buyer questions below.
                    </p>
                  </div>
                  <CheckoutFormBuilder
                    category={category}
                    fields={checkoutFields}
                    onChange={setCheckoutFields}
                  />
                </div>
              )}

              {/* Live Tiered Revenue Summary synced with Calculator */}
              {setupMode === 'ticketing' && (
              <div className="rounded-[18px] border border-border bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-5 text-white">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-lime">
                      Live Simulation Summary
                    </p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">
                      {formatIDR(step3Simulation.netPayout)}
                      <span className="ml-2 text-xs font-medium text-white/75">
                        est. net payout
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs tabular-nums">
                    <div>
                      <p className="text-white/65">Gross Sales (GMV)</p>
                      <p className="mt-0.5 font-bold text-white">
                        {formatIDR(step3Simulation.subtotal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-white/65">
                        Tiered Fee ({feeResponsibility === 'creator' ? 'Organizer' : 'Buyer'})
                      </p>
                      <p className="mt-0.5 font-bold text-lime">
                        {step3Simulation.platformFee === 0
                          ? formatIDR(0)
                          : `${feeResponsibility === 'creator' ? '-' : '+'}${formatIDR(step3Simulation.platformFee)}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-white/65">Tickets</p>
                      <p className="mt-0.5 font-bold text-white">
                        {step3Simulation.ticketCount.toLocaleString('id-ID')} tix
                      </p>
                    </div>
                  </div>
                </div>
                {(step3Simulation.flatTicketCount > 0 || step3Simulation.percentTicketCount > 0) && (
                  <p className="mt-2.5 border-t border-white/15 pt-2.5 text-[11px] text-white/75 tabular-nums">
                    Fee breakdown:{' '}
                    {step3Simulation.flatTicketCount > 0 &&
                      `${step3Simulation.flatTicketCount.toLocaleString('id-ID')} tix × ${formatIDR(pricingConfig.ticketing.flatFee)} flat`}
                    {step3Simulation.flatTicketCount > 0 && step3Simulation.percentTicketCount > 0 && ' · '}
                    {step3Simulation.percentTicketCount > 0 &&
                      `${step3Simulation.percentTicketCount.toLocaleString('id-ID')} tix × ${pricingConfig.ticketing.aboveRate}%`}
                  </p>
                )}
              </div>
              )}
            </div>
          )}

          {/* Step 4: Smart Add-on Recommendation & Activation Summary */}
          {step === 4 && (
            <div className="space-y-7">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-soft-lime px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#2D6A00] dark:text-lime">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Matched for {category} · {format}
                </div>
                <h2 className="mt-3 text-lg font-extrabold text-ink">
                  Recommended Add-on Modules
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Select ready-made TixFly modules to attach to this event purchase. Modules are provisioned separately after checkout.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {addonSuggestions.recommended.length > 0 ? (
                    addonSuggestions.recommended.map((addon) => {
                      const checked = selectedAddons.includes(addon.id);
                      const isPerPerson = addon.model === 'fixed_per_person';
                      const unitQty = getAddonUnitQuantity(addon, estimatedTotalTickets, addonQuantities);
                      const lineCost = calculateAddonLineCost(addon, estimatedTotalTickets, addonQuantities);
                      const minQty = addon.minQuantity ?? 1;
                      const maxQty = addon.maxQuantity ?? 250;
                      return (
                        <div
                          key={addon.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleAddon(addon.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleAddon(addon.id);
                            }
                          }}
                          className={`flex cursor-pointer flex-col items-start rounded-[16px] border p-4 text-left transition-all ${
                            checked
                              ? 'border-brand bg-soft-purple/65 shadow-xs'
                              : 'border-border bg-surface2/50 hover:border-brand/40'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-brand dark:text-lime">
                              {addon.label}
                            </span>
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${
                                checked
                                  ? 'border-brand bg-brand text-white'
                                  : 'border-muted/40 bg-surface'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                          </div>
                          <p className="mt-2.5 text-sm font-bold text-ink">{addon.name}</p>
                          <p className="mt-0.5 text-[11px] font-semibold text-brand/90 dark:text-lime">
                            {addon.reason}
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-muted">
                            {addon.description}
                          </p>
                          <p className="mt-3 text-xs font-extrabold text-ink tabular-nums">
                            {formatIDR(addon.price)}{' '}
                            <span className="font-medium text-muted">
                              ({isPerPerson
                                ? `/ orang · ${unitQty} = ${formatIDR(lineCost)}`
                                : addon.model === 'fixed_per_ticket'
                                  ? '/ ticket'
                                  : addon.model === 'monthly'
                                    ? '/ month'
                                    : '/ event'})
                            </span>
                          </p>
                          {isPerPerson && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-1.5"
                            >
                              <span className="text-[11px] font-bold text-muted">
                                Jumlah Man Power:
                              </span>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setAddonHeadcount(addon.id, unitQty - 1, minQty, maxQty)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-surface2 text-xs font-extrabold text-ink"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min={minQty}
                                  max={maxQty}
                                  value={unitQty}
                                  onChange={(e) => setAddonHeadcount(addon.id, Number(e.target.value), minQty, maxQty)}
                                  className="h-6 w-12 rounded-md border border-border bg-surface2 text-center text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => setAddonHeadcount(addon.id, unitQty + 1, minQty, maxQty)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-white"
                                >
                                  +
                                </button>
                                <span className="text-[10px] font-semibold text-muted">org</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="sm:col-span-2 rounded-[14px] border border-border bg-surface2/45 px-4 py-3 text-xs text-muted">
                      No specific auto-matched modules for this format. Browse all available TixFly modules below.
                    </div>
                  )}
                </div>
              </div>

              {addonSuggestions.optional.length > 0 && (
                <div className="border-t border-border pt-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-sm font-bold text-ink">Other Available Add-ons</h3>
                    <span className="text-[11px] text-muted">
                      {addonSuggestions.optional.length} more modules available to attach
                    </span>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {addonSuggestions.optional.map((addon) => {
                      const checked = selectedAddons.includes(addon.id);
                      const isPerPerson = addon.model === 'fixed_per_person';
                      const unitQty = getAddonUnitQuantity(addon, estimatedTotalTickets, addonQuantities);
                      const lineCost = calculateAddonLineCost(addon, estimatedTotalTickets, addonQuantities);
                      const minQty = addon.minQuantity ?? 1;
                      const maxQty = addon.maxQuantity ?? 250;
                      return (
                        <div
                          key={addon.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleAddon(addon.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleAddon(addon.id);
                            }
                          }}
                          className={`flex cursor-pointer flex-col items-start rounded-[14px] border p-3.5 text-left transition-all ${
                            checked
                              ? 'border-brand bg-soft-purple/55 shadow-xs'
                              : 'border-border bg-surface hover:border-brand/40'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-muted">
                              {addon.label}
                            </span>
                            <span
                              className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                checked
                                  ? 'border-brand bg-brand text-white'
                                  : 'border-muted/40 bg-surface2'
                              }`}
                            >
                              {checked && <Check className="h-2.5 w-2.5" />}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-bold text-ink">{addon.name}</p>
                          <p className="mt-1 text-[11px] leading-relaxed text-muted line-clamp-2">
                            {addon.description}
                          </p>
                          <p className="mt-2.5 text-xs font-bold text-brand tabular-nums dark:text-lime">
                            {formatIDR(addon.price)}{' '}
                            <span className="font-medium text-muted">
                              ({isPerPerson
                                ? `/ org · ${unitQty} = ${formatIDR(lineCost)}`
                                : addon.model === 'fixed_per_ticket'
                                  ? '/ ticket'
                                  : addon.model === 'monthly'
                                    ? '/ month'
                                    : '/ event'})
                            </span>
                          </p>
                          {isPerPerson && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="mt-2 flex w-full items-center justify-between gap-1.5 rounded-lg border border-border bg-surface2/60 px-2 py-1"
                            >
                              <span className="text-[10px] font-bold text-muted">Crew:</span>
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setAddonHeadcount(addon.id, unitQty - 1, minQty, maxQty)}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-[11px] font-bold text-ink"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min={minQty}
                                  max={maxQty}
                                  value={unitQty}
                                  onChange={(e) => setAddonHeadcount(addon.id, Number(e.target.value), minQty, maxQty)}
                                  className="h-5 w-10 rounded border border-border bg-surface text-center text-[11px] font-bold text-ink tabular-nums"
                                />
                                <button
                                  type="button"
                                  onClick={() => setAddonHeadcount(addon.id, unitQty + 1, minQty, maxQty)}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Activation & Requirement Summary */}
              <div className="rounded-[20px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-6 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-lime">
                      {setupMode === 'standalone'
                        ? 'Standalone Module Request Summary'
                        : 'Event Requirement & Provisioning Summary'}
                    </p>
                    <p className="mt-1 text-sm text-white/90">
                      {selectedAddonObjects.length === 0
                        ? setupMode === 'standalone'
                          ? 'Select at least 1 standalone product above (e.g. POS System)'
                          : 'Core Ticketing Only (no optional add-ons selected)'
                        : `${selectedAddonObjects.length} module(s) requested for ${title || 'your activation'}`}
                    </p>
                    <p className="mt-1 text-xs text-white/75">
                      Payment channels configured: {selectedPaymentChannels.length} method(s)
                      {customPaymentNote.trim() ? ' + custom bank/payment note' : ''}
                      {setupMode === 'ticketing' && embeddedSeatmap
                        ? ` · Seatmap: ${embeddedSeatmap.name} (${embeddedSeatmap.totalCapacity.toLocaleString('id-ID')} seats)`
                        : ''}
                    </p>
                  </div>
                  <p className="text-2xl font-extrabold tabular-nums">
                    {formatIDR(addonTotalCost)}
                  </p>
                </div>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>

          {/* Footer Navigation Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => goToStep(Math.max(1, step - 1))}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-35"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-xs font-bold text-white transition-colors hover:bg-brand-hover"
              >
                <span>Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSendRequest}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-lime px-7 text-sm font-extrabold text-black transition-transform hover:scale-[1.01]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send Request</span>
              </button>
            )}
          </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
