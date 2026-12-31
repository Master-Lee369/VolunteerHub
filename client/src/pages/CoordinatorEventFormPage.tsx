import {useEffect, useMemo, useState, type KeyboardEvent} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {EventCard} from '../components/ui/EventCard';
import {ChooseImageModal} from '../components/coordinator/ChooseImageModal';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {formatEventDateBadge, toIsoDateInput} from '../lib/events';
import {formatDataUrlSizeKb} from '../lib/imageResize';
import {
  INDIAN_CITIES,
  matchIndianCity,
  resolveOffsetCityCoordinates,
} from '../lib/indianCities';
import type {
  CoordinatorEvent,
  CoordinatorEventMutationResponse,
  CoordinatorEventRole,
  CoordinatorEventsResponse,
  EventCardData,
  EventScheduleItem,
  MetaOptions,
} from '../types';

const EVENT_CATEGORIES = [
  'Environment',
  'Food drive',
  'Health camp',
  'Education',
  'Sports',
  'Community',
  'Tech',
  'Festival',
  'Volunteering',
] as const;

const DEFAULT_SKILL_SUGGESTIONS = [
  'First aid',
  'Crowd management',
  'Teaching',
  'Photography',
  'Logistics',
  'Waste sorting',
  'Cooking',
  'Event coordination',
  'Public speaking',
  'Registration desk',
];

const STEPS = [
  {id: 1, title: 'Basics', subtitle: 'Title, cover & story'},
  {id: 2, title: 'Date & location', subtitle: 'Schedule & venue'},
  {id: 3, title: 'Requirements', subtitle: 'Volunteers, roles & skills'},
  {id: 4, title: 'Details', subtitle: 'Agenda, perks & questions'},
  {id: 5, title: 'Review & publish', subtitle: 'Check & go live'},
] as const;

interface WizardFormState {
  title: string;
  category: string;
  coverImage: string;
  coverLabel: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  isOnline: boolean;
  location: string;
  latitude: number | null;
  longitude: number | null;
  onlineLink: string;
  volunteersNeeded: string;
  roles: CoordinatorEventRole[];
  skills: string[];
  requirements: string;
  schedule: EventScheduleItem[];
  perks: string;
  whatToBring: string;
  deadline: string;
  applicantQuestion: string;
}

function getInitialFormState(): WizardFormState {
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 14);
  return {
    title: '',
    category: 'Environment',
    coverImage: '/assets/events/beach-cleanup.jpg',
    coverLabel: 'Coastal Clean-Up',
    description: '',
    date: toIsoDateInput(defaultDate),
    startTime: '08:00 AM',
    endTime: '12:00 PM',
    isOnline: false,
    location: '',
    latitude: null,
    longitude: null,
    onlineLink: '',
    volunteersNeeded: '20',
    roles: [{name: 'Volunteer Crew', count: 20, responsibilities: 'On-site event support and check-in.'}],
    skills: [],
    requirements: '',
    schedule: [{time: '08:00 AM', activity: 'Check-in & briefing'}],
    perks: '',
    whatToBring: '',
    deadline: '',
    applicantQuestion: '',
  };
}

function dateValueToInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return toIsoDateInput(d);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getCategoryGradient(category: string): string {
  const key = category.toLowerCase();
  if (key.includes('env') || key.includes('clean')) {
    return 'linear-gradient(135deg, #064E3B 0%, #0D9488 55%, #5EEAD4 100%)';
  }
  if (key.includes('food')) {
    return 'linear-gradient(135deg, #7C2D12 0%, #EA580C 55%, #FCD34D 100%)';
  }
  if (key.includes('sport') || key.includes('marathon')) {
    return 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 55%, #7DD3FC 100%)';
  }
  if (key.includes('edu') || key.includes('stem')) {
    return 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #818CF8 100%)';
  }
  if (key.includes('health')) {
    return 'linear-gradient(135deg, #881337 0%, #E11D48 55%, #FDA4AF 100%)';
  }
  return 'linear-gradient(135deg, #07122E 0%, #1D4ED8 55%, #38BDF8 100%)';
}

