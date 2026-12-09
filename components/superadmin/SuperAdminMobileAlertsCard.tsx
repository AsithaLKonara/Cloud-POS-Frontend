"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Phone,
  Send,
  Settings,
  Smartphone,
  Webhook,
} from "lucide-react";
import { notificationsService, PlatformAlertConfigResponse } from "@/services/notifications.service";
import { toast } from "@/store/toast.store";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SuperAdminMobileAlertsCard() {
  const [config, setConfig] = useState<PlatformAlertConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const loadState = async () => {
    setLoading(true);
    try {
      const cfg = await notificationsService.getPlatformAlertConfig();
      setConfig(cfg);
    } catch {
      // Ignore if not mounted in platform context
    } finally {
      setLoading(false);
    }

    if (typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window) {
      setPushSupported(true);
      try {
        const reg = await navigator.serviceWorker.getRegistration("/pos-sw.js");
        if (reg) {
          const existing = await reg.pushManager.getSubscription();
          setPushSubscribed(Boolean(existing));
        }
      } catch {
        // Ignore SW query failure
      }
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  const handleToggleDevicePush = async () => {
    if (!pushSupported) {
      toast.error("This browser does not support Web Push notifications.");
      return;
    }

    setSubscribing(true);
    try {
      const reg = await navigator.serviceWorker.register("/pos-sw.js");
      await navigator.serviceWorker.ready;

      if (pushSubscribed) {
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await notificationsService.unsubscribePush(existing.endpoint);
          await existing.unsubscribe();
        }
        setPushSubscribed(false);
        toast.success("Mobile push notifications disabled for this device.");
        await loadState();
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error("Notification permission denied. Please allow notifications in browser settings.");
        return;
      }

      const vapidKey = await notificationsService.getVapidKey();
      const applicationServerKey = urlBase64ToUint8Array(vapidKey) as BufferSource;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });

      const raw = sub.toJSON();
      if (!raw.endpoint || !raw.keys?.p256dh || !raw.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      await notificationsService.subscribePush({
        endpoint: raw.endpoint,
        keys: {
          p256dh: raw.keys.p256dh,
          auth: raw.keys.auth,
        },
      });

      setPushSubscribed(true);
      toast.success("This device is now subscribed to Plan Request & Ticket mobile alerts!");
      await loadState();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to update push subscription");
    } finally {
      setSubscribing(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const updated = await notificationsService.updatePlatformAlertConfig(config);
      setConfig(updated);
      toast.success("Mobile alert settings saved!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      await notificationsService.sendTestPlatformAlert();
      toast.success("Test alert dispatched to active channels!");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to dispatch test alert");
    } finally {
      setTesting(false);
    }
  };

  if (loading || !config) return null;

  return (
    <div className="rounded-2xl bg-[#111317] border border-[#1E2228] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-white">
                Mobile Phone Alerts (Plan Requests &amp; Support Tickets)
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#181B20] text-zinc-300 border border-[#262A34]">
                {config.activeMobilePushDevices ?? 0} device(s) subscribed
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Tap <strong>Enable on This Phone</strong> (iPhone: Add to Home Screen first via Safari Share menu, Android: Chrome) or connect Telegram / SMS / Webhook.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={subscribing}
            onClick={handleToggleDevicePush}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all disabled:opacity-50 ${
              pushSubscribed
                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30"
                : "bg-emerald-600 text-white hover:bg-emerald-500"
            }`}
          >
            {subscribing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : pushSubscribed ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <Bell className="w-3.5 h-3.5" />
            )}
            {pushSubscribed ? "Mobile Push Enabled (Click to Turn Off)" : "Enable Push on This Device"}
          </button>

          <button
            type="button"
            disabled={testing}
            onClick={handleSendTest}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#181B20] border border-[#2B3037] text-xs font-semibold text-zinc-200 hover:text-white disabled:opacity-50"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Test Alert
          </button>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#181B20] border border-[#2B3037] text-xs font-semibold text-zinc-300 hover:text-white"
          >
            <Settings className="w-3.5 h-3.5" />
            {showAdvanced ? "Hide Channels" : "Telegram / SMS / Webhook"}
          </button>
        </div>
      </div>

      {showAdvanced && (
        <form onSubmit={handleSaveConfig} className="pt-4 border-t border-[#1E2228] space-y-4">
          {/* Trigger Events */}
          <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.notifyPlanRequests}
                onChange={(e) => setConfig({ ...config, notifyPlanRequests: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>Notify on Plan &amp; Demo Requests</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.notifySupportTickets}
                onChange={(e) => setConfig({ ...config, notifySupportTickets: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>Notify on New Support Tickets</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={config.notifyTicketReplies}
                onChange={(e) => setConfig({ ...config, notifyTicketReplies: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>Notify on Tenant Ticket Replies</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Telegram Bot */}
            <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-[#1E2228] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                  Telegram Bot (Free Mobile Push)
                </span>
                <input
                  type="checkbox"
                  checked={config.telegramEnabled}
                  onChange={(e) => setConfig({ ...config, telegramEnabled: e.target.checked })}
                  className="accent-emerald-500"
                />
              </div>
              <input
                type="text"
                value={config.telegramBotToken || ""}
                onChange={(e) => setConfig({ ...config, telegramBotToken: e.target.value })}
                placeholder="Bot Token from @BotFather"
                className="w-full h-8 px-2.5 rounded-lg bg-[#14171C] border border-[#262A34] text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                value={config.telegramChatId || ""}
                onChange={(e) => setConfig({ ...config, telegramChatId: e.target.value })}
                placeholder="Chat ID (e.g. 123456789)"
                className="w-full h-8 px-2.5 rounded-lg bg-[#14171C] border border-[#262A34] text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
            </div>

            {/* SMS Gateway */}
            <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-[#1E2228] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-amber-400" />
                  SMS Alert ({config.hasSmsGatewayKey ? "Send.lk Ready" : "Needs SEND_LK_API_KEY"})
                </span>
                <input
                  type="checkbox"
                  checked={config.smsEnabled}
                  onChange={(e) => setConfig({ ...config, smsEnabled: e.target.checked })}
                  className="accent-emerald-500"
                />
              </div>
              <input
                type="tel"
                value={config.adminPhone || ""}
                onChange={(e) => setConfig({ ...config, adminPhone: e.target.value })}
                placeholder="+94770506722"
                className="w-full h-8 px-2.5 rounded-lg bg-[#14171C] border border-[#262A34] text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
              <p className="text-[10px] text-zinc-500">
                Uses platform Send.lk SMS key when configured on server.
              </p>
            </div>

            {/* Webhook */}
            <div className="p-3.5 rounded-xl bg-[#0B0D10] border border-[#1E2228] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Webhook className="w-3.5 h-3.5 text-purple-400" />
                  Webhook (WhatsApp / Slack / n8n)
                </span>
                <input
                  type="checkbox"
                  checked={config.webhookEnabled}
                  onChange={(e) => setConfig({ ...config, webhookEnabled: e.target.checked })}
                  className="accent-emerald-500"
                />
              </div>
              <input
                type="url"
                value={config.webhookUrl || ""}
                onChange={(e) => setConfig({ ...config, webhookUrl: e.target.value })}
                placeholder="https://hooks.slack.com/... or n8n URL"
                className="w-full h-8 px-2.5 rounded-lg bg-[#14171C] border border-[#262A34] text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
              <p className="text-[10px] text-zinc-500">
                Receives JSON payload on every plan lead &amp; ticket event.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Alert Channels"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
