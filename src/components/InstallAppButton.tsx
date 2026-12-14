import React, { useEffect, useState } from 'react';
import {
  Check,
  MonitorDown,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { RKD_LOGO_URL } from '../config';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const INSTALLED_STORAGE_KEY = 'rkd_hk_pwa_installed';

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    nav.standalone === true
  );
}

function detectPlatform() {
  if (typeof navigator === 'undefined') {
    return { isMobile: false, isIos: false, isMacSafari: false };
  }
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIos || isAndroid || /Mobile/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|Edg|CriOS|FxiOS/i.test(ua);
  const isMacSafari = !isIos && /Macintosh/i.test(ua) && isSafari;
  return { isMobile, isIos, isMacSafari };
}

export const InstallAppButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => (typeof window !== 'undefined' ? window.__deferredInstallPrompt || null : null)
  );
  const [hiddenInstalled, setHiddenInstalled] = useState<boolean>(() => {
    if (checkStandalone()) return true;
    try {
      return localStorage.getItem(INSTALLED_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [platform] = useState(detectPlatform);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__deferredInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
      try {
        localStorage.removeItem(INSTALLED_STORAGE_KEY);
      } catch {
        // ignore
      }
      setHiddenInstalled(false);
    };

    const handleAppInstalled = () => {
      window.__deferredInstallPrompt = null;
      setDeferredPrompt(null);
      setHiddenInstalled(true);
      setShowGuideModal(false);
      try {
        localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    };

    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    const handleDisplayChange = () => {
      if (checkStandalone()) {
        setHiddenInstalled(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    standaloneMq.addEventListener('change', handleDisplayChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneMq.removeEventListener('change', handleDisplayChange);
    };
  }, []);

  if (hiddenInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          window.__deferredInstallPrompt = null;
          setDeferredPrompt(null);
          setHiddenInstalled(true);
          try {
            localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
          } catch {
            // ignore
          }
        }
      } catch {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const handleMarkInstalled = () => {
    try {
      localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setHiddenInstalled(true);
    setShowGuideModal(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full bg-[#16181d] px-3 py-1.5 text-xs font-medium text-white shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition hover:bg-[#2c2f36] active:scale-[0.98] sm:px-3.5"
      >
        {platform.isMobile ? (
          <>
            <Smartphone className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>Install App</span>
          </>
        ) : (
          <>
            <MonitorDown className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span className="hidden sm:inline">Install to Desktop</span>
            <span className="sm:hidden">Install App</span>
          </>
        )}
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-[22px] border border-black/[0.06] bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 ring-1 ring-black/[0.08]">
                  <img
                    src={RKD_LOGO_URL}
                    alt="RKD Logo"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1d1d1f]">
                    {platform.isMobile ? 'Add to Home Screen' : 'Install to Desktop'}
                  </h3>
                  <p className="text-[11px] text-[#6e6e73]">
                    Quick 1-tap access like a native app
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg p-1.5 text-[#86868b] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-2xl bg-[#f5f5f7] p-3.5 text-xs text-[#1d1d1f]">
              {platform.isIos ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      1
                    </span>
                    <span className="flex items-center gap-1">
                      Tap the <Share className="inline h-3.5 w-3.5 text-[#0071e3]" />{' '}
                      <strong>Share</strong> button in Safari.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      2
                    </span>
                    <span className="flex items-center gap-1">
                      Tap <PlusSquare className="inline h-3.5 w-3.5 text-[#0071e3]" />{' '}
                      <strong>Add to Home Screen</strong>.
                    </span>
                  </div>
                </>
              ) : platform.isMacSafari ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      1
                    </span>
                    <span>
                      In Safari menu bar, click <strong>File &rarr; Add to Dock</strong>.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      2
                    </span>
                    <span>
                      Click <strong>Add</strong> to keep it on your Mac Dock.
                    </span>
                  </div>
                </>
              ) : platform.isMobile ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      1
                    </span>
                    <span>
                      Open browser menu (<strong>&#8942;</strong>) at the top-right.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      2
                    </span>
                    <span>
                      Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      1
                    </span>
                    <span>
                      Click the <strong>Install</strong> icon on the right side of your
                      browser&apos;s address bar.
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#0071e3] shadow-2xs">
                      2
                    </span>
                    <span>
                      Or open browser menu (<strong>&#8942;</strong>) &rarr;{' '}
                      <strong>Save and share &rarr; Install page as app</strong>.
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleMarkInstalled}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#f5f5f7] px-3.5 py-2 text-xs font-medium text-[#1d1d1f] transition hover:bg-[#e8e8ed]"
              >
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Already Installed (Hide)
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-xl bg-[#0071e3] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#0077ed]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
