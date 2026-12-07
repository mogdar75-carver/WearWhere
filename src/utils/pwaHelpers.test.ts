import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectPwaPlatform,
  isRunningStandalone,
  resolveInstallActionMode,
} from './pwaHelpers.ts';

test('detectPwaPlatform identifies Android, iOS, and desktop user agents', () => {
  assert.equal(
    detectPwaPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/125.0 Mobile'),
    'android'
  );
  assert.equal(
    detectPwaPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15'),
    'ios'
  );
  assert.equal(
    detectPwaPlatform('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125.0'),
    'desktop'
  );
});

test('isRunningStandalone checks standalone, fullscreen, and iOS navigator.standalone flags', () => {
  assert.equal(isRunningStandalone({}), false);
  assert.equal(isRunningStandalone({ matchMediaStandalone: true }), true);
  assert.equal(isRunningStandalone({ matchMediaFullscreen: true }), true);
  assert.equal(isRunningStandalone({ navigatorStandalone: true }), true);
});

test('resolveInstallActionMode prioritizes hidden when installed and native prompt when available', () => {
  assert.equal(
    resolveInstallActionMode({
      isInstalled: true,
      hasDeferredPrompt: true,
      platform: 'android',
    }),
    'hidden'
  );
  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: true,
      platform: 'android',
    }),
    'native-prompt'
  );
  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'android',
    }),
    'android-guide'
  );
  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'ios',
    }),
    'ios-guide'
  );
  assert.equal(
    resolveInstallActionMode({
      isInstalled: false,
      hasDeferredPrompt: false,
      platform: 'desktop',
    }),
    'unavailable'
  );
});
