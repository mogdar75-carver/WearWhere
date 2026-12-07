import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type Auth as FirebaseAdminAuth } from 'firebase-admin/auth';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type {
  CanvasGarment,
  Garment,
  GarmentAnalysisResult,
  LanguageCode,
  LiveWeatherData,
  StudioCatalogCandidate,
  TripDailyWeatherItem,
  TripWeatherForecast,
  TryOnComparisonAiResult,
  TryOnLookFitResult,
} from './src/types/wardrobe.ts';
import {
  COMMON_FABRICS,
  normalizeGarmentCategory,
  normalizeGarmentColor,
  normalizeGarmentSeason,
  sanitizeAiLookCompletionResponse,
  sanitizeAnalyticsAiIdeasResponse,
  sanitizeTryOnComparisonResponse,
  sanitizeTryOnLookFitResponse,
} from './src/utils/wardrobeLogic.ts';
import {
  classifyTripWeatherWindow,
  extractCityFromGeocodeResponse,
  mapWmoCodeToCondition,
  shiftDateRangeYears,
  summarizeTripDailyWeather,
} from './src/utils/weather.ts';
import { handleNanoBananaTryOnRoute } from './src/server/nano-banana-tryon.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const API_RATE_LIMIT_MAX_REQUESTS = 60;
const GEMINI_ANALYZE_RATE_LIMIT_MAX_REQUESTS = 30;
const API_RATE_LIMIT_WINDOW_MS = 60_000;

interface AuthenticatedRequest extends express.Request {
  authUid?: string;
}

let cachedAdminAuth: FirebaseAdminAuth | null = null;

function resolveFirebaseProjectId(): string {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  if (envProjectId) return envProjectId;

  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (
        typeof parsed.projectId === 'string' &&
        parsed.projectId.trim() &&
        parsed.projectId.trim() !== 'remixed-project-id'
      ) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Fallback handled below
  }

  return '';
}

function getFirebaseAdminAuth(): FirebaseAdminAuth | null {
  if (cachedAdminAuth) return cachedAdminAuth;
  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;

  // Verifying Firebase ID tokens with verifyIdToken(token) requires no IAM and works on every project.
  const adminApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  cachedAdminAuth = getAdminAuth(adminApp);
  return cachedAdminAuth;
}

const requireFirebaseAuth: express.RequestHandler = async (req, res, next) => {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: {
        status: 'UNAUTHENTICATED',
        message: 'Authentication required. Please sign in and send a valid Bearer token.',
      },
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({
      error: {
        status: 'UNAUTHENTICATED',
        message: 'Malformed authentication token.',
      },
    });
    return;
  }

  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    res.status(503).json({
      error: {
        status: 'FAILED_PRECONDITION',
        message: 'Firebase Auth project configuration is unavailable on the server.',
      },
    });
    return;
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(idToken);
    (req as AuthenticatedRequest).authUid = decodedToken.uid;
    next();
  } catch {
    res.status(401).json({
      error: {
        status: 'UNAUTHENTICATED',
        message: 'Invalid or expired authentication token. Please sign in again.',
      },
    });
  }
};

function getMapsApiKey(): string {
  // Server-only secrets: never read VITE_* variables on the backend.
  return (process.env.GOOGLE_MAPS_API_KEY || process.env.MAPS_API_KEY || '').trim();
}

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function buildStaticAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'https://wearwhere.ai.studio',
  ]);

  const candidates = [
    process.env.APP_URL,
    process.env.FRONTEND_ORIGIN,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;
    const normalized = normalizeOrigin(candidate);
    if (normalized) {
      allowed.add(normalized);
    }
  }

  return allowed;
}

function isAllowedCorsOrigin(
  originHeader: string,
  req: cors.CorsRequest,
  staticAllowed: Set<string>
): boolean {
  const normalized = normalizeOrigin(originHeader);
  if (!normalized) return false;
  if (staticAllowed.has(normalized)) return true;

  const hostCandidates = [
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]?.trim()
      : '',
    typeof req.headers.host === 'string' ? req.headers.host.trim() : '',
  ].filter(Boolean);

  for (const host of hostCandidates) {
    if (
      normalized === `https://${host.toLowerCase()}` ||
      normalized === `http://${host.toLowerCase()}`
    ) {
      return true;
    }
  }

  return false;
}

class CorsOriginError extends Error {
  readonly status = 403;
  constructor(origin: string) {
    super(`Origin not permitted by WearWhere CORS policy: ${origin}`);
    this.name = 'CorsOriginError';
  }
}

function createStrictCorsMiddleware(): express.RequestHandler {
  const staticAllowed = buildStaticAllowedOrigins();
  const corsHandler = cors((req, callback) => {
    const originHeader = req.headers.origin;
    // Allow requests without Origin (same-origin, server-to-server, curl) or allowlisted origins
    if (!originHeader || isAllowedCorsOrigin(originHeader, req, staticAllowed)) {
      callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
      });
      return;
    }

    callback(new CorsOriginError(originHeader));
  });

  return (req, res, next) => {
    corsHandler(req, res, (err) => {
      if (err instanceof CorsOriginError) {
        res.status(403).json({
          error: {
            status: 'PERMISSION_DENIED',
            message: 'Origin not permitted by WearWhere CORS policy.',
          },
        });
        return;
      }
      next(err);
    });
  };
}

function createApiRateLimiter(
  maxRequests: number = API_RATE_LIMIT_MAX_REQUESTS,
  windowMs: number = API_RATE_LIMIT_WINDOW_MS
): express.RequestHandler {
  return rateLimit({
    windowMs,
    limit: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: true,
    validate: { xForwardedForHeader: false },
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          status: 'RESOURCE_EXHAUSTED',
          message: 'Too many requests. Please wait a minute and try again.',
        },
      });
    },
  });
}

function normalizeLang(raw: unknown): LanguageCode {
  if (raw === 'en' || raw === 'it' || raw === 'es') return raw;
  return 'es';
}

function isQuotaError(status: number, body: unknown): boolean {
  if (status === 429) return true;
  if (body && typeof body === 'object') {
    const err = (body as { error?: { status?: string; code?: number } }).error;
    if (err?.status === 'RESOURCE_EXHAUSTED' || err?.code === 429) {
      return true;
    }
  }
  return false;
}

