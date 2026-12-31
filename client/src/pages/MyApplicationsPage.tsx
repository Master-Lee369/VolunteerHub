import {useCallback, useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {CalendarPlus, Check} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar, Modal, StatusPill} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {downloadEventIcs} from '../lib/calendar';
import {
  extractCity,
  formatEventChipDate,
  notifyApplicationStatusChanged,
} from '../lib/events';
import type {
  ApplicationCounts,
  ApplicationStatus,
  ApplicationStatusHistoryEntry,
  MyApplicationItem,
  MyApplicationsResponse,
} from '../types';

type FilterTab = 'all' | ApplicationStatus;

const TABS: {key: FilterTab; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'Reviewing', label: 'Reviewing'},
  {key: 'Shortlisted', label: 'Shortlisted'},
  {key: 'Accepted', label: 'Accepted'},
  {key: 'Rejected', label: 'Rejected'},
];

const EMPTY_COUNTS: ApplicationCounts = {
  all: 0,
  Reviewing: 0,
  Shortlisted: 0,
  Accepted: 0,
  Rejected: 0,
};

const DEFAULT_FALLBACK_GRADIENT =
  'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)';

function parseTab(raw: string | null): FilterTab {
  if (
    raw === 'Reviewing' ||
    raw === 'Shortlisted' ||
    raw === 'Accepted' ||
    raw === 'Rejected'
  ) {
    return raw;
  }
  return 'all';
}

