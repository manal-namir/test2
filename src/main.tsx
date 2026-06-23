import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./i18n";
import { CurrencyProvider } from "./contexts/CurrencyContext";

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <CurrencyProvider>
      <App />
    </CurrencyProvider>
  </HelmetProvider>
);

// PWA: enregistrer le service worker UNIQUEMENT en production et hors iframe/preview Lovable
const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

const isPreviewHost =
  window.location.hostname.includes("lovableproject.com") ||
  window.location.hostname.includes("lovable.app") ||
  window.location.hostname.includes("id-preview--");

if (import.meta.env.PROD && !isInIframe && !isPreviewHost && "serviceWorker" in navigator) {
  import("virtual:pwa-register").then(({ registerSW }) => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        // Nouvelle version dispo : on notifie l'UI (bandeau de mise à jour)
        (window as any).__pwaUpdateAvailable = true;
        window.__pwaReload = () => updateSW(true);
        window.dispatchEvent(new CustomEvent("pwa:update-available"));
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const check = () => registration.update().catch(() => {});
        window.__pwaForceUpdate = async () => {
          await check();
          if ((window as any).__pwaUpdateAvailable && typeof window.__pwaReload === "function") {
            window.__pwaReload();
            return;
          }
          window.location.reload();
        };
        // Vérifie régulièrement + à chaque retour d'app (web, PWA iOS/Android)
        setInterval(check, 60_000);
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
        window.addEventListener("focus", check);
        window.addEventListener("online", check);
        // iOS PWA / Safari : restauration depuis bfcache après réouverture
        window.addEventListener("pageshow", (e) => {
          if ((e as PageTransitionEvent).persisted) check();
        });
      },
    });

    // Quand le SW prend le contrôle (nouvelle version active), on recharge la page
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  });
} else if ((isInIframe || isPreviewHost) && "serviceWorker" in navigator) {
  window.__pwaForceUpdate = async () => window.location.reload();
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
  if ("caches" in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
}
