import {useCallback, useEffect, useMemo, useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CalendarHeart,
  Check,
  Columns3,
  LayoutList,
  Lock,
  Mail,
  MapPin,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar} from '../components/ui/Avatar';
import {StatusPill} from '../components/ui/StatusPill';
import {EventStatusPill} from '../components/coordinator/EventStatusPill';
import {ApplicantDrawer} from '../components/coordinator/ApplicantDrawer';
import {StatusMessageModal} from '../components/coordinator/StatusMessageModal';
import {RejectConfirmModal} from '../components/coordinator/RejectConfirmModal';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {formatEventChipDate} from '../lib/events';
import type {
  ApplicationCounts,
  ApplicationStatus,
  CoordinatorApplicantDetail,
  CoordinatorApplicantEventSummary,
  CoordinatorApplicantItem,
  CoordinatorApplicantsResponse,
  CoordinatorApplicationStatusUpdateResponse,
  CoordinatorBulkStatusResponse,
  CoordinatorEvent,
  CoordinatorEventsResponse,
} from '../types';

type PageTab = 'overview' | 'applicants';
type ViewMode = 'table' | 'board';
type StatusFilter = 'All' | ApplicationStatus;
type SortOption = 'match' | 'newest' | 'oldest' | 'name' | 'status';

const STATUS_COLUMNS: ApplicationStatus[] = [
  'Reviewing',
  'Shortlisted',
  'Accepted',
  'Rejected',
];

const COLUMN_HEADER_DOT: Record<ApplicationStatus, string> = {
  Reviewing: 'bg-[#1D4ED8]',
  Shortlisted: 'bg-[#6D28D9]',
  Accepted: 'bg-[#15803D]',
  Rejected: 'bg-[#B91C1C]',
};

const EMPTY_COUNTS: ApplicationCounts = {
  all: 0,
  Reviewing: 0,
  Shortlisted: 0,
  Accepted: 0,
  Rejected: 0,
};

function formatAppliedDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

function recomputeCounts(items: CoordinatorApplicantItem[]): ApplicationCounts {
  const counts: ApplicationCounts = {
    all: items.length,
    Reviewing: 0,
    Shortlisted: 0,
    Accepted: 0,
    Rejected: 0,
  };
  for (const item of items) {
    counts[item.status] += 1;
  }
  return counts;
}

function recomputeEventCapacity(
  prev: CoordinatorApplicantEventSummary,
  items: CoordinatorApplicantItem[],
): CoordinatorApplicantEventSummary {
  const acceptedCount = items.filter((item) => item.status === 'Accepted').length;
  const spotsLeft = Math.max(0, prev.volunteersNeeded - acceptedCount);
  return {...prev, acceptedCount, spotsLeft};
}

function EventHeaderThumb({
  title,
  coverImage,
  coverImageExists,
  gradient,
}: {
  title: string;
  coverImage?: string;
  coverImageExists?: boolean;
  gradient?: string;
}) {
  const [failed, setFailed] = useState(false);
  const canShow = Boolean(coverImage) && coverImageExists !== false && !failed;
  return (
    <div
      className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 border border-white/25 flex items-center justify-center shadow-md"
      style={{
        background:
          gradient || 'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)',
      }}
    >
      {canShow ? (
        <img
          src={coverImage}
          alt={title}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <CalendarHeart className="w-6 h-6 text-white/90" aria-hidden="true" />
      )}
    </div>
  );
}

function ApplicantsTableSkeleton() {
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] animate-pulse space-y-5">
      {Array.from({length: 5}).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4">
          <div className="w-4 h-4 rounded bg-[#DBEAFE]" />
          <div className="w-9 h-9 rounded-full bg-[#DBEAFE]" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-40 rounded bg-[#DBEAFE]" />
            <div className="h-3 w-24 rounded bg-[#EAF4FF]" />
          </div>
          <div className="hidden md:block h-4 w-12 rounded bg-[#DCFCE7]" />
          <div className="hidden md:flex gap-1.5">
            <div className="h-6 w-20 rounded-full bg-[#EAF4FF]" />
            <div className="h-6 w-20 rounded-full bg-[#EAF4FF]" />
          </div>
          <div className="hidden sm:block h-4 w-16 rounded bg-[#EAF4FF]" />
          <div className="h-6 w-20 rounded-full bg-[#DBEAFE]" />
        </div>
      ))}
    </div>
  );
}

function ApplicantsBoardSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
      {STATUS_COLUMNS.map((col) => (
        <div
          key={col}
          className="rounded-3xl bg-white/[0.08] border border-white/15 p-4 space-y-3 min-h-[260px]"
        >
          <div className="h-5 w-28 rounded bg-white/20" />
          <div className="h-24 rounded-2xl bg-white/15" />
          <div className="h-24 rounded-2xl bg-white/10" />
        </div>
      ))}
    </div>
  );
}

