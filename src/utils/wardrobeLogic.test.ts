import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_SUITCASE_LOCATIONS,
  applyComputedUsesToGarments,
  applyGarmentUpdates,
  applyHomeZoneUpdates,
  buildCalendarEntryDraftFromSavedLook,
  buildCalendarMonthCacheKey,
  buildDailyOutfitProposals,
  buildInventoryCsv,
  buildStudioWardrobeCatalog,
  buildTryOnCompareCandidates,
  buildUserStudioDrawerItems,
  calculateColorHarmony,
  canCompleteLookWithAi,
  canConfirmGarmentBatchSave,
  canRunTryOnAiEvaluation,
  canSaveTryOnLookToCalendar,
  calculateDisposalSummary,
  calculatePackingProgress,
  calculateTripDurationDays,
  calculateTripPackingProgress,
  calculateWardrobeMetrics,
  classifyGarmentAvailability,
  computeGarmentUsesMap,
  computeLocationCounts,
  computeSeasonCounts,
  computeWardrobeAnalyticsBreakdown,
  createEmptyUserWorkspace,
  createScannedBatchItemFromPhoto,
  createStoredEmailAccount,
  createUploadedVtonPhoto,
  deriveGoogleProfileFromFirebaseUser,
  filterGarments,
  findPastLooksForSamePeriod,
  formatCalendarErrorMessage,
  formatCpw,
  formatGarmentSeasonLabel,
  formatGoogleAuthErrorMessage,
  getAvailableGarmentsForLocation,
  getCalendarMonthDays,
  getColorMeta,
  getGuestTrialStatus,
  getPendingCalendarLookConfirmations,
  getPendingTripUsageConfirmations,
  getSavedLooksWithLastUsed,
  getSeasonalPeriodLabel,
  getSwatchColorHex,
  GUEST_TRIAL_GARMENT_LIMIT,
  isGarmentAvailableForRecommendation,
  isGarmentOutOfSeason,
  isGoogleAuthenticatedFirebaseUser,
  isGoogleCalendarInsufficientScopeError,
  isGooglePopupIgnorableError,
  isNeutralVtonPhoto,
  isTripPast,
  mapGoogleEventStartToDayKey,
  mergeAllOwnedSuggestionsIntoCanvas,
  mergeOwnedSuggestionIntoCanvas,
  normalizeGarmentCategory,
  normalizeGarmentColor,
  normalizeGarmentSeason,
  parsePriceString,
  partitionGarmentsByAvailability,
  partitionTripsByTime,
  resolveConnectedCalendarLoginHint,
  resolveConnectedAccountAutoLogin,
  resolveDefaultComparePair,
  resolveFabricPreset,
  resolveGarmentIdsFromNames,
  resolvePreferredCalendarId,
  resolveSubLocationAfterMove,
  sanitizeAiLookCompletionResponse,
  sanitizeAnalyticsAiIdeasResponse,
  sanitizeCalendarOutfitPayload,
  sanitizeConnectedGoogleProfile,
  sanitizeFirestoreId,
  sanitizeGarmentPayload,
  sanitizeOptionalFirestoreId,
  sanitizeSavedLookPayload,
  sanitizeTryOnComparisonResponse,
  sanitizeTryOnLookFitResponse,
  sanitizeUserProfilePayload,
  shouldResetWorkspaceForRegistration,
  shouldShowPreLoginSplash,
  toIsoDateKey,
  validateRegistrationForm,
  verifyStoredEmailPassword,
} from './wardrobeLogic';
import {
  BASE_LOCATION_OFFSETS,
  INITIAL_CANVAS_GARMENTS,
  INITIAL_GARMENTS,
  INITIAL_HOME_ZONES,
  INITIAL_PACKING_ITEMS,
  INITIAL_USER_PROFILE,
  STUDIO_DRAWER_ITEMS,
} from '../data/seedData';
import {
  classifyTripWeatherWindow,
  extractCityFromGeocodeResponse,
  formatUpdatedTime,
  formatWeatherSummary,
  inferWeatherIconFromNote,
  mapWeatherConditionToIcon,
  mapWmoCodeToCondition,
  shiftDateRangeYears,
  summarizeTripDailyWeather,
} from './weather';

import {
  buildCleanFileName,
  calculateScaledDimensions,
  readJpegExifOrientation,
} from './imageOptimizer';

test('formatCpw calculates cost per wear safely', () => {
  assert.equal(formatCpw(96, 30), '$3.20/uso');
  assert.equal(formatCpw(185, 100), '$1.85/uso');
  assert.equal(formatCpw(45, 0), '$45.00/uso');
});

test('parsePriceString parses formatted currency strings and defaults to 0 for empty or invalid input', () => {
  assert.equal(parsePriceString('$45.00'), 45);
  assert.equal(parsePriceString('$120,50'), 120.5);
  assert.equal(parsePriceString('0'), 0);
  assert.equal(parsePriceString(''), 0);
  assert.equal(parsePriceString('invalid'), 0);
});

test('computeLocationCounts strictly matches real visible garments and virtual spaces', () => {
  const initial = computeLocationCounts(
    INITIAL_GARMENTS,
    BASE_LOCATION_OFFSETS,
    INITIAL_HOME_ZONES
  );
  assert.equal(initial.total, INITIAL_GARMENTS.length);
  assert.equal(initial.total, 9);
  assert.equal(initial.byLocation['Armario Principal'], 4);
  assert.equal(initial.byLocation['Caja Temporada'], 2);
  assert.equal(initial.byLocation['Lavandería'], 2);
  assert.equal(initial.byLocation['Tintorería'], 1);
  assert.equal(initial.byLocation['Vestidor Invitados'], 0);

  const added = computeLocationCounts(
    [
      ...INITIAL_GARMENTS,
      {
        ...INITIAL_GARMENTS[0],
        id: 'new-item',
        location: 'Vestidor Invitados',
      },
    ],
    BASE_LOCATION_OFFSETS,
    INITIAL_HOME_ZONES
  );
  assert.equal(added.total, 10);
  assert.equal(added.byLocation['Vestidor Invitados'], 1);
});

test('filterGarments filters by location, category, color, season, and search query', () => {
  const mainOnly = filterGarments(INITIAL_GARMENTS, {
    query: '',
    location: 'Armario Principal',
    category: 'Todo',
    color: null,
    season: null,
  });
  assert.equal(mainOnly.length, 4);

  const topsInMain = filterGarments(INITIAL_GARMENTS, {
    query: '',
    location: 'Armario Principal',
    category: 'Tops',
    color: null,
    season: null,
  });
  assert.equal(topsInMain.length, 1);
  assert.equal(topsInMain[0].name, 'Camisa Seda Negra');

  const querySeda = filterGarments(INITIAL_GARMENTS, {
    query: 'seda',
    location: 'Todo',
    category: 'Todo',
    color: null,
    season: null,
  });
  assert.equal(querySeda.length, 2);
});

test('calculatePackingProgress matches 70% initial suitcase state and updates dynamically', () => {
  const initial = calculatePackingProgress(INITIAL_PACKING_ITEMS, 10);
  assert.equal(initial.packed, 7);
  assert.equal(initial.total, 10);
  assert.equal(initial.percentage, 70);

  const updated = calculatePackingProgress(
    INITIAL_PACKING_ITEMS.map((item) => (item.id === 'pk-7' ? { ...item, packed: true } : item)),
    10
  );
  assert.equal(updated.packed, 8);
  assert.equal(updated.percentage, 80);
});

test('calculateColorHarmony returns 0% for empty canvas, 94% for initial canvas and updates for warm palettes', () => {
  const empty = calculateColorHarmony([]);
  assert.equal(empty.score, 0);

  const initial = calculateColorHarmony(INITIAL_CANVAS_GARMENTS);
  assert.equal(initial.score, 94);
  assert.equal(initial.label, 'Tonos Análogos / Cálidos');

  const warmOnly = calculateColorHarmony(
    INITIAL_CANVAS_GARMENTS.map((item) => ({ ...item, colorTone: 'warm' }))
  );
  assert.equal(warmOnly.score, 98);
});

test('calculateWardrobeMetrics derives real CPW, investment, savings, and least-worn garment dynamically', () => {
  const empty = calculateWardrobeMetrics([], BASE_LOCATION_OFFSETS, 0, []);
  assert.equal(empty.totalGarments, 0);
  assert.equal(empty.usedGarments, 0);
  assert.equal(empty.usagePercent, 0);
  assert.equal(empty.totalValue, 0);
  assert.equal(empty.totalUses, 0);
  assert.equal(empty.avgCpw, '$0.00');
  assert.equal(empty.cpwDeltaPercent, 0);
  assert.equal(empty.monthlySavings, 0);
  assert.equal(empty.forgottenGarment, null);

  const initial = calculateWardrobeMetrics(INITIAL_GARMENTS, BASE_LOCATION_OFFSETS, 0, []);
  assert.equal(initial.totalGarments, 9);
  assert.equal(initial.usedGarments, 9);
  assert.equal(initial.usagePercent, 100);
  assert.equal(initial.totalValue, 1275);
  assert.equal(initial.totalUses, 303);
  assert.equal(initial.avgCpw, '$4.21');
  assert.ok(initial.cpwDeltaPercent < 0);
  assert.equal(initial.forgottenGarment?.id, 'g-emerald-skirt');
  assert.equal(initial.forgottenGarment?.uses, 7);

  // Adding a new $200 garment with 0 uses immediately updates investment, CPW, and forgotten garment
  const withNewUnworn = calculateWardrobeMetrics(
    [
      ...INITIAL_GARMENTS,
      {
        ...INITIAL_GARMENTS[0],
        id: 'new-coat-200',
        name: 'Cappotto Nuovo',
        price: 200,
        uses: 0,
      },
    ],
    BASE_LOCATION_OFFSETS,
    0,
    [
      {
        id: 'disp-sale',
        garmentId: 'old-1',
        name: 'Giacca Venduta',
        brand: 'Zara',
        category: 'Abrigos',
        image: '',
        alt: 'Giacca Venduta',
        spentAmount: 90,
        recoveredAmount: 60,
        outcome: 'sold',
        date: '2026-11-28',
      },
    ]
  );

  assert.equal(withNewUnworn.totalGarments, 10);
  assert.equal(withNewUnworn.usedGarments, 9);
  assert.equal(withNewUnworn.usagePercent, 90);
  assert.equal(withNewUnworn.totalValue, 1475);
  assert.equal(withNewUnworn.totalUses, 303);
  assert.equal(withNewUnworn.avgCpw, '$4.87');
  assert.equal(withNewUnworn.recoveredFromSales, 60);
  assert.equal(withNewUnworn.monthlySavings, initial.monthlySavings + 60);
  assert.equal(withNewUnworn.forgottenGarment?.id, 'new-coat-200');
  assert.equal(withNewUnworn.forgottenGarment?.uses, 0);
});

test('buildInventoryCsv outputs valid header and garment rows', () => {
  const csv = buildInventoryCsv(INITIAL_GARMENTS.slice(0, 2));
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('ID,Nombre,Marca'));
  assert.ok(lines[1].includes('Chaqueta Denim Azul'));
});

