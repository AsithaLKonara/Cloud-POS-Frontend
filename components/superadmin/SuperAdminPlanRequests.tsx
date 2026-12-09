"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
  UserPlus,
  XCircle,
} from "lucide-react";
import { subscriptionService, PlanRequestRecord } from "@/services/subscription.service";
import { superAdminService } from "@/services/superadmin.service";
import { SuperAdminMobileAlertsCard } from "@/components/superadmin/SuperAdminMobileAlertsCard";
import { toast } from "@/store/toast.store";

interface SuperAdminPlanRequestsProps {
  onProvisionLead?: (req: PlanRequestRecord) => void;
  onRefreshParent?: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  CONTACTED: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  APPROVED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  DISMISSED: "bg-zinc-800 text-zinc-400 border-zinc-700",
};

const PLAN_BADGES: Record<string, string> = {
  POS_ESSENTIAL: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  STARTER: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  GROWTH: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  ENTERPRISE: "bg-purple-500/15 text-purple-300 border-purple-500/30",
};

export function SuperAdminPlanRequests({
  onProvisionLead,
  onRefreshParent,
}: SuperAdminPlanRequestsProps) {
  const [requests, setRequests] = useState<PlanRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [actingId, setActingId] = useState<string | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await subscriptionService.getPlanRequests();
      setRequests(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to load plan requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleUpdateStatus = async (
    id: string,
    status: "PENDING" | "CONTACTED" | "APPROVED" | "DISMISSED"
  ) => {
    setActingId(id);
    try {
      const updated = await subscriptionService.updatePlanRequestStatus(id, status);
      setRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
      toast.success(`Request marked as ${status}`);
      onRefreshParent?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Action failed");
    } finally {
      setActingId(null);
    }
  };

  const handleApproveTenantUpgrade = async (req: PlanRequestRecord) => {
    if (!req.tenantId) {
      onProvisionLead?.(req);
      return;
    }

    setActingId(req.id);
    try {
      await superAdminService.assignPlanToTenant(req.tenantId, {
        planKey: req.requestedPlanKey,
        billingCycle: req.billingCycle || "MONTHLY",
      });
      const updated = await subscriptionService.updatePlanRequestStatus(req.id, "APPROVED");
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updated : r)));
      toast.success(
        `Assigned ${req.requestedPlanKey} to ${req.tenantName || req.businessName || "tenant"}!`
      );
      onRefreshParent?.();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to approve upgrade");
    } finally {
      setActingId(null);
    }
  };

  const filtered = requests.filter((r) => filterStatus === "ALL" || r.status === filterStatus);
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <SuperAdminMobileAlertsCard />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            Plan &amp; Demo Requests
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Live leads from the public pricing page and plan upgrade requests from existing tenants.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["ALL", "PENDING", "CONTACTED", "APPROVED", "DISMISSED"] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                filterStatus === status
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : "bg-[#14161A] text-zinc-400 border border-[#22262E] hover:text-white"
              }`}
            >
              {status}
              {status === "PENDING" && pendingCount > 0 ? ` (${pendingCount})` : ""}
            </button>
          ))}
          <button
            onClick={loadRequests}
            className="p-2 rounded-lg bg-[#14161A] border border-[#22262E] text-zinc-300 hover:text-white"
            title="Refresh requests"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="rounded-2xl bg-[#111317] border border-[#1E2228] p-12 text-center text-xs text-zinc-400">
          Loading incoming plan requests...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#111317] border border-[#1E2228] p-12 text-center">
          <Clock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-zinc-200">No plan or demo requests found</p>
          <p className="text-xs text-zinc-500 mt-1">
            Requests submitted from erp.xonitspace.com pricing cards or Tenant Settings appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const whatsappNum = req.phone.replace(/[^0-9]/g, "");
            return (
              <div
                key={req.id}
                className="rounded-xl bg-[#111317] border border-[#1E2228] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-zinc-700 transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                        STATUS_STYLES[req.status] || STATUS_STYLES.PENDING
                      }`}
                    >
                      {req.status}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase ${
                        PLAN_BADGES[req.requestedPlanKey] || "bg-zinc-800 text-zinc-300 border-zinc-700"
                      }`}
                    >
                      {req.requestedPlanKey} · {req.billingCycle}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181B20] text-zinc-400 border border-[#262A34]">
                      {req.source === "TENANT_UPGRADE"
                        ? `Tenant Upgrade (Current: ${req.currentTier || "—"})`
                        : "Landing Page Lead"}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {new Date(req.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                    <span className="font-bold text-white">{req.name}</span>
                    {(req.businessName || req.tenantName) && (
                      <span className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <Building2 className="w-3.5 h-3.5 text-zinc-500" />
                        {req.businessName || req.tenantName}
                      </span>
                    )}
                    <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
                      <Phone className="w-3.5 h-3.5" />
                      {req.phone}
                    </span>
                    {req.email && (
                      <span className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <Mail className="w-3.5 h-3.5" />
                        {req.email}
                      </span>
                    )}
                    {req.location && (
                      <span className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <MapPin className="w-3.5 h-3.5" />
                        {req.location}
                      </span>
                    )}
                    {req.businessType && (
                      <span className="text-xs text-zinc-400 uppercase">{req.businessType}</span>
                    )}
                  </div>

                  {req.notes && (
                    <p className="text-xs text-zinc-400 bg-[#0B0D10] border border-[#1C2026] rounded-lg px-3 py-2">
                      {req.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {whatsappNum && (
                    <a
                      href={`https://wa.me/${whatsappNum}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {req.status === "PENDING" && (
                    <button
                      disabled={actingId === req.id}
                      onClick={() => handleUpdateStatus(req.id, "CONTACTED")}
                      className="px-3 py-1.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-semibold hover:bg-blue-500/25 disabled:opacity-50"
                    >
                      Mark Contacted
                    </button>
                  )}

                  {req.status !== "APPROVED" && (
                    <button
                      disabled={actingId === req.id}
                      onClick={() => handleApproveTenantUpgrade(req)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {req.tenantId ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Assign Plan
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          Provision Tenant
                        </>
                      )}
                    </button>
                  )}

                  {req.status !== "DISMISSED" && req.status !== "APPROVED" && (
                    <button
                      disabled={actingId === req.id}
                      onClick={() => handleUpdateStatus(req.id, "DISMISSED")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-400 text-xs hover:text-white disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Dismiss
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
