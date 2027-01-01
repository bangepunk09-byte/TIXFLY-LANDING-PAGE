import { Armchair, Box, CalendarDays, Clock, Lock, MapPin, ShieldCheck, Ticket, Users } from 'lucide-react';
import { formatDateRangeLabel, formatTimeRangeLabel } from './DateTimeRangePicker';
import { formatIDR, getUnitFeeMeta } from '../data/pricingConfig';
import type { EmbeddedEventSeatmap } from '../lib/seatmapLocalStore';
import { getThemeMeta, type SimulatorState } from '../types/simulator';

interface SimulatorLandingPreviewProps {
  state: SimulatorState;
  isId: boolean;
  seatmapLayout?: EmbeddedEventSeatmap | null;
  onInspectSeatmap?: () => void;
}

export function SimulatorLandingPreview({
  state,
  isId,
  seatmapLayout,
  onInspectSeatmap,
}: SimulatorLandingPreviewProps) {
  const theme = getThemeMeta(state.landingTheme, state.customAccentColor);
  const slug = state.slug || 'your-event';
  const dateLabel = formatDateRangeLabel(state.eventSchedule.startDate, state.eventSchedule.endDate);

  const activeBadges = [
    state.toggles.sendTicketWa && (isId ? 'Tiket WA' : 'WA Delivery'),
    state.toggles.sendTicketEmail && (isId ? 'Tiket Email' : 'Email QR'),
    state.toggles.refundableEvent && (isId ? 'Refundable' : 'Refundable'),
    state.toggles.withSeatingPlan && (isId ? 'Seating Plan' : 'Seating Plan'),
    state.toggles.racePackCollection && 'RPC',
    state.toggles.cinemaMode && 'Cinema Mode',
    state.toggles.needValidation && (isId ? 'Kurasi / Validasi' : 'Validation'),
  ].filter(Boolean) as string[];

  return (
    <div className="overflow-hidden rounded-[22px] border border-border bg-bg shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]">
      {/* Mini Browser Top Bar */}
      <div className="flex items-center gap-3 border-b border-border bg-surface2/90 px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
        </div>
        <div className="flex flex-1 items-center gap-1.5 truncate rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-medium text-muted">
          <Lock className="h-3 w-3 shrink-0 text-[#27C93F]" aria-hidden="true" />
          <span className="truncate">
            https://event.tixfly.id/event/<strong className="text-ink">{slug}</strong>
          </span>
        </div>
      </div>

      {/* Live Microsite Body */}
      <div className="max-h-[540px] overflow-y-auto">
        {/* Hero Banner */}
        <div
          style={{
            background: `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
          }}
          className="relative overflow-hidden p-5 sm:p-6 text-white"
        >
          {state.banner && (
            <>
              <img
                src={state.banner}
                alt={state.eventName || 'Event banner'}
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                style={{
                  background: `linear-gradient(180deg, rgba(12,10,24,0.45) 0%, ${theme.gradientFrom}EE 100%)`,
                }}
                className="absolute inset-0"
              />
            </>
          )}

          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end">
            {state.thumbnail && (
              <img
                src={state.thumbnail}
                alt=""
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-[14px] border-2 border-white/30 object-cover shadow-lg"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider">
                <span
                  style={{ backgroundColor: theme.accent, color: theme.onAccent }}
                  className="rounded-full px-2.5 py-0.5"
                >
                  {state.category}
                </span>
                {state.eventTag && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white backdrop-blur-sm">
                    {state.eventTag}
                  </span>
                )}
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white backdrop-blur-sm">
                  {state.eventType}
                </span>
              </div>

              <h3 className="mt-2 text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">
                {state.eventName || (isId ? 'Nama Event Anda' : 'Your Event Name')}
              </h3>

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-white/85">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <CalendarDays className="h-3 w-3" />
                  {dateLabel}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatTimeRangeLabel(
                    state.eventSchedule.startTime,
                    state.eventSchedule.endTime,
                    state.eventSchedule.timezone,
                  )}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {[state.location, state.city].filter(Boolean).join(', ') ||
                    (isId ? 'Lokasi & Kota' : 'Venue & City')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Microsite Content */}
        <div className="space-y-5 p-5 sm:p-6">
          {/* Open Gate & Active Feature Chips */}
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
            {(state.openGateTime || state.closeGateTime) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface2 px-2.5 py-1 text-ink tabular-nums">
                <ShieldCheck className="h-3 w-3 text-brand dark:text-lime" />
                Gate: {state.openGateTime || '--:--'} – {state.closeGateTime || '--:--'}{' '}
                {state.eventSchedule.timezone}
              </span>
            )}
            {activeBadges.map((b) => (
              <span
                key={b}
                style={{ backgroundColor: theme.accentSoft, color: theme.accent === '#94A3B8' ? '#CBD5E1' : theme.accent }}
                className="rounded-full px-2.5 py-1"
              >
                {b}
              </span>
            ))}
          </div>

          {/* Description */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              {isId ? 'Tentang Event' : 'About Event'}
            </p>
            <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-ink/85">
              {state.description || (isId ? 'Tambahkan deskripsi event Anda di form sebelah kiri...' : 'Add your event description on the left form...')}
            </p>
          </div>

          {/* Interactive Seatmap Preview on Public Landing Page */}
          {state.toggles.withSeatingPlan && seatmapLayout && seatmapLayout.zones.length > 0 && (
            <div className="rounded-[16px] border border-brand/30 bg-[#0C0B16] p-3.5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white">
                    <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-white">
                      {isId ? 'Seatmap Venue & POV 3D Aktif di Landing Page' : 'Live 2D/3D Venue Seatmap on Landing Page'}
                    </p>
                    <p className="text-[10px] text-white/65 tabular-nums">
                      {seatmapLayout.name} · {seatmapLayout.zones.length} zona ·{' '}
                      {seatmapLayout.totalCapacity.toLocaleString('id-ID')} {isId ? 'kursi' : 'seats'}
                    </p>
                  </div>
                </div>
                {onInspectSeatmap && (
                  <button
                    type="button"
                    onClick={onInspectSeatmap}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-lime px-3 text-[10px] font-extrabold text-black hover:scale-[1.02]"
                  >
                    <Box className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Buka Seatmap 3D' : 'Open 3D Seatmap'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Live Ticket Tiers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                {isId ? 'Pilih Tiket' : 'Select Tickets'} ({state.categories.length})
              </p>
              <span className="text-[10px] font-semibold text-muted tabular-nums">
                Max {state.limitQtyPerTx || 4}/{isId ? 'transaksi' : 'order'}
              </span>
            </div>

            {state.categories.map((cat) => {
              const fee = getUnitFeeMeta(cat.price);
              return (
                <div
                  key={cat.id}
                  className="flex flex-col gap-3 rounded-[16px] border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Ticket className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
                      <p className="text-sm font-extrabold text-ink">{cat.name || 'Ticket Tier'}</p>
                      {cat.hashtag && (
                        <span className="text-[10px] font-semibold text-muted">{cat.hashtag}</span>
                      )}
                      {cat.priceMode !== 'regular' && (
                        <span className="rounded-full bg-surface2 px-2 py-0.5 text-[9px] font-bold uppercase text-muted">
                          {cat.priceMode}
                        </span>
                      )}
                      {cat.ots && (
                        <span className="rounded-full bg-soft-lime px-2 py-0.5 text-[9px] font-bold text-[#2D6A00] dark:text-lime">
                          OTS
                        </span>
                      )}
                      {cat.multiTap && (
                        <span className="rounded-full bg-soft-purple px-2 py-0.5 text-[9px] font-bold text-brand dark:text-lime">
                          Multi Tap
                        </span>
                      )}
                    </div>
                    {cat.description && (
                      <p className="mt-1 text-[11px] text-muted line-clamp-1">{cat.description}</p>
                    )}
                    <p className="mt-1 text-[10px] text-muted tabular-nums">
                      {cat.showQuota ? `${cat.quantity} ${isId ? 'tersisa' : 'left'} · ` : ''}
                      {fee.label} {state.toggles.chargePlatformFeeToCustomer ? (isId ? '(ditanggung pembeli)' : '(buyer pays)') : (isId ? '(termasuk)' : '(included)')}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <p className="whitespace-nowrap text-sm font-extrabold text-ink tabular-nums">
                      {formatIDR(cat.price)}
                    </p>
                    <span
                      style={{ backgroundColor: theme.accent, color: theme.onAccent }}
                      className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[11px] font-extrabold"
                    >
                      {isId ? 'Beli' : 'Select'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Patron/Attendee form fields summary */}
          <div className="rounded-[14px] border border-border bg-surface2/50 p-3.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
              <Users className="h-3 w-3" />
              <span>
                {isId ? 'Field Form Registrasi Aktif' : 'Active Checkout Form Fields'}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Array.from(new Set([...state.patronFields, ...state.attendeeFields])).map((field) => (
                <span
                  key={field}
                  className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-ink"
                >
                  {field}
                </span>
              ))}
            </div>
          </div>

          {/* Terms preview */}
          {state.terms.trim() && (
            <div className="border-t border-border pt-3 text-[11px] text-muted">
              <p className="font-bold text-ink">{isId ? 'Syarat & Ketentuan' : 'Terms & Conditions'}</p>
              <p className="mt-1 whitespace-pre-line leading-relaxed">{state.terms}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
