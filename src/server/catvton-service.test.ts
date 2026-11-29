import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATVTON_ENDPOINT,
  CATVTON_FALLBACK_SPACE_ID,
  CATVTON_SPACE_ID,
  clampInferenceParams,
  classifyCatVtonError,
  computeExponentialBackoffMs,
  extractGradioOutputImageUrl,
  generateCatVtonTryOn,
  mapGarmentCategoryToClothType,
  validateTryOnImageInput,
  type CatVtonClientLike,
} from './catvton-service';

test('validateTryOnImageInput enforces SSRF protections and valid image payloads', () => {
  assert.deepEqual(
    validateTryOnImageInput('https://lh3.googleusercontent.com/sample.jpg'),
    { kind: 'https-url', url: 'https://lh3.googleusercontent.com/sample.jpg' }
  );

  // Reject unsafe protocols, loopback, private IP, link-local metadata, and path traversal
  assert.equal(validateTryOnImageInput('http://example.com/photo.jpg'), null);
  assert.equal(validateTryOnImageInput('https://localhost:3000/test.jpg'), null);
  assert.equal(validateTryOnImageInput('https://127.0.0.1/test.jpg'), null);
  assert.equal(validateTryOnImageInput('https://169.254.169.254/latest/meta-data'), null);
  assert.equal(validateTryOnImageInput('https://10.0.0.5/photo.png'), null);
  assert.equal(validateTryOnImageInput('https://192.168.1.25/photo.png'), null);
  assert.equal(validateTryOnImageInput('/assets/../../server.ts'), null);
  assert.equal(validateTryOnImageInput('javascript:alert(1)'), null);

  // Valid base64 PNG data URL
  const pngBase64 = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64');
  const parsed = validateTryOnImageInput(`data:image/png;base64,${pngBase64}`);
  assert.ok(parsed && parsed.kind === 'data-url');
  assert.equal(parsed.mimeType, 'image/png');
});

test('clampInferenceParams and mapGarmentCategoryToClothType default cleanly', () => {
  const defaults = clampInferenceParams({});
  assert.equal(defaults.numInferenceSteps, 30);
  assert.equal(defaults.guidanceScale, 2.5);
  assert.equal(defaults.seed, 42);
  assert.equal(defaults.clothType, 'upper');

  assert.equal(mapGarmentCategoryToClothType('Inferiores'), 'lower');
  assert.equal(mapGarmentCategoryToClothType('Vestidos'), 'overall');
  assert.equal(mapGarmentCategoryToClothType('Tops'), 'upper');

  const clamped = clampInferenceParams({
    numInferenceSteps: 120,
    guidanceScale: 99,
    seed: -5,
    garmentCategory: 'Inferiores',
  });
  assert.equal(clamped.numInferenceSteps, 50);
  assert.equal(clamped.guidanceScale, 10);
  assert.equal(clamped.seed, 0);
  assert.equal(clamped.clothType, 'lower');
});

test('computeExponentialBackoffMs and extractGradioOutputImageUrl work deterministically', () => {
  assert.equal(computeExponentialBackoffMs(0, 1500), 1500);
  assert.equal(computeExponentialBackoffMs(1, 1500), 3000);

  assert.equal(
    extractGradioOutputImageUrl([{ url: 'https://zhengchong-catvton.hf.space/gradio_api/file=out.png' }]),
    'https://zhengchong-catvton.hf.space/gradio_api/file=out.png'
  );
  assert.equal(
    extractGradioOutputImageUrl([{ path: '/tmp/gradio/look.webp' }], 'https://zhengchong-catvton.hf.space'),
    'https://zhengchong-catvton.hf.space/gradio_api/file=tmp/gradio/look.webp'
  );
  assert.equal(extractGradioOutputImageUrl([]), null);
});

test('generateCatVtonTryOn passes default CatVTON parameters and retries with exponential backoff', async () => {
  let connectCount = 0;
  let capturedEndpoint: string | number = '';
  let capturedArgs: unknown = null;

  const mockConnectClient = async (spaceId: string): Promise<CatVtonClientLike> => {
    assert.equal(spaceId, CATVTON_SPACE_ID);
    connectCount += 1;
    const currentAttempt = connectCount;

    return {
      config: { root: 'https://zhengchong-catvton.hf.space' },
      view_api: async () => ({
        named_endpoints: {},
        unnamed_endpoints: {},
      }),
      submit: (endpoint, data) => {
        capturedEndpoint = endpoint;
        capturedArgs = data;
        return {
          async *[Symbol.asyncIterator]() {
            if (currentAttempt === 1) {
              throw new Error('ZeroGPU cold-start queue timeout');
            }
            yield {
              type: 'data',
              endpoint: CATVTON_ENDPOINT,
              fn_index: 0,
              data: [{ url: 'https://zhengchong-catvton.hf.space/gradio_api/file=result.png' }],
            };
          },
          cancel: async () => {},
        };
      },
      close: () => {},
    };
  };

  const result = await generateCatVtonTryOn(
    {
      personImage: 'https://lh3.googleusercontent.com/person.jpg',
      garmentImage: 'https://lh3.googleusercontent.com/garment.jpg',
    },
    {
      connectClient: mockConnectClient,
      baseBackoffMs: 5,
      queueTimeoutMs: 500,
      maxRetries: 2,
    }
  );

  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.ok, true);
  if (result.body.ok) {
    assert.equal(result.body.imageUrl, 'https://zhengchong-catvton.hf.space/gradio_api/file=result.png');
    assert.equal(result.body.attempts, 2);
    assert.equal(result.body.numInferenceSteps, 30);
    assert.equal(result.body.guidanceScale, 2.5);
    assert.equal(result.body.seed, 42);
  }
  assert.equal(capturedEndpoint, '/tryon');
  assert.ok(Array.isArray(capturedArgs));
  assert.equal(capturedArgs[3], 30);
  assert.equal(capturedArgs[4], 2.5);
  assert.equal(capturedArgs[5], 42);
});

