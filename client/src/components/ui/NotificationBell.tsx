import {useCallback, useEffect, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock,
  MessageSquare,
  Sparkles,
  Star,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {useToast} from '../../context/ToastContext';
import {apiRequest} from '../../lib/api';
import {formatRelativeTime} from '../../lib/time';
import type {
  NotificationItem,
  NotificationsResponse,
  NotificationUnreadCountResponse,
} from '../../types';

export function getNotificationVisual(notif: Pick<NotificationItem, 'type' | 'text'>) {
  const textLower = notif.text.toLowerCase();
  if (notif.type === 'application_received') {
    return {
      icon: UserPlus,
      className: 'bg-[#DBEAFE] text-[#1D4ED8]',
    };
  }
  if (notif.type === 'application_status') {
    if (textLower.includes('accepted')) {
      return {icon: CheckCircle2, className: 'bg-[#DCFCE7] text-[#15803D]'};
    }
    if (textLower.includes('shortlisted')) {
      return {icon: Star, className: 'bg-[#EDE9FE] text-[#6D28D9]'};
    }
    if (textLower.includes('rejected')) {
      return {icon: XCircle, className: 'bg-[#FEE2E2] text-[#B91C1C]'};
    }
    return {icon: Clock, className: 'bg-[#DBEAFE] text-[#1D4ED8]'};
  }
  if (notif.type === 'message') {
    return {icon: MessageSquare, className: 'bg-[#EDE9FE] text-[#6D28D9]'};
  }
  if (notif.type === 'event_closed' || notif.type === 'event_deleted') {
    return {icon: XCircle, className: 'bg-[#FEE2E2] text-[#B91C1C]'};
  }
  if (notif.type === 'event_published') {
    return {icon: Sparkles, className: 'bg-[#DBEAFE] text-[#1D4ED8]'};
  }
  return {icon: CalendarDays, className: 'bg-[#DCFCE7] text-[#15803D]'};
}

/**
 * Navbar notification bell shared by volunteers and coordinators.
 * Polls GET /api/notifications/unread-count every 30s and on window focus.
 */
export function NotificationBell({surface = 'light'}: {surface?: 'light' | 'dark'}) {
  const {token} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const fetchUnreadCount = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiRequest<NotificationUnreadCountResponse>(
        '/api/notifications/unread-count',
        {token},
      );
      setUnreadCount(res.unreadCount);
    } catch {
      // Quietly fail background poll
    }
  }, [token]);

  const fetchLatest = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<NotificationsResponse>(
        '/api/notifications?filter=all&page=1&limit=6',
        {token},
      );
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not load notifications.',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  // Initial fetch, 30s interval, and focus/visibility refresh
  useEffect(() => {
    if (!token) return;
    void fetchUnreadCount();

    const intervalId = window.setInterval(() => {
      void fetchUnreadCount();
    }, 30_000);

    const handleFocus = () => {
      void fetchUnreadCount();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchUnreadCount();
      }
    };
    const handleExternalUpdate = () => {
      void fetchUnreadCount();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('vh:notifications-updated', handleExternalUpdate);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('vh:notifications-updated', handleExternalUpdate);
    };
  }, [token, fetchUnreadCount]);

  useEffect(() => {
    if (!open) return;
    void fetchLatest();

    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, fetchLatest]);

  const handleMarkAllRead = async () => {
    if (!token || markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await apiRequest('/api/notifications/read-all', {method: 'POST', token});
      setItems((prev) => prev.map((it) => ({...it, read: true})));
      setUnreadCount(0);
      window.dispatchEvent(new Event('vh:notifications-updated'));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not mark notifications as read.',
        'error',
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const handleItemClick = async (item: NotificationItem) => {
    setOpen(false);
    if (!item.read && token) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? {...it, read: true} : it)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        const res = await apiRequest<{unreadCount: number}>(
          `/api/notifications/${encodeURIComponent(item.id)}/read`,
          {method: 'PATCH', token},
        );
        setUnreadCount(res.unreadCount);
        window.dispatchEvent(new Event('vh:notifications-updated'));
      } catch {
        void fetchUnreadCount();
      }
    }
    navigate(item.link || '/notifications');
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors shadow-sm cursor-pointer shrink-0 ${
          surface === 'light'
            ? 'bg-white text-[#07122E] hover:bg-[#EAF4FF]'
            : 'bg-[#0B1D4D] text-white hover:bg-[#1D4ED8]'
        }`}
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white font-mono text-[10px] font-bold flex items-center justify-center leading-none border-2 border-[#C9D6EA]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2.5 w-[330px] sm:w-[370px] rounded-3xl bg-white text-[#0B1D4D] border border-[#C9D6EA] shadow-[0_24px_60px_-12px_rgba(7,18,46,0.5)] overflow-hidden z-[80]"
        >
          <div className="px-4 py-3 border-b border-[#EEF2F7] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-title text-sm font-semibold text-[#07122E]">
                Notifications
              </span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#FEE2E2] text-[#B91C1C] px-2 py-0.5 font-mono text-[10px] font-semibold">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            <button
              type="button"
              disabled={unreadCount === 0 || markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 font-label text-[11px] font-semibold text-[#1D4ED8] hover:text-[#0B1D4D] disabled:text-[#94A3B8] disabled:cursor-not-allowed cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark all as read</span>
            </button>
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-[#EEF2F7]">
            {loading ? (
              <div className="p-4 space-y-3 animate-pulse">
                {Array.from({length: 3}).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#DBEAFE] shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-4/5 rounded bg-[#DBEAFE]" />
                      <div className="h-2.5 w-16 rounded bg-[#EAF4FF]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                  All caught up
                </p>
                <p className="font-body text-xs text-[#5B6B8C] mt-1">
                  New updates on applications, messages, and events will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const {icon: Icon, className} = getNotificationVisual(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => void handleItemClick(item)}
                    className={`w-full px-4 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                      item.read ? 'bg-white hover:bg-[#F8FBFF]' : 'bg-[#F0F7FF] hover:bg-[#E0F0FF]'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${className}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`font-body text-xs leading-snug ${
                          item.read
                            ? 'text-[#475569] font-normal'
                            : 'text-[#07122E] font-semibold'
                        }`}
                      >
                        {item.text}
                      </p>
                      <p className="font-mono text-[10px] text-[#5B6B8C] mt-1">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>
                    {!item.read ? (
                      <span
                        className="w-2 h-2 rounded-full bg-[#1D4ED8] shrink-0 mt-2"
                        aria-label="Unread"
                      />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          <div className="px-4 py-2.5 border-t border-[#EEF2F7] bg-[#F8FBFF] text-center">
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="font-label text-xs font-semibold text-[#1D4ED8] hover:text-[#0B1D4D]"
            >
              See all
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
