import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Garment,
  LanguageCode,
  SavedLook,
  ScreenId,
  TryOnCompareCandidate,
  TryOnComparisonAiResult,
  TryOnLookFitResult,
  VtonPhoto,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { compressImageForFirestore } from '../utils/imageCompression';
import {
  blobToDataUrl,
  optimizeAndScrubImage,
  revokeOptimizedPreviewUrl,
} from '../utils/imageOptimizer';
import {
  buildTryOnCompareCandidates,
  canRunTryOnAiEvaluation,
  canSaveTryOnLookToCalendar,
  isNeutralVtonPhoto,
  resolveDefaultComparePair,
  sanitizeTryOnComparisonResponse,
  sanitizeTryOnLookFitResponse,
} from '../utils/wardrobeLogic';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { VirtualTryOnStudio } from './VirtualTryOnStudio';

interface VirtualTryOnScreenProps {
  language: LanguageCode;
  vtonPhotos: VtonPhoto[];
  selectedPhotoId: string;
  onSelectPhoto: (id: string) => void;
  onUploadPhoto: (params: {
    label?: string;
    imageDataUrl: string;
    isNeutralBase?: boolean;
  }) => void;
  onDeletePhoto: (photoId: string) => void;
  savedLooks: SavedLook[];
  garments: Garment[];
  quotaUsed: number;
  onIncrementQuota: () => void;
  onSaveToCalendar: (lookPayload?: {
    title: string;
    occasion?: string;
    image?: string;
    garmentNames: string[];
  }) => void;
  onNavigate: (screen: ScreenId) => void;
}

interface ChosenLookPiece {
  id: string;
  name: string;
  subtitle: string;
  locationLabel: string;
  category: string;
  color: string;
  fabric: string;
  image: string;
  alt: string;
}

