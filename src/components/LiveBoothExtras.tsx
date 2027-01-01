import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  BarChart3,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Package,
  Radio,
  Sparkles,
  TrendingUp,
  Trophy,
  Unlock,
  Users,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  recordLiveEventPoints,
  type PointsLeaderboardEntry,
  type SpenderLeaderboardEntry,
} from '../lib/liveEventStore';
import {
  adjustWalletBalance,
  getWalletBalance,
  subscribeWalletBalance,
} from '../lib/walletStore';

function formatRp(n: number) {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`;
}

export function CloseLoopWalletMiniGame({
  user,
  isId,
}: {
  user: User;
  isId: boolean;
}) {
  const [balance, setBalance] = useState<number>(() => getWalletBalance(user.uid));
  const [history, setHistory] = useState<Array<{ id: string; label: string; delta: number }>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBalance(getWalletBalance(user.uid));
    return subscribeWalletBalance(user.uid, (next) => setBalance(next));
  }, [user.uid]);

  const handleTopUp = async (amount: number) => {
    if (busy) return;
    setBusy(true);
    try {
      adjustWalletBalance(user.uid, amount);
      setHistory((prev) => [
        { id: `${Date.now()}`, label: isId ? 'Top-Up Instan QRIS' : 'Instant QRIS Top-Up', delta: amount },
        ...prev.slice(0, 3),
      ]);
      await recordLiveEventPoints(user, {
        moduleId: 'closeLoop',
        label: `Close-Loop Top-Up ${formatRp(amount)}`,
        pointsDelta: 120,
      });
      toast.success(
        isId
          ? `Top-up ${formatRp(amount)} berhasil! Saldo siap dipakai di booth F&B (+120 PTS)`
          : `Topped up ${formatRp(amount)}! Ready to spend at F&B booths (+120 PTS)`,
      );
    } catch {
      toast.error(isId ? 'Gagal menyimpan poin top-up.' : 'Failed to record points.');
    } finally {
      setBusy(false);
    }
  };

  const handleTapPay = () => {
    const cost = 25000;
    if (balance < cost) {
      toast.error(isId ? 'Saldo kurang. Top-up dulu!' : 'Low balance. Top up first!');
      return;
    }
    adjustWalletBalance(user.uid, -cost);
    setHistory((prev) => [
      { id: `${Date.now()}`, label: isId ? 'Tap NFC · Minuman Arena' : 'NFC Tap · Arena Drink', delta: -cost },
      ...prev.slice(0, 3),
    ]);
    toast.success(isId ? 'Tap bayar Rp25.000 sukses (<1 detik)!' : 'NFC tap Rp25,000 paid (<1s)!');
  };

  return (
    <div className="grid gap-5 md:grid-cols-2 md:items-start">
      {/* RFID Wristband Balance Card */}
      <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#6942FF] via-[#4521BA] to-[#1E1052] p-6 text-white shadow-xl">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#D9FF7A]">
            <Radio className="h-3.5 w-3.5" />
            <span>Close-Loop NFC</span>
          </div>
          <Wallet className="h-5 w-5 text-[#B6F51B]" />
        </div>

        <div className="mt-6">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
            {isId ? 'Saldo Gelang Digital' : 'Digital Wristband Balance'}
          </div>
          <div className="mt-1 text-3xl font-black tracking-tight text-white tabular-nums">
            {formatRp(balance)}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
          <span className="truncate font-bold text-white/90">
            {user.displayName || 'TixFly Guest'}
          </span>
          <span className="font-mono font-black text-[#D9FF7A]">
            UID-{user.uid.slice(0, 4).toUpperCase()}
          </span>
        </div>
      </div>

      {/* Interactive Top-Up & Tap Controls */}
      <div className="space-y-3.5">
        <div>
          <div className="mb-2 text-xs font-extrabold text-white/80">
            {isId ? 'Pilih Nominal Top-Up (+120 PTS)' : 'Quick Top-Up (+120 PTS)'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[50000, 100000, 250000, 500000].map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={busy}
                onClick={() => void handleTopUp(amt)}
                className="rounded-2xl border border-white/15 bg-white/8 px-3 py-2.5 text-xs font-black text-white transition hover:border-[#B6F51B] hover:bg-[#B6F51B]/15 hover:text-[#D9FF7A] disabled:opacity-50"
              >
                +{formatRp(amt)}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleTapPay}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-4 py-3 text-sm font-black text-[#0F0D24] shadow-lg transition hover:brightness-105"
        >
          <CreditCard className="h-4 w-4" />
          <span>{isId ? 'Simulasi Tap Bayar (Rp25.000)' : 'Simulate NFC Tap (Rp25,000)'}</span>
        </button>

        {history.length > 0 && (
          <div className="space-y-1.5 rounded-2xl border border-white/10 bg-white/5 p-3">
            {history.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-[11px]">
                <span className="truncate text-white/80">{item.label}</span>
                <span
                  className={`font-black tabular-nums ${
                    item.delta >= 0 ? 'text-emerald-300' : 'text-[#FDBA74]'
                  }`}
                >
                  {item.delta >= 0 ? '+' : '-'}
                  {formatRp(Math.abs(item.delta))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function RacePackMiniGame({
  user,
  isId,
}: {
  user: User;
  isId: boolean;
}) {
  const bibNumber = useMemo(() => {
    const code = user.uid.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
    return `TX-${1000 + (code % 8999)}`;
  }, [user.uid]);

  const [size, setSize] = useState<'S' | 'M' | 'L' | 'XL'>('L');
  const [items, setItems] = useState({ jersey: true, bib: true, goodie: true });
  const [issued, setIssued] = useState(false);
  const [busy, setBusy] = useState(false);

  const allChecked = items.jersey && items.bib && items.goodie;

  const handleIssue = async () => {
    if (!allChecked || busy) return;
    setBusy(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'racePack',
        label: `Race Pack ${bibNumber} (${size})`,
        pointsDelta: 100,
        checkinDelta: 1,
      });
      setIssued(true);
      toast.success(
        isId
          ? `Race pack ${bibNumber} ukuran ${size} diserahkan! (+100 PTS)`
          : `Race pack ${bibNumber} (${size}) handed over! (+100 PTS)`,
      );
    } catch {
      toast.error(isId ? 'Gagal menyimpan pengambilan.' : 'Failed to save handover.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 md:grid-cols-2 md:items-center">
      {/* BIB Preview Card */}
      <div className="relative overflow-hidden rounded-[26px] border border-white/15 bg-white p-6 text-center text-[#0F0D24] shadow-xl">
        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-[#5B35EC]">
          <span>TIXFLY RUN 2026</span>
          <span className="rounded-full bg-[#B6F51B] px-2.5 py-0.5 text-[#0F0D24]">
            10K · {size}
          </span>
        </div>
        <div className="my-5 font-mono text-4xl font-black tracking-wider text-[#26116A]">
          {bibNumber}
        </div>
        <div className="text-sm font-extrabold uppercase tracking-wide text-slate-800">
          {user.displayName || 'Runner'}
        </div>
        {issued && (
          <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-black uppercase text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{isId ? 'SUDAH DIAMBIL' : 'PICKED UP'}</span>
          </div>
        )}
      </div>

      {/* Checklist & Size Selection */}
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-xs font-extrabold text-white/80">
            {isId ? 'Ukuran Jersey' : 'Jersey Size'}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(['S', 'M', 'L', 'XL'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                disabled={issued}
                onClick={() => setSize(sz)}
                className={`rounded-xl border py-2 text-xs font-black transition ${
                  size === sz
                    ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                    : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {(
            [
              { key: 'jersey', label: isId ? `Jersey Official (Size ${size})` : `Official Jersey (${size})` },
              { key: 'bib', label: isId ? `Nomor BIB ${bibNumber} + Peniti` : `BIB ${bibNumber} + Pins` },
              { key: 'goodie', label: isId ? 'Goodie Bag & Voucher Sponsor' : 'Goodie Bag & Voucher' },
            ] as const
          ).map((row) => {
            const checked = items[row.key];
            return (
              <button
                key={row.key}
                type="button"
                disabled={issued}
                onClick={() => setItems((p) => ({ ...p, [row.key]: !p[row.key] }))}
                className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  checked
                    ? 'border-emerald-400/45 bg-emerald-500/12 text-white'
                    : 'border-white/10 bg-white/5 text-white/60'
                }`}
              >
                <span>{row.label}</span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md ${
                    checked ? 'bg-emerald-400 text-[#0B1714]' : 'border border-white/25'
                  }`}
                >
                  {checked && <Check className="h-3.5 w-3.5" />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!allChecked || busy || issued}
          onClick={() => void handleIssue()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-5 py-3 text-sm font-black text-[#0F0D24] shadow-lg transition hover:brightness-105 disabled:opacity-50"
        >
          <Package className="h-4 w-4" />
          <span>
            {issued
              ? isId
                ? 'Race Pack Selesai Diserahkan'
                : 'Handover Complete'
              : busy
                ? isId
                  ? 'Memproses…'
                  : 'Processing…'
                : isId
                  ? 'Serahkan Race Pack (+100 PTS)'
                  : 'Hand Over Race Pack (+100 PTS)'}
          </span>
        </button>
      </div>
    </div>
  );
}

export function BagDropMiniGame({
  user,
  isId,
}: {
  user: User;
  isId: boolean;
}) {
  const occupiedInit = useMemo(() => new Set(['A-02', 'A-05', 'A-07']), []);
  const lockers = ['A-01', 'A-02', 'A-03', 'A-04', 'A-05', 'A-06', 'A-07', 'A-08'];
  const [selected, setSelected] = useState<string>('A-03');
  const [bagType, setBagType] = useState<'Ransel' | 'Tote Bag' | 'Koper Mini'>('Ransel');
  const [myLocker, setMyLocker] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCheckIn = async () => {
    if (busy || myLocker) return;
    setBusy(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'bagDrop',
        label: `Bag Drop Locker #${selected}`,
        pointsDelta: 100,
        checkinDelta: 1,
      });
      setMyLocker(selected);
      toast.success(
        isId
          ? `${bagType} aman tersimpan di Loker #${selected}! (+100 PTS)`
          : `Bag stored safely in Locker #${selected}! (+100 PTS)`,
      );
    } catch {
      toast.error(isId ? 'Gagal menyimpan loker.' : 'Failed to store bag.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickUp = () => {
    if (!myLocker) return;
    toast.success(isId ? `Loker #${myLocker} dibuka. Barang diambil!` : `Locker #${myLocker} unlocked!`);
    setMyLocker(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2.5">
        {lockers.map((code) => {
          const isOccupied = occupiedInit.has(code);
          const isMine = myLocker === code;
          const isChosen = selected === code && !myLocker;
          return (
            <button
              key={code}
              type="button"
              disabled={isOccupied || Boolean(myLocker && !isMine)}
              onClick={() => setSelected(code)}
              className={`flex flex-col items-center justify-center rounded-2xl border py-3.5 text-xs font-black transition ${
                isMine
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                  : isOccupied
                    ? 'cursor-not-allowed border-white/5 bg-white/5 text-white/30'
                    : isChosen
                      ? 'border-[#B6F51B] bg-[#B6F51B]/20 text-[#D9FF7A]'
                      : 'border-white/15 bg-white/8 text-white hover:border-[#B6F51B]/60'
              }`}
            >
              {isMine ? (
                <Lock className="mb-1 h-4 w-4 text-emerald-300" />
              ) : isOccupied ? (
                <Lock className="mb-1 h-4 w-4 opacity-40" />
              ) : (
                <Unlock className="mb-1 h-4 w-4 opacity-80" />
              )}
              <span>{code}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#D9FF7A]" />
          {(['Ransel', 'Tote Bag', 'Koper Mini'] as const).map((t) => (
            <button
              key={t}
              type="button"
              disabled={Boolean(myLocker)}
              onClick={() => setBagType(t)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                bagType === t
                  ? 'bg-[#6043E8] text-white'
                  : 'bg-white/10 text-white/65 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {myLocker ? (
          <button
            type="button"
            onClick={handlePickUp}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-[#0B1714] hover:brightness-105"
          >
            <Unlock className="h-4 w-4" />
            <span>{isId ? `Ambil dari #${myLocker}` : `Pick Up #${myLocker}`}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheckIn()}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#B6F51B] px-5 py-2.5 text-xs font-black text-[#0F0D24] hover:brightness-105 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>
              {busy
                ? isId
                  ? 'Menyimpan…'
                  : 'Saving…'
                : isId
                  ? `Titip di #${selected} (+100 PTS)`
                  : `Store in #${selected} (+100 PTS)`}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export function SessionMgmtMiniGame({
  user,
  isId,
}: {
  user: User;
  isId: boolean;
}) {
  const sessions = [
    { id: 'keynote', time: '09:30', room: 'Main Hall A', title: isId ? 'Keynote Pembukaan Festival' : 'Opening Keynote' },
    { id: 'product', time: '11:00', room: 'Stage B', title: isId ? 'Skala Ticketing 50K+ Pax' : 'Scaling 50K+ Ticketing' },
    { id: 'workshop', time: '13:30', room: 'Lab C', title: isId ? 'Workshop Cashless POSFly' : 'Cashless POSFly Lab' },
    { id: 'closing', time: '16:00', room: 'Main Hall A', title: isId ? 'Closing Fireside Chat' : 'Closing Fireside Chat' },
  ];

  const [checkedIn, setCheckedIn] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleCheckIn = async (id: string, title: string) => {
    if (busyId || checkedIn.includes(id)) return;
    setBusyId(id);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'sessionMgmt',
        label: `Session: ${title.slice(0, 28)}`,
        pointsDelta: 110,
        checkinDelta: 1,
      });
      setCheckedIn((prev) => [...prev, id]);
      toast.success(isId ? `Check-in "${title}" sukses! (+110 PTS)` : `Checked in! (+110 PTS)`);
    } catch {
      toast.error(isId ? 'Gagal menyimpan absen.' : 'Failed to save check-in.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-2 font-extrabold text-white">
          <Users className="h-4 w-4 text-[#B6F51B]" />
          {isId ? 'Progres Kehadiran Sesi' : 'Session Attendance Progress'}
        </span>
        <span className="font-black text-[#D9FF7A] tabular-nums">
          {checkedIn.length} / {sessions.length}
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {sessions.map((s) => {
          const done = checkedIn.includes(s.id);
          return (
            <div
              key={s.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                done
                  ? 'border-emerald-400/45 bg-emerald-500/12'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <div>
                <div className="flex items-center justify-between text-[11px] font-bold text-white/60">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {s.time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {s.room}
                  </span>
                </div>
                <div className="mt-2 text-sm font-black text-white">{s.title}</div>
              </div>

              <button
                type="button"
                disabled={done || busyId !== null}
                onClick={() => void handleCheckIn(s.id, s.title)}
                className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition ${
                  done
                    ? 'bg-emerald-400/20 text-emerald-300'
                    : 'bg-[#B6F51B] text-[#0F0D24] hover:brightness-105'
                }`}
              >
                {done ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isId ? 'Hadir' : 'Checked In'}</span>
                  </>
                ) : (
                  <span>
                    {busyId === s.id
                      ? '…'
                      : isId
                        ? 'Absen Sesi (+110 PTS)'
                        : 'Check-In (+110 PTS)'}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CertificateMiniGame({
  user,
  isId,
}: {
  user: User;
  isId: boolean;
}) {
  const [role, setRole] = useState<'Peserta VIP' | 'Pembicara Tamu' | 'Runner Finisher'>('Peserta VIP');
  const [issued, setIssued] = useState(false);
  const [busy, setBusy] = useState(false);
  const certId = `CERT-${user.uid.slice(0, 6).toUpperCase()}-26`;

  const handleIssue = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'certificate',
        label: `E-Certificate: ${role}`,
        pointsDelta: 130,
      });
      setIssued(true);
      toast.success(isId ? 'E-Sertifikat resmi diterbitkan! (+130 PTS)' : 'Certificate issued! (+130 PTS)');
    } catch {
      toast.error(isId ? 'Gagal menerbitkan sertifikat.' : 'Failed to issue certificate.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[26px] p-6 text-white shadow-2xl">
        <img
          src="/assets/aistudio/image_e4eda68c.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#D9FF7A]">
              <Award className="h-3.5 w-3.5" />
              <span>TixFly Verified Certificate</span>
            </div>
            <div className="mt-3 text-xs font-semibold text-white/80">
              {isId ? 'Diberikan kepada:' : 'Awarded to:'}
            </div>
            <div className="mt-0.5 text-2xl font-black tracking-tight text-white">
              {user.displayName || 'TixFly Attendee'}
            </div>
            <div className="mt-1 text-sm font-bold text-[#D9FF7A]">{role} · Jakarta Fest 2026</div>
            <div className="mt-2 font-mono text-[11px] font-bold text-white/75">{certId}</div>
          </div>

          <div className="shrink-0 self-center rounded-2xl bg-white p-2.5 shadow-lg">
            <QRCodeSVG
              value={`https://tixfly.id/verify/${certId}`}
              size={88}
              level="M"
              fgColor="#3B1EA8"
              bgColor="#FFFFFF"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['Peserta VIP', 'Pembicara Tamu', 'Runner Finisher'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                role === r
                  ? 'border-[#B6F51B] bg-[#B6F51B]/20 text-[#D9FF7A]'
                  : 'border-white/15 bg-white/5 text-white/70 hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleIssue()}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#B6F51B] px-5 py-2.5 text-xs font-black text-[#0F0D24] shadow-lg transition hover:brightness-105 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          <span>
            {issued
              ? isId
                ? 'Terbitkan Ulang (+130 PTS)'
                : 'Re-issue (+130 PTS)'
              : busy
                ? '…'
                : isId
                  ? 'Terbitkan E-Sertifikat (+130 PTS)'
                  : 'Issue E-Certificate (+130 PTS)'}
          </span>
        </button>
      </div>
    </div>
  );
}

export function AnalyticsMiniGame({
  user,
  isId,
  spenderBoard,
  pointsBoard,
  mySpender,
  myPoints,
}: {
  user: User;
  isId: boolean;
  spenderBoard: SpenderLeaderboardEntry[];
  pointsBoard: PointsLeaderboardEntry[];
  mySpender: SpenderLeaderboardEntry | null;
  myPoints: PointsLeaderboardEntry | null;
}) {
  const [busy, setBusy] = useState(false);
  const totalGmv = useMemo(
    () => spenderBoard.reduce((sum, r) => sum + (r.totalSpendIdr || 0), 0),
    [spenderBoard],
  );
  const totalPts = useMemo(
    () => pointsBoard.reduce((sum, r) => sum + (r.gamificationPoints || 0), 0),
    [pointsBoard],
  );

  const handleSync = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'advancedAnalytics',
        label: 'Live Analytics Sync',
        pointsDelta: 110,
      });
      toast.success(isId ? 'Laporan live tersinkronisasi! (+110 PTS)' : 'Live report synced! (+110 PTS)');
    } catch {
      toast.error(isId ? 'Gagal sinkronisasi.' : 'Sync failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-[10px] font-bold uppercase text-white/55">
            {isId ? 'Omzet Top Arena' : 'Top Arena GMV'}
          </div>
          <div className="mt-1 text-base font-black text-[#FDBA74] tabular-nums">
            {formatRp(totalGmv)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-[10px] font-bold uppercase text-white/55">
            {isId ? 'Total Poin Live' : 'Total Live Points'}
          </div>
          <div className="mt-1 text-base font-black text-[#D9FF7A] tabular-nums">
            {totalPts.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-[10px] font-bold uppercase text-white/55">
            {isId ? 'Spend Kamu' : 'Your Spend'}
          </div>
          <div className="mt-1 text-base font-black text-white tabular-nums">
            {formatRp(mySpender?.totalSpendIdr ?? 0)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div className="text-[10px] font-bold uppercase text-white/55">
            {isId ? 'Poin Kamu' : 'Your Points'}
          </div>
          <div className="mt-1 text-base font-black text-emerald-300 tabular-nums">
            {(myPoints?.gamificationPoints ?? 0).toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-[#FDBA74]">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Top Spender POSFly</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {spenderBoard.slice(0, 3).map((r, i) => (
              <div key={r.uid} className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-white/85">
                  #{i + 1} {r.displayName}
                </span>
                <span className="font-black text-[#FDBA74] tabular-nums">
                  {formatRp(r.totalSpendIdr)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-black text-[#D9FF7A]">
            <Trophy className="h-3.5 w-3.5" />
            <span>Top Points Gamification</span>
          </div>
          <div className="space-y-1.5 text-xs">
            {pointsBoard.slice(0, 3).map((r, i) => (
              <div key={r.uid} className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-white/85">
                  #{i + 1} {r.displayName}
                </span>
                <span className="font-black text-[#D9FF7A] tabular-nums">
                  {r.gamificationPoints.toLocaleString('id-ID')} PTS
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSync()}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#B6F51B] px-5 py-2.5 text-xs font-black text-[#0F0D24] shadow-lg transition hover:brightness-105 disabled:opacity-60"
        >
          <BarChart3 className="h-4 w-4" />
          <span>
            {busy
              ? isId
                ? 'Menyinkronkan…'
                : 'Syncing…'
              : isId
                ? 'Sinkronisasi Insight (+110 PTS)'
                : 'Sync Insight (+110 PTS)'}
          </span>
        </button>
      </div>
    </div>
  );
}
