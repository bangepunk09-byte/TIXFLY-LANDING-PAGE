import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  CreditCard,
  ExternalLink,
  Globe2,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Mic2,
  Minus,
  Music2,
  Plus,
  QrCode,
  Radio,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Ticket as TicketIcon,
  Trophy,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CATEGORY_CHECKOUT_TEMPLATES,
  resolveEventCheckoutFields,
  type CategoryCheckoutTemplate,
} from '../data/checkoutFormTemplates';
import { calculateTieredOrderFees, formatIDR, pricingConfig } from '../data/pricingConfig';
import {
  createOrder,
  generateOrderId,
  getAvailableTicketCount,
  getEventById,
  getEventBySlug,
  getTicketsByOrderId,
  markOrderFailed,
  markOrderPaid,
  updateOrderPaymentMethod,
} from '../data/storage';
import { triggerTixFlyConfetti } from '../lib/confetti';
import { useLanguage } from '../lib/i18n';
import type {
  CheckoutResponseEntry,
  CustomCheckoutField,
  EventItem,
  IssuedTicket,
  OrderItemLine,
  OrderRecord,
  PaymentMethod,
} from '../types/tixfly';
import { AnimatedNumber } from './AnimatedNumber';
import { EventCover } from './EventCover';
import { HoldToConfirmButton } from './HoldToConfirmButton';
import { PillDropdown } from './PillDropdown';

const EmbeddedSeatmapViewer = lazy(() =>
  import('./EmbeddedSeatmapViewer').then((m) => ({ default: m.EmbeddedSeatmapViewer })),
);

type PurchaseStage = 'detail' | 'checkout' | 'payment' | 'ticket';

export interface OpenEventPurchaseOptions {
  onCloseNavigateTo?: string;
}

interface EventPurchaseModalContextValue {
  openEventPurchaseModal: (slugOrId: string, options?: OpenEventPurchaseOptions) => void;
  closeEventPurchaseModal: () => void;
  isOpen: boolean;
}

const EventPurchaseModalContext = createContext<EventPurchaseModalContextValue | null>(null);

export function useEventPurchaseModal() {
  const ctx = useContext(EventPurchaseModalContext);
  if (!ctx) {
    throw new Error('useEventPurchaseModal must be used inside EventPurchaseModalProvider');
  }
  return ctx;
}

const STATUS_BADGE: Record<string, { label: string; labelId: string; className: string }> = {
  upcoming: {
    label: 'Upcoming',
    labelId: 'Mendatang',
    className: 'bg-soft-purple text-brand dark:text-white',
  },
  ongoing: {
    label: 'Live Now',
    labelId: 'Berlangsung',
    className: 'bg-soft-lime text-[#2D6A00] dark:text-lime',
  },
  'sold-out': {
    label: 'Sold Out',
    labelId: 'Habis',
    className: 'bg-surface2 text-muted',
  },
  completed: {
    label: 'Completed',
    labelId: 'Selesai',
    className: 'bg-surface2 text-muted',
  },
};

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

const VA_BANKS = [
  'BCA Virtual Account',
  'Mandiri Virtual Account',
  'BNI Virtual Account',
  'BRI Virtual Account',
];
const EWALLETS = ['GoPay', 'OVO', 'DANA', 'ShopeePay'];

const METHOD_TABS: { id: PaymentMethod; label: string; Icon: typeof QrCode }[] = [
  { id: 'qris', label: 'QRIS', Icon: QrCode },
  { id: 'va', label: 'Virtual Account', Icon: Landmark },
  { id: 'ewallet', label: 'E-Wallet', Icon: Smartphone },
  { id: 'card', label: 'Card', Icon: CreditCard },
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
      return TicketIcon;
    case 'virtual':
      return Radio;
    case 'tour':
      return Compass;
  }
}

export function EventPurchaseModalProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [closeNavTo, setCloseNavTo] = useState<string | undefined>(undefined);
  const [openSeq, setOpenSeq] = useState(0);

  const openEventPurchaseModal = useCallback(
    (slugOrId: string, options?: OpenEventPurchaseOptions) => {
      setTargetKey(slugOrId);
      setCloseNavTo(options?.onCloseNavigateTo);
      setOpenSeq((n) => n + 1);
    },
    [],
  );

  const closeEventPurchaseModal = useCallback(() => {
    const dest = closeNavTo;
    setTargetKey(null);
    setCloseNavTo(undefined);
    if (dest) {
      navigate(dest, { replace: true });
    }
  }, [closeNavTo, navigate]);

  const value = useMemo(
    () => ({
      openEventPurchaseModal,
      closeEventPurchaseModal,
      isOpen: Boolean(targetKey),
    }),
    [openEventPurchaseModal, closeEventPurchaseModal, targetKey],
  );

  return (
    <EventPurchaseModalContext.Provider value={value}>
      {children}
      <EventPurchaseModalDialog
        key={openSeq}
        slugOrId={targetKey}
        onClose={closeEventPurchaseModal}
      />
    </EventPurchaseModalContext.Provider>
  );
}

