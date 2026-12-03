"use client";

import React from "react";
import { useParams } from "next/navigation";
import PageHeader from "@/components/dashboard/PageHeader";
import { PaymentGatewayBadge, StatusBadge } from "@/components/dashboard/Badges";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PaymentActionButtons from "@/components/admin/PaymentActionButtons";
import { usePaymentTransactionDetail } from "@/hooks/usePayments";

export default function PaymentDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || "";
  const { data: tx, isLoading } = usePaymentTransactionDetail(id);

  if (isLoading) {
    return (
      <div className="flex flex-col p-4 md:p-10 max-w-[1280px] mx-auto w-full gap-6 animate-pulse">
        <div className="h-6 w-32 bg-surface-elevated rounded" />
        <div className="h-12 w-72 bg-surface-elevated rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-64 bg-surface-elevated rounded-xl" />
          <div className="h-64 bg-surface-elevated rounded-xl" />
        </div>
      </div>
    );
  }

  const absAmount = Math.abs(tx?.amount || 0);
  const statusNorm = (tx?.status || "pending").toLowerCase() as "paid" | "failed" | "pending";
  const refundable = tx?.remainingRefundable ?? absAmount;

  return (
    <div className="flex flex-col p-4 md:p-10 max-w-[1280px] mx-auto w-full gap-6">
      <Link href="/admin/payments" className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors w-fit">
        <ArrowLeft size={16} />
        Back to Payments
      </Link>

      <PageHeader
        title={`Payment ${tx?.orderNumber || id}`}
        action={
          <div className="flex gap-4 items-center">
            {tx && !tx.isRefund && refundable > 0 && (
              <PaymentActionButtons
                transactionId={tx.id}
                status={statusNorm}
                totalAmount={refundable}
                customerName={tx.customerName}
              />
            )}
            <PaymentGatewayBadge gateway={tx?.gateway || "CASH"} status={(tx?.status || "paid").toLowerCase()} />
            <StatusBadge status={(tx?.status || "paid").toLowerCase()} />
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-6">
          <h3 className="text-foreground font-bold text-lg font-inter">Transaction Details</h3>

          <div className="grid grid-cols-2 gap-y-4">
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Amount</span>
              <span className={`font-inter text-sm font-bold ${tx?.isRefund ? "text-rose-500" : "text-foreground"}`}>
                {tx?.isRefund ? `-Rs. ${absAmount.toLocaleString()}` : `Rs. ${absAmount.toLocaleString()}`}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Gateway</span>
              <span className="font-inter text-sm text-foreground">{tx?.gateway || "N/A"}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Payment Method</span>
              <span className="font-inter text-sm text-foreground">{tx?.method || "N/A"}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Transaction ID</span>
              <span className="font-inter text-xs text-foreground font-mono truncate">{tx?.id || id}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Order</span>
              <Link href="/admin/orders" className="font-inter text-sm text-blue-500 hover:underline">
                {tx?.orderNumber || "Unknown"}
              </Link>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-inter text-xs text-muted">Customer</span>
              <span className="font-inter text-sm text-foreground">{tx?.customerName || "Guest"}</span>
            </div>
            {(tx?.totalRefundedOnOrder || 0) > 0 && (
              <div className="flex flex-col gap-1 col-span-2 pt-2 border-t border-border">
                <span className="font-inter text-xs text-muted">Total Refunded on Order</span>
                <span className="font-inter text-sm font-bold text-rose-500">
                  -Rs. {tx.totalRefundedOnOrder.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-6 shadow-sm flex flex-col gap-6">
          <h3 className="text-foreground font-bold text-lg font-inter">Ledger Timeline</h3>
          <div className="flex flex-col gap-4 text-sm text-muted">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span>Created</span>
              <span className="font-mono text-foreground">{tx?.createdAt ? new Date(tx.createdAt).toLocaleString() : "N/A"}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span>Order Payment Status</span>
              <span className="font-semibold text-foreground">{tx?.paymentStatus || "N/A"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Remaining Refundable</span>
              <span className="font-mono font-semibold text-foreground">Rs. {refundable.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
