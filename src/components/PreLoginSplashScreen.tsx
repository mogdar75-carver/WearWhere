import React, { useState } from 'react';
import type { LanguageCode } from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';

interface PreLoginSplashScreenProps {
  language: LanguageCode;
  hasConnectedAccount?: boolean;
  onChangeLanguage: (lang: LanguageCode) => void;
  onContinue: () => void;
}

export function PreLoginSplashScreen({
  language,
  hasConnectedAccount = false,
  onChangeLanguage,
  onContinue,
}: PreLoginSplashScreenProps) {
  const t = TRANSLATIONS[language];
  const [assemblyRunId, setAssemblyRunId] = useState(0);

  return (
    <div
      data-testid="pre-login-splash"
      className="min-h-dvh w-full bg-surface text-on-surface flex flex-col justify-between overflow-x-clip select-none"
    >
      {/* Top Language Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 pt-safe pt-5 flex items-center justify-end">
        <div className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-full bg-surface-container-lowest shadow-sm outline outline-1 outline-outline-variant/40">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[15px] text-on-surface-variant"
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
                  className={`min-w-[28px] min-h-[36px] inline-flex items-center justify-center transition-colors cursor-pointer uppercase ${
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
      </header>

      {/* Main Foreground Stage: Large Animated Wardrobe-Assembly Brand Logo */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-4">
        <div
          key={assemblyRunId}
          data-testid="animated-wardrobe-logo"
          data-assembly-run={assemblyRunId}
          className="flex flex-col items-center justify-center w-full max-w-2xl"
        >
          {/* Large Foreground Assembling WearWhere Emblem */}
          <div className="relative flex items-center justify-center ww-anim-stage-settle">
            <svg
              viewBox="0 0 280 232"
              role="img"
              aria-label="WearWhere"
              className="w-[272px] h-[224px] sm:w-[340px] sm:h-[280px] md:w-[388px] md:h-[318px] overflow-visible"
            >
              <defs>
                <clipPath id="ww-clip-left">
                  <rect x="0" y="0" width="140" height="232" />
                </clipPath>
                <clipPath id="ww-clip-right">
                  <rect x="140" y="0" width="140" height="232" />
                </clipPath>
              </defs>

              {/* Architectural Wardrobe Frame & Construction Guides during Assembly */}
              <g className="ww-anim-blueprint">
                {/* Modular Wardrobe Outline Guides */}
                <rect
                  x="48"
                  y="24"
                  width="184"
                  height="194"
                  rx="14"
                  fill="none"
                  stroke="#c4c7c7"
                  strokeWidth="1.2"
                  strokeDasharray="5 5"
                />
                {/* Vertical Wardrobe Center Seam */}
                <line
                  x1="140"
                  y1="14"
                  x2="140"
                  y2="222"
                  stroke="#c4c7c7"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                {/* Horizontal Closet Rail Datum */}
                <line
                  x1="40"
                  y1="136"
                  x2="240"
                  y2="136"
                  stroke="#c4c7c7"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                {/* Top & Bottom Plinth Ticks */}
                <path d="M 48 40 L 48 24 L 64 24" fill="none" stroke="#9b9ea0" strokeWidth="1.5" />
                <path d="M 216 24 L 232 24 L 232 40" fill="none" stroke="#9b9ea0" strokeWidth="1.5" />
                <path d="M 48 202 L 48 218 L 64 218" fill="none" stroke="#9b9ea0" strokeWidth="1.5" />
                <path d="M 216 218 L 232 218 L 232 202" fill="none" stroke="#9b9ea0" strokeWidth="1.5" />
              </g>

              {/* Lock Completion Pulse */}
              <circle
                cx="140"
                cy="122"
                r="92"
                fill="none"
                stroke="#4b41e1"
                strokeWidth="1.6"
                className="ww-anim-lock-ring"
              />

              {/* Piece 1: Wardrobe Plinth / Bottom Pin V-Base */}
              <g className="ww-anim-base">
                <g clipPath="url(#ww-clip-left)">
                  <path
                    d="M 66 136 L 140 212"
                    fill="none"
                    stroke="#4b41e1"
                    strokeWidth="9.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <g clipPath="url(#ww-clip-right)">
                  <path
                    d="M 214 136 L 140 212"
                    fill="none"
                    stroke="#232426"
                    strokeWidth="9.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>

              {/* Piece 2: Left Indigo Cabinet Wall / Outer Frame */}
              <path
                d="M 106 38 C 72 56 59 92 66 136"
                fill="none"
                stroke="#4b41e1"
                strokeWidth="9.5"
                strokeLinecap="round"
                className="ww-anim-left-wall"
              />

              {/* Piece 3: Right Charcoal Cabinet Wall / Outer Frame */}
              <path
                d="M 174 38 C 208 56 221 92 214 136"
                fill="none"
                stroke="#232426"
                strokeWidth="9.5"
                strokeLinecap="round"
                className="ww-anim-right-wall"
              />

              {/* Piece 4: Telescopic Hanging Rod / Crossbar */}
              <g className="ww-anim-crossbar">
                <g clipPath="url(#ww-clip-left)">
                  <line
                    x1="66"
                    y1="136"
                    x2="144"
                    y2="136"
                    stroke="#4b41e1"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                </g>
                <g clipPath="url(#ww-clip-right)">
                  <line
                    x1="136"
                    y1="136"
                    x2="214"
                    y2="136"
                    stroke="#232426"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* Piece 5: Interior Wardrobe Shelf / Inner Chevron */}
              <g className="ww-anim-chevron">
                <g clipPath="url(#ww-clip-left)">
                  <path
                    d="M 66 136 L 140 99"
                    fill="none"
                    stroke="#4b41e1"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
                <g clipPath="url(#ww-clip-right)">
                  <path
                    d="M 214 136 L 140 99"
                    fill="none"
                    stroke="#232426"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>

              {/* Piece 6: Twin Sloped Wardrobe Gables / Coat Shoulders */}
              <g clipPath="url(#ww-clip-left)">
                <path
                  d="M 66 136 L 140 76"
                  fill="none"
                  stroke="#4b41e1"
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ww-anim-roof-left"
                />
              </g>
              <g clipPath="url(#ww-clip-right)">
                <path
                  d="M 214 136 L 140 76"
                  fill="none"
                  stroke="#232426"
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="ww-anim-roof-right"
                />
              </g>

              {/* Piece 7: Top Indigo Coat Hanger Hook */}
              <path
                d="M 121 37 C 120 22 130 15 142 16 C 154 17 161 28 158 39 C 155 49 140 53 140 65 L 140 76"
                fill="none"
                stroke="#4b41e1"
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ww-anim-hook"
              />
            </svg>
          </div>

          {/* Piece 8: Two-Tone Monumental Brand Wordmark */}
          <h1 className="mt-4 sm:mt-5 flex items-baseline justify-center font-headline-lg text-[46px] sm:text-[58px] md:text-[66px] font-bold tracking-[-0.03em] leading-none">
            <span className="text-on-surface ww-anim-word-left">Wear</span>
            <span className="text-secondary ww-anim-word-right">Where</span>
          </h1>

          {/* Concise Editorial Subtitle */}
          <p className="mt-3 sm:mt-4 text-center font-body-lg text-[15px] sm:text-[18px] text-on-surface-variant max-w-xs sm:max-w-md ww-anim-subtitle">
            {t.preLogin.subtitle}
          </p>
        </div>
      </main>

      {/* Bottom Thumb-Zone Action Bar */}
      <footer className="w-full max-w-sm mx-auto px-6 pb-safe pb-8 pt-2 flex flex-col items-center gap-2.5">
        <button
          type="button"
          data-testid="prelogin-continue-btn"
          onClick={onContinue}
          className="w-full h-13 min-h-[48px] rounded-xl bg-primary text-on-primary font-label-lg text-[15px] font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.12)] hover:opacity-92 active:scale-[0.98] transition-all cursor-pointer"
        >
          <span>
            {hasConnectedAccount ? t.preLogin.enterDirectCta : t.preLogin.continueCta}
          </span>
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
            arrow_forward
          </span>
        </button>

        <button
          type="button"
          data-testid="prelogin-replay-btn"
          onClick={() => setAssemblyRunId((prev) => prev + 1)}
          className="min-h-[44px] px-4 rounded-xl inline-flex items-center justify-center gap-1.5 font-label-md text-[13px] text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low active:scale-[0.98] transition-all cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
            replay
          </span>
          <span>{t.preLogin.replayCta}</span>
        </button>
      </footer>
    </div>
  );
}
