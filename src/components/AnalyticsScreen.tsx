import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BASE_LOCATION_OFFSETS } from '../data/seedData';
import type {
  AnalyticsAiLookIdea,
  CalendarOutfitEntry,
  DisposedGarmentRecord,
  Garment,
  GarmentOutcome,
  HomeZone,
  LanguageCode,
  LiveWeatherData,
  SavedLook,
  ScreenId,
  TripPlan,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import {
  calculateDisposalSummary,
  calculateWardrobeMetrics,
  computeWardrobeAnalyticsBreakdown,
  findPastLooksForSamePeriod,
  getSavedLooksWithLastUsed,
  getSeasonalPeriodLabel,
  isGarmentAvailableForRecommendation,
  sanitizeAnalyticsAiIdeasResponse,
  toIsoDateKey,
} from '../utils/wardrobeLogic';
import { formatWeatherSummary, mapWeatherConditionToIcon } from '../utils/weather';
import { ConfirmActionDialog } from './ConfirmActionDialog';

interface AnalyticsScreenProps {
  language: LanguageCode;
  userCity: string;
  garments: Garment[];
  homeZones?: HomeZone[];
  savedLooks: SavedLook[];
  calendarOutfits: CalendarOutfitEntry[];
  trips?: TripPlan[];
  disposedGarments: DisposedGarmentRecord[];
  extraUsedCount: number;
  onAcceptChallenge: (selectedIdea: {
    title: string;
    occasion: string;
    garmentIds: string[];
    garmentNames: string[];
    image?: string;
  }) => void;
  onOpenSavedLooksInStudio: () => void;
  onRestoreDisposedGarment?: (recordId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function AnalyticsScreen({
  language,
  userCity,
  garments,
  homeZones = [],
  savedLooks,
  calendarOutfits,
  trips = [],
  disposedGarments,
  extraUsedCount,
  onAcceptChallenge,
  onOpenSavedLooksInStudio,
  onRestoreDisposedGarment,
  onNavigate,
}: AnalyticsScreenProps) {
  const t = TRANSLATIONS[language];
  const [selectedIdeaIdx, setSelectedIdeaIdx] = useState(0);
  const [acceptedIdeaIds, setAcceptedIdeaIds] = useState<string[]>([]);
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | GarmentOutcome>('all');
  const [showSavedLooksModal, setShowSavedLooksModal] = useState(false);
  const [detailModalTab, setDetailModalTab] = useState<'usage' | 'profitability' | null>(null);

  const [weather, setWeather] = useState<LiveWeatherData | null>(null);
  const [aiIdeas, setAiIdeas] = useState<AnalyticsAiLookIdea[]>([]);
  const [aiContextNote, setAiContextNote] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [pendingRestoreItem, setPendingRestoreItem] =
    useState<DisposedGarmentRecord | null>(null);

  const metrics = useMemo(
    () =>
      calculateWardrobeMetrics(
        garments,
        BASE_LOCATION_OFFSETS,
        extraUsedCount,
        disposedGarments
      ),
    [garments, extraUsedCount, disposedGarments]
  );

  const readyGarments = useMemo(
    () => garments.filter((g) => isGarmentAvailableForRecommendation(g, homeZones)),
    [garments, homeZones]
  );

  const readyForgottenGarment = useMemo(
    () =>
      calculateWardrobeMetrics(
        readyGarments,
        BASE_LOCATION_OFFSETS,
        extraUsedCount,
        disposedGarments
      ).forgottenGarment,
    [readyGarments, extraUsedCount, disposedGarments]
  );

  const breakdown = useMemo(
    () =>
      computeWardrobeAnalyticsBreakdown(
        garments,
        BASE_LOCATION_OFFSETS,
        calendarOutfits,
        trips,
        disposedGarments,
        extraUsedCount
      ),
    [garments, calendarOutfits, trips, disposedGarments, extraUsedCount]
  );

  const disposalSummary = useMemo(
    () => calculateDisposalSummary(disposedGarments),
    [disposedGarments]
  );

  const filteredDisposed = useMemo(() => {
    if (outcomeFilter === 'all') return disposedGarments;
    return disposedGarments.filter((r) => r.outcome === outcomeFilter);
  }, [disposedGarments, outcomeFilter]);

  const savedLooksWithLastUsed = useMemo(
    () => getSavedLooksWithLastUsed(savedLooks, calendarOutfits),
    [savedLooks, calendarOutfits]
  );

  const periodLabel = useMemo(
    () => getSeasonalPeriodLabel(new Date(), language),
    [language]
  );

  const pastPeriodLooks = useMemo(
    () => findPastLooksForSamePeriod(calendarOutfits, savedLooks),
    [calendarOutfits, savedLooks]
  );

  const cityLabel = userCity.trim() || 'Madrid';
  const weatherSummaryText = weather
    ? formatWeatherSummary(weather)
    : t.home.weather.replace('Madrid', cityLabel);
  const weatherIcon = weather
    ? mapWeatherConditionToIcon(weather.conditionType, weather.isDaytime)
    : 'partly_cloudy_day';

  // Fetch live weather for Analítica ideas
  useEffect(() => {
    let cancelled = false;
    const loadWeather = async (coords?: { lat: number; lng: number }) => {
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
          return;
        }
        if (!cancelled && res.ok && data && typeof data.temperatureC === 'number') {
          setWeather(data as LiveWeatherData);
        }
      } catch {
        // Ignore transient network errors and rely on fallback weather string
      }
    };

    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void loadWeather({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          void loadWeather();
        },
        { enableHighAccuracy: false, timeout: 4500, maximumAge: 180000 }
      );
    } else {
      void loadWeather();
    }

    return () => {
      cancelled = true;
    };
  }, [cityLabel, language]);

  const fetchAnalyticsIdeas = useCallback(async () => {
    if (readyGarments.length === 0) {
      setAiIdeas([]);
      setAiContextNote('');
      setAiError(null);
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAcceptedIdeaIds([]);

    try {
      const compactGarments = readyGarments.map((g) => ({
        ...g,
        image: g.image.startsWith('data:') ? 'data:local' : g.image,
      }));
      const todayIso = toIsoDateKey(new Date());

      const res = await fetch('/api/analytics-look-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          todayIso,
          periodLabel,
          weatherSummary: weatherSummaryText,
          pastPeriodLooks,
          garments: compactGarments,
        }),
      });

      const payload: unknown = await res.json().catch(() => null);
      const errorMessage =
        payload &&
        typeof payload === 'object' &&
        'error' in payload &&
        payload.error &&
        typeof payload.error === 'object' &&
        'message' in payload.error &&
        typeof payload.error.message === 'string'
          ? payload.error.message
          : null;

      if (!res.ok || !payload || typeof payload !== 'object' || errorMessage) {
        throw new Error(errorMessage || t.analytics.aiErrorFallback);
      }

      const sanitized = sanitizeAnalyticsAiIdeasResponse(payload, readyGarments);
      setAiContextNote(sanitized.contextNote);
      setAiIdeas(sanitized.ideas);
      setSelectedIdeaIdx(0);
      setAcceptedIdeaIds([]);
    } catch (err) {
      setAiError(err instanceof Error && err.message ? err.message : t.analytics.aiErrorFallback);
    } finally {
      setAiLoading(false);
    }
  }, [readyGarments, language, pastPeriodLooks, periodLabel, t.analytics.aiErrorFallback, weatherSummaryText]);

  const handleConfirmSelectedIdea = () => {
    const chosen = aiIdeas[selectedIdeaIdx];
    if (!chosen) return;
    const garmentNames = chosen.garmentIds
      .map((id) => readyGarments.find((g) => g.id === id)?.name ?? garments.find((g) => g.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    onAcceptChallenge({
      title: chosen.title,
      occasion: periodLabel,
      garmentIds: chosen.garmentIds,
      garmentNames: garmentNames.length > 0 ? garmentNames : [chosen.subtitle],
      image: chosen.images[0]?.src,
    });
    setAcceptedIdeaIds((prev) => (prev.includes(chosen.id) ? prev : [...prev, chosen.id]));
  };

  const circumference = 97.39;
  const strokeDashoffset = circumference * (1 - metrics.usagePercent / 100);

  return (
    <div className="flex flex-col w-full gap-space-lg">
      {/* Sub-view Segment Switch: Analítica / Modo Maleta */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low">
        <button
          type="button"
          aria-current="page"
          onClick={() => onNavigate('analitica')}
          className="py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md shadow-sm transition-all cursor-pointer"
        >
          {t.analytics.tabAnalytics}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('maleta')}
          className="py-2 rounded-full font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          {t.analytics.tabSuitcase}
        </button>
      </div>

      {/* 2-Column KPI Cards */}
      <div className="grid grid-cols-2 gap-gutter w-full">
        {/* Card 1: Uso mensual */}
        <button
          type="button"
          data-testid="analytics-usage-card"
          aria-label={`${t.analytics.monthlyUsage}: ${t.analytics.viewBreakdownHint}`}
          onClick={() => setDetailModalTab('usage')}
          className="text-left bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-md hover:ring-1 hover:ring-secondary/25 active:scale-[0.985] transition-all flex flex-col justify-between gap-space-sm cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider truncate">
              {t.analytics.monthlyUsage}
            </span>
            <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
              pie_chart
            </span>
          </div>

          <div className="flex items-center justify-center py-space-xs">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  fill="none"
                  r="15.5"
                  stroke="#efeeeb"
                  strokeWidth="3.5"
                />
                <circle
                  cx="18"
                  cy="18"
                  fill="none"
                  r="15.5"
                  stroke="#4b41e1"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset.toFixed(2)}
                  strokeLinecap="round"
                  strokeWidth="3.5"
                />
              </svg>
              <span className="absolute font-headline-sm text-headline-sm text-on-surface tabular-nums">
                {metrics.usagePercent}%
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-snug" data-testid="analytics-usage-summary">
              {t.analytics.usageSummary(metrics.usagePercent, metrics.usedGarments, metrics.totalGarments)}
            </p>
            <span className="inline-flex items-center gap-0.5 font-label-sm text-[11px] text-secondary">
              <span>{t.analytics.viewBreakdownHint}</span>
              <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            </span>
          </div>
        </button>

        {/* Card 2: Rentabilidad */}
        <button
          type="button"
          data-testid="analytics-profitability-card"
          aria-label={`${t.analytics.profitability}: ${t.analytics.viewBreakdownHint}`}
          onClick={() => setDetailModalTab('profitability')}
          className="text-left bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_8px_rgba(0,0,0,0.04)] hover:shadow-md hover:ring-1 hover:ring-on-tertiary-container/25 active:scale-[0.985] transition-all flex flex-col justify-between gap-space-sm cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider truncate">
              {t.analytics.profitability}
            </span>
            <span className="material-symbols-outlined text-on-tertiary-container text-[18px] shrink-0">
              savings
            </span>
          </div>

          <div className="flex flex-col gap-1 my-auto">
            <div className="flex items-baseline gap-1">
              <span
                data-testid="analytics-avg-cpw"
                className="font-headline-lg text-headline-lg text-on-surface tabular-nums"
              >
                {metrics.avgCpw}
              </span>
            </div>
            <span className="font-label-md text-label-md text-on-surface-variant">
              {t.analytics.avgCpw}
            </span>
            {metrics.cpwDeltaPercent < 0 && (
              <div className="inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-fixed-variant mt-1">
                <span className="material-symbols-outlined text-[14px]">trending_down</span>
                <span className="font-label-sm text-label-sm" data-testid="analytics-cpw-delta">
                  {t.analytics.cpwDeltaLabel(metrics.cpwDeltaPercent)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <p className="font-body-sm text-[11px] text-on-surface-variant leading-snug tabular-nums" data-testid="analytics-investment-summary">
              {t.analytics.investmentSummary(metrics.totalValue, metrics.totalUses)}
            </p>
            <p className="font-body-sm text-body-sm text-on-tertiary-container font-semibold leading-snug tabular-nums" data-testid="analytics-amortized-summary">
              {t.analytics.amortizedValueLabel(metrics.monthlySavings)}
            </p>
            <span className="inline-flex items-center gap-0.5 font-label-sm text-[11px] text-secondary pt-0.5">
              <span>{t.analytics.viewBreakdownHint}</span>
              <span className="material-symbols-outlined text-[14px]">chevron_right</span>
            </span>
          </div>
        </button>
      </div>

      {/* Least Worn Garment (real dynamic garment with fewest uses) */}
      <div
        data-testid="analytics-forgotten-card"
        className="bg-secondary-fixed rounded-2xl p-space-md shadow-[0_4px_16px_rgba(75,65,225,0.08)] flex flex-col gap-space-md relative overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined material-symbol-filled text-on-secondary text-[18px]">
                emoji_events
              </span>
            </div>
            <h2 className="font-headline-sm text-headline-sm text-on-secondary-fixed leading-snug">
              {t.analytics.forgottenTitle}
            </h2>
          </div>
          {readyForgottenGarment && (
            <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest text-secondary font-label-sm text-label-sm shrink-0 shadow-sm tabular-nums whitespace-nowrap">
              {t.analytics.unusedUsesLabel(readyForgottenGarment.uses)}
            </span>
          )}
        </div>

        {readyForgottenGarment ? (
          <div className="bg-surface-container-lowest rounded-xl p-space-md flex items-center gap-space-md shadow-sm">
            <div className="w-24 h-28 rounded-lg bg-surface-container-low overflow-hidden shrink-0 flex items-center justify-center">
              {readyForgottenGarment.image ? (
                <img
                  alt={readyForgottenGarment.alt}
                  src={readyForgottenGarment.image}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="material-symbols-outlined text-[28px] text-on-surface-variant">
                  checkroom
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1.5 min-w-0 flex-1">
              <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider truncate">
                {readyForgottenGarment.location}
              </span>
              <h3 className="font-title-md text-title-md text-on-surface leading-snug" data-testid="analytics-forgotten-name">
                {readyForgottenGarment.name}
              </h3>
              <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2">
                {t.analytics.forgottenPrompt(
                  readyForgottenGarment.price,
                  readyForgottenGarment.nextUseCpw
                )}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-surface-container-lowest rounded-xl p-space-md text-center shadow-sm">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t.analytics.noGarmentsPrompt}
            </p>
          </div>
        )}
      </div>

      {/* 2 AI Look Ideas Based on Live Weather + Past Dates / Period */}
      <section className="flex flex-col gap-space-sm" data-testid="analytics-ai-ideas">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="material-symbols-outlined text-secondary text-[20px] shrink-0">
              auto_awesome
            </span>
            <h3 className="font-title-md text-title-md text-on-surface">
              {t.analytics.aiIdeasTitle}
            </h3>
          </div>
          {aiIdeas.length > 0 && (
            <button
              type="button"
              aria-label={t.analytics.aiRefresh}
              disabled={aiLoading}
              onClick={() => void fetchAnalyticsIdeas()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low text-secondary font-label-sm text-label-sm shrink-0 hover:bg-secondary-fixed/50 disabled:opacity-60 cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[15px] ${
                  aiLoading ? 'animate-spin' : ''
                }`}
              >
                refresh
              </span>
              <span>{t.analytics.aiRefresh}</span>
            </button>
          )}
        </div>

        {/* Weather & Period Context Bar */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-[11px] leading-4 text-on-surface-variant">
          <span className="inline-flex items-center gap-1 text-on-surface font-label-sm">
            <span className="material-symbols-outlined text-[15px] text-secondary">
              {weatherIcon}
            </span>
            <span>{weatherSummaryText}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-label-sm">
            <span className="material-symbols-outlined text-[14px] text-secondary">
              history
            </span>
            <span>{periodLabel}</span>
          </span>
        </div>

        {aiContextNote && !aiLoading && (
          <p className="font-body-sm text-[12px] leading-4 text-on-surface-variant">
            {aiContextNote}
          </p>
        )}

        {aiLoading && aiIdeas.length === 0 ? (
          <div
            data-testid="analytics-ai-loading"
            className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm flex items-center gap-3 text-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[20px] text-secondary animate-spin">
              progress_activity
            </span>
            <span className="font-body-sm text-body-sm">{t.analytics.aiGenerating}</span>
          </div>
        ) : aiError ? (
          <div
            role="alert"
            className="rounded-2xl bg-error-container/50 text-on-error-container p-3.5 flex items-center justify-between gap-2"
          >
            <span className="font-body-sm text-body-sm">{aiError}</span>
            <button
              type="button"
              onClick={() => void fetchAnalyticsIdeas()}
              className="px-3 py-1.5 rounded-lg bg-error text-on-error font-label-sm text-label-sm shrink-0 cursor-pointer"
            >
              {t.analytics.aiRefresh}
            </button>
          </div>
        ) : aiIdeas.length === 0 ? (
          <div
            data-testid="analytics-ai-idle"
            className="rounded-2xl bg-surface-container-lowest p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-outline-variant/25 flex flex-col gap-3"
          >
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              {readyGarments.length > 0 ? t.analytics.aiIdlePrompt : t.analytics.noGarmentsPrompt}
            </p>
            <button
              type="button"
              data-testid="analytics-generate-ai-btn"
              disabled={aiLoading || readyGarments.length === 0}
              onClick={() => void fetchAnalyticsIdeas()}
              className="w-full h-11 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                auto_awesome
              </span>
              <span>{t.analytics.aiGenerateBtn}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter">
            {aiIdeas.map((idea, idx) => {
              const isSelected = selectedIdeaIdx === idx;
              return (
                <button
                  key={idea.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedIdeaIdx(idx)}
                  className={`w-full text-left rounded-2xl p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col gap-2.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-secondary-fixed/40 ring-1 ring-secondary/35'
                      : 'bg-surface-container-lowest'
                  }`}
                >
                  <div className="flex items-center gap-space-sm">
                    <div className="flex items-center -space-x-3 shrink-0 pl-1">
                      {idea.images.map((img, i) => (
                        <div
                          key={i}
                          className="w-12 h-14 rounded-lg bg-surface-container-low overflow-hidden shadow-sm border border-surface-container-lowest"
                        >
                          <img
                            alt={img.alt}
                            src={img.src}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                      <span className="font-label-lg text-label-lg text-on-surface">
                        {idea.title}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        {idea.subtitle}
                      </span>
                    </div>

                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-secondary' : 'bg-surface-container'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[16px] ${
                          isSelected ? 'text-on-secondary' : 'text-on-surface-variant'
                        }`}
                      >
                        check
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 text-[11px] leading-4 bg-surface-container-lowest/85 rounded-xl px-2.5 py-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-label-sm text-secondary shrink-0">
                        {t.analytics.aiWeatherTag}:
                      </span>
                      <span className="text-on-surface-variant">{idea.weatherReason}</span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-label-sm text-secondary shrink-0">
                        {t.analytics.aiHistoryTag}:
                      </span>
                      <span className="text-on-surface-variant">{idea.historyReason}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Accept Challenge CTA — visible ONLY after AI look ideas are generated */}
      {aiIdeas.length > 0 && !aiLoading && (() => {
        const selectedIdea = aiIdeas[selectedIdeaIdx];
        const isSelectedAccepted = Boolean(
          selectedIdea && acceptedIdeaIds.includes(selectedIdea.id)
        );
        return (
          <button
            type="button"
            data-testid="analytics-accept-challenge-btn"
            onClick={handleConfirmSelectedIdea}
            className={`w-full h-12 rounded-xl font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(0,0,0,0.12)] active:scale-[0.98] transition-all cursor-pointer ${
              isSelectedAccepted
                ? 'bg-on-tertiary-container text-on-tertiary'
                : 'bg-primary text-on-primary'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                isSelectedAccepted ? 'material-symbol-filled' : ''
              }`}
            >
              {isSelectedAccepted ? 'celebration' : 'check_circle'}
            </span>
            <span>
              {isSelectedAccepted
                ? t.usageReview.addedToTodayCalendar
                : t.analytics.acceptChallenge}
            </span>
          </button>
        );
      })()}

      {/* Clickable Card: View All Saved Looks + Last-Used Date */}
      <button
        type="button"
        data-testid="analytics-open-saved-looks"
        onClick={() => setShowSavedLooksModal(true)}
        className="w-full text-left rounded-2xl bg-surface-container-lowest p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-secondary/20 flex items-center justify-between gap-3 hover:bg-secondary-fixed/20 active:scale-[0.99] transition-all cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">style</span>
          </span>
          <div className="flex flex-col min-w-0 gap-0.5">
            <span className="font-title-md text-title-md text-on-surface">
              {t.analytics.savedLooksBtn(savedLooksWithLastUsed.length)}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {t.analytics.savedLooksSubtitle}
            </span>
          </div>
        </div>
        <span className="material-symbols-outlined text-secondary text-[22px] shrink-0">
          chevron_right
        </span>
      </button>

      {/* Sold, Given Away & Discarded Garments History + Financial Balance */}
      <section
        data-testid="disposed-history-section"
        className="bg-surface-container-lowest rounded-2xl p-space-md shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col gap-space-md"
      >
        <div className="flex flex-col gap-0.5">
          <h3 className="font-headline-sm text-headline-sm text-on-surface">
            {t.analytics.historyTitle}
          </h3>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {t.analytics.historySubtitle}
          </p>
        </div>

        {/* 3 Financial Summary Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-surface-container-low p-2.5 flex flex-col gap-0.5">
            <span className="font-label-sm text-[10px] text-on-surface-variant uppercase">
              {t.analytics.totalSpent}
            </span>
            <span className="font-title-md text-title-md text-on-surface tabular-nums">
              ${disposalSummary.totalSpent.toFixed(2)}
            </span>
          </div>
          <div className="rounded-xl bg-tertiary-fixed/40 p-2.5 flex flex-col gap-0.5">
            <span className="font-label-sm text-[10px] text-on-tertiary-fixed-variant uppercase">
              {t.analytics.totalRecovered}
            </span>
            <span className="font-title-md text-title-md text-on-tertiary-container tabular-nums">
              +${disposalSummary.totalRecovered.toFixed(2)}
            </span>
          </div>
          <div className="rounded-xl bg-secondary-fixed/45 p-2.5 flex flex-col gap-0.5">
            <span className="font-label-sm text-[10px] text-on-secondary-fixed uppercase">
              {t.analytics.netBalance}
            </span>
            <span className="font-title-md text-title-md text-secondary tabular-nums">
              {disposalSummary.netBalance >= 0 ? '+' : '-'}$
              {Math.abs(disposalSummary.netBalance).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Outcome Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `${t.analytics.outcomeAll} (${disposalSummary.counts.total})` },
              { id: 'sold', label: `${t.analytics.outcomeSold} (${disposalSummary.counts.sold})` },
              { id: 'donated', label: `${t.analytics.outcomeDonated} (${disposalSummary.counts.donated})` },
              { id: 'discarded', label: `${t.analytics.outcomeDiscarded} (${disposalSummary.counts.discarded})` },
            ] as const
          ).map((tab) => {
            const isActive = outcomeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setOutcomeFilter(tab.id)}
                className={`px-3 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Disposed Garment Rows */}
        {filteredDisposed.length === 0 ? (
          <div className="rounded-xl bg-surface-container-low p-4 text-center">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t.analytics.emptyHistory}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredDisposed.map((item) => {
              const badgeClass =
                item.outcome === 'sold'
                  ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant'
                  : item.outcome === 'donated'
                    ? 'bg-secondary-fixed/70 text-on-secondary-fixed'
                    : 'bg-error-container/70 text-on-error-container';
              const badgeLabel =
                item.outcome === 'sold'
                  ? language === 'en'
                    ? 'Sold'
                    : language === 'it'
                      ? 'Venduto'
                      : 'Vendida'
                  : item.outcome === 'donated'
                    ? language === 'en'
                      ? 'Given away'
                      : language === 'it'
                        ? 'Regalato'
                        : 'Regalada'
                    : language === 'en'
                      ? 'Discarded'
                      : language === 'it'
                        ? 'Buttato'
                        : 'Tirada';

              return (
                <article
                  key={item.id}
                  className="rounded-xl bg-surface-container-low p-2.5 flex items-center gap-2.5"
                >
                  <div className="w-12 h-14 rounded-lg bg-surface-container-lowest overflow-hidden shrink-0 flex items-center justify-center p-1">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.alt}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
                        checkroom
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-label-lg text-label-lg text-on-surface truncate">
                        {item.name}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full font-label-sm text-[10px] ${badgeClass}`}>
                        {badgeLabel}
                      </span>
                    </div>
                    <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                      {[item.brand, item.date].filter(Boolean).join(' · ')}
                    </span>
                    <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap text-[11px] pt-0.5 whitespace-nowrap">
                      <span className="text-on-surface-variant tabular-nums">
                        {t.analytics.spentLabel}:{' '}
                        <strong className="text-on-surface">
                          ${item.spentAmount.toFixed(2)}
                        </strong>
                      </span>
                      <span className="text-on-surface-variant tabular-nums">
                        {t.analytics.recoveredLabel}:{' '}
                        <strong
                          className={
                            item.recoveredAmount > 0
                              ? 'text-emerald-700 font-semibold'
                              : 'text-on-surface-variant'
                          }
                        >
                          {item.recoveredAmount > 0
                            ? `+$${item.recoveredAmount.toFixed(2)}`
                            : '$0.00'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  {onRestoreDisposedGarment && (
                    <button
                      type="button"
                      aria-label={`${t.analytics.restoreToWardrobe}: ${item.name}`}
                      onClick={() => setPendingRestoreItem(item)}
                      className="w-8 h-8 rounded-full bg-surface-container-lowest text-on-surface-variant hover:text-secondary flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">undo</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: All Saved Looks with Last-Used Date */}
      {showSavedLooksModal && (
        <div
          className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.analytics.savedLooksModalTitle}
          data-testid="analytics-saved-looks-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSavedLooksModal(false);
          }}
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-5 pb-6 shadow-2xl max-h-[84vh] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-outline-variant/40">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">style</span>
                </span>
                <h3 className="font-headline-sm text-headline-sm text-on-surface truncate">
                  {t.analytics.savedLooksModalTitle} ({savedLooksWithLastUsed.length})
                </h3>
              </div>
              <button
                type="button"
                aria-label={t.analytics.closeModal}
                onClick={() => setShowSavedLooksModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 flex flex-col gap-2.5 pr-0.5">
              {savedLooksWithLastUsed.length === 0 ? (
                <div className="rounded-2xl bg-surface-container-low p-5 flex flex-col items-center text-center gap-3">
                  <span className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant">
                    <span className="material-symbols-outlined text-[22px]">checkroom</span>
                  </span>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {t.analytics.savedLooksEmpty}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSavedLooksModal(false);
                      onOpenSavedLooksInStudio();
                    }}
                    className="h-9 px-4 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md cursor-pointer"
                  >
                    {t.analytics.openInStudio}
                  </button>
                </div>
              ) : (
                savedLooksWithLastUsed.map((look) => {
                  const lookItems = Array.isArray(look.items) ? look.items : [];
                  return (
                    <article
                      key={look.id}
                      data-testid={`analytics-saved-look-row-${look.id}`}
                      className="rounded-2xl bg-surface-container-low p-3 flex flex-col gap-2.5 border border-outline-variant/25"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex -space-x-2 shrink-0 pt-0.5">
                          {lookItems.length > 0 ? (
                            lookItems.slice(0, 4).map((item, idx) => (
                              <div
                                key={`${look.id}-${item.id}-${idx}`}
                                className="w-10 h-10 rounded-xl bg-surface-container-lowest ring-2 ring-surface-container-low overflow-hidden flex items-center justify-center p-0.5"
                              >
                                <img
                                  src={item.image}
                                  alt={item.alt || item.name}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            ))
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-surface-container-lowest ring-2 ring-surface-container-low flex items-center justify-center text-on-surface-variant">
                              <span className="material-symbols-outlined text-[18px]">checkroom</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-label-lg text-label-lg text-on-surface truncate">
                              {look.title}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-secondary font-label-sm text-[10px] shrink-0 tabular-nums">
                              {look.harmonyScore}%
                            </span>
                          </div>
                          <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                            {look.occasion}
                          </span>
                          {lookItems.length > 0 && (
                            <span className="font-body-sm text-[11px] text-on-surface-variant/90 truncate">
                              {lookItems.map((item) => item.name).join(' + ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline-variant/30 flex-wrap">
                        <div className="flex items-center gap-1.5 text-[11px] font-label-sm">
                          <span className="material-symbols-outlined text-[15px] text-secondary">
                            history
                          </span>
                          {look.lastUsedDate ? (
                            <span className="text-on-surface">
                              {t.analytics.lastUsedLabel(look.lastUsedDate)}{' '}
                              <span className="text-on-surface-variant font-normal">
                                ({t.analytics.usageCountLabel(look.usageCount)})
                              </span>
                            </span>
                          ) : (
                            <span className="text-on-surface-variant">
                              {t.analytics.neverUsedLabel} ·{' '}
                              {t.analytics.savedOnLabel(look.savedAt.slice(0, 10))}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setShowSavedLooksModal(false);
                            onOpenSavedLooksInStudio();
                          }}
                          className="h-7 px-2.5 rounded-lg bg-secondary/12 text-secondary hover:bg-secondary/20 font-label-sm text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">edit</span>
                          <span>{t.analytics.openInStudio}</span>
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
      {/* Read-Only Calculation Breakdown Modal for Uso del armario & Rentabilidad */}
      {detailModalTab && (
        <div
          className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            detailModalTab === 'usage'
              ? t.analytics.usageDetailTitle
              : t.analytics.profitabilityDetailTitle
          }
          data-testid="analytics-metrics-detail-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalTab(null);
          }}
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-5 pb-6 shadow-2xl max-h-[86vh] flex flex-col gap-3.5">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-outline-variant/40">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shrink-0 mt-0.5">
                  <span className="material-symbols-outlined text-[19px]">
                    {detailModalTab === 'usage' ? 'pie_chart' : 'savings'}
                  </span>
                </span>
                <div className="flex flex-col min-w-0 gap-0.5">
                  <h3 className="font-headline-sm text-headline-sm text-on-surface leading-snug">
                    {detailModalTab === 'usage'
                      ? t.analytics.usageDetailTitle
                      : t.analytics.profitabilityDetailTitle}
                  </h3>
                  <span
                    data-testid="analytics-detail-readonly-badge"
                    className="inline-flex items-center gap-1 font-label-sm text-[11px] text-on-surface-variant"
                  >
                    <span className="material-symbols-outlined text-[13px] text-secondary">
                      lock
                    </span>
                    <span>{t.analytics.readOnlyDetailBadge}</span>
                  </span>
                </div>
              </div>
              <button
                type="button"
                data-testid="analytics-detail-close-btn"
                aria-label={t.analytics.closeModal}
                onClick={() => setDetailModalTab(null)}
                className="w-8 h-8 rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Segment Switch: Uso del armario / Rentabilidad */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low shrink-0">
              <button
                type="button"
                data-testid="analytics-detail-tab-usage"
                aria-pressed={detailModalTab === 'usage'}
                onClick={() => setDetailModalTab('usage')}
                className={`py-1.5 rounded-full font-label-sm text-label-sm transition-all cursor-pointer ${
                  detailModalTab === 'usage'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.analytics.monthlyUsage}
              </button>
              <button
                type="button"
                data-testid="analytics-detail-tab-profitability"
                aria-pressed={detailModalTab === 'profitability'}
                onClick={() => setDetailModalTab('profitability')}
                className={`py-1.5 rounded-full font-label-sm text-label-sm transition-all cursor-pointer ${
                  detailModalTab === 'profitability'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.analytics.profitability}
              </button>
            </div>

            {/* Scrollable Read-Only Breakdown Body */}
            <div className="overflow-y-auto flex-1 flex flex-col gap-3 pr-0.5">
              {detailModalTab === 'usage' ? (
                <>
                  {/* Formula Card */}
                  <div
                    data-testid="analytics-usage-formula-box"
                    className="rounded-2xl bg-secondary-fixed/40 border border-secondary/20 p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label-md text-label-md text-secondary">
                        {t.analytics.usageFormulaTitle}
                      </span>
                      <span className="font-headline-sm text-headline-sm text-on-surface tabular-nums">
                        {breakdown.usagePercent}%
                      </span>
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface font-medium tabular-nums bg-surface-container-lowest/90 rounded-xl px-3 py-2">
                      {t.analytics.usageFormulaDesc(
                        breakdown.usedGarments,
                        breakdown.totalGarments,
                        breakdown.usagePercent
                      )}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-surface-container-lowest p-2.5 flex flex-col gap-0.5">
                        <span className="font-label-sm text-[10px] text-on-surface-variant uppercase">
                          {t.analytics.wornGarmentsLabel}
                        </span>
                        <span className="font-title-md text-title-md text-on-tertiary-container tabular-nums">
                          {breakdown.usedGarments}
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-container-lowest p-2.5 flex flex-col gap-0.5">
                        <span className="font-label-sm text-[10px] text-on-surface-variant uppercase">
                          {t.analytics.unwornGarmentsLabel}
                        </span>
                        <span className="font-title-md text-title-md text-on-surface tabular-nums">
                          {breakdown.unusedGarments}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Origin of Wear Counts */}
                  <div className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-1 border border-outline-variant/25">
                    <span className="font-label-md text-label-md text-on-surface flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        verified
                      </span>
                      <span>{t.analytics.usageSourcesTitle}</span>
                    </span>
                    <p className="font-body-sm text-[12px] text-on-surface-variant leading-snug tabular-nums">
                      {t.analytics.usageSourcesDesc(
                        breakdown.confirmedCalendarLooksCount,
                        breakdown.confirmedTripsCount
                      )}
                    </p>
                  </div>

                  {/* Per-Garment Read-Only List */}
                  <div className="flex flex-col gap-2">
                    <span className="font-label-md text-label-md text-on-surface">
                      {t.analytics.garmentUsesBreakdownTitle} ({breakdown.garmentRows.length})
                    </span>

                    {breakdown.garmentRows.length === 0 ? (
                      <div className="rounded-xl bg-surface-container-low p-4 text-center">
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          {t.analytics.noGarmentsPrompt}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5" data-testid="analytics-usage-garments-list">
                        {[...breakdown.garmentRows]
                          .sort((a, b) => b.totalUses - a.totalUses || b.price - a.price)
                          .map((row) => (
                            <article
                              key={row.id}
                              className="rounded-xl bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="w-10 h-11 rounded-lg bg-surface-container-lowest overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                                  {row.image ? (
                                    <img
                                      src={row.image}
                                      alt={row.alt}
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                                      checkroom
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col min-w-0 gap-0.5">
                                  <span className="font-label-md text-label-md text-on-surface truncate">
                                    {row.name}
                                  </span>
                                  <span className="font-body-sm text-[11px] text-on-surface-variant leading-snug tabular-nums">
                                    {row.location}
                                    {row.calendarUses > 0
                                      ? ` · ${t.analytics.calendarUsesTag(row.calendarUses)}`
                                      : ''}
                                    {row.tripUses > 0
                                      ? ` · ${t.analytics.tripUsesTag(row.tripUses)}`
                                      : ''}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-full font-label-sm text-[11px] shrink-0 tabular-nums ${
                                  row.totalUses > 0
                                    ? 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant'
                                    : 'bg-surface-container text-on-surface-variant'
                                }`}
                              >
                                {t.analytics.usageCountLabel(row.totalUses)}
                              </span>
                            </article>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {/* Formula 1: CPW Medio Real */}
                  <div
                    data-testid="analytics-cpw-formula-box"
                    className="rounded-2xl bg-secondary-fixed/40 border border-secondary/20 p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label-md text-label-md text-secondary">
                        {t.analytics.cpwFormulaTitle}
                      </span>
                      <span className="font-headline-sm text-headline-sm text-on-surface tabular-nums">
                        {breakdown.avgCpw}
                      </span>
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface font-medium tabular-nums bg-surface-container-lowest/90 rounded-xl px-3 py-2">
                      {t.analytics.cpwFormulaDesc(
                        breakdown.totalValue,
                        breakdown.totalUses,
                        breakdown.avgCpw
                      )}
                    </p>
                    {breakdown.cpwDeltaPercent < 0 && (
                      <p className="font-body-sm text-[12px] text-on-tertiary-container font-medium tabular-nums">
                        {t.analytics.cpwVsFirstWearDesc(
                          breakdown.avgPurchasePrice,
                          breakdown.avgCpw,
                          breakdown.cpwDeltaPercent
                        )}
                      </p>
                    )}
                  </div>

                  {/* Formula 2: Amortized & Recovered Value */}
                  <div
                    data-testid="analytics-amortized-formula-box"
                    className="rounded-2xl bg-tertiary-fixed/35 border border-on-tertiary-container/20 p-3.5 flex flex-col gap-2"
                  >
                    <span className="font-label-md text-label-md text-on-tertiary-fixed-variant">
                      {t.analytics.amortizedFormulaTitle}
                    </span>
                    <div className="rounded-xl bg-surface-container-lowest/95 px-3 py-2.5 flex flex-col gap-1.5 text-[12px] tabular-nums">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-on-surface-variant">
                          {t.analytics.repeatWearFormulaLabel}
                        </span>
                        <span className="font-semibold text-on-surface shrink-0">
                          ${breakdown.repeatWearValue.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-on-surface-variant">
                          {t.analytics.recoveredFormulaLabel(breakdown.disposedRecoveredCount)}
                        </span>
                        <span className="font-semibold text-on-tertiary-container shrink-0">
                          +${breakdown.recoveredFromSales.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-outline-variant/30">
                        <span className="font-label-md text-on-surface">
                          {t.analytics.totalAmortizedFormulaLabel}
                        </span>
                        <span className="font-title-md text-on-tertiary-container shrink-0">
                          ${breakdown.monthlySavings}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Per-Garment Cost & Amortization List */}
                  <div className="flex flex-col gap-2">
                    <span className="font-label-md text-label-md text-on-surface">
                      {t.analytics.garmentCostBreakdownTitle} ({breakdown.garmentRows.length})
                    </span>

                    {breakdown.garmentRows.length === 0 ? (
                      <div className="rounded-xl bg-surface-container-low p-4 text-center">
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          {t.analytics.noGarmentsPrompt}
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5" data-testid="analytics-profitability-garments-list">
                        {[...breakdown.garmentRows]
                          .sort((a, b) => b.amortizedValue - a.amortizedValue || b.price - a.price)
                          .map((row) => (
                            <article
                              key={row.id}
                              className="rounded-xl bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="w-10 h-11 rounded-lg bg-surface-container-lowest overflow-hidden shrink-0 flex items-center justify-center p-0.5">
                                  {row.image ? (
                                    <img
                                      src={row.image}
                                      alt={row.alt}
                                      className="w-full h-full object-contain"
                                    />
                                  ) : (
                                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                                      checkroom
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-col min-w-0 gap-0.5">
                                  <span className="font-label-md text-label-md text-on-surface truncate">
                                    {row.name}
                                  </span>
                                  <span className="font-body-sm text-[11px] text-on-surface-variant leading-snug tabular-nums">
                                    ${row.price.toFixed(2)} ÷ {row.totalUses} ·{' '}
                                    {t.analytics.amortizedTag(row.amortizedValue)}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-full font-label-sm text-[11px] shrink-0 tabular-nums ${
                                  row.cpw !== null
                                    ? 'bg-secondary-fixed text-secondary'
                                    : 'bg-surface-container text-on-surface-variant'
                                }`}
                              >
                                {row.cpw !== null
                                  ? `$${row.cpw.toFixed(2)}`
                                  : t.analytics.noUsesYetCpw}
                              </span>
                            </article>
                          ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmActionDialog
        open={pendingRestoreItem !== null}
        title={t.confirm.restoreGarmentTitle}
        message={
          pendingRestoreItem
            ? t.confirm.restoreGarmentMsg(pendingRestoreItem.name)
            : ''
        }
        confirmLabel={t.confirm.confirmBtn}
        cancelLabel={t.confirm.cancelBtn}
        variant="primary"
        onConfirm={() => {
          if (pendingRestoreItem && onRestoreDisposedGarment) {
            onRestoreDisposedGarment(pendingRestoreItem.id);
          }
          setPendingRestoreItem(null);
        }}
        onCancel={() => setPendingRestoreItem(null)}
      />
    </div>
  );
}

