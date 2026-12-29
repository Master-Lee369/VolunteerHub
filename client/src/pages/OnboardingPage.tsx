import {useEffect, useMemo, useRef, useState, type ChangeEvent} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Clock,
  GraduationCap,
  Heart,
  Leaf,
  Palette,
  PawPrint,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Avatar, Button} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {resizeImageToAvatarDataUrl} from '../lib/avatar';
import type {ExperienceItem, MetaOptions, VolunteerProfile} from '../types';

const STEPS = [
  {number: 1, title: 'About you', subtitle: 'Photo, contact details, and a quick intro'},
  {number: 2, title: 'Skills', subtitle: 'Pick the strengths you bring to events'},
  {number: 3, title: 'Interests & availability', subtitle: 'Tell us what causes and shifts fit you'},
  {number: 4, title: 'Experience', subtitle: 'Share past volunteering roles (optional)'},
] as const;

const INTEREST_ICONS: Record<string, LucideIcon> = {
  Environment: Leaf,
  Education: GraduationCap,
  Health: Heart,
  Animals: PawPrint,
  Arts: Palette,
  Sports: Trophy,
  Community: Users,
  'Disaster relief': ShieldAlert,
};

const AVAILABILITY_ICONS: Record<string, LucideIcon> = {
  Weekends: Calendar,
  Weekdays: Clock,
  'Early mornings': Sunrise,
  Afternoons: Sun,
  Evenings: Sparkles,
  'Full day shifts': Calendar,
};

const EMPTY_EXP: ExperienceItem = {
  organisation: '',
  role: '',
  year: '',
  description: '',
};

/**
 * 4-step volunteer profile setup wizard at /onboarding with progress bar,
 * per-step validation, searchable skills, selectable cards, and experience builder.
 */
