import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import type { GarmentCategory, GarmentColor, GarmentSeason } from '../types/wardrobe';

export type GarmentOperationalStatus = 'available' | 'laundry' | 'dry_clean' | 'stored';

export interface PaginatedGarmentDocument {
  id: string;
  userId: string;
  name: string;
  brand: string;
  fabric: string;
  category: GarmentCategory;
  status: GarmentOperationalStatus;
  location: string;
  subLocation?: string;
  color: GarmentColor;
  season: GarmentSeason;
  price: number;
  uses: number;
  image: string;
  alt: string;
  createdAt: Timestamp | string | number | null;
  updatedAt?: Timestamp | string | number | null;
}

export interface UsePaginatedGarmentsResult {
  garments: PaginatedGarmentDocument[];
  loading: boolean;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refresh: () => Promise<void>;
  error: string | null;
}

interface CacheEntry {
  garments: PaginatedGarmentDocument[];
  hasMore: boolean;
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  cachedAt: number;
}

interface SerializedSessionCacheEntry {
  garments: PaginatedGarmentDocument[];
  hasMore: boolean;
  cachedAt: number;
}

const SESSION_CACHE_PREFIX = 'wearwhere_paginated_garments_v1:';
const CACHE_TTL_MS = 5 * 60 * 1000;

// In-memory cache preserves live Firestore QueryDocumentSnapshot cursors across tab switches
const memoryCache = new Map<string, CacheEntry>();

function buildCacheKey(userId: string, pageSize: number): string {
  return `${userId.trim()}::${pageSize}`;
}

function readSessionCache(cacheKey: string): SerializedSessionCacheEntry | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SerializedSessionCacheEntry>;
    if (
      !Array.isArray(parsed.garments) ||
      typeof parsed.hasMore !== 'boolean' ||
      typeof parsed.cachedAt !== 'number'
    ) {
      return null;
    }
    if (Date.now() - parsed.cachedAt > CACHE_TTL_MS) {
      window.sessionStorage.removeItem(`${SESSION_CACHE_PREFIX}${cacheKey}`);
      return null;
    }
    return {
      garments: parsed.garments as PaginatedGarmentDocument[],
      hasMore: parsed.hasMore,
      cachedAt: parsed.cachedAt,
    };
  } catch {
    return null;
  }
}

function writeSessionCache(cacheKey: string, garments: PaginatedGarmentDocument[], hasMore: boolean): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const payload: SerializedSessionCacheEntry = {
      garments,
      hasMore,
      cachedAt: Date.now(),
    };
    window.sessionStorage.setItem(`${SESSION_CACHE_PREFIX}${cacheKey}`, JSON.stringify(payload));
  } catch {
    // Ignore sessionStorage quota limits
  }
}

function clearCachesForKey(cacheKey: string): void {
  memoryCache.delete(cacheKey);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(`${SESSION_CACHE_PREFIX}${cacheKey}`);
    } catch {
      // Ignore storage access errors
    }
  }
}

export function clearPaginatedGarmentsCache(userId?: string): void {
  if (!userId) {
    memoryCache.clear();
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const keysToDelete: string[] = [];
        for (let i = 0; i < window.sessionStorage.length; i += 1) {
          const key = window.sessionStorage.key(i);
          if (key && key.startsWith(SESSION_CACHE_PREFIX)) {
            keysToDelete.push(key);
          }
        }
        keysToDelete.forEach((k) => window.sessionStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }
    return;
  }

  const prefix = `${userId.trim()}::`;
  for (const key of Array.from(memoryCache.keys())) {
    if (key.startsWith(prefix)) {
      clearCachesForKey(key);
    }
  }
}

function normalizeStatus(raw: unknown): GarmentOperationalStatus {
  if (raw === 'laundry' || raw === 'dry_clean' || raw === 'stored') {
    return raw;
  }
  return 'available';
}

function mapSnapshotDocToGarment(
  snap: QueryDocumentSnapshot<DocumentData>
): PaginatedGarmentDocument {
  const data = snap.data();
  const createdRaw = data.createdAt;
  const normalizedCreatedAt: Timestamp | string | number | null =
    createdRaw && typeof createdRaw === 'object' && 'toMillis' in createdRaw
      ? (createdRaw as Timestamp)
      : typeof createdRaw === 'string' || typeof createdRaw === 'number'
        ? createdRaw
        : null;

  return {
    id: snap.id,
    userId: typeof data.userId === 'string' ? data.userId : '',
    name: typeof data.name === 'string' ? data.name : '',
    brand: typeof data.brand === 'string' ? data.brand : '',
    fabric: typeof data.fabric === 'string' ? data.fabric : '',
    category: (typeof data.category === 'string' ? data.category : 'Tops') as GarmentCategory,
    status: normalizeStatus(data.status),
    location: typeof data.location === 'string' ? data.location : '',
    subLocation: typeof data.subLocation === 'string' ? data.subLocation : undefined,
    color: (typeof data.color === 'string' ? data.color : 'Negro') as GarmentColor,
    season: (typeof data.season === 'string' ? data.season : 'Todo el año') as GarmentSeason,
    price: typeof data.price === 'number' && Number.isFinite(data.price) ? data.price : 0,
    uses: typeof data.uses === 'number' && Number.isFinite(data.uses) ? data.uses : 0,
    image: typeof data.image === 'string' ? data.image : '',
    alt: typeof data.alt === 'string' ? data.alt : '',
    createdAt: normalizedCreatedAt,
    updatedAt:
      data.updatedAt && typeof data.updatedAt === 'object' && 'toMillis' in data.updatedAt
        ? (data.updatedAt as Timestamp)
        : null,
  };
}

