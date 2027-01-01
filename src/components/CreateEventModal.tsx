import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { triggerTixFlyConfetti } from '../lib/confetti';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  Box,
  CalendarClock,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  FileCode2,
  FolderOpen,
  Globe,
  IdCard,
  Info,
  Landmark,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  Palette,
  Plus,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Smartphone,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  Upload,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CmsImageUploadField } from './CmsImageUploadField';
import {
  DateTimeRangePicker,
  formatTimeRangeLabel,
} from './DateTimeRangePicker';
import { HoldToConfirmButton } from './HoldToConfirmButton';
import { PillDropdown } from './PillDropdown';
import { PlatformFeeInfoCard } from './PlatformFeeInfoCard';
import type { StageLayoutStyle, VenuePresetId } from './Seatmap3DPovViewer';
import { SimulatorLandingPreview } from './SimulatorLandingPreview';
import { SimulatorLanyardPreview } from './SimulatorLanyardPreview';
import {
  getSeatmapTotalSeats,
  SimulatorSeatmapCanvas,
  SimulatorSeatmapControls,
} from './SimulatorSeatmap';
import { SimulatorTicketPreview } from './SimulatorTicketPreview';

const EmbeddedSeatmapViewer = lazy(() =>
  import('./EmbeddedSeatmapViewer').then((m) => ({ default: m.EmbeddedSeatmapViewer })),
);
const SimulatorWristband3D = lazy(() =>
  import('./SimulatorWristband3D').then((m) => ({ default: m.SimulatorWristband3D })),
);
import { getCurrentOrganizer } from '../data/auth';
import { INDUSTRIES } from '../data/mockEvents';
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
import { formatIDR, getUnitFeeMeta, loadCalculatorDraft } from '../data/pricingConfig';
import { loadEvents } from '../data/storage';
import { useCmsData } from '../hooks/useCmsData';
import { useLanguage } from '../lib/i18n';
import {
  buildTierSummaryFromZones,
  listLocalProjects,
  loadEventEmbedDraft,
  type EmbeddedEventSeatmap,
  type LocalSeatmapProject,
} from '../lib/seatmapLocalStore';
import {
  VENUE_TEMPLATE_LIST,
  buildEmbeddedSeatmapFromPreset,
  buildEmbeddedSeatmapFromQuickBuilder,
  parseSvgToZones,
} from '../lib/seatmapPresetsAndSvg';
import {
  DEFAULT_SIMULATOR_STATE,
  LANDING_THEMES,
  REGISTRATION_FIELD_OPTIONS,
  normalizeHexColor,
  type SimTicketCategory,
  type SimulatorState,
  type SimulatorToggles,
  type TicketPriceMode,
} from '../types/simulator';
import type { EventCategory, PaymentMethod } from '../types/tixfly';

export interface CreateEventModalOptions {
  product?: string;
  module?: string;
  modules?: string[];
  eventId?: string;
  mode?: 'ticketing' | 'standalone';
  seatmap?: boolean;
  category?: EventCategory;
  scale?: 'small' | 'medium' | 'large';
  venue?: string;
  city?: string;
}

interface CreateEventModalContextValue {
  isOpen: boolean;
  openCreateEventModal: (options?: CreateEventModalOptions) => void;
  closeCreateEventModal: () => void;
}

const CreateEventModalContext = createContext<CreateEventModalContextValue>({
  isOpen: false,
  openCreateEventModal: () => {},
  closeCreateEventModal: () => {},
});

export function useCreateEventModal() {
  return useContext(CreateEventModalContext);
}

type ModalStage = 'configure' | 'payment' | 'success';
type FormTab = 'info' | 'schedule' | 'tickets' | 'delivery' | 'seatmap' | 'addons';
type PreviewTab = 'landing' | 'ticket' | 'seatmap';
type SeatmapMode = 'builder' | 'svg' | 'template' | 'none';

interface SuccessReceiptState {
  orderId: string;
  eventTitle: string;
  eventSlug: string;
  totalQuota: number;
  addonsCount: number;
  addonTotal: number;
  totalDuePaid: number;
  billingMode: 'revenue_deduction' | 'upfront';
  setupMode: 'ticketing' | 'standalone';
  isUpgrade: boolean;
}

const SIM_DRAFT_STORAGE_KEY = 'tixfly_simulator_draft_v2';
const LEGACY_SIM_DRAFT_STORAGE_KEY = 'tixfly_simulator_draft_v1';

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

const TIME_OPTS = [
  { value: '', label: '--:--' },
  ...Array.from({ length: 48 }, (_, idx) => {
    const hh = String(Math.floor(idx / 2)).padStart(2, '0');
    const mm = idx % 2 === 0 ? '00' : '30';
    return { value: `${hh}:${mm}`, label: `${hh}:${mm}` };
  }),
];

