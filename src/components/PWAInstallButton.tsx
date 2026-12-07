import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { LanguageCode } from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';

interface PWAInstallButtonProps {
  language: LanguageCode;
  variant?: 'header' | 'card';
}

export function PWAInstallButton({
  language,
  variant = 'header',
}: PWAInstallButtonProps) {
  const t = TRANSLATIONS[language];
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Never show install prompts once running inside an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleActionClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuideModal(true);
  };

  const guideModal = showGuideModal ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.pwa.guideTitle}
      className="fixed inset-0 z-[90] flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4"
    >
      <button
        type="button"
        aria-label={t.pwa.closeGuide}
        onClick={() => setShowGuideModal(false)}
        className="fixed inset-0 bg-primary/45 backdrop-blur-sm cursor-pointer"
      />
      <div className="relative z-10 w-full max-w-[430px] bg-surface-container-lowest rounded-t-2xl sm:rounded-2xl p-space-md pb-6 pb-safe shadow-xl flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="WearWhere"
              className="w-10 h-10 rounded-xl shadow-sm shrink-0"
            />
            <h3 className="font-title-md text-title-md text-on-surface truncate">
              {t.pwa.guideTitle}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t.pwa.closeGuide}
            onClick={() => setShowGuideModal(false)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-2 text-body-sm font-body-sm text-on-surface">
          {isIOS ? (
            <>
              <p>{t.pwa.iosStep1}</p>
              <p>{t.pwa.iosStep2}</p>
            </>
          ) : (
            <>
              <p>{t.pwa.androidStep1}</p>
              <p>{t.pwa.androidStep2}</p>
              {!isAndroid && (
                <p className="text-on-surface-variant pt-1 border-t border-outline-variant/40">
                  {t.pwa.iosStep1} {t.pwa.iosStep2}
                </p>
              )}
            </>
          )}
        </div>

        <p className="font-body-sm text-body-sm text-on-surface-variant leading-snug">
          {t.pwa.standaloneNote}
        </p>

        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          className="w-full min-h-[44px] rounded-xl bg-primary text-on-primary font-label-lg text-label-lg cursor-pointer"
        >
          {t.pwa.closeGuide}
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'card') {
    return (
      <>
        <div
          data-testid="pwa-install-card"
          className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col gap-3 border border-secondary/20"
        >
          <div className="flex items-start gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="WearWhere"
              className="w-11 h-11 rounded-xl shadow-sm shrink-0 mt-0.5"
            />
            <div className="flex flex-col min-w-0 gap-0.5">
              <span className="font-title-md text-title-md text-on-surface leading-snug">
                {t.pwa.installCardTitle}
              </span>
              <span className="font-body-sm text-body-sm text-on-surface-variant leading-snug">
                {t.pwa.installCardDesc}
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="pwa-install-card-btn"
            onClick={handleActionClick}
            className="w-full min-h-[44px] px-4 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              install_mobile
            </span>
            <span>{isInstallable ? t.pwa.installCardAction : t.pwa.guideAction}</span>
          </button>
        </div>
        {guideModal}
      </>
    );
  }

  // Header variant: compact button shown immediately whenever Android/Chromium prompt or iOS Safari is available
  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-header-btn"
        aria-label={t.pwa.installCardAction}
        onClick={handleActionClick}
        className="h-8 px-2.5 rounded-xl bg-secondary text-on-secondary font-label-sm text-label-sm inline-flex items-center gap-1 shadow-sm hover:opacity-95 active:scale-95 transition-all shrink-0 cursor-pointer"
      >
        <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
          install_mobile
        </span>
        <span>{t.pwa.installBtnShort}</span>
      </button>
      {guideModal}
    </>
  );
}
