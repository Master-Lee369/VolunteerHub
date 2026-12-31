import {useEffect, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {
  Search,
  LogOut,
  LayoutDashboard,
  CalendarDays,
  MessageSquare,
  Building2,
  Bell,
  Plus,
  Home,
  Compass,
  ClipboardCheck,
  Heart,
  User as UserIcon,
  Settings,
  ChevronDown,
} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {Avatar} from './Avatar';
import {NotificationBell} from './NotificationBell';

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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/', {replace: true});
  };

  const brandTarget =
    variant === 'volunteer'
      ? '/home'
      : variant === 'coordinator'
        ? '/dashboard'
        : '/';

  const isMyEventsActive =
    location.pathname === '/my-events' ||
    (location.pathname.startsWith('/my-events/') && location.pathname !== '/my-events/new');

  return (
    <header className="sticky top-0 z-50 px-4 md:px-6 pt-3 pb-2">
      <div className="max-w-7xl mx-auto">
        <nav
          aria-label="Primary"
          className="rounded-full bg-[#C9D6EA]/90 backdrop-blur-md border border-white/50 px-4 md:px-5 py-2.5 shadow-[0_14px_34px_-8px_rgba(7,18,46,0.5)] flex items-center justify-between gap-3 text-[#07122E]"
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
            <div className="hidden md:flex items-center gap-1.5">
              <Link
                to="/home"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors ${
                  location.pathname === '/home'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <Home
                  className={`w-4 h-4 ${location.pathname === '/home' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Home</span>
              </Link>
              <Link
                to="/explore"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors ${
                  location.pathname === '/explore'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <Compass
                  className={`w-4 h-4 ${location.pathname === '/explore' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Explore</span>
              </Link>
              <Link
                to="/my-applications"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  location.pathname === '/my-applications'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <ClipboardCheck
                  className={`w-4 h-4 ${location.pathname === '/my-applications' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>My applications</span>
              </Link>
              <Link
                to="/saved"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors ${
                  location.pathname === '/saved'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${location.pathname === '/saved' ? 'text-[#EC4899] fill-[#EC4899]' : ''}`}
                  aria-hidden="true"
                />
                <span>Saved</span>
              </Link>
              <Link
                to="/profile"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors ${
                  location.pathname === '/profile'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <UserIcon
                  className={`w-4 h-4 ${location.pathname === '/profile' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Profile</span>
              </Link>
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-1">
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  location.pathname === '/dashboard'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <LayoutDashboard
                  className={`w-4 h-4 ${location.pathname === '/dashboard' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Dashboard</span>
              </Link>
              <Link
                to="/my-events"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  isMyEventsActive
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <CalendarDays
                  className={`w-4 h-4 ${isMyEventsActive ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>My events</span>
              </Link>
              <Link
                to="/messages"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  location.pathname === '/messages'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <MessageSquare
                  className={`w-4 h-4 ${location.pathname === '/messages' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Messages</span>
              </Link>
              <Link
                to="/organisation"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  location.pathname === '/organisation'
                    ? 'bg-[#0B1D4D] text-white shadow-sm'
                    : 'text-[#07122E]/85 hover:text-[#07122E] hover:bg-white/60'
                }`}
              >
                <Building2
                  className={`w-4 h-4 ${location.pathname === '/organisation' ? 'text-[#38BDF8]' : ''}`}
                  aria-hidden="true"
                />
                <span>Organisation</span>
              </Link>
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
          ) : variant === 'volunteer' ? (
            <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
              <NotificationBell surface="dark" />

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] pl-1 pr-2.5 py-1 shadow-sm hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                  >
                    <Avatar
                      name={user.name}
                      src={user.avatar}
                      size="sm"
                      tone="navy"
                      bordered={false}
                      className="w-7 h-7 shadow-none"
                    />
                    <span className="hidden sm:inline font-label text-xs font-semibold text-[#07122E] max-w-[100px] truncate">
                      {user.name.split(' ')[0]}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                  </button>

                  {menuOpen ? (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2.5 w-52 rounded-2xl bg-white text-[#0B1D4D] border border-[#C9D6EA] shadow-[0_20px_48px_-10px_rgba(7,18,46,0.45)] py-1.5 z-[80]"
                    >
                      <div className="px-3.5 py-2 border-b border-[#EEF2F7]">
                        <p className="font-title text-xs font-semibold text-[#07122E] truncate">
                          {user.name}
                        </p>
                        <p className="font-body text-[11px] text-[#5B6B8C] truncate">
                          {user.email}
                        </p>
                      </div>
                      <Link
                        to="/profile"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Profile</span>
                      </Link>
                      <Link
                        to="/messages"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Messages</span>
                      </Link>
                      <Link
                        to="/notifications"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Notifications</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Settings</span>
                      </Link>
                      <div className="my-1 border-t border-[#EEF2F7]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/60 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Log out</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0" ref={menuRef}>
              <Link
                to="/my-events/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 md:px-4 py-2 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create event</span>
              </Link>

              <NotificationBell surface="light" />

              {user ? (
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    aria-label={`${user.organisationName || user.name} menu`}
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0B1D4D] text-white pl-1 pr-2.5 py-1 hover:bg-[#1D4ED8] transition-colors shadow-sm cursor-pointer"
                  >
                    <Avatar
                      name={user.organisationName || user.name}
                      src={user.avatar}
                      size="sm"
                      tone="blue"
                      bordered={false}
                      className="w-7 h-7 shadow-none"
                    />
                    <span className="hidden xl:inline font-label text-xs font-semibold text-white max-w-[112px] truncate">
                      {user.organisationName || user.name.split(' ')[0]}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[#CBD5E1]" aria-hidden="true" />
                  </button>

                  {menuOpen ? (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2.5 w-52 rounded-2xl bg-white text-[#0B1D4D] border border-[#C9D6EA] shadow-[0_20px_48px_-10px_rgba(7,18,46,0.45)] py-1.5 z-[80]"
                    >
                      <div className="px-3.5 py-2 border-b border-[#EEF2F7]">
                        <p className="font-title text-xs font-semibold text-[#07122E] truncate">
                          {user.organisationName || user.name}
                        </p>
                        <p className="font-body text-[11px] text-[#5B6B8C] truncate">
                          {user.email}
                        </p>
                      </div>
                      <Link
                        to="/organisation"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Organisation</span>
                      </Link>
                      <Link
                        to="/messages"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Messages</span>
                      </Link>
                      <Link
                        to="/notifications"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Notifications</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#0B1D4D] hover:bg-[#EAF4FF]"
                      >
                        <Settings className="w-3.5 h-3.5 text-[#5B6B8C]" aria-hidden="true" />
                        <span>Settings</span>
                      </Link>
                      <div className="my-1 border-t border-[#EEF2F7]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 font-label text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/60 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Log out</span>
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </nav>

        {/* Mobile quick-nav pills for signed-in volunteers */}
        {variant === 'volunteer' ? (
          <nav
            aria-label="Mobile navigation"
            className="mt-2 flex md:hidden items-center justify-center gap-1.5 overflow-x-auto pb-1"
          >
            {[
              {to: '/home', label: 'Home', icon: Home},
              {to: '/explore', label: 'Explore', icon: Compass},
              {to: '/my-applications', label: 'Applications', icon: ClipboardCheck},
              {to: '/saved', label: 'Saved', icon: Heart},
              {to: '/profile', label: 'Profile', icon: UserIcon},
            ].map(({to, label, icon: Icon}) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-label text-xs font-semibold whitespace-nowrap backdrop-blur-md border transition-colors ${
                    active
                      ? 'bg-white text-[#07122E] border-white shadow-sm'
                      : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        ) : variant === 'coordinator' ? (
          <nav
            aria-label="Coordinator mobile navigation"
            className="mt-2 flex lg:hidden items-center justify-center gap-1.5 overflow-x-auto pb-1"
          >
            {[
              {to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, active: location.pathname === '/dashboard'},
              {to: '/my-events', label: 'My events', icon: CalendarDays, active: isMyEventsActive},
              {to: '/messages', label: 'Messages', icon: MessageSquare, active: location.pathname === '/messages'},
              {to: '/organisation', label: 'Organisation', icon: Building2, active: location.pathname === '/organisation'},
            ].map(({to, label, icon: Icon, active}) => (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-label text-xs font-semibold whitespace-nowrap backdrop-blur-md border transition-colors ${
                  active
                    ? 'bg-white text-[#07122E] border-white shadow-sm'
                    : 'bg-white/10 text-white border-white/25 hover:bg-white/20'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
