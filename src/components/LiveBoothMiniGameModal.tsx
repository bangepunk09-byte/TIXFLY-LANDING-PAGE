import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lazyWithRetry } from '../lib/lazyWithRetry';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Fingerprint,
  Gift,
  Loader2,
  Lock,
  LogIn,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Store,
  Ticket,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { GAME_MODULES, type GameModuleId } from '../data/eventGameConfig';
import {
  recordLiveEventPoints,
  recordPosFlyOrder,
  type GatePassDoc,
  type PointsLeaderboardEntry,
  type SpenderLeaderboardEntry,
} from '../lib/liveEventStore';
import { FNB_TENANTS, type FnbTenantSpec } from './legoVenueSurroundings';
const GameAntiForgeryMini = lazyWithRetry(() =>
  import('./GameAntiForgeryMini').then((m) => ({ default: m.GameAntiForgeryMini })),
);
const GameHandoverMini = lazyWithRetry(() =>
  import('./GameHandoverMini').then((m) => ({ default: m.GameHandoverMini })),
);
const GamePhotoTaggingMini = lazyWithRetry(() =>
  import('./GamePhotoTaggingMini').then((m) => ({ default: m.GamePhotoTaggingMini })),
);
const GameSeatmapMini = lazyWithRetry(() =>
  import('./GameSeatmapMini').then((m) => ({ default: m.GameSeatmapMini })),
);
import {
  AnalyticsMiniGame,
  BagDropMiniGame,
  CertificateMiniGame,
  CloseLoopWalletMiniGame,
  RacePackMiniGame,
  SessionMgmtMiniGame,
} from './LiveBoothExtras';
import {
  adjustWalletBalance,
  getWalletBalance,
  subscribeWalletBalance,
} from '../lib/walletStore';
import { playCelebrationFanfare, spawnConfettiBurst } from '../lib/celebration';

interface LiveBoothMiniGameModalProps {
  moduleId: GameModuleId | null;
  activeFnbTenant?: FnbTenantSpec | null;
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isSigningIn: boolean;
  onSignInGoogle: () => Promise<User | null>;
  langId: 'en' | 'id';
  mySpender: SpenderLeaderboardEntry | null;
  myPoints: PointsLeaderboardEntry | null;
  spenderBoard?: SpenderLeaderboardEntry[];
  pointsBoard?: PointsLeaderboardEntry[];
  gateUnlocked?: boolean;
  gatePass?: GatePassDoc | null;
  gatePassLoading?: boolean;
  onResetGatePass?: () => Promise<void>;
}

interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  emoji: string;
}

const WHEEL_SEGMENTS = [
  { id: 'p250', label: '+250 PTS', points: 250, fill: '#6043E8', text: '#FFFFFF' },
  { id: 'p100', label: '+100 PTS', points: 100, fill: '#C6FF34', text: '#0F0D24' },
  { id: 'vip', label: 'VIP +300', points: 300, fill: '#171236', text: '#C6FF34' },
  { id: 'p150', label: '+150 PTS', points: 150, fill: '#513EDD', text: '#FFFFFF' },
  { id: 'jackpot', label: 'JACKPOT +500', points: 500, fill: '#C6FF34', text: '#0F0D24' },
  { id: 'p80', label: '+80 PTS', points: 80, fill: '#2B2450', text: '#FFFFFF' },
  { id: 'merch', label: 'Merch +200', points: 200, fill: '#765CF0', text: '#FFFFFF' },
  { id: 'p120', label: '+120 PTS', points: 120, fill: '#1F1B3A', text: '#C6FF34' },
];

