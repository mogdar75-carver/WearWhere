import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { Request, Response } from 'express';
import type {
  CatVtonErrorCode,
  CatVtonRequestPayload,
  CatVtonTryOnErrorResponse,
  CatVtonTryOnResponse,
  NanoBananaGarmentInput,
  NanoBananaImageSize,
} from '../types/tryon.ts';
import {
  clampInferenceParams,
  computeExponentialBackoffMs,
  extractRawErrorMessage,
  MAX_IMAGE_BYTES,
  validateTryOnImageInput,
  type ValidatedTryOnImage,
} from './catvton-service.ts';

export const NANO_BANANA_MODEL = 'gemini-nano-banana-2.1';
export const NANO_BANANA_ASPECT_RATIO = '3:4';
export const NANO_BANANA_DEFAULT_IMAGE_SIZE: NanoBananaImageSize = '1K';
export const NANO_BANANA_MAX_RETRIES = 2;
export const NANO_BANANA_TIMEOUT_MS = 45_000;

interface InlineImagePart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

export type NanoBananaTextPart = { text: string };
export type NanoBananaContentPart = InlineImagePart | NanoBananaTextPart;

export interface NanoBananaAiClientLike {
  models: {
    generateContent: (params: GenerateContentParameters) => Promise<GenerateContentResponse>;
  };
}

export interface NanoBananaServiceOptions {
  apiKey?: string;
  maxRetries?: number;
  baseBackoffMs?: number;
  timeoutMs?: number;
  createAiClient?: (apiKey: string) => NanoBananaAiClientLike;
  fetchRemoteImage?: (url: string) => Promise<InlineImagePart>;
}

interface ClassifiedNanoBananaError {
  code: CatVtonErrorCode;
  httpStatus: number;
  retryable: boolean;
  message: string;
  retryAfterSeconds?: number;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getDefaultGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function defaultCreateAiClient(apiKey: string): NanoBananaAiClientLike {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function defaultFetchRemoteImage(url: string): Promise<InlineImagePart> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Unable to fetch image URL (HTTP ${response.status}).`);
    }
    const contentTypeHeader = response.headers.get('content-type') || 'image/jpeg';
    const mimeType = contentTypeHeader.split(';')[0]?.trim().toLowerCase() || 'image/jpeg';
    if (!/^image\/(?:jpeg|jpg|png|webp)$/i.test(mimeType)) {
      throw new Error('Unsupported remote image content type.');
    }
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      throw new Error('Remote image exceeds allowed size bounds.');
    }
    return {
      inlineData: {
        mimeType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
        data: Buffer.from(arrayBuffer).toString('base64'),
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

async function toInlineImagePart(
  validated: ValidatedTryOnImage,
  fetchRemote: (url: string) => Promise<InlineImagePart>
): Promise<InlineImagePart> {
  if (validated.kind === 'https-url') {
    return fetchRemote(validated.url);
  }
  return {
    inlineData: {
      mimeType: validated.mimeType,
      data: validated.buffer.toString('base64'),
    },
  };
}

export function sanitizeNanoBananaPrompt(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 400);
}

export function normalizeImageSize(raw: unknown): NanoBananaImageSize {
  return raw === '2K' ? '2K' : NANO_BANANA_DEFAULT_IMAGE_SIZE;
}

export function buildNanoBananaTryOnPrompt(params: {
  garmentName?: string;
  garmentCategory?: string;
  lookTitle?: string;
  extraGarments?: NanoBananaGarmentInput[];
  customPrompt?: string;
  isEditMode: boolean;
}): string {
  const cleanCustomPrompt = sanitizeNanoBananaPrompt(params.customPrompt);
  const primaryDesc = [
    params.garmentName?.trim() || 'selected garment',
    params.garmentCategory ? `(${params.garmentCategory})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const extraDescriptions = (params.extraGarments ?? [])
    .slice(0, 3)
    .map((g, idx) => {
      const parts = [g.name?.trim() || `Item ${idx + 2}`, g.category, g.color, g.fabric]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim());
      return parts.join(' · ');
    })
    .filter(Boolean);

  if (params.isEditMode) {
    return [
      'You are an editorial virtual try-on & fashion photo editor.',
      'Image 1 is the current virtual try-on result to edit. Keep the same person (identical face, skin tone, hair, expression, body proportions), posture, and natural background lighting unless specifically instructed otherwise.',
      `Reference garment(s): ${[primaryDesc, ...extraDescriptions].join('; ')}.`,
      cleanCustomPrompt
        ? `Apply this exact styling/editing instruction from the user: "${cleanCustomPrompt}".`
        : 'Refine garment drape, realistic fabric folds, natural shadows, and clean fit.',
      'Output a single photorealistic 3:4 portrait fashion photograph with crisp textile detail and zero artifacts.',
    ].join(' ');
  }

