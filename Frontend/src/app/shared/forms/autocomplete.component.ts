import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor } from '@angular/forms';
import { debounce, Subject, timer } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';
import { barcodeOf, LookupItem } from './lookup.models';
import { LookupListController } from './lookup-list';
import { LookupService } from './lookup.service';

/**
 * Autocomplete: suggestions appear while the user types (after minChars), matched on code, name,
 * barcode and reference by the lookup API, in the UI language.
 * The value is the chosen item's id; `picked` emits the full item. Editing the text after a choice
 * clears the choice, so a typed-over value never stays selected.
 * A scanner that types a barcode and presses Enter picks the single matching suggestion.
 */
@Component({
  selector: 'app-autocomplete',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(AutocompleteComponent)],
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
      [loading]="list.loading() && open()"
      [readOnly]="readOnly()"
    >
      <div class="ac">
        <input
          class="ctl"
          type="text"
          role="combobox"
          autocomplete="off"
          spellcheck="false"
          aria-haspopup="listbox"
          aria-autocomplete="list"
          [attr.id]="id"
          [attr.aria-expanded]="open()"
          [attr.aria-controls]="listId"
          [attr.aria-activedescendant]="activeIndex() >= 0 ? optionId(activeIndex()) : null"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-required]="required() ? 'true' : null"
          [attr.aria-describedby]="describedBy()"
          [attr.placeholder]="placeholder() ?? tr('form.searchPlaceholder')"
          [value]="typedText()"
          [disabled]="isDisabled()"
          [readOnly]="readOnly()"
          (input)="onInput($event)"
          (blur)="onBlur()"
          (keydown)="onKeydown($event)"
        />
        @if (open()) {
          <ul
            class="ac__list"
            role="listbox"
            [attr.id]="listId"
            [attr.aria-label]="label() ?? ''"
          >
            @if (!canSearch()) {
              <li class="ac__status">{{ tr('form.minChars', { n: minChars() }) }}</li>
            } @else if (list.failed()) {
              <li class="ac__status ac__status--error">{{ tr('form.loadFailed') }}</li>
            } @else if (list.items().length === 0 && !list.loading()) {
              <li class="ac__status">{{ tr('form.noResults') }}</li>
            }
            @for (item of list.items(); track item.id; let i = $index) {
              <li
                role="option"
                class="ac__option"
                [attr.id]="optionId(i)"
                [attr.aria-selected]="i === activeIndex()"
                [class.ac__option--active]="i === activeIndex()"
                (mousedown)="$event.preventDefault(); choose(item)"
                (mouseenter)="activeIndex.set(i)"
              >
                <span class="ac__code">{{ item.code }}</span>
                <span class="ac__name">{{ item.name }}</span>
                @if (item.secondaryText) {
                  <span class="ac__secondary">{{ item.secondaryText }}</span>
                }
              </li>
            }
          </ul>
        }
      </div>
    </app-form-field>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .ac {
        position: relative;
      }
      .ac__list {
        position: absolute;
        inset-inline: 0;
        top: calc(100% + 4px);
        z-index: 20;
        max-height: 280px;
        overflow-y: auto;
        margin: 0;
        padding: var(--space-1);
        list-style: none;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
      }
      .ac__option {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0 var(--space-2);
        padding: var(--space-2) var(--space-3);
        border-radius: var(--radius-sm);
        cursor: pointer;
      }
      .ac__option--active {
        background: color-mix(in srgb, var(--color-brand) 10%, transparent);
      }
      .ac__code {
        font-family: ui-monospace, monospace;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ac__name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ac__secondary {
        grid-column: 2;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ac__status {
        padding: var(--space-2) var(--space-3);
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ac__status--error {
        color: var(--color-danger);
      }
    `,
  ],
})
export class AutocompleteComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Characters needed before suggestions appear. */
  readonly minChars = input(2);
  readonly debounceMs = input(250);
  readonly pageSize = input(10);

  /** The chosen item, or null when the choice is cleared. */
  readonly picked = output<LookupItem | null>();

  private readonly lookups = inject(LookupService);
  private readonly language = inject(LanguageService);
  readonly list = new LookupListController(this.lookups, () => this.lookup(), inject(DestroyRef));

  readonly id = nextFormId('ac');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly listId = `${this.id}-list`;

  readonly open = signal(false);
  readonly activeIndex = signal(-1);
  readonly typedText = signal('');
  readonly value = signal<string | null>(null);
  readonly selected = signal<LookupItem | null>(null);
  private readonly disabledByForm = signal(false);

  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly canSearch = computed(() => this.typedText().trim().length >= this.minChars());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));

  private readonly typed = new Subject<void>();
  private submitWhenLoaded = false;
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  constructor() {
    this.typed
      .pipe(
        debounce(() => timer(this.debounceMs())),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.runSearch());
  }

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  optionId(index: number): string {
    return `${this.id}-opt-${index}`;
  }

  onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.typedText.set(text);
    const current = this.selected();
    if (current && text !== current.name) {
      this.clearSelection();
    }
    this.open.set(true);
    this.activeIndex.set(-1);
    this.typed.next();
  }

  onBlur(): void {
    this.touchedFn();
    this.close();
  }

  onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled()) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (!this.open()) {
          this.open.set(true);
          this.runSearch();
          return;
        }
        this.move(event.key === 'ArrowDown' ? 1 : -1);
        return;
      case 'Enter': {
        event.preventDefault();
        const active = this.list.items()[this.activeIndex()];
        if (this.open() && active) {
          this.choose(active);
          return;
        }
        this.open.set(true);
        this.submitWhenLoaded = true;
        this.runSearch();
        return;
      }
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          this.close();
        }
        return;
      case 'Tab':
        this.close();
        return;
      default:
        return;
    }
  }

  choose(item: LookupItem): void {
    if (!item.isActive || this.isDisabled()) return;
    this.selected.set(item);
    this.value.set(item.id);
    this.typedText.set(item.name);
    this.propagate(item.id);
    this.picked.emit(item);
    this.close();
  }

  writeValue(id: string | null): void {
    this.value.set(id ?? null);
    if (!id) {
      this.selected.set(null);
      this.typedText.set('');
      return;
    }
    if (this.selected()?.id === id) return;
    this.lookups.resolve(this.lookup(), [id]).subscribe({
      next: (items) => {
        const item = items[0] ?? null;
        if (this.value() === id) {
          this.selected.set(item);
          this.typedText.set(item?.name ?? '');
        }
      },
      error: () => undefined,
    });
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

  private runSearch(): void {
    if (this.isDisabled() || !this.canSearch()) {
      this.list.clear();
      return;
    }
    this.list.restart({ search: this.typedText(), pageSize: this.pageSize() }, (items) => this.afterLoad(items));
  }

  private afterLoad(items: LookupItem[]): void {
    if (!this.submitWhenLoaded) {
      this.activeIndex.set(items.length > 0 ? 0 : -1);
      return;
    }
    this.submitWhenLoaded = false;
    const typed = this.typedText().trim().toLowerCase();
    const match =
      items.find((item) => item.isActive && barcodeOf(item) === typed) ?? (items.length === 1 ? items[0] : undefined);
    if (match) {
      this.choose(match);
    }
  }

  private move(delta: number): void {
    const count = this.list.items().length;
    if (count === 0) return;
    const current = this.activeIndex();
    const next = current < 0 ? (delta > 0 ? 0 : count - 1) : (current + delta + count) % count;
    this.activeIndex.set(next);
    queueMicrotask(() => document.getElementById(this.optionId(next))?.scrollIntoView({ block: 'nearest' }));
  }

  private clearSelection(): void {
    if (!this.value() && !this.selected()) return;
    this.value.set(null);
    this.selected.set(null);
    this.propagate(null);
    this.picked.emit(null);
  }

  private close(): void {
    this.open.set(false);
    this.activeIndex.set(-1);
    this.submitWhenLoaded = false;
    this.list.clear();
  }
}
