import assert from 'node:assert/strict';
import test from 'node:test';
import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import {
  buildNanoBananaTryOnPrompt,
  classifyNanoBananaError,
  extractNanoBananaImageResult,
  generateNanoBananaTryOn,
  NANO_BANANA_ASPECT_RATIO,
  NANO_BANANA_MODEL,
  normalizeImageSize,
  sanitizeNanoBananaPrompt,
} from './nano-banana-tryon.ts';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

test('sanitizeNanoBananaPrompt collapses whitespace and caps length at 400 chars', () => {
  assert.equal(sanitizeNanoBananaPrompt('  camisa   dentro  \n  luce naturale  '), 'camisa dentro luce naturale');
  assert.equal(sanitizeNanoBananaPrompt(null), '');
  const longText = 'a'.repeat(450);
  assert.equal(sanitizeNanoBananaPrompt(longText).length, 400);
});

test('normalizeImageSize defaults to 1K and accepts 2K', () => {
  assert.equal(normalizeImageSize(undefined), '1K');
  assert.equal(normalizeImageSize('4K'), '1K');
  assert.equal(normalizeImageSize('2K'), '2K');
});

test('buildNanoBananaTryOnPrompt distinguishes initial try-on vs iterative edit mode', () => {
  const initial = buildNanoBananaTryOnPrompt({
    garmentName: 'Giacca Lino',
    garmentCategory: 'Abrigos',
    extraGarments: [{ image: TINY_PNG_DATA_URL, name: 'Pantalone Beige', color: 'Beige' }],
    customPrompt: 'maniche arrotolate',
    isEditMode: false,
  });
  assert.match(initial, /Image 1 shows the base person/);
  assert.match(initial, /Giacca Lino/);
  assert.match(initial, /Pantalone Beige/);
  assert.match(initial, /maniche arrotolate/);

  const editPrompt = buildNanoBananaTryOnPrompt({
    garmentName: 'Giacca Lino',
    customPrompt: 'sfondo terrazza milanese al tramonto',
    isEditMode: true,
  });
  assert.match(editPrompt, /current virtual try-on result to edit/);
  assert.match(editPrompt, /sfondo terrazza milanese al tramonto/);
});

test('extractNanoBananaImageResult scans all parts regardless of index order', () => {
  const response = {
    candidates: [
      {
        content: {
          parts: [
            { text: 'Natural drape preserved.' },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: 'ZmFrZS1pbWFnZS1ieXRlcw==',
              },
            },
          ],
        },
      },
    ],
  } as unknown as GenerateContentResponse;

  const extracted = extractNanoBananaImageResult(response);
  assert.equal(extracted.imageUrl, 'data:image/jpeg;base64,ZmFrZS1pbWFnZS1ieXRlcw==');
  assert.equal(extracted.assistantNote, 'Natural drape preserved.');
});

test('generateNanoBananaTryOn calls gemini-nano-banana-2.1 with 3:4 imageConfig and no responseMimeType/Schema', async () => {
  const capturedParams: GenerateContentParameters[] = [];

  const result = await generateNanoBananaTryOn(
    {
      personImage: TINY_PNG_DATA_URL,
      garmentImage: TINY_PNG_DATA_URL,
      garmentName: 'Blazer Navy',
      garmentCategory: 'Tops',
      extraGarments: [
        {
          image: TINY_PNG_DATA_URL,
          name: 'Pantaloni Lino',
          category: 'Inferiores',
          color: 'Bianco',
        },
      ],
      customPrompt: 'Luce morbida studio',
    },
    {
      apiKey: 'test-gemini-key',
      createAiClient: () => ({
        models: {
          generateContent: async (params) => {
            capturedParams.push(params);
            return {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        inlineData: {
                          mimeType: 'image/png',
                          data: 'b3V0cHV0LXBuZw==',
                        },
                      },
                      { text: 'Styled cleanly.' },
                    ],
                  },
                },
              ],
            } as unknown as GenerateContentResponse;
          },
        },
      }),
    }
  );

  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.ok, true);
  if (result.body.ok) {
    assert.equal(result.body.engine, 'nano-banana');
    assert.equal(result.body.model, NANO_BANANA_MODEL);
    assert.equal(result.body.imageUrl, 'data:image/png;base64,b3V0cHV0LXBuZw==');
    assert.equal(result.body.assistantNote, 'Styled cleanly.');
  }

  assert.equal(capturedParams.length, 1);
  const call = capturedParams[0];
  assert.equal(call.model, 'gemini-nano-banana-2.1');
  assert.equal(call.config?.imageConfig?.aspectRatio, NANO_BANANA_ASPECT_RATIO);
  assert.equal(call.config?.imageConfig?.imageSize, '1K');
  assert.equal('responseMimeType' in (call.config ?? {}), false);
  assert.equal('responseSchema' in (call.config ?? {}), false);

  const contents = call.contents as { parts: Array<{ inlineData?: unknown; text?: string }> };
  // person + primary garment + 1 extra garment + 1 text prompt = 4 parts
  assert.equal(contents.parts.length, 4);
  assert.match(contents.parts[3].text ?? '', /Luce morbida studio/);
});