test('generateCatVtonTryOn surfaces ZeroGPU rate limits immediately and exhausts max 2 retries on timeouts', async () => {
  const rateErr = classifyCatVtonError(new Error('You have exceeded your ZeroGPU gpu quota (60s)'));
  assert.equal(rateErr.code, 'RATE_LIMITED');
  assert.equal(rateErr.httpStatus, 429);

  let timeoutAttempts = 0;
  const timeoutResult = await generateCatVtonTryOn(
    {
      personImage: 'https://lh3.googleusercontent.com/person.jpg',
      garmentImage: 'https://lh3.googleusercontent.com/garment.jpg',
    },
    {
      connectClient: async () => {
        timeoutAttempts += 1;
        return {
          view_api: async () => ({ named_endpoints: {}, unnamed_endpoints: {} }),
          submit: () => ({
            async *[Symbol.asyncIterator]() {
              throw new Error('ZeroGPU queue timeout');
            },
          }),
        };
      },
      baseBackoffMs: 5,
      maxRetries: 2,
    }
  );

  assert.equal(timeoutAttempts, 3); // 1 initial + max 2 retries
  assert.equal(timeoutResult.httpStatus, 504);
  assert.equal(timeoutResult.body.ok, false);
  if (!timeoutResult.body.ok) {
    assert.equal(timeoutResult.body.error.code, 'ZEROGPU_TIMEOUT');
    assert.equal(timeoutResult.body.error.retryable, true);
  }
});

test('generateCatVtonTryOn switches to fallback CatVTON space when primary returns 503 and resolves endpoint key', async () => {
  const visitedSpaces: string[] = [];
  let submittedEndpoint: string | number = '';
  let capturedAllEvents: boolean | undefined;

  const result = await generateCatVtonTryOn(
    {
      personImage: 'https://lh3.googleusercontent.com/person.jpg',
      garmentImage: 'https://lh3.googleusercontent.com/garment.jpg',
    },
    {
      baseBackoffMs: 5,
      maxRetries: 2,
      connectClient: async (spaceId: string): Promise<CatVtonClientLike> => {
        visitedSpaces.push(spaceId);
        if (spaceId === CATVTON_SPACE_ID) {
          throw new Error('Could not resolve app config. (received status 503 when fetching the app config)');
        }
        return {
          config: { root: 'https://multimodalart-catvton-zerogpu.hf.space' },
          view_api: async () => ({
            named_endpoints: {
              '/submit_function': {
                parameters: [
                  {
                    parameter_name: 'person_image',
                    component: 'Imageeditor',
                    label: 'Person Image',
                    description: '',
                    serializer: 'JSONSerializable',
                    python_type: { type: 'dict', description: '' },
                    type: '',
                    parameter_has_default: false,
                    parameter_default: null,
                  },
                  {
                    parameter_name: 'cloth_image',
                    component: 'Image',
                    label: 'Cloth Image',
                    description: '',
                    serializer: 'FileSerializable',
                    python_type: { type: 'dict', description: '' },
                    type: 'Blob',
                    parameter_has_default: false,
                    parameter_default: null,
                  },
                ],
                returns: [],
              },
            },
            unnamed_endpoints: {},
          }),
          submit: (endpoint, _data, _ev, _trig, allEvents) => {
            submittedEndpoint = endpoint;
            capturedAllEvents = allEvents;
            return {
              async *[Symbol.asyncIterator]() {
                yield {
                  type: 'data',
                  endpoint: '/submit_function',
                  data: [{ url: 'https://multimodalart-catvton-zerogpu.hf.space/gradio_api/file=fallback.png' }],
                };
              },
            };
          },
        };
      },
    }
  );

  assert.deepEqual(visitedSpaces, [CATVTON_SPACE_ID, CATVTON_FALLBACK_SPACE_ID]);
  assert.equal(submittedEndpoint, '/submit_function');
  assert.equal(capturedAllEvents, true);
  assert.equal(result.httpStatus, 200);
  assert.equal(result.body.ok, true);
});

test('classifyCatVtonError reads Gradio plain status objects without [object Object]', () => {
  const err = classifyCatVtonError({
    type: 'status',
    stage: 'error',
    title: 'ZeroGPU quota exceeded',
    message: 'You have exceeded your ZeroGPU quota (120s requested).',
  });
  assert.equal(err.code, 'RATE_LIMITED');
  assert.equal(err.httpStatus, 429);
});
