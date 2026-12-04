"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { OfflineOrderPayload, OfflineStorageStats } from "@/lib/offlineSync";

interface OfflineConflictModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  orders: OfflineOrderPayload[];
  stats: OfflineStorageStats;
  isSyncing: boolean;
  swActive: boolean;
  onSyncAll: () => Promise<void>;
  onRetryOrder: (orderId: string) => Promise<void>;
  onUpdateOrder: (
    orderId: string,
    updater: (order: OfflineOrderPayload) => OfflineOrderPayload
  ) => Promise<void>;
  onDiscardOrder: (orderId: string) => Promise<void>;
}

const PAYMENT_METHODS = ["CASH", "CARD", "BANK_TRANSFER", "CREDIT"];

export default function OfflineConflictModal({
  isOpen,
  onClose,
  isOnline,
  orders,
  stats,
  isSyncing,
  swActive,
  onSyncAll,
  onRetryOrder,
  onUpdateOrder,
  onDiscardOrder,
}: OfflineConflictModalProps) {
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"ALL" | "CONFLICT" | "PENDING">("ALL");

  if (!isOpen) return null;

  const sortedOrders = [...orders].sort((a, b) => {
    if (a.status === "CONFLICT" && b.status !== "CONFLICT") return -1;
    if (b.status === "CONFLICT" && a.status !== "CONFLICT") return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const visibleOrders = sortedOrders.filter((o) => {
    if (filterMode === "CONFLICT") return o.status === "CONFLICT";
    if (filterMode === "PENDING") return o.status !== "CONFLICT";
    return true;
  });

  const recalculateTotals = (
    order: OfflineOrderPayload,
    nextItems: OfflineOrderPayload["items"]
  ): OfflineOrderPayload => {
    const subtotal = nextItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const discount = Math.min(order.discount || 0, subtotal);
    const total = Math.max(0, Number((subtotal - discount).toFixed(2)));
    return {
      ...order,
      items: nextItems,
      subtotal: Number(subtotal.toFixed(2)),
      total,
    };
  };

  const handleAdjustItemQty = async (
    order: OfflineOrderPayload,
    variantId: string,
    delta: number
  ) => {
    setBusyOrderId(order.id);
    try {
      await onUpdateOrder(order.id, (current) => {
        const nextItems = current.items
          .map((it) =>
            it.variantId === variantId
              ? { ...it, qty: Math.max(0, Number((it.qty + delta).toFixed(3))) }
              : it
          )
          .filter((it) => it.qty > 0);
        return recalculateTotals(current, nextItems);
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleChangePaymentMethod = async (orderId: string, paymentMethod: string) => {
    setBusyOrderId(orderId);
    try {
      await onUpdateOrder(orderId, (current) => ({
        ...current,
        paymentMethod,
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleRetrySingle = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await onRetryOrder(orderId);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDiscard = async (orderId: string) => {
    setBusyOrderId(orderId);
    try {
      await onDiscardOrder(orderId);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div
      data-testid="offline-reconciliation-modal"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/65 backdrop-blur-sm px-4 py-6"
    >
      <div className="relative w-full max-w-3xl bg-background border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                stats.conflictCount > 0
                  ? "bg-rose-500/15 text-rose-500"
                  : isOnline
                  ? "bg-emerald-500/15 text-emerald-500"
                  : "bg-amber-500/15 text-amber-500"
              }`}
            >
              {stats.conflictCount > 0 ? (
                <AlertTriangle size={20} />
              ) : isOnline ? (
                <Wifi size={20} />
              ) : (
                <WifiOff size={20} />
              )}
            </div>
            <div>
              <h3 className="font-inter font-bold text-lg text-foreground">
                Offline Sync & Conflict Reconciliation
              </h3>
              <p className="text-xs text-muted font-inter">
                Manage offline POS checkouts buffered in IndexedDB and resolve server sync rejections.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-offline-modal"
            onClick={onClose}
            className="p-2 text-muted hover:text-foreground hover:bg-background rounded-full transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Telemetry strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 py-3 bg-surface/50 border-b border-border text-xs font-inter shrink-0">
          <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-2">
            <Database size={14} className="text-primary shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">Storage Engine</div>
              <div className="font-bold text-foreground">
                {stats.engine === "indexeddb" ? "IndexedDB" : "RAM Fallback"}
                {swActive ? " + SW" : ""}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">Cached SKUs</div>
              <div className="font-bold font-mono text-foreground">{stats.catalogCount} products</div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">Pending Queue</div>
              <div className="font-bold font-mono text-amber-500">{stats.pendingCount} orders</div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-background border border-border rounded-lg px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted">Sync Conflicts</div>
              <div
                className={`font-bold font-mono ${
                  stats.conflictCount > 0 ? "text-rose-500" : "text-emerald-500"
                }`}
              >
                {stats.conflictCount} conflicts
              </div>
            </div>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center justify-between px-5 py-2.5 border-b border-border bg-background shrink-0">
          <div className="flex items-center gap-1.5">
            {(["ALL", "CONFLICT", "PENDING"] as const).map((tab) => {
              const count =
                tab === "ALL"
                  ? orders.length
                  : tab === "CONFLICT"
                  ? stats.conflictCount
                  : stats.pendingCount;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterMode(tab)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold font-inter transition-colors cursor-pointer ${
                    filterMode === tab
                      ? "bg-primary text-white"
                      : "bg-surface text-muted hover:text-foreground border border-border"
                  }`}
                >
                  {tab === "ALL" ? "All" : tab === "CONFLICT" ? "Conflicts" : "Pending"} ({count})
                </button>
              );
            })}
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
              isOnline
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
            }`}
          >
            {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
            {isOnline ? "Network Connected" : "Offline Mode Active"}
          </span>
        </div>

        {/* Order List */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {visibleOrders.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center gap-2 text-muted font-inter">
              <CheckCircle2 size={36} className="text-emerald-500 opacity-80" />
              <div className="font-bold text-foreground text-sm">Offline Queue Clear</div>
              <p className="text-xs max-w-sm">
                All offline POS sales have been synchronized or resolved. Cached inventory remains
                available in IndexedDB if connectivity drops.
              </p>
            </div>
          ) : (
            visibleOrders.map((order) => {
              const isConflict = order.status === "CONFLICT";
              const isBusy = busyOrderId === order.id || isSyncing;
              return (
                <div
                  key={order.id}
                  data-testid={`offline-order-card-${order.id}`}
                  className={`rounded-xl border p-4 transition-colors ${
                    isConflict
                      ? "border-rose-500/40 bg-rose-500/5"
                      : "border-border bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border/70">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-foreground">
                          {order.id}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isConflict
                              ? "bg-rose-500 text-white"
                              : "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {isConflict ? "CONFLICT" : "PENDING"}
                        </span>
                        {(order.retryCount || 0) > 0 && (
                          <span className="text-[11px] text-muted font-mono">
                            Retries: {order.retryCount}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted mt-0.5 font-inter">
                        Queued: {new Date(order.createdAt).toLocaleString()} • Idempotency:{" "}
                        <span className="font-mono">{order.idempotencyKey.slice(0, 8)}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-black text-base text-foreground">
                        Rs. {order.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                      <select
                        aria-label={`Payment method for ${order.id}`}
                        disabled={isBusy}
                        value={order.paymentMethod}
                        onChange={(e) => handleChangePaymentMethod(order.id, e.target.value)}
                        className="mt-1 text-[11px] font-semibold bg-background border border-border rounded px-2 py-0.5 text-foreground"
                      >
                        {PAYMENT_METHODS.map((pm) => (
                          <option key={pm} value={pm}>
                            {pm}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {isConflict && order.conflictReason && (
                    <div
                      data-testid="offline-conflict-reason"
                      className="mt-3 flex items-start gap-2 bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-lg px-3 py-2 text-xs font-inter"
                    >
                      <AlertTriangle size={15} className="shrink-0 mt-0.5 text-rose-500" />
                      <div>
                        <span className="font-bold">Server Rejection Reason: </span>
                        <span>{order.conflictReason}</span>
                      </div>
                    </div>
                  )}

                  {/* Line items with reconciliation steppers */}
                  <div className="mt-3 space-y-2">
                    {order.items.map((item) => (
                      <div
                        key={item.variantId}
                        className="flex items-center justify-between gap-3 bg-background/80 border border-border/70 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-foreground truncate">{item.name}</div>
                          <div className="text-[11px] text-muted font-mono">
                            Rs. {item.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}{" "}
                            each
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdjustItemQty(order, item.variantId, -1)}
                            title="Decrease quantity"
                            className="w-6 h-6 rounded border border-border bg-surface hover:bg-background flex items-center justify-center text-foreground cursor-pointer disabled:opacity-40"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="w-8 text-center font-mono font-bold text-foreground">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdjustItemQty(order, item.variantId, 1)}
                            title="Increase quantity"
                            className="w-6 h-6 rounded border border-border bg-surface hover:bg-background flex items-center justify-center text-foreground cursor-pointer disabled:opacity-40"
                          >
                            <Plus size={12} />
                          </button>
                        </div>

                        <div className="font-mono font-bold text-foreground w-24 text-right shrink-0">
                          Rs.{" "}
                          {(item.price * item.qty).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="mt-3 pt-3 border-t border-border/60 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      data-testid={`discard-offline-${order.id}`}
                      onClick={() => handleDiscard(order.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                      Discard Order
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || !isOnline || order.items.length === 0}
                      data-testid={`retry-offline-${order.id}`}
                      onClick={() => handleRetrySingle(order.id)}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-primary hover:bg-primary-hover text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={isBusy ? "animate-spin" : ""} />
                      {isConflict ? "Resolve & Retry Sync" : "Sync Now"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-border bg-surface shrink-0">
          <div className="text-xs text-muted font-inter">
            {stats.conflictCount > 0
              ? "Adjust conflicted items/payment above, retry individually, or discard."
              : "Pending orders sync automatically when internet connectivity returns."}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border bg-background hover:bg-surface text-xs font-bold text-foreground transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              data-testid="sync-all-offline-btn"
              disabled={isSyncing || !isOnline || stats.pendingCount === 0}
              onClick={onSyncAll}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw size={14} className={isSyncing ? "animate-spin" : ""} />
              Sync All Pending ({stats.pendingCount})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

