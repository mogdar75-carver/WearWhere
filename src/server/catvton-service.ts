/**
 * CatVTON Virtual Try-On Backend Service (`zhengchong/CatVTON` via `@gradio/client`).
 *
 * Installation instructions:
 *   npm install @gradio/client
 *
 * Optional environment variable (server-side only):
 *   HF_TOKEN=hf_...   (Hugging Face token to improve ZeroGPU queue priority)
 */

import { Client, handle_file } from '@gradio/client';
import type { Request, Response } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  CatVtonClothType,
  CatVtonErrorCode,
  CatVtonInferenceParams,
  CatVtonRequestPayload,
  CatVtonTryOnErrorResponse,
  CatVtonTryOnResponse,
  GradioFileOutput,
} from '../types/tryon.ts';

export const CATVTON_SPACE_ID = 'zhengchong/CatVTON';
export const CATVTON_FALLBACK_SPACE_ID = 'multimodalart/CatVTON-zerogpu';
export const CATVTON_ENDPOINT = '/tryon';
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const DEFAULT_QUEUE_TIMEOUT_MS = 22_000;
export const DEFAULT_TOTAL_BUDGET_MS = 48_000;
export const DEFAULT_MAX_RETRIES = 2;

export const DEFAULT_CATVTON_PARAMS: CatVtonInferenceParams = {
  numInferenceSteps: 30,
  guidanceScale: 2.5,
  seed: 42,
  clothType: 'upper',
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_PUBLIC_ASSETS_DIR = path.resolve(__dirname, '..', '..', 'public', 'assets');

export type ValidatedTryOnImage =
  | { kind: 'https-url'; url: string }
  | { kind: 'data-url'; mimeType: string; buffer: Buffer }
  | { kind: 'local-asset'; filePath: string; mimeType: string; buffer: Buffer };

interface ClassifiedCatVtonError {
  code: CatVtonErrorCode;
  httpStatus: number;
  retryable: boolean;
  message: string;
  retryAfterSeconds?: number;
}

function isPrivateOrLoopbackIp(hostname: string): boolean {
  const cleanHost = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    cleanHost === 'localhost' ||
    cleanHost === '0.0.0.0' ||
    cleanHost === '::1' ||
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(cleanHost);
  if (ipVersion === 4) {
    const octets = cleanHost.split('.').map((n) => Number.parseInt(n, 10));
    if (octets.length !== 4 || octets.some((o) => Number.isNaN(o))) return true;
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (ipVersion === 6) {
    if (
      cleanHost === '::1' ||
      cleanHost === '::' ||
      cleanHost.startsWith('fc') ||
      cleanHost.startsWith('fd') ||
      cleanHost.startsWith('fe80') ||
      cleanHost.startsWith('::ffff:127.') ||
      cleanHost.startsWith('::ffff:10.') ||
      cleanHost.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Validates and normalizes an incoming person or garment image source.
 * Accepts HTTPS public URLs, base64 image data URLs, or confined `/assets/...` files.
 */
export function validateTryOnImageInput(
  raw: unknown,
  allowedAssetsDir: string = DEFAULT_PUBLIC_ASSETS_DIR
): ValidatedTryOnImage | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Base64 image data URL
  const dataMatch = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    trimmed
  );
  if (dataMatch) {
    const mimeType =
      dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
    const buffer = Buffer.from(dataMatch[2], 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return null;
    }
    return { kind: 'data-url', mimeType, buffer };
  }

  // 2. Confined local static asset under `/assets/...`
  if (trimmed.startsWith('/assets/')) {
    const resolvedAssetsDir = path.resolve(allowedAssetsDir);
    const relativeSubpath = trimmed.replace(/^\/assets\//, '');
    const candidatePath = path.resolve(resolvedAssetsDir, relativeSubpath);
    if (!candidatePath.startsWith(`${resolvedAssetsDir}${path.sep}`)) {
      return null;
    }
    try {
      if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
        return null;
      }
      const buffer = fs.readFileSync(candidatePath);
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
        return null;
      }
      const ext = path.extname(candidatePath).toLowerCase();
      const mimeType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : 'image/jpeg';
      return { kind: 'local-asset', filePath: candidatePath, mimeType, buffer };
    } catch {
      return null;
    }
  }

  // 3. Public HTTPS URL (with strict SSRF host validation)
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || isPrivateOrLoopbackIp(parsed.hostname)) return null;
    return { kind: 'https-url', url: parsed.toString() };
  } catch {
    return null;
  }
}

