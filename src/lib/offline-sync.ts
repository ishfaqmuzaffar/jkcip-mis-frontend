"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { listQueued, removeQueued, markQueuedError, QueuedBeneficiary } from "./offline-queue";

let syncing = false;

/** Drains the offline queue into POST /beneficiaries. Safe to call anytime (a tab reload,
 * the 'online' event, or the periodic fallback timer) - re-entrant calls are no-ops. */
export async function trySyncQueue(): Promise<{ synced: number; failed: number }> {
  if (syncing || typeof navigator === "undefined" || !navigator.onLine) return { synced: 0, failed: 0 };
  syncing = true;
  let synced = 0;
  let failed = 0;
  try {
    const items = await listQueued();
    for (const item of items) {
      try {
        await api.post("/beneficiaries", item.data);
        await removeQueued(item.localId);
        synced++;
      } catch (err: any) {
        failed++;
        const message = err?.response?.data?.message || err?.message || "Sync failed";
        await markQueuedError(item.localId, String(message));
        // No response at all means the network dropped again mid-sync; stop and retry later
        // rather than burning through the rest of the queue against a dead connection. A real
        // 4xx/5xx (bad data, server error) stays queued with its message but doesn't block the rest.
        if (!err?.response) break;
      }
    }
  } finally {
    syncing = false;
  }
  return { synced, failed };
}

export function useOfflineQueue() {
  const [items, setItems] = useState<QueuedBeneficiary[]>([]);
  const [isOnline, setIsOnline] = useState(true);

  const refresh = useCallback(() => {
    listQueued().then(setItems).catch(() => {});
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    refresh();

    const onChange = () => refresh();
    const onOnline = async () => {
      setIsOnline(true);
      await trySyncQueue();
      refresh();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("jkcip-offline-queue-changed", onChange);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    // Fallback for flaky connections that never fire a clean 'online' event.
    const interval = setInterval(() => {
      if (navigator.onLine) trySyncQueue().then(refresh);
    }, 30000);

    return () => {
      window.removeEventListener("jkcip-offline-queue-changed", onChange);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(interval);
    };
  }, [refresh]);

  const syncNow = useCallback(async () => {
    const result = await trySyncQueue();
    refresh();
    return result;
  }, [refresh]);

  return { items, isOnline, pendingCount: items.length, syncNow };
}
