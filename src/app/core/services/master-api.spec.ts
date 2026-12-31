import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CustomersApi } from '../../features/customers/services/customers-api';
import { BranchesApi } from './branches-api';

describe('retirar por PUT', () => {
  let server: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    server = TestBed.inject(HttpTestingController);
  });
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it('una sucursal se relee antes, y lo que otra persona cambió se conserva', async () => {
    const api = TestBed.inject(BranchesApi);
    const done = api.setActive(21, false);
    const fresh = {
      branchId: 21,
      name: 'Nombre nuevo',
      city: 'Lima',
      countryId: 1,
      address: 'A',
      isActive: true,
    };
    server.match('/api/organization/branches').at(-1)!.flush([fresh]);
    await settle();
    const put = server.expectOne('/api/organization/branches/21');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ ...fresh, isActive: false });
    put.flush({ ...fresh, isActive: false });
    expect((await done).isActive).toBe(false);
  });

  it('si la sucursal ya no está, no escribe nada', async () => {
    const done = TestBed.inject(BranchesApi).setActive(99, false);
    server.match('/api/organization/branches').at(-1)!.flush([]);
    await expect(done).rejects.toThrow('99');
    server.expectNone('/api/organization/branches/99');
  });

  it('un cliente también se relee antes', async () => {
    const done = TestBed.inject(CustomersApi).setActive(101, true);
    server
      .expectOne((r) => r.method === 'GET')
      .flush({ customerId: 101, city: 'Cusco', isActive: false });
    await settle();
    const put = server.expectOne((r) => r.method === 'PUT');
    expect(put.request.body).toMatchObject({ city: 'Cusco', isActive: true });
    put.flush({});
    await done;
  });
});
