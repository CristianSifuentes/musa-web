export type OrderStatus = 'Created' | 'Paid' | 'Dispatched' | 'Completed' | 'Cancelled' | 'Failed';

export interface OrderSummary {
  orderId: number;
  customerId: number;
  branchId: number | null;
  employeeId: number | null;
  /** Instante en UTC. */
  orderDate: string;
  status: OrderStatus;
  total: number;
  trackingNumber: string | null;
}

export interface Delivery {
  street: string;
  city: string;
  country: string;
}

export interface OrderLine {
  orderLineId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
}

export interface Order extends OrderSummary {
  notes: string | null;
  delivery: Delivery | null;
  lines: OrderLine[];
  /** Por qué se canceló o falló. */
  reason: string | null;
}

export const ORDERS_URL = '/api/sales/orders';
