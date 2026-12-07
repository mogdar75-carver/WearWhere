export type PwaPlatform = 'ios' | 'android' | 'desktop';

export type PwaInstallActionMode =
  | 'hidden'
  | 'native-prompt'
  | 'ios-guide'
  | 'android-guide'
  | 'unavailable';

export function detectPwaPlatform(userAgent: string): PwaPlatform {
  const ua = (userAgent || '').toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

export function isRunningStandalone(params: {
  matchMediaStandalone?: boolean;
  matchMediaFullscreen?: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return Boolean(
    params.matchMediaStandalone ||
      params.matchMediaFullscreen ||
      params.navigatorStandalone === true
  );
}

export function resolveInstallActionMode(params: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
  platform: PwaPlatform;
}): PwaInstallActionMode {
  if (params.isInstalled) {
    return 'hidden';
  }
  if (params.hasDeferredPrompt) {
    return 'native-prompt';
  }
  if (params.platform === 'ios') {
    return 'ios-guide';
  }
  if (params.platform === 'android') {
    return 'android-guide';
  }
  return 'unavailable';
}
