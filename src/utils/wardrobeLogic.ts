import type {
  AiLookCompletionResult,
  AiOwnedLookSuggestion,
  AiShoppingSuggestion,
  AnalyticsAiIdeasResult,
  AnalyticsAiLookIdea,
  AuthProvider,
  CalendarOutfitEntry,
  CanvasGarment,
  ConnectedGoogleCalendarProfile,
  DailyOutfitProposal,
  DisposedGarmentRecord,
  DrawerGarment,
  ForgottenGarmentSummary,
  Garment,
  GarmentAvailabilityInfo,
  GarmentAvailabilityKind,
  GarmentCategory,
  GarmentColor,
  GarmentSeason,
  GoogleCalendarEvent,
  GoogleCalendarItem,
  HomeZone,
  LanguageCode,
  LiveWeatherData,
  PackingChecklistItem,
  RegistrationFormValues,
  RegistrationValidationResult,
  SavedLook,
  SavedLookWithLastUsed,
  ScannerBatchItem,
  StudioCatalogCandidate,
  StudioSlot,
  TripPackingItem,
  TripPlan,
  TryOnCompareCandidate,
  TryOnComparisonAiResult,
  TryOnLookFitResult,
  UserProfile,
  VtonPhoto,
  WardrobeFilters,
} from '../types/wardrobe';

export const COMMON_FABRICS = [
  'Algodón 100%',
  'Algodón Orgánico',
  'Lino',
  'Lana',
  'Cashmere',
  'Seda',
  'Denim',
  'Piel / Cuero',
  'Poliéster',
  'Viscosa',
  'Punto / Tricot',
  'Nylon',
] as const;

export const CUSTOM_FABRIC_OPTION = '__custom__' as const;

export function resolveFabricPreset(fabric: string): {
  isCustom: boolean;
  selectValue: string;
} {
  const normalized = fabric.trim().toLowerCase();
  if (!normalized) {
    return { isCustom: false, selectValue: '' };
  }
  const matched = COMMON_FABRICS.find((f) => f.toLowerCase() === normalized);
  if (matched) {
    return { isCustom: false, selectValue: matched };
  }
  return { isCustom: true, selectValue: CUSTOM_FABRIC_OPTION };
}

export function getColorMeta(color: GarmentColor): { label: GarmentColor; swatchClass: string } {
  switch (color) {
    case 'Negro':
      return { label: 'Negro', swatchClass: 'bg-primary' };
    case 'Beige':
      return { label: 'Beige', swatchClass: 'bg-surface-dim' };
    case 'Azul':
      return { label: 'Azul', swatchClass: 'bg-secondary' };
    case 'Verde':
      return { label: 'Verde', swatchClass: 'bg-on-tertiary-container' };
    case 'Blanco':
      return { label: 'Blanco', swatchClass: 'bg-white border border-outline-variant' };
    case 'Marrón':
      return { label: 'Marrón', swatchClass: 'bg-amber-800' };
  }
}

export function normalizeGarmentCategory(raw: unknown): GarmentCategory {
  const valid: GarmentCategory[] = [
    'Tops',
    'Inferiores',
    'Vestidos',
    'Abrigos',
    'Calzado',
    'Accesorios',
  ];
  if (typeof raw === 'string') {
    const found = valid.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
    if (found) return found;
  }
  return 'Tops';
}

export function normalizeGarmentColor(raw: unknown): GarmentColor {
  const valid: GarmentColor[] = ['Negro', 'Beige', 'Azul', 'Verde', 'Blanco', 'Marrón'];
  if (typeof raw === 'string') {
    const found = valid.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
    if (found) return found;
  }
  return 'Beige';
}

export function normalizeGarmentSeason(raw: unknown): GarmentSeason {
  const valid: GarmentSeason[] = ['Primavera/Verano', 'Otoño/Invierno', 'Todo el año'];
  if (typeof raw === 'string') {
    const found = valid.find((s) => s.toLowerCase() === raw.trim().toLowerCase());
    if (found) return found;
  }
  return 'Todo el año';
}

