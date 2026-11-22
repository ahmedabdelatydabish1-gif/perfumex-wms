import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs';
import { PlatformService, SystemHealthOverviewDto } from './platform.service';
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
    .health-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
    .health-stat { min-width:0; padding:16px 18px; border:1px solid rgba(201,169,97,.16); border-radius:15px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .health-stat-label { display:block; color:#9ca4aa; font-size:11px; }
    .health-stat-value { display:block; margin-top:8px; color:#eee9dd; font-size:19px; font-weight:800; overflow-wrap:anywhere; }
    .health-status { display:inline-flex; align-items:center; gap:7px; padding:6px 10px; border:1px solid transparent; border-radius:999px; font-size:11px; font-weight:800; }
    .health-status::before { content:''; width:7px; height:7px; border-radius:50%; background:currentColor; }
    .health-status--healthy { color:#9bd2af; border-color:rgba(77,170,112,.25); background:rgba(56,142,91,.1); }
    .health-status--degraded { color:#e5c779; border-color:rgba(201,169,97,.27); background:rgba(201,169,97,.09); }
    .health-status--unhealthy { color:#f0aaa0; border-color:rgba(196,87,76,.26); background:rgba(174,63,53,.1); }
    .health-status--unknown { color:#aab1b7; border-color:rgba(148,157,165,.2); background:rgba(148,157,165,.07); }
    .health-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
    .health-card { display:flex; justify-content:space-between; align-items:flex-start; gap:18px; padding:18px; border:1px solid rgba(201,169,97,.17); border-radius:16px; background:linear-gradient(150deg,rgba(22,29,37,.98),rgba(15,20,27,.98)); }
    .health-card h2 { margin:0; color:#f0ece1; font-size:15px; }
    .health-card p { margin:7px 0 0; color:#9ba3aa; font-size:12px; line-height:1.7; }
    .health-card-side { display:grid; justify-items:end; gap:8px; flex:0 0 auto; }
    .health-latency { color:#d7c28d; font:12px ui-monospace,monospace; direction:ltr; }
    .health-state { padding:34px 20px; text-align:center; color:#aeb4ba; line-height:1.8; }
    .health-state--error { color:#efaaa1; }
    .health-footnote { color:#8e969d; font-size:11px; line-height:1.7; }
    .backup-card { display:flex; align-items:flex-start; gap:14px; padding:18px; border:1px solid rgba(201,169,97,.2); border-radius:16px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .backup-mark { flex:0 0 42px; width:42px; height:42px; display:grid; place-items:center; border:1px solid rgba(201,169,97,.22); border-radius:13px; color:#dfc282; background:rgba(201,169,97,.08); font-size:18px; }
    .backup-card h2 { margin:0; color:#eee9dd; font-size:14px; }
    .backup-card p { margin:6px 0 0; color:#a2a9af; font-size:12px; line-height:1.7; }
    .backup-label { margin-inline-start:auto; padding:5px 9px; border:1px solid rgba(148,157,165,.2); border-radius:999px; color:#aeb4ba; font-size:10px; white-space:nowrap; }
    @media(max-width:760px) { .health-grid { grid-template-columns:1fr; } .health-summary { grid-template-columns:1fr; } .health-hero { align-items:flex-start; flex-direction:column; } }
    @media(max-width:440px) { .health-card { flex-direction:column; } .health-card-side { justify-items:start; } }
  `],
  template: `
    <main class="health-page" dir="rtl" lang="ar">
      <header class="health-hero">
        <div><div class="health-eyebrow">مراقبة المنصة</div><h1 class="health-title">حالة النظام والنسخ الاحتياطي</h1><p class="health-subtitle">عرض نتائج نقطة الفحص المتاحة. يتم قياس اتصال قاعدة البيانات فقط حاليًا، ولا توجد نقطة API للنسخ الاحتياطي.</p></div>
        <button class="health-refresh" type="button" (click)="loadHealth()" [disabled]="loading()">{{ loading() ? 'جارٍ الفحص…' : 'فحص الآن' }}</button>
      </header>

      @if (loading() && !health()) {
        <section class="pp-panel health-state" role="status">جارٍ جلب حالة النظام…</section>
      } @else if (loadError()) {
        <section class="pp-panel health-state health-state--error" role="alert">تعذر جلب حالة النظام. لا توجد بيانات حالة بديلة معروضة؛ تحقق من الاتصال ثم أعد الفحص.</section>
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
          } @empty {
            <div class="pp-panel health-state">لم يرسل الخادم تفاصيل للمكونات.</div>
          }
        </section>
        <p class="health-footnote">الحالة الخضراء تعرض فقط الفحوص الفعلية التي يوفرها الخادم. باقي المكونات تظهر كغير مفحوصة حتى تتوفر لها فحوص مستقلة.</p>
      }
      <section class="backup-card" aria-label="حالة النسخ الاحتياطي">
        <span class="backup-mark" aria-hidden="true">↻</span>
        <div><h2>النسخ الاحتياطي</h2><p>لا توجد نقطة API أو سجلات نسخ احتياطي متاحة حاليًا؛ لا يمكن تأكيد آخر نسخة أو حالتها من هذه الشاشة.</p></div>
        <span class="backup-label">غير متصل</span>
      </section>
    </main>
  `
})
export class SystemHealthComponent implements OnInit {
  private readonly platform = inject(PlatformService);
  readonly health = signal<SystemHealthOverviewDto | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly measuredComponents = computed(() => this.health()?.components.filter(item => this.isMeasured(item)) ?? []);
  readonly measuredCount = computed(() => this.measuredComponents().length);
  readonly healthyCount = computed(() => this.measuredComponents().filter(item => this.statusKey(item.status) === 'healthy').length);

  ngOnInit(): void { this.loadHealth(); }

  loadHealth(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.platform.getSystemHealth().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: data => this.health.set(data ?? null),
      error: () => this.loadError.set(true)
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

  componentStatusKey(component: { component: string; status: string }): 'healthy' | 'degraded' | 'unhealthy' | 'unknown' {
    return this.isMeasured(component) ? this.statusKey(component.status) : 'unknown';
  }

  componentStatusLabel(component: { component: string; status: string }): string {
    return this.isMeasured(component) ? this.statusLabel(component.status) : 'غير مفحوص';
  }

  componentLabel(component: string): string {
    const labels: Record<string, string> = {
      'SQL Server Database': 'قاعدة بيانات SQL Server',
      'Background Job Scheduler': 'مجدول المهام الخلفية',
      'Connector Gateway': 'بوابة التكامل',
      'Memory & Storage Cache': 'ذاكرة التخزين المؤقت'
    };
    return labels[component] ?? component;
  }

  componentDetails(component: { component: string; details: string }): string {
    return this.isMeasured(component)
      ? 'تمكن الخادم من الاتصال بقاعدة البيانات في آخر فحص.'
      : 'لا يتوفر فحص مباشر لهذا المكوّن في خدمة الحالة الحالية.';
  }

  statusLabel(status: string): string {
    const key = this.statusKey(status);
    if (key === 'healthy') return 'سليم';
    if (key === 'degraded') return 'يحتاج متابعة';
    if (key === 'unhealthy') return 'متعطل';
    return status || 'غير معروف';
  }
}
