import type { LanguageCode } from '../types/wardrobe';

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  es: 'Español (ES)',
  en: 'English (UK)',
  it: 'Italiano (IT)',
};

export interface Translations {
  nav: {
    home: string;
    wardrobe: string;
    addGarment: string;
    studio: string;
    analytics: string;
  };
  headers: {
    home: string;
    wardrobe: string;
    studio: string;
    analytics: string;
    calendar: string;
    newEntry: string;
    tryOn: string;
  };
  onboarding: {
    stepLabel: string;
    previewBadge: string;
    headline: string;
    physicalLocation: string;
    synced: string;
    cloudTitle: string;
    guestPrivacy: string;
    continueApple: string;
    continueGoogle: string;
    continueEmail: string;
    enterGuest: string;
    quickEnterAs: (label: string) => string;
    quickEnterHint: string;
    existingEmailToggle: string;
    emailLoginTitle: string;
    emailInputLabel: string;
    passwordInputLabel: string;
    emailLoginCta: string;
    emailNotFound: string;
    wrongPassword: string;
    guestTrialTitle: string;
    guestTrialDesc: string;
    guestTrialCta: string;
  };
  preLogin: {
    subtitle: string;
    continueCta: string;
    enterDirectCta: string;
    replayCta: string;
  };
  registration: {
    stepLabel: string;
    titleOAuth: string;
    titleEmail: string;
    subtitleOAuth: string;
    subtitleEmail: string;
    connectedGoogle: string;
    connectedApple: string;
    emailMethodBadge: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    confirmPasswordLabel: string;
    cityLabel: string;
    cityPlaceholder: string;
    styleLabel: string;
    sizeLabel: string;
    termsLabel: string;
    submitOAuth: string;
    submitEmail: string;
    switchMethod: string;
  };
  home: {
    greeting: string;
    greetingAnonymous: string;
    subtitle: string;
    subtitleAnonymous: string;
    weather: string;
    locatingWeather: string;
    liveGpsLabel: string;
    cityFallbackLabel: string;
    refreshWeather: string;
    feelsLike: string;
    humidity: string;
    work: string;
    casual: string;
    evening: string;
    wearToday: string;
    wearConfirmed: string;
    pieces: string;
    tryOnCta: string;
    wardrobeSummaryTitle: string;
    garmentsCountLabel: string;
    spacesCountLabel: string;
    quickActionsTitle: string;
    openStudioBtn: string;
    savedLooksBtn: (count: number) => string;
    openCalendarBtn: string;
    openSuitcaseBtn: string;
    scanGarmentBtn: string;
    dailyOutfitsTitle: string;
    dailyOutfitsSubtitle: (count: number) => string;
    loadMoreLooksBtn: string;
    showTopLooksBtn: string;
    weatherReasonRain: string;
    weatherReasonCold: string;
    weatherReasonMild: string;
    weatherReasonWarm: string;
    calendarMatchLabel: (eventTitle: string) => string;
    excludedCountHint: (count: number) => string;
    noReadyGarmentsHint: string;
    addedTodayBadge: string;
  };
  wardrobe: {
    searchPlaceholder: string;
    all: string;
    allSpaces: string;
    spacesTitle: string;
    addSpace: string;
    virtualRoomBadge: string;
    spaceNamePlaceholder: string;
    spaceRoomPlaceholder: string;
    createSpace: string;
    advancedFilters: string;
    perWear: string;
    emptyState: string;
    resetFilters: string;
    moveLocation: string;
    physicalLocationsGroup: string;
    virtualSpacesGroup: string;
    quickCreateVirtualSpace: string;
    tryOnItem: string;
    disposeTitle: string;
    sellAction: string;
    donateAction: string;
    discardAction: string;
    salePriceLabel: string;
    confirmSell: string;
    confirmDonate: string;
    confirmDiscard: string;
    cancelAction: string;
    editBtn: string;
    editTitle: string;
    nameLabel: string;
    brandLabel: string;
    fabricLabel: string;
    fabricCustomOption: string;
    fabricCustomPlaceholder: string;
    categoryLabel: string;
    colorLabel: string;
    seasonLabel: string;
    locationLabel: string;
    subLocationLabel: string;
    subLocationPlaceholder: string;
    priceLabel: string;
    usesLabel: string;
    changePhotoBtn: string;
    saveEditBtn: string;
    savedEditNotice: string;
    editSpaceBtn: string;
    editSpaceTitle: string;
    spaceNameLabel: string;
    spaceRoomLabel: string;
    spaceKindLabel: string;
    spaceKindArmario: string;
    spaceKindHabitacion: string;
    spaceKindAlmacenaje: string;
    spaceKindCuidado: string;
    spaceModeLabel: string;
    spaceModePhysical: string;
    spaceModeVirtual: string;
    saveSpaceBtn: string;
    deleteSpaceBtn: string;
    statusLaundry: string;
    statusDryclean: string;
    statusStorage: string;
    statusInStorage: string;
    statusLent: string;
    statusReady: string;
    unavailableBannerHint: string;
    seasonFilterTitle: string;
    seasonAll: string;
    seasonInSeasonFilter: string;
    seasonOutOfSeasonFilter: string;
    outOfSeasonBadge: string;
    outOfSeasonModalHint: (seasonLabel: string, currentPeriodLabel: string) => string;
  };
  scanner: {
    activeBadge: string;
    removingBg: string;
    scanningAi: string;
    rescanAi: string;
    scanErrorFallback: string;
    readySuffix: string;
    takePhoto: string;
    uploadPhoto: string;
    changePhotoBtn: string;
    captureShot: string;
    closeCamera: string;
    switchCamera: string;
    cameraUnavailable: string;
    noGarmentsTitle: string;
    noGarmentsDesc: string;
    removeBatchItem: string;
    garmentName: string;
    brandLabel: string;
    fabricLabel: string;
    fabricUnsetOption: string;
    fabricCustomOption: string;
    fabricCustomPlaceholder: string;
    categoryLabel: string;
    seasonLabel: string;
    colorLabel: string;
    physicalLocation: string;
    noSpaceOption: string;
    noSpacesRequiredTitle: string;
    noSpacesRequiredDesc: string;
    createSpaceCta: string;
    subLocationLabel: string;
    subLocationPlaceholder: string;
    purchasePrice: string;
    usesLabel: string;
    saveBatch: (count: number) => string;
    savedBatch: (count: number) => string;
  };
  studio: {
    saveLook: string;
    saved: string;
    updateLookBtn: string;
    updatedLookToast: string;
    deleteLookBtn: string;
    deletedLookToast: string;
    newLookBtn: string;
    lookTitlePlaceholder: string;
    emptyCanvasTitle: string;
    emptyCanvasDesc: string;
    clearCanvas: string;
    tabCreate: string;
    tabSavedLooks: (count: number) => string;
    savedLooksTitle: string;
    savedLooksSubtitle: string;
    noSavedLooks: string;
    clickToEditLook: string;
    needLookTitleToast: string;
    needGarmentsToast: string;
    editingBadge: string;
    selectedPieces: (count: number) => string;
    piecesCount: (count: number) => string;
    colorHarmony: string;
    flatLayCanvas: string;
    aiComplete: string;
    aiCompleteRequiresSelectionHint: string;
    aiCompleting: string;
    aiPanelTitle: string;
    aiRefresh: string;
    aiClose: string;
    aiOwnedTitle: string;
    aiOwnedEmpty: string;
    aiApplyOne: string;
    aiAppliedOne: string;
    aiApplyAll: string;
    aiShoppingTitle: string;
    aiLabelType: string;
    aiLabelStyle: string;
    aiLabelColor: string;
    aiErrorFallback: string;
    aiRetry: string;
    openTryOn: string;
    saveCalendar: string;
    savedCalendar: string;
    viewCalendar: string;
    emptyDrawerWardrobe: string;
    emptyDrawerCategory: string;
    addGarmentBtn: string;
  };
  tryOn: {
    quota: (used: number, max: number) => string;
    before: string;
    after: string;
    garmentsInLook: string;
    piecesCount: (count: number) => string;
    saveCalendar: string;
    savedCalendar: string;
    viewCalendar: string;
    saveCalendarRequiresLookHint: string;
    analyzeFitRequiresSelectionHint: string;
    photosTitle: string;
    uploadPhoto: string;
    takeCameraPhoto: string;
    neutralBaseBtn: string;
    neutralBaseBadge: string;
    deletePhoto: string;
    noPhotosEmpty: string;
    selectLookTitle: string;
    savedLooksTab: string;
    wardrobeItemsTab: string;
    noSavedLooksHint: string;
    openStudioBtn: string;
    analyzeFitBtn: string;
    analyzingFit: string;
    fitScoreLabel: (score: number) => string;
    fitVerdictTitle: string;
    aiImageNoticeTitle: string;
    aiImageNoticeBody: string;
    cameraTitle: string;
    cameraCaptureBtn: string;
    cameraCancelBtn: string;
    cameraErrorFallback: string;
    photoNamePlaceholder: string;
    markAsNeutralLabel: string;
    modeSingle: string;
    modeCompare: string;
    compareTitle: string;
    compareSubtitle: string;
    slotALabel: string;
    slotBLabel: string;
    swapBtn: string;
    pickingForSlot: (slot: 'A' | 'B') => string;
    compareNeedTwo: string;
    compareCardTypePhoto: string;
    compareCardTypeLook: string;
    compareCardTypeNeutral: string;
    comparePiecesLabel: string;
    compareHarmonyLabel: string;
    compareOccasionLabel: string;
    compareAiBtn: string;
    compareAiLoading: string;
    compareWinnerPrefix: string;
    compareTieLabel: string;
    compareProsA: string;
    compareProsB: string;
    compareTipLabel: string;
    chooseForCalendarA: string;
    chooseForCalendarB: string;
    emptySlotHint: (slot: 'A' | 'B') => string;
    catvtonTitle: string;
    catvtonQuotaRemaining: (remaining: number, max: number) => string;
    catvtonGenerateBtn: string;
    catvtonRegenerateBtn: string;
    catvtonRetryBtn: string;
    catvtonResetBtn: string;
    catvtonStepUploading: string;
    catvtonStepAnalyzing: string;
    catvtonStepDiffusion: string;
    catvtonStepFinalizing: string;
    catvtonColdStartHint: string;
    catvtonBeforeLabel: string;
    catvtonAfterLabel: string;
    catvtonSliderAria: string;
    catvtonSliderHint: string;
    catvtonQuotaExhausted: string;
    catvtonNeedInputs: string;
    catvtonRateLimitTitle: string;
    catvtonPayloadTooLarge: string;
    catvtonServerUnavailable: string;
    catvtonTimeoutMsg: string;
    catvtonRateLimitMsg: string;
    nanoBananaPromptLabel: string;
    nanoBananaPromptPlaceholder: string;
    nanoBananaEditPromptPlaceholder: string;
    nanoBananaApplyEditBtn: string;
    nanoBananaApiKeyHint: string;
    nanoBananaSuggestions: string[];
  };
  analytics: {
    tabAnalytics: string;
    tabSuitcase: string;
    monthlyUsage: string;
    usageSummary: (percent: number, used: number, total: number) => string;
    profitability: string;
    avgCpw: string;
    investmentSummary: (totalValue: number, totalUses: number) => string;
    amortizedValueLabel: (amount: number) => string;
    cpwDeltaLabel: (deltaPercent: number) => string;
    forgottenTitle: string;
    unusedUsesLabel: (uses: number) => string;
    forgottenPrompt: (price: number, nextCpw: number) => string;
    noGarmentsPrompt: string;
    aiIdeasTitle: string;
    aiGenerating: string;
    aiGenerateBtn: string;
    aiIdlePrompt: string;
    aiRefresh: string;
    aiErrorFallback: string;
    aiWeatherTag: string;
    aiHistoryTag: string;
    savedLooksBtn: (count: number) => string;
    savedLooksSubtitle: string;
    savedLooksModalTitle: string;
    savedLooksEmpty: string;
    lastUsedLabel: (date: string) => string;
    neverUsedLabel: string;
    savedOnLabel: (date: string) => string;
    usageCountLabel: (count: number) => string;
    openInStudio: string;
    closeModal: string;
    tapToChoose: string;
    acceptChallenge: string;
    challengeAccepted: string;
    historyTitle: string;
    historySubtitle: string;
    totalSpent: string;
    totalRecovered: string;
    netBalance: string;
    outcomeAll: string;
    outcomeSold: string;
    outcomeDonated: string;
    outcomeDiscarded: string;
    spentLabel: string;
    recoveredLabel: string;
    emptyHistory: string;
    restoreToWardrobe: string;
    readOnlyDetailBadge: string;
    viewBreakdownHint: string;
    usageDetailTitle: string;
    profitabilityDetailTitle: string;
    usageFormulaTitle: string;
    usageFormulaDesc: (used: number, total: number, pct: number) => string;
    wornGarmentsLabel: string;
    unwornGarmentsLabel: string;
    usageSourcesTitle: string;
    usageSourcesDesc: (looks: number, trips: number) => string;
    garmentUsesBreakdownTitle: string;
    calendarUsesTag: (count: number) => string;
    tripUsesTag: (count: number) => string;
    cpwFormulaTitle: string;
    cpwFormulaDesc: (totalValue: number, totalUses: number, avgCpw: string) => string;
    cpwVsFirstWearDesc: (avgFirst: number, avgCpw: string, delta: number) => string;
    amortizedFormulaTitle: string;
    repeatWearFormulaLabel: string;
    recoveredFormulaLabel: (count: number) => string;
    totalAmortizedFormulaLabel: string;
    garmentCostBreakdownTitle: string;
    amortizedTag: (amount: number) => string;
    noUsesYetCpw: string;
  };
  suitcase: {
    badge: string;
    tripTitle: string;
    weather: string;
    progress: (packed: number, total: number, pct: number) => string;
    dailyPlan: string;
    capsuleCount: string;
    checklistTitle: string;
    tapToCheck: string;
    inSuitcase: string;
    pending: string;
    myTrips: string;
    newTrip: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    startDateLabel: string;
    endDateLabel: string;
    weatherLabel: string;
    weatherPlaceholder: string;
    createTripCta: string;
    cancel: string;
    deleteTrip: string;
    daysSuffix: (days: number) => string;
    addItemTitle: string;
    fromWardrobe: string;
    customItemPlaceholder: string;
    locationSelectLabel: string;
    addItemBtn: string;
    emptyChecklist: string;
    removeItem: string;
    addLookBtn: string;
    editLookTitle: string;
    lookDayLabel: string;
    lookTitleLabel: string;
    lookSubtitleLabel: string;
    saveLookChanges: string;
    deleteLookBtn: string;
    emptyLooks: string;
    availableInLocation: (loc: string, count: number) => string;
    allLocations: string;
    noneAvailableInLocation: string;
    selectToPackHint: string;
    addSelectedToSuitcase: (count: number) => string;
    clearSelection: string;
    pastTripsBtn: (count: number) => string;
    activeTripsBtn: (count: number) => string;
    pastTripReadOnlyBadge: string;
    pastTripReadOnlyHint: string;
    readOnlyChecklistTag: string;
    noUpcomingTrips: string;
    noPastTrips: string;
    evaluateWeatherBtn: string;
    evaluatingWeather: string;
    weatherBasisForecast: string;
    weatherBasisSeasonal: string;
    weatherBasisHistorical: string;
    weatherErrorFallback: string;
    weatherRainyDays: (count: number) => string;
    weatherAutoHint: string;
  };
  calendar: {
    title: string;
    subtitle: string;
    today: string;
    weekdayShort: [string, string, string, string, string, string, string];
    outfitsForDay: string;
    noOutfitsForDay: string;
    addOutfitBtn: string;
    lookTitleLabel: string;
    lookTitlePlaceholder: string;
    occasionLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    selectGarmentsLabel: string;
    saveToDayBtn: string;
    quickFromHome: string;
    savedLooksLabel: string;
    savedLooksEmptyHint: string;
    openStudioForLooksBtn: string;
    addSavedLookToDateBtn: string;
    selectedSavedLookBadge: string;
    savedLookPiecesCount: (count: number) => string;
    deleteOutfit: string;
    gcalCardTitle: string;
    gcalConnectDesc: string;
    gcalConnectCta: string;
    gcalConnectedBadge: string;
    gcalSelectCalendar: string;
    gcalRefreshBtn: string;
    gcalDisconnectBtn: string;
    gcalEventsForDay: string;
    gcalNoEvents: string;
    gcalSyncOutfitBtn: string;
    gcalUpdateEventBtn: string;
    gcalDeleteEventBtn: string;
    gcalSyncedBadge: string;
    gcalConfirmUpdateTitle: string;
    gcalConfirmUpdateBody: (title: string, calName: string) => string;
    gcalConfirmDeleteTitle: string;
    gcalConfirmDeleteBody: (title: string, calName: string) => string;
    gcalConfirmAction: string;
    gcalCancelAction: string;
    gcalAllDayLabel: string;
    gcalLoading: string;
    gcalLinkedProfileLabel: string;
    gcalSessionPausedBadge: string;
    gcalReconnectDesc: string;
    gcalReconnectBtn: string;
    gcalSwitchAccountBtn: string;
    gcalConfirmDisconnectTitle: string;
    gcalConfirmDisconnectBody: (email: string) => string;
  };
  profile: {
    emptyNameFallback: string;
    syncedPrefix: string;
    syncing: string;
    syncedNow: string;
    firebaseConnectedLabel: (email: string) => string;
    firebaseNotConnectedLabel: string;
    firebaseConnectBtn: string;
    firebaseSignOutBtn: string;
    changePhoto: string;
    addPhoto: string;
    changePhotoTitle: string;
    uploadFromGallery: string;
    takeLivePhoto: string;
    removePhoto: string;
    photoUpdated: string;
    photoRemoved: string;
    captureSelfie: string;
    cameraUnavailable: string;
    vtonTitle: string;
    activeCount: (count: number) => string;
    selected: string;
    addNewPhoto: string;
    homeZones: string;
    syncLabel: string;
    defaultBadge: string;
    addCustomZone: string;
    save: string;
    offlineCache: string;
    resetDatabase: string;
    resetDatabaseDone: string;
    exportInventory: string;
    privacyPolicy: string;
    languageTitle: string;
    languageModalDesc: string;
  };
  confirm: {
    confirmBtn: string;
    cancelBtn: string;
    deleteBtn: string;
    saveBtn: string;
    deletePhotoTitle: string;
    deletePhotoMsg: (name: string) => string;
    saveGarmentTitle: string;
    saveGarmentMsg: (name: string) => string;
    moveGarmentTitle: string;
    moveGarmentMsg: (name: string, space: string) => string;
    disposeGarmentTitle: string;
    disposeGarmentMsg: (name: string, actionLabel: string) => string;
    saveSpaceTitle: string;
    saveSpaceMsg: (name: string) => string;
    deleteSpaceTitle: string;
    deleteSpaceMsg: (name: string) => string;
    updateLookTitle: string;
    updateLookMsg: (title: string) => string;
    deleteLookTitle: string;
    deleteLookMsg: (title: string) => string;
    clearCanvasTitle: string;
    clearCanvasMsg: string;
    removeCanvasItemTitle: string;
    removeCanvasItemMsg: (name: string) => string;
    deleteTripTitle: string;
    deleteTripMsg: (destination: string) => string;
    saveTripLookTitle: string;
    saveTripLookMsg: (title: string) => string;
    deleteTripLookTitle: string;
    deleteTripLookMsg: (title: string) => string;
    removePackingItemTitle: string;
    removePackingItemMsg: (name: string) => string;
    deleteCalendarOutfitTitle: string;
    deleteCalendarOutfitMsg: (title: string) => string;
    renameZoneTitle: string;
    renameZoneMsg: (name: string) => string;
    removeAvatarTitle: string;
    removeAvatarMsg: string;
    updateAvatarTitle: string;
    updateAvatarMsg: string;
    clearCacheTitle: string;
    clearCacheMsg: string;
    restoreGarmentTitle: string;
    restoreGarmentMsg: (name: string) => string;
    removeBatchItemTitle: string;
    removeBatchItemMsg: (name: string) => string;
    replaceBatchPhotoTitle: string;
    replaceBatchPhotoMsg: string;
    updateProfileTitle: string;
    updateProfileMsg: string;
    resetDatabaseTitle: string;
    resetDatabaseMsg: string;
  };
  usageReview: {
    usesAutoCalculatedHint: string;
    usesAutoStartZeroHint: string;
    addedToTodayCalendar: string;
    calendarModalBadge: string;
    calendarModalTitle: string;
    calendarModalSubtitle: (date: string) => string;
    calendarGarmentsHint: string;
    confirmLookWornBtn: string;
    declineLookWornBtn: string;
    tripModalBadge: string;
    tripModalTitle: (destination: string) => string;
    tripModalSubtitle: (range: string) => string;
    tripSetAllOne: string;
    tripClearAll: string;
    tripTimesLabel: (count: number) => string;
    confirmTripUsageBtn: string;
    dismissTripUsageBtn: string;
    laterBtn: string;
    badgeConfirmed: string;
    badgeDeclined: string;
    badgePendingReview: string;
    tripReviewPendingBanner: string;
    tripReviewActionBtn: string;
    tripReviewedBadge: string;
    tripItemWornCount: (count: number) => string;
    decreaseUsesAria: (name: string) => string;
    increaseUsesAria: (name: string) => string;
    toggleUsedAria: (name: string) => string;
  };
  guestMode: {
    bannerLabel: (used: number, limit: number) => string;
    registerBtn: string;
    scannerRemaining: (used: number, limit: number, remaining: number) => string;
    scannerLimitTitle: string;
    scannerLimitDesc: string;
    scannerLimitCta: string;
    scannerBatchOverflow: (remaining: number) => string;
  };
  pwa: {
    installBtnShort: string;
    installCardTitle: string;
    installCardDesc: string;
    installCardAction: string;
    guideAction: string;
    installedBadge: string;
    guideTitle: string;
    androidStep1: string;
    androidStep2: string;
    iosStep1: string;
    iosStep2: string;
    standaloneNote: string;
    closeGuide: string;
    offlineBanner: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  es: {
    nav: {
      home: 'Inicio',
      wardrobe: 'Armario',
      addGarment: 'Añadir prenda',
      studio: 'Estudio',
      analytics: 'Analítica',
    },
    headers: {
      home: 'Inicio',
      wardrobe: 'Armario',
      studio: 'Estudio',
      analytics: 'Analitica',
      calendar: 'Calendario',
      newEntry: 'Nuevo Registro',
      tryOn: 'Probador Ia',
    },
    onboarding: {
      stepLabel: 'Vista previa de tu vestidor WearWhere',
      previewBadge: 'Vista previa',
      headline: 'Descubre tu armario digital y accede para empezar.',
      physicalLocation: 'Espacios y armarios disponibles',
      synced: 'Solo lectura · Inicia sesión',
      cloudTitle: 'Inicia sesión para gestionar tus prendas y espacios',
      guestPrivacy: 'Acceso privado. Tus fotos se procesan localmente en tu dispositivo.',
      continueApple: 'Continuar con Apple',
      continueGoogle: 'Continuar con Google',
      continueEmail: 'Registrarse con correo nuevo',
      enterGuest: 'Continuar en modo invitado',
      quickEnterAs: (label) => `Entrar como ${label}`,
      quickEnterHint: 'Cuenta guardada en este dispositivo',
      existingEmailToggle: 'Ya tengo cuenta con correo · Entrar',
      emailLoginTitle: 'Accede directamente con tu correo',
      emailInputLabel: 'Correo electrónico',
      passwordInputLabel: 'Contraseña',
      emailLoginCta: 'Entrar con mi correo',
      emailNotFound: 'No hay ninguna cuenta registrada con ese correo en este dispositivo.',
      wrongPassword: 'La contraseña no coincide. Revísala e inténtalo de nuevo.',
      guestTrialTitle: '¿Prefieres probar antes de registrarte?',
      guestTrialDesc: 'Prueba WearWhere ahora con hasta 3 prendas en modo invitado sin perder nada al crear tu cuenta.',
      guestTrialCta: 'Probar ahora (hasta 3 prendas)',
    },
    preLogin: {
      subtitle: 'Tu armario inteligente, ensamblado pieza a pieza',
      continueCta: 'Continuar al acceso',
      enterDirectCta: 'Entrar a mi armario',
      replayCta: 'Repetir montaje',
    },
    registration: {
      stepLabel: 'Paso 2 de 2: Completa tu perfil WearWhere',
      titleOAuth: 'Completa tus datos',
      titleEmail: 'Crea tu cuenta con correo',
      subtitleOAuth: 'Tu acceso ya está verificado. Personaliza tu armario y tus sugerencias diarias.',
      subtitleEmail: 'Regístrate con tu correo electrónico para guardar tus armarios y espacios virtuales en la nube.',
      connectedGoogle: 'Acceso verificado con Google',
      connectedApple: 'Acceso verificado con Apple',
      emailMethodBadge: 'Alta con correo electrónico',
      fullNameLabel: 'Nombre completo',
      fullNamePlaceholder: 'Introduce tu nombre completo',
      emailLabel: 'Correo electrónico',
      emailPlaceholder: 'Introduce tu correo electrónico',
      passwordLabel: 'Contraseña',
      confirmPasswordLabel: 'Confirmar contraseña',
      cityLabel: 'Ciudad (para el clima diario)',
      cityPlaceholder: 'Introduce tu ciudad',
      styleLabel: 'Tu estilo principal',
      sizeLabel: 'Talla habitual',
      termsLabel: 'Acepto la política de privacidad y el procesado local de mis prendas.',
      submitOAuth: 'Guardar datos y entrar a WearWhere',
      submitEmail: 'Crear cuenta y entrar a WearWhere',
      switchMethod: 'Cambiar método de registro',
    },
    home: {
      greeting: 'Hola, Elena',
      greetingAnonymous: 'Hola',
      subtitle: 'Buenos días, Elena. Tu armario inteligente está listo para hoy.',
      subtitleAnonymous: 'Buenos días. Tu armario inteligente está listo para hoy.',
      weather: 'Madrid, 18°C · Parcialmente nublado',
      locatingWeather: 'Detectando tu ubicación y clima...',
      liveGpsLabel: 'Ubicación actual',
      cityFallbackLabel: 'Ciudad guardada',
      refreshWeather: 'Actualizar ubicación y clima',
      feelsLike: 'Sensación',
      humidity: 'Humedad',
      work: 'Trabajo',
      casual: 'Casual',
      evening: 'Noche/Evento',
      wearToday: 'Me pongo esto hoy',
      wearConfirmed: '¡Outfit registrado para hoy!',
      pieces: 'prendas',
      tryOnCta: 'Probador IA',
      wardrobeSummaryTitle: 'Resumen de tu vestidor',
      garmentsCountLabel: 'Prendas registradas',
      spacesCountLabel: 'Espacios creados',
      quickActionsTitle: 'Accesos rápidos',
      openStudioBtn: 'Crear look en Estudio',
      savedLooksBtn: (count) => `Looks guardados (${count})`,
      openCalendarBtn: 'Calendario de outfits',
      openSuitcaseBtn: 'Modo Maleta',
      scanGarmentBtn: 'Añadir prenda',
      dailyOutfitsTitle: 'Propuestas curadas para hoy',
      dailyOutfitsSubtitle: (count) => `${count} opciones filtradas por clima y agenda`,
      loadMoreLooksBtn: 'Cargar otras propuestas',
      showTopLooksBtn: 'Ver top 3 de hoy',
      weatherReasonRain: 'Ideal para lluvia',
      weatherReasonCold: 'Capas para frío',
      weatherReasonMild: 'Ideal para entretiempo',
      weatherReasonWarm: 'Fresco para calor',
      calendarMatchLabel: (eventTitle) => `Agenda: ${eventTitle}`,
      excludedCountHint: (count) =>
        `${count} ${count === 1 ? 'prenda excluida' : 'prendas excluidas'} (lavandería, prestadas o en almacenaje)`,
      noReadyGarmentsHint: 'No hay suficientes prendas listas para combinar hoy. Revisa lavandería o añade prendas al armario.',
      addedTodayBadge: 'En tu calendario hoy',
    },
    wardrobe: {
      searchPlaceholder: 'Buscar por tejido, estilo o marca...',
      all: 'Todo',
      allSpaces: 'Todos los espacios',
      spacesTitle: 'Mis Armarios y Espacios Virtuales',
      addSpace: '+ Nuevo espacio',
      virtualRoomBadge: 'Virtual',
      spaceNamePlaceholder: 'Nombre (ej. Vestidor Norte)',
      spaceRoomPlaceholder: 'Habitación o detalle (ej. Dormitorio 2)',
      createSpace: 'Crear espacio',
      advancedFilters: 'Filtros avanzados',
      perWear: '/uso',
      emptyState: 'No hay prendas en este espacio con los filtros actuales.',
      resetFilters: 'Restablecer filtros',
      moveLocation: 'Mover ubicación o espacio virtual',
      physicalLocationsGroup: 'Armarios y ubicaciones',
      virtualSpacesGroup: 'Habitaciones y espacios virtuales',
      quickCreateVirtualSpace: '+ Crear y mover a nuevo espacio',
      tryOnItem: 'Probar en Probador IA',
      disposeTitle: 'Gestionar prenda',
      sellAction: 'Vender',
      donateAction: 'Regalar',
      discardAction: 'Tirar',
      salePriceLabel: 'Importe recuperado por la venta',
      confirmSell: 'Confirmar venta',
      confirmDonate: 'Confirmar regalo',
      confirmDiscard: 'Confirmar descarte',
      cancelAction: 'Cancelar',
      editBtn: 'Editar',
      editTitle: 'Editar características',
      nameLabel: 'Nombre',
      brandLabel: 'Marca',
      fabricLabel: 'Tejido',
      fabricCustomOption: 'Tejido mixto / Personalizado...',
      fabricCustomPlaceholder: 'Ej. 70% Algodón, 30% Lino',
      categoryLabel: 'Categoría',
      colorLabel: 'Color',
      seasonLabel: 'Temporada',
      locationLabel: 'Ubicación / espacio',
      subLocationLabel: 'Detalle / balda (opcional)',
      subLocationPlaceholder: 'Ej. Barra izquierda, estante 2',
      priceLabel: 'Precio ($)',
      usesLabel: 'Usos',
      changePhotoBtn: 'Cambiar foto',
      saveEditBtn: 'Guardar cambios',
      savedEditNotice: 'Características actualizadas',
      editSpaceBtn: 'Editar espacio',
      editSpaceTitle: 'Editar espacio',
      spaceNameLabel: 'Nombre del espacio',
      spaceRoomLabel: 'Habitación / detalle',
      spaceKindLabel: 'Tipo de espacio',
      spaceKindArmario: 'Armario',
      spaceKindHabitacion: 'Habitación',
      spaceKindAlmacenaje: 'Almacenaje',
      spaceKindCuidado: 'Cuidado',
      spaceModeLabel: 'Modalidad',
      spaceModePhysical: 'Espacio físico',
      spaceModeVirtual: 'Espacio virtual',
      saveSpaceBtn: 'Guardar cambios',
      deleteSpaceBtn: 'Eliminar espacio',
      statusLaundry: 'En lavandería',
      statusDryclean: 'En tintorería',
      statusStorage: 'Fuera de temporada',
      statusInStorage: 'En almacenaje',
      statusLent: 'Prestado',
      statusReady: 'Listo',
      unavailableBannerHint: 'Excluido automáticamente de recomendaciones hasta volver al armario',
      seasonFilterTitle: 'Temporada',
      seasonAll: 'Todas',
      seasonInSeasonFilter: 'En temporada',
      seasonOutOfSeasonFilter: 'Fuera de temporada',
      outOfSeasonBadge: 'Fuera de temporada',
      outOfSeasonModalHint: (seasonLabel, currentPeriodLabel) =>
        `Fuera de temporada ahora (${currentPeriodLabel}): esta prenda está configurada como ${seasonLabel}.`,
    },
    scanner: {
      activeBadge: 'Escáner IA activo',
      removingBg: 'Recortando fondo en tu dispositivo...',
      scanningAi: 'Escaneando foto con IA para detectar características...',
      rescanAi: 'Volver a escanear',
      scanErrorFallback: 'No se pudo completar el análisis automático de esta foto',
      readySuffix: 'listas',
      takePhoto: 'Hacer foto',
      uploadPhoto: 'Subir foto',
      changePhotoBtn: 'Cambiar foto',
      captureShot: 'Capturar foto',
      closeCamera: 'Cerrar cámara',
      switchCamera: 'Cambiar cámara',
      cameraUnavailable: 'No pudimos abrir la cámara en directo en este dispositivo. Puedes subir una foto hecha desde tu galería.',
      noGarmentsTitle: 'Ninguna prenda cargada todavía',
      noGarmentsDesc: 'Haz una foto o sube una imagen de tu galería para escanearla con IA y completar sus características.',
      removeBatchItem: 'Quitar prenda',
      garmentName: 'Nombre de la prenda',
      brandLabel: 'Marca',
      fabricLabel: 'Tejido',
      fabricUnsetOption: 'Sin especificar',
      fabricCustomOption: 'Tejido mixto / Personalizado...',
      fabricCustomPlaceholder: 'Ej. 70% Algodón, 30% Lino',
      categoryLabel: 'Categoría',
      seasonLabel: 'Temporada',
      colorLabel: 'Color',
      physicalLocation: 'Ubicación / espacio',
      noSpaceOption: 'Crea primero un armario o espacio...',
      noSpacesRequiredTitle: 'Necesitas crear un armario o espacio primero',
      noSpacesRequiredDesc: 'Para confirmar y guardar una prenda debes haber creado al menos un armario o espacio físico/virtual donde ubicarla.',
      createSpaceCta: 'Crear espacio en Armario',
      subLocationLabel: 'Detalle / balda (opcional)',
      subLocationPlaceholder: 'Ej. Barra izquierda, estante 2',
      purchasePrice: 'Precio ($)',
      usesLabel: 'Usos',
      saveBatch: (count) => `Guardar ${count} prendas en el armario`,
      savedBatch: (count) => `¡${count} prendas guardadas!`,
    },
    studio: {
      saveLook: 'Guardar Look',
      saved: 'Guardado',
      updateLookBtn: 'Actualizar Look',
      updatedLookToast: 'Look actualizado en tu colección',
      deleteLookBtn: 'Eliminar look',
      deletedLookToast: 'Look eliminado',
      newLookBtn: '+ Nuevo look',
      lookTitlePlaceholder: 'Nombre del look (ej. Cena viernes)...',
      emptyCanvasTitle: 'Lienzo vacío',
      emptyCanvasDesc: 'Elige una categoría abajo y selecciona las prendas que quieres combinar.',
      clearCanvas: 'Vaciar lienzo',
      tabCreate: 'Crear Look',
      tabSavedLooks: (count) => `Looks guardados (${count})`,
      savedLooksTitle: 'Tus Looks Guardados',
      savedLooksSubtitle: 'Toca cualquier look para editarlo o eliminarlo',
      noSavedLooks: 'Aún no tienes looks guardados. Crea uno en Estudio y guárdalo.',
      clickToEditLook: 'Editar look',
      needLookTitleToast: 'Escribe un nombre para el look antes de guardar',
      needGarmentsToast: 'Selecciona al menos una prenda primero',
      editingBadge: 'Editando look',
      selectedPieces: (count) =>
        `${count} ${count === 1 ? 'prenda seleccionada' : 'prendas seleccionadas'}`,
      piecesCount: (count) => `${count} ${count === 1 ? 'prenda' : 'prendas'}`,
      colorHarmony: 'Armonía de Color',
      flatLayCanvas: 'Lienzo Flat-Lay',
      aiComplete: 'Completar look con IA',
      aiCompleteRequiresSelectionHint: 'Selecciona un look o añade al menos una prenda primero para usar la IA.',
      aiCompleting: 'Analizando tu armario...',
      aiPanelTitle: 'Estilista IA',
      aiRefresh: 'Regenerar',
      aiClose: 'Cerrar',
      aiOwnedTitle: 'De tu armario y accesorios',
      aiOwnedEmpty: 'No hacen falta más prendas de tu armario para este conjunto; revisa las ideas de compra abajo.',
      aiApplyOne: 'Añadir al look',
      aiAppliedOne: 'En el look',
      aiApplyAll: 'Añadir todas',
      aiShoppingTitle: 'Cosas que podrías comprar',
      aiLabelType: 'Tipo',
      aiLabelStyle: 'Estilo',
      aiLabelColor: 'Color',
      aiErrorFallback: 'No pudimos generar sugerencias IA en este momento.',
      aiRetry: 'Reintentar',
      openTryOn: 'Probador IA',
      saveCalendar: 'Guardar en calendario',
      savedCalendar: 'Guardado en calendario',
      viewCalendar: 'Ver calendario',
      emptyDrawerWardrobe: 'Todavía no has subido prendas a tu armario. Añade tus prendas para combinarlas aquí.',
      emptyDrawerCategory: 'No tienes prendas disponibles en esta categoría en tu armario.',
      addGarmentBtn: 'Añadir prenda',
    },
    tryOn: {
      quota: (used, max) => `${used}/${max} análisis IA hoy`,
      before: 'Persona neutra',
      after: 'Look elegido',
      garmentsInLook: 'Prendas del look elegido',
      piecesCount: (count) => `${count} ${count === 1 ? 'pieza' : 'piezas'}`,
      saveCalendar: 'Guardar look en el calendario',
      savedCalendar: '¡Look guardado en tu calendario!',
      viewCalendar: 'Ver calendario',
      saveCalendarRequiresLookHint: 'Guarda y selecciona un look en la pestaña "Looks guardados" para habilitar esta opción.',
      analyzeFitRequiresSelectionHint: 'Selecciona un look guardado o al menos una prenda antes de probar con IA.',
      photosTitle: 'Mis fotos y foto neutra',
      uploadPhoto: 'Subir foto',
      takeCameraPhoto: 'Cámara',
      neutralBaseBtn: 'Subir foto neutra',
      neutralBaseBadge: 'Base neutra',
      deletePhoto: 'Eliminar foto',
      noPhotosEmpty: 'No hay fotos cargadas. Sube una imagen o hazte una foto neutra con la cámara.',
      selectLookTitle: 'Elige el look para probar',
      savedLooksTab: 'Looks guardados',
      wardrobeItemsTab: 'Prendas del armario',
      noSavedLooksHint: 'Aún no tienes looks guardados en Estudio. Selecciona prendas abajo o crea un look.',
      openStudioBtn: 'Ir a Estudio',
      analyzeFitBtn: 'Evaluar cómo le quedaría con IA',
      analyzingFit: 'Analizando foto y prendas con IA...',
      fitScoreLabel: (score) => `Afinidad con foto: ${score}%`,
      fitVerdictTitle: 'Valoración IA sobre tu foto neutra',
      aiImageNoticeTitle: 'Vista fotorealista desactivada',
      aiImageNoticeBody: 'No activaste la clave API de pago para generar imágenes editadas; arriba ves el análisis real de compatibilidad sobre tu foto y look.',
      cameraTitle: 'Hacer foto con cámara',
      cameraCaptureBtn: 'Capturar foto',
      cameraCancelBtn: 'Cancelar',
      cameraErrorFallback: 'No se pudo acceder a la cámara. Usa la galería para subir la foto.',
      photoNamePlaceholder: 'Nombre de la foto (opcional)',
      markAsNeutralLabel: 'Marcar como foto de persona neutra',
      modeSingle: 'Probar 1 look',
      modeCompare: 'Comparar 2 fotos',
      compareTitle: 'Comparativa rápida A vs B',
      compareSubtitle: 'Elige dos fotos o looks guardados para verlos lado a lado',
      slotALabel: 'Opción A',
      slotBLabel: 'Opción B',
      swapBtn: 'Invertir A ↔ B',
      pickingForSlot: (slot) => `Tocando abajo asignas a: Opción ${slot}`,
      compareNeedTwo: 'Necesitas al menos 2 fotos o looks para compararlos lado a lado. Sube otra foto arriba.',
      compareCardTypePhoto: 'Foto de look',
      compareCardTypeLook: 'Look guardado',
      compareCardTypeNeutral: 'Persona neutra',
      comparePiecesLabel: 'Prendas',
      compareHarmonyLabel: 'Armonía',
      compareOccasionLabel: 'Ocasión',
      compareAiBtn: 'Comparar A vs B con IA',
      compareAiLoading: 'Comparando ambos looks con IA...',
      compareWinnerPrefix: 'Mejor opción',
      compareTieLabel: 'Empate equilibrado',
      compareProsA: 'Puntos fuertes A',
      compareProsB: 'Puntos fuertes B',
      compareTipLabel: 'Cuándo elegir cada uno',
      chooseForCalendarA: 'Elegir A → Calendario',
      chooseForCalendarB: 'Elegir B → Calendario',
      emptySlotHint: (slot) => `Toca una foto abajo para Opción ${slot}`,
      catvtonTitle: 'Estudio Nano Banana (3:4)',
      catvtonQuotaRemaining: (remaining, max) => `${remaining}/${max} pruebas hoy`,
      catvtonGenerateBtn: 'Generar con Nano Banana',
      catvtonRegenerateBtn: 'Regenerar look',
      catvtonRetryBtn: 'Reintentar prueba',
      catvtonResetBtn: 'Restablecer vista',
      catvtonStepUploading: 'Preparando imágenes...',
      catvtonStepAnalyzing: 'Analizando prenda y persona...',
      catvtonStepDiffusion: 'Generando look con Nano Banana...',
      catvtonStepFinalizing: 'Finalizando retrato 3:4...',
      catvtonColdStartHint: 'Nano Banana preserva tu rostro, pose e iluminación real.',
      catvtonBeforeLabel: 'Original',
      catvtonAfterLabel: 'Nano Banana',
      catvtonSliderAria: 'Deslizador comparativo antes y después',
      catvtonSliderHint: 'Desliza horizontalmente para comparar',
      catvtonQuotaExhausted: 'Has alcanzado el límite diario de 5 pruebas.',
      catvtonNeedInputs: 'Selecciona una foto tuya y una prenda para generar tu prueba virtual.',
      catvtonRateLimitTitle: 'Límite o clave API de Nano Banana',
      catvtonPayloadTooLarge: 'La foto seleccionada es demasiado pesada. Sube una imagen más ligera o comprímela.',
      catvtonServerUnavailable: 'Nano Banana está temporalmente ocupado o no disponible. Reintenta en unos instantes.',
      catvtonTimeoutMsg: 'Nano Banana tardó demasiado en responder. Pulsa Reintentar.',
      catvtonRateLimitMsg: 'Se alcanzó el límite de cuota o falta una clave API de pago en Settings > Secrets.',
      nanoBananaPromptLabel: 'Prompt de estilo o edición (Nano Banana)',
      nanoBananaPromptPlaceholder: 'Ej: Camisa por dentro, mangas dobladas, luz cálida...',
      nanoBananaEditPromptPlaceholder: 'Edita la imagen generada (ej: añade blazer abierto, cambia fondo a calle europea)...',
      nanoBananaApplyEditBtn: 'Aplicar edición con prompt',
      nanoBananaApiKeyHint: 'Usa una clave API con facturación activa en Settings > Secrets si aparece un error de cuota.',
      nanoBananaSuggestions: [
        'Camisa por dentro y corte estilizado',
        'Mangas ligeramente remangadas, look casual',
        'Iluminación de estudio limpia y natural',
      ],
    },
    analytics: {
      tabAnalytics: 'Analítica',
      tabSuitcase: 'Modo Maleta',
      monthlyUsage: 'Uso del armario',
      usageSummary: (percent, used, total) =>
        `Has usado el ${percent}% de tu armario · ${used} de ${total} prendas`,
      profitability: 'Rentabilidad',
      avgCpw: 'CPW Medio real',
      investmentSummary: (totalValue, totalUses) =>
        `$${totalValue.toFixed(0)} invertidos · ${totalUses} usos totales`,
      amortizedValueLabel: (amount) => `$${amount} valor amortizado y recuperado`,
      cpwDeltaLabel: (delta) => `${delta}% vs 1er uso`,
      forgottenTitle: 'Prenda Menos Usada',
      unusedUsesLabel: (uses) => `${uses} ${uses === 1 ? 'uso registrado' : 'usos registrados'}`,
      forgottenPrompt: (price, nextCpw) =>
        `Tu inversión de $${price.toFixed(0)} bajará a $${nextCpw.toFixed(2)}/uso si la estrenas hoy.`,
      noGarmentsPrompt: 'Añade prendas a tu armario para calcular tu rentabilidad y CPW medio real.',
      aiIdeasTitle: '2 ideas IA según clima y fechas pasadas',
      aiGenerating: 'Generando 2 ideas según clima e historial...',
      aiGenerateBtn: 'Generar 2 ideas con IA',
      aiIdlePrompt: 'Pulsa el botón cuando quieras que la IA genere 2 ideas de look según el clima de hoy y tus looks pasados.',
      aiRefresh: 'Regenerar',
      aiErrorFallback: 'No pudimos generar las 2 ideas de look ahora mismo.',
      aiWeatherTag: 'Clima',
      aiHistoryTag: 'Periodo / historial',
      savedLooksBtn: (count) => `Ver todos los looks guardados (${count})`,
      savedLooksSubtitle: 'Consulta todos tus looks y su fecha de último uso',
      savedLooksModalTitle: 'Todos los looks guardados',
      savedLooksEmpty: 'Aún no tienes looks guardados. Crea uno en Estudio para verlo aquí.',
      lastUsedLabel: (date) => `Último uso: ${date}`,
      neverUsedLabel: 'Sin uso registrado',
      savedOnLabel: (date) => `Guardado: ${date}`,
      usageCountLabel: (count) => `${count} ${count === 1 ? 'uso' : 'usos'}`,
      openInStudio: 'Abrir en Estudio',
      closeModal: 'Cerrar',
      tapToChoose: 'Toca para elegir',
      acceptChallenge: 'Aceptar reto y usar hoy',
      challengeAccepted: '¡Reto aceptado! Look guardado',
      historyTitle: 'Prendas Vendidas, Regaladas y Tiradas',
      historySubtitle: 'Detalle de gasto original e importe recuperado',
      totalSpent: 'Gastado',
      totalRecovered: 'Recuperado',
      netBalance: 'Balance neto',
      outcomeAll: 'Todas',
      outcomeSold: 'Vendidas',
      outcomeDonated: 'Regaladas',
      outcomeDiscarded: 'Tiradas',
      spentLabel: 'Gasto',
      recoveredLabel: 'Recuperado',
      emptyHistory: 'Aún no has vendido, regalado ni tirado ninguna prenda de tu armario.',
      restoreToWardrobe: 'Devolver al armario',
      readOnlyDetailBadge: 'Solo lectura · Cálculo automático',
      viewBreakdownHint: 'Ver cálculo',
      usageDetailTitle: 'Detalle · Uso del armario',
      profitabilityDetailTitle: 'Detalle · Rentabilidad',
      usageFormulaTitle: 'Fórmula de uso del armario',
      usageFormulaDesc: (used, total, pct) =>
        `${used} prendas con al menos 1 uso ÷ ${total} prendas totales × 100 = ${pct}%`,
      wornGarmentsLabel: 'Prendas usadas',
      unwornGarmentsLabel: 'Sin estrenar',
      usageSourcesTitle: 'Origen de los usos registrados',
      usageSourcesDesc: (looks, trips) =>
        `${looks} ${looks === 1 ? 'look pasado confirmado' : 'looks pasados confirmados'} en Calendario + ${trips} ${trips === 1 ? 'viaje finalizado confirmado' : 'viajes finalizados confirmados'}`,
      garmentUsesBreakdownTitle: 'Desglose por prenda',
      calendarUsesTag: (count) => `${count} en calendario`,
      tripUsesTag: (count) => `${count} en viajes`,
      cpwFormulaTitle: 'Cómo se calcula tu CPW Medio real',
      cpwFormulaDesc: (totalValue, totalUses, avgCpw) =>
        `$${totalValue.toFixed(2)} invertidos ÷ ${totalUses} usos totales = ${avgCpw} / uso`,
      cpwVsFirstWearDesc: (avgFirst, avgCpw, delta) =>
        `Precio medio por 1er uso: $${avgFirst.toFixed(2)} → actual: ${avgCpw} (${delta}%)`,
      amortizedFormulaTitle: 'Cómo se calcula el valor amortizado y recuperado',
      repeatWearFormulaLabel: 'Valor amortizado por re-uso (precio × (1 − 1/usos))',
      recoveredFormulaLabel: (count) => `Recuperado por ventas (${count})`,
      totalAmortizedFormulaLabel: 'Total amortizado y recuperado',
      garmentCostBreakdownTitle: 'Desglose por prenda (CPW y amortización)',
      amortizedTag: (amount) => `$${amount.toFixed(2)} amortizado`,
      noUsesYetCpw: 'Sin usos',
    },
    suitcase: {
      badge: 'Modo Maleta Inteligente',
      tripTitle: 'Viaje a París · 4 días (12-15 Oct)',
      weather: '14°C · Lluvia',
      progress: (packed, total, pct) => `${packed} de ${total} prendas dentro de la maleta (${pct}%)`,
      dailyPlan: 'Looks del Viaje',
      capsuleCount: '4 looks cápsula',
      checklistTitle: 'Checklist de Maleta',
      tapToCheck: 'Toca para marcar',
      inSuitcase: 'En maleta',
      pending: 'Pendiente',
      myTrips: 'Mis Viajes',
      newTrip: '+ Nuevo viaje',
      destinationLabel: 'Destino',
      destinationPlaceholder: 'Ej. Milán, Tokio, Roma...',
      startDateLabel: 'Fecha salida',
      endDateLabel: 'Fecha regreso',
      weatherLabel: 'Clima previsto',
      weatherPlaceholder: 'Ej. 16°C · Soleado',
      createTripCta: 'Guardar viaje',
      cancel: 'Cancelar',
      deleteTrip: 'Eliminar viaje',
      daysSuffix: (days) => `${days} ${days === 1 ? 'día' : 'días'}`,
      addItemTitle: 'Programar qué meter en la maleta',
      fromWardrobe: 'Añadir desde tu armario',
      customItemPlaceholder: 'O añade otra prenda/artículo (ej. Neceser)...',
      locationSelectLabel: 'Ubicación / espacio',
      addItemBtn: 'Añadir',
      emptyChecklist: 'Aún no hay prendas en esta maleta. Añade prendas desde tu armario arriba.',
      removeItem: 'Quitar de la maleta',
      addLookBtn: '+ Añadir look',
      editLookTitle: 'Editar look del viaje',
      lookDayLabel: 'Etiqueta / Día',
      lookTitleLabel: 'Nombre del look',
      lookSubtitleLabel: 'Prendas / Estilo',
      saveLookChanges: 'Guardar cambios',
      deleteLookBtn: 'Eliminar look',
      emptyLooks: 'Aún no hay looks guardados para este viaje.',
      availableInLocation: (loc, count) => `Guardadas en ${loc} sin elegir (${count})`,
      allLocations: 'Todas las ubicaciones',
      noneAvailableInLocation: 'Todas las prendas de este espacio ya están en la maleta o no hay prendas guardadas aquí.',
      selectToPackHint: 'Toca para seleccionar o deseleccionar prendas antes de meterlas en la maleta',
      addSelectedToSuitcase: (count) => `Meter ${count} seleccionadas en la maleta`,
      clearSelection: 'Deseleccionar',
      pastTripsBtn: (count) => `Viajes pasados (${count})`,
      activeTripsBtn: (count) => `Viajes activos (${count})`,
      pastTripReadOnlyBadge: 'Viaje pasado · Solo lectura',
      pastTripReadOnlyHint: 'Archivo histórico: no se puede editar ni eliminar.',
      readOnlyChecklistTag: 'Solo lectura',
      noUpcomingTrips: 'No tienes viajes próximos programados. Crea un nuevo viaje o consulta tus viajes pasados.',
      noPastTrips: 'Todavía no tienes viajes pasados archivados.',
      evaluateWeatherBtn: 'Evaluar clima',
      evaluatingWeather: 'Evaluando clima para estas fechas...',
      weatherBasisForecast: 'Previsión real para tus fechas',
      weatherBasisSeasonal: 'Estimación estacional (mismas fechas)',
      weatherBasisHistorical: 'Clima histórico registrado',
      weatherErrorFallback: 'No se pudo obtener el clima automático. Puedes escribirlo manualmente.',
      weatherRainyDays: (count) =>
        count === 1 ? '1 día con lluvia prevista' : `${count} días con lluvia prevista`,
      weatherAutoHint: 'Se evalúa automáticamente según destino, salida y regreso',
    },
    calendar: {
      title: 'Calendario de Outfits',
      subtitle: 'Planifica y guarda tus looks por fecha',
      today: 'Hoy',
      weekdayShort: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
      outfitsForDay: 'Outfits programados',
      noOutfitsForDay: 'No hay outfits guardados para este día.',
      addOutfitBtn: '+ Añadir outfit',
      lookTitleLabel: 'Nombre del look',
      lookTitlePlaceholder: 'Ej. Reunión creativa / Cena viernes',
      occasionLabel: 'Ocasión',
      notesLabel: 'Notas (opcional)',
      notesPlaceholder: 'Clima, evento o accesorios clave...',
      selectGarmentsLabel: 'Prendas de tu armario',
      saveToDayBtn: 'Guardar outfit en calendario',
      quickFromHome: 'Usar sugerencia rápida',
      savedLooksLabel: 'Tus looks guardados',
      savedLooksEmptyHint: 'Aún no tienes looks guardados. Crea uno en Estudio para añadirlo rápido al calendario.',
      openStudioForLooksBtn: 'Ir a Estudio',
      addSavedLookToDateBtn: 'Añadir a esta fecha',
      selectedSavedLookBadge: 'Cargado en el formulario',
      savedLookPiecesCount: (count) => `${count} ${count === 1 ? 'prenda' : 'prendas'}`,
      deleteOutfit: 'Eliminar outfit del calendario',
      gcalCardTitle: 'Google Calendar',
      gcalConnectDesc: 'Conecta tu cuenta para ver tus eventos del día y guardar tus outfits directamente en Google Calendar.',
      gcalConnectCta: 'Sign in with Google',
      gcalConnectedBadge: 'Conectado',
      gcalSelectCalendar: 'Calendario',
      gcalRefreshBtn: 'Actualizar',
      gcalDisconnectBtn: 'Desconectar',
      gcalEventsForDay: 'Eventos de Google Calendar',
      gcalNoEvents: 'No hay eventos en Google Calendar para este día.',
      gcalSyncOutfitBtn: 'Añadir a Google Calendar',
      gcalUpdateEventBtn: 'Actualizar evento',
      gcalDeleteEventBtn: 'Quitar de Google Calendar',
      gcalSyncedBadge: 'En Google Calendar',
      gcalConfirmUpdateTitle: '¿Actualizar evento en Google Calendar?',
      gcalConfirmUpdateBody: (title, calName) => `Se actualizará el evento "${title}" en el calendario "${calName}" con la fecha, prendas y notas actuales.`,
      gcalConfirmDeleteTitle: '¿Eliminar evento de Google Calendar?',
      gcalConfirmDeleteBody: (title, calName) => `Se eliminará permanentemente el evento "${title}" de tu calendario "${calName}". Esta acción no se puede deshacer.`,
      gcalConfirmAction: 'Confirmar',
      gcalCancelAction: 'Cancelar',
      gcalAllDayLabel: 'Todo el día',
      gcalLoading: 'Cargando Google Calendar...',
      gcalLinkedProfileLabel: 'Perfil Gmail vinculado',
      gcalSessionPausedBadge: 'Vinculado',
      gcalReconnectDesc: 'Tu perfil Gmail sigue vinculado. Vuelve a confirmar tu sesión de Google para sincronizar los eventos en vivo.',
      gcalReconnectBtn: 'Reanudar sincronización con Google',
      gcalSwitchAccountBtn: 'Cambiar perfil',
      gcalConfirmDisconnectTitle: '¿Desvincular perfil de Google Calendar?',
      gcalConfirmDisconnectBody: (email) => `Se desvinculará "${email}" del calendario de WearWhere. Tus outfits locales seguirán guardados.`,
    },
    profile: {
      emptyNameFallback: 'Tu perfil',
      syncedPrefix: 'Base de datos Firebase lista',
      syncing: 'Sincronizando...',
      syncedNow: 'Sincronizado con Firebase · Ahora',
      firebaseConnectedLabel: (email) => `Conectado con Firebase (${email || 'Google'})`,
      firebaseNotConnectedLabel: 'Guardado local · Conecta Google para sincronizar en Firebase',
      firebaseConnectBtn: 'Sign in with Google',
      firebaseSignOutBtn: 'Cerrar sesión',
      changePhoto: 'Cambiar foto',
      addPhoto: 'Añadir foto',
      changePhotoTitle: 'Foto de perfil',
      uploadFromGallery: 'Subir foto desde galería',
      takeLivePhoto: 'Hacer foto con cámara',
      removePhoto: 'Eliminar foto',
      photoUpdated: 'Foto de perfil actualizada',
      photoRemoved: 'Foto de perfil eliminada',
      captureSelfie: 'Capturar foto',
      cameraUnavailable: 'No se pudo iniciar la cámara en directo. Sube una imagen desde tu dispositivo.',
      vtonTitle: 'Mis Fotos para Probador IA',
      activeCount: (count) => `${count} activas`,
      selected: 'Seleccionada',
      addNewPhoto: '+ Añadir nueva foto',
      homeZones: 'Zonas Físicas del Hogar',
      syncLabel: 'Sincronización',
      defaultBadge: 'Por defecto',
      addCustomZone: '+ Añadir zona personalizada',
      save: 'Guardar',
      offlineCache: 'Datos Offline y Caché',
      resetDatabase: 'Vaciar base de datos del armario',
      resetDatabaseDone: 'Base de datos vaciada. Tu perfil y contraseña se mantienen guardados.',
      exportInventory: 'Exportar Inventario (CSV/JSON)',
      privacyPolicy: 'Política de Privacidad',
      languageTitle: 'Idioma / Language',
      languageModalDesc: 'Selecciona el idioma preferido para tu experiencia e interfaz.',
    },
    confirm: {
      confirmBtn: 'Confirmar',
      cancelBtn: 'Cancelar',
      deleteBtn: 'Eliminar',
      saveBtn: 'Guardar',
      deletePhotoTitle: '¿Eliminar esta foto?',
      deletePhotoMsg: (name) => `Se eliminará "${name}" del Probador IA. Esta acción no se puede deshacer.`,
      saveGarmentTitle: '¿Guardar cambios en la prenda?',
      saveGarmentMsg: (name) => `Se actualizarán los datos guardados de "${name}".`,
      moveGarmentTitle: '¿Mover prenda de ubicación?',
      moveGarmentMsg: (name, space) => `Se moverá "${name}" al espacio "${space}".`,
      disposeGarmentTitle: '¿Confirmar acción sobre la prenda?',
      disposeGarmentMsg: (name, actionLabel) => `Se aplicará la acción "${actionLabel}" sobre "${name}" y saldrá de tu armario activo.`,
      saveSpaceTitle: '¿Modificar este espacio?',
      saveSpaceMsg: (name) => `Se guardarán las modificaciones realizadas en el espacio "${name}".`,
      deleteSpaceTitle: '¿Eliminar este espacio?',
      deleteSpaceMsg: (name) => `Se eliminará el espacio "${name}" y sus prendas pasarán a tu espacio principal.`,
      updateLookTitle: '¿Actualizar look guardado?',
      updateLookMsg: (title) => `Se sobrescribirá el look "${title}" con las prendas y ajustes actuales.`,
      deleteLookTitle: '¿Eliminar look guardado?',
      deleteLookMsg: (title) => `Se eliminará permanentemente el look "${title}".`,
      clearCanvasTitle: '¿Vaciar el lienzo?',
      clearCanvasMsg: 'Se quitarán todas las prendas seleccionadas del lienzo actual.',
      removeCanvasItemTitle: '¿Quitar prenda del look?',
      removeCanvasItemMsg: (name) => `Se quitará "${name}" de este look.`,
      deleteTripTitle: '¿Eliminar viaje?',
      deleteTripMsg: (destination) => `Se eliminará el viaje a "${destination}" junto con su maleta y looks.`,
      saveTripLookTitle: '¿Modificar look del viaje?',
      saveTripLookMsg: (title) => `Se guardarán los cambios en "${title}".`,
      deleteTripLookTitle: '¿Eliminar look del viaje?',
      deleteTripLookMsg: (title) => `Se eliminará "${title}" de los looks del viaje.`,
      removePackingItemTitle: '¿Quitar de la maleta?',
      removePackingItemMsg: (name) => `Se quitará "${name}" de la lista de esta maleta.`,
      deleteCalendarOutfitTitle: '¿Eliminar outfit del calendario?',
      deleteCalendarOutfitMsg: (title) => `Se eliminará "${title}" de este día en tu calendario.`,
      renameZoneTitle: '¿Modificar nombre de zona?',
      renameZoneMsg: (name) => `Se actualizará el nombre de la zona a "${name}".`,
      removeAvatarTitle: '¿Eliminar foto de perfil?',
      removeAvatarMsg: 'Se quitará tu foto actual del perfil.',
      updateAvatarTitle: '¿Cambiar foto de perfil?',
      updateAvatarMsg: 'Se reemplazará tu foto de perfil actual con esta nueva imagen.',
      clearCacheTitle: '¿Optimizar caché local?',
      clearCacheMsg: 'Se limpiarán los archivos temporales guardados sin conexión.',
      restoreGarmentTitle: '¿Restaurar prenda al armario?',
      restoreGarmentMsg: (name) => `"${name}" volverá a aparecer en tu armario activo.`,
      removeBatchItemTitle: '¿Quitar prenda del lote?',
      removeBatchItemMsg: (name) => `Se quitará "${name}" antes de guardar en el armario.`,
      replaceBatchPhotoTitle: '¿Reemplazar foto de la prenda?',
      replaceBatchPhotoMsg: 'Se sustituirá la foto actual y se volverá a escanear con IA.',
      updateProfileTitle: '¿Guardar cambios del perfil?',
      updateProfileMsg: 'Se actualizarán tus datos y preferencias de usuario.',
      resetDatabaseTitle: '¿Vaciar toda la base de datos?',
      resetDatabaseMsg: 'Se eliminarán todas tus prendas, espacios, looks, viajes y calendario. Tu perfil y contraseña seguirán guardados.',
    },
    usageReview: {
      usesAutoCalculatedHint: 'Calculado automáticamente según tus looks pasados y viajes confirmados.',
      usesAutoStartZeroHint: 'Se calcula automáticamente al confirmar looks y viajes (empieza en 0).',
      addedToTodayCalendar: 'Añadido al calendario de hoy',
      calendarModalBadge: 'Confirmación de look',
      calendarModalTitle: '¿Usaste este look?',
      calendarModalSubtitle: (date) => `Look programado para el ${date}. Confirma si lo llevaste para actualizar los usos reales de tus prendas.`,
      calendarGarmentsHint: 'Al confirmar se sumará +1 uso a cada prenda de este look:',
      confirmLookWornBtn: 'Sí, lo usé',
      declineLookWornBtn: 'No, no lo usé',
      tripModalBadge: 'Viaje finalizado',
      tripModalTitle: (destination) => `¿Qué prendas usaste en ${destination}?`,
      tripModalSubtitle: (range) => `Tu viaje (${range}) ha terminado. Indica qué prendas de tu maleta usaste y cuántas veces.`,
      tripSetAllOne: 'Todas 1×',
      tripClearAll: 'Poner a 0',
      tripTimesLabel: (count) => `${count} ${count === 1 ? 'vez' : 'veces'}`,
      confirmTripUsageBtn: 'Confirmar usos del viaje',
      dismissTripUsageBtn: 'No usé ninguna',
      laterBtn: 'Decidir más tarde',
      badgeConfirmed: 'Usado ✓',
      badgeDeclined: 'No usado',
      badgePendingReview: 'Confirmar uso',
      tripReviewPendingBanner: 'Viaje finalizado: confirma cuántas veces usaste cada prenda de la maleta.',
      tripReviewActionBtn: 'Registrar usos',
      tripReviewedBadge: 'Usos registrados',
      tripItemWornCount: (count) => (count > 0 ? `Usado ${count}×` : 'Sin usar'),
      decreaseUsesAria: (name) => `Reducir usos de ${name}`,
      increaseUsesAria: (name) => `Aumentar usos de ${name}`,
      toggleUsedAria: (name) => `Marcar ${name} como usada`,
    },
    guestMode: {
      bannerLabel: (used, limit) => `Modo invitado · ${used}/${limit} prendas de prueba`,
      registerBtn: 'Crear cuenta gratis',
      scannerRemaining: (used, limit, remaining) =>
        `Modo invitado: has usado ${used} de ${limit} prendas gratis (${remaining} ${remaining === 1 ? 'disponible' : 'disponibles'}).`,
      scannerLimitTitle: 'Completaste las 3 prendas de prueba',
      scannerLimitDesc: 'Crea tu cuenta en un paso para seguir catalogando tu armario sin perder tus prendas ni looks.',
      scannerLimitCta: 'Registrarme y continuar',
      scannerBatchOverflow: (remaining) =>
        `Solo te ${remaining === 1 ? 'queda 1 prenda gratuita' : `quedan ${remaining} prendas gratuitas`} en modo invitado. Quita las sobrantes o regístrate.`,
    },
    pwa: {
      installBtnShort: 'Instalar',
      installCardTitle: 'Instalar app en el móvil (Android / iOS)',
      installCardDesc: 'Añade WearWhere a tu pantalla de inicio en pantalla completa sin barra del navegador y con caché offline.',
      installCardAction: 'Instalar app',
      guideAction: 'Cómo instalar',
      installedBadge: 'App instalada',
      guideTitle: 'Instalar WearWhere como app',
      androidStep1: '1. En Chrome para Android, abre el menú ⋮ (arriba a la derecha).',
      androidStep2: '2. Pulsa "Instalar aplicación" o "Añadir a la pantalla de inicio".',
      iosStep1: '1. En Safari para iPhone/iPad, pulsa el botón Compartir.',
      iosStep2: '2. Desplázate y pulsa "Añadir a la pantalla de inicio".',
      standaloneNote: 'Se abrirá a pantalla completa manteniendo activos el servidor, la IA y tu armario offline.',
      closeGuide: 'Cerrar',
      offlineBanner: 'Modo sin conexión — Usando datos en caché local.',
    },
  },
  en: {
    nav: {
      home: 'Home',
      wardrobe: 'Wardrobe',
      addGarment: 'Add garment',
      studio: 'Studio',
      analytics: 'Analytics',
    },
    headers: {
      home: 'Home',
      wardrobe: 'Wardrobe',
      studio: 'Studio',
      analytics: 'Analytics',
      calendar: 'Calendar',
      newEntry: 'New Scan',
      tryOn: 'AI Try-On',
    },
    onboarding: {
      stepLabel: 'Preview of your WearWhere wardrobe',
      previewBadge: 'Preview',
      headline: 'Preview your digital closet and sign in to get started.',
      physicalLocation: 'Included closets & spaces',
      synced: 'Read-only · Sign in to edit',
      cloudTitle: 'Sign in to manage your garments and spaces',
      guestPrivacy: 'Private access. Your photos are processed locally on your device.',
      continueApple: 'Continue with Apple',
      continueGoogle: 'Continue with Google',
      continueEmail: 'Sign up with new email',
      enterGuest: 'Continue in guest mode',
      quickEnterAs: (label) => `Sign in as ${label}`,
      quickEnterHint: 'Saved account on this device',
      existingEmailToggle: 'Already registered with email · Sign in',
      emailLoginTitle: 'Sign in directly with email',
      emailInputLabel: 'Email address',
      passwordInputLabel: 'Password',
      emailLoginCta: 'Enter with email',
      emailNotFound: 'No registered account found for that email on this device.',
      wrongPassword: 'Incorrect password. Please try again.',
      guestTrialTitle: 'Want to try it before signing up?',
      guestTrialDesc: 'Try WearWhere right away with up to 3 garments in guest mode — keep everything when you register.',
      guestTrialCta: 'Try now (up to 3 items)',
    },
    preLogin: {
      subtitle: 'Your smart wardrobe, assembled piece by piece',
      continueCta: 'Continue to sign in',
      enterDirectCta: 'Enter my wardrobe',
      replayCta: 'Replay assembly',
    },
    registration: {
      stepLabel: 'Step 2 of 2: Complete your WearWhere profile',
      titleOAuth: 'Complete your details',
      titleEmail: 'Create your account with email',
      subtitleOAuth: 'Your sign-in is verified. Personalize your wardrobe and daily recommendations.',
      subtitleEmail: 'Sign up with your email to save your closets and virtual rooms in the cloud.',
      connectedGoogle: 'Verified with Google',
      connectedApple: 'Verified with Apple',
      emailMethodBadge: 'Email sign-up',
      fullNameLabel: 'Full name',
      fullNamePlaceholder: 'Enter your full name',
      emailLabel: 'Email address',
      emailPlaceholder: 'Enter your email address',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Confirm password',
      cityLabel: 'City (for daily weather)',
      cityPlaceholder: 'Enter your city',
      styleLabel: 'Primary style',
      sizeLabel: 'Usual size',
      termsLabel: 'I accept the privacy policy and local processing of my garment photos.',
      submitOAuth: 'Save details & enter WearWhere',
      submitEmail: 'Create account & enter WearWhere',
      switchMethod: 'Switch sign-up method',
    },
    home: {
      greeting: 'Hi, Elena',
      greetingAnonymous: 'Hi',
      subtitle: 'Good morning, Elena. Your smart wardrobe is ready for today.',
      subtitleAnonymous: 'Good morning. Your smart wardrobe is ready for today.',
      weather: 'Madrid, 18°C · Partly cloudy',
      locatingWeather: 'Detecting your location & weather...',
      liveGpsLabel: 'Current location',
      cityFallbackLabel: 'Saved city',
      refreshWeather: 'Refresh location & weather',
      feelsLike: 'Feels like',
      humidity: 'Humidity',
      work: 'Work',
      casual: 'Casual',
      evening: 'Evening/Event',
      wearToday: 'Wear this today',
      wearConfirmed: 'Outfit logged for today!',
      pieces: 'items',
      tryOnCta: 'AI Try-On',
      wardrobeSummaryTitle: 'Wardrobe Overview',
      garmentsCountLabel: 'Saved garments',
      spacesCountLabel: 'Created spaces',
      quickActionsTitle: 'Quick Actions',
      openStudioBtn: 'Create look in Studio',
      savedLooksBtn: (count) => `Saved looks (${count})`,
      openCalendarBtn: 'Outfit calendar',
      openSuitcaseBtn: 'Suitcase Mode',
      scanGarmentBtn: 'Add garment',
      dailyOutfitsTitle: 'Curated outfits for today',
      dailyOutfitsSubtitle: (count) => `${count} curated picks matched to weather & schedule`,
      loadMoreLooksBtn: 'Load more proposals',
      showTopLooksBtn: 'Show top 3 for today',
      weatherReasonRain: 'Rain-ready layers',
      weatherReasonCold: 'Warm winter layering',
      weatherReasonMild: 'Balanced mid-season fit',
      weatherReasonWarm: 'Light for warm weather',
      calendarMatchLabel: (eventTitle) => `Schedule: ${eventTitle}`,
      excludedCountHint: (count) =>
        `${count} ${count === 1 ? 'item excluded' : 'items excluded'} (laundry, lent, or seasonal storage)`,
      noReadyGarmentsHint: 'Not enough ready-to-wear items to build a look today. Check laundry or add garments.',
      addedTodayBadge: 'Added to today’s calendar',
    },
    wardrobe: {
      searchPlaceholder: 'Search by fabric, style or brand...',
      all: 'All',
      allSpaces: 'All spaces',
      spacesTitle: 'My Closets & Virtual Rooms',
      addSpace: '+ New space',
      virtualRoomBadge: 'Virtual',
      spaceNamePlaceholder: 'Name (e.g. Guest Dressing Room)',
      spaceRoomPlaceholder: 'Room or detail (e.g. Bedroom 2)',
      createSpace: 'Create space',
      advancedFilters: 'Advanced filters',
      perWear: '/wear',
      emptyState: 'No garments in this space with current filters.',
      resetFilters: 'Reset filters',
      moveLocation: 'Move location or virtual space',
      physicalLocationsGroup: 'Closets & physical locations',
      virtualSpacesGroup: 'Rooms & virtual spaces',
      quickCreateVirtualSpace: '+ Create & move to new space',
      tryOnItem: 'Try on in AI Studio',
      disposeTitle: 'Item actions',
      sellAction: 'Sell',
      donateAction: 'Give away',
      discardAction: 'Throw away',
      salePriceLabel: 'Sale amount recovered',
      confirmSell: 'Confirm sale',
      confirmDonate: 'Confirm give away',
      confirmDiscard: 'Confirm throw away',
      cancelAction: 'Cancel',
      editBtn: 'Edit',
      editTitle: 'Edit attributes',
      nameLabel: 'Name',
      brandLabel: 'Brand',
      fabricLabel: 'Fabric',
      fabricCustomOption: 'Mixed / Custom fabric...',
      fabricCustomPlaceholder: 'E.g. 70% Cotton, 30% Linen',
      categoryLabel: 'Category',
      colorLabel: 'Color',
      seasonLabel: 'Season',
      locationLabel: 'Location / space',
      subLocationLabel: 'Shelf / detail (optional)',
      subLocationPlaceholder: 'E.g. Left rail, shelf 2',
      priceLabel: 'Price ($)',
      usesLabel: 'Wears',
      changePhotoBtn: 'Change photo',
      saveEditBtn: 'Save changes',
      savedEditNotice: 'Attributes updated',
      editSpaceBtn: 'Edit space',
      editSpaceTitle: 'Edit space',
      spaceNameLabel: 'Space name',
      spaceRoomLabel: 'Room / detail',
      spaceKindLabel: 'Space type',
      spaceKindArmario: 'Closet',
      spaceKindHabitacion: 'Room',
      spaceKindAlmacenaje: 'Storage',
      spaceKindCuidado: 'Care',
      spaceModeLabel: 'Mode',
      spaceModePhysical: 'Physical space',
      spaceModeVirtual: 'Virtual space',
      saveSpaceBtn: 'Save changes',
      deleteSpaceBtn: 'Delete space',
      statusLaundry: 'In laundry',
      statusDryclean: 'Dry cleaning',
      statusStorage: 'Out of season',
      statusInStorage: 'In storage',
      statusLent: 'Lent out',
      statusReady: 'Ready',
      unavailableBannerHint: 'Automatically excluded from recommendations until returned to closet',
      seasonFilterTitle: 'Season',
      seasonAll: 'All',
      seasonInSeasonFilter: 'In season',
      seasonOutOfSeasonFilter: 'Out of season',
      outOfSeasonBadge: 'Out of season',
      outOfSeasonModalHint: (seasonLabel, currentPeriodLabel) =>
        `Out of season right now (${currentPeriodLabel}): this item is set to ${seasonLabel}.`,
    },
    scanner: {
      activeBadge: 'AI Scanner active',
      removingBg: 'Removing background on your device...',
      scanningAi: 'Scanning photo with AI to detect attributes...',
      rescanAi: 'Re-scan with AI',
      scanErrorFallback: 'Could not complete automatic photo analysis',
      readySuffix: 'ready',
      takePhoto: 'Take photo',
      uploadPhoto: 'Upload photo',
      changePhotoBtn: 'Change photo',
      captureShot: 'Capture photo',
      closeCamera: 'Close camera',
      switchCamera: 'Switch camera',
      cameraUnavailable: 'We could not open the live camera on this device. You can upload an existing photo from your gallery.',
      noGarmentsTitle: 'No garments loaded yet',
      noGarmentsDesc: 'Take a photo or upload an image from your gallery to scan with AI and edit all attributes.',
      removeBatchItem: 'Remove garment',
      garmentName: 'Garment name',
      brandLabel: 'Brand',
      fabricLabel: 'Fabric',
      fabricUnsetOption: 'Not specified',
      fabricCustomOption: 'Mixed / Custom fabric...',
      fabricCustomPlaceholder: 'E.g. 70% Cotton, 30% Linen',
      categoryLabel: 'Category',
      seasonLabel: 'Season',
      colorLabel: 'Color',
      physicalLocation: 'Location / space',
      noSpaceOption: 'Create a closet or space first...',
      noSpacesRequiredTitle: 'Create a closet or space first',
      noSpacesRequiredDesc: 'You must create at least one physical or virtual closet space before confirming and saving a garment.',
      createSpaceCta: 'Create space in Wardrobe',
      subLocationLabel: 'Shelf / detail (optional)',
      subLocationPlaceholder: 'E.g. Left rail, shelf 2',
      purchasePrice: 'Price ($)',
      usesLabel: 'Wears',
      saveBatch: (count) => `Save ${count} items to wardrobe`,
      savedBatch: (count) => `${count} items saved!`,
    },
    studio: {
      saveLook: 'Save Look',
      saved: 'Saved',
      updateLookBtn: 'Update Look',
      updatedLookToast: 'Look updated in your collection',
      deleteLookBtn: 'Delete look',
      deletedLookToast: 'Look deleted',
      newLookBtn: '+ New look',
      lookTitlePlaceholder: 'Look name (e.g. Friday dinner)...',
      emptyCanvasTitle: 'Empty canvas',
      emptyCanvasDesc: 'Choose a category below and pick garments to compose your look.',
      clearCanvas: 'Clear canvas',
      tabCreate: 'Create Look',
      tabSavedLooks: (count) => `Saved Looks (${count})`,
      savedLooksTitle: 'Your Saved Looks',
      savedLooksSubtitle: 'Tap any look to edit or delete it',
      noSavedLooks: 'No saved looks yet. Create one in Studio and save it.',
      clickToEditLook: 'Edit look',
      needLookTitleToast: 'Enter a look name before saving',
      needGarmentsToast: 'Select at least one garment first',
      editingBadge: 'Editing look',
      selectedPieces: (count) =>
        `${count} ${count === 1 ? 'item selected' : 'items selected'}`,
      piecesCount: (count) => `${count} ${count === 1 ? 'item' : 'items'}`,
      colorHarmony: 'Color Harmony',
      flatLayCanvas: 'Flat-Lay Canvas',
      aiComplete: 'Complete look with AI',
      aiCompleteRequiresSelectionHint: 'Select a look or add at least one garment first to enable AI completion.',
      aiCompleting: 'Analyzing your wardrobe...',
      aiPanelTitle: 'AI Stylist',
      aiRefresh: 'Regenerate',
      aiClose: 'Close',
      aiOwnedTitle: 'From your wardrobe & accessories',
      aiOwnedEmpty: 'No extra wardrobe pieces needed for this look; check shopping recommendations below.',
      aiApplyOne: 'Add to look',
      aiAppliedOne: 'In look',
      aiApplyAll: 'Add all',
      aiShoppingTitle: 'Pieces & accessories you could buy',
      aiLabelType: 'Type',
      aiLabelStyle: 'Style',
      aiLabelColor: 'Color',
      aiErrorFallback: 'Could not generate AI styling suggestions right now.',
      aiRetry: 'Retry',
      openTryOn: 'AI Try-On',
      saveCalendar: 'Save to calendar',
      savedCalendar: 'Saved to calendar',
      viewCalendar: 'View calendar',
      emptyDrawerWardrobe: 'You have not uploaded any garments to your wardrobe yet. Add items to style them here.',
      emptyDrawerCategory: 'You have no available garments in this category in your wardrobe.',
      addGarmentBtn: 'Add garment',
    },
    tryOn: {
      quota: (used, max) => `${used}/${max} AI fit checks today`,
      before: 'Neutral base',
      after: 'Chosen look',
      garmentsInLook: 'Garments in chosen look',
      piecesCount: (count) => `${count} ${count === 1 ? 'piece' : 'pieces'}`,
      saveCalendar: 'Save look to calendar',
      savedCalendar: 'Look saved to your calendar!',
      viewCalendar: 'View calendar',
      saveCalendarRequiresLookHint: 'Save and select a look in the "Saved looks" tab to enable saving to calendar.',
      analyzeFitRequiresSelectionHint: 'Select a saved look or at least one garment first to evaluate with AI.',
      photosTitle: 'Saved photos & neutral person photo',
      uploadPhoto: 'Upload photo',
      takeCameraPhoto: 'Camera',
      neutralBaseBtn: 'Upload neutral person',
      neutralBaseBadge: 'Neutral base',
      deletePhoto: 'Delete photo',
      noPhotosEmpty: 'No photos loaded. Upload a saved photo or take a neutral photo with your camera.',
      selectLookTitle: 'Choose look to try on',
      savedLooksTab: 'Saved looks',
      wardrobeItemsTab: 'Wardrobe pieces',
      noSavedLooksHint: 'No saved looks in Studio yet. Pick pieces below or create a look in Studio.',
      openStudioBtn: 'Open Studio',
      analyzeFitBtn: 'Evaluate look fit with AI',
      analyzingFit: 'Analyzing photo and look with AI...',
      fitScoreLabel: (score) => `Look match: ${score}%`,
      fitVerdictTitle: 'AI fit verdict for your neutral photo',
      aiImageNoticeTitle: 'Photorealistic rendering disabled',
      aiImageNoticeBody: 'Paid API key selection was declined for image generation; you can still run real multimodal fit & styling analysis above.',
      cameraTitle: 'Take photo with camera',
      cameraCaptureBtn: 'Capture photo',
      cameraCancelBtn: 'Cancel',
      cameraErrorFallback: 'Camera unavailable. Please upload a photo from your device instead.',
      photoNamePlaceholder: 'Photo label (optional)',
      markAsNeutralLabel: 'Mark as neutral person photo',
      modeSingle: 'Try 1 look',
      modeCompare: 'Compare 2 photos',
      compareTitle: 'Quick A vs B comparison',
      compareSubtitle: 'Pick two photos or saved looks to compare side by side',
      slotALabel: 'Option A',
      slotBLabel: 'Option B',
      swapBtn: 'Swap A ↔ B',
      pickingForSlot: (slot) => `Tap any photo below to assign Option ${slot}`,
      compareNeedTwo: 'You need at least 2 photos or saved looks to compare side by side. Upload another photo above.',
      compareCardTypePhoto: 'Look photo',
      compareCardTypeLook: 'Saved look',
      compareCardTypeNeutral: 'Neutral person',
      comparePiecesLabel: 'Pieces',
      compareHarmonyLabel: 'Harmony',
      compareOccasionLabel: 'Occasion',
      compareAiBtn: 'Compare A vs B with AI',
      compareAiLoading: 'Comparing both looks with AI...',
      compareWinnerPrefix: 'Best match',
      compareTieLabel: 'Balanced tie',
      compareProsA: 'Strengths of A',
      compareProsB: 'Strengths of B',
      compareTipLabel: 'When to pick each',
      chooseForCalendarA: 'Pick A → Calendar',
      chooseForCalendarB: 'Pick B → Calendar',
      emptySlotHint: (slot) => `Tap a photo below for Option ${slot}`,
      catvtonTitle: 'Nano Banana Studio (3:4)',
      catvtonQuotaRemaining: (remaining, max) => `${remaining}/${max} try-ons remaining today`,
      catvtonGenerateBtn: 'Generate with Nano Banana',
      catvtonRegenerateBtn: 'Regenerate look',
      catvtonRetryBtn: 'Retry try-on',
      catvtonResetBtn: 'Reset preview',
      catvtonStepUploading: 'Preparing images...',
      catvtonStepAnalyzing: 'Analyzing garment & pose...',
      catvtonStepDiffusion: 'Rendering with Nano Banana...',
      catvtonStepFinalizing: 'Finalizing 3:4 portrait...',
      catvtonColdStartHint: 'Nano Banana preserves your face, pose, and natural lighting.',
      catvtonBeforeLabel: 'Before',
      catvtonAfterLabel: 'Nano Banana',
      catvtonSliderAria: 'Before and after outfit comparison slider',
      catvtonSliderHint: 'Drag horizontally to compare',
      catvtonQuotaExhausted: 'Daily limit of 5 try-ons reached.',
      catvtonNeedInputs: 'Select a person photo and a garment to run virtual try-on.',
      catvtonRateLimitTitle: 'Nano Banana quota or API key required',
      catvtonPayloadTooLarge: 'The selected photo is too large to upload. Please choose a smaller image.',
      catvtonServerUnavailable: 'Nano Banana is temporarily unavailable. Please retry shortly.',
      catvtonTimeoutMsg: 'Nano Banana took too long to respond. Please retry.',
      catvtonRateLimitMsg: 'Quota limit reached or billing-enabled API key needed in Settings > Secrets.',
      nanoBananaPromptLabel: 'Styling or edit prompt (Nano Banana)',
      nanoBananaPromptPlaceholder: 'E.g., Tuck shirt in, rolled sleeves, soft daylight...',
      nanoBananaEditPromptPlaceholder: 'Edit generated look (e.g., open blazer, outdoor café background)...',
      nanoBananaApplyEditBtn: 'Edit image with prompt',
      nanoBananaApiKeyHint: 'Select a billing-enabled API key in Settings > Secrets if quota errors occur.',
      nanoBananaSuggestions: [
        'Tuck top neatly with tailored fit',
        'Slightly rolled sleeves, relaxed vibe',
        'Crisp natural studio lighting',
      ],
    },
    analytics: {
      tabAnalytics: 'Analytics',
      tabSuitcase: 'Smart Suitcase',
      monthlyUsage: 'Wardrobe usage',
      usageSummary: (percent, used, total) =>
        `Used ${percent}% of your wardrobe · ${used} of ${total} items`,
      profitability: 'Profitability',
      avgCpw: 'Real Avg CPW',
      investmentSummary: (totalValue, totalUses) =>
        `$${totalValue.toFixed(0)} invested · ${totalUses} total wears`,
      amortizedValueLabel: (amount) => `$${amount} amortized & recovered value`,
      cpwDeltaLabel: (delta) => `${delta}% vs 1st wear`,
      forgottenTitle: 'Least Worn Item',
      unusedUsesLabel: (uses) => `${uses} ${uses === 1 ? 'recorded wear' : 'recorded wears'}`,
      forgottenPrompt: (price, nextCpw) =>
        `Your $${price.toFixed(0)} piece drops to $${nextCpw.toFixed(2)}/wear if you wear it today.`,
      noGarmentsPrompt: 'Add garments to calculate real profitability and average CPW.',
      aiIdeasTitle: '2 AI look ideas for weather & past dates',
      aiGenerating: 'Generating 2 ideas from weather & past looks...',
      aiGenerateBtn: 'Generate 2 AI ideas',
      aiIdlePrompt: 'Tap the button whenever you want AI to generate 2 look ideas based on today’s weather and your past outfits.',
      aiRefresh: 'Regenerate',
      aiErrorFallback: 'Could not generate the 2 look ideas right now.',
      aiWeatherTag: 'Weather',
      aiHistoryTag: 'Period / history',
      savedLooksBtn: (count) => `View all saved looks (${count})`,
      savedLooksSubtitle: 'See all saved looks with their last used date',
      savedLooksModalTitle: 'All Saved Looks',
      savedLooksEmpty: 'No saved looks yet. Create and save one in Studio to see it here.',
      lastUsedLabel: (date) => `Last used: ${date}`,
      neverUsedLabel: 'Not worn yet',
      savedOnLabel: (date) => `Saved: ${date}`,
      usageCountLabel: (count) => `${count} ${count === 1 ? 'wear' : 'wears'}`,
      openInStudio: 'Open in Studio',
      closeModal: 'Close',
      tapToChoose: 'Tap to choose',
      acceptChallenge: 'Accept challenge & wear today',
      challengeAccepted: 'Challenge accepted! Look saved',
      historyTitle: 'Sold, Given Away & Discarded Items',
      historySubtitle: 'Original spend vs recovered amount breakdown',
      totalSpent: 'Spent',
      totalRecovered: 'Recovered',
      netBalance: 'Net balance',
      outcomeAll: 'All',
      outcomeSold: 'Sold',
      outcomeDonated: 'Given away',
      outcomeDiscarded: 'Discarded',
      spentLabel: 'Spent',
      recoveredLabel: 'Recovered',
      emptyHistory: 'You have not sold, given away, or discarded any wardrobe items yet.',
      restoreToWardrobe: 'Restore to wardrobe',
      readOnlyDetailBadge: 'Read-only · Auto-calculated',
      viewBreakdownHint: 'See math',
      usageDetailTitle: 'Wardrobe Usage Breakdown',
      profitabilityDetailTitle: 'Profitability Breakdown',
      usageFormulaTitle: 'Wardrobe usage formula',
      usageFormulaDesc: (used, total, pct) =>
        `${used} items worn at least once ÷ ${total} total items × 100 = ${pct}%`,
      wornGarmentsLabel: 'Worn items',
      unwornGarmentsLabel: 'Unworn items',
      usageSourcesTitle: 'Sources of recorded wears',
      usageSourcesDesc: (looks, trips) =>
        `${looks} confirmed past Calendar ${looks === 1 ? 'look' : 'looks'} + ${trips} confirmed finished ${trips === 1 ? 'trip' : 'trips'}`,
      garmentUsesBreakdownTitle: 'Per-garment breakdown',
      calendarUsesTag: (count) => `${count} from calendar`,
      tripUsesTag: (count) => `${count} from trips`,
      cpwFormulaTitle: 'How Real Avg CPW is calculated',
      cpwFormulaDesc: (totalValue, totalUses, avgCpw) =>
        `$${totalValue.toFixed(2)} invested ÷ ${totalUses} total wears = ${avgCpw} / wear`,
      cpwVsFirstWearDesc: (avgFirst, avgCpw, delta) =>
        `Avg 1st-wear price: $${avgFirst.toFixed(2)} → current: ${avgCpw} (${delta}%)`,
      amortizedFormulaTitle: 'How amortized & recovered value is calculated',
      repeatWearFormulaLabel: 'Repeat-wear amortization (price × (1 − 1/wears))',
      recoveredFormulaLabel: (count) => `Recovered from sales (${count})`,
      totalAmortizedFormulaLabel: 'Total amortized & recovered',
      garmentCostBreakdownTitle: 'Per-garment breakdown (CPW & amortization)',
      amortizedTag: (amount) => `$${amount.toFixed(2)} amortized`,
      noUsesYetCpw: '0 wears',
    },
    suitcase: {
      badge: 'Smart Suitcase Mode',
      tripTitle: 'Paris Trip · 4 days (12-15 Oct)',
      weather: '14°C · Rain',
      progress: (packed, total, pct) => `${packed} of ${total} items inside suitcase (${pct}%)`,
      dailyPlan: 'Trip Looks',
      capsuleCount: '4 capsule looks',
      checklistTitle: 'Suitcase Checklist',
      tapToCheck: 'Tap to check',
      inSuitcase: 'Packed',
      pending: 'Pending',
      myTrips: 'My Trips',
      newTrip: '+ New trip',
      destinationLabel: 'Destination',
      destinationPlaceholder: 'E.g. Milan, Tokyo, Rome...',
      startDateLabel: 'Departure',
      endDateLabel: 'Return',
      weatherLabel: 'Forecast weather',
      weatherPlaceholder: 'E.g. 16°C · Sunny',
      createTripCta: 'Save trip',
      cancel: 'Cancel',
      deleteTrip: 'Delete trip',
      daysSuffix: (days) => `${days} ${days === 1 ? 'day' : 'days'}`,
      addItemTitle: 'Plan what to pack',
      fromWardrobe: 'Add from your wardrobe',
      customItemPlaceholder: 'Or add custom item (e.g. Toiletry bag)...',
      locationSelectLabel: 'Location / space',
      addItemBtn: 'Add',
      emptyChecklist: 'No items in this suitcase yet. Add garments from your wardrobe above.',
      removeItem: 'Remove from suitcase',
      addLookBtn: '+ Add look',
      editLookTitle: 'Edit trip look',
      lookDayLabel: 'Day / Tag',
      lookTitleLabel: 'Look title',
      lookSubtitleLabel: 'Items / Style',
      saveLookChanges: 'Save changes',
      deleteLookBtn: 'Delete look',
      emptyLooks: 'No looks saved for this trip yet.',
      availableInLocation: (loc, count) => `Stored in ${loc} not packed (${count})`,
      allLocations: 'All locations',
      noneAvailableInLocation: 'All garments from this space are already packed or none are stored here.',
      selectToPackHint: 'Tap items to select or deselect before packing into the suitcase',
      addSelectedToSuitcase: (count) => `Pack ${count} selected items`,
      clearSelection: 'Deselect',
      pastTripsBtn: (count) => `Past trips (${count})`,
      activeTripsBtn: (count) => `Active trips (${count})`,
      pastTripReadOnlyBadge: 'Past trip · Read-only',
      pastTripReadOnlyHint: 'Archived trip: cannot be edited or deleted.',
      readOnlyChecklistTag: 'Read-only',
      noUpcomingTrips: 'No upcoming trips planned yet. Create a new trip or view your past trips.',
      noPastTrips: 'No past trips archived yet.',
      evaluateWeatherBtn: 'Check weather',
      evaluatingWeather: 'Evaluating weather for these dates...',
      weatherBasisForecast: 'Live forecast for your dates',
      weatherBasisSeasonal: 'Seasonal estimate (same dates)',
      weatherBasisHistorical: 'Recorded historical weather',
      weatherErrorFallback: 'Could not evaluate weather automatically. You can enter it manually.',
      weatherRainyDays: (count) =>
        count === 1 ? '1 rainy day expected' : `${count} rainy days expected`,
      weatherAutoHint: 'Automatically evaluated from destination, departure & return dates',
    },
    calendar: {
      title: 'Outfit Calendar',
      subtitle: 'Plan and save your looks by date',
      today: 'Today',
      weekdayShort: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
      outfitsForDay: 'Scheduled outfits',
      noOutfitsForDay: 'No outfits saved for this date.',
      addOutfitBtn: '+ Add outfit',
      lookTitleLabel: 'Outfit name',
      lookTitlePlaceholder: 'E.g. Studio meeting / Friday dinner',
      occasionLabel: 'Occasion',
      notesLabel: 'Notes (optional)',
      notesPlaceholder: 'Weather, event or key accessories...',
      selectGarmentsLabel: 'Garments from your wardrobe',
      saveToDayBtn: 'Save outfit to calendar',
      quickFromHome: 'Use quick suggestion',
      savedLooksLabel: 'Your saved looks',
      savedLooksEmptyHint: 'You do not have any saved looks yet. Create one in Studio to add it quickly to your calendar.',
      openStudioForLooksBtn: 'Go to Studio',
      addSavedLookToDateBtn: 'Add to this date',
      selectedSavedLookBadge: 'Loaded in form',
      savedLookPiecesCount: (count) => `${count} ${count === 1 ? 'piece' : 'pieces'}`,
      deleteOutfit: 'Remove outfit from calendar',
      gcalCardTitle: 'Google Calendar',
      gcalConnectDesc: 'Connect your account to view daily events and sync your outfits directly with Google Calendar.',
      gcalConnectCta: 'Sign in with Google',
      gcalConnectedBadge: 'Connected',
      gcalSelectCalendar: 'Calendar',
      gcalRefreshBtn: 'Refresh',
      gcalDisconnectBtn: 'Disconnect',
      gcalEventsForDay: 'Google Calendar Events',
      gcalNoEvents: 'No Google Calendar events on this day.',
      gcalSyncOutfitBtn: 'Add to Google Calendar',
      gcalUpdateEventBtn: 'Update event',
      gcalDeleteEventBtn: 'Remove from Google Calendar',
      gcalSyncedBadge: 'In Google Calendar',
      gcalConfirmUpdateTitle: 'Update Google Calendar event?',
      gcalConfirmUpdateBody: (title, calName) => `This will update the event "${title}" in calendar "${calName}" with the current date, garments, and notes.`,
      gcalConfirmDeleteTitle: 'Delete Google Calendar event?',
      gcalConfirmDeleteBody: (title, calName) => `This will permanently delete the event "${title}" from your "${calName}" calendar. This action cannot be undone.`,
      gcalConfirmAction: 'Confirm',
      gcalCancelAction: 'Cancel',
      gcalAllDayLabel: 'All day',
      gcalLoading: 'Loading Google Calendar...',
      gcalLinkedProfileLabel: 'Linked Gmail profile',
      gcalSessionPausedBadge: 'Linked',
      gcalReconnectDesc: 'Your Gmail profile stays linked. Re-confirm your Google session to sync live calendar events.',
      gcalReconnectBtn: 'Resume Google sync',
      gcalSwitchAccountBtn: 'Switch account',
      gcalConfirmDisconnectTitle: 'Unlink Google Calendar profile?',
      gcalConfirmDisconnectBody: (email) => `This will unlink "${email}" from your WearWhere calendar. Your local outfits remain saved.`,
    },
    profile: {
      emptyNameFallback: 'Your profile',
      syncedPrefix: 'Firebase database ready',
      syncing: 'Syncing...',
      syncedNow: 'Synced with Firebase · Just now',
      firebaseConnectedLabel: (email) => `Connected to Firebase (${email || 'Google'})`,
      firebaseNotConnectedLabel: 'Local storage · Sign in with Google to sync to Firebase',
      firebaseConnectBtn: 'Sign in with Google',
      firebaseSignOutBtn: 'Sign out',
      changePhoto: 'Change photo',
      addPhoto: 'Add photo',
      changePhotoTitle: 'Profile photo',
      uploadFromGallery: 'Upload photo from gallery',
      takeLivePhoto: 'Take photo with camera',
      removePhoto: 'Remove photo',
      photoUpdated: 'Profile photo updated',
      photoRemoved: 'Profile photo removed',
      captureSelfie: 'Capture photo',
      cameraUnavailable: 'Could not open live camera. Please upload an image from your device.',
      vtonTitle: 'My AI Try-On Photos',
      activeCount: (count) => `${count} active`,
      selected: 'Selected',
      addNewPhoto: '+ Add new photo',
      homeZones: 'Home Physical Zones',
      syncLabel: 'Sync',
      defaultBadge: 'Default',
      addCustomZone: '+ Add custom zone',
      save: 'Save',
      offlineCache: 'Offline Data & Cache',
      resetDatabase: 'Reset wardrobe database',
      resetDatabaseDone: 'Database cleared. Your profile and password remain saved.',
      exportInventory: 'Export Inventory (CSV/JSON)',
      privacyPolicy: 'Privacy Policy',
      languageTitle: 'Idioma / Language',
      languageModalDesc: 'Choose your preferred language for the interface and experience.',
    },
    confirm: {
      confirmBtn: 'Confirm',
      cancelBtn: 'Cancel',
      deleteBtn: 'Delete',
      saveBtn: 'Save',
      deletePhotoTitle: 'Delete this photo?',
      deletePhotoMsg: (name) => `"${name}" will be removed from AI Try-On. This cannot be undone.`,
      saveGarmentTitle: 'Save garment changes?',
      saveGarmentMsg: (name) => `Updated details for "${name}" will be saved.`,
      moveGarmentTitle: 'Move garment location?',
      moveGarmentMsg: (name, space) => `Move "${name}" to "${space}"?`,
      disposeGarmentTitle: 'Confirm garment action?',
      disposeGarmentMsg: (name, actionLabel) => `Apply "${actionLabel}" to "${name}" and remove it from your active wardrobe?`,
      saveSpaceTitle: 'Save space changes?',
      saveSpaceMsg: (name) => `Updates to the space "${name}" will be saved.`,
      deleteSpaceTitle: 'Delete this space?',
      deleteSpaceMsg: (name) => `"${name}" will be deleted and its items reassigned to your main space.`,
      updateLookTitle: 'Update saved look?',
      updateLookMsg: (title) => `Overwrite "${title}" with the current garments and settings?`,
      deleteLookTitle: 'Delete saved look?',
      deleteLookMsg: (title) => `"${title}" will be permanently deleted.`,
      clearCanvasTitle: 'Clear current canvas?',
      clearCanvasMsg: 'All selected garments will be removed from the canvas.',
      removeCanvasItemTitle: 'Remove garment from look?',
      removeCanvasItemMsg: (name) => `Remove "${name}" from this look?`,
      deleteTripTitle: 'Delete trip?',
      deleteTripMsg: (destination) => `Delete the "${destination}" trip along with its packing list and looks?`,
      saveTripLookTitle: 'Save trip look changes?',
      saveTripLookMsg: (title) => `Apply changes to "${title}"?`,
      deleteTripLookTitle: 'Delete trip look?',
      deleteTripLookMsg: (title) => `Delete "${title}" from this trip?`,
      removePackingItemTitle: 'Remove from suitcase?',
      removePackingItemMsg: (name) => `Remove "${name}" from this packing list?`,
      deleteCalendarOutfitTitle: 'Delete outfit from calendar?',
      deleteCalendarOutfitMsg: (title) => `Delete "${title}" from this calendar day?`,
      renameZoneTitle: 'Rename zone?',
      renameZoneMsg: (name) => `Update this zone name to "${name}"?`,
      removeAvatarTitle: 'Remove profile photo?',
      removeAvatarMsg: 'Your current profile photo will be removed.',
      updateAvatarTitle: 'Update profile photo?',
      updateAvatarMsg: 'Replace your current profile photo with this new image?',
      clearCacheTitle: 'Clear offline cache?',
      clearCacheMsg: 'Temporary offline files on this device will be cleared.',
      restoreGarmentTitle: 'Restore to wardrobe?',
      restoreGarmentMsg: (name) => `Restore "${name}" back into your active wardrobe?`,
      removeBatchItemTitle: 'Remove garment from batch?',
      removeBatchItemMsg: (name) => `Remove "${name}" before saving to wardrobe?`,
      replaceBatchPhotoTitle: 'Replace garment photo?',
      replaceBatchPhotoMsg: 'The current photo will be replaced and scanned again with AI.',
      updateProfileTitle: 'Save profile changes?',
      updateProfileMsg: 'Your profile details and preferences will be updated.',
      resetDatabaseTitle: 'Reset wardrobe database?',
      resetDatabaseMsg: 'All garments, wardrobe spaces, saved looks, trips, and calendar outfits will be deleted. Your profile and password remain saved.',
    },
    usageReview: {
      usesAutoCalculatedHint: 'Calculated automatically from your confirmed past looks and trips.',
      usesAutoStartZeroHint: 'Calculated automatically from confirmed looks and trips (starts at 0).',
      addedToTodayCalendar: 'Added to today’s calendar',
      calendarModalBadge: 'Outfit confirmation',
      calendarModalTitle: 'Did you wear this look?',
      calendarModalSubtitle: (date) => `Scheduled for ${date}. Confirm whether you wore it to keep real garment wear counts accurate.`,
      calendarGarmentsHint: 'Confirming adds +1 wear to each garment in this look:',
      confirmLookWornBtn: 'Yes, I wore it',
      declineLookWornBtn: 'No, I didn’t',
      tripModalBadge: 'Trip ended',
      tripModalTitle: (destination) => `Which items did you wear in ${destination}?`,
      tripModalSubtitle: (range) => `Your trip (${range}) has ended. Let us know which packed garments you wore and how many times.`,
      tripSetAllOne: 'All 1×',
      tripClearAll: 'Reset to 0',
      tripTimesLabel: (count) => `${count} ${count === 1 ? 'time' : 'times'}`,
      confirmTripUsageBtn: 'Confirm trip wears',
      dismissTripUsageBtn: 'Didn’t wear any',
      laterBtn: 'Ask later',
      badgeConfirmed: 'Worn ✓',
      badgeDeclined: 'Not worn',
      badgePendingReview: 'Confirm wear',
      tripReviewPendingBanner: 'Trip ended: confirm how many times you wore each packed item.',
      tripReviewActionBtn: 'Log wears',
      tripReviewedBadge: 'Wears logged',
      tripItemWornCount: (count) => (count > 0 ? `Worn ${count}×` : 'Not worn'),
      decreaseUsesAria: (name) => `Decrease wears for ${name}`,
      increaseUsesAria: (name) => `Increase wears for ${name}`,
      toggleUsedAria: (name) => `Mark ${name} as worn`,
    },
    guestMode: {
      bannerLabel: (used, limit) => `Guest mode · ${used}/${limit} trial items`,
      registerBtn: 'Create free account',
      scannerRemaining: (used, limit, remaining) =>
        `Guest mode: ${used} of ${limit} free trial items used (${remaining} left).`,
      scannerLimitTitle: '3-item guest trial complete',
      scannerLimitDesc: 'Create your account in one step to keep adding unlimited items without losing your wardrobe.',
      scannerLimitCta: 'Sign up & keep everything',
      scannerBatchOverflow: (remaining) =>
        `Only ${remaining} free guest ${remaining === 1 ? 'slot' : 'slots'} remaining. Remove extra items or sign up.`,
    },
    pwa: {
      installBtnShort: 'Install',
      installCardTitle: 'Install app on Android / Mobile',
      installCardDesc: 'Add WearWhere to your home screen for fullscreen standalone launch and offline cache.',
      installCardAction: 'Install App',
      guideAction: 'Install steps',
      installedBadge: 'Installed app',
      guideTitle: 'Install WearWhere on your phone',
      androidStep1: '1. In Chrome on Android, tap the ⋮ menu at the top right.',
      androidStep2: '2. Tap "Install app" or "Add to Home screen".',
      iosStep1: '1. In Safari on iPhone/iPad, tap the Share button.',
      iosStep2: '2. Scroll down and tap "Add to Home Screen".',
      standaloneNote: 'Launches fullscreen without browser chrome while keeping backend, AI, and offline cache active.',
      closeGuide: 'Close',
      offlineBanner: 'Offline Mode — Cached wardrobe data is active.',
    },
  },
  it: {
    nav: {
      home: 'Home',
      wardrobe: 'Armadio',
      addGarment: 'Aggiungi capo',
      studio: 'Studio',
      analytics: 'Analisi',
    },
    headers: {
      home: 'Home',
      wardrobe: 'Armadio',
      studio: 'Studio',
      analytics: 'Analisi',
      calendar: 'Calendario',
      newEntry: 'Nuova Scansione',
      tryOn: 'Prova IA',
    },
    onboarding: {
      stepLabel: 'Anteprima del tuo guardaroba WearWhere',
      previewBadge: 'Anteprima',
      headline: 'Scopri l’anteprima del tuo armadio e accedi per iniziare.',
      physicalLocation: 'Spazi e armadi disponibili',
      synced: 'Solo anteprima · Accedi per modificare',
      cloudTitle: 'Accedi per gestire i tuoi capi e gli spazi',
      guestPrivacy: 'Accesso privato. Le tue foto vengono elaborate localmente.',
      continueApple: 'Continua con Apple',
      continueGoogle: 'Continua con Google',
      continueEmail: 'Registrati con nuova email',
      enterGuest: 'Continua come ospite',
      quickEnterAs: (label) => `Accedi come ${label}`,
      quickEnterHint: 'Account registrato su questo dispositivo',
      existingEmailToggle: 'Sono già registrato con email · Accedi',
      emailLoginTitle: 'Accedi direttamente con la tua email',
      emailInputLabel: 'Indirizzo email',
      passwordInputLabel: 'Password',
      emailLoginCta: 'Entra con email',
      emailNotFound: 'Nessun account registrato con questa email su questo dispositivo.',
      wrongPassword: 'Password errata. Controlla e riprova.',
      guestTrialTitle: 'Vuoi provarla subito senza registrarti?',
      guestTrialDesc: 'Prova WearWhere subito con fino a 3 capi in modalità ospite senza perdere nulla alla registrazione.',
      guestTrialCta: 'Prova subito (3 capi gratis)',
    },
    preLogin: {
      subtitle: 'Il tuo guardaroba intelligente, montato pezzo per pezzo',
      continueCta: 'Continua al login',
      enterDirectCta: 'Entra nel tuo armadio',
      replayCta: 'Ripeti animazione',
    },
    registration: {
      stepLabel: 'Passo 2 di 2: Completa il tuo profilo WearWhere',
      titleOAuth: 'Completa i tuoi dati',
      titleEmail: 'Crea account con email',
      subtitleOAuth: 'Accesso verificato. Personalizza il tuo armadio e i suggerimenti giornalieri.',
      subtitleEmail: 'Registrati con la tua email per salvare armadi e stanze virtuali nel cloud.',
      connectedGoogle: 'Accesso verificato con Google',
      connectedApple: 'Accesso verificato con Apple',
      emailMethodBadge: 'Registrazione con email',
      fullNameLabel: 'Nome completo',
      fullNamePlaceholder: 'Inserisci nome e cognome',
      emailLabel: 'Indirizzo email',
      emailPlaceholder: 'Inserisci la tua email',
      passwordLabel: 'Password',
      confirmPasswordLabel: 'Conferma password',
      cityLabel: 'Città (per il meteo)',
      cityPlaceholder: 'Inserisci la tua città',
      styleLabel: 'Stile principale',
      sizeLabel: 'Taglia abituale',
      termsLabel: 'Accetto la privacy policy e l’elaborazione locale delle mie foto.',
      submitOAuth: 'Salva dati ed entra in WearWhere',
      submitEmail: 'Crea account ed entra in WearWhere',
      switchMethod: 'Cambia metodo di registrazione',
    },
    home: {
      greeting: 'Ciao, Elena',
      greetingAnonymous: 'Ciao',
      subtitle: 'Buongiorno, Elena. Il tuo guardaroba intelligente è pronto per oggi.',
      subtitleAnonymous: 'Buongiorno. Il tuo guardaroba intelligente è pronto per oggi.',
      weather: 'Madrid, 18°C · Parzialmente nuvoloso',
      locatingWeather: 'Rilevamento posizione e meteo...',
      liveGpsLabel: 'Posizione attuale',
      cityFallbackLabel: 'Città salvata',
      refreshWeather: 'Aggiorna posizione e meteo',
      feelsLike: 'Percepita',
      humidity: 'Umidità',
      work: 'Lavoro',
      casual: 'Casual',
      evening: 'Sera/Evento',
      wearToday: 'Indosso questo oggi',
      wearConfirmed: 'Outfit registrato per oggi!',
      pieces: 'capi',
      tryOnCta: 'Prova IA',
      wardrobeSummaryTitle: 'Riepilogo del guardaroba',
      garmentsCountLabel: 'Capi salvati',
      spacesCountLabel: 'Spazi creati',
      quickActionsTitle: 'Accesso rapido',
      openStudioBtn: 'Crea look in Studio',
      savedLooksBtn: (count) => `Look salvati (${count})`,
      openCalendarBtn: 'Calendario outfit',
      openSuitcaseBtn: 'Modalità Valigia',
      scanGarmentBtn: 'Aggiungi capo',
      dailyOutfitsTitle: 'Proposte curate per oggi',
      dailyOutfitsSubtitle: (count) => `${count} outfit filtrati per meteo e impegni`,
      loadMoreLooksBtn: 'Carica altre proposte',
      showTopLooksBtn: 'Torna ai top 3 di oggi',
      weatherReasonRain: 'Adatto alla pioggia',
      weatherReasonCold: 'Strati per il freddo',
      weatherReasonMild: 'Ideale per mezza stagione',
      weatherReasonWarm: 'Fresco per il caldo',
      calendarMatchLabel: (eventTitle) => `Agenda: ${eventTitle}`,
      excludedCountHint: (count) =>
        `${count} ${count === 1 ? 'capo escluso' : 'capi esclusi'} (lavanderia, in prestito o in deposito)`,
      noReadyGarmentsHint: 'Non ci sono abbastanza capi pronti all’uso per oggi. Controlla la lavanderia o aggiungi nuovi capi.',
      addedTodayBadge: 'Aggiunto al calendario oggi',
    },
    wardrobe: {
      searchPlaceholder: 'Cerca per tessuto, stile o brand...',
      all: 'Tutto',
      allSpaces: 'Tutti gli spazi',
      spacesTitle: 'I Miei Armadi e Spazi Virtuali',
      addSpace: '+ Nuovo spazio',
      virtualRoomBadge: 'Virtuale',
      spaceNamePlaceholder: 'Nome (es. Cabina Ospiti)',
      spaceRoomPlaceholder: 'Stanza o dettaglio (es. Camera 2)',
      createSpace: 'Crea spazio',
      advancedFilters: 'Filtri avanzati',
      perWear: '/uso',
      emptyState: 'Nessun capo in questo spazio con i filtri attuali.',
      resetFilters: 'Reimposta filtri',
      moveLocation: 'Sposta posizione o spazio virtuale',
      physicalLocationsGroup: 'Armadi e posizioni fisiche',
      virtualSpacesGroup: 'Stanze e spazi virtuali',
      quickCreateVirtualSpace: '+ Crea e sposta in nuovo spazio',
      tryOnItem: 'Prova in Prova IA',
      disposeTitle: 'Azioni capo',
      sellAction: 'Vendi',
      donateAction: 'Regala',
      discardAction: 'Butta via',
      salePriceLabel: 'Importo recuperato dalla vendita',
      confirmSell: 'Conferma vendita',
      confirmDonate: 'Conferma regalo',
      confirmDiscard: 'Conferma eliminazione',
      cancelAction: 'Annulla',
      editBtn: 'Modifica',
      editTitle: 'Modifica caratteristiche',
      nameLabel: 'Nome',
      brandLabel: 'Brand',
      fabricLabel: 'Tessuto',
      fabricCustomOption: 'Tessuto misto / Personalizzato...',
      fabricCustomPlaceholder: 'Es. 70% Cotone, 30% Lino',
      categoryLabel: 'Categoria',
      colorLabel: 'Colore',
      seasonLabel: 'Stagione',
      locationLabel: 'Posizione / spazio',
      subLocationLabel: 'Ripiano / dettaglio (opzionale)',
      subLocationPlaceholder: 'Es. Barra sinistra, ripiano 2',
      priceLabel: 'Prezzo ($)',
      usesLabel: 'Utilizzi',
      changePhotoBtn: 'Cambia foto',
      saveEditBtn: 'Salva modifiche',
      savedEditNotice: 'Caratteristiche aggiornate',
      editSpaceBtn: 'Modifica spazio',
      editSpaceTitle: 'Modifica spazio',
      spaceNameLabel: 'Nome dello spazio',
      spaceRoomLabel: 'Stanza / dettaglio',
      spaceKindLabel: 'Tipo di spazio',
      spaceKindArmario: 'Armadio',
      spaceKindHabitacion: 'Stanza',
      spaceKindAlmacenaje: 'Deposito',
      spaceKindCuidado: 'Cura',
      spaceModeLabel: 'Modalità',
      spaceModePhysical: 'Spazio fisico',
      spaceModeVirtual: 'Spazio virtuale',
      saveSpaceBtn: 'Salva modifiche',
      deleteSpaceBtn: 'Elimina spazio',
      statusLaundry: 'In lavanderia',
      statusDryclean: 'In tintoria',
      statusStorage: 'Fuori stagione',
      statusInStorage: 'In deposito',
      statusLent: 'In prestito',
      statusReady: 'Pronto',
      unavailableBannerHint: 'Escluso automaticamente dai consigli finché non torna nell’armadio',
      seasonFilterTitle: 'Stagione',
      seasonAll: 'Tutte',
      seasonInSeasonFilter: 'In stagione',
      seasonOutOfSeasonFilter: 'Fuori stagione',
      outOfSeasonBadge: 'Fuori stagione',
      outOfSeasonModalHint: (seasonLabel, currentPeriodLabel) =>
        `Fuori stagione al momento (${currentPeriodLabel}): questo capo è impostato su ${seasonLabel}.`,
    },
    scanner: {
      activeBadge: 'Scanner IA attivo',
      removingBg: 'Rimozione sfondo sul dispositivo...',
      scanningAi: 'Scansione della foto con IA in corso...',
      rescanAi: 'Ri-scansiona foto',
      scanErrorFallback: 'Impossibile completare la scansione automatica',
      readySuffix: 'pronti',
      takePhoto: 'Scatta foto',
      uploadPhoto: 'Carica foto',
      changePhotoBtn: 'Cambia foto',
      captureShot: 'Cattura foto',
      closeCamera: 'Chiudi fotocamera',
      switchCamera: 'Cambia fotocamera',
      cameraUnavailable: 'Impossibile avviare la fotocamera dal vivo su questo dispositivo. Puoi caricare una foto dalla galleria.',
      noGarmentsTitle: 'Nessun capo caricato al momento',
      noGarmentsDesc: 'Scatta una foto o carica un’immagine dalla galleria per scansionarla con IA e impostarne tutte le caratteristiche.',
      removeBatchItem: 'Rimuovi capo',
      garmentName: 'Nome del capo',
      brandLabel: 'Brand',
      fabricLabel: 'Tessuto',
      fabricUnsetOption: 'Non impostato',
      fabricCustomOption: 'Tessuto misto / Personalizzato...',
      fabricCustomPlaceholder: 'Es. 70% Cotone, 30% Lino',
      categoryLabel: 'Categoria',
      seasonLabel: 'Stagione',
      colorLabel: 'Colore',
      physicalLocation: 'Posizione / spazio',
      noSpaceOption: 'Crea prima un armadio o uno spazio...',
      noSpacesRequiredTitle: 'Crea prima un armadio o spazio',
      noSpacesRequiredDesc: 'Devi aver caricato almeno un armadio o spazio fisico/virtuale prima di poter confermare il salvataggio del capo.',
      createSpaceCta: 'Crea spazio in Armadio',
      subLocationLabel: 'Ripiano / dettaglio (opzionale)',
      subLocationPlaceholder: 'Es. Barra sinistra, ripiano 2',
      purchasePrice: 'Prezzo ($)',
      usesLabel: 'Utilizzi',
      saveBatch: (count) => `Salva ${count} capi nell'armadio`,
      savedBatch: (count) => `${count} capi salvati!`,
    },
    studio: {
      saveLook: 'Salva Look',
      saved: 'Salvato',
      updateLookBtn: 'Aggiorna Look',
      updatedLookToast: 'Look aggiornato nella tua raccolta',
      deleteLookBtn: 'Elimina look',
      deletedLookToast: 'Look eliminato',
      newLookBtn: '+ Nuovo look',
      lookTitlePlaceholder: 'Nome del look (es. Cena venerdì)...',
      emptyCanvasTitle: 'Tela vuota',
      emptyCanvasDesc: 'Scegli una categoria qui sotto e seleziona i capi per comporre il tuo look.',
      clearCanvas: 'Svuota tela',
      tabCreate: 'Crea Look',
      tabSavedLooks: (count) => `Look salvati (${count})`,
      savedLooksTitle: 'I Tuoi Look Salvati',
      savedLooksSubtitle: 'Tocca un look per modificarlo o eliminarlo',
      noSavedLooks: 'Non hai ancora look salvati. Creane uno in Studio e salvalo.',
      clickToEditLook: 'Modifica look',
      needLookTitleToast: 'Inserisci un nome per il look prima di salvare',
      needGarmentsToast: 'Seleziona almeno un capo prima',
      editingBadge: 'Modifica look',
      selectedPieces: (count) =>
        `${count} ${count === 1 ? 'capo selezionato' : 'capi selezionati'}`,
      piecesCount: (count) => `${count} ${count === 1 ? 'capo' : 'capi'}`,
      colorHarmony: 'Armonia Cromatica',
      flatLayCanvas: 'Tela Flat-Lay',
      aiComplete: 'Completa look con IA',
      aiCompleteRequiresSelectionHint: 'Seleziona un look o almeno un indumento prima di attivare l’IA.',
      aiCompleting: 'Analisi del tuo armadio...',
      aiPanelTitle: 'Stylist IA',
      aiRefresh: 'Rigenera',
      aiClose: 'Chiudi',
      aiOwnedTitle: 'Dal tuo guardaroba e accessori',
      aiOwnedEmpty: 'Non servono altri capi dal tuo armadio per questo look; guarda gli acquisti consigliati qui sotto.',
      aiApplyOne: 'Aggiungi al look',
      aiAppliedOne: 'Nel look',
      aiApplyAll: 'Aggiungi tutti',
      aiShoppingTitle: 'Capi e accessori che potresti comprare',
      aiLabelType: 'Tipo',
      aiLabelStyle: 'Stile',
      aiLabelColor: 'Colore',
      aiErrorFallback: 'Impossibile generare suggerimenti IA al momento.',
      aiRetry: 'Riprova',
      openTryOn: 'Prova IA',
      saveCalendar: 'Salva nel calendario',
      savedCalendar: 'Salvato nel calendario',
      viewCalendar: 'Vedi calendario',
      emptyDrawerWardrobe: 'Non hai ancora caricato capi nel tuo armadio. Aggiungi i tuoi vestiti per combinarli qui.',
      emptyDrawerCategory: 'Non hai capi disponibili in questa categoria nel tuo armadio.',
      addGarmentBtn: 'Aggiungi capo',
    },
    tryOn: {
      quota: (used, max) => `${used}/${max} analisi IA oggi`,
      before: 'Persona neutra',
      after: 'Look scelto',
      garmentsInLook: 'Capi del look scelto',
      piecesCount: (count) => `${count} ${count === 1 ? 'capo' : 'capi'}`,
      saveCalendar: 'Salva look nel calendario',
      savedCalendar: 'Look salvato nel calendario!',
      viewCalendar: 'Vedi calendario',
      saveCalendarRequiresLookHint: 'Salva e seleziona un look nella scheda "Look salvati" per abilitare il salvataggio in calendario.',
      analyzeFitRequiresSelectionHint: 'Seleziona prima un look salvato o almeno un indumento per usare la prova IA.',
      photosTitle: 'Foto salvate e foto persona neutra',
      uploadPhoto: 'Carica foto',
      takeCameraPhoto: 'Fotocamera',
      neutralBaseBtn: 'Carica foto neutra',
      neutralBaseBadge: 'Base neutra',
      deletePhoto: 'Elimina foto',
      noPhotosEmpty: 'Nessuna foto caricata. Carica una foto salvata o scatta una foto neutra con la fotocamera.',
      selectLookTitle: 'Scegli il look da provare',
      savedLooksTab: 'Look salvati',
      wardrobeItemsTab: 'Capi dall’armadio',
      noSavedLooksHint: 'Non hai ancora look salvati in Studio. Seleziona capi qui sotto o crea un look.',
      openStudioBtn: 'Apri Studio',
      analyzeFitBtn: 'Valuta come starebbe con IA',
      analyzingFit: 'Analisi IA di foto e look in corso...',
      fitScoreLabel: (score) => `Resa sul soggetto: ${score}%`,
      fitVerdictTitle: 'Valutazione IA sulla foto neutra',
      aiImageNoticeTitle: 'Generazione immagine fotorealistica disattivata',
      aiImageNoticeBody: 'La chiave API a pagamento per generare immagini vestite non è stata attivata; puoi comunque analizzare vestibilità e abbinamento reale qui sopra.',
      cameraTitle: 'Scatta con fotocamera',
      cameraCaptureBtn: 'Scatta foto',
      cameraCancelBtn: 'Annulla',
      cameraErrorFallback: 'Fotocamera non disponibile. Carica una foto dal dispositivo.',
      photoNamePlaceholder: 'Nome foto (opzionale)',
      markAsNeutralLabel: 'Imposta come foto persona neutra',
      modeSingle: 'Prova 1 look',
      modeCompare: 'Confronta 2 foto',
      compareTitle: 'Confronto rapido A vs B',
      compareSubtitle: 'Scegli due foto o look salvati per confrontarli affiancati',
      slotALabel: 'Opzione A',
      slotBLabel: 'Opzione B',
      swapBtn: 'Scambia A ↔ B',
      pickingForSlot: (slot) => `Toccando sotto assegni a: Opzione ${slot}`,
      compareNeedTwo: 'Servono almeno 2 foto o look salvati per confrontarli affiancati. Carica un’altra foto sopra.',
      compareCardTypePhoto: 'Foto look',
      compareCardTypeLook: 'Look salvato',
      compareCardTypeNeutral: 'Persona neutra',
      comparePiecesLabel: 'Capi',
      compareHarmonyLabel: 'Armonia',
      compareOccasionLabel: 'Occasione',
      compareAiBtn: 'Confronta A vs B con IA',
      compareAiLoading: 'Confronto IA dei due look in corso...',
      compareWinnerPrefix: 'Scelta migliore',
      compareTieLabel: 'Pareggio equilibrato',
      compareProsA: 'Punti di forza A',
      compareProsB: 'Punti di forza B',
      compareTipLabel: 'Quando scegliere ciascuno',
      chooseForCalendarA: 'Scegli A → Calendario',
      chooseForCalendarB: 'Scegli B → Calendario',
      emptySlotHint: (slot) => `Tocca una foto sotto per Opzione ${slot}`,
      catvtonTitle: 'Studio Nano Banana (3:4)',
      catvtonQuotaRemaining: (remaining, max) => `${remaining}/${max} prove oggi`,
      catvtonGenerateBtn: 'Genera con Nano Banana',
      catvtonRegenerateBtn: 'Rigenera look',
      catvtonRetryBtn: 'Riprova generazione',
      catvtonResetBtn: 'Ripristina anteprima',
      catvtonStepUploading: 'Preparazione immagini...',
      catvtonStepAnalyzing: 'Analisi capo e posa...',
      catvtonStepDiffusion: 'Generazione con Nano Banana...',
      catvtonStepFinalizing: 'Finalizzazione ritratto 3:4...',
      catvtonColdStartHint: 'Nano Banana preserva volto, posa e illuminazione naturale.',
      catvtonBeforeLabel: 'Prima',
      catvtonAfterLabel: 'Nano Banana',
      catvtonSliderAria: 'Cursore confronto prima e dopo',
      catvtonSliderHint: 'Trascina orizzontalmente per confrontare',
      catvtonQuotaExhausted: 'Hai raggiunto il limite giornaliero di 5 prove.',
      catvtonNeedInputs: 'Seleziona una tua foto e un capo per avviare la prova virtuale.',
      catvtonRateLimitTitle: 'Quota o chiave API Nano Banana',
      catvtonPayloadTooLarge: 'La foto selezionata è troppo pesante. Carica un’immagine più leggera.',
      catvtonServerUnavailable: 'Il servizio Nano Banana è temporaneamente occupato. Riprova tra poco.',
      catvtonTimeoutMsg: 'Nano Banana ha impiegato troppo tempo a rispondere. Riprova.',
      catvtonRateLimitMsg: 'Limite di quota raggiunto o chiave API con fatturazione necessaria in Settings > Secrets.',
      nanoBananaPromptLabel: 'Prompt di stile o modifica (Nano Banana)',
      nanoBananaPromptPlaceholder: 'Es: Camicia nei pantaloni, maniche arrotolate, luce naturale...',
      nanoBananaEditPromptPlaceholder: 'Modifica il look generato (es: aggiungi giacca aperta, sfondo urbano)...',
      nanoBananaApplyEditBtn: 'Applica modifica con prompt',
      nanoBananaApiKeyHint: 'Configura una chiave API abilitata in Settings > Secrets in caso di errori di quota.',
      nanoBananaSuggestions: [
        'Maglia nei pantaloni e vestibilità sartoriale',
        'Maniche leggermente risvoltate, stile casual',
        'Luce naturale nitida da studio',
      ],
    },
    analytics: {
      tabAnalytics: 'Analisi',
      tabSuitcase: 'Valigia IA',
      monthlyUsage: 'Uso dell’armadio',
      usageSummary: (percent, used, total) =>
        `Hai usato il ${percent}% dell’armadio · ${used} su ${total} capi`,
      profitability: 'Redditività',
      avgCpw: 'CPW Medio reale',
      investmentSummary: (totalValue, totalUses) =>
        `$${totalValue.toFixed(0)} investiti · ${totalUses} utilizzi totali`,
      amortizedValueLabel: (amount) => `$${amount} valore ammortizzato e recuperato`,
      cpwDeltaLabel: (delta) => `${delta}% vs 1° utilizzo`,
      forgottenTitle: 'Capo Meno Indossato',
      unusedUsesLabel: (uses) => `${uses} ${uses === 1 ? 'utilizzo' : 'utilizzi'}`,
      forgottenPrompt: (price, nextCpw) =>
        `Il tuo investimento di $${price.toFixed(0)} scende a $${nextCpw.toFixed(2)}/uso se lo indossi oggi.`,
      noGarmentsPrompt: 'Aggiungi capi al tuo armadio per calcolare redditività e CPW medio reali.',
      aiIdeasTitle: '2 idee look IA per meteo e periodo',
      aiGenerating: 'Generazione 2 idee da meteo e look passati...',
      aiGenerateBtn: 'Genera 2 idee con IA',
      aiIdlePrompt: 'Premi il pulsante quando vuoi che l’IA generi 2 idee di look in base al meteo di oggi e ai tuoi look passati.',
      aiRefresh: 'Rigenera',
      aiErrorFallback: 'Impossibile generare le 2 idee look al momento.',
      aiWeatherTag: 'Meteo',
      aiHistoryTag: 'Periodo / storico',
      savedLooksBtn: (count) => `Vedi tutti i look salvati (${count})`,
      savedLooksSubtitle: 'Esplora tutti i look con la data di ultimo utilizzo',
      savedLooksModalTitle: 'Tutti i look salvati',
      savedLooksEmpty: 'Non hai ancora look salvati. Creane uno in Studio per vederlo qui.',
      lastUsedLabel: (date) => `Ultimo utilizzo: ${date}`,
      neverUsedLabel: 'Mai usato',
      savedOnLabel: (date) => `Salvato: ${date}`,
      usageCountLabel: (count) => `${count} ${count === 1 ? 'utilizzo' : 'utilizzi'}`,
      openInStudio: 'Apri in Studio',
      closeModal: 'Chiudi',
      tapToChoose: 'Tocca per scegliere',
      acceptChallenge: 'Accetta sfida e indossa oggi',
      challengeAccepted: 'Sfida accettata! Look salvato',
      historyTitle: 'Capi Venduti, Regalati e Buttati',
      historySubtitle: 'Dettaglio di spesa originale e importo recuperato',
      totalSpent: 'Speso',
      totalRecovered: 'Recuperato',
      netBalance: 'Bilancio netto',
      outcomeAll: 'Tutti',
      outcomeSold: 'Venduti',
      outcomeDonated: 'Regalati',
      outcomeDiscarded: 'Buttati',
      spentLabel: 'Speso',
      recoveredLabel: 'Recuperato',
      emptyHistory: 'Non hai ancora venduto, regalato o buttato nessun capo.',
      restoreToWardrobe: 'Ripristina nell’armadio',
      readOnlyDetailBadge: 'Solo lettura · Calcolo automatico',
      viewBreakdownHint: 'Vedi dettaglio',
      usageDetailTitle: 'Dettaglio · Uso dell’armadio',
      profitabilityDetailTitle: 'Dettaglio · Redditività',
      usageFormulaTitle: 'Formula uso dell’armadio',
      usageFormulaDesc: (used, total, pct) =>
        `${used} capi usati almeno 1 volta ÷ ${total} capi totali × 100 = ${pct}%`,
      wornGarmentsLabel: 'Capi indossati',
      unwornGarmentsLabel: 'Mai usati',
      usageSourcesTitle: 'Origine degli utilizzi registrati',
      usageSourcesDesc: (looks, trips) =>
        `${looks} look passati confermati in Calendario + ${trips} ${trips === 1 ? 'viaggio concluso confermato' : 'viaggi conclusi confermati'}`,
      garmentUsesBreakdownTitle: 'Dettaglio per capo',
      calendarUsesTag: (count) => `${count} da calendario`,
      tripUsesTag: (count) => `${count} da viaggi`,
      cpwFormulaTitle: 'Come si calcola il CPW Medio reale',
      cpwFormulaDesc: (totalValue, totalUses, avgCpw) =>
        `$${totalValue.toFixed(2)} investiti ÷ ${totalUses} utilizzi totali = ${avgCpw} / uso`,
      cpwVsFirstWearDesc: (avgFirst, avgCpw, delta) =>
        `Prezzo medio 1° utilizzo: $${avgFirst.toFixed(2)} → attuale: ${avgCpw} (${delta}%)`,
      amortizedFormulaTitle: 'Come si calcola il valore ammortizzato e recuperato',
      repeatWearFormulaLabel: 'Valore ammortizzato da riutilizzo (prezzo × (1 − 1/utilizzi))',
      recoveredFormulaLabel: (count) => `Recuperato da vendite (${count})`,
      totalAmortizedFormulaLabel: 'Totale ammortizzato e recuperato',
      garmentCostBreakdownTitle: 'Dettaglio per capo (CPW e ammortamento)',
      amortizedTag: (amount) => `$${amount.toFixed(2)} ammortizzati`,
      noUsesYetCpw: 'Mai usato',
    },
    suitcase: {
      badge: 'Modalità Valigia Intelligente',
      tripTitle: 'Viaggio a Parigi · 4 giorni (12-15 Ott)',
      weather: '14°C · Pioggia',
      progress: (packed, total, pct) => `${packed} di ${total} capi in valigia (${pct}%)`,
      dailyPlan: 'Look del Viaggio',
      capsuleCount: '4 look capsula',
      checklistTitle: 'Checklist Valigia',
      tapToCheck: 'Tocca per spuntare',
      inSuitcase: 'In valigia',
      pending: 'In sospeso',
      myTrips: 'I Miei Viaggi',
      newTrip: '+ Nuovo viaggio',
      destinationLabel: 'Destinazione',
      destinationPlaceholder: 'Es. Milano, Tokyo, Roma...',
      startDateLabel: 'Partenza',
      endDateLabel: 'Ritorno',
      weatherLabel: 'Meteo previsto',
      weatherPlaceholder: 'Es. 16°C · Soleggiato',
      createTripCta: 'Salva viaggio',
      cancel: 'Annulla',
      deleteTrip: 'Elimina viaggio',
      daysSuffix: (days) => `${days} ${days === 1 ? 'giorno' : 'giorni'}`,
      addItemTitle: 'Programma cosa mettere in valigia',
      fromWardrobe: 'Aggiungi dal tuo armadio',
      customItemPlaceholder: 'Oppure aggiungi un altro articolo (es. Beauty)...',
      locationSelectLabel: 'Posizione / spazio',
      addItemBtn: 'Aggiungi',
      emptyChecklist: 'Nessun capo in questa valigia. Aggiungi capi dal tuo armadio qui sopra.',
      removeItem: 'Rimuovi dalla valigia',
      addLookBtn: '+ Aggiungi look',
      editLookTitle: 'Modifica look del viaggio',
      lookDayLabel: 'Giorno / Etichetta',
      lookTitleLabel: 'Nome del look',
      lookSubtitleLabel: 'Capi / Stile',
      saveLookChanges: 'Salva modifiche',
      deleteLookBtn: 'Elimina look',
      emptyLooks: 'Nessun look salvato per questo viaggio.',
      availableInLocation: (loc, count) => `In ${loc} non ancora in valigia (${count})`,
      allLocations: 'Tutte le ubicazioni',
      noneAvailableInLocation: 'Tutti i capi di questo spazio sono già in valigia o non ci sono capi salvati qui.',
      selectToPackHint: 'Tocca i capi per selezionarli o deselezionarli prima di aggiungerli alla valigia',
      addSelectedToSuitcase: (count) => `Metti ${count} selezionati in valigia`,
      clearSelection: 'Deseleziona',
      pastTripsBtn: (count) => `Viaggi passati (${count})`,
      activeTripsBtn: (count) => `Viaggi attivi (${count})`,
      pastTripReadOnlyBadge: 'Viaggio passato · Sola lettura',
      pastTripReadOnlyHint: 'Archivio storico: non modificabile né eliminabile.',
      readOnlyChecklistTag: 'Sola lettura',
      noUpcomingTrips: 'Nessun viaggio futuro programmato. Crea un nuovo viaggio o guarda i viaggi passati.',
      noPastTrips: 'Non hai ancora viaggi passati in archivio.',
      evaluateWeatherBtn: 'Valuta meteo',
      evaluatingWeather: 'Valutazione meteo per queste date...',
      weatherBasisForecast: 'Previsione reale per le tue date',
      weatherBasisSeasonal: 'Stima stagionale (stesse date)',
      weatherBasisHistorical: 'Meteo storico registrato',
      weatherErrorFallback: 'Impossibile valutare il meteo automaticamente. Puoi inserirlo manualmente.',
      weatherRainyDays: (count) =>
        count === 1 ? '1 giorno di pioggia previsto' : `${count} giorni di pioggia previsti`,
      weatherAutoHint: 'Valutato automaticamente da destinazione, partenza e ritorno',
    },
    calendar: {
      title: 'Calendario Outfit',
      subtitle: 'Pianifica e salva i tuoi outfit per data',
      today: 'Oggi',
      weekdayShort: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
      outfitsForDay: 'Outfit programmati',
      noOutfitsForDay: 'Nessun outfit salvato per questa data.',
      addOutfitBtn: '+ Aggiungi outfit',
      lookTitleLabel: 'Nome outfit',
      lookTitlePlaceholder: 'Es. Riunione creativa / Cena venerdì',
      occasionLabel: 'Occasione',
      notesLabel: 'Note (opzionale)',
      notesPlaceholder: 'Meteo, evento o accessori chiave...',
      selectGarmentsLabel: 'Capi dal tuo armadio',
      saveToDayBtn: 'Salva outfit nel calendario',
      quickFromHome: 'Usa suggerimento rapido',
      savedLooksLabel: 'I tuoi look salvati',
      savedLooksEmptyHint: 'Non hai ancora look salvati. Creane uno in Studio per aggiungerlo rapidamente al calendario.',
      openStudioForLooksBtn: 'Vai in Studio',
      addSavedLookToDateBtn: 'Aggiungi a questa data',
      selectedSavedLookBadge: 'Caricato nel modulo',
      savedLookPiecesCount: (count) => `${count} ${count === 1 ? 'capo' : 'capi'}`,
      deleteOutfit: 'Elimina outfit dal calendario',
      gcalCardTitle: 'Google Calendar',
      gcalConnectDesc: 'Collega il tuo account Google per visualizzare gli eventi del giorno e salvare i tuoi outfit su Google Calendar.',
      gcalConnectCta: 'Sign in with Google',
      gcalConnectedBadge: 'Connesso',
      gcalSelectCalendar: 'Calendario',
      gcalRefreshBtn: 'Aggiorna',
      gcalDisconnectBtn: 'Disconnetti',
      gcalEventsForDay: 'Eventi di Google Calendar',
      gcalNoEvents: 'Nessun evento in Google Calendar per questo giorno.',
      gcalSyncOutfitBtn: 'Aggiungi a Google Calendar',
      gcalUpdateEventBtn: 'Aggiorna evento',
      gcalDeleteEventBtn: 'Rimuovi da Google Calendar',
      gcalSyncedBadge: 'Su Google Calendar',
      gcalConfirmUpdateTitle: 'Aggiornare evento su Google Calendar?',
      gcalConfirmUpdateBody: (title, calName) => `L’evento "${title}" nel calendario "${calName}" verrà aggiornato con data, capi e note attuali.`,
      gcalConfirmDeleteTitle: 'Eliminare evento da Google Calendar?',
      gcalConfirmDeleteBody: (title, calName) => `L’evento "${title}" verrà eliminato definitivamente dal calendario "${calName}". Questa azione non può essere annullata.`,
      gcalConfirmAction: 'Conferma',
      gcalCancelAction: 'Annulla',
      gcalAllDayLabel: 'Tutto il giorno',
      gcalLoading: 'Caricamento Google Calendar...',
      gcalLinkedProfileLabel: 'Profilo Gmail collegato',
      gcalSessionPausedBadge: 'Collegato',
      gcalReconnectDesc: 'Il tuo profilo Gmail resta collegato. Conferma la sessione Google per sincronizzare gli eventi in tempo reale.',
      gcalReconnectBtn: 'Riprendi sincronizzazione Google',
      gcalSwitchAccountBtn: 'Cambia profilo',
      gcalConfirmDisconnectTitle: 'Scollegare il profilo Google Calendar?',
      gcalConfirmDisconnectBody: (email) => `Il profilo "${email}" verrà scollegato dal calendario di WearWhere. I tuoi outfit locali resteranno salvati.`,
    },
    profile: {
      emptyNameFallback: 'Il tuo profilo',
      syncedPrefix: 'Database Firebase pronto',
      syncing: 'Sincronizzazione...',
      syncedNow: 'Sincronizzato con Firebase · Adesso',
      firebaseConnectedLabel: (email) => `Connesso a Firebase (${email || 'Google'})`,
      firebaseNotConnectedLabel: 'Archiviazione locale · Accedi con Google per salvare su Firebase',
      firebaseConnectBtn: 'Sign in with Google',
      firebaseSignOutBtn: 'Disconnetti',
      changePhoto: 'Cambia foto',
      addPhoto: 'Aggiungi foto',
      changePhotoTitle: 'Foto profilo',
      uploadFromGallery: 'Carica foto dalla galleria',
      takeLivePhoto: 'Scatta foto con fotocamera',
      removePhoto: 'Rimuovi foto',
      photoUpdated: 'Foto profilo aggiornata',
      photoRemoved: 'Foto profilo rimossa',
      captureSelfie: 'Scatta foto',
      cameraUnavailable: 'Impossibile avviare la fotocamera. Carica un’immagine dal dispositivo.',
      vtonTitle: 'Le Mie Foto per Prova IA',
      activeCount: (count) => `${count} attive`,
      selected: 'Selezionata',
      addNewPhoto: '+ Aggiungi nuova foto',
      homeZones: 'Zone Fisiche della Casa',
      syncLabel: 'Sincronizzazione',
      defaultBadge: 'Predefinita',
      addCustomZone: '+ Aggiungi zona personalizzata',
      save: 'Salva',
      offlineCache: 'Dati Offline e Cache',
      resetDatabase: 'Azzera database guardaroba',
      resetDatabaseDone: 'Database azzerato. Il tuo profilo e la password restano salvati.',
      exportInventory: 'Esporta Inventario (CSV/JSON)',
      privacyPolicy: 'Informativa sulla Privacy',
      languageTitle: 'Idioma / Language',
      languageModalDesc: 'Seleziona la lingua preferita per la tua interfaccia.',
    },
    confirm: {
      confirmBtn: 'Conferma',
      cancelBtn: 'Annulla',
      deleteBtn: 'Elimina',
      saveBtn: 'Salva',
      deletePhotoTitle: 'Eliminare questa foto?',
      deletePhotoMsg: (name) => `La foto "${name}" verrà rimossa da Prova IA. Questa azione non può essere annullata.`,
      saveGarmentTitle: 'Salvare le modifiche al capo?',
      saveGarmentMsg: (name) => `Verranno aggiornati i dettagli di "${name}".`,
      moveGarmentTitle: 'Spostare posizione del capo?',
      moveGarmentMsg: (name, space) => `Vuoi spostare "${name}" nello spazio "${space}"?`,
      disposeGarmentTitle: 'Confermare l’azione sul capo?',
      disposeGarmentMsg: (name, actionLabel) => `Verrà applicata l’azione "${actionLabel}" su "${name}" e uscirà dall’armadio attivo.`,
      saveSpaceTitle: 'Salvare le modifiche allo spazio?',
      saveSpaceMsg: (name) => `Verranno salvate le modifiche allo spazio "${name}".`,
      deleteSpaceTitle: 'Eliminare questo spazio?',
      deleteSpaceMsg: (name) => `Lo spazio "${name}" verrà eliminato e i capi passeranno allo spazio principale.`,
      updateLookTitle: 'Aggiornare il look salvato?',
      updateLookMsg: (title) => `Vuoi sovrascrivere il look "${title}" con i capi e le impostazioni attuali?`,
      deleteLookTitle: 'Eliminare il look salvato?',
      deleteLookMsg: (title) => `Il look "${title}" verrà eliminato definitivamente.`,
      clearCanvasTitle: 'Svuotare la tela?',
      clearCanvasMsg: 'Verranno rimossi tutti i capi selezionati dalla tela attuale.',
      removeCanvasItemTitle: 'Rimuovere il capo dal look?',
      removeCanvasItemMsg: (name) => `Vuoi rimuovere "${name}" da questo look?`,
      deleteTripTitle: 'Eliminare il viaggio?',
      deleteTripMsg: (destination) => `Il viaggio per "${destination}" verrà eliminato insieme a valigia e look.`,
      saveTripLookTitle: 'Salvare le modifiche al look del viaggio?',
      saveTripLookMsg: (title) => `Vuoi salvare le modifiche apportate a "${title}"?`,
      deleteTripLookTitle: 'Eliminare il look del viaggio?',
      deleteTripLookMsg: (title) => `Il look "${title}" verrà rimosso da questo viaggio.`,
      removePackingItemTitle: 'Rimuovere dalla valigia?',
      removePackingItemMsg: (name) => `Vuoi rimuovere "${name}" dalla lista della valigia?`,
      deleteCalendarOutfitTitle: 'Eliminare l’outfit dal calendario?',
      deleteCalendarOutfitMsg: (title) => `L’outfit "${title}" verrà eliminato da questo giorno.`,
      renameZoneTitle: 'Modificare il nome della zona?',
      renameZoneMsg: (name) => `Il nome della zona verrà aggiornato in "${name}".`,
      removeAvatarTitle: 'Rimuovere la foto profilo?',
      removeAvatarMsg: 'La tua foto profilo attuale verrà rimossa.',
      updateAvatarTitle: 'Aggiornare la foto profilo?',
      updateAvatarMsg: 'Vuoi sostituire la foto profilo attuale con questa nuova immagine?',
      clearCacheTitle: 'Ottimizzare la cache locale?',
      clearCacheMsg: 'I dati temporanei salvati offline sul dispositivo verranno puliti.',
      restoreGarmentTitle: 'Ripristinare il capo nell’armadio?',
      restoreGarmentMsg: (name) => `"${name}" tornerà nel tuo armadio attivo.`,
      removeBatchItemTitle: 'Rimuovere il capo dal lotto?',
      removeBatchItemMsg: (name) => `Vuoi rimuovere "${name}" prima del salvataggio?`,
      replaceBatchPhotoTitle: 'Sostituire la foto del capo?',
      replaceBatchPhotoMsg: 'La foto attuale verrà sostituita e scansionata nuovamente con IA.',
      updateProfileTitle: 'Salvare le modifiche al profilo?',
      updateProfileMsg: 'I tuoi dati e le preferenze personali verranno aggiornati.',
      resetDatabaseTitle: 'Azzerare tutto il database?',
      resetDatabaseMsg: 'Verranno eliminati tutti i capi, spazi dell’armadio, look salvati, viaggi e calendario. Il tuo profilo e la password restano salvati.',
    },
    usageReview: {
      usesAutoCalculatedHint: 'Calcolato automaticamente dai tuoi look passati e viaggi confermati.',
      usesAutoStartZeroHint: 'Calcolato automaticamente alla conferma di look e viaggi (parte da 0).',
      addedToTodayCalendar: 'Aggiunto al calendario di oggi',
      calendarModalBadge: 'Conferma utilizzo look',
      calendarModalTitle: 'Hai indossato questo look?',
      calendarModalSubtitle: (date) => `Look previsto per il ${date}. Conferma se l’hai usato per aggiornare gli utilizzi reali dei tuoi capi.`,
      calendarGarmentsHint: 'Confermando verrà aggiunto +1 utilizzo a ogni capo del look:',
      confirmLookWornBtn: 'Sì, l’ho usato',
      declineLookWornBtn: 'No, non l’ho usato',
      tripModalBadge: 'Viaggio concluso',
      tripModalTitle: (destination) => `Quali capi hai usato a ${destination}?`,
      tripModalSubtitle: (range) => `Il tuo viaggio (${range}) è terminato. Indica quali capi in valigia hai indossato e quante volte.`,
      tripSetAllOne: 'Tutti 1×',
      tripClearAll: 'Azzera',
      tripTimesLabel: (count) => `${count} ${count === 1 ? 'volta' : 'volte'}`,
      confirmTripUsageBtn: 'Conferma utilizzi del viaggio',
      dismissTripUsageBtn: 'Non li ho usati',
      laterBtn: 'Decidi più tardi',
      badgeConfirmed: 'Usato ✓',
      badgeDeclined: 'Non usato',
      badgePendingReview: 'Conferma uso',
      tripReviewPendingBanner: 'Viaggio concluso: conferma quante volte hai usato ogni capo in valigia.',
      tripReviewActionBtn: 'Registra utilizzi',
      tripReviewedBadge: 'Utilizzi registrati',
      tripItemWornCount: (count) => (count > 0 ? `Usato ${count}×` : 'Non usato'),
      decreaseUsesAria: (name) => `Riduci utilizzi di ${name}`,
      increaseUsesAria: (name) => `Aumenta utilizzi di ${name}`,
      toggleUsedAria: (name) => `Segna ${name} come usato`,
    },
    guestMode: {
      bannerLabel: (used, limit) => `Modalità ospite · ${used}/${limit} capi provati`,
      registerBtn: 'Registrati gratis',
      scannerRemaining: (used, limit, remaining) =>
        `Modalità ospite: ${used} su ${limit} capi gratuiti usati (${remaining} ${remaining === 1 ? 'disponibile' : 'disponibili'}).`,
      scannerLimitTitle: 'Hai completato i 3 capi di prova',
      scannerLimitDesc: 'Registrati in un attimo per continuare a catalogare il tuo guardaroba senza perdere i capi già salvati.',
      scannerLimitCta: 'Registrati e continua',
      scannerBatchOverflow: (remaining) =>
        `Ti ${remaining === 1 ? 'resta solo 1 capo gratuito' : `restano solo ${remaining} capi gratuiti`} in modalità ospite. Rimuovi gli extra o registrati.`,
    },
    pwa: {
      installBtnShort: 'Installa',
      installCardTitle: 'Installa app su Android / Smartphone',
      installCardDesc: 'Aggiungi WearWhere alla schermata Home a schermo intero senza barra del browser e con cache offline.',
      installCardAction: 'Installa app',
      guideAction: 'Come installare',
      installedBadge: 'App installata',
      guideTitle: 'Installa WearWhere sul telefono',
      androidStep1: '1. Su Chrome per Android, tocca il menu ⋮ in alto a destra.',
      androidStep2: '2. Tocca "Installa app" o "Aggiungi a schermata Home".',
      iosStep1: '1. Su Safari per iPhone/iPad, tocca il pulsante Condividi.',
      iosStep2: '2. Scorri e tocca "Aggiungi alla schermata Home".',
      standaloneNote: 'Si apre a schermo intero mantenendo attivi server, AI e cache offline.',
      closeGuide: 'Chiudi',
      offlineBanner: 'Modalità offline — Dati in cache locale attivi.',
    },
  },
};
