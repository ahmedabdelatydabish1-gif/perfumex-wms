import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function tokenWith(claims: Record<string, unknown>): string {
  const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
}

/** tasks20 T012: a user who must change the password gets a password-change token at login, not a session. */
describe('AuthService required password change', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const session = { accessToken: tokenWith({ sub: 'u1', unique_name: 'admin', exp: Math.floor(Date.now() / 1000) + 900 }), refreshToken: 'r1' };

  beforeEach(() => {
    try {
      localStorage.removeItem('perfumex.auth.tokens');
    } catch {}
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('holds the password-change token and starts no session when login asks for a new password', () => {
    auth.login('admin', 'Initial-Pass-2026!').subscribe();
    http.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({ mfaRequired: false, passwordChangeRequired: true, passwordChangeToken: 'pwd-token' });

    expect(auth.passwordChangePending()).toBeTrue();
    expect(auth.isAuthenticated()).toBeFalse();
    expect(auth.accessToken).toBeNull();
  });

  it('sends the new password with the password-change token, then starts the session', () => {
    auth.login('admin', 'Initial-Pass-2026!').subscribe();
    http.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({ mfaRequired: false, passwordChangeRequired: true, passwordChangeToken: 'pwd-token' });

    let done = false;
    auth.setRequiredPassword('Chosen-New-Pass-2026!').subscribe(() => (done = true));
    const req = http.expectOne(`${environment.apiBaseUrl}/auth/password/required-change`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer pwd-token');
    expect(req.request.body).toEqual({ newPassword: 'Chosen-New-Pass-2026!' });
    req.flush(session);

    expect(done).toBeTrue();
    expect(auth.passwordChangePending()).toBeFalse();
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('asks for the new password after a correct MFA code when the password must change', () => {
    auth.login('admin', 'Initial-Pass-2026!').subscribe();
    http.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({ mfaRequired: true, mfaChallengeToken: 'mfa-token' });

    let started: boolean | undefined;
    auth.verifyMfa('123456').subscribe((value) => (started = value));
    http.expectOne(`${environment.apiBaseUrl}/auth/mfa/verify-login`).flush({ passwordChangeRequired: true, passwordChangeToken: 'pwd-token' });

    expect(started).toBeFalse();
    expect(auth.mfaPending()).toBeFalse();
    expect(auth.passwordChangePending()).toBeTrue();
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('still signs in directly when no step is needed', () => {
    auth.login('picker', 'Some-Pass-2026!').subscribe();
    http.expectOne(`${environment.apiBaseUrl}/auth/login`).flush({ mfaRequired: false, tokens: session });

    expect(auth.passwordChangePending()).toBeFalse();
    expect(auth.isAuthenticated()).toBeTrue();
  });
});