export function CoordinatorApplicantsPage() {
  const {id: eventId} = useParams<{id: string}>();
  const navigate = useNavigate();
  const {token} = useAuth();
  const {showToast} = useToast();

  const [pageTab, setPageTab] = useState<PageTab>('applicants');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const [eventSummary, setEventSummary] = useState<CoordinatorApplicantEventSummary | null>(
    null,
  );
  const [extraEvent, setExtraEvent] = useState<CoordinatorEvent | null>(null);
  const [allItems, setAllItems] = useState<CoordinatorApplicantItem[]>([]);
  const [counts, setCounts] = useState<ApplicationCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [searchInput, setSearchInput] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('match');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [activeApplicantId, setActiveApplicantId] = useState<string | null>(null);
  const [drawerRefreshKey, setDrawerRefreshKey] = useState(0);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ApplicationStatus | null>(null);

  const [messageModal, setMessageModal] = useState<{
    open: boolean;
    mode: 'status' | 'message';
    targetStatus: ApplicationStatus;
    ids: string[];
    recipientName: string;
  }>({
    open: false,
    mode: 'status',
    targetStatus: 'Shortlisted',
    ids: [],
    recipientName: '',
  });
  const [messageSending, setMessageSending] = useState(false);

  const [rejectModal, setRejectModal] = useState<{
    open: boolean;
    ids: string[];
    applicantName: string;
  }>({
    open: false,
    ids: [],
    applicantName: '',
  });
  const [rejectConfirming, setRejectConfirming] = useState(false);

  const fetchApplicants = useCallback(async () => {
    if (!token || !eventId) return;
    setLoading(true);
    setError('');
    try {
      const [appRes, eventsRes] = await Promise.all([
        apiRequest<CoordinatorApplicantsResponse>(
          `/api/coordinator/events/${encodeURIComponent(eventId)}/applicants?sort=${encodeURIComponent(sortBy)}`,
          {token},
        ),
        apiRequest<CoordinatorEventsResponse>('/api/coordinator/events', {token}).catch(
          () => null,
        ),
      ]);
      setEventSummary(appRes.event);
      setAllItems(appRes.items);
      setCounts(appRes.counts);
      if (eventsRes?.items) {
        setExtraEvent(eventsRes.items.find((ev) => ev.id === eventId) || null);
      }
      setSelectedIds((prev) => {
        const valid = new Set(appRes.items.map((it) => it.id));
        const next = new Set<string>();
        prev.forEach((id) => {
          if (valid.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load applicants for this event.',
      );
    } finally {
      setLoading(false);
    }
  }, [token, eventId, sortBy]);

  useEffect(() => {
    void fetchApplicants();
  }, [fetchApplicants]);

  const availableSkills = useMemo(() => {
    const set = new Set<string>();
    for (const s of eventSummary?.skills || []) {
      if (s.trim()) set.add(s.trim());
    }
    for (const item of allItems) {
      for (const s of item.skills || []) {
        if (s.trim()) set.add(s.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [eventSummary, allItems]);

  const eventSkillsLower = useMemo(
    () => new Set((eventSummary?.skills || []).map((s) => s.trim().toLowerCase())),
    [eventSummary],
  );

  // Filter client-side so tab counts and drag-and-drop columns remain instant and accurate.
  const searchAndSkillItems = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    const skillLower = skillFilter.trim().toLowerCase();
    return allItems.filter((item) => {
      if (q) {
        const haystack = [item.name, item.email, item.city, ...item.skills]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (skillLower) {
        const hasSkill = item.skills.some((s) => s.trim().toLowerCase() === skillLower);
        if (!hasSkill) return false;
      }
      return true;
    });
  }, [allItems, searchInput, skillFilter]);

  const visibleItems = useMemo(() => {
    if (statusFilter === 'All') return searchAndSkillItems;
    return searchAndSkillItems.filter((item) => item.status === statusFilter);
  }, [searchAndSkillItems, statusFilter]);

  const boardColumns = useMemo(() => {
    const grouped: Record<ApplicationStatus, CoordinatorApplicantItem[]> = {
      Reviewing: [],
      Shortlisted: [],
      Accepted: [],
      Rejected: [],
    };
    for (const item of searchAndSkillItems) {
      grouped[item.status].push(item);
    }
    return grouped;
  }, [searchAndSkillItems]);

  const isEventFull = (eventSummary?.spotsLeft ?? 0) <= 0;

  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedIds.has(item.id)),
    [allItems, selectedIds],
  );

  const selectedNonAcceptedCount = useMemo(
    () => selectedItems.filter((item) => item.status !== 'Accepted').length,
    [selectedItems],
  );

  const bulkAcceptDisabled =
    !eventSummary ||
    bulkBusy ||
    selectedNonAcceptedCount === 0 ||
    isEventFull ||
    selectedNonAcceptedCount > eventSummary.spotsLeft;

  const bulkAcceptTooltip = isEventFull
    ? 'Event is full'
    : eventSummary && selectedNonAcceptedCount > eventSummary.spotsLeft
      ? `Only ${eventSummary.spotsLeft} spot${eventSummary.spotsLeft === 1 ? '' : 's'} left`
      : undefined;

  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((item) => selectedIds.has(item.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleItems.forEach((item) => next.delete(item.id));
      } else {
        visibleItems.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyLocalStatusUpdate = (ids: string[], nextStatus: ApplicationStatus) => {
    const idSet = new Set(ids);
    setAllItems((prev) => {
      const next = prev.map((item) =>
        idSet.has(item.id) ? {...item, status: nextStatus} : item,
      );
      setCounts(recomputeCounts(next));
      setEventSummary((prevEv) => (prevEv ? recomputeEventCapacity(prevEv, next) : prevEv));
      return next;
    });
  };

  const activeIndex = useMemo(() => {
    if (!activeApplicantId) return -1;
    return visibleItems.findIndex((item) => item.id === activeApplicantId);
  }, [activeApplicantId, visibleItems]);

  const handleOpenDrawer = (id: string) => {
    setActiveApplicantId(id);
  };

  const handleDrawerPrev = () => {
    if (activeIndex > 0) setActiveApplicantId(visibleItems[activeIndex - 1].id);
  };

  const handleDrawerNext = () => {
    if (activeIndex >= 0 && activeIndex < visibleItems.length - 1) {
      setActiveApplicantId(visibleItems[activeIndex + 1].id);
    }
  };

  const handleNotesSaved = (applicationId: string, notes: string) => {
    setAllItems((prev) =>
      prev.map((item) => (item.id === applicationId ? {...item, notes} : item)),
    );
  };

  const patchSingleStatus = async (
    applicationId: string,
    nextStatus: ApplicationStatus,
    message?: string,
  ): Promise<CoordinatorApplicationStatusUpdateResponse> => {
    if (!token) throw new Error('Please log in again.');
    const body: {status: ApplicationStatus; message?: string} = {status: nextStatus};
    if (message && message.trim()) body.message = message.trim();
    return apiRequest<CoordinatorApplicationStatusUpdateResponse>(
      `/api/coordinator/applications/${encodeURIComponent(applicationId)}/status`,
      {method: 'PATCH', token, body},
    );
  };

  const openRejectForIds = (ids: string[], applicantName: string) => {
    setRejectModal({open: true, ids, applicantName});
  };

  const openMessageModalForIds = (
    ids: string[],
    recipientName: string,
    targetStatus: ApplicationStatus,
    mode: 'status' | 'message',
  ) => {
    setMessageModal({open: true, mode, targetStatus, ids, recipientName});
  };

  const handleDrawerRequestStatusChange = async (
    detail: CoordinatorApplicantDetail,
    nextStatus: ApplicationStatus,
  ) => {
    if (nextStatus === 'Rejected') {
      openRejectForIds([detail.id], detail.volunteer.name);
      return;
    }
    if (nextStatus === 'Accepted' || nextStatus === 'Shortlisted') {
      if (nextStatus === 'Accepted' && isEventFull && detail.status !== 'Accepted') {
        showToast('Event is full. No spots left to accept.', 'error');
        return;
      }
      openMessageModalForIds([detail.id], detail.volunteer.name, nextStatus, 'status');
      return;
    }

    // Moving back to Reviewing directly
    const prevItems = allItems;
    const prevCounts = counts;
    const prevEvent = eventSummary;
    applyLocalStatusUpdate([detail.id], nextStatus);
    try {
      await patchSingleStatus(detail.id, nextStatus);
      setDrawerRefreshKey((k) => k + 1);
      showToast(`${detail.volunteer.name} moved to ${nextStatus}.`, 'success');
    } catch (err) {
      setAllItems(prevItems);
      setCounts(prevCounts);
      setEventSummary(prevEvent);
      showToast(
        err instanceof Error ? err.message : 'Could not update application status.',
        'error',
      );
    }
  };

  const handleDrawerRequestSendMessage = (detail: CoordinatorApplicantDetail) => {
    setActiveApplicantId(null);
    navigate(
      `/messages?application=${encodeURIComponent(detail.id)}${eventId ? `&event=${encodeURIComponent(eventId)}` : ''}`,
    );
  };

  const handleBulkStatusAction = async (nextStatus: ApplicationStatus) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0 || !token) return;
    if (nextStatus === 'Rejected') {
      openRejectForIds(ids, ids.length === 1 ? selectedItems[0]?.name || 'Applicant' : '');
      return;
    }
    if (nextStatus === 'Accepted' && bulkAcceptDisabled) {
      showToast(bulkAcceptTooltip || 'Event is full.', 'error');
      return;
    }

    const prevItems = allItems;
    const prevCounts = counts;
    const prevEvent = eventSummary;
    setBulkBusy(true);
    applyLocalStatusUpdate(ids, nextStatus);
    try {
      const res = await apiRequest<CoordinatorBulkStatusResponse>(
        '/api/coordinator/applications/bulk-status',
        {method: 'POST', token, body: {ids, status: nextStatus}},
      );
      if (activeApplicantId && ids.includes(activeApplicantId)) {
        setDrawerRefreshKey((k) => k + 1);
      }
      showToast(res.message || `Updated ${res.updatedCount} application(s).`, 'success');
      setSelectedIds(new Set());
    } catch (err) {
      setAllItems(prevItems);
      setCounts(prevCounts);
      setEventSummary(prevEvent);
      showToast(
        err instanceof Error ? err.message : 'Could not update selected applicants.',
        'error',
      );
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSendStatusMessage = async (message: string, targetStatus: ApplicationStatus) => {
    if (!token || messageModal.ids.length === 0) return;
    setMessageSending(true);
    const ids = messageModal.ids;
    const isMessageOnly = messageModal.mode === 'message';
    const prevItems = allItems;
    const prevCounts = counts;
    const prevEvent = eventSummary;

    try {
      if (!isMessageOnly) {
        applyLocalStatusUpdate(ids, targetStatus);
      }

      if (ids.length === 1) {
        const id = ids[0];
        const current = allItems.find((item) => item.id === id);
        const statusToSend = isMessageOnly ? current?.status || targetStatus : targetStatus;
        await patchSingleStatus(id, statusToSend, message);
      } else {
        // bulk-status validator has no message field, so send individually when a message is attached.
        const results = await Promise.allSettled(
          ids.map((id) => {
            const current = allItems.find((item) => item.id === id);
            const statusToSend = isMessageOnly ? current?.status || targetStatus : targetStatus;
            return patchSingleStatus(id, statusToSend, message);
          }),
        );
        const failed = results.filter((r) => r.status === 'rejected');
        if (failed.length === results.length) {
          const reason =
            failed[0].status === 'rejected' && failed[0].reason instanceof Error
              ? failed[0].reason.message
              : 'Could not send messages.';
          throw new Error(reason);
        }
        if (failed.length > 0) {
          await fetchApplicants();
          showToast(
            `Updated ${results.length - failed.length} applicant(s); ${failed.length} failed.`,
            'error',
          );
          setMessageModal((prev) => ({...prev, open: false}));
          setSelectedIds(new Set());
          return;
        }
      }

      if (activeApplicantId && ids.includes(activeApplicantId)) {
        setDrawerRefreshKey((k) => k + 1);
      }
      showToast(
        isMessageOnly
          ? ids.length === 1
            ? 'Message sent to applicant.'
            : `Message sent to ${ids.length} applicants.`
          : ids.length === 1
            ? `Status updated to ${targetStatus}.`
            : `${ids.length} applicants moved to ${targetStatus}.`,
        'success',
      );
      setMessageModal((prev) => ({...prev, open: false}));
      if (ids.length > 1) setSelectedIds(new Set());
    } catch (err) {
      if (!isMessageOnly) {
        setAllItems(prevItems);
        setCounts(prevCounts);
        setEventSummary(prevEvent);
      }
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
      throw err;
    } finally {
      setMessageSending(false);
    }
  };

  const handleConfirmReject = async (message: string) => {
    if (!token || rejectModal.ids.length === 0) return;
    setRejectConfirming(true);
    const ids = rejectModal.ids;
    const prevItems = allItems;
    const prevCounts = counts;
    const prevEvent = eventSummary;
    try {
      applyLocalStatusUpdate(ids, 'Rejected');
      if (!message.trim() && ids.length > 1) {
        await apiRequest<CoordinatorBulkStatusResponse>(
          '/api/coordinator/applications/bulk-status',
          {method: 'POST', token, body: {ids, status: 'Rejected'}},
        );
      } else {
        const results = await Promise.allSettled(
          ids.map((id) => patchSingleStatus(id, 'Rejected', message)),
        );
        const failed = results.filter((r) => r.status === 'rejected');
        if (failed.length > 0) {
          if (failed.length === results.length) {
            const reason =
              failed[0].status === 'rejected' && failed[0].reason instanceof Error
                ? failed[0].reason.message
                : 'Could not reject applicant.';
            throw new Error(reason);
          }
          await fetchApplicants();
        }
      }

      if (activeApplicantId && ids.includes(activeApplicantId)) {
        setDrawerRefreshKey((k) => k + 1);
      }
      showToast(
        ids.length === 1
          ? `${rejectModal.applicantName} marked as Rejected.`
          : `${ids.length} applicants marked as Rejected.`,
        'success',
      );
      setRejectModal((prev) => ({...prev, open: false}));
      if (ids.length > 1) setSelectedIds(new Set());
    } catch (err) {
      setAllItems(prevItems);
      setCounts(prevCounts);
      setEventSummary(prevEvent);
      showToast(
        err instanceof Error ? err.message : 'Could not reject applicant.',
        'error',
      );
      throw err;
    } finally {
      setRejectConfirming(false);
    }
  };

  // Kanban Drag-and-Drop handlers
  const handleCardDragStart = (e: React.DragEvent, id: string) => {
    setDraggingId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleColumnDragOver = (e: React.DragEvent, status: ApplicationStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== status) setDragOverColumn(status);
  };

  const handleColumnDrop = async (e: React.DragEvent, targetStatus: ApplicationStatus) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverColumn(null);
    if (!droppedId) return;

    const item = allItems.find((it) => it.id === droppedId);
    if (!item || item.status === targetStatus) return;

    // Reject always requires confirmation modal first.
    if (targetStatus === 'Rejected') {
      openRejectForIds([item.id], item.name);
      return;
    }

    // Optimistic update + rollback on server error (e.g., event is full).
    const prevItems = allItems;
    const prevCounts = counts;
    const prevEvent = eventSummary;
    applyLocalStatusUpdate([item.id], targetStatus);
    try {
      await patchSingleStatus(item.id, targetStatus);
      if (activeApplicantId === item.id) {
        setDrawerRefreshKey((k) => k + 1);
      }
      showToast(`${item.name} moved to ${targetStatus}.`, 'success');
    } catch (err) {
      setAllItems(prevItems);
      setCounts(prevCounts);
      setEventSummary(prevEvent);
      showToast(
        err instanceof Error ? err.message : 'Could not move applicant.',
        'error',
      );
    }
  };

  return (
    <AppShell role="coordinator" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-6">
        {/* Back Link */}
        <div>
          <Link
            to="/my-events"
            className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to My events</span>
          </Link>
        </div>

        {/* Error State (403 / 404 / Network) */}
        {!loading && error && !eventSummary ? (
          <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
            <AlertCircle className="w-9 h-9 text-[#F87171]" aria-hidden="true" />
            <div className="max-w-md space-y-1">
              <h1 className="font-display text-3xl uppercase text-white tracking-tight">
                Unable to open applicants
              </h1>
              <p className="font-body text-sm text-[#CBD5E1]">{error}</p>
            </div>
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <Link
                to="/my-events"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 text-white px-5 py-2 font-label text-xs font-semibold hover:bg-white/20 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to My events</span>
              </Link>
              <button
                type="button"
                onClick={() => void fetchApplicants()}
                className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Event Header + Tabs */}
            <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                {loading && !eventSummary ? (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-white/15 animate-pulse shrink-0" />
                    <div className="space-y-2 animate-pulse">
                      <div className="h-8 w-64 rounded bg-white/20" />
                      <div className="h-4 w-80 rounded bg-white/10" />
                    </div>
                  </>
                ) : eventSummary ? (
                  <>
                    <EventHeaderThumb
                      title={eventSummary.title}
                      coverImage={extraEvent?.coverImage}
                      coverImageExists={extraEvent?.coverImageExists}
                      gradient={extraEvent?.coverFallbackGradient}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h1 className="distressed-headline font-display text-3xl sm:text-4xl uppercase text-white tracking-tight leading-none truncate">
                          {eventSummary.title}
                        </h1>
                        <EventStatusPill status={eventSummary.status} surface="dark" />
                      </div>
                      <p className="font-mono text-xs text-[#CBD5E1] mt-1.5 flex items-center gap-2 flex-wrap">
                        <span>
                          {formatEventChipDate(eventSummary.date)}
                          {extraEvent?.startTime ? ` · ${extraEvent.startTime}` : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{eventSummary.location || 'Online'}</span>
                        <span aria-hidden="true">·</span>
                        <span className={isEventFull ? 'text-[#F87171] font-medium' : 'text-[#4ADE80]'}>
                          {eventSummary.acceptedCount} / {eventSummary.volunteersNeeded} volunteers confirmed
                          {isEventFull
                            ? ' (Full)'
                            : ` · ${eventSummary.spotsLeft} spot${eventSummary.spotsLeft === 1 ? '' : 's'} left`}
                        </span>
                      </p>
                    </div>
                  </>
                ) : null}
              </div>

              {/* Event Sub-Navigation Tabs */}
              <div
                role="tablist"
                aria-label="Event management tabs"
                className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] border border-white/15 p-1 self-start xl:self-auto flex-wrap"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={pageTab === 'overview'}
                  onClick={() => setPageTab('overview')}
                  className={`rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                    pageTab === 'overview'
                      ? 'bg-white text-[#07122E] shadow-sm'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Overview
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pageTab === 'applicants'}
                  onClick={() => setPageTab('applicants')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                    pageTab === 'applicants'
                      ? 'bg-white text-[#07122E] shadow-sm'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <span>Applicants</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      pageTab === 'applicants' ? 'text-[#5B6B8C]' : 'text-[#9FB0D6]'
                    }`}
                  >
                    {counts.all}
                  </span>
                </button>
                <Link
                  to={`/messages${eventId ? `?event=${encodeURIComponent(eventId)}` : ''}`}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors"
                >
                  <span>Messages</span>
                </Link>
                <Link
                  to={`/my-events/${eventId}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Settings</span>
                </Link>
              </div>
            </header>

            {pageTab === 'overview' && eventSummary ? (
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-5">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div>
                      <h2 className="font-display text-2xl uppercase tracking-tight text-[#07122E]">
                        Event overview
                      </h2>
                      <p className="font-body text-sm text-[#5B6B8C] mt-1">
                        Snapshot of volunteer capacity and required skills for this event.
                      </p>
                    </div>
                    <Link
                      to={`/my-events/${eventSummary.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] text-[#0B1D4D] hover:bg-[#DBEAFE] px-4 py-2 font-label text-xs font-semibold transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit event</span>
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] p-4">
                      <p className="font-label text-xs text-[#5B6B8C]">Date</p>
                      <p className="font-title text-sm font-semibold text-[#0B1D4D] mt-1 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                        <span>{formatEventChipDate(eventSummary.date)}</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] p-4">
                      <p className="font-label text-xs text-[#5B6B8C]">Location</p>
                      <p className="font-title text-sm font-semibold text-[#0B1D4D] mt-1 flex items-center gap-1.5 truncate">
                        <MapPin className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                        <span className="truncate">{eventSummary.location || 'Online'}</span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] p-4">
                      <p className="font-label text-xs text-[#5B6B8C]">Confirmed</p>
                      <p className="font-title text-sm font-semibold text-[#0B1D4D] mt-1 flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                        <span>
                          {eventSummary.acceptedCount} / {eventSummary.volunteersNeeded}
                        </span>
                      </p>
                    </div>
                  </div>

                  {extraEvent?.description ? (
                    <div>
                      <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-1.5">
                        Description
                      </h3>
                      <p className="font-body text-sm text-[#0B1D4D] leading-relaxed whitespace-pre-wrap">
                        {extraEvent.description}
                      </p>
                    </div>
                  ) : null}

                  <div>
                    <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-2">
                      Matching skills
                    </h3>
                    {eventSummary.skills.length === 0 ? (
                      <p className="font-body text-sm text-[#5B6B8C]">No skills required.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {eventSummary.skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center rounded-full bg-[#DBEAFE] border border-[#1D4ED8]/30 px-3 py-1 font-label text-xs font-semibold text-[#0B1D4D]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <aside className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col gap-4 self-start">
                  <h2 className="font-display text-2xl uppercase text-white tracking-tight">
                    Pipeline snapshot
                  </h2>
                  <div className="space-y-2.5">
                    {STATUS_COLUMNS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setStatusFilter(st);
                          setPageTab('applicants');
                        }}
                        className="w-full rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 px-4 py-3 flex items-center justify-between transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 font-label text-xs font-semibold text-white">
                          <span className={`w-2.5 h-2.5 rounded-full ${COLUMN_HEADER_DOT[st]}`} />
                          <span>{st}</span>
                        </span>
                        <span className="font-mono text-xs text-white tabular-nums">
                          {counts[st]}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPageTab('applicants')}
                    className="w-full rounded-full bg-white text-[#07122E] px-4 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                  >
                    Open applicants list
                  </button>
                </aside>
              </section>
            ) : (
              <>
                {/* Toolbar: Status Pills, Search, Skill Filter, Sort, Table/Board Toggle */}
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Quick Filter Status Tabs */}
                    <div
                      role="tablist"
                      aria-label="Filter applicants by status"
                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] border border-white/15 p-1 overflow-x-auto self-start max-w-full"
                    >
                      {(
                        [
                          {id: 'All', label: 'All', count: counts.all},
                          {id: 'Reviewing', label: 'Reviewing', count: counts.Reviewing},
                          {id: 'Shortlisted', label: 'Shortlisted', count: counts.Shortlisted},
                          {id: 'Accepted', label: 'Accepted', count: counts.Accepted},
                          {id: 'Rejected', label: 'Rejected', count: counts.Rejected},
                        ] as const
                      ).map((tab) => {
                        const active = statusFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setStatusFilter(tab.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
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

                    {/* View Toggle */}
                    <div
                      role="group"
                      aria-label="Applicants view mode"
                      className="inline-flex items-center rounded-full bg-white/[0.08] border border-white/15 p-1 self-start lg:self-auto shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        aria-pressed={viewMode === 'table'}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                          viewMode === 'table'
                            ? 'bg-white text-[#07122E] shadow-sm'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Table</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('board')}
                        aria-pressed={viewMode === 'board'}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                          viewMode === 'board'
                            ? 'bg-white text-[#07122E] shadow-sm'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Board</span>
                      </button>
                    </div>
                  </div>

                  {/* Search + Skill Filter + Sort */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0 sm:max-w-sm">
                      <Search
                        className="w-4 h-4 text-[#9FB0D6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Search by name, city, or skill..."
                        aria-label="Search applicants"
                        className="w-full rounded-full bg-white/[0.08] border border-white/15 pl-10 pr-4 py-2 font-body text-xs sm:text-sm text-white placeholder:text-[#9FB0D6] focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30"
                      />
                    </div>

                    <select
                      aria-label="Filter by skill"
                      value={skillFilter}
                      onChange={(e) => setSkillFilter(e.target.value)}
                      className="rounded-full bg-white/[0.08] border border-white/15 px-4 py-2 font-label text-xs font-semibold text-white focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30 cursor-pointer"
                    >
                      <option value="" className="text-[#07122E]">
                        All skills
                      </option>
                      {availableSkills.map((skill) => (
                        <option key={skill} value={skill} className="text-[#07122E]">
                          {skill}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Sort applicants"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="rounded-full bg-white/[0.08] border border-white/15 px-4 py-2 font-label text-xs font-semibold text-white focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/30 cursor-pointer"
                    >
                      <option value="match" className="text-[#07122E]">
                        Sort: Best match
                      </option>
                      <option value="newest" className="text-[#07122E]">
                        Sort: Newest
                      </option>
                      <option value="oldest" className="text-[#07122E]">
                        Sort: Oldest
                      </option>
                      <option value="name" className="text-[#07122E]">
                        Sort: Name
                      </option>
                      <option value="status" className="text-[#07122E]">
                        Sort: Status
                      </option>
                    </select>

                    {(searchInput || skillFilter || statusFilter !== 'All') ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          setSkillFilter('');
                          setStatusFilter('All');
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-full px-3.5 py-2 font-label text-xs font-semibold text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {/* Bulk Action Bar */}
                {selectedIds.size > 0 && viewMode === 'table' ? (
                  <div className="rounded-2xl bg-[#0B1D4D] border border-[#38BDF8]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_14px_30px_-8px_rgba(7,18,46,0.55)]">
                    <div className="flex items-center gap-2.5 text-white">
                      <span className="inline-flex items-center justify-center rounded-full bg-[#38BDF8] text-[#07122E] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums">
                        {selectedIds.size}
                      </span>
                      <span className="font-label text-xs sm:text-sm font-semibold">
                        selected
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkStatusAction('Shortlisted')}
                        className="rounded-full bg-[#EDE9FE] text-[#6D28D9] hover:bg-[#DDD6FE] px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Shortlist
                      </button>
                      <button
                        type="button"
                        disabled={bulkAcceptDisabled}
                        title={bulkAcceptTooltip}
                        onClick={() => void handleBulkStatusAction('Accepted')}
                        className="rounded-full bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0] px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkStatusAction('Rejected')}
                        className="rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA] px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() =>
                          openMessageModalForIds(
                            Array.from(selectedIds),
                            selectedIds.size === 1
                              ? selectedItems[0]?.name || 'Applicant'
                              : `${selectedIds.size} applicants`,
                            selectedItems[0]?.status || 'Reviewing',
                            'message',
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] hover:bg-[#EAF4FF] px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Message</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Main Table / Board Content */}
                {loading ? (
                  viewMode === 'table' ? (
                    <ApplicantsTableSkeleton />
                  ) : (
                    <ApplicantsBoardSkeleton />
                  )
                ) : viewMode === 'table' ? (
                  visibleItems.length === 0 ? (
                    <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                        <Users className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <h2 className="font-display text-2xl uppercase text-white tracking-tight">
                        {allItems.length === 0
                          ? 'No applicants yet'
                          : 'No matching applicants'}
                      </h2>
                      <p className="font-body text-sm text-[#9FB0D6] max-w-sm">
                        {allItems.length === 0
                          ? 'When volunteers apply to this event, they will appear here for review.'
                          : 'Try adjusting your status tab, search text, or skill filter.'}
                      </p>
                    </section>
                  ) : (
                    <div className="rounded-3xl bg-white text-[#0B1D4D] shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] overflow-hidden">
                      {/* Mobile stacked cards */}
                      <div className="md:hidden divide-y divide-[#EEF2F7]">
                        {visibleItems.map((item) => {
                          const isSelected = selectedIds.has(item.id);
                          const isActive = activeApplicantId === item.id;
                          return (
                            <article
                              key={item.id}
                              onClick={() => handleOpenDrawer(item.id)}
                              className={`p-4 flex flex-col gap-3 cursor-pointer transition-colors ${
                                isActive
                                  ? 'bg-[#EAF4FF]'
                                  : isSelected
                                    ? 'bg-[#F4F8FF]'
                                    : 'hover:bg-[#F8FBFF]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select ${item.name}`}
                                    checked={isSelected}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={() => toggleSelectOne(item.id)}
                                    className="w-4 h-4 rounded border-[#C9D6EA] accent-[#1D4ED8] cursor-pointer shrink-0"
                                  />
                                  <Avatar
                                    name={item.name}
                                    src={item.avatar}
                                    size="md"
                                    tone="navy"
                                    bordered={false}
                                    className="shadow-none shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                                      {item.name}
                                    </p>
                                    <p className="font-body text-xs text-[#5B6B8C] truncate">
                                      {item.city || item.email}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                                    item.matchPercent >= 90
                                      ? 'text-[#15803D]'
                                      : item.matchPercent >= 70
                                        ? 'text-[#1D4ED8]'
                                        : 'text-[#5B6B8C]'
                                  }`}
                                >
                                  {item.matchPercent}%
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {item.skills.slice(0, 2).map((skill) => {
                                    const isMatch = eventSkillsLower.has(
                                      skill.trim().toLowerCase(),
                                    );
                                    return (
                                      <span
                                        key={skill}
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold border whitespace-nowrap ${
                                          isMatch
                                            ? 'bg-[#DBEAFE] border-[#1D4ED8]/30 text-[#0B1D4D]'
                                            : 'bg-[#F8FBFF] border-[#C9D6EA] text-[#5B6B8C]'
                                        }`}
                                      >
                                        {skill}
                                      </span>
                                    );
                                  })}
                                  {item.skills.length > 2 ? (
                                    <span className="font-mono text-[11px] text-[#5B6B8C]">
                                      +{item.skills.length - 2}
                                    </span>
                                  ) : null}
                                </div>
                                <StatusPill status={item.status} />
                              </div>

                              <div className="flex items-center justify-between font-mono text-[11px] text-[#5B6B8C]">
                                <span>
                                  {item.experienceCount === 0
                                    ? 'First-timer'
                                    : `${item.experienceCount} ${item.experienceCount === 1 ? 'role' : 'roles'}`}
                                </span>
                                <span>{formatAppliedDate(item.appliedAt || item.createdAt)}</span>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full min-w-[820px] text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#E2E8F0] font-label text-xs font-medium text-[#5B6B8C]">
                              <th className="py-3.5 pl-6 pr-2 w-10">
                                <input
                                  type="checkbox"
                                  aria-label="Select all visible applicants"
                                  checked={allVisibleSelected}
                                  onChange={toggleSelectAllVisible}
                                  className="w-4 h-4 rounded border-[#C9D6EA] accent-[#1D4ED8] cursor-pointer"
                                />
                              </th>
                              <th className="py-3.5 px-3">Applicant</th>
                              <th className="py-3.5 px-3">Match</th>
                              <th className="py-3.5 px-3">Key skills</th>
                              <th className="py-3.5 px-3">Experience</th>
                              <th className="py-3.5 px-3">Applied</th>
                              <th className="py-3.5 pl-3 pr-6">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF2F7]">
                            {visibleItems.map((item) => {
                              const isSelected = selectedIds.has(item.id);
                              const isActive = activeApplicantId === item.id;
                              return (
                                <tr
                                  key={item.id}
                                  onClick={() => handleOpenDrawer(item.id)}
                                  className={`cursor-pointer transition-colors ${
                                    isActive
                                      ? 'bg-[#EAF4FF]'
                                      : isSelected
                                        ? 'bg-[#F4F8FF]'
                                        : 'hover:bg-[#F8FBFF]'
                                  }`}
                                >
                                  <td
                                    className="py-3.5 pl-6 pr-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="checkbox"
                                      aria-label={`Select ${item.name}`}
                                      checked={isSelected}
                                      onChange={() => toggleSelectOne(item.id)}
                                      className="w-4 h-4 rounded border-[#C9D6EA] accent-[#1D4ED8] cursor-pointer"
                                    />
                                  </td>

                                  <td className="py-3.5 px-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <Avatar
                                        name={item.name}
                                        src={item.avatar}
                                        size="md"
                                        tone="navy"
                                        bordered={false}
                                        className="shadow-none"
                                      />
                                      <div className="min-w-0">
                                        <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                                          {item.name}
                                        </p>
                                        <p className="font-body text-xs text-[#5B6B8C] truncate">
                                          {item.city || item.email}
                                        </p>
                                      </div>
                                    </div>
                                  </td>

                                  <td className="py-3.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`font-mono text-xs font-semibold tabular-nums ${
                                        item.matchPercent >= 90
                                          ? 'text-[#15803D]'
                                          : item.matchPercent >= 70
                                            ? 'text-[#1D4ED8]'
                                            : 'text-[#5B6B8C]'
                                      }`}
                                    >
                                      {item.matchPercent}%
                                    </span>
                                  </td>

                                  <td className="py-3.5 px-3">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {item.skills.slice(0, 2).map((skill) => {
                                        const isMatch = eventSkillsLower.has(
                                          skill.trim().toLowerCase(),
                                        );
                                        return (
                                          <span
                                            key={skill}
                                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold border whitespace-nowrap ${
                                              isMatch
                                                ? 'bg-[#DBEAFE] border-[#1D4ED8]/30 text-[#0B1D4D]'
                                                : 'bg-[#F8FBFF] border-[#C9D6EA] text-[#5B6B8C]'
                                            }`}
                                          >
                                            {isMatch ? (
                                              <Check
                                                className="w-2.5 h-2.5 text-[#1D4ED8] stroke-[3]"
                                                aria-hidden="true"
                                              />
                                            ) : null}
                                            <span>{skill}</span>
                                          </span>
                                        );
                                      })}
                                      {item.skills.length > 2 ? (
                                        <span className="font-mono text-[11px] text-[#5B6B8C]">
                                          +{item.skills.length - 2}
                                        </span>
                                      ) : null}
                                    </div>
                                  </td>

                                  <td className="py-3.5 px-3 font-body text-xs text-[#475569] whitespace-nowrap">
                                    {item.experienceCount === 0
                                      ? 'First-timer'
                                      : `${item.experienceCount} ${item.experienceCount === 1 ? 'role' : 'roles'}`}
                                  </td>

                                  <td className="py-3.5 px-3 font-mono text-xs text-[#5B6B8C] whitespace-nowrap">
                                    {formatAppliedDate(item.appliedAt || item.createdAt)}
                                  </td>

                                  <td className="py-3.5 pl-3 pr-6 whitespace-nowrap">
                                    <StatusPill status={item.status} />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )
                ) : (
                  /* Kanban Board View */
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
                    {STATUS_COLUMNS.map((colStatus) => {
                      const colItems = boardColumns[colStatus];
                      const isOver = dragOverColumn === colStatus;
                      const columnFullBlocked =
                        colStatus === 'Accepted' && isEventFull;
                      return (
                        <section
                          key={colStatus}
                          onDragOver={(e) => handleColumnDragOver(e, colStatus)}
                          onDragLeave={() => {
                            if (dragOverColumn === colStatus) setDragOverColumn(null);
                          }}
                          onDrop={(e) => void handleColumnDrop(e, colStatus)}
                          className={`rounded-3xl border p-4 flex flex-col gap-3 min-h-[300px] transition-colors ${
                            isOver
                              ? 'bg-white/[0.16] border-[#38BDF8] ring-2 ring-[#38BDF8]/40'
                              : 'bg-white/[0.08] border-white/15 backdrop-blur-md'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 px-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2.5 h-2.5 rounded-full ${COLUMN_HEADER_DOT[colStatus]}`}
                              />
                              <h2 className="font-title text-sm font-semibold text-white">
                                {colStatus}
                              </h2>
                            </div>
                            <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[11px] text-white tabular-nums">
                              {colItems.length}
                            </span>
                          </div>

                          {columnFullBlocked ? (
                            <div
                              title="Event is full"
                              className="rounded-2xl bg-[#B91C1C]/20 border border-[#F87171]/30 px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-label text-[#FCA5A5]"
                            >
                              <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>Event is full</span>
                            </div>
                          ) : null}

                          <div className="flex flex-col gap-2.5">
                            {colItems.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-white/20 px-3 py-8 text-center font-body text-xs text-[#9FB0D6]">
                                Drop applicant here
                              </div>
                            ) : (
                              colItems.map((item) => (
                                <article
                                  key={item.id}
                                  draggable
                                  onDragStart={(e) => handleCardDragStart(e, item.id)}
                                  onDragEnd={() => {
                                    setDraggingId(null);
                                    setDragOverColumn(null);
                                  }}
                                  onClick={() => handleOpenDrawer(item.id)}
                                  className={`rounded-2xl bg-white text-[#0B1D4D] p-3.5 shadow-[0_10px_24px_-10px_rgba(7,18,46,0.5)] cursor-grab active:cursor-grabbing hover:-translate-y-0.5 transition-all flex flex-col gap-2.5 ${
                                    draggingId === item.id ? 'opacity-50 scale-[0.98]' : ''
                                  } ${activeApplicantId === item.id ? 'ring-2 ring-[#38BDF8]' : ''}`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <Avatar
                                        name={item.name}
                                        src={item.avatar}
                                        size="sm"
                                        tone="navy"
                                        bordered={false}
                                        className="shadow-none"
                                      />
                                      <div className="min-w-0">
                                        <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                                          {item.name}
                                        </p>
                                        <p className="font-body text-[11px] text-[#5B6B8C] truncate">
                                          {item.city || 'Location N/A'}
                                        </p>
                                      </div>
                                    </div>
                                    <span
                                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold shrink-0 tabular-nums ${
                                        item.matchPercent >= 90
                                          ? 'bg-[#DCFCE7] text-[#15803D]'
                                          : 'bg-[#DBEAFE] text-[#1D4ED8]'
                                      }`}
                                    >
                                      {item.matchPercent}%
                                    </span>
                                  </div>

                                  {item.skills.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                      {item.skills.slice(0, 2).map((skill) => {
                                        const isMatch = eventSkillsLower.has(
                                          skill.trim().toLowerCase(),
                                        );
                                        return (
                                          <span
                                            key={skill}
                                            className={`rounded-full px-2 py-0.5 font-label text-[10px] font-semibold border ${
                                              isMatch
                                                ? 'bg-[#DBEAFE] border-[#1D4ED8]/30 text-[#0B1D4D]'
                                                : 'bg-[#F8FBFF] border-[#C9D6EA] text-[#5B6B8C]'
                                            }`}
                                          >
                                            {skill}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  ) : null}

                                  <div className="flex items-center justify-between text-[11px] text-[#5B6B8C] pt-1 border-t border-[#EEF2F7]">
                                    <span>
                                      {item.experienceCount === 0
                                        ? 'First-timer'
                                        : `${item.experienceCount} ${item.experienceCount === 1 ? 'role' : 'roles'}`}
                                    </span>
                                    <span className="font-mono">
                                      {formatAppliedDate(item.appliedAt || item.createdAt)}
                                    </span>
                                  </div>
                                </article>
                              ))
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Applicant Detail Slide-Over Drawer */}
      <ApplicantDrawer
        applicantId={activeApplicantId}
        onClose={() => setActiveApplicantId(null)}
        currentIndex={activeIndex}
        totalCount={visibleItems.length}
        onPrev={handleDrawerPrev}
        onNext={handleDrawerNext}
        isFull={isEventFull}
        refreshKey={drawerRefreshKey}
        onRequestStatusChange={(detail, nextStatus) =>
          void handleDrawerRequestStatusChange(detail, nextStatus)
        }
        onRequestSendMessage={handleDrawerRequestSendMessage}
        onNotesSaved={handleNotesSaved}
      />

      {/* Status Change / Send Message Modal */}
      <StatusMessageModal
        open={messageModal.open}
        onClose={() => {
          if (!messageSending) setMessageModal((prev) => ({...prev, open: false}));
        }}
        recipientName={messageModal.recipientName}
        eventTitle={eventSummary?.title || ''}
        eventDate={eventSummary ? formatEventChipDate(eventSummary.date) : undefined}
        eventTime={extraEvent?.startTime}
        eventLocation={eventSummary?.location}
        targetStatus={messageModal.targetStatus}
        mode={messageModal.mode}
        isFull={isEventFull}
        bulkCount={messageModal.ids.length}
        sending={messageSending}
        onSend={handleSendStatusMessage}
      />

      {/* Reject Confirmation Modal */}
      <RejectConfirmModal
        open={rejectModal.open}
        onClose={() => {
          if (!rejectConfirming) setRejectModal((prev) => ({...prev, open: false}));
        }}
        applicantName={rejectModal.applicantName}
        eventTitle={eventSummary?.title || ''}
        confirming={rejectConfirming}
        isBulk={rejectModal.ids.length > 1}
        bulkCount={rejectModal.ids.length}
        onConfirm={handleConfirmReject}
      />
    </AppShell>
  );
}