test('validateRegistrationForm validates Google/Apple post-login and Email sign-up rules', () => {
  const googleInvalid = validateRegistrationForm(
    {
      fullName: '',
      email: 'not-an-email',
      password: '',
      confirmPassword: '',
      city: '',
      stylePreference: 'Minimalista',
      sizePreference: 'M',
      acceptedTerms: false,
    },
    'google'
  );
  assert.equal(googleInvalid.valid, false);
  assert.ok(googleInvalid.errors.fullName);
  assert.ok(googleInvalid.errors.email);
  assert.ok(googleInvalid.errors.city);
  assert.ok(googleInvalid.errors.acceptedTerms);
  assert.equal(googleInvalid.errors.password, undefined);

  const googleValid = validateRegistrationForm(
    {
      fullName: 'Sofía Martínez',
      email: 'sofia@gmail.com',
      password: '',
      confirmPassword: '',
      city: 'Barcelona',
      stylePreference: 'Editorial',
      sizePreference: 'S',
      acceptedTerms: true,
    },
    'google'
  );
  assert.equal(googleValid.valid, true);

  const emailMismatch = validateRegistrationForm(
    {
      fullName: 'Lucas Vera',
      email: 'lucas@correo.com',
      password: 'secret123',
      confirmPassword: 'different',
      city: 'Madrid',
      stylePreference: 'Clásico',
      sizePreference: 'L',
      acceptedTerms: true,
    },
    'email'
  );
  assert.equal(emailMismatch.valid, false);
  assert.ok(emailMismatch.errors.confirmPassword);

  const emailValid = validateRegistrationForm(
    {
      fullName: 'Lucas Vera',
      email: 'lucas@correo.com',
      password: 'secret123',
      confirmPassword: 'secret123',
      city: 'Madrid',
      stylePreference: 'Clásico',
      sizePreference: 'L',
      acceptedTerms: true,
    },
    'email'
  );
  assert.equal(emailValid.valid, true);
});

test('createScannedBatchItemFromPhoto creates clean item with price=0, empty brand, unset fabric, and explicit space', () => {
  const uploaded = createScannedBatchItemFromPhoto({
    imageDataUrl: 'data:image/png;base64,abc',
    source: 'upload',
    fileName: 'abrigo-lana-camel.jpg',
    locationName: 'Vestidor Invitados',
    index: 4,
  });
  assert.equal(uploaded.name, 'Abrigo lana camel');
  assert.equal(uploaded.locationName, 'Vestidor Invitados');
  assert.equal(uploaded.brand, '');
  assert.equal(uploaded.fabric, '');
  assert.equal(uploaded.price, '0');
  assert.equal(uploaded.source, 'upload');

  const captured = createScannedBatchItemFromPhoto({
    imageDataUrl: 'data:image/jpeg;base64,xyz',
    source: 'camera',
    index: 5,
  });
  assert.equal(captured.name, 'Prenda capturada #5');
  assert.equal(captured.locationName, '');
  assert.equal(captured.brand, '');
  assert.equal(captured.fabric, '');
  assert.equal(captured.price, '0');
  assert.equal(captured.source, 'camera');
});

test('weather helpers map conditions, extract city from geocode response, and format summary', () => {
  assert.equal(mapWeatherConditionToIcon('CLEAR', true), 'wb_sunny');
  assert.equal(mapWeatherConditionToIcon('CLEAR', false), 'clear_night');
  assert.equal(mapWeatherConditionToIcon('LIGHT_RAIN', true), 'rainy');
  assert.equal(mapWeatherConditionToIcon('THUNDERSTORM', true), 'thunderstorm');

  assert.deepEqual(mapWmoCodeToCondition(0, 'es'), { type: 'CLEAR', text: 'Despejado' });
  assert.deepEqual(mapWmoCodeToCondition(63, 'en'), { type: 'RAIN', text: 'Rain' });

  const city = extractCityFromGeocodeResponse({
    results: [
      {
        formattedAddress: 'Calle Mayor, 28013 Madrid, Spain',
        addressComponents: [
          { longText: 'Madrid', shortText: 'Madrid', types: ['locality', 'political'] },
        ],
      },
    ],
  });
  assert.equal(city, 'Madrid');

  const summary = formatWeatherSummary({
    locationName: 'Valencia',
    temperatureC: 22.4,
    feelsLikeC: 22.0,
    conditionText: 'Despejado',
    conditionType: 'CLEAR',
    isDaytime: true,
    humidity: 48,
    windKmh: 12,
    updatedAt: '2026-11-22T11:15:00.000Z',
    usedCurrentLocation: true,
    source: 'google',
  });
  assert.equal(summary, 'Valencia, 22°C · Despejado');
  assert.ok(formatUpdatedTime('2026-11-22T11:15:00.000Z', 'es').startsWith('Actualizado '));
});

test('calendar helpers produce 42-cell Monday-first grid and ISO keys', () => {
  assert.equal(toIsoDateKey(new Date(2026, 10, 23)), '2026-11-23');
  const nov2026 = getCalendarMonthDays(2026, 10);
  assert.equal(nov2026.length, 42);
  // Nov 1, 2026 is a Sunday, so Monday-first grid starts Oct 26, 2026
  assert.equal(nov2026[0].dateKey, '2026-10-26');
  assert.equal(nov2026[0].inCurrentMonth, false);
  assert.equal(nov2026[6].dateKey, '2026-11-01');
  assert.equal(nov2026[6].inCurrentMonth, true);
});

test('trip duration and packing progress calculate accurately', () => {
  assert.equal(calculateTripDurationDays('2026-10-12', '2026-10-15'), 4);
  assert.equal(calculateTripDurationDays('2026-12-01', '2026-12-01'), 1);

  const progress = calculateTripPackingProgress([
    { packed: true },
    { packed: true },
    { packed: false },
    { packed: false },
  ]);
  assert.deepEqual(progress, { packed: 2, total: 4, percentage: 50 });
  assert.deepEqual(calculateTripPackingProgress([]), { packed: 0, total: 0, percentage: 0 });
});

test('calculateDisposalSummary aggregates spent, recovered, net balance, and outcome counts', () => {
  const summary = calculateDisposalSummary([
    {
      id: 'd-1',
      garmentId: 'g-1',
      name: 'Chaqueta Denim',
      brand: "Levi's",
      category: 'Abrigos',
      image: '',
      alt: 'Chaqueta',
      spentAmount: 96,
      recoveredAmount: 55,
      outcome: 'sold',
      date: '2026-11-23',
    },
    {
      id: 'd-2',
      garmentId: 'g-2',
      name: 'Camiseta Popelín',
      brand: 'Arket',
      category: 'Tops',
      image: '',
      alt: 'Camiseta',
      spentAmount: 35,
      recoveredAmount: 0,
      outcome: 'donated',
      date: '2026-11-23',
    },
    {
      id: 'd-3',
      garmentId: 'g-3',
      name: 'Falda Antigua',
      brand: 'Sandro',
      category: 'Inferiores',
      image: '',
      alt: 'Falda',
      spentAmount: 68,
      recoveredAmount: 99, // ignored because discarded
      outcome: 'discarded',
      date: '2026-11-23',
    },
  ]);

  assert.equal(summary.totalSpent, 199);
  assert.equal(summary.totalRecovered, 55);
  assert.equal(summary.netBalance, -144);
  assert.deepEqual(summary.counts, { total: 3, sold: 1, donated: 1, discarded: 1 });
});

test('getAvailableGarmentsForLocation filters garments in selected location or ALL_SUITCASE_LOCATIONS', () => {
  const available = getAvailableGarmentsForLocation(
    INITIAL_GARMENTS,
    'Armario Principal',
    [{ garmentId: 'g-white-sneakers', name: 'Zapatillas Piel Blancas' }]
  );
  // Armario Principal has 4 items initially; 1 is packed -> 3 available
  assert.equal(available.length, 3);
  assert.ok(available.every((g) => g.location === 'Armario Principal'));
  assert.ok(!available.some((g) => g.id === 'g-white-sneakers'));

  const allAvailable = getAvailableGarmentsForLocation(
    INITIAL_GARMENTS,
    ALL_SUITCASE_LOCATIONS,
    [{ garmentId: 'g-white-sneakers', name: 'Zapatillas Piel Blancas' }]
  );
  assert.equal(allAvailable.length, INITIAL_GARMENTS.length - 1);
});

test('applyGarmentUpdates updates editable characteristics, sanitizes inputs, and locks uses as read-only', () => {
  const base = INITIAL_GARMENTS[0];
  const updated = applyGarmentUpdates(base, {
    name: '  Chaqueta Denim Vintage  ',
    brand: '  Vintage Co.  ',
    fabric: '  Denim Japonés  ',
    category: 'Abrigos',
    color: 'Marrón',
    season: 'Todo el año',
    location: 'Caja Temporada',
    subLocation: '  Estante superior  ',
    price: 120.456,
    uses: 99,
    image: 'https://example.com/custom.jpg',
  });

  assert.equal(updated.name, 'Chaqueta Denim Vintage');
  assert.equal(updated.alt, 'Chaqueta Denim Vintage');
  assert.equal(updated.brand, 'Vintage Co.');
  assert.equal(updated.fabric, 'Denim Japonés');
  assert.equal(updated.color, 'Marrón');
  assert.equal(updated.season, 'Todo el año');
  assert.equal(updated.location, 'Caja Temporada');
  assert.equal(updated.subLocation, 'Estante superior');
  assert.equal(updated.price, 120.46);
  // Uses is strictly read-only / auto-calculated and must ignore manual edits
  assert.equal(updated.uses, base.uses);
  assert.equal(updated.image, 'https://example.com/custom.jpg');

  // Blank name or negative numbers keep safe values
  const clamped = applyGarmentUpdates(base, {
    name: '   ',
    subLocation: '   ',
    price: -10,
    uses: -3,
  });
  assert.equal(clamped.name, base.name);
  assert.equal(clamped.subLocation, undefined);
  assert.equal(clamped.price, base.price);
  assert.equal(clamped.uses, base.uses);
});

test('applyHomeZoneUpdates updates all space characteristics and guards blank name', () => {
  const baseZone = INITIAL_HOME_ZONES[0];
  const updated = applyHomeZoneUpdates(baseZone, {
    name: '  Vestidor Suite  ',
    roomLabel: '  Dormitorio Principal · Ala Oeste  ',
    kind: 'habitacion',
    isVirtual: true,
  });

  assert.equal(updated.name, 'Vestidor Suite');
  assert.equal(updated.roomLabel, 'Dormitorio Principal · Ala Oeste');
  assert.equal(updated.kind, 'habitacion');
  assert.equal(updated.isVirtual, true);

  const blankGuard = applyHomeZoneUpdates(baseZone, {
    name: '   ',
    roomLabel: '   ',
  });
  assert.equal(blankGuard.name, baseZone.name);
  assert.equal(blankGuard.roomLabel, undefined);
});

