import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EventCover } from '../components/EventCover';
import { formatIDR } from '../data/pricingConfig';
import { getEventBySlug } from '../data/storage';

interface StagePreviewPageProps {
  stageLabel: string;
  title: string;
  description: string;
  showEventPreview?: boolean;
}

export function StagePreviewPage({
  stageLabel,
  title,
  description,
  showEventPreview = false,
}: StagePreviewPageProps) {
  const { slug } = useParams();
  const event = showEventPreview && slug ? getEventBySlug(slug) : undefined;

  return (
    <main className="min-h-screen bg-bg pb-24 pt-[116px]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-10">
        <Link
          to={event ? '/events' : '/'}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{event ? 'Back to Event Catalog' : 'Back to Home'}</span>
        </Link>

        {event ? (
          <div className="tixfly-card mt-6 overflow-hidden">
            <EventCover event={event} aspectClassName="aspect-[16/9]" />
            <div className="p-6 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-wider text-brand">
                {stageLabel} · Ready for Next Phase
              </p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
                {event.title}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-brand" />
                  {event.displayDate} · {event.time}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-brand" />
                  {event.venue}, {event.city}
                </span>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-ink/80">
                {event.description}
              </p>

              <div className="mt-6 border-t border-border pt-6">
                <h2 className="text-sm font-bold text-ink">Available Ticket Tiers</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {event.tickets.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-[14px] border border-border bg-surface2/60 p-4"
                    >
                      <div>
                        <p className="text-sm font-bold text-ink">{t.name}</p>
                        <p className="text-xs text-muted">
                          {Math.max(0, t.quota - t.sold).toLocaleString('id-ID')} remaining
                        </p>
                      </div>
                      <span className="text-sm font-bold text-brand tabular-nums">
                        {formatIDR(t.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 rounded-[14px] bg-soft-purple px-4 py-3 text-sm text-ink">
                Full interactive ticket selection, guest checkout, payment simulation, and QR e-ticket generation are queued for <strong>Tahap 2</strong>.
              </div>
            </div>
          </div>
        ) : (
          <div className="tixfly-card mt-6 p-8 sm:p-12">
            <p className="text-xs font-bold uppercase tracking-wider text-brand">
              {stageLabel}
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">
              {description}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/events"
                className="inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
              >
                Browse Event Catalog
              </Link>
              <Link
                to="/"
                className="inline-flex h-11 items-center rounded-full border border-border bg-surface px-6 text-sm font-semibold text-ink hover:border-brand/40"
              >
                Return Home
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
