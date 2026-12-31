import {useCallback, useEffect, useRef, useState} from 'react';
import {Link, useParams, useSearchParams} from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CalendarX,
  Check,
  CheckCircle2,
  Heart,
  Hourglass,
  MapPin,
  Navigation,
  Share2,
  Users,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar, EventCard, EventCardSkeleton, Modal} from '../components/ui';
import {ApplyEventModal} from '../components/applications/ApplyEventModal';
import {EventApplyButton} from '../components/applications/EventApplyButton';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {
  eventItemToCardData,
  extractCity,
  formatEventChipDate,
  formatShortDeadline,
  isEventDeadlinePassed,
  notifyApplicationStatusChanged,
  patchEventListApplicationStatus,
  subscribeApplicationStatusChange,
  toggleSaveEventRequest,
} from '../lib/events';
import type {
  ApplicationStatus,
  EventDetailItem,
  EventDetailResponse,
  EventItem,
  MyApplicationsResponse,
  SimilarEventsResponse,
  VolunteerProfile,
} from '../types';

const DEFAULT_HERO_GRADIENT =
  'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)';

const AVATAR_TONES = ['blue', 'purple', 'green', 'navy', 'sky'] as const;

function getOrgInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function EventDetailSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading event details"
    >
      <div className="flex items-center justify-between">
        <div className="h-4 w-32 rounded bg-white/15" />
        <div className="h-6 w-28 rounded-full bg-white/15" />
      </div>
      <div className="h-[360px] md:h-[420px] rounded-3xl bg-white/10 border border-white/15" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="rounded-3xl bg-white h-44" />
          <div className="rounded-3xl bg-white h-48" />
          <div className="rounded-3xl bg-white h-32" />
          <div className="rounded-3xl bg-white h-56" />
        </div>
        <div className="lg:col-span-4">
          <div className="rounded-3xl bg-[#EAF4FF]/80 h-80" />
        </div>
      </div>
      <div className="rounded-3xl bg-white/10 h-24" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <EventCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

/**
 * Event Detail page at /events/:id pixel-faithfully matching the attached
 * Stitch screenshot, powered by Phase 3A REST endpoints.
 */
