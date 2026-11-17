import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { Lang } from '../../core/i18n/translations';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';
import { DatePreset, DateRange } from './date.models';
import { formatIsoDate, presetRange } from './number-format';

const PRESET_KEYS: Record<DatePreset, string> = {
  today: 'form.preset.today',
  last7: 'form.preset.last7',
  thisMonth: 'form.preset.thisMonth',
};

/** The min/max message for a value outside its bounds, or null. ISO dates and HH:mm times compare as text. */
function boundsMessage(
  lang: Lang,
  value: string | null,
  min: string | null,
  max: string | null,
  show: (raw: string) => string,
): string | null {
  if (!value) return null;
  if (min && value < min) return translateText(lang, 'form.range.min', { min: show(min) });
  if (max && value > max) return translateText(lang, 'form.range.max', { max: show(max) });
  return null;
}

/**
 * Date picker. Uses the browser's date input, so the calendar and the date format follow the UI language
 * (the page language is set by the language service). min and max are enforced and explained inline.
 */
@Component({
  selector: 'app-date-picker',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(DatePickerComponent)],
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
      <input
        class="ctl"
        type="date"
        [attr.id]="id"
        [value]="value() ?? ''"
        [attr.min]="min()"
        [attr.max]="max()"
        [disabled]="isDisabled()"
        [readOnly]="readOnly()"
        [attr.aria-invalid]="errorText() ? 'true' : null"
        [attr.aria-required]="required() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="handleInput($event)"
        (blur)="markTouched()"
      />
    </app-form-field>
  `,
  styles: [`:host { display: block; }`],
})
export class DatePickerComponent implements ControlValueAccessor {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Earliest and latest allowed dates, as yyyy-mm-dd. */
  readonly min = input<string | null>(null);
  readonly max = input<string | null>(null);

  private readonly language = inject(LanguageService);
  readonly id = nextFormId('date');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly value = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly errorText = computed<string | null>(() => {
    if (this.error()) return this.error();
    const lang = this.language.lang();
    return boundsMessage(lang, this.value(), this.min(), this.max(), (raw) => formatIsoDate(raw, lang));
  });
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  handleInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value || null;
    this.value.set(next);
    this.propagate(next);
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? null);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }
}

/**
 * Date range picker: a From and To date, with quick presets (Today, Last 7 days, This month).
 * The To date cannot be before From; each end respects min and max.
 */
@Component({
  selector: 'app-date-range-picker',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(DateRangePickerComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field
      [label]="label()"
      [hint]="hint()"
      [hintId]="hintId"
      [error]="errorText()"
      [errorId]="errorId"
      [readOnly]="readOnly()"
    >
      <div class="dr" role="group" [attr.aria-label]="label() ?? tr('form.dateRange')" [attr.aria-describedby]="describedBy()">
        @if (presets().length > 0 && !isDisabled()) {
          <div class="dr__presets" role="group" [attr.aria-label]="tr('form.presets')">
            @for (preset of presets(); track preset) {
              <button type="button" class="dr__preset" (click)="applyPreset(preset)">{{ tr(presetKey(preset)) }}</button>
            }
          </div>
        }
        <div class="dr__fields">
          <label class="dr__field">
            <span class="dr__sub">{{ tr('form.range.from') }}</span>
            <input
              class="ctl"
              type="date"
              [attr.min]="min()"
              [attr.max]="value().to ?? max()"
              [value]="value().from ?? ''"
              [disabled]="isDisabled()"
              [readOnly]="readOnly()"
              [attr.aria-invalid]="errorText() ? 'true' : null"
              (input)="setFrom($event)"
              (blur)="markTouched()"
            />
          </label>
          <label class="dr__field">
            <span class="dr__sub">{{ tr('form.range.to') }}</span>
            <input
              class="ctl"
              type="date"
              [attr.min]="value().from ?? min()"
              [attr.max]="max()"
              [value]="value().to ?? ''"
              [disabled]="isDisabled()"
              [readOnly]="readOnly()"
              [attr.aria-invalid]="errorText() ? 'true' : null"
              (input)="setTo($event)"
              (blur)="markTouched()"
            />
          </label>
        </div>
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .dr {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
      }
      .dr__presets {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-1);
      }
      .dr__preset {
        min-height: 28px;
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface);
        color: var(--color-brand);
        font: inherit;
        font-size: var(--font-size-sm);
        cursor: pointer;
      }
      .dr__preset:hover {
        border-color: var(--color-brand);
      }
      .dr__fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--space-2);
      }
      .dr__field {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        min-width: 0;
      }
      .dr__sub {
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
    `,
  ],
})
export class DateRangePickerComponent implements ControlValueAccessor {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly readOnly = input(false);
  readonly min = input<string | null>(null);
  readonly max = input<string | null>(null);
  /** Which quick presets to offer, in order. Empty hides them. */
  readonly presets = input<DatePreset[]>(['today', 'last7', 'thisMonth']);

