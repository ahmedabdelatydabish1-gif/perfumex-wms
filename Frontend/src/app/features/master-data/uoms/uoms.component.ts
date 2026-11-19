import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { LanguageService } from '../../../core/i18n/language.service';
import { UomDto, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-uoms',
  standalone: true,
  imports: [
    CommonModule,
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
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Page Header */
    .uom-page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      border-radius: 16px;
      color: #ffffff;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(212, 175, 55, 0.3);
      position: relative;
      overflow: hidden;
    }
    .uom-page-header::after {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      width: 250px;
      height: 100%;
      background: radial-gradient(circle, rgba(212, 175, 55, 0.15) 0%, transparent 70%);
      pointer-events: none;
    }
    .header-titles {
      position: relative;
      z-index: 1;
    }
    .header-main-title {
      font-size: 1.6rem;
      font-weight: 800;
      margin: 0 0 6px 0;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-icon {
      font-size: 1.8rem;
    }
    .header-sub-title {
      font-size: 0.92rem;
      color: #cbd5e1;
      margin: 0;
      max-width: 650px;
      line-height: 1.5;
    }
    .btn-create-uom {
      background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%) !important;
      color: #0f172a !important;
      font-weight: 800 !important;
      font-size: 0.95rem !important;
      padding: 0 24px !important;
      height: 46px !important;
      border-radius: 10px !important;
      box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4) !important;
      transition: all 0.2s ease !important;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-create-uom:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }

    /* Filters Bar */
    .uom-filters-bar {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 20px;
      background: #ffffff;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
    }
    .search-box-field {
      flex: 1;
      min-width: 260px;
      margin-bottom: -1.25em;
    }
    .category-filter-field {
      width: 220px;
      margin-bottom: -1.25em;
    }
    .filter-stat-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #f8fafc;
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 0.88rem;
      color: #475569;
      font-weight: 600;
    }
    .filter-stat-number {
      background: #0f172a;
      color: #d4af37;
      padding: 2px 10px;
      border-radius: 20px;
      font-weight: 800;
      font-family: monospace;
    }

    /* Table Container */
    .uom-table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .uom-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .uom-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .uom-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .uom-table tbody tr:hover {
      background: #fdfbf7;
    }

    /* Badges & Pills */
    .sku-pill {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 800;
      font-size: 0.85rem;
      background: #0f172a;
      color: #d4af37;
      padding: 4px 10px;
      border-radius: 6px;
      border: 1px solid rgba(212, 175, 55, 0.3);
      display: inline-block;
      direction: ltr;
    }
    .symbol-pill {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.82rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 2px 8px;
      border-radius: 4px;
      display: inline-block;
    }
    .uom-name-ar {
      font-weight: 700;
      color: #0f172a;
      font-size: 0.98rem;
    }
    .uom-name-en {
      font-size: 0.82rem;
      color: #64748b;
      margin-top: 2px;
      direction: ltr;
      text-align: right;
    }
    .category-badge {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      display: inline-block;
      white-space: nowrap;
    }
    .cat-count {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
    .cat-volume {
      background: #fdf4ff;
      color: #86198f;
      border: 1px solid #f5d0fe;
    }
    .cat-weight {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .cat-pkg {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }

    .status-badge {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      display: inline-block;
    }
    .status-badge.active {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #bbf7d0;
    }
    .status-badge.inactive {
      background: #f1f5f9;
      color: #64748b;
      border: 1px solid #e2e8f0;
    }

    /* Actions Buttons */
    .table-actions {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: flex-end;
    }
    .btn-action-edit {
      background: #eff6ff !important;
      color: #1d4ed8 !important;
      border: 1px solid #bfdbfe !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
      line-height: 32px !important;
    }
    .btn-action-edit:hover {
      background: #dbeafe !important;
    }
    .btn-action-delete {
      background: #fff1f2 !important;
      color: #be123c !important;
      border: 1px solid #fecdd3 !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 10px !important;
      height: 32px !important;
      line-height: 32px !important;
    }
    .btn-action-delete:hover {
      background: #ffe4e6 !important;
    }

    /* Pager */
    .uom-pager {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      font-size: 0.9rem;
      color: #475569;
    }

    /* Popup Modal Styles */
    .uom-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: uomFadeIn 0.2s ease-out;
    }
    .uom-modal-dialog {
      background: #ffffff;
      width: min(760px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: uomZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .uom-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
    }
    .uom-modal-title {
      font-size: 1.3rem;
      font-weight: 800;
      margin: 0;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .btn-modal-close {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
      font-size: 1.1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }
    .btn-modal-close:hover {
      background: #ef4444;
      border-color: #ef4444;
    }
    .uom-modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .uom-modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .form-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
    }

    @keyframes uomFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes uomZoomIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
  `],
  template: `
    <section class="uom-page-wrapper">
      <!-- Header Section -->
      <header class="uom-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">⚖️</span>
            {{ 'nav.uoms' | t }}
          </h1>
          <p class="header-sub-title">
            {{ 'masterData.uoms.subtitle' | t }} - إدارة وتكوين وحدات القياس ومنازل الكسور العشرية المستخدمة في الحركات المخزنية والفوترة.
          </p>
        </div>
        <button mat-flat-button class="btn-create-uom" *hasPermission="'Item.Create'" (click)="startCreate()">
          <span>+</span>
          إضافة وحدة قياس جديدة
        </button>
      </header>

      <!-- Filters Bar -->
      <div class="uom-filters-bar">
        <mat-form-field appearance="outline" class="search-box-field">
          <mat-label>بحث في وحدات القياس (الكود، الاسم، أو الرمز)...</mat-label>
          <input matInput (input)="searchInput$.next($any($event.target).value)" placeholder="اكتب للبحث..." />
        </mat-form-field>

        <mat-form-field appearance="outline" class="category-filter-field">
          <mat-label>تصنيف الوحدة</mat-label>
          <mat-select [value]="selectedCategory()" (selectionChange)="onCategoryChange($event.value)">
            <mat-option value="">جميع التصنيفات</mat-option>
            <mat-option value="Count">عدد / قطع (Count)</mat-option>
            <mat-option value="Volume">حجم وسوائل (Volume)</mat-option>
            <mat-option value="Weight">وزن وكتلة (Weight)</mat-option>
            <mat-option value="Packaging">تغليف وعبوات (Packaging)</mat-option>
          </mat-select>
        </mat-form-field>

        <div class="filter-stat-badge">
          <span>إجمالي الوحدات:</span>
          <span class="filter-stat-number">{{ rows().length }}</span>
        </div>
      </div>

      <!-- Main UOMs Table -->
      @if (loading()) {
        <div style="text-align: center; padding: 48px; color: #64748b;">
          <p>جاري تحميل وحدات القياس...</p>
        </div>
      } @else if (rows().length === 0) {
        <div class="uom-table-container" style="text-align: center; padding: 48px 20px; color: #64748b;">
          <div style="font-size: 2.5rem; margin-bottom: 12px;">⚖️</div>
          <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد وحدات قياس مطابقة</div>
          <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "إضافة وحدة قياس جديدة" لإنشاء وحدة قياس.</div>
        </div>
      } @else {
        <div class="uom-table-container">
          <table class="uom-table">
            <thead>
              <tr>
                <th>كود الوحدة (Code)</th>
                <th>اسم وحدة القياس</th>
                <th>الرمز (Symbol)</th>
                <th>التصنيف (Category)</th>
                <th>المنازل العشرية</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr [style.opacity]="row.isActive ? '1' : '0.6'">
                  <td>
                    <span class="sku-pill">{{ row.code }}</span>
                  </td>
                  <td>
                    <div class="uom-name-ar">{{ row.nameAr || row.name }}</div>
                    <div class="uom-name-en">{{ row.name }}</div>
                  </td>
                  <td>
                    <span class="symbol-pill">{{ row.symbol || '—' }}</span>
                  </td>
                  <td>
                    <span [class]="'category-badge ' + getCategoryClass(row.category)">
                      {{ getCategoryLabelAr(row.category) }}
                    </span>
                  </td>
                  <td>
                    <span style="font-weight: 700; color: #0f172a;">{{ row.decimalPlaces }}</span>
                  </td>
                  <td>
                    <span [class]="'status-badge ' + (row.isActive ? 'active' : 'inactive')">
                      {{ row.isActive ? 'مفعل' : 'معطل' }}
                    </span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button mat-button class="btn-action-edit" *hasPermission="'Item.Edit'" (click)="startEdit(row)" title="تعديل وحدة القياس">
                        ✏️ تعديل
                      </button>
                      <button mat-button class="btn-action-delete" *hasPermission="'Item.Edit'" (click)="confirmDelete(row)" title="حذف / تعطيل وحدة القياس">
                        🗑️ حذف
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <footer class="uom-pager">
            <button mat-button type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)">السابق</button>
            <span>صفحة {{ page() }} من {{ pageCount() }}</span>
            <button mat-button type="button" [disabled]="page() >= pageCount()" (click)="setPage(page() + 1)">التالي</button>
          </footer>
        </div>
      }

      <!-- Add/Edit UOM Popup Page Modal -->
      @if (editing()) {
        <div class="uom-modal-overlay" (click)="cancel()">
          <div class="uom-modal-dialog" (click)="$event.stopPropagation()">
            <!-- Modal Header -->
            <div class="uom-modal-header">
              <h2 class="uom-modal-title">
                <span>⚖️</span>
                {{ editingId() ? 'تعديل وحدة القياس' : 'إضافة وحدة قياس جديدة' }}
              </h2>
              <button type="button" class="btn-modal-close" (click)="cancel()">✕</button>
            </div>

            <!-- Modal Body Form -->
            <form [formGroup]="form" (ngSubmit)="save()" class="uom-modal-body">
              @if (formError()) {
                <div style="background: #fef2f2; color: #b91c1c; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; border: 1px solid #fecaca; font-weight: 600;">
                  {{ formError() }}
                </div>
              }

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>كود الوحدة (Code)</mat-label>
                  <input matInput formControlName="code" [readonly]="!!editingId()" placeholder="e.g. ML, PCS, KG" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>الرمز المختصر (Symbol)</mat-label>
                  <input matInput formControlName="symbol" placeholder="e.g. مل, قطعة, كجم" />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالعربي (Name AR)</mat-label>
                  <input matInput formControlName="nameAr" placeholder="مثال: مليلتر" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالإنجليزي (Name EN)</mat-label>
                  <input matInput formControlName="name" placeholder="e.g. Milliliter" />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>تصنيف الوحدة (Category)</mat-label>
                  <mat-select formControlName="category">
                    <mat-option value="Count">عدد / قطع (Count)</mat-option>
                    <mat-option value="Volume">حجم وسوائل (Volume)</mat-option>
                    <mat-option value="Weight">وزن وكتلة (Weight)</mat-option>
                    <mat-option value="Packaging">تغليف وعبوات (Packaging)</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>المنازل العشرية المسموحة (0 إلى 4)</mat-label>
                  <input matInput type="number" min="0" max="4" formControlName="decimalPlaces" />
                </mat-form-field>
              </div>

              <div style="padding: 12px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin-top: 8px;">
                <mat-checkbox formControlName="isActive" color="primary">وحدة القياس نشطة ومفعلة في العمليات</mat-checkbox>
              </div>
            </form>

            <!-- Modal Footer -->
            <div class="uom-modal-footer">
              @if (editingId()) {
                <button type="button" mat-button class="btn-action-delete" (click)="deleteCurrentInModal()">
                  🗑️ حذف / تعطيل
                </button>
              } @else {
                <div></div>
              }
              <div style="display: flex; gap: 10px;">
                <button type="button" mat-button (click)="cancel()">إلغاء</button>
                <button type="button" mat-flat-button color="primary" [disabled]="saving() || form.invalid" (click)="save()">
                  💾 {{ editingId() ? 'حفظ التعديلات' : 'إنشاء وحفظ الوحدة' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class UomsComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly language = inject(LanguageService);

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

  protected confirmDelete(row: UomDto): void {
    const name = row.nameAr || row.name;
    const ok = window.confirm(`هل أنت متأكد من حذف / إلغاء تفعيل وحدة القياس "${name}" (${row.code})؟`);
    if (!ok) return;

    this.api.deactivateUom(row.id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.reload();
      },
      error: () => this.toasts.show('form.error'),
    });
  }

  protected deleteCurrentInModal(): void {
    const currentId = this.editingId();
    if (!currentId) return;
    const item = this.rows().find((x) => x.id === currentId);
    if (item) {
      this.confirmDelete(item);
      this.editing.set(false);
    }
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
          code: val.code.trim().toUpperCase(),
          name: val.name.trim(),
          nameAr: val.nameAr ? val.nameAr.trim() : null,
          symbol: val.symbol ? val.symbol.trim() : null,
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

  protected getCategoryLabelAr(cat: string): string {
    switch ((cat || '').toLowerCase()) {
      case 'count': return 'عدد / قطع';
      case 'volume': return 'حجم وسوائل';
      case 'weight': return 'وزن وكتلة';
      case 'packaging': return 'تغليف وعبوات';
      default: return cat;
    }
  }

  protected getCategoryClass(cat: string): string {
    switch ((cat || '').toLowerCase()) {
      case 'count': return 'cat-count';
      case 'volume': return 'cat-volume';
      case 'weight': return 'cat-weight';
      case 'packaging': return 'cat-pkg';
      default: return 'cat-count';
    }
  }
}
