import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiError, FieldIssue } from '../api-error';

interface ProblemBody {
  code?: string;
  title?: string;
  detail?: string;
  hint?: string;
  traceId?: string;
  errors?: FieldIssue[];
}

/** Turns every failed call into an ApiError built from the API's ProblemDetails response. */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const body = (error.error ?? {}) as ProblemBody;
      const code = body.code ?? (error.status === 0 ? 'network_error' : 'unexpected_error');
      const message = body.detail ?? body.title ?? error.message;

      return throwError(
        () =>
          new ApiError(
            error.status,
            code,
            message,
            body.hint,
            body.traceId ?? error.headers.get('X-Correlation-Id') ?? undefined,
            body.errors ?? [],
          ),
      );
    }),
  );
