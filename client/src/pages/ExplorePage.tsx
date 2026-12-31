import {useCallback, useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {useSearchParams} from 'react-router-dom';
import {
  Calendar,
  Grid,
  Leaf,
  Map as MapIcon,
  MapPin,
  Search,
  SearchX,
  SlidersHorizontal,
  Stethoscope,
  X,
} from 'lucide-react';
import {AppShell} from '../components/layout/AppShell';
import {ExploreMap} from '../components/explore/ExploreMap';
import {EventCard, EventCardSkeleton} from '../components/ui';
import {useAuth} from '../context/AuthContext';
import {useToast} from '../context/ToastContext';
import {apiRequest, ApiError} from '../lib/api';
import {
  eventItemToCardData,
  getThisMonthRange,
  patchEventListApplicationStatus,
  subscribeApplicationStatusChange,
  toggleSaveEventRequest,
} from '../lib/events';
import type {
  EventItem,
  EventsListResponse,
  EventsMapResponse,
  MapEventItem,
  MetaOptions,
} from '../types';

const PAGE_SIZE = 6;

const CITY_OPTIONS = [
  'Mumbai',
  'Bengaluru',
  'Chennai',
  'Delhi',
  'Pune',
  'Hyderabad',
  'Kolkata',
  'Jaipur',
  'Kochi',
  'Ahmedabad',
] as const;

type SortOption = 'date' | 'newest' | 'spots';

function parseSort(raw: string | null): SortOption {
  if (raw === 'newest' || raw === 'spots' || raw === 'date') return raw;
  return 'date';
}

/**
 * Explore Events page with URL-synced filters, search bar, interactive Map/Grid toggle (?view=map),
 * responsive EventCard grid, skeletons, empty state, and Load More pagination.
 */
export function ExplorePage() {
  const {token} = useAuth();
  const {showToast} = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Derive filter state straight from URL query params (single source of truth)
  const qParam = searchParams.get('q') ?? '';
  const categoryParam = searchParams.get('category') ?? '';
  const locationParam = searchParams.get('location') ?? '';
  const dateFromParam = searchParams.get('dateFrom') ?? '';
  const dateToParam = searchParams.get('dateTo') ?? '';
  const sortParam = parseSort(searchParams.get('sort'));
  const skillsParam = searchParams.get('skills') ?? '';
  const viewMode: 'grid' | 'map' = searchParams.get('view') === 'map' ? 'map' : 'grid';

  const selectedSkills = useMemo(
    () =>
      skillsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsParam],
  );

  // Local input mirror for smooth typing before debounced URL sync
  const [searchInput, setSearchInput] = useState(qParam);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [metaOptions, setMetaOptions] = useState<MetaOptions>({
    skills: [],
    interests: [],
    availability: [],
  });

  const [events, setEvents] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [mapEvents, setMapEvents] = useState<MapEventItem[]>([]);
  const [mapTotal, setMapTotal] = useState(0);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState('');

  const thisMonth = useMemo(() => getThisMonthRange(), []);

  useEffect(() => {
    apiRequest<MetaOptions>('/api/meta/options')
      .then((res) => setMetaOptions(res))
      .catch(() => {
        // Non-fatal: fallback options are still usable from active filters
      });
  }, []);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(updates)) {
            if (!value) {
              next.delete(key);
            } else {
              next.set(key, value);
            }
          }
          return next;
        },
        {replace: true},
      );
    },
    [setSearchParams],
  );

  const buildFilterQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    if (qParam) params.set('q', qParam);
    if (categoryParam) params.set('category', categoryParam);
    if (locationParam) params.set('location', locationParam);
    if (selectedSkills.length > 0) params.set('skills', selectedSkills.join(','));
    if (dateFromParam) params.set('dateFrom', dateFromParam);
    if (dateToParam) params.set('dateTo', dateToParam);
    params.set('sort', sortParam);
    return params;
  }, [qParam, categoryParam, locationParam, selectedSkills, dateFromParam, dateToParam, sortParam]);

  const fetchEvents = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = buildFilterQueryParams();
        params.set('page', String(targetPage));
        params.set('limit', String(PAGE_SIZE));

        const res = await apiRequest<EventsListResponse>(`/api/events?${params.toString()}`, {
          token,
          cache: 'no-store',
        });

        setEvents((prev) => (append ? [...prev, ...res.items] : res.items));
        setTotal(res.total);
        setPage(res.page);
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : 'Could not load events.';
        setError(message);
        showToast(message, 'error');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [buildFilterQueryParams, token, showToast],
  );

  const fetchMapEvents = useCallback(async () => {
    setMapLoading(true);
    setMapError('');
    try {
      const params = buildFilterQueryParams();
      const res = await apiRequest<EventsMapResponse>(
        `/api/events/map?${params.toString()}`,
        {
          token,
          cache: 'no-store',
        },
      );
      setMapEvents(res.items);
      setMapTotal(res.total);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not load map events.';
      setMapError(message);
      showToast(message, 'error');
    } finally {
      setMapLoading(false);
    }
  }, [buildFilterQueryParams, token, showToast]);

  useEffect(() => {
    if (viewMode === 'map') {
      void fetchMapEvents();
    } else {
      void fetchEvents(1, false);
    }
  }, [viewMode, fetchEvents, fetchMapEvents]);

  useEffect(() => {
    return subscribeApplicationStatusChange((eventId, status) => {
      setEvents((prev) => patchEventListApplicationStatus(prev, eventId, status));
      setMapEvents((prev) =>
        prev.map((item) =>
          item._id === eventId ? {...item, applicationStatus: status} : item,
        ),
      );
    });
  }, []);

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      updateParams({q: value.trim() || null});
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    updateParams({q: searchInput.trim() || null});
  };

  const toggleCategory = (category: string) => {
    updateParams({
      category: categoryParam.toLowerCase() === category.toLowerCase() ? null : category,
    });
  };

  const toggleSkill = (skill: string) => {
    const exists = selectedSkills.some((s) => s.toLowerCase() === skill.toLowerCase());
    const next = exists
      ? selectedSkills.filter((s) => s.toLowerCase() !== skill.toLowerCase())
      : [...selectedSkills, skill];
    updateParams({skills: next.length > 0 ? next.join(',') : null});
  };

  const toggleThisMonth = () => {
    const isActive =
      dateFromParam === thisMonth.dateFrom && dateToParam === thisMonth.dateTo;
    if (isActive) {
      updateParams({dateFrom: null, dateTo: null});
    } else {
      updateParams({dateFrom: thisMonth.dateFrom, dateTo: thisMonth.dateTo});
    }
  };

  const clearAllFilters = () => {
    setSearchInput('');
    const next = new URLSearchParams();
    if (viewMode === 'map') next.set('view', 'map');
    setSearchParams(next, {replace: true});
  };

  const handleToggleSave = async (eventId: string, currentlySaved: boolean) => {
    const nextSaved = !currentlySaved;
    const target = events.find((e) => e.id === eventId);

    setEvents((prev) =>
      prev.map((item) => (item.id === eventId ? {...item, isSaved: nextSaved} : item)),
    );

    try {
      await toggleSaveEventRequest(eventId, nextSaved, token);
      showToast(
        nextSaved
          ? `Saved "${target?.title || 'event'}"`
          : `Removed "${target?.title || 'event'}" from saved`,
        'success',
      );
    } catch (err) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === eventId ? {...item, isSaved: currentlySaved} : item,
        ),
      );
      const message =
        err instanceof ApiError ? err.message : 'Could not update saved event.';
      showToast(message, 'error');
    }
  };

  const isThisMonthActive =
    dateFromParam === thisMonth.dateFrom && dateToParam === thisMonth.dateTo;
  const hasDateFilter = Boolean(dateFromParam || dateToParam);
  const dateChipLabel = isThisMonthActive
    ? 'Date: Next 30 days'
    : dateFromParam && dateToParam
      ? `Date: ${dateFromParam} – ${dateToParam}`
      : dateFromParam
        ? `Date: From ${dateFromParam}`
        : dateToParam
          ? `Date: Until ${dateToParam}`
          : 'Date: Next 30 days';

  const activeFilterCount =
    (categoryParam ? 1 : 0) +
    (locationParam ? 1 : 0) +
    (hasDateFilter ? 1 : 0) +
    selectedSkills.length;

  const activeLoading = viewMode === 'map' ? mapLoading : loading;
  const activeTotal = viewMode === 'map' ? mapTotal : total;
  const hasMore = events.length < total;

  return (
    <AppShell role="volunteer" maxWidthClass="max-w-7xl">
      <div className="flex flex-col gap-6 pb-16">
        {/* Page Header + Count Pill + Map/Grid Toggle + Big Search Bar */}
        <section className="flex flex-col gap-4 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] leading-none uppercase tracking-tight text-white">
                EXPLORE EVENTS
              </h1>
              <p className="font-body text-sm md:text-base text-[#E2ECFF] mt-2">
                Discover verified volunteer events across India by cause, skill, date, or city.
              </p>
            </div>

            {/* Right controls: Count Pill + Map / Grid Toggle */}
            <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
              <span className="rounded-full bg-[#07122E]/70 border border-white/20 backdrop-blur-md px-3.5 py-1.5 font-mono text-xs text-[#BAE6FD] tabular-nums">
                {activeLoading
                  ? 'Loading...'
                  : `${activeTotal} ${activeTotal === 1 ? 'event' : 'events'} available`}
              </span>

              <div
                className="inline-flex items-center rounded-full bg-white/[0.10] border border-white/30 backdrop-blur-md p-1"
                role="group"
                aria-label="View mode"
              >
                <button
                  type="button"
                  onClick={() => updateParams({view: null})}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-[#07122E] shadow-sm'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <Grid
                    className={`w-4 h-4 ${viewMode === 'grid' ? 'text-[#1D4ED8]' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateParams({view: 'map'})}
                  aria-pressed={viewMode === 'map'}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-label text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'map'
                      ? 'bg-white text-[#07122E] shadow-sm'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <MapIcon
                    className={`w-4 h-4 ${viewMode === 'map' ? 'text-[#1D4ED8]' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Map</span>
                </button>
              </div>
            </div>
          </div>

          {/* Large White Pill Search Bar with City Select + Navy Search Button */}
          <form
            onSubmit={handleSearchSubmit}
            className="rounded-3xl md:rounded-full bg-white text-[#0B1D4D] p-2 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] flex flex-col md:flex-row items-stretch md:items-center gap-2"
          >
            <div className="relative flex-1 flex items-center">
              <Search
                className="w-5 h-5 text-[#1D4ED8] absolute left-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Search by event name, organiser, or city..."
                aria-label="Search volunteer events"
                className="w-full rounded-full bg-transparent border-0 pl-12 pr-4 py-3 font-body text-sm sm:text-base text-[#0B1D4D] placeholder:text-[#5B6B8C] focus:outline-none focus:ring-0"
              />
            </div>

            <div className="hidden md:block w-px h-7 bg-[#C9D6EA]" aria-hidden="true" />

            <div className="relative md:w-52 flex items-center">
              <MapPin
                className="w-4 h-4 text-[#5B6B8C] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label="Filter by city"
                value={locationParam}
                onChange={(e) => updateParams({location: e.target.value || null})}
                className="w-full rounded-full bg-[#EAF4FF]/70 border border-[#C9D6EA] pl-9 pr-8 py-2.5 font-body text-sm text-[#0B1D4D] focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8] focus:outline-none"
              >
                <option value="">All cities</option>
                {CITY_OPTIONS.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="rounded-full bg-[#0B1D4D] text-white px-7 py-3 font-label text-sm font-semibold hover:bg-[#1D4ED8] transition-colors shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Filter Chips Row + Sort Dropdown */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filters">
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-expanded={sidebarOpen}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#07122E] px-3.5 py-1.5 font-label text-xs font-semibold shadow-sm hover:bg-[#EAF4FF] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                <span>Filters</span>
                {activeFilterCount > 0 ? (
                  <span className="inline-flex min-w-4 h-4 px-1 rounded-full bg-[#1D4ED8] text-white font-label text-[10px] items-center justify-center">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (hasDateFilter) {
                    updateParams({dateFrom: null, dateTo: null});
                  } else {
                    toggleThisMonth();
                  }
                }}
                aria-pressed={hasDateFilter}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-label text-xs font-medium transition-colors cursor-pointer ${
                  hasDateFilter
                    ? 'bg-white text-[#07122E] border-white shadow-sm'
                    : 'bg-transparent text-white border-white/60 hover:bg-white/10'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{dateChipLabel}</span>
                {hasDateFilter ? <X className="w-3 h-3 text-[#5B6B8C]" aria-hidden="true" /> : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (locationParam) {
                    updateParams({location: null});
                  } else {
                    setSidebarOpen(true);
                  }
                }}
                aria-pressed={Boolean(locationParam)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-label text-xs font-medium transition-colors cursor-pointer ${
                  locationParam
                    ? 'bg-white text-[#07122E] border-white shadow-sm'
                    : 'bg-transparent text-white border-white/60 hover:bg-white/10'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{locationParam ? `Location: ${locationParam}` : 'Location: All cities'}</span>
                {locationParam ? <X className="w-3 h-3 text-[#5B6B8C]" aria-hidden="true" /> : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (categoryParam) {
                    updateParams({category: null});
                  } else {
                    setSidebarOpen(true);
                  }
                }}
                aria-pressed={Boolean(categoryParam)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-label text-xs font-medium transition-colors cursor-pointer ${
                  categoryParam
                    ? 'bg-white text-[#07122E] border-white shadow-sm'
                    : 'bg-transparent text-white border-white/60 hover:bg-white/10'
                }`}
              >
                <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{categoryParam ? `Category: ${categoryParam}` : 'Category: All'}</span>
                {categoryParam ? <X className="w-3 h-3 text-[#5B6B8C]" aria-hidden="true" /> : null}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (selectedSkills.length > 0) {
                    updateParams({skills: null});
                  } else {
                    setSidebarOpen(true);
                  }
                }}
                aria-pressed={selectedSkills.length > 0}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-label text-xs font-medium transition-colors cursor-pointer ${
                  selectedSkills.length > 0
                    ? 'bg-white text-[#07122E] border-white shadow-sm'
                    : 'bg-transparent text-white border-white/60 hover:bg-white/10'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {selectedSkills.length === 1
                    ? `Skills: ${selectedSkills[0]}`
                    : selectedSkills.length > 1
                      ? `Skills: ${selectedSkills.length} selected`
                      : 'Skills: Any'}
                </span>
                {selectedSkills.length > 0 ? (
                  <X className="w-3 h-3 text-[#5B6B8C]" aria-hidden="true" />
                ) : null}
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="explore-sort" className="sr-only">
                Sort events
              </label>
              <select
                id="explore-sort"
                value={sortParam}
                onChange={(e) => updateParams({sort: e.target.value})}
                className="rounded-full bg-white/[0.10] border border-white/30 backdrop-blur-md pl-3.5 pr-8 py-1.5 font-label text-xs font-medium text-white focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] focus:outline-none"
              >
                <option value="date" className="bg-[#0B1D4D] text-white">
                  Sort: Soonest date
                </option>
                <option value="newest" className="bg-[#0B1D4D] text-white">
                  Sort: Newest added
                </option>
                <option value="spots" className="bg-[#0B1D4D] text-white">
                  Sort: Most spots left
                </option>
              </select>
            </div>
          </div>
        </section>

        {/* Main Workspace: Left Filter Sidebar + Right Event Grid / Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {sidebarOpen ? (
            <aside
              aria-label="Detailed filters"
              className={`lg:col-span-3 ${
                viewMode === 'map' ? 'order-2 lg:order-1' : 'order-1'
              } rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-5 flex flex-col gap-5 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)]`}
            >
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <h2 className="font-title text-lg font-semibold text-white">Filter events</h2>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="font-label text-xs font-semibold text-[#BAE6FD] hover:underline cursor-pointer"
                >
                  Reset all
                </button>
              </div>

              {/* Date Range */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-sm font-semibold text-white">Date range</span>
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#E2ECFF]">From</span>
                    <input
                      type="date"
                      value={dateFromParam}
                      onChange={(e) => updateParams({dateFrom: e.target.value || null})}
                      className="w-full rounded-xl bg-[#07122E]/60 border border-white/20 px-3 py-1.5 font-mono text-xs text-white focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] focus:outline-none [color-scheme:dark]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs text-[#E2ECFF]">To</span>
                    <input
                      type="date"
                      value={dateToParam}
                      onChange={(e) => updateParams({dateTo: e.target.value || null})}
                      className="w-full rounded-xl bg-[#07122E]/60 border border-white/20 px-3 py-1.5 font-mono text-xs text-white focus:border-[#38BDF8] focus:ring-1 focus:ring-[#38BDF8] focus:outline-none [color-scheme:dark]"
                    />
                  </label>
                </div>
              </div>

              {/* Category */}
              <div className="flex flex-col gap-2 border-t border-white/15 pt-4">
                <span className="font-label text-sm font-semibold text-white">Category</span>
                <div className="flex flex-col gap-2">
                  {metaOptions.interests.map((cat) => {
                    const checked = categoryParam.toLowerCase() === cat.toLowerCase();
                    return (
                      <label
                        key={cat}
                        className="inline-flex items-center gap-2.5 cursor-pointer font-body text-sm text-[#E2ECFF] hover:text-white"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat)}
                          className="rounded bg-[#07122E]/60 border-white/25 text-[#1D4ED8] focus:ring-[#38BDF8]"
                        />
                        <span>{cat}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Skills Needed */}
              <div className="flex flex-col gap-2 border-t border-white/15 pt-4">
                <span className="font-label text-sm font-semibold text-white">Skills needed</span>
                <div className="flex flex-col gap-2">
                  {metaOptions.skills.map((skill) => {
                    const checked = selectedSkills.some(
                      (s) => s.toLowerCase() === skill.toLowerCase(),
                    );
                    return (
                      <label
                        key={skill}
                        className="inline-flex items-center gap-2.5 cursor-pointer font-body text-sm text-[#E2ECFF] hover:text-white"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSkill(skill)}
                          className="rounded bg-[#07122E]/60 border-white/25 text-[#1D4ED8] focus:ring-[#38BDF8]"
                        />
                        <span>{skill}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </aside>
          ) : null}

          <section
            className={`${sidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'} ${
              viewMode === 'map' ? 'order-1 lg:order-2' : 'order-2'
            } flex flex-col gap-6`}
          >
            {viewMode === 'map' ? (
              <ExploreMap
                events={mapEvents}
                loading={mapLoading}
                error={mapError}
                onRetry={() => void fetchMapEvents()}
                onClearFilters={clearAllFilters}
                layoutKey={sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}
              />
            ) : loading ? (
              <div
                className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch"
                aria-busy="true"
                aria-label="Loading events"
              >
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <EventCardSkeleton key={idx} />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 text-center flex flex-col items-center gap-4">
                <p className="font-body text-sm text-[#E2ECFF]">{error}</p>
                <button
                  type="button"
                  onClick={() => void fetchEvents(1, false)}
                  className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-12 text-center flex flex-col items-center gap-4 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)]">
                <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[#BAE6FD]">
                  <SearchX className="w-8 h-8" aria-hidden="true" />
                </div>
                <div className="max-w-md flex flex-col gap-1.5">
                  <h2 className="font-display text-2xl uppercase tracking-tight text-white">
                    No events match your filters
                  </h2>
                  <p className="font-body text-sm text-[#E2ECFF]">
                    Try widening your date range, removing a skill filter, or searching across all Indian cities.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                  {events.map((item) => (
                    <EventCard
                      key={item.id}
                      event={eventItemToCardData(item)}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>

                {/* Pagination / Load more */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-white/15">
                  <p className="font-body text-sm text-[#E2ECFF] tabular-nums">
                    Showing {events.length} of {total} {total === 1 ? 'event' : 'events'}
                  </p>
                  {hasMore ? (
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void fetchEvents(page + 1, true)}
                      className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {loadingMore ? 'Loading...' : 'Load more events'}
                    </button>
                  ) : null}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
