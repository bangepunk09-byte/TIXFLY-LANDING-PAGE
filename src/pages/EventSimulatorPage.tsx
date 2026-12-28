import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Box,
  CalendarClock,
  CheckCircle2,
  Eye,
  Globe,
  IdCard,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Rocket,
  Sliders,
  Sparkles,
  Ticket,
  Trash2,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CmsImageUploadField } from '../components/CmsImageUploadField';
import {
  DateTimeRangePicker,
  formatDateRangeLabel,
  formatTimeRangeLabel,
} from '../components/DateTimeRangePicker';
import { useAuthModal } from '../components/LoginModal';
import { PillDropdown } from '../components/PillDropdown';
import { PlatformFeeInfoCard } from '../components/PlatformFeeInfoCard';
import { SimulatorLandingPreview } from '../components/SimulatorLandingPreview';
import { SimulatorLanyardPreview } from '../components/SimulatorLanyardPreview';
import {
  getSeatmapTotalSeats,
  SimulatorSeatmapCanvas,
  SimulatorSeatmapControls,
} from '../components/SimulatorSeatmap';
import { SimulatorTicketPreview } from '../components/SimulatorTicketPreview';
import { SimulatorWristband3D } from '../components/SimulatorWristband3D';
import { getCurrentOrganizer } from '../data/auth';
import { INDUSTRIES } from '../data/mockEvents';
import { formatIDR, getUnitFeeMeta } from '../data/pricingConfig';
import { loadEvents, saveEvents } from '../data/storage';
import { useLanguage } from '../lib/i18n';
import {
  DEFAULT_SIMULATOR_STATE,
  LANDING_THEMES,
  REGISTRATION_FIELD_OPTIONS,
  type RegistrationField,
  type SimTicketCategory,
  type SimulatorState,
  type SimulatorToggles,
  type TicketPriceMode,
} from '../types/simulator';
import type { EventCategory, EventItem, OrganizerAccount } from '../types/tixfly';

type FormTab = 'info' | 'schedule' | 'tickets' | 'delivery' | 'seatmap';
type PreviewTab = 'landing' | 'ticket' | 'seatmap';

const SIM_STORAGE_KEY = 'tixfly_simulator_draft_v1';

const EVENT_TAG_OPTS = [
  { value: 'Featured', label: 'Featured' },
  { value: 'Festival', label: 'Festival' },
  { value: 'Exclusive', label: 'Exclusive' },
  { value: 'Early Access', label: 'Early Access' },
  { value: 'Community', label: 'Community' },
  { value: '', label: 'None (Optional)' },
];

const EVENT_TYPE_OPTS = [
  { value: 'Offline', label: 'Offline / On-site' },
  { value: 'Online', label: 'Online / Virtual' },
  { value: 'Hybrid', label: 'Hybrid' },
];

const TICKET_TYPE_OPTS = [
  { value: 'Ticket', label: 'Ticket' },
  { value: 'Seat Ticket', label: 'Seat Ticket' },
  { value: 'Pass', label: 'Pass / Wristband' },
  { value: 'Voucher', label: 'Voucher' },
];

const SERVICE_FEE_TYPE_OPTS = [
  { value: 'fix', label: 'Fix Amount' },
  { value: 'percent', label: 'Percentage (%)' },
];

const TIME_OPTS = Array.from({ length: 48 }, (_, idx) => {
  const hh = String(Math.floor(idx / 2)).padStart(2, '0');
  const mm = idx % 2 === 0 ? '00' : '30';
  return { value: `${hh}:${mm}`, label: `${hh}:${mm}` };
});