function EventPurchaseModalDialog({
  slugOrId,
  onClose,
}: {
  slugOrId: string | null;
  onClose: () => void;
}) {
  const { isId } = useLanguage();
  const navigate = useNavigate();
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const isOpen = Boolean(slugOrId);
  const [refreshTick, setRefreshTick] = useState(0);

  const event: EventItem | undefined = useMemo(() => {
    if (!slugOrId) return undefined;
    void refreshTick;
    return getEventBySlug(slugOrId) ?? getEventById(slugOrId);
  }, [slugOrId, refreshTick]);

  // Multi-step modal flow state
  const [stage, setStage] = useState<PurchaseStage>('detail');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [focusedTierId, setFocusedTierId] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Stage 2: Guest checkout form
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [fieldValues, setFieldValues] = useState<Record<string, string | boolean>>({});

  // Stage 3: Payment
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [processing, setProcessing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);

  // Stage 4: Minted tickets
  const [mintedTickets, setMintedTickets] = useState<IssuedTicket[]>([]);
  const [activeTicketIndex, setActiveTicketIndex] = useState(0);

  // 3D tilt + holographic foil for Stage 4 E-Ticket
  const passRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const foilX = useMotionValue(50);
  const foilY = useMotionValue(50);
  const foilOpacity = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.5 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.5 });
  const smoothFoilOpacity = useSpring(foilOpacity, { stiffness: 220, damping: 26 });
  const foilBg = useMotionTemplate`radial-gradient(360px circle at ${foilX}% ${foilY}%, rgba(255,255,255,0.34), rgba(198,255,52,0.22) 25%, rgba(96,67,232,0.22) 52%, rgba(34,211,238,0.16) 74%, transparent 100%)`;

  const checkoutFields: CustomCheckoutField[] = useMemo(
    () => (event ? resolveEventCheckoutFields(event) : []),
    [event],
  );

  // Initialize dynamic field defaults whenever event changes
  useEffect(() => {
    if (!event) return;
    setFieldValues((prev) => {
      const next = { ...prev };
      for (const f of checkoutFields) {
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
  }, [event, checkoutFields]);

  // Body scroll lock + Escape key handling
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, processing, onClose]);

  // Payment countdown timer
  useEffect(() => {
    if (stage !== 'payment' || !order || order.status !== 'pending') return;
    const calcRemaining = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    calcRemaining();
    const id = window.setInterval(calcRemaining, 1000);
    return () => window.clearInterval(id);
  }, [stage, order]);

  // Scroll modal body back to top on stage transitions
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [stage]);

  const vaNumber = useMemo(() => {
    if (!order) return '8801 0923 0001 234';
    const hash = order.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return `8801 ${String(1000 + (hash % 8999))} ${String(2000 + ((hash * 7) % 7999))} ${String(100 + ((hash * 13) % 899))}`;
  }, [order]);

  if (!isOpen) return null;

  const isPurchasable = event
    ? event.status === 'upcoming' || event.status === 'ongoing'
    : false;
  const totalRemaining = event ? getAvailableTicketCount(event) : 0;
  const statusBadge = event ? STATUS_BADGE[event.status] ?? STATUS_BADGE.upcoming : STATUS_BADGE.upcoming;

  const selectedItems: OrderItemLine[] = event
    ? event.tickets
        .filter((t) => (quantities[t.id] ?? 0) > 0)
        .map((t) => {
          const qty = quantities[t.id] ?? 0;
          return {
            ticketCategoryId: t.id,
            ticketName: t.name,
            unitPrice: t.price,
            quantity: qty,
            lineTotal: t.price * qty,
          };
        })
    : [];

  const selectedCount = selectedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = selectedItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const fees = calculateTieredOrderFees(selectedItems);
  const buyerTotal = event
    ? event.feeResponsibility === 'buyer'
      ? subtotal + fees.totalFees
      : subtotal
    : 0;
  const organizerNet = event
    ? event.feeResponsibility === 'creator'
      ? Math.max(0, subtotal - fees.totalFees)
      : subtotal
    : 0;

  const categoryTemplate = event
    ? CATEGORY_CHECKOUT_TEMPLATES[event.category] ??
      CATEGORY_CHECKOUT_TEMPLATES['Music & Concerts']
    : CATEGORY_CHECKOUT_TEMPLATES['Music & Concerts'];
  const CategoryIcon = getCategoryIcon(categoryTemplate.iconKey);
  const activeFields = checkoutFields.filter((f) => f.enabled ?? true);
  const needsPhone = event?.requiredFields?.includes('phone') ?? true;

  const updateQty = (tierId: string, maxAllowed: number, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, Math.min(maxAllowed, (prev[tierId] ?? 0) + delta));
      return { ...prev, [tierId]: next };
    });
  };

  const handleShare = () => {
    if (!event) return;
    const shareUrl = `${window.location.origin}/events/${event.slug}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    toast.success(isId ? 'Link event berhasil disalin.' : 'Event link copied to clipboard.');
  };

  const handleGoToCheckout = () => {
    if (selectedCount === 0) {
      toast.error(
        isId
          ? 'Pilih minimal 1 tiket untuk melanjutkan.'
          : 'Please select at least 1 ticket to continue.',
      );
      return;
    }
    setStage('checkout');
  };

  const handleCheckoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!event || selectedItems.length === 0) return;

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

    const collectedResponses: CheckoutResponseEntry[] = [];
    for (const field of activeFields) {
      const label = isId ? field.labelId ?? field.label : field.label;
      const val = fieldValues[field.id];

      if (field.type === 'checkbox') {
        if (field.required && val !== true) {
          toast.error(
            isId ? `Mohon centang persetujuan: "${label}"` : `Please confirm: "${label}"`,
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

    const created = createOrder({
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
      items: selectedItems,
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

    setOrder(created);
    setStage('payment');
  };

  const handleMethodChange = (method: PaymentMethod) => {
    if (!order) return;
    const channel =
      method === 'qris'
        ? 'QRIS Instant'
        : method === 'va'
          ? VA_BANKS[0]
          : method === 'ewallet'
            ? EWALLETS[0]
            : 'Visa / Mastercard';
    const updated = updateOrderPaymentMethod(order.id, method, channel);
    if (updated) setOrder(updated);
  };

  const handleChannelChange = (channel: string) => {
    if (!order) return;
    const updated = updateOrderPaymentMethod(order.id, order.paymentMethod, channel);
    if (updated) setOrder(updated);
  };

  const copyText = (value: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    toast.success(`${label} ${isId ? 'disalin.' : 'copied.'}`);
  };

  const handleSimulateSuccess = () => {
    if (!order) return;
    setProcessing(true);
    window.setTimeout(() => {
      const result = markOrderPaid(order.id);
      setProcessing(false);
      if (result) {
        const tickets = getTicketsByOrderId(result.order.id);
        setOrder(result.order);
        setMintedTickets(tickets);
        setActiveTicketIndex(0);
        setRefreshTick((t) => t + 1);
        window.dispatchEvent(new CustomEvent('tixfly-provisioned'));
        triggerTixFlyConfetti({ originY: 0.42, count: 90 });
        toast.success(
          isId
            ? 'Pembayaran berhasil! E-tiket QR Anda sudah terbit.'
            : 'Payment confirmed! Your QR e-tickets are ready.',
        );
        setStage('ticket');
      } else {
        toast.error(isId ? 'Gagal memproses pesanan.' : 'Could not finalize order.');
      }
    }, 800);
  };

  const handleSimulateFail = () => {
    if (!order) return;
    const updated = markOrderFailed(order.id);
    if (updated) {
      setOrder(updated);
      toast.error(
        isId ? 'Simulasi pembayaran dibatalkan.' : 'Payment simulation cancelled.',
      );
    }
  };

  const handlePassPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const node = passRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotateX.set((0.5 - py) * 5.5);
    rawRotateY.set((px - 0.5) * 6.5);
    foilX.set(px * 100);
    foilY.set(py * 100);
    foilOpacity.set(1);
  };

  const handlePassPointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    foilOpacity.set(0);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const activeTicket = mintedTickets[activeTicketIndex] ?? mintedTickets[0];

  const steps: { id: PurchaseStage; num: number; label: string }[] = [
    { id: 'detail', num: 1, label: isId ? 'Pilih Tiket' : 'Tickets' },
    { id: 'checkout', num: 2, label: isId ? 'Data Peserta' : 'Details' },
    { id: 'payment', num: 3, label: isId ? 'Pembayaran' : 'Payment' },
    { id: 'ticket', num: 4, label: 'E-Ticket' },
  ];
  const currentStepIdx = steps.findIndex((s) => s.id === stage);

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event ? event.title : 'Event Purchase'}
        className="fixed inset-0 z-[115] flex items-center justify-center p-2 sm:p-4 lg:p-5"
      >
        {/* Blurred Backdrop */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => {
            if (!processing) onClose();
          }}
          className="absolute inset-0 bg-[#080614]/72 backdrop-blur-md"
        />

        {/* Full Popup Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 12 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex h-[min(94vh,900px)] w-full max-w-[1380px] flex-col overflow-hidden rounded-[26px] border border-border bg-bg text-ink shadow-[0_32px_90px_-20px_rgba(0,0,0,0.68)]"
        >
          {/* Sticky Popup Top Header Bar */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur-md sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              {stage === 'checkout' && (
                <button
                  type="button"
                  onClick={() => setStage('detail')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Ubah Tiket' : 'Edit Tickets'}</span>
                </button>
              )}

              {stage === 'payment' && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => setStage('checkout')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-45"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Kembali' : 'Back'}</span>
                </button>
              )}

              {event && (stage === 'detail' || stage === 'ticket') && (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-soft-purple text-brand dark:text-lime">
                    <TicketIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {event.title}
                    </p>
                    <p className="truncate text-[11px] font-medium text-muted">
                      {event.displayDate} · {event.city}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Center 4-Step Progress Indicator */}
            <nav
              aria-label="Purchase steps"
              className="hidden items-center gap-1 rounded-full border border-border bg-surface2/75 p-1 md:inline-flex"
            >
              {steps.map((step, idx) => {
                const isActive = step.id === stage;
                const isDone = idx < currentStepIdx;
                return (
                  <div
                    key={step.id}
                    className={`relative inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition-colors ${
                      isActive
                        ? 'text-white'
                        : isDone
                          ? 'text-brand dark:text-lime'
                          : 'text-muted'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="purchase-modal-step-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-brand shadow-xs"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1">
                      {isDone ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <span>{step.num}.</span>
                      )}
                      <span>{step.label}</span>
                    </span>
                  </div>
                );
              })}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {event && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {isId ? 'Bagikan' : 'Share Event'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={processing}
                onClick={onClose}
                aria-label="Close popup"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2 text-ink transition-colors hover:border-brand hover:text-brand disabled:opacity-45"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Scrollable Popup Body */}
          <div
            ref={scrollBodyRef}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8"
          >
            {!event ? (
              <div className="mx-auto max-w-lg py-16 text-center">
                <div className="tixfly-card p-8">
                  <h2 className="text-xl font-extrabold text-ink">
                    {isId ? 'Event Tidak Ditemukan' : 'Event Not Found'}
                  </h2>
                  <p className="mt-2 text-sm text-muted">
                    {isId
                      ? 'Tautan event mungkin sudah kedaluwarsa atau event telah dihapus.'
                      : 'This event link may be outdated or the event has been removed.'}
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
                  >
                    <span>{isId ? 'Tutup' : 'Close'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                {/* ================= STAGE 1: EVENT DETAIL & TICKETS ================= */}
                {stage === 'detail' && (
                  <motion.div
                    key="purchase-stage-detail"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="grid items-start gap-7 lg:grid-cols-[1.18fr_0.82fr] lg:gap-8"
                  >
                    {/* Left Column: Event Content */}
                    <div className="space-y-6">
                      <div className="overflow-hidden rounded-[24px] border border-border bg-surface">
                        <EventCover event={event} aspectClassName="aspect-[16/9]" />
                        <div className="p-5 sm:p-7">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                            <span
                              className={`inline-flex items-center rounded-full px-3 py-1 ${statusBadge.className}`}
                            >
                              {isId ? statusBadge.labelId : statusBadge.label}
                            </span>
                            <span className="inline-flex items-center rounded-full bg-surface2 px-3 py-1 text-ink">
                              {event.category}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-surface2 px-3 py-1 text-muted capitalize">
                              <Globe2 className="h-3 w-3" aria-hidden="true" />
                              {event.format}
                            </span>
                          </div>

                          <h1 className="mt-4 text-[clamp(1.75rem,3.2vw,2.6rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink">
                            {event.title}
                          </h1>

                          <div className="mt-5 grid gap-3 border-t border-border pt-5 sm:grid-cols-2">
                            <div className="flex items-start gap-3">
                              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                                <Calendar className="h-4.5 w-4.5" aria-hidden="true" />
                              </span>
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                  {isId ? 'Tanggal & Waktu' : 'Date & Time'}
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
                                  {isId ? 'Lokasi' : 'Location'}
                                </p>
                                <p className="text-sm font-bold text-ink">{event.venue}</p>
                                <p className="text-xs text-muted">{event.city}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {event.seatmapLayout && event.seatmapLayout.zones.length > 0 && (
                        <Suspense fallback={null}>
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
                        </Suspense>
                      )}

                      {/* About & Highlights */}
                      <section className="tixfly-card p-5 sm:p-7">
                        <h2 className="text-lg font-extrabold tracking-tight text-ink">
                          {isId ? 'Tentang Event Ini' : 'About This Event'}
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                          {event.description}
                        </p>

                        {event.highlights.length > 0 && (
                          <div className="mt-5 border-t border-border pt-5">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                              {isId ? 'Highlight Event' : 'Event Highlights'}
                            </h3>
                            <ul className="mt-3 space-y-2">
                              {event.highlights.map((item) => (
                                <li
                                  key={item}
                                  className="flex items-start gap-2.5 text-sm text-ink/90"
                                >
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

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface2 text-ink">
                              <Users className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                                {isId ? 'Penyelenggara' : 'Hosted by'}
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
                                    ? event.addonQuantities?.[addonId] ??
                                      addon.defaultQuantity ??
                                      1
                                    : null;
                                return (
                                  <span
                                    key={addonId}
                                    className="inline-flex items-center gap-1 rounded-full bg-surface2 px-3 py-1 text-[11px] font-semibold text-ink"
                                  >
                                    <Sparkles
                                      className="h-3 w-3 text-brand dark:text-lime"
                                      aria-hidden="true"
                                    />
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
                        <section className="tixfly-card p-5 sm:p-7">
                          <h2 className="text-lg font-extrabold tracking-tight text-ink">
                            {isId ? 'Jadwal Acara' : 'Event Schedule'}
                          </h2>
                          <div className="mt-4 divide-y divide-border">
                            {event.schedule.map((slot, idx) => (
                              <div
                                key={`${slot.time}-${idx}`}
                                className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between"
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
                        <section className="tixfly-card p-5 sm:p-7">
                          {event.faqs.length > 0 && (
                            <>
                              <h2 className="text-lg font-extrabold tracking-tight text-ink">
                                {isId ? 'Pertanyaan Umum' : 'Frequently Asked Questions'}
                              </h2>
                              <div className="mt-3 divide-y divide-border">
                                {event.faqs.map((faq, idx) => {
                                  const open = openFaq === idx;
                                  return (
                                    <div key={faq.question} className="py-3">
                                      <button
                                        type="button"
                                        onClick={() => setOpenFaq(open ? null : idx)}
                                        aria-expanded={open}
                                        className="flex w-full items-center justify-between gap-4 py-1 text-left text-sm font-bold text-ink hover:text-brand"
                                      >
                                        <span>{faq.question}</span>
                                        <ChevronDown
                                          className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                                            open ? 'rotate-180 text-brand' : ''
                                          }`}
                                        />
                                      </button>
                                      {open && (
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
                            <div
                              className={
                                event.faqs.length > 0 ? 'mt-5 border-t border-border pt-5' : ''
                              }
                            >
                              <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
                                {isId ? 'Syarat & Ketentuan' : 'Terms & Entry Policy'}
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
                    <aside className="lg:sticky lg:top-0">
                      <div className="tixfly-card p-5 sm:p-6">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                            <TicketIcon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div>
                            <h2 className="text-lg font-extrabold tracking-tight text-ink">
                              {isId ? 'Pilih Tiket' : 'Select Tickets'}
                            </h2>
                            <p className="text-xs text-muted tabular-nums">
                              {isPurchasable
                                ? `${totalRemaining.toLocaleString('id-ID')} ${isId ? 'tiket tersedia' : 'passes available'}`
                                : isId
                                  ? 'Penjualan tiket ditutup'
                                  : 'Ticket sales closed'}
                            </p>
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
                                    {tier.price === 0
                                      ? isId
                                        ? 'Gratis'
                                        : 'Free'
                                      : formatIDR(tier.price)}
                                  </span>
                                </div>

                                <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                                  <span className="text-[11px] font-semibold text-muted tabular-nums">
                                    {left === 0
                                      ? isId
                                        ? 'Habis'
                                        : 'Sold out'
                                      : left < 50
                                        ? isId
                                          ? `Sisa ${left} tiket`
                                          : `Only ${left} left`
                                        : isId
                                          ? `Sisa ${left.toLocaleString('id-ID')}`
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
                            <span>
                              Subtotal ({selectedCount}{' '}
                              {isId
                                ? 'tiket'
                                : selectedCount === 1
                                  ? 'ticket'
                                  : 'tickets'}
                              )
                            </span>
                            <span className="font-semibold text-ink tabular-nums">
                              <AnimatedNumber
                                value={subtotal}
                                format={(v) => formatIDR(Math.round(v))}
                              />
                            </span>
                          </div>

                          {selectedCount > 0 && (
                            <div className="flex items-center justify-between text-xs text-muted">
                              <span>
                                {isId ? 'Biaya layanan & pembayaran' : 'Service & payment fee'}{' '}
                                {event.feeResponsibility === 'creator'
                                  ? isId
                                    ? '(ditanggung organizer)'
                                    : '(covered by host)'
                                  : ''}
                              </span>
                              <span className="font-semibold text-ink tabular-nums">
                                {event.feeResponsibility === 'creator'
                                  ? 'Rp0'
                                  : formatIDR(fees.totalFees)}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between border-t border-border pt-3">
                            <span className="text-sm font-bold text-ink">
                              {isId ? 'Estimasi Total' : 'Estimated Total'}
                            </span>
                            <span className="text-xl font-extrabold text-brand tabular-nums dark:text-lime">
                              <AnimatedNumber
                                value={buyerTotal}
                                format={(v) => formatIDR(Math.round(v))}
                              />
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!isPurchasable || selectedCount === 0}
                          onClick={handleGoToCheckout}
                          className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                        >
                          <span>
                            {!isPurchasable
                              ? event.status === 'sold-out'
                                ? isId
                                  ? 'Tiket Habis'
                                  : 'Sold Out'
                                : isId
                                  ? 'Event Selesai'
                                  : 'Event Ended'
                              : isId
                                ? 'Lanjut ke Guest Checkout'
                                : 'Continue to Guest Checkout'}
                          </span>
                          {isPurchasable && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                        </button>

                        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
                          <ShieldCheck
                            className="h-4 w-4 text-brand dark:text-lime"
                            aria-hidden="true"
                          />
                          <span>
                            {isId
                              ? 'Tanpa akun · E-tiket QR langsung terbit'
                              : 'No account needed · Instant QR e-ticket delivery'}
                          </span>
                        </div>
                      </div>
                    </aside>
                  </motion.div>
                )}

                {/* ================= STAGE 2: GUEST CHECKOUT ================= */}
                {stage === 'checkout' && (
                  <motion.form
                    key="purchase-stage-checkout"
                    onSubmit={handleCheckoutSubmit}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-6"
                  >
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${categoryTemplate.accentBgClass} ${categoryTemplate.accentTextClass} ${categoryTemplate.accentBorderClass}`}
                      >
                        <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {event.category} ·{' '}
                        {isId ? categoryTemplate.badgeId : categoryTemplate.badgeEn}
                      </span>
                      <h2 className="mt-2.5 text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">
                        {isId ? 'Form Pembelian Tiket' : 'Ticket Registration & Checkout'}
                      </h2>
                      <p className="mt-1 text-sm text-muted">
                        {isId
                          ? 'Tanpa wajib buat akun. E-tiket QR unik langsung terbit setelah pembayaran dikonfirmasi.'
                          : 'No account or password needed. Your unique QR e-tickets will be issued immediately after payment.'}
                      </p>
                    </div>

                    <div className="grid items-start gap-7 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
                      {/* Left: Buyer Info + Dynamic Fields + Payment Method */}
                      <div className="space-y-5">
                        <section className="tixfly-card p-5 sm:p-7">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-soft-purple text-brand dark:text-white">
                              <User className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                              <h3 className="text-base font-extrabold text-ink">
                                {isId ? 'Data Pemesan Utama' : 'Primary Buyer Contact'}
                              </h3>
                              <p className="text-xs text-muted">
                                {isId
                                  ? 'E-tiket QR dan bukti pembayaran dikirim ke email ini.'
                                  : 'Tickets and receipts will be linked to this email address.'}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 space-y-4">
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

                        {activeFields.length > 0 && (
                          <section
                            className={`tixfly-card border p-5 sm:p-7 ${categoryTemplate.accentBorderClass}`}
                          >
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
                                <h3 className="mt-0.5 text-base font-extrabold text-ink">
                                  {isId ? categoryTemplate.titleId : categoryTemplate.titleEn}
                                </h3>
                                <p className="mt-0.5 text-xs text-muted">
                                  {isId ? categoryTemplate.subtitleId : categoryTemplate.subtitleEn}
                                </p>
                              </div>
                            </div>

                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
                                        {field.required && (
                                          <span className="ml-1 text-brand dark:text-lime">*</span>
                                        )}
                                      </span>
                                    </label>
                                  );
                                }

                                if (
                                  field.type === 'select' &&
                                  field.options &&
                                  field.options.length > 0
                                ) {
                                  return (
                                    <div key={field.id} className="block">
                                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                                        {label} {field.required ? '*' : ''}
                                      </span>
                                      <PillDropdown
                                        ariaLabel={label}
                                        value={String(val || field.options[0])}
                                        onChange={(nextVal) =>
                                          setFieldValues((prev) => ({
                                            ...prev,
                                            [field.id]: nextVal,
                                          }))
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
                                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                                        {label} {field.required ? '*' : ''}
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
                                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                                      {label} {field.required ? '*' : ''}
                                    </span>
                                    <input
                                      type={
                                        field.type === 'date'
                                          ? 'date'
                                          : field.type === 'tel'
                                            ? 'tel'
                                            : 'text'
                                      }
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
                          </section>
                        )}

                        <section className="tixfly-card p-5 sm:p-7">
                          <h3 className="text-base font-extrabold text-ink">
                            {isId ? 'Metode Pembayaran' : 'Payment Method'}
                          </h3>
                          <p className="mt-1 text-xs text-muted">
                            {isId
                              ? 'Pembayaran simulasi pada tahap berikutnya — tidak ada tagihan sungguhan.'
                              : 'You will complete a simulated payment on the next step — no real charge is made.'}
                          </p>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
                                  <p className="mt-2.5 text-sm font-bold text-ink">{opt.label}</p>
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
                      <aside className="lg:sticky lg:top-0">
                        <div className="tixfly-card overflow-hidden">
                          <div className="flex gap-4 border-b border-border p-5">
                            <div className="w-24 shrink-0 overflow-hidden rounded-xl">
                              <EventCover event={event} aspectClassName="aspect-[4/3]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                                {event.category}
                              </p>
                              <h3 className="mt-0.5 text-sm font-extrabold leading-snug text-ink line-clamp-2">
                                {event.title}
                              </h3>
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

                          <div className="p-5 sm:p-6">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                              {isId ? 'Ringkasan Tiket' : 'Ticket Summary'}
                            </h4>
                            <div className="mt-3 space-y-2.5">
                              {selectedItems.map((line) => (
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
                                  Subtotal ({selectedCount}{' '}
                                  {isId
                                    ? 'tiket'
                                    : selectedCount === 1
                                      ? 'pass'
                                      : 'passes'}
                                  )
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
                                  {event.feeResponsibility === 'creator'
                                    ? 'Rp0'
                                    : formatIDR(fees.platformFee)}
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
                                  {event.feeResponsibility === 'creator'
                                    ? 'Rp0'
                                    : formatIDR(fees.gatewayFee)}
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
                    </div>
                  </motion.form>
                )}

                {/* ================= STAGE 3: PAYMENT & LIQUID HOLD ================= */}
                {stage === 'payment' && order && (
                  <motion.div
                    key="purchase-stage-payment"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto max-w-[1060px]"
                  >
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                          Order {order.id}
                        </p>
                        <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink">
                          {isId ? 'Selesaikan Pembayaran' : 'Complete Payment'}
                        </h2>
                      </div>

                      <div className="inline-flex items-center gap-2 rounded-full bg-soft-purple px-4 py-1.5 text-xs font-bold text-brand tabular-nums dark:text-white">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isId ? 'Selesaikan dalam' : 'Complete within'} {mm}:{ss}
                        </span>
                      </div>
                    </div>

                    <div className="grid items-start gap-7 lg:grid-cols-[1.15fr_0.85fr]">
                      <div className="tixfly-card p-5 sm:p-7">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-muted">
                            {isId ? 'Total Pembayaran' : 'Amount Due'}
                          </span>
                          <p className="text-2xl font-extrabold text-ink tabular-nums">
                            {formatIDR(order.buyerTotal)}
                          </p>
                        </div>

                        {order.status === 'failed' && (
                          <div className="mt-4 flex items-start gap-3 rounded-[16px] border border-red-500/30 bg-soft-red p-4 text-xs text-ink">
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                            <div>
                              <p className="font-bold">
                                {isId
                                  ? 'Percobaan pembayaran sebelumnya dibatalkan.'
                                  : 'Previous payment attempt failed or cancelled.'}
                              </p>
                              <p className="mt-0.5 text-muted">
                                {isId
                                  ? 'Anda dapat mencoba lagi menggunakan metode mana pun di bawah ini.'
                                  : 'You can retry the payment simulation below using any method.'}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Sliding Pill Payment Method Tabs */}
                        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-surface2/70 p-1.5 sm:grid-cols-4">
                          {METHOD_TABS.map((tab) => {
                            const Icon = tab.Icon;
                            const active = order.paymentMethod === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() => handleMethodChange(tab.id)}
                                className={`relative flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                                  active ? 'text-white' : 'text-ink/80 hover:text-brand'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="purchase-payment-method-pill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-xl bg-brand shadow-xs"
                                  />
                                )}
                                <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                                <span className="relative z-10 truncate">{tab.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Active Payment Channel Panel */}
                        <div className="mt-5 rounded-[20px] border border-border bg-surface2/55 p-5 sm:p-6">
                          {order.paymentMethod === 'qris' && (
                            <div className="flex flex-col items-center text-center">
                              <div className="rounded-[20px] border border-border bg-white p-4 shadow-sm">
                                <QRCodeSVG
                                  value={`TIXFLY-QRIS|${order.id}|${order.buyerTotal}`}
                                  size={172}
                                  level="M"
                                />
                              </div>
                              <p className="mt-4 text-sm font-bold text-ink">
                                {isId
                                  ? 'Scan dengan aplikasi QRIS mana saja'
                                  : 'Scan with any QRIS-supported app'}
                              </p>
                              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                                {isId
                                  ? 'Mendukung GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin’ by Mandiri, dan seluruh mobile banking.'
                                  : 'Supports GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin’ by Mandiri, and other mobile banking apps.'}
                              </p>
                            </div>
                          )}

                          {order.paymentMethod === 'va' && (
                            <div className="space-y-4">
                              <div className="flex flex-wrap gap-2">
                                {VA_BANKS.map((bank) => (
                                  <button
                                    key={bank}
                                    type="button"
                                    onClick={() => handleChannelChange(bank)}
                                    className={`h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                                      order.paymentChannel === bank
                                        ? 'border-brand bg-soft-purple text-brand dark:text-white'
                                        : 'border-border bg-surface text-ink hover:border-brand/40'
                                    }`}
                                  >
                                    {bank.replace(' Virtual Account', '')}
                                  </button>
                                ))}
                              </div>

                              <div className="rounded-[16px] border border-border bg-surface p-4">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                                  {order.paymentChannel}
                                </p>
                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <p className="text-xl font-extrabold tracking-wide text-ink tabular-nums">
                                    {vaNumber}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(vaNumber.replace(/\s/g, ''), 'Virtual Account number')
                                    }
                                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface2 px-3.5 text-xs font-semibold text-ink hover:border-brand hover:text-brand"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>{isId ? 'Salin' : 'Copy'}</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {order.paymentMethod === 'ewallet' && (
                            <div className="space-y-4">
                              <div className="flex flex-wrap gap-2">
                                {EWALLETS.map((wallet) => (
                                  <button
                                    key={wallet}
                                    type="button"
                                    onClick={() => handleChannelChange(wallet)}
                                    className={`h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                                      order.paymentChannel === wallet
                                        ? 'border-brand bg-soft-purple text-brand dark:text-white'
                                        : 'border-border bg-surface text-ink hover:border-brand/40'
                                    }`}
                                  >
                                    {wallet}
                                  </button>
                                ))}
                              </div>
                              <p className="text-xs leading-relaxed text-muted">
                                {isId
                                  ? `Permintaan pembayaran ke ${order.paymentChannel} siap diproses. Tahan tombol konfirmasi di bawah untuk menyelesaikan pembayaran simulasi.`
                                  : `A simulated push payment request to ${order.paymentChannel} is ready. Hold the confirm button below to complete this prototype payment.`}
                              </p>
                            </div>
                          )}

                          {order.paymentMethod === 'card' && (
                            <div className="rounded-[16px] border border-border bg-surface p-4">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                                Sandbox Test Card
                              </p>
                              <p className="mt-1.5 text-base font-extrabold tracking-widest text-ink tabular-nums">
                                4242 •••• •••• 4242
                              </p>
                              <p className="mt-1 text-xs text-muted">
                                Exp 12/29 · CVV 424 · No real card charged
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Interactive Sandbox Confirmation with Liquid Hold */}
                        <div className="mt-5 rounded-[18px] border border-brand/25 bg-soft-purple/50 p-4">
                          <div className="flex items-start gap-2.5 text-xs text-ink">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-lime" />
                            <p className="leading-relaxed">
                              <strong>
                                {isId ? 'Simulasi Pembayaran Interaktif:' : 'Interactive Payment Simulation:'}
                              </strong>{' '}
                              {isId
                                ? 'Tahan tombol konfirmasi di bawah untuk memverifikasi pembayaran, memperbarui kuota tiket, dan menerbitkan E-Ticket QR.'
                                : 'Hold confirm below to simulate a verified payment, update ticket quotas, and mint your unique QR e-tickets.'}
                            </p>
                          </div>

                          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                            <HoldToConfirmButton
                              label={
                                isId ? 'Konfirmasi Pembayaran' : 'Confirm Payment (Simulate)'
                              }
                              loadingLabel={
                                isId ? 'Memverifikasi Pembayaran...' : 'Verifying Payment...'
                              }
                              holdHint={
                                isId ? 'Tahan untuk konfirmasi bayar' : 'Hold to confirm payment'
                              }
                              loading={processing}
                              onConfirm={handleSimulateSuccess}
                              variant="brand"
                              size="lg"
                              fullWidth
                              className="flex-1"
                              icon={<CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
                            />

                            <button
                              type="button"
                              disabled={processing}
                              onClick={handleSimulateFail}
                              className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-surface px-5 text-xs font-semibold text-muted transition-colors hover:border-red-500/40 hover:text-red-500 disabled:opacity-50"
                            >
                              {isId ? 'Simulasi Gagal' : 'Simulate Failed'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right: Order Breakdown */}
                      <aside className="tixfly-card p-5 sm:p-6">
                        <h3 className="text-base font-extrabold text-ink">
                          {isId ? 'Detail Pesanan' : 'Order Details'}
                        </h3>
                        <p className="mt-1 text-xs font-semibold text-ink">{order.eventTitle}</p>
                        <p className="mt-0.5 text-xs text-muted tabular-nums">
                          {order.eventDate} · {order.eventVenue}, {order.eventCity}
                        </p>

                        <div className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm">
                          {order.items.map((line) => (
                            <div
                              key={line.ticketCategoryId}
                              className="flex justify-between gap-3"
                            >
                              <span className="text-ink/90">
                                {line.quantity}× {line.ticketName}
                              </span>
                              <span className="shrink-0 font-bold text-ink tabular-nums">
                                {formatIDR(line.lineTotal)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs text-muted">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span className="font-semibold text-ink tabular-nums">
                              {formatIDR(order.subtotal)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>
                              {isId ? 'Biaya' : 'Fees'}{' '}
                              {order.feeResponsibility === 'creator'
                                ? isId
                                  ? '(ditanggung organizer)'
                                  : '(covered by host)'
                                : ''}
                            </span>
                            <span className="font-semibold text-ink tabular-nums">
                              {order.feeResponsibility === 'creator'
                                ? 'Rp0'
                                : formatIDR(order.totalFees)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between border-t border-border pt-3 text-sm font-bold text-ink">
                            <span>Total</span>
                            <span className="text-xl font-extrabold text-brand tabular-nums dark:text-lime">
                              {formatIDR(order.buyerTotal)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-5 rounded-[14px] bg-surface2/70 p-4 text-xs">
                          <p className="font-bold text-ink">
                            {isId ? 'Dikirim ke' : 'Delivered to'}
                          </p>
                          <p className="mt-1 text-muted">{order.buyer.fullName}</p>
                          <p className="text-muted">{order.buyer.email}</p>
                          {order.buyer.jerseySize && (
                            <p className="mt-1 text-muted">
                              Jersey Size: {order.buyer.jerseySize}
                            </p>
                          )}
                        </div>
                      </aside>
                    </div>
                  </motion.div>
                )}

                {/* ================= STAGE 4: MINTED 3D HOLOGRAPHIC E-TICKET ================= */}
                {stage === 'ticket' && activeTicket && order && (
                  <motion.div
                    key="purchase-stage-ticket"
                    initial={{ opacity: 0, scale: 0.97, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="mx-auto max-w-3xl pb-4"
                  >
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 rounded-full bg-soft-lime px-4 py-1.5 text-xs font-bold text-[#2D6A00] dark:text-lime">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isId
                            ? 'Pembayaran Terkonfirmasi · Siap Masuk Venue'
                            : 'Payment Confirmed · Ready for Entry'}
                        </span>
                      </div>

                      <span className="text-xs font-semibold text-muted tabular-nums">
                        Order {order.id}
                      </span>
                    </div>

                    {mintedTickets.length > 1 && (
                      <div className="mb-5 flex flex-wrap items-center gap-2">
                        <span className="mr-1 text-xs font-bold uppercase tracking-wider text-muted">
                          Passes ({mintedTickets.length}):
                        </span>
                        {mintedTickets.map((t, idx) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTicketIndex(idx)}
                            className={`relative h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                              idx === activeTicketIndex
                                ? 'text-white'
                                : 'border border-border bg-surface text-ink hover:border-brand/40'
                            }`}
                          >
                            {idx === activeTicketIndex && (
                              <motion.span
                                layoutId="modal-ticket-switcher-pill"
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className="absolute inset-0 rounded-full bg-brand shadow-xs"
                              />
                            )}
                            <span className="relative z-10">
                              Pass {idx + 1} · {t.ticketName}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Digital E-Ticket Pass with 3D Tilt & Holographic VIP Foil */}
                    <motion.section
                      ref={passRef}
                      onPointerMove={handlePassPointerMove}
                      onPointerLeave={handlePassPointerLeave}
                      style={
                        prefersReducedMotion
                          ? undefined
                          : { rotateX, rotateY, transformPerspective: 1100 }
                      }
                      className="relative overflow-hidden rounded-[26px] border border-border bg-surface shadow-[0_24px_56px_-22px_rgba(96,67,232,0.32)] will-change-transform"
                    >
                      {!prefersReducedMotion && (
                        <motion.div
                          aria-hidden="true"
                          style={{ background: foilBg, opacity: smoothFoilOpacity }}
                          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] mix-blend-soft-light dark:mix-blend-screen"
                        />
                      )}

                      <div className="relative">
                        <EventCover
                          event={{
                            title: activeTicket.eventTitle,
                            coverImage: activeTicket.eventCoverImage,
                            posterTheme: activeTicket.eventPosterTheme,
                            category: activeTicket.eventCategory,
                            displayDate: activeTicket.eventDate,
                            city: activeTicket.eventCity,
                          }}
                          aspectClassName="aspect-[21/9]"
                        />
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-[#120D2D]/90 via-[#171236]/45 to-transparent"
                          aria-hidden="true"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
                              <TicketIcon className="h-3 w-3" aria-hidden="true" />
                              Valid Entry Pass
                            </span>
                            <span className="text-xs font-semibold text-white/90 tabular-nums">
                              Pass {activeTicket.sequenceNumber} of {activeTicket.totalInOrder}
                            </span>
                          </div>
                          <h2 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                            {activeTicket.eventTitle}
                          </h2>
                          <p className="mt-1 text-sm font-semibold text-lime">
                            {activeTicket.ticketName}
                          </p>
                        </div>
                      </div>

                      {/* Perforation divider */}
                      <div className="relative flex items-center">
                        <span
                          className="absolute -left-3 h-6 w-6 rounded-full border border-border bg-bg"
                          aria-hidden="true"
                        />
                        <div className="w-full border-t-2 border-dashed border-border" />
                        <span
                          className="absolute -right-3 h-6 w-6 rounded-full border border-border bg-bg"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="grid items-center gap-7 p-5 sm:grid-cols-[0.85fr_1.15fr] sm:p-7">
                        <div className="flex flex-col items-center text-center">
                          <div className="rounded-[22px] border border-border bg-white p-4 shadow-xs">
                            <QRCodeSVG value={activeTicket.qrValue} size={164} level="H" />
                          </div>
                          <div className="mt-3.5 flex items-center gap-2">
                            <span className="text-sm font-extrabold tracking-wide text-ink tabular-nums">
                              {activeTicket.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(activeTicket.id, 'Ticket ID')}
                              aria-label="Copy ticket ID"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface2 text-ink transition-colors hover:border-brand hover:text-brand"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-1 text-[11px] text-muted">
                            {isId
                              ? 'Tunjukkan kode QR unik ini di gate venue'
                              : 'Present this unique QR code at the venue gate'}
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                                <User className="h-3 w-3" />
                                {isId ? 'Peserta' : 'Attendee'}
                              </p>
                              <p className="mt-1 text-sm font-bold text-ink">
                                {activeTicket.holderName}
                              </p>
                              <p className="text-xs text-muted">{activeTicket.holderEmail}</p>
                            </div>

                            <div>
                              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                                Order ID
                              </p>
                              <p className="mt-1 text-sm font-bold text-ink tabular-nums">
                                {activeTicket.orderId}
                              </p>
                              {activeTicket.jerseySize && (
                                <p className="text-xs text-muted">
                                  Jersey Size: {activeTicket.jerseySize}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                            <div>
                              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                                <Calendar className="h-3 w-3" />
                                {isId ? 'Tanggal & Waktu' : 'Date & Time'}
                              </p>
                              <p className="mt-1 text-sm font-bold text-ink tabular-nums">
                                {activeTicket.eventDate}
                              </p>
                              <p className="text-xs text-muted tabular-nums">
                                {activeTicket.eventTime}
                              </p>
                            </div>

                            <div>
                              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                                <MapPin className="h-3 w-3" />
                                Venue
                              </p>
                              <p className="mt-1 text-sm font-bold text-ink">
                                {activeTicket.eventVenue}
                              </p>
                              <p className="text-xs text-muted">{activeTicket.eventCity}</p>
                            </div>
                          </div>

                          {activeTicket.customMeta && activeTicket.customMeta.length > 0 && (
                            <div className="border-t border-border pt-4">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                                {activeTicket.eventCategory} · Pass Details
                              </p>
                              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                {activeTicket.customMeta.slice(0, 4).map((meta) => (
                                  <div
                                    key={meta.fieldId}
                                    className="rounded-xl border border-border bg-surface2/60 px-3 py-2 text-xs"
                                  >
                                    <p className="truncate text-[10px] font-bold uppercase tracking-wider text-muted">
                                      {meta.label}
                                    </p>
                                    <p className="mt-0.5 truncate font-bold text-ink">
                                      {meta.value}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="border-t border-border pt-3 text-xs text-muted">
                            {isId ? 'Dibayar via' : 'Paid via'}{' '}
                            <strong className="text-ink">{order.paymentChannel}</strong> ·{' '}
                            {isId
                              ? 'Validasi QR sekali masuk aktif'
                              : 'Single-entry QR validation active'}
                          </div>
                        </div>
                      </div>
                    </motion.section>

                    {/* Ticket Actions */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/ticket/${order.id}`);
                        }}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Buka Halaman Cetak PDF' : 'Open Printable Ticket'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          toast.success(
                            isId
                              ? `Salinan e-tiket dikirim ulang ke ${activeTicket.holderEmail}.`
                              : `E-ticket copy simulated for ${activeTicket.holderEmail}.`,
                          )
                        }
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                      >
                        <Mail className="h-4 w-4" aria-hidden="true" />
                        <span>{isId ? 'Kirim Ulang Email' : 'Resend Email'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-11 items-center rounded-full border border-border bg-surface2 px-5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                      >
                        <span>{isId ? 'Selesai' : 'Done'}</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
