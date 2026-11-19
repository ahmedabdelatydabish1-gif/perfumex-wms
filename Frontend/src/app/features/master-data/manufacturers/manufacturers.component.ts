import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { QuickAddComponent, MANUFACTURER_QUICK_ADD } from '../../../shared/forms/quick-add.component';
import { ManufacturerDto, MasterDataApi } from '../master-data.api';

@Component({
  selector: 'app-manufacturers',
  standalone: true,
  imports: [
    CommonModule,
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
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Page Header */
    .mfr-page-header {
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
    .mfr-page-header::after {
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
    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      position: relative;
      z-index: 1;
    }
    .btn-create-mfr {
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
    .btn-create-mfr:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }

    /* Filters Bar */
    .mfr-filters-bar {
      display: flex;
      gap: 16px;
      align-items: center;
      margin-bottom: 20px;
      background: #ffffff;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
    }
    .search-box-field {
      flex: 1;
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
    .mfr-table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .mfr-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .mfr-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .mfr-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .mfr-table tbody tr:hover {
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
    .country-pill {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.82rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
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
    .mfr-pager {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      font-size: 0.9rem;
      color: #475569;
    }

    /* Modal Dialog */
    .mfr-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(6px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: mfrFadeIn 0.2s ease-out;
    }
    .mfr-modal-dialog {
      background: #ffffff;
      width: min(800px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: mfrZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .mfr-modal-header {
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .mfr-modal-title {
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
    .mfr-modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .mfr-modal-footer {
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

    @keyframes mfrFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes mfrZoomIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  `],
  template: `
    <section class="mfr-page-wrapper">
      <!-- Header Section -->
      <header class="mfr-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">🏭</span>
            {{ 'nav.manufacturers' | t }}
          </h1>
          <p class="header-sub-title">
            إدارة بيانات الشركات المصنعة، المصانع المعتمدة، دول المنشأ، ومواقع وبيانات التواصل للمنتجات والعطور.
          </p>
        </div>
        <div class="header-actions">
          <app-quick-add [config]="quickAddConfig" (created)="onQuickCreated()" />
          <button mat-flat-button class="btn-create-mfr" *hasPermission="'Item.Create'" (click)="startCreate()">
            <span>+</span>
            إضافة شركة مصنعة جديدة
          </button>
        </div>
      </header>

      <!-- Filters Bar -->
      <div class="mfr-filters-bar">
        <mat-form-field appearance="outline" class="search-box-field">
          <mat-label>بحث في الشركات المصنعة (الكود، الاسم بالعربي، أو الإنجليزي)...</mat-label>
          <input matInput (input)="searchInput$.next($any($event.target).value)" placeholder="اكتب للبحث..." />
        </mat-form-field>
        <div class="filter-stat-badge">
          <span>إجمالي المصنعين:</span>
          <span class="filter-stat-number">{{ rows().length }}</span>
        </div>
      </div>

      <!-- Main Manufacturers Table -->
      @if (loading()) {
        <div style="text-align: center; padding: 48px; color: #64748b;">
          <p>جاري تحميل الشركات المصنعة...</p>
        </div>
      } @else if (rows().length === 0) {
        <div class="mfr-table-container" style="text-align: center; padding: 48px 20px; color: #64748b;">
          <div style="font-size: 2.5rem; margin-bottom: 12px;">🏭</div>
          <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد شركات مصنعة مطابقة</div>
          <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "إضافة شركة مصنعة جديدة" لإدخال شركة جديدة.</div>
        </div>
      } @else {
        <div class="mfr-table-container">
          <table class="mfr-table">
            <thead>
              <tr>
                <th>كود الشركة</th>
                <th>اسم الشركة المصنعة</th>
                <th>دولة المنشأ</th>
                <th>وسائل التواصل</th>
                <th>الموقع الإلكتروني</th>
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
                    <div style="font-weight: 700; color: #0f172a; font-size: 0.98rem;">{{ row.nameAr || row.name }}</div>
                    <div style="font-size: 0.82rem; color: #64748b; direction: ltr; text-align: right;">{{ row.name }}</div>
                  </td>
                  <td>
                    <span class="country-pill">{{ row.countryCode || '—' }}</span>
                  </td>
                  <td>
                    <div style="font-size: 0.88rem; color: #334155;">{{ row.contactEmail || row.contactPhone || '—' }}</div>
                  </td>
                  <td>
                    @if (row.website) {
                      <a [href]="row.website" target="_blank" style="color: #1d4ed8; text-decoration: underline; font-size: 0.85rem;">{{ row.website }}</a>
                    } @else {
                      <span style="color: #94a3b8;">—</span>
                    }
                  </td>
                  <td>
                    <span [class]="'status-badge ' + (row.isActive ? 'active' : 'inactive')">
                      {{ row.isActive ? 'مفعل' : 'معطل' }}
                    </span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button mat-button class="btn-action-edit" *hasPermission="'Item.Edit'" (click)="startEdit(row)">
                        ✏️ تعديل
                      </button>
                      <button mat-button class="btn-action-delete" *hasPermission="'Item.Edit'" (click)="confirmDelete(row)">
                        🗑️ حذف
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <footer class="mfr-pager">
            <button mat-button type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)">السابق</button>
            <span>صفحة {{ page() }} من {{ pageCount() }}</span>
            <button mat-button type="button" [disabled]="page() >= pageCount()" (click)="setPage(page() + 1)">التالي</button>
          </footer>
        </div>
      }

      <!-- Add/Edit Modal Popup Dialog -->
      @if (editing()) {
        <div class="mfr-modal-overlay" (click)="cancel()">
          <div class="mfr-modal-dialog" (click)="$event.stopPropagation()">
            <!-- Modal Header -->
            <div class="mfr-modal-header">
              <h2 class="mfr-modal-title">
                <span>🏭</span>
                {{ editingId() ? 'تعديل بيانات الشركة المصنعة' : 'إضافة شركة مصنعة جديدة' }}
              </h2>
              <button type="button" class="btn-modal-close" (click)="cancel()">✕</button>
            </div>

            <!-- Modal Body Form -->
            <form [formGroup]="form" (ngSubmit)="save()" class="mfr-modal-body">
              @if (formError()) {
                <div style="background: #fef2f2; color: #b91c1c; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; border: 1px solid #fecaca; font-weight: 600;">
                  {{ formError() }}
                </div>
              }

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>كود الشركة (Code)</mat-label>
                  <input matInput formControlName="code" [readonly]="!!editingId()" placeholder="e.g. CHANEL-FR" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>رمز الدولة (Country Code)</mat-label>
                  <input matInput formControlName="countryCode" placeholder="FR, IT, US, AE..." />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالعربي (Name AR)</mat-label>
                  <input matInput formControlName="nameAr" placeholder="مثال: شانيل باريس" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالإنجليزي (Name EN)</mat-label>
                  <input matInput formControlName="name" placeholder="e.g. Chanel S.A." />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>الموقع الإلكتروني (Website)</mat-label>
                  <input matInput formControlName="website" placeholder="https://..." />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>البريد الإلكتروني للاتصال (Email)</mat-label>
                  <input matInput type="email" formControlName="contactEmail" placeholder="contact@example.com" />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>رقم هاتف الاتصال (Phone)</mat-label>
                  <input matInput formControlName="contactPhone" placeholder="+971..." />
                </mat-form-field>

                <div style="display: flex; align-items: center; padding: 0 12px;">
                  <mat-checkbox formControlName="isActive" color="primary">الشركة المصنعة نشطة ومفعلة</mat-checkbox>
                </div>
              </div>

              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>الوصف وملاحظات الترخيص</mat-label>
                <textarea matInput formControlName="description" rows="2" placeholder="معلومات المصنع، خطوط الإنتاج..."></textarea>
              </mat-form-field>
            </form>

            <!-- Modal Footer -->
            <div class="mfr-modal-footer">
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
                  💾 {{ editingId() ? 'حفظ التعديلات' : 'إنشاء وحفظ الشركة' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class ManufacturersComponent {
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly quickAddConfig = MANUFACTURER_QUICK_ADD;

  protected readonly rows = signal<ManufacturerDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly search = signal('');
  protected readonly page = signal(1);
  protected readonly pageCount = signal(1);
  protected readonly editing = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly searchInput$ = new Subject<string>();

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    name: ['', [Validators.required, Validators.maxLength(200)]],
    nameAr: [''],
    countryCode: [''],
    website: [''],
    contactEmail: [''],
    contactPhone: [''],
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
      .listManufacturers({ search: this.search(), page: this.page(), pageSize: 20 })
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

  protected startCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      code: '',
      name: '',
      nameAr: '',
      countryCode: '',
      website: '',
      contactEmail: '',
      contactPhone: '',
      description: '',
      isActive: true,
    });
    this.form.controls.code.enable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected startEdit(row: ManufacturerDto): void {
    this.editingId.set(row.id);
    this.form.reset({
      code: row.code,
      name: row.name,
      nameAr: row.nameAr ?? '',
      countryCode: row.countryCode ?? '',
      website: row.website ?? '',
      contactEmail: row.contactEmail ?? '',
      contactPhone: row.contactPhone ?? '',
      description: row.description ?? '',
      isActive: row.isActive,
    });
    this.form.controls.code.disable();
    this.formError.set(null);
    this.editing.set(true);
  }

  protected confirmDelete(row: ManufacturerDto): void {
    const name = row.nameAr || row.name;
    const ok = window.confirm(`هل أنت متأكد من حذف / تعطيل الشركة المصنعة "${name}" (${row.code})؟`);
    if (!ok) return;

    this.api.updateManufacturer(row.id, {
      name: row.name,
      nameAr: row.nameAr || null,
      countryCode: row.countryCode || null,
      website: row.website || null,
      contactEmail: row.contactEmail || null,
      contactPhone: row.contactPhone || null,
      description: row.description || null,
      isActive: false,
    }).subscribe({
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
      ? this.api.updateManufacturer(this.editingId()!, {
          name: val.name,
          nameAr: val.nameAr || null,
          countryCode: val.countryCode || null,
          website: val.website || null,
          contactEmail: val.contactEmail || null,
          contactPhone: val.contactPhone || null,
          description: val.description || null,
          isActive: val.isActive,
        })
      : this.api.createManufacturer({
          code: val.code.trim().toUpperCase(),
          name: val.name.trim(),
          nameAr: val.nameAr ? val.nameAr.trim() : null,
          countryCode: val.countryCode ? val.countryCode.trim().toUpperCase() : null,
          website: val.website ? val.website.trim() : null,
          contactEmail: val.contactEmail ? val.contactEmail.trim() : null,
          contactPhone: val.contactPhone ? val.contactPhone.trim() : null,
          description: val.description ? val.description.trim() : null,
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
