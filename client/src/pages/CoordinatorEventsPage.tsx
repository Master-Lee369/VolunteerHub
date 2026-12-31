import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {
  AlertCircle,
  CalendarHeart,
  CalendarPlus,
  Copy,
  Globe,
  Lock,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Modal} from '../components/ui/Modal';
import {EventStatusPill} from '../components/coordinator/EventStatusPill';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {formatEventChipDate} from '../lib/events';
import type {
  CoordinatorEvent,
  CoordinatorEventMutationResponse,
  CoordinatorEventsResponse,
} from '../types';

type EventsTab = 'upcoming' | 'drafts' | 'past';

function EventThumb({event}: {event: CoordinatorEvent}) {
  const [failed, setFailed] = useState(false);
  const canShow =
    Boolean(event.coverImage) && event.coverImageExists !== false && !failed;
  return (
    <div
      className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-[#C9D6EA] flex items-center justify-center"
      style={{
        background:
          event.coverFallbackGradient ||
          'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)',
      }}
    >
      {canShow ? (
        <img
          src={event.coverImage}
          alt={event.title}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <CalendarHeart className="w-5 h-5 text-white/90" aria-hidden="true" />
      )}
    </div>
  );
}

function EventsTableSkeleton() {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] animate-pulse space-y-5">
      {Array.from({length: 4}).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#DBEAFE]" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-48 rounded bg-[#DBEAFE]" />
            <div className="h-3 w-32 rounded bg-[#EAF4FF]" />
          </div>
          <div className="hidden md:block h-4 w-28 rounded bg-[#EAF4FF]" />
          <div className="hidden md:block h-4 w-24 rounded bg-[#EAF4FF]" />
          <div className="h-6 w-20 rounded-full bg-[#DCFCE7]" />
        </div>
      ))}
    </div>
  );
}

/**
 * Pixel-faithful /my-events list matching the VolunteerHub coordinator screenshot:
 * search bar, segmented Upcoming / Drafts / Past pill tabs with counts,
 * rounded white table with circular cover thumbnails, applicant pills, fill bars,
 * status pills, and Edit / Duplicate / Close / Publish / Delete action menu.
 */
