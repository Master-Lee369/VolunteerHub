import {useEffect, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {ArrowRight, Bookmark, Compass, LogOut, UserCircle2} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar, Button, SkillChip, StatusPill} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {apiRequest} from '../lib/api';
import type {VolunteerProfile} from '../types';

/**
 * Signed-in volunteer home page with live profile completeness banner.
 * Recommended events, explore, and applications arrive in Phases 3–4.
 */
export function VolunteerHomePage() {
  const {user, token, logout} = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoadingProfile(true);
    apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token})
      .then((res) => {
        if (!cancelled) setProfile(res.profile);
      })
      .catch(() => {
        // Keep home usable even if profile preview request fails transiently
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleLogout = () => {
    logout();
    navigate('/', {replace: true});
  };

  const completeness = profile?.profileCompleteness ?? 0;

  return (
    <AppShell role="volunteer">
      <div className="flex flex-col gap-8">
        <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <Avatar
              name={user?.name || 'Volunteer'}
              src={profile?.avatar || user?.avatar}
              size="xl"
              tone="blue"
            />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="distressed-headline font-display text-3xl sm:text-4xl uppercase text-white tracking-tight">
                  WELCOME, {user?.name?.split(' ')[0] || 'VOLUNTEER'}
                </h1>
                <StatusPill status="Accepted" surface="dark" />
              </div>
              <p className="font-body text-sm text-[#9FB0D6]">
                Signed in as <span className="text-white font-medium">{user?.email}</span> · Volunteer workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm"
            >
              <UserCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>View profile</span>
            </Link>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Log out</span>
            </Button>
          </div>
        </section>

        {/* Complete your profile banner */}
        {loadingProfile ? (
          <div
            className="rounded-3xl bg-white/[0.08] border border-white/15 p-6 animate-pulse"
            aria-busy="true"
          >
            <div className="h-5 w-48 rounded bg-white/15 mb-3" />
            <div className="h-2.5 w-full rounded-full bg-white/10" />
          </div>
        ) : profile && completeness < 100 ? (
          <section className="rounded-3xl bg-gradient-to-r from-[#1D4ED8]/80 via-[#0B2A6F]/90 to-[#0B1D4D]/95 border border-[#38BDF8]/40 p-6 sm:p-7 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex-1 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                  Complete your profile
                </h2>
                <span className="font-mono text-sm font-medium text-[#38BDF8] tabular-nums">
                  {completeness}%
                </span>
              </div>
              <p className="font-body text-sm text-[#E2ECFF]">
                Add your photo, bio, skills, availability, and experience so coordinators can match you with the right drives.
              </p>
              <div
                className="h-2.5 w-full rounded-full bg-white/20 overflow-hidden mt-1"
                role="progressbar"
                aria-valuenow={completeness}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completeness"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-white transition-all duration-300"
                  style={{width: `${completeness}%`}}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-sm font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm"
              >
                <span>Complete now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        ) : null}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link
            to="/profile"
            className="group rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3 hover:border-[#38BDF8] border border-transparent transition-all"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
              <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">
              Profile &amp; Skills
            </h2>
            <p className="font-body text-sm text-[#5B6B8C]">
              Manage your bio, photo, skills, interests, availability, and experience timeline.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(profile?.skills.length ? profile.skills.slice(0, 3) : ['First aid', 'Teaching']).map(
                (skill, idx) => (
                  <SkillChip key={skill} label={skill} active={idx === 0} />
                ),
              )}
            </div>
          </Link>

          <article className="rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white text-[#1D4ED8] flex items-center justify-center">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">Explore Events</h2>
            <p className="font-body text-sm text-[#0B1D4D]/80">
              Personalised event recommendations, search, filters, and event detail pages arrive in Phase 3.
            </p>
          </article>

          <article className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center">
              <Bookmark className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">
              Applications &amp; Saved
            </h2>
            <p className="font-body text-sm text-[#5B6B8C]">
              One-click apply and live status tracker arrive in Phase 4.
            </p>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <StatusPill status="Reviewing" />
              <StatusPill status="Shortlisted" />
            </div>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
