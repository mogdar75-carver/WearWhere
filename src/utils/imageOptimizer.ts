export interface ImageOptimizationOptions {
  /** Maximum width or height in pixels (default: 1024) */
  maxWidth?: number;
  /** Output WebP compression quality from 0.1 to 1.0 (default: 0.85) */
  quality?: number;
}

export interface OptimizedImageResult {
  blob: Blob;
  previewUrl: string;
  cleanFileName: string;
}

export interface ScaledDimensions {
  width: number;
  height: number;
}

const DEFAULT_MAX_WIDTH = 1024;
const DEFAULT_QUALITY = 0.85;

/**
 * Computes proportional target dimensions bounded by maxWidth without upscaling.
 */
export function calculateScaledDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxWidth: number = DEFAULT_MAX_WIDTH
): ScaledDimensions {
  const safeW = Math.max(1, Math.round(naturalWidth));
  const safeH = Math.max(1, Math.round(naturalHeight));
  const safeMax = Math.max(64, Math.round(maxWidth));
  const longestSide = Math.max(safeW, safeH);

  if (longestSide <= safeMax) {
    return { width: safeW, height: safeH };
  }

  const ratio = safeMax / longestSide;
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

/**
 * Generates a sanitized, privacy-safe filename with an extension matching the output MIME type.
 */
export function buildCleanFileName(originalName: string, mimeType: string): string {
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const baseName = originalName
    .split(/[\\/]/)
    .pop()
    ?.replace(/\.[^.]+$/, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase()
    .slice(0, 48);

  return `${baseName || 'garment'}_scrubbed.${ext}`;
}

/**
 * Parses JPEG EXIF orientation tag (0x0112) from raw file bytes.
 * Returns values 1..8 per EXIF spec, or 1 when absent/non-JPEG.
 */
export function readJpegExifOrientation(buffer: ArrayBuffer): number {
  if (buffer.byteLength < 12) return 1;
  const view = new DataView(buffer);

  // JPEG SOI marker 0xFFD8
  if (view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }

  let offset = 2;
  const length = view.byteLength;

  while (offset + 4 <= length) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xffe1) {
      // APP1 segment: check "Exif\0\0" header
      if (offset + 8 > length) return 1;
      const segmentSize = view.getUint16(offset, false);
      const exifHeader = view.getUint32(offset + 2, false);
      if (exifHeader !== 0x45786966) {
        offset += segmentSize;
        continue;
      }

      const tiffStart = offset + 8;
      if (tiffStart + 8 > length) return 1;

      const endian = view.getUint16(tiffStart, false);
      const littleEndian = endian === 0x4949;
      if (!littleEndian && endian !== 0x4d4d) return 1;

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + firstIfdOffset;
      if (ifdStart + 2 > length) return 1;

      const entries = view.getUint16(ifdStart, littleEndian);
      for (let i = 0; i < entries; i += 1) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > length) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0112) {
          const orientation = view.getUint16(entryOffset + 8, littleEndian);
          return orientation >= 1 && orientation <= 8 ? orientation : 1;
        }
      }
      return 1;
    }

    if ((marker & 0xff00) !== 0xff00) {
      break;
    }

    if (offset + 2 > length) break;
    const size = view.getUint16(offset, false);
    if (size < 2) break;
    offset += size;
  }

  return 1;
}

function applyExifOrientationTransform(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  orientation: number,
  drawWidth: number,
  drawHeight: number
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, drawWidth, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, drawWidth, drawHeight);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, drawHeight);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, drawHeight, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, drawHeight, drawWidth);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, drawWidth);
      break;
    default:
      break;
  }
}

function loadHtmlImageFromUrl(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = objectUrl;
  });
}

function htmlCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        reject(new Error(`Canvas failed to encode ${mimeType} blob.`));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Converts a Blob to a base64 data URL (used when embedding scrubbed images into JSON payloads).
 */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to convert image blob to data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed reading optimized image blob.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Releases an object URL created by optimizeAndScrubImage to prevent memory leaks.
 */
export function revokeOptimizedPreviewUrl(previewUrl: string): void {
  if (
    typeof URL !== 'undefined' &&
    typeof URL.revokeObjectURL === 'function' &&
    previewUrl.startsWith('blob:')
  ) {
    URL.revokeObjectURL(previewUrl);
  }
}

