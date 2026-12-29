import {useEffect, type ReactNode} from 'react';
import {X} from 'lucide-react';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  widthClass?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  widthClass = 'max-w-md',
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Side panel'}
    >
      <div
        className="absolute inset-0 bg-[#07122E]/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`relative z-10 w-full ${widthClass} h-full bg-white text-[#0B1D4D] border-l border-[#C9D6EA] shadow-[0_28px_60px_-12px_rgba(7,18,46,0.6)] flex flex-col`}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[#E2E8F0]">
          {title ? (
            <h2 className="font-display text-2xl uppercase tracking-tight text-[#07122E]">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#EAF4FF] text-[#07122E] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </aside>
    </div>
  );
}
