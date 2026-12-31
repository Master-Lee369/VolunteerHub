import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {AlertCircle, BellOff, CheckCheck, RefreshCw, Trash2} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {getNotificationVisual} from '../components/ui/NotificationBell';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {formatRelativeTime, isTodayLocal} from '../lib/time';
import type {
  NotificationFilter,
  NotificationItem,
  NotificationsResponse,
} from '../types';

const PAGE_LIMIT = 20;

const FILTER_TABS: {id: NotificationFilter; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'unread', label: 'Unread'},
  {id: 'applications', label: 'Applications'},
  {id: 'events', label: 'Events'},
];

function NotificationsSkeleton() {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] divide-y divide-[#EEF2F7] animate-pulse">
      {Array.from({length: 5}).map((_, idx) => (
        <div key={idx} className="py-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-[#DBEAFE] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-3/4 rounded bg-[#DBEAFE]" />
            <div className="h-3 w-20 rounded bg-[#EAF4FF]" />
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-[#DBEAFE]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Pixel-faithful /notifications page for both volunteers and coordinators:
 * filter tabs, Today / Earlier rounded white card groups, Mark all as read,
 * Load more, per-row delete, loading skeletons, and empty states.
 */
export function NotificationsPage() {
  const {user, token} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const role = user?.role === 'coordinator' ? 'coordinator' : 'volunteer';

  const [activeFilter, setActiveFilter] = useState<NotificationFilter>('all');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const fetchPage = useCallback(
    async (nextPage: number, filter: NotificationFilter, append: boolean) => {
      if (!token) return;
      if (append) setLoadingMore(true);
      else {
        setLoading(true);
        setError('');
      }
      try {
        const res = await apiRequest<NotificationsResponse>(
          `/api/notifications?filter=${encodeURIComponent(filter)}&page=${nextPage}&limit=${PAGE_LIMIT}`,
          {token},
        );
        setItems((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setUnreadCount(res.unreadCount);
        setPage(nextPage);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Could not load notifications.',
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void fetchPage(1, activeFilter, false);
  }, [activeFilter, fetchPage]);

  const grouped = useMemo(() => {
    const today: NotificationItem[] = [];
    const earlier: NotificationItem[] = [];
    for (const item of items) {
      if (isTodayLocal(item.createdAt)) today.push(item);
      else earlier.push(item);
    }
    return {today, earlier};
  }, [items]);

  const handleMarkAllRead = async () => {
    if (!token || unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await apiRequest('/api/notifications/read-all', {method: 'POST', token});
      setItems((prev) =>
        activeFilter === 'unread' ? [] : prev.map((it) => ({...it, read: true})),
      );
      if (activeFilter === 'unread') setTotal(0);
      setUnreadCount(0);
      window.dispatchEvent(new Event('vh:notifications-updated'));
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not mark all as read.',
        'error',
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.read && token) {
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? {...it, read: true} : it)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        const res = await apiRequest<{unreadCount: number}>(
          `/api/notifications/${encodeURIComponent(item.id)}/read`,
          {method: 'PATCH', token},
        );
        setUnreadCount(res.unreadCount);
        window.dispatchEvent(new Event('vh:notifications-updated'));
      } catch {
        // Keep navigating smoothly
      }
    }
    if (item.link) {
      navigate(item.link);
    }
  };

  const handleDelete = async (e: React.MouseEvent, item: NotificationItem) => {
    e.stopPropagation();
    if (!token || deletingId) return;
    setDeletingId(item.id);
    try {
      const res = await apiRequest<{unreadCount: number}>(
        `/api/notifications/${encodeURIComponent(item.id)}`,
        {method: 'DELETE', token},
      );
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setTotal((t) => Math.max(0, t - 1));
      setUnreadCount(res.unreadCount);
      window.dispatchEvent(new Event('vh:notifications-updated'));
      showToast('Notification deleted.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete notification.',
        'error',
      );
    } finally {
      setDeletingId(null);
    }
  };

  const renderGroup = (title: string, rows: NotificationItem[]) => {
    if (rows.length === 0) return null;
    return (
      <section className="flex flex-col gap-2.5">
        <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-[#CBD5E1] px-1">
          {title}
        </h2>
        <div className="rounded-3xl bg-white text-[#0B1D4D] shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] overflow-hidden divide-y divide-[#E2E8F0]">
          {rows.map((item) => {
            const {icon: Icon, className} = getNotificationVisual(item);
            const isDeleting = deletingId === item.id;
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => void handleOpenItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    void handleOpenItem(item);
                  }
                }}
                className={`px-5 py-4 flex items-center gap-4 transition-colors cursor-pointer group ${
                  item.read
                    ? 'bg-white hover:bg-[#F8FBFF]'
                    : 'bg-[#F0F7FF] hover:bg-[#E4F1FF]'
                } ${isDeleting ? 'opacity-50' : ''}`}
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${className}`}
                >
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>

                <div className="flex-1 min-w-0">
                  <p
                    className={`font-body text-sm leading-snug ${
                      item.read
                        ? 'text-[#475569] font-normal'
                        : 'text-[#07122E] font-semibold'
                    }`}
                  >
                    {item.text}
                  </p>
                  <p className="font-mono text-xs text-[#5B6B8C] mt-1">
                    {formatRelativeTime(item.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!item.read ? (
                    <span
                      className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]"
                      aria-label="Unread"
                    />
                  ) : null}
                  <button
                    type="button"
                    disabled={isDeleting}
                    aria-label="Delete notification"
                    onClick={(e) => void handleDelete(e, item)}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#94A3B8] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/70 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const hasMore = items.length < total;

  return (
    <AppShell role={role} maxWidthClass="max-w-4xl">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight leading-none">
              Notifications
            </h1>
            <p className="font-body text-sm text-[#CBD5E1] mt-1.5">
              {role === 'coordinator'
                ? 'Application updates, volunteer messages, and event alerts.'
                : 'Application status updates, coordinator messages, and event reminders.'}
            </p>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0 || markingAll}
            onClick={() => void handleMarkAllRead()}
            className="self-start sm:self-auto inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            <span>{markingAll ? 'Marking…' : 'Mark all as read'}</span>
          </button>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter notifications"
          className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] border border-white/15 p-1 self-start overflow-x-auto max-w-full"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#07122E] shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === 'unread' && unreadCount > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums ${
                      active
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-white/20 text-white'
                    }`}
                  >
                    {unreadCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Content */}
        {loading ? (
          <NotificationsSkeleton />
        ) : error ? (
          <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
            <AlertCircle className="w-8 h-8 text-[#F87171]" aria-hidden="true" />
            <p className="font-body text-sm text-[#CBD5E1]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchPage(1, activeFilter, false)}
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </section>
        ) : items.length === 0 ? (
          <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
              <BellOff className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl uppercase text-white tracking-tight">
              {activeFilter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </h2>
            <p className="font-body text-sm text-[#9FB0D6] max-w-sm">
              {activeFilter === 'unread'
                ? "You're all caught up! Switch to All to review earlier updates."
                : 'Updates about applications, messages, and events will appear right here.'}
            </p>
          </section>
        ) : (
          <div className="flex flex-col gap-6">
            {renderGroup('Today', grouped.today)}
            {renderGroup('Earlier', grouped.earlier)}

            {hasMore ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void fetchPage(page + 1, activeFilter, true)}
                  className="rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 px-6 py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loadingMore ? 'Loading…' : `Load more (${total - items.length} remaining)`}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
