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
