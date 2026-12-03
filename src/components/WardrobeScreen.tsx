import React, { useMemo, useRef, useState } from 'react';
import { BASE_LOCATION_OFFSETS } from '../data/seedData';
import type {
  Garment,
  GarmentCategory,
  GarmentColor,
  GarmentLocation,
  GarmentOutcome,
  GarmentSeason,
  HomeZone,
  HomeZoneKind,
  LanguageCode,
  ScreenId,
  SeasonStatusFilter,
} from '../types/wardrobe';
import { TRANSLATIONS } from '../utils/i18n';
import { compressImageForFirestore } from '../utils/imageCompression';
import {
  applyGarmentUpdates,
  classifyGarmentAvailability,
  computeLocationCounts,
  computeSeasonCounts,
  filterGarments,
  formatCpw,
  formatGarmentSeasonLabel,
  getSeasonalPeriodLabel,
  isGarmentOutOfSeason,
  resolveSubLocationAfterMove,
} from '../utils/wardrobeLogic';
import { FabricSelectInput } from './FabricSelectInput';
import { ConfirmActionDialog } from './ConfirmActionDialog';

type PendingWardrobeConfirm =
  | { kind: 'save-garment'; updated: Garment }
  | {
      kind: 'move-garment';
      garmentId: string;
      garmentName: string;
      targetSpace: GarmentLocation;
      createVirtualSpace?: boolean;
    }
  | {
      kind: 'dispose-garment';
      garment: Garment;
      outcome: GarmentOutcome;
      recovered: number;
    }
  | {
      kind: 'save-space';
      zoneId: string;
      oldName: string;
      updates: {
        name: string;
        roomLabel?: string;
        kind: HomeZoneKind;
        isVirtual: boolean;
      };
    }
  | { kind: 'delete-space'; zone: HomeZone };

interface WardrobeScreenProps {
  language: LanguageCode;
  garments: Garment[];
  homeZones: HomeZone[];
  onAddHomeZone: (name: string, options?: { roomLabel?: string; kind?: HomeZoneKind; isVirtual?: boolean }) => void;
  onUpdateHomeZone: (zoneId: string, updates: Partial<HomeZone>) => void;
  onDeleteHomeZone: (zoneId: string) => void;
  onMoveGarmentLocation: (garmentId: string, newLocation: GarmentLocation) => void;
  onUpdateGarment: (updatedGarment: Garment) => void;
  onDisposeGarment: (
    garmentId: string,
    outcome: GarmentOutcome,
    recoveredAmount: number
  ) => void;
  onNavigate: (screen: ScreenId) => void;
}

const CATEGORIES = [
  'Todo',
  'Tops',
  'Inferiores',
  'Vestidos',
  'Abrigos',
  'Calzado',
  'Accesorios',
] as const;

const EDITABLE_CATEGORIES: GarmentCategory[] = [
  'Tops',
  'Inferiores',
  'Vestidos',
  'Abrigos',
  'Calzado',
  'Accesorios',
];

const COLOR_DOTS: Array<{ color: GarmentColor; label: string; bgClass: string }> = [
  { color: 'Negro', label: 'Negro', bgClass: 'bg-primary' },
  { color: 'Beige', label: 'Beige', bgClass: 'bg-surface-dim' },
  { color: 'Azul', label: 'Azul', bgClass: 'bg-secondary' },
  { color: 'Verde', label: 'Verde', bgClass: 'bg-on-tertiary-container' },
  { color: 'Blanco', label: 'Blanco', bgClass: 'bg-white border border-outline-variant' },
  { color: 'Marrón', label: 'Marrón', bgClass: 'bg-amber-800' },
];

const ALL_SEASONS: GarmentSeason[] = [
  'Primavera/Verano',
  'Otoño/Invierno',
  'Todo el año',
];

function getZoneIcon(zone: HomeZone): string {
  if (/lavander[ií]a|laundry|biancheria/i.test(zone.name)) return 'local_laundry_service';
  if (/tintorer[ií]a|tintoria|dry/i.test(zone.name)) return 'dry_cleaning';
  if (/prestado|prestato|lent/i.test(zone.name)) return 'handshake';
  if (zone.kind === 'almacenaje' || /caja|trastero|almac[eé]n|storage/i.test(zone.name)) {
    return 'inventory_2';
  }
  if (zone.isVirtual || zone.kind === 'habitacion') return 'meeting_room';
  return 'checkroom';
}

