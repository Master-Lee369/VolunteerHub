import type {ReactNode} from 'react';
import {Inbox} from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: 'dark' | 'light';
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  tone = 'dark',
}: EmptyStateProps) {
  const wrapperClass =
    tone === 'dark'
      ? 'bg-white/[0.08] border border-white/15 text-white backdrop-blur-md'
      : 'bg-[#EAF4FF]/70 border border-[#C9D6EA] text-[#0B1D4D]';
  const descClass = tone === 'dark' ? 'text-[#9FB0D6]' : 'text-[#5B6B8C]';
  const iconWrapClass =
    tone === 'dark'
      ? 'bg-[#1D4ED8]/25 text-[#38BDF8] border border-[#38BDF8]/30'
      : 'bg-white text-[#1D4ED8] border border-[#C9D6EA]';

  return (
    <div
      className={`rounded-3xl p-10 text-center flex flex-col items-center justify-center gap-4 ${wrapperClass}`}
    >
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconWrapClass}`}
      >
        {icon || <Inbox className="w-6 h-6" aria-hidden="true" />}
      </div>
      <div className="flex flex-col gap-1.5 max-w-md">
        <h3 className="font-display text-2xl uppercase tracking-tight">{title}</h3>
        <p className={`font-body text-sm ${descClass}`}>{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
