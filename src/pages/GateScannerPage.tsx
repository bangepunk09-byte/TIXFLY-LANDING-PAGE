import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Fingerprint,
  Loader2,
  ScanFace,
  ScanLine,
  ShieldCheck,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  subscribeGatePass,
  verifyGatePass,
  type GatePassDoc,
} from '../lib/liveEventStore';

type VerificationStep = 'ticket' | 'liveness' | 'ktp' | 'verified' | 'expired';

function playVerifyBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.08 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.24);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 600);
  } catch {
    // Ignore audio restrictions on mobile browsers
  }
}

function StepPill({
  index,
  label,
  active,
  done,
}: {
  index: number;
  label: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <div
        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black transition-all ${
          done
            ? 'bg-emerald-400 text-[#0B1714]'
            : active
              ? 'bg-[#B6F51B] text-[#0F0D24] ring-4 ring-[#B6F51B]/25'
              : 'bg-white/10 text-white/45'
        }`}
      >
        {done ? <CheckCircle2 className="h-4 w-4" /> : index}
      </div>
      <span
        className={`text-[10px] font-bold tracking-wide ${
          done
            ? 'text-emerald-300'
            : active
              ? 'text-[#D9FF7A]'
              : 'text-white/40'
        }`}
      >
        {label}
      </span>
    </div>
  );
}

export function GateScannerPage() {
  const { passId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const fallbackCode = searchParams.get('code') || '';

  const [pass, setPass] = useState<GatePassDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [step, setStep] = useState<VerificationStep>('ticket');
  const [verifying, setVerifying] = useState(false);
  const hasJustVerifiedHereRef = useRef(false);

  // Liveness state
  const [livenessProgress, setLivenessProgress] = useState(0);
  const [livenessStatus, setLivenessStatus] = useState('Membuka kamera depan…');
  const [livenessCamActive, setLivenessCamActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // KTP demo scan state
  const [ktpProgress, setKtpProgress] = useState(0);
  const [ktpMatched, setKtpMatched] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLivenessCamActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (!passId || passId.length < 18 || !/^[a-zA-Z0-9_-]+$/.test(passId)) {
      setLoading(false);
      setErrorMsg('Kode link scanner tidak valid.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    const unsub = subscribeGatePass(
      passId,
      (data) => {
        setLoading(false);
        if (!data) {
          setPass(null);
          setErrorMsg('Tiket tidak ditemukan atau sudah kedaluwarsa.');
          return;
        }
        setPass(data);
        if (data.status === 'verified') {
          stopCamera();
          setStep(hasJustVerifiedHereRef.current ? 'verified' : 'expired');
        }
      },
      () => {
        setLoading(false);
        setErrorMsg('Gagal memuat data tiket. Pastikan koneksi internet aktif.');
      },
    );

    return () => unsub();
  }, [passId, stopCamera]);

  const handleFinalUnlock = useCallback(async () => {
    if (!pass || verifying || pass.status === 'verified') return;
    setVerifying(true);
    setErrorMsg(null);
    hasJustVerifiedHereRef.current = true;
    try {
      await verifyGatePass(pass.passId, 'Mobile Gate + Anti-Forgery');
      playVerifyBeep();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([80, 40, 120]);
      }
      stopCamera();
      setStep('verified');
    } catch {
      hasJustVerifiedHereRef.current = false;
      setErrorMsg('Gagal membuka gate. Silakan coba tekan tombol sekali lagi.');
    } finally {
      setVerifying(false);
    }
  }, [pass, stopCamera, verifying]);

  // Step 2: Run Face Liveness camera (with automatic seamless demo fallback)
  useEffect(() => {
    if (step !== 'liveness') {
      stopCamera();
      return;
    }

    let cancelled = false;
    setLivenessProgress(0);
    setLivenessStatus('Posisikan wajah di dalam bingkai…');

    const initFrontCam = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setLivenessCamActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        // Camera permission denied or unavailable: keep sleek demo simulation active
        setLivenessCamActive(false);
      }
    };

    void initFrontCam();

    const startedAt = Date.now();
    const durationMs = 2400;
    const interval = window.setInterval(() => {
      if (cancelled) return;
      const pct = Math.min(100, Math.round(((Date.now() - startedAt) / durationMs) * 100));
      setLivenessProgress(pct);
      if (pct < 40) {
        setLivenessStatus('Posisikan wajah di dalam bingkai…');
      } else if (pct < 80) {
        setLivenessStatus('Mendeteksi kedipan & keaslian wajah…');
      } else if (pct < 100) {
        setLivenessStatus('Mencocokkan biometrik…');
      } else {
        setLivenessStatus('Liveness terverifikasi!');
        window.clearInterval(interval);
        window.setTimeout(() => {
          if (!cancelled) {
            stopCamera();
            setStep('ktp');
          }
        }, 550);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [step, stopCamera]);

  useEffect(() => {
    if (livenessCamActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [livenessCamActive]);

  // Step 3: Run Dummy KTP Verification scan (always succeeds for demo)
  useEffect(() => {
    if (step !== 'ktp') return;
    let cancelled = false;
    setKtpProgress(0);
    setKtpMatched(false);

    const startedAt = Date.now();
    const durationMs = 2000;
    const interval = window.setInterval(() => {
      if (cancelled) return;
      const pct = Math.min(100, Math.round(((Date.now() - startedAt) / durationMs) * 100));
      setKtpProgress(pct);
      if (pct >= 100) {
        window.clearInterval(interval);
        setKtpMatched(true);
      }
    }, 55);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [step]);

  // Auto-unlock gate once KTP matches so the demo flows effortlessly
  useEffect(() => {
    if (step === 'ktp' && ktpMatched && pass && pass.status !== 'verified') {
      const t = window.setTimeout(() => {
        void handleFinalUnlock();
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [handleFinalUnlock, ktpMatched, pass, step]);

  const activeIndex = step === 'ticket' ? 1 : step === 'liveness' ? 2 : step === 'ktp' ? 3 : 4;
  const ticketCode = pass?.ticketCode || fallbackCode || 'TIX-DEMO-26';

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0918] text-white">
      {/* Handheld Scanner Top Bar */}
      <header className="flex items-center justify-between border-b border-white/10 bg-[#14112B] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B6F51B] text-[#0F0D24]">
            <ScanLine className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-black tracking-tight">TixFly Gate + Anti-Forgery</div>
            <div className="text-[11px] font-semibold text-white/55">
              South Gate · Ticket, Liveness & KTP
            </div>
          </div>
        </div>
        <span className="rounded-full border border-[#B6F51B]/35 bg-[#B6F51B]/12 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#D9FF7A]">
          LIVE
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-6">
        {loading ? (
          <div className="flex flex-col items-center py-12 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-[#B6F51B]" />
            <p className="mt-3 text-sm font-bold text-white/75">Membaca data E-Tiket…</p>
          </div>
        ) : errorMsg && !pass ? (
          <div className="rounded-3xl border border-red-500/35 bg-red-500/10 p-6 text-center">
            <XCircle className="mx-auto h-12 w-12 text-red-400" />
            <h1 className="mt-3 text-lg font-black text-white">Tiket Tidak Valid</h1>
            <p className="mt-1.5 text-sm text-white/75">{errorMsg}</p>
            <Link
              to="/event-world"
              className="mt-5 inline-flex items-center justify-center rounded-2xl bg-white/10 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-white/20"
            >
              Buka Event World
            </Link>
          </div>
        ) : pass ? (
          <div className="space-y-5">
            {/* Compact 3-Step Anti-Forgery Stepper */}
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#14112B]/90 px-4 py-3">
              <StepPill
                index={1}
                label="Tiket QR"
                active={activeIndex === 1}
                done={activeIndex > 1}
              />
              <div className={`h-0.5 flex-1 rounded-full ${activeIndex > 1 ? 'bg-emerald-400' : 'bg-white/10'}`} />
              <StepPill
                index={2}
                label="Liveness"
                active={activeIndex === 2}
                done={activeIndex > 2}
              />
              <div className={`h-0.5 flex-1 rounded-full ${activeIndex > 2 ? 'bg-emerald-400' : 'bg-white/10'}`} />
              <StepPill
                index={3}
                label="KTP"
                active={activeIndex === 3}
                done={activeIndex > 3}
              />
            </div>

            {errorMsg && (
              <div className="rounded-2xl border border-red-400/35 bg-red-500/15 px-4 py-2.5 text-center text-xs font-bold text-red-200">
                {errorMsg}
              </div>
            )}

            {/* STEP 1: Ticket Confirmed -> Start Liveness */}
            {step === 'ticket' && (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-[28px] p-6 text-center shadow-[0_24px_56px_-12px_rgba(32,12,102,0.75)]">
                  <img
                    src="/assets/aistudio/image_e4eda68c.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="relative z-10">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-[#D9FF7A] ring-2 ring-[#B6F51B]/50">
                      <Ticket className="h-8 w-8" />
                    </div>
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#D9FF7A]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Tiket Terbaca
                    </div>
                    <h1 className="mt-3 text-2xl font-black text-white">{pass.displayName}</h1>
                    <div className="mt-1 font-mono text-sm font-black tracking-[0.14em] text-[#D9FF7A]">
                      {ticketCode}
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-white/90">
                      Lanjutkan verifikasi Anti-Forgery (Face Liveness & KTP demo) untuk membuka Gate Selatan di layar game.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('liveness')}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-6 py-4 text-base font-black text-[#0F0D24] shadow-[0_12px_36px_rgba(182,245,27,0.28)] transition active:scale-[0.98]"
                >
                  <ScanFace className="h-5 w-5" />
                  <span>Mulai Liveness Check</span>
                </button>
              </div>
            )}

            {/* STEP 2: Face Liveness Check (Front Camera + Auto Demo Pass) */}
            {step === 'liveness' && (
              <div className="space-y-4">
                <div className="rounded-[28px] border border-[#B6F51B]/35 bg-[#14112B] p-6 text-center shadow-2xl">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#6043E8]/30 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#D9FF7A]">
                    <ScanFace className="h-3.5 w-3.5" />
                    Anti-Forgery · Liveness
                  </div>

                  {/* Oval Face Scanner Frame */}
                  <div className="relative mx-auto my-5 flex h-56 w-44 items-center justify-center overflow-hidden rounded-[999px] bg-[#0B0918] ring-4 ring-[#B6F51B]/75 shadow-[0_0_40px_rgba(182,245,27,0.22)]">
                    {livenessCamActive ? (
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="h-full w-full -scale-x-100 object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#2B1A72] to-[#140E30] text-[#D9FF7A]">
                        <UserCheck className="h-20 w-20 opacity-90" />
                        <span className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/60">
                          Demo Mode
                        </span>
                      </div>
                    )}

                    {/* Animated scan sweep line */}
                    <div
                      className="pointer-events-none absolute inset-x-0 h-1 bg-[#B6F51B] shadow-[0_0_16px_#B6F51B] transition-all duration-100"
                      style={{ top: `${livenessProgress}%` }}
                    />

                    {/* Subtle progress tint */}
                    {livenessProgress >= 100 && (
                      <div className="absolute inset-0 flex items-center justify-center bg-emerald-500/35 backdrop-blur-[1px]">
                        <CheckCircle2 className="h-16 w-16 text-emerald-200 drop-shadow-lg" />
                      </div>
                    )}
                  </div>

                  <p className="text-sm font-extrabold text-white">{livenessStatus}</p>
                  <div className="mx-auto mt-3 h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#B6F51B] transition-all duration-100"
                      style={{ width: `${livenessProgress}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setStep('ktp');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/8 px-5 py-3 text-xs font-extrabold text-white/85 hover:bg-white/15"
                >
                  <span>Lewati ke Verifikasi KTP</span>
                </button>
              </div>
            )}

            {/* STEP 3: Dummy e-KTP Verification (Always Matches) */}
            {step === 'ktp' && (
              <div className="space-y-4">
                <div className="rounded-[28px] border border-[#B6F51B]/35 bg-[#14112B] p-6 shadow-2xl">
                  <div className="text-center">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                      <CreditCard className="h-3.5 w-3.5" />
                      Verifikasi KTP (Demo)
                    </div>
                    <h2 className="mt-2.5 text-lg font-black text-white">
                      {ktpMatched ? 'Data KTP Cocok!' : 'Memverifikasi e-KTP…'}
                    </h2>
                  </div>

                  {/* Stylized Dummy e-KTP Card */}
                  <div className="relative mt-4 overflow-hidden rounded-2xl border border-sky-200/40 bg-gradient-to-br from-[#3B82C4] via-[#4A6EDB] to-[#3B1EA8] p-4 text-left shadow-xl">
                    <div className="flex items-center justify-between border-b border-white/25 pb-2">
                      <div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-white/85">
                          PROVINSI DKI JAKARTA
                        </div>
                        <div className="text-[10px] font-bold text-[#D9FF7A]">
                          E-KTP · DEMO VERIFIKASI
                        </div>
                      </div>
                      <Fingerprint className="h-6 w-6 text-white/80" />
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-white/20 text-white">
                        <UserCheck className="h-7 w-7" />
                      </div>
                      <div className="min-w-0 space-y-0.5 text-[11px]">
                        <div className="font-mono font-black tracking-wider text-[#D9FF7A]">
                          3171 •••• •••• 0001
                        </div>
                        <div className="truncate text-sm font-black uppercase text-white">
                          {pass.displayName}
                        </div>
                        <div className="text-[10px] font-semibold text-white/80">
                          TIKET: {ticketCode}
                        </div>
                      </div>
                    </div>

                    {/* Horizontal laser scan line while matching */}
                    {!ktpMatched && (
                      <div
                        className="pointer-events-none absolute inset-x-0 h-1 bg-[#B6F51B] shadow-[0_0_16px_#B6F51B] transition-all duration-100"
                        style={{ top: `${ktpProgress}%` }}
                      />
                    )}

                    {ktpMatched && (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-0.5 text-[10px] font-black text-[#0B1714]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>COCOK DENGAN TIKET & WAJAH</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-100 ${
                        ktpMatched ? 'bg-emerald-400' : 'bg-[#B6F51B]'
                      }`}
                      style={{ width: `${ktpProgress}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleFinalUnlock()}
                  disabled={verifying}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-6 py-4 text-base font-black text-[#0F0D24] shadow-[0_12px_36px_rgba(182,245,27,0.28)] transition active:scale-[0.98] disabled:opacity-60"
                >
                  {verifying ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                  <span>
                    {verifying ? 'Membuka Gate…' : 'Konfirmasi & Buka Gate'}
                  </span>
                </button>
              </div>
            )}

            {/* STEP 4: All Checks Passed & Gate Unlocked */}
            {step === 'verified' && (
              <div className="space-y-4">
                <div className="rounded-[28px] border border-emerald-400/50 bg-gradient-to-b from-emerald-900/45 to-[#121926] p-6 text-center shadow-2xl">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/25 text-emerald-300 ring-2 ring-emerald-400/60 shadow-[0_0_40px_rgba(16,185,129,0.3)]">
                    <CheckCircle2 className="h-12 w-12" />
                  </div>
                  <h1 className="mt-4 text-2xl font-black text-emerald-300">
                    Gate Terbuka!
                  </h1>
                  <p className="mt-1 text-xs text-white/80">
                    Semua verifikasi Anti-Forgery berhasil untuk{' '}
                    <span className="font-bold text-white">{pass.displayName}</span>.
                  </p>

                  <div className="mt-5 space-y-2 text-left text-xs font-bold">
                    <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                      <span className="text-white/85">1. Tiket QR ({ticketCode})</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Valid
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                      <span className="text-white/85">2. Face Liveness Check</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Lolos
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5">
                      <span className="text-white/85">3. Verifikasi KTP (Demo)</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Cocok
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-5 py-3.5 text-center">
                  <div className="text-xs font-black text-emerald-300">
                    Cek layar game kamu — gerbang sudah otomatis terbuka (+150 PTS)!
                  </div>
                </div>
              </div>
            )}

            {/* STEP EXPIRED: QR Already Consumed Earlier -> Hangus */}
            {step === 'expired' && (
              <div className="space-y-4">
                <div className="rounded-[28px] border border-red-500/45 bg-gradient-to-b from-red-950/65 to-[#161124] p-6 text-center shadow-2xl">
                  <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-500/20 text-red-400 ring-2 ring-red-400/60">
                    <XCircle className="h-12 w-12" />
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-red-300">
                    Tiket 1x Scan · Hangus
                  </div>
                  <h1 className="mt-3 text-2xl font-black text-white">
                    QR Ticket Sudah Hangus
                  </h1>
                  <p className="mt-2 text-xs leading-relaxed text-white/80">
                    Tiket <span className="font-mono font-bold text-[#D9FF7A]">{ticketCode}</span>{' '}
                    milik <span className="font-bold text-white">{pass.displayName}</span> sudah pernah discan sebelumnya sehingga otomatis tidak berlaku lagi.
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-white/65">
                    Silakan login ulang di Event World untuk mendapatkan QR Ticket baru dan mengulang proses onboarding Gate.
                  </p>
                </div>

                <Link
                  to="/event-world"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/12 px-6 py-3.5 text-sm font-black text-white transition hover:bg-white/20"
                >
                  Kembali ke Event World
                </Link>
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