export function OnboardingPage() {
  const {user, token, patchUser} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [options, setOptions] = useState<MetaOptions>({
    skills: [],
    interests: [],
    availability: [],
  });

  // Form state
  const [name, setName] = useState(user?.name ?? '');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillQuery, setSkillQuery] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [availability, setAvailability] = useState<string[]>([]);
  const [experience, setExperience] = useState<ExperienceItem[]>([]);

  // Draft experience entry
  const [newExp, setNewExp] = useState<ExperienceItem>(EMPTY_EXP);
  const [stepError, setStepError] = useState('');
  const [resizingAvatar, setResizingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');

    Promise.all([
      apiRequest<MetaOptions>('/api/meta/options'),
      apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {token}),
    ])
      .then(([metaRes, profileRes]) => {
        if (cancelled) return;
        setOptions(metaRes);
        const p = profileRes.profile;
        setName(p.name || user?.name || '');
        setCity(p.city || '');
        setPhone(p.phone || '');
        setBio(p.bio || '');
        setAvatar(p.avatar || '');
        setSkills(p.skills || []);
        setInterests(p.interests || []);
        setAvailability(p.availability || []);
        setExperience(p.experience || []);
      })
      .catch((err) => {
        if (cancelled) return;
        const message =
          err instanceof ApiError ? err.message : 'Could not load onboarding data.';
        setLoadError(message);
        showToast(message, 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, user?.name, showToast]);

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    if (!q) return options.skills;
    return options.skills.filter((skill) => skill.toLowerCase().includes(q));
  }, [options.skills, skillQuery]);

  const toggleItem = (
    list: string[],
    setter: (next: string[]) => void,
    value: string,
  ) => {
    if (list.includes(value)) {
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setResizingAvatar(true);
    setStepError('');
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      setAvatar(dataUrl);
      showToast('Photo ready to save', 'info');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not process the selected photo.';
      setStepError(message);
      showToast(message, 'error');
    } finally {
      setResizingAvatar(false);
    }
  };

  const handleAddExperience = () => {
    const organisation = newExp.organisation.trim();
    const role = newExp.role.trim();
    const year = newExp.year.trim();
    const description = (newExp.description ?? '').trim();

    if (!organisation || !role || !year) {
      setStepError('Please enter organisation, role, and year to add an experience entry.');
      return;
    }

    setExperience((prev) => [...prev, {organisation, role, year, description}]);
    setNewExp(EMPTY_EXP);
    setStepError('');
  };

  const validateStep = (targetStep: number): boolean => {
    setStepError('');
    if (targetStep === 1) {
      if (name.trim().length < 2) {
        setStepError('Please enter your full name (at least 2 characters).');
        return false;
      }
      if (!city.trim()) {
        setStepError('Please add your city so we can match nearby events.');
        return false;
      }
      if (phone.trim() && !/^[0-9+\-()\s]{6,30}$/.test(phone.trim())) {
        setStepError('Please enter a valid phone number.');
        return false;
      }
      if (!bio.trim()) {
        setStepError('Add a short bio so coordinators can get to know you.');
        return false;
      }
      return true;
    }
    if (targetStep === 2) {
      if (skills.length === 0) {
        setStepError('Select at least one skill to continue.');
        return false;
      }
      return true;
    }
    if (targetStep === 3) {
      if (interests.length === 0) {
        setStepError('Select at least one cause you are interested in.');
        return false;
      }
      if (availability.length === 0) {
        setStepError('Select at least one availability option.');
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((prev) => Math.min(4, prev + 1));
  };

  const handleBack = () => {
    setStepError('');
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleFinish = async () => {
    setStepError('');

    let finalExperience = experience;
    if (newExp.organisation.trim() || newExp.role.trim() || newExp.year.trim()) {
      if (!newExp.organisation.trim() || !newExp.role.trim() || !newExp.year.trim()) {
        setStepError('Finish or clear your draft experience entry before saving.');
        return;
      }
      finalExperience = [
        ...experience,
        {
          organisation: newExp.organisation.trim(),
          role: newExp.role.trim(),
          year: newExp.year.trim(),
          description: (newExp.description ?? '').trim(),
        },
      ];
    }

    setSaving(true);
    try {
      const res = await apiRequest<{profile: VolunteerProfile}>('/api/profile/me', {
        method: 'PUT',
        token,
        body: {
          name: name.trim(),
          city: city.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
          avatar,
          skills,
          interests,
          availability,
          experience: finalExperience,
        },
      });
      patchUser({name: res.profile.name, avatar: res.profile.avatar || undefined});
      showToast('Profile setup complete!', 'success');
      navigate('/home', {replace: true});
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Could not save your profile. Please try again.';
      setStepError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const progressPercent = (step / STEPS.length) * 100;
  const activeStep = STEPS[step - 1];

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-3xl">
      <div className="flex flex-col gap-6 pb-12">
        {/* Heading + Progress Bar */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[#38BDF8]">
                Step {step} of {STEPS.length}
              </p>
              <h1 className="distressed-headline font-display text-3xl sm:text-5xl uppercase text-white tracking-tight mt-1">
                {activeStep.title}
              </h1>
              <p className="font-body text-sm sm:text-base text-[#C9D6EA] mt-1">
                {activeStep.subtitle}
              </p>
            </div>
            <span className="font-mono text-sm font-medium text-white tabular-nums">
              {Math.round(progressPercent)}%
            </span>
          </div>

          <div
            className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(progressPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Profile setup progress"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] to-[#3B82F6] transition-all duration-300"
              style={{width: `${progressPercent}%`}}
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((item) => {
              const isCompleted = item.number < step;
              const isCurrent = item.number === step;
              return (
                <div
                  key={item.number}
                  className={`rounded-xl px-2.5 py-2 border text-center font-label text-xs font-medium transition-colors ${
                    isCurrent
                      ? 'bg-white/15 border-[#38BDF8] text-white'
                      : isCompleted
                        ? 'bg-[#4ADE80]/15 border-[#4ADE80]/40 text-[#4ADE80]'
                        : 'bg-white/[0.05] border-white/10 text-[#9FB0D6]'
                  }`}
                >
                  <span className="hidden sm:inline">{item.title}</span>
                  <span className="sm:hidden">{item.number}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Main Card */}
        <section className="rounded-[28px] bg-white text-[#0B1D4D] p-6 sm:p-8 shadow-[0_24px_56px_-12px_rgba(7,18,46,0.55)] border border-white/80">
          {loading ? (
            <div className="flex flex-col gap-5 animate-pulse" aria-busy="true">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-[#DBEAFE]" />
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-4 w-36 rounded bg-[#DBEAFE]" />
                  <div className="h-3 w-56 rounded bg-[#EAF4FF]" />
                </div>
              </div>
              <div className="h-11 rounded-xl bg-[#EAF4FF]" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-11 rounded-xl bg-[#EAF4FF]" />
                <div className="h-11 rounded-xl bg-[#EAF4FF]" />
              </div>
              <div className="h-24 rounded-xl bg-[#EAF4FF]" />
            </div>
          ) : loadError ? (
            <div className="py-10 text-center flex flex-col items-center gap-3">
              <p className="font-body text-sm text-[#B91C1C]">{loadError}</p>
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Step 1: About you */}
              {step === 1 ? (
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-4">
                    <Avatar
                      name={name || user?.name || 'Volunteer'}
                      src={avatar || undefined}
                      size="xl"
                      tone="navy"
                      className="w-20 h-20 text-xl border-4 border-white"
                    />
                    <div className="flex-1 flex flex-col gap-1.5">
                      <h2 className="font-label text-sm font-semibold text-[#0B1D4D]">
                        Profile photo
                      </h2>
                      <p className="font-body text-xs text-[#5B6B8C]">
                        Upload a clear photo (JPEG, PNG, or WebP). We resize it to 256×256 automatically (under 200 KB).
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleAvatarUpload}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          disabled={resizingAvatar}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#C9D6EA] px-4 py-2 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {resizingAvatar ? 'Resizing...' : avatar ? 'Change photo' : 'Upload photo'}
                          </span>
                        </button>
                        {avatar ? (
                          <button
                            type="button"
                            onClick={() => setAvatar('')}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-2 font-label text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                      Full name <span className="text-[#B91C1C]">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Priya Nair"
                      className="w-full rounded-xl bg-[#EAF4FF]/50 border border-[#C9D6EA] px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#3B82F6]/30 focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                        City <span className="text-[#B91C1C]">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Mumbai, Maharashtra"
                        className="w-full rounded-xl bg-[#EAF4FF]/50 border border-[#C9D6EA] px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#3B82F6]/30 focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                        Phone <span className="font-normal text-[#5B6B8C]">(optional)</span>
                      </span>
                      <input
                        type="tel"
                        maxLength={30}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98200 11223"
                        className="w-full rounded-xl bg-[#EAF4FF]/50 border border-[#C9D6EA] px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#3B82F6]/30 focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                        Short bio <span className="text-[#B91C1C]">*</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#5B6B8C]">
                        {bio.length}/1000
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      maxLength={1000}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell coordinators about causes you love and how you like to help..."
                      className="w-full rounded-xl bg-[#EAF4FF]/50 border border-[#C9D6EA] px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#3B82F6]/30 focus:outline-none resize-none"
                    />
                  </label>
                </div>
              ) : null}

              {/* Step 2: Skills */}
              {step === 2 ? (
                <div className="flex flex-col gap-5">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[#5B6B8C] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={skillQuery}
                      onChange={(e) => setSkillQuery(e.target.value)}
                      placeholder="Search skills (e.g. First aid, Photography)..."
                      aria-label="Search skills"
                      className="w-full rounded-full bg-[#EAF4FF]/70 border border-[#C9D6EA] pl-10 pr-4 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#3B82F6]/30 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-semibold text-[#0B1D4D]">
                      Choose at least 1 skill
                    </span>
                    <span className="font-mono text-xs text-[#1D4ED8]">
                      {skills.length} selected
                    </span>
                  </div>

                  {filteredSkills.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5">
                      {filteredSkills.map((skill) => {
                        const selected = skills.includes(skill);
                        return (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleItem(skills, setSkills, skill)}
                            aria-pressed={selected}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-label text-sm font-medium border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                                : 'bg-[#EAF4FF] text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]'
                            }`}
                          >
                            {selected ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : null}
                            <span>{skill}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="font-body text-sm text-[#5B6B8C] py-4 text-center">
                      No skills match &ldquo;{skillQuery}&rdquo;.
                    </p>
                  )}

                  {skills.length > 0 ? (
                    <div className="border-t border-[#E2E8F0] pt-4 flex flex-col gap-2">
                      <span className="font-label text-xs font-medium text-[#5B6B8C]">
                        Selected skills
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {skills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => toggleItem(skills, setSkills, skill)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] px-3 py-1 font-label text-xs font-semibold hover:bg-[#BFDBFE] transition-colors cursor-pointer"
                          >
                            <span>{skill}</span>
                            <X className="w-3 h-3" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Step 3: Interests & Availability */}
              {step === 3 ? (
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl uppercase tracking-tight text-[#0B1D4D]">
                        Interests
                      </h2>
                      <span className="font-mono text-xs text-[#1D4ED8]">
                        {interests.length} selected
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {options.interests.map((interest) => {
                        const selected = interests.includes(interest);
                        const Icon = INTEREST_ICONS[interest] || Sparkles;
                        return (
                          <button
                            key={interest}
                            type="button"
                            onClick={() => toggleItem(interests, setInterests, interest)}
                            aria-pressed={selected}
                            className={`rounded-2xl p-3.5 border text-left flex flex-col gap-2.5 transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#0B1D4D] text-white border-[#0B1D4D] shadow-md'
                                : 'bg-[#EAF4FF]/60 text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]/70'
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                                selected
                                  ? 'bg-[#38BDF8]/25 text-[#38BDF8]'
                                  : 'bg-white text-[#1D4ED8]'
                              }`}
                            >
                              <Icon className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <span className="font-label text-xs font-semibold leading-tight">
                              {interest}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[#E2E8F0] pt-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl uppercase tracking-tight text-[#0B1D4D]">
                        Availability
                      </h2>
                      <span className="font-mono text-xs text-[#15803D]">
                        {availability.length} selected
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {options.availability.map((slot) => {
                        const selected = availability.includes(slot);
                        const Icon = AVAILABILITY_ICONS[slot] || Clock;
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => toggleItem(availability, setAvailability, slot)}
                            aria-pressed={selected}
                            className={`rounded-2xl px-4 py-3 border flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC] shadow-sm'
                                : 'bg-[#EAF4FF]/60 text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]/70'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span className="font-label text-xs font-semibold">{slot}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Step 4: Experience */}
              {step === 4 ? (
                <div className="flex flex-col gap-5">
                  {experience.length > 0 ? (
                    <ul className="flex flex-col gap-3">
                      {experience.map((item, idx) => (
                        <li
                          key={`${item.organisation}-${item.role}-${idx}`}
                          className="rounded-2xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-4 flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <h3 className="font-title text-base font-semibold text-[#0B1D4D]">
                                {item.role} · {item.organisation}
                              </h3>
                              <span className="font-mono text-xs text-[#1D4ED8]">{item.year}</span>
                            </div>
                            {item.description ? (
                              <p className="font-body text-sm text-[#5B6B8C] mt-1">
                                {item.description}
                              </p>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExperience((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${item.role}`}
                            className="p-2 rounded-full text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[#C9D6EA] bg-[#F8FAFC] p-5 text-center">
                      <p className="font-body text-sm text-[#5B6B8C]">
                        First time volunteering? You can skip this step and finish right away.
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#C9D6EA] p-5 flex flex-col gap-3">
                    <h3 className="font-label text-xs font-semibold uppercase tracking-wide text-[#0B1D4D]">
                      Add an experience entry
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        maxLength={120}
                        placeholder="Organisation (e.g. Green Earth Foundation)"
                        value={newExp.organisation}
                        onChange={(e) =>
                          setNewExp((prev) => ({...prev, organisation: e.target.value}))
                        }
                        className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="Role (e.g. Shoreline Pod Lead)"
                        value={newExp.role}
                        onChange={(e) => setNewExp((prev) => ({...prev, role: e.target.value}))}
                        className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={60}
                      placeholder="Year / period (e.g. 2025 – Present)"
                      value={newExp.year}
                      onChange={(e) => setNewExp((prev) => ({...prev, year: e.target.value}))}
                      className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      maxLength={500}
                      placeholder="What did you help with? (optional)"
                      value={newExp.description ?? ''}
                      onChange={(e) =>
                        setNewExp((prev) => ({...prev, description: e.target.value}))
                      }
                      className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none resize-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddExperience}
                      className="self-start inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-4 py-2 font-label text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add entry</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {stepError ? (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] px-4 py-3 font-body text-xs font-medium text-[#B91C1C]"
                >
                  {stepError}
                </div>
              ) : null}

              {/* Actions */}
              <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-5 py-2.5 font-label text-sm font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/home')}
                    className="font-label text-xs font-medium text-[#5B6B8C] hover:text-[#0B1D4D] transition-colors cursor-pointer"
                  >
                    Skip for now
                  </button>
                )}

                {step < STEPS.length ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={resizingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinish}
                    disabled={saving || resizingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] text-white px-7 py-2.5 font-label text-sm font-semibold hover:bg-[#0B1D4D] transition-colors shadow-md cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Finish'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
