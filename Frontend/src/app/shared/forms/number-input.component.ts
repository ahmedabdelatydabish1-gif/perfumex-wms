import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';
import {
  decimalPlaces,
  formatNumber,
  parseNumber,
  roundTo,
} from './number-format';

/**
 * Number and decimal input in one control.
 * - Whole numbers by default; set precision (for example 2) for decimals. Typing more decimals than
 *   precision is refused with a message.
 * - min and max are enforced and explained inline; step is used by the arrow keys.
 * - Thousands separators are added when the field leaves focus, not while typing.
 * - Locale digits: in Arabic, values show Arabic-Indic digits and Arabic separators. Typed Arabic or
 *   Eastern digits are accepted in either language.
 * - uom shows a unit of measure after the number (for example "ml").
 * The value is a number, or null when the field is empty or holds text that is not a number.
 */
@Component({
  selector: 'app-number-input',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(NumberInputComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field
      [label]="label()"
      [labelFor]="id"
      [required]="required()"
      [hint]="hint()"
      [hintId]="hintId"
      [error]="errorText()"
      [errorId]="errorId"
      [readOnly]="readOnly()"
    >
      <div class="ni" [class.ni--disabled]="isDisabled()">
        <input
          class="ctl ni__input"
          type="text"
          role="spinbutton"
          [attr.id]="id"
          [attr.inputmode]="precision() > 0 ? 'decimal' : 'numeric'"
          [attr.placeholder]="placeholder()"
          [attr.aria-valuemin]="min()"
          [attr.aria-valuemax]="max()"
          [attr.aria-valuenow]="value()"
          [attr.aria-invalid]="errorText() ? 'true' : null"
          [attr.aria-required]="required() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [value]="displayText()"
          [disabled]="isDisabled()"
          [readOnly]="readOnly()"
          (input)="handleInput($event)"
          (blur)="handleBlur()"
          (keydown)="handleKeydown($event)"
        />
        @if (uom()) {
          <span class="ni__uom">{{ uom() }}</span>
        }
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ni {
        display: flex;
        align-items: center;
        gap: var(--space-2);
      }
      .ni__input {
        flex: 1 1 auto;
        min-width: 0;
        font-variant-numeric: tabular-nums;
      }
      .ni__uom {
        flex: none;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
        white-space: nowrap;
      }
    `,
  ],
})
export class NumberInputComponent implements ControlValueAccessor {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Digits after the decimal point. 0 for whole numbers; 2 or more for decimal input. */
  readonly precision = input(0);
  readonly min = input<number | null>(null);
  readonly max = input<number | null>(null);
  /** Arrow-key step. Defaults to 1, or to one unit of the last decimal place. */
  readonly step = input<number | null>(null);
  /** Adds thousands separators when the field leaves focus. */
  readonly grouping = input(true);
  /** Unit of measure shown after the number, such as "ml" or "kg". */
  readonly uom = input<string | null>(null);
  /** Uses Arabic-Indic digits and separators when the UI is in Arabic. */
  readonly localeDigits = input(true);

  private readonly language = inject(LanguageService);
  readonly id = nextFormId('num');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;

  readonly value = signal<number | null>(null);
  readonly displayText = signal('');
  readonly typingError = signal<string | null>(null);
  private readonly disabledByForm = signal(false);

  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  private readonly arabic = computed(() => this.localeDigits() && this.language.lang() === 'ar');
  private readonly rangeError = computed<string | null>(() => {
    const current = this.value();
    if (current === null) return null;
    const min = this.min();
    const max = this.max();
    if (min !== null && current < min) return this.tr('form.range.min', { min: this.format(min) });
    if (max !== null && current > max) return this.tr('form.range.max', { max: this.format(max) });
    return null;
  });
  readonly errorText = computed(() => this.error() ?? this.typingError() ?? this.rangeError());
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));

  private propagate: (value: number | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  handleInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    this.displayText.set(raw);
    const parsed = parseNumber(raw);
    if (parsed !== null && Number.isNaN(parsed)) {
      this.typingError.set(this.tr('form.number.invalid'));
      this.commit(null);
      return;
    }
    if (parsed !== null && decimalPlaces(raw) > this.precision()) {
      this.typingError.set(this.tr('form.number.precision', { n: this.precision() }));
      this.commit(null);
      return;
    }
    this.typingError.set(null);
    this.commit(parsed);
  }

  handleBlur(): void {
    this.touchedFn();
    const current = this.value();
    if (!this.typingError() && current !== null) {
      this.displayText.set(this.format(current));
    }
  }

  handleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (this.isDisabled()) return;
    event.preventDefault();
    const step = this.step() ?? (this.precision() > 0 ? 10 ** -this.precision() : 1);
    let next = (this.value() ?? 0) + (event.key === 'ArrowUp' ? step : -step);
    const min = this.min();
    const max = this.max();
    if (min !== null) next = Math.max(min, next);
    if (max !== null) next = Math.min(max, next);
    next = roundTo(next, this.precision());
    this.typingError.set(null);
    this.displayText.set(this.format(next));
    this.commit(next);
  }

  writeValue(value: number | null): void {
    const next = value ?? null;
    this.value.set(next);
    this.displayText.set(next === null ? '' : this.format(next));
    this.typingError.set(null);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  private format(value: number): string {
    return formatNumber(value, { precision: this.precision(), grouping: this.grouping(), arabic: this.arabic() });
  }

  private commit(value: number | null): void {
    this.value.set(value);
    this.propagate(value);
  }
}
