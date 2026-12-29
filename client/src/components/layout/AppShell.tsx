import type {ReactNode} from 'react';
import {Navbar} from '../ui/Navbar';
import {SvgFilters} from './SvgFilters';

interface AppShellProps {
  role: 'volunteer' | 'coordinator';
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * Shared signed-in application shell with VolunteerHub royal-blue gradient backdrop,
 * ambient glows, and role-specific floating frosted pill navbar.
 */
export function AppShell({role, maxWidthClass = 'max-w-6xl', children}: AppShellProps) {
  return (
    <div className="relative min-h-screen flex flex-col bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] overflow-x-hidden">
      <SvgFilters />
      <div
        className="pointer-events-none fixed -top-24 right-10 w-[520px] h-[520px] rounded-full bg-[#1D4ED8]/35 blur-3xl z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 -right-24 w-[520px] h-[520px] rounded-full bg-gradient-to-tr from-[#1D4ED8]/35 to-[#38BDF8]/25 blur-3xl z-0"
        aria-hidden="true"
      />

      <Navbar variant={role} />

      <main className="relative z-10 flex-1 px-4 md:px-8 py-10">
        <div className={`${maxWidthClass} mx-auto`}>{children}</div>
      </main>
    </div>
  );
}
