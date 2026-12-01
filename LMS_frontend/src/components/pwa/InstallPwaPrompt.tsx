import React, { useEffect, useState } from 'react';
import { Download, Share, X, PlusSquare, Compass, MoreVertical, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type WindowWithPwa = Window & {
  __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
};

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

interface DeviceInfo {
  isMobile: boolean;
  isIos: boolean;
  isSafari: boolean;
  isSamsungBrowser: boolean;
  isInAppBrowser: boolean;
}

const getDeviceInfo = (): DeviceInfo => {
  if (typeof window === 'undefined') {
    return {
      isMobile: false,
      isIos: false,
      isSafari: false,
      isSamsungBrowser: false,
      isInAppBrowser: false,
    };
  }
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const isSamsungBrowser = /SamsungBrowser/i.test(ua);
  const isInAppBrowser = /FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|TikTok|wv\)/i.test(ua);
  const isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches || window.navigator.maxTouchPoints > 0;
  const isMobile =
    isIos || isAndroid || isSamsungBrowser || /Mobile|Tablet/i.test(ua) || isTouchDevice;

  return { isMobile, isIos, isSafari, isSamsungBrowser, isInAppBrowser };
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
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window === 'undefined') return null;
    return (window as WindowWithPwa).__deferredPwaPrompt ?? null;
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMode());
  const [isDismissed, setIsDismissed] = useState<boolean>(() => wasRecentlyDismissed());
  const [device] = useState<DeviceInfo>(() => getDeviceInfo());
  const [isInstalling, setIsInstalling] = useState<boolean>(false);
  const [showManualGuide, setShowManualGuide] = useState<boolean>(false);

  useEffect(() => {
    if (isInstalled || isDismissed) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      (window as WindowWithPwa).__deferredPwaPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as WindowWithPwa).__deferredPwaPrompt = null;
      setShowManualGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isInstalled, isDismissed]);

  const handleDismiss = () => {
    setShowManualGuide(false);
    setIsDismissed(true);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    const promptToUse = deferredPrompt ?? (window as WindowWithPwa).__deferredPwaPrompt ?? null;
    if (promptToUse) {
      setIsInstalling(true);
      try {
        await promptToUse.prompt();
        const choice = await promptToUse.userChoice;
        if (choice.outcome === 'accepted') {
          setIsInstalled(true);
        }
        setDeferredPrompt(null);
        (window as WindowWithPwa).__deferredPwaPrompt = null;
      } finally {
        setIsInstalling(false);
      }
      return;
    }

    // Fallback: open clean 3-step install guide for iOS, Samsung Internet, or In-App browsers
    setShowManualGuide(true);
  };

  if (isInstalled || isDismissed) return null;
  if (!device.isMobile && !deferredPrompt) return null;

  return (
    <>
      {/* Compact Floating Install Bar (Dismissible, works even in Samsung Desktop Site mode) */}
      {!showManualGuide && (
        <div
          dir="rtl"
          className="fixed bottom-3 inset-x-3 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300"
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
              <p className="text-[11px] text-slate-300 font-medium leading-snug mt-0.5">
                {deferredPrompt
                  ? 'افتح المنصة مباشرة من الشاشة الرئيسية بملء الشاشة'
                  : 'أضف المنصة للشاشة الرئيسية في 3 خطوات'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={isInstalling}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0D8A82] hover:bg-teal-600 text-white text-xs font-extrabold transition cursor-pointer shadow-xs disabled:opacity-60"
              >
                <Download size={14} />
                <span>تثبيت</span>
              </button>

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
      )}

      {/* 3-Step Install Guide Modal (iOS & Android / Samsung Fallback) */}
      {showManualGuide && (
        <div
          dir="rtl"
          onClick={() => setShowManualGuide(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-md border border-slate-200 shadow-2xl overflow-hidden animate-in slide-in-from-bottom-6 duration-200"
          >
            {/* Header */}
            <div className="p-5 pb-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="منصة الصادق"
                  className="w-11 h-11 rounded-2xl border border-slate-200 shadow-xs shrink-0"
                />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {device.isIos
                      ? 'تثبيت منصة الصادق على الآيفون'
                      : 'تثبيت منصة الصادق على الموبايل'}
                  </h3>
                  <p className="text-xs font-semibold text-slate-500 mt-0.5">
                    {device.isIos
                      ? 'من Safari، في 3 خطوات بسيطة:'
                      : device.isSamsungBrowser
                      ? 'من متصفح سامسونج، في 3 خطوات بسيطة:'
                      : 'من Chrome، في 3 خطوات بسيطة:'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl border border-amber-300/80 text-slate-600 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              {device.isIos && !device.isSafari && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2.5">
                  <Compass size={18} className="text-amber-600 shrink-0" />
                  <span>افتح رابط المنصة في متصفح Safari أولاً لتتمكن من التثبيت.</span>
                </div>
              )}

              {!device.isIos && device.isInAppBrowser && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2.5">
                  <Smartphone size={18} className="text-amber-600 shrink-0" />
                  <span>اضغط على القائمة (⋮) بالأعلى واختر «فتح في Chrome» أولاً لتثبيت التطبيق.</span>
                </div>
              )}

              {device.isIos ? (
                <ol className="space-y-3.5 text-sm font-semibold text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className="leading-relaxed">
                      اضغط زر المشاركة{' '}
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 text-[#0D8A82] align-middle mx-0.5">
                        <Share size={13} />
                      </span>{' '}
                      أسفل الشاشة.
                    </p>
                  </li>

                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p className="leading-relaxed">
                      اختر <strong className="text-slate-900">«إضافة إلى الشاشة الرئيسية»</strong>{' '}
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 align-middle mx-0.5">
                        <PlusSquare size={13} />
                      </span>{' '}
                      <span dir="ltr" className="text-slate-500 text-xs font-bold">
                        (Add to Home Screen)
                      </span>
                      .
                    </p>
                  </li>

                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <p className="leading-relaxed">
                      اضغط <strong className="text-slate-900">«إضافة»</strong>، وسيظهر تطبيق{' '}
                      <strong className="text-[#0D8A82]">منصة الصادق</strong> بأيقونته الرسمية على الشاشة.
                    </p>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3.5 text-sm font-semibold text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <p className="leading-relaxed">
                      اضغط على قائمة المتصفح{' '}
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 text-[#0D8A82] align-middle mx-0.5">
                        <MoreVertical size={13} />
                      </span>{' '}
                      {device.isSamsungBrowser ? 'أسفل الشاشة (☰).' : 'في أعلى الشاشة.'}
                    </p>
                  </li>

                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <p className="leading-relaxed">
                      {device.isSamsungBrowser ? (
                        <>
                          اختر <strong className="text-slate-900">«إضافة الصفحة إلى»</strong> ثم{' '}
                          <strong className="text-slate-900">«الشاشة الرئيسية»</strong>{' '}
                          <span dir="ltr" className="text-slate-500 text-xs font-bold">
                            (Add page to → Home screen)
                          </span>
                          .
                        </>
                      ) : (
                        <>
                          اختر <strong className="text-slate-900">«إضافة إلى الشاشة الرئيسية»</strong> أو{' '}
                          <strong className="text-slate-900">«تثبيت التطبيق»</strong>{' '}
                          <span dir="ltr" className="text-slate-500 text-xs font-bold">
                            (Install app)
                          </span>
                          .
                        </>
                      )}
                    </p>
                  </li>

                  <li className="flex items-start gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#091523] text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <p className="leading-relaxed">
                      اضغط <strong className="text-slate-900">«تثبيت»</strong>، وسيظهر تطبيق{' '}
                      <strong className="text-[#0D8A82]">منصة الصادق</strong> بأيقونته الرسمية على الشاشة.
                    </p>
                  </li>
                </ol>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
              >
                عدم الإظهار مجدداً
              </button>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="px-6 py-2.5 rounded-xl bg-[#091523] hover:bg-[#0D8A82] text-white text-xs font-extrabold transition cursor-pointer shadow-xs"
              >
                تمام
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallPwaPrompt;
