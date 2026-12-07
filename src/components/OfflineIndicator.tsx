import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { LanguageCode } from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';

interface OfflineIndicatorProps {
  language: LanguageCode;
}

export function OfflineIndicator({ language }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();
  const t = TRANSLATIONS[language];

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[85] max-w-[390px] w-[calc(100%-2rem)] rounded-xl bg-inverse-surface text-inverse-on-surface px-3.5 py-2.5 shadow-lg flex items-center gap-2.5"
    >
      <span
        aria-hidden="true"
        className="w-2.5 h-2.5 rounded-full bg-tertiary-fixed animate-pulse shrink-0"
      />
      <span className="font-label-sm text-label-sm leading-snug">
        {t.pwa.offlineBanner}
      </span>
    </div>
  );
}