/**
 * Client-side zero-egress image optimizer & EXIF privacy scrubber.
 * - Auto-rotates using EXIF orientation
 * - Proportionally downscales to maxWidth (default 1024px)
 * - Re-renders through OffscreenCanvas/HTMLCanvasElement, stripping 100% of EXIF/GPS/camera metadata
 * - Encodes as image/webp at quality 0.85 (falls back to image/jpeg if WebP encoding is unsupported)
 * - Revokes temporary source object URLs to prevent memory leaks
 */
export async function optimizeAndScrubImage(
  file: File,
  options?: ImageOptimizationOptions
): Promise<OptimizedImageResult> {
  if (!(file instanceof Blob)) {
    throw new Error('A valid image File is required.');
  }

  const maxWidth =
    typeof options?.maxWidth === 'number' && Number.isFinite(options.maxWidth)
      ? Math.max(64, Math.min(4096, Math.round(options.maxWidth)))
      : DEFAULT_MAX_WIDTH;
  const quality =
    typeof options?.quality === 'number' && Number.isFinite(options.quality)
      ? Math.max(0.1, Math.min(1, options.quality))
      : DEFAULT_QUALITY;

  let sourceObjectUrl: string | null = null;
  let bitmap: ImageBitmap | null = null;

  try {
    let drawSource: CanvasImageSource;
    let naturalWidth: number;
    let naturalHeight: number;
    let manualOrientation = 1;

    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
        drawSource = bitmap;
        naturalWidth = bitmap.width;
        naturalHeight = bitmap.height;
        // Browser already applied EXIF orientation via imageOrientation: 'from-image'
        manualOrientation = 1;
      } catch {
        // Fallback to HTMLImageElement + manual EXIF orientation
        const buffer = await file.arrayBuffer();
        manualOrientation = readJpegExifOrientation(buffer);
        sourceObjectUrl = URL.createObjectURL(file);
        const img = await loadHtmlImageFromUrl(sourceObjectUrl);
        drawSource = img;
        naturalWidth = img.naturalWidth || img.width;
        naturalHeight = img.naturalHeight || img.height;
      }
    } else {
      const buffer = await file.arrayBuffer();
      manualOrientation = readJpegExifOrientation(buffer);
      sourceObjectUrl = URL.createObjectURL(file);
      const img = await loadHtmlImageFromUrl(sourceObjectUrl);
      drawSource = img;
      naturalWidth = img.naturalWidth || img.width;
      naturalHeight = img.naturalHeight || img.height;
    }

    const rotatedDimensions = manualOrientation >= 5 && manualOrientation <= 8;
    const orientedW = rotatedDimensions ? naturalHeight : naturalWidth;
    const orientedH = rotatedDimensions ? naturalWidth : naturalHeight;
    const scaled = calculateScaledDimensions(orientedW, orientedH, maxWidth);

    // Canvas pixel dimensions match the final oriented & scaled image
    const canvasWidth = scaled.width;
    const canvasHeight = scaled.height;
    const drawW = rotatedDimensions ? scaled.height : scaled.width;
    const drawH = rotatedDimensions ? scaled.width : scaled.height;

    let blob: Blob;

    if (
      typeof OffscreenCanvas !== 'undefined' &&
      typeof OffscreenCanvas.prototype.convertToBlob === 'function'
    ) {
      const offscreen = new OffscreenCanvas(canvasWidth, canvasHeight);
      const ctx = offscreen.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D OffscreenCanvas context.');
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (manualOrientation !== 1) {
        applyExifOrientationTransform(ctx, manualOrientation, drawW, drawH);
      }
      ctx.drawImage(drawSource, 0, 0, drawW, drawH);

      try {
        blob = await offscreen.convertToBlob({ type: 'image/webp', quality });
      } catch {
        blob = await offscreen.convertToBlob({ type: 'image/jpeg', quality });
      }
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not initialize 2D HTMLCanvasElement context.');
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (manualOrientation !== 1) {
        applyExifOrientationTransform(ctx, manualOrientation, drawW, drawH);
      }
      ctx.drawImage(drawSource, 0, 0, drawW, drawH);

      try {
        const webpBlob = await htmlCanvasToBlob(canvas, 'image/webp', quality);
        blob =
          webpBlob.type === 'image/webp'
            ? webpBlob
            : await htmlCanvasToBlob(canvas, 'image/jpeg', quality);
      } catch {
        blob = await htmlCanvasToBlob(canvas, 'image/jpeg', quality);
      }
    }

    const previewUrl = URL.createObjectURL(blob);
    const cleanFileName = buildCleanFileName(file.name || 'garment', blob.type || 'image/webp');
    return { blob, previewUrl, cleanFileName };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (sourceObjectUrl) {
      URL.revokeObjectURL(sourceObjectUrl);
    }
  }
}