test('Firestore sanitizers enforce blueprint limits and valid IDs', () => {
  assert.equal(sanitizeFirestoreId('weird id/123!@#', 'doc'), 'weird-id-123---');

  const garmentPayload = sanitizeGarmentPayload(
    {
      ...INITIAL_GARMENTS[0],
      name: 'X'.repeat(200),
      subLocation: undefined,
      price: -25,
      image: 'data:image/jpeg;base64,' + 'A'.repeat(250000),
    },
    'user-123'
  );
  assert.equal(garmentPayload.name.length, 120);
  assert.equal(garmentPayload.subLocation, '');
  assert.equal(garmentPayload.price, 0);
  assert.equal(garmentPayload.image, '');
  assert.equal(garmentPayload.uid, 'user-123');

  const profilePayload = sanitizeUserProfilePayload(
    {
      fullName: '  Sofia Rossi  ',
      email: 'sofia@example.com',
      city: 'Milano',
      stylePreference: 'Minimalista',
      sizePreference: 'S',
      authProvider: 'google',
      registered: true,
      avatarUrl: undefined,
    },
    'user-123'
  );
  assert.equal(profilePayload.fullName, 'Sofia Rossi');
  assert.equal(profilePayload.avatarUrl, '');

  const calPayload = sanitizeCalendarOutfitPayload(
    {
      id: 'cal-1',
      date: 'bad-date',
      title: 'Cena Editorial',
      occasion: 'Noche',
      garmentNames: Array.from({ length: 40 }, (_, i) => `Prenda ${i}`),
      source: 'custom',
    },
    'user-123'
  );
  assert.match(calPayload.date, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
  assert.equal(calPayload.garmentNames.length, 30);
  assert.equal(calPayload.googleEventId, '');

  const lookPayload = sanitizeSavedLookPayload(
    {
      id: 'look-1',
      title: 'Look Noche',
      occasion: 'Noche · Cena',
      harmonyScore: 95,
      savedAt: '2026-11-28T10:00:00.000Z',
      items: Array.from({ length: 12 }, (_, i) => ({
        ...INITIAL_CANVAS_GARMENTS[0],
        id: `c-${i}`,
      })),
    },
    'user-123'
  );
  assert.equal(lookPayload.items.length, 10);
});

test('mapGoogleEventStartToDayKey handles all-day and timed Google Calendar events', () => {
  const allDay = mapGoogleEventStartToDayKey({ date: '2026-11-28' });
  assert.deepEqual(allDay, { dateKey: '2026-11-28', timeLabel: '', allDay: true });

  const timed = mapGoogleEventStartToDayKey({ dateTime: '2026-11-28T14:30:00Z' });
  assert.equal(timed.allDay, false);
  assert.match(timed.dateKey, /^2026-11-2[89]$/);
  assert.match(timed.timeLabel, /^[0-9]{2}:[0-9]{2}$/);
});

test('resolveFabricPreset identifies unset fabric, common fabrics, and flags mixed/custom blends', () => {
  assert.deepEqual(resolveFabricPreset(''), {
    isCustom: false,
    selectValue: '',
  });
  assert.deepEqual(resolveFabricPreset('   '), {
    isCustom: false,
    selectValue: '',
  });
  assert.deepEqual(resolveFabricPreset('Algodón 100%'), {
    isCustom: false,
    selectValue: 'Algodón 100%',
  });
  assert.deepEqual(resolveFabricPreset('denim'), {
    isCustom: false,
    selectValue: 'Denim',
  });
  assert.deepEqual(resolveFabricPreset('70% Algodón, 30% Lino'), {
    isCustom: true,
    selectValue: '__custom__',
  });
});

test('garment attribute normalizers map valid values case-insensitively and clamp unknown values', () => {
  assert.equal(normalizeGarmentCategory('abrigos'), 'Abrigos');
  assert.equal(normalizeGarmentCategory('unknown'), 'Tops');
  assert.equal(normalizeGarmentColor('azul'), 'Azul');
  assert.equal(normalizeGarmentColor('gold'), 'Beige');
  assert.equal(normalizeGarmentSeason('primavera/verano'), 'Primavera/Verano');
  assert.equal(normalizeGarmentSeason('invalid'), 'Todo el año');
  assert.equal(getColorMeta('Verde').label, 'Verde');
});

test('email credential helpers hash password securely and verify saved accounts', async () => {
  const account = await createStoredEmailAccount(
    {
      fullName: 'Marco Rossi',
      email: 'Marco@Example.com',
      city: 'Milano',
      stylePreference: 'Editorial',
      sizePreference: 'M',
      authProvider: 'email',
      registered: true,
    },
    'wearwhere2026'
  );

  assert.equal(account.email, 'marco@example.com');
  assert.notEqual(account.passwordHash, 'wearwhere2026');
  assert.equal(await verifyStoredEmailPassword(account, 'wearwhere2026'), true);
  assert.equal(await verifyStoredEmailPassword(account, 'wrongpass'), false);
});

test('buildStudioWardrobeCatalog combines user garments and non-duplicate accessories', () => {
  const catalog = buildStudioWardrobeCatalog(INITIAL_GARMENTS, STUDIO_DRAWER_ITEMS);
  assert.ok(catalog.length > INITIAL_GARMENTS.length);
  assert.ok(catalog.some((c) => c.id === 'g-black-silk-shirt' && c.fromUserWardrobe));
  assert.ok(catalog.some((c) => c.category === 'Accesorios' && c.slot === 'accessory'));
  const names = catalog.map((c) => c.name.trim().toLowerCase());
  assert.equal(new Set(names).size, names.length);
});

test('sanitizeAiLookCompletionResponse grounds owned items, rejects hallucinated IDs, and validates shopping items', () => {
  const catalog = buildStudioWardrobeCatalog(INITIAL_GARMENTS, STUDIO_DRAWER_ITEMS);
  const currentCanvas = [
    {
      id: 'canvas-top',
      slot: 'top' as const,
      name: 'Camisa Seda Negra',
      badge: 'Tops · Negro',
      colorTone: 'neutral' as const,
      image: INITIAL_GARMENTS[2].image,
      alt: 'Camisa Seda Negra',
    },
  ];

  const sanitized = sanitizeAiLookCompletionResponse(
    {
      summary: 'Equilibra el negro con neutros cálidos y accesorios minimalistas.',
      ownedSuggestions: [
        { catalogId: 'g-black-silk-shirt', name: 'Camisa Seda Negra', reason: 'Already on canvas - should skip' },
        { catalogId: 'non-existent-id', name: 'Inventado', reason: 'Should skip hallucinated ID' },
        { catalogId: 'g-beige-trousers', name: 'Pantalón Pinzas Beige', reason: 'Aporta estructura sastre.' },
        { catalogId: 'dr-oatmeal-scarf', name: 'Bufanda Avena', reason: 'Suaviza el contraste.' },
      ],
      shoppingSuggestions: [
        {
          slot: 'accessory',
          type: 'Bolso Tote Estructurado',
          style: 'Minimalista Clásico',
          color: 'Camel cálido',
          reason: 'Eleva el conjunto para oficina.',
        },
        {
          slot: 'shoes',
          type: '',
          style: 'Casual',
          color: 'Negro',
          reason: 'Missing type should be skipped',
        },
        {
          slot: 'shoes',
          type: 'Mocasines de piel',
          style: 'Smart Casual',
          color: 'Burdeos',
          reason: 'Toque cromático elegante.',
        },
      ],
    },
    catalog,
    currentCanvas
  );

  assert.equal(sanitized.ownedSuggestions.length, 2);
  assert.deepEqual(
    sanitized.ownedSuggestions.map((s) => s.catalogId),
    ['g-beige-trousers', 'dr-oatmeal-scarf']
  );
  assert.equal(sanitized.shoppingSuggestions.length, 2);
  assert.equal(sanitized.shoppingSuggestions[0].style, 'Minimalista Clásico');
  assert.equal(sanitized.shoppingSuggestions[0].type, 'Bolso Tote Estructurado');
  assert.equal(sanitized.shoppingSuggestions[0].color, 'Camel cálido');

  const singleApplied = mergeOwnedSuggestionIntoCanvas(currentCanvas, sanitized.ownedSuggestions[0]);
  assert.equal(singleApplied.length, 2);
  const allApplied = mergeAllOwnedSuggestionsIntoCanvas(currentCanvas, sanitized.ownedSuggestions);
  assert.equal(allApplied.length, 3);
  assert.equal(getSwatchColorHex('Camel cálido'), '#d6bc97');
  assert.equal(getSwatchColorHex('Burdeos'), '#7f1d1d');
});

test('getSeasonalPeriodLabel and findPastLooksForSamePeriod match same dates and seasonal periods', () => {
  const refDate = new Date(2026, 10, 28); // 2026-11-28 (Autumn)
  assert.equal(getSeasonalPeriodLabel(refDate, 'it'), 'Autunno · novembre');
  assert.equal(getSeasonalPeriodLabel(refDate, 'en'), 'Autumn · November');
  assert.equal(getSeasonalPeriodLabel(refDate, 'es'), 'Otoño · noviembre');

  const pastMatches = findPastLooksForSamePeriod(
    [
      {
        id: 'cal-exact-prior-year',
        date: '2025-11-28',
        title: 'Ufficio Autunno Lana',
        occasion: 'Trabajo',
        garmentNames: ['Trench Beige Clasico', 'Pantalon Pinzas Beige'],
        source: 'custom',
      },
      {
        id: 'cal-summer',
        date: '2026-07-15',
        title: 'Estivo Lino',
        occasion: 'Playa',
        garmentNames: ['Camisa Lino'],
        source: 'custom',
      },
      {
        id: 'cal-future',
        date: '2026-12-20',
        title: 'Futuro',
        occasion: 'Viaje',
        garmentNames: ['Abrigo'],
        source: 'custom',
      },
    ],
    [
      {
        id: 'look-saved-autumn',
        title: 'Capotto & Seta',
        occasion: 'Sera Autunnale',
        harmonyScore: 93,
        savedAt: '2025-11-18T10:00:00.000Z',
        items: INITIAL_CANVAS_GARMENTS.slice(0, 2),
      },
    ],
    refDate
  );

  assert.ok(pastMatches.some((m) => m.title === 'Ufficio Autunno Lana' && m.matchReason === 'same_date'));
  assert.ok(pastMatches.some((m) => m.title === 'Capotto & Seta' && m.matchReason === 'saved_season'));
  assert.ok(!pastMatches.some((m) => m.title === 'Estivo Lino'));
  assert.ok(!pastMatches.some((m) => m.title === 'Futuro'));
});

test('getSavedLooksWithLastUsed computes lastUsedDate from calendar matches and ignores future dates', () => {
  const refDate = new Date(2026, 10, 28); // 2026-11-28
  const looks = [
    {
      id: 'look-a',
      title: 'Look Sastre Negro',
      occasion: 'Trabajo',
      harmonyScore: 94,
      savedAt: '2026-10-10T09:00:00.000Z',
      items: INITIAL_CANVAS_GARMENTS.slice(0, 2),
    },
    {
      id: 'look-b',
      title: 'Look Mai Usato',
      occasion: 'Weekend',
      harmonyScore: 88,
      savedAt: '2026-11-20T09:00:00.000Z',
      items: [
        {
          id: 'unique-1',
          slot: 'top' as const,
          name: 'Maglione Unico Viola',
          badge: 'Tops',
          colorTone: 'cool' as const,
          image: INITIAL_GARMENTS[0].image,
          alt: 'Maglione Unico Viola',
        },
      ],
    },
  ];

  const calendarEntries = [
    {
      id: 'c-old',
      date: '2026-10-15',
      title: 'Look Sastre Negro',
      occasion: 'Trabajo',
      garmentNames: ['Otro'],
      source: 'studio' as const,
    },
    {
      id: 'c-overlap',
      date: '2026-11-24',
      title: 'Riunione Milano',
      occasion: 'Trabajo',
      garmentNames: [
        INITIAL_CANVAS_GARMENTS[0].name,
        INITIAL_CANVAS_GARMENTS[1].name,
      ],
      source: 'custom' as const,
    },
    {
      id: 'c-future',
      date: '2026-12-05',
      title: 'Look Sastre Negro',
      occasion: 'Trabajo',
      garmentNames: [INITIAL_CANVAS_GARMENTS[0].name],
      source: 'studio' as const,
    },
  ];

  const enriched = getSavedLooksWithLastUsed(looks, calendarEntries, refDate);
  const lookA = enriched.find((l) => l.id === 'look-a');
  const lookB = enriched.find((l) => l.id === 'look-b');
  assert.equal(lookA?.lastUsedDate, '2026-11-24');
  assert.equal(lookA?.usageCount, 2);
  assert.equal(lookB?.lastUsedDate, null);
  assert.equal(lookB?.usageCount, 0);
});

test('sanitizeAnalyticsAiIdeasResponse grounds up to 2 AI look ideas with real wardrobe images', () => {
  const g1 = INITIAL_GARMENTS[0];
  const g2 = INITIAL_GARMENTS[1];
  const g3 = INITIAL_GARMENTS[2];

  const result = sanitizeAnalyticsAiIdeasResponse(
    {
      contextNote: 'Basado en 14°C y tus looks previos de noviembre.',
      ideas: [
        {
          id: 'idea-a',
          title: 'Eleganza Autunnale',
          subtitle: 'Trench + Pantalone Beige',
          garmentIds: [g1.id, 'hallucinated-id', g2.id],
          weatherReason: 'Perfetto per 14°C leggermente ventilato.',
          historyReason: 'Richiama il look usato il 24 novembre.',
        },
        {
          id: 'idea-b',
          title: 'Smart Casual Sera',
          subtitle: 'Camicia Seta + Pantalone',
          garmentIds: [g3.id, g2.id],
          weatherReason: 'Strati versatili per serata fresca.',
          historyReason: 'Stessa palette neutra della stagione scorsa.',
        },
        {
          id: 'idea-c-extra',
          title: 'Extra Idea Ignored',
          subtitle: 'Should be capped at 2',
          garmentIds: [g1.id],
          weatherReason: 'Extra',
          historyReason: 'Extra',
        },
      ],
    },
    INITIAL_GARMENTS
  );

  assert.equal(result.ideas.length, 2);
  assert.deepEqual(result.ideas[0].garmentIds, [g1.id, g2.id]);
  assert.equal(result.ideas[0].images[0].src, g1.image);
  assert.equal(result.ideas[1].title, 'Smart Casual Sera');
});

test('VTON helpers tag neutral person photos and sanitize try-on fit responses', () => {
  const neutralPhoto = createUploadedVtonPhoto({
    label: 'Mario base',
    imageDataUrl: 'data:image/jpeg;base64,abc',
    isNeutralBase: true,
    index: 3,
  });
  assert.equal(isNeutralVtonPhoto(neutralPhoto), true);
  assert.equal(neutralPhoto.label, 'Mario base');
  assert.ok(neutralPhoto.alt.startsWith('neutral:'));

  const regularPhoto = createUploadedVtonPhoto({
    imageDataUrl: 'data:image/jpeg;base64,def',
    isNeutralBase: false,
    index: 4,
  });
  assert.equal(isNeutralVtonPhoto(regularPhoto), false);
  assert.equal(regularPhoto.label, 'Foto Probador (4)');

  const fit = sanitizeTryOnLookFitResponse({
    overallFitScore: 145,
    fitVerdict: 'La giacca crea una linea equilibrata sulle spalle.',
    garmentFitNotes: [
      { garmentName: 'Trench Beige', note: 'Lunghezza ideale sopra il ginocchio.' },
      { garmentName: '', note: 'Invalid empty garment skipped' },
    ],
    stylingTip: 'Lascia i polsini leggermente risvoltati.',
  });
  assert.equal(fit.overallFitScore, 100);
  assert.equal(fit.garmentFitNotes.length, 1);
  assert.equal(fit.garmentFitNotes[0].garmentName, 'Trench Beige');
});

test('Try-On comparison builders combine VTON photos & saved looks, pick distinct default pair, and sanitize AI comparison', () => {
  const photos = [
    {
      id: 'vp-1',
      label: 'Look Urbano',
      image: 'data:image/jpeg;base64,photo1',
      alt: 'Look Urbano',
    },
    {
      id: 'vp-2',
      label: 'Base Neutra',
      image: 'data:image/jpeg;base64,photo2',
      alt: 'neutral:Base Neutra',
    },
  ];
  const looks = [
    {
      id: 'lk-1',
      title: 'Ufficio Elegance',
      occasion: 'Oficina · Otoño',
      harmonyScore: 95,
      savedAt: '2026-11-28T10:00:00.000Z',
      items: INITIAL_CANVAS_GARMENTS.slice(0, 2),
    },
    {
      id: 'lk-empty',
      title: 'Empty Look Skipped',
      occasion: 'Casual',
      harmonyScore: 0,
      savedAt: '2026-11-28T10:00:00.000Z',
      items: [],
    },
  ];

  const candidates = buildTryOnCompareCandidates(photos, looks);
  assert.equal(candidates.length, 3);
  assert.equal(candidates[0].kind, 'photo');
  assert.equal(candidates[0].isNeutralBase, false);
  assert.equal(candidates[1].isNeutralBase, true);
  assert.equal(candidates[2].kind, 'look');
  assert.equal(candidates[2].harmonyScore, 95);
  assert.equal(candidates[2].pieceNames.length, 2);

  const pair = resolveDefaultComparePair(candidates);
  assert.equal(pair.leftKey, 'photo:vp-1');
  assert.equal(pair.rightKey, 'photo:vp-2');
  assert.notEqual(pair.leftKey, pair.rightKey);

  const singlePair = resolveDefaultComparePair(candidates.slice(0, 1));
  assert.equal(singlePair.leftKey, 'photo:vp-1');
  assert.equal(singlePair.rightKey, '');

  const aiComparison = sanitizeTryOnComparisonResponse({
    winner: 'B',
    winnerLabel: 'Ufficio Elegance',
    summary: 'La opción B ofrece mejor equilibrio de tonos para el trabajo.',
    lookAStrengths: ['Línea cómoda', 'Base versátil', 'Extra 1', 'Extra 2'],
    lookBStrengths: ['Contraste limpio'],
    recommendation: 'Elige B para reuniones y A para un plan casual.',
  });

  assert.equal(aiComparison.winner, 'B');
  assert.equal(aiComparison.lookAStrengths.length, 3);
  assert.equal(aiComparison.lookBStrengths.length, 1);

  const invalidWinner = sanitizeTryOnComparisonResponse({
    winner: 'Z',
    winnerLabel: '',
    summary: '',
    lookAStrengths: [],
    lookBStrengths: [],
    recommendation: '',
  });
  assert.equal(invalidWinner.winner, 'tie');
  assert.ok(invalidWinner.summary.length > 0);
});

test('isTripPast and partitionTripsByTime separate past read-only trips from upcoming trips with deterministic sorting', () => {
  const refIso = '2026-11-28';

  assert.equal(isTripPast({ startDate: '2026-11-20', endDate: '2026-11-27' }, refIso), true);
  assert.equal(isTripPast({ startDate: '2026-11-26', endDate: '2026-11-28' }, refIso), false);
  assert.equal(isTripPast({ startDate: '2026-12-01', endDate: '2026-12-05' }, refIso), false);
  assert.equal(isTripPast({ startDate: 'bad', endDate: 'invalid-date' }, refIso), false);

  const sampleTrips = [
    {
      id: 'past-older',
      destination: 'Lisboa',
      startDate: '2026-08-01',
      endDate: '2026-08-05',
      daysCount: 5,
      weatherNote: '28°C Soleado',
      items: [],
      dailyPlans: [],
    },
    {
      id: 'upcoming-later',
      destination: 'Tokio',
      startDate: '2027-04-10',
      endDate: '2027-04-18',
      daysCount: 9,
      weatherNote: '17°C Primavera',
      items: [],
      dailyPlans: [],
    },
    {
      id: 'past-recent',
      destination: 'París',
      startDate: '2026-10-12',
      endDate: '2026-10-15',
      daysCount: 4,
      weatherNote: '14°C Lluvia ligera',
      items: [],
      dailyPlans: [],
    },
    {
      id: 'upcoming-soon',
      destination: 'Roma',
      startDate: '2026-12-02',
      endDate: '2026-12-05',
      daysCount: 4,
      weatherNote: '15°C Soleado',
      items: [],
      dailyPlans: [],
    },
    {
      id: 'ongoing-today',
      destination: 'Milán',
      startDate: '2026-11-26',
      endDate: '2026-11-28',
      daysCount: 3,
      weatherNote: '10°C Nublado',
      items: [],
      dailyPlans: [],
    },
  ];

  const { upcomingTrips, pastTrips } = partitionTripsByTime(sampleTrips, refIso);
  assert.deepEqual(
    upcomingTrips.map((t) => t.id),
    ['ongoing-today', 'upcoming-soon', 'upcoming-later']
  );
  assert.deepEqual(
    pastTrips.map((t) => t.id),
    ['past-recent', 'past-older']
  );
});

test('trip weather window classification, year shifting, summarization, and banner icon inference work across all date ranges', () => {
  // Classify windows relative to 2026-11-28
  assert.equal(classifyTripWeatherWindow('2026-10-12', '2026-10-15', '2026-11-28'), 'historical');
  assert.equal(classifyTripWeatherWindow('2026-12-01', '2026-12-05', '2026-11-28'), 'google-forecast');
  assert.equal(classifyTripWeatherWindow('2026-12-08', '2026-12-12', '2026-11-28'), 'open-meteo-forecast');
  assert.equal(classifyTripWeatherWindow('2027-07-10', '2027-07-14', '2026-11-28'), 'seasonal-historical');

  // Leap year safe shifting
  assert.deepEqual(shiftDateRangeYears('2024-02-28', '2024-02-29', -1), {
    startDate: '2023-02-28',
    endDate: '2023-02-28',
  });
  assert.deepEqual(shiftDateRangeYears('2027-07-10', '2027-07-14', -1), {
    startDate: '2026-07-10',
    endDate: '2026-07-14',
  });

  // Summarize daily forecast (Italian, rainy cool trip)
  const summaryIt = summarizeTripDailyWeather(
    [
      { date: '2026-12-02', minTempC: 9, maxTempC: 15, conditionType: 'RAIN', conditionText: 'Pioggia', precipProb: 75 },
      { date: '2026-12-03', minTempC: 8, maxTempC: 14, conditionType: 'RAIN', conditionText: 'Pioggia', precipProb: 60 },
      { date: '2026-12-04', minTempC: 10, maxTempC: 16, conditionType: 'PARTLY_CLOUDY', conditionText: 'Parzialmente nuvoloso', precipProb: 20 },
      { date: '2026-12-05', minTempC: 11, maxTempC: 17, conditionType: 'CLEAR', conditionText: 'Sereno', precipProb: 10 },
    ],
    'it',
    'forecast'
  );
  assert.equal(summaryIt.minTempC, 8);
  assert.equal(summaryIt.maxTempC, 17);
  assert.equal(summaryIt.rainyDaysCount, 2);
  assert.equal(summaryIt.dominantConditionType, 'RAIN');
  assert.ok(summaryIt.summaryText.length <= 120);
  assert.ok(summaryIt.summaryText.includes('8°–17°C'));
  assert.ok(summaryIt.packingHint.toLowerCase().includes('impermeabile'));

  // Seasonal estimate adds localized seasonal marker and stays <= 120 chars
  const seasonalSummary = summarizeTripDailyWeather(
    [
      { date: '2027-07-10', minTempC: 23, maxTempC: 31, conditionType: 'CLEAR', conditionText: 'Despejado', precipProb: 5 },
      { date: '2027-07-11', minTempC: 24, maxTempC: 32, conditionType: 'CLEAR', conditionText: 'Despejado', precipProb: 5 },
    ],
    'es',
    'seasonal-historical'
  );
  assert.ok(seasonalSummary.summaryText.includes('estacional'));
  assert.ok(seasonalSummary.summaryText.length <= 120);

  // Banner icon inference from weatherNote text
  assert.equal(inferWeatherIconFromNote('8°–17°C · Pioggia'), 'rainy');
  assert.equal(inferWeatherIconFromNote('24°–32°C · Soleado'), 'wb_sunny');
  assert.equal(inferWeatherIconFromNote('-2°–3°C · Neve leggera'), 'weather_snowy');
  assert.equal(inferWeatherIconFromNote('12°–16°C · Tormenta'), 'thunderstorm');
  assert.equal(inferWeatherIconFromNote('14°–18°C · Nublado'), 'cloud');
  assert.equal(inferWeatherIconFromNote('14°–18°C · Parzialmente nuvoloso'), 'partly_cloudy_day');
});

test('Google Calendar profile helpers preserve selected calendar, strip tokens, and build month cache keys', () => {
  const calendars = [
    { id: 'mogdar75@gmail.com', primary: true },
    { id: 'work@group.calendar.google.com', primary: false },
  ];

  // Preserves user-chosen secondary calendar across screen switches
  assert.equal(
    resolvePreferredCalendarId(calendars, 'work@group.calendar.google.com'),
    'work@group.calendar.google.com'
  );
  // Falls back to primary calendar when preferred is 'primary' or missing
  assert.equal(resolvePreferredCalendarId(calendars, 'primary'), 'mogdar75@gmail.com');
  assert.equal(resolvePreferredCalendarId(calendars, 'deleted-cal'), 'mogdar75@gmail.com');
  assert.equal(resolvePreferredCalendarId([], 'custom-cal'), 'custom-cal');

  // Sanitizes profile metadata and strictly omits any accidental OAuth accessToken
  const sanitized = sanitizeConnectedGoogleProfile({
    email: '  mogdar75@gmail.com  ',
    displayName: '  Dario  ',
    photoURL: 'https://lh3.googleusercontent.com/a/avatar.png',
    selectedCalendarId: 'work@group.calendar.google.com',
    accessToken: 'ya29.SECRET_SHOULD_BE_STRIPPED',
  });
  assert.deepEqual(sanitized, {
    email: 'mogdar75@gmail.com',
    displayName: 'Dario',
    photoURL: 'https://lh3.googleusercontent.com/a/avatar.png',
    selectedCalendarId: 'work@group.calendar.google.com',
  });
  assert.equal('accessToken' in (sanitized as Record<string, unknown>), false);

  // Rejects invalid/empty email and unsafe photoURL schemes
  assert.equal(sanitizeConnectedGoogleProfile({ email: '   ' }), null);
  const unsafePhoto = sanitizeConnectedGoogleProfile({
    email: 'mogdar75@gmail.com',
    photoURL: 'javascript:alert(1)',
  });
  assert.equal(unsafePhoto?.photoURL, undefined);
  assert.equal(unsafePhoto?.selectedCalendarId, 'primary');

  assert.equal(
    buildCalendarMonthCacheKey('work@group.calendar.google.com', 2026, 10),
    'work@group.calendar.google.com::2026-11'
  );
});

test('day-after calendar look confirmations and end-of-trip confirmation queues trigger accurately', () => {
  const refDate = new Date(2026, 10, 28); // 2026-11-28

  const calendarEntries = [
    {
      id: 'c-yesterday-pending',
      date: '2026-11-27',
      title: 'Look Ayer',
      occasion: 'Trabajo',
      garmentIds: ['g-black-silk-shirt'],
      garmentNames: ['Camisa Seda Negra'],
      usageStatus: 'pending' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-older-pending',
      date: '2026-11-20',
      title: 'Look Anterior',
      occasion: 'Casual',
      garmentIds: ['g-beige-trousers'],
      garmentNames: ['Pantalón Pinzas Beige'],
      source: 'studio' as const, // undefined defaults to pending
    },
    {
      id: 'c-today-pending',
      date: '2026-11-28',
      title: 'Look Hoy',
      occasion: 'Trabajo',
      garmentIds: ['g-trench-beige'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'pending' as const,
      source: 'home' as const,
    },
    {
      id: 'c-future-pending',
      date: '2026-12-01',
      title: 'Look Futuro',
      occasion: 'Evento',
      garmentIds: ['g-trench-beige'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'pending' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-past-confirmed',
      date: '2026-11-22',
      title: 'Look Confirmado',
      occasion: 'Trabajo',
      garmentIds: ['g-white-tee'],
      garmentNames: ['Camiseta Popelín Blanca'],
      usageStatus: 'confirmed' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-past-declined',
      date: '2026-11-21',
      title: 'Look No Usado',
      occasion: 'Noche',
      garmentIds: ['g-white-tee'],
      garmentNames: ['Camiseta Popelín Blanca'],
      usageStatus: 'declined' as const,
      source: 'custom' as const,
    },
  ];

  const pendingLooks = getPendingCalendarLookConfirmations(calendarEntries, refDate);
  assert.deepEqual(
    pendingLooks.map((e) => e.id),
    ['c-yesterday-pending', 'c-older-pending']
  );

  const sampleTrips = [
    {
      id: 'trip-ended-pending',
      destination: 'París',
      startDate: '2026-10-12',
      endDate: '2026-10-15',
      daysCount: 4,
      weatherNote: '14°C',
      dailyPlans: [],
      usageReviewStatus: 'pending' as const,
      items: [
        {
          id: 'pk-1',
          garmentId: 'g-trench-beige',
          name: 'Gabardina Beige',
          locationLabel: 'Armario Principal',
          packed: true,
        },
      ],
    },
    {
      id: 'trip-ended-no-packed',
      destination: 'Oporto',
      startDate: '2026-09-01',
      endDate: '2026-09-03',
      daysCount: 3,
      weatherNote: '22°C',
      dailyPlans: [],
      usageReviewStatus: 'pending' as const,
      items: [
        {
          id: 'pk-2',
          garmentId: 'g-white-tee',
          name: 'Camiseta Popelín Blanca',
          locationLabel: 'Armario Principal',
          packed: false,
        },
      ],
    },
    {
      id: 'trip-ended-confirmed',
      destination: 'Roma',
      startDate: '2026-08-01',
      endDate: '2026-08-04',
      daysCount: 4,
      weatherNote: '29°C',
      dailyPlans: [],
      usageReviewStatus: 'confirmed' as const,
      items: [
        {
          id: 'pk-3',
          garmentId: 'g-white-tee',
          name: 'Camiseta Popelín Blanca',
          locationLabel: 'Armario Principal',
          packed: true,
          wornCount: 2,
        },
      ],
    },
    {
      id: 'trip-upcoming',
      destination: 'Milán',
      startDate: '2026-12-10',
      endDate: '2026-12-14',
      daysCount: 5,
      weatherNote: '8°C',
      dailyPlans: [],
      usageReviewStatus: 'pending' as const,
      items: [
        {
          id: 'pk-4',
          garmentId: 'g-trench-beige',
          name: 'Gabardina Beige',
          locationLabel: 'Armario Principal',
          packed: true,
        },
      ],
    },
  ];

  const pendingTrips = getPendingTripUsageConfirmations(sampleTrips, refDate);
  assert.deepEqual(
    pendingTrips.map((t) => t.id),
    ['trip-ended-pending']
  );
});

test('computeGarmentUsesMap and applyComputedUsesToGarments sum confirmed past looks and confirmed finished trip wear counts', () => {
  const refDate = new Date(2026, 10, 28); // 2026-11-28
  const resolved = resolveGarmentIdsFromNames(
    ['Camisa Seda Negra', 'Pantalón Pinzas Beige', 'No Existe'],
    INITIAL_GARMENTS
  );
  assert.deepEqual(resolved, ['g-black-silk-shirt', 'g-beige-trousers']);

  const calendarEntries = [
    {
      id: 'c-confirmed-1',
      date: '2026-11-23',
      title: 'Oficina 1',
      occasion: 'Trabajo',
      garmentIds: ['g-beige-trench', 'g-beige-trench', 'g-beige-trousers'], // duplicates deduped per look
      garmentNames: ['Gabardina Beige', 'Pantalón Pinzas Beige'],
      usageStatus: 'confirmed' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-confirmed-name-fallback',
      date: '2026-11-24',
      title: 'Oficina 2',
      occasion: 'Trabajo',
      garmentNames: ['Camisa Seda Negra'], // no garmentIds -> matches by normalized name
      usageStatus: 'confirmed' as const,
      source: 'studio' as const,
    },
    {
      id: 'c-pending-ignored',
      date: '2026-11-27',
      title: 'Pendiente',
      occasion: 'Trabajo',
      garmentIds: ['g-beige-trench'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'pending' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-declined-ignored',
      date: '2026-11-22',
      title: 'Rechazado',
      occasion: 'Noche',
      garmentIds: ['g-beige-trench'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'declined' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-today-ignored',
      date: '2026-11-28',
      title: 'Hoy',
      occasion: 'Trabajo',
      garmentIds: ['g-beige-trench'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'confirmed' as const,
      source: 'home' as const,
    },
  ];

  const sampleTrips = [
    {
      id: 'trip-paris-confirmed',
      destination: 'París',
      startDate: '2026-10-12',
      endDate: '2026-10-15',
      daysCount: 4,
      weatherNote: '14°C',
      dailyPlans: [],
      usageReviewStatus: 'confirmed' as const,
      items: [
        {
          id: 'pk-1',
          garmentId: 'g-beige-trench',
          name: 'Gabardina Beige',
          locationLabel: 'Armario Principal',
          packed: true,
          wornCount: 3,
        },
        {
          id: 'pk-2',
          garmentId: 'g-white-tee',
          name: 'Camiseta Popelín Blanca',
          locationLabel: 'Armario Principal',
          packed: true,
          wornCount: 2,
        },
        {
          id: 'pk-3-unpacked',
          garmentId: 'g-black-silk-shirt',
          name: 'Camisa Seda Negra',
          locationLabel: 'Armario Principal',
          packed: false,
          wornCount: 5, // unpacked items must be ignored
        },
      ],
    },
    {
      id: 'trip-pending-ignored',
      destination: 'Lisboa',
      startDate: '2026-09-10',
      endDate: '2026-09-14',
      daysCount: 5,
      weatherNote: '25°C',
      dailyPlans: [],
      usageReviewStatus: 'pending' as const,
      items: [
        {
          id: 'pk-4',
          garmentId: 'g-white-tee',
          name: 'Camiseta Popelín Blanca',
          locationLabel: 'Armario Principal',
          packed: true,
          wornCount: 4,
        },
      ],
    },
  ];

  const usesMap = computeGarmentUsesMap(INITIAL_GARMENTS, calendarEntries, sampleTrips, refDate);
  assert.equal(usesMap['g-beige-trench'], 4); // 1 confirmed look + 3 in Paris
  assert.equal(usesMap['g-beige-trousers'], 1); // 1 confirmed look
  assert.equal(usesMap['g-black-silk-shirt'], 1); // 1 confirmed look via name fallback
  assert.equal(usesMap['g-white-tee'], 2); // 2 in Paris
  assert.equal(usesMap['g-emerald-skirt'], 0);

  const computedGarments = applyComputedUsesToGarments(
    INITIAL_GARMENTS,
    calendarEntries,
    sampleTrips,
    refDate
  );
  assert.equal(computedGarments.find((g) => g.id === 'g-beige-trench')?.uses, 4);
  assert.equal(computedGarments.find((g) => g.id === 'g-emerald-skirt')?.uses, 0);
});

test('deriveGoogleProfileFromFirebaseUser, resolveConnectedCalendarLoginHint, and popup error guard behave deterministically', () => {
  const googleUser = {
    email: 'mogdar75@gmail.com',
    displayName: 'Dario M.',
    photoURL: 'https://lh3.googleusercontent.com/a/avatar.png',
    providerData: [{ providerId: 'google.com', email: 'mogdar75@gmail.com' }],
  };
  const emailUser = {
    email: 'lucas@correo.com',
    displayName: 'Lucas',
    providerData: [{ providerId: 'password', email: 'lucas@correo.com' }],
  };

  assert.equal(isGoogleAuthenticatedFirebaseUser(googleUser), true);
  assert.equal(isGoogleAuthenticatedFirebaseUser(emailUser), false);
  assert.equal(isGoogleAuthenticatedFirebaseUser(null), false);

  // Derives profile when none stored yet for Google Firebase Auth user
  const derived = deriveGoogleProfileFromFirebaseUser(googleUser, null);
  assert.deepEqual(derived, {
    email: 'mogdar75@gmail.com',
    displayName: 'Dario M.',
    photoURL: 'https://lh3.googleusercontent.com/a/avatar.png',
    selectedCalendarId: 'primary',
  });

  // Preserves custom selectedCalendarId when same email profile already exists
  const preservedCal = deriveGoogleProfileFromFirebaseUser(googleUser, {
    email: 'mogdar75@gmail.com',
    displayName: 'Dario M.',
    selectedCalendarId: 'work@group.calendar.google.com',
  });
  assert.equal(preservedCal?.selectedCalendarId, 'work@group.calendar.google.com');

  // Preserves distinct linked Calendar profile when user switched account
  const switchedProfile = {
    email: 'other@gmail.com',
    displayName: 'Other Account',
    selectedCalendarId: 'other-cal',
  };
  assert.deepEqual(deriveGoogleProfileFromFirebaseUser(googleUser, switchedProfile), switchedProfile);

  // Non-Google Firebase user leaves existing profile unchanged
  assert.equal(deriveGoogleProfileFromFirebaseUser(emailUser, null), null);

  // Login hint resolution respects explicit disconnect
  assert.equal(resolveConnectedCalendarLoginHint(switchedProfile, googleUser, false), 'other@gmail.com');
  assert.equal(resolveConnectedCalendarLoginHint(null, googleUser, false), 'mogdar75@gmail.com');
  assert.equal(resolveConnectedCalendarLoginHint(null, emailUser, false), null);
  assert.equal(resolveConnectedCalendarLoginHint(switchedProfile, googleUser, true), null);

  // Popup ignorable error classifier
  assert.equal(isGooglePopupIgnorableError({ code: 'auth/popup-blocked' }), true);
  assert.equal(isGooglePopupIgnorableError({ code: 'auth/popup-closed-by-user' }), true);
  assert.equal(isGooglePopupIgnorableError(new Error('Firebase: Error (auth/cancelled-popup-request).')), true);
  assert.equal(isGooglePopupIgnorableError(new Error('Network error')), false);

  // Localized user-facing auth error formatting
  assert.match(
    formatGoogleAuthErrorMessage(new Error('Firebase: Error (auth/popup-closed-by-user).'), 'it'),
    /popup|finestra/i
  );
  assert.match(
    formatGoogleAuthErrorMessage({ code: 'auth/popup-blocked' }, 'es'),
    /emergente|popup/i
  );
  assert.match(
    formatGoogleAuthErrorMessage({ code: 'auth/network-request-failed' }, 'en'),
    /network/i
  );
});

test('buildCalendarEntryDraftFromSavedLook maps saved look items, occasions, and wardrobe IDs cleanly', () => {
  const mixedLook = {
    id: 'look-saved-1',
    title: '  Ejecutivo Otoño  ',
    occasion: 'Oficina · Reunión',
    harmonyScore: 95,
    savedAt: '2026-11-28T10:00:00.000Z',
    items: [
      {
        id: 'canvas-1',
        slot: 'top' as const,
        name: 'Camisa Seda Negra',
        badge: 'Tops · Negro',
        colorTone: 'neutral' as const,
        image: INITIAL_GARMENTS[2].image,
        alt: 'Camisa Seda Negra',
      },
      {
        id: 'canvas-2',
        slot: 'bottom' as const,
        name: 'Pantalón Pinzas Beige',
        badge: 'Inferiores · Beige',
        colorTone: 'warm' as const,
        image: INITIAL_GARMENTS[1].image,
        alt: 'Pantalón Pinzas Beige',
      },
      {
        id: 'canvas-3-dup',
        slot: 'top' as const,
        name: '  Camisa Seda Negra  ',
        badge: 'Tops · Negro',
        colorTone: 'neutral' as const,
        image: INITIAL_GARMENTS[2].image,
        alt: 'Camisa Seda Negra',
      },
      {
        id: 'canvas-4-studio-only',
        slot: 'accessory' as const,
        name: 'Bufanda Avena',
        badge: 'Accesorios · Beige',
        colorTone: 'warm' as const,
        image: 'https://example.com/scarf.jpg',
        alt: 'Bufanda Avena',
      },
    ],
  };

  const workDraft = buildCalendarEntryDraftFromSavedLook(mixedLook, INITIAL_GARMENTS);
  assert.equal(workDraft.title, 'Ejecutivo Otoño');
  assert.equal(workDraft.occasion, 'Trabajo');
  assert.equal(workDraft.notes, 'Oficina · Reunión');
  assert.deepEqual(workDraft.garmentNames, [
    'Camisa Seda Negra',
    'Pantalón Pinzas Beige',
    'Bufanda Avena',
  ]);
  assert.deepEqual(workDraft.garmentIds, ['g-black-silk-shirt', 'g-beige-trousers']);
  assert.equal(workDraft.image, INITIAL_GARMENTS[2].image);

  const nightDraft = buildCalendarEntryDraftFromSavedLook(
    { ...mixedLook, title: 'Sera Milano', occasion: 'Cena elegante' },
    INITIAL_GARMENTS
  );
  assert.equal(nightDraft.occasion, 'Noche');
  assert.equal(nightDraft.notes, 'Cena elegante');

  const tripDraft = buildCalendarEntryDraftFromSavedLook(
    { ...mixedLook, title: 'Weekend', occasion: 'Viaggio Roma' },
    INITIAL_GARMENTS
  );
  assert.equal(tripDraft.occasion, 'Viaje');

  const emptyDraft = buildCalendarEntryDraftFromSavedLook(
    {
      id: 'look-empty',
      title: '   ',
      occasion: 'Relax',
      harmonyScore: 80,
      savedAt: '2026-11-28T10:00:00.000Z',
      items: [],
    },
    INITIAL_GARMENTS
  );
  assert.equal(emptyDraft.title, 'Look guardado');
  assert.equal(emptyDraft.occasion, 'Casual');
  assert.equal(emptyDraft.notes, 'Relax');
  assert.deepEqual(emptyDraft.garmentNames, []);
  assert.deepEqual(emptyDraft.garmentIds, []);
  assert.equal(emptyDraft.image, undefined);
});

test('computeWardrobeAnalyticsBreakdown reconciles usage, CPW, amortization, and calendar/trip sources exactly', () => {
  const refDate = new Date(2026, 10, 29); // 2026-11-29

  const empty = computeWardrobeAnalyticsBreakdown([], BASE_LOCATION_OFFSETS, [], [], [], 0, refDate);
  assert.equal(empty.totalGarments, 0);
  assert.equal(empty.usedGarments, 0);
  assert.equal(empty.unusedGarments, 0);
  assert.equal(empty.usagePercent, 0);
  assert.equal(empty.avgCpw, '$0.00');
  assert.equal(empty.monthlySavings, 0);
  assert.equal(empty.garmentRows.length, 0);

  const calendarEntries = [
    {
      id: 'c-confirmed-1',
      date: '2026-11-20',
      title: 'Trabajo 1',
      occasion: 'Trabajo',
      garmentIds: ['g-beige-trench', 'g-black-silk-shirt'],
      garmentNames: ['Gabardina Beige', 'Camisa Seda Negra'],
      usageStatus: 'confirmed' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-confirmed-2',
      date: '2026-11-22',
      title: 'Trabajo 2',
      occasion: 'Trabajo',
      garmentIds: ['g-beige-trench'],
      garmentNames: ['Gabardina Beige'],
      usageStatus: 'confirmed' as const,
      source: 'custom' as const,
    },
    {
      id: 'c-future-ignored',
      date: '2026-12-05',
      title: 'Futuro',
      occasion: 'Noche',
      garmentIds: ['g-emerald-skirt'],
      garmentNames: ['Falda Midi Esmeralda'],
      usageStatus: 'pending' as const,
      source: 'custom' as const,
    },
  ];

  const sampleTrips = [
    {
      id: 'trip-done',
      destination: 'Milano',
      startDate: '2026-11-01',
      endDate: '2026-11-04',
      daysCount: 4,
      weatherNote: '12°C',
      dailyPlans: [],
      usageReviewStatus: 'confirmed' as const,
      items: [
        {
          id: 'pk-1',
          garmentId: 'g-beige-trench',
          name: 'Gabardina Beige',
          locationLabel: 'Armario Principal',
          packed: true,
          wornCount: 2,
        },
      ],
    },
  ];

  const disposed = [
    {
      id: 'disp-1',
      garmentId: 'old-1',
      name: 'Bota Cuero',
      brand: 'Zara',
      category: 'Calzado' as const,
      image: '',
      alt: 'Bota',
      spentAmount: 90,
      recoveredAmount: 45,
      outcome: 'sold' as const,
      date: '2026-11-15',
    },
  ];

  const garmentsWithUses = applyComputedUsesToGarments(INITIAL_GARMENTS, calendarEntries, sampleTrips, refDate);
  const metrics = calculateWardrobeMetrics(garmentsWithUses, BASE_LOCATION_OFFSETS, 0, disposed);
  const breakdown = computeWardrobeAnalyticsBreakdown(
    garmentsWithUses,
    BASE_LOCATION_OFFSETS,
    calendarEntries,
    sampleTrips,
    disposed,
    0,
    refDate
  );

  assert.equal(breakdown.totalGarments, metrics.totalGarments);
  assert.equal(breakdown.usedGarments, 2); // g-beige-trench (4 uses) + g-black-silk-shirt (1 use)
  assert.equal(breakdown.unusedGarments, metrics.totalGarments - 2);
  assert.equal(breakdown.usagePercent, metrics.usagePercent);
  assert.equal(breakdown.confirmedCalendarLooksCount, 2);
  assert.equal(breakdown.confirmedTripsCount, 1);
  assert.equal(breakdown.totalValue, metrics.totalValue);
  assert.equal(breakdown.totalUses, 5); // 4 + 1
  assert.equal(breakdown.avgCpw, metrics.avgCpw);
  assert.equal(breakdown.recoveredFromSales, 45);
  assert.equal(breakdown.disposedRecoveredCount, 1);
  assert.equal(breakdown.monthlySavings, metrics.monthlySavings);

  const trenchRow = breakdown.garmentRows.find((r) => r.id === 'g-beige-trench');
  assert.equal(trenchRow?.calendarUses, 2);
  assert.equal(trenchRow?.tripUses, 2);
  assert.equal(trenchRow?.totalUses, 4);
  assert.equal(trenchRow?.cpw, trenchRow ? trenchRow.price / 4 : null);
  assert.equal(
    trenchRow?.amortizedValue,
    trenchRow ? Math.round(trenchRow.price * (1 - 1 / 4) * 100) / 100 : -1
  );

  const unwornRow = breakdown.garmentRows.find((r) => r.id === 'g-emerald-skirt');
  assert.equal(unwornRow?.totalUses, 0);
  assert.equal(unwornRow?.cpw, null);
  assert.equal(unwornRow?.amortizedValue, 0);
});

test('classifyGarmentAvailability & partitionGarmentsByAvailability exclude laundry, dry clean, storage and lent garments', () => {
  const zones = [
    { name: 'Armario Principal', kind: 'armario' as const },
    { name: 'Lavandería', kind: 'cuidado' as const },
    { name: 'Tintorería', kind: 'cuidado' as const },
    { name: 'Caja Temporada', kind: 'almacenaje' as const },
    { name: 'Prestado', kind: 'cuidado' as const },
    { name: 'Vestidor Norte', kind: 'habitacion' as const },
  ];

  const readyCheck = classifyGarmentAvailability(
    { location: 'Armario Principal', subLocation: 'Barra derecha' },
    zones
  );
  assert.equal(readyCheck.kind, 'ready');
  assert.equal(readyCheck.availableForRecommendation, true);

  const virtualReady = classifyGarmentAvailability(
    { location: 'Vestidor Norte', subLocation: 'Perchero' },
    zones
  );
  assert.equal(virtualReady.kind, 'ready');
  assert.equal(virtualReady.availableForRecommendation, true);

  const laundryCheck = classifyGarmentAvailability(
    { location: 'Lavandería', subLocation: 'Cesta' },
    zones
  );
  assert.equal(laundryCheck.kind, 'laundry');
  assert.equal(laundryCheck.availableForRecommendation, false);

  const drycleanCheck = classifyGarmentAvailability(
    { location: 'Tintorería' },
    zones
  );
  assert.equal(drycleanCheck.kind, 'dryclean');
  assert.equal(drycleanCheck.availableForRecommendation, false);

  const storageCheck = classifyGarmentAvailability(
    { location: 'Caja Temporada', subLocation: 'Trastero B' },
    zones
  );
  assert.equal(storageCheck.kind, 'storage');
  assert.equal(storageCheck.badgeLabel, 'Trastero B');
  assert.equal(storageCheck.availableForRecommendation, false);

  const lentCheck = classifyGarmentAvailability(
    { location: 'Prestado', subLocation: 'Marta' },
    zones
  );
  assert.equal(lentCheck.kind, 'lent');
  assert.equal(lentCheck.availableForRecommendation, false);

  const sampleList = [
    { id: '1', location: 'Armario Principal' },
    { id: '2', location: 'Lavandería' },
    { id: '3', location: 'Tintorería' },
    { id: '4', location: 'Caja Temporada', subLocation: 'Trastero B' },
    { id: '5', location: 'Prestado', subLocation: 'Luis' },
    { id: '6', location: 'Vestidor Norte' },
  ];
  const partitioned = partitionGarmentsByAvailability(sampleList, zones);
  assert.deepEqual(
    partitioned.readyGarments.map((g) => g.id),
    ['1', '6']
  );
  assert.deepEqual(partitioned.countsByKind, {
    laundry: 1,
    dryclean: 1,
    storage: 1,
    lent: 1,
  });

  // Studio catalog excludes non-ready items even when matching seed curated items
  const testGarments = INITIAL_GARMENTS.map((g) =>
    g.id === 'g-beige-trench'
      ? { ...g, location: 'Lavandería' }
      : g.id === 'g-white-tee'
        ? { ...g, location: 'Prestado' }
        : g
  );
  const studioCatalog = buildStudioWardrobeCatalog(testGarments, [], zones);
  assert.equal(
    studioCatalog.some((c) => c.name === 'Gabardina Beige' || c.name === 'Camiseta Popelín Blanca'),
    false
  );
  assert.equal(isGarmentAvailableForRecommendation(testGarments[0], zones), true);
});

test('buildDailyOutfitProposals limits proposals to 3-5, excludes unavailable items, and reacts to weather and calendar', () => {
  const zones = [
    { name: 'Armario Principal', kind: 'armario' as const },
    { name: 'Lavandería', kind: 'cuidado' as const },
    { name: 'Prestado', kind: 'cuidado' as const },
  ];

  const baseUnavailableCount = INITIAL_GARMENTS.filter(
    (g) => !isGarmentAvailableForRecommendation(g, zones)
  ).length;

  // Move two ready items into laundry and lent out
  const garments = INITIAL_GARMENTS.map((g) => {
    if (g.id === 'g-black-silk-shirt') return { ...g, location: 'Lavandería' };
    if (g.id === 'g-white-sneakers') return { ...g, location: 'Prestado' };
    return g;
  });

  // Rainy cool day + work Google Calendar event
  const rainyWorkResult = buildDailyOutfitProposals({
    garments,
    homeZones: zones,
    weather: {
      temperatureC: 11,
      feelsLikeC: 9,
      conditionType: 'RAIN',
      conditionText: 'Lluvia ligera',
    },
    googleEvents: [
      {
        id: 'ev-1',
        summary: 'Reunión con cliente oficina',
        startDateKey: '2026-11-29',
        startTimeLabel: '10:00',
        allDay: false,
        calendarId: 'primary',
      },
    ],
    todayIso: '2026-11-29',
    maxVisible: 3,
  });

  // Never exceeds 3 when maxVisible is 3, and never contains laundry or lent garments
  assert.ok(rainyWorkResult.proposals.length >= 1 && rainyWorkResult.proposals.length <= 3);
  assert.equal(rainyWorkResult.excludedCount, baseUnavailableCount + 2);
  assert.equal(rainyWorkResult.weatherContext.isRainy, true);
  assert.equal(rainyWorkResult.calendarContext.targetOccasion, 'trabajo');

  for (const prop of rainyWorkResult.proposals) {
    assert.equal(prop.garmentIds.includes('g-black-silk-shirt'), false);
    assert.equal(prop.garmentIds.includes('g-white-sneakers'), false);
    assert.equal(prop.weatherReasonKey, 'rain');
  }

  // Requesting more expands cleanly up to 5 max (no endless random slot-machine)
  const expanded = buildDailyOutfitProposals({
    garments: INITIAL_GARMENTS,
    homeZones: zones,
    weather: {
      temperatureC: 25,
      feelsLikeC: 26,
      conditionType: 'CLEAR',
      conditionText: 'Despejado',
    },
    todayIso: '2026-11-29',
    maxVisible: 5,
  });
  assert.ok(expanded.proposals.length >= 3 && expanded.proposals.length <= 5);
  assert.equal(expanded.proposals[0].weatherReasonKey, 'warm');
});

test('getGuestTrialStatus enforces 3-garment trial cap until registration completes', () => {
  assert.equal(GUEST_TRIAL_GARMENT_LIMIT, 3);

  const initialGuest = getGuestTrialStatus(true, false, 0);
  assert.deepEqual(initialGuest, {
    active: true,
    limit: 3,
    used: 0,
    remaining: 3,
    limitReached: false,
  });

  const twoUsed = getGuestTrialStatus(true, false, 2);
  assert.equal(twoUsed.remaining, 1);
  assert.equal(twoUsed.limitReached, false);

  const threeUsed = getGuestTrialStatus(true, false, 3);
  assert.equal(threeUsed.remaining, 0);
  assert.equal(threeUsed.limitReached, true);

  // Once user completes registration, guest limit no longer restricts cataloging
  const registeredUser = getGuestTrialStatus(false, true, 3);
  assert.equal(registeredUser.active, false);
  assert.equal(registeredUser.limitReached, false);
});

test('classifyGarmentAvailability respects closet/room zones over organizer or stale subLocations', () => {
  const zones = [
    { name: 'Armario Principal', kind: 'armario' as const },
    { name: 'Vestidor Invitados', kind: 'habitacion' as const },
    { name: 'Lavandería', kind: 'cuidado' as const },
    { name: 'Caja Temporada', kind: 'almacenaje' as const },
  ];

  // Garment moved back to Armario Principal with stale laundry/storage subLocation must still be ready
  const movedFromLaundry = classifyGarmentAvailability(
    { location: 'Armario Principal', subLocation: 'Cesta de Lavandería' },
    zones
  );
  assert.equal(movedFromLaundry.kind, 'ready');
  assert.equal(movedFromLaundry.availableForRecommendation, true);

  const movedFromStorage = classifyGarmentAvailability(
    { location: 'Armario Principal', subLocation: 'Trastero' },
    zones
  );
  assert.equal(movedFromStorage.kind, 'ready');
  assert.equal(movedFromStorage.availableForRecommendation, true);

  // Organizer labels like "Box sciarpe" or "Scatola cinture" inside a closet must stay ready
  const organizedClosetItem = classifyGarmentAvailability(
    { location: 'Vestidor Invitados', subLocation: 'Scatola cinture' },
    zones
  );
  assert.equal(organizedClosetItem.kind, 'ready');
  assert.equal(organizedClosetItem.availableForRecommendation, true);

  // Custom care zone remains unavailable even without Spanish keywords
  const customCare = classifyGarmentAvailability(
    { location: 'Cesto Nero', subLocation: 'Lavaggio delicati' },
    [{ name: 'Cesto Nero', kind: 'cuidado' }]
  );
  assert.equal(customCare.kind, 'laundry');
  assert.equal(customCare.availableForRecommendation, false);
});

test('resolveSubLocationAfterMove and applyGarmentUpdates clear stale subLocations across spaces', () => {
  assert.equal(
    resolveSubLocationAfterMove('Lavandería', 'Cesta de Lavandería', 'Armario Principal'),
    undefined
  );
  assert.equal(
    resolveSubLocationAfterMove('Armario Principal', 'Barra A', 'Armario Principal'),
    'Barra A'
  );

  const laundryGarment = INITIAL_GARMENTS.find((g) => g.id === 'g-white-tee')!;
  const returnedToCloset = applyGarmentUpdates(laundryGarment, {
    location: 'Armario Principal',
  });
  assert.equal(returnedToCloset.location, 'Armario Principal');
  assert.equal(returnedToCloset.subLocation, undefined);
});

test('isGarmentOutOfSeason evaluates seasons accurately by hemisphere month', () => {
  const novDate = new Date(2026, 10, 29); // November (Autumn/Winter)
  assert.equal(isGarmentOutOfSeason('Otoño/Invierno', novDate), false);
  assert.equal(isGarmentOutOfSeason('Todo el año', novDate), false);
  assert.equal(isGarmentOutOfSeason('Primavera/Verano', novDate), true);

  const julDate = new Date(2026, 6, 15); // July (Spring/Summer)
  assert.equal(isGarmentOutOfSeason('Primavera/Verano', julDate), false);
  assert.equal(isGarmentOutOfSeason('Todo el año', julDate), false);
  assert.equal(isGarmentOutOfSeason('Otoño/Invierno', julDate), true);
});

test('filterGarments, computeSeasonCounts, and formatGarmentSeasonLabel support full season filtering and period status', () => {
  const novDate = new Date(2026, 10, 29); // November (Autumn/Winter)
  const julDate = new Date(2026, 6, 15); // July (Spring/Summer)

  const sample = [
    ...INITIAL_GARMENTS,
    { ...INITIAL_GARMENTS[0], id: 'g-all-year', name: 'Cinturón Piel', season: 'Todo el año' as const },
  ];

  const countsNov = computeSeasonCounts(sample, novDate);
  assert.equal(countsNov.total, 10);
  assert.equal(countsNov.bySeason['Primavera/Verano'], 5);
  assert.equal(countsNov.bySeason['Otoño/Invierno'], 4);
  assert.equal(countsNov.bySeason['Todo el año'], 1);
  assert.equal(countsNov.inSeason, 5); // 4 Otoño/Invierno + 1 Todo el año
  assert.equal(countsNov.outOfSeason, 5); // 5 Primavera/Verano

  const outNov = filterGarments(
    sample,
    { query: '', location: 'Todo', category: 'Todo', color: null, season: null, seasonStatus: 'out-of-season' },
    novDate
  );
  assert.equal(outNov.length, 5);
  assert.ok(outNov.every((g) => g.season === 'Primavera/Verano'));

  const inNov = filterGarments(
    sample,
    { query: '', location: 'Todo', category: 'Todo', color: null, season: null, seasonStatus: 'in-season' },
    novDate
  );
  assert.equal(inNov.length, 5);
  assert.ok(inNov.every((g) => g.season === 'Otoño/Invierno' || g.season === 'Todo el año'));

  const outJul = filterGarments(
    sample,
    { query: '', location: 'Todo', category: 'Todo', color: null, season: null, seasonStatus: 'out-of-season' },
    julDate
  );
  assert.equal(outJul.length, 4);
  assert.ok(outJul.every((g) => g.season === 'Otoño/Invierno'));

  const allYearOnly = filterGarments(
    sample,
    { query: '', location: 'Todo', category: 'Todo', color: null, season: 'Todo el año' },
    novDate
  );
  assert.equal(allYearOnly.length, 1);
  assert.equal(allYearOnly[0].id, 'g-all-year');

  assert.equal(formatGarmentSeasonLabel('Primavera/Verano', 'it'), 'Primavera/Estate');
  assert.equal(formatGarmentSeasonLabel('Otoño/Invierno', 'it'), 'Autunno/Inverno');
  assert.equal(formatGarmentSeasonLabel('Todo el año', 'it'), 'Tutto l’anno');
  assert.equal(formatGarmentSeasonLabel('Primavera/Verano', 'en'), 'Spring/Summer');
});

test('shouldShowPreLoginSplash shows on initial load and respects ?autostart=1, deep links, and dismissal', () => {
  assert.equal(shouldShowPreLoginSplash('', false), true);
  assert.equal(shouldShowPreLoginSplash('?screen=onboarding', false), false);
  assert.equal(shouldShowPreLoginSplash('?autostart=1', false), false);
  assert.equal(shouldShowPreLoginSplash('?screen=armario', false), false);
  assert.equal(shouldShowPreLoginSplash('', true), false);
});

test('resolveConnectedAccountAutoLogin enters directly when connected/registered and shows login only when unauthenticated or signed out', () => {
  const unregistered = { ...INITIAL_USER_PROFILE, registered: false, email: '' };
  const registered = { ...INITIAL_USER_PROFILE, registered: true, email: 'elena@wearwhere.app' };

  // No session & not registered -> show login options
  assert.equal(
    resolveConnectedAccountAutoLogin({
      hasVerifiedFirebaseUser: false,
      signedOut: false,
      userProfile: unregistered,
      savedEmailProfile: null,
    }).shouldAutoEnter,
    false
  );

  // Active Firebase verified user -> auto-enter without confirmation
  const fbDecision = resolveConnectedAccountAutoLogin({
    hasVerifiedFirebaseUser: true,
    signedOut: false,
    userProfile: unregistered,
    savedEmailProfile: null,
  });
  assert.equal(fbDecision.shouldAutoEnter, true);
  assert.equal(fbDecision.reason, 'firebase_session');

  // Registered profile on device and not signed out -> auto-enter without confirmation
  const regDecision = resolveConnectedAccountAutoLogin({
    hasVerifiedFirebaseUser: false,
    signedOut: false,
    userProfile: registered,
    savedEmailProfile: null,
  });
  assert.equal(regDecision.shouldAutoEnter, true);
  assert.equal(regDecision.reason, 'registered_profile');

  // Saved email account and not signed out -> auto-enter without confirmation
  const savedDecision = resolveConnectedAccountAutoLogin({
    hasVerifiedFirebaseUser: false,
    signedOut: false,
    userProfile: unregistered,
    savedEmailProfile: registered,
  });
  assert.equal(savedDecision.shouldAutoEnter, true);
  assert.equal(savedDecision.reason, 'saved_email_profile');
  assert.equal(savedDecision.resolvedProfile?.email, 'elena@wearwhere.app');

  // Explicitly signed out -> must NOT auto-enter, must show login options
  assert.equal(
    resolveConnectedAccountAutoLogin({
      hasVerifiedFirebaseUser: true,
      signedOut: true,
      userProfile: registered,
      savedEmailProfile: registered,
    }).shouldAutoEnter,
    false
  );
});

test('createEmptyUserWorkspace, sanitizeOptionalFirestoreId, and shouldResetWorkspaceForRegistration enforce empty DB on new registration', () => {
  const empty = createEmptyUserWorkspace('it');
  assert.equal(empty.language, 'it');
  assert.deepEqual(empty.garments, []);
  assert.deepEqual(empty.homeZones, []);
  assert.deepEqual(empty.disposedGarments, []);
  assert.deepEqual(empty.calendarOutfits, []);
  assert.deepEqual(empty.trips, []);
  assert.deepEqual(empty.savedLooks, []);
  assert.deepEqual(empty.vtonPhotos, []);
  assert.deepEqual(empty.wornTodayIds, []);
  assert.equal(empty.challengeAccepted, false);
  assert.equal(empty.tryOnQuotaUsed, 0);
  assert.equal(empty.selectedVtonPhotoId, '');
  assert.equal(empty.activeTripId, '');

  assert.equal(sanitizeOptionalFirestoreId(''), '');
  assert.equal(sanitizeOptionalFirestoreId('   '), '');
  assert.equal(sanitizeOptionalFirestoreId('photo_123'), 'photo_123');

  // Brand-new registration resets workspace
  assert.equal(
    shouldResetWorkspaceForRegistration({
      wasRegistered: false,
      isGuestMode: false,
      signedOut: false,
      existingEmail: '',
      nextEmail: 'mario@example.com',
    }),
    true
  );

  // Guest converting to registered account resets workspace (removes demo items)
  assert.equal(
    shouldResetWorkspaceForRegistration({
      wasRegistered: false,
      isGuestMode: true,
      signedOut: false,
      existingEmail: '',
      nextEmail: 'mario@example.com',
    }),
    true
  );

  // New user signing up while another account is signed out resets workspace
  assert.equal(
    shouldResetWorkspaceForRegistration({
      wasRegistered: true,
      isGuestMode: false,
      signedOut: true,
      existingEmail: 'elena@wearwhere.app',
      nextEmail: 'mario@example.com',
    }),
    true
  );

  // Currently active user editing their own profile preserves their workspace
  assert.equal(
    shouldResetWorkspaceForRegistration({
      wasRegistered: true,
      isGuestMode: false,
      signedOut: false,
      existingEmail: 'mario@example.com',
      nextEmail: 'Mario@Example.com',
    }),
    false
  );
});

test('buildUserStudioDrawerItems returns ONLY user-uploaded available garments for active category', () => {
  assert.deepEqual(buildUserStudioDrawerItems([], 'Tops', INITIAL_HOME_ZONES), []);
  assert.deepEqual(buildUserStudioDrawerItems([], 'Calzado', INITIAL_HOME_ZONES), []);
  assert.deepEqual(buildUserStudioDrawerItems([], 'Accesorios', INITIAL_HOME_ZONES), []);

  const userGarments = [
    {
      ...INITIAL_GARMENTS[2],
      id: 'user-top-1',
      name: 'Camisa Lino Propia',
      category: 'Tops' as const,
      location: 'Armario Principal',
    },
    {
      ...INITIAL_GARMENTS[3],
      id: 'user-top-laundry',
      name: 'Camiseta en Lavandería',
      category: 'Tops' as const,
      location: 'Lavandería',
    },
  ];
  const tops = buildUserStudioDrawerItems(userGarments, 'Tops', INITIAL_HOME_ZONES);
  assert.equal(tops.length, 1);
  assert.equal(tops[0].id, 'wb-user-top-1');
  assert.equal(tops[0].name, 'Camisa Lino Propia');
});

test('canConfirmGarmentBatchSave requires at least one configured wardrobe/space assigned to every item', () => {
  const itemWithoutSpace = createScannedBatchItemFromPhoto({
    imageDataUrl: 'data:image/webp;base64,abc',
    source: 'upload',
    locationName: '',
    index: 1,
  });
  const itemWithSpace = createScannedBatchItemFromPhoto({
    imageDataUrl: 'data:image/webp;base64,abc',
    source: 'upload',
    locationName: 'Armario Dormitorio',
    index: 1,
  });
  const zones = [
    {
      id: 'z-1',
      name: 'Armario Dormitorio',
      kind: 'armario' as const,
      isDefault: false,
      isVirtual: false,
    },
  ];

  assert.equal(canConfirmGarmentBatchSave([itemWithoutSpace], []), false);
  assert.equal(canConfirmGarmentBatchSave([itemWithSpace], []), false);
  assert.equal(canConfirmGarmentBatchSave([], zones), false);
  assert.equal(canConfirmGarmentBatchSave([itemWithoutSpace], zones), false);
  assert.equal(
    canConfirmGarmentBatchSave([{ ...itemWithSpace, locationName: 'Espacio Inexistente' }], zones),
    false
  );
  assert.equal(canConfirmGarmentBatchSave([itemWithSpace], zones), true);
});

test('canSaveTryOnLookToCalendar enables calendar saving only when at least one saved look exists and is selected', () => {
  const sampleLook = {
    id: 'look-saved-1',
    title: 'Look Oficina',
    occasion: 'Oficina',
    harmonyScore: 92,
    savedAt: '2026-11-29T10:00:00.000Z',
    items: [],
  };

  assert.equal(
    canSaveTryOnLookToCalendar({
      savedLooks: [],
      selectedSavedLookId: '',
      lookTab: 'saved',
    }),
    false
  );
  assert.equal(
    canSaveTryOnLookToCalendar({
      savedLooks: [sampleLook],
      selectedSavedLookId: '',
      lookTab: 'saved',
    }),
    false
  );
  assert.equal(
    canSaveTryOnLookToCalendar({
      savedLooks: [sampleLook],
      selectedSavedLookId: sampleLook.id,
      lookTab: 'wardrobe',
    }),
    false
  );
  assert.equal(
    canSaveTryOnLookToCalendar({
      savedLooks: [sampleLook],
      selectedSavedLookId: sampleLook.id,
      lookTab: 'saved',
    }),
    true
  );
});

test('imageOptimizer pure helpers scale proportionally and parse EXIF orientation safely', () => {
  assert.deepEqual(calculateScaledDimensions(4032, 3024, 1024), {
    width: 1024,
    height: 768,
  });
  assert.deepEqual(calculateScaledDimensions(1500, 3000, 1024), {
    width: 512,
    height: 1024,
  });
  assert.deepEqual(calculateScaledDimensions(640, 480, 1024), {
    width: 640,
    height: 480,
  });

  const pngStub = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
  assert.equal(readJpegExifOrientation(pngStub), 1);

  const jpegBytes = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe1, // APP1
    0x00, 0x22, // length = 34
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    0x49, 0x49, // Little endian "II"
    0x2a, 0x00, // TIFF magic 42
    0x08, 0x00, 0x00, 0x00, // IFD0 offset = 8
    0x01, 0x00, // 1 entry
    0x12, 0x01, // Tag 0x0112 (Orientation)
    0x03, 0x00, // Type SHORT
    0x01, 0x00, 0x00, 0x00, // Count 1
    0x06, 0x00, 0x00, 0x00, // Value = 6 (Rotate 90 CW)
    0x00, 0x00, 0x00, 0x00, // Next IFD = 0
  ]);
  assert.equal(readJpegExifOrientation(jpegBytes.buffer), 6);

  assert.equal(
    buildCleanFileName('../../My Photo — Summer (1).HEIC', 'image/webp'),
    'my_photo_summer_1_scrubbed.webp'
  );
  assert.equal(buildCleanFileName('IMG_001.JPG', 'image/jpeg'), 'img_001_scrubbed.jpg');
  assert.equal(buildCleanFileName('   ', 'image/webp'), 'garment_scrubbed.webp');
});

test('canCompleteLookWithAi and canRunTryOnAiEvaluation require explicit look or garment selection', () => {
  assert.equal(canCompleteLookWithAi([]), false);
  assert.equal(canCompleteLookWithAi([{ id: 'canvas-top-1' }]), true);

  assert.equal(canRunTryOnAiEvaluation({ hasActivePhoto: false, chosenPiecesCount: 0 }), false);
  assert.equal(canRunTryOnAiEvaluation({ hasActivePhoto: true, chosenPiecesCount: 0 }), false);
  assert.equal(canRunTryOnAiEvaluation({ hasActivePhoto: false, chosenPiecesCount: 2 }), false);
  assert.equal(canRunTryOnAiEvaluation({ hasActivePhoto: true, chosenPiecesCount: 1 }), true);
});

test('isGoogleCalendarInsufficientScopeError and formatCalendarErrorMessage detect 403 scope errors accurately', () => {
  const raw403Body = JSON.stringify({
    error: {
      code: 403,
      message: 'Request had insufficient authentication scopes.',
      errors: [{ message: 'Insufficient Permission', reason: 'insufficientPermissions' }],
    },
  });

  assert.equal(isGoogleCalendarInsufficientScopeError(403, raw403Body), true);
  assert.equal(isGoogleCalendarInsufficientScopeError(401, raw403Body), false);
  assert.equal(isGoogleCalendarInsufficientScopeError(403, 'Not Found'), false);

  const scopeErr = Object.assign(
    new Error('Google Calendar permissions missing (insufficient authentication scopes).'),
    { status: 403 }
  );
  assert.match(formatCalendarErrorMessage(scopeErr, 'it'), /Mancano i permessi di Google Calendar/);
  assert.match(formatCalendarErrorMessage(scopeErr, 'es'), /Faltan permisos de Google Calendar/);
  assert.match(formatCalendarErrorMessage(scopeErr, 'en'), /Google Calendar permissions are missing/);

  const expiredErr = Object.assign(new Error('Google Calendar session expired.'), { status: 401 });
  assert.match(formatCalendarErrorMessage(expiredErr, 'it'), /sessione di Google Calendar è scaduta/);
});

