function validateStep(step: number, form: WizardFormState): Record<string, string> {
  const errs: Record<string, string> = {};

  if (step === 1) {
    if (form.title.trim().length < 2) {
      errs.title = 'Enter an event title (at least 2 characters).';
    } else if (form.title.trim().length > 160) {
      errs.title = 'Event title must be 160 characters or fewer.';
    }
    if (!form.category.trim()) {
      errs.category = 'Choose an event category.';
    }
    if (form.description.trim().length < 10) {
      errs.description = 'Add a short description (at least 10 characters).';
    }
  }

  if (step === 2) {
    if (!form.date) {
      errs.date = 'Choose an event date.';
    }
    if (!form.startTime.trim()) {
      errs.startTime = 'Enter a start time (e.g. 08:00 AM).';
    }
    if (!form.endTime.trim()) {
      errs.endTime = 'Enter an end time (e.g. 12:00 PM).';
    }
    if (form.isOnline) {
      if (!form.onlineLink.trim()) {
        errs.onlineLink = 'Enter a meeting link for this online event.';
      } else if (!isValidHttpUrl(form.onlineLink.trim())) {
        errs.onlineLink = 'Online link must start with https:// or http://.';
      }
    } else if (!form.location.trim()) {
      errs.location = 'Enter the venue or neighbourhood.';
    }
  }

  if (step === 3) {
    const needed = Number(form.volunteersNeeded);
    if (!Number.isInteger(needed) || needed < 1 || needed > 5000) {
      errs.volunteersNeeded = 'Enter a whole number between 1 and 5000.';
    }
    for (let i = 0; i < form.roles.length; i++) {
      const r = form.roles[i];
      const hasContent = r.name.trim() || r.responsibilities.trim();
      if (hasContent && !r.name.trim()) {
        errs[`role_${i}`] = 'Role name is required.';
      }
      if (r.name.trim() && (!Number.isInteger(Number(r.count)) || Number(r.count) < 1)) {
        errs[`role_${i}`] = 'Role count must be at least 1.';
      }
    }
  }

  if (step === 4) {
    for (let i = 0; i < form.schedule.length; i++) {
      const row = form.schedule[i];
      const hasTime = row.time.trim().length > 0;
      const hasAct = row.activity.trim().length > 0;
      if (hasTime !== hasAct) {
        errs[`schedule_${i}`] = 'Provide both a time and activity, or remove this row.';
      }
    }
    if (form.applicantQuestion.trim().length > 500) {
      errs.applicantQuestion = 'Applicant question must be 500 characters or fewer.';
    }
  }

  return errs;
}

const inputBaseClass =
  'w-full rounded-xl bg-[#F8FBFF] border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/75 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 transition-colors';

const labelBaseClass = 'font-label text-xs font-semibold text-[#0B1D4D] block mb-1.5';

/**
 * 5-step Event Create & Edit Wizard (/my-events/new & /my-events/:id/edit)
 * with left step rail, per-step validation, ChooseImageModal, and live EventCard preview.
 */
