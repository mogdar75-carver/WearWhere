import { useCallback, useEffect, useState } from 'react';
import {
  detectPwaPlatform,
  isRunningStandalone,
  resolveInstallActionMode,
  type PwaPlatform,
} from '../utils/pwaHelpers';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isRunningStandalone({
      matchMediaStandalone: window.matchMedia?.('(display-mode: standalone)')?.matches,
      matchMediaFullscreen: window.matchMedia?.('(display-mode: fullscreen)')?.matches,
      navigatorStandalone: (window.navigator as unknown as { standalone?: boolean }).standalone,
    });
  });
  const [platform, setPlatform] = useState<PwaPlatform>(() =>
    typeof window !== 'undefined' ? detectPwaPlatform(window.navigator.userAgent) : 'desktop'
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setPlatform(detectPwaPlatform(window.navigator.userAgent));

    const standaloneMql = window.matchMedia?.('(display-mode: standalone)');
    const syncStandaloneState = () => {
      setIsInstalled(
        isRunningStandalone({
          matchMediaStandalone: standaloneMql?.matches,
          matchMediaFullscreen: window.matchMedia?.('(display-mode: fullscreen)')?.matches,
          navigatorStandalone: (window.navigator as unknown as { standalone?: boolean }).standalone,
        })
      );
    };

    syncStandaloneState();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    standaloneMql?.addEventListener?.('change', syncStandaloneState);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneMql?.removeEventListener?.('change', syncStandaloneState);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const actionMode = resolveInstallActionMode({
    isInstalled,
    hasDeferredPrompt: Boolean(deferredPrompt),
    platform,
  });

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS: platform === 'ios',
    isAndroid: platform === 'android',
    platform,
    actionMode,
    install,
  };
}
