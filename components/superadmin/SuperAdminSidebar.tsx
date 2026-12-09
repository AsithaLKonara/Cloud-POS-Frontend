"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  LayoutDashboard,
  BarChart3,
  Building2,
  CreditCard,
  Server,
  FileText,
  Settings,
  LogOut,
  X,
  ChevronRight,
  Shield,
  Layers,
  Sparkles,
  Database,
  ExternalLink,
  ChevronDown,
  Cpu,
  ShieldCheck,
  AlertTriangle,
  Megaphone,
  MessageSquare,
  LifeBuoy,
  Search,
} from "lucide-react";
import { useAuthStore } from "@/store/auth.store";

interface SuperAdminSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen?: boolean;
  setIsOpen?: (open: boolean) => void;
  tenantCount?: number;
  pendingRequestCount?: number;
}

export default function SuperAdminSidebar({
  activeTab,
  setActiveTab,
  isOpen = true,
  setIsOpen,
  tenantCount = 0,
  pendingRequestCount = 0,
}: SuperAdminSidebarProps) {
  const { user, logout } = useAuthStore();
  const [showPromoCard, setShowPromoCard] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesSearch = (label: string, ...keywords: string[]) => {
    if (!normalizedQuery) return true;
    if (label.toLowerCase().includes(normalizedQuery)) return true;
    return keywords.some((k) => k.toLowerCase().includes(normalizedQuery));
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "SA";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <aside
      className={`fixed lg:sticky top-0 left-0 bottom-0 z-50 w-[240px] h-screen bg-[#090A0C] border-r border-[#1C2025] flex flex-col transition-transform duration-300 shrink-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}
    >
      {/* Brand Header */}
      <div className="h-[64px] px-5 flex items-center justify-between border-b border-[#1C2025] shrink-0">
        <Link href="/superadmin" className="flex items-center gap-2 group">
          <Image
            src="/logo/xonit-white-trimmed.png"
            alt="XONIT SPACE"
            width={110}
            height={26}
            className="h-6 w-auto object-contain brightness-110 group-hover:opacity-90 transition-opacity"
            priority
          />
          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-400 border border-violet-500/30 uppercase tracking-wider">
            SPACE
          </span>
        </Link>
        {setIsOpen && (
          <button
            onClick={() => setIsOpen(false)}
            className="lg:hidden text-zinc-400 hover:text-white p-1 rounded-md"
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="px-3 pt-3 pb-2 border-b border-[#1C2025] shrink-0">
        <div className="relative flex items-center">
          <Search size={13} className="absolute left-2.5 text-zinc-500 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchQuery("");
                searchInputRef.current?.blur();
              }
            }}
            placeholder="Search platform..."
            aria-label="Search platform sidebar"
            data-testid="superadmin-sidebar-search-input"
            className="w-full h-8 pl-8 pr-11 rounded-lg bg-[#121418] border border-[#22262E] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/60 transition-all"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2 p-0.5 text-zinc-500 hover:text-zinc-200"
            >
              <X size={12} />
            </button>
          ) : (
            <kbd className="absolute right-2 px-1 py-0.5 text-[9px] font-mono text-zinc-500 bg-[#181B20] border border-[#262A34] rounded pointer-events-none">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* Nav Content */}
      <div className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-6 scrollbar-thin">
        {/* Dashboards Section */}
        {(matchesSearch("Dashboard 1 (Overview)", "home", "kpi", "overview") ||
          matchesSearch("Dashboard 2 (Tenants)", "tenants", "organizations", "merchants")) && (
        <div className="flex flex-col gap-1">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Dashboards
          </div>
          {matchesSearch("Dashboard 1 (Overview)", "home", "kpi", "overview") && (
          <button
            onClick={() => setActiveTab("overview")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "overview"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <LayoutDashboard size={15} className={activeTab === "overview" ? "text-white" : "text-zinc-500"} />
            <span>Dashboard 1 (Overview)</span>
          </button>
          )}
          {matchesSearch("Dashboard 2 (Tenants)", "tenants", "organizations", "merchants") && (
          <button
            onClick={() => setActiveTab("tenants")}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "tenants"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Building2 size={15} className={activeTab === "tenants" ? "text-white" : "text-zinc-500"} />
              <span>Dashboard 2 (Tenants)</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#20242A] text-zinc-300 font-mono">
              {tenantCount}
            </span>
          </button>
          )}
        </div>
        )}

        {/* Platform Apps Section */}
        {(matchesSearch("Subscriptions (LKR)", "billing", "plans") ||
          matchesSearch("Platform SaaS P&L", "pnl", "revenue", "financials") ||
          matchesSearch("Cluster Telemetry", "health", "server", "cpu") ||
          matchesSearch("Feature Flags & Overrides", "tiers", "permissions") ||
          matchesSearch("Security & Global Audit", "logs", "security") ||
          matchesSearch("Dunning & Delinquency", "overdue", "invoices") ||
          matchesSearch("Broadcast Notices", "announcements", "alerts") ||
          matchesSearch("WhatsApp CRM & Sales Hub", "whatsapp", "crm", "ai") ||
          matchesSearch("Support & Helpdesk", "tickets", "sla") ||
          matchesSearch("Disaster Recovery & Storage", "backups", "snapshots")) && (
        <div className="flex flex-col gap-1">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Platform Apps
          </div>
          {matchesSearch("Subscriptions (LKR)", "billing", "plans") && (
          <button
            onClick={() => setActiveTab("subscriptions")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "subscriptions"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <CreditCard size={15} className={activeTab === "subscriptions" ? "text-white" : "text-zinc-500"} />
            <span>Subscriptions (LKR)</span>
          </button>
          )}

          {matchesSearch("Plan & Demo Requests", "leads", "upgrade", "request", "demo") && (
          <button
            data-testid="tab-plan-requests"
            onClick={() => setActiveTab("plan-requests")}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "plan-requests"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles size={15} className={activeTab === "plan-requests" ? "text-emerald-400" : "text-zinc-500"} />
              <span>Plan &amp; Demo Requests</span>
            </div>
            {pendingRequestCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold">
                {pendingRequestCount}
              </span>
            )}
          </button>
          )}

          {matchesSearch("Platform SaaS P&L", "pnl", "revenue", "financials") && (
          <button
            onClick={() => setActiveTab("financials")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "financials"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <BarChart3 size={15} className={activeTab === "financials" ? "text-white" : "text-zinc-500"} />
            <span>Platform SaaS P&L</span>
          </button>
          )}

          {matchesSearch("Cluster Telemetry", "health", "server", "cpu") && (
          <button
            onClick={() => setActiveTab("telemetry")}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "telemetry"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Server size={15} className={activeTab === "telemetry" ? "text-white" : "text-zinc-500"} />
              <span>Cluster Telemetry</span>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </button>
          )}

          {matchesSearch("Feature Flags & Overrides", "tiers", "permissions") && (
          <button
            onClick={() => setActiveTab("features")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "features"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <Cpu size={15} className={activeTab === "features" ? "text-white" : "text-zinc-500"} />
            <span>Feature Flags & Overrides</span>
          </button>
          )}

          {matchesSearch("Security & Global Audit", "logs", "security") && (
          <button
            onClick={() => setActiveTab("audit")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "audit"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <ShieldCheck size={15} className={activeTab === "audit" ? "text-white" : "text-zinc-500"} />
            <span>Security & Global Audit</span>
          </button>
          )}

          {matchesSearch("Dunning & Delinquency", "overdue", "invoices") && (
          <button
            onClick={() => setActiveTab("dunning")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "dunning"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <AlertTriangle size={15} className={activeTab === "dunning" ? "text-white" : "text-zinc-500"} />
            <span>Dunning & Delinquency</span>
          </button>
          )}

          {matchesSearch("Broadcast Notices", "announcements", "alerts") && (
          <button
            data-testid="tab-announcements"
            onClick={() => setActiveTab("announcements")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "announcements"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <Megaphone size={15} className={activeTab === "announcements" ? "text-white" : "text-zinc-500"} />
            <span>Broadcast Notices</span>
          </button>
          )}

          {matchesSearch("WhatsApp CRM & Sales Hub", "whatsapp", "crm", "ai") && (
          <button
            data-testid="tab-whatsapp-hub"
            onClick={() => setActiveTab("whatsapp-hub")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "whatsapp-hub"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <MessageSquare size={15} className={activeTab === "whatsapp-hub" ? "text-emerald-400" : "text-zinc-500"} />
            <span>WhatsApp CRM & Sales Hub</span>
          </button>
          )}

          {matchesSearch("Support & Helpdesk", "tickets", "sla") && (
          <button
            data-testid="tab-support-tickets"
            onClick={() => setActiveTab("support-tickets")}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "support-tickets"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <LifeBuoy size={15} className={activeTab === "support-tickets" ? "text-violet-400" : "text-zinc-500"} />
              <span>Support & Helpdesk</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-violet-500/20 text-violet-300 font-mono font-bold">
              SLA
            </span>
          </button>
          )}

          {matchesSearch("Disaster Recovery & Storage", "backups", "snapshots") && (
          <button
            data-testid="tab-disaster-recovery"
            onClick={() => setActiveTab("backups")}
            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === "backups"
                ? "bg-[#181A1D] text-white border border-[#2B3037] shadow-sm font-semibold"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-[#131518]"
            }`}
          >
            <Database size={15} className={activeTab === "backups" ? "text-white" : "text-zinc-500"} />
            <span>Disaster Recovery & Storage</span>
          </button>
          )}
        </div>
        )}

        {/* System & Pages Section */}
        {!normalizedQuery && (
        <div className="flex flex-col gap-1">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            System & Tools
          </div>
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#131518] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <Layers size={15} className="text-zinc-500" />
              <span>Landing Page</span>
            </div>
            <ExternalLink size={12} className="text-zinc-600" />
          </Link>

          <Link
            href="/admin"
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#131518] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <Shield size={15} className="text-zinc-500" />
              <span>Tenant View</span>
            </div>
            <ChevronRight size={13} className="text-zinc-600" />
          </Link>

          <Link
            href="/admin/settings"
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-[#131518] transition-all"
          >
            <div className="flex items-center gap-2.5">
              <Settings size={15} className="text-zinc-500" />
              <span>Tenant Settings</span>
            </div>
            <ChevronRight size={13} className="text-zinc-600" />
          </Link>
        </div>
        )}

        {/* Promo / Platform Status Card */}
        {showPromoCard && (
          <div className="mt-auto p-3.5 rounded-xl bg-[#131518] border border-[#22262B] relative group">
            <button
              onClick={() => setShowPromoCard(false)}
              className="absolute top-2.5 right-2.5 text-zinc-500 hover:text-zinc-300 p-0.5"
              aria-label="Dismiss card"
            >
              <X size={12} />
            </button>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-2.5">
              <Database size={14} />
            </div>
            <h4 className="text-xs font-semibold text-white tracking-tight">
              Cluster v2.4.0 Engine
            </h4>
            <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              PostgreSQL & Redis cluster running with multi-tenant schema isolation.
            </p>
          </div>
        )}
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-[#1C2025] shrink-0 bg-[#090A0C]">
        <div className="flex items-center justify-between p-2 rounded-lg hover:bg-[#131518] transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-white font-bold text-xs shrink-0"
              suppressHydrationWarning
            >
              {mounted ? getInitials(user?.name) : "SA"}
            </div>
            <div className="flex flex-col min-w-0">
              <span
                className="text-xs font-semibold text-white truncate leading-tight"
                suppressHydrationWarning
              >
                {mounted ? (user?.name || "Super Admin") : "Super Admin"}
              </span>
              <span
                className="text-[10px] text-zinc-500 truncate"
                suppressHydrationWarning
              >
                {mounted ? (user?.email || "admin@xonit.space") : "admin@xonit.space"}
              </span>
            </div>
          </div>
          <button
            onClick={() => logout("/login")}
            className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-950/20 rounded-md transition-colors shrink-0"
            title="Sign out of Platform Control"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
