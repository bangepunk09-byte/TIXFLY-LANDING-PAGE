import { useRef, useState, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { FlipHorizontal2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateRangeLabel } from './DateTimeRangePicker';
import { formatIDR } from '../data/pricingConfig';
import { getThemeMeta, type SimTicketCategory, type SimulatorState } from '../types/simulator';

interface SimulatorLanyardPreviewProps {
  state: SimulatorState;
  activeCategory: SimTicketCategory;
  isId: boolean;
}

export function SimulatorLanyardPreview({
  state,
  activeCategory,
  isId,
}: SimulatorLanyardPreviewProps) {
  const theme = getThemeMeta(state.landingTheme, state.customAccentColor);
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [10, -10]), { stiffness: 250, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-12, 12]), { stiffness: 250, damping: 24 });
  const holoShift = useTransform(mouseX, [-0.5, 0.5], ['0%', '100%']);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const slug = state.slug || 'event-slug';
  const qrValue = `https://event.tixfly.id/pass/${slug}/${activeCategory.id}`;
  const dateLabel = formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate);
  const artwork = activeCategory.lanyardImage || activeCategory.ticketImage || state.thumbnail || state.banner;

  return (
    <div className="flex flex-col items-center gap-4 py-1">
      <div
        ref={cardRef}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        className="relative flex flex-col items-center [perspective:1200px]"
      >
        {/* Woven fabric lanyard strap + metallic swivel clasp */}
        <div className="flex flex-col items-center -mb-2 z-10 pointer-events-none">
          <div className="relative h-14 w-44 overflow-hidden">
            <div
              style={{
                backgroundImage: artwork
                  ? `linear-gradient(135deg, ${theme.gradientFrom}C8, ${theme.gradientTo}C8), url(${artwork})`
                  : `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              className="absolute left-12 -top-4 h-24 w-7 rotate-[28deg] rounded-sm border-x border-lime/40 shadow-md"
            />
            <div
              style={{
                backgroundImage: artwork
                  ? `linear-gradient(225deg, ${theme.gradientFrom}C8, ${theme.gradientTo}C8), url(${artwork})`
                  : `linear-gradient(225deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              className="absolute right-12 -top-4 h-24 w-7 -rotate-[28deg] rounded-sm border-x border-lime/40 shadow-md"
            />
          </div>
          {/* Metallic lobster clasp ring */}
          <div className="h-3 w-8 rounded-sm bg-gradient-to-b from-slate-200 via-slate-400 to-slate-200 shadow-sm" />
          <div className="-mt-0.5 h-4 w-2.5 rounded-full border-2 border-slate-300 bg-transparent shadow-xs" />
        </div>

        {/* Interactive PVC Hardcard Badge with 3D Flip */}
        <motion.div
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          animate={{ rotateZ: flipped ? 0 : 0 }}
          className="relative w-[248px] h-[364px] cursor-pointer"
          onClick={() => setFlipped((f) => !f)}
        >
          <motion.div
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={{ type: 'spring', stiffness: 210, damping: 22 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative h-full w-full"
          >
            {/* FRONT FACE */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 flex flex-col overflow-hidden rounded-[20px] border border-white/20 bg-white text-black shadow-[0_28px_50px_rgba(0,0,0,0.52)]"
            >
              {/* Die-cut slot punch */}
              <div className="flex justify-center pt-3">
                <div className="h-2.5 w-12 rounded-full bg-[#100D24] shadow-inner" />
              </div>

              {/* Hero gradient header */}
              <div
                style={{
                  background: `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
                }}
                className="relative mx-3 mt-2.5 flex-1 overflow-hidden rounded-[14px] p-4 text-white flex flex-col justify-between"
              >
                {artwork && (
                  <>
                    <img
                      src={artwork}
                      alt={state.eventName || 'Pass artwork'}
                      referrerPolicy="no-referrer"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/35"
                    />
                  </>
                )}
                {/* Subtle holographic foil shimmer line */}
                <motion.div
                  style={{
                    backgroundPositionX: holoShift,
                    backgroundSize: '220% 100%',
                  }}
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_25%,rgba(198,255,52,0.22)_46%,rgba(56,189,248,0.22)_54%,transparent_75%)]"
                />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-full bg-lime px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-black">
                    {activeCategory.name || 'ALL ACCESS'}
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-white/85">
                    {state.eventType}
                  </span>
                </div>

                <div className="relative z-10 mt-auto">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-lime">
                    {state.category}
                  </p>
                  <h3 className="mt-1 line-clamp-2 text-lg font-black leading-tight tracking-tight">
                    {state.eventName || 'Your Event Title'}
                  </h3>
                  <p className="mt-1 text-[10px] font-semibold text-white/85 tabular-nums">
                    {dateLabel.split('–')[0].trim()} · {state.eventSchedule.startTime} {state.eventSchedule.timezone}
                  </p>
                </div>
              </div>

              {/* Bottom QR & Venue Strip */}
              <div className="flex items-center gap-3 p-3.5">
                <div className="shrink-0 rounded-lg border border-black/10 bg-white p-1.5">
                  <QRCodeSVG value={qrValue} size={62} level="M" bgColor="#FFFFFF" fgColor="#0B0B0D" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-[11px] font-extrabold text-black">
                    {state.location || 'Venue Location'}
                  </p>
                  <p className="truncate text-[10px] font-bold text-brand tabular-nums">
                    {formatIDR(activeCategory.price)}
                  </p>
                  <p className="truncate text-[9px] font-medium text-black/50">
                    event.tixfly.id/{slug.slice(0, 12)}
                  </p>
                </div>
              </div>
            </div>

            {/* BACK FACE */}
            <div
              style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[20px] border border-white/15 bg-[#121024] p-5 text-white shadow-[0_28px_50px_rgba(0,0,0,0.52)]"
            >
              <div>
                <div className="mx-auto mb-3 h-2.5 w-12 rounded-full bg-black/70" />
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-lime">
                  {isId ? 'Ketentuan & Akses Masuk' : 'Entry Terms & Access'}
                </p>
                <p className="mt-2 whitespace-pre-line text-[11px] leading-relaxed text-white/80 line-clamp-6">
                  {state.terms || 'Present this official badge at check-in gate.'}
                </p>
              </div>

              <div className="space-y-2 border-t border-white/12 pt-3 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-white/55">{isId ? 'Open Gate' : 'Gate Window'}</span>
                  <span className="font-bold tabular-nums">{state.openGateTime} – {state.closeGateTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">{isId ? 'Multi-Tap' : 'Re-entry'}</span>
                  <span className="font-bold text-lime">{activeCategory.multiTap ? 'Yes' : 'Single Entry'}</span>
                </div>
                <div className="rounded-lg bg-white/6 px-2.5 py-1.5 text-center font-mono text-[9px] tracking-[0.2em] text-white/75">
                  TIXFLY OFFICIAL PASS
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/8 px-4 text-xs font-bold text-white transition-colors hover:border-lime hover:text-lime"
      >
        <FlipHorizontal2 className="h-3.5 w-3.5" />
        <span>
          {flipped
            ? isId ? 'Lihat Sisi Depan' : 'Show Front Side'
            : isId ? 'Balik Kartu (Sisi Belakang)' : 'Flip Pass (Back Side)'}
        </span>
      </button>
    </div>
  );
}
