import { Injectable } from '@angular/core';
import { RetirableApi } from '../../../core/services/master-api';
import { CustomerType, CustomerTypeInput } from '../models/customer-type';

@Injectable({ providedIn: 'root' })
export class CustomerTypesApi extends RetirableApi<CustomerType, CustomerTypeInput> {
  constructor() {
    super('/api/customers/customer-types');
  }
}