const FNB_MENUS: Record<string, MenuItem[]> = {
  'kopi-fly': [
    { id: 'kf-aren', name: 'Kopi Susu Arena', category: 'Coffee', price: 32000, emoji: '☕' },
    { id: 'kf-americano', name: 'Iced Americano', category: 'Coffee', price: 28000, emoji: '🧊' },
    { id: 'kf-caramel', name: 'Caramel Macchiato', category: 'Signature', price: 42000, emoji: '🥤' },
    { id: 'kf-croissant', name: 'Butter Croissant', category: 'Pastry', price: 26000, emoji: '🥐' },
  ],
  'crispy-bite': [
    { id: 'cb-strips', name: 'Crispy Chicken Strips', category: 'Snack', price: 45000, emoji: '🍗' },
    { id: 'cb-fries', name: 'Truffle Cheese Fries', category: 'Snack', price: 38000, emoji: '🍟' },
    { id: 'cb-bucket', name: 'Festival Share Bucket', category: 'Bundle', price: 89000, emoji: '🧺' },
    { id: 'cb-lemon', name: 'Honey Lemon Soda', category: 'Drink', price: 24000, emoji: '🍋' },
  ],
  'noodle-lab': [
    { id: 'nl-ramen', name: 'Spicy Tantan Ramen', category: 'Hot Bowl', price: 62000, emoji: '🍜' },
    { id: 'nl-bakmi', name: 'Bakmi Ayam Kampung', category: 'Signature', price: 48000, emoji: '🥢' },
    { id: 'nl-gyoza', name: 'Pan-Seared Gyoza (5pcs)', category: 'Side', price: 35000, emoji: '🥟' },
    { id: 'nl-ocha', name: 'Cold Brew Ocha', category: 'Drink', price: 20000, emoji: '🍵' },
  ],
  'matcha-pop': [
    { id: 'mp-latte', name: 'Uji Matcha Latte', category: 'Matcha', price: 44000, emoji: '🍵' },
    { id: 'mp-float', name: 'Matcha Float Ice', category: 'Signature', price: 48000, emoji: '🍦' },
    { id: 'mp-boba', name: 'Brown Sugar Boba', category: 'Tea', price: 38000, emoji: '🧋' },
    { id: 'mp-mochi', name: 'Matcha Cream Mochi', category: 'Dessert', price: 30000, emoji: '🍡' },
  ],
  'smash-box': [
    { id: 'sb-classic', name: 'Double Smash Burger', category: 'Burger', price: 68000, emoji: '🍔' },
    { id: 'sb-bbq', name: 'Smoky BBQ Beef Melt', category: 'Burger', price: 76000, emoji: '🔥' },
    { id: 'sb-onion', name: 'Crispy Onion Rings', category: 'Side', price: 32000, emoji: '🧅' },
    { id: 'sb-combo', name: 'Stage Combo VIP Box', category: 'Bundle', price: 115000, emoji: '🎁' },
  ],
  'gelato-bar': [
    { id: 'gb-pistachio', name: 'Sicilian Pistachio Cup', category: 'Gelato', price: 42000, emoji: '🍨' },
    { id: 'gb-berry', name: 'Berry Sorbet Cone', category: 'Sorbet', price: 36000, emoji: '🍦' },
    { id: 'gb-choco', name: 'Dark Choco Fudge', category: 'Gelato', price: 40000, emoji: '🍫' },
    { id: 'gb-duo', name: 'Double Scoop Trio Box', category: 'Bundle', price: 78000, emoji: '🎉' },
  ],
};

function formatRp(n: number) {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`;
}

export function getLiveEventTicketCode(uid: string): string {
  return `TIX-${uid.slice(0, 6).toUpperCase()}-26`;
}

export function buildGateScannerUrl(passId: string, ticketCode: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/gate-scanner/${encodeURIComponent(passId)}?code=${encodeURIComponent(ticketCode)}`;
}

