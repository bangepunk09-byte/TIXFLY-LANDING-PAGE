import { useState } from 'react';
import { Mic2, Ticket } from 'lucide-react';
import type { EventItem } from '../types/tixfly';
import { SmoothImage } from './SmoothImage';

interface EventCoverProps {
  event: Pick<EventItem, 'title' | 'coverImage' | 'posterTheme' | 'category' | 'displayDate' | 'city'>;
  className?: string;
  aspectClassName?: string;
}

export function EventCover({
  event,
  className = '',
  aspectClassName = 'aspect-[4/3]',
}: EventCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (event.posterTheme === 'comedy' || !event.coverImage || imgFailed) {
    const isComedy = event.posterTheme === 'comedy';

    return (
      <div
        className={`relative overflow-hidden ${aspectClassName} ${
          isComedy
            ? 'bg-gradient-to-br from-[#130D2E] via-[#3A27A8] to-[#513EDD]'
            : 'bg-gradient-to-br from-[#2B2450] via-[#513EDD] to-[#6043E8]'
        } ${className}`}
      >
        <svg
          className="absolute inset-0 h-full w-full opacity-25"
          viewBox="0 0 400 300"
          fill="none"
          aria-hidden="true"
        >
          <path d="M-20 260L180 -20H240L40 260H-20Z" fill="#C6FF34" />
          <path d="M120 320L320 -20H370L170 320H120Z" fill="#FFFFFF" fillOpacity="0.45" />
          <circle cx="315" cy="70" r="95" stroke="#C6FF34" strokeWidth="1.5" strokeOpacity="0.5" />
          <circle cx="315" cy="70" r="60" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.35" />
        </svg>

        <div className="relative z-10 flex h-full w-full flex-col justify-between p-5 text-white">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-lime">
            <span>{isComedy ? 'Live Stand-Up' : event.category}</span>
            <span>{event.city}</span>
          </div>

          <div className="space-y-2">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
              {isComedy ? (
                <Mic2 className="h-5 w-5 text-lime" />
              ) : (
                <Ticket className="h-5 w-5 text-lime" />
              )}
            </div>
            <p className="text-2xl font-extrabold leading-[1.08] tracking-tight text-white">
              {event.title}
            </p>
            <p className="text-xs font-medium text-white/80 tabular-nums">
              {event.displayDate}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface2 ${aspectClassName} ${className}`}>
      <SmoothImage
        src={event.coverImage}
        alt={event.title}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        wrapperClassName="h-full w-full"
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-40"
        aria-hidden="true"
      />
    </div>
  );
}