function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatAppliedOn(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Applied recently';
  return `Applied ${date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

function findHistoryDate(
  history: ApplicationStatusHistoryEntry[],
  statuses: ApplicationStatus[],
): string | null {
  for (const entry of history) {
    if (statuses.includes(entry.status)) {
      return entry.at;
    }
  }
  return null;
}

function buildTrackerSteps(app: MyApplicationItem) {
  const history = app.statusHistory ?? [];
  const historyStatuses = new Set<ApplicationStatus>(history.map((h) => h.status));

  const appliedAt = app.createdAt || history[0]?.at || null;
  const reviewingAt =
    findHistoryDate(history, ['Reviewing']) ||
    (app.status === 'Reviewing' || historyStatuses.has('Reviewing') ? app.createdAt : null);
  const shortlistedAt =
    findHistoryDate(history, ['Shortlisted']) ||
    (app.status === 'Shortlisted' ? app.updatedAt : null);
  const decisionAt = findHistoryDate(history, ['Accepted', 'Rejected']) || (
    app.status === 'Accepted' || app.status === 'Rejected' ? app.updatedAt : null
  );

  const reachedReviewing =
    historyStatuses.has('Reviewing') ||
    app.status === 'Reviewing' ||
    app.status === 'Shortlisted' ||
    app.status === 'Accepted' ||
    app.status === 'Rejected';
  const reachedShortlisted =
    historyStatuses.has('Shortlisted') ||
    app.status === 'Shortlisted' ||
    app.status === 'Accepted';
  const reachedDecision =
    app.status === 'Accepted' ||
    app.status === 'Rejected' ||
    historyStatuses.has('Accepted') ||
    historyStatuses.has('Rejected');

  const decisionLabel =
    app.status === 'Accepted'
      ? 'Accepted'
      : app.status === 'Rejected'
        ? 'Closed'
        : 'Decision';

  return [
    {num: 1, label: 'Applied', reached: true, at: appliedAt},
    {num: 2, label: 'Reviewing', reached: reachedReviewing, at: reviewingAt},
    {num: 3, label: 'Shortlisted', reached: reachedShortlisted, at: shortlistedAt},
    {num: 4, label: decisionLabel, reached: reachedDecision, at: decisionAt},
  ];
}

function ApplicationThumbnail({app}: {app: MyApplicationItem}) {
  const [imgFailed, setImgFailed] = useState(false);
  const ev = app.event;
  const canShowImg = Boolean(ev?.coverImage) && ev?.coverImageExists !== false && !imgFailed;

  return (
    <div
      className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 border border-[#C9D6EA]"
      style={{background: ev?.coverFallbackGradient || DEFAULT_FALLBACK_GRADIENT}}
    >
      {canShowImg && ev ? (
        <img
          src={ev.coverImage}
          alt={ev.title}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : null}
    </div>
  );
}

function ApplicationCardSkeleton() {
  return (
    <div
      className="rounded-3xl bg-white p-5 md:p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-5 animate-pulse"
      aria-busy="true"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-[#E2E8F0] shrink-0" />
          <div className="flex flex-col gap-2">
            <div className="h-5 w-48 rounded bg-[#E2E8F0]" />
            <div className="h-4 w-36 rounded bg-[#F1F5F9]" />
            <div className="h-3 w-52 rounded bg-[#F1F5F9]" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-7 w-20 rounded-full bg-[#E2E8F0]" />
          <div className="h-7 w-24 rounded-full bg-[#F1F5F9]" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#E2E8F0]">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <div className="h-5 w-full rounded-full bg-[#F1F5F9]" />
            <div className="h-3 w-14 rounded bg-[#F1F5F9]" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Volunteer My Applications page pixel-faithfully matching the attached
 * code_3ef97ac0.html Stitch design, powered by Phase 4A endpoints.
 */
export function MyApplicationsPage() {
  const {token} = useAuth();
  const {showToast} = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = parseTab(searchParams.get('status'));

  const [applications, setApplications] = useState<MyApplicationItem[]>([]);
  const [counts, setCounts] = useState<ApplicationCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [withdrawTarget, setWithdrawTarget] = useState<MyApplicationItem | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs =
        activeTab === 'all' ? '' : `?status=${encodeURIComponent(activeTab)}`;
      const res = await apiRequest<MyApplicationsResponse>(
        `/api/applications/mine${qs}`,
        {token},
      );
      setApplications(res.items);
      setCounts(res.counts);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not load your applications.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [activeTab, token]);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const selectTab = (tab: FilterTab) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (tab === 'all') {
          next.delete('status');
        } else {
          next.set('status', tab);
        }
        return next;
      },
      {replace: true},
    );
  };

  const handleAddToCalendar = (app: MyApplicationItem) => {
    if (!app.event) return;
    try {
      downloadEventIcs(app.event);
      showToast(`Downloaded calendar invite for ${app.event.title}`, 'success');
    } catch {
      showToast('Could not generate calendar file for this event.', 'error');
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget || withdrawing) return;
    setWithdrawing(true);
    try {
      await apiRequest(`/api/applications/${encodeURIComponent(withdrawTarget.id)}`, {
        method: 'DELETE',
        token,
      });
      showToast('Application withdrawn.', 'success');
      if (withdrawTarget.event?.id) {
        notifyApplicationStatusChanged(withdrawTarget.event.id, null);
      }
      setWithdrawTarget(null);
      await loadApplications();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not withdraw application.';
      showToast(message, 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  const summaryRows: {
    status: ApplicationStatus;
    label: string;
    dotClass: string;
    count: number;
  }[] = [
    {status: 'Accepted', label: 'Accepted', dotClass: 'bg-[#4ADE80]', count: counts.Accepted},
    {
      status: 'Shortlisted',
      label: 'Shortlisted',
      dotClass: 'bg-[#C084FC]',
      count: counts.Shortlisted,
    },
    {
      status: 'Reviewing',
      label: 'Reviewing',
      dotClass: 'bg-[#38BDF8]',
      count: counts.Reviewing,
    },
    {status: 'Rejected', label: 'Rejected', dotClass: 'bg-[#FCA5A5]', count: counts.Rejected},
  ];

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-6 pb-20">
        {/* Giant Partiful Headline & CTA */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
          <div>
            <h1 className="font-display text-4xl sm:text-5xl md:text-[64px] leading-none uppercase tracking-tight text-white">
              MY APPLICATIONS
            </h1>
            <p className="font-body text-base text-[#E2ECFF] mt-2">
              Track your volunteer applications, coordinator messages, and upcoming shifts.
            </p>
          </div>
          <Link
            to="/explore"
            className="self-start md:self-auto rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-md shrink-0"
          >
            Find events
          </Link>
        </section>

        {/* White Pill Status Filter Tabs with Real Counts */}
        <nav
          aria-label="Application status filters"
          className="flex flex-wrap items-center gap-2.5"
        >
          {TABS.map((tab) => {
            const isCurrent = activeTab === tab.key;
            const count = counts[tab.key];
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={isCurrent}
                onClick={() => selectTab(tab.key)}
                className={`rounded-full px-4 py-2 font-label text-xs font-semibold transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-white text-[#07122E] border border-white shadow-sm'
                    : 'bg-transparent border border-white/45 text-white hover:bg-white/15'
                }`}
              >
                {tab.label}{' '}
                <span className="ml-1 opacity-75 tabular-nums">({count})</span>
              </button>
            );
          })}
        </nav>

        {/* Two-Column Content: Applications List (Left) + Glass Quick Summary (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Applications List & States */}
          <section className="lg:col-span-8 flex flex-col gap-4">
            {loading ? (
              <>
                <ApplicationCardSkeleton />
                <ApplicationCardSkeleton />
                <ApplicationCardSkeleton />
              </>
            ) : error ? (
              <div
                role="alert"
                className="rounded-3xl bg-white/[0.08] border border-[#FECACA]/40 backdrop-blur-md p-8 text-center flex flex-col items-center gap-3"
              >
                <p className="font-body text-sm text-[#FEE2E2]">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadApplications()}
                  className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : applications.length === 0 ? (
              <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 flex flex-col items-center text-center gap-4">
                <svg
                  width="112"
                  height="96"
                  viewBox="0 0 112 96"
                  fill="none"
                  aria-hidden="true"
                  className="text-[#BAE6FD]"
                >
                  <rect
                    x="20"
                    y="16"
                    width="72"
                    height="64"
                    rx="14"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M36 36H76M36 48H66M36 60H54"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="84"
                    cy="68"
                    r="14"
                    fill="#0B2A6F"
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />
                  <path
                    d="M79 68L82.5 71.5L90 64"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="flex flex-col gap-1 max-w-sm">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                    {activeTab === 'all'
                      ? 'No applications yet'
                      : `No ${activeTab.toLowerCase()} applications`}
                  </h2>
                  <p className="font-body text-sm text-[#E2ECFF]">
                    {activeTab === 'all'
                      ? 'When you apply to volunteer events, your status tracker and coordinator updates will appear right here.'
                      : 'Try another filter tab or discover new volunteer opportunities.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/explore"
                    className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-sm font-semibold shadow-md hover:bg-[#EAF4FF] transition-colors"
                  >
                    Find events
                  </Link>
                  {activeTab !== 'all' ? (
                    <button
                      type="button"
                      onClick={() => selectTab('all')}
                      className="rounded-full bg-[#0B1D4D] text-white border border-white/25 px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      Show all ({counts.all})
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              applications.map((app) => {
                const ev = app.event;
                const steps = buildTrackerSteps(app);
                const canWithdraw =
                  app.status === 'Reviewing' || app.status === 'Shortlisted';
                const city = ev ? extractCity(ev.location) : '';
                const organiserName =
                  ev?.organiserName || ev?.organiser?.name || 'VolunteerHub Organiser';

                return (
                  <article
                    key={app.id}
                    className="rounded-3xl bg-white text-[#0B1D4D] p-5 md:p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-4 min-w-0">
                        <ApplicationThumbnail app={app} />
                        <div className="min-w-0 flex flex-col gap-1">
                          <h2 className="font-title text-lg font-semibold text-[#0B1D4D] truncate">
                            {ev?.title || 'Event unavailable'}
                          </h2>
                          <p className="font-body text-sm text-[#5B6B8C] truncate">
                            {ev ? `${organiserName} · ${city}` : organiserName}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs text-[#5B6B8C]">
                            {ev ? (
                              <>
                                <span>
                                  {formatEventChipDate(ev.date)} · {ev.startTime}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            ) : null}
                            <span>{formatAppliedOn(app.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <StatusPill
                          status={app.status}
                          className="border border-current/15 px-3 py-1 text-xs"
                        />
                        <Link
                          to={`/messages?application=${app.id}`}
                          className="rounded-full border border-[#C9D6EA] bg-white px-3.5 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#EAF4FF] transition-colors"
                        >
                          Messages
                        </Link>
                        {ev ? (
                          <Link
                            to={`/events/${ev.id}`}
                            className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3.5 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors"
                          >
                            View event
                          </Link>
                        ) : null}
                        {canWithdraw ? (
                          <button
                            type="button"
                            onClick={() => setWithdrawTarget(app)}
                            className="rounded-full px-2.5 py-1.5 font-label text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]/60 transition-colors cursor-pointer"
                          >
                            Withdraw
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* 4-Step Tracker driven by statusHistory */}
                    <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#C9D6EA]">
                      {steps.map((step) => (
                        <div key={step.num} className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center font-mono text-[11px] shrink-0 ${
                                step.reached
                                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#07122E]'
                                  : 'bg-[#EAF4FF] border-[#C9D6EA] text-[#5B6B8C]'
                              }`}
                            >
                              {step.reached ? (
                                <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
                              ) : (
                                step.num
                              )}
                            </span>
                            <div
                              className={`h-1 flex-1 rounded-full ${
                                step.reached ? 'bg-[#38BDF8]' : 'bg-[#C9D6EA]'
                              }`}
                            />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`font-label text-xs font-semibold truncate ${
                                step.reached ? 'text-[#0B1D4D]' : 'text-[#5B6B8C]'
                              }`}
                            >
                              {step.label}
                            </span>
                            {step.reached && step.at ? (
                              <span className="font-mono text-[10px] text-[#5B6B8C] truncate">
                                {formatShortDate(step.at)}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Coordinator Message Box (shown for any status when a message exists, plus Accepted confirmation) */}
                    {(app.status === 'Accepted' || Boolean(app.latestCoordinatorMessage?.text)) &&
                    ev ? (
                      <div
                        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          app.status === 'Rejected'
                            ? 'bg-[#FEF2F2] border-[#FECACA]'
                            : 'bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] border-[#BAE6FD]'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Avatar
                            name={app.latestCoordinatorMessage?.from || organiserName}
                            size="md"
                            tone="navy"
                            className="shrink-0"
                          />
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span
                              className={`font-label text-xs font-semibold ${
                                app.status === 'Rejected'
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#1D4ED8]'
                              }`}
                            >
                              Message from the coordinator ·{' '}
                              {app.latestCoordinatorMessage?.from || organiserName}
                            </span>
                            <p className="font-body text-sm text-[#0B1D4D] leading-relaxed">
                              {app.latestCoordinatorMessage?.text ||
                                `You're confirmed for ${ev.title}! Check in at ${ev.location} on ${formatEventChipDate(ev.date)} at ${ev.startTime}.`}
                            </p>
                          </div>
                        </div>

                        {app.status === 'Accepted' ? (
                          <button
                            type="button"
                            onClick={() => handleAddToCalendar(app)}
                            className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-4 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors shadow-sm cursor-pointer"
                          >
                            <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                            <span>Add to calendar</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </section>

          {/* Right Sticky Card: Glass Quick Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
            <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  Quick summary
                </h2>
                <span className="rounded-full bg-white/15 text-white px-3 py-0.5 font-mono text-xs tabular-nums">
                  {counts.all} total
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {summaryRows.map((row) => (
                  <button
                    key={row.status}
                    type="button"
                    onClick={() => selectTab(row.status)}
                    className={`w-full rounded-2xl border px-4 py-3 flex items-center justify-between transition-colors text-left cursor-pointer ${
                      activeTab === row.status
                        ? 'bg-white/[0.16] border-white/40'
                        : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/15'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 font-label text-xs font-semibold text-white">
                      <span className={`w-2.5 h-2.5 rounded-full ${row.dotClass}`} />
                      <span>{row.label}</span>
                    </span>
                    <span className="font-mono text-xs text-white tabular-nums">
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2">
                <span className="font-body text-sm text-[#E2ECFF]">Need more hours?</span>
                <Link
                  to="/explore"
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline"
                >
                  Find events
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Withdraw Confirmation Modal */}
      <Modal
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        title="Withdraw application?"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-5">
          <p className="font-body text-sm text-[#5B6B8C] leading-relaxed">
            Are you sure you want to withdraw your application for{' '}
            <span className="font-semibold text-[#0B1D4D]">
              {withdrawTarget?.event?.title || 'this event'}
            </span>
            ? You can re-apply later if spots are still open before the deadline.
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setWithdrawTarget(null)}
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
