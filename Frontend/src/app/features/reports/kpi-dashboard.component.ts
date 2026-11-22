import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReportsService } from './reports.service';
import { ToastService } from '../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

type KpiField =
  | 'inventoryAccuracyRate'
  | 'orderFulfillmentRate'
  | 'pickingAccuracyRate'
  | 'spaceUtilizationRate'
  | 'averagePutawayMinutes'
  | 'decantingYieldRate'
  | 'damageRate';

interface KpiCard {
  field: KpiField;
  label: string;
  unit: string;
  target: number;
  isLowerBetter?: boolean;
  benchmarkText: string;
}

const LOCAL_STYLES = `
:host { display: block; color: #1c1917; }
.kpi-page { display: grid; gap: 24px; padding-bottom: 24px; }
.kpi-hero { position: relative; overflow: hidden; display: flex; justify-content: space-between; align-items: flex-end; gap: 28px; flex-wrap: wrap; padding: 30px 32px; border-radius: 20px; color: #fff; background: radial-gradient(circle at 83% 20%, rgba(201,169,97,.2), transparent 28%), linear-gradient(120deg, #111827 0%, #1f2937 68%, #302719 100%); box-shadow: 0 16px 40px rgba(15,23,42,.12); }
.kpi-hero__copy { position: relative; z-index: 1; max-width: 760px; }
.kpi-hero__eyebrow { display: flex; align-items: center; gap: 9px; margin-bottom: 10px; color: #e0c17d; font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.kpi-hero__dot { width: 7px; height: 7px; border-radius: 50%; background: #d6b35d; box-shadow: 0 0 0 4px rgba(214,179,93,.15); }
.kpi-hero__title { margin: 0; color: #fff; font-size: clamp(24px, 3vw, 34px); line-height: 1.15; letter-spacing: -.03em; }
.kpi-hero__subtitle { max-width: 720px; margin: 11px 0 0; color: #cbd5e1; font-size: 14px; line-height: 1.7; }
.kpi-hero__actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 9px; }
.kpi-action { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 15px; border: 1px solid rgba(255,255,255,.2); border-radius: 10px; font: inherit; font-size: 13px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; transition: transform .15s ease, background .15s ease, border-color .15s ease; }
.kpi-action:hover { transform: translateY(-1px); }
.kpi-action--quiet { color: #f8fafc; background: rgba(255,255,255,.07); }
.kpi-action--quiet:hover { background: rgba(255,255,255,.13); }
.kpi-action--gold { color: #201b11; border-color: #e0c17d; background: #e0c17d; }
.kpi-action--gold:hover { background: #efd28f; border-color: #efd28f; }
.kpi-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.kpi-summary__card { min-width: 0; display: flex; align-items: center; gap: 14px; padding: 18px; background: #fff; border: 1px solid #e7e5e4; border-radius: 14px; box-shadow: 0 4px 14px rgba(15,23,42,.035); }
.kpi-summary__mark { flex: 0 0 42px; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; color: #80632c; background: #faf5e8; font-size: 13px; font-weight: 800; letter-spacing: -.04em; }
.kpi-summary__label { color: #78716c; font-size: 11px; font-weight: 700; line-height: 1.4; }
.kpi-summary__value { margin-top: 5px; color: #1c1917; font-size: clamp(20px, 2vw, 26px); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.kpi-summary__value--gold { color: #8a6d3b; }
.kpi-summary__value--green { color: #047857; }
.kpi-section { display: grid; gap: 14px; }
.kpi-section__head { display: flex; justify-content: space-between; align-items: end; gap: 14px; flex-wrap: wrap; }
.kpi-section__kicker { margin: 0 0 5px; color: #8a6d3b; font-size: 10px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.kpi-section__title { margin: 0; color: #1c1917; font-size: 19px; font-weight: 750; letter-spacing: -.02em; }
.kpi-section__note { margin: 0; color: #78716c; font-size: 12px; }
.kpi-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.kpi-board--secondary { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.kpi-card { display: grid; gap: 18px; min-width: 0; padding: 18px; background: #fff; border: 1px solid #e7e5e4; border-radius: 14px; box-shadow: 0 4px 14px rgba(15,23,42,.035); transition: border-color .15s ease, transform .15s ease, box-shadow .15s ease; }
.kpi-card:hover { transform: translateY(-2px); border-color: #d4c49e; box-shadow: 0 10px 24px rgba(15,23,42,.07); }
.kpi-card__top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.kpi-card__index { color: #a8a29e; font-size: 10px; font-weight: 800; letter-spacing: .1em; }
.kpi-card__status { display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 999px; color: #047857; background: #ecfdf5; font-size: 10px; font-weight: 800; white-space: nowrap; }
.kpi-card__status::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.kpi-card__status--review { color: #b45309; background: #fffbeb; }
.kpi-card__label { margin-top: 13px; color: #57534e; font-size: 12px; font-weight: 650; line-height: 1.45; }
.kpi-card__val { margin-top: 7px; color: #1c1917; font-size: 30px; font-weight: 800; line-height: 1.05; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.kpi-card__unit { margin-inline-start: 3px; color: #8a6d3b; font-size: 14px; font-weight: 700; letter-spacing: 0; }
.kpi-card__meter { height: 7px; width: 100%; overflow: hidden; border-radius: 999px; background: #f1f0ed; }
.kpi-card__meter-bar { height: 100%; border-radius: inherit; background: linear-gradient(90deg, #b99a58, #e0c17d); transition: width .3s ease; }
.kpi-card__meter-bar--ok { background: linear-gradient(90deg, #059669, #34d399); }
.kpi-card__meter-bar--warn { background: linear-gradient(90deg, #d97706, #fbbf24); }
.kpi-card__benchmark { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 8px; color: #78716c; font-size: 11px; }
.kpi-card__benchmark strong { color: #57534e; font-weight: 700; }
.kpi-table-panel { overflow: hidden; background: #fff; border: 1px solid #e7e5e4; border-radius: 15px; box-shadow: 0 4px 14px rgba(15,23,42,.035); }
.kpi-table-panel__head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 18px 20px; border-bottom: 1px solid #eeeae4; }
.kpi-table-panel__title { margin: 0; color: #1c1917; font-size: 15px; font-weight: 750; }
.kpi-table-panel__sub { margin: 4px 0 0; color: #78716c; font-size: 12px; }
.kpi-table-wrap { overflow-x: auto; }
.kpi-table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 12px; }
.kpi-table th { padding: 12px 16px; text-align: start; color: #78716c; background: #fafaf9; border-bottom: 1px solid #e7e5e4; font-size: 10px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
.kpi-table td { padding: 14px 16px; color: #44403c; border-bottom: 1px solid #f1efec; vertical-align: middle; }
.kpi-table tbody tr:last-child td { border-bottom: 0; }
.kpi-table tbody tr:hover { background: #fdfcf9; }
.kpi-table__zone { color: #1c1917; font-weight: 750; }
.kpi-table__detail { display: block; margin-top: 3px; color: #78716c; font-size: 11px; font-weight: 400; }
.kpi-table__metric { color: #1c1917; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.kpi-table__badge { display: inline-flex; padding: 5px 9px; border-radius: 999px; color: #047857; background: #ecfdf5; font-size: 10px; font-weight: 800; white-space: nowrap; }
.kpi-table__badge--warn { color: #b45309; background: #fffbeb; }
@media (max-width: 1100px) { .kpi-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); } .kpi-board { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .kpi-page { gap: 18px; } .kpi-hero { padding: 22px 20px; border-radius: 16px; } .kpi-hero__actions { width: 100%; } .kpi-action { flex: 1; } .kpi-summary { grid-template-columns: 1fr 1fr; gap: 9px; } .kpi-summary__card { gap: 9px; padding: 13px 11px; } .kpi-summary__mark { width: 34px; height: 34px; flex-basis: 34px; border-radius: 10px; font-size: 11px; } .kpi-summary__label { font-size: 10px; } .kpi-summary__value { font-size: 20px; } .kpi-board, .kpi-board--secondary { grid-template-columns: 1fr; } .kpi-card { padding: 16px; } .kpi-section__title { font-size: 17px; } .kpi-table-panel__head { padding: 15px; } }
`;

