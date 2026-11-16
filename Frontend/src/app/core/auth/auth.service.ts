import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { finalize, map, Observable, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { skipAuth } from '../http/http-context';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Holds the session. The login API does not exist yet, so the permissions below are a
 * development stand-in until the API returns them with the token.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokens = signal<TokenPair | null>(null);
  private inflightRefresh: Observable<string> | null = null;

  readonly isAuthenticated = computed(() => this.tokens() !== null);
  readonly userName = signal<string | null>(null);
  readonly permissions = signal<string[]>(['inventory.read']);

  get accessToken(): string | null {
    return this.tokens()?.accessToken ?? null;
  }

  setSession(tokens: TokenPair, userName: string | null, permissions: string[]): void {
    this.tokens.set(tokens);
    this.userName.set(userName);
    this.permissions.set(permissions);
  }

  signOut(): void {
    this.tokens.set(null);
    this.userName.set(null);
    this.permissions.set([]);
  }

  /** Gets a new access token. Concurrent callers share one refresh request. */
  refresh(): Observable<string> {
    const refreshToken = this.tokens()?.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }

    this.inflightRefresh ??= this.http
      .post<TokenPair>(`${environment.apiBaseUrl}/auth/refresh`, { refreshToken }, { context: skipAuth() })
      .pipe(
        tap((pair) => this.tokens.set(pair)),
        map((pair) => pair.accessToken),
        finalize(() => (this.inflightRefresh = null)),
        shareReplay(1),
      );

    return this.inflightRefresh;
  }
}
