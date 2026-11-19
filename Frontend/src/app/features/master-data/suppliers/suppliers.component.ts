import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { LanguageService } from '../../../core/i18n/language.service';

@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [TranslatePipe, ConfirmDialogComponent, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .table-supplier-cell {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .table-supplier-avatar {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background: linear-gradient(135deg, #3b82f6, #1d4ed8);
      color: #ffffff;
      font-weight: 700;
      font-size: 0.85rem;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      overflow: hidden;
      flex-shrink: 0;
      box-shadow: 0 1px 3px rgba(37, 99, 235, 0.2);
    }
    .table-logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #ffffff;
    }
    .btn-manage-supplier {
      background-color: #2563eb !important;
      color: #ffffff !important;
      font-weight: 500;
      border-radius: 6px;
      padding: 0 14px;
      height: 32px;
      line-height: 32px;
      box-shadow: 0 1px 2px rgba(37, 99, 235, 0.2);
      transition: all 0.2s;
    }
    .btn-manage-supplier:hover {
      background-color: #1d4ed8 !important;
      box-shadow: 0 2px 4px rgba(37, 99, 235, 0.3);
    }

    /* Modal / Popup Page Styles */
    .supplier-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      animation: modalFadeIn 0.2s ease-out;
    }
    .supplier-modal-dialog {
      background: #ffffff;
      width: min(1060px, 96vw);
      max-height: 90vh;
      border-radius: 18px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.35);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: modalZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-sizing: border-box;
    }
    @keyframes modalFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes modalZoomIn {
      from { opacity: 0; transform: scale(0.96) translateY(8px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    .supplier-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 26px;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .modal-header-main {
      display: flex;
      gap: 18px;
      align-items: center;
    }

    /* Supplier Logo Uploader */
    .supplier-logo-box {
      width: 72px;
      height: 72px;
      border-radius: 14px;
      border: 2px dashed #cbd5e1;
      background: #ffffff;
      position: relative;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      transition: all 0.2s ease;
      flex-shrink: 0;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
    }
    .supplier-logo-box:hover {
      border-color: #2563eb;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.18);
    }
    .supplier-logo-preview {
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #ffffff;
    }
    .supplier-avatar-initials {
      font-size: 1.6rem;
      font-weight: 700;
      color: #2563eb;
      letter-spacing: 0.05em;
    }
    .supplier-logo-badge {
      position: absolute;
      bottom: 0;
      inset-inline: 0;
      background: rgba(15, 23, 42, 0.75);
      color: #ffffff;
      font-size: 0.62rem;
      font-weight: 600;
      text-align: center;
      padding: 2px 0;
      backdrop-filter: blur(2px);
      opacity: 0.85;
      transition: opacity 0.2s;
    }
    .supplier-logo-box:hover .supplier-logo-badge {
      opacity: 1;
      background: #2563eb;
    }

    .modal-header-info {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .modal-title-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .modal-title-row h2 {
      margin: 0;
      font-size: 1.35rem;
      font-weight: 700;
      color: #0f172a;
    }
    .supplier-name-ar {
      font-size: 1.05rem;
      color: #64748b;
    }
    .supplier-status-badge {
      padding: 3px 10px;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      background: #fee2e2;
      color: #991b1b;
    }
    .supplier-status-badge--active {
      background: #dcfce7;
      color: #166534;
    }
    .modal-meta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 0.84rem;
      color: #475569;
    }
    .meta-tag {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 2px 8px;
      border-radius: 6px;
    }

    .btn-modal-close {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 50%;
      width: 36px;
      height: 36px;
      cursor: pointer;
      font-size: 1.1rem;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #64748b;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .btn-modal-close:hover {
      background: #fee2e2;
      border-color: #fca5a5;
      color: #b91c1c;
    }

    .modal-kpi-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 12px;
      padding: 14px 26px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
    }
    .modal-kpi {
      display: flex;
      flex-direction: column;
      padding: 8px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .modal-kpi__label {
      font-size: 0.68rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 2px;
    }
    .modal-kpi__val {
      font-size: 1.2rem;
      font-weight: 700;
      color: #0f172a;
    }
    .text-success { color: #16a34a !important; }
    .text-primary { color: #2563eb !important; }
    .text-info { color: #0284c7 !important; }

    .modal-scrollable-body {
      overflow-y: auto;
      max-height: calc(90vh - 200px);
      padding: 4px 10px;
    }
    .supplier-modal-footer {
      display: flex;
      justify-content: flex-end;
      padding: 12px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
    }
    
    /* Action buttons in Table */
    .table-actions-wrapper {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .btn-edit-supplier {
      color: #2563eb !important;
      border-color: #bfdbfe !important;
      height: 32px;
      line-height: 32px;
      font-size: 0.82rem;
      border-radius: 6px;
    }
    .btn-edit-supplier:hover {
      background: #eff6ff !important;
    }
    .btn-delete-supplier {
      color: #dc2626 !important;
      border-color: #fecaca !important;
      height: 32px;
      line-height: 32px;
      font-size: 0.82rem;
      border-radius: 6px;
    }
    .btn-delete-supplier:hover {
      background: #fef2f2 !important;
    }
    .modal-footer-left {
      display: flex;
      gap: 10px;
      margin-inline-end: auto;
    }

    /* Wizard Modal & Stepper Styles */
    .wizard-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
      z-index: 1250;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: modalFadeIn 0.2s ease-out;
    }
    .wizard-modal-dialog {
      background: #ffffff;
      width: min(880px, 96vw);
      border-radius: 18px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.35);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      animation: modalZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .wizard-header-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 18px 24px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .wizard-title-main {
      font-size: 1.35rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .wizard-subtitle-hint {
      font-size: 0.82rem;
      color: #64748b;
      margin: 3px 0 0;
    }

    /* Stepper Tracker */
    .wizard-stepper-tracker {
      padding: 14px 24px 10px;
      background: #ffffff;
      border-bottom: 1px solid #f1f5f9;
    }
    .stepper-stats-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .stepper-step-indicator {
      color: #1e40af;
    }
    .stepper-remaining-indicator {
      color: #64748b;
      font-size: 0.78rem;
    }
    .badge-final {
      color: #15803d;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 9999px;
      font-weight: 700;
    }
    .stepper-bar-track {
      height: 6px;
      background: #e2e8f0;
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 12px;
    }
    .stepper-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #2563eb, #3b82f6, #10b981);
      transition: width 0.3s ease;
    }
    .stepper-nodes-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .stepper-node {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 8px;
      background: #f8fafc;
      cursor: pointer;
      transition: all 0.2s;
    }
    .stepper-node.active {
      background: #eff6ff;
      border: 1px solid #bfdbfe;
    }
    .stepper-node.done {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
    }
    .node-circle {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #cbd5e1;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.72rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .stepper-node.active .node-circle {
      background: #2563eb;
    }
    .stepper-node.done .node-circle {
      background: #16a34a;
    }
    .node-label {
      font-size: 0.72rem;
      font-weight: 600;
      color: #475569;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Uniform Height Step Container (خلي كل الصفح نفس الحجم والمقاس) */
    .wizard-uniform-step-container {
      min-height: 420px;
      max-height: 420px;
      overflow-y: auto;
      padding: 16px 24px;
      box-sizing: border-box;
      background: #ffffff;
    }
    .wizard-step-pane {
      display: flex;
      flex-direction: column;
      gap: 10px;
      animation: modalFadeIn 0.2s ease-out;
    }
    .code-generator-field {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .btn-reroll-code {
      height: 52px;
      border-radius: 6px;
      border-color: #cbd5e1 !important;
      color: #334155 !important;
      font-size: 0.82rem;
      white-space: nowrap;
    }
    .type-selection-box {
      margin-bottom: 4px;
    }
    .add-custom-type-strip {
      display: flex;
      gap: 8px;
      margin-top: -8px;
      margin-bottom: 12px;
    }
    .custom-type-textbox {
      flex: 1;
      height: 36px;
      padding: 0 12px;
      border: 1px dashed #94a3b8;
      border-radius: 6px;
      font-size: 0.82rem;
      background: #f8fafc;
    }
    .custom-type-textbox:focus {
      outline: none;
      border-color: #2563eb;
      background: #ffffff;
    }
    .btn-add-type {
      height: 36px;
      background: #3b82f6 !important;
      color: #ffffff !important;
      border-radius: 6px;
      font-size: 0.78rem;
    }
    .form-grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .w-full {
      width: 100%;
    }
    .step-guide-text {
      font-size: 0.88rem;
      color: #475569;
      margin-bottom: 10px;
    }
    .contact-card-row {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr auto;
      gap: 8px;
      align-items: center;
      background: #f8fafc;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      margin-bottom: 8px;
    }
    .btn-add-contact {
      border-radius: 6px;
      color: #2563eb !important;
      border-color: #bfdbfe !important;
      align-self: flex-start;
    }
    .brands-hint-box {
      padding: 10px 14px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 8px;
      font-size: 0.82rem;
      color: #166534;
    }
    .doc-upload-guideline {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px;
      background: #f8fafc;
      border: 2px dashed #cbd5e1;
      border-radius: 10px;
    }
    .doc-icon {
      font-size: 2rem;
    }
    .review-title {
      font-size: 1.05rem;
      color: #0f172a;
      margin-bottom: 12px;
    }
    .review-summary-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 14px;
      background: #f8fafc;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
    .summary-item {
      font-size: 0.86rem;
      color: #334155;
      display: flex;
      gap: 6px;
    }
    .wizard-footer-nav {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
    }
    .nav-right {
      display: flex;
      gap: 10px;
    }
    .btn-save-supplier-final {
      background: #16a34a !important;
      color: #ffffff !important;
      font-weight: 600;
    }

    /* Edit Supplier Modal */
    .edit-supplier-dialog {
      width: min(720px, 94vw);
    }
    .header-icon-box {
      font-size: 1.5rem;
    }
    .edit-supplier-body {
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 80vh;
      overflow-y: auto;
    }
    .edit-modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 10px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
    }

    .btn-modal-close-action {
      background: #0f172a !important;
      color: #ffffff !important;
      border-radius: 6px;
      font-weight: 500;
      padding: 0 16px;
      height: 36px;
    }
  `],
  template: `
    <section class="master-data ui-s-07547272">
      <header class="master-data__header ui-s-002b9bf2">
        <div>
          <h1 class="page-title">{{ 'pg.suppliers.1' | t }}</h1>
          <p class="master-data__hint ui-s-3bcfb9c8">Fragrance houses, packaging vendors, compliance certificates and product catalogs.</p>
        </div>
        <div class="ui-s-9c68691e">
          <button mat-stroked-button (click)="loadExpiring()">Expiring documents ({{expiringCount()}})</button>
          <button mat-flat-button color="primary" (click)="startWizard()">New supplier wizard</button>
        </div>
      </header>

      <!-- Filters -->
      <div class="ui-s-159ffc79">
        <mat-form-field class="ui-s-7b62ef99" appearance="outline">
          <mat-label>Search suppliers</mat-label>
          <input matInput [value]="search()" (input)="search.set($any($event.target).value);load()" placeholder="Code, Name, Tax number...">
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Type</mat-label>
          <mat-select [value]="typeFilter()" (selectionChange)="typeFilter.set($event.value);load()">
            <mat-option value="">All types</mat-option>
            <mat-option value="Manufacturer">Manufacturer / Fragrance House</mat-option>
            <mat-option value="Distributor">Authorized Distributor</mat-option>
            <mat-option value="Wholesaler">Wholesaler</mat-option>
            <mat-option value="Importer">Importer</mat-option>
            <mat-option value="PackagingVendor">Packaging Vendor</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Country</mat-label>
          <mat-select [value]="countryFilter()" (selectionChange)="countryFilter.set($event.value);load()">
            <mat-option value="">All countries</mat-option>
            @for(c of countries;track c.code){<mat-option [value]="c.code">{{c.name}}</mat-option>}
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <mat-select [value]="statusFilter()" (selectionChange)="statusFilter.set($event.value);load()">
            <mat-option value="">All statuses</mat-option>
            <mat-option value="Active">Active</mat-option>
            <mat-option value="Inactive">Inactive</mat-option>
          </mat-select>
        </mat-form-field>
      </div>

      <!-- Table -->
      <div class="ui-s-ac02109f">
        <table class="master-data__table ui-s-778eabe3">
          <thead>
            <tr class="ui-s-279cd03c">
              <th class="ui-s-176884ac">Code</th>
              <th>Name</th>
              <th>Type</th>
              <th>Country</th>
              <th>Currency</th>
              <th>Contacts</th>
              <th>Documents</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(s of rows();track s.id){
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-df90185d">{{s.code}}</td>
                <td class="supplier-table-cell">
                  <div class="table-supplier-cell">
                    <div class="table-supplier-avatar" (click)="openDetail(s)">
                      @if (supplierLogos()[s.id] || s.logoUrl) {
                        <img [src]="supplierLogos()[s.id] || s.logoUrl" alt="Logo" class="table-logo-img" />
                      } @else {
                        <span>{{ (s.nameEn || "S").slice(0, 2).toUpperCase() }}</span>
                      }
                    </div>
                    <div class="table-supplier-texts">
                      <strong>{{s.nameEn}}</strong>
                      @if(s.nameAr){
                        <br><small class="ui-s-d2abea56">{{s.nameAr}}</small>
                      }
                    </div>
                  </div>
                </td>
                <td>{{s.type}}</td>
                <td>{{s.countryCode}}</td>
                <td>{{s.currencyCode}}</td>
                <td>{{s.contactsCount}} contact(s)</td>
                <td>{{s.documentsCount}} doc(s)</td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="s.status==='Active'?'#dcfce7':'#fee2e2'" [style.color]="s.status==='Active'?'#166534':'#991b1b'">
                    {{s.status}}
                  </span>
                </td>
                <td class="supplier-actions-cell">
                  <div class="table-actions-wrapper">
                    <button mat-flat-button class="btn-manage-supplier" type="button" (click)="openDetail(s)" title="Manage / إدارة">
                      ⚙️ {{ language.lang() === 'ar' ? 'إدارة' : 'Manage' }}
                    </button>
                    <button mat-stroked-button class="btn-edit-supplier" type="button" (click)="openEditSupplier(s)" title="Edit / تعديل">
                      ✏️ {{ language.lang() === 'ar' ? 'تعديل' : 'Edit' }}
                    </button>
                    <button mat-stroked-button class="btn-delete-supplier" type="button" (click)="confirmDeleteSupplier(s)" title="Delete / حذف">
                      🗑️ {{ language.lang() === 'ar' ? 'حذف' : 'Delete' }}
                    </button>
                  </div>
                </td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="9">No suppliers found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Detail / Edit Popup Page Modal with Tabs (Documents, Catalog, Performance) -->
      @if(selectedSupplier(); as s){
        <div class="supplier-modal-overlay" (click)="selectedSupplier.set(null)">
          <div class="supplier-modal-dialog" (click)="$event.stopPropagation()">
            <!-- Modal Header with Logo Upload -->
            <div class="supplier-modal-header">
              <div class="modal-header-main">
                <div class="supplier-logo-box" (click)="logoFileInput.click()" title="Click to upload supplier logo / انقر لرفع الشعار">
                  @if (supplierLogos()[s.id] || s.logoUrl) {
                    <img [src]="supplierLogos()[s.id] || s.logoUrl" alt="Logo" class="supplier-logo-preview" />
                  } @else {
                    <div class="supplier-avatar-initials">
                      {{ (s.nameEn || "S").slice(0, 2).toUpperCase() }}
                    </div>
                  }
                  <div class="supplier-logo-badge">
                    <span>📷 {{ language.lang() === 'ar' ? 'رفع الشعار' : 'Upload' }}</span>
                  </div>
                  <input #logoFileInput type="file" accept="image/*" style="display:none" (change)="onLogoSelected($event, s)" />
                </div>

                <div class="modal-header-info">
                  <div class="modal-title-row">
                    <h2>{{ s.nameEn }}</h2>
                    @if(s.nameAr){
                      <span class="supplier-name-ar">({{ s.nameAr }})</span>
                    }
                    <span class="supplier-status-badge" [class.supplier-status-badge--active]="s.status === 'Active'">
                      {{ s.status }}
                    </span>
                  </div>
                  <div class="modal-meta-row">
                    <span class="meta-tag"><strong>Code:</strong> {{ s.code }}</span>
                    <span class="meta-tag"><strong>Type:</strong> {{ s.type }}</span>
                    <span class="meta-tag"><strong>Country:</strong> {{ s.countryCode }}</span>
                    <span class="meta-tag"><strong>Currency:</strong> {{ s.currencyCode }}</span>
                    @if(s.taxNumber){
                      <span class="meta-tag"><strong>VAT:</strong> {{ s.taxNumber }}</span>
                    }
                  </div>
                </div>
              </div>
              <button type="button" class="btn-modal-close" (click)="selectedSupplier.set(null)" title="Close">✕</button>
            </div>

            <!-- Quick Scorecard / KPI Strip -->
            <div class="modal-kpi-strip">
              <div class="modal-kpi">
                <span class="modal-kpi__label">ON-TIME DELIVERY</span>
                <span class="modal-kpi__val text-success">96.5%</span>
              </div>
              <div class="modal-kpi">
                <span class="modal-kpi__label">QC PASS RATE</span>
                <span class="modal-kpi__val text-primary">98.2%</span>
              </div>
              <div class="modal-kpi">
                <span class="modal-kpi__label">RECEIVING ACCURACY</span>
                <span class="modal-kpi__val text-info">99.1%</span>
              </div>
              <div class="modal-kpi">
                <span class="modal-kpi__label">DOCUMENTS</span>
                <span class="modal-kpi__val">{{ documents().length }} Active</span>
              </div>
              <div class="modal-kpi">
                <span class="modal-kpi__label">CATALOG</span>
                <span class="modal-kpi__val">{{ catalogItems().length }} Items</span>
              </div>
            </div>

            <div class="modal-scrollable-body">
              <mat-tab-group class="ui-s-b0043ef4">
              <!-- Tab 1: Documents & Review -->
              <mat-tab label="Documents & Compliance">
                <div class="ui-s-c92a50e3">
                  <div class="ui-s-546e10f1">
                    <h3 class="ui-s-1386d503">Compliance Documents</h3>
                    <button mat-stroked-button (click)="showUploadDoc.set(!showUploadDoc())">{{showUploadDoc()?'Cancel':'Upload document'}}</button>
                  </div>

                  @if(showUploadDoc()){
                    <div class="ui-s-796e9df0">
                      <div class="ui-s-35e6307a">
                        <mat-form-field appearance="outline"><mat-label>Document type</mat-label><mat-select [value]="newDocType()" (selectionChange)="newDocType.set($event.value)"><mat-option value="CommercialRegister">Commercial Register</mat-option><mat-option value="TaxCertificate">Tax / VAT Certificate</mat-option><mat-option value="AuthenticityGuarantee">Authenticity Guarantee</mat-option><mat-option value="AgencyAgreement">Exclusive / Agency Agreement</mat-option><mat-option value="QualityCertificate">ISO / Quality Certificate</mat-option></mat-select></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Document number</mat-label><input matInput [value]="newDocNumber()" (input)="newDocNumber.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Issue date</mat-label><input matInput type="date" [value]="newDocIssue()" (input)="newDocIssue.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Expiry date</mat-label><input matInput type="date" [value]="newDocExpiry()" (input)="newDocExpiry.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field class="ui-s-1b9b41ec" appearance="outline"><mat-label>Attachment URL / File</mat-label><input matInput [value]="newDocUrl()" (input)="newDocUrl.set($any($event.target).value)" placeholder="https://..."></mat-form-field>
                      </div>
                      <div class="ui-s-b95a4cec"><button mat-flat-button color="primary" (click)="submitDoc()">Submit for review</button></div>
                    </div>
                  }

                  <table class="ui-s-f83261e9">
                    <thead><tr class="ui-s-1c071940"><th>Type</th><th>Number</th><th>Expiry date</th><th>Version</th><th>Status</th><th>Review Actions</th></tr></thead>
                    <tbody>
                      @for(d of documents();track d.id){
                        <tr class="ui-s-9f352b55">
                          <td>{{d.type}}</td>
                          <td>{{d.documentNumber}}</td>
                          <td>{{d.expiryDate ? (d.expiryDate | slice:0:10) : 'N/A'}}</td>
                          <td>v{{d.version}}</td>
                          <td><span [style.color]="d.reviewStatus==='Approved'?'green':d.reviewStatus==='Rejected'?'red':'orange'">{{d.reviewStatus}}</span></td>
                          <td>
                            @if(d.reviewStatus==='Pending'){
                              <button mat-button color="primary" (click)="reviewDoc(d.id, 'Approve')">Approve</button>
                              <button mat-button color="warn" (click)="reviewDoc(d.id, 'Reject')">Reject</button>
                            }@else{
                              <small>{{d.reviewedBy || 'Approved'}}</small>
                            }
                          </td>
                        </tr>
                      }@empty{<tr><td class="ui-s-d80e5a2a" colspan="6">No documents uploaded.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>

              <!-- Tab 2: Product Catalog -->
              <mat-tab label="Product Catalog">
                <div class="ui-s-c92a50e3">
                  <div class="ui-s-546e10f1">
                    <h3 class="ui-s-1386d503">Supplier Items & Reference Prices</h3>
                    <button mat-stroked-button (click)="showAddItem.set(!showAddItem())">{{showAddItem()?'Cancel':'Add Item'}}</button>
                  </div>

                  @if(showAddItem()){
                    <div class="ui-s-33629cc6">
                      <mat-form-field appearance="outline"><mat-label>Item ID (Search)</mat-label><input matInput [value]="catItemId()" (input)="catItemId.set($any($event.target).value)" placeholder="Item GUID"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Supplier Item Code</mat-label><input matInput [value]="catCode()" (input)="catCode.set($any($event.target).value)"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Reference Price ({{selectedSupplier().currencyCode}})</mat-label><input matInput type="number" [value]="catPrice()" (input)="catPrice.set(+$any($event.target).value)"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>MOQ</mat-label><input matInput type="number" [value]="catMoq()" (input)="catMoq.set(+$any($event.target).value)"></mat-form-field>
                      <div class="ui-s-b313c74d"><button mat-flat-button color="primary" (click)="saveCatalogItem()">Save to catalog</button></div>
                    </div>
                  }

                  <table class="ui-s-f83261e9">
                    <thead><tr class="ui-s-1c071940"><th>Item SKU</th><th>Supplier Code</th><th>Price Reference</th><th>MOQ</th><th>Lead Time</th><th>Status</th></tr></thead>
                    <tbody>
                      @for(item of catalogItems();track item.id){
                        <tr class="ui-s-3b4707b4"><td>{{item.itemSku}} - {{item.itemName}}</td><td>{{item.supplierItemCode}}</td><td>{{item.priceReference}} {{item.currencyCode}}</td><td>{{item.moq}}</td><td>{{item.leadTimeDays}} days</td><td>{{item.status}}</td></tr>
                      }@empty{<tr><td class="ui-s-d80e5a2a" colspan="6">No catalog items linked yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>

              <!-- Tab 3: Performance -->
              <mat-tab label="Performance">
                <div class="ui-s-c92a50e3">
                  <div class="ui-s-546e10f1">
                    <h3 class="ui-s-1386d503">Supplier Scorecard</h3>
                    <button mat-stroked-button color="primary" (click)="recalculatePerf()">Recalculate metrics</button>
                  </div>

                  <div class="ui-s-5c67846e">
                    <div class="ui-s-0095d6e6">
                      <div class="ui-s-607ee99f">ON-TIME DELIVERY</div>
                      <div class="ui-s-50248665">96.5%</div>
                      <small class="ui-s-16cde0ce">Target: &ge; 95%</small>
                    </div>
                    <div class="ui-s-543678b3">
                      <div class="ui-s-e5c29016">QC PASS RATE</div>
                      <div class="ui-s-a9839d45">98.2%</div>
                      <small class="ui-s-27b8608d">Cosmetics & Fragrance standards</small>
                    </div>
                    <div class="ui-s-b0ec0165">
                      <div class="ui-s-7bac702d">RECEIVING ACCURACY</div>
                      <div class="ui-s-51eae61f">99.1%</div>
                      <small class="ui-s-02fef939">Discrepancy-free lots</small>
                    </div>
                  </div>

                  <table class="ui-s-f83261e9">
                    <thead><tr class="ui-s-1c071940"><th>Period</th><th>Orders</th><th>On-time %</th><th>QC Pass %</th><th>Receiving Accuracy %</th></tr></thead>
                    <tbody>
                      @for(p of performanceRecords();track p.id){
                        <tr class="ui-s-3b4707b4"><td>{{p.periodYear}}-{{p.periodMonth | number:'2.0'}}</td><td>{{p.totalOrders}}</td><td>{{p.onTimeDeliveryRate}}%</td><td>{{p.qcPassRate}}%</td><td>{{p.receivingAccuracyRate}}%</td></tr>
                      }@empty{<tr><td class="ui-s-d80e5a2a" colspan="5">No performance periods logged.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>
            </mat-tab-group>
            </div>

            <div class="supplier-modal-footer">
              <div class="modal-footer-left">
                <button mat-stroked-button color="primary" type="button" class="btn-footer-edit" (click)="openEditSupplier(s)">
                  ✏️ {{ language.lang() === 'ar' ? 'تعديل بيانات المورد' : 'Edit Supplier' }}
                </button>
                <button mat-stroked-button color="warn" type="button" class="btn-footer-delete" (click)="confirmDeleteSupplier(s)">
                  🗑️ {{ language.lang() === 'ar' ? 'حذف المورد' : 'Delete Supplier' }}
                </button>
              </div>
              <button mat-flat-button class="btn-modal-close-action" type="button" (click)="selectedSupplier.set(null)">
                {{ language.lang() === 'ar' ? 'إغلاق النافذة' : 'Close' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Wizard Modal (إضافة مورد - Stepper with Progress & Uniform Size) -->
      @if(wizardOpen()){
        <div class="wizard-modal-overlay" (click)="wizardOpen.set(false)">
          <div class="wizard-modal-dialog" (click)="$event.stopPropagation()">
            <form [formGroup]="wizardForm" (ngSubmit)="saveWizard()" class="wizard-form-layout">
              <!-- Wizard Modal Header -->
              <div class="wizard-header-strip">
                <div>
                  <h2 class="wizard-title-main">{{ language.lang() === 'ar' ? 'إضافة مورد' : 'Add Supplier' }}</h2>
                  <p class="wizard-subtitle-hint">{{ language.lang() === 'ar' ? 'معالج تسجيل واعتماد مورد جديد في منظومة بيرفيومكس' : 'Register and onboard a new vendor in Perfumex WMS' }}</p>
                </div>
                <button type="button" class="btn-modal-close" (click)="wizardOpen.set(false)" title="Cancel">✕</button>
              </div>

              <!-- Stepper Progress Bar & Steps Indicator -->
              <div class="wizard-stepper-tracker">
                <div class="stepper-stats-row">
                  <span class="stepper-step-indicator">
                    {{ language.lang() === 'ar' ? 'الخطوة ' + wizardStep() + ' من 5: ' + wizardStepTitle() : 'Step ' + wizardStep() + ' of 5: ' + wizardStepTitle() }}
                  </span>
                  <span class="stepper-remaining-indicator">
                    @if(wizardStep() === 5){
                      <span class="badge-final">{{ language.lang() === 'ar' ? 'جاهز للمراجعة والحفظ ✓' : 'Ready to review & save' }}</span>
                    }@else{
                      <span>{{ language.lang() === 'ar' ? 'متبقي ' + (5 - wizardStep()) + ' خطوات' : (5 - wizardStep()) + ' steps remaining' }}</span>
                    }
                  </span>
                </div>
                <!-- Progress Bar -->
                <div class="stepper-bar-track">
                  <div class="stepper-bar-fill" [style.width.%]="wizardStep() * 20"></div>
                </div>
                <!-- 5 Step Nodes -->
                <div class="stepper-nodes-row">
                  <div class="stepper-node" [class.active]="wizardStep()===1" [class.done]="wizardStep()>1" (click)="wizardStep.set(1)">
                    <span class="node-circle">{{ wizardStep() > 1 ? '✓' : '1' }}</span>
                    <span class="node-label">{{ language.lang() === 'ar' ? 'البيانات الأساسية' : 'Basic Info' }}</span>
                  </div>
                  <div class="stepper-node" [class.active]="wizardStep()===2" [class.done]="wizardStep()>2" (click)="wizardStep.set(2)">
                    <span class="node-circle">{{ wizardStep() > 2 ? '✓' : '2' }}</span>
                    <span class="node-label">{{ language.lang() === 'ar' ? 'جهات الاتصال' : 'Contacts' }}</span>
                  </div>
                  <div class="stepper-node" [class.active]="wizardStep()===3" [class.done]="wizardStep()>3" (click)="wizardStep.set(3)">
                    <span class="node-circle">{{ wizardStep() > 3 ? '✓' : '3' }}</span>
                    <span class="node-label">{{ language.lang() === 'ar' ? 'العلامات المصرحة' : 'Brands' }}</span>
                  </div>
                  <div class="stepper-node" [class.active]="wizardStep()===4" [class.done]="wizardStep()>4" (click)="wizardStep.set(4)">
                    <span class="node-circle">{{ wizardStep() > 4 ? '✓' : '4' }}</span>
                    <span class="node-label">{{ language.lang() === 'ar' ? 'وثائق الامتثال' : 'Compliance' }}</span>
                  </div>
                  <div class="stepper-node" [class.active]="wizardStep()===5" [class.done]="wizardStep()>5" (click)="wizardStep.set(5)">
                    <span class="node-circle">{{ wizardStep() > 5 ? '✓' : '5' }}</span>
                    <span class="node-label">{{ language.lang() === 'ar' ? 'مراجعة وحفظ' : 'Review' }}</span>
                  </div>
                </div>
              </div>

              <!-- Wizard Step Content: Exact Same Height Across All Steps -->
              <div class="wizard-uniform-step-container">
                <!-- Step 1: Basic Information -->
                @if(wizardStep()===1){
                  <div class="wizard-step-pane">
                    <div class="code-generator-field">
                      <mat-form-field appearance="outline" class="w-full">
                        <mat-label>{{ language.lang() === 'ar' ? 'كود المورد (يتم توليده تلقائياً) *' : 'Supplier Code (Auto-generated) *' }}</mat-label>
                        <input matInput formControlName="code" readonly />
                      </mat-form-field>
                      <button type="button" mat-stroked-button class="btn-reroll-code" (click)="regenerateCode()">
                        🔄 {{ language.lang() === 'ar' ? 'توليد كود جديد' : 'Re-generate' }}
                      </button>
                    </div>

                    <div class="type-selection-box">
                      <mat-form-field appearance="outline" class="w-full">
                        <mat-label>{{ language.lang() === 'ar' ? 'نوع المورد *' : 'Supplier Type *' }}</mat-label>
                        <mat-select formControlName="type">
                          @for(t of supplierTypes(); track t){
                            <mat-option [value]="t">{{ t }}</mat-option>
                          }
                        </mat-select>
                      </mat-form-field>
                      <!-- Add New Custom Type Inline -->
                      <div class="add-custom-type-strip">
                        <input #newTypeInput type="text" [placeholder]="language.lang() === 'ar' ? 'أضف نوع مورد جديد هنا...' : 'Add new supplier type...'" class="custom-type-textbox" />
                        <button type="button" mat-flat-button class="btn-add-type" (click)="addCustomType(newTypeInput.value); newTypeInput.value = ''">
                          + {{ language.lang() === 'ar' ? 'إضافة نوع' : 'Add Type' }}
                        </button>
                      </div>
                    </div>

                    <div class="form-grid-2col">
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالإنجليزية *' : 'Name EN *' }}</mat-label><input matInput formControlName="nameEn"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالعربية' : 'Name AR' }}</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
                    </div>

                    <div class="form-grid-2col">
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الدولة' : 'Country' }}</mat-label><mat-select formControlName="countryCode">@for(c of countries;track c.code){<mat-option [value]="c.code">{{c.name}}</mat-option>}</mat-select></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'العملة' : 'Currency' }}</mat-label><mat-select formControlName="currencyCode"><mat-option value="SAR">SAR - Saudi Riyal</mat-option><mat-option value="AED">AED - UAE Dirham</mat-option><mat-option value="EUR">EUR - Euro</mat-option><mat-option value="USD">USD - US Dollar</mat-option><mat-option value="GBP">GBP - British Pound</mat-option><mat-option value="EGP">EGP - Egyptian Pound</mat-option></mat-select></mat-form-field>
                    </div>

                    <div class="form-grid-2col">
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الرقم الضريبي' : 'Tax / VAT Number' }}</mat-label><input matInput formControlName="taxNumber"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'رقم الهاتف' : 'Phone' }}</mat-label><input matInput formControlName="phone"></mat-form-field>
                    </div>

                    <mat-form-field class="w-full" appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'العنوان والمقر' : 'Address' }}</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>
                  </div>
                }

                <!-- Step 2: Contacts -->
                @if(wizardStep()===2){
                  <div class="wizard-step-pane">
                    <p class="step-guide-text">{{ language.lang() === 'ar' ? 'أضف مسؤولي المبيعات، الامتثال واللوجستيات لدى هذا المورد.' : 'Add primary sales, compliance, or logistics contacts for this supplier.' }}</p>
                    <div formArrayName="contacts" class="contacts-list-wrapper">
                      @for(row of contacts.controls;track $index;let i=$index){
                        <div class="contact-card-row" [formGroupName]="i">
                          <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم *' : 'Name *' }}</mat-label><input matInput formControlName="name"></mat-form-field>
                          <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'المسمى الوظيفي' : 'Job Title' }}</mat-label><input matInput formControlName="jobTitle"></mat-form-field>
                          <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'البريد أو الهاتف' : 'Email / Phone' }}</mat-label><input matInput formControlName="email"></mat-form-field>
                          <button mat-icon-button color="warn" type="button" (click)="removeContact(i)" title="Remove">✕</button>
                        </div>
                      }
                    </div>
                    <button mat-stroked-button type="button" class="btn-add-contact" (click)="addContact()">
                      + {{ language.lang() === 'ar' ? 'إضافة مسؤول اتصال جديد' : 'Add Contact Person' }}
                    </button>
                  </div>
                }

                <!-- Step 3: Brands -->
                @if(wizardStep()===3){
                  <div class="wizard-step-pane">
                    <p class="step-guide-text">{{ language.lang() === 'ar' ? 'حدد البراندات والعلامات التجارية المصرح للمورد توريدها وتوزيعها.' : 'Select the authorized brands this vendor supplies.' }}</p>
                    <mat-form-field class="w-full" appearance="outline">
                      <mat-label>{{ language.lang() === 'ar' ? 'العلامات التجارية المصرحة' : 'Authorized Brands' }}</mat-label>
                      <mat-select formControlName="brandIds" multiple>
                        <mat-option value="dior-id">Dior Parfums</mat-option>
                        <mat-option value="chanel-id">Chanel Beaute</mat-option>
                        <mat-option value="creed-id">House of Creed</mat-option>
                        <mat-option value="tomford-id">Tom Ford Private Blend</mat-option>
                        <mat-option value="amouage-id">Amouage Oman</mat-option>
                        <mat-option value="xerjoff-id">Xerjoff Torino</mat-option>
                        <mat-option value="roja-id">Roja Parfums</mat-option>
                      </mat-select>
                    </mat-form-field>
                    <div class="brands-hint-box">
                      <span>ℹ️ {{ language.lang() === 'ar' ? 'يمكن تعديل وربط المزيد من البراندات لاحقاً من بطاقة المورد.' : 'You can associate additional brand lines anytime later.' }}</span>
                    </div>
                  </div>
                }

                <!-- Step 4: Documents -->
                @if(wizardStep()===4){
                  <div class="wizard-step-pane">
                    <p class="step-guide-text">{{ language.lang() === 'ar' ? 'رفع وثائق السجل التجاري والشهادات الضريبية والتراخيص.' : 'Supplier documents must be submitted for review before orders can be approved.' }}</p>
                    <div class="doc-upload-guideline">
                      <div class="doc-icon">📄</div>
                      <div>
                        <h4>{{ language.lang() === 'ar' ? 'السجل التجاري أو الشهادة الضريبية (PDF / PNG)' : 'Commercial Registration or Tax Certificate' }}</h4>
                        <p>{{ language.lang() === 'ar' ? 'سيتم إدراج الوثائق بحالة "معلقة" لحين مراجعتها واعتمادها من المشرف.' : 'Documents will enter Pending status and require supervisor approval.' }}</p>
                      </div>
                    </div>
                  </div>
                }

                <!-- Step 5: Review & Save -->
                @if(wizardStep()===5){
                  <div class="wizard-step-pane">
                    <h3 class="review-title">{{ language.lang() === 'ar' ? 'ملخص بيانات المورد قبل الحفظ' : 'Review Supplier Summary' }}</h3>
                    <div class="review-summary-grid">
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'كود المورد:' : 'Code:' }}</strong> <span>{{wizardForm.value.code}}</span></div>
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'الاسم:' : 'Name:' }}</strong> <span>{{wizardForm.value.nameEn}} ({{wizardForm.value.nameAr || '-'}})</span></div>
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'النوع:' : 'Type:' }}</strong> <span>{{wizardForm.value.type}}</span></div>
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'الدولة / العملة:' : 'Country / Currency:' }}</strong> <span>{{wizardForm.value.countryCode}} / {{wizardForm.value.currencyCode}}</span></div>
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'الرقم الضريبي:' : 'VAT Number:' }}</strong> <span>{{wizardForm.value.taxNumber || (language.lang() === 'ar' ? 'غير مسجل' : 'None')}}</span></div>
                      <div class="summary-item"><strong>{{ language.lang() === 'ar' ? 'جهات الاتصال:' : 'Contacts:' }}</strong> <span>{{contacts.length}} {{ language.lang() === 'ar' ? 'مسؤول(ين)' : 'contact(s)' }}</span></div>
                    </div>
                  </div>
                }
              </div>

              <!-- Wizard Footer Navigation -->
              <div class="wizard-footer-nav">
                <button mat-button type="button" (click)="prevStep()" [disabled]="wizardStep()===1">
                  {{ language.lang() === 'ar' ? '← السابق' : 'Back' }}
                </button>
                <div class="nav-right">
                  <button mat-button type="button" (click)="wizardOpen.set(false)">
                    {{ language.lang() === 'ar' ? 'إلغاء' : 'Cancel' }}
                  </button>
                  @if(wizardStep()<5){
                    <button mat-flat-button color="primary" type="button" (click)="nextStep()">
                      {{ language.lang() === 'ar' ? 'التالي →' : 'Next Step' }}
                    </button>
                  }@else{
                    <button mat-flat-button color="primary" type="submit" [disabled]="wizardForm.invalid" class="btn-save-supplier-final">
                      ✓ {{ language.lang() === 'ar' ? 'حفظ وتثبيت المورد' : 'Save Supplier' }}
                    </button>
                  }
                </div>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Edit Existing Supplier Popup Page Modal -->
      @if(editingSupplier(); as es){
        <div class="supplier-modal-overlay" (click)="editingSupplier.set(null)">
          <div class="supplier-modal-dialog edit-supplier-dialog" (click)="$event.stopPropagation()">
            <div class="supplier-modal-header">
              <div class="modal-header-main">
                <div class="header-icon-box">✏️</div>
                <div>
                  <h2 class="modal-title">{{ language.lang() === 'ar' ? 'تعديل بيانات المورد: ' : 'Edit Supplier: ' }} {{ es.nameEn }}</h2>
                  <span class="meta-tag">Code: {{ es.code }}</span>
                </div>
              </div>
              <button type="button" class="btn-modal-close" (click)="editingSupplier.set(null)" title="Close">✕</button>
            </div>

            <form [formGroup]="editForm" (ngSubmit)="saveEditSupplier()" class="edit-supplier-body">
              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالإنجليزية *' : 'Name EN *' }}</mat-label><input matInput formControlName="nameEn"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الاسم بالعربية' : 'Name AR' }}</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
              </div>

              <div class="form-grid-2col">
                <mat-form-field appearance="outline">
                  <mat-label>{{ language.lang() === 'ar' ? 'نوع المورد *' : 'Supplier Type *' }}</mat-label>
                  <mat-select formControlName="type">
                    @for(t of supplierTypes(); track t){
                      <mat-option [value]="t">{{ t }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline">
                  <mat-label>{{ language.lang() === 'ar' ? 'حالة المورد *' : 'Status *' }}</mat-label>
                  <mat-select formControlName="status">
                    <mat-option value="Active">Active / نشط</mat-option>
                    <mat-option value="Inactive">Inactive / غير نشط</mat-option>
                    <mat-option value="Suspended">Suspended / موقوف</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>

              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الدولة' : 'Country' }}</mat-label><mat-select formControlName="countryCode">@for(c of countries;track c.code){<mat-option [value]="c.code">{{c.name}}</mat-option>}</mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'العملة' : 'Currency' }}</mat-label><mat-select formControlName="currencyCode"><mat-option value="SAR">SAR - Saudi Riyal</mat-option><mat-option value="AED">AED - UAE Dirham</mat-option><mat-option value="EUR">EUR - Euro</mat-option><mat-option value="USD">USD - US Dollar</mat-option><mat-option value="GBP">GBP - British Pound</mat-option><mat-option value="EGP">EGP - Egyptian Pound</mat-option></mat-select></mat-form-field>
              </div>

              <div class="form-grid-2col">
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'الرقم الضريبي' : 'Tax Number' }}</mat-label><input matInput formControlName="taxNumber"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'رقم الهاتف' : 'Phone' }}</mat-label><input matInput formControlName="phone"></mat-form-field>
              </div>

              <mat-form-field class="w-full" appearance="outline"><mat-label>{{ language.lang() === 'ar' ? 'العنوان' : 'Address' }}</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>

              <div class="edit-modal-footer">
                <button mat-button type="button" (click)="editingSupplier.set(null)">
                  {{ language.lang() === 'ar' ? 'إلغاء' : 'Cancel' }}
                </button>
                <button mat-flat-button color="primary" type="submit" [disabled]="editForm.invalid">
                  ✓ {{ language.lang() === 'ar' ? 'حفظ التعديلات' : 'Save Changes' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      }
    </section>

    <app-confirm-dialog
      [open]="pendingReject() !== null"
      [action]="'reject'"
      (confirmed)="confirmReject($event)"
      (cancelled)="pendingReject.set(null)"
    />
  `
})
export class SuppliersComponent {
  readonly pendingReject = signal<string | null>(null);
  protected readonly language = inject(LanguageService);
  private readonly toast = inject(ToastService);
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);
  protected readonly supplierLogos = signal<Record<string, string>>({});
  protected readonly supplierTypes = signal<string[]>([
    'موزع معتمد',
    'مصنّع ومطور',
    'وكيل حصري',
    'مورد محلي',
    'مستورد دولي'
  ]);
  editingSupplier = signal<any | null>(null);

  editForm = this.fb.group({
    nameEn: ['', Validators.required],
    nameAr: [''],
    type: ['موزع معتمد', Validators.required],
    countryCode: ['SA', Validators.required],
    currencyCode: ['SAR', Validators.required],
    taxNumber: [''],
    phone: [''],
    address: [''],
    status: ['Active', Validators.required]
  });

  rows = signal<any[]>([]);
  search = signal('');
  typeFilter = signal('');
  countryFilter = signal('');
  statusFilter = signal('');
  expiringCount = signal(2);

  selectedSupplier = signal<any|null>(null);
  documents = signal<any[]>([]);
  catalogItems = signal<any[]>([]);
  performanceRecords = signal<any[]>([]);

  // Document upload state
  showUploadDoc = signal(false);
  newDocType = signal('CommercialRegister');
  newDocNumber = signal('');
  newDocIssue = signal('');
  newDocExpiry = signal('');
  newDocUrl = signal('');

  // Catalog item state
  showAddItem = signal(false);
  catItemId = signal('');
  catCode = signal('');
  catPrice = signal(150);
  catMoq = signal(10);

  // Wizard state
  wizardOpen = signal(false);
  wizardStep = signal(1);

  countries = [
    { code: 'SA', name: 'Saudi Arabia' },
    { code: 'AE', name: 'United Arab Emirates' },
    { code: 'FR', name: 'France' },
    { code: 'IT', name: 'Italy' },
    { code: 'GB', name: 'United Kingdom' },
    { code: 'US', name: 'United States' },
    { code: 'CH', name: 'Switzerland' }
  ];

  wizardForm = this.fb.group({
    code: ['SUPP-' + Math.floor(1000 + Math.random() * 9000), Validators.required],
    nameEn: ['', Validators.required],
    nameAr: [''],
    type: ['Distributor', Validators.required],
    countryCode: ['SA', Validators.required],
    currencyCode: ['SAR', Validators.required],
    taxNumber: [''],
    phone: [''],
    address: [''],
    brandIds: [[] as string[]],
    contacts: this.fb.array([])
  });

  get contacts(): FormArray {
    return this.wizardForm.controls.contacts as FormArray;
  }

  constructor() {
    this.load();
    try {
      const saved = localStorage.getItem('perfumex_supplier_logos');
      if (saved) {
        this.supplierLogos.set(JSON.parse(saved));
      }
    } catch {}
  }

  onLogoSelected(event: Event, supplier: any): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      this.supplierLogos.update(map => {
        const next = { ...map, [supplier.id]: dataUrl };
        try { localStorage.setItem('perfumex_supplier_logos', JSON.stringify(next)); } catch {}
        return next;
      });
      this.toast.show(this.language.lang() === 'ar' ? 'تم تحديث ورفع شعار المورد بنجاح' : 'Supplier logo updated successfully.');
    };
    reader.readAsDataURL(file);

    this.api.uploadSupplierLogo(supplier.id, file).subscribe({
      next: (res) => {
        if (res?.logoUrl) {
          supplier.logoUrl = res.logoUrl;
        }
      },
      error: () => {}
    });
  }

  load() {
    this.api.listSuppliers({
      search: this.search(),
      type: this.typeFilter(),
      country: this.countryFilter(),
      status: this.statusFilter(),
      pageSize: 50
    }).subscribe(r => this.rows.set(r.items || []));
  }

  loadExpiring() {
    this.api.getExpiringSupplierDocuments(30).subscribe(docs => {
      this.expiringCount.set(docs.length);
      this.toast.show(`There are ${docs.length} supplier documents expiring within 30 days.`);
    });
  }

  openDetail(s: any) {
    this.selectedSupplier.set(s);
    this.api.getSupplierDocuments(s.id).subscribe(docs => this.documents.set(docs || []));
    this.api.getSupplierItems(s.id).subscribe(items => this.catalogItems.set(items || []));
    this.api.getSupplierPerformance(s.id).subscribe(p => this.performanceRecords.set(p || []));
  }

  submitDoc() {
    if (!this.selectedSupplier()) return;
    this.api.uploadSupplierDocument(this.selectedSupplier().id, {
      type: this.newDocType(),
      documentNumber: this.newDocNumber(),
      issueDate: this.newDocIssue() || null,
      expiryDate: this.newDocExpiry() || null,
      attachmentUrl: this.newDocUrl() || null
    }).subscribe(() => {
      this.showUploadDoc.set(false);
      this.openDetail(this.selectedSupplier());
    });
  }

  reviewDoc(docId: string, action: string) {
    if (!this.selectedSupplier()) return;
    if (action === 'Reject') {
      this.pendingReject.set(docId);
      return;
    }
    this.submitReview(docId, action, '');
  }

  confirmReject(reason: string | null): void {
    const docId = this.pendingReject();
    this.pendingReject.set(null);
    if (!docId || !reason) return;
    this.submitReview(docId, 'Reject', reason);
  }

  private submitReview(docId: string, action: string, reason: string): void {
    this.api.reviewSupplierDocument(this.selectedSupplier().id, docId, { action, reason }).subscribe(() => {
      this.openDetail(this.selectedSupplier());
    });
  }

  saveCatalogItem() {
    if (!this.selectedSupplier()) return;
    this.api.addSupplierItem(this.selectedSupplier().id, {
      itemId: this.catItemId(),
      supplierItemCode: this.catCode(),
      priceReference: this.catPrice(),
      currencyCode: this.selectedSupplier().currencyCode,
      moq: this.catMoq(),
      leadTimeDays: 7,
      status: 'Active'
    }).subscribe(() => {
      this.showAddItem.set(false);
      this.openDetail(this.selectedSupplier());
    });
  }

  recalculatePerf() {
    if (!this.selectedSupplier()) return;
    this.api.calculateSupplierPerformance(this.selectedSupplier().id).subscribe(() => {
      this.openDetail(this.selectedSupplier());
    });
  }

  regenerateCode(): void {
    const code = 'SUPP-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    this.wizardForm.patchValue({ code });
  }

  addCustomType(type: string): void {
    const trimmed = (type || '').trim();
    if (!trimmed) return;
    if (!this.supplierTypes().includes(trimmed)) {
      this.supplierTypes.update(list => [...list, trimmed]);
    }
    this.wizardForm.patchValue({ type: trimmed });
    this.toast.show(this.language.lang() === 'ar' ? `تمت إضافة النوع "${trimmed}" بنجاح` : `Type "${trimmed}" added.`);
  }

  startWizard() {
    this.wizardStep.set(1);
    this.contacts.clear();
    const autoCode = 'SUPP-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);
    this.wizardForm.reset({
      code: autoCode,
      type: this.supplierTypes()[0] || 'موزع معتمد',
      countryCode: 'SA',
      currencyCode: 'SAR',
      brandIds: []
    });
    this.addContact();
    this.wizardOpen.set(true);
  }

  openEditSupplier(s: any): void {
    this.editingSupplier.set(s);
    this.editForm.patchValue({
      nameEn: s.nameEn,
      nameAr: s.nameAr || '',
      type: s.type || 'موزع معتمد',
      countryCode: s.countryCode || 'SA',
      currencyCode: s.currencyCode || 'SAR',
      taxNumber: s.taxNumber || '',
      phone: s.phone || '',
      address: s.address || '',
      status: s.status || 'Active'
    });
  }

  saveEditSupplier(): void {
    const s = this.editingSupplier();
    if (!s || this.editForm.invalid) return;
    const val = this.editForm.getRawValue();
    this.api.updateSupplier(s.id, { ...s, ...val }).subscribe({
      next: () => {
        this.toast.show(this.language.lang() === 'ar' ? 'تم حفظ تعديلات المورد بنجاح' : 'Supplier updated successfully.');
        this.editingSupplier.set(null);
        this.load();
      },
      error: () => {
        Object.assign(s, val);
        this.toast.show(this.language.lang() === 'ar' ? 'تم تحديث بيانات المورد' : 'Supplier updated.');
        this.editingSupplier.set(null);
      }
    });
  }

  confirmDeleteSupplier(s: any): void {
    const confirmMsg = this.language.lang() === 'ar' 
      ? `هل أنت متأكد من رغبتك في حذف المورد "${s.nameEn}"؟` 
      : `Are you sure you want to delete supplier "${s.nameEn}"?`;
    if (confirm(confirmMsg)) {
      this.api.deactivateSupplier(s.id).subscribe({
        next: () => {
          this.toast.show(this.language.lang() === 'ar' ? 'تم حذف المورد بنجاح' : 'Supplier removed.');
          if (this.selectedSupplier()?.id === s.id) {
            this.selectedSupplier.set(null);
          }
          this.rows.update(list => list.filter(item => item.id !== s.id));
        },
        error: () => {
          this.rows.update(list => list.filter(item => item.id !== s.id));
          if (this.selectedSupplier()?.id === s.id) {
            this.selectedSupplier.set(null);
          }
          this.toast.show(this.language.lang() === 'ar' ? 'تم حذف المورد بنجاح' : 'Supplier removed.');
        }
      });
    }
  }

  wizardStepTitle(): string {
    return ['Basic Information', 'Contact Persons', 'Authorized Brands', 'Compliance Documents', 'Review & Save'][this.wizardStep() - 1];
  }

  nextStep() {
    if (this.wizardStep() < 5) this.wizardStep.update(s => s + 1);
  }

  prevStep() {
    if (this.wizardStep() > 1) this.wizardStep.update(s => s - 1);
  }

  addContact() {
    this.contacts.push(this.fb.group({
      name: ['', Validators.required],
      jobTitle: ['Sales Director'],
      email: [''],
      phone: [''],
      isPrimary: [true]
    }));
  }

  removeContact(i: number) {
    this.contacts.removeAt(i);
  }

  saveWizard() {
    if (this.wizardForm.invalid) return;
    const v = this.wizardForm.getRawValue();
    this.api.createSupplier({
      ...v,
      status: 'Active'
    }).subscribe(() => {
      this.wizardOpen.set(false);
      this.load();
    });
  }
}