const PAYMENT_TABS: Array<{ id: PaymentMethod; label: string; Icon: typeof QrCode }> = [
  { id: 'qris', label: 'QRIS', Icon: QrCode },
  { id: 'va', label: 'Virtual Account', Icon: Landmark },
  { id: 'ewallet', label: 'E-Wallet', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

function loadStudioDraft(
  options: CreateEventModalOptions,
  calculatorDraft: ReturnType<typeof loadCalculatorDraft>,
  embedDraft: ReturnType<typeof loadEventEmbedDraft>,
): SimulatorState {
  let base: SimulatorState = DEFAULT_SIMULATOR_STATE;
  try {
    window.localStorage.removeItem(LEGACY_SIM_DRAFT_STORAGE_KEY);
    const raw = window.localStorage.getItem(SIM_DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SimulatorState>;
      base = {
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
    }
  } catch {
    base = DEFAULT_SIMULATOR_STATE;
  }

  let nextCategories = base.categories;
  let nextToggles = { ...base.toggles };

  if (options.seatmap && embedDraft) {
    const synced = buildTierSummaryFromZones(embedDraft.zones);
    if (synced.length > 0) {
      nextCategories = synced.map((t, idx) => ({
        id: `map-${t.tier}-${idx + 1}`,
        name: t.name,
        quantity: t.quota,
        price: t.price,
        description: 'Seat zone ticket tier synced from Seatmap Studio.',
        hashtag: '#Seated',
        sellingStart: base.regStartDate,
        sellingEnd: base.regEndDate,
        dynamicPrice: false,
        point: false,
        bundling: false,
        showQuota: true,
        multipleRedeem: false,
        addon: false,
        priceMode: 'regular',
        ots: false,
        multiTap: false,
      }));
    }
    nextToggles = { ...nextToggles, withSeatingPlan: true };
  } else if (calculatorDraft?.tiers?.length) {
    nextCategories = calculatorDraft.tiers.map((t, idx) => ({
      id: t.id || `calc-${idx + 1}`,
      name: t.name || `Tier #${idx + 1}`,
      quantity: Math.max(1, Number(t.quantity) || 100),
      price: Math.max(0, Number(t.price) || 0),
      description: 'Ticket tier imported from revenue calculator.',
      hashtag: '#TixFly',
      sellingStart: base.regStartDate,
      sellingEnd: base.regEndDate,
      dynamicPrice: false,
      point: false,
      bundling: false,
      showQuota: true,
      multipleRedeem: false,
      addon: false,
      priceMode: 'regular',
      ots: false,
      multiTap: false,
    }));
    nextToggles = {
      ...nextToggles,
      chargePlatformFeeToCustomer: calculatorDraft.feeBearer !== 'organizer',
    };
  }

  return {
    ...base,
    category: options.category || base.category,
    location: options.venue || base.location,
    city: options.city || base.city,
    toggles: nextToggles,
    categories: nextCategories,
  };
}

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
        {description && (
          <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{description}</p>
        )}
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

function parseCreateOrPurchaseHref(rawHref: string): CreateEventModalOptions | null {
  try {
    const parsed = new URL(rawHref, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    if (parsed.pathname !== '/create-event' && parsed.pathname !== '/purchase') {
      return null;
    }
    const sp = parsed.searchParams;
    const modulesRaw = sp.get('modules');
    const modeRaw = sp.get('mode');
    const categoryRaw = sp.get('category') as EventCategory | null;
    return {
      product: sp.get('product') || undefined,
      module: sp.get('module') || undefined,
      modules: modulesRaw
        ? modulesRaw
            .split(',')
            .map((m) => m.trim())
            .filter(Boolean)
        : undefined,
      eventId: sp.get('eventId') || undefined,
      mode: modeRaw === 'standalone' ? 'standalone' : modeRaw === 'ticketing' ? 'ticketing' : undefined,
      seatmap: sp.get('seatmap') === 'embed',
      category:
        categoryRaw && CATEGORIES.includes(categoryRaw) ? categoryRaw : undefined,
      venue: sp.get('venue') || undefined,
      city: sp.get('city') || undefined,
    };
  } catch {
    return null;
  }
}

export function CreateEventModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [modalOptions, setModalOptions] = useState<CreateEventModalOptions>({});
  const [openKey, setOpenKey] = useState(0);

  const openCreateEventModal = useCallback((options?: CreateEventModalOptions) => {
    setModalOptions(options ?? {});
    setOpenKey((k) => k + 1);
    setIsOpen(true);
  }, []);

  const closeCreateEventModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Lock body scroll while popup is active (close only via explicit close button)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Global click interceptor: catch ANY <Link to="/create-event..."> or <Link to="/purchase...">
  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute('href');
      if (!rawHref) return;
      const parsedOptions = parseCreateOrPurchaseHref(rawHref);
      if (!parsedOptions) return;

      e.preventDefault();
      openCreateEventModal(parsedOptions);
    };

    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [openCreateEventModal]);

  return (
    <CreateEventModalContext.Provider
      value={{ isOpen, openCreateEventModal, closeCreateEventModal }}
    >
      {children}
      <CreateEventPopupDialog
        key={openKey}
        isOpen={isOpen}
        options={modalOptions}
        onClose={closeCreateEventModal}
      />
    </CreateEventModalContext.Provider>
  );
}

function MotionCheckmarkIllustration() {
  return (
    <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
      {/* Ambient pulsing halo */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.65, opacity: 0 }}
        animate={{ scale: [1, 1.24, 1], opacity: [0.45, 0.14, 0.45] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-0 rounded-full bg-lime/25 blur-md"
      />
      {/* Expanding outer ring */}
      <motion.div
        aria-hidden="true"
        initial={{ scale: 0.6, opacity: 0.7 }}
        animate={{ scale: 1.38, opacity: 0 }}
        transition={{ duration: 1.15, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-2 rounded-full border-2 border-lime/65"
      />

      {/* Floating sparkles */}
      <motion.span
        aria-hidden="true"
        initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
        animate={{ scale: 1, opacity: 1, x: -46, y: -38 }}
        transition={{ duration: 0.45, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="absolute h-2.5 w-2.5 rounded-full bg-lime shadow-[0_0_12px_#C6FF34]"
      />
      <motion.span
        aria-hidden="true"
        initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
        animate={{ scale: 1, opacity: 0.9, x: 48, y: -30 }}
        transition={{ duration: 0.45, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
        className="absolute h-2 w-2 rounded-full bg-white"
      />
      <motion.span
        aria-hidden="true"
        initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
        animate={{ scale: 1, opacity: 0.85, x: 40, y: 42 }}
        transition={{ duration: 0.45, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className="absolute h-2 w-2 rounded-full bg-lime/80"
      />

      {/* Main spring badge + animated SVG stroke checkmark */}
      <motion.div
        initial={{ scale: 0.4, opacity: 0, rotate: -10 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 290, damping: 18 }}
        className="relative flex h-24 w-24 items-center justify-center rounded-full border border-white/30 bg-white/12 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)] backdrop-blur-md"
      >
        <svg viewBox="0 0 72 72" className="h-14 w-14 overflow-visible" aria-hidden="true">
          <motion.circle
            cx="36"
            cy="36"
            r="30"
            fill="none"
            stroke="rgba(198,255,52,0.38)"
            strokeWidth="3"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
          />
          <motion.path
            d="M21 37.5L31.5 48L51 25.5"
            fill="none"
            stroke="#C6FF34"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.48, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
      </motion.div>
    </div>
  );
}

function CreateEventPopupDialog({
  isOpen,
  options,
  onClose,
}: {
  isOpen: boolean;
  options: CreateEventModalOptions;
  onClose: () => void;
}) {
  const { isId } = useLanguage();
  const navigate = useNavigate();
  const cms = useCmsData();

  const currentOrg = useMemo(() => (isOpen ? getCurrentOrganizer() : null), [isOpen]);
  const calculatorDraft = useMemo(() => (isOpen ? loadCalculatorDraft() : null), [isOpen]);
  const embedDraft = useMemo(() => (isOpen ? loadEventEmbedDraft() : null), [isOpen]);
  const existingEvents = useMemo(() => (isOpen ? loadEvents() : []), [isOpen]);

  const upgradingEvent = useMemo(
    () => (options.eventId ? existingEvents.find((e) => e.id === options.eventId) : undefined),
    [existingEvents, options.eventId],
  );

  const addonsById = useMemo(
    () => Object.fromEntries(cms.addons.map((a) => [a.id, a])),
    [cms.addons],
  );

  const initialAddons = useMemo(() => {
    const out = new Set<string>();
    if (options.product && PRODUCT_SLUG_TO_ADDON_IDS[options.product]) {
      PRODUCT_SLUG_TO_ADDON_IDS[options.product].forEach((id) => out.add(id));
    }
    if (options.module) out.add(options.module);
    if (options.modules) {
      options.modules.forEach((id) => out.add(id));
    }
    if (options.mode === 'standalone' && out.size === 0) {
      out.add('posSystem');
    }
    return Array.from(out).filter((id) => Boolean(addonsById[id]));
  }, [addonsById, options]);

  const initialSetupMode: 'ticketing' | 'standalone' =
    upgradingEvent?.setupMode === 'standalone'
      ? 'standalone'
      : options.mode === 'standalone'
        ? 'standalone'
        : 'ticketing';

  const [stage, setStage] = useState<ModalStage>('configure');
  const [setupMode, setSetupMode] = useState<'ticketing' | 'standalone'>(initialSetupMode);

  // Full Live Studio state (replicates EventSimulatorPage flow)
  const [state, setState] = useState<SimulatorState>(() =>
    loadStudioDraft(options, calculatorDraft, embedDraft),
  );
  const [formTab, setFormTab] = useState<FormTab>(() =>
    options.seatmap
      ? 'seatmap'
      : options.product || options.module || options.modules?.length
        ? 'addons'
        : 'info',
  );
  const [previewTab, setPreviewTab] = useState<PreviewTab>(() =>
    options.seatmap ? 'seatmap' : 'landing',
  );
  const [ticketFormat, setTicketFormat] = useState<'stub' | 'wristband' | 'lanyard'>('stub');
  const [wristbandViewMode, setWristbandViewMode] = useState<'roll' | 'flat'>('roll');
  const [artworkEditorFormat, setArtworkEditorFormat] = useState<'stub' | 'wristband' | 'lanyard'>('stub');
  const [activeCategoryIdx, setActiveCategoryIdx] = useState(0);
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [customFieldDraft, setCustomFieldDraft] = useState<{
    patronFields: string;
    attendeeFields: string;
  }>({ patronFields: '', attendeeFields: '' });
  const [customHexDraft, setCustomHexDraft] = useState<string>(() =>
    normalizeHexColor(state.customAccentColor, '#F59E0B'),
  );

  // Organizer contact fields (blank by default unless logged in)
  const [clientName, setClientName] = useState<string>(currentOrg?.clientName || '');
  const [picName, setPicName] = useState<string>(currentOrg?.picName || '');
  const [email, setEmail] = useState<string>(currentOrg?.email || '');
  const [picWhatsapp, setPicWhatsapp] = useState<string>(currentOrg?.picWhatsapp || '');

  // Standalone event fields
  const [standaloneTitle, setStandaloneTitle] = useState<string>(
    upgradingEvent?.title || '',
  );
  const [standaloneDate, setStandaloneDate] = useState<string>(
    upgradingEvent?.date || '',
  );

  // Add-on modules + per-person headcount quantities + revenue deduction billing
  const [selectedAddons, setSelectedAddons] = useState<string[]>(initialAddons);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(() => ({
    manPower: upgradingEvent?.addonQuantities?.manPower ?? addonsById.manPower?.defaultQuantity ?? 10,
  }));
  const [addonBillingMode, setAddonBillingMode] = useState<'revenue_deduction' | 'upfront'>(() =>
    initialSetupMode === 'standalone' ? 'upfront' : 'revenue_deduction',
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [pendingOrder, setPendingOrder] = useState<PackageOrderRecord | null>(null);
  const [provisioning, setProvisioning] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState<SuccessReceiptState | null>(null);

  // Seatmap 4-mode state: Quick Builder, SVG Upload / Studio Import, Venue Template, Disabled
  const [seatmapMode, setSeatmapMode] = useState<SeatmapMode>(() => {
    if (options.seatmap && embedDraft) {
      return embedDraft.venue === 'custom-svg' ? 'svg' : 'template';
    }
    return state.toggles.withSeatingPlan ? 'builder' : 'none';
  });
  const [selectedVenueTemplate, setSelectedVenueTemplate] = useState<Exclude<VenuePresetId, 'custom-svg'>>(() =>
    embedDraft && embedDraft.venue !== 'custom-svg' ? embedDraft.venue : 'istora',
  );
  const [templateStageStyle, setTemplateStageStyle] = useState<StageLayoutStyle>(() =>
    embedDraft?.stageStyle ?? 'center',
  );
  const [templateCourtSeating, setTemplateCourtSeating] = useState<boolean>(false);
  const [uploadedSvgLayout, setUploadedSvgLayout] = useState<EmbeddedEventSeatmap | null>(() =>
    options.seatmap && embedDraft && embedDraft.venue === 'custom-svg' ? embedDraft : null,
  );
  const [svgError, setSvgError] = useState<string | null>(null);
  const [studioProjects, setStudioProjects] = useState<LocalSeatmapProject[]>(() =>
    isOpen ? listLocalProjects() : [],
  );

  useEffect(() => {
    if (isOpen) {
      setStudioProjects(listLocalProjects());
    }
  }, [isOpen, formTab]);

  const templateEmbeddedLayout = useMemo(
    () =>
      buildEmbeddedSeatmapFromPreset(
        selectedVenueTemplate,
        templateStageStyle,
        templateCourtSeating,
      ),
    [selectedVenueTemplate, templateStageStyle, templateCourtSeating],
  );

  const quickBuilderEmbeddedLayout = useMemo(
    () => buildEmbeddedSeatmapFromQuickBuilder(state.seatmap, state.eventName),
    [state.seatmap, state.eventName],
  );

  const activeEmbeddedSeatmap = useMemo<EmbeddedEventSeatmap | null>(() => {
    if (!state.toggles.withSeatingPlan || seatmapMode === 'none') return null;
    if (seatmapMode === 'svg') return uploadedSvgLayout;
    if (seatmapMode === 'template') return templateEmbeddedLayout;
    if (seatmapMode === 'builder') return quickBuilderEmbeddedLayout;
    return null;
  }, [
    seatmapMode,
    state.toggles.withSeatingPlan,
    templateEmbeddedLayout,
    quickBuilderEmbeddedLayout,
    uploadedSvgLayout,
  ]);

  const selectSeatmapMode = (nextMode: SeatmapMode) => {
    setSeatmapMode(nextMode);
    if (nextMode === 'none') {
      setState((prev) => ({
        ...prev,
        toggles: { ...prev.toggles, withSeatingPlan: false },
      }));
      return;
    }
    setState((prev) => ({
      ...prev,
      toggles: { ...prev.toggles, withSeatingPlan: true },
    }));
    setPreviewTab('seatmap');
  };

  const applyZonesToTicketTiers = (layout: EmbeddedEventSeatmap) => {
    const synced = buildTierSummaryFromZones(layout.zones);
    if (synced.length === 0) {
      toast.error(
        isId
          ? 'Layout ini belum memiliki zona berkapasitas tiket.'
          : 'This layout has no ticketed capacity zones yet.',
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      categories: synced.map((t, idx) => ({
        id: `map-${t.tier}-${idx + 1}`,
        name: t.name,
        quantity: t.quota,
        price: t.price,
        description: `Zone ticket tier synced from ${layout.name}.`,
        hashtag: '#Seated',
        sellingStart: prev.regStartDate,
        sellingEnd: prev.regEndDate,
        dynamicPrice: false,
        point: false,
        bundling: false,
        showQuota: true,
        multipleRedeem: false,
        addon: false,
        priceMode: 'regular',
        ots: false,
        multiTap: false,
      })),
    }));
    setActiveCategoryIdx(0);
    toast.success(
      isId
        ? `${synced.length} tier tiket & ${layout.totalCapacity.toLocaleString('id-ID')} kuota disinkronkan.`
        : `Synced ${synced.length} ticket tiers & ${layout.totalCapacity.toLocaleString('en-US')} capacity.`,
    );
  };

  const handleSvgFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setSvgError(null);
    try {
      const rawText = await file.text();
      const { zones, detectedStageStyle } = parseSvgToZones(rawText);
      if (zones.length === 0) {
        setSvgError(
          isId
            ? 'SVG tidak memiliki elemen zona yang dikenali (<rect>, <polygon>, <path>, atau <circle>). Desain di Menu Seatmap lalu export SVG agar langsung terbaca.'
            : 'No valid zone shapes (<rect>, <polygon>, <path>, or <circle>) detected in SVG. Design in the Seatmap menu and export SVG for guaranteed compatibility.',
        );
        return;
      }
      const totalCapacity = zones.reduce((sum, z) => sum + (z.isUtility ? 0 : z.capacity), 0);
      const nextLayout: EmbeddedEventSeatmap = {
        id: `svg-${Date.now().toString(36)}`,
        name: file.name.replace(/\.svg$/i, '') || 'Custom SVG Seatmap',
        venue: 'custom-svg',
        stageStyle: detectedStageStyle ?? 'standard',
        zones,
        totalCapacity,
        updatedAt: Date.now(),
      };
      setUploadedSvgLayout(nextLayout);
      setSeatmapMode('svg');
      setState((prev) => ({
        ...prev,
        toggles: { ...prev.toggles, withSeatingPlan: true },
      }));
      setPreviewTab('seatmap');
      toast.success(
        isId
          ? `Layout SVG dimuat (${zones.length} zona, ${totalCapacity.toLocaleString('id-ID')} kursi).`
          : `SVG layout loaded (${zones.length} zones, ${totalCapacity.toLocaleString('en-US')} seats).`,
      );
    } catch {
      setSvgError(
        isId ? 'Gagal membaca file SVG. Pastikan format file valid.' : 'Failed to read SVG file.',
      );
    }
  };

  const handleImportStudioProject = (project: LocalSeatmapProject) => {
    const totalCapacity = project.zones.reduce((sum, z) => sum + (z.isUtility ? 0 : z.capacity), 0);
    const nextLayout: EmbeddedEventSeatmap = {
      id: project.id,
      name: project.name,
      venue: project.venue,
      stageStyle: project.stageStyle,
      zones: project.zones,
      propItems: project.propItems,
      totalCapacity,
      updatedAt: project.updatedAt,
    };
    setUploadedSvgLayout(nextLayout);
    setSeatmapMode('svg');
    setState((prev) => ({
      ...prev,
      toggles: { ...prev.toggles, withSeatingPlan: true },
    }));
    setPreviewTab('seatmap');
    toast.success(
      isId
        ? `Proyek "${project.name}" berhasil di-import (${totalCapacity.toLocaleString('id-ID')} kursi).`
        : `Imported "${project.name}" (${totalCapacity.toLocaleString('en-US')} seats).`,
    );
  };

  // Persist simulator studio draft offline automatically
  useEffect(() => {
    if (!isOpen || setupMode !== 'ticketing' || upgradingEvent) return;
    try {
      window.localStorage.setItem(SIM_DRAFT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [isOpen, setupMode, state, upgradingEvent]);

  const updateState = <K extends keyof SimulatorState>(key: K, value: SimulatorState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const updateToggle = (key: keyof SimulatorToggles, value: boolean) => {
    setState((prev) => ({ ...prev, toggles: { ...prev.toggles, [key]: value } }));
    if (key === 'withSeatingPlan') {
      if (value) {
        if (seatmapMode === 'none') setSeatmapMode('builder');
        setPreviewTab('seatmap');
        toast.success(
          isId ? 'Seatmap aktif di panel preview!' : 'Seatmap activated in preview!',
        );
      } else {
        setSeatmapMode('none');
      }
    }
  };

  const switchFormTab = (tab: FormTab) => {
    setFormTab(tab);
    if (tab === 'tickets') setPreviewTab('ticket');
    else if (tab === 'seatmap') {
      setPreviewTab('seatmap');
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

  const toggleFormField = (target: 'patronFields' | 'attendeeFields', field: string) => {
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

  const addCustomFormField = (target: 'patronFields' | 'attendeeFields') => {
    const raw = customFieldDraft[target].trim();
    if (!raw) return;
    const normalizedLower = raw.toLowerCase();
    const existingPreset = REGISTRATION_FIELD_OPTIONS.find(
      (f) => f.toLowerCase() === normalizedLower,
    );
    const label = existingPreset ?? raw;

    setState((prev) => {
      const current = prev[target];
      if (current.some((f) => f.toLowerCase() === label.toLowerCase())) {
        toast.info(isId ? `"${label}" sudah ada di daftar.` : `"${label}" is already active.`);
        return prev;
      }
      return {
        ...prev,
        [target]: [...current, label],
      };
    });
    setCustomFieldDraft((prev) => ({ ...prev, [target]: '' }));
    toast.success(
      isId ? `Field "${label}" ditambahkan.` : `Added custom field "${label}".`,
    );
  };

  const handleResetStudio = () => {
    setState(DEFAULT_SIMULATOR_STATE);
    setClientName(currentOrg?.clientName || '');
    setPicName(currentOrg?.picName || '');
    setEmail(currentOrg?.email || '');
    setPicWhatsapp(currentOrg?.picWhatsapp || '');
    setSelectedAddons([]);
    setSeatmapMode('none');
    setActiveCategoryIdx(0);
    setFormTab('info');
    setPreviewTab('landing');
    setCustomHexDraft('#F59E0B');
    try {
      window.localStorage.removeItem(SIM_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    toast.success(isId ? 'Seluruh form event berhasil dikosongkan.' : 'Event form cleared.');
  };

  const totalQuota = useMemo(() => {
    if (upgradingEvent) {
      return Math.max(
        1,
        upgradingEvent.tickets.reduce((sum, t) => sum + t.quota, 0) || 500,
      );
    }
    return setupMode === 'standalone'
      ? 500
      : state.categories.reduce((sum, c) => sum + Math.max(0, c.quantity), 0);
  }, [setupMode, state.categories, upgradingEvent]);

  const isSportsCategory =
    (upgradingEvent?.category ?? state.category) === 'Arena & Sports';

  const effectiveAddonsForBilling = useMemo(
    () =>
      selectedAddons.filter(
        (id) =>
          !upgradingEvent?.activatedAddons?.includes(id) &&
          (isSportsCategory || id !== 'racePackCollection'),
      ),
    [selectedAddons, upgradingEvent, isSportsCategory],
  );

  const addonTotal = useMemo(
    () => calculateAddonBundleTotal(effectiveAddonsForBilling, totalQuota, addonsById, addonQuantities),
    [addonsById, addonQuantities, effectiveAddonsForBilling, totalQuota],
  );

  const effectiveBillingMode: 'revenue_deduction' | 'upfront' =
    setupMode === 'standalone' ? 'upfront' : addonBillingMode;

  const totalDueNow =
    addonTotal > 0 && effectiveBillingMode === 'upfront' ? addonTotal : 0;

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

  const runProvisionToSuccess = (order: PackageOrderRecord) => {
    setProvisioning(true);
    window.setTimeout(() => {
      const result = provisionPackageOrder(order.id);
      setProvisioning(false);
      if (!result) {
        toast.error(isId ? 'Gagal mengaktifkan event.' : 'Failed to activate event.');
        return;
      }
      window.dispatchEvent(new CustomEvent('tixfly-provisioned'));
      setSuccessReceipt({
        orderId: result.order.id,
        eventTitle: result.event.title,
        eventSlug: result.event.slug,
        totalQuota:
          result.event.tickets.reduce((sum, t) => sum + t.quota, 0) || totalQuota,
        addonsCount: result.event.activatedAddons?.length ?? 0,
        addonTotal: order.addonTotal,
        totalDuePaid: order.totalDueNow,
        billingMode: order.addonBillingMode ?? effectiveBillingMode,
        setupMode: order.setupMode,
        isUpgrade: Boolean(upgradingEvent),
      });
      setStage('success');
      triggerTixFlyConfetti({ originY: 0.42, count: 82 });
    }, 480);
  };

  const handleSubmit = () => {
    const resolvedTitle = upgradingEvent
      ? upgradingEvent.title
      : setupMode === 'standalone'
        ? standaloneTitle.trim() || 'TixFly Operational Suite 2027'
        : state.eventName.trim();

    if (!upgradingEvent && setupMode === 'ticketing' && !resolvedTitle) {
      setFormTab('info');
      toast.error(isId ? 'Isi nama event terlebih dahulu.' : 'Please enter an event name.');
      return;
    }

    if (!upgradingEvent && (!clientName.trim() || !email.trim())) {
      if (setupMode === 'ticketing') setFormTab('info');
      toast.error(
        isId
          ? 'Lengkapi Nama EO/Brand dan Email Organizer terlebih dahulu.'
          : 'Please complete Organization Name and Email.',
      );
      return;
    }

    if (upgradingEvent && effectiveAddonsForBilling.length === 0) {
      toast.error(
        isId
          ? 'Pilih minimal 1 modul baru untuk ditambahkan.'
          : 'Select at least 1 new module to add.',
      );
      return;
    }

    if (setupMode === 'standalone' && effectiveAddonsForBilling.length === 0 && !upgradingEvent) {
      toast.error(
        isId
          ? 'Pilih minimal 1 modul add-on untuk mode standalone.'
          : 'Select at least 1 add-on module for standalone mode.',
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
      eventTitle: resolvedTitle,
      category: state.category,
      format:
        setupMode === 'ticketing'
          ? (state.eventType.toLowerCase() as PackageOrderRecord['format'])
          : 'offline',
      venue: (state.location || 'Main Venue').trim(),
      city: (state.city || 'Jakarta').trim(),
      startDate: setupMode === 'standalone' ? standaloneDate : state.eventSchedule.startDate,
      endDate: setupMode === 'standalone' ? standaloneDate : state.eventSchedule.endDate,
      tiers: state.categories.map((c) => ({
        id: c.id,
        name: c.name.trim() || 'General Admission',
        price: Math.max(0, c.price),
        quota: Math.max(1, c.quantity),
      })),
      feeResponsibility: state.toggles.chargePlatformFeeToCustomer ? 'buyer' : 'creator',
      selectedAddons: effectiveAddonsForBilling,
      addonQuantities,
      paymentChannels: DEFAULT_SELECTED_PAYMENT_IDS,
      paymentMethod,
      addonTotal,
      addonBillingMode: effectiveBillingMode,
      totalDueNow,
      coverImage: state.banner || state.thumbnail,
      customSlug: state.slug || slugify(resolvedTitle),
      description: state.description,
      terms: state.terms
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      displayTime: formatTimeRangeLabel(
        state.eventSchedule.startTime,
        state.eventSchedule.endTime,
        state.eventSchedule.timezone,
      ),
      posterTheme: state.landingTheme === 'lime' ? 'lime' : 'purple',
      highlights: [
        seatmapMode === 'none' || !state.toggles.withSeatingPlan
          ? 'General Admission · Fast QR Gate Validation'
          : activeEmbeddedSeatmap
            ? `${activeEmbeddedSeatmap.totalCapacity.toLocaleString('id-ID')} Seated Layout (${activeEmbeddedSeatmap.name})`
            : `${getSeatmapTotalSeats(state.seatmap)} Custom Seated Layout`,
        state.toggles.sendTicketWa ? 'WhatsApp & Email E-Ticket' : 'Instant Email E-Ticket',
        state.toggles.refundableEvent ? 'Refundable Policy Enabled' : 'Transparent Tiered Platform Fee',
      ],
      schedule: [
        { time: state.openGateTime, title: 'Open Gate & QR Check-in', stage: state.location || 'Main Gate' },
        { time: state.eventSchedule.startTime, title: 'Event Starts', stage: state.location || 'Main Stage' },
        { time: state.closeGateTime, title: 'Close Gate' },
      ],
      seatmapLayout: activeEmbeddedSeatmap,
    });

    if (totalDueNow <= 0) {
      runProvisionToSuccess(order);
      return;
    }

    setPendingOrder(order);
    setStage('payment');
  };

  const handleGoDashboard = () => {
    onClose();
    navigate('/organizer?provisioned=1');
  };

  const handleGoEventPage = () => {
    if (!successReceipt) return;
    onClose();
    navigate(`/events/${successReceipt.eventSlug}`);
  };

  const handleGoMarketplace = () => {
    onClose();
    navigate('/events');
  };

  const activeCategory =
    state.categories[Math.min(activeCategoryIdx, state.categories.length - 1)] ??
    state.categories[0];

  const isFullStudio =
    stage === 'configure' && setupMode === 'ticketing' && !upgradingEvent;

  const formTabs: Array<{ id: FormTab; label: string; icon: typeof Palette; badge?: number }> = [
    { id: 'info', label: 'Info', icon: Palette },
    { id: 'schedule', label: isId ? 'Jadwal' : 'Schedule', icon: CalendarClock },
    { id: 'tickets', label: isId ? 'Tiket' : 'Tickets', icon: Ticket },
    { id: 'delivery', label: isId ? 'Opsi' : 'Delivery', icon: Sliders },
    { id: 'seatmap', label: 'Seatmap', icon: Armchair },
    {
      id: 'addons',
      label: 'Add-On',
      icon: Layers,
      badge: effectiveAddonsForBilling.length > 0 ? effectiveAddonsForBilling.length : undefined,
    },
  ];

  const previewTabs: Array<{ id: PreviewTab; label: string; icon: typeof Globe }> = [
    { id: 'landing', label: 'Landing Page', icon: Globe },
    { id: 'ticket', label: isId ? 'Tiket & Gelang' : 'Ticket & Pass', icon: Ticket },
    { id: 'seatmap', label: 'Seatmap', icon: Armchair },
  ];

  const renderAddonsAndBilling = () => (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand dark:text-lime">
            {upgradingEvent
              ? isId
                ? 'Pilih Modul Tambahan'
                : 'Select Additional Modules'
              : isId
                ? 'Modul Add-On (Opsional)'
                : 'Add-On Modules (Optional)'}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {isId
              ? 'Aktifkan langsung saat event launch — bayar di awal atau potong otomatis dari hasil penjualan tiket.'
              : 'Unlock at launch — pay upfront or deduct automatically from ticket sales revenue.'}
          </p>
        </div>
        {effectiveAddonsForBilling.length > 0 && (
          <span className="shrink-0 rounded-full bg-soft-purple px-2.5 py-1 text-[11px] font-bold text-brand dark:text-lime">
            {effectiveAddonsForBilling.length} {isId ? 'dipilih' : 'selected'}
          </span>
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {cms.addons
          .filter((addon) => isSportsCategory || addon.id !== 'racePackCollection')
          .map((addon, addonIdx) => {
          const alreadyOwned = Boolean(upgradingEvent?.activatedAddons?.includes(addon.id));
          const selected = alreadyOwned || selectedAddons.includes(addon.id);
          const isPerPerson = addon.model === 'fixed_per_person';
          const unitQty = getAddonUnitQuantity(addon, totalQuota, addonQuantities);
          const computedPrice = calculateAddonLineCost(addon, totalQuota, addonQuantities);
          const minQty = addon.minQuantity ?? 1;
          const maxQty = addon.maxQuantity ?? 250;

          return (
            <motion.div
              key={addon.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.3,
                delay: Math.min(addonIdx * 0.035, 0.28),
                ease: [0.16, 1, 0.3, 1],
              }}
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
              className={`flex flex-col items-start rounded-2xl border p-3 text-left transition-colors ${
                selected
                  ? 'border-brand bg-brand/8'
                  : 'border-border bg-surface2/50 hover:border-brand/50'
              } ${alreadyOwned ? 'cursor-default opacity-60' : 'cursor-pointer'}`}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="text-xs font-extrabold text-ink">{addon.name}</span>
                <span
                  className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? 'border-brand bg-brand text-white'
                      : 'border-border bg-surface'
                  }`}
                >
                  {selected && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] text-muted">{addon.description}</p>
              <p className="mt-1.5 text-[11px] font-extrabold text-brand tabular-nums dark:text-lime">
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
                    {isId ? 'Jumlah Man Power:' : 'Crew Headcount:'}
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
            </motion.div>
          );
        })}
      </div>

      {/* Add-on Billing Option: Potong dari Revenue vs Bayar di Awal */}
      {addonTotal > 0 && (
        <div className="border-t border-border pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">
            <WalletCards className="h-3.5 w-3.5 text-brand dark:text-lime" aria-hidden="true" />
            <span>{isId ? 'Cara Bayar Add-On' : 'Add-On Settlement Option'}</span>
          </p>

          {setupMode === 'standalone' ? (
            <p className="rounded-xl border border-border bg-surface2/60 px-3.5 py-2.5 text-[11px] text-muted">
              {isId
                ? 'Mode Standalone tidak menjual tiket, jadi biaya modul dibayar di awal saat aktivasi.'
                : 'Standalone mode has no ticket sales, so add-on modules are settled upfront.'}
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setAddonBillingMode('revenue_deduction')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                  addonBillingMode === 'revenue_deduction'
                    ? 'border-brand bg-brand/10'
                    : 'border-border bg-surface2/45 hover:border-brand/40'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-ink">
                    {isId ? 'Potong dari Revenue' : 'Deduct from Revenue'}
                  </span>
                  <span className="text-[11px] font-extrabold text-emerald-600 dark:text-lime">
                    Rp0 di awal
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted">
                  {isId
                    ? 'Tidak perlu bayar duluan — otomatis dipotong dari hasil penjualan tiket.'
                    : 'Zero upfront cost — automatically deducted from ticket revenue.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAddonBillingMode('upfront')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                  addonBillingMode === 'upfront'
                    ? 'border-brand bg-brand/10'
                    : 'border-border bg-surface2/45 hover:border-brand/40'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-ink">
                    {isId ? 'Bayar di Awal' : 'Pay Upfront'}
                  </span>
                  <span className="text-[11px] font-bold text-ink tabular-nums">
                    {formatIDR(addonTotal)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-muted">
                  {isId
                    ? 'Lunasi sekarang via QRIS, Virtual Account, atau E-Wallet.'
                    : 'Settle upfront via QRIS, Virtual Account, or E-Wallet.'}
                </p>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tixfly-create-event-modal-title"
          className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5"
        >
          {/* Blurred Glass Backdrop (strictly non-dismissible: only close button works) */}
          <motion.div
            aria-hidden="true"
            initial={{ backgroundColor: 'rgba(0, 0, 0, 0)', backdropFilter: 'blur(0px)' }}
            animate={{ backgroundColor: 'rgba(8, 6, 20, 0.64)', backdropFilter: 'blur(14px)' }}
            exit={{ backgroundColor: 'rgba(0, 0, 0, 0)', backdropFilter: 'blur(0px)' }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          />

          {/* Modal Frame (fixed size during configure stage regardless of active tab) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 flex w-full flex-col overflow-hidden rounded-[28px] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.6)] transition-[max-width,height] duration-300 ${
              stage === 'success'
                ? 'max-h-[92vh] max-w-[520px] border border-white/20 bg-gradient-to-br from-[#171236] via-[#3E1E94] to-[#6043E8] text-white'
                : stage === 'payment'
                  ? 'max-h-[92vh] max-w-[560px] border border-border bg-surface text-ink'
                  : 'h-[min(88vh,800px)] max-w-[1340px] border border-border bg-surface text-ink'
            }`}
          >
            <AnimatePresence mode="wait">
              {stage === 'success' && successReceipt ? (
                /* PURPLE GRADIENT SUCCESS POPUP WITH MOTION CHECKMARK */
                <motion.div
                  key="success-screen"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="relative flex-1 overflow-y-auto px-8 py-11 text-center sm:px-10 sm:py-12"
                >
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close popup"
                    className="absolute right-5 top-5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-lime/20 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 right-4 h-52 w-52 rounded-full bg-[#9E87FF]/25 blur-3xl"
                  />

                  <div className="relative z-10">
                    <MotionCheckmarkIllustration />

                    <motion.h2
                      id="tixfly-create-event-modal-title"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.25 }}
                      className="mt-6 text-2xl font-extrabold tracking-tight text-white sm:text-[1.85rem] [text-wrap:balance]"
                    >
                      {successReceipt.isUpgrade
                        ? isId
                          ? 'Modul kamu udah berhasil diaktifkan!'
                          : 'Your modules are now active!'
                        : isId
                          ? 'Tiket & Microsite berhasil diluncurkan!'
                          : 'Your ticket & microsite are live!'}
                    </motion.h2>

                    <motion.p
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.32 }}
                      className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-white/80"
                    >
                      {isId
                        ? `Event "${successReceipt.eventTitle}" otomatis tayang di TixFly Marketplace dan memiliki microsite sendiri (${successReceipt.setupMode === 'standalone' ? 'mode modul standalone' : `${successReceipt.totalQuota.toLocaleString('id-ID')} kuota tiket`}). ${
                            successReceipt.billingMode === 'revenue_deduction' &&
                            successReceipt.addonTotal > 0
                              ? `Biaya add-on ${formatIDR(successReceipt.addonTotal)} dipotong otomatis dari revenue.`
                              : 'Siap menerima pembeli sekarang.'
                          }`
                        : `"${successReceipt.eventTitle}" is now published on TixFly Marketplace with its own standalone microsite (${successReceipt.setupMode === 'standalone' ? 'standalone modules' : `${successReceipt.totalQuota.toLocaleString('en-US')} ticket quota`}). ${
                            successReceipt.billingMode === 'revenue_deduction' &&
                            successReceipt.addonTotal > 0
                              ? `Add-on fee (${formatIDR(successReceipt.addonTotal)}) is automatically deducted from ticket revenue.`
                              : 'Ready to accept buyers immediately.'
                          }`}
                    </motion.p>

                    {successReceipt.setupMode !== 'standalone' && successReceipt.eventSlug && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.35, delay: 0.35 }}
                        className="mx-auto mt-3.5 inline-flex max-w-full items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-white/90"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0 text-lime" aria-hidden="true" />
                        <span className="truncate">
                          event.tixfly.id/event/{successReceipt.eventSlug}
                        </span>
                      </motion.div>
                    )}

                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.35, delay: 0.38 }}
                      className="mt-3.5 text-xs font-medium text-white/65 tabular-nums"
                    >
                      <span>{successReceipt.orderId}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {successReceipt.addonsCount > 0
                          ? `${successReceipt.addonsCount} ${isId ? 'Modul Aktif' : 'Active Modules'}`
                          : 'Core Ticketing'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-semibold text-lime">
                        {successReceipt.billingMode === 'revenue_deduction' &&
                        successReceipt.addonTotal > 0
                          ? isId
                            ? 'Potong dari Revenue (Rp0 di awal)'
                            : 'Revenue Deduction (Rp0 upfront)'
                          : successReceipt.totalDuePaid === 0
                            ? 'Rp0'
                            : formatIDR(successReceipt.totalDuePaid)}
                      </span>
                    </motion.p>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: 0.42 }}
                      className="mt-6 flex flex-wrap justify-center gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={handleGoDashboard}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-extrabold text-black shadow-lg transition-transform hover:scale-[1.02]"
                      >
                        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Buka Dashboard' : 'Open Dashboard'}</span>
                      </button>

                      {successReceipt.setupMode !== 'standalone' && (
                        <>
                          <button
                            type="button"
                            onClick={handleGoEventPage}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/12 px-5 text-sm font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            <span>{isId ? 'Buka Microsite' : 'Open Microsite'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleGoMarketplace}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-sm font-bold text-white/90 backdrop-blur-sm transition-colors hover:bg-white/15"
                          >
                            <Store className="h-4 w-4" aria-hidden="true" />
                            <span>Marketplace</span>
                          </button>
                        </>
                      )}
                    </motion.div>
                  </div>
                </motion.div>
              ) : stage === 'payment' && pendingOrder ? (
                /* UPFRONT PAYMENT CONFIRMATION SCREEN */
                <motion.div
                  key="payment-screen"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.22 }}
                  className="flex-1 overflow-y-auto p-6 sm:px-8 sm:py-7"
                >
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStage('configure')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-brand dark:hover:text-lime"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Kembali Ubah Setup' : 'Back to Setup'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close popup"
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface2 text-muted transition-colors hover:border-brand hover:text-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <h2
                    id="tixfly-create-event-modal-title"
                    className="mt-3 text-xl font-extrabold tracking-tight text-ink"
                  >
                    {isId ? 'Selesaikan Pembayaran Add-On' : 'Complete Add-On Payment'}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {pendingOrder.eventTitle} · {pendingOrder.id}
                  </p>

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
                          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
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

                  <div className="mt-4 rounded-[18px] border border-border bg-surface2/55 p-5 text-center">
                    {paymentMethod === 'qris' ? (
                      <div className="flex flex-col items-center">
                        <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/10">
                          <QrCode className="h-24 w-24 text-[#111]" strokeWidth={1.6} aria-hidden="true" />
                        </div>
                        <p className="mt-2.5 text-xs font-bold text-ink">
                          QRIS TixFly · {formatIDR(pendingOrder.totalDueNow)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          {isId
                            ? 'Klik tombol konfirmasi di bawah untuk langsung mengaktifkan event & modul.'
                            : 'Click confirm below to activate your event & modules immediately.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        <p className="font-bold text-ink">
                          {paymentMethod === 'va'
                            ? 'BCA / Mandiri Virtual Account · 8801 9920 4412 001'
                            : paymentMethod === 'ewallet'
                              ? 'GoPay / OVO / DANA Instant Checkout'
                              : 'Visa / Mastercard Corporate Settlement'}
                        </p>
                        <p className="font-bold text-brand tabular-nums dark:text-lime">
                          {formatIDR(pendingOrder.totalDueNow)}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <HoldToConfirmButton
                      label={isId ? 'Bayar & Aktifkan Sekarang' : 'Pay & Activate Now'}
                      loadingLabel={isId ? 'Mengaktifkan...' : 'Activating...'}
                      holdHint={isId ? 'Tahan untuk bayar & aktifkan' : 'Hold to pay & activate'}
                      loading={provisioning}
                      onConfirm={() => runProvisionToSuccess(pendingOrder)}
                      variant="brand"
                      size="lg"
                      fullWidth
                      className="flex-1"
                      icon={<ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    />
                  </div>
                </motion.div>
              ) : (
                /* CONFIGURE POPUP STUDIO VIEW */
                <motion.div
                  key="configure-screen"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                  {/* Pinned Non-Scrolling Popup Header */}
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-6 py-4 sm:px-8">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                        {upgradingEvent
                          ? isId
                            ? 'Upgrade Modul Event'
                            : 'Event Module Upgrade'
                          : isId
                            ? 'Studio Buat Event & Live Preview'
                            : 'Live Event & Ticket Builder Studio'}
                      </p>
                      <h2
                        id="tixfly-create-event-modal-title"
                        className="mt-0.5 text-lg font-extrabold tracking-tight text-ink sm:text-xl"
                      >
                        {upgradingEvent
                          ? isId
                            ? `Tambah Modul: ${upgradingEvent.title}`
                            : `Add Modules: ${upgradingEvent.title}`
                          : isId
                            ? 'Buat Event Baru'
                            : 'Create New Event'}
                      </h2>
                    </div>

                    <div className="ml-auto flex shrink-0 items-center gap-2.5">
                      {!upgradingEvent && setupMode === 'ticketing' && (
                        <HoldToConfirmButton
                          label={isId ? 'Kosongkan Form' : 'Clear Form'}
                          holdHint={isId ? 'Tahan untuk kosongkan form' : 'Hold to clear form'}
                          variant="danger"
                          size="sm"
                          hintPosition="bottom"
                          title={isId ? 'Kosongkan seluruh form' : 'Clear entire form'}
                          icon={<RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          onConfirm={handleResetStudio}
                        />
                      )}

                      {!upgradingEvent && (
                        <div className="inline-flex h-9 items-center rounded-full border border-border bg-surface2 p-1 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setSetupMode('ticketing')}
                            className={`relative inline-flex h-7 items-center rounded-full px-3 transition-colors ${
                              setupMode === 'ticketing'
                                ? 'text-white'
                                : 'text-muted hover:text-ink'
                            }`}
                          >
                            {setupMode === 'ticketing' && (
                              <motion.span
                                layoutId="create-event-setup-mode-pill"
                                transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                className="absolute inset-0 rounded-full bg-brand shadow-xs"
                              />
                            )}
                            <span className="relative z-10">Ticketing + Modul</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSetupMode('standalone');
                              if (selectedAddons.length === 0) {
                                setSelectedAddons(['posSystem']);
                              }
                            }}
                            className={`relative inline-flex h-7 items-center rounded-full px-3 transition-colors ${
                              setupMode === 'standalone'
                                ? 'text-white'
                                : 'text-muted hover:text-ink'
                            }`}
                          >
                            {setupMode === 'standalone' && (
                              <motion.span
                                layoutId="create-event-setup-mode-pill"
                                transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                className="absolute inset-0 rounded-full bg-brand shadow-xs"
                              />
                            )}
                            <span className="relative z-10">Modul Saja</span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close popup"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface2 text-muted transition-colors hover:border-brand hover:text-ink"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* STUDIO BODY */}
                  <AnimatePresence mode="wait">
                    {isFullStudio ? (
                      <motion.div
                        key="full-studio"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                        className="flex min-h-0 flex-1 flex-col overflow-hidden"
                      >
                      {/* Mobile Form / Preview Toggle */}
                      <div className="shrink-0 border-b border-border bg-surface px-6 py-2.5 lg:hidden">
                        <div className="flex rounded-full border border-border bg-surface2/80 p-1">
                          <button
                            type="button"
                            onClick={() => setMobilePane('form')}
                            className={`flex-1 rounded-full py-1.5 text-xs font-bold transition-all ${
                              mobilePane === 'form' ? 'bg-brand text-white' : 'text-muted'
                            }`}
                          >
                            Form Setup
                          </button>
                          <button
                            type="button"
                            onClick={() => setMobilePane('preview')}
                            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-bold transition-all ${
                              mobilePane === 'preview' ? 'bg-brand text-white' : 'text-muted'
                            }`}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Live Preview</span>
                          </button>
                        </div>
                      </div>

                      {/* Split-Screen Studio Columns */}
                      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[0.94fr_1.06fr]">
                        {/* ---------- LEFT PANEL: SIMULATOR STUDIO FORM ---------- */}
                        <div
                          className={`${
                            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
                          } min-h-0 flex-col overflow-y-auto px-6 py-5 sm:px-8 lg:border-r lg:border-border`}
                        >
                          {options.seatmap && embedDraft && (
                            <div className="mb-4 flex shrink-0 items-center gap-3 rounded-[16px] border border-brand/30 bg-soft-purple/45 px-4 py-3 text-xs">
                              <LayoutGrid
                                className="h-4 w-4 shrink-0 text-brand dark:text-lime"
                                aria-hidden="true"
                              />
                              <span className="font-semibold text-ink">
                                Seatmap &ldquo;{embedDraft.name}&rdquo; (
                                {embedDraft.totalCapacity.toLocaleString('id-ID')} kursi) otomatis
                                terpasang.
                              </span>
                            </div>
                          )}

                          {/* Single-Line Section Pills (shrink-0 prevents vertical clipping when panel scrolls) */}
                          <div className="mb-4 flex min-h-[42px] shrink-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-border bg-surface2/75 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {formTabs.map((tab) => {
                              const Icon = tab.icon;
                              const active = formTab === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  type="button"
                                  onClick={() => switchFormTab(tab.id)}
                                  className={`relative inline-flex h-8 shrink-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-[11px] font-bold transition-colors ${
                                    active
                                      ? 'text-white'
                                      : 'text-ink/80 hover:bg-surface hover:text-brand'
                                  }`}
                                >
                                  {active && (
                                    <motion.span
                                      layoutId="studio-form-tab-pill"
                                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                                    />
                                  )}
                                  <Icon className="relative z-10 h-3 w-3 shrink-0" aria-hidden="true" />
                                  <span className="relative z-10">{tab.label}</span>
                                  {tab.badge !== undefined && (
                                    <span
                                      className={`relative z-10 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${
                                        active
                                          ? 'bg-lime text-black'
                                          : 'bg-brand/15 text-brand dark:text-lime'
                                      }`}
                                    >
                                      {tab.badge}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {/* Active Form Tab Content */}
                          <div className="space-y-4">
                            <AnimatePresence mode="wait">
                              {/* TAB 1: INFO & THEME */}
                              {formTab === 'info' && (
                                <motion.div
                                  key="tab-info"
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 10 }}
                                  transition={{ duration: 0.16 }}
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
                                                ? 'scale-[1.03] border-ink bg-surface text-ink shadow-xs'
                                                : 'border-border bg-surface2/60 text-muted hover:text-ink'
                                            }`}
                                          >
                                            <span
                                              style={{ backgroundColor: t.accent }}
                                              className="h-2.5 w-2.5 rounded-full"
                                            />
                                            <span>{t.label}</span>
                                          </button>
                                        );
                                      })}

                                      {/* Custom Color Pill */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const normalized = normalizeHexColor(
                                            state.customAccentColor,
                                            '#F59E0B',
                                          );
                                          setCustomHexDraft(normalized);
                                          setState((prev) => ({
                                            ...prev,
                                            landingTheme: 'custom',
                                            customAccentColor: normalized,
                                          }));
                                        }}
                                        className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[11px] font-bold transition-all ${
                                          state.landingTheme === 'custom'
                                            ? 'scale-[1.03] border-ink bg-surface text-ink shadow-xs'
                                            : 'border-border bg-surface2/60 text-muted hover:text-ink'
                                        }`}
                                      >
                                        <span
                                          className={`h-2.5 w-2.5 rounded-full ${
                                            state.landingTheme === 'custom'
                                              ? ''
                                              : 'bg-[conic-gradient(from_0deg,#FF5A79,#F59E0B,#C6FF34,#22D3EE,#6043E8,#FF5A79)]'
                                          }`}
                                          style={
                                            state.landingTheme === 'custom'
                                              ? {
                                                  backgroundColor: normalizeHexColor(
                                                    state.customAccentColor,
                                                    '#F59E0B',
                                                  ),
                                                }
                                              : undefined
                                          }
                                        />
                                        <span>{isId ? 'Custom Warna' : 'Custom Color'}</span>
                                      </button>
                                    </div>

                                    {/* Custom Color Picker Panel */}
                                    <AnimatePresence initial={false}>
                                      {state.landingTheme === 'custom' && (
                                        <motion.div
                                          initial={{ opacity: 0, y: -6 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0, y: -6 }}
                                          transition={{ duration: 0.16 }}
                                          className="mt-2.5 flex flex-wrap items-center gap-2.5 rounded-[14px] border border-border bg-surface2/65 p-2.5"
                                        >
                                          <label
                                            title={isId ? 'Pilih warna bebas' : 'Pick any custom color'}
                                            className="relative inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface pl-1.5 pr-3 text-[11px] font-bold text-ink transition-colors hover:border-brand"
                                          >
                                            <span
                                              className="h-5 w-5 rounded-full border border-white/25 shadow-xs"
                                              style={{
                                                backgroundColor: normalizeHexColor(
                                                  state.customAccentColor,
                                                  '#F59E0B',
                                                ),
                                              }}
                                            />
                                            <span>{isId ? 'Pilih Warna' : 'Pick Color'}</span>
                                            <input
                                              type="color"
                                              aria-label={isId ? 'Pilih warna tema custom' : 'Pick custom theme color'}
                                              value={normalizeHexColor(
                                                state.customAccentColor,
                                                '#F59E0B',
                                              )}
                                              onChange={(e) => {
                                                const nextHex = e.target.value.toUpperCase();
                                                setCustomHexDraft(nextHex);
                                                updateState('customAccentColor', nextHex);
                                              }}
                                              className="sr-only"
                                            />
                                          </label>

                                          <input
                                            type="text"
                                            value={customHexDraft}
                                            maxLength={7}
                                            aria-label="Hex color code"
                                            placeholder="#F59E0B"
                                            onChange={(e) => {
                                              const raw = e.target.value.toUpperCase();
                                              setCustomHexDraft(raw);
                                              const cleaned = raw.trim().replace(/^#/, '');
                                              if (/^[0-9A-F]{3}$|^[0-9A-F]{6}$/.test(cleaned)) {
                                                updateState(
                                                  'customAccentColor',
                                                  normalizeHexColor(raw),
                                                );
                                              }
                                            }}
                                            onBlur={() => {
                                              const normalized = normalizeHexColor(
                                                customHexDraft,
                                                state.customAccentColor || '#F59E0B',
                                              );
                                              setCustomHexDraft(normalized);
                                              updateState('customAccentColor', normalized);
                                            }}
                                            className="h-8 w-[88px] rounded-full border border-border bg-surface px-3 text-center font-mono text-[11px] font-bold uppercase text-ink focus:border-brand focus:outline-none"
                                          />

                                          <div className="ml-auto flex items-center gap-1.5">
                                            {[
                                              '#F59E0B',
                                              '#10B981',
                                              '#EC4899',
                                              '#EF4444',
                                              '#3B82F6',
                                              '#F97316',
                                            ].map((hex) => {
                                              const selected =
                                                normalizeHexColor(state.customAccentColor) === hex;
                                              return (
                                                <button
                                                  key={hex}
                                                  type="button"
                                                  aria-label={`Set custom color ${hex}`}
                                                  onClick={() => {
                                                    setCustomHexDraft(hex);
                                                    updateState('customAccentColor', hex);
                                                  }}
                                                  style={{ backgroundColor: hex }}
                                                  className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                                                    selected
                                                      ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface'
                                                      : 'border border-white/20'
                                                  }`}
                                                />
                                              );
                                            })}
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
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
                                            slug:
                                              prev.slug === slugify(prev.eventName) || !prev.slug
                                                ? slugify(val)
                                                : prev.slug,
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
                                        onChange={(cat) =>
                                          updateState('category', cat as EventCategory)
                                        }
                                        ariaLabel="Category"
                                        variant="surface"
                                        options={INDUSTRIES.map((i) => ({
                                          value: i.name,
                                          label: i.name,
                                        }))}
                                      />
                                    </div>

                                    <div>
                                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                                        Event Type *
                                      </span>
                                      <PillDropdown
                                        value={state.eventType}
                                        onChange={(v) =>
                                          updateState('eventType', v as SimulatorState['eventType'])
                                        }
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

                                  <div className="grid gap-3.5 sm:grid-cols-3">
                                    <label className="block sm:col-span-2">
                                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                                        Location / Venue *
                                      </span>
                                      <input
                                        type="text"
                                        value={state.location}
                                        onChange={(e) => updateState('location', e.target.value)}
                                        placeholder="Where the event location?"
                                        className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3.5 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                                      />
                                    </label>

                                    <label className="block">
                                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                                        {isId ? 'Kota' : 'City'}
                                      </span>
                                      <input
                                        type="text"
                                        value={state.city}
                                        onChange={(e) => updateState('city', e.target.value)}
                                        placeholder="Jakarta"
                                        className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                                      />
                                    </label>
                                  </div>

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

                                  {/* Organizer / Dashboard Binding Info */}
                                  <div className="space-y-3 border-t border-border pt-4">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                                      {isId ? 'Profil Organizer & PIC Dashboard' : 'Organizer & Dashboard PIC'}
                                    </p>
                                    <div className="grid gap-3 sm:grid-cols-2">
                                      <label className="block">
                                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                                          {isId ? 'Nama EO / Brand *' : 'Organization / Brand *'}
                                        </span>
                                        <input
                                          type="text"
                                          value={clientName}
                                          onChange={(e) => setClientName(e.target.value)}
                                          className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                                          Email Dashboard *
                                        </span>
                                        <input
                                          type="email"
                                          value={email}
                                          onChange={(e) => setEmail(e.target.value)}
                                          className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                                          {isId ? 'Nama PIC' : 'PIC Name'}
                                        </span>
                                        <input
                                          type="text"
                                          value={picName}
                                          onChange={(e) => setPicName(e.target.value)}
                                          className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
                                        />
                                      </label>
                                      <label className="block">
                                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                                          WhatsApp PIC
                                        </span>
                                        <input
                                          type="tel"
                                          value={picWhatsapp}
                                          onChange={(e) => setPicWhatsapp(e.target.value)}
                                          className="h-9 w-full rounded-[10px] border border-border bg-surface2/55 px-3 text-xs font-semibold text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
                                        />
                                      </label>
                                    </div>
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
                                  transition={{ duration: 0.16 }}
                                  className="space-y-4"
                                >
                                  <DateTimeRangePicker
                                    value={state.eventSchedule}
                                    onChange={(eventSchedule) =>
                                      updateState('eventSchedule', eventSchedule)
                                    }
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
                                  transition={{ duration: 0.16 }}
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
                                        onChange={(v) =>
                                          updateState(
                                            'ticketType',
                                            v as SimulatorState['ticketType'],
                                          )
                                        }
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
                                        value={state.limitQtyPerTx || ''}
                                        placeholder="4"
                                        onChange={(e) =>
                                          updateState(
                                            'limitQtyPerTx',
                                            Math.max(0, Number(e.target.value) || 0),
                                          )
                                        }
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
                                        value={state.taxPercentage || ''}
                                        placeholder="0"
                                        onChange={(e) =>
                                          updateState(
                                            'taxPercentage',
                                            Math.max(0, Number(e.target.value) || 0),
                                          )
                                        }
                                        className="h-10 w-full rounded-[12px] border border-border bg-surface2/55 px-3 text-sm font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                                      />
                                    </label>
                                    <div>
                                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted">
                                        Service Type
                                      </span>
                                      <PillDropdown
                                        value={state.serviceFeeType}
                                        onChange={(v) =>
                                          updateState('serviceFeeType', v as 'fix' | 'percent')
                                        }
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
                                        value={state.serviceFeeAmount || ''}
                                        placeholder="0"
                                        onChange={(e) =>
                                          updateState(
                                            'serviceFeeAmount',
                                            Math.max(0, Number(e.target.value) || 0),
                                          )
                                        }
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
                                    onChange={(v) =>
                                      updateToggle('chargePlatformFeeToCustomer', v)
                                    }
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
                                        <Plus className="h-3 w-3" aria-hidden="true" />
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
                                          Category #{activeCategoryIdx + 1} ·{' '}
                                          {getUnitFeeMeta(activeCategory.price).label}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => removeCategory(activeCategoryIdx)}
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface text-muted hover:text-red-500"
                                          aria-label="Remove category"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                                            placeholder={
                                              isId ? 'Misal: Early Bird / VIP' : 'e.g. Early Bird / VIP'
                                            }
                                            onChange={(e) =>
                                              updateCategory(activeCategoryIdx, {
                                                name: e.target.value,
                                              })
                                            }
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
                                            value={activeCategory.price || ''}
                                            placeholder="0"
                                            onChange={(e) =>
                                              updateCategory(activeCategoryIdx, {
                                                price: Math.max(0, Number(e.target.value) || 0),
                                              })
                                            }
                                            className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs font-bold text-ink tabular-nums focus:border-brand focus:outline-none"
                                          />
                                        </label>
                                        <label className="block">
                                          <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted">
                                            Quantity
                                          </span>
                                          <input
                                            type="number"
                                            min={0}
                                            value={activeCategory.quantity || ''}
                                            placeholder="0"
                                            onChange={(e) =>
                                              updateCategory(activeCategoryIdx, {
                                                quantity: Math.max(0, Number(e.target.value) || 0),
                                              })
                                            }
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
                                            onChange={(e) =>
                                              updateCategory(activeCategoryIdx, {
                                                hashtag: e.target.value,
                                              })
                                            }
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
                                            onChange={(v) =>
                                              updateCategory(activeCategoryIdx, {
                                                priceMode: v as TicketPriceMode,
                                              })
                                            }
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
                                          onChange={(e) =>
                                            updateCategory(activeCategoryIdx, {
                                              description: e.target.value,
                                            })
                                          }
                                          className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                                        />
                                      </label>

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
                                            onChange={(val) =>
                                              updateCategory(activeCategoryIdx, { [key]: val })
                                            }
                                          />
                                        ))}
                                      </div>

                                      {/* Artwork Uploader per Pass Format (Ticket Stub | Gelang 3D | VIP Lanyard) */}
                                      <div className="space-y-2.5 rounded-[14px] border border-border bg-surface/65 p-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                                            {isId ? 'Artwork Pass & Tiket' : 'Ticket & Pass Artwork'}
                                          </span>
                                          <div className="inline-flex rounded-full border border-border bg-surface2 p-0.5">
                                            {(
                                              [
                                                { id: 'stub', label: 'Ticket Stub' },
                                                { id: 'wristband', label: isId ? 'Gelang 3D' : 'Wristband' },
                                                { id: 'lanyard', label: 'VIP Lanyard' },
                                              ] as const
                                            ).map((fmt) => (
                                              <button
                                                key={fmt.id}
                                                type="button"
                                                onClick={() => {
                                                  setArtworkEditorFormat(fmt.id);
                                                  setTicketFormat(fmt.id);
                                                  setPreviewTab('ticket');
                                                }}
                                                className={`h-6 whitespace-nowrap rounded-full px-2.5 text-[10px] font-bold transition-colors ${
                                                  artworkEditorFormat === fmt.id
                                                    ? 'bg-brand text-white'
                                                    : 'text-muted hover:text-ink'
                                                }`}
                                              >
                                                {fmt.label}
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        {artworkEditorFormat === 'stub' && (
                                          <CmsImageUploadField
                                            label="Upload Artwork Ticket Stub"
                                            value={activeCategory.ticketImage}
                                            onChange={(url) => {
                                              updateCategory(activeCategoryIdx, { ticketImage: url });
                                              setTicketFormat('stub');
                                              setPreviewTab('ticket');
                                            }}
                                            onReset={() =>
                                              updateCategory(activeCategoryIdx, {
                                                ticketImage: undefined,
                                              })
                                            }
                                            resetLabel="Use Default Art"
                                            recommendedSize="600 × 600 px"
                                            recommendedRatio="1:1"
                                            maxSizeMB={1.5}
                                            previewAspect="square"
                                            compact
                                          />
                                        )}

                                        {artworkEditorFormat === 'wristband' && (
                                          <CmsImageUploadField
                                            label={isId ? 'Upload Artwork Gelang 3D (Wristband)' : 'Upload 3D Wristband Artwork'}
                                            value={activeCategory.wristbandImage}
                                            onChange={(url) => {
                                              updateCategory(activeCategoryIdx, { wristbandImage: url });
                                              setTicketFormat('wristband');
                                              setPreviewTab('ticket');
                                            }}
                                            onReset={() =>
                                              updateCategory(activeCategoryIdx, {
                                                wristbandImage: undefined,
                                              })
                                            }
                                            resetLabel="Use Default Art"
                                            recommendedSize="1200 × 256 px / 1:1"
                                            recommendedRatio="Wide / Square"
                                            maxSizeMB={1.5}
                                            previewAspect="banner"
                                            compact
                                          />
                                        )}

                                        {artworkEditorFormat === 'lanyard' && (
                                          <CmsImageUploadField
                                            label={isId ? 'Upload Artwork VIP Lanyard' : 'Upload VIP Lanyard Artwork'}
                                            value={activeCategory.lanyardImage}
                                            onChange={(url) => {
                                              updateCategory(activeCategoryIdx, { lanyardImage: url });
                                              setTicketFormat('lanyard');
                                              setPreviewTab('ticket');
                                            }}
                                            onReset={() =>
                                              updateCategory(activeCategoryIdx, {
                                                lanyardImage: undefined,
                                              })
                                            }
                                            resetLabel="Use Default Art"
                                            recommendedSize="600 × 900 px"
                                            recommendedRatio="2:3"
                                            maxSizeMB={1.5}
                                            previewAspect="illustration"
                                            compact
                                          />
                                        )}
                                      </div>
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
                                  transition={{ duration: 0.16 }}
                                  className="space-y-5"
                                >
                                  <div className="space-y-2.5">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                                      Delivery &amp; Refund Policy
                                    </p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <TogglePill
                                        label="With Unique Phone Number"
                                        checked={state.toggles.withUniquePhone}
                                        onChange={(v) => updateToggle('withUniquePhone', v)}
                                      />
                                      <TogglePill
                                        label="Send Ticket to WhatsApp"
                                        checked={state.toggles.sendTicketWa}
                                        onChange={(v) => updateToggle('sendTicketWa', v)}
                                      />
                                      <TogglePill
                                        label="Charge WA Fee (+Rp500)"
                                        checked={state.toggles.chargeWaFeeToCustomer}
                                        onChange={(v) => updateToggle('chargeWaFeeToCustomer', v)}
                                      />
                                      <TogglePill
                                        label="Send Ticket to Email"
                                        checked={state.toggles.sendTicketEmail}
                                        onChange={(v) => updateToggle('sendTicketEmail', v)}
                                      />
                                      <TogglePill
                                        label="Send Email to Attendee"
                                        checked={state.toggles.sendEmailToAttendee}
                                        onChange={(v) => updateToggle('sendEmailToAttendee', v)}
                                      />
                                      <TogglePill
                                        label="Refundable Event"
                                        checked={state.toggles.refundableEvent}
                                        onChange={(v) => updateToggle('refundableEvent', v)}
                                      />
                                      <TogglePill
                                        label="Refund Fee to Client (Rp5)"
                                        checked={state.toggles.refundFeeChargedToClient}
                                        onChange={(v) => updateToggle('refundFeeChargedToClient', v)}
                                      />
                                      <TogglePill
                                        label="Admin Fee Refundable"
                                        checked={state.toggles.adminFeeRefundable}
                                        onChange={(v) => updateToggle('adminFeeRefundable', v)}
                                      />
                                    </div>
                                  </div>

                                  <div className="space-y-2.5 border-t border-border pt-4">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                                      Operational &amp; Add-on Switches
                                    </p>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <TogglePill
                                        label="With Seating Plan"
                                        checked={state.toggles.withSeatingPlan}
                                        onChange={(v) => updateToggle('withSeatingPlan', v)}
                                      />
                                      <TogglePill
                                        label="Cinema Mode"
                                        checked={state.toggles.cinemaMode}
                                        onChange={(v) => updateToggle('cinemaMode', v)}
                                      />
                                      {isSportsCategory && (
                                        <>
                                          <TogglePill
                                            label="Race Pack Collection (RPC)"
                                            checked={state.toggles.racePackCollection}
                                            onChange={(v) => updateToggle('racePackCollection', v)}
                                          />
                                          <TogglePill
                                            label="RPC Dashboard"
                                            checked={state.toggles.rpcDashboard}
                                            onChange={(v) => updateToggle('rpcDashboard', v)}
                                          />
                                        </>
                                      )}
                                      <TogglePill
                                        label="Dynamic Instructor"
                                        checked={state.toggles.dynamicInstructor}
                                        onChange={(v) => updateToggle('dynamicInstructor', v)}
                                      />
                                      <TogglePill
                                        label="Manual Redeem"
                                        checked={state.toggles.manualRedeem}
                                        onChange={(v) => updateToggle('manualRedeem', v)}
                                      />
                                      <TogglePill
                                        label="Minimal Attendee"
                                        checked={state.toggles.minimalAttendee}
                                        onChange={(v) => updateToggle('minimalAttendee', v)}
                                      />
                                      <TogglePill
                                        label="Reminder"
                                        checked={state.toggles.reminder}
                                        onChange={(v) => updateToggle('reminder', v)}
                                      />
                                      <TogglePill
                                        label="Curation Event"
                                        checked={state.toggles.curationEvent}
                                        onChange={(v) => updateToggle('curationEvent', v)}
                                      />
                                      <TogglePill
                                        label="Need Validation"
                                        checked={state.toggles.needValidation}
                                        onChange={(v) => updateToggle('needValidation', v)}
                                      />
                                      <TogglePill
                                        label="Custom Payment Method"
                                        checked={state.toggles.customPaymentMethod}
                                        onChange={(v) => updateToggle('customPaymentMethod', v)}
                                      />
                                      <TogglePill
                                        label="Multiple Form Registration"
                                        checked={state.toggles.multipleFormRegistration}
                                        onChange={(v) => updateToggle('multipleFormRegistration', v)}
                                      />
                                      <TogglePill
                                        label="Redeem Binding Ticket"
                                        checked={state.toggles.redeemIncludeBindingTicket}
                                        onChange={(v) =>
                                          updateToggle('redeemIncludeBindingTicket', v)
                                        }
                                      />
                                    </div>
                                  </div>

                                  {(['patronFields', 'attendeeFields'] as const).map(
                                    (groupKey) => {
                                      const customFields = state[groupKey].filter(
                                        (f) =>
                                          !(REGISTRATION_FIELD_OPTIONS as readonly string[]).includes(f),
                                      );
                                      const allFieldOptions = [
                                        ...REGISTRATION_FIELD_OPTIONS,
                                        ...customFields,
                                      ];
                                      return (
                                        <div
                                          key={groupKey}
                                          className="space-y-2.5 border-t border-border pt-4"
                                        >
                                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-ink">
                                            <div className="flex items-center gap-2">
                                              <Users
                                                className="h-3.5 w-3.5 text-brand dark:text-lime"
                                                aria-hidden="true"
                                              />
                                              <span>
                                                {groupKey === 'patronFields'
                                                  ? 'Patron Form (Min 1)'
                                                  : 'Attendee Form (Min 1)'}
                                              </span>
                                            </div>
                                            <span className="text-[10px] font-semibold text-muted tabular-nums">
                                              {state[groupKey].length} {isId ? 'aktif' : 'active'}
                                            </span>
                                          </div>

                                          <div className="flex flex-wrap gap-1.5">
                                            {allFieldOptions.map((field) => {
                                              const selected = state[groupKey].includes(field);
                                              const isCustom = customFields.includes(field);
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
                                                  {selected && (
                                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                                  )}
                                                  <span>{field}</span>
                                                  {isCustom && (
                                                    <X className="ml-0.5 h-2.5 w-2.5 opacity-75" />
                                                  )}
                                                </button>
                                              );
                                            })}
                                          </div>

                                          {/* Inline Custom Field Creator */}
                                          <div className="flex items-center gap-2 pt-1">
                                            <input
                                              type="text"
                                              value={customFieldDraft[groupKey]}
                                              onChange={(e) =>
                                                setCustomFieldDraft((prev) => ({
                                                  ...prev,
                                                  [groupKey]: e.target.value,
                                                }))
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                  e.preventDefault();
                                                  addCustomFormField(groupKey);
                                                }
                                              }}
                                              placeholder={
                                                isId
                                                  ? 'Tambah field custom (mis. Instagram, Komunitas)...'
                                                  : 'Add custom field (e.g. Instagram, Company ID)...'
                                              }
                                              className="h-8 flex-1 rounded-full border border-border bg-surface2 px-3 text-xs text-ink placeholder:text-muted/65 focus:border-brand focus:outline-none"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => addCustomFormField(groupKey)}
                                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-brand/35 bg-soft-purple/75 px-3 text-[11px] font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:text-lime"
                                            >
                                              <Plus className="h-3 w-3" aria-hidden="true" />
                                              <span>{isId ? 'Tambah' : 'Add'}</span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    },
                                  )}
                                </motion.div>
                              )}

                              {/* TAB 5: SEATMAP (4 MODES: BUILDER / SVG UPLOAD / TEMPLATE / NONAKTIF) */}
                              {formTab === 'seatmap' && (
                                <motion.div
                                  key="tab-seatmap"
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 10 }}
                                  transition={{ duration: 0.16 }}
                                  className="space-y-4"
                                >
                                  {/* 4 Seatmap Mode Options */}
                                  <div>
                                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                                      {isId ? 'Pilih Mode Seatmap Event' : 'Choose Event Seatmap Mode'}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                      {(
                                        [
                                          {
                                            id: 'builder',
                                            title: isId ? 'Builder Cepat' : 'Quick Builder',
                                            desc: isId ? 'Editor zona bawaan' : 'Built-in zone editor',
                                            icon: LayoutGrid,
                                          },
                                          {
                                            id: 'svg',
                                            title: 'Upload SVG',
                                            desc: isId ? 'File .svg / Menu Seatmap' : '.svg file / Seatmap menu',
                                            icon: Upload,
                                          },
                                          {
                                            id: 'template',
                                            title: isId ? 'Template Venue' : 'Venue Template',
                                            desc: 'Istora, Balai Sarbini, ICE BSD',
                                            icon: Landmark,
                                          },
                                          {
                                            id: 'none',
                                            title: isId ? 'Tanpa Seatmap' : 'No Seatmap',
                                            desc: isId ? 'Nonaktif (Free Standing)' : 'Disabled (General Admission)',
                                            icon: X,
                                          },
                                        ] as const
                                      ).map((opt) => {
                                        const OptIcon = opt.icon;
                                        const active = seatmapMode === opt.id;
                                        return (
                                          <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => selectSeatmapMode(opt.id)}
                                            className={`flex items-start gap-2.5 rounded-[14px] border p-3 text-left transition-all ${
                                              active
                                                ? 'border-brand bg-soft-purple/55 shadow-xs'
                                                : 'border-border bg-surface2/45 hover:border-brand/40'
                                            }`}
                                          >
                                            <span
                                              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                                active
                                                  ? 'bg-brand text-white'
                                                  : 'bg-surface text-muted'
                                              }`}
                                            >
                                              <OptIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                            </span>
                                            <span className="min-w-0">
                                              <span className="block text-xs font-extrabold text-ink">
                                                {opt.title}
                                              </span>
                                              <span className="mt-0.5 block truncate text-[10px] text-muted">
                                                {opt.desc}
                                              </span>
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Info Banner: Create custom layout in Menu Seatmap & import here */}
                                  <div className="flex items-start justify-between gap-3 rounded-[16px] border border-brand/30 bg-soft-purple/35 px-3.5 py-3 text-xs">
                                    <div className="flex items-start gap-2.5">
                                      <Info
                                        className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-lime"
                                        aria-hidden="true"
                                      />
                                      <div className="leading-relaxed text-ink/90">
                                        <p className="font-bold text-ink">
                                          {isId
                                            ? 'Bikin layout custom juga bisa di Menu Seatmap!'
                                            : 'You can also craft custom layouts in the Seatmap Menu!'}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted">
                                          {isId
                                            ? 'Desain denah panggung, tribun, & 3D POV di menu Seatmap terlebih dahulu, lalu tinggal import proyek atau upload SVG-nya langsung saat Create Event.'
                                            : 'Design custom stages, tribunes & 3D POV in the Seatmap menu first, then simply import your saved project or upload the SVG right here when creating an event.'}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        navigate('/products/tixfly-seatmap');
                                      }}
                                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-brand/35 bg-surface px-3 text-[11px] font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:text-lime dark:hover:text-black"
                                    >
                                      <span>{isId ? 'Menu Seatmap' : 'Seatmap Menu'}</span>
                                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </div>

                                  {/* MODE A: Existing Quick Builder */}
                                  {seatmapMode === 'builder' && (
                                    <SimulatorSeatmapControls
                                      config={state.seatmap}
                                      onChange={(seatmap) => updateState('seatmap', seatmap)}
                                      isId={isId}
                                    />
                                  )}

                                  {/* MODE B: Upload SVG & Import Studio Project */}
                                  {seatmapMode === 'svg' && (
                                    <div className="space-y-3.5">
                                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-brand/40 bg-surface2/55 px-4 py-5 text-center transition-colors hover:border-brand hover:bg-soft-purple/25">
                                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-brand/15 text-brand dark:text-lime">
                                          <Upload className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <p className="mt-2.5 text-xs font-extrabold text-ink">
                                          {isId
                                            ? 'Klik untuk Upload File Layout SVG (.svg)'
                                            : 'Click to Upload SVG Layout File (.svg)'}
                                        </p>
                                        <p className="mt-1 text-[11px] text-muted">
                                          {isId
                                            ? 'Mendukung export SVG dari Menu Seatmap, Figma, atau Adobe Illustrator (<rect>, <polygon>, <path>, <circle>).'
                                            : 'Supports SVG exports from Seatmap Studio, Figma, or Illustrator (<rect>, <polygon>, <path>, <circle>).'}
                                        </p>
                                        <input
                                          type="file"
                                          accept=".svg,image/svg+xml"
                                          className="sr-only"
                                          onChange={(e) => {
                                            void handleSvgFileUpload(e.target.files?.[0]);
                                            e.target.value = '';
                                          }}
                                        />
                                      </label>

                                      {svgError && (
                                        <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] font-semibold text-rose-500">
                                          {svgError}
                                        </p>
                                      )}

                                      {uploadedSvgLayout && (
                                        <div className="rounded-[16px] border border-brand/40 bg-soft-purple/35 p-3.5">
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                              <FileCode2
                                                className="h-4 w-4 shrink-0 text-brand dark:text-lime"
                                                aria-hidden="true"
                                              />
                                              <div className="min-w-0">
                                                <p className="truncate text-xs font-extrabold text-ink">
                                                  {uploadedSvgLayout.name}
                                                </p>
                                                <p className="text-[11px] text-muted tabular-nums">
                                                  {uploadedSvgLayout.zones.length}{' '}
                                                  {isId ? 'zona terdeteksi' : 'zones detected'} ·{' '}
                                                  {uploadedSvgLayout.totalCapacity.toLocaleString('id-ID')}{' '}
                                                  {isId ? 'kursi' : 'seats'}
                                                </p>
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => setUploadedSvgLayout(null)}
                                              className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-surface px-2.5 text-[10px] font-bold text-muted hover:text-ink"
                                            >
                                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                                              <span>{isId ? 'Hapus' : 'Clear'}</span>
                                            </button>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => applyZonesToTicketTiers(uploadedSvgLayout)}
                                            className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-brand px-3 text-[11px] font-extrabold text-white transition-colors hover:bg-brand-hover"
                                          >
                                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                            <span>
                                              {isId
                                                ? 'Sinkronkan Zona ke Tier Tiket'
                                                : 'Sync Zones to Ticket Tiers'}
                                            </span>
                                          </button>
                                        </div>
                                      )}

                                      {/* Quick Import Saved Projects from Menu Seatmap */}
                                      <div className="rounded-[16px] border border-border bg-surface2/45 p-3.5">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-ink">
                                            <FolderOpen
                                              className="h-3.5 w-3.5 text-brand dark:text-lime"
                                              aria-hidden="true"
                                            />
                                            <span>
                                              {isId
                                                ? 'Import dari Proyek Menu Seatmap'
                                                : 'Import Saved Seatmap Studio Projects'}
                                            </span>
                                          </span>
                                          <span className="text-[10px] font-bold text-muted tabular-nums">
                                            {studioProjects.length}
                                          </span>
                                        </div>

                                        {studioProjects.length === 0 ? (
                                          <p className="mt-2 text-[11px] text-muted">
                                            {isId
                                              ? 'Belum ada proyek tersimpan dari Menu Seatmap. Kamu tetap bisa upload file .svg di atas atau buka Menu Seatmap untuk membuat & menyimpan layout.'
                                              : 'No saved Seatmap Menu projects found yet. Upload an .svg file above or craft one in the Seatmap Menu.'}
                                          </p>
                                        ) : (
                                          <div className="mt-2.5 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                                            {studioProjects.map((proj) => {
                                              const cap = proj.zones.reduce(
                                                (sum, z) => sum + (z.isUtility ? 0 : z.capacity),
                                                0,
                                              );
                                              return (
                                                <div
                                                  key={proj.id}
                                                  className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2"
                                                >
                                                  <div className="min-w-0">
                                                    <p className="truncate text-xs font-bold text-ink">
                                                      {proj.name}
                                                    </p>
                                                    <p className="text-[10px] text-muted tabular-nums">
                                                      {proj.zones.length} zona ·{' '}
                                                      {cap.toLocaleString('id-ID')} kursi
                                                    </p>
                                                  </div>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleImportStudioProject(proj)}
                                                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-[10px] font-extrabold text-white hover:bg-brand-hover"
                                                  >
                                                    Import
                                                  </button>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {/* MODE C: Official Venue Templates (Istora, Balai Sarbini, ICE BSD) */}
                                  {seatmapMode === 'template' && (
                                    <div className="space-y-3.5">
                                      <div className="space-y-2">
                                        {VENUE_TEMPLATE_LIST.map((tpl) => {
                                          const active = selectedVenueTemplate === tpl.id;
                                          const sample = buildEmbeddedSeatmapFromPreset(
                                            tpl.id,
                                            tpl.id === 'istora' ? templateStageStyle : tpl.defaultStageStyle,
                                            templateCourtSeating,
                                          );
                                          return (
                                            <button
                                              key={tpl.id}
                                              type="button"
                                              onClick={() => {
                                                setSelectedVenueTemplate(tpl.id);
                                                if (tpl.id !== 'istora') {
                                                  setTemplateStageStyle(tpl.defaultStageStyle);
                                                }
                                                setPreviewTab('seatmap');
                                              }}
                                              className={`flex w-full items-center justify-between gap-3 rounded-[16px] border p-3.5 text-left transition-all ${
                                                active
                                                  ? 'border-brand bg-soft-purple/50 shadow-xs'
                                                  : 'border-border bg-surface2/50 hover:border-brand/45'
                                              }`}
                                            >
                                              <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                  <span className="text-xs font-extrabold text-ink">
                                                    {tpl.name}
                                                  </span>
                                                  <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-muted">
                                                    {tpl.city}
                                                  </span>
                                                </div>
                                                <p className="mt-0.5 text-[11px] text-muted">
                                                  {isId ? tpl.subtitleId : tpl.subtitleEn}
                                                </p>
                                              </div>
                                              <div className="shrink-0 text-right">
                                                <p className="text-xs font-extrabold text-brand tabular-nums dark:text-lime">
                                                  {sample.totalCapacity.toLocaleString('id-ID')}
                                                </p>
                                                <p className="text-[10px] text-muted">
                                                  {sample.zones.length} zona
                                                </p>
                                              </div>
                                            </button>
                                          );
                                        })}
                                      </div>

                                      {selectedVenueTemplate === 'istora' && (
                                        <div className="rounded-[14px] border border-border bg-surface2/45 p-3 space-y-2.5">
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-ink">
                                              {isId ? 'Gaya Panggung Istora' : 'Istora Stage Style'}
                                            </span>
                                            <div className="inline-flex gap-1 rounded-full border border-border bg-surface p-0.5">
                                              {(
                                                [
                                                  { id: 'center', label: '360° Center' },
                                                  { id: 'standard', label: 'End Stage' },
                                                  { id: 'catwalk', label: 'Catwalk' },
                                                ] as const
                                              ).map((st) => (
                                                <button
                                                  key={st.id}
                                                  type="button"
                                                  onClick={() => setTemplateStageStyle(st.id)}
                                                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                                                    templateStageStyle === st.id
                                                      ? 'bg-brand text-white'
                                                      : 'text-muted hover:text-ink'
                                                  }`}
                                                >
                                                  {st.label}
                                                </button>
                                              ))}
                                            </div>
                                          </div>
                                          <TogglePill
                                            label={isId ? 'Aktifkan Kursi Court Tengah' : 'Include Center Court Seating'}
                                            checked={templateCourtSeating}
                                            onChange={setTemplateCourtSeating}
                                          />
                                        </div>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => applyZonesToTicketTiers(templateEmbeddedLayout)}
                                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-xs font-extrabold text-white transition-colors hover:bg-brand-hover"
                                      >
                                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>
                                          {isId
                                            ? `Sinkronkan ${templateEmbeddedLayout.totalCapacity.toLocaleString('id-ID')} Kursi ke Tier Tiket`
                                            : `Sync ${templateEmbeddedLayout.totalCapacity.toLocaleString('en-US')} Seats to Ticket Tiers`}
                                        </span>
                                      </button>
                                    </div>
                                  )}

                                  {/* MODE D: Disabled / No Seatmap */}
                                  {seatmapMode === 'none' && (
                                    <div className="rounded-[18px] border border-border bg-surface2/55 p-5 text-center">
                                      <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted">
                                        <Armchair className="h-5 w-5" aria-hidden="true" />
                                      </div>
                                      <h4 className="mt-3 text-sm font-extrabold text-ink">
                                        {isId
                                          ? 'Seatmap Nonaktif (General Admission)'
                                          : 'Seatmap Disabled (General Admission)'}
                                      </h4>
                                      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted">
                                        {isId
                                          ? 'Event ini tidak menggunakan peta kursi. Pembeli cukup memilih kategori tiket & jumlah kuantitas untuk langsung check-in dengan QR.'
                                          : 'This event uses free-standing / general admission without seat selection. Attendees simply choose ticket tiers and check in via QR.'}
                                      </p>
                                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => selectSeatmapMode('builder')}
                                          className="inline-flex h-8 items-center rounded-full border border-border bg-surface px-3 text-[11px] font-bold text-ink hover:border-brand hover:text-brand"
                                        >
                                          {isId ? 'Pakai Builder Cepat' : 'Use Quick Builder'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => selectSeatmapMode('template')}
                                          className="inline-flex h-8 items-center rounded-full bg-brand px-3.5 text-[11px] font-bold text-white hover:bg-brand-hover"
                                        >
                                          {isId ? 'Pilih Template Venue' : 'Pick Venue Template'}
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </motion.div>
                              )}

                              {/* TAB 6: ADD-ONS & REVENUE DEDUCTION BILLING */}
                              {formTab === 'addons' && (
                                <motion.div
                                  key="tab-addons"
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 10 }}
                                  transition={{ duration: 0.16 }}
                                >
                                  {renderAddonsAndBilling()}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        {/* ---------- RIGHT PANEL: LIVE INTERACTIVE PREVIEW + ACTIVATION BAR ---------- */}
                        <div
                          className={`${
                            mobilePane === 'form' ? 'hidden lg:flex' : 'flex'
                          } min-h-0 flex-col bg-surface2/25`}
                        >
                          {/* Scrollable Live Preview Area */}
                          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8 space-y-4">
                            {/* Preview Mode Tabs */}
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="inline-flex flex-wrap gap-1 rounded-full border border-border bg-surface p-1">
                                {previewTabs.map((tab) => {
                                  const Icon = tab.icon;
                                  const active = previewTab === tab.id;
                                  return (
                                    <button
                                      key={tab.id}
                                      type="button"
                                      onClick={() => setPreviewTab(tab.id)}
                                      className={`relative inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
                                        active
                                          ? 'text-white'
                                          : 'text-ink/75 hover:text-brand'
                                      }`}
                                    >
                                      {active && (
                                        <motion.span
                                          layoutId="studio-preview-tab-pill"
                                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                          className="absolute inset-0 rounded-full bg-brand shadow-xs"
                                        />
                                      )}
                                      <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                                      <span className="relative z-10">{tab.label}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              <span className="text-[11px] font-bold text-muted tabular-nums">
                                {totalQuota.toLocaleString('id-ID')}{' '}
                                {isId ? 'kuota' : 'cap'} · {formatIDR(activeCategory.price)}
                              </span>
                            </div>

                            <AnimatePresence mode="wait">
                              {previewTab === 'landing' && (
                                <motion.div
                                  key="pv-landing"
                                  initial={{ opacity: 0, y: 8, scale: 0.99 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -6, scale: 0.99 }}
                                  transition={{ duration: 0.18 }}
                                >
                                  <SimulatorLandingPreview
                                    state={state}
                                    isId={isId}
                                    seatmapLayout={activeEmbeddedSeatmap}
                                    onInspectSeatmap={() => setPreviewTab('seatmap')}
                                  />
                                </motion.div>
                              )}

                              {previewTab === 'ticket' && (
                                <motion.div
                                  key="pv-ticket"
                                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                                  className="rounded-[22px] border border-border bg-[#0C0B16] px-4 py-6 sm:px-6"
                                >
                                  {/* Simplified Studio Toolbar: Row 1 = Format + Inline Upload, Row 2 = Tiers + View Toggle */}
                                  {(() => {
                                    const imgKey =
                                      ticketFormat === 'wristband'
                                        ? 'wristbandImage'
                                        : ticketFormat === 'lanyard'
                                          ? 'lanyardImage'
                                          : 'ticketImage';
                                    const currentArtwork = activeCategory[imgKey];
                                    const formatName =
                                      ticketFormat === 'wristband'
                                        ? isId
                                          ? 'Gelang 3D'
                                          : '3D Wristband'
                                        : ticketFormat === 'lanyard'
                                          ? 'VIP Lanyard'
                                          : 'Ticket Stub';
                                    return (
                                      <div className="mb-5 space-y-2.5 border-b border-white/10 pb-3.5">
                                        {/* Row 1: Format Segmented Control + Compact Upload Action */}
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="inline-flex items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.04] p-0.5">
                                            {(
                                              [
                                                { id: 'stub', label: 'Ticket Stub', icon: Ticket },
                                                {
                                                  id: 'wristband',
                                                  label: isId ? 'Gelang 3D' : '3D Wristband',
                                                  icon: Box,
                                                },
                                                { id: 'lanyard', label: 'VIP Lanyard', icon: IdCard },
                                              ] as const
                                            ).map((fmt) => {
                                              const FmtIcon = fmt.icon;
                                              const active = ticketFormat === fmt.id;
                                              return (
                                                <button
                                                  key={fmt.id}
                                                  type="button"
                                                  onClick={() => setTicketFormat(fmt.id)}
                                                  className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-bold transition-all ${
                                                    active
                                                      ? 'bg-brand text-white shadow-xs'
                                                      : 'text-white/70 hover:text-white'
                                                  }`}
                                                >
                                                  <FmtIcon className="h-3 w-3 shrink-0" />
                                                  <span>{fmt.label}</span>
                                                </button>
                                              );
                                            })}
                                          </div>

                                          <div className="flex items-center gap-1.5">
                                            {currentArtwork && (
                                              <img
                                                src={currentArtwork}
                                                alt=""
                                                className="h-7 w-7 rounded-lg border border-white/20 object-cover"
                                              />
                                            )}
                                            <label className="inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/8 px-3 text-[11px] font-bold text-white transition-colors hover:border-brand hover:bg-brand">
                                              <Upload className="h-3 w-3 shrink-0" aria-hidden="true" />
                                              <span>
                                                {currentArtwork
                                                  ? isId
                                                    ? 'Ganti Artwork'
                                                    : 'Replace'
                                                  : isId
                                                    ? 'Upload Artwork'
                                                    : 'Upload Artwork'}
                                              </span>
                                              <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                                                className="sr-only"
                                                onChange={(e) => {
                                                  const file = e.target.files?.[0];
                                                  if (!file) return;
                                                  if (!file.type.startsWith('image/')) {
                                                    toast.error(isId ? 'File harus berupa gambar.' : 'File must be an image.');
                                                    return;
                                                  }
                                                  if (file.size > 2 * 1024 * 1024) {
                                                    toast.error(isId ? 'Ukuran maksimal 2 MB.' : 'Max file size is 2 MB.');
                                                    return;
                                                  }
                                                  const reader = new FileReader();
                                                  reader.onload = () => {
                                                    if (typeof reader.result === 'string') {
                                                      updateCategory(activeCategoryIdx, {
                                                        [imgKey]: reader.result,
                                                      });
                                                      setArtworkEditorFormat(ticketFormat);
                                                      toast.success(
                                                        isId
                                                          ? `Artwork ${formatName} terpasang!`
                                                          : `${formatName} artwork applied!`,
                                                      );
                                                    }
                                                  };
                                                  reader.readAsDataURL(file);
                                                  e.target.value = '';
                                                }}
                                              />
                                            </label>
                                            {currentArtwork && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  updateCategory(activeCategoryIdx, {
                                                    [imgKey]: undefined,
                                                  })
                                                }
                                                aria-label={isId ? 'Reset artwork' : 'Reset artwork'}
                                                title={isId ? 'Reset artwork' : 'Reset artwork'}
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-red-400/50 hover:text-red-300"
                                              >
                                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                              </button>
                                            )}
                                          </div>
                                        </div>

                                        {/* Row 2: Tier Tabs + Wristband 3D/Flat Toggle (inline, no extra stack!) */}
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            {state.categories.map((cat, idx) => (
                                              <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => setActiveCategoryIdx(idx)}
                                                className={`h-6.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition-all ${
                                                  activeCategoryIdx === idx
                                                    ? 'bg-lime text-black'
                                                    : 'text-white/65 hover:bg-white/8 hover:text-white'
                                                }`}
                                              >
                                                {cat.name || `Tier #${idx + 1}`}
                                              </button>
                                            ))}
                                          </div>

                                          {ticketFormat === 'wristband' && (
                                            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.04] p-0.5">
                                              {(
                                                [
                                                  { id: 'roll', label: '3D Loop' },
                                                  { id: 'flat', label: 'Flat' },
                                                ] as const
                                              ).map((m) => (
                                                <button
                                                  key={m.id}
                                                  type="button"
                                                  onClick={() => setWristbandViewMode(m.id)}
                                                  className={`h-6 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition-all ${
                                                    wristbandViewMode === m.id
                                                      ? 'bg-white text-black'
                                                      : 'text-white/65 hover:text-white'
                                                  }`}
                                                >
                                                  {m.label}
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })()}

                                  <AnimatePresence mode="wait">
                                    {ticketFormat === 'stub' && (
                                      <motion.div
                                        key="fmt-stub"
                                        initial={{ opacity: 0, scale: 0.97 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.97 }}
                                        transition={{ duration: 0.18 }}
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
                                        transition={{ duration: 0.18 }}
                                      >
                                        <Suspense fallback={null}>
                                          <SimulatorWristband3D
                                            state={state}
                                            activeCategory={activeCategory}
                                            isId={isId}
                                            viewMode={wristbandViewMode}
                                          />
                                        </Suspense>
                                      </motion.div>
                                    )}
                                    {ticketFormat === 'lanyard' && (
                                      <motion.div
                                        key="fmt-lanyard"
                                        initial={{ opacity: 0, scale: 0.97 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.97 }}
                                        transition={{ duration: 0.18 }}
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
                                  transition={{ duration: 0.2 }}
                                >
                                  {seatmapMode === 'none' || !state.toggles.withSeatingPlan ? (
                                    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-[22px] border border-border bg-surface p-8 text-center">
                                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface2 text-muted">
                                        <Armchair className="h-6 w-6" aria-hidden="true" />
                                      </span>
                                      <h3 className="mt-3.5 text-base font-extrabold text-ink">
                                        {isId
                                          ? 'Seatmap Dinonaktifkan (General Admission)'
                                          : 'Seatmap Disabled (General Admission)'}
                                      </h3>
                                      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
                                        {isId
                                          ? 'Pembeli tiket tidak memilih nomor kursi. Aktifkan salah satu mode di tab Seatmap jika ingin menambahkan peta venue atau tribun.'
                                          : 'No seat selection will appear on the public event page. Choose Quick Builder, SVG Upload, or a Venue Template on the left if needed.'}
                                      </p>
                                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            selectSeatmapMode('template');
                                            setFormTab('seatmap');
                                          }}
                                          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-bold text-white hover:bg-brand-hover"
                                        >
                                          <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>{isId ? 'Pakai Template Venue' : 'Use Venue Template'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            selectSeatmapMode('svg');
                                            setFormTab('seatmap');
                                          }}
                                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-4 text-xs font-bold text-ink hover:border-brand"
                                        >
                                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>{isId ? 'Upload SVG' : 'Upload SVG'}</span>
                                        </button>
                                      </div>
                                    </div>
                                  ) : seatmapMode === 'svg' && !uploadedSvgLayout ? (
                                    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-[22px] border border-dashed border-brand/40 bg-surface p-8 text-center">
                                      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-soft-purple text-brand dark:text-lime">
                                        <Upload className="h-6 w-6" aria-hidden="true" />
                                      </span>
                                      <h3 className="mt-3.5 text-base font-extrabold text-ink">
                                        {isId
                                          ? 'Menunggu Upload SVG / Import Proyek'
                                          : 'Waiting for SVG Upload / Project Import'}
                                      </h3>
                                      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
                                        {isId
                                          ? 'Upload file .svg atau import layout tersimpan dari Menu Seatmap di panel sebelah kiri untuk preview 2D & 3D POV secara langsung.'
                                          : 'Upload an .svg file or import a saved Seatmap Menu project on the left panel to preview the interactive 2D Map & 3D POV.'}
                                      </p>
                                    </div>
                                  ) : (seatmapMode === 'svg' || seatmapMode === 'template') &&
                                    activeEmbeddedSeatmap ? (
                                    <Suspense fallback={null}>
                                      <EmbeddedSeatmapViewer
                                        layout={activeEmbeddedSeatmap}
                                        eventTitle={state.eventName || 'Event Preview'}
                                        compact
                                      />
                                    </Suspense>
                                  ) : (
                                    <SimulatorSeatmapCanvas
                                      config={state.seatmap}
                                      basePrice={activeCategory.price}
                                      eventTitle={state.eventName}
                                      isId={isId}
                                    />
                                  )}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          {/* Sticky Activation Bar at Bottom of Right Column (+20% height) */}
                          <div className="flex min-h-[100px] shrink-0 items-center border-t border-border bg-gradient-to-r from-[#171236] via-deep-purple to-brand px-6 py-5 text-white sm:min-h-[104px] sm:px-8">
                            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                                  <span className="truncate text-white/85">
                                    {state.eventName.trim() || 'Event Baru TixFly'}
                                  </span>
                                  {effectiveAddonsForBilling.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFormTab('addons');
                                        setMobilePane('form');
                                      }}
                                      className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-lime hover:bg-white/25"
                                    >
                                      {effectiveAddonsForBilling.length} Add-On ·{' '}
                                      {effectiveBillingMode === 'revenue_deduction'
                                        ? isId
                                          ? 'Potong Revenue'
                                          : 'Rev. Deducted'
                                        : formatIDR(addonTotal)}
                                    </button>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-baseline gap-2">
                                  <span className="text-xs text-white/75">
                                    {isId ? 'Bayar Sekarang:' : 'Due Now:'}
                                  </span>
                                    <span className="text-2xl font-extrabold text-lime tabular-nums">
                                      {formatIDR(totalDueNow)}
                                    </span>
                                    {addonTotal > 0 && effectiveBillingMode === 'revenue_deduction' && (
                                      <span className="text-[11px] text-white/70">
                                        ({isId ? `-${formatIDR(addonTotal)} dr revenue` : `-${formatIDR(addonTotal)} from sales`})
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-0.5 text-[10px] font-semibold text-white/75">
                                    {isId
                                      ? 'Otomatis tayang di TixFly Marketplace & microsite khusus event.'
                                      : 'Auto-publishes to TixFly Marketplace & standalone event microsite.'}
                                  </p>
                                </div>

                                {totalDueNow > 0 ? (
                                  <button
                                    type="button"
                                    disabled={provisioning}
                                    onClick={handleSubmit}
                                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-lime px-6 text-sm font-extrabold text-black shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-70"
                                  >
                                    {provisioning ? (
                                      <>
                                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                        <span>{isId ? 'Meluncurkan...' : 'Launching Ticket...'}</span>
                                      </>
                                    ) : (
                                      <>
                                        <span>{isId ? 'Lanjut Pembayaran' : 'Proceed to Payment'}</span>
                                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                      </>
                                    )}
                                  </button>
                                ) : (
                                  <HoldToConfirmButton
                                    label="Launch Ticket"
                                    loadingLabel={isId ? 'Meluncurkan...' : 'Launching Ticket...'}
                                    holdHint={isId ? 'Tahan untuk konfirmasi' : 'Hold to confirm'}
                                    loading={provisioning}
                                    onConfirm={handleSubmit}
                                    size="md"
                                  />
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Mobile Bottom Activation Bar when editing Form Setup (+20% height) */}
                        {mobilePane === 'form' && (
                          <div className="flex min-h-[76px] shrink-0 items-center border-t border-border bg-gradient-to-r from-[#171236] via-deep-purple to-brand px-6 py-4 text-white lg:hidden">
                            <div className="flex w-full items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[11px] text-white/75">
                                  {isId ? 'Bayar Sekarang' : 'Due Now'}
                                </p>
                                <p className="text-lg font-extrabold text-lime tabular-nums">
                                  {formatIDR(totalDueNow)}
                                </p>
                              </div>
                              {totalDueNow > 0 ? (
                                <button
                                  type="button"
                                  disabled={provisioning}
                                  onClick={handleSubmit}
                                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-lime px-5 text-xs font-extrabold text-black shadow-md disabled:opacity-70"
                                >
                                  {provisioning ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                      <span>{isId ? 'Meluncurkan...' : 'Launching...'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <span>{isId ? 'Lanjut Pembayaran' : 'Proceed to Payment'}</span>
                                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                    </>
                                  )}
                                </button>
                              ) : (
                                <HoldToConfirmButton
                                  label="Launch Ticket"
                                  loadingLabel={isId ? 'Meluncurkan...' : 'Launching...'}
                                  holdHint={isId ? 'Tahan untuk konfirmasi' : 'Hold to confirm'}
                                  loading={provisioning}
                                  onConfirm={handleSubmit}
                                  size="sm"
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      /* STANDALONE / MODULE UPGRADE COMPACT FLOW */
                      <motion.div
                        key="standalone-studio"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        className="flex-1 overflow-y-auto px-6 py-6 sm:px-8"
                      >
                        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12">
                          <div className="min-w-0 space-y-5 lg:col-span-7">
                            {!upgradingEvent && (
                              <motion.section
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.34, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                                className="space-y-3"
                              >
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                                  {isId
                                    ? '1. Detail Event & Organizer'
                                    : '1. Event & Organizer Info'}
                                </h3>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <label className="block sm:col-span-2">
                                  <span className="mb-1 block text-[11px] font-bold text-muted">
                                    {isId ? 'Nama Event / Program' : 'Event / Program Name'}
                                  </span>
                                  <input
                                    type="text"
                                    value={standaloneTitle}
                                    onChange={(e) => setStandaloneTitle(e.target.value)}
                                    placeholder="e.g. Jakarta Food & Cashless Expo 2027"
                                    className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-sm font-semibold text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                                  />
                                </label>

                                <label className="block">
                                  <span className="mb-1 block text-[11px] font-bold text-muted">
                                    {isId ? 'Tanggal Acara' : 'Event Date'}
                                  </span>
                                  <input
                                    type="date"
                                    value={standaloneDate}
                                    onChange={(e) => setStandaloneDate(e.target.value)}
                                    className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                                  />
                                </label>

                                <label className="block">
                                  <span className="mb-1 block text-[11px] font-bold text-muted">
                                    {isId ? 'Kota' : 'City'}
                                  </span>
                                  <input
                                    type="text"
                                    value={state.city}
                                    onChange={(e) => updateState('city', e.target.value)}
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
                                    Email Dashboard
                                  </span>
                                  <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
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
                                    WhatsApp PIC
                                  </span>
                                  <input
                                    type="tel"
                                    value={picWhatsapp}
                                    onChange={(e) => setPicWhatsapp(e.target.value)}
                                    className="h-10 w-full rounded-xl border border-border bg-surface2 px-3 text-xs font-semibold text-ink tabular-nums focus:border-brand focus:outline-none"
                                  />
                                </label>
                              </div>
                              </motion.section>
                            )}

                            <motion.section
                              initial={{ opacity: 0, y: 14 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.36, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                              className={!upgradingEvent ? 'border-t border-border pt-4' : ''}
                            >
                              {renderAddonsAndBilling()}
                            </motion.section>
                          </div>

                          {/* RIGHT SUMMARY CARD */}
                          <motion.aside
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.4, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                            className="w-full min-w-0 lg:col-span-5 lg:sticky lg:top-0 lg:self-start"
                          >
                            <div className="w-full rounded-[22px] bg-gradient-to-br from-[#171236] via-deep-purple to-brand p-5 text-white shadow-xl sm:p-6">
                              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-lime">
                                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isId ? 'Ringkasan Aktivasi' : 'Activation Summary'}</span>
                              </div>

                              <h3 className="mt-2 truncate text-lg font-extrabold">
                                {upgradingEvent?.title || standaloneTitle.trim() || 'TixFly Operational Suite'}
                              </h3>
                              <p className="mt-0.5 text-xs text-white/75 tabular-nums">
                                {upgradingEvent
                                  ? `${totalQuota.toLocaleString('id-ID')} ${isId ? 'kuota tiket' : 'tickets'} · ${upgradingEvent.city}`
                                  : isId
                                    ? 'Modul Operasional Standalone'
                                    : 'Standalone Operational Modules'}
                              </p>

                              <div className="mt-4 space-y-2 border-t border-white/15 pt-3.5 text-xs">
                                <AnimatePresence initial={false}>
                                  {effectiveAddonsForBilling.length === 0 ? (
                                    <motion.p
                                      key="empty-addons"
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.18 }}
                                      className="text-[11px] text-white/65"
                                    >
                                      {isId
                                        ? 'Pilih minimal 1 modul di sebelah kiri.'
                                        : 'Select at least 1 module on the left.'}
                                    </motion.p>
                                  ) : (
                                    effectiveAddonsForBilling.map((id) => {
                                      const addon = addonsById[id];
                                      if (!addon) return null;
                                      const cost = calculateAddonLineCost(addon, totalQuota, addonQuantities);
                                      const qtySuffix =
                                        addon.model === 'fixed_per_person'
                                          ? ` (${getAddonUnitQuantity(addon, totalQuota, addonQuantities)} org)`
                                          : '';
                                      return (
                                        <motion.div
                                          key={id}
                                          initial={{ opacity: 0, y: 6 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0, y: -4 }}
                                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                                          className="flex justify-between gap-2"
                                        >
                                          <span className="truncate text-white/85">
                                            {addon.name}
                                            {qtySuffix}
                                          </span>
                                          <span className="font-semibold tabular-nums">
                                            {formatIDR(cost)}
                                          </span>
                                        </motion.div>
                                      );
                                    })
                                  )}
                                </AnimatePresence>

                                {addonTotal > 0 && effectiveBillingMode === 'revenue_deduction' && (
                                  <div className="flex justify-between gap-2 text-lime">
                                    <span>
                                      {isId
                                        ? 'Potong dari Revenue Tiket'
                                        : 'Deducted from Ticket Revenue'}
                                    </span>
                                    <span className="font-bold tabular-nums">
                                      -{formatIDR(addonTotal)}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="mt-4 flex items-baseline justify-between border-t border-white/15 pt-3.5">
                                <span className="text-xs font-semibold text-white/80">
                                  {isId ? 'Bayar Sekarang' : 'Due Now'}
                                </span>
                                <span className="text-3xl font-extrabold text-lime tabular-nums">
                                  {formatIDR(totalDueNow)}
                                </span>
                              </div>

                              {totalDueNow > 0 ? (
                                <button
                                  type="button"
                                  disabled={provisioning}
                                  onClick={handleSubmit}
                                  className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 text-sm font-extrabold text-black transition-transform hover:scale-[1.01] disabled:opacity-70"
                                >
                                  {provisioning ? (
                                    <>
                                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                      <span>{isId ? 'Mengaktifkan...' : 'Activating...'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <span>{isId ? 'Lanjut Pembayaran' : 'Proceed to Payment'}</span>
                                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                    </>
                                  )}
                                </button>
                              ) : (
                                <HoldToConfirmButton
                                  label={isId ? 'Aktifkan Modul Sekarang' : 'Activate Modules Now'}
                                  loadingLabel={isId ? 'Mengaktifkan...' : 'Activating...'}
                                  holdHint={isId ? 'Tahan untuk aktifkan modul' : 'Hold to activate modules'}
                                  loading={provisioning}
                                  onConfirm={handleSubmit}
                                  variant="lime"
                                  size="md"
                                  fullWidth
                                  className="mt-4"
                                />
                              )}
                            </div>
                          </motion.aside>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
