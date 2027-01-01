import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useCreateEventModal } from './CreateEventModal';
import { useLiveEventAuth } from './LiveEventAuthContext';
import { PlatformFeeInfoCard } from './PlatformFeeInfoCard';
import {
  authenticateOrganizer,
  findOrganizerByEmail,
  getCurrentOrganizer,
  logoutOrganizer,
  registerOrganizerAccount,
  setCurrentOrganizerSession,
} from '../data/auth';
import googleProfileAvatar from '../assets/images/google_profile_avatar_1798471917752.jpg';
import { DEFAULT_MICROSITE_URL } from '../data/pricingConfig';
import { useLanguage } from '../lib/i18n';
import type { OrganizerAccount } from '../types/tixfly';

type AuthModalMode = 'login' | 'register';
type RegStep = 'form' | 'otp' | 'google-profile';

interface AuthModalContextValue {
  isOpen: boolean;
  mode: AuthModalMode;
  openLoginModal: (onSuccess?: (() => void) | unknown) => void;
  openRegisterModal: (onSuccess?: (() => void) | unknown) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  mode: 'login',
  openLoginModal: () => {},
  openRegisterModal: () => {},
  closeAuthModal: () => {},
});

export function useAuthModal() {
  return useContext(AuthModalContext);
}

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

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AuthModalMode>('login');
  const [afterAuthCallback, setAfterAuthCallback] = useState<(() => void) | null>(null);

  const openLoginModal = useCallback((onSuccess?: (() => void) | unknown) => {
    setAfterAuthCallback(() => (typeof onSuccess === 'function' ? (onSuccess as () => void) : null));
    setMode('login');
    setIsOpen(true);
  }, []);

  const openRegisterModal = useCallback((onSuccess?: (() => void) | unknown) => {
    setAfterAuthCallback(() => (typeof onSuccess === 'function' ? (onSuccess as () => void) : null));
    setMode('register');
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
    setAfterAuthCallback(null);
  }, []);

  // Lock scroll & close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeAuthModal]);

  // Global interceptor so ANY <Link to="/register"> or <Link to="/login"> opens the auth modal seamlessly
  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href) return;
      if (href === '/login') {
        e.preventDefault();
        openLoginModal();
      } else if (href === '/register') {
        e.preventDefault();
        openRegisterModal();
      }
    };
    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [openLoginModal, openRegisterModal]);

  return (
    <AuthModalContext.Provider
      value={{ isOpen, mode, openLoginModal, openRegisterModal, closeAuthModal }}
    >
      {children}
      <AuthPopupModal
        isOpen={isOpen}
        mode={mode}
        onSwitchMode={setMode}
        onClose={closeAuthModal}
        onAuthSuccess={afterAuthCallback}
      />
    </AuthModalContext.Provider>
  );
}

