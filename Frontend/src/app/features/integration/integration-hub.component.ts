import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs';
import { IntegrationService, IntegrationMessageDto } from './integration.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

const MESSAGE_STATUSES = [
  { key: '', label: 'كل الحالات' },
  { key: 'pending', label: 'قيد الانتظار' },
  { key: 'processing', label: 'قيد المعالجة' },
  { key: 'success', label: 'ناجحة' },
  { key: 'failed', label: 'فاشلة' },
  { key: 'retry', label: 'إعادة المحاولة' },
  { key: 'deadletter', label: 'متوقفة نهائيًا' }
];

@Component({
  selector: 'app-integration-hub',
  standalone: true,
  imports: [CommonModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display:block; }
    .int-page { display:grid; gap:20px; direction:rtl; }
    .int-hero { display:flex; justify-content:space-between; align-items:center; gap:18px; padding:clamp(22px,4vw,32px); border:1px solid rgba(201,169,97,.26); border-radius:20px; background:radial-gradient(circle at 8% 0%,rgba(201,169,97,.12),transparent 38%),linear-gradient(135deg,#151c24,#10151b); }
    .int-eyebrow { color:#dfc282; font-size:12px; font-weight:800; letter-spacing:.08em; }
    .int-title { margin:8px 0; color:#f5f1e7; font-size:clamp(24px,3vw,34px); font-weight:800; }
    .int-subtitle { margin:0; color:#aeb4ba; font-size:14px; line-height:1.8; }
    .int-refresh { min-height:42px; padding:0 15px; border:1px solid rgba(201,169,97,.34); border-radius:11px; color:#f2e6c9; background:rgba(201,169,97,.1); font-weight:700; cursor:pointer; }
    .int-refresh:disabled { opacity:.6; cursor:wait; }
    .int-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
    .int-stat { padding:16px 18px; border:1px solid rgba(201,169,97,.16); border-radius:15px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .int-stat span { display:block; color:#9ca4aa; font-size:11px; }
    .int-stat strong { display:block; margin-top:7px; color:#e4d1a1; font-size:23px; }
    .int-panel { overflow:hidden; }
    .int-toolbar { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:15px 18px; border-bottom:1px solid rgba(255,255,255,.06); }
    .int-toolbar h2 { margin:0; color:#f0ece1; font-size:15px; }
    .int-toolbar p { margin:4px 0 0; color:#929aa2; font-size:11px; }
    .int-filters { display:flex; gap:9px; }
    .int-input,.int-select { min-height:40px; padding:0 11px; border:1px solid rgba(201,169,97,.2); border-radius:10px; background:#0d1218; color:#f0ece1; outline:none; }
    .int-input { width:min(240px,40vw); }
    .int-input:focus,.int-select:focus { border-color:#dfc282; }
    .int-wrap { overflow-x:auto; }
    .int-table { width:100%; min-width:820px; border-collapse:collapse; font-size:12px; }
    .int-table th { padding:12px 14px; text-align:start; color:#dfc282; font-size:11px; font-weight:800; border-bottom:1px solid rgba(201,169,97,.16); background:rgba(0,0,0,.13); white-space:nowrap; }
    .int-table td { padding:13px 14px; border-bottom:1px solid rgba(255,255,255,.045); color:#d9d7d0; vertical-align:middle; }
    .int-table tbody tr:hover { background:rgba(201,169,97,.035); }
    .int-id { display:block; max-width:190px; overflow:hidden; text-overflow:ellipsis; direction:ltr; text-align:left; color:#d7c28d; font:11px ui-monospace,monospace; }
    .int-type { color:#f0ece1; font-weight:700; direction:ltr; text-align:right; }
    .int-direction { display:inline-flex; padding:4px 8px; border:1px solid rgba(201,169,97,.18); border-radius:999px; color:#d7c28d; background:rgba(201,169,97,.07); font-size:10px; white-space:nowrap; }
    .int-status { display:inline-flex; padding:5px 9px; border:1px solid transparent; border-radius:999px; font-size:10px; font-weight:800; white-space:nowrap; }
    .int-status--success { color:#9bd2af; border-color:rgba(77,170,112,.23); background:rgba(56,142,91,.1); }
    .int-status--failed,.int-status--deadletter { color:#f0aaa0; border-color:rgba(196,87,76,.25); background:rgba(174,63,53,.1); }
    .int-status--retry,.int-status--pending,.int-status--processing { color:#e5c779; border-color:rgba(201,169,97,.24); background:rgba(201,169,97,.08); }
    .int-status--unknown { color:#b1b7bc; border-color:rgba(148,157,165,.2); background:rgba(148,157,165,.07); }
    .int-muted { color:#8e969e; }
    .int-error { max-width:220px; color:#e8a69d; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .int-state { padding:34px 20px; text-align:center; color:#aeb4ba; line-height:1.8; }
    .int-state--error { color:#efaaa1; }
    @media(max-width:760px) { .int-hero { align-items:flex-start; flex-direction:column; } .int-stats { grid-template-columns:1fr; } .int-toolbar { align-items:stretch; flex-direction:column; } .int-filters { flex-direction:column; } .int-input { width:100%; } }
  `],
  template: `
    <main class="int-page" dir="rtl" lang="ar">
      <header class="int-hero">
        <div><div class="int-eyebrow">مركز التكاملات</div><h1 class="int-title">التكاملات الخارجية</h1><p class="int-subtitle">تابع رسائل التكامل الواردة والصادرة وحالات المعالجة، وراجع الأخطاء المسجلة من سجل النظام.</p></div>
        <button class="int-refresh" type="button" (click)="loadMessages()" [disabled]="loading()">{{ loading() ? 'جارٍ التحديث…' : 'تحديث الرسائل' }}</button>
      </header>

      @if (!loading() && !loadError()) {
        <section class="int-stats" aria-label="ملخص الرسائل">
          <div class="int-stat"><span>إجمالي الرسائل المحمّلة</span><strong>{{ messages().length }}</strong></div>
          <div class="int-stat"><span>رسائل واردة</span><strong>{{ inboundCount() }}</strong></div>
          <div class="int-stat"><span>رسائل تحتاج متابعة</span><strong>{{ attentionCount() }}</strong></div>
        </section>
      }

      <section class="pp-panel int-panel">
        <div class="int-toolbar">
          <div><h2>سجل رسائل التكامل</h2><p>يعرض آخر 100 رسالة يوفرها النظام؛ إعادة الإرسال الخارجي غير مفعّلة حاليًا.</p></div>
          <div class="int-filters">
            <input class="int-input" type="search" placeholder="ابحث بالمعرّف أو نوع الرسالة…" aria-label="بحث في الرسائل" (input)="searchTerm.set($any($event.target).value)" />
            <select class="int-select" aria-label="فلترة حسب الحالة" (change)="statusFilter.set($any($event.target).value)">
              @for (status of statuses; track status.key) { <option [value]="status.key">{{ status.label }}</option> }
            </select>
          </div>
        </div>

        @if (loading()) {
          <div class="int-state" role="status">جارٍ تحميل رسائل التكامل…</div>
        } @else if (loadError()) {
          <div class="int-state int-state--error">تعذر تحميل سجل الرسائل. تحقق من الاتصال أو صلاحية الوصول ثم أعد المحاولة.</div>
        } @else if (messages().length === 0) {
          <div class="int-state">لا توجد رسائل تكامل مسجلة حتى الآن.</div>
        } @else if (filteredMessages().length === 0) {
          <div class="int-state">لا توجد رسائل تطابق البحث أو الحالة المحددة.</div>
        } @else {
          <div class="int-wrap">
            <table class="int-table">
              <thead><tr><th>معرّف الرسالة</th><th>الاتجاه</th><th>نوع الرسالة</th><th>الحالة</th><th>المحاولات</th><th>آخر تحديث</th><th>تفاصيل الخطأ</th></tr></thead>
              <tbody>
                @for (message of filteredMessages(); track message.id) {
                  <tr>
                    <td><span class="int-id" [title]="message.messageId || message.id">{{ message.messageId || message.id }}</span></td>
                    <td><span class="int-direction">{{ directionLabel(message.direction) }}</span></td>
                    <td class="int-type">{{ message.messageType }}</td>
                    <td><span class="int-status" [class.int-status--success]="statusKey(message.status) === 'success'" [class.int-status--failed]="statusKey(message.status) === 'failed'" [class.int-status--deadletter]="statusKey(message.status) === 'deadletter'" [class.int-status--retry]="statusKey(message.status) === 'retry'" [class.int-status--pending]="statusKey(message.status) === 'pending'" [class.int-status--processing]="statusKey(message.status) === 'processing'" [class.int-status--unknown]="statusKey(message.status) === 'unknown'">{{ statusLabel(message.status) }}</span></td>
                    <td>{{ message.retryCount }} / {{ message.maxRetries }}</td>
                    <td>{{ (message.processedAt || message.createdAt) ? ((message.processedAt || message.createdAt) | date:'short') : '—' }}</td>
                    <td>
                      @if (message.errorMessage) { <span class="int-error" [title]="message.errorMessage">{{ message.errorMessage }}</span> }
                      @else { <span class="int-muted">—</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </main>
  `
})
export class IntegrationHubComponent implements OnInit {
  private readonly service = inject(IntegrationService);
  readonly statuses = MESSAGE_STATUSES;
  readonly messages = signal<IntegrationMessageDto[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly searchTerm = signal('');
  readonly statusFilter = signal('');
  readonly inboundCount = computed(() => this.messages().filter(item => this.directionKey(item.direction) === 'inbound').length);
  readonly attentionCount = computed(() => this.messages().filter(item => ['failed', 'retry', 'deadletter'].includes(this.statusKey(item.status))).length);
  readonly filteredMessages = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase('ar');
    const status = this.statusFilter();
    return this.messages().filter(item => {
      const matchesStatus = !status || this.statusKey(item.status) === status;
      const searchable = [item.messageId, item.id, item.messageType, item.errorMessage ?? ''].join(' ').toLocaleLowerCase('ar');
      return matchesStatus && (!term || searchable.includes(term));
    });
  });

  ngOnInit(): void { this.loadMessages(); }

  loadMessages(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.service.getMessages().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: data => this.messages.set(data ?? []),
      error: () => this.loadError.set(true)
    });
  }

  statusKey(status: string | number): string {
    const names = ['pending', 'processing', 'success', 'failed', 'retry', 'deadletter'];
    if (typeof status === 'number') return names[status] ?? 'unknown';
    const value = (status ?? '').trim().toLowerCase().replace(/[ _-]/g, '');
    return /^\d+$/.test(value) ? names[Number(value)] ?? 'unknown' : value || 'unknown';
  }

  statusLabel(status: string | number): string {
    const labels: Record<string, string> = { pending: 'قيد الانتظار', processing: 'قيد المعالجة', success: 'ناجحة', failed: 'فاشلة', retry: 'إعادة المحاولة', deadletter: 'متوقفة نهائيًا' };
    const key = this.statusKey(status);
    return labels[key] ?? 'غير معروفة';
  }

  directionKey(direction: string | number): string {
    if (typeof direction === 'number') return direction === 0 ? 'inbound' : direction === 1 ? 'outbound' : 'unknown';
    const value = (direction ?? '').toLowerCase();
    if (value === '0') return 'inbound';
    if (value === '1') return 'outbound';
    return value;
  }

  directionLabel(direction: string | number): string {
    const key = this.directionKey(direction);
    return key === 'inbound' ? 'واردة' : key === 'outbound' ? 'صادرة' : 'غير محدد';
  }
}
