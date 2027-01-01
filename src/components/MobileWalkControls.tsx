import { useCallback, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

export function MobileWalkControls({
  onKeysChange,
}: {
  onKeysChange: (keys: { KeyW: boolean; KeyS: boolean; KeyA: boolean; KeyD: boolean }) => void;
}) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const reset = useCallback(() => {
    activePointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onKeysChange({ KeyW: false, KeyS: false, KeyA: false, KeyD: false });
  }, [onKeysChange]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.34;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR && dist > 0) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      setKnob({ x: dx, y: dy });

      const thresh = maxR * 0.28;
      onKeysChange({
        KeyW: dy < -thresh,
        KeyS: dy > thresh,
        KeyA: dx < -thresh,
        KeyD: dx > thresh,
      });
    },
    [onKeysChange],
  );

  return (
    <div className="pointer-events-auto fixed bottom-20 left-4 z-30 select-none touch-none lg:hidden">
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activePointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          updateFromClientPos(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerIdRef.current !== e.pointerId) return;
          reset();
        }}
        onPointerCancel={reset}
        aria-label="Virtual walk joystick"
        className="relative flex h-28 w-28 items-center justify-center rounded-full border border-white/25 bg-[#121024]/70 shadow-2xl backdrop-blur-md"
      >
        <ChevronUp className="pointer-events-none absolute top-2 h-4 w-4 text-white/45" />
        <ChevronDown className="pointer-events-none absolute bottom-2 h-4 w-4 text-white/45" />
        <ChevronLeft className="pointer-events-none absolute left-2 h-4 w-4 text-white/45" />
        <ChevronRight className="pointer-events-none absolute right-2 h-4 w-4 text-white/45" />

        <div
          className="pointer-events-none h-11 w-11 rounded-full border-2 border-[#B6F51B] bg-[#B6F51B]/85 shadow-lg transition-transform duration-75"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>
    </div>
  );
}
