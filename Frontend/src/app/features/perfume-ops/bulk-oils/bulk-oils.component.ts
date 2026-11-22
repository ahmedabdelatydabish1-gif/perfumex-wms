import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';

@Component({
  selector: 'app-bulk-oils',
  standalone: true,
  imports: [TranslatePipe, FormsModule],
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .bulk-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(280px, .8fr); gap: 16px; align-items: start; }
    .bulk-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; padding: 20px; }
    .bulk-aside { display: grid; gap: 14px; }
    .bulk-note { display: flex; align-items: flex-start; gap: 12px; padding: 16px; color: #5b4620; background: #faf6ed; border: 1px solid #eadfc8; border-radius: 10px; font-size: 13px; line-height: 1.6; }
    .bulk-note__icon { display: inline-flex; flex: 0 0 24px; height: 24px; align-items: center; justify-content: center; border-radius: 50%; background: #8a6d3b; color: #fff; font-weight: 800; }
    .bulk-steps { display: grid; gap: 12px; }
    .bulk-step { display: flex; align-items: flex-start; gap: 10px; color: #57534e; font-size: 13px; line-height: 1.5; }
    .bulk-step__number { display: inline-flex; flex: 0 0 24px; height: 24px; align-items: center; justify-content: center; border-radius: 50%; background: #f5f5f4; color: #8a6d3b; font-size: 11px; font-weight: 700; }
    .bulk-footer { display: flex; justify-content: flex-end; padding: 16px 20px; border-top: 1px solid #f0eeeb; }
    .bulk-footer .pp-btn { min-width: 210px; }
    @media (max-width: 820px) { .bulk-layout { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .bulk-form-grid { grid-template-columns: 1fr; padding: 16px; } .bulk-footer .pp-btn { width: 100%; } }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ text('المخزون السائب', 'Bulk inventory') }}</div>
        <h1 class="pp-title">{{ 'pg.bulk-oils.1' | t }}</h1>
        <p class="pp-subtitle">{{ text('سجّل سحب كمية من عبوة زيت عطري سائب، مع تحديد وحدة القياس ومراعاة كثافة المنتج.', 'Record a withdrawal from a bulk fragrance-oil container, choosing the measurement unit and accounting for product density.') }}</p>
      </div>
    </header>

    <div class="bulk-layout">
      <section class="pp-panel">
        <div class="pp-toolbar">
          <div>
            <h2 class="pp-section-title">{{ text('تفاصيل السحب', 'Withdrawal details') }}</h2>
            <div class="pp-sub">{{ text('اختر العبوة وحدد الكمية والوحدة المطلوبة.', 'Choose a container and enter the quantity and unit.') }}</div>
          </div>
          <span class="pp-badge pp-badge--neutral">{{ selectedContainer }}</span>
        </div>

        <div class="bulk-form-grid">
          <div class="pp-field">
            <label for="bulk-container">{{ text('عبوة الزيت', 'Oil container') }}</label>
            <select id="bulk-container" [(ngModel)]="selectedContainer" class="pp-input">
              <option value="DRUM-001">DRUM-001 · Oud Wood Concentrated Oil</option>
              <option value="DRUM-002">DRUM-002 · French Vanilla Extrait</option>
            </select>
            <div class="pp-hint">{{ text('رقم العبوة يساعد على توثيق مصدر السحب.', 'The container number identifies the withdrawal source.') }}</div>
          </div>
          <div class="pp-field">
            <label for="bulk-amount">{{ text('كمية السحب', 'Withdrawal amount') }}</label>
            <input id="bulk-amount" type="number" [(ngModel)]="amount" class="pp-input" />
            <div class="pp-hint">{{ text('أدخل الكمية المراد سحبها من العبوة.', 'Enter the amount to withdraw from the container.') }}</div>
          </div>
          <div class="pp-field">
            <label for="bulk-uom">{{ text('وحدة القياس', 'Unit of measure') }}</label>
            <select id="bulk-uom" [(ngModel)]="uom" class="pp-input">
              <option value="L">{{ text('لتر (L)', 'Liters (L)') }}</option>
              <option value="ml">{{ text('ملليلتر (ml)', 'Milliliters (ml)') }}</option>
              <option value="Kg">{{ text('كيلوجرام (Kg)', 'Kilograms (Kg)') }}</option>
              <option value="g">{{ text('جرام (g)', 'Grams (g)') }}</option>
            </select>
            <div class="pp-hint">{{ text('اختر الوحدة المطابقة لطريقة قياس المنتج.', 'Choose the unit used to measure this product.') }}</div>
          </div>
        </div>

        <div class="bulk-footer">
          <button type="button" class="pp-btn pp-btn--primary">{{ text('تسجيل سحب الزيت', 'Record bulk withdrawal') }}</button>
        </div>
      </section>

      <aside class="bulk-aside">
        <section class="pp-card">
          <div class="pp-card__head">
            <div>
              <div class="pp-eyebrow">{{ text('تنبيه قياس', 'Measurement note') }}</div>
              <h2 class="pp-card__title">{{ text('الكثافة مهمة', 'Density matters') }}</h2>
            </div>
            <span aria-hidden="true" style="font-size:22px">⚖</span>
          </div>
          <div class="pp-card__body">
            <div class="bulk-note">
              <span class="bulk-note__icon">!</span>
              <div>{{ text('اللتر والكيلوجرام وحدتان مختلفتان. لا تفترض أن 1 لتر يساوي 1 كجم؛ يعتمد التحويل على كثافة الزيت.', 'Liters and kilograms are different units. Do not assume 1 L equals 1 kg; conversion depends on the oil density.') }}</div>
            </div>
            <div class="pp-hint">{{ text('راجع بيانات الكثافة الخاصة بالزيت قبل اعتماد التحويل أو تسجيل السحب.', 'Check the oil-specific density before confirming a conversion or recording the withdrawal.') }}</div>
          </div>
        </section>

        <section class="pp-card">
          <div class="pp-card__head">
            <div>
              <div class="pp-eyebrow">{{ text('خطوات العمل', 'Workflow') }}</div>
              <h2 class="pp-card__title">{{ text('قبل التسجيل', 'Before recording') }}</h2>
            </div>
          </div>
          <div class="pp-card__body bulk-steps">
            <div class="bulk-step"><span class="bulk-step__number">1</span><span>{{ text('تأكد من اختيار عبوة الزيت الصحيحة.', 'Confirm the correct oil container is selected.') }}</span></div>
            <div class="bulk-step"><span class="bulk-step__number">2</span><span>{{ text('أدخل الكمية واختر وحدة القياس المناسبة.', 'Enter the quantity and select its unit.') }}</span></div>
            <div class="bulk-step"><span class="bulk-step__number">3</span><span>{{ text('راجع أثر الكثافة على أي تحويل بين الوحدات.', 'Account for density when converting between units.') }}</span></div>
          </div>
        </section>
      </aside>
    </div>
  `
})
export class BulkOilsComponent {
  private readonly language = inject(LanguageService);
  selectedContainer = 'DRUM-001';
  amount = 2.5;
  uom = 'L';

  text(ar: string, en: string): string {
    return this.language.lang() === 'ar' ? ar : en;
  }
}
