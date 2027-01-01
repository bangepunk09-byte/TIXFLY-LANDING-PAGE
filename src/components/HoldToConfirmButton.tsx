import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, Sparkles } from 'lucide-react';

export type HoldButtonVariant = 'lime' | 'brand' | 'danger';
export type HoldButtonSize = 'lg' | 'md' | 'sm';

interface HoldToConfirmButtonProps {
  label: string;
  loadingLabel?: string;
  holdHint: string;
  loading?: boolean;
  disabled?: boolean;
  durationMs?: number;
  size?: HoldButtonSize;
  variant?: HoldButtonVariant;
  fullWidth?: boolean;
  icon?: ReactNode;
  hintPosition?: 'top' | 'bottom';
  className?: string;
  title?: string;
  onConfirm: () => void;
}

const LIQUID_BUBBLES = [
  { posClass: 'top-[20%] right-5', size: 'h-1.5 w-1.5', delay: 0, duration: 0.9 },
  { posClass: 'top-[42%] right-9', size: 'h-1 w-1', delay: 0.16, duration: 0.78 },
  { posClass: 'top-[58%] right-4', size: 'h-2 w-2', delay: 0.08, duration: 1.0 },
  { posClass: 'top-[76%] right-8', size: 'h-1 w-1', delay: 0.26, duration: 0.82 },
  { posClass: 'top-[32%] right-12', size: 'h-1.5 w-1.5', delay: 0.12, duration: 0.92 },
] as const;

const VARIANT_THEME: Record<
  HoldButtonVariant,
  {
    baseButton: string;
    holdingRing: string;
    confirmedRing: string;
    backWave: string;
    frontWave: string;
    liquidBody: string;
    bubble: string;
    invertedText: string;
    hintBadge: string;
  }
> = {
  lime: {
    baseButton: 'bg-lime text-black hover:brightness-105 shadow-lg',
    holdingRing: 'ring-2 ring-lime/80 ring-offset-2 ring-offset-[#171236]',
    confirmedRing: 'ring-2 ring-lime ring-offset-2 ring-offset-[#171236]',
    backWave: 'text-[#4B2CE0]/85',
    frontWave: 'text-[#171236]',
    liquidBody: 'bg-gradient-to-r from-[#120d2b] via-[#1c1347] to-[#171236]',
    bubble: 'bg-lime/60',
    invertedText: 'text-lime',
    hintBadge: 'border-lime/40 bg-[#120d2b] text-lime',
  },
  brand: {
    baseButton:
      'bg-brand text-white hover:bg-brand-hover shadow-[0_10px_24px_-10px_rgba(96,67,232,0.65)]',
    holdingRing: 'ring-2 ring-lime/85 ring-offset-2 ring-offset-surface',
    confirmedRing: 'ring-2 ring-lime ring-offset-2 ring-offset-surface',
    backWave: 'text-[#A3E635]/80',
    frontWave: 'text-lime',
    liquidBody: 'bg-gradient-to-r from-[#B8F528] via-lime to-lime',
    bubble: 'bg-white/75',
    invertedText: 'text-black',
    hintBadge: 'border-brand/40 bg-[#120d2b] text-lime',
  },
  danger: {
    baseButton:
      'border border-border bg-surface2 text-ink hover:border-red-500/45 hover:text-red-500',
    holdingRing: 'ring-2 ring-red-500/80 ring-offset-2 ring-offset-surface',
    confirmedRing: 'ring-2 ring-red-500 ring-offset-2 ring-offset-surface',
    backWave: 'text-rose-400/80',
    frontWave: 'text-red-600',
    liquidBody: 'bg-gradient-to-r from-red-700 via-red-600 to-red-600',
    bubble: 'bg-white/60',
    invertedText: 'text-white',
    hintBadge: 'border-red-500/45 bg-[#1b0c12] text-red-300',
  },
};