export interface StoredEmailAccount {
  email: string;
  salt: string;
  passwordHash: string;
  profile: UserProfile;
  updatedAt: string;
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic FNV-1a 64-bit hex for non-secure test contexts
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x01000193) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export async function createStoredEmailAccount(
  profile: UserProfile,
  password: string,
  salt?: string
): Promise<StoredEmailAccount> {
  const effectiveSalt =
    salt ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `salt-${Date.now()}`);
  const passwordHash = await hashPasswordWithSalt(password, effectiveSalt);
  return {
    email: profile.email.trim().toLowerCase(),
    salt: effectiveSalt,
    passwordHash,
    profile: {
      ...profile,
      authProvider: 'email',
      registered: true,
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function verifyStoredEmailPassword(
  account: StoredEmailAccount,
  password: string
): Promise<boolean> {
  if (!password) return false;
  const candidate = await hashPasswordWithSalt(password, account.salt);
  return candidate === account.passwordHash;
}

export function formatCpw(price: number, uses: number, suffix = '/uso'): string {
  const safeUses = Math.max(1, uses);
  const cpw = price / safeUses;
  return `$${cpw.toFixed(2)}${suffix}`;
}

export function parsePriceString(raw: string): number {
  const cleaned = raw.replace(/[^0-9.,]/g, '').replace(',', '.');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function filterGarments(
  garments: Garment[],
  filters: WardrobeFilters,
  referenceDate: Date = new Date()
): Garment[] {
  const q = filters.query.trim().toLowerCase();

  return garments.filter((item) => {
    if (filters.location !== 'Todo' && item.location !== filters.location) {
      return false;
    }
    if (filters.category !== 'Todo' && item.category !== filters.category) {
      return false;
    }
    if (filters.color && item.color !== filters.color) {
      return false;
    }
    if (filters.season && item.season !== filters.season) {
      return false;
    }
    if (filters.seasonStatus === 'out-of-season' && !isGarmentOutOfSeason(item.season, referenceDate)) {
      return false;
    }
    if (filters.seasonStatus === 'in-season' && isGarmentOutOfSeason(item.season, referenceDate)) {
      return false;
    }
    if (q) {
      const haystack = `${item.name} ${item.brand} ${item.fabric} ${item.category} ${item.color} ${item.location}`.toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });
}

export function computeSeasonCounts(
  garments: Pick<Garment, 'season'>[],
  referenceDate: Date = new Date()
): {
  total: number;
  inSeason: number;
  outOfSeason: number;
  bySeason: Record<GarmentSeason, number>;
} {
  const bySeason: Record<GarmentSeason, number> = {
    'Primavera/Verano': 0,
    'Otoño/Invierno': 0,
    'Todo el año': 0,
  };
  let inSeason = 0;
  let outOfSeason = 0;

  for (const g of garments) {
    if (g.season in bySeason) {
      bySeason[g.season] += 1;
    }
    if (isGarmentOutOfSeason(g.season, referenceDate)) {
      outOfSeason += 1;
    } else {
      inSeason += 1;
    }
  }

  return {
    total: garments.length,
    inSeason,
    outOfSeason,
    bySeason,
  };
}

export function formatGarmentSeasonLabel(
  season: GarmentSeason,
  language: LanguageCode
): string {
  const labels: Record<LanguageCode, Record<GarmentSeason, string>> = {
    es: {
      'Primavera/Verano': 'Primavera/Verano',
      'Otoño/Invierno': 'Otoño/Invierno',
      'Todo el año': 'Todo el año',
    },
    en: {
      'Primavera/Verano': 'Spring/Summer',
      'Otoño/Invierno': 'Fall/Winter',
      'Todo el año': 'All year',
    },
    it: {
      'Primavera/Verano': 'Primavera/Estate',
      'Otoño/Invierno': 'Autunno/Inverno',
      'Todo el año': 'Tutto l’anno',
    },
  };
  return labels[language][season] ?? season;
}

export function computeLocationCounts(
  garments: Garment[],
  baseOffsets: Record<string, number>,
  homeZones: HomeZone[] = []
): { total: number; byLocation: Record<string, number> } {
  const byLocation: Record<string, number> = {
    'Armario Principal': baseOffsets['Armario Principal'] ?? 0,
    'Caja Temporada': baseOffsets['Caja Temporada'] ?? 0,
    Lavandería: baseOffsets['Lavandería'] ?? 0,
    Tintorería: baseOffsets['Tintorería'] ?? 0,
  };

  for (const zone of homeZones) {
    if (!(zone.name in byLocation)) {
      byLocation[zone.name] = baseOffsets[zone.name] ?? 0;
    }
  }

  for (const g of garments) {
    byLocation[g.location] = (byLocation[g.location] ?? 0) + 1;
  }

  const total = Object.values(byLocation).reduce((sum, count) => sum + count, 0);
  return { total, byLocation };
}

export function calculatePackingProgress(
  items: PackingChecklistItem[],
  totalExpected = 10
): { packed: number; total: number; percentage: number } {
  const packed = items.filter((item) => item.packed).length;
  const total = Math.max(totalExpected, items.length);
  const percentage = total === 0 ? 0 : Math.min(100, Math.round((packed / total) * 100));
  return { packed, total, percentage };
}

export function calculateColorHarmony(canvasItems: CanvasGarment[]): {
  score: number;
  label: string;
} {
  if (canvasItems.length === 0) {
    return { score: 0, label: 'Sin prendas seleccionadas' };
  }

  const warmCount = canvasItems.filter((i) => i.colorTone === 'warm').length;
  const coolCount = canvasItems.filter((i) => i.colorTone === 'cool').length;
  const neutralCount = canvasItems.filter((i) => i.colorTone === 'neutral').length;

  // Exact 94% default for the 2 warm + 1 neutral + 1 cool studio flat-lay
  if (warmCount === 2 && neutralCount === 1 && coolCount === 1) {
    return { score: 94, label: 'Tonos Análogos / Cálidos' };
  }
  if (coolCount === 0 && warmCount >= 2) {
    return { score: 98, label: 'Paleta Cálida Armónica' };
  }
  if (warmCount === 0 && coolCount >= 2) {
    return { score: 96, label: 'Tonos Fríos / Editoriales' };
  }
  if (neutralCount >= 3) {
    return { score: 99, label: 'Monocromo Minimalista' };
  }
  return { score: 91, label: 'Contraste Equilibrado' };
}

export function findLeastWornGarment(garments: Garment[]): ForgottenGarmentSummary | null {
  if (garments.length === 0) return null;
  const sorted = [...garments].sort((a, b) => {
    const usesA = Math.max(0, Number.isFinite(a.uses) ? a.uses : 0);
    const usesB = Math.max(0, Number.isFinite(b.uses) ? b.uses : 0);
    if (usesA !== usesB) return usesA - usesB;
    const priceA = Math.max(0, Number.isFinite(a.price) ? a.price : 0);
    const priceB = Math.max(0, Number.isFinite(b.price) ? b.price : 0);
    return priceB - priceA;
  });
  const top = sorted[0];
  const safePrice = Math.max(0, Number.isFinite(top.price) ? top.price : 0);
  const safeUses = Math.max(0, Number.isFinite(top.uses) ? top.uses : 0);
  return {
    id: top.id,
    name: top.name,
    location: top.location,
    price: safePrice,
    uses: safeUses,
    nextUseCpw: safePrice / Math.max(1, safeUses + 1),
    image: top.image,
    alt: top.alt || top.name,
  };
}

export function calculateWardrobeMetrics(
  garments: Garment[],
  baseOffsets: Record<string, number>,
  extraUsedCount = 0,
  disposedGarments: DisposedGarmentRecord[] = []
): {
  totalGarments: number;
  usedGarments: number;
  usagePercent: number;
  totalValue: number;
  totalUses: number;
  avgCpwValue: number;
  avgCpw: string;
  cpwDeltaPercent: number;
  monthlySavings: number;
  recoveredFromSales: number;
  forgottenGarment: ForgottenGarmentSummary | null;
} {
  const { total } = computeLocationCounts(garments, baseOffsets);
  const realExtraUses = Math.max(0, extraUsedCount);
  const wornGarmentsCount = garments.filter((g) => Math.max(0, g.uses) > 0).length;
  const usedGarments = Math.min(total, wornGarmentsCount + realExtraUses);
  const usagePercent = total === 0 ? 0 : Math.round((usedGarments / total) * 100);

  const totalValue = garments.reduce(
    (sum, g) => sum + Math.max(0, Number.isFinite(g.price) ? g.price : 0),
    0
  );
  const baseUses = garments.reduce(
    (sum, g) => sum + Math.max(0, Number.isFinite(g.uses) ? g.uses : 0),
    0
  );
  const totalUses = baseUses + realExtraUses;

  const avgCpwValue = total === 0 ? 0 : totalValue / Math.max(1, totalUses);
  const avgPurchasePrice = total > 0 ? totalValue / total : 0;
  const cpwDeltaPercent =
    total > 0 && avgPurchasePrice > 0 && totalUses > total
      ? -Math.max(1, Math.min(99, Math.round((1 - avgCpwValue / avgPurchasePrice) * 100)))
      : 0;

  const recoveredFromSales = disposedGarments.reduce(
    (sum, r) => sum + Math.max(0, Number.isFinite(r.recoveredAmount) ? r.recoveredAmount : 0),
    0
  );
  const repeatWearValue =
    garments.reduce((sum, g) => {
      const p = Math.max(0, Number.isFinite(g.price) ? g.price : 0);
      const u = Math.max(0, Number.isFinite(g.uses) ? g.uses : 0);
      return sum + (u > 1 ? p * (1 - 1 / u) : 0);
    }, 0) +
    realExtraUses * avgCpwValue;
  const monthlySavings = Math.round(repeatWearValue + recoveredFromSales);

  return {
    totalGarments: total,
    usedGarments,
    usagePercent,
    totalValue: Math.round(totalValue * 100) / 100,
    totalUses,
    avgCpwValue,
    avgCpw: `$${avgCpwValue.toFixed(2)}`,
    cpwDeltaPercent,
    monthlySavings,
    recoveredFromSales: Math.round(recoveredFromSales * 100) / 100,
    forgottenGarment: findLeastWornGarment(garments),
  };
}

export function buildInventoryCsv(garments: Garment[]): string {
  const headers = ['ID', 'Nombre', 'Marca', 'Tejido', 'Categoría', 'Ubicación', 'Color', 'Temporada', 'Precio', 'Usos'];
  const rows = garments.map((g) => [
    g.id,
    `"${g.name.replace(/"/g, '""')}"`,
    `"${g.brand.replace(/"/g, '""')}"`,
    `"${g.fabric.replace(/"/g, '""')}"`,
    g.category,
    `"${g.location.replace(/"/g, '""')}"`,
    g.color,
    g.season,
    g.price.toFixed(2),
    String(g.uses),
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistrationForm(
  values: RegistrationFormValues,
  provider: AuthProvider
): RegistrationValidationResult {
  const errors: Partial<Record<keyof RegistrationFormValues, string>> = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Introduce tu nombre completo (mínimo 2 caracteres).';
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Introduce un correo electrónico válido.';
  }

  if (values.city.trim().length < 2) {
    errors.city = 'Indica tu ciudad para adaptar las sugerencias al clima.';
  }

  if (provider === 'email') {
    if (values.password.length < 6) {
      errors.password = 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Las contraseñas no coinciden.';
    }
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = 'Debes aceptar la política de privacidad para continuar.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function createScannedBatchItemFromPhoto(params: {
  imageDataUrl: string;
  source: 'camera' | 'upload';
  fileName?: string;
  locationName?: string;
  index: number;
}): ScannerBatchItem {
  const cleanName = params.fileName
    ? params.fileName
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim()
    : '';
  const name =
    cleanName.length >= 2
      ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1)
      : params.source === 'camera'
        ? `Prenda capturada #${params.index}`
        : `Prenda subida #${params.index}`;

  const location = params.locationName?.trim() || '';
  const uniqueKey = `${params.source}-${Date.now()}-${params.index}`;

  return {
    id: `scan-${uniqueKey}`,
    key: uniqueKey,
    name,
    brand: '',
    fabric: '',
    aiTag:
      params.source === 'camera'
        ? 'Captura directa · Analizando prenda...'
        : 'Foto subida · Analizando prenda...',
    categoryLabel: 'Prendas Superiores > Tops',
    category: 'Tops',
    colorLabel: 'Beige',
    color: 'Beige',
    swatchClass: 'bg-surface-dim',
    locationValue: location,
    locationName: location,
    subLocation: '',
    season: 'Primavera/Verano',
    price: '0',
    uses: 0,
    image: params.imageDataUrl,
    alt: name,
    source: params.source,
  };
}

export function toIsoDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface CalendarGridCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getCalendarMonthDays(year: number, monthIndex: number): CalendarGridCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Monday-first index (0 = Mon ... 6 = Sun)
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < 42; i++) {
    const current = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    cells.push({
      dateKey: toIsoDateKey(current),
      dayNumber: current.getDate(),
      inCurrentMonth:
        current.getFullYear() === year && current.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function calculateTripDurationDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 1;
  }
  const diffMs = end.getTime() - start.getTime();
  const diffDays = Math.round(diffMs / 86_400_000) + 1;
  return Math.max(1, diffDays);
}

export function calculateTripPackingProgress(
  items: Pick<TripPackingItem, 'packed'>[]
): { packed: number; total: number; percentage: number } {
  const total = items.length;
  const packed = items.filter((item) => item.packed).length;
  const percentage = total === 0 ? 0 : Math.round((packed / total) * 100);
  return { packed, total, percentage };
}

export function formatTripDateRange(
  startDate: string,
  endDate: string,
  locale = 'es-ES'
): string {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startDate} - ${endDate}`;
  }
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function isTripPast(
  trip: Pick<TripPlan, 'startDate' | 'endDate'>,
  referenceDateIso?: string
): boolean {
  const todayIso = referenceDateIso ?? toIsoDateKey(new Date());
  const effectiveEnd = (trip.endDate || trip.startDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveEnd)) {
    return false;
  }
  return effectiveEnd < todayIso;
}

export function partitionTripsByTime(
  trips: TripPlan[],
  referenceDateIso?: string
): { upcomingTrips: TripPlan[]; pastTrips: TripPlan[] } {
  const todayIso = referenceDateIso ?? toIsoDateKey(new Date());
  const upcomingTrips: TripPlan[] = [];
  const pastTrips: TripPlan[] = [];

  for (const trip of trips) {
    if (isTripPast(trip, todayIso)) {
      pastTrips.push(trip);
    } else {
      upcomingTrips.push(trip);
    }
  }

  upcomingTrips.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
  pastTrips.sort((a, b) => (b.endDate || b.startDate || '').localeCompare(a.endDate || a.startDate || ''));

  return { upcomingTrips, pastTrips };
}

export interface DisposalSummary {
  totalSpent: number;
  totalRecovered: number;
  netBalance: number;
  counts: {
    total: number;
    sold: number;
    donated: number;
    discarded: number;
  };
}

export function calculateDisposalSummary(
  records: DisposedGarmentRecord[]
): DisposalSummary {
  let totalSpent = 0;
  let totalRecovered = 0;
  let sold = 0;
  let donated = 0;
  let discarded = 0;

  for (const r of records) {
    totalSpent += Math.max(0, r.spentAmount);
    totalRecovered += r.outcome === 'sold' ? Math.max(0, r.recoveredAmount) : 0;
    if (r.outcome === 'sold') sold += 1;
    else if (r.outcome === 'donated') donated += 1;
    else if (r.outcome === 'discarded') discarded += 1;
  }

  return {
    totalSpent,
    totalRecovered,
    netBalance: totalRecovered - totalSpent,
    counts: {
      total: records.length,
      sold,
      donated,
      discarded,
    },
  };
}

export const ALL_SUITCASE_LOCATIONS = '__all__' as const;

export function getAvailableGarmentsForLocation(
  garments: Garment[],
  location: string,
  packedItems: Pick<TripPackingItem, 'garmentId' | 'name'>[]
): Garment[] {
  const packedIds = new Set(
    packedItems.map((i) => i.garmentId).filter((id): id is string => Boolean(id))
  );
  const packedNames = new Set(packedItems.map((i) => i.name.trim().toLowerCase()));
  const showAll = !location || location === ALL_SUITCASE_LOCATIONS;

  return garments.filter((g) => {
    if (!showAll && g.location !== location) return false;
    if (packedIds.has(g.id)) return false;
    if (packedNames.has(g.name.trim().toLowerCase())) return false;
    return true;
  });
}

export function resolveSubLocationAfterMove(
  prevLocation: string,
  prevSubLocation: string | undefined,
  nextLocation: string
): string | undefined {
  const sameLocation =
    prevLocation.trim().toLowerCase() === nextLocation.trim().toLowerCase();
  if (!sameLocation) {
    return undefined;
  }
  const trimmed = (prevSubLocation || '').trim();
  return trimmed || undefined;
}

export function isGarmentOutOfSeason(
  season: GarmentSeason,
  referenceDate: Date = new Date()
): boolean {
  if (season === 'Todo el año') return false;
  const month = referenceDate.getMonth(); // 0 = Jan ... 11 = Dec
  const isSpringSummerMonths = month >= 3 && month <= 8; // Apr - Sep
  if (season === 'Primavera/Verano') {
    return !isSpringSummerMonths;
  }
  // Otoño/Invierno
  return isSpringSummerMonths;
}

export function applyGarmentUpdates(
  garment: Garment,
  updates: Partial<Garment>
): Garment {
  const nextName =
    typeof updates.name === 'string' && updates.name.trim().length > 0
      ? updates.name.trim()
      : garment.name;
  const nextBrand =
    typeof updates.brand === 'string'
      ? updates.brand.trim()
      : garment.brand;
  const nextFabric =
    typeof updates.fabric === 'string'
      ? updates.fabric.trim()
      : garment.fabric;
  const nextLocation =
    typeof updates.location === 'string' && updates.location.trim().length > 0
      ? updates.location.trim()
      : garment.location;
  const nextSubLocation =
    typeof updates.subLocation === 'string'
      ? updates.subLocation.trim() || undefined
      : resolveSubLocationAfterMove(garment.location, garment.subLocation, nextLocation);
  const nextPrice =
    typeof updates.price === 'number' && Number.isFinite(updates.price) && updates.price >= 0
      ? Math.round(updates.price * 100) / 100
      : garment.price;

  return {
    ...garment,
    ...updates,
    name: nextName,
    brand: nextBrand,
    fabric: nextFabric,
    location: nextLocation,
    subLocation: nextSubLocation,
    price: nextPrice,
    // Garment uses are never manually editable; always derived from confirmed past looks and trips
    uses: garment.uses,
    alt: nextName,
  };
}

export function applyHomeZoneUpdates(
  zone: HomeZone,
  updates: Partial<HomeZone>
): HomeZone {
  const nextName =
    typeof updates.name === 'string' && updates.name.trim().length > 0
      ? updates.name.trim()
      : zone.name;
  const nextRoomLabel =
    typeof updates.roomLabel === 'string'
      ? updates.roomLabel.trim() || undefined
      : zone.roomLabel;

  return {
    ...zone,
    ...updates,
    name: nextName,
    roomLabel: nextRoomLabel,
  };
}

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  nameMax: 120,
  brandMax: 80,
  fabricMax: 80,
  locationMax: 80,
  subLocationMax: 100,
  altMax: 160,
  notesMax: 400,
  imageMax: 240000,
  fullNameMax: 120,
  emailMax: 180,
  cityMax: 120,
  styleMax: 64,
  sizeMax: 16,
  roomLabelMax: 100,
  destinationMax: 100,
  weatherNoteMax: 120,
  alertMax: 240,
  googleIdMax: 256,
  garmentNamesMax: 30,
  dailyPlansMax: 31,
  itemsMax: 100,
  wornTodayMax: 30,
} as const;

export function sanitizeFirestoreId(raw: string, prefix = 'doc'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  const candidate = cleaned.length > 0 ? cleaned : `${prefix}-${Date.now()}`;
  return candidate.slice(0, BLUEPRINT_LIMITS.idMax);
}

export function sanitizeOptionalFirestoreId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-');
  return cleaned.slice(0, BLUEPRINT_LIMITS.idMax);
}

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const raw = typeof value === 'string' ? value.trim() : fallback;
  return raw.slice(0, maxLen);
}

function clampDateString(value: unknown, fallback = '2026-01-01'): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  return BLUEPRINT_LIMITS.datePattern.test(raw) ? raw : fallback;
}

function clampImageUrl(value: unknown): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  return raw.length <= BLUEPRINT_LIMITS.imageMax ? raw : '';
}

export function sanitizeUserProfilePayload(profile: UserProfile, uid: string) {
  return {
    uid: sanitizeFirestoreId(uid, 'user'),
    fullName: clampString(profile.fullName, BLUEPRINT_LIMITS.fullNameMax),
    email: clampString(profile.email, BLUEPRINT_LIMITS.emailMax),
    city: clampString(profile.city, BLUEPRINT_LIMITS.cityMax),
    stylePreference: clampString(profile.stylePreference, BLUEPRINT_LIMITS.styleMax, 'Minimalista') || 'Minimalista',
    sizePreference: clampString(profile.sizePreference, BLUEPRINT_LIMITS.sizeMax, 'M') || 'M',
    authProvider: profile.authProvider === 'apple' || profile.authProvider === 'email' ? profile.authProvider : 'google',
    registered: Boolean(profile.registered),
    avatarUrl: clampImageUrl(profile.avatarUrl),
  };
}

export function sanitizeGarmentPayload(garment: Garment, uid: string) {
  const name = clampString(garment.name, BLUEPRINT_LIMITS.nameMax, 'Prenda') || 'Prenda';
  return {
    id: sanitizeFirestoreId(garment.id, 'garment'),
    uid: sanitizeFirestoreId(uid, 'user'),
    name,
    brand: clampString(garment.brand, BLUEPRINT_LIMITS.brandMax),
    fabric: clampString(garment.fabric, BLUEPRINT_LIMITS.fabricMax),
    category: garment.category,
    location: clampString(garment.location, BLUEPRINT_LIMITS.locationMax, 'Armario Principal') || 'Armario Principal',
    subLocation: clampString(garment.subLocation, BLUEPRINT_LIMITS.subLocationMax),
    color: garment.color,
    season: garment.season,
    price: Number.isFinite(garment.price) && garment.price >= 0 ? Math.min(1000000, Math.round(garment.price * 100) / 100) : 0,
    uses: Number.isFinite(garment.uses) && garment.uses >= 0 ? Math.min(100000, Math.round(garment.uses)) : 0,
    image: clampImageUrl(garment.image),
    alt: clampString(garment.alt, BLUEPRINT_LIMITS.altMax, name) || name,
  };
}

export function sanitizeDisposedPayload(record: DisposedGarmentRecord, uid: string) {
  const name = clampString(record.name, BLUEPRINT_LIMITS.nameMax, 'Prenda') || 'Prenda';
  return {
    id: sanitizeFirestoreId(record.id, 'disp'),
    uid: sanitizeFirestoreId(uid, 'user'),
    garmentId: sanitizeFirestoreId(record.garmentId, 'garment'),
    name,
    brand: clampString(record.brand, BLUEPRINT_LIMITS.brandMax),
    category: record.category,
    image: clampImageUrl(record.image),
    alt: clampString(record.alt, BLUEPRINT_LIMITS.altMax, name) || name,
    spentAmount: Number.isFinite(record.spentAmount) && record.spentAmount >= 0 ? Math.min(1000000, Math.round(record.spentAmount * 100) / 100) : 0,
    recoveredAmount:
      record.outcome === 'sold' && Number.isFinite(record.recoveredAmount) && record.recoveredAmount >= 0
        ? Math.min(1000000, Math.round(record.recoveredAmount * 100) / 100)
        : 0,
    outcome: record.outcome,
    date: clampDateString(record.date, toIsoDateKey(new Date())),
  };
}

export function sanitizeHomeZonePayload(zone: HomeZone, uid: string) {
  const name = clampString(zone.name, BLUEPRINT_LIMITS.locationMax, 'Armario') || 'Armario';
  return {
    id: sanitizeFirestoreId(zone.id, 'zone'),
    uid: sanitizeFirestoreId(uid, 'user'),
    name,
    roomLabel: clampString(zone.roomLabel, BLUEPRINT_LIMITS.roomLabelMax),
    kind: zone.kind ?? 'armario',
    isDefault: Boolean(zone.isDefault),
    isVirtual: Boolean(zone.isVirtual),
  };
}

export function sanitizeCalendarOutfitPayload(entry: CalendarOutfitEntry, uid: string) {
  const safeUsageStatus: 'pending' | 'confirmed' | 'declined' =
    entry.usageStatus === 'confirmed' || entry.usageStatus === 'declined'
      ? entry.usageStatus
      : 'pending';
  const safeGarmentIds = Array.isArray(entry.garmentIds)
    ? entry.garmentIds
        .slice(0, BLUEPRINT_LIMITS.garmentNamesMax)
        .map((id) => sanitizeFirestoreId(id, 'g'))
        .filter(Boolean)
    : [];

  return {
    id: sanitizeFirestoreId(entry.id, 'cal'),
    uid: sanitizeFirestoreId(uid, 'user'),
    date: clampDateString(entry.date, toIsoDateKey(new Date())),
    title: clampString(entry.title, BLUEPRINT_LIMITS.nameMax, 'Outfit') || 'Outfit',
    occasion: clampString(entry.occasion, BLUEPRINT_LIMITS.styleMax, 'Casual') || 'Casual',
    notes: clampString(entry.notes, BLUEPRINT_LIMITS.notesMax),
    image: clampImageUrl(entry.image),
    garmentNames: entry.garmentNames
      .slice(0, BLUEPRINT_LIMITS.garmentNamesMax)
      .map((n) => clampString(n, BLUEPRINT_LIMITS.nameMax))
      .filter(Boolean),
    garmentIds: safeGarmentIds,
    usageStatus: safeUsageStatus,
    source: entry.source,
    googleEventId: clampString(entry.googleEventId, BLUEPRINT_LIMITS.googleIdMax),
    googleCalendarId: clampString(entry.googleCalendarId, BLUEPRINT_LIMITS.googleIdMax),
  };
}

export function sanitizeTripPlanPayload(trip: TripPlan, uid: string) {
  const startDate = clampDateString(trip.startDate, toIsoDateKey(new Date()));
  const endDate = clampDateString(trip.endDate, startDate);
  const safeReviewStatus: 'pending' | 'confirmed' | 'dismissed' =
    trip.usageReviewStatus === 'confirmed' || trip.usageReviewStatus === 'dismissed'
      ? trip.usageReviewStatus
      : 'pending';
  return {
    id: sanitizeFirestoreId(trip.id, 'trip'),
    uid: sanitizeFirestoreId(uid, 'user'),
    destination: clampString(trip.destination, BLUEPRINT_LIMITS.destinationMax, 'Viaje') || 'Viaje',
    startDate,
    endDate,
    weatherNote: clampString(trip.weatherNote, BLUEPRINT_LIMITS.weatherNoteMax),
    daysCount: Math.max(1, Math.min(365, Math.round(trip.daysCount || calculateTripDurationDays(startDate, endDate)))),
    alertMessage: clampString(trip.alertMessage, BLUEPRINT_LIMITS.alertMax),
    dailyPlans: trip.dailyPlans.slice(0, BLUEPRINT_LIMITS.dailyPlansMax).map((p) => ({
      id: sanitizeFirestoreId(p.id, 'day'),
      dayBadge: clampString(p.dayBadge, 64),
      title: clampString(p.title, BLUEPRINT_LIMITS.nameMax),
      subtitle: clampString(p.subtitle, BLUEPRINT_LIMITS.nameMax),
      image: clampImageUrl(p.image),
      alt: clampString(p.alt, BLUEPRINT_LIMITS.altMax),
    })),
    items: trip.items.slice(0, BLUEPRINT_LIMITS.itemsMax).map((item) => ({
      id: sanitizeFirestoreId(item.id, 'pk'),
      name: clampString(item.name, BLUEPRINT_LIMITS.nameMax),
      locationLabel: clampString(item.locationLabel, BLUEPRINT_LIMITS.locationMax),
      garmentId: item.garmentId ? sanitizeFirestoreId(item.garmentId, 'g') : '',
      packed: Boolean(item.packed),
      wornCount:
        typeof item.wornCount === 'number' && Number.isFinite(item.wornCount) && item.wornCount >= 0
          ? Math.min(365, Math.round(item.wornCount))
          : 0,
    })),
    usageReviewStatus: safeReviewStatus,
  };
}

const VALID_STUDIO_SLOTS = new Set(['top', 'coat', 'bottom', 'shoes', 'accessory']);
const VALID_COLOR_TONES = new Set(['warm', 'neutral', 'cool']);

export function sanitizeSavedLookPayload(look: SavedLook, uid: string) {
  const safeItems: CanvasGarment[] = Array.isArray(look.items)
    ? look.items.slice(0, 10).map((item, idx) => {
        const name = clampString(item.name, BLUEPRINT_LIMITS.nameMax, 'Prenda') || 'Prenda';
        const slot = VALID_STUDIO_SLOTS.has(item.slot) ? item.slot : 'top';
        const colorTone = VALID_COLOR_TONES.has(item.colorTone) ? item.colorTone : 'neutral';
        return {
          id: sanitizeFirestoreId(item.id || `canvas-${slot}-${idx}`, 'canvas'),
          slot,
          name,
          badge: clampString(item.badge, BLUEPRINT_LIMITS.styleMax, name) || name,
          colorTone,
          image: clampImageUrl(item.image),
          alt: clampString(item.alt, BLUEPRINT_LIMITS.altMax, name) || name,
        };
      })
    : [];

  return {
    id: sanitizeFirestoreId(look.id, 'look'),
    uid: sanitizeFirestoreId(uid, 'user'),
    title: clampString(look.title, BLUEPRINT_LIMITS.nameMax, 'Look') || 'Look',
    occasion: clampString(look.occasion, BLUEPRINT_LIMITS.styleMax, 'Casual') || 'Casual',
    harmonyScore: Math.max(0, Math.min(100, Math.round(look.harmonyScore || 0))),
    savedAt: clampString(look.savedAt, 64, new Date().toISOString()),
    items: safeItems,
  };
}

export function sanitizeVtonPhotoPayload(photo: VtonPhoto, uid: string) {
  const label = clampString(photo.label, BLUEPRINT_LIMITS.nameMax, 'Foto') || 'Foto';
  return {
    id: sanitizeFirestoreId(photo.id, 'vton'),
    uid: sanitizeFirestoreId(uid, 'user'),
    label,
    image: clampImageUrl(photo.image),
    alt: clampString(photo.alt, BLUEPRINT_LIMITS.altMax, label) || label,
  };
}

export function mapGoogleEventStartToDayKey(start?: {
  date?: string;
  dateTime?: string;
}): { dateKey: string; timeLabel: string; allDay: boolean } {
  if (!start) {
    return { dateKey: toIsoDateKey(new Date()), timeLabel: '', allDay: true };
  }
  if (start.date && BLUEPRINT_LIMITS.datePattern.test(start.date)) {
    return { dateKey: start.date, timeLabel: '', allDay: true };
  }
  if (start.dateTime) {
    const parsed = new Date(start.dateTime);
    if (!Number.isNaN(parsed.getTime())) {
      const dateKey = toIsoDateKey(parsed);
      const hours = String(parsed.getHours()).padStart(2, '0');
      const mins = String(parsed.getMinutes()).padStart(2, '0');
      return { dateKey, timeLabel: `${hours}:${mins}`, allDay: false };
    }
    const isoPrefix = start.dateTime.slice(0, 10);
    if (BLUEPRINT_LIMITS.datePattern.test(isoPrefix)) {
      return { dateKey: isoPrefix, timeLabel: start.dateTime.slice(11, 16), allDay: false };
    }
  }
  return { dateKey: toIsoDateKey(new Date()), timeLabel: '', allDay: true };
}

export const CATEGORY_TO_STUDIO_SLOT: Record<GarmentCategory, StudioSlot> = {
  Tops: 'top',
  Inferiores: 'bottom',
  Vestidos: 'top',
  Abrigos: 'coat',
  Calzado: 'shoes',
  Accesorios: 'accessory',
};

export function inferColorToneFromGarmentColor(
  color: GarmentColor
): 'warm' | 'neutral' | 'cool' {
  if (color === 'Beige' || color === 'Marrón') return 'warm';
  if (color === 'Negro' || color === 'Blanco') return 'neutral';
  return 'cool';
}

export function normalizeStudioSlot(raw: unknown): StudioSlot {
  if (typeof raw !== 'string') return 'accessory';
  const v = raw.trim().toLowerCase();
  if (v === 'top' || v === 'tops' || v === 'vestidos' || v === 'dress') return 'top';
  if (v === 'coat' || v === 'abrigos' || v === 'outerwear' || v === 'jacket') return 'coat';
  if (v === 'bottom' || v === 'inferiores' || v === 'pants' || v === 'skirt') return 'bottom';
  if (v === 'shoes' || v === 'calzado' || v === 'footwear') return 'shoes';
  return 'accessory';
}

export function buildStudioWardrobeCatalog(
  garments: Garment[],
  curatedItems: DrawerGarment[],
  homeZones: Pick<HomeZone, 'name' | 'kind'>[] = []
): StudioCatalogCandidate[] {
  const readyGarments = garments.filter((g) =>
    isGarmentAvailableForRecommendation(g, homeZones)
  );
  const unavailableNames = new Set(
    garments
      .filter((g) => !isGarmentAvailableForRecommendation(g, homeZones))
      .map((g) => g.name.trim().toLowerCase())
  );
  const unavailableImages = new Set(
    garments
      .filter((g) => !isGarmentAvailableForRecommendation(g, homeZones))
      .map((g) => g.image)
      .filter(Boolean)
  );

  const fromWardrobe: StudioCatalogCandidate[] = readyGarments.map((g) => ({
    id: g.id,
    name: g.name,
    category: g.category,
    slot: CATEGORY_TO_STUDIO_SLOT[g.category],
    badge: `${g.category} · ${g.color}`,
    colorTone: inferColorToneFromGarmentColor(g.color),
    colorLabel: g.color,
    brand: g.brand || 'Mi Armario',
    fabric: g.fabric || '',
    image: g.image,
    alt: g.alt || g.name,
    fromUserWardrobe: true,
  }));

  const seenNames = new Set(fromWardrobe.map((item) => item.name.trim().toLowerCase()));
  const seenImages = new Set(fromWardrobe.map((item) => item.image));

  const curatedAdditions: StudioCatalogCandidate[] = curatedItems
    .filter(
      (c) =>
        !seenNames.has(c.name.trim().toLowerCase()) &&
        !seenImages.has(c.image) &&
        !unavailableNames.has(c.name.trim().toLowerCase()) &&
        !unavailableImages.has(c.image)
    )
    .map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      slot: c.slot,
      badge: c.badge,
      colorTone: c.colorTone,
      colorLabel: c.badge.split('·')[1]?.trim() || 'Neutro',
      brand: 'Armario Cápsula',
      fabric: '',
      image: c.image,
      alt: c.alt || c.name,
      fromUserWardrobe: false,
    }));

  return [...fromWardrobe, ...curatedAdditions];
}

/**
 * Builds drawer items for StudioScreen strictly from the user's own available wardrobe garments.
 * Never injects unowned demo or curated placeholder garments.
 */
export function buildUserStudioDrawerItems(
  garments: Garment[],
  activeTab: GarmentCategory,
  homeZones: Pick<HomeZone, 'name' | 'kind'>[] = []
): DrawerGarment[] {
  return garments
    .filter(
      (g) =>
        g.category === activeTab &&
        isGarmentAvailableForRecommendation(g, homeZones)
    )
    .map((g) => ({
      id: `wb-${g.id}`,
      name: g.name,
      category: g.category,
      slot: CATEGORY_TO_STUDIO_SLOT[g.category],
      badge: `${g.category} · ${g.color}`,
      colorTone: inferColorToneFromGarmentColor(g.color),
      image: g.image,
      alt: g.alt || g.name,
    }));
}

/**
 * Garments can only be saved when at least one wardrobe/physical/virtual space exists
 * and every scanned garment is assigned to an existing space.
 */
export function canConfirmGarmentBatchSave(
  batchItems: Pick<ScannerBatchItem, 'locationName'>[],
  homeZones: Pick<HomeZone, 'name'>[]
): boolean {
  if (homeZones.length === 0 || batchItems.length === 0) return false;
  const validZoneNames = new Set(
    homeZones.map((zone) => zone.name.trim().toLowerCase()).filter(Boolean)
  );
  if (validZoneNames.size === 0) return false;
  return batchItems.every((item) =>
    validZoneNames.has((item.locationName || '').trim().toLowerCase())
  );
}

/**
 * In Virtual Try-On, "Save look to calendar" is enabled ONLY when the user has
 * at least one saved look and has explicitly selected a saved look.
 */
export function canSaveTryOnLookToCalendar(params: {
  savedLooks: Pick<SavedLook, 'id'>[];
  selectedSavedLookId: string;
  lookTab: 'saved' | 'wardrobe';
}): boolean {
  if (params.lookTab !== 'saved') return false;
  if (params.savedLooks.length === 0) return false;
  const targetId = params.selectedSavedLookId.trim();
  if (!targetId) return false;
  return params.savedLooks.some((look) => look.id === targetId);
}

export function sanitizeAiLookCompletionResponse(
  raw: unknown,
  catalog: StudioCatalogCandidate[],
  currentCanvas: CanvasGarment[] = []
): AiLookCompletionResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const summary =
    typeof obj.summary === 'string' && obj.summary.trim().length > 0
      ? obj.summary.trim().slice(0, 260)
      : '';

  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const catalogByName = new Map(
    catalog.map((c) => [c.name.trim().toLowerCase(), c])
  );
  const selectedNames = new Set(
    currentCanvas.map((item) => item.name.trim().toLowerCase())
  );
  const occupiedSlots = new Set(currentCanvas.map((item) => item.slot));

  const rawOwned = Array.isArray(obj.ownedSuggestions) ? obj.ownedSuggestions : [];
  const usedCatalogIds = new Set<string>();
  const usedSlotsInSuggestions = new Set<StudioSlot>();
  const ownedSuggestions: AiOwnedLookSuggestion[] = [];

  for (const entry of rawOwned) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const rawId = typeof item.catalogId === 'string' ? item.catalogId.trim() : '';
    const rawName = typeof item.name === 'string' ? item.name.trim().toLowerCase() : '';
    const matched = catalogById.get(rawId) || (rawName ? catalogByName.get(rawName) : undefined);
    if (!matched) continue;
    if (usedCatalogIds.has(matched.id)) continue;
    if (selectedNames.has(matched.name.trim().toLowerCase())) continue;

    // Avoid duplicating the same slot within owned suggestions unless we still need options
    if (usedSlotsInSuggestions.has(matched.slot)) continue;

    const reason =
      typeof item.reason === 'string' && item.reason.trim().length > 0
        ? item.reason.trim().slice(0, 180)
        : matched.badge;

    usedCatalogIds.add(matched.id);
    usedSlotsInSuggestions.add(matched.slot);
    ownedSuggestions.push({
      catalogId: matched.id,
      slot: matched.slot,
      name: matched.name,
      category: matched.category,
      badge: matched.badge,
      colorTone: matched.colorTone,
      image: matched.image,
      alt: matched.alt,
      reason,
    });

    if (ownedSuggestions.length >= 4) break;
  }

  // Sort owned suggestions so unfilled canvas slots appear first
  ownedSuggestions.sort((a, b) => {
    const aUnfilled = occupiedSlots.has(a.slot) ? 1 : 0;
    const bUnfilled = occupiedSlots.has(b.slot) ? 1 : 0;
    return aUnfilled - bUnfilled;
  });

  const rawShopping = Array.isArray(obj.shoppingSuggestions) ? obj.shoppingSuggestions : [];
  const shoppingSuggestions: AiShoppingSuggestion[] = [];
  for (let i = 0; i < rawShopping.length; i += 1) {
    const entry = rawShopping[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const type = typeof item.type === 'string' ? item.type.trim().slice(0, 80) : '';
    const style = typeof item.style === 'string' ? item.style.trim().slice(0, 64) : '';
    const color = typeof item.color === 'string' ? item.color.trim().slice(0, 48) : '';
    const reason = typeof item.reason === 'string' ? item.reason.trim().slice(0, 180) : '';
    if (!type || !style || !color) continue;

    shoppingSuggestions.push({
      id: `buy-${i + 1}`,
      slot: normalizeStudioSlot(item.slot),
      type,
      style,
      color,
      reason: reason || `${style} · ${color}`,
    });

    if (shoppingSuggestions.length >= 4) break;
  }

  return {
    summary,
    ownedSuggestions,
    shoppingSuggestions,
  };
}

export function mergeOwnedSuggestionIntoCanvas(
  currentCanvas: CanvasGarment[],
  suggestion: AiOwnedLookSuggestion
): CanvasGarment[] {
  const nextItem: CanvasGarment = {
    id: `canvas-${suggestion.slot}`,
    slot: suggestion.slot,
    name: suggestion.name,
    badge: suggestion.badge,
    colorTone: suggestion.colorTone,
    image: suggestion.image,
    alt: suggestion.alt,
  };

  const exists = currentCanvas.some((c) => c.slot === suggestion.slot);
  if (!exists) {
    return [...currentCanvas, nextItem];
  }
  return currentCanvas.map((c) => (c.slot === suggestion.slot ? nextItem : c));
}

export function mergeAllOwnedSuggestionsIntoCanvas(
  currentCanvas: CanvasGarment[],
  suggestions: AiOwnedLookSuggestion[]
): CanvasGarment[] {
  let next = [...currentCanvas];
  for (const s of suggestions) {
    next = mergeOwnedSuggestionIntoCanvas(next, s);
  }
  return next;
}

export function getSwatchColorHex(colorName: string): string {
  const normalized = colorName.trim().toLowerCase();
  if (/negro|black|nero|charcoal|carbon|antracit/.test(normalized)) return '#18181b';
  if (/blanco|white|bianco|ivory|marfil|off-white/.test(normalized)) return '#f5f5f4';
  if (/camel|tan|cognac|coñac|cuoio|terracot|arena|sand|khaki|beige|cream|crema|avena|oat/.test(normalized)) {
    return '#d6bc97';
  }
  if (/marrón|marron|brown|marrone|espresso|chocolate|café|caffè/.test(normalized)) {
    return '#6b4423';
  }
  if (/oro|gold|dorado/.test(normalized)) return '#d4af37';
  if (/plata|silver|argento|gris|grey|gray|grigio/.test(normalized)) return '#94a3b8';
  if (/burdeos|burgundy|bordeaux|vino|granate|rojo|red|rosso/.test(normalized)) {
    return '#7f1d1d';
  }
  if (/azul|blue|blu|navy|marino|indigo|índigo|denim|celeste/.test(normalized)) {
    return '#1d4ed8';
  }
  if (/verde|green|oliva|olive|esmeralda|emerald|salvia|sage|bosque/.test(normalized)) {
    return '#15803d';
  }
  if (/rosa|pink|blush|cipria/.test(normalized)) return '#f472b6';
  if (/morado|lila|purple|viola|ciruela|plum/.test(normalized)) return '#6d28d9';
  return '#4b41e1';
}

export interface PastPeriodLookMatch {
  title: string;
  date: string;
  occasion: string;
  garmentNames: string[];
  matchReason: 'same_date' | 'same_period' | 'saved_season';
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / 86_400_000);
}

export function getSeasonalPeriodLabel(date: Date, language: LanguageCode): string {
  const monthNames: Record<LanguageCode, string[]> = {
    es: [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ],
    en: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ],
    it: [
      'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
      'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
    ],
  };

  const m = date.getMonth();
  const seasonByLang: Record<LanguageCode, [string, string, string, string]> = {
    es: ['Invierno', 'Primavera', 'Verano', 'Otoño'],
    en: ['Winter', 'Spring', 'Summer', 'Autumn'],
    it: ['Inverno', 'Primavera', 'Estate', 'Autunno'],
  };
  const seasonIdx = m === 11 || m <= 1 ? 0 : m <= 4 ? 1 : m <= 7 ? 2 : 3;
  return `${seasonByLang[language][seasonIdx]} · ${monthNames[language][m]}`;
}

export function findPastLooksForSamePeriod(
  calendarOutfits: CalendarOutfitEntry[],
  savedLooks: SavedLook[],
  referenceDate: Date = new Date()
): PastPeriodLookMatch[] {
  const todayIso = toIsoDateKey(referenceDate);
  const targetMonthDay = todayIso.slice(5); // MM-DD
  const targetMonth = referenceDate.getMonth();
  const targetDayOfYear = getDayOfYear(referenceDate);

  const calendarScored: Array<{ score: number; match: PastPeriodLookMatch }> = [];

  for (const entry of calendarOutfits) {
    if (!BLUEPRINT_LIMITS.datePattern.test(entry.date)) continue;
    // Only past or today's recorded outfits count as historical reference
    if (entry.date > todayIso) continue;
    const parsed = new Date(`${entry.date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) continue;

    const entryMonthDay = entry.date.slice(5);
    const entryMonth = parsed.getMonth();
    const rawDiff = Math.abs(getDayOfYear(parsed) - targetDayOfYear);
    const circularDiff = Math.min(rawDiff, 365 - rawDiff);

    if (entryMonthDay === targetMonthDay && entry.date < todayIso) {
      calendarScored.push({
        score: 3,
        match: {
          title: entry.title,
          date: entry.date,
          occasion: entry.occasion,
          garmentNames: entry.garmentNames,
          matchReason: 'same_date',
        },
      });
    } else if (entryMonth === targetMonth || circularDiff <= 30) {
      calendarScored.push({
        score: entry.date === todayIso ? 1 : 2,
        match: {
          title: entry.title,
          date: entry.date,
          occasion: entry.occasion,
          garmentNames: entry.garmentNames,
          matchReason: 'same_period',
        },
      });
    }
  }

  calendarScored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.match.date.localeCompare(a.match.date);
  });

  const matches: PastPeriodLookMatch[] = calendarScored
    .slice(0, 6)
    .map((x) => x.match);

  // Also include saved looks matching the current seasonal month/period
  const seenTitles = new Set(matches.map((m) => m.title.trim().toLowerCase()));
  for (const look of savedLooks) {
    const cleanTitle = look.title.trim();
    if (!cleanTitle || seenTitles.has(cleanTitle.toLowerCase())) continue;
    const savedIso = look.savedAt ? look.savedAt.slice(0, 10) : '';
    const savedMonth = BLUEPRINT_LIMITS.datePattern.test(savedIso)
      ? new Date(`${savedIso}T00:00:00`).getMonth()
      : targetMonth;
    const isNearPeriod =
      savedMonth === targetMonth || Math.abs(savedMonth - targetMonth) <= 1;
    if (isNearPeriod || matches.length < 4) {
      matches.push({
        title: cleanTitle,
        date: savedIso || todayIso,
        occasion: look.occasion,
        garmentNames: Array.isArray(look.items) ? look.items.map((i) => i.name) : [],
        matchReason: 'saved_season',
      });
      seenTitles.add(cleanTitle.toLowerCase());
    }
    if (matches.length >= 8) break;
  }

  return matches;
}

export function getSavedLooksWithLastUsed(
  savedLooks: SavedLook[],
  calendarOutfits: CalendarOutfitEntry[],
  referenceDate: Date = new Date()
): SavedLookWithLastUsed[] {
  const todayIso = toIsoDateKey(referenceDate);

  return savedLooks.map((look) => {
    const normalizedLookTitle = look.title.trim().toLowerCase();
    const lookItemNames = new Set(
      (Array.isArray(look.items) ? look.items : [])
        .map((item) => item.name.trim().toLowerCase())
        .filter(Boolean)
    );

    const matchedDates: string[] = [];
    for (const entry of calendarOutfits) {
      if (
        !BLUEPRINT_LIMITS.datePattern.test(entry.date) ||
        entry.date > todayIso ||
        entry.usageStatus === 'declined'
      ) {
        continue;
      }
      const sameTitle =
        normalizedLookTitle.length > 0 &&
        entry.title.trim().toLowerCase() === normalizedLookTitle;

      let garmentMatch = false;
      if (!sameTitle && lookItemNames.size > 0 && Array.isArray(entry.garmentNames)) {
        const overlapCount = entry.garmentNames.filter((n) =>
          lookItemNames.has(n.trim().toLowerCase())
        ).length;
        const requiredOverlap = lookItemNames.size === 1 ? 1 : 2;
        garmentMatch = overlapCount >= requiredOverlap;
      }

      if (sameTitle || garmentMatch) {
        matchedDates.push(entry.date);
      }
    }

    matchedDates.sort((a, b) => b.localeCompare(a));

    return {
      ...look,
      lastUsedDate: matchedDates[0] ?? null,
      usageCount: matchedDates.length,
    };
  });
}

export function sanitizeAnalyticsAiIdeasResponse(
  raw: unknown,
  garments: Garment[]
): AnalyticsAiIdeasResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const contextNote =
    typeof obj.contextNote === 'string' && obj.contextNote.trim()
      ? obj.contextNote.trim().slice(0, 220)
      : '';

  const garmentById = new Map(garments.map((g) => [g.id, g]));
  const rawIdeas = Array.isArray(obj.ideas) ? obj.ideas : [];
  const ideas: AnalyticsAiLookIdea[] = [];

  for (let i = 0; i < rawIdeas.length; i += 1) {
    const entry = rawIdeas[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 80) : '';
    const subtitle = typeof item.subtitle === 'string' ? item.subtitle.trim().slice(0, 140) : '';
    const weatherReason =
      typeof item.weatherReason === 'string' ? item.weatherReason.trim().slice(0, 180) : '';
    const historyReason =
      typeof item.historyReason === 'string' ? item.historyReason.trim().slice(0, 180) : '';
    if (!title) continue;

    const requestedIds = Array.isArray(item.garmentIds)
      ? item.garmentIds.filter((id): id is string => typeof id === 'string')
      : [];
    const matchedGarments: Garment[] = [];
    const usedIds = new Set<string>();

    for (const id of requestedIds) {
      const g = garmentById.get(id.trim());
      if (g && !usedIds.has(g.id)) {
        usedIds.add(g.id);
        matchedGarments.push(g);
      }
      if (matchedGarments.length >= 3) break;
    }

    if (matchedGarments.length === 0 && garments.length > 0) {
      const startOffset = (i * 2) % garments.length;
      for (let k = 0; k < Math.min(3, garments.length); k += 1) {
        const g = garments[(startOffset + k) % garments.length];
        if (!usedIds.has(g.id)) {
          usedIds.add(g.id);
          matchedGarments.push(g);
        }
      }
    }

    ideas.push({
      id: `idea-${i + 1}`,
      title,
      subtitle: subtitle || matchedGarments.map((g) => g.name).join(' · '),
      weatherReason,
      historyReason,
      garmentIds: matchedGarments.map((g) => g.id),
      images: matchedGarments.map((g) => ({ src: g.image, alt: g.alt || g.name })),
    });

    if (ideas.length >= 2) break;
  }

  return {
    contextNote,
    ideas,
  };
}

