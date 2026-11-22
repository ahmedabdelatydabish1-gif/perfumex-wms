import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';

@Component({
  selector: 'app-decanting',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .decant-layout { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(280px, .8fr); gap: 16px; align-items: start; }
    .decant-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; padding: 20px; }
    .decant-aside { display: grid; gap: 14px; }
    .decant-result { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
    .decant-result__value { color: #8a6d3b; font-size: 36px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
    .decant-result__unit { color: #78716c; font-size: 13px; font-weight: 600; }
    .decant-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .decant-fact { padding: 12px; background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 9px; }
    .decant-fact__label { color: #78716c; font-size: 11px; font-weight: 600; }
    .decant-fact__value { margin-top: 5px; color: #292524; font-size: 15px; font-weight: 700; }
    .decant-meter { margin-top: 8px; }
    .decant-callout { padding: 14px 16px; border: 1px solid #e7e5e4; border-radius: 10px; background: #fafaf9; color: #57534e; font-size: 13px; line-height: 1.6; }
    .decant-footer { display: flex; justify-content: flex-end; padding: 16px 20px; border-top: 1px solid #f0eeeb; }
    .decant-footer .pp-btn { min-width: 220px; }
    @media (max-width: 820px) { .decant-layout { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .decant-form-grid { grid-template-columns: 1fr; padding: 16px; } .decant-footer .pp-btn { width: 100%; } }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ text('تحضير العبوات', 'Bottle preparation') }}</div>
        <h1 class="pp-title">{{ 'pg.decanting.1' | t }}</h1>
        <p class="pp-subtitle">{{ text('أدخل بيانات العطر المصدر وحجم العبوة والإنتاج الفعلي لمراجعة نسبة العائد قبل إرسال الدفعة لفحص الجودة.', 'Enter the source perfume, target bottle size, and actual output to review yield before submitting the batch for quality inspection.') }}</p>
      </div>
      <div class="pp-actions">
        <span class="pp-badge pp-badge--warn">{{ text('مراجعة الجودة مطلوبة', 'QC review required') }}</span>
      </div>
    </header>

    <div class="decant-layout">
      <section class="pp-panel">
        <div class="pp-toolbar">
          <div>
            <h2 class="pp-section-title">{{ text('بيانات عملية التجزئة', 'Decanting details') }}</h2>
            <div class="pp-sub">{{ text('راجع المدخلات قبل الإرسال.', 'Review the inputs before submission.') }}</div>
          </div>
          <span class="pp-tag pp-tag--strong">{{ text('مسودة العملية', 'Operation draft') }}</span>
        </div>

        <div class="decant-form-grid">
          <div class="pp-field">
            <label for="decant-source">{{ text('رمز الصنف المصدر', 'Source item SKU') }}</label>
            <input id="decant-source" type="text" [(ngModel)]="sourceSku" class="pp-input" [placeholder]="text('اختر رمز العطر المصدر', 'Select source perfume SKU')" />
            <div class="pp-hint">{{ text('الصنف الذي سيتم سحب الكمية منه.', 'The item from which the fragrance will be drawn.') }}</div>
          </div>
          <div class="pp-field">
            <label for="decant-size">{{ text('حجم العبوة المستهدفة', 'Target bottle size') }}</label>
            <select id="decant-size" [(ngModel)]="bottleSize" class="pp-input">
              <option [value]="5">5 ml · {{ text('عينة', 'Sample') }}</option>
              <option [value]="10">10 ml · {{ text('بخاخ جيب', 'Pocket atomizer') }}</option>
              <option [value]="30">30 ml · {{ text('بخاخ سفر', 'Travel spray') }}</option>
            </select>
            <div class="pp-hint">{{ text('اختر الحجم الذي ستعبأ به كل عبوة.', 'Choose the fill volume for each bottle.') }}</div>
          </div>
          <div class="pp-field">
            <label for="decant-planned">{{ text('الحجم المخطط (ml)', 'Planned volume (ml)') }}</label>
            <input id="decant-planned" type="number" [(ngModel)]="plannedVolume" class="pp-input" />
            <div class="pp-hint">{{ text('إجمالي الحجم المخصص للعملية.', 'Total volume allocated to this operation.') }}</div>
          </div>
          <div class="pp-field">
            <label for="decant-output">{{ text('عدد العبوات الناتجة فعليًا', 'Actual bottles produced') }}</label>
            <input id="decant-output" type="number" [(ngModel)]="actualBottles" class="pp-input" />
            <div class="pp-hint">{{ text('أدخل عدد العبوات المكتملة فعليًا.', 'Enter the number of bottles actually completed.') }}</div>
          </div>
        </div>

        <div class="decant-footer">
          <button type="button" class="pp-btn pp-btn--primary">{{ text('إرسال لفحص الجودة', 'Submit for QC inspection') }}</button>
        </div>
      </section>

      <aside class="decant-aside">
        <section class="pp-card">
          <div class="pp-card__head">
            <div>
              <div class="pp-eyebrow">{{ text('مؤشر العملية', 'Operation summary') }}</div>
              <h2 class="pp-card__title">{{ text('العائد التقديري', 'Estimated yield') }}</h2>
            </div>
            <span aria-hidden="true" style="font-size:22px">◌</span>
          </div>
          <div class="pp-card__body">
            <div class="decant-result">
              <div class="decant-result__value">{{ yieldPercent | number:'1.1-1' }}<span class="decant-result__unit">%</span></div>
              <span class="pp-badge pp-badge--neutral">{{ text('تقديري', 'Estimate') }}</span>
            </div>
            <div class="pp-meter decant-meter" role="progressbar" [attr.aria-valuenow]="yieldPercent | number:'1.0-0'" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="text('نسبة العائد التقديرية', 'Estimated yield')">
              <span class="pp-meter__ok" [style.width.%]="yieldMeterWidth"></span>
            </div>
            <div class="pp-hint">{{ text('يُحسب العائد من حجم العبوات الناتجة مقارنة بالحجم المخطط.', 'Yield is calculated by comparing filled bottle volume with the planned volume.') }}</div>
            <div class="decant-facts">
              <div class="decant-fact">
                <div class="decant-fact__label">{{ text('العبوات الناتجة', 'Bottles produced') }}</div>
                <div class="decant-fact__value">{{ actualBottles }}</div>
              </div>
              <div class="decant-fact">
                <div class="decant-fact__label">{{ text('الحجم المستهدف', 'Target size') }}</div>
                <div class="decant-fact__value">{{ bottleSize }} ml</div>
              </div>
            </div>
          </div>
        </section>

        <div class="decant-callout">{{ text('النسبة تقديرية للمتابعة فقط. يجب مراجعة الكميات الفعلية وفحص الجودة قبل اعتماد التشغيل.', 'This percentage is an estimate for review only. Verify actual quantities and complete quality inspection before approving the run.') }}</div>
      </aside>
    </div>
  `
})
export class DecantingComponent {
  private readonly language = inject(LanguageService);
  sourceSku = '';
  bottleSize = 10;
  plannedVolume = 500;
  actualBottles = 48;

  get yieldPercent(): number {
    const planned = Number(this.plannedVolume) || 0;
    return planned > 0 ? (Number(this.actualBottles) * Number(this.bottleSize) / planned) * 100 : 0;
  }

  get yieldMeterWidth(): number {
    return Math.min(100, Math.max(0, this.yieldPercent));
  }

  text(ar: string, en: string): string {
    return this.language.lang() === 'ar' ? ar : en;
  }
}
