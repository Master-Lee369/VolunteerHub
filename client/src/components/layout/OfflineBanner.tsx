import {useEffect, useState} from 'react';
import {WifiOff} from 'lucide-react';

/**
 * Displays a compact top banner whenever the browser reports being offline.
 */
export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-2rem)] max-w-md rounded-2xl bg-[#7C2D12] text-white border border-[#FDBA74]/50 px-4 py-3 shadow-[0_18px_40px_-10px_rgba(7,18,46,0.65)] flex items-center gap-3"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#FED7AA]" aria-hidden="true" />
      <p className="font-body text-xs sm:text-sm font-medium leading-snug">
        You are offline. Some actions may not work until your connection returns.
      </p>
    </div>
  );
}