function AuthPopupModal({
  isOpen,
  mode,
  onSwitchMode,
  onClose,
  onAuthSuccess,
}: {
  isOpen: boolean;
  mode: AuthModalMode;
  onSwitchMode: (m: AuthModalMode) => void;
  onClose: () => void;
  onAuthSuccess: (() => void) | null;
}) {
  const navigate = useNavigate();
  const { isId } = useLanguage();
  const { openCreateEventModal } = useCreateEventModal();
  const { signInWithGoogle, signOutUser, isSigningIn } = useLiveEventAuth();
  const [current, setCurrent] = useState<OrganizerAccount | null>(() =>
    getCurrentOrganizer(),
  );

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regStep, setRegStep] = useState<RegStep>('form');
  const [clientName, setClientName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [picName, setPicName] = useState('');
  const [pksData, setPksData] = useState('');
  const [pksFileName, setPksFileName] = useState('');
  const [picWhatsapp, setPicWhatsapp] = useState('');
  const [micrositeUrl, setMicrositeUrl] = useState(DEFAULT_MICROSITE_URL);

  // OTP state
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  // Google simulated info
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCurrent(getCurrentOrganizer());
      if (mode === 'register') setRegStep('form');
    }
  }, [isOpen, mode]);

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
    if (!pksData.trim()) setPksData(file.name);
    toast.success(`Document "${file.name}" attached.`);
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = authenticateOrganizer(loginEmail, loginPassword);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setCurrent(res.account);
    const cb = onAuthSuccess;
    onClose();
    toast.success(`Welcome back, ${res.account.picName}!`);
    if (cb) {
      cb();
    } else {
      navigate('/');
    }
  };

  const handleGoogleConnect = async () => {
    const fbUser = await signInWithGoogle();
    if (!fbUser || !fbUser.email) return;

    const existing = findOrganizerByEmail(fbUser.email);
    const enriched =
      existing ??
      registerOrganizerAccount({
        authProvider: 'google',
        clientName: fbUser.displayName || fbUser.email.split('@')[0] || 'TixFly User',
        email: fbUser.email,
        emailVerified: fbUser.emailVerified,
        picName: fbUser.displayName || fbUser.email.split('@')[0] || 'TixFly User',
        picWhatsapp: '',
        micrositeUrl: DEFAULT_MICROSITE_URL,
        avatarUrl: fbUser.photoURL || googleProfileAvatar,
      });
    setCurrentOrganizerSession(enriched.id);
    setCurrent(enriched);
    const cb = onAuthSuccess;
    onClose();
    if (cb) {
      cb();
    }
  };

  const handleManualRegisterSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return toast.error('Please enter Nama Client.');
    if (!email.trim() || !email.includes('@'))
      return toast.error('Please enter a valid Email for OTP verification.');
    if (password.length < 6)
      return toast.error('Password must be at least 6 characters.');
    if (!picName.trim()) return toast.error('Please enter Nama PIC.');
    if (!picWhatsapp.trim()) return toast.error('Please enter No WhatsApp (PIC).');

    issueOtp();
    setRegStep('otp');
  };

  const handleVerifyOtp = (e: FormEvent) => {
    e.preventDefault();
    if (otpInput.trim() !== generatedOtp) {
      toast.error('Invalid OTP code. Please check the code and try again.');
      return;
    }

    const account = registerOrganizerAccount({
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
    setCurrent(account);
    const cb = onAuthSuccess;
    onClose();
    toast.success('Email verified! Welcome to TixFly.');
    if (cb) {
      cb();
    } else {
      openCreateEventModal();
    }
  };

  const handleGoogleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!picName.trim()) return toast.error('Please enter Nama PIC.');
    if (!picWhatsapp.trim()) return toast.error('Please enter No WhatsApp (PIC).');

    const account = registerOrganizerAccount({
      authProvider: 'google',
      clientName: googleName || clientName || 'Google Organizer',
      email: googleEmail || email,
      emailVerified: true,
      picName: picName.trim(),
      pksData: pksData.trim() || undefined,
      pksFileName: pksFileName || undefined,
      picWhatsapp: picWhatsapp.trim(),
      micrositeUrl: micrositeUrl.trim() || DEFAULT_MICROSITE_URL,
      avatarUrl: googleProfileAvatar,
    });
    setCurrent(account);
    const cb = onAuthSuccess;
    onClose();
    toast.success('Profile saved!');
    if (cb) {
      cb();
    } else {
      openCreateEventModal();
    }
  };

  const handleLogout = () => {
    logoutOrganizer();
    void signOutUser();
    setCurrent(null);
    onClose();
  };

  const isWideModal = mode === 'register' && !current && regStep === 'form';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tixfly-auth-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Smooth GPU-composited blurred glass backdrop */}
          <motion.button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            initial={{
              backgroundColor: 'rgba(0, 0, 0, 0)',
              backdropFilter: 'blur(0px)',
            }}
            animate={{
              backgroundColor: 'rgba(0, 0, 0, 0.56)',
              backdropFilter: 'blur(14px)',
            }}
            exit={{
              backgroundColor: 'rgba(0, 0, 0, 0)',
              backdropFilter: 'blur(0px)',
            }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            style={{ willChange: 'backdrop-filter, background-color' }}
            className="absolute inset-0 cursor-default"
          />

          {/* Seamless animated modal container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 w-full max-h-[90vh] overflow-y-auto rounded-[28px] border border-border bg-surface p-6 text-ink shadow-[0_32px_80px_-20px_rgba(0,0,0,0.5)] transition-[max-width] duration-200 sm:p-8 ${
              isWideModal ? 'max-w-[600px]' : 'max-w-[440px]'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close popup"
              className="sticky float-right right-0 top-0 -mr-1 -mt-1 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface2/90 text-muted backdrop-blur-sm transition-colors hover:border-brand hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>

            <AnimatePresence mode="wait">
              {current ? (
                <motion.div
                  key="signed-in"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="py-2 text-center"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                    {isId ? 'Sudah Masuk' : 'Signed In'}
                  </p>
                  <h2
                    id="tixfly-auth-modal-title"
                    className="mt-2 text-2xl font-extrabold tracking-tight text-ink"
                  >
                    {current.clientName}
                  </h2>
                  <p className="mt-1.5 text-sm text-muted">
                    PIC: {current.picName} · {current.email}
                  </p>
                  <div className="mt-6 flex flex-col gap-2.5">
                    <Link
                      to="/organizer"
                      onClick={onClose}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
                    >
                      <span>{isId ? 'Buka Dashboard Organizer' : 'Open Organizer Dashboard'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openCreateEventModal();
                      }}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
                    >
                      <span>{isId ? 'Buat Event Baru' : 'Create New Event'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:border-red-500/40 hover:text-red-500"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>{isId ? 'Keluar' : 'Log Out'}</span>
                    </button>
                  </div>
                </motion.div>
              ) : mode === 'login' ? (
                <motion.div
                  key="login"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="pr-8">
                    <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                      {isId ? 'Portal Organizer' : 'Organizer Portal'}
                    </p>
                    <h2
                      id="tixfly-auth-modal-title"
                      className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink"
                    >
                      {isId ? 'Masuk ke TixFly' : 'Log In to TixFly'}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {isId
                        ? 'Kelola setup event, kategori tiket, dan add-on modular Anda.'
                        : 'Manage your event setup, ticket tiers, and modular add-ons.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void handleGoogleConnect()}
                    className="mt-6 inline-flex h-11 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface px-6 text-sm font-bold text-ink transition-all hover:border-brand/50 hover:bg-surface2 disabled:opacity-60"
                  >
                    <GoogleMark />
                    <span>
                      {isSigningIn
                        ? isId
                          ? 'Menghubungkan…'
                          : 'Connecting…'
                        : isId
                          ? 'Lanjutkan dengan Google'
                          : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="my-5 flex items-center gap-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <span className="h-px flex-1 bg-border" />
                    <span>{isId ? 'atau dengan email' : 'or with email'}</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                        Email
                      </span>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                        <input
                          type="email"
                          required
                          autoFocus
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="organizer@tixfly.id"
                          className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted">
                        Password
                      </span>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                        <input
                          type="password"
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </div>
                    </label>

                    <button
                      type="submit"
                      className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                    >
                      <span>{isId ? 'Masuk' : 'Log In'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginEmail('organizer@tixfly.id');
                      setLoginPassword('password123');
                    }}
                    className="mt-2.5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-soft-purple px-6 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white dark:text-white"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>{isId ? 'Isi Akun Demo Organizer' : 'Fill Demo Organizer Account'}</span>
                  </button>

                  <p className="mt-5 text-center text-xs text-muted">
                    {isId ? 'Organizer baru?' : 'New organizer?'}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setRegStep('form');
                        onSwitchMode('register');
                      }}
                      className="font-bold text-brand hover:underline dark:text-lime"
                    >
                      {isId ? 'Daftar Event Client' : 'Register Event Client'}
                    </button>
                  </p>
                </motion.div>
              ) : regStep === 'form' ? (
                <motion.div
                  key="register-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="pr-8">
                    <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
                      {isId ? 'Registrasi Organizer & Event' : 'Organizer & Event Registration'}
                    </p>
                    <h2
                      id="tixfly-auth-modal-title"
                      className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-[26px]"
                    >
                      {isId ? 'Buat Akun Organizer Anda' : 'Create Your Organizer Account'}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {isId
                        ? 'Daftar manual dengan OTP Email atau lanjutkan cepat menggunakan akun Google Anda.'
                        : 'Register manually with Email OTP or continue quickly using your Google account.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void handleGoogleConnect()}
                    className="mt-5 inline-flex h-11 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface px-6 text-sm font-bold text-ink transition-all hover:border-brand/50 hover:bg-surface2 disabled:opacity-60"
                  >
                    <GoogleMark />
                    <span>
                      {isSigningIn
                        ? isId
                          ? 'Menghubungkan…'
                          : 'Connecting…'
                        : isId
                          ? 'Lanjutkan dengan Google'
                          : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="my-5 flex items-center gap-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <span className="h-px flex-1 bg-border" />
                    <span>{isId ? 'atau daftar manual' : 'or register manually'}</span>
                    <span className="h-px flex-1 bg-border" />
                  </div>

                  <form onSubmit={handleManualRegisterSubmit} className="space-y-3.5">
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

                    <div className="grid gap-3.5 sm:grid-cols-2">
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

                    <div className="grid gap-3.5 sm:grid-cols-2">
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

                    <PlatformFeeInfoCard compact />

                    <button
                      type="submit"
                      className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover active:scale-[0.99]"
                    >
                      <span>Send Email OTP &amp; Continue</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>

                  <p className="mt-4 text-center text-xs text-muted">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => onSwitchMode('login')}
                      className="font-bold text-brand hover:underline dark:text-lime"
                    >
                      Log In
                    </button>
                  </p>
                </motion.div>
              ) : regStep === 'otp' ? (
                <motion.form
                  key="register-otp"
                  onSubmit={handleVerifyOtp}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-soft-purple text-brand dark:text-lime">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 id="tixfly-auth-modal-title" className="text-2xl font-extrabold text-ink">
                    Verify Your Email (OTP)
                  </h2>
                  <p className="text-sm text-muted">
                    Enter the 6-digit code sent to <strong className="text-ink">{email}</strong>.
                  </p>

                  <div className="rounded-[14px] border border-brand/25 bg-soft-purple/55 px-4 py-3 text-xs text-ink">
                    <p className="font-semibold">
                      Prototype OTP Code:{' '}
                      <span className="font-extrabold tracking-widest text-brand tabular-nums dark:text-lime">
                        {generatedOtp}
                      </span>
                    </p>
                  </div>

                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="h-14 w-full rounded-[14px] border border-border bg-surface2/55 text-center text-2xl font-extrabold tracking-[0.4em] text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
                  />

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
                      onClick={() => setRegStep('form')}
                      className="font-semibold hover:text-brand"
                    >
                      ← Edit Details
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
                </motion.form>
              ) : (
                <motion.form
                  key="register-google-profile"
                  onSubmit={handleGoogleProfileSubmit}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3.5"
                >
                  <div className="flex items-center gap-3 rounded-[14px] border border-border bg-surface2/60 p-3.5 pr-4">
                    <img
                      src={googleProfileAvatar}
                      alt="Google profile"
                      referrerPolicy="no-referrer"
                      className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-brand/30"
                    />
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
                    <h2 id="tixfly-auth-modal-title" className="text-2xl font-extrabold text-ink">
                      Complete Your PIC Details
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      Just fill in your PIC contact before setting up your event.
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
                        autoFocus
                        value={picName}
                        onChange={(e) => setPicName(e.target.value)}
                        placeholder="e.g. Dimas Pratama"
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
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
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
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
                          placeholder="Nomor PKS atau link (opsional)"
                          className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                        />
                      </div>
                      <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink hover:border-brand hover:text-brand">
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
                        className="h-11 w-full rounded-[12px] border border-border bg-surface2/55 pl-10 pr-4 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </label>

                  <PlatformFeeInfoCard compact />

                  <button
                    type="submit"
                    className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(96,67,232,0.7)] transition-all hover:bg-brand-hover"
                  >
                    <span>Save Profile &amp; Create Event</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
