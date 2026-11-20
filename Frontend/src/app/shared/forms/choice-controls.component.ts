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
import { LookupItem } from './lookup.models';
import { LookupService } from './lookup.service';

/** Shared look for the choice controls: a row, the state text, a hint and an inline error. */
const CHOICE_STYLES = `
  :host { display: block; }
  .cc { display: flex; flex-direction: column; gap: var(--space-1); text-align: start; }
  .cc__legend { font-size: var(--font-size-sm); font-weight: var(--font-weight-strong); color: var(--color-text); }
  .cc__req { color: var(--color-danger); }
  .cc__row { display: inline-flex; align-items: center; gap: var(--space-2); min-height: 32px; cursor: pointer; color: var(--color-text); }
  .cc__row--disabled { cursor: not-allowed; color: var(--color-muted); }
  .cc__native { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
  .cc__box { flex: none; width: 18px; height: 18px; box-sizing: border-box; border: 1px solid var(--color-border); border-radius: 4px; background: var(--color-surface); }
  .cc__native:checked + .cc__box { background: var(--color-brand); border-color: var(--color-brand); }
  .cc__native:focus-visible + .cc__box { box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand) 30%, transparent); }
  .cc__radio { border-radius: 50%; }
  .cc__track { position: relative; flex: none; width: 42px; height: 24px; box-sizing: border-box; border-radius: 999px; background: var(--color-border); transition: background 0.15s; }
  .cc__thumb { position: absolute; top: 2px; inset-inline-start: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgb(0 0 0 / 25%); transition: inset-inline-start 0.15s; }
  .cc__native:checked + .cc__track { background: var(--color-brand); }
  .cc__native:checked + .cc__track .cc__thumb { inset-inline-start: 20px; }
  .cc__native:focus-visible + .cc__track { box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand) 30%, transparent); }
  .cc__text { display: flex; flex-direction: column; min-width: 0; }
  .cc__secondary { font-size: var(--font-size-sm); color: var(--color-muted); }
  .cc__options { display: flex; flex-direction: column; gap: var(--space-1); }
  .cc__hint { margin: 0; font-size: var(--font-size-sm); color: var(--color-muted); }
  .cc__error { margin: 0; font-size: var(--font-size-sm); color: var(--color-danger); }
  .cc__fieldset { margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
`;

