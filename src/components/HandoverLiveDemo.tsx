import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../lib/i18n';

interface SampleReservation {
  bookingNo: string;
  eventTitle: string;
  ticketItem: string;
  eventDate: string;
  originalHolder: string;
  originalPhone: string;
  handoverFee: number;
}

const SAMPLE_RESERVATIONS: SampleReservation[] = [
  {
    bookingNo: 'BRF-2026-8841',
    eventTitle: 'Brilian Fest 2024 - Bank Rakyat Indonesia',
    ticketItem: '[SHOW 19.00] VIP Festival Pass - Handover Claim',
    eventDate: '2 May 2026',
    originalHolder: 'Fathan',
    originalPhone: '08129901111',
    handoverFee: 10_000,
  },
  {
    bookingNo: 'JMF-2026-4410',
    eventTitle: 'Jakarta Music Festival 2026',
    ticketItem: 'All-Day VIP Stage Pass - Transfer Verification',
    eventDate: '18 Jul 2026',
    originalHolder: 'Raisya',
    originalPhone: '081388427319',
    handoverFee: 15_000,
  },
  {
    bookingNo: 'CC27-2027-1092',
    eventTitle: 'Creative Conference 2027',
    ticketItem: 'Executive Summit Seat B-14 - Corporate Handover',
    eventDate: '14 Oct 2027',
    originalHolder: 'Baskoro',
    originalPhone: '085677104502',
    handoverFee: 10_000,
  },
];

type DialCode = '+62' | '+65' | '+60';
const DIAL_CODES: DialCode[] = ['+62', '+65', '+60'];

interface PaymentGroup {
  id: 'ewallet' | 'digital_bank' | 'card' | 'va';
  title: string;
  options: Array<{
    id: string;
    label: string;
    badgeText: string;
    badgeColor: string;
    logoSrc: string;
  }>;
}

const PAYMENT_GROUPS: PaymentGroup[] = [
  {
    id: 'ewallet',
    title: 'E-wallet',
    options: [
      { id: 'qris', label: 'QRIS', badgeText: 'QRIS', badgeColor: '#111827', logoSrc: '/assets/payment-logos/qris.svg?v=2' },
    ],
  },
  {
    id: 'digital_bank',
    title: 'Digital Bank',
    options: [
      { id: 'jenius', label: 'Jenius Pay', badgeText: 'JENIUS', badgeColor: '#00A9E0', logoSrc: '/assets/payment-logos/jenius.svg?v=2' },
    ],
  },
  {
    id: 'card',
    title: 'Debit/ Credit Card',
    options: [
      { id: 'card', label: 'Debit/ Credit Card', badgeText: 'VISA / MC', badgeColor: '#1A1F71', logoSrc: '/assets/payment-logos/visa.svg?v=2' },
    ],
  },
  {
    id: 'va',
    title: 'Bank Transfer',
    options: [
      { id: 'maybank-va', label: 'MAYBANK - VA', badgeText: 'MAYBANK', badgeColor: '#EAB308', logoSrc: '/assets/payment-logos/maybank.svg?v=2' },
      { id: 'mandiri-va', label: 'MANDIRI - VA', badgeText: 'MANDIRI', badgeColor: '#003D79', logoSrc: '/assets/payment-logos/mandiri.svg?v=2' },
      { id: 'permata-va', label: 'PERMATA - VA', badgeText: 'PERMATA', badgeColor: '#008269', logoSrc: '/assets/payment-logos/permata.svg?v=2' },
      { id: 'btn-va', label: 'BTN - VA', badgeText: 'BTN', badgeColor: '#0055A5', logoSrc: '/assets/payment-logos/btn.svg?v=2' },
      { id: 'cimb-va', label: 'CIMB NIAGA - VA', badgeText: 'CIMB', badgeColor: '#780000', logoSrc: '/assets/payment-logos/cimb.svg?v=2' },
      { id: 'danamon-va', label: 'DANAMON - VA', badgeText: 'DANAMON', badgeColor: '#008846', logoSrc: '/assets/payment-logos/danamon.svg?v=2' },
      { id: 'bca-va', label: 'BCA - VA', badgeText: 'BCA', badgeColor: '#005FAF', logoSrc: '/assets/payment-logos/bca.svg?v=2' },
      { id: 'bni-va', label: 'BNI - VA', badgeText: 'BNI', badgeColor: '#F15A22', logoSrc: '/assets/payment-logos/bni.svg?v=2' },
      { id: 'bri-va', label: 'BRI - VA', badgeText: 'BRI', badgeColor: '#00529C', logoSrc: '/assets/payment-logos/bri.svg?v=2' },
    ],
  },
];

