import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gift,
  QrCode,
  RotateCcw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../lib/i18n';

interface WheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  points: number;
  prizeName?: { en: string; id: string };
  fill: string;
  textColor: string;
}

const WHEEL_SLICES: WheelSlice[] = [
  { id: 'p250', label: '+250 PTS', shortLabel: '+250', points: 250, fill: '#6043E8', textColor: '#FFFFFF' },
  { id: 'p100', label: '+100 PTS', shortLabel: '+100', points: 100, fill: '#C6FF34', textColor: '#000000' },
  { id: 'vip', label: 'VIP Pass +300', shortLabel: 'VIP +300', points: 300, prizeName: { en: 'VIP Lounge Pass + 300 PTS', id: 'Akses VIP Lounge + 300 PTS' }, fill: '#171236', textColor: '#C6FF34' },
  { id: 'p150', label: '+150 PTS', shortLabel: '+150', points: 150, fill: '#513EDD', textColor: '#FFFFFF' },
  { id: 'jackpot', label: 'JACKPOT +500', shortLabel: '+500', points: 500, prizeName: { en: 'Grand Jackpot + 500 PTS!', id: 'Grand Jackpot + 500 PTS!' }, fill: '#C6FF34', textColor: '#000000' },
  { id: 'p80', label: '+80 PTS', shortLabel: '+80', points: 80, fill: '#2B2450', textColor: '#FFFFFF' },
  { id: 'merch', label: 'Merch +200', shortLabel: 'Merch', points: 200, prizeName: { en: 'Festival Merch Voucher + 200 PTS', id: 'Voucher Merch + 200 PTS' }, fill: '#765CF0', textColor: '#FFFFFF' },
  { id: 'p120', label: '+120 PTS', shortLabel: '+120', points: 120, fill: '#1F1B3A', textColor: '#C6FF34' },
];

interface BoothQuest {
  id: string;
  name: { en: string; id: string };
  zone: string;
  basePoints: number;
}

const BOOTH_QUESTS: BoothQuest[] = [
  { id: 'stage', name: { en: 'Main Stage Check-in QR', id: 'QR Check-in Main Stage' }, zone: 'Hall A', basePoints: 120 },
  { id: 'sponsor', name: { en: 'Sponsor Booth Alpha Scan', id: 'Scan Booth Sponsor Alpha' }, zone: 'Expo B2', basePoints: 150 },
  { id: 'fnb', name: { en: 'FnB Plaza Cashless Visit', id: 'Kunjungan Plaza FnB' }, zone: 'Food Zone', basePoints: 90 },
  { id: 'photo', name: { en: '360° Photo Wall Checkpoint', id: 'Checkpoint Photo Wall 360°' }, zone: 'Atrium', basePoints: 110 },
];

interface StaffChallenge {
  id: string;
  title: { en: string; id: string };
  staffRole: string;
  basePoints: number;
}

const STAFF_CHALLENGES: StaffChallenge[] = [
  { id: 'trivia', title: { en: 'Stage Live Trivia Winner', id: 'Pemenang Kuis Panggung' }, staffRole: 'Stage Crew #04', basePoints: 220 },
  { id: 'demo', title: { en: 'Completed Product Trial', id: 'Selesai Uji Coba Produk' }, staffRole: 'Booth PIC #11', basePoints: 280 },
  { id: 'social', title: { en: 'Verified IG Story Tag', id: 'Verifikasi Story Event' }, staffRole: 'Media Desk #02', basePoints: 140 },
];

interface LeaderboardParticipant {
  id: string;
  name: string;
  points: number;
  isUser?: boolean;
  tag?: string;
}

const BASE_LEADERBOARD: LeaderboardParticipant[] = [
  { id: 'nabila', name: 'Nabila Kusuma', points: 1640, tag: 'VIP Pass' },
  { id: 'reza', name: 'Reza Pratama', points: 1480, tag: 'All Access' },
  { id: 'clara', name: 'Clara Wijaya', points: 1290, tag: 'Regular' },
  { id: 'bima', name: 'Bima Santoso', points: 1050, tag: 'Early Bird' },
  { id: 'farah', name: 'Farah Amalia', points: 860, tag: 'Regular' },
];

interface ActivityEntry {
  id: string;
  source: string;
  points: number;
  timestamp: string;
}

