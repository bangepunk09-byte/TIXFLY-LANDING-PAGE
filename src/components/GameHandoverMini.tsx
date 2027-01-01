import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';

interface SampleReservation {
  bookingNo: string;
  eventTitle: string;
  eventDate: string;
  originalHolder: string;
  originalPhone: string;
  handoverFee: number;
}

const PRESETS: SampleReservation[] = [
  {
    bookingNo: 'BRF-2026-8841',
    eventTitle: 'Brilian Fest 2026 · VIP Pass',
    eventDate: '2 May 2026',
    originalHolder: 'Fathan',
    originalPhone: '08129901111',
    handoverFee: 10000,
  },
  {
    bookingNo: 'JMF-2026-4410',
    eventTitle: 'Jakarta Music Fest · VIP Stage',
    eventDate: '18 Jul 2026',
    originalHolder: 'Raisya',
    originalPhone: '081388427319',
    handoverFee: 15000,
  },
  {
    bookingNo: 'CC27-2027-1092',
    eventTitle: 'Creative Conference · Seat B-14',
    eventDate: '14 Oct 2027',
    originalHolder: 'Baskoro',
    originalPhone: '085677104502',
    handoverFee: 10000,
  },
];

const PAY_OPTIONS = [
  { id: 'qris', label: 'QRIS Instan', sub: 'E-Wallet / Mobile Banking' },
  { id: 'bca', label: 'BCA Virtual Account', sub: 'Konfirmasi otomatis' },
  { id: 'mandiri', label: 'Mandiri VA', sub: 'Konfirmasi otomatis' },
  { id: 'card', label: 'Kartu Debit / Kredit', sub: 'Visa · Mastercard' },
];

function maskName(name: string) {
  const s = name.trim().toUpperCase();
  if (s.length <= 2) return `${s[0] || 'F'}***`;
  return `${s[0]}***${s[s.length - 1]}`;
}

function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return `******${digits.slice(-4) || '1111'}`;
}

