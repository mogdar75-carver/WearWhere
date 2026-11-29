import React, { useState } from 'react';
import type {
  AuthProvider,
  LanguageCode,
  RegistrationFormValues,
  UserProfile,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { validateRegistrationForm } from '../utils/wardrobeLogic';
import { BrandLogo } from './BrandLogo';
import { ConfirmActionDialog } from './ConfirmActionDialog';

interface RegistrationScreenProps {
  language: LanguageCode;
  provider: AuthProvider;
  initialProfile: UserProfile;
  onChangeProvider: (provider: AuthProvider) => void;
  onBack: () => void;
  onCompleteRegistration: (profile: UserProfile, password?: string) => void;
}

const STYLE_OPTIONS = ['Minimalista', 'Clásico', 'Editorial', 'Casual Urbano', 'Elegante'];
const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL'];

export function RegistrationScreen({
  language,
  provider,
  initialProfile,
  onChangeProvider,
  onBack,
  onCompleteRegistration,
}: RegistrationScreenProps) {
  const t = TRANSLATIONS[language];
  const [fullName, setFullName] = useState(
    initialProfile.registered || provider === 'google'
      ? initialProfile.fullName
      : ''
  );
  const [email, setEmail] = useState(
    initialProfile.registered || provider === 'google'
      ? initialProfile.email
      : ''
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [city, setCity] = useState(initialProfile.city || 'Madrid');
  const [stylePreference, setStylePreference] = useState(
    initialProfile.stylePreference || 'Minimalista'
  );
  const [sizePreference, setSizePreference] = useState(
    initialProfile.sizePreference || 'M'
  );
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [errors, setErrors] = useState<
    Partial<Record<keyof RegistrationFormValues, string>>
  >({});
  const [pendingUpdatePayload, setPendingUpdatePayload] = useState<{
    profile: UserProfile;
    password?: string;
  } | null>(null);

  const handleSwitchProvider = (nextProvider: AuthProvider) => {
    onChangeProvider(nextProvider);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const values: RegistrationFormValues = {
      fullName,
      email,
      password,
      confirmPassword,
      city,
      stylePreference,
      sizePreference,
      acceptedTerms,
    };

    const validation = validateRegistrationForm(values, provider);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const nextProfile: UserProfile = {
      fullName: fullName.trim(),
      email: email.trim(),
      city: city.trim(),
      stylePreference,
      sizePreference,
      authProvider: provider,
      registered: true,
    };
    const nextPassword = provider === 'email' ? password : undefined;

    if (initialProfile.registered) {
      setPendingUpdatePayload({ profile: nextProfile, password: nextPassword });
      return;
    }

    onCompleteRegistration(nextProfile, nextPassword);
  };

  const providerBadgeText =
    provider === 'google'
      ? t.registration.connectedGoogle
      : provider === 'apple'
        ? t.registration.connectedApple
        : t.registration.emailMethodBadge;

  const providerBadgeIcon =
    provider === 'google'
      ? 'verified_user'
      : provider === 'apple'
        ? 'verified_user'
        : 'mail';

  return (
    <div className="flex flex-col w-full gap-space-md pb-space-xl">
      {/* Header with Back Button & WearWhere BrandLogo */}
      <header className="flex flex-col gap-space-sm pt-space-sm">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Volver al inicio de bienvenida"
            onClick={onBack}
            className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
              arrow_back_ios_new
            </span>
          </button>

          <BrandLogo size="md" />

          <span className="font-label-sm text-label-sm text-secondary px-2.5 py-1 rounded-full bg-secondary-fixed/60">
            2 / 2
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
            {t.registration.stepLabel}
          </span>
        </div>

        <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
          <div className="h-full w-full bg-primary rounded-full transition-all duration-500" />
        </div>

        <div className="flex flex-col gap-1 mt-1">
          <h1 className="font-headline-md text-headline-md text-on-surface">
            {provider === 'email' ? t.registration.titleEmail : t.registration.titleOAuth}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {provider === 'email'
              ? t.registration.subtitleEmail
              : t.registration.subtitleOAuth}
          </p>
        </div>
      </header>

      {/* Active Auth Method Badge + Method Switcher */}
      <section aria-label={t.registration.switchMethod} className="flex flex-col gap-2">
        <div
          className={`inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full font-label-sm text-label-sm ${
            provider === 'email'
              ? 'bg-secondary-fixed text-on-secondary-fixed'
              : 'bg-tertiary-fixed/40 text-on-tertiary-fixed-variant'
          }`}
        >
          <span className="material-symbols-outlined material-symbol-filled text-[16px]">
            {providerBadgeIcon}
          </span>
          <span>{providerBadgeText}</span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-surface-container-low p-1 rounded-xl">
          {(
            [
              { id: 'google', label: 'Google' },
              { id: 'apple', label: 'Apple' },
              { id: 'email', label: 'Correo' },
            ] as Array<{ id: AuthProvider; label: string }>
          ).map((method) => {
            const active = provider === method.id;
            return (
              <button
                key={method.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSwitchProvider(method.id)}
                className={`py-2 px-2 rounded-lg font-label-md text-label-md transition-colors duration-100 cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {method.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Registration Data Form */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex flex-col gap-space-md bg-surface-container-lowest rounded-2xl p-space-md shadow-sm"
      >
        {/* Full Name */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="reg-full-name"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.registration.fullNameLabel}
          </label>
          <input
            id="reg-full-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            placeholder={t.registration.fullNamePlaceholder}
            aria-invalid={Boolean(errors.fullName)}
            className={`w-full h-12 px-3.5 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 ${
              errors.fullName
                ? 'ring-1 ring-error focus:ring-error'
                : 'focus:ring-secondary/40'
            }`}
          />
          {errors.fullName && (
            <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
              {errors.fullName}
            </p>
          )}
        </div>

        {/* Email */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="reg-email"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.registration.emailLabel}
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder={t.registration.emailPlaceholder}
            aria-invalid={Boolean(errors.email)}
            className={`w-full h-12 px-3.5 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 ${
              errors.email
                ? 'ring-1 ring-error focus:ring-error'
                : 'focus:ring-secondary/40'
            }`}
          />
          {errors.email && (
            <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
              {errors.email}
            </p>
          )}
        </div>

        {/* Password fields only for Email registration */}
        {provider === 'email' && (
          <div className="flex flex-col gap-space-sm">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="reg-password"
                className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
              >
                {t.registration.passwordLabel}
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  placeholder="Mínimo 6 caracteres"
                  aria-invalid={Boolean(errors.password)}
                  className={`w-full h-12 pl-3.5 pr-11 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 ${
                    errors.password
                      ? 'ring-1 ring-error focus:ring-error'
                      : 'focus:ring-secondary/40'
                  }`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              {errors.password && (
                <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
                  {errors.password}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="reg-confirm-password"
                className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
              >
                {t.registration.confirmPasswordLabel}
              </label>
              <input
                id="reg-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) {
                    setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                placeholder="Repite tu contraseña"
                aria-invalid={Boolean(errors.confirmPassword)}
                className={`w-full h-12 px-3.5 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 ${
                  errors.confirmPassword
                    ? 'ring-1 ring-error focus:ring-error'
                    : 'focus:ring-secondary/40'
                }`}
              />
              {errors.confirmPassword && (
                <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
                  {errors.confirmPassword}
                </p>
              )}
            </div>
          </div>
        )}

        {/* City */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="reg-city"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.registration.cityLabel}
          </label>
          <input
            id="reg-city"
            type="text"
            autoComplete="address-level2"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
            }}
            placeholder={t.registration.cityPlaceholder}
            aria-invalid={Boolean(errors.city)}
            className={`w-full h-12 px-3.5 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 ${
              errors.city
                ? 'ring-1 ring-error focus:ring-error'
                : 'focus:ring-secondary/40'
            }`}
          />
          {errors.city && (
            <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
              {errors.city}
            </p>
          )}
        </div>

        {/* Style Preference */}
        <div className="flex flex-col gap-2">
          <span className="font-label-sm text-label-sm text-on-surface-variant px-0.5">
            {t.registration.styleLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {STYLE_OPTIONS.map((style) => {
              const selected = stylePreference === style;
              return (
                <button
                  key={style}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setStylePreference(style)}
                  className={`px-3 py-1.5 rounded-full font-label-md text-label-md transition-all cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>
        </div>

        {/* Usual Size */}
        <div className="flex flex-col gap-2">
          <span className="font-label-sm text-label-sm text-on-surface-variant px-0.5">
            {t.registration.sizeLabel}
          </span>
          <div className="grid grid-cols-5 gap-2">
            {SIZE_OPTIONS.map((size) => {
              const selected = sizePreference === size;
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSizePreference(size)}
                  className={`h-10 rounded-xl font-label-md text-label-md transition-all cursor-pointer ${
                    selected
                      ? 'bg-secondary text-on-secondary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {/* Terms Checkbox */}
        <div className="flex flex-col gap-1 pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => {
                setAcceptedTerms(e.target.checked);
                if (errors.acceptedTerms) {
                  setErrors((prev) => ({ ...prev, acceptedTerms: undefined }));
                }
              }}
              className="mt-0.5 w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
            />
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              {t.registration.termsLabel}
            </span>
          </label>
          {errors.acceptedTerms && (
            <p role="alert" className="font-body-sm text-body-sm text-error px-0.5">
              {errors.acceptedTerms}
            </p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform cursor-pointer mt-1"
        >
          <span>
            {provider === 'email' ? t.registration.submitEmail : t.registration.submitOAuth}
          </span>
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
            arrow_forward
          </span>
        </button>
      </form>
      <ConfirmActionDialog
        open={pendingUpdatePayload !== null}
        title={t.confirm.updateProfileTitle}
        message={t.confirm.updateProfileMsg}
        confirmLabel={t.confirm.saveBtn}
        cancelLabel={t.confirm.cancelBtn}
        variant="primary"
        onConfirm={() => {
          if (pendingUpdatePayload) {
            onCompleteRegistration(
              pendingUpdatePayload.profile,
              pendingUpdatePayload.password
            );
          }
          setPendingUpdatePayload(null);
        }}
        onCancel={() => setPendingUpdatePayload(null)}
      />
    </div>
  );
}
