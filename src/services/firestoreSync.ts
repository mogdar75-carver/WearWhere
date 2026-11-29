import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  query,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  CalendarOutfitEntry,
  CanvasGarment,
  DisposedGarmentRecord,
  Garment,
  HomeZone,
  LanguageCode,
  SavedLook,
  StudioSlot,
  TripPlan,
  UserProfile,
  VtonPhoto,
} from '../types/wardrobe';
import { compressImageForFirestore } from '../utils/imageCompression';
import {
  BLUEPRINT_LIMITS,
  sanitizeCalendarOutfitPayload,
  sanitizeDisposedPayload,
  sanitizeFirestoreId,
  sanitizeGarmentPayload,
  sanitizeHomeZonePayload,
  sanitizeSavedLookPayload,
  sanitizeTripPlanPayload,
  sanitizeUserProfilePayload,
  sanitizeVtonPhotoPayload,
} from '../utils/wardrobeLogic';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface UserWorkspaceStateDoc {
  language: LanguageCode;
  wornTodayIds: string[];
  challengeAccepted: boolean;
  tryOnQuotaUsed: number;
  selectedVtonPhotoId: string;
  activeTripId: string;
  seededV1: boolean;
}

export interface LocalWorkspaceSnapshot {
  language: LanguageCode;
  wornTodayIds: string[];
  challengeAccepted: boolean;
  tryOnQuotaUsed: number;
  selectedVtonPhotoId: string;
  activeTripId: string;
  userProfile: UserProfile;
  garments: Garment[];
  disposedGarments: DisposedGarmentRecord[];
  homeZones: HomeZone[];
  calendarOutfits: CalendarOutfitEntry[];
  trips: TripPlan[];
  savedLooks: SavedLook[];
  vtonPhotos: VtonPhoto[];
}

export interface WorkspaceSnapshotHandlers {
  onUserState: (state: UserWorkspaceStateDoc) => void;
  onProfile: (profile: UserProfile) => void;
  onGarments: (garments: Garment[]) => void;
  onDisposedGarments: (records: DisposedGarmentRecord[]) => void;
  onHomeZones: (zones: HomeZone[]) => void;
  onCalendarOutfits: (entries: CalendarOutfitEntry[]) => void;
  onTrips: (trips: TripPlan[]) => void;
  onSavedLooks: (looks: SavedLook[]) => void;
  onVtonPhotos: (photos: VtonPhoto[]) => void;
  onError?: (err: Error) => void;
}

function clampWornTodayIds(ids: string[]): string[] {
  return ids
    .slice(0, BLUEPRINT_LIMITS.wornTodayMax)
    .map((id) => sanitizeFirestoreId(id, 'outfit'))
    .filter(Boolean);
}

function buildUserStateFields(
  uid: string,
  state: UserWorkspaceStateDoc
) {
  return {
    uid: sanitizeFirestoreId(uid, 'user'),
    language:
      state.language === 'en' || state.language === 'it' ? state.language : ('es' as LanguageCode),
    wornTodayIds: clampWornTodayIds(state.wornTodayIds),
    challengeAccepted: Boolean(state.challengeAccepted),
    tryOnQuotaUsed: Math.max(0, Math.min(100, Math.round(state.tryOnQuotaUsed || 0))),
    selectedVtonPhotoId: sanitizeFirestoreId(state.selectedVtonPhotoId || 'vton-1', 'vton'),
    activeTripId: sanitizeFirestoreId(state.activeTripId || 'trip-paris', 'trip'),
    seededV1: Boolean(state.seededV1),
  };
}

