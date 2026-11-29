import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CalendarOutfitEntry,
  DailyOutfitProposal,
  Garment,
  GoogleCalendarEvent,
  HomeZone,
  LanguageCode,
  LiveWeatherData,
  ScreenId,
  UserProfile,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import {
  buildDailyOutfitProposals,
  toIsoDateKey,
} from '../utils/wardrobeLogic';
import {
  formatUpdatedTime,
  formatWeatherSummary,
  mapWeatherConditionToIcon,
} from '../utils/weather';

interface HomeScreenProps {
  language: LanguageCode;
  userProfile: UserProfile;
  garments: Garment[];
  homeZones: HomeZone[];
  calendarOutfits: CalendarOutfitEntry[];
  googleEventsByKey?: Record<string, GoogleCalendarEvent[]>;
  garmentsCount: number;
  spacesCount: number;
  savedLooksCount: number;
  onWearProposalToday: (proposal: DailyOutfitProposal) => void;
  onOpenSavedLooks: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export function HomeScreen({
  language,
  userProfile,
  garments,
  homeZones,
  calendarOutfits,
  googleEventsByKey = {},
  garmentsCount,
  spacesCount,
  savedLooksCount,
  onWearProposalToday,
  onOpenSavedLooks,
  onNavigate,
}: HomeScreenProps) {
  const t = TRANSLATIONS[language];
  const [weather, setWeather] = useState<LiveWeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [maxVisibleLooks, setMaxVisibleLooks] = useState<3 | 5>(3);
  const [proposalBatchIndex, setProposalBatchIndex] = useState(0);
  const [wornProposalIds, setWornProposalIds] = useState<string[]>([]);

  const todayIso = toIsoDateKey(new Date());

  const todaysGoogleEvents = useMemo(
    () =>
      Object.values(googleEventsByKey)
        .flat()
        .filter((ev) => ev.startDateKey === todayIso),
    [googleEventsByKey, todayIso]
  );

  const dailyResult = useMemo(
    () =>
      buildDailyOutfitProposals({
        garments,
        homeZones,
        weather,
        calendarOutfits,
        googleEvents: todaysGoogleEvents,
        todayIso,
        batchIndex: proposalBatchIndex,
        maxVisible: maxVisibleLooks,
      }),
    [
      garments,
      homeZones,
      weather,
      calendarOutfits,
      todaysGoogleEvents,
      todayIso,
      proposalBatchIndex,
      maxVisibleLooks,
    ]
  );

  const firstName = userProfile.fullName.trim().split(/\s+/)[0] || '';
  const cityLabel = userProfile.city.trim() || 'Madrid';
  const greetingText = firstName
    ? t.home.greeting.replace('Elena', firstName)
    : t.home.greetingAnonymous;
  const subtitleText = firstName
    ? t.home.subtitle.replace('Elena', firstName)
    : t.home.subtitleAnonymous;
  const fallbackWeatherText = t.home.weather.replace('Madrid', cityLabel);

  const fetchWeather = useCallback(
    async (coords?: { lat: number; lng: number }) => {
      setWeatherLoading(true);
      try {
        const params = new URLSearchParams({ lang: language });
        if (coords) {
          params.set('lat', String(coords.lat));
          params.set('lng', String(coords.lng));
        } else {
          params.set('city', cityLabel);
        }

        const res = await fetch(`/api/weather?${params.toString()}`);
        const data = await res.json().catch(() => null);

        if (
          res.status === 429 ||
          (data && typeof data === 'object' && data.error?.status === 'RESOURCE_EXHAUSTED')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setWeatherLoading(false);
          return;
        }

        if (res.ok && data && typeof data.temperatureC === 'number') {
          setWeather(data as LiveWeatherData);
        }
      } catch {
        // Keep previous or fallback summary cleanly on transient network errors
      } finally {
        setWeatherLoading(false);
      }
    },
    [cityLabel, language]
  );

  const requestCurrentLocationAndWeather = useCallback(() => {
    setWeatherLoading(true);
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        () => {
          fetchWeather();
        },
        {
          enableHighAccuracy: false,
          timeout: 7000,
          maximumAge: 180000,
        }
      );
    } else {
      fetchWeather();
    }
  }, [fetchWeather]);

  useEffect(() => {
    requestCurrentLocationAndWeather();
  }, [requestCurrentLocationAndWeather]);

  const weatherIcon = weather
    ? mapWeatherConditionToIcon(weather.conditionType, weather.isDaytime)
    : 'partly_cloudy_day';
  const weatherSummary = weather
    ? formatWeatherSummary(weather)
    : weatherLoading
      ? t.home.locatingWeather
      : fallbackWeatherText;
  const updatedLabel = weather ? formatUpdatedTime(weather.updatedAt, language) : '';

  const getWeatherReasonText = (key: DailyOutfitProposal['weatherReasonKey']) => {
    if (key === 'rain') return t.home.weatherReasonRain;
    if (key === 'cold') return t.home.weatherReasonCold;
    if (key === 'warm') return t.home.weatherReasonWarm;
    return t.home.weatherReasonMild;
  };

  const getOccasionText = (occasion: DailyOutfitProposal['occasion']) => {
    if (occasion === 'trabajo') return t.home.work;
    if (occasion === 'noche') return t.home.evening;
    return t.home.casual;
  };

  const handleLoadMoreProposals = () => {
    if (maxVisibleLooks === 3) {
      setMaxVisibleLooks(5);
    } else if (dailyResult.totalAvailableCount > 5) {
      setProposalBatchIndex((prev) => prev + 1);
    } else {
      setMaxVisibleLooks(3);
      setProposalBatchIndex(0);
    }
  };

  const handleWearClick = (proposal: DailyOutfitProposal) => {
    onWearProposalToday(proposal);
    setWornProposalIds((prev) =>
      prev.includes(proposal.id) ? prev : [...prev, proposal.id]
    );
  };

  return (
    <div className="flex flex-col w-full gap-space-lg">
      {/* Top Bar: Greeting & Live Weather */}
      <section className="flex flex-col gap-space-sm pt-space-xs">
        <div className="flex items-start justify-between gap-gutter">
          <div className="flex flex-col gap-space-xs min-w-0">
            <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">
              {greetingText}
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              {subtitleText}
            </p>
          </div>
        </div>

        {/* Live Location + Weather Pill */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2 bg-surface-container-lowest rounded-2xl px-3.5 py-2.5 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="w-9 h-9 rounded-xl bg-secondary-fixed/55 text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined material-symbol-filled text-[20px]">
                  {weatherIcon}
                </span>
              </span>
              <div className="flex flex-col min-w-0 flex-1">
                <span
                  data-testid="live-weather-summary"
                  className="font-label-md text-label-md text-on-surface font-semibold truncate"
                >
                  {weatherSummary}
                </span>
                <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[11px] text-on-surface-variant">
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    <span className="material-symbols-outlined text-[13px] text-secondary">
                      {weather?.usedCurrentLocation ? 'my_location' : 'location_on'}
                    </span>
                    <span>
                      {weather?.usedCurrentLocation
                        ? t.home.liveGpsLabel
                        : t.home.cityFallbackLabel}
                    </span>
                  </span>
                  {weather?.feelsLikeC !== null && weather?.feelsLikeC !== undefined && (
                    <span className="shrink-0">
                      {t.home.feelsLike} {Math.round(weather.feelsLikeC)}°C
                    </span>
                  )}
                  {weather?.humidity !== null && weather?.humidity !== undefined && (
                    <span className="shrink-0">
                      {t.home.humidity} {weather.humidity}%
                    </span>
                  )}
                  {updatedLabel && <span className="shrink-0">{updatedLabel}</span>}
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label={t.home.refreshWeather}
              onClick={requestCurrentLocationAndWeather}
              disabled={weatherLoading}
              className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${
                  weatherLoading ? 'animate-spin' : ''
                }`}
              >
                refresh
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Curated Daily Outfit Proposals (3-5 bounded, anti-choice-overload, logistics-filtered) */}
      <section
        aria-label={t.home.dailyOutfitsTitle}
        data-testid="home-daily-outfits"
        className="flex flex-col gap-space-sm"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              {t.home.dailyOutfitsTitle}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t.home.dailyOutfitsSubtitle(dailyResult.proposals.length)}
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-secondary-fixed/65 text-on-secondary-fixed font-label-sm text-label-sm tabular-nums shrink-0">
            {Math.round(dailyResult.weatherContext.feelsLikeC)}°C
            {dailyResult.weatherContext.isRainy ? ' · ☂' : ''}
          </span>
        </div>

        {/* Excluded non-ready garments notice */}
        {dailyResult.excludedCount > 0 && (
          <div
            data-testid="home-excluded-hint"
            className="rounded-xl bg-surface-container-low px-3 py-2 flex items-center gap-2 text-[11px] leading-snug text-on-surface-variant"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-secondary shrink-0">
              local_laundry_service
            </span>
            <span>{t.home.excludedCountHint(dailyResult.excludedCount)}</span>
          </div>
        )}

        {dailyResult.proposals.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-2 text-center items-center">
            <span className="material-symbols-outlined text-[28px] text-on-surface-variant">
              checkroom
            </span>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t.home.noReadyGarmentsHint}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {dailyResult.proposals.map((proposal) => {
              const alreadyLoggedToday =
                wornProposalIds.includes(proposal.id) ||
                calendarOutfits.some(
                  (entry) =>
                    entry.date === todayIso &&
                    entry.title.trim().toLowerCase() === proposal.title.trim().toLowerCase()
                );

              return (
                <article
                  key={proposal.id}
                  data-testid="home-daily-outfit-card"
                  className="bg-surface-container-lowest rounded-2xl p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-20 rounded-xl bg-surface-container-low p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                      {proposal.leadImage ? (
                        <img
                          src={proposal.leadImage}
                          alt={proposal.leadAlt}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="material-symbols-outlined text-[24px] text-on-surface-variant">
                          checkroom
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[11px] font-semibold">
                          {getOccasionText(proposal.occasion)}
                        </span>
                        <span className="font-label-sm text-[11px] text-on-tertiary-container font-semibold tabular-nums">
                          {proposal.harmonyScore}%
                        </span>
                      </div>

                      <h3 className="font-title-md text-title-md text-on-surface leading-snug truncate">
                        {proposal.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-on-surface-variant">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface">
                          <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-secondary">
                            {dailyResult.weatherContext.isRainy ? 'umbrella' : 'thermostat'}
                          </span>
                          <span>{getWeatherReasonText(proposal.weatherReasonKey)}</span>
                        </span>
                        {proposal.calendarMatched && proposal.calendarEventTitle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-fixed/50 text-on-tertiary-fixed-variant max-w-full truncate">
                            <span aria-hidden="true" className="material-symbols-outlined text-[13px] shrink-0">
                              event
                            </span>
                            <span className="truncate">
                              {t.home.calendarMatchLabel(proposal.calendarEventTitle)}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mini Piece Thumbnails & Actions (cleanly stacked so thumbnails never clip on 390px mobile) */}
                  <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-variant/20">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        {proposal.garments.map((piece) => (
                          <div
                            key={piece.id}
                            title={piece.name}
                            className="w-8 h-8 rounded-lg bg-surface-container-low p-0.5 flex items-center justify-center shrink-0"
                          >
                            {piece.image ? (
                              <img
                                src={piece.image}
                                alt={piece.alt}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <span className="material-symbols-outlined text-[15px] text-on-surface-variant">
                                checkroom
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <span className="font-label-sm text-[11px] text-on-surface-variant shrink-0">
                        {proposal.garments.length} {t.home.pieces}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onNavigate('probador-ia')}
                        aria-label={t.home.tryOnCta}
                        className="h-8 px-3 rounded-full bg-surface-container-low text-on-surface font-label-sm text-[11px] flex items-center gap-1 hover:bg-surface-container cursor-pointer shrink-0"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-secondary">
                          accessibility_new
                        </span>
                        <span>{t.home.tryOnCta}</span>
                      </button>

                      <button
                        type="button"
                        disabled={alreadyLoggedToday}
                        onClick={() => handleWearClick(proposal)}
                        data-testid="home-wear-proposal-btn"
                        className={`h-8 px-3 rounded-full font-label-sm text-[11px] flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
                          alreadyLoggedToday
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant cursor-default'
                            : 'bg-primary text-on-primary hover:opacity-95 active:scale-[0.98]'
                        }`}
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                          {alreadyLoggedToday ? 'check_circle' : 'event_available'}
                        </span>
                        <span>
                          {alreadyLoggedToday ? t.home.addedTodayBadge : t.home.wearToday}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Load more strictly on user request */}
        {dailyResult.totalAvailableCount > 3 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {(maxVisibleLooks === 3 || dailyResult.totalAvailableCount > 5) && (
              <button
                type="button"
                data-testid="home-load-more-outfits"
                onClick={handleLoadMoreProposals}
                className="px-4 h-10 rounded-full bg-surface-container-lowest text-secondary outline outline-1 outline-outline-variant/50 font-label-md text-label-md flex items-center gap-1.5 shadow-sm hover:bg-secondary-fixed/40 active:scale-[0.98] transition-all cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                  expand_more
                </span>
                <span>{t.home.loadMoreLooksBtn}</span>
              </button>
            )}

            {(maxVisibleLooks === 5 || proposalBatchIndex > 0) && (
              <button
                type="button"
                onClick={() => {
                  setMaxVisibleLooks(3);
                  setProposalBatchIndex(0);
                }}
                className="px-3.5 h-10 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm hover:text-on-surface cursor-pointer"
              >
                {t.home.showTopLooksBtn}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Wardrobe Summary Card */}
      <section
        aria-label={t.home.wardrobeSummaryTitle}
        className="flex flex-col gap-space-sm"
      >
        <h2 className="font-headline-sm text-headline-sm text-on-surface">
          {t.home.wardrobeSummaryTitle}
        </h2>
        <div className="grid grid-cols-2 gap-gutter">
          <button
            type="button"
            onClick={() => onNavigate('armario')}
            className="text-left rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-1 hover:ring-2 hover:ring-secondary/40 transition-all cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-secondary-fixed/50 text-secondary flex items-center justify-center mb-1">
              <span className="material-symbols-outlined text-[20px]">checkroom</span>
            </span>
            <span className="font-headline-md text-headline-md text-on-surface tabular-nums">
              {garmentsCount}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {t.home.garmentsCountLabel}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('armario')}
            className="text-left rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-1 hover:ring-2 hover:ring-secondary/40 transition-all cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed/50 text-on-tertiary-fixed-variant flex items-center justify-center mb-1">
              <span className="material-symbols-outlined text-[20px]">door_sliding</span>
            </span>
            <span className="font-headline-md text-headline-md text-on-surface tabular-nums">
              {spacesCount}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {t.home.spacesCountLabel}
            </span>
          </button>
        </div>
      </section>

      {/* Quick Actions including Direct Access to Studio & Saved Looks */}
      <section className="flex flex-col gap-space-sm">
        <h2 className="font-headline-sm text-headline-sm text-on-surface">
          {t.home.quickActionsTitle}
        </h2>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onOpenSavedLooks}
            className="w-full p-4 rounded-2xl bg-secondary text-on-secondary shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-surface-container-lowest/20 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined material-symbol-filled text-[22px]">
                  bookmarks
                </span>
              </span>
              <span className="font-label-lg text-label-lg truncate">
                {t.home.savedLooksBtn(savedLooksCount)}
              </span>
            </div>
            <span className="material-symbols-outlined text-[20px] shrink-0">arrow_forward</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('estudio')}
            className="w-full p-4 rounded-2xl bg-primary text-on-primary shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-surface-container-lowest/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
              </span>
              <span className="font-label-lg text-label-lg truncate">
                {t.home.openStudioBtn}
              </span>
            </div>
            <span className="material-symbols-outlined text-[20px] shrink-0">arrow_forward</span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('nuevo-registro')}
              className="p-3 rounded-2xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center gap-1.5 hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-secondary">
                add_a_photo
              </span>
              <span className="font-label-sm text-label-sm text-on-surface leading-tight">
                {t.home.scanGarmentBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('calendario')}
              className="p-3 rounded-2xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center gap-1.5 hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-secondary">
                calendar_month
              </span>
              <span className="font-label-sm text-label-sm text-on-surface leading-tight">
                {t.home.openCalendarBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('maleta')}
              className="p-3 rounded-2xl bg-surface-container-lowest shadow-sm flex flex-col items-center text-center gap-1.5 hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-secondary">
                luggage
              </span>
              <span className="font-label-sm text-label-sm text-on-surface leading-tight">
                {t.home.openSuitcaseBtn}
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