function maskName(rawName: string): string {
  const cleaned = rawName.trim().toUpperCase();
  if (!cleaned) return 'F***N';
  if (cleaned.length <= 2) return `${cleaned[0]}***`;
  return `${cleaned[0]}***${cleaned[cleaned.length - 1]}`;
}

function maskPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  const tail = digits.slice(-4) || '1111';
  return `*************${tail}`;
}

function maskIdNumber(rawId: string): string {
  const cleaned = rawId.trim();
  if (cleaned.length <= 6) return '••••••';
  return `${cleaned.slice(0, 4)}••••••••${cleaned.slice(-4)}`;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HandoverLiveDemo() {
  const { isId } = useLanguage();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [completed, setCompleted] = useState(false);

  // Step 1 inputs
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [bookingNo, setBookingNo] = useState(SAMPLE_RESERVATIONS[0].bookingNo);
  const [lookupDial, setLookupDial] = useState<DialCode>('+62');
  const [lookupDialOpen, setLookupDialOpen] = useState(false);
  const [lookupPhone, setLookupPhone] = useState('8129901111');

  // Step 3 inputs
  const [fullName, setFullName] = useState('');
  const [personalDial, setPersonalDial] = useState<DialCode>('+62');
  const [personalDialOpen, setPersonalDialOpen] = useState(false);
  const [personalPhone, setPersonalPhone] = useState('');
  const [email, setEmail] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Step 4 payment inputs
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    ewallet: true,
    digital_bank: true,
    card: true,
    va: true,
  });
  const [selectedMethod, setSelectedMethod] = useState('qris');
  const [secondsLeft, setSecondsLeft] = useState(900);

  const activeReservation = useMemo(() => {
    const matched = SAMPLE_RESERVATIONS.find(
      (r) => r.bookingNo.toLowerCase() === bookingNo.trim().toLowerCase(),
    );
    if (matched) return matched;
    return {
      ...SAMPLE_RESERVATIONS[selectedPresetIdx],
      bookingNo: bookingNo.trim() || SAMPLE_RESERVATIONS[0].bookingNo,
      originalPhone: lookupPhone || '8129901111',
    };
  }, [bookingNo, lookupPhone, selectedPresetIdx]);

  const orderId = useMemo(() => {
    const cleanRef = activeReservation.bookingNo.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    return `TICKET-${cleanRef}-2026042050205`;
  }, [activeReservation.bookingNo]);

  useEffect(() => {
    if (step !== 4 || completed) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 900));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, completed]);

  const applyPreset = (idx: number) => {
    const preset = SAMPLE_RESERVATIONS[idx];
    setSelectedPresetIdx(idx);
    setBookingNo(preset.bookingNo);
    setLookupPhone(preset.originalPhone.replace(/^0/, ''));
    setStep(1);
    setCompleted(false);
  };

  const resetDemo = () => {
    setStep(1);
    setCompleted(false);
    setBookingNo(SAMPLE_RESERVATIONS[0].bookingNo);
    setLookupPhone('8129901111');
    setFullName('');
    setPersonalPhone('');
    setEmail('');
    setIdNumber('');
    setAcceptedTerms(false);
    setSelectedMethod('qris');
    setSecondsLeft(900);
    toast.success(
      isId
        ? 'Simulasi Handover direset ke langkah awal.'
        : 'Handover simulation reset to Step 1.',
    );
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingNo.trim() || lookupPhone.replace(/\D/g, '').length < 6) {
      toast.error(
        isId
          ? 'Masukkan No Booking dan nomor WhatsApp minimal 6 digit.'
          : 'Please enter Booking Number and a valid WhatsApp number.',
      );
      return;
    }
    setStep(2);
  };

  const handleStep2Submit = () => {
    setStep(3);
  };

  const fillSampleAttendee = () => {
    setFullName('Nadia Kusuma');
    setPersonalPhone('81234567890');
    setEmail('nadia.kusuma@company.id');
    setIdNumber('3174085204960004');
    setAcceptedTerms(true);
  };

  const handleStep3Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || personalPhone.replace(/\D/g, '').length < 6) {
      toast.error(
        isId ? 'Lengkapi nama lengkap dan nomor WhatsApp Anda.' : 'Complete your full name and phone number.',
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error(isId ? 'Masukkan alamat email yang valid.' : 'Please enter a valid email address.');
      return;
    }
    if (idNumber.trim().length < 6) {
      toast.error(
        isId
          ? 'Masukkan Nomor KTP/ID/Passport minimal 6 karakter.'
          : 'Please enter a valid KTP / ID / Passport number.',
      );
      return;
    }
    if (!acceptedTerms) {
      toast.error(
        isId
          ? 'Centang persetujuan ketentuan transaksi terlebih dahulu.'
          : 'Please agree to the handover transaction terms first.',
      );
      return;
    }
    setSecondsLeft(900);
    setStep(4);
  };

  const handleConfirmPayment = () => {
    setCompleted(true);
    toast.success(
      isId
        ? 'Handover selesai! Tiket resmi diterbitkan ke penerima baru & tercatat di Customer Database.'
        : 'Handover completed! Ticket re-issued to verified recipient & logged to Customer Database.',
    );
  };

  const selectedMethodLabel =
    PAYMENT_GROUPS.flatMap((g) => g.options).find((o) => o.id === selectedMethod)?.label ?? 'QRIS';

  const stepsMeta = [
    { id: 1 as const, label: isId ? '01. Cek Reservasi' : '01. Lookup' },
    { id: 2 as const, label: isId ? '02. Validasi Tersamar' : '02. Masked Check' },
    { id: 3 as const, label: isId ? '03. Data Diri & S&K' : '03. Personal KYC' },
    { id: 4 as const, label: isId ? '04. Bayar & Klaim' : '04. Payment & Claim' },
  ];

  return (
    <section className="mt-12" aria-labelledby="handover-live-demo-heading">
      {/* Header row + Preset selectors */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
            {isId ? 'Simulasi Alur Handover Interaktif' : 'Interactive Handover Workflow Simulator'}
          </p>
          <h2
            id="handover-live-demo-heading"
            className="mt-1.5 text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold tracking-[-0.025em] text-ink"
          >
            {isId
              ? 'Coba Langsung 4 Tahap Serah Terima & Klaim Tiket'
              : 'Test the Live 4-Step Ticket Handover Flow'}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            {isId
              ? 'Simulasikan seluruh perjalanan penerima tiket dari pencarian No Booking, verifikasi data tersamar, pengisian KTP/Passport, hingga pilihan kanal pembayaran.'
              : 'Walk through the exact attendee handover flow: booking lookup, masked reservation preview, KTP/Passport completion, and timed payment selection.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {SAMPLE_RESERVATIONS.map((preset, idx) => (
            <button
              key={preset.bookingNo}
              type="button"
              onClick={() => applyPreset(idx)}
              className={`inline-flex h-10 items-center rounded-full border px-4 text-xs font-bold whitespace-nowrap transition-colors ${
                selectedPresetIdx === idx && !completed
                  ? 'border-brand bg-brand text-white'
                  : 'border-border bg-surface text-ink hover:border-brand/50'
              }`}
            >
              {preset.bookingNo}
            </button>
          ))}
          <button
            type="button"
            onClick={resetDemo}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-muted whitespace-nowrap transition-colors hover:border-brand hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Stepper Bar (Clean segmented buttons, no outer/inner heavy card sprawl) */}
      <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stepsMeta.map((s) => {
          const isCurrent = step === s.id && !completed;
          const isDone = completed || step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id <= step && !completed) setStep(s.id);
              }}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-xs font-bold transition-all ${
                isCurrent
                  ? 'border-brand bg-brand text-white shadow-[0_10px_24px_-12px_rgba(96,67,232,0.65)]'
                  : isDone
                    ? 'border-lime/40 bg-lime/15 text-brand dark:text-lime'
                    : 'border-border bg-surface text-muted'
              }`}
            >
              <span className="truncate">{s.label}</span>
              {isDone && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Interactive Stage Surface */}
      <div className="tixfly-card mt-6 overflow-hidden p-6 sm:p-8 lg:p-10">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.form
              key="handover-step-1"
              onSubmit={handleStep1Submit}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-xl"
            >
              <div className="border-b border-border pb-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand dark:text-lime">
                  {isId ? 'Langkah 01 · Verifikasi Awal' : 'Step 01 · Initial Lookup'}
                </p>
                <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
                  Reservation Informations
                </h3>
                <p className="mt-1.5 text-sm font-semibold text-ink">Input Reservation Detail</p>
                <p className="text-xs text-muted">Fill in Data for your Reservation</p>
              </div>

              <div className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    No Booking
                  </label>
                  <input
                    type="text"
                    value={bookingNo}
                    onChange={(e) => setBookingNo(e.target.value)}
                    placeholder="e.g. BRF-2026-8841"
                    className="h-12 w-full rounded-xl border border-border bg-surface2/60 px-4 text-sm font-semibold text-ink outline-none transition-colors focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">
                    WhatsApp Number
                  </label>
                  <div className="flex gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setLookupDialOpen((p) => !p)}
                        className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-border bg-surface2/60 px-3.5 text-sm font-bold text-ink transition-colors hover:border-brand/50"
                      >
                        <span className="tabular-nums">{lookupDial}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      </button>
                      {lookupDialOpen && (
                        <div className="absolute left-0 top-full z-20 mt-1.5 w-24 rounded-xl border border-border bg-surface p-1 shadow-lg">
                          {DIAL_CODES.map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => {
                                setLookupDial(code);
                                setLookupDialOpen(false);
                              }}
                              className="block w-full rounded-lg px-3 py-1.5 text-left text-xs font-bold tabular-nums text-ink hover:bg-soft-purple"
                            >
                              {code}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <input
                      type="tel"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="WhatsApp Number"
                      className="h-12 flex-1 rounded-xl border border-border bg-surface2/60 px-4 text-sm font-semibold tabular-nums text-ink outline-none transition-colors focus:border-brand"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-surface2/60 px-4 py-3 text-xs text-muted">
                  {isId ? 'Acara terpilih: ' : 'Matched event preview: '}
                  <span className="font-bold text-ink">{activeReservation.eventTitle}</span>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgba(96,67,232,0.65)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                >
                  <span>Submit</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.form>
          )}

          {step === 2 && (
            <motion.div
              key="handover-step-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-md text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-soft-purple px-3.5 py-1.5 text-xs font-bold text-brand dark:bg-lime/15 dark:text-lime">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Pratinjau Identitas Tersamar' : 'Masked Ownership Verification'}</span>
              </div>

              <h3 className="mt-4 text-2xl font-extrabold leading-snug tracking-tight text-ink">
                {activeReservation.eventTitle}
              </h3>
              <p className="mt-1 text-xs font-medium text-muted">
                {isId ? 'No Booking' : 'Booking Ref'}:{' '}
                <span className="font-bold tabular-nums text-ink">{activeReservation.bookingNo}</span>
              </p>

              <div className="mt-7 space-y-5 border-y border-border py-6">
                <div>
                  <p className="text-xs font-semibold text-muted">Full Name</p>
                  <p className="mt-1 text-lg font-extrabold tracking-wide text-ink">
                    {maskName(activeReservation.originalHolder)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted">Phone Number</p>
                  <p className="mt-1 text-lg font-extrabold tracking-wider tabular-nums text-ink">
                    {maskPhone(lookupPhone)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted">Date</p>
                  <p className="mt-1 text-base font-extrabold text-ink">
                    {activeReservation.eventDate}
                  </p>
                </div>
              </div>

              <div className="mt-7 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-5 text-sm font-bold text-ink transition-colors hover:border-brand/50"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Kembali' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStep2Submit}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgba(96,67,232,0.65)] transition-all hover:bg-brand-hover"
                >
                  <span>Submit</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.form
              key="handover-step-3"
              onSubmit={handleStep3Submit}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-xl"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="text-2xl font-extrabold tracking-tight text-ink">
                    Reservation Informations
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    Enter the personal information
                  </p>
                  <p className="text-xs text-muted">Fill in the details to view your ticket</p>
                </div>

                <button
                  type="button"
                  onClick={fillSampleAttendee}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-soft-purple px-4 text-xs font-bold text-brand whitespace-nowrap transition-colors hover:bg-brand hover:text-white dark:bg-lime/15 dark:text-lime dark:hover:bg-lime dark:hover:text-black"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Isi Data Contoh' : 'Fill Sample Info'}</span>
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full Name"
                    className="h-11 w-full rounded-xl border border-border bg-surface2/60 px-4 text-sm text-ink outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink">Phone Number</label>
                  <div className="flex gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setPersonalDialOpen((p) => !p)}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-surface2/60 px-3.5 text-sm font-bold text-ink"
                      >
                        <span className="tabular-nums">{personalDial}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      </button>
                      {personalDialOpen && (
                        <div className="absolute left-0 top-full z-20 mt-1.5 w-24 rounded-xl border border-border bg-surface p-1 shadow-lg">
                          {DIAL_CODES.map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => {
                                setPersonalDial(code);
                                setPersonalDialOpen(false);
                              }}
                              className="block w-full rounded-lg px-3 py-1.5 text-left text-xs font-bold tabular-nums text-ink hover:bg-soft-purple"
                            >
                              {code}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      type="tel"
                      value={personalPhone}
                      onChange={(e) => setPersonalPhone(e.target.value)}
                      placeholder="Phone Number"
                      className="h-11 flex-1 rounded-xl border border-border bg-surface2/60 px-4 text-sm tabular-nums text-ink outline-none focus:border-brand"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      className="h-11 w-full rounded-xl border border-border bg-surface2/60 px-4 text-sm text-ink outline-none focus:border-brand"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink">
                      Nomor KTP/ID/Passport
                    </label>
                    <input
                      type="text"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      placeholder="Nomor KTP/ID/Passport"
                      className="h-11 w-full rounded-xl border border-border bg-surface2/60 px-4 text-sm tabular-nums text-ink outline-none focus:border-brand"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface2/50 p-4">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#6043E8]"
                  />
                  <div className="text-xs leading-relaxed text-ink">
                    <p className="font-semibold">
                      Dengan melakukan transaksi ini, Anda menyetujui ketentuan berikut:
                    </p>
                    <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-muted">
                      <li>Transaksi tidak dapat di-refund.</li>
                      <li>
                        Transaksi ini dikenakan biaya sesuai dengan ketentuan yang berlaku oleh
                        penyelenggara.
                      </li>
                      <li>
                        Diberikan waktu untuk melakukan konfirmasi sesuai dengan batas waktu yang
                        berlaku.
                      </li>
                    </ol>
                  </div>
                </label>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-5 text-sm font-bold text-ink transition-colors hover:border-brand/50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{isId ? 'Kembali' : 'Back'}</span>
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgba(96,67,232,0.65)] transition-all hover:bg-brand-hover"
                  >
                    <span>Submit</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.form>
          )}

          {step === 4 && !completed && (
            <motion.div
              key="handover-step-4"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]"
            >
              {/* Left Column: Payment Details + Order Summary + Submit */}
              <div className="flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="rounded-2xl border border-border bg-surface2/55 p-5">
                    <h4 className="text-sm font-extrabold text-ink">Payment Details</h4>
                    <dl className="mt-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">Order ID</dt>
                        <dd className="font-mono font-bold text-ink truncate">{orderId}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">Merchant Name</dt>
                        <dd className="font-bold text-ink">TixFly</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">Event Date</dt>
                        <dd className="font-bold text-ink">{activeReservation.eventDate}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">Recipient</dt>
                        <dd className="font-bold text-ink">{fullName || 'Verified Recipient'}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-2xl border border-border bg-surface2/55 p-5">
                    <h4 className="text-sm font-extrabold text-ink">Order Summary</h4>
                    <div className="mt-3 flex items-start justify-between gap-4 border-b border-border pb-3 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{activeReservation.ticketItem}</p>
                        <p className="mt-0.5 text-muted">{activeReservation.eventTitle}</p>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-ink">
                        Rp{activeReservation.handoverFee.toLocaleString('id-ID')}.-
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm font-extrabold text-ink">
                      <span>Total Amount</span>
                      <span className="tabular-nums text-brand dark:text-lime">
                        Rp{activeReservation.handoverFee.toLocaleString('id-ID')}.-
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-5 text-sm font-bold text-ink transition-colors hover:border-brand/50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{isId ? 'Kembali' : 'Back'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPayment}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_28px_-10px_rgba(96,67,232,0.65)] transition-all hover:bg-brand-hover"
                  >
                    <span>Submit ({selectedMethodLabel})</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right Column: Expiry Banner + Payment Method Accordions */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brand px-5 py-3 text-xs font-bold text-white">
                  <span>Payment will expired at: 20 Apr 2026, 12:52:52</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 font-mono tabular-nums">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatCountdown(secondsLeft)}
                  </span>
                </div>

                <p className="mt-4 text-sm font-extrabold text-ink">Select Payment Method</p>

                <div className="mt-3 space-y-2.5">
                  {PAYMENT_GROUPS.map((group) => {
                    const isOpen = openGroups[group.id];
                    return (
                      <div
                        key={group.id}
                        className="overflow-hidden rounded-2xl border border-border bg-surface2/40"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                          }
                          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-extrabold text-ink"
                        >
                          <span className="inline-flex items-center gap-2">
                            {group.id === 'ewallet' && <Wallet className="h-3.5 w-3.5 text-brand dark:text-lime" />}
                            {group.id === 'digital_bank' && <Smartphone className="h-3.5 w-3.5 text-brand dark:text-lime" />}
                            {group.id === 'card' && <CreditCard className="h-3.5 w-3.5 text-brand dark:text-lime" />}
                            {group.id === 'va' && <Building2 className="h-3.5 w-3.5 text-brand dark:text-lime" />}
                            <span>{group.title}</span>
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 text-muted transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="grid grid-cols-1 gap-2 border-t border-border/60 p-3 sm:grid-cols-2">
                            {group.options.map((opt) => {
                              const isSelected = selectedMethod === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setSelectedMethod(opt.id)}
                                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
                                    isSelected
                                      ? 'border-brand bg-soft-purple/80 shadow-xs dark:border-lime dark:bg-lime/12'
                                      : 'border-border bg-surface hover:border-brand/40'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="inline-flex h-7 w-14 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white px-1.5">
                                      <img
                                        src={opt.logoSrc}
                                        alt={opt.label}
                                        className="max-h-4 w-auto max-w-[44px] object-contain"
                                      />
                                    </span>
                                    <span className="truncate text-xs font-bold text-ink">
                                      {opt.label}
                                    </span>
                                  </div>
                                  {isSelected && (
                                    <Check className="h-4 w-4 shrink-0 text-brand dark:text-lime" aria-hidden="true" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {completed && (
            <motion.div
              key="handover-completed"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto grid max-w-3xl gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center"
            >
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-lime/20 px-3.5 py-1.5 text-xs font-bold text-lime">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{isId ? 'Handover Berhasil · E-Ticket Terbit' : 'Handover Completed · Ticket Active'}</span>
                </div>

                <h3 className="mt-4 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  {activeReservation.eventTitle}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {isId
                    ? 'Reservasi lama telah dinonaktifkan dan tiket QR baru atas nama penerima terverifikasi siap digunakan untuk check-in gate.'
                    : 'Previous holder pass has been invalidated and a newly re-issued QR pass bound to the verified recipient is ready for gate scan.'}
                </p>

                <dl className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-border bg-surface2/55 p-4 text-xs">
                  <div>
                    <dt className="text-muted">{isId ? 'Pemegang Baru' : 'New Verified Holder'}</dt>
                    <dd className="mt-1 font-extrabold text-ink">{fullName}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">WhatsApp & Email</dt>
                    <dd className="mt-1 font-bold text-ink truncate">
                      {personalDial} {personalPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">KTP / ID / Passport</dt>
                    <dd className="mt-1 font-mono font-bold text-ink">{maskIdNumber(idNumber)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{isId ? 'Metode Pembayaran' : 'Paid Via'}</dt>
                    <dd className="mt-1 font-bold text-brand dark:text-lime">
                      {selectedMethodLabel} · Rp{activeReservation.handoverFee.toLocaleString('id-ID')}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={resetDemo}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>{isId ? 'Simulasikan Handover Lain' : 'Simulate Another Handover'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-3xl border border-border bg-white p-6 text-center text-slate-900 shadow-lg">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Verified Handover Pass</span>
                </div>
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <QrCode className="h-32 w-32 text-slate-900" aria-hidden="true" />
                </div>
                <p className="mt-4 font-mono text-xs font-bold text-slate-700">
                  {activeReservation.bookingNo}-VERIFIED
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <ArrowLeftRight className="h-3 w-3 text-brand" aria-hidden="true" />
                  <span>Synced to Customer Database</span>
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
