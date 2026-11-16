import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { SKIP_AUTH } from '../http-context';

/** Adds the access token. On a 401 it refreshes the token once and retries the call. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SKIP_AUTH)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const token = auth.accessToken;
  const authorized = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !auth.isAuthenticated()) {
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap((freshToken) =>
          next(req.clone({ setHeaders: { Authorization: `Bearer ${freshToken}` } })),
        ),
        catchError(() => {
          auth.signOut();
          return throwError(() => error);
        }),
      );
    }),
  );
};