function loadDraft(): SimulatorState {
  try {
    const raw = window.localStorage.getItem(SIM_STORAGE_KEY);
    if (!raw) return DEFAULT_SIMULATOR_STATE;
    const parsed = JSON.parse(raw) as Partial<SimulatorState>;
    return {
      ...DEFAULT_SIMULATOR_STATE,
      ...parsed,
      toggles: { ...DEFAULT_SIMULATOR_STATE.toggles, ...(parsed.toggles ?? {}) },
      seatmap: { ...DEFAULT_SIMULATOR_STATE.seatmap, ...(parsed.seatmap ?? {}) },
      eventSchedule: {
        ...DEFAULT_SIMULATOR_STATE.eventSchedule,
        ...(parsed.eventSchedule ?? {}),
      },
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_SIMULATOR_STATE.categories,
    };
  } catch {
    return DEFAULT_SIMULATOR_STATE;
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

/* ---------- Reusable Toggle Row ---------- */
function TogglePill({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      className={`flex w-full items-start justify-between gap-3 rounded-[14px] border p-3 text-left transition-all ${
        checked
          ? 'border-brand/45 bg-soft-purple/45'
          : 'border-border bg-surface2/40 hover:border-brand/30'
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-ink">{label}</p>
        {description && <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{description}</p>}
      </div>
      <span
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-brand' : 'bg-border'
        }`}
      >
        <motion.span
          animate={{ x: checked ? 18 : 2 }}
          transition={{ type: 'spring', stiffness: 450, damping: 28 }}
          className="h-4 w-4 rounded-full bg-white shadow-xs"
        />
      </span>
    </button>
  );
}

export function EventSimulatorPage() {
  const navigate = useNavigate();
  const { isId } = useLanguage();
  const { openLoginModal, openRegisterModal } = useAuthModal();
  const [organizer, setOrganizer] = useState<OrganizerAccount | null>(() => getCurrentOrganizer());

  const [state, setState] = useState<SimulatorState>(() => loadDraft());
  const [formTab, setFormTab] = useState<FormTab>('info');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('landing');
  const [ticketFormat, setTicketFormat] = useState<'stub' | 'wristband' | 'lanyard'>('stub');
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');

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
    try {
      window.localStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const updateState = <K extends keyof SimulatorState>(key: K, value: SimulatorState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const updateToggle = (key: keyof SimulatorToggles, value: boolean) => {
    setState((prev) => ({ ...prev, toggles: { ...prev.toggles, [key]: value } }));
    if (key === 'withSeatingPlan' && value) {
      setPreviewTab('seatmap');
      toast.success(isId ? 'Seatmap Studio aktif di panel kanan!' : 'Seatmap Studio activated in preview!');
    }
  };

  const switchFormTab = (tab: FormTab) => {
    setFormTab(tab);
    // Smart auto-focus preview so the experience feels effortless & alive
    if (tab === 'tickets') setPreviewTab('ticket');
    else if (tab === 'seatmap') {
      setPreviewTab('seatmap');
      if (!state.toggles.withSeatingPlan) {
        setState((prev) => ({ ...prev, toggles: { ...prev.toggles, withSeatingPlan: true } }));
      }
    } else if (tab === 'info' || tab === 'schedule') {
      setPreviewTab('landing');
    }
  };

  const updateCategory = (idx: number, patch: Partial<SimTicketCategory>) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((cat, i) => (i === idx ? { ...cat, ...patch } : cat)),
    }));
  };

  const addCategory = () => {
    const nextIdx = state.categories.length + 1;
    const newCat: SimTicketCategory = {
      id: `cat-${Date.now().toString(36)}`,
      name: `Category #${nextIdx}`,
      quantity: 100,
      price: 150000,
      description: 'Ticket access tier with instant QR validation.',
      hashtag: '#TixFly',
      sellingStart: state.regStartDate,
      sellingEnd: state.regEndDate,
      dynamicPrice: false,
      point: false,
      bundling: false,
      showQuota: true,
      multipleRedeem: false,
      addon: false,
      priceMode: 'regular',
      ots: false,
      multiTap: false,
    };
    setState((prev) => ({ ...prev, categories: [...prev.categories, newCat] }));
    setActiveCategoryIdx(state.categories.length);
    setPreviewTab('ticket');
  };

  const removeCategory = (idx: number) => {
    if (state.categories.length <= 1) {
      toast.error(isId ? 'Minimal harus ada 1 kategori tiket.' : 'At least 1 ticket category is required.');
      return;
    }
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((_, i) => i !== idx),
    }));
    setActiveCategoryIdx((prev) => Math.max(0, Math.min(prev, state.categories.length - 2)));
  };

  const toggleFormField = (target: 'patronFields' | 'attendeeFields', field: RegistrationField) => {
    setState((prev) => {
      const current = prev[target];
      const has = current.includes(field);
      if (has && current.length <= 1) {
        toast.error(isId ? 'Minimal 1 field wajib dipilih.' : 'Minimum 1 field must remain checked.');
        return prev;
      }
      return {
        ...prev,
        [target]: has ? current.filter((f) => f !== field) : [...current, field],
      };
    });
  };

  const handleReset = () => {
    setState(DEFAULT_SIMULATOR_STATE);
    setActiveCategoryIdx(0);
    setFormTab('info');
    setPreviewTab('landing');
    toast.success(isId ? 'Simulasi dikembalikan ke contoh awal.' : 'Simulator reset to sample event.');
  };

  const handlePublishToCatalog = () => {
    if (!organizer) return openLoginModal();
    if (!state.eventName.trim()) {
      setFormTab('info');
      return toast.error(isId ? 'Isi nama event terlebih dahulu.' : 'Please enter an event name.');
    }

    const existing = loadEvents();
    const safeSlug = state.slug || slugify(state.eventName) || `event-${Date.now().toString(36)}`;
    const minPrice = Math.min(...state.categories.map((c) => Math.max(0, c.price)));

    const newEvent: EventItem = {
      id: `sim-${Date.now().toString(36)}`,
      slug: safeSlug,
      title: state.eventName.trim(),
      category: state.category,
      status: 'upcoming',
      format: state.eventType.toLowerCase() as EventItem['format'],
      date: state.eventSchedule.startDate,
      endDate: state.eventSchedule.endDate,
      displayDate: formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate),
      time: formatTimeRangeLabel(
        state.eventSchedule.startTime,
        state.eventSchedule.endTime,
        state.eventSchedule.timezone,
      ),
      venue: state.location || 'TBA Venue',
      city: state.city || 'Jakarta',
      coverImage: state.banner || state.thumbnail,
      posterTheme: state.landingTheme === 'lime' ? 'lime' : 'purple',
      startingPrice: Number.isFinite(minPrice) ? minPrice : 0,
      tickets: state.categories.map((c) => ({
        id: c.id,
        name: c.name || 'General Admission',
        description: c.description,
        price: c.price,
        quota: c.quantity,
        sold: 0,
        salesStart: c.sellingStart || state.regStartDate,
        salesEnd: c.sellingEnd || state.regEndDate,
      })),
      popularityScore: 95,
      createdAt: new Date().toISOString(),
      organizerName: organizer.clientName,
      organizerEmail: organizer.email,
      description: state.description,
      highlights: [
        state.toggles.withSeatingPlan
          ? `${getSeatmapTotalSeats(state.seatmap)} Custom Seated Layout`
          : 'Fast QR Gate Validation',
        state.toggles.sendTicketWa ? 'WhatsApp & Email E-Ticket' : 'Instant Email E-Ticket',
        state.toggles.refundableEvent ? 'Refundable Policy Enabled' : 'Transparent Tiered Platform Fee',
      ],
      schedule: [
        { time: state.openGateTime, title: 'Open Gate & QR Check-in' },
        { time: state.eventSchedule.startTime, title: 'Event Starts' },
        { time: state.closeGateTime, title: 'Close Gate' },
      ],
      faqs: [
        {
          question: 'How will I receive my ticket?',
          answer: state.toggles.sendTicketWa
            ? 'Your QR e-ticket is sent instantly to your email and WhatsApp after payment.'
            : 'Your QR e-ticket is delivered instantly to your email after checkout.',
        },
      ],
      terms: state.terms.split('\n').map((t) => t.trim()).filter(Boolean),
      feeResponsibility: state.toggles.chargePlatformFeeToCustomer ? 'buyer' : 'creator',
      activatedAddons: [
        state.toggles.withSeatingPlan ? 'seatmap' : '',
        state.toggles.racePackCollection ? 'rpc' : '',
        state.toggles.sendTicketWa ? 'qr_checkin' : '',
      ].filter(Boolean),
      featured: true,
    };

    saveEvents([newEvent, ...existing]);
    toast.success(
      isId
        ? 'Event simulasi berhasil dipublikasikan ke katalog & My Events!'
        : 'Simulated event published to live catalog & My Events!',
    );
    navigate(`/events/${newEvent.slug}`);
  };

  /* ---------- Auth Gate ---------- */
  if (!organizer) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[128px]">
        <div className="mx-auto max-w-xl px-4">
          <div className="tixfly-card p-8 text-center sm:p-10">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-soft-purple text-brand dark:text-lime">
              <Lock className="h-6 w-6" />
            </span>
            <p className="mt-4 text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Khusus Akun Terdaftar' : 'Organizer Members Only'}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {isId ? 'Live Event Simulator Studio' : 'Live Event Simulator Studio'}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {isId
                ? 'Masuk atau daftar akun organizer dulu untuk mencoba simulasi interaktif membangun landing page, desain tiket QR stub, dan seatmap custom secara real-time.'
                : 'Log in or register an organizer account to experience building a live landing page, interactive QR ticket stub, and custom seatmap in real time.'}
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={openLoginModal}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
              >
                <span>{isId ? 'Masuk untuk Mulai' : 'Log In to Launch Studio'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={openRegisterModal}
                className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
              >
                {isId ? 'Daftar Akun' : 'Register Account'}
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const activeCategory = state.categories[Math.min(activeCategoryIdx, state.categories.length - 1)] ?? state.categories[0];

  const formTabs: Array<{ id: FormTab; label: string; icon: typeof Palette }> = [
    { id: 'info', label: isId ? 'Info & Tema' : 'Info & Theme', icon: Palette },
    { id: 'schedule', label: isId ? 'Jadwal & Gate' : 'Schedule', icon: CalendarClock },
    { id: 'tickets', label: isId ? 'Tiket & Harga' : 'Tickets', icon: Ticket },
    { id: 'delivery', label: isId ? 'Opsi & Form' : 'Delivery & Form', icon: Sliders },
    { id: 'seatmap', label: 'Seatmap', icon: Armchair },
  ];

  const previewTabs: Array<{ id: PreviewTab; label: string; icon: typeof Globe }> = [
    { id: 'landing', label: isId ? 'Landing Page' : 'Landing Page', icon: Globe },
    { id: 'ticket', label: isId ? 'Tiket & Gelang' : 'Ticket & Pass', icon: Ticket },
    { id: 'seatmap', label: 'Seatmap', icon: Armchair },
  ];

  return (
    <main className="min-h-screen bg-bg pb-20 pt-[96px]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        {/* Studio Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Link
                to="/organizer"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[11px] font-semibold text-muted hover:border-brand hover:text-ink"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Dashboard</span>
              </Link>
              <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-soft-purple px-3.5 text-[10px] font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                <Sparkles className="h-3 w-3" />
                Live Event Simulator
              </span>
            </div>
            <h1 className="mt-2.5 text-[clamp(1.65rem,2.8vw,2.35rem)] font-extrabold tracking-[-0.03em] text-ink">
              {isId ? 'Simulasi Buat Event & Tiket Real-Time' : 'Interactive Event & Ticket Builder'}
            </h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              {isId
                ? 'Isi data di kiri dan lihat landing page, tiket QR stub, serta seatmap custom langsung terbentuk di kanan.'
                : 'Fill the form on the left and watch your landing page, QR ticket stub, and custom seatmap build live on the right.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isId ? 'Reset Contoh' : 'Reset Demo'}</span>
            </button>
            <button
              type="button"
              onClick={handlePublishToCatalog}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-lime px-5 text-xs font-extrabold text-black shadow-md transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>{isId ? 'Terbitkan ke Katalog' : 'Publish to My Events'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Form / Preview Toggle */}
        <div className="mt-5 flex rounded-full border border-border bg-surface2/80 p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane('form')}
            className={`flex-1 rounded-full py-2 text-xs font-bold transition-all ${
              mobilePane === 'form' ? 'bg-brand text-white' : 'text-muted'
            }`}
          >
            {isId ? 'Form Setup' : 'Form Setup'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition-all ${
              mobilePane === 'preview' ? 'bg-brand text-white' : 'text-muted'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>{isId ? 'Live Preview' : 'Live Preview'}</span>
          </button>
        </div>

        {/* Split-Screen Studio Grid */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[0.94fr_1.06fr] lg:items-start">
          {/* ---------- LEFT PANEL: SMART FORM ---------- */}
          <div className={`${mobilePane === 'preview' ? 'hidden lg:block' : 'block'} space-y-5`}>
            {/* 5 Form Section Pills */}
            <div className="flex flex-wrap gap-1.5 rounded-[20px] border border-border bg-surface2/75 p-1.5">
              {formTabs.map((tab) => {
                const Icon = tab.icon;
                const active = formTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchFormTab(tab.id)}
                    className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[11px] font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-brand text-white shadow-xs'
                        : 'text-ink/80 hover:bg-surface hover:text-brand'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="tixfly-card p-5 sm:p-6">
              <AnimatePresence mode="wait">
                {/* TAB 1: INFO & BRANDING */}
                {formTab === 'info' && (
                  <motion.div
                    key="tab-info"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <div>
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
                        {isId ? 'Tema Warna Landing Page' : 'Landing Page Accent Theme'}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {LANDING_THEMES.map((t) => {
                          const active = state.landingTheme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => updateState('landingTheme', t.id)}
                              className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[11px] font-bold transition-all ${
                                active
                                  ? 'border-ink bg-surface text-ink shadow-xs scale-[1.03]'
                                  : 'border-border bg-surface2/60 text-muted hover:text-ink'
                              }`}
                            >
                              <span style={{ backgroundColor: t.accent }} className="h-2.5 w-2.5 rounded-full" />
                              <span>{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Event Name *
                        </span>
                        <input
                          type="text"
                          value={state.eventName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setState((prev) => ({
                              ...prev,
                              eventName: val,
                              slug: prev.slug === slugify(prev.eventName) || !prev.slug ? slugify(val) : prev.slug,
                            }));
                          }}
                          placeholder="e.g. Jazz Love Fest 2027"
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-sm font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </label>

                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Category *
                        </span>
                        <PillDropdown
                          value={state.category}
                          onChange={(cat) => updateState('category', cat as EventCategory)}
                          ariaLabel="Category"
                          variant="surface"
                          options={INDUSTRIES.map((i) => ({ value: i.name, label: i.name }))}
                        />
                      </div>

                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Event Type *
                        </span>
                        <PillDropdown
                          value={state.eventType}
                          onChange={(v) => updateState('eventType', v as SimulatorState['eventType'])}
                          ariaLabel="Event type"
                          variant="surface"
                          options={EVENT_TYPE_OPTS}
                        />
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                        URL Microsite *
                      </span>
                      <div className="flex h-10 items-center overflow-hidden rounded-[12px] border border-border bg-surface2/55 focus-within:border-brand focus-within:bg-surface">
                        <span className="shrink-0 border-r border-border bg-surface2 px-3 py-2 text-[11px] font-semibold text-muted">
                          event.tixfly.id/event/
                        </span>
                        <input
                          type="text"
                          value={state.slug}
                          onChange={(e) => updateState('slug', slugify(e.target.value))}
                          placeholder="url-slug"
                          className="h-full w-full bg-transparent px-3 text-xs font-bold text-ink focus:outline-none"
                        />
                      </div>
                    </label>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Location / Venue *
                        </span>
                        <input
                          type="text"
                          value={state.location}
                          onChange={(e) => updateState('location', e.target.value)}
                          placeholder="Where the event location?"
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </label>

                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Event Tag (Optional)
                        </span>
                        <PillDropdown
                          value={state.eventTag}
                          onChange={(v) => updateState('eventTag', v)}
                          ariaLabel="Event tag"
                          variant="surface"
                          options={EVENT_TAG_OPTS}
                        />
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                        Description *
                      </span>
                      <textarea
                        rows={3}
                        value={state.description}
                        onChange={(e) => updateState('description', e.target.value)}
                        className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs leading-relaxed text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                        Terms &amp; Condition
                      </span>
                      <textarea
                        rows={2}
                        value={state.terms}
                        onChange={(e) => updateState('terms', e.target.value)}
                        className="w-full rounded-[12px] border border-border bg-surface2/55 p-3 text-xs leading-relaxed text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </label>

                    <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                      <CmsImageUploadField
                        label="Thumbnail (1:1)"
                        value={state.thumbnail}
                        onChange={(url) => updateState('thumbnail', url)}
                        onReset={() => updateState('thumbnail', undefined)}
                        resetLabel="Clear"
                        recommendedSize="800 × 800 px"
                        recommendedRatio="1:1"
                        maxSizeMB={1.5}
                        previewAspect="square"
                        compact
                      />
                      <CmsImageUploadField
                        label="Banner (16:9)"
                        value={state.banner}
                        onChange={(url) => updateState('banner', url)}
                        onReset={() => updateState('banner', undefined)}
                        resetLabel="Clear"
                        recommendedSize="1600 × 900 px"
                        recommendedRatio="16:9"
                        maxSizeMB={2}
                        previewAspect="video"
                        compact
                      />
                    </div>
                  </motion.div>
                )}

                {/* TAB 2: SCHEDULE & GATE */}
                {formTab === 'schedule' && (
                  <motion.div
                    key="tab-schedule"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <DateTimeRangePicker
                      value={state.eventSchedule}
                      onChange={(eventSchedule) => updateState('eventSchedule', eventSchedule)}
                    />

                    <div className="grid gap-3.5 rounded-[18px] border border-border bg-surface2/45 p-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Registration Start Date
                        </span>
                        <input
                          type="date"
                          value={state.regStartDate}
                          onChange={(e) => updateState('regStartDate', e.target.value)}
                          className="h-10 w-full rounded-[12px] border border-border bg-surface px-3 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Registration End Date
                        </span>
                        <input
                          type="date"
                          value={state.regEndDate}
                          onChange={(e) => updateState('regEndDate', e.target.value)}
                          className="h-10 w-full rounded-[12px] border border-border bg-surface px-3 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3.5 rounded-[18px] border border-border bg-surface2/45 p-4 sm:grid-cols-2">
                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Open Gate At
                        </span>
                        <PillDropdown
                          value={state.openGateTime}
                          onChange={(v) => updateState('openGateTime', v)}
                          ariaLabel="Open gate time"
                          variant="surface"
                          options={TIME_OPTS}
                        />
                      </div>
                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Close Gate At
                        </span>
                        <PillDropdown
                          value={state.closeGateTime}
                          onChange={(v) => updateState('closeGateTime', v)}
                          ariaLabel="Close gate time"
                          variant="surface"
                          options={TIME_OPTS}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 3: TICKETS, TAX, FEES & CATEGORIES */}
                {formTab === 'tickets' && (
                  <motion.div
                    key="tab-tickets"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <PlatformFeeInfoCard compact />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Ticket Type
                        </span>
                        <PillDropdown
                          value={state.ticketType}
                          onChange={(v) => updateState('ticketType', v as SimulatorState['ticketType'])}
                          ariaLabel="Ticket type"
                          variant="surface"
                          options={TICKET_TYPE_OPTS}
                        />
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Limit Qty / Transaction
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={state.limitQtyPerTx}
                          onChange={(e) => updateState('limitQtyPerTx', Math.max(1, Number(e.target.value) || 1))}
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Tax Name
                        </span>
                        <input
                          type="text"
                          value={state.taxName}
                          onChange={(e) => updateState('taxName', e.target.value)}
                          placeholder="PB1 / PPN"
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Tax Percentage (%)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={state.taxPercentage}
                          onChange={(e) => updateState('taxPercentage', Math.max(0, Number(e.target.value) || 0))}
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                      </label>
                      <div>
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Service Type
                        </span>
                        <PillDropdown
                          value={state.serviceFeeType}
                          onChange={(v) => updateState('serviceFeeType', v as 'fix' | 'percent')}
                          ariaLabel="Service type"
                          variant="surface"
                          options={SERVICE_FEE_TYPE_OPTS}
                        />
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                          Service Fee Amount
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={state.serviceFeeAmount}
                          onChange={(e) => updateState('serviceFeeAmount', Math.max(0, Number(e.target.value) || 0))}
                          className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                        />
                      </label>
                    </div>

                    <TogglePill
                      label="Charge Platform Fee to Customer"
                      description={
                        isId
                          ? 'Jika aktif, fee tiering ditambahkan saat checkout pembeli.'
                          : 'When enabled, tiered platform fee is added to the buyer total.'
                      }
                      checked={state.toggles.chargePlatformFeeToCustomer}
                      onChange={(v) => updateToggle('chargePlatformFeeToCustomer', v)}
                    />

                    {/* Ticket Categories */}
                    <div className="space-y-3 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                          Ticket Categories ({state.categories.length})
                        </p>
                        <button
                          type="button"
                          onClick={addCategory}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-brand px-3.5 text-[11px] font-bold text-white hover:bg-brand-hover"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add more category</span>
                        </button>
                      </div>

                      {/* Category selector chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {state.categories.map((cat, idx) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setActiveCategoryIdx(idx);
                              setPreviewTab('ticket');
                            }}
                            className={`h-8 rounded-full border px-3 text-xs font-bold transition-all ${
                              activeCategoryIdx === idx
                                ? 'border-brand bg-soft-purple text-brand dark:text-lime'
                                : 'border-border bg-surface2/50 text-muted hover:text-ink'
                            }`}
                          >
                            #{idx + 1} {cat.name || 'Category'}
                          </button>
                        ))}
                      </div>

                      {/* Active Category Editor */}
                      <div className="space-y-3 rounded-[18px] border border-border bg-surface2/45 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-ink">
                            Category #{activeCategoryIdx + 1} · {getUnitFeeMeta(activeCategory.price).label}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCategory(activeCategoryIdx)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
                            aria-label="Remove category"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <label className="block sm:col-span-2">
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                              Category Name *
                            </span>
                            <input
                              type="text"
                              value={activeCategory.name}
                              onChange={(e) => updateCategory(activeCategoryIdx, { name: e.target.value })}
                              className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-brand focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                              Price (IDR)
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={activeCategory.price}
                              onChange={(e) => updateCategory(activeCategoryIdx, { price: Math.max(0, Number(e.target.value) || 0) })}
                              className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                              Quantity
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={activeCategory.quantity}
                              onChange={(e) => updateCategory(activeCategoryIdx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                              className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                              Hashtag
                            </span>
                            <input
                              type="text"
                              value={activeCategory.hashtag}
                              onChange={(e) => updateCategory(activeCategoryIdx, { hashtag: e.target.value })}
                              placeholder="#VIP"
                              className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                            />
                          </label>
                          <div>
                            <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                              Price Mode
                            </span>
                            <PillDropdown
                              value={activeCategory.priceMode}
                              onChange={(v) => updateCategory(activeCategoryIdx, { priceMode: v as TicketPriceMode })}
                              ariaLabel="Price mode"
                              variant="surface"
                              options={[
                                { value: 'regular', label: 'Regular Price' },
                                { value: 'ihg', label: 'IHG Price' },
                                { value: 'old', label: 'Old Price' },
                              ]}
                            />
                          </div>
                        </div>

                        <label className="block">
                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                            Description
                          </span>
                          <input
                            type="text"
                            value={activeCategory.description}
                            onChange={(e) => updateCategory(activeCategoryIdx, { description: e.target.value })}
                            className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                          />
                        </label>

                        {/* Compact category toggles */}
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              ['dynamicPrice', 'Dynamic Price'],
                              ['point', 'Point'],
                              ['bundling', 'Bundling'],
                              ['showQuota', 'Show Quota'],
                              ['multipleRedeem', 'Multiple Redeem'],
                              ['addon', 'Addon'],
                              ['ots', 'Available OTS'],
                              ['multiTap', 'Multi Tap'],
                            ] as const
                          ).map(([key, label]) => (
                            <TogglePill
                              key={key}
                              label={label}
                              checked={Boolean(activeCategory[key])}
                              onChange={(val) => updateCategory(activeCategoryIdx, { [key]: val })}
                            />
                          ))}
                        </div>

                        <CmsImageUploadField
                          label="Upload Image Ticket (Artwork Tengah Stub)"
                          value={activeCategory.ticketImage}
                          onChange={(url) => {
                            updateCategory(activeCategoryIdx, { ticketImage: url });
                            setPreviewTab('ticket');
                          }}
                          onReset={() => updateCategory(activeCategoryIdx, { ticketImage: undefined })}
                          resetLabel="Use Default Art"
                          recommendedSize="600 × 600 px"
                          recommendedRatio="1:1"
                          maxSizeMB={1.5}
                          previewAspect="square"
                          compact
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* TAB 4: DELIVERY, OPERATIONAL TOGGLES & PATRON/ATTENDEE FORMS */}
                {formTab === 'delivery' && (
                  <motion.div
                    key="tab-delivery"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-5"
                  >
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                        Delivery &amp; Refund Policy
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <TogglePill label="With Unique Phone Number" checked={state.toggles.withUniquePhone} onChange={(v) => updateToggle('withUniquePhone', v)} />
                        <TogglePill label="Send Ticket to WhatsApp" checked={state.toggles.sendTicketWa} onChange={(v) => updateToggle('sendTicketWa', v)} />
                        <TogglePill label="Charge WA Fee (+Rp500)" checked={state.toggles.chargeWaFeeToCustomer} onChange={(v) => updateToggle('chargeWaFeeToCustomer', v)} />
                        <TogglePill label="Send Ticket to Email" checked={state.toggles.sendTicketEmail} onChange={(v) => updateToggle('sendTicketEmail', v)} />
                        <TogglePill label="Send Email to Attendee" checked={state.toggles.sendEmailToAttendee} onChange={(v) => updateToggle('sendEmailToAttendee', v)} />
                        <TogglePill label="Refundable Event" checked={state.toggles.refundableEvent} onChange={(v) => updateToggle('refundableEvent', v)} />
                        <TogglePill label="Refund Fee to Client (Rp5)" checked={state.toggles.refundFeeChargedToClient} onChange={(v) => updateToggle('refundFeeChargedToClient', v)} />
                        <TogglePill label="Admin Fee Refundable" checked={state.toggles.adminFeeRefundable} onChange={(v) => updateToggle('adminFeeRefundable', v)} />
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-border pt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                        Operational &amp; Add-on Switches
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <TogglePill label="With Seating Plan" checked={state.toggles.withSeatingPlan} onChange={(v) => updateToggle('withSeatingPlan', v)} />
                        <TogglePill label="Cinema Mode" checked={state.toggles.cinemaMode} onChange={(v) => updateToggle('cinemaMode', v)} />
                        <TogglePill label="Race Pack Collection (RPC)" checked={state.toggles.racePackCollection} onChange={(v) => updateToggle('racePackCollection', v)} />
                        <TogglePill label="RPC Dashboard" checked={state.toggles.rpcDashboard} onChange={(v) => updateToggle('rpcDashboard', v)} />
                        <TogglePill label="Dynamic Instructor" checked={state.toggles.dynamicInstructor} onChange={(v) => updateToggle('dynamicInstructor', v)} />
                        <TogglePill label="Manual Redeem" checked={state.toggles.manualRedeem} onChange={(v) => updateToggle('manualRedeem', v)} />
                        <TogglePill label="Minimal Attendee" checked={state.toggles.minimalAttendee} onChange={(v) => updateToggle('minimalAttendee', v)} />
                        <TogglePill label="Reminder" checked={state.toggles.reminder} onChange={(v) => updateToggle('reminder', v)} />
                        <TogglePill label="Curation Event" checked={state.toggles.curationEvent} onChange={(v) => updateToggle('curationEvent', v)} />
                        <TogglePill label="Need Validation" checked={state.toggles.needValidation} onChange={(v) => updateToggle('needValidation', v)} />
                        <TogglePill label="Custom Payment Method" checked={state.toggles.customPaymentMethod} onChange={(v) => updateToggle('customPaymentMethod', v)} />
                        <TogglePill label="Multiple Form Registration" checked={state.toggles.multipleFormRegistration} onChange={(v) => updateToggle('multipleFormRegistration', v)} />
                        <TogglePill label="Redeem Binding Ticket" checked={state.toggles.redeemIncludeBindingTicket} onChange={(v) => updateToggle('redeemIncludeBindingTicket', v)} />
                      </div>
                    </div>

                    {/* Patron & Attendee Forms */}
                    {(['patronFields', 'attendeeFields'] as const).map((groupKey) => (
                      <div key={groupKey} className="space-y-2.5 border-t border-border pt-4">
                        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink">
                          <Users className="h-3.5 w-3.5 text-brand dark:text-lime" />
                          <span>
                            {groupKey === 'patronFields' ? 'Patron Form (Min 1)' : 'Attendee Form (Min 1)'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {REGISTRATION_FIELD_OPTIONS.map((field) => {
                            const selected = state[groupKey].includes(field);
                            return (
                              <button
                                key={field}
                                type="button"
                                onClick={() => toggleFormField(groupKey, field)}
                                className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold transition-colors ${
                                  selected
                                    ? 'border-brand bg-soft-purple text-brand dark:text-lime'
                                    : 'border-border bg-surface2/50 text-muted hover:text-ink'
                                }`}
                              >
                                {selected && <CheckCircle2 className="h-2.5 w-2.5" />}
                                <span>{field}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}

                {/* TAB 5: SEATMAP STUDIO CONTROLS */}
                {formTab === 'seatmap' && (
                  <motion.div
                    key="tab-seatmap"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.18 }}
                  >
                    <SimulatorSeatmapControls
                      config={state.seatmap}
                      onChange={(seatmap) => updateState('seatmap', seatmap)}
                      isId={isId}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* ---------- RIGHT PANEL: STICKY LIVE PREVIEW ---------- */}
          <div className={`${mobilePane === 'form' ? 'hidden lg:block' : 'block'} lg:sticky lg:top-[94px] space-y-4`}>
            <div className="tixfly-card p-4 sm:p-5 space-y-4">
              {/* Preview Mode Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap gap-1 rounded-full border border-border bg-surface2/80 p-1">
                  {previewTabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = previewTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewTab(tab.id)}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all ${
                          active ? 'bg-brand text-white shadow-xs' : 'text-ink/75 hover:text-brand'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="text-[11px] font-bold text-muted tabular-nums">
                  {state.categories.reduce((s, c) => s + c.quantity, 0).toLocaleString('id-ID')} {isId ? 'kuota' : 'cap'} · {formatIDR(activeCategory.price)}
                </span>
              </div>

              {/* Animated Live Preview Canvas */}
              <AnimatePresence mode="wait">
                {previewTab === 'landing' && (
                  <motion.div
                    key="pv-landing"
                    initial={{ opacity: 0, y: 8, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.2 }}
                  >
                    <SimulatorLandingPreview state={state} isId={isId} />
                  </motion.div>
                )}

                {previewTab === 'ticket' && (
                  <motion.div
                    key="pv-ticket"
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="rounded-[22px] border border-border bg-[#0C0B16] px-4 py-6 sm:px-6"
                  >
                    {/* Format switcher: Ticket Stub | 3D Wristband | VIP Lanyard */}
                    <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                      {(
                        [
                          { id: 'stub', label: isId ? 'Ticket Stub' : 'Ticket Stub', icon: Ticket },
                          { id: 'wristband', label: isId ? 'Gelang 3D' : '3D Wristband', icon: Box },
                          { id: 'lanyard', label: isId ? 'VIP Lanyard' : 'VIP Lanyard', icon: IdCard },
                        ] as const
                      ).map((fmt) => {
                        const FmtIcon = fmt.icon;
                        const active = ticketFormat === fmt.id;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => setTicketFormat(fmt.id)}
                            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[11px] font-bold transition-all ${
                              active
                                ? 'bg-brand text-white shadow-sm'
                                : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/12 hover:text-white'
                            }`}
                          >
                            <FmtIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>{fmt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Ticket tier selector */}
                    <div className="mb-5 flex flex-wrap justify-center gap-1.5">
                      {state.categories.map((cat, idx) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setActiveCategoryIdx(idx)}
                          className={`h-7 whitespace-nowrap rounded-full px-3 text-[11px] font-bold transition-all ${
                            activeCategoryIdx === idx
                              ? 'bg-lime text-black'
                              : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/15'
                          }`}
                        >
                          {cat.name || `Tier #${idx + 1}`}
                        </button>
                      ))}
                    </div>

                    <AnimatePresence mode="wait">
                      {ticketFormat === 'stub' && (
                        <motion.div
                          key="fmt-stub"
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.2 }}
                        >
                          <SimulatorTicketPreview
                            state={state}
                            activeCategory={activeCategory}
                            isId={isId}
                          />
                        </motion.div>
                      )}
                      {ticketFormat === 'wristband' && (
                        <motion.div
                          key="fmt-wristband"
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.2 }}
                        >
                          <SimulatorWristband3D
                            state={state}
                            activeCategory={activeCategory}
                            isId={isId}
                          />
                        </motion.div>
                      )}
                      {ticketFormat === 'lanyard' && (
                        <motion.div
                          key="fmt-lanyard"
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.2 }}
                        >
                          <SimulatorLanyardPreview
                            state={state}
                            activeCategory={activeCategory}
                            isId={isId}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {previewTab === 'seatmap' && (
                  <motion.div
                    key="pv-seatmap"
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.22 }}
                  >
                    <SimulatorSeatmapCanvas
                      config={state.seatmap}
                      basePrice={activeCategory.price}
                      eventTitle={state.eventName}
                      isId={isId}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
