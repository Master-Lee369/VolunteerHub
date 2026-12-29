import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Navbar} from '../components/ui/Navbar';
import {StatusPill} from '../components/ui/StatusPill';
import {SvgFilters} from '../components/layout/SvgFilters';
import {useToast} from '../context/ToastContext';

/**
 * Pixel-faithful React recreation of the attached VolunteerHub Landing page
 * (public/assets/aistudio/code_5e6cb435.html).
 */
export function LandingPage() {
  const {showToast} = useToast();
  const [applied, setApplied] = useState(false);

  const handleOneClickApply = () => {
    setApplied(true);
    showToast('Applied to Versova Beach Clean-Up · Reviewing', 'success');
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-gradient-to-b from-[#07122E] via-[#0B2A6F] to-[#07122E] overflow-x-hidden">
      <SvgFilters />

      {/* Ambient Royal & Sky Blue Glows */}
      <div
        className="pointer-events-none fixed -top-24 right-10 w-[520px] h-[520px] rounded-full bg-[#1D4ED8]/35 blur-3xl z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed -bottom-32 -right-24 w-[520px] h-[520px] rounded-full bg-gradient-to-tr from-[#1D4ED8]/35 to-[#38BDF8]/25 blur-3xl z-0"
        aria-hidden="true"
      />

      {/* NAVBAR: Floating Frosted Grey-Blue Pill */}
      <Navbar variant="public" />

      <main className="relative z-10 flex-1 flex flex-col">
        {/* HERO: Left Text, Right Tall Rounded Photo + Overlapping Chat Bubbles */}
        <section className="relative overflow-hidden bg-[#07122E] px-4 md:px-8 pt-10 pb-20 md:pt-14 md:pb-24">
          <div
            className="pointer-events-none absolute -top-10 right-10 w-[540px] h-[540px] rounded-full bg-gradient-to-br from-[#1D4ED8]/45 to-[#38BDF8]/30 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 flex flex-col items-start gap-6">
              <h1 className="distressed-headline font-display text-6xl sm:text-7xl md:text-[84px] leading-[0.92] uppercase text-white tracking-tight">
                HANDS ARE
                <br />
                NEEDED
              </h1>
              <p className="font-body text-xl md:text-2xl text-white/90 max-w-lg text-pretty">
                Find volunteer events &amp; recruit volunteers
              </p>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/signup?role=volunteer"
                  className="inline-flex items-center justify-center rounded-xl bg-white text-[#07122E] px-7 py-3.5 font-label text-sm font-semibold shadow-[0_12px_28px_-6px_rgba(255,255,255,0.28)] hover:bg-[#EAF4FF] transition-colors"
                >
                  <span>Find events</span>
                </Link>
                <Link
                  to="/signup?role=coordinator"
                  className="inline-flex items-center justify-center rounded-xl bg-[#0B1D4D] text-white border border-white/25 px-7 py-3.5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors"
                >
                  <span>Post an event</span>
                </Link>
              </div>
            </div>

            {/* Right Tall Rounded Photo + Overlapping Animated Chat Bubbles */}
            <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end">
              <div className="relative w-full max-w-[400px] vh-photo-float">
                <div className="rounded-3xl overflow-hidden border border-white/25 shadow-[0_28px_60px_-12px_rgba(29,78,216,0.5)] bg-[#0B1D4D]">
                  <img
                    src="/assets/aistudio/beach_cleanup_hero.jpg"
                    alt="Joyful beach clean-up volunteers laughing together"
                    referrerPolicy="no-referrer"
                    className="w-full h-[460px] object-cover"
                  />
                </div>

                {/* Bubble 1 (PN - Left Overlap) */}
                <div className="vh-chat-bubble-1 absolute bottom-36 -left-4 sm:-left-10 flex items-center gap-2.5 max-w-[295px]">
                  <span className="w-9 h-9 rounded-full bg-[#1D4ED8] text-white border-2 border-white flex items-center justify-center font-label text-xs font-semibold shrink-0 shadow-md">
                    PN
                  </span>
                  <div className="rounded-full bg-white text-[#07122E] px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(7,18,46,0.55)]">
                    <p className="font-body text-sm font-medium text-[#07122E] whitespace-nowrap">
                      what&apos;s happening this weekend???
                    </p>
                  </div>
                </div>

                {/* Typing Indicator 1 (AR - replaced by Bubble 2) */}
                <div
                  className="vh-chat-typing-1 absolute bottom-20 -left-2 sm:-left-8 flex items-center gap-2.5"
                  aria-hidden="true"
                >
                  <span className="w-9 h-9 rounded-full bg-[#0B1D4D] text-white border-2 border-white flex items-center justify-center font-label text-xs font-semibold shrink-0 shadow-md">
                    AR
                  </span>
                  <div className="rounded-full bg-white px-5 py-3 shadow-[0_14px_30px_-8px_rgba(7,18,46,0.55)] flex items-center gap-1.5">
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-[#0B1D4D]/80" />
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-[#0B1D4D]/65" />
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-[#0B1D4D]/50" />
                  </div>
                </div>

                {/* Bubble 2 (AR - Left Overlap) */}
                <div className="vh-chat-bubble-2 absolute bottom-20 -left-2 sm:-left-8 flex items-center gap-2.5 max-w-[295px]">
                  <span className="w-9 h-9 rounded-full bg-[#0B1D4D] text-white border-2 border-white flex items-center justify-center font-label text-xs font-semibold shrink-0 shadow-md">
                    AR
                  </span>
                  <div className="rounded-full bg-white text-[#07122E] px-4 py-2.5 shadow-[0_14px_30px_-8px_rgba(7,18,46,0.55)]">
                    <p className="font-body text-sm font-medium text-[#07122E] whitespace-nowrap">
                      beach clean-up, we need hands!
                    </p>
                  </div>
                </div>

                {/* Typing Indicator 2 (KR - replaced by Bubble 3) */}
                <div
                  className="vh-chat-typing-2 absolute bottom-5 -right-3 sm:-right-6 flex items-center gap-2"
                  aria-hidden="true"
                >
                  <div className="rounded-full bg-[#1D4ED8] border border-[#38BDF8]/50 px-5 py-3 shadow-[0_14px_30px_-6px_rgba(29,78,216,0.65)] flex items-center gap-1.5">
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-white/95" />
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-white/75" />
                    <span className="vh-typing-dot w-2 h-2 rounded-full bg-white/55" />
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#38BDF8] text-[#07122E] border-2 border-white flex items-center justify-center font-label text-xs font-semibold shrink-0 shadow-md">
                    KR
                  </span>
                </div>

                {/* Bubble 3 (KR - Bottom Right) */}
                <div className="vh-chat-bubble-3 absolute bottom-5 -right-3 sm:-right-6 flex items-center gap-2">
                  <div className="rounded-full bg-[#1D4ED8] border border-[#38BDF8]/50 text-white px-4 py-2.5 shadow-[0_14px_30px_-6px_rgba(29,78,216,0.65)]">
                    <p className="font-body text-sm font-medium text-white whitespace-nowrap">
                      count me in! 🙌
                    </p>
                  </div>
                  <span className="w-9 h-9 rounded-full bg-[#38BDF8] text-[#07122E] border-2 border-white flex items-center justify-center font-label text-xs font-semibold shrink-0 shadow-md">
                    KR
                  </span>
                </div>

                {/* Accepted Status Pill (pops in after Bubble 3) */}
                <div className="vh-chat-accepted absolute -bottom-3 right-8 sm:right-6">
                  <StatusPill
                    status="Accepted"
                    className="border border-[#15803D]/25 shadow-[0_10px_24px_-6px_rgba(7,18,46,0.55)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: UPDATES TO YOUR VOLUNTEERS */}
        <section
          id="updates-section"
          className="bg-[#0B2A6F] border-y border-white/15 px-4 md:px-8 py-20"
        >
          <div className="max-w-6xl mx-auto">
            <p className="font-label text-xs uppercase tracking-widest text-[#38BDF8] mb-6 text-center lg:text-left">
              UPDATES TO YOUR VOLUNTEERS
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left: Giant White Headline */}
              <div className="lg:col-span-4 flex flex-col items-start">
                <h2 className="distressed-headline font-display text-5xl md:text-6xl leading-[0.94] uppercase text-white">
                  APPLY.
                  <br />
                  GET UPDATES.
                  <br />
                  SHOW UP.
                </h2>
              </div>

              {/* Centre: Large Pale-Blue Phone Mockup ("My applications") */}
              <div className="lg:col-span-4 flex justify-center">
                <div className="w-full max-w-[310px] rounded-[36px] bg-[#07122E] p-2.5 border-2 border-white/30 shadow-[0_28px_60px_-12px_rgba(7,18,46,0.65)]">
                  <div className="rounded-[28px] bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-4 flex flex-col gap-3">
                    {/* Phone Status Bar & Dynamic Island */}
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#0B1D4D] px-1">
                      <span>9:41</span>
                      <span
                        className="w-20 h-4 rounded-full bg-[#07122E] inline-block"
                        aria-hidden="true"
                      />
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        wifi
                      </span>
                    </div>

                    {/* App Screen Header */}
                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <p className="font-title text-base font-semibold text-[#07122E]">
                          My applications
                        </p>
                        <p className="font-mono text-[11px] text-[#5B6B8C]">
                          3 active · live updates
                        </p>
                      </div>
                      <span className="w-7 h-7 rounded-full bg-[#0B1D4D] text-white flex items-center justify-center">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          add
                        </span>
                      </span>
                    </div>

                    {/* Card 1: Reviewing */}
                    <div className="rounded-2xl bg-white/95 border border-white p-3 shadow-sm flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-xs font-semibold text-[#07122E] truncate">
                          Versova Beach Clean-Up
                        </span>
                        <StatusPill status="Reviewing" />
                      </div>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Sent to 24 applicants · Sun 6:30 AM
                      </p>
                      <div className="flex items-center -space-x-1.5 pt-0.5">
                        <span className="w-6 h-6 rounded-full bg-[#0B1D4D] text-white border border-white text-[10px] flex items-center justify-center">
                          PN
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white border border-white text-[10px] flex items-center justify-center">
                          AR
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#38BDF8] text-[#07122E] border border-white text-[10px] flex items-center justify-center">
                          KR
                        </span>
                        <span className="pl-2.5 font-mono text-[11px] text-[#5B6B8C]">+9</span>
                      </div>
                    </div>

                    {/* Card 2: Shortlisted */}
                    <div className="rounded-2xl bg-white/95 border border-white p-3 shadow-sm flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-xs font-semibold text-[#07122E] truncate">
                          City Marathon 2026
                        </span>
                        <StatusPill status="Shortlisted" />
                      </div>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Hydration &amp; First Aid · Cubbon Park
                      </p>
                      <div className="flex items-center -space-x-1.5 pt-0.5">
                        <span className="w-6 h-6 rounded-full bg-[#6D28D9] text-white border border-white text-[10px] flex items-center justify-center">
                          MK
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#0B1D4D] text-white border border-white text-[10px] flex items-center justify-center">
                          RD
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#15803D] text-white border border-white text-[10px] flex items-center justify-center">
                          DN
                        </span>
                        <span className="pl-2.5 font-mono text-[11px] text-[#5B6B8C]">+12</span>
                      </div>
                    </div>

                    {/* Card 3: Accepted */}
                    <div className="rounded-2xl bg-white/95 border border-white p-3 shadow-sm flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-xs font-semibold text-[#07122E] truncate">
                          Chennai Food Bank
                        </span>
                        <StatusPill status="Accepted" />
                      </div>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Gate B at 7:00 AM · Bring water bottle!
                      </p>
                      <div className="flex items-center -space-x-1.5 pt-0.5">
                        <span className="w-6 h-6 rounded-full bg-[#15803D] text-white border border-white text-[10px] flex items-center justify-center">
                          AM
                        </span>
                        <span className="w-6 h-6 rounded-full bg-[#1D4ED8] text-white border border-white text-[10px] flex items-center justify-center">
                          PN
                        </span>
                        <span className="pl-2.5 font-mono text-[11px] text-[#5B6B8C]">+6</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Short Paragraph + White Pill Button */}
              <div className="lg:col-span-4 flex flex-col items-start gap-5">
                <p className="font-body text-lg text-[#E2ECFF] leading-relaxed">
                  No more chaotic group chats. One message reaches every volunteer, individually.
                </p>
                <Link
                  to="/signup?role=coordinator"
                  className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-6 py-3 font-label text-sm font-semibold shadow-[0_12px_28px_-6px_rgba(255,255,255,0.28)] hover:bg-[#EAF4FF] transition-colors"
                >
                  <span>Create event</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: ONE LINK. EVERYONE'S IN. */}
        <section id="one-link" className="bg-[#07122E] px-4 md:px-8 py-20">
          <div className="max-w-6xl mx-auto flex flex-col gap-12">
            <div className="text-center max-w-2xl mx-auto flex flex-col gap-3">
              <h2 className="distressed-headline font-display text-4xl md:text-6xl uppercase text-white">
                ONE LINK. EVERYONE&apos;S IN.
              </h2>
              <p className="font-body text-lg text-[#9FB0D6]">
                Share one event link. Volunteers apply in one click and stay synced from shortlist to shift day.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {/* Card 1: Light Event Card */}
              <article className="rounded-3xl bg-white text-[#0B1D4D] overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col justify-between">
                <div>
                  <div className="relative h-48 overflow-hidden bg-[#0B2A6F]">
                    <img
                      src="/assets/aistudio/image_1_ebf1ba97.png"
                      alt="City Marathon 2026"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 rounded-full bg-[#07122E]/85 backdrop-blur-sm border border-white/20 px-3 py-1 font-mono text-xs font-medium text-white">
                      SUN · JAN 18
                    </span>
                    <span className="absolute top-3 right-3 rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-1 font-label text-xs font-semibold">
                      96% Match
                    </span>
                  </div>
                  <div className="p-6 flex flex-col gap-2">
                    <span className="font-label text-xs font-medium text-[#1D4ED8]">
                      Bengaluru Runners Club
                    </span>
                    <h3 className="font-title text-lg font-semibold text-[#07122E]">
                      City Marathon 2026
                    </h3>
                    <p className="font-body text-sm text-[#5B6B8C]">
                      Cubbon Park · Hydration &amp; Route Marshals
                    </p>
                  </div>
                </div>
                <div className="px-6 pb-6 flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                  <span className="font-mono text-xs font-medium text-[#15803D]">
                    12 spots left
                  </span>
                  <Link
                    to="/signup?role=volunteer"
                    className="rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                  >
                    Apply
                  </Link>
                </div>
              </article>

              {/* Card 2: Phone Mockup of the Apply Screen */}
              <article className="rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col justify-between gap-4 border border-white/70">
                <div className="flex items-center justify-between">
                  <span className="font-label text-sm font-semibold text-[#07122E]">
                    One-Click Apply
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-[#1D4ED8]">
                    1 TAP
                  </span>
                </div>
                <div className="rounded-2xl bg-white/95 border border-white p-4 flex flex-col gap-3 shadow-sm flex-1 justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-[#0B1D4D] text-white flex items-center justify-center font-label text-xs font-semibold shrink-0">
                      PN
                    </span>
                    <div>
                      <p className="font-label text-sm font-semibold text-[#07122E]">Priya Nair</p>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        First Aid · Waste Sorting
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#EAF4FF] p-3 text-xs text-[#0B1D4D]">
                    &quot;Excited to help clean up Versova beach this Sunday!&quot;
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#0B1D4D]">
                    <span
                      className="material-symbols-outlined text-[16px] text-[#1D4ED8]"
                      aria-hidden="true"
                    >
                      check_box
                    </span>
                    <span>Available Sun 6:30 AM – 10:30 AM</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleOneClickApply}
                    className={`w-full rounded-full py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                      applied
                        ? 'bg-[#DBEAFE] text-[#1D4ED8]'
                        : 'bg-[#0B1D4D] text-white hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {applied ? 'Applied · Reviewing' : 'Submit application'}
                  </button>
                </div>
              </article>

              {/* Card 3: Phone Mockup of the Notifications Screen */}
              <article className="rounded-3xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.5)] flex flex-col justify-between gap-4 border border-white/70">
                <div className="flex items-center justify-between">
                  <span className="font-label text-sm font-semibold text-[#07122E]">
                    Notifications
                  </span>
                  <span
                    className="material-symbols-outlined text-[20px] text-[#1D4ED8]"
                    aria-hidden="true"
                  >
                    notifications_active
                  </span>
                </div>
                <div className="rounded-2xl bg-white/95 border border-white p-3.5 flex flex-col gap-2.5 shadow-sm flex-1">
                  <div className="rounded-xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-3 flex items-start gap-2.5">
                    <span
                      className="w-2 h-2 rounded-full bg-[#1D4ED8] mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-body text-xs font-medium text-[#07122E]">
                        Your application for City Marathon was shortlisted
                      </p>
                      <p className="font-mono text-[11px] text-[#5B6B8C] mt-0.5">2m ago</p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3 flex items-start gap-2.5">
                    <span
                      className="w-2 h-2 rounded-full bg-[#15803D] mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-body text-xs font-medium text-[#07122E]">
                        Green Earth Foundation confirmed your Sunday shift
                      </p>
                      <p className="font-mono text-[11px] text-[#5B6B8C] mt-0.5">1h ago</p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white border border-[#E2E8F0] p-3 flex items-start gap-2.5">
                    <span
                      className="w-2 h-2 rounded-full bg-[#6D28D9] mt-1.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-body text-xs font-medium text-[#07122E]">
                        New high-match drive: Civic Tech Sprint
                      </p>
                      <p className="font-mono text-[11px] text-[#5B6B8C] mt-0.5">Today</p>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 4: BUILD HYPE EARLY */}
        <section className="relative bg-[#0B2A6F] border-y border-white/15 px-4 md:px-8 py-20 overflow-hidden">
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-[#38BDF8]/20 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-6xl mx-auto flex flex-col gap-12">
            <h2 className="distressed-headline font-display text-4xl md:text-6xl uppercase text-white text-center">
              BUILD HYPE EARLY
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left Side Copy */}
              <div className="lg:col-span-4 flex flex-col gap-4 lg:text-right">
                <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6">
                  <h3 className="font-title text-lg font-semibold text-white mb-1.5">
                    Custom volunteer questions
                  </h3>
                  <p className="font-body text-sm text-[#E2ECFF]">
                    Ask about t-shirt size, first-aid certification, or shift preferences right on the apply card.
                  </p>
                </div>
              </div>

              {/* Centre Phone Mockup */}
              <div className="lg:col-span-4 flex justify-center">
                <div className="w-full max-w-[310px] rounded-[36px] bg-[#07122E] p-2.5 border-2 border-white/30 shadow-[0_28px_60px_-12px_rgba(7,18,46,0.65)]">
                  <div className="rounded-[28px] bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5] text-[#0B1D4D] p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="font-title text-sm font-semibold text-[#07122E]">
                        Event Questionnaire
                      </span>
                      <span className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2 py-0.5 font-mono text-[11px]">
                        2 / 2
                      </span>
                    </div>

                    <div className="rounded-2xl bg-white p-3.5 shadow-sm flex flex-col gap-2.5">
                      <p className="font-label text-xs font-semibold text-[#07122E]">
                        Which role fits you best?
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-[#0B1D4D] text-white px-2.5 py-1 font-label text-[11px]">
                          First Aid
                        </span>
                        <span className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] text-[#0B1D4D] px-2.5 py-1 font-label text-[11px]">
                          Hydration
                        </span>
                        <span className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] text-[#0B1D4D] px-2.5 py-1 font-label text-[11px]">
                          Check-in
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white p-3.5 shadow-sm flex flex-col gap-2.5">
                      <p className="font-label text-xs text-[#5B6B8C] uppercase tracking-wider">
                        Recent Activity
                      </p>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#07122E] font-medium">
                          Rohan joined Hydration Crew
                        </span>
                        <span className="font-mono text-[11px] text-[#5B6B8C]">4m</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#07122E] font-medium">
                          Meera confirmed First Aid
                        </span>
                        <span className="font-mono text-[11px] text-[#5B6B8C]">12m</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#07122E] font-medium">18 spots filled of 25</span>
                        <span className="font-mono text-[11px] text-[#15803D]">72%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Side Copy */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-6">
                  <h3 className="font-title text-lg font-semibold text-white mb-1.5">
                    Live crew momentum
                  </h3>
                  <p className="font-body text-sm text-[#E2ECFF]">
                    Volunteers see roles filling up in real time and invite friends to join the same shift.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: SCATTERED TILTED STICKER & PHOTO COLLAGE */}
        <section className="relative bg-[#07122E] px-4 md:px-8 py-24 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(29,78,216,0.28)_0%,transparent_65%)]"
            aria-hidden="true"
          />
          <div className="relative max-w-6xl mx-auto">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 md:gap-7 items-center">
              {/* Top Row */}
              <div className="-rotate-6 rounded-2xl bg-white p-2 shadow-[0_18px_36px_-10px_rgba(7,18,46,0.65)]">
                <img
                  src="/assets/aistudio/beach_cleanup_hero.jpg"
                  alt="Beach clean-up crew"
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover rounded-xl"
                />
                <span className="mt-2 inline-block rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2.5 py-0.5 font-label text-xs font-medium">
                  Versova Clean-Up
                </span>
              </div>

              <div className="rotate-3 translate-y-4 rounded-2xl bg-[#1D4ED8] border border-[#38BDF8]/50 p-4 text-center shadow-[0_18px_36px_-10px_rgba(29,78,216,0.6)]">
                <span className="material-symbols-outlined text-[32px] text-white" aria-hidden="true">
                  workspace_premium
                </span>
                <p className="font-display text-xl uppercase text-white mt-1">100+ HOURS</p>
                <p className="font-mono text-[11px] text-[#E2ECFF]">Verified Badge</p>
              </div>

              <div className="-rotate-3 -translate-y-2 rounded-2xl bg-white p-2 shadow-[0_18px_36px_-10px_rgba(7,18,46,0.65)]">
                <div className="w-full h-32 rounded-xl bg-gradient-to-br from-[#0B2A6F] via-[#1D4ED8] to-[#15803D] flex flex-col items-center justify-center text-white">
                  <span className="material-symbols-outlined text-[34px]" aria-hidden="true">
                    inventory_2
                  </span>
                  <span className="font-mono text-[11px] text-white/90 mt-1">400+ Kits</span>
                </div>
                <span className="mt-2 inline-block rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-0.5 font-label text-xs font-medium">
                  Chennai Food Bank
                </span>
              </div>

              <div className="rotate-6 rounded-2xl bg-white/[0.1] border border-white/25 backdrop-blur-md p-2.5 shadow-lg">
                <img
                  src="/assets/aistudio/image_1_ebf1ba97.png"
                  alt="Marathon volunteers"
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover rounded-xl"
                />
                <span className="mt-2 inline-block rounded-full bg-white text-[#07122E] px-2.5 py-0.5 font-label text-xs font-medium">
                  Route Marshals
                </span>
              </div>

              {/* Bottom Row */}
              <div className="rotate-3 rounded-2xl bg-white/[0.1] border border-white/25 backdrop-blur-md p-2.5 shadow-lg">
                <img
                  src="/assets/aistudio/image_4_c69ed189.png"
                  alt="STEM school fair"
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover rounded-xl"
                />
                <span className="mt-2 inline-block rounded-full bg-[#EDE9FE] text-[#6D28D9] px-2.5 py-0.5 font-label text-xs font-medium">
                  STEM Fair
                </span>
              </div>

              <div className="col-span-2 flex flex-col items-center justify-center text-center py-6 px-4">
                <Link
                  to="/signup?role=volunteer"
                  className="rounded-full bg-white text-[#07122E] px-8 py-4 font-display text-2xl md:text-3xl uppercase tracking-tight shadow-[0_20px_50px_-10px_rgba(56,189,248,0.45)] hover:bg-[#EAF4FF] transition-colors"
                >
                  JOIN THE CREW
                </Link>
                <p className="font-body text-sm text-[#9FB0D6] mt-3">
                  Your weekends will thank you
                </p>
              </div>

              <div className="-rotate-6 rounded-2xl bg-white p-2 shadow-[0_18px_36px_-10px_rgba(7,18,46,0.65)]">
                <div className="w-full h-32 rounded-xl bg-gradient-to-br from-[#07122E] via-[#1D4ED8] to-[#38BDF8] flex flex-col items-center justify-center text-white">
                  <span className="material-symbols-outlined text-[34px]" aria-hidden="true">
                    code
                  </span>
                  <span className="font-mono text-[11px] text-white/90 mt-1">Open Source</span>
                </div>
                <span className="mt-2 inline-block rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2.5 py-0.5 font-label text-xs font-medium">
                  Civic Tech Sprint
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: HORIZONTAL SLIDER OF REVIEW CARDS */}
        <section className="bg-[#0B2A6F] border-y border-white/15 px-4 md:px-8 py-20">
          <div className="max-w-6xl mx-auto flex flex-col gap-10">
            <div className="text-center">
              <h2 className="distressed-headline font-display text-4xl md:text-5xl uppercase text-white">
                COMMUNITY RUNS ON VOLUNTEERHUB
              </h2>
              <p className="font-body text-base text-[#E2ECFF] mt-2">
                Loved by volunteers and coordinators across India
              </p>
            </div>

            <div className="flex gap-5 overflow-x-auto pb-4 snap-x snap-mandatory">
              {/* Navy Card with 5 White Stars */}
              <article className="snap-start shrink-0 w-72 sm:w-80 rounded-3xl bg-[#0B1D4D] border border-white/20 p-7 flex flex-col items-center justify-center text-center gap-4 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.55)]">
                <p className="font-display text-lg uppercase text-white tracking-wide">
                  RATED 5.0 BY VOLUNTEERS
                </p>
                <div className="flex items-center gap-1.5 text-white" aria-label="5.0 stars">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className="material-symbols-outlined material-symbol-fill text-[28px]"
                      aria-hidden="true"
                    >
                      star
                    </span>
                  ))}
                </div>
                <p className="font-display text-sm uppercase text-[#38BDF8]">ON VOLUNTEERHUB</p>
              </article>

              {/* Photo Quote Card 1 (Volunteer) */}
              <article className="snap-start shrink-0 w-72 sm:w-80 relative rounded-3xl overflow-hidden border border-white/25 min-h-[290px] flex flex-col justify-end shadow-lg bg-[#0B1D4D]">
                <img
                  src="/assets/aistudio/beach_cleanup_hero.jpg"
                  alt="Volunteer quote"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="relative z-10 m-3.5 rounded-2xl bg-white/95 backdrop-blur-sm text-[#0B1D4D] p-4 shadow-md">
                  <p className="font-label text-xs font-semibold text-[#07122E] mb-1">
                    The easiest way to show up
                  </p>
                  <p className="font-body text-xs text-[#5B6B8C] mb-2">
                    &quot;Found three weekend drives in Mumbai in under two minutes.&quot;
                  </p>
                  <span className="font-label text-xs font-semibold text-[#1D4ED8]">
                    Ananya Rao · Volunteer
                  </span>
                </div>
              </article>

              {/* Bright Blue Stat Card */}
              <article className="snap-start shrink-0 w-72 sm:w-80 rounded-3xl bg-gradient-to-br from-[#0B2A6F] via-[#1D4ED8] to-[#1E40AF] p-7 flex flex-col justify-between text-white shadow-lg border border-white/25">
                <p className="font-display text-6xl uppercase tracking-tight text-white">18K+</p>
                <div>
                  <p className="font-display text-xl uppercase text-white">VOLUNTEER HOURS</p>
                  <p className="font-body text-sm text-white/90 mt-1">
                    Logged across 240+ verified NGO drives
                  </p>
                </div>
              </article>

              {/* Photo Quote Card 2 (Coordinator) */}
              <article className="snap-start shrink-0 w-72 sm:w-80 relative rounded-3xl overflow-hidden border border-white/25 min-h-[290px] flex flex-col justify-end shadow-lg bg-gradient-to-br from-[#0B2A6F] via-[#1D4ED8] to-[#15803D]">
                <img
                  src="/assets/aistudio/image_4_c69ed189.png"
                  alt="Coordinator quote"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="relative z-10 m-3.5 rounded-2xl bg-white/95 backdrop-blur-sm text-[#0B1D4D] p-4 shadow-md">
                  <p className="font-label text-xs font-semibold text-[#07122E] mb-1">
                    Zero spreadsheet chaos
                  </p>
                  <p className="font-body text-xs text-[#5B6B8C] mb-2">
                    &quot;Shortlisting 40+ food bank applicants takes five minutes now.&quot;
                  </p>
                  <span className="font-label text-xs font-semibold text-[#15803D]">
                    Chennai Food Bank · Coordinator
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 7: CLOSING CTA IN BRIGHT-BLUE GLOWING BAND */}
        <section className="bg-gradient-to-r from-[#1D4ED8] to-[#38BDF8] px-4 md:px-8 py-20">
          <div className="max-w-4xl mx-auto text-center flex flex-col items-center gap-6">
            <h2 className="distressed-headline font-display text-5xl md:text-6xl uppercase text-white">
              READY TO SHOW UP?
            </h2>
            <p className="font-body text-lg text-white/95 max-w-xl">
              Create your volunteer profile or publish your next community drive in under a minute.
            </p>
            <Link
              to="/signup"
              className="inline-flex items-center justify-center rounded-full bg-white text-[#07122E] px-10 py-4 font-display text-2xl uppercase tracking-tight shadow-[0_18px_40px_-10px_rgba(7,18,46,0.45)] hover:bg-[#EAF4FF] transition-colors"
            >
              Get started →
            </Link>
          </div>
        </section>
      </main>

      {/* NAVY FOOTER */}
      <footer className="relative z-10 bg-[#07122E] border-t border-white/15 px-4 md:px-8 py-10">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#1D4ED8] text-white">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                volunteer_activism
              </span>
            </span>
            <span className="font-display text-lg uppercase tracking-tight text-white">
              VolunteerHub
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#one-link" className="font-label text-xs text-[#9FB0D6] hover:text-white">
              Events
            </a>
            <Link
              to="/signup?role=volunteer"
              className="font-label text-xs text-[#9FB0D6] hover:text-white"
            >
              Explore
            </Link>
            <a
              href="#updates-section"
              className="font-label text-xs text-[#9FB0D6] hover:text-white"
            >
              Products
            </a>
            <Link
              to="/signup?role=coordinator"
              className="font-label text-xs text-[#9FB0D6] hover:text-white"
            >
              For Organisers
            </Link>
            <Link to="/login" className="font-label text-xs text-[#9FB0D6] hover:text-white">
              Log in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
