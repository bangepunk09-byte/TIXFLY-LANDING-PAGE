import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Gamepad2,
  X,
  Zap,
} from 'lucide-react';

interface FloatingMoveStickProps {
  label: string;
  onChange: (x: number, y: number) => void;
}

/**
 * Mobile Legends-style dynamic floating movement thumbstick:
 * - Touch anywhere inside the bottom-left zone and the base anchors right under your thumb.
 * - Zero transition lag while dragging (60/120fps instant tracking), compact 42px throw radius.
 * - Glowing directional sector wedge follows your thumb angle + outer sprint ring feedback.
 */
function FloatingMoveStick({ label, onChange }: FloatingMoveStickProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const [state, setState] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    dx: number;
    dy: number;
    angleDeg: number;
    mag: number;
  }>({
    active: false,
    baseX: 0,
    baseY: 0,
    dx: 0,
    dy: 0,
    angleDeg: 0,
    mag: 0,
  });

  const maxR = 42;

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    originRef.current = null;
    setState({
      active: false,
      baseX: 0,
      baseY: 0,
      dx: 0,
      dy: 0,
      angleDeg: 0,
      mag: 0,
    });
    onChange(0, 0);
  }, [onChange]);

  const handleMove = useCallback(
    (clientX: number, clientY: number) => {
      const origin = originRef.current;
      if (!origin) return;
      let dx = clientX - origin.x;
      let dy = clientY - origin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }

      const normDist = Math.min(1, dist / maxR);
      const nx = normDist < 0.06 ? 0 : dx / maxR;
      const ny = normDist < 0.06 ? 0 : dy / maxR;
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

      setState((prev) => ({
        ...prev,
        active: true,
        dx,
        dy,
        angleDeg,
        mag: normDist,
      }));
      onChange(nx, ny);
    },
    [onChange],
  );

  const isOuterSprint = state.active && state.mag > 0.84;

  return (
    <div
      ref={zoneRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        const zone = zoneRef.current;
        if (!zone) return;
        const rect = zone.getBoundingClientRect();
        // Anchor floating pad center smoothly within padded bounds of the left touch zone
        const localX = Math.max(46, Math.min(rect.width - 46, e.clientX - rect.left));
        const localY = Math.max(46, Math.min(rect.height - 46, e.clientY - rect.top));
        originRef.current = { x: rect.left + localX, y: rect.top + localY };
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setState({
          active: true,
          baseX: localX - rect.width / 2,
          baseY: localY - rect.height / 2,
          dx: 0,
          dy: 0,
          angleDeg: 0,
          mag: 0,
        });
        handleMove(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        handleMove(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={reset}
      aria-label={label}
      role="slider"
      aria-valuetext="Floating analog movement joystick"
      className="relative flex h-36 w-40 items-center justify-center select-none touch-none sm:h-40 sm:w-44"
    >
      {/* Floating Base Ring (anchors to thumb position on touch) */}
      <div
        className={`pointer-events-none relative flex h-[96px] w-[96px] items-center justify-center rounded-full border backdrop-blur-md ${
          state.active
            ? isOuterSprint
              ? 'border-[#B6F51B]/80 bg-[#0E0C1D]/72 opacity-100 shadow-[0_0_24px_rgba(182,245,27,0.28)]'
              : 'border-white/40 bg-[#0E0C1D]/72 opacity-100 shadow-2xl'
            : 'border-white/22 bg-[#0E0C1D]/52 opacity-75 shadow-lg transition-all duration-150'
        }`}
        style={{
          transform: `translate3d(${state.baseX}px, ${state.baseY}px, 0)`,
        }}
      >
        {/* MLBB-style directional sector arc */}
        {state.active && state.mag > 0.1 && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{ transform: `rotate(${state.angleDeg}deg)` }}
          >
            <path
              d="M 50 50 L 22 10 A 48 48 0 0 1 78 10 Z"
              fill={isOuterSprint ? 'rgba(182, 245, 27, 0.28)' : 'rgba(124, 58, 237, 0.34)'}
            />
            <path
              d="M 24 11 A 46 46 0 0 1 76 11"
              fill="none"
              stroke={isOuterSprint ? '#B6F51B' : '#A78BFA'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Subtle inner deadzone guide */}
        <div className="pointer-events-none h-9 w-9 rounded-full border border-white/12" />

        {/* Thumb Puck (zero transition while dragging!) */}
        <div
          className={`pointer-events-none absolute h-10 w-10 rounded-full border-2 shadow-lg ${
            state.active ? 'transition-none scale-105' : 'transition-transform duration-150'
          } ${
            isOuterSprint
              ? 'border-white bg-[#B6F51B] shadow-[0_0_14px_rgba(182,245,27,0.65)]'
              : 'border-[#D9FF7A] bg-[#B6F51B]/90'
          }`}
          style={{
            transform: `translate3d(${state.dx}px, ${state.dy}px, 0)`,
          }}
        >
          <span className="absolute inset-2 rounded-full bg-black/15" />
        </div>
      </div>

      {!state.active && (
        <span className="pointer-events-none absolute bottom-1 text-[10px] font-bold tracking-wide text-white/75 drop-shadow">
          {label}
        </span>
      )}
    </div>
  );
}

interface FloatingLookPadProps {
  label: string;
  onStickRate: (x: number, y: number) => void;
  onLookSwipe: (dx: number, dy: number) => void;
}

/**
 * Mobile FPS / MLBB-inspired right camera pad:
 * - Instant 1:1 delta camera swipe as your thumb glides (zero delay).
 * - Also provides smooth continuous rim turning if held near the outer edge.
 */
function FloatingLookPad({ label, onStickRate, onLookSwipe }: FloatingLookPadProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);
  const lastPtrRef = useRef<{ x: number; y: number } | null>(null);
  const [state, setState] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    dx: number;
    dy: number;
  }>({
    active: false,
    baseX: 0,
    baseY: 0,
    dx: 0,
    dy: 0,
  });

  const maxR = 40;

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    originRef.current = null;
    lastPtrRef.current = null;
    setState({ active: false, baseX: 0, baseY: 0, dx: 0, dy: 0 });
    onStickRate(0, 0);
  }, [onStickRate]);

  const handleMove = useCallback(
    (clientX: number, clientY: number) => {
      const origin = originRef.current;
      const last = lastPtrRef.current;
      if (!origin || !last) return;

      const deltaX = clientX - last.x;
      const deltaY = clientY - last.y;
      lastPtrRef.current = { x: clientX, y: clientY };
      if (Math.abs(deltaX) > 0 || Math.abs(deltaY) > 0) {
        onLookSwipe(deltaX, deltaY);
      }

      let dx = clientX - origin.x;
      let dy = clientY - origin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }

      // Gentle edge-hold continuous pan only when pushed close to the rim
      const ratio = dist / maxR;
      if (ratio > 0.68 && dist > 0) {
        const edgeStrength = Math.min(1, (ratio - 0.68) / 0.32);
        onStickRate((dx / maxR) * edgeStrength * 0.85, (dy / maxR) * edgeStrength * 0.65);
      } else {
        onStickRate(0, 0);
      }

      setState((prev) => ({ ...prev, active: true, dx, dy }));
    },
    [onLookSwipe, onStickRate],
  );

  return (
    <div
      ref={zoneRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        const zone = zoneRef.current;
        if (!zone) return;
        const rect = zone.getBoundingClientRect();
        const localX = Math.max(44, Math.min(rect.width - 44, e.clientX - rect.left));
        const localY = Math.max(44, Math.min(rect.height - 44, e.clientY - rect.top));
        originRef.current = { x: rect.left + localX, y: rect.top + localY };
        lastPtrRef.current = { x: e.clientX, y: e.clientY };
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setState({
          active: true,
          baseX: localX - rect.width / 2,
          baseY: localY - rect.height / 2,
          dx: 0,
          dy: 0,
        });
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        handleMove(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={reset}
      aria-label={label}
      role="slider"
      aria-valuetext="Floating camera look pad"
      className="relative flex h-36 w-36 items-center justify-center select-none touch-none sm:h-40 sm:w-40"
    >
      <div
        className={`pointer-events-none relative flex h-[92px] w-[92px] items-center justify-center rounded-full border backdrop-blur-md ${
          state.active
            ? 'border-[#A78BFA]/75 bg-[#0E0C1D]/72 opacity-100 shadow-2xl'
            : 'border-white/20 bg-[#0E0C1D]/50 opacity-75 shadow-lg transition-all duration-150'
        }`}
        style={{
          transform: `translate3d(${state.baseX}px, ${state.baseY}px, 0)`,
        }}
      >
        <div className="pointer-events-none h-8 w-8 rounded-full border border-white/12" />
        <div
          className={`pointer-events-none absolute h-9 w-9 rounded-full border-2 border-[#C4B5FD] bg-[#7C3AED]/90 shadow-lg ${
            state.active ? 'transition-none scale-105' : 'transition-transform duration-150'
          }`}
          style={{
            transform: `translate3d(${state.dx}px, ${state.dy}px, 0)`,
          }}
        >
          <span className="absolute inset-2 rounded-full bg-white/20" />
        </div>
      </div>

      {!state.active && (
        <span className="pointer-events-none absolute bottom-1 text-[10px] font-bold tracking-wide text-white/75 drop-shadow">
          {label}
        </span>
      )}
    </div>
  );
}

export function GameControllerHud({
  mode,
  isId,
  showSticks,
  autoPlay = false,
  altSpanRef,
  speedSpanRef,
  horizonRef,
  onLeftStickChange,
  onRightStickChange,
  onLookSwipe,
  onAltitudeChange,
  onBoostChange,
  onJump,
}: {
  mode: 'walk' | 'drone';
  isId: boolean;
  showSticks: boolean;
  autoPlay?: boolean;
  altSpanRef: RefObject<HTMLSpanElement | null>;
  speedSpanRef: RefObject<HTMLSpanElement | null>;
  horizonRef: RefObject<HTMLDivElement | null>;
  onLeftStickChange: (x: number, y: number) => void;
  onRightStickChange: (x: number, y: number) => void;
  onLookSwipe: (dx: number, dy: number) => void;
  onAltitudeChange: (dir: number) => void;
  onBoostChange: (active: boolean) => void;
  onJump?: () => void;
}) {
  const [altHeld, setAltHeld] = useState<number>(0);
  const [boostHeld, setBoostHeld] = useState(false);

  const handleAltStart = (dir: number) => {
    setAltHeld(dir);
    onAltitudeChange(dir);
  };
  const handleAltEnd = () => {
    setAltHeld(0);
    onAltitudeChange(0);
  };

  const handleBoostStart = () => {
    setBoostHeld(true);
    onBoostChange(true);
  };
  const handleBoostEnd = () => {
    setBoostHeld(false);
    onBoostChange(false);
  };

  return (
    <>
      {/* Minimalist FPV Drone Reticle & Telemetry Strip */}
      {mode === 'drone' && (
        <>
          <div className="pointer-events-none absolute left-1/2 top-[54px] z-20 -translate-x-1/2">
            <div className="flex items-center gap-2.5 rounded-lg border border-white/15 bg-[#0C0A1C]/72 px-3 py-1 text-[11px] font-semibold text-white/90 shadow-lg backdrop-blur-md tabular-nums whitespace-nowrap">
              <span className="font-extrabold text-[#B6F51B]">
                {autoPlay ? 'CINEMA ORBIT' : 'DRONE FPV'}
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>
                ALT <span ref={altSpanRef} className="font-bold text-white">13.5m</span>
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>
                SPD <span ref={speedSpanRef} className="font-bold text-white">0.0 m/s</span>
              </span>
            </div>
          </div>

          {/* Center FPV Reticle */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div
              ref={horizonRef}
              className="relative flex h-16 w-24 items-center justify-center opacity-40"
            >
              <span className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-white" />
              <span className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-white" />
              <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-white" />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-white" />
              <span className="h-px w-5 bg-white/80" />
              <span className="mx-2 h-1.5 w-1.5 rounded-full border border-[#B6F51B]" />
              <span className="h-px w-5 bg-white/80" />
            </div>
          </div>
        </>
      )}

      {/* MLBB-Style Floating Dual Joysticks */}
      {showSticks && !autoPlay && (
        <div className="pointer-events-none absolute inset-x-0 bottom-11 z-20 flex items-end justify-between px-2 sm:bottom-2 sm:px-3">
          {/* Left Floating Move Analog */}
          <div className="pointer-events-auto">
            <FloatingMoveStick
              label={mode === 'drone' ? (isId ? 'Terbang' : 'Fly') : isId ? 'Gerak' : 'Move'}
              onChange={onLeftStickChange}
            />
          </div>

          {/* Right Cluster: Compact Altitude / Turbo + Floating Look Swipe Pad */}
          <div className="pointer-events-auto flex items-end gap-1">
            <div className="mb-8 flex flex-col items-center gap-1.5 select-none touch-none">
              {mode === 'drone' && (
                <>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleAltStart(1);
                    }}
                    onPointerUp={handleAltEnd}
                    onPointerCancel={handleAltEnd}
                    aria-label={isId ? 'Naik' : 'Ascend'}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border text-white shadow-lg backdrop-blur-md transition ${
                      altHeld === 1
                        ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                        : 'border-white/25 bg-[#0E0C1D]/68 hover:border-white/45'
                    }`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleAltStart(-1);
                    }}
                    onPointerUp={handleAltEnd}
                    onPointerCancel={handleAltEnd}
                    aria-label={isId ? 'Turun' : 'Descend'}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border text-white shadow-lg backdrop-blur-md transition ${
                      altHeld === -1
                        ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                        : 'border-white/25 bg-[#0E0C1D]/68 hover:border-white/45'
                    }`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </>
              )}

              {mode === 'walk' && onJump && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onJump();
                  }}
                  aria-label={isId ? 'Lompat' : 'Jump'}
                  title={isId ? 'Lompat (Spasi / X)' : 'Jump (Space / X)'}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#0E0C1D]/68 text-[#B6F51B] shadow-lg backdrop-blur-md transition active:scale-95 active:border-[#B6F51B] active:bg-[#B6F51B] active:text-[#0F0D24] hover:border-white/45"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleBoostStart();
                }}
                onPointerUp={handleBoostEnd}
                onPointerCancel={handleBoostEnd}
                aria-label={mode === 'drone' ? 'Turbo' : 'Sprint'}
                title={mode === 'drone' ? 'Turbo (Shift)' : 'Sprint (Shift)'}
                className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-lg backdrop-blur-md transition ${
                  boostHeld
                    ? 'border-[#FDBA74] bg-[#F06529] text-white'
                    : 'border-white/25 bg-[#0E0C1D]/68 text-white/85 hover:border-white/45'
                }`}
              >
                <Zap className="h-4 w-4" />
              </button>
            </div>

            <FloatingLookPad
              label={mode === 'drone' ? (isId ? 'Gimbal' : 'Gimbal') : isId ? 'Kamera' : 'Look'}
              onStickRate={onRightStickChange}
              onLookSwipe={onLookSwipe}
            />
          </div>
        </div>
      )}
    </>
  );
}

export function GamepadLegendPopover({
  isId,
  connectedName,
  blockedReason,
  onClose,
}: {
  isId: boolean;
  connectedName: string | null;
  blockedReason?: string | null;
  onClose: () => void;
}) {
  const [liveProbe, setLiveProbe] = useState<{
    lx: number;
    ly: number;
    rx: number;
    ry: number;
    pressedCount: number;
    mapping: string;
  }>({ lx: 0, ly: 0, rx: 0, ry: 0, pressedCount: 0, mapping: '' });

  // Live visual DualSense stick test ONLY while popover is open
  useEffect(() => {
    let raf = 0;
    const poll = () => {
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        let pad: Gamepad | null = null;
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected) {
            pad = p;
            if (/dualsense|ps5|wireless controller|sony/i.test(p.id)) break;
          }
        }
        if (pad) {
          const isRawHid = pad.mapping !== 'standard' && pad.axes.length >= 6;
          const lx = pad.axes[0] ?? 0;
          const ly = pad.axes[1] ?? 0;
          const rx = pad.axes[2] ?? 0;
          const ry = isRawHid ? pad.axes[5] ?? 0 : pad.axes[3] ?? 0;
          let pressedCount = 0;
          for (let b = 0; b < pad.buttons.length; b++) {
            if (pad.buttons[b]?.pressed) pressedCount++;
          }
          setLiveProbe({
            lx: Math.abs(lx) < 0.08 ? 0 : lx,
            ly: Math.abs(ly) < 0.08 ? 0 : ly,
            rx: Math.abs(rx) < 0.08 ? 0 : rx,
            ry: Math.abs(ry) < 0.08 ? 0 : ry,
            pressedCount,
            mapping: pad.mapping || 'DualSense HID',
          });
        }
      } catch {
        // Ignore SecurityError
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="pointer-events-auto absolute bottom-14 left-1/2 z-30 w-[min(390px,calc(100%-24px))] -translate-x-1/2 rounded-2xl border border-white/15 bg-[#121024]/95 p-4 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              connectedName ? 'bg-[#B6F51B] text-[#0F0D24]' : 'bg-white/10 text-white/80'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white">
              {connectedName ? 'PS5 DualSense / Gamepad' : isId ? 'Kontroler & Stik PS5' : 'Controller & PS5 DualSense'}
            </div>
            <div className="truncate text-[10.5px] font-medium text-white/65">
              {blockedReason
                ? blockedReason
                : connectedName
                  ? `${connectedName} · ${liveProbe.mapping}`
                  : isId
                    ? 'Klik layar 3D lalu tekan tombol apa saja di stik PS5'
                    : 'Click the 3D viewport, then press any PS5 button'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close controller guide"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 hover:bg-white/15 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Stick Test Strip when connected */}
      {connectedName && (
        <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[10px]">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/40">
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#B6F51B]"
                style={{ transform: `translate(${liveProbe.lx * 8}px, ${liveProbe.ly * 8}px)` }}
              />
            </div>
            <span className="font-bold text-white/75">L-Stick</span>
            <div className="relative flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/40">
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#A78BFA]"
                style={{ transform: `translate(${liveProbe.rx * 8}px, ${liveProbe.ry * 8}px)` }}
              />
            </div>
            <span className="font-bold text-white/75">R-Stick</span>
          </div>
          <span className="font-bold text-[#B6F51B] tabular-nums">
            {liveProbe.pressedCount > 0 ? `${liveProbe.pressedCount} btn active` : 'Ready'}
          </span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">{isId ? 'Analog Kiri' : 'Left Stick'}</span>
          <span className="font-bold text-white">{isId ? 'Jalan / Terbang' : 'Move / Fly'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">{isId ? 'Analog Kanan' : 'Right Stick'}</span>
          <span className="font-bold text-white">{isId ? 'Arah Kamera' : 'Look / Orbit'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">R2 / L2</span>
          <span className="font-bold text-[#B6F51B]">{isId ? 'Naik / Turun' : 'Up / Down'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">△ {isId ? 'Segitiga' : 'Triangle'}</span>
          <span className="font-bold text-white">{isId ? 'Ganti Mode' : 'Switch Mode'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">✕ Cross</span>
          <span className="font-bold text-white">{isId ? 'Pilih / Buka' : 'Select / Open'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">□ Square</span>
          <span className="font-bold text-white">{isId ? 'Auto Drone' : 'Auto Drone'}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2 text-[10px] text-white/55">
        <Compass className="h-3 w-3 shrink-0 text-[#B6F51B]" />
        <span>
          {isId
            ? 'Keyboard: WASD gerak · Space/C naik-turun · Shift turbo · E interaksi'
            : 'Keyboard: WASD move · Space/C up-down · Shift turbo · E interact'}
        </span>
      </div>
    </div>
  );
}
