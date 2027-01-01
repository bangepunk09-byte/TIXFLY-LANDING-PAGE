import type { MouseEvent, PointerEvent } from 'react';
import { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowUpRight, Calendar, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatIDR } from '../data/pricingConfig';
import { getAvailableTicketCount, getTotalQuota } from '../data/storage';
import { useLanguage } from '../lib/i18n';
import type { EventItem } from '../types/tixfly';
import { EventCover } from './EventCover';
import { useEventPurchaseModal } from './EventPurchaseModal';

interface EventCardProps {
  event: EventItem;
}

const STATUS_META: Record<
  EventItem['status'],
  { label: string; colorClass: string }
> = {
  upcoming: { label: 'Upcoming', colorClass: 'text-brand' },
  ongoing: { label: 'Ongoing', colorClass: 'text-[#2D6A00] dark:text-lime' },
  'sold-out': { label: 'Sold Out', colorClass: 'text-muted' },
  completed: { label: 'Completed', colorClass: 'text-muted' },
};

export function EventCard({ event }: EventCardProps) {
  const { isId } = useLanguage();
  const { openEventPurchaseModal } = useEventPurchaseModal();
  const cardRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const handleOpenEvent = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    openEventPurchaseModal(event.slug);
  };

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 24, mass: 0.45 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 24, mass: 0.45 });
  const smoothOpacity = useSpring(glareOpacity, { stiffness: 240, damping: 26 });

  const holographicBg = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.28), rgba(198,255,52,0.16) 28%, rgba(96,67,232,0.16) 54%, rgba(34,211,238,0.1) 74%, transparent 100%)`;

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const node = cardRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotateX.set((0.5 - py) * 7.5);
    rawRotateY.set((px - 0.5) * 8.5);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareOpacity.set(0);
  };

  const remaining = getAvailableTicketCount(event);
  const quota = getTotalQuota(event);
  const ratioLeft = quota > 0 ? remaining / quota : 0;
  const status = STATUS_META[event.status];

  const statusLabel = isId
    ? event.status === 'upcoming'
      ? 'Mendatang'
      : event.status === 'ongoing'
        ? 'Berlangsung'
        : event.status === 'sold-out'
          ? 'Habis'
          : 'Selesai'
    : status.label;

  const availabilityText =
    event.status === 'sold-out'
      ? isId ? 'Kuota penuh' : 'Allocation claimed'
      : event.status === 'completed'
        ? isId ? 'Event selesai' : 'Event ended'
        : ratioLeft < 0.25
          ? isId ? 'Hampir habis' : 'Selling fast'
          : isId
            ? `Sisa ${remaining.toLocaleString('id-ID')}`
            : `${remaining.toLocaleString('id-ID')} left`;

  const isPurchasable = event.status === 'upcoming' || event.status === 'ongoing';

  return (
    <motion.article
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        prefersReducedMotion
          ? undefined
          : { rotateX, rotateY, transformPerspective: 1000 }
      }
      className="tixfly-card group relative flex h-full flex-col overflow-hidden will-change-transform"
    >
      {/* Holographic foil glare sheen */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ background: holographicBg, opacity: smoothOpacity }}
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] mix-blend-soft-light dark:mix-blend-screen"
        />
      )}

      <Link
        to={`/events/${event.slug}`}
        onClick={handleOpenEvent}
        className="block overflow-hidden"
      >
        <EventCover event={event} />
      </Link>

      <div className="relative z-10 flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
          <span className="truncate">{event.category}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold whitespace-nowrap shrink-0 ${status.colorClass}`}>
            {statusLabel}
          </span>
        </div>

        <Link to={`/events/${event.slug}`} onClick={handleOpenEvent} className="block">
          <h3 className="text-lg font-bold leading-snug tracking-tight text-ink transition-colors group-hover:text-brand line-clamp-2">
            {event.title}
          </h3>
        </Link>

        <div className="mt-3 space-y-1.5 text-sm text-muted">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-brand/80" aria-hidden="true" />
            <span className="truncate tabular-nums">{event.displayDate}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-brand/80" aria-hidden="true" />
            <span className="truncate">
              {event.venue}, {event.city}
            </span>
          </div>
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-end justify-between gap-3 border-t border-border pt-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted">
                {isId ? 'Mulai dari' : 'Starts from'} · {availabilityText}
              </p>
              <p className="mt-0.5 text-base font-extrabold text-ink tabular-nums">
                {formatIDR(event.startingPrice)}
              </p>
            </div>

            <Link
              to={`/events/${event.slug}`}
              onClick={handleOpenEvent}
              className={`inline-flex h-10 items-center justify-center gap-1 rounded-full px-4 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-200 ${
                isPurchasable
                  ? 'bg-brand text-white hover:bg-brand-hover active:scale-[0.98]'
                  : 'border border-border bg-surface2 text-ink hover:border-brand/40'
              }`}
            >
              <span>
                {isPurchasable
                  ? isId ? 'Beli Tiket' : 'Get Ticket'
                  : isId ? 'Detail' : 'Details'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
