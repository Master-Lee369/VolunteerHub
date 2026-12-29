import {Link, useLocation, useNavigate} from 'react-router-dom';
import {Search, LogOut, LayoutDashboard, Home, Compass, Bell, User as UserIcon} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {Avatar} from './Avatar';

interface NavbarProps {
  variant?: 'public' | 'volunteer' | 'coordinator';
}

/**
 * Floating frosted grey-blue pill navbar reproducing the VolunteerHub Landing header
 * and extending cleanly for signed-in Volunteer and Coordinator shells.
 */
export function Navbar({variant = 'public'}: NavbarProps) {
  const {user, logout} = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/', {replace: true});
  };

  const brandTarget =
    variant === 'volunteer'
      ? '/home'
      : variant === 'coordinator'
        ? '/dashboard'
        : '/';

  return (
    <header className="sticky top-0 z-50 px-4 md:px-8 pt-4 pb-2">
      <div className="max-w-6xl mx-auto">
        <nav
          aria-label="Primary"
          className="rounded-full bg-[#C9D6EA]/90 backdrop-blur-md border border-white/50 px-4 md:px-6 py-2.5 shadow-[0_14px_34px_-8px_rgba(7,18,46,0.5)] flex items-center justify-between gap-4 text-[#07122E]"
        >
          {/* Left: Logo */}
          <Link
            to={brandTarget}
            className="inline-flex items-center gap-2.5 shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#0B1D4D] text-white shadow-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                volunteer_activism
              </span>
            </span>
            <span className="font-display text-xl uppercase tracking-tight text-[#07122E]">
              VolunteerHub
            </span>
          </Link>

          {/* Center Links */}
          {variant === 'public' ? (
            <div className="hidden lg:flex items-center gap-7">
              <a
                href="/#one-link"
                className="font-label text-sm font-semibold text-[#07122E]/85 hover:text-[#07122E] transition-colors"
              >
                Events
              </a>
              <Link
                to="/signup?role=volunteer"
                className="font-label text-sm font-semibold text-[#07122E]/85 hover:text-[#07122E] transition-colors"
              >
                Explore
              </Link>
              <a
                href="/#updates-section"
                className="font-label text-sm font-semibold text-[#07122E]/85 hover:text-[#07122E] transition-colors"
              >
                Products
              </a>
              <Link
                to="/signup?role=coordinator"
                className="font-label text-sm font-semibold text-[#07122E]/85 hover:text-[#07122E] transition-colors"
              >
                For Organisers
              </Link>
            </div>
          ) : variant === 'volunteer' ? (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/home"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-sm font-semibold transition-colors ${
                  location.pathname === '/home'
                    ? 'bg-white/80 text-[#1D4ED8] shadow-sm'
                    : 'text-[#07122E]/80 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                <span>Home</span>
              </Link>
              <span
                title="Coming in Phase 3"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-sm font-medium text-[#07122E]/45 cursor-default"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Explore</span>
              </span>
              <span
                title="Coming in Phase 6"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-sm font-medium text-[#07122E]/45 cursor-default"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                <span>Notifications</span>
              </span>
              <Link
                to="/profile"
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-sm font-semibold transition-colors ${
                  location.pathname === '/profile'
                    ? 'bg-white/80 text-[#1D4ED8] shadow-sm'
                    : 'text-[#07122E]/80 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
                <span>Profile</span>
              </Link>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-6">
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 font-label text-sm font-semibold transition-colors ${
                  location.pathname === '/dashboard'
                    ? 'text-[#1D4ED8]'
                    : 'text-[#07122E]/80 hover:text-[#07122E]'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
              <span
                title="Coming in Phase 5"
                className="font-label text-sm font-medium text-[#07122E]/45 cursor-default"
              >
                My Events
              </span>
              <span
                title="Coming in Phase 6"
                className="font-label text-sm font-medium text-[#07122E]/45 cursor-default"
              >
                Messages
              </span>
              <span
                title="Coming in Phase 5"
                className="font-label text-sm font-medium text-[#07122E]/45 cursor-default"
              >
                Organisation
              </span>
            </div>
          )}

          {/* Right Actions */}
          {variant === 'public' ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/signup?role=volunteer"
                aria-label="Search events"
                className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full bg-white text-[#07122E] shadow-sm hover:bg-[#EAF4FF] transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                to="/signup?role=coordinator"
                className="inline-flex items-center justify-center rounded-full bg-[#0B1D4D] text-white px-4 md:px-5 py-2.5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors shadow-sm"
              >
                <span>Create an event</span>
              </Link>

              <Link
                to="/login"
                className="hidden sm:inline-flex items-center justify-center rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-sm font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors"
              >
                <span>Log in</span>
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 shrink-0">
              {user ? (
                variant === 'volunteer' ? (
                  <Link
                    to="/profile"
                    aria-label={`${user.name} profile`}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0B1D4D] text-white pl-1 pr-3 py-1 shadow-sm hover:bg-[#1D4ED8] transition-colors"
                  >
                    <Avatar
                      name={user.name}
                      src={user.avatar}
                      size="sm"
                      tone="blue"
                      bordered={false}
                      className="w-7 h-7"
                    />
                    <span className="hidden sm:inline font-label text-xs font-semibold text-white max-w-[110px] truncate">
                      {user.name.split(' ')[0]}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:flex items-center gap-2 pr-1">
                    <Avatar name={user.name} src={user.avatar} size="sm" tone="navy" />
                    <span className="font-label text-xs font-semibold text-[#07122E] max-w-[120px] truncate">
                      {user.name}
                    </span>
                  </div>
                )
              ) : null}

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-4 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors shadow-sm cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
