// IndexedDB-backed queue for beneficiary records created while offline.
// A field worker's "Add Beneficiary" submission lands here first when there's no network;
// offline-sync.ts drains it back into POST /beneficiaries once connectivity returns.
const DB_NAME = "jkcip-offline";
const DB_VERSION = 1;
const STORE = "pending-beneficiaries";

export interface QueuedBeneficiary {
  localId: string;
  data: Record<string, unknown>;
  createdAt: string;
  lastError?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "localId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function notifyChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("jkcip-offline-queue-changed"));
}

export async function queueBeneficiary(data: Record<string, unknown>): Promise<QueuedBeneficiary> {
  const db = await openDb();
  const item: QueuedBeneficiary = {
    localId: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    data,
    createdAt: new Date().toISOString(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  notifyChanged();
  return item;
}

export async function listQueued(): Promise<QueuedBeneficiary[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result as QueuedBeneficiary[]).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    req.onerror = () => reject(req.error);
  });
}

export async function removeQueued(localId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(localId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  notifyChanged();
}

export async function markQueuedError(localId: string, message: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const getReq = store.get(localId);
    getReq.onsuccess = () => {
      const item = getReq.result as QueuedBeneficiary | undefined;
      if (item) store.put({ ...item, lastError: message });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  notifyChanged();
}