export async function ensureUserSeededInFirestore(
  uid: string,
  snapshot: LocalWorkspaceSnapshot
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const userDocPath = `users/${safeUid}`;
  const userRef = doc(db, 'users', safeUid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  if (existingSnap.exists() && existingSnap.data()?.seededV1 === true) {
    return;
  }

  // Compress any user-uploaded/camera images cleanly before initial migration
  const compressedAvatar = snapshot.userProfile.avatarUrl
    ? await compressImageForFirestore(snapshot.userProfile.avatarUrl, 400, 0.72)
    : '';

  const compressedGarments = await Promise.all(
    snapshot.garments.map(async (g) => ({
      ...g,
      image: g.image ? await compressImageForFirestore(g.image, 560, 0.72) : '',
    }))
  );

  const compressedDisposed = await Promise.all(
    snapshot.disposedGarments.map(async (r) => ({
      ...r,
      image: r.image ? await compressImageForFirestore(r.image, 480, 0.7) : '',
    }))
  );

  const compressedCalendar = await Promise.all(
    snapshot.calendarOutfits.map(async (c) => ({
      ...c,
      image: c.image ? await compressImageForFirestore(c.image, 480, 0.7) : '',
    }))
  );

  const compressedVton = await Promise.all(
    snapshot.vtonPhotos.map(async (v) => ({
      ...v,
      image: v.image ? await compressImageForFirestore(v.image, 560, 0.72) : '',
    }))
  );

  // 1. Write parent user state doc + private profile first so hasValidParentUser succeeds for all subcollections
  const rootBatch = writeBatch(db);
  const statePayload = buildUserStateFields(safeUid, {
    language: snapshot.language,
    wornTodayIds: snapshot.wornTodayIds,
    challengeAccepted: snapshot.challengeAccepted,
    tryOnQuotaUsed: snapshot.tryOnQuotaUsed,
    selectedVtonPhotoId: snapshot.selectedVtonPhotoId,
    activeTripId: snapshot.activeTripId,
    seededV1: true,
  });

  if (!existingSnap.exists()) {
    rootBatch.set(userRef, {
      ...statePayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    rootBatch.update(userRef, {
      language: statePayload.language,
      wornTodayIds: statePayload.wornTodayIds,
      challengeAccepted: statePayload.challengeAccepted,
      tryOnQuotaUsed: statePayload.tryOnQuotaUsed,
      selectedVtonPhotoId: statePayload.selectedVtonPhotoId,
      activeTripId: statePayload.activeTripId,
      seededV1: true,
      updatedAt: serverTimestamp(),
    });
  }

  const profileRef = doc(db, 'users', safeUid, 'private', 'profile');
  const profilePayload = sanitizeUserProfilePayload(
    { ...snapshot.userProfile, avatarUrl: compressedAvatar },
    safeUid
  );
  let profileExists = false;
  try {
    const pSnap = await getDoc(profileRef);
    profileExists = pSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${userDocPath}/private/profile`);
  }

  if (!profileExists) {
    rootBatch.set(profileRef, {
      ...profilePayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await rootBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userDocPath);
  }

  // 2. Chunk all subcollection seed writes (<= 350 ops per batch)
  const pendingWrites: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

  for (const g of compressedGarments) {
    const payload = sanitizeGarmentPayload(g, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'garments', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const r of compressedDisposed) {
    const payload = sanitizeDisposedPayload(r, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'disposedGarments', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const z of snapshot.homeZones) {
    const payload = sanitizeHomeZonePayload(z, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'homeZones', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const c of compressedCalendar) {
    const payload = sanitizeCalendarOutfitPayload(c, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'calendarOutfits', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const t of snapshot.trips) {
    const payload = sanitizeTripPlanPayload(t, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'trips', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const l of snapshot.savedLooks) {
    const compressedItems = Array.isArray(l.items)
      ? await Promise.all(
          l.items.slice(0, 10).map(async (item) => ({
            ...item,
            image: item.image ? await compressImageForFirestore(item.image, 480, 0.7) : '',
          }))
        )
      : [];
    const payload = sanitizeSavedLookPayload({ ...l, items: compressedItems }, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'savedLooks', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  for (const v of compressedVton) {
    const payload = sanitizeVtonPhotoPayload(v, safeUid);
    pendingWrites.push({
      ref: doc(db, 'users', safeUid, 'vtonPhotos', payload.id),
      data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
    });
  }

  const CHUNK_SIZE = 350;
  for (let i = 0; i < pendingWrites.length; i += CHUNK_SIZE) {
    const chunk = pendingWrites.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${userDocPath}/seed-batch`);
    }
  }
}

export function subscribeToUserWorkspace(
  uid: string,
  handlers: WorkspaceSnapshotHandlers
): () => void {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const unsubscribes: Unsubscribe[] = [];

  const forwardErr = (error: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(error, op, path);
    } catch (wrapped) {
      if (handlers.onError && wrapped instanceof Error) {
        handlers.onError(wrapped);
      }
    }
  };

  // 1. User state doc
  const userPath = `users/${safeUid}`;
  unsubscribes.push(
    onSnapshot(
      doc(db, 'users', safeUid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        handlers.onUserState({
          language: d.language === 'en' || d.language === 'it' ? d.language : 'es',
          wornTodayIds: Array.isArray(d.wornTodayIds) ? (d.wornTodayIds as string[]) : [],
          challengeAccepted: Boolean(d.challengeAccepted),
          tryOnQuotaUsed: typeof d.tryOnQuotaUsed === 'number' ? d.tryOnQuotaUsed : 4,
          selectedVtonPhotoId: typeof d.selectedVtonPhotoId === 'string' ? d.selectedVtonPhotoId : 'vton-1',
          activeTripId: typeof d.activeTripId === 'string' ? d.activeTripId : 'trip-paris',
          seededV1: Boolean(d.seededV1),
        });
      },
      (err) => forwardErr(err, OperationType.GET, userPath)
    )
  );

  // 2. Private profile
  const profilePath = `${userPath}/private/profile`;
  unsubscribes.push(
    onSnapshot(
      doc(db, 'users', safeUid, 'private', 'profile'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        handlers.onProfile({
          fullName: typeof d.fullName === 'string' ? d.fullName : '',
          email: typeof d.email === 'string' ? d.email : '',
          city: typeof d.city === 'string' ? d.city : '',
          stylePreference: typeof d.stylePreference === 'string' ? d.stylePreference : 'Minimalista',
          sizePreference: typeof d.sizePreference === 'string' ? d.sizePreference : 'M',
          authProvider:
            d.authProvider === 'apple' || d.authProvider === 'email' ? d.authProvider : 'google',
          registered: Boolean(d.registered),
          avatarUrl: typeof d.avatarUrl === 'string' ? d.avatarUrl : '',
        });
      },
      (err) => forwardErr(err, OperationType.GET, profilePath)
    )
  );

  const getTimestampMs = (value: unknown): number => {
    if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
      return (value as { toMillis: () => number }).toMillis();
    }
    return 0;
  };

  // 3. Garments
  const garmentsPath = `${userPath}/garments`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'garments'), where('uid', '==', safeUid)),
      (snap) => {
        const items: Garment[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              name: String(d.name ?? ''),
              brand: String(d.brand ?? ''),
              fabric: String(d.fabric ?? ''),
              category: d.category as Garment['category'],
              location: String(d.location ?? 'Armario Principal'),
              subLocation: typeof d.subLocation === 'string' && d.subLocation ? d.subLocation : undefined,
              color: d.color as Garment['color'],
              season: d.season as Garment['season'],
              price: Number(d.price ?? 0),
              uses: Number(d.uses ?? 0),
              image: String(d.image ?? ''),
              alt: String(d.alt ?? d.name ?? ''),
            };
          });
        handlers.onGarments(items);
      },
      (err) => forwardErr(err, OperationType.LIST, garmentsPath)
    )
  );

  // 4. Disposed garments
  const disposedPath = `${userPath}/disposedGarments`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'disposedGarments'), where('uid', '==', safeUid)),
      (snap) => {
        const items: DisposedGarmentRecord[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              garmentId: String(d.garmentId ?? ''),
              name: String(d.name ?? ''),
              brand: String(d.brand ?? ''),
              category: d.category as DisposedGarmentRecord['category'],
              image: String(d.image ?? ''),
              alt: String(d.alt ?? d.name ?? ''),
              spentAmount: Number(d.spentAmount ?? 0),
              recoveredAmount: Number(d.recoveredAmount ?? 0),
              outcome: d.outcome as DisposedGarmentRecord['outcome'],
              date: String(d.date ?? ''),
            };
          });
        handlers.onDisposedGarments(items);
      },
      (err) => forwardErr(err, OperationType.LIST, disposedPath)
    )
  );

  // 5. Home zones
  const zonesPath = `${userPath}/homeZones`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'homeZones'), where('uid', '==', safeUid)),
      (snap) => {
        const items: HomeZone[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(a.data().createdAt) - getTimestampMs(b.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              name: String(d.name ?? ''),
              roomLabel: typeof d.roomLabel === 'string' && d.roomLabel ? d.roomLabel : undefined,
              kind: d.kind as HomeZone['kind'],
              isDefault: Boolean(d.isDefault),
              isVirtual: Boolean(d.isVirtual),
            };
          });
        handlers.onHomeZones(items);
      },
      (err) => forwardErr(err, OperationType.LIST, zonesPath)
    )
  );

  // 6. Calendar outfits
  const calendarPath = `${userPath}/calendarOutfits`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'calendarOutfits'), where('uid', '==', safeUid)),
      (snap) => {
        const items: CalendarOutfitEntry[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              date: String(d.date ?? ''),
              title: String(d.title ?? ''),
              occasion: String(d.occasion ?? 'Casual'),
              notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
              image: typeof d.image === 'string' && d.image ? d.image : undefined,
              garmentNames: Array.isArray(d.garmentNames) ? (d.garmentNames as string[]) : [],
              garmentIds: Array.isArray(d.garmentIds) ? (d.garmentIds as string[]) : undefined,
              usageStatus:
                d.usageStatus === 'confirmed' || d.usageStatus === 'declined'
                  ? d.usageStatus
                  : 'pending',
              source: (d.source as CalendarOutfitEntry['source']) ?? 'custom',
              googleEventId: typeof d.googleEventId === 'string' && d.googleEventId ? d.googleEventId : undefined,
              googleCalendarId:
                typeof d.googleCalendarId === 'string' && d.googleCalendarId
                  ? d.googleCalendarId
                  : undefined,
            };
          });
        handlers.onCalendarOutfits(items);
      },
      (err) => forwardErr(err, OperationType.LIST, calendarPath)
    )
  );

  // 7. Trips
  const tripsPath = `${userPath}/trips`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'trips'), where('uid', '==', safeUid)),
      (snap) => {
        const items: TripPlan[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              destination: String(d.destination ?? ''),
              startDate: String(d.startDate ?? ''),
              endDate: String(d.endDate ?? ''),
              weatherNote: String(d.weatherNote ?? ''),
              daysCount: Number(d.daysCount ?? 1),
              alertMessage: typeof d.alertMessage === 'string' && d.alertMessage ? d.alertMessage : undefined,
              dailyPlans: Array.isArray(d.dailyPlans) ? (d.dailyPlans as TripPlan['dailyPlans']) : [],
              items: Array.isArray(d.items)
                ? (d.items as Array<Record<string, unknown>>).map((item) => ({
                    id: String(item.id ?? ''),
                    name: String(item.name ?? ''),
                    locationLabel: String(item.locationLabel ?? ''),
                    garmentId: typeof item.garmentId === 'string' && item.garmentId ? item.garmentId : undefined,
                    packed: Boolean(item.packed),
                    wornCount:
                      typeof item.wornCount === 'number' && Number.isFinite(item.wornCount) && item.wornCount >= 0
                        ? Math.round(item.wornCount)
                        : 0,
                  }))
                : [],
              usageReviewStatus:
                d.usageReviewStatus === 'confirmed' || d.usageReviewStatus === 'dismissed'
                  ? d.usageReviewStatus
                  : 'pending',
            };
          });
        handlers.onTrips(items);
      },
      (err) => forwardErr(err, OperationType.LIST, tripsPath)
    )
  );

  // 8. Saved looks
  const looksPath = `${userPath}/savedLooks`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'savedLooks'), where('uid', '==', safeUid)),
      (snap) => {
        const items: SavedLook[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            const rawItems: CanvasGarment[] = Array.isArray(d.items)
              ? (d.items as Array<Record<string, unknown>>).map((item, idx) => {
                  const rawSlot = String(item.slot ?? 'top');
                  const slot: StudioSlot =
                    rawSlot === 'coat' ||
                    rawSlot === 'bottom' ||
                    rawSlot === 'shoes' ||
                    rawSlot === 'accessory'
                      ? rawSlot
                      : 'top';
                  const colorTone: CanvasGarment['colorTone'] =
                    item.colorTone === 'warm' || item.colorTone === 'cool'
                      ? item.colorTone
                      : 'neutral';
                  return {
                    id: String(item.id ?? `canvas-${idx}`),
                    slot,
                    name: String(item.name ?? ''),
                    badge: String(item.badge ?? ''),
                    colorTone,
                    image: String(item.image ?? ''),
                    alt: String(item.alt ?? item.name ?? ''),
                  };
                })
              : [];
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              title: String(d.title ?? ''),
              occasion: String(d.occasion ?? 'Casual'),
              harmonyScore: Number(d.harmonyScore ?? 90),
              savedAt: String(d.savedAt ?? ''),
              items: rawItems,
            };
          });
        handlers.onSavedLooks(items);
      },
      (err) => forwardErr(err, OperationType.LIST, looksPath)
    )
  );

  // 9. VTON Photos
  const vtonPath = `${userPath}/vtonPhotos`;
  unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', safeUid, 'vtonPhotos'), where('uid', '==', safeUid)),
      (snap) => {
        const items: VtonPhoto[] = snap.docs
          .slice()
          .sort((a, b) => getTimestampMs(a.data().createdAt) - getTimestampMs(b.data().createdAt))
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: typeof d.id === 'string' ? d.id : docSnap.id,
              label: String(d.label ?? ''),
              image: String(d.image ?? ''),
              alt: String(d.alt ?? ''),
            };
          });
        handlers.onVtonPhotos(items);
      },
      (err) => forwardErr(err, OperationType.LIST, vtonPath)
    )
  );

  return () => {
    for (const unsub of unsubscribes) {
      unsub();
    }
  };
}

