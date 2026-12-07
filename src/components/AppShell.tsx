import React from 'react';
import type { LanguageCode, ScreenId } from '../types/wardrobe';
import type { GuestTrialStatus } from '../utils/wardrobeLogic';
import { TRANSLATIONS } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  screen: ScreenId;
  language: LanguageCode;
  avatarUrl?: string;
  guestTrial?: GuestTrialStatus;
  onOpenRegistration?: () => void;
  onNavigate: (screen: ScreenId) => void;
  onBack: () => void;
  children: React.ReactNode;
}

export function AppShell({
  screen,
  language,
  avatarUrl,
  guestTrial,
  onOpenRegistration,
  onNavigate,
  onBack,
  children,
}: AppShellProps) {
  const t = TRANSLATIONS[language];

  const isBlank = screen === 'onboarding' || screen === 'registro';
  const isStack = screen === 'nuevo-registro' || screen === 'probador-ia';

  const headerTitle = (() => {
    switch (screen) {
      case 'inicio':
        return t.headers.home;
      case 'armario':
        return t.headers.wardrobe;
      case 'estudio':
        return t.headers.studio;
      case 'calendario':
        return t.headers.calendar;
      case 'analitica':
      case 'maleta':
      case 'perfil':
        return t.headers.analytics;
      case 'nuevo-registro':
        return t.headers.newEntry;
      case 'probador-ia':
        return t.headers.tryOn;
      default:
        return '';
    }
  })();

  const activeNavTab: ScreenId =
    screen === 'maleta' || screen === 'perfil' ? 'analitica' : screen;

  return (
    <div className="min-h-dvh w-full bg-[#eeedea] flex justify-center">
      <div className="relative w-full max-w-[430px] min-h-dvh bg-surface font-body-md text-on-surface flex flex-col sm:shadow-[0_12px_48px_rgba(0,0,0,0.08)] overflow-x-clip">
        {!isBlank && (
          <header className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] pt-safe">
            <div className="h-16 px-margin flex items-center justify-between gap-2">
              {isStack ? (
                <>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      aria-label="Volver"
                      onClick={onBack}
                      className="w-10 h-10 -ml-2 flex items-center justify-center text-on-surface hover:opacity-70 transition-opacity shrink-0 cursor-pointer"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
                        arrow_back_ios_new
                      </span>
                    </button>
                    <h1 className="font-headline-sm text-headline-sm text-on-surface truncate">
                      {headerTitle}
                    </h1>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <PWAInstallButton language={language} variant="header" />
                    <button
                      type="button"
                      aria-label="WearWhere Inicio"
                      onClick={() => onNavigate('inicio')}
                      className="flex items-center cursor-pointer active:scale-95 transition-transform"
                    >
                      <BrandLogo size="sm" />
                    </button>
                    <button
                      type="button"
                      aria-label="Perfil y configuración"
                      onClick={() => onNavigate('perfil')}
                      className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0 overflow-hidden ring-1 ring-outline-variant/40"
                    >
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Foto de perfil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                          person
                        </span>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      aria-label="WearWhere Inicio"
                      onClick={() => onNavigate('inicio')}
                      className="flex items-center -ml-1 cursor-pointer active:scale-95 transition-transform shrink-0"
                    >
                      <BrandLogo size="md" />
                    </button>
                    <span
                      aria-hidden="true"
                      className="w-px h-5 bg-outline-variant/60 shrink-0"
                    />
                    <span className="font-headline-sm text-headline-sm tracking-tight text-on-surface truncate">
                      {headerTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <PWAInstallButton language={language} variant="header" />
                    <button
                      type="button"
                      aria-label={t.headers.calendar}
                      onClick={() => onNavigate('calendario')}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0 ${
                        screen === 'calendario'
                          ? 'bg-secondary text-on-secondary ring-2 ring-secondary'
                          : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                        calendar_month
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Perfil y configuración"
                      onClick={() => onNavigate('perfil')}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0 overflow-hidden ${
                        screen === 'perfil'
                          ? 'bg-secondary text-on-secondary ring-2 ring-secondary'
                          : 'bg-primary text-on-primary ring-1 ring-outline-variant/40'
                      }`}
                    >
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Foto de perfil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                          person
                        </span>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </header>
        )}

        <main
          className={`flex flex-col relative w-full px-margin bg-surface flex-1 ${
            isBlank
              ? 'pt-safe pb-safe'
              : isStack
                ? 'pt-16 pb-safe'
                : 'pt-16 pb-24'
          }`}
        >
          {!isBlank && guestTrial?.active && (
            <div
              data-testid="guest-mode-banner"
              className="mt-2 mb-1 rounded-xl bg-secondary-fixed/75 text-on-secondary-fixed px-3 py-2 flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-secondary shrink-0">
                  explore
                </span>
                <span className="font-label-sm text-[11px] font-semibold truncate">
                  {t.guestMode.bannerLabel(guestTrial.used, guestTrial.limit)}
                </span>
              </div>
              {onOpenRegistration && (
                <button
                  type="button"
                  data-testid="guest-banner-register-btn"
                  onClick={onOpenRegistration}
                  className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-label-sm text-[11px] font-semibold shrink-0 hover:opacity-95 cursor-pointer"
                >
                  {t.guestMode.registerBtn}
                </button>
              )}
            </div>
          )}
          {children}
        </main>

        {!isBlank && !isStack && (
          <nav
            aria-label="Navegación principal"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-50 pb-safe bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_-1px_8px_rgba(0,0,0,0.04)]"
          >
            <div className="flex justify-around items-center h-20 px-space-sm">
              <button
                type="button"
                aria-current={activeNavTab === 'inicio' ? 'page' : undefined}
                onClick={() => onNavigate('inicio')}
                className={`flex flex-col items-center justify-center gap-1 min-w-[48px] min-h-[48px] transition-colors cursor-pointer ${
                  activeNavTab === 'inicio'
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[24px] ${
                    activeNavTab === 'inicio' ? 'material-symbol-filled' : ''
                  }`}
                >
                  home
                </span>
                <span className="font-label-sm text-label-sm">{t.nav.home}</span>
              </button>

              <button
                type="button"
                aria-current={activeNavTab === 'armario' ? 'page' : undefined}
                onClick={() => onNavigate('armario')}
                className={`flex flex-col items-center justify-center gap-1 min-w-[48px] min-h-[48px] transition-colors cursor-pointer ${
                  activeNavTab === 'armario'
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[24px] ${
                    activeNavTab === 'armario' ? 'material-symbol-filled' : ''
                  }`}
                >
                  checkroom
                </span>
                <span className="font-label-sm text-label-sm">{t.nav.wardrobe}</span>
              </button>

              <button
                type="button"
                aria-label={t.nav.addGarment}
                onClick={() => onNavigate('nuevo-registro')}
                className="flex items-center justify-center -mt-6 w-14 h-14 rounded-full bg-primary text-on-primary shadow-[0_4px_12px_rgba(0,0,0,0.15)] hover:opacity-90 active:scale-95 transition-all cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[28px]">add</span>
              </button>

              <button
                type="button"
                aria-current={activeNavTab === 'estudio' ? 'page' : undefined}
                onClick={() => onNavigate('estudio')}
                className={`flex flex-col items-center justify-center gap-1 min-w-[48px] min-h-[48px] transition-colors cursor-pointer ${
                  activeNavTab === 'estudio'
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[24px] ${
                    activeNavTab === 'estudio' ? 'material-symbol-filled' : ''
                  }`}
                >
                  auto_awesome
                </span>
                <span className="font-label-sm text-label-sm">{t.nav.studio}</span>
              </button>

              <button
                type="button"
                aria-current={activeNavTab === 'analitica' ? 'page' : undefined}
                onClick={() => onNavigate('analitica')}
                className={`flex flex-col items-center justify-center gap-1 min-w-[48px] min-h-[48px] transition-colors cursor-pointer ${
                  activeNavTab === 'analitica'
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined text-[24px] ${
                    activeNavTab === 'analitica' ? 'material-symbol-filled' : ''
                  }`}
                >
                  bar_chart
                </span>
                <span className="font-label-sm text-label-sm">{t.nav.analytics}</span>
              </button>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
