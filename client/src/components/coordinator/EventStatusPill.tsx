import type {EventStatus} from '../../types';

interface EventStatusPillProps {
  status: EventStatus;
  surface?: 'light' | 'dark';
  className?: string;
}

const LIGHT_STYLES: Record<EventStatus, string> = {
  published: 'bg-[#DCFCE7] text-[#15803D]',
  draft: 'bg-[#E2E8F0] text-[#475569]',
  closed: 'bg-[#FEE2E2] text-[#B91C1C]',
};

const DARK_STYLES: Record<EventStatus, string> = {
  published: 'bg-[#15803D]/25 text-[#4ADE80] border border-[#4ADE80]/30',
  draft: 'bg-[#9FB0D6]/20 text-[#CBD5E1] border border-[#CBD5E1]/30',
  closed: 'bg-[#B91C1C]/25 text-[#F87171] border border-[#F87171]/30',
};

const LABELS: Record<EventStatus, string> = {
  published: 'Published',
  draft: 'Draft',
  closed: 'Closed',
};

export function EventStatusPill({
  status,
  surface = 'light',
  className = '',
}: EventStatusPillProps) {
  const palette = surface === 'dark' ? DARK_STYLES[status] : LIGHT_STYLES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold shrink-0 ${palette} ${className}`}
    >
      {LABELS[status]}
    </span>
  );
}
