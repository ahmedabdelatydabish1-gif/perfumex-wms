import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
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
 * Server-side searchable select.
 * - Results come from the lookup API, debounced, one page at a time as the user scrolls.
 * - Each row shows code, name and a secondary line. Inactive items are not offered; a saved inactive value
 *   is still shown, flagged "Inactive".
 * - Keyboard: arrows move, Enter picks, Escape closes, Tab leaves. A scanner that types a barcode and
 *   presses Enter picks the matching item straight away.
 * - Dependent: when parentId is bound, the field stays disabled until a parent is chosen, reloads when the
 *   parent changes, and clears a selection that does not belong to the new parent.
 * - Lazy: nothing is loaded until the user opens the list, except the label of a saved value.
 */
@Component({
  selector: 'app-searchable-select',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(SearchableSelectComponent)],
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
      <div class="ss">
        <input
          class="ctl ss__input"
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
          [attr.aria-label]="label() ? null : placeholderText()"
          [attr.placeholder]="placeholderText()"
          [value]="displayText()"
          [disabled]="isDisabled()"
          [readOnly]="readOnly()"
          (input)="onInput($event)"
          (focus)="onFocus()"
          (blur)="onBlur()"
          (keydown)="onKeydown($event)"
        />
        @if (selected() && !selected()?.isActive) {
          <span class="ss__flag">{{ 'form.inactive' | t }}</span>
        }
        @if (selected() && allowClear() && !isDisabled()) {
          <button
            type="button"
            class="ss__clear"
            [attr.aria-label]="tr('form.clear')"
            (mousedown)="$event.preventDefault()"
            (click)="clear()"
          >
            ×
          </button>
        }
        @if (open()) {
          <ul
            class="ss__list"
            role="listbox"
            [attr.id]="listId"
            [attr.aria-label]="label() ?? placeholderText()"
            (scroll)="onListScroll($event)"
          >
            @if (!canSearch()) {
              <li class="ss__status">{{ tr('form.minChars', { n: minChars() }) }}</li>
            } @else if (list.failed()) {
              <li class="ss__status ss__status--error">{{ tr('form.loadFailed') }}</li>
            } @else if (list.items().length === 0 && !list.loading()) {
              <li class="ss__status">{{ tr('form.noResults') }}</li>
            }
            @for (item of list.items(); track item.id; let i = $index) {
              <li
                role="option"
                class="ss__option"
                [attr.id]="optionId(i)"
                [attr.aria-selected]="item.id === value()"
                [class.ss__option--active]="i === activeIndex()"
                (mousedown)="$event.preventDefault(); choose(item)"
                (mouseenter)="activeIndex.set(i)"
              >
                <span class="ss__code">{{ item.code }}</span>
                <span class="ss__name">{{ item.name }}</span>
                @if (item.secondaryText) {
                  <span class="ss__secondary">{{ item.secondaryText }}</span>
                }
              </li>
            }
            @if (list.loading()) {
              <li class="ss__status" role="presentation">{{ tr('form.loading') }}</li>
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
      .ss {
        position: relative;
      }
      .ss__input {
        padding-inline-end: 64px;
      }
      .ss__clear {
        position: absolute;
        top: 50%;
        inset-inline-end: 6px;
        transform: translateY(-50%);
        width: 28px;
        height: 28px;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--color-muted);
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .ss__clear:hover {
        background: var(--color-background);
      }
      .ss__flag {
        position: absolute;
        top: 50%;
        inset-inline-end: 40px;
        transform: translateY(-50%);
        padding: 2px 6px;
        border-radius: 999px;
        font-size: 12px;
        color: var(--color-danger);
        background: color-mix(in srgb, var(--color-danger) 10%, transparent);
        pointer-events: none;
      }
      .ss__list {
        position: absolute;
        inset-inline: 0;
        top: calc(100% + 4px);
        z-index: 20;
        max-height: 320px;
        overflow-y: auto;
        margin: 0;
        padding: var(--space-1);
        list-style: none;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
      }
      .ss__option {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 0 var(--space-2);
        padding: var(--space-2) var(--space-3);
        border-radius: var(--radius-sm);
        cursor: pointer;
      }
      .ss__option--active {
        background: color-mix(in srgb, var(--color-brand) 10%, transparent);
      }
      .ss__option[aria-selected='true'] {
        font-weight: var(--font-weight-strong);
      }
      .ss__code {
        font-family: ui-monospace, monospace;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ss__name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ss__secondary {
        grid-column: 2;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ss__status {
        padding: var(--space-2) var(--space-3);
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ss__status--error {
        color: var(--color-danger);
      }
    `,
  ],
})
export class SearchableSelectComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  /** Characters needed before the first search runs. */
  readonly minChars = input(0);
  readonly debounceMs = input(300);
  readonly pageSize = input(20);
  readonly allowClear = input(true);
  /** Leave unset for an independent field. For a dependent field, bind the parent's id (null until chosen). */
  readonly parentId = input<string | null | undefined>(undefined);

  /** The chosen item, or null when cleared. Use it to fill related fields. */
  readonly picked = output<LookupItem | null>();

  private readonly lookups = inject(LookupService);
  private readonly language = inject(LanguageService);
  readonly list = new LookupListController(this.lookups, () => this.lookup(), inject(DestroyRef));

  readonly id = nextFormId('ss');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly listId = `${this.id}-list`;

  readonly open = signal(false);
  readonly query = signal('');
  readonly activeIndex = signal(-1);
  readonly value = signal<string | null>(null);
  readonly selected = signal<LookupItem | null>(null);
  private readonly disabledByForm = signal(false);

  private readonly waitingForParent = computed(() => this.parentId() !== undefined && !this.parentId());
  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly() || this.waitingForParent());
  readonly canSearch = computed(() => this.query().trim().length >= this.minChars());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  readonly displayText = computed(() => {
    if (this.open()) return this.query();
    const selected = this.selected();
    return selected ? `${selected.code} · ${selected.name}` : '';
  });
  readonly placeholderText = computed(() => {
    if (this.waitingForParent()) return this.tr('form.chooseParentFirst');
    return this.placeholder() ?? this.tr('form.searchPlaceholder');
  });

  private readonly typed = new Subject<void>();
  private submitWhenLoaded = false;
  private parentReady = false;
  private propagate: (value: string | null) => void = () => undefined;
  private touchedFn: () => void = () => undefined;

  constructor() {
    this.typed
      .pipe(
        debounce(() => timer(this.debounceMs())),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.runSearch());

    effect(() => {
      const parent = this.parentId();
      untracked(() => this.onParentChanged(parent));
    });
  }

  tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }

  optionId(index: number): string {
    return `${this.id}-opt-${index}`;
  }

  onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.open.set(true);
    this.activeIndex.set(-1);
    this.typed.next();
  }

  onFocus(): void {
    if (this.isDisabled()) return;
    this.open.set(true);
    this.activeIndex.set(-1);
    if (this.list.items().length === 0 && !this.list.loading()) {
      this.runSearch();
    }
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
          this.onFocus();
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
        // Nothing highlighted: search now (a scanner sends Enter right after the barcode).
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

  onListScroll(event: Event): void {
    const element = event.target as HTMLElement;
    if (element.scrollTop + element.clientHeight >= element.scrollHeight - 24) {
      this.list.more(this.searchQuery());
    }
  }

  choose(item: LookupItem): void {
    if (!item.isActive || this.isDisabled()) return;
    this.selected.set(item);
    this.value.set(item.id);
    this.propagate(item.id);
    this.picked.emit(item);
    this.close();
  }

  clear(): void {
    this.clearSelection();
    this.query.set('');
  }

  writeValue(id: string | null): void {
    this.value.set(id ?? null);
    if (!id) {
      this.selected.set(null);
      return;
    }
    if (this.selected()?.id === id) return;
    this.lookups.resolve(this.lookup(), [id]).subscribe({
      next: (items) => {
        if (this.value() === id) {
          this.selected.set(items[0] ?? null);
        }
      },
      error: () => this.selected.set(null),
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

  private searchQuery() {
    return { search: this.query(), pageSize: this.pageSize(), parentId: this.parentId() ?? null };
  }

  private runSearch(): void {
    if (this.isDisabled() || !this.canSearch()) {
      this.list.clear();
      return;
    }
    this.list.restart(this.searchQuery(), (items) => this.afterLoad(items));
  }

  private afterLoad(items: LookupItem[]): void {
    if (!this.submitWhenLoaded) {
      this.activeIndex.set(items.length > 0 ? 0 : -1);
      return;
    }
    this.submitWhenLoaded = false;
    const typed = this.query().trim().toLowerCase();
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

  private close(): void {
    this.open.set(false);
    this.query.set('');
    this.activeIndex.set(-1);
    this.submitWhenLoaded = false;
    this.list.clear();
  }

  private clearSelection(): void {
    if (!this.value() && !this.selected()) return;
    this.value.set(null);
    this.selected.set(null);
    this.propagate(null);
    this.picked.emit(null);
  }

  private onParentChanged(parent: string | null | undefined): void {
    if (parent === undefined) return;
    if (!this.parentReady) {
      // First run: keep a saved value (edit form or draft) until its parent is known to differ.
      this.parentReady = true;
      return;
    }
    const current = this.value();
    if (!parent) {
      this.clearSelection();
    } else if (current) {
      this.lookups.validateParent(this.lookup(), current, parent).subscribe({
        next: (valid) => {
          if (!valid) this.clearSelection();
        },
        error: () => this.clearSelection(),
      });
    }
    this.list.clear();
    if (this.open()) {
      this.runSearch();
    }
  }
}
