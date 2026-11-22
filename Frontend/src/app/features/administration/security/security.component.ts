import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DateRange, DateRangePickerComponent, SearchableSelectComponent } from '../../../shared/forms';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, AuditEntryDto, SessionDto } from '../administration.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ADMIN_AR_PAGE_STYLES } from '../../../shared/ui/admin-ar-page-styles';
import { arabicModuleLabel, arabicOperationLabel } from '../administration-labels';

/** Active sessions for one user (with revoke), and the audit trail filtered by date range, user and module. */
@Component({
  selector: 'app-security',
  imports: [DatePipe, ReactiveFormsModule, DateRangePickerComponent, SearchableSelectComponent, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, ADMIN_AR_PAGE_STYLES],
  template: `
    <main class="admin-page admin-page--ar admin-page--security" lang="ar" dir="rtl">
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">إدارة أمان الحسابات</div>
        <h1 class="pp-title">الأمان</h1>
        <p class="pp-subtitle">تابع جلسات المستخدمين، وأنهِ الجلسات عند الحاجة، وراجع سجل العمليات المسجلة.</p>
      </div>
    </header>

    <div class="sec-tabs" role="tablist" aria-label="أقسام الأمان">
      <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'sessions'" (click)="tab.set('sessions')">الجلسات النشطة</button>
      <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'audit'" (click)="tab.set('audit')">سجل التدقيق</button>
    </div>

    @if (tab() === 'sessions') {
      <div class="pp-panel" style="margin-bottom: 20px;">
        <app-searchable-select [formControl]="sessionUser" lookup="users" [label]="'اختار المستخدم'" />
      </div>

      @if (!sessionUser.value) {
        <div class="pp-panel admin-empty"><span class="admin-empty__icon" aria-hidden="true">◉</span><strong>اختار مستخدمًا لعرض الجلسات</strong><span>بعد اختيار المستخدم، هتظهر هنا الجلسات النشطة المسجلة له.</span></div>
      } @else if (sessions().length === 0) {
        <div class="pp-panel admin-empty"><span class="admin-empty__icon" aria-hidden="true">✓</span><strong>مفيش جلسات نشطة</strong><span>لا توجد جلسات مسجلة للمستخدم المختار حاليًا.</span></div>
      } @else {
        <div class="pp-panel" style="padding: 0; overflow-x: auto;">
          <table class="sec-table">
            <thead>
              <tr>
                <th scope="col">الجهاز</th>
                <th scope="col">عنوان IP</th>
                <th scope="col">آخر نشاط</th>
                <th scope="col">تنتهي الجلسة</th>
                <th scope="col"><span class="sr-only">الإجراءات</span></th>
              </tr>
            </thead>
            <tbody>
              @for (s of sessions(); track s.id) {
                <tr>
                  <td class="sec-primary">{{ s.deviceName || 'جهاز غير معروف' }}</td>
                  <td class="sec-code"><bdi dir="ltr">{{ s.ipAddress || '—' }}</bdi></td>
                  <td>{{ s.lastSeenAtUtc | date:'yyyy/MM/dd HH:mm' }}</td>
                  <td>{{ s.expiresAtUtc | date:'yyyy/MM/dd HH:mm' }}</td>
                  <td style="text-align: start;">
                    @if (s.isCurrent) {
                      <span class="sec-current">الجلسة الحالية</span>
                    } @else {
                      <button
                        *appHasPermission="'Administration.RevokeSession'"
                        type="button"
                        class="pp-btn pp-btn-danger"
                        style="padding: 4px 10px; font-size: 11px;"
                        (click)="revoke(s.id)">
                        إنهاء الجلسة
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
      <form class="pp-panel sec-filter" [formGroup]="filterForm" (ngSubmit)="applyAuditFilter()">
        <app-date-range-picker formControlName="dateRange" [label]="'الفترة الزمنية'" />
        <app-searchable-select formControlName="userId" lookup="users" [label]="'اختار المستخدم'" />
        <div style="display: flex; align-items: flex-end;">
          <button type="submit" class="pp-btn pp-btn-primary" style="width: 100%;">تطبيق الفلاتر</button>
        </div>
      </form>

      @if (audit().length === 0) {
        <div class="pp-panel admin-empty"><span class="admin-empty__icon" aria-hidden="true">⌕</span><strong>مفيش نتائج في سجل التدقيق</strong><span>جرّب تغيير الفترة أو المستخدم المحدد.</span></div>
      } @else {
        <div class="pp-panel" style="padding: 0; overflow-x: auto;">
          <table class="sec-table">
            <thead>
              <tr>
                <th scope="col">التاريخ والوقت</th>
                <th scope="col">المستخدم</th>
                <th scope="col">الوحدة</th>
                <th scope="col">العملية</th>
                <th scope="col">نوع السجل</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of audit(); track entry.id) {
                <tr>
                  <td style="white-space: nowrap; font-size: 12px; color: #71685f;">{{ (entry.occurredAtUtc || entry.timestampUtc) | date:'yyyy/MM/dd HH:mm' }}</td>
                  <td class="sec-primary">{{ entry.userName || 'النظام' }} <bdi dir="ltr">{{ entry.userName ? '' : (entry.actorUserId || '') }}</bdi></td>
                  <td><span class="pp-badge sec-module-badge">{{ moduleName(entry.module) }}</span></td>
                  <td>{{ operationName(entry.operation || entry.action) }}</td>
                  <td style="font-family: ui-monospace, monospace; font-size: 12px;">{{ moduleName(entry.entityName) }} <bdi dir="ltr">#{{ entry.recordId || entry.entityId }}</bdi></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  
    </main>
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

  protected moduleName(module: string | null | undefined): string {
    return arabicModuleLabel(module);
  }

  protected operationName(operation: string | null | undefined): string {
    return arabicOperationLabel(operation);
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
