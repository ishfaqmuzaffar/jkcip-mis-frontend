"use client";
import { useEffect } from "react";

/** Registers the app-shell service worker (see public/sw.js) and kicks off one offline-queue
 * sync attempt on load, in case records were queued in a previous session. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline collection still works without it (the queue is IndexedDB, not SW-dependent) -
      // this only costs installability and the offline app-shell fallback.
    });
  }, []);
  return null;
}
