import { HttpClient, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { skipAuth } from '../http/http-context';
import { decodeClaims, grants, isTokenExpired, permissionsFromClaims, rolesFromClaims, userIdFromClaims, userNameFromClaims } from './token';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const TOKENS_STORAGE_KEY = 'perfumex.auth.tokens';

/**
 * Login either returns tokens, or asks for a second step with a short-lived challenge token: an MFA code, or a new
 * password (the seeded admin's first sign-in). The password-change token opens only the endpoint that sets the password.
 */
export type LoginResult =
  | { mfaRequired: false; passwordChangeRequired?: false; tokens: TokenPair }
  | { mfaRequired: false; passwordChangeRequired: true; passwordChangeToken: string }
  | { mfaRequired: true; mfaChallengeToken: string };

/** After a correct MFA code: the session, or (when the password must be changed first) a password-change token. */
type MfaVerifyResult = TokenPair | { passwordChangeRequired: true; passwordChangeToken: string };

/** Holds the session: tokens in storage & memory, user name and permission codes read from the token. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly base = environment.apiBaseUrl;
  private readonly tokens = signal<TokenPair | null>(this.readStoredTokens());
  private readonly challenge = signal<string | null>(null);
  private readonly passwordChallenge = signal<string | null>(null);
  private inflightRefresh: Observable<string> | null = null;

  readonly isAuthenticated = computed(() => {
    const t = this.tokens();
    if (!t?.accessToken) return false;
    const claims = decodeClaims(t.accessToken);
    return !isTokenExpired(claims);
  });

  readonly mfaPending = computed(() => this.challenge() !== null);
  readonly passwordChangePending = computed(() => this.passwordChallenge() !== null);
  readonly userName = signal<string | null>(null);
  readonly permissions = signal<string[]>([]);
  /** The role codes of the signed-in user, read from the token. */
  readonly roles = signal<string[]>([]);

  /** True when the signed-in user holds the permission (admin roles hold all). Reads signals, so it works in computed and effect. */
  can(permission: string): boolean {
    return grants(this.permissions(), this.roles(), permission);
  }
  /** The signed-in user's id, taken from the current access token. */
  readonly userId = computed(() => {
    const token = this.tokens()?.accessToken;
    return token ? userIdFromClaims(decodeClaims(token)) : null;
  });

  get accessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  hasRefreshToken(): boolean {
    return !!this.tokens()?.refreshToken;
  }

  constructor() {
    const stored = this.tokens();
    if (stored?.accessToken) {
      try {
        const claims = decodeClaims(stored.accessToken);
        if (isTokenExpired(claims)) {
          if (stored.refreshToken) {
            // Proactively refresh before subsequent page requests fail
            this.refresh().subscribe({
              error: () => this.clearSessionState(),
            });
          } else {
            this.clearSessionState();
          }
        } else {
          this.userName.set(userNameFromClaims(claims));
          this.permissions.set(permissionsFromClaims(claims));
          this.roles.set(rolesFromClaims(claims));
        }
      } catch {
        this.clearSessionState();
      }
    }
  }

  private readStoredTokens(): TokenPair | null {
    try {
      const raw = localStorage.getItem(TOKENS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private clearSessionState(): void {
    this.tokens.set(null);
    this.challenge.set(null);
    this.passwordChallenge.set(null);
    this.userName.set(null);
    this.permissions.set([]);
    this.roles.set([]);
    try {
      localStorage.removeItem(TOKENS_STORAGE_KEY);
    } catch {}
  }

  login(userNameOrEmail: string, password: string): Observable<LoginResult> {
    return this.http
      .post<LoginResult>(`${this.base}/auth/login`, { userNameOrEmail, password }, { context: skipAuth() })
      .pipe(
        tap((result) => {
          if (result.mfaRequired) {
            this.challenge.set(result.mfaChallengeToken);
          } else if (result.passwordChangeRequired) {
            this.passwordChallenge.set(result.passwordChangeToken);
          } else {
            this.setSession(result.tokens, null, null);
          }
        }),
      );
  }

  /** Sets the required new password with the password-change token from login, then starts the session. */
  setRequiredPassword(newPassword: string): Observable<void> {
    const token = this.passwordChallenge();
    if (!token) {
      return throwError(() => new Error('No password change is pending'));
    }
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    return this.http
      .post<TokenPair>(`${this.base}/auth/password/required-change`, { newPassword }, { context: skipAuth(), headers })
      .pipe(
        tap((pair) => {
          this.passwordChallenge.set(null);
          this.setSession(pair, null, null);
        }),
        map(() => undefined),
      );
  }

  cancelPasswordChange(): void {
    this.passwordChallenge.set(null);
  }

  /**
   * Completes a login that asked for an MFA code. Recovery codes are accepted in the same field. Emits true when the
   * session started, false when the password must be changed first (see passwordChangePending).
   */
  verifyMfa(code: string): Observable<boolean> {
    const token = this.challenge();
    if (!token) {
      return throwError(() => new Error('No MFA challenge is pending'));
    }
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    return this.http.post<MfaVerifyResult>(`${this.base}/auth/mfa/verify-login`, { code }, { context: skipAuth(), headers }).pipe(
      tap((result) => {
        this.challenge.set(null);
        if ('passwordChangeRequired' in result) {
          this.passwordChallenge.set(result.passwordChangeToken);
        } else {
          this.setSession(result, null, null);
        }
      }),
      map((result) => !('passwordChangeRequired' in result)),
    );
  }

  cancelMfa(): void {
    this.challenge.set(null);
  }

  /** Stores a session in signal and localStorage. Name and permissions come from token when not given. */
  setSession(tokens: TokenPair, userName: string | null, permissions: string[] | null): void {
    const claims = decodeClaims(tokens.accessToken);
    this.tokens.set(tokens);
    try {
      localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(tokens));
    } catch {}
    this.userName.set(userName ?? userNameFromClaims(claims));
    this.permissions.set(permissions ?? permissionsFromClaims(claims));
    this.roles.set(rolesFromClaims(claims));
  }

  /** Gets a new access token. Concurrent callers share one refresh request, and permissions follow new token. */
  refresh(): Observable<string> {
    const refreshToken = this.tokens()?.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }

    this.inflightRefresh ??= this.http
      .post<TokenPair>(`${this.base}/auth/refresh`, { refreshToken }, { context: skipAuth() })
      .pipe(
        tap((pair) => this.setSession(pair, null, null)),
        map((pair) => pair.accessToken),
        finalize(() => (this.inflightRefresh = null)),
        shareReplay(1),
      );

    return this.inflightRefresh;
  }

  /** Ends the session on the server (the refresh token is revoked), clears storage and redirects to login. */
  signOut(): void {
    const refreshToken = this.tokens()?.refreshToken;
    if (refreshToken) {
      this.http.post(`${this.base}/auth/logout`, { refreshToken }, { context: skipAuth() }).subscribe({ error: () => undefined });
    }
    this.clearSessionState();
    this.router.navigate(['/login']);
  }
}