export function WardrobeScreen({
  language,
  garments,
  homeZones,
  onAddHomeZone,
  onUpdateHomeZone,
  onDeleteHomeZone,
  onMoveGarmentLocation,
  onUpdateGarment,
  onDisposeGarment,
  onNavigate,
}: WardrobeScreenProps) {
  const t = TRANSLATIONS[language];
  const [query, setQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('Todo');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todo');
  const [selectedColor, setSelectedColor] = useState<GarmentColor | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<GarmentSeason | null>(null);
  const [selectedSeasonStatus, setSelectedSeasonStatus] = useState<SeasonStatusFilter | null>(null);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [newSpaceRoom, setNewSpaceRoom] = useState('');
  const [newSpaceIsVirtual, setNewSpaceIsVirtual] = useState(true);
  const [editingZone, setEditingZone] = useState<HomeZone | null>(null);
  const [editSpaceName, setEditSpaceName] = useState('');
  const [editSpaceRoom, setEditSpaceRoom] = useState('');
  const [editSpaceKind, setEditSpaceKind] = useState<HomeZoneKind>('armario');
  const [editSpaceIsVirtual, setEditSpaceIsVirtual] = useState(false);
  const [activeGarment, setActiveGarment] = useState<Garment | null>(null);
  const [modalQuickSpaceName, setModalQuickSpaceName] = useState('');
  const [showModalQuickSpace, setShowModalQuickSpace] = useState(false);
  const [pendingOutcome, setPendingOutcome] = useState<GarmentOutcome | null>(null);
  const [salePriceInput, setSalePriceInput] = useState<string>('');

  // Full Garment Attribute Edit State
  const [isEditingGarment, setIsEditingGarment] = useState(false);
  const [editSavedNotice, setEditSavedNotice] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editFabric, setEditFabric] = useState('');
  const [editCategory, setEditCategory] = useState<GarmentCategory>('Tops');
  const [editColor, setEditColor] = useState<GarmentColor>('Negro');
  const [editSeason, setEditSeason] = useState<GarmentSeason>('Todo el año');
  const [editLocation, setEditLocation] = useState<GarmentLocation>('Armario Principal');
  const [editSubLocation, setEditSubLocation] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editImage, setEditImage] = useState('');
  const editPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingWardrobeConfirm | null>(null);

  const liveActiveGarment = useMemo(
    () =>
      activeGarment
        ? garments.find((g) => g.id === activeGarment.id) ?? activeGarment
        : null,
    [activeGarment, garments]
  );

  const counts = useMemo(
    () => computeLocationCounts(garments, BASE_LOCATION_OFFSETS, homeZones),
    [garments, homeZones]
  );

  const seasonCounts = useMemo(() => computeSeasonCounts(garments), [garments]);
  const currentPeriodLabel = useMemo(
    () => getSeasonalPeriodLabel(new Date(), language),
    [language]
  );

  const filteredGarments = useMemo(
    () =>
      filterGarments(garments, {
        query,
        location: selectedLocation,
        category: selectedCategory,
        color: selectedColor,
        season: selectedSeason,
        seasonStatus: selectedSeasonStatus,
      }),
    [
      garments,
      query,
      selectedLocation,
      selectedCategory,
      selectedColor,
      selectedSeason,
      selectedSeasonStatus,
    ]
  );

  const resetFilters = () => {
    setQuery('');
    setSelectedLocation('Todo');
    setSelectedCategory('Todo');
    setSelectedColor(null);
    setSelectedSeason(null);
    setSelectedSeasonStatus(null);
  };

  const handleCreateSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newSpaceName.trim();
    if (!trimmedName) return;
    const trimmedRoom = newSpaceRoom.trim();
    onAddHomeZone(trimmedName, {
      roomLabel:
        trimmedRoom || (newSpaceIsVirtual ? 'Habitación / Espacio virtual' : 'Armario físico'),
      kind: newSpaceIsVirtual ? 'habitacion' : 'armario',
      isVirtual: newSpaceIsVirtual,
    });
    setSelectedLocation(trimmedName);
    setNewSpaceName('');
    setNewSpaceRoom('');
    setShowCreateSpace(false);
  };

  const openSpaceEditor = (zone: HomeZone) => {
    setEditingZone(zone);
    setEditSpaceName(zone.name);
    setEditSpaceRoom(zone.roomLabel ?? '');
    setEditSpaceKind(zone.kind ?? (zone.isVirtual ? 'habitacion' : 'armario'));
    setEditSpaceIsVirtual(Boolean(zone.isVirtual));
  };

  const handleSaveSpaceEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingZone) return;
    const cleanName = editSpaceName.trim();
    if (!cleanName) return;

    setPendingConfirm({
      kind: 'save-space',
      zoneId: editingZone.id,
      oldName: editingZone.name,
      updates: {
        name: cleanName,
        roomLabel: editSpaceRoom.trim() || undefined,
        kind: editSpaceKind,
        isVirtual: editSpaceIsVirtual,
      },
    });
  };

  const handleDeleteSpaceEdit = () => {
    if (!editingZone || homeZones.length <= 1) return;
    setPendingConfirm({
      kind: 'delete-space',
      zone: editingZone,
    });
  };

  const getLocationBadgeStyle = (loc: string) => {
    if (loc === 'Lavandería') {
      return {
        wrapper: 'bg-error-container/80',
        dot: 'bg-error',
        text: 'text-on-error-container',
      };
    }
    if (loc === 'Caja Temporada' || loc === 'Tintorería') {
      return {
        wrapper: 'bg-secondary-fixed/85',
        dot: 'bg-secondary',
        text: 'text-on-secondary-fixed-variant',
      };
    }
    return {
      wrapper: 'bg-tertiary-fixed/40',
      dot: 'bg-on-tertiary-container',
      text: 'text-on-tertiary-fixed-variant',
    };
  };

  const allSpaceEntries = useMemo<HomeZone[]>(() => {
    const entries: HomeZone[] = [...homeZones];
    const seen = new Set<string>(homeZones.map((z) => z.name.toLowerCase()));
    for (const g of garments) {
      if (!seen.has(g.location.toLowerCase())) {
        seen.add(g.location.toLowerCase());
        entries.push({
          id: `garment-loc-${g.location}`,
          name: g.location,
          roomLabel: 'Ubicación asignada',
          kind: 'armario',
          isVirtual: false,
        });
      }
    }
    return entries;
  }, [homeZones, garments]);

  const physicalSpaceEntries = useMemo(
    () => allSpaceEntries.filter((z) => !z.isVirtual),
    [allSpaceEntries]
  );

  const virtualSpaceEntries = useMemo(
    () => allSpaceEntries.filter((z) => z.isVirtual),
    [allSpaceEntries]
  );

  const handleQuickCreateAndMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGarment) return;
    const trimmed = modalQuickSpaceName.trim();
    if (!trimmed) return;
    setPendingConfirm({
      kind: 'move-garment',
      garmentId: activeGarment.id,
      garmentName: activeGarment.name,
      targetSpace: trimmed,
      createVirtualSpace: true,
    });
  };

  const openGarmentModal = (garment: Garment) => {
    setActiveGarment(garment);
    setIsEditingGarment(false);
    setEditSavedNotice(false);
    setPendingOutcome(null);
    setShowModalQuickSpace(false);
  };

  const startEditingGarment = (garment: Garment) => {
    setEditName(garment.name);
    setEditBrand(garment.brand);
    setEditFabric(garment.fabric);
    setEditCategory(garment.category);
    setEditColor(garment.color);
    setEditSeason(garment.season);
    setEditLocation(garment.location);
    setEditSubLocation(garment.subLocation ?? '');
    setEditPrice(String(garment.price));
    setEditImage(garment.image);
    setEditSavedNotice(false);
    setPendingOutcome(null);
    setIsEditingGarment(true);
  };

  const handleEditPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressImageForFirestore(reader.result, 560, 0.72);
        setEditImage(compressed || reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveGarmentEdits = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveActiveGarment) return;

    const parsedPrice = Number.parseFloat(editPrice.replace(',', '.'));

    const updated = applyGarmentUpdates(liveActiveGarment, {
      name: editName,
      brand: editBrand,
      fabric: editFabric,
      category: editCategory,
      color: editColor,
      season: editSeason,
      location: editLocation,
      subLocation: editSubLocation,
      price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : liveActiveGarment.price,
      image: editImage || liveActiveGarment.image,
    });

    setPendingConfirm({ kind: 'save-garment', updated });
  };

  const closeGarmentModal = () => {
    setActiveGarment(null);
    setShowModalQuickSpace(false);
    setPendingOutcome(null);
    setSalePriceInput('');
    setIsEditingGarment(false);
    setEditSavedNotice(false);
  };

  const handleConfirmDispose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGarment || !pendingOutcome) return;
    const parsed = Number.parseFloat(salePriceInput.replace(',', '.'));
    const recovered =
      pendingOutcome === 'sold' && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setPendingConfirm({
      kind: 'dispose-garment',
      garment: activeGarment,
      outcome: pendingOutcome,
      recovered,
    });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'save-garment') {
      onUpdateGarment(pendingConfirm.updated);
      setActiveGarment(pendingConfirm.updated);
      setIsEditingGarment(false);
      setEditSavedNotice(true);
    } else if (pendingConfirm.kind === 'move-garment') {
      if (pendingConfirm.createVirtualSpace) {
        onAddHomeZone(pendingConfirm.targetSpace, {
          roomLabel: 'Habitación / Espacio virtual',
          kind: 'habitacion',
          isVirtual: true,
        });
        setModalQuickSpaceName('');
        setShowModalQuickSpace(false);
      }
      onMoveGarmentLocation(pendingConfirm.garmentId, pendingConfirm.targetSpace);
      setActiveGarment((prev) =>
        prev && prev.id === pendingConfirm.garmentId
          ? {
              ...prev,
              location: pendingConfirm.targetSpace,
              subLocation: resolveSubLocationAfterMove(
                prev.location,
                prev.subLocation,
                pendingConfirm.targetSpace
              ),
            }
          : prev
      );
    } else if (pendingConfirm.kind === 'dispose-garment') {
      onDisposeGarment(
        pendingConfirm.garment.id,
        pendingConfirm.outcome,
        pendingConfirm.recovered
      );
      closeGarmentModal();
    } else if (pendingConfirm.kind === 'save-space') {
      onUpdateHomeZone(pendingConfirm.zoneId, pendingConfirm.updates);
      if (selectedLocation === pendingConfirm.oldName) {
        setSelectedLocation(pendingConfirm.updates.name);
      }
      setEditingZone(null);
    } else if (pendingConfirm.kind === 'delete-space') {
      onDeleteHomeZone(pendingConfirm.zone.id);
      if (selectedLocation === pendingConfirm.zone.name) {
        setSelectedLocation('Todo');
      }
      setEditingZone(null);
    }
    setPendingConfirm(null);
  };

  return (
    <div className="flex flex-col w-full gap-space-md pt-space-sm pb-space-lg">
      {/* Search + Tune Button */}
      <div className="flex items-center gap-gutter w-full">
        <div className="relative flex-1 flex items-center bg-surface-container-lowest rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] h-12 px-space-md min-w-0">
          <span className="material-symbols-outlined text-on-surface-variant text-[20px] mr-space-sm shrink-0">
            search
          </span>
          <input
            type="text"
            aria-label={t.wardrobe.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.wardrobe.searchPlaceholder}
            className="w-full bg-transparent font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setQuery('')}
              className="text-on-surface-variant hover:text-on-surface cursor-pointer ml-1"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>

        <button
          type="button"
          aria-label={t.wardrobe.advancedFilters}
          aria-expanded={showFiltersPanel}
          onClick={() => setShowFiltersPanel((prev) => !prev)}
          className={`w-12 h-12 rounded-xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer ${
            showFiltersPanel || selectedColor || selectedSeason || selectedSeasonStatus
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container-lowest text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">tune</span>
        </button>
      </div>

      {/* Spaces, Closets & Virtual Rooms Grid (Zero Right-Edge Clipping) */}
      <section aria-label={t.wardrobe.spacesTitle} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-label-md text-label-md uppercase tracking-wider text-on-surface-variant">
            {t.wardrobe.spacesTitle}
          </h2>
          <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
            {homeZones.length}
          </span>
        </div>

        <button
          type="button"
          data-testid="wardrobe-add-space-btn"
          aria-expanded={showCreateSpace}
          onClick={() => setShowCreateSpace((prev) => !prev)}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-secondary text-on-secondary font-label-lg text-[15px] font-semibold shadow-md hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
            {showCreateSpace ? 'close' : 'add_home_work'}
          </span>
          <span>{t.wardrobe.addSpace}</span>
        </button>

        {showCreateSpace && (
          <form
            onSubmit={handleCreateSpace}
            className="bg-surface-container-lowest rounded-2xl p-3 shadow-sm flex flex-col gap-2.5 outline outline-1 outline-outline-variant/40"
          >
            <input
              type="text"
              aria-label={t.wardrobe.spaceNamePlaceholder}
              value={newSpaceName}
              onChange={(e) => setNewSpaceName(e.target.value)}
              placeholder={t.wardrobe.spaceNamePlaceholder}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-1 focus:ring-secondary"
            />
            <input
              type="text"
              aria-label={t.wardrobe.spaceRoomPlaceholder}
              value={newSpaceRoom}
              onChange={(e) => setNewSpaceRoom(e.target.value)}
              placeholder={t.wardrobe.spaceRoomPlaceholder}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-1 focus:ring-secondary"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 font-label-sm text-label-sm text-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={newSpaceIsVirtual}
                  onChange={(e) => setNewSpaceIsVirtual(e.target.checked)}
                  className="w-4 h-4 accent-secondary rounded cursor-pointer"
                />
                <span>Habitación / Espacio virtual</span>
              </label>
              <button
                type="submit"
                className="px-3.5 h-9 rounded-xl bg-primary text-on-primary font-label-md text-label-md cursor-pointer shrink-0"
              >
                {t.wardrobe.createSpace}
              </button>
            </div>
          </form>
        )}

        <div
          className="grid grid-cols-2 gap-2 w-full"
          data-testid="wardrobe-spaces-grid"
        >
          {/* All Spaces Summary Tile */}
          <button
            type="button"
            aria-pressed={selectedLocation === 'Todo'}
            onClick={() => setSelectedLocation('Todo')}
            className={`col-span-2 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left transition-transform active:scale-[0.99] cursor-pointer ${
              selectedLocation === 'Todo'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container-lowest text-on-surface shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:bg-surface-container-low'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[18px] shrink-0">
                grid_view
              </span>
              <span className="font-label-lg text-label-lg truncate">
                {t.wardrobe.allSpaces}
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm tabular-nums shrink-0 ${
                selectedLocation === 'Todo'
                  ? 'bg-on-primary/20 text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant'
              }`}
            >
              {counts.total}
            </span>
          </button>

          {/* Every Physical Closet, Care Zone & Virtual Room */}
          {homeZones.map((zone) => {
            const isActive = selectedLocation === zone.name;
            const isLaundry = zone.name === 'Lavandería';
            const zoneCount = counts.byLocation[zone.name] ?? 0;
            const icon = getZoneIcon(zone);

            return (
              <div
                key={zone.id}
                className={`relative rounded-xl transition-transform active:scale-[0.99] min-w-0 ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-sm'
                    : isLaundry
                      ? 'bg-error-container/35 text-on-error-container hover:bg-error-container/50'
                      : zone.isVirtual
                        ? 'bg-secondary-fixed/35 text-on-surface hover:bg-secondary-fixed/55'
                        : 'bg-surface-container-lowest text-on-surface shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:bg-surface-container-low'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedLocation(zone.name)}
                  className="w-full h-full flex flex-col justify-between gap-1.5 p-3 text-left cursor-pointer min-w-0 rounded-xl"
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <span
                      className={`material-symbols-outlined text-[18px] shrink-0 ${
                        isActive
                          ? 'text-on-primary'
                          : isLaundry
                            ? 'text-error'
                            : zone.isVirtual
                              ? 'text-secondary'
                              : 'text-on-tertiary-container'
                      }`}
                    >
                      {icon}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {zone.isVirtual && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-none ${
                            isActive
                              ? 'bg-on-primary/20 text-on-primary'
                              : 'bg-secondary text-on-secondary'
                          }`}
                        >
                          {t.wardrobe.virtualRoomBadge}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm tabular-nums ${
                          isActive
                            ? 'bg-on-primary/20 text-on-primary'
                            : 'bg-surface-container-lowest/80 text-on-surface'
                        }`}
                      >
                        {zoneCount}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col min-w-0 pr-8">
                    <span
                      className={`font-label-lg text-label-lg leading-tight truncate ${
                        isActive ? 'text-on-primary' : ''
                      }`}
                    >
                      {zone.name}
                    </span>
                    <span
                      className={`font-body-sm text-[11px] leading-tight truncate ${
                        isActive ? 'text-on-primary/75' : 'text-on-surface-variant'
                      }`}
                    >
                      {zone.roomLabel || (zone.isVirtual ? 'Espacio virtual' : 'Espacio del hogar')}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={`${t.wardrobe.editSpaceBtn}: ${zone.name}`}
                  onClick={() => openSpaceEditor(zone)}
                  className={`absolute bottom-2 right-2 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-on-primary/15 text-on-primary hover:bg-on-primary/25'
                      : 'bg-surface-container-low/90 text-on-surface-variant hover:text-secondary hover:bg-secondary-fixed/70'
                  }`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                    edit
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Category, Color & Season Filters (Wrapped cleanly - zero horizontal clipping) */}
      <div className="flex flex-col gap-space-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-surface-container-high text-on-surface font-semibold'
                    : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {cat === 'Todo' ? t.wardrobe.all : cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {COLOR_DOTS.map((dot) => {
              const isSelected = selectedColor === dot.color;
              return (
                <button
                  key={dot.color}
                  type="button"
                  aria-label={dot.label}
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelectedColor((prev) => (prev === dot.color ? null : dot.color))
                  }
                  className={`w-5 h-5 rounded-full ${dot.bgClass} shadow-sm transition-transform active:scale-90 cursor-pointer ${
                    isSelected ? 'ring-2 ring-offset-2 ring-primary scale-110' : ''
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Dedicated Season Filter & Current-Period Fit Bar */}
        <section
          aria-label={t.wardrobe.seasonFilterTitle}
          data-testid="wardrobe-season-filter"
          className="rounded-xl bg-surface-container-lowest px-3 py-2.5 shadow-[0_1px_4px_rgba(0,0,0,0.04)] flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
              <span aria-hidden="true" className="material-symbols-outlined text-[15px] text-secondary">
                calendar_month
              </span>
              <span>{t.wardrobe.seasonFilterTitle}</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-[11px]">
              {currentPeriodLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              aria-pressed={selectedSeason === null && selectedSeasonStatus === null}
              onClick={() => {
                setSelectedSeason(null);
                setSelectedSeasonStatus(null);
              }}
              className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                selectedSeason === null && selectedSeasonStatus === null
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant'
              }`}
            >
              {t.wardrobe.seasonAll} ({seasonCounts.total})
            </button>

            <button
              type="button"
              aria-pressed={selectedSeasonStatus === 'in-season'}
              onClick={() => {
                setSelectedSeasonStatus((prev) => {
                  const next = prev === 'in-season' ? null : 'in-season';
                  if (next === 'in-season' && selectedSeason && isGarmentOutOfSeason(selectedSeason)) {
                    setSelectedSeason(null);
                  }
                  return next;
                });
              }}
              className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer inline-flex items-center gap-1 ${
                selectedSeasonStatus === 'in-season'
                  ? 'bg-on-tertiary-container text-white'
                  : 'bg-tertiary-fixed/40 text-on-tertiary-fixed-variant'
              }`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] leading-none">
                event_available
              </span>
              <span>
                {t.wardrobe.seasonInSeasonFilter} ({seasonCounts.inSeason})
              </span>
            </button>

            <button
              type="button"
              aria-pressed={selectedSeasonStatus === 'out-of-season'}
              onClick={() => {
                setSelectedSeasonStatus((prev) => {
                  const next = prev === 'out-of-season' ? null : 'out-of-season';
                  if (next === 'out-of-season' && selectedSeason && !isGarmentOutOfSeason(selectedSeason)) {
                    setSelectedSeason(null);
                  }
                  return next;
                });
              }}
              className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer inline-flex items-center gap-1 ${
                selectedSeasonStatus === 'out-of-season'
                  ? 'bg-amber-800 text-white'
                  : 'bg-amber-500/15 text-amber-900 ring-1 ring-amber-500/30'
              }`}
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] leading-none">
                event_busy
              </span>
              <span>
                {t.wardrobe.seasonOutOfSeasonFilter} ({seasonCounts.outOfSeason})
              </span>
            </button>

            {ALL_SEASONS.map((season) => {
              const isSelected = selectedSeason === season;
              return (
                <button
                  key={season}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedSeason((prev) => {
                      const next = prev === season ? null : season;
                      if (next) {
                        const out = isGarmentOutOfSeason(next);
                        if (
                          (out && selectedSeasonStatus === 'in-season') ||
                          (!out && selectedSeasonStatus === 'out-of-season')
                        ) {
                          setSelectedSeasonStatus(null);
                        }
                      }
                      return next;
                    });
                  }}
                  className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {formatGarmentSeasonLabel(season, language)} ({seasonCounts.bySeason[season]})
                </button>
              );
            })}
          </div>
        </section>

        {showFiltersPanel && (
          <div className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex items-center justify-between gap-2">
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Mostrando {filteredGarments.length} prendas
              {selectedLocation !== 'Todo' ? ` en ${selectedLocation}` : ''}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="font-label-sm text-label-sm text-secondary cursor-pointer hover:underline"
            >
              {t.wardrobe.resetFilters}
            </button>
          </div>
        )}
      </div>

      {/* 2-Column Garment Grid */}
      {filteredGarments.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg text-center flex flex-col items-center gap-3 shadow-sm">
          <span className="material-symbols-outlined text-[32px] text-on-surface-variant">
            checkroom
          </span>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {t.wardrobe.emptyState}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('nuevo-registro')}
              className="px-4 py-2 rounded-full bg-secondary text-on-secondary font-label-md text-label-md cursor-pointer"
            >
              + Añadir prenda aquí
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md cursor-pointer"
            >
              {t.wardrobe.resetFilters}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-gutter w-full" data-testid="garment-grid">
          {filteredGarments.map((item) => {
            const badge = getLocationBadgeStyle(item.location);
            const availability = classifyGarmentAvailability(item, homeZones);
            const isUnavailable = availability.kind !== 'ready';
            const outOfSeason = isGarmentOutOfSeason(item.season);
            const seasonLabel = formatGarmentSeasonLabel(item.season, language);
            const overlayPillLabel = (() => {
              const sub = item.subLocation?.trim();
              if (availability.kind === 'laundry') {
                return t.wardrobe.statusLaundry;
              }
              if (availability.kind === 'dryclean') {
                return t.wardrobe.statusDryclean;
              }
              if (availability.kind === 'lent') {
                return sub ? `${t.wardrobe.statusLent} · ${sub}` : t.wardrobe.statusLent;
              }
              if (availability.kind === 'storage') {
                if (sub) return sub;
                return outOfSeason
                  ? t.wardrobe.statusStorage
                  : t.wardrobe.statusInStorage;
              }
              return item.location;
            })();
            const overlayPillStyle =
              availability.kind === 'laundry'
                ? 'bg-error/80 text-on-error border border-white/25'
                : availability.kind === 'dryclean'
                  ? 'bg-amber-900/75 text-white border border-amber-200/35'
                  : availability.kind === 'lent'
                    ? 'bg-secondary/80 text-on-secondary border border-white/25'
                    : 'bg-primary/75 text-on-primary border border-white/25';

            return (
              <article
                key={item.id}
                data-availability={availability.kind}
                data-season={item.season}
                data-out-of-season={outOfSeason ? 'true' : 'false'}
                className={`flex flex-col rounded-xl overflow-hidden transition-transform active:scale-[0.98] ${
                  isUnavailable
                    ? 'bg-surface-container-low/85 shadow-[0_1px_4px_rgba(0,0,0,0.03)] ring-1 ring-outline-variant/45'
                    : outOfSeason
                      ? 'bg-surface-container-lowest shadow-[0_2px_8px_rgba(0,0,0,0.04)] ring-1 ring-amber-400/55'
                      : 'bg-surface-container-lowest shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openGarmentModal(item)}
                  className="flex flex-col text-left w-full h-full cursor-pointer"
                >
                  <div className="relative w-full aspect-[4/5] bg-surface-container-low/60 flex items-center justify-center p-space-sm overflow-hidden">
                    {item.image ? (
                      <img
                        alt={item.alt}
                        src={item.image}
                        className={`w-full h-full object-contain transition-all ${
                          isUnavailable ? 'opacity-55 grayscale-[30%]' : ''
                        }`}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={`material-symbols-outlined text-[36px] text-on-surface-variant ${
                          isUnavailable ? 'opacity-55' : ''
                        }`}
                      >
                        checkroom
                      </span>
                    )}

                    {isUnavailable ? (
                      <div
                        data-testid="garment-status-overlay"
                        className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full ${overlayPillStyle} backdrop-blur-md shadow-sm flex items-center gap-1.5 max-w-[88%]`}
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[14px] shrink-0"
                        >
                          {availability.icon}
                        </span>
                        <span className="font-label-sm text-[11px] leading-none truncate font-semibold">
                          {overlayPillLabel}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full ${badge.wrapper} backdrop-blur-sm flex items-center gap-1 max-w-[85%]`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dot}`} />
                        <span
                          className={`font-label-sm text-label-sm ${badge.text} truncate`}
                        >
                          {item.location}
                        </span>
                      </div>
                    )}

                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full bg-surface-container-lowest/90 backdrop-blur-sm shadow-sm">
                      <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
                        {formatCpw(item.price, item.uses, t.wardrobe.perWear)}
                      </span>
                    </div>
                  </div>
                  <div className={`p-3 flex flex-col gap-0.5 ${isUnavailable ? 'opacity-80' : ''}`}>
                    <h3 className="font-title-md text-title-md text-on-surface truncate">
                      {item.name}
                    </h3>
                    {(item.brand || item.fabric) && (
                      <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
                        {[item.brand, item.fabric].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {outOfSeason ? (
                      <div
                        data-testid="garment-out-of-season-badge"
                        className="mt-1 flex items-center gap-1.5 flex-wrap"
                      >
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-900 ring-1 ring-amber-500/35 font-label-sm text-[10px] font-semibold leading-tight shrink-0">
                          <span aria-hidden="true" className="material-symbols-outlined text-[12px] leading-none">
                            event_busy
                          </span>
                          <span>{t.wardrobe.outOfSeasonBadge}</span>
                        </span>
                        <span className="font-label-sm text-[10px] text-on-surface-variant truncate">
                          {seasonLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1 inline-flex items-center gap-1 min-w-0">
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[12px] text-on-tertiary-container leading-none shrink-0"
                        >
                          event_available
                        </span>
                        <span className="font-label-sm text-[10px] text-on-surface-variant truncate">
                          {seasonLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Garment Detail & Physical/Virtual Location Transfer Sheet */}
      {activeGarment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeGarment.name}
          className="fixed inset-0 z-[70] flex flex-col justify-end items-center"
        >
          <button
            type="button"
            aria-label="Cerrar detalle"
            onClick={closeGarmentModal}
            className="fixed inset-0 bg-primary/45 backdrop-blur-sm cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-[430px] bg-surface-container-lowest rounded-t-2xl shadow-[0_-8px_32px_rgba(0,0,0,0.18)] flex flex-col max-h-[86dvh] overflow-hidden">
            {/* Sticky Header */}
            <div className="px-space-md pt-3 pb-3 border-b border-outline-variant/25 flex flex-col gap-2.5 shrink-0">
              <div className="w-10 h-1 bg-surface-variant rounded-full mx-auto" />
              <div className="flex items-start gap-3">
                <div className="w-14 h-18 rounded-xl bg-surface-container-low p-1.5 shrink-0 flex items-center justify-center">
                  <img
                    src={isEditingGarment ? editImage : activeGarment.image}
                    alt={activeGarment.alt}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <h3 className="font-title-md text-title-md text-on-surface leading-snug">
                    {activeGarment.name}
                  </h3>
                  {(activeGarment.brand || activeGarment.fabric) && (
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      {[activeGarment.brand, activeGarment.fabric].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <span className="font-label-sm text-label-sm text-secondary mt-0.5 tabular-nums">
                    {formatCpw(
                      liveActiveGarment?.price ?? activeGarment.price,
                      liveActiveGarment?.uses ?? activeGarment.uses,
                      t.wardrobe.perWear
                    )}{' '}
                    · {liveActiveGarment?.uses ?? activeGarment.uses} usos · $
                    {(liveActiveGarment?.price ?? activeGarment.price).toFixed(2)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-[10px]">
                      {activeGarment.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-[10px]">
                      {activeGarment.color}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant font-label-sm text-[10px]">
                      {formatGarmentSeasonLabel(activeGarment.season, language)}
                    </span>
                    {isGarmentOutOfSeason(activeGarment.season) && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 ring-1 ring-amber-500/35 font-label-sm text-[10px] font-semibold inline-flex items-center gap-1">
                        <span aria-hidden="true" className="material-symbols-outlined text-[11px] leading-none">
                          event_busy
                        </span>
                        <span>{t.wardrobe.outOfSeasonBadge}</span>
                      </span>
                    )}
                    {activeGarment.subLocation && (
                      <span className="px-2 py-0.5 rounded-full bg-secondary-fixed/50 text-on-secondary-fixed font-label-sm text-[10px]">
                        {activeGarment.subLocation}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-pressed={isEditingGarment}
                    onClick={() =>
                      isEditingGarment
                        ? setIsEditingGarment(false)
                        : startEditingGarment(activeGarment)
                    }
                    className={`h-8 px-2.5 rounded-full flex items-center gap-1 font-label-sm text-label-sm transition-colors cursor-pointer ${
                      isEditingGarment
                        ? 'bg-primary text-on-primary'
                        : 'bg-secondary-fixed text-secondary hover:bg-secondary-fixed/80'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                      edit
                    </span>
                    <span>{t.wardrobe.editBtn}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Cerrar"
                    onClick={closeGarmentModal}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                </div>
              </div>
              {editSavedNotice && !isEditingGarment && (
                <div className="rounded-xl bg-tertiary-fixed/50 text-on-tertiary-fixed-variant px-3 py-1.5 font-label-sm text-label-sm flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    check_circle
                  </span>
                  <span>{t.wardrobe.savedEditNotice}</span>
                </div>
              )}
              {(() => {
                const modalTarget = liveActiveGarment ?? activeGarment;
                const modalAvailability = classifyGarmentAvailability(modalTarget, homeZones);
                const modalOutOfSeason = isGarmentOutOfSeason(modalTarget.season);
                const modalSeasonLabel = formatGarmentSeasonLabel(modalTarget.season, language);
                if (modalAvailability.kind === 'ready' && !modalOutOfSeason) return null;
                return (
                  <div className="flex flex-col gap-1.5">
                    {modalAvailability.kind !== 'ready' && (
                      <div
                        data-testid="garment-modal-unavailable-hint"
                        className="rounded-xl bg-secondary-fixed/55 text-on-secondary-fixed px-3 py-2 font-body-sm text-[11px] leading-snug flex items-center gap-2"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] shrink-0">
                          {modalAvailability.icon}
                        </span>
                        <span>{t.wardrobe.unavailableBannerHint}</span>
                      </div>
                    )}
                    {modalOutOfSeason && (
                      <div
                        data-testid="garment-modal-out-of-season-hint"
                        className="rounded-xl bg-amber-500/15 text-amber-950 ring-1 ring-amber-500/35 px-3 py-2 font-body-sm text-[11px] leading-snug flex items-center gap-2"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-amber-800 shrink-0">
                          event_busy
                        </span>
                        <span>{t.wardrobe.outOfSeasonModalHint(modalSeasonLabel, currentPeriodLabel)}</span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Scrollable Body: Full Edit Form OR Locations & Lifecycle Actions */}
            <div className="px-space-md py-4 overflow-y-auto flex-1 flex flex-col gap-4">
              {isEditingGarment ? (
                <form
                  id="edit-garment-form"
                  onSubmit={handleSaveGarmentEdits}
                  className="flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
                      {t.wardrobe.editTitle}
                    </span>
                    <input
                      ref={editPhotoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleEditPhotoChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => editPhotoInputRef.current?.click()}
                      className="px-3 py-1 rounded-full bg-surface-container-low text-on-surface font-label-sm text-label-sm flex items-center gap-1 hover:bg-surface-container cursor-pointer"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[15px]">
                        photo_camera
                      </span>
                      <span>{t.wardrobe.changePhotoBtn}</span>
                    </button>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-garment-name"
                      className="font-label-sm text-label-sm text-on-surface-variant"
                    >
                      {t.wardrobe.nameLabel}
                    </label>
                    <input
                      id="edit-garment-name"
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="edit-garment-brand"
                        className="font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.wardrobe.brandLabel}
                      </label>
                      <input
                        id="edit-garment-brand"
                        type="text"
                        value={editBrand}
                        onChange={(e) => setEditBrand(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-2 focus:ring-secondary/40"
                      />
                    </div>
                    <FabricSelectInput
                      id="edit-garment-fabric"
                      label={t.wardrobe.fabricLabel}
                      value={editFabric}
                      onChange={setEditFabric}
                      customOptionLabel={t.wardrobe.fabricCustomOption}
                      customPlaceholder={t.wardrobe.fabricCustomPlaceholder}
                      emptyOptionLabel={t.scanner.fabricUnsetOption}
                      itemKey={activeGarment.id}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="edit-garment-category"
                        className="font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.wardrobe.categoryLabel}
                      </label>
                      <select
                        id="edit-garment-category"
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as GarmentCategory)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-label-md text-label-md outline-none focus:ring-2 focus:ring-secondary/40"
                      >
                        {EDITABLE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="edit-garment-season"
                        className="font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.wardrobe.seasonLabel}
                      </label>
                      <select
                        id="edit-garment-season"
                        value={editSeason}
                        onChange={(e) => setEditSeason(e.target.value as GarmentSeason)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-label-md text-label-md outline-none focus:ring-2 focus:ring-secondary/40"
                      >
                        {ALL_SEASONS.map((s) => (
                          <option key={s} value={s}>
                            {formatGarmentSeasonLabel(s, language)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      {t.wardrobe.colorLabel}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {COLOR_DOTS.map((dot) => {
                        const selected = editColor === dot.color;
                        return (
                          <button
                            key={dot.color}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setEditColor(dot.color)}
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

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-garment-location"
                      className="font-label-sm text-label-sm text-on-surface-variant"
                    >
                      {t.wardrobe.locationLabel}
                    </label>
                    <select
                      id="edit-garment-location"
                      value={editLocation}
                      onChange={(e) => {
                        const nextLoc = e.target.value;
                        if (nextLoc.trim().toLowerCase() !== editLocation.trim().toLowerCase()) {
                          setEditSubLocation('');
                        }
                        setEditLocation(nextLoc);
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-label-md text-label-md outline-none focus:ring-2 focus:ring-secondary/40"
                    >
                      {allSpaceEntries.map((zone) => (
                        <option key={zone.id} value={zone.name}>
                          {zone.name}
                        </option>
                      ))}
                      {!allSpaceEntries.some((z) => z.name === editLocation) && (
                        <option value={editLocation || 'Armario Principal'}>
                          {editLocation || 'Armario Principal'}
                        </option>
                      )}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="edit-garment-sublocation"
                      className="font-label-sm text-label-sm text-on-surface-variant"
                    >
                      {t.wardrobe.subLocationLabel}
                    </label>
                    <input
                      id="edit-garment-sublocation"
                      type="text"
                      value={editSubLocation}
                      onChange={(e) => setEditSubLocation(e.target.value)}
                      placeholder={t.wardrobe.subLocationPlaceholder}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-2 focus:ring-secondary/40"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="edit-garment-price"
                        className="h-5 flex items-center font-label-sm text-label-sm text-on-surface-variant"
                      >
                        {t.wardrobe.priceLabel}
                      </label>
                      <input
                        id="edit-garment-price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="h-5 flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
                        <span>{t.wardrobe.usesLabel}</span>
                        <span aria-hidden="true" className="material-symbols-outlined text-[13px] leading-none text-secondary">
                          lock
                        </span>
                      </span>
                      <div
                        data-testid="garment-uses-readonly"
                        aria-readonly="true"
                        className="w-full h-10 px-3 rounded-xl bg-surface-container text-on-surface-variant font-body-md text-body-md flex items-center justify-between gap-2 tabular-nums select-none"
                      >
                        <span className="font-label-lg text-on-surface">
                          {liveActiveGarment?.uses ?? activeGarment.uses}
                        </span>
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
                    <span>{t.usageReview.usesAutoCalculatedHint}</span>
                  </p>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="submit"
                      className="flex-1 h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99] transition-transform"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                        check
                      </span>
                      <span>{t.wardrobe.saveEditBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingGarment(false)}
                      className="px-4 h-11 rounded-xl bg-surface-container-low text-on-surface-variant font-label-md text-label-md cursor-pointer"
                    >
                      {t.wardrobe.cancelAction}
                    </button>
                  </div>
                </form>
              ) : (
                <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                  {t.wardrobe.moveLocation}
                </span>
                <span className="font-label-sm text-label-sm text-secondary font-semibold">
                  {allSpaceEntries.length} espacios
                </span>
              </div>

              {/* Physical Closets & Care Locations */}
              <div className="flex flex-col gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px]">checkroom</span>
                  <span>{t.wardrobe.physicalLocationsGroup}</span>
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {physicalSpaceEntries.map((zone) => {
                    const isCurrent = activeGarment.location === zone.name;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          if (activeGarment.location !== zone.name) {
                            setPendingConfirm({
                              kind: 'move-garment',
                              garmentId: activeGarment.id,
                              garmentName: activeGarment.name,
                              targetSpace: zone.name,
                            });
                          }
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isCurrent
                                ? 'bg-on-primary/15 text-on-primary'
                                : 'bg-surface-container-lowest text-on-surface-variant'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {getZoneIcon(zone)}
                            </span>
                          </span>
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="font-label-md text-label-md font-semibold leading-snug break-words">
                              {zone.name}
                            </span>
                            {zone.roomLabel && (
                              <span
                                className={`font-body-sm text-[11px] leading-tight ${
                                  isCurrent ? 'text-on-primary/80' : 'text-on-surface-variant'
                                }`}
                              >
                                {zone.roomLabel}
                              </span>
                            )}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="material-symbols-outlined text-[18px] shrink-0">
                            check_circle
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Virtual Rooms & Spaces */}
              <div className="flex flex-col gap-2">
                <span className="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">
                    meeting_room
                  </span>
                  <span>{t.wardrobe.virtualSpacesGroup}</span>
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {virtualSpaceEntries.map((zone) => {
                    const isCurrent = activeGarment.location === zone.name;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        aria-pressed={isCurrent}
                        onClick={() => {
                          if (activeGarment.location !== zone.name) {
                            setPendingConfirm({
                              kind: 'move-garment',
                              garmentId: activeGarment.id,
                              garmentName: activeGarment.name,
                              targetSpace: zone.name,
                            });
                          }
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-primary text-on-primary shadow-sm'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isCurrent
                                ? 'bg-on-primary/15 text-on-primary'
                                : 'bg-secondary-fixed/70 text-on-secondary-fixed'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {getZoneIcon(zone)}
                            </span>
                          </span>
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-label-md text-label-md font-semibold leading-snug break-words">
                                {zone.name}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                  isCurrent
                                    ? 'bg-on-primary/20 text-on-primary'
                                    : 'bg-secondary-fixed text-on-secondary-fixed'
                                }`}
                              >
                                {t.wardrobe.virtualRoomBadge}
                              </span>
                            </div>
                            {zone.roomLabel && (
                              <span
                                className={`font-body-sm text-[11px] leading-tight ${
                                  isCurrent ? 'text-on-primary/80' : 'text-on-surface-variant'
                                }`}
                              >
                                {zone.roomLabel}
                              </span>
                            )}
                          </div>
                        </div>
                        {isCurrent && (
                          <span className="material-symbols-outlined text-[18px] shrink-0">
                            check_circle
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {showModalQuickSpace ? (
                  <form
                    onSubmit={handleQuickCreateAndMove}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      aria-label="Nuevo espacio virtual"
                      value={modalQuickSpaceName}
                      onChange={(e) => setModalQuickSpaceName(e.target.value)}
                      placeholder={t.wardrobe.spaceNamePlaceholder}
                      className="flex-1 min-w-0 h-10 rounded-xl bg-surface-container-low px-3 font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <button
                      type="submit"
                      className="h-10 px-3.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md shrink-0 cursor-pointer"
                    >
                      OK
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowModalQuickSpace(true)}
                    className="self-start text-secondary font-label-md text-label-md pt-0.5 hover:opacity-80 cursor-pointer"
                  >
                    {t.wardrobe.quickCreateVirtualSpace}
                  </button>
                )}
              </div>

              {/* Lifecycle Actions: Vender / Regalar / Tirar */}
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/25">
                <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider">
                  {t.wardrobe.disposeTitle}
                </span>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    aria-pressed={pendingOutcome === 'sold'}
                    onClick={() => {
                      setPendingOutcome('sold');
                      setSalePriceInput(String(Math.round(activeGarment.price * 0.6)));
                    }}
                    className={`py-2.5 px-2 rounded-xl font-label-md text-label-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      pendingOutcome === 'sold'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'bg-tertiary-fixed/55 text-on-tertiary-fixed-variant hover:bg-tertiary-fixed/80'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">sell</span>
                    <span>{t.wardrobe.sellAction}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={pendingOutcome === 'donated'}
                    onClick={() => setPendingOutcome('donated')}
                    className={`py-2.5 px-2 rounded-xl font-label-md text-label-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      pendingOutcome === 'donated'
                        ? 'bg-secondary text-on-secondary shadow-sm'
                        : 'bg-secondary-fixed/50 text-on-secondary-fixed hover:bg-secondary-fixed'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">volunteer_activism</span>
                    <span>{t.wardrobe.donateAction}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={pendingOutcome === 'discarded'}
                    onClick={() => setPendingOutcome('discarded')}
                    className={`py-2.5 px-2 rounded-xl font-label-md text-label-md flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      pendingOutcome === 'discarded'
                        ? 'bg-error text-on-error shadow-sm'
                        : 'bg-error-container/55 text-on-error-container hover:bg-error-container'
                    }`}
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">delete_outline</span>
                    <span>{t.wardrobe.discardAction}</span>
                  </button>
                </div>

                {pendingOutcome && (
                  <form
                    onSubmit={handleConfirmDispose}
                    className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-2.5 mt-1"
                  >
                    {pendingOutcome === 'sold' && (
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="garment-sale-price"
                          className="font-label-sm text-label-sm text-on-surface"
                        >
                          {t.wardrobe.salePriceLabel} ($)
                        </label>
                        <input
                          id="garment-sale-price"
                          type="number"
                          min="0"
                          step="0.01"
                          value={salePriceInput}
                          onChange={(e) => setSalePriceInput(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className={`flex-1 h-10 rounded-xl font-label-md text-label-md cursor-pointer active:scale-[0.99] transition-transform ${
                          pendingOutcome === 'discarded'
                            ? 'bg-error text-on-error'
                            : 'bg-primary text-on-primary'
                        }`}
                      >
                        {pendingOutcome === 'sold'
                          ? t.wardrobe.confirmSell
                          : pendingOutcome === 'donated'
                            ? t.wardrobe.confirmDonate
                            : t.wardrobe.confirmDiscard}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingOutcome(null)}
                        className="px-3.5 h-10 rounded-xl bg-surface-container-lowest text-on-surface-variant font-label-md text-label-md cursor-pointer"
                      >
                        {t.wardrobe.cancelAction}
                      </button>
                    </div>
                  </form>
                )}
              </div>
                </>
              )}
            </div>

            {/* Anchored Footer CTA */}
            <div className="px-space-md pt-3 pb-5 pb-safe border-t border-outline-variant/25 bg-surface-container-lowest shrink-0">
              <button
                type="button"
                onClick={() => {
                  closeGarmentModal();
                  onNavigate('probador-ia');
                }}
                className="w-full h-12 rounded-xl bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
              >
                <span className="material-symbols-outlined text-[18px]">accessibility_new</span>
                <span>{t.wardrobe.tryOnItem}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Space Editor Dialog (Edit name, roomLabel, kind, virtual/physical, delete) */}
      {editingZone && (
        <div
          className="fixed inset-0 z-[70] bg-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingZone(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-space-heading"
            onSubmit={handleSaveSpaceEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] max-h-[88dvh] overflow-y-auto bg-surface-container-lowest rounded-3xl p-space-lg shadow-xl flex flex-col gap-space-md"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id="edit-space-heading"
                className="font-headline-sm text-headline-sm text-on-surface"
              >
                {t.wardrobe.editSpaceTitle}
              </h3>
              <button
                type="button"
                aria-label={t.wardrobe.cancelAction}
                onClick={() => setEditingZone(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="edit-space-name"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.wardrobe.spaceNameLabel}
              </label>
              <input
                id="edit-space-name"
                type="text"
                required
                value={editSpaceName}
                onChange={(e) => setEditSpaceName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="edit-space-room"
                className="font-label-sm text-label-sm text-on-surface-variant"
              >
                {t.wardrobe.spaceRoomLabel}
              </label>
              <input
                id="edit-space-room"
                type="text"
                value={editSpaceRoom}
                onChange={(e) => setEditSpaceRoom(e.target.value)}
                placeholder={t.wardrobe.spaceRoomPlaceholder}
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm outline-none focus:ring-2 focus:ring-secondary/40"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {t.wardrobe.spaceKindLabel}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'armario', label: t.wardrobe.spaceKindArmario, icon: 'checkroom' },
                    { id: 'habitacion', label: t.wardrobe.spaceKindHabitacion, icon: 'meeting_room' },
                    { id: 'almacenaje', label: t.wardrobe.spaceKindAlmacenaje, icon: 'inventory_2' },
                    { id: 'cuidado', label: t.wardrobe.spaceKindCuidado, icon: 'local_laundry_service' },
                  ] as const
                ).map((opt) => {
                  const selected = editSpaceKind === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setEditSpaceKind(opt.id)}
                      className={`h-10 px-2.5 rounded-xl flex items-center gap-2 font-label-sm text-label-sm transition-all cursor-pointer ${
                        selected
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                        {opt.icon}
                      </span>
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label-sm text-label-sm text-on-surface-variant">
                {t.wardrobe.spaceModeLabel}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={!editSpaceIsVirtual}
                  onClick={() => setEditSpaceIsVirtual(false)}
                  className={`h-10 px-3 rounded-xl font-label-sm text-label-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    !editSpaceIsVirtual
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    home
                  </span>
                  <span>{t.wardrobe.spaceModePhysical}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={editSpaceIsVirtual}
                  onClick={() => setEditSpaceIsVirtual(true)}
                  className={`h-10 px-3 rounded-xl font-label-sm text-label-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    editSpaceIsVirtual
                      ? 'bg-secondary text-on-secondary shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                    meeting_room
                  </span>
                  <span>{t.wardrobe.spaceModeVirtual}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 h-11 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                    check
                  </span>
                  <span>{t.wardrobe.saveSpaceBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingZone(null)}
                  className="px-4 h-11 rounded-xl bg-surface-container-low text-on-surface-variant font-label-md text-label-md cursor-pointer"
                >
                  {t.wardrobe.cancelAction}
                </button>
              </div>

              {homeZones.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSpaceEdit}
                  className="w-full h-10 rounded-xl bg-error-container text-on-error-container font-label-md text-label-md flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[17px]">
                    delete
                  </span>
                  <span>{t.wardrobe.deleteSpaceBtn}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}
      <ConfirmActionDialog
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'save-garment'
            ? t.confirm.saveGarmentTitle
            : pendingConfirm?.kind === 'move-garment'
              ? t.confirm.moveGarmentTitle
              : pendingConfirm?.kind === 'dispose-garment'
                ? t.confirm.disposeGarmentTitle
                : pendingConfirm?.kind === 'save-space'
                  ? t.confirm.saveSpaceTitle
                  : pendingConfirm?.kind === 'delete-space'
                    ? t.confirm.deleteSpaceTitle
                    : ''
        }
        message={
          pendingConfirm?.kind === 'save-garment'
            ? t.confirm.saveGarmentMsg(pendingConfirm.updated.name)
            : pendingConfirm?.kind === 'move-garment'
              ? t.confirm.moveGarmentMsg(pendingConfirm.garmentName, pendingConfirm.targetSpace)
              : pendingConfirm?.kind === 'dispose-garment'
                ? t.confirm.disposeGarmentMsg(
                    pendingConfirm.garment.name,
                    pendingConfirm.outcome === 'sold'
                      ? t.wardrobe.sellAction
                      : pendingConfirm.outcome === 'donated'
                        ? t.wardrobe.donateAction
                        : t.wardrobe.discardAction
                  )
                : pendingConfirm?.kind === 'save-space'
                  ? t.confirm.saveSpaceMsg(pendingConfirm.updates.name)
                  : pendingConfirm?.kind === 'delete-space'
                    ? t.confirm.deleteSpaceMsg(pendingConfirm.zone.name)
                    : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'delete-space' ||
          (pendingConfirm?.kind === 'dispose-garment' && pendingConfirm.outcome === 'discarded')
            ? t.confirm.deleteBtn
            : pendingConfirm?.kind === 'save-garment' || pendingConfirm?.kind === 'save-space'
              ? t.confirm.saveBtn
              : t.confirm.confirmBtn
        }
        cancelLabel={t.confirm.cancelBtn}
        variant={
          pendingConfirm?.kind === 'delete-space' || pendingConfirm?.kind === 'dispose-garment'
            ? 'danger'
            : 'primary'
        }
        onConfirm={executePendingConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
