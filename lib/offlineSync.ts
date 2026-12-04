"use client";

import { v4 as uuidv4 } from "uuid";

export type OfflineOrderStatus = "PENDING" | "CONFLICT" | "SYNCED";

export interface OfflineOrderItem {
  id?: string;
  variantId: string;
  name: string;
  price: number;
  qty: number;
  serialNumber?: string;
  dispensedVolumeLiters?: number;
}

export interface OfflineOrderPayload {
  id: string;
  idempotencyKey: string;
  createdAt: string;
  branchId: string;
  sessionId: string;
  customerId?: string;
  items: OfflineOrderItem[];
  paymentMethod: string;
  subtotal: number;
  total: number;
  discount?: number;
  appliedVouchers?: string[];
  notes?: string;
  synced: boolean;
  status?: OfflineOrderStatus;
  conflictReason?: string;
  retryCount?: number;
  lastAttemptAt?: string;
}

export interface OfflineStorageStats {
  engine: "indexeddb" | "memory";
  catalogCount: number;
  pendingCount: number;
  conflictCount: number;
  totalQueued: number;
}

export interface OfflineSyncResult {
  synced: number;
  failed: number;
  conflicted: number;
  remaining: OfflineOrderPayload[];
}

const LEGACY_CATALOG_KEY = "xonit_offline_catalog";
const LEGACY_QUEUE_KEY = "xonit_offline_order_queue";
const LEGACY_LOCALSTORAGE_WARN_BYTES = 4_500_000;

const DB_NAME = "xonit_pos_offline_db";
const DB_VERSION = 1;
const STORE_CATALOG = "catalog";
const STORE_ORDERS = "orders";
const CATALOG_RECORD_KEY = "current";
const MAX_CACHED_PRODUCTS = 5000;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDB()) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG);
      }
      if (!db.objectStoreNames.contains(STORE_ORDERS)) {
        db.createObjectStore(STORE_ORDERS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB"));
  });
}

async function idbGetCatalog(db: IDBDatabase): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATALOG, "readonly");
    const req = tx.objectStore(STORE_CATALOG).get(CATALOG_RECORD_KEY);
    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => reject(req.error || new Error("Failed reading cached catalog"));
  });
}

async function idbSaveCatalog(db: IDBDatabase, products: any[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CATALOG, "readwrite");
    tx.objectStore(STORE_CATALOG).put(products, CATALOG_RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed persisting cached catalog"));
  });
}

async function idbGetOrders(db: IDBDatabase): Promise<OfflineOrderPayload[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, "readonly");
    const req = tx.objectStore(STORE_ORDERS).getAll();
    req.onsuccess = () => {
      const rows = Array.isArray(req.result) ? (req.result as OfflineOrderPayload[]) : [];
      rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(rows);
    };
    req.onerror = () => reject(req.error || new Error("Failed reading queued orders"));
  });
}

async function idbPutOrder(db: IDBDatabase, order: OfflineOrderPayload): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, "readwrite");
    tx.objectStore(STORE_ORDERS).put(order);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed writing offline order"));
  });
}

async function idbDeleteOrder(db: IDBDatabase, orderId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, "readwrite");
    tx.objectStore(STORE_ORDERS).delete(orderId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed deleting offline order"));
  });
}

async function idbClearOrders(db: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, "readwrite");
    tx.objectStore(STORE_ORDERS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed clearing offline orders"));
  });
}

function normalizeOrder(raw: OfflineOrderPayload): OfflineOrderPayload {
  const status: OfflineOrderStatus = raw.synced
    ? "SYNCED"
    : raw.status === "CONFLICT"
    ? "CONFLICT"
    : "PENDING";

  return {
    ...raw,
    status,
    synced: status === "SYNCED",
    retryCount: typeof raw.retryCount === "number" ? raw.retryCount : 0,
  };
}

/**
 * Classifies an error thrown during syncFn into either transient network failure
 * (stays PENDING for retry) or a deterministic server rejection/conflict (CONFLICT).
 */
