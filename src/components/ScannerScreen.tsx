import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  GarmentAnalysisResult,
  GarmentCategory,
  GarmentColor,
  GarmentSeason,
  HomeZone,
  LanguageCode,
  ScannerBatchItem,
  ScreenId,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { compressImageForFirestore } from '../utils/imageCompression';
import {
  blobToDataUrl,
  optimizeAndScrubImage,
  revokeOptimizedPreviewUrl,
} from '../utils/imageOptimizer';
import {
  canConfirmGarmentBatchSave,
  createScannedBatchItemFromPhoto,
  getColorMeta,
  type GuestTrialStatus,
} from '../utils/wardrobeLogic';
import { auth } from '../services/firebase';
import { FabricSelectInput } from './FabricSelectInput';
import { ConfirmActionDialog } from './ConfirmActionDialog';

type PendingScannerConfirm =
  | { kind: 'remove-item'; item: ScannerBatchItem }
  | { kind: 'replace-photo'; key: string; imageDataUrl: string };

interface ScannerScreenProps {
  language: LanguageCode;
  homeZones: HomeZone[];
  guestTrial?: GuestTrialStatus;
  onOpenRegistration?: () => void;
  onNavigate?: (screen: ScreenId) => void;
  onSaveBatch: (items: ScannerBatchItem[]) => void;
}

const GARMENT_CATEGORIES: GarmentCategory[] = [
  'Tops',
  'Inferiores',
  'Vestidos',
  'Abrigos',
  'Calzado',
  'Accesorios',
];

const ALL_SEASONS: GarmentSeason[] = [
  'Primavera/Verano',
  'Otoño/Invierno',
  'Todo el año',
];

const COLOR_DOTS: Array<{ color: GarmentColor; label: string; bgClass: string }> = [
  { color: 'Negro', label: 'Negro', bgClass: 'bg-primary' },
  { color: 'Beige', label: 'Beige', bgClass: 'bg-surface-dim' },
  { color: 'Azul', label: 'Azul', bgClass: 'bg-secondary' },
  { color: 'Verde', label: 'Verde', bgClass: 'bg-on-tertiary-container' },
  { color: 'Blanco', label: 'Blanco', bgClass: 'bg-white border border-outline-variant' },
  { color: 'Marrón', label: 'Marrón', bgClass: 'bg-amber-800' },
];

