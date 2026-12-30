import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

const TRANSIENT = [0, 502, 503, 504];

/** Solo las lecturas se reintentan solas: repetir una escritura podría hacerla dos veces. */
export const retryReads: HttpInterceptorFn = (request, next) =>
  request.method !== 'GET'
    ? next(request)
    : next(request).pipe(
        retry({
          count: 2,
          delay: (error: unknown, attempt) =>
            error instanceof HttpErrorResponse && TRANSIENT.includes(error.status)
              ? timer(300 * attempt)
              : throwError(() => error),
        }),
      );
