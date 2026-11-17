import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';

/** Multi-line text with a character counter and optional auto-resize. The value is a string. */
@Component({
  selector: 'app-text-area',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(TextAreaComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-form-field
      [label]="label()"
      [labelFor]="id"
      [required]="required()"
      [hint]="hint()"
      [hintId]="hintId"
      [error]="error()"
      [errorId]="errorId"
      [readOnly]="readOnly()"
    >
      <div class="ta">
        <textarea
          #area
          class="ctl ta__area"
          [attr.id]="id"
          [attr.rows]="rows()"
          [attr.maxlength]="maxLength()"
          [attr.placeholder]="placeholder()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-required]="required() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [value]="value()"
          [disabled]="isDisabled()"
          [readOnly]="readOnly()"
          [style.resize]="autoResize() ? 'none' : 'vertical'"
          (input)="handleInput($event)"
          (blur)="markTouched()"
        ></textarea>
        <span class="ta__count" [class.ta__count--full]="atLimit()" aria-live="polite">
          @if (maxLength()) {
            {{ tr('form.charCount', { n: value().length, max: maxLength() ?? 0 }) }}
          } @else {
            {{ value().length }}
          }
        </span>
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ta {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
      }
      .ta__area {
        min-height: 80px;
        padding: var(--space-2) var(--space-3);
        line-height: 1.5;
      }
      .ta__count {
        align-self: flex-end;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
        font-variant-numeric: tabular-nums;
      }
      .ta__count--full {
        color: var(--color-danger);
      }
    `,
  ],
})
export class TextAreaComponent implements ControlValueAccessor {
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  readonly maxLength = input<number | null>(null);
  readonly rows = input(3);
  readonly autoResize = input(true);

  private readonly language = inject(LanguageService);
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  readonly id = nextFormId('ta');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly value = signal('');
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly atLimit = computed(() => {
    const max = this.maxLength();
    return max !== null && this.value().length >= max;
  });
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: string) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  handleInput(event: Event): void {
    const text = (event.target as HTMLTextAreaElement).value;
    this.value.set(text);
    this.propagate(text);
    this.resize();
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
    queueMicrotask(() => this.resize());
  }

  registerOnChange(fn: (value: string) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  private resize(): void {
    if (!this.autoResize()) return;
    const element = this.area()?.nativeElement;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }
}
