import { useQuery } from "@tanstack/react-query";
import { api } from "../services/api";

export interface PaymentTransaction {
  id: string;
  order: string;
  orderId?: string;
  customer: string;
  gateway: string;
  method: string;
  amount: number;
  amountStr: string;
  isRefund?: boolean;
  status: string;
  created: string;
  date: string;
}

export interface PaymentKpi {
  grossAmount?: number;
  refundedAmount?: number;
  totalAmount: number;
  pendingAmount: number;
  successfulCount: string;
  pendingCount: string;
  failedCount: string;
  refundedCount?: string;
  successRate: number;
  chartData: Array<{ date: string; gross?: number; collected: number; pending: number; refunded?: number }>;
  gatewayData: Array<{ name: string; value: number; grossValue?: number; refundedValue?: number; transactions: number }>;
}

const fetchPaymentTransactions = async (params?: { gateway?: string; page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string }): Promise<{ data: PaymentTransaction[]; meta: any }> => {
  try {
    const response = await api.get("/payments/transactions", { params });
    return response.data;
  } catch (error) {
    return { data: [], meta: {} };
  }
};

const fetchPaymentKpis = async (params?: { gateway?: string; startDate?: string; endDate?: string }): Promise<{ data: PaymentKpi }> => {
  try {
    const response = await api.get("/payments/kpis", { params });
    return response.data;
  } catch (error) {
    return { 
      data: { 
        grossAmount: 0,
        refundedAmount: 0,
        totalAmount: 0, 
        pendingAmount: 0,
        successfulCount: "0", 
        pendingCount: "0", 
        failedCount: "0", 
        refundedCount: "0",
        successRate: 0,
        chartData: [],
        gatewayData: []
      } 
    };
  }
};

export function usePaymentTransactions(params?: { gateway?: string; page?: number; limit?: number; search?: string; status?: string; startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: ["payment-transactions", params],
    queryFn: () => fetchPaymentTransactions(params),
  });
}

export function usePaymentKpis(params?: { gateway?: string; startDate?: string; endDate?: string }) {
  return useQuery({
    queryKey: ["payment-kpis", params],
    queryFn: () => fetchPaymentKpis(params),
  });
}

export function usePaymentTransactionDetail(id: string) {
  return useQuery({
    queryKey: ["payment-transaction", id],
    queryFn: async () => {
      const response = await api.get(`/payments/transactions/${id}`);
      return response.data?.data;
    },
    enabled: Boolean(id),
  });
}
