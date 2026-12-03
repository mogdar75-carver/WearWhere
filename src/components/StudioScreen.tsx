import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AiLookCompletionResult,
  AiOwnedLookSuggestion,
  CanvasGarment,
  DrawerGarment,
  Garment,
  GarmentCategory,
  HomeZone,
  LanguageCode,
  SavedLook,
  ScreenId,
  StudioSlot,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import {
  buildStudioWardrobeCatalog,
  buildUserStudioDrawerItems,
  calculateColorHarmony,
  canCompleteLookWithAi,
  getSwatchColorHex,
  mergeAllOwnedSuggestionsIntoCanvas,
  mergeOwnedSuggestionIntoCanvas,
  resolveGarmentIdsFromNames,
  sanitizeAiLookCompletionResponse,
  toIsoDateKey,
} from '../utils/wardrobeLogic';
import { ConfirmActionDialog } from './ConfirmActionDialog';

type PendingStudioConfirm =
  | { kind: 'update-look'; look: SavedLook }
  | { kind: 'delete-look'; look: SavedLook }
  | { kind: 'clear-canvas' }
  | { kind: 'remove-slot'; slot: StudioSlot; name: string };

interface StudioScreenProps {
  language: LanguageCode;
  garments?: Garment[];
  homeZones?: HomeZone[];
  savedLooks: SavedLook[];
  initialViewMode?: 'create' | 'saved';
  onSaveLook: (look: {
    title: string;
    occasion: string;
    harmonyScore: number;
    items: CanvasGarment[];
  }) => void;
  onUpdateSavedLook: (look: SavedLook) => void;
  onDeleteSavedLook: (lookId: string) => void;
  onSaveToCalendar: (entry: {
    date: string;
    title: string;
    occasion: string;
    garmentIds?: string[];
    garmentNames: string[];
    usageStatus?: 'pending';
    image?: string;
    source: 'studio';
  }) => void;
  onNavigate: (screen: ScreenId) => void;
}

const OCCASIONS = [
  'Oficina · Otoño',
  'Casual · Diario',
  'Noche · Cena',
  'Fin de semana',
];

const DRAWER_TABS: GarmentCategory[] = [
  'Tops',
  'Inferiores',
  'Vestidos',
  'Abrigos',
  'Calzado',
  'Accesorios',
];

