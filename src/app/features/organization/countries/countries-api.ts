import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface Country {
  countryId: number;
  countryCode: string;
  name: string;
  continent: string;
  isActive: boolean;
}

export type CountryInput = Pick<Country, 'countryCode' | 'name' | 'continent'>;

const URL = '/api/organization/countries';

@Injectable({ providedIn: 'root' })
export class CountriesApi {
  private readonly http = inject(HttpClient);

  /** Musa entrega la lista entera, con los retirados. No hay ruta para un solo país. */
  readonly all = httpResource<Country[]>(() => URL);

  create(input: CountryInput): Promise<Country> {
    return this.write(this.http.post<Country>(URL, input));
  }

  update(id: number, input: CountryInput): Promise<Country> {
    return this.write(this.http.put<Country>(`${URL}/${id}`, input));
  }

  retire(id: number): Promise<Country> {
    return this.write(this.http.post<Country>(`${URL}/${id}/retire`, null));
  }

  reactivate(id: number): Promise<Country> {
    return this.write(this.http.post<Country>(`${URL}/${id}/reactivate`, null));
  }

  private async write(request: ReturnType<typeof this.http.post<Country>>): Promise<Country> {
    const country = await firstValueFrom(request);
    this.all.reload();
    return country;
  }
}