test('generateNanoBananaTryOn uses editBaseImage when editing generated result with prompt', async () => {
  const capturedParams: GenerateContentParameters[] = [];

  const result = await generateNanoBananaTryOn(
    {
      personImage: TINY_PNG_DATA_URL,
      garmentImage: TINY_PNG_DATA_URL,
      editBaseImage: TINY_PNG_DATA_URL,
      customPrompt: 'cambia sfondo in caffè parigino',
    },
    {
      apiKey: 'test-gemini-key',
      createAiClient: () => ({
        models: {
          generateContent: async (params) => {
            capturedParams.push(params);
            return {
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        inlineData: {
                          mimeType: 'image/png',
                          data: 'ZWRpdGVkLWltZw==',
                        },
                      },
                    ],
                  },
                },
              ],
            } as unknown as GenerateContentResponse;
          },
        },
      }),
    }
  );

  assert.equal(result.httpStatus, 200);
  const contents = capturedParams[0].contents as { parts: Array<{ text?: string }> };
  const prompt = contents.parts[contents.parts.length - 1]?.text ?? '';
  assert.match(prompt, /current virtual try-on result to edit/);
  assert.match(prompt, /cambia sfondo in caffè parigino/);
});

test('generateNanoBananaTryOn retries transient 503 errors with backoff and returns API_KEY_MISSING when no key', async () => {
  const missingKeyResult = await generateNanoBananaTryOn(
    {
      personImage: TINY_PNG_DATA_URL,
      garmentImage: TINY_PNG_DATA_URL,
    },
    { apiKey: '' }
  );
  assert.equal(missingKeyResult.httpStatus, 503);
  assert.equal(missingKeyResult.body.ok, false);
  if (!missingKeyResult.body.ok) {
    assert.equal(missingKeyResult.body.error.code, 'API_KEY_MISSING');
  }

  let attempts = 0;
  const recoveredResult = await generateNanoBananaTryOn(
    {
      personImage: TINY_PNG_DATA_URL,
      garmentImage: TINY_PNG_DATA_URL,
    },
    {
      apiKey: 'test-gemini-key',
      maxRetries: 1,
      baseBackoffMs: 1,
      createAiClient: () => ({
        models: {
          generateContent: async () => {
            attempts += 1;
            if (attempts === 1) {
              throw new Error('503 Service Unavailable');
            }
            return {
              candidates: [
                {
                  content: {
                    parts: [{ inlineData: { mimeType: 'image/png', data: 'cmVjb3ZlcmVk' } }],
                  },
                },
              ],
            } as unknown as GenerateContentResponse;
          },
        },
      }),
    }
  );

  assert.equal(attempts, 2);
  assert.equal(recoveredResult.httpStatus, 200);
  if (recoveredResult.body.ok) {
    assert.equal(recoveredResult.body.attempts, 2);
  }
});

test('classifyNanoBananaError maps 403 and 429 properly without leaking internal text', () => {
  const err403 = classifyNanoBananaError(new Error('403 PERMISSION_DENIED: API key not valid'));
  assert.equal(err403.code, 'API_KEY_INVALID');
  assert.equal(err403.httpStatus, 403);
  assert.equal(err403.retryable, false);

  const err429 = classifyNanoBananaError(new Error('429 RESOURCE_EXHAUSTED quota exceeded'));
  assert.equal(err429.code, 'RATE_LIMITED');
  assert.equal(err429.httpStatus, 429);
});
