import {apiRequest} from './api';
import type {EventCardData, EventItem} from '../types';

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
 * Returns the YYYY-MM-DD date range for the upcoming weekend (Saturday–Sunday).
 * If today is already Saturday or Sunday, starts from today through Sunday.
 */
export function getUpcomingWeekendRange(): {dateFrom: string; dateTo: string} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dow = today.getDay(); // 0=Sun, 6=Sat

  const start = new Date(today);
  const end = new Date(today);

  if (dow === 0) {
    // Sunday: cover today
    return {dateFrom: toIsoDateInput(start), dateTo: toIsoDateInput(end)};
  }
  if (dow === 6) {
    // Saturday: Sat–Sun
    end.setDate(today.getDate() + 1);
    return {dateFrom: toIsoDateInput(start), dateTo: toIsoDateInput(end)};
  }

  const daysUntilSat = 6 - dow;
  start.setDate(today.getDate() + daysUntilSat);
  end.setDate(start.getDate() + 1);
  return {dateFrom: toIsoDateInput(start), dateTo: toIsoDateInput(end)};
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
    isSaved: item.isSaved,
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
