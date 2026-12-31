import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {Calendar, CalendarHeart, MapPin, MapPinOff, Users} from 'lucide-react';
import {MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents} from 'react-leaflet';
import L from 'leaflet';
import {formatEventChipDate} from '../../lib/events';
import type {ApplicationStatus, MapEventItem} from '../../types';

const INDIA_CENTER: [number, number] = [22.5937, 78.9629];
const INDIA_ZOOM = 5;
const CLUSTER_GRID_PX = 56;

const MAPTILER_KEY = (import.meta.env.VITE_MAPTILER_KEY ?? '').trim();

const TILE_LAYER_CONFIG = {
  url: `https://api.maptiler.com/maps/streets-v2-dark/{z}/{x}/{y}.png?key=${encodeURIComponent(MAPTILER_KEY)}`,
  tileSize: 512,
  zoomOffset: -1,
  maxZoom: 19,
  attribution:
    '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
};

const APPLIED_PILL_CLASSES: Record<ApplicationStatus, string> = {
  Reviewing: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
  Shortlisted: 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]',
  Accepted: 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]',
  Rejected: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA]',
};

interface CategoryVisual {
  bg: string;
  gradient: string;
  svg: string;
}

function getCategoryVisual(category: string): CategoryVisual {
  const key = (category || '').toLowerCase();
  if (key.includes('env') || key.includes('clean') || key.includes('climate')) {
    return {
      bg: '#059669',
      gradient: 'linear-gradient(135deg, #064E3B 0%, #0D9488 55%, #5EEAD4 100%)',
      svg: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    };
  }
  if (key.includes('food') || key.includes('hunger')) {
    return {
      bg: '#EA580C',
      gradient: 'linear-gradient(135deg, #7C2D12 0%, #EA580C 55%, #FCD34D 100%)',
      svg: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    };
  }
  if (key.includes('health') || key.includes('blood') || key.includes('med')) {
    return {
      bg: '#E11D48',
      gradient: 'linear-gradient(135deg, #881337 0%, #E11D48 55%, #FDA4AF 100%)',
      svg: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    };
  }
  if (key.includes('edu') || key.includes('stem') || key.includes('literacy')) {
    return {
      bg: '#4338CA',
      gradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 55%, #818CF8 100%)',
      svg: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    };
  }
  if (key.includes('sport') || key.includes('marathon') || key.includes('run')) {
    return {
      bg: '#0284C7',
      gradient: 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 55%, #7DD3FC 100%)',
      svg: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    };
  }
  if (key.includes('tech') || key.includes('civic') || key.includes('data')) {
    return {
      bg: '#2563EB',
      gradient: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 55%, #93C5FD 100%)',
      svg: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    };
  }
  if (key.includes('animal')) {
    return {
      bg: '#0D9488',
      gradient: 'linear-gradient(135deg, #134E4A 0%, #0D9488 55%, #99F6E4 100%)',
      svg: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
    };
  }
  return {
    bg: '#1D4ED8',
    gradient: 'linear-gradient(135deg, #0B1D4D 0%, #1D4ED8 55%, #38BDF8 100%)',
    svg: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  };
}

function createEventMarkerIcon(category: string, hasApplied: boolean): L.DivIcon {
  const {bg, svg} = getCategoryVisual(category);
  const ring = hasApplied ? '#15803D' : '#FFFFFF';
  return L.divIcon({
    className: 'vh-map-pin',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:${bg};border:3px solid ${ring};box-shadow:0 6px 16px rgba(7,18,46,0.38);display:flex;align-items:center;justify-content:center;transition:transform 150ms ease;">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>
    </div>`,
  });
}

function createClusterIcon(count: number): L.DivIcon {
  const size = count >= 20 ? 48 : count >= 10 ? 44 : 40;
  return L.divIcon({
    className: 'vh-map-cluster',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:#0B1D4D;border:3px solid #FFFFFF;box-shadow:0 8px 20px rgba(7,18,46,0.42);display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-weight:700;font-size:13px;font-family:ui-monospace,SFMono-Regular,monospace;">
      ${count}
    </div>`,
  });
}

