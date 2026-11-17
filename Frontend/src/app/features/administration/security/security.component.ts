import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { DateRange, DateRangePickerComponent, SearchableSelectComponent } from '../../../shared/forms';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, AuditEntryDto, PermissionDto, SessionDto } from '../administration.api';

/** Active sessions for one user (with revoke), and the audit trail filtered by date range, user and module. */
@Component({
  selector: 'app-security',
  imports: [DatePipe, ReactiveFormsModule, MatButtonModule, DateRangePickerComponent, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sec">
      <h1>{{ 'security.title' | t }}</h1>
      <div class="sec__tabs" role="tablist">
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'sessions'" (click)="tab.set('sessions')">{{ 'security.sessions' | t }}</button>
        <button type="button" role="tab" [attr.aria-selected]="tab() === 'audit'" (click)="tab.set('audit')">{{ 'security.audit' | t }}</button>
      </div>

      @if (tab() === 'sessions') {
        <app-searchable-select [formControl]="sessionUser" lookup="users" [label]="'security.user' | t" />
        @if (sessions().length === 0) {
          <p class="sec__hint">{{ 'security.noSessions' | t }}</p>
        } @else {
          <table class="sec__table">
            <thead>
              <tr>
                <th scope="col">{{ 'security.device' | t }}</th>
                <th scope="col">{{ 'security.ip' | t }}</th>
                <th scope="col">{{ 'security.lastSeen' | t }}</th>
                <th scope="col">{{ 'security.expires' | t }}</th>
                <th scope="col"><span class="visually-hidden">{{ 'org.actions' | t }}</span></th>
              </tr>
            </thead>
            <tbody>
              @for (session of sessions(); track session.id) {
                <tr>
                  <td>{{ session.deviceName ?? '—' }} @if (session.isCurrent) { <small>({{ 'security.current' | t }})</small> }</td>
                  <td>{{ session.ipAddress ?? '—' }}</td>
                  <td>{{ session.lastSeenAtUtc | date: 'short' }}</td>
                  <td>{{ session.expiresAtUtc | date: 'short' }}</td>
                  <td>
                    <button mat-button type="button" *hasPermission="'User.Edit'" (click)="revoke(session)">{{ 'security.revoke' | t }}</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      } @else {
        <form class="sec__filters" [formGroup]="auditForm">
          <app-date-range-picker formControlName="range" />
          <app-searchable-select formControlName="userId" lookup="users" [label]="'security.user' | t" />
          <label class="sec__field">
            <span>{{ 'security.module' | t }}</span>
            <select formControlName="module">
              <option value="">{{ 'security.allModules' | t }}</option>
              @for (module of modules(); track module) {
                <option [value]="module">{{ module }}</option>
              }
            </select>
          </label>
          <button mat-flat-button type="button" (click)="searchAudit()">{{ 'security.search' | t }}</button>
        </form>

        @if (auditRows().length === 0) {
          <p class="sec__hint">{{ 'security.noAudit' | t }}</p>
        } @else {
          <table class="sec__table">
            <thead>
              <tr>
                <th scope="col">{{ 'security.occurred' | t }}</th>
                <th scope="col">{{ 'security.actor' | t }}</th>
                <th scope="col">{{ 'security.module' | t }}</th>
                <th scope="col">{{ 'security.entity' | t }}</th>
                <th scope="col">{{ 'security.operation' | t }}</th>
                <th scope="col">{{ 'security.record' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (row of auditRows(); track row.id) {
                <tr>
                  <td>{{ row.occurredAtUtc | date: 'short' }}</td>
                  <td>{{ row.actorUserId ?? '—' }}</td>
                  <td>{{ row.module }}</td>
                  <td>{{ row.entityName ?? '—' }}</td>
                  <td>{{ row.operation }}</td>
                  <td>{{ row.recordId ?? '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      }
    </section>
  `,
  styles: [
    `
      .sec { display: grid; gap: 16px; }
      .sec__tabs { display: flex; gap: 8px; }
      .sec__tabs button { padding: 8px 14px; border-radius: 999px; border: 1px solid rgb(0 0 0 / 0.15); background: none; cursor: pointer; }
      .sec__tabs button[aria-selected='true'] { font-weight: 600; border-color: currentColor; }
      .sec__filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
      .sec__field { display: grid; gap: 4px; }
      .sec__table { width: 100%; border-collapse: collapse; }
      .sec__table th, .sec__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .sec__hint { opacity: 0.7; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    `,
  ],
})
export class SecurityComponent {
  private readonly api = inject(AdministrationApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly tab = signal<'sessions' | 'audit'>('sessions');
  protected readonly sessionUser = new FormControl<string | null>(null);
  protected readonly sessions = signal<SessionDto[]>([]);
  protected readonly modules = signal<string[]>([]);
  protected readonly auditRows = signal<AuditEntryDto[]>([]);

  protected readonly auditForm = this.fb.group({
    range: [{ from: null, to: null } as DateRange],
    userId: [null as string | null],
    module: [''],
  });

  constructor() {
    this.sessionUser.valueChanges.pipe(takeUntilDestroyed()).subscribe((userId) => this.loadSessions(userId));
    this.api.listPermissions().subscribe({
      next: (items: PermissionDto[]) => this.modules.set([...new Set(items.map((item) => item.module))]),
      error: () => this.toasts.error('form.loadFailed'),
    });
    this.searchAudit();
  }

  protected loadSessions(userId: string | null): void {
    if (!userId) {
      this.sessions.set([]);
      return;
    }
    this.api.listSessions(userId).subscribe({
      next: (items) => this.sessions.set(items),
      error: () => this.toasts.error('form.loadFailed'),
    });
  }

  protected revoke(session: SessionDto): void {
    const userId = this.sessionUser.value;
    if (!userId) return;
    this.api.revokeSession(userId, session.id).subscribe({
      next: () => {
        this.toasts.success('security.revoked');
        this.loadSessions(userId);
      },
      error: () => this.toasts.error('security.revokeFailed'),
    });
  }

  protected searchAudit(): void {
    const value = this.auditForm.getRawValue();
    this.api
      .queryAudit({
        userId: value.userId,
        module: value.module || null,
        fromUtc: value.range.from ? `${value.range.from}T00:00:00Z` : null,
        toUtc: value.range.to ? `${value.range.to}T23:59:59Z` : null,
      })
      .subscribe({
        next: (rows) => this.auditRows.set(rows),
        error: () => this.toasts.error('form.loadFailed'),
      });
  }
}