export function HoldToConfirmButton({
  label,
  loadingLabel,
  holdHint,
  loading = false,
  disabled = false,
  durationMs = 1100,
  size = 'md',
  variant = 'lime',
  fullWidth = false,
  icon,
  hintPosition = 'top',
  className = '',
  title,
  onConfirm,
}: HoldToConfirmButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const holdTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const resetConfirmTimerRef = useRef<number | null>(null);
  const holdingRef = useRef(false);
  const confirmedRef = useRef(false);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (resetConfirmTimerRef.current !== null) window.clearTimeout(resetConfirmTimerRef.current);
    };
  }, [clearHoldTimer]);

  // Reset confirmed state automatically when loading finishes or validation halts submission
  useEffect(() => {
    if (!loading && confirmedRef.current) {
      resetConfirmTimerRef.current = window.setTimeout(() => {
        confirmedRef.current = false;
        setConfirmed(false);
      }, 360);
    }
  }, [loading]);

  const startHold = useCallback(() => {
    if (disabled || loading || holdingRef.current || confirmedRef.current) return;
    holdingRef.current = true;
    setIsHolding(true);
    setShowHint(false);
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }

    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      holdingRef.current = false;
      confirmedRef.current = true;
      setIsHolding(false);
      setConfirmed(true);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
      onConfirm();
      resetConfirmTimerRef.current = window.setTimeout(() => {
        confirmedRef.current = false;
        setConfirmed(false);
      }, 650);
    }, durationMs);
  }, [clearHoldTimer, disabled, durationMs, loading, onConfirm]);

  const cancelHold = useCallback(
    (triggerHint: boolean) => {
      if (!holdingRef.current) return;
      clearHoldTimer();
      holdingRef.current = false;
      setIsHolding(false);

      if (triggerHint && !confirmedRef.current) {
        setShowHint(true);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => {
          setShowHint(false);
          hintTimerRef.current = null;
        }, 2200);
      }
    },
    [clearHoldTimer],
  );

  const theme = VARIANT_THEME[variant];
  const isSmall = size === 'sm';
  const iconClass = isSmall ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0';
  const btnSizing =
    size === 'lg'
      ? 'h-12 gap-2 px-6 text-sm'
      : size === 'sm'
        ? 'h-9 gap-1.5 px-4 text-xs'
        : 'h-11 gap-2 px-6 text-sm';

  const durationSec = durationMs / 1000;
  const liquidActive = isHolding || confirmed;
  const resolvedIcon = icon ?? <Sparkles className={iconClass} aria-hidden="true" />;
  const resolvedLoadingLabel = loadingLabel ?? label;

  const hintPositionClass =
    hintPosition === 'bottom'
      ? '-bottom-9 right-0'
      : fullWidth
        ? '-top-9 left-1/2 -translate-x-1/2'
        : '-top-9 right-0';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      <AnimatePresence>
        {showHint && !isHolding && !loading && (
          <motion.div
            initial={{ opacity: 0, y: hintPosition === 'bottom' ? -6 : 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: hintPosition === 'bottom' ? -4 : 4, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            role="status"
            className={`pointer-events-none absolute z-30 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-bold shadow-xl ${hintPositionClass} ${theme.hintBadge}`}
          >
            {holdHint}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        title={title}
        disabled={disabled || loading}
        aria-label={`${label} (${holdHint})`}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          startHold();
        }}
        onPointerUp={() => cancelHold(true)}
        onPointerLeave={() => cancelHold(false)}
        onPointerCancel={() => cancelHold(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            cancelHold(true);
          }
        }}
        animate={
          isHolding
            ? { scale: 0.97, x: 0 }
            : confirmed
              ? { scale: [0.97, 1.03, 1], x: 0 }
              : showHint
                ? { scale: 1, x: [0, -3, 3, -2, 0] }
                : { scale: 1, x: 0 }
        }
        transition={
          confirmed
            ? { duration: 0.3, ease: 'easeOut' }
            : showHint && !isHolding
              ? { duration: 0.28, ease: 'easeInOut' }
              : { duration: 0.16, ease: 'easeOut' }
        }
        className={`relative inline-flex shrink-0 cursor-pointer select-none touch-none items-center justify-center overflow-hidden rounded-full font-extrabold transition-shadow disabled:cursor-not-allowed disabled:opacity-70 ${
          fullWidth ? 'w-full' : ''
        } ${btnSizing} ${theme.baseButton} ${
          isHolding ? theme.holdingRing : confirmed ? theme.confirmedRing : ''
        }`}
      >
        {loading ? (
          <>
            <Loader2 className={`${iconClass} animate-spin`} aria-hidden="true" />
            <span>{resolvedLoadingLabel}</span>
          </>
        ) : (
          <>
            {/* Layer 0: Base button label */}
            <span className="relative z-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
              {resolvedIcon}
              <span>{label}</span>
            </span>

            {/* Layer 1: Left-to-right advancing dual-wave liquid fill */}
            <motion.span
              aria-hidden="true"
              initial={{ x: '-128%' }}
              animate={{
                x: confirmed ? '6%' : isHolding ? '5%' : '-128%',
              }}
              transition={
                confirmed
                  ? { duration: 0.12, ease: 'easeOut' }
                  : isHolding
                    ? { duration: durationSec, ease: 'linear' }
                    : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
              }
              className="pointer-events-none absolute inset-y-0 left-0 z-10 h-full w-full"
            >
              {/* Solid liquid body */}
              <span className={`relative block h-full w-full ${theme.liquidBody}`}>
                {/* Rightward streaming micro-bubbles behind the advancing wavefront */}
                {isHolding &&
                  LIQUID_BUBBLES.map((bubble) => (
                    <motion.span
                      key={bubble.posClass}
                      initial={{ x: -16, opacity: 0, scale: 0.55 }}
                      animate={{ x: 14, opacity: [0, 0.8, 0], scale: [0.6, 1.15, 0.7] }}
                      transition={{
                        duration: bubble.duration,
                        delay: bubble.delay,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                      className={`absolute rounded-full ${theme.bubble} ${bubble.posClass} ${bubble.size}`}
                    />
                  ))}
              </span>

              {/* Back translucent vertical wave crest sloshing vertically */}
              <motion.svg
                viewBox="0 0 28 400"
                preserveAspectRatio="none"
                animate={liquidActive ? { y: ['0%', '-50%'] } : { y: '0%' }}
                transition={
                  liquidActive
                    ? { duration: 1.3, ease: 'linear', repeat: Infinity }
                    : { duration: 0.25 }
                }
                className={`absolute -right-5 top-0 h-[200%] w-6 ${theme.backWave}`}
              >
                <path
                  fill="currentColor"
                  d="M0,0 L14,0 C26,35 2,65 14,100 C26,135 2,165 14,200 C26,235 2,265 14,300 C26,335 2,365 14,400 L0,400 Z"
                />
              </motion.svg>

              {/* Front glossy vertical wave crest sloshing in opposite phase */}
              <motion.svg
                viewBox="0 0 28 400"
                preserveAspectRatio="none"
                animate={liquidActive ? { y: ['-50%', '0%'] } : { y: '-25%' }}
                transition={
                  liquidActive
                    ? { duration: 0.95, ease: 'linear', repeat: Infinity }
                    : { duration: 0.25 }
                }
                className={`absolute -right-3.5 top-0 h-[200%] w-5 ${theme.frontWave}`}
              >
                <path
                  fill="currentColor"
                  d="M0,0 L14,0 C2,32 26,68 14,100 C2,132 26,168 14,200 C2,232 26,268 14,300 C2,332 26,368 14,400 L0,400 Z"
                />
              </motion.svg>
            </motion.span>

            {/* Layer 2: Inverted contrast text revealed left-to-right behind the wave front */}
            <motion.span
              aria-hidden="true"
              initial={{ clipPath: 'inset(0 100% 0 0)' }}
              animate={{
                clipPath: liquidActive ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
              }}
              transition={
                confirmed
                  ? { duration: 0.1, ease: 'easeOut' }
                  : isHolding
                    ? { duration: durationSec, ease: 'linear' }
                    : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
              }
              className={`pointer-events-none absolute inset-0 z-20 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full ${theme.invertedText}`}
            >
              {confirmed ? <Check className={iconClass} aria-hidden="true" /> : resolvedIcon}
              <span>{label}</span>
            </motion.span>
          </>
        )}
      </motion.button>
    </div>
  );
}
