import { api } from './api';

export interface BulkSmsPayload {
  numbers: string[];
  message: string;
  flashSaleId?: string;
}

export interface PushBroadcastPayload {
  title: string;
  body: string;
  url?: string;
  imageUrl?: string;
  flashSaleId?: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PlatformAlertConfigResponse {
  webPushEnabled: boolean;
  telegramEnabled: boolean;
  telegramBotToken?: string;
  telegramChatId?: string;
  smsEnabled: boolean;
  adminPhone?: string;
  webhookEnabled: boolean;
  webhookUrl?: string;
  notifyPlanRequests: boolean;
  notifySupportTickets: boolean;
  notifyTicketReplies: boolean;
  hasTelegramToken?: boolean;
  hasSmsGatewayKey?: boolean;
  activeMobilePushDevices?: number;
  vapidConfiguredInEnv?: boolean;
}

export const notificationsService = {
  async sendBulkSms(payload: BulkSmsPayload) {
    const { data } = await api.post('/notifications/sms/bulk', payload);
    return data;
  },

  async broadcastPush(payload: PushBroadcastPayload) {
    const { data } = await api.post('/notifications/push/broadcast', payload);
    return data;
  },

  async getVapidKey(): Promise<string> {
    const { data } = await api.get('/notifications/push/vapid-key');
    return data.data.publicKey;
  },

  async subscribePush(payload: PushSubscriptionPayload) {
    const { data } = await api.post('/notifications/push/subscribe', payload);
    return data;
  },

  async unsubscribePush(endpoint: string) {
    const { data } = await api.post('/notifications/push/unsubscribe', { endpoint });
    return data;
  },

  async getPlatformAlertConfig(): Promise<PlatformAlertConfigResponse> {
    const { data } = await api.get('/notifications/platform-alerts/config');
    return data.data;
  },

  async updatePlatformAlertConfig(payload: Partial<PlatformAlertConfigResponse>): Promise<PlatformAlertConfigResponse> {
    const { data } = await api.put('/notifications/platform-alerts/config', payload);
    return data.data;
  },

  async sendTestPlatformAlert() {
    const { data } = await api.post('/notifications/platform-alerts/test');
    return data;
  },

  // --- INTERNAL DASHBOARD NOTIFICATIONS ---
  async getInternalNotifications(limit: number = 20) {
    const { data } = await api.get(`/notifications?limit=${limit}`);
    return data; // { notifications: [], unreadCount: number }
  },

  async markAsRead(id: string) {
    const { data } = await api.put(`/notifications/${id}/read`);
    return data;
  },

  async markAllAsRead() {
    const { data } = await api.put(`/notifications/read-all`);
    return data;
  }
};
