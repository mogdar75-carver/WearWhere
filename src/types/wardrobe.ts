export type LanguageCode = 'es' | 'en' | 'it';

export type AuthProvider = 'google' | 'apple' | 'email';

export type ScreenId =
  | 'onboarding'
  | 'registro'
  | 'inicio'
  | 'armario'
  | 'nuevo-registro'
  | 'estudio'
  | 'probador-ia'
  | 'calendario'
  | 'analitica'
  | 'maleta'
  | 'perfil';

export interface UserProfile {
  fullName: string;
  email: string;
  city: string;
  stylePreference: string;
  sizePreference: string;
  authProvider: AuthProvider;
  registered: boolean;
  avatarUrl?: string;
}

export interface LiveWeatherData {
  locationName: string;
  temperatureC: number;
  feelsLikeC: number;
  conditionText: string;
  conditionType: string;
  isDaytime: boolean;
  humidity: number | null;
  windKmh: number | null;
  updatedAt: string;
  usedCurrentLocation: boolean;
  source: 'google' | 'open-meteo';
}

export interface TripDailyWeatherItem {
  date: string; // YYYY-MM-DD
  minTempC: number;
  maxTempC: number;
  conditionText: string;
  conditionType: string;
  precipProb: number | null;
}

export interface TripWeatherForecast {
  destinationName: string;
  startDate: string;
  endDate: string;
  minTempC: number;
  maxTempC: number;
  dominantConditionText: string;
  dominantConditionType: string;
  rainyDaysCount: number;
  summaryText: string;
  packingHint: string;
  basis: 'forecast' | 'seasonal-historical' | 'historical';
  source: 'google' | 'open-meteo';
  daily: TripDailyWeatherItem[];
}

export type GarmentCategory =
  | 'Tops'
  | 'Inferiores'
  | 'Vestidos'
  | 'Abrigos'
  | 'Calzado'
  | 'Accesorios';

export type GarmentColor = 'Negro' | 'Beige' | 'Azul' | 'Verde' | 'Blanco' | 'Marrón';

export type GarmentSeason = 'Primavera/Verano' | 'Otoño/Invierno' | 'Todo el año';

export type GarmentLocation =
  | 'Armario Principal'
  | 'Caja Temporada'
  | 'Lavandería'
  | 'Tintorería'
  | 'Prestado'
  | string;

export type GarmentAvailabilityKind =
  | 'ready'
  | 'laundry'
  | 'dryclean'
  | 'storage'
  | 'lent';

export interface GarmentAvailabilityInfo {
  kind: GarmentAvailabilityKind;
  availableForRecommendation: boolean;
  badgeLabel: string;
  icon: string;
}

export interface Garment {
  id: string;
  name: string;
  brand: string;
  fabric: string;
  category: GarmentCategory;
  location: GarmentLocation;
  subLocation?: string;
  color: GarmentColor;
  season: GarmentSeason;
  price: number;
  uses: number;
  image: string;
  alt: string;
}

export interface DailyOutfitProposal {
  id: string;
  title: string;
  occasion: 'trabajo' | 'casual' | 'noche';
  garments: Garment[];
  garmentIds: string[];
  garmentNames: string[];
  harmonyScore: number;
  fitScore: number;
  weatherReasonKey: 'rain' | 'cold' | 'mild' | 'warm';
  calendarMatched: boolean;
  calendarEventTitle?: string;
  leadImage: string;
  leadAlt: string;
}

export interface OutfitSuggestion {
  id: string;
  occasion: 'trabajo' | 'casual' | 'noche';
  title: string;
  subtitle: string;
  harmonyScore: number;
  harmonyLabel: string;
  pieceCount: number;
  image: string;
  alt: string;
  alertMessage?: string;
}

export interface ScannerBatchItem {
  id: string;
  key: string;
  name: string;
  brand: string;
  fabric: string;
  aiTag: string;
  categoryLabel: string;
  category: GarmentCategory;
  colorLabel: string;
  color: GarmentColor;
  swatchClass: string;
  locationValue: string;
  locationName: GarmentLocation;
  subLocation?: string;
  season: GarmentSeason;
  price: string;
  uses?: number;
  image: string;
  alt: string;
  source?: 'demo' | 'camera' | 'upload';
}

export interface GarmentAnalysisResult {
  name: string;
  brand: string;
  fabric: string;
  category: GarmentCategory;
  color: GarmentColor;
  season: GarmentSeason;
  estimatedPrice: number;
  aiTag: string;
}

export type StudioSlot = 'top' | 'coat' | 'bottom' | 'shoes' | 'accessory';

export interface CanvasGarment {
  id: string;
  slot: StudioSlot;
  name: string;
  badge: string;
  colorTone: 'warm' | 'neutral' | 'cool';
  image: string;
  alt: string;
}

export interface DrawerGarment {
  id: string;
  name: string;
  category: GarmentCategory;
  slot: StudioSlot;
  badge: string;
  colorTone: 'warm' | 'neutral' | 'cool';
  image: string;
  alt: string;
}

