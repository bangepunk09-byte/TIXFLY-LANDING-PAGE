import { useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../lib/i18n';

type ScenarioId = 'genuine' | 'forged' | 'mismatch';

interface SecurityCheckItem {
  id: string;
  label: { en: string; id: string };
  detail: { en: string; id: string };
  passed: boolean;
}

interface DemoScenario {
  id: ScenarioId;
  tabLabel: { en: string; id: string };
  verdict: 'verified' | 'forged' | 'mismatch';
  verdictTitle: { en: string; id: string };
  verdictSubtitle: { en: string; id: string };
  confidenceScore: string;
  ticketCode: string;
  ticketHolderName: string;
  ktpName: string;
  ktpNik: string;
  ktpProvince: string;
  faceMatchScore: string;
  checks: SecurityCheckItem[];
}

const SCENARIOS: DemoScenario[] = [
  {
    id: 'genuine',
    tabLabel: { en: 'Authentic E-KTP', id: 'E-KTP Asli (Aman)' },
    verdict: 'verified',
    verdictTitle: { en: 'ID Verified · Ticket Exchange Approved', id: 'ID Verified · Penukaran Tiket Disetujui' },
    verdictSubtitle: {
      en: 'Physical E-KTP security features, card specifications, and ticket holder biometric match confirmed.',
      id: 'Keaslian fisik E-KTP, spesifikasi kartu, dan kecocokan wajah pemilik tiket terkonfirmasi 100%.',
    },
    confidenceScore: '99.4%',
    ticketCode: 'TXF-JMF-88421',
    ticketHolderName: 'Bima Pratama',
    ktpName: 'BIMA PRATAMA',
    ktpNik: '3171234567890123',
    ktpProvince: 'PROVINSI DKI JAKARTA · JAKARTA BARAT',
    faceMatchScore: '98.7%',
    checks: [
      {
        id: 'physical',
        label: { en: 'Physical Polycarbonate & Hologram', id: 'Fitur Keamanan Fisik & Polikarbonat' },
        detail: { en: 'Genuine Garuda sheen & microtext detected', id: 'Kilau Garuda & mikroteks asli terdeteksi' },
        passed: true,
      },
      {
        id: 'spec',
        label: { en: 'Official Card Specification', id: 'Spesifikasi & Dimensi Kartu Resmi' },
        detail: { en: 'ISO CR-80 ratio & official font kerning valid', id: 'Rasio ISO CR-80 & kerning font resmi valid' },
        passed: true,
      },
      {
        id: 'spoof',
        label: { en: 'Anti-Spoofing & Screen Replay', id: 'Anti-Spoofing & Deteksi Editan' },
        detail: { en: 'Live physical card — zero moiré or print artifacts', id: 'Kartu fisik asli — tanpa artefak edit/layar' },
        passed: true,
      },
      {
        id: 'nik',
        label: { en: 'NIK & Ticket Ownership Match', id: 'Kecocokan NIK & Pemilik Tiket' },
        detail: { en: 'Matches registered e-ticket TXF-JMF-88421 (Bima Pratama)', id: 'Cocok dengan e-ticket TXF-JMF-88421 (Bima Pratama)' },
        passed: true,
      },
    ],
  },
  {
    id: 'forged',
    tabLabel: { en: 'Forged / Edited E-KTP', id: 'E-KTP Palsu / Editan' },
    verdict: 'forged',
    verdictTitle: { en: 'Forgery Detected · Exchange Blocked', id: 'KTP Palsu Terdeteksi · Penukaran Diblokir' },
    verdictSubtitle: {
      en: 'Tampered digital overlay and non-genuine print substrate detected. Fraudster stopped automatically.',
      id: 'Terdeteksi manipulasi digital pada teks NIK & bahan cetak non-resmi. Penukaran otomatis diblokir.',
    },
    confidenceScore: '14.2%',
    ticketCode: 'TXF-JMF-40192',
    ticketHolderName: 'Bima Pratama',
    ktpName: 'BIMA PRATAMA',
    ktpNik: '3171234567890123',
    ktpProvince: 'PROVINSI DKI JAKARTA · JAKARTA BARAT',
    faceMatchScore: '41.0%',
    checks: [
      {
        id: 'physical',
        label: { en: 'Physical Polycarbonate & Hologram', id: 'Fitur Keamanan Fisik & Polikarbonat' },
        detail: { en: 'Missing microtext & laminated paper glare flagged', id: 'Mikroteks hilang & pantulan kertas laminasi terdeteksi' },
        passed: false,
      },
      {
        id: 'spec',
        label: { en: 'Official Card Specification', id: 'Spesifikasi & Dimensi Kartu Resmi' },
        detail: { en: 'Irregular NIK font weight & tampered card layer detected', id: 'Font NIK tidak standar & lapisan kartu hasil edit terdeteksi' },
        passed: false,
      },
      {
        id: 'spoof',
        label: { en: 'Anti-Spoofing & Screen Replay', id: 'Anti-Spoofing & Deteksi Editan' },
        detail: { en: 'Digital splice & screen pixel moiré detected', id: 'Terdeteksi tempelan editan digital / foto layar' },
        passed: false,
      },
      {
        id: 'nik',
        label: { en: 'NIK & Ticket Ownership Match', id: 'Kecocokan NIK & Pemilik Tiket' },
        detail: { en: 'Claim locked — flagged to venue security log', id: 'Klaim dikunci — dicatat ke log keamanan venue' },
        passed: false,
      },
    ],
  },
  {
    id: 'mismatch',
    tabLabel: { en: 'Scalper / Wrong Holder', id: 'KTP Asli Tapi Bukan Pemilik' },
    verdict: 'mismatch',
    verdictTitle: { en: 'Holder Mismatch · Scalper Blocked', id: 'Pemilik Tidak Cocok · Calo Diblokir' },
    verdictSubtitle: {
      en: 'Card is physically authentic (Bima Pratama), but identity does not match the registered ticket owner.',
      id: 'Kartu E-KTP asli secara fisik (Bima Pratama), namun nama/NIK & wajah tidak sesuai dengan pemilik sah tiket.',
    },
    confidenceScore: '96.1% Card · 18% Holder',
    ticketCode: 'TXF-JMF-77210',
    ticketHolderName: 'Nadia Kusuma Putri',
    ktpName: 'BIMA PRATAMA',
    ktpNik: '3171234567890123',
    ktpProvince: 'PROVINSI DKI JAKARTA · JAKARTA BARAT',
    faceMatchScore: '18.4%',
    checks: [
      {
        id: 'physical',
        label: { en: 'Physical Polycarbonate & Hologram', id: 'Fitur Keamanan Fisik & Polikarbonat' },
        detail: { en: 'Genuine physical E-KTP substrate verified', id: 'Lapisan fisik E-KTP asli terverifikasi' },
        passed: true,
      },
      {
        id: 'spec',
        label: { en: 'Official Card Specification', id: 'Spesifikasi & Dimensi Kartu Resmi' },
        detail: { en: 'Official layout geometry & NIK structure valid', id: 'Proporsi kartu & struktur NIK resmi valid' },
        passed: true,
      },
      {
        id: 'spoof',
        label: { en: 'Anti-Spoofing & Screen Replay', id: 'Anti-Spoofing & Deteksi Editan' },
        detail: { en: 'Original card captured directly by camera', id: 'Kartu fisik asli dipindai langsung kamera' },
        passed: true,
      },
      {
        id: 'nik',
        label: { en: 'NIK & Ticket Ownership Match', id: 'Kecocokan NIK & Pemilik Tiket' },
        detail: { en: 'Ticket belongs to Nadia Kusuma — use official Handover', id: 'Tiket milik Nadia Kusuma — wajib lewat TixFly Handover' },
        passed: false,
      },
    ],
  },
];

const KTP_MOCKUP_SRC = '/assets/aistudio/Indonesian_ID_Card_with_Portrait_e83612b1.png';

export function AntiForgeryLiveDemo() {
  const { isId } = useLanguage();
  const [scenarioId, setScenarioId] = useState<ScenarioId>('genuine');
  const [scanning, setScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(true);
  const [customUploadUrl, setCustomUploadUrl] = useState<string | null>(null);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeScenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const triggerScan = (nextScenario?: ScenarioId) => {
    if (nextScenario) setScenarioId(nextScenario);
    setScanning(true);
    setScanComplete(false);
    window.setTimeout(() => {
      setScanning(false);
      setScanComplete(true);
    }, 950);
  };

  const handleUploadSample = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUploadUrl(reader.result);
        setCustomFileName(file.name);
        triggerScan(scenarioId);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const clearUpload = () => {
    setCustomUploadUrl(null);
    setCustomFileName(null);
  };

  const verdictStyles =
    activeScenario.verdict === 'verified'
      ? {
          badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
          barColor: 'bg-emerald-500',
          Icon: ShieldCheck,
        }
      : activeScenario.verdict === 'forged'
        ? {
            badgeBg: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
            barColor: 'bg-red-500',
            Icon: ShieldAlert,
          }
        : {
            badgeBg: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
            barColor: 'bg-amber-500',
            Icon: AlertTriangle,
          };

  const VerdictIcon = verdictStyles.Icon;

  return (
    <section className="mt-12 space-y-6">
      {/* Theme-Standardized Overview Strip (matches light & dark surfaces cleanly) */}
      <div className="tixfly-card p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Verifikasi Fisik E-KTP Seketika' : 'Instant Physical E-KTP Detection'}
            </p>
            <h2 className="mt-1.5 text-[clamp(1.65rem,2.8vw,2.35rem)] font-extrabold leading-[1.1] tracking-[-0.025em] text-ink [text-wrap:balance]">
              {isId
                ? 'Keaslian Fisik Identitas, Terdeteksi Seketika.'
                : 'Physical Identity Authenticity, Detected Instantly.'}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted sm:text-base">
              {isId
                ? 'Deteksi keaslian E-KTP asli atau palsu lewat fitur keamanan fisik dan spesifikasi kartu secara cepat dan akurat — memastikan penukaran tiket dan akses masuk venue 100% bebas fraudster.'
                : 'Detect authentic vs. forged E-KTP cards through physical security markers and card specifications — ensuring every ticket exchange and venue gate stays 100% fraudster-free.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-xs font-semibold text-muted lg:border-t-0 lg:pt-0">
            <span className="text-ink">{isId ? 'Deteksi < 1 Detik' : '< 1 Sec Detection'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-ink">{isId ? 'Anti Fotokopi & Layar HP' : 'Anti-Spoofing & Replay'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-ink">{isId ? 'Terkunci ke QR Tiket' : 'Bound to QR Tickets'}</span>
          </div>
        </div>
      </div>

      {/* Interactive Counter Simulator */}
      <div className="tixfly-card overflow-hidden p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand dark:text-lime">
              {isId ? 'Simulasi Loket Penukaran Tiket Aman' : 'Live Safe Ticket Exchange Simulator'}
            </p>
            <h3 className="mt-1.5 text-2xl font-extrabold tracking-[-0.025em] text-ink">
              {isId
                ? 'Uji Deteksi E-KTP Asli vs. Palsu Secara Langsung'
                : 'Test Authentic vs. Forged E-KTP Detection Live'}
            </h3>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              {isId
                ? 'Pilih skenario pengujian atau unggah contoh gambar kartu untuk melihat bagaimana TixFly Anti Forgery ID memeriksa keaslian fisik E-KTP sebelum gelang tiket diserahkan.'
                : 'Switch between verification scenarios or upload a sample ID card image to inspect how TixFly Anti Forgery ID validates physical card specs before releasing an event pass.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SCENARIOS.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => triggerScan(sc.id)}
                  className={`inline-flex h-9 items-center rounded-full px-4 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-brand text-white shadow-xs'
                      : 'border border-border bg-surface2 text-ink hover:border-brand/40'
                  }`}
                >
                  {isId ? sc.tabLabel.id : sc.tabLabel.en}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          {/* Left: Optical E-KTP Scanner Stage */}
          <div className="flex flex-col justify-between rounded-[22px] border border-border bg-[#120D2D] p-5 text-white sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-white/80">
                  {isId ? 'Pemindai Optik Loket #04' : 'Counter Optical Scanner #04'}
                </span>
                <span className="font-bold text-lime tabular-nums">
                  {activeScenario.ticketCode}
                </span>
              </div>

              {/* Card Inspection Viewport */}
              <div className="relative mt-4 overflow-hidden rounded-[18px] border border-white/15 bg-[#1B1540] p-4 sm:p-5">
                {/* Optical Viewfinder Corner Alignment Reticles on the scanner bay */}
                <span
                  className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 rounded-tl-sm border-l-2 border-t-2 border-lime/85"
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 rounded-tr-sm border-r-2 border-t-2 border-lime/85"
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute bottom-2.5 left-2.5 h-4 w-4 rounded-bl-sm border-b-2 border-l-2 border-lime/85"
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute bottom-2.5 right-2.5 h-4 w-4 rounded-br-sm border-b-2 border-r-2 border-lime/85"
                  aria-hidden="true"
                />

                <div
                  className={`relative w-full overflow-hidden ${
                    customUploadUrl
                      ? 'aspect-[1.586/1] rounded-[14px] bg-[#0B0820] shadow-lg ring-1 ring-white/15'
                      : 'aspect-[1.547/1] rounded-[22px] bg-transparent drop-shadow-[0_12px_24px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  <img
                    src={customUploadUrl ?? KTP_MOCKUP_SRC}
                    alt={
                      customFileName ??
                      (isId
                        ? 'Mockup E-KTP Indonesia atas nama Bima Pratama'
                        : 'Indonesian E-KTP ID card mockup for Bima Pratama')
                    }
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover transition-all duration-300 ${
                      customUploadUrl ? '' : 'scale-[1.245]'
                    } ${
                      !scanning && activeScenario.verdict === 'forged'
                        ? 'contrast-115 saturate-75 brightness-95'
                        : ''
                    }`}
                  />

                  {/* Scenario-specific Optical Highlight Overlays (after scan completes) */}
                  {!scanning && !customUploadUrl && activeScenario.verdict === 'forged' && (
                    <>
                      {/* Tampered NIK highlight box */}
                      <div
                        className="pointer-events-none absolute left-[24%] top-[24%] h-[11%] w-[44%] rounded border-2 border-red-500 bg-red-500/20 shadow-[0_0_12px_rgba(239,68,68,0.6)]"
                        aria-hidden="true"
                      />
                      {/* Tampered photo edge highlight box */}
                      <div
                        className="pointer-events-none absolute right-[6%] top-[24%] h-[49%] w-[24%] rounded border-2 border-red-500 bg-red-500/15"
                        aria-hidden="true"
                      />
                    </>
                  )}

                  {!scanning && !customUploadUrl && activeScenario.verdict === 'mismatch' && (
                    <div
                      className="pointer-events-none absolute right-[6%] top-[24%] h-[49%] w-[24%] rounded border-2 border-amber-400 bg-amber-400/15 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                      aria-hidden="true"
                    />
                  )}

                  {/* Animated Laser Optical Sweep */}
                  <AnimatePresence>
                    {scanning && (
                      <motion.div
                        initial={{ top: '0%', opacity: 0.95 }}
                        animate={{ top: '100%', opacity: 0.95 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.85, ease: 'easeInOut' }}
                        className="pointer-events-none absolute inset-x-0 z-20 h-1 bg-lime shadow-[0_0_20px_6px_rgba(198,255,52,0.85)]"
                      />
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Quick Telemetry Strip */}
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                  <p className="text-[11px] text-white/60">
                    {isId ? 'Pemilik Tiket Terdaftar' : 'Registered Ticket Owner'}
                  </p>
                  <p className="mt-0.5 truncate font-bold text-white">
                    {activeScenario.ticketHolderName}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                  <p className="text-[11px] text-white/60">
                    {isId ? 'Kecocokan Wajah & E-KTP' : 'Biometric Face Match'}
                  </p>
                  <p className="mt-0.5 font-extrabold text-lime tabular-nums">
                    {scanning ? '...' : activeScenario.faceMatchScore}
                  </p>
                </div>
              </div>
            </div>

            {/* Scanner Controls */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => triggerScan()}
                disabled={scanning}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-lime px-5 text-xs font-extrabold text-black whitespace-nowrap transition-transform hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>
                  {scanning
                    ? isId
                      ? 'Memindai Fitur Fisik...'
                      : 'Inspecting Physical Specs...'
                    : isId
                      ? 'Scan Ulang E-KTP'
                      : 'Re-Scan E-KTP'}
                </span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadSample}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-white/20"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Uji Foto KTP' : 'Test Sample Image'}</span>
              </button>

              {customUploadUrl && (
                <button
                  type="button"
                  onClick={clearUpload}
                  aria-label="Reset sample image"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Real-Time Verification Breakdown */}
          <div className="flex flex-col justify-between rounded-[22px] border border-border bg-surface2/50 p-5 sm:p-6">
            <div>
              {/* Verdict Banner */}
              <div
                className={`rounded-2xl border p-4 transition-colors ${verdictStyles.badgeBg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <VerdictIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-extrabold">
                        {scanning
                          ? isId
                            ? 'Menganalisis fitur keamanan fisik kartu...'
                            : 'Analyzing physical card security markers...'
                          : isId
                            ? activeScenario.verdictTitle.id
                            : activeScenario.verdictTitle.en}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        {isId
                          ? activeScenario.verdictSubtitle.id
                          : activeScenario.verdictSubtitle.en}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-extrabold tabular-nums">
                    {scanning ? '...' : activeScenario.confidenceScore}
                  </span>
                </div>
              </div>

              {/* 4 Physical & Specification Checks */}
              <div className="mt-5 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {isId ? 'Hasil Pemeriksaan Lapisan Keamanan' : 'Security Layer Inspection Results'}
                </p>

                {activeScenario.checks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink sm:text-sm">
                        {isId ? item.label.id : item.label.en}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {isId ? item.detail.id : item.detail.en}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs font-bold ${
                        scanning
                          ? 'text-muted'
                          : item.passed
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {scanning ? (
                        '...'
                      ) : item.passed ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>{isId ? 'Valid' : 'Pass'}</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          <span>{isId ? 'Gagal' : 'Flagged'}</span>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Counter Action Status Footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
              <div className="inline-flex items-center gap-2 text-muted">
                <CreditCard className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
                <span>
                  {scanComplete
                    ? activeScenario.verdict === 'verified'
                      ? isId
                        ? 'Gelang event & check-in gate otomatis terbuka untuk peserta ini.'
                        : 'Event wristband & gate access unlocked automatically for this attendee.'
                      : isId
                        ? 'Loket penukaran terkunci otomatis untuk melindungi event dari fraudster.'
                        : 'Redemption counter locked automatically to protect your event from fraudsters.'
                    : isId
                      ? 'Menjalankan pemeriksaan optik...'
                      : 'Running optical inspection...'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
