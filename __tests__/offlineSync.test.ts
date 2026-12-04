import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { OfflineStorageManager, classifySyncError } from "../lib/offlineSync";

class MemoryIDBObjectStore {
  private map = new Map<string, any>();
  private keyPath?: string;
  constructor(keyPath?: string) {
    this.keyPath = keyPath;
  }
  get(key: string) {
    const req: any = { result: this.map.get(key), onsuccess: null, onerror: null };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  }
  getAll() {
    const req: any = {
      result: Array.from(this.map.values()),
      onsuccess: null,
      onerror: null,
    };
    queueMicrotask(() => req.onsuccess?.());
    return req;
  }
  put(value: any, explicitKey?: string) {
    const k = explicitKey || (this.keyPath ? value[this.keyPath] : undefined);
    if (k !== undefined) this.map.set(String(k), structuredClone(value));
  }
  delete(key: string) {
    this.map.delete(String(key));
  }
  clear() {
    this.map.clear();
  }
}

function createFakeIndexedDB() {
  const stores = new Map<string, MemoryIDBObjectStore>();
  return {
    stores,
    open(_name: string, _version: number) {
      const req: any = {
        result: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
      };
      const db = {
        objectStoreNames: {
          contains: (name: string) => stores.has(name),
        },
        createObjectStore: (name: string, opts?: { keyPath?: string }) => {
          const s = new MemoryIDBObjectStore(opts?.keyPath);
          stores.set(name, s);
          return s;
        },
        transaction: (storeName: string) => {
          const tx: any = {
            oncomplete: null,
            onerror: null,
            objectStore: () => stores.get(storeName),
          };
          queueMicrotask(() => tx.oncomplete?.());
          return tx;
        },
      };
      req.result = db;
      queueMicrotask(() => {
        if (!stores.has("catalog") || !stores.has("orders")) {
          req.onupgradeneeded?.();
        }
        req.onsuccess?.();
      });
      return req;
    },
  };
}

function createFakeLocalStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => {
      data.set(k, String(v));
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
    clear: () => data.clear(),
  };
}

