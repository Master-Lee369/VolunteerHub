import {apiRequest} from './api';
import type {ApplicationStatus, EventCardData, EventItem} from '../types';

export function extractCity(location: string): string {
  const parts = location
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return location;
  return parts[parts.length - 1];
}

export function formatEventDateBadge(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'UPCOMING';
  const weekday = date
    .toLocaleDateString('en-US', {weekday: 'short'})
    .toUpperCase();
  const month = date
    .toLocaleDateString('en-US', {month: 'short'})
    .toUpperCase();
  const day = String(date.getDate()).padStart(2, '0');
  return `${weekday} · ${month} ${day}`;
}

export function formatEventChipDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Upcoming';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDeadline(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function toIsoDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes "this weekend" in the user's local time as Saturday 00:00:00.000
 * through Sunday 23:59:59.999. If today is Saturday or Sunday, starts from
 * today 00:00:00.000 through Sunday 23:59:59.999. Guarantees dateFrom <= dateTo.
 * Returns ISO strings for API requests plus YYYY-MM-DD inputs for Explore links.
 */
export function getUpcomingWeekendRange(): {
  dateFrom: string;
  dateTo: string;
  dateFromInput: string;
  dateToInput: string;
} {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const dow = start.getDay(); // 0=Sun, 6=Sat

  const end = new Date(start);

  if (dow === 0) {
    // Sunday: today 00:00 through today 23:59:59.999
    end.setHours(23, 59, 59, 999);
  } else if (dow === 6) {
    // Saturday: today (Sat) 00:00 through tomorrow (Sun) 23:59:59.999
    end.setDate(start.getDate() + 1);
    end.setHours(23, 59, 59, 999);
  } else {
    // Mon–Fri: upcoming Saturday 00:00 through Sunday 23:59:59.999
    const daysUntilSat = 6 - dow;
    start.setDate(start.getDate() + daysUntilSat);
    end.setDate(start.getDate() + 1);
    end.setHours(23, 59, 59, 999);
  }

  // Defensive guard so dateFrom is never after dateTo
  if (end.getTime() < start.getTime()) {
    end.setTime(start.getTime());
    end.setHours(23, 59, 59, 999);
  }

  return {
    dateFrom: start.toISOString(),
    dateTo: end.toISOString(),
    dateFromInput: toIsoDateInput(start),
    dateToInput: toIsoDateInput(end),
  };
}

/**
 * Returns the YYYY-MM-DD range covering the next 30 days for the "This month" chip.
 */
export function getThisMonthRange(): {dateFrom: string; dateTo: string} {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 30);
  return {dateFrom: toIsoDateInput(start), dateTo: toIsoDateInput(end)};
}

export function isEventDeadlinePassed(deadline?: string | null): boolean {
  if (!deadline) return false;
  const deadlineEnd = new Date(deadline);
  if (Number.isNaN(deadlineEnd.getTime())) return false;
  deadlineEnd.setUTCHours(23, 59, 59, 999);
  return Date.now() > deadlineEnd.getTime();
}

export function eventItemToCardData(item: EventItem): EventCardData {
  const city = extractCity(item.location);
  return {
    id: item.id,
    title: item.title,
    organisation: item.organiserName || item.organiser?.name || 'VolunteerHub Organiser',
    dateLabel: formatEventDateBadge(item.date),
    location: city,
    subtitle: `${item.organiserName || item.organiser?.name || 'Organiser'} · ${city}`,
    category: item.category,
    matchPercent: typeof item.matchPercent === 'number' ? item.matchPercent : undefined,
    spotsLeft: item.spotsLeft,
    coverImage: item.coverImage,
    coverFallbackGradient: item.coverFallbackGradient,
    coverImageExists: item.coverImageExists,
    skills: item.skills,
    deadline: item.deadline ?? null,
    isSaved: item.isSaved,
    hasApplied: Boolean(item.hasApplied || item.applicationStatus),
    applicationStatus: item.applicationStatus ?? null,
  };
}

export async function toggleSaveEventRequest(
  eventId: string,
  nextSaved: boolean,
  token: string | null,
): Promise<{saved: boolean; eventId: string; message: string}> {
  return apiRequest<{saved: boolean; eventId: string; message: string}>(
    `/api/events/${encodeURIComponent(eventId)}/save`,
    {
      method: nextSaved ? 'POST' : 'DELETE',
      token,
    },
  );
}

type ApplicationChangeListener = (
  eventId: string,
  status: ApplicationStatus | null,
) => void;

const applicationChangeListeners = new Set<ApplicationChangeListener>();

/**
 * Broadcasts an apply or withdraw event so any mounted EventCard lists
 * (/home, /explore, /saved, similar events) update immediately without reload.
 */
export function notifyApplicationStatusChanged(
  eventId: string,
  status: ApplicationStatus | null,
): void {
  for (const listener of applicationChangeListeners) {
    listener(eventId, status);
  }
}

export function subscribeApplicationStatusChange(
  listener: ApplicationChangeListener,
): () => void {
  applicationChangeListeners.add(listener);
  return () => {
    applicationChangeListeners.delete(listener);
  };
}

export function patchEventListApplicationStatus(
  items: EventItem[],
  eventId: string,
  status: ApplicationStatus | null,
): EventItem[] {
  return items.map((item) =>
    item.id === eventId
      ? {
          ...item,
          hasApplied: Boolean(status),
          applicationStatus: status,
        }
      : item,
  );
}
