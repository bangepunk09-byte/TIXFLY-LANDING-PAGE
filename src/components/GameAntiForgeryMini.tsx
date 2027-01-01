import { useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';

type ScenarioId = 'genuine' | 'forged' | 'mismatch';

interface Scenario {
  id: ScenarioId;
  tab: { en: string; id: string };
  title: { en: string; id: string };
  score: string;
  owner: string;
  match: string;
  checks: Array<{ label: { en: string; id: string }; pass: boolean }>;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'genuine',
    tab: { en: 'Authentic E-KTP', id: 'E-KTP Asli' },
    title: { en: 'Verified · Wristband Approved', id: 'Valid · Penukaran Disetujui' },
    score: '99.4%',
    owner: 'Bima Pratama',
    match: '98.7%',
    checks: [
      { label: { en: 'Hologram & Microtext', id: 'Hologram & Mikroteks Asli' }, pass: true },
      { label: { en: 'Official Font & Ratio', id: 'Spesifikasi & Font Resmi' }, pass: true },
      { label: { en: 'Anti-Spoof / No Replay', id: 'Kartu Fisik (Bukan Foto Layar)' }, pass: true },
      { label: { en: 'NIK Matches E-Ticket', id: 'NIK Cocok Dengan Tiket' }, pass: true },
    ],
  },
  {
    id: 'forged',
    tab: { en: 'Forged / Edited', id: 'KTP Editan / Palsu' },
    title: { en: 'Forgery Blocked Automatically', id: 'Editan Terdeteksi · Diblokir' },
    score: '14.2%',
    owner: 'Bima Pratama',
    match: '41.0%',
    checks: [
      { label: { en: 'Hologram & Microtext', id: 'Hologram & Mikroteks Asli' }, pass: false },
      { label: { en: 'Official Font & Ratio', id: 'Spesifikasi & Font Resmi' }, pass: false },
      { label: { en: 'Anti-Spoof / No Replay', id: 'Deteksi Tempelan / Editan Digital' }, pass: false },
      { label: { en: 'NIK Matches E-Ticket', id: 'Klaim Dikunci Otomatis' }, pass: false },
    ],
  },
  {
    id: 'mismatch',
    tab: { en: 'Wrong Holder / Scalper', id: 'Calo / Beda Pemilik' },
    title: { en: 'Owner Mismatch · Use Handover', id: 'Pemilik Tidak Cocok' },
    score: '18.4% Owner',
    owner: 'Nadia Kusuma',
    match: '18.4%',
    checks: [
      { label: { en: 'Hologram & Microtext', id: 'Lapisan Fisik Kartu Asli' }, pass: true },
      { label: { en: 'Official Font & Ratio', id: 'Spesifikasi & Font Resmi' }, pass: true },
      { label: { en: 'Anti-Spoof / No Replay', id: 'Kartu Fisik (Bukan Editan)' }, pass: true },
      { label: { en: 'NIK Matches E-Ticket', id: 'Pemilik Tiket Berbeda (Wajib Handover)' }, pass: false },
    ],
  },
];

const KTP_IMG = '/assets/aistudio/Indonesian_ID_Card_with_Portrait_e83612b1.png';

export function GameAntiForgeryMini({ isId }: { isId: boolean }) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('genuine');
  const [scanning, setScanning] = useState(false);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const active = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const triggerScan = (nextId?: ScenarioId) => {
    if (nextId) setScenarioId(nextId);
    setScanning(true);
    window.setTimeout(() => setScanning(false), 750);
  };

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomUrl(reader.result);
        triggerScan(scenarioId);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const badgeTone =
    active.id === 'genuine'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
      : active.id === 'forged'
        ? 'border-rose-400/35 bg-rose-500/15 text-rose-300'
        : 'border-amber-400/35 bg-amber-500/15 text-amber-300';

  const VerdictIcon =
    active.id === 'genuine' ? ShieldCheck : active.id === 'forged' ? ShieldAlert : AlertTriangle;

  return (
    <div className="space-y-3.5">
      {/* Scenario Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => triggerScan(sc.id)}
              className={`h-8 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition ${
                sc.id === scenarioId
                  ? 'bg-[#6043E8] text-white'
                  : 'border border-white/12 bg-white/5 text-white/75 hover:text-white'
              }`}
            >
              {isId ? sc.tab.id : sc.tab.en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-white/85 hover:bg-white/12"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isId ? 'Uji Foto' : 'Upload ID'}</span>
          </button>
          {customUrl && (
            <button
              type="button"
              onClick={() => setCustomUrl(null)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/75 hover:bg-white/12"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2-Column Scanner Stage */}
      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#0F0D22] p-4">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#181436] p-2.5">
            <div className="relative aspect-[1.56/1] w-full overflow-hidden rounded-lg">
              <img
                src={customUrl ?? KTP_IMG}
                alt="E-KTP sample"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition ${customUrl ? '' : 'scale-[1.24]'} ${
                  !scanning && active.id === 'forged' ? 'contrast-115 saturate-75 brightness-95' : ''
                }`}
              />
              {!scanning && !customUrl && active.id === 'forged' && (
                <>
                  <div className="pointer-events-none absolute left-[24%] top-[24%] h-[11%] w-[44%] rounded border-2 border-rose-500 bg-rose-500/20" />
                  <div className="pointer-events-none absolute right-[6%] top-[24%] h-[49%] w-[24%] rounded border-2 border-rose-500 bg-rose-500/15" />
                </>
              )}
              {!scanning && !customUrl && active.id === 'mismatch' && (
                <div className="pointer-events-none absolute right-[6%] top-[24%] h-[49%] w-[24%] rounded border-2 border-amber-400 bg-amber-400/15" />
              )}
              <AnimatePresence>
                {scanning && (
                  <motion.div
                    initial={{ top: '0%' }}
                    animate={{ top: '100%' }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-x-0 z-20 h-1 bg-[#B6F51B] shadow-[0_0_18px_4px_rgba(182,245,27,0.85)]"
                  />
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="text-white/70">
              {isId ? 'Pemilik:' : 'Owner:'}{' '}
              <strong className="text-white">{active.owner}</strong>
            </div>
            <button
              type="button"
              onClick={() => triggerScan()}
              disabled={scanning}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B6F51B] px-4 text-xs font-black text-[#0F0D24] hover:brightness-105 disabled:opacity-60"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>{scanning ? (isId ? 'Memindai…' : 'Scanning…') : 'Scan Ulang'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <div className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${badgeTone}`}>
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <VerdictIcon className="h-4 w-4 shrink-0" />
              <span>{scanning ? (isId ? 'Memeriksa E-KTP…' : 'Inspecting…') : isId ? active.title.id : active.title.en}</span>
            </div>
            <span className="text-xs font-black tabular-nums">{scanning ? '…' : active.score}</span>
          </div>

          <div className="space-y-2">
            {active.checks.map((c, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F0D22] px-3.5 py-2.5 text-xs"
              >
                <span className="font-semibold text-white/90">{isId ? c.label.id : c.label.en}</span>
                {scanning ? (
                  <span className="text-white/40">…</span>
                ) : c.pass ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isId ? 'Lolos' : 'Pass'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-rose-400">
                    <XCircle className="h-3.5 w-3.5" />
                    <span>{isId ? 'Ditolak' : 'Blocked'}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
