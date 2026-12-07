import type {
  CalendarOutfitEntry,
  GoogleCalendarEvent,
  GoogleCalendarItem,
} from '../types/wardrobe';
import {
  isGoogleCalendarInsufficientScopeError,
  mapGoogleEventStartToDayKey,
} from '../utils/wardrobeLogic';

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

export class CalendarAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarAuthError';
    this.status = status;
  }
}

async function calendarFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new CalendarAuthError('Google Calendar session expired. Please reconnect.', res.status);
  }

  if (res.status === 403) {
    const errBody = await res.text().catch(() => '');
    if (isGoogleCalendarInsufficientScopeError(403, errBody)) {
      throw new CalendarAuthError(
        'Google Calendar permissions missing (insufficient authentication scopes). Please reconnect and grant Calendar access.',
        403
      );
    }
    throw new Error(
      `Google Calendar permission error (403): ${errBody.slice(0, 180) || 'Access denied for this calendar'}`
    );
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Google Calendar API error (${res.status}): ${errBody.slice(0, 200)}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export async function fetchGoogleCalendars(
  accessToken: string
): Promise<GoogleCalendarItem[]> {
  const data = await calendarFetch<{
    items?: Array<{
      id?: string;
      summary?: string;
      primary?: boolean;
      backgroundColor?: string;
    }>;
  }>(`${CALENDAR_API_BASE}/users/me/calendarList`, accessToken);

  return (data.items ?? [])
    .filter((item): item is { id: string; summary?: string; primary?: boolean; backgroundColor?: string } => Boolean(item.id))
    .map((item) => ({
      id: item.id,
      summary: item.summary || item.id,
      primary: Boolean(item.primary),
      backgroundColor: item.backgroundColor,
    }));
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  calendarId: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<GoogleCalendarEvent[]> {
  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '100',
  });

  const data = await calendarFetch<{
    items?: Array<{
      id?: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      start?: { date?: string; dateTime?: string };
    }>;
  }>(
    `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    accessToken
  );

  return (data.items ?? [])
    .filter((item): item is NonNullable<typeof item> & { id: string } => Boolean(item.id))
    .map((item) => {
      const mapped = mapGoogleEventStartToDayKey(item.start);
      return {
        id: item.id,
        summary: item.summary || '(Sin título)',
        description: item.description,
        location: item.location,
        htmlLink: item.htmlLink,
        startDateKey: mapped.dateKey,
        startTimeLabel: mapped.timeLabel,
        allDay: mapped.allDay,
        calendarId,
      };
    });
}

function addOneDayIso(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + 1));
  return dt.toISOString().slice(0, 10);
}

function buildOutfitEventBody(entry: CalendarOutfitEntry) {
  const pieces =
    entry.garmentNames.length > 0
      ? `Prendas: ${entry.garmentNames.join(', ')}`
      : '';
  const descriptionParts = [
    `Ocasión: ${entry.occasion}`,
    pieces,
    entry.notes ? `Notas: ${entry.notes}` : '',
    'Planificado en WearWhere',
  ].filter(Boolean);

  return {
    summary: `WearWhere · ${entry.title}`,
    description: descriptionParts.join('\n'),
    start: { date: entry.date },
    end: { date: addOneDayIso(entry.date) },
  };
}

export async function createGoogleCalendarOutfitEvent(
  accessToken: string,
  calendarId: string,
  entry: CalendarOutfitEntry
): Promise<{ eventId: string; htmlLink?: string }> {
  const created = await calendarFetch<{ id: string; htmlLink?: string }>(
    `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(buildOutfitEventBody(entry)),
    }
  );
  return { eventId: created.id, htmlLink: created.htmlLink };
}

export async function updateGoogleCalendarOutfitEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  entry: CalendarOutfitEntry
): Promise<{ eventId: string; htmlLink?: string }> {
  const updated = await calendarFetch<{ id: string; htmlLink?: string }>(
    `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify(buildOutfitEventBody(entry)),
    }
  );
  return { eventId: updated.id, htmlLink: updated.htmlLink };
}

export async function deleteGoogleCalendarOutfitEvent(
  accessToken: string,
  calendarId: string,
  eventId: string
): Promise<void> {
  await calendarFetch<void>(
    `${CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}
