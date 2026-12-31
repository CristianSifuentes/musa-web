import { Injectable } from '@angular/core';
import { RetirableApi } from '../../../core/services/master-api';
import { Category, CategoryInput } from '../models/category';

@Injectable({ providedIn: 'root' })
export class CategoriesApi extends RetirableApi<Category, CategoryInput> {
  constructor() {
    super('/api/catalog/categories');
  }
}
