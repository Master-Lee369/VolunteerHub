import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Mail,
  MapPin,
  RefreshCw,
  X,
} from 'lucide-react';
import {Avatar} from '../ui/Avatar';
import {StatusPill} from '../ui/StatusPill';
import {apiRequest} from '../../lib/api';
import {useAuth} from '../../context/AuthContext';
import {useToast} from '../../context/ToastContext';
import type {
  ApplicationStatus,
  CoordinatorApplicantDetail,
  CoordinatorApplicantDetailResponse,
  CoordinatorApplicationNotesUpdateResponse,
} from '../../types';

type DrawerTab = 'profile' | 'experience' | 'application' | 'notes';

const STATUS_SELECT_STYLES: Record<ApplicationStatus, string> = {
  Reviewing: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  Shortlisted: 'bg-[#EDE9FE] text-[#6D28D9] border-[#C4B5FD]',
  Accepted: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
  Rejected: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]',
};

const ALL_STATUSES: ApplicationStatus[] = [
  'Reviewing',
  'Shortlisted',
  'Accepted',
  'Rejected',
];

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export interface ApplicantDrawerProps {
  applicantId: string | null;
  onClose: () => void;
  currentIndex: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
  isFull: boolean;
  /** Increment when parent updates status externally to refresh statusHistory. */
  refreshKey?: number;
  onRequestStatusChange: (
    detail: CoordinatorApplicantDetail,
    nextStatus: ApplicationStatus,
  ) => void;
  onRequestSendMessage: (detail: CoordinatorApplicantDetail) => void;
  onNotesSaved: (applicationId: string, notes: string) => void;
  onDetailLoaded?: (detail: CoordinatorApplicantDetail) => void;
}