export function VirtualTryOnScreen({
  language,
  vtonPhotos,
  selectedPhotoId,
  onSelectPhoto,
  onUploadPhoto,
  onDeletePhoto,
  savedLooks,
  garments,
  quotaUsed,
  onIncrementQuota,
  onSaveToCalendar,
  onNavigate,
}: VirtualTryOnScreenProps) {
  const t = TRANSLATIONS[language];

  // Top mode: Single Look Try-On vs Fast Side-by-Side 2-Photo Comparison
  const [tryOnMode, setTryOnMode] = useState<'single' | 'compare'>('single');

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [calendarSaved, setCalendarSaved] = useState(false);
  const [compareCalendarSaved, setCompareCalendarSaved] = useState<'A' | 'B' | null>(null);
  const [customPhotoLabel, setCustomPhotoLabel] = useState('');
  const [markAsNeutralBase, setMarkAsNeutralBase] = useState(true);
  const [pendingDeletePhoto, setPendingDeletePhoto] = useState<VtonPhoto | null>(null);

  // Camera modal state
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraNeutralMode, setCameraNeutralMode] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const regularFileInputRef = useRef<HTMLInputElement>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement>(null);

  // Look selection state (Single mode): Saved Look vs Custom Wardrobe Pieces
  const [lookTab, setLookTab] = useState<'saved' | 'wardrobe'>(() =>
    savedLooks.length > 0 ? 'saved' : 'wardrobe'
  );
  const [selectedSavedLookId, setSelectedSavedLookId] = useState<string>('');
  const [selectedGarmentIds, setSelectedGarmentIds] = useState<string[]>([]);

  // Single AI fit evaluation & CatVTON generated output state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<TryOnLookFitResult | null>(null);
  const [latestGeneratedLookUrl, setLatestGeneratedLookUrl] = useState<string | null>(null);

  // Side-by-side 2-photo comparison state
  const compareCandidates: TryOnCompareCandidate[] = useMemo(
    () => buildTryOnCompareCandidates(vtonPhotos, savedLooks),
    [vtonPhotos, savedLooks]
  );
  const [compareLeftKey, setCompareLeftKey] = useState<string>(() =>
    resolveDefaultComparePair(compareCandidates).leftKey
  );
  const [compareRightKey, setCompareRightKey] = useState<string>(() =>
    resolveDefaultComparePair(compareCandidates).rightKey
  );
  const [activeAssignSlot, setActiveAssignSlot] = useState<'A' | 'B'>('A');
  const [compareAiLoading, setCompareAiLoading] = useState(false);
  const [compareAiError, setCompareAiError] = useState<string | null>(null);
  const [compareAiResult, setCompareAiResult] = useState<TryOnComparisonAiResult | null>(null);

  // Keep compare slots valid when photos or saved looks change
  useEffect(() => {
    const validKeys = new Set(compareCandidates.map((c) => c.key));
    const defaults = resolveDefaultComparePair(compareCandidates);
    if (!validKeys.has(compareLeftKey)) {
      setCompareLeftKey(defaults.leftKey);
    }
    if (!validKeys.has(compareRightKey)) {
      const nextRight =
        compareCandidates.find((c) => c.key !== (validKeys.has(compareLeftKey) ? compareLeftKey : defaults.leftKey))?.key ??
        defaults.rightKey;
      setCompareRightKey(nextRight);
    }
  }, [compareCandidates, compareLeftKey, compareRightKey]);

  const compareCandidateA = useMemo(
    () => compareCandidates.find((c) => c.key === compareLeftKey) ?? null,
    [compareCandidates, compareLeftKey]
  );
  const compareCandidateB = useMemo(
    () => compareCandidates.find((c) => c.key === compareRightKey) ?? null,
    [compareCandidates, compareRightKey]
  );

  const activePhoto: VtonPhoto | null = useMemo(() => {
    if (vtonPhotos.length === 0) return null;
    return vtonPhotos.find((p) => p.id === selectedPhotoId) ?? vtonPhotos[0];
  }, [vtonPhotos, selectedPhotoId]);

  useEffect(() => {
    if (selectedSavedLookId && !savedLooks.some((l) => l.id === selectedSavedLookId)) {
      setSelectedSavedLookId('');
    }
  }, [savedLooks, selectedSavedLookId]);

  useEffect(() => {
    const validIds = new Set(garments.map((g) => g.id));
    setSelectedGarmentIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [garments]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const activeSavedLook = useMemo(
    () => savedLooks.find((l) => l.id === selectedSavedLookId) ?? null,
    [savedLooks, selectedSavedLookId]
  );

  const canSaveCalendar = useMemo(
    () =>
      canSaveTryOnLookToCalendar({
        savedLooks,
        selectedSavedLookId,
        lookTab,
      }),
    [savedLooks, selectedSavedLookId, lookTab]
  );

  const chosenLookPieces: ChosenLookPiece[] = useMemo(() => {
    if (lookTab === 'saved' && activeSavedLook && Array.isArray(activeSavedLook.items)) {
      return activeSavedLook.items.map((item) => {
        const matchedGarment = garments.find(
          (g) => g.name.trim().toLowerCase() === item.name.trim().toLowerCase()
        );
        return {
          id: item.id,
          name: item.name,
          subtitle: matchedGarment
            ? [matchedGarment.fabric, matchedGarment.color].filter(Boolean).join(' · ') || item.badge
            : item.badge,
          locationLabel: matchedGarment?.location ?? item.slot,
          category: matchedGarment?.category ?? item.slot,
          color: matchedGarment?.color ?? 'Neutro',
          fabric: matchedGarment?.fabric ?? '',
          image: item.image,
          alt: item.alt || item.name,
        };
      });
    }

    const picked = garments.filter((g) => selectedGarmentIds.includes(g.id));
    return picked.map((g) => ({
      id: g.id,
      name: g.name,
      subtitle: [g.fabric, g.color].filter(Boolean).join(' · '),
      locationLabel: g.location,
      category: g.category,
      color: g.color,
      fabric: g.fabric,
      image: g.image,
      alt: g.alt || g.name,
    }));
  }, [lookTab, activeSavedLook, garments, selectedGarmentIds]);

  const chosenLookTitle = useMemo(() => {
    if (lookTab === 'saved' && activeSavedLook) {
      return activeSavedLook.title;
    }
    if (chosenLookPieces.length > 0) {
      return chosenLookPieces.map((p) => p.name).slice(0, 2).join(' + ');
    }
    return 'Look Probador IA';
  }, [lookTab, activeSavedLook, chosenLookPieces]);

  const primaryTryOnGarment = useMemo(
    () =>
      chosenLookPieces.find((p) =>
        /tops|abrigos|vestidos|inferiores|top|coat|bottom/i.test(p.category)
      ) ??
      chosenLookPieces[0] ??
      null,
    [chosenLookPieces]
  );

  const handleToggleGarmentPiece = (garmentId: string) => {
    setAiResult(null);
    setAiError(null);
    setSelectedGarmentIds((prev) => {
      if (prev.includes(garmentId)) {
        return prev.filter((id) => id !== garmentId);
      }
      return [...prev.slice(-4), garmentId];
    });
  };

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    isNeutralBase: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const cleanFileLabel = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();

    const commitUploadedImage = (imageDataUrl: string) => {
      onUploadPhoto({
        label: customPhotoLabel.trim() || cleanFileLabel || undefined,
        imageDataUrl,
        isNeutralBase,
      });
      setCustomPhotoLabel('');
      setAiResult(null);
      setAiError(null);
      setCompareAiResult(null);
    };

    void (async () => {
      try {
        const optimized = await optimizeAndScrubImage(file, {
          maxWidth: 1024,
          quality: 0.85,
        });
        try {
          const webpDataUrl = await blobToDataUrl(optimized.blob);
          const compressed = await compressImageForFirestore(webpDataUrl, 640, 0.78);
          commitUploadedImage(compressed || webpDataUrl);
        } finally {
          revokeOptimizedPreviewUrl(optimized.previewUrl);
        }
      } catch {
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const compressed = await compressImageForFirestore(reader.result, 640, 0.78);
            commitUploadedImage(compressed || reader.result);
          }
        };
        reader.readAsDataURL(file);
      }
    })();

    e.target.value = '';
  };

  const handleOpenCameraModal = async (isNeutralBase: boolean) => {
    setCameraNeutralMode(isNeutralBase);
    setCameraError(null);
    setCameraModalOpen(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.tryOn.cameraErrorFallback);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(t.tryOn.cameraErrorFallback);
    }
  };

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement('canvas');
    const targetW = Math.min(720, video.videoWidth);
    const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW);
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, targetW, targetH);

    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const compressed = await compressImageForFirestore(rawDataUrl, 640, 0.78);

    onUploadPhoto({
      label: customPhotoLabel.trim() || undefined,
      imageDataUrl: compressed || rawDataUrl,
      isNeutralBase: cameraNeutralMode,
    });
    setCustomPhotoLabel('');
    stopCameraStream();
    setCameraModalOpen(false);
    setAiResult(null);
    setAiError(null);
    setCompareAiResult(null);
  };

  const handleAnalyzeFitWithAi = async () => {
    if (!activePhoto || chosenLookPieces.length === 0) return;

    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/tryon-look-fit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          personImageDataUrl: activePhoto.image,
          personLabel: activePhoto.label,
          lookTitle: chosenLookTitle,
          garments: chosenLookPieces.map((p) => ({
            name: p.name,
            category: p.category,
            color: p.color,
            fabric: p.fabric,
          })),
        }),
      });

      const payload: unknown = await res.json().catch(() => null);
      const errMsg =
        payload &&
        typeof payload === 'object' &&
        'error' in payload &&
        payload.error &&
        typeof payload.error === 'object' &&
        'message' in payload.error &&
        typeof payload.error.message === 'string'
          ? payload.error.message
          : null;

      if (!res.ok || !payload || typeof payload !== 'object' || errMsg) {
        throw new Error(errMsg || 'No se pudo completar el análisis IA.');
      }

      const sanitized = sanitizeTryOnLookFitResponse(payload);
      setAiResult(sanitized);
      onIncrementQuota();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'No se pudo completar el análisis IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAssignCompareCandidate = (candidateKey: string) => {
    setCompareAiResult(null);
    setCompareAiError(null);
    setCompareCalendarSaved(null);

    if (activeAssignSlot === 'A') {
      if (candidateKey === compareRightKey && compareLeftKey) {
        setCompareRightKey(compareLeftKey);
      }
      setCompareLeftKey(candidateKey);
      setActiveAssignSlot('B');
    } else {
      if (candidateKey === compareLeftKey && compareRightKey) {
        setCompareLeftKey(compareRightKey);
      }
      setCompareRightKey(candidateKey);
      setActiveAssignSlot('A');
    }
  };

  const handleSwapComparePair = () => {
    const prevLeft = compareLeftKey;
    const prevRight = compareRightKey;
    setCompareLeftKey(prevRight);
    setCompareRightKey(prevLeft);
    setCompareAiResult(null);
    setCompareAiError(null);
    setCompareCalendarSaved(null);
  };

  const handleCompareWithAi = async () => {
    if (!compareCandidateA || !compareCandidateB || compareAiLoading) return;
    setCompareAiLoading(true);
    setCompareAiError(null);
    try {
      const res = await fetch('/api/compare-tryon-looks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          lookA: {
            title: compareCandidateA.title,
            kind: compareCandidateA.kind,
            occasion: compareCandidateA.occasion ?? compareCandidateA.subtitle,
            harmonyScore: compareCandidateA.harmonyScore,
            pieceNames: compareCandidateA.pieceNames,
            image: compareCandidateA.image,
          },
          lookB: {
            title: compareCandidateB.title,
            kind: compareCandidateB.kind,
            occasion: compareCandidateB.occasion ?? compareCandidateB.subtitle,
            harmonyScore: compareCandidateB.harmonyScore,
            pieceNames: compareCandidateB.pieceNames,
            image: compareCandidateB.image,
          },
        }),
      });

      const payload: unknown = await res.json().catch(() => null);
      const errMsg =
        payload &&
        typeof payload === 'object' &&
        'error' in payload &&
        payload.error &&
        typeof payload.error === 'object' &&
        'message' in payload.error &&
        typeof payload.error.message === 'string'
          ? payload.error.message
          : null;

      if (!res.ok || !payload || typeof payload !== 'object' || errMsg) {
        if (res.status === 429 || (errMsg && errMsg.toLowerCase().includes('quota'))) {
          const msg =
            language === 'it'
              ? 'Limite temporaneo delle analisi IA raggiunto. Puoi continuare a confrontare le opzioni qui sopra.'
              : language === 'en'
                ? 'Temporary AI limit reached. You can still compare both options side by side above.'
                : 'Límite temporal de consultas IA alcanzado. Puedes seguir comparando tus opciones lado a lado.';
          throw new Error(msg);
        }
        throw new Error(errMsg || 'No se pudo completar la comparativa IA.');
      }

      setCompareAiResult(sanitizeTryOnComparisonResponse(payload));
      onIncrementQuota();
    } catch (err) {
      setCompareAiError(
        err instanceof Error ? err.message : 'No se pudo completar la comparativa IA.'
      );
    } finally {
      setCompareAiLoading(false);
    }
  };

  const handleChooseWinnerForCalendar = (
    slot: 'A' | 'B',
    candidate: TryOnCompareCandidate
  ) => {
    onSaveToCalendar({
      title: candidate.title,
      occasion: candidate.occasion || 'Probador IA',
      image: candidate.image,
      garmentNames:
        candidate.pieceNames.length > 0 ? candidate.pieceNames : [candidate.title],
    });
    setCompareCalendarSaved(slot);
  };

  const handleSaveCalendar = () => {
    if (!canSaveCalendar || !activeSavedLook) return;
    onSaveToCalendar({
      title: activeSavedLook.title,
      occasion: activeSavedLook.occasion,
      image: latestGeneratedLookUrl ?? chosenLookPieces[0]?.image ?? activePhoto?.image,
      garmentNames:
        chosenLookPieces.length > 0
          ? chosenLookPieces.map((p) => p.name)
          : [activeSavedLook.title],
    });
    setCalendarSaved(true);
    window.setTimeout(() => setCalendarSaved(false), 2200);
  };

  const renderCompareTypeLabel = (cand: TryOnCompareCandidate) => {
    if (cand.kind === 'look') return t.tryOn.compareCardTypeLook;
    return cand.isNeutralBase
      ? t.tryOn.compareCardTypeNeutral
      : t.tryOn.compareCardTypePhoto;
  };

  return (
    <div className="flex flex-col w-full gap-space-md pb-space-lg">
      {/* Hidden file inputs */}
      <input
        ref={regularFileInputRef}
        type="file"
        accept="image/*"
        data-testid="vton-upload-regular-input"
        onChange={(e) => handleFileChange(e, markAsNeutralBase)}
        className="hidden"
      />
      <input
        ref={cameraFallbackInputRef}
        type="file"
        accept="image/*"
        capture="user"
        data-testid="vton-camera-capture-input"
        onChange={(e) => handleFileChange(e, cameraNeutralMode)}
        className="hidden"
      />

      {/* Mode Switch: Single Look vs Side-by-Side 2-Photo Comparison */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low">
        <button
          type="button"
          data-testid="vton-mode-single-btn"
          aria-pressed={tryOnMode === 'single'}
          onClick={() => setTryOnMode('single')}
          className={`py-2 px-3 rounded-full font-label-md text-label-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            tryOnMode === 'single'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">accessibility_new</span>
          <span className="truncate">{t.tryOn.modeSingle}</span>
        </button>
        <button
          type="button"
          data-testid="vton-mode-compare-btn"
          aria-pressed={tryOnMode === 'compare'}
          onClick={() => setTryOnMode('compare')}
          className={`py-2 px-3 rounded-full font-label-md text-label-md transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            tryOnMode === 'compare'
              ? 'bg-secondary text-on-secondary shadow-sm'
              : 'bg-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">compare</span>
          <span className="truncate">{t.tryOn.modeCompare}</span>
        </button>
      </div>

      {/* Top Header: Photo Selector (single mode) & AI Quota Badge */}
      <div
        className={`flex justify-between gap-2 relative z-20 w-full ${
          tryOnMode === 'compare' ? 'flex-wrap items-start' : 'items-center'
        }`}
      >
        {tryOnMode === 'single' ? (
          <div className="relative min-w-0 flex-1">
            <button
              type="button"
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="w-full max-w-full flex items-center gap-1.5 bg-surface-container-lowest text-on-surface px-2.5 py-2 rounded-xl shadow-sm active:scale-95 transition-transform cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
              >
                accessibility_new
              </span>
              <span className="font-label-md text-label-md truncate flex-1 text-left">
                {activePhoto ? activePhoto.label : t.tryOn.noPhotosEmpty}
              </span>
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
              >
                expand_more
              </span>
            </button>

            {dropdownOpen && (
              <div
                role="listbox"
                className="absolute left-0 top-full mt-space-xs w-72 bg-surface-container-lowest rounded-xl shadow-lg p-space-xs z-30 border border-outline-variant/25"
              >
                {vtonPhotos.map((photo) => {
                  const isSelected = activePhoto?.id === photo.id;
                  const neutral = isNeutralVtonPhoto(photo);
                  return (
                    <div
                      key={photo.id}
                      className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg mt-1 first:mt-0 ${
                        isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                      }`}
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelectPhoto(photo.id);
                          setDropdownOpen(false);
                          setAiResult(null);
                        }}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left font-label-md text-label-md text-on-surface cursor-pointer py-1"
                      >
                        <span className="truncate">{photo.label}</span>
                        {neutral && (
                          <span className="px-1.5 py-0.5 rounded-full bg-secondary-fixed text-secondary text-[10px] shrink-0">
                            {t.tryOn.neutralBaseBadge}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.tryOn.deletePhoto}: ${photo.label}`}
                        onClick={() => {
                          setDropdownOpen(false);
                          setPendingDeletePhoto(photo);
                        }}
                        className="w-7 h-7 rounded-full text-on-surface-variant hover:text-error hover:bg-error-container/30 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <h2 className="font-title-md text-[15px] font-semibold text-on-surface leading-snug">
              {t.tryOn.compareTitle}
            </h2>
            <p className="font-body-sm text-[11px] text-on-surface-variant leading-snug">
              {t.tryOn.compareSubtitle}
            </p>
          </div>
        )}

        {/* AI Fit Analysis Quota Pill (Compare mode only; single mode shows canonical quota in CatVTON Studio) */}
        {tryOnMode === 'compare' && (
          <div className="flex items-center gap-1 bg-secondary-fixed text-secondary px-2.5 py-1.5 rounded-full shrink-0 whitespace-nowrap">
            <span
              aria-hidden="true"
              className="material-symbols-outlined material-symbol-filled text-[14px]"
            >
              auto_awesome
            </span>
            <span className="font-label-sm text-label-sm">{t.tryOn.quota(quotaUsed, 5)}</span>
          </div>
        )}
      </div>

      {tryOnMode === 'compare' ? (
        <div data-testid="vton-compare-view" className="flex flex-col gap-3">
          {/* Quick Upload + Swap Bar (Strictly 1 Subir foto button) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="vton-upload-photo-btn"
              onClick={() => regularFileInputRef.current?.click()}
              className="h-10 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-sm text-label-sm flex items-center justify-center gap-1.5 px-3 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-secondary">upload</span>
              <span>{t.tryOn.uploadPhoto}</span>
            </button>

            <button
              type="button"
              data-testid="vton-compare-swap-btn"
              disabled={!compareCandidateA || !compareCandidateB}
              onClick={handleSwapComparePair}
              className="h-10 rounded-xl bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-sm text-label-sm flex items-center justify-center gap-1.5 px-3 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">swap_horiz</span>
              <span>{t.tryOn.swapBtn}</span>
            </button>
          </div>

          {/* Slot Target Pills: Tap A or B to assign next thumbnail */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="vton-compare-target-a"
              aria-pressed={activeAssignSlot === 'A'}
              onClick={() => setActiveAssignSlot('A')}
              className={`p-2.5 rounded-xl text-left flex items-center gap-2 transition-all cursor-pointer ${
                activeAssignSlot === 'A'
                  ? 'bg-primary text-on-primary shadow-sm ring-2 ring-primary/30'
                  : 'bg-surface-container-lowest text-on-surface shadow-sm'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0 ${
                  activeAssignSlot === 'A'
                    ? 'bg-on-primary text-primary'
                    : 'bg-primary text-on-primary'
                }`}
              >
                A
              </span>
              <span className="font-label-sm text-label-sm truncate">
                {compareCandidateA ? compareCandidateA.title : t.tryOn.slotALabel}
              </span>
            </button>

            <button
              type="button"
              data-testid="vton-compare-target-b"
              aria-pressed={activeAssignSlot === 'B'}
              onClick={() => setActiveAssignSlot('B')}
              className={`p-2.5 rounded-xl text-left flex items-center gap-2 transition-all cursor-pointer ${
                activeAssignSlot === 'B'
                  ? 'bg-secondary text-on-secondary shadow-sm ring-2 ring-secondary/30'
                  : 'bg-surface-container-lowest text-on-surface shadow-sm'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0 ${
                  activeAssignSlot === 'B'
                    ? 'bg-on-secondary text-secondary'
                    : 'bg-secondary text-on-secondary'
                }`}
              >
                B
              </span>
              <span className="font-label-sm text-label-sm truncate">
                {compareCandidateB ? compareCandidateB.title : t.tryOn.slotBLabel}
              </span>
            </button>
          </div>

          {/* Side-by-Side Comparison Stage (A vs B) */}
          {compareCandidates.length < 2 ? (
            <div className="rounded-2xl bg-surface-container-lowest p-5 text-center shadow-sm flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[30px] text-secondary">
                compare
              </span>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {t.tryOn.compareNeedTwo}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 w-full">
                {[
                  {
                    slot: 'A' as const,
                    candidate: compareCandidateA,
                    badgeBg: 'bg-primary text-on-primary',
                    ringClass: 'ring-1 ring-primary/25',
                    testId: 'vton-compare-card-a',
                  },
                  {
                    slot: 'B' as const,
                    candidate: compareCandidateB,
                    badgeBg: 'bg-secondary text-on-secondary',
                    ringClass: 'ring-1 ring-secondary/25',
                    testId: 'vton-compare-card-b',
                  },
                ].map(({ slot, candidate, badgeBg, ringClass, testId }) => (
                  <article
                    key={slot}
                    data-testid={testId}
                    onClick={() => setActiveAssignSlot(slot)}
                    className={`rounded-2xl bg-surface-container-lowest overflow-hidden shadow-sm flex flex-col cursor-pointer ${ringClass}`}
                  >
                    <div className="relative w-full aspect-[3/4] bg-surface-container-low overflow-hidden">
                      {candidate ? (
                        candidate.kind === 'look' && candidate.pieceImages.length > 1 ? (
                          <div className="w-full h-full grid grid-cols-2 gap-0.5 p-1 bg-surface-container-low">
                            {candidate.pieceImages.slice(0, 4).map((img, idx) => (
                              <div
                                key={`${candidate.key}-img-${idx}`}
                                className="rounded-lg bg-surface-container-lowest overflow-hidden flex items-center justify-center p-1"
                              >
                                <img
                                  src={img.src}
                                  alt={img.alt}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <img
                            src={candidate.image}
                            alt={candidate.alt}
                            className="w-full h-full object-cover object-top"
                          />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-3 text-center">
                          <span className="font-body-sm text-[11px] text-on-surface-variant">
                            {t.tryOn.emptySlotHint(slot)}
                          </span>
                        </div>
                      )}

                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-bold shadow-sm ${badgeBg}`}
                      >
                        {slot}
                      </span>

                      {compareAiResult?.winner === slot && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant text-[10px] font-bold shadow-sm flex items-center gap-0.5">
                          <span className="material-symbols-outlined text-[12px]">star</span>
                          <span>Top</span>
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 flex flex-col gap-0.5 min-w-0">
                      <span className="font-label-md text-label-md text-on-surface truncate">
                        {candidate?.title ?? '—'}
                      </span>
                      <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                        {candidate ? renderCompareTypeLabel(candidate) : ''}
                      </span>
                    </div>
                  </article>
                ))}
              </div>

              {/* Structured Quick Comparison Matrix (Fast & Clear) */}
              {compareCandidateA && compareCandidateB && (
                <section
                  data-testid="vton-compare-matrix"
                  className="rounded-2xl bg-surface-container-lowest p-3 shadow-sm flex flex-col gap-2 text-[12px]"
                >
                  <div className="grid grid-cols-2 gap-2 pb-2 border-b border-outline-variant/25">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label-sm text-[10px] uppercase tracking-wider text-primary">
                        {t.tryOn.compareOccasionLabel} A
                      </span>
                      <span className="font-body-sm text-on-surface truncate">
                        {compareCandidateA.occasion || compareCandidateA.subtitle}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label-sm text-[10px] uppercase tracking-wider text-secondary">
                        {t.tryOn.compareOccasionLabel} B
                      </span>
                      <span className="font-body-sm text-on-surface truncate">
                        {compareCandidateB.occasion || compareCandidateB.subtitle}
                      </span>
                    </div>
                  </div>

                  {(compareCandidateA.harmonyScore !== undefined ||
                    compareCandidateB.harmonyScore !== undefined) && (
                    <div className="grid grid-cols-2 gap-2 pb-2 border-b border-outline-variant/25">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-on-surface-variant">{t.tryOn.compareHarmonyLabel}</span>
                        <span className="font-semibold text-primary tabular-nums">
                          {compareCandidateA.harmonyScore !== undefined
                            ? `${compareCandidateA.harmonyScore}%`
                            : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-on-surface-variant">{t.tryOn.compareHarmonyLabel}</span>
                        <span className="font-semibold text-secondary tabular-nums">
                          {compareCandidateB.harmonyScore !== undefined
                            ? `${compareCandidateB.harmonyScore}%`
                            : '—'}
                        </span>
                      </div>
                    </div>
                  )}

                  {(compareCandidateA.pieceNames.length > 0 ||
                    compareCandidateB.pieceNames.length > 0) && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant">
                          {t.tryOn.comparePiecesLabel} A ({compareCandidateA.pieceNames.length})
                        </span>
                        <span className="font-body-sm text-[11px] text-on-surface leading-snug line-clamp-2">
                          {compareCandidateA.pieceNames.join(' · ') || compareCandidateA.title}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-label-sm text-[10px] uppercase tracking-wider text-on-surface-variant">
                          {t.tryOn.comparePiecesLabel} B ({compareCandidateB.pieceNames.length})
                        </span>
                        <span className="font-body-sm text-[11px] text-on-surface leading-snug line-clamp-2">
                          {compareCandidateB.pieceNames.join(' · ') || compareCandidateB.title}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Direct Winner -> Calendar Quick Picks */}
              {compareCandidateA && compareCandidateB && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="vton-choose-winner-a"
                    onClick={() => handleChooseWinnerForCalendar('A', compareCandidateA)}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl font-label-sm text-[11px] leading-tight flex items-center justify-center gap-1 cursor-pointer transition-all text-center ${
                      compareCalendarSaved === 'A'
                        ? 'bg-on-tertiary-container text-on-tertiary'
                        : 'bg-primary text-on-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px] shrink-0">
                      {compareCalendarSaved === 'A' ? 'check' : 'calendar_add_on'}
                    </span>
                    <span className="leading-tight">
                      {compareCalendarSaved === 'A'
                        ? t.tryOn.savedCalendar
                        : t.tryOn.chooseForCalendarA}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="vton-choose-winner-b"
                    onClick={() => handleChooseWinnerForCalendar('B', compareCandidateB)}
                    className={`min-h-[42px] px-2 py-1.5 rounded-xl font-label-sm text-[11px] leading-tight flex items-center justify-center gap-1 cursor-pointer transition-all text-center ${
                      compareCalendarSaved === 'B'
                        ? 'bg-on-tertiary-container text-on-tertiary'
                        : 'bg-secondary text-on-secondary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px] shrink-0">
                      {compareCalendarSaved === 'B' ? 'check' : 'calendar_add_on'}
                    </span>
                    <span className="leading-tight">
                      {compareCalendarSaved === 'B'
                        ? t.tryOn.savedCalendar
                        : t.tryOn.chooseForCalendarB}
                    </span>
                  </button>
                </div>
              )}

              {/* AI Side-by-Side Comparison CTA */}
              <button
                type="button"
                data-testid="vton-compare-ai-btn"
                disabled={compareAiLoading || !compareCandidateA || !compareCandidateB}
                onClick={() => void handleCompareWithAi()}
                className="w-full h-11 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[19px] ${
                    compareAiLoading ? 'animate-spin' : 'material-symbol-filled'
                  }`}
                >
                  {compareAiLoading ? 'progress_activity' : 'auto_awesome'}
                </span>
                <span>
                  {compareAiLoading ? t.tryOn.compareAiLoading : t.tryOn.compareAiBtn}
                </span>
              </button>

              {compareAiError && (
                <div
                  role="alert"
                  className="rounded-xl bg-error-container/50 text-on-error-container px-3.5 py-2.5 font-body-sm text-body-sm"
                >
                  {compareAiError}
                </div>
              )}

              {compareAiResult && (
                <section
                  data-testid="vton-compare-ai-result"
                  className="rounded-2xl bg-surface-container-lowest p-4 shadow-md border border-secondary/25 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label-sm text-label-sm uppercase tracking-wider text-secondary">
                      {t.tryOn.compareWinnerPrefix}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-secondary font-label-sm text-label-sm">
                      {compareAiResult.winner === 'tie'
                        ? t.tryOn.compareTieLabel
                        : `${compareAiResult.winner} · ${compareAiResult.winnerLabel}`}
                    </span>
                  </div>

                  <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">
                    {compareAiResult.summary}
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-surface-container-low p-2.5 flex flex-col gap-1">
                      <span className="font-label-sm text-[11px] text-primary">
                        {t.tryOn.compareProsA}
                      </span>
                      {compareAiResult.lookAStrengths.map((item, idx) => (
                        <span key={`proA-${idx}`} className="font-body-sm text-[11px] text-on-surface-variant leading-snug">
                          • {item}
                        </span>
                      ))}
                    </div>
                    <div className="rounded-xl bg-surface-container-low p-2.5 flex flex-col gap-1">
                      <span className="font-label-sm text-[11px] text-secondary">
                        {t.tryOn.compareProsB}
                      </span>
                      {compareAiResult.lookBStrengths.map((item, idx) => (
                        <span key={`proB-${idx}`} className="font-body-sm text-[11px] text-on-surface-variant leading-snug">
                          • {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  {compareAiResult.recommendation && (
                    <div className="rounded-xl bg-tertiary-fixed/35 px-3 py-2 flex items-start gap-2 text-on-tertiary-fixed-variant">
                      <span className="material-symbols-outlined text-[16px] mt-0.5 shrink-0">
                        tips_and_updates
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-label-sm text-[10px] uppercase tracking-wider">
                          {t.tryOn.compareTipLabel}
                        </span>
                        <span className="font-body-sm text-body-sm">
                          {compareAiResult.recommendation}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {/* Thumbnail Picker Grid (All Photos & Saved Looks) */}
          <section className="bg-surface-container-lowest rounded-2xl p-3 shadow-sm flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label-sm text-label-sm text-secondary">
                {t.tryOn.pickingForSlot(activeAssignSlot)}
              </span>
              <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                {compareCandidates.length}
              </span>
            </div>

            <div
              data-testid="vton-compare-candidates-grid"
              className="grid grid-cols-3 gap-2"
            >
              {compareCandidates.map((cand) => {
                const isA = cand.key === compareLeftKey;
                const isB = cand.key === compareRightKey;
                return (
                  <button
                    key={cand.key}
                    type="button"
                    data-testid={`vton-compare-pick-${cand.key}`}
                    onClick={() => handleAssignCompareCandidate(cand.key)}
                    className={`relative rounded-xl overflow-hidden bg-surface-container-low text-left transition-all cursor-pointer ${
                      isA
                        ? 'ring-2 ring-primary shadow-sm'
                        : isB
                          ? 'ring-2 ring-secondary shadow-sm'
                          : 'ring-1 ring-outline-variant/25 hover:ring-secondary/50'
                    }`}
                  >
                    <div className="w-full aspect-[3/4] bg-surface-container overflow-hidden">
                      <img
                        src={cand.image}
                        alt={cand.alt}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="p-1.5 bg-surface-container-lowest">
                      <span className="block font-label-sm text-[11px] text-on-surface truncate">
                        {cand.title}
                      </span>
                    </div>
                    {(isA || isB) && (
                      <span
                        className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                          isA
                            ? 'bg-primary text-on-primary'
                            : 'bg-secondary text-on-secondary'
                        }`}
                      >
                        {isA ? 'A' : 'B'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <>
          {/* Photo Management Strip: Delete / Upload / Camera */}
          <section className="bg-surface-container-lowest rounded-2xl p-3 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title-md text-title-md text-on-surface">
                {t.tryOn.photosTitle}
              </h2>
              <span
                className="font-label-sm text-label-sm text-on-surface-variant tabular-nums"
                data-testid="vton-photos-count"
              >
                {vtonPhotos.length}
              </span>
            </div>

            {/* Optional name field + Neutral Person toggle */}
            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={customPhotoLabel}
                onChange={(e) => setCustomPhotoLabel(e.target.value)}
                placeholder={t.tryOn.photoNamePlaceholder}
                aria-label={t.tryOn.photoNamePlaceholder}
                className="w-full h-9 rounded-xl bg-surface-container-low px-3 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              <label className="inline-flex items-center gap-2 text-[12px] text-on-surface-variant cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={markAsNeutralBase}
                  onChange={(e) => setMarkAsNeutralBase(e.target.checked)}
                  data-testid="vton-neutral-toggle"
                  className="w-4 h-4 rounded accent-secondary cursor-pointer"
                />
                <span>{t.tryOn.markAsNeutralLabel}</span>
              </label>
            </div>

            {/* Single Upload Photo + Camera Action Row */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="vton-upload-photo-btn"
                onClick={() => regularFileInputRef.current?.click()}
                className="h-10 rounded-xl bg-surface-container text-on-surface hover:bg-surface-container-high font-label-sm text-label-sm flex items-center justify-center gap-1.5 px-3 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-secondary">upload</span>
                <span>{t.tryOn.uploadPhoto}</span>
              </button>

              <button
                type="button"
                data-testid="vton-camera-btn"
                onClick={() => void handleOpenCameraModal(markAsNeutralBase)}
                className="h-10 rounded-xl bg-primary text-on-primary hover:opacity-90 font-label-sm text-label-sm flex items-center justify-center gap-1.5 px-3 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">photo_camera</span>
                <span>{t.tryOn.takeCameraPhoto}</span>
              </button>
            </div>

            {/* Photo Grid with Confirmation Delete */}
            {vtonPhotos.length === 0 ? (
              <div
                data-testid="vton-photos-empty"
                className="rounded-xl bg-surface-container-low p-4 text-center flex flex-col items-center gap-2"
              >
                <span className="material-symbols-outlined text-[28px] text-on-surface-variant">
                  add_a_photo
                </span>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {t.tryOn.noPhotosEmpty}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {vtonPhotos.map((photo) => {
                  const isSelected = activePhoto?.id === photo.id;
                  const isNeutral = isNeutralVtonPhoto(photo);
                  return (
                    <div
                      key={photo.id}
                      data-testid={`vton-photo-card-${photo.id}`}
                      className={`relative rounded-xl overflow-hidden bg-surface-container-low transition-all ${
                        isSelected ? 'ring-2 ring-secondary shadow-md' : 'ring-1 ring-outline-variant/25'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={photo.label}
                        onClick={() => {
                          onSelectPhoto(photo.id);
                          setAiResult(null);
                          setAiError(null);
                        }}
                        className="w-full block text-left cursor-pointer"
                      >
                        <div className="w-full aspect-[3/4] bg-surface-container overflow-hidden">
                          <img
                            src={photo.image}
                            alt={photo.alt || photo.label}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="p-1.5 bg-surface-container-lowest">
                          <span className="block font-label-sm text-[11px] text-on-surface truncate">
                            {photo.label}
                          </span>
                        </div>
                      </button>

                      {isNeutral && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-secondary text-on-secondary text-[9px] font-semibold pointer-events-none">
                          {t.tryOn.neutralBaseBadge}
                        </span>
                      )}

                      <button
                        type="button"
                        data-testid={`vton-delete-${photo.id}`}
                        aria-label={`${t.tryOn.deletePhoto} ${photo.label}`}
                        onClick={() => setPendingDeletePhoto(photo)}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white hover:bg-error flex items-center justify-center shadow-sm cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]">delete</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Nano Banana Virtual Try-On Studio Stage (3:4 Portrait + Split Slider + Prompt Editing) */}
          <VirtualTryOnStudio
            language={language}
            personImage={activePhoto?.image ?? ''}
            personLabel={activePhoto?.label}
            garmentImage={primaryTryOnGarment?.image ?? ''}
            garmentName={primaryTryOnGarment?.name ?? chosenLookTitle}
            garmentCategory={primaryTryOnGarment?.category}
            lookTitle={chosenLookTitle}
            extraGarments={chosenLookPieces
              .filter((p) => p.id !== primaryTryOnGarment?.id)
              .slice(0, 3)
              .map((p) => ({
                image: p.image,
                name: p.name,
                category: p.category,
                color: p.color,
                fabric: p.fabric,
              }))}
            quotaUsed={quotaUsed}
            maxQuota={5}
            onQuotaConsumed={onIncrementQuota}
            onGeneratedLook={(url) => setLatestGeneratedLookUrl(url)}
          />

          {/* Choose Look to Try On (Saved Looks vs Wardrobe Garments) */}
          <section className="bg-surface-container-lowest rounded-2xl p-3 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title-md text-title-md text-on-surface">
                {t.tryOn.selectLookTitle}
              </h3>
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {t.tryOn.piecesCount(chosenLookPieces.length)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low">
              <button
                type="button"
                aria-pressed={lookTab === 'saved'}
                onClick={() => {
                  setLookTab('saved');
                  setAiResult(null);
                }}
                className={`py-1.5 rounded-lg font-label-sm text-label-sm transition-colors cursor-pointer ${
                  lookTab === 'saved'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.tryOn.savedLooksTab} ({savedLooks.length})
              </button>
              <button
                type="button"
                aria-pressed={lookTab === 'wardrobe'}
                onClick={() => {
                  setLookTab('wardrobe');
                  setAiResult(null);
                }}
                className={`py-1.5 rounded-lg font-label-sm text-label-sm transition-colors cursor-pointer ${
                  lookTab === 'wardrobe'
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.tryOn.wardrobeItemsTab} ({garments.length})
              </button>
            </div>

            {lookTab === 'saved' ? (
              savedLooks.length === 0 ? (
                <div className="rounded-xl bg-surface-container-low p-3 flex items-center justify-between gap-2">
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {t.tryOn.noSavedLooksHint}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('estudio')}
                    className="h-8 px-3 rounded-lg bg-secondary text-on-secondary font-label-sm text-label-sm shrink-0 cursor-pointer"
                  >
                    {t.tryOn.openStudioBtn}
                  </button>
                </div>
              ) : (
                <div data-testid="vton-saved-looks-grid" className="grid grid-cols-2 gap-2">
                  {savedLooks.map((look) => {
                    const isSelected = activeSavedLook?.id === look.id;
                    const count = Array.isArray(look.items) ? look.items.length : 0;
                    return (
                      <button
                        key={look.id}
                        type="button"
                        aria-pressed={isSelected}
                        data-testid={`vton-saved-look-${look.id}`}
                        onClick={() => {
                          setSelectedSavedLookId((prev) => (prev === look.id ? '' : look.id));
                          setAiResult(null);
                        }}
                        className={`w-full rounded-xl p-2.5 text-left transition-all flex flex-col gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-secondary-fixed text-on-secondary-fixed ring-1 ring-secondary/40'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <span className="block font-label-md text-label-md leading-snug line-clamp-2">
                          {look.title}
                        </span>
                        <span className="block font-body-sm text-[11px] text-on-surface-variant truncate">
                          {look.occasion}
                          {count > 0 ? ` · ${t.tryOn.piecesCount(count)}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : (
              <div
                data-testid="vton-wardrobe-items-grid"
                className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-0.5"
              >
                {garments.map((g) => {
                  const isSelected = selectedGarmentIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleToggleGarmentPiece(g.id)}
                      className={`flex items-center gap-2 rounded-xl p-2 w-full text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-secondary-fixed/75 ring-1 ring-secondary'
                          : 'bg-surface-container-low hover:bg-surface-container'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-surface-container-lowest overflow-hidden shrink-0 p-0.5">
                        <img
                          src={g.image}
                          alt={g.alt || g.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-label-sm text-label-sm text-on-surface truncate">
                          {g.name}
                        </span>
                        <span className="font-body-sm text-[11px] text-on-surface-variant truncate">
                          {g.category} · {g.color}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* AI Multimodal Look Fit Evaluation CTA + Notice */}
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              data-testid="vton-analyze-fit-btn"
              disabled={
                aiLoading ||
                !canRunTryOnAiEvaluation({
                  hasActivePhoto: Boolean(activePhoto),
                  chosenPiecesCount: chosenLookPieces.length,
                })
              }
              onClick={() => void handleAnalyzeFitWithAi()}
              className="w-full h-12 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 active:scale-[0.99] transition-all cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  aiLoading ? 'animate-spin' : 'material-symbol-filled'
                }`}
              >
                {aiLoading ? 'progress_activity' : 'auto_awesome'}
              </span>
              <span>{aiLoading ? t.tryOn.analyzingFit : t.tryOn.analyzeFitBtn}</span>
            </button>
            {chosenLookPieces.length === 0 && (
              <p
                data-testid="vton-analyze-fit-hint"
                className="font-body-sm text-[11px] text-on-surface-variant text-center px-2"
              >
                {t.tryOn.analyzeFitRequiresSelectionHint}
              </p>
            )}
          </div>

          {aiError && (
            <div
              role="alert"
              className="rounded-xl bg-error-container/50 text-on-error-container px-3.5 py-2.5 font-body-sm text-body-sm"
            >
              {aiError}
            </div>
          )}

          {aiResult && (
            <section
              data-testid="vton-ai-fit-result"
              className="rounded-2xl bg-surface-container-lowest p-4 shadow-md border border-secondary/25 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title-md text-title-md text-on-surface leading-snug">
                  {t.tryOn.fitVerdictTitle}
                </h3>
                <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-secondary font-label-sm text-label-sm tabular-nums whitespace-nowrap shrink-0">
                  {t.tryOn.fitScoreLabel(aiResult.overallFitScore)}
                </span>
              </div>

              <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">
                {aiResult.fitVerdict}
              </p>

              {aiResult.garmentFitNotes.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {aiResult.garmentFitNotes.map((item, idx) => (
                    <div
                      key={`${item.garmentName}-${idx}`}
                      className="rounded-xl bg-surface-container-low px-3 py-2 flex flex-col gap-0.5"
                    >
                      <span className="font-label-sm text-label-sm text-secondary">
                        {item.garmentName}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        {item.note}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {aiResult.stylingTip && (
                <div className="rounded-xl bg-tertiary-fixed/35 px-3 py-2 flex items-start gap-2 text-on-tertiary-fixed-variant">
                  <span className="material-symbols-outlined text-[16px] mt-0.5 shrink-0">
                    tips_and_updates
                  </span>
                  <span className="font-body-sm text-body-sm">{aiResult.stylingTip}</span>
                </div>
              )}
            </section>
          )}



          {/* Bottom Garment Rail for Chosen Look */}
          {chosenLookPieces.length > 0 && (
            <div className="flex flex-col gap-space-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-title-md text-title-md text-on-surface">
                  {t.tryOn.garmentsInLook}
                </h2>
                <span className="font-label-md text-label-md text-on-surface-variant">
                  {t.tryOn.piecesCount(chosenLookPieces.length)}
                </span>
              </div>

              <div data-testid="vton-chosen-garments-list" className="flex flex-col gap-2">
                {chosenLookPieces.map((piece) => (
                  <div
                    key={piece.id}
                    data-testid={`vton-chosen-garment-${piece.id}`}
                    className="flex items-center gap-space-sm bg-surface-container-lowest rounded-xl p-space-sm shadow-sm w-full"
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-surface-container-low shrink-0">
                      <img
                        alt={piece.alt}
                        src={piece.image}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1 gap-1">
                      <span className="font-label-lg text-label-lg text-on-surface truncate">
                        {piece.name}
                      </span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {piece.subtitle}
                      </span>
                      <div className="inline-flex items-center gap-1 bg-tertiary-fixed text-on-tertiary-fixed-variant px-2 py-0.5 rounded-full w-fit mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-on-tertiary-container" />
                        <span className="font-label-sm text-label-sm">{piece.locationLabel}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bottom CTA: Save to Calendar (enabled only when a saved look exists & is selected) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="vton-save-calendar-btn"
                disabled={!canSaveCalendar}
                onClick={handleSaveCalendar}
                className={`flex-1 h-12 rounded-xl flex items-center justify-center gap-space-sm font-label-lg text-label-lg shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 ${
                  calendarSaved
                    ? 'bg-tertiary-container text-on-tertiary'
                    : 'bg-primary text-on-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">calendar_add_on</span>
                <span>{calendarSaved ? t.tryOn.savedCalendar : t.tryOn.saveCalendar}</span>
              </button>

              {calendarSaved && (
                <button
                  type="button"
                  onClick={() => onNavigate('calendario')}
                  className="h-12 px-4 rounded-xl bg-secondary text-on-secondary font-label-md text-label-md shrink-0 shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  {t.tryOn.viewCalendar}
                </button>
              )}
            </div>
            {!canSaveCalendar && (
              <p
                data-testid="vton-save-calendar-hint"
                className="font-body-sm text-[11px] text-on-surface-variant text-center px-2"
              >
                {t.tryOn.saveCalendarRequiresLookHint}
              </p>
            )}
          </div>
        </>
      )}

      {/* Confirmation Dialog before deleting a VTON photo */}
      <ConfirmActionDialog
        open={Boolean(pendingDeletePhoto)}
        title={t.confirm.deletePhotoTitle}
        message={t.confirm.deletePhotoMsg(pendingDeletePhoto?.label ?? '')}
        confirmLabel={t.confirm.deleteBtn}
        cancelLabel={t.confirm.cancelBtn}
        variant="danger"
        onCancel={() => setPendingDeletePhoto(null)}
        onConfirm={() => {
          if (pendingDeletePhoto) {
            onDeletePhoto(pendingDeletePhoto.id);
            setAiResult(null);
            setCompareAiResult(null);
          }
          setPendingDeletePhoto(null);
        }}
      />

      {/* Live Camera Capture Modal */}
      {cameraModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.tryOn.cameraTitle}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full max-w-md bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-5 pb-6 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-title-md text-title-md text-on-surface">
                {t.tryOn.cameraTitle}
              </h3>
              <button
                type="button"
                aria-label={t.tryOn.cameraCancelBtn}
                onClick={() => {
                  stopCameraStream();
                  setCameraModalOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCaptureCameraFrame()}
                    className="flex-1 h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    <span>{t.tryOn.cameraCaptureBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCameraStream();
                      setCameraModalOpen(false);
                    }}
                    className="h-11 px-4 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
                  >
                    {t.tryOn.cameraCancelBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 py-2">
                {cameraError && (
                  <p className="rounded-xl bg-error-container/50 text-on-error-container px-3 py-2 font-body-sm text-body-sm">
                    {cameraError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCameraModalOpen(false);
                    cameraFallbackInputRef.current?.click();
                  }}
                  className="w-full h-11 rounded-xl bg-primary text-on-primary font-label-md text-label-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">photo_library</span>
                  <span>{t.tryOn.uploadPhoto}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setCameraModalOpen(false);
                  }}
                  className="w-full h-10 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
                >
                  {t.tryOn.cameraCancelBtn}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
