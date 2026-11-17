import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { UomDto, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-uoms',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    HasPermissionDirective,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'nav.uoms' | t }}</h1>
          <p class="master-data__hint">{{ 'masterData.uoms.subtitle' | t }}</p>
        </div>
        <button mat-flat-button type="button" *hasPermission="'Item.Create'" (click)="startCreate()">
          {{ 'org.new' | t }}
        </button>
      </header>

      <div class="master-data__filters">
        <mat-form-field appearance="outline" class="master-data__search">
          <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
          <input matInput (input)="searchInput$.next($any($event.target).value)" />
        </mat-form-field>

        <mat-form-field appearance="outline" class="master-data__category-filter">
          <mat-label>{{ 'form.category' | t }}</mat-label>
          <mat-select [value]="selectedCategory()" (selectionChange)="onCategoryChange($event.value)">
            <mat-option value="">{{ 'form.all' | t }}</mat-option>
            <mat-option value="Count">{{ 'uom.category.count' | t }}</mat-option>
            <mat-option value="Volume">{{ 'uom.category.volume' | t }}</mat-option>
            <mat-option value="Weight">{{ 'uom.category.weight' | t }}</mat-option>
            <mat-option value="Packaging">{{ 'uom.category.packaging' | t }}</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      @if (loading()) {
        <p class="master-data__hint">{{ 'form.loading' | t }}</p>
      } @else if (rows().length === 0) {
        <p class="master-data__hint">{{ 'form.noResults' | t }}</p>
      } @else {
        <table class="master-data__table">
          <thead>
            <tr>
              <th>{{ 'form.code' | t }}</th>
              <th>{{ 'form.name' | t }}</th>
              <th>{{ 'form.nameAr' | t }}</th>
              <th>{{ 'form.symbol' | t }}</th>
              <th>{{ 'form.category' | t }}</th>
              <th>{{ 'form.decimalPlaces' | t }}</th>
              <th>{{ 'form.status' | t }}</th>
              <th class="visually-hidden">{{ 'common.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.master-data__inactive]="!row.isActive">
                <td><strong>{{ row.code }}</strong></td>
                <td>{{ row.name }}</td>
                <td>{{ row.nameAr || '—' }}</td>
                <td>{{ row.symbol || '—' }}</td>
                <td>{{ row.category }}</td>
                <td>{{ row.decimalPlaces }}</td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td>
                  <button mat-button type="button" *hasPermission="'Item.Edit'" (click)="startEdit(row)">
                    {{ 'common.edit' | t }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>

        <footer class="master-data__pager">
          <button mat-button type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)">{{ 'org.prev' | t }}</button>
          <span>{{ page() }} / {{ pageCount() }}</span>
          <button mat-button type="button" [disabled]="page() >= pageCount()" (click)="setPage(page() + 1)">{{ 'org.next' | t }}</button>
        </footer>
      }

      @if (editing()) {
        <form [formGroup]="form" (ngSubmit)="save()" class="master-data__form">
          <h2>{{ (editingId() ? 'masterData.uoms.edit' : 'masterData.uoms.new') | t }}</h2>

          @if (formError()) {
            <p class="master-data__error" role="alert">{{ formError() }}</p>
          }

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.code' | t }}</mat-label>
              <input matInput formControlName="code" [readonly]="!!editingId()" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.name' | t }}</mat-label>
              <input matInput formControlName="name" />
            </mat-form-field>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.nameAr' | t }}</mat-label>
              <input matInput formControlName="nameAr" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.symbol' | t }}</mat-label>
              <input matInput formControlName="symbol" />
            </mat-form-field>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.category' | t }}</mat-label>
              <mat-select formControlName="category">
                <mat-option value="Count">{{ 'uom.category.count' | t }}</mat-option>
                <mat-option value="Volume">{{ 'uom.category.volume' | t }}</mat-option>
                <mat-option value="Weight">{{ 'uom.category.weight' | t }}</mat-option>
                <mat-option value="Packaging">{{ 'uom.category.packaging' | t }}</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.decimalPlaces' | t }}</mat-label>
              <input matInput type="number" min="0" max="4" formControlName="decimalPlaces" />
            </mat-form-field>
          </div>

          <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>

          <div class="master-data__actions">
            <button mat-button type="button" (click)="cancel()">{{ 'form.cancel' | t }}</button>
            <button mat-flat-button type="submit" [disabled]="saving()">{{ 'form.save' | t }}</button>
          </div>
        </form>
      }
    </section>
  `,
  styles: [
    `
      .master-data { display: grid; gap: 16px; }
      .master-data__header, .master-data__actions, .master-data__pager { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .master-data__filters { display: flex; gap: 16px; flex-wrap: wrap; }
      .master-data__search { max-width: 360px; }
      .master-data__category-filter { width: 200px; }
      .master-data__table { width: 100%; border-collapse: collapse; }
      .master-data__table th, .master-data__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .master-data__inactive { opacity: 0.55; }
      .master-data__form { display: grid; gap: 8px; max-width: 760px; padding: 16px; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 12px; }
      .master-data__two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
      .master-data__hint { opacity: 0.7; }
      .master-data__error { color: #b3261e; margin: 0; }
      .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    `,
  ],
})
export class UomsComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly rows = signal<UomDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');
  protected readonly selectedCategory = signal('');
  protected readonly page = signal(1);
  protected readonly pageCount = signal(1);
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(20)]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    nameAr: [''],
    symbol: [''],
    category: ['Count', [Validators.required]],
    decimalPlaces: [0, [Validators.required, Validators.min(0), Validators.max(4)]],
    isActive: [true],
  });

  constructor() {
    this.searchInput$
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((term) => {
        this.search.set(term);
        this.page.set(1);
        this.reload();
      });

    this.reload();
  }

  protected onCategoryChange(cat: string): void {
    this.selectedCategory.set(cat);
    this.page.set(1);
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.api
      .listUoms({
        category: this.selectedCategory() || undefined,
        search: this.search(),
        page: this.page(),
        pageSize: 20,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (page) => {
          this.rows.set(page.items);
          this.pageCount.set(Math.max(1, Math.ceil(page.total / page.pageSize)));
        },
        error: () => this.toasts.show('form.loadFailed'),
      });
  }

  protected setPage(page: number): void {
    this.page.set(page);
    this.reload();
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      code: '',
      name: '',
      nameAr: '',
      symbol: '',
      category: 'Count',
      decimalPlaces: 0,
      isActive: true,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected startEdit(row: UomDto): void {
    this.editingId.set(row.id);
    this.form.reset({
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      symbol: row.symbol ?? '',
      category: row.category,
      decimalPlaces: row.decimalPlaces,
      isActive: row.isActive,
    });
    this.form.controls.code.disable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected cancel(): void {
    this.editing.set(false);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    this.saving.set(true);
    this.formError.set(null);

    const req$ = this.editingId()
      ? this.api.updateUom(this.editingId()!, {
          name: val.name,
          nameAr: val.nameAr || null,
          symbol: val.symbol || null,
          category: val.category,
          decimalPlaces: val.decimalPlaces,
          isActive: val.isActive,
        })
      : this.api.createUom({
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          symbol: val.symbol || null,
          category: val.category,
          decimalPlaces: val.decimalPlaces,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.editing.set(false);
        this.reload();
      },
      error: (err: unknown) => {
        applyServerErrors(this.form, err, this.formError);
      },
    });
  }
}
