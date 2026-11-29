import React, { useEffect, useMemo, useState } from 'react';
import type {
  CalendarOutfitEntry,
  Garment,
  LanguageCode,
  TripPlan,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { formatTripDateRange } from '../utils/wardrobeLogic';

export type PendingUsageItem =
  | { kind: 'calendar'; entry: CalendarOutfitEntry }
  | { kind: 'trip'; trip: TripPlan };

interface UsageConfirmationModalProps {
  language: LanguageCode;
  item: PendingUsageItem | null;
  totalPendingCount: number;
  garments: Garment[];
  onConfirmCalendarLook: (entryId: string, worn: boolean) => void;
  onConfirmTripUsage: (
    tripId: string,
    countsByItemId: Record<string, number>,
    dismissed: boolean
  ) => void;
  onSnooze: () => void;
}

const LOCALE_MAP: Record<LanguageCode, string> = {
  es: 'es-ES',
  en: 'en-GB',
  it: 'it-IT',
};

function formatHumanDate(isoDate: string, locale: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function UsageConfirmationModal({
  language,
  item,
  totalPendingCount,
  garments,
  onConfirmCalendarLook,
  onConfirmTripUsage,
  onSnooze,
}: UsageConfirmationModalProps) {
  const t = TRANSLATIONS[language];
  const locale = LOCALE_MAP[language];

  const [tripCounts, setTripCounts] = useState<Record<string, number>>({});

  const packedTripItems = useMemo(() => {
    if (!item || item.kind !== 'trip') return [];
    return item.trip.items.filter((pk) => pk.packed);
  }, [item]);

  const garmentById = useMemo(
    () => new Map(garments.map((g) => [g.id, g])),
    [garments]
  );

  const garmentByLowerName = useMemo(
    () => new Map(garments.map((g) => [g.name.trim().toLowerCase(), g])),
    [garments]
  );

  useEffect(() => {
    if (!item || item.kind !== 'trip') return;
    const initial: Record<string, number> = {};
    for (const pk of item.trip.items) {
      if (pk.packed) {
        initial[pk.id] =
          typeof pk.wornCount === 'number' && pk.wornCount > 0 ? pk.wornCount : 1;
      }
    }
    setTripCounts(initial);
  }, [item]);

  if (!item) return null;

  const maxTripCount =
    item.kind === 'trip' ? Math.max(item.trip.daysCount * 2, 30) : 30;

  const handleAdjustTripCount = (itemId: string, delta: number) => {
    setTripCounts((prev) => {
      const current = prev[itemId] ?? 0;
      const next = Math.max(0, Math.min(maxTripCount, current + delta));
      return { ...prev, [itemId]: next };
    });
  };

  const handleToggleTripItem = (itemId: string) => {
    setTripCounts((prev) => {
      const current = prev[itemId] ?? 0;
      return { ...prev, [itemId]: current > 0 ? 0 : 1 };
    });
  };

  const handleSetAllTripCounts = (val: number) => {
    const next: Record<string, number> = {};
    for (const pk of packedTripItems) {
      next[pk.id] = val;
    }
    setTripCounts(next);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        item.kind === 'calendar'
          ? t.usageReview.calendarModalTitle
          : t.usageReview.tripModalTitle(item.trip.destination)
      }
      data-testid="usage-confirmation-modal"
      className="fixed inset-0 z-[85] flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label={t.usageReview.laterBtn}
        onClick={onSnooze}
        className="fixed inset-0 bg-primary/50 backdrop-blur-sm cursor-pointer"
      />

      <div className="relative z-10 w-full max-w-[400px] max-h-[86vh] bg-surface-container-lowest rounded-2xl shadow-2xl border border-outline-variant/25 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 pt-4 pb-3 border-b border-outline-variant/20 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-full bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">
                {item.kind === 'calendar' ? 'event_available' : 'luggage'}
              </span>
            </span>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary">
                  {item.kind === 'calendar'
                    ? t.usageReview.calendarModalBadge
                    : t.usageReview.tripModalBadge}
                </span>
                {totalPendingCount > 1 && (
                  <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-label-sm text-[11px] tabular-nums">
                    1 / {totalPendingCount}
                  </span>
                )}
              </div>
              <h3 className="font-title-md text-title-md text-on-surface mt-0.5">
                {item.kind === 'calendar'
                  ? t.usageReview.calendarModalTitle
                  : t.usageReview.tripModalTitle(item.trip.destination)}
              </h3>
            </div>
          </div>

          <button
            type="button"
            aria-label={t.usageReview.laterBtn}
            onClick={onSnooze}
            className="w-8 h-8 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant flex items-center justify-center shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Body */}
        {item.kind === 'calendar' ? (
          <div className="p-4 flex flex-col gap-3.5 overflow-y-auto">
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              {t.usageReview.calendarModalSubtitle(formatHumanDate(item.entry.date, locale))}
            </p>

            <div className="rounded-2xl bg-surface-container-low p-3 flex items-start gap-3">
              {item.entry.image ? (
                <div className="w-16 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0">
                  <img
                    src={item.entry.image}
                    alt={item.entry.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-14 h-16 rounded-xl bg-secondary-fixed/60 text-secondary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]">checkroom</span>
                </div>
              )}

              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <span className="font-label-lg text-label-lg text-on-surface">
                  {item.entry.title}
                </span>
                <span className="inline-flex w-fit px-2 py-0.5 rounded-full bg-tertiary-fixed/60 text-on-tertiary-fixed-variant font-label-sm text-[11px]">
                  {item.entry.occasion}
                </span>
                <span className="font-body-sm text-[12px] text-on-surface-variant">
                  {formatHumanDate(item.entry.date, locale)}
                </span>
              </div>
            </div>

            {item.entry.garmentNames.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="font-label-sm text-label-sm text-on-surface-variant">
                  {t.usageReview.calendarGarmentsHint}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {item.entry.garmentNames.map((name, idx) => (
                    <span
                      key={`${name}-${idx}`}
                      className="px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface font-label-sm text-[12px]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="decline-look-worn-btn"
                  onClick={() => onConfirmCalendarLook(item.entry.id, false)}
                  className="flex-1 h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md cursor-pointer transition-colors"
                >
                  {t.usageReview.declineLookWornBtn}
                </button>
                <button
                  type="button"
                  data-testid="confirm-look-worn-btn"
                  onClick={() => onConfirmCalendarLook(item.entry.id, true)}
                  className="flex-1 h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  <span>{t.usageReview.confirmLookWornBtn}</span>
                </button>
              </div>
              <button
                type="button"
                data-testid="snooze-usage-modal-btn"
                onClick={onSnooze}
                className="w-full py-2 text-center font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                {t.usageReview.laterBtn}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 flex flex-col gap-3 overflow-hidden">
            <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
              {t.usageReview.tripModalSubtitle(
                formatTripDateRange(item.trip.startDate, item.trip.endDate, locale)
              )}
            </p>

            {/* Quick Bulk Controls */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleSetAllTripCounts(1)}
                className="px-2.5 py-1 rounded-lg bg-secondary-fixed/60 text-secondary font-label-sm text-label-sm hover:bg-secondary-fixed cursor-pointer"
              >
                {t.usageReview.tripSetAllOne}
              </button>
              <button
                type="button"
                onClick={() => handleSetAllTripCounts(0)}
                className="px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface-variant font-label-sm text-label-sm hover:bg-surface-container cursor-pointer"
              >
                {t.usageReview.tripClearAll}
              </button>
            </div>

            {/* Packed Garments List with Count Steppers */}
            <div
              data-testid="trip-usage-items-list"
              className="flex flex-col gap-2 overflow-y-auto max-h-[38vh] pr-0.5"
            >
              {packedTripItems.map((pk) => {
                const count = tripCounts[pk.id] ?? 0;
                const isUsed = count > 0;
                const matchedGarment =
                  (pk.garmentId ? garmentById.get(pk.garmentId) : undefined) ??
                  garmentByLowerName.get(pk.name.trim().toLowerCase());

                return (
                  <div
                    key={pk.id}
                    data-testid={`trip-usage-row-${pk.id}`}
                    className={`rounded-xl p-2.5 border flex items-center justify-between gap-2.5 transition-colors ${
                      isUsed
                        ? 'bg-secondary-fixed/25 border-secondary/30'
                        : 'bg-surface-container-low border-outline-variant/20'
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isUsed}
                      aria-label={t.usageReview.toggleUsedAria(pk.name)}
                      onClick={() => handleToggleTripItem(pk.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isUsed
                            ? 'bg-secondary text-on-secondary'
                            : 'bg-surface-container-lowest border border-outline-variant'
                        }`}
                      >
                        {isUsed && (
                          <span className="material-symbols-outlined text-[15px]">check</span>
                        )}
                      </span>
                      {matchedGarment?.image && (
                        <img
                          src={matchedGarment.image}
                          alt={pk.name}
                          className="w-9 h-10 rounded-lg object-cover bg-surface-container shrink-0"
                        />
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="font-label-md text-label-md text-on-surface truncate">
                          {pk.name}
                        </span>
                        <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                          {t.usageReview.tripTimesLabel(count)}
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={t.usageReview.decreaseUsesAria(pk.name)}
                        data-testid={`trip-usage-minus-${pk.id}`}
                        disabled={count <= 0}
                        onClick={() => handleAdjustTripCount(pk.id, -1)}
                        className="w-8 h-8 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-on-surface flex items-center justify-center disabled:opacity-40 hover:bg-surface-container cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">remove</span>
                      </button>
                      <span
                        data-testid={`trip-usage-count-${pk.id}`}
                        className="w-7 text-center font-label-lg text-label-lg text-on-surface tabular-nums"
                      >
                        {count}
                      </span>
                      <button
                        type="button"
                        aria-label={t.usageReview.increaseUsesAria(pk.name)}
                        data-testid={`trip-usage-plus-${pk.id}`}
                        disabled={count >= maxTripCount}
                        onClick={() => handleAdjustTripCount(pk.id, 1)}
                        className="w-8 h-8 rounded-lg bg-secondary text-on-secondary flex items-center justify-center disabled:opacity-40 hover:opacity-90 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">add</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant/20">
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  data-testid="dismiss-trip-usage-btn"
                  onClick={() => onConfirmTripUsage(item.trip.id, {}, true)}
                  className="px-3 py-2.5 min-h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-[13px] leading-tight shrink-0 cursor-pointer"
                >
                  {t.usageReview.dismissTripUsageBtn}
                </button>
                <button
                  type="button"
                  data-testid="confirm-trip-usage-btn"
                  onClick={() => onConfirmTripUsage(item.trip.id, tripCounts, false)}
                  className="flex-1 px-3 py-2.5 min-h-11 rounded-xl bg-primary text-on-primary font-label-lg text-[13px] leading-tight flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-transform cursor-pointer text-center"
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0">check_circle</span>
                  <span>{t.usageReview.confirmTripUsageBtn}</span>
                </button>
              </div>
              <button
                type="button"
                data-testid="snooze-usage-modal-btn"
                onClick={onSnooze}
                className="w-full py-1.5 text-center font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                {t.usageReview.laterBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
