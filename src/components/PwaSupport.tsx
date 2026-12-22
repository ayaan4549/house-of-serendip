import { useEffect, useState } from "react";

/**
 * Installable-app support for every part of the site (storefront, accounts, artisan portal, Super Admin,
 * Sri Lanka Operations):
 * - registers the service worker (static files only; see src/lib/pwa.ts);
 * - offers a new version when one is deployed ("Update" reloads into it);
 * - shows a clear notice while offline, and when the connection returns;
 * - offers installation (Android/desktop) or Add to Home Screen guidance (iPhone/iPad).
 * Wording follows the artisan/operations language choice (English, Sinhala, Tamil).
 */
type Lang = "en" | "si" | "ta";
const T: Record<string, [string, string, string]> = {
  offline: [
    "You are offline. Orders, stock movements, approvals and payments need a connection, and nothing is sent or saved until you reconnect.",
    "ඔබ අන්තර්ජාලයට සම්බන්ධ නැත. ඇණවුම්, තොග, අනුමැති සහ ගෙවීම් සඳහා සම්බන්ධතාවය අවශ්‍යයි. නැවත සම්බන්ධ වන තුරු කිසිවක් යවනු හෝ සුරැකෙනු නොලැබේ.",
    "நீங்கள் இணைய இணைப்பில் இல்லை. ஆர்டர்கள், இருப்பு, ஒப்புதல்கள் மற்றும் கொடுப்பனவுகளுக்கு இணைப்பு தேவை; மீண்டும் இணையும் வரை எதுவும் அனுப்பப்படாது அல்லது சேமிக்கப்படாது.",
  ],
  online: [
    "You are back online. Please refresh before continuing so prices and stock are up to date.",
    "ඔබ නැවත සම්බන්ධ විය. මිල සහ තොග යාවත්කාලීන වීමට ඉදිරියට යාමට පෙර නැවුම් කරන්න.",
    "மீண்டும் இணைந்துவிட்டீர்கள். விலைகளும் இருப்பும் புதுப்பிக்கப்பட தொடர்வதற்கு முன் புதுப்பிக்கவும்.",
  ],
  refresh: ["Refresh", "නැවුම් කරන්න", "புதுப்பி"],
  update: [
    "A new version of House of Serendip is available.",
    "House of Serendip හි නව අනුවාදයක් ඇත.",
    "House of Serendip இன் புதிய பதிப்பு கிடைக்கிறது.",
  ],
  updateNow: ["Update", "යාවත්කාලීන කරන්න", "புதுப்பி"],
  install: [
    "Install House of Serendip on this device for quicker access.",
    "ඉක්මන් ප්‍රවේශය සඳහා මෙම උපාංගයේ House of Serendip ස්ථාපනය කරන්න.",
    "விரைவான அணுகலுக்கு இந்தச் சாதனத்தில் House of Serendip ஐ நிறுவவும்.",
  ],
  installNow: ["Install", "ස්ථාපනය කරන්න", "நிறுவு"],
  ios: [
    "To install on iPhone or iPad: tap Share, then “Add to Home Screen”.",
    "iPhone හෝ iPad හි ස්ථාපනය කිරීමට: Share ඔබා, පසුව “Add to Home Screen” තෝරන්න.",
    "iPhone அல்லது iPad இல் நிறுவ: Share ஐத் தட்டி, பின் “Add to Home Screen” ஐத் தேர்ந்தெடுக்கவும்.",
  ],
  dismiss: ["Not now", "දැන් නොවේ", "இப்போது வேண்டாம்"],
};
const IDX: Record<Lang, number> = { en: 0, si: 1, ta: 2 };

function currentLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    const stored = localStorage.getItem("hos-ops-lang");
    const l = q || stored || "en";
    return l === "si" || l === "ta" ? l : "en";
  } catch {
    return "en";
  }
}
const DISMISS_KEY = "hos-pwa-install-dismissed";
const dismissedRecently = () => {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < 30 * 86_400_000;
  } catch {
    return true;
  }
};
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

