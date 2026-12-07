import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { AppShell } from './components/AppShell';
import { CalendarScreen } from './components/CalendarScreen';
import { HomeScreen } from './components/HomeScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PreLoginSplashScreen } from './components/PreLoginSplashScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { RegistrationScreen } from './components/RegistrationScreen';
import { ScannerScreen } from './components/ScannerScreen';
import { StudioScreen } from './components/StudioScreen';
import { SuitcaseScreen } from './components/SuitcaseScreen';
import {
  UsageConfirmationModal,
  type PendingUsageItem,
} from './components/UsageConfirmationModal';
import { VirtualTryOnScreen } from './components/VirtualTryOnScreen';
import { WardrobeScreen } from './components/WardrobeScreen';
import {
  IMAGES,
  INITIAL_CALENDAR_OUTFITS,
  INITIAL_GARMENTS,
  INITIAL_HOME_ZONES,
  INITIAL_TRIPS,
  INITIAL_USER_PROFILE,
  INITIAL_VTON_PHOTOS,
} from './data/seedData';
import {
  clearAccessToken,
  db,
  getCachedAccessTokenSync,
  googleSignIn,
  initAuth,
  isFirestoreOfflineError,
  logout,
} from './services/firebase';
import {
  createSavedLookDoc,
  createVtonPhotoDoc,
  deleteCalendarOutfitDoc,
  deleteHomeZoneAndReassign,
  deleteSavedLookDoc,
  deleteTripPlanDoc,
  deleteVtonPhotoDoc,
  disposeGarmentInFirestore,
  ensureUserSeededInFirestore,
  moveGarmentLocationInFirestore,
  restoreDisposedGarmentInFirestore,
  savePrivateProfile,
  saveUserStateFields,
  subscribeToUserWorkspace,
  syncComputedGarmentUsesBatch,
  updateCalendarOutfitFields,
  updateCalendarOutfitUsageStatus,
  updateGarmentFields,
  updateHomeZoneAndLinkedDocs,
  updateSavedLookDoc,
  updateTripPlanFields,
  upsertCalendarOutfit,
  upsertGarmentsBatch,
  upsertHomeZone,
  upsertTripPlan,
  wipeUserDatabaseInFirestore,
  type LocalWorkspaceSnapshot,
} from './services/firestoreSync';
import type {
  AuthProvider,
  CalendarOutfitEntry,
  CanvasGarment,
  ConnectedGoogleCalendarProfile,
  DailyOutfitProposal,
  DailyTravelPlan,
  DisposedGarmentRecord,
  Garment,
  GarmentLocation,
  GarmentOutcome,
  GoogleCalendarEvent,
  GoogleCalendarItem,
  HomeZone,
  HomeZoneKind,
  LanguageCode,
  SavedLook,
  ScannerBatchItem,
  ScreenId,
  TripPlan,
  UserProfile,
  VtonPhoto,
} from './types/wardrobe';
import {
  applyComputedUsesToGarments,
  applyHomeZoneUpdates,
  calculateTripDurationDays,
  canConfirmGarmentBatchSave,
  computeGarmentUsesMap,
  createEmptyUserWorkspace,
  createStoredEmailAccount,
  createUploadedVtonPhoto,
  deriveGoogleProfileFromFirebaseUser,
  formatGoogleAuthErrorMessage,
  getGuestTrialStatus,
  getPendingCalendarLookConfirmations,
  getPendingTripUsageConfirmations,
  GUEST_TRIAL_GARMENT_LIMIT,
  isTripPast,
  parsePriceString,
  resolveGarmentIdsFromNames,
  resolveConnectedAccountAutoLogin,
  resolveSubLocationAfterMove,
  sanitizeConnectedGoogleProfile,
  shouldResetWorkspaceForRegistration,
  shouldShowPreLoginSplash,
  toIsoDateKey,
  verifyStoredEmailPassword,
  type StoredEmailAccount,
} from './utils/wardrobeLogic';

const STORAGE_CALENDAR_KEY = 'wearwhere_calendar_v1';
const STORAGE_GCAL_PROFILE_KEY = 'wearwhere_gcal_profile_v1';
const STORAGE_GCAL_DISCONNECTED_KEY = 'wearwhere_gcal_disconnected_v1';
const STORAGE_TRIPS_KEY = 'wearwhere_trips_v1';
const STORAGE_GARMENTS_KEY = 'wearwhere_garments_v1';
const STORAGE_DISPOSED_KEY = 'wearwhere_disposed_v1';
const STORAGE_ZONES_KEY = 'wearwhere_zones_v1';
const STORAGE_ZONES_MIGRATED_KEY = 'wearwhere_zones_migrated_v2';
const STORAGE_PROFILE_KEY = 'wearwhere_profile_v1';
const STORAGE_EMAIL_ACCOUNTS_KEY = 'wearwhere_email_accounts_v1';
const STORAGE_VTON_KEY = 'wearwhere_vton_v1';
const STORAGE_GUEST_MODE_KEY = 'wearwhere_guest_mode_v1';
const STORAGE_GUEST_TRIAL_USED_KEY = 'wearwhere_guest_trial_used_v1';
const STORAGE_SIGNED_OUT_KEY = 'wearwhere_signed_out_v1';
const STORAGE_DB_RESET_KEY = 'wearwhere_db_reset_20261129_v1';
const STORAGE_FIRESTORE_WIPED_UIDS_KEY = 'wearwhere_firestore_wiped_uids_v1';

const WORKSPACE_STORAGE_KEYS = [
  STORAGE_GARMENTS_KEY,
  STORAGE_DISPOSED_KEY,
  STORAGE_ZONES_KEY,
  STORAGE_ZONES_MIGRATED_KEY,
  STORAGE_CALENDAR_KEY,
  STORAGE_TRIPS_KEY,
  STORAGE_VTON_KEY,
  STORAGE_GCAL_PROFILE_KEY,
  STORAGE_GCAL_DISCONNECTED_KEY,
  STORAGE_GUEST_MODE_KEY,
  STORAGE_GUEST_TRIAL_USED_KEY,
] as const;

