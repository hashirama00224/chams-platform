import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  detectStandalone,
  detectIos,
  detectInApp,
  detectIosBrowser,
} from '../src/composables/usePwaInstall.js';

const UA_IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1';
const UA_IPHONE_WHATSAPP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.12';
const UA_ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

function setNavigator(userAgent, platform = 'iPhone', maxTouchPoints = 5) {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
}

async function freshInstall() {
  vi.resetModules();
  localStorage.clear();
  return import('../src/composables/usePwaInstall.js');
}

describe('Détection PWA iOS', () => {
  it('reconnaît un iPhone et un iPad (iPadOS)', () => {
    expect(detectIos({ userAgent: UA_IPHONE_SAFARI, platform: 'iPhone', maxTouchPoints: 5 })).toBe(true);
    expect(
      detectIos({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      }),
    ).toBe(true);
    expect(detectIos({ userAgent: UA_ANDROID_CHROME, platform: 'Linux armv81', maxTouchPoints: 5 })).toBe(false);
  });

  it('distingue Safari, Chrome et les navigateurs intégrés sur iOS', () => {
    expect(detectIosBrowser({ userAgent: UA_IPHONE_SAFARI })).toBe('safari');
    expect(detectIosBrowser({ userAgent: UA_IPHONE_CHROME })).toBe('chrome');
    expect(detectInApp({ userAgent: UA_IPHONE_WHATSAPP })).toBe(true);
    expect(detectInApp({ userAgent: UA_IPHONE_SAFARI })).toBe(false);
    expect(
      detectInApp({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0]',
      }),
    ).toBe(true);
  });

  it('détecte le mode standalone (application installée)', () => {
    const winStandalone = {
      matchMedia: () => ({ matches: true }),
      navigator: { standalone: false },
    };
    const winNavigatorStandalone = {
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
    };
    const winBrowser = { matchMedia: () => ({ matches: false }), navigator: { standalone: false } };
    expect(detectStandalone(winStandalone)).toBe(true);
    expect(detectStandalone(winNavigatorStandalone)).toBe(true);
    expect(detectStandalone(winBrowser)).toBe(false);
  });
});

describe('Guide d’installation', () => {
  beforeEach(() => {
    delete navigator.standalone;
  });

  it('ouvre automatiquement le guide Safari sur iPhone (pas de beforeinstallprompt sur iOS)', async () => {
    setNavigator(UA_IPHONE_SAFARI);
    const mod = await freshInstall();
    mod.initPwaInstall();
    const state = mod.usePwaInstall();
    expect(state.visible.value).toBe(true);
    expect(state.mode.value).toBe('ios');
    expect(state.isIos.value).toBe(true);
    expect(state.iosBrowser.value).toBe('safari');
    expect(state.isInApp.value).toBe(false);
  });

  it('signale un navigateur intégré (WhatsApp) pour afficher la consigne « Ouvrir dans Safari »', async () => {
    setNavigator(UA_IPHONE_WHATSAPP);
    const mod = await freshInstall();
    mod.initPwaInstall();
    const state = mod.usePwaInstall();
    expect(state.mode.value).toBe('ios');
    expect(state.isInApp.value).toBe(true);
  });

  it('sur Android, attend l’invite native puis bascule en mode manuel si absente', async () => {
    setNavigator(UA_ANDROID_CHROME, 'Linux armv81', 5);
    const mod = await freshInstall();
    mod.initPwaInstall();
    const state = mod.usePwaInstall();
    expect(state.visible.value).toBe(false);
    expect(state.isIos.value).toBe(false);

    const event = new Event('beforeinstallprompt');
    event.prompt = vi.fn();
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
    expect(state.visible.value).toBe(true);
    expect(state.mode.value).toBe('android');
    expect(state.canNativeInstall.value).toBe(true);

    await state.requestInstall();
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(state.visible.value).toBe(false);

    // Nouvelle demande sans invite native : guide manuel
    await state.requestInstall();
    expect(state.mode.value).toBe('manual');
    expect(state.visible.value).toBe(true);
  });
});
