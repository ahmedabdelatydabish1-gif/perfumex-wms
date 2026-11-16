import { HttpInterceptorFn } from '@angular/common/http';

/** Sends a new X-Correlation-Id with every request so the API logs and error responses can be matched to this call. */
export const correlationIdInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'X-Correlation-Id': crypto.randomUUID() } }));
