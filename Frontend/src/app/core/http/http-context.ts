import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Set by withIdempotency(): the Idempotency-Key value, generated once per call so retries reuse it. */
export const IDEMPOTENCY_KEY = new HttpContextToken<string | null>(() => null);

/** Set on requests that must not carry the access token (login and refresh). */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

/** Use with sensitive POST, PUT, PATCH or DELETE calls: http.post(url, body, withIdempotency()). */
export function withIdempotency(): { context: HttpContext } {
  return { context: new HttpContext().set(IDEMPOTENCY_KEY, crypto.randomUUID()) };
}

export function skipAuth(): HttpContext {
  return new HttpContext().set(SKIP_AUTH, true);
}