interface MarkerCluster {
  key: string;
  lat: number;
  lng: number;
  items: MapEventItem[];
}

function MapEventPopupCard({event}: {event: MapEventItem}) {
  const [imgFailed, setImgFailed] = useState(false);
  const visual = getCategoryVisual(event.category);
  const showImage = Boolean(event.coverImage) && !imgFailed;
  const isFull = event.spotsLeft <= 0;

  return (
    <div className="bg-white text-[#0B1D4D] flex flex-col overflow-hidden">
      <div
        className="relative h-28 w-full flex items-center justify-center overflow-hidden"
        style={{background: visual.gradient}}
      >
        {showImage ? (
          <img
            src={event.coverImage}
            alt={event.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1 text-white/95">
            <CalendarHeart className="w-6 h-6" aria-hidden="true" />
            <span className="font-label text-[10px] font-semibold uppercase tracking-wider">
              {event.category}
            </span>
          </div>
        )}
        <span
          className="absolute bottom-2 left-2 rounded-full px-2 py-0.5 font-label text-[10px] font-semibold text-white shadow-sm"
          style={{backgroundColor: visual.bg}}
        >
          {event.category}
        </span>
      </div>

      <div className="p-3 flex flex-col gap-2">
        <Link
          to={`/events/${event._id}`}
          className="hover:text-[#1D4ED8] transition-colors"
        >
          <h3 className="font-title text-sm font-semibold text-[#0B1D4D] leading-snug line-clamp-2">
            {event.title}
          </h3>
        </Link>

        <div className="flex flex-col gap-1 text-[#5B6B8C]">
          <div className="flex items-center gap-1.5 font-body text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>{formatEventChipDate(event.date)}</span>
          </div>
          <div className="flex items-center gap-1.5 font-body text-xs">
            <MapPin className="w-3.5 h-3.5 text-[#5B6B8C] shrink-0" aria-hidden="true" />
            <span className="truncate">{event.location}</span>
          </div>
          <div className="flex items-center gap-1.5 font-label text-xs tabular-nums">
            <Users className="w-3.5 h-3.5 text-[#5B6B8C] shrink-0" aria-hidden="true" />
            <span>
              {isFull
                ? 'Full · 0 spots left'
                : `${event.spotsLeft} ${event.spotsLeft === 1 ? 'spot' : 'spots'} left`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Link
            to={`/events/${event._id}`}
            className="flex-1 text-center rounded-full border border-[#C9D6EA] bg-[#F8FBFF] hover:bg-[#EAF4FF] text-[#0B1D4D] px-3 py-1.5 font-label text-xs font-semibold transition-colors"
          >
            View event
          </Link>

          {event.applicationStatus ? (
            <button
              type="button"
              disabled
              className={`rounded-full border px-2.5 py-1.5 font-label text-[11px] font-semibold cursor-not-allowed whitespace-nowrap ${
                APPLIED_PILL_CLASSES[event.applicationStatus]
              }`}
            >
              Applied: {event.applicationStatus}
            </button>
          ) : isFull ? (
            <button
              type="button"
              disabled
              className="rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#64748B] px-3 py-1.5 font-label text-xs font-semibold cursor-not-allowed"
            >
              Full
            </button>
          ) : (
            <Link
              to={`/events/${event._id}?apply=1`}
              className="rounded-full bg-[#0B1D4D] hover:bg-[#1D4ED8] text-white px-3.5 py-1.5 font-label text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Apply
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function ClusteredMarkersLayer({events}: {events: MapEventItem[]}) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  const [revision, setRevision] = useState(0);

  useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
      setRevision((r) => r + 1);
    },
    moveend: () => {
      setRevision((r) => r + 1);
    },
  });

  const clusters = useMemo<MarkerCluster[]>(() => {
    void revision;
    if (events.length === 0) return [];
    // At high zoom levels, show every pin individually so users can click overlapping markers
    if (zoom >= 13) {
      return events.map((item) => ({
        key: item._id,
        lat: item.latitude,
        lng: item.longitude,
        items: [item],
      }));
    }

    const buckets = new Map<string, MapEventItem[]>();
    for (const ev of events) {
      const point = map.project([ev.latitude, ev.longitude], zoom);
      const cellX = Math.floor(point.x / CLUSTER_GRID_PX);
      const cellY = Math.floor(point.y / CLUSTER_GRID_PX);
      const bucketKey = `${zoom}:${cellX}:${cellY}`;
      const existing = buckets.get(bucketKey);
      if (existing) {
        existing.push(ev);
      } else {
        buckets.set(bucketKey, [ev]);
      }
    }

    const result: MarkerCluster[] = [];
    for (const [key, items] of buckets.entries()) {
      let sumLat = 0;
      let sumLng = 0;
      for (const item of items) {
        sumLat += item.latitude;
        sumLng += item.longitude;
      }
      result.push({
        key: items.length === 1 ? items[0]._id : `cluster-${key}`,
        lat: sumLat / items.length,
        lng: sumLng / items.length,
        items,
      });
    }
    return result;
  }, [events, map, revision, zoom]);

  const markerIcons = useMemo(() => {
    const cache = new Map<string, L.DivIcon>();
    for (const ev of events) {
      const iconKey = `${ev.category}:${ev.applicationStatus ? 'applied' : 'open'}`;
      if (!cache.has(iconKey)) {
        cache.set(iconKey, createEventMarkerIcon(ev.category, Boolean(ev.applicationStatus)));
      }
    }
    return cache;
  }, [events]);

  return (
    <>
      {clusters.map((cluster) => {
        if (cluster.items.length === 1) {
          const ev = cluster.items[0];
          const iconKey = `${ev.category}:${ev.applicationStatus ? 'applied' : 'open'}`;
          const icon = markerIcons.get(iconKey) ?? createEventMarkerIcon(ev.category, Boolean(ev.applicationStatus));
          return (
            <Marker key={ev._id} position={[ev.latitude, ev.longitude]} icon={icon}>
              <Popup maxWidth={264} minWidth={264} closeButton>
                <MapEventPopupCard event={ev} />
              </Popup>
            </Marker>
          );
        }

        const clusterIcon = createClusterIcon(cluster.items.length);
        return (
          <Marker
            key={cluster.key}
            position={[cluster.lat, cluster.lng]}
            icon={clusterIcon}
            eventHandlers={{
              click: () => {
                const bounds = L.latLngBounds(
                  cluster.items.map((item) => [item.latitude, item.longitude] as [number, number]),
                );
                map.fitBounds(bounds, {padding: [56, 56], maxZoom: 14, animate: true});
              },
            }}
          />
        );
      })}
    </>
  );
}

function BoundsAndResizeController({
  events,
  layoutKey,
}: {
  events: MapEventItem[];
  layoutKey: string;
}) {
  const map = useMap();
  const prevSignatureRef = useRef<string>('');

  // Invalidate map container size when sidebar opens/closes so tiles fill cleanly
  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize({animate: false});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [layoutKey, map]);

  // Fit bounds smoothly whenever the filtered marker set changes
  useEffect(() => {
    const signature = events
      .map((e) => `${e._id}:${e.latitude.toFixed(3)}:${e.longitude.toFixed(3)}`)
      .join('|');
    if (signature === prevSignatureRef.current) return;
    prevSignatureRef.current = signature;

    if (events.length === 0) {
      map.setView(INDIA_CENTER, INDIA_ZOOM, {animate: true});
      return;
    }

    if (events.length === 1) {
      map.setView([events[0].latitude, events[0].longitude], 12, {animate: true});
      return;
    }

    const bounds = L.latLngBounds(
      events.map((e) => [e.latitude, e.longitude] as [number, number]),
    );
    map.fitBounds(bounds, {padding: [48, 48], maxZoom: 13, animate: true});
  }, [events, map]);

  return null;
}

interface ExploreMapProps {
  events: MapEventItem[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onClearFilters: () => void;
  layoutKey?: string;
}

/**
 * Interactive MapTiler basemap view for /explore featuring category-colored round markers,
 * click-to-zoom clustering, automatic bounds fitting, and EventCard-compatible popups.
 */
export function ExploreMap({
  events,
  loading,
  error,
  onRetry,
  onClearFilters,
  layoutKey = 'default',
}: ExploreMapProps) {
  if (!MAPTILER_KEY) {
    return (
      <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 h-[440px] sm:h-[520px] lg:h-[600px] text-center flex flex-col items-center justify-center gap-3 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)]">
        <div className="w-14 h-14 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-[#BAE6FD]">
          <MapPinOff className="w-7 h-7" aria-hidden="true" />
        </div>
        <h2 className="font-display text-2xl uppercase tracking-tight text-white">
          Map view isn&apos;t configured yet
        </h2>
        <p className="font-body text-sm text-[#E2ECFF] max-w-md">
          The map needs a MapTiler key to load tiles. Please add{' '}
          <code className="rounded bg-[#07122E]/70 px-1.5 py-0.5 font-mono text-xs text-[#BAE6FD]">
            VITE_MAPTILER_KEY
          </code>{' '}
          to the environment and reload the page, or switch back to Grid view to browse events.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading map"
        className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] h-[440px] sm:h-[520px] lg:h-[600px] flex flex-col items-center justify-center gap-3 animate-pulse"
      >
        <div className="w-12 h-12 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-[#BAE6FD]">
          <MapPin className="w-6 h-6" aria-hidden="true" />
        </div>
        <p className="font-label text-sm font-medium text-[#E2ECFF]">Loading event map…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl bg-white/[0.08] border border-white/15 backdrop-blur-md p-10 h-[440px] sm:h-[520px] lg:h-[600px] text-center flex flex-col items-center justify-center gap-4 shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)]">
        <p className="font-body text-sm text-[#E2ECFF]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-white text-[#07122E] px-6 py-2.5 font-label text-xs font-semibold hover:bg-[#EAF4FF] transition-colors cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="relative vh-map-container rounded-3xl bg-[#07122E] border border-white/15 overflow-hidden shadow-[0_18px_40px_-12px_rgba(7,18,46,0.45)] h-[440px] sm:h-[520px] lg:h-[600px]">
      <MapContainer
        center={INDIA_CENTER}
        zoom={INDIA_ZOOM}
        maxZoom={TILE_LAYER_CONFIG.maxZoom}
        scrollWheelZoom
        className="w-full h-full z-0"
      >
        <TileLayer
          url={TILE_LAYER_CONFIG.url}
          attribution={TILE_LAYER_CONFIG.attribution}
          tileSize={TILE_LAYER_CONFIG.tileSize}
          zoomOffset={TILE_LAYER_CONFIG.zoomOffset}
          maxZoom={TILE_LAYER_CONFIG.maxZoom}
        />
        <BoundsAndResizeController events={events} layoutKey={layoutKey} />
        <ClusteredMarkersLayer events={events} />
      </MapContainer>

      {events.length === 0 ? (
        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center p-4">
          <div className="pointer-events-auto rounded-3xl bg-white/95 backdrop-blur-md border border-[#C9D6EA] p-6 max-w-sm text-center shadow-[0_20px_40px_-12px_rgba(7,18,46,0.35)] flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#EAF4FF] flex items-center justify-center text-[#1D4ED8]">
              <MapPinOff className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="font-title text-base font-semibold text-[#0B1D4D]">
              No events with a location match these filters
            </p>
            <p className="font-body text-xs text-[#5B6B8C]">
              Try widening your search or clearing active filters to see events across India.
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-full bg-[#0B1D4D] text-white px-5 py-2 font-label text-xs font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer"
            >
              Clear all filters
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
