import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'lms_pwa_install_dismissed_at';
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
};

const isIosSafari = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
};

const wasRecentlyDismissed = (): boolean => {
  try {
    const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    return !Number.isNaN(dismissedAt) && Date.now() - dismissedAt < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
};

export const InstallPwaPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMode());
  const [isDismissed, setIsDismissed] = useState<boolean>(() => wasRecentlyDismissed());
  const [isIos] = useState<boolean>(() => isIosSafari());
  const [isInstalling, setIsInstalling] = useState<boolean>(false);

  useEffect(() => {
    if (isInstalled || isDismissed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isInstalled, isDismissed]);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setIsInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } finally {
      setIsInstalling(false);
    }
  };

  if (isInstalled || isDismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  return (
    <div
      dir="rtl"
      className="lg:hidden fixed bottom-3 inset-x-3 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="bg-[#091523]/95 backdrop-blur-md text-white rounded-2xl p-3.5 border border-teal-500/30 shadow-2xl flex items-center gap-3 max-w-md mx-auto">
        <img
          src="/pwa-192x192.png"
          alt="منصة الصادق"
          className="w-12 h-12 rounded-xl border border-teal-400/30 shrink-0 shadow-xs"
        />

        <div className="flex-1 min-w-0">
          <p className="text-xs font-extrabold text-white truncate">
            تثبيت تطبيق منصة الصادق
          </p>
          {deferredPrompt ? (
            <p className="text-[11px] text-slate-300 font-medium leading-snug mt-0.5">
              افتح المنصة مباشرة من الشاشة الرئيسية بملء الشاشة
            </p>
          ) : (
            <p className="text-[11px] text-slate-300 font-medium leading-snug mt-0.5 flex items-center gap-1 flex-wrap">
              <span>اضغط على زر المشاركة</span>
              <Share size={12} className="text-teal-400 inline shrink-0" />
              <span>ثم «إضافة إلى الشاشة الرئيسية»</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={isInstalling}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0D8A82] hover:bg-teal-600 text-white text-xs font-extrabold transition cursor-pointer shadow-xs disabled:opacity-60"
            >
              <Download size={14} />
              <span>تثبيت</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إغلاق"
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default InstallPwaPrompt;

