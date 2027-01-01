import { useRef, useState, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Scissors, RotateCcw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateRangeLabel } from './DateTimeRangePicker';
import { formatIDR } from '../data/pricingConfig';
import { getThemeMeta, type SimTicketCategory, type SimulatorState } from '../types/simulator';

interface SimulatorTicketPreviewProps {
  state: SimulatorState;
  activeCategory: SimTicketCategory;
  isId: boolean;
}

/** Playful illustrated festival artwork matching the attached ticket stub aesthetic */
function DefaultTicketArtwork({ accent }: { accent: string }) {
  return (
    <svg
      viewBox="0 0 280 280"
      className="h-full w-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="280" height="280" fill="#B59CFF" />
      {/* Bold organic pop shapes */}
      <circle cx="65" cy="52" r="56" fill="#32B778" stroke="#0B0B0D" strokeWidth="3.5" />
      <circle cx="195" cy="36" r="46" fill="#99D8FF" stroke="#0B0B0D" strokeWidth="3.5" />
      <circle cx="115" cy="145" r="58" fill="#18B47E" stroke="#0B0B0D" strokeWidth="3.5" />
      <path
        d="M170 72 L192 98 L224 80 L214 114 L244 134 L208 140 L210 174 L182 152 L152 172 L162 138 L130 122 L164 110 Z"
        fill="#FF94C9"
        stroke="#0B0B0D"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Stylized guitar / cello body */}
      <g transform="rotate(-14 148 54)">
        <ellipse cx="148" cy="48" rx="22" ry="30" fill="#8CD0FF" stroke="#0B0B0D" strokeWidth="3.5" />
        <line x1="148" y1="22" x2="148" y2="74" stroke="#0B0B0D" strokeWidth="2.5" />
        <circle cx="148" cy="48" r="6" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="2.5" />
      </g>
      {/* Orange cloud bubble bottom left */}
      <circle cx="72" cy="238" r="46" fill="#F98437" stroke="#0B0B0D" strokeWidth="3.5" />
      <circle cx="132" cy="222" r="36" fill="#F98437" stroke="#0B0B0D" strokeWidth="3.5" />
      {/* Pink dot & highlight */}
      <circle cx="164" cy="196" r="34" fill="#FF9AC7" stroke="#0B0B0D" strokeWidth="3.5" />
      {/* Crisp black/white piano keys diagonal */}
      <g transform="translate(152 110) rotate(-32)">
        <rect x="0" y="0" width="128" height="32" rx="4" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="3" />
        {[16, 32, 48, 64, 80, 96, 112].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="32" stroke="#0B0B0D" strokeWidth="2.5" />
        ))}
        {[10, 26, 58, 74, 90].map((x) => (
          <rect key={x} x={x} y="0" width="11" height="20" fill="#0B0B0D" />
        ))}
      </g>
      <g transform="translate(150 248) rotate(-24)">
        <rect x="0" y="0" width="116" height="32" rx="4" fill="#FFFFFF" stroke="#0B0B0D" strokeWidth="3" />
        {[16, 32, 48, 64, 80, 96].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="32" stroke="#0B0B0D" strokeWidth="2.5" />
        ))}
        {[10, 26, 58, 74].map((x) => (
          <rect key={x} x={x} y="0" width="11" height="20" fill="#0B0B0D" />
        ))}
      </g>
      {/* Blue bubble bottom right */}
      <circle cx="242" cy="244" r="36" fill="#9BD9FF" stroke="#0B0B0D" strokeWidth="3.5" />
      {/* Floating musical notes */}
      <g fill="#0B0B0D" transform="translate(120 112) rotate(12)">
        <circle cx="0" cy="14" r="5" />
        <rect x="3" y="-6" width="3" height="20" />
        <path d="M5 -6 Q14 -2 12 6" stroke="#0B0B0D" strokeWidth="3" fill="none" />
      </g>
      <g fill={accent} stroke="#0B0B0D" strokeWidth="2" transform="translate(68 158)">
        <circle cx="0" cy="0" r="8" />
        <circle cx="14" cy="12" r="5" />
      </g>
    </svg>
  );
}