@Component({
  selector: 'app-kpi-dashboard',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <main class="kpi-page" dir="rtl">
      <header class="kpi-hero">
        <div class="kpi-hero__copy">
          <div class="kpi-hero__eyebrow"><span class="kpi-hero__dot"></span> لوحة متابعة الإدارة · مؤشرات الأداء التشغيلية</div>
          <h1 class="kpi-hero__title">لوحة مؤشرات أداء المستودع</h1>
          <p class="kpi-hero__subtitle">نظرة واضحة على دقة المخزون وتنفيذ الطلبات وسعة المستودع وكفاءة المناولة.</p>
        </div>
        <div class="kpi-hero__actions">
          <a class="kpi-action kpi-action--quiet" routerLink="/reports">كل التقارير <span aria-hidden="true">↗</span></a>
          <button type="button" class="kpi-action kpi-action--gold" (click)="reload()"><span aria-hidden="true">↻</span> تحديث المؤشرات</button>
        </div>
      </header>

      <section class="kpi-summary" aria-label="نظرة عامة على المؤشرات">
        <article class="kpi-summary__card">
          <div class="kpi-summary__mark" aria-hidden="true">OHI</div>
          <div><div class="kpi-summary__label">مؤشر الكفاءة التشغيلية</div><div class="kpi-summary__value kpi-summary__value--green">98.7%</div></div>
        </article>
        <article class="kpi-summary__card">
          <div class="kpi-summary__mark" aria-hidden="true">INV</div>
          <div><div class="kpi-summary__label">دقة المخزون</div><div class="kpi-summary__value kpi-summary__value--gold">{{ kpis().inventoryAccuracyRate || 99.4 }}%</div></div>
        </article>
        <article class="kpi-summary__card">
          <div class="kpi-summary__mark" aria-hidden="true">OTIF</div>
          <div><div class="kpi-summary__label">معدل التسليم في الموعد وبالكامل</div><div class="kpi-summary__value">{{ kpis().orderFulfillmentRate || 98.2 }}%</div></div>
        </article>
        <article class="kpi-summary__card">
          <div class="kpi-summary__mark" aria-hidden="true">YLD</div>
          <div><div class="kpi-summary__label">مردود عمليات التعبئة</div><div class="kpi-summary__value kpi-summary__value--green">{{ kpis().decantingYieldRate || 97.8 }}%</div></div>
        </article>
      </section>

      <section class="kpi-section" aria-labelledby="core-kpis-title">
        <div class="kpi-section__head">
          <div><p class="kpi-section__kicker">مستهدفات الأداء</p><h2 class="kpi-section__title" id="core-kpis-title">المؤشرات التشغيلية الأساسية</h2></div>
          <p class="kpi-section__note">قارن النتائج الحالية بالمستهدف المحدد لكل مؤشر.</p>
        </div>
        <div class="kpi-board">
          @for (c of primaryCards; track c.field) {
            <article class="kpi-card">
              <div>
                <div class="kpi-card__top"><span class="kpi-card__index">مؤشر أساسي</span><span class="kpi-card__status" [class.kpi-card__status--review]="!isTargetMet(c)">{{ isTargetMet(c) ? 'ضمن المستهدف' : 'بحاجة إلى مراجعة' }}</span></div>
                <div class="kpi-card__label">{{ c.label }}</div>
                <div class="kpi-card__val">{{ valueOf(c) | number:'1.1-2' }}<span class="kpi-card__unit">{{ c.unit }}</span></div>
              </div>
              <div>
                <div class="kpi-card__meter" role="progressbar" [attr.aria-valuenow]="progressOf(c)" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="c.label + ' نسبة الإنجاز'">
                  <div class="kpi-card__meter-bar" [class.kpi-card__meter-bar--ok]="isTargetMet(c)" [class.kpi-card__meter-bar--warn]="!isTargetMet(c)" [style.width.%]="progressOf(c)"></div>
                </div>
                <div class="kpi-card__benchmark"><span>المستهدف <strong>{{ c.benchmarkText }}</strong></span><span>{{ isTargetMet(c) ? 'تم تحقيقه' : 'أقل من المستهدف' }}</span></div>
              </div>
            </article>
          }
        </div>
      </section>

      <section class="kpi-section" aria-labelledby="handling-kpis-title">
        <div class="kpi-section__head">
          <div><p class="kpi-section__kicker">تنفيذ المستودع</p><h2 class="kpi-section__title" id="handling-kpis-title">دقة المناولة وتنفيذ الطلبات</h2></div>
          <p class="kpi-section__note">مؤشرات مستوى الخدمة وحركة المخزون والعناية بالمنتجات.</p>
        </div>
        <div class="kpi-board kpi-board--secondary">
          @for (c of secondaryCards; track c.field) {
            <article class="kpi-card">
              <div>
                <div class="kpi-card__top"><span class="kpi-card__index">مؤشر تشغيلي</span><span class="kpi-card__status" [class.kpi-card__status--review]="!isTargetMet(c)">{{ isTargetMet(c) ? 'ضمن المستهدف' : 'بحاجة إلى مراجعة' }}</span></div>
                <div class="kpi-card__label">{{ c.label }}</div>
                <div class="kpi-card__val">{{ valueOf(c) | number:'1.1-2' }}<span class="kpi-card__unit">{{ c.unit }}</span></div>
              </div>
              <div>
                <div class="kpi-card__meter" role="progressbar" [attr.aria-valuenow]="progressOf(c)" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="c.label + ' نسبة الإنجاز'">
                  <div class="kpi-card__meter-bar" [class.kpi-card__meter-bar--ok]="isTargetMet(c)" [class.kpi-card__meter-bar--warn]="!isTargetMet(c)" [style.width.%]="progressOf(c)"></div>
                </div>
                <div class="kpi-card__benchmark"><span>المستهدف <strong>{{ c.benchmarkText }}</strong></span><span>{{ c.isLowerBetter ? 'الأقل أفضل' : 'الأعلى أفضل' }}</span></div>
              </div>
            </article>
          }
        </div>
      </section>

      <section class="kpi-table-panel" aria-labelledby="zone-performance-title">
        <div class="kpi-table-panel__head">
          <div><h2 class="kpi-table-panel__title" id="zone-performance-title">تفصيل الأداء حسب منطقة المستودع</h2><p class="kpi-table-panel__sub">مؤشرات السعة ومعدل الإنجاز والجودة في كل منطقة بالمستودع.</p></div>
          <span class="kpi-card__index">٤ مناطق</span>
        </div>
        <div class="kpi-table-wrap">
          <table class="kpi-table">
            <thead><tr><th>المنطقة</th><th>الاستخدام</th><th>نسبة الإشغال</th><th>الوقت / المردود</th><th>الفروقات</th><th>الامتثال</th></tr></thead>
            <tbody>
              <tr><td><span class="kpi-table__zone">المنطقة A · التخزين الرأسي</span><span class="kpi-table__detail">المنتجات التامة</span></td><td>عطور على طبالي · 18–22°م</td><td><span class="kpi-table__metric">88.4%</span><span class="kpi-table__detail">2,240 / 2,500 موقعًا</span></td><td>4.2 دقيقة / طلب</td><td>0.02% · وحدتان</td><td><span class="kpi-table__badge">الفئة A+</span></td></tr>
              <tr><td><span class="kpi-table__zone">المنطقة V · التخزين المكيّف</span><span class="kpi-table__detail">تخزين آمن</span></td><td>عطور فاخرة ومتخصصة</td><td><span class="kpi-table__metric">76.0%</span><span class="kpi-table__detail">380 / 500 موقع</span></td><td>3.8 دقيقة / طلب</td><td>0.00%</td><td><span class="kpi-table__badge">الفئة A+</span></td></tr>
              <tr><td><span class="kpi-table__zone">الغرفة النظيفة 1</span><span class="kpi-table__detail">التجزئة وتجهيز الأطقم</span></td><td>زيت سائب إلى قوارير 10 / 50 مل</td><td><span class="kpi-table__metric">92.1%</span><span class="kpi-table__detail">سعة المحطة</span></td><td>97.8% مردود</td><td>0.12% هامش تفاوت</td><td><span class="kpi-table__badge">ممارسات التصنيع الجيد (GMP)</span></td></tr>
              <tr><td><span class="kpi-table__zone">المنطقة Q · الحجر</span><span class="kpi-table__detail">حجز الجودة</span></td><td>مراجعة الأصالة والفحص</td><td><span class="kpi-table__metric">14.5%</span><span class="kpi-table__detail">29 موقعًا بالحجر</span></td><td>متوسط 1.2 يوم</td><td>—</td><td><span class="kpi-table__badge kpi-table__badge--warn">تحت المراقبة</span></td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  `,
})
export class KpiDashboardComponent implements OnInit {
  private readonly reports = inject(ReportsService);
  private readonly toast = inject(ToastService);

  readonly primaryCards: KpiCard[] = [
    { field: 'inventoryAccuracyRate', label: 'دقة المخزون', unit: '%', target: 99.5, benchmarkText: '≥ 99.5%' },
    { field: 'orderFulfillmentRate', label: 'تنفيذ الطلبات في الموعد وبالكامل', unit: '%', target: 98.0, benchmarkText: '≥ 98.0%' },
    { field: 'pickingAccuracyRate', label: 'دقة التقاط الأصناف', unit: '%', target: 99.8, benchmarkText: '≥ 99.8%' },
    { field: 'spaceUtilizationRate', label: 'نسبة استغلال مساحة المستودع', unit: '%', target: 85.0, benchmarkText: '80% - 90%' },
  ];

  readonly secondaryCards: KpiCard[] = [
    { field: 'averagePutawayMinutes', label: 'متوسط وقت التسكين', unit: 'دقيقة', target: 20.0, isLowerBetter: true, benchmarkText: 'أقل من 20.0 دقيقة' },
    { field: 'decantingYieldRate', label: 'مردود تجزئة الزيوت العطرية السائبة', unit: '%', target: 96.5, benchmarkText: '≥ 96.5%' },
    { field: 'damageRate', label: 'معدل التلف وتسرب العبوات', unit: '%', target: 0.25, isLowerBetter: true, benchmarkText: '< 0.25%' },
  ];

  readonly kpis = signal<Partial<Record<KpiField, number>>>({
    inventoryAccuracyRate: 99.4,
    orderFulfillmentRate: 98.2,
    pickingAccuracyRate: 99.7,
    spaceUtilizationRate: 84.6,
    averagePutawayMinutes: 14.2,
    decantingYieldRate: 97.8,
    damageRate: 0.18,
  });

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.reports.getKpiSummary().subscribe({
      next: (data) => {
        if (data && typeof data === 'object') {
          this.kpis.set({ ...this.kpis(), ...data });
          this.toast.show('تم تحديث مؤشرات الأداء بنجاح.');
        }
      },
      error: () => {
        // Fallback demo values are already initialized
      },
    });
  }

  valueOf(card: KpiCard): number {
    const val = this.kpis()[card.field];
    return typeof val === 'number' ? val : card.target;
  }

  isTargetMet(card: KpiCard): boolean {
    const v = this.valueOf(card);
    return card.isLowerBetter ? v <= card.target : v >= card.target;
  }

  progressOf(card: KpiCard): number {
    const v = this.valueOf(card);
    if (card.unit === '%') return Math.min(100, Math.max(10, v));
    return Math.min(100, Math.max(10, (card.target / Math.max(1, v)) * 100));
  }
}
