import { Info } from 'lucide-react';
import { formatIDR, pricingConfig } from '../data/pricingConfig';

interface PlatformFeeInfoCardProps {
  compact?: boolean;
  className?: string;
}

export function PlatformFeeInfoCard({
  compact = false,
  className = '',
}: PlatformFeeInfoCardProps) {
  const { flatThreshold, flatFee, aboveRate } = pricingConfig.ticketing;

  return (
    <div
      className={`rounded-[16px] border border-brand/25 bg-soft-purple/55 ${
        compact ? 'p-3.5' : 'p-4'
      } text-xs text-ink ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-lime" aria-hidden="true" />
        <div className="w-full">
          <p className="font-bold text-ink">Platform Fee (Tiering)</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div className="rounded-[12px] border border-border/80 bg-surface px-3 py-2">
              <p className="text-[11px] font-medium text-muted tabular-nums">
                Harga tiket ≤ {formatIDR(flatThreshold)}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-brand tabular-nums dark:text-lime">
                Flat {formatIDR(flatFee)} / tiket
              </p>
            </div>
            <div className="rounded-[12px] border border-border/80 bg-surface px-3 py-2">
              <p className="text-[11px] font-medium text-muted tabular-nums">
                Harga tiket &gt; {formatIDR(flatThreshold)}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-brand tabular-nums dark:text-lime">
                {aboveRate}% / tiket
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