/** Crisp deterministic vertical barcode lines */
function VerticalBarcode({ seed }: { seed: string }) {
  const safeSeed = seed || 'TIXFLY';
  const bars = Array.from({ length: 42 }, (_, idx) => {
    const code = safeSeed.charCodeAt(idx % safeSeed.length) + idx * 17;
    const thick = code % 4 === 0 ? 3 : code % 3 === 0 ? 2 : 1;
    const dark = code % 5 !== 0;
    return { idx, thick, dark };
  });

  return (
    <div className="flex h-full w-9 flex-col justify-between overflow-hidden" aria-hidden="true">
      {bars.map((b) => (
        <span
          key={b.idx}
          style={{
            height: `${b.thick + 1}px`,
            backgroundColor: b.dark ? '#0B0B0D' : 'transparent',
          }}
          className="w-full block shrink-0"
        />
      ))}
    </div>
  );
}

export function SimulatorTicketPreview({
  state,
  activeCategory,
  isId,
}: SimulatorTicketPreviewProps) {
  const theme = getThemeMeta(state.landingTheme, state.customAccentColor);
  const [torn, setTorn] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [7, -7]), { stiffness: 260, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-8, 8]), { stiffness: 260, damping: 24 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current || torn) return;
    const rect = cardRef.current.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const slug = state.slug || 'event-slug';
  const serialSeed = `${slug}-${activeCategory.name}-${activeCategory.price}`;
  const serialDigits = Array.from({ length: 12 }, (_, i) =>
    String((serialSeed.charCodeAt(i % serialSeed.length) * (i + 3)) % 10),
  ).join('');
  const formattedSerial = `${serialDigits.slice(0, 2)} ${serialDigits.slice(2, 5)} ${serialDigits.slice(5, 8)} ${serialDigits.slice(8, 12)}`;
  const qrValue = `https://event.tixfly.id/ticket/${slug}-${serialDigits.slice(0, 6)}`;
  const dateLabel = formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate);
  const artwork = activeCategory.ticketImage || state.thumbnail || state.banner;

  return (
    <div className="flex flex-col items-center gap-5 py-2">
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="w-full max-w-[600px] [perspective:1200px]"
      >
        <motion.div
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          className="relative flex w-full select-none items-stretch drop-shadow-[0_26px_44px_rgba(0,0,0,0.45)]"
        >
          {/* Main Left Body (QR + Wavy Artwork) */}
          <div className="relative flex flex-1 overflow-hidden rounded-l-[22px] bg-white text-black min-h-[235px] sm:min-h-[268px]">
            {/* Left White QR Zone */}
            <div className="relative z-10 flex w-[45%] shrink-0 items-center justify-center bg-white p-4 sm:p-6">
              <div className="flex flex-col items-center gap-2">
                <QRCodeSVG
                  value={qrValue}
                  size={156}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#0B0B0D"
                  className="h-auto w-full max-w-[162px]"
                />
              </div>
            </div>

            {/* Organic cloud divider SVG overlapping artwork left edge */}
            <svg
              viewBox="0 0 36 280"
              preserveAspectRatio="none"
              className="pointer-events-none absolute left-[42%] top-0 z-20 h-full w-9"
              aria-hidden="true"
            >
              <path
                d="M0,0 L16,0 Q34,16 14,34 Q36,52 16,74 Q32,96 14,116 Q36,142 15,168 Q34,192 14,218 Q36,246 18,280 L0,280 Z"
                fill="#FFFFFF"
              />
              <path
                d="M16,0 Q34,16 14,34 Q36,52 16,74 Q32,96 14,116 Q36,142 15,168 Q34,192 14,218 Q36,246 18,280"
                fill="none"
                stroke="#0B0B0D"
                strokeWidth="2.2"
              />
            </svg>

            {/* Vibrant Artwork Middle Section */}
            <div className="relative flex-1 overflow-hidden">
              {artwork ? (
                <img
                  src={artwork}
                  alt={state.eventName || 'Ticket artwork'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <DefaultTicketArtwork accent={theme.accent} />
              )}
              {/* Tiny live tier chip overlaid cleanly */}
              <div
                style={{ backgroundColor: theme.accent, color: theme.onAccent }}
                className="absolute bottom-3 right-3 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider shadow-md"
              >
                {activeCategory.name || 'General'}
              </div>
            </div>

            {/* Subtle top/bottom right semicircle cutout on main body */}
            <span className="pointer-events-none absolute -right-2.5 -top-2.5 z-30 h-5 w-5 rounded-full bg-surface" />
            <span className="pointer-events-none absolute -bottom-2.5 -right-2.5 z-30 h-5 w-5 rounded-full bg-surface" />
          </div>

          {/* Perforated Right Tear-Off Stub */}
          <motion.div
            animate={
              torn
                ? { x: 42, y: 24, rotate: 11, opacity: 0.92 }
                : { x: 0, y: 0, rotate: 0, opacity: 1 }
            }
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            className="relative flex w-[132px] shrink-0 overflow-hidden rounded-r-[22px] border-l-[2.5px] border-dashed border-black/75 bg-white text-black sm:w-[162px]"
          >
            {/* Matching top/bottom perforation notches */}
            <span className="pointer-events-none absolute -left-2.5 -top-2.5 z-30 h-5 w-5 rounded-full bg-surface" />
            <span className="pointer-events-none absolute -bottom-2.5 -left-2.5 z-30 h-5 w-5 rounded-full bg-surface" />

            <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 min-w-0">
              {/* Top event title mark */}
              <div className="space-y-0.5">
                <p
                  style={{ color: theme.accent === '#C6FF34' ? '#2D6A00' : theme.accent }}
                  className="line-clamp-2 text-[13px] font-black leading-[1.08] tracking-tight sm:text-[15px]"
                >
                  {state.eventName || 'Your Event Title'}
                </p>
                <p className="truncate text-[9px] font-bold uppercase tracking-wider text-black/55">
                  {state.category}
                </p>
              </div>

              {/* Rotated metadata column (date / time / qty) echoing reference stub */}
              <div className="my-2 flex items-center justify-center">
                <div className="grid grid-cols-3 gap-2 text-[9px] leading-tight text-black/80 [writing-mode:vertical-rl] rotate-180 max-h-[98px]">
                  <div>
                    <span className="text-black/45">{isId ? 'tgl: ' : 'date: '}</span>
                    <span className="font-extrabold tabular-nums">{dateLabel.split('–')[0].trim()}</span>
                  </div>
                  <div>
                    <span className="text-black/45">{isId ? 'jam: ' : 'time: '}</span>
                    <span className="font-extrabold tabular-nums">
                      {state.eventSchedule.startTime || '--:--'}
                    </span>
                  </div>
                  <div>
                    <span className="text-black/45">{isId ? 'tiket: ' : 'tier: '}</span>
                    <span className="font-extrabold tabular-nums">{formatIDR(activeCategory.price)}</span>
                  </div>
                </div>
              </div>

              {/* Bottom location & URL */}
              <div className="space-y-0.5 text-[9px] leading-snug text-black/75">
                <p className="truncate font-bold text-black">
                  {state.location || 'Venue Location'}
                </p>
                <p className="truncate text-black/55">
                  event.tixfly.id/{slug.slice(0, 12)}
                </p>
              </div>
            </div>

            {/* Right Serial + Vertical Barcode */}
            <div className="flex shrink-0 items-center gap-1 border-l border-black/10 py-3 pr-2.5 pl-1">
              <span className="text-[7px] font-bold tracking-[0.14em] text-black/55 tabular-nums [writing-mode:vertical-rl] rotate-180">
                {formattedSerial}
              </span>
              <VerticalBarcode seed={serialSeed} />
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Interactive Tear Controls & Live Summary */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setTorn((prev) => !prev)}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-brand px-5 text-xs font-bold text-white shadow-md transition-all hover:bg-brand-hover active:scale-95"
        >
          {torn ? <RotateCcw className="h-3.5 w-3.5" /> : <Scissors className="h-3.5 w-3.5" />}
          <span>
            {torn
              ? isId ? 'Pasang Kembali Sobekan' : 'Reattach Stub'
              : isId ? 'Simulasi Sobek Tiket' : 'Test Tear Ticket'}
          </span>
        </button>

        <span className="rounded-full border border-border bg-surface2 px-3.5 py-2 text-[11px] font-semibold text-muted tabular-nums">
          {isId ? 'Kode QR berubah live' : 'QR updates live'} · {activeCategory.price > 100000 ? '4%' : activeCategory.price === 0 ? 'Rp0' : 'Rp3.000'} fee
        </span>
      </div>

      <p className="max-w-md text-center text-xs text-white/65">
        {isId
          ? 'Gerakkan kursor di atas tiket untuk efek 3D tilt. Upload gambar di Tab "Tiket & Kategori" atau "Thumbnail" untuk mengganti ilustrasi tengah.'
          : 'Move your cursor over the ticket for live 3D tilt. Upload an image in Ticket Category or Thumbnail to swap the center artwork.'}
      </p>
    </div>
  );
}
