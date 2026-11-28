import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/http/api-error';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/**
 * Sign-in: user name or email and password, then the MFA code when the account requires it, then a new password when
 * the account must change it first (the seeded admin's first sign-in, tasks20 T012).
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDividerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login-page">
      <div class="login-lang-switch">
        <button mat-button class="lang-toggle-btn" (click)="toggleLanguage()">
          <mat-icon>translate</mat-icon>
          <span>{{ language.lang() === 'ar' ? 'English' : 'العربية' }}</span>
        </button>
      </div>

      <section class="login-card" aria-labelledby="login-title">
        <div class="brand-header">
          <div class="brand-logo-circle">
            <mat-icon class="brand-icon">spa</mat-icon>
          </div>
          <h1 id="login-title" class="brand-name">PERFUMEX</h1>
          <p class="brand-caption">Warehouse Management System • Luxury Fragrance Ops</p>
        </div>

        @if (auth.passwordChangePending()) {
          <form [formGroup]="passwordForm" (ngSubmit)="submitNewPassword()" class="login-form">
            <p class="login-hint">{{ 'auth.passwordChangeHint' | t }}</p>
            <p class="password-rules">{{ 'auth.passwordRules' | t }}</p>

            <mat-form-field appearance="outline" class="w-full">
              <mat-label>{{ 'auth.newPassword' | t }}</mat-label>
              <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="newPassword" autocomplete="new-password" required />
              <mat-icon matPrefix class="form-icon">lock_reset</mat-icon>
              <button mat-icon-button matSuffix type="button" (click)="hidePassword.set(!hidePassword())" [attr.aria-label]="'Toggle password'">
                <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
            </mat-form-field>

            <mat-form-field appearance="outline" class="w-full">
              <mat-label>{{ 'auth.confirmPassword' | t }}</mat-label>
              <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="confirmPassword" autocomplete="new-password" required />
              <mat-icon matPrefix class="form-icon">lock</mat-icon>
            </mat-form-field>

            @if (error(); as err) {
              <div class="error-banner" role="alert">
                <mat-icon class="error-icon">error_outline</mat-icon>
                <span>{{ err | t }}</span>
              </div>
            }

            <button mat-flat-button color="primary" type="submit" class="submit-btn" [disabled]="busy()">
              {{ 'auth.setPassword' | t }}
            </button>
            <button mat-button type="button" class="back-btn" (click)="cancelPasswordChange()">
              {{ 'auth.backToSignIn' | t }}
            </button>
          </form>
        } @else if (!auth.mfaPending()) {
          <form [formGroup]="form" (ngSubmit)="submit()" class="login-form">
            <p class="login-hint">{{ 'auth.signInHint' | t }}</p>
            
            <mat-form-field appearance="outline" class="w-full">
              <mat-label>{{ 'auth.userNameOrEmail' | t }}</mat-label>
              <input matInput formControlName="userNameOrEmail" autocomplete="username" required />
              <mat-icon matPrefix class="form-icon">person</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline" class="w-full">
              <mat-label>{{ 'auth.password' | t }}</mat-label>
              <input matInput [type]="hidePassword() ? 'password' : 'text'" formControlName="password" autocomplete="current-password" required />
              <mat-icon matPrefix class="form-icon">lock</mat-icon>
              <button mat-icon-button matSuffix type="button" (click)="hidePassword.set(!hidePassword())" [attr.aria-label]="'Toggle password'">
                <mat-icon>{{ hidePassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
              </button>
            </mat-form-field>

            @if (error(); as err) { 
              <div class="error-banner" role="alert">
                <mat-icon class="error-icon">error_outline</mat-icon>
                <span>{{ err | t }}</span>
              </div> 
            }

            <button mat-flat-button color="primary" type="submit" class="submit-btn" [disabled]="busy()">
              @if (busy()) {
                <span>...</span>
              } @else {
                <span>{{ 'auth.signIn' | t }}</span>
              }
            </button>
          </form>
        } @else {
          <form [formGroup]="mfaForm" (ngSubmit)="submitMfa()" class="login-form">
            <p class="login-hint">{{ 'auth.mfaHint' | t }}</p>
            <mat-form-field appearance="outline" class="w-full">
              <mat-label>{{ 'auth.mfaCode' | t }}</mat-label>
              <input matInput formControlName="code" autocomplete="one-time-code" required />
              <mat-icon matPrefix class="form-icon">security</mat-icon>
            </mat-form-field>
            @if (error(); as err) { 
              <div class="error-banner" role="alert">
                <mat-icon class="error-icon">error_outline</mat-icon>
                <span>{{ err | t }}</span>
              </div> 
            }
            <button mat-flat-button color="primary" type="submit" class="submit-btn" [disabled]="busy()">
              {{ 'auth.verify' | t }}
            </button>
            <button mat-button type="button" class="back-btn" (click)="cancelMfa()">
              {{ 'auth.backToSignIn' | t }}
            </button>
          </form>
        }
      </section>
    </main>
  `,
  styles: [
    `
      .login-page {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: var(--color-background);
        position: relative;
      }

      .login-lang-switch {
        position: absolute;
        top: 20px;
        inset-inline-end: 20px;
      }

      .lang-toggle-btn {
        color: #334155;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 8px;
        display: flex;
        align-items: center;
        gap: 6px;
        &:hover {
          background: var(--color-border-subtle);
        }
      }

      .login-card {
        width: min(440px, 100%);
        padding: 36px 32px;
        border-radius: 16px;
        background: var(--color-surface);
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
        border: 1px solid var(--color-border);
      }

      .brand-header {
        text-align: center;
        margin-bottom: 24px;
      }

      .brand-logo-circle {
        width: 56px;
        height: 56px;
        margin: 0 auto 12px;
        border-radius: 14px;
        background: linear-gradient(135deg, #d4af37 0%, var(--color-accent) 50%, #957134 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(197, 160, 89, 0.45);
      }

      .brand-icon {
        font-size: 32px;
        width: 32px;
        height: 32px;
        color: var(--color-surface);
      }

      .brand-name {
        font-size: 1.6rem;
        font-weight: 800;
        letter-spacing: 0.12em;
        color: var(--color-brand);
        margin: 0 0 4px;
      }

      .brand-caption {
        font-size: 0.75rem;
        color: var(--color-muted);
        margin: 0;
        font-weight: 500;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .login-hint {
        font-size: 0.85rem;
        color: #475569;
        margin: 0 0 6px;
        text-align: center;
      }

      .form-icon {
        color: #94a3b8;
        margin-inline-end: 8px;
      }

      .submit-btn {
        height: 44px;
        font-weight: 600;
        font-size: 0.95rem;
        border-radius: 8px;
        background: var(--color-brand) !important;
        color: var(--color-surface) !important;
        &:hover {
          background: #1e293b !important;
        }
      }

      .divider-section {
        display: flex;
        align-items: center;
        text-align: center;
        margin: 6px 0;
        &::before, &::after {
          content: '';
          flex: 1;
          border-bottom: 1px solid var(--color-border);
        }
      }

      .divider-label {
        padding: 0 10px;
        font-size: 0.72rem;
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 0.08em;
      }

      .admin-quick-btn {
        height: 42px;
        border-radius: 8px;
        border-color: var(--color-accent) !important;
        color: #957134 !important;
        background: #fbf8f2;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        &:hover {
          background: #f6f0e2 !important;
        }
      }

      .admin-badge-icon {
        color: var(--color-accent);
      }

      .error-banner {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 8px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
        font-size: 0.85rem;
      }

      .error-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
        flex-shrink: 0;
      }

      .password-rules {
        font-size: 0.8rem;
        line-height: 1.5;
        color: #475569;
        margin: -6px 0 4px;
        padding: 8px 12px;
        border-radius: 8px;
        background: var(--color-border-subtle);
      }

      .back-btn {
        margin-top: 4px;
      }
    `,
  ],
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly hidePassword = signal(true);
  protected readonly form = this.fb.group({
    userNameOrEmail: ['', [Validators.required, Validators.maxLength(320)]],
    password: ['', [Validators.required]],
  });
  protected readonly mfaForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(32)]],
  });
  /** The rules themselves are checked by the API (the same policy as every password); 12 is only the early length check. */
  protected readonly passwordForm = this.fb.group({
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(256)]],
    confirmPassword: ['', [Validators.required]],
  });

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected toggleLanguage(): void {
    const next = this.language.lang() === 'ar' ? 'en' : 'ar';
    this.language.set(next);
    // A message the server wrote is in the old language; clear it rather than show it in the wrong one.
    this.error.set(null);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { userNameOrEmail, password } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .login(userNameOrEmail, password)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (result) => {
          if (!result.mfaRequired && !result.passwordChangeRequired) this.done();
        },
        error: (error: unknown) => this.error.set(this.messageFor(error, 'auth.invalidCredentials')),
      });
  }

  protected submitNewPassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const { newPassword, confirmPassword } = this.passwordForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.error.set('auth.passwordsDoNotMatch');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .setRequiredPassword(newPassword)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.passwordForm.reset();
          this.done();
        },
        error: (error: unknown) => {
          if (error instanceof ApiError && error.status === 401) {
            // The 10-minute password-change token has expired: start again from the password.
            this.auth.cancelPasswordChange();
            this.error.set('auth.passwordChangeExpired');
            return;
          }
          const field = error instanceof ApiError ? error.errors[0] : undefined;
          this.error.set(field ? [field.message, field.hint].filter(Boolean).join(' ') : this.messageFor(error, 'auth.invalidCredentials'));
        },
      });
  }

  protected cancelPasswordChange(): void {
    this.auth.cancelPasswordChange();
    this.passwordForm.reset();
    this.error.set(null);
  }

  protected submitMfa(): void {
    if (this.mfaForm.invalid) {
      this.mfaForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .verifyMfa(this.mfaForm.getRawValue().code.trim())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (sessionStarted) => {
          if (sessionStarted) this.done();
        },
        error: (error: unknown) => this.error.set(this.messageFor(error, 'auth.invalidMfaCode')),
      });
  }

  protected cancelMfa(): void {
    this.auth.cancelMfa();
    this.error.set(null);
  }

  private done(): void {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
    const target = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
    void this.router.navigateByUrl(target);
  }

  private messageFor(error: unknown, fallbackKey: string): string {
    if (error instanceof ApiError && error.status !== 401) return error.message;
    return fallbackKey;
  }
}
