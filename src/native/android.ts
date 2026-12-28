import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';

export interface AndroidBridgeCallbacks {
  /** Return true if handled (e.g., closed modal, paused, resumed). Return false to exit app. */
  onBackButton: () => boolean;
  onBackground: () => void;
  onForeground: () => void;
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function hideAndroidSplash(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 280 });
  } catch {
    // Ignore if splash is already dismissed
  }
}

export async function enforceAndroidImmersiveLandscape(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Orientation is also enforced natively via AndroidManifest.xml
  }
  try {
    await StatusBar.hide();
  } catch {
    // System bars are also hidden natively in MainActivity.java
  }
}

export function triggerNativeHaptic(ms = 10): void {
  if (isNativeAndroid()) {
    const style = ms >= 13 ? ImpactStyle.Medium : ImpactStyle.Light;
    Haptics.impact({ style }).catch(() => {
      try {
        navigator.vibrate?.(ms);
      } catch {
        // Ignore unsupported vibration
      }
    });
    return;
  }
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Unsupported platform
  }
}

export function exitAndroidApp(): void {
  if (!isNativeAndroid()) return;
  App.exitApp().catch(() => {});
}

export function initAndroidNative(callbacks: AndroidBridgeCallbacks): () => void {
  let disposed = false;
  const cleanupHandles: Array<() => void> = [];

  if (isNativeAndroid()) {
    void enforceAndroidImmersiveLandscape();

    App.addListener('backButton', () => {
      if (disposed) return;
      const handled = callbacks.onBackButton();
      if (!handled) {
        App.exitApp().catch(() => {});
      }
    })
      .then((handle) => {
        if (disposed) {
          void handle.remove();
        } else {
          cleanupHandles.push(() => {
            void handle.remove();
          });
        }
      })
      .catch(() => {});

    App.addListener('appStateChange', ({ isActive }) => {
      if (disposed) return;
      if (isActive) {
        void enforceAndroidImmersiveLandscape();
        callbacks.onForeground();
      } else {
        callbacks.onBackground();
      }
    })
      .then((handle) => {
        if (disposed) {
          void handle.remove();
        } else {
          cleanupHandles.push(() => {
            void handle.remove();
          });
        }
      })
      .catch(() => {});
  }

  // Also cover WebView/browser visibility transitions cleanly
  const onVisibilityChange = () => {
    if (document.hidden) {
      callbacks.onBackground();
    } else {
      callbacks.onForeground();
    }
  };
  const onPageHide = () => {
    callbacks.onBackground();
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  cleanupHandles.push(() => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
  });

  return () => {
    disposed = true;
    for (const fn of cleanupHandles) fn();
  };
}
