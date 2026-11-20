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
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';

/** Active sessions for one user (with revoke), and the audit trail filtered by date range, user and module. */
@Component({
  selector: 'app-security',
  imports: [DatePipe, ReactiveFormsModule, MatButtonModule, DateRangePickerComponent, SearchableSelectComponent, HasPermissionDirective, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .sec-tabs { display: flex; gap: 8px; margin-bottom: 20px; border-bottom: 1px solid rgba(201, 169, 97, 0.22); padding-bottom: 10px; }
    .sec-tab {
      padding: 9px 18px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: #959ba2;
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 140ms ease;
    }
    .sec-tab[aria-selected="true"] {
      background: rgba(201, 169, 97, 0.16);
      border-color: rgba(201, 169, 97, 0.4);
      color: #dfc282;
    }
    .sec-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .sec-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; border-bottom: 1px solid rgba(201, 169, 97, 0.22); background: rgba(0, 0, 0, 0.2); }
    .sec-table td { padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); color: #f0ece1; }
    .sec-table tr:hover td { background: rgba(201, 169, 97, 0.04); }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Enterprise Administration</div>
        <h1 class="pp-title">{{ 'security.title' | t }}</h1>
        <p class="pp-sub">Real-time device sessions, credential revocations, and immutable security audit trail.</p>
      </div>
    </header>

    <div class="sec-tabs" role="tablist">
      <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'sessions'" (click)="tab.set('sessions')">{{ 'security.sessions' | t }}</button>
      <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'audit'" (click)="tab.set('audit')">{{ 'security.audit' | t }}</button>
    </div>

    @if (tab() === 'sessions') {
      <div class="pp-panel" style="margin-bottom: 20px;">
        <app-searchable-select [formControl]="sessionUser" lookup="users" [label]="'security.user' | t" />
      </div>

      @if (sessions().length === 0) {
        <div class="pp-panel" style="text-align: center; padding: 40px; color: #959ba2;">{{ 'security.noSessions' | t }}</div>
      } @else {
        <div class="pp-panel" style="padding: 0; overflow-x: auto;">
          <table class="sec-table">
            <thead>
              <tr>
                <th scope="col">{{ 'security.device' | t }}</th>
                <th scope="col">{{ 'security.ip' | t }}</th>
                <th scope="col">{{ 'security.lastSeen' | t }}</th>
                <th scope="col">{{ 'security.expires' | t }}</th>
                <th scope="col"><span class="sr-only">{{ 'common.actions' | t }}</span></th>
              </tr>
            </thead>
            <tbody>
              @for (s of sessions(); track s.id) {
                <tr>
                  <td style="font-weight: 600; color: #fff;">{{ s.deviceName || ('security.unknownDevice' | t) }}</td>
                  <td style="font-family: ui-monospace, monospace; color: #dfc282;">{{ s.ipAddress || '—' }}</td>
                  <td>{{ s.lastSeenAtUtc | date:'short' }}</td>
                  <td>{{ s.expiresAtUtc | date:'short' }}</td>
                  <td style="text-align: end;">
                    @if (s.isCurrent) {
                      <span class="pp-badge pp-badge-success">{{ 'security.current' | t }}</span>
                    } @else {
                      <button
                        *appHasPermission="'Administration.RevokeSession'"
                        type="button"
                        class="pp-btn pp-btn-danger"
                        style="padding: 4px 10px; font-size: 11px;"
                        (click)="revoke(s.id)">
                        {{ 'security.revoke' | t }}
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    } @else {
      <form class="pp-panel" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 20px;" [formGroup]="filterForm" (ngSubmit)="applyAuditFilter()">
        <app-date-range-picker formControlName="dateRange" [label]="'security.dateRange' | t" />
        <app-searchable-select formControlName="userId" lookup="users" [label]="'security.user' | t" />
        <div style="display: flex; align-items: flex-end;">
          <button type="submit" class="pp-btn pp-btn-primary" style="width: 100%;">{{ 'common.filter' | t }}</button>
        </div>
      </form>

      @if (audit().length === 0) {
        <div class="pp-panel" style="text-align: center; padding: 40px; color: #959ba2;">{{ 'security.noAudit' | t }}</div>
      } @else {
        <div class="pp-panel" style="padding: 0; overflow-x: auto;">
          <table class="sec-table">
            <thead>
              <tr>
                <th scope="col">{{ 'security.time' | t }}</th>
                <th scope="col">{{ 'security.actor' | t }}</th>
                <th scope="col">{{ 'security.module' | t }}</th>
                <th scope="col">{{ 'security.action' | t }}</th>
                <th scope="col">{{ 'security.entity' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of audit(); track entry.id) {
                <tr>
                  <td style="white-space: nowrap; font-size: 12px; color: #959ba2;">{{ (entry.occurredAtUtc || entry.timestampUtc) | date:'medium' }}</td>
                  <td style="font-weight: 600; color: #fff;">{{ entry.userName || entry.actorUserId || ('security.system' | t) }}</td>
                  <td><span class="pp-badge" style="background: rgba(201, 169, 97, 0.12); color: #dfc282;">{{ entry.module }}</span></td>
                  <td>{{ entry.operation || entry.action }}</td>
                  <td style="font-family: ui-monospace, monospace; font-size: 12px;">{{ entry.entityName }} #{{ entry.recordId || entry.entityId }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `
})
export class SecurityComponent {
  private readonly api = inject(AdministrationApi);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly tab = signal<'sessions' | 'audit'>('sessions');
  readonly sessions = signal<SessionDto[]>([]);
  readonly audit = signal<AuditEntryDto[]>([]);

  readonly sessionUser = new FormControl<string | null>(null);
  readonly filterForm = this.fb.group({
    dateRange: this.fb.control<DateRange | null>(null),
    userId: this.fb.control<string | null>(null),
    module: this.fb.control<string | null>(null),
  });

  constructor() {
    this.sessionUser.valueChanges.pipe(takeUntilDestroyed()).subscribe((userId) => {
      if (userId) {
        this.loadSessions(userId);
      } else {
        this.sessions.set([]);
      }
    });
  }

  loadSessions(userId: string): void {
    this.api.listSessions(userId).subscribe({
      next: (data) => this.sessions.set(data),
      error: () => this.toast.error('errors.loadSessionsFailed'),
    });
  }

  revoke(sessionId: string): void {
    const userId = this.sessionUser.value;
    if (!userId) return;
    this.api.revokeSession(userId, sessionId).subscribe({
      next: () => {
        this.toast.success('security.sessionRevoked');
        this.loadSessions(userId);
      },
      error: () => this.toast.error('errors.revokeFailed'),
    });
  }

  applyAuditFilter(): void {
    const v = this.filterForm.value;
    const from = v.dateRange?.from ? new Date(v.dateRange.from).toISOString() : undefined;
    let to: string | undefined = undefined;
    if (v.dateRange?.to) {
      const toDate = new Date(v.dateRange.to);
      toDate.setUTCHours(23, 59, 59, 999);
      to = toDate.toISOString();
    }
    this.api.listAuditEntries({ from, to, userId: v.userId ?? undefined, module: v.module ?? undefined }).subscribe({
      next: (data: AuditEntryDto[]) => this.audit.set(data),
      error: () => this.toast.error('errors.loadAuditFailed'),
    });
  }
}
