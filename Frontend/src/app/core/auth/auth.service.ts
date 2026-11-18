import { HttpClient, HttpHeaders } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { skipAuth } from '../http/http-context';
import { decodeClaims, permissionsFromClaims, rolesFromClaims, userIdFromClaims, userNameFromClaims } from './token';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Login either returns tokens, or asks for a second step (an MFA code) with a short-lived challenge token. */
export type LoginResult =
  | { mfaRequired: false; tokens: TokenPair }
  | { mfaRequired: true; mfaChallengeToken: string };

/** Holds the session: tokens in memory, the user's name and the permission codes read from the token. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  private readonly tokens = signal<TokenPair | null>(null);
  private readonly challenge = signal<string | null>(null);
  private inflightRefresh: Observable<string> | null = null;

  readonly isAuthenticated = computed(() => this.tokens() !== null);
  readonly mfaPending = computed(() => this.challenge() !== null);
  readonly userName = signal<string | null>(null);
  readonly permissions = signal<string[]>([]);
  /** The role codes of the signed-in user, read from the token. */
  readonly roles = signal<string[]>([]);
  /** The signed-in user's id, taken from the current access token. */
  readonly userId = computed(() => {
    const token = this.tokens()?.accessToken;
    return token ? userIdFromClaims(decodeClaims(token)) : null;
  });

  get accessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  login(userNameOrEmail: string, password: string): Observable<LoginResult> {
    return this.http
      .post<LoginResult>(`${this.base}/auth/login`, { userNameOrEmail, password }, { context: skipAuth() })
      .pipe(
        tap((result) => {
          if (result.mfaRequired) {
            this.challenge.set(result.mfaChallengeToken);
          } else {
            this.setSession(result.tokens, null, null);
          }
        }),
      );
  }

  /** Completes a login that asked for an MFA code. Recovery codes are accepted in the same field. */
  verifyMfa(code: string): Observable<void> {
    const token = this.challenge();
    if (!token) {
      return throwError(() => new Error('No MFA challenge is pending'));
    }
    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    return this.http.post<TokenPair>(`${this.base}/auth/mfa/verify-login`, { code }, { context: skipAuth(), headers }).pipe(
      tap((pair) => {
        this.challenge.set(null);
        this.setSession(pair, null, null);
      }),
      map(() => undefined),
    );
  }

  cancelMfa(): void {
    this.challenge.set(null);
  }

  /** Stores a session. Name and permissions come from the token when they are not given. */
  setSession(tokens: TokenPair, userName: string | null, permissions: string[] | null): void {
    const claims = decodeClaims(tokens.accessToken);
    this.tokens.set(tokens);
    this.userName.set(userName ?? userNameFromClaims(claims));
    this.permissions.set(permissions ?? permissionsFromClaims(claims));
    this.roles.set(rolesFromClaims(claims));
  }

  /** Gets a new access token. Concurrent callers share one refresh request, and the permissions follow the new token. */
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

  /** Ends the session on the server (the refresh token is revoked) and clears it here. */
  signOut(): void {
    const refreshToken = this.tokens()?.refreshToken;
    if (refreshToken) {
      this.http.post(`${this.base}/auth/logout`, { refreshToken }, { context: skipAuth() }).subscribe({ error: () => undefined });
    }
    this.tokens.set(null);
    this.challenge.set(null);
    this.userName.set(null);
    this.permissions.set([]);
    this.roles.set([]);
  }
}