  return [
    'You are an expert photorealistic virtual try-on fashion studio.',
    'Image 1 shows the base person. Preserve the exact identity of the person in Image 1: keep their exact face, facial features, hair, skin tone, body build, pose, hands, and background setting.',
    `Dress the person naturally in the garment(s) shown in the reference garment image(s): ${primaryDesc}${
      extraDescriptions.length > 0 ? `, paired with ${extraDescriptions.join('; ')}` : ''
    }.`,
    'Match the exact fabric texture, color, print, buttons, seams, and garment silhouette of the reference clothing items, with realistic draping, shadows, and natural perspective over the person.',
    cleanCustomPrompt
      ? `Additional user styling instruction: "${cleanCustomPrompt}".`
      : 'Ensure a clean, realistic editorial fit with balanced proportions.',
    'Return one seamless photorealistic 3:4 vertical portrait image without watermarks, split frames, collages, or text overlays.',
  ].join(' ');
}

/**
 * Iterates through all response parts (never assuming part[0] is the image)
 * and extracts the generated image as a data URL plus any optional model note.
 */
export function extractNanoBananaImageResult(response: GenerateContentResponse): {
  imageUrl: string | null;
  assistantNote: string;
} {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  let imageUrl: string | null = null;
  const textNotes: string[] = [];

  for (const part of parts) {
    if (!imageUrl && part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png';
      imageUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (typeof part.text === 'string' && part.text.trim()) {
      textNotes.push(part.text.trim());
    }
  }

  return {
    imageUrl,
    assistantNote: textNotes.join(' ').slice(0, 240),
  };
}

export function classifyNanoBananaError(err: unknown): ClassifiedNanoBananaError {
  const raw = extractRawErrorMessage(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    return {
      code: 'API_KEY_INVALID',
      httpStatus: 403,
      retryable: false,
      message:
        'Nano Banana requires a valid billing-enabled Gemini API key. Check your key in Settings > Secrets.',
    };
  }

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('429')
  ) {
    return {
      code: 'RATE_LIMITED',
      httpStatus: 429,
      retryable: true,
      retryAfterSeconds: 60,
      message:
        'Nano Banana quota limit reached. Select a billing-enabled API key in Settings > Secrets or try again shortly.',
    };
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return {
      code: 'ZEROGPU_TIMEOUT',
      httpStatus: 504,
      retryable: true,
      message: 'Nano Banana image generation timed out. Please retry.',
    };
  }

  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('fetch failed') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound')
  ) {
    return {
      code: 'SPACE_UNAVAILABLE',
      httpStatus: 503,
      retryable: true,
      message: 'Nano Banana service is temporarily busy. Please try again in a moment.',
    };
  }

  return {
    code: 'GENERATION_FAILED',
    httpStatus: 502,
    retryable: true,
    message: 'Nano Banana could not render this look. Try adjusting your photo or prompt and retry.',
  };
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Nano Banana request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Generates or edits a virtual try-on look server-side using `gemini-nano-banana-2.1`.
 */