  private readonly language = inject(LanguageService);
  readonly hintId = `${nextFormId('dr')}-hint`;
  readonly errorId = `${this.hintId}-error`;
  readonly value = signal<DateRange>({ from: null, to: null });
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly errorText = computed<string | null>(() => {
    if (this.error()) return this.error();
    const { from, to } = this.value();
    const lang = this.language.lang();
    const show = (raw: string) => formatIsoDate(raw, lang);
    if (from && to && to < from) return translateText(lang, 'form.range.endBeforeStart');
    return (
      boundsMessage(lang, from, this.min(), this.max(), show) ??
      boundsMessage(lang, to, this.min(), this.max(), show)
    );
  });
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: DateRange) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  presetKey(preset: DatePreset): string {
    return PRESET_KEYS[preset];
  }

  applyPreset(preset: DatePreset): void {
    this.commit(presetRange(preset));
  }

  setFrom(event: Event): void {
    const from = (event.target as HTMLInputElement).value || null;
    this.commit({ from, to: this.value().to });
  }

  setTo(event: Event): void {
    const to = (event.target as HTMLInputElement).value || null;
    this.commit({ from: this.value().from, to });
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(range: DateRange | null): void {
    this.value.set(range ?? { from: null, to: null });
  }

  registerOnChange(fn: (value: DateRange) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  private commit(range: DateRange): void {
    this.value.set(range);
    this.propagate(range);
  }
}

/** Time picker (HH:mm, or with seconds when step is under 60). min and max are enforced and explained inline. */
@Component({
  selector: 'app-time-picker',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(TimePickerComponent)],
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
      <input
        class="ctl"
        type="time"
        [attr.id]="id"
        [attr.step]="step()"
        [attr.min]="min()"
        [attr.max]="max()"
        [value]="value() ?? ''"
        [disabled]="isDisabled()"
        [readOnly]="readOnly()"
        [attr.aria-invalid]="errorText() ? 'true' : null"
        [attr.aria-required]="required() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="handleInput($event)"
        (blur)="markTouched()"
      />
    </app-form-field>
  `,
  styles: [`:host { display: block; }`],
})
export class TimePickerComponent implements ControlValueAccessor {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Earliest and latest allowed times, as HH:mm. */
  readonly min = input<string | null>(null);
  readonly max = input<string | null>(null);
  /** Seconds between choices. 60 shows minutes only. */
  readonly step = input(60);

  private readonly language = inject(LanguageService);
  readonly id = nextFormId('time');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly value = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly errorText = computed<string | null>(() => {
    if (this.error()) return this.error();
    return boundsMessage(this.language.lang(), this.value(), this.min(), this.max(), (raw) => raw);
  });
  readonly describedBy = computed(() => describedByIds(this.errorText(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  handleInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value || null;
    this.value.set(next);
    this.propagate(next);
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? null);
  }

  registerOnChange(fn: (value: string | null) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }
}
