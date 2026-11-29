import { BLUEPRINT_LIMITS } from './wardrobeLogic';

export async function compressImageForFirestore(
  sourceUrl: string,
  maxDimension = 480,
  initialQuality = 0.72
): Promise<string> {
  const trimmed = sourceUrl.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('data:image/')) {
    return trimmed.slice(0, BLUEPRINT_LIMITS.imageMax);
  }
  if (trimmed.length <= BLUEPRINT_LIMITS.imageMax && typeof document === 'undefined') {
    return trimmed;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(trimmed.length <= BLUEPRINT_LIMITS.imageMax ? trimmed : '');
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      let quality = initialQuality;
      let output = canvas.toDataURL('image/jpeg', quality);
      while (output.length > BLUEPRINT_LIMITS.imageMax && quality > 0.35) {
        quality -= 0.12;
        output = canvas.toDataURL('image/jpeg', quality);
      }

      if (output.length > BLUEPRINT_LIMITS.imageMax) {
        const smaller = document.createElement('canvas');
        smaller.width = Math.max(1, Math.round(targetW * 0.65));
        smaller.height = Math.max(1, Math.round(targetH * 0.65));
        const sCtx = smaller.getContext('2d');
        if (sCtx) {
          sCtx.drawImage(canvas, 0, 0, smaller.width, smaller.height);
          output = smaller.toDataURL('image/jpeg', 0.6);
        }
      }

      resolve(output.length <= BLUEPRINT_LIMITS.imageMax ? output : '');
    };
    img.onerror = () => {
      resolve(trimmed.length <= BLUEPRINT_LIMITS.imageMax ? trimmed : '');
    };
    img.src = trimmed;
  });
}