type DemoTab = 'wheel' | 'points' | 'queue';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function createSlicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function GamificationLiveDemo() {
  const { isId } = useLanguage();
  const [activeTab, setActiveTab] = useState<DemoTab>('wheel');

  // Dynamic Point Configuration state
  const [multiplier, setMultiplier] = useState<1 | 2 | 3>(1);
  const [spinCost, setSpinCost] = useState<0 | 100>(0);

  // User Score & Activities
  const [userPoints, setUserPoints] = useState<number>(1120);
  const [claimedQuests, setClaimedQuests] = useState<string[]>([]);
  const [staffVerifiedIds, setStaffVerifiedIds] = useState<string[]>([]);
  const [referralCount, setReferralCount] = useState<number>(0);
  const [copiedReferral, setCopiedReferral] = useState<boolean>(false);
  const [activities, setActivities] = useState<ActivityEntry[]>([
    {
      id: 'init-1',
      source: isId ? 'Bonus Check-in Tiket Awal' : 'Initial Ticket Check-in Bonus',
      points: 1120,
      timestamp: 'Just now',
    },
  ]);

  // Spin Wheel state
  const [rotation, setRotation] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [lastSpinWin, setLastSpinWin] = useState<{ label: string; points: number } | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  // Queue Management state
  const [queueNumber, setQueueNumber] = useState<number | null>(null);
  const [nowServing, setNowServing] = useState<number>(12);
  const [redeemedReward, setRedeemedReward] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, []);

  const addPoints = (basePoints: number, source: string, useMultiplier = true) => {
    const finalPoints = useMultiplier ? basePoints * multiplier : basePoints;
    setUserPoints((prev) => prev + finalPoints);
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setActivities((prev) => [
      { id: `${Date.now()}-${Math.random()}`, source, points: finalPoints, timestamp: timeLabel },
      ...prev.slice(0, 4),
    ]);
    return finalPoints;
  };

  const handleSpin = () => {
    if (isSpinning) return;
    if (spinCost > 0 && userPoints < spinCost) {
      toast.error(
        isId
          ? `Butuh ${spinCost} PTS untuk putar wheel. Kumpulkan poin dari QR Booth dulu!`
          : `Need ${spinCost} PTS to spin. Collect booth QR points first!`,
      );
      return;
    }

    if (spinCost > 0) {
      setUserPoints((prev) => prev - spinCost);
    }

    const sliceCount = WHEEL_SLICES.length;
    const sliceDeg = 360 / sliceCount;
    const targetIndex = Math.floor(Math.random() * sliceCount);
    const sliceCenterAngle = targetIndex * sliceDeg + sliceDeg / 2;
    // Wheel spins clockwise; top pointer is at 0deg, so sliceCenterAngle lands at top when rotation % 360 === (360 - sliceCenterAngle)
    const desiredMod = (360 - sliceCenterAngle + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const extraSpins = 360 * 5;
    const nextRotation = rotation + extraSpins + deltaMod;

    setIsSpinning(true);
    setLastSpinWin(null);
    setRotation(nextRotation);

    spinTimerRef.current = window.setTimeout(() => {
      const wonSlice = WHEEL_SLICES[targetIndex];
      const awarded = addPoints(
        wonSlice.points,
        `Spin Wheel · ${wonSlice.label}`,
        true,
      );
      const displayReward = wonSlice.prizeName
        ? isId
          ? wonSlice.prizeName.id
          : wonSlice.prizeName.en
        : `+${awarded} PTS`;
      setLastSpinWin({ label: displayReward, points: awarded });
      setIsSpinning(false);
      toast.success(
        isId ? `Selamat! Kamu dapat ${displayReward}` : `You won ${displayReward}!`,
      );
    }, 3600);
  };

  const handleQuestScan = (quest: BoothQuest) => {
    if (claimedQuests.includes(quest.id)) return;
    setClaimedQuests((prev) => [...prev, quest.id]);
    const awarded = addPoints(
      quest.basePoints,
      isId ? `Self-Scan · ${quest.name.id}` : `Self-Scan · ${quest.name.en}`,
    );
    toast.success(`+${awarded} PTS · ${quest.zone}`);
  };

  const handleStaffAward = (challenge: StaffChallenge) => {
    const awarded = addPoints(
      challenge.basePoints,
      isId ? `Staff Award · ${challenge.title.id}` : `Staff Award · ${challenge.title.en}`,
    );
    if (!staffVerifiedIds.includes(challenge.id)) {
      setStaffVerifiedIds((prev) => [...prev, challenge.id]);
    }
    toast.success(
      isId
        ? `${challenge.staffRole} mengirim +${awarded} PTS!`
        : `${challenge.staffRole} verified & awarded +${awarded} PTS!`,
    );
  };

  const handleSimulateReferral = () => {
    const awarded = addPoints(
      200,
      isId ? 'Bonus Referral Teman #0' + (referralCount + 1) : 'Friend Referral Bonus #' + (referralCount + 1),
    );
    setReferralCount((prev) => prev + 1);
    toast.success(
      isId
        ? `Teman bergabung! Kamu dapat +${awarded} Referral PTS.`
        : `Friend joined! +${awarded} Referral PTS added.`,
    );
  };

  const handleCopyReferral = () => {
    const code = 'https://event.tixfly.id/ref/YOU-2027';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedReferral(true);
    toast.success(isId ? 'Link referral disalin!' : 'Referral link copied!');
    window.setTimeout(() => setCopiedReferral(false), 1800);
  };

  const handleJoinQueue = () => {
    setRedeemedReward(false);
    setNowServing(12);
    setQueueNumber(14);
    toast.success(isId ? 'Nomor antrean Q-014 berhasil diambil!' : 'Queue ticket Q-014 issued!');
  };

  const handleAdvanceQueue = () => {
    if (!queueNumber) return;
    setNowServing((prev) => {
      const next = prev + 1;
      if (next >= queueNumber) {
        toast.success(
          isId ? 'Giliran kamu! Silakan klaim hadiah di counter.' : "It's your turn! Ready to redeem at Counter A.",
        );
      }
      return next;
    });
  };

  const handleRedeemAtCounter = () => {
    setRedeemedReward(true);
    const awarded = addPoints(100, isId ? 'Klaim Hadiah Antrean Q-014' : 'Queue Q-014 Reward Claim', false);
    toast.success(
      isId ? `Hadiah diklaim! Bonus +${awarded} PTS.` : `Reward claimed cleanly! +${awarded} Bonus PTS.`,
    );
  };

  const handleResetDemo = () => {
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    setIsSpinning(false);
    setRotation(0);
    setLastSpinWin(null);
    setMultiplier(1);
    setSpinCost(0);
    setUserPoints(1120);
    setClaimedQuests([]);
    setStaffVerifiedIds([]);
    setReferralCount(0);
    setQueueNumber(null);
    setNowServing(12);
    setRedeemedReward(false);
    setActivities([
      {
        id: 'reset-1',
        source: isId ? 'Reset Simulasi Demo' : 'Demo Reset Ready',
        points: 1120,
        timestamp: 'Just now',
      },
    ]);
  };

  const sortedLeaderboard = useMemo(() => {
    const combined: LeaderboardParticipant[] = [
      ...BASE_LEADERBOARD,
      {
        id: 'you',
        name: isId ? 'Kamu (Pengunjung Demo)' : 'You (Live Player)',
        points: userPoints,
        isUser: true,
        tag: `${multiplier}x Active`,
      },
    ];
    return combined.sort((a, b) => b.points - a.points);
  }, [userPoints, multiplier, isId]);

  const userRank = sortedLeaderboard.findIndex((p) => p.isUser) + 1;
  const sliceDeg = 360 / WHEEL_SLICES.length;

  return (
    <section className="mt-12">
      {/* Section Header + Live Player Stats Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-soft-purple px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-brand dark:bg-lime/15 dark:text-lime">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Simulasi Interaktif' : 'Interactive Live Sandbox'}</span>
          </div>
          <h2 className="mt-2.5 text-[clamp(1.65rem,3vw,2.35rem)] font-extrabold tracking-[-0.025em] text-ink">
            {isId ? 'Coba Semua Fitur Gamifikasi Langsung' : 'Try Every Gamification Game & Flow Live'}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-muted sm:text-base">
            {isId
              ? 'Putar Spin Wheel, scan misi QR mandiri, kirim poin dari staff booth, atur antrean hadiah, hingga pantau peringkatmu naik real-time di Leaderboard.'
              : 'Spin the prize wheel, scan self-collection booth QRs, award staff missions, test queue controls, and watch your rank climb the live Leaderboard.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-3 rounded-full border border-border bg-surface px-4 py-2">
            <div className="flex items-center gap-1.5">
              <Trophy className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
              <span className="text-xs font-bold text-muted">Rank</span>
              <span className="text-sm font-extrabold tabular-nums text-ink">#{userRank}</span>
            </div>
            <span className="h-4 w-px bg-border" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-brand dark:text-lime" aria-hidden="true" />
              <span className="text-sm font-extrabold tabular-nums text-brand dark:text-lime">
                {userPoints.toLocaleString()} PTS
              </span>
            </div>
            {multiplier > 1 && (
              <span className="rounded-full bg-lime px-2.5 py-0.5 text-[10px] font-extrabold text-black">
                {multiplier}x BOOST
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-muted whitespace-nowrap transition-colors hover:border-brand hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Reset Demo' : 'Reset Demo'}</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Arena: Left Game Studio + Right Always-On Leaderboard */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left Panel: Mode Switcher & Interactive Mini-Apps */}
        <div className="tixfly-card flex flex-col p-5 sm:p-7">
          {/* Segmented Mode Tabs */}
          <div className="inline-flex w-fit flex-wrap items-center gap-1 rounded-full border border-border bg-surface2/80 p-1">
            {[
              { id: 'wheel' as DemoTab, label: 'Spin Wheel', icon: Award },
              {
                id: 'points' as DemoTab,
                label: isId ? 'QR & Staff + Referral' : 'QR Scan, Staff & Referral',
                icon: QrCode,
              },
              {
                id: 'queue' as DemoTab,
                label: isId ? 'Antrean & Config Poin' : 'Queue & Point Rules',
                icon: SlidersHorizontal,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                    isActive ? 'text-white' : 'text-ink/80 hover:text-brand'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="gamification-demo-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-brand shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'wheel' && (
              <motion.div
                key="tab-wheel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="mt-6 flex flex-1 flex-col items-center justify-between gap-6 sm:flex-row sm:items-center"
              >
                {/* Interactive Spin Wheel SVG */}
                <div className="relative flex shrink-0 items-center justify-center">
                  {/* Top Pointer */}
                  <div
                    className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
                    aria-hidden="true"
                  >
                    <svg width="28" height="24" viewBox="0 0 28 24">
                      <polygon points="14,23 2,2 26,2" fill="#C6FF34" stroke="#0B0B0D" strokeWidth="2.5" />
                    </svg>
                  </div>

                  {/* Rotating SVG Wheel */}
                  <div
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transition: isSpinning
                        ? 'transform 3.6s cubic-bezier(0.14, 0.88, 0.22, 1)'
                        : 'none',
                    }}
                    className="h-[268px] w-[268px] rounded-full shadow-[0_18px_45px_-16px_rgba(96,67,232,0.65)] ring-4 ring-border sm:h-[290px] sm:w-[290px]"
                  >
                    <svg viewBox="0 0 300 300" className="h-full w-full">
                      {WHEEL_SLICES.map((slice, idx) => {
                        const start = idx * sliceDeg;
                        const end = (idx + 1) * sliceDeg;
                        const mid = start + sliceDeg / 2;
                        const textPos = polarToCartesian(150, 150, 96, mid);
                        return (
                          <g key={slice.id}>
                            <path
                              d={createSlicePath(150, 150, 146, start, end)}
                              fill={slice.fill}
                              stroke="#111111"
                              strokeWidth="2"
                            />
                            <text
                              x={textPos.x}
                              y={textPos.y}
                              fill={slice.textColor}
                              fontSize="11"
                              fontWeight="800"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              transform={`rotate(${mid}, ${textPos.x}, ${textPos.y})`}
                            >
                              {slice.shortLabel}
                            </text>
                          </g>
                        );
                      })}
                      <circle cx="150" cy="150" r="34" fill="#111111" stroke="#C6FF34" strokeWidth="3" />
                    </svg>
                  </div>

                  {/* Center Spin Button */}
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={handleSpin}
                    className="absolute z-10 flex h-14 w-14 items-center justify-center rounded-full bg-white text-xs font-black tracking-wide text-black shadow-lg transition-transform hover:scale-105 hover:bg-lime active:scale-95 disabled:opacity-75"
                  >
                    {isSpinning ? '...' : 'SPIN'}
                  </button>
                </div>

                {/* Right Info & Win Status */}
                <div className="flex flex-1 flex-col justify-center">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-soft-purple px-3 py-1 text-[11px] font-bold text-brand dark:bg-lime/15 dark:text-lime">
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Hadiah Instan' : 'Instant Prize Wheel'}</span>
                  </span>
                  <h3 className="mt-3 text-xl font-extrabold tracking-tight text-ink">
                    {isId ? 'Putar & Menangkan Poin atau Hadiah!' : 'Spin & Win Instant Event Rewards'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {isId
                      ? 'Terhubung langsung ke e-ticket peserta dan aturan bobot poin dinamis. Semua hasil otomatis tercatat di Leaderboard.'
                      : 'Tied directly to attendee passes and dynamic multipliers. Every win posts straight to the live Leaderboard.'}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span className="rounded-full bg-surface2 px-3 py-1 font-semibold">
                      {spinCost === 0
                        ? isId
                          ? 'Biaya Spin: Gratis (Demo)'
                          : 'Spin Cost: Free (Demo)'
                        : isId
                          ? `Biaya Spin: ${spinCost} PTS`
                          : `Spin Cost: ${spinCost} PTS`}
                    </span>
                    <span className="rounded-full bg-surface2 px-3 py-1 font-semibold">
                      Multiplier: {multiplier}x
                    </span>
                  </div>

                  {lastSpinWin && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="mt-4 rounded-[16px] border border-lime/40 bg-lime/15 px-4 py-3 text-sm font-bold text-ink"
                    >
                      <span className="text-brand dark:text-lime">
                        {isId ? 'Hasil Spin: ' : 'Latest Win: '}
                      </span>
                      <span>{lastSpinWin.label}</span>
                    </motion.div>
                  )}

                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={handleSpin}
                    className="mt-5 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(96,67,232,0.55)] transition-all hover:bg-brand-hover disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSpinning
                        ? isId
                          ? 'Sedang Memutar...'
                          : 'Spinning Wheel...'
                        : isId
                          ? 'Putar Roda Sekarang'
                          : 'Spin the Wheel Now'}
                    </span>
                  </button>
                </div>
              </motion.div>
            )}

            {activeTab === 'points' && (
              <motion.div
                key="tab-points"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="mt-6 space-y-6"
              >
                {/* Self Point Collection */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-ink">
                      {isId ? '1. Self Point Collection (Scan QR Booth)' : '1. Self Point Collection (QR Booth Check-in)'}
                    </h3>
                    <span className="text-xs font-semibold text-muted">
                      {claimedQuests.length}/{BOOTH_QUESTS.length} {isId ? 'Terklaim' : 'Claimed'}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {BOOTH_QUESTS.map((quest) => {
                      const claimed = claimedQuests.includes(quest.id);
                      return (
                        <button
                          key={quest.id}
                          type="button"
                          disabled={claimed}
                          onClick={() => handleQuestScan(quest)}
                          className={`flex items-center justify-between gap-3 rounded-[16px] border p-3.5 text-left transition-all ${
                            claimed
                              ? 'border-lime/40 bg-lime/10 opacity-85'
                              : 'border-border bg-surface2/60 hover:border-brand hover:bg-soft-purple/50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">
                              {isId ? quest.name.id : quest.name.en}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {quest.zone} · +{quest.basePoints * multiplier} PTS
                            </p>
                          </div>
                          <span
                            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-bold ${
                              claimed
                                ? 'bg-lime text-black'
                                : 'bg-brand text-white'
                            }`}
                          >
                            {claimed ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>{isId ? 'Klaim' : 'Done'}</span>
                              </>
                            ) : (
                              <>
                                <QrCode className="h-3.5 w-3.5" />
                                <span>Scan</span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Staff-managed Point Distribution + Referral Points */}
                <div className="grid gap-4 pt-2 sm:grid-cols-2">
                  <div className="rounded-[18px] border border-border bg-surface2/45 p-4">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      <span>{isId ? '2. Staff-Managed Points' : '2. Staff Point Distribution'}</span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {STAFF_CHALLENGES.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between gap-2 rounded-[12px] border border-border bg-surface px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-ink">
                              {isId ? ch.title.id : ch.title.en}
                            </p>
                            <p className="text-[11px] text-muted">
                              {ch.staffRole} · +{ch.basePoints * multiplier} PTS
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleStaffAward(ch)}
                            className="shrink-0 rounded-full bg-brand px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-brand-hover"
                          >
                            {isId ? 'Verifikasi' : 'Award'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-[18px] border border-border bg-surface2/45 p-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                        <span>3. Referral Points</span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-muted">
                        {isId
                          ? 'Setiap rekan yang mendaftar lewat link undanganmu otomatis menambah +200 PTS (dikalikan multiplier).'
                          : 'Earn instant bonus points whenever friends register or join missions through your personal invite link.'}
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-2 rounded-[12px] border border-border bg-surface px-3 py-2">
                        <span className="truncate text-xs font-semibold text-ink">
                          event.tixfly.id/ref/YOU-2027
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyReferral}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface2 px-2.5 py-1 text-[11px] font-bold text-ink hover:text-brand"
                        >
                          {copiedReferral ? <Check className="h-3 w-3 text-lime" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedReferral ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSimulateReferral}
                      className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 py-2.5 text-xs font-extrabold text-black whitespace-nowrap transition-transform hover:scale-[1.01]"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isId
                          ? `Simulasi Referral (+${200 * multiplier} PTS)`
                          : `Simulate Referral (+${200 * multiplier} PTS)`}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'queue' && (
              <motion.div
                key="tab-queue"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="mt-6 grid gap-4 sm:grid-cols-2"
              >
                {/* Queue Management Simulator */}
                <div className="flex flex-col justify-between rounded-[18px] border border-border bg-surface2/45 p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>Queue Management</span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold text-ink">
                      {isId ? 'Antrean Digital Booth Hadiah' : 'Digital Reward Counter Queue'}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {isId
                        ? 'Cegah kerumunan di booth populer dengan antrean tiket virtual dan panggilan giliran real-time.'
                        : 'Prevent bottlenecks at popular prize counters with digital queue tickets and live counter calls.'}
                    </p>

                    <div className="mt-4 rounded-[14px] border border-border bg-surface p-4">
                      <div className="flex items-center justify-between text-xs text-muted">
                        <span>{isId ? 'Dilayani Sekarang' : 'Now Serving'}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-brand dark:text-lime">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Counter A
                        </span>
                      </div>
                      <p className="mt-1 text-2xl font-black tabular-nums text-ink">
                        Q-{String(nowServing).padStart(3, '0')}
                      </p>

                      {queueNumber && (
                        <div className="mt-3 border-t border-border pt-3 flex items-center justify-between">
                          <span className="text-xs font-semibold text-muted">
                            {isId ? 'Tiket Antrean Kamu:' : 'Your Ticket:'}
                          </span>
                          <span className="rounded-full bg-soft-purple px-3 py-1 text-xs font-extrabold tabular-nums text-brand dark:bg-lime/20 dark:text-lime">
                            Q-{String(queueNumber).padStart(3, '0')}
                            {redeemedReward
                              ? isId
                                ? ' · Selesai'
                                : ' · Redeemed'
                              : nowServing >= queueNumber
                                ? isId
                                  ? ' · Giliran Kamu!'
                                  : ' · Your Turn!'
                                : ` · ${queueNumber - nowServing} ${isId ? 'antrean lagi' : 'ahead'}`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {!queueNumber ? (
                      <button
                        type="button"
                        onClick={handleJoinQueue}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 text-xs font-bold text-white whitespace-nowrap hover:bg-brand-hover"
                      >
                        <span>{isId ? 'Ambil Nomor Antrean (Q-014)' : 'Take Queue Ticket (Q-014)'}</span>
                      </button>
                    ) : redeemedReward ? (
                      <button
                        type="button"
                        onClick={handleJoinQueue}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-xs font-bold text-ink whitespace-nowrap hover:border-brand"
                      >
                        <span>{isId ? 'Ambil Antrean Baru' : 'Re-join Demo Queue'}</span>
                      </button>
                    ) : nowServing >= queueNumber ? (
                      <button
                        type="button"
                        onClick={handleRedeemAtCounter}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-lime px-5 py-2.5 text-xs font-extrabold text-black whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{isId ? 'Klaim Hadiah (+100 Bonus PTS)' : 'Claim Reward (+100 Bonus PTS)'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleAdvanceQueue}
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 py-2.5 text-xs font-bold text-white whitespace-nowrap hover:bg-brand-hover"
                      >
                        <span>{isId ? 'Panggil Antrean Berikutnya →' : 'Advance Counter Call →'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Dynamic Point Configuration */}
                <div className="flex flex-col justify-between rounded-[18px] border border-border bg-surface2/45 p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-brand dark:text-lime">
                      <Flame className="h-4 w-4" aria-hidden="true" />
                      <span>Dynamic Point Configuration</span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold text-ink">
                      {isId ? 'Atur Bobot Poin Real-Time' : 'Live Point Rule Controls'}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      {isId
                        ? 'Ubah multiplier di bawah — efeknya langsung terasa di Spin Wheel, Self-Scan, dan Staff Award.'
                        : 'Toggle live multipliers below — updates Spin Wheel, Booth QR, and Staff rewards instantly.'}
                    </p>

                    <div className="mt-4 space-y-4">
                      <div>
                        <p className="text-xs font-bold text-ink">
                          {isId ? 'Multiplier Poin Event' : 'Event Point Multiplier'}
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                          {([1, 2, 3] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMultiplier(m)}
                              className={`h-10 rounded-full border px-3 text-xs font-extrabold whitespace-nowrap transition-all ${
                                multiplier === m
                                  ? 'border-brand bg-brand text-white shadow-xs'
                                  : 'border-border bg-surface text-ink hover:border-brand/50'
                              }`}
                            >
                              {m}x {m === 1 ? 'Normal' : m === 2 ? 'Happy Hr' : 'Finale'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-bold text-ink">
                          {isId ? 'Biaya Putar Spin Wheel' : 'Spin Wheel Entry Cost'}
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {[
                            { val: 0 as const, label: isId ? 'Gratis (Demo)' : 'Free Pass' },
                            { val: 100 as const, label: '100 PTS / Spin' },
                          ].map((opt) => (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setSpinCost(opt.val)}
                              className={`h-10 rounded-full border px-4 text-xs font-bold whitespace-nowrap transition-all ${
                                spinCost === opt.val
                                  ? 'border-lime bg-lime text-black'
                                  : 'border-border bg-surface text-ink hover:border-brand/50'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 rounded-[12px] border border-border bg-surface px-3.5 py-2.5 text-[11px] font-medium text-muted">
                    {isId
                      ? `Aktif sekarang: Semua misi bernilai ${multiplier}x lipat & Spin Wheel ${spinCost === 0 ? 'gratis' : 'berbayar 100 PTS'}.`
                      : `Live rules: All earned points boosted ${multiplier}x · Spin Wheel is ${spinCost === 0 ? 'free' : '100 PTS per spin'}.`}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Panel: Always-Visible Live Leaderboard + Activity Feed */}
        <div className="tixfly-card flex flex-col justify-between p-5 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white">
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold tracking-tight text-ink">
                    Live Leaderboard
                  </h3>
                  <p className="text-[11px] text-muted">
                    {isId ? 'Naik otomatis saat kamu kumpul poin' : 'Updates live as you earn points'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/20 px-3 py-1 text-[11px] font-bold text-brand dark:text-lime">
                <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse" />
                LIVE
              </span>
            </div>

            {/* Animated Leaderboard Rows */}
            <div className="mt-5 space-y-2">
              {sortedLeaderboard.map((player, index) => (
                <motion.div
                  key={player.id}
                  layout
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className={`flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 ${
                    player.isUser
                      ? 'border-brand bg-brand text-white shadow-[0_10px_24px_-12px_rgba(96,67,232,0.85)]'
                      : 'border-border bg-surface2/60 text-ink'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                        player.isUser
                          ? 'bg-lime text-black'
                          : index === 0
                            ? 'bg-lime/25 text-ink dark:text-lime'
                            : 'bg-surface text-muted'
                      }`}
                    >
                      #{index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{player.name}</p>
                      <p
                        className={`text-[11px] ${
                          player.isUser ? 'text-white/80' : 'text-muted'
                        }`}
                      >
                        {player.tag}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold tabular-nums">
                    {player.points.toLocaleString()} PTS
                  </span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Live Point Activity Feed */}
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              {isId ? 'Riwayat Poin Terbaru' : 'Recent Point Activity'}
            </p>
            <div className="mt-2.5 space-y-1.5">
              {activities.slice(0, 3).map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="truncate font-medium text-ink/90">{act.source}</span>
                  <span className="shrink-0 font-bold tabular-nums text-brand dark:text-lime">
                    +{act.points} PTS
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
