import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { CameraScannerComponent } from '../../../shared/forms/camera-scanner.component';
import { MasterDataApi, ItemDto } from '../master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';

interface PackagingOption {
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
}

interface AssemblyOption {
  value: string;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
}

interface StatusOption {
  value: string;
  labelAr: string;
  labelEn: string;
  colorClass: string;
}

@Component({
  selector: 'app-gift-sets',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    CameraScannerComponent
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
    .gift-page-header {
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
    .gift-page-header::after {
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
      max-width: 600px;
    }
    .btn-create-gift {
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
    .btn-create-gift:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }

    /* Filters Bar */
    .gift-filters-bar {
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
    .gift-table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .gift-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .gift-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .gift-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .gift-table tbody tr:hover {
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
    .bundle-name-ar {
      font-weight: 700;
      color: #0f172a;
      font-size: 0.98rem;
    }
    .bundle-name-en {
      font-size: 0.82rem;
      color: #64748b;
      margin-top: 2px;
      direction: ltr;
      text-align: right;
    }
    .assembly-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.82rem;
      padding: 3px 10px;
      border-radius: 20px;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      font-weight: 600;
    }
    .assembly-badge.ondemand {
      background: #faf5ff;
      color: #7e22ce;
      border-color: #e9d5ff;
    }
    .assembly-badge.packing {
      background: #fffbeb;
      color: #b45309;
      border-color: #fde68a;
    }
    .period-badge {
      font-size: 0.8rem;
      color: #047857;
      background: #ecfdf5;
      padding: 3px 10px;
      border-radius: 6px;
      border: 1px solid #a7f3d0;
      display: inline-block;
      font-weight: 600;
    }
    .period-badge.permanent {
      color: #475569;
      background: #f1f5f9;
      border-color: #cbd5e1;
    }
    .components-summary-cell {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-width: 280px;
    }
    .component-item-chip {
      font-size: 0.82rem;
      background: #f8fafc;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
      color: #1e293b;
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .chip-qty {
      font-weight: 800;
      color: #b8860b;
      background: #fffbeb;
      padding: 1px 6px;
      border-radius: 4px;
    }
    .packaging-tags-list {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 220px;
    }
    .packaging-tag {
      font-size: 0.75rem;
      background: #fdf4ff;
      color: #86198f;
      border: 1px solid #f5d0fe;
      border-radius: 4px;
      padding: 2px 6px;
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
    .status-badge.onhold {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .status-badge.expired {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fecaca;
    }
    .status-badge.inactive {
      background: #f1f5f9;
      color: #64748b;
      border: 1px solid #e2e8f0;
    }

    /* Actions buttons */
    .table-actions {
      display: flex;
      gap: 6px;
      align-items: center;
      justify-content: flex-end;
    }
    .btn-action-view {
      background: #f0fdf4 !important;
      color: #166534 !important;
      border: 1px solid #bbf7d0 !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 10px !important;
      height: 32px !important;
      line-height: 32px !important;
    }
    .btn-action-view:hover {
      background: #dcfce7 !important;
    }
    .btn-action-edit {
      background: #eff6ff !important;
      color: #1d4ed8 !important;
      border: 1px solid #bfdbfe !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 10px !important;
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
      padding: 0 8px !important;
      height: 32px !important;
      line-height: 32px !important;
    }
    .btn-action-delete:hover {
      background: #ffe4e6 !important;
    }

    /* Popup Modal Styles */
    .gift-modal-overlay {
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
      animation: modalFadeIn 0.2s ease-out;
    }
    .gift-modal-dialog {
      background: #ffffff;
      width: min(880px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: modalZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .gift-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
    }
    .modal-header-title {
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

    .gift-modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .gift-modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    /* Form Layouts */
    .form-section-title {
      font-size: 1.05rem;
      font-weight: 800;
      color: #0f172a;
      margin: 20px 0 14px 0;
      display: flex;
      align-items: center;
      gap: 8px;
      border-bottom: 2px solid #f1f5f9;
      padding-bottom: 8px;
    }
    .form-grid-3 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
    }
    .form-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
    }

    /* SKU Generator Controls */
    .sku-controls-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .sku-mode-switch {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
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
    .sku-input-wrapper {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .btn-auto-sku {
      background: #0f172a !important;
      color: #d4af37 !important;
      font-weight: 700 !important;
      height: 52px !important;
      border-radius: 8px !important;
      white-space: nowrap;
    }

    /* Barcode Generator & Display */
    .barcode-controls-box {
      background: #fcfbf7;
      border: 1px solid #fde68a;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
    }
    .barcode-actions-bar {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-bottom: 12px;
    }
    .btn-auto-barcode {
      background: #b45309 !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      height: 52px !important;
      border-radius: 8px !important;
      white-space: nowrap;
    }
    .btn-print-barcode {
      background: #047857 !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      height: 52px !important;
      border-radius: 8px !important;
      white-space: nowrap;
    }
    .barcode-visual-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
    }
    .barcode-svg-container {
      width: 100%;
      max-width: 260px;
      display: flex;
      justify-content: center;
    }
    .barcode-number-text {
      font-family: monospace;
      font-weight: 800;
      font-size: 0.95rem;
      letter-spacing: 4px;
      color: #0f172a;
      margin-top: 4px;
    }

    /* Component Rows in Edit Modal */
    .components-form-container {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 16px;
    }
    .component-form-row {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      display: grid;
      grid-template-columns: minmax(280px, 2.8fr) minmax(90px, 0.8fr) minmax(150px, 1.4fr) auto;
      gap: 12px;
      align-items: center;
    }
    .item-selector-container { display: flex; gap: 8px; align-items: center; min-width: 0; }
    .btn-qr-scan {
      height: 48px; padding: 0 12px; border: 0; border-radius: 8px; white-space: nowrap;
      background: linear-gradient(135deg, #d4af37, #b8860b); color: #0f172a; font-weight: 800; cursor: pointer;
    }
    .btn-quick-qr {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 20px;
      border: 1px solid rgba(212,175,55,.4); background: rgba(212,175,55,.15); color: #946c00;
      font-weight: 700; cursor: pointer;
    }
    .item-opt-content { display: flex; align-items: center; gap: 10px; width: 100%; }
    .item-opt-sku { background: #0f172a; color: #d4af37; font-family: monospace; font-weight: 800; font-size: .75rem; padding: 2px 6px; border-radius: 4px; }
    .item-opt-name { flex: 1; font-weight: 600; color: #1e293b; }
    .item-opt-barcode { color: #64748b; font-size: .75rem; font-family: monospace; }
    @media (max-width: 900px) {
      .component-form-row { grid-template-columns: 1fr 1fr; }
      .item-selector-container { grid-column: 1 / -1; }
    }
    @media (max-width: 560px) {
      .component-form-row { grid-template-columns: 1fr; }
      .item-selector-container { grid-column: auto; }
    }
    .btn-remove-component {
      color: #ef4444 !important;
      background: #fee2e2 !important;
      border-radius: 8px !important;
      min-width: 40px !important;
      height: 48px !important;
      display: flex;
      align-items: center;
      justify-content: center;
      border: none;
      cursor: pointer;
    }
    .btn-add-component {
      background: #f1f5f9 !important;
      color: #0f172a !important;
      border: 1px dashed #cbd5e1 !important;
      font-weight: 700 !important;
      height: 42px !important;
      border-radius: 8px !important;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .btn-add-component:hover {
      background: #e2e8f0 !important;
      border-color: #94a3b8 !important;
    }

    /* View Modal Details Showcase */
    .view-header-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 20px;
      margin-bottom: 24px;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 20px;
      align-items: center;
    }
    .view-barcode-side {
      background: #ffffff;
      padding: 12px 18px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      text-align: center;
    }
    .view-components-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 18px;
      margin-bottom: 24px;
    }
    .view-component-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      box-shadow: 0 4px 10px rgba(0, 0, 0, 0.03);
      transition: all 0.2s ease;
      position: relative;
      overflow: hidden;
    }
    .view-component-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
      border-color: #cbd5e1;
    }
    .component-image-wrapper {
      width: 120px;
      height: 120px;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle, #f8fafc 0%, #f1f5f9 100%);
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      padding: 8px;
    }
    .component-card-title {
      font-weight: 800;
      font-size: 0.98rem;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .component-card-sku {
      font-family: monospace;
      font-size: 0.82rem;
      color: #1d4ed8;
      background: #eff6ff;
      padding: 2px 8px;
      border-radius: 4px;
      margin-bottom: 10px;
      font-weight: 700;
    }
    .component-card-qty {
      font-size: 0.95rem;
      font-weight: 800;
      color: #b45309;
      background: #fef3c7;
      border: 1px solid #fde68a;
      padding: 4px 16px;
      border-radius: 20px;
      margin-bottom: 6px;
    }
    .component-card-notes {
      font-size: 0.8rem;
      color: #64748b;
      margin-top: 6px;
    }

    /* Animations */
    @keyframes modalFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes modalZoomIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
  `],
  template: `
<section class="gift-sets-page">
  <!-- Header Section -->
  <header class="gift-page-header">
    <div class="header-titles">
      <h1 class="header-main-title">
        <span class="header-icon">🎁</span>
        إدارة أطقم الهدايا والباقات (Gift Sets & Bundles)
      </h1>
      <p class="header-sub-title">
        تكوين باقات العطور الفاخرة، إدارة العناصر المجمعة، تحديد مواد التغليف، وتعيين فترات العروض وطرق التجميع.
      </p>
    </div>
    <button mat-flat-button class="btn-create-gift" (click)="start()">
      <span>+</span>
      إضافة طقم هدايا جديد
    </button>
  </header>

  <!-- Filters & Search Bar -->
  <div class="gift-filters-bar">
    <mat-form-field class="search-box-field" appearance="outline">
      <mat-label>بحث في أطقم الهدايا (بالاسم، كود SKU، أو الباركود)...</mat-label>
      <input matInput [value]="search()" (input)="search.set($any($event.target).value); load()" placeholder="اكتب للبحث الفوري...">
    </mat-form-field>
    <div class="filter-stat-badge">
      <span>إجمالي الأطقم:</span>
      <span class="filter-stat-number">{{ rows().length }}</span>
    </div>
  </div>

  <!-- Main Table -->
  <div class="gift-table-container">
    <table class="gift-table">
      <thead>
        <tr>
          <th>كود الطقم (Bundle SKU)</th>
          <th>اسم الطقم</th>
          <th>طريقة التجميع</th>
          <th>فترة العرض / الصلاحية</th>
          <th>المكونات والعناصر</th>
          <th>مواد التغليف</th>
          <th>الحالة</th>
          <th style="text-align: center;">الإجراءات</th>
        </tr>
      </thead>
      <tbody>
        @for(g of rows(); track g.id) {
          <tr>
            <td>
              <span class="sku-pill">{{ g.bundleSku }}</span>
            </td>
            <td>
              <div class="bundle-name-ar">{{ g.nameAr || g.nameEn }}</div>
              <div class="bundle-name-en">{{ g.nameEn }}</div>
            </td>
            <td>
              <span [class]="'assembly-badge ' + getAssemblyClass(g.type)">
                {{ getAssemblyLabelAr(g.type) }}
              </span>
            </td>
            <td>
              <span [class]="'period-badge ' + (  onDatePicked(controlName: 'validFrom' | 'validTo', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.form.patchValue({ [controlName]: val });
    }
  }

  getPeriodInfo(g.assemblyMethod).validFrom ? '' : 'permanent')">
                {{   onDatePicked(controlName: 'validFrom' | 'validTo', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.form.patchValue({ [controlName]: val });
    }
  }

  getPeriodInfo(g.assemblyMethod).periodLabel }}
              </span>
            </td>
            <td>
              <div class="components-summary-cell">
                @for(c of g.components; track c.id) {
                  <div class="component-item-chip">
                    <span>{{ c.itemSku || c.itemName }}</span>
                    <span class="chip-qty">{{ c.quantity }} قطعة</span>
                  </div>
                }
              </div>
            </td>
            <td>
              <div class="packaging-tags-list">
                @for(mat of parsePackaging(g.packagingMaterials); track $index) {
                  <span class="packaging-tag">{{ getPackagingLabelAr(mat) }}</span>
                }
              </div>
            </td>
            <td>
              <span [class]="'status-badge ' + (g.status?.toLowerCase() || 'active')">
                {{ getStatusLabelAr(g.status) }}
              </span>
            </td>
            <td>
              <div class="table-actions">
                <button mat-button class="btn-action-view" (click)="viewComponents(g)" title="عرض عناصر ومكونات الطقم بالصور">
                  👁️ عرض المكونات
                </button>
                <button mat-button class="btn-action-edit" (click)="edit(g)" title="تعديل بيانات الطقم">
                  ✏️ تعديل
                </button>
                <button mat-button class="btn-action-delete" (click)="confirmDelete(g)" title="حذف هذا الطقم">
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        } @empty {
          <tr>
            <td colspan="8" style="text-align: center; padding: 48px 20px; color: #64748b;">
              <div style="font-size: 2.5rem; margin-bottom: 12px;">🎁</div>
              <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد أطقم هدايا مسجلة حتى الآن</div>
              <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "إضافة طقم هدايا جديد" للبدء في تكوين أول باقة عطور.</div>
            </td>
          </tr>
        }
      </tbody>
    </table>
  </div>

  <!-- Add/Edit Gift Set Popup Page Modal -->
  @if(open()) {
    <div class="gift-modal-overlay" (click)="open.set(false)">
      <div class="gift-modal-dialog" (click)="$event.stopPropagation()">
        <div class="gift-modal-header">
          <h2 class="modal-header-title">
            <span>🎁</span>
            {{ id() ? 'تعديل طقم الهدايا' : 'إضافة طقم هدايا جديد' }}
          </h2>
          <button type="button" class="btn-modal-close" (click)="open.set(false)">✕</button>
        </div>

        <form [formGroup]="form" (ngSubmit)="save()" class="gift-modal-body">
          <!-- Bundle SKU: generated automatically or entered manually -->
          <div class="sku-controls-box">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <label style="font-weight: 800; font-size: 0.9rem; color: #0f172a;">رمز كود الطقم (Bundle SKU)</label>
              <div class="sku-mode-switch">
                <button type="button" [class]="'btn-mode-pill ' + (skuMode() === 'auto' ? 'active' : '')" (click)="setSkuMode('auto')">توليد تلقائي</button>
                <button type="button" [class]="'btn-mode-pill ' + (skuMode() === 'manual' ? 'active' : '')" (click)="setSkuMode('manual')">إدخال يدوي</button>
              </div>
            </div>
            <div class="sku-input-wrapper">
              <mat-form-field appearance="outline" style="flex: 1; margin-bottom: -1.25em;">
                <mat-label>كود الطقم (SKU)</mat-label>
                <input matInput formControlName="bundleSku" placeholder="مثال: GIFT-2026-1049" [readonly]="!!id()">
              </mat-form-field>
              @if(!id()) {
                <button type="button" mat-flat-button class="btn-auto-sku" (click)="generateAutoSku()">⚡ توليد كود جديد</button>
              }
            </div>
          </div>

          <!-- Basic Info (Names & Status) -->
          <div class="form-section-title">
            <span>🏷️</span>
            البيانات الأساسية للباقة
          </div>
          <div class="form-grid-2">
            <mat-form-field appearance="outline">
              <mat-label>الاسم باللغة العربية (Name AR)</mat-label>
              <input matInput formControlName="nameAr" placeholder="مثال: باقة عطور العود الملكي الفاخرة">
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>الاسم باللغة الإنجليزية (Name EN)</mat-label>
              <input matInput formControlName="nameEn" placeholder="e.g. Royal Oud Luxury Gift Set">
            </mat-form-field>
          </div>

          <!-- Assembly & Packaging Selections in Arabic -->
          <div class="form-section-title">
            <span>🎀</span>
            خيارات التجميع والتغليف
          </div>
          <div class="form-grid-3">
            <mat-form-field appearance="outline">
              <mat-label>طريقة التجميع (Assembly Method)</mat-label>
              <mat-select formControlName="type">
                @for(opt of assemblyOptions; track opt.value) {
                  <mat-option [value]="opt.value">{{ opt.labelAr }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>مواد التغليف الفاخرة</mat-label>
              <mat-select formControlName="packagingMaterials" multiple>
                @for(pkg of packagingOptions; track pkg.id) {
                  <mat-option [value]="pkg.id">{{ pkg.icon }} {{ pkg.nameAr }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>حالة الطقم</mat-label>
              <mat-select formControlName="status">
                @for(st of statusOptions; track st.value) {
                  <mat-option [value]="st.value">{{ st.labelAr }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>

          <!-- Validity Period Dates -->
          <div class="form-section-title">
            <span>📅</span>
            فترة صلاحية العرض والهدية (اختر من التقويم أو اكتب التاريخ مباشرة)
          </div>
          <div class="form-grid-2">
            <mat-form-field appearance="outline">
              <mat-label>تاريخ البدء (صالح من)</mat-label>
              <input matInput formControlName="validFrom" placeholder="YYYY-MM-DD">
              <button mat-icon-button matSuffix type="button" (click)="pickerFrom.showPicker()" style="color: #d4af37; cursor: pointer; font-size: 1.1rem;" title="اختر من التقويم">
                📅
              </button>
              <input #pickerFrom type="date" style="position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none;" (change)="onDatePicked('validFrom', $event)">
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>تاريخ الانتهاء (صالح إلى)</mat-label>
              <input matInput formControlName="validTo" placeholder="YYYY-MM-DD">
              <button mat-icon-button matSuffix type="button" (click)="pickerTo.showPicker()" style="color: #d4af37; cursor: pointer; font-size: 1.1rem;" title="اختر من التقويم">
                📅
              </button>
              <input #pickerTo type="date" style="position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none;" (change)="onDatePicked('validTo', $event)">
            </mat-form-field>
          </div>

          <!-- Barcode Auto-Generate & Print Section -->
          <div class="form-section-title">
            <span>📟</span>
            الباركود والطباعة (Barcode & Label)
          </div>
          <div class="barcode-controls-box">
            <div class="barcode-actions-bar">
              <mat-form-field appearance="outline" style="flex: 1; margin-bottom: -1.25em;">
                <mat-label>رمز الباركود (Barcode)</mat-label>
                <input matInput formControlName="barcode" placeholder="رقم الباركود الدولي أو المخصص">
              </mat-form-field>
              <button type="button" mat-flat-button class="btn-auto-barcode" (click)="generateAutoBarcode()">
                ⚡ توليد باركود تلقائي
              </button>
              @if(currentBarcode) {
                <button type="button" mat-flat-button class="btn-print-barcode" (click)="printCurrentBarcode()">
                  🖨️ طباعة الملصق
                </button>
              }
            </div>

            @if(currentBarcode) {
              <div class="barcode-visual-card">
                <div class="barcode-svg-container" [innerHTML]="renderBarcodeSvg(currentBarcode)"></div>
                <div class="barcode-number-text">{{ currentBarcode }}</div>
              </div>
            }
          </div>

          <!-- Components Selection List -->
          <div class="form-section-title" style="display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:8px;"><span>🧪</span>مكونات وعناصر باقة الهدية</div>
            <button type="button" class="btn-quick-qr" (click)="openQrScanner(null)" title="مسح رمز المنتج وإضافته">📷 مسح QR لإضافة منتج</button>
          </div>
          <div class="components-form-container" formArrayName="components">
            @for(row of components.controls; track $index; let i = $index) {
              <div class="component-form-row" [formGroupName]="i">
                <div class="item-selector-container">
                  <mat-form-field appearance="outline" style="flex:1; min-width:0; margin-bottom:-1.25em;">
                    <mat-label>اسم المنتج أو SKU أو الباركود</mat-label>
                    <input matInput [value]="getItemSearchDisplay(i, row.get('itemId')?.value)"
                           (input)="onItemSearchChange(i, $any($event.target).value)"
                           [matAutocomplete]="itemAutocomplete" placeholder="اكتب اسم المنتج للبحث...">
                    <mat-autocomplete #itemAutocomplete="matAutocomplete" (optionSelected)="onItemSelect(i, $event.option.value)">
                      @for(it of getFilteredItems(i); track it.id) {
                        <mat-option [value]="it.id">
                          <div class="item-opt-content">
                            <span class="item-opt-sku">{{ it.sku }}</span>
                            <span class="item-opt-name">{{ it.nameAr || it.nameEn }}</span>
                            @if(it.barcode) { <span class="item-opt-barcode">📟 {{ it.barcode }}</span> }
                          </div>
                        </mat-option>
                      }
                      @if(getFilteredItems(i).length === 0) { <mat-option disabled>لا توجد منتجات مطابقة</mat-option> }
                    </mat-autocomplete>
                  </mat-form-field>
                  <button type="button" class="btn-qr-scan" (click)="openQrScanner(i)" title="مسح QR أو باركود المنتج">📷 QR</button>
                </div>
                <mat-form-field appearance="outline" style="margin-bottom:-1.25em;">
                  <mat-label>الكمية</mat-label>
                  <input matInput type="number" min="0.01" step="1" formControlName="quantity">
                </mat-form-field>
                <mat-form-field appearance="outline" style="margin-bottom:-1.25em;">
                  <mat-label>ملاحظات المكون</mat-label>
                  <input matInput formControlName="notes" placeholder="مثال: عبوة زجاجية 100 مل">
                </mat-form-field>
                <button type="button" class="btn-remove-component" (click)="removeComponent(i)" title="إزالة هذا المكون">✕</button>
              </div>
            }
          </div>

          <button type="button" mat-button class="btn-add-component" (click)="addComponent()">
            <span>+</span>
            إضافة عنصر / مكون جديد للباقة
          </button>
        </form>

        <div class="gift-modal-footer">
          <button type="button" mat-button (click)="open.set(false)">إلغاء</button>
          <button type="button" mat-flat-button color="primary" [disabled]="form.invalid || components.length === 0" (click)="save()">
            💾 {{ id() ? 'حفظ تعديلات الطقم' : 'إنشاء وحفظ طقم الهدايا' }}
          </button>
        </div>
      </div>
    </div>
  }

  <!-- QR / barcode scanner modal for gift-set components -->
  @if(qrScannerOpen()) {
    <div class="gift-modal-overlay" style="z-index:1200" (click)="closeQrScanner()">
      <div class="gift-modal-dialog" style="max-width:520px" (click)="$event.stopPropagation()">
        <div class="gift-modal-header">
          <h2 class="gift-modal-title"><span>📷</span>مسح رمز QR أو باركود المنتج</h2>
          <button type="button" class="btn-modal-close" (click)="closeQrScanner()">✕</button>
        </div>
        <div class="gift-modal-body" style="padding:20px; text-align:center">
          <p style="color:#64748b; margin-bottom:16px">وجّه كاميرا الجهاز إلى رمز المنتج، أو استخدم ماسح الباركود اليدوي.</p>
          <app-camera-scanner (scanned)="handleScannedCode($event)"></app-camera-scanner>
          <div style="display:flex; gap:8px; margin-top:20px">
            <mat-form-field appearance="outline" style="flex:1; margin-bottom:-1.25em">
              <mat-label>رمز QR أو الباركود أو SKU</mat-label>
              <input matInput [value]="manualQrCode()" (input)="manualQrCode.set($any($event.target).value)"
                     (keydown.enter)="handleScannedCode(manualQrCode())" placeholder="امسح أو اكتب الكود...">
            </mat-form-field>
            <button type="button" mat-flat-button color="primary" (click)="handleScannedCode(manualQrCode())">تأكيد</button>
          </div>
        </div>
        <div class="gift-modal-footer"><button type="button" mat-button (click)="closeQrScanner()">إلغاء</button></div>
      </div>
    </div>
  }

  <!-- View Gift Set Components & Visual Showcase Modal -->
  @if(selectedViewGiftSet(); as viewSet) {
    <div class="gift-modal-overlay" (click)="selectedViewGiftSet.set(null)">
      <div class="gift-modal-dialog" (click)="$event.stopPropagation()">
        <div class="gift-modal-header">
          <h2 class="modal-header-title">
            <span>✨</span>
            عرض عناصر ومكونات الهدية: {{ viewSet.nameAr || viewSet.nameEn }}
          </h2>
          <button type="button" class="btn-modal-close" (click)="selectedViewGiftSet.set(null)">✕</button>
        </div>

        <div class="gift-modal-body">
          <!-- Overview Header Card -->
          <div class="view-header-card">
            <div>
              <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px;">
                <span class="sku-pill">{{ viewSet.bundleSku }}</span>
                <span [class]="'status-badge ' + (viewSet.status?.toLowerCase() || 'active')">
                  {{ getStatusLabelAr(viewSet.status) }}
                </span>
                <span [class]="'assembly-badge ' + getAssemblyClass(viewSet.type)">
                  {{ getAssemblyLabelAr(viewSet.type) }}
                </span>
              </div>
              <h3 style="margin: 0 0 6px 0; font-size: 1.25rem; color: #0f172a;">
                {{ viewSet.nameAr || viewSet.nameEn }}
              </h3>
              <div style="color: #64748b; font-size: 0.88rem; direction: ltr; text-align: right;">
                {{ viewSet.nameEn }}
              </div>
              <div style="margin-top: 10px; font-size: 0.88rem; color: #047857; font-weight: 700;">
                📅 فترة الصلاحية: {{   onDatePicked(controlName: 'validFrom' | 'validTo', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.form.patchValue({ [controlName]: val });
    }
  }

  getPeriodInfo(viewSet.assemblyMethod).periodLabel }}
              </div>
            </div>

            <!-- Barcode Preview in View Modal -->
            <div class="view-barcode-side">
              <div style="font-weight: 700; font-size: 0.8rem; color: #475569; margin-bottom: 4px;">ملصق الباركود المعتمد</div>
              <div [innerHTML]="renderBarcodeSvg(viewSet.barcode || '290000000000')"></div>
              <div style="font-family: monospace; font-weight: 800; font-size: 0.85rem; color: #0f172a; margin-top: 2px;">
                {{ viewSet.barcode || 'غير محدد' }}
              </div>
              <button mat-button class="btn-action-view" style="margin-top: 6px; width: 100%;" (click)="printBarcode(viewSet)">
                🖨️ طباعة ملصق
              </button>
            </div>
          </div>

          <!-- Components Showcase Grid with Realistic Perfume Images -->
          <div class="form-section-title">
            <span>💎</span>
            عناصر ومكونات الباقة بالصور ({{ viewSet.components?.length || 0 }} عناصر)
          </div>

          <div class="view-components-grid">
            @for(comp of viewSet.components; track comp.id) {
              <div class="view-component-card">
                <!-- Component Perfume Bottle SVG Artwork -->
                <div class="component-image-wrapper" [innerHTML]="getItemSvg(comp.itemSku || 'PERF', comp.itemName || 'عطر')"></div>
                
                <div class="component-card-title">{{ comp.itemName || comp.itemSku }}</div>
                <div class="component-card-sku">SKU: {{ comp.itemSku }}</div>
                <div class="component-card-qty">{{ comp.quantity }} قطعة في الطقم</div>
                @if(comp.notes) {
                  <div class="component-card-notes">📝 {{ comp.notes }}</div>
                }
              </div>
            }
          </div>

          <!-- Packaging Materials Section -->
          <div class="form-section-title">
            <span>📦</span>
            مواد التغليف والتقديم
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            @for(mat of parsePackaging(viewSet.packagingMaterials); track $index) {
              <div style="background: #fdf4ff; border: 1px solid #f0abfc; color: #701a75; padding: 6px 14px; border-radius: 8px; font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
                <span>🎀</span>
                {{ getPackagingLabelAr(mat) }}
              </div>
            }
          </div>
        </div>

        <div class="gift-modal-footer">
          <button type="button" mat-button (click)="selectedViewGiftSet.set(null)">إغلاق</button>
          <div style="display: flex; gap: 10px;">
            <button type="button" mat-flat-button class="btn-print-barcode" (click)="printBarcode(viewSet)">
              🖨️ طباعة بطاقة الطقم والباركود
            </button>
            <button type="button" mat-flat-button color="primary" (click)="editFromView(viewSet)">
              ✏️ تعديل هذا الطقم
            </button>
          </div>
        </div>
      </div>
    </div>
  }

  <!-- Confirm Delete Popup Modal -->
  @if(confirmDeleteGiftSet(); as delSet) {
    <div class="gift-modal-overlay" (click)="confirmDeleteGiftSet.set(null)">
      <div class="gift-modal-dialog" style="max-width: 480px;" (click)="$event.stopPropagation()">
        <div class="gift-modal-header" style="background: #be123c;">
          <h2 class="modal-header-title">
            <span>⚠️</span>
            تأكيد حذف طقم الهدايا
          </h2>
          <button type="button" class="btn-modal-close" (click)="confirmDeleteGiftSet.set(null)">✕</button>
        </div>
        <div class="gift-modal-body" style="padding: 24px; text-align: center;">
          <div style="font-size: 3rem; margin-bottom: 12px;">🗑️</div>
          <h3 style="font-size: 1.15rem; color: #0f172a; margin: 0 0 8px 0;">
            هل أنت متأكد من حذف طقم الهدايا هذا؟
          </h3>
          <p style="color: #475569; font-size: 0.92rem; margin: 0 0 16px 0;">
            طقم: <strong>{{ delSet.nameAr || delSet.nameEn }}</strong> (SKU: {{ delSet.bundleSku }})
          </p>
          <div style="background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px 14px; border-radius: 8px; font-size: 0.85rem;">
            تنبيه: سيتم إلغاء تفعيل هذا الطقم وإزالته من قوائم الباقات الفعالة في المستودع.
          </div>
        </div>
        <div class="gift-modal-footer">
          <button type="button" mat-button (click)="confirmDeleteGiftSet.set(null)">تراجع</button>
          <button type="button" mat-flat-button color="warn" (click)="executeDelete(delSet)">
            نعم، تأكيد الحذف
          </button>
        </div>
      </div>
    </div>
  }
</section>
`
})
export class GiftSetsComponent implements OnInit {
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);

  rows = signal<any[]>([]);
  search = signal('');
  open = signal(false);
  id = signal<string | null>(null);
  catalogItems = signal<ItemDto[]>([]);
  selectedViewGiftSet = signal<any | null>(null);
  confirmDeleteGiftSet = signal<any | null>(null);
  skuMode = signal<'auto' | 'manual'>('auto');
  itemSearchMap = signal<Record<number, string>>({});
  qrScannerOpen = signal(false);
  activeQrRowIndex = signal<number | null>(null);
  manualQrCode = signal('');

  // Packaging materials options in Arabic
  readonly packagingOptions: PackagingOption[] = [
    { id: 'Gift Box', nameAr: 'صندوق هدايا فاخر مخملي', nameEn: 'Luxury Gift Box', icon: '🎁' },
    { id: 'Ribbon', nameAr: 'شريط ستان حريري ملكي', nameEn: 'Silk Ribbon', icon: '🎗️' },
    { id: 'Paper Filler', nameAr: 'حشوة ورقية مموجة واقية', nameEn: 'Paper Filler', icon: '📜' },
    { id: 'Bag', nameAr: 'حقيبة هدايا فاخرة من المخمل', nameEn: 'Velvet Gift Bag', icon: '🛍️' },
    { id: 'Card', nameAr: 'بطاقة تهنئة ومباركة مخصصة', nameEn: 'Greeting Card', icon: '💌' },
    { id: 'Gift Wrap', nameAr: 'غلاف هدايا كلاسيكي مزخرف', nameEn: 'Classic Gift Wrap', icon: '✨' },
    { id: 'Velvet Cushion', nameAr: 'وسادة حماية زجاجية مخملية', nameEn: 'Velvet Cushion', icon: '🪶' },
    { id: 'Wax Seal', nameAr: 'ختم شمعي ذهبي خاص', nameEn: 'Gold Wax Seal', icon: '⚜️' }
  ];

  // Assembly methods options in Arabic
  readonly assemblyOptions: AssemblyOption[] = [
    { value: 'PreAssembled', labelAr: 'تجميع مسبق جاهز (Pre-Assembled)', labelEn: 'Pre-Assembled', descriptionAr: 'يتم تجهيز الطقم بالكامل وتخزينه كمنتج تام الصنع' },
    { value: 'OnDemand', labelAr: 'تجميع فوري عند الطلب (On-Demand)', labelEn: 'On Demand', descriptionAr: 'يتم تجميع العناصر فور وصول أمر الشحن أو التوزيع' },
    { value: 'PackingStation', labelAr: 'تجميع في محطة التغليف (Packing Station)', labelEn: 'Packing Station', descriptionAr: 'تجميع أثناء مرحلة التغليف والتجهيز النهائي' }
  ];

  // Status options in Arabic
  readonly statusOptions: StatusOption[] = [
    { value: 'Active', labelAr: 'نشط وجاهز للطلب (Active)', labelEn: 'Active', colorClass: 'active' },
    { value: 'OnHold', labelAr: 'معلق مؤقتاً (On-Hold)', labelEn: 'On-Hold', colorClass: 'onhold' },
    { value: 'Expired', labelAr: 'موسمي / منتهي (Expired)', labelEn: 'Expired', colorClass: 'expired' },
    { value: 'Inactive', labelAr: 'غير نشط (Inactive)', labelEn: 'Inactive', colorClass: 'inactive' }
  ];

  form = this.fb.group({
    bundleSku: ['', Validators.required],
    nameEn: ['', Validators.required],
    nameAr: [''],
    type: ['PreAssembled', Validators.required],
    packagingMaterials: [[] as string[]],
    assemblyMethod: [''],
    barcode: [''],
    status: ['Active', Validators.required],
    validFrom: [''],
    validTo: [''],
    components: this.fb.array([] as any[])
  });

  get components(): FormArray {
    return this.form.controls.components as FormArray;
  }

  get currentBarcode(): string {
    return this.form.get('barcode')?.value || '';
  }

  ngOnInit(): void {
    this.load();
    this.loadCatalogItems();
  }

  load(): void {
    this.api.listGiftSets({ search: this.search(), pageSize: 50 }).subscribe({
      next: (r) => {
        this.rows.set(r.items || []);
      },
      error: () => {
        this.rows.set([]);
      }
    });
  }

  loadCatalogItems(): void {
    this.api.listItems({ pageSize: 100 }).subscribe({
      next: (res) => {
        if (res && res.items && res.items.length) {
          this.catalogItems.set(res.items);
          this.syncComponentSearchLabels();
        } else {
          this.seedCatalogFallback();
        }
      },
      error: () => {
        this.seedCatalogFallback();
      }
    });
  }

  private syncComponentSearchLabels(): void {
    this.components.controls.forEach((row, index) => {
      const item = this.catalogItems().find(candidate => candidate.id === row.get('itemId')?.value);
      if (item && this.itemSearchMap()[index] === undefined) {
        this.itemSearchMap.update(map => ({ ...map, [index]: this.formatItemName(item) }));
      }
    });
  }

  private seedCatalogFallback(): void {
    this.catalogItems.set([
      { id: '11111111-1111-1111-1111-111111111111', sku: 'OUD-ROYAL-100', nameEn: 'Royal Oud Parfum 100ml', nameAr: 'عطر العود الملكي 100 مل', categoryId: 'cat1', productTypeId: 'prod1', baseUomId: 'uom1', trackingMethodId: 'track1', status: 'Active', isDraft: false },
      { id: '22222222-2222-2222-2222-222222222222', sku: 'ROSE-DAMASCUS-50', nameEn: 'Damascus Rose Essence 50ml', nameAr: 'خلاصة الورد الدمشقي 50 مل', categoryId: 'cat1', productTypeId: 'prod1', baseUomId: 'uom1', trackingMethodId: 'track1', status: 'Active', isDraft: false },
      { id: '33333333-3333-3333-3333-333333333333', sku: 'AMBER-GOLD-100', nameEn: 'Amber Gold Extrait 100ml', nameAr: 'عطر العنبر الذهبي الخالص 100 مل', categoryId: 'cat1', productTypeId: 'prod1', baseUomId: 'uom1', trackingMethodId: 'track1', status: 'Active', isDraft: false },
      { id: '44444444-4444-4444-4444-444444444444', sku: 'MUSK-TAHARA-30', nameEn: 'White Musk Tahara Oil 30ml', nameAr: 'زيت مسك الطهارة الأبيض 30 مل', categoryId: 'cat1', productTypeId: 'prod1', baseUomId: 'uom1', trackingMethodId: 'track1', status: 'Active', isDraft: false }
    ]);
  }

  setSkuMode(mode: 'auto' | 'manual'): void {
    this.skuMode.set(mode);
    if (mode === 'auto' && !this.form.controls.bundleSku.value) this.generateAutoSku();
  }

  generateAutoSku(): void {
    const year = new Date().getFullYear();
    const random = Math.floor(1000 + Math.random() * 9000);
    this.form.patchValue({ bundleSku: `GIFT-${year}-${random}` });
  }

  formatItemName(item: ItemDto): string {
    return `${item.sku} — ${item.nameAr || item.nameEn}`;
  }

  getItemSearchDisplay(index: number, itemId: string | null): string {
    const typed = this.itemSearchMap()[index];
    if (typed !== undefined) return typed;
    const item = this.catalogItems().find(x => x.id === itemId);
    return item ? this.formatItemName(item) : '';
  }

  onItemSearchChange(index: number, query: string): void {
    this.itemSearchMap.update(map => ({ ...map, [index]: query }));
    if (!query.trim()) this.components.at(index)?.patchValue({ itemId: '' });
  }

  onItemSelect(index: number, itemId: string): void {
    const item = this.catalogItems().find(x => x.id === itemId);
    if (!item) return;
    this.components.at(index)?.patchValue({ itemId: item.id });
    this.itemSearchMap.update(map => ({ ...map, [index]: this.formatItemName(item) }));
  }

  getFilteredItems(index: number): ItemDto[] {
    const query = (this.itemSearchMap()[index] || '').trim().toLocaleLowerCase();
    if (!query) return this.catalogItems();
    return this.catalogItems().filter(item =>
      item.sku?.toLocaleLowerCase().includes(query) ||
      item.nameAr?.toLocaleLowerCase().includes(query) ||
      item.nameEn?.toLocaleLowerCase().includes(query) ||
      item.barcode?.toLocaleLowerCase().includes(query)
    );
  }

  openQrScanner(rowIndex: number | null): void {
    this.activeQrRowIndex.set(rowIndex);
    this.manualQrCode.set('');
    this.qrScannerOpen.set(true);
  }

  closeQrScanner(): void {
    this.qrScannerOpen.set(false);
    this.activeQrRowIndex.set(null);
    this.manualQrCode.set('');
  }

  handleScannedCode(rawCode: string): void {
    const code = (rawCode || '').trim();
    if (!code) return;
    const item = this.catalogItems().find(candidate =>
      candidate.sku?.toLocaleLowerCase() === code.toLocaleLowerCase() ||
      candidate.barcode?.toLocaleLowerCase() === code.toLocaleLowerCase() ||
      candidate.id?.toLocaleLowerCase() === code.toLocaleLowerCase()
    );
    if (item) {
      this.applyScannedItem(item);
      return;
    }
    this.api.listItems({ search: code, pageSize: 100 }).subscribe({
      next: res => {
        const found = res.items?.find(candidate =>
          candidate.sku?.toLocaleLowerCase() === code.toLocaleLowerCase() ||
          candidate.barcode?.toLocaleLowerCase() === code.toLocaleLowerCase() ||
          candidate.id?.toLocaleLowerCase() === code.toLocaleLowerCase()
        ) || res.items?.[0];
        if (!found) {
          this.toast.show(`لم يتم العثور على منتج يطابق الرمز: ${code}`);
          return;
        }
        this.catalogItems.update(items => items.some(x => x.id === found.id) ? items : [found, ...items]);
        this.applyScannedItem(found);
      },
      error: () => this.toast.show(`لم يتم العثور على منتج يطابق الرمز: ${code}`)
    });
  }

  private applyScannedItem(item: ItemDto): void {
    const rowIndex = this.activeQrRowIndex();
    if (rowIndex !== null && rowIndex < this.components.length) {
      this.components.at(rowIndex).patchValue({ itemId: item.id });
      this.itemSearchMap.update(map => ({ ...map, [rowIndex]: this.formatItemName(item) }));
    } else {
      this.addComponent(item.id);
    }
    this.toast.show(`تم تحديد المنتج: ${item.nameAr || item.nameEn}`);
    this.closeQrScanner();
  }

  generateAutoBarcode(): void {
    const random = Math.floor(100000000 + Math.random() * 900000000);
    const barcode = `290${random}`;
    this.form.patchValue({ barcode });
  }

  start(): void {
    this.id.set(null);
    this.skuMode.set('auto');
    this.itemSearchMap.set({});
    this.components.clear();
    this.form.reset({
      bundleSku: '',
      nameEn: '',
      nameAr: '',
      type: 'PreAssembled',
      packagingMaterials: ['Gift Box', 'Ribbon'],
      assemblyMethod: '',
      barcode: '',
      status: 'Active',
      validFrom: '',
      validTo: ''
    });
    this.generateAutoSku();
    this.generateAutoBarcode();
    this.addComponent();
    this.open.set(true);
  }

  edit(g: any): void {
    this.id.set(g.id);
    this.skuMode.set('manual');
    this.itemSearchMap.set({});
    const period = this.  onDatePicked(controlName: 'validFrom' | 'validTo', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.form.patchValue({ [controlName]: val });
    }
  }

  getPeriodInfo(g.assemblyMethod);
    const packaging = (g.packagingMaterials || '').split(',').map((s: string) => s.trim()).filter(Boolean);

    this.form.patchValue({
      bundleSku: g.bundleSku,
      nameEn: g.nameEn,
      nameAr: g.nameAr || '',
      type: g.type || 'PreAssembled',
      packagingMaterials: packaging,
      assemblyMethod: period.method,
      barcode: g.barcode || '',
      status: g.status || 'Active',
      validFrom: period.validFrom,
      validTo: period.validTo
    });

    this.components.clear();
    for (const c of g.components || []) {
      const rowIndex = this.components.length;
      this.components.push(this.fb.group({
        itemId: [c.itemId, Validators.required],
        variantId: [c.variantId || null],
        quantity: [c.quantity, [Validators.required, Validators.min(0.01)]],
        notes: [c.notes || '']
      }));
      const item = this.catalogItems().find(x => x.id === c.itemId);
      if (item) this.itemSearchMap.update(map => ({ ...map, [rowIndex]: this.formatItemName(item) }));
    }

    if (this.components.length === 0) {
      this.addComponent();
    }

    this.open.set(true);
  }

  addComponent(defaultItemId?: string): void {
    const firstItemId = defaultItemId || this.catalogItems()[0]?.id || '';
    const rowIndex = this.components.length;
    this.components.push(this.fb.group({
      itemId: [firstItemId, Validators.required],
      variantId: [null],
      quantity: [1, [Validators.required, Validators.min(0.01)]],
      notes: ['']
    }));
    const item = this.catalogItems().find(x => x.id === firstItemId);
    if (item) this.itemSearchMap.update(map => ({ ...map, [rowIndex]: this.formatItemName(item) }));
  }

  removeComponent(index: number): void {
    if (this.components.length > 1) {
      this.components.removeAt(index);
    } else {
      this.toast.show('يجب أن يحتوي طقم الهدايا على عنصر واحد على الأقل.');
    }
  }

  save(): void {
    if (this.form.invalid || !this.components.length) {
      this.toast.show('يرجى ملء جميع الحقول المطلوبة والتأكد من إضافة مكونات الطقم.');
      return;
    }

    const v = this.form.getRawValue();
    const validFrom = v.validFrom?.trim() || '';
    const validTo = v.validTo?.trim() || '';
    const rawMethod = v.type || 'PreAssembled';
    const combinedMethod = (validFrom || validTo)
      ? `${rawMethod}#PERIOD:${validFrom}..${validTo}`
      : rawMethod;

    const body = {
      bundleSku: v.bundleSku?.trim().toUpperCase(),
      nameEn: v.nameEn?.trim(),
      nameAr: v.nameAr?.trim() || null,
      type: v.type,
      packagingMaterials: Array.isArray(v.packagingMaterials) ? v.packagingMaterials.join(', ') : (v.packagingMaterials || null),
      assemblyMethod: combinedMethod,
      barcode: v.barcode?.trim() || null,
      status: v.status || 'Active',
      components: v.components
    };

    const req = this.id()
      ? this.api.updateGiftSet(this.id()!, body)
      : this.api.createGiftSet(body);

    req.subscribe({
      next: () => {
        this.toast.show(this.id() ? 'تم حفظ تعديلات طقم الهدايا بنجاح.' : 'تم إنشاء طقم الهدايا الجديد بنجاح.');
        this.open.set(false);
        this.load();
      },
      error: (err) => {
        const msg = err?.error?.error || 'حدث خطأ أثناء حفظ طقم الهدايا. تحقق من صحة البيانات.';
        this.toast.show(msg);
      }
    });
  }

  confirmDelete(g: any): void {
    this.confirmDeleteGiftSet.set(g);
  }

  executeDelete(g: any): void {
    this.api.deleteGiftSet(g.id).subscribe({
      next: () => {
        this.toast.show('تم حذف طقم الهدايا بنجاح.');
        this.confirmDeleteGiftSet.set(null);
        this.load();
      },
      error: () => {
        // Fallback: update status to Inactive if hard delete is restricted
        this.api.updateGiftSet(g.id, { ...g, status: 'Inactive' }).subscribe({
          next: () => {
            this.toast.show('تم إلغاء تفعيل طقم الهدايا بنجاح.');
            this.confirmDeleteGiftSet.set(null);
            this.load();
          },
          error: () => {
            this.toast.show('تعذر حذف الطقم، يرجى المحاولة مرة أخرى.');
            this.confirmDeleteGiftSet.set(null);
          }
        });
      }
    });
  }

  viewComponents(g: any): void {
    this.selectedViewGiftSet.set(g);
  }

  editFromView(g: any): void {
    this.selectedViewGiftSet.set(null);
    this.edit(g);
  }

    onDatePicked(controlName: 'validFrom' | 'validTo', event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.form.patchValue({ [controlName]: val });
    }
  }

  getPeriodInfo(assemblyMethod: string | null | undefined): { method: string; validFrom: string; validTo: string; periodLabel: string } {
    if (!assemblyMethod) {
      return { method: 'PreAssembled', validFrom: '', validTo: '', periodLabel: 'دائم / غير مقيد' };
    }
    const parts = assemblyMethod.split('#PERIOD:');
    const method = parts[0].trim() || 'PreAssembled';
    if (parts.length > 1) {
      const [from, to] = parts[1].split('..');
      const validFrom = from?.trim() || '';
      const validTo = to?.trim() || '';
      let periodLabel = 'دائم / غير مقيد';
      if (validFrom && validTo) {
        periodLabel = `من ${validFrom} إلى ${validTo}`;
      } else if (validFrom) {
        periodLabel = `من ${validFrom}`;
      } else if (validTo) {
        periodLabel = `حتى ${validTo}`;
      }
      return { method, validFrom, validTo, periodLabel };
    }
    return { method, validFrom: '', validTo: '', periodLabel: 'دائم / غير مقيد' };
  }

  parsePackaging(materials: string | null | undefined): string[] {
    if (!materials) return [];
    return materials.split(',').map(s => s.trim()).filter(Boolean);
  }

  getPackagingLabelAr(id: string): string {
    const opt = this.packagingOptions.find(o => o.id.toLowerCase() === id.toLowerCase() || o.nameEn.toLowerCase() === id.toLowerCase());
    return opt ? opt.nameAr : id;
  }

  getAssemblyLabelAr(val: string): string {
    const opt = this.assemblyOptions.find(o => o.value === val);
    return opt ? opt.labelAr : val;
  }

  getAssemblyClass(val: string): string {
    if (val === 'OnDemand') return 'ondemand';
    if (val === 'PackingStation') return 'packing';
    return '';
  }

  getStatusLabelAr(val: string): string {
    const opt = this.statusOptions.find(o => o.value.toLowerCase() === (val || '').toLowerCase());
    return opt ? opt.labelAr : (val || 'نشط');
  }

  renderBarcodeSvg(barcode: string): string {
    const cleanCode = (barcode || '290000000000').replace(/[^0-9A-Za-z]/g, '');
    let barsSvg = '';
    let x = 12;
    for (let i = 0; i < cleanCode.length; i++) {
      const charCode = cleanCode.charCodeAt(i);
      const width = ((charCode % 3) + 1) * 1.5;
      const gap = ((charCode % 2) + 1) * 2;
      barsSvg += `<rect x="${x}" y="8" width="${width}" height="42" fill="#0f172a" />`;
      x += width + gap;
    }
    return `<svg viewBox="0 0 ${Math.max(x + 12, 160)} 58" xmlns="http://www.w3.org/2000/svg" style="width: 100%; max-height: 52px; display: block;"><rect width="100%" height="100%" fill="#ffffff" />${barsSvg}</svg>`;
  }

  printCurrentBarcode(): void {
    const code = this.form.controls.barcode.value;
    const name = this.form.controls.nameAr.value || this.form.controls.nameEn.value || 'طقم هدايا';
    const sku = this.form.controls.bundleSku.value || 'GIFT-SKU';
    this.printBarcode({ barcode: code, nameAr: name, nameEn: name, bundleSku: sku });
  }

  printBarcode(giftSet: any): void {
    const printWindow = window.open('', '_blank', 'width=480,height=620');
    const svg = this.renderBarcodeSvg(giftSet.barcode || '290000000000');
    const barcodeNum = giftSet.barcode || '290000000000';
    const name = giftSet.nameAr || giftSet.nameEn || 'طقم هدايا فاخر';
    const sku = giftSet.bundleSku || 'SKU-GIFT';

    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="utf-8">
          <title>ملصق باركود - ${name}</title>
          <style>
            body {
              font-family: 'Cairo', system-ui, -apple-system, sans-serif;
              padding: 24px;
              background: #f8fafc;
              text-align: center;
              margin: 0;
            }
            .label-card {
              background: #ffffff;
              border: 2px dashed #0f172a;
              border-radius: 12px;
              padding: 24px 20px;
              max-width: 340px;
              margin: 20px auto;
              box-shadow: 0 4px 12px rgba(0,0,0,0.06);
            }
            .brand-tag {
              font-size: 11px;
              font-weight: 800;
              letter-spacing: 2px;
              color: #b8860b;
              text-transform: uppercase;
              margin-bottom: 8px;
            }
            .gift-title {
              font-size: 18px;
              font-weight: 800;
              color: #0f172a;
              margin-bottom: 6px;
            }
            .sku-tag {
              font-family: monospace;
              font-weight: 800;
              font-size: 13px;
              background: #f1f5f9;
              padding: 4px 10px;
              border-radius: 4px;
              display: inline-block;
              color: #1e293b;
              margin-bottom: 16px;
            }
            .barcode-wrap {
              background: #ffffff;
              padding: 10px;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              margin-bottom: 8px;
            }
            .barcode-digits {
              font-family: monospace;
              font-size: 16px;
              font-weight: 800;
              letter-spacing: 4px;
              color: #0f172a;
            }
            .print-footer {
              font-size: 10px;
              color: #64748b;
              margin-top: 14px;
              border-top: 1px solid #f1f5f9;
              padding-top: 10px;
            }
          </style>
        </head>
        <body>
          <div class="label-card">
            <div class="brand-tag">PERFUMEX WMS • LUXURY GIFT SET</div>
            <div class="gift-title">${name}</div>
            <div class="sku-tag">SKU: ${sku}</div>
            <div class="barcode-wrap">
              ${svg}
              <div class="barcode-digits">${barcodeNum}</div>
            </div>
            <div class="print-footer">
              تم توليد وطباعة الملصق عبر نظام بيرفيومكس لإدارة المستودعات
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  getItemSvg(sku: string, name: string): string {
    const hash = (sku + name).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const hues = [
      { liquid: 'url(#goldGrad)', cap: '#d4af37', label: '#fef3c7', text: '#b45309' },
      { liquid: 'url(#roseGrad)', cap: '#f43f5e', label: '#ffe4e6', text: '#be123c' },
      { liquid: 'url(#amberGrad)', cap: '#b45309', label: '#ffedd5', text: '#9a3412' },
      { liquid: 'url(#emeraldGrad)', cap: '#059669', label: '#d1fae5', text: '#065f46' }
    ];
    const theme = hues[hash % hues.length];
    const initials = (sku.slice(0, 4) || 'PERF').toUpperCase();

    return `
      <svg viewBox="0 0 100 120" width="100" height="120" xmlns="http://www.w3.org/2000/svg" style="display: block;">
        <defs>
          <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fef08a" />
            <stop offset="50%" stop-color="#eab308" />
            <stop offset="100%" stop-color="#ca8a04" />
          </linearGradient>
          <linearGradient id="roseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fecdd3" />
            <stop offset="50%" stop-color="#fb7185" />
            <stop offset="100%" stop-color="#e11d48" />
          </linearGradient>
          <linearGradient id="amberGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fed7aa" />
            <stop offset="50%" stop-color="#f97316" />
            <stop offset="100%" stop-color="#c2410c" />
          </linearGradient>
          <linearGradient id="emeraldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#a7f3d0" />
            <stop offset="50%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#047857" />
          </linearGradient>
        </defs>
        <!-- Bottle Cap -->
        <rect x="42" y="10" width="16" height="18" rx="3" fill="${theme.cap}" stroke="#ffffff" stroke-width="1.5" />
        <rect x="38" y="28" width="24" height="6" rx="2" fill="#d4af37" />
        <!-- Bottle Neck -->
        <rect x="44" y="34" width="12" height="8" fill="#e2e8f0" opacity="0.8" />
        <!-- Main Bottle Body -->
        <rect x="22" y="42" width="56" height="68" rx="10" fill="${theme.liquid}" stroke="#ffffff" stroke-width="2" />
        <!-- Crystal Glass Reflections -->
        <path d="M 28 46 L 28 104" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.6" />
        <path d="M 33 46 L 33 90" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.4" />
        <!-- Luxury Label Card -->
        <rect x="30" y="60" width="40" height="32" rx="4" fill="${theme.label}" stroke="${theme.cap}" stroke-width="1.2" />
        <text x="50" y="74" font-size="8" font-weight="bold" fill="${theme.text}" text-anchor="middle" font-family="sans-serif">${initials}</text>
        <text x="50" y="85" font-size="5" font-weight="600" fill="#475569" text-anchor="middle" font-family="sans-serif">PARFUM</text>
      </svg>
    `;
  }
}
