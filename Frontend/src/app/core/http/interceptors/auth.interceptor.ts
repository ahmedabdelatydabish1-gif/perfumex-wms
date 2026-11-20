import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { SKIP_AUTH } from '../http-context';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SKIP_AUTH)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const token = auth.accessToken;
  const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      const status = error instanceof HttpErrorResponse
        ? error.status
        : (error as { status?: number })?.status;

      if (status !== 401) {
        return throwError(() => error);
      }

      // Never attempt refresh if the failed request was login, challenge, or refresh itself
      if (req.url.includes('/auth/refresh') || req.url.includes('/auth/login') || req.url.includes('/auth/challenge')) {
        auth.signOut();
        return throwError(() => error);
      }

      if (!auth.hasRefreshToken()) {
        auth.signOut();
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap((freshToken) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${freshToken}` } })),
        ),
        catchError((refreshErr) => {
          auth.signOut();
          return throwError(() => refreshErr);
        }),
      );
    }),
  );
};
