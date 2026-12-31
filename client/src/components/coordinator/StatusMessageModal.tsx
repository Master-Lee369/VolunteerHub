import {useEffect, useMemo, useState} from 'react';
import {AlertCircle, Mail, Send} from 'lucide-react';
import {Modal} from '../ui/Modal';
import {StatusPill} from '../ui/StatusPill';
import type {ApplicationStatus} from '../../types';

interface MessageTemplate {
  id: 'received' | 'shortlisted' | 'accepted' | 'rejected';
  label: string;
  statusHint?: ApplicationStatus;
  buildText: (ctx: {
    recipientName: string;
    eventTitle: string;
    eventDate?: string;
    eventTime?: string;
    eventLocation?: string;
  }) => string;
}

const TEMPLATES: MessageTemplate[] = [
  {
    id: 'received',
    label: 'Application received',
    statusHint: 'Reviewing',
    buildText: ({recipientName, eventTitle}) =>
      `Hi ${recipientName}, thanks for applying to ${eventTitle}! We have received your application and will review it shortly. We will share an update soon.`,
  },
  {
    id: 'shortlisted',
    label: 'Shortlisted',
    statusHint: 'Shortlisted',
    buildText: ({recipientName, eventTitle}) =>
      `Hi ${recipientName}, great news — you have been shortlisted for ${eventTitle}! Our team is finalizing volunteer roles and will confirm next steps shortly.`,
  },
  {
    id: 'accepted',
    label: 'Accepted with joining details',
    statusHint: 'Accepted',
    buildText: ({recipientName, eventTitle, eventDate, eventTime, eventLocation}) => {
      const when = [eventDate, eventTime].filter(Boolean).join(' at ');
      const where = eventLocation ? ` at ${eventLocation}` : '';
      const detail = when || where ? ` Please join us on ${when || 'the event day'}${where}.` : '';
      return `Hi ${recipientName}, welcome aboard! You are confirmed as a volunteer for ${eventTitle}.${detail} Please arrive 15 minutes early for briefing and bring water.`;
    },
  },
  {
    id: 'rejected',
    label: 'Sorry, not this time',
    statusHint: 'Rejected',
    buildText: ({recipientName, eventTitle}) =>
      `Hi ${recipientName}, thank you so much for your interest in volunteering for ${eventTitle}. We are unable to offer you a spot this time, but we truly appreciate your willingness to help and hope to see you at a future drive.`,
  },
];

function defaultTemplateForStatus(status: ApplicationStatus): MessageTemplate['id'] {
  if (status === 'Accepted') return 'accepted';
  if (status === 'Shortlisted') return 'shortlisted';
  if (status === 'Rejected') return 'rejected';
  return 'received';
}

export interface StatusMessageModalProps {
  open: boolean;
  onClose: () => void;
  recipientName: string;
  eventTitle: string;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  /** The status that will be applied on submit (or kept unchanged for Send message). */
  targetStatus: ApplicationStatus;
  /** Whether the modal is changing status vs sending a message on the current status. */
  mode?: 'status' | 'message';
  isFull?: boolean;
  bulkCount?: number;
  sending: boolean;
  onSend: (message: string, status: ApplicationStatus) => Promise<void>;
}

const MAX_LENGTH = 1000;