export function classifySyncError(err: any): {
  isConflict: boolean;
  reason: string;
} {
  const httpStatus = err?.response?.status ?? err?.status;
  const serverMessage =
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    (typeof err?.response?.data?.error === "string" ? err.response.data.error : undefined);

  const isTransientNetwork =
    (typeof navigator !== "undefined" && navigator.onLine === false) ||
    err?.code === "ERR_NETWORK" ||
    err?.code === "ECONNABORTED" ||
    (!err?.response && typeof httpStatus !== "number" && err?.isAxiosError === true) ||
    (typeof httpStatus === "number" && httpStatus >= 500);

  if (isTransientNetwork) {
    return {
      isConflict: false,
      reason: serverMessage || err?.message || "Temporary network or server outage",
    };
  }

  // HTTP 4xx (400 stock mismatch, 404 voucher/variant missing, 409 conflict, 422 validation) or explicit Error
  if (typeof httpStatus === "number" && httpStatus >= 400 && httpStatus < 500) {
    return {
      isConflict: true,
      reason: serverMessage || err?.message || `Server rejected order (HTTP ${httpStatus})`,
    };
  }

  if (serverMessage) {
    return { isConflict: true, reason: serverMessage };
  }

  const msg = String(err?.message || "Order synchronization failed");
  const lower = msg.toLowerCase();
  const looksLikeNetwork =
    lower.includes("network") ||
    lower.includes("failed to fetch") ||
    lower.includes("timeout") ||
    lower.includes("offline") ||
    lower.includes("econnrefused");

  return {
    isConflict: !looksLikeNetwork,
    reason: msg,
  };
}

function readLegacyLocalStorage(): { catalog: any[]; orders: OfflineOrderPayload[] } {
  if (typeof localStorage === "undefined") {
    return { catalog: [], orders: [] };
  }
  let catalog: any[] = [];
  let orders: OfflineOrderPayload[] = [];
  try {
    const rawCat = localStorage.getItem(LEGACY_CATALOG_KEY);
    if (rawCat) {
      const parsed = JSON.parse(rawCat);
      if (Array.isArray(parsed)) catalog = parsed;
    }
  } catch {
    catalog = [];
  }
  try {
    const rawQueue = localStorage.getItem(LEGACY_QUEUE_KEY);
    if (rawQueue) {
      const parsed = JSON.parse(rawQueue);
      if (Array.isArray(parsed)) orders = parsed.map(normalizeOrder);
    }
  } catch {
    orders = [];
  }
  return { catalog, orders };
}

export class OfflineStorageManager {
  private static memoryCatalog: any[] = [];
  private static memoryOrders: OfflineOrderPayload[] = [];
  private static dbPromise: Promise<IDBDatabase> | null = null;
  private static initPromise: Promise<void> | null = null;
  private static initialized = false;
  private static engine: "indexeddb" | "memory" = hasIndexedDB() ? "indexeddb" : "memory";
  private static listeners = new Set<() => void>();
  private static writeChain: Promise<void> = Promise.resolve();

