import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { finalize } from 'rxjs';
import { applyServerErrors } from '../../../core/http/apply-server-errors';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import { QuickAddComponent, CATEGORY_QUICK_ADD } from '../../../shared/forms/quick-add.component';
import { ItemCategoryDto, ItemCategoryTreeNode, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-categories',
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
    <section class="cat-page">
      <header class="cat-page__header">
        <div>
          <h1>{{ 'nav.categories' | t }}</h1>
          <p class="cat-page__hint">{{ 'masterData.categories.subtitle' | t }}</p>
        </div>
        <div class="cat-page__actions">
          <app-quick-add [config]="quickAddConfig" (created)="onQuickCreated()" />
          <button mat-flat-button type="button" *hasPermission="'Category.Create'" (click)="startCreate()">
            {{ 'org.new' | t }}
          </button>
        </div>
      </header>

      <div class="cat-page__layout">
        <!-- Tree View -->
        <div class="cat-tree card">
          <div class="cat-tree__header">
            <h2>{{ 'masterData.categories.treeTitle' | t }}</h2>
            <button mat-button type="button" (click)="reload()">{{ 'common.refresh' | t }}</button>
          </div>

          @if (loading()) {
            <p class="cat-page__hint">{{ 'form.loading' | t }}</p>
          } @else if (tree().length === 0) {
            <p class="cat-page__hint">{{ 'form.noResults' | t }}</p>
          } @else {
            <div class="cat-tree__list">
              @for (node of tree(); track node.id) {
                <div class="cat-node">
                  <div
                    class="cat-node__row"
                    [class.cat-node__row--selected]="selectedId() === node.id"
                    (click)="selectCategory(node.id)"
                  >
                    <span class="cat-node__icon">📁</span>
                    <span class="cat-node__code"><strong>{{ node.code }}</strong></span>
                    <span class="cat-node__name">{{ node.name }}</span>
                    @if (node.nameAr) {
                      <span class="cat-node__ar">({{ node.nameAr }})</span>
                    }
                    @if (node.defaultStorageType) {
                      <span class="badge badge--storage">{{ node.defaultStorageType }}</span>
                    }
                    <span class="cat-node__spacer"></span>
                    <div class="cat-node__row-actions">
                      <button
                        type="button"
                        class="cat-node__action-btn cat-node__action-btn--edit"
                        title="{{ 'common.edit' | t }}"
                        (click)="$event.stopPropagation(); selectCategory(node.id)"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        class="cat-node__action-btn cat-node__action-btn--delete"
                        title="{{ 'common.delete' | t }}"
                        *hasPermission="'Category.Edit'"
                        (click)="$event.stopPropagation(); deleteCategoryById(node.id, node.nameAr || node.name)"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>

                  @if (node.children && node.children.length > 0) {
                    <div class="cat-node__children">
                      @for (child of node.children; track child.id) {
                        <div
                          class="cat-node__row cat-node__row--child"
                          [class.cat-node__row--selected]="selectedId() === child.id"
                          (click)="selectCategory(child.id)"
                        >
                          <span class="cat-node__icon">↳ 📄</span>
                          <span class="cat-node__code"><strong>{{ child.code }}</strong></span>
                          <span class="cat-node__name">{{ child.name }}</span>
                          @if (child.nameAr) {
                            <span class="cat-node__ar">({{ child.nameAr }})</span>
                          }
                          @if (child.defaultStorageType) {
                            <span class="badge badge--storage">{{ child.defaultStorageType }}</span>
                          }
                          <span class="cat-node__spacer"></span>
                          <div class="cat-node__row-actions">
                            <button
                              type="button"
                              class="cat-node__action-btn cat-node__action-btn--edit"
                              title="{{ 'common.edit' | t }}"
                              (click)="$event.stopPropagation(); selectCategory(child.id)"
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              class="cat-node__action-btn cat-node__action-btn--delete"
                              title="{{ 'common.delete' | t }}"
                              *hasPermission="'Category.Edit'"
                              (click)="$event.stopPropagation(); deleteCategoryById(child.id, child.nameAr || child.name)"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>

        <!-- Form Panel -->
        <div class="cat-form card">
          <h2>{{ (editingId() ? 'masterData.categories.edit' : 'masterData.categories.new') | t }}</h2>

          @if (formError()) {
            <p class="cat-page__error" role="alert">{{ formError() }}</p>
          }

          <form [formGroup]="form" (ngSubmit)="save()" class="cat-form__body">
            <div class="cat-form__row">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'form.code' | t }}</mat-label>
                <input matInput formControlName="code" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>{{ 'form.name' | t }}</mat-label>
                <input matInput formControlName="name" />
              </mat-form-field>
            </div>

            <div class="cat-form__row">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'form.nameAr' | t }}</mat-label>
                <input matInput formControlName="nameAr" />
              </mat-form-field>

              <app-searchable-select
                lookup="categories"
                [label]="'masterData.categories.parent' | t"
                formControlName="parentId"
              />
            </div>

            <div class="cat-form__row">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'masterData.categories.defaultStorage' | t }}</mat-label>
                <input matInput formControlName="defaultStorageType" placeholder="Ambient, Flammable, TemperatureControlled..." />
              </mat-form-field>

              <app-searchable-select
                lookup="tracking-methods"
                [label]="'masterData.categories.defaultTracking' | t"
                formControlName="defaultTrackingMethodId"
              />
            </div>

            <div class="cat-form__row">
              <app-searchable-select
                lookup="uoms"
                [label]="'masterData.categories.defaultUom' | t"
                formControlName="defaultUomId"
              />

              <mat-checkbox formControlName="isActive">{{ 'form.active' | t }}</mat-checkbox>
            </div>

            <mat-form-field appearance="outline">
              <mat-label>{{ 'form.description' | t }}</mat-label>
              <textarea matInput formControlName="description" rows="3"></textarea>
            </mat-form-field>

            <div class="cat-page__actions">
              @if (editingId()) {
                <button mat-flat-button class="cat-btn--delete" type="button" *hasPermission="'Category.Edit'" (click)="deleteSelected()">
                  {{ 'common.delete' | t }}
                </button>
              }
              <button mat-flat-button class="cat-btn--cancel" type="button" (click)="startCreate()">
                {{ 'form.cancel' | t }}
              </button>
              <button mat-flat-button color="primary" class="cat-btn--save" type="submit" [disabled]="saving()">
                {{ 'form.save' | t }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .cat-page { display: grid; gap: 16px; }
      .cat-page__header, .cat-page__actions { display: flex; gap: 12px; align-items: center; justify-content: space-between; }
      .cat-page__layout { display: grid; grid-template-columns: 1fr 1.2fr; gap: 20px; align-items: start; }
      @media (max-width: 900px) { .cat-page__layout { grid-template-columns: 1fr; } }
      .card { background: #fff; border: 1px solid rgb(0 0 0 / 0.08); border-radius: 12px; padding: 20px; }
      .cat-tree__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
      .cat-tree__list { display: flex; flex-direction: column; gap: 6px; max-height: 600px; overflow-y: auto; }
      .cat-node { display: flex; flex-direction: column; }
      .cat-node__row { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 6px; cursor: pointer; transition: background 0.15s; }
      .cat-node__row:hover { background: rgb(0 0 0 / 0.04); }
      .cat-node__row--selected { background: rgb(37 99 235 / 0.1); font-weight: 600; }
      .cat-node__children { margin-inline-start: 24px; border-inline-start: 2px dashed rgb(0 0 0 / 0.1); padding-inline-start: 8px; display: flex; flex-direction: column; gap: 4px; margin-top: 4px; }
      .cat-node__row--child { font-size: 0.92rem; }
      .cat-node__code { color: #1e293b; }
      .cat-node__name { color: #334155; }
      .cat-node__ar { color: var(--color-muted); font-size: 0.88rem; }
      .badge { padding: 2px 8px; border-radius: 9999px; font-size: 0.75rem; font-weight: 500; }
      .badge--storage { background: var(--color-border-subtle); color: #334155; border: 1px solid #cbd5e1; }
      .cat-node__spacer { flex: 1; }
      .cat-node__row-actions { display: flex; gap: 4px; opacity: 0.4; transition: opacity 0.15s; }
      .cat-node__row:hover .cat-node__row-actions { opacity: 1; }
      .cat-node__action-btn {
        background: transparent;
        border: 1px solid transparent;
        cursor: pointer;
        font-size: 13px;
        padding: 3px 6px;
        border-radius: 4px;
        line-height: 1;
        transition: all 0.15s ease-in-out;
      }
      .cat-node__action-btn--edit:hover {
        background: rgb(37 99 235 / 0.12);
        border-color: rgb(37 99 235 / 0.25);
      }
      .cat-node__action-btn--delete:hover {
        background: rgb(220 38 38 / 0.12);
        border-color: rgb(220 38 38 / 0.25);
      }
      .cat-form__body { display: grid; gap: 12px; margin-top: 12px; }
      .cat-form__row { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
      .cat-page__hint { opacity: 0.7; margin: 0; }
      .cat-page__error { color: #b3261e; margin: 0; }

      .cat-btn--delete {
        background-color: #dc2626 !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 18px;
        transition: background-color 0.15s ease-in-out;
      }
      .cat-btn--delete:hover {
        background-color: #b91c1c !important;
      }
      .cat-btn--cancel {
        background-color: #64748b !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 18px;
        transition: background-color 0.15s ease-in-out;
      }
      .cat-btn--cancel:hover {
        background-color: #475569 !important;
      }
      .cat-btn--save {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 18px;
        transition: background-color 0.15s ease-in-out;
      }
      .cat-btn--save:hover {
        background-color: #1d4ed8 !important;
      }
    `,
  ],
})
export class CategoriesComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly quickAddConfig = CATEGORY_QUICK_ADD;

  protected readonly tree = signal<ItemCategoryTreeNode[]>([]);
  protected readonly loading = signal(false);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    nameAr: [''],
    parentId: [''],
    defaultStorageType: [''],
    defaultTrackingMethodId: [''],
    defaultUomId: [''],
    description: [''],
    isActive: [true],
  });

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.api
      .getCategoryTree()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (tree) => this.tree.set(tree),
        error: () => this.toasts.show('form.loadFailed'),
      });
  }

  protected onQuickCreated(): void {
    this.toasts.show('form.saved');
    this.reload();
  }

  protected startCreate(): void {
    this.selectedId.set(null);
    this.editingId.set(null);
    this.form.reset({
      code: '',
      name: '',
      nameAr: '',
      parentId: '',
      defaultStorageType: '',
      defaultTrackingMethodId: '',
      defaultUomId: '',
      description: '',
      isActive: true,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
  }

  protected selectCategory(id: string): void {
    this.selectedId.set(id);
    this.editingId.set(id);
    this.api.getCategory(id).subscribe({
      next: (cat) => {
        this.form.reset({
          code: cat.code,
          name: cat.name,
          nameAr: cat.nameAr ?? '',
          parentId: cat.parentId ?? '',
          defaultStorageType: cat.defaultStorageType ?? '',
          defaultTrackingMethodId: cat.defaultTrackingMethodId ?? '',
          defaultUomId: cat.defaultUomId ?? '',
          description: cat.description ?? '',
          isActive: cat.isActive,
        });
        this.form.controls.code.enable();
        this.formError.set(null);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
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
      ? this.api.updateCategory(this.editingId()!, {
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          parentId: val.parentId || null,
          defaultStorageType: val.defaultStorageType || null,
          defaultTrackingMethodId: val.defaultTrackingMethodId || null,
          defaultUomId: val.defaultUomId || null,
          description: val.description || null,
          isActive: val.isActive,
        })
      : this.api.createCategory({
          code: val.code,
          name: val.name,
          nameAr: val.nameAr || null,
          parentId: val.parentId || null,
          defaultStorageType: val.defaultStorageType || null,
          defaultTrackingMethodId: val.defaultTrackingMethodId || null,
          defaultUomId: val.defaultUomId || null,
          description: val.description || null,
        });

    req$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.reload();
        if (!this.editingId()) {
          this.startCreate();
        }
      },
      error: (err: unknown) => {
        applyServerErrors(this.form, err, this.formError);
      },
    });
  }

  protected deleteCategoryById(id: string, name?: string): void {
    const displayName = name ? ` "${name}"` : '';
    if (!confirm(`هل أنت متأكد من حذف القسم${displayName}؟`)) {
      return;
    }
    this.api.deleteCategory(id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        if (this.editingId() === id) {
          this.startCreate();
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
    this.deleteCategoryById(id, name);
  }
}
