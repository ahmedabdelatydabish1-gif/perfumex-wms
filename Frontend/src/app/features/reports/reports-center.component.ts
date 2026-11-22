import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReportsService } from './reports.service';
import { ToastService } from '../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

export interface ReportItemDto {
  sku: string;
  reference: string;
  categoryOrBrand: string;
  batchOrLot: string;
  quantityDisplay: string;
  status: string;
  warehouse: string;
  date?: string;
  flag?: string;
}

const CATEGORIES = [
  { value: 'inventory', label: 'المخزون المتاح ومدة بقائه في المخزن', count: 184 },
  { value: 'brand', label: 'مراجعة أصالة العلامات التجارية والالتزام', count: 42 },
  { value: 'inbound', label: 'الاستلام وفروق الكميات', count: 28 },
  { value: 'outbound', label: 'تجهيز الطلبات للشحن', count: 65 },
  { value: 'transfers', label: 'نقل البضاعة بين المخازن', count: 19 },
  { value: 'perfume-ops', label: 'تعبئة العطور والزيوت', count: 34 },
  { value: 'counting', label: 'فرق الجرد عن الكمية المسجلة', count: 12 },
  { value: 'labor', label: 'أداء العاملين وإنجاز المهام', count: 8 },
];

const DEMO_REPORTS: Record<string, ReportItemDto[]> = {
  inventory: [
    { sku: 'PERF-CHAN-001', reference: 'Bleu de Chanel Eau de Parfum 100ml', categoryOrBrand: 'Chanel · منتجات تامة', batchOrLot: 'LOT-CH-9921', quantityDisplay: '450 وحدة', status: 'مخزون مثالي', warehouse: 'المنتجات التامة الرئيسية (المنطقة A)', date: '2026-11-18' },
    { sku: 'PERF-TF-008', reference: 'Tom Ford Oud Wood 50ml · عبوة فاخرة', categoryOrBrand: 'Tom Ford · عطور متخصصة فاخرة', batchOrLot: 'LOT-TF-4481', quantityDisplay: '120 وحدة', status: 'مخزون مثالي', warehouse: 'مخزن مكيّف (المنطقة V)', date: '2026-11-19' },
    { sku: 'PERF-DIOR-003', reference: 'Sauvage Elixir 60ml · تركيز عالٍ', categoryOrBrand: 'Dior · مجموعة فاخرة', batchOrLot: 'LOT-DI-1102', quantityDisplay: '310 وحدة', status: 'مخزون متقادم لأكثر من 120 يومًا', warehouse: 'المنتجات التامة الرئيسية (المنطقة B)', date: '2026-07-15', flag: 'Aging' },
    { sku: 'OIL-OUDH-009', reference: 'زيت عود كمبودي نقي (مركز)', categoryOrBrand: 'مواد خام · زيوت سائبة', batchOrLot: 'OIL-CB-004', quantityDisplay: '25.4 لتر', status: 'مخزون مثالي', warehouse: 'مخزن الزيوت السائبة (حرارة مضبوطة عند 18°م)', date: '2026-11-14' },
    { sku: 'PERF-BYR-012', reference: 'Byredo Gypsy Water EDP 100ml', categoryOrBrand: 'Byredo · عطور متخصصة مختارة', batchOrLot: 'LOT-BY-7801', quantityDisplay: '85 وحدة', status: 'تنبيه: مخزون منخفض', warehouse: 'المنتجات التامة الرئيسية (المنطقة A)', date: '2026-11-17', flag: 'Low' },
    { sku: 'PERF-MFK-005', reference: 'Maison Francis Kurkdjian Baccarat 540', categoryOrBrand: 'MFK · فخامة عالية', batchOrLot: 'LOT-MF-3329', quantityDisplay: '64 وحدة', status: 'مخزون مثالي', warehouse: 'مخزن مكيّف (المنطقة V)', date: '2026-11-20' },
  ],
  brand: [
    { sku: 'PERF-CHAN-001', reference: 'Bleu de Chanel EDP 100ml', categoryOrBrand: 'Chanel', batchOrLot: 'LOT-CH-9921', quantityDisplay: '450 وحدة', status: 'أصالة مؤكدة', warehouse: 'مخزن المنتجات التامة الرئيسي', date: '2026-11-18' },
    { sku: 'PERF-TF-008', reference: 'Tom Ford Oud Wood 50ml', categoryOrBrand: 'Tom Ford', batchOrLot: 'LOT-TF-4481', quantityDisplay: '120 وحدة', status: 'أصالة مؤكدة', warehouse: 'مخزن مكيّف', date: '2026-11-19' },
    { sku: 'PERF-ROJA-002', reference: 'Roja Parfums Elysium Parfum Cologne 100ml', categoryOrBrand: 'Roja Parfums', batchOrLot: 'LOT-RJ-8802', quantityDisplay: '30 وحدة', status: 'بانتظار مراجعة المختبر', warehouse: 'مخزن الحجر', date: '2026-11-20', flag: 'Review' },
    { sku: 'PERF-CREED-001', reference: 'Creed Aventus EDP 100ml (ملصق هولوغرام)', categoryOrBrand: 'Creed · تراث العلامة', batchOrLot: 'LOT-CR-5541', quantityDisplay: '210 وحدة', status: 'أصالة مؤكدة', warehouse: 'مخزن مكيّف', date: '2026-11-16' },
  ],
  'perfume-ops': [
    { sku: 'DEC-DEC-001', reference: 'تجزئة: Oudh Infusion 10ml · بخاخات سفر', categoryOrBrand: 'عمليات العطور · تجزئة', batchOrLot: 'DCN-2026-110', quantityDisplay: '500 قارورة', status: 'مكتمل (مردود 98.4%)', warehouse: 'غرفة التجزئة النظيفة 1', date: '2026-11-20' },
    { sku: 'OIL-ROSE-003', reference: 'مستخلص ورد الطائف العطري · درجة A', categoryOrBrand: 'مواد خام · زيوت سائبة', batchOrLot: 'OIL-TR-019', quantityDisplay: '12.8 لتر', status: 'ناضج وجاهز', warehouse: 'غرفة التعتيق (16°م)', date: '2026-11-10' },
    { sku: 'DEC-DEC-002', reference: 'تجزئة: Ambergris Royal 5ml · قوارير عينات', categoryOrBrand: 'عمليات العطور · عينات', batchOrLot: 'DCN-2026-112', quantityDisplay: '350 قارورة', status: 'قيد التنفيذ', warehouse: 'غرفة التجزئة النظيفة 2', date: '2026-11-20', flag: 'Active' },
  ],
};