export function CoordinatorEventFormPage() {
  const {id} = useParams<{id: string}>();
  const isEditMode = Boolean(id);
  const {user, token} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [maxReachedStep, setMaxReachedStep] = useState(isEditMode ? 5 : 1);
  const [form, setForm] = useState<WizardFormState>(() => getInitialFormState());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');

  const [existingEvent, setExistingEvent] = useState<CoordinatorEvent | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(isEditMode);
  const [notFoundError, setNotFoundError] = useState('');

  const [savingMode, setSavingMode] = useState<'draft' | 'published' | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);

  const [skillSuggestions, setSkillSuggestions] = useState<string[]>(DEFAULT_SKILL_SUGGESTIONS);
  const [customSkillInput, setCustomSkillInput] = useState('');

  // Load skill suggestions from meta options
  useEffect(() => {
    let active = true;
    apiRequest<MetaOptions>('/api/meta/options')
      .then((res) => {
        if (active && Array.isArray(res.skills) && res.skills.length > 0) {
          setSkillSuggestions(res.skills);
        }
      })
      .catch(() => {
        // Keep built-in fallback suggestions silently
      });
    return () => {
      active = false;
    };
  }, []);

  // Load existing event when editing
  useEffect(() => {
    if (!isEditMode || !id || !token) return;
    let active = true;
    setLoadingEvent(true);
    setNotFoundError('');

    apiRequest<CoordinatorEventsResponse>('/api/coordinator/events', {token})
      .then((res) => {
        if (!active) return;
        const found = res.items.find((ev) => ev.id === id);
        if (!found) {
          setNotFoundError('Event not found or you do not have access to edit it.');
          return;
        }
        setExistingEvent(found);
        setForm({
          title: found.title || '',
          category: found.category || 'Environment',
          coverImage: found.coverImage || '',
          coverLabel: found.coverImage?.startsWith('data:')
            ? `Uploaded (${formatDataUrlSizeKb(found.coverImage)})`
            : found.coverImage
              ? 'Current cover'
              : '',
          description: found.description || '',
          date: dateValueToInput(found.date),
          startTime: found.startTime || '08:00 AM',
          endTime: found.endTime || '12:00 PM',
          isOnline: Boolean(found.isOnline),
          location: found.location || '',
          latitude:
            typeof found.latitude === 'number' && Number.isFinite(found.latitude)
              ? found.latitude
              : null,
          longitude:
            typeof found.longitude === 'number' && Number.isFinite(found.longitude)
              ? found.longitude
              : null,
          onlineLink: found.onlineLink || '',
          volunteersNeeded: String(found.volunteersNeeded || 1),
          roles:
            found.roles && found.roles.length > 0
              ? found.roles.map((r) => ({
                  name: r.name,
                  count: r.count,
                  responsibilities: r.responsibilities || '',
                }))
              : [],
          skills: found.skills ? [...found.skills] : [],
          requirements: found.requirements || '',
          schedule:
            found.schedule && found.schedule.length > 0
              ? found.schedule.map((s) => ({time: s.time, activity: s.activity}))
              : [],
          perks: found.perks || '',
          whatToBring: found.whatToBring || '',
          deadline: dateValueToInput(found.deadline),
          applicantQuestion: found.applicantQuestion || '',
        });
        setMaxReachedStep(5);
      })
      .catch((err) => {
        if (!active) return;
        setNotFoundError(
          err instanceof Error ? err.message : 'Could not load this event.',
        );
      })
      .finally(() => {
        if (active) setLoadingEvent(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditMode, token]);

  const updateField = <K extends keyof WizardFormState>(
    key: K,
    value: WizardFormState[K],
  ) => {
    setForm((prev) => ({...prev, [key]: value}));
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = {...prev};
        delete next[key as string];
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const handleLocationChange = (value: string) => {
    const resolved = resolveOffsetCityCoordinates(value);
    setForm((prev) => ({
      ...prev,
      location: value,
      latitude: resolved ? resolved.latitude : null,
      longitude: resolved ? resolved.longitude : null,
    }));
    if (errors.location) {
      setErrors((prev) => {
        const next = {...prev};
        delete next.location;
        return next;
      });
    }
    if (submitError) setSubmitError('');
  };

  const handleNext = () => {
    const stepErrors = validateStep(step, form);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      showToast('Please fix the highlighted fields before continuing.', 'error');
      return;
    }
    setErrors({});
    const nextStep = Math.min(5, step + 1);
    setStep(nextStep);
    setMaxReachedStep((prev) => Math.max(prev, nextStep));
  };

  const handleBack = () => {
    setErrors({});
    setStep((prev) => Math.max(1, prev - 1));
  };

  const goToStep = (targetStep: number) => {
    if (targetStep === step) return;
    if (targetStep < step || targetStep <= maxReachedStep || isEditMode) {
      if (targetStep > step) {
        for (let s = 1; s < targetStep; s++) {
          const stepErrs = validateStep(s, form);
          if (Object.keys(stepErrs).length > 0) {
            setStep(s);
            setErrors(stepErrs);
            showToast('Complete the earlier step first.', 'error');
            return;
          }
        }
      }
      setErrors({});
      setStep(targetStep);
    }
  };

  const toggleSkill = (skill: string) => {
    setForm((prev) => {
      const exists = prev.skills.includes(skill);
      return {
        ...prev,
        skills: exists
          ? prev.skills.filter((s) => s !== skill)
          : prev.skills.length < 30
            ? [...prev.skills, skill]
            : prev.skills,
      };
    });
  };

  const handleAddCustomSkill = () => {
    const trimmed = customSkillInput.trim();
    if (!trimmed) return;
    if (!form.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setForm((prev) => ({
        ...prev,
        skills: [...prev.skills, trimmed].slice(0, 30),
      }));
    }
    setCustomSkillInput('');
  };

  const handleSkillKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomSkill();
    }
  };

  const addRole = () => {
    setForm((prev) => ({
      ...prev,
      roles: [...prev.roles, {name: '', count: 5, responsibilities: ''}],
    }));
  };

  const updateRole = (index: number, patch: Partial<CoordinatorEventRole>) => {
    setForm((prev) => ({
      ...prev,
      roles: prev.roles.map((r, i) => (i === index ? {...r, ...patch} : r)),
    }));
    if (errors[`role_${index}`]) {
      setErrors((prev) => {
        const next = {...prev};
        delete next[`role_${index}`];
        return next;
      });
    }
  };

  const removeRole = (index: number) => {
    setForm((prev) => ({
      ...prev,
      roles: prev.roles.filter((_, i) => i !== index),
    }));
  };

  const addScheduleRow = () => {
    setForm((prev) => ({
      ...prev,
      schedule: [...prev.schedule, {time: '', activity: ''}],
    }));
  };

  const updateScheduleRow = (index: number, patch: Partial<EventScheduleItem>) => {
    setForm((prev) => ({
      ...prev,
      schedule: prev.schedule.map((row, i) => (i === index ? {...row, ...patch} : row)),
    }));
    if (errors[`schedule_${index}`]) {
      setErrors((prev) => {
        const next = {...prev};
        delete next[`schedule_${index}`];
        return next;
      });
    }
  };

  const removeScheduleRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      schedule: prev.schedule.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (targetStatus: 'draft' | 'published') => {
    if (!token) return;
    // Validate all steps 1–4 before submitting
    for (let s = 1; s <= 4; s++) {
      const stepErrs = validateStep(s, form);
      if (Object.keys(stepErrs).length > 0) {
        setStep(s);
        setErrors(stepErrs);
        showToast('Please complete all required fields before saving.', 'error');
        return;
      }
    }

    setSavingMode(targetStatus);
    setSubmitError('');

    const cleanRoles = form.roles
      .filter((r) => r.name.trim().length > 0)
      .map((r) => ({
        name: r.name.trim(),
        count: Math.max(1, Number(r.count) || 1),
        responsibilities: r.responsibilities.trim(),
      }));

    const cleanSchedule = form.schedule
      .filter((s) => s.time.trim() && s.activity.trim())
      .map((s) => ({
        time: s.time.trim(),
        activity: s.activity.trim(),
      }));

    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      coverImage: form.coverImage.trim(),
      date: new Date(`${form.date}T00:00:00`).toISOString(),
      startTime: form.startTime.trim(),
      endTime: form.endTime.trim(),
      isOnline: form.isOnline,
      location: form.isOnline ? 'Online' : form.location.trim(),
      onlineLink: form.isOnline ? form.onlineLink.trim() : '',
      volunteersNeeded: Number(form.volunteersNeeded),
      roles: cleanRoles,
      skills: form.skills,
      requirements: form.requirements.trim(),
      responsibilities: cleanRoles
        .map((r) => r.responsibilities)
        .filter(Boolean)
        .slice(0, 40),
      schedule: cleanSchedule,
      perks: form.perks.trim(),
      whatToBring: form.whatToBring.trim(),
      applicantQuestion: form.applicantQuestion.trim(),
      status: targetStatus,
    };

    if (form.deadline) {
      payload.deadline = new Date(`${form.deadline}T00:00:00`).toISOString();
    }

    if (!form.isOnline) {
      if (
        typeof form.latitude === 'number' &&
        Number.isFinite(form.latitude) &&
        typeof form.longitude === 'number' &&
        Number.isFinite(form.longitude)
      ) {
        payload.latitude = form.latitude;
        payload.longitude = form.longitude;
      } else {
        const fallback = resolveOffsetCityCoordinates(form.location);
        if (fallback) {
          payload.latitude = fallback.latitude;
          payload.longitude = fallback.longitude;
        }
      }
    }

    try {
      const path = isEditMode
        ? `/api/coordinator/events/${encodeURIComponent(id!)}`
        : '/api/coordinator/events';
      const method = isEditMode ? 'PUT' : 'POST';

      const res = await apiRequest<CoordinatorEventMutationResponse>(path, {
        method,
        token,
        body: payload,
      });

      showToast(
        targetStatus === 'published'
          ? isEditMode
            ? 'Event updated and published.'
            : 'Event published!'
          : isEditMode
            ? 'Draft changes saved.'
            : 'Event saved as draft.',
        'success',
      );
      navigate('/my-events', {replace: false, state: {savedEventId: res.event.id}});
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not save event. Please try again.';
      setSubmitError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingMode(null);
    }
  };

  const previewCardData: EventCardData = useMemo(
    () => ({
      id: existingEvent?.id || 'preview',
      title: form.title.trim() || 'Your event title',
      organisation: user?.organisationName || user?.name || 'Your Organisation',
      dateLabel: form.date
        ? formatEventDateBadge(`${form.date}T12:00:00`)
        : 'UPCOMING',
      location: form.isOnline ? 'Online' : form.location.trim() || 'City, Venue',
      subtitle: `${user?.organisationName || 'Your Organisation'} · ${
        form.isOnline ? 'Online' : form.location.trim() || 'City, Venue'
      }`,
      category: form.category || 'Community',
      spotsLeft: Math.max(0, Number(form.volunteersNeeded) || 0),
      coverImage: form.coverImage || '',
      coverFallbackGradient: getCategoryGradient(form.category),
      coverImageExists: Boolean(form.coverImage),
      skills: form.skills.slice(0, 2),
      deadline: form.deadline ? `${form.deadline}T23:59:59` : null,
      hasApplied: false,
      applicationStatus: null,
    }),
    [existingEvent?.id, form, user?.name, user?.organisationName],
  );

  if (loadingEvent) {
    return (
      <AppShell role="coordinator" maxWidthClass="max-w-7xl">
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-white">
          <Loader2 className="w-7 h-7 animate-spin text-[#38BDF8]" aria-hidden="true" />
          <p className="font-body text-sm text-[#9FB0D6]">Loading event details…</p>
        </div>
      </AppShell>
    );
  }

  if (notFoundError) {
    return (
      <AppShell role="coordinator" maxWidthClass="max-w-3xl">
        <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
          <AlertCircle className="w-10 h-10 text-[#F87171]" aria-hidden="true" />
          <h1 className="font-display text-3xl uppercase text-white tracking-tight">
            Event unavailable
          </h1>
          <p className="font-body text-sm text-[#9FB0D6]">{notFoundError}</p>
          <Link
            to="/my-events"
            className="rounded-full bg-white text-[#07122E] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
          >
            Back to My events
          </Link>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell role="coordinator" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              to="/my-events"
              className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#9FB0D6] hover:text-white transition-colors mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to My events</span>
            </Link>
            <h1 className="distressed-headline font-display text-4xl uppercase text-white tracking-tight leading-none">
              {isEditMode ? 'Edit event' : 'Create event'}
            </h1>
            <p className="font-body text-sm text-[#9FB0D6] mt-1">
              {isEditMode
                ? 'Update event details, volunteers needed, or publish status.'
                : 'Complete the 5 quick steps to publish your volunteer drive.'}
            </p>
          </div>
          <span className="self-start sm:self-auto rounded-full bg-white/[0.1] border border-white/15 px-3.5 py-1.5 font-mono text-xs text-[#38BDF8]">
            Step {step} of {STEPS.length}
          </span>
        </div>

        {/* Main 12-Col Layout: Left Steps Rail + Center Form Card + Right Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Vertical Stepper */}
          <aside className="lg:col-span-3 rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-4">
            <nav aria-label="Event creation steps" className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible">
              {STEPS.map((s) => {
                const isActive = step === s.id;
                const isCompleted = s.id < step || (isEditMode && s.id !== step);
                const canClick = s.id <= maxReachedStep || isEditMode;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!canClick}
                    onClick={() => goToStep(s.id)}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors shrink-0 lg:w-full ${
                      isActive
                        ? 'bg-white text-[#07122E] shadow-sm'
                        : canClick
                          ? 'text-white/90 hover:bg-white/[0.1] cursor-pointer'
                          : 'text-[#9FB0D6]/55 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-semibold shrink-0 ${
                        isActive
                          ? 'bg-[#0B1D4D] text-white'
                          : isCompleted
                            ? 'bg-[#38BDF8]/25 text-[#38BDF8] border border-[#38BDF8]/40'
                            : 'bg-white/10 text-[#9FB0D6]'
                      }`}
                    >
                      {s.id < step ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : s.id}
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-xs font-semibold truncate">{s.title}</p>
                      <p
                        className={`font-body text-[11px] truncate hidden lg:block ${
                          isActive ? 'text-[#5B6B8C]' : 'text-[#9FB0D6]'
                        }`}
                      >
                        {s.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Center White Form Card */}
          <section className="lg:col-span-6 rounded-3xl bg-white text-[#0B1D4D] p-6 sm:p-7 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-6">
            {submitError ? (
              <div
                role="alert"
                className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] p-3.5 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-xs text-[#991B1B]">{submitError}</p>
              </div>
            ) : null}

            {/* STEP 1: Basics */}
            {step === 1 ? (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                    Event basics
                  </h2>
                  <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                    Pick a compelling title, category, cover image, and overview.
                  </p>
                </div>

                {/* Cover Image Selector */}
                <div>
                  <span className={labelBaseClass}>Cover image</span>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setImageModalOpen(true)}
                      className="relative w-full sm:w-32 h-32 rounded-2xl overflow-hidden border-2 border-dashed border-[#C9D6EA] hover:border-[#1D4ED8] transition-colors shrink-0 group cursor-pointer"
                      style={{background: getCategoryGradient(form.category)}}
                    >
                      {form.coverImage ? (
                        <img
                          src={form.coverImage}
                          alt="Selected cover preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-white/95">
                          <CalendarHeart className="w-6 h-6" aria-hidden="true" />
                          <span className="font-label text-[11px] font-semibold">Add cover</span>
                        </div>
                      )}
                      <span className="absolute inset-0 bg-[#07122E]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-label text-xs font-semibold">
                        Change
                      </span>
                    </button>

                    <div className="flex flex-col gap-2 min-w-0">
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Square 1:1 covers work best. Uploads are automatically resized under 300 KB.
                      </p>
                      {form.coverLabel ? (
                        <span className="self-start rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-2.5 py-0.5 font-mono text-[11px] truncate max-w-full">
                          {form.coverLabel}
                        </span>
                      ) : null}
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setImageModalOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Choose image</span>
                        </button>
                        {form.coverImage ? (
                          <button
                            type="button"
                            onClick={() => {
                              updateField('coverImage', '');
                              updateField('coverLabel', '');
                            }}
                            className="rounded-full bg-[#EAF4FF] text-[#5B6B8C] hover:text-[#B91C1C] px-3 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="ev-title" className={labelBaseClass}>
                    Event title *
                  </label>
                  <input
                    id="ev-title"
                    type="text"
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="e.g. Versova Beach Clean-Up Drive"
                    maxLength={160}
                    className={inputBaseClass}
                  />
                  {errors.title ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.title}</p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="ev-category" className={labelBaseClass}>
                    Category *
                  </label>
                  <select
                    id="ev-category"
                    value={form.category}
                    onChange={(e) => updateField('category', e.target.value)}
                    className={inputBaseClass}
                  >
                    {Array.from(new Set([...EVENT_CATEGORIES, ...(form.category ? [form.category] : [])])).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ),
                    )}
                  </select>
                  {errors.category ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.category}</p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="ev-desc" className="font-label text-xs font-semibold text-[#0B1D4D]">
                      Description *
                    </label>
                    <span className="font-mono text-[11px] text-[#5B6B8C]">
                      {form.description.length} / 4000
                    </span>
                  </div>
                  <textarea
                    id="ev-desc"
                    rows={5}
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    placeholder="Explain what volunteers will do, the impact they will make, and who should join."
                    maxLength={4000}
                    className={inputBaseClass}
                  />
                  {errors.description ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.description}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* STEP 2: Date & Location */}
            {step === 2 ? (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                    Date &amp; location
                  </h2>
                  <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                    Let volunteers know when and where to show up.
                  </p>
                </div>

                <div>
                  <label htmlFor="ev-date" className={labelBaseClass}>
                    Event date *
                  </label>
                  <input
                    id="ev-date"
                    type="date"
                    value={form.date}
                    onChange={(e) => updateField('date', e.target.value)}
                    className={inputBaseClass}
                  />
                  {errors.date ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.date}</p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ev-start" className={labelBaseClass}>
                      Start time *
                    </label>
                    <input
                      id="ev-start"
                      type="text"
                      value={form.startTime}
                      onChange={(e) => updateField('startTime', e.target.value)}
                      placeholder="08:00 AM"
                      maxLength={20}
                      className={inputBaseClass}
                    />
                    {errors.startTime ? (
                      <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.startTime}</p>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor="ev-end" className={labelBaseClass}>
                      End time *
                    </label>
                    <input
                      id="ev-end"
                      type="text"
                      value={form.endTime}
                      onChange={(e) => updateField('endTime', e.target.value)}
                      placeholder="12:00 PM"
                      maxLength={20}
                      className={inputBaseClass}
                    />
                    {errors.endTime ? (
                      <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.endTime}</p>
                    ) : null}
                  </div>
                </div>

                {/* In-person vs Online Toggle */}
                <div>
                  <span className={labelBaseClass}>Event format</span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#EAF4FF]">
                    <button
                      type="button"
                      onClick={() => updateField('isOnline', false)}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                        !form.isOnline
                          ? 'bg-[#0B1D4D] text-white shadow-sm'
                          : 'text-[#5B6B8C] hover:text-[#0B1D4D]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>In-person</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateField('isOnline', true)}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                        form.isOnline
                          ? 'bg-[#0B1D4D] text-white shadow-sm'
                          : 'text-[#5B6B8C] hover:text-[#0B1D4D]'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Online</span>
                    </button>
                  </div>
                </div>

                {form.isOnline ? (
                  <div>
                    <label htmlFor="ev-online-link" className={labelBaseClass}>
                      Online meeting link *
                    </label>
                    <input
                      id="ev-online-link"
                      type="url"
                      value={form.onlineLink}
                      onChange={(e) => updateField('onlineLink', e.target.value)}
                      placeholder="https://meet.google.com/..."
                      maxLength={500}
                      className={inputBaseClass}
                    />
                    {errors.onlineLink ? (
                      <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.onlineLink}</p>
                    ) : null}
                  </div>
                ) : (
                  <div>
                    <label htmlFor="ev-location" className={labelBaseClass}>
                      Location *
                    </label>
                    <input
                      id="ev-location"
                      type="text"
                      list="indian-city-options"
                      value={form.location}
                      onChange={(e) => handleLocationChange(e.target.value)}
                      placeholder="e.g. Marina Beach, Chennai"
                      maxLength={200}
                      className={inputBaseClass}
                    />
                    <datalist id="indian-city-options">
                      {INDIAN_CITIES.map((city) => (
                        <option key={city.name} value={city.name} />
                      ))}
                    </datalist>
                    {form.location.trim() && form.latitude !== null && form.longitude !== null ? (
                      <p className="font-mono text-[11px] text-[#5B6B8C] mt-1">
                        Map pin: {matchIndianCity(form.location)?.name ?? 'Pinned'} ({form.latitude.toFixed(4)}, {form.longitude.toFixed(4)})
                      </p>
                    ) : (
                      <p className="font-body text-[11px] text-[#5B6B8C] mt-1">
                        Include an Indian city name (e.g. Mumbai, Bengaluru, Kochi) to show this event on the Explore map.
                      </p>
                    )}
                    {errors.location ? (
                      <p className="font-label text-xs text-[#B91C1C] mt-1">{errors.location}</p>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}

            {/* STEP 3: Volunteer Requirements */}
            {step === 3 ? (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                    Volunteer requirements
                  </h2>
                  <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                    Define team size, roles, and preferred skills for better matching.
                  </p>
                </div>

                <div className="max-w-xs">
                  <label htmlFor="ev-needed" className={labelBaseClass}>
                    Total volunteers needed *
                  </label>
                  <input
                    id="ev-needed"
                    type="number"
                    min={1}
                    max={5000}
                    value={form.volunteersNeeded}
                    onChange={(e) => updateField('volunteersNeeded', e.target.value)}
                    className={inputBaseClass}
                  />
                  {errors.volunteersNeeded ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">
                      {errors.volunteersNeeded}
                    </p>
                  ) : null}
                </div>

                {/* Dynamic Roles */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                      Volunteer roles
                    </span>
                    <button
                      type="button"
                      onClick={addRole}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EAF4FF] text-[#1D4ED8] px-3 py-1 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add role</span>
                    </button>
                  </div>

                  {form.roles.length === 0 ? (
                    <p className="font-body text-xs text-[#5B6B8C] rounded-2xl bg-[#F8FBFF] border border-dashed border-[#C9D6EA] p-4">
                      No specific roles added yet. Add roles like Registration Desk, First Aid, or
                      Logistics.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {form.roles.map((role, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl bg-[#F8FBFF] border border-[#C9D6EA] p-3.5 flex flex-col gap-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="text"
                              value={role.name}
                              onChange={(e) => updateRole(idx, {name: e.target.value})}
                              placeholder="Role name (e.g. Hydration Lead)"
                              className={`${inputBaseClass} bg-white flex-1`}
                            />
                            <input
                              type="number"
                              min={1}
                              max={5000}
                              aria-label="Role headcount"
                              value={role.count}
                              onChange={(e) =>
                                updateRole(idx, {count: Math.max(1, Number(e.target.value) || 1)})
                              }
                              className={`${inputBaseClass} bg-white w-20 text-center`}
                            />
                            <button
                              type="button"
                              onClick={() => removeRole(idx)}
                              aria-label="Remove role"
                              className="w-9 h-9 rounded-full text-[#5B6B8C] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={role.responsibilities}
                            onChange={(e) =>
                              updateRole(idx, {responsibilities: e.target.value})
                            }
                            placeholder="Short responsibilities (optional)"
                            className={`${inputBaseClass} bg-white text-xs py-2`}
                          />
                          {errors[`role_${idx}`] ? (
                            <p className="font-label text-xs text-[#B91C1C]">
                              {errors[`role_${idx}`]}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Skills Chips */}
                <div className="flex flex-col gap-2.5">
                  <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                    Helpful skills ({form.skills.length} selected)
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...skillSuggestions, ...form.skills])).map((skill) => {
                      const active = form.skills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleSkill(skill)}
                          className={`rounded-full px-3 py-1 font-label text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0B1D4D] text-white border-[#0B1D4D]'
                              : 'bg-[#F8FBFF] text-[#0B1D4D] border-[#C9D6EA] hover:border-[#1D4ED8]'
                          }`}
                        >
                          {skill}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customSkillInput}
                      onChange={(e) => setCustomSkillInput(e.target.value)}
                      onKeyDown={handleSkillKeyDown}
                      placeholder="Add a custom skill and press Enter"
                      maxLength={60}
                      className={`${inputBaseClass} py-2`}
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomSkill}
                      className="rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-4 py-2 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors shrink-0 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="ev-req" className={labelBaseClass}>
                    General requirements (optional)
                  </label>
                  <textarea
                    id="ev-req"
                    rows={3}
                    value={form.requirements}
                    onChange={(e) => updateField('requirements', e.target.value)}
                    placeholder="Age guidelines, fitness notes, or prior experience if needed."
                    maxLength={1500}
                    className={inputBaseClass}
                  />
                </div>
              </div>
            ) : null}

            {/* STEP 4: Details */}
            {step === 4 ? (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                    Event details
                  </h2>
                  <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                    Add a run-of-show schedule, perks, deadline, and a screening question.
                  </p>
                </div>

                {/* Dynamic Schedule */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                      Schedule / agenda
                    </span>
                    <button
                      type="button"
                      onClick={addScheduleRow}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EAF4FF] text-[#1D4ED8] px-3 py-1 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add row</span>
                    </button>
                  </div>

                  {form.schedule.length === 0 ? (
                    <p className="font-body text-xs text-[#5B6B8C] rounded-2xl bg-[#F8FBFF] border border-dashed border-[#C9D6EA] p-4">
                      No schedule rows added yet.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {form.schedule.map((row, idx) => (
                        <div key={idx} className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={row.time}
                              onChange={(e) => updateScheduleRow(idx, {time: e.target.value})}
                              placeholder="08:00 AM"
                              maxLength={40}
                              className={`${inputBaseClass} w-32 shrink-0 py-2 font-mono text-xs`}
                            />
                            <input
                              type="text"
                              value={row.activity}
                              onChange={(e) =>
                                updateScheduleRow(idx, {activity: e.target.value})
                              }
                              placeholder="Orientation & safety briefing"
                              maxLength={200}
                              className={`${inputBaseClass} flex-1 py-2`}
                            />
                            <button
                              type="button"
                              onClick={() => removeScheduleRow(idx)}
                              aria-label="Remove schedule row"
                              className="w-9 h-9 rounded-full text-[#5B6B8C] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/60 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                          {errors[`schedule_${idx}`] ? (
                            <p className="font-label text-xs text-[#B91C1C]">
                              {errors[`schedule_${idx}`]}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ev-perks" className={labelBaseClass}>
                      Volunteer perks (optional)
                    </label>
                    <input
                      id="ev-perks"
                      type="text"
                      value={form.perks}
                      onChange={(e) => updateField('perks', e.target.value)}
                      placeholder="Meals, certificate, t-shirt"
                      maxLength={1000}
                      className={inputBaseClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-bring" className={labelBaseClass}>
                      What to bring (optional)
                    </label>
                    <input
                      id="ev-bring"
                      type="text"
                      value={form.whatToBring}
                      onChange={(e) => updateField('whatToBring', e.target.value)}
                      placeholder="Reusable bottle, cap, shoes"
                      maxLength={1000}
                      className={inputBaseClass}
                    />
                  </div>
                </div>

                <div className="max-w-xs">
                  <label htmlFor="ev-deadline" className={labelBaseClass}>
                    Application deadline (optional)
                  </label>
                  <input
                    id="ev-deadline"
                    type="date"
                    value={form.deadline}
                    onChange={(e) => updateField('deadline', e.target.value)}
                    className={inputBaseClass}
                  />
                </div>

                <div>
                  <label htmlFor="ev-question" className={labelBaseClass}>
                    Question for applicants (optional)
                  </label>
                  <textarea
                    id="ev-question"
                    rows={2}
                    value={form.applicantQuestion}
                    onChange={(e) => updateField('applicantQuestion', e.target.value)}
                    placeholder="e.g. Which role are you most excited to help with?"
                    maxLength={500}
                    className={inputBaseClass}
                  />
                  {errors.applicantQuestion ? (
                    <p className="font-label text-xs text-[#B91C1C] mt-1">
                      {errors.applicantQuestion}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* STEP 5: Review & Publish */}
            {step === 5 ? (
              <div className="flex flex-col gap-5">
                <div>
                  <h2 className="font-display text-2xl uppercase text-[#07122E] tracking-tight">
                    Review &amp; publish
                  </h2>
                  <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                    Double-check your event details. Save as a draft or publish right away.
                  </p>
                </div>

                <div className="flex flex-col divide-y divide-[#EEF2F7] rounded-2xl border border-[#C9D6EA] bg-[#F8FBFF]">
                  <div className="p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] uppercase text-[#5B6B8C]">Basics</p>
                      <p className="font-title text-base font-semibold text-[#0B1D4D] mt-0.5">
                        {form.title || 'Untitled event'}
                      </p>
                      <p className="font-body text-xs text-[#5B6B8C] mt-0.5 line-clamp-2">
                        {form.category} · {form.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase text-[#5B6B8C]">
                        Date &amp; location
                      </p>
                      <p className="font-body text-sm font-medium text-[#0B1D4D] mt-0.5">
                        {form.date} · {form.startTime} – {form.endTime}
                      </p>
                      <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                        {form.isOnline ? `Online · ${form.onlineLink}` : form.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase text-[#5B6B8C]">
                        Volunteers &amp; skills
                      </p>
                      <p className="font-body text-sm font-medium text-[#0B1D4D] mt-0.5">
                        {form.volunteersNeeded} volunteers ·{' '}
                        {form.roles.filter((r) => r.name.trim()).length} role(s)
                      </p>
                      {form.skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {form.skills.slice(0, 6).map((s) => (
                            <span
                              key={s}
                              className="rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-2 py-0.5 font-label text-[10px] font-semibold"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  <div className="p-4 flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase text-[#5B6B8C]">Details</p>
                      <p className="font-body text-xs text-[#5B6B8C] mt-0.5">
                        {form.schedule.filter((r) => r.time.trim() && r.activity.trim()).length}{' '}
                        agenda item(s)
                        {form.deadline ? ` · Deadline ${form.deadline}` : ''}
                        {form.perks ? ` · Perks: ${form.perks}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0 cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Navigation Footer */}
            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3 flex-wrap">
              {step > 1 ? (
                <button
                  type="button"
                  disabled={Boolean(savingMode)}
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back</span>
                </button>
              ) : (
                <Link
                  to="/my-events"
                  className="font-label text-xs font-semibold text-[#5B6B8C] hover:text-[#0B1D4D] transition-colors"
                >
                  Cancel
                </Link>
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    disabled={Boolean(savingMode)}
                    onClick={() => void handleSubmit('draft')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#EAF4FF] text-[#0B1D4D] border border-[#C9D6EA] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingMode === 'draft' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>Save draft</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(savingMode)}
                    onClick={() => void handleSubmit('published')}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingMode === 'published' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>Publish event</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Right Live Preview Card */}
          <aside className="lg:col-span-3 flex flex-col gap-3 lg:sticky lg:top-24">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9FB0D6]">
                Live card preview
              </span>
              <span className="font-label text-[11px] text-[#38BDF8]">Volunteer view</span>
            </div>
            <div className="pointer-events-none select-none">
              <EventCard event={previewCardData} actionLabel="Apply" onAction={() => {}} />
            </div>
            <p className="font-body text-[11px] text-[#9FB0D6] px-1">
              Updates live as you type. Click any previous step on the left to adjust details.
            </p>
          </aside>
        </div>
      </div>

      <ChooseImageModal
        open={imageModalOpen}
        selectedImage={form.coverImage}
        onClose={() => setImageModalOpen(false)}
        onSelect={(imgVal, label) => {
          updateField('coverImage', imgVal);
          updateField('coverLabel', label);
          showToast(`Selected cover: ${label}`, 'success');
        }}
      />
    </AppShell>
  );
}