function clearLocalWorkspaceStorage() {
  try {
    for (const key of WORKSPACE_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

function runOneTimeDatabaseWipeIfNeeded() {
  try {
    if (window.localStorage.getItem(STORAGE_DB_RESET_KEY) === '1') {
      return;
    }
    clearLocalWorkspaceStorage();
    const rawProfile = window.localStorage.getItem(STORAGE_PROFILE_KEY);
    let keepProfile = false;
    if (rawProfile) {
      try {
        const parsed = JSON.parse(rawProfile) as Partial<UserProfile>;
        if (parsed && parsed.registered === true) {
          keepProfile = true;
        }
      } catch {
        keepProfile = false;
      }
    }
    if (!keepProfile) {
      window.localStorage.removeItem(STORAGE_PROFILE_KEY);
      window.localStorage.removeItem('wearwhere_avatar_v1');
    }
    // Preserve STORAGE_EMAIL_ACCOUNTS_KEY so registered credentials/passwords remain valid for future logins
    window.localStorage.setItem(STORAGE_DB_RESET_KEY, '1');
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

if (typeof window !== 'undefined') {
  runOneTimeDatabaseWipeIfNeeded();
}

function hasFirestoreWipeAck(uid: string): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_FIRESTORE_WIPED_UIDS_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(uid);
  } catch {
    return false;
  }
}

function markFirestoreWipedAck(uid: string) {
  try {
    const raw = window.localStorage.getItem(STORAGE_FIRESTORE_WIPED_UIDS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    const next = Array.isArray(list)
      ? Array.from(new Set([...list.filter((item): item is string => typeof item === 'string'), uid]))
      : [uid];
    window.localStorage.setItem(STORAGE_FIRESTORE_WIPED_UIDS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function readSignedOutFlag(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_SIGNED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSignedOutFlag(signedOut: boolean) {
  try {
    if (signedOut) {
      window.localStorage.setItem(STORAGE_SIGNED_OUT_KEY, '1');
    } else {
      window.localStorage.removeItem(STORAGE_SIGNED_OUT_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function readStoredGoogleCalendarProfile(): ConnectedGoogleCalendarProfile | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_GCAL_PROFILE_KEY);
    if (!raw) return null;
    return sanitizeConnectedGoogleProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

function readGcalDisconnectedFlag(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_GCAL_DISCONNECTED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGcalDisconnectedFlag(disconnected: boolean) {
  try {
    if (disconnected) {
      window.localStorage.setItem(STORAGE_GCAL_DISCONNECTED_KEY, '1');
    } else {
      window.localStorage.removeItem(STORAGE_GCAL_DISCONNECTED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function readStoredEmailAccounts(): StoredEmailAccount[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_EMAIL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredEmailAccount[]) : [];
  } catch {
    return [];
  }
}

function writeStoredEmailAccounts(accounts: StoredEmailAccount[]) {
  try {
    window.localStorage.setItem(STORAGE_EMAIL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function getInitialScreen(): ScreenId {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'inicio';
    }
    const screenParam = params.get('screen') as ScreenId | null;
    const validScreens: ScreenId[] = [
      'onboarding',
      'registro',
      'inicio',
      'armario',
      'nuevo-registro',
      'estudio',
      'probador-ia',
      'calendario',
      'analitica',
      'maleta',
      'perfil',
    ];
    if (screenParam && validScreens.includes(screenParam)) {
      return screenParam;
    }
  }
  return 'onboarding';
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>(getInitialScreen);
  const [preLoginDismissed, setPreLoginDismissed] = useState(false);
  const [history, setHistory] = useState<ScreenId[]>(['inicio']);
  const [language, setLanguage] = useState<LanguageCode>('es');

  // Firebase Auth & in-memory Google OAuth access token (never in localStorage)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [calendarAccessToken, setCalendarAccessToken] = useState<string | null>(() =>
    getCachedAccessTokenSync()
  );
  // Lifted Google Calendar profile & in-memory data so switching screens NEVER resets it
  const [connectedGoogleProfile, setConnectedGoogleProfile] =
    useState<ConnectedGoogleCalendarProfile | null>(readStoredGoogleCalendarProfile);
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalendarItem[]>([]);
  const [googleEventsByKey, setGoogleEventsByKey] = useState<
    Record<string, GoogleCalendarEvent[]>
  >({});
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string>(() =>
    toIsoDateKey(new Date())
  );
  const [calendarViewCursor, setCalendarViewCursor] = useState<{
    year: number;
    month: number;
  }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const gcalDisconnectedRef = useRef<boolean>(readGcalDisconnectedFlag());
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState<boolean>(readSignedOutFlag);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [syncOfflineNotice, setSyncOfflineNotice] = useState(false);
  const [emailAccounts, setEmailAccounts] = useState<StoredEmailAccount[]>(readStoredEmailAccounts);
  const [registrationIsNewAccount, setRegistrationIsNewAccount] = useState(false);

  // Auth & User Profile state
  const [authProvider, setAuthProvider] = useState<AuthProvider>('google');
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const savedProfileRaw = window.localStorage.getItem(STORAGE_PROFILE_KEY);
      const savedAvatar = window.localStorage.getItem('wearwhere_avatar_v1') ?? '';
      if (savedProfileRaw) {
        const parsed = JSON.parse(savedProfileRaw) as Partial<UserProfile>;
        return {
          ...INITIAL_USER_PROFILE,
          ...parsed,
          avatarUrl: parsed.avatarUrl ?? savedAvatar,
        };
      }
      if (savedAvatar) {
        return { ...INITIAL_USER_PROFILE, avatarUrl: savedAvatar };
      }
    } catch {
      // Ignore storage access errors in restricted frames
    }
    return INITIAL_USER_PROFILE;
  });
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Wardrobe, closets & virtual rooms/spaces (default completely empty until user creates/imports them)
  const [garments, setGarments] = useState<Garment[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_GARMENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as Garment[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });
  const [disposedGarments, setDisposedGarments] = useState<DisposedGarmentRecord[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_DISPOSED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as DisposedGarmentRecord[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });
  const [, setThirdGarmentScanned] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_GUEST_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [guestTrialUsed, setGuestTrialUsed] = useState<number>(() => {
    try {
      const parsed = Number.parseInt(
        window.localStorage.getItem(STORAGE_GUEST_TRIAL_USED_KEY) || '0',
        10
      );
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });
  const [homeZones, setHomeZones] = useState<HomeZone[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_ZONES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as HomeZone[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  // Home & Analytics wear tracking
  const [wornTodayIds, setWornTodayIds] = useState<string[]>([]);
  const [challengeAccepted, setChallengeAccepted] = useState(false);

  // Studio & Virtual Try-On state
  const [studioInitialView, setStudioInitialView] = useState<'create' | 'saved'>('create');
  const [savedLooks, setSavedLooks] = useState<SavedLook[]>([]);
  const [vtonPhotos, setVtonPhotos] = useState<VtonPhoto[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_VTON_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as VtonPhoto[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });
  const [selectedVtonPhotoId, setSelectedVtonPhotoId] = useState<string>(
    () => vtonPhotos[0]?.id ?? ''
  );
  const [tryOnQuotaUsed, setTryOnQuotaUsed] = useState<number>(0);

  // Outfit Calendar state (persisted)
  const [calendarOutfits, setCalendarOutfits] = useState<CalendarOutfitEntry[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_CALENDAR_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as CalendarOutfitEntry[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  // Multi-trip Smart Suitcase state (persisted)
  const [trips, setTrips] = useState<TripPlan[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_TRIPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as TripPlan[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });
  const [activeTripId, setActiveTripId] = useState<string>(() => trips[0]?.id ?? '');

  // Session snooze & manual reopen state for day-after look & end-of-trip usage confirmation pop-ups
  const [snoozedUsageKeys, setSnoozedUsageKeys] = useState<string[]>([]);
  const [manualUsageReview, setManualUsageReview] = useState<PendingUsageItem | null>(null);

  const verifiedUid =
    firebaseUser && firebaseUser.emailVerified ? firebaseUser.uid : null;

  const savedEmailProfile = useMemo(
    () =>
      emailAccounts[0]?.profile ??
      (userProfile.registered && userProfile.email ? userProfile : null),
    [emailAccounts, userProfile]
  );

  const connectedAccountDecision = useMemo(
    () =>
      resolveConnectedAccountAutoLogin({
        hasVerifiedFirebaseUser: Boolean(verifiedUid),
        signedOut,
        userProfile,
        savedEmailProfile,
      }),
    [verifiedUid, signedOut, userProfile, savedEmailProfile]
  );

  const markSignedInSession = useCallback(() => {
    setSignedOut(false);
    writeSignedOutFlag(false);
  }, []);

  const guestTrialStatus = useMemo(
    () => getGuestTrialStatus(isGuestMode, userProfile.registered, guestTrialUsed),
    [isGuestMode, userProfile.registered, guestTrialUsed]
  );

  // Garment uses are ALWAYS derived automatically from confirmed past calendar looks + confirmed finished trips
  const garmentsWithComputedUses = useMemo(
    () => applyComputedUsesToGarments(garments, calendarOutfits, trips),
    [garments, calendarOutfits, trips]
  );

  const pendingUsageQueue = useMemo<PendingUsageItem[]>(() => {
    const now = new Date();
    const pendingLooks = getPendingCalendarLookConfirmations(calendarOutfits, now)
      .filter((entry) => !snoozedUsageKeys.includes(`calendar:${entry.id}`))
      .map((entry): PendingUsageItem => ({ kind: 'calendar', entry }));
    const pendingTrips = getPendingTripUsageConfirmations(trips, now)
      .filter((trip) => !snoozedUsageKeys.includes(`trip:${trip.id}`))
      .map((trip): PendingUsageItem => ({ kind: 'trip', trip }));
    return [...pendingLooks, ...pendingTrips];
  }, [calendarOutfits, trips, snoozedUsageKeys]);

  const activeUsageReviewItem: PendingUsageItem | null =
    screen === 'onboarding' || screen === 'registro'
      ? null
      : (manualUsageReview ?? (guestTrialStatus.active ? null : pendingUsageQueue[0] ?? null));

  const latestSnapshotRef = useRef<LocalWorkspaceSnapshot>({
    language,
    wornTodayIds,
    challengeAccepted,
    tryOnQuotaUsed,
    selectedVtonPhotoId,
    activeTripId,
    userProfile,
    garments,
    disposedGarments,
    homeZones,
    calendarOutfits,
    trips,
    savedLooks,
    vtonPhotos,
  });

  latestSnapshotRef.current = {
    language,
    wornTodayIds,
    challengeAccepted,
    tryOnQuotaUsed,
    selectedVtonPhotoId,
    activeTripId,
    userProfile,
    garments,
    disposedGarments,
    homeZones,
    calendarOutfits,
    trips,
    savedLooks,
    vtonPhotos,
  };

  const handleFirestoreFailure = (err: unknown) => {
    if (isFirestoreOfflineError(err)) {
      console.warn('Firestore connectivity issue (non-fatal):', err);
      setSyncOfflineNotice(true);
      return;
    }
    if (err instanceof Error) {
      setFirestoreError(err);
    }
  };

  const trackAsyncFirestore = (promise: Promise<void>) => {
    promise
      .then(() => {
        setSyncOfflineNotice(false);
      })
      .catch((err) => {
        console.error('Firestore mutation failed:', err);
        handleFirestoreFailure(err);
      });
  };

  if (firestoreError) {
    throw firestoreError;
  }

  // Subscribe to Firebase Auth changes without clobbering an active in-memory OAuth token
  useEffect(() => {
    const unsubscribe = initAuth((user, token) => {
      setFirebaseUser(user);
      if (!user) {
        setCalendarAccessToken(null);
      } else {
        if (token) {
          setCalendarAccessToken(token);
        } else {
          setCalendarAccessToken((prev) => prev ?? getCachedAccessTokenSync());
        }
        if (!gcalDisconnectedRef.current) {
          setConnectedGoogleProfile((prev) =>
            deriveGoogleProfileFromFirebaseUser(user, prev)
          );
        }
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Persist non-sensitive linked Gmail profile metadata (strictly NEVER the OAuth access token)
  useEffect(() => {
    try {
      if (connectedGoogleProfile) {
        const safe = sanitizeConnectedGoogleProfile(connectedGoogleProfile);
        if (safe) {
          window.localStorage.setItem(STORAGE_GCAL_PROFILE_KEY, JSON.stringify(safe));
        }
      } else {
        window.localStorage.removeItem(STORAGE_GCAL_PROFILE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [connectedGoogleProfile]);

  const resetWorkspaceToEmpty = useCallback(() => {
    const empty = createEmptyUserWorkspace(latestSnapshotRef.current.language);
    setGarments(empty.garments);
    setDisposedGarments(empty.disposedGarments);
    setHomeZones(empty.homeZones);
    setCalendarOutfits(empty.calendarOutfits);
    setTrips(empty.trips);
    setSavedLooks(empty.savedLooks);
    setVtonPhotos(empty.vtonPhotos);
    setWornTodayIds(empty.wornTodayIds);
    setChallengeAccepted(empty.challengeAccepted);
    setTryOnQuotaUsed(empty.tryOnQuotaUsed);
    setSelectedVtonPhotoId(empty.selectedVtonPhotoId);
    setActiveTripId(empty.activeTripId);
    setSnoozedUsageKeys([]);
    setManualUsageReview(null);
    setGuestTrialUsed(0);
    setGoogleCalendars([]);
    setGoogleEventsByKey({});
    clearLocalWorkspaceStorage();
  }, []);

  // Seed & attach real-time Firestore listeners once authenticated
  useEffect(() => {
    if (!authReady || !verifiedUid) return;

    let cancelled = false;
    let unsubscribeWorkspace: (() => void) | null = null;

    const currentSnapshot = latestSnapshotRef.current;
    const seededSnapshot: LocalWorkspaceSnapshot = {
      ...currentSnapshot,
      userProfile: {
        ...currentSnapshot.userProfile,
        fullName:
          currentSnapshot.userProfile.fullName.trim() ||
          firebaseUser?.displayName ||
          '',
        email:
          currentSnapshot.userProfile.email.trim() ||
          firebaseUser?.email ||
          '',
      },
    };

    const initializeAndSubscribe = async () => {
      if (!hasFirestoreWipeAck(verifiedUid)) {
        await wipeUserDatabaseInFirestore(verifiedUid, seededSnapshot.language);
        markFirestoreWipedAck(verifiedUid);
        if (!cancelled) {
          resetWorkspaceToEmpty();
        }
      }
      await ensureUserSeededInFirestore(verifiedUid, seededSnapshot);
      if (cancelled) return;

      unsubscribeWorkspace = subscribeToUserWorkspace(verifiedUid, {
        onUserState: (state) => {
          setLanguage(state.language);
          setWornTodayIds(state.wornTodayIds);
          setChallengeAccepted(state.challengeAccepted);
          setTryOnQuotaUsed(state.tryOnQuotaUsed);
          setSelectedVtonPhotoId(state.selectedVtonPhotoId);
          setActiveTripId(state.activeTripId);
        },
        onProfile: (profile) => {
          setUserProfile(profile);
          setAuthProvider(profile.authProvider);
        },
        onGarments: (items) => setGarments(items),
        onDisposedGarments: (records) => setDisposedGarments(records),
        onHomeZones: (zones) => setHomeZones(zones),
        onCalendarOutfits: (entries) => setCalendarOutfits(entries),
        onTrips: (loadedTrips) => setTrips(loadedTrips),
        onSavedLooks: (looks) => setSavedLooks(looks),
        onVtonPhotos: (photos) => setVtonPhotos(photos),
        onError: (err) => handleFirestoreFailure(err),
      });
    };

    initializeAndSubscribe().catch((err) => {
      if (!cancelled) {
        handleFirestoreFailure(err);
      }
    });

    return () => {
      cancelled = true;
      if (unsubscribeWorkspace) {
        unsubscribeWorkspace();
      }
    };
  }, [authReady, verifiedUid, firebaseUser?.displayName, firebaseUser?.email, resetWorkspaceToEmpty]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(userProfile));
    } catch {
      // Ignore storage quota errors
    }
  }, [userProfile]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_GARMENTS_KEY, JSON.stringify(garments));
    } catch {
      // Ignore storage quota errors
    }
  }, [garments, isGuestMode]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_DISPOSED_KEY, JSON.stringify(disposedGarments));
    } catch {
      // Ignore storage quota errors
    }
  }, [disposedGarments, isGuestMode]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_CALENDAR_KEY, JSON.stringify(calendarOutfits));
    } catch {
      // Ignore storage quota errors
    }
  }, [calendarOutfits, isGuestMode]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_ZONES_KEY, JSON.stringify(homeZones));
    } catch {
      // Ignore storage quota errors
    }
  }, [homeZones, isGuestMode]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_TRIPS_KEY, JSON.stringify(trips));
    } catch {
      // Ignore storage quota errors
    }
  }, [trips, isGuestMode]);

  useEffect(() => {
    if (isGuestMode) return;
    try {
      window.localStorage.setItem(STORAGE_VTON_KEY, JSON.stringify(vtonPhotos));
    } catch {
      // Ignore storage quota errors
    }
  }, [vtonPhotos, isGuestMode]);

  useEffect(() => {
    try {
      if (isGuestMode && !userProfile.registered) {
        window.localStorage.setItem(STORAGE_GUEST_MODE_KEY, '1');
      } else {
        window.localStorage.removeItem(STORAGE_GUEST_MODE_KEY);
      }
      window.localStorage.setItem(STORAGE_GUEST_TRIAL_USED_KEY, String(guestTrialUsed));
    } catch {
      // Ignore storage quota errors
    }
  }, [isGuestMode, guestTrialUsed, userProfile.registered]);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const navigateTo = (target: ScreenId) => {
    setStudioInitialView('create');
    if (target !== screen) {
      setHistory((prev) => [...prev.slice(-10), screen]);
      setScreen(target);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleOpenSavedLooks = () => {
    setStudioInitialView('saved');
    setHistory((prev) => [...prev.slice(-10), screen]);
    setScreen('estudio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const navigateBack = () => {
    setHistory((prev) => {
      const next = [...prev];
      const previous = next.pop() ?? 'inicio';
      setScreen(previous === screen ? 'inicio' : previous);
      return next.length > 0 ? next : ['inicio'];
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    setLanguage(nextLang);
    if (verifiedUid) {
      trackAsyncFirestore(saveUserStateFields(verifiedUid, { language: nextLang }));
    }
  };

  const handleOnboardingGoogleSignIn = async () => {
    setGoogleSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      gcalDisconnectedRef.current = false;
      writeGcalDisconnectedFlag(false);
      setFirebaseUser(res.user);
      if (res.hasCalendarScopes && res.accessToken) {
        setCalendarAccessToken(res.accessToken);
      }
      setAuthProvider('google');

      const linkedEmail = res.user.email?.trim() || '';
      if (linkedEmail) {
        setConnectedGoogleProfile((prev) => ({
          email: linkedEmail,
          displayName: res.user.displayName?.trim() || linkedEmail.split('@')[0] || linkedEmail,
          photoURL: res.user.photoURL || undefined,
          selectedCalendarId:
            prev && prev.email.toLowerCase() === linkedEmail.toLowerCase()
              ? prev.selectedCalendarId
              : 'primary',
        }));
      }

      let alreadyRegistered = userProfile.registered;
      try {
        const profileSnap = await getDoc(
          doc(db, 'users', res.user.uid, 'private', 'profile')
        );
        if (profileSnap.exists() && profileSnap.data()?.registered === true) {
          alreadyRegistered = true;
        }
      } catch {
        // Seed effect will create profile if missing
      }

      setUserProfile((prev) => ({
        ...prev,
        authProvider: 'google',
        fullName: prev.fullName.trim() || res.user.displayName || '',
        email: prev.email.trim() || res.user.email || '',
      }));

      markSignedInSession();
      setRegistrationIsNewAccount(!alreadyRegistered);
      if (alreadyRegistered) {
        setIsGuestMode(false);
      } else {
        resetWorkspaceToEmpty();
        setIsGuestMode(false);
      }
      navigateTo(alreadyRegistered ? 'inicio' : 'registro');
    } catch (err) {
      setAuthError(formatGoogleAuthErrorMessage(err, language));
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleConnectGoogleAccount = async (options?: {
    loginHint?: string;
    forceAccountSelect?: boolean;
    suppressErrorLog?: boolean;
    includeCalendarScopes?: boolean;
    forceConsent?: boolean;
  }): Promise<string | null> => {
    const res = await googleSignIn(options);
    gcalDisconnectedRef.current = false;
    writeGcalDisconnectedFlag(false);
    setFirebaseUser(res.user);
    if (res.hasCalendarScopes && res.accessToken) {
      setCalendarAccessToken(res.accessToken);
    }
    setAuthProvider('google');

    const linkedEmail = res.user.email?.trim() || '';
    if (linkedEmail) {
      const sameAccount =
        connectedGoogleProfile !== null &&
        connectedGoogleProfile.email.toLowerCase() === linkedEmail.toLowerCase();
      if (!sameAccount) {
        // Switching to a different Gmail profile resets cached calendars/events
        setGoogleCalendars([]);
        setGoogleEventsByKey({});
      }
      setConnectedGoogleProfile({
        email: linkedEmail,
        displayName:
          res.user.displayName?.trim() || linkedEmail.split('@')[0] || linkedEmail,
        photoURL: res.user.photoURL || undefined,
        selectedCalendarId: sameAccount
          ? connectedGoogleProfile.selectedCalendarId
          : 'primary',
      });
    }

    setUserProfile((prev) => ({
      ...prev,
      authProvider: 'google',
      fullName: prev.fullName.trim() || res.user.displayName || '',
      email: prev.email.trim() || res.user.email || '',
    }));
    markSignedInSession();
    return res.hasCalendarScopes ? res.accessToken : null;
  };

  const handleSelectGoogleCalendarId = useCallback(
    (calendarId: string) => {
      setConnectedGoogleProfile((prev) =>
        prev
          ? { ...prev, selectedCalendarId: calendarId }
          : firebaseUser?.email
            ? {
                email: firebaseUser.email,
                displayName:
                  firebaseUser.displayName || firebaseUser.email.split('@')[0] || 'Google',
                photoURL: firebaseUser.photoURL || undefined,
                selectedCalendarId: calendarId,
              }
            : null
      );
    },
    [firebaseUser?.email, firebaseUser?.displayName, firebaseUser?.photoURL]
  );

  const handleCacheGoogleEvents = useCallback(
    (cacheKey: string, events: GoogleCalendarEvent[]) => {
      setGoogleEventsByKey((prev) => ({ ...prev, [cacheKey]: events }));
    },
    []
  );

  const handleGoogleCalendarTokenExpired = () => {
    // Only clear the expired in-memory OAuth token; preserve linked Gmail profile so user can reconnect cleanly
    clearAccessToken();
    setCalendarAccessToken(null);
  };

  const handleDisconnectGoogleCalendar = () => {
    clearAccessToken();
    gcalDisconnectedRef.current = true;
    writeGcalDisconnectedFlag(true);
    setCalendarAccessToken(null);
    setConnectedGoogleProfile(null);
    setGoogleCalendars([]);
    setGoogleEventsByKey({});
  };

  const handleFirebaseSignOut = async () => {
    try {
      await logout();
    } catch {
      // Proceed with local sign-out even if network logout fails
    }
    setSignedOut(true);
    writeSignedOutFlag(true);
    gcalDisconnectedRef.current = false;
    writeGcalDisconnectedFlag(false);
    setFirebaseUser(null);
    setCalendarAccessToken(null);
    setConnectedGoogleProfile(null);
    setGoogleCalendars([]);
    setGoogleEventsByKey({});
    setPreLoginDismissed(true);
    navigateTo('onboarding');
  };

  const handleResetDatabase = async () => {
    resetWorkspaceToEmpty();
    if (verifiedUid) {
      await wipeUserDatabaseInFirestore(verifiedUid, language);
      markFirestoreWipedAck(verifiedUid);
    }
  };

  const handleAddHomeZone = (
    name: string,
    options?: { roomLabel?: string; kind?: HomeZoneKind; isVirtual?: boolean }
  ) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (homeZones.some((z) => z.name.toLowerCase() === trimmed.toLowerCase())) {
      return;
    }
    const newZone: HomeZone = {
      id: `zone-${Date.now()}`,
      name: trimmed,
      roomLabel: options?.roomLabel ?? 'Habitación / Espacio virtual',
      kind: options?.kind ?? 'habitacion',
      isVirtual: options?.isVirtual ?? true,
    };
    setHomeZones((prev) => [...prev, newZone]);
    if (verifiedUid) {
      trackAsyncFirestore(upsertHomeZone(verifiedUid, newZone));
    }
  };

  const handleUpdateHomeZone = (zoneId: string, updates: Partial<HomeZone>) => {
    const existing = homeZones.find((z) => z.id === zoneId);
    if (!existing) return;
    const updatedZone = applyHomeZoneUpdates(existing, updates);
    const oldName = existing.name;
    const newName = updatedZone.name;

    setHomeZones((prev) =>
      prev.map((z) => (z.id === zoneId ? updatedZone : z))
    );

    const linkedGarments =
      oldName !== newName
        ? garments
            .filter((g) => g.location === oldName)
            .map((g) => ({ ...g, location: newName }))
        : [];
    const linkedTrips =
      oldName !== newName
        ? trips
            .filter((trip) => trip.items.some((item) => item.locationLabel === oldName))
            .map((trip) => ({
              ...trip,
              items: trip.items.map((item) =>
                item.locationLabel === oldName
                  ? { ...item, locationLabel: newName }
                  : item
              ),
            }))
        : [];

    if (oldName !== newName) {
      setGarments((prev) =>
        prev.map((g) => (g.location === oldName ? { ...g, location: newName } : g))
      );
      setTrips((prev) =>
        prev.map((trip) => ({
          ...trip,
          items: trip.items.map((item) =>
            item.locationLabel === oldName
              ? { ...item, locationLabel: newName }
              : item
          ),
        }))
      );
    }

    if (verifiedUid) {
      trackAsyncFirestore(
        updateHomeZoneAndLinkedDocs(
          verifiedUid,
          updatedZone,
          linkedGarments,
          linkedTrips
        )
      );
    }
  };

  const handleDeleteHomeZone = (zoneId: string) => {
    if (homeZones.length <= 1) return;
    const target = homeZones.find((z) => z.id === zoneId);
    if (!target) return;
    const remaining = homeZones.filter((z) => z.id !== zoneId);
    const fallbackName = remaining[0]?.name ?? 'Armario Principal';

    const reassignedGarments = garments
      .filter((g) => g.location === target.name)
      .map((g) => ({ ...g, location: fallbackName }));

    setHomeZones(remaining);
    setGarments((prev) =>
      prev.map((g) =>
        g.location === target.name ? { ...g, location: fallbackName } : g
      )
    );

    if (verifiedUid) {
      trackAsyncFirestore(
        deleteHomeZoneAndReassign(
          verifiedUid,
          zoneId,
          fallbackName,
          reassignedGarments
        )
      );
    }
  };

  const handleRenameHomeZone = (id: string, newName: string) => {
    handleUpdateHomeZone(id, { name: newName });
  };

  const handleSelectAuthFromOnboarding = (provider: AuthProvider) => {
    setAuthProvider(provider);
    setRegistrationIsNewAccount(true);
    navigateTo('registro');
  };

  const handleEnterGuestMode = () => {
    setIsGuestMode(true);
    setRegistrationIsNewAccount(true);
    if (garments.length === 0 && homeZones.length === 0) {
      setGarments(INITIAL_GARMENTS);
      setHomeZones(INITIAL_HOME_ZONES);
      setVtonPhotos(INITIAL_VTON_PHOTOS);
      setSelectedVtonPhotoId(INITIAL_VTON_PHOTOS[0]?.id ?? '');
      setCalendarOutfits(INITIAL_CALENDAR_OUTFITS);
      setTrips(INITIAL_TRIPS);
      setActiveTripId(INITIAL_TRIPS[0]?.id ?? '');
    }
    navigateTo('inicio');
  };

  const handleCompleteRegistration = async (profile: UserProfile, password?: string) => {
    const isNewUserRegistration =
      registrationIsNewAccount ||
      shouldResetWorkspaceForRegistration({
        wasRegistered: userProfile.registered,
        isGuestMode,
        signedOut,
        existingEmail: userProfile.email,
        nextEmail: profile.email,
      });

    if (isNewUserRegistration) {
      resetWorkspaceToEmpty();
    }

    const merged: UserProfile = {
      ...profile,
      avatarUrl: isNewUserRegistration
        ? profile.avatarUrl ?? ''
        : (profile.avatarUrl ?? userProfile.avatarUrl ?? ''),
    };
    setUserProfile(merged);
    setAuthProvider(profile.authProvider);
    setIsGuestMode(false);
    setRegistrationIsNewAccount(false);
    markSignedInSession();

    if (profile.authProvider === 'email' && password) {
      const account = await createStoredEmailAccount(merged, password);
      setEmailAccounts((prev) => {
        const filtered = prev.filter((a) => a.email !== account.email);
        const next = [account, ...filtered];
        writeStoredEmailAccounts(next);
        return next;
      });
    }

    if (verifiedUid) {
      if (isNewUserRegistration) {
        trackAsyncFirestore(
          wipeUserDatabaseInFirestore(verifiedUid, language).then(() => {
            markFirestoreWipedAck(verifiedUid);
            return savePrivateProfile(verifiedUid, merged);
          })
        );
      } else {
        trackAsyncFirestore(savePrivateProfile(verifiedUid, merged));
      }
    }
    navigateTo('inicio');
  };

  const handleDirectEmailLogin = async (
    emailInput: string,
    passwordInput: string
  ): Promise<{ ok: boolean; error?: 'not_found' | 'wrong_password' }> => {
    const normalizedEmail = emailInput.trim().toLowerCase();
    const matched = emailAccounts.find((a) => a.email === normalizedEmail);
    if (matched) {
      const valid = await verifyStoredEmailPassword(matched, passwordInput);
      if (!valid) {
        return { ok: false, error: 'wrong_password' };
      }
      setUserProfile(matched.profile);
      setAuthProvider('email');
      setIsGuestMode(false);
      markSignedInSession();
      navigateTo('inicio');
      return { ok: true };
    }

    // Backward-compatible migration if user already registered via email in wearwhere_profile_v1
    if (
      userProfile.registered &&
      userProfile.email.trim().toLowerCase() === normalizedEmail
    ) {
      const account = await createStoredEmailAccount(userProfile, passwordInput);
      const next = [account, ...emailAccounts.filter((a) => a.email !== account.email)];
      setEmailAccounts(next);
      writeStoredEmailAccounts(next);
      setAuthProvider('email');
      setIsGuestMode(false);
      markSignedInSession();
      navigateTo('inicio');
      return { ok: true };
    }

    return { ok: false, error: 'not_found' };
  };

  const handleUpdateAvatar = (nextAvatarUrl: string) => {
    const nextProfile: UserProfile = { ...userProfile, avatarUrl: nextAvatarUrl };
    setUserProfile(nextProfile);
    try {
      if (!nextAvatarUrl) {
        window.localStorage.removeItem('wearwhere_avatar_v1');
      } else {
        window.localStorage.setItem('wearwhere_avatar_v1', nextAvatarUrl);
      }
    } catch {
      // Ignore storage quota or iframe restrictions
    }
    if (verifiedUid) {
      trackAsyncFirestore(savePrivateProfile(verifiedUid, nextProfile));
    }
  };

  const handleMoveGarmentLocation = (
    garmentId: string,
    newLocation: GarmentLocation
  ) => {
    const current = garments.find((g) => g.id === garmentId);
    const nextSubLocation = current
      ? resolveSubLocationAfterMove(current.location, current.subLocation, newLocation)
      : undefined;
    const locationChanged = current
      ? current.location.trim().toLowerCase() !== newLocation.trim().toLowerCase()
      : true;

    setGarments((prev) =>
      prev.map((g) =>
        g.id === garmentId
          ? {
              ...g,
              location: newLocation,
              subLocation: resolveSubLocationAfterMove(g.location, g.subLocation, newLocation),
            }
          : g
      )
    );
    if (verifiedUid) {
      trackAsyncFirestore(
        moveGarmentLocationInFirestore(verifiedUid, garmentId, newLocation, {
          clearSubLocation: locationChanged && nextSubLocation === undefined,
        })
      );
    }
  };

  const handleUpdateGarment = (updatedGarment: Garment) => {
    const linkedTrips = trips
      .filter((trip) => trip.items.some((item) => item.garmentId === updatedGarment.id))
      .map((trip) => ({
        ...trip,
        items: trip.items.map((item) =>
          item.garmentId === updatedGarment.id
            ? {
                ...item,
                name: updatedGarment.name,
                locationLabel: updatedGarment.location,
              }
            : item
        ),
      }));

    setGarments((prev) =>
      prev.map((g) => (g.id === updatedGarment.id ? updatedGarment : g))
    );
    setTrips((prev) =>
      prev.map((trip) => ({
        ...trip,
        items: trip.items.map((item) =>
          item.garmentId === updatedGarment.id
            ? {
                ...item,
                name: updatedGarment.name,
                locationLabel: updatedGarment.location,
              }
            : item
        ),
      }))
    );

    if (verifiedUid) {
      trackAsyncFirestore(
        updateGarmentFields(verifiedUid, updatedGarment, linkedTrips)
      );
    }
  };

  const handleDisposeGarment = (
    garmentId: string,
    outcome: GarmentOutcome,
    recoveredAmount: number
  ) => {
    const target = garments.find((g) => g.id === garmentId);
    if (!target) return;

    const record: DisposedGarmentRecord = {
      id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      garmentId: target.id,
      name: target.name,
      brand: target.brand,
      category: target.category,
      image: target.image,
      alt: target.alt,
      spentAmount: target.price,
      recoveredAmount: outcome === 'sold' ? Math.max(0, recoveredAmount) : 0,
      outcome,
      date: toIsoDateKey(new Date()),
    };

    setGarments((prev) => prev.filter((g) => g.id !== garmentId));
    setDisposedGarments((prev) => [record, ...prev]);

    if (verifiedUid) {
      trackAsyncFirestore(
        disposeGarmentInFirestore(verifiedUid, garmentId, record)
      );
    }
  };

  const handleRestoreDisposedGarment = (recordId: string) => {
    const record = disposedGarments.find((r) => r.id === recordId);
    if (!record) return;

    const restoredGarment: Garment = {
      id: record.garmentId,
      name: record.name,
      brand: record.brand,
      fabric: 'Algodón / Mixto',
      category: record.category,
      location: 'Armario Principal',
      color: 'Beige',
      season: 'Todo el año',
      price: record.spentAmount,
      uses: 0,
      image: record.image,
      alt: record.alt,
    };

    setDisposedGarments((prev) => prev.filter((r) => r.id !== recordId));
    setGarments((prev) =>
      prev.some((g) => g.id === restoredGarment.id)
        ? prev
        : [restoredGarment, ...prev]
    );

    if (verifiedUid) {
      trackAsyncFirestore(
        restoreDisposedGarmentInFirestore(verifiedUid, recordId, restoredGarment)
      );
    }
  };

  const handleSaveBatchFromScanner = (batchItems: ScannerBatchItem[]) => {
    if (!canConfirmGarmentBatchSave(batchItems, homeZones)) {
      return;
    }
    if (guestTrialStatus.active) {
      if (guestTrialStatus.limitReached || batchItems.length > guestTrialStatus.remaining) {
        return;
      }
    }
    const timestamp = Date.now();
    const newGarments: Garment[] = batchItems.map((item, idx) => ({
      id: `scan-${timestamp}-${idx}`,
      name: item.name.trim() || `Prenda #${idx + 1}`,
      brand: item.brand.trim(),
      fabric: item.fabric.trim(),
      category: item.category,
      location: item.locationName.trim(),
      subLocation: item.subLocation?.trim() || undefined,
      color: item.color,
      season: item.season,
      price: parsePriceString(item.price),
      uses: 0,
      image: item.image,
      alt: item.alt || item.name,
    }));

    setGarments((prev) => [...newGarments, ...prev]);
    setThirdGarmentScanned(true);
    if (guestTrialStatus.active) {
      setGuestTrialUsed((prev) =>
        Math.min(GUEST_TRIAL_GARMENT_LIMIT, prev + newGarments.length)
      );
    }
    if (verifiedUid) {
      trackAsyncFirestore(upsertGarmentsBatch(verifiedUid, newGarments));
    }
  };

  const syncComputedUsesAfterReview = (
    nextCalendarOutfits: CalendarOutfitEntry[],
    nextTrips: TripPlan[]
  ) => {
    const nextMap = computeGarmentUsesMap(garments, nextCalendarOutfits, nextTrips);
    const changed: Array<{ id: string; uses: number }> = [];
    for (const g of garments) {
      const nextUses = nextMap[g.id] ?? 0;
      if (g.uses !== nextUses) {
        changed.push({ id: g.id, uses: nextUses });
      }
    }
    if (changed.length > 0) {
      setGarments((prev) =>
        prev.map((g) => {
          const nextUses = nextMap[g.id];
          return typeof nextUses === 'number' ? { ...g, uses: nextUses } : g;
        })
      );
      if (verifiedUid) {
        trackAsyncFirestore(syncComputedGarmentUsesBatch(verifiedUid, changed));
      }
    }
  };

  const handleAddCalendarEntry = (entry: Omit<CalendarOutfitEntry, 'id'>) => {
    const resolvedGarmentIds =
      entry.garmentIds && entry.garmentIds.length > 0
        ? entry.garmentIds
        : resolveGarmentIdsFromNames(entry.garmentNames, garments);
    const newEntry: CalendarOutfitEntry = {
      ...entry,
      id: `cal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      garmentIds: resolvedGarmentIds,
      usageStatus: entry.usageStatus ?? 'pending',
    };
    setCalendarOutfits((prev) => [newEntry, ...prev]);
    if (verifiedUid) {
      trackAsyncFirestore(upsertCalendarOutfit(verifiedUid, newEntry));
    }
  };

  const handleUpdateCalendarEntry = (updatedEntry: CalendarOutfitEntry) => {
    setCalendarOutfits((prev) =>
      prev.map((entry) => (entry.id === updatedEntry.id ? updatedEntry : entry))
    );
    if (verifiedUid) {
      trackAsyncFirestore(updateCalendarOutfitFields(verifiedUid, updatedEntry));
    }
  };

  const handleDeleteCalendarEntry = (id: string) => {
    const nextEntries = calendarOutfits.filter((entry) => entry.id !== id);
    setCalendarOutfits(nextEntries);
    syncComputedUsesAfterReview(nextEntries, trips);
    if (verifiedUid) {
      trackAsyncFirestore(deleteCalendarOutfitDoc(verifiedUid, id));
    }
  };

  const handleConfirmCalendarLookUsage = (entryId: string, worn: boolean) => {
    const nextStatus = worn ? 'confirmed' : 'declined';
    const nextEntries: CalendarOutfitEntry[] = calendarOutfits.map((entry) =>
      entry.id === entryId ? { ...entry, usageStatus: nextStatus } : entry
    );
    setCalendarOutfits(nextEntries);
    if (manualUsageReview?.kind === 'calendar' && manualUsageReview.entry.id === entryId) {
      setManualUsageReview(null);
    }
    syncComputedUsesAfterReview(nextEntries, trips);
    if (verifiedUid) {
      trackAsyncFirestore(
        updateCalendarOutfitUsageStatus(verifiedUid, entryId, nextStatus)
      );
    }
  };

  const handleConfirmTripUsage = (
    tripId: string,
    countsByItemId: Record<string, number>,
    dismissed: boolean
  ) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target) return;
    const updatedTrip: TripPlan = {
      ...target,
      usageReviewStatus: dismissed ? 'dismissed' : 'confirmed',
      items: target.items.map((item) => {
        if (!item.packed) {
          return { ...item, wornCount: 0 };
        }
        const rawCount = dismissed ? 0 : (countsByItemId[item.id] ?? 0);
        const safeCount = Number.isFinite(rawCount)
          ? Math.max(0, Math.min(365, Math.round(rawCount)))
          : 0;
        return { ...item, wornCount: safeCount };
      }),
    };
    const nextTrips = trips.map((t) => (t.id === tripId ? updatedTrip : t));
    setTrips(nextTrips);
    if (manualUsageReview?.kind === 'trip' && manualUsageReview.trip.id === tripId) {
      setManualUsageReview(null);
    }
    syncComputedUsesAfterReview(calendarOutfits, nextTrips);
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'usageReview'));
    }
  };

  const handleSnoozeUsageReview = () => {
    if (manualUsageReview) {
      setManualUsageReview(null);
      return;
    }
    const current = pendingUsageQueue[0];
    if (!current) return;
    const key =
      current.kind === 'calendar'
        ? `calendar:${current.entry.id}`
        : `trip:${current.trip.id}`;
    setSnoozedUsageKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const handleOpenCalendarUsageReview = (entryId: string) => {
    const target = calendarOutfits.find((e) => e.id === entryId);
    if (target) {
      setManualUsageReview({ kind: 'calendar', entry: target });
    }
  };

  const handleOpenTripUsageReview = (tripId: string) => {
    const target = trips.find((t) => t.id === tripId);
    if (target) {
      setManualUsageReview({ kind: 'trip', trip: target });
    }
  };

  const handleSaveStudioLook = (lookInput: {
    title: string;
    occasion: string;
    harmonyScore: number;
    items: CanvasGarment[];
  }) => {
    const newLook: SavedLook = {
      id: `look-${Date.now()}`,
      title: lookInput.title,
      occasion: lookInput.occasion,
      harmonyScore: lookInput.harmonyScore,
      savedAt: new Date().toISOString(),
      items: lookInput.items,
    };
    setSavedLooks((prev) => [newLook, ...prev]);
    if (verifiedUid) {
      trackAsyncFirestore(createSavedLookDoc(verifiedUid, newLook));
    }
  };

  const handleUpdateSavedLook = (updatedLook: SavedLook) => {
    setSavedLooks((prev) =>
      prev.map((look) => (look.id === updatedLook.id ? updatedLook : look))
    );
    if (verifiedUid) {
      trackAsyncFirestore(updateSavedLookDoc(verifiedUid, updatedLook));
    }
  };

  const handleDeleteSavedLook = (lookId: string) => {
    setSavedLooks((prev) => prev.filter((look) => look.id !== lookId));
    if (verifiedUid) {
      trackAsyncFirestore(deleteSavedLookDoc(verifiedUid, lookId));
    }
  };

  const handleSaveTryOnCalendar = (lookPayload?: {
    title: string;
    occasion?: string;
    image?: string;
    garmentNames: string[];
  }) => {
    const cleanTitle = lookPayload?.title?.trim() || 'Look Probador IA';
    const cleanOccasion = lookPayload?.occasion?.trim() || 'Probador IA';
    const cleanGarments =
      lookPayload?.garmentNames && lookPayload.garmentNames.length > 0
        ? lookPayload.garmentNames
        : ['Look Probador IA'];
    const previewImage = lookPayload?.image || IMAGES.tryOnAfter;

    const newLook: SavedLook = {
      id: `vton-look-${Date.now()}`,
      title: cleanTitle,
      occasion: cleanOccasion,
      harmonyScore: 94,
      savedAt: new Date().toISOString(),
    };
    setSavedLooks((prev) => [newLook, ...prev]);

    const newCal: CalendarOutfitEntry = {
      id: `cal-vton-${Date.now()}`,
      date: toIsoDateKey(new Date()),
      title: cleanTitle,
      occasion: cleanOccasion,
      image: previewImage,
      garmentIds: resolveGarmentIdsFromNames(cleanGarments, garments),
      garmentNames: cleanGarments,
      usageStatus: 'pending',
      source: 'vton',
    };
    setCalendarOutfits((prev) => [newCal, ...prev]);

    if (verifiedUid) {
      trackAsyncFirestore(createSavedLookDoc(verifiedUid, newLook));
      trackAsyncFirestore(upsertCalendarOutfit(verifiedUid, newCal));
    }
  };

  // Multi-trip handlers
  const handleSelectTrip = (tripId: string) => {
    setActiveTripId(tripId);
    if (verifiedUid) {
      trackAsyncFirestore(saveUserStateFields(verifiedUid, { activeTripId: tripId }));
    }
  };

  const handleAddTrip = (input: {
    destination: string;
    startDate: string;
    endDate: string;
    weatherNote: string;
  }) => {
    const newId = `trip-${Date.now()}`;
    const newTrip: TripPlan = {
      id: newId,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      weatherNote: input.weatherNote,
      daysCount: calculateTripDurationDays(input.startDate, input.endDate),
      dailyPlans: [],
      items: [],
    };
    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newId);
    if (verifiedUid) {
      trackAsyncFirestore(upsertTripPlan(verifiedUid, newTrip));
      trackAsyncFirestore(saveUserStateFields(verifiedUid, { activeTripId: newId }));
    }
  };

  const handleDeleteTrip = (tripId: string) => {
    const target = trips.find((trip) => trip.id === tripId);
    if (!target || isTripPast(target)) return;
    const remaining = trips.filter((trip) => trip.id !== tripId);
    const nextActiveId = activeTripId === tripId ? (remaining[0]?.id ?? '') : activeTripId;
    setTrips(remaining);
    if (activeTripId === tripId) {
      setActiveTripId(nextActiveId);
    }
    if (verifiedUid) {
      trackAsyncFirestore(deleteTripPlanDoc(verifiedUid, tripId));
      if (nextActiveId && nextActiveId !== activeTripId) {
        trackAsyncFirestore(saveUserStateFields(verifiedUid, { activeTripId: nextActiveId }));
      }
    }
  };

  const handleToggleTripPackingItem = (tripId: string, itemId: string) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const updatedTrip: TripPlan = {
      ...target,
      items: target.items.map((item) =>
        item.id === itemId ? { ...item, packed: !item.packed } : item
      ),
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'items'));
    }
  };

  const handleAddTripPackingItem = (
    tripId: string,
    item: { name: string; locationLabel: string; garmentId?: string }
  ) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const updatedTrip: TripPlan = {
      ...target,
      items: [
        ...target.items,
        {
          id: `pk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: item.name,
          locationLabel: item.locationLabel,
          garmentId: item.garmentId,
          packed: false,
        },
      ],
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'items'));
    }
  };

  const handleRemoveTripPackingItem = (tripId: string, itemId: string) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const updatedTrip: TripPlan = {
      ...target,
      items: target.items.filter((item) => item.id !== itemId),
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'items'));
    }
  };

  const handleAddMultipleTripPackingItems = (
    tripId: string,
    items: Array<{ name: string; locationLabel: string; garmentId?: string }>
  ) => {
    if (items.length === 0) return;
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const baseTs = Date.now();
    const existingGarmentIds = new Set(
      target.items.map((i) => i.garmentId).filter((id): id is string => Boolean(id))
    );
    const newEntries = items
      .filter((item) => !item.garmentId || !existingGarmentIds.has(item.garmentId))
      .map((item, idx) => ({
        id: `pk-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: item.name,
        locationLabel: item.locationLabel,
        garmentId: item.garmentId,
        packed: false,
      }));
    const updatedTrip: TripPlan = {
      ...target,
      items: [...target.items, ...newEntries],
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'items'));
    }
  };

  const handleSaveTripDailyPlan = (tripId: string, plan: DailyTravelPlan) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const exists = target.dailyPlans.some((p) => p.id === plan.id);
    const updatedTrip: TripPlan = {
      ...target,
      dailyPlans: exists
        ? target.dailyPlans.map((p) => (p.id === plan.id ? plan : p))
        : [...target.dailyPlans, plan],
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'dailyPlans'));
    }
  };

  const handleDeleteTripDailyPlan = (tripId: string, planId: string) => {
    const target = trips.find((t) => t.id === tripId);
    if (!target || isTripPast(target)) return;
    const updatedTrip: TripPlan = {
      ...target,
      dailyPlans: target.dailyPlans.filter((p) => p.id !== planId),
    };
    setTrips((prev) => prev.map((t) => (t.id === tripId ? updatedTrip : t)));
    if (verifiedUid) {
      trackAsyncFirestore(updateTripPlanFields(verifiedUid, updatedTrip, 'dailyPlans'));
    }
  };

  const handleAcceptAnalyticsChallenge = (selectedIdea: {
    title: string;
    occasion: string;
    garmentIds: string[];
    garmentNames: string[];
    image?: string;
  }) => {
    if (!selectedIdea || !selectedIdea.title.trim()) return;
    if (!challengeAccepted) {
      setChallengeAccepted(true);
      if (verifiedUid) {
        trackAsyncFirestore(
          saveUserStateFields(verifiedUid, { challengeAccepted: true })
        );
      }
    }
    handleAddCalendarEntry({
      date: toIsoDateKey(new Date()),
      title: selectedIdea.title.trim(),
      occasion: selectedIdea.occasion || 'Analítica IA',
      garmentIds: selectedIdea.garmentIds,
      garmentNames: selectedIdea.garmentNames,
      usageStatus: 'pending',
      image: selectedIdea.image,
      source: 'home',
    });
  };

  const handleWearHomeProposalToday = (proposal: DailyOutfitProposal) => {
    const occasionLabel =
      proposal.occasion === 'trabajo'
        ? 'Trabajo'
        : proposal.occasion === 'noche'
          ? 'Noche'
          : 'Casual';
    handleAddCalendarEntry({
      date: toIsoDateKey(new Date()),
      title: proposal.title,
      occasion: occasionLabel,
      garmentIds: proposal.garmentIds,
      garmentNames: proposal.garmentNames,
      usageStatus: 'pending',
      image: proposal.leadImage || undefined,
      source: 'home',
    });
  };

  const handleSelectVtonPhoto = (id: string) => {
    setSelectedVtonPhotoId(id);
    if (verifiedUid) {
      trackAsyncFirestore(
        saveUserStateFields(verifiedUid, { selectedVtonPhotoId: id })
      );
    }
  };

  const handleUploadVtonPhoto = (params: {
    label?: string;
    imageDataUrl: string;
    isNeutralBase?: boolean;
  }) => {
    const newPhoto = createUploadedVtonPhoto({
      label: params.label,
      imageDataUrl: params.imageDataUrl,
      isNeutralBase: params.isNeutralBase,
      index: vtonPhotos.length + 1,
    });
    setVtonPhotos((prev) => [...prev, newPhoto]);
    setSelectedVtonPhotoId(newPhoto.id);
    if (verifiedUid) {
      trackAsyncFirestore(createVtonPhotoDoc(verifiedUid, newPhoto));
      trackAsyncFirestore(
        saveUserStateFields(verifiedUid, { selectedVtonPhotoId: newPhoto.id })
      );
    }
  };

  const handleDeleteVtonPhoto = (photoId: string) => {
    const remaining = vtonPhotos.filter((p) => p.id !== photoId);
    const nextSelectedId =
      selectedVtonPhotoId === photoId
        ? remaining[0]?.id ?? ''
        : selectedVtonPhotoId;

    setVtonPhotos(remaining);
    if (nextSelectedId !== selectedVtonPhotoId) {
      setSelectedVtonPhotoId(nextSelectedId);
    }
    if (verifiedUid) {
      trackAsyncFirestore(deleteVtonPhotoDoc(verifiedUid, photoId));
      if (nextSelectedId !== selectedVtonPhotoId) {
        trackAsyncFirestore(
          saveUserStateFields(verifiedUid, { selectedVtonPhotoId: nextSelectedId })
        );
      }
    }
  };

  const handleIncrementTryOnQuota = () => {
    const nextQuota = Math.min(5, tryOnQuotaUsed + 1);
    setTryOnQuotaUsed(nextQuota);
    if (verifiedUid) {
      trackAsyncFirestore(saveUserStateFields(verifiedUid, { tryOnQuotaUsed: nextQuota }));
    }
  };

  const extraUsedCount = 0;

  const showPreLoginSplash =
    screen === 'onboarding' &&
    shouldShowPreLoginSplash(
      typeof window !== 'undefined' ? window.location.search : '',
      preLoginDismissed
    );

  const enterDirectlyWithConnectedAccount = useCallback(() => {
    if (!connectedAccountDecision.shouldAutoEnter) return;
    if (
      connectedAccountDecision.reason === 'saved_email_profile' &&
      connectedAccountDecision.resolvedProfile &&
      !userProfile.registered
    ) {
      setUserProfile(connectedAccountDecision.resolvedProfile);
      setAuthProvider(connectedAccountDecision.resolvedProfile.authProvider);
    }
    setIsGuestMode(false);
    setScreen('inicio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [connectedAccountDecision, userProfile.registered]);

  // Whenever user lands on the login page (once pre-login splash is dismissed or bypassed)
  // and already has a connected account, enter directly without asking confirmation.
  useEffect(() => {
    if (showPreLoginSplash) return;
    if (screen !== 'onboarding') return;
    if (!connectedAccountDecision.shouldAutoEnter) return;
    enterDirectlyWithConnectedAccount();
  }, [
    showPreLoginSplash,
    screen,
    connectedAccountDecision.shouldAutoEnter,
    enterDirectlyWithConnectedAccount,
  ]);

  const handleContinueFromPreLogin = () => {
    setPreLoginDismissed(true);
    if (connectedAccountDecision.shouldAutoEnter) {
      enterDirectlyWithConnectedAccount();
    }
  };

  if (showPreLoginSplash) {
    return (
      <PreLoginSplashScreen
        language={language}
        hasConnectedAccount={connectedAccountDecision.shouldAutoEnter}
        onChangeLanguage={handleChangeLanguage}
        onContinue={handleContinueFromPreLogin}
      />
    );
  }

  // Prevent flashing login buttons before auth state finishes hydrating or redirecting
  if (
    screen === 'onboarding' &&
    (connectedAccountDecision.shouldAutoEnter || (!authReady && !signedOut))
  ) {
    return (
      <div
        data-testid="auto-login-redirect"
        className="min-h-dvh w-full bg-surface flex items-center justify-center text-on-surface"
      >
        <span
          aria-label="Cargando acceso"
          className="w-8 h-8 rounded-full border-2 border-secondary/30 border-t-secondary animate-spin"
        />
      </div>
    );
  }

  return (
    <>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-[80] shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {syncOfflineNotice && (
        <div
          role="status"
          className="bg-secondary-fixed text-on-secondary-fixed px-4 py-2 text-xs md:text-sm flex items-center justify-between gap-2 sticky top-0 z-[79] shadow-sm"
        >
          <span>
            {language === 'it'
              ? 'Sincronizzazione cloud temporaneamente offline: le modifiche sono salvate sul dispositivo.'
              : language === 'en'
                ? 'Cloud sync temporarily offline: your changes are saved safely on this device.'
                : 'Sincronización temporalmente sin conexión: tus cambios están guardados en el dispositivo.'}
          </span>
          <button
            type="button"
            onClick={() => setSyncOfflineNotice(false)}
            className="underline font-semibold shrink-0 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
      <AppShell
        screen={screen}
        language={language}
        avatarUrl={userProfile.avatarUrl}
        guestTrial={guestTrialStatus}
        onOpenRegistration={() => navigateTo('registro')}
        onNavigate={navigateTo}
        onBack={navigateBack}
      >
        {screen === 'onboarding' && (
          <OnboardingScreen
            language={language}
            onChangeLanguage={handleChangeLanguage}
            zones={
              homeZones.length > 0
                ? homeZones.map((z) => z.name)
                : INITIAL_HOME_ZONES.map((z) => z.name)
            }
            savedEmailProfile={savedEmailProfile}
            onDirectEmailLogin={handleDirectEmailLogin}
            onSelectAuth={handleSelectAuthFromOnboarding}
            onEnterGuestMode={handleEnterGuestMode}
            onGoogleSignIn={() => void handleOnboardingGoogleSignIn()}
            googleSigningIn={googleSigningIn}
            authError={authError}
          />
        )}

        {screen === 'registro' && (
          <RegistrationScreen
            key={registrationIsNewAccount ? 'new-registration' : 'edit-registration'}
            language={language}
            provider={authProvider}
            initialProfile={
              registrationIsNewAccount
                ? authProvider === 'google'
                  ? {
                      ...INITIAL_USER_PROFILE,
                      fullName: userProfile.fullName,
                      email: userProfile.email,
                      authProvider: 'google',
                      registered: false,
                    }
                  : INITIAL_USER_PROFILE
                : userProfile
            }
            onChangeProvider={setAuthProvider}
            onBack={() => {
              setRegistrationIsNewAccount(false);
              navigateTo('onboarding');
            }}
            onCompleteRegistration={handleCompleteRegistration}
          />
        )}

        {screen === 'inicio' && (
          <HomeScreen
            language={language}
            userProfile={userProfile}
            garments={garmentsWithComputedUses}
            homeZones={homeZones}
            calendarOutfits={calendarOutfits}
            googleEventsByKey={googleEventsByKey}
            garmentsCount={garments.length}
            spacesCount={homeZones.length}
            savedLooksCount={savedLooks.length}
            onWearProposalToday={handleWearHomeProposalToday}
            onOpenSavedLooks={handleOpenSavedLooks}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'armario' && (
          <WardrobeScreen
            language={language}
            garments={garmentsWithComputedUses}
            homeZones={homeZones}
            onAddHomeZone={handleAddHomeZone}
            onUpdateHomeZone={handleUpdateHomeZone}
            onDeleteHomeZone={handleDeleteHomeZone}
            onMoveGarmentLocation={handleMoveGarmentLocation}
            onUpdateGarment={handleUpdateGarment}
            onDisposeGarment={handleDisposeGarment}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'nuevo-registro' && (
          <ScannerScreen
            language={language}
            homeZones={homeZones}
            guestTrial={guestTrialStatus}
            onOpenRegistration={() => navigateTo('registro')}
            onNavigate={navigateTo}
            onSaveBatch={handleSaveBatchFromScanner}
          />
        )}

        {screen === 'estudio' && (
          <StudioScreen
            language={language}
            garments={garmentsWithComputedUses}
            homeZones={homeZones}
            savedLooks={savedLooks}
            initialViewMode={studioInitialView}
            onSaveLook={handleSaveStudioLook}
            onUpdateSavedLook={handleUpdateSavedLook}
            onDeleteSavedLook={handleDeleteSavedLook}
            onSaveToCalendar={handleAddCalendarEntry}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'probador-ia' && (
          <VirtualTryOnScreen
            language={language}
            vtonPhotos={vtonPhotos}
            selectedPhotoId={selectedVtonPhotoId}
            onSelectPhoto={handleSelectVtonPhoto}
            onUploadPhoto={handleUploadVtonPhoto}
            onDeletePhoto={handleDeleteVtonPhoto}
            savedLooks={savedLooks}
            garments={garmentsWithComputedUses}
            quotaUsed={tryOnQuotaUsed}
            onIncrementQuota={handleIncrementTryOnQuota}
            onSaveToCalendar={handleSaveTryOnCalendar}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'calendario' && (
          <CalendarScreen
            language={language}
            garments={garmentsWithComputedUses}
            savedLooks={savedLooks}
            entries={calendarOutfits}
            calendarAccessToken={calendarAccessToken}
            connectedGoogleProfile={connectedGoogleProfile}
            googleCalendars={googleCalendars}
            googleEventsByKey={googleEventsByKey}
            selectedDate={calendarSelectedDate}
            viewCursor={calendarViewCursor}
            onChangeSelectedDate={setCalendarSelectedDate}
            onChangeViewCursor={setCalendarViewCursor}
            onUpdateGoogleCalendars={setGoogleCalendars}
            onSelectGoogleCalendarId={handleSelectGoogleCalendarId}
            onCacheGoogleEvents={handleCacheGoogleEvents}
            onConnectGoogleCalendar={(opts) =>
              handleConnectGoogleAccount({
                ...opts,
                includeCalendarScopes: true,
                forceConsent: opts?.forceConsent ?? true,
              })
            }
            onTokenExpired={handleGoogleCalendarTokenExpired}
            onDisconnectGoogleCalendar={handleDisconnectGoogleCalendar}
            onAddEntry={handleAddCalendarEntry}
            onUpdateEntry={handleUpdateCalendarEntry}
            onDeleteEntry={handleDeleteCalendarEntry}
            onOpenUsageReview={handleOpenCalendarUsageReview}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'analitica' && (
          <AnalyticsScreen
            language={language}
            userCity={userProfile.city}
            garments={garmentsWithComputedUses}
            homeZones={homeZones}
            savedLooks={savedLooks}
            calendarOutfits={calendarOutfits}
            trips={trips}
            disposedGarments={disposedGarments}
            extraUsedCount={extraUsedCount}
            onAcceptChallenge={handleAcceptAnalyticsChallenge}
            onOpenSavedLooksInStudio={handleOpenSavedLooks}
            onRestoreDisposedGarment={handleRestoreDisposedGarment}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'maleta' && (
          <SuitcaseScreen
            language={language}
            trips={trips}
            activeTripId={activeTripId}
            garments={garmentsWithComputedUses}
            homeZones={homeZones}
            onSelectTrip={handleSelectTrip}
            onAddTrip={handleAddTrip}
            onDeleteTrip={handleDeleteTrip}
            onTogglePackingItem={handleToggleTripPackingItem}
            onAddPackingItem={handleAddTripPackingItem}
            onAddMultiplePackingItems={handleAddMultipleTripPackingItems}
            onRemovePackingItem={handleRemoveTripPackingItem}
            onSaveTripDailyPlan={handleSaveTripDailyPlan}
            onDeleteTripDailyPlan={handleDeleteTripDailyPlan}
            onOpenTripUsageReview={handleOpenTripUsageReview}
            onNavigate={navigateTo}
          />
        )}

        {screen === 'perfil' && (
          <ProfileScreen
            language={language}
            userProfile={userProfile}
            firebaseUserEmail={firebaseUser?.email ?? null}
            firebaseConnected={Boolean(verifiedUid)}
            onGoogleConnect={() => void handleConnectGoogleAccount()}
            onFirebaseSignOut={() => void handleFirebaseSignOut()}
            onResetDatabase={handleResetDatabase}
            onUpdateAvatar={handleUpdateAvatar}
            onChangeLanguage={handleChangeLanguage}
            vtonPhotos={vtonPhotos}
            selectedVtonPhotoId={selectedVtonPhotoId}
            onSelectVtonPhoto={handleSelectVtonPhoto}
            onAddVtonPhoto={() => navigateTo('probador-ia')}
            homeZones={homeZones}
            onAddHomeZone={handleAddHomeZone}
            onRenameHomeZone={handleRenameHomeZone}
            garments={garmentsWithComputedUses}
            onNavigate={(target) => {
              if (target === 'registro') {
                setRegistrationIsNewAccount(false);
              }
              navigateTo(target);
            }}
          />
        )}

        <span className="sr-only" data-testid="saved-looks-count">
          {savedLooks.length}
        </span>
      </AppShell>

      <UsageConfirmationModal
        language={language}
        item={activeUsageReviewItem}
        totalPendingCount={manualUsageReview ? 1 : pendingUsageQueue.length}
        garments={garmentsWithComputedUses}
        onConfirmCalendarLook={handleConfirmCalendarLookUsage}
        onConfirmTripUsage={handleConfirmTripUsage}
        onSnooze={handleSnoozeUsageReview}
      />

      <OfflineIndicator language={language} />
    </>
  );
}
