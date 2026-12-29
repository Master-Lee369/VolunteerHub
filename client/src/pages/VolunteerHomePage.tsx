import {useCallback, useEffect, useState} from 'react';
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
  toggleSaveEventRequest,
} from '../lib/events';
import type {
  EventItem,
  EventsListResponse,
  RecommendedEventsResponse,
  VolunteerProfile,
} from '../types';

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
 * and a sticky "Your applications" summary card showing zeros.
 */
export function VolunteerHomePage() {
  const {user, token} = useAuth();
  const {showToast} = useToast();

  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [recommended, setRecommended] = useState<EventItem[]>([]);
  const [weekendEvents, setWeekendEvents] = useState<EventItem[]>([]);
  const [interestEvents, setInterestEvents] = useState<EventItem[]>([]);
  const [topInterest, setTopInterest] = useState<string>('Environment');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const weekendRange = getUpcomingWeekendRange();

  const loadHomeData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [profileRes, recRes, weekendRes] = await Promise.all([
        apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token}),
        apiRequest<RecommendedEventsResponse>('/api/events/recommended?limit=6', {token}),
        apiRequest<EventsListResponse>(
          `/api/events?dateFrom=${encodeURIComponent(weekendRange.dateFrom)}&dateTo=${encodeURIComponent(weekendRange.dateTo)}&sort=date&limit=6`,
          {token},
        ),
      ]);

      const loadedProfile = profileRes.profile;
      const chosenInterest = loadedProfile.interests?.[0] || 'Environment';

      const interestRes = await apiRequest<EventsListResponse>(
        `/api/events?category=${encodeURIComponent(chosenInterest)}&sort=date&limit=6`,
        {token},
      );

      setProfile(loadedProfile);
      setTopInterest(chosenInterest);
      setRecommended(recRes.items);
      setWeekendEvents(weekendRes.items);
      setInterestEvents(interestRes.items);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load your home feed.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [token, weekendRange.dateFrom, weekendRange.dateTo, showToast]);

  useEffect(() => {
    void loadHomeData();
  }, [loadHomeData]);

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

  const handleApplyPlaceholder = () => {
    showToast('Applications open in the next update', 'info');
  };

  const firstName = (profile?.name || user?.name || 'Volunteer').split(' ')[0];
  const completeness = profile?.profileCompleteness ?? 0;
  const skillSummary =
    profile?.skills && profile.skills.length > 0
      ? profile.skills.slice(0, 3).join(', ')
      : 'your interests';
  const cityText = profile?.city ? ` in ${profile.city.split(',')[0].trim()}` : '';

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

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-8 pb-16">
        {/* Greeting + Complete Your Profile Glass Banner */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-1">
          <div className="lg:col-span-7 flex flex-col gap-1.5">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] leading-none uppercase tracking-tight text-white">
              HI {firstName.toUpperCase()}, YOUR NEXT EVENT IS HERE
            </h1>
            <p className="font-body text-sm md:text-base text-[#E2ECFF]">
              Based on your skills in {skillSummary}
              {cityText}.
            </p>
          </div>

          {loading ? (
            <div
              className="lg:col-span-5 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 animate-pulse flex flex-col gap-3"
              aria-busy="true"
            >
              <div className="h-4 w-36 rounded bg-white/15" />
              <div className="h-2 w-full rounded-full bg-white/10" />
              <div className="h-3 w-48 rounded bg-white/10" />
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

        {error ? (
          <div className="rounded-3xl bg-white/[0.08] border border-white/15 p-8 text-center flex flex-col items-center gap-3">
            <p className="font-body text-sm text-[#E2ECFF]">{error}</p>
            <button
              type="button"
              onClick={() => void loadHomeData()}
              className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : (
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

                {loading ? (
                  renderSkeletonRow('rec')
                ) : recommended.length > 0 ? (
                  <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                    {recommended.map((item) => (
                      <EventCard
                        key={item.id}
                        event={eventItemToCardData(item)}
                        onToggleSave={handleToggleSave}
                        onAction={handleApplyPlaceholder}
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
                    to={`/explore?dateFrom=${encodeURIComponent(weekendRange.dateFrom)}&dateTo=${encodeURIComponent(weekendRange.dateTo)}`}
                    className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline shrink-0 whitespace-nowrap"
                  >
                    See all
                  </Link>
                </div>

                {loading ? (
                  renderSkeletonRow('weekend')
                ) : weekendEvents.length > 0 ? (
                  <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                    {weekendEvents.map((item) => (
                      <EventCard
                        key={item.id}
                        event={eventItemToCardData(item)}
                        onToggleSave={handleToggleSave}
                        onAction={handleApplyPlaceholder}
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

                {loading ? (
                  renderSkeletonRow('interest')
                ) : interestEvents.length > 0 ? (
                  <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                    {interestEvents.map((item) => (
                      <EventCard
                        key={item.id}
                        event={eventItemToCardData(item)}
                        onToggleSave={handleToggleSave}
                        onAction={handleApplyPlaceholder}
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

            {/* Right 3 Columns: Your Applications Summary (zeros for Phase 3B) */}
            <aside className="lg:col-span-3 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6 shadow-[0_16px_40px_-10px_rgba(7,18,46,0.4)] flex flex-col gap-4 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-lg font-semibold text-white truncate">
                  Your applications
                </h2>
                <span className="rounded-full bg-[#07122E]/70 border border-white/15 px-2.5 py-0.5 font-mono text-xs text-[#BAE6FD] tabular-nums shrink-0">
                  0 active
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {[
                  {label: 'Accepted', count: 0, pillClass: 'bg-[#DCFCE7] text-[#15803D]'},
                  {label: 'Shortlisted', count: 0, pillClass: 'bg-[#EDE9FE] text-[#6D28D9]'},
                  {label: 'Reviewing', count: 0, pillClass: 'bg-[#DBEAFE] text-[#1D4ED8]'},
                  {label: 'Pending', count: 0, pillClass: 'bg-[#EAF4FF] text-[#5B6B8C]'},
                ].map((row) => (
                  <div
                    key={row.label}
                    className="rounded-2xl bg-white text-[#0B1D4D] p-3 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <span className={`rounded-full px-2.5 py-0.5 font-label text-xs font-semibold ${row.pillClass}`}>
                      {row.label}
                    </span>
                    <span className="font-mono text-sm font-medium text-[#0B1D4D] tabular-nums">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>

              <p className="font-body text-xs text-[#9FB0D6]">
                One-click apply and live status tracking open in the next update.
              </p>

              <Link
                to="/explore"
                className="w-full text-center rounded-full bg-white text-[#07122E] py-2 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors"
              >
                Explore events
              </Link>
            </aside>
          </div>
        )}
      </div>
    </AppShell>
  );
}