export function PwaSupport() {
  const [lang, setLang] = useState<Lang>("en");
  const [offline, setOffline] = useState(false);
  const [backOnline, setBackOnline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [iosTip, setIosTip] = useState(false);
  const t = (k: keyof typeof T) => T[k]![IDX[lang]];

  useEffect(() => {
    setLang(currentLang());
    setOffline(!navigator.onLine);
    const goOff = () => {
      setOffline(true);
      setBackOnline(false);
    };
    const goOn = () => {
      setOffline(false);
      setBackOnline(true);
    };
    addEventListener("offline", goOff);
    addEventListener("online", goOn);

    // Service worker: production only (a development server would cache nothing useful).
    let timer: ReturnType<typeof setInterval> | undefined;
    if (
      "serviceWorker" in navigator &&
      (location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          const watch = (w: ServiceWorker | null) => {
            if (!w) return;
            w.addEventListener("statechange", () => {
              if (w.state === "installed" && navigator.serviceWorker.controller) setWaiting(w);
            });
          };
          if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
          reg.addEventListener("updatefound", () => watch(reg.installing));
          timer = setInterval(() => void reg.update().catch(() => {}), 60 * 60 * 1000);
        })
        .catch(() => {});
      // Reload only when an existing version is replaced (after "Update"), never on a first visit.
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading || !hadController) return;
        reloading = true;
        location.reload();
      });
    }

    // Installation: Android and desktop browsers fire beforeinstallprompt; iPhone/iPad need guidance.
    const standalone =
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      if (!standalone && !dismissedRecently()) setInstallEvt(e as InstallEvent);
    };
    addEventListener("beforeinstallprompt", onPrompt);
    const ua = navigator.userAgent;
    const ios =
      /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (ios && safari && !standalone && !dismissedRecently()) {
      // Offer it on workspace and account pages, or after a couple of page views on the shop.
      const views = Number(sessionStorage.getItem("hos-pwa-views") ?? 0) + 1;
      sessionStorage.setItem("hos-pwa-views", String(views));
      if (/^\/(admin|operations|artisan|account)/.test(location.pathname) || views >= 3)
        setIosTip(true);
    }
    return () => {
      removeEventListener("offline", goOff);
      removeEventListener("online", goOn);
      removeEventListener("beforeinstallprompt", onPrompt);
      if (timer) clearInterval(timer);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* private browsing */
    }
    setInstallEvt(null);
    setIosTip(false);
  };
  const bar =
    "fixed inset-x-0 z-[60] mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3 text-sm shadow-lg sm:rounded-md";
  const btn = "min-h-11 rounded-md px-4 py-2 font-medium";
  return (
    <>
      {offline && (
        <div role="alert" className={`${bar} top-0 bg-amber-100 text-amber-950 sm:top-2`}>
          <span className="flex-1">{t("offline")}</span>
        </div>
      )}
      {backOnline && !offline && (
        <div role="status" className={`${bar} top-0 bg-emerald-100 text-emerald-950 sm:top-2`}>
          <span className="flex-1">{t("online")}</span>
          <button
            className={`${btn} bg-teal-deep text-primary-foreground`}
            onClick={() => location.reload()}
          >
            {t("refresh")}
          </button>
          <button
            className={`${btn} border border-emerald-900/30`}
            onClick={() => setBackOnline(false)}
          >
            ×
          </button>
        </div>
      )}
      {waiting && (
        <div
          role="status"
          className={`${bar} bottom-0 bg-teal-deep text-primary-foreground sm:bottom-3`}
        >
          <span className="flex-1">{t("update")}</span>
          <button
            className={`${btn} bg-gold text-teal-deep`}
            onClick={() => waiting.postMessage("SKIP_WAITING")}
          >
            {t("updateNow")}
          </button>
        </div>
      )}
      {!waiting && (installEvt || iosTip) && (
        <div
          role="dialog"
          aria-label="Install app"
          className={`${bar} bottom-0 border bg-card text-foreground sm:bottom-3`}
        >
          <img src="/pwa/icon-192.png" alt="" width={36} height={36} className="rounded" />
          <span className="flex-1">{installEvt ? t("install") : t("ios")}</span>
          {installEvt && (
            <button
              className={`${btn} bg-teal-deep text-primary-foreground`}
              onClick={async () => {
                await installEvt.prompt();
                await installEvt.userChoice.catch(() => null);
                setInstallEvt(null);
              }}
            >
              {t("installNow")}
            </button>
          )}
          <button className={`${btn} border`} onClick={dismiss}>
            {t("dismiss")}
          </button>
        </div>
      )}
    </>
  );
}
