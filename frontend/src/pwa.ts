import { useEffect, useState } from "react";

/**
 * Registers the service worker (public/sw.js) that makes RankUp installable and
 * lets it open offline. Only in production builds: in development it would
 * fight with Vite's instant reloading.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not fatal: the app works normally, it just can't be installed or open offline.
    });
  });
}

/** True while the device has no internet connection. */
export function useIsOffline() {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline;
}
