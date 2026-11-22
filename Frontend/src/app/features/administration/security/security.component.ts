import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { DateRange, DateRangePickerComponent, SearchableSelectComponent } from '../../../shared/forms';
import { LookupItem } from '../../../shared/forms/lookup.models';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AdministrationApi, AuditEntryDto, SessionDto } from '../administration.api';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ADMIN_AR_PAGE_STYLES } from '../../../shared/ui/admin-ar-page-styles';
import { arabicModuleLabel, arabicOperationLabel } from '../administration-labels';

const SECURITY_STYLES = `
.admin-page--security { display: grid; gap: 18px; }
.sec-hero { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:20px 22px; border:1px solid #eadfce; border-radius:16px; background:linear-gradient(115deg,#fff 0%,#fbf6ec 100%); }
.sec-hero__copy { display:flex; align-items:center; gap:14px; }
.sec-hero__icon { display:grid; place-items:center; width:52px; height:52px; flex:none; border-radius:15px; background:#8a6d3b; color:#fff; font-size:23px; box-shadow:0 8px 20px rgba(138,109,59,.2); }
.sec-hero__title { margin:0; font-size:22px; font-weight:800; color:#1c1917; }
.sec-hero__subtitle { margin:5px 0 0; max-width:760px; color:#6b6258; font-size:13px; line-height:1.75; }
.sec-hero__tag { display:inline-flex; align-items:center; gap:7px; border:1px solid #d7c5a5; background:#fff; color:#6f542a; border-radius:999px; padding:7px 11px; font-size:11px; font-weight:700; white-space:nowrap; }
.sec-tabs { display:flex; gap:8px; border-bottom:1px solid #e7e5e4; padding-bottom:10px; }
.sec-tab { display:inline-flex; align-items:center; gap:8px; border:1px solid transparent; border-radius:10px; background:#f5f5f4; color:#57534e; padding:10px 15px; font:inherit; font-size:13px; font-weight:700; cursor:pointer; transition:.15s ease; }
.sec-tab:hover { background:#eeeae4; }
.sec-tab[aria-selected="true"] { border-color:#c5a880; background:#8a6d3b; color:#fff; box-shadow:0 4px 12px rgba(138,109,59,.15); }
.sec-picker { display:grid; grid-template-columns:minmax(0,1fr) minmax(260px,.8fr); gap:18px; align-items:center; padding:18px; border:1px solid #e7e5e4; border-radius:16px; background:#fff; box-shadow:0 4px 16px rgba(28,25,23,.035); }
.sec-picker__heading { display:flex; align-items:flex-start; gap:12px; }
.sec-picker__icon { display:grid; place-items:center; width:42px; height:42px; flex:none; border-radius:12px; background:#f5efe4; color:#7b5d2d; font-size:18px; }
.sec-picker__heading h2 { margin:0; color:#1c1917; font-size:15px; font-weight:800; }
.sec-picker__heading p { margin:4px 0 0; color:#78716c; font-size:12px; line-height:1.65; }
.sec-user-select { min-width:0; }
.sec-selected-user { grid-column:1/-1; display:flex; align-items:center; gap:12px; padding:12px 14px; border-radius:12px; background:#fafaf9; border:1px solid #eeeae4; }
.sec-avatar { display:grid; place-items:center; width:40px; height:40px; flex:none; border-radius:50%; background:#8a6d3b; color:#fff; font-size:16px; font-weight:800; }
.sec-selected-user__details { display:grid; gap:3px; min-width:0; flex:1; }
.sec-selected-user__details strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#292524; font-size:13px; }
.sec-selected-user__details span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#78716c; font-size:11px; }
.sec-selected-user__count { display:grid; gap:2px; text-align:center; border-inline-start:1px solid #e7e5e4; padding-inline-start:14px; }
.sec-selected-user__count strong { color:#1c1917; font-size:19px; }
.sec-selected-user__count span { color:#78716c; font-size:10px; }
.sec-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
.sec-summary-card { display:flex; align-items:center; gap:12px; min-width:0; padding:14px 16px; border:1px solid #e7e5e4; border-radius:13px; background:#fff; }
.sec-summary-card__icon { display:grid; place-items:center; width:38px; height:38px; flex:none; border-radius:11px; background:#f5f5f4; color:#6f542a; font-size:16px; }
.sec-summary-card__value { color:#1c1917; font-size:20px; font-weight:800; line-height:1.1; }
.sec-summary-card__label { margin-top:4px; color:#78716c; font-size:11px; }
.sec-filter { display:grid; gap:14px; }
.sec-filter__header { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.sec-filter__header h2 { margin:0; font-size:15px; color:#1c1917; }
.sec-filter__header p { margin:3px 0 0; font-size:11px; color:#78716c; }
.sec-filter__grid { display:grid; grid-template-columns:1.2fr 1.2fr 1fr auto; align-items:end; gap:12px; }
.sec-filter__field { display:grid; gap:6px; color:#57534e; font-size:11px; font-weight:700; min-width:0; }
.sec-filter__field select { min-height:42px; padding:8px 10px; border:1px solid #d6d3d1; border-radius:9px; background:#fff; color:#292524; font:inherit; }
.sec-table { width:100%; border-collapse:collapse; font-size:12px; min-width:760px; }
.sec-table th { padding:12px 14px; text-align:start; font-size:10px; font-weight:800; letter-spacing:.04em; color:#78716c; background:#fafaf9; border-bottom:1px solid #e7e5e4; white-space:nowrap; }
.sec-table td { padding:12px 14px; border-bottom:1px solid #f5f5f4; vertical-align:middle; color:#57534e; }
.sec-table tbody tr:hover { background:#fcfbf9; }
.sec-primary { color:#1c1917 !important; font-weight:700; }
.sec-code { font-family:ui-monospace,monospace; font-size:11px; }
.sec-current { display:inline-flex; padding:4px 8px; border-radius:999px; background:#dcfce7; color:#166534; font-size:10px; font-weight:700; white-space:nowrap; }
.sec-module-badge { white-space:nowrap; }
.sec-subtext { display:block; margin-top:3px; color:#78716c; font-size:10px; font-weight:400; }
.sec-state { display:flex; align-items:center; justify-content:center; gap:10px; min-height:120px; padding:22px; text-align:center; color:#78716c; }
.sec-state__icon { display:grid; place-items:center; width:36px; height:36px; margin:0 auto 7px; border-radius:11px; background:#f5f5f4; color:#8a6d3b; font-size:17px; }
.sec-state--error { color:#991b1b; }
@media (max-width:850px) { .sec-picker { grid-template-columns:1fr; } .sec-filter__grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:560px) { .sec-hero { align-items:flex-start; padding:16px; } .sec-hero__tag { display:none; } .sec-hero__icon { width:44px; height:44px; } .sec-hero__title { font-size:19px; } .sec-tabs { display:grid; grid-template-columns:1fr 1fr; } .sec-tab { justify-content:center; padding:9px 6px; font-size:12px; } .sec-summary { grid-template-columns:1fr; } .sec-filter__grid { grid-template-columns:1fr; } .sec-selected-user { align-items:flex-start; } .sec-selected-user__count { padding-inline-start:9px; } }
`;

