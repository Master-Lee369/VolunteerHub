import {useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {AlertCircle, Check, Eye, Lock, Shield, Trash2, User as UserIcon} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Modal} from '../components/ui/Modal';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import type {
  NotificationSettings,
  NotificationSettingsResponse,
  ProfileVisibility,
} from '../types';

type SettingsTab = 'account' | 'notifications' | 'privacy' | 'danger';

const NOTIFICATION_OPTIONS: {
  key: keyof NotificationSettings;
  title: string;
  description: string;
}[] = [
  {
    key: 'emailApplicationUpdates',
    title: 'Email application updates',
    description: 'Receive email notifications when an application status changes.',
  },
  {
    key: 'inAppApplicationUpdates',
    title: 'In-app application updates',
    description: 'Show bell alerts when volunteers apply or statuses are updated.',
  },
  {
    key: 'inAppMessages',
    title: 'In-app messages',
    description: 'Alert me immediately when someone sends a message on a thread.',
  },
  {
    key: 'eventReminders',
    title: 'Event reminders & updates',
    description: 'Get notified when saved events are published, rescheduled, or closed.',
  },
];

const VISIBILITY_OPTIONS: {
  value: ProfileVisibility;
  title: string;
  description: string;
}[] = [
  {
    value: 'everyone',
    title: 'Everyone',
    description: 'Your volunteer profile can be viewed across VolunteerHub.',
  },
  {
    value: 'coordinators',
    title: 'Coordinators only',
    description: 'Only event coordinators can view your skills and bio.',
  },
  {
    value: 'applicants_only',
    title: 'Only events I apply to',
    description:
      'Hide your profile from coordinators unless you have applied to their event.',
  },
];

/**
 * Shared /settings page for both volunteers and coordinators matching the
 * rounded-3xl white settings card aesthetic with Account, Notifications,
 * volunteer Privacy, and Danger zone delete-account confirmation modal.
 */
