import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { finalize } from 'rxjs';
import { PlatformService, NumberingSequenceDto } from './platform.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

@Component({
  selector: 'app-numbering-sequences',
  standalone: true,
  imports: [CommonModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    :host { display:block; }
    .seq-page { display:grid; gap:20px; direction:rtl; }
    .seq-hero { display:flex; align-items:center; justify-content:space-between; gap:18px; padding:clamp(22px,4vw,32px); border:1px solid rgba(201,169,97,.27); border-radius:20px; background:radial-gradient(circle at 8% 0%,rgba(201,169,97,.12),transparent 38%),linear-gradient(135deg,#151c24,#10151b); }
    .seq-eyebrow { color:#dfc282; font-size:12px; font-weight:800; letter-spacing:.08em; }
    .seq-title { margin:8px 0; color:#f5f1e7; font-size:clamp(24px,3vw,34px); font-weight:800; }
    .seq-subtitle { margin:0; color:#aeb4ba; font-size:14px; line-height:1.8; }
    .seq-refresh { min-height:42px; padding:0 15px; border:1px solid rgba(201,169,97,.35); border-radius:11px; color:#f2e6c9; background:rgba(201,169,97,.1); font-weight:700; cursor:pointer; }
    .seq-refresh:disabled { opacity:.6; cursor:wait; }
    .seq-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:13px; }
    .seq-stat { padding:16px 18px; border:1px solid rgba(201,169,97,.16); border-radius:15px; background:linear-gradient(145deg,rgba(22,29,37,.92),rgba(15,20,27,.96)); }
    .seq-stat span { display:block; color:#9ca4aa; font-size:11px; }
    .seq-stat strong { display:block; margin-top:7px; color:#e4d1a1; font-size:23px; }
    .seq-toolbar { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:15px 18px; border-bottom:1px solid rgba(255,255,255,.06); }
    .seq-toolbar h2 { margin:0; color:#f0ece1; font-size:15px; }
    .seq-toolbar p { margin:4px 0 0; color:#929aa2; font-size:11px; }
    .seq-search { width:min(100%,280px); min-height:40px; padding:0 12px; border:1px solid rgba(201,169,97,.22); border-radius:10px; outline:none; background:#0d1218; color:#f0ece1; }
    .seq-search:focus { border-color:#dfc282; box-shadow:0 0 0 3px rgba(201,169,97,.1); }
    .seq-wrap { overflow-x:auto; }
    .seq-table { width:100%; border-collapse:collapse; min-width:980px; font-size:13px; }
    .seq-table th { padding:12px 16px; text-align:start; color:#dfc282; font-size:11px; font-weight:800; border-bottom:1px solid rgba(201,169,97,.16); background:rgba(0,0,0,.13); white-space:nowrap; }
    .seq-table td { padding:14px 16px; border-bottom:1px solid rgba(255,255,255,.045); color:#d9d7d0; }
    .seq-table tbody tr:hover { background:rgba(201,169,97,.035); }
    .seq-entity { display:block; color:#f1eee6; font-weight:800; }
    .seq-entity-code { display:block; margin-top:4px; color:#8e969e; font:10px ui-monospace,monospace; direction:ltr; text-align:right; }
    .seq-format { display:inline-flex; gap:4px; align-items:center; padding:5px 8px; border:1px solid rgba(201,169,97,.2); border-radius:8px; color:#dfc282; background:rgba(201,169,97,.07); font:12px ui-monospace,monospace; direction:ltr; }
    .seq-next { display:inline-block; padding:6px 10px; border:1px solid rgba(80,170,119,.25); border-radius:8px; color:#9bd2af; background:rgba(56,142,91,.1); font:700 12px ui-monospace,monospace; direction:ltr; }
    .seq-muted { color:#8e969e; }
    .seq-state { padding:34px 20px; text-align:center; color:#aeb4ba; line-height:1.8; }
    .seq-state--error { color:#efaaa1; }
    @media(max-width:740px) { .seq-stats { grid-template-columns:1fr; } .seq-hero { align-items:flex-start; flex-direction:column; } .seq-toolbar { align-items:stretch; flex-direction:column; } .seq-search { width:100%; } }
  `],
  template: `
    <main class="seq-page" dir="rtl" lang="ar">
      <header class="seq-hero">
        <div><div class="seq-eyebrow">إدارة المنصة</div><h1 class="seq-title">التسلسلات الرقمية</h1><p class="seq-subtitle">تابع صيغة الرقم، قيمة العداد، نمط السنة، ودورية إعادة الضبط من إعدادات النظام الفعلية.</p></div>
        <button class="seq-refresh" type="button" (click)="loadSequences()" [disabled]="loading()">{{ loading() ? 'جارٍ التحديث…' : 'تحديث البيانات' }}</button>
      </header>

      @if (!loading() && !loadError() && sequences().length) {
        <section class="seq-stats" aria-label="ملخص التسلسلات">
          <div class="seq-stat"><span>إجمالي التسلسلات</span><strong>{{ sequences().length }}</strong></div>
          <div class="seq-stat"><span>تسلسلات لها بادئة</span><strong>{{ prefixedCount() }}</strong></div>
          <div class="seq-stat"><span>تسلسلات لها لاحقة</span><strong>{{ suffixedCount() }}</strong></div>
        </section>
      }

      <section class="pp-panel" style="padding:0;overflow:hidden">
        <div class="seq-toolbar">
          <div><h2>قائمة التسلسلات</h2><p>القيم المعروضة محمّلة من إعدادات النظام.</p></div>
          <input class="seq-search" type="search" placeholder="ابحث باسم الكيان أو البادئة…" aria-label="بحث في التسلسلات" (input)="searchTerm.set($any($event.target).value)" />
        </div>
        @if (loading()) {
          <div class="seq-state" role="status">جارٍ تحميل التسلسلات…</div>
        } @else if (loadError()) {
          <div class="seq-state seq-state--error">تعذر تحميل التسلسلات من النظام. تحقق من الاتصال ثم أعد المحاولة.</div>
        } @else if (sequences().length === 0) {
          <div class="seq-state">لا توجد تسلسلات محفوظة حتى الآن. ينشئ النظام تسلسلاً تلقائيًا عند طلب أول رقم لهذا النوع؛ لا تُعرض بيانات تجريبية.</div>
        } @else if (filteredSequences().length === 0) {
          <div class="seq-state">لا توجد نتائج مطابقة لعبارة البحث.</div>
        } @else {
          <div class="seq-wrap">
            <table class="seq-table">
              <thead><tr><th>نوع المستند</th><th>البادئة واللاحقة</th><th>طول الترقيم</th><th>العداد الحالي</th><th>نمط السنة</th><th>دورية إعادة الضبط</th><th>آخر إعادة ضبط</th><th>الرقم التالي المتوقع</th></tr></thead>
              <tbody>
                @for (sequence of filteredSequences(); track sequence.id) {
                  <tr>
                    <td><strong class="seq-entity">{{ entityLabel(sequence.entityName) }}</strong><small class="seq-entity-code">{{ sequence.entityName }}</small></td>
                    <td><span class="seq-format"><span>{{ sequence.prefix || 'بدون بادئة' }}</span>@if (sequence.suffix) { <span>· {{ sequence.suffix }}</span> }</span></td>
                    <td>{{ sequence.paddingLength }}</td>
                    <td>{{ sequence.currentValue | number }}</td>
                    <td>{{ yearPatternLabel(sequence.yearPattern) }}</td>
                    <td>{{ resetFrequencyLabel(sequence.resetFrequency) }}</td>
                    <td>{{ sequence.lastResetDate ? (sequence.lastResetDate | date:'shortDate') : '—' }}</td>
                    <td><span class="seq-next">{{ sequence.sampleNextNumber }}</span></td>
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
export class NumberingSequencesComponent implements OnInit {
  private readonly platform = inject(PlatformService);
  readonly sequences = signal<NumberingSequenceDto[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly searchTerm = signal('');
  readonly prefixedCount = computed(() => this.sequences().filter(item => !!item.prefix).length);
  readonly suffixedCount = computed(() => this.sequences().filter(item => !!item.suffix).length);
  readonly filteredSequences = computed(() => {
    const term = this.searchTerm().trim().toLocaleLowerCase('ar');
    if (!term) return this.sequences();
    return this.sequences().filter(item => [item.entityName, this.entityLabel(item.entityName), item.prefix, item.suffix, item.sampleNextNumber, item.yearPattern, item.resetFrequency].some(value => value?.toLocaleLowerCase('ar').includes(term)));
  });

  entityLabel(entityName: string): string {
    const labels: Record<string, string> = {
      Asn: 'إشعار شحن مسبق',
      Grn: 'إشعار استلام بضاعة',
      SalesOrder: 'أمر بيع',
      Shipment: 'شحنة',
      InterWarehouseTransfer: 'تحويل بين المخازن',
      StockAdjustment: 'تسوية مخزون',
      SupplierReturn: 'مرتجع مورد',
      CustomerReturn: 'مرتجع عميل'
    };
    return labels[entityName] ?? entityName;
  }

  yearPatternLabel(pattern: string): string {
    const value = (pattern ?? '').toUpperCase();
    if (value === 'YY') return 'سنتان (YY)';
    if (value === 'NONE') return 'بدون سنة';
    return 'أربع خانات (YYYY)';
  }

  resetFrequencyLabel(frequency: string): string {
    const value = (frequency ?? '').toLowerCase();
    if (value === 'yearly') return 'سنوي';
    if (value === 'monthly') return 'شهري';
    return 'بدون إعادة ضبط';
  }

  ngOnInit(): void { this.loadSequences(); }

  loadSequences(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.platform.getSequences().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: data => this.sequences.set(data ?? []),
      error: () => this.loadError.set(true)
    });
  }
}