export function EventDetailPage() {
  const {id} = useParams<{id: string}>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {token, user} = useAuth();
  const {showToast} = useToast();

  const autoApplyHandledForIdRef = useRef<string | null>(null);

  const [event, setEvent] = useState<EventDetailItem | null>(null);
  const [similar, setSimilar] = useState<EventItem[]>([]);
  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setError('');
    setHeroImgFailed(false);
    setApplicationId(null);

    try {
      const [detailRes, similarRes] = await Promise.all([
        apiRequest<EventDetailResponse>(`/api/events/${encodeURIComponent(id)}`, {
          token,
          cache: 'no-store',
        }),
        apiRequest<SimilarEventsResponse>(
          `/api/events/${encodeURIComponent(id)}/similar`,
          {token, cache: 'no-store'},
        ).catch(() => ({items: []})),
      ]);
      setEvent(detailRes.event);
      setSimilar(similarRes.items);
      setApplicationId(detailRes.event.applicationId ?? null);

      if (
        user?.role === 'volunteer' &&
        detailRes.event.hasApplied &&
        !detailRes.event.applicationId
      ) {
        apiRequest<MyApplicationsResponse>('/api/applications/mine', {token})
          .then((appsRes) => {
            const match = appsRes.items.find(
              (item) => item.event?.id === detailRes.event.id,
            );
            if (match) setApplicationId(match.id);
          })
          .catch(() => {
            // Non-fatal: withdraw button can retry lookup if clicked
          });
      }
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
        setNotFound(true);
      } else {
        const message =
          err instanceof ApiError ? err.message : 'Could not load event details.';
        setError(message);
        showToast(message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [id, token, user?.role, showToast]);

  const refreshEvent = useCallback(async () => {
    if (!id) return;
    try {
      const detailRes = await apiRequest<EventDetailResponse>(
        `/api/events/${encodeURIComponent(id)}`,
        {token, cache: 'no-store'},
      );
      setEvent(detailRes.event);
      setApplicationId(detailRes.event.applicationId ?? null);
    } catch {
      // Keep current view if background refresh fails
    }
  }, [id, token]);

  useEffect(() => {
    if (user?.role !== 'volunteer' || !token) return;
    setProfileLoading(true);
    apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token})
      .then((res) => setProfile(res.profile))
      .catch(() => {
        // Non-fatal; server still enforces completeness on apply
      })
      .finally(() => setProfileLoading(false));
  }, [user?.role, token]);

  useEffect(() => {
    window.scrollTo({top: 0});
    autoApplyHandledForIdRef.current = null;
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    return subscribeApplicationStatusChange((eventId, status) => {
      setSimilar((prev) => patchEventListApplicationStatus(prev, eventId, status));
      setEvent((curr) =>
        curr && curr.id === eventId
          ? {
              ...curr,
              hasApplied: Boolean(status),
              applicationStatus: status,
              applicationId: status ? curr.applicationId : null,
            }
          : curr,
      );
    });
  }, []);

  // Auto-open the Apply modal once when arriving via /events/:id?apply=1
  const applyParam = searchParams.get('apply');
  useEffect(() => {
    if (applyParam !== '1' || loading || !event || event.id !== id) return;
    if (autoApplyHandledForIdRef.current === event.id) return;
    autoApplyHandledForIdRef.current = event.id;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('apply');
    setSearchParams(nextParams, {replace: true});

    if (!event.hasApplied) {
      if (user?.role === 'volunteer') {
        setApplyModalOpen(true);
      } else {
        showToast('Please sign in as a volunteer to apply for events.', 'info');
      }
    }
  }, [applyParam, loading, event, id, searchParams, setSearchParams, user?.role, showToast]);

  const handleApply = () => {
    if (!event) return;
    if (event.hasApplied) return;
    if (user?.role !== 'volunteer') {
      showToast('Please sign in as a volunteer to apply for events.', 'info');
      return;
    }
    setApplyModalOpen(true);
  };

  const handleOpenWithdraw = () => {
    if (!event || !event.hasApplied) return;
    setWithdrawModalOpen(true);
  };

  const handleApplied = ({
    applicationId: newAppId,
    status,
  }: {
    applicationId: string;
    status: ApplicationStatus;
  }) => {
    setApplicationId(newAppId);
    setEvent((curr) =>
      curr
        ? {
            ...curr,
            hasApplied: true,
            applicationStatus: status,
            applicationId: newAppId,
          }
        : curr,
    );
    showToast('Application submitted!', 'success');
    if (event) {
      notifyApplicationStatusChanged(event.id, status);
    }
    void refreshEvent();
  };

  const handleApplyError = (message: string) => {
    showToast(message, 'error');
    void refreshEvent();
  };

  const handleConfirmWithdraw = async () => {
    if (!event || withdrawing) return;
    setWithdrawing(true);
    try {
      let targetAppId = applicationId || event.applicationId || null;
      if (!targetAppId) {
        const appsRes = await apiRequest<MyApplicationsResponse>('/api/applications/mine', {
          token,
          cache: 'no-store',
        });
        const match = appsRes.items.find((item) => item.event?.id === event.id);
        targetAppId = match?.id ?? null;
      }
      if (!targetAppId) {
        throw new ApiError('Could not locate your application to withdraw.', 404);
      }

      await apiRequest(`/api/applications/${encodeURIComponent(targetAppId)}`, {
        method: 'DELETE',
        token,
      });

      setApplicationId(null);
      setWithdrawModalOpen(false);
      setEvent((curr) =>
        curr
          ? {
              ...curr,
              hasApplied: false,
              applicationStatus: null,
              applicationId: null,
            }
          : curr,
      );
      showToast('Application withdrawn.', 'success');
      notifyApplicationStatusChanged(event.id, null);
      void refreshEvent();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not withdraw application.';
      showToast(message, 'error');
      void refreshEvent();
    } finally {
      setWithdrawing(false);
    }
  };

  const handleMessageOrganiser = () => {
    showToast('Messaging opens in a later update', 'info');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      showToast('Link copied to clipboard', 'success');
    } catch {
      showToast('Could not copy link. Please copy it from the address bar.', 'error');
    }
  };

  const handleToggleMainSave = async () => {
    if (!event) return;
    const prevSaved = event.isSaved;
    const nextSaved = !prevSaved;

    setEvent((curr) => (curr ? {...curr, isSaved: nextSaved} : curr));
    try {
      await toggleSaveEventRequest(event.id, nextSaved, token);
      showToast(
        nextSaved
          ? `Saved "${event.title}"`
          : `Removed "${event.title}" from saved`,
        'success',
      );
    } catch (err) {
      setEvent((curr) => (curr ? {...curr, isSaved: prevSaved} : curr));
      const message =
        err instanceof ApiError ? err.message : 'Could not update saved event.';
      showToast(message, 'error');
    }
  };

  const handleToggleSimilarSave = async (eventId: string, currentlySaved: boolean) => {
    const nextSaved = !currentlySaved;
    const target = similar.find((e) => e.id === eventId);

    setSimilar((prev) =>
      prev.map((item) => (item.id === eventId ? {...item, isSaved: nextSaved} : item)),
    );
    try {
      await toggleSaveEventRequest(eventId, nextSaved, token);
      showToast(
        nextSaved
          ? `Saved "${target?.title || 'event'}"`
          : `Removed "${target?.title || 'event'}" from saved`,
        'success',
      );
    } catch (err) {
      setSimilar((prev) =>
        prev.map((item) =>
          item.id === eventId ? {...item, isSaved: currentlySaved} : item,
        ),
      );
      const message =
        err instanceof ApiError ? err.message : 'Could not update saved event.';
      showToast(message, 'error');
    }
  };

  const shellRole = user?.role === 'coordinator' ? 'coordinator' : 'volunteer';

  const canShowHeroImage =
    Boolean(event?.coverImage) && event?.coverImageExists !== false && !heroImgFailed;
  const city = event ? extractCity(event.location) : '';
  const joinedPercent =
    event && event.volunteersNeeded > 0
      ? Math.min(100, Math.round((event.joinedCount / event.volunteersNeeded) * 100))
      : 0;
  const matchedSet = new Set(
    (event?.matchedSkills ?? []).map((s) => s.trim().toLowerCase()),
  );
  const mapsDirectionsUrl = event
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`
    : '#';

  const descriptionParagraphs = event
    ? event.description
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const overflowCount = event
    ? Math.max(0, event.joinedCount - event.joinedVolunteers.length)
    : 0;

  const isDeadlinePassed = isEventDeadlinePassed(event?.deadline);

  const isEventFull = Boolean(event && event.spotsLeft <= 0);
  const canWithdraw = Boolean(
    event?.hasApplied &&
      (event.applicationStatus === 'Reviewing' ||
        event.applicationStatus === 'Shortlisted'),
  );

  return (
    <AppShell role={shellRole} maxWidthClass="max-w-7xl">
      <div className="pb-28 lg:pb-16">
        {loading ? (
          <EventDetailSkeleton />
        ) : notFound ? (
          <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-4 my-8">
            <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[#BAE6FD]">
              <CalendarX className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="max-w-md flex flex-col gap-1.5">
              <h1 className="font-display text-3xl uppercase tracking-tight text-white">
                Event not found
              </h1>
              <p className="font-body text-sm text-[#E2ECFF]">
                This volunteer event may have been removed, closed, or the link may be incorrect.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                to="/explore"
                className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
              >
                Explore events
              </Link>
              <Link
                to="/home"
                className="rounded-full bg-white/10 border border-white/25 text-white px-6 py-2.5 font-label text-xs font-semibold hover:bg-white/20 transition-colors"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : error || !event ? (
          <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-4 my-8">
            <p className="font-body text-base text-[#E2ECFF]">
              {error || 'Something went wrong while loading this event.'}
            </p>
            <button
              type="button"
              onClick={() => void loadDetail()}
              className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {/* Top Back link + Match badge */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/explore"
                className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#C9D6EA] hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Explore</span>
              </Link>
              {typeof event.matchPercent === 'number' ? (
                <span className="rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 font-label text-xs font-semibold shadow-sm">
                  {event.matchPercent}% match for you
                </span>
              ) : null}
            </div>

            {/* FULL-WIDTH HERO COVER IMAGE WITH GRADIENT OVERLAY */}
            <section
              className="relative rounded-3xl overflow-hidden shadow-[0_24px_60px_-12px_rgba(7,18,46,0.65)] min-h-[340px] md:min-h-[420px] flex flex-col justify-end"
              style={{background: event.coverFallbackGradient || DEFAULT_HERO_GRADIENT}}
            >
              {canShowHeroImage ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : null}
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#07122E] via-[#07122E]/45 to-transparent"
                aria-hidden="true"
              />

              <div className="relative z-10 p-6 md:p-8 flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#1D4ED8] text-white px-3 py-1 font-label text-xs font-semibold shadow-sm">
                    {event.category}
                  </span>
                  <span className="rounded-full bg-[#07122E]/75 backdrop-blur-sm border border-white/25 text-white px-3 py-1 font-mono text-xs uppercase">
                    In person · {city}
                  </span>
                </div>

                <h1 className="font-display text-3xl sm:text-5xl lg:text-[64px] leading-none uppercase tracking-tight text-white">
                  {event.title}
                </h1>

                {/* Info Chips */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-1.5 font-label text-xs font-semibold shadow-sm">
                    <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span>
                      {formatEventChipDate(event.date)} · {event.startTime} – {event.endTime}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-1.5 font-label text-xs font-semibold shadow-sm">
                    <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span>{event.location}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-1.5 font-label text-xs font-semibold shadow-sm tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                    <span>{event.volunteersNeeded} volunteers needed</span>
                  </span>
                  {event.deadline ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-1.5 font-label text-xs font-semibold shadow-sm">
                      <Hourglass className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                      <span>Apply by {formatShortDeadline(event.deadline)}</span>
                    </span>
                  ) : null}
                </div>
              </div>
            </section>

            {/* MAIN CONTENT + STICKY RIGHT CARD */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT COLUMN (8 cols) */}
              <div className="lg:col-span-8 flex flex-col gap-6">
                {/* About the Event */}
                <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-3">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                    About the event
                  </h2>
                  {descriptionParagraphs.map((paragraph, idx) => (
                    <p
                      key={idx}
                      className={`font-body leading-relaxed ${
                        idx === 0 ? 'text-base text-[#334155]' : 'text-sm text-[#5B6B8C]'
                      }`}
                    >
                      {paragraph}
                    </p>
                  ))}
                  {event.roles.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0]">
                      <span className="font-label text-xs font-semibold text-[#5B6B8C] mr-1">
                        Open roles:
                      </span>
                      {event.roles.map((role) => (
                        <span
                          key={role}
                          className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3 py-1 font-label text-xs font-medium text-[#0B1D4D]"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </section>

                {/* Responsibilities */}
                {event.responsibilities.length > 0 ? (
                  <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                      Responsibilities
                    </h2>
                    <ul className="flex flex-col gap-3">
                      {event.responsibilities.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 font-body text-sm sm:text-base text-[#334155]"
                        >
                          <CheckCircle2
                            className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                {/* Requirements & Skills */}
                <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                      Requirements &amp; skills
                    </h2>
                    {user?.role === 'volunteer' ? (
                      <span className="font-label text-xs font-medium text-[#1D4ED8]">
                        Blue = matches your profile
                      </span>
                    ) : null}
                  </div>

                  {event.requirements ? (
                    <p className="font-body text-sm text-[#5B6B8C] leading-relaxed">
                      {event.requirements}
                    </p>
                  ) : null}

                  {event.skills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {event.skills.map((skill) => {
                        const isMatch = matchedSet.has(skill.trim().toLowerCase());
                        return (
                          <span
                            key={skill}
                            className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold border ${
                              isMatch
                                ? 'bg-[#DBEAFE] text-[#1D4ED8] border-[#1D4ED8]/25'
                                : 'bg-[#EAF4FF] text-[#0B1D4D] border-[#C9D6EA]'
                            }`}
                          >
                            {isMatch ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : null}
                            <span>{skill}</span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="font-body text-sm text-[#5B6B8C]">
                      Open to all volunteers — no specific skills required.
                    </p>
                  )}
                </section>

                {/* Schedule Timeline */}
                {event.schedule.length > 0 ? (
                  <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                      Schedule timeline
                    </h2>
                    <ol className="relative border-l-2 border-[#C9D6EA] ml-2.5 flex flex-col gap-5">
                      {event.schedule.map((slot, idx) => {
                        const isFirst = idx === 0;
                        const isLast = idx === event.schedule.length - 1;
                        const dotClass = isLast
                          ? 'bg-[#15803D]'
                          : isFirst
                            ? 'bg-[#38BDF8]'
                            : 'bg-[#1D4ED8]';
                        return (
                          <li key={`${slot.time}-${idx}`} className="pl-6 relative">
                            <span
                              className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full border-2 border-white ${dotClass}`}
                            />
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                              <span className="font-mono text-xs font-medium text-[#1D4ED8] shrink-0 w-20">
                                {slot.time}
                              </span>
                              <h3 className="font-title text-base font-semibold text-[#0B1D4D]">
                                {slot.activity}
                              </h3>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                ) : null}

                {/* Location Card with Stylized Map Preview */}
                <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                        Location
                      </h2>
                      <p className="font-body text-sm text-[#5B6B8C] mt-0.5">{event.location}</p>
                    </div>
                    <a
                      href={mapsDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3.5 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                      <span>Get directions</span>
                    </a>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-[#C9D6EA] h-56 bg-[#0B1D4D]">
                    <svg
                      className="absolute inset-0 w-full h-full opacity-75"
                      viewBox="0 0 800 240"
                      preserveAspectRatio="xMidYMid slice"
                      aria-hidden="true"
                    >
                      <defs>
                        <pattern
                          id="detail-map-grid"
                          width="40"
                          height="40"
                          patternUnits="userSpaceOnUse"
                        >
                          <path
                            d="M 40 0 L 0 0 0 40"
                            fill="none"
                            stroke="#2B4C9B"
                            strokeWidth="1"
                          />
                        </pattern>
                      </defs>
                      <rect width="800" height="240" fill="#0B1D4D" />
                      <rect width="800" height="240" fill="url(#detail-map-grid)" />
                      <path
                        d="M 0 180 Q 220 130 440 165 T 800 120 L 800 240 L 0 240 Z"
                        fill="#142D6B"
                        stroke="#38BDF8"
                        strokeOpacity="0.4"
                        strokeWidth="1.5"
                      />
                      <path d="M 120 20 L 210 210" fill="none" stroke="#2B4C9B" strokeWidth="2" />
                      <path d="M 420 10 L 400 220" fill="none" stroke="#2B4C9B" strokeWidth="2.5" />
                      <path
                        d="M 80 95 Q 350 110 680 75"
                        fill="none"
                        stroke="#2B4C9B"
                        strokeWidth="2"
                      />
                    </svg>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 px-4 max-w-full">
                      <span className="rounded-full bg-white text-[#07122E] px-3.5 py-1 font-mono text-xs font-medium shadow-lg truncate max-w-[260px] sm:max-w-sm">
                        {event.location}
                      </span>
                      <span className="w-4 h-4 rounded-full bg-[#38BDF8] border-4 border-white shadow-lg" />
                    </div>
                  </div>
                </section>

                {/* Meet the Organiser Card */}
                <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-full bg-[#0B1D4D] text-white flex items-center justify-center font-display text-lg shrink-0 border-2 border-[#C9D6EA]">
                      {getOrgInitials(event.organiser.name)}
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-title text-lg font-semibold text-[#0B1D4D]">
                          {event.organiser.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-0.5 font-label text-xs font-semibold">
                          <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verified NGO</span>
                        </span>
                      </div>
                      <p className="font-body text-sm text-[#5B6B8C]">
                        {event.organiser.description ||
                          'Verified community organiser on VolunteerHub.'}
                      </p>
                      {event.organiser.website ? (
                        <a
                          href={event.organiser.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline self-start"
                        >
                          {event.organiser.website.replace(/^https?:\/\//, '')}
                        </a>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleMessageOrganiser}
                    className="self-start sm:self-center shrink-0 rounded-full bg-[#0B1D4D] text-white px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    Message organiser
                  </button>
                </section>
              </div>

              {/* RIGHT COLUMN (4 cols): Sticky Pale-Blue Action Card */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
                <div className="rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-6 shadow-[0_20px_50px_-12px_rgba(7,18,46,0.55)] border border-white/60 flex flex-col gap-5">
                  {/* Spots Left + Progress Bar */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-lg font-semibold text-[#0B1D4D] tabular-nums">
                        {event.spotsLeft} spots left
                      </span>
                      <span className="font-mono text-xs font-medium text-[#1D4ED8] tabular-nums">
                        {event.joinedCount} / {event.volunteersNeeded} joined
                      </span>
                    </div>
                    <div
                      className="w-full h-2.5 rounded-full bg-white/90 border border-[#C9D6EA] overflow-hidden"
                      role="progressbar"
                      aria-valuenow={joinedPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Event capacity filled"
                    >
                      <div
                        className="h-full rounded-full bg-[#38BDF8] transition-all duration-300"
                        style={{width: `${joinedPercent}%`}}
                      />
                    </div>
                    <p className="font-body text-xs sm:text-sm text-[#334155]">
                      {event.spotsLeft > 0
                        ? 'Instant confirmation for volunteers matching 3+ skills.'
                        : 'All spots are currently filled — check similar events below.'}
                    </p>
                  </div>

                  {/* Large White Pill Apply Button + Heart & Share */}
                  <div className="flex flex-col gap-3">
                    <EventApplyButton
                      variant="card"
                      isCoordinator={user?.role === 'coordinator'}
                      hasApplied={Boolean(event.hasApplied)}
                      applicationStatus={event.applicationStatus ?? null}
                      isDeadlinePassed={isDeadlinePassed}
                      isEventFull={isEventFull}
                      canWithdraw={canWithdraw}
                      onOpenApply={handleApply}
                      onOpenWithdraw={handleOpenWithdraw}
                    />

                    <div className="flex items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleMainSave()}
                        aria-pressed={event.isSaved}
                        aria-label={event.isSaved ? 'Remove from saved events' : 'Save event'}
                        className={`w-11 h-11 rounded-full bg-white border border-[#C9D6EA] shadow-sm hover:bg-[#EAF4FF] transition-colors flex items-center justify-center cursor-pointer ${
                          event.isSaved ? 'text-[#EC4899]' : 'text-[#0B1D4D]'
                        }`}
                      >
                        <Heart
                          className={`w-5 h-5 ${event.isSaved ? 'fill-[#EC4899]' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleShare()}
                        aria-label="Copy link to share event"
                        title="Copy event link"
                        className="w-11 h-11 rounded-full bg-white text-[#0B1D4D] border border-[#C9D6EA] shadow-sm hover:bg-[#EAF4FF] transition-colors flex items-center justify-center cursor-pointer"
                      >
                        <Share2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Skill Match Box */}
                  <div className="rounded-2xl bg-[#DCFCE7] border border-[#15803D]/20 p-3.5 flex items-start gap-2.5">
                    <BadgeCheck
                      className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-sm font-semibold text-[#15803D]">
                        You match {event.skillMatch.matched} of {event.skillMatch.total} required
                        skills
                      </span>
                      <span className="font-body text-xs text-[#166534]">
                        {event.matchedSkills.length > 0
                          ? event.matchedSkills.join(', ')
                          : user?.role === 'volunteer'
                            ? 'Add matching skills on your profile to boost your match.'
                            : 'Volunteer skill matches appear for signed-in volunteers.'}
                      </span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>

            {/* Volunteers Already Joined (Glass Card) */}
            <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  Volunteers already joined
                </h2>
                <p className="font-body text-sm text-[#E2ECFF]">
                  {event.joinedCount === 0
                    ? `Be the first volunteer to join this ${event.category.toLowerCase()} event in ${city}.`
                    : `${event.joinedCount} ${event.joinedCount === 1 ? 'volunteer' : 'volunteers'} confirmed${
                        event.joinedVolunteers.length > 0
                          ? ` including ${event.joinedVolunteers
                              .slice(0, 3)
                              .map((v) => v.name.split(' ')[0])
                              .join(', ')}${overflowCount > 0 ? ` and ${overflowCount} others` : ''}`
                          : ''
                      }.`}
                </p>
              </div>

              {event.joinedVolunteers.length > 0 ? (
                <div className="flex items-center -space-x-2.5 shrink-0">
                  {event.joinedVolunteers.map((vol, idx) => (
                    <Avatar
                      key={vol.id}
                      name={vol.name}
                      src={vol.avatar || undefined}
                      size="lg"
                      tone={AVATAR_TONES[idx % AVATAR_TONES.length]}
                    />
                  ))}
                  {overflowCount > 0 ? (
                    <span className="w-10 h-10 rounded-full bg-white text-[#07122E] border-2 border-white flex items-center justify-center font-mono text-xs font-medium shadow-md">
                      +{overflowCount}
                    </span>
                  ) : null}
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 font-mono text-xs text-[#BAE6FD] shrink-0">
                  0 joined so far
                </span>
              )}
            </section>

            {/* Similar Events Row */}
            {similar.length > 0 ? (
              <section className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                    Similar events
                  </h2>
                  <Link
                    to="/explore"
                    className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline"
                  >
                    Explore all
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
                  {similar.map((item) => (
                    <EventCard
                      key={item.id}
                      event={eventItemToCardData(item)}
                      onToggleSave={handleToggleSimilarSave}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom Apply Bar */}
      {!loading && event ? (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#07122E]/95 backdrop-blur-md border-t border-white/15 px-4 py-3 shadow-[0_-10px_30px_rgba(7,18,46,0.6)]">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0">
              <span className="font-title text-sm font-semibold text-white tabular-nums">
                {event.spotsLeft} spots left
              </span>
              <span className="font-mono text-[11px] text-[#BAE6FD] truncate">
                {event.joinedCount} / {event.volunteersNeeded} joined
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleToggleMainSave()}
                aria-pressed={event.isSaved}
                aria-label={event.isSaved ? 'Remove from saved events' : 'Save event'}
                className={`w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center cursor-pointer ${
                  event.isSaved ? 'text-[#EC4899]' : 'text-white'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${event.isSaved ? 'fill-[#EC4899]' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <EventApplyButton
                variant="mobile"
                isCoordinator={user?.role === 'coordinator'}
                hasApplied={Boolean(event.hasApplied)}
                applicationStatus={event.applicationStatus ?? null}
                isDeadlinePassed={isDeadlinePassed}
                isEventFull={isEventFull}
                canWithdraw={canWithdraw}
                onOpenApply={handleApply}
                onOpenWithdraw={handleOpenWithdraw}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Apply Modal */}
      {event ? (
        <ApplyEventModal
          open={applyModalOpen}
          onClose={() => setApplyModalOpen(false)}
          event={event}
          profile={profile}
          profileLoading={profileLoading}
          isDeadlinePassed={isDeadlinePassed}
          onApplied={handleApplied}
          onApplyError={handleApplyError}
        />
      ) : null}

      {/* Withdraw Confirmation Modal */}
      <Modal
        open={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        title="Withdraw application?"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-5">
          <p className="font-body text-sm text-[#5B6B8C] leading-relaxed">
            Are you sure you want to withdraw your application for{' '}
            <span className="font-semibold text-[#0B1D4D]">
              {event?.title || 'this event'}
            </span>
            ? You can apply again later if spots are still open before the deadline.
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setWithdrawModalOpen(false)}
              className="rounded-full bg-[#EAF4FF] text-[#07122E] border border-[#C9D6EA] px-5 py-2 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer"
            >
              Keep application
            </button>
            <button
              type="button"
              disabled={withdrawing}
              onClick={() => void handleConfirmWithdraw()}
              className="rounded-full bg-[#B91C1C] text-white px-5 py-2 font-label text-xs font-semibold hover:bg-[#991B1B] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {withdrawing ? 'Withdrawing...' : 'Withdraw'}
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
