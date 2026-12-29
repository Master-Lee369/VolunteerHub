import {useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {Camera, Plus, Trash2, X} from 'lucide-react';
import {Drawer} from '../ui/Drawer';
import {Avatar} from '../ui/Avatar';
import {apiRequest, ApiError} from '../../lib/api';
import {resizeImageToAvatarDataUrl} from '../../lib/avatar';
import {useAuth} from '../../context/AuthContext';
import {useToast} from '../../context/ToastContext';
import type {ExperienceItem, MetaOptions, VolunteerProfile} from '../../types';

interface EditProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: VolunteerProfile;
  options: MetaOptions;
  onSaved: (updated: VolunteerProfile) => void;
}

const EMPTY_EXP: ExperienceItem = {
  organisation: '',
  role: '',
  year: '',
  description: '',
};

/**
 * Slide-over Edit Profile drawer matching VolunteerHub's attached Profile screen
 * with full support for avatar resizing (256x256, <=200 KB), skills, interests,
 * availability, and experience entries.
 */
export function EditProfileDrawer({
  open,
  onClose,
  profile,
  options,
  onSaved,
}: EditProfileDrawerProps) {
  const {token, patchUser} = useAuth();
  const {showToast} = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [phone, setPhone] = useState(profile.phone);
  const [bio, setBio] = useState(profile.bio);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [skills, setSkills] = useState<string[]>(profile.skills);
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [availability, setAvailability] = useState<string[]>(profile.availability);
  const [experience, setExperience] = useState<ExperienceItem[]>(profile.experience);

  const [newExp, setNewExp] = useState<ExperienceItem>(EMPTY_EXP);
  const [expError, setExpError] = useState('');
  const [formError, setFormError] = useState('');
  const [resizingAvatar, setResizingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setCity(profile.city);
    setPhone(profile.phone);
    setBio(profile.bio);
    setAvatar(profile.avatar);
    setSkills(profile.skills);
    setInterests(profile.interests);
    setAvailability(profile.availability);
    setExperience(profile.experience);
    setNewExp(EMPTY_EXP);
    setExpError('');
    setFormError('');
  }, [open, profile]);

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

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setResizingAvatar(true);
    setFormError('');
    try {
      const dataUrl = await resizeImageToAvatarDataUrl(file);
      setAvatar(dataUrl);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not process the selected photo.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setResizingAvatar(false);
    }
  };

  const handleAddExperience = () => {
    const org = newExp.organisation.trim();
    const role = newExp.role.trim();
    const year = newExp.year.trim();
    const description = (newExp.description ?? '').trim();

    if (!org || !role || !year) {
      setExpError('Please fill in organisation, role, and year before adding.');
      return;
    }

    setExperience((prev) => [...prev, {organisation: org, role, year, description}]);
    setNewExp(EMPTY_EXP);
    setExpError('');
  };

  const handleRemoveExperience = (index: number) => {
    setExperience((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone && !/^[0-9+\-()\s]{6,30}$/.test(trimmedPhone)) {
      setFormError('Please enter a valid phone number.');
      return;
    }

    // If user typed a partial experience entry without clicking Add, include it if complete
    let finalExperience = experience;
    if (newExp.organisation.trim() || newExp.role.trim() || newExp.year.trim()) {
      if (!newExp.organisation.trim() || !newExp.role.trim() || !newExp.year.trim()) {
        setExpError('Complete or clear the draft experience entry before saving.');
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
          name: trimmedName,
          city: city.trim(),
          phone: trimmedPhone,
          bio: bio.trim(),
          avatar,
          skills,
          interests,
          availability,
          experience: finalExperience,
        },
      });
      patchUser({name: res.profile.name, avatar: res.profile.avatar || undefined});
      onSaved(res.profile);
      showToast('Profile updated', 'success');
      onClose();
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not save your profile. Please try again.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer open={open} onClose={onClose} title="Edit profile" widthClass="max-w-lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {/* Avatar picker */}
        <div className="flex items-center gap-4 rounded-2xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-4">
          <Avatar
            name={name || profile.name}
            src={avatar || undefined}
            size="xl"
            tone="navy"
            className="w-16 h-16 text-lg border-4 border-white"
          />
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-[#0B1D4D]">
              Profile photo
            </span>
            <p className="font-body text-xs text-[#5B6B8C]">
              JPEG, PNG, or WebP. Automatically resized to 256×256 (max 200 KB).
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="sr-only"
              />
              <button
                type="button"
                disabled={resizingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#C9D6EA] px-3 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{resizingAvatar ? 'Resizing...' : avatar ? 'Change photo' : 'Upload photo'}</span>
              </button>
              {avatar ? (
                <button
                  type="button"
                  onClick={() => setAvatar('')}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-label text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Basic Details */}
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">Full name</span>
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl bg-[#EAF4FF]/60 border border-[#C9D6EA] px-3.5 py-2 font-body text-sm text-[#0B1D4D] focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-[#0B1D4D]">City</span>
            <input
              type="text"
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai, Maharashtra"
              className="w-full rounded-xl bg-[#EAF4FF]/60 border border-[#C9D6EA] px-3.5 py-2 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-[#0B1D4D]">Phone</span>
            <input
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98200 11223"
              className="w-full rounded-xl bg-[#EAF4FF]/60 border border-[#C9D6EA] px-3.5 py-2 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">Bio</span>
          <textarea
            rows={3}
            maxLength={1000}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share what causes you care about and your volunteering background..."
            className="w-full rounded-xl bg-[#EAF4FF]/60 border border-[#C9D6EA] px-3.5 py-2 font-body text-sm text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none resize-none"
          />
        </label>

        {/* Skills */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">
            Skills ({skills.length})
          </span>
          <div className="flex flex-wrap gap-2">
            {options.skills.map((skill) => {
              const checked = skills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleItem(skills, setSkills, skill)}
                  aria-pressed={checked}
                  className={`rounded-full px-3 py-1 font-label text-xs font-medium border transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                      : 'bg-[#EAF4FF] text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interests */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">
            Interests ({interests.length})
          </span>
          <div className="flex flex-wrap gap-2">
            {options.interests.map((interest) => {
              const checked = interests.includes(interest);
              return (
                <button
                  key={interest}
                  type="button"
                  onClick={() => toggleItem(interests, setInterests, interest)}
                  aria-pressed={checked}
                  className={`rounded-full px-3 py-1 font-label text-xs font-medium border transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[#0B1D4D] text-white border-[#0B1D4D]'
                      : 'bg-[#EAF4FF] text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]'
                  }`}
                >
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        {/* Availability */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">Availability</span>
          <div className="flex flex-wrap gap-2">
            {options.availability.map((slot) => {
              const checked = availability.includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => toggleItem(availability, setAvailability, slot)}
                  aria-pressed={checked}
                  className={`rounded-full px-3 py-1 font-label text-xs font-medium border transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                      : 'bg-[#EAF4FF] text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#DBEAFE]'
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>

        {/* Experience */}
        <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-4">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">
            Experience ({experience.length})
          </span>

          {experience.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {experience.map((item, idx) => (
                <li
                  key={`${item.organisation}-${item.role}-${idx}`}
                  className="rounded-xl bg-[#EAF4FF]/70 border border-[#C9D6EA] p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-label text-xs font-semibold text-[#0B1D4D] truncate">
                      {item.role} · {item.organisation}
                    </p>
                    <p className="font-mono text-[11px] text-[#1D4ED8] mt-0.5">{item.year}</p>
                    {item.description ? (
                      <p className="font-body text-xs text-[#5B6B8C] mt-1">{item.description}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${item.role}`}
                    onClick={() => handleRemoveExperience(idx)}
                    className="p-1.5 rounded-full text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="rounded-2xl bg-[#F8FAFC] border border-[#C9D6EA] p-3.5 flex flex-col gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Role (e.g. Pod Lead)"
                maxLength={100}
                value={newExp.role}
                onChange={(e) => setNewExp((prev) => ({...prev, role: e.target.value}))}
                className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3 py-2 font-body text-xs text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Organisation"
                maxLength={120}
                value={newExp.organisation}
                onChange={(e) => setNewExp((prev) => ({...prev, organisation: e.target.value}))}
                className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3 py-2 font-body text-xs text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
              />
            </div>
            <input
              type="text"
              placeholder="Year / period (e.g. 2025 – Present)"
              maxLength={60}
              value={newExp.year}
              onChange={(e) => setNewExp((prev) => ({...prev, year: e.target.value}))}
              className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3 py-2 font-body text-xs text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
            />
            <textarea
              rows={2}
              placeholder="Short description (optional)"
              maxLength={500}
              value={newExp.description ?? ''}
              onChange={(e) => setNewExp((prev) => ({...prev, description: e.target.value}))}
              className="w-full rounded-xl bg-white border border-[#C9D6EA] px-3 py-2 font-body text-xs text-[#0B1D4D] placeholder:text-[#5B6B8C]/70 focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none resize-none"
            />
            {expError ? (
              <p className="font-body text-xs text-[#B91C1C]" role="alert">
                {expError}
              </p>
            ) : null}
            <button
              type="button"
              onClick={handleAddExperience}
              className="self-start inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3.5 py-1.5 font-label text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add experience</span>
            </button>
          </div>
        </div>

        {formError ? (
          <div
            role="alert"
            className="rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] px-4 py-3 font-body text-xs font-medium text-[#B91C1C]"
          >
            {formError}
          </div>
        ) : null}

        <div className="pt-4 border-t border-[#C9D6EA] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-5 py-2.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#DBEAFE] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || resizingAvatar}
            className="rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