export function isNeutralVtonPhoto(photo: VtonPhoto): boolean {
  const label = photo.label.toLowerCase();
  const alt = photo.alt.toLowerCase();
  return (
    alt.startsWith('neutral:') ||
    label.includes('[neutro]') ||
    label.includes('[neutral]') ||
    label.includes('neutr')
  );
}

export function createUploadedVtonPhoto(params: {
  id?: string;
  label?: string;
  imageDataUrl: string;
  isNeutralBase?: boolean;
  index?: number;
}): VtonPhoto {
  const num = params.index ?? 1;
  const rawLabel = (params.label || '').trim();
  const baseLabel =
    rawLabel ||
    (params.isNeutralBase
      ? `Persona neutra (${num})`
      : `Foto Probador (${num})`);
  const cleanLabel = baseLabel.slice(0, BLUEPRINT_LIMITS.nameMax);
  const id = sanitizeFirestoreId(
    params.id || `vton-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    'vton'
  );
  const alt = (
    params.isNeutralBase ? `neutral:${cleanLabel}` : cleanLabel
  ).slice(0, BLUEPRINT_LIMITS.altMax);

  return {
    id,
    label: cleanLabel,
    image: params.imageDataUrl,
    alt,
  };
}

export function sanitizeTryOnLookFitResponse(raw: unknown): TryOnLookFitResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawScore = Number(obj.overallFitScore);
  const overallFitScore = Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 88;
  const fitVerdict =
    typeof obj.fitVerdict === 'string' && obj.fitVerdict.trim()
      ? obj.fitVerdict.trim().slice(0, 600)
      : '';
  const stylingTip =
    typeof obj.stylingTip === 'string' && obj.stylingTip.trim()
      ? obj.stylingTip.trim().slice(0, 360)
      : '';

  const rawNotes = Array.isArray(obj.garmentFitNotes) ? obj.garmentFitNotes : [];
  const garmentFitNotes: Array<{ garmentName: string; note: string }> = [];
  for (const entry of rawNotes) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const garmentName =
      typeof item.garmentName === 'string' ? item.garmentName.trim().slice(0, 80) : '';
    const note = typeof item.note === 'string' ? item.note.trim().slice(0, 260) : '';
    if (garmentName && note) {
      garmentFitNotes.push({ garmentName, note });
    }
    if (garmentFitNotes.length >= 6) break;
  }

  return {
    overallFitScore,
    fitVerdict,
    garmentFitNotes,
    stylingTip,
  };
}

export function buildTryOnCompareCandidates(
  vtonPhotos: VtonPhoto[],
  savedLooks: SavedLook[]
): TryOnCompareCandidate[] {
  const fromPhotos: TryOnCompareCandidate[] = vtonPhotos.map((photo) => {
    const neutral = isNeutralVtonPhoto(photo);
    return {
      key: `photo:${photo.id}`,
      kind: 'photo',
      title: photo.label,
      subtitle: neutral ? 'Base neutra' : 'Foto de look',
      image: photo.image,
      alt: photo.alt || photo.label,
      isNeutralBase: neutral,
      pieceNames: [],
      pieceImages: [],
    };
  });

  const fromLooks: TryOnCompareCandidate[] = savedLooks
    .filter((look) => Array.isArray(look.items) && look.items.length > 0 && Boolean(look.items[0]?.image))
    .map((look) => {
      const items = look.items ?? [];
      return {
        key: `look:${look.id}`,
        kind: 'look',
        title: look.title,
        subtitle: look.occasion || 'Look guardado',
        image: items[0].image,
        alt: items[0].alt || look.title,
        occasion: look.occasion,
        harmonyScore: look.harmonyScore,
        pieceNames: items.map((i) => i.name).filter(Boolean),
        pieceImages: items
          .filter((i) => Boolean(i.image))
          .slice(0, 4)
          .map((i) => ({ src: i.image, alt: i.alt || i.name })),
      };
    });

  return [...fromPhotos, ...fromLooks];
}

export function resolveDefaultComparePair(
  candidates: TryOnCompareCandidate[]
): { leftKey: string; rightKey: string } {
  if (candidates.length === 0) {
    return { leftKey: '', rightKey: '' };
  }
  if (candidates.length === 1) {
    return { leftKey: candidates[0].key, rightKey: '' };
  }
  return {
    leftKey: candidates[0].key,
    rightKey: candidates[1].key,
  };
}

export function sanitizeTryOnComparisonResponse(raw: unknown): TryOnComparisonAiResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawWinner = typeof obj.winner === 'string' ? obj.winner.trim().toUpperCase() : '';
  const winner: 'A' | 'B' | 'tie' =
    rawWinner === 'A' ? 'A' : rawWinner === 'B' ? 'B' : 'tie';

  const winnerLabel =
    typeof obj.winnerLabel === 'string' && obj.winnerLabel.trim()
      ? obj.winnerLabel.trim().slice(0, 80)
      : winner === 'A'
        ? 'Look A'
        : winner === 'B'
          ? 'Look B'
          : 'Empate';

  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim().slice(0, 500)
      : 'Comparativa equilibrada entre ambas opciones.';

  const sanitizeStrengths = (val: unknown): string[] => {
    if (!Array.isArray(val)) return [];
    return val
      .filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
      .map((entry) => entry.trim().slice(0, 180))
      .slice(0, 3);
  };

  const recommendation =
    typeof obj.recommendation === 'string' && obj.recommendation.trim()
      ? obj.recommendation.trim().slice(0, 340)
      : '';

  return {
    winner,
    winnerLabel,
    summary,
    lookAStrengths: sanitizeStrengths(obj.lookAStrengths),
    lookBStrengths: sanitizeStrengths(obj.lookBStrengths),
    recommendation,
  };
}

export function resolvePreferredCalendarId(
  calendars: Pick<GoogleCalendarItem, 'id' | 'primary'>[],
  preferredId?: string | null
): string {
  const cleanPreferred = typeof preferredId === 'string' ? preferredId.trim() : '';
  if (cleanPreferred && calendars.some((cal) => cal.id === cleanPreferred)) {
    return cleanPreferred;
  }
  const primary = calendars.find((cal) => cal.primary)?.id;
  if (primary) return primary;
  if (calendars[0]?.id) return calendars[0].id;
  return cleanPreferred || 'primary';
}

export function sanitizeConnectedGoogleProfile(
  raw: unknown
): ConnectedGoogleCalendarProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const email = typeof obj.email === 'string' ? obj.email.trim().slice(0, 180) : '';
  if (!email) return null;
  const displayName =
    typeof obj.displayName === 'string' && obj.displayName.trim()
      ? obj.displayName.trim().slice(0, 120)
      : email.split('@')[0] || email;
  const photoURL =
    typeof obj.photoURL === 'string' &&
    /^https?:\/\//i.test(obj.photoURL.trim()) &&
    obj.photoURL.trim().length <= 512
      ? obj.photoURL.trim()
      : undefined;
  const selectedCalendarId =
    typeof obj.selectedCalendarId === 'string' && obj.selectedCalendarId.trim()
      ? obj.selectedCalendarId.trim().slice(0, 200)
      : 'primary';

  // Strictly returns ONLY non-sensitive profile metadata (never OAuth tokens)
  return {
    email,
    displayName,
    ...(photoURL ? { photoURL } : {}),
    selectedCalendarId,
  };
}

export function buildCalendarMonthCacheKey(
  calendarId: string,
  year: number,
  month: number
): string {
  const cleanId = calendarId.trim() || 'primary';
  return `${cleanId}::${year}-${String(month + 1).padStart(2, '0')}`;
}

export interface FirebaseUserLike {
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  providerData?: Array<{ providerId?: string | null; email?: string | null }>;
}

export function isGoogleAuthenticatedFirebaseUser(
  firebaseUser: FirebaseUserLike | null | undefined
): boolean {
  if (!firebaseUser || !Array.isArray(firebaseUser.providerData)) return false;
  return firebaseUser.providerData.some((p) => p?.providerId === 'google.com');
}

export function deriveGoogleProfileFromFirebaseUser(
  firebaseUser: FirebaseUserLike | null | undefined,
  existingProfile: ConnectedGoogleCalendarProfile | null
): ConnectedGoogleCalendarProfile | null {
  if (!firebaseUser || !isGoogleAuthenticatedFirebaseUser(firebaseUser)) {
    return existingProfile;
  }
  const fbEmail = typeof firebaseUser.email === 'string' ? firebaseUser.email.trim() : '';
  if (!fbEmail) return existingProfile;

  // Preserve a distinct linked Google Calendar account if the user explicitly switched profiles
  if (
    existingProfile &&
    existingProfile.email.trim().toLowerCase() !== fbEmail.toLowerCase()
  ) {
    return existingProfile;
  }

  return sanitizeConnectedGoogleProfile({
    email: fbEmail,
    displayName:
      existingProfile?.displayName ||
      firebaseUser.displayName ||
      fbEmail.split('@')[0] ||
      fbEmail,
    photoURL: existingProfile?.photoURL || firebaseUser.photoURL || undefined,
    selectedCalendarId: existingProfile?.selectedCalendarId || 'primary',
  });
}

export function resolveConnectedCalendarLoginHint(
  connectedGoogleProfile: ConnectedGoogleCalendarProfile | null,
  firebaseUser: FirebaseUserLike | null | undefined,
  explicitlyDisconnected = false
): string | null {
  if (explicitlyDisconnected) return null;
  const profileEmail = connectedGoogleProfile?.email?.trim();
  if (profileEmail) return profileEmail;
  if (isGoogleAuthenticatedFirebaseUser(firebaseUser)) {
    const fbEmail = firebaseUser?.email?.trim();
    if (fbEmail) return fbEmail;
  }
  return null;
}

export function isGooglePopupIgnorableError(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code.toLowerCase()
      : '';
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
        ? err.toLowerCase()
        : '';

  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/unauthorized-domain' ||
    msg.includes('popup-blocked') ||
    msg.includes('popup-closed-by-user') ||
    msg.includes('cancelled-popup-request') ||
    msg.includes('unauthorized-domain')
  );
}

export function formatGoogleAuthErrorMessage(err: unknown, language: LanguageCode): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code.toLowerCase()
      : '';
  const msg =
    err instanceof Error
      ? err.message.toLowerCase()
      : typeof err === 'string'
        ? err.toLowerCase()
        : '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    msg.includes('popup-closed-by-user') ||
    msg.includes('cancelled-popup-request')
  ) {
    if (language === 'it') {
      return 'La finestra di accesso Google è stata chiusa prima di completare il login. Riprova e completa la selezione dell’account nella finestra popup.';
    }
    if (language === 'en') {
      return 'The Google sign-in popup closed before finishing. Please try again and complete account selection in the popup.';
    }
    return 'La ventana de Google se cerró antes de completar el acceso. Inténtalo de nuevo y termina de elegir tu cuenta en la ventana emergente.';
  }

  if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
    if (language === 'it') {
      return 'Il browser ha bloccato il popup di Google. Consenti i popup per questo sito e riprova.';
    }
    if (language === 'en') {
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    }
    return 'El navegador bloqueó la ventana emergente de Google. Permite los popups para este sitio e inténtalo de nuevo.';
  }

  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    if (language === 'it') {
      return 'Questo dominio non è autorizzato nelle impostazioni di Firebase Authentication.';
    }
    if (language === 'en') {
      return 'This domain is not authorized in Firebase Authentication settings.';
    }
    return 'Este dominio no está autorizado en la configuración de Firebase Authentication.';
  }

  if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
    if (language === 'it') {
      return 'Errore di rete durante l’accesso con Google. Verifica la connessione e riprova.';
    }
    if (language === 'en') {
      return 'Network error during Google sign-in. Check your connection and try again.';
    }
    return 'Error de red al iniciar sesión con Google. Comprueba tu conexión e inténtalo de nuevo.';
  }

  if (language === 'it') {
    return 'Impossibile completare l’accesso con Google in questo momento. Riprova.';
  }
  if (language === 'en') {
    return 'Could not complete Google sign-in right now. Please try again.';
  }
  return 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.';
}

export function isGoogleCalendarInsufficientScopeError(
  status: number,
  bodyText: string
): boolean {
  if (status !== 403) return false;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('insufficient authentication scopes') ||
    lower.includes('insufficientpermissions') ||
    lower.includes('access_token_scope_insufficient') ||
    lower.includes('insufficient permission')
  );
}

export function formatCalendarErrorMessage(
  err: unknown,
  language: LanguageCode
): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  const status =
    err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 0;

  if (
    status === 403 &&
    (lower.includes('insufficient') ||
      lower.includes('scope') ||
      lower.includes('permission'))
  ) {
    if (language === 'it') {
      return 'Mancano i permessi di Google Calendar per questo account. Tocca "Riprendi sincronizzazione Google" e accetta l’accesso al calendario nella finestra di Google.';
    }
    if (language === 'en') {
      return 'Google Calendar permissions are missing for this session. Tap "Resume Google sync" and grant Calendar access in the Google prompt.';
    }
    return 'Faltan permisos de Google Calendar en esta sesión. Pulsa "Reanudar sincronización con Google" y acepta el acceso al calendario en la ventana de Google.';
  }

  if (status === 401 || lower.includes('session expired')) {
    if (language === 'it') {
      return 'La sessione di Google Calendar è scaduta. Riconnetti il tuo account Google per sincronizzare.';
    }
    if (language === 'en') {
      return 'Your Google Calendar session expired. Reconnect your Google account to sync.';
    }
    return 'La sesión de Google Calendar ha caducado. Vuelve a conectar tu cuenta de Google para sincronizar.';
  }

  return raw || 'Google Calendar error';
}

export function resolveGarmentIdsFromNames(
  garmentNames: string[],
  garments: Pick<Garment, 'id' | 'name'>[]
): string[] {
  const byLowerName = new Map<string, string>();
  for (const g of garments) {
    const key = g.name.trim().toLowerCase();
    if (key && !byLowerName.has(key)) {
      byLowerName.set(key, g.id);
    }
  }
  const resolved = new Set<string>();
  for (const rawName of garmentNames) {
    const id = byLowerName.get(rawName.trim().toLowerCase());
    if (id) resolved.add(id);
  }
  return Array.from(resolved);
}

export interface CalendarSavedLookDraft {
  title: string;
  occasion: string;
  notes: string;
  garmentNames: string[];
  garmentIds: string[];
  image?: string;
}

export function buildCalendarEntryDraftFromSavedLook(
  look: SavedLook,
  garments: Pick<Garment, 'id' | 'name'>[],
  occasionOptions: readonly string[] = ['Trabajo', 'Casual', 'Noche', 'Viaje', 'Evento']
): CalendarSavedLookDraft {
  const rawItems = Array.isArray(look.items) ? look.items : [];
  const garmentNames = Array.from(
    new Set(
      rawItems
        .map((item) => (typeof item.name === 'string' ? item.name.trim() : ''))
        .filter(Boolean)
    )
  );
  const garmentIds = resolveGarmentIdsFromNames(garmentNames, garments);
  const image = rawItems.find((item) => typeof item.image === 'string' && item.image.trim())?.image;

  const rawOccasion = typeof look.occasion === 'string' ? look.occasion.trim() : '';
  const lowerOccasion = rawOccasion.toLowerCase();
  const matchedOption = occasionOptions.find((opt) =>
    lowerOccasion.includes(opt.toLowerCase())
  );
  const occasion =
    matchedOption ||
    (/oficina|ufficio|work|lavoro|reuni/.test(lowerOccasion)
      ? occasionOptions[0] ?? 'Trabajo'
      : /cena|sera|night|festa|fiesta|party/.test(lowerOccasion)
        ? occasionOptions.find((o) => o === 'Noche') ?? 'Noche'
        : /viag|trip|travel/.test(lowerOccasion)
          ? occasionOptions.find((o) => o === 'Viaje') ?? 'Viaje'
          : occasionOptions.find((o) => o === 'Casual') ?? occasionOptions[0] ?? 'Casual');

  return {
    title: look.title.trim() || 'Look guardado',
    occasion,
    notes: rawOccasion && rawOccasion !== occasion ? rawOccasion : '',
    garmentNames,
    garmentIds,
    image,
  };
}

/**
 * Returns past calendar looks (strictly earlier than todayIso, i.e., starting the day after the look's date)
 * whose usage confirmation is still pending.
 */
export function getPendingCalendarLookConfirmations(
  calendarOutfits: CalendarOutfitEntry[],
  referenceDate: Date = new Date()
): CalendarOutfitEntry[] {
  const todayIso = toIsoDateKey(referenceDate);
  return calendarOutfits
    .filter(
      (entry) =>
        BLUEPRINT_LIMITS.datePattern.test(entry.date) &&
        entry.date < todayIso &&
        (entry.usageStatus ?? 'pending') === 'pending'
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Returns ended trips (endDate < todayIso) that contain packed items and have not yet been reviewed for garment usage.
 */
export function getPendingTripUsageConfirmations(
  trips: TripPlan[],
  referenceDate: Date = new Date()
): TripPlan[] {
  const todayIso = toIsoDateKey(referenceDate);
  return trips
    .filter(
      (trip) =>
        isTripPast(trip, todayIso) &&
        (trip.usageReviewStatus ?? 'pending') === 'pending' &&
        trip.items.some((item) => item.packed)
    )
    .sort((a, b) => b.endDate.localeCompare(a.endDate));
}

/**
 * Computes the read-only wear count for each garment strictly from:
 * 1) Confirmed past calendar looks (date < todayIso && usageStatus === 'confirmed')
 * 2) Confirmed ended trips (endDate < todayIso && usageReviewStatus === 'confirmed', summing item.wornCount)
 */
export function computeGarmentUsesMap(
  garments: Pick<Garment, 'id' | 'name'>[],
  calendarOutfits: CalendarOutfitEntry[],
  trips: TripPlan[],
  referenceDate: Date = new Date()
): Record<string, number> {
  const todayIso = toIsoDateKey(referenceDate);
  const counts: Record<string, number> = {};
  const nameToId = new Map<string, string>();

  for (const g of garments) {
    counts[g.id] = 0;
    const key = g.name.trim().toLowerCase();
    if (key && !nameToId.has(key)) {
      nameToId.set(key, g.id);
    }
  }

  for (const entry of calendarOutfits) {
    if (
      !BLUEPRINT_LIMITS.datePattern.test(entry.date) ||
      entry.date >= todayIso ||
      entry.usageStatus !== 'confirmed'
    ) {
      continue;
    }

    const matchedIds = new Set<string>();
    if (Array.isArray(entry.garmentIds)) {
      for (const id of entry.garmentIds) {
        if (id in counts) {
          matchedIds.add(id);
        }
      }
    }
    if (Array.isArray(entry.garmentNames)) {
      for (const rawName of entry.garmentNames) {
        const id = nameToId.get(rawName.trim().toLowerCase());
        if (id && id in counts) {
          matchedIds.add(id);
        }
      }
    }

    for (const gid of matchedIds) {
      counts[gid] += 1;
    }
  }

  for (const trip of trips) {
    if (!isTripPast(trip, todayIso) || trip.usageReviewStatus !== 'confirmed') {
      continue;
    }

    for (const item of trip.items) {
      if (!item.packed) continue;
      const worn =
        typeof item.wornCount === 'number' && Number.isFinite(item.wornCount) && item.wornCount > 0
          ? Math.min(365, Math.round(item.wornCount))
          : 0;
      if (worn <= 0) continue;

      const matchedId =
        item.garmentId && item.garmentId in counts
          ? item.garmentId
          : nameToId.get(item.name.trim().toLowerCase());

      if (matchedId && matchedId in counts) {
        counts[matchedId] += worn;
      }
    }
  }

  return counts;
}

export function applyComputedUsesToGarments(
  garments: Garment[],
  calendarOutfits: CalendarOutfitEntry[],
  trips: TripPlan[],
  referenceDate: Date = new Date()
): Garment[] {
  const usesMap = computeGarmentUsesMap(garments, calendarOutfits, trips, referenceDate);
  return garments.map((g) => ({
    ...g,
    uses: usesMap[g.id] ?? 0,
  }));
}

export interface GarmentAnalyticsBreakdownRow {
  id: string;
  name: string;
  location: string;
  image: string;
  alt: string;
  price: number;
  calendarUses: number;
  tripUses: number;
  totalUses: number;
  cpw: number | null;
  amortizedValue: number;
}

export interface WardrobeAnalyticsBreakdown {
  totalGarments: number;
  usedGarments: number;
  unusedGarments: number;
  usagePercent: number;
  confirmedCalendarLooksCount: number;
  confirmedTripsCount: number;
  totalValue: number;
  totalUses: number;
  avgPurchasePrice: number;
  avgCpwValue: number;
  avgCpw: string;
  cpwDeltaPercent: number;
  repeatWearValue: number;
  recoveredFromSales: number;
  disposedRecoveredCount: number;
  monthlySavings: number;
  garmentRows: GarmentAnalyticsBreakdownRow[];
}

export function computeWardrobeAnalyticsBreakdown(
  garments: Garment[],
  baseOffsets: Record<string, number>,
  calendarOutfits: CalendarOutfitEntry[] = [],
  trips: TripPlan[] = [],
  disposedGarments: DisposedGarmentRecord[] = [],
  extraUsedCount = 0,
  referenceDate: Date = new Date()
): WardrobeAnalyticsBreakdown {
  const metrics = calculateWardrobeMetrics(
    garments,
    baseOffsets,
    extraUsedCount,
    disposedGarments
  );
  const todayIso = toIsoDateKey(referenceDate);
  const calendarUsesMap = computeGarmentUsesMap(
    garments,
    calendarOutfits,
    [],
    referenceDate
  );
  const tripUsesMap = computeGarmentUsesMap(
    garments,
    [],
    trips,
    referenceDate
  );

  const confirmedCalendarLooksCount = calendarOutfits.filter(
    (entry) =>
      BLUEPRINT_LIMITS.datePattern.test(entry.date) &&
      entry.date < todayIso &&
      entry.usageStatus === 'confirmed'
  ).length;

  const confirmedTripsCount = trips.filter(
    (trip) =>
      isTripPast(trip, todayIso) && trip.usageReviewStatus === 'confirmed'
  ).length;

  const realExtraUses = Math.max(0, extraUsedCount);
  const repeatWearValue =
    garments.reduce((sum, g) => {
      const p = Math.max(0, Number.isFinite(g.price) ? g.price : 0);
      const u = Math.max(0, Number.isFinite(g.uses) ? g.uses : 0);
      return sum + (u > 1 ? p * (1 - 1 / u) : 0);
    }, 0) +
    realExtraUses * metrics.avgCpwValue;

  const disposedRecoveredCount = disposedGarments.filter(
    (r) => Number.isFinite(r.recoveredAmount) && r.recoveredAmount > 0
  ).length;

  const avgPurchasePrice =
    metrics.totalGarments > 0 ? metrics.totalValue / metrics.totalGarments : 0;

  const garmentRows: GarmentAnalyticsBreakdownRow[] = garments.map((g) => {
    const price = Math.max(0, Number.isFinite(g.price) ? g.price : 0);
    const totalUses = Math.max(0, Number.isFinite(g.uses) ? g.uses : 0);
    const calendarUses = calendarUsesMap[g.id] ?? 0;
    const tripUses = tripUsesMap[g.id] ?? 0;
    const cpw = totalUses > 0 ? price / totalUses : null;
    const amortizedValue = totalUses > 1 ? price * (1 - 1 / totalUses) : 0;

    return {
      id: g.id,
      name: g.name,
      location: g.location,
      image: g.image,
      alt: g.alt || g.name,
      price: Math.round(price * 100) / 100,
      calendarUses,
      tripUses,
      totalUses,
      cpw,
      amortizedValue: Math.round(amortizedValue * 100) / 100,
    };
  });

  return {
    totalGarments: metrics.totalGarments,
    usedGarments: metrics.usedGarments,
    unusedGarments: Math.max(0, metrics.totalGarments - metrics.usedGarments),
    usagePercent: metrics.usagePercent,
    confirmedCalendarLooksCount,
    confirmedTripsCount,
    totalValue: metrics.totalValue,
    totalUses: metrics.totalUses,
    avgPurchasePrice: Math.round(avgPurchasePrice * 100) / 100,
    avgCpwValue: metrics.avgCpwValue,
    avgCpw: metrics.avgCpw,
    cpwDeltaPercent: metrics.cpwDeltaPercent,
    repeatWearValue: Math.round(repeatWearValue * 100) / 100,
    recoveredFromSales: metrics.recoveredFromSales,
    disposedRecoveredCount,
    monthlySavings: metrics.monthlySavings,
    garmentRows,
  };
}

export const GUEST_TRIAL_GARMENT_LIMIT = 3;

export interface GuestTrialStatus {
  active: boolean;
  limit: number;
  used: number;
  remaining: number;
  limitReached: boolean;
}

export function getGuestTrialStatus(
  isGuestMode: boolean,
  registered: boolean,
  guestCatalogedCount: number
): GuestTrialStatus {
  const active = isGuestMode && !registered;
  const safeUsed = Math.max(0, Math.round(Number.isFinite(guestCatalogedCount) ? guestCatalogedCount : 0));
  const remaining = Math.max(0, GUEST_TRIAL_GARMENT_LIMIT - safeUsed);
  return {
    active,
    limit: GUEST_TRIAL_GARMENT_LIMIT,
    used: safeUsed,
    remaining,
    limitReached: active && remaining === 0,
  };
}

const LENT_RE = /prestado|prestato|lent|loan/i;
const LAUNDRY_LOC_RE = /lavander[ií]a|laundry|biancheria|lavaggio/i;
const LAUNDRY_SUB_RE = /lavander[ií]a|laundry|biancheria|lavaggio|cesta/i;
const DRYCLEAN_RE = /tintorer[ií]a|tintoria|dry.?clean/i;
const STORAGE_LOC_RE = /caja|temporada|trastero|almac[eé]n|storage|scatola|deposito|fuori stagione/i;
const STORAGE_SUB_RE = /trastero|buhardilla|altillo|cantina|scatola|storage|box/i;
const EXPLICIT_CLOSET_RE = /armario|guardaroba|vestidor|closet|wardrobe|habitaci[oó]n|cabina|stanza|bedroom|dormitorio/i;

export function classifyGarmentAvailability(
  garment: Pick<Garment, 'location' | 'subLocation'>,
  homeZones: Pick<HomeZone, 'name' | 'kind'>[] = []
): GarmentAvailabilityInfo {
  const locRaw = (garment.location || '').trim();
  const subRaw = (garment.subLocation || '').trim();
  const locLower = locRaw.toLowerCase();
  const subLower = subRaw.toLowerCase();
  const matchedZone = homeZones.find((z) => z.name.trim().toLowerCase() === locLower);

  if (LENT_RE.test(locLower)) {
    return {
      kind: 'lent',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Prestado',
      icon: 'handshake',
    };
  }

  if (LAUNDRY_LOC_RE.test(locLower)) {
    return {
      kind: 'laundry',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Lavandería',
      icon: 'local_laundry_service',
    };
  }

  if (DRYCLEAN_RE.test(locLower)) {
    return {
      kind: 'dryclean',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Tintorería',
      icon: 'dry_cleaning',
    };
  }

  if (matchedZone?.kind === 'almacenaje' || STORAGE_LOC_RE.test(locLower)) {
    return {
      kind: 'storage',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Caja Temporada',
      icon: 'inventory_2',
    };
  }

  if (matchedZone?.kind === 'cuidado') {
    if (LENT_RE.test(subLower)) {
      return {
        kind: 'lent',
        availableForRecommendation: false,
        badgeLabel: subRaw || locRaw || 'Prestado',
        icon: 'handshake',
      };
    }
    if (DRYCLEAN_RE.test(subLower)) {
      return {
        kind: 'dryclean',
        availableForRecommendation: false,
        badgeLabel: subRaw || locRaw || 'Tintorería',
        icon: 'dry_cleaning',
      };
    }
    return {
      kind: 'laundry',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Lavandería',
      icon: 'local_laundry_service',
    };
  }

  // Explicit closet / room spaces stay ready even if an organizer sub-location mentions a box/basket
  // or retains a stale subLocation string from a prior space.
  if (
    matchedZone?.kind === 'armario' ||
    matchedZone?.kind === 'habitacion' ||
    (!matchedZone && EXPLICIT_CLOSET_RE.test(locLower))
  ) {
    return {
      kind: 'ready',
      availableForRecommendation: true,
      badgeLabel: locRaw || 'Armario Principal',
      icon: 'checkroom',
    };
  }

  if (LENT_RE.test(subLower)) {
    return {
      kind: 'lent',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Prestado',
      icon: 'handshake',
    };
  }

  if (LAUNDRY_SUB_RE.test(subLower)) {
    return {
      kind: 'laundry',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Lavandería',
      icon: 'local_laundry_service',
    };
  }

  if (DRYCLEAN_RE.test(subLower)) {
    return {
      kind: 'dryclean',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Tintorería',
      icon: 'dry_cleaning',
    };
  }

  if (STORAGE_SUB_RE.test(subLower)) {
    return {
      kind: 'storage',
      availableForRecommendation: false,
      badgeLabel: subRaw || locRaw || 'Caja Temporada',
      icon: 'inventory_2',
    };
  }

  return {
    kind: 'ready',
    availableForRecommendation: true,
    badgeLabel: locRaw || 'Armario Principal',
    icon: 'checkroom',
  };
}

export function isGarmentAvailableForRecommendation(
  garment: Pick<Garment, 'location' | 'subLocation'>,
  homeZones: Pick<HomeZone, 'name' | 'kind'>[] = []
): boolean {
  return classifyGarmentAvailability(garment, homeZones).availableForRecommendation;
}

export function partitionGarmentsByAvailability<T extends Pick<Garment, 'location' | 'subLocation'>>(
  garments: T[],
  homeZones: Pick<HomeZone, 'name' | 'kind'>[] = []
): {
  readyGarments: T[];
  excludedGarments: T[];
  countsByKind: Record<Exclude<GarmentAvailabilityKind, 'ready'>, number>;
} {
  const readyGarments: T[] = [];
  const excludedGarments: T[] = [];
  const countsByKind: Record<Exclude<GarmentAvailabilityKind, 'ready'>, number> = {
    laundry: 0,
    dryclean: 0,
    storage: 0,
    lent: 0,
  };

  for (const garment of garments) {
    const info = classifyGarmentAvailability(garment, homeZones);
    if (info.availableForRecommendation) {
      readyGarments.push(garment);
    } else {
      excludedGarments.push(garment);
      if (info.kind !== 'ready') {
        countsByKind[info.kind] += 1;
      }
    }
  }

  return { readyGarments, excludedGarments, countsByKind };
}

export interface BuildDailyOutfitProposalsParams {
  garments: Garment[];
  homeZones?: Pick<HomeZone, 'name' | 'kind'>[];
  weather?: Pick<LiveWeatherData, 'temperatureC' | 'feelsLikeC' | 'conditionType' | 'conditionText'> | null;
  calendarOutfits?: CalendarOutfitEntry[];
  googleEvents?: GoogleCalendarEvent[];
  todayIso?: string;
  batchIndex?: number;
  maxVisible?: number;
}

export interface DailyOutfitProposalsResult {
  proposals: DailyOutfitProposal[];
  totalAvailableCount: number;
  hasMoreProposals: boolean;
  isExpandedToFive: boolean;
  excludedCount: number;
  excludedBreakdown: Record<Exclude<GarmentAvailabilityKind, 'ready'>, number>;
  weatherContext: {
    feelsLikeC: number;
    isRainy: boolean;
    tempBand: 'cold' | 'mild' | 'warm';
  };
  calendarContext: {
    targetOccasion: 'trabajo' | 'casual' | 'noche' | null;
    eventTitle?: string;
  };
}

function inferOccasionFromText(rawText: string): 'trabajo' | 'casual' | 'noche' | null {
  const lower = rawText.trim().toLowerCase();
  if (!lower) return null;
  if (/trabajo|oficina|ufficio|work|lavoro|reuni|meeting|client|call|presenta|conferen|office/.test(lower)) {
    return 'trabajo';
  }
  if (/noche|sera|evening|cena|dinner|party|festa|fiesta|evento|cocktail|gala|teatro|date/.test(lower)) {
    return 'noche';
  }
  if (/casual|paseo|weekend|fin de semana|brunch|sport|daily|diario/.test(lower)) {
    return 'casual';
  }
  return null;
}

function inferOutfitOccasion(items: Garment[]): 'trabajo' | 'casual' | 'noche' {
  const joined = items.map((g) => `${g.name} ${g.fabric} ${g.color}`).join(' ').toLowerCase();
  if (/blazer|seda|silk|pinzas|trousers|camisa|shirt|mocas|loafer|sastr/.test(joined)) {
    return /vestido|lencero|slip|noche|gala/.test(joined) ? 'noche' : 'trabajo';
  }
  if (/vestido|lencero|slip|seda|tacón|heel|negro/.test(joined) && !/zapatillas|sneaker|denim/.test(joined)) {
    return 'noche';
  }
  return 'casual';
}

function buildCuratedComboTitle(items: Garment[], occasion: 'trabajo' | 'casual' | 'noche'): string {
  const lead = items.find((g) => g.category === 'Abrigos') ?? items[0];
  const secondary = items.find((g) => g.id !== lead?.id);
  if (lead && secondary) {
    const shortLead = lead.name.split(/\s+/).slice(0, 2).join(' ');
    const shortSec = secondary.name.split(/\s+/).slice(0, 2).join(' ');
    return `${shortLead} + ${shortSec}`;
  }
  if (lead) return lead.name;
  return occasion === 'trabajo'
    ? 'Look Trabajo'
    : occasion === 'noche'
      ? 'Look Noche'
      : 'Look Casual';
}

export function buildDailyOutfitProposals({
  garments,
  homeZones = [],
  weather = null,
  calendarOutfits = [],
  googleEvents = [],
  todayIso = toIsoDateKey(new Date()),
  batchIndex = 0,
  maxVisible = 3,
}: BuildDailyOutfitProposalsParams): DailyOutfitProposalsResult {
  const { readyGarments, excludedGarments, countsByKind } = partitionGarmentsByAvailability(
    garments,
    homeZones
  );

  const rawFeelsLike = weather?.feelsLikeC ?? weather?.temperatureC ?? 18;
  const feelsLikeC = Number.isFinite(rawFeelsLike) ? rawFeelsLike : 18;
  const condType = (weather?.conditionType ?? '').toUpperCase();
  const condText = (weather?.conditionText ?? '').toLowerCase();
  const isRainy =
    /RAIN|DRIZZLE|THUNDERSTORM|SHOWER/.test(condType) ||
    /lluvia|pioggia|rain|tormenta|temporal|temporale/.test(condText);
  const tempBand: 'cold' | 'mild' | 'warm' =
    feelsLikeC < 15 ? 'cold' : feelsLikeC >= 23 ? 'warm' : 'mild';
  const weatherReasonKey: 'rain' | 'cold' | 'mild' | 'warm' = isRainy ? 'rain' : tempBand;

  // Analyze today's calendar commitments (local Calendar entries excluding logged daily proposals + synced Google Calendar events)
  const todaysEntries = calendarOutfits.filter(
    (e) => e.date === todayIso && e.source !== 'home'
  );
  const todaysGoogle = googleEvents.filter((e) => e.startDateKey === todayIso);

  let targetOccasion: 'trabajo' | 'casual' | 'noche' | null = null;
  let calendarEventTitle: string | undefined;

  for (const ev of todaysGoogle) {
    const inferred = inferOccasionFromText(`${ev.summary} ${ev.description ?? ''}`);
    calendarEventTitle = calendarEventTitle || ev.summary;
    if (inferred && !targetOccasion) {
      targetOccasion = inferred;
    }
  }
  for (const entry of todaysEntries) {
    const inferred = inferOccasionFromText(`${entry.occasion} ${entry.title} ${entry.notes ?? ''}`);
    calendarEventTitle = calendarEventTitle || entry.title;
    if (inferred && !targetOccasion) {
      targetOccasion = inferred;
    }
  }
  if (!targetOccasion && calendarEventTitle) {
    targetOccasion = 'trabajo';
  }

  const tops = readyGarments.filter((g) => g.category === 'Tops');
  const bottoms = readyGarments.filter((g) => g.category === 'Inferiores');
  const dresses = readyGarments.filter((g) => g.category === 'Vestidos');
  const coats = readyGarments.filter((g) => g.category === 'Abrigos');
  const shoes = readyGarments.filter((g) => g.category === 'Calzado');
  const accessories = readyGarments.filter((g) => g.category === 'Accesorios');

  const rawCombos: Garment[][] = [];
  const seenKeys = new Set<string>();

  const pushCombo = (items: Garment[]) => {
    const uniqueItems: Garment[] = [];
    const seenIds = new Set<string>();
    for (const item of items) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        uniqueItems.push(item);
      }
    }
    if (uniqueItems.length === 0) return;
    const key = uniqueItems
      .map((i) => i.id)
      .sort()
      .join('|');
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    rawCombos.push(uniqueItems);
  };

  // 1) Top + Bottom combinations (with coat / shoes / accessory variations)
  for (const top of tops) {
    for (const bottom of bottoms) {
      const shoeOptions: Array<Garment | null> = shoes.length > 0 ? shoes.slice(0, 2) : [null];
      for (const shoe of shoeOptions) {
        if (coats.length > 0 && (feelsLikeC < 21 || isRainy)) {
          for (const coat of coats.slice(0, 2)) {
            const combo = [coat, top, bottom, ...(shoe ? [shoe] : [])];
            pushCombo(combo);
            if (accessories.length > 0) {
              pushCombo([...combo, accessories[0]]);
            }
          }
        }
        if (feelsLikeC >= 16 && !isRainy) {
          pushCombo([top, bottom, ...(shoe ? [shoe] : [])]);
        } else if (coats.length === 0) {
          pushCombo([top, bottom, ...(shoe ? [shoe] : [])]);
        }
      }
    }
  }

  // 2) Dress combinations
  for (const dress of dresses) {
    const shoeOptions: Array<Garment | null> = shoes.length > 0 ? shoes.slice(0, 2) : [null];
    for (const shoe of shoeOptions) {
      if (coats.length > 0 && (feelsLikeC < 21 || isRainy)) {
        for (const coat of coats.slice(0, 2)) {
          pushCombo([coat, dress, ...(shoe ? [shoe] : [])]);
        }
      }
      if (feelsLikeC >= 18 && !isRainy) {
        pushCombo([dress, ...(shoe ? [shoe] : [])]);
      } else if (coats.length === 0) {
        pushCombo([dress, ...(shoe ? [shoe] : [])]);
      }
    }
  }

  // 3) Graceful fallback when ready wardrobe is small (e.g., 1-3 guest trial garments)
  if (rawCombos.length < 3 && readyGarments.length >= 1) {
    if (readyGarments.length >= 2) {
      for (let i = 0; i < readyGarments.length; i += 1) {
        for (let j = i + 1; j < readyGarments.length; j += 1) {
          if (readyGarments[i].category === readyGarments[j].category) continue;
          const pair = [readyGarments[i], readyGarments[j]];
          pushCombo(pair);
          const extra = readyGarments.find(
            (g) => g.id !== readyGarments[i].id && g.id !== readyGarments[j].id
          );
          if (extra) {
            pushCombo([...pair, extra]);
          }
        }
      }
    }
    for (const single of readyGarments) {
      if (rawCombos.length >= 3) break;
      pushCombo([single]);
    }
  }

  const scoredProposals: DailyOutfitProposal[] = rawCombos.map((items, idx) => {
    const occasion = inferOutfitOccasion(items);
    const canvasMapped: CanvasGarment[] = items.map((g) => ({
      id: g.id,
      slot: CATEGORY_TO_STUDIO_SLOT[g.category],
      name: g.name,
      badge: `${g.category} · ${g.color}`,
      colorTone: inferColorToneFromGarmentColor(g.color),
      image: g.image,
      alt: g.alt || g.name,
    }));
    const harmonyScore = calculateColorHarmony(canvasMapped).score;

    let score = harmonyScore * 0.5;
    const hasCoat = items.some((g) => g.category === 'Abrigos');
    const hasSneakers = items.some((g) => /zapatilla|sneaker/i.test(g.name));
    const hasClosedShoes = items.some((g) => g.category === 'Calzado');

    // Temperature filtering / scoring based on perceived temperature
    if (tempBand === 'cold') {
      score += hasCoat ? 24 : -18;
      score += items.some((g) => g.season === 'Otoño/Invierno') ? 10 : 0;
    } else if (tempBand === 'warm') {
      score += hasCoat ? -16 : 18;
      score += items.some((g) => g.season === 'Primavera/Verano') ? 12 : 0;
    } else {
      score += hasCoat ? 10 : 6;
      score += items.length >= 3 ? 6 : 0;
    }

    // Rain filtering / scoring
    if (isRainy) {
      score += hasCoat ? 22 : -15;
      score += hasClosedShoes ? 8 : 0;
      const hasRainCoat = items.some((g) => /gabardina|trench|chaqueta|jacket|abrigo|coat/i.test(g.name));
      if (hasRainCoat) score += 10;
    }

    // Calendar commitment alignment
    const calendarMatched = Boolean(
      targetOccasion &&
        (occasion === targetOccasion ||
          (targetOccasion === 'trabajo' && !hasSneakers && items.some((g) => g.category === 'Tops' || g.category === 'Abrigos')))
    );
    if (calendarMatched) {
      score += 22;
    }

    // Slight preference for multi-piece complete outfits over 1-piece fallback
    score += Math.min(4, items.length) * 4;

    const leadItem =
      items.find((g) => g.image && g.category === 'Abrigos') ??
      items.find((g) => Boolean(g.image)) ??
      items[0];

    return {
      id: `daily-${items.map((i) => i.id).join('_')}-${idx}`,
      title: buildCuratedComboTitle(items, occasion),
      occasion,
      garments: items,
      garmentIds: items.map((g) => g.id),
      garmentNames: items.map((g) => g.name),
      harmonyScore,
      fitScore: Math.round(score),
      weatherReasonKey,
      calendarMatched,
      calendarEventTitle: calendarMatched ? calendarEventTitle : undefined,
      leadImage: leadItem?.image || '',
      leadAlt: leadItem?.alt || leadItem?.name || 'Outfit',
    };
  });

  scoredProposals.sort((a, b) => b.fitScore - a.fitScore);

  const clampedVisible = Math.max(3, Math.min(5, maxVisible));
  const safeBatchIndex = Math.max(0, Math.floor(batchIndex));
  const totalAvailableCount = scoredProposals.length;

  let proposals: DailyOutfitProposal[];
  if (totalAvailableCount <= clampedVisible) {
    proposals = scoredProposals.slice(0, 5);
  } else {
    const start = (safeBatchIndex * clampedVisible) % totalAvailableCount;
    const rotated = [
      ...scoredProposals.slice(start),
      ...scoredProposals.slice(0, start),
    ];
    proposals = rotated.slice(0, clampedVisible);
  }

  return {
    proposals,
    totalAvailableCount,
    hasMoreProposals: totalAvailableCount > 3,
    isExpandedToFive: clampedVisible >= 5,
    excludedCount: excludedGarments.length,
    excludedBreakdown: countsByKind,
    weatherContext: {
      feelsLikeC,
      isRainy,
      tempBand,
    },
    calendarContext: {
      targetOccasion,
      eventTitle: calendarEventTitle,
    },
  };
}

export function shouldShowPreLoginSplash(search: string, dismissed: boolean): boolean {
  if (dismissed) return false;
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1') {
    return false;
  }
  const screenParam = params.get('screen');
  if (screenParam) {
    return false;
  }
  return true;
}

export interface ConnectedAccountDecision {
  shouldAutoEnter: boolean;
  reason: 'firebase_session' | 'registered_profile' | 'saved_email_profile' | 'none';
  resolvedProfile: UserProfile | null;
}

export function resolveConnectedAccountAutoLogin(params: {
  hasVerifiedFirebaseUser: boolean;
  signedOut: boolean;
  userProfile: UserProfile;
  savedEmailProfile: UserProfile | null;
}): ConnectedAccountDecision {
  if (params.signedOut) {
    return {
      shouldAutoEnter: false,
      reason: 'none',
      resolvedProfile: null,
    };
  }

  if (params.hasVerifiedFirebaseUser) {
    return {
      shouldAutoEnter: true,
      reason: 'firebase_session',
      resolvedProfile: params.userProfile,
    };
  }

  if (params.userProfile.registered) {
    return {
      shouldAutoEnter: true,
      reason: 'registered_profile',
      resolvedProfile: params.userProfile,
    };
  }

  if (
    params.savedEmailProfile &&
    params.savedEmailProfile.registered &&
    params.savedEmailProfile.email.trim().length > 0
  ) {
    return {
      shouldAutoEnter: true,
      reason: 'saved_email_profile',
      resolvedProfile: params.savedEmailProfile,
    };
  }

  return {
    shouldAutoEnter: false,
    reason: 'none',
    resolvedProfile: null,
  };
}

export interface EmptyUserWorkspace {
  language: LanguageCode;
  wornTodayIds: string[];
  challengeAccepted: boolean;
  tryOnQuotaUsed: number;
  selectedVtonPhotoId: string;
  activeTripId: string;
  garments: Garment[];
  disposedGarments: DisposedGarmentRecord[];
  homeZones: HomeZone[];
  calendarOutfits: CalendarOutfitEntry[];
  trips: TripPlan[];
  savedLooks: SavedLook[];
  vtonPhotos: VtonPhoto[];
}

export function createEmptyUserWorkspace(language: LanguageCode = 'es'): EmptyUserWorkspace {
  return {
    language,
    wornTodayIds: [],
    challengeAccepted: false,
    tryOnQuotaUsed: 0,
    selectedVtonPhotoId: '',
    activeTripId: '',
    garments: [],
    disposedGarments: [],
    homeZones: [],
    calendarOutfits: [],
    trips: [],
    savedLooks: [],
    vtonPhotos: [],
  };
}

export function shouldResetWorkspaceForRegistration(params: {
  wasRegistered: boolean;
  isGuestMode: boolean;
  signedOut: boolean;
  existingEmail: string;
  nextEmail: string;
}): boolean {
  if (!params.wasRegistered || params.isGuestMode || params.signedOut) {
    return true;
  }
  const prevEmail = params.existingEmail.trim().toLowerCase();
  const nextEmail = params.nextEmail.trim().toLowerCase();
  return prevEmail.length > 0 && nextEmail.length > 0 && prevEmail !== nextEmail;
}

/**
 * Enables "Completar look con IA" only when the user has already selected
 * at least one garment or loaded a saved look onto the canvas.
 */
export function canCompleteLookWithAi(canvasItems: Pick<CanvasGarment, 'id'>[]): boolean {
  return Array.isArray(canvasItems) && canvasItems.length > 0;
}

/**
 * Enables AI try-on / fit evaluation only when a user photo AND at least one
 * saved look or selected garment piece are chosen.
 */
export function canRunTryOnAiEvaluation(params: {
  hasActivePhoto: boolean;
  chosenPiecesCount: number;
}): boolean {
  return Boolean(params.hasActivePhoto) && params.chosenPiecesCount > 0;
}

