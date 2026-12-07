import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HOME_OUTFITS } from '../data/seedData';
import {
  CalendarAuthError,
  createGoogleCalendarOutfitEvent,
  deleteGoogleCalendarOutfitEvent,
  fetchGoogleCalendarEvents,
  fetchGoogleCalendars,
  updateGoogleCalendarOutfitEvent,
} from '../services/googleCalendar';
import type {
  CalendarOutfitEntry,
  ConnectedGoogleCalendarProfile,
  Garment,
  GoogleCalendarEvent,
  GoogleCalendarItem,
  LanguageCode,
  SavedLook,
  ScreenId,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import {
  buildCalendarEntryDraftFromSavedLook,
  buildCalendarMonthCacheKey,
  formatCalendarErrorMessage,
  formatGoogleAuthErrorMessage,
  getCalendarMonthDays,
  resolveGarmentIdsFromNames,
  resolvePreferredCalendarId,
  toIsoDateKey,
} from '../utils/wardrobeLogic';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionDialog } from './ConfirmActionDialog';

interface CalendarScreenProps {
  language: LanguageCode;
  garments: Garment[];
  savedLooks: SavedLook[];
  entries: CalendarOutfitEntry[];
  calendarAccessToken: string | null;
  connectedGoogleProfile: ConnectedGoogleCalendarProfile | null;
  googleCalendars: GoogleCalendarItem[];
  googleEventsByKey: Record<string, GoogleCalendarEvent[]>;
  selectedDate: string;
  viewCursor: { year: number; month: number };
  onChangeSelectedDate: (dateKey: string) => void;
  onChangeViewCursor: (
    updater:
      | { year: number; month: number }
      | ((prev: { year: number; month: number }) => { year: number; month: number })
  ) => void;
  onUpdateGoogleCalendars: (calendars: GoogleCalendarItem[]) => void;
  onSelectGoogleCalendarId: (calendarId: string) => void;
  onCacheGoogleEvents: (cacheKey: string, events: GoogleCalendarEvent[]) => void;
  onConnectGoogleCalendar: (options?: {
    loginHint?: string;
    forceAccountSelect?: boolean;
    includeCalendarScopes?: boolean;
    forceConsent?: boolean;
  }) => Promise<string | null>;
  onTokenExpired?: () => void;
  onDisconnectGoogleCalendar?: () => void;
  onAddEntry: (entry: Omit<CalendarOutfitEntry, 'id'>) => void;
  onUpdateEntry: (entry: CalendarOutfitEntry) => void;
  onDeleteEntry: (id: string) => void;
  onOpenUsageReview?: (entryId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

const OCCASION_OPTIONS = ['Trabajo', 'Casual', 'Noche', 'Viaje', 'Evento'];

const LOCALE_MAP: Record<LanguageCode, string> = {
  es: 'es-ES',
  en: 'en-GB',
  it: 'it-IT',
};

type PendingGcalConfirm =
  | { type: 'update'; entry: CalendarOutfitEntry; calendarId: string; calendarName: string }
  | { type: 'delete'; entry: CalendarOutfitEntry; calendarId: string; calendarName: string };

export function CalendarScreen({
  language,
  garments,
  savedLooks,
  entries,
  calendarAccessToken,
  connectedGoogleProfile,
  googleCalendars,
  googleEventsByKey,
  selectedDate,
  viewCursor,
  onChangeSelectedDate,
  onChangeViewCursor,
  onUpdateGoogleCalendars,
  onSelectGoogleCalendarId,
  onCacheGoogleEvents,
  onConnectGoogleCalendar,
  onTokenExpired,
  onDisconnectGoogleCalendar,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onOpenUsageReview,
  onNavigate,
}: CalendarScreenProps) {
  const t = TRANSLATIONS[language];
  const locale = LOCALE_MAP[language];
  const todayKey = useMemo(() => toIsoDateKey(new Date()), []);

  const [showAddForm, setShowAddForm] = useState(false);

  // Add form state
  const [title, setTitle] = useState('');
  const [occasion, setOccasion] = useState(OCCASION_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [selectedGarmentNames, setSelectedGarmentNames] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | undefined>(undefined);
  const [selectedSavedLookId, setSelectedSavedLookId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Google Calendar UI transient state (connection/calendars/events live in App.tsx)
  const [gcalConnecting, setGcalConnecting] = useState(false);
  const [gcalLoading, setGcalLoading] = useState(false);
  const [gcalError, setGcalError] = useState<string | null>(null);
  const [syncingEntryId, setSyncingEntryId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingGcalConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<CalendarOutfitEntry | null>(null);
  const [pendingDisconnectConfirm, setPendingDisconnectConfirm] = useState(false);

  const selectedCalendarId = connectedGoogleProfile?.selectedCalendarId || 'primary';
  const currentMonthCacheKey = useMemo(
    () => buildCalendarMonthCacheKey(selectedCalendarId, viewCursor.year, viewCursor.month),
    [selectedCalendarId, viewCursor.year, viewCursor.month]
  );
  const googleEvents = googleEventsByKey[currentMonthCacheKey] ?? [];
  const hasCachedEventsForCurrentView = Object.prototype.hasOwnProperty.call(
    googleEventsByKey,
    currentMonthCacheKey
  );

  const selectedCalendarName = useMemo(() => {
    return (
      googleCalendars.find((c) => c.id === selectedCalendarId)?.summary ||
      selectedCalendarId ||
      'Primary'
    );
  }, [googleCalendars, selectedCalendarId]);

  const monthLabel = useMemo(() => {
    const d = new Date(viewCursor.year, viewCursor.month, 1);
    const formatted = new Intl.DateTimeFormat(locale, {
      month: 'long',
      year: 'numeric',
    }).format(d);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [viewCursor, locale]);

  const selectedDateLabel = useMemo(() => {
    const parsed = new Date(`${selectedDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return selectedDate;
    const formatted = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(parsed);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }, [selectedDate, locale]);

  const gridCells = useMemo(
    () => getCalendarMonthDays(viewCursor.year, viewCursor.month),
    [viewCursor]
  );

  const entriesByDate = useMemo(() => {
    const map: Record<string, CalendarOutfitEntry[]> = {};
    for (const entry of entries) {
      if (!map[entry.date]) map[entry.date] = [];
      map[entry.date].push(entry);
    }
    return map;
  }, [entries]);

  const googleEventsByDate = useMemo(() => {
    const map: Record<string, GoogleCalendarEvent[]> = {};
    for (const ev of googleEvents) {
      if (!map[ev.startDateKey]) map[ev.startDateKey] = [];
      map[ev.startDateKey].push(ev);
    }
    return map;
  }, [googleEvents]);

  const dayEntries = entriesByDate[selectedDate] ?? [];
  const dayGoogleEvents = googleEventsByDate[selectedDate] ?? [];

  const isConnecting = gcalConnecting;

  const googleCalendarsRef = useRef(googleCalendars);
  googleCalendarsRef.current = googleCalendars;
  const selectedCalendarIdRef = useRef(selectedCalendarId);
  selectedCalendarIdRef.current = selectedCalendarId;
  const viewCursorRef = useRef(viewCursor);
  viewCursorRef.current = viewCursor;
  const onTokenExpiredRef = useRef(onTokenExpired);
  onTokenExpiredRef.current = onTokenExpired;

  const loadGoogleCalendarData = useCallback(
    async (
      token: string,
      options?: { calendarIdOverride?: string; forceRefreshCalendars?: boolean }
    ) => {
      setGcalLoading(true);
      setGcalError(null);
      try {
        const currentCals = googleCalendarsRef.current;
        const shouldFetchCalendars =
          Boolean(options?.forceRefreshCalendars) || currentCals.length === 0;
        const cals = shouldFetchCalendars
          ? await fetchGoogleCalendars(token)
          : currentCals;

        const resolvedCalId = resolvePreferredCalendarId(
          cals,
          options?.calendarIdOverride ?? selectedCalendarIdRef.current
        );

        const activeCursor = viewCursorRef.current;
        const timeMin = new Date(
          activeCursor.year,
          activeCursor.month,
          -7,
          0,
          0,
          0
        ).toISOString();
        const timeMax = new Date(
          activeCursor.year,
          activeCursor.month + 1,
          14,
          23,
          59,
          59
        ).toISOString();
        const events = await fetchGoogleCalendarEvents(
          token,
          resolvedCalId,
          timeMin,
          timeMax
        );
        const cacheKey = buildCalendarMonthCacheKey(
          resolvedCalId,
          activeCursor.year,
          activeCursor.month
        );

        if (shouldFetchCalendars) {
          onUpdateGoogleCalendars(cals);
        }
        onCacheGoogleEvents(cacheKey, events);
        if (resolvedCalId !== selectedCalendarIdRef.current) {
          onSelectGoogleCalendarId(resolvedCalId);
        }
      } catch (err) {
        if (err instanceof CalendarAuthError) {
          setGcalError(formatCalendarErrorMessage(err, language));
          onTokenExpiredRef.current?.();
        } else {
          setGcalError(formatCalendarErrorMessage(err, language));
        }
      } finally {
        setGcalLoading(false);
      }
    },
    [language, onUpdateGoogleCalendars, onSelectGoogleCalendarId, onCacheGoogleEvents]
  );

  // Fetch only when user already has an active token AND current (calendar, month) has never been loaded into App memory
  useEffect(() => {
    if (!calendarAccessToken) return;
    if (googleCalendarsRef.current.length > 0 && hasCachedEventsForCurrentView) return;
    void loadGoogleCalendarData(calendarAccessToken);
  }, [
    calendarAccessToken,
    currentMonthCacheKey,
    hasCachedEventsForCurrentView,
    loadGoogleCalendarData,
  ]);

  const handleConnectGoogleClick = async (options?: {
    loginHint?: string;
    forceAccountSelect?: boolean;
    forceConsent?: boolean;
  }) => {
    setGcalConnecting(true);
    setGcalError(null);
    try {
      await onConnectGoogleCalendar({
        ...options,
        includeCalendarScopes: true,
        forceConsent: options?.forceConsent ?? true,
      });
    } catch (err) {
      setGcalError(formatGoogleAuthErrorMessage(err, language));
    } finally {
      setGcalConnecting(false);
    }
  };

  const handlePushOutfitToGoogleCalendar = async (entry: CalendarOutfitEntry) => {
    if (!calendarAccessToken) {
      await handleConnectGoogleClick(
        connectedGoogleProfile?.email
          ? { loginHint: connectedGoogleProfile.email, forceAccountSelect: false }
          : undefined
      );
      return;
    }
    setSyncingEntryId(entry.id);
    setGcalError(null);
    try {
      const res = await createGoogleCalendarOutfitEvent(
        calendarAccessToken,
        selectedCalendarId,
        entry
      );
      onUpdateEntry({
        ...entry,
        googleEventId: res.eventId,
        googleCalendarId: selectedCalendarId,
      });
      await loadGoogleCalendarData(calendarAccessToken, {
        calendarIdOverride: selectedCalendarId,
      });
    } catch (err) {
      if (err instanceof CalendarAuthError && onTokenExpired) {
        onTokenExpired();
      }
      setGcalError(formatCalendarErrorMessage(err, language));
    } finally {
      setSyncingEntryId(null);
    }
  };

  const handleConfirmPendingGcalAction = async () => {
    if (!pendingConfirm || !calendarAccessToken) {
      setPendingConfirm(null);
      return;
    }
    setConfirmBusy(true);
    setGcalError(null);
    try {
      const { entry, calendarId } = pendingConfirm;
      if (pendingConfirm.type === 'update' && entry.googleEventId) {
        await updateGoogleCalendarOutfitEvent(
          calendarAccessToken,
          calendarId,
          entry.googleEventId,
          entry
        );
      } else if (pendingConfirm.type === 'delete' && entry.googleEventId) {
        await deleteGoogleCalendarOutfitEvent(
          calendarAccessToken,
          calendarId,
          entry.googleEventId
        );
        onUpdateEntry({
          ...entry,
          googleEventId: undefined,
          googleCalendarId: undefined,
        });
      }
      await loadGoogleCalendarData(calendarAccessToken, {
        calendarIdOverride: selectedCalendarId,
      });
      setPendingConfirm(null);
    } catch (err) {
      if (err instanceof CalendarAuthError && onTokenExpired) {
        onTokenExpired();
      }
      setGcalError(formatCalendarErrorMessage(err, language));
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handlePrevMonth = () => {
    onChangeViewCursor((prev) => {
      if (prev.month === 0) return { year: prev.year - 1, month: 11 };
      return { year: prev.year, month: prev.month - 1 };
    });
  };

  const handleNextMonth = () => {
    onChangeViewCursor((prev) => {
      if (prev.month === 11) return { year: prev.year + 1, month: 0 };
      return { year: prev.year, month: prev.month + 1 };
    });
  };

  const handleJumpToday = () => {
    const now = new Date();
    onChangeViewCursor({ year: now.getFullYear(), month: now.getMonth() });
    onChangeSelectedDate(todayKey);
  };

  const toggleGarmentName = (name: string) => {
    setSelectedGarmentNames((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleApplySuggestion = (outfitId: string) => {
    const suggestion = HOME_OUTFITS.find((o) => o.id === outfitId);
    if (!suggestion) return;
    setSelectedSavedLookId(null);
    setTitle(suggestion.title);
    setOccasion(
      suggestion.occasion === 'trabajo'
        ? 'Trabajo'
        : suggestion.occasion === 'casual'
          ? 'Casual'
          : 'Noche'
    );
    setPreviewImage(suggestion.image);
    setFormError(null);
  };

  const handlePreviewSavedLook = (look: SavedLook) => {
    const draft = buildCalendarEntryDraftFromSavedLook(look, garments, OCCASION_OPTIONS);
    setSelectedSavedLookId(look.id);
    setTitle(draft.title);
    setOccasion(draft.occasion);
    setNotes(draft.notes);
    setSelectedGarmentNames(draft.garmentNames);
    setPreviewImage(draft.image);
    setFormError(null);
  };

  const handleQuickAddSavedLookToDate = (look: SavedLook) => {
    const draft = buildCalendarEntryDraftFromSavedLook(look, garments, OCCASION_OPTIONS);
    onAddEntry({
      date: selectedDate,
      title: draft.title,
      occasion: draft.occasion,
      notes: draft.notes || undefined,
      image: draft.image,
      garmentIds: draft.garmentIds,
      garmentNames: draft.garmentNames,
      usageStatus: 'pending',
      source: 'studio',
    });
    setSelectedSavedLookId(null);
    setTitle('');
    setNotes('');
    setSelectedGarmentNames([]);
    setPreviewImage(undefined);
    setFormError(null);
    setShowAddForm(false);
  };

  const extraSelectedGarmentNames = useMemo(() => {
    const known = new Set(garments.map((g) => g.name));
    return selectedGarmentNames.filter((name) => !known.has(name));
  }, [garments, selectedGarmentNames]);

  const handleSubmitOutfit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError(t.calendar.lookTitlePlaceholder);
      return;
    }

    onAddEntry({
      date: selectedDate,
      title: cleanTitle,
      occasion,
      notes: notes.trim() || undefined,
      image: previewImage,
      garmentIds: resolveGarmentIdsFromNames(selectedGarmentNames, garments),
      garmentNames: selectedGarmentNames,
      usageStatus: 'pending',
      source: selectedSavedLookId ? 'studio' : 'custom',
    });

    setSelectedSavedLookId(null);
    setTitle('');
    setNotes('');
    setSelectedGarmentNames([]);
    setPreviewImage(undefined);
    setFormError(null);
    setShowAddForm(false);
  };

  return (
    <div className="flex flex-col w-full gap-space-lg pb-space-md">
      {/* Intro & Quick Shortcut */}
      <section className="flex items-center justify-between gap-2 pt-space-xs">
        <div className="flex flex-col min-w-0">
          <h1 className="font-headline-sm text-headline-sm text-on-surface truncate">
            {t.calendar.title}
          </h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
            {t.calendar.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('estudio')}
          className="px-3 py-1.5 rounded-full bg-secondary-fixed text-secondary font-label-sm text-label-sm flex items-center gap-1 shrink-0 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="material-symbols-outlined text-[15px]">auto_awesome</span>
          <span>{t.nav.studio}</span>
        </button>
      </section>

      {/* Google Calendar Integration Card */}
      <section
        aria-label={t.calendar.gcalCardTitle}
        data-testid="calendar-google-card"
        className="bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">event</span>
            </span>
            <span className="font-title-md text-title-md text-on-surface truncate">
              {t.calendar.gcalCardTitle}
            </span>
          </div>

          {calendarAccessToken ? (
            <span
              data-testid="gcal-status-badge"
              className="px-2.5 py-0.5 rounded-full bg-tertiary-fixed/60 text-on-tertiary-fixed-variant font-label-sm text-label-sm shrink-0"
            >
              {t.calendar.gcalConnectedBadge}
            </span>
          ) : connectedGoogleProfile ? (
            <span
              data-testid="gcal-status-badge"
              className="px-2.5 py-0.5 rounded-full bg-secondary-fixed/80 text-secondary font-label-sm text-label-sm shrink-0"
            >
              {t.calendar.gcalSessionPausedBadge}
            </span>
          ) : null}
        </div>

        {/* Linked Gmail Profile Row — stays visible across all screen changes */}
        {connectedGoogleProfile && (
          <div
            data-testid="gcal-linked-profile"
            className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/25"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {connectedGoogleProfile.photoURL ? (
                <img
                  src={connectedGoogleProfile.photoURL}
                  alt={connectedGoogleProfile.displayName}
                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-outline-variant/30"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-secondary text-on-secondary font-label-md text-label-md flex items-center justify-center shrink-0 uppercase">
                  {(connectedGoogleProfile.displayName || connectedGoogleProfile.email).charAt(0)}
                </span>
              )}
              <div className="flex flex-col min-w-0">
                <span className="font-label-sm text-[10.5px] uppercase tracking-wider text-on-surface-variant">
                  {t.calendar.gcalLinkedProfileLabel}
                </span>
                <span className="font-label-md text-label-md text-on-surface truncate">
                  {connectedGoogleProfile.email}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isConnecting}
              onClick={() => void handleConnectGoogleClick({ forceAccountSelect: true })}
              className="px-2.5 py-1 rounded-lg bg-surface-container-lowest text-secondary font-label-sm text-[11px] hover:bg-secondary-fixed/50 shrink-0 cursor-pointer shadow-xs"
            >
              {t.calendar.gcalSwitchAccountBtn}
            </button>
          </div>
        )}

        {!calendarAccessToken ? (
          <div className="flex flex-col gap-3">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {connectedGoogleProfile
                ? t.calendar.gcalReconnectDesc
                : t.calendar.gcalConnectDesc}
            </p>
            <GoogleSignInButton
              label={
                connectedGoogleProfile
                  ? t.calendar.gcalReconnectBtn
                  : t.calendar.gcalConnectCta
              }
              loading={isConnecting}
              onClick={() =>
                void handleConnectGoogleClick(
                  connectedGoogleProfile?.email
                    ? {
                        loginHint: connectedGoogleProfile.email,
                        forceAccountSelect: false,
                      }
                    : { forceAccountSelect: true }
                )
              }
            />
            {connectedGoogleProfile && onDisconnectGoogleCalendar && (
              <div className="flex justify-end">
                <button
                  type="button"
                  data-testid="gcal-disconnect-btn"
                  onClick={() => setPendingDisconnectConfirm(true)}
                  className="px-3 py-1 rounded-xl text-on-surface-variant hover:text-error font-label-sm text-label-sm cursor-pointer"
                >
                  {t.calendar.gcalDisconnectBtn}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="gcal-calendar-select"
                className="font-label-sm text-label-sm text-on-surface-variant shrink-0"
              >
                {t.calendar.gcalSelectCalendar}
              </label>
              <select
                id="gcal-calendar-select"
                value={selectedCalendarId}
                onChange={(e) => onSelectGoogleCalendarId(e.target.value)}
                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-surface-container-low font-body-sm text-body-sm text-on-surface focus:outline-none"
              >
                {googleCalendars.length === 0 ? (
                  <option value={selectedCalendarId}>
                    {selectedCalendarId === 'primary'
                      ? connectedGoogleProfile?.email || 'Primary'
                      : selectedCalendarId}
                  </option>
                ) : (
                  googleCalendars.map((cal) => (
                    <option key={cal.id} value={cal.id}>
                      {cal.summary}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="gcal-refresh-btn"
                disabled={gcalLoading}
                onClick={() =>
                  void loadGoogleCalendarData(calendarAccessToken, {
                    calendarIdOverride: selectedCalendarId,
                    forceRefreshCalendars: true,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-70"
              >
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[16px] ${
                    gcalLoading ? 'animate-spin' : ''
                  }`}
                >
                  refresh
                </span>
                <span>{gcalLoading ? t.calendar.gcalLoading : t.calendar.gcalRefreshBtn}</span>
              </button>

              {onDisconnectGoogleCalendar && (
                <button
                  type="button"
                  data-testid="gcal-disconnect-btn"
                  onClick={() => setPendingDisconnectConfirm(true)}
                  className="px-3 py-1.5 rounded-xl text-on-surface-variant hover:text-error font-label-sm text-label-sm cursor-pointer"
                >
                  {t.calendar.gcalDisconnectBtn}
                </button>
              )}
            </div>
          </div>
        )}

        {gcalError && (
          <p role="alert" className="font-body-sm text-body-sm text-error bg-error-container/50 rounded-xl px-3 py-2">
            {gcalError}
          </p>
        )}
      </section>

      {/* Month Calendar Card */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col gap-space-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Mes anterior"
              onClick={handlePrevMonth}
              className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface flex items-center justify-center cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <h2 className="font-title-md text-title-md text-on-surface px-1.5">
              {monthLabel}
            </h2>
            <button
              type="button"
              aria-label="Mes siguiente"
              onClick={handleNextMonth}
              className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface flex items-center justify-center cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="px-3 py-1.5 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm cursor-pointer transition-colors"
          >
            {t.calendar.today}
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 pt-1">
          {t.calendar.weekdayShort.map((day, idx) => (
            <div
              key={`${day}-${idx}`}
              className="text-center font-label-sm text-label-sm text-on-surface-variant py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {gridCells.map((cell) => {
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const dayCount = entriesByDate[cell.dateKey]?.length ?? 0;
            const gcalCount = googleEventsByDate[cell.dateKey]?.length ?? 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                aria-label={`${cell.dateKey}${dayCount > 0 ? `, ${dayCount} outfits` : ''}${gcalCount > 0 ? `, ${gcalCount} Google events` : ''}`}
                aria-pressed={isSelected}
                onClick={() => {
                  onChangeSelectedDate(cell.dateKey);
                  setFormError(null);
                }}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer relative ${
                  isSelected
                    ? 'bg-primary text-on-primary shadow-sm'
                    : isToday
                      ? 'bg-secondary-fixed/60 text-secondary font-semibold ring-1 ring-secondary/40'
                      : cell.inCurrentMonth
                        ? 'text-on-surface hover:bg-surface-container-low'
                        : 'text-on-surface-variant/45 hover:bg-surface-container-low/60'
                }`}
              >
                <span className="font-label-md text-label-md leading-none tabular-nums">
                  {cell.dayNumber}
                </span>
                {(dayCount > 0 || gcalCount > 0) && (
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: Math.min(2, dayCount) }).map((_, dotIdx) => (
                      <span
                        key={`o-${dotIdx}`}
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-tertiary-fixed' : 'bg-secondary'
                        }`}
                      />
                    ))}
                    {gcalCount > 0 && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-secondary-fixed' : 'bg-on-tertiary-container'
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Day Header & CTA */}
      <section className="flex flex-col gap-space-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
              {t.calendar.outfitsForDay}
            </span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface truncate">
              {selectedDateLabel}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md shadow-sm active:scale-95 transition-transform shrink-0 cursor-pointer"
          >
            {showAddForm ? t.suitcase.cancel : t.calendar.addOutfitBtn}
          </button>
        </div>

        {/* Add Outfit Form for Selected Date */}
        {showAddForm && (
          <form
            onSubmit={handleSubmitOutfit}
            className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col gap-space-md"
          >
            {/* Saved Looks Picker & Direct Add to Date */}
            <div className="flex flex-col gap-2" data-testid="calendar-saved-looks-section">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-md text-label-md text-on-surface">
                  {t.calendar.savedLooksLabel} ({savedLooks.length})
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('estudio')}
                  className="font-label-sm text-label-sm text-secondary hover:underline cursor-pointer shrink-0"
                >
                  {t.calendar.openStudioForLooksBtn}
                </button>
              </div>

              {savedLooks.length === 0 ? (
                <div className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-1.5">
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {t.calendar.savedLooksEmptyHint}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-0.5">
                  {savedLooks.map((look) => {
                    const items = look.items ?? [];
                    const thumb = items.find((i) => Boolean(i.image))?.image;
                    const isPicked = selectedSavedLookId === look.id;
                    const pieceNamesText = items
                      .map((i) => i.name)
                      .filter(Boolean)
                      .join(' · ');

                    return (
                      <div
                        key={look.id}
                        data-testid={`calendar-saved-look-card-${look.id}`}
                        className={`rounded-xl p-2.5 flex flex-col gap-2 transition-all border ${
                          isPicked
                            ? 'bg-secondary-fixed/35 border-secondary ring-1 ring-secondary/40'
                            : 'bg-surface-container-low border-outline-variant/25 hover:bg-surface-container'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handlePreviewSavedLook(look)}
                          className="flex items-start gap-2.5 min-w-0 w-full text-left cursor-pointer"
                        >
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={look.title}
                              className="w-12 h-14 rounded-lg object-cover shrink-0 bg-surface-container-lowest"
                            />
                          ) : (
                            <div className="w-12 h-14 rounded-lg bg-secondary-fixed/60 text-secondary flex items-center justify-center shrink-0">
                              <span className="material-symbols-outlined text-[20px]">style</span>
                            </div>
                          )}
                          <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <span className="font-title-md text-[14px] text-on-surface truncate">
                                {look.title}
                              </span>
                              {isPicked && (
                                <span className="px-2 py-0.5 rounded-md bg-secondary text-on-secondary font-label-sm text-[10px] shrink-0">
                                  {t.calendar.selectedSavedLookBadge}
                                </span>
                              )}
                            </div>
                            <span className="font-label-sm text-[11px] text-secondary truncate">
                              {look.occasion} · {t.calendar.savedLookPiecesCount(items.length)} · {look.harmonyScore}%
                            </span>
                            {pieceNamesText && (
                              <span className="font-body-sm text-[11.5px] text-on-surface-variant line-clamp-1">
                                {pieceNamesText}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-outline-variant/20">
                          <button
                            type="button"
                            data-testid={`calendar-add-saved-look-${look.id}`}
                            onClick={() => handleQuickAddSavedLookToDate(look)}
                            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-[11.5px] inline-flex items-center gap-1 active:scale-95 transition-transform cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">event_available</span>
                            <span>{t.calendar.addSavedLookToDateBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {t.calendar.quickFromHome}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {HOME_OUTFITS.map((suggestion) => (
                  <button
                    key={suggestion.id}
                    type="button"
                    onClick={() => handleApplySuggestion(suggestion.id)}
                    className="px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-secondary-fixed/50 text-on-surface font-label-sm text-label-sm transition-colors cursor-pointer"
                  >
                    {suggestion.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="calendar-look-title"
                className="font-label-md text-label-md text-on-surface"
              >
                {t.calendar.lookTitleLabel}
              </label>
              <input
                id="calendar-look-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder={t.calendar.lookTitlePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
              {formError && (
                <span className="font-body-sm text-body-sm text-error">{formError}</span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label-md text-label-md text-on-surface">
                {t.calendar.occasionLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {OCCASION_OPTIONS.map((opt) => {
                  const active = occasion === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setOccasion(opt)}
                      className={`px-3 py-1.5 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label-md text-label-md text-on-surface">
                {t.calendar.selectGarmentsLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {garments.map((g) => {
                  const picked = selectedGarmentNames.includes(g.name);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={picked}
                      onClick={() => toggleGarmentName(g.name)}
                      className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                        picked
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
                {extraSelectedGarmentNames.map((name) => (
                  <button
                    key={`extra-${name}`}
                    type="button"
                    aria-pressed={true}
                    onClick={() => toggleGarmentName(name)}
                    className="px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer bg-secondary text-on-secondary"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="calendar-look-notes"
                className="font-label-md text-label-md text-on-surface"
              >
                {t.calendar.notesLabel}
              </label>
              <input
                id="calendar-look-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.calendar.notesPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">event_available</span>
              <span>{t.calendar.saveToDayBtn}</span>
            </button>
          </form>
        )}

        {/* Saved Outfits List for Selected Day */}
        {dayEntries.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-space-lg text-center flex flex-col items-center gap-space-sm shadow-sm">
            <span className="material-symbols-outlined text-[32px] text-on-surface-variant">
              calendar_today
            </span>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {t.calendar.noOutfitsForDay}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-space-sm">
            {dayEntries.map((entry) => {
              const isSyncedToGcal = Boolean(entry.googleEventId);
              const targetCalId = entry.googleCalendarId || selectedCalendarId;
              const targetCalName =
                googleCalendars.find((c) => c.id === targetCalId)?.summary ||
                selectedCalendarName;

              return (
                <article
                  key={entry.id}
                  className="bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col gap-2.5"
                >
                  <div className="flex items-start gap-space-sm">
                    {entry.image ? (
                      <div className="w-16 h-20 rounded-xl bg-surface-container-low overflow-hidden shrink-0">
                        <img
                          src={entry.image}
                          alt={entry.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-secondary-fixed/60 text-secondary flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[24px]">checkroom</span>
                      </div>
                    )}

                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col min-w-0">
                          <span className="font-title-md text-title-md text-on-surface truncate">
                            {entry.title}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed/50 text-on-tertiary-fixed-variant font-label-sm text-label-sm">
                              {entry.occasion}
                            </span>
                            {isSyncedToGcal && (
                              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm inline-flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px]">
                                  event_available
                                </span>
                                {t.calendar.gcalSyncedBadge}
                              </span>
                            )}
                            {entry.usageStatus === 'confirmed' && (
                              <span
                                data-testid={`calendar-usage-badge-${entry.id}`}
                                className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-label-sm text-[11px] inline-flex items-center gap-1"
                              >
                                <span className="material-symbols-outlined text-[12px]">
                                  check_circle
                                </span>
                                {t.usageReview.badgeConfirmed}
                              </span>
                            )}
                            {entry.usageStatus === 'declined' && (
                              <span
                                data-testid={`calendar-usage-badge-${entry.id}`}
                                className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-[11px] inline-flex items-center gap-1"
                              >
                                <span className="material-symbols-outlined text-[12px]">
                                  cancel
                                </span>
                                {t.usageReview.badgeDeclined}
                              </span>
                            )}
                            {entry.date < todayKey &&
                              (entry.usageStatus ?? 'pending') === 'pending' &&
                              onOpenUsageReview && (
                                <button
                                  type="button"
                                  data-testid="calendar-review-usage-btn"
                                  onClick={() => onOpenUsageReview(entry.id)}
                                  className="px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary font-label-sm text-[11px] inline-flex items-center gap-1 cursor-pointer hover:opacity-95"
                                >
                                  <span className="material-symbols-outlined text-[12px]">
                                    fact_check
                                  </span>
                                  <span>{t.usageReview.badgePendingReview}</span>
                                </button>
                              )}
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={`${t.calendar.deleteOutfit}: ${entry.title}`}
                          onClick={() => setPendingDeleteEntry(entry)}
                          className="w-8 h-8 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/30 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>

                      {entry.garmentNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {entry.garmentNames.map((name, idx) => (
                            <span
                              key={`${name}-${idx}`}
                              className="px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface-variant font-label-sm text-[11px]"
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      )}

                      {entry.notes && (
                        <p className="font-body-sm text-body-sm text-on-surface-variant pt-0.5">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Google Calendar Action Bar per Outfit */}
                  {calendarAccessToken && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/25">
                      {!isSyncedToGcal ? (
                        <button
                          type="button"
                          disabled={syncingEntryId === entry.id}
                          onClick={() => void handlePushOutfitToGoogleCalendar(entry)}
                          className="px-3 py-1.5 rounded-xl bg-secondary-fixed/70 hover:bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            event_repeat
                          </span>
                          <span>{t.calendar.gcalSyncOutfitBtn}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                type: 'update',
                                entry,
                                calendarId: targetCalId,
                                calendarName: targetCalName,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface font-label-sm text-label-sm inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">sync</span>
                            <span>{t.calendar.gcalUpdateEventBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                type: 'delete',
                                entry,
                                calendarId: targetCalId,
                                calendarName: targetCalName,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-error-container/40 hover:bg-error-container/70 text-on-error-container font-label-sm text-label-sm inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              event_busy
                            </span>
                            <span>{t.calendar.gcalDeleteEventBtn}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Real Google Calendar Events for Selected Day */}
      {calendarAccessToken && (
        <section className="flex flex-col gap-space-sm">
          <h3 className="font-label-md text-label-md uppercase tracking-wider text-on-surface-variant">
            {t.calendar.gcalEventsForDay}
          </h3>

          {dayGoogleEvents.length === 0 ? (
            <div className="bg-surface-container-low rounded-2xl p-space-md text-center font-body-sm text-body-sm text-on-surface-variant">
              {t.calendar.gcalNoEvents}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {dayGoogleEvents.map((ev) => (
                <article
                  key={ev.id}
                  className="bg-surface-container-lowest rounded-2xl p-3.5 shadow-sm flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-tertiary-fixed/50 text-on-tertiary-fixed-variant flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[18px]">today</span>
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title-md text-title-md text-on-surface truncate">
                        {ev.summary}
                      </span>
                      <span className="font-label-sm text-label-sm text-secondary">
                        {ev.allDay ? t.calendar.gcalAllDayLabel : ev.startTimeLabel}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </span>
                      {ev.description && (
                        <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mt-0.5">
                          {ev.description}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Mandatory Confirmation Dialog for Mutating / Deleting Google Calendar Events */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            pendingConfirm.type === 'update'
              ? t.calendar.gcalConfirmUpdateTitle
              : t.calendar.gcalConfirmDeleteTitle
          }
          className="fixed inset-0 z-[75] flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label={t.calendar.gcalCancelAction}
            onClick={() => !confirmBusy && setPendingConfirm(null)}
            className="fixed inset-0 bg-primary/45 backdrop-blur-sm cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-[380px] bg-surface-container-lowest rounded-2xl p-space-md shadow-xl flex flex-col gap-4">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  pendingConfirm.type === 'delete'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-secondary-fixed text-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {pendingConfirm.type === 'delete' ? 'delete_forever' : 'sync'}
                </span>
              </span>
              <h3 className="font-title-md text-title-md text-on-surface">
                {pendingConfirm.type === 'update'
                  ? t.calendar.gcalConfirmUpdateTitle
                  : t.calendar.gcalConfirmDeleteTitle}
              </h3>
            </div>

            <p className="font-body-md text-body-md text-on-surface-variant">
              {pendingConfirm.type === 'update'
                ? t.calendar.gcalConfirmUpdateBody(
                    pendingConfirm.entry.title,
                    pendingConfirm.calendarName
                  )
                : t.calendar.gcalConfirmDeleteBody(
                    pendingConfirm.entry.title,
                    pendingConfirm.calendarName
                  )}
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setPendingConfirm(null)}
                className="flex-1 h-11 rounded-xl bg-surface-container text-on-surface font-label-lg text-label-lg cursor-pointer"
              >
                {t.calendar.gcalCancelAction}
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirmPendingGcalAction()}
                className={`flex-1 h-11 rounded-xl font-label-lg text-label-lg cursor-pointer ${
                  pendingConfirm.type === 'delete'
                    ? 'bg-error text-on-error'
                    : 'bg-primary text-on-primary'
                }`}
              >
                {confirmBusy ? '...' : t.calendar.gcalConfirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmActionDialog
        open={pendingDeleteEntry !== null}
        title={t.confirm.deleteCalendarOutfitTitle}
        message={
          pendingDeleteEntry
            ? t.confirm.deleteCalendarOutfitMsg(pendingDeleteEntry.title)
            : ''
        }
        confirmLabel={t.confirm.deleteBtn}
        cancelLabel={t.confirm.cancelBtn}
        variant="danger"
        onConfirm={() => {
          if (pendingDeleteEntry) {
            onDeleteEntry(pendingDeleteEntry.id);
          }
          setPendingDeleteEntry(null);
        }}
        onCancel={() => setPendingDeleteEntry(null)}
      />

      <ConfirmActionDialog
        open={pendingDisconnectConfirm}
        title={t.calendar.gcalConfirmDisconnectTitle}
        message={t.calendar.gcalConfirmDisconnectBody(
          connectedGoogleProfile?.email || 'Google Calendar'
        )}
        confirmLabel={t.calendar.gcalDisconnectBtn}
        cancelLabel={t.calendar.gcalCancelAction}
        variant="danger"
        onConfirm={() => {
          setPendingDisconnectConfirm(false);
          if (onDisconnectGoogleCalendar) {
            onDisconnectGoogleCalendar();
          }
        }}
        onCancel={() => setPendingDisconnectConfirm(false)}
      />
    </div>
  );
}