export function CoordinatorEventsPage() {
  const {token} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState<CoordinatorEvent[]>([]);
  const [activeTab, setActiveTab] = useState<EventsTab>('upcoming');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CoordinatorEvent | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<CoordinatorEventsResponse>('/api/coordinator/events', {
        token,
      });
      setEvents(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your events.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    if (!openMenuId) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  const buckets = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const q = searchInput.trim().toLowerCase();

    const matchesQuery = (ev: CoordinatorEvent) =>
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.location.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q);

    const upcoming: CoordinatorEvent[] = [];
    const drafts: CoordinatorEvent[] = [];
    const past: CoordinatorEvent[] = [];

    for (const ev of events) {
      if (!matchesQuery(ev)) continue;
      if (ev.status === 'draft') {
        drafts.push(ev);
      } else if (
        ev.status === 'closed' ||
        new Date(ev.date).getTime() < startOfToday.getTime()
      ) {
        past.push(ev);
      } else {
        upcoming.push(ev);
      }
    }

    upcoming.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    drafts.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    past.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return {upcoming, drafts, past};
  }, [events, searchInput]);

  const visibleEvents = buckets[activeTab];

  const handleDuplicate = async (ev: CoordinatorEvent) => {
    if (!token) return;
    setOpenMenuId(null);
    setMutatingId(ev.id);
    try {
      const res = await apiRequest<CoordinatorEventMutationResponse>(
        `/api/coordinator/events/${encodeURIComponent(ev.id)}/duplicate`,
        {method: 'POST', token},
      );
      setEvents((prev) => [res.event, ...prev]);
      showToast('Event duplicated as draft.', 'success');
      setActiveTab('drafts');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not duplicate event.',
        'error',
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleStatusChange = async (
    ev: CoordinatorEvent,
    nextStatus: 'published' | 'closed',
  ) => {
    if (!token) return;
    setOpenMenuId(null);
    setMutatingId(ev.id);
    try {
      const res = await apiRequest<CoordinatorEventMutationResponse>(
        `/api/coordinator/events/${encodeURIComponent(ev.id)}/status`,
        {
          method: 'PATCH',
          token,
          body: {status: nextStatus},
        },
      );
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? res.event : item)));
      showToast(
        nextStatus === 'closed'
          ? 'Applications closed. Moved to Past.'
          : 'Event published and live for volunteers.',
        'success',
      );
      if (deleteTarget?.id === ev.id) {
        setDeleteTarget(null);
        setDeleteError('');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not update event status.',
        'error',
      );
    } finally {
      setMutatingId(null);
    }
  };

  const openDeleteModal = (ev: CoordinatorEvent) => {
    setOpenMenuId(null);
    setDeleteError('');
    setDeleteTarget(ev);
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await apiRequest(`/api/coordinator/events/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        token,
      });
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast('Event deleted.', 'success');
      setDeleteTarget(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not delete this event.';
      setDeleteError(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell role="coordinator" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-6" ref={menuContainerRef}>
        {/* Header + Search + Segmented Pill Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight leading-none">
              My events
            </h1>
            <p className="font-body text-sm text-[#9FB0D6] mt-1.5">
              Manage published drives, finish saved drafts, and review past events.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#9FB0D6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search events..."
                aria-label="Search events"
                className="w-full sm:w-60 rounded-full bg-white/[0.08] border border-white/15 pl-10 pr-4 py-2 font-body text-xs sm:text-sm text-white placeholder:text-[#9FB0D6] focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
              />
            </div>

            <div
              role="tablist"
              aria-label="Event status tabs"
              className="inline-flex items-center rounded-full bg-white/[0.08] border border-white/15 p-1"
            >
              {(
                [
                  {id: 'upcoming', label: 'Upcoming', count: buckets.upcoming.length},
                  {id: 'drafts', label: 'Drafts', count: buckets.drafts.length},
                  {id: 'past', label: 'Past', count: buckets.past.length},
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-[#07122E] shadow-sm'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#5B6B8C]' : 'text-[#9FB0D6]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main Content */}
        {loading ? (
          <EventsTableSkeleton />
        ) : error ? (
          <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-8 text-center flex flex-col items-center gap-4">
            <AlertCircle className="w-8 h-8 text-[#F87171]" aria-hidden="true" />
            <p className="font-body text-sm text-[#CBD5E1]">{error}</p>
            <button
              type="button"
              onClick={() => void fetchEvents()}
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </section>
        ) : visibleEvents.length === 0 ? (
          <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
              <CalendarPlus className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="max-w-sm space-y-1">
              <h2 className="font-display text-2xl uppercase text-white tracking-tight">
                {searchInput.trim()
                  ? 'No matching events'
                  : activeTab === 'drafts'
                    ? 'No saved drafts'
                    : activeTab === 'past'
                      ? 'No past events yet'
                      : 'No upcoming events'}
              </h2>
              <p className="font-body text-sm text-[#9FB0D6]">
                {searchInput.trim()
                  ? 'Try clearing your search or checking another tab.'
                  : activeTab === 'upcoming'
                    ? 'No upcoming events. Why not host one?'
                    : activeTab === 'drafts'
                      ? 'Save an event as a draft anytime while working through the wizard.'
                      : 'Closed and completed drives will appear here.'}
              </p>
            </div>
            {!searchInput.trim() && activeTab !== 'past' ? (
              <Link
                to="/my-events/new"
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                <span>Create event</span>
              </Link>
            ) : null}
          </section>
        ) : (
          <div className="rounded-3xl bg-white text-[#0B1D4D] shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] overflow-visible">
            {/* Mobile stacked cards */}
            <div className="md:hidden divide-y divide-[#EEF2F7]">
              {visibleEvents.map((ev) => {
                const isBusy = mutatingId === ev.id;
                return (
                  <article
                    key={ev.id}
                    className={`p-4 flex flex-col gap-3 ${isBusy ? 'opacity-60' : ''}`}
                  >
                    <Link
                      to={`/my-events/${ev.id}/applicants`}
                      className="flex items-start gap-3 min-w-0"
                    >
                      <EventThumb event={ev} />
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-[15px] font-semibold text-[#0B1D4D] leading-snug">
                          {ev.title}
                        </p>
                        <p className="font-body text-xs text-[#5B6B8C] mt-0.5 truncate">
                          {ev.isOnline ? 'Online' : ev.location || 'Location not set'} · {ev.category}
                        </p>
                        <p className="font-mono text-[11px] text-[#0B1D4D] mt-1">
                          {formatEventChipDate(ev.date)} · {ev.startTime}
                        </p>
                      </div>
                    </Link>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <EventStatusPill status={ev.status} />
                      <span className="font-mono text-[11px] text-[#5B6B8C] tabular-nums">
                        {ev.acceptedCount} / {ev.volunteersNeeded} filled · {ev.applicantCount} applicant
                        {ev.applicantCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-[#EAF4FF] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                        style={{width: `${ev.filledPercent}%`}}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                      <Link
                        to={`/my-events/${ev.id}/applicants`}
                        className="flex-1 inline-flex items-center justify-center rounded-full bg-[#0B1D4D] text-white px-4 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                      >
                        Applicants{ev.reviewingCount > 0 ? ` (${ev.reviewingCount})` : ''}
                      </Link>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => navigate(`/my-events/${ev.id}/edit`)}
                        className="inline-flex items-center justify-center rounded-full border border-[#C9D6EA] bg-[#EAF4FF]/60 text-[#0B1D4D] px-4 py-2 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Delete ${ev.title}`}
                        onClick={() => {
                          setDeleteError('');
                          setDeleteTarget(ev);
                        }}
                        className="inline-flex items-center justify-center rounded-full border border-[#FECACA] bg-[#FEE2E2]/60 text-[#B91C1C] px-3 py-2 font-label text-xs font-semibold hover:bg-[#FEE2E2] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] font-label text-xs font-medium text-[#5B6B8C]">
                    <th className="py-3.5 pl-6 pr-3">Event</th>
                    <th className="py-3.5 px-3">Date</th>
                    <th className="py-3.5 px-3">Applicants</th>
                    <th className="py-3.5 px-3 w-48">Volunteers filled</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {visibleEvents.map((ev, rowIdx) => {
                    const isMenuOpen = openMenuId === ev.id;
                    const isBusy = mutatingId === ev.id;
                    const flipUp =
                      visibleEvents.length >= 2 && rowIdx >= visibleEvents.length - 1;
                    return (
                      <tr
                        key={ev.id}
                        className={`hover:bg-[#F8FBFF] transition-colors ${isBusy ? 'opacity-60' : ''}`}
                      >
                        <td className="py-4 pl-6 pr-3">
                          <Link
                            to={`/my-events/${ev.id}/applicants`}
                            className="flex items-center gap-3.5 group"
                          >
                            <EventThumb event={ev} />
                            <div className="min-w-0">
                              <p className="font-title text-[15px] font-semibold text-[#0B1D4D] group-hover:text-[#1D4ED8] transition-colors truncate">
                                {ev.title}
                              </p>
                              <p className="font-body text-xs text-[#5B6B8C] truncate">
                                {ev.isOnline ? 'Online' : ev.location || 'Location TBD'} ·{' '}
                                {ev.category}
                              </p>
                            </div>
                          </Link>
                        </td>

                        <td className="py-4 px-3 font-mono text-xs text-[#0B1D4D] whitespace-nowrap">
                          {formatEventChipDate(ev.date)} · {ev.startTime}
                        </td>

                        <td className="py-4 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/my-events/${ev.id}/applicants`}
                              className="font-body text-sm text-[#0B1D4D] hover:text-[#1D4ED8] font-medium transition-colors"
                            >
                              {ev.applicantCount} applicant
                              {ev.applicantCount === 1 ? '' : 's'}
                            </Link>
                            {ev.reviewingCount > 0 ? (
                              <span className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2 py-0.5 font-mono text-[11px] font-medium">
                                {ev.reviewingCount} new
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="py-4 px-3">
                          <div className="flex flex-col gap-1.5 max-w-[168px]">
                            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                              <span className="text-[#0B1D4D] font-medium">
                                {ev.acceptedCount} / {ev.volunteersNeeded}
                              </span>
                              <span className="text-[#5B6B8C]">{ev.filledPercent}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#EAF4FF] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                                style={{width: `${ev.filledPercent}%`}}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-3">
                          <EventStatusPill status={ev.status} />
                        </td>

                        <td className="py-4 pl-3 pr-6 text-right relative">
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Actions for ${ev.title}`}
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenMenuId((prev) => (prev === ev.id ? null : ev.id))
                            }
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#EAF4FF] text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                          </button>

                          {isMenuOpen ? (
                            <div
                              role="menu"
                              className={`absolute right-6 z-30 w-52 rounded-2xl bg-white border border-[#C9D6EA] shadow-[0_18px_40px_-8px_rgba(7,18,46,0.28)] py-1.5 text-left ${
                                flipUp ? 'bottom-14' : 'top-14'
                              }`}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/my-events/${ev.id}/applicants`);
                                }}
                                className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                              >
                                <Users className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                                <span>View applicants</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/my-events/${ev.id}/edit`);
                                }}
                                className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => void handleDuplicate(ev)}
                                className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                                <span>Duplicate</span>
                              </button>

                              {ev.status === 'published' ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => void handleStatusChange(ev, 'closed')}
                                  className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                                >
                                  <Lock className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                                  <span>Close applications</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => void handleStatusChange(ev, 'published')}
                                  className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#15803D] hover:bg-[#DCFCE7]/50 transition-colors cursor-pointer"
                                >
                                  <Globe className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                                  <span>Publish</span>
                                </button>
                              )}

                              <div className="my-1 border-t border-[#E2E8F0]" />

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => openDeleteModal(ev)}
                                className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal (cleanly displays 409 server error if applications exist) */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        title="Delete event"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <p className="font-body text-sm text-[#5B6B8C]">
            Are you sure you want to permanently delete{' '}
            <span className="font-semibold text-[#0B1D4D]">{deleteTarget?.title}</span>? This
            action cannot be undone.
          </p>

          {deleteError ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] p-3.5 flex items-start gap-2.5"
            >
              <AlertCircle
                className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs text-[#991B1B] font-body leading-relaxed">
                <p className="font-semibold">Cannot delete event</p>
                <p className="mt-0.5">{deleteError}</p>
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-2 flex-wrap">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError('');
              }}
              className="rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-4 py-2 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>

            {deleteError && deleteTarget && deleteTarget.status === 'published' ? (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleStatusChange(deleteTarget, 'closed')}
                className="rounded-full bg-[#0B1D4D] text-white px-4 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
              >
                Close applications instead
              </button>
            ) : (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-full bg-[#B91C1C] text-white px-4 py-2 font-label text-xs font-semibold hover:bg-[#991B1B] transition-colors cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting…' : 'Delete event'}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
