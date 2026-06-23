import { useEffect, useState } from "react";

declare global {
  interface Window {
    __pwaReload?: () => void;
    __pwaForceUpdate?: () => Promise<void> | void;
    __pwaUpdateAvailable?: boolean;
  }
}

const EVENT_AVAILABLE = "pwa:update-available";

export const usePWAUpdate = () => {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const handler = () => setUpdateReady(true);
    window.addEventListener(EVENT_AVAILABLE, handler);
    // Si l'event est arrivé avant le montage
    if ((window as any).__pwaUpdateAvailable) setUpdateReady(true);
    return () => window.removeEventListener(EVENT_AVAILABLE, handler);
  }, []);

  const reload = async () => {
    if (typeof window.__pwaForceUpdate === "function") {
      await window.__pwaForceUpdate();
      return;
    }

    if (typeof window.__pwaReload === "function") {
      window.__pwaReload();
      return;
    }

    window.location.reload();
  };

  return { updateReady, reload };
};

export const PWA_UPDATE_EVENT = EVENT_AVAILABLE;
