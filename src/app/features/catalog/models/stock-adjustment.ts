/** Un ajuste manual ya hecho (D33). Lo que mueven los pedidos no está aquí. */
export interface StockAdjustment {
  stockAdjustmentId: number;
  delta: number;
  oldStock: number;
  newStock: number;
  reason: string;
  /** Instante en UTC. */
  createdUtc: string;
}

export const stockAdjustmentsUrl = (productId: number): string =>
  `/api/catalog/products/${productId}/stock-adjustments`;