/** Live user sessions and actual audit records. Security events are never replaced with demo rows. */
@Component({
  selector: 'app-security',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, DateRangePickerComponent, SearchableSelectComponent, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, ADMIN_AR_PAGE_STYLES, SECURITY_STYLES],
  template: `
    <main class="admin-page admin-page--ar admin-page--security" lang="ar" dir="rtl">
      <header class="sec-hero">
        <div class="sec-hero__copy">
          <div class="sec-hero__icon" aria-hidden="true">♢</div>
          <div>
            <div class="pp-eyebrow">إدارة أمان الحسابات</div>
            <h1 class="sec-hero__title">الأمان ومراقبة الوصول</h1>
            <p class="sec-hero__subtitle">راجع الجلسات النشطة وسجل التدقيق الفعلي، وأنهِ الجلسات غير المعتادة عند الحاجة.</p>
          </div>
        </div>
        <span class="sec-hero__tag"><span aria-hidden="true">●</span> البيانات من سجلات النظام</span>
      </header>

      <div class="sec-tabs" role="tablist" aria-label="أقسام الأمان">
        <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'sessions'" (click)="setTab('sessions')"><span aria-hidden="true">◉</span> الجلسات النشطة</button>
        <button type="button" class="sec-tab" role="tab" [attr.aria-selected]="tab() === 'audit'" (click)="setTab('audit')"><span aria-hidden="true">▤</span> سجل التدقيق</button>
      </div>

      @if (tab() === 'sessions') {
        <section class="sec-picker">
          <div class="sec-picker__heading">
            <div class="sec-picker__icon" aria-hidden="true">⌕</div>
            <div>
              <h2>اختيار المستخدم</h2>
              <p>ابحث بالاسم أو رمز المستخدم لعرض أجهزته وجلساته الحالية. لا يتم عرض بيانات تجريبية.</p>
            </div>
          </div>
          <div class="sec-user-select">
            <app-searchable-select
              [formControl]="sessionUser"
              lookup="users"
              [label]="'المستخدم'"
              [hint]="'اكتب حرفين على الأقل للبحث عن مستخدم'"
              [placeholder]="'ابحث عن اسم المستخدم أو الرمز'"
              [minChars]="2"
              (picked)="sessionUserItem.set($event)"
            />
          </div>
          @if (sessionUserItem(); as user) {
            <div class="sec-selected-user">
              <div class="sec-avatar" aria-hidden="true">{{ sessionUserInitial() }}</div>
              <div class="sec-selected-user__details">
                <strong>{{ user.name }}</strong>
                <span><bdi dir="ltr">{{ user.code }}</bdi>{{ user.secondaryText ? ' · ' + user.secondaryText : '' }}</span>
              </div>
              @if (selectedSessionUserId()) {
                <div class="sec-selected-user__count"><strong>{{ sessionsLoading() ? '…' : sessions().length }}</strong><span>جلسة نشطة</span></div>
              }
            </div>
          }
        </section>

        @if (selectedSessionUserId()) {
          <section class="sec-summary" aria-label="ملخص الجلسات">
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">◉</span><div><div class="sec-summary-card__value">{{ sessionsLoading() ? '…' : sessions().length }}</div><div class="sec-summary-card__label">الجلسات النشطة المسجلة</div></div></div>
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">▣</span><div><div class="sec-summary-card__value">{{ sessionsLoading() ? '…' : deviceCount() }}</div><div class="sec-summary-card__label">الأجهزة المستخدمة</div></div></div>
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">✓</span><div><div class="sec-summary-card__value">{{ sessionsLoading() ? '…' : currentSessionCount() }}</div><div class="sec-summary-card__label">الجلسة الحالية</div></div></div>
          </section>
        }

        @if (!selectedSessionUserId()) {
          <div class="pp-panel sec-state"><div><div class="sec-state__icon" aria-hidden="true">⌕</div><strong>اختار مستخدمًا لعرض الجلسات</strong><div class="sec-subtext">ستظهر الجلسات المسجلة فعليًا لهذا المستخدم بعد اختياره.</div></div></div>
        } @else if (sessionsLoading()) {
          <div class="pp-panel sec-state" role="status"><div><div class="sec-state__icon" aria-hidden="true">◌</div>جارٍ تحميل الجلسات...</div></div>
        } @else if (sessionsError()) {
          <div class="pp-panel sec-state sec-state--error" role="alert"><div><div class="sec-state__icon" aria-hidden="true">!</div><strong>تعذر تحميل الجلسات</strong><div class="sec-subtext">تحقق من الاتصال وصلاحية عرض المستخدم، ثم أعد المحاولة.</div><button type="button" class="pp-btn" style="margin-top:10px" (click)="loadSessions(selectedSessionUserId()!)">إعادة المحاولة</button></div></div>
        } @else if (sessions().length === 0) {
          <div class="pp-panel sec-state"><div><div class="sec-state__icon" aria-hidden="true">✓</div><strong>لا توجد جلسات نشطة</strong><div class="sec-subtext">لا توجد جلسات مسجلة لهذا المستخدم حاليًا.</div></div></div>
        } @else {
          <div class="pp-panel" style="padding:0; overflow-x:auto">
            <table class="sec-table">
              <thead><tr><th scope="col">الجهاز</th><th scope="col">عنوان IP</th><th scope="col">آخر نشاط</th><th scope="col">انتهاء الجلسة</th><th scope="col"><span class="sr-only">الإجراءات</span></th></tr></thead>
              <tbody>
                @for (session of sessions(); track session.id) {
                  <tr>
                    <td class="sec-primary">{{ session.deviceName || 'جهاز غير معروف' }}<span class="sec-subtext">{{ session.userAgent || session.deviceId }}</span></td>
                    <td class="sec-code"><bdi dir="ltr">{{ session.ipAddress || '—' }}</bdi></td>
                    <td>{{ session.lastSeenAtUtc | date:'yyyy/MM/dd HH:mm' }}</td>
                    <td>{{ session.expiresAtUtc | date:'yyyy/MM/dd HH:mm' }}</td>
                    <td style="text-align:start">
                      @if (session.isCurrent) { <span class="sec-current">الجلسة الحالية</span> }
                      @else { <button *appHasPermission="'Administration.RevokeSession'" type="button" class="pp-btn pp-btn-danger" style="padding:6px 10px; font-size:11px" (click)="revoke(session.id)">إنهاء الجلسة</button> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else {
        <form class="pp-panel sec-filter" [formGroup]="filterForm" (ngSubmit)="applyAuditFilter()">
          <div class="sec-filter__header">
            <div><h2>تصفية سجل التدقيق</h2><p>عند ترك الفترة فارغة، يعرض النظام آخر 30 يومًا من السجلات الفعلية.</p></div>
          </div>
          <div class="sec-filter__grid">
            <div class="sec-filter__field">
              <app-date-range-picker formControlName="dateRange" [label]="'الفترة الزمنية'" />
            </div>
            <div class="sec-filter__field">
              <app-searchable-select formControlName="userId" lookup="users" [label]="'المستخدم (اختياري)'" [hint]="'ابحث بالاسم أو الرمز'" [placeholder]="'كل المستخدمين'" [minChars]="2" (picked)="auditUserItem.set($event)" />
              @if (auditUserItem(); as user) { <span class="sec-subtext">المستخدم المحدد: {{ user.name }}</span> }
            </div>
            <div class="sec-filter__field">
              <span>الوحدة</span>
              <select formControlName="module" aria-label="فلترة حسب الوحدة"><option value="">كل الوحدات</option>@for (module of auditModules(); track module) { <option [value]="module">{{ moduleName(module) }}</option> }</select>
            </div>
            <button type="submit" class="pp-btn pp-btn-primary" [disabled]="auditLoading()">{{ auditLoading() ? 'جارٍ التحميل...' : 'تطبيق الفلاتر' }}</button>
          </div>
        </form>

        @if (auditLoading()) {
          <div class="pp-panel sec-state" role="status"><div><div class="sec-state__icon" aria-hidden="true">◌</div>جارٍ تحميل سجل التدقيق...</div></div>
        } @else if (auditError()) {
          <div class="pp-panel sec-state sec-state--error" role="alert"><div><div class="sec-state__icon" aria-hidden="true">!</div><strong>تعذر تحميل سجل التدقيق</strong><div class="sec-subtext">تحقق من صلاحية عرض سجل التدقيق، ثم أعد المحاولة.</div><button type="button" class="pp-btn" style="margin-top:10px" (click)="applyAuditFilter()">إعادة المحاولة</button></div></div>
        } @else if (auditLoaded() && audit().length === 0) {
          <div class="pp-panel sec-state"><div><div class="sec-state__icon" aria-hidden="true">⌕</div><strong>لا توجد سجلات لهذه الفلاتر</strong><div class="sec-subtext">جرّب توسيع الفترة أو إزالة فلتر المستخدم والوحدة.</div></div></div>
        } @else if (audit().length > 0) {
          <section class="sec-summary" aria-label="ملخص سجل التدقيق">
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">▤</span><div><div class="sec-summary-card__value">{{ audit().length }}</div><div class="sec-summary-card__label">سجل محمّل ضمن النتائج</div></div></div>
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">♙</span><div><div class="sec-summary-card__value">{{ auditActorCount() }}</div><div class="sec-summary-card__label">مستخدمون ظاهرون في النتائج</div></div></div>
            <div class="sec-summary-card"><span class="sec-summary-card__icon" aria-hidden="true">▦</span><div><div class="sec-summary-card__value">{{ auditModules().length }}</div><div class="sec-summary-card__label">وحدات ضمن النتائج</div></div></div>
          </section>
          <div class="pp-panel" style="padding:0; overflow-x:auto">
            <table class="sec-table">
              <thead><tr><th scope="col">التاريخ والوقت</th><th scope="col">المستخدم</th><th scope="col">الوحدة</th><th scope="col">العملية</th><th scope="col">السجل</th><th scope="col">عنوان IP</th><th scope="col">سبب التغيير</th></tr></thead>
              <tbody>
                @for (entry of audit(); track entry.id) {
                  <tr>
                    <td style="white-space:nowrap">{{ (entry.occurredAtUtc || entry.timestampUtc) | date:'yyyy/MM/dd HH:mm' }}</td>
                    <td class="sec-primary">{{ actorLabel(entry) }}<span class="sec-subtext"><bdi dir="ltr">{{ entry.actorUserId || '—' }}</bdi></span></td>
                    <td><span class="pp-badge sec-module-badge">{{ moduleName(entry.module) }}</span></td>
                    <td>{{ operationName(entry.operation || entry.action) }}</td>
                    <td class="sec-code">{{ moduleName(entry.entityName) }}<span class="sec-subtext"><bdi dir="ltr">{{ entry.recordId || entry.entityId || '—' }}</bdi></span></td>
                    <td class="sec-code"><bdi dir="ltr">{{ entry.ipAddress || '—' }}</bdi></td>
                    <td>{{ entry.reason || '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </main>
  `,
})
export class SecurityComponent {
  private readonly api = inject(AdministrationApi);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly tab = signal<'sessions' | 'audit'>('sessions');
  readonly sessions = signal<SessionDto[]>([]);
  readonly audit = signal<AuditEntryDto[]>([]);
  readonly sessionUser = new FormControl<string | null>(null);
  readonly sessionUserItem = signal<LookupItem | null>(null);
  readonly auditUserItem = signal<LookupItem | null>(null);
  readonly selectedSessionUserId = signal<string | null>(null);
  readonly sessionsLoading = signal(false);
  readonly sessionsError = signal(false);
  readonly auditLoading = signal(false);
  readonly auditError = signal(false);
  readonly auditLoaded = signal(false);

