import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  CatVtonErrorCode,
  CatVtonRequestPayload,
  CatVtonTryOnResponse,
  NanoBananaGarmentInput,
  TryOnProgressStage,
  TryOnStudioStatus,
} from '../types/tryon';
import type { LanguageCode } from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { compressImageForFirestore } from '../utils/imageCompression';

export interface VirtualTryOnStudioProps {
  language: LanguageCode;
  personImage: string;
  personLabel?: string;
  garmentImage: string;
  garmentName?: string;
  garmentCategory?: string;
  lookTitle?: string;
  extraGarments?: NanoBananaGarmentInput[];
  quotaUsed: number;
  maxQuota?: number;
  onQuotaConsumed?: () => void;
  onGeneratedLook?: (imageUrl: string) => void;
  apiEndpoint?: string;
}

interface GenerationErrorState {
  code: CatVtonErrorCode;
  message: string;
  retryable: boolean;
}

const STAGE_ORDER: TryOnProgressStage[] = [
  'analyzing_garment',
  'running_diffusion',
  'finalizing_look',
];

async function maybeCompressDataUrl(imageUrl: string): Promise<string> {
  if (imageUrl.startsWith('data:image/') && imageUrl.length > 900_000) {
    try {
      return await compressImageForFirestore(imageUrl, 1024, 0.86);
    } catch {
      return imageUrl;
    }
  }
  return imageUrl;
}

