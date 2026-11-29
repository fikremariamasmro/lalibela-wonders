"use client";

import { useEffect } from "react";

/** Registers the offline-page service worker in production builds only (docs/standards/pwa.md). */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
