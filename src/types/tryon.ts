/**
 * Strict TypeScript definitions for the CatVTON Virtual Try-On Studio workflow.
 * Connects WearWhere's frontend studio with Hugging Face Space `zhengchong/CatVTON`.
 */

export type CatVtonClothType = 'upper' | 'lower' | 'overall';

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

export interface CatVtonInferenceParams {
  numInferenceSteps: number;
  guidanceScale: number;
  seed: number;
  clothType: CatVtonClothType;
}

export interface CatVtonRequestPayload {
  /** HTTPS URL, `/assets/...` static path, or base64 data URL of the person photo */
  personImage: string;
  /** HTTPS URL, `/assets/...` static path, or base64 data URL of the garment photo */
  garmentImage: string;
  /** Optional display name of the selected garment */
  garmentName?: string;
  /** Optional garment category to auto-infer CatVTON cloth_type */
  garmentCategory?: string;
  /** CatVTON region mask target (`upper` | `lower` | `overall`) */
  clothType?: CatVtonClothType;
  /** Number of diffusion denoising steps (default: 30) */
  numInferenceSteps?: number;
  /** Classifier-free guidance scale (default: 2.5) */
  guidanceScale?: number;
  /** Deterministic RNG seed (default: 42) */
  seed?: number;
}

export type CatVtonErrorCode =
  | 'INVALID_INPUT'
  | 'ZEROGPU_TIMEOUT'
  | 'RATE_LIMITED'
  | 'SPACE_UNAVAILABLE'
  | 'GENERATION_FAILED';

export interface CatVtonTryOnSuccessResponse {
  ok: true;
  imageUrl: string;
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
