import {useNavigate} from 'react-router-dom';
import {CalendarPlus, Users, Building2, LogOut} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar, Button, StatusPill} from '../components/ui';
import {useAuth} from '../context/AuthContext';

/**
 * Phase 1 placeholder workspace for signed-in event coordinators.
 * Full event creation, applicant drawer, and status management arrive in Phase 5.
 */
export function CoordinatorDashboardPage() {
  const {user, logout} = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', {replace: true});
  };

  return (
    <AppShell role="coordinator">
      <div className="flex flex-col gap-8">
        <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <Avatar name={user?.name || 'Coordinator'} size="xl" tone="purple" />
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="distressed-headline font-display text-3xl sm:text-4xl uppercase text-white tracking-tight">
                  {user?.organisationName || 'COORDINATOR DASHBOARD'}
                </h1>
                <StatusPill status="Shortlisted" surface="dark" />
              </div>
              <p className="font-body text-sm text-[#9FB0D6]">
                Signed in as <span className="text-white font-medium">{user?.name}</span> ({user?.email}) · Coordinator workspace
              </p>
            </div>
          </div>

          <Button variant="outline" onClick={handleLogout}>
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Log out</span>
          </Button>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
              <CalendarPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">Create &amp; Edit Events</h2>
            <p className="font-body text-sm text-[#5B6B8C]">
              Multi-step event publisher with cover image chooser arrives in Phase 5.
            </p>
          </article>

          <article className="rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white text-[#1D4ED8] flex items-center justify-center">
              <Users className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">Applicants &amp; Drawer</h2>
            <p className="font-body text-sm text-[#0B1D4D]/80">
              Applicants table, profile drawer, and status updates arrive in Phase 5.
            </p>
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <StatusPill status="Reviewing" />
              <StatusPill status="Accepted" />
              <StatusPill status="Rejected" />
            </div>
          </article>

          <article className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
              <Building2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-title text-lg font-semibold text-[#07122E]">Organisation Profile</h2>
            <p className="font-body text-sm text-[#5B6B8C]">
              Your Organisation record is provisioned in MongoDB and ready for branding edits in Phase 5.
            </p>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
