import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {AlertCircle, ChevronDown, UserMinus, X} from 'lucide-react';

const REJECT_REASONS = [
  'Event capacity reached',
  'Availability does not match shift times',
  'Missing required skill or experience',
  'Found a closer role fit for this event',
  'Other',
];

function buildPoliteMessage(name: string, eventTitle: string, reason: string, isBulk: boolean) {
  const greeting = isBulk ? 'Hi there,' : `Hi ${name.split(' ')[0] || name},`;
  const reasonLine =
    reason && reason !== 'Other'
      ? ` ${reason}.`
      : '';
  return `${greeting} thank you so much for applying to ${eventTitle}. We are unable to offer you a spot this time.${reasonLine} We truly appreciate your willingness to help and hope to see you at a future drive.`;
}

export interface RejectConfirmModalProps {
  open: boolean;
  onClose: () => void;
  applicantName: string;
  eventTitle: string;
  confirming: boolean;
  isBulk?: boolean;
  bulkCount?: number;
  onConfirm: (message: string) => Promise<void>;
}

/**
 * Pixel-faithful Reject Applicant? confirmation dialog matching the VolunteerHub design.
 */
export function RejectConfirmModal({
  open,
  onClose,
  applicantName,
  eventTitle,
  confirming,
  isBulk = false,
  bulkCount = 0,
  onConfirm,
}: RejectConfirmModalProps) {
  const [reason, setReason] = useState('');
  const [sendPoliteMessage, setSendPoliteMessage] = useState(true);
  const [customMessage, setCustomMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('');
    setSendPoliteMessage(true);
    setCustomMessage(buildPoliteMessage(applicantName, eventTitle, '', isBulk));
    setError('');
  }, [open, applicantName, eventTitle, isBulk]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirming) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, confirming, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleReasonChange = (nextReason: string) => {
    setReason(nextReason);
    if (sendPoliteMessage) {
      setCustomMessage(buildPoliteMessage(applicantName, eventTitle, nextReason, isBulk));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirming) return;
    setError('');
    try {
      const msg = sendPoliteMessage ? customMessage.trim() : '';
      await onConfirm(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject applicant.');
    }
  };

  const titleText = isBulk ? `Reject ${bulkCount} applicants?` : 'Reject applicant?';
  const subtitleText = isBulk
    ? `${bulkCount} selected applicants · ${eventTitle}`
    : `${applicantName} · ${eventTitle}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#07122E]/80 backdrop-blur-sm"
        onClick={() => {
          if (!confirming) onClose();
        }}
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 my-auto w-full max-w-md rounded-3xl bg-white text-[#0B1D4D] border border-[#C9D6EA] p-6 shadow-[0_28px_60px_-12px_rgba(7,18,46,0.65)] flex flex-col gap-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#FEE2E2] text-[#DC2626] shrink-0">
              <UserMinus className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="reject-modal-title"
                className="font-display text-2xl uppercase tracking-tight text-[#07122E] leading-tight"
              >
                {titleText}
              </h2>
              <p className="font-body text-xs sm:text-sm text-[#5B6B8C] mt-0.5 truncate">
                {subtitleText}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={confirming}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-[#DBEAFE] bg-white text-[#5B6B8C] hover:bg-[#EAF4FF] hover:text-[#07122E] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-sm text-[#475569] leading-relaxed">
          {isBulk ? (
            <>
              This will mark <span className="font-semibold text-[#0B1D4D]">{bulkCount} selected applications</span> as{' '}
              <span className="font-semibold text-[#B91C1C]">Rejected</span> and remove them from active review.
            </>
          ) : (
            <>
              This will mark {applicantName}&apos;s application as{' '}
              <span className="font-semibold text-[#B91C1C]">Rejected</span> and remove them from active review.
            </>
          )}
        </p>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="reject-reason-select"
            className="font-label text-xs font-medium text-[#5B6B8C]"
          >
            Reason (optional)
          </label>
          <div className="relative">
            <select
              id="reject-reason-select"
              value={reason}
              onChange={(e) => handleReasonChange(e.target.value)}
              className="w-full appearance-none rounded-full border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-2.5 pr-10 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 cursor-pointer"
            >
              <option value="">Select a reason (optional)...</option>
              {REJECT_REASONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#5B6B8C] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendPoliteMessage}
              onChange={(e) => setSendPoliteMessage(e.target.checked)}
              className="w-4 h-4 rounded border-[#C9D6EA] text-[#1D4ED8] accent-[#1D4ED8] cursor-pointer"
            />
            <span className="font-body text-sm text-[#0B1D4D]">
              Send polite &ldquo;Sorry, not this time&rdquo; message
            </span>
          </label>

          {sendPoliteMessage ? (
            <textarea
              rows={3}
              maxLength={1000}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              aria-label="Rejection message"
              className="w-full rounded-2xl border border-[#C9D6EA] bg-[#F8FBFF] px-3.5 py-2.5 font-body text-xs sm:text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 resize-y"
            />
          ) : null}
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EEF2F7]">
          <button
            type="button"
            disabled={confirming}
            onClick={onClose}
            className="rounded-full border border-[#C9D6EA] bg-white text-[#0B1D4D] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={confirming}
            className="rounded-full bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#DC2626] hover:text-white px-5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {confirming ? 'Rejecting…' : 'Reject'}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