// --- CRUD Mutations ---

export async function saveUserStateFields(
  uid: string,
  fields: Partial<Omit<UserWorkspaceStateDoc, 'seededV1'>>
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}`;
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (fields.language !== undefined) {
    patch.language = fields.language === 'en' || fields.language === 'it' ? fields.language : 'es';
  }
  if (fields.wornTodayIds !== undefined) {
    patch.wornTodayIds = clampWornTodayIds(fields.wornTodayIds);
  }
  if (fields.challengeAccepted !== undefined) {
    patch.challengeAccepted = Boolean(fields.challengeAccepted);
  }
  if (fields.tryOnQuotaUsed !== undefined) {
    patch.tryOnQuotaUsed = Math.max(0, Math.min(100, Math.round(fields.tryOnQuotaUsed)));
  }
  if (fields.selectedVtonPhotoId !== undefined) {
    patch.selectedVtonPhotoId = sanitizeFirestoreId(fields.selectedVtonPhotoId, 'vton');
  }
  if (fields.activeTripId !== undefined) {
    patch.activeTripId = sanitizeFirestoreId(fields.activeTripId, 'trip');
  }

  try {
    await updateDoc(doc(db, 'users', safeUid), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePrivateProfile(
  uid: string,
  profile: UserProfile
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/private/profile`;
  const ref = doc(db, 'users', safeUid, 'private', 'profile');

  const compressedAvatar = profile.avatarUrl
    ? await compressImageForFirestore(profile.avatarUrl, 400, 0.72)
    : '';

  const payload = sanitizeUserProfilePayload(
    { ...profile, avatarUrl: compressedAvatar },
    safeUid
  );

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName: payload.fullName,
        email: payload.email,
        city: payload.city,
        stylePreference: payload.stylePreference,
        sizePreference: payload.sizePreference,
        authProvider: payload.authProvider,
        registered: payload.registered,
        avatarUrl: payload.avatarUrl,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertGarment(uid: string, garment: Garment): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedImage = garment.image
    ? await compressImageForFirestore(garment.image, 560, 0.72)
    : '';
  const payload = sanitizeGarmentPayload({ ...garment, image: compressedImage }, safeUid);
  const path = `users/${safeUid}/garments/${payload.id}`;

  try {
    await setDoc(doc(db, 'users', safeUid, 'garments', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertGarmentsBatch(uid: string, garments: Garment[]): Promise<void> {
  if (garments.length === 0) return;
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const batch = writeBatch(db);

  for (const g of garments) {
    const compressedImage = g.image ? await compressImageForFirestore(g.image, 560, 0.72) : '';
    const payload = sanitizeGarmentPayload({ ...g, image: compressedImage }, safeUid);
    batch.set(doc(db, 'users', safeUid, 'garments', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/garments`);
  }
}

export async function updateGarmentFields(
  uid: string,
  garment: Garment,
  linkedTripsToUpdate: TripPlan[] = []
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedImage = garment.image
    ? await compressImageForFirestore(garment.image, 560, 0.72)
    : '';
  const payload = sanitizeGarmentPayload({ ...garment, image: compressedImage }, safeUid);
  const path = `users/${safeUid}/garments/${payload.id}`;

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', safeUid, 'garments', payload.id), {
    name: payload.name,
    brand: payload.brand,
    fabric: payload.fabric,
    category: payload.category,
    location: payload.location,
    subLocation: payload.subLocation,
    color: payload.color,
    season: payload.season,
    price: payload.price,
    uses: payload.uses,
    image: payload.image,
    alt: payload.alt,
    updatedAt: serverTimestamp(),
  });

  for (const trip of linkedTripsToUpdate) {
    const sanitizedTrip = sanitizeTripPlanPayload(trip, safeUid);
    batch.update(doc(db, 'users', safeUid, 'trips', sanitizedTrip.id), {
      items: sanitizedTrip.items,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveGarmentLocationInFirestore(
  uid: string,
  garmentId: string,
  newLocation: string,
  options?: { clearSubLocation?: boolean; subLocation?: string }
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(garmentId, 'garment');
  const path = `users/${safeUid}/garments/${safeId}`;
  const updatePayload: Record<string, unknown> = {
    location: newLocation.trim().slice(0, BLUEPRINT_LIMITS.locationMax) || 'Armario Principal',
    updatedAt: serverTimestamp(),
  };
  if (options?.clearSubLocation) {
    updatePayload.subLocation = '';
  } else if (typeof options?.subLocation === 'string') {
    updatePayload.subLocation = options.subLocation
      .trim()
      .slice(0, BLUEPRINT_LIMITS.subLocationMax);
  }
  try {
    await updateDoc(doc(db, 'users', safeUid, 'garments', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function disposeGarmentInFirestore(
  uid: string,
  garmentId: string,
  record: DisposedGarmentRecord
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeGarmentId = sanitizeFirestoreId(garmentId, 'garment');
  const compressedImage = record.image
    ? await compressImageForFirestore(record.image, 480, 0.7)
    : '';
  const payload = sanitizeDisposedPayload({ ...record, image: compressedImage }, safeUid);

  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', safeUid, 'garments', safeGarmentId));
  batch.set(doc(db, 'users', safeUid, 'disposedGarments', payload.id), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/disposedGarments/${payload.id}`);
  }
}

export async function restoreDisposedGarmentInFirestore(
  uid: string,
  recordId: string,
  restoredGarment: Garment
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeRecordId = sanitizeFirestoreId(recordId, 'disp');
  const compressedImage = restoredGarment.image
    ? await compressImageForFirestore(restoredGarment.image, 560, 0.72)
    : '';
  const payload = sanitizeGarmentPayload({ ...restoredGarment, image: compressedImage }, safeUid);

  const batch = writeBatch(db);
  batch.delete(doc(db, 'users', safeUid, 'disposedGarments', safeRecordId));
  batch.set(doc(db, 'users', safeUid, 'garments', payload.id), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/garments/${payload.id}`);
  }
}

export async function upsertHomeZone(uid: string, zone: HomeZone): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const payload = sanitizeHomeZonePayload(zone, safeUid);
  const path = `users/${safeUid}/homeZones/${payload.id}`;

  try {
    await setDoc(doc(db, 'users', safeUid, 'homeZones', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHomeZoneAndLinkedDocs(
  uid: string,
  zone: HomeZone,
  linkedGarments: Garment[],
  linkedTrips: TripPlan[]
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const payload = sanitizeHomeZonePayload(zone, safeUid);
  const batch = writeBatch(db);

  batch.update(doc(db, 'users', safeUid, 'homeZones', payload.id), {
    name: payload.name,
    roomLabel: payload.roomLabel,
    kind: payload.kind,
    isDefault: payload.isDefault,
    isVirtual: payload.isVirtual,
    updatedAt: serverTimestamp(),
  });

  for (const g of linkedGarments) {
    const safeGarmentId = sanitizeFirestoreId(g.id, 'garment');
    batch.update(doc(db, 'users', safeUid, 'garments', safeGarmentId), {
      location: payload.name,
      updatedAt: serverTimestamp(),
    });
  }

  for (const trip of linkedTrips) {
    const sanitizedTrip = sanitizeTripPlanPayload(trip, safeUid);
    batch.update(doc(db, 'users', safeUid, 'trips', sanitizedTrip.id), {
      items: sanitizedTrip.items,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/homeZones/${payload.id}`);
  }
}

export async function deleteHomeZoneAndReassign(
  uid: string,
  zoneId: string,
  fallbackLocationName: string,
  reassignedGarments: Garment[]
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeZoneId = sanitizeFirestoreId(zoneId, 'zone');
  const safeFallback =
    fallbackLocationName.trim().slice(0, BLUEPRINT_LIMITS.locationMax) || 'Armario Principal';
  const batch = writeBatch(db);

  batch.delete(doc(db, 'users', safeUid, 'homeZones', safeZoneId));

  for (const g of reassignedGarments) {
    const safeGarmentId = sanitizeFirestoreId(g.id, 'garment');
    batch.update(doc(db, 'users', safeUid, 'garments', safeGarmentId), {
      location: safeFallback,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/homeZones/${safeZoneId}`);
  }
}

export async function upsertCalendarOutfit(
  uid: string,
  entry: CalendarOutfitEntry
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedImage = entry.image
    ? await compressImageForFirestore(entry.image, 480, 0.7)
    : '';
  const payload = sanitizeCalendarOutfitPayload({ ...entry, image: compressedImage }, safeUid);
  const path = `users/${safeUid}/calendarOutfits/${payload.id}`;

  try {
    await setDoc(doc(db, 'users', safeUid, 'calendarOutfits', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCalendarOutfitFields(
  uid: string,
  entry: CalendarOutfitEntry
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedImage = entry.image
    ? await compressImageForFirestore(entry.image, 480, 0.7)
    : '';
  const payload = sanitizeCalendarOutfitPayload({ ...entry, image: compressedImage }, safeUid);
  const path = `users/${safeUid}/calendarOutfits/${payload.id}`;

  try {
    await updateDoc(doc(db, 'users', safeUid, 'calendarOutfits', payload.id), {
      date: payload.date,
      title: payload.title,
      occasion: payload.occasion,
      notes: payload.notes,
      image: payload.image,
      garmentNames: payload.garmentNames,
      garmentIds: payload.garmentIds,
      usageStatus: payload.usageStatus,
      googleEventId: payload.googleEventId,
      googleCalendarId: payload.googleCalendarId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCalendarOutfitUsageStatus(
  uid: string,
  entryId: string,
  usageStatus: 'pending' | 'confirmed' | 'declined'
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(entryId, 'cal');
  const path = `users/${safeUid}/calendarOutfits/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', safeUid, 'calendarOutfits', safeId), {
      usageStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCalendarOutfitDoc(
  uid: string,
  entryId: string
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(entryId, 'cal');
  const path = `users/${safeUid}/calendarOutfits/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'calendarOutfits', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertTripPlan(uid: string, trip: TripPlan): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const payload = sanitizeTripPlanPayload(trip, safeUid);
  const path = `users/${safeUid}/trips/${payload.id}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'trips', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTripPlanFields(
  uid: string,
  trip: TripPlan,
  mode: 'items' | 'dailyPlans' | 'usageReview' | 'all' = 'all'
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const payload = sanitizeTripPlanPayload(trip, safeUid);
  const path = `users/${safeUid}/trips/${payload.id}`;

  const patch: Record<string, unknown> =
    mode === 'items'
      ? { items: payload.items, updatedAt: serverTimestamp() }
      : mode === 'dailyPlans'
        ? { dailyPlans: payload.dailyPlans, updatedAt: serverTimestamp() }
        : mode === 'usageReview'
          ? {
              items: payload.items,
              usageReviewStatus: payload.usageReviewStatus,
              updatedAt: serverTimestamp(),
            }
          : {
              destination: payload.destination,
              startDate: payload.startDate,
              endDate: payload.endDate,
              weatherNote: payload.weatherNote,
              daysCount: payload.daysCount,
              alertMessage: payload.alertMessage,
              dailyPlans: payload.dailyPlans,
              items: payload.items,
              usageReviewStatus: payload.usageReviewStatus,
              updatedAt: serverTimestamp(),
            };

  try {
    await updateDoc(doc(db, 'users', safeUid, 'trips', payload.id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncComputedGarmentUsesBatch(
  uid: string,
  updates: Array<{ id: string; uses: number }>
): Promise<void> {
  if (updates.length === 0) return;
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const batch = writeBatch(db);
  for (const item of updates) {
    const safeId = sanitizeFirestoreId(item.id, 'garment');
    const safeUses =
      Number.isFinite(item.uses) && item.uses >= 0
        ? Math.min(100000, Math.round(item.uses))
        : 0;
    batch.update(doc(db, 'users', safeUid, 'garments', safeId), {
      uses: safeUses,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}/garments`);
  }
}

export async function deleteTripPlanDoc(uid: string, tripId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(tripId, 'trip');
  const path = `users/${safeUid}/trips/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'trips', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSavedLookDoc(uid: string, look: SavedLook): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedItems = Array.isArray(look.items)
    ? await Promise.all(
        look.items.slice(0, 10).map(async (item) => ({
          ...item,
          image: item.image ? await compressImageForFirestore(item.image, 480, 0.7) : '',
        }))
      )
    : [];
  const payload = sanitizeSavedLookPayload({ ...look, items: compressedItems }, safeUid);
  const path = `users/${safeUid}/savedLooks/${payload.id}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'savedLooks', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSavedLookDoc(uid: string, look: SavedLook): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedItems = Array.isArray(look.items)
    ? await Promise.all(
        look.items.slice(0, 10).map(async (item) => ({
          ...item,
          image: item.image ? await compressImageForFirestore(item.image, 480, 0.7) : '',
        }))
      )
    : [];
  const payload = sanitizeSavedLookPayload({ ...look, items: compressedItems }, safeUid);
  const path = `users/${safeUid}/savedLooks/${payload.id}`;
  try {
    await updateDoc(doc(db, 'users', safeUid, 'savedLooks', payload.id), {
      title: payload.title,
      occasion: payload.occasion,
      harmonyScore: payload.harmonyScore,
      savedAt: payload.savedAt,
      items: payload.items,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSavedLookDoc(uid: string, lookId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(lookId, 'look');
  const path = `users/${safeUid}/savedLooks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'savedLooks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createVtonPhotoDoc(uid: string, photo: VtonPhoto): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const compressedImage = photo.image
    ? await compressImageForFirestore(photo.image, 560, 0.72)
    : '';
  const payload = sanitizeVtonPhotoPayload({ ...photo, image: compressedImage }, safeUid);
  const path = `users/${safeUid}/vtonPhotos/${payload.id}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'vtonPhotos', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVtonPhotoDoc(uid: string, photoId: string): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeId = sanitizeFirestoreId(photoId, 'vton');
  const path = `users/${safeUid}/vtonPhotos/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'vtonPhotos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

