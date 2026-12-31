import {useCallback, useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle, CalendarPlus, CheckCircle2, RefreshCw} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {useAuth} from '../context/AuthContext';
import {apiRequest} from '../lib/api';
import {formatEventChipDate, formatShortDeadline} from '../lib/events';
import type {
  CoordinatorDashboardResponse,
  CoordinatorEvent,
  CoordinatorEventsResponse,
  CoordinatorOrganisationResponse,
} from '../types';

function Sparkline({values}: {values: number[]}) {
  const safe = values.length >= 2 ? values : [0, 1, 1, 2];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const span = Math.max(max - min, 1);
  const width = 64;
  const height = 24;
  const points = safe
    .map((v, i) => {
      const x = (i / (safe.length - 1)) * width;
      const y = height - 3 - ((v - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function formatChartAxisLabel(isoDay: string): string {
  const parts = isoDay.split('-');
  if (parts.length !== 3) return isoDay;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  if (Number.isNaN(d.getTime())) return isoDay;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" aria-busy="true">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-10 w-52 rounded-xl bg-white/15" />
          <div className="h-4 w-72 rounded bg-white/10" />
        </div>
        <div className="h-10 w-44 rounded-full bg-white/10" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({length: 4}).map((_, idx) => (
          <div key={idx} className="h-28 rounded-3xl bg-white/90" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-80 rounded-3xl bg-white/10 border border-white/15" />
        <div className="lg:col-span-5 h-80 rounded-3xl bg-white/10 border border-white/15" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-64 rounded-3xl bg-white/90" />
        <div className="lg:col-span-5 h-64 rounded-3xl bg-white/10 border border-white/15" />
      </div>
    </div>
  );
}

/**
 * Coordinator Dashboard: 4 KPI stat cards with sparklines, 30-day gradient
 * applications bar chart, Applicant pipeline breakdown, Needs your attention
 * table/cards, and Upcoming/Past events.
 */
export function CoordinatorDashboardPage() {
  const {user, token} = useAuth();
  const [dashboard, setDashboard] = useState<CoordinatorDashboardResponse | null>(null);
  const [allEvents, setAllEvents] = useState<CoordinatorEvent[]>([]);
  const [orgName, setOrgName] = useState(user?.organisationName || '');
  const [eventsTab, setEventsTab] = useState<'upcoming' | 'past'>('upcoming');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [dashRes, eventsRes, orgRes] = await Promise.all([
        apiRequest<CoordinatorDashboardResponse>('/api/coordinator/dashboard', {token}),
        apiRequest<CoordinatorEventsResponse>('/api/coordinator/events', {token}),
        apiRequest<CoordinatorOrganisationResponse>('/api/coordinator/organisation', {token}).catch(
          () => null,
        ),
      ]);
      setDashboard(dashRes);
      setAllEvents(eventsRes.items);
      if (orgRes?.organisation?.name) {
        setOrgName(orgRes.organisation.name);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load dashboard metrics.',
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const pastEvents = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return allEvents
      .filter((ev) => new Date(ev.date).getTime() < startOfToday.getTime())
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [allEvents]);

  const chartData = useMemo(() => {
    const points = dashboard?.applicationsPerDay ?? [];
    const maxCount = Math.max(...points.map((p) => p.count), 0);
    const peakPoint =
      maxCount > 0 ? points.find((p) => p.count === maxCount) ?? null : null;
    // Compress 30 daily buckets into 15 crisp 2-day bars like the reference design
    // when all 30 points are present, while preserving exact totals and peaks.
    const bars: {label: string; fullRange: string; count: number; isPeak: boolean}[] = [];
    for (let i = 0; i < points.length; i += 2) {
      const a = points[i];
      const b = points[i + 1];
      const count = a.count + (b ? b.count : 0);
      bars.push({
        label: a.date,
        fullRange: b ? `${formatChartAxisLabel(a.date)} – ${formatChartAxisLabel(b.date)}` : formatChartAxisLabel(a.date),
        count,
        isPeak: false,
      });
    }
    const barMax = Math.max(...bars.map((b) => b.count), 0);
    if (barMax > 0) {
      const peakIdx = bars.reduce(
        (bestIdx, bar, idx) => (bar.count >= bars[bestIdx].count ? idx : bestIdx),
        0,
      );
      bars[peakIdx].isPeak = true;
    }

    const total30 = points.reduce((sum, p) => sum + p.count, 0);
    const axisLabels = [
      points[0]?.date,
      points[Math.floor(points.length * 0.25)]?.date,
      points[Math.floor(points.length * 0.5)]?.date,
      points[Math.floor(points.length * 0.75)]?.date,
      points[points.length - 1]?.date,
    ].filter((v): v is string => Boolean(v));

    return {bars, barMax, peakPoint, total30, axisLabels, rawPoints: points};
  }, [dashboard]);

  const pipeline = useMemo(() => {
    const counts = dashboard?.countsByStatus ?? {
      all: 0,
      Reviewing: 0,
      Shortlisted: 0,
      Accepted: 0,
      Rejected: 0,
    };
    const total = Math.max(counts.all, 0);
    const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
    return {
      total,
      rows: [
        {
          key: 'Reviewing' as const,
          label: 'Reviewing',
          count: counts.Reviewing,
          percent: pct(counts.Reviewing),
          dotColor: 'bg-[#1D4ED8]',
          segmentColor: 'bg-[#1D4ED8]',
          pillClass: 'bg-[#DBEAFE] text-[#1D4ED8]',
        },
        {
          key: 'Shortlisted' as const,
          label: 'Shortlisted',
          count: counts.Shortlisted,
          percent: pct(counts.Shortlisted),
          dotColor: 'bg-[#38BDF8]',
          segmentColor: 'bg-[#38BDF8]',
          pillClass: 'bg-[#EDE9FE] text-[#6D28D9]',
        },
        {
          key: 'Accepted' as const,
          label: 'Accepted',
          count: counts.Accepted,
          percent: pct(counts.Accepted),
          dotColor: 'bg-white',
          segmentColor: 'bg-white',
          pillClass: 'bg-[#DCFCE7] text-[#15803D]',
        },
        {
          key: 'Rejected' as const,
          label: 'Rejected',
          count: counts.Rejected,
          percent: pct(counts.Rejected),
          dotColor: 'bg-[#64748B]',
          segmentColor: 'bg-[#64748B]',
          pillClass: 'bg-[#FEE2E2] text-[#B91C1C]',
        },
      ],
    };
  }, [dashboard]);

  const filledStats = useMemo(() => {
    const upcoming = dashboard?.upcomingEvents ?? [];
    const totalNeeded = upcoming.reduce((sum, ev) => sum + ev.volunteersNeeded, 0);
    const totalAccepted = upcoming.reduce((sum, ev) => sum + ev.acceptedCount, 0);
    const fillPct = totalNeeded > 0 ? Math.round((totalAccepted / totalNeeded) * 100) : 0;
    return {fillPct};
  }, [dashboard]);

  const sparkTotal = useMemo(() => {
    const pts = chartData.rawPoints;
    if (pts.length === 0) return [0, 0, 0, 0, 0, 0];
    const bucketSize = Math.max(1, Math.floor(pts.length / 6));
    const series: number[] = [];
    for (let i = 0; i < 6; i++) {
      const slice = pts.slice(i * bucketSize, (i + 1) * bucketSize);
      series.push(slice.reduce((sum, p) => sum + p.count, 0));
    }
    return series;
  }, [chartData.rawPoints]);

  const displayedEvents =
    eventsTab === 'upcoming' ? (dashboard?.upcomingEvents ?? []) : pastEvents;

  const isBrandNewCoordinator =
    !loading &&
    !error &&
    allEvents.length === 0 &&
    (dashboard?.stats.totalApplicants ?? 0) === 0;

  return (
    <AppShell role="coordinator" maxWidthClass="max-w-7xl">
      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-8 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl uppercase text-white tracking-tight">
              Couldn&rsquo;t load dashboard
            </h1>
            <p className="font-body text-sm text-[#9FB0D6] mt-1">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </section>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Header Row (clean: no stray Shortlisted pill, single Log out in Navbar only) */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight leading-none">
                Dashboard
              </h1>
              <p className="font-body text-sm text-[#9FB0D6] mt-1.5">
                {orgName || user?.organisationName || 'Your organisation'} · Coordinator workspace
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Event timeframe"
              className="inline-flex items-center self-start sm:self-auto rounded-full bg-white/[0.08] border border-white/15 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={eventsTab === 'upcoming'}
                onClick={() => setEventsTab('upcoming')}
                className={`rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                  eventsTab === 'upcoming'
                    ? 'bg-white text-[#07122E] shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                Upcoming
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={eventsTab === 'past'}
                onClick={() => setEventsTab('past')}
                className={`rounded-full px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                  eventsTab === 'past'
                    ? 'bg-white text-[#07122E] shadow-sm'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                Past
              </button>
            </div>
          </div>

          {isBrandNewCoordinator ? (
            <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 sm:p-14 text-center flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center shadow-sm">
                <CalendarPlus className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h2 className="font-display text-3xl uppercase text-white tracking-tight">
                  No upcoming events
                </h2>
                <p className="font-body text-sm text-[#9FB0D6]">
                  No upcoming events. Why not host one? Publish your first volunteer drive to start
                  receiving applications.
                </p>
              </div>
              <Link
                to="/my-events/new"
                className="mt-1 inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-sm font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                <span>Create your first event</span>
              </Link>
            </section>
          ) : (
            <>
              {/* Row 1: 4 White KPI Stat Cards with Mini Sparklines */}
              <section
                aria-label="Key metrics"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <article className="rounded-3xl bg-white text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-label text-xs font-medium text-[#5B6B8C]">
                      Active events
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#15803D]">
                      {allEvents.filter((e) => e.status === 'draft').length} draft
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <span className="font-display text-4xl font-bold leading-none text-[#07122E] tabular-nums">
                      {dashboard?.stats.activeEvents ?? 0}
                    </span>
                    <Sparkline values={[1, Math.max(1, dashboard?.stats.activeEvents ?? 1), dashboard?.stats.activeEvents ?? 0, Math.max(0, (dashboard?.stats.activeEvents ?? 0))]} />
                  </div>
                </article>

                <article className="rounded-3xl bg-white text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-label text-xs font-medium text-[#5B6B8C]">
                      Total applicants
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#15803D]">
                      {chartData.total30} last 30d
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <span className="font-display text-4xl font-bold leading-none text-[#07122E] tabular-nums">
                      {dashboard?.stats.totalApplicants ?? 0}
                    </span>
                    <Sparkline values={sparkTotal} />
                  </div>
                </article>

                <article className="rounded-3xl bg-white text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-label text-xs font-medium text-[#5B6B8C]">
                      Awaiting review
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        (dashboard?.stats.awaitingReview ?? 0) > 0
                          ? 'text-[#1D4ED8]'
                          : 'text-[#5B6B8C]'
                      }`}
                    >
                      {dashboard?.needsAttention.length ?? 0} event
                      {(dashboard?.needsAttention.length ?? 0) === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <span className="font-display text-4xl font-bold leading-none text-[#07122E] tabular-nums">
                      {dashboard?.stats.awaitingReview ?? 0}
                    </span>
                    <Sparkline
                      values={[
                        Math.max(0, (dashboard?.stats.awaitingReview ?? 0) - 2),
                        dashboard?.stats.awaitingReview ?? 0,
                        Math.max(0, (dashboard?.stats.awaitingReview ?? 0) - 1),
                        dashboard?.stats.awaitingReview ?? 0,
                      ]}
                    />
                  </div>
                </article>

                <article className="rounded-3xl bg-white text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-label text-xs font-medium text-[#5B6B8C]">
                      Volunteers confirmed
                    </span>
                    <span className="font-mono text-[11px] font-medium text-[#15803D]">
                      {filledStats.fillPct}% filled
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <span className="font-display text-4xl font-bold leading-none text-[#07122E] tabular-nums">
                      {dashboard?.stats.volunteersConfirmed ?? 0}
                    </span>
                    <Sparkline
                      values={[
                        0,
                        Math.round((dashboard?.stats.volunteersConfirmed ?? 0) * 0.4),
                        Math.round((dashboard?.stats.volunteersConfirmed ?? 0) * 0.72),
                        dashboard?.stats.volunteersConfirmed ?? 0,
                      ]}
                    />
                  </div>
                </article>
              </section>

              {/* Row 2: 30-day Bar Chart + Applicant Pipeline */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <article className="lg:col-span-7 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col justify-between gap-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl uppercase text-white tracking-tight leading-none">
                        Applications over the last 30 days
                      </h2>
                      <p className="font-body text-xs sm:text-sm text-[#9FB0D6] mt-1.5">
                        {chartData.peakPoint
                          ? `Peak of ${chartData.peakPoint.count} application${chartData.peakPoint.count === 1 ? '' : 's'} on ${formatChartAxisLabel(chartData.peakPoint.date)}`
                          : 'No applications recorded in the last 30 days'}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-[#38BDF8] shrink-0">
                      {chartData.total30} total
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="h-48 flex items-end gap-1.5 sm:gap-2 border-b border-white/15 pb-3 pt-4">
                      {chartData.bars.map((bar, idx) => {
                        const heightPct =
                          chartData.barMax > 0
                            ? Math.max(bar.count > 0 ? 18 : 6, Math.round((bar.count / chartData.barMax) * 100))
                            : 8;
                        const isHovered = hoveredDay === bar.label;
                        const barColor = bar.isPeak
                          ? 'bg-white'
                          : bar.count === 0
                            ? 'bg-white/12'
                            : idx % 3 === 1
                              ? 'bg-[#38BDF8]'
                              : 'bg-[#1D4ED8]';

                        return (
                          <div
                            key={bar.label}
                            className="relative flex-1 h-full flex items-end group"
                            onMouseEnter={() => setHoveredDay(bar.label)}
                            onMouseLeave={() => setHoveredDay(null)}
                          >
                            {isHovered ? (
                              <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-[#07122E] border border-white/20 px-2.5 py-1 font-mono text-[10px] text-white shadow-lg">
                                {bar.fullRange}: {bar.count}
                              </div>
                            ) : null}
                            <div
                              className={`w-full rounded-t-lg transition-all duration-200 ${barColor} ${
                                isHovered ? 'opacity-100 scale-y-[1.03]' : 'opacity-95'
                              }`}
                              style={{height: `${heightPct}%`, transformOrigin: 'bottom'}}
                              aria-label={`${bar.fullRange}: ${bar.count} applications`}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between font-mono text-[11px] text-[#9FB0D6]">
                      {chartData.axisLabels.map((d) => (
                        <span key={d}>{formatChartAxisLabel(d)}</span>
                      ))}
                    </div>
                  </div>
                </article>

                <article className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col justify-between gap-6">
                  <div>
                    <h2 className="font-display text-2xl uppercase text-white tracking-tight leading-none">
                      Applicant pipeline
                    </h2>
                    <p className="font-body text-xs sm:text-sm text-[#9FB0D6] mt-1.5">
                      Status distribution across your events
                    </p>
                  </div>

                  {/* Multi-segment Horizontal Bar */}
                  <div className="h-3.5 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5">
                    {pipeline.total === 0 ? (
                      <div className="h-full w-full bg-white/10" />
                    ) : (
                      pipeline.rows.map((row) =>
                        row.count > 0 ? (
                          <div
                            key={row.key}
                            className={`h-full transition-all duration-300 ${row.segmentColor}`}
                            style={{width: `${(row.count / pipeline.total) * 100}%`}}
                            title={`${row.label}: ${row.count} (${row.percent}%)`}
                          />
                        ) : null,
                      )
                    )}
                  </div>

                  <div className="flex flex-col gap-3">
                    {pipeline.rows.map((row) => (
                      <div key={row.key} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${row.dotColor}`}
                            aria-hidden="true"
                          />
                          <span className="font-body text-sm text-white/95">{row.label}</span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${row.pillClass}`}
                        >
                          {row.count} · {row.percent}%
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              </section>

              {/* Row 3: Needs Your Attention + Upcoming/Past Events */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <article className="lg:col-span-7 rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight leading-none">
                      Needs your attention
                    </h2>
                    <span className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-3 py-1 font-mono text-[11px] font-medium tabular-nums">
                      {dashboard?.stats.awaitingReview ?? 0} open
                    </span>
                  </div>

                  {(dashboard?.needsAttention.length ?? 0) === 0 ? (
                    <div className="py-10 flex flex-col items-center justify-center text-center gap-2">
                      <CheckCircle2 className="w-8 h-8 text-[#15803D]" aria-hidden="true" />
                      <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                        All caught up
                      </p>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        No applications are currently waiting for review.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-3 md:hidden">
                        {dashboard?.needsAttention.map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded-2xl border border-[#DBEAFE] bg-[#F8FBFF] p-4 flex flex-col gap-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                                {ev.title}
                              </p>
                              <span className="inline-flex shrink-0 rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap">
                                {ev.reviewingCount} open
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-mono text-xs text-[#5B6B8C]">
                                Deadline: {ev.deadline ? formatShortDeadline(ev.deadline) : 'Open'}
                              </span>
                              <Link
                                to={`/my-events/${ev.id}/applicants`}
                                className="inline-flex items-center justify-center rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                              >
                                Review
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="hidden md:block overflow-x-auto -mx-2 px-2">
                        <table className="w-full min-w-[460px] text-left border-collapse">
                          <thead>
                            <tr className="border-b border-[#E2E8F0] font-label text-xs font-medium text-[#5B6B8C]">
                              <th className="py-2.5 pr-3">Event</th>
                              <th className="py-2.5 px-3">Open</th>
                              <th className="py-2.5 px-3">Deadline</th>
                              <th className="py-2.5 pl-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF2F7]">
                            {dashboard?.needsAttention.map((ev) => (
                              <tr key={ev.id} className="hover:bg-[#F8FBFF] transition-colors">
                                <td className="py-3.5 pr-3 font-title text-sm font-semibold text-[#0B1D4D]">
                                  {ev.title}
                                </td>
                                <td className="py-3.5 px-3">
                                  <span className="inline-flex rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap">
                                    {ev.reviewingCount} open
                                  </span>
                                </td>
                                <td className="py-3.5 px-3 font-mono text-xs text-[#5B6B8C] whitespace-nowrap">
                                  {ev.deadline ? formatShortDeadline(ev.deadline) : 'Open'}
                                </td>
                                <td className="py-3.5 pl-3 text-right">
                                  <Link
                                    to={`/my-events/${ev.id}/applicants`}
                                    className="inline-flex items-center justify-center rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                                  >
                                    Review
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </article>

                <article className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl uppercase text-white tracking-tight leading-none">
                      {eventsTab === 'upcoming' ? 'Upcoming events' : 'Past events'}
                    </h2>
                    <span className="font-mono text-xs text-[#9FB0D6]">
                      {displayedEvents.length}{' '}
                      {eventsTab === 'upcoming' ? 'active' : 'past'}
                    </span>
                  </div>

                  {displayedEvents.length === 0 ? (
                    <div className="flex-1 min-h-[180px] rounded-2xl border border-dashed border-white/20 bg-white/[0.04] p-6 flex flex-col items-center justify-center text-center gap-3">
                      <p className="font-body text-sm text-[#CBD5E1]">
                        {eventsTab === 'upcoming'
                          ? 'No upcoming events. Why not host one?'
                          : 'No past events yet.'}
                      </p>
                      {eventsTab === 'upcoming' ? (
                        <Link
                          to="/my-events/new"
                          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-4 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Create event</span>
                        </Link>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {displayedEvents.slice(0, 4).map((ev) => (
                        <Link
                          key={ev.id}
                          to={`/my-events/${ev.id}/edit`}
                          className="rounded-2xl bg-white/[0.06] border border-white/15 hover:bg-white/[0.12] transition-colors p-4 flex flex-col gap-2.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-title text-sm font-semibold text-white truncate">
                              {ev.title}
                            </span>
                            <span className="font-mono text-xs text-[#38BDF8] shrink-0 tabular-nums">
                              {ev.acceptedCount} / {ev.volunteersNeeded}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8] transition-all duration-300"
                              style={{width: `${ev.filledPercent}%`}}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-[#9FB0D6]">
                            {formatEventChipDate(ev.date)} · {ev.startTime}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </article>
              </section>
            </>
          )}
        </div>
      )}
    </AppShell>
  );
}
