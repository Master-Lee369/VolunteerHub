import {useState, type FormEvent} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {ArrowLeft, ArrowRight, HeartHandshake, Megaphone} from 'lucide-react';
import {Navbar} from '../components/ui/Navbar';
import {Button} from '../components/ui/Button';
import {SvgFilters} from '../components/layout/SvgFilters';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {ApiError} from '../lib/api';
import type {UserRole} from '../types';

/**
 * Two-step Sign up page using VolunteerHub Royal Blue & Glass design tokens:
 * Step 1: Choose role (Volunteer vs Event Coordinator)
 * Step 2: Account creation form
 */
export function SignupPage() {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get('role');
  const initialRole: UserRole | null =
    initialRoleParam === 'volunteer' || initialRoleParam === 'coordinator'
      ? initialRoleParam
      : null;

  const [role, setRole] = useState<UserRole | null>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organisationName, setOrganisationName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {register} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!role) return;
    setError('');
    setSubmitting(true);

    try {
      const {user} = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        organisationName: role === 'coordinator' ? organisationName.trim() || undefined : undefined,
      });
      showToast(`Welcome to VolunteerHub, ${user.name}!`, 'success');
      navigate(user.role === 'coordinator' ? '/dashboard' : '/onboarding', {replace: true});
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not create your account. Please try again.';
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
        <div className="w-full max-w-3xl flex flex-col gap-8">
          <div className="text-center flex flex-col items-center gap-3">
            <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight">
              {role ? `JOIN AS A ${role}` : 'CHOOSE YOUR ROLE'}
            </h1>
            <p className="font-body text-base text-[#E2ECFF] max-w-xl">
              {role
                ? 'Create your VolunteerHub account to get started in under a minute.'
                : 'Tell us how you plan to show up so we can tailor your workspace.'}
            </p>
          </div>

          {!role ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Volunteer Role Card */}
              <button
                type="button"
                onClick={() => setRole('volunteer')}
                className="group text-left rounded-3xl bg-white text-[#0B1D4D] p-7 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.55)] border border-white/80 hover:border-[#38BDF8] transition-all flex flex-col gap-5 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                  <HeartHandshake className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-2">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-[#07122E]">
                    I&apos;m a Volunteer
                  </h2>
                  <p className="font-body text-sm text-[#5B6B8C]">
                    Discover drives matched to your skills, save favourites, apply in one click, and track live status updates.
                  </p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1.5 font-label text-sm font-semibold text-[#1D4ED8] group-hover:translate-x-1 transition-transform">
                  <span>Continue as Volunteer</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>

              {/* Coordinator Role Card */}
              <button
                type="button"
                onClick={() => setRole('coordinator')}
                className="group text-left rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-7 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.55)] border border-white/80 hover:border-[#38BDF8] transition-all flex flex-col gap-5 cursor-pointer"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#0B1D4D] text-white flex items-center justify-center">
                  <Megaphone className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-2">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-[#07122E]">
                    I&apos;m a Coordinator
                  </h2>
                  <p className="font-body text-sm text-[#0B1D4D]/80">
                    Publish community events, manage volunteer roles, shortlist applicants, and keep crews informed.
                  </p>
                </div>
                <span className="mt-auto inline-flex items-center gap-1.5 font-label text-sm font-semibold text-[#0B1D4D] group-hover:translate-x-1 transition-transform">
                  <span>Continue as Coordinator</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>
            </div>
          ) : (
            <div className="max-w-lg w-full mx-auto rounded-3xl bg-white text-[#0B1D4D] p-7 sm:p-8 shadow-[0_24px_56px_-12px_rgba(7,18,46,0.6)] border border-white/80">
              <div className="flex items-center justify-between gap-4 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setRole(null);
                    setError('');
                  }}
                  className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#5B6B8C] hover:text-[#07122E] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Change role</span>
                </button>
                <span
                  className={`rounded-full px-3 py-1 font-label text-xs font-semibold uppercase tracking-wide ${
                    role === 'coordinator'
                      ? 'bg-[#EDE9FE] text-[#6D28D9]'
                      : 'bg-[#DBEAFE] text-[#1D4ED8]'
                  }`}
                >
                  {role}
                </span>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="signup-name" className="font-label text-xs font-semibold text-[#07122E]">
                    Full name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full rounded-xl border border-[#C9D6EA] bg-[#EAF4FF]/40 px-4 py-3 font-body text-sm text-[#07122E] placeholder:text-[#5B6B8C]/70 focus:outline-none focus:ring-2 focus:ring-[#3B82F6] focus:border-[#3B82F6]"
                  />
                </div>

                {role === 'coordinator' ? (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="signup-org" className="font-label text-xs font-semibold text-[#07122E]">
                      Organisation name <span className="font-normal text-[#5B6B8C]">(optional)</span>
                    </label>
                    <input
                      id="signup-org"
                      type="text"
                      maxLength={140}
                      value={organisationName}
                      onChange={(e) => setOrganisationName(e.target.value)}
                      placeholder="Bengaluru Runners Club"
                      className="w-full rounded-xl border border-[#C9D6EA] bg-[#EAF4FF]/40 px-4 py-3 font-body text-sm text-[#07122E] placeholder:text-[#5B6B8C]/70 focus:outline-none focus:ring-2 focus:ring-[#3B82F6] focus:border-[#3B82F6]"
                    />
                  </div>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="signup-email" className="font-label text-xs font-semibold text-[#07122E]">
                    Email address
                  </label>
                  <input
                    id="signup-email"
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
                  <label htmlFor="signup-password" className="font-label text-xs font-semibold text-[#07122E]">
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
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
                    {submitting ? 'Creating account...' : 'Create account'}
                  </Button>
                </div>
              </form>
            </div>
          )}

          <p className="text-center font-body text-sm text-[#9FB0D6]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#38BDF8] hover:text-white transition-colors">
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
