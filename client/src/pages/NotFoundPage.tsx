import {Link} from 'react-router-dom';
import {Compass, Home} from 'lucide-react';
import {Navbar} from '../components/ui/Navbar';
import {SvgFilters} from '../components/layout/SvgFilters';
import {useAuth} from '../context/AuthContext';

/**
 * Branded 404 fallback page matching VolunteerHub's Royal Blue & Glass theme.
 */
export function NotFoundPage() {
  const {user, isAuthenticated} = useAuth();
  const navVariant = isAuthenticated && user ? user.role : 'public';
  const homePath =
    navVariant === 'volunteer'
      ? '/home'
      : navVariant === 'coordinator'
        ? '/dashboard'
        : '/';

  return (
    <div className="relative min-h-screen flex flex-col bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] text-white overflow-x-hidden">
      <SvgFilters />
      <div
        className="pointer-events-none fixed -top-24 right-10 w-[460px] h-[460px] rounded-full bg-[#1D4ED8]/35 blur-3xl z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 -left-24 w-[440px] h-[440px] rounded-full bg-gradient-to-tr from-[#1D4ED8]/25 to-[#38BDF8]/25 blur-3xl z-0"
        aria-hidden="true"
      />

      <Navbar variant={navVariant} />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 md:px-8 py-16">
        <div className="w-full max-w-lg rounded-3xl bg-white text-[#0B1D4D] p-8 sm:p-10 shadow-[0_24px_56px_-12px_rgba(7,18,46,0.6)] border border-white/80 text-center flex flex-col items-center gap-4">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#1D4ED8] bg-[#EAF4FF] border border-[#BFDBFE] rounded-full px-3.5 py-1">
            404 · Not Found
          </span>
          <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-tight text-[#07122E]">
            Page not found
          </h1>
          <p className="font-body text-sm sm:text-base text-[#475569] leading-relaxed max-w-md">
            The page you are looking for does not exist or may have moved. Head back to continue exploring VolunteerHub.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full pt-2">
            <Link
              to={homePath}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>{navVariant === 'public' ? 'Back to home' : 'Go to dashboard'}</span>
            </Link>
            {navVariant === 'volunteer' ? (
              <Link
                to="/explore"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#C9D6EA] bg-[#EAF4FF]/60 text-[#07122E] px-6 py-2.5 font-label text-sm font-semibold hover:bg-[#DBEAFE] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Explore events</span>
              </Link>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
