import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RetirableApi } from './master-api';

export interface Category {
  categoryId: number;
  name: string;
  description: string | null;
  isActive: boolean;
}
export interface CategoryInput {
  name: string;
  description: string | null;
}

export interface Product {
  productId: number;
  productCode: string;
  name: string;
  categoryId: number;
  price: number;
  stock: number;
  description: string | null;
  isActive: boolean;
}
/** Editar un producto no toca ni el precio ni el stock: cada uno tiene su ruta y su evento. */
export type ProductDetails = Pick<Product, 'productCode' | 'name' | 'categoryId' | 'description'>;
export type NewProduct = ProductDetails & Pick<Product, 'price' | 'stock'>;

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

@Injectable({ providedIn: 'root' })
export class CategoriesApi extends RetirableApi<Category, CategoryInput> {
  constructor() {
    super('/api/catalog/categories');
  }
}

@Injectable({ providedIn: 'root' })
export class ProductsApi extends RetirableApi<Product, ProductDetails> {
  constructor() {
    super('/api/catalog/products', '/api/catalog/products?includeInactive=true');
  }

  override create(input: NewProduct): Promise<Product> {
    return super.create(input);
  }

  changePrice(id: number, price: number): Promise<Product> {
    return this.write(firstValueFrom(this.http.put<Product>(`${this.url}/${id}/price`, { price })));
  }

  /** Se envía la diferencia y no el total: así no se da por bueno el stock que se veía en pantalla. */
  adjustStock(id: number, delta: number, reason: string): Promise<Product> {
    return this.write(
      firstValueFrom(this.http.put<Product>(`${this.url}/${id}/stock`, { delta, reason })),
    );
  }
}
