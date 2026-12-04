"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, FileCheck2, Printer, RefreshCw } from "lucide-react";
import { useReactToPrint } from "react-to-print";
import { erpService, VatSsclReport } from "@/services/erp.service";
import { globalDialog } from "@/store/dialog.store";

function formatLkr(value: number) {
  return `Rs. ${(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function VatSsclReportTab() {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    .toISOString()
    .split("T")[0];
  const monthEnd = now.toISOString().split("T")[0];

  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(monthEnd);
  const [vatRate, setVatRate] = useState("18");
  const [ssclRate, setSsclRate] = useState("2.5");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<VatSsclReport | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `VAT-SSCL-Return-${startDate}-to-${endDate}`,
  });

  const loadReport = async () => {
    setLoading(true);
    try {
      const data = await erpService.getVatSsclReport({
        startDate,
        endDate,
        vatRate: Number(vatRate) || 18,
        ssclRate: Number(ssclRate) || 2.5,
      });
      setReport(data);
    } catch (err: any) {
      globalDialog.alert(
        err?.response?.data?.error || err.message || "Failed to generate VAT / SSCL report",
        "Tax Report Error",
        { variant: "danger" }
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport();
  }, []);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      ["Section", "Metric", "Amount (LKR)"],
      ["POS Sales", `Orders (${report.posSales.orderCount})`, report.posSales.netTotal.toFixed(2)],
      ["E-Commerce Sales", `Orders (${report.ecommerceSales.orderCount})`, report.ecommerceSales.netTotal.toFixed(2)],
      ["Refunds & Credit Notes", `Returns (${report.refundsAndReturns.returnCount})`, (-report.refundsAndReturns.totalRefunded).toFixed(2)],
      ["Summary", "Net Taxable Turnover", report.summary.netTaxableTurnover.toFixed(2)],
      ["Summary", `Output VAT (${report.period.vatRate}%)`, report.summary.calculatedOutputVat.toFixed(2)],
      ["Summary", `SSCL Payable (${report.period.ssclRate}%)`, report.summary.ssclPayable.toFixed(2)],
      ["Purchases", `Input VAT Credits (${report.purchasesAndInputTax.billCount} bills)`, (-report.summary.inputVatCredit).toFixed(2)],
      ["Filing Total", "Net Tax Payable to IRD", report.summary.netTaxPayable.toFixed(2)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vat-sscl-return-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="vat-sscl-report-tab" className="space-y-4">
      {/* Filter & Export Bar */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-wrap items-end justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-foreground"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-foreground"
            />
          </div>
          <div className="space-y-1 w-24">
            <label className="text-xs font-semibold text-muted">VAT %</label>
            <input
              type="number"
              step="0.1"
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              className="w-full bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-foreground font-mono"
            />
          </div>
          <div className="space-y-1 w-24">
            <label className="text-xs font-semibold text-muted">SSCL %</label>
            <input
              type="number"
              step="0.1"
              value={ssclRate}
              onChange={(e) => setSsclRate(e.target.value)}
              className="w-full bg-background border border-border rounded-xl px-3 py-1.5 text-xs text-foreground font-mono"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            data-testid="generate-vat-report-btn"
            onClick={loadReport}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Generate Return</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!report}
            onClick={exportCsv}
            className="px-3 py-2 rounded-xl border border-border bg-background hover:bg-surface text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={13} /> Export CSV
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() => handlePrint()}
            className="px-3 py-2 rounded-xl border border-border bg-background hover:bg-surface text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={13} /> Print Return
          </button>
        </div>
      </div>

      {/* Printable Statutory Tax Return Content */}
      {report && (
        <div ref={printRef} className="space-y-4">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-surface border border-border rounded-2xl p-4">
              <div className="text-xs text-muted font-medium">Net Taxable Turnover</div>
              <div className="text-lg font-bold font-mono text-foreground mt-1">
                {formatLkr(report.summary.netTaxableTurnover)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                POS + E-Commerce minus Refunds
              </div>
            </div>
            <div className="bg-surface border border-border rounded-2xl p-4">
              <div className="text-xs text-muted font-medium">Output VAT ({report.period.vatRate}%)</div>
              <div className="text-lg font-bold font-mono text-amber-500 mt-1">
                {formatLkr(report.summary.calculatedOutputVat)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                Recorded Tax: {formatLkr(report.summary.recordedOutputTax)}
              </div>
            </div>
            <div className="bg-surface border border-border rounded-2xl p-4">
              <div className="text-xs text-muted font-medium">SSCL Levy ({report.period.ssclRate}%)</div>
              <div className="text-lg font-bold font-mono text-blue-500 mt-1">
                {formatLkr(report.summary.ssclPayable)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                Input VAT Credit: -{formatLkr(report.summary.inputVatCredit)}
              </div>
            </div>
            <div className="bg-surface border border-amber-500/40 rounded-2xl p-4">
              <div className="text-xs text-muted font-medium flex items-center gap-1">
                <FileCheck2 size={13} className="text-amber-500" /> Net Payable to IRD
              </div>
              <div
                data-testid="vat-net-payable"
                className="text-lg font-black font-mono text-emerald-500 mt-1"
              >
                {formatLkr(report.summary.netTaxPayable)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                GL 2100 Liability: {formatLkr(report.glTaxAccount2100.netGlLiability)}
              </div>
            </div>
          </div>

          {/* Filing Schedule Breakdown */}
          <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-background/60">
              <div className="font-bold text-sm text-foreground">
                VAT & SSCL Statutory Filing Schedule ({startDate} to {endDate})
              </div>
              <div className="text-[11px] font-mono text-muted">
                {report.period.lockedPeriods.length > 0
                  ? `Locked Periods: ${report.period.lockedPeriods.join(", ")}`
                  : "Period Open (Unclosed)"}
              </div>
            </div>

            <table className="w-full text-left text-xs">
              <thead className="bg-background/80 border-b border-border text-muted font-semibold">
                <tr>
                  <th className="py-2.5 px-5">Schedule Line Item</th>
                  <th className="py-2.5 px-4 text-right">Volume / Count</th>
                  <th className="py-2.5 px-5 text-right">Amount (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                <tr>
                  <td className="py-2.5 px-5 font-sans text-foreground">1. POS In-Store Taxable Sales</td>
                  <td className="py-2.5 px-4 text-right text-muted">{report.posSales.orderCount} orders</td>
                  <td className="py-2.5 px-5 text-right font-semibold">{formatLkr(report.posSales.netTotal)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 font-sans text-foreground">2. E-Commerce & Storefront Taxable Sales</td>
                  <td className="py-2.5 px-4 text-right text-muted">{report.ecommerceSales.orderCount} orders</td>
                  <td className="py-2.5 px-5 text-right font-semibold">{formatLkr(report.ecommerceSales.netTotal)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 font-sans text-rose-500">3. Less: Refunds & Credit Notes Issued</td>
                  <td className="py-2.5 px-4 text-right text-muted">{report.refundsAndReturns.returnCount} RMAs</td>
                  <td className="py-2.5 px-5 text-right text-rose-500">-{formatLkr(report.refundsAndReturns.totalRefunded)}</td>
                </tr>
                <tr className="bg-background/50 font-bold">
                  <td className="py-2.5 px-5 font-sans text-foreground">4. Net Taxable Turnover (Ex-VAT Base: {formatLkr(report.summary.taxableBaseExVat)})</td>
                  <td className="py-2.5 px-4 text-right text-muted">-</td>
                  <td className="py-2.5 px-5 text-right text-foreground">{formatLkr(report.summary.netTaxableTurnover)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 font-sans text-foreground">5. Output VAT Payable ({report.period.vatRate}%)</td>
                  <td className="py-2.5 px-4 text-right text-muted">GL 2100 Cr: {formatLkr(report.glTaxAccount2100.creditsCollected)}</td>
                  <td className="py-2.5 px-5 text-right">{formatLkr(report.summary.calculatedOutputVat)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 font-sans text-foreground">6. Social Security Contribution Levy ({report.period.ssclRate}% SSCL)</td>
                  <td className="py-2.5 px-4 text-right text-muted">On Ex-VAT Base</td>
                  <td className="py-2.5 px-5 text-right">{formatLkr(report.summary.ssclPayable)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-5 font-sans text-emerald-500">7. Less: Input VAT Credits (Supplier Vendor Bills)</td>
                  <td className="py-2.5 px-4 text-right text-muted">{report.purchasesAndInputTax.billCount} bills</td>
                  <td className="py-2.5 px-5 text-right text-emerald-500">-{formatLkr(report.summary.inputVatCredit)}</td>
                </tr>
                <tr className="bg-amber-500/10 font-black text-sm">
                  <td className="py-3 px-5 font-sans text-foreground">8. Net Statutory Tax Payable (VAT + SSCL - Input VAT)</td>
                  <td className="py-3 px-4 text-right text-xs font-normal text-muted">GL 2100 Balance: {formatLkr(report.glTaxAccount2100.netGlLiability)}</td>
                  <td className="py-3 px-5 text-right text-amber-500">{formatLkr(report.summary.netTaxPayable)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
