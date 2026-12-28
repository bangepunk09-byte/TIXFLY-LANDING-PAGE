import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Upload,
  User,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthModal } from '../components/LoginModal';
import { PlatformFeeInfoCard } from '../components/PlatformFeeInfoCard';
import { findOrganizerByEmail, registerOrganizerAccount, setCurrentOrganizerSession } from '../data/auth';
import { DEFAULT_MICROSITE_URL } from '../data/pricingConfig';

type RegStep = 'form' | 'otp' | 'google-profile';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { openLoginModal } = useAuthModal();
  const [step, setStep] = useState<RegStep>('form');

  // Shared & Manual fields
  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [picName, setPicName] = useState('');
  const [pksData, setPksData] = useState('');
  const [pksFileName, setPksFileName] = useState('');
  const [picWhatsapp, setPicWhatsapp] = useState('');
  const [micrositeUrl, setMicrositeUrl] = useState(DEFAULT_MICROSITE_URL);

  // OTP state for manual email verification
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  // Google simulated account info
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const id = window.setInterval(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendSeconds]);

  const issueOtp = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpInput('');
    setResendSeconds(30);
    toast.success(`Verification OTP sent to ${email} (Demo code: ${code})`);
  };

  const handlePksFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPksFileName(file.name);
    if (!pksData.trim()) {
      setPksData(file.name);
    }
    toast.success(`Document "${file.name}" attached.`);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      toast.error('Please enter Nama Client.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error('Please enter a valid Email for OTP verification.');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (!picName.trim()) {
      toast.error('Please enter Nama PIC.');
      return;
    }
    if (!picWhatsapp.trim()) {
      toast.error('Please enter No WhatsApp (PIC).');
      return;
    }

    issueOtp();
    setStep('otp');
  };

  const handleVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    if (otpInput.trim() !== generatedOtp) {
      toast.error('Invalid OTP code. Please check the code and try again.');
      return;
    }

    registerOrganizerAccount({
      authProvider: 'manual',
      clientName: clientName.trim(),
      email: email.trim(),
      password,
      emailVerified: true,
      picName: picName.trim(),
      pksData: pksData.trim() || undefined,
      pksFileName: pksFileName || undefined,
      picWhatsapp: picWhatsapp.trim(),
      micrositeUrl: micrositeUrl.trim() || DEFAULT_MICROSITE_URL,
    });

    toast.success('Email verified! Welcome to TixFly Event Setup.');
    navigate('/create-event');
  };

  const handleGoogleSignIn = () => {
    const demoGoogleEmail = 'client.demo@gmail.com';
    const demoGoogleName = 'Nusantara Creative Events';

    const existing = findOrganizerByEmail(demoGoogleEmail);
    if (existing && existing.picName && existing.picWhatsapp) {
      setCurrentOrganizerSession(existing.id);
      toast.success(`Signed in with Google as ${existing.email}`);
      navigate('/create-event');
      return;
    }

    setGoogleEmail(demoGoogleEmail);
    setGoogleName(demoGoogleName);
    setClientName(demoGoogleName);
    setEmail(demoGoogleEmail);
    setMicrositeUrl(DEFAULT_MICROSITE_URL);
    setStep('google-profile');
    toast.success('Google account connected. Complete your PIC details to continue.');
  };

  const handleGoogleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!picName.trim()) {
      toast.error('Please enter Nama PIC.');
      return;
    }
    if (!picWhatsapp.trim()) {
      toast.error('Please enter No WhatsApp (PIC).');
      return;
    }

    registerOrganizerAccount({
      authProvider: 'google',
      clientName: googleName || clientName || 'Google Organizer',
      email: googleEmail || email,
      emailVerified: true,
      picName: picName.trim(),
      pksData: pksData.trim() || undefined,
      pksFileName: pksFileName || undefined,
      picWhatsapp: picWhatsapp.trim(),
      micrositeUrl: micrositeUrl.trim() || DEFAULT_MICROSITE_URL,
    });

    toast.success('Profile saved! Let’s set up your event.');
    navigate('/create-event');
  };

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[108px]">
      <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <p className="text-xs font-medium text-muted">
            Already registered?{' '}
            <button
              type="button"
              onClick={openLoginModal}
              className="font-bold text-brand hover:underline dark:text-lime"
            >
              Log In
            </button>
          </p>
        </div>

        <div className="tixfly-card p-6 sm:p-9">
          {step === 'form' && (
            <>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                  Organizer &amp; Event Registration
                </p>
                <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  Create Your Organizer Account
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Register manually with Email OTP or continue quickly using your Google account.
                </p>
              </div>

              {/* Google Registration Option */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface px-6 text-sm font-bold text-ink transition-all hover:border-brand/50 hover:bg-surface2"
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>

              <div className="my-6 flex items-center gap-4 text-xs font-semibold uppercase tracking-wider text-muted">
                <span className="h-px flex-1 bg-border" />
                <span>or register manually</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Nama Client *
                  </span>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. PT Harmoni Live Nusantara"
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </div>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Email (untuk OTP Email) *
                    </span>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Password *
                    </span>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </label>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      Nama PIC *
                    </span>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        required
                        value={picName}
                        onChange={(e) => setPicName(e.target.value)}
                        placeholder="e.g. Dimas Pratama"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                      No WhatsApp (PIC) *
                    </span>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="tel"
                        required
                        value={picWhatsapp}
                        onChange={(e) => setPicWhatsapp(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none tabular-nums"
                      />
                    </div>
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Data PKS <span className="normal-case font-medium">(Optional)</span>
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <FileText className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        value={pksData}
                        onChange={(e) => setPksData(e.target.value)}
                        placeholder="Nomor PKS atau link dokumen (opsional)"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                    <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{pksFileName ? 'Attached' : 'Upload File'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.png"
                        onChange={handlePksFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                    Microsite URL
                  </span>
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="url"
                      value={micrositeUrl}
                      onChange={(e) => setMicrositeUrl(e.target.value)}
                      placeholder={DEFAULT_MICROSITE_URL}
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Default: {DEFAULT_MICROSITE_URL} (sementara default, dapat diubah nanti).
                  </p>
                </label>

                {/* Read-only Platform Fee Tiering explanation */}
                <PlatformFeeInfoCard className="mt-2" />

                <button
                  type="submit"
                  className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                >
                  <span>Send Email OTP &amp; Continue</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-purple text-brand dark:text-lime">
                  <KeyRound className="h-6 w-6" aria-hidden="true" />
                </span>
                <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
                  Verify Your Email (OTP)
                </h1>
                <p className="mt-2 text-sm text-muted">
                  Enter the 6-digit verification code sent to <strong className="text-ink">{email}</strong>.
                </p>
              </div>

              <div className="rounded-[14px] border border-brand/25 bg-soft-purple/55 px-4 py-3 text-xs text-ink">
                <p className="font-semibold">
                  Prototype OTP Code: <span className="font-extrabold tracking-widest text-brand tabular-nums dark:text-lime">{generatedOtp}</span>
                </p>
                <p className="mt-0.5 text-muted">
                  Enter this code below to complete your email verification.
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  6-Digit OTP Code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  className="h-14 w-full rounded-[14px] border border-border bg-surface2/55 text-center text-2xl font-extrabold tracking-[0.4em] text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-all hover:bg-brand-hover"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Verify &amp; Setup My Event</span>
              </button>

              <div className="flex items-center justify-between text-xs text-muted">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="font-semibold hover:text-brand"
                >
                  ← Edit Email Details
                </button>
                <button
                  type="button"
                  disabled={resendSeconds > 0}
                  onClick={issueOtp}
                  className="font-semibold text-brand disabled:opacity-45 dark:text-lime"
                >
                  {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {step === 'google-profile' && (
            <form onSubmit={handleGoogleProfileSubmit} className="space-y-4">
              <div className="flex items-start gap-3 rounded-[16px] border border-border bg-surface2/60 p-4">
                <GoogleMark />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">Connected with Google</p>
                  <p className="truncate text-xs text-muted">{googleEmail}</p>
                </div>
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-soft-lime px-2.5 py-0.5 text-[11px] font-bold text-[#2D6A00] dark:text-lime">
                  <ShieldCheck className="h-3 w-3" />
                  Verified
                </span>
              </div>

              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-ink">
                  Complete Your PIC Details
                </h1>
                <p className="mt-1.5 text-sm text-muted">
                  Just a few more details before configuring your event and recommended add-ons.
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  Nama PIC *
                </span>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    required
                    value={picName}
                    onChange={(e) => setPicName(e.target.value)}
                    placeholder="e.g. Dimas Pratama"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  No WhatsApp (PIC) *
                </span>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="tel"
                    required
                    value={picWhatsapp}
                    onChange={(e) => setPicWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none tabular-nums"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  Data PKS <span className="normal-case font-medium">(Optional)</span>
                </span>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <FileText className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      value={pksData}
                      onChange={(e) => setPksData(e.target.value)}
                      placeholder="Nomor PKS atau link dokumen (opsional)"
                      className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pksFileName ? 'Attached' : 'Upload File'}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.jpg,.png"
                      onChange={handlePksFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                  Microsite URL
                </span>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="url"
                    value={micrositeUrl}
                    onChange={(e) => setMicrositeUrl(e.target.value)}
                    placeholder={DEFAULT_MICROSITE_URL}
                    className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  Default: {DEFAULT_MICROSITE_URL}
                </p>
              </label>

              <PlatformFeeInfoCard />

              <button
                type="submit"
                className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover"
              >
                <span>Save Profile &amp; Create Event</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
