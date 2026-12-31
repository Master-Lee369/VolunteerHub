import {useEffect, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  MapPin,
  Users,
  Zap,
} from 'lucide-react';
import {Avatar, Modal, StatusPill} from '../ui';
import {useAuth} from '../../context/AuthContext';
import {apiRequest, ApiError} from '../../lib/api';
import {extractCity, formatEventChipDate} from '../../lib/events';
import type {
  ApplicationStatus,
  ApplyToEventResponse,
  EventDetailItem,
  VolunteerProfile,
} from '../../types';

const MAX_MESSAGE_LENGTH = 500;
const FALLBACK_GRADIENT =
  'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)';

interface ApplyEventModalProps {
  open: boolean;
  onClose: () => void;
  event: EventDetailItem;
  profile: VolunteerProfile | null;
  profileLoading?: boolean;
  isDeadlinePassed?: boolean;
  onApplied: (result: {
    applicationId: string;
    status: ApplicationStatus;
  }) => void;
  onApplyError?: (message: string) => void;
}

/**
 * Apply modal and inline post-submit success screen for /events/:id.
 * Submits to POST /api/events/:id/apply with clear handling for incomplete profile,
 * full event, passed deadline, and duplicate applications.
 */
export function ApplyEventModal({
  open,
  onClose,
  event,
  profile,
  profileLoading = false,
  isDeadlinePassed = false,
  onApplied,
  onApplyError,
}: ApplyEventModalProps) {
  const {token, user} = useAuth();

  const [message, setMessage] = useState('');
  const [confirmedAvailability, setConfirmedAvailability] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedStatus, setSubmittedStatus] = useState<ApplicationStatus | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (open) {
      setMessage('');
      setConfirmedAvailability(false);
      setSubmitting(false);
      setSubmitError('');
      setSubmittedStatus(null);
      setThumbFailed(false);
    }
  }, [open, event.id]);

  const missingSkills = !profileLoading && profile !== null && profile.skills.length === 0;
  const isEventFull = event.spotsLeft <= 0;
  const errorLower = submitError.toLowerCase();
  const isProfileIncompleteError =
    missingSkills || errorLower.includes('complete your profile');

  const canShowThumb =
    Boolean(event.coverImage) && event.coverImageExists !== false && !thumbFailed;
  const city = extractCity(event.location);
  const displayName = profile?.name || user?.name || 'Volunteer';
  const displayAvatar = profile?.avatar || user?.avatar || undefined;
  const topSkills = profile?.skills?.slice(0, 4) ?? [];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (isDeadlinePassed) {
      setSubmitError('The application deadline for this event has passed.');
      return;
    }
    if (isEventFull) {
      setSubmitError('This event has no spots left.');
      return;
    }
    if (missingSkills) {
      setSubmitError('Complete your profile first');
      return;
    }
    if (!confirmedAvailability) {
      setSubmitError('Please confirm that you are available for the event shift.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await apiRequest<ApplyToEventResponse>(
        `/api/events/${encodeURIComponent(event.id)}/apply`,
        {
          method: 'POST',
          token,
          body: {message: message.trim()},
        },
      );
      setSubmittedStatus(res.application.status);
      onApplied({
        applicationId: res.application.id,
        status: res.application.status,
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not submit your application. Please try again.';
      setSubmitError(msg);
      onApplyError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={submittedStatus ? undefined : 'Apply as volunteer'}
      maxWidthClass="max-w-xl"
    >
      {submittedStatus ? (
        <div className="flex flex-col items-center text-center gap-5 py-2">
          <div className="w-16 h-16 rounded-full bg-[#DCFCE7] border-4 border-[#EAF4FF] flex items-center justify-center text-[#15803D] shadow-sm">
            <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center gap-2">
            <StatusPill status={submittedStatus} className="px-3.5 py-1 text-xs" />
            <h2 className="font-display text-3xl uppercase tracking-tight text-[#07122E]">
              Application sent!
            </h2>
            <p className="font-body text-sm text-[#5B6B8C] max-w-md leading-relaxed">
              We&apos;ve sent your application to{' '}
              <span className="font-semibold text-[#0B1D4D]">
                {event.organiser.name}
              </span>
              . You&apos;ll see updates and any coordinator messages right in My applications.
            </p>
          </div>

          {/* Mini Event Recap */}
          <div className="w-full rounded-2xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5]/70 border border-[#C9D6EA] p-3.5 flex items-center gap-3.5 text-left">
            <div
              className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-white"
              style={{background: event.coverFallbackGradient || FALLBACK_GRADIENT}}
            >
              {canShowThumb ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  onError={() => setThumbFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0 flex flex-col gap-0.5">
              <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                {event.title}
              </p>
              <p className="font-mono text-xs text-[#1D4ED8] truncate">
                {formatEventChipDate(event.date)} · {event.startTime}
              </p>
              <p className="font-body text-xs text-[#5B6B8C] truncate">{event.location}</p>
            </div>
          </div>

          <div className="w-full flex flex-col sm:flex-row items-center gap-3 pt-1">
            <Link
              to="/my-applications"
              onClick={onClose}
              className="w-full sm:flex-1 rounded-full bg-[#0B1D4D] text-white py-3 px-5 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors text-center shadow-sm"
            >
              View my applications
            </Link>
            <Link
              to="/explore"
              onClick={onClose}
              className="w-full sm:flex-1 rounded-full bg-[#EAF4FF] text-[#07122E] border border-[#C9D6EA] py-3 px-5 font-label text-sm font-semibold hover:bg-[#DBEAFE] transition-colors text-center"
            >
              Find more events
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Event Summary */}
          <div className="rounded-2xl bg-[#F8FBFF] border border-[#C9D6EA] p-3.5 flex items-center gap-3.5">
            <div
              className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-[#C9D6EA]"
              style={{background: event.coverFallbackGradient || FALLBACK_GRADIENT}}
            >
              {canShowThumb ? (
                <img
                  src={event.coverImage}
                  alt={event.title}
                  onError={() => setThumbFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0 flex flex-col gap-1">
              <p className="font-title text-base font-semibold text-[#0B1D4D] truncate">
                {event.title}
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#5B6B8C]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  {formatEventChipDate(event.date)} · {event.startTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  {city}
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  {event.spotsLeft} spots left
                </span>
              </div>
            </div>
          </div>

          {/* Volunteer Profile Summary */}
          <div className="rounded-2xl bg-gradient-to-b from-[#EAF4FF] to-[#BFE0F5]/60 border border-[#BAE6FD] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  name={displayName}
                  src={displayAvatar}
                  size="lg"
                  tone="navy"
                />
                <div className="min-w-0">
                  <p className="font-label text-xs font-medium text-[#1D4ED8]">
                    Applying as
                  </p>
                  <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                    {displayName}
                  </p>
                </div>
              </div>
              <Link
                to="/profile"
                onClick={onClose}
                className="font-label text-xs font-semibold text-[#1D4ED8] hover:underline shrink-0"
              >
                Edit profile
              </Link>
            </div>

            {profileLoading ? (
              <div className="h-6 w-48 rounded-full bg-white/60 animate-pulse" />
            ) : topSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {topSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-white border border-[#C9D6EA] px-2.5 py-0.5 font-label text-[11px] font-semibold text-[#0B1D4D]"
                  >
                    {skill}
                  </span>
                ))}
                {profile && profile.skills.length > topSkills.length ? (
                  <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 font-mono text-[11px] text-[#1D4ED8]">
                    +{profile.skills.length - topSkills.length} more
                  </span>
                ) : null}
              </div>
            ) : (
              <p className="font-body text-xs text-[#B91C1C]">
                Add at least one skill on your profile before applying.
              </p>
            )}
          </div>

          {/* Inline Error / Blocking State Banner */}
          {submitError ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[#991B1B]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-xs sm:text-sm">{submitError}</p>
              </div>
              {isProfileIncompleteError ? (
                <Link
                  to="/onboarding"
                  onClick={onClose}
                  className="self-start sm:self-center shrink-0 rounded-full bg-[#0B1D4D] text-white px-3.5 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
                >
                  Complete profile
                </Link>
              ) : null}
            </div>
          ) : user?.role !== 'volunteer' ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] p-3.5 flex items-start gap-2.5 text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-xs sm:text-sm">
                Please sign in with a volunteer account to apply for events.
              </p>
            </div>
          ) : isDeadlinePassed ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] p-3.5 flex items-start gap-2.5 text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-xs sm:text-sm">
                The application deadline for this event has passed. Explore other upcoming events instead.
              </p>
            </div>
          ) : isEventFull ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] p-3.5 flex items-start gap-2.5 text-[#991B1B]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-xs sm:text-sm">
                This event is currently full with no volunteer spots left.
              </p>
            </div>
          ) : missingSkills ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[#991B1B]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-xs sm:text-sm">
                  Complete your profile first by adding your skills.
                </p>
              </div>
              <Link
                to="/onboarding"
                onClick={onClose}
                className="self-start sm:self-center shrink-0 rounded-full bg-[#0B1D4D] text-white px-3.5 py-1.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors"
              >
                Complete profile
              </Link>
            </div>
          ) : null}

          {/* Optional Message */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="apply-message"
                className="font-label text-xs font-semibold text-[#0B1D4D]"
              >
                Why do you want to join?{' '}
                <span className="font-normal text-[#5B6B8C]">(optional)</span>
              </label>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  message.length >= MAX_MESSAGE_LENGTH ? 'text-[#B91C1C]' : 'text-[#5B6B8C]'
                }`}
              >
                {message.length} / {MAX_MESSAGE_LENGTH}
              </span>
            </div>
            <textarea
              id="apply-message"
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE_LENGTH))}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={3}
              placeholder="Share relevant experience, availability notes, or why this cause matters to you..."
              className="w-full rounded-2xl bg-[#F8FBFF] border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] resize-none"
            />
          </div>

          {/* Availability Checkbox */}
          <label className="flex items-start gap-2.5 rounded-2xl bg-[#F8FBFF] border border-[#C9D6EA] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedAvailability}
              onChange={(e) => {
                setConfirmedAvailability(e.target.checked);
                if (submitError) setSubmitError('');
              }}
              className="mt-0.5 h-4 w-4 rounded border-[#94A3B8] text-[#1D4ED8] focus:ring-[#1D4ED8]"
            />
            <span className="font-body text-xs sm:text-sm text-[#334155]">
              I confirm I am available on{' '}
              <span className="font-semibold text-[#0B1D4D]">
                {formatEventChipDate(event.date)}
              </span>{' '}
              ({event.startTime} – {event.endTime}) and can attend in person.
            </span>
          </label>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#EAF4FF] text-[#07122E] border border-[#C9D6EA] px-5 py-2.5 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                !confirmedAvailability ||
                isDeadlinePassed ||
                isEventFull ||
                missingSkills
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#38BDF8] fill-[#38BDF8]" aria-hidden="true" />
              <span>{submitting ? 'Submitting...' : 'Submit application'}</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
