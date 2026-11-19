import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

interface StockStatusOption {
  value: string;
  labelAr: string;
  labelEn: string;
  colorClass: string;
}

interface OperationOption {
  value: string;
  labelAr: string;
  labelEn: string;
}

@Component({
  selector: 'app-product-conditions',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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
    .pc-page-header {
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
    .pc-page-header::after {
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
    .btn-create-condition {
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
    .btn-create-condition:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }

    /* Filters Bar */
    .pc-filters-bar {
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
    .pc-table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .pc-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .pc-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .pc-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .pc-table tbody tr:hover {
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
    .condition-name-ar {
      font-weight: 700;
      color: #0f172a;
      font-size: 0.98rem;
    }
    .condition-name-en {
      font-size: 0.82rem;
      color: #64748b;
      margin-top: 2px;
      direction: ltr;
      text-align: right;
    }
    .status-badge {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      display: inline-block;
      white-space: nowrap;
    }
    .status-badge.sellable-yes {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #bbf7d0;
    }
    .status-badge.sellable-no {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fecaca;
    }
    .status-badge.qc-req {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .status-badge.qc-no {
      background: #f1f5f9;
      color: #64748b;
      border: 1px solid #e2e8f0;
    }
    .status-badge.stock-avail {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .status-badge.stock-test {
      background: #fdf4ff;
      color: #86198f;
      border: 1px solid #f5d0fe;
    }
    .status-badge.stock-insp {
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
    }
    .status-badge.stock-quar {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .status-badge.stock-damg {
      background: #fff1f2;
      color: #be123c;
      border: 1px solid #fecdd3;
    }

    .operations-chip-list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 320px;
    }
    .operation-chip {
      font-size: 0.78rem;
      background: #f8fafc;
      color: #334155;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 2px 7px;
      font-weight: 600;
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

    /* Popup Modal Styles */
    .pc-modal-overlay {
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
      animation: pcFadeIn 0.2s ease-out;
    }
    .pc-modal-dialog {
      background: #ffffff;
      width: min(800px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: pcZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .pc-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
    }
    .pc-modal-title {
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
    .pc-modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .pc-modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    /* Auto Code Controls Box */
    .code-controls-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .code-mode-switch {
      display: flex;
      gap: 8px;
      margin-bottom: 10px;
    }
    .btn-mode-pill {
      font-size: 0.82rem;
      padding: 6px 14px;
      border-radius: 20px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #475569;
      cursor: pointer;
      font-weight: 700;
      transition: all 0.2s ease;
    }
    .btn-mode-pill.active {
      background: #0f172a;
      color: #d4af37;
      border-color: #0f172a;
    }
    .code-input-wrapper {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .btn-auto-code {
      background: #0f172a !important;
      color: #d4af37 !important;
      font-weight: 700 !important;
      height: 52px !important;
      border-radius: 8px !important;
      white-space: nowrap;
    }

    .form-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
    }
    .checkbox-group-row {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      padding: 12px 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      margin-top: 8px;
    }

    @keyframes pcFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes pcZoomIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
  `],
  template: `
    <section class="pc-page-wrapper">
      <!-- Header Section -->
      <header class="pc-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">🏷️</span>
            {{ 'pg.product-conditions.1' | t }}
          </h1>
          <p class="header-sub-title">
            إدارة الحالات المادية والتصنيفية للمخزون (صالح للبيع، تستر، قيد الفحص، حجر صحي) وتحديد العمليات المستودعية المسموحة لكل حالة بدقة.
          </p>
        </div>
        <button mat-flat-button class="btn-create-condition" (click)="start()">
          <span>+</span>
          إضافة شرط منتج جديد
        </button>
      </header>

      <!-- Search & Stats Bar -->
      <div class="pc-filters-bar">
        <mat-form-field class="search-box-field" appearance="outline">
          <mat-label>بحث في شروط المنتجات (الكود، الاسم بالعربي، أو الإنجليزي)...</mat-label>
          <input matInput [value]="search()" (input)="search.set($any($event.target).value)" placeholder="اكتب للبحث..." />
        </mat-form-field>
        <div class="filter-stat-badge">
          <span>إجمالي الشروط:</span>
          <span class="filter-stat-number">{{ filteredRows().length }}</span>
        </div>
      </div>

      <!-- Main Conditions Table -->
      <div class="pc-table-container">
        <table class="pc-table">
          <thead>
            <tr>
              <th>كود الشرط (Code)</th>
              <th>الشرط / الحالة</th>
              <th>صالح للبيع؟</th>
              <th>فحص جودة إلزامي؟</th>
              <th>حالة المخزون الافتراضية</th>
              <th>العمليات المستودعية المسموح بها</th>
              <th style="text-align: center;">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            @for (c of filteredRows(); track c.id) {
              <tr>
                <td>
                  <span class="sku-pill">{{ c.code }}</span>
                </td>
                <td>
                  <div class="condition-name-ar">{{ c.nameAr || c.nameEn }}</div>
                  <div class="condition-name-en">{{ c.nameEn }}</div>
                </td>
                <td>
                  <span [class]="'status-badge ' + (c.isSellable ? 'sellable-yes' : 'sellable-no')">
                    {{ c.isSellable ? '✓ متاح للبيع' : '✗ غير متاح للبيع' }}
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + (c.isQcRequired ? 'qc-req' : 'qc-no')">
                    {{ c.isQcRequired ? 'مطلوب فحص QC' : 'بدون فحص' }}
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + getStockStatusClass(c.defaultStockStatus)">
                    {{ getStockStatusLabelAr(c.defaultStockStatus) }}
                  </span>
                </td>
                <td>
                  <div class="operations-chip-list">
                    @for (op of parseOperations(c.allowedOperations); track op) {
                      <span class="operation-chip">{{ getOperationLabelAr(op) }}</span>
                    }
                  </div>
                </td>
                <td>
                  <div class="table-actions">
                    <button mat-button class="btn-action-edit" (click)="edit(c)" title="تعديل بيانات الشرط">
                      ✏️ تعديل
                    </button>
                    <button mat-button class="btn-action-delete" (click)="confirmDelete(c)" title="حذف هذا الشرط">
                      🗑️ حذف
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-size: 2.5rem; margin-bottom: 12px;">🏷️</div>
                  <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد شروط منتجات مسجلة</div>
                  <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "إضافة شرط منتج جديد" لتعريف حالة مخزون جديدة.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Add/Edit Condition Popup Modal -->
      @if (open()) {
        <div class="pc-modal-overlay" (click)="open.set(false)">
          <div class="pc-modal-dialog" (click)="$event.stopPropagation()">
            <!-- Modal Header -->
            <div class="pc-modal-header">
              <h2 class="pc-modal-title">
                <span>🏷️</span>
                {{ id() ? 'تعديل شرط المنتج' : 'إضافة شرط منتج جديد' }}
              </h2>
              <button type="button" class="btn-modal-close" (click)="open.set(false)">✕</button>
            </div>

            <!-- Modal Body Form -->
            <form [formGroup]="form" (ngSubmit)="save()" class="pc-modal-body">
              <!-- Auto Code Generator -->
              <div class="code-controls-box">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                  <label style="font-weight: 800; font-size: 0.9rem; color: #0f172a;">رمز / كود الشرط (Condition Code)</label>
                  @if (!id()) {
                    <div class="code-mode-switch">
                      <button type="button" [class]="'btn-mode-pill ' + (codeMode() === 'auto' ? 'active' : '')" (click)="setCodeMode('auto')">توليد تلقائي</button>
                      <button type="button" [class]="'btn-mode-pill ' + (codeMode() === 'manual' ? 'active' : '')" (click)="setCodeMode('manual')">إدخال يدوي</button>
                    </div>
                  }
                </div>
                <div class="code-input-wrapper">
                  <mat-form-field appearance="outline" style="flex: 1; margin-bottom: -1.25em;">
                    <mat-label>كود الشرط (مثال: COND-001 أو COND-TESTER)</mat-label>
                    <input matInput formControlName="code" [readonly]="!!id() || codeMode() === 'auto'" placeholder="COND-001" />
                  </mat-form-field>
                  @if (!id()) {
                    <button type="button" mat-flat-button class="btn-auto-code" (click)="generateAutoCode()">
                      ⚡ توليد كود جديد
                    </button>
                  }
                </div>
              </div>

              <!-- Names Arabic & English -->
              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالعربي (Name AR)</mat-label>
                  <input matInput formControlName="nameAr" placeholder="مثال: جديد / أصلي ومغلف" />
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>الاسم بالإنجليزي (Name EN)</mat-label>
                  <input matInput formControlName="nameEn" placeholder="e.g. New / Sealed" />
                </mat-form-field>
              </div>

              <!-- Stock Status & Allowed Operations in Arabic -->
              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>حالة المخزون الافتراضية</mat-label>
                  <mat-select formControlName="defaultStockStatus">
                    @for (opt of stockStatusOptions; track opt.value) {
                      <mat-option [value]="opt.value">{{ opt.labelAr }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>العمليات المستودعية المسموح بها</mat-label>
                  <mat-select formControlName="operations" multiple>
                    @for (op of operationOptions; track op.value) {
                      <mat-option [value]="op.value">{{ op.labelAr }} ({{ op.labelEn }})</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </div>

              <!-- Checkbox Options -->
              <div class="checkbox-group-row">
                <mat-checkbox formControlName="isSellable" color="primary">
                  متاح للبيع والتوزيع (Sellable)
                </mat-checkbox>
                <mat-checkbox formControlName="isQcRequired" color="primary">
                  يتطلب فحص جودة إلزامي (QC Required)
                </mat-checkbox>
                <mat-checkbox formControlName="isActive" color="primary">
                  الشرط مفعل ونشط (Active)
                </mat-checkbox>
              </div>
            </form>

            <!-- Modal Footer -->
            <div class="pc-modal-footer">
              @if (id()) {
                <button type="button" mat-button class="btn-action-delete" (click)="deleteCurrentInModal()">
                  🗑️ حذف هذا الشرط
                </button>
              } @else {
                <div></div>
              }
              <div style="display: flex; gap: 10px;">
                <button type="button" mat-button (click)="open.set(false)">إلغاء</button>
                <button type="button" mat-flat-button color="primary" [disabled]="form.invalid || saving()" (click)="save()">
                  💾 {{ id() ? 'حفظ التعديلات' : 'إنشاء وحفظ الشرط' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class ProductConditionsComponent {
  private readonly api = inject(MasterDataApi);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly toasts = inject(ToastService);
  protected readonly language = inject(LanguageService);

  protected readonly rows = signal<any[]>([]);
  protected readonly search = signal('');
  protected readonly open = signal(false);
  protected readonly id = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly codeMode = signal<'auto' | 'manual'>('auto');

  protected readonly stockStatusOptions: StockStatusOption[] = [
    { value: 'Available', labelAr: 'متاح للبيع والتوزيع (Available)', labelEn: 'Available', colorClass: 'stock-avail' },
    { value: 'Tester', labelAr: 'تستر / عينة تجربة (Tester)', labelEn: 'Tester', colorClass: 'stock-test' },
    { value: 'Sample', labelAr: 'عينة مجانية (Sample)', labelEn: 'Sample', colorClass: 'stock-test' },
    { value: 'UnderInspection', labelAr: 'قيد الفحص والتدقيق (Under Inspection)', labelEn: 'Under Inspection', colorClass: 'stock-insp' },
    { value: 'Quarantine', labelAr: 'حجر صحي وعزل مخزني (Quarantine)', labelEn: 'Quarantine', colorClass: 'stock-quar' },
    { value: 'Damaged', labelAr: 'تالف وغير صالح (Damaged)', labelEn: 'Damaged', colorClass: 'stock-damg' },
  ];

  protected readonly operationOptions: OperationOption[] = [
    { value: 'Receive', labelAr: 'استلام بضاعة', labelEn: 'Receive' },
    { value: 'Putaway', labelAr: 'تسكين في الرفوف', labelEn: 'Putaway' },
    { value: 'Pick', labelAr: 'انتقاء وصرف', labelEn: 'Pick' },
    { value: 'Pack', labelAr: 'تغليف وتجهيز', labelEn: 'Pack' },
    { value: 'Ship', labelAr: 'شحن خارجي', labelEn: 'Ship' },
    { value: 'Transfer', labelAr: 'نقل داخلي بين المواقع', labelEn: 'Transfer' },
    { value: 'Inspect', labelAr: 'فحص جودة ومطابقة', labelEn: 'Inspect' },
    { value: 'Quarantine', labelAr: 'عزل في منطقة الحجر', labelEn: 'Quarantine' },
    { value: 'Decant', labelAr: 'تفريغ وتعبئة عطور', labelEn: 'Decant' },
    { value: 'Dispose', labelAr: 'إتلاف مخزني معتمد', labelEn: 'Dispose' },
    { value: 'CycleCount', labelAr: 'جرد دوري ومخزني', labelEn: 'Cycle Count' },
  ];

  protected readonly form = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(50)]],
    nameEn: ['', [Validators.required, Validators.maxLength(100)]],
    nameAr: [''],
    isSellable: [false],
    isQcRequired: [true],
    defaultStockStatus: ['UnderInspection', Validators.required],
    operations: [[] as string[]],
    sortOrder: [0],
    isActive: [true],
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.api.listProductConditions().subscribe({
      next: (r) => this.rows.set(r || []),
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  filteredRows(): any[] {
    const q = this.search().trim().toLowerCase();
    const all = this.rows();
    if (!q) return all;
    return all.filter((r) =>
      (r.code || '').toLowerCase().includes(q) ||
      (r.nameAr || '').toLowerCase().includes(q) ||
      (r.nameEn || '').toLowerCase().includes(q)
    );
  }

  start(): void {
    this.id.set(null);
    this.codeMode.set('auto');
    const autoCode = this.generateCodeValue();
    this.form.reset({
      code: autoCode,
      nameEn: '',
      nameAr: '',
      isSellable: false,
      isQcRequired: true,
      defaultStockStatus: 'UnderInspection',
      operations: ['Receive', 'Putaway', 'Inspect'],
      sortOrder: this.rows().length + 1,
      isActive: true,
    });
    this.open.set(true);
  }

  setCodeMode(mode: 'auto' | 'manual'): void {
    this.codeMode.set(mode);
    if (mode === 'auto') {
      this.generateAutoCode();
    }
  }

  generateCodeValue(): string {
    const nextNum = this.rows().length + 1;
    return `COND-${String(nextNum).padStart(3, '0')}`;
  }

  generateAutoCode(): void {
    this.form.patchValue({ code: this.generateCodeValue() });
  }

  edit(c: any): void {
    this.id.set(c.id);
    const ops = (c.allowedOperations || '')
      .split(',')
      .map((x: string) => x.trim())
      .filter(Boolean);
    this.form.patchValue({
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr || '',
      isSellable: c.isSellable,
      isQcRequired: c.isQcRequired,
      defaultStockStatus: c.defaultStockStatus || 'UnderInspection',
      operations: ops,
      sortOrder: c.sortOrder ?? 0,
      isActive: c.isActive ?? true,
    });
    this.open.set(true);
  }

  confirmDelete(c: any): void {
    const name = c.nameAr || c.nameEn || c.code;
    const ok = window.confirm(`هل أنت متأكد من حذف شرط المنتج "${name}" (${c.code})؟`);
    if (!ok) return;

    this.api.deleteProductCondition(c.id).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.load();
      },
      error: () => this.toasts.show('form.error'),
    });
  }

  deleteCurrentInModal(): void {
    const currentId = this.id();
    if (!currentId) return;
    const item = this.rows().find((x) => x.id === currentId);
    if (item) {
      this.confirmDelete(item);
      this.open.set(false);
    }
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    this.saving.set(true);

    const body = {
      code: val.code.trim().toUpperCase(),
      nameEn: val.nameEn.trim(),
      nameAr: val.nameAr ? val.nameAr.trim() : null,
      isSellable: val.isSellable,
      isQcRequired: val.isQcRequired,
      defaultStockStatus: val.defaultStockStatus,
      allowedOperations: (val.operations || []).join(','),
      sortOrder: val.sortOrder,
      isActive: val.isActive,
    };

    const req$ = this.id()
      ? this.api.updateProductCondition(this.id()!, body)
      : this.api.createProductCondition(body);

    req$.subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.saving.set(false);
        this.open.set(false);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.toasts.show('form.error');
      },
    });
  }

  parseOperations(ops: string): string[] {
    if (!ops) return [];
    return ops.split(',').map((x) => x.trim()).filter(Boolean);
  }

  getOperationLabelAr(op: string): string {
    const found = this.operationOptions.find((x) => x.value.toLowerCase() === op.toLowerCase());
    return found ? found.labelAr : op;
  }

  getStockStatusLabelAr(status: string): string {
    const found = this.stockStatusOptions.find((x) => x.value.toLowerCase() === (status || '').toLowerCase());
    return found ? found.labelAr.split('(')[0].trim() : status;
  }

  getStockStatusClass(status: string): string {
    const found = this.stockStatusOptions.find((x) => x.value.toLowerCase() === (status || '').toLowerCase());
    return found ? found.colorClass : 'stock-insp';
  }
}
