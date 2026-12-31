import {useState, type MouseEvent} from 'react';
import {Link} from 'react-router-dom';
import {CalendarHeart, Heart} from 'lucide-react';
import {isEventDeadlinePassed} from '../../lib/events';
import type {ApplicationStatus, EventCardData} from '../../types';

const APPLIED_PILL_CLASSES: Record<ApplicationStatus, string> = {
  Reviewing: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Shortlisted: 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]',
  Accepted: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Rejected: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
};

interface EventCardProps {
  event: EventCardData;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  onToggleSave?: (eventId: string, currentlySaved: boolean) => void;
  className?: string;
}

const DEFAULT_GRADIENT = 'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)';

/**
 * Pixel-faithful EventCard matching VolunteerHub's attached Home and Explore Stitch screens:
 * padded cover image with gradient fallback, match badge, heart save button, date pill,
 * skill chips, spots-left counter, and navy Apply pill.
 */
export function EventCard({
  event,
  actionLabel = 'Apply',
  actionTo,
  onAction,
  onToggleSave,
  className = '',
}: EventCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const canTryImage =
    Boolean(event.coverImage) && event.coverImageExists !== false && !imgFailed;
  const isSaved = Boolean(event.isSaved);

  const matchBadgeClass =
    typeof event.matchPercent === 'number' && event.matchPercent >= 90
      ? 'bg-[#DCFCE7] text-[#15803D]'
      : 'bg-[#DBEAFE] text-[#1D4ED8]';

  const visibleSkills = (event.skills ?? []).slice(0, 2);
  const hasApplied = Boolean(event.hasApplied && event.applicationStatus);
  const isClosed = isEventDeadlinePassed(event.deadline);
  const isFull = typeof event.spotsLeft === 'number' && event.spotsLeft <= 0;
  const targetTo = actionTo ?? `/events/${event.id}?apply=1`;

  const stopBubble = (e: MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <article
      className={`rounded-3xl bg-white text-[#0B1D4D] overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between hover:-translate-y-0.5 transition-transform duration-150 ${className}`}
    >
      <div>
        <div className="relative p-2.5 pb-0">
          <Link
            to={`/events/${event.id}`}
            className="block w-full h-48 rounded-2xl overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <div
              className="w-full h-full flex items-center justify-center"
              style={{background: event.coverFallbackGradient || DEFAULT_GRADIENT}}
            >
              {canTryImage ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 text-white/95 p-4 text-center">
                  <CalendarHeart className="w-9 h-9 text-white/90" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold uppercase tracking-wider text-white/90">
                    {event.category || 'Community Drive'}
                  </span>
                </div>
              )}
            </div>
          </Link>

          {typeof event.matchPercent === 'number' ? (
            <span
              className={`absolute top-5 left-5 rounded-full px-2.5 py-1 font-label text-xs font-semibold shadow-sm ${matchBadgeClass}`}
            >
              {event.matchPercent}% match
            </span>
          ) : event.category ? (
            <span className="absolute top-5 left-5 rounded-full bg-white/95 text-[#0B1D4D] px-2.5 py-1 font-label text-xs font-semibold shadow-sm">
              {event.category}
            </span>
          ) : null}

          {onToggleSave ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(event.id, isSaved);
              }}
              aria-label={isSaved ? `Remove ${event.title} from saved` : `Save ${event.title}`}
              aria-pressed={isSaved}
              className={`absolute top-5 right-5 w-8 h-8 rounded-full bg-white/95 shadow-sm flex items-center justify-center hover:scale-105 transition-transform cursor-pointer ${
                isSaved ? 'text-[#EC4899]' : 'text-[#0B1D4D]'
              }`}
            >
              <Heart
                className={`w-[17px] h-[17px] ${isSaved ? 'fill-[#EC4899]' : ''}`}
                aria-hidden="true"
              />
            </button>
          ) : null}

          <span className="absolute bottom-2.5 left-5 rounded-full bg-[#07122E]/85 backdrop-blur-sm px-2.5 py-0.5 font-mono text-xs font-medium text-white">
            {event.dateLabel}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-2">
          <div>
            <Link
              to={`/events/${event.id}`}
              className="hover:text-[#1D4ED8] transition-colors"
            >
              <h3 className="font-title text-[18px] leading-6 font-semibold tracking-tight text-[#0B1D4D] line-clamp-1">
                {event.title}
              </h3>
            </Link>
            <p className="font-body text-sm text-[#5B6B8C] truncate">
              {event.subtitle || `${event.organisation} · ${event.location}`}
            </p>
          </div>

          {visibleSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {visibleSkills.map((skill, idx) => (
                <span
                  key={skill}
                  className={`rounded-full px-2.5 py-0.5 font-label text-xs font-medium ${
                    idx === 0
                      ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                      : 'bg-[#EAF4FF] text-[#0B1D4D]'
                  }`}
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="px-4 pb-4 flex items-center justify-between gap-2">
        <span className="font-label text-xs font-medium text-[#5B6B8C] tabular-nums">
          {typeof event.spotsLeft === 'number'
            ? `${event.spotsLeft} spots left`
            : 'Open now'}
        </span>

        {hasApplied && event.applicationStatus ? (
          <button
            type="button"
            disabled
            onClick={stopBubble}
            className={`rounded-full border px-3.5 py-1.5 font-label text-xs font-semibold cursor-not-allowed whitespace-nowrap ${
              APPLIED_PILL_CLASSES[event.applicationStatus]
            }`}
          >
            Applied: {event.applicationStatus}
          </button>
        ) : isClosed ? (
          <button
            type="button"
            disabled
            onClick={stopBubble}
            className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#64748B] px-4 py-1.5 font-label text-xs font-semibold cursor-not-allowed"
          >
            Closed
          </button>
        ) : isFull ? (
          <button
            type="button"
            disabled
            onClick={stopBubble}
            className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#64748B] px-4 py-1.5 font-label text-xs font-semibold cursor-not-allowed"
          >
            Full
          </button>
        ) : onAction && !actionTo ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAction();
            }}
            className="rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
          >
            {actionLabel}
          </button>
        ) : (
          <Link
            to={targetTo}
            onClick={stopBubble}
            className="rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
          >
            {actionLabel}
          </Link>
        )}
      </div>
    </article>
  );
}

export function EventCardSkeleton({className = ''}: {className?: string}) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-3xl bg-white overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between animate-pulse ${className}`}
    >
      <div>
        <div className="p-2.5 pb-0">
          <div className="w-full h-48 rounded-2xl bg-[#DBEAFE]" />
        </div>
        <div className="p-4 flex flex-col gap-2.5">
          <div className="h-5 w-3/4 rounded-md bg-[#DBEAFE]" />
          <div className="h-4 w-1/2 rounded-md bg-[#EAF4FF]" />
          <div className="flex gap-1.5 pt-1">
            <div className="h-5 w-20 rounded-full bg-[#DBEAFE]" />
            <div className="h-5 w-24 rounded-full bg-[#EAF4FF]" />
          </div>
        </div>
      </div>
      <div className="px-4 pb-4 flex items-center justify-between">
        <div className="h-4 w-20 rounded bg-[#EAF4FF]" />
        <div className="h-7 w-16 rounded-full bg-[#C9D6EA]" />
      </div>
    </div>
  );
}