  private static notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Ignore subscriber errors
      }
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("xonit-offline-queue-change"));
    }
  }

  static subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static async getDb(): Promise<IDBDatabase | null> {
    if (!hasIndexedDB()) {
      this.engine = "memory";
      return null;
    }
    try {
      if (!this.dbPromise) {
        this.dbPromise = openDatabase();
      }
      const db = await this.dbPromise;
      this.engine = "indexeddb";
      return db;
    } catch {
      this.dbPromise = null;
      this.engine = "memory";
      return null;
    }
  }

  private static enqueueWrite(task: (db: IDBDatabase | null) => Promise<void>): Promise<void> {
    const next = this.writeChain
      .then(async () => {
        const db = await this.getDb();
        await task(db);
      })
      .catch((err) => {
        console.warn("[OfflineSync] IndexedDB write failed, keeping RAM mirror:", err);
      });
    this.writeChain = next;
    return next;
  }

  /**
   * Initializes IndexedDB, hydrates RAM cache, and runs one-time migration
   * from legacy localStorage keys (`xonit_offline_catalog`, `xonit_offline_order_queue`).
   */
  static async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const legacy = readLegacyLocalStorage();
      const db = await this.getDb();

      if (db) {
        try {
          const [idbCatalog, idbOrders] = await Promise.all([
            idbGetCatalog(db),
            idbGetOrders(db),
          ]);

          // Merge cached catalog preferring current RAM/IDB items over legacy localStorage
          if (idbCatalog.length > 0) {
            this.memoryCatalog = idbCatalog;
          } else if (legacy.catalog.length > 0) {
            this.memoryCatalog = legacy.catalog.slice(0, MAX_CACHED_PRODUCTS);
            await idbSaveCatalog(db, this.memoryCatalog);
          }

          // Merge any legacy orders that aren't in IndexedDB yet
          const mergedMap = new Map<string, OfflineOrderPayload>();
          for (const ord of idbOrders) {
            mergedMap.set(ord.id, normalizeOrder(ord));
          }
          for (const ord of legacy.orders) {
            if (!mergedMap.has(ord.id)) {
              const norm = normalizeOrder(ord);
              mergedMap.set(norm.id, norm);
              await idbPutOrder(db, norm);
            }
          }
          this.memoryOrders = Array.from(mergedMap.values()).filter((o) => !o.synced);

          // Remove legacy localStorage keys once safely migrated into IndexedDB
          if (typeof localStorage !== "undefined") {
            localStorage.removeItem(LEGACY_CATALOG_KEY);
            localStorage.removeItem(LEGACY_QUEUE_KEY);
          }
        } catch (err) {
          console.warn("[OfflineSync] Failed hydrating from IndexedDB:", err);
        }
      } else {
        // Fallback for environments without IndexedDB (Node SSR / stripped test runners)
        if (this.memoryCatalog.length === 0 && legacy.catalog.length > 0) {
          this.memoryCatalog = legacy.catalog.slice(0, MAX_CACHED_PRODUCTS);
        }
        if (this.memoryOrders.length === 0 && legacy.orders.length > 0) {
          this.memoryOrders = legacy.orders.filter((o) => !o.synced);
        }
      }

      this.initialized = true;
      this.notify();
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  static getStorageStats(): OfflineStorageStats {
    const activeOrders = this.memoryOrders.filter((o) => !o.synced && o.status !== "SYNCED");
    const conflictCount = activeOrders.filter((o) => o.status === "CONFLICT").length;
    const pendingCount = activeOrders.filter((o) => o.status !== "CONFLICT").length;
    return {
      engine: this.engine,
      catalogCount: this.memoryCatalog.length,
      pendingCount,
      conflictCount,
      totalQueued: activeOrders.length,
    };
  }

  /**
   * Merges loaded products into the IndexedDB-backed offline catalog mirror
   * (supporting thousands of products without hitting the 5MB localStorage wall).
   */
  static cacheCatalog(products: any[]): void {
    if (!Array.isArray(products) || products.length === 0) return;

    const byId = new Map<string, any>();
    for (const existing of this.memoryCatalog) {
      if (existing?.id) byId.set(existing.id, existing);
    }

    let changed = false;
    for (const product of products) {
      if (!product?.id) continue;
      const prev = byId.get(product.id);
      if (!prev || JSON.stringify(prev) !== JSON.stringify(product)) {
        byId.set(product.id, product);
        changed = true;
      }
    }

    if (!changed) return;

    const merged = Array.from(byId.values()).slice(-MAX_CACHED_PRODUCTS);
    this.memoryCatalog = merged;
    this.notify();

    void this.enqueueWrite(async (db) => {
      if (db) {
        await idbSaveCatalog(db, merged);
      } else if (typeof localStorage !== "undefined") {
        // Guard localStorage fallback only when IndexedDB is completely absent
        const serialized = JSON.stringify(merged);
        if (serialized.length < LEGACY_LOCALSTORAGE_WARN_BYTES) {
          try {
            localStorage.setItem(LEGACY_CATALOG_KEY, serialized);
          } catch {
            // Best-effort fallback
          }
        }
      }
    });
  }

  static async cacheCatalogAsync(products: any[]): Promise<void> {
    await this.init();
    this.cacheCatalog(products);
    await this.writeChain;
  }

  static getCachedCatalog(): any[] {
    if (!this.initialized && this.memoryCatalog.length === 0) {
      const legacy = readLegacyLocalStorage();
      if (legacy.catalog.length > 0) {
        this.memoryCatalog = legacy.catalog;
      }
    }
    return this.memoryCatalog;
  }

  static findOfflineItem(query: string): { product: any; variant: any } | null {
    const catalog = this.getCachedCatalog();
    const q = query.trim().toLowerCase();
    if (!q) return null;

    for (const product of catalog) {
      if (product.variants && Array.isArray(product.variants)) {
        const match = product.variants.find(
          (v: any) =>
            v.sku?.toLowerCase() === q ||
            v.barcode?.toLowerCase() === q ||
            v.id?.toLowerCase() === q
        );
        if (match) return { product, variant: match };
      }
    }

    // Embedded Price/Weight Barcode check (EAN-13 starting with 20-29)
    if (q.length === 13 && /^2\d/.test(q)) {
      const itemCode = q.substring(2, 7);
      for (const product of catalog) {
        if (product.variants && Array.isArray(product.variants)) {
          const match = product.variants.find(
            (v: any) =>
              v.sku?.toLowerCase().includes(itemCode) ||
              v.barcode?.toLowerCase().includes(itemCode)
          );
          if (match) return { product, variant: match };
        }
      }
    }

    return null;
  }

  static queueOfflineOrder(
    order: Omit<OfflineOrderPayload, "id" | "idempotencyKey" | "createdAt" | "synced" | "status">
  ): OfflineOrderPayload {
    const fullOrder: OfflineOrderPayload = {
      ...order,
      id: `OFFLINE-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      idempotencyKey: uuidv4(),
      createdAt: new Date().toISOString(),
      synced: false,
      status: "PENDING",
      retryCount: 0,
    };

    this.memoryOrders = [...this.memoryOrders, fullOrder];
    this.notify();

    void this.enqueueWrite(async (db) => {
      if (db) {
        await idbPutOrder(db, fullOrder);
      } else if (typeof localStorage !== "undefined") {
        try {
          localStorage.setItem(LEGACY_QUEUE_KEY, JSON.stringify(this.memoryOrders));
        } catch {
          // Best-effort fallback
        }
      }
    });

    return fullOrder;
  }

  static getQueuedOrders(): OfflineOrderPayload[] {
    if (!this.initialized && this.memoryOrders.length === 0) {
      const legacy = readLegacyLocalStorage();
      if (legacy.orders.length > 0) {
        this.memoryOrders = legacy.orders.filter((o) => !o.synced);
      }
    }
    return this.memoryOrders.filter((o) => !o.synced && o.status !== "SYNCED");
  }

  static getConflictedOrders(): OfflineOrderPayload[] {
    return this.getQueuedOrders().filter((o) => o.status === "CONFLICT");
  }

  /**
   * Synchronizes queued offline orders against the backend.
   * By default, orders marked CONFLICT wait for explicit cashier reconciliation.
   */
  static async syncQueuedOrders(
    syncFn: (order: OfflineOrderPayload) => Promise<any>,
    options: { includeConflicts?: boolean } = {}
  ): Promise<OfflineSyncResult> {
    await this.init();
    const queue = this.getQueuedOrders();
    if (queue.length === 0) {
      return { synced: 0, failed: 0, conflicted: 0, remaining: [] };
    }

    let syncedCount = 0;
    let failedCount = 0;
    let conflictedCount = 0;
    const remaining: OfflineOrderPayload[] = [];

    for (const order of queue) {
      if (order.status === "CONFLICT" && !options.includeConflicts) {
        conflictedCount++;
        remaining.push(order);
        continue;
      }

      try {
        await syncFn(order);
        syncedCount++;
        await this.enqueueWrite(async (db) => {
          if (db) await idbDeleteOrder(db, order.id);
        });
      } catch (err) {
        const classified = classifySyncError(err);
        const updated: OfflineOrderPayload = {
          ...order,
          status: classified.isConflict ? "CONFLICT" : "PENDING",
          conflictReason: classified.isConflict ? classified.reason : undefined,
          retryCount: (order.retryCount || 0) + 1,
          lastAttemptAt: new Date().toISOString(),
        };
        if (updated.status === "CONFLICT") {
          conflictedCount++;
        } else {
          failedCount++;
        }
        remaining.push(updated);
        await this.enqueueWrite(async (db) => {
          if (db) await idbPutOrder(db, updated);
        });
      }
    }

    this.memoryOrders = remaining;
    if (!hasIndexedDB() && typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(LEGACY_QUEUE_KEY, JSON.stringify(remaining));
      } catch {
        // ignore
      }
    }
    this.notify();

    return { synced: syncedCount, failed: failedCount, conflicted: conflictedCount, remaining };
  }

  static async retrySingleOrder(
    orderId: string,
    syncFn: (order: OfflineOrderPayload) => Promise<any>
  ): Promise<{ ok: boolean; order?: OfflineOrderPayload; error?: string }> {
    await this.init();
    const target = this.memoryOrders.find((o) => o.id === orderId);
    if (!target) {
      return { ok: false, error: "Offline order no longer in queue" };
    }

    try {
      await syncFn(target);
      this.memoryOrders = this.memoryOrders.filter((o) => o.id !== orderId);
      await this.enqueueWrite(async (db) => {
        if (db) await idbDeleteOrder(db, orderId);
      });
      this.notify();
      return { ok: true };
    } catch (err) {
      const classified = classifySyncError(err);
      const updated: OfflineOrderPayload = {
        ...target,
        status: classified.isConflict ? "CONFLICT" : "PENDING",
        conflictReason: classified.isConflict ? classified.reason : undefined,
        retryCount: (target.retryCount || 0) + 1,
        lastAttemptAt: new Date().toISOString(),
      };
      this.memoryOrders = this.memoryOrders.map((o) => (o.id === orderId ? updated : o));
      await this.enqueueWrite(async (db) => {
        if (db) await idbPutOrder(db, updated);
      });
      this.notify();
      return { ok: false, order: updated, error: classified.reason };
    }
  }

  static async resolveOrderConflict(
    orderId: string,
    updater: (order: OfflineOrderPayload) => OfflineOrderPayload
  ): Promise<OfflineOrderPayload | null> {
    await this.init();
    const target = this.memoryOrders.find((o) => o.id === orderId);
    if (!target) return null;

    const updated = normalizeOrder({
      ...updater(target),
      id: target.id,
      idempotencyKey: target.idempotencyKey,
      status: "PENDING",
      conflictReason: undefined,
      synced: false,
    });

    this.memoryOrders = this.memoryOrders.map((o) => (o.id === orderId ? updated : o));
    await this.enqueueWrite(async (db) => {
      if (db) await idbPutOrder(db, updated);
    });
    this.notify();
    return updated;
  }

  static async discardQueuedOrder(orderId: string): Promise<void> {
    await this.init();
    this.memoryOrders = this.memoryOrders.filter((o) => o.id !== orderId);
    await this.enqueueWrite(async (db) => {
      if (db) await idbDeleteOrder(db, orderId);
    });
    if (!hasIndexedDB() && typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(LEGACY_QUEUE_KEY, JSON.stringify(this.memoryOrders));
      } catch {
        // ignore
      }
    }
    this.notify();
  }

  static clearQueue(): void {
    this.memoryOrders = [];
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LEGACY_QUEUE_KEY);
    }
    void this.enqueueWrite(async (db) => {
      if (db) await idbClearOrders(db);
    });
    this.notify();
  }

  /**
   * Test-only helper to reset singleton RAM state cleanly between unit cases.
   */
  static _resetForTest(): void {
    this.memoryCatalog = [];
    this.memoryOrders = [];
    this.initialized = false;
    this.initPromise = null;
    this.dbPromise = null;
    this.writeChain = Promise.resolve();
    this.listeners.clear();
  }
}
