"use client";

import React, { useState } from "react";
import { Lock, Unlock, ShieldCheck, AlertTriangle, Calendar } from "lucide-react";
import { erpService, FiscalPeriod } from "@/services/erp.service";
import { globalDialog } from "@/store/dialog.store";
import { toast } from "@/store/toast.store";

interface FiscalPeriodsTabProps {
  periods: FiscalPeriod[];
  onRefresh: () => Promise<void>;
}

export default function FiscalPeriodsTab({ periods, onRefresh }: FiscalPeriodsTabProps) {
  const now = new Date();
  const prevMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const defaultPeriodKey = `${prevMonth.getUTCFullYear()}-${String(prevMonth.getUTCMonth() + 1).padStart(2, "0")}`;

  const [periodKey, setPeriodKey] = useState(defaultPeriodKey);
  const [notes, setNotes] = useState("Month-end GL reconciliation & statutory close");
  const [submitting, setSubmitting] = useState(false);

  const handleLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodKey) return;
    setSubmitting(true);
    try {
      await erpService.lockFiscalPeriod({ periodKey, notes });
      toast.success(`Fiscal period ${periodKey} locked.`);
      await onRefresh();
    } catch (err: any) {
      globalDialog.alert(
        err?.response?.data?.error || err.message || "Failed to lock period",
        "Fiscal Period Lock Error",
        { variant: "danger" }
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlock = async (period: FiscalPeriod) => {
    setSubmitting(true);
    try {
      await erpService.unlockFiscalPeriod({ periodKey: period.periodKey, notes: "Reopened via GL Console" });
      toast.success(`Fiscal period ${period.periodKey} reopened.`);
      await onRefresh();
    } catch (err: any) {
      globalDialog.alert(
        err?.response?.data?.error || err.message || "Failed to reopen period",
        "Fiscal Period Unlock Error",
        { variant: "danger" }
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRelock = async (period: FiscalPeriod) => {
    setSubmitting(true);
    try {
      await erpService.lockFiscalPeriod({ periodKey: period.periodKey, notes: period.notes || undefined });
      toast.success(`Fiscal period ${period.periodKey} locked.`);
      await onRefresh();
    } catch (err: any) {
      globalDialog.alert(
        err?.response?.data?.error || err.message || "Failed to lock period",
        "Fiscal Period Lock Error",
        { variant: "danger" }
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-testid="fiscal-periods-tab" className="space-y-4">
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3">
        <AlertTriangle size={18} className="text-amber-500 shrink-0 mt-0.5" />
        <div className="text-xs text-foreground space-y-1">
          <div className="font-bold">Month-End Hardening & Backdated Mutation Guard</div>
          <p className="text-muted">
            Locking a fiscal month blocks manual or automated GL journal entries, backdated branch expenses,
            and order/RMA refund postings inside that closed period (returning HTTP 423 Locked).
          </p>
        </div>
      </div>

      {/* Lock new month-end period form */}
      <form
        onSubmit={handleLock}
        className="bg-surface border border-border rounded-2xl p-4 flex flex-wrap items-end gap-3 shadow-sm"
      >
        <div className="space-y-1">
          <label className="text-xs font-semibold text-muted flex items-center gap-1">
            <Calendar size={12} /> Accounting Month *
          </label>
          <input
            type="month"
            required
            data-testid="fiscal-period-month-input"
            value={periodKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className="bg-background border border-border focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-foreground font-mono"
          />
        </div>

        <div className="flex-1 min-w-[220px] space-y-1">
          <label className="text-xs font-semibold text-muted">Audit / Close Memo</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Q4 statutory close verified"
            className="w-full bg-background border border-border focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-foreground"
          />
        </div>

        <button
          type="submit"
          data-testid="lock-fiscal-period-btn"
          disabled={submitting}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Lock size={14} />
          <span>{submitting ? "Locking..." : "Lock Fiscal Period"}</span>
        </button>
      </form>

      {/* Periods table */}
      <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-background/80 border-b border-border text-muted font-semibold">
            <tr>
              <th className="py-3 px-4">Period Key</th>
              <th className="py-3 px-4">Period Window</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Locked By / Memo</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {periods.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-muted">
                  No fiscal periods locked yet. All accounting dates are currently open.
                </td>
              </tr>
            ) : (
              periods.map((p) => {
                const isLocked = p.status === "LOCKED";
                return (
                  <tr key={p.id} data-testid={`fiscal-period-row-${p.periodKey}`} className="hover:bg-background/40">
                    <td className="py-3 px-4 font-mono font-bold text-foreground">
                      {p.periodKey}
                      <div className="text-[11px] font-sans font-normal text-muted">{p.label}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-muted">
                      {p.startDate.split("T")[0]} → {p.endDate.split("T")[0]}
                    </td>
                    <td className="py-3 px-4">
                      {isLocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-500">
                          <Lock size={11} /> LOCKED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500">
                          <ShieldCheck size={11} /> OPEN
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-muted">
                      <div className="text-foreground">{p.lockedByEmail || "System Admin"}</div>
                      {p.notes && <div className="text-[11px]">{p.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isLocked ? (
                        <button
                          type="button"
                          disabled={submitting}
                          data-testid={`unlock-period-${p.periodKey}`}
                          onClick={() => handleUnlock(p)}
                          className="px-3 py-1.5 rounded-lg bg-surface hover:bg-background border border-border text-xs font-semibold text-foreground inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Unlock size={12} /> Reopen
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleRelock(p)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-500 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Lock size={12} /> Lock Again
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