export async function generateNanoBananaTryOn(
  payload: CatVtonRequestPayload,
  options: NanoBananaServiceOptions = {}
): Promise<{ httpStatus: number; body: CatVtonTryOnResponse }> {
  const validatedPerson = validateTryOnImageInput(payload.personImage);
  const validatedGarment = validateTryOnImageInput(payload.garmentImage);
  const validatedEditBase = payload.editBaseImage
    ? validateTryOnImageInput(payload.editBaseImage)
    : null;

  if (!validatedPerson || !validatedGarment) {
    return {
      httpStatus: 400,
      body: {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Provide valid personImage and garmentImage (HTTPS URL, asset, or base64 image).',
          retryable: false,
        },
      },
    };
  }

  if (payload.editBaseImage && !validatedEditBase) {
    return {
      httpStatus: 400,
      body: {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Invalid base image provided for Nano Banana editing.',
          retryable: false,
        },
      },
    };
  }

  const apiKey = (options.apiKey ?? getDefaultGeminiApiKey()).trim();
  if (!apiKey) {
    return {
      httpStatus: 503,
      body: {
        ok: false,
        error: {
          code: 'API_KEY_MISSING',
          message:
            'GEMINI_API_KEY is not configured on the server. Add your paid API key in Settings > Secrets.',
          retryable: false,
        },
      },
    };
  }

  const params = clampInferenceParams({
    numInferenceSteps: payload.numInferenceSteps,
    guidanceScale: payload.guidanceScale,
    seed: payload.seed,
    clothType: payload.clothType,
    garmentCategory: payload.garmentCategory,
  });

  const extraList = Array.isArray(payload.extraGarments)
    ? payload.extraGarments.slice(0, 3)
    : [];
  const validatedExtras: Array<{ meta: NanoBananaGarmentInput; validated: ValidatedTryOnImage }> = [];
  for (const extra of extraList) {
    if (!extra || typeof extra.image !== 'string') continue;
    const validExtra = validateTryOnImageInput(extra.image);
    if (validExtra) {
      validatedExtras.push({ meta: extra, validated: validExtra });
    }
  }

  const fetchRemote = options.fetchRemoteImage ?? defaultFetchRemoteImage;
  const createClient = options.createAiClient ?? defaultCreateAiClient;
  const maxRetries = Math.max(0, options.maxRetries ?? NANO_BANANA_MAX_RETRIES);
  const baseBackoffMs = options.baseBackoffMs ?? 1200;
  const timeoutMs = options.timeoutMs ?? NANO_BANANA_TIMEOUT_MS;
  const imageSize = normalizeImageSize(payload.imageSize);
  const isEditMode = Boolean(validatedEditBase && sanitizeNanoBananaPrompt(payload.customPrompt));
  const startedAt = Date.now();

  let parts: NanoBananaContentPart[];
  try {
    const primaryTarget = isEditMode && validatedEditBase ? validatedEditBase : validatedPerson;
    const basePart = await toInlineImagePart(primaryTarget, fetchRemote);
    const garmentPart = await toInlineImagePart(validatedGarment, fetchRemote);
    const extraParts = await Promise.all(
      validatedExtras.map((entry) => toInlineImagePart(entry.validated, fetchRemote))
    );

    const promptText = buildNanoBananaTryOnPrompt({
      garmentName: payload.garmentName,
      garmentCategory: payload.garmentCategory,
      lookTitle: payload.lookTitle,
      extraGarments: validatedExtras.map((e) => e.meta),
      customPrompt: payload.customPrompt,
      isEditMode,
    });

    parts = [basePart, garmentPart, ...extraParts, { text: promptText }];
  } catch {
    return {
      httpStatus: 400,
      body: {
        ok: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Unable to load one of the selected images for Nano Banana.',
          retryable: false,
        },
      },
    };
  }

  const ai = createClient(apiKey);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await runWithTimeout(
        ai.models.generateContent({
          model: NANO_BANANA_MODEL,
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: NANO_BANANA_ASPECT_RATIO,
              imageSize,
            },
          },
        }),
        timeoutMs
      );

      const extracted = extractNanoBananaImageResult(response);
      if (!extracted.imageUrl) {
        throw new Error('Nano Banana did not return an output image.');
      }

      return {
        httpStatus: 200,
        body: {
          ok: true,
          imageUrl: extracted.imageUrl,
          engine: 'nano-banana',
          model: NANO_BANANA_MODEL,
          ...(extracted.assistantNote ? { assistantNote: extracted.assistantNote } : {}),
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
      const classified = classifyNanoBananaError(err);

      if (!classified.retryable || classified.code === 'RATE_LIMITED' || attempt >= maxRetries) {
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

      await sleepMs(computeExponentialBackoffMs(attempt, baseBackoffMs));
    }
  }

  const finalError = classifyNanoBananaError(lastError);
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
 * Express route handler for `POST /api/tryon` powered by Nano Banana (`gemini-nano-banana-2.1`).
 */
export async function handleNanoBananaTryOnRoute(req: Request, res: Response): Promise<Response> {
  try {
    const body = (req.body ?? {}) as Partial<CatVtonRequestPayload>;
    const result = await generateNanoBananaTryOn({
      personImage: typeof body.personImage === 'string' ? body.personImage : '',
      garmentImage: typeof body.garmentImage === 'string' ? body.garmentImage : '',
      garmentName: typeof body.garmentName === 'string' ? body.garmentName.slice(0, 120) : undefined,
      garmentCategory:
        typeof body.garmentCategory === 'string' ? body.garmentCategory.slice(0, 60) : undefined,
      lookTitle: typeof body.lookTitle === 'string' ? body.lookTitle.slice(0, 120) : undefined,
      extraGarments: Array.isArray(body.extraGarments) ? body.extraGarments.slice(0, 3) : undefined,
      customPrompt: typeof body.customPrompt === 'string' ? body.customPrompt : undefined,
      editBaseImage: typeof body.editBaseImage === 'string' ? body.editBaseImage : undefined,
      imageSize: body.imageSize,
      language: body.language,
      clothType: body.clothType,
      numInferenceSteps: body.numInferenceSteps,
      guidanceScale: body.guidanceScale,
      seed: body.seed,
    });

    return res.status(result.httpStatus).json(result.body);
  } catch (err) {
    const classified = classifyNanoBananaError(err);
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