export function VirtualTryOnStudio({
  language,
  personImage,
  personLabel,
  garmentImage,
  garmentName,
  garmentCategory,
  lookTitle,
  extraGarments,
  quotaUsed,
  maxQuota = 5,
  onQuotaConsumed,
  onGeneratedLook,
  apiEndpoint = '/api/tryon',
}: VirtualTryOnStudioProps) {
  const t = TRANSLATIONS[language];
  const promptInputId = useId();

  const [status, setStatus] = useState<TryOnStudioStatus>('idle');
  const [progressStage, setProgressStage] =
    useState<TryOnProgressStage>('analyzing_garment');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [assistantNote, setAssistantNote] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [errorState, setErrorState] = useState<GenerationErrorState | null>(null);
  const [sliderPosition, setSliderPosition] = useState<number>(52);
  const [isDraggingSlider, setIsDraggingSlider] = useState<boolean>(false);
  const [personImgFailed, setPersonImgFailed] = useState<boolean>(false);
  const [generatedImgFailed, setGeneratedImgFailed] = useState<boolean>(false);

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const remainingQuota = Math.max(0, maxQuota - quotaUsed);
  const canGenerate =
    Boolean(personImage) &&
    Boolean(garmentImage) &&
    remainingQuota > 0 &&
    status !== 'uploading' &&
    status !== 'generating';

  // Reset generated preview cleanly when source person or primary garment changes
  useEffect(() => {
    setPersonImgFailed(false);
    setGeneratedImgFailed(false);
    setGeneratedImageUrl(null);
    setAssistantNote(null);
    setErrorState(null);
    setStatus('idle');
    setSliderPosition(52);
  }, [personImage, garmentImage]);

  // Cancel any in-flight request on unmount
  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  // Cycle realistic 3-step indicators while Nano Banana renders the look
  useEffect(() => {
    if (status !== 'generating') return;

    setProgressStage('analyzing_garment');
    const diffusionTimer = window.setTimeout(() => {
      setProgressStage('running_diffusion');
    }, 1600);
    const finalizingTimer = window.setTimeout(() => {
      setProgressStage('finalizing_look');
    }, 5200);

    return () => {
      window.clearTimeout(diffusionTimer);
      window.clearTimeout(finalizingTimer);
    };
  }, [status]);

  const progressPercentage = useMemo(() => {
    if (status === 'uploading') return 14;
    if (status === 'generating') {
      if (progressStage === 'analyzing_garment') return 35;
      if (progressStage === 'running_diffusion') return 70;
      return 92;
    }
    if (status === 'success') return 100;
    return 0;
  }, [status, progressStage]);

  const activeStepText = useMemo(() => {
    if (status === 'uploading') return t.tryOn.catvtonStepUploading;
    if (progressStage === 'analyzing_garment') return t.tryOn.catvtonStepAnalyzing;
    if (progressStage === 'running_diffusion') return t.tryOn.catvtonStepDiffusion;
    return t.tryOn.catvtonStepFinalizing;
  }, [status, progressStage, t]);

  const handleGenerateTryOn = useCallback(
    async (mode: 'fresh' | 'edit' = 'fresh') => {
      if (!personImage || !garmentImage || remainingQuota <= 0) return;

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const trimmedPrompt = customPrompt.trim();
      const useEditBase =
        mode === 'edit' && Boolean(generatedImageUrl) && trimmedPrompt.length > 0;

      setErrorState(null);
      setGeneratedImgFailed(false);
      setStatus('uploading');

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 200);
      });

      const preparedPerson = await maybeCompressDataUrl(personImage);
      const preparedGarment = await maybeCompressDataUrl(garmentImage);
      const preparedEditBase =
        useEditBase && generatedImageUrl
          ? await maybeCompressDataUrl(generatedImageUrl)
          : undefined;

      const preparedExtras: NanoBananaGarmentInput[] = [];
      for (const extra of (extraGarments ?? []).slice(0, 3)) {
        if (!extra?.image) continue;
        const compressedImage = await maybeCompressDataUrl(extra.image);
        preparedExtras.push({
          ...extra,
          image: compressedImage,
        });
      }

      if (controller.signal.aborted) return;

      setStatus('generating');

      const payload: CatVtonRequestPayload = {
        personImage: preparedPerson,
        garmentImage: preparedGarment,
        garmentName,
        garmentCategory,
        lookTitle,
        extraGarments: preparedExtras.length > 0 ? preparedExtras : undefined,
        customPrompt: trimmedPrompt.length > 0 ? trimmedPrompt : undefined,
        editBaseImage: preparedEditBase,
        imageSize: '1K',
        language,
      };

      try {
        const response = await fetch(apiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const rawText = await response.text().catch(() => '');
        let data: CatVtonTryOnResponse | null = null;
        if (rawText.trim()) {
          try {
            data = JSON.parse(rawText) as CatVtonTryOnResponse;
          } catch {
            data = null;
          }
        }

        if (!data) {
          const fallbackCode: CatVtonErrorCode =
            response.status === 413
              ? 'INVALID_INPUT'
              : response.status === 429
                ? 'RATE_LIMITED'
                : response.status === 403
                  ? 'API_KEY_INVALID'
                  : response.status === 504 || response.status === 408
                    ? 'ZEROGPU_TIMEOUT'
                    : 'SPACE_UNAVAILABLE';
          const fallbackMessage =
            response.status === 413
              ? t.tryOn.catvtonPayloadTooLarge
              : response.status === 429 || response.status === 403
                ? t.tryOn.catvtonRateLimitMsg
                : response.status === 504 || response.status === 408
                  ? t.tryOn.catvtonTimeoutMsg
                  : t.tryOn.catvtonServerUnavailable;

          setErrorState({
            code: fallbackCode,
            message: fallbackMessage,
            retryable: response.status !== 413 && response.status !== 403,
          });
          setStatus('error');
          return;
        }

        if (!response.ok || !data.ok) {
          const rawErr = !data.ok && data.error ? data.error : null;
          const errCode: CatVtonErrorCode =
            rawErr?.code ??
            (response.status === 429
              ? 'RATE_LIMITED'
              : response.status === 403
                ? 'API_KEY_INVALID'
                : response.status === 504
                  ? 'ZEROGPU_TIMEOUT'
                  : response.status === 503
                    ? 'SPACE_UNAVAILABLE'
                    : 'GENERATION_FAILED');
          const localizedMessage =
            errCode === 'RATE_LIMITED' || errCode === 'API_KEY_MISSING' || errCode === 'API_KEY_INVALID'
              ? t.tryOn.catvtonRateLimitMsg
              : errCode === 'ZEROGPU_TIMEOUT'
                ? t.tryOn.catvtonTimeoutMsg
                : errCode === 'SPACE_UNAVAILABLE'
                  ? t.tryOn.catvtonServerUnavailable
                  : rawErr?.message || t.tryOn.catvtonServerUnavailable;

          setErrorState({
            code: errCode,
            message: localizedMessage,
            retryable: rawErr?.retryable ?? true,
          });
          setStatus('error');
          return;
        }

        setGeneratedImageUrl(data.imageUrl);
        setAssistantNote(data.assistantNote ?? null);
        setSliderPosition(50);
        setStatus('success');
        onQuotaConsumed?.();
        onGeneratedLook?.(data.imageUrl);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorState({
          code: 'SPACE_UNAVAILABLE',
          message: t.tryOn.catvtonServerUnavailable,
          retryable: true,
        });
        setStatus('error');
      }
    },
    [
      apiEndpoint,
      customPrompt,
      extraGarments,
      garmentCategory,
      garmentImage,
      garmentName,
      generatedImageUrl,
      language,
      lookTitle,
      onGeneratedLook,
      onQuotaConsumed,
      personImage,
      remainingQuota,
      t.tryOn.catvtonPayloadTooLarge,
      t.tryOn.catvtonRateLimitMsg,
      t.tryOn.catvtonServerUnavailable,
      t.tryOn.catvtonTimeoutMsg,
    ]
  );

  const updateSliderFromClientX = useCallback((clientX: number) => {
    const container = stageContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(4, Math.min(96, Math.round(rawPct)));
    setSliderPosition(clamped);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status !== 'success' || !generatedImageUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSlider(true);
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSlider || status !== 'success') return;
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSlider) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDraggingSlider(false);
    }
  };

  const handleReset = () => {
    setGeneratedImageUrl(null);
    setAssistantNote(null);
    setErrorState(null);
    setStatus('idle');
    setSliderPosition(52);
  };

  const isBusy = status === 'uploading' || status === 'generating';
  const hasComparisonResult = status === 'success' && Boolean(generatedImageUrl);
  const canApplyPromptEdit =
    hasComparisonResult && customPrompt.trim().length > 0 && canGenerate;
  const showApiKeyHint =
    errorState?.code === 'API_KEY_MISSING' ||
    errorState?.code === 'API_KEY_INVALID' ||
    errorState?.code === 'RATE_LIMITED';

  return (
    <section
      aria-label={t.tryOn.catvtonTitle}
      data-testid="catvton-studio"
      data-status={status}
      data-engine="nano-banana"
      className="flex flex-col gap-3 w-full"
    >
      {/* Top Bar: Studio Header & Daily Quota Readout */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 max-w-[384px] mx-auto w-full px-0.5">
        <h2 className="font-title-md text-title-md text-on-surface leading-snug">
          {t.tryOn.catvtonTitle}
        </h2>
        <div
          data-testid="catvton-quota-badge"
          className={`inline-flex items-center gap-1.5 font-label-sm text-label-sm tabular-nums whitespace-nowrap ${
            remainingQuota === 0 ? 'text-error' : 'text-secondary'
          }`}
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
            {remainingQuota === 0 ? 'hourglass_disabled' : 'auto_awesome'}
          </span>
          <span>{t.tryOn.catvtonQuotaRemaining(remainingQuota, maxQuota)}</span>
        </div>
      </div>

      {/* 3:4 Portrait Stage */}
      <div
        ref={stageContainerRef}
        data-testid="catvton-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full max-w-[384px] mx-auto aspect-[3/4] rounded-2xl overflow-hidden bg-surface-container-low shadow-md select-none ${
          hasComparisonResult ? 'touch-none cursor-ew-resize' : ''
        }`}
      >
        {/* Base Image Layer: Generated Look in success state, Original Person otherwise */}
        {hasComparisonResult && generatedImageUrl && !generatedImgFailed ? (
          <img
            src={generatedImageUrl}
            alt={lookTitle || garmentName || t.tryOn.catvtonAfterLabel}
            referrerPolicy="no-referrer"
            data-testid="catvton-after-image"
            onError={() => setGeneratedImgFailed(true)}
            className="w-full h-full object-cover object-top pointer-events-none"
          />
        ) : personImage && !personImgFailed ? (
          <img
            src={personImage}
            alt={personLabel || t.tryOn.catvtonBeforeLabel}
            referrerPolicy="no-referrer"
            data-testid="vton-active-photo-img"
            onError={() => setPersonImgFailed(true)}
            className={`w-full h-full object-cover object-top pointer-events-none transition-[filter] duration-300 ${
              isBusy ? 'brightness-75 blur-[1px]' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2 text-on-surface-variant">
            <span aria-hidden="true" className="material-symbols-outlined text-[38px]">
              accessibility_new
            </span>
            <p className="font-body-sm text-body-sm">{t.tryOn.catvtonNeedInputs}</p>
          </div>
        )}

        {/* Before / After Split-Slider Clipped Original Image Overlay */}
        {hasComparisonResult && personImage && !personImgFailed && (
          <>
            <div
              data-testid="catvton-before-layer"
              aria-hidden="true"
              style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
              className="absolute inset-0 pointer-events-none"
            >
              <img
                src={personImage}
                alt={personLabel || t.tryOn.catvtonBeforeLabel}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>

            {/* Vertical Divider Hairline & Tactile Handle */}
            <div
              aria-hidden="true"
              style={{ left: `${sliderPosition}%` }}
              className="absolute inset-y-0 -translate-x-1/2 flex flex-col items-center justify-center pointer-events-none z-10"
            >
              <div className="w-0.5 flex-1 bg-white/95 shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
              <div className="w-11 h-11 rounded-full bg-white text-primary shadow-lg border border-black/15 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">compare_arrows</span>
              </div>
              <div className="w-0.5 flex-1 bg-white/95 shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
            </div>

            {/* Keyboard & Screen-Reader Accessible Range Input */}
            <input
              type="range"
              min={4}
              max={96}
              value={sliderPosition}
              aria-label={t.tryOn.catvtonSliderAria}
              data-testid="catvton-split-slider"
              onChange={(e) => setSliderPosition(Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
            />

            {/* Measured High-Contrast Scrim Labels */}
            <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-white font-label-sm text-label-sm pointer-events-none">
              {t.tryOn.catvtonBeforeLabel}
            </div>
            <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-lg bg-secondary/90 backdrop-blur-md text-on-secondary font-label-sm text-label-sm pointer-events-none">
              {t.tryOn.catvtonAfterLabel}
            </div>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3 py-1 rounded-lg bg-black/70 backdrop-blur-md text-white font-body-sm text-[11px] whitespace-nowrap pointer-events-none">
              {t.tryOn.catvtonSliderHint} · {sliderPosition}%
            </div>
          </>
        )}

        {/* Idle / Preview Overlay: Garment Thumbnail Preview */}
        {status === 'idle' && garmentImage && (
          <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-surface/92 backdrop-blur-md p-2.5 shadow-md flex items-center gap-2.5">
            <div className="w-10 h-12 rounded-lg bg-surface-container-lowest p-0.5 shrink-0 overflow-hidden">
              <img
                src={garmentImage}
                alt={garmentName || 'Garment'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-label-sm text-[11px] text-secondary truncate">
                {garmentCategory || t.tryOn.after}
              </span>
              <span className="font-label-md text-label-md text-on-surface truncate">
                {garmentName || lookTitle}
              </span>
            </div>
            {extraGarments && extraGarments.length > 0 && (
              <span className="font-label-sm text-[11px] text-on-surface-variant px-2 py-0.5 rounded-md bg-surface-container shrink-0">
                +{extraGarments.length}
              </span>
            )}
          </div>
        )}

        {/* Uploading / Generating Animated Step Indicator Overlay */}
        {isBusy && (
          <div
            role="status"
            aria-live="polite"
            data-testid="catvton-generating-overlay"
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/35 backdrop-blur-[2px] flex flex-col justify-end p-4 gap-3 text-white z-20"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label-lg text-label-lg">{activeStepText}</span>
              <span className="font-label-sm text-label-sm tabular-nums text-white/85">
                {progressPercentage}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                style={{ width: `${progressPercentage}%` }}
                className="h-full rounded-full bg-secondary-fixed transition-[width] duration-500 ease-out"
              />
            </div>

            <div className="flex flex-col gap-1.5 text-[11px]">
              {STAGE_ORDER.map((stageKey, index) => {
                const currentIdx =
                  status === 'uploading' ? -1 : STAGE_ORDER.indexOf(progressStage);
                const isDone = currentIdx > index;
                const isCurrent = currentIdx === index;
                const label =
                  stageKey === 'analyzing_garment'
                    ? t.tryOn.catvtonStepAnalyzing
                    : stageKey === 'running_diffusion'
                      ? t.tryOn.catvtonStepDiffusion
                      : t.tryOn.catvtonStepFinalizing;

                return (
                  <div
                    key={stageKey}
                    className={`rounded-lg px-2.5 py-1.5 flex items-center gap-2 transition-colors ${
                      isCurrent
                        ? 'bg-white/20 text-white font-semibold'
                        : isDone
                          ? 'bg-tertiary-fixed/25 text-tertiary-fixed'
                          : 'bg-white/10 text-white/65'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px] shrink-0">
                      {isDone ? 'check_circle' : isCurrent ? 'hourglass_top' : 'circle'}
                    </span>
                    <span className="leading-tight">{label.replace(/\.\.\.$/, '')}</span>
                  </div>
                );
              })}
            </div>

            <p className="font-body-sm text-[11px] text-white/80 leading-snug">
              {t.tryOn.catvtonColdStartHint}
            </p>
          </div>
        )}

        {/* Fallback Error Overlay */}
        {status === 'error' && errorState && (
          <div
            role="alert"
            data-testid="catvton-error-card"
            className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/75 to-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white gap-3 z-20"
          >
            <div className="w-12 h-12 rounded-2xl bg-error-container text-on-error-container flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[24px]">
                {showApiKeyHint ? 'vpn_key_alert' : 'cloud_off'}
              </span>
            </div>
            <div className="flex flex-col gap-1 max-w-[290px]">
              <h3 className="font-title-md text-title-md text-white">
                {t.tryOn.catvtonRateLimitTitle}
              </h3>
              <p className="font-body-sm text-body-sm text-white/85 leading-relaxed">
                {errorState.message}
              </p>
              {showApiKeyHint && (
                <p className="font-body-sm text-[11px] text-white/75 leading-snug pt-0.5">
                  {t.tryOn.nanoBananaApiKeyHint}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 w-full max-w-[260px] pt-1">
              <button
                type="button"
                data-testid="catvton-retry-btn"
                onClick={() => void handleGenerateTryOn('fresh')}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md flex items-center justify-center gap-1.5 shadow-md hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                  refresh
                </span>
                <span>{t.tryOn.catvtonRetryBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[44px] px-3 rounded-xl bg-white/15 text-white font-label-sm text-label-sm hover:bg-white/25 cursor-pointer"
              >
                {t.tryOn.catvtonResetBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Nano Banana Styling & Iterative Image Edit Prompt Controls */}
      <div className="max-w-[384px] mx-auto w-full bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={promptInputId}
            className="font-label-sm text-label-sm text-on-surface flex items-center gap-1.5"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-secondary">
              edit_note
            </span>
            <span>{t.tryOn.nanoBananaPromptLabel}</span>
          </label>
          {customPrompt.length > 0 && (
            <button
              type="button"
              onClick={() => setCustomPrompt('')}
              className="font-label-sm text-[11px] text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <textarea
          id={promptInputId}
          data-testid="vton-prompt-input"
          rows={2}
          maxLength={400}
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          disabled={isBusy}
          placeholder={
            hasComparisonResult
              ? t.tryOn.nanoBananaEditPromptPlaceholder
              : t.tryOn.nanoBananaPromptPlaceholder
          }
          className="w-full rounded-lg bg-surface-container-low px-3 py-2 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/75 border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-secondary/45 resize-none disabled:opacity-60"
        />

        <div className="flex flex-wrap gap-1.5">
          {t.tryOn.nanoBananaSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={isBusy}
              onClick={() => setCustomPrompt(suggestion)}
              className="px-2.5 py-1 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-body-sm text-[11px] leading-tight transition-colors cursor-pointer disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>

        {hasComparisonResult && assistantNote && (
          <p className="font-body-sm text-[11px] text-on-surface-variant bg-surface-container-low rounded-lg px-2.5 py-1.5 leading-snug">
            {assistantNote}
          </p>
        )}

        {hasComparisonResult && (
          <button
            type="button"
            data-testid="nano-banana-edit-btn"
            disabled={!canApplyPromptEdit}
            onClick={() => void handleGenerateTryOn('edit')}
            className="w-full min-h-[40px] px-3 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md flex items-center justify-center gap-1.5 shadow-sm hover:opacity-95 disabled:opacity-45 transition-all cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
              brush
            </span>
            <span>{t.tryOn.nanoBananaApplyEditBtn}</span>
          </button>
        )}
      </div>

      {/* Primary Action CTA Bar (>= 44px touch target) */}
      <div className="flex items-center gap-2 max-w-[384px] mx-auto w-full">
        <button
          type="button"
          data-testid="catvton-generate-btn"
          disabled={!canGenerate}
          onClick={() => void handleGenerateTryOn('fresh')}
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-50 active:scale-[0.99] transition-all cursor-pointer"
        >
          <span
            aria-hidden="true"
            className={`material-symbols-outlined text-[20px] ${
              isBusy ? 'animate-spin' : ''
            }`}
          >
            {isBusy ? 'progress_activity' : 'auto_fix_high'}
          </span>
          <span className="truncate">
            {isBusy
              ? activeStepText
              : hasComparisonResult
                ? t.tryOn.catvtonRegenerateBtn
                : t.tryOn.catvtonGenerateBtn}
          </span>
        </button>

        {hasComparisonResult && (
          <button
            type="button"
            data-testid="catvton-reset-btn"
            onClick={handleReset}
            className="min-h-[48px] px-3.5 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md hover:bg-surface-container-high cursor-pointer shrink-0"
          >
            {t.tryOn.catvtonResetBtn}
          </button>
        )}
      </div>

      {remainingQuota === 0 && (
        <p
          role="status"
          data-testid="catvton-quota-exhausted-msg"
          className="text-center font-body-sm text-body-sm text-error max-w-[384px] mx-auto"
        >
          {t.tryOn.catvtonQuotaExhausted}
        </p>
      )}
    </section>
  );
}
