import { ArrowUpRight, Calendar, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatIDR } from '../data/pricingConfig';
import { getAvailableTicketCount, getTotalQuota } from '../data/storage';
import { useLanguage } from '../lib/i18n';
import type { EventItem } from '../types/tixfly';
import { EventCover } from './EventCover';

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
    <article className="tixfly-card group flex h-full flex-col overflow-hidden">
      <Link to={`/events/${event.slug}`} className="block overflow-hidden">
        <EventCover event={event} />
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
          <span className="truncate">{event.category}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold whitespace-nowrap shrink-0 ${status.colorClass}`}>
            {statusLabel}
          </span>
        </div>

        <Link to={`/events/${event.slug}`} className="block">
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
    </article>
  );
}