export function mapGarmentCategoryToClothType(category?: string): CatVtonClothType {
  const normalized = (category ?? '').trim().toLowerCase();
  if (/inferior|pantal|falda|skirt|short|jeans|trouser|lower/.test(normalized)) {
    return 'lower';
  }
  if (/vestid|dress|mono|jumpsuit|overall/.test(normalized)) {
    return 'overall';
  }
  return 'upper';
}

export function clampInferenceParams(
  raw: Partial<CatVtonInferenceParams> & { garmentCategory?: string }
): CatVtonInferenceParams {
  const stepsRaw = Number(raw.numInferenceSteps);
  const numInferenceSteps = Number.isFinite(stepsRaw)
    ? Math.max(10, Math.min(50, Math.round(stepsRaw)))
    : DEFAULT_CATVTON_PARAMS.numInferenceSteps;

  const guidanceRaw = Number(raw.guidanceScale);
  const guidanceScale = Number.isFinite(guidanceRaw)
    ? Math.max(1.0, Math.min(10.0, Math.round(guidanceRaw * 10) / 10))
    : DEFAULT_CATVTON_PARAMS.guidanceScale;

  const seedRaw = Number(raw.seed);
  const seed = Number.isFinite(seedRaw)
    ? Math.max(0, Math.min(2_147_483_647, Math.round(seedRaw)))
    : DEFAULT_CATVTON_PARAMS.seed;

  const clothType: CatVtonClothType =
    raw.clothType === 'upper' || raw.clothType === 'lower' || raw.clothType === 'overall'
      ? raw.clothType
      : mapGarmentCategoryToClothType(raw.garmentCategory);

  return {
    numInferenceSteps,
    guidanceScale,
    seed,
    clothType,
  };
}

export function computeExponentialBackoffMs(attempt: number, baseDelayMs = 1500): number {
  const clampedAttempt = Math.max(0, Math.floor(attempt));
  return baseDelayMs * 2 ** clampedAttempt;
}

export function extractRawErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'object' && err !== null) {
    const record = err as { message?: unknown; title?: unknown; error?: unknown };
    const parts = [record.title, record.message, record.error]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());
    if (parts.length > 0) {
      return parts.join(': ');
    }
    try {
      return JSON.stringify(err);
    } catch {
      return String(err);
    }
  }
  return String(err);
}

export function classifyCatVtonError(err: unknown): ClassifiedCatVtonError {
  const raw = extractRawErrorMessage(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('gpu quota') ||
    lower.includes('exceeded your gpu') ||
    lower.includes('exceeded your zerogpu') ||
    lower.includes('zerogpu quota') ||
    lower.includes('quota exceeded') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('429')
  ) {
    const retryMatch = /(\d+)\s*(?:s|sec|seconds|minutos|minutes)/i.exec(raw);
    const retryAfterSeconds = retryMatch ? Number.parseInt(retryMatch[1], 10) : 60;
    return {
      code: 'RATE_LIMITED',
      httpStatus: 429,
      retryable: true,
      retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : 60,
      message:
        'Hugging Face ZeroGPU reached its temporary free rate limit. Please wait a moment and retry.',
    };
  }

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('cold-start') ||
    lower.includes('queue') ||
    lower.includes('aborted')
  ) {
    return {
      code: 'ZEROGPU_TIMEOUT',
      httpStatus: 504,
      retryable: true,
      message:
        'CatVTON ZeroGPU cold-start queue took too long to respond (15–40s wake-up). Please retry.',
    };
  }

  if (
    lower.includes('sleeping') ||
    lower.includes('paused') ||
    lower.includes('building') ||
    lower.includes('space_error') ||
    lower.includes('space is in error') ||
    lower.includes('could not resolve app config') ||
    lower.includes('runtime_error') ||
    lower.includes('503') ||
    lower.includes('fetch failed') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound')
  ) {
    return {
      code: 'SPACE_UNAVAILABLE',
      httpStatus: 503,
      retryable: true,
      message:
        'The public CatVTON Hugging Face Space is currently restarting or unavailable. Please try again shortly.',
    };
  }

  return {
    code: 'GENERATION_FAILED',
    httpStatus: 502,
    retryable: true,
    message: 'Unable to generate virtual try-on look right now. Please try again.',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Safely extracts the output image URL (or base64 data URI) from a Gradio `/tryon` response.
 */
export function extractGradioOutputImageUrl(
  data: unknown,
  spaceRootUrl = 'https://zhengchong-catvton.hf.space'
): string | null {
  const candidates: unknown[] = Array.isArray(data) ? data : [data];

  for (const entry of candidates) {
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (
        trimmed.startsWith('https://') ||
        trimmed.startsWith('data:image/')
      ) {
        return trimmed;
      }
    } else if (isRecord(entry)) {
      const fileObj = entry as GradioFileOutput;
      if (typeof fileObj.url === 'string' && fileObj.url.startsWith('https://')) {
        return fileObj.url;
      }
      if (typeof fileObj.data === 'string' && fileObj.data.startsWith('data:image/')) {
        return fileObj.data;
      }
      if (typeof fileObj.path === 'string' && fileObj.path.trim()) {
        const cleanRoot = spaceRootUrl.replace(/\/+$/, '');
        const cleanPath = fileObj.path.replace(/^\/+/, '');
        return `${cleanRoot}/gradio_api/file=${cleanPath}`;
      }
    }
  }

  return null;
}

