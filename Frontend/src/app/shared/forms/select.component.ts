import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';
import { LookupItem } from './lookup.models';
import { LookupService } from './lookup.service';

/**
 * Dropdown for a small static reference list (stock status, QC result, product type).
 * Options come from the lookup API and are already named for the UI language.
 * The value is the item's code, because codes are the stable identifiers of these lists.
 */
@Component({
  selector: 'app-select',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(SelectComponent)],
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
      [loading]="loadingOptions()"
      [readOnly]="readOnly()"
    >
      <select
        class="ctl"
        [attr.id]="id"
        [disabled]="isDisabled()"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-required]="required() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (change)="handleChange($event)"
        (blur)="markTouched()"
      >
        <option value="" [selected]="!value()">{{ placeholder() ?? ('form.selectPlaceholder' | t) }}</option>
        @for (item of options(); track item.code) {
          <option [value]="item.code" [selected]="item.code === value()" [disabled]="!item.isActive">
            {{ item.name }}
          </option>
        }
      </select>
    </app-form-field>
  `,
})
export class SelectComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);

  private readonly lookups = inject(LookupService);
  readonly id = nextFormId('select');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;

  readonly options = signal<LookupItem[]>([]);
  readonly loadingOptions = signal(false);
  readonly value = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly() || this.loadingOptions());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));

  private sub: Subscription | null = null;
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  constructor() {
    effect(() => {
      this.load(this.lookup());
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  private load(name: string): void {
    this.sub?.unsubscribe();
    this.loadingOptions.set(true);
    this.sub = this.lookups.search(name, { pageSize: 100 }).subscribe({
      next: (page) => {
        this.options.set(page.items);
        this.loadingOptions.set(false);
      },
      error: () => {
        this.options.set([]);
        this.loadingOptions.set(false);
      },
    });
  }

  handleChange(event: Event): void {
    const code = (event.target as HTMLSelectElement).value || null;
    this.value.set(code);
    this.propagate(code);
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
