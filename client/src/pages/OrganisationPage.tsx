import {useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CalendarHeart,
  Globe,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {Modal} from '../components/ui/Modal';
import {EventStatusPill} from '../components/coordinator/EventStatusPill';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest} from '../lib/api';
import {
  formatDataUrlSizeKb,
  ORG_LOGO_MAX_BYTES,
  resizeImageToDataUrl,
} from '../lib/imageResize';
import type {
  CoordinatorEvent,
  CoordinatorEventsResponse,
  CoordinatorOrganisation,
  CoordinatorOrganisationResponse,
} from '../types';

function formatShortTileDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'SOON';
  return d
    .toLocaleDateString('en-US', {month: 'short', day: 'numeric'})
    .toUpperCase();
}

function OrgEventTile({event}: {event: CoordinatorEvent}) {
  const [imgFailed, setImgFailed] = useState(false);
  const canShow =
    Boolean(event.coverImage) && event.coverImageExists !== false && !imgFailed;

  return (
    <Link
      to={`/my-events/${event.id}/edit`}
      className="group rounded-3xl bg-white text-[#0B1D4D] overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col hover:-translate-y-0.5 transition-transform duration-150"
    >
      <div className="relative h-48 w-full overflow-hidden">
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background:
              event.coverFallbackGradient ||
              'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)',
          }}
        >
          {canShow ? (
            <img
              src={event.coverImage}
              alt={event.title}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <CalendarHeart className="w-9 h-9 text-white/90" aria-hidden="true" />
          )}
        </div>
        <span className="absolute bottom-3 left-3 rounded-full bg-[#07122E]/85 backdrop-blur-sm px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
          {formatShortTileDate(event.date)}
        </span>
        <div className="absolute top-3 right-3">
          <EventStatusPill status={event.status} />
        </div>
      </div>

      <div className="p-4 flex flex-col gap-1.5">
        <h3 className="font-title text-[17px] font-semibold text-[#0B1D4D] group-hover:text-[#1D4ED8] transition-colors truncate">
          {event.title}
        </h3>
        <p className="font-body text-xs text-[#5B6B8C] truncate">
          {event.isOnline ? 'Online' : event.location || 'Location TBD'} ·{' '}
          {event.volunteersNeeded} volunteers
        </p>
        <p className="font-mono text-[11px] font-medium text-[#15803D] pt-1">
          {event.acceptedCount} confirmed · {event.applicantCount} applied
        </p>
      </div>
    </Link>
  );
}

/**
 * Pixel-faithful /organisation profile matching the VolunteerHub reference screenshot:
 * banner + square logo card + Verified NGO badge + Edit profile modal (logo resized < 200 KB)
 * + stats row + 3-column grid of the coordinator's events.
 */