export function ScannerScreen({
  language,
  homeZones,
  guestTrial,
  onOpenRegistration,
  onNavigate,
  onSaveBatch,
}: ScannerScreenProps) {
  const t = TRANSLATIONS[language];
  const [batchItems, setBatchItems] = useState<ScannerBatchItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [flashMode, setFlashMode] = useState<'flash_auto' | 'flash_on' | 'flash_off'>(
    'flash_auto'
  );
  const [savedBanner, setSavedBanner] = useState(false);

  // Live Camera & Upload states
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(false);

  // Gemini Vision Scan state
  const [analyzingKeys, setAnalyzingKeys] = useState<Record<string, boolean>>({});
  const [scanErrors, setScanErrors] = useState<Record<string, string>>({});
  const [pendingConfirm, setPendingConfirm] = useState<PendingScannerConfirm | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);
  const replacePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const locationOptions = useMemo(
    () =>
      homeZones.map((zone) => ({
        value: zone.name,
        label: zone.roomLabel ? `${zone.name} · ${zone.roomLabel}` : zone.name,
        locationName: zone.name,
      })),
    [homeZones]
  );

  const hasWardrobeSpaces = homeZones.length > 0;
  const canSaveBatch = useMemo(
    () => canConfirmGarmentBatchSave(batchItems, homeZones),
    [batchItems, homeZones]
  );

  useEffect(() => {
    const validNames = new Set(homeZones.map((zone) => zone.name.trim()).filter(Boolean));
    const fallbackName = homeZones[0]?.name.trim() ?? '';
    setBatchItems((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const current = item.locationName.trim();
        if (validNames.size === 0) {
          if (current !== '') {
            changed = true;
            return { ...item, locationName: '', locationValue: '' };
          }
          return item;
        }
        if (!current || !validNames.has(current)) {
          changed = true;
          return { ...item, locationName: fallbackName, locationValue: fallbackName };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, [homeZones]);

  const activeItem: ScannerBatchItem | undefined =
    batchItems.find((item) => item.key === selectedKey) ?? batchItems[0];

  const isAnalyzingActive = Boolean(activeItem && analyzingKeys[activeItem.key]);
  const activeScanError = activeItem ? scanErrors[activeItem.key] : undefined;

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const analyzePhotoForKey = async (targetKey: string, imageDataUrl: string) => {
    setAnalyzingKeys((prev) => ({ ...prev, [targetKey]: true }));
    setScanErrors((prev) => {
      const next = { ...prev };
      delete next[targetKey];
      return next;
    });

    try {
      const currentUser = auth.currentUser;
      const idToken = currentUser ? await currentUser.getIdToken() : null;
      if (!idToken) {
        const authRequiredMsg =
          language === 'it'
            ? 'Accedi per usare l’analisi IA automatica. Puoi comunque compilare e salvare il capo manualmente.'
            : language === 'en'
              ? 'Sign in to use automatic AI garment analysis. You can still fill in details manually.'
              : 'Inicia sesión para usar el análisis IA automático. Aún puedes completar los datos manualmente.';
        setScanErrors((prev) => ({ ...prev, [targetKey]: authRequiredMsg }));
        return;
      }

      const res = await fetch('/api/gemini/analyze-garment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ imageDataUrl, language }),
      });

      const rawPayload: unknown = await res.json().catch(() => null);
      const errorMessage =
        rawPayload &&
        typeof rawPayload === 'object' &&
        'error' in rawPayload &&
        rawPayload.error &&
        typeof rawPayload.error === 'object' &&
        'message' in rawPayload.error &&
        typeof rawPayload.error.message === 'string'
          ? rawPayload.error.message
          : null;

      if (!res.ok || !rawPayload || typeof rawPayload !== 'object' || errorMessage || !('name' in rawPayload)) {
        throw new Error(errorMessage || t.scanner.scanErrorFallback);
      }

      const parsed = rawPayload as GarmentAnalysisResult;
      const colorMeta = getColorMeta(parsed.color);

      // Preserve user-required defaults: price=0, brand='', fabric='' unless user enters them
      setBatchItems((prev) =>
        prev.map((item) =>
          item.key === targetKey
            ? {
                ...item,
                name: parsed.name,
                alt: parsed.name,
                category: parsed.category,
                categoryLabel: parsed.category,
                color: parsed.color,
                colorLabel: colorMeta.label,
                swatchClass: colorMeta.swatchClass,
                season: parsed.season,
                aiTag: parsed.aiTag,
              }
            : item
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.scanner.scanErrorFallback;
      setScanErrors((prev) => ({ ...prev, [targetKey]: msg }));
    } finally {
      setAnalyzingKeys((prev) => {
        const next = { ...prev };
        delete next[targetKey];
        return next;
      });
    }
  };

  const startLiveCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    setCameraStarting(true);
    stopCameraStream();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraStarting(false);
      setCameraActive(false);
      setCameraError(t.scanner.cameraUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: requestedFacing } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCameraStarting(false);
      window.requestAnimationFrame(() => {
        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraStarting(false);
      setCameraActive(false);
      setCameraError(t.scanner.cameraUnavailable);
    }
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setCameraActive(false);
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      void startLiveCamera(next);
    }
  };

  const prepareScrubbedGarmentImage = async (file: File): Promise<string | null> => {
    try {
      const optimized = await optimizeAndScrubImage(file, {
        maxWidth: 1024,
        quality: 0.85,
      });
      try {
        const webpDataUrl = await blobToDataUrl(optimized.blob);
        return (await compressImageForFirestore(webpDataUrl, 560, 0.78)) || webpDataUrl;
      } finally {
        revokeOptimizedPreviewUrl(optimized.previewUrl);
      }
    } catch {
      return await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result !== 'string') {
            resolve(null);
            return;
          }
          const compressed =
            (await compressImageForFirestore(reader.result, 560, 0.72)) || reader.result;
          resolve(compressed);
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    }
  };

  const handleCaptureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError(t.scanner.cameraUnavailable);
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/webp', 0.85);
    const dataUrl = (await compressImageForFirestore(rawDataUrl, 560, 0.72)) || rawDataUrl;
    const newItem = createScannedBatchItemFromPhoto({
      imageDataUrl: dataUrl,
      source: 'camera',
      locationName: activeItem?.locationName || homeZones[0]?.name || '',
      index: batchItems.length + 1,
    });

    setBatchItems((prev) => [newItem, ...prev]);
    setSelectedKey(newItem.key);
    handleCloseCamera();
    void analyzePhotoForKey(newItem.key, dataUrl);
  };

  const handleFilesSelected = (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'upload' | 'camera'
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setCameraError(null);

    const defaultLocation = activeItem?.locationName || homeZones[0]?.name || '';
    const baseIndex = batchItems.length;

    files.forEach((file, offset) => {
      void (async () => {
        const compressed = await prepareScrubbedGarmentImage(file);
        if (!compressed) return;
        const newItem = createScannedBatchItemFromPhoto({
          imageDataUrl: compressed,
          source,
          fileName: file.name,
          locationName: defaultLocation,
          index: baseIndex + offset + 1,
        });
        setBatchItems((prev) => [newItem, ...prev]);
        if (offset === 0) {
          setSelectedKey(newItem.key);
        }
        void analyzePhotoForKey(newItem.key, compressed);
      })();
    });

    e.target.value = '';
  };

  const handleReplaceActivePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeItem) return;
    const targetKey = activeItem.key;

    void (async () => {
      const compressed = await prepareScrubbedGarmentImage(file);
      if (!compressed) return;
      setPendingConfirm({
        kind: 'replace-photo',
        key: targetKey,
        imageDataUrl: compressed,
      });
    })();
    e.target.value = '';
  };

  const handleRemoveBatchItem = (item: ScannerBatchItem) => {
    setPendingConfirm({ kind: 'remove-item', item });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'remove-item') {
      const remaining = batchItems.filter((item) => item.key !== pendingConfirm.item.key);
      setBatchItems(remaining);
      if (selectedKey === pendingConfirm.item.key) {
        setSelectedKey(remaining[0]?.key ?? '');
      }
    } else if (pendingConfirm.kind === 'replace-photo') {
      const { key: targetKey, imageDataUrl } = pendingConfirm;
      setBatchItems((prev) =>
        prev.map((item) =>
          item.key === targetKey
            ? { ...item, image: imageDataUrl, source: 'upload' }
            : item
        )
      );
      void analyzePhotoForKey(targetKey, imageDataUrl);
    }
    setPendingConfirm(null);
  };

  const updateActiveItem = (patch: Partial<ScannerBatchItem>) => {
    if (!activeItem) return;
    setBatchItems((prev) =>
      prev.map((item) => (item.key === activeItem.key ? { ...item, ...patch } : item))
    );
  };

  const toggleFlash = () => {
    setFlashMode((prev) =>
      prev === 'flash_auto' ? 'flash_on' : prev === 'flash_on' ? 'flash_off' : 'flash_auto'
    );
  };

  const guestLimitReached = Boolean(guestTrial?.active && guestTrial.limitReached);
  const guestBatchOverflow = Boolean(
    guestTrial?.active && !guestTrial.limitReached && batchItems.length > guestTrial.remaining
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveBatch) return;
    if (guestLimitReached || guestBatchOverflow) return;
    onSaveBatch(batchItems);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2000);
  };

  const previewImageSrc = activeItem?.image || '';

  const numericPriceValue = activeItem
    ? activeItem.price.replace(/[^0-9.,]/g, '').replace(',', '.')
    : '';

  return (
    <div className="flex flex-col w-full gap-space-md pt-space-sm pb-space-lg">
      {/* Hidden native inputs for uploading existing photos, replacing active photo, or invoking mobile camera */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        aria-hidden="true"
        tabIndex={-1}
        data-testid="upload-photo-input"
        onChange={(e) => handleFilesSelected(e, 'upload')}
        className="sr-only"
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => handleFilesSelected(e, 'camera')}
        className="sr-only"
      />
      <input
        ref={replacePhotoInputRef}
        type="file"
        accept="image/*"
        aria-hidden="true"
        tabIndex={-1}
        data-testid="replace-photo-input"
        onChange={handleReplaceActivePhoto}
        className="sr-only"
      />

      {/* Guest Mode Trial Status or 3-Garment Limit Prompt */}
      {guestTrial?.active && (
        guestLimitReached ? (
          <section
            data-testid="guest-limit-card"
            className="rounded-2xl bg-secondary-fixed text-on-secondary-fixed p-4 shadow-sm flex flex-col gap-2.5"
          >
            <div className="flex items-start gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-secondary text-on-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">lock_open</span>
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="font-title-md text-title-md text-on-secondary-fixed leading-snug">
                  {t.guestMode.scannerLimitTitle}
                </h2>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.guestMode.scannerLimitDesc}
                </p>
              </div>
            </div>
            {onOpenRegistration && (
              <button
                type="button"
                data-testid="guest-limit-register-btn"
                onClick={onOpenRegistration}
                className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t.guestMode.scannerLimitCta}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            )}
          </section>
        ) : (
          <div
            data-testid="guest-trial-remaining-banner"
            className="rounded-xl bg-tertiary-fixed/45 text-on-tertiary-fixed-variant px-3 py-2 flex items-center justify-between gap-2 text-[11px] leading-snug"
          >
            <span>
              {t.guestMode.scannerRemaining(
                guestTrial.used,
                guestTrial.limit,
                guestTrial.remaining
              )}
            </span>
          </div>
        )
      )}

      {/* Capture Action Bar: Live Camera + Upload Existing Photo */}
      <div className="grid grid-cols-2 gap-2.5 w-full">
        <button
          type="button"
          onClick={() => (cameraActive ? handleCloseCamera() : void startLiveCamera())}
          disabled={cameraStarting || guestLimitReached}
          className={`h-12 px-3 rounded-xl font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
            cameraActive
              ? 'bg-error text-on-error'
              : 'bg-primary text-on-primary'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {cameraActive ? 'videocam_off' : 'photo_camera'}
          </span>
          <span className="truncate">
            {cameraActive ? t.scanner.closeCamera : t.scanner.takePhoto}
          </span>
        </button>

        <button
          type="button"
          disabled={guestLimitReached}
          onClick={() => fileInputRef.current?.click()}
          className="h-12 px-3 rounded-xl bg-surface-container-lowest text-on-surface outline outline-1 outline-outline-variant font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:bg-surface-container-low transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[20px] text-secondary">
            add_photo_alternate
          </span>
          <span className="truncate">{t.scanner.uploadPhoto}</span>
        </button>
      </div>

      {/* Helpful Camera Fallback Notice */}
      {cameraError && (
        <div
          role="alert"
          className="bg-secondary-fixed/50 text-on-secondary-fixed rounded-xl p-3 flex flex-col gap-2"
        >
          <div className="flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
              info
            </span>
            <p className="font-body-sm text-body-sm">{cameraError}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm cursor-pointer"
            >
              {t.scanner.uploadPhoto}
            </button>
            <button
              type="button"
              onClick={() => mobileCameraInputRef.current?.click()}
              className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-label-sm text-label-sm cursor-pointer"
            >
              Cámara móvil
            </button>
          </div>
        </div>
      )}

      {/* Upper Half: Live Camera Viewfinder OR Selected Garment Preview */}
      <div className="relative w-full h-80 rounded-xl overflow-hidden bg-primary-container shadow-md">
        {cameraActive ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        ) : previewImageSrc ? (
          <img
            alt={activeItem ? activeItem.alt : 'Vista previa de escáner IA'}
            src={previewImageSrc}
            className="w-full h-full object-contain bg-surface-container-low p-4"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-primary-container/90 text-on-primary/80 p-6 text-center">
            <span aria-hidden="true" className="material-symbols-outlined text-[42px] opacity-80">
              center_focus_strong
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-b from-primary/35 via-transparent to-primary/65 pointer-events-none" />

        {/* Top Camera Status Bar */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-space-xs px-3 py-1.5 rounded-full bg-primary/75 backdrop-blur-md">
            <span
              className={`w-2 h-2 rounded-full animate-pulse ${
                isAnalyzingActive
                  ? 'bg-secondary-fixed'
                  : cameraActive
                    ? 'bg-error-container'
                    : 'bg-tertiary-fixed-dim'
              }`}
            />
            <span className="font-label-sm text-label-sm text-on-primary">
              {isAnalyzingActive
                ? t.scanner.scanningAi
                : cameraActive
                  ? 'Cámara en directo'
                  : t.scanner.activeBadge}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {cameraActive && (
              <button
                type="button"
                aria-label={t.scanner.switchCamera}
                onClick={handleSwitchCamera}
                className="w-9 h-9 rounded-full bg-primary/75 backdrop-blur-md flex items-center justify-center text-on-primary hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  cameraswitch
                </span>
              </button>
            )}
            <button
              type="button"
              aria-label="Alternar flash"
              onClick={toggleFlash}
              className="w-9 h-9 rounded-full bg-primary/75 backdrop-blur-md flex items-center justify-center text-on-primary hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">{flashMode}</span>
            </button>
          </div>
        </div>

        {/* Crisp Dashed White Alignment Frame */}
        <div className="absolute inset-x-10 top-14 bottom-28 pointer-events-none flex items-center justify-center">
          <svg
            className="w-full h-full"
            fill="none"
            viewBox="0 0 240 160"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              height="156"
              rx="16"
              stroke="#FFFFFF"
              strokeDasharray="6 6"
              strokeOpacity="0.9"
              strokeWidth="1.75"
              width="236"
              x="2"
              y="2"
            />
          </svg>

          {(isAnalyzingActive || (!cameraActive && batchItems.length === 0)) && (
            <div className="absolute bottom-2 px-3 py-1 rounded-full bg-primary/80 backdrop-blur-md flex items-center gap-1.5">
              <span
                className={`material-symbols-outlined text-tertiary-fixed-dim text-[14px] ${
                  isAnalyzingActive ? 'animate-spin' : ''
                }`}
              >
                {isAnalyzingActive ? 'progress_activity' : 'auto_fix_high'}
              </span>
              <span className="font-label-sm text-label-sm text-on-primary whitespace-nowrap">
                {isAnalyzingActive ? t.scanner.scanningAi : t.scanner.activeBadge}
              </span>
            </div>
          )}
        </div>

        {/* Bottom Overlay */}
        {cameraActive ? (
          <div className="absolute bottom-4 inset-x-4 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={handleCaptureFromCamera}
              className="px-5 h-12 rounded-full bg-surface-container-lowest text-on-surface font-label-lg text-label-lg flex items-center gap-2 shadow-lg active:scale-95 transition-transform cursor-pointer"
            >
              <span className="w-4 h-4 rounded-full bg-error border-2 border-on-surface" />
              <span>{t.scanner.captureShot}</span>
            </button>
          </div>
        ) : (
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-space-sm">
            <div className="flex items-center gap-space-sm overflow-x-auto no-scrollbar py-1">
              {batchItems.map((item) => {
                const isSelected = activeItem ? item.key === activeItem.key : false;
                const itemScanning = Boolean(analyzingKeys[item.key]);
                return (
                  <div key={item.key} className="relative flex-shrink-0">
                    <button
                      type="button"
                      aria-label={item.name}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedKey(item.key)}
                      className={`relative w-14 h-14 rounded-xl bg-surface-container-lowest p-1 shadow-md transition-all active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'scale-105 opacity-100 ring-2 ring-tertiary-fixed'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        alt={item.alt}
                        src={item.image}
                        className="w-full h-full object-contain rounded-lg"
                      />
                      {itemScanning && (
                        <span className="absolute inset-0 bg-primary/40 rounded-xl flex items-center justify-center">
                          <span className="material-symbols-outlined text-[16px] text-on-primary animate-spin">
                            progress_activity
                          </span>
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t.scanner.removeBatchItem}: ${item.name}`}
                      onClick={() => handleRemoveBatchItem(item)}
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[12px]">close</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div
              className="px-3 py-1.5 rounded-full bg-surface-container-lowest/95 shadow-sm flex items-center gap-1 flex-shrink-0"
              data-testid="scanner-batch-count"
            >
              <span className="font-label-md text-label-md text-on-surface">
                {batchItems.length} {t.scanner.readySuffix}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Lower Half: Empty State when 0 garments OR Full Editable Form */}
      {!activeItem ? (
        <section
          data-testid="scanner-empty-state"
          className="w-full bg-surface-container-lowest rounded-3xl p-space-lg shadow-sm flex flex-col items-center text-center gap-3"
        >
          <span className="w-12 h-12 rounded-2xl bg-secondary-fixed/60 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]">checkroom</span>
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-title-md text-title-md text-on-surface">
              {t.scanner.noGarmentsTitle}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant max-w-xs">
              {t.scanner.noGarmentsDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void startLiveCamera()}
              className="h-10 px-4 rounded-xl bg-primary text-on-primary font-label-md text-label-md flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">photo_camera</span>
              <span>{t.scanner.takePhoto}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-10 px-4 rounded-xl bg-surface-container-low text-on-surface font-label-md text-label-md flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary">
                add_photo_alternate
              </span>
              <span>{t.scanner.uploadPhoto}</span>
            </button>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSave}
          data-testid="scanner-garment-form"
          className="w-full bg-surface-container-lowest rounded-t-3xl rounded-b-xl p-space-md shadow-lg flex flex-col gap-3"
        >
          <div className="w-10 h-1 rounded-full bg-surface-variant mx-auto" />

        {/* Photo Actions + AI Tag Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary-fixed text-on-secondary-fixed max-w-full min-w-0">
            <span
              className={`material-symbols-outlined material-symbol-filled text-[15px] shrink-0 ${
                isAnalyzingActive ? 'animate-spin' : ''
              }`}
            >
              {isAnalyzingActive ? 'progress_activity' : 'auto_awesome'}
            </span>
            <span className="font-label-sm text-label-sm truncate">
              {isAnalyzingActive ? t.scanner.scanningAi : activeItem.aiTag}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeItem.image.startsWith('data:image/') && (
              <button
                type="button"
                disabled={isAnalyzingActive}
                onClick={() => void analyzePhotoForKey(activeItem.key, activeItem.image)}
                className="px-2.5 py-1 rounded-full bg-secondary-fixed/60 text-on-secondary-fixed font-label-sm text-label-sm flex items-center gap-1 hover:bg-secondary-fixed transition-colors cursor-pointer disabled:opacity-50"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                  document_scanner
                </span>
                <span>{t.scanner.rescanAi}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => replacePhotoInputRef.current?.click()}
              className="px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface font-label-sm text-label-sm flex items-center gap-1 hover:bg-surface-container transition-colors cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                photo_camera
              </span>
              <span>{t.scanner.changePhotoBtn}</span>
            </button>
          </div>
        </div>

        {/* AI Scan Error Notice (Transparent error display when server/API fails) */}
        {activeScanError && (
          <div
            role="alert"
            className="rounded-xl bg-error-container/60 text-on-error-container px-3 py-2 font-body-sm text-body-sm flex items-start gap-2"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[17px] shrink-0 mt-0.5">
              error_outline
            </span>
            <span>
              {t.scanner.scanErrorFallback}: {activeScanError}
            </span>
          </div>
        )}

        {/* 1. Garment Name */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="garment-name-input"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.scanner.garmentName}
          </label>
          <input
            id="garment-name-input"
            type="text"
            required
            value={activeItem.name}
            onChange={(e) =>
              updateActiveItem({ name: e.target.value, alt: e.target.value })
            }
            className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
          />
        </div>

        {/* 2. Brand + Fabric (Listbox with common fabrics & mixed/custom manual input) */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="garment-brand-input"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.scanner.brandLabel}
          </label>
          <input
            id="garment-brand-input"
            type="text"
            value={activeItem.brand}
            onChange={(e) => updateActiveItem({ brand: e.target.value })}
            className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-sm text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
          />
        </div>

        <FabricSelectInput
          id="garment-fabric-select"
          label={t.scanner.fabricLabel}
          value={activeItem.fabric}
          onChange={(nextFabric) => updateActiveItem({ fabric: nextFabric })}
          customOptionLabel={t.scanner.fabricCustomOption}
          customPlaceholder={t.scanner.fabricCustomPlaceholder}
          emptyOptionLabel={t.scanner.fabricUnsetOption}
          itemKey={activeItem.key}
        />

        {/* 3. Category & Season */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1 min-w-0">
            <label
              htmlFor="garment-category-select"
              className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
            >
              {t.scanner.categoryLabel}
            </label>
            <div className="relative">
              <select
                id="garment-category-select"
                value={activeItem.category}
                onChange={(e) =>
                  updateActiveItem({
                    category: e.target.value as GarmentCategory,
                    categoryLabel: e.target.value,
                  })
                }
                className="w-full h-10 pl-3 pr-8 rounded-xl bg-surface-container-low font-label-md text-label-md text-on-surface appearance-none outline-none focus:ring-2 focus:ring-secondary/40 cursor-pointer"
              >
                {GARMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                expand_more
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <label
              htmlFor="garment-season-select"
              className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
            >
              {t.scanner.seasonLabel}
            </label>
            <div className="relative">
              <select
                id="garment-season-select"
                value={activeItem.season}
                onChange={(e) =>
                  updateActiveItem({ season: e.target.value as GarmentSeason })
                }
                className="w-full h-10 pl-3 pr-8 rounded-xl bg-surface-container-low font-label-md text-label-md text-on-surface appearance-none outline-none focus:ring-2 focus:ring-secondary/40 cursor-pointer"
              >
                {ALL_SEASONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                expand_more
              </span>
            </div>
          </div>
        </div>

        {/* 4. Color Selector (6 Swatches matching Edit Modal) */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label-sm text-label-sm text-on-surface-variant px-0.5">
            {t.scanner.colorLabel}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {COLOR_DOTS.map((dot) => {
              const selected = activeItem.color === dot.color;
              return (
                <button
                  key={dot.color}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    const meta = getColorMeta(dot.color);
                    updateActiveItem({
                      color: dot.color,
                      colorLabel: meta.label,
                      swatchClass: meta.swatchClass,
                    });
                  }}
                  className={`h-9 px-2.5 rounded-xl flex items-center gap-2 font-label-sm text-label-sm transition-all cursor-pointer border ${
                    selected
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface border-transparent hover:bg-surface-container'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${dot.bgClass}`} />
                  <span className="truncate">{dot.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Physical / Virtual Location */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="location-select"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.scanner.physicalLocation}
          </label>
          <div className="relative w-full">
            <select
              id="location-select"
              disabled={!hasWardrobeSpaces}
              value={hasWardrobeSpaces ? activeItem.locationName : ''}
              onChange={(e) =>
                updateActiveItem({
                  locationValue: e.target.value,
                  locationName: e.target.value,
                })
              }
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface appearance-none outline-none focus:ring-2 focus:ring-secondary/40 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {!hasWardrobeSpaces ? (
                <option value="">{t.scanner.noSpaceOption}</option>
              ) : (
                locationOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))
              )}
            </select>
            <span className="material-symbols-outlined material-symbol-filled text-[18px] text-on-tertiary-container absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              location_on
            </span>
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              expand_more
            </span>
          </div>

          {!hasWardrobeSpaces && (
            <div
              role="alert"
              data-testid="scanner-no-spaces-alert"
              className="rounded-xl bg-error-container/70 text-on-error-container px-3 py-2.5 flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] shrink-0 mt-0.5">
                  warning
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label-md text-label-md">
                    {t.scanner.noSpacesRequiredTitle}
                  </span>
                  <p className="font-body-sm text-[12px] leading-snug">
                    {t.scanner.noSpacesRequiredDesc}
                  </p>
                </div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  data-testid="scanner-create-space-btn"
                  onClick={() => onNavigate('armario')}
                  className="self-start h-9 px-3.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    add_home
                  </span>
                  <span>{t.scanner.createSpaceCta}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 6. SubLocation / Shelf Detail */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor="sublocation-input"
            className="font-label-sm text-label-sm text-on-surface-variant px-0.5"
          >
            {t.scanner.subLocationLabel}
          </label>
          <input
            id="sublocation-input"
            type="text"
            value={activeItem.subLocation ?? ''}
            onChange={(e) => updateActiveItem({ subLocation: e.target.value })}
            placeholder={t.scanner.subLocationPlaceholder}
            className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-sm text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
          />
        </div>

        {/* 7. Purchase Price & Initial Uses */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="price-input"
              className="h-5 flex items-center font-label-sm text-label-sm text-on-surface-variant px-0.5"
            >
              {t.scanner.purchasePrice}
            </label>
            <input
              id="price-input"
              type="number"
              min="0"
              step="0.01"
              value={numericPriceValue}
              onChange={(e) => updateActiveItem({ price: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface outline-none focus:ring-2 focus:ring-secondary/40"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="h-5 flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant px-0.5">
              <span>{t.scanner.usesLabel}</span>
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] leading-none text-secondary">
                lock
              </span>
            </span>
            <div
              data-testid="scanner-uses-readonly"
              aria-readonly="true"
              className="w-full h-10 px-3 rounded-xl bg-surface-container text-on-surface-variant font-body-md text-body-md flex items-center justify-between gap-2 tabular-nums select-none"
            >
              <span className="font-label-lg text-on-surface">0</span>
              <span className="font-label-sm text-[10px] text-secondary uppercase tracking-wider">
                Auto
              </span>
            </div>
          </div>
        </div>
        <p className="font-body-sm text-[11px] leading-snug text-on-surface-variant flex items-start gap-1.5 bg-surface-container-low rounded-xl px-3 py-2">
          <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-secondary shrink-0 mt-0.5">
            info
          </span>
          <span>{t.usageReview.usesAutoStartZeroHint}</span>
        </p>

        {guestBatchOverflow && guestTrial && (
          <div
            role="alert"
            data-testid="guest-batch-overflow-alert"
            className="rounded-xl bg-error-container/70 text-on-error-container px-3 py-2.5 font-body-sm text-body-sm flex flex-col gap-2"
          >
            <span>{t.guestMode.scannerBatchOverflow(guestTrial.remaining)}</span>
            {onOpenRegistration && (
              <button
                type="button"
                onClick={onOpenRegistration}
                className="self-start px-3 py-1.5 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm cursor-pointer"
              >
                {t.guestMode.scannerLimitCta}
              </button>
            )}
          </div>
        )}

        {/* Bottom CTA */}
        <button
          type="submit"
          data-testid="scanner-save-btn"
          disabled={!canSaveBatch || guestLimitReached || guestBatchOverflow}
          className={`w-full h-12 rounded-xl font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-md hover:opacity-95 active:scale-[0.99] transition-all mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            savedBanner
              ? 'bg-primary text-on-primary'
              : 'bg-on-tertiary-container text-on-tertiary'
          }`}
        >
          <span className="material-symbols-outlined material-symbol-filled text-[20px]">
            inventory_2
          </span>
          <span>
            {savedBanner
              ? t.scanner.savedBatch(batchItems.length)
              : t.scanner.saveBatch(batchItems.length)}
          </span>
        </button>
      </form>
      )}
      <ConfirmActionDialog
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'remove-item'
            ? t.confirm.removeBatchItemTitle
            : pendingConfirm?.kind === 'replace-photo'
              ? t.confirm.replaceBatchPhotoTitle
              : ''
        }
        message={
          pendingConfirm?.kind === 'remove-item'
            ? t.confirm.removeBatchItemMsg(pendingConfirm.item.name)
            : pendingConfirm?.kind === 'replace-photo'
              ? t.confirm.replaceBatchPhotoMsg
              : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'remove-item' ? t.confirm.deleteBtn : t.confirm.confirmBtn
        }
        cancelLabel={t.confirm.cancelBtn}
        variant={pendingConfirm?.kind === 'remove-item' ? 'danger' : 'primary'}
        onConfirm={executePendingConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
