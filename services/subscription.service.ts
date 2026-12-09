import { api } from './api';

export interface PlanConfig {
  key: string;
  name: string;
  badge?: string;
  monthlyLkr: number;
  quarterlyLkr: number;
  annualLkr: number;
  maxBranches: number;
  maxUsers: number;
  trialDays: number;
  features: string[];
}

export interface TenantSubscriptionStatus {
  tenantId: string;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'TRIAL' | 'CANCELLED';
  subscriptionTier: string;
  isTrial: boolean;
  daysRemaining: number;
  currentPeriodEnd: string | null;
  currency: string;
  quotas: {
    branches: { current: number; max: number };
    users: { current: number; max: number };
  };
  latestInvoice: {
    invoiceNumber: string;
    subtotalLkr?: number;
    taxRate?: number;
    taxAmountLkr?: number;
    amountLkr: number;
    billingCycle: string;
    status: string;
  } | null;
}

export interface SaasInvoiceRecord {
  id: string;
  invoiceNumber: string;
  planKey: string;
  planName: string;
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  subtotalLkr: number;
  taxRate: number;
  taxAmountLkr: number;
  taxLabel?: string;
  amountLkr: number;
  currency: 'LKR';
  paymentReference?: string;
  gatewayProvider?: string;
  status: 'PAID' | 'PENDING_PAYMENT' | 'FAILED';
  failureReason?: string;
  issuedAt: string;
  paidAt?: string;
  periodStart: string;
  periodEnd: string;
}

export const subscriptionService = {
  /**
   * Fetch all subscription plans in LKR
   */
  async getPlans(): Promise<PlanConfig[]> {
    const { data } = await api.get<{ success: boolean; data: PlanConfig[] }>('/subscriptions/plans');
    return data.data;
  },

  /**
   * Super Admin: Update plan pricing, quotas, or features
   */
  async updatePlan(planKey: string, update: Partial<PlanConfig>): Promise<PlanConfig> {
    const { data } = await api.put<{ success: boolean; data: PlanConfig }>(`/subscriptions/plans/${planKey}`, update);
    return data.data;
  },

  /**
   * Start 14-day free trial for a tenant
   */
  async startTrial(tenantId: string) {
    const { data } = await api.post<{ success: boolean; data: any }>(`/subscriptions/tenants/${tenantId}/trial`);
    return data.data;
  },

  /**
   * Initiate tenant checkout session (PayHere / Stripe) with VAT breakdown;
   * activation occurs strictly after webhook verification.
   */
  async initiateCheckout(
    tenantId: string,
    payload: {
      planKey: 'POS_ESSENTIAL' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';
      billingCycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
      provider: 'PAYHERE' | 'STRIPE';
      taxRate?: number;
      returnUrl?: string;
      cancelUrl?: string;
    }
  ) {
    const { data } = await api.post<{ success: boolean; data: { invoice: SaasInvoiceRecord; checkout: any } }>(
      `/subscriptions/tenants/${tenantId}/checkout`,
      payload
    );
    return data.data;
  },

  /**
   * Fetch tenant billing invoices and retry status
   */
  async getTenantInvoices(tenantId: string): Promise<{
    tenantId: string;
    tenantName: string;
    subscriptionTier: string;
    invoices: SaasInvoiceRecord[];
    billingRetry: any;
  }> {
    const { data } = await api.get<{ success: boolean; data: any }>(`/subscriptions/tenants/${tenantId}/invoices`);
    return data.data;
  },

  /**
   * Activate paid subscription with LKR billing cycle
   */
  async activateSubscription(
    tenantId: string,
    payload: {
      planKey: 'POS_ESSENTIAL' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';
      billingCycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
      customMonthlyPriceLkr?: number;
      paymentReference?: string;
      taxRate?: number;
    }
  ) {
    const { data } = await api.post<{ success: boolean; data: any }>(`/subscriptions/tenants/${tenantId}/subscribe`, payload);
    return data.data;
  },

  /**
   * Get live subscription and quota status for a tenant
   */
  async getTenantStatus(tenantId: string): Promise<TenantSubscriptionStatus> {
    const { data } = await api.get<{ success: boolean; data: TenantSubscriptionStatus }>(`/subscriptions/tenants/${tenantId}/status`);
    return data.data;
  },

  /**
   * Public: Submit a plan or live demo request from landing page
   */
  async submitPublicPlanRequest(payload: {
    requestedPlanKey: string;
    billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
    name: string;
    businessName?: string;
    phone: string;
    email?: string;
    businessType?: string;
    location?: string;
    notes?: string;
  }): Promise<PlanRequestRecord> {
    const { data } = await api.post<{ success: boolean; data: PlanRequestRecord }>('/subscriptions/plan-requests', payload);
    return data.data;
  },

  /**
   * Tenant Admin: Request a plan upgrade or tier change
   */
  async requestTenantPlanChange(
    tenantId: string,
    payload: {
      requestedPlanKey: string;
      billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
      phone: string;
      name?: string;
      notes?: string;
    }
  ): Promise<PlanRequestRecord> {
    const { data } = await api.post<{ success: boolean; data: PlanRequestRecord }>(
      `/subscriptions/tenants/${tenantId}/request-plan`,
      payload
    );
    return data.data;
  },

  /**
   * Super Admin: Fetch all incoming plan & demo requests
   */
  async getPlanRequests(): Promise<PlanRequestRecord[]> {
    const { data } = await api.get<{ success: boolean; data: PlanRequestRecord[] }>('/subscriptions/plan-requests');
    return data.data || [];
  },

  /**
   * Super Admin: Update a plan request status
   */
  async updatePlanRequestStatus(
    requestId: string,
    status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'DISMISSED',
    adminNote?: string
  ): Promise<PlanRequestRecord> {
    const { data } = await api.patch<{ success: boolean; data: PlanRequestRecord }>(
      `/subscriptions/plan-requests/${requestId}`,
      { status, adminNote }
    );
    return data.data;
  },
};

export interface PlanRequestRecord {
  id: string;
  source: 'LANDING_PAGE' | 'TENANT_UPGRADE';
  status: 'PENDING' | 'CONTACTED' | 'APPROVED' | 'DISMISSED';
  requestedPlanKey: string;
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
  name: string;
  businessName?: string | null;
  phone: string;
  email?: string | null;
  businessType?: string | null;
  location?: string | null;
  notes?: string | null;
  tenantId?: string | null;
  tenantName?: string | null;
  currentTier?: string | null;
  adminNote?: string | null;
  createdAt: string;
  updatedAt: string;
}
