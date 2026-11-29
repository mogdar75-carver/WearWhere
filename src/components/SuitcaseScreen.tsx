import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IMAGES } from '../data/seedData';
import type {
  DailyTravelPlan,
  Garment,
  HomeZone,
  LanguageCode,
  ScreenId,
  TripPackingItem,
  TripPlan,
  TripWeatherForecast,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import {
  ALL_SUITCASE_LOCATIONS,
  calculateTripPackingProgress,
  formatTripDateRange,
  getAvailableGarmentsForLocation,
  isTripPast,
  partitionTripsByTime,
  toIsoDateKey,
} from '../utils/wardrobeLogic';
import {
  inferWeatherIconFromNote,
  mapWeatherConditionToIcon,
} from '../utils/weather';
import { ConfirmActionDialog } from './ConfirmActionDialog';

type PendingSuitcaseConfirm =
  | { kind: 'delete-trip'; tripId: string; destination: string }
  | { kind: 'save-look'; tripId: string; plan: DailyTravelPlan }
  | { kind: 'delete-look'; tripId: string; planId: string; title: string }
  | { kind: 'remove-item'; tripId: string; itemId: string; name: string };

interface SuitcaseScreenProps {
  language: LanguageCode;
  trips: TripPlan[];
  activeTripId: string;
  garments: Garment[];
  homeZones: HomeZone[];
  onSelectTrip: (tripId: string) => void;
  onAddTrip: (trip: {
    destination: string;
    startDate: string;
    endDate: string;
    weatherNote: string;
  }) => void;
  onDeleteTrip: (tripId: string) => void;
  onTogglePackingItem: (tripId: string, itemId: string) => void;
  onAddPackingItem: (
    tripId: string,
    item: { name: string; locationLabel: string; garmentId?: string }
  ) => void;
  onAddMultiplePackingItems: (
    tripId: string,
    items: Array<{ name: string; locationLabel: string; garmentId?: string }>
  ) => void;
  onRemovePackingItem: (tripId: string, itemId: string) => void;
  onSaveTripDailyPlan: (tripId: string, plan: DailyTravelPlan) => void;
  onDeleteTripDailyPlan: (tripId: string, planId: string) => void;
  onOpenTripUsageReview?: (tripId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

const LOCALE_MAP: Record<LanguageCode, string> = {
  es: 'es-ES',
  en: 'en-GB',
  it: 'it-IT',
};

const LOOK_IMAGE_PRESETS = [
  { id: 'preset-1', label: 'Día 1', image: IMAGES.parisDay1 },
  { id: 'preset-2', label: 'Día 2', image: IMAGES.parisDay2 },
  { id: 'preset-3', label: 'Día 3', image: IMAGES.parisDay3 },
  { id: 'preset-4', label: 'Día 4', image: IMAGES.parisDay4 },
];

function formatShortDayLabel(isoDate: string, locale: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date);
}

export function SuitcaseScreen({
  language,
  trips,
  activeTripId,
  garments,
  homeZones,
  onSelectTrip,
  onAddTrip,
  onDeleteTrip,
  onTogglePackingItem,
  onAddPackingItem,
  onAddMultiplePackingItems,
  onRemovePackingItem,
  onSaveTripDailyPlan,
  onDeleteTripDailyPlan,
  onOpenTripUsageReview,
  onNavigate,
}: SuitcaseScreenProps) {
  const t = TRANSLATIONS[language];
  const locale = LOCALE_MAP[language];

  const todayIso = toIsoDateKey(new Date());
  const { upcomingTrips, pastTrips } = useMemo(
    () => partitionTripsByTime(trips, todayIso),
    [trips, todayIso]
  );

  // Active vs Past trips view mode
  const [tripViewMode, setTripViewMode] = useState<'active' | 'past'>('active');
  const [selectedPastTripId, setSelectedPastTripId] = useState<string>(
    () => pastTrips[0]?.id ?? ''
  );

  const visibleTrips = tripViewMode === 'past' ? pastTrips : upcomingTrips;

  const activeTrip = useMemo(() => {
    if (tripViewMode === 'past') {
      return pastTrips.find((trip) => trip.id === selectedPastTripId) ?? pastTrips[0] ?? null;
    }
    return upcomingTrips.find((trip) => trip.id === activeTripId) ?? upcomingTrips[0] ?? null;
  }, [tripViewMode, pastTrips, selectedPastTripId, upcomingTrips, activeTripId]);

  const isReadOnlyTrip = useMemo(
    () => tripViewMode === 'past' || (activeTrip ? isTripPast(activeTrip, todayIso) : false),
    [tripViewMode, activeTrip, todayIso]
  );

  // New Trip form state
  const [showNewTripForm, setShowNewTripForm] = useState(false);
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return toIsoDateKey(d);
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 6);
    return toIsoDateKey(d);
  });
  const [weatherNote, setWeatherNote] = useState('');
  const [weatherEditedManually, setWeatherEditedManually] = useState(false);
  const [tripWeatherForecast, setTripWeatherForecast] = useState<TripWeatherForecast | null>(null);
  const [tripWeatherLoading, setTripWeatherLoading] = useState(false);
  const [tripWeatherError, setTripWeatherError] = useState<string | null>(null);
  const [submittingTrip, setSubmittingTrip] = useState(false);
  const [tripFormError, setTripFormError] = useState<string | null>(null);
  const weatherFetchSeqRef = useRef(0);

  // Location picker & staged garments state (default: All locations)
  const [selectedLocation, setSelectedLocation] = useState<string>(ALL_SUITCASE_LOCATIONS);
  const [stagedGarmentIds, setStagedGarmentIds] = useState<Set<string>>(() => new Set());
  const [customItemName, setCustomItemName] = useState('');
  const [collapsedLocations, setCollapsedLocations] = useState<Record<string, boolean>>({});

  // Look editor modal state
  const [lookEditorOpen, setLookEditorOpen] = useState(false);
  const [editingLookId, setEditingLookId] = useState<string | null>(null);
  const [lookDayBadge, setLookDayBadge] = useState('');
  const [lookTitle, setLookTitle] = useState('');
  const [lookSubtitle, setLookSubtitle] = useState('');
  const [lookImage, setLookImage] = useState<string>(IMAGES.parisDay1);
  const [pendingConfirm, setPendingConfirm] = useState<PendingSuitcaseConfirm | null>(null);

  useEffect(() => {
    setStagedGarmentIds(new Set());
  }, [selectedLocation, activeTrip?.id]);

  // Close look editor / confirmations if switching into read-only past view
  useEffect(() => {
    if (isReadOnlyTrip) {
      setLookEditorOpen(false);
      setPendingConfirm(null);
    }
  }, [isReadOnlyTrip]);

  const fetchTripWeather = useCallback(
    async (
      destValue: string,
      startValue: string,
      endValue: string,
      forceOverwriteNote = false
    ): Promise<TripWeatherForecast | null> => {
      const cleanDest = destValue.trim();
      const safeEnd = endValue >= startValue ? endValue : startValue;
      if (cleanDest.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(startValue)) {
        return null;
      }

      const seq = ++weatherFetchSeqRef.current;
      setTripWeatherLoading(true);
      setTripWeatherError(null);

      try {
        const params = new URLSearchParams({
          destination: cleanDest,
          startDate: startValue,
          endDate: safeEnd,
          lang: language,
        });
        const res = await fetch(`/api/trip-weather?${params.toString()}`);
        const payload: unknown = await res.json().catch(() => null);

        if (seq !== weatherFetchSeqRef.current) return null;

        if (!res.ok || !payload || typeof payload !== 'object' || 'error' in payload) {
          const errObj =
            payload && typeof payload === 'object' && 'error' in payload
              ? (payload as { error?: { message?: string } }).error
              : null;
          setTripWeatherForecast(null);
          setTripWeatherError(errObj?.message || t.suitcase.weatherErrorFallback);
          return null;
        }

        const forecast = payload as TripWeatherForecast;
        setTripWeatherForecast(forecast);
        setTripWeatherError(null);
        if (forceOverwriteNote || !weatherEditedManually) {
          setWeatherNote(forecast.summaryText);
          setWeatherEditedManually(false);
        }
        return forecast;
      } catch {
        if (seq !== weatherFetchSeqRef.current) return null;
        setTripWeatherForecast(null);
        setTripWeatherError(t.suitcase.weatherErrorFallback);
        return null;
      } finally {
        if (seq === weatherFetchSeqRef.current) {
          setTripWeatherLoading(false);
        }
      }
    },
    [language, t.suitcase.weatherErrorFallback, weatherEditedManually]
  );

  // Automatically evaluate trip weather whenever destination or departure/return dates change
  useEffect(() => {
    if (!showNewTripForm) return;
    const cleanDest = destination.trim();
    if (cleanDest.length < 2 || !startDate || !endDate) {
      setTripWeatherForecast(null);
      setTripWeatherError(null);
      return;
    }

    const timer = window.setTimeout(() => {
      void fetchTripWeather(cleanDest, startDate, endDate, true);
    }, 520);

    return () => window.clearTimeout(timer);
  }, [showNewTripForm, destination, startDate, endDate, language, fetchTripWeather]);

  const locationOptions = useMemo(() => {
    const names = new Set<string>();
    for (const z of homeZones) names.add(z.name);
    for (const g of garments) {
      if (g.location) names.add(g.location);
    }
    names.add('Equipaje de mano');
    return Array.from(names);
  }, [homeZones, garments]);

  const progress = useMemo(
    () => calculateTripPackingProgress(activeTrip?.items ?? []),
    [activeTrip]
  );

  const groupedItems = useMemo(() => {
    const groups: Record<string, TripPackingItem[]> = {};
    for (const item of activeTrip?.items ?? []) {
      const key = item.locationLabel || 'Armario Principal';
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    }
    return Object.entries(groups);
  }, [activeTrip]);

  const availableInLocation = useMemo(() => {
    if (!activeTrip || isReadOnlyTrip) return [];
    return getAvailableGarmentsForLocation(
      garments,
      selectedLocation,
      activeTrip.items
    );
  }, [garments, selectedLocation, activeTrip, isReadOnlyTrip]);

  const handleToggleStagedGarment = (garmentId: string) => {
    if (isReadOnlyTrip) return;
    setStagedGarmentIds((prev) => {
      const next = new Set(prev);
      if (next.has(garmentId)) {
        next.delete(garmentId);
      } else {
        next.add(garmentId);
      }
      return next;
    });
  };

  const handlePackSelectedGarments = () => {
    if (!activeTrip || isReadOnlyTrip || stagedGarmentIds.size === 0) return;
    const selectedGarments = availableInLocation.filter((g) =>
      stagedGarmentIds.has(g.id)
    );
    if (selectedGarments.length === 0) return;
    onAddMultiplePackingItems(
      activeTrip.id,
      selectedGarments.map((g) => ({
        name: g.name,
        locationLabel: g.location,
        garmentId: g.id,
      }))
    );
    setStagedGarmentIds(new Set());
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingTrip) return;
    const cleanDest = destination.trim();
    if (cleanDest.length < 2) {
      setTripFormError(t.suitcase.destinationPlaceholder);
      return;
    }

    const safeStart = startDate || todayIso;
    const safeEnd = endDate >= safeStart ? endDate : safeStart;

    let finalWeatherNote = weatherNote.trim();
    const forecastMatchesInputs =
      tripWeatherForecast &&
      tripWeatherForecast.startDate === safeStart &&
      tripWeatherForecast.endDate === safeEnd;

    if (!finalWeatherNote || (!weatherEditedManually && !forecastMatchesInputs)) {
      setSubmittingTrip(true);
      const evaluated = await fetchTripWeather(cleanDest, safeStart, safeEnd, true);
      setSubmittingTrip(false);
      if (evaluated?.summaryText) {
        finalWeatherNote = evaluated.summaryText;
      }
    }

    onAddTrip({
      destination: cleanDest,
      startDate: safeStart,
      endDate: safeEnd,
      weatherNote: finalWeatherNote || '18°C · Variable',
    });

    if (safeEnd < todayIso) {
      setTripViewMode('past');
    } else {
      setTripViewMode('active');
    }

    setDestination('');
    setWeatherNote('');
    setWeatherEditedManually(false);
    setTripWeatherForecast(null);
    setTripWeatherError(null);
    setTripFormError(null);
    setShowNewTripForm(false);
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || isReadOnlyTrip) return;
    const clean = customItemName.trim();
    if (!clean) return;
    const targetLocation =
      selectedLocation === ALL_SUITCASE_LOCATIONS
        ? homeZones[0]?.name || 'Armario Principal'
        : selectedLocation || 'Armario Principal';
    onAddPackingItem(activeTrip.id, {
      name: clean,
      locationLabel: targetLocation,
    });
    setCustomItemName('');
  };

  const toggleLocationAccordion = (loc: string) => {
    setCollapsedLocations((prev) => ({ ...prev, [loc]: !prev[loc] }));
  };

  const openCreateLookModal = () => {
    if (isReadOnlyTrip) return;
    const nextIndex = (activeTrip?.dailyPlans.length ?? 0) + 1;
    setEditingLookId(null);
    setLookDayBadge(`Día ${nextIndex}`);
    setLookTitle('');
    setLookSubtitle('');
    setLookImage(
      LOOK_IMAGE_PRESETS[(nextIndex - 1) % LOOK_IMAGE_PRESETS.length].image
    );
    setLookEditorOpen(true);
  };

  const openEditLookModal = (plan: DailyTravelPlan) => {
    if (isReadOnlyTrip) return;
    setEditingLookId(plan.id);
    setLookDayBadge(plan.dayBadge);
    setLookTitle(plan.title);
    setLookSubtitle(plan.subtitle);
    setLookImage(plan.image || IMAGES.parisDay1);
    setLookEditorOpen(true);
  };

  const handleSaveLookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || isReadOnlyTrip) return;
    const cleanTitle = lookTitle.trim();
    if (!cleanTitle) return;

    const plan: DailyTravelPlan = {
      id: editingLookId ?? `look-${Date.now()}`,
      dayBadge: lookDayBadge.trim() || 'Día 1',
      title: cleanTitle,
      subtitle: lookSubtitle.trim() || cleanTitle,
      image: lookImage || IMAGES.parisDay1,
      alt: cleanTitle,
    };

    if (editingLookId) {
      setPendingConfirm({
        kind: 'save-look',
        tripId: activeTrip.id,
        plan,
      });
      return;
    }

    onSaveTripDailyPlan(activeTrip.id, plan);
    setLookEditorOpen(false);
  };

  const handleDeleteLook = () => {
    if (!activeTrip || !editingLookId || isReadOnlyTrip) return;
    setPendingConfirm({
      kind: 'delete-look',
      tripId: activeTrip.id,
      planId: editingLookId,
      title: lookTitle.trim() || lookDayBadge || 'Look',
    });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm || isReadOnlyTrip) {
      setPendingConfirm(null);
      return;
    }
    if (pendingConfirm.kind === 'delete-trip') {
      onDeleteTrip(pendingConfirm.tripId);
    } else if (pendingConfirm.kind === 'save-look') {
      onSaveTripDailyPlan(pendingConfirm.tripId, pendingConfirm.plan);
      setLookEditorOpen(false);
    } else if (pendingConfirm.kind === 'delete-look') {
      onDeleteTripDailyPlan(pendingConfirm.tripId, pendingConfirm.planId);
      setLookEditorOpen(false);
    } else if (pendingConfirm.kind === 'remove-item') {
      onRemovePackingItem(pendingConfirm.tripId, pendingConfirm.itemId);
    }
    setPendingConfirm(null);
  };

  const handleTogglePastTripsMode = () => {
    if (tripViewMode === 'past') {
      setTripViewMode('active');
    } else {
      setShowNewTripForm(false);
      setTripViewMode('past');
      if (pastTrips.length > 0 && !pastTrips.some((p) => p.id === selectedPastTripId)) {
        setSelectedPastTripId(pastTrips[0].id);
      }
    }
  };

  const weatherBasisLabel = (basis: TripWeatherForecast['basis']) => {
    if (basis === 'seasonal-historical') return t.suitcase.weatherBasisSeasonal;
    if (basis === 'historical') return t.suitcase.weatherBasisHistorical;
    return t.suitcase.weatherBasisForecast;
  };

  return (
    <div className="flex flex-col w-full gap-space-lg pb-space-md">
      {/* Sub-view Segment Switch: Analítica / Modo Maleta */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low">
        <button
          type="button"
          onClick={() => onNavigate('analitica')}
          className="py-2 rounded-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          {t.analytics.tabAnalytics}
        </button>
        <button
          type="button"
          aria-current="page"
          onClick={() => onNavigate('maleta')}
          className="py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md shadow-sm transition-all cursor-pointer"
        >
          {t.analytics.tabSuitcase}
        </button>
      </div>

      {/* Trips Switcher + Past Trips Button + New Trip Button */}
      <section className="flex flex-col gap-space-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
            {tripViewMode === 'past'
              ? t.suitcase.pastTripsBtn(pastTrips.length)
              : `${t.suitcase.myTrips} (${upcomingTrips.length})`}
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-testid={
                tripViewMode === 'past' ? 'suitcase-active-trips-btn' : 'suitcase-past-trips-btn'
              }
              aria-pressed={tripViewMode === 'past'}
              onClick={handleTogglePastTripsMode}
              className={`px-3 py-1.5 rounded-full font-label-sm text-label-sm active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1 ${
                tripViewMode === 'past'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">
                {tripViewMode === 'past' ? 'flight_takeoff' : 'history'}
              </span>
              <span>
                {tripViewMode === 'past'
                  ? t.suitcase.activeTripsBtn(upcomingTrips.length)
                  : t.suitcase.pastTripsBtn(pastTrips.length)}
              </span>
            </button>

            {tripViewMode === 'active' && (
              <button
                type="button"
                data-testid="suitcase-new-trip-btn"
                onClick={() => setShowNewTripForm((prev) => !prev)}
                className="px-3 py-1.5 rounded-full bg-secondary-fixed text-secondary font-label-sm text-label-sm active:scale-95 transition-transform cursor-pointer"
              >
                {showNewTripForm ? t.suitcase.cancel : t.suitcase.newTrip}
              </button>
            )}
          </div>
        </div>

        {/* Read-only archive notice when viewing Past Trips */}
        {tripViewMode === 'past' && (
          <div
            data-testid="suitcase-past-readonly-banner"
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-surface-container-low text-on-surface-variant border border-outline-variant/30"
          >
            <span className="material-symbols-outlined text-[16px] text-secondary shrink-0">
              lock
            </span>
            <span className="font-body-sm text-[12px] leading-snug">
              {t.suitcase.pastTripReadOnlyHint}
            </span>
          </div>
        )}

        {visibleTrips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleTrips.map((trip) => {
              const isSelected = trip.id === activeTrip?.id;
              return (
                <button
                  key={trip.id}
                  type="button"
                  data-testid={`suitcase-trip-chip-${trip.id}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (tripViewMode === 'past') {
                      setSelectedPastTripId(trip.id);
                    } else {
                      onSelectTrip(trip.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full font-label-md text-label-md transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface shadow-sm'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {tripViewMode === 'past' ? 'history' : 'luggage'}
                  </span>
                  <span>{trip.destination}</span>
                  <span className="text-[11px] opacity-80">
                    · {t.suitcase.daysSuffix(trip.daysCount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Create New Trip Form */}
      {showNewTripForm && tripViewMode === 'active' && (
        <form
          data-testid="suitcase-new-trip-form"
          onSubmit={(e) => void handleCreateTrip(e)}
          className="bg-surface-container-lowest rounded-2xl p-space-md shadow-md flex flex-col gap-space-sm border border-outline-variant/40"
        >
          <div className="flex flex-col gap-1">
            <label
              htmlFor="trip-destination-input"
              className="font-label-md text-label-md text-on-surface"
            >
              {t.suitcase.destinationLabel}
            </label>
            <input
              id="trip-destination-input"
              type="text"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                setWeatherEditedManually(false);
                setTripFormError(null);
              }}
              placeholder={t.suitcase.destinationPlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
            />
            {tripFormError && (
              <span className="font-body-sm text-body-sm text-error">{tripFormError}</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="trip-start-date"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.startDateLabel}
              </label>
              <input
                id="trip-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setStartDate(nextStart);
                  if (endDate && nextStart && endDate < nextStart) {
                    setEndDate(nextStart);
                  }
                  setWeatherEditedManually(false);
                }}
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="trip-end-date"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.endDateLabel}
              </label>
              <input
                id="trip-end-date"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setWeatherEditedManually(false);
                }}
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none"
              />
            </div>
          </div>

          {/* Automatic Date-Range Weather Forecast Preview */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="trip-weather-input"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.weatherLabel}
              </label>
              <button
                type="button"
                data-testid="trip-evaluate-weather-btn"
                disabled={tripWeatherLoading || destination.trim().length < 2}
                onClick={() => void fetchTripWeather(destination, startDate, endDate, true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-secondary font-label-sm text-[11px] disabled:opacity-50 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[14px] ${
                    tripWeatherLoading ? 'animate-spin' : ''
                  }`}
                >
                  {tripWeatherLoading ? 'progress_activity' : 'cloud_sync'}
                </span>
                <span>{t.suitcase.evaluateWeatherBtn}</span>
              </button>
            </div>

            <input
              id="trip-weather-input"
              type="text"
              value={weatherNote}
              onChange={(e) => {
                setWeatherNote(e.target.value);
                setWeatherEditedManually(true);
              }}
              placeholder={t.suitcase.weatherPlaceholder}
              className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
            />

            {!tripWeatherLoading && !tripWeatherForecast && !tripWeatherError && (
              <span className="font-body-sm text-[11px] text-on-surface-variant">
                {t.suitcase.weatherAutoHint}
              </span>
            )}

            {tripWeatherLoading && (
              <div
                data-testid="trip-weather-loading"
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[16px] text-secondary animate-spin">
                  progress_activity
                </span>
                <span className="font-body-sm text-[12px]">{t.suitcase.evaluatingWeather}</span>
              </div>
            )}

            {tripWeatherError && !tripWeatherLoading && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-error-container/50 text-on-error-container"
              >
                <span className="material-symbols-outlined text-[16px] shrink-0">info</span>
                <span className="font-body-sm text-[12px]">{tripWeatherError}</span>
              </div>
            )}

            {tripWeatherForecast && !tripWeatherLoading && (
              <div
                data-testid="trip-weather-forecast-card"
                className="rounded-xl bg-secondary-fixed/40 border border-secondary/20 p-3 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-surface-container-lowest text-secondary flex items-center justify-center shadow-sm shrink-0">
                      <span className="material-symbols-outlined text-[20px]">
                        {mapWeatherConditionToIcon(tripWeatherForecast.dominantConditionType, true)}
                      </span>
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label-md text-label-md text-on-surface truncate">
                        {tripWeatherForecast.destinationName} · {tripWeatherForecast.minTempC}°–
                        {tripWeatherForecast.maxTempC}°C
                      </span>
                      <span className="font-body-sm text-[11px] text-on-surface-variant">
                        {weatherBasisLabel(tripWeatherForecast.basis)}
                      </span>
                    </div>
                  </div>
                  {tripWeatherForecast.rainyDaysCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest text-secondary font-label-sm text-[10px] shrink-0">
                      {t.suitcase.weatherRainyDays(tripWeatherForecast.rainyDaysCount)}
                    </span>
                  )}
                </div>

                <p className="font-body-sm text-[12px] text-on-surface leading-snug">
                  {tripWeatherForecast.packingHint}
                </p>

                {tripWeatherForecast.daily.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {tripWeatherForecast.daily.slice(0, 7).map((day) => (
                      <div
                        key={day.date}
                        className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-lg bg-surface-container-lowest/90 min-w-[64px] shrink-0 shadow-xs"
                      >
                        <span className="font-label-sm text-[10px] text-on-surface-variant whitespace-nowrap">
                          {formatShortDayLabel(day.date, locale)}
                        </span>
                        <span className="material-symbols-outlined text-[16px] text-secondary">
                          {mapWeatherConditionToIcon(day.conditionType, true)}
                        </span>
                        <span className="font-label-sm text-[11px] text-on-surface tabular-nums whitespace-nowrap">
                          {Math.round(day.minTempC)}°/{Math.round(day.maxTempC)}°
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submittingTrip}
            data-testid="suitcase-create-trip-submit"
            className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform mt-1 disabled:opacity-60 cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                submittingTrip ? 'animate-spin' : ''
              }`}
            >
              {submittingTrip ? 'progress_activity' : 'flight_takeoff'}
            </span>
            <span>{submittingTrip ? t.suitcase.evaluatingWeather : t.suitcase.createTripCta}</span>
          </button>
        </form>
      )}

      {/* Empty State when no trips in current view (Active or Past) */}
      {!activeTrip && (
        <section
          data-testid="suitcase-empty-trips-state"
          className="rounded-2xl bg-surface-container-lowest p-space-lg text-center shadow-sm border border-outline-variant/25 flex flex-col items-center gap-3"
        >
          <span className="w-12 h-12 rounded-2xl bg-surface-container-low text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[26px]">
              {tripViewMode === 'past' ? 'history' : 'luggage'}
            </span>
          </span>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-xs">
            {tripViewMode === 'past' ? t.suitcase.noPastTrips : t.suitcase.noUpcomingTrips}
          </p>
          {tripViewMode === 'active' && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewTripForm(true)}
                className="px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md shadow-sm cursor-pointer"
              >
                {t.suitcase.newTrip}
              </button>
              {pastTrips.length > 0 && (
                <button
                  type="button"
                  onClick={handleTogglePastTripsMode}
                  className="px-4 py-2 rounded-full bg-secondary-fixed text-secondary font-label-md text-label-md cursor-pointer inline-flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[16px]">history</span>
                  <span>{t.suitcase.pastTripsBtn(pastTrips.length)}</span>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Active / Past Trip Banner */}
      {activeTrip && (
        <section
          data-testid="suitcase-active-trip-banner"
          className="w-full rounded-2xl bg-primary-container text-on-primary p-space-lg shadow-md flex flex-col gap-space-md relative overflow-hidden"
        >
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-secondary/20 blur-2xl pointer-events-none" />

          <div className="flex flex-col gap-space-sm relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-on-primary-container min-w-0">
                <span className="material-symbols-outlined text-[15px] shrink-0">
                  {isReadOnlyTrip ? 'lock' : 'flight_takeoff'}
                </span>
                <span className="font-label-sm text-[10.5px] uppercase tracking-wider truncate">
                  {isReadOnlyTrip ? t.suitcase.pastTripReadOnlyBadge : t.suitcase.badge}
                </span>
              </div>

              {!isReadOnlyTrip && (
                <button
                  type="button"
                  data-testid="suitcase-delete-trip-btn"
                  aria-label={`${t.suitcase.deleteTrip}: ${activeTrip.destination}`}
                  onClick={() =>
                    setPendingConfirm({
                      kind: 'delete-trip',
                      tripId: activeTrip.id,
                      destination: activeTrip.destination,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] text-primary-fixed/85 hover:text-on-primary px-2 py-0.5 rounded-full hover:bg-surface-container-lowest/10 cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[14px]">delete</span>
                  <span>{t.suitcase.deleteTrip}</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline-md text-headline-md text-on-primary leading-tight">
                {activeTrip.destination} · {t.suitcase.daysSuffix(activeTrip.daysCount)}
              </h2>
              <span className="font-body-sm text-body-sm text-primary-fixed/90">
                {formatTripDateRange(activeTrip.startDate, activeTrip.endDate, locale)}
              </span>
            </div>

            {activeTrip.weatherNote && (
              <div className="inline-flex items-center gap-2 bg-surface-container-lowest/10 backdrop-blur-md px-3 py-1.5 rounded-xl w-fit max-w-full">
                <span className="material-symbols-outlined text-[17px] text-tertiary-fixed shrink-0">
                  {inferWeatherIconFromNote(activeTrip.weatherNote)}
                </span>
                <span className="font-label-md text-[12px] text-on-primary leading-snug">
                  {activeTrip.weatherNote}
                </span>
              </div>
            )}

            {isReadOnlyTrip &&
              (activeTrip.usageReviewStatus ?? 'pending') === 'pending' &&
              activeTrip.items.some((i) => i.packed) &&
              onOpenTripUsageReview && (
                <button
                  type="button"
                  data-testid="suitcase-review-usage-btn"
                  onClick={() => onOpenTripUsageReview(activeTrip.id)}
                  className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-xl bg-tertiary-fixed text-on-tertiary-fixed font-label-md text-[12px] shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">fact_check</span>
                  <span>{t.usageReview.tripReviewActionBtn}</span>
                </button>
              )}

            {isReadOnlyTrip && activeTrip.usageReviewStatus === 'confirmed' && (
              <div
                data-testid="suitcase-usage-reviewed-badge"
                className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-tertiary-fixed/20 text-tertiary-fixed font-label-sm text-[11px]"
              >
                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                <span>{t.usageReview.tripReviewedBadge}</span>
              </div>
            )}
          </div>

          {/* Progress Bar */}
          <div className="flex flex-col gap-space-xs relative z-10 pt-space-xs">
            <div className="flex items-center justify-between gap-space-sm">
              <span className="font-body-sm text-body-sm text-primary-fixed">
                {t.suitcase.progress(progress.packed, progress.total, progress.percentage)}
              </span>
              <span className="font-label-sm text-label-sm text-tertiary-fixed tabular-nums">
                {progress.percentage}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container-lowest/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-tertiary-fixed transition-all duration-300 ease-out"
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Optional Warning Alert Badge (only relevant for active upcoming trips) */}
      {activeTrip?.alertMessage && !isReadOnlyTrip && (
        <section className="w-full rounded-xl bg-error-container text-on-error-container p-space-md shadow-sm flex items-start gap-space-sm">
          <span className="material-symbols-outlined material-symbol-filled text-[22px] shrink-0 mt-0.5">
            warning
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <p className="font-label-lg text-label-lg text-on-error-container leading-snug">
              {activeTrip.alertMessage}
            </p>
          </div>
        </section>
      )}

      {/* Saved Trip Looks — Editable in active trips, strictly read-only in past trips */}
      {activeTrip && (
        <section
          className="flex flex-col gap-space-sm w-full"
          data-testid="suitcase-looks-section"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h3 className="font-headline-sm text-headline-sm text-on-surface">
                {t.suitcase.dailyPlan}
              </h3>
              <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                ({activeTrip.dailyPlans.length})
              </span>
            </div>

            {!isReadOnlyTrip && (
              <button
                type="button"
                data-testid="suitcase-add-look-btn"
                onClick={openCreateLookModal}
                className="px-3 py-1.5 rounded-full bg-secondary-fixed text-secondary font-label-sm text-label-sm active:scale-95 transition-transform cursor-pointer shrink-0"
              >
                {t.suitcase.addLookBtn}
              </button>
            )}
          </div>

          {activeTrip.dailyPlans.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest p-space-md text-center shadow-sm border border-outline-variant/20">
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {t.suitcase.emptyLooks}
              </p>
            </div>
          ) : (
            <div
              className="grid grid-cols-2 gap-2.5 w-full"
              data-testid="suitcase-looks-grid"
            >
              {activeTrip.dailyPlans.map((plan) =>
                isReadOnlyTrip ? (
                  <article
                    key={plan.id}
                    className="text-left rounded-2xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col"
                  >
                    <div className="relative w-full h-36 bg-surface-container">
                      <img
                        alt={plan.alt}
                        src={plan.image}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-primary/85 backdrop-blur-md text-on-primary font-label-sm text-[11px]">
                        {plan.dayBadge}
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col gap-0.5 min-w-0 w-full">
                      <span className="font-label-md text-label-md text-on-surface truncate">
                        {plan.title}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {plan.subtitle}
                      </span>
                    </div>
                  </article>
                ) : (
                  <button
                    key={plan.id}
                    type="button"
                    aria-label={`${t.suitcase.editLookTitle}: ${plan.title}`}
                    onClick={() => openEditLookModal(plan)}
                    className="text-left rounded-2xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col hover:ring-2 hover:ring-secondary/50 transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <div className="relative w-full h-36 bg-surface-container">
                      <img
                        alt={plan.alt}
                        src={plan.image}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-primary/85 backdrop-blur-md text-on-primary font-label-sm text-[11px]">
                        {plan.dayBadge}
                      </span>
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface flex items-center justify-center shadow-sm"
                      >
                        <span className="material-symbols-outlined text-[14px]">edit</span>
                      </span>
                    </div>
                    <div className="p-2.5 flex flex-col gap-0.5 min-w-0 w-full">
                      <span className="font-label-md text-label-md text-on-surface truncate">
                        {plan.title}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {plan.subtitle}
                      </span>
                    </div>
                  </button>
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* Program What to Pack in the Suitcase — Hidden for past read-only trips */}
      {activeTrip && !isReadOnlyTrip && (
        <section
          className="rounded-2xl bg-surface-container-lowest p-space-md shadow-sm flex flex-col gap-space-md"
          data-testid="suitcase-pack-planner"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-secondary">
              playlist_add
            </span>
            <h3 className="font-title-md text-title-md text-on-surface">
              {t.suitcase.addItemTitle}
            </h3>
          </div>

          {/* 1. Ubicación / espacio Selector */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="suitcase-location-select"
              className="font-label-sm text-label-sm text-on-surface-variant"
            >
              {t.suitcase.locationSelectLabel}
            </label>
            <select
              id="suitcase-location-select"
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-label-md text-label-md outline-none focus:ring-2 focus:ring-secondary/40"
            >
              <option value={ALL_SUITCASE_LOCATIONS}>{t.suitcase.allLocations}</option>
              {locationOptions.map((locName) => (
                <option key={locName} value={locName}>
                  {locName}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Unpacked garments stored in selected location (Select & Deselect) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label-sm text-label-sm text-on-surface">
                {t.suitcase.availableInLocation(
                  selectedLocation === ALL_SUITCASE_LOCATIONS
                    ? t.suitcase.allLocations
                    : selectedLocation,
                  availableInLocation.length
                )}
              </span>
              {stagedGarmentIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setStagedGarmentIds(new Set())}
                  className="font-label-sm text-label-sm text-secondary hover:underline cursor-pointer shrink-0"
                >
                  {t.suitcase.clearSelection}
                </button>
              )}
            </div>

            {availableInLocation.length === 0 ? (
              <div className="rounded-xl bg-surface-container-low p-3 text-center">
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.suitcase.noneAvailableInLocation}
                </p>
              </div>
            ) : (
              <>
                <p className="font-body-sm text-[11px] text-on-surface-variant">
                  {t.suitcase.selectToPackHint}
                </p>
                <div
                  className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-0.5"
                  data-testid="location-available-garments"
                >
                  {availableInLocation.map((g) => {
                    const isStaged = stagedGarmentIds.has(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={isStaged}
                        onClick={() => handleToggleStagedGarment(g.id)}
                        className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-xl text-left transition-all cursor-pointer border ${
                          isStaged
                            ? 'bg-secondary-fixed/50 border-secondary text-on-surface shadow-sm'
                            : 'bg-surface-container-low border-transparent text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={g.image}
                            alt={g.alt}
                            className="w-10 h-10 rounded-lg object-cover bg-surface-container shrink-0"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="font-label-md text-label-md text-on-surface truncate">
                              {g.name}
                            </span>
                            <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                              {[
                                g.brand,
                                g.category,
                                selectedLocation === ALL_SUITCASE_LOCATIONS ? g.location : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`material-symbols-outlined text-[20px] shrink-0 ${
                            isStaged
                              ? 'material-symbol-filled text-secondary'
                              : 'text-on-surface-variant'
                          }`}
                        >
                          {isStaged ? 'check_box' : 'check_box_outline_blank'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {stagedGarmentIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handlePackSelectedGarments}
                    className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform cursor-pointer mt-1"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      luggage
                    </span>
                    <span>
                      {t.suitcase.addSelectedToSuitcase(stagedGarmentIds.size)}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* 3. Custom Item Input into selected location */}
          <form
            onSubmit={handleAddCustomItem}
            className="flex items-center gap-2 pt-2 border-t border-outline-variant/30"
          >
            <input
              type="text"
              aria-label={t.suitcase.customItemPlaceholder}
              value={customItemName}
              onChange={(e) => setCustomItemName(e.target.value)}
              placeholder={t.suitcase.customItemPlaceholder}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-2 focus:ring-secondary/40"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md shrink-0 active:scale-95 transition-transform cursor-pointer"
            >
              {t.suitcase.addItemBtn}
            </button>
          </form>
        </section>
      )}

      {/* Main Section: Checklist grouped dynamically by Location (Read-only for past trips) */}
      {activeTrip && (
        <section
          className="flex flex-col gap-space-md w-full"
          data-testid="suitcase-checklist-section"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-headline-sm text-headline-sm text-on-surface">
              {t.suitcase.checklistTitle}
            </h3>
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {isReadOnlyTrip ? t.suitcase.readOnlyChecklistTag : t.suitcase.tapToCheck}
            </span>
          </div>

          {groupedItems.length === 0 ? (
            <div className="rounded-2xl bg-surface-container-lowest p-space-lg text-center shadow-sm">
              <p className="font-body-md text-body-md text-on-surface-variant">
                {t.suitcase.emptyChecklist}
              </p>
            </div>
          ) : (
            groupedItems.map(([locationName, items]) => {
              const isOpen = !collapsedLocations[locationName];
              return (
                <div
                  key={locationName}
                  className="rounded-2xl bg-surface-container-lowest shadow-sm overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleLocationAccordion(locationName)}
                    className="w-full p-space-md flex items-center justify-between gap-space-sm text-left bg-surface-container-lowest hover:bg-surface-container-low transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-space-sm min-w-0">
                      <span className="material-symbols-outlined text-[20px] text-secondary shrink-0">
                        {locationName.includes('Caja') || locationName.includes('Trastero')
                          ? 'inventory_2'
                          : 'door_sliding'}
                      </span>
                      <span className="font-title-md text-title-md text-on-surface truncate">
                        {locationName}
                      </span>
                    </div>
                    <div className="flex items-center gap-space-xs shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant font-label-sm text-label-sm">
                        {items.length}
                      </span>
                      <span
                        className={`material-symbols-outlined text-[20px] text-on-surface-variant transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      >
                        expand_more
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="flex flex-col px-space-md pb-space-md gap-space-xs">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-space-sm py-2 px-3 rounded-xl bg-surface-container-low transition-colors"
                        >
                          {isReadOnlyTrip ? (
                            <div className="flex items-center gap-space-sm min-w-0 flex-1">
                              <span
                                aria-hidden="true"
                                className={`material-symbols-outlined text-[20px] shrink-0 ${
                                  item.packed
                                    ? 'material-symbol-filled text-on-tertiary-container'
                                    : 'text-on-surface-variant'
                                }`}
                              >
                                {item.packed ? 'check_circle' : 'radio_button_unchecked'}
                              </span>
                              <span
                                className={`font-body-md text-body-md truncate ${
                                  item.packed
                                    ? 'text-on-surface-variant line-through'
                                    : 'text-on-surface'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                          ) : (
                            <label className="flex items-center gap-space-sm min-w-0 flex-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.packed}
                                onChange={() => onTogglePackingItem(activeTrip.id, item.id)}
                                className="w-5 h-5 rounded accent-primary cursor-pointer shrink-0"
                              />
                              <span
                                className={`font-body-md text-body-md truncate ${
                                  item.packed
                                    ? 'text-on-surface-variant line-through'
                                    : 'text-on-surface'
                                }`}
                              >
                                {item.name}
                              </span>
                            </label>
                          )}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`font-label-sm text-label-sm ${
                                item.packed
                                  ? 'text-on-tertiary-container'
                                  : 'text-on-surface-variant'
                              }`}
                            >
                              {isReadOnlyTrip &&
                              item.packed &&
                              activeTrip.usageReviewStatus === 'confirmed'
                                ? t.usageReview.tripItemWornCount(item.wornCount ?? 0)
                                : item.packed
                                  ? t.suitcase.inSuitcase
                                  : t.suitcase.pending}
                            </span>
                            {!isReadOnlyTrip && (
                              <button
                                type="button"
                                aria-label={`${t.suitcase.removeItem}: ${item.name}`}
                                onClick={() =>
                                  setPendingConfirm({
                                    kind: 'remove-item',
                                    tripId: activeTrip.id,
                                    itemId: item.id,
                                    name: item.name,
                                  })
                                }
                                className="w-7 h-7 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/30 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <span className="material-symbols-outlined text-[16px]">close</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Look Create / Edit / Delete Modal (Active trips only) */}
      {lookEditorOpen && activeTrip && !isReadOnlyTrip && (
        <div
          className="fixed inset-0 z-[70] bg-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLookEditorOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="look-editor-heading"
            onSubmit={handleSaveLookSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] max-h-[88dvh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-space-lg shadow-xl flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id="look-editor-heading"
                className="font-headline-sm text-headline-sm text-on-surface"
              >
                {editingLookId
                  ? t.suitcase.editLookTitle
                  : t.suitcase.addLookBtn.replace(/^\+\s*/, '')}
              </h3>
              <button
                type="button"
                aria-label={t.suitcase.cancel}
                onClick={() => setLookEditorOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {LOOK_IMAGE_PRESETS.map((preset) => {
                const selected = lookImage === preset.image;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-label={preset.label}
                    aria-pressed={selected}
                    onClick={() => setLookImage(preset.image)}
                    className={`w-14 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      selected ? 'border-secondary scale-105' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img
                      src={preset.image}
                      alt={preset.label}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="look-day-badge-input"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.lookDayLabel}
              </label>
              <input
                id="look-day-badge-input"
                type="text"
                value={lookDayBadge}
                onChange={(e) => setLookDayBadge(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="look-title-input"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.lookTitleLabel}
              </label>
              <input
                id="look-title-input"
                type="text"
                required
                value={lookTitle}
                onChange={(e) => setLookTitle(e.target.value)}
                placeholder="Ej. Look Museo / Cena Centro"
                className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="look-subtitle-input"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.suitcase.lookSubtitleLabel}
              </label>
              <input
                id="look-subtitle-input"
                type="text"
                value={lookSubtitle}
                onChange={(e) => setLookSubtitle(e.target.value)}
                placeholder="Ej. Gabardina + Botines"
                className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">check</span>
                <span>{t.suitcase.saveLookChanges}</span>
              </button>

              {editingLookId && (
                <button
                  type="button"
                  onClick={handleDeleteLook}
                  className="w-full h-10 rounded-xl bg-error-container text-on-error-container font-label-md text-label-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                  <span>{t.suitcase.deleteLookBtn}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <ConfirmActionDialog
        open={pendingConfirm !== null && !isReadOnlyTrip}
        title={
          pendingConfirm?.kind === 'delete-trip'
            ? t.confirm.deleteTripTitle
            : pendingConfirm?.kind === 'save-look'
              ? t.confirm.saveTripLookTitle
              : pendingConfirm?.kind === 'delete-look'
                ? t.confirm.deleteTripLookTitle
                : pendingConfirm?.kind === 'remove-item'
                  ? t.confirm.removePackingItemTitle
                  : ''
        }
        message={
          pendingConfirm?.kind === 'delete-trip'
            ? t.confirm.deleteTripMsg(pendingConfirm.destination)
            : pendingConfirm?.kind === 'save-look'
              ? t.confirm.saveTripLookMsg(pendingConfirm.plan.title)
              : pendingConfirm?.kind === 'delete-look'
                ? t.confirm.deleteTripLookMsg(pendingConfirm.title)
                : pendingConfirm?.kind === 'remove-item'
                  ? t.confirm.removePackingItemMsg(pendingConfirm.name)
                  : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'save-look' ? t.confirm.saveBtn : t.confirm.deleteBtn
        }
        cancelLabel={t.confirm.cancelBtn}
        variant={pendingConfirm?.kind === 'save-look' ? 'primary' : 'danger'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={executePendingConfirm}
      />
    </div>
  );
}