export function OrganisationPage() {
  const {user, token} = useAuth();
  const {showToast} = useToast();

  const [org, setOrg] = useState<CoordinatorOrganisation | null>(null);
  const [events, setEvents] = useState<CoordinatorEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editLogo, setEditLogo] = useState('');
  const [editError, setEditError] = useState('');
  const [processingLogo, setProcessingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [orgRes, eventsRes] = await Promise.all([
        apiRequest<CoordinatorOrganisationResponse>('/api/coordinator/organisation', {
          token,
        }),
        apiRequest<CoordinatorEventsResponse>('/api/coordinator/events', {token}),
      ]);
      setOrg(orgRes.organisation);
      setEvents(eventsRes.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load organisation profile.',
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalVolunteersConfirmed = useMemo(
    () => events.reduce((sum, ev) => sum + ev.acceptedCount, 0),
    [events],
  );

  const openEditModal = () => {
    if (!org) return;
    setEditName(org.name || '');
    setEditDescription(org.description || '');
    setEditWebsite(org.website || '');
    setEditLogo(org.logo || '');
    setEditError('');
    setEditOpen(true);
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditError('');
    setProcessingLogo(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, {
        maxDimension: 360,
        maxBytes: ORG_LOGO_MAX_BYTES,
        cropSquare: true,
        label: 'Organisation logo',
      });
      setEditLogo(dataUrl);
      showToast(`Logo ready (${formatDataUrlSizeKb(dataUrl)})`, 'info');
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'Could not process this logo file.',
      );
    } finally {
      setProcessingLogo(false);
      if (logoInputRef.current) {
        logoInputRef.current.value = '';
      }
    }
  };

  const handleSaveOrganisation = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setEditError('');

    const trimmedName = editName.trim();
    if (trimmedName.length < 2) {
      setEditError('Organisation name must be at least 2 characters.');
      return;
    }

    const trimmedWebsite = editWebsite.trim();
    if (trimmedWebsite) {
      try {
        const parsed = new URL(trimmedWebsite);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setEditError('Website must start with https:// or http://.');
          return;
        }
      } catch {
        setEditError('Please enter a valid website URL (e.g. https://example.org).');
        return;
      }
    }

    setSaving(true);
    try {
      const res = await apiRequest<CoordinatorOrganisationResponse>(
        '/api/coordinator/organisation',
        {
          method: 'PUT',
          token,
          body: {
            name: trimmedName,
            description: editDescription.trim(),
            website: trimmedWebsite,
            logo: editLogo.trim(),
          },
        },
      );
      setOrg(res.organisation);
      setEditOpen(false);
      showToast('Organisation profile updated.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not update organisation profile.';
      setEditError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const cleanWebsiteLabel = useMemo(() => {
    if (!org?.website) return '';
    try {
      return new URL(org.website).hostname.replace(/^www\./, '');
    } catch {
      return org.website;
    }
  }, [org?.website]);

  return (
    <AppShell role="coordinator" maxWidthClass="max-w-7xl">
      {loading ? (
        <div className="flex flex-col gap-6 animate-pulse">
          <div className="h-80 rounded-3xl bg-white/90" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({length: 3}).map((_, idx) => (
              <div key={idx} className="h-72 rounded-3xl bg-white/80" />
            ))}
          </div>
        </div>
      ) : error ? (
        <section className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
          <AlertCircle className="w-8 h-8 text-[#F87171]" aria-hidden="true" />
          <p className="font-body text-sm text-[#CBD5E1]">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-2 rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </section>
      ) : org ? (
        <div className="flex flex-col gap-8">
          {/* Top White Profile Card */}
          <section className="rounded-3xl bg-white text-[#0B1D4D] overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)]">
            {/* Gradient Cover Banner */}
            <div className="h-32 sm:h-40 bg-gradient-to-r from-[#07122E] via-[#0B2A6F] to-[#1D4ED8] relative overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 w-72 h-72 rounded-full bg-[#38BDF8]/30 blur-3xl"
              />
            </div>

            <div className="px-6 sm:px-8 pb-6 sm:pb-8">
              {/* Row with Overlapping Square Logo + Cleanly Positioned Heading + Edit Button */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-4">
                <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#0B1D4D] border-4 border-white shadow-lg overflow-hidden flex items-center justify-center shrink-0 relative z-10">
                    {org.logo ? (
                      <img
                        src={org.logo}
                        alt={org.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Building2 className="w-10 h-10 text-[#38BDF8]" aria-hidden="true" />
                    )}
                  </div>

                  <div className="pt-1 sm:pb-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h1 className="font-display text-3xl sm:text-4xl uppercase tracking-tight text-[#07122E] leading-none">
                        {org.name}
                      </h1>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-0.5 font-label text-xs font-semibold">
                        <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Verified NGO</span>
                      </span>
                    </div>
                    <p className="font-body text-sm text-[#5B6B8C] mt-1">
                      Managed by {user?.name || 'Coordinator'} · VolunteerHub Organiser
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openEditModal}
                  className="self-start sm:self-end inline-flex items-center gap-1.5 rounded-full bg-[#0B1D4D] text-white px-5 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors shadow-sm cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit profile</span>
                </button>
              </div>

              {/* Description */}
              <p className="font-body text-sm sm:text-[15px] text-[#0B1D4D]/85 max-w-3xl leading-relaxed">
                {org.description ||
                  'Add a short mission statement so volunteers know what your organisation stands for and the impact they will make.'}
              </p>

              {/* Bottom Links + Stats Bar */}
              <div className="mt-6 pt-5 border-t border-[#EEF2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-wrap">
                  {org.website ? (
                    <a
                      href={org.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] border border-[#C9D6EA] px-3.5 py-1.5 font-label text-xs font-medium text-[#0B1D4D] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                      <span>{cleanWebsiteLabel}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FBFF] border border-dashed border-[#C9D6EA] px-3.5 py-1.5 font-label text-xs font-medium text-[#5B6B8C] hover:border-[#1D4ED8] hover:text-[#0B1D4D] transition-colors cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add website</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-5 font-mono text-xs text-[#5B6B8C]">
                  <span>
                    <strong className="text-[#07122E] font-semibold">{events.length}</strong>{' '}
                    event{events.length === 1 ? '' : 's'} hosted
                  </span>
                  <span>
                    <strong className="text-[#07122E] font-semibold">
                      {totalVolunteersConfirmed}
                    </strong>{' '}
                    volunteer{totalVolunteersConfirmed === 1 ? '' : 's'} confirmed
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Events Grid */}
          <section className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl uppercase text-white tracking-tight leading-none">
                Hosted events
              </h2>
              <span className="font-mono text-xs text-[#9FB0D6]">
                Showing {events.length} event{events.length === 1 ? '' : 's'}
              </span>
            </div>

            {events.length === 0 ? (
              <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-3">
                <p className="font-body text-sm text-[#CBD5E1]">
                  No events yet. Host your first volunteer drive to showcase it here.
                </p>
                <Link
                  to="/my-events/new"
                  className="rounded-full bg-white text-[#07122E] px-5 py-2 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors"
                >
                  Create event
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {events.map((ev) => (
                  <OrgEventTile key={ev.id} event={ev} />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* Edit Organisation Modal */}
      <Modal
        open={editOpen}
        onClose={() => {
          if (!saving && !processingLogo) setEditOpen(false);
        }}
        title="Edit organisation"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={(e) => void handleSaveOrganisation(e)} className="flex flex-col gap-4">
          {editError ? (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEE2E2] border border-[#FECACA] p-3 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-xs text-[#991B1B]">{editError}</p>
            </div>
          ) : null}

          {/* Logo Upload */}
          <div>
            <span className="font-label text-xs font-semibold text-[#0B1D4D] block mb-2">
              Organisation logo (auto-resized under 200 KB)
            </span>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#0B1D4D] border border-[#C9D6EA] overflow-hidden flex items-center justify-center shrink-0">
                {editLogo ? (
                  <img
                    src={editLogo}
                    alt="Logo preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Building2 className="w-8 h-8 text-[#38BDF8]" aria-hidden="true" />
                )}
              </div>

              <div className="flex flex-col gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => void handleLogoUpload(e)}
                  className="sr-only"
                  aria-label="Upload organisation logo"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={processingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-4 py-1.5 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {processingLogo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{processingLogo ? 'Processing…' : 'Upload logo'}</span>
                  </button>
                  {editLogo ? (
                    <button
                      type="button"
                      onClick={() => setEditLogo('')}
                      aria-label="Remove logo"
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 font-label text-xs font-semibold text-[#5B6B8C] hover:text-[#B91C1C] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  ) : null}
                </div>
                {editLogo.startsWith('data:') ? (
                  <span className="font-mono text-[11px] text-[#5B6B8C]">
                    Encoded size: {formatDataUrlSizeKb(editLogo)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="org-name"
              className="font-label text-xs font-semibold text-[#0B1D4D] block mb-1.5"
            >
              Organisation name *
            </label>
            <input
              id="org-name"
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={140}
              className="w-full rounded-xl bg-[#F8FBFF] border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div>
            <label
              htmlFor="org-website"
              className="font-label text-xs font-semibold text-[#0B1D4D] block mb-1.5"
            >
              Website (optional)
            </label>
            <input
              id="org-website"
              type="url"
              value={editWebsite}
              onChange={(e) => setEditWebsite(e.target.value)}
              placeholder="https://yourorganisation.org"
              maxLength={300}
              className="w-full rounded-xl bg-[#F8FBFF] border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="org-desc"
                className="font-label text-xs font-semibold text-[#0B1D4D]"
              >
                Description
              </label>
              <span className="font-mono text-[11px] text-[#5B6B8C]">
                {editDescription.length} / 1500
              </span>
            </div>
            <textarea
              id="org-desc"
              rows={4}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder="Share your mission, focus areas, and community impact."
              maxLength={1500}
              className="w-full rounded-xl bg-[#F8FBFF] border border-[#C9D6EA] px-3.5 py-2.5 font-body text-sm text-[#0B1D4D] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditOpen(false)}
              className="rounded-full bg-[#EAF4FF] text-[#0B1D4D] px-5 py-2 font-label text-xs font-semibold hover:bg-[#DBEAFE] transition-colors cursor-pointer disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || processingLogo}
              className="inline-flex items-center gap-2 rounded-full bg-[#0B1D4D] text-white px-6 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : null}
              <span>{saving ? 'Saving…' : 'Save changes'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