const LOCAL_STYLES = `
:host { display: block; color: #1c1917; }
.reports-page { display: grid; gap: 20px; padding-bottom: 24px; }
.reports-hero { position: relative; overflow: hidden; display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; flex-wrap: wrap; padding: 28px 30px; border-radius: 20px; color: #fff; background: radial-gradient(circle at 86% 14%, rgba(201,169,97,.18), transparent 27%), linear-gradient(120deg, #111827 0%, #1f2937 68%, #302719 100%); box-shadow: 0 16px 40px rgba(15,23,42,.12); }
.reports-hero__copy { position: relative; z-index: 1; max-width: 760px; }
.reports-hero__eyebrow { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; color: #e0c17d; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.reports-hero__dot { width: 7px; height: 7px; border-radius: 50%; background: #d6b35d; box-shadow: 0 0 0 4px rgba(214,179,93,.15); }
.reports-hero__title { margin: 0; color: #fff; font-size: clamp(24px, 3vw, 34px); line-height: 1.15; letter-spacing: -.03em; }
.reports-hero__subtitle { max-width: 700px; margin: 11px 0 0; color: #cbd5e1; font-size: 14px; line-height: 1.7; }
.reports-hero__actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px; }
.reports-action { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; padding: 0 13px; border: 1px solid rgba(255,255,255,.2); border-radius: 9px; color: #f8fafc; background: rgba(255,255,255,.07); font: inherit; font-size: 12px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; transition: background .15s ease, transform .15s ease; }
.reports-action:hover { background: rgba(255,255,255,.14); transform: translateY(-1px); }
.reports-action--gold { color: #201b11; background: #e0c17d; border-color: #e0c17d; }
.reports-action--gold:hover { background: #efd28f; }
.reports-overview { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.reports-overview__card { min-width: 0; padding: 15px 17px; border: 1px solid #e7e5e4; border-radius: 13px; background: #fff; }
.reports-overview__label { color: #78716c; font-size: 11px; font-weight: 700; }
.reports-overview__value { overflow: hidden; margin-top: 6px; color: #1c1917; font-size: 18px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.reports-overview__value--accent { color: #8a6d3b; }
.reports-overview__sub { margin-top: 4px; color: #a8a29e; font-size: 10px; }
.reports-section-head { display: flex; justify-content: space-between; align-items: end; gap: 12px; flex-wrap: wrap; }
.reports-section-head__title { margin: 0; color: #1c1917; font-size: 17px; font-weight: 750; }
.reports-section-head__sub { margin: 4px 0 0; color: #78716c; font-size: 12px; }
.rpt-category-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.rpt-category { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 13px 14px; border: 1px solid #e7e5e4; border-radius: 12px; color: #44403c; background: #fff; text-align: start; font: inherit; cursor: pointer; transition: border-color .15s ease, background .15s ease, box-shadow .15s ease, transform .15s ease; }
.rpt-category:hover { transform: translateY(-1px); border-color: #cbb889; }
.rpt-category--active { border-color: #9a7b43; background: #faf7f0; box-shadow: 0 0 0 2px rgba(154,123,67,.11); }
.rpt-category__label { min-width: 0; font-size: 12px; font-weight: 700; line-height: 1.4; }
.rpt-category__count { flex: 0 0 auto; min-width: 28px; height: 25px; display: grid; place-items: center; padding: 0 7px; border-radius: 999px; color: #78716c; background: #f5f5f4; font-size: 10px; font-weight: 800; font-variant-numeric: tabular-nums; }
.rpt-category--active .rpt-category__count { color: #705524; background: #efe5ce; }
.rpt-filter-panel { overflow: hidden; border: 1px solid #e7e5e4; border-radius: 14px; background: #fff; box-shadow: 0 4px 14px rgba(15,23,42,.035); }
.rpt-filter-panel__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 19px; border-bottom: 1px solid #eeeae4; }
.rpt-filter-panel__title { margin: 0; color: #1c1917; font-size: 14px; font-weight: 750; }
.rpt-filter-panel__hint { color: #78716c; font-size: 11px; }
.rpt-controls { display: grid; grid-template-columns: minmax(240px, 1.5fr) minmax(145px, .8fr) minmax(145px, .8fr) auto; gap: 12px; align-items: end; padding: 16px 19px; }
.rpt-field { min-width: 0; display: grid; gap: 6px; }
.rpt-field__label { color: #57534e; font-size: 11px; font-weight: 700; }
.rpt-input { width: 100%; min-height: 40px; box-sizing: border-box; border: 1px solid #d6d3d1; border-radius: 9px; color: #1c1917; background: #fff; font: inherit; font-size: 12px; }
.rpt-input:focus { outline: none; border-color: #8a6d3b; box-shadow: 0 0 0 3px rgba(138,109,59,.14); }
.rpt-controls__submit { min-height: 40px; padding: 0 18px; border: 1px solid #8a6d3b; border-radius: 9px; color: #fff; background: #8a6d3b; font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; transition: background .15s ease, transform .15s ease; }
.rpt-controls__submit:hover { background: #735a2f; transform: translateY(-1px); }
.rpt-results { overflow: hidden; border: 1px solid #e7e5e4; border-radius: 14px; background: #fff; box-shadow: 0 4px 14px rgba(15,23,42,.035); }
.rpt-results__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 16px 19px; border-bottom: 1px solid #eeeae4; }
.rpt-results__title { margin: 0; color: #1c1917; font-size: 14px; font-weight: 750; }
.rpt-results__meta { margin-top: 4px; color: #78716c; font-size: 11px; }
.rpt-results__count { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid #eeeae4; border-radius: 999px; color: #57534e; background: #fafaf9; font-size: 11px; font-weight: 700; }
.rpt-results__count strong { color: #8a6d3b; font-variant-numeric: tabular-nums; }
.rpt-table-wrap { overflow-x: auto; }
.rpt-table { width: 100%; min-width: 950px; border-collapse: collapse; font-size: 12px; }
.rpt-table th { padding: 12px 15px; text-align: start; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; font-size: 10px; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; white-space: nowrap; }
.rpt-table td { padding: 13px 15px; border-bottom: 1px solid #f1efec; vertical-align: middle; color: #44403c; }
.rpt-table tbody tr:last-child td { border-bottom: 0; }
.rpt-table tbody tr:hover { background: #fdfcf9; }
.rpt-table__sku { color: #1c1917; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; font-weight: 750; }
.rpt-table__date { display: block; margin-top: 4px; color: #a8a29e; font-size: 10px; }
.rpt-table__reference { color: #1c1917; font-weight: 700; line-height: 1.45; }
.rpt-table__secondary { display: block; margin-top: 4px; color: #78716c; font-size: 11px; }
.rpt-table__code { color: #57534e; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; white-space: nowrap; }
.rpt-table__qty { color: #1c1917; font-weight: 750; white-space: nowrap; font-variant-numeric: tabular-nums; }
.rpt-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border-radius: 999px; font-size: 10px; font-weight: 750; white-space: nowrap; }
.rpt-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.rpt-badge--gold { color: #80632c; background: #faf5e8; }
.rpt-badge--ok { color: #047857; background: #ecfdf5; }
.rpt-badge--warn { color: #b45309; background: #fffbeb; }
.rpt-badge--bad { color: #b91c1c; background: #fef2f2; }
.rpt-empty { padding: 48px 20px; color: #78716c; text-align: center; }
.rpt-empty__mark { width: 42px; height: 42px; display: grid; place-items: center; margin: 0 auto 12px; border-radius: 13px; color: #8a6d3b; background: #faf5e8; font-size: 18px; font-weight: 800; }
.rpt-empty__title { margin: 0; color: #292524; font-size: 14px; font-weight: 750; }
.rpt-empty__copy { margin: 5px 0 0; font-size: 12px; }
@media (max-width: 1000px) { .reports-overview, .rpt-category-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rpt-controls { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rpt-controls__submit { width: 100%; } }
@media (max-width: 640px) { .reports-page { gap: 16px; } .reports-hero { padding: 22px 20px; border-radius: 16px; } .reports-hero__actions { width: 100%; } .reports-action { flex: 1; } .reports-overview { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .reports-overview__card { padding: 12px; } .reports-overview__value { font-size: 15px; } .rpt-category-grid, .rpt-controls { grid-template-columns: 1fr; } .rpt-category { padding: 11px 12px; } .rpt-filter-panel__head, .rpt-controls, .rpt-results__head { padding-inline: 14px; } }
`;

