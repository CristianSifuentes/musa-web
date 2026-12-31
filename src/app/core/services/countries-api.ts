import { Injectable } from '@angular/core';
import { Country, CountryInput } from '../models/country';
import { RetirableApi } from './master-api';

@Injectable({ providedIn: 'root' })
export class CountriesApi extends RetirableApi<Country, CountryInput> {
  constructor() {
    super('/api/organization/countries');
  }
}
