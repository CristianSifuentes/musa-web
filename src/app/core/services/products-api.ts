import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NewProduct, Product, ProductDetails } from '../models/product';
import { RetirableApi } from './master-api';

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
