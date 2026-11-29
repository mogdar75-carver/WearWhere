import React, { useState } from 'react';
import { IMAGES } from '../data/seedData';
import type { AuthProvider, LanguageCode, UserProfile } from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { GoogleSignInButton } from './GoogleSignInButton';

interface OnboardingScreenProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  zones: string[];
  savedEmailProfile?: UserProfile | null;
  onQuickEnterEmailProfile?: (profile: UserProfile) => void;
  onDirectEmailLogin?: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: 'not_found' | 'wrong_password' }>;
  onSelectAuth: (provider: AuthProvider) => void;
  onEnterGuestMode?: () => void;
  onGoogleSignIn?: () => void;
  googleSigningIn?: boolean;
  authError?: string | null;
}

export function OnboardingScreen({
  language,
  onChangeLanguage,
  zones,
  savedEmailProfile = null,
  onQuickEnterEmailProfile,
  onDirectEmailLogin,
  onSelectAuth,
  onEnterGuestMode,
  onGoogleSignIn,
  googleSigningIn = false,
  authError = null,
}: OnboardingScreenProps) {
  const t = TRANSLATIONS[language];
  const [showEmailLoginForm, setShowEmailLoginForm] = useState(false);
  const [loginEmail, setLoginEmail] = useState(savedEmailProfile?.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [emailLoginError, setEmailLoginError] = useState<string | null>(null);
  const [emailLoginBusy, setEmailLoginBusy] = useState(false);

  const handleDirectEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDirectEmailLogin) return;
    setEmailLoginError(null);
    setEmailLoginBusy(true);
    try {
      const result = await onDirectEmailLogin(loginEmail, loginPassword);
      if (!result.ok) {
        setEmailLoginError(
          result.error === 'wrong_password'
            ? t.onboarding.wrongPassword
            : t.onboarding.emailNotFound
        );
      }
    } finally {
      setEmailLoginBusy(false);
    }
  };

  return (
    <div className="flex flex-col w-full gap-space-lg pb-space-lg">
      {/* Top Header */}
      <header className="flex flex-col gap-space-sm pt-space-sm">
        <div className="flex items-center justify-between pb-1">
          <BrandLogo size="lg" className="-ml-2" />
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest shadow-sm outline outline-1 outline-outline-variant/40">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[14px] text-on-surface-variant"
            >
              language
            </span>
            <div className="flex items-center gap-1 font-label-sm text-[11px] uppercase tracking-wider">
              {(['es', 'en', 'it'] as LanguageCode[]).map((code, idx) => (
                <React.Fragment key={code}>
                  {idx > 0 && <span className="text-outline-variant text-[10px]">·</span>}
                  <button
                    type="button"
                    aria-pressed={language === code}
                    onClick={() => onChangeLanguage(code)}
                    className={`transition-colors cursor-pointer uppercase ${
                      language === code
                        ? 'font-semibold text-on-surface'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {code}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
            {t.onboarding.stepLabel}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-[11px] font-semibold shrink-0">
            {t.onboarding.previewBadge}
          </span>
        </div>

        <h1 className="font-headline-md text-headline-md text-on-surface mt-space-xs">
          {t.onboarding.headline}
        </h1>
      </header>

      {/* Non-interactive Garment Preview Grid */}
      <section
        aria-label={t.onboarding.previewBadge}
        aria-readonly="true"
        data-testid="login-preview-showcase"
        className="flex flex-col gap-space-md pointer-events-none select-none opacity-95"
      >
        <div className="grid grid-cols-3 gap-gutter w-full">
          {/* Preview Card 1 */}
          <div className="relative flex flex-col bg-surface-container-lowest rounded-2xl p-space-sm shadow-sm aspect-[3/4] justify-between overflow-hidden">
            <div className="flex justify-end">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-container">
                <span className="material-symbols-outlined material-symbol-filled text-[14px]">
                  check
                </span>
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center p-space-xs min-h-0">
              <img
                alt="Gabardina beige"
                className="w-full h-full object-contain"
                src={IMAGES.onboardingTrench}
              />
            </div>
            <span className="font-label-sm text-label-sm text-on-surface truncate text-center">
              Gabardina
            </span>
          </div>

          {/* Preview Card 2 */}
          <div className="relative flex flex-col bg-surface-container-lowest rounded-2xl p-space-sm shadow-sm aspect-[3/4] justify-between overflow-hidden">
            <div className="flex justify-end">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-container">
                <span className="material-symbols-outlined material-symbol-filled text-[14px]">
                  check
                </span>
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center p-space-xs min-h-0">
              <img
                alt="Zapatillas blancas"
                className="w-full h-full object-contain"
                src={IMAGES.onboardingSneakers}
              />
            </div>
            <span className="font-label-sm text-label-sm text-on-surface truncate text-center">
              Zapatillas
            </span>
          </div>

          {/* Preview Card 3 */}
          <div className="relative flex flex-col bg-surface-container-lowest rounded-2xl p-space-sm shadow-sm aspect-[3/4] justify-between overflow-hidden">
            <div className="flex justify-end">
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-container">
                <span className="material-symbols-outlined material-symbol-filled text-[14px]">
                  check
                </span>
              </span>
            </div>
            <div className="flex-1 flex items-center justify-center p-space-xs min-h-0">
              <img
                alt="Jersey esmeralda"
                className="w-full h-full object-contain"
                src={IMAGES.scannerSweaterCutout}
              />
            </div>
            <span className="font-label-sm text-label-sm text-on-surface truncate text-center">
              Jersey
            </span>
          </div>
        </div>

        {/* Non-interactive Spaces Preview */}
        <div className="flex flex-col gap-space-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label-md text-label-md text-on-surface">
              {t.onboarding.physicalLocation}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {t.onboarding.synced}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {zones.map((zone, idx) => (
              <span
                key={zone}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label-md text-label-md ${
                  idx === 0
                    ? 'bg-tertiary-fixed/30 text-on-tertiary-container outline outline-1 outline-on-tertiary-container/60'
                    : 'bg-surface-container-lowest text-on-surface-variant shadow-sm'
                }`}
              >
                {idx === 0 && <span className="w-2 h-2 rounded-full bg-on-tertiary-container" />}
                {zone}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Login / Auth Card */}
      <section aria-label="Iniciar sesión" className="mt-space-xs">
        <div className="flex flex-col gap-space-md bg-surface-container-lowest rounded-2xl p-space-md shadow-md">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm">
              <span className="material-symbols-outlined material-symbol-filled text-secondary text-[20px]">
                cloud_done
              </span>
              <h2 className="font-title-md text-title-md text-on-surface">
                {t.onboarding.cloudTitle}
              </h2>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[15px] text-on-tertiary-container">
                lock
              </span>
              {t.onboarding.guestPrivacy}
            </p>
          </div>

          {/* Instant One-Tap Entry when a registered email profile exists on device */}
          {savedEmailProfile && savedEmailProfile.registered && savedEmailProfile.email && onQuickEnterEmailProfile && (
            <button
              type="button"
              data-testid="quick-enter-saved-email"
              onClick={() => onQuickEnterEmailProfile(savedEmailProfile)}
              className="w-full p-3 rounded-xl bg-tertiary-fixed/40 text-on-tertiary-fixed-variant outline outline-1 outline-on-tertiary-container/30 flex items-center justify-between gap-2.5 text-left hover:bg-tertiary-fixed/60 active:scale-[0.99] transition-all cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-on-tertiary-container text-on-tertiary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">login</span>
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-label-lg text-label-lg truncate">
                    {t.onboarding.quickEnterAs(
                      savedEmailProfile.fullName.trim() || savedEmailProfile.email
                    )}
                  </span>
                  <span className="font-body-sm text-[11px] opacity-80 truncate">
                    {t.onboarding.quickEnterHint} · {savedEmailProfile.email}
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-[18px] shrink-0">
                arrow_forward
              </span>
            </button>
          )}

          <div className="flex flex-col gap-space-sm">
            <button
              type="button"
              onClick={() => onSelectAuth('apple')}
              className="w-full h-12 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-space-sm active:scale-[0.98] transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined material-symbol-filled text-[20px]">
                nutrition
              </span>
              {t.onboarding.continueApple}
            </button>

            <GoogleSignInButton
              label={t.onboarding.continueGoogle}
              loading={googleSigningIn}
              onClick={() => {
                if (onGoogleSignIn) {
                  onGoogleSignIn();
                } else {
                  onSelectAuth('google');
                }
              }}
            />

            {authError && (
              <p role="alert" className="font-body-sm text-body-sm text-error bg-error-container/50 rounded-xl px-3 py-2">
                {authError}
              </p>
            )}

            <div className="flex items-center gap-2 py-0.5">
              <span className="h-px flex-1 bg-outline-variant/40" />
              <span className="font-label-sm text-label-sm text-on-surface-variant uppercase">
                o
              </span>
              <span className="h-px flex-1 bg-outline-variant/40" />
            </div>

            {/* Direct Email Login Toggle & Inline Form right on Screen 1 */}
            {onDirectEmailLogin && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  aria-expanded={showEmailLoginForm}
                  data-testid="toggle-direct-email-login"
                  onClick={() => {
                    setShowEmailLoginForm((prev) => !prev);
                    setEmailLoginError(null);
                  }}
                  className="w-full h-12 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-space-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">login</span>
                  <span>{t.onboarding.existingEmailToggle}</span>
                </button>

                {showEmailLoginForm && (
                  <form
                    onSubmit={(e) => void handleDirectEmailSubmit(e)}
                    data-testid="direct-email-login-form"
                    className="flex flex-col gap-2.5 bg-surface-container-low/80 rounded-xl p-3 border border-outline-variant/40"
                  >
                    <span className="font-label-md text-label-md text-on-surface">
                      {t.onboarding.emailLoginTitle}
                    </span>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="onboarding-login-email"
                        className="font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.onboarding.emailInputLabel}
                      </label>
                      <input
                        id="onboarding-login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={loginEmail}
                        onChange={(e) => {
                          setLoginEmail(e.target.value);
                          setEmailLoginError(null);
                        }}
                        placeholder="tu@correo.com"
                        className="w-full h-11 px-3 rounded-xl bg-surface-container-lowest font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="onboarding-login-password"
                        className="font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.onboarding.passwordInputLabel}
                      </label>
                      <div className="relative">
                        <input
                          id="onboarding-login-password"
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            setEmailLoginError(null);
                          }}
                          placeholder="••••••"
                          className="w-full h-11 pl-3 pr-10 rounded-xl bg-surface-container-lowest font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
                        />
                        <button
                          type="button"
                          aria-label="Mostrar/ocultar contraseña"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showLoginPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {emailLoginError && (
                      <p role="alert" className="font-body-sm text-body-sm text-error">
                        {emailLoginError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={emailLoginBusy}
                      className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span>{t.onboarding.emailLoginCta}</span>
                      <span className="material-symbols-outlined text-[18px]">
                        arrow_forward
                      </span>
                    </button>
                  </form>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => onSelectAuth('email')}
              className="w-full h-12 rounded-xl bg-secondary-fixed/50 text-on-secondary-fixed font-label-lg text-label-lg flex items-center justify-center gap-space-sm hover:bg-secondary-fixed active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">mail</span>
              {t.onboarding.continueEmail}
            </button>
          </div>
        </div>
      </section>

      {/* Progressive Onboarding: Instant 3-Garment Guest Trial */}
      {onEnterGuestMode && (
        <section
          aria-label={t.onboarding.guestTrialTitle}
          data-testid="guest-trial-card"
          className="rounded-2xl bg-tertiary-fixed/40 outline outline-1 outline-on-tertiary-container/25 p-space-md flex flex-col gap-2.5 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-on-tertiary-container text-on-tertiary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">explore</span>
            </span>
            <div className="flex flex-col gap-0.5 min-w-0">
              <h2 className="font-title-md text-title-md text-on-tertiary-fixed-variant leading-snug">
                {t.onboarding.guestTrialTitle}
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant leading-snug">
                {t.onboarding.guestTrialDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="enter-guest-mode-btn"
            onClick={onEnterGuestMode}
            className="w-full h-11 rounded-xl bg-on-tertiary-container text-on-tertiary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">checkroom</span>
            <span>{t.onboarding.guestTrialCta}</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </section>
      )}
    </div>
  );
}