/** On/off switch. The value is a boolean. */
@Component({
  selector: 'app-toggle-switch',
  standalone: true,
  imports: [TranslatePipe],
  providers: [valueAccessor(ToggleSwitchComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cc">
      <label class="cc__row" [class.cc__row--disabled]="isDisabled()">
        <input
          class="cc__native"
          type="checkbox"
          role="switch"
          [attr.id]="id"
          [checked]="value()"
          [disabled]="isDisabled()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          (change)="handleChange($event)"
          (blur)="markTouched()"
        />
        <span class="cc__track" aria-hidden="true"><span class="cc__thumb"></span></span>
        <span class="cc__text">
          <span>{{ label() }}@if (required()) {<span class="cc__req" aria-hidden="true"> *</span>}</span>
          @if (value()) {
            <span class="cc__secondary">{{ onText() }}</span>
          } @else {
            <span class="cc__secondary">{{ offText() }}</span>
          }
        </span>
      </label>
      @if (error()) {
        <p class="cc__error" role="alert" [attr.id]="errorId">{{ error() }}</p>
      } @else if (hint()) {
        <p class="cc__hint" [attr.id]="hintId">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [CHOICE_STYLES],
})
export class ToggleSwitchComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Optional state text, such as "Active" and "Inactive". */
  readonly onText = input<string>('');
  readonly offText = input<string>('');

  readonly id = nextFormId('toggle');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly value = signal(false);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: boolean) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  handleChange(event: Event): void {
    const on = (event.target as HTMLInputElement).checked;
    this.value.set(on);
    this.propagate(on);
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: boolean | null): void {
    this.value.set(!!value);
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }
}

/** A single checkbox. The value is a boolean. */
@Component({
  selector: 'app-checkbox',
  standalone: true,
  imports: [TranslatePipe],
  providers: [valueAccessor(CheckboxComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cc">
      <label class="cc__row" [class.cc__row--disabled]="isDisabled()">
        <input
          class="cc__native"
          type="checkbox"
          [checked]="value()"
          [disabled]="isDisabled()"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          (change)="handleChange($event)"
          (blur)="markTouched()"
        />
        <span class="cc__box" aria-hidden="true"></span>
        <span>{{ label() }}@if (required()) {<span class="cc__req" aria-hidden="true"> *</span>}</span>
      </label>
      @if (error()) {
        <p class="cc__error" role="alert" [attr.id]="errorId">{{ error() }}</p>
      } @else if (hint()) {
        <p class="cc__hint" [attr.id]="hintId">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [CHOICE_STYLES],
})
export class CheckboxComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);

  readonly hintId = nextFormId('cb-hint');
  readonly errorId = `${this.hintId}-error`;
  readonly value = signal(false);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  private propagate: (value: boolean) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  handleChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.value.set(checked);
    this.propagate(checked);
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: boolean | null): void {
    this.value.set(!!value);
  }

  registerOnChange(fn: (value: boolean) => void): void {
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
 * Checkbox group for a small reference list, options from the lookup API.
 * The value is the list of chosen item ids.
 */
@Component({
  selector: 'app-checkbox-group',
  standalone: true,
  imports: [TranslatePipe],
  providers: [valueAccessor(CheckboxGroupComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cc">
      <fieldset class="cc__fieldset" [attr.aria-describedby]="describedBy()" [disabled]="isDisabled()">
        <legend class="cc__legend">{{ label() }}@if (required()) {<span class="cc__req" aria-hidden="true"> *</span>}</legend>
        <div class="cc__options">
          @for (item of options(); track item.id) {
            <label class="cc__row" [class.cc__row--disabled]="isDisabled()">
              <input
                class="cc__native"
                type="checkbox"
                [checked]="isChecked(item.id)"
                [disabled]="isDisabled()"
                (change)="toggle(item.id, $event)"
                (blur)="markTouched()"
              />
              <span class="cc__box" aria-hidden="true"></span>
              <span class="cc__text">
                <span>{{ item.name }}</span>
                @if (item.secondaryText) {
                  <span class="cc__secondary">{{ item.secondaryText }}</span>
                }
              </span>
            </label>
          }
        </div>
      </fieldset>
      @if (error()) {
        <p class="cc__error" role="alert" [attr.id]="errorId">{{ error() }}</p>
      } @else if (hint()) {
        <p class="cc__hint" [attr.id]="hintId">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [CHOICE_STYLES],
})
export class CheckboxGroupComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);

  private readonly lookups = inject(LookupService);
  readonly hintId = nextFormId('cbg-hint');
  readonly errorId = `${this.hintId}-error`;
  readonly options = signal<LookupItem[]>([]);
  readonly value = signal<string[]>([]);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  private sub: Subscription | null = null;
  private propagate: (value: string[]) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  constructor() {
    effect(() => {
      this.load(this.lookup());
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  isChecked(id: string): boolean {
    return this.value().includes(id);
  }

  toggle(id: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const next = checked ? [...this.value(), id] : this.value().filter((current) => current !== id);
    this.value.set(next);
    this.propagate(next);
  }

  markTouched(): void {
    this.touchedFn();
  }

  writeValue(value: string[] | null): void {
    this.value.set(value ?? []);
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.propagate = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touchedFn = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled);
  }

  private load(name: string): void {
    this.sub?.unsubscribe();
    this.sub = this.lookups.search(name, { pageSize: 100 }).subscribe({
      next: (page) => this.options.set(page.items),
      error: () => this.options.set([]),
    });
  }
}

/**
 * Radio group for a small reference list, options from the lookup API.
 * The value is one item's id. Arrow keys move between options, as native radios do.
 */
@Component({
  selector: 'app-radio-group',
  standalone: true,
  imports: [TranslatePipe],
  providers: [valueAccessor(RadioGroupComponent)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cc">
      <fieldset class="cc__fieldset" [attr.aria-describedby]="describedBy()" [disabled]="isDisabled()">
        <legend class="cc__legend">{{ label() }}@if (required()) {<span class="cc__req" aria-hidden="true"> *</span>}</legend>
        <div class="cc__options" role="radiogroup">
          @for (item of options(); track item.id) {
            <label class="cc__row" [class.cc__row--disabled]="isDisabled()">
              <input
                class="cc__native"
                type="radio"
                [attr.name]="groupName"
                [value]="item.id"
                [checked]="item.id === value()"
                [disabled]="isDisabled()"
                (change)="choose(item.id)"
                (blur)="markTouched()"
              />
              <span class="cc__box cc__radio" aria-hidden="true"></span>
              <span class="cc__text">
                <span>{{ item.name }}</span>
                @if (item.secondaryText) {
                  <span class="cc__secondary">{{ item.secondaryText }}</span>
                }
              </span>
            </label>
          }
        </div>
      </fieldset>
      @if (error()) {
        <p class="cc__error" role="alert" [attr.id]="errorId">{{ error() }}</p>
      } @else if (hint()) {
        <p class="cc__hint" [attr.id]="hintId">{{ hint() }}</p>
      }
    </div>
  `,
  styles: [CHOICE_STYLES],
})
export class RadioGroupComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);

  private readonly lookups = inject(LookupService);
  readonly groupName = nextFormId('radio');
  readonly hintId = `${this.groupName}-hint`;
  readonly errorId = `${this.groupName}-error`;
  readonly options = signal<LookupItem[]>([]);
  readonly value = signal<string | null>(null);
  private readonly disabledByForm = signal(false);
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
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

  choose(id: string): void {
    this.value.set(id);
    this.propagate(id);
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

  private load(name: string): void {
    this.sub?.unsubscribe();
    this.sub = this.lookups.search(name, { pageSize: 100 }).subscribe({
      next: (page) => this.options.set(page.items),
      error: () => this.options.set([]),
    });
  }
}
