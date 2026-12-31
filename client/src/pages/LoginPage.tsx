import {useEffect, useState, type FormEvent} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {Navbar} from '../components/ui/Navbar';
import {Button} from '../components/ui/Button';
import {SvgFilters} from '../components/layout/SvgFilters';
import {SESSION_MESSAGE_KEY, useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import type {VolunteerProfile} from '../types';

/**
 * Login page using VolunteerHub Royal Blue & Glass design tokens.
 * Redirects volunteers with no skills to /onboarding, otherwise /home.
 * Redirects coordinators to /dashboard.
 */
export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {login} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const stateMessage = (location.state as {sessionMessage?: string} | null)?.sessionMessage;
    let storedMessage: string | null = null;
    try {
      storedMessage = window.sessionStorage.getItem(SESSION_MESSAGE_KEY);
      if (storedMessage) {
        window.sessionStorage.removeItem(SESSION_MESSAGE_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
    const msg = stateMessage || storedMessage;
    if (msg) {
      setError(msg);
    }
  }, [location.state]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);

    try {
      const {user, token} = await login(trimmedEmail, password);
      showToast(`Signed in as ${user.name}`, 'success');

      if (user.role === 'coordinator') {
        navigate('/dashboard', {replace: true});
        return;
      }

      try {
        const res = await apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token});
        if (!res.profile.skills || res.profile.skills.length === 0) {
          navigate('/onboarding', {replace: true});
          return;
        }
      } catch {
        // Fall back to /home if profile check fails transiently
      }

      navigate('/home', {replace: true});
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not log in. Please check your credentials and try again.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] overflow-x-hidden">
      <SvgFilters />
      <div
        className="pointer-events-none fixed -top-24 right-10 w-[520px] h-[520px] rounded-full bg-[#1D4ED8]/35 blur-3xl z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 -left-24 w-[480px] h-[480px] rounded-full bg-gradient-to-tr from-[#1D4ED8]/30 to-[#38BDF8]/25 blur-3xl z-0"
        aria-hidden="true"
      />

      <Navbar variant="public" />

      <main className="relative z-10 flex-1 flex items-center justify-center px-4 md:px-8 py-12">
        <div className="w-full max-w-md flex flex-col gap-7">
          <div className="text-center flex flex-col items-center gap-2">
            <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight">
              WELCOME BACK
            </h1>
            <p className="font-body text-base text-[#E2ECFF]">
              Log in to manage your shifts or recruit your crew.
            </p>
          </div>

          <div className="rounded-3xl bg-white text-[#0B1D4D] p-7 sm:p-8 shadow-[0_24px_56px_-12px_rgba(7,18,46,0.6)] border border-white/80">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="font-label text-xs font-semibold text-[#07122E]">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#C9D6EA] bg-[#EAF4FF]/40 px-4 py-3 font-body text-sm text-[#07122E] placeholder:text-[#5B6B8C]/70 focus:outline-none focus:ring-2 focus:ring-[#3B82F6] focus:border-[#3B82F6]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className="font-label text-xs font-semibold text-[#07122E]">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#C9D6EA] bg-[#EAF4FF]/40 px-4 py-3 font-body text-sm text-[#07122E] placeholder:text-[#5B6B8C]/70 focus:outline-none focus:ring-2 focus:ring-[#3B82F6] focus:border-[#3B82F6]"
                />
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] px-4 py-3 font-body text-xs font-medium text-[#B91C1C]"
                >
                  {error}
                </div>
              ) : null}

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  fullWidth
                  disabled={submitting}
                >
                  {submitting ? 'Logging in...' : 'Log in'}
                </Button>
              </div>
            </form>
          </div>

          <p className="text-center font-body text-sm text-[#9FB0D6]">
            New to VolunteerHub?{' '}
            <Link to="/signup" className="font-semibold text-[#38BDF8] hover:text-white transition-colors">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