function toGradioFileInput(image: ValidatedTryOnImage): ReturnType<typeof handle_file> {
  if (image.kind === 'https-url') {
    return handle_file(image.url);
  }
  const uint8 = new Uint8Array(image.buffer);
  const blob = new Blob([uint8], { type: image.mimeType });
  return handle_file(blob);
}

type GradioApiInfo = Awaited<ReturnType<Client['view_api']>>;
type GradioEndpointInfo = GradioApiInfo['named_endpoints'][string];

interface GradioStreamEventLike {
  type: string;
  data?: unknown;
  stage?: string;
  message?: unknown;
  endpoint?: string;
  fn_index?: number;
}

function buildTryOnEndpointArgs(
  personInput: ReturnType<typeof handle_file>,
  garmentInput: ReturnType<typeof handle_file>,
  params: CatVtonInferenceParams,
  endpointInfo?: GradioEndpointInfo
): unknown[] | Record<string, unknown> {
  // Inspect zhengchong/CatVTON endpoint metadata when available to match ImageEditor vs Image inputs
  const firstParam = endpointInfo?.parameters?.[0];
  const usesImageEditor =
    firstParam?.component?.toLowerCase().includes('imageeditor') ||
    firstParam?.python_type?.type?.toLowerCase().includes('editor') ||
    firstParam?.parameter_name === 'person_image';

  const personValue: unknown = usesImageEditor
    ? { background: personInput, layers: [], composite: null }
    : personInput;

  if (endpointInfo?.parameters && endpointInfo.parameters.length > 0) {
    const mapped: Record<string, unknown> = {};
    for (let i = 0; i < endpointInfo.parameters.length; i += 1) {
      const paramMeta = endpointInfo.parameters[i];
      const key = paramMeta.parameter_name;
      if (!key) continue;

      const lowerKey = key.toLowerCase();
      if (i === 0 || lowerKey.includes('person') || lowerKey.includes('human') || lowerKey.includes('init')) {
        mapped[key] =
          paramMeta.component?.toLowerCase().includes('imageeditor')
            ? { background: personInput, layers: [], composite: null }
            : personInput;
      } else if (i === 1 || lowerKey.includes('cloth_img') || lowerKey.includes('garment') || lowerKey === 'cloth_image') {
        mapped[key] = garmentInput;
      } else if (lowerKey.includes('cloth_type') || lowerKey.includes('category')) {
        mapped[key] = params.clothType;
      } else if (lowerKey.includes('step')) {
        mapped[key] = params.numInferenceSteps;
      } else if (lowerKey.includes('guidance') || lowerKey.includes('cfg')) {
        mapped[key] = params.guidanceScale;
      } else if (lowerKey.includes('seed')) {
        mapped[key] = params.seed;
      } else if (lowerKey.includes('show_type')) {
        mapped[key] = 'result only';
      }
    }
    if (Object.keys(mapped).length >= 2) {
      return mapped;
    }
  }

  // Canonical `/tryon` positional parameters for `zhengchong/CatVTON`
  return [
    personValue,
    garmentInput,
    params.clothType,
    params.numInferenceSteps,
    params.guidanceScale,
    params.seed,
    'result only',
  ];
}