export function StatusMessageModal({
  open,
  onClose,
  recipientName,
  eventTitle,
  eventDate,
  eventTime,
  eventLocation,
  targetStatus,
  mode = 'status',
  isFull = false,
  bulkCount,
  sending,
  onSend,
}: StatusMessageModalProps) {
  const [selectedTemplateId, setSelectedTemplateId] =
    useState<MessageTemplate['id']>('received');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isBulk = typeof bulkCount === 'number' && bulkCount > 1;
  const greetingName = isBulk ? 'there' : recipientName.split(' ')[0] || recipientName;

  const templateContext = useMemo(
    () => ({
      recipientName: greetingName,
      eventTitle,
      eventDate,
      eventTime,
      eventLocation,
    }),
    [greetingName, eventTitle, eventDate, eventTime, eventLocation],
  );

  useEffect(() => {
    if (!open) return;
    const defaultId = defaultTemplateForStatus(targetStatus);
    const tpl = TEMPLATES.find((t) => t.id === defaultId) ?? TEMPLATES[0];
    setSelectedTemplateId(tpl.id);
    setMessage(tpl.buildText(templateContext));
    setError('');
  }, [open, targetStatus, templateContext]);

  const applyTemplate = (tpl: MessageTemplate) => {
    setSelectedTemplateId(tpl.id);
    setMessage(tpl.buildText(templateContext));
    setError('');
  };

  const blockedByCapacity = mode === 'status' && targetStatus === 'Accepted' && isFull;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockedByCapacity || sending) return;
    const trimmed = message.trim();
    if (mode === 'message' && !trimmed) {
      setError('Write a message before sending.');
      return;
    }
    setError('');
    try {
      await onSend(trimmed, targetStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    }
  };

  const heading =
    mode === 'message'
      ? isBulk
        ? `Message ${bulkCount} applicants`
        : `Message ${recipientName}`
      : targetStatus === 'Accepted'
        ? isBulk
          ? `Accept ${bulkCount} applicants`
          : 'Accept applicant'
        : targetStatus === 'Shortlisted'
          ? isBulk
            ? `Shortlist ${bulkCount} applicants`
            : 'Shortlist applicant'
          : 'Update status & message';

  const submitLabel =
    mode === 'message'
      ? sending
        ? 'Sending…'
        : isBulk
          ? `Send to ${bulkCount}`
          : 'Send message'
      : targetStatus === 'Accepted'
        ? sending
          ? 'Accepting…'
          : 'Accept & send'
        : targetStatus === 'Shortlisted'
          ? sending
            ? 'Shortlisting…'
            : 'Shortlist & send'
          : sending
            ? 'Saving…'
            : 'Save & send';

  return (
    <Modal open={open} onClose={onClose} title={heading} maxWidthClass="max-w-lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#DBEAFE] text-[#1D4ED8] shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-title text-sm font-semibold text-[#0B1D4D] truncate">
                {isBulk ? `${bulkCount} selected applicants` : recipientName}
              </p>
              <p className="font-body text-xs text-[#5B6B8C] truncate">{eventTitle}</p>
            </div>
          </div>
          {mode === 'status' ? <StatusPill status={targetStatus} /> : null}
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-label text-xs font-semibold text-[#0B1D4D]">
            Templates
          </span>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className={`rounded-full px-3 py-1.5 font-label text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B1D4D] text-white border-[#0B1D4D]'
                      : 'bg-white text-[#0B1D4D] border-[#C9D6EA] hover:bg-[#EAF4FF]'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="status-message-textarea"
              className="font-label text-xs font-semibold text-[#0B1D4D]"
            >
              Message to volunteer {mode === 'status' ? '(optional)' : ''}
            </label>
            <span className="font-mono text-[11px] text-[#5B6B8C] tabular-nums">
              {message.length} / {MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="status-message-textarea"
            rows={5}
            maxLength={MAX_LENGTH}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError('');
            }}
            placeholder="Write a helpful update for the volunteer..."
            className="w-full rounded-2xl border border-[#C9D6EA] bg-white px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 resize-y"
          />
          <p className="font-body text-xs text-[#5B6B8C]">
            Volunteers see this update in their notifications and on My applications.
          </p>
        </div>

        {blockedByCapacity ? (
          <div
            role="alert"
            className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
            <span>Event is full. Increase volunteer spots before accepting more applicants.</span>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-full border border-[#C9D6EA] bg-white text-[#0B1D4D] px-4 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending || blockedByCapacity}
            title={blockedByCapacity ? 'Event is full' : undefined}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-5 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{submitLabel}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
