import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Customer, CUSTOMERS_URL } from '../models/customer';
import { CustomerNames } from './customer-names';

const ana = (lastName: string) => ({ customerId: 7, firstName: 'Ana', lastName }) as Customer;

describe('CustomerNames', () => {
  let names: CustomerNames;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    names = TestBed.inject(CustomerNames);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pide cada nombre una vez, y al guardar vale el nuevo', () => {
    names.load([7, 7]);
    expect(names.name(7)).toBe('#7');
    http.expectOne(`${CUSTOMERS_URL}/7`).flush(ana('Antes'));
    expect(names.name(7)).toBe('Ana Antes');
    names.remember(ana('Después'));
    names.load([7]);
    expect(names.name(7)).toBe('Ana Después');
  });

  it('una respuesta que llega tarde no trae de vuelta el nombre anterior', () => {
    names.load([7]);
    names.remember(ana('Después'));
    http.expectOne(`${CUSTOMERS_URL}/7`).flush(ana('Antes'));
    expect(names.name(7)).toBe('Ana Después');
  });
});
