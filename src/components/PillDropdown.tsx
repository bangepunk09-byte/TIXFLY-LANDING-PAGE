import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface PillDropdownOption {
  value: string;
  label: string;
}

interface PillDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: PillDropdownOption[];
  ariaLabel: string;
  icon?: ReactNode;
  prefixLabel?: string;
  align?: 'left' | 'right';
  variant?: 'soft' | 'surface';
  size?: 'sm' | 'md';
  disabled?: boolean;
  className?: string;
}

export function PillDropdown({
  value,
  onChange,
  options,
  ariaLabel,
  icon,
  prefixLabel,
  align = 'left',
  variant = 'soft',
  size = 'md',
  disabled = false,
  className = '',
}: PillDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];
  const isFiltered = options.length > 0 && value !== options[0].value;

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sizeClass = size === 'sm' ? 'h-9 px-3.5 text-sm' : 'h-11 px-4 text-sm';

  const triggerBase =
    variant === 'surface'
      ? 'bg-surface border border-border hover:border-brand/40 text-ink'
      : isFiltered
        ? 'bg-soft-purple border border-brand/30 text-brand dark:border-lime/35 dark:text-lime'
        : 'bg-surface2 border border-border/70 hover:border-brand/35 hover:bg-soft-purple/60 text-ink';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        className={`flex w-full items-center justify-between gap-2 rounded-full font-medium whitespace-nowrap transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${triggerBase} ${
          open ? 'border-brand ring-2 ring-brand/20 bg-surface dark:border-lime/50 dark:ring-lime/15' : ''
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && (
            <span
              className={`shrink-0 transition-colors ${
                isFiltered || open ? 'text-brand dark:text-lime' : 'text-muted'
              }`}
            >
              {icon}
            </span>
          )}
          {prefixLabel && (
            <span className="text-xs font-semibold text-muted shrink-0">
              {prefixLabel}
            </span>
          )}
          <span className="truncate font-semibold">
            {selectedOption?.label}
          </span>
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
            open
              ? 'rotate-180 text-brand dark:text-lime'
              : isFiltered
                ? 'text-brand dark:text-lime'
                : 'text-muted'
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full z-50 mt-2 max-h-72 min-w-full w-max max-w-[340px] space-y-0.5 overflow-y-auto rounded-[22px] border border-border bg-surface p-1.5 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.32)] ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <li key={option.value} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-full px-4 py-2.5 text-left text-sm transition-colors duration-150 ${
                      isSelected
                        ? 'bg-soft-purple font-bold text-brand dark:text-lime'
                        : 'font-medium text-ink hover:bg-surface2 hover:text-brand dark:hover:text-white'
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-brand dark:text-lime" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface PillActionItem {
  id: string;
  label: string;
  section?: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
}

interface PillActionDropdownProps {
  label: string;
  icon?: ReactNode;
  items: PillActionItem[];
  ariaLabel: string;
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  variant?: 'soft' | 'surface';
  className?: string;
}

export function PillActionDropdown({
  label,
  icon,
  items,
  ariaLabel,
  align = 'right',
  size = 'sm',
  variant = 'soft',
  className = '',
}: PillActionDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sizeClass = size === 'sm' ? 'h-9 px-3.5 text-sm' : 'h-11 px-4 text-sm';
  const triggerBase =
    variant === 'surface'
      ? 'bg-surface border border-border text-ink hover:border-brand/50'
      : 'bg-surface2 border border-border text-ink hover:border-brand/50';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className={`inline-flex items-center justify-between gap-2 rounded-full font-bold whitespace-nowrap transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 ${sizeClass} ${triggerBase} ${
          open ? 'border-brand ring-2 ring-brand/20 bg-surface dark:border-lime/50 dark:ring-lime/15' : ''
        }`}
      >
        <span className="flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-brand dark:text-lime' : 'text-muted'
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute top-full z-50 mt-2 min-w-[210px] overflow-hidden rounded-[22px] border border-border bg-surface p-1.5 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.32)] ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {items.map((item, idx) => {
              const showSection =
                item.section && (idx === 0 || items[idx - 1].section !== item.section);
              return (
                <div key={item.id}>
                  {showSection && (
                    <p
                      className={`px-3.5 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-muted ${
                        idx > 0 ? 'mt-1.5 border-t border-border pt-2' : 'pt-1'
                      }`}
                    >
                      {item.section}
                    </p>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onSelect();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:bg-surface2 hover:text-brand disabled:opacity-45 dark:hover:text-lime"
                  >
                    {item.icon && <span className="shrink-0 text-muted">{item.icon}</span>}
                    <span className="truncate">{item.label}</span>
                  </button>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