  readonly filterForm = this.fb.group({
    dateRange: this.fb.control<DateRange | null>(null),
    userId: this.fb.control<string | null>(null),
    module: this.fb.control<string | null>(null),
  });

  readonly sessionUserInitial = computed(() => this.sessionUserItem()?.name?.trim().charAt(0) || 'م');
  readonly deviceCount = computed(() => new Set(this.sessions().map(session => session.deviceId)).size);
  readonly currentSessionCount = computed(() => this.sessions().filter(session => session.isCurrent).length);
  readonly auditModules = computed(() => [...new Set(this.audit().map(entry => entry.module).filter(Boolean))].sort());
  readonly auditActorCount = computed(() => new Set(this.audit().map(entry => entry.actorUserId).filter(Boolean)).size);

  constructor() {
    this.sessionUser.valueChanges.pipe(takeUntilDestroyed()).subscribe(userId => {
      this.selectedSessionUserId.set(userId);
      this.sessionsError.set(false);
      if (userId) this.loadSessions(userId);
      else this.sessions.set([]);
    });
  }

  protected setTab(tab: 'sessions' | 'audit'): void {
    this.tab.set(tab);
    if (tab === 'audit' && !this.auditLoaded() && !this.auditLoading()) this.applyAuditFilter();
  }

  protected moduleName(module: string | null | undefined): string { return arabicModuleLabel(module); }
  protected operationName(operation: string | null | undefined): string { return arabicOperationLabel(operation); }