async function fetchGoogleForwardGeocode(
  city: string,
  lang: LanguageCode,
  apiKey: string
): Promise<{ lat: number; lng: number; cityName: string } | { quotaExceeded: true } | null> {
  const encoded = encodeURIComponent(city);
  const url = new URL(`https://geocode.googleapis.com/v4/geocode/address/${encoded}`);
  url.searchParams.set('languageCode', lang);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.location,results.formattedAddress,results.postalAddress,results.addressComponents',
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  const payload = await response.json().catch(() => null);
  if (isQuotaError(response.status, payload)) {
    return { quotaExceeded: true };
  }
  if (!response.ok || !payload) return null;

  const first = (payload as { results?: Array<{ location?: { latitude?: number; longitude?: number } }> })
    .results?.[0];
  const lat = first?.location?.latitude;
  const lng = first?.location?.longitude;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const cityName = extractCityFromGeocodeResponse(payload) || city;
  return { lat, lng, cityName };
}

async function fetchGoogleReverseGeocode(
  lat: number,
  lng: number,
  lang: LanguageCode,
  apiKey: string
): Promise<{ cityName: string } | { quotaExceeded: true } | null> {
  const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  url.searchParams.set('location.latitude', String(lat));
  url.searchParams.set('location.longitude', String(lng));
  url.searchParams.set('languageCode', lang);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.formattedAddress,results.postalAddress,results.addressComponents',
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  const payload = await response.json().catch(() => null);
  if (isQuotaError(response.status, payload)) {
    return { quotaExceeded: true };
  }
  if (!response.ok || !payload) return null;

  const cityName = extractCityFromGeocodeResponse(payload);
  return cityName ? { cityName } : null;
}

async function fetchGoogleCurrentWeather(
  lat: number,
  lng: number,
  lang: LanguageCode,
  apiKey: string
): Promise<
  | {
      temperatureC: number;
      feelsLikeC: number;
      conditionText: string;
      conditionType: string;
      isDaytime: boolean;
      humidity: number | null;
      windKmh: number | null;
      updatedAt: string;
    }
  | { quotaExceeded: true }
  | null
> {
  const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('location.latitude', String(lat));
  url.searchParams.set('location.longitude', String(lng));
  url.searchParams.set('unitsSystem', 'METRIC');
  url.searchParams.set('languageCode', lang);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  const payload = await response.json().catch(() => null);
  if (isQuotaError(response.status, payload)) {
    return { quotaExceeded: true };
  }
  if (!response.ok || !payload) return null;

  const data = payload as {
    currentTime?: string;
    isDaytime?: boolean;
    weatherCondition?: {
      type?: string;
      description?: { text?: string };
    };
    temperature?: { degrees?: number };
    feelsLikeTemperature?: { degrees?: number };
    relativeHumidity?: number;
    wind?: { speed?: { value?: number } };
  };

  const temp = data.temperature?.degrees;
  if (typeof temp !== 'number') return null;

  return {
    temperatureC: Math.round(temp * 10) / 10,
    feelsLikeC:
      typeof data.feelsLikeTemperature?.degrees === 'number'
        ? Math.round(data.feelsLikeTemperature.degrees * 10) / 10
        : Math.round(temp * 10) / 10,
    conditionText: data.weatherCondition?.description?.text || 'Despejado',
    conditionType: data.weatherCondition?.type || 'CLEAR',
    isDaytime: data.isDaytime ?? true,
    humidity: typeof data.relativeHumidity === 'number' ? data.relativeHumidity : null,
    windKmh: typeof data.wind?.speed?.value === 'number' ? Math.round(data.wind.speed.value) : null,
    updatedAt: data.currentTime || new Date().toISOString(),
  };
}

async function fetchOpenMeteoFallback(
  coords: { lat: number; lng: number } | null,
  cityFallback: string,
  lang: LanguageCode,
  usedCurrentLocation: boolean
): Promise<LiveWeatherData | null> {
  let lat = coords?.lat;
  let lng = coords?.lng;
  let locationName = cityFallback || 'Madrid';

  if (lat === undefined || lng === undefined) {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(locationName)}&count=1&language=${lang}&format=json`
    );
    const geoJson = (await geoRes.json().catch(() => null)) as {
      results?: Array<{ latitude: number; longitude: number; name: string }>;
    } | null;
    const hit = geoJson?.results?.[0];
    if (hit) {
      lat = hit.latitude;
      lng = hit.longitude;
      locationName = hit.name;
    } else {
      lat = 40.4168;
      lng = -3.7038;
      locationName = 'Madrid';
    }
  } else {
    const revRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=${lang}`
    ).catch(() => null);
    if (revRes?.ok) {
      const revJson = (await revRes.json().catch(() => null)) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
      } | null;
      const resolved = revJson?.city || revJson?.locality || revJson?.principalSubdivision;
      if (resolved) locationName = resolved;
    }
  }

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m&timezone=auto';
  const weatherRes = await fetch(weatherUrl);
  if (!weatherRes.ok) return null;

  const weatherJson = (await weatherRes.json().catch(() => null)) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      is_day?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
  } | null;

  const current = weatherJson?.current;
  if (typeof current?.temperature_2m !== 'number') return null;

  const mapped = mapWmoCodeToCondition(current.weather_code ?? 1, lang);

  return {
    locationName,
    temperatureC: Math.round(current.temperature_2m * 10) / 10,
    feelsLikeC:
      typeof current.apparent_temperature === 'number'
        ? Math.round(current.apparent_temperature * 10) / 10
        : Math.round(current.temperature_2m * 10) / 10,
    conditionText: mapped.text,
    conditionType: mapped.type,
    isDaytime: current.is_day !== 0,
    humidity: typeof current.relative_humidity_2m === 'number' ? current.relative_humidity_2m : null,
    windKmh: typeof current.wind_speed_10m === 'number' ? Math.round(current.wind_speed_10m) : null,
    updatedAt: new Date().toISOString(),
    usedCurrentLocation,
    source: 'open-meteo',
  };
}