function resolveEndpointTarget(
  apiInfo: GradioApiInfo | undefined
): { key: string; info?: GradioEndpointInfo } {
  const named = apiInfo?.named_endpoints ?? {};
  if (named[CATVTON_ENDPOINT]) {
    return { key: CATVTON_ENDPOINT, info: named[CATVTON_ENDPOINT] };
  }
  if (named['/submit_function']) {
    return { key: '/submit_function', info: named['/submit_function'] };
  }
  const firstEntry = Object.entries(named)[0];
  if (firstEntry) {
    return { key: firstEntry[0], info: firstEntry[1] };
  }
  return { key: CATVTON_ENDPOINT, info: undefined };
}

function getServerHfToken(): `hf_${string}` | undefined {
  const token = (process.env.HF_TOKEN || '').trim();
  if (token.startsWith('hf_')) {
    return token as `hf_${string}`;
  }
  return undefined;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export interface CatVtonClientLike {
  config?: { root?: string };
  view_api: () => Promise<GradioApiInfo>;
  submit: (
    endpoint: string | number,
    data?: unknown[] | Record<string, unknown>,
    event_data?: unknown,
    trigger_id?: number | null,
    all_events?: boolean
  ) => AsyncIterable<GradioStreamEventLike> & { cancel?: () => Promise<void> };
  close?: () => void;
}

export interface CatVtonServiceOptions {
  queueTimeoutMs?: number;
  totalBudgetMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
  fallbackSpaceIds?: string[];
  connectClient?: (spaceId: string) => Promise<CatVtonClientLike>;
}

async function runSingleAttemptWithTimeout(
  client: CatVtonClientLike,
  endpointKey: string,
  args: unknown[] | Record<string, unknown>,
  timeoutMs: number
): Promise<unknown> {
  // Pass all_events = true (5th arg) so Gradio emits status error events (e.g. ZeroGPU quota)
  const submission = client.submit(endpointKey, args, null, null, true);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const execution = (async (): Promise<unknown> => {
    let payloadData: unknown = null;
    for await (const event of submission) {
      if (event.type === 'data') {
        payloadData = event.data;
        return payloadData;
      }
      if (event.type === 'status' && event.stage === 'error') {
        const msg = extractRawErrorMessage(event) || 'ZeroGPU prediction status error';
        throw new Error(msg);
      }
    }
    return payloadData;
  })();

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      if (typeof submission.cancel === 'function') {
        void submission.cancel().catch(() => {});
      }
      reject(new Error(`ZeroGPU cold-start queue timeout after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([execution, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Executes virtual try-on generation against Hugging Face Space `zhengchong/CatVTON`
 * (with fallback to `multimodalart/CatVTON-zerogpu` if the primary Space is down/503),
 * cold-start queue timeouts, and exponential backoff retries (max 2 retries).
 */
export async function generateCatVtonTryOn(
  payload: CatVtonRequestPayload,
  options: CatVtonServiceOptions = {}
): Promise<{ httpStatus: number; body: CatVtonTryOnResponse }> {
  const validatedPerson = validateTryOnImageInput(payload.personImage);
  const validatedGarment = validateTryOnImageInput(payload.garmentImage);

  if (!validatedPerson || !validatedGarment) {
    const errBody: CatVtonTryOnErrorResponse = {
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'Provide valid personImage and garmentImage (HTTPS URL, asset, or base64 image).',
        retryable: false,
      },
    };
    return { httpStatus: 400, body: errBody };
  }

  const params = clampInferenceParams({
    numInferenceSteps: payload.numInferenceSteps,
    guidanceScale: payload.guidanceScale,
    seed: payload.seed,
    clothType: payload.clothType,
    garmentCategory: payload.garmentCategory,
  });

  const maxRetries = Math.max(0, options.maxRetries ?? DEFAULT_MAX_RETRIES);
  const queueTimeoutMs = options.queueTimeoutMs ?? DEFAULT_QUEUE_TIMEOUT_MS;
  const totalBudgetMs = options.totalBudgetMs ?? DEFAULT_TOTAL_BUDGET_MS;
  const baseBackoffMs = options.baseBackoffMs ?? 1500;
  const startedAt = Date.now();

  const candidateSpaces = Array.from(
    new Set([CATVTON_SPACE_ID, ...(options.fallbackSpaceIds ?? [CATVTON_FALLBACK_SPACE_ID])])
  );

  const connectClient =
    options.connectClient ??
    (async (spaceId: string): Promise<CatVtonClientLike> => {
      const token = getServerHfToken();
      return Client.connect(spaceId, {
        ...(token ? { token } : {}),
        events: ['data', 'status'],
      });
    });

  let lastError: unknown = null;
  let spaceIndex = 0;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const elapsedMs = Date.now() - startedAt;
    const remainingBudgetMs = totalBudgetMs - elapsedMs;
    if (attempt > 0 && remainingBudgetMs <= 2500) {
      break;
    }

    const activeSpaceId = candidateSpaces[Math.min(spaceIndex, candidateSpaces.length - 1)];
    const attemptTimeoutMs = Math.min(queueTimeoutMs, Math.max(2500, remainingBudgetMs));
    let client: CatVtonClientLike | null = null;

    try {
      client = await connectClient(activeSpaceId);
      const apiInfo = await client.view_api().catch(() => undefined);
      const endpointTarget = resolveEndpointTarget(apiInfo);
      const args = buildTryOnEndpointArgs(
        toGradioFileInput(validatedPerson),
        toGradioFileInput(validatedGarment),
        params,
        endpointTarget.info
      );

      const resultData = await runSingleAttemptWithTimeout(
        client,
        endpointTarget.key,
        args,
        attemptTimeoutMs
      );
      const imageUrl = extractGradioOutputImageUrl(resultData, client.config?.root);

      if (!imageUrl) {
        throw new Error('CatVTON did not return a valid output image.');
      }

      return {
        httpStatus: 200,
        body: {
          ok: true,
          imageUrl,
          seed: params.seed,
          numInferenceSteps: params.numInferenceSteps,
          guidanceScale: params.guidanceScale,
          clothType: params.clothType,
          durationMs: Date.now() - startedAt,
          attempts: attempt + 1,
        },
      };
    } catch (err) {
      lastError = err;
      const classified = classifyCatVtonError(err);

      // If the primary Space is returning 503/RUNTIME_ERROR and a fallback Space exists, switch immediately
      if (
        classified.code === 'SPACE_UNAVAILABLE' &&
        spaceIndex + 1 < candidateSpaces.length &&
        attempt < maxRetries
      ) {
        spaceIndex += 1;
        continue;
      }

      // ZeroGPU rate limit should surface immediately so the user gets clear retry feedback
      if (classified.code === 'RATE_LIMITED' || !classified.retryable || attempt >= maxRetries) {
        return {
          httpStatus: classified.httpStatus,
          body: {
            ok: false,
            error: {
              code: classified.code,
              message: classified.message,
              retryable: classified.retryable,
              retryAfterSeconds: classified.retryAfterSeconds,
            },
          },
        };
      }

      const delay = Math.min(
        computeExponentialBackoffMs(attempt, baseBackoffMs),
        Math.max(0, totalBudgetMs - (Date.now() - startedAt) - 3000)
      );
      if (delay > 0) {
        await sleepMs(delay);
      }
    } finally {
      if (client && typeof client.close === 'function') {
        try {
          client.close();
        } catch {
          // Ignore stream teardown errors
        }
      }
    }
  }

  const finalError = classifyCatVtonError(lastError);
  return {
    httpStatus: finalError.httpStatus,
    body: {
      ok: false,
      error: {
        code: finalError.code,
        message: finalError.message,
        retryable: finalError.retryable,
        retryAfterSeconds: finalError.retryAfterSeconds,
      },
    },
  };
}

/**
 * Express route handler for `POST /api/tryon`.
 */
export async function handleCatVtonTryOnRoute(req: Request, res: Response): Promise<Response> {
  try {
    const body = (req.body ?? {}) as Partial<CatVtonRequestPayload>;
    const result = await generateCatVtonTryOn({
      personImage: typeof body.personImage === 'string' ? body.personImage : '',
      garmentImage: typeof body.garmentImage === 'string' ? body.garmentImage : '',
      garmentName: typeof body.garmentName === 'string' ? body.garmentName.slice(0, 120) : undefined,
      garmentCategory:
        typeof body.garmentCategory === 'string' ? body.garmentCategory.slice(0, 60) : undefined,
      clothType: body.clothType,
      numInferenceSteps: body.numInferenceSteps,
      guidanceScale: body.guidanceScale,
      seed: body.seed,
    });

    return res.status(result.httpStatus).json(result.body);
  } catch (err) {
    const classified = classifyCatVtonError(err);
    return res.status(classified.httpStatus).json({
      ok: false,
      error: {
        code: classified.code,
        message: classified.message,
        retryable: classified.retryable,
        retryAfterSeconds: classified.retryAfterSeconds,
      },
    } satisfies CatVtonTryOnErrorResponse);
  }
}
