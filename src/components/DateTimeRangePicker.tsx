import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { PillDropdown } from './PillDropdown';

export type TimezoneCode = 'WIB' | 'WITA' | 'WIT';

export interface StandardizedSchedule {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  timezone: TimezoneCode;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const TIME_OPTIONS = [
  { value: '', label: '--:--' },
  ...Array.from({ length: 48 }, (_, idx) => {
    const hh = String(Math.floor(idx / 2)).padStart(2, '0');
    const mm = idx % 2 === 0 ? '00' : '30';
    const val = `${hh}:${mm}`;
    return { value: val, label: val };
  }),
];

function parseIsoDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatSingleDate(iso: string): string {
  const dt = parseIsoDate(iso);
  if (!dt) return iso || 'Select date';
  return `${String(dt.getDate()).padStart(2, '0')} ${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatDateRangeLabel(startDate: string, endDate: string): string {
  const s = parseIsoDate(startDate);
  const e = parseIsoDate(endDate);
  if (!s) return 'Select dates';
  if (!e || startDate === endDate) return formatSingleDate(startDate);

  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${String(s.getDate()).padStart(2, '0')} – ${String(e.getDate()).padStart(2, '0')} ${SHORT_MONTHS[s.getMonth()]} ${s.getFullYear()}`;
  }
  return `${formatSingleDate(startDate)} – ${formatSingleDate(endDate)}`;
}

export function formatTimeRangeLabel(
  startTime: string,
  endTime: string,
  timezone: TimezoneCode = 'WIB',
): string {
  if (!startTime && !endTime) return 'Select time';
  return `${startTime || '--:--'} – ${endTime || '--:--'} ${timezone}`;
}

interface SingleDatePopoverProps {
  label: string;
  value: string;
  minDate?: string;
  onChange: (nextIso: string) => void;
}

function SingleDatePopover({ label, value, minDate, onChange }: SingleDatePopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseIsoDate(value) ?? new Date(2027, 3, 18);
  const [viewYear, setViewYear] = useState(selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedDate.getMonth());

  useEffect(() => {
    const dt = parseIsoDate(value);
    if (dt) {
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<Date | null> = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(new Date(viewYear, viewMonth, d));
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={rootRef} className="relative flex-1 min-w-[155px]">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
        {label}
      </span>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`flex h-11 w-full items-center gap-2.5 rounded-[12px] border px-3.5 text-left text-sm font-semibold tabular-nums transition-all ${
          open
            ? 'border-brand bg-surface ring-2 ring-brand/20 text-ink'
            : 'border-border bg-surface2/55 text-ink hover:border-brand/45'
        }`}
      >
        <CalendarDays className="h-4 w-4 shrink-0 text-brand dark:text-lime" aria-hidden="true" />
        <span className="truncate">{formatSingleDate(value)}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute left-0 top-full z-50 mt-2 w-[280px] rounded-[22px] border border-border bg-surface p-3.5 text-ink shadow-[0_22px_50px_-14px_rgba(0,0,0,0.35)]"
          >
            <div className="flex items-center justify-between gap-2 pb-3">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface2 text-ink hover:border-brand hover:text-brand"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-extrabold tracking-wide text-ink">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface2 text-ink hover:border-brand hover:text-brand"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 pb-1.5 text-center text-[10px] font-bold uppercase text-muted">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <span key={`empty-${idx}`} />;
                const iso = toIsoDate(cell);
                const isSelected = iso === value;
                const isDisabled = Boolean(minDate && iso < minDate);
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      onChange(iso);
                      setOpen(false);
                    }}
                    className={`flex h-8 w-full items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-all ${
                      isSelected
                        ? 'bg-brand text-white shadow-xs'
                        : isDisabled
                          ? 'cursor-not-allowed text-muted/30'
                          : 'text-ink hover:bg-soft-purple hover:text-brand dark:hover:text-white'
                    }`}
                  >
                    {cell.getDate()}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface DateTimeRangePickerProps {
  value: StandardizedSchedule;
  onChange: (next: StandardizedSchedule) => void;
}

export function DateTimeRangePicker({ value, onChange }: DateTimeRangePickerProps) {
  const handleStartDateChange = (nextStart: string) => {
    const nextEnd = value.endDate < nextStart ? nextStart : value.endDate;
    onChange({ ...value, startDate: nextStart, endDate: nextEnd });
  };

  return (
    <div className="rounded-[18px] border border-border bg-surface2/45 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-ink">
            Event Date &amp; Time Schedule *
          </p>
          <p className="text-[11px] text-muted">
            Standardized full schedule (start date to end date, start time to end time).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-purple px-3 py-1 text-[11px] font-bold text-brand dark:text-lime tabular-nums">
          <CalendarDays className="h-3 w-3" aria-hidden="true" />
          <span>{formatDateRangeLabel(value.startDate, value.endDate)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatTimeRangeLabel(value.startTime, value.endTime, value.timezone)}</span>
        </span>
      </div>

      {/* Start Date → End Date */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <SingleDatePopover
          label="Start Date"
          value={value.startDate}
          onChange={handleStartDateChange}
        />
        <span className="hidden pb-3 text-xs font-bold text-muted sm:inline">→</span>
        <SingleDatePopover
          label="End Date"
          value={value.endDate}
          minDate={value.startDate}
          onChange={(nextEnd) => onChange({ ...value, endDate: nextEnd })}
        />
      </div>

      {/* Start Time → End Time + Timezone */}
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_112px] sm:items-end">
        <div>
          <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
            Start Time
          </span>
          <PillDropdown
            value={value.startTime}
            onChange={(startTime) => onChange({ ...value, startTime })}
            ariaLabel="Start time"
            variant="surface"
            icon={<Clock className="h-4 w-4" />}
            options={TIME_OPTIONS}
          />
        </div>

        <span className="hidden pb-3 text-center text-xs font-bold text-muted sm:inline">
          →
        </span>

        <div>
          <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
            End Time
          </span>
          <PillDropdown
            value={value.endTime}
            onChange={(endTime) => onChange({ ...value, endTime })}
            ariaLabel="End time"
            variant="surface"
            icon={<Clock className="h-4 w-4" />}
            options={TIME_OPTIONS}
          />
        </div>

        <div>
          <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted">
            Zone
          </span>
          <PillDropdown
            value={value.timezone}
            onChange={(tz) => onChange({ ...value, timezone: tz as TimezoneCode })}
            ariaLabel="Timezone"
            align="right"
            variant="surface"
            options={[
              { value: 'WIB', label: 'WIB' },
              { value: 'WITA', label: 'WITA' },
              { value: 'WIT', label: 'WIT' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
