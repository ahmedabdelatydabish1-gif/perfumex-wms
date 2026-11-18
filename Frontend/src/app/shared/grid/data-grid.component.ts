import {
  ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, input, signal, untracked,
} from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { translateText, TranslatePipe } from '../../core/i18n/translate.pipe';
import { EmptyStateComponent } from '../feedback/empty-state.component';
import { LoadingSkeletonComponent } from '../feedback/loading-skeleton.component';
import { GridAction, GridColumn, GridPage, GridQuery, GridSort, PAGE_SIZES } from './grid.models';
import { GridStorage, SavedFilter } from './grid-storage';

const FILTER_DEBOUNCE_MS = 300;

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * A reusable table. Paging, sorting and filtering happen on the server: each change asks the loader for
 * one page. Columns can be hidden, filters can be saved by name, and the current page exports to CSV.
 */
@Component({
  selector: 'app-data-grid',
  imports: [TranslatePipe, EmptyStateComponent, LoadingSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dg" [attr.aria-label]="gridId()">
      <div class="dg__bar">
        <div class="dg__group">
          <button type="button" class="dg__btn" [attr.aria-expanded]="columnsOpen()" (click)="columnsOpen.set(!columnsOpen())">
            {{ 'grid.columns' | t }}
          </button>
          <button type="button" class="dg__btn" [attr.title]="'grid.exportPage' | t" (click)="exportCsv()">
            {{ 'grid.export' | t }}
          </button>
          <button type="button" class="dg__btn" (click)="clearFilters()">{{ 'grid.clearFilters' | t }}</button>
        </div>
        <div class="dg__group">
          <select class="dg__select" [attr.aria-label]="'grid.savedFilters' | t" (change)="selectSaved($any($event.target).value)">
            <option value="">{{ 'grid.savedFilters' | t }}</option>
            @for (saved of savedFilters(); track saved.name) {
              <option [value]="saved.name" [selected]="saved.name === selectedSaved()">{{ saved.name }}</option>
            }
          </select>
          <input
            class="dg__input"
            type="text"
            [attr.aria-label]="'grid.filterName' | t"
            [attr.placeholder]="'grid.filterName' | t"
            [value]="filterName()"
            (input)="filterName.set($any($event.target).value)"
          />
          <button type="button" class="dg__btn" (click)="saveCurrentFilter()">{{ 'grid.saveFilter' | t }}</button>
          <button type="button" class="dg__btn" [disabled]="!selectedSaved()" (click)="removeSelectedFilter()">
            {{ 'grid.removeFilter' | t }}
          </button>
        </div>
      </div>

      @if (columnsOpen()) {
        <fieldset class="dg__columns">
          <legend>{{ 'grid.columns' | t }}</legend>
          @for (column of columns(); track column.key) {
            <label class="dg__check">
              <input type="checkbox" [checked]="visibleKeys().includes(column.key)" (change)="toggleColumn(column.key)" />
              <span>{{ column.labelKey | t }}</span>
            </label>
          }
        </fieldset>
      }

      <div class="dg__scroll" [attr.aria-busy]="loading() ? 'true' : null">
        <table class="dg__table">
          <thead>
            <tr>
              @for (column of shownColumns(); track column.key) {
                <th scope="col" [class.dg__end]="column.align === 'end'" [attr.aria-sort]="column.sortable ? sortState(column) : null">
                  @if (column.sortable) {
                    <button type="button" class="dg__sort" (click)="sortBy(column)">{{ column.labelKey | t }}</button>
                  } @else {
                    {{ column.labelKey | t }}
                  }
                </th>
              }
              @if (visibleActions().length > 0) {
                <th scope="col">{{ 'grid.actions' | t }}</th>
              }
            </tr>
            @if (hasFilters()) {
              <tr class="dg__filters">
                @for (column of shownColumns(); track column.key) {
                  <td>
                    @if (column.filterable) {
                      <input
                        class="dg__input"
                        type="search"
                        [attr.aria-label]="column.labelKey | t"
                        [value]="filterInputs()[column.key] ?? ''"
                        (input)="onFilter(column.key, $any($event.target).value)"
                      />
                    }
                  </td>
                }
                @if (visibleActions().length > 0) {
                  <td></td>
                }
              </tr>
            }
          </thead>
          <tbody>
            @for (row of rows(); track $index) {
              <tr>
                @for (column of shownColumns(); track column.key) {
                  <td [class.dg__end]="column.align === 'end'">{{ column.value(row) }}</td>
                }
                @if (visibleActions().length > 0) {
                  <td class="dg__row-actions">
                    @for (action of visibleActions(); track action.key) {
                      <button type="button" class="dg__btn" (click)="action.run(row)">{{ action.labelKey | t }}</button>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>

        @if (loading()) {
          <app-loading-skeleton [lines]="4" />
        }
        @if (failed()) {
          <p class="dg__error" role="alert">{{ 'form.loadFailed' | t }}</p>
        }
        @if (!loading() && !failed() && rows().length === 0) {
          <app-empty-state titleKey="grid.empty" />
        }
      </div>

      <div class="dg__footer">
        <button type="button" class="dg__btn" [disabled]="query().page <= 1" (click)="goToPage(query().page - 1)">
          {{ 'grid.prev' | t }}
        </button>
        <span>{{ 'grid.page' | t: { page: query().page, pages: pageCount() } }}</span>
        <button type="button" class="dg__btn" [disabled]="query().page >= pageCount()" (click)="goToPage(query().page + 1)">
          {{ 'grid.next' | t }}
        </button>
        <select class="dg__select" [attr.aria-label]="'grid.pageSize' | t" (change)="onPageSize($event)">
          @for (size of pageSizes; track size) {
            <option [value]="size" [selected]="size === query().pageSize">{{ size }}</option>
          }
        </select>
        <span class="dg__total">{{ 'grid.total' | t: { n: total() } }}</span>
      </div>
    </section>
  `,
  styles: [
    `
      .dg {
        display: flex;
        flex-direction: column;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: var(--shadow-sm);
        overflow: hidden;
      }
      .dg__bar,
      .dg__footer,
      .dg__group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--space-2);
      }
      .dg__bar {
        justify-content: space-between;
        padding: 14px 18px;
        background: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
      }
      .dg__btn,
      .dg__select,
      .dg__input {
        min-height: 38px;
        padding: 0 var(--space-3);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-sm);
        background: var(--color-surface);
        color: var(--color-text);
        font: inherit;
        font-size: var(--font-size-sm);
        font-weight: var(--font-weight-medium);
        box-shadow: var(--shadow-xs);
        transition: all 0.15s ease;
      }
      .dg__btn {
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .dg__btn:hover:not(:disabled) {
        background: var(--color-background);
        border-color: #cbd5e1;
        color: var(--color-brand);
      }
      .dg__btn:focus-visible,
      .dg__select:focus-visible,
      .dg__input:focus-visible {
        outline: none;
        border-color: var(--color-accent);
        box-shadow: 0 0 0 3px rgba(197, 160, 89, 0.18);
      }
      .dg__btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .dg__columns {
        display: flex;
        flex-wrap: wrap;
        gap: var(--space-3);
        background: var(--color-background);
        border-bottom: 1px solid var(--color-border);
        padding: 12px 18px;
      }
      .dg__check {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2);
        font-size: var(--font-size-sm);
        cursor: pointer;
      }
      .dg__scroll {
        overflow-x: auto;
      }
      .dg__table {
        width: 100%;
        border-collapse: collapse;
      }
      .dg__table th {
        background: var(--color-background);
        padding: 12px 18px;
        border-bottom: 1px solid var(--color-border);
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #475569;
        text-align: start;
        vertical-align: middle;
      }
      .dg__table td {
        padding: 14px 18px;
        border-bottom: 1px solid var(--color-border-subtle, var(--color-border-subtle));
        font-size: 13.5px;
        color: var(--color-text);
        text-align: start;
        vertical-align: middle;
        transition: background-color 0.1s ease;
      }
      .dg__table tbody tr:hover td {
        background-color: var(--color-background);
      }
      .dg__end {
        text-align: end !important;
      }
      .dg__sort {
        padding: 0;
        border: 0;
        background: none;
        font: inherit;
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #475569;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .dg__sort:hover {
        color: var(--color-text);
      }
      .dg__footer {
        padding: 12px 18px;
        background: var(--color-background);
        border-top: 1px solid var(--color-border);
        font-size: var(--font-size-sm);
      }
      .dg__error {
        color: var(--color-danger);
      }
      .dg__total {
        color: var(--color-muted);
        font-weight: var(--font-weight-medium);
      }
    `,
  ],
})
export class DataGridComponent<T> implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(LanguageService);

  readonly gridId = input.required<string>();
  readonly columns = input.required<GridColumn<T>[]>();
  readonly loader = input.required<(query: GridQuery) => Observable<GridPage<T>>>();
  readonly actions = input<GridAction<T>[]>([]);
  readonly permissions = input<readonly string[]>([]);

  readonly pageSizes = PAGE_SIZES;
  readonly query = signal<GridQuery>({ page: 1, pageSize: PAGE_SIZES[0], sort: null, filters: {} });
  readonly rows = signal<T[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly filterInputs = signal<Record<string, string>>({});
  readonly visibleKeys = signal<string[]>([]);
  readonly savedFilters = signal<SavedFilter[]>([]);
  readonly columnsOpen = signal(false);
  readonly filterName = signal('');
  readonly selectedSaved = signal('');

  readonly shownColumns = computed(() => this.columns().filter((column) => this.visibleKeys().includes(column.key)));
  readonly hasFilters = computed(() => this.shownColumns().some((column) => column.filterable));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.query().pageSize)));
  readonly visibleActions = computed(() =>
    this.actions().filter((action) => !action.permission || this.permissions().includes(action.permission)),
  );

  private storage!: GridStorage;
  private request?: Subscription;
  private filterTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const next = this.query();
      const load = this.loader();
      untracked(() => this.fetch(next, load));
    });
    this.destroyRef.onDestroy(() => {
      this.request?.unsubscribe();
      clearTimeout(this.filterTimer);
    });
  }

  ngOnInit(): void {
    this.storage = new GridStorage(this.gridId());
    const all = this.columns().map((column) => column.key);
    const stored = this.storage.columns(all).filter((key) => all.includes(key));
    this.visibleKeys.set(stored.length > 0 ? stored : all);
    this.savedFilters.set(this.storage.savedFilters());
  }

  sortBy(column: GridColumn<T>): void {
    if (!column.sortable) {
      return;
    }
    this.query.update((query) => {
      const current = query.sort?.key === column.key ? query.sort : null;
      let sort: GridSort | null = { key: column.key, dir: 'asc' };
      if (current?.dir === 'asc') {
        sort = { key: column.key, dir: 'desc' };
      } else if (current?.dir === 'desc') {
        sort = null;
      }
      return { ...query, page: 1, sort };
    });
  }

  sortState(column: GridColumn<T>): 'ascending' | 'descending' | 'none' {
    const sort = this.query().sort;
    if (sort?.key !== column.key) {
      return 'none';
    }
    return sort.dir === 'asc' ? 'ascending' : 'descending';
  }

  onFilter(key: string, value: string): void {
    this.filterInputs.update((inputs) => ({ ...inputs, [key]: value }));
    clearTimeout(this.filterTimer);
    this.filterTimer = setTimeout(() => this.applyFilters(this.filterInputs()), FILTER_DEBOUNCE_MS);
  }

  clearFilters(): void {
    this.filterInputs.set({});
    this.applyFilters({});
  }

  goToPage(page: number): void {
    const target = Math.min(Math.max(1, page), this.pageCount());
    this.query.update((query) => ({ ...query, page: target }));
  }

  onPageSize(event: Event): void {
    const size = Number((event.target as HTMLSelectElement).value);
    this.query.update((query) => ({ ...query, page: 1, pageSize: size }));
  }

  toggleColumn(key: string): void {
    const current = this.visibleKeys();
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    if (next.length === 0) {
      return;
    }
    this.visibleKeys.set(next);
    this.storage.saveColumns(next);
  }

  saveCurrentFilter(): void {
    const name = this.filterName().trim();
    if (!name) {
      return;
    }
    this.savedFilters.set(this.storage.saveFilter(name, this.query().filters));
    this.selectedSaved.set(name);
  }

  selectSaved(name: string): void {
    this.selectedSaved.set(name);
    if (name) {
      this.applySavedFilter(name);
    }
  }

  removeSelectedFilter(): void {
    const name = this.selectedSaved();
    if (!name) {
      return;
    }
    this.savedFilters.set(this.storage.removeFilter(name));
    this.selectedSaved.set('');
  }

  exportCsv(): void {
    const columns = this.shownColumns();
    const lang = this.language.lang();
    const header = columns.map((column) => csvCell(translateText(lang, column.labelKey)));
    const body = this.rows().map((row) => columns.map((column) => csvCell(column.value(row))).join(','));
    const blob = new Blob(['\uFEFF' + [header.join(','), ...body].join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.gridId()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  private applySavedFilter(name: string): void {
    const saved = this.savedFilters().find((item) => item.name === name);
    if (!saved) {
      return;
    }
    this.filterInputs.set({ ...saved.filters });
    this.query.update((query) => ({ ...query, page: 1, filters: { ...saved.filters } }));
  }

  private applyFilters(values: Record<string, string>): void {
    const filters: Record<string, string> = {};
    for (const [key, value] of Object.entries(values)) {
      const trimmed = value.trim();
      if (trimmed) {
        filters[key] = trimmed;
      }
    }
    this.query.update((query) => ({ ...query, page: 1, filters }));
  }

  private fetch(query: GridQuery, load: (query: GridQuery) => Observable<GridPage<T>>): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.failed.set(false);
    this.request = load(query).subscribe({
      next: (page) => {
        this.rows.set(page.items);
        this.total.set(page.total);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }
}