export function StudioScreen({
  language,
  garments = [],
  homeZones = [],
  savedLooks,
  initialViewMode = 'create',
  onSaveLook,
  onUpdateSavedLook,
  onDeleteSavedLook,
  onSaveToCalendar,
  onNavigate,
}: StudioScreenProps) {
  const t = TRANSLATIONS[language];
  const titleInputRef = useRef<HTMLInputElement>(null);
  const aiPanelRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<'create' | 'saved'>(initialViewMode);
  const [editingLookId, setEditingLookId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [occasionIdx, setOccasionIdx] = useState(0);
  const [saved, setSaved] = useState(false);
  const [calendarSaved, setCalendarSaved] = useState(false);
  const [canvasItems, setCanvasItems] = useState<CanvasGarment[]>([]);
  const [activeTab, setActiveTab] = useState<GarmentCategory>('Tops');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiLookCompletionResult | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingStudioConfirm | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const harmony = useMemo(() => calculateColorHarmony(canvasItems), [canvasItems]);

  const drawerItems = useMemo(
    () => buildUserStudioDrawerItems(garments, activeTab, homeZones),
    [activeTab, garments, homeZones]
  );

  const handleSaveLook = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToast(t.studio.needLookTitleToast);
      titleInputRef.current?.focus();
      return;
    }
    if (canvasItems.length === 0) {
      showToast(t.studio.needGarmentsToast);
      return;
    }

    if (editingLookId) {
      const existing = savedLooks.find((l) => l.id === editingLookId);
      setPendingConfirm({
        kind: 'update-look',
        look: {
          id: editingLookId,
          title: cleanTitle,
          occasion: OCCASIONS[occasionIdx],
          harmonyScore: harmony.score,
          savedAt: existing?.savedAt ?? new Date().toISOString(),
          items: canvasItems,
        },
      });
      return;
    }

    onSaveLook({
      title: cleanTitle,
      occasion: OCCASIONS[occasionIdx],
      harmonyScore: harmony.score,
      items: canvasItems,
    });
    setSaved(true);
    showToast('Look guardado en tu colección');
  };

  const wardrobeCatalog = useMemo(
    () => buildStudioWardrobeCatalog(garments, [], homeZones),
    [garments, homeZones]
  );

  const handleStartNewLook = () => {
    setEditingLookId(null);
    setTitle('');
    setOccasionIdx(0);
    setCanvasItems([]);
    setSaved(false);
    setCalendarSaved(false);
    setAiResult(null);
    setAiError(null);
    setViewMode('create');
  };

  const handleEditSavedLook = (look: SavedLook) => {
    setEditingLookId(look.id);
    setTitle(look.title);
    const matchedOccIdx = OCCASIONS.findIndex((o) => o === look.occasion);
    setOccasionIdx(matchedOccIdx >= 0 ? matchedOccIdx : 0);
    setCanvasItems(Array.isArray(look.items) ? look.items : []);
    setSaved(true);
    setCalendarSaved(false);
    setViewMode('create');
  };

  const handleDeleteSavedLook = (look: SavedLook) => {
    setPendingConfirm({ kind: 'delete-look', look });
  };

  const handleSaveToCalendar = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showToast(t.studio.needLookTitleToast);
      titleInputRef.current?.focus();
      return;
    }
    if (canvasItems.length === 0) {
      showToast(t.studio.needGarmentsToast);
      return;
    }

    const todayKey = toIsoDateKey(new Date());
    const garmentNames = canvasItems.map((i) => i.name);
    onSaveToCalendar({
      date: todayKey,
      title: cleanTitle,
      occasion: OCCASIONS[occasionIdx],
      garmentIds: resolveGarmentIdsFromNames(garmentNames, garments),
      garmentNames,
      usageStatus: 'pending',
      image: canvasItems[0]?.image,
      source: 'studio',
    });
    setCalendarSaved(true);
    showToast(t.studio.savedCalendar);
  };

  const handleSwapFromDrawer = (drawerItem: DrawerGarment) => {
    setCanvasItems((prev) => {
      const exists = prev.some((c) => c.slot === drawerItem.slot);
      if (!exists) {
        return [
          ...prev,
          {
            id: `canvas-${drawerItem.slot}`,
            slot: drawerItem.slot,
            name: drawerItem.name,
            badge: drawerItem.badge,
            colorTone: drawerItem.colorTone,
            image: drawerItem.image,
            alt: drawerItem.alt,
          },
        ];
      }
      return prev.map((c) =>
        c.slot === drawerItem.slot
          ? {
              ...c,
              name: drawerItem.name,
              badge: drawerItem.badge,
              colorTone: drawerItem.colorTone,
              image: drawerItem.image,
              alt: drawerItem.alt,
            }
          : c
      );
    });
    setSaved(false);
    setCalendarSaved(false);
    showToast(`Añadido: ${drawerItem.name}`);
  };

  const handleRemoveCanvasSlot = (slot: StudioSlot, name: string) => {
    setPendingConfirm({ kind: 'remove-slot', slot, name });
  };

  const handleClearCanvas = () => {
    if (canvasItems.length === 0) return;
    setPendingConfirm({ kind: 'clear-canvas' });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'update-look') {
      onUpdateSavedLook(pendingConfirm.look);
      setSaved(true);
      showToast(t.studio.updatedLookToast);
    } else if (pendingConfirm.kind === 'delete-look') {
      onDeleteSavedLook(pendingConfirm.look.id);
      if (editingLookId === pendingConfirm.look.id) {
        setEditingLookId(null);
        setTitle('');
        setCanvasItems([]);
        setSaved(false);
      }
      showToast(t.studio.deletedLookToast);
    } else if (pendingConfirm.kind === 'clear-canvas') {
      setCanvasItems([]);
      setSaved(false);
      setCalendarSaved(false);
      showToast(t.studio.clearCanvas);
    } else if (pendingConfirm.kind === 'remove-slot') {
      setCanvasItems((prev) => prev.filter((item) => item.slot !== pendingConfirm.slot));
      setSaved(false);
      setCalendarSaved(false);
    }
    setPendingConfirm(null);
  };

  const canUseAiComplete = useMemo(() => canCompleteLookWithAi(canvasItems), [canvasItems]);

  const handleAiComplete = async () => {
    if (aiLoading || !canUseAiComplete) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const compactCatalog = wardrobeCatalog.map((item) => ({
        ...item,
        image: item.image.startsWith('data:') ? 'data:local' : item.image,
      }));
      const compactCanvas = canvasItems.map((item) => ({
        ...item,
        image: item.image.startsWith('data:') ? 'data:local' : item.image,
      }));

      const res = await fetch('/api/complete-look', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          occasion: OCCASIONS[occasionIdx],
          title: title.trim(),
          currentItems: compactCanvas,
          catalogItems: compactCatalog,
        }),
      });

      const payload: unknown = await res.json().catch(() => null);
      const errorMessage =
        payload &&
        typeof payload === 'object' &&
        'error' in payload &&
        payload.error &&
        typeof payload.error === 'object' &&
        'message' in payload.error &&
        typeof payload.error.message === 'string'
          ? payload.error.message
          : null;

      if (!res.ok || !payload || typeof payload !== 'object' || errorMessage) {
        throw new Error(errorMessage || t.studio.aiErrorFallback);
      }

      const hydrated = sanitizeAiLookCompletionResponse(payload, wardrobeCatalog, canvasItems);
      setAiResult(hydrated);
      window.requestAnimationFrame(() => {
        aiPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch (err) {
      setAiError(err instanceof Error && err.message ? err.message : t.studio.aiErrorFallback);
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyOwnedSuggestion = (suggestion: AiOwnedLookSuggestion) => {
    setCanvasItems((prev) => mergeOwnedSuggestionIntoCanvas(prev, suggestion));
    setSaved(false);
    setCalendarSaved(false);
    showToast(`${suggestion.name}`);
  };

  const handleApplyAllOwnedSuggestions = () => {
    if (!aiResult || aiResult.ownedSuggestions.length === 0) return;
    setCanvasItems((prev) => mergeAllOwnedSuggestionsIntoCanvas(prev, aiResult.ownedSuggestions));
    setSaved(false);
    setCalendarSaved(false);
    showToast(`${t.studio.aiApplyAll}`);
  };

  const topGarment = canvasItems.find((i) => i.slot === 'top');
  const coatGarment = canvasItems.find((i) => i.slot === 'coat');
  const bottomGarment = canvasItems.find((i) => i.slot === 'bottom');
  const shoesGarment = canvasItems.find((i) => i.slot === 'shoes');
  const accessoryGarment = canvasItems.find((i) => i.slot === 'accessory');

  return (
    <div className="flex flex-col w-full gap-space-md pb-space-md">
      {/* Studio Mode Toggle: Create Look | Saved Looks */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low">
        <button
          type="button"
          aria-pressed={viewMode === 'create'}
          onClick={() => setViewMode('create')}
          className={`py-2 rounded-full font-label-md text-label-md cursor-pointer ${
            viewMode === 'create'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {t.studio.tabCreate}
        </button>
        <button
          type="button"
          aria-pressed={viewMode === 'saved'}
          onClick={() => setViewMode('saved')}
          className={`py-2 rounded-full font-label-md text-label-md cursor-pointer ${
            viewMode === 'saved'
              ? 'bg-primary text-on-primary shadow-sm'
              : 'bg-transparent text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {t.studio.tabSavedLooks(savedLooks.length)}
        </button>
      </div>

      {viewMode === 'saved' ? (
        <section className="flex flex-col gap-space-md w-full" data-testid="studio-saved-looks-panel">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <h2 className="font-headline-sm text-headline-sm text-on-surface truncate">
                {t.studio.savedLooksTitle}
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                {t.studio.savedLooksSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartNewLook}
              className="px-3 py-1.5 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm shrink-0 shadow-sm active:scale-95 transition-transform cursor-pointer"
            >
              {t.studio.newLookBtn}
            </button>
          </div>

          {savedLooks.length === 0 ? (
            <div
              data-testid="saved-looks-empty"
              className="rounded-2xl bg-surface-container-lowest p-space-lg text-center shadow-sm flex flex-col items-center gap-3"
            >
              <span className="w-12 h-12 rounded-2xl bg-secondary-fixed/60 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">style</span>
              </span>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-xs">
                {t.studio.noSavedLooks}
              </p>
              <button
                type="button"
                onClick={handleStartNewLook}
                className="px-4 h-10 rounded-xl bg-primary text-on-primary font-label-md text-label-md cursor-pointer"
              >
                {t.studio.newLookBtn}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3" data-testid="saved-looks-list">
              {savedLooks.map((look) => {
                const items = Array.isArray(look.items) ? look.items : [];
                return (
                  <article
                    key={look.id}
                    className="rounded-2xl bg-surface-container-lowest p-3.5 shadow-sm flex items-center justify-between gap-3 border border-outline-variant/25"
                  >
                    <button
                      type="button"
                      onClick={() => handleEditSavedLook(look)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                    >
                      <div className="w-16 h-16 rounded-xl bg-surface-container-low overflow-hidden shrink-0 grid grid-cols-2 gap-0.5 p-0.5">
                        {items.length > 0 ? (
                          items.slice(0, 4).map((piece) => (
                            <img
                              key={piece.id}
                              src={piece.image}
                              alt={piece.alt}
                              className="w-full h-full object-cover rounded-[4px]"
                            />
                          ))
                        ) : (
                          <div className="col-span-2 row-span-2 flex items-center justify-center text-secondary">
                            <span className="material-symbols-outlined text-[22px]">style</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col min-w-0 gap-0.5">
                        <span className="font-title-md text-title-md text-on-surface truncate group-hover:text-secondary transition-colors">
                          {look.title}
                        </span>
                        <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                          {look.occasion} · {t.studio.piecesCount(items.length)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-secondary font-label-sm">
                          <span className="material-symbols-outlined text-[13px]">palette</span>
                          <span>{look.harmonyScore}%</span>
                        </span>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`${t.studio.clickToEditLook}: ${look.title}`}
                        onClick={() => handleEditSavedLook(look)}
                        className="w-9 h-9 rounded-xl bg-surface-container-low text-on-surface hover:bg-secondary-fixed hover:text-secondary flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">edit</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.studio.deleteLookBtn}: ${look.title}`}
                        onClick={() => handleDeleteSavedLook(look)}
                        className="w-9 h-9 rounded-xl bg-error-container/50 text-on-error-container hover:bg-error-container flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {toastMsg && (
            <div
              role="status"
              className="self-center px-3 py-1.5 rounded-full bg-inverse-surface text-inverse-on-surface font-label-sm text-label-sm shadow-md"
            >
              {toastMsg}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Header Bar */}
          <div className="flex flex-col gap-space-sm pt-space-xs">
            {editingLookId && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-secondary-fixed/50 text-secondary">
                <span className="font-label-sm text-label-sm flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">edit</span>
                  <span>{t.studio.editingBadge}</span>
                </span>
                <button
                  type="button"
                  onClick={handleStartNewLook}
                  className="font-label-sm text-label-sm underline cursor-pointer"
                >
                  {t.studio.newLookBtn}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 min-w-0 flex-1 bg-surface-container-lowest rounded-xl px-2.5 h-11 shadow-sm border border-outline-variant/30">
                <input
                  ref={titleInputRef}
                  aria-label="Título del look"
                  type="text"
                  value={title}
                  placeholder={t.studio.lookTitlePlaceholder}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setSaved(false);
                  }}
                  className="font-title-md text-title-md text-on-surface placeholder:text-on-surface-variant/65 bg-transparent outline-none w-full truncate"
                />
                <button
                  type="button"
                  aria-label="Editar título"
                  onClick={() => titleInputRef.current?.focus()}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                    edit
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSaveLook}
                className={`h-11 px-3.5 rounded-xl font-label-lg text-[13px] leading-5 flex items-center gap-1.5 shrink-0 shadow-sm active:scale-95 transition-all cursor-pointer ${
                  saved
                    ? 'bg-on-tertiary-container text-on-tertiary'
                    : 'bg-primary text-on-primary'
                }`}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                  {saved ? 'check' : 'bookmark'}
                </span>
                <span>
                  {editingLookId
                    ? t.studio.updateLookBtn
                    : saved
                      ? t.studio.saved
                      : t.studio.saveLook}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setOccasionIdx((prev) => (prev + 1) % OCCASIONS.length)}
                className="inline-flex items-center gap-space-xs px-space-md py-1.5 rounded-full bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-on-tertiary-container" />
                <span>{OCCASIONS[occasionIdx]}</span>
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[16px] text-on-surface-variant"
                >
                  expand_more
                </span>
              </button>

              <span
                data-testid="studio-selected-count"
                className="font-body-sm text-body-sm text-on-surface-variant"
              >
                {t.studio.selectedPieces(canvasItems.length)}
              </span>
            </div>
          </div>

          {/* Color Harmony Bar */}
          <div className="bg-surface-container-lowest rounded-xl p-3.5 shadow-sm flex flex-col gap-space-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined material-symbol-filled text-[17px] text-on-tertiary-container shrink-0"
                >
                  palette
                </span>
                <span className="font-label-lg text-[13px] leading-5 text-on-surface whitespace-nowrap">
                  {t.studio.colorHarmony}: {harmony.score}%
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed/40 text-on-tertiary-fixed-variant font-label-sm text-[10px] leading-4 whitespace-nowrap shrink-0">
                {harmony.label}
              </span>
            </div>

            <div className="relative w-full h-2.5 rounded-full bg-gradient-to-r from-secondary via-tertiary-fixed-dim to-on-tertiary-container">
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-surface-container-lowest shadow-md flex items-center justify-center transition-all duration-300"
                style={{ left: `${harmony.score}%` }}
              >
                <span className="w-2 h-2 rounded-full bg-on-tertiary-container" />
              </div>
            </div>
          </div>

          {/* Main Interactive Canvas (Flat-Lay Styling Board) */}
          <div
            data-testid="studio-canvas"
            className="relative w-full h-[380px] rounded-xl bg-surface-container-low shadow-sm overflow-hidden p-space-md"
          >
            <div className="absolute inset-0 opacity-30 pointer-events-none editorial-dots" />

            {/* Floating Canvas Helper */}
            <div className="relative z-30 flex items-center justify-between gap-1 mb-space-xs">
              <span className="px-2 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-sm font-label-sm text-[11px] text-on-surface-variant shadow-sm whitespace-nowrap shrink-0">
                Flat-Lay
              </span>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={calendarSaved ? () => onNavigate('calendario') : handleSaveToCalendar}
                  className={`px-2 py-1 rounded-full backdrop-blur-sm flex items-center gap-1 font-label-sm text-[11px] shadow-sm active:scale-95 transition-transform whitespace-nowrap cursor-pointer ${
                    calendarSaved
                      ? 'bg-on-tertiary-container text-on-tertiary'
                      : 'bg-surface-container-lowest/95 text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">calendar_add_on</span>
                  <span>{calendarSaved ? t.studio.viewCalendar : t.headers.calendar}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('probador-ia')}
                  className="px-2 py-1 rounded-full bg-surface-container-lowest/95 backdrop-blur-sm flex items-center gap-1 text-secondary font-label-sm text-[11px] shadow-sm active:scale-95 transition-transform whitespace-nowrap cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">accessibility_new</span>
                  <span>{t.studio.openTryOn}</span>
                </button>
                <button
                  type="button"
                  aria-label={t.studio.clearCanvas}
                  onClick={handleClearCanvas}
                  className="w-7 h-7 rounded-full bg-surface-container-lowest/90 backdrop-blur-sm flex items-center justify-center text-on-surface-variant shadow-sm active:scale-95 transition-transform shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">delete_sweep</span>
                </button>
              </div>
            </div>

            {canvasItems.length === 0 && (
              <div
                data-testid="studio-canvas-empty"
                className="absolute inset-x-6 top-16 bottom-6 flex flex-col items-center justify-center text-center gap-2 pointer-events-none"
              >
                <span className="w-12 h-12 rounded-2xl bg-surface-container-lowest/90 text-secondary flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-[24px]">auto_awesome</span>
                </span>
                <p className="font-title-md text-title-md text-on-surface">
                  {t.studio.emptyCanvasTitle}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant max-w-[260px]">
                  {t.studio.emptyCanvasDesc}
                </p>
              </div>
            )}

            {/* 1. Top Garment */}
            {topGarment && (
              <div className="absolute top-10 right-6 w-40 h-44 z-10">
                <button
                  type="button"
                  onClick={() => showToast(`Seleccionado: ${topGarment.name}`)}
                  className="w-full h-full rounded-xl bg-surface-container-lowest/80 backdrop-blur-sm p-1.5 shadow-md transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <img
                    alt={topGarment.alt}
                    src={topGarment.image}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <span className="absolute bottom-2 left-2 right-2 truncate px-2 py-0.5 rounded-full bg-surface-container-lowest/95 font-label-sm text-label-sm text-on-surface shadow-sm">
                    {topGarment.badge}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${topGarment.name}`}
                  onClick={() => handleRemoveCanvasSlot('top', topGarment.name)}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            )}

            {/* 2. Coat Garment */}
            {coatGarment && (
              <div className="absolute top-14 left-4 w-44 h-56 z-20">
                <button
                  type="button"
                  onClick={() => showToast(`Seleccionado: ${coatGarment.name}`)}
                  className="w-full h-full rounded-xl bg-surface-container-lowest/85 backdrop-blur-sm p-1.5 shadow-lg transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <img
                    alt={coatGarment.alt}
                    src={coatGarment.image}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <span className="absolute bottom-2 left-2 right-2 truncate px-2 py-0.5 rounded-full bg-surface-container-lowest/95 font-label-sm text-label-sm text-on-surface shadow-sm">
                    {coatGarment.badge}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${coatGarment.name}`}
                  onClick={() => handleRemoveCanvasSlot('coat', coatGarment.name)}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            )}

            {/* 3. Bottom Garment */}
            {bottomGarment && (
              <div className="absolute bottom-12 right-5 w-40 h-44 z-[15]">
                <button
                  type="button"
                  onClick={() => showToast(`Seleccionado: ${bottomGarment.name}`)}
                  className="w-full h-full rounded-xl bg-surface-container-lowest/85 backdrop-blur-sm p-1.5 shadow-md transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <img
                    alt={bottomGarment.alt}
                    src={bottomGarment.image}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <span className="absolute bottom-2 left-2 right-2 truncate px-2 py-0.5 rounded-full bg-surface-container-lowest/95 font-label-sm text-label-sm text-on-surface shadow-sm">
                    {bottomGarment.badge}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${bottomGarment.name}`}
                  onClick={() => handleRemoveCanvasSlot('bottom', bottomGarment.name)}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            )}

            {/* 4. Shoes Garment */}
            {shoesGarment && (
              <div className="absolute bottom-3 left-10 w-36 h-24 z-30">
                <button
                  type="button"
                  onClick={() => showToast(`Seleccionado: ${shoesGarment.name}`)}
                  className="w-full h-full rounded-xl bg-surface-container-lowest/90 backdrop-blur-sm p-1.5 shadow-lg transition-all duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <img
                    alt={shoesGarment.alt}
                    src={shoesGarment.image}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <span className="absolute bottom-1.5 left-1.5 right-1.5 truncate px-2 py-0.5 rounded-full bg-surface-container-lowest/95 font-label-sm text-label-sm text-on-surface shadow-sm">
                    {shoesGarment.badge}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${shoesGarment.name}`}
                  onClick={() => handleRemoveCanvasSlot('shoes', shoesGarment.name)}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            )}

            {/* 5. Accessory Slot */}
            {accessoryGarment && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 z-[35]">
                <button
                  type="button"
                  onClick={() => showToast(`Seleccionado: ${accessoryGarment.name}`)}
                  className="w-full h-full rounded-xl bg-surface-container-lowest/95 backdrop-blur-sm p-1 shadow-xl ring-2 ring-secondary/40 transition-all duration-200 hover:scale-[1.05] active:scale-95 cursor-pointer"
                >
                  <img
                    alt={accessoryGarment.alt}
                    src={accessoryGarment.image}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <span className="absolute bottom-1 left-1 right-1 truncate px-1.5 py-0.5 rounded-full bg-surface-container-lowest/95 font-label-sm text-[10px] text-on-surface shadow-sm text-center">
                    {accessoryGarment.name}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${accessoryGarment.name}`}
                  onClick={() => handleRemoveCanvasSlot('accessory', accessoryGarment.name)}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shadow cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            )}

            {/* Selected Garment Toast */}
            {toastMsg && (
              <div
                role="status"
                className="absolute bottom-3 right-3 z-40 px-3 py-1.5 rounded-full bg-inverse-surface text-inverse-on-surface font-label-sm text-label-sm shadow-md"
              >
                {toastMsg}
              </div>
            )}
          </div>

          {/* Floating AI Action Button */}
          <div className="flex flex-col gap-3 -mt-2 z-20">
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="studio-ai-complete-btn"
                aria-busy={aiLoading}
                disabled={aiLoading || !canUseAiComplete}
                onClick={handleAiComplete}
                className="w-full h-12 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-space-sm shadow-md active:scale-[0.98] transition-all disabled:opacity-45 disabled:cursor-not-allowed disabled:active:scale-100 cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    aiLoading ? 'animate-spin' : ''
                  }`}
                >
                  {aiLoading ? 'progress_activity' : 'auto_fix_high'}
                </span>
                <span>{aiLoading ? t.studio.aiCompleting : t.studio.aiComplete}</span>
              </button>
              {!canUseAiComplete && (
                <p
                  data-testid="studio-ai-complete-hint"
                  className="font-body-sm text-[11px] text-on-surface-variant text-center px-2"
                >
                  {t.studio.aiCompleteRequiresSelectionHint}
                </p>
              )}
            </div>

            {(aiError || aiResult) && (
              <section
                ref={aiPanelRef}
                data-testid="studio-ai-panel"
                className="rounded-2xl bg-surface-container-lowest p-4 shadow-md border border-secondary/20 flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-secondary-fixed text-secondary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-title-sm text-title-sm text-on-surface">
                        {t.studio.aiPanelTitle}
                      </h3>
                      {aiResult?.summary && (
                        <p className="font-body-sm text-body-sm text-on-surface-variant">
                          {aiResult.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={t.studio.aiRefresh}
                      onClick={handleAiComplete}
                      disabled={aiLoading}
                      className="w-8 h-8 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-secondary flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">refresh</span>
                    </button>
                    <button
                      type="button"
                      aria-label={t.studio.aiClose}
                      onClick={() => {
                        setAiResult(null);
                        setAiError(null);
                      }}
                      className="w-8 h-8 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">close</span>
                    </button>
                  </div>
                </div>

                {aiError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-error-container/50 text-on-error-container p-3 flex items-center justify-between gap-2"
                  >
                    <span className="font-body-sm text-body-sm">{aiError}</span>
                    <button
                      type="button"
                      onClick={handleAiComplete}
                      className="px-3 py-1 rounded-lg bg-error text-on-error font-label-sm text-label-sm shrink-0 cursor-pointer"
                    >
                      {t.studio.aiRetry}
                    </button>
                  </div>
                )}

                {aiResult && (
                  <>
                    {/* Owned garments & accessories */}
                    <div className="flex flex-col gap-2" data-testid="ai-owned-suggestions">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label-md text-label-md text-on-surface">
                          {t.studio.aiOwnedTitle}
                        </span>
                        {aiResult.ownedSuggestions.length > 1 && (
                          <button
                            type="button"
                            onClick={handleApplyAllOwnedSuggestions}
                            className="px-2.5 py-1 rounded-lg bg-secondary-fixed text-secondary font-label-sm text-label-sm hover:opacity-90 cursor-pointer"
                          >
                            {t.studio.aiApplyAll}
                          </button>
                        )}
                      </div>

                      {aiResult.ownedSuggestions.length === 0 ? (
                        <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-low rounded-xl p-3">
                          {t.studio.aiOwnedEmpty}
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {aiResult.ownedSuggestions.map((item) => {
                            const isApplied = canvasItems.some(
                              (c) =>
                                c.slot === item.slot &&
                                c.name.trim().toLowerCase() === item.name.trim().toLowerCase()
                            );
                            return (
                              <div
                                key={item.catalogId}
                                className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-2"
                              >
                                <div className="flex items-center gap-2.5">
                                  <img
                                    src={item.image}
                                    alt={item.alt}
                                    className="w-12 h-12 rounded-lg object-cover bg-surface-container-lowest shrink-0"
                                  />
                                  <div className="flex flex-col min-w-0 flex-1 gap-0.5">
                                    <span className="font-label-md text-label-md text-on-surface leading-snug">
                                      {item.name}
                                    </span>
                                    <span className="font-label-sm text-[11px] text-secondary">
                                      {item.badge}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleApplyOwnedSuggestion(item)}
                                    className={`px-2.5 py-1.5 rounded-lg font-label-sm text-[11px] shrink-0 flex items-center gap-1 cursor-pointer ${
                                      isApplied
                                        ? 'bg-on-tertiary-container text-on-tertiary'
                                        : 'bg-primary text-on-primary'
                                    }`}
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      {isApplied ? 'check' : 'add'}
                                    </span>
                                    <span>{isApplied ? t.studio.aiAppliedOne : t.studio.aiApplyOne}</span>
                                  </button>
                                </div>
                                <p className="font-body-sm text-[12px] leading-4 text-on-surface-variant">
                                  {item.reason}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Shopping recommendations: Style, Type, Color */}
                    {aiResult.shoppingSuggestions.length > 0 && (
                      <div className="flex flex-col gap-2" data-testid="ai-shopping-suggestions">
                        <span className="font-label-md text-label-md text-on-surface">
                          {t.studio.aiShoppingTitle}
                        </span>
                        <div className="flex flex-col gap-2">
                          {aiResult.shoppingSuggestions.map((buy) => (
                            <div
                              key={buy.id}
                              className="rounded-xl bg-surface-container-low p-3 flex flex-col gap-2 border border-outline-variant/25"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <span className="font-title-sm text-title-sm text-on-surface">
                                  {buy.type}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-label-sm text-[11px] text-on-surface shrink-0">
                                  <span
                                    aria-hidden="true"
                                    className="w-2.5 h-2.5 rounded-full border border-outline-variant/50 shrink-0"
                                    style={{ backgroundColor: getSwatchColorHex(buy.color) }}
                                  />
                                  <span>{buy.color}</span>
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] leading-4 bg-surface-container-lowest rounded-lg px-3 py-2">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-on-surface-variant">{t.studio.aiLabelType}:</span>
                                  <span className="font-label-sm text-on-surface">{buy.type}</span>
                                </div>
                                <div className="flex items-baseline gap-1">
                                  <span className="text-on-surface-variant">{t.studio.aiLabelStyle}:</span>
                                  <span className="font-label-sm text-on-surface">{buy.style}</span>
                                </div>
                                <div className="flex items-baseline gap-1">
                                  <span className="text-on-surface-variant">{t.studio.aiLabelColor}:</span>
                                  <span className="font-label-sm text-on-surface">{buy.color}</span>
                                </div>
                              </div>
                              <p className="font-body-sm text-[12px] leading-4 text-on-surface-variant">
                                {buy.reason}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>

          {/* Bottom Dock: Tabbed Drawer */}
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-md flex flex-col gap-space-md">
            <div
              data-testid="studio-category-tabs"
              className="flex flex-wrap items-center gap-1.5"
            >
              {DRAWER_TABS.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setActiveTab(tab);
                      showToast(`Categoría: ${tab}`);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label-md text-[12px] leading-4 shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {drawerItems.length === 0 ? (
              <div
                data-testid="studio-drawer-empty"
                className="rounded-xl bg-surface-container-low p-4 flex flex-col items-center text-center gap-2"
              >
                <span className="material-symbols-outlined text-[22px] text-on-surface-variant">
                  checkroom
                </span>
                <p className="font-body-sm text-body-sm text-on-surface-variant max-w-xs">
                  {garments.length === 0
                    ? t.studio.emptyDrawerWardrobe
                    : t.studio.emptyDrawerCategory}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('nuevo-registro')}
                  className="px-3.5 h-9 rounded-xl bg-primary text-on-primary font-label-sm text-label-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">add_a_photo</span>
                  <span>{t.studio.addGarmentBtn}</span>
                </button>
              </div>
            ) : (
              <div
                data-testid="studio-drawer-items"
                className="flex items-center gap-space-sm overflow-x-auto no-scrollbar"
              >
                {drawerItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`studio-drawer-item-${item.id}`}
                    onClick={() => handleSwapFromDrawer(item)}
                    className="w-20 shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-xl bg-surface-container-low hover:bg-surface-container active:scale-95 transition-all cursor-pointer"
                  >
                    <img
                      alt={item.alt}
                      src={item.image}
                      className="w-16 h-16 object-cover rounded-lg"
                    />
                    <span className="font-label-sm text-label-sm text-on-surface truncate w-full text-center">
                      {item.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
      <ConfirmActionDialog
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'update-look'
            ? t.confirm.updateLookTitle
            : pendingConfirm?.kind === 'delete-look'
              ? t.confirm.deleteLookTitle
              : pendingConfirm?.kind === 'clear-canvas'
                ? t.confirm.clearCanvasTitle
                : pendingConfirm?.kind === 'remove-slot'
                  ? t.confirm.removeCanvasItemTitle
                  : ''
        }
        message={
          pendingConfirm?.kind === 'update-look'
            ? t.confirm.updateLookMsg(pendingConfirm.look.title)
            : pendingConfirm?.kind === 'delete-look'
              ? t.confirm.deleteLookMsg(pendingConfirm.look.title)
              : pendingConfirm?.kind === 'clear-canvas'
                ? t.confirm.clearCanvasMsg
                : pendingConfirm?.kind === 'remove-slot'
                  ? t.confirm.removeCanvasItemMsg(pendingConfirm.name)
                  : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'update-look' ? t.confirm.saveBtn : t.confirm.deleteBtn
        }
        cancelLabel={t.confirm.cancelBtn}
        variant={pendingConfirm?.kind === 'update-look' ? 'primary' : 'danger'}
        onConfirm={executePendingConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
