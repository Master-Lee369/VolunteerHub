import {Link} from 'react-router-dom';
import {Zap} from 'lucide-react';
import {StatusPill} from '../ui';
import type {ApplicationStatus} from '../../types';

interface EventApplyButtonProps {
  variant: 'card' | 'mobile';
  isCoordinator: boolean;
  hasApplied: boolean;
  applicationStatus: ApplicationStatus | null;
  isDeadlinePassed: boolean;
  isEventFull: boolean;
  canWithdraw: boolean;
  onOpenApply: () => void;
  onOpenWithdraw: () => void;
}

/**
 * Single shared Apply / Applied / Withdraw control rendered across every
 * Apply slot on /events/:id (sticky side card and mobile sticky bar) so all
 * slots read the exact same state and invoke the exact same handlers.
 */
export function EventApplyButton({
  variant,
  isCoordinator,
  hasApplied,
  applicationStatus,
  isDeadlinePassed,
  isEventFull,
  canWithdraw,
  onOpenApply,
  onOpenWithdraw,
}: EventApplyButtonProps) {
  const applyLabel = isDeadlinePassed
    ? 'Deadline passed'
    : isEventFull
      ? 'Event full'
      : 'Apply as volunteer';

  if (variant === 'mobile') {
    if (isCoordinator) {
      return (
        <span className="rounded-full bg-white/10 border border-white/20 text-[#E2ECFF] px-4 py-2 font-label text-xs font-semibold">
          Coordinator view
        </span>
      );
    }

    if (hasApplied && applicationStatus) {
      return (
        <div className="flex items-center gap-2">
          <Link
            to="/my-applications"
            className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-2 font-label text-xs font-semibold shadow-sm"
          >
            <span>Applied: {applicationStatus}</span>
          </Link>
          {canWithdraw ? (
            <button
              type="button"
              onClick={onOpenWithdraw}
              className="rounded-full bg-[#FEE2E2] text-[#B91C1C] px-3 py-2 font-label text-xs font-semibold cursor-pointer"
            >
              Withdraw
            </button>
          ) : null}
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={onOpenApply}
        className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors cursor-pointer"
      >
        <Zap className="w-3.5 h-3.5 text-[#1D4ED8] fill-[#1D4ED8]" aria-hidden="true" />
        <span>{applyLabel}</span>
      </button>
    );
  }

  // Sticky side card variant
  if (isCoordinator) {
    return (
      <div className="w-full rounded-full bg-white/75 border border-[#C9D6EA] text-[#5B6B8C] py-3 px-5 font-label text-xs font-semibold text-center">
        Coordinator view
      </div>
    );
  }

  if (hasApplied && applicationStatus) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="w-full rounded-full bg-white border border-[#C9D6EA] py-3 px-5 flex items-center justify-center gap-2 shadow-sm">
          <span className="font-label text-sm font-semibold text-[#0B1D4D]">
            Applied:
          </span>
          <StatusPill status={applicationStatus} />
        </div>
        <div className="flex items-center justify-center gap-4 text-xs">
          <Link
            to="/my-applications"
            className="font-label font-semibold text-[#1D4ED8] hover:underline"
          >
            View application
          </Link>
          {canWithdraw ? (
            <button
              type="button"
              onClick={onOpenWithdraw}
              className="font-label font-semibold text-[#B91C1C] hover:underline cursor-pointer"
            >
              Withdraw
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onOpenApply}
        className="w-full rounded-full bg-white text-[#07122E] py-3.5 px-6 font-label text-sm font-semibold shadow-[0_10px_25px_-6px_rgba(7,18,46,0.28)] hover:bg-[#F8FBFF] transition-all flex items-center justify-center gap-2 cursor-pointer"
      >
        <Zap className="w-4 h-4 text-[#1D4ED8] fill-[#1D4ED8]" aria-hidden="true" />
        <span>{applyLabel}</span>
      </button>
      {isDeadlinePassed ? (
        <p className="text-center font-body text-xs text-[#B91C1C]">
          The application deadline has passed.
        </p>
      ) : isEventFull ? (
        <p className="text-center font-body text-xs text-[#B91C1C]">
          All volunteer spots are currently filled.
        </p>
      ) : null}
    </div>
  );
}
