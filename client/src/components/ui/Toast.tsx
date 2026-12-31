import {CheckCircle2, AlertCircle, Info, X} from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

interface ToastProps {
  message: string;
  variant?: ToastVariant;
  onClose?: () => void;
}

export function Toast({message, variant = 'success', onClose}: ToastProps) {
  const Icon =
    variant === 'error' ? AlertCircle : variant === 'info' ? Info : CheckCircle2;
  const iconColor =
    variant === 'error'
      ? 'text-[#B91C1C]'
      : variant === 'info'
        ? 'text-[#1D4ED8]'
        : 'text-[#15803D]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-[110] rounded-full bg-white text-[#0B1D4D] border border-[#C9D6EA] px-5 py-3 shadow-[0_12px_32px_-8px_rgba(7,18,46,0.45)] flex items-center gap-2.5 max-w-[92vw]"
    >
      <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <span className="font-label text-xs font-medium text-[#0B1D4D] truncate">{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="ml-1 rounded-full p-0.5 text-[#5B6B8C] hover:text-[#07122E] hover:bg-[#EAF4FF] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