function VerticalQrTicketCard({
  user,
  ticketCode,
  scannerUrl,
  isVerified,
  isLoading,
  isId,
}: {
  user: User;
  ticketCode: string;
  scannerUrl: string;
  isVerified: boolean;
  isLoading: boolean;
  isId: boolean;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[320px] overflow-hidden rounded-[28px] px-6 py-7 text-center shadow-[0_26px_64px_-12px_rgba(25,10,80,0.75)]">
      {/* Full-bleed user-supplied purple artwork background */}
      <img
        src="/assets/aistudio/image_e4eda68c.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {isVerified && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-emerald-950/35"
        />
      )}

      {/* Top Title + Simple Instruction */}
      <div className="relative z-10">
        <div className="text-[20px] font-black tracking-tight text-white">
          TixFly Live Pass
        </div>
        <p className="mx-auto mt-1 max-w-[238px] text-[13px] font-semibold leading-snug text-white/90">
          {isVerified
            ? isId
              ? 'QR ini sudah discan (hangus). Login ulang atau buat QR baru untuk onboarding lagi.'
              : 'This QR was already scanned (voided). Sign in again or issue a new QR to re-onboard.'
            : isId
              ? 'Scan ticket ini lewat HP mu (berlaku 1x scan)'
              : 'Scan this ticket with your phone (single-use)'}
        </p>
      </div>

      {/* Prominent Dead-Center White QR Box */}
      <div className="relative z-10 mx-auto mt-5 flex w-fit items-center justify-center rounded-[22px] bg-white p-4 shadow-[0_16px_36px_rgba(15,6,48,0.38)]">
        {isLoading || !scannerUrl ? (
          <div className="flex h-[184px] w-[184px] items-center justify-center">
            <Loader2 className="h-9 w-9 animate-spin text-[#5B35EC]" />
          </div>
        ) : (
          <QRCodeSVG
            value={scannerUrl}
            size={184}
            level="M"
            fgColor={isVerified ? '#0F766E' : '#3B1EA8'}
            bgColor="#FFFFFF"
          />
        )}
        {isVerified && (
          <div className="absolute -bottom-2.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg ring-2 ring-white">
            <CheckCircle2 className="h-3 w-3" />
            <span>{isId ? 'Terpakai · Hangus' : 'Scanned · Void'}</span>
          </div>
        )}
      </div>

      {/* Bottom Ticket Code, Name & Live Status */}
      <div className="relative z-10 mt-6 text-center">
        <div className="font-mono text-sm font-black tracking-[0.14em] text-[#D9FF7A]">
          {ticketCode}
        </div>
        <div className="mt-0.5 truncate text-sm font-extrabold text-white">
          {user.displayName || 'TixFly Attendee'}
        </div>
        <div className="mt-1.5 inline-flex items-center justify-center gap-1.5 text-[11px] font-bold text-white/90">
          {isVerified ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              <span className="text-emerald-200">
                {isId ? 'Tiket · Liveness · KTP OK' : 'Ticket · Liveness · ID OK'}
              </span>
            </>
          ) : (
            <>
              <span className="h-2 w-2 rounded-full bg-[#B6F51B]" />
              <span>{isId ? 'Menunggu scan HP…' : 'Waiting for phone…'}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function MyTicketModal({
  isOpen,
  onClose,
  user,
  gateUnlocked,
  gatePass,
  gatePassLoading = false,
  langId,
  onResetGatePass,
}: {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  gateUnlocked: boolean;
  gatePass?: GatePassDoc | null;
  gatePassLoading?: boolean;
  langId: 'en' | 'id';
  onResetGatePass?: () => Promise<void>;
}) {
  const isId = langId === 'id';

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const ticketCode = gatePass?.ticketCode || (user ? getLiveEventTicketCode(user.uid) : 'TIX-GUEST-26');
  const scannerUrl = gatePass ? buildGateScannerUrl(gatePass.passId, ticketCode) : '';
  const isVerified = gateUnlocked || gatePass?.status === 'verified';

  const copyScannerLink = async () => {
    if (!scannerUrl) return;
    try {
      await navigator.clipboard.writeText(scannerUrl);
      toast.success(isId ? 'Link scanner disalin!' : 'Scanner link copied!');
    } catch {
      toast.error(isId ? 'Gagal menyalin link.' : 'Could not copy link.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && user && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#0A0818]/80 backdrop-blur-md"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex w-full max-w-[332px] flex-col items-center gap-3"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ticket"
              className="absolute -right-2 -top-2 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#141029]/95 text-white shadow-lg transition hover:bg-[#221B47]"
            >
              <X className="h-4 w-4" />
            </button>

            <VerticalQrTicketCard
              user={user}
              ticketCode={ticketCode}
              scannerUrl={scannerUrl}
              isVerified={isVerified}
              isLoading={gatePassLoading}
              isId={isId}
            />

            {scannerUrl && !isVerified && (
              <div className="flex items-center gap-4 text-[11px] font-bold text-white/70">
                <button
                  type="button"
                  onClick={() => void copyScannerLink()}
                  className="inline-flex items-center gap-1 transition hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{isId ? 'Salin Link' : 'Copy Link'}</span>
                </button>
                <span className="h-3 w-px bg-white/20" />
                <a
                  href={scannerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#D9FF7A] transition hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{isId ? 'Buka Scanner' : 'Open Scanner'}</span>
                </a>
              </div>
            )}

            {isVerified && onResetGatePass && (
              <button
                type="button"
                onClick={() => void onResetGatePass()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-[11px] font-extrabold text-white transition hover:bg-white/20"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isId ? 'Buat QR Baru (Ulang Onboarding)' : 'Issue New QR (Re-onboard)'}</span>
              </button>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function LiveBoothMiniGameModal({
  moduleId,
  activeFnbTenant = null,
  isOpen,
  onClose,
  user,
  isSigningIn,
  onSignInGoogle,
  langId,
  mySpender,
  myPoints,
  spenderBoard = [],
  pointsBoard = [],
  gateUnlocked = false,
  gatePass = null,
  gatePassLoading = false,
  onResetGatePass,
}: LiveBoothMiniGameModalProps) {
  const isId = langId === 'id';
  const mod = moduleId ? GAME_MODULES[moduleId] : null;
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const [pickedFnbTenant, setPickedFnbTenant] = useState<FnbTenantSpec | null>(
    activeFnbTenant ?? null,
  );

  useEffect(() => {
    setPickedFnbTenant(activeFnbTenant ?? null);
  }, [activeFnbTenant, isOpen, moduleId]);

  const effectiveFnbTenant = pickedFnbTenant ?? activeFnbTenant ?? null;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const headerTitle = effectiveFnbTenant
    ? `${effectiveFnbTenant.name} · POSFly`
    : mod?.shortName ?? '';
  const headerSub = effectiveFnbTenant
    ? effectiveFnbTenant.sub
    : mod?.categoryLabel[langId] ?? '';

  const isGateTicketMode =
    !effectiveFnbTenant && (moduleId === 'qrCheckin' || moduleId === 'multipleGates');

  return (
    <AnimatePresence>
      {isOpen && (effectiveFnbTenant || (mod && moduleId)) && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#0A0818]/78 backdrop-blur-md"
            onClick={onClose}
          />

          {isGateTicketMode && isVerifiedSignedIn && user ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex w-full max-w-[336px] flex-col items-center"
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute -right-2 -top-2 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#141029]/95 text-white shadow-lg transition hover:bg-[#221B47]"
              >
                <X className="h-4 w-4" />
              </button>

              <GateTicketPhoneScanPanel
                user={user}
                isId={isId}
                gateUnlocked={gateUnlocked}
                gatePass={gatePass}
                gatePassLoading={gatePassLoading}
                onResetGatePass={onResetGatePass}
                onClose={onClose}
              />
            </motion.div>
          ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#121024] text-white shadow-2xl"
          >
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#181530] px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black tracking-wide uppercase ${
                      effectiveFnbTenant
                        ? 'bg-[#F06529] text-white'
                        : 'bg-[#B6F51B] text-[#0F0D24]'
                    }`}
                  >
                    {effectiveFnbTenant ? 'F&B BOOTH' : 'LIVE EVENT'}
                  </span>
                  <span className="text-xs font-semibold text-white/60">{headerSub}</span>
                </div>
                <h2 className="truncate text-lg font-extrabold text-white sm:text-xl">
                  {headerTitle}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {isVerifiedSignedIn && user && (
                  <div className="hidden items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs sm:flex">
                    <div className="flex items-center gap-1.5 font-bold text-[#FDBA74]">
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>{formatRp(mySpender?.totalSpendIdr ?? 0)}</span>
                    </div>
                    <span className="h-3.5 w-px bg-white/15" />
                    <div className="flex items-center gap-1.5 font-bold text-[#D9FF7A]">
                      <Trophy className="h-3.5 w-3.5" />
                      <span>{(myPoints?.gamificationPoints ?? 0).toLocaleString('id-ID')} PTS</span>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {!isVerifiedSignedIn || !user ? (
                <div className="mx-auto flex max-w-md flex-col items-center py-8 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#6043E8]/20 text-[#C6FF34] ring-1 ring-[#6043E8]/40">
                    <Lock className="h-8 w-8" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white">
                    {isId ? 'Login Akun Google untuk Main' : 'Sign In with Google to Play'}
                  </h3>
                  <p className="mt-2 text-sm text-white/70">
                    {isId
                      ? 'Login Google otomatis memberi kamu E-Tiket QR untuk masuk gate, Spin Wheel, & transaksi di setiap booth F&B.'
                      : 'Sign in with Google to receive your live QR e-ticket for gate entry, Spin Wheel, and F&B booth orders.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignInGoogle()}
                    disabled={isSigningIn}
                    className="mt-6 inline-flex items-center gap-2.5 rounded-2xl bg-white px-6 py-3 text-sm font-extrabold text-[#111026] shadow-lg transition hover:bg-[#F3F4F6] disabled:opacity-60"
                  >
                    <LogIn className="h-4 w-4 text-[#6043E8]" />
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
                </div>
              ) : effectiveFnbTenant ? (
                <PosFlyCashierMiniGame
                  user={user}
                  isId={isId}
                  currentSpend={mySpender?.totalSpendIdr ?? 0}
                  tenant={effectiveFnbTenant}
                  onSelectTenant={setPickedFnbTenant}
                />
              ) : moduleId ? (
                <LiveBoothBody
                  moduleId={moduleId}
                  user={user}
                  isId={isId}
                  myPoints={myPoints}
                  mySpender={mySpender}
                  spenderBoard={spenderBoard}
                  pointsBoard={pointsBoard}
                  gateUnlocked={gateUnlocked}
                  gatePass={gatePass}
                  gatePassLoading={gatePassLoading}
                  onResetGatePass={onResetGatePass}
                  onSelectTenant={setPickedFnbTenant}
                  onClose={onClose}
                />
              ) : null}
            </div>
          </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}

function LiveBoothBody({
  moduleId,
  user,
  isId,
  myPoints,
  mySpender,
  spenderBoard,
  pointsBoard,
  gateUnlocked,
  gatePass,
  gatePassLoading,
  onResetGatePass,
  onSelectTenant,
  onClose,
}: {
  moduleId: GameModuleId;
  user: User;
  isId: boolean;
  myPoints: PointsLeaderboardEntry | null;
  mySpender: SpenderLeaderboardEntry | null;
  spenderBoard: SpenderLeaderboardEntry[];
  pointsBoard: PointsLeaderboardEntry[];
  gateUnlocked: boolean;
  gatePass: GatePassDoc | null;
  gatePassLoading: boolean;
  onResetGatePass?: () => Promise<void>;
  onSelectTenant: (tenant: FnbTenantSpec) => void;
  onClose: () => void;
}) {
  if (moduleId === 'gamification') {
    return (
      <SpinWheelMiniGame
        user={user}
        isId={isId}
        currentPts={myPoints?.gamificationPoints ?? 0}
      />
    );
  }
  if (moduleId === 'posFly') {
    return (
      <PosFlyMerchantHub
        isId={isId}
        currentSpend={mySpender?.totalSpendIdr ?? 0}
        onSelectTenant={onSelectTenant}
        onClose={onClose}
      />
    );
  }
  if (moduleId === 'qrCheckin' || moduleId === 'multipleGates') {
    return (
      <GateTicketPhoneScanPanel
        user={user}
        isId={isId}
        gateUnlocked={gateUnlocked}
        gatePass={gatePass}
        gatePassLoading={gatePassLoading}
        onResetGatePass={onResetGatePass}
        onClose={onClose}
      />
    );
  }
  if (moduleId === 'customBranding') {
    return <BrandingMiniGame user={user} isId={isId} />;
  }

  if (
    moduleId === 'antiForgery' ||
    moduleId === 'handover' ||
    moduleId === 'photoTagging' ||
    moduleId === 'seatmap'
  ) {
    return (
      <div className="space-y-4">
        <Suspense
          fallback={
            <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-xs font-semibold text-white/60">
              {isId ? 'Memuat simulator...' : 'Loading simulator...'}
            </div>
          }
        >
          {moduleId === 'antiForgery' && <GameAntiForgeryMini isId={isId} />}
          {moduleId === 'handover' && <GameHandoverMini isId={isId} />}
          {moduleId === 'photoTagging' && <GamePhotoTaggingMini isId={isId} />}
          {moduleId === 'seatmap' && <GameSeatmapMini isId={isId} />}
        </Suspense>
        <ClaimBonusBar
          user={user}
          isId={isId}
          moduleId={moduleId}
          label={
            isId
              ? `Selesai coba ${GAME_MODULES[moduleId].shortName}`
              : `Completed ${GAME_MODULES[moduleId].shortName} demo`
          }
          points={120}
        />
      </div>
    );
  }

  if (moduleId === 'closeLoop') {
    return <CloseLoopWalletMiniGame user={user} isId={isId} />;
  }
  if (moduleId === 'racePack') {
    return <RacePackMiniGame user={user} isId={isId} />;
  }
  if (moduleId === 'bagDrop') {
    return <BagDropMiniGame user={user} isId={isId} />;
  }
  if (moduleId === 'sessionMgmt') {
    return <SessionMgmtMiniGame user={user} isId={isId} />;
  }
  if (moduleId === 'certificate') {
    return <CertificateMiniGame user={user} isId={isId} />;
  }
  return (
    <AnalyticsMiniGame
      user={user}
      isId={isId}
      spenderBoard={spenderBoard}
      pointsBoard={pointsBoard}
      mySpender={mySpender}
      myPoints={myPoints}
    />
  );
}

function GateTicketPhoneScanPanel({
  user,
  isId,
  gateUnlocked,
  gatePass,
  gatePassLoading,
  onResetGatePass,
  onClose,
}: {
  user: User;
  isId: boolean;
  gateUnlocked: boolean;
  gatePass: GatePassDoc | null;
  gatePassLoading: boolean;
  onResetGatePass?: () => Promise<void>;
  onClose: () => void;
}) {
  const ticketCode = gatePass?.ticketCode || getLiveEventTicketCode(user.uid);
  const scannerUrl = gatePass ? buildGateScannerUrl(gatePass.passId, ticketCode) : '';
  const isVerified = gateUnlocked || gatePass?.status === 'verified';

  const copyLink = async () => {
    if (!scannerUrl) return;
    try {
      await navigator.clipboard.writeText(scannerUrl);
      toast.success(isId ? 'Link scanner disalin!' : 'Scanner link copied!');
    } catch {
      toast.error(isId ? 'Gagal menyalin link.' : 'Could not copy link.');
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <VerticalQrTicketCard
        user={user}
        ticketCode={ticketCode}
        scannerUrl={scannerUrl}
        isVerified={isVerified}
        isLoading={gatePassLoading}
        isId={isId}
      />

      {isVerified ? (
        <div className="flex w-full max-w-[320px] flex-col items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-5 py-3 text-sm font-black text-[#0F0D24] shadow-lg transition hover:brightness-105"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{isId ? 'Masuk ke Dalam Arena' : 'Enter Arena Now'}</span>
          </button>

          {onResetGatePass && (
            <button
              type="button"
              onClick={() => void onResetGatePass()}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white/75 transition hover:text-white"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{isId ? 'Buat QR Baru (Ulang Onboarding)' : 'Issue New QR (Re-onboard)'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold text-white/80 backdrop-blur-sm">
            <Fingerprint className="h-3 w-3 text-[#B6F51B]" />
            <span>
              {isId
                ? 'Termasuk Liveness & Verifikasi KTP'
                : 'Includes Liveness & ID Check'}
            </span>
          </div>
          {scannerUrl && (
            <div className="flex items-center gap-4 text-[11px] font-bold text-white/70">
              <button
                type="button"
                onClick={() => void copyLink()}
                className="inline-flex items-center gap-1 transition hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{isId ? 'Salin Link' : 'Copy Link'}</span>
              </button>
              <span className="h-3 w-px bg-white/20" />
              <a
                href={scannerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#D9FF7A] transition hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isId ? 'Buka Scanner' : 'Open Scanner'}</span>
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PosFlyMerchantHub({
  isId,
  currentSpend,
  onSelectTenant,
  onClose,
}: {
  isId: boolean;
  currentSpend: number;
  onSelectTenant: (tenant: FnbTenantSpec) => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F06529]/35 bg-[#F06529]/12 px-4 py-3.5">
        <div>
          <div className="text-xs font-extrabold text-[#FFB185]">
            POSFly Merchant Hub
          </div>
          <p className="mt-0.5 text-xs text-white/80">
            {isId
              ? 'Pilih tenant di bawah untuk langsung beli, atau klik langsung tenda F&B ungu di dalam arena 3D.'
              : 'Select any tenant below to order now, or click any purple F&B booth directly inside the 3D arena.'}
          </p>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-bold uppercase text-white/60">
            {isId ? 'Total Belanja Kamu' : 'Your Total Spend'}
          </div>
          <div className="text-lg font-black text-white tabular-nums">{formatRp(currentSpend)}</div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FNB_TENANTS.map((tenant) => (
          <button
            key={tenant.id}
            type="button"
            onClick={() => onSelectTenant(tenant)}
            className="group flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-left transition hover:border-[#F06529]/65 hover:bg-white/10"
          >
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6043E8]/30 text-[#D9FF7A] transition group-hover:bg-[#F06529] group-hover:text-white">
                <Store className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-black text-white">{tenant.name}</div>
                <div className="truncate text-[11px] font-semibold text-white/60">{tenant.sub}</div>
                <div className="mt-1 text-[10px] font-bold text-[#FDBA74]">
                  {isId ? 'Pesan langsung →' : 'Order now →'}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-2 text-xs font-bold text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <span>{isId ? 'Kembali ke Arena 3D' : 'Back to 3D Arena'}</span>
        </button>
      </div>
    </div>
  );
}

function PosFlyCashierMiniGame({
  user,
  isId,
  currentSpend,
  tenant,
  onSelectTenant,
}: {
  user: User;
  isId: boolean;
  currentSpend: number;
  tenant: FnbTenantSpec;
  onSelectTenant: (tenant: FnbTenantSpec) => void;
}) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [payMethod, setPayMethod] = useState<'nfc' | 'qris'>('nfc');
  const [walletBal, setWalletBal] = useState<number>(() => getWalletBalance(user.uid));

  const menu = useMemo(() => FNB_MENUS[tenant.id] ?? FNB_MENUS['kopi-fly'], [tenant.id]);

  useEffect(() => {
    setCart({});
  }, [tenant.id]);

  useEffect(() => {
    setWalletBal(getWalletBalance(user.uid));
    return subscribeWalletBalance(user.uid, (b) => setWalletBal(b));
  }, [user.uid]);

  const totalIdr = useMemo(
    () => menu.reduce((sum, item) => sum + (cart[item.id] ?? 0) * item.price, 0),
    [cart, menu],
  );
  const itemSummary = useMemo(
    () =>
      menu
        .filter((i) => (cart[i.id] ?? 0) > 0)
        .map((i) => `${cart[i.id]}x ${i.name}`)
        .join(', '),
    [cart, menu],
  );
  const insufficientNfc = payMethod === 'nfc' && totalIdr > 0 && walletBal < totalIdr;

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const handleQuickTopUp = () => {
    adjustWalletBalance(user.uid, 100000);
    toast.success(isId ? 'Saldo NFC +Rp100.000!' : 'NFC Balance +Rp100,000!');
  };

  const handleCheckout = async () => {
    if (totalIdr <= 0 || busy) return;
    if (payMethod === 'nfc' && walletBal < totalIdr) {
      toast.error(
        isId
          ? 'Saldo Close-Loop kurang! Top-up dulu atau pilih QRIS.'
          : 'Insufficient Close-Loop balance! Top up or switch to QRIS.',
      );
      return;
    }
    setBusy(true);
    try {
      const bonusPoints = Math.min(500, Math.max(25, Math.round(totalIdr / 1000)));
      const methodLabel = payMethod === 'nfc' ? 'NFC' : 'QRIS';
      if (payMethod === 'nfc') {
        adjustWalletBalance(user.uid, -totalIdr);
      }
      await recordPosFlyOrder(user, {
        itemLabel: `[${tenant.name} · ${methodLabel}] ${itemSummary || 'POSFly Order'}`,
        totalIdr,
        bonusPoints,
      });
      setCart({});
      playCelebrationFanfare(true, 'jackpot');
      toast.success(
        isId
          ? `Bayar ${methodLabel} di ${tenant.name} ${formatRp(totalIdr)} sukses! (+${bonusPoints} PTS)`
          : `${methodLabel} order at ${tenant.name} ${formatRp(totalIdr)} complete! (+${bonusPoints} PTS)`,
      );
    } catch {
      if (payMethod === 'nfc') {
        adjustWalletBalance(user.uid, totalIdr);
      }
      toast.error(isId ? 'Transaksi gagal disimpan.' : 'Failed to save order.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FNB_TENANTS.map((t) => {
          const active = t.id === tenant.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTenant(t)}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                active
                  ? 'border-[#F06529] bg-[#F06529] text-white'
                  : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.name}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F06529]/30 bg-[#F06529]/10 px-4 py-3">
          <div>
            <div className="text-xs font-extrabold text-[#FFB185]">{tenant.name}</div>
            <div className="text-[10px] text-white/65">
              {isId ? 'Total Spend POSFly' : 'Total POSFly Spend'}
            </div>
          </div>
          <div className="text-base font-black text-white tabular-nums">{formatRp(currentSpend)}</div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#B6F51B]/30 bg-[#6043E8]/20 px-4 py-3">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-[#B6F51B]" />
            <div>
              <div className="text-[10px] font-bold text-white/70">
                {isId ? 'Saldo Close-Loop NFC' : 'Close-Loop NFC Balance'}
              </div>
              <div className="text-sm font-black text-[#D9FF7A] tabular-nums">
                {formatRp(walletBal)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleQuickTopUp}
            className="rounded-lg bg-white/12 px-2.5 py-1 text-[10px] font-black text-white hover:bg-white/20"
          >
            +100k
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {menu.map((item) => {
          const qty = cart[item.id] ?? 0;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{item.emoji}</span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/70">
                    {item.category}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-white">{item.name}</div>
                <div className="text-xs font-extrabold text-[#FDBA74]">{formatRp(item.price)}</div>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => updateQty(item.id, -1)}
                  disabled={qty === 0}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-black">{qty}</span>
                <button
                  type="button"
                  onClick={() => updateQty(item.id, 1)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F06529] text-white hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#191633] p-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPayMethod('nfc')}
              className={`rounded-full px-2.5 py-1 text-[10px] font-black transition ${
                payMethod === 'nfc'
                  ? 'bg-[#B6F51B] text-[#0F0D24]'
                  : 'bg-white/10 text-white/70 hover:text-white'
              }`}
            >
              Saldo NFC
            </button>
            <button
              type="button"
              onClick={() => setPayMethod('qris')}
              className={`rounded-full px-2.5 py-1 text-[10px] font-black transition ${
                payMethod === 'qris'
                  ? 'bg-[#F06529] text-white'
                  : 'bg-white/10 text-white/70 hover:text-white'
              }`}
            >
              QRIS Instan
            </button>
          </div>
          <div className="text-2xl font-black text-white tabular-nums">{formatRp(totalIdr)}</div>
          {insufficientNfc && (
            <div className="text-[10px] font-bold text-amber-300">
              {isId ? 'Saldo NFC kurang — klik +100k atau pilih QRIS.' : 'Low NFC balance — tap +100k or switch to QRIS.'}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleCheckout()}
          disabled={totalIdr <= 0 || busy || insufficientNfc}
          className="inline-flex items-center gap-2 rounded-2xl bg-[#F06529] px-6 py-3 text-sm font-black text-white shadow-lg transition hover:brightness-110 disabled:opacity-45"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>
            {busy
              ? isId
                ? 'Memproses…'
                : 'Processing…'
              : isId
                ? `Bayar (${payMethod.toUpperCase()})`
                : `Pay (${payMethod.toUpperCase()})`}
          </span>
        </button>
      </div>
    </div>
  );
}

function ClaimBonusBar({
  user,
  isId,
  moduleId,
  label,
  points,
}: {
  user: User;
  isId: boolean;
  moduleId: string;
  label: string;
  points: number;
}) {
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const handleClaim = async () => {
    if (busy || claimed) return;
    setBusy(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId,
        label,
        pointsDelta: points,
        checkinDelta: 1,
      });
      setClaimed(true);
      toast.success(`+${points} PTS masuk ke Leaderboard!`);
    } catch {
      toast.error(isId ? 'Gagal menyimpan poin.' : 'Failed to save points.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B6F51B]/30 bg-[#B6F51B]/10 px-4 py-3">
      <div className="text-sm font-semibold text-white/90">
        {isId
          ? `Sudah coba fitur ini? Klaim +${points} PTS ke layar Top Points!`
          : `Finished trying this demo? Claim +${points} PTS to the Top Points screen!`}
      </div>
      <button
        type="button"
        onClick={() => void handleClaim()}
        disabled={busy || claimed}
        className="inline-flex items-center gap-2 rounded-xl bg-[#B6F51B] px-4 py-2 text-xs font-black text-[#0F0D24] transition hover:brightness-105 disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" />
        <span>
          {claimed
            ? isId
              ? 'Terklaim'
              : 'Claimed'
            : busy
              ? isId
                ? 'Menyimpan…'
                : 'Saving…'
              : `+${points} PTS`}
        </span>
      </button>
    </div>
  );
}

function SpinWheelMiniGame({
  user,
  isId,
  currentPts,
}: {
  user: User;
  isId: boolean;
  currentPts: number;
}) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState<{ label: string; points: number } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const conicGradient = useMemo(() => {
    const segAngle = 360 / WHEEL_SEGMENTS.length;
    return `conic-gradient(${WHEEL_SEGMENTS.map(
      (s, i) => `${s.fill} ${i * segAngle}deg ${(i + 1) * segAngle}deg`,
    ).join(', ')})`;
  }, []);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setLastWin(null);

    const winIndex = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segAngle = 360 / WHEEL_SEGMENTS.length;
    const centerAngle = winIndex * segAngle + segAngle / 2;
    const extraTurns = 5 * 360;
    const currentNorm = ((rotation % 360) + 360) % 360;
    const targetDelta = extraTurns + ((360 - centerAngle - currentNorm + 360) % 360);
    setRotation((prev) => prev + targetDelta);

    const won = WHEEL_SEGMENTS[winIndex];
    timerRef.current = window.setTimeout(async () => {
      setSpinning(false);
      setLastWin({ label: won.label, points: won.points });
      try {
        await recordLiveEventPoints(user, {
          moduleId: 'gamification',
          label: `Spin Wheel: ${won.label}`,
          pointsDelta: won.points,
          spinDelta: 1,
        });
        if (won.points >= 250) {
          spawnConfettiBurst(50);
          playCelebrationFanfare(true, 'jackpot');
        }
        toast.success(`Menang ${won.label}! Skor layar panggung langsung diperbarui.`);
      } catch {
        toast.error(isId ? 'Gagal menyimpan skor Spin Wheel.' : 'Failed to save spin points.');
      }
    }, 3400);
  };

  return (
    <div className="grid items-center gap-6 md:grid-cols-2">
      <div className="relative mx-auto flex flex-col items-center">
        <div
          className="z-20 -mb-2 h-0 w-0 border-x-[13px] border-t-[22px] border-x-transparent border-t-[#B6F51B] drop-shadow-md"
          aria-hidden="true"
        />
        <div className="relative h-64 w-64 rounded-full p-2.5 ring-4 ring-[#B6F51B]/70 shadow-[0_0_40px_rgba(182,245,27,0.18)] sm:h-72 sm:w-72">
          <div
            className="relative h-full w-full overflow-hidden rounded-full transition-transform duration-[3300ms] ease-[cubic-bezier(0.16,0.96,0.22,1)]"
            style={{
              background: conicGradient,
              transform: `rotate(${rotation}deg)`,
            }}
          >
            {WHEEL_SEGMENTS.map((seg, i) => {
              const angle = i * (360 / WHEEL_SEGMENTS.length) + 360 / WHEEL_SEGMENTS.length / 2;
              return (
                <div
                  key={seg.id}
                  className="pointer-events-none absolute inset-0 flex items-start justify-center pt-5"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span
                    className="text-[11px] font-black tracking-tight"
                    style={{ color: seg.text }}
                  >
                    {seg.label}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#121024] bg-white text-xs font-black text-[#121024] shadow-lg">
              SPIN
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/60">
            {isId ? 'Total Poin Kamu (Live Sync)' : 'Your Live Points'}
          </div>
          <div className="mt-1 text-3xl font-black text-[#D9FF7A]">
            {currentPts.toLocaleString('id-ID')} <span className="text-base text-white/70">PTS</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B6F51B] px-6 py-4 text-base font-black text-[#0F0D24] shadow-lg transition hover:brightness-105 disabled:opacity-60"
        >
          <Sparkles className="h-5 w-5" />
          <span>
            {spinning
              ? isId
                ? 'Memutar Wheel…'
                : 'Spinning…'
              : isId
                ? 'Putar Spin Wheel Gratis!'
                : 'Spin Wheel for Free!'}
          </span>
        </button>

        {lastWin && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#B6F51B]/40 bg-[#B6F51B]/15 p-4">
            <Gift className="h-6 w-6 shrink-0 text-[#B6F51B]" />
            <div>
              <div className="text-sm font-black text-[#D9FF7A]">
                {isId ? `Selamat! Kamu dapat ${lastWin.label}` : `You won ${lastWin.label}!`}
              </div>
              <div className="text-xs text-white/75">
                {isId
                  ? 'Cek layar Top Points di sebelah kanan panggung utama.'
                  : 'Check the Top Points screen flanking the main stage.'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BrandingMiniGame({ user, isId }: { user: User; isId: boolean }) {
  const [label, setLabel] = useState('TIXFLY VIP 2026');
  const [theme, setTheme] = useState<'purple' | 'lime' | 'orange'>('purple');
  const [saving, setSaving] = useState(false);

  const bgClass =
    theme === 'purple'
      ? 'from-[#6043E8] to-[#2B1B7A]'
      : theme === 'lime'
        ? 'from-[#B6F51B] to-[#6FA406] text-[#0F0D24]'
        : 'from-[#F06529] to-[#A63310]';

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await recordLiveEventPoints(user, {
        moduleId: 'customBranding',
        label: `Custom Wristband: ${label.slice(0, 24)}`,
        pointsDelta: 120,
      });
      toast.success('Desain wristband tersimpan! +120 PTS.');
    } catch {
      toast.error(isId ? 'Gagal menyimpan desain.' : 'Failed to save design.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div
        className={`mx-auto flex h-24 w-full max-w-md items-center justify-between rounded-full bg-gradient-to-r px-8 shadow-xl ${bgClass}`}
      >
        <div className="font-black tracking-wider">{label || 'EVENT PASS'}</div>
        <div className="rounded-lg bg-black/25 px-3 py-1 text-xs font-extrabold text-white">
          RFID · VIP
        </div>
      </div>
      <div className="mx-auto grid max-w-md gap-3 sm:grid-cols-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value.slice(0, 24))}
          placeholder="Nama Event"
          className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-[#B6F51B]"
        />
        <div className="flex gap-2">
          {(['purple', 'lime', 'orange'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTheme(t)}
              className={`flex-1 rounded-xl border px-3 py-2 text-xs font-black capitalize ${
                theme === t ? 'border-[#B6F51B] bg-white/15' : 'border-white/10 bg-white/5'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="text-center">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="rounded-2xl bg-[#B6F51B] px-6 py-3 text-sm font-black text-[#0F0D24] hover:brightness-105 disabled:opacity-60"
        >
          {saving
            ? isId
              ? 'Menyimpan…'
              : 'Saving…'
            : isId
              ? 'Simpan Wristband (+120 PTS)'
              : 'Save Wristband (+120 PTS)'}
        </button>
      </div>
    </div>
  );
}
