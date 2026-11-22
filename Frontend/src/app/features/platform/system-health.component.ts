import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs';
import { BackupOverviewDto, ComponentHealthDto, PlatformService, SystemHealthOverviewDto } from './platform.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-system-health',
  standalone: true,
  imports: [CommonModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display:block; }
    .health-page { display:grid; gap:20px; direction:rtl; }
    .health-hero { display:flex; justify-content:space-between; align-items:center; gap:18px; padding:clamp(22px,4vw,32px); border:1px solid rgba(201,169,97,.26); border-radius:20px; background:radial-gradient(circle at 8% 0%,rgba(201,169,97,.12),transparent 38%),linear-gradient(135deg,#151c24,#10151b); }
    .health-eyebrow { color:#dfc282; font-size:12px; font-weight:800; letter-spacing:.08em; }
    .health-title { margin:8px 0; color:#f5f1e7; font-size:clamp(24px,3vw,34px); font-weight:800; }
    .health-subtitle { margin:0; color:#aeb4ba; font-size:14px; line-height:1.8; }
    .health-refresh { min-height:42px; padding:0 15px; border:1px solid rgba(201,169,97,.34); border-radius:11px; color:#f2e6c9; background:rgba(201,169,97,.1); font-weight:700; cursor:pointer; }
    .health-refresh:disabled { opacity:.6; cursor:wait; }
    .health-summary,.backup-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
    .health-stat,.backup-stat { min-width:0; padding:16px 18px; border:1px solid rgba(201,169,97,.16); border-radius:15px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .health-stat-label,.backup-stat span { display:block; color:#9ca4aa; font-size:11px; }
    .health-stat-value,.backup-stat strong { display:block; margin-top:8px; color:#eee9dd; font-size:19px; font-weight:800; overflow-wrap:anywhere; }
    .backup-stat strong { font-size:16px; }
    .health-status { display:inline-flex; align-items:center; gap:7px; padding:6px 10px; border:1px solid transparent; border-radius:999px; font-size:11px; font-weight:800; }
    .health-status::before { content:''; width:7px; height:7px; border-radius:50%; background:currentColor; }
    .health-status--healthy,.backup-label--healthy { color:#9bd2af; border-color:rgba(77,170,112,.25); background:rgba(56,142,91,.1); }
    .health-status--degraded,.backup-label--degraded { color:#e5c779; border-color:rgba(201,169,97,.27); background:rgba(201,169,97,.09); }
    .health-status--unhealthy,.backup-label--unhealthy { color:#f0aaa0; border-color:rgba(196,87,76,.26); background:rgba(174,63,53,.1); }
    .health-status--unknown { color:#aab1b7; border-color:rgba(148,157,165,.2); background:rgba(148,157,165,.07); }
    .health-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
    .health-card { display:flex; justify-content:space-between; align-items:flex-start; gap:18px; padding:18px; border:1px solid rgba(201,169,97,.17); border-radius:16px; background:linear-gradient(150deg,rgba(22,29,37,.98),rgba(15,20,27,.98)); }
    .health-card h2 { margin:0; color:#f0ece1; font-size:15px; }
    .health-card p { margin:7px 0 0; color:#9ba3aa; font-size:12px; line-height:1.7; }
    .health-card-side { display:grid; justify-items:end; gap:8px; flex:0 0 auto; }
    .health-latency { color:#d7c28d; font:12px ui-monospace,monospace; direction:ltr; }
    .health-state { padding:28px 20px; text-align:center; color:#aeb4ba; line-height:1.8; }
    .health-state--error { color:#efaaa1; }
    .health-footnote,.backup-note { color:#8e969d; font-size:11px; line-height:1.7; }
    .backup-section { display:grid; gap:13px; }
    .backup-heading h2 { margin:0; color:#eee9dd; font-size:17px; }
    .backup-heading p { margin:5px 0 0; color:#9ba3aa; font-size:11px; line-height:1.6; }
    .backup-content { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:13px; }
    .backup-panel { min-width:0; padding:17px; border:1px solid rgba(201,169,97,.16); border-radius:15px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .backup-panel h3 { margin:0 0 12px; color:#dfc282; font-size:13px; }
    .backup-list { display:grid; gap:8px; }
    .backup-row { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; padding:10px 11px; border:1px solid rgba(255,255,255,.055); border-radius:10px; color:#c4c7c8; background:rgba(255,255,255,.02); font-size:11px; }
    .backup-row strong { display:block; color:#f0ece1; font-size:12px; }
    .backup-row small { display:block; margin-top:4px; color:#929aa2; line-height:1.6; }
    .backup-label { padding:5px 9px; border:1px solid rgba(148,157,165,.2); border-radius:999px; color:#aeb4ba; font-size:10px; white-space:nowrap; }
    @media(max-width:760px) { .health-grid,.backup-content { grid-template-columns:1fr; } .health-summary,.backup-summary { grid-template-columns:1fr; } .health-hero { align-items:flex-start; flex-direction:column; } }
    @media(max-width:440px) { .health-card,.backup-row { flex-direction:column; } .health-card-side { justify-items:start; } }
  `],
  template: `
    <main class="health-page" dir="rtl" lang="ar">
      <header class="health-hero">
        <div><div class="health-eyebrow">مراقبة المنصة</div><h1 class="health-title">حالة النظام والنسخ الاحتياطي</h1><p class="health-subtitle">فحص مباشر لاتصال قاعدة البيانات، مع عرض سياسات وسجلات النسخ المحفوظة فعليًا.</p></div>
        <button class="health-refresh" type="button" (click)="loadHealth()" [disabled]="loading() || backupLoading()">{{ loading() || backupLoading() ? 'جارٍ الفحص…' : 'فحص الآن' }}</button>
      </header>

      @if (loading() && !health()) {
        <section class="pp-panel health-state" role="status">جارٍ جلب حالة النظام…</section>
      } @else if (loadError()) {
        <section class="pp-panel health-state health-state--error" role="alert">تعذر جلب حالة النظام. لا توجد بيانات بديلة معروضة؛ تحقق من الاتصال ثم أعد الفحص.</section>
      } @else if (!health()) {
        <section class="pp-panel health-state">لا تتوفر بيانات حالة من الخادم حاليًا.</section>
      } @else {
        <section class="health-summary" aria-label="ملخص الحالة">
          <div class="health-stat"><span class="health-stat-label">الحالة العامة</span><span class="health-stat-value"><span class="health-status" [class.health-status--healthy]="statusKey(health()!.status) === 'healthy'" [class.health-status--degraded]="statusKey(health()!.status) === 'degraded'" [class.health-status--unhealthy]="statusKey(health()!.status) === 'unhealthy'" [class.health-status--unknown]="statusKey(health()!.status) === 'unknown'">{{ statusLabel(health()!.status) }}</span></span></div>
          <div class="health-stat"><span class="health-stat-label">فحوص مباشرة ناجحة</span><span class="health-stat-value">{{ healthyCount() }} / {{ measuredCount() }}</span></div>
          <div class="health-stat"><span class="health-stat-label">آخر فحص من الخادم</span><span class="health-stat-value">{{ health()!.checkedAt | date:'short' }}</span></div>
        </section>
        <section class="health-grid" aria-label="تفاصيل المكونات">
          @for (component of health()!.components; track component.component) {
            <article class="health-card">
              <div><h2>{{ componentLabel(component.component) }}</h2><p>{{ componentDetails(component) }}</p></div>
              <div class="health-card-side">
                <span class="health-status" [class.health-status--healthy]="componentStatusKey(component) === 'healthy'" [class.health-status--degraded]="componentStatusKey(component) === 'degraded'" [class.health-status--unhealthy]="componentStatusKey(component) === 'unhealthy'" [class.health-status--unknown]="componentStatusKey(component) === 'unknown'">{{ componentStatusLabel(component) }}</span>
                <span class="health-latency">{{ component.latencyMs }} ms</span>
              </div>
            </article>
          } @empty { <div class="pp-panel health-state">لم يرسل الخادم تفاصيل للمكونات.</div> }
        </section>
        <p class="health-footnote">يُعرض اتصال قاعدة البيانات فقط كفحص مباشر؛ لم تُعد بقية الخدمات سليمة بالافتراض.</p>
      }

      <section class="backup-section" aria-label="حالة النسخ الاحتياطي">
        <div class="backup-heading"><h2>النسخ الاحتياطي</h2><p>المعلومات مأخوذة من سياسات وسجلات النظام، دون افتراض نجاح عملية غير مسجلة.</p></div>
        @if (backupLoading() && !backups()) {
          <div class="pp-panel health-state" role="status">جارٍ تحميل بيانات النسخ الاحتياطي…</div>
        } @else if (backupError()) {
          <div class="pp-panel health-state health-state--error" role="alert">تعذر تحميل سياسات وسجلات النسخ الاحتياطي من الخادم.</div>
        } @else if (!backups()) {
          <div class="pp-panel health-state">لا تتوفر بيانات النسخ الاحتياطي حاليًا.</div>
        } @else {
          <div class="backup-summary">
            <div class="backup-stat"><span>السياسات المحفوظة</span><strong>{{ backups()!.policyCount }}</strong></div>
            <div class="backup-stat"><span>عمليات ناجحة ضمن آخر 10 سجلات</span><strong>{{ backups()!.recentSuccessfulExecutions }}</strong></div>
            <div class="backup-stat"><span>آخر عملية</span><strong>{{ backups()!.latestExecution ? (backups()!.latestExecution!.startedAt | date:'short') : 'لا توجد سجلات' }}</strong></div>
          </div>
          <div class="backup-content">
            <article class="backup-panel"><h3>سياسات النسخ</h3>
              @if (backups()!.policies.length) {
                <div class="backup-list">
                  @for (policy of backups()!.policies; track policy.id) {
                    <div class="backup-row"><div><strong>{{ backupTypeLabel(policy.backupType) }}</strong><small>{{ frequencyLabel(policy.frequency) }} · الاحتفاظ {{ policy.retentionDays }} يومًا · {{ policy.isEncrypted ? 'مشفّر' : 'غير مشفّر' }}</small></div><span class="backup-label" [class.backup-label--healthy]="policy.hasDestination" [class.backup-label--degraded]="!policy.hasDestination">{{ policy.hasDestination ? 'وجهة مهيأة' : 'بلا وجهة' }}</span></div>
                  }
                </div>
              } @else { <div class="health-state">لا توجد سياسة نسخ محفوظة.</div> }
            </article>
            <article class="backup-panel"><h3>أحدث عمليات التنفيذ</h3>
              @if (backups()!.recentExecutions.length) {
                <div class="backup-list">
                  @for (execution of backups()!.recentExecutions; track execution.id) {
                    <div class="backup-row"><div><strong>{{ backupTypeLabel(execution.backupType) }}</strong><small>بدأت: {{ execution.startedAt | date:'short' }} · الحجم: {{ formatBytes(execution.sizeBytes) }} · التحقق: {{ verificationLabel(execution.verificationResult) }}</small>@if (execution.completedAt) { <small>اكتملت: {{ execution.completedAt | date:'short' }}</small> }</div><span class="backup-label" [class.backup-label--healthy]="backupStatusKey(execution.status) === 'healthy'" [class.backup-label--unhealthy]="backupStatusKey(execution.status) === 'unhealthy'" [class.backup-label--degraded]="backupStatusKey(execution.status) === 'degraded'">{{ backupStatusLabel(execution.status) }}</span></div>
                  }
                </div>
              } @else { <div class="health-state">لا توجد سجلات تنفيذ؛ لا يمكن تأكيد وجود نسخة احتياطية حتى الآن.</div> }
            </article>
          </div>
          <p class="backup-note">تعرض هذه الصفحة الحالة المسجلة فقط؛ لا تنشئ نسخة احتياطية أو تستعيدها. لا تظهر مسارات التخزين الحساسة.</p>
        }
      </section>
    </main>
  `
})
export class SystemHealthComponent implements OnInit {
  private readonly platform = inject(PlatformService);
  readonly health = signal<SystemHealthOverviewDto | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly backups = signal<BackupOverviewDto | null>(null);
  readonly backupLoading = signal(true);
  readonly backupError = signal(false);
  readonly measuredComponents = computed(() => this.health()?.components.filter(item => this.isMeasured(item)) ?? []);
  readonly measuredCount = computed(() => this.measuredComponents().length);
  readonly healthyCount = computed(() => this.measuredComponents().filter(item => this.statusKey(item.status) === 'healthy').length);

  ngOnInit(): void { this.loadHealth(); }

  loadHealth(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.backupLoading.set(true);
    this.backupError.set(false);
    this.platform.getSystemHealth().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: data => this.health.set(data ?? null),
      error: () => this.loadError.set(true)
    });
    this.platform.getBackupOverview().pipe(finalize(() => this.backupLoading.set(false))).subscribe({
      next: data => this.backups.set(data ?? null),
      error: () => this.backupError.set(true)
    });
  }

  statusKey(status: string): 'healthy' | 'degraded' | 'unhealthy' | 'unknown' {
    const value = (status ?? '').toLowerCase();
    if (['healthy', 'operational', 'success', 'ok'].includes(value)) return 'healthy';
    if (['degraded', 'warning', 'partial'].includes(value)) return 'degraded';
    if (['unhealthy', 'failed', 'down', 'critical'].includes(value)) return 'unhealthy';
    return 'unknown';
  }

  private isMeasured(component: { component: string }): boolean {
    return component.component.toLowerCase().includes('sql server database');
  }

  componentStatusKey(component: ComponentHealthDto): 'healthy' | 'degraded' | 'unhealthy' | 'unknown' {
    return this.isMeasured(component) ? this.statusKey(component.status) : 'unknown';
  }

  componentStatusLabel(component: ComponentHealthDto): string {
    return this.isMeasured(component) ? this.statusLabel(component.status) : 'غير مفحوص';
  }

  componentLabel(component: string): string {
    return component === 'SQL Server Database' ? 'قاعدة بيانات SQL Server' : component;
  }

  componentDetails(component: ComponentHealthDto): string {
    return this.statusKey(component.status) === 'healthy'
      ? 'نجح اتصال الخادم بقاعدة البيانات في آخر فحص.'
      : 'فشل اتصال الخادم بقاعدة البيانات في آخر فحص.';
  }

  backupTypeLabel(value: string): string {
    const labels: Record<string, string> = { Full: 'نسخة كاملة', Differential: 'نسخة تفاضلية', TransactionLog: 'سجل معاملات' };
    return labels[value] ?? value;
  }

  frequencyLabel(value: string): string {
    const labels: Record<string, string> = { Daily: 'يومي', Weekly: 'أسبوعي', Monthly: 'شهري' };
    return labels[value] ?? value;
  }

  backupStatusKey(value: string): 'healthy' | 'degraded' | 'unhealthy' | 'unknown' {
    const status = (value ?? '').toLowerCase();
    if (['success', 'completed', 'verified'].includes(status)) return 'healthy';
    if (['running', 'pending', 'inprogress'].includes(status)) return 'degraded';
    if (['failed', 'error', 'cancelled'].includes(status)) return 'unhealthy';
    return 'unknown';
  }

  backupStatusLabel(value: string): string {
    const labels: Record<string, string> = { Success: 'نجحت', Completed: 'اكتملت', Running: 'قيد التنفيذ', Pending: 'معلّقة', Failed: 'فشلت', Error: 'خطأ', Cancelled: 'أُلغيت' };
    return (labels[value] ?? value) || 'غير معروف';
  }

  verificationLabel(value: string): string {
    const labels: Record<string, string> = { Verified: 'تم التحقق', Failed: 'فشل التحقق', Pending: 'قيد التحقق', NotRun: 'لم يُنفّذ' };
    return (labels[value] ?? value) || 'غير مسجل';
  }

  formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '—';
    const units = ['بايت', 'كيلوبايت', 'ميجابايت', 'جيجابايت', 'تيرابايت'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const amount = bytes / Math.pow(1024, index);
    return `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 }).format(amount)} ${units[index]}`;
  }

  statusLabel(status: string): string {
    const key = this.statusKey(status);
    if (key === 'healthy') return 'سليم';
    if (key === 'degraded') return 'يحتاج متابعة';
    if (key === 'unhealthy') return 'متعطل';
    return status || 'غير معروف';
  }
}
