import type { PointerEvent } from 'react';
import { useMemo, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Copy,
  Mail,
  MapPin,
  Printer,
  Ticket as TicketIcon,
  User,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { EventCover } from '../components/EventCover';
import { getOrderById, getTicketById, getTicketsByOrderId } from '../data/storage';
import type { IssuedTicket } from '../types/tixfly';

export function TicketPage() {
  const { ticketId } = useParams();

  // Support both /ticket/:orderId (shows all tickets in order with switcher)
  // and /ticket/:individualTicketId
  const { tickets, order } = useMemo(() => {
    if (!ticketId) return { tickets: [] as IssuedTicket[], order: undefined };
    const byOrder = getTicketsByOrderId(ticketId);
    if (byOrder.length > 0) {
      return { tickets: byOrder, order: getOrderById(ticketId) };
    }
    const single = getTicketById(ticketId);
    if (single) {
      const siblings = getTicketsByOrderId(single.orderId);
      return {
        tickets: siblings.length > 0 ? siblings : [single],
        order: getOrderById(single.orderId),
      };
    }
    return { tickets: [] as IssuedTicket[], order: undefined };
  }, [ticketId]);

  const initialIdx = useMemo(() => {
    const found = tickets.findIndex((t) => t.id === ticketId);
    return found >= 0 ? found : 0;
  }, [tickets, ticketId]);

  const [activeIndex, setActiveIndex] = useState(initialIdx);
  const activeTicket = tickets[activeIndex] ?? tickets[0];
  const passRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const foilX = useMotionValue(50);
  const foilY = useMotionValue(50);
  const foilOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.5 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.5 });
  const smoothFoilOpacity = useSpring(foilOpacity, { stiffness: 220, damping: 26 });

  const foilBg = useMotionTemplate`radial-gradient(360px circle at ${foilX}% ${foilY}%, rgba(255,255,255,0.34), rgba(198,255,52,0.22) 25%, rgba(96,67,232,0.22) 52%, rgba(34,211,238,0.16) 74%, transparent 100%)`;

  const handlePassPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const node = passRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotateX.set((0.5 - py) * 5.5);
    rawRotateY.set((px - 0.5) * 6.5);
    foilX.set(px * 100);
    foilY.set(py * 100);
    foilOpacity.set(1);
  };

  const handlePassPointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    foilOpacity.set(0);
  };

  if (!activeTicket) {
    return (
      <main className="min-h-screen bg-bg pb-24 pt-[120px]">
        <div className="mx-auto max-w-2xl px-4 text-center">
          <div className="tixfly-card p-10">
            <h1 className="text-2xl font-extrabold text-ink">E-Ticket Not Found</h1>
            <p className="mt-2 text-sm text-muted">
              No issued ticket matches this ID in your browser storage. Complete a guest checkout to mint a new QR e-ticket.
            </p>
            <Link
              to="/events"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Explore Events</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const handleCopyId = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(activeTicket.id).catch(() => {});
    }
    toast.success(`Ticket ID ${activeTicket.id} copied.`);
  };

  const handleResendEmail = () => {
    toast.success(`E-ticket copy simulated for ${activeTicket.holderEmail}.`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[104px]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-10">
        {/* Top confirmation header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to="/events"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Explore More Events</span>
          </Link>

          <div className="inline-flex items-center gap-2 rounded-full bg-soft-lime px-4 py-1.5 text-xs font-bold text-[#2D6A00] dark:text-lime">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Payment Confirmed · Ready for Entry</span>
          </div>
        </div>

        {/* Multi-ticket switcher pill bar */}
        {tickets.length > 1 && (
          <div className="mb-6 flex flex-wrap items-center gap-2 print:hidden">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-muted">
              Passes ({tickets.length}):
            </span>
            {tickets.map((t, idx) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative h-9 rounded-full px-4 text-xs font-semibold transition-colors ${
                  idx === activeIndex
                    ? 'text-white'
                    : 'border border-border bg-surface text-ink hover:border-brand/40'
                }`}
              >
                {idx === activeIndex && (
                  <motion.span
                    layoutId="ticket-pass-switcher-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand shadow-xs"
                  />
                )}
                <span className="relative z-10">Pass {idx + 1} · {t.ticketName}</span>
              </button>
            ))}
          </div>
        )}

        {/* Digital E-Ticket Pass with 3D Tilt & Holographic VIP Foil */}
        <motion.section
          ref={passRef}
          onPointerMove={handlePassPointerMove}
          onPointerLeave={handlePassPointerLeave}
          style={
            prefersReducedMotion
              ? undefined
              : { rotateX, rotateY, transformPerspective: 1100 }
          }
          className="relative overflow-hidden rounded-[28px] border border-border bg-surface shadow-[0_24px_56px_-22px_rgba(96,67,232,0.28)] will-change-transform print:!transform-none"
        >
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              style={{ background: foilBg, opacity: smoothFoilOpacity }}
              className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] mix-blend-soft-light dark:mix-blend-screen print:hidden"
            />
          )}
          {/* Header Banner */}
          <div className="relative">
            <EventCover
              event={{
                title: activeTicket.eventTitle,
                coverImage: activeTicket.eventCoverImage,
                posterTheme: activeTicket.eventPosterTheme,
                category: activeTicket.eventCategory,
                displayDate: activeTicket.eventDate,
                city: activeTicket.eventCity,
              }}
              aspectClassName="aspect-[21/9]"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-[#120D2D]/90 via-[#171236]/45 to-transparent"
              aria-hidden="true"
            />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
                  <TicketIcon className="h-3 w-3" aria-hidden="true" />
                  Valid Entry Pass
                </span>
                <span className="text-xs font-semibold text-white/90 tabular-nums">
                  Pass {activeTicket.sequenceNumber} of {activeTicket.totalInOrder}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                {activeTicket.eventTitle}
              </h1>
              <p className="mt-1 text-sm font-semibold text-lime">
                {activeTicket.ticketName}
              </p>
            </div>
          </div>

          {/* Perforation divider */}
          <div className="relative flex items-center">
            <span className="absolute -left-3 h-6 w-6 rounded-full border border-border bg-bg" aria-hidden="true" />
            <div className="w-full border-t-2 border-dashed border-border" />
            <span className="absolute -right-3 h-6 w-6 rounded-full border border-border bg-bg" aria-hidden="true" />
          </div>

          {/* QR Code & Attendee Info */}
          <div className="grid items-center gap-8 p-6 sm:grid-cols-[0.85fr_1.15fr] sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="rounded-[22px] border border-border bg-white p-4 shadow-xs">
                <QRCodeSVG value={activeTicket.qrValue} size={172} level="H" />
              </div>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-wide text-ink tabular-nums">
                  {activeTicket.id}
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  aria-label="Copy ticket ID"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface2 text-ink transition-colors hover:border-brand hover:text-brand print:hidden"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Present this unique QR code at the venue gate
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    <User className="h-3 w-3" />
                    Attendee
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink">
                    {activeTicket.holderName}
                  </p>
                  <p className="text-xs text-muted">{activeTicket.holderEmail}</p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    Order ID
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink tabular-nums">
                    {activeTicket.orderId}
                  </p>
                  {activeTicket.jerseySize && (
                    <p className="text-xs text-muted">Jersey Size: {activeTicket.jerseySize}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    <Calendar className="h-3 w-3" />
                    Date &amp; Time
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink tabular-nums">
                    {activeTicket.eventDate}
                  </p>
                  <p className="text-xs text-muted tabular-nums">{activeTicket.eventTime}</p>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    <MapPin className="h-3 w-3" />
                    Venue
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink">
                    {activeTicket.eventVenue}
                  </p>
                  <p className="text-xs text-muted">{activeTicket.eventCity}</p>
                </div>
              </div>

              {activeTicket.customMeta && activeTicket.customMeta.length > 0 && (
                <div className="border-t border-border pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    {activeTicket.eventCategory} · Pass Details
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {activeTicket.customMeta.slice(0, 6).map((meta) => (
                      <div
                        key={meta.fieldId}
                        className="rounded-xl border border-border bg-surface2/60 px-3 py-2 text-xs"
                      >
                        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-muted">
                          {meta.label}
                        </p>
                        <p className="mt-0.5 truncate font-bold text-ink">{meta.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {order && (
                <div className="border-t border-border pt-4 text-xs text-muted">
                  Paid via <strong className="text-ink">{order.paymentChannel}</strong> · Single-entry QR validation active
                </div>
              )}
            </div>
          </div>
        </motion.section>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white transition-colors hover:bg-brand-hover"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            onClick={handleResendEmail}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>Resend Email</span>
          </button>
        </div>
      </div>
    </main>
  );
}