function mergeUniqueGarments(
  existing: PaginatedGarmentDocument[],
  incoming: PaginatedGarmentDocument[]
): PaginatedGarmentDocument[] {
  const seen = new Set(existing.map((g) => g.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

/**
 * Cursor-based Firestore pagination hook for user garments.
 * Uses query(collection(db, 'garments'), where('userId', '==', userId), orderBy('createdAt', 'desc'), limit(pageSize), startAfter(lastDoc))
 * with in-memory + sessionStorage caching to avoid redundant Firestore reads when switching tabs.
 */
export function usePaginatedGarments(
  userId: string,
  pageSize: number = 20
): UsePaginatedGarmentsResult {
  const safeUserId = userId.trim();
  const safePageSize = Math.max(1, Math.min(100, Math.round(pageSize)));
  const cacheKey = buildCacheKey(safeUserId, safePageSize);

  const [garments, setGarments] = useState<PaginatedGarmentDocument[]>(() => {
    if (!safeUserId) return [];
    const mem = memoryCache.get(cacheKey);
    if (mem && Date.now() - mem.cachedAt <= CACHE_TTL_MS) {
      return mem.garments;
    }
    const sess = readSessionCache(cacheKey);
    return sess ? sess.garments : [];
  });

  const [hasMore, setHasMore] = useState<boolean>(() => {
    if (!safeUserId) return false;
    const mem = memoryCache.get(cacheKey);
    if (mem && Date.now() - mem.cachedAt <= CACHE_TTL_MS) {
      return mem.hasMore;
    }
    const sess = readSessionCache(cacheKey);
    return sess ? sess.hasMore : true;
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const lastDocRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(
    memoryCache.get(cacheKey)?.lastDoc ?? null
  );
  const inFlightRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (mode: 'initial' | 'next' | 'refresh'): Promise<void> => {
      if (!safeUserId) {
        setGarments([]);
        setHasMore(false);
        setError(null);
        lastDocRef.current = null;
        return;
      }

      if (inFlightRef.current) return;

      if (mode === 'initial') {
        const mem = memoryCache.get(cacheKey);
        if (mem && Date.now() - mem.cachedAt <= CACHE_TTL_MS) {
          setGarments(mem.garments);
          setHasMore(mem.hasMore);
          lastDocRef.current = mem.lastDoc;
          setError(null);
          return;
        }
        const sess = readSessionCache(cacheKey);
        if (sess) {
          setGarments(sess.garments);
          setHasMore(sess.hasMore);
          lastDocRef.current = null;
          setError(null);
          return;
        }
      }

      if (mode === 'next' && !hasMore) {
        return;
      }

      inFlightRef.current = true;
      setLoading(true);
      setError(null);

      try {
        const garmentsCollection = collection(db, 'garments');
        const cursor = mode === 'next' ? lastDocRef.current : null;

        const q = cursor
          ? query(
              garmentsCollection,
              where('userId', '==', safeUserId),
              orderBy('createdAt', 'desc'),
              startAfter(cursor),
              limit(safePageSize)
            )
          : query(
              garmentsCollection,
              where('userId', '==', safeUserId),
              orderBy('createdAt', 'desc'),
              limit(safePageSize)
            );

        const snapshot = await getDocs(q);
        const docs = snapshot.docs;
        const pageItems = docs.map(mapSnapshotDocToGarment);
        const nextCursor = docs.length > 0 ? docs[docs.length - 1] : cursor;
        const nextHasMore = docs.length === safePageSize;

        if (!mountedRef.current) return;

        lastDocRef.current = nextCursor;

        setGarments((prev) => {
          const nextList =
            mode === 'next' ? mergeUniqueGarments(prev, pageItems) : pageItems;
          memoryCache.set(cacheKey, {
            garments: nextList,
            hasMore: nextHasMore,
            lastDoc: nextCursor,
            cachedAt: Date.now(),
          });
          writeSessionCache(cacheKey, nextList, nextHasMore);
          return nextList;
        });

        setHasMore(nextHasMore);
      } catch (err) {
        if (!mountedRef.current) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load garments from Firestore.';
        setError(message);
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    },
    [cacheKey, hasMore, safePageSize, safeUserId]
  );

  useEffect(() => {
    void fetchPage('initial');
  }, [cacheKey, fetchPage]);

  const loadMore = useCallback(async (): Promise<void> => {
    if (!safeUserId || !hasMore || inFlightRef.current) return;
    // If restored from sessionStorage without a live DocumentSnapshot cursor, re-anchor from page 1
    if (!lastDocRef.current && garments.length > 0) {
      await fetchPage('refresh');
      return;
    }
    await fetchPage('next');
  }, [fetchPage, garments.length, hasMore, safeUserId]);

  const refresh = useCallback(async (): Promise<void> => {
    if (!safeUserId) return;
    clearCachesForKey(cacheKey);
    lastDocRef.current = null;
    await fetchPage('refresh');
  }, [cacheKey, fetchPage, safeUserId]);

  return {
    garments,
    loading,
    hasMore,
    loadMore,
    refresh,
    error,
  };
}
