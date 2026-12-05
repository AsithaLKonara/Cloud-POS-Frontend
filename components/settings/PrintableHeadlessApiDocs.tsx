"use client";

import React, { forwardRef } from "react";
import {
  HEADLESS_ENDPOINTS_SPEC,
  HEADLESS_SCOPES_SPEC,
  HeadlessDocContext,
  buildNextJsStarterSnippet,
  buildWebhookVerificationSnippet,
} from "@/lib/headlessApiDocGenerator";

interface PrintableHeadlessApiDocsProps {
  context: HeadlessDocContext;
}

export const PrintableHeadlessApiDocs = forwardRef<HTMLDivElement, PrintableHeadlessApiDocsProps>(
  function PrintableHeadlessApiDocs({ context }, ref) {
    const generatedAt = new Date().toISOString().split("T")[0];

    return (
      <div
        ref={ref}
        className="bg-white text-slate-900 p-8 font-sans max-w-[900px] mx-auto space-y-6 text-xs leading-relaxed"
      >
        {/* Document Header */}
        <div className="border-b-2 border-slate-900 pb-4 flex items-start justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-600">
              XONIT Cloud ERP & Headless Platform
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              {context.tenantName ? `${context.tenantName} — ` : ""}Headless Storefront API Reference
            </h1>
            <p className="text-slate-600 text-xs mt-1">
              Complete REST API, Authentication, Checkout, Payment Gateways & Webhook Specification
            </p>
          </div>
          <div className="text-right font-mono text-[11px] text-slate-600">
            <div>Generated: {generatedAt}</div>
            <div>Version: v1</div>
          </div>
        </div>

        {/* Connection & Credentials Box */}
        <div className="rounded-lg border border-slate-300 bg-slate-50 p-4 space-y-2">
          <div className="font-bold text-sm text-slate-900">1. Connection & Authentication Headers</div>
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <span className="font-semibold text-slate-600">Base URL:</span>{" "}
              <code className="font-mono text-slate-900 break-all">{context.baseUrl}</code>
            </div>
            <div>
              <span className="font-semibold text-slate-600">Active Client ID:</span>{" "}
              <code className="font-mono text-slate-900 break-all">{context.clientId}</code>
            </div>
          </div>
          <pre className="bg-slate-900 text-slate-100 p-3 rounded text-[10px] font-mono overflow-x-auto">
{`X-Client-Id: ${context.clientId}
X-Api-Key: xak_live_YOUR_SECRET_KEY
Content-Type: application/json`}
          </pre>
        </div>

        {/* API Scopes Table */}
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
            2. Fine-Grained API Key Scopes
          </h2>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2.5 py-1.5 font-bold">Scope</th>
                <th className="border border-slate-300 px-2.5 py-1.5 font-bold">Permission Granted</th>
              </tr>
            </thead>
            <tbody>
              {HEADLESS_SCOPES_SPEC.map((s) => (
                <tr key={s.scope}>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono font-semibold text-slate-900">
                    {s.scope}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1 text-slate-700">{s.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Quickstart Starter SDK */}
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
            3. Next.js / TypeScript Storefront Starter Client
          </h2>
          <pre className="bg-slate-900 text-slate-100 p-3 rounded text-[10px] font-mono whitespace-pre-wrap">
            {buildNextJsStarterSnippet(context)}
          </pre>
        </div>

        {/* Full Endpoint Reference */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
            4. Complete Headless API Endpoints
          </h2>
          {HEADLESS_ENDPOINTS_SPEC.map((ep) => (
            <div
              key={ep.id}
              className="border border-slate-300 rounded-lg p-3.5 space-y-2 break-inside-avoid"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-mono font-bold text-[10px] ${
                      ep.method === "GET"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="font-mono font-bold text-slate-900 text-xs">{ep.path}</code>
                </div>
                <span className="font-mono text-[10px] text-slate-600">Scope: {ep.scope}</span>
              </div>
              <p className="text-slate-700 text-[11px]">{ep.summary}</p>
              {ep.queryParams && ep.queryParams.length > 0 && (
                <div className="text-[10px] text-slate-600">
                  <span className="font-semibold text-slate-800">Query Params:</span>{" "}
                  {ep.queryParams.map((q) => `${q.name} (${q.type})`).join(", ")}
                </div>
              )}
              {ep.requestExample && (
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                    Request Payload
                  </div>
                  <pre className="bg-slate-900 text-slate-100 p-2 rounded text-[9.5px] font-mono whitespace-pre-wrap">
                    {ep.requestExample}
                  </pre>
                </div>
              )}
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                  Response Example
                </div>
                <pre className="bg-slate-900 text-slate-100 p-2 rounded text-[9.5px] font-mono whitespace-pre-wrap">
                  {ep.responseExample}
                </pre>
              </div>
            </div>
          ))}
        </div>

        {/* Webhooks Verification */}
        <div className="space-y-2 break-inside-avoid">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-1">
            5. Outbound Webhook HMAC-SHA256 Verification
          </h2>
          <pre className="bg-slate-900 text-slate-100 p-3 rounded text-[10px] font-mono whitespace-pre-wrap">
            {buildWebhookVerificationSnippet()}
          </pre>
        </div>
      </div>
    );
  }
);
