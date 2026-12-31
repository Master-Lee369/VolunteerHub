import {useCallback, useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {CalendarDays} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {EmptyState, EventCard, EventCardSkeleton} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {
  eventItemToCardData,
  getUpcomingWeekendRange,
  patchEventListApplicationStatus,
  subscribeApplicationStatusChange,
  toggleSaveEventRequest,
} from '../lib/events';
import type {
  ApplicationCounts,
  EventItem,
  EventsListResponse,
  MyApplicationsResponse,
  RecommendedEventsResponse,
  VolunteerProfile,
} from '../types';

const EMPTY_COUNTS: ApplicationCounts = {
  all: 0,
  Reviewing: 0,
  Shortlisted: 0,
  Accepted: 0,
  Rejected: 0,
};

function getCompletenessHint(profile: VolunteerProfile): string {
  if (!profile.skills.length) return 'Add your skills to unlock matched events';
  if (!profile.avatar) return 'Add a profile photo to stand out';
  if (!profile.experience.length) return 'Add 1 past experience to reach 100%';
  if (!profile.bio) return 'Write a short bio for coordinators';
  if (!profile.city) return 'Add your city for nearby recommendations';
  if (!profile.phone) return 'Add a phone number for shift updates';
  return 'Finish remaining details to reach 100%';
}

/**
 * Signed-in volunteer Home page recreating the attached Stitch Home design:
 * greeting, profile completeness banner, 3 horizontal EventCard rows
 * (Recommended for you, This weekend, Because you like <top interest>),
 * and a sticky "Your applications" summary card showing real status counts.
 * Each section loads independently so one failure never takes down the page.
 */
export function VolunteerHomePage() {
  const {user, token} = useAuth();
  const {showToast} = useToast();

  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [recommended, setRecommended] = useState<EventItem[]>([]);
  const [weekendEvents, setWeekendEvents] = useState<EventItem[]>([]);
  const [interestEvents, setInterestEvents] = useState<EventItem[]>([]);
  const [topInterest, setTopInterest] = useState<string>('Environment');
  const [appCounts, setAppCounts] = useState<ApplicationCounts>(EMPTY_COUNTS);

  const [profileLoading, setProfileLoading] = useState(true);
  const [recLoading, setRecLoading] = useState(true);
  const [weekendLoading, setWeekendLoading] = useState(true);
  const [interestLoading, setInterestLoading] = useState(true);
  const [countsLoading, setCountsLoading] = useState(true);

  const [profileError, setProfileError] = useState('');
  const [recError, setRecError] = useState('');
  const [weekendError, setWeekendError] = useState('');
  const [interestError, setInterestError] = useState('');
  const [countsError, setCountsError] = useState('');

  const weekendRange = useMemo(() => getUpcomingWeekendRange(), []);

  const fetchProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError('');
    try {
      const profileRes = await apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {
        token,
      });
      const loadedProfile = profileRes.profile;
      const chosenInterest = loadedProfile.interests?.[0] || 'Environment';
      setProfile(loadedProfile);
      setTopInterest(chosenInterest);
      return chosenInterest;
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load your profile details.';
      setProfileError(message);
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, [token]);

  const fetchRecommended = useCallback(async () => {
    setRecLoading(true);
    setRecError('');
    try {
      const recRes = await apiRequest<RecommendedEventsResponse>(
        '/api/events/recommended?limit=6',
        {token, cache: 'no-store'},
      );
      setRecommended(recRes.items);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load recommended events.';
      setRecError(message);
    } finally {
      setRecLoading(false);
    }
  }, [token]);

  const fetchWeekend = useCallback(async () => {
    setWeekendLoading(true);
    setWeekendError('');
    try {
      const weekendRes = await apiRequest<EventsListResponse>(
        `/api/events?dateFrom=${encodeURIComponent(weekendRange.dateFrom)}&dateTo=${encodeURIComponent(weekendRange.dateTo)}&sort=date&limit=6`,
        {token, cache: 'no-store'},
      );
      setWeekendEvents(weekendRes.items);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load this weekend’s events.';
      setWeekendError(message);
    } finally {
      setWeekendLoading(false);
    }
  }, [token, weekendRange.dateFrom, weekendRange.dateTo]);

  const fetchInterest = useCallback(
    async (category: string) => {
      setInterestLoading(true);
      setInterestError('');
      try {
        const interestRes = await apiRequest<EventsListResponse>(
          `/api/events?category=${encodeURIComponent(category)}&sort=date&limit=6`,
          {token, cache: 'no-store'},
        );
        setInterestEvents(interestRes.items);
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : `Could not load ${category} events.`;
        setInterestError(message);
      } finally {
        setInterestLoading(false);
      }
    },
    [token],
  );

  const fetchApplicationCounts = useCallback(async () => {
    setCountsLoading(true);
    setCountsError('');
    try {
      const appsRes = await apiRequest<MyApplicationsResponse>(
        '/api/applications/mine',
        {token, cache: 'no-store'},
      );
      setAppCounts(appsRes.counts);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not load application counts.';
      setCountsError(message);
    } finally {
      setCountsLoading(false);
    }
  }, [token]);

  const loadHomeData = useCallback(async () => {
    const [profileResult] = await Promise.allSettled([
      fetchProfile(),
      fetchRecommended(),
      fetchWeekend(),
      fetchApplicationCounts(),
    ]);

    const chosenInterest =
      profileResult.status === 'fulfilled' && profileResult.value
        ? profileResult.value
        : 'Environment';

    await Promise.allSettled([fetchInterest(chosenInterest)]);
  }, [
    fetchProfile,
    fetchRecommended,
    fetchWeekend,
    fetchApplicationCounts,
    fetchInterest,
  ]);

  useEffect(() => {
    void loadHomeData();
  }, [loadHomeData]);

  useEffect(() => {
    return subscribeApplicationStatusChange((eventId, status) => {
      setRecommended((prev) => patchEventListApplicationStatus(prev, eventId, status));
      setWeekendEvents((prev) => patchEventListApplicationStatus(prev, eventId, status));
      setInterestEvents((prev) => patchEventListApplicationStatus(prev, eventId, status));
      void fetchApplicationCounts();
    });
  }, [fetchApplicationCounts]);

  const setSavedAcrossRows = (eventId: string, saved: boolean) => {
    const updateList = (items: EventItem[]) =>
      items.map((item) => (item.id === eventId ? {...item, isSaved: saved} : item));
    setRecommended(updateList);
    setWeekendEvents(updateList);
    setInterestEvents(updateList);
  };

  const handleToggleSave = async (eventId: string, currentlySaved: boolean) => {
    const nextSaved = !currentlySaved;
    const target =
      recommended.find((e) => e.id === eventId) ||
      weekendEvents.find((e) => e.id === eventId) ||
      interestEvents.find((e) => e.id === eventId);

    // Optimistic update across every visible row
    setSavedAcrossRows(eventId, nextSaved);

    try {
      await toggleSaveEventRequest(eventId, nextSaved, token);
      showToast(
        nextSaved
          ? `Saved "${target?.title || 'event'}"`
          : `Removed "${target?.title || 'event'}" from saved`,
        'success',
      );
    } catch (err) {
      // Revert optimistic update on failure
      setSavedAcrossRows(eventId, currentlySaved);
      const message =
        err instanceof ApiError ? err.message : 'Could not update saved event.';
      showToast(message, 'error');
    }
  };

  const firstName = (profile?.name || user?.name || 'Volunteer').split(' ')[0];
  const completeness = profile?.profileCompleteness ?? 0;
  const cityText = profile?.city ? ` in ${profile.city.split(',')[0].trim()}` : '';
  const subtitleText =
    profile?.skills && profile.skills.length > 0
      ? `Based on your skills in ${profile.skills.slice(0, 3).join(', ')}${cityText}.`
      : `Based on your skills and interests${cityText}.`;

  const renderSkeletonRow = (keyPrefix: string) => (
    <div className="flex gap-5 overflow-x-auto pb-3">
      {[0, 1, 2].map((idx) => (
        <EventCardSkeleton
          key={`${keyPrefix}-${idx}`}
          className="shrink-0 w-[285px] sm:w-[296px]"
        />
      ))}
    </div>
  );

  const renderRowError = (message: string, onRetry: () => void) => (
    <div
      role="alert"
      className="rounded-2xl bg-white/[0.08] border border-[#FECACA]/40 backdrop-blur-md px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <p className="font-body text-sm text-[#FEE2E2]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-full bg-white text-[#07122E] px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
      >
        Try again
      </button>
    </div>
  );

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-8 pb-16">
        {/* Greeting + Complete Your Profile Glass Banner */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-1">
          <div className="lg:col-span-7 flex flex-col gap-1.5">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] leading-none uppercase tracking-tight text-white">
              HI {firstName.toUpperCase()}, YOUR NEXT EVENT IS HERE
            </h1>
            <p className="font-body text-sm md:text-base text-[#E2ECFF]">{subtitleText}</p>
          </div>

          {profileLoading ? (
            <div
              className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 animate-pulse flex flex-col gap-3"
              aria-busy="true"
            >
              <div className="h-4 w-36 rounded bg-white/15" />
              <div className="h-2 w-full rounded-full bg-white/10" />
              <div className="h-3 w-48 rounded bg-white/10" />
            </div>
          ) : profileError ? (
            <div className="lg:col-span-5">
              {renderRowError(profileError, () => {
                void fetchProfile().then((nextInterest) => {
                  if (nextInterest && nextInterest !== topInterest) {
                    void fetchInterest(nextInterest);
                  }
                });
              })}
            </div>
          ) : profile && completeness < 100 ? (
            <div className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-4 sm:p-5 shadow-[0_12px_32px_-8px_rgba(7,18,46,0.35)] flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-sm font-semibold text-white">
                  Complete your profile
                </span>
                <span className="font-mono text-xs font-medium text-[#BAE6FD] tabular-nums">
                  {completeness}%
                </span>
              </div>
              <div
                className="w-full h-2 rounded-full bg-[#07122E]/60 border border-white/15 overflow-hidden"
                role="progressbar"
                aria-valuenow={completeness}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completeness"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8] transition-all duration-300"
                  style={{width: `${completeness}%`}}
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-xs sm:text-sm text-[#E2ECFF]">
                  {getCompletenessHint(profile)}
                </span>
                <Link
                  to="/onboarding"
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline shrink-0"
                >
                  Update
                </Link>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-4 sm:p-5 flex items-center justify-between gap-4">
              <div>
                <p className="font-label text-sm font-semibold text-white">Profile complete</p>
                <p className="font-body text-xs text-[#E2ECFF]">
                  You&apos;re getting our best personalised event matches.
                </p>
              </div>
              <Link
                to="/profile"
                className="rounded-full bg-white text-[#07122E] px-4 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shrink-0"
              >
                View profile
              </Link>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 9 Columns: 3 Horizontal Event Rows */}
          <div className="lg:col-span-9 flex flex-col gap-12 min-w-0">
            {/* Row 1: Recommended for you */}
            <section className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  Recommended for you
                </h2>
                <Link
                  to="/explore"
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline shrink-0 whitespace-nowrap"
                >
                  See all
                </Link>
              </div>

              {recLoading ? (
                renderSkeletonRow('rec')
              ) : recError ? (
                renderRowError(recError, () => void fetchRecommended())
              ) : recommended.length > 0 ? (
                <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                  {recommended.map((item) => (
                    <EventCard
                      key={item.id}
                      event={eventItemToCardData(item)}
                      onToggleSave={handleToggleSave}
                      className="shrink-0 w-[285px] sm:w-[296px] snap-start"
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No recommendations yet"
                  description="Seed events or add more skills on your profile to see personalised matches."
                  action={
                    <Link
                      to="/explore"
                      className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
                    >
                      Browse all events
                    </Link>
                  }
                />
              )}
            </section>

            {/* Row 2: This weekend */}
            <section className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  This weekend
                </h2>
                <Link
                  to={`/explore?dateFrom=${encodeURIComponent(weekendRange.dateFromInput)}&dateTo=${encodeURIComponent(weekendRange.dateToInput)}`}
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline shrink-0 whitespace-nowrap"
                >
                  See all
                </Link>
              </div>

              {weekendLoading ? (
                renderSkeletonRow('weekend')
              ) : weekendError ? (
                renderRowError(weekendError, () => void fetchWeekend())
              ) : weekendEvents.length > 0 ? (
                <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                  {weekendEvents.map((item) => (
                    <EventCard
                      key={item.id}
                      event={eventItemToCardData(item)}
                      onToggleSave={handleToggleSave}
                      className="shrink-0 w-[285px] sm:w-[296px] snap-start"
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<CalendarDays className="w-6 h-6" aria-hidden="true" />}
                  title="Quiet weekend ahead"
                  description="No events are scheduled for this Saturday or Sunday yet. Check upcoming dates on Explore."
                  action={
                    <Link
                      to="/explore"
                      className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
                    >
                      Explore upcoming
                    </Link>
                  }
                />
              )}
            </section>

            {/* Row 3: Because you like <top interest> */}
            <section className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  Because you like {topInterest}
                </h2>
                <Link
                  to={`/explore?category=${encodeURIComponent(topInterest)}`}
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline shrink-0 whitespace-nowrap"
                >
                  See all
                </Link>
              </div>

              {interestLoading ? (
                renderSkeletonRow('interest')
              ) : interestError ? (
                renderRowError(interestError, () => void fetchInterest(topInterest))
              ) : interestEvents.length > 0 ? (
                <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                  {interestEvents.map((item) => (
                    <EventCard
                      key={item.id}
                      event={eventItemToCardData(item)}
                      onToggleSave={handleToggleSave}
                      className="shrink-0 w-[285px] sm:w-[296px] snap-start"
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title={`No ${topInterest} events right now`}
                  description="Check Explore for opportunities across all other causes."
                  action={
                    <Link
                      to="/explore"
                      className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
                    >
                      Explore events
                    </Link>
                  }
                />
              )}
            </section>
          </div>

          {/* Right 3 Columns: Your Applications Summary (real counts) */}
          <aside className="lg:col-span-3 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 shadow-[0_16px_40px_-10px_rgba(7,18,46,0.4)] flex flex-col gap-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-lg font-semibold text-white truncate">
                Your applications
              </h2>
              <span className="rounded-full bg-[#07122E]/70 border border-white/15 px-2.5 py-0.5 font-mono text-xs text-[#BAE6FD] tabular-nums shrink-0">
                {appCounts.Reviewing + appCounts.Shortlisted + appCounts.Accepted} active
              </span>
            </div>

            {countsLoading ? (
              <div className="flex flex-col gap-2.5 animate-pulse" aria-busy="true">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-12 rounded-2xl bg-white/15" />
                ))}
              </div>
            ) : countsError ? (
              <div
                role="alert"
                className="rounded-2xl bg-white/[0.07] border border-[#FECACA]/40 p-3.5 flex flex-col gap-2.5"
              >
                <p className="font-body text-xs text-[#FEE2E2]">{countsError}</p>
                <button
                  type="button"
                  onClick={() => void fetchApplicationCounts()}
                  className="self-start rounded-full bg-white text-[#07122E] px-3.5 py-1 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {[
                  {
                    status: 'Accepted',
                    label: 'Accepted',
                    count: appCounts.Accepted,
                    pillClass: 'bg-[#DCFCE7] text-[#15803D]',
                  },
                  {
                    status: 'Shortlisted',
                    label: 'Shortlisted',
                    count: appCounts.Shortlisted,
                    pillClass: 'bg-[#EDE9FE] text-[#6D28D9]',
                  },
                  {
                    status: 'Reviewing',
                    label: 'Reviewing',
                    count: appCounts.Reviewing,
                    pillClass: 'bg-[#DBEAFE] text-[#1D4ED8]',
                  },
                  {
                    status: 'Rejected',
                    label: 'Rejected',
                    count: appCounts.Rejected,
                    pillClass: 'bg-[#FEE2E2] text-[#B91C1C]',
                  },
                ].map((row) => (
                  <Link
                    key={row.label}
                    to={`/my-applications?status=${encodeURIComponent(row.status)}`}
                    className="rounded-2xl bg-white text-[#0B1D4D] p-3 flex items-center justify-between gap-2 shadow-sm hover:bg-[#EAF4FF] transition-colors"
                  >
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${row.pillClass}`}
                    >
                      {row.label}
                    </span>
                    <span className="font-mono text-sm font-medium text-[#0B1D4D] tabular-nums">
                      {row.count}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            <Link
              to="/my-applications"
              className="w-full text-center rounded-full bg-white text-[#07122E] py-2 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors"
            >
              View my applications
            </Link>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
