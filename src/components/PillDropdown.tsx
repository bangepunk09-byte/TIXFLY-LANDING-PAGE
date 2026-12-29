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

  const triggerBase =
    variant === 'surface'
      ? 'bg-surface border border-border hover:border-brand/40'
      : isFiltered
        ? 'bg-soft-purple border border-brand/30 text-brand dark:border-lime/35 dark:text-lime'
        : 'bg-surface2 border border-transparent hover:border-brand/25 hover:bg-soft-purple/60 text-ink';

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        className={`flex h-11 w-full items-center justify-between gap-2.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 ${triggerBase} ${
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
            className={`absolute top-full z-50 mt-2 max-h-72 min-w-full w-max max-w-[280px] overflow-y-auto rounded-[22px] border border-border bg-surface p-1.5 text-ink shadow-[0_18px_40px_-14px_rgba(0,0,0,0.32)] ${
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
                        ? 'bg-soft-purple font-semibold text-brand dark:text-lime'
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
