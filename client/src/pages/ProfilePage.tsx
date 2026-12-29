import {useCallback, useEffect, useState} from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  HeartPulse,
  MapPin,
  Phone,
  Send,
  Settings,
  Sparkles,
  Sunrise,
  BadgeCheck,
  CalendarCheck,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {EditProfileDrawer} from '../components/profile/EditProfileDrawer';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import type {MetaOptions, ProfileStats, VolunteerProfile} from '../types';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'VH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-8 animate-pulse" aria-busy="true" aria-label="Loading profile">
      {/* Hero Skeleton */}
      <div className="rounded-3xl bg-white/[0.08] border border-white/15 overflow-hidden">
        <div className="h-40 md:h-48 bg-white/10" />
        <div className="px-6 pb-6 -mt-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="w-24 h-24 rounded-full bg-white/20 border-4 border-white/30" />
            <div className="flex flex-col gap-2 pb-1">
              <div className="h-9 w-52 rounded-lg bg-white/20" />
              <div className="h-4 w-36 rounded bg-white/15" />
            </div>
          </div>
          <div className="h-10 w-32 rounded-full bg-white/20" />
        </div>
        <div className="px-6 pb-6 pt-4 border-t border-white/15">
          <div className="h-4 w-full max-w-2xl rounded bg-white/15 mb-2" />
          <div className="h-4 w-2/3 max-w-lg rounded bg-white/15" />
        </div>
      </div>

      {/* Stats Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="rounded-[24px] bg-white/[0.08] border border-white/15 p-5 flex items-center justify-between"
          >
            <div className="flex flex-col gap-2">
              <div className="h-3 w-24 rounded bg-white/15" />
              <div className="h-8 w-16 rounded bg-white/20" />
            </div>
            <div className="w-11 h-11 rounded-full bg-white/15" />
          </div>
        ))}
      </div>

      {/* Columns Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="rounded-[24px] bg-white p-6 h-56" />
          <div className="rounded-[24px] bg-white p-6 h-40" />
        </div>
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="rounded-[24px] bg-white p-6 h-32" />
          <div className="rounded-[24px] bg-white p-6 h-44" />
          <div className="rounded-[24px] bg-white p-6 h-36" />
        </div>
      </div>
    </div>
  );
}

/**
 * Volunteer Profile page pixel-faithfully adapted from the attached VolunteerHub
 * profile HTML & screenshot, powered by live MongoDB data.
 */
export function ProfilePage() {
  const {token, user} = useAuth();
  const {showToast} = useToast();

  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats>({applications: 0, accepted: 0, hours: 0});
  const [options, setOptions] = useState<MetaOptions>({
    skills: [],
    interests: [],
    availability: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [profileRes, statsRes, metaRes] = await Promise.all([
        apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token}),
        apiRequest<ProfileStats>('/api/profile/me/stats', {token}),
        apiRequest<MetaOptions>('/api/meta/options'),
      ]);
      setProfile(profileRes.profile);
      setStats(statsRes);
      setOptions(metaRes);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load your profile.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  // Derive real earned badges strictly from live profile and stats data
  const earnedBadges: Array<{
    title: string;
    subtitle: string;
    icon: typeof Award;
    tintClass: string;
  }> = [];

  if (profile) {
    if (stats.hours >= 50) {
      earnedBadges.push({
        title: '50+ Hours Club',
        subtitle: 'Verified community impact',
        icon: Award,
        tintClass: 'bg-[#EDE9FE] text-[#6D28D9]',
      });
    }
    if (profile.skills.includes('First aid')) {
      earnedBadges.push({
        title: 'First Aid Ready',
        subtitle: 'Emergency response skill listed',
        icon: HeartPulse,
        tintClass: 'bg-[#DCFCE7] text-[#15803D]',
      });
    }
    if (profile.skills.length >= 4) {
      earnedBadges.push({
        title: 'Versatile Volunteer',
        subtitle: `${profile.skills.length} skills on profile`,
        icon: Sparkles,
        tintClass: 'bg-[#DBEAFE] text-[#1D4ED8]',
      });
    }
    if (profile.profileCompleteness === 100) {
      earnedBadges.push({
        title: 'Profile Complete',
        subtitle: 'Ready for instant matching',
        icon: BadgeCheck,
        tintClass: 'bg-[#DCFCE7] text-[#15803D]',
      });
    }
  }

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-6xl">
      <div className="pb-16">
        {loading ? (
          <ProfileSkeleton />
        ) : error || !profile ? (
          <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
            <p className="font-body text-base text-[#E2ECFF]">
              {error || 'We could not load your profile right now.'}
            </p>
            <button
              type="button"
              onClick={() => void loadProfileData()}
              className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-sm font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-8">
            {/* Profile Hero Card (Glass Card with Rich Royal Blue Cover Gradient) */}
            <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md overflow-hidden shadow-[0_20px_50px_-12px_rgba(7,18,46,0.55)]">
              <div className="h-40 md:h-48 bg-gradient-to-r from-[#0B1D4D] via-[#1D4ED8] to-[#38BDF8] relative">
                <div className="absolute inset-0 bg-gradient-to-t from-[#07122E]/75 to-transparent" />
              </div>

              <div className="px-6 pb-6 -mt-12 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                  {/* Large Avatar */}
                  {profile.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={profile.name}
                      className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-lg shrink-0 bg-[#0B1D4D]"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-[#0B1D4D] text-white border-4 border-white flex items-center justify-center font-display text-3xl shadow-lg shrink-0">
                      {getInitials(profile.name || user?.name || 'VH')}
                    </div>
                  )}

                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="font-display text-3xl md:text-[56px] leading-none uppercase tracking-tight text-white">
                        {profile.name}
                      </h1>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] border border-[#4ADE80]/30 px-2.5 py-0.5 font-label text-xs font-medium">
                        <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Verified volunteer</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-sm text-[#E2ECFF]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                        <span>{profile.city || 'Add your city'}</span>
                      </span>
                      {profile.phone ? (
                        <span className="inline-flex items-center gap-1 text-[#C9D6EA]">
                          <Phone className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                          <span>{profile.phone}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit profile</span>
                  </button>
                  <button
                    type="button"
                    disabled
                    title="Settings arrive in a later phase"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] border border-white/25 px-4 py-2.5 font-label text-xs font-semibold text-white/60 cursor-default"
                  >
                    <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Settings</span>
                  </button>
                </div>
              </div>

              <div className="px-6 pb-6 border-t border-white/15 pt-4 flex flex-col gap-3">
                <p className="font-body text-base text-[#C9D6EA] max-w-3xl leading-relaxed">
                  {profile.bio ||
                    'Add a short bio so coordinators can learn what causes matter to you and where you shine.'}
                </p>

                {profile.profileCompleteness < 100 ? (
                  <div className="max-w-md flex flex-col gap-1.5 pt-1">
                    <div className="flex items-center justify-between font-label text-xs text-[#C9D6EA]">
                      <span>Profile completeness</span>
                      <span className="font-mono text-[#38BDF8] tabular-nums">
                        {profile.profileCompleteness}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#3B82F6] transition-all duration-300"
                        style={{width: `${profile.profileCompleteness}%`}}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {/* Stats Row (Glass Cards) */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-[24px] bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 flex items-center justify-between">
                <div>
                  <span className="font-label text-xs font-medium text-[#9FB0D6]">
                    Events applied
                  </span>
                  <p className="font-display text-3xl text-white tabular-nums mt-0.5">
                    {stats.applications}
                  </p>
                </div>
                <span className="w-11 h-11 rounded-full bg-[#60A5FA]/20 text-[#60A5FA] flex items-center justify-center">
                  <Send className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>

              <div className="rounded-[24px] bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 flex items-center justify-between">
                <div>
                  <span className="font-label text-xs font-medium text-[#9FB0D6]">Accepted</span>
                  <p className="font-display text-3xl text-[#4ADE80] tabular-nums mt-0.5">
                    {stats.accepted}
                  </p>
                </div>
                <span className="w-11 h-11 rounded-full bg-[#4ADE80]/20 text-[#4ADE80] flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>

              <div className="rounded-[24px] bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 flex items-center justify-between">
                <div>
                  <span className="font-label text-xs font-medium text-[#9FB0D6]">
                    Hours volunteered
                  </span>
                  <p className="font-display text-3xl text-[#38BDF8] tabular-nums mt-0.5">
                    {stats.hours} hrs
                  </p>
                </div>
                <span className="w-11 h-11 rounded-full bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center">
                  <Clock className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
            </section>

            {/* Two-Column Profile Details (Light Cards) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left 7 Cols: Experience Timeline + Completed Events */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                {/* Experience Timeline */}
                <section className="rounded-[24px] bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                      Experience
                    </h2>
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(true)}
                      className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      {profile.experience.length > 0 ? 'Manage' : 'Add entry'}
                    </button>
                  </div>

                  {profile.experience.length > 0 ? (
                    <ol className="relative border-l-2 border-[#C9D6EA] ml-2.5 flex flex-col gap-5">
                      {profile.experience.map((item, idx) => (
                        <li
                          key={`${item.organisation}-${item.role}-${idx}`}
                          className="pl-6 relative"
                        >
                          <span
                            className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full border-2 border-white ${
                              idx % 2 === 0 ? 'bg-[#38BDF8]' : 'bg-[#1D4ED8]'
                            }`}
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-title text-base font-semibold text-[#0B1D4D]">
                              {item.role} · {item.organisation}
                            </h3>
                            <span className="font-mono text-xs text-[#1D4ED8]">{item.year}</span>
                          </div>
                          {item.description ? (
                            <p className="font-body text-sm text-[#5B6B8C] mt-1">
                              {item.description}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[#C9D6EA] bg-[#EAF4FF]/40 p-6 text-center flex flex-col items-center gap-2">
                      <p className="font-body text-sm text-[#5B6B8C]">
                        No volunteering experience added yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        Add your first role
                      </button>
                    </div>
                  )}
                </section>

                {/* Completed Events (Phase 3–4 integration placeholder, no mock data) */}
                <section className="rounded-[24px] bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                      Completed events
                    </h2>
                    <span className="font-mono text-xs text-[#5B6B8C]">0 completed</span>
                  </div>
                  <div className="rounded-2xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-6 flex flex-col items-center text-center gap-2">
                    <span className="w-11 h-11 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shadow-sm">
                      <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <h3 className="font-title text-sm font-semibold text-[#0B1D4D]">
                      Your completed drives will appear here
                    </h3>
                    <p className="font-body text-xs text-[#5B6B8C] max-w-sm">
                      Once event applications launch in the next phase, every drive you complete will log your verified hours here.
                    </p>
                  </div>
                </section>
              </div>

              {/* Right 5 Cols: Skills, Interests & Availability, Badges */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                {/* Skills */}
                <section className="rounded-[24px] bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-3">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                    Skills
                  </h2>
                  {profile.skills.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-3 py-1 font-label text-xs font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="font-body text-sm text-[#5B6B8C]">
                      No skills added yet. Click &ldquo;Edit profile&rdquo; to select your skills.
                    </p>
                  )}
                </section>

                {/* Interests & Availability */}
                <section className="rounded-[24px] bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-5">
                  <div>
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D] mb-2.5">
                      Interests
                    </h2>
                    {profile.interests.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {profile.interests.map((interest) => (
                          <span
                            key={interest}
                            className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3 py-1 font-label text-xs font-medium text-[#0B1D4D]"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="font-body text-sm text-[#5B6B8C]">
                        Add causes you care about to get better matches.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-[#C9D6EA] pt-5">
                    <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D] mb-2.5">
                      Availability
                    </h2>
                    {profile.availability.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {profile.availability.map((slot) => {
                          const Icon = slot === 'Early mornings' ? Sunrise : Calendar;
                          return (
                            <span
                              key={slot}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 font-label text-xs font-medium"
                            >
                              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{slot}</span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="font-body text-sm text-[#5B6B8C]">
                        No availability selected yet.
                      </p>
                    )}
                  </div>
                </section>

                {/* Badges */}
                <section className="rounded-[24px] bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-4">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-[#0B1D4D]">
                    Badges
                  </h2>
                  {earnedBadges.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                      {earnedBadges.map((badge) => {
                        const Icon = badge.icon;
                        return (
                          <div
                            key={badge.title}
                            className="rounded-2xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-3 flex items-center gap-3"
                          >
                            <span
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${badge.tintClass}`}
                            >
                              <Icon className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="font-label text-sm font-semibold text-[#0B1D4D]">
                                {badge.title}
                              </p>
                              <p className="font-body text-xs text-[#5B6B8C]">{badge.subtitle}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#EAF4FF]/60 border border-[#C9D6EA] p-4 text-center">
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Complete your profile and add skills to unlock your first volunteer badges.
                      </p>
                    </div>
                  )}
                </section>
              </div>
            </div>

            <EditProfileDrawer
              open={drawerOpen}
              onClose={() => setDrawerOpen(false)}
              profile={profile}
              options={options}
              onSaved={(updated) => setProfile(updated)}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
