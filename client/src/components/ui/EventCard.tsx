import {useState} from 'react';
import {Link} from 'react-router-dom';
import {CalendarHeart} from 'lucide-react';
import type {EventCardData} from '../../types';

interface EventCardProps {
  event: EventCardData;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export function EventCard({
  event,
  actionLabel = 'Apply',
  actionTo,
  onAction,
}: EventCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(event.coverImage) && !imgFailed;

  return (
    <article className="rounded-3xl bg-white text-[#0B1D4D] overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col justify-between">
      <div>
        <div className="relative h-48 overflow-hidden bg-gradient-to-br from-[#0B2A6F] via-[#1D4ED8] to-[#38BDF8]">
          {showImage ? (
            <img
              src={event.coverImage}
              alt={event.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/90 p-4 text-center">
              <CalendarHeart className="w-9 h-9 text-white/90" aria-hidden="true" />
              <span className="font-label text-xs uppercase tracking-wider text-white/85">
                {event.category || 'Community Drive'}
              </span>
            </div>
          )}

          <span className="absolute top-3 left-3 rounded-full bg-[#07122E]/85 backdrop-blur-sm border border-white/20 px-3 py-1 font-mono text-xs font-medium text-white">
            {event.dateLabel}
          </span>

          {typeof event.matchPercent === 'number' ? (
            <span className="absolute top-3 right-3 rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-1 font-label text-xs font-semibold">
              {event.matchPercent}% Match
            </span>
          ) : null}
        </div>

        <div className="p-6 flex flex-col gap-2">
          <span className="font-label text-xs font-medium text-[#1D4ED8]">
            {event.organisation}
          </span>
          <h3 className="font-title text-lg font-semibold text-[#07122E] leading-snug">
            {event.title}
          </h3>
          <p className="font-body text-sm text-[#5B6B8C]">
            {event.subtitle || event.location}
          </p>
        </div>
      </div>

      <div className="px-6 pb-6 flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
        <span className="font-mono text-xs font-medium text-[#15803D]">
          {typeof event.spotsLeft === 'number'
            ? `${event.spotsLeft} spots left`
            : 'Open now'}
        </span>

        {actionTo ? (
          <Link
            to={actionTo}
            className="rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
          >
            {actionLabel}
          </Link>
        ) : (
          <button
            type="button"
            onClick={onAction}
            className="rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </article>
  );
}
