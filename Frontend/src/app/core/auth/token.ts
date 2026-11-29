export type TokenClaims = Record<string, unknown>;

/** Reads the claims of a JWT access token. The signature is not checked here; the API checks every request. */
export function decodeClaims(token: string): TokenClaims {
  const payload = token.split('.')[1];
  if (!payload) return {};
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as TokenClaims;
  } catch {
    return {};
  }
}

/** Returns true if the token is missing an exp claim or has expired (with optional clock-skew leeway). */
export function isTokenExpired(claims: TokenClaims, skewSeconds = 30): boolean {
  const exp = claims['exp'];
  if (typeof exp === 'number') {
    return Date.now() >= (exp - skewSeconds) * 1000;
  }
  return false;
}

/** The permission codes in the token. The API writes one `permission` claim per code, so it is a string or a list. */
export function permissionsFromClaims(claims: TokenClaims): string[] {
  const value = claims['permission'];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

/** Roles that hold every permission. The API lets them through by role, so their token carries no permission claims. */
export const ADMIN_ROLES: readonly string[] = ['SYSTEM_ADMIN', 'COMPANY_ADMIN'];

/**
 * True when the user holds the required permission: an admin role, the exact code, or `Module.*`
 * (the API sends one `Module.*` claim when a role has every operation of a module).
 */
export function grants(granted: readonly string[], roles: readonly string[], required: string): boolean {
  if (roles.some((role) => ADMIN_ROLES.includes(role.toUpperCase()))) return true;
  if (granted.includes(required)) return true;
  // A "Module.*" grant covers the module and every module under it, as in the backend: "Inbound.*" covers
  // "Inbound.GRN.View", "Ai.Cards.*" covers "Ai.Cards.Decide" but not "Ai.Policy.Manage".
  const parts = required.split('.');
  for (let length = parts.length - 1; length >= 1; length--) {
    if (granted.includes(`${parts.slice(0, length).join('.')}.*`)) return true;
  }
  return false;
}

/** The role codes in the token (one `role` claim per role, a string or a list). */
export function rolesFromClaims(claims: TokenClaims): string[] {
  const value = claims['role'];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

const NAME_CLAIMS = ['unique_name', 'name', 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'];

export function userNameFromClaims(claims: TokenClaims): string | null {
  for (const key of NAME_CLAIMS) {
    const value = claims[key];
    if (typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

/** The user's id, read from the standard `sub` claim. */
export function userIdFromClaims(claims: TokenClaims): string | null {
  const value = claims['sub'];
  return typeof value === 'string' && value.length > 0 ? value : null;
}