export function ApplicantDrawer({
  applicantId,
  onClose,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  isFull,
  refreshKey = 0,
  onRequestStatusChange,
  onRequestSendMessage,
  onNotesSaved,
  onDetailLoaded,
}: ApplicantDrawerProps) {
  const {token} = useAuth();
  const {showToast} = useToast();

  const [detail, setDetail] = useState<CoordinatorApplicantDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<DrawerTab>('profile');

  const [notesDraft, setNotesDraft] = useState('');
  const [lastSavedNotes, setLastSavedNotes] = useState('');
  const [notesState, setNotesState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const activeIdRef = useRef<string | null>(null);

  const loadDetail = async (id: string) => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<CoordinatorApplicantDetailResponse>(
        `/api/coordinator/applications/${encodeURIComponent(id)}`,
        {token},
      );
      if (activeIdRef.current !== id) return;
      setDetail(res.application);
      setNotesDraft(res.application.notes || '');
      setLastSavedNotes(res.application.notes || '');
      setNotesState('idle');
      onDetailLoaded?.(res.application);
    } catch (err) {
      if (activeIdRef.current !== id) return;
      setError(err instanceof Error ? err.message : 'Could not load applicant details.');
    } finally {
      if (activeIdRef.current === id) setLoading(false);
    }
  };

  useEffect(() => {
    activeIdRef.current = applicantId;
    if (!applicantId) {
      setDetail(null);
      setError('');
      return;
    }
    void loadDetail(applicantId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicantId, token, refreshKey]);

  useEffect(() => {
    if (!applicantId) return;
    setActiveTab('profile');
  }, [applicantId]);

  useEffect(() => {
    if (!applicantId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [applicantId, onClose]);

  if (!applicantId || typeof document === 'undefined') return null;

  const saveNotes = async (valueToSave: string, force = false) => {
    if (!token || !detail) return;
    if (!force && valueToSave === lastSavedNotes) return;
    const targetId = detail.id;
    setNotesState('saving');
    try {
      const res = await apiRequest<CoordinatorApplicationNotesUpdateResponse>(
        `/api/coordinator/applications/${encodeURIComponent(targetId)}/notes`,
        {
          method: 'PATCH',
          token,
          body: {notes: valueToSave},
        },
      );
      if (activeIdRef.current === targetId) {
        setLastSavedNotes(res.application.notes);
        setDetail((prev) =>
          prev && prev.id === targetId
            ? {...prev, notes: res.application.notes, updatedAt: res.application.updatedAt}
            : prev,
        );
        setNotesState('saved');
      }
      onNotesSaved(targetId, res.application.notes);
    } catch (err) {
      if (activeIdRef.current === targetId) setNotesState('error');
      showToast(err instanceof Error ? err.message : 'Could not save notes.', 'error');
    }
  };

  const canPrev = currentIndex > 0;
  const canNext = currentIndex >= 0 && currentIndex < totalCount - 1;
  const acceptDisabled = !detail || (isFull && detail.status !== 'Accepted');
  const matchedSet = new Set(
    (detail?.matchedSkills || []).map((s) => s.trim().toLowerCase()),
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Applicant details"
    >
      <div
        className="fixed inset-0 bg-[#07122E]/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 h-full w-full sm:w-[480px] bg-white text-[#0B1D4D] border-l border-[#C9D6EA] shadow-[0_0_60px_rgba(7,18,46,0.55)] flex flex-col">
        {/* Top Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#EEF2F7] shrink-0">
          {loading && !detail ? (
            <div className="animate-pulse flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#DBEAFE]" />
              <div className="flex-1 space-y-2">
                <div className="h-5 w-40 rounded bg-[#DBEAFE]" />
                <div className="h-3 w-28 rounded bg-[#EAF4FF]" />
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="w-9 h-9 rounded-full border border-[#DBEAFE] flex items-center justify-center text-[#5B6B8C]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : detail ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar
                    name={detail.volunteer.name}
                    src={detail.volunteer.avatar}
                    size="lg"
                    tone="navy"
                    bordered={false}
                    className="w-12 h-12 text-sm shadow-none"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-2xl uppercase tracking-tight text-[#07122E] leading-none truncate">
                        {detail.volunteer.name}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium shrink-0 ${
                          detail.matchPercent >= 80
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#DBEAFE] text-[#1D4ED8]'
                        }`}
                      >
                        {detail.matchPercent}% match
                      </span>
                    </div>
                    <p className="font-body text-xs text-[#5B6B8C] mt-1.5 flex items-center gap-1.5 flex-wrap">
                      <MapPin className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                      <span>{detail.volunteer.city || 'Location not shared'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Applied {formatShortDate(detail.createdAt)}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#DBEAFE] bg-white text-[#5B6B8C] hover:bg-[#EAF4FF] hover:text-[#07122E] transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Application Status Select Row */}
              <div className="flex items-center justify-between gap-3">
                <span className="font-label text-xs font-medium text-[#5B6B8C]">
                  Application status
                </span>
                <div className="relative">
                  <select
                    aria-label="Application status"
                    value={detail.status}
                    onChange={(e) => {
                      const next = e.target.value as ApplicationStatus;
                      if (next === detail.status) return;
                      onRequestStatusChange(detail, next);
                    }}
                    className={`appearance-none rounded-full border pl-3.5 pr-8 py-1 font-label text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 ${STATUS_SELECT_STYLES[detail.status]}`}
                  >
                    {ALL_STATUSES.map((statusOption) => {
                      const optionFull =
                        statusOption === 'Accepted' && isFull && detail.status !== 'Accepted';
                      return (
                        <option
                          key={statusOption}
                          value={statusOption}
                          disabled={optionFull}
                        >
                          {optionFull ? `${statusOption} (Event is full)` : statusOption}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown
                    className="w-3.5 h-3.5 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-80"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Drawer Tabs */}
              <div role="tablist" aria-label="Applicant details tabs" className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    {id: 'profile', label: 'Profile'},
                    {id: 'experience', label: 'Experience'},
                    {id: 'application', label: 'Application'},
                    {id: 'notes', label: 'Notes'},
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B1D4D] text-white'
                          : 'text-[#5B6B8C] hover:bg-[#EAF4FF] hover:text-[#0B1D4D]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span className="font-display text-xl uppercase text-[#07122E]">Applicant</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="w-9 h-9 rounded-full border border-[#DBEAFE] flex items-center justify-center text-[#5B6B8C] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading && !detail ? (
            <div className="animate-pulse space-y-4">
              <div className="h-4 w-20 rounded bg-[#DBEAFE]" />
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded bg-[#EAF4FF]" />
                <div className="h-3.5 w-5/6 rounded bg-[#EAF4FF]" />
                <div className="h-3.5 w-2/3 rounded bg-[#EAF4FF]" />
              </div>
              <div className="flex gap-2 pt-2">
                <div className="h-7 w-20 rounded-full bg-[#DBEAFE]" />
                <div className="h-7 w-24 rounded-full bg-[#DBEAFE]" />
                <div className="h-7 w-20 rounded-full bg-[#EAF4FF]" />
              </div>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-[#FEE2E2]/60 border border-[#FECACA] p-5 text-center flex flex-col items-center gap-3">
              <AlertCircle className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
              <p className="font-body text-sm text-[#991B1B]">{error}</p>
              <button
                type="button"
                onClick={() => void loadDetail(applicantId)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#C9D6EA] px-4 py-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:bg-[#EAF4FF] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            </div>
          ) : detail ? (
            <>
              {activeTab === 'profile' ? (
                <div className="flex flex-col gap-5">
                  <div>
                    <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-1.5">
                      Bio
                    </h3>
                    <p className="font-body text-sm text-[#0B1D4D] leading-relaxed">
                      {detail.volunteer.bio || 'No bio added yet.'}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="font-label text-xs font-semibold text-[#5B6B8C]">
                        Skills
                      </h3>
                      <span className="font-label text-[11px] font-medium text-[#1D4ED8]">
                        Highlighted = matches event
                      </span>
                    </div>
                    {detail.volunteer.skills.length === 0 ? (
                      <p className="font-body text-sm text-[#5B6B8C]">No skills listed.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {detail.volunteer.skills.map((skill) => {
                          const matched = matchedSet.has(skill.trim().toLowerCase());
                          return (
                            <span
                              key={skill}
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-xs font-semibold border ${
                                matched
                                  ? 'bg-[#DBEAFE] border-[#1D4ED8]/40 text-[#0B1D4D]'
                                  : 'bg-[#F8FBFF] border-[#C9D6EA] text-[#5B6B8C]'
                              }`}
                            >
                              {matched ? (
                                <Check
                                  className="w-3 h-3 text-[#1D4ED8] stroke-[3]"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span>{skill}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-2">
                      Interests
                    </h3>
                    {detail.volunteer.interests.length === 0 ? (
                      <p className="font-body text-sm text-[#5B6B8C]">No interests listed.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {detail.volunteer.interests.map((interest) => (
                          <span
                            key={interest}
                            className="inline-flex items-center rounded-full px-3 py-1 font-label text-xs font-semibold bg-[#F4F8FF] border border-[#DBEAFE] text-[#0B1D4D]"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-2">
                      Availability
                    </h3>
                    {detail.volunteer.availability.length === 0 ? (
                      <p className="font-body text-sm text-[#5B6B8C]">Not specified.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {detail.volunteer.availability.map((slot) => (
                          <span
                            key={slot}
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-semibold bg-[#DCFCE7] text-[#15803D]"
                          >
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            <span>{slot}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}

              {activeTab === 'experience' ? (
                <div className="flex flex-col gap-4">
                  <h3 className="font-label text-xs font-semibold text-[#5B6B8C]">
                    Volunteer experience ({detail.volunteer.experience.length})
                  </h3>
                  {detail.volunteer.experience.length === 0 ? (
                    <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] p-5 text-center">
                      <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                        First-time volunteer
                      </p>
                      <p className="font-body text-xs text-[#5B6B8C] mt-1">
                        This applicant hasn&apos;t added previous volunteer roles yet.
                      </p>
                    </div>
                  ) : (
                    <ol className="relative border-l-2 border-[#DBEAFE] pl-5 space-y-5 ml-2">
                      {detail.volunteer.experience.map((item, idx) => (
                        <li key={`${item.organisation}-${item.year}-${idx}`} className="relative">
                          <span
                            className="absolute -left-[27px] top-1 w-3 h-3 rounded-full bg-[#1D4ED8] border-2 border-white shadow-sm"
                            aria-hidden="true"
                          />
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-title text-sm font-semibold text-[#0B1D4D]">
                              {item.role}
                            </p>
                            <span className="font-mono text-[11px] text-[#5B6B8C] shrink-0">
                              {item.year}
                            </span>
                          </div>
                          <p className="font-label text-xs font-medium text-[#1D4ED8] mt-0.5">
                            {item.organisation}
                          </p>
                          {item.description ? (
                            <p className="font-body text-xs sm:text-sm text-[#475569] mt-1.5 leading-relaxed">
                              {item.description}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ) : null}

              {activeTab === 'application' ? (
                <div className="flex flex-col gap-5">
                  <div className="rounded-2xl bg-[#F4F8FF] border border-[#DBEAFE] p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5B6B8C]">
                      <span className="font-label font-semibold text-[#1D4ED8]">
                        Applicant&apos;s message
                      </span>
                      <span className="font-mono text-[11px] inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        {formatShortDate(detail.createdAt)}
                      </span>
                    </div>
                    <p className="font-body text-sm text-[#0B1D4D] leading-relaxed whitespace-pre-wrap">
                      {detail.message || 'No cover note provided with this application.'}
                    </p>
                  </div>

                  <div>
                    <h3 className="font-label text-xs font-semibold text-[#5B6B8C] mb-3">
                      Status history
                    </h3>
                    {detail.statusHistory.length === 0 ? (
                      <p className="font-body text-sm text-[#5B6B8C]">
                        Applied {formatDateTime(detail.createdAt)}.
                      </p>
                    ) : (
                      <ol className="relative border-l-2 border-[#DBEAFE] pl-5 space-y-4 ml-2">
                        {detail.statusHistory.map((entry, idx) => (
                          <li key={`${entry.status}-${entry.at}-${idx}`} className="relative">
                            <span
                              className="absolute -left-[27px] top-1.5 w-3 h-3 rounded-full bg-[#38BDF8] border-2 border-white shadow-sm"
                              aria-hidden="true"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <StatusPill status={entry.status} />
                              <span className="font-mono text-[11px] text-[#5B6B8C]">
                                {formatDateTime(entry.at)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              ) : null}

              {activeTab === 'notes' ? (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="coordinator-private-notes"
                      className="font-label text-xs font-semibold text-[#5B6B8C]"
                    >
                      Private coordinator notes
                    </label>
                    <span className="font-mono text-[11px] text-[#5B6B8C]">
                      {notesState === 'saving'
                        ? 'Saving…'
                        : notesState === 'saved'
                          ? 'Saved'
                          : notesState === 'error'
                            ? 'Save failed'
                            : 'Auto-saves on blur'}
                    </span>
                  </div>
                  <textarea
                    id="coordinator-private-notes"
                    rows={8}
                    maxLength={2000}
                    value={notesDraft}
                    onChange={(e) => {
                      setNotesDraft(e.target.value);
                      if (notesState === 'saved' || notesState === 'error') {
                        setNotesState('idle');
                      }
                    }}
                    onBlur={() => void saveNotes(notesDraft)}
                    placeholder="Add private screening notes, shift preferences, or interview takeaways. Volunteers cannot see these notes."
                    className="w-full rounded-2xl border border-[#C9D6EA] bg-[#F8FBFF] px-4 py-3 font-body text-sm text-[#0B1D4D] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 resize-y"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
                      {notesDraft.length} / 2000
                    </span>
                    <button
                      type="button"
                      disabled={notesState === 'saving' || notesDraft === lastSavedNotes}
                      onClick={() => void saveNotes(notesDraft, true)}
                      className="rounded-full bg-[#EAF4FF] text-[#0B1D4D] hover:bg-[#DBEAFE] px-4 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {notesState === 'saving' ? 'Saving…' : 'Save notes'}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-[#EEF2F7] bg-white shrink-0 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={onPrev}
              className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#5B6B8C] hover:text-[#0B1D4D] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <span className="font-mono text-xs text-[#0B1D4D] tabular-nums">
              {totalCount > 0 && currentIndex >= 0
                ? `${currentIndex + 1} of ${totalCount}`
                : '—'}
            </span>
            <button
              type="button"
              disabled={!canNext}
              onClick={onNext}
              className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-[#0B1D4D] hover:text-[#1D4ED8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Next applicant</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!detail}
                onClick={() => detail && onRequestStatusChange(detail, 'Rejected')}
                className="rounded-full border border-[#FCA5A5] bg-white text-[#B91C1C] hover:bg-[#FEE2E2]/60 px-3.5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={!detail}
                onClick={() => detail && onRequestSendMessage(detail)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D6EA] bg-white text-[#0B1D4D] hover:bg-[#EAF4FF] px-3.5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send message</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!detail || detail.status === 'Shortlisted'}
                onClick={() => detail && onRequestStatusChange(detail, 'Shortlisted')}
                className="rounded-full bg-[#DBEAFE] text-[#0B1D4D] hover:bg-[#BFDBFE] px-3.5 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Shortlist
              </button>
              <button
                type="button"
                disabled={acceptDisabled || detail?.status === 'Accepted'}
                title={acceptDisabled ? 'Event is full' : undefined}
                onClick={() => detail && onRequestStatusChange(detail, 'Accepted')}
                className="rounded-full bg-[#0B1D4D] text-white hover:bg-[#1D4ED8] px-4 py-2 font-label text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Accept
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