async function fetchGoogleDailyForecast(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
  lang: LanguageCode,
  apiKey: string
): Promise<TripDailyWeatherItem[] | { quotaExceeded: true } | null> {
  // Google Weather API daily forecast returns up to 10 days from today
  const collected: TripDailyWeatherItem[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < 2; page += 1) {
    const url = new URL('https://weather.googleapis.com/v1/forecast/days:lookup');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('location.latitude', String(lat));
    url.searchParams.set('location.longitude', String(lng));
    url.searchParams.set('days', '10');
    url.searchParams.set('pageSize', '10');
    url.searchParams.set('unitsSystem', 'METRIC');
    url.searchParams.set('languageCode', lang);
    if (pageToken) {
      url.searchParams.set('pageToken', pageToken);
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    const payload = await response.json().catch(() => null);
    if (isQuotaError(response.status, payload)) {
      return { quotaExceeded: true };
    }
    if (!response.ok || !payload) {
      return collected.length > 0 ? collected : null;
    }

    const data = payload as {
      forecastDays?: Array<{
        displayDate?: { year?: number; month?: number; day?: number };
        maxTemperature?: { degrees?: number };
        minTemperature?: { degrees?: number };
        daytimeForecast?: {
          weatherCondition?: {
            type?: string;
            description?: { text?: string };
          };
          precipitation?: {
            probability?: { percent?: number };
          };
        };
      }>;
      nextPageToken?: string;
    };

    for (const day of data.forecastDays ?? []) {
      const y = day.displayDate?.year;
      const m = day.displayDate?.month;
      const d = day.displayDate?.day;
      if (typeof y !== 'number' || typeof m !== 'number' || typeof d !== 'number') continue;
      const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (iso < startDate || iso > endDate) continue;

      const maxT = day.maxTemperature?.degrees;
      const minT = day.minTemperature?.degrees;
      if (typeof maxT !== 'number' || typeof minT !== 'number') continue;

      const condType = day.daytimeForecast?.weatherCondition?.type || 'PARTLY_CLOUDY';
      const condText =
        day.daytimeForecast?.weatherCondition?.description?.text ||
        (lang === 'it' ? 'Variabile' : lang === 'en' ? 'Variable' : 'Variable');
      const precip = day.daytimeForecast?.precipitation?.probability?.percent;

      collected.push({
        date: iso,
        minTempC: Math.round(minT * 10) / 10,
        maxTempC: Math.round(maxT * 10) / 10,
        conditionType: condType,
        conditionText: condText,
        precipProb: typeof precip === 'number' ? Math.round(precip) : null,
      });
    }

    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return collected.length > 0 ? collected : null;
}

async function resolveOpenMeteoCoords(
  destination: string,
  lang: LanguageCode
): Promise<{ lat: number; lng: number; cityName: string } | null> {
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(destination)}&count=1&language=${lang}&format=json`
  );
  if (!geoRes.ok) return null;
  const geoJson = (await geoRes.json().catch(() => null)) as {
    results?: Array<{ latitude: number; longitude: number; name: string }>;
  } | null;
  const hit = geoJson?.results?.[0];
  if (!hit) return null;
  return { lat: hit.latitude, lng: hit.longitude, cityName: hit.name };
}

async function fetchOpenMeteoTripDays(
  lat: number,
  lng: number,
  queryStartDate: string,
  queryEndDate: string,
  originalStartDate: string,
  useArchive: boolean,
  lang: LanguageCode
): Promise<TripDailyWeatherItem[] | null> {
  const baseUrl = useArchive
    ? 'https://archive-api.open-meteo.com/v1/archive'
    : 'https://api.open-meteo.com/v1/forecast';
  const dailyFields = useArchive
    ? 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum'
    : 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max';

  const url =
    `${baseUrl}?latitude=${lat}&longitude=${lng}` +
    `&start_date=${encodeURIComponent(queryStartDate)}&end_date=${encodeURIComponent(queryEndDate)}` +
    `&daily=${dailyFields}&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) return null;

  const json = (await res.json().catch(() => null)) as {
    daily?: {
      time?: string[];
      weather_code?: Array<number | null>;
      temperature_2m_max?: Array<number | null>;
      temperature_2m_min?: Array<number | null>;
      precipitation_probability_max?: Array<number | null>;
      precipitation_sum?: Array<number | null>;
    };
  } | null;

  const times = json?.daily?.time ?? [];
  const maxTemps = json?.daily?.temperature_2m_max ?? [];
  const minTemps = json?.daily?.temperature_2m_min ?? [];
  const codes = json?.daily?.weather_code ?? [];
  const probs = json?.daily?.precipitation_probability_max ?? [];
  const precipSums = json?.daily?.precipitation_sum ?? [];

  const origStartDateObj = new Date(`${originalStartDate}T00:00:00Z`);
  const items: TripDailyWeatherItem[] = [];

  for (let i = 0; i < times.length; i += 1) {
    const maxT = maxTemps[i];
    const minT = minTemps[i];
    if (typeof maxT !== 'number' || typeof minT !== 'number') continue;

    const mapped = mapWmoCodeToCondition(typeof codes[i] === 'number' ? (codes[i] as number) : 1, lang);
    let displayDate = times[i];
    if (useArchive && queryStartDate !== originalStartDate && !Number.isNaN(origStartDateObj.getTime())) {
      const shifted = new Date(origStartDateObj.getTime() + i * 86_400_000);
      displayDate = shifted.toISOString().slice(0, 10);
    }

    let precipProb: number | null = null;
    if (typeof probs[i] === 'number') {
      precipProb = Math.round(probs[i] as number);
    } else if (typeof precipSums[i] === 'number') {
      precipProb = (precipSums[i] as number) >= 1.5 ? 70 : (precipSums[i] as number) > 0.2 ? 35 : 5;
    }

    items.push({
      date: displayDate,
      minTempC: Math.round(minT * 10) / 10,
      maxTempC: Math.round(maxT * 10) / 10,
      conditionType: mapped.type,
      conditionText: mapped.text,
      precipProb,
    });
  }

  return items.length > 0 ? items : null;
}

function parseImageDataUrl(raw: unknown): { mimeType: string; data: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif|heic|heif));base64,([A-Za-z0-9+/=]+)$/i.exec(
    trimmed
  );
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  return { mimeType, data: match[2] };
}

