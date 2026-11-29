/** One problem with one field, as the API reports it: field path, code, localized message and fix hint. */
export interface FieldIssue {
  field: string;
  code: string;
  message: string;
  hint?: string;
}

/** An error from the API, mapped from its ProblemDetails body. Components show `message`, `hint` and `errors`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly hint?: string,
    readonly traceId?: string,
    readonly errors: readonly FieldIssue[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** A failed call as the screens need it, whatever its shape. */
export interface Problem {
  status: number;
  code: string | null;
  message: string | null;
  errors: readonly FieldIssue[];
  /** The plain `{ error }` body some v1 endpoints return. */
  plainError: string | null;
}

/**
 * Reads an API error the same way everywhere: in the app the error interceptor has turned it into an {@link ApiError};
 * in unit tests (no interceptors) it is still an HttpErrorResponse with the ProblemDetails in `error`.
 */
export function problemOf(error: unknown): Problem {
  if (error instanceof ApiError) {
    return { status: error.status, code: error.code ?? null, message: error.message ?? null, errors: error.errors ?? [], plainError: null };
  }
  const e = error as { status?: number; message?: string; error?: unknown } | null;
  const body = (e?.error ?? null) as { code?: string; title?: string; detail?: string; error?: string; errors?: FieldIssue[] } | null;
  return {
    status: e?.status ?? 0,
    code: body?.code ?? null,
    message: body?.detail ?? body?.title ?? e?.message ?? null,
    errors: Array.isArray(body?.errors) ? body!.errors : [],
    plainError: typeof body?.error === 'string' ? body.error : null,
  };
}