export function SettingsPage() {
  const {user, token, updateProfile, logout} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const role = user?.role === 'coordinator' ? 'coordinator' : 'volunteer';
  const [activeTab, setActiveTab] = useState<SettingsTab>('account');

  // Account state
  const [nameInput, setNameInput] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Notifications & privacy state
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>({
    emailApplicationUpdates: true,
    inAppApplicationUpdates: true,
    inAppMessages: true,
    eventReminders: true,
  });
  const [savingToggle, setSavingToggle] = useState<keyof NotificationSettings | null>(null);

  const [visibility, setVisibility] = useState<ProfileVisibility>('everyone');
  const [savingVisibility, setSavingVisibility] = useState(false);

  // Danger zone state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setNameInput(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setPrefsLoading(true);
    apiRequest<NotificationSettingsResponse>('/api/settings/notifications', {token})
      .then((res) => {
        if (cancelled) return;
        setNotifSettings({
          emailApplicationUpdates: res.emailApplicationUpdates,
          inAppApplicationUpdates: res.inAppApplicationUpdates,
          inAppMessages: res.inAppMessages,
          eventReminders: res.eventReminders,
        });
        if (res.profileVisibility) {
          setVisibility(res.profileVisibility);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        showToast(
          err instanceof Error ? err.message : 'Could not load settings.',
          'error',
        );
      })
      .finally(() => {
        if (!cancelled) setPrefsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, showToast]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      showToast('Name must be at least 2 characters.', 'error');
      return;
    }
    setSavingName(true);
    try {
      await updateProfile({name: trimmed});
      showToast('Account name updated.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not update name.',
        'error',
      );
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await apiRequest('/api/settings/password', {
        method: 'PUT',
        token,
        body: {currentPassword, newPassword},
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update password.';
      setPasswordError(msg);
      showToast(msg, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleToggleSetting = async (key: keyof NotificationSettings) => {
    if (!token || savingToggle) return;
    const prev = notifSettings;
    const nextValue = !prev[key];
    setNotifSettings({...prev, [key]: nextValue});
    setSavingToggle(key);
    try {
      const res = await apiRequest<NotificationSettingsResponse>(
        '/api/settings/notifications',
        {
          method: 'PUT',
          token,
          body: {[key]: nextValue},
        },
      );
      setNotifSettings({
        emailApplicationUpdates: res.emailApplicationUpdates,
        inAppApplicationUpdates: res.inAppApplicationUpdates,
        inAppMessages: res.inAppMessages,
        eventReminders: res.eventReminders,
      });
      showToast('Notification preference saved.', 'success');
    } catch (err) {
      setNotifSettings(prev);
      showToast(
        err instanceof Error ? err.message : 'Could not save preference.',
        'error',
      );
    } finally {
      setSavingToggle(null);
    }
  };

  const handleVisibilityChange = async (next: ProfileVisibility) => {
    if (!token || savingVisibility || next === visibility) return;
    const prev = visibility;
    setVisibility(next);
    setSavingVisibility(true);
    try {
      const res = await apiRequest<{profileVisibility: ProfileVisibility}>(
        '/api/settings/privacy',
        {
          method: 'PUT',
          token,
          body: {profileVisibility: next},
        },
      );
      setVisibility(res.profileVisibility);
      showToast('Privacy setting saved.', 'success');
    } catch (err) {
      setVisibility(prev);
      showToast(
        err instanceof Error ? err.message : 'Could not update privacy setting.',
        'error',
      );
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || deleting) return;
    if (!deletePassword) {
      setDeleteError('Enter your password to confirm.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await apiRequest('/api/settings/account', {
        method: 'DELETE',
        token,
        body: {password: deletePassword},
      });
      setDeleteOpen(false);
      showToast('Your account has been deleted.', 'success');
      logout();
      navigate('/', {replace: true});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not delete account.';
      setDeleteError(msg);
      showToast(msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const tabs: {id: SettingsTab; label: string; icon: typeof UserIcon}[] = [
    {id: 'account', label: 'Account', icon: UserIcon},
    {id: 'notifications', label: 'Notifications', icon: Shield},
    ...(role === 'volunteer'
      ? [{id: 'privacy' as const, label: 'Privacy', icon: Eye}]
      : []),
    {id: 'danger', label: 'Danger zone', icon: Trash2},
  ];

  return (
    <AppShell role={role} maxWidthClass="max-w-4xl">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div>
          <h1 className="distressed-headline font-display text-4xl sm:text-5xl uppercase text-white tracking-tight leading-none">
            {role === 'coordinator' ? 'Account settings' : 'Settings'}
          </h1>
          <p className="font-body text-sm text-[#CBD5E1] mt-1.5">
            {role === 'coordinator'
              ? 'Manage your account, notification rules, and security controls.'
              : 'Manage your account, notification preferences, and profile visibility.'}
          </p>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] border border-white/15 p-1 self-start overflow-x-auto max-w-full"
        >
          {tabs.map(({id, label, icon: Icon}) => {
            const active = activeTab === id;
            const isDanger = id === 'danger';
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-label text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? isDanger
                      ? 'bg-[#FEE2E2] text-[#B91C1C] shadow-sm'
                      : 'bg-white text-[#07122E] shadow-sm'
                    : isDanger
                      ? 'text-[#FCA5A5] hover:text-white'
                      : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Account Tab */}
        {activeTab === 'account' ? (
          <div className="flex flex-col gap-5">
            <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-5">
              <div>
                <h2 className="font-title text-lg font-semibold text-[#07122E]">
                  Account details
                </h2>
                <p className="font-body text-sm text-[#5B6B8C] mt-0.5">
                  Update your display name. Your sign-in email is read-only.
                </p>
              </div>

              <form onSubmit={(e) => void handleSaveName(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="settings-name"
                    className="font-label text-xs font-semibold text-[#0B1D4D]"
                  >
                    Full name
                  </label>
                  <input
                    id="settings-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="settings-email"
                    className="font-label text-xs font-semibold text-[#5B6B8C]"
                  >
                    Email address (read-only)
                  </label>
                  <input
                    id="settings-email"
                    type="email"
                    readOnly
                    value={user?.email || ''}
                    className="w-full rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-2.5 font-body text-sm text-[#64748B] cursor-not-allowed"
                  />
                </div>

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingName || nameInput.trim() === (user?.name || '')}
                    className="rounded-full bg-[#0B1D4D] text-white hover:bg-[#1D4ED8] px-5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {savingName ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            </section>

            <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col gap-5">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-full bg-[#EAF4FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-title text-lg font-semibold text-[#07122E]">
                    Change password
                  </h2>
                  <p className="font-body text-sm text-[#5B6B8C] mt-0.5">
                    Use at least 8 characters. You will need your current password to save.
                  </p>
                </div>
              </div>

              <form onSubmit={(e) => void handleChangePassword(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 flex flex-col gap-1.5 max-w-md">
                  <label
                    htmlFor="settings-current-password"
                    className="font-label text-xs font-semibold text-[#0B1D4D]"
                  >
                    Current password
                  </label>
                  <input
                    id="settings-current-password"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (passwordError) setPasswordError('');
                    }}
                    className="w-full rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="settings-new-password"
                    className="font-label text-xs font-semibold text-[#0B1D4D]"
                  >
                    New password
                  </label>
                  <input
                    id="settings-new-password"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordError) setPasswordError('');
                    }}
                    className="w-full rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="settings-confirm-password"
                    className="font-label text-xs font-semibold text-[#0B1D4D]"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="settings-confirm-password"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordError) setPasswordError('');
                    }}
                    className="w-full rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
                  />
                </div>

                {passwordError ? (
                  <div
                    role="alert"
                    className="sm:col-span-2 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-4 py-2.5 flex items-center gap-2 text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
                    <span>{passwordError}</span>
                  </div>
                ) : null}

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="rounded-full bg-[#0B1D4D] text-white hover:bg-[#1D4ED8] px-5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingPassword ? 'Updating…' : 'Update password'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        ) : null}

        {/* Notifications Tab */}
        {activeTab === 'notifications' ? (
          <section className="rounded-3xl bg-white text-[#0B1D4D] shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E2E8F0]">
              <h2 className="font-title text-lg font-semibold text-[#07122E]">
                Notification preferences
              </h2>
              <p className="font-body text-sm text-[#5B6B8C] mt-0.5">
                Choose when VolunteerHub alerts you about applications, messages, and events.
              </p>
            </div>

            {prefsLoading ? (
              <div className="p-6 space-y-4 animate-pulse">
                {Array.from({length: 4}).map((_, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="h-4 w-48 rounded bg-[#DBEAFE]" />
                      <div className="h-3 w-72 rounded bg-[#EAF4FF]" />
                    </div>
                    <div className="w-6 h-6 rounded-full bg-[#DBEAFE]" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2F7]">
                {NOTIFICATION_OPTIONS.map((opt) => {
                  const enabled = notifSettings[opt.key];
                  const busy = savingToggle === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      disabled={busy}
                      onClick={() => void handleToggleSetting(opt.key)}
                      className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FBFF] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-sm font-semibold text-[#07122E]">
                          {opt.title}
                        </p>
                        <p className="font-body text-xs sm:text-sm text-[#5B6B8C] mt-0.5">
                          {opt.description}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors border ${
                          enabled
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'bg-[#F1F5F9] border-[#CBD5E1] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* Privacy Tab (Volunteers only) */}
        {activeTab === 'privacy' && role === 'volunteer' ? (
          <section className="rounded-3xl bg-white text-[#0B1D4D] shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E2E8F0]">
              <h2 className="font-title text-lg font-semibold text-[#07122E]">
                Profile visibility
              </h2>
              <p className="font-body text-sm text-[#5B6B8C] mt-0.5">
                Control who can view your volunteer profile. Coordinators for events you apply to can always review your application.
              </p>
            </div>
            <div className="divide-y divide-[#EEF2F7]">
              {VISIBILITY_OPTIONS.map((opt) => {
                const selected = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={savingVisibility}
                    onClick={() => void handleVisibilityChange(opt.value)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F8FBFF] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-sm font-semibold text-[#07122E]">
                        {opt.title}
                      </p>
                      <p className="font-body text-xs sm:text-sm text-[#5B6B8C] mt-0.5">
                        {opt.description}
                      </p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors border ${
                        selected
                          ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                          : 'bg-[#F1F5F9] border-[#CBD5E1] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Danger Zone Tab */}
        {activeTab === 'danger' ? (
          <section className="rounded-3xl bg-white text-[#0B1D4D] p-6 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-title text-lg font-semibold text-[#B91C1C]">
                Danger zone
              </h2>
              <p className="font-body text-sm text-[#5B6B8C] mt-1">
                {role === 'coordinator'
                  ? 'Permanently delete your account, organisation profile, and events with no applications. Events with active applications must be resolved first.'
                  : 'Permanently delete your account, volunteer profile, applications, saved events, messages, and notifications. This cannot be undone.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeletePassword('');
                setDeleteError('');
                setDeleteOpen(true);
              }}
              className="self-start sm:self-center shrink-0 rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#DC2626] hover:text-white px-5 py-2.5 font-label text-xs font-semibold transition-colors cursor-pointer"
            >
              Delete account
            </button>
          </section>
        ) : null}
      </div>

      {/* Password Confirm Delete Account Modal */}
      <Modal
        open={deleteOpen}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
        title="Delete account?"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={(e) => void handleDeleteAccount(e)} className="flex flex-col gap-4">
          <p className="font-body text-sm text-[#5B6B8C] leading-relaxed">
            This will permanently delete <span className="font-semibold text-[#0B1D4D]">{user?.email}</span> and all associated records. Enter your password to confirm.
          </p>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="delete-account-password"
              className="font-label text-xs font-semibold text-[#0B1D4D]"
            >
              Password
            </label>
            <input
              id="delete-account-password"
              type="password"
              required
              autoFocus
              value={deletePassword}
              onChange={(e) => {
                setDeletePassword(e.target.value);
                if (deleteError) setDeleteError('');
              }}
              placeholder="Enter your password"
              className="w-full rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20"
            />
          </div>

          {deleteError ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
              className="rounded-full border border-[#C9D6EA] bg-white text-[#0B1D4D] px-4 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting || !deletePassword}
              className="rounded-full bg-[#DC2626] text-white hover:bg-[#B91C1C] px-5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
