import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { debounceTime, distinctUntilChanged, finalize, Subject } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { QuickAddComponent, BRAND_QUICK_ADD, MANUFACTURER_QUICK_ADD } from '../../../shared/forms/quick-add.component';
import { BrandDto, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-brands',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    SearchableSelectComponent,
    QuickAddComponent,
    HasPermissionDirective,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'nav.brands' | t }}</h1>
          <p class="master-data__hint">{{ 'masterData.brands.subtitle' | t }}</p>
        </div>
        <div class="master-data__actions">
          <app-quick-add [config]="quickAddConfig" (created)="onQuickCreated()" />
          <button mat-flat-button class="btn-primary" type="button" *hasPermission="'Brand.Create'" (click)="startCreate()">
            + {{ 'masterData.brands.new' | t }}
          </button>
        </div>
      </header>

      <div class="master-data__filters">
        <mat-form-field appearance="outline" class="master-data__search">
          <mat-label>{{ 'form.searchPlaceholder' | t }}</mat-label>
          <input matInput (input)="searchInput$.next($any($event.target).value)" />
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
              <th>{{ 'masterData.brands.logo' | t }}</th>
              <th>{{ 'form.code' | t }}</th>
              <th>{{ 'form.name' | t }}</th>
              <th>{{ 'form.nameAr' | t }}</th>
              <th>{{ 'form.country' | t }}</th>
              <th>{{ 'masterData.brands.manufacturer' | t }}</th>
              <th>{{ 'masterData.brands.classification' | t }}</th>
              <th>{{ 'form.status' | t }}</th>
              <th>{{ 'common.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr [class.master-data__inactive]="!row.isActive">
                <td>
                  @if (row.logoUrl) {
                    <img [src]="row.logoUrl" alt="Logo" class="brand-logo" />
                  } @else {
                    <div class="brand-logo-placeholder">🏷️</div>
                  }
                </td>
                <td><strong>{{ row.code }}</strong></td>
                <td>
                  <a class="brand-link" (click)="viewDetails(row.id)">{{ row.name }}</a>
                </td>
                <td>{{ row.nameAr || '—' }}</td>
                <td>{{ row.countryCode || '—' }}</td>
                <td>{{ row.manufacturerName || '—' }}</td>
                <td>
                  @if (row.classification) {
                    <span class="badge badge--class">{{ row.classification }}</span>
                  } @else {
                    —
                  }
                </td>
                <td>{{ (row.isActive ? 'form.active' : 'form.inactive') | t }}</td>
                <td>
                  <div class="action-buttons">
                    <button mat-button class="btn-action btn-action--details" type="button" (click)="viewDetails(row.id)">
                      {{ 'masterData.brands.details' | t }}
                    </button>
                    <button mat-button class="btn-action btn-action--edit" type="button" *hasPermission="'Brand.Edit'" (click)="startEdit(row)">
                      ✏️ {{ 'common.edit' | t }}
                    </button>
                    <button mat-button class="btn-action btn-action--delete" type="button" *hasPermission="'Brand.Edit'" (click)="deleteBrand(row.id, row.nameAr || row.name)">
                      🗑️ {{ 'common.delete' | t }}
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>

        <footer class="master-data__pager">
          <button mat-button class="btn-pager" type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)">
            {{ 'org.prev' | t }}
          </button>
          <span>{{ page() }} / {{ pageCount() }}</span>
          <button mat-button class="btn-pager" type="button" [disabled]="page() >= pageCount()" (click)="setPage(page() + 1)">
            {{ 'org.next' | t }}
          </button>
        </footer>
      }

      @if (editing()) {
        <form [formGroup]="form" (ngSubmit)="save()" class="master-data__form">
          <h2>{{ (editingId() ? 'masterData.brands.edit' : 'masterData.brands.new') | t }}</h2>

          @if (formError()) {
            <p class="master-data__error" role="alert">{{ formError() }}</p>
          }

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.code' | t }}</mat-label>
              <input matInput formControlName="code" />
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

            <app-searchable-select
              lookup="countries"
              [label]="'form.country' | t"
              formControlName="countryCode"
            />
          </div>

          <div class="master-data__two">
            <div class="field-with-add">
              <app-searchable-select
                lookup="manufacturers"
                [label]="'masterData.brands.manufacturer' | t"
                formControlName="manufacturerId"
              />
              <app-quick-add [config]="manufacturerQuickAdd" (created)="onManufacturerCreated($event)" />
            </div>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'masterData.brands.classification' | t }}</mat-label>
              <input matInput formControlName="classification" placeholder="Luxury, Niche, Designer, Mass Market, Artisanal..." />
            </mat-form-field>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.website' | t }}</mat-label>
              <input matInput formControlName="website" placeholder="https://example.com" />
            </mat-form-field>

            <div class="logo-upload-group">
              <label class="logo-label">{{ 'masterData.brands.uploadLogo' | t }}</label>
              <input type="file" accept="image/*" (change)="onFileSelected($event)" />
              @if (logoPreview()) {
                <img [src]="logoPreview()" alt="Preview" class="brand-logo-preview" />
              }
            </div>
          </div>

          <div class="master-data__two">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.description' | t }}</mat-label>
              <textarea matInput formControlName="description" rows="2"></textarea>
            </mat-form-field>

            <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>
          </div>

          <div class="master-data__actions form-actions">
            @if (editingId()) {
              <button mat-flat-button class="btn-form btn-form--delete" type="button" *hasPermission="'Brand.Edit'" (click)="deleteSelected()">
                {{ 'common.delete' | t }}
              </button>
            }
            <button mat-flat-button class="btn-form btn-form--cancel" type="button" (click)="cancel()">
              {{ 'form.cancel' | t }}
            </button>
            <button mat-flat-button class="btn-form btn-form--save" type="submit" [disabled]="saving()">
              {{ 'form.save' | t }}
            </button>
          </div>
        </form>
      }
    </section>
  `,
  styles: [
    `
      .master-data { display: grid; gap: 16px; }
      .master-data__header, .master-data__actions, .master-data__pager { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .master-data__search { max-width: 360px; }
      .master-data__table { width: 100%; border-collapse: collapse; }
      .master-data__table th, .master-data__table td { padding: 10px 8px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .master-data__inactive { opacity: 0.55; }
      .master-data__form { display: grid; gap: 12px; max-width: 850px; padding: 24px; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 12px; background: #fff; box-shadow: 0 2px 8px rgb(0 0 0 / 0.04); }
      .master-data__two { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; align-items: center; }
      .master-data__hint { opacity: 0.7; }
      .master-data__error { color: #b3261e; margin: 0; }
      .brand-logo { width: 36px; height: 36px; object-fit: contain; border-radius: 4px; border: 1px solid var(--color-border); }
      .brand-logo-placeholder { width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; background: var(--color-border-subtle); border-radius: 4px; font-size: 1.2rem; }
      .brand-logo-preview { width: 48px; height: 48px; object-fit: contain; border-radius: 6px; border: 1px solid #cbd5e1; margin-top: 4px; }
      .logo-upload-group { display: flex; flex-direction: column; gap: 4px; }
      .logo-label { font-size: 0.85rem; font-weight: 500; color: #475569; }
      .field-with-add { display: flex; align-items: center; gap: 8px; }
      .badge { padding: 2px 8px; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; }
      .badge--class { background: #fef3c7; color: #92400e; }
      .brand-link { color: var(--color-accent); cursor: pointer; text-decoration: none; font-weight: 600; }
      .brand-link:hover { color: var(--color-accent-hover); text-decoration: underline; }
      .action-buttons { display: flex; gap: 6px; align-items: center; }

      /* Styled Buttons */
      .btn-primary {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 18px;
        transition: background-color 0.15s ease-in-out;
      }
      .btn-primary:hover {
        background-color: #1d4ed8 !important;
      }

      .btn-action {
        font-size: 0.85rem;
        padding: 0 8px;
        line-height: 28px;
        height: 28px;
        border-radius: 6px;
        font-weight: 500;
        transition: all 0.15s ease-in-out;
      }
      .btn-action--details {
        color: #0284c7 !important;
        border: 1px solid rgb(2 132 199 / 0.3);
      }
      .btn-action--details:hover {
        background-color: rgb(2 132 199 / 0.1) !important;
      }
      .btn-action--edit {
        color: #2563eb !important;
        border: 1px solid rgb(37 99 235 / 0.3);
      }
      .btn-action--edit:hover {
        background-color: rgb(37 99 235 / 0.1) !important;
      }
      .btn-action--delete {
        color: #dc2626 !important;
        border: 1px solid rgb(220 38 38 / 0.3);
      }
      .btn-action--delete:hover {
        background-color: rgb(220 38 38 / 0.1) !important;
      }

      .form-actions {
        display: flex;
        gap: 12px;
        align-items: center;
        justify-content: flex-end;
        margin-top: 12px;
        border-top: 1px solid rgb(0 0 0 / 0.08);
        padding-top: 16px;
      }

      .btn-form {
        font-weight: 500;
        border-radius: 8px;
        padding: 0 20px;
        height: 38px;
        transition: background-color 0.15s ease-in-out;
      }
      .btn-form--delete {
        background-color: #dc2626 !important;
        color: #ffffff !important;
        margin-inline-end: auto;
      }
      .btn-form--delete:hover {
        background-color: #b91c1c !important;
      }
      .btn-form--cancel {
        background-color: #64748b !important;
        color: #ffffff !important;
      }
      .btn-form--cancel:hover {
        background-color: #475569 !important;
      }
      .btn-form--save {
        background-color: #2563eb !important;
        color: #ffffff !important;
      }
      .btn-form--save:hover {
        background-color: #1d4ed8 !important;
      }

      .btn-pager {
        border-radius: 6px;
        font-weight: 500;
      }
    `,
  ],
})
export class BrandsComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly quickAddConfig = BRAND_QUICK_ADD;
  protected readonly manufacturerQuickAdd = MANUFACTURER_QUICK_ADD;

  protected readonly rows = signal<BrandDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly pageCount = signal(1);
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly logoPreview = signal<string | null>(null);
  protected selectedFile: File | null = null;

  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    nameAr: [''],
    countryCode: [''],
    manufacturerId: [''],
    website: [''],
    classification: [''],
    description: [''],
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

  protected reload(): void {
    this.loading.set(true);
    this.api
      .listBrands({ search: this.search(), page: this.page(), pageSize: 20 })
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

  protected onQuickCreated(): void {
    this.toasts.show('form.saved');
    this.reload();
  }

  protected onManufacturerCreated(item: { id: string }): void {
    this.form.controls.manufacturerId.setValue(item.id);
  }

  protected viewDetails(id: string): void {
    this.router.navigate(['/master-data/brands', id]);
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.selectedFile = input.files[0];
      const reader = new FileReader();
      reader.onload = (e) => this.logoPreview.set(e.target?.result as string);
      reader.readAsDataURL(this.selectedFile);
    }
  }

  protected startCreate(): void {
    this.editingId.set(null);
    this.selectedFile = null;
    this.logoPreview.set(null);
    this.form.reset({
      code: '',
      name: '',
      nameAr: '',
      countryCode: '',
      manufacturerId: '',
      website: '',
      classification: '',
      description: '',
      isActive: true,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected startEdit(row: BrandDto): void {
    this.editingId.set(row.id);
    this.selectedFile = null;
    this.logoPreview.set(row.logoUrl ?? null);
    this.form.reset({
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      countryCode: row.countryCode ?? '',
      manufacturerId: row.manufacturerId ?? '',
      website: row.website ?? '',
      classification: row.classification ?? '',
      description: row.description ?? '',
      isActive: row.isActive,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected cancel(): void {
    this.editing.set(false);
  }

  protected deleteBrand(id: string, name?: string): void {
    const displayName = name ? ` "${name}"` : '';
    if (!confirm(`هل أنت متأكد من حذف البراند${displayName}؟`)) {
      return;
    }
    this.api.deleteBrand(id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        if (this.editingId() === id) {
          this.cancel();
        }
        this.reload();
      },
      error: (err: unknown) => {
        applyServerErrors(this.form, err, this.formError);
      },
    });
  }

  protected deleteSelected(): void {
    const id = this.editingId();
    if (!id) return;
    const name = this.form.controls.name.value;
    this.deleteBrand(id, name);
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
      ? this.api.updateBrand(this.editingId()!, {
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          countryCode: val.countryCode || null,
          manufacturerId: val.manufacturerId || null,
          website: val.website || null,
          classification: val.classification || null,
          description: val.description || null,
          isActive: val.isActive,
        })
      : this.api.createBrand({
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          countryCode: val.countryCode || null,
          manufacturerId: val.manufacturerId || null,
          website: val.website || null,
          classification: val.classification || null,
          description: val.description || null,
        });

    req$.subscribe({
      next: (brand) => {
        if (this.selectedFile) {
          this.api.uploadBrandLogo(brand.id, this.selectedFile).subscribe({
            next: () => {
              this.saving.set(false);
              this.toasts.show('form.saved');
              this.editing.set(false);
              this.reload();
            },
            error: () => {
              this.saving.set(false);
              this.toasts.show('form.saved');
              this.editing.set(false);
              this.reload();
            },
          });
        } else {
          this.saving.set(false);
          this.toasts.show('form.saved');
          this.editing.set(false);
          this.reload();
        }
      },
      error: (err: unknown) => {
        this.saving.set(false);
        applyServerErrors(this.form, err, this.formError);
      },
    });
  }
}
