import {useCallback, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {Heart} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {EmptyState, EventCard, EventCardSkeleton} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {
  eventItemToCardData,
  patchEventListApplicationStatus,
  subscribeApplicationStatusChange,
  toggleSaveEventRequest,
} from '../lib/events';
import type {EventItem, SavedEventsResponse} from '../types';

/**
 * Saved events page reusing EventCard with optimistic unsave and rollback on error.
 */
export function SavedEventsPage() {
  const {token} = useAuth();
  const {showToast} = useToast();

  const [items, setItems] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<SavedEventsResponse>('/api/saved?limit=50', {
        token,
        cache: 'no-store',
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load saved events.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  useEffect(() => {
    return subscribeApplicationStatusChange((eventId, status) => {
      setItems((prev) => patchEventListApplicationStatus(prev, eventId, status));
    });
  }, []);

  const handleToggleSave = async (eventId: string, currentlySaved: boolean) => {
    if (!currentlySaved) return;
    const removedIndex = items.findIndex((item) => item.id === eventId);
    const removedItem = items[removedIndex];
    if (!removedItem) return;

    // Optimistically remove card from Saved list
    setItems((prev) => prev.filter((item) => item.id !== eventId));
    setTotal((prev) => Math.max(0, prev - 1));

    try {
      await toggleSaveEventRequest(eventId, false, token);
      showToast(`Removed "${removedItem.title}" from saved`, 'success');
    } catch (err) {
      // Restore card at original position on failure
      setItems((prev) => {
        const next = [...prev];
        next.splice(Math.max(0, removedIndex), 0, removedItem);
        return next;
      });
      setTotal((prev) => prev + 1);
      const message =
        err instanceof ApiError ? err.message : 'Could not remove saved event.';
      showToast(message, 'error');
    }
  };

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-8 pb-16">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] leading-none uppercase tracking-tight text-white">
              SAVED EVENTS
            </h1>
            <p className="font-body text-sm md:text-base text-[#E2ECFF] mt-2">
              Events you&apos;ve bookmarked to revisit and apply to later.
            </p>
          </div>
          <span className="self-start sm:self-auto rounded-full bg-[#07122E]/70 border border-white/20 backdrop-blur-md px-3.5 py-1.5 font-mono text-xs text-[#BAE6FD] tabular-nums">
            {loading ? 'Loading...' : `${total} saved`}
          </span>
        </section>

        {loading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            aria-busy="true"
            aria-label="Loading saved events"
          >
            {[0, 1, 2].map((idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
            <p className="font-body text-sm text-[#E2ECFF]">{error}</p>
            <button
              type="button"
              onClick={() => void loadSaved()}
              className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Heart className="w-6 h-6" aria-hidden="true" />}
            title="No saved events yet"
            description="Tap the heart on any event in Home or Explore to keep a shortlist right here."
            action={
              <Link
                to="/explore"
                className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
              >
                Explore events
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {items.map((item) => (
              <EventCard
                key={item.id}
                event={eventItemToCardData(item)}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
