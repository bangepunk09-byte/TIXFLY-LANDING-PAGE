import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  Clock,
  Coins,
  Crown,
  History,
  Loader2,
  ShoppingBag,
  Trophy,
  X,
} from 'lucide-react';
import {
  subscribeUserActivities,
  type PointsLeaderboardEntry,
  type SpenderLeaderboardEntry,
  type UserActivityEntry,
} from '../lib/liveEventStore';

function formatRp(n: number) {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`;
}

function formatTimeAgo(ms: number, isId: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return isId ? 'Baru saja' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

export function LiveLeaderboardDrawer({
  isOpen,
  onClose,
  user,
  isId,
  spenderBoard,
  pointsBoard,
  onOpenLogin,
}: {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isId: boolean;
  spenderBoard: SpenderLeaderboardEntry[];
  pointsBoard: PointsLeaderboardEntry[];
  onOpenLogin: () => void;
}) {
  const [tab, setTab] = useState<'spender' | 'points' | 'history'>('points');
  const [activities, setActivities] = useState<UserActivityEntry[]>([]);
  const [loadingAct, setLoadingAct] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || tab !== 'history' || !user || !user.emailVerified) return;
    setLoadingAct(true);
    const unsub = subscribeUserActivities(
      user.uid,
      (rows) => {
        setActivities(rows);
        setLoadingAct(false);
      },
      () => {
        setLoadingAct(false);
      },
    );
    return () => unsub();
  }, [isOpen, tab, user]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center p-4"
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

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-white/15 bg-[#121024] text-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#181530] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B6F51B] text-[#0F0D24]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black tracking-tight">
                    {isId ? 'Leaderboard & Riwayat Live' : 'Live Leaderboard & History'}
                  </h2>
                  <p className="text-[11px] font-semibold text-white/60">
                    {isId ? 'Tersinkron dengan layar panggung utama' : 'Synced with twin stage screens'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close leaderboard"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-3 gap-1.5 border-b border-white/10 bg-[#151229] p-3">
              <button
                type="button"
                onClick={() => setTab('points')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                  tab === 'points'
                    ? 'bg-[#B6F51B] text-[#0F0D24]'
                    : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Points</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('spender')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                  tab === 'spender'
                    ? 'bg-[#F06529] text-white'
                    : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Spender</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                  tab === 'history'
                    ? 'bg-[#6043E8] text-white'
                    : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>{isId ? 'Riwayat' : 'History'}</span>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4">
              {tab === 'points' && (
                <div className="space-y-2">
                  {pointsBoard.length === 0 ? (
                    <div className="py-10 text-center text-xs text-white/55">
                      {isId ? 'Belum ada skor masuk.' : 'No points recorded yet.'}
                    </div>
                  ) : (
                    pointsBoard.map((row, idx) => {
                      const isMe = user?.uid === row.uid;
                      return (
                        <div
                          key={row.uid}
                          className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                            isMe
                              ? 'border-[#B6F51B]/60 bg-[#B6F51B]/12'
                              : idx === 0
                                ? 'border-amber-400/45 bg-amber-500/10'
                                : 'border-white/10 bg-white/5'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                                idx === 0
                                  ? 'bg-[#B6F51B] text-[#0F0D24]'
                                  : 'bg-white/10 text-white/80'
                              }`}
                            >
                              {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-extrabold text-white">
                                {row.displayName} {isMe && <span className="text-[10px] text-[#D9FF7A]">(YOU)</span>}
                              </div>
                              <div className="truncate text-[10px] font-semibold text-white/55">
                                {row.lastActivityLabel}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-black text-[#D9FF7A] tabular-nums">
                            {row.gamificationPoints.toLocaleString('id-ID')} PTS
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'spender' && (
                <div className="space-y-2">
                  {spenderBoard.length === 0 ? (
                    <div className="py-10 text-center text-xs text-white/55">
                      {isId ? 'Belum ada transaksi F&B masuk.' : 'No F&B orders recorded yet.'}
                    </div>
                  ) : (
                    spenderBoard.map((row, idx) => {
                      const isMe = user?.uid === row.uid;
                      return (
                        <div
                          key={row.uid}
                          className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                            isMe
                              ? 'border-[#F06529]/70 bg-[#F06529]/15'
                              : idx === 0
                                ? 'border-amber-400/45 bg-amber-500/10'
                                : 'border-white/10 bg-white/5'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                                idx === 0
                                  ? 'bg-[#F06529] text-white'
                                  : 'bg-white/10 text-white/80'
                              }`}
                            >
                              {idx === 0 ? <Crown className="h-3.5 w-3.5" /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-extrabold text-white">
                                {row.displayName} {isMe && <span className="text-[10px] text-[#FDBA74]">(YOU)</span>}
                              </div>
                              <div className="truncate text-[10px] font-semibold text-white/55">
                                {row.lastOrderLabel}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-sm font-black text-[#FDBA74] tabular-nums">
                            {formatRp(row.totalSpendIdr)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'history' && (
                <div>
                  {!user || !user.emailVerified ? (
                    <div className="py-10 text-center">
                      <p className="text-sm font-semibold text-white/75">
                        {isId
                          ? 'Login untuk melihat riwayat transaksi & poin pribadimu.'
                          : 'Sign in to view your personal activity log.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLogin();
                        }}
                        className="mt-4 rounded-2xl bg-[#B6F51B] px-5 py-2.5 text-xs font-black text-[#0F0D24] hover:brightness-105"
                      >
                        {isId ? 'Login Sekarang' : 'Sign In Now'}
                      </button>
                    </div>
                  ) : loadingAct ? (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="h-6 w-6 animate-spin text-[#B6F51B]" />
                    </div>
                  ) : activities.length === 0 ? (
                    <div className="py-10 text-center text-xs text-white/55">
                      {isId
                        ? 'Belum ada aktivitas. Coba mainkan booth atau jajan di area F&B!'
                        : 'No activity yet. Play a booth mini-game or order at F&B!'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activities.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-white">
                              {a.label}
                            </div>
                            <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-white/50">
                              <Clock className="h-2.5 w-2.5" />
                              <span>{formatTimeAgo(a.createdAtMs, isId)}</span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-[11px] font-black tabular-nums">
                            {a.spendDeltaIdr > 0 && (
                              <div className="text-[#FDBA74]">{formatRp(a.spendDeltaIdr)}</div>
                            )}
                            {a.pointsDelta > 0 && (
                              <div className="inline-flex items-center gap-0.5 text-[#D9FF7A]">
                                <Coins className="h-3 w-3" />+{a.pointsDelta} PTS
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