export interface StudioCatalogCandidate {
  id: string;
  name: string;
  category: GarmentCategory;
  slot: StudioSlot;
  badge: string;
  colorTone: 'warm' | 'neutral' | 'cool';
  colorLabel: string;
  brand: string;
  fabric: string;
  image: string;
  alt: string;
  fromUserWardrobe: boolean;
}

export interface AiOwnedLookSuggestion {
  catalogId: string;
  slot: StudioSlot;
  name: string;
  category: GarmentCategory;
  badge: string;
  colorTone: 'warm' | 'neutral' | 'cool';
  image: string;
  alt: string;
  reason: string;
}

export interface AiShoppingSuggestion {
  id: string;
  slot: StudioSlot;
  type: string;
  style: string;
  color: string;
  reason: string;
}

export interface AiLookCompletionResult {
  summary: string;
  ownedSuggestions: AiOwnedLookSuggestion[];
  shoppingSuggestions: AiShoppingSuggestion[];
}

export interface DailyTravelPlan {
  id: string;
  dayBadge: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
}

export interface PackingChecklistItem {
  id: string;
  name: string;
  zoneId: 'armario' | 'trastero';
  packed: boolean;
}

export type LookUsageConfirmationStatus = 'pending' | 'confirmed' | 'declined';
export type TripUsageReviewStatus = 'pending' | 'confirmed' | 'dismissed';

export interface TripPackingItem {
  id: string;
  name: string;
  locationLabel: string;
  garmentId?: string;
  packed: boolean;
  wornCount?: number;
}

export interface TripPlan {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  weatherNote: string;
  daysCount: number;
  alertMessage?: string;
  dailyPlans: DailyTravelPlan[];
  items: TripPackingItem[];
  usageReviewStatus?: TripUsageReviewStatus;
}

export interface CalendarOutfitEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  occasion: string;
  notes?: string;
  image?: string;
  garmentNames: string[];
  garmentIds?: string[];
  usageStatus?: LookUsageConfirmationStatus;
  source: 'studio' | 'vton' | 'home' | 'custom';
  googleEventId?: string;
  googleCalendarId?: string;
}

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  startDateKey: string;
  startTimeLabel: string;
  allDay: boolean;
  calendarId: string;
}

export interface ConnectedGoogleCalendarProfile {
  email: string;
  displayName: string;
  photoURL?: string;
  selectedCalendarId: string;
}

export type HomeZoneKind = 'armario' | 'habitacion' | 'almacenaje' | 'cuidado';

export interface HomeZone {
  id: string;
  name: string;
  roomLabel?: string;
  kind?: HomeZoneKind;
  isDefault?: boolean;
  isVirtual?: boolean;
}

export interface VtonPhoto {
  id: string;
  label: string;
  image: string;
  alt: string;
}

export interface SavedLook {
  id: string;
  title: string;
  occasion: string;
  harmonyScore: number;
  savedAt: string;
  items?: CanvasGarment[];
}

export interface SavedLookWithLastUsed extends SavedLook {
  lastUsedDate: string | null;
  usageCount: number;
}

export interface AnalyticsAiLookIdea {
  id: string;
  title: string;
  subtitle: string;
  weatherReason: string;
  historyReason: string;
  garmentIds: string[];
  images: Array<{ src: string; alt: string }>;
}

export interface AnalyticsAiIdeasResult {
  contextNote: string;
  ideas: AnalyticsAiLookIdea[];
}

export interface ForgottenGarmentSummary {
  id: string;
  name: string;
  location: string;
  price: number;
  uses: number;
  nextUseCpw: number;
  image: string;
  alt: string;
}

export interface TryOnLookFitResult {
  overallFitScore: number;
  fitVerdict: string;
  garmentFitNotes: Array<{
    garmentName: string;
    note: string;
  }>;
  stylingTip: string;
}

export interface TryOnCompareCandidate {
  key: string;
  kind: 'photo' | 'look';
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  isNeutralBase?: boolean;
  occasion?: string;
  harmonyScore?: number;
  pieceNames: string[];
  pieceImages: Array<{ src: string; alt: string }>;
}

export interface TryOnComparisonAiResult {
  winner: 'A' | 'B' | 'tie';
  winnerLabel: string;
  summary: string;
  lookAStrengths: string[];
  lookBStrengths: string[];
  recommendation: string;
}

export type SeasonStatusFilter = 'in-season' | 'out-of-season';

export interface WardrobeFilters {
  query: string;
  location: string;
  category: string;
  color: GarmentColor | null;
  season: GarmentSeason | null;
  seasonStatus?: SeasonStatusFilter | null;
}

export type GarmentOutcome = 'sold' | 'donated' | 'discarded';

export interface DisposedGarmentRecord {
  id: string;
  garmentId: string;
  name: string;
  brand: string;
  category: GarmentCategory;
  image: string;
  alt: string;
  spentAmount: number;
  recoveredAmount: number;
  outcome: GarmentOutcome;
  date: string; // YYYY-MM-DD
}

export interface RegistrationFormValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  city: string;
  stylePreference: string;
  sizePreference: string;
  acceptedTerms: boolean;
}

export interface RegistrationValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof RegistrationFormValues, string>>;
}