function resolveImageForGemini(raw: unknown): { mimeType: string; data: string } | null {
  const inline = parseImageDataUrl(raw);
  if (inline) return inline;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/assets/')) return null;

  const publicDir = path.resolve(__dirname, 'public');
  const assetsDir = path.resolve(publicDir, 'assets');
  const candidatePath = path.resolve(publicDir, trimmed.slice(1));
  if (!candidatePath.startsWith(`${assetsDir}${path.sep}`)) {
    return null;
  }
  try {
    if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) return null;
    const ext = path.extname(candidatePath).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';
    const data = fs.readFileSync(candidatePath).toString('base64');
    return { mimeType, data };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractCleanGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let cleanMessage = raw;
  let code = 500;
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      cleanMessage = parsed.error.message;
    }
    if (typeof parsed?.error?.code === 'number') {
      code = parsed.error.code;
    }
  } catch {
    // Raw message is not JSON
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.toLowerCase().includes('quota')) {
    code = 429;
    cleanMessage = 'Temporalmente sin cuota IA disponible. Inténtalo de nuevo en unos minutos.';
  } else if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    code = 403;
    cleanMessage = 'Servicio IA no autorizado en este momento.';
  } else if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    code = 503;
    cleanMessage = 'El servicio IA está temporalmente ocupado. Vuelve a intentarlo en unos segundos.';
  }

  return { status: code, message: cleanMessage.slice(0, 220) };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Hardened HTTP security headers compatible with Vite dev mode, Firebase signInWithPopup, and AI Studio iframe preview
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false,
    })
  );
  app.use((_req, res, next) => {
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
    next();
  });

  // Strict origin-allowlisted CORS + per-IP rate limiting (60 req/min) on all /api/* routes
  app.use('/api', createStrictCorsMiddleware());
  app.use('/api', createApiRateLimiter(API_RATE_LIMIT_MAX_REQUESTS, API_RATE_LIMIT_WINDOW_MS));

  app.use(express.json({ limit: '20mb' }));
  app.use(
    (
      err: { type?: string; status?: number; message?: string } | null,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large' || err.status === 413) {
        res.status(413).json({
          ok: false,
          error: {
            code: 'INVALID_INPUT',
            message: 'Uploaded image payload exceeds the 20 MB limit.',
            retryable: false,
          },
        });
        return;
      }
      if (err.type === 'entity.parse.failed' || err.status === 400) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INVALID_INPUT',
            message: 'Malformed JSON request payload.',
            retryable: false,
          },
        });
        return;
      }
      next(err);
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'WearWhere API' });
  });

  const handleGeminiAnalyzeGarment: express.RequestHandler = async (req, res) => {
    const lang = normalizeLang(req.body?.language);
    let parsedImage = parseImageDataUrl(req.body?.imageDataUrl);
    if (!parsedImage && typeof req.body?.imageBase64 === 'string') {
      const candidateMime =
        typeof req.body?.mimeType === 'string' &&
        /^image\/(?:webp|jpeg|jpg|png|gif|heic|heif)$/i.test(req.body.mimeType.trim())
          ? req.body.mimeType.trim().toLowerCase()
          : 'image/webp';
      parsedImage = parseImageDataUrl(`data:${candidateMime};base64,${req.body.imageBase64.trim()}`);
    }

    if (!parsedImage) {
      return res.status(400).json({
        error: {
          status: 'INVALID_ARGUMENT',
          message: 'Please provide a valid scrubbed base64 garment image data URL.',
        },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: {
          status: 'FAILED_PRECONDITION',
          message:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in server environment secrets.',
        },
      });
    }

    const langName = lang === 'it' ? 'Italian' : lang === 'en' ? 'English' : 'Spanish';
    const fabricListText = COMMON_FABRICS.join(', ');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: parsedImage.mimeType,
                data: parsedImage.data,
              },
            },
            {
              text:
                `Analyze this clothing / footwear / accessory photo based ONLY on what you actually see in the image. ` +
                `Respond in JSON matching the schema. Write name, brand (if visible on label/logo, otherwise empty string ""), fabric (if clearly identifiable from [${fabricListText}], otherwise empty string ""), and aiTag in ${langName}. ` +
                `For category choose strictly one of: Tops, Inferiores, Vestidos, Abrigos, Calzado, Accesorios. ` +
                `For color choose strictly the closest primary color from: Negro, Beige, Azul, Verde, Blanco, Marrón. ` +
                `For season choose strictly one of: Primavera/Verano, Otoño/Invierno, Todo el año.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: `Short garment name in ${langName}` },
              brand: { type: Type.STRING, description: 'Visible brand or empty string' },
              fabric: { type: Type.STRING, description: 'Primary fabric seen in photo or empty string' },
              category: { type: Type.STRING, description: 'One of Tops, Inferiores, Vestidos, Abrigos, Calzado, Accesorios' },
              color: { type: Type.STRING, description: 'One of Negro, Beige, Azul, Verde, Blanco, Marrón' },
              season: { type: Type.STRING, description: 'One of Primavera/Verano, Otoño/Invierno, Todo el año' },
              estimatedPrice: { type: Type.NUMBER, description: 'Estimated retail price or 0 if unknown' },
              aiTag: { type: Type.STRING, description: `Short 1-line visual summary in ${langName}` },
            },
            required: ['name', 'brand', 'fabric', 'category', 'color', 'season', 'estimatedPrice', 'aiTag'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: { status: 'BAD_GATEWAY', message: 'Empty response from Gemini garment analyzer.' },
        });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const estimatedRaw = Number(parsed.estimatedPrice);
      const result: GarmentAnalysisResult = {
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim().slice(0, 100)
            : 'Prenda detectada',
        brand:
          typeof parsed.brand === 'string' && parsed.brand.trim()
            ? parsed.brand.trim().slice(0, 80)
            : '',
        fabric:
          typeof parsed.fabric === 'string' && parsed.fabric.trim()
            ? parsed.fabric.trim().slice(0, 80)
            : '',
        category: normalizeGarmentCategory(parsed.category),
        color: normalizeGarmentColor(parsed.color),
        season: normalizeGarmentSeason(parsed.season),
        estimatedPrice:
          Number.isFinite(estimatedRaw) && estimatedRaw >= 0
            ? Math.round(estimatedRaw * 100) / 100
            : 0,
        aiTag:
          typeof parsed.aiTag === 'string' && parsed.aiTag.trim()
            ? parsed.aiTag.trim().slice(0, 140)
            : 'Escaneado con IA visual',
      };

      return res.json(result);
    } catch (err) {
      console.error('Gemini analyze-garment error:', err);
      const clean = extractCleanGeminiError(err);
      return res.status(clean.status).json({
        error: {
          status:
            clean.status === 429
              ? 'RESOURCE_EXHAUSTED'
              : clean.status === 403
                ? 'PERMISSION_DENIED'
                : clean.status === 503
                  ? 'UNAVAILABLE'
                  : 'INTERNAL',
          message: clean.message,
        },
      });
    }
  };

  const geminiAnalyzeRateLimiter = createApiRateLimiter(
    GEMINI_ANALYZE_RATE_LIMIT_MAX_REQUESTS,
    API_RATE_LIMIT_WINDOW_MS
  );

  app.post(
    '/api/gemini/analyze-garment',
    geminiAnalyzeRateLimiter,
    requireFirebaseAuth,
    handleGeminiAnalyzeGarment
  );
  app.post(
    '/api/analyze-garment',
    geminiAnalyzeRateLimiter,
    requireFirebaseAuth,
    handleGeminiAnalyzeGarment
  );

  app.post('/api/complete-look', async (req, res) => {
    const lang = normalizeLang(req.body?.language);
    const occasion =
      typeof req.body?.occasion === 'string' && req.body.occasion.trim()
        ? req.body.occasion.trim().slice(0, 80)
        : 'Oficina · Otoño';
    const title =
      typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const currentItems: CanvasGarment[] = Array.isArray(req.body?.currentItems)
      ? (req.body.currentItems as CanvasGarment[]).slice(0, 10)
      : [];
    const catalogItems: StudioCatalogCandidate[] = Array.isArray(req.body?.catalogItems)
      ? (req.body.catalogItems as StudioCatalogCandidate[])
          .filter(
            (c): c is StudioCatalogCandidate =>
              Boolean(c) &&
              typeof c.id === 'string' &&
              typeof c.name === 'string' &&
              typeof c.image === 'string'
          )
          .slice(0, 80)
      : [];

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: {
          status: 'FAILED_PRECONDITION',
          message:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
        },
      });
    }

    const langName = lang === 'it' ? 'Italian' : lang === 'en' ? 'English' : 'Spanish';
    const currentSummary =
      currentItems.length > 0
        ? currentItems
            .map((i) => `- slot=${i.slot} | name="${i.name}" | badge="${i.badge}" | tone=${i.colorTone}`)
            .join('\n')
        : '(empty canvas — user has not selected any garment yet)';

    const occupiedSlots = new Set(currentItems.map((i) => i.slot));
    const missingSlots = (['top', 'bottom', 'coat', 'shoes', 'accessory'] as const).filter(
      (slot) => !occupiedSlots.has(slot)
    );

    const catalogText =
      catalogItems.length > 0
        ? catalogItems
            .map(
              (c) =>
                `- catalogId="${c.id}" | slot=${c.slot} | category=${c.category} | name="${c.name}" | color=${c.colorLabel} | brand="${c.brand}" | ownedInWardrobe=${c.fromUserWardrobe}`
            )
            .join('\n')
        : '(no wardrobe items provided)';

    const prompt =
      `You are an expert personal fashion stylist for the WearWhere app. Respond strictly in JSON matching the schema, writing all text (summary, reason, type, style, color) in ${langName}.\n\n` +
      `Context:\n` +
      `- Occasion: ${occasion}\n` +
      `- Look title: ${title || 'Untitled look'}\n` +
      `- Currently selected pieces on canvas:\n${currentSummary}\n` +
      `- Unfilled outfit slots: ${missingSlots.join(', ') || 'none (canvas has all 5 slots, suggest upgrades or accessories)'}\n\n` +
      `Available wardrobe & studio accessories catalog:\n${catalogText}\n\n` +
      `Instructions:\n` +
      `1. "summary": 1 crisp sentence explaining how to complete and elevate this outfit for "${occasion}".\n` +
      `2. "ownedSuggestions": Pick 2 to 4 best matching garments AND accessories ONLY from the catalog list above, returning their exact "catalogId" and exact "name". Prioritize unfilled slots (including "accessory", "shoes", "bottom", "coat", "top") and items with ownedInWardrobe=true whenever suitable, without repeating items already on the canvas. Include a short 1-sentence styling "reason" for each.\n` +
      `3. "shoppingSuggestions": Suggest exactly 3 new garments or accessories the user could BUY to complement or elevate this outfit (cover missing layers/footwear/accessories). For EACH shopping suggestion provide:\n` +
      `   - "slot": one of top, coat, bottom, shoes, accessory\n` +
      `   - "type": specific piece or accessory type (e.g., structured tote bag, loafers, leather belt, silk scarf, tailored blazer)\n` +
      `   - "style": concrete fashion style (e.g., Minimalista sartoriale, Smart casual, Classic chic)\n` +
      `   - "color": specific harmonious color (e.g., Camel caldo, Nero, Oro spazzolato, Borgogna)\n` +
      `   - "reason": short 1-sentence reason why this style/type/color works with the look.`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: `1-sentence styling overview in ${langName}` },
              ownedSuggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    catalogId: { type: Type.STRING, description: 'Exact catalogId from catalog list' },
                    name: { type: Type.STRING, description: 'Exact name from catalog list' },
                    reason: { type: Type.STRING, description: `Why this owned item completes the look in ${langName}` },
                  },
                  required: ['catalogId', 'name', 'reason'],
                },
              },
              shoppingSuggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slot: { type: Type.STRING, description: 'One of top, coat, bottom, shoes, accessory' },
                    type: { type: Type.STRING, description: `Garment or accessory type in ${langName}` },
                    style: { type: Type.STRING, description: `Fashion style in ${langName}` },
                    color: { type: Type.STRING, description: `Recommended color in ${langName}` },
                    reason: { type: Type.STRING, description: `Pairing reason in ${langName}` },
                  },
                  required: ['slot', 'type', 'style', 'color', 'reason'],
                },
              },
            },
            required: ['summary', 'ownedSuggestions', 'shoppingSuggestions'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: { status: 'BAD_GATEWAY', message: 'Empty response from Gemini stylist.' },
        });
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized = sanitizeAiLookCompletionResponse(parsed, catalogItems, currentItems);
      return res.json(sanitized);
    } catch (err) {
      console.error('Gemini complete-look error:', err);
      const clean = extractCleanGeminiError(err);
      return res.status(clean.status).json({
        error: {
          status:
            clean.status === 429
              ? 'RESOURCE_EXHAUSTED'
              : clean.status === 403
                ? 'PERMISSION_DENIED'
                : clean.status === 503
                  ? 'UNAVAILABLE'
                  : 'INTERNAL',
          message: clean.message,
        },
      });
    }
  });

  app.post('/api/analytics-look-ideas', async (req, res) => {
    const lang = normalizeLang(req.body?.language);
    const todayIso =
      typeof req.body?.todayIso === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(req.body.todayIso)
        ? req.body.todayIso
        : new Date().toISOString().slice(0, 10);
    const periodLabel =
      typeof req.body?.periodLabel === 'string' && req.body.periodLabel.trim()
        ? req.body.periodLabel.trim().slice(0, 80)
        : todayIso;
    const weatherSummary =
      typeof req.body?.weatherSummary === 'string' && req.body.weatherSummary.trim()
        ? req.body.weatherSummary.trim().slice(0, 140)
        : periodLabel;

    const pastPeriodLooks = Array.isArray(req.body?.pastPeriodLooks)
      ? (req.body.pastPeriodLooks as Array<{
          title?: string;
          date?: string;
          occasion?: string;
          garmentNames?: string[];
          matchReason?: string;
        }>).slice(0, 8)
      : [];

    const garments: Garment[] = Array.isArray(req.body?.garments)
      ? (req.body.garments as Garment[])
          .filter(
            (g): g is Garment =>
              Boolean(g) &&
              typeof g.id === 'string' &&
              typeof g.name === 'string' &&
              typeof g.image === 'string'
          )
          .slice(0, 80)
      : [];

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: {
          status: 'FAILED_PRECONDITION',
          message:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
        },
      });
    }

    const langName = lang === 'it' ? 'Italian' : lang === 'en' ? 'English' : 'Spanish';
    const historyText =
      pastPeriodLooks.length > 0
        ? pastPeriodLooks
            .map(
              (p) =>
                `- date=${p.date || 'unknown'} | match=${p.matchReason || 'period'} | title="${p.title || ''}" | occasion="${p.occasion || ''}" | items=[${(p.garmentNames || []).join(', ')}]`
            )
            .join('\n')
        : '(no past calendar looks found for these exact dates; rely on current weather and seasonal period)';

    const wardrobeText =
      garments.length > 0
        ? garments
            .map(
              (g) =>
                `- garmentId="${g.id}" | name="${g.name}" | category=${g.category} | color=${g.color} | season=${g.season} | fabric="${g.fabric}" | uses=${g.uses}`
            )
            .join('\n')
        : '(empty wardrobe)';

    const prompt =
      `You are the WearWhere personal wardrobe strategist. Respond strictly in JSON matching the schema, writing all text in ${langName}.\n\n` +
      `Context for today (${todayIso}):\n` +
      `- Seasonal period: ${periodLabel}\n` +
      `- Current weather: ${weatherSummary}\n` +
      `- Past looks used around these same dates / seasonal period:\n${historyText}\n\n` +
      `User's active wardrobe garments:\n${wardrobeText}\n\n` +
      `Task:\n` +
      `Generate EXACTLY 2 distinct, practical outfit ideas for today.\n` +
      `1. "contextNote": 1 short sentence summarizing how today's weather ("${weatherSummary}") and period (${periodLabel}) guide the selection.\n` +
      `2. "ideas": An array of EXACTLY 2 look ideas. For EACH idea include:\n` +
      `   - "title": concise 2-4 word look name in ${langName}.\n` +
      `   - "subtitle": concise 1-line summary listing the combined garments.\n` +
      `   - "weatherReason": 1 concise phrase explaining why this combination suits "${weatherSummary}".\n` +
      `   - "historyReason": 1 concise phrase referencing the past look/period pattern from the history list above (or seasonal period trend if history is empty).\n` +
      `   - "garmentIds": array of 2 to 3 EXACT "garmentId" values selected ONLY from the wardrobe list above (prioritize under-used pieces alongside balanced staples).`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              contextNote: { type: Type.STRING, description: `Short context note in ${langName}` },
              ideas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: `Short look title in ${langName}` },
                    subtitle: { type: Type.STRING, description: `Garment summary in ${langName}` },
                    weatherReason: { type: Type.STRING, description: `Weather alignment reason in ${langName}` },
                    historyReason: { type: Type.STRING, description: `Past dates/period reference in ${langName}` },
                    garmentIds: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING, description: 'Exact garmentId from wardrobe list' },
                    },
                  },
                  required: ['title', 'subtitle', 'weatherReason', 'historyReason', 'garmentIds'],
                },
              },
            },
            required: ['contextNote', 'ideas'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: { status: 'BAD_GATEWAY', message: 'Empty response from Gemini analytics ideas.' },
        });
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized = sanitizeAnalyticsAiIdeasResponse(parsed, garments);
      return res.json(sanitized);
    } catch (err) {
      console.error('Gemini analytics-look-ideas error:', err);
      const clean = extractCleanGeminiError(err);
      return res.status(clean.status).json({
        error: {
          status:
            clean.status === 429
              ? 'RESOURCE_EXHAUSTED'
              : clean.status === 403
                ? 'PERMISSION_DENIED'
                : clean.status === 503
                  ? 'UNAVAILABLE'
                  : 'INTERNAL',
          message: clean.message,
        },
      });
    }
  });

  app.post('/api/tryon', geminiAnalyzeRateLimiter, handleNanoBananaTryOnRoute);

  app.post('/api/tryon-look-fit', async (req, res) => {
    const lang = normalizeLang(req.body?.language);
    const parsedImage = parseImageDataUrl(req.body?.personImageDataUrl);
    const personLabel =
      typeof req.body?.personLabel === 'string' && req.body.personLabel.trim()
        ? req.body.personLabel.trim().slice(0, 100)
        : 'Base person photo';
    const lookTitle =
      typeof req.body?.lookTitle === 'string' && req.body.lookTitle.trim()
        ? req.body.lookTitle.trim().slice(0, 120)
        : 'Selected Look';
    const garments = Array.isArray(req.body?.garments)
      ? (req.body.garments as Array<{
          name?: string;
          category?: string;
          color?: string;
          fabric?: string;
        }>)
          .filter((g) => g && typeof g.name === 'string' && g.name.trim())
          .slice(0, 8)
      : [];

    if (garments.length === 0) {
      return res.status(400).json({
        error: {
          status: 'INVALID_ARGUMENT',
          message: 'Select at least one garment or saved look to evaluate.',
        },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: {
          status: 'FAILED_PRECONDITION',
          message:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
        },
      });
    }

    const langName = lang === 'it' ? 'Italian' : lang === 'en' ? 'English' : 'Spanish';
    const garmentsList = garments
      .map(
        (g) =>
          `- name="${g.name}" | category=${g.category || 'Garment'} | color=${g.color || 'Neutral'} | fabric=${g.fabric || 'Mixed'}`
      )
      .join('\n');

    const promptText =
      `You are an expert personal fashion stylist for WearWhere. Evaluate how well the chosen outfit would suit the person shown (${personLabel}). ` +
      `Respond strictly in JSON matching the schema and write ALL text in ${langName}.\n\n` +
      `Look Title: ${lookTitle}\n` +
      `Garments in the chosen look:\n${garmentsList}\n\n` +
      `Analyze silhouette proportions, color harmony against the person's posture/skin tone/neutral base shown (or description if image wasn't inline), layering balance, and give:\n` +
      `1. "overallFitScore": integer 0-100.\n` +
      `2. "fitVerdict": 1 concise paragraph (2 sentences) explaining how this outfit looks on the person.\n` +
      `3. "garmentFitNotes": 1 short fit/pairing note for each key garment in the look.\n` +
      `4. "stylingTip": 1 practical tip to wear this look effortlessly (fit tweak, tuck, footwear, or accessory).`;

    const parts: Array<
      { inlineData: { mimeType: string; data: string } } | { text: string }
    > = [];
    if (parsedImage) {
      parts.push({
        inlineData: {
          mimeType: parsedImage.mimeType,
          data: parsedImage.data,
        },
      });
    }
    parts.push({ text: promptText });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallFitScore: {
                type: Type.NUMBER,
                description: 'Compatibility and styling fit score from 0 to 100',
              },
              fitVerdict: {
                type: Type.STRING,
                description: `Overall visual & silhouette verdict in ${langName}`,
              },
              garmentFitNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    garmentName: { type: Type.STRING, description: 'Garment name' },
                    note: { type: Type.STRING, description: `How it fits or pairs in ${langName}` },
                  },
                  required: ['garmentName', 'note'],
                },
              },
              stylingTip: {
                type: Type.STRING,
                description: `Actionable styling tip in ${langName}`,
              },
            },
            required: ['overallFitScore', 'fitVerdict', 'garmentFitNotes', 'stylingTip'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: { status: 'BAD_GATEWAY', message: 'Empty response from Gemini try-on evaluator.' },
        });
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized: TryOnLookFitResult = sanitizeTryOnLookFitResponse(parsed);
      return res.json(sanitized);
    } catch (err) {
      console.error('Gemini tryon-look-fit error:', err);
      const clean = extractCleanGeminiError(err);
      return res.status(clean.status).json({
        error: {
          status:
            clean.status === 429
              ? 'RESOURCE_EXHAUSTED'
              : clean.status === 403
                ? 'PERMISSION_DENIED'
                : clean.status === 503
                  ? 'UNAVAILABLE'
                  : 'INTERNAL',
          message: clean.message,
        },
      });
    }
  });

  app.post('/api/compare-tryon-looks', async (req, res) => {
    const lang = normalizeLang(req.body?.language);
    const rawA = req.body?.lookA;
    const rawB = req.body?.lookB;
    if (!rawA || typeof rawA !== 'object' || !rawB || typeof rawB !== 'object') {
      return res.status(400).json({
        error: { status: 'INVALID_ARGUMENT', message: 'Two looks are required to compare.' },
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: {
          status: 'FAILED_PRECONDITION',
          message:
            'GEMINI_API_KEY is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
        },
      });
    }

    const extractLookInfo = (item: Record<string, unknown>, fallbackTitle: string) => ({
      title:
        typeof item.title === 'string' && item.title.trim()
          ? item.title.trim().slice(0, 100)
          : fallbackTitle,
      kind: item.kind === 'look' ? 'look' : 'photo',
      occasion: typeof item.occasion === 'string' ? item.occasion.trim().slice(0, 80) : '',
      harmonyScore:
        typeof item.harmonyScore === 'number' && Number.isFinite(item.harmonyScore)
          ? Math.round(item.harmonyScore)
          : null,
      pieceNames: Array.isArray(item.pieceNames)
        ? item.pieceNames
            .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
            .slice(0, 8)
        : [],
      imgPart: resolveImageForGemini(item.image),
    });

    const lookA = extractLookInfo(rawA as Record<string, unknown>, 'Look A');
    const lookB = extractLookInfo(rawB as Record<string, unknown>, 'Look B');

    const langName = lang === 'it' ? 'Italian' : lang === 'en' ? 'English' : 'Spanish';
    const parts: Array<
      { inlineData: { mimeType: string; data: string } } | { text: string }
    > = [];

    if (lookA.imgPart) {
      parts.push({ text: `Image for Option A ("${lookA.title}"):` });
      parts.push({ inlineData: lookA.imgPart });
    }
    if (lookB.imgPart) {
      parts.push({ text: `Image for Option B ("${lookB.title}"):` });
      parts.push({ inlineData: lookB.imgPart });
    }

    const describeLook = (label: string, info: ReturnType<typeof extractLookInfo>) =>
      `${label}: title="${info.title}", type=${info.kind}` +
      (info.occasion ? `, occasion="${info.occasion}"` : '') +
      (info.harmonyScore !== null ? `, harmonyScore=${info.harmonyScore}%` : '') +
      (info.pieceNames.length > 0 ? `, pieces=[${info.pieceNames.join(', ')}]` : '');

    parts.push({
      text:
        `You are an expert personal fashion stylist for WearWhere. Compare Option A vs Option B side-by-side clearly, concisely, and practically. ` +
        `Respond strictly in JSON matching the schema and write ALL text in ${langName}.\n\n` +
        `${describeLook('Option A', lookA)}\n` +
        `${describeLook('Option B', lookB)}\n\n` +
        `Instructions:\n` +
        `1. "winner": "A", "B", or "tie" based on visual silhouette balance, color harmony, versatility, and polish.\n` +
        `2. "winnerLabel": short display label (e.g. "${lookA.title}" or "${lookB.title}" or balanced tie label).\n` +
        `3. "summary": 2 crisp sentences comparing how A and B differ and why the winner stands out.\n` +
        `4. "lookAStrengths": 2 concise bullet points (pros of A).\n` +
        `5. "lookBStrengths": 2 concise bullet points (pros of B).\n` +
        `6. "recommendation": 1 practical sentence on when to choose A vs B.`,
    });

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              winner: { type: Type.STRING, description: 'One of A, B, tie' },
              winnerLabel: { type: Type.STRING, description: `Short winner title in ${langName}` },
              summary: { type: Type.STRING, description: `Clear comparison verdict in ${langName}` },
              lookAStrengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `2 strengths of Option A in ${langName}`,
              },
              lookBStrengths: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `2 strengths of Option B in ${langName}`,
              },
              recommendation: {
                type: Type.STRING,
                description: `Actionable recommendation in ${langName}`,
              },
            },
            required: [
              'winner',
              'winnerLabel',
              'summary',
              'lookAStrengths',
              'lookBStrengths',
              'recommendation',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: { status: 'BAD_GATEWAY', message: 'Empty response from Gemini comparator.' },
        });
      }

      const parsed = JSON.parse(rawText) as unknown;
      const sanitized: TryOnComparisonAiResult = sanitizeTryOnComparisonResponse(parsed);
      return res.json(sanitized);
    } catch (err) {
      console.error('Gemini compare-tryon-looks error:', err);
      const clean = extractCleanGeminiError(err);
      return res.status(clean.status).json({
        error: {
          status:
            clean.status === 429
              ? 'RESOURCE_EXHAUSTED'
              : clean.status === 403
                ? 'PERMISSION_DENIED'
                : clean.status === 503
                  ? 'UNAVAILABLE'
                  : 'INTERNAL',
          message: clean.message,
        },
      });
    }
  });

  app.get('/api/weather', async (req, res) => {
    const lang = normalizeLang(req.query.lang);
    const latRaw = typeof req.query.lat === 'string' ? Number(req.query.lat) : NaN;
    const lngRaw = typeof req.query.lng === 'string' ? Number(req.query.lng) : NaN;
    const cityParam = typeof req.query.city === 'string' ? req.query.city.trim().slice(0, 80) : '';

    const hasValidCoords =
      Number.isFinite(latRaw) &&
      Number.isFinite(lngRaw) &&
      latRaw >= -90 &&
      latRaw <= 90 &&
      lngRaw >= -180 &&
      lngRaw <= 180;

    const usedCurrentLocation = hasValidCoords;
    const apiKey = getMapsApiKey();

    try {
      if (apiKey) {
        let lat = hasValidCoords ? latRaw : undefined;
        let lng = hasValidCoords ? lngRaw : undefined;
        let locationName = cityParam || 'Madrid';

        if (!hasValidCoords) {
          const fwd = await fetchGoogleForwardGeocode(locationName, lang, apiKey);
          if (fwd && 'quotaExceeded' in fwd) {
            return res.status(429).json({
              error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Platform quota reached.' },
            });
          }
          if (fwd) {
            lat = fwd.lat;
            lng = fwd.lng;
            locationName = fwd.cityName;
          }
        } else {
          const rev = await fetchGoogleReverseGeocode(latRaw, lngRaw, lang, apiKey);
          if (rev && 'quotaExceeded' in rev) {
            return res.status(429).json({
              error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Platform quota reached.' },
            });
          }
          if (rev) {
            locationName = rev.cityName;
          }
        }

        if (lat !== undefined && lng !== undefined) {
          const googleWeather = await fetchGoogleCurrentWeather(lat, lng, lang, apiKey);
          if (googleWeather && 'quotaExceeded' in googleWeather) {
            return res.status(429).json({
              error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Platform quota reached.' },
            });
          }
          if (googleWeather) {
            const payload: LiveWeatherData = {
              locationName,
              ...googleWeather,
              usedCurrentLocation,
              source: 'google',
            };
            return res.json(payload);
          }
        }
      }

      const fallbackWeather = await fetchOpenMeteoFallback(
        hasValidCoords ? { lat: latRaw, lng: lngRaw } : null,
        cityParam || 'Madrid',
        lang,
        usedCurrentLocation
      );

      if (fallbackWeather) {
        return res.json(fallbackWeather);
      }

      return res.status(503).json({
        error: { status: 'UNAVAILABLE', message: 'Unable to fetch current weather conditions.' },
      });
    } catch (err) {
      console.error('Weather API route error:', err);
      return res.status(500).json({
        error: { status: 'INTERNAL', message: 'Unexpected weather lookup error.' },
      });
    }
  });

  app.get('/api/trip-weather', async (req, res) => {
    const lang = normalizeLang(req.query.lang);
    const destination =
      typeof req.query.destination === 'string' ? req.query.destination.trim().slice(0, 80) : '';
    const rawStart =
      typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
    const rawEnd =
      typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

    const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
    if (destination.length < 2 || !isoPattern.test(rawStart) || !isoPattern.test(rawEnd)) {
      return res.status(400).json({
        error: {
          status: 'INVALID_ARGUMENT',
          message: 'Destination, startDate, and endDate (YYYY-MM-DD) are required.',
        },
      });
    }

    const startDate = rawStart;
    let endDate = rawEnd >= rawStart ? rawEnd : rawStart;

    // Cap evaluation range to max 31 days to avoid oversized API requests
    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T00:00:00Z`);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs - startMs > 30 * 86_400_000) {
      endDate = new Date(startMs + 30 * 86_400_000).toISOString().slice(0, 10);
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const windowMode = classifyTripWeatherWindow(startDate, endDate, todayIso);
    const apiKey = getMapsApiKey();

    try {
      let coords: { lat: number; lng: number; cityName: string } | null = null;
      if (apiKey) {
        const gGeo = await fetchGoogleForwardGeocode(destination, lang, apiKey);
        if (gGeo && 'quotaExceeded' in gGeo) {
          return res.status(429).json({
            error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Platform quota reached.' },
          });
        }
        if (gGeo) coords = gGeo;
      }

      if (!coords) {
        coords = await resolveOpenMeteoCoords(destination, lang);
      }

      if (!coords) {
        return res.status(404).json({
          error: {
            status: 'NOT_FOUND',
            message:
              lang === 'it'
                ? `Destinazione "${destination}" non trovata.`
                : lang === 'en'
                  ? `Destination "${destination}" not found.`
                  : `No se encontró el destino "${destination}".`,
          },
        });
      }

      let daily: TripDailyWeatherItem[] | null = null;
      let source: 'google' | 'open-meteo' = 'open-meteo';
      let basis: 'forecast' | 'seasonal-historical' | 'historical' = 'forecast';

      if (windowMode === 'google-forecast' && apiKey) {
        const googleDays = await fetchGoogleDailyForecast(
          coords.lat,
          coords.lng,
          startDate,
          endDate,
          lang,
          apiKey
        );
        if (googleDays && 'quotaExceeded' in googleDays) {
          return res.status(429).json({
            error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Platform quota reached.' },
          });
        }
        if (googleDays && googleDays.length > 0) {
          daily = googleDays;
          source = 'google';
          basis = 'forecast';
        }
      }

      if (!daily && (windowMode === 'google-forecast' || windowMode === 'open-meteo-forecast')) {
        daily = await fetchOpenMeteoTripDays(
          coords.lat,
          coords.lng,
          startDate,
          endDate,
          startDate,
          false,
          lang
        );
        source = 'open-meteo';
        basis = 'forecast';
      }

      if (!daily && windowMode === 'historical') {
        daily = await fetchOpenMeteoTripDays(
          coords.lat,
          coords.lng,
          startDate,
          endDate,
          startDate,
          true,
          lang
        );
        source = 'open-meteo';
        basis = 'historical';
      }

      if (!daily) {
        // Far-future dates (> 16 days): evaluate same calendar dates from last year (or 2 years back if still in future)
        let shifted = shiftDateRangeYears(startDate, endDate, -1);
        if (shifted.endDate >= todayIso) {
          shifted = shiftDateRangeYears(startDate, endDate, -2);
        }
        daily = await fetchOpenMeteoTripDays(
          coords.lat,
          coords.lng,
          shifted.startDate,
          shifted.endDate,
          startDate,
          true,
          lang
        );
        source = 'open-meteo';
        basis = 'seasonal-historical';
      }

      if (!daily || daily.length === 0) {
        return res.status(503).json({
          error: { status: 'UNAVAILABLE', message: 'Unable to evaluate weather for these dates.' },
        });
      }

      const summary = summarizeTripDailyWeather(daily, lang, basis);
      const responsePayload: TripWeatherForecast = {
        destinationName: coords.cityName || destination,
        startDate,
        endDate,
        ...summary,
        basis,
        source,
        daily,
      };
      return res.json(responsePayload);
    } catch (err) {
      console.error('Trip weather API route error:', err);
      return res.status(500).json({
        error: { status: 'INTERNAL', message: 'Unexpected trip weather evaluation error.' },
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WearWhere server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
