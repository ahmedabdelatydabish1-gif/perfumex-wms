import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';
import { debounce, Subject, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { describedByIds, nextFormId, valueAccessor } from './form-control';
import { FormFieldComponent } from './form-field.component';
import { barcodeOf, LookupItem } from './lookup.models';
import { LookupListController } from './lookup-list';
import { LookupService } from './lookup.service';

/**
 * Multi-select with chips. The value is the list of chosen ids.
 * - Each chip has its own remove button; Backspace in an empty search removes the last chip.
 * - "Select all shown" picks the loaded results, up to the maximum.
 * - maxSelections caps the choices; further options are disabled and a note says so.
 * - Search is server-side and paged, like the searchable select. Saved values are labelled on load.
 */
@Component({
  selector: 'app-multi-select',
  imports: [FormFieldComponent, TranslatePipe],
  providers: [valueAccessor(MultiSelectComponent)],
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
      <div class="ms">
        <div class="ctl-box" [class.ctl-box--invalid]="!!error()" (click)="focusSearch()">
          @for (item of selectedItems(); track item.id) {
            <span class="ms__chip">
              <span class="ms__chip-text">{{ item.code }} · {{ item.name }}</span>
              @if (!item.isActive) {
                <span class="ms__flag">{{ 'form.inactive' | t }}</span>
              }
              @if (!isDisabled()) {
                <button
                  type="button"
                  class="ms__chip-remove"
                  [attr.aria-label]="tr('form.removeItem', { name: item.name })"
                  (mousedown)="$event.preventDefault()"
                  (click)="$event.stopPropagation(); remove(item.id)"
                >
                  ×
                </button>
              }
            </span>
          }
          <input
            #searchInput
            class="ms__input"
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
            [attr.placeholder]="selectedItems().length > 0 ? null : placeholderText()"
            [value]="query()"
            [disabled]="isDisabled()"
            (input)="onInput($event)"
            (focus)="onFocus()"
            (blur)="onBlur()"
            (keydown)="onKeydown($event)"
          />
        </div>
        <div class="ms__meta">
          <span>{{ tr('form.selectedCount', { n: selectedItems().length }) }}</span>
          @if (atLimit()) {
            <span class="ms__limit">{{ tr('form.maxSelections', { n: maxSelections() ?? 0 }) }}</span>
          }
        </div>
        @if (open()) {
          <ul
            class="ms__list"
            role="listbox"
            aria-multiselectable="true"
            [attr.id]="listId"
            [attr.aria-label]="label() ?? placeholderText()"
            (scroll)="onListScroll($event)"
          >
            @if (allowSelectAll() && !atLimit() && list.items().length > 0) {
              <li class="ms__all" role="presentation">
                <button type="button" class="ms__all-btn" (mousedown)="$event.preventDefault(); selectAllShown()">
                  {{ tr('form.selectAll') }}
                </button>
              </li>
            }
            @if (!canSearch()) {
              <li class="ms__status">{{ tr('form.minChars', { n: minChars() }) }}</li>
            } @else if (list.failed()) {
              <li class="ms__status ms__status--error">{{ tr('form.loadFailed') }}</li>
            } @else if (list.items().length === 0 && !list.loading()) {
              <li class="ms__status">{{ tr('form.noResults') }}</li>
            }
            @for (item of list.items(); track item.id; let i = $index) {
              <li
                role="option"
                class="ms__option"
                [attr.id]="optionId(i)"
                [attr.aria-selected]="isSelected(item.id)"
                [attr.aria-disabled]="!item.isActive || (atLimit() && !isSelected(item.id)) ? 'true' : null"
                [class.ms__option--active]="i === activeIndex()"
                (mousedown)="$event.preventDefault(); toggle(item)"
                (mouseenter)="activeIndex.set(i)"
              >
                <span class="ms__check" aria-hidden="true">{{ isSelected(item.id) ? '✓' : '' }}</span>
                <span class="ms__code">{{ item.code }}</span>
                <span class="ms__name">{{ item.name }}</span>
                @if (item.secondaryText) {
                  <span class="ms__secondary">{{ item.secondaryText }}</span>
                }
              </li>
            }
            @if (list.loading()) {
              <li class="ms__status" role="presentation">{{ tr('form.loading') }}</li>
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
      .ms {
        position: relative;
      }
      .ms__chip {
        display: inline-flex;
        align-items: center;
        gap: var(--space-1);
        max-width: 100%;
        padding: 2px 4px 2px 10px;
        border-radius: 999px;
        background: color-mix(in srgb, var(--color-brand) 12%, transparent);
        color: var(--color-text);
        font-size: var(--font-size-sm);
      }
      .ms__chip-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ms__flag {
        color: var(--color-danger);
        font-size: 11px;
      }
      .ms__chip-remove {
        width: 22px;
        height: 22px;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--color-muted);
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
      }
      .ms__chip-remove:hover {
        background: var(--color-surface);
      }
      .ms__input {
        flex: 1 1 120px;
        min-width: 120px;
        height: 30px;
        border: 0;
        outline: none;
        background: transparent;
        color: var(--color-text);
        font: inherit;
        font-size: var(--font-size-md);
        text-align: start;
      }
      .ms__meta {
        display: flex;
        justify-content: space-between;
        gap: var(--space-2);
        margin-top: var(--space-1);
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ms__limit {
        color: var(--color-accent);
      }
      .ms__list {
        position: absolute;
        inset-inline: 0;
        top: 100%;
        z-index: 20;
        max-height: 320px;
        overflow-y: auto;
        margin: 4px 0 0;
        padding: var(--space-1);
        list-style: none;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
      }
      .ms__all {
        padding: var(--space-1) var(--space-2);
        border-bottom: 1px solid var(--color-border);
      }
      .ms__all-btn {
        border: 0;
        background: transparent;
        color: var(--color-brand);
        font: inherit;
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-strong);
        cursor: pointer;
      }
      .ms__option {
        display: grid;
        grid-template-columns: 20px auto 1fr;
        align-items: center;
        gap: 0 var(--space-2);
        padding: var(--space-2) var(--space-3);
        border-radius: var(--radius-sm);
        cursor: pointer;
      }
      .ms__option--active {
        background: color-mix(in srgb, var(--color-brand) 10%, transparent);
      }
      .ms__option[aria-disabled='true'] {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .ms__check {
        color: var(--color-brand);
        font-weight: var(--font-weight-strong);
      }
      .ms__code {
        font-family: ui-monospace, monospace;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ms__name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ms__secondary {
        grid-column: 3;
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ms__status {
        padding: var(--space-2) var(--space-3);
        font-size: var(--font-size-sm);
        color: var(--color-muted);
      }
      .ms__status--error {
        color: var(--color-danger);
      }
    `,
  ],
})
export class MultiSelectComponent implements ControlValueAccessor {
  readonly lookup = input.required<string>();
  readonly label = input<string | null>(null);
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly required = input(false);
  readonly readOnly = input(false);
  readonly minChars = input(0);
  readonly debounceMs = input(300);
  readonly pageSize = input(20);
  /** Most items that can be chosen. Null means no limit. */
  readonly maxSelections = input<number | null>(null);
  /** Shows "Select all shown" for the loaded results, up to the maximum. */
  readonly allowSelectAll = input(false);

  private readonly lookups = inject(LookupService);
  private readonly language = inject(LanguageService);
  readonly list = new LookupListController(this.lookups, () => this.lookup(), inject(DestroyRef));
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly id = nextFormId('ms');
  readonly hintId = `${this.id}-hint`;
  readonly errorId = `${this.id}-error`;
  readonly listId = `${this.id}-list`;

  readonly open = signal(false);
  readonly query = signal('');
  readonly activeIndex = signal(-1);
  readonly selectedItems = signal<LookupItem[]>([]);
  private readonly disabledByForm = signal(false);

  readonly isDisabled = computed(() => this.disabledByForm() || this.readOnly());
  readonly atLimit = computed(() => {
    const max = this.maxSelections();
    return max !== null && this.selectedItems().length >= max;
  });
  readonly canSearch = computed(() => this.query().trim().length >= this.minChars());
  readonly describedBy = computed(() => describedByIds(this.error(), this.errorId, this.hint(), this.hintId));
  readonly placeholderText = computed(() => this.placeholder() ?? this.tr('form.searchPlaceholder'));

  private readonly typed = new Subject<void>();
  private submitWhenLoaded = false;
  private propagate: (value: string[]) => void = () => undefined;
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

  isSelected(id: string): boolean {
    return this.selectedItems().some((item) => item.id === id);
  }

  focusSearch(): void {
    this.searchInput()?.nativeElement.focus();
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
          this.toggle(active);
          return;
        }
        this.open.set(true);
        this.submitWhenLoaded = true;
        this.runSearch();
        return;
      }
      case 'Backspace': {
        const chosen = this.selectedItems();
        const last = chosen[chosen.length - 1];
        if (this.query() === '' && last) {
          this.remove(last.id);
        }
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

  toggle(item: LookupItem): void {
    if (!item.isActive || this.isDisabled()) return;
    if (this.isSelected(item.id)) {
      this.commit(this.selectedItems().filter((chosen) => chosen.id !== item.id));
    } else if (!this.atLimit()) {
      this.commit([...this.selectedItems(), item]);
    }
    this.query.set('');
    this.activeIndex.set(-1);
  }

  remove(id: string): void {
    if (this.isDisabled()) return;
    this.commit(this.selectedItems().filter((chosen) => chosen.id !== id));
  }

  selectAllShown(): void {
    const max = this.maxSelections();
    const room = max === null ? Number.POSITIVE_INFINITY : max - this.selectedItems().length;
    const additions = this.list.items().filter((item) => item.isActive && !this.isSelected(item.id));
    this.commit([...this.selectedItems(), ...additions.slice(0, room)]);
  }

  writeValue(ids: string[] | null): void {
    const wanted = ids ?? [];
    const kept = this.selectedItems().filter((item) => wanted.includes(item.id));
    this.selectedItems.set(kept);
    const missing = wanted.filter((id) => !kept.some((item) => item.id === id));
    if (missing.length === 0) return;
    this.lookups.resolve(this.lookup(), missing).subscribe({
      next: (items) => {
        const merged = wanted
          .map((id) => this.selectedItems().find((item) => item.id === id) ?? items.find((item) => item.id === id))
          .filter((item): item is LookupItem => item !== undefined);
        this.selectedItems.set(merged);
      },
      error: () => undefined,
    });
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

  private commit(items: LookupItem[]): void {
    this.selectedItems.set(items);
    this.propagate(items.map((item) => item.id));
  }

  private searchQuery() {
    return { search: this.query(), pageSize: this.pageSize() };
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
      this.toggle(match);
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
}
