import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReportsService } from './reports.service';
import { ToastService } from '../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';
import { downloadReportAsXlsx } from './xlsx-export';

interface ReportColumn { key: string; label: string; }
interface ReportDefinition {
  value: string;
  label: string;
  description: string;
  supportsDateFilter: boolean;
  columns: ReportColumn[];
  note?: string;
}
interface ReportMetric { label: string; value: string; detail: string; }
type ReportRow = Record<string, unknown>;

const REPORTS: ReportDefinition[] = [
  { value: 'inventory', label: 'المخزون المتاح', description: 'رصيد الأصناف حسب المخزن والموقع والدفعة، مع الكمية الموجودة والمحجوزة والمتاحة.', supportsDateFilter: false, columns: [
    { key: 'sku', label: 'كود الصنف' }, { key: 'itemName', label: 'اسم الصنف' }, { key: 'brandName', label: 'العلامة التجارية' },
    { key: 'warehouseName', label: 'المخزن' }, { key: 'locationCode', label: 'الموقع' }, { key: 'batchNumber', label: 'رقم الدفعة' },
    { key: 'onHandQuantity', label: 'الموجود' }, { key: 'reservedQuantity', label: 'المحجوز' }, { key: 'availableQuantity', label: 'المتاح' },
    { key: 'uom', label: 'الوحدة' }, { key: 'status', label: 'الحالة' },
  ] },
  { value: 'inventory-aging', label: 'صلاحية المنتجات', description: 'الدفعات التي لها تاريخ صلاحية، وعدد الأيام المتبقية أو المنقضية حتى تاريخ الصلاحية.', supportsDateFilter: true, note: 'الفترة المحددة بتفلتر على تاريخ الصلاحية، مش مدة بقاء الصنف في المخزن.', columns: [
    { key: 'sku', label: 'كود الصنف' }, { key: 'itemName', label: 'اسم الصنف' }, { key: 'batchNumber', label: 'رقم الدفعة' },
    { key: 'expiryDate', label: 'تاريخ الصلاحية' }, { key: 'daysUntilExpiry', label: 'أيام حتى الصلاحية' },
    { key: 'quantity', label: 'الكمية' }, { key: 'warehouseName', label: 'المخزن' }, { key: 'riskLevel', label: 'مستوى التنبيه' },
  ] },
  { value: 'brand', label: 'المنتجات الأصلية', description: 'عدد العلامات التجارية والأصناف المسجلة لكل علامة.', supportsDateFilter: false, note: 'التقرير الحالي يعرض بيانات العلامة والأصناف المرتبطة بها، لكنه لا يثبت أصالة المنتج أو يراجع مستندات التوريد.', columns: [
    { key: 'brandName', label: 'العلامة التجارية' }, { key: 'countryOfOrigin', label: 'بلد المنشأ' }, { key: 'totalItems', label: 'عدد الأصناف' },
  ] },
  { value: 'inbound', label: 'الاستلام وفروق الكميات', description: 'إشعارات الاستلام، الكميات المتوقعة والمستلمة، والفرق المسجل في كل استلام.', supportsDateFilter: true, note: 'حالة فحص الجودة لا تظهر هنا؛ مصدر التقرير الحالي لا يربطها بنتائج فحص معتمدة.', columns: [
    { key: 'asnNumber', label: 'إشعار الشحن' }, { key: 'grnNumber', label: 'إشعار الاستلام' }, { key: 'supplierName', label: 'المورد' },
    { key: 'receivedDate', label: 'تاريخ الاستلام' }, { key: 'expectedQty', label: 'المتوقع' }, { key: 'receivedQty', label: 'المستلم' },
    { key: 'varianceQty', label: 'الفرق' }, { key: 'variancePercent', label: 'نسبة الفرق' },
  ] },
  { value: 'outbound', label: 'طلبات الصرف والشحن', description: 'الطلبات والعملاء وحالة الطلب وعدد البنود المطلوبة.', supportsDateFilter: true, note: 'بيانات الالتقاط والشحن الفعلي غير معروضة لأنها غير موثقة في مصدر التقرير الحالي.', columns: [
    { key: 'orderNumber', label: 'رقم الطلب' }, { key: 'customerName', label: 'العميل' }, { key: 'orderDate', label: 'تاريخ الطلب' },
    { key: 'fulfillmentStatus', label: 'حالة الطلب' }, { key: 'orderedLines', label: 'بنود مطلوبة' },
  ] },
  { value: 'transfers', label: 'نقل البضاعة بين المخازن', description: 'حركات النقل بين المخازن، وجهة النقل، الحالة والفرق المسجل.', supportsDateFilter: true, columns: [
    { key: 'transferNumber', label: 'رقم التحويل' }, { key: 'sourceWarehouse', label: 'من مخزن' }, { key: 'destinationWarehouse', label: 'إلى مخزن' },
    { key: 'status', label: 'الحالة' }, { key: 'totalQuantity', label: 'الكمية المحولة' }, { key: 'varianceQuantity', label: 'فرق الكمية' }, { key: 'createdAt', label: 'التاريخ' },
  ] },
  { value: 'perfume-ops', label: 'عمليات تعبئة العطور', description: 'أوامر التعبئة، كمية الزيت المستخدمة، الناتج، الفاقد ونسبة الفاقد.', supportsDateFilter: true, columns: [
    { key: 'operationType', label: 'نوع العملية' }, { key: 'referenceNumber', label: 'رقم العملية' }, { key: 'sourceSku', label: 'كود الصنف المصدر' },
    { key: 'sourceQuantity', label: 'الكمية المستخدمة' }, { key: 'outputQuantity', label: 'الناتج' }, { key: 'lossQuantity', label: 'الفاقد' },
    { key: 'lossPercentage', label: 'نسبة الفاقد' }, { key: 'executedAt', label: 'تاريخ التنفيذ' },
  ] },
  { value: 'warehouse', label: 'إشغال المخازن', description: 'عدد المواقع التخزينية المشغولة وإجمالي المواقع ونسبة الإشغال لكل مخزن.', supportsDateFilter: false, note: 'التحليل هنا عن إشغال المواقع فقط؛ قراءات الحرارة والرطوبة والاستثناءات غير متاحة من مصدر فعلي.', columns: [
    { key: 'warehouseName', label: 'المخزن' }, { key: 'totalLocations', label: 'إجمالي المواقع' },
    { key: 'occupiedLocations', label: 'المواقع المشغولة' }, { key: 'utilizationPercentage', label: 'نسبة الإشغال' },
  ] },
  { value: 'counting', label: 'نتائج الجرد', description: 'عمليات الجرد، عدد الأصناف التي تم عدّها، الفروقات ودقة الجرد.', supportsDateFilter: true, columns: [
    { key: 'countNumber', label: 'رقم الجرد' }, { key: 'warehouseName', label: 'المخزن' }, { key: 'countType', label: 'نطاق الجرد' },
    { key: 'totalItemsCounted', label: 'أصناف تم عدّها' }, { key: 'discrepancyCount', label: 'عدد الفروقات' },
    { key: 'inventoryAccuracyRate', label: 'دقة الجرد' }, { key: 'completedAt', label: 'تاريخ الإكمال' },
  ] },
  { value: 'labor', label: 'نشاط العاملين', description: 'قائمة أسماء المستخدمين المسجلين في النظام.', supportsDateFilter: false, note: 'تفاصيل الإنتاجية والوقت والدقة لا تأتي حاليًا من مصدر تشغيل فعلي، لذلك لا يتم عرضها كمؤشرات.', columns: [
    { key: 'employeeName', label: 'اسم المستخدم' },
  ] },
];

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
.reports-action:disabled { opacity: .55; cursor: not-allowed; transform: none; }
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
.rpt-table__filters th { padding: 7px 9px; background: #fff; }
.rpt-column-filter { width: 100%; min-width: 100px; min-height: 34px; box-sizing: border-box; padding: 0 8px; border: 1px solid #e7e5e4; border-radius: 7px; color: #292524; background: #fff; font: inherit; font-size: 11px; }
.rpt-column-filter:focus { outline: none; border-color: #8a6d3b; box-shadow: 0 0 0 2px rgba(138,109,59,.12); }
.rpt-clear-filters { padding: 0; border: 0; color: #8a6d3b; background: transparent; font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.rpt-clear-filters:disabled { color: #a8a29e; cursor: default; }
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
.rpt-insights { display: grid; gap: 12px; }
.rpt-insights__grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.rpt-insight { min-width: 0; padding: 15px 17px; border: 1px solid #e7e5e4; border-radius: 13px; background: #fff; }
.rpt-insight__label { color: #78716c; font-size: 11px; font-weight: 700; }
.rpt-insight__value { margin-top: 7px; color: #1c1917; font-size: 21px; font-weight: 800; font-variant-numeric: tabular-nums; }
.rpt-insight__detail { margin-top: 4px; color: #a8a29e; font-size: 10px; line-height: 1.5; }
.rpt-report-note { padding: 12px 15px; border: 1px solid #eadfca; border-radius: 11px; color: #705524; background: #faf7f0; font-size: 12px; line-height: 1.65; }
.rpt-state { padding: 42px 20px; color: #78716c; text-align: center; }
.rpt-state--error { color: #9f2d20; }
.rpt-state__title { margin: 0; color: #292524; font-size: 14px; font-weight: 750; }
.rpt-state__copy { margin: 6px 0 0; font-size: 12px; }
@media (max-width: 1000px) { .rpt-insights__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .rpt-insights__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .rpt-insight { padding: 12px; } .rpt-insight__value { font-size: 17px; } }
@media print { .reports-hero__actions, .rpt-category-grid, .rpt-filter-panel, .reports-overview, .reports-section-head, .rpt-table__filters { display: none !important; } .reports-page { gap: 10px; } .reports-hero { color: #111; background: #fff; box-shadow: none; padding: 0; } .reports-hero__title, .reports-hero__subtitle { color: #111; } .rpt-table { min-width: 0; } }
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
          <p class="reports-hero__subtitle">اختر نوع التقرير لعرض بياناته الفعلية وتحليلاتها، ثم نزّل النتائج أو اطبعها.</p>
        </div>
        <div class="reports-hero__actions">
          <a class="reports-action" routerLink="/reports/kpi-dashboard">لوحة مؤشرات الأداء <span aria-hidden="true">↗</span></a>
          <button type="button" class="reports-action" [disabled]="isLoading() || hasUnappliedDateFilters() || filteredItems().length === 0" (click)="exportCurrent()">تنزيل Excel</button>
          <button type="button" class="reports-action reports-action--gold" [disabled]="isLoading() || hasUnappliedDateFilters()" (click)="printReport()">طباعة / حفظ PDF</button>
        </div>
      </header>

      <section class="reports-overview" aria-label="ملخص التقرير الحالي">
        <article class="reports-overview__card"><div class="reports-overview__label">التقرير الحالي</div><div class="reports-overview__value reports-overview__value--accent">{{ activeReport().label }}</div><div class="reports-overview__sub">{{ activeReport().description }}</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">السجلات المحمّلة</div><div class="reports-overview__value">{{ items().length }}</div><div class="reports-overview__sub">من بيانات التقرير الفعلية</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">حالة البيانات</div><div class="reports-overview__value">{{ isLoading() ? 'جاري التحميل' : loadError() ? 'تعذر التحميل' : 'محدّثة' }}</div><div class="reports-overview__sub">{{ isLoading() ? 'يتم جلب سجلات التقرير' : 'آخر نتيجة من خدمة التقارير' }}</div></article>
        <article class="reports-overview__card"><div class="reports-overview__label">طريقة التحليل</div><div class="reports-overview__value">مباشر</div><div class="reports-overview__sub">المؤشرات محسوبة من السجلات المعروضة</div></article>
      </section>

      <section aria-labelledby="report-categories-title">
        <div class="reports-section-head">
          <div><h2 class="reports-section-head__title" id="report-categories-title">تصفح فئات التقارير</h2><p class="reports-section-head__sub">اختار التقرير المناسب، وكل فئة بتعرض بيانات وتحليلات مختلفة.</p></div>
        </div>
        <div class="rpt-category-grid" role="group" aria-label="فئات التقارير">
          @for (report of categories; track report.value) {
            <button type="button" class="rpt-category" [class.rpt-category--active]="selectedCategory() === report.value" [attr.aria-pressed]="selectedCategory() === report.value" (click)="selectCategory(report.value)">
              <span class="rpt-category__label">{{ report.label }}</span><span class="rpt-category__count">{{ selectedCategory() === report.value ? 'محدد' : 'عرض' }}</span>
            </button>
          }
        </div>
      </section>

      <section class="rpt-filter-panel" aria-labelledby="report-filters-title">
        <div class="rpt-filter-panel__head"><div><h2 class="rpt-filter-panel__title" id="report-filters-title">تصفية التقرير</h2><span class="rpt-filter-panel__hint">فلتر أي عمود من صف الفلاتر أعلى الجدول؛ يتم تحميل حتى ٥٬٠٠٠ سجل لكل تقرير.</span></div><button type="button" class="rpt-clear-filters" [disabled]="!hasSearchFilters()" (click)="clearSearchFilters()">مسح فلاتر البحث والأعمدة</button></div>
        <div class="rpt-controls">
          <div class="rpt-field">
            <label class="rpt-field__label" for="report-search">بحث سريع في كل الأعمدة</label>
            <input id="report-search" class="rpt-input pp-input" [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" placeholder="ابحث في بيانات التقرير" aria-label="تصفية سجلات التقرير" />
          </div>
          @if (activeReport().supportsDateFilter) {
            <div class="rpt-field"><label class="rpt-field__label" for="report-start-date">من تاريخ</label><input id="report-start-date" type="date" class="rpt-input pp-input" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" /></div>
            <div class="rpt-field"><label class="rpt-field__label" for="report-end-date">لحد تاريخ</label><input id="report-end-date" type="date" class="rpt-input pp-input" [ngModel]="endDate()" (ngModelChange)="endDate.set($event)" /></div>
          }
          <button type="button" class="rpt-controls__submit" [disabled]="isLoading()" (click)="loadReport()">{{ isLoading() ? 'جاري التحميل…' : 'عرض التقرير' }} <span aria-hidden="true">→</span></button>
        </div>
      </section>

      <section class="rpt-insights" aria-labelledby="report-analysis-title">
        <div class="reports-section-head"><div><h2 class="reports-section-head__title" id="report-analysis-title">تحليل سريع</h2><p class="reports-section-head__sub">ملخص محسوب من النتائج الحالية، من غير أرقام افتراضية.</p></div></div>
        @if (isLoading()) {
          <div class="rpt-report-note">بنحسب التحليل بعد ما السجلات تتحمل.</div>
        } @else if (loadError()) {
          <div class="rpt-report-note">التحليل مش متاح لحد ما التقرير يتحمّل بنجاح.</div>
        } @else {
          <div class="rpt-insights__grid">
            @for (metric of analysisMetrics(); track metric.label) {
              <article class="rpt-insight"><div class="rpt-insight__label">{{ metric.label }}</div><div class="rpt-insight__value">{{ metric.value }}</div><div class="rpt-insight__detail">{{ metric.detail }}</div></article>
            }
          </div>
        }
        @if (activeReport().note) { <div class="rpt-report-note">{{ activeReport().note }}</div> }
      </section>

      <section class="rpt-results" aria-labelledby="report-results-title">
        <div class="rpt-results__head">
          <div><h2 class="rpt-results__title" id="report-results-title">{{ activeReport().label }}</h2><div class="rpt-results__meta">{{ activeReport().description }}</div></div>
          <span class="rpt-results__count"><strong>{{ filteredItems().length }}</strong> سجل ظاهر</span>
        </div>
        <div class="rpt-table-wrap">
          <table class="rpt-table">
            <caption class="visually-hidden">سجلات تقرير {{ activeReport().label }}</caption>
            <thead>
              <tr>@for (column of activeReport().columns; track column.key) { <th scope="col">{{ column.label }}</th> }</tr>
              <tr class="rpt-table__filters">@for (column of activeReport().columns; track column.key) { <th><input class="rpt-column-filter" type="search" [value]="columnFilters()[column.key] || ''" (input)="setColumnFilter(column.key, $any($event.target).value)" [attr.aria-label]="'تصفية حسب ' + column.label" [placeholder]="'تصفية ' + column.label" /></th> }</tr>
            </thead>
            <tbody>
              @if (isLoading()) {
                <tr><td [attr.colspan]="activeReport().columns.length"><div class="rpt-state"><h3 class="rpt-state__title">جاري تحميل التقرير</h3><p class="rpt-state__copy">بنجيب أحدث السجلات من النظام.</p></div></td></tr>
              } @else if (loadError()) {
                <tr><td [attr.colspan]="activeReport().columns.length"><div class="rpt-state rpt-state--error"><h3 class="rpt-state__title">{{ loadError() }}</h3><p class="rpt-state__copy">راجع الاتصال وحاول تحميل التقرير تاني.</p></div></td></tr>
              } @else {
                @for (row of filteredItems(); track $index) {
                  <tr>@for (column of activeReport().columns; track column.key) { <td>{{ formatCell(row[column.key], column.key) }}</td> }</tr>
                } @empty {
                  <tr><td [attr.colspan]="activeReport().columns.length"><div class="rpt-empty"><div class="rpt-empty__mark" aria-hidden="true">⌕</div><h3 class="rpt-empty__title">مفيش سجلات مطابقة</h3><p class="rpt-empty__copy">جرّب تغيّر البحث العام أو فلتر العمود أو الفترة الزمنية. مش هنعرض بيانات تجريبية بدل البيانات الفعلية.</p></div></td></tr>
                }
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

  readonly categories = REPORTS;
  readonly selectedCategory = signal('inventory');
  readonly searchQuery = signal('');
  readonly columnFilters = signal<Record<string, string>>({});
  readonly startDate = signal('');
  readonly appliedDates = signal({ startDate: '', endDate: '' });
  readonly endDate = signal('');
  readonly items = signal<ReportRow[]>([]);
  readonly isLoading = signal(false);
  readonly loadError = signal('');

  readonly activeReport = computed(() => REPORTS.find((report) => report.value === this.selectedCategory()) ?? REPORTS[0]!);
  readonly hasUnappliedDateFilters = computed(() => {
    const applied = this.appliedDates();
    return this.activeReport().supportsDateFilter && (applied.startDate !== this.startDate() || applied.endDate !== this.endDate());
  });
  readonly filteredItems = computed(() => {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    const filters = this.columnFilters();
    return this.items().filter((row) => {
      if (query && !Object.values(row).some((value) => String(value ?? '').toLocaleLowerCase().includes(query))) return false;
      return this.activeReport().columns.every((column) => {
        const columnQuery = (filters[column.key] ?? '').trim().toLocaleLowerCase();
        if (!columnQuery) return true;
        const value = row[column.key];
        const raw = String(value ?? '').toLocaleLowerCase();
        const displayed = this.formatCell(value, column.key).toLocaleLowerCase();
        return raw.includes(columnQuery) || displayed.includes(columnQuery);
      });
    });
  });
  readonly analysisMetrics = computed(() => this.isLoading() || this.loadError() ? [] : this.buildAnalysis(this.selectedCategory(), this.filteredItems()));

  ngOnInit(): void { this.loadReport(); }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.searchQuery.set('');
    this.columnFilters.set({});
    this.startDate.set('');
    this.endDate.set('');
    this.loadReport();
  }

  loadReport(): void {
    const report = this.activeReport();
    this.isLoading.set(true);
    this.loadError.set('');
    this.items.set([]);
    this.appliedDates.set({ startDate: this.startDate(), endDate: this.endDate() });
    const filters: Record<string, string | number> = { pageSize: 5000 };
    if (report.supportsDateFilter) {
      if (this.startDate()) filters['startDate'] = this.startDate();
      if (this.endDate()) filters['endDate'] = this.endDate();
    }
    this.reportsService.getReport(report.value, filters).subscribe({
      next: (data) => {
        this.items.set(Array.isArray(data) ? data as ReportRow[] : []);
        this.isLoading.set(false);
      },
      error: () => {
        this.items.set([]);
        this.loadError.set('تعذر تحميل التقرير من النظام.');
        this.isLoading.set(false);
      },
    });
  }

  private buildAnalysis(category: string, rows: ReportRow[]): ReportMetric[] {
    const number = (row: ReportRow, key: string): number => {
      const value = Number(row[key] ?? 0);
      return Number.isFinite(value) ? value : 0;
    };
    const count = (predicate: (row: ReportRow) => boolean) => rows.filter(predicate).length;
    const total = (label: string, detail: string, value = rows.length): ReportMetric => ({ label, value: this.formatNumber(value), detail });
    switch (category) {
      case 'inventory':
        return [total('سجلات الرصيد', 'كل سجل لصنف في موقع أو دفعة'), total('لها رصيد متاح', 'سجلات الكمية المتاحة فيها أكبر من صفر', count((r) => number(r, 'availableQuantity') > 0)), total('من غير رصيد متاح', 'سجلات الكمية المتاحة فيها صفر', count((r) => number(r, 'availableQuantity') <= 0))];
      case 'inventory-aging':
        return [total('دفعات بالصلاحية', 'عدد الدفعات اللي لها تاريخ صلاحية'), total('منتهية الصلاحية', 'تاريخ الصلاحية عدى', count((r) => number(r, 'daysUntilExpiry') < 0)), total('هتنتهي خلال 60 يوم', 'من النهارده لحد 60 يوم', count((r) => number(r, 'daysUntilExpiry') >= 0 && number(r, 'daysUntilExpiry') <= 60))];
      case 'brand':
        return [total('علامات تجارية', 'عدد العلامات الظاهرة'), total('أصناف مسجلة', 'إجمالي الأصناف المرتبطة بالعلامات', rows.reduce((sum, r) => sum + number(r, 'totalItems'), 0))];
      case 'inbound': {
        const withVariance = count((r) => number(r, 'varianceQty') !== 0);
        const averageVariance = rows.length ? rows.reduce((sum, r) => sum + number(r, 'variancePercent'), 0) / rows.length : 0;
        return [total('إشعارات استلام', 'عدد عمليات الاستلام الظاهرة'), total('فيها فرق كميات', 'استلامات الفرق المسجل فيها مش صفر', withVariance), { label: 'متوسط نسبة الفرق', value: `${this.formatNumber(averageVariance)}%`, detail: 'متوسط النسبة المسجلة في إشعارات الاستلام' }];
      }
      case 'outbound':
        return [total('طلبات', 'عدد الطلبات الظاهرة'), total('بنود مطلوبة', 'إجمالي البنود المسجلة على الطلبات', rows.reduce((sum, r) => sum + number(r, 'orderedLines'), 0)), total('حالات الطلب', 'عدد الحالات المختلفة', new Set(rows.map((r) => String(r['fulfillmentStatus'] ?? '').trim()).filter(Boolean)).size)];
      case 'transfers':
        return [total('تحويلات', 'عدد التحويلات الظاهرة'), total('فيها فرق كمية', 'تحويلات الفرق المسجل فيها مش صفر', count((r) => number(r, 'varianceQuantity') !== 0)), total('حالات مختلفة', 'عدد حالات التحويل الظاهرة', new Set(rows.map((r) => String(r['status'] ?? '').trim()).filter(Boolean)).size)];
      case 'perfume-ops': {
        const averageLoss = rows.length ? rows.reduce((sum, r) => sum + number(r, 'lossPercentage'), 0) / rows.length : 0;
        return [total('عمليات تعبئة', 'عدد العمليات الظاهرة'), total('فيها فاقد', 'عمليات كمية الفاقد فيها أكبر من صفر', count((r) => number(r, 'lossQuantity') > 0)), { label: 'متوسط نسبة الفاقد', value: `${this.formatNumber(averageLoss)}%`, detail: 'متوسط نسبة الفاقد المسجلة في العمليات' }];
      }
      case 'warehouse': {
        const totalLocations = rows.reduce((sum, r) => sum + number(r, 'totalLocations'), 0);
        const occupied = rows.reduce((sum, r) => sum + number(r, 'occupiedLocations'), 0);
        const utilization = totalLocations ? occupied / totalLocations * 100 : 0;
        return [total('مخازن', 'عدد المخازن الظاهرة'), total('مواقع تخزين', 'إجمالي المواقع المسجلة', totalLocations), total('مواقع مشغولة', 'المواقع المصنفة كمشغولة', occupied), { label: 'إشغال إجمالي', value: `${this.formatNumber(utilization)}%`, detail: 'المواقع المشغولة من إجمالي المواقع' }];
      }
      case 'counting': {
        const averageAccuracy = rows.length ? rows.reduce((sum, r) => sum + number(r, 'inventoryAccuracyRate'), 0) / rows.length : 0;
        return [total('عمليات جرد', 'عدد عمليات الجرد الظاهرة'), total('أصناف تم عدّها', 'إجمالي الأصناف المسجلة في عمليات الجرد', rows.reduce((sum, r) => sum + number(r, 'totalItemsCounted'), 0)), total('فروقات مسجلة', 'إجمالي الفروقات المسجلة', rows.reduce((sum, r) => sum + number(r, 'discrepancyCount'), 0)), { label: 'متوسط دقة الجرد', value: `${this.formatNumber(averageAccuracy)}%`, detail: 'متوسط الدقة المسجلة في عمليات الجرد' }];
      }
      case 'labor':
        return [total('سجلات مستخدمين', 'عدد الأسماء اللي رجعت من خدمة التقرير')];
      default:
        return [total('سجلات التقرير', 'عدد السجلات الظاهرة')];
    }
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 }).format(Number.isFinite(value) ? value : 0);
  }

  formatCell(value: unknown, key: string): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'number') {
      const formatted = this.formatNumber(value);
      return /percent|rate/i.test(key) ? `${formatted}%` : formatted;
    }
    if (/date|at$/i.test(key)) {
      const date = new Date(String(value));
      if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
    }
    return this.localizeStatus(String(value));
  }

  private localizeStatus(value: string): string {
    const key = value.trim().toLowerCase();
    const labels: Record<string, string> = {
      'expired': 'منتهي الصلاحية', 'critical (<60d)': 'حرج: أقل من 60 يوم', 'medium (<180d)': 'تنبيه: أقل من 180 يوم', 'low': 'منخفض',
      'accepted': 'مقبول', 'completed': 'مكتمل', 'inprogress': 'قيد التنفيذ', 'in progress': 'قيد التنفيذ', 'pending': 'قيد الانتظار',
      'rejected': 'مرفوض', 'cancelled': 'ملغي', 'canceled': 'ملغي', 'good': 'سليم', 'quarantined': 'بالحجر',
      'unknown': 'غير محدد', 'n/a': 'غير محدد', 'uncategorized': 'غير مصنف', 'not recorded': 'غير مسجل', 'direct': 'استلام مباشر', 'b2b customer': 'عميل غير محدد', 'source': 'مصدر غير محدد', 'dest': 'وجهة غير محددة',
    };
    return labels[key] ?? value;
  }

  hasSearchFilters(): boolean {
    return !!this.searchQuery().trim() || Object.values(this.columnFilters()).some((value) => !!value.trim());
  }

  setColumnFilter(key: string, value: string): void {
    this.columnFilters.update((filters) => ({ ...filters, [key]: value }));
  }

  clearSearchFilters(): void {
    this.searchQuery.set('');
    this.columnFilters.set({});
  }

  exportCurrent(): void {
    if (this.hasUnappliedDateFilters()) {
      this.toast.show('اضغط «عرض التقرير» لتطبيق الفترة قبل التصدير.');
      return;
    }
    const report = this.activeReport();
    try {
      downloadReportAsXlsx(
        report.label,
        report.columns,
        this.filteredItems(),
        `${report.value}_report_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
      this.toast.show(`تم تنزيل تقرير ${report.label} بصيغة Excel.`);
    } catch {
      this.toast.show(`تعذر تجهيز ملف Excel لتقرير ${report.label}.`);
    }
  }

  printReport(): void {
    if (this.hasUnappliedDateFilters()) {
      this.toast.show('اضغط «عرض التقرير» لتطبيق الفترة قبل الطباعة.');
      return;
    }
    window.print();
  }
}
