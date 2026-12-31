import { Delivery } from '../../../core/models/order';

export interface NewOrder {
  customerId: number;
  branchId: number | null;
  employeeId: number | null;
  delivery: Delivery | null;
  lines: { productId: number; quantity: number }[];
  notes: string | null;
}
