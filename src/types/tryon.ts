/**
 * Strict TypeScript definitions for the Nano Banana (`gemini-nano-banana-2.1`)
 * Virtual Try-On & Image Editing Studio workflow.
 */

export type CatVtonClothType = 'upper' | 'lower' | 'overall';
export type NanoBananaImageSize = '1K' | '2K';

export type TryOnStudioStatus =
  | 'idle'
  | 'uploading'
  | 'generating'
  | 'success'
  | 'error';

export type TryOnProgressStage =
  | 'analyzing_garment'
  | 'running_diffusion'
  | 'finalizing_look';

export interface NanoBananaGarmentInput {
  image: string;
  name?: string;
  category?: string;
  color?: string;
  fabric?: string;
}

export interface CatVtonInferenceParams {
  numInferenceSteps: number;
  guidanceScale: number;
  seed: number;
  clothType: CatVtonClothType;
}

export interface CatVtonRequestPayload {
  /** HTTPS URL, `/assets/...` static path, or base64 data URL of the person photo */
  personImage: string;
  /** HTTPS URL, `/assets/...` static path, or base64 data URL of the primary garment photo */
  garmentImage: string;
  /** Optional display name of the selected garment */
  garmentName?: string;
  /** Optional garment category to infer outfit region */
  garmentCategory?: string;
  /** Optional look title */
  lookTitle?: string;
  /** Optional additional garments in the look (max 3 extra pieces) */
  extraGarments?: NanoBananaGarmentInput[];
  /** Optional user text prompt to style or edit the generated try-on image with Nano Banana */
  customPrompt?: string;
  /** Optional previously generated look image to iteratively edit with customPrompt */
  editBaseImage?: string;
  /** Optional requested resolution (`1K` default or `2K`) */
  imageSize?: NanoBananaImageSize;
  /** Optional target language (`es` | `en` | `it`) */
  language?: 'es' | 'en' | 'it';
  /** Legacy region hint */
  clothType?: CatVtonClothType;
  /** Legacy parameters retained for interface compatibility */
  numInferenceSteps?: number;
  guidanceScale?: number;
  seed?: number;
}

export type CatVtonErrorCode =
  | 'INVALID_INPUT'
  | 'API_KEY_MISSING'
  | 'API_KEY_INVALID'
  | 'ZEROGPU_TIMEOUT'
  | 'RATE_LIMITED'
  | 'SPACE_UNAVAILABLE'
  | 'GENERATION_FAILED';

export interface CatVtonTryOnSuccessResponse {
  ok: true;
  imageUrl: string;
  engine?: 'nano-banana' | 'catvton';
  model?: string;
  assistantNote?: string;
  seed: number;
  numInferenceSteps: number;
  guidanceScale: number;
  clothType: CatVtonClothType;
  durationMs: number;
  attempts: number;
}

export interface CatVtonTryOnErrorResponse {
  ok: false;
  error: {
    code: CatVtonErrorCode;
    message: string;
    retryable: boolean;
    retryAfterSeconds?: number;
  };
}

export type CatVtonTryOnResponse =
  | CatVtonTryOnSuccessResponse
  | CatVtonTryOnErrorResponse;

export interface GradioFileOutput {
  url?: string;
  path?: string;
  data?: string;
  orig_name?: string;
  mime_type?: string;
  is_file?: boolean;
}

export interface TryOnQuotaState {
  used: number;
  max: number;
  remaining: number;
}