  protected actorLabel(entry: AuditEntryDto): string {
    if (entry.userName?.trim()) return entry.userName;
    return entry.actorUserId ? 'مستخدم' : 'النظام';
  }

  loadSessions(userId: string): void {
    this.sessionsLoading.set(true);
    this.sessionsError.set(false);
    this.api.listSessions(userId).pipe(finalize(() => this.sessionsLoading.set(false))).subscribe({
      next: data => this.sessions.set(data),
      error: () => {
        this.sessions.set([]);
        this.sessionsError.set(true);
        this.toast.error('errors.loadSessionsFailed');
      },
    });
  }

  revoke(sessionId: string): void {
    const userId = this.selectedSessionUserId();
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
    const value = this.filterForm.value;
    const from = value.dateRange?.from ? new Date(value.dateRange.from).toISOString() : undefined;
    let to: string | undefined;
    if (value.dateRange?.to) {
      const toDate = new Date(value.dateRange.to);
      toDate.setUTCHours(23, 59, 59, 999);
      to = toDate.toISOString();
    }
    this.auditLoading.set(true);
    this.auditError.set(false);
    this.api.listAuditEntries({ from, to, userId: value.userId ?? undefined, module: value.module || undefined })
      .pipe(finalize(() => this.auditLoading.set(false)))
      .subscribe({
        next: data => {
          this.audit.set(data);
          this.auditLoaded.set(true);
        },
        error: () => {
          this.audit.set([]);
          this.auditError.set(true);
          this.auditLoaded.set(true);
          this.toast.error('errors.loadAuditFailed');
        },
      });
  }
}