export function GameHandoverMini({ isId }: { isId: boolean }) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [completed, setCompleted] = useState(false);

  const [presetIdx, setPresetIdx] = useState(0);
  const [bookingNo, setBookingNo] = useState(PRESETS[0].bookingNo);
  const [lookupPhone, setLookupPhone] = useState('08129901111');

  const [fullName, setFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [email, setEmail] = useState('');
  const [ktpNo, setKtpNo] = useState('');
  const [agreed, setAgreed] = useState(false);

  const [payMethod, setPayMethod] = useState('qris');

  const active = PRESETS.find((p) => p.bookingNo === bookingNo.trim()) ?? PRESETS[presetIdx];

  const applyPreset = (idx: number) => {
    setPresetIdx(idx);
    setBookingNo(PRESETS[idx].bookingNo);
    setLookupPhone(PRESETS[idx].originalPhone);
    setStep(1);
    setCompleted(false);
  };

  const reset = () => {
    applyPreset(0);
    setFullName('');
    setNewPhone('');
    setEmail('');
    setKtpNo('');
    setAgreed(false);
    setPayMethod('qris');
  };

  const fillExample = () => {
    setFullName('Nadia Kusuma');
    setNewPhone('081234567890');
    setEmail('nadia.kusuma@mail.id');
    setKtpNo('3174085204960004');
    setAgreed(true);
  };

  const handleStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingNo.trim() || lookupPhone.replace(/\D/g, '').length < 6) {
      toast.error(isId ? 'Isi No. Booking dan WhatsApp valid.' : 'Enter valid Booking No & Phone.');
      return;
    }
    setStep(2);
  };

  const handleStep3 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || newPhone.replace(/\D/g, '').length < 6 || ktpNo.trim().length < 6) {
      toast.error(isId ? 'Lengkapi nama, WhatsApp & No. KTP.' : 'Complete name, phone & ID number.');
      return;
    }
    if (!agreed) {
      toast.error(isId ? 'Centang persetujuan ketentuan transfer.' : 'Please accept transfer terms.');
      return;
    }
    setStep(4);
  };

  const handleFinish = () => {
    setCompleted(true);
    toast.success(
      isId
        ? 'Handover sukses! Tiket baru terbit ke penerima terverifikasi.'
        : 'Handover complete! New pass issued.',
    );
  };

  const steps = [
    { id: 1 as const, label: isId ? '1. Booking' : '1. Lookup' },
    { id: 2 as const, label: isId ? '2. Verifikasi' : '2. Verify' },
    { id: 3 as const, label: isId ? '3. Data KYC' : '3. Recipient KYC' },
    { id: 4 as const, label: isId ? '4. Bayar' : '4. Pay' },
  ];

  return (
    <div className="space-y-3.5">
      {/* Compact Top Bar: Presets + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p, idx) => (
            <button
              key={p.bookingNo}
              type="button"
              onClick={() => applyPreset(idx)}
              className={`h-8 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition ${
                presetIdx === idx && !completed
                  ? 'bg-[#6043E8] text-white'
                  : 'border border-white/12 bg-white/5 text-white/70 hover:text-white'
              }`}
            >
              {p.bookingNo}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-bold text-white/75 transition hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Slim Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((s) => {
          const isCurrent = step === s.id && !completed;
          const isDone = completed || step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                if (s.id <= step && !completed) setStep(s.id);
              }}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold transition ${
                isCurrent
                  ? 'border-[#6043E8] bg-[#6043E8] text-white'
                  : isDone
                    ? 'border-[#B6F51B]/40 bg-[#B6F51B]/12 text-[#D9FF7A]'
                    : 'border-white/10 bg-white/[0.03] text-white/45'
              }`}
            >
              <span className="truncate">{s.label}</span>
              {isDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
        {step === 1 && (
          <form onSubmit={handleStep1} className="mx-auto max-w-lg space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                {isId ? 'Cari Reservasi Pemilik Lama' : 'Find Original Reservation'}
              </h3>
              <span className="rounded-lg bg-white/8 px-2.5 py-1 text-[11px] font-bold text-[#D9FF7A]">
                {active.eventTitle}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-white/65">
                  No. Booking
                </label>
                <input
                  type="text"
                  value={bookingNo}
                  onChange={(e) => setBookingNo(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-bold text-white outline-none focus:border-[#B6F51B]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-white/65">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-bold tabular-nums text-white outline-none focus:border-[#B6F51B]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#6043E8] text-xs font-black text-white transition hover:brightness-110"
            >
              <span>{isId ? 'Lanjutkan Verifikasi' : 'Check Reservation'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
        )}

        {step === 2 && (
          <div className="mx-auto max-w-md space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#6043E8]/25 px-3 py-1 text-[11px] font-bold text-[#D9FF7A]">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{isId ? 'Privasi Pemegang Lama Tersamar' : 'Masked Holder Check'}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#0F0D22] p-3 text-center">
              <div>
                <div className="text-[10px] text-white/50">{isId ? 'Pemilik' : 'Holder'}</div>
                <div className="mt-0.5 text-sm font-black text-white">
                  {maskName(active.originalHolder)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-white/50">WhatsApp</div>
                <div className="mt-0.5 text-sm font-black tabular-nums text-white">
                  {maskPhone(lookupPhone)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-white/50">{isId ? 'Tanggal' : 'Date'}</div>
                <div className="mt-0.5 text-sm font-black text-white">{active.eventDate}</div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isId ? 'Kembali' : 'Back'}</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#6043E8] text-xs font-black text-white hover:brightness-110"
              >
                <span>{isId ? 'Benar, Isi Data Penerima' : 'Confirm & Enter KYC'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleStep3} className="mx-auto max-w-lg space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                {isId ? 'Data Penerima Baru (KYC)' : 'New Recipient KYC'}
              </h3>
              <button
                type="button"
                onClick={fillExample}
                className="inline-flex items-center gap-1 rounded-xl bg-[#B6F51B]/15 px-3 py-1.5 text-[11px] font-bold text-[#D9FF7A] hover:bg-[#B6F51B]/25"
              >
                <Sparkles className="h-3 w-3" />
                <span>{isId ? 'Isi Contoh' : 'Fill Sample'}</span>
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isId ? 'Nama Lengkap Sesuai KTP' : 'Full Name (as on ID)'}
                className="h-10 rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-semibold text-white outline-none focus:border-[#B6F51B]"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="WhatsApp (0812...)"
                className="h-10 rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-semibold tabular-nums text-white outline-none focus:border-[#B6F51B]"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="h-10 rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-semibold text-white outline-none focus:border-[#B6F51B]"
              />
              <input
                type="text"
                value={ktpNo}
                onChange={(e) => setKtpNo(e.target.value)}
                placeholder={isId ? 'Nomor KTP / Passport' : 'ID / Passport No.'}
                className="h-10 rounded-xl border border-white/15 bg-[#0F0D22] px-3 text-xs font-semibold tabular-nums text-white outline-none focus:border-[#B6F51B]"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#0F0D22]/70 px-3 py-2 text-[11px] text-white/80">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="h-4 w-4 accent-[#B6F51B]"
              />
              <span>
                {isId
                  ? 'Tiket lama otomatis hangus & dipindahkan resmi ke penerima di atas.'
                  : 'Old pass is invalidated & transferred officially to the new holder above.'}
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isId ? 'Kembali' : 'Back'}</span>
              </button>
              <button
                type="submit"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#6043E8] text-xs font-black text-white hover:brightness-110"
              >
                <span>{isId ? 'Lanjut Pembayaran' : 'Proceed to Pay'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        )}

        {step === 4 && !completed && (
          <div className="grid gap-4 sm:grid-cols-[0.9fr_1.1fr]">
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0F0D22] p-4">
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-white/60">
                  <span>Event</span>
                  <span className="font-bold text-white">{active.eventTitle}</span>
                </div>
                <div className="flex justify-between text-white/60">
                  <span>{isId ? 'Penerima' : 'Recipient'}</span>
                  <span className="font-bold text-white">{fullName || 'Verified User'}</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-black">
                  <span className="text-white/80">{isId ? 'Biaya Handover' : 'Transfer Fee'}</span>
                  <span className="text-[#D9FF7A] tabular-nums">
                    Rp{active.handoverFee.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex h-10 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#B6F51B] text-xs font-black text-[#0F0D24] hover:brightness-105"
                >
                  <span>{isId ? 'Bayar & Terbitkan Tiket' : 'Pay & Issue Pass'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {PAY_OPTIONS.map((opt) => {
                const selected = payMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPayMethod(opt.id)}
                    className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#B6F51B] bg-[#B6F51B]/12'
                        : 'border-white/10 bg-[#0F0D22] hover:border-white/25'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      {opt.id === 'qris' ? (
                        <Wallet className="h-4 w-4 text-[#D9FF7A]" />
                      ) : (
                        <CreditCard className="h-4 w-4 text-[#A78BFA]" />
                      )}
                      {selected && <CheckCircle2 className="h-3.5 w-3.5 text-[#B6F51B]" />}
                    </div>
                    <div className="mt-2">
                      <div className="text-xs font-extrabold text-white">{opt.label}</div>
                      <div className="text-[10px] text-white/55">{opt.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {completed && (
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-black text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isId ? 'Tiket Baru Aktif · Pemilik Lama Hangus' : 'New E-Ticket Active'}</span>
              </div>
              <h4 className="text-base font-black text-white">{active.eventTitle}</h4>
              <p className="text-xs text-white/70">
                {isId ? 'Pemegang Sah:' : 'Verified Holder:'}{' '}
                <strong className="text-white">{fullName || 'Nadia Kusuma'}</strong>
              </p>
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#6043E8] px-4 text-xs font-bold text-white hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isId ? 'Simulasikan Lagi' : 'Simulate Again'}</span>
              </button>
            </div>

            <div className="flex shrink-0 flex-col items-center rounded-2xl bg-white p-3.5 text-[#0F0D24]">
              <QrCode className="h-20 w-20" />
              <span className="mt-1.5 font-mono text-[10px] font-black">
                {active.bookingNo}-OK
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
