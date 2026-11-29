import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { Language } from '../types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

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
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ language?: Language; compact?: boolean }> = ({
  language = 'hi',
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isHindi = language === 'hi';

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label={isHindi ? 'ऑफ़लाइन ऐप इंस्टॉल करें' : 'Install EduSphere Offline App'}
        className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 ${
          compact
            ? 'px-3 py-1.5 h-9 text-xs border border-black/12 bg-white text-ink hover:bg-ink hover:text-white'
            : 'w-full justify-between px-3 py-2.5 text-xs text-ink hover:bg-paper'
        }`}
      >
        <span className="inline-flex items-center gap-2">
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isHindi ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition-colors whitespace-nowrap shrink-0 ${
            compact
              ? 'px-3 py-1.5 h-9 text-xs border border-black/12 bg-white text-ink hover:bg-ink hover:text-white'
              : 'w-full justify-between px-3 py-2.5 text-xs text-ink hover:bg-paper'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isHindi ? 'iPhone पर इंस्टॉल करें' : 'Install on iOS'}</span>
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-black/10 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-ink">
                  {isHindi ? 'iPhone / iPad पर इंस्टॉल करें' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-lg bg-paper flex items-center justify-center text-ink"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {isHindi
                  ? '1. Safari में नीचे Share बटन दबाएं। 2. "Add to Home Screen" चुनें — ऑफ़लाइन नोट्स व पेपर हमेशा उपलब्ध रहेंगे।'
                  : '1. Tap the Share button in Safari. 2. Scroll down and tap "Add to Home Screen" for full offline access.'}
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ language?: Language }> = ({ language = 'hi' }) => {
  const isOnline = useOnlineStatus();
  const isHindi = language === 'hi';

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 xl:bottom-5 left-4 z-50 inline-flex items-center gap-2 rounded-full bg-night text-white border border-white/15 px-4 py-2 text-xs font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
      <span>
        {isHindi
          ? 'ऑफ़लाइन मोड · प्रीलोडेड नोट्स, पेपर और सेव डेटा उपलब्ध है'
          : 'Offline Mode · Preloaded papers, notes & saved data ready'}
      </span>
    </div>
  );
};