describe("OfflineStorageManager (IndexedDB + Conflict Reconciliation)", () => {
  let fakeIdb: ReturnType<typeof createFakeIndexedDB>;
  let fakeLs: ReturnType<typeof createFakeLocalStorage>;
  const origNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  beforeEach(() => {
    OfflineStorageManager._resetForTest();
    fakeIdb = createFakeIndexedDB();
    fakeLs = createFakeLocalStorage();
    (globalThis as any).indexedDB = fakeIdb;
    (globalThis as any).localStorage = fakeLs;
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true,
    });
  });

  afterEach(() => {
    OfflineStorageManager._resetForTest();
    delete (globalThis as any).indexedDB;
    delete (globalThis as any).localStorage;
    if (origNavigatorDesc) {
      Object.defineProperty(globalThis, "navigator", origNavigatorDesc);
    } else {
      delete (globalThis as any).navigator;
    }
  });

  it("migrates legacy localStorage catalog and orders into IndexedDB and clears legacy keys", async () => {
    fakeLs.setItem(
      "xonit_offline_catalog",
      JSON.stringify([
        {
          id: "prod-1",
          name: "Mobil 1 5W-30",
          variants: [{ id: "var-1", sku: "MOB-5W30", barcode: "8901234", price: 4500 }],
        },
      ])
    );
    fakeLs.setItem(
      "xonit_offline_order_queue",
      JSON.stringify([
        {
          id: "OFFLINE-LEGACY-1",
          idempotencyKey: "idem-legacy-1",
          createdAt: "2026-12-01T10:00:00.000Z",
          branchId: "br-1",
          sessionId: "sess-1",
          items: [{ variantId: "var-1", name: "Mobil 1", price: 4500, qty: 1 }],
          paymentMethod: "CASH",
          subtotal: 4500,
          total: 4500,
          synced: false,
        },
      ])
    );

    await OfflineStorageManager.init();

    assert.equal(fakeLs.getItem("xonit_offline_catalog"), null);
    assert.equal(fakeLs.getItem("xonit_offline_order_queue"), null);

    const stats = OfflineStorageManager.getStorageStats();
    assert.equal(stats.engine, "indexeddb");
    assert.equal(stats.catalogCount, 1);
    assert.equal(stats.pendingCount, 1);
    assert.equal(stats.conflictCount, 0);

    const hit = OfflineStorageManager.findOfflineItem("MOB-5W30");
    assert.ok(hit);
    assert.equal(hit.variant.id, "var-1");
  });

  it("classifies network outages as PENDING and 4xx stock/business rejections as CONFLICT", () => {
    assert.deepEqual(
      classifySyncError({ isAxiosError: true, code: "ERR_NETWORK", message: "Network Error" }),
      { isConflict: false, reason: "Network Error" }
    );

    const stockConflict = classifySyncError({
      isAxiosError: true,
      response: {
        status: 400,
        data: { error: { message: "Insufficient stock for Mobil 1 5W-30 (Available: 1)" } },
      },
    });
    assert.equal(stockConflict.isConflict, true);
    assert.match(stockConflict.reason, /Insufficient stock/);
  });

  it("marks conflicted orders, allows resolution with recalculated totals, and clears queue on retry", async () => {
    await OfflineStorageManager.init();

    const queued = OfflineStorageManager.queueOfflineOrder({
      branchId: "br-1",
      sessionId: "OFFLINE_SESSION",
      items: [{ variantId: "var-1", name: "Mobil 1 5W-30", price: 4500, qty: 5 }],
      paymentMethod: "CASH",
      subtotal: 22500,
      discount: 500,
      total: 22000,
    });

    const firstPass = await OfflineStorageManager.syncQueuedOrders(async () => {
      const err: any = new Error("Bad Request");
      err.isAxiosError = true;
      err.response = {
        status: 400,
        data: { error: { message: "Insufficient stock: requested 5, available 2" } },
      };
      throw err;
    });

    assert.equal(firstPass.synced, 0);
    assert.equal(firstPass.conflicted, 1);
    assert.equal(firstPass.remaining[0].status, "CONFLICT");
    assert.match(firstPass.remaining[0].conflictReason || "", /Insufficient stock/);

    // Subsequent blind auto-sync skips conflicted orders until cashier resolves them
    const autoSkipped = await OfflineStorageManager.syncQueuedOrders(async () => ({ ok: true }));
    assert.equal(autoSkipped.synced, 0);
    assert.equal(autoSkipped.conflicted, 1);

    // Cashier adjusts qty from 5 -> 2 via reconciliation UI
    const resolved = await OfflineStorageManager.resolveOrderConflict(queued.id, (curr) => ({
      ...curr,
      items: curr.items.map((it) => ({ ...it, qty: 2 })),
      subtotal: 9000,
      total: 8500,
    }));

    assert.ok(resolved);
    assert.equal(resolved.status, "PENDING");
    assert.equal(resolved.conflictReason, undefined);
    assert.equal(resolved.total, 8500);

    // Retry single order succeeds and removes it from IndexedDB
    const retryRes = await OfflineStorageManager.retrySingleOrder(queued.id, async (ord) => {
      assert.equal(ord.idempotencyKey, queued.idempotencyKey);
      assert.equal(ord.items[0].qty, 2);
      return { orderNumber: "POS-9001" };
    });

    assert.equal(retryRes.ok, true);
    assert.equal(OfflineStorageManager.getQueuedOrders().length, 0);
  });

  it("supports discarding stuck offline orders cleanly", async () => {
    await OfflineStorageManager.init();
    const ord = OfflineStorageManager.queueOfflineOrder({
      branchId: "br-1",
      sessionId: "sess-1",
      items: [{ variantId: "var-2", name: "Filter", price: 1200, qty: 1 }],
      paymentMethod: "CARD",
      subtotal: 1200,
      total: 1200,
    });

    assert.equal(OfflineStorageManager.getQueuedOrders().length, 1);
    await OfflineStorageManager.discardQueuedOrder(ord.id);
    assert.equal(OfflineStorageManager.getQueuedOrders().length, 0);
  });
});
