import type {ApplicationStatus} from '../../types';

interface StatusPillProps {
  status: ApplicationStatus | 'Pending';
  surface?: 'light' | 'dark';
  className?: string;
}

const lightStyles: Record<ApplicationStatus | 'Pending', string> = {
  Reviewing: 'bg-[#DBEAFE] text-[#1D4ED8]',
  Shortlisted: 'bg-[#EDE9FE] text-[#6D28D9]',
  Accepted: 'bg-[#DCFCE7] text-[#15803D]',
  Rejected: 'bg-[#FEE2E2] text-[#B91C1C]',
  Pending: 'bg-[#E2E8F0] text-[#475569]',
};

const darkStyles: Record<ApplicationStatus | 'Pending', string> = {
  Reviewing: 'bg-[#1D4ED8]/20 text-[#60A5FA] border border-[#60A5FA]/30',
  Shortlisted: 'bg-[#6D28D9]/20 text-[#A78BFA] border border-[#A78BFA]/30',
  Accepted: 'bg-[#15803D]/20 text-[#4ADE80] border border-[#4ADE80]/30',
  Rejected: 'bg-[#B91C1C]/20 text-[#F87171] border border-[#F87171]/30',
  Pending: 'bg-[#9FB0D6]/20 text-[#9FB0D6] border border-[#9FB0D6]/30',
};

export function StatusPill({status, surface = 'light', className = ''}: StatusPillProps) {
  const palette = surface === 'dark' ? darkStyles[status] : lightStyles[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold shrink-0 ${palette} ${className}`}
    >
      {status}
    </span>
  );
}