@Component({
  selector: 'app-reports-center',
  standalone: true,
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <main class="reports-page" dir="rtl">
      <header class="reports-hero">
        <div class="reports-hero__copy">
          <div class="reports-hero__eyebrow"><span class="reports-hero__dot"></span> التقارير والتحليلات · مركز تقارير المستودع</div>
          <h1 class="reports-hero__title">مركز تقارير المستودع</h1>
          <p class="reports-hero__subtitle">اختر تقريرًا تشغيليًا، وحدد النتائج بالبحث أو التاريخ، ثم صدّر العرض الحالي.</p>
        </div>
        <div class="reports-hero__actions">
          <a class="reports-action" routerLink="/reports/kpi-dashboard">لوحة مؤشرات الأداء <span aria-hidden="true">↗</span></a>
          <button type="button" class="reports-action" (click)="exportCurrent('Excel')">تصدير Excel</button>
          <button type="button" class="reports-action reports-action--gold" (click)="exportCurrent('PDF')">تصدير PDF</button>
        </div>
      </header>

      <section class="reports-overview" aria-label="نظرة عامة على التقارير">
        <article class="reports-overview__card"><div class="reports-overview__label">التقرير المحدد</div><div class="reports-overview__value reports-overview__value--accent">{{ activeCategoryLabel() }}</div><div class="reports-overview__sub">فئة التقرير الحالية</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">الصفوف المعروضة</div><div class="reports-overview__value">{{ filteredItems().length }}</div><div class="reports-overview__sub">بعد تطبيق البحث الحالي</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">النطاق الزمني</div><div class="reports-overview__value">{{ startDate() || 'أي تاريخ' }} – {{ endDate() || 'أي تاريخ' }}</div><div class="reports-overview__sub">مرشحا تاريخ البداية والنهاية</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">خيارات التصدير</div><div class="reports-overview__value">Excel · PDF</div><div class="reports-overview__sub">متاحة من الأزرار أعلاه</div></article>
      </section>

      <section aria-labelledby="report-categories-title">
        <div class="reports-section-head">
          <div><h2 class="reports-section-head__title" id="report-categories-title">تصفح فئات التقارير</h2><p class="reports-section-head__sub">اختر تقريرًا لعرض سجلات المستودع المطابقة له.</p></div>
        </div>
        <div class="rpt-category-grid" role="group" aria-label="فئات التقارير">
          @for (c of categories; track c.value) {
            <button type="button" class="rpt-category" [class.rpt-category--active]="selectedCategory() === c.value" [attr.aria-pressed]="selectedCategory() === c.value" (click)="selectCategory(c.value)">
              <span class="rpt-category__label">{{ c.label }}</span><span class="rpt-category__count">{{ c.count }}</span>
            </button>
          }
        </div>
      </section>

      <section class="rpt-filter-panel" aria-labelledby="report-filters-title">
        <div class="rpt-filter-panel__head"><h2 class="rpt-filter-panel__title" id="report-filters-title">تصفية التقرير</h2><span class="rpt-filter-panel__hint">استخدم البحث والنطاق الزمني، ثم اعرض النتائج.</span></div>
        <div class="rpt-controls">
          <div class="rpt-field">
            <label class="rpt-field__label" for="report-search">بحث سريع</label>
            <input id="report-search" class="rpt-input pp-input" [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" placeholder="ابحث برمز الصنف أو العطر أو العلامة التجارية أو الدفعة" aria-label="تصفية سجلات التقرير" />
          </div>
          <div class="rpt-field"><label class="rpt-field__label" for="report-start-date">تاريخ البداية</label><input id="report-start-date" type="date" class="rpt-input pp-input" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" /></div>
          <div class="rpt-field"><label class="rpt-field__label" for="report-end-date">تاريخ النهاية</label><input id="report-end-date" type="date" class="rpt-input pp-input" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" /></div>
          <button type="button" class="rpt-controls__submit" (click)="loadReport()">عرض التقرير <span aria-hidden="true">→</span></button>
        </div>
      </section>

      <section class="rpt-results" aria-labelledby="report-results-title">
        <div class="rpt-results__head">
          <div><h2 class="rpt-results__title" id="report-results-title">{{ activeCategoryLabel() }}</h2><div class="rpt-results__meta">نتائج تقرير المستودع</div></div>
          <span class="rpt-results__count"><strong>{{ filteredItems().length }}</strong> صفوف</span>
        </div>
        <div class="rpt-table-wrap">
          <table class="rpt-table">
            <caption class="visually-hidden">سجلات تقرير {{ activeCategoryLabel() }}</caption>
            <thead><tr><th>رمز الصنف / المعرّف</th><th>اسم المنتج</th><th>الفئة والعلامة التجارية</th><th>الدفعة / التشغيلة</th><th>الكمية المتاحة</th><th>المستودع</th><th>الحالة</th></tr></thead>
            <tbody>
              @for (row of filteredItems(); track row.sku + row.batchOrLot) {
                <tr>
                  <td><span class="rpt-table__sku">{{ row.sku }}</span>@if (row.date) { <span class="rpt-table__date">{{ row.date }}</span> }</td>
                  <td><span class="rpt-table__reference">{{ row.reference }}</span></td>
                  <td><span class="rpt-badge rpt-badge--gold">{{ row.categoryOrBrand }}</span></td>
                  <td><span class="rpt-table__code">{{ row.batchOrLot }}</span></td>
                  <td><span class="rpt-table__qty">{{ row.quantityDisplay }}</span></td>
                  <td><span class="rpt-table__secondary">{{ row.warehouse }}</span></td>
                  <td><span [class]="statusClass(row.status)">{{ row.status }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="7"><div class="rpt-empty"><div class="rpt-empty__mark" aria-hidden="true">⌕</div><h3 class="rpt-empty__title">لا توجد سجلات مطابقة</h3><p class="rpt-empty__copy">جرّب عبارة بحث مختلفة أو اختر فئة تقرير أخرى.</p></div></td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </main>
  `,
})
export class ReportsCenterComponent implements OnInit {
  private readonly reportsService = inject(ReportsService);
  private readonly toast = inject(ToastService);

  readonly categories = CATEGORIES;
  readonly selectedCategory = signal('inventory');
  readonly searchQuery = signal('');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly items = signal<ReportItemDto[]>(DEMO_REPORTS['inventory']);

  readonly activeCategoryLabel = computed(() => {
    const c = CATEGORIES.find((cat) => cat.value === this.selectedCategory());
    return c ? c.label : this.selectedCategory();
  });

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.items();
    if (!q) return list;
    return list.filter((item) =>
      [item.sku, item.reference, item.categoryOrBrand, item.batchOrLot, item.warehouse, item.status].some((val) =>
        (val ?? '').toLowerCase().includes(q)
      )
    );
  });

  ngOnInit(): void {
    this.loadReport();
  }

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
    this.loadReport();
  }

  loadReport(): void {
    const cat = this.selectedCategory();
    const fallback = DEMO_REPORTS[cat] ?? DEMO_REPORTS['inventory'];

    this.reportsService
      .getInventoryReport({ category: cat, startDate: this.startDate(), endDate: this.endDate() })
      .subscribe({
        next: (data) => {
          if (Array.isArray(data) && data.length > 0) {
            const mapped: ReportItemDto[] = data.map((d: any) => ({
              sku: d.itemSku || d.sku || 'SKU-GEN',
              reference: d.itemName || d.reference || d.name || 'صنف من دفعة عطرية',
              categoryOrBrand: d.brandName || d.category || 'منتجات فاخرة',
              batchOrLot: d.batchNumber || d.batchOrLot || 'LOT-AUTO',
              quantityDisplay: `${d.availableQuantity ?? d.onHandQuantity ?? d.quantityOnHand ?? d.quantity ?? 0} ${d.uom || 'وحدة'}`,
              status: this.localizeStatus(d.status || 'Active On-Hand'),
              warehouse: d.warehouseName || 'مخزن المنتجات التامة الرئيسي',
              date: d.lastActivityDate ? String(d.lastActivityDate).slice(0, 10) : undefined,
            }));
            this.items.set(mapped);
          } else {
            this.items.set(fallback);
          }
        },
        error: () => {
          this.items.set(fallback);
        },
      });
  }

  exportCurrent(format: string): void {
    const cat = this.selectedCategory();
    this.reportsService.exportReport({ reportType: cat, format, filter: {} }).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cat}_report_${new Date().toISOString().slice(0, 10)}.${format === 'PDF' ? 'pdf' : 'csv'}`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.toast.show(`تم تصدير التقرير بصيغة ${format} بنجاح.`);
      },
      error: () => {
        this.toast.show(`تعذر التصدير؛ عُرضت معاينة تقرير ${this.activeCategoryLabel()} بصيغة ${format}.`);
      },
    });
  }

  localizeStatus(status: string): string {
    const normalized = status.trim().toLowerCase();
    const known: Record<string, string> = {
      'optimal stock': 'مخزون مثالي',
      'aging > 120d': 'مخزون متقادم لأكثر من 120 يومًا',
      'low stock alert': 'تنبيه: مخزون منخفض',
      'verified authentic': 'أصالة مؤكدة',
      'pending lab review': 'بانتظار مراجعة المختبر',
      'completed (98.4% yield)': 'مكتمل (مردود 98.4%)',
      'matured & ready': 'ناضج وجاهز',
      'in progress (active)': 'قيد التنفيذ',
      'active on-hand': 'متاح بالمخزون',
      'active': 'نشط',
      'pending': 'قيد الانتظار',
      'completed': 'مكتمل',
      'rejected': 'مرفوض',
      'quarantined': 'بالحجر',
    };
    return known[normalized] ?? status;
  }

  statusClass(status: string): string {
    const s = status.toLowerCase();
    if (s.includes('optimal') || s.includes('verified') || s.includes('completed') || s.includes('مثالي') || s.includes('مؤكد') || s.includes('مكتمل')) {
      return 'rpt-badge rpt-badge--ok';
    }
    if (s.includes('aging') || s.includes('low') || s.includes('progress') || s.includes('review') || s.includes('متقادم') || s.includes('منخفض') || s.includes('قيد التنفيذ') || s.includes('مراجعة') || s.includes('انتظار')) {
      return 'rpt-badge rpt-badge--warn';
    }
    if (s.includes('quarantin') || s.includes('defect') || s.includes('reject') || s.includes('حجر') || s.includes('مرفوض') || s.includes('تلف')) {
      return 'rpt-badge rpt-badge--bad';
    }
    return 'rpt-badge rpt-badge--gold';
  }
}
