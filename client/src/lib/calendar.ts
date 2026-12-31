import type {ApplicationEventSummary} from '../types';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseClockTime(raw: string): {hours: number; minutes: number} | null {
  const trimmed = raw.trim().toUpperCase();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (match12) {
    let hours = Number(match12[1]);
    const minutes = Number(match12[2]);
    const period = match12[3];
    if (period === 'PM' && hours < 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return {hours, minutes};
    }
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = Number(match24[1]);
    const minutes = Number(match24[2]);
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      return {hours, minutes};
    }
  }
  return null;
}

function formatIcsLocalDateTime(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}T${pad2(date.getHours())}${pad2(date.getMinutes())}00`;
}

function formatIcsUtcTimestamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

/**
 * Generates and downloads an RFC 5545 .ics calendar invite for an accepted volunteer event.
 */
export function downloadEventIcs(event: ApplicationEventSummary): void {
  const baseDate = new Date(event.date);
  if (Number.isNaN(baseDate.getTime())) {
    throw new Error('Invalid event date.');
  }

  const start = new Date(
    baseDate.getUTCFullYear(),
    baseDate.getUTCMonth(),
    baseDate.getUTCDate(),
    9,
    0,
    0,
  );
  const parsedStart = parseClockTime(event.startTime || '');
  if (parsedStart) {
    start.setHours(parsedStart.hours, parsedStart.minutes, 0, 0);
  }

  const end = new Date(start);
  const parsedEnd = parseClockTime(event.endTime || '');
  if (parsedEnd) {
    end.setHours(parsedEnd.hours, parsedEnd.minutes, 0, 0);
    if (end.getTime() <= start.getTime()) {
      end.setTime(start.getTime() + 2 * 60 * 60 * 1000);
    }
  } else {
    end.setTime(start.getTime() + 2 * 60 * 60 * 1000);
  }

  const organiser = event.organiserName || event.organiser?.name || 'VolunteerHub';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VolunteerHub//Volunteer Shift//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@volunteerhub.app`,
    `DTSTAMP:${formatIcsUtcTimestamp(new Date())}`,
    `DTSTART:${formatIcsLocalDateTime(start)}`,
    `DTEND:${formatIcsLocalDateTime(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    `DESCRIPTION:${escapeIcsText(`Confirmed volunteer shift organised by ${organiser}.`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {type: 'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const slug = event.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'volunteer-event';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
