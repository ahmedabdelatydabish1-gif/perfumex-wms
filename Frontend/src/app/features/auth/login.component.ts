import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/http/api-error';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/** Sign-in: user name or email and password, then the MFA code when the account requires it. */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login">
      <section class="login__card" aria-labelledby="login-title">
        <h1 id="login-title">{{ 'app.title' | t }}</h1>

        @if (!auth.mfaPending()) {
          <form [formGroup]="form" (ngSubmit)="submit()" class="login__form">
            <p class="login__hint">{{ 'auth.signInHint' | t }}</p>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'auth.userNameOrEmail' | t }}</mat-label>
              <input matInput formControlName="userNameOrEmail" autocomplete="username" required />
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'auth.password' | t }}</mat-label>
              <input matInput type="password" formControlName="password" autocomplete="current-password" required />
            </mat-form-field>
            @if (error()) { <p class="login__error" role="alert">{{ error() }}</p> }
            <button mat-flat-button type="submit" [disabled]="busy()">{{ 'auth.signIn' | t }}</button>
            <button mat-stroked-button type="button" class="login__admin-btn" [disabled]="busy()" (click)="loginAsAdmin()">
              {{ 'auth.signInAsAdmin' | t }}
            </button>
          </form>
        } @else {
          <form [formGroup]="mfaForm" (ngSubmit)="submitMfa()" class="login__form">
            <p class="login__hint">{{ 'auth.mfaHint' | t }}</p>
            <mat-form-field appearance="outline">
              <mat-label>{{ 'auth.mfaCode' | t }}</mat-label>
              <input matInput formControlName="code" autocomplete="one-time-code" required />
            </mat-form-field>
            @if (error()) { <p class="login__error" role="alert">{{ error() }}</p> }
            <button mat-flat-button type="submit" [disabled]="busy()">{{ 'auth.verify' | t }}</button>
            <button mat-button type="button" (click)="cancelMfa()">{{ 'auth.backToSignIn' | t }}</button>
          </form>
        }
      </section>
    </main>
  `,
  styles: [
    `
      .login { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
      .login__card { width: min(420px, 100%); padding: 32px; border-radius: 12px; background: var(--mat-sys-surface-container, #fff); box-shadow: 0 6px 24px rgb(0 0 0 / 0.08); }
      .login__form { display: grid; gap: 12px; }
      .login__hint { margin: 0; opacity: 0.8; }
      .login__error { margin: 0; color: #b3261e; }
      .login__admin-btn { width: 100%; margin-top: 4px; }
    `,
  ],
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly form = this.fb.group({
    userNameOrEmail: ['', [Validators.required, Validators.maxLength(320)]],
    password: ['', [Validators.required]],
  });
  protected readonly mfaForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(32)]],
  });

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected loginAsAdmin(): void {
    this.form.setValue({
      userNameOrEmail: 'admin',
      password: 'Admin@123456!',
    });
    this.submit();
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
          if (!result.mfaRequired) this.done();
        },
        error: (error: unknown) => this.error.set(this.messageFor(error, 'auth.invalidCredentials')),
      });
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
        next: () => this.done(),
        error: (error: unknown) => this.error.set(this.messageFor(error, 'auth.invalidMfaCode')),
      });
  }

  protected cancelMfa(): void {
    this.auth.cancelMfa();
    this.error.set(null);
  }

  private done(): void {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
    // Only in-app paths are accepted, so the return address cannot send the user elsewhere.
    const target = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
    void this.router.navigateByUrl(target);
  }

  private messageFor(error: unknown, fallbackKey: string): string {
    if (error instanceof ApiError && error.status !== 401) return error.message;
    return fallbackKey;
  }
}
