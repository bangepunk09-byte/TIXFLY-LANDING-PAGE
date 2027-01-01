import { useCallback, useRef, useState, type RefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Gamepad2,
  X,
  Zap,
} from 'lucide-react';

interface VirtualStickProps {
  label: string;
  accent?: 'lime' | 'violet';
  onChange: (x: number, y: number) => void;
}

function VirtualAnalogStick({ label, accent = 'lime', onChange }: VirtualStickProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  }, [onChange]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.35;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      setKnob({ x: dx, y: dy, active: true });

      const nx = Math.abs(dx / maxR) < 0.08 ? 0 : Math.max(-1, Math.min(1, dx / maxR));
      const ny = Math.abs(dy / maxR) < 0.08 ? 0 : Math.max(-1, Math.min(1, dy / maxR));
      onChange(nx, ny);
    },
    [onChange],
  );

  const puckTone =
    accent === 'lime'
      ? 'border-[#B6F51B] bg-[#B6F51B]/85 text-[#0F0D24]'
      : 'border-[#A78BFA] bg-[#7C3AED]/85 text-white';

  return (
    <div className="flex flex-col items-center gap-1 select-none touch-none">
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          reset();
        }}
        onPointerCancel={reset}
        aria-label={label}
        role="slider"
        aria-valuetext="Virtual analog joystick"
        className={`relative flex h-24 w-24 items-center justify-center rounded-full border bg-[#0E0C1D]/62 shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-md transition-colors sm:h-28 sm:w-28 ${
          knob.active ? 'border-white/45' : 'border-white/20 hover:border-white/35'
        }`}
      >
        {/* Subtle inner deadzone guide ring */}
        <div className="pointer-events-none h-10 w-10 rounded-full border border-white/10" />

        <ChevronUp className="pointer-events-none absolute top-1.5 h-3.5 w-3.5 text-white/40" />
        <ChevronDown className="pointer-events-none absolute bottom-1.5 h-3.5 w-3.5 text-white/40" />
        <ChevronLeft className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-white/40" />
        <ChevronRight className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-white/40" />

        <div
          className={`pointer-events-none absolute h-10 w-10 rounded-full border-2 shadow-lg transition-transform duration-75 sm:h-11 sm:w-11 ${puckTone}`}
          style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
        />
      </div>
      <span className="pointer-events-none text-[10px] font-bold tracking-wide text-white/80 drop-shadow">
        {label}
      </span>
    </div>
  );
}

export function GameControllerHud({
  mode,
  isId,
  showSticks,
  altSpanRef,
  speedSpanRef,
  horizonRef,
  onLeftStickChange,
  onRightStickChange,
  onAltitudeChange,
  onBoostChange,
}: {
  mode: 'walk' | 'drone';
  isId: boolean;
  showSticks: boolean;
  altSpanRef: RefObject<HTMLSpanElement | null>;
  speedSpanRef: RefObject<HTMLSpanElement | null>;
  horizonRef: RefObject<HTMLDivElement | null>;
  onLeftStickChange: (x: number, y: number) => void;
  onRightStickChange: (x: number, y: number) => void;
  onAltitudeChange: (dir: number) => void;
  onBoostChange: (active: boolean) => void;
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
              <span className="font-extrabold text-[#B6F51B]">DRONE FPV</span>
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
              className="relative flex h-16 w-24 items-center justify-center opacity-40 transition-transform duration-75"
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

      {/* Mobile-Game Dual Analog Virtual Joysticks (Left Move + Right Look + Altitude/Turbo) */}
      {showSticks && (
        <div className="pointer-events-none absolute inset-x-0 bottom-14 z-20 flex items-end justify-between px-4 sm:bottom-5 sm:px-6">
          {/* Left Joystick: Movement */}
          <div className="pointer-events-auto">
            <VirtualAnalogStick
              label={mode === 'drone' ? (isId ? 'Gerak Drone' : 'Fly Move') : isId ? 'Jalan' : 'Move'}
              accent="lime"
              onChange={onLeftStickChange}
            />
          </div>

          {/* Right Cluster: Altitude / Sprint Buttons + Right Camera Look Joystick */}
          <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3">
            <div className="mb-5 flex flex-col items-center gap-1.5 select-none touch-none">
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
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border text-white shadow-lg backdrop-blur-md transition ${
                      altHeld === 1
                        ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                        : 'border-white/20 bg-[#0E0C1D]/68 hover:border-white/40'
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
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border text-white shadow-lg backdrop-blur-md transition ${
                      altHeld === -1
                        ? 'border-[#B6F51B] bg-[#B6F51B] text-[#0F0D24]'
                        : 'border-white/20 bg-[#0E0C1D]/68 hover:border-white/40'
                    }`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </>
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
                className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg backdrop-blur-md transition ${
                  boostHeld
                    ? 'border-[#FDBA74] bg-[#F06529] text-white'
                    : 'border-white/20 bg-[#0E0C1D]/68 text-white/85 hover:border-white/40'
                }`}
              >
                <Zap className="h-4 w-4" />
              </button>
            </div>

            <VirtualAnalogStick
              label={mode === 'drone' ? (isId ? 'Arah Kamera' : 'Gimbal') : isId ? 'Kamera' : 'Look'}
              accent="violet"
              onChange={onRightStickChange}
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
  onClose,
}: {
  isId: boolean;
  connectedName: string | null;
  onClose: () => void;
}) {
  return (
    <div className="pointer-events-auto absolute bottom-14 left-1/2 z-30 w-[min(370px,calc(100%-24px))] -translate-x-1/2 rounded-2xl border border-white/15 bg-[#121024]/95 p-4 text-white shadow-2xl backdrop-blur-md">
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
              {connectedName
                ? connectedName
                : isId
                  ? 'Colok USB / Bluetooth lalu tekan tombol stik'
                  : 'Connect via USB / Bluetooth & press any button'}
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
          <span className="font-bold text-white">{isId ? 'Buka Booth' : 'Interact'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-white/60">○ Circle</span>
          <span className="font-bold text-white">{isId ? 'Tutup / Overview' : 'Back'}</span>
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
