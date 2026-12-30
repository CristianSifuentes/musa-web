import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { retryReads } from './retry-reads';

describe('retryReads', () => {
  let http: HttpClient;
  let server: HttpTestingController;
  const fail = (status: number) => ({ status, statusText: 'x' });

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([retryReads])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    server.verify();
    vi.useRealTimers();
  });

  it('reintenta una lectura si Musa no respondió', () => {
    let result: unknown;
    http.get('/api/x').subscribe((r) => (result = r));
    server.expectOne('/api/x').flush(null, fail(503));
    vi.advanceTimersByTime(300);
    server.expectOne('/api/x').flush([1]);
    expect(result).toEqual([1]);
  });

  it('nunca reintenta una escritura', () => {
    let failed = false;
    http.post('/api/x', {}).subscribe({ error: () => (failed = true) });
    server.expectOne('/api/x').flush(null, fail(503));
    vi.advanceTimersByTime(5000);
    expect(failed).toBe(true);
  });

  it('no insiste con un error que no va a cambiar', () => {
    let failed = false;
    http.get('/api/x').subscribe({ error: () => (failed = true) });
    server.expectOne('/api/x').flush(null, fail(404));
    vi.advanceTimersByTime(5000);
    expect(failed).toBe(true);
  });
});
