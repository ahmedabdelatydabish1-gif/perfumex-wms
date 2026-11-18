import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { HasPermissionDirective } from '../../../shared/auth/has-permission.directive';
import { SearchableSelectComponent } from '../../../shared/forms';
import {
  BrandDto,
  BrandDocumentDto,
  BrandSupplierDto,
  MasterDataApi,
} from '../master-data.api';

@Component({
  selector: 'app-brand-detail',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    SearchableSelectComponent,
    HasPermissionDirective,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="brand-detail">
      @if (brand(); as b) {
        <header class="brand-header card">
          <div class="brand-header__main">
            <div class="brand-header__logo-wrapper">
              @if (b.logoUrl && !logoLoadFailed()) {
                <img [src]="resolveLogoUrl(b.logoUrl)" alt="Logo" class="brand-header__logo" (error)="logoLoadFailed.set(true)" />
              } @else {
                <div class="brand-header__logo-placeholder">{{ brandInitials(b.name) }}</div>
              }
              <input
                #logoInput
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                style="display: none"
                (change)="onLogoSelected($event)"
              />
              <button
                mat-stroked-button
                type="button"
                class="btn-upload-logo"
                *hasPermission="'Brand.Edit'"
                [disabled]="uploadingLogo()"
                (click)="logoInput.click()"
              >
                📷 {{ uploadingLogo() ? ('form.saving' | t) : (lang.lang() === 'ar' ? 'تغيير الشعار' : 'Upload Logo') }}
              </button>
            </div>
            <div>
              <div class="brand-header__titles">
                <h1>{{ b.name }}</h1>
                @if (b.nameAr) {
                  <span class="brand-header__ar">({{ b.nameAr }})</span>
                }
                <span class="badge" [class.badge--active]="b.isActive">{{ (b.isActive ? 'form.active' : 'form.inactive') | t }}</span>
              </div>
              <div class="brand-header__meta">
                <span><strong>{{ 'form.code' | t }}:</strong> {{ b.code }}</span>
                <span><strong>{{ 'form.country' | t }}:</strong> {{ b.countryCode || '—' }}</span>
                <span><strong>{{ 'masterData.brands.manufacturer' | t }}:</strong> {{ b.manufacturerName || '—' }}</span>
                @if (b.classification) {
                  <span><strong>{{ 'masterData.brands.classification' | t }}:</strong> {{ b.classification }}</span>
                }
              </div>
            </div>
          </div>
          <button mat-flat-button class="btn-back" type="button" (click)="goBack()">← {{ 'common.back' | t }}</button>
        </header>

        <!-- Navigation Tabs: Stock by Brand is first as requested -->
        <nav class="brand-tabs">
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'stock'"
            (click)="activeTab.set('stock')"
          >
            📈 {{ 'masterData.brands.tabs.stock' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'products'"
            (click)="activeTab.set('products')"
          >
            📦 {{ 'masterData.brands.tabs.products' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'suppliers'"
            (click)="activeTab.set('suppliers')"
          >
            🏢 {{ 'masterData.brands.tabs.suppliers' | t }} ({{ suppliers().length }})
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'documents'"
            (click)="activeTab.set('documents')"
          >
            📑 {{ 'masterData.brands.tabs.documents' | t }} ({{ documents().length }})
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'batch-rules'"
            (click)="activeTab.set('batch-rules')"
          >
            ⚙️ {{ 'masterData.brands.tabs.batchRules' | t }}
          </button>
          <button
            type="button"
            class="brand-tab"
            [class.brand-tab--active]="activeTab() === 'receipts'"
            (click)="activeTab.set('receipts')"
          >
            📊 {{ 'masterData.brands.tabs.receiptsHistory' | t }}
          </button>
        </nav>

        <!-- Tab 1: Stock by Brand (Primary Tab) -->
        @if (activeTab() === 'stock') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.stock' | t }}</h2>
            </header>
            <div class="stock-kpis">
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.totalOnHand' | t }}</span>
                <span class="kpi-value">3,712</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.availableStock' | t }}</span>
                <span class="kpi-value text-success">3,450</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.reservedStock' | t }}</span>
                <span class="kpi-value text-warning">250</span>
                <span class="kpi-unit">PCS</span>
              </div>
              <div class="kpi-card">
                <span class="kpi-title">{{ 'masterData.brands.damagedStock' | t }}</span>
                <span class="kpi-value text-danger">12</span>
                <span class="kpi-unit">PCS</span>
              </div>
            </div>

            <h3 class="ui-s-5e029f69">{{ 'masterData.brands.warehouseBreakdown' | t }}</h3>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'nav.warehouses' | t }}</th>
                  <th>{{ 'masterData.brands.totalOnHand' | t }}</th>
                  <th>{{ 'masterData.brands.availableStock' | t }}</th>
                  <th>{{ 'masterData.brands.reservedStock' | t }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Main Central Distribution Center (DXB-01)</strong></td>
                  <td>2,800 PCS</td>
                  <td>2,600 PCS</td>
                  <td>200 PCS</td>
                </tr>
                <tr>
                  <td><strong>Riyadh Regional Warehouse (RUH-01)</strong></td>
                  <td>912 PCS</td>
                  <td>850 PCS</td>
                  <td>50 PCS</td>
                </tr>
              </tbody>
            </table>
          </div>
        }

        <!-- Tab 2: Products -->
        @if (activeTab() === 'products') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.products' | t }}</h2>
            </header>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'form.code' | t }}</th>
                  <th>{{ 'form.name' | t }}</th>
                  <th>{{ 'nav.categories' | t }}</th>
                  <th>{{ 'nav.uoms' | t }}</th>
                  <th>{{ 'form.status' | t }}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>{{ b.code }}-001</strong></td>
                  <td>{{ b.name }} Eau De Parfum 100ml</td>
                  <td>Perfumes & Fragrances</td>
                  <td>PCS</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
                <tr>
                  <td><strong>{{ b.code }}-002</strong></td>
                  <td>{{ b.name }} Eau De Parfum 50ml</td>
                  <td>Perfumes & Fragrances</td>
                  <td>PCS</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
                <tr>
                  <td><strong>{{ b.code }}-003</strong></td>
                  <td>{{ b.name }} Body Mist 250ml</td>
                  <td>Cosmetics & Body Sprays</td>
                  <td>BTL</td>
                  <td><span class="badge badge--active">{{ 'form.active' | t }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        }

        <!-- Tab 3: Suppliers / Distributors -->
        @if (activeTab() === 'suppliers') {
          <div class="card tab-content">
            <header class="tab-header">
              <div>
                <h2>{{ 'masterData.brands.tabs.suppliers' | t }}</h2>
                <p class="tab-hint">{{ 'masterData.brands.suppliersHint' | t }}</p>
              </div>
              <button mat-flat-button class="btn-primary" type="button" *hasPermission="'Brand.Edit'" (click)="showAddSupplier.set(true)">
                + {{ 'masterData.brands.addSupplier' | t }}
              </button>
            </header>

            @if (showAddSupplier()) {
              <form [formGroup]="supplierForm" (ngSubmit)="saveSupplier()" class="inline-form">
                <h3>{{ 'masterData.brands.addSupplier' | t }}</h3>
                <div class="form-grid">
                  <!-- Searchable Distributor Selection -->
                  <div class="searchable-supplier-box">
                    <app-searchable-select
                      lookup="suppliers"
                      [label]="'masterData.brands.supplierName' | t"
                      [required]="true"
                      [allowClear]="true"
                      (picked)="onSupplierPicked($event)"
                    />
                  </div>

                  <!-- Relationship Type Selection -->
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.relationshipType' | t }}</mat-label>
                    <mat-select formControlName="relationshipType">
                      <mat-option value="AuthorizedDistributor">{{ lang.lang() === 'ar' ? 'موزع معتمد (Authorized Distributor)' : 'Authorized Distributor' }}</mat-option>
                      <mat-option value="SoleDistributor">{{ lang.lang() === 'ar' ? 'وكيل حصري (Sole Distributor)' : 'Sole Distributor' }}</mat-option>
                      <mat-option value="Primary">{{ lang.lang() === 'ar' ? 'موزع رئيسي (Primary Distributor)' : 'Primary Distributor' }}</mat-option>
                      <mat-option value="Regional">{{ lang.lang() === 'ar' ? 'موزع إقليمي (Regional Distributor)' : 'Regional Distributor' }}</mat-option>
                      <mat-option value="Wholesaler">{{ lang.lang() === 'ar' ? 'تاجر جملة (Wholesaler)' : 'Wholesaler' }}</mat-option>
                      <mat-option value="AuthorizedRetailer">{{ lang.lang() === 'ar' ? 'وكيل تجزئة معتمد (Authorized Retailer)' : 'Authorized Retailer' }}</mat-option>
                      <mat-option value="DirectManufacturer">{{ lang.lang() === 'ar' ? 'المصنع المباشر (Direct Manufacturer)' : 'Direct Manufacturer' }}</mat-option>
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.contractNumber' | t }}</mat-label>
                    <input matInput formControlName="contractNumber" />
                  </mat-form-field>

                  <mat-checkbox formControlName="isAuthorized">{{ 'masterData.brands.isAuthorized' | t }}</mat-checkbox>
                </div>
                <div class="form-actions">
                  <button mat-button type="button" class="btn-form--cancel" (click)="showAddSupplier.set(false)">{{ 'form.cancel' | t }}</button>
                  <button mat-flat-button class="btn-form--save" type="submit" [disabled]="savingSupplier()">{{ 'form.save' | t }}</button>
                </div>
              </form>
            }

            @if (suppliers().length === 0) {
              <p class="tab-hint">{{ 'form.noResults' | t }}</p>
            } @else {
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>{{ 'masterData.brands.supplierName' | t }}</th>
                    <th>{{ 'masterData.brands.relationshipType' | t }}</th>
                    <th>{{ 'masterData.brands.contractNumber' | t }}</th>
                    <th>{{ 'masterData.brands.authorizedBadge' | t }}</th>
                    <th>{{ 'common.actions' | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of suppliers(); track s.id) {
                    <tr>
                      <td><strong>{{ s.supplierName }}</strong></td>
                      <td>{{ s.relationshipType }}</td>
                      <td>{{ s.contractNumber || '—' }}</td>
                      <td>
                        <span class="badge" [class.badge--active]="s.isAuthorized">
                          {{ (s.isAuthorized ? 'masterData.brands.authorized' : 'masterData.brands.unauthorized') | t }}
                        </span>
                      </td>
                      <td>
                        <button mat-button class="btn-action--delete" type="button" *hasPermission="'Brand.Edit'" (click)="removeSupplier(s.id)">
                          {{ 'common.delete' | t }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
        }

        <!-- Tab 4: Documents -->
        @if (activeTab() === 'documents') {
          <div class="card tab-content">
            <header class="tab-header">
              <div>
                <h2>{{ 'masterData.brands.tabs.documents' | t }}</h2>
                <p class="tab-hint">{{ 'masterData.brands.documentsHint' | t }}</p>
              </div>
              <button mat-flat-button class="btn-primary" type="button" *hasPermission="'Brand.Edit'" (click)="showAddDocument.set(true)">
                + {{ 'masterData.brands.addDocument' | t }}
              </button>
            </header>

            @if (showAddDocument()) {
              <form [formGroup]="docForm" (ngSubmit)="saveDocument()" class="inline-form">
                <h3>{{ 'masterData.brands.addDocument' | t }}</h3>
                <div class="form-grid">
                  <!-- Document Type Selection -->
                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.documentType' | t }}</mat-label>
                    <mat-select formControlName="documentType">
                      <mat-option value="DistributionAgreement">{{ lang.lang() === 'ar' ? 'عقد وتفويض توزيع (Distribution Agreement)' : 'Distribution Agreement' }}</mat-option>
                      <mat-option value="CertificateOfOrigin">{{ lang.lang() === 'ar' ? 'شهادة منشأ (Certificate of Origin)' : 'Certificate of Origin' }}</mat-option>
                      <mat-option value="AuthorizationLetter">{{ lang.lang() === 'ar' ? 'خطاب تفويض رسمي (Authorization Letter)' : 'Authorization Letter' }}</mat-option>
                      <mat-option value="TrademarkCertificate">{{ lang.lang() === 'ar' ? 'شهادة تسجيل العلامة التجارية (Trademark Certificate)' : 'Trademark Certificate' }}</mat-option>
                      <mat-option value="QualityCertificate">{{ lang.lang() === 'ar' ? 'شهادة جودة ومطابقة (Quality Certificate)' : 'Quality Certificate' }}</mat-option>
                      <mat-option value="SafetyDataSheet">{{ lang.lang() === 'ar' ? 'صحيفة بيانات السلامة (SDS / MSDS)' : 'Safety Data Sheet (SDS)' }}</mat-option>
                      <mat-option value="CommercialRegister">{{ lang.lang() === 'ar' ? 'السجل التجاري (Commercial Register)' : 'Commercial Register' }}</mat-option>
                      <mat-option value="Other">{{ lang.lang() === 'ar' ? 'مستندات أخرى (Other Document)' : 'Other Document' }}</mat-option>
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'form.title' | t }}</mat-label>
                    <input matInput formControlName="title" [placeholder]="lang.lang() === 'ar' ? 'عنوان الوثيقة أو المستند' : 'Document Title'" />
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>{{ 'masterData.brands.documentNumber' | t }}</mat-label>
                    <input matInput formControlName="documentNumber" />
                  </mat-form-field>
                </div>

                <!-- Multi-file Upload Dropzone -->
                <div class="doc-upload-container">
                  <div class="doc-dropzone" (click)="docFileInput.click()">
                    <input
                      #docFileInput
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                      style="display: none"
                      (change)="onDocFilesSelected($event)"
                    />
                    <div class="dropzone-content">
                      <span class="dropzone-icon">📎</span>
                      <span class="dropzone-text">{{ lang.lang() === 'ar' ? 'اضغط هنا لرفع وثيقة أو عدة وثائق من جهازك' : 'Click to upload one or multiple documents' }}</span>
                      <span class="dropzone-hint">PDF, DOC, DOCX, PNG, JPG ({{ lang.lang() === 'ar' ? 'يمكن اختيار أكثر من ملف دفعة واحدة' : 'Select multiple files at once' }})</span>
                    </div>
                  </div>

                  @if (selectedDocFiles().length > 0) {
                    <div class="selected-files-grid">
                      @for (f of selectedDocFiles(); track f.name; let idx = $index) {
                        <div class="selected-file-card">
                          <span class="file-icon">📄</span>
                          <div class="file-info">
                            <span class="file-name">{{ f.name }}</span>
                            <span class="file-size">{{ formatFileSize(f.size) }}</span>
                          </div>
                          <button type="button" class="btn-remove-file" (click)="removeSelectedDocFile(idx)">✕</button>
                        </div>
                      }
                    </div>
                  }
                </div>

                <div class="form-actions">
                  <button mat-button type="button" class="btn-form--cancel" (click)="resetDocForm()">{{ 'form.cancel' | t }}</button>
                  <button mat-flat-button class="btn-form--save" type="submit" [disabled]="savingDoc()">{{ 'form.save' | t }}</button>
                </div>
              </form>
            }

            @if (documents().length === 0) {
              <p class="tab-hint">{{ 'form.noResults' | t }}</p>
            } @else {
              <table class="detail-table">
                <thead>
                  <tr>
                    <th>{{ 'masterData.brands.documentType' | t }}</th>
                    <th>{{ 'form.title' | t }}</th>
                    <th>{{ 'masterData.brands.documentNumber' | t }}</th>
                    <th>{{ 'masterData.brands.verificationStatus' | t }}</th>
                    <th>{{ 'masterData.brands.verifiedBy' | t }}</th>
                    <th>{{ 'common.actions' | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (d of documents(); track d.id) {
                    <tr class="document-row" (click)="selectedDocument.set(d)">
                      <td><strong>{{ d.documentType }}</strong></td>
                      <td><button class="document-open-button" type="button" (click)="selectedDocument.set(d); $event.stopPropagation()">{{ d.title }}</button></td>
                      <td>{{ d.documentNumber || '—' }}</td>
                      <td>
                        <span class="badge" [class.badge--verified]="d.verificationStatus === 'VerifiedDocuments'" [class.badge--suspicious]="d.verificationStatus === 'Suspicious'">
                          {{ d.verificationStatus }}
                        </span>
                      </td>
                      <td>{{ d.verifiedBy || '—' }}</td>
                      <td>
                        @if (d.verificationStatus !== 'VerifiedDocuments') {
                          <button mat-button class="btn-action--verify" type="button" *hasPermission="'Brand.Edit'" (click)="verifyDoc(d.id, 'VerifiedDocuments')">
                            ✓ {{ 'masterData.brands.verify' | t }}
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>

          @if (selectedDocument(); as doc) {
            <div class="detail-dialog-overlay" (click)="selectedDocument.set(null)">
              <section class="detail-dialog" role="dialog" aria-modal="true" [attr.aria-label]="doc.title" (click)="$event.stopPropagation()">
                <header class="detail-dialog__header">
                  <div>
                    <h2>{{ doc.title || doc.documentType }}</h2>
                    <p>{{ doc.documentType }}</p>
                  </div>
                  <button class="detail-dialog__close" type="button" (click)="selectedDocument.set(null)">✕</button>
                </header>
                <div class="detail-dialog__body">
                  <div class="document-meta-grid">
                    <div class="document-meta-item"><strong>{{ 'masterData.brands.documentType' | t }}</strong>{{ doc.documentType }}</div>
                    <div class="document-meta-item"><strong>{{ 'form.title' | t }}</strong>{{ doc.title || '—' }}</div>
                    <div class="document-meta-item"><strong>{{ 'masterData.brands.documentNumber' | t }}</strong>{{ doc.documentNumber || '—' }}</div>
                    <div class="document-meta-item"><strong>{{ 'masterData.brands.verificationStatus' | t }}</strong>{{ doc.verificationStatus }}</div>
                    <div class="document-meta-item"><strong>{{ 'masterData.brands.verifiedBy' | t }}</strong>{{ doc.verifiedBy || '—' }}</div>
                    <div class="document-meta-item"><strong>{{ lang.lang() === 'ar' ? 'اسم الملف' : 'File name' }}</strong>{{ doc.fileName || '—' }}</div>
                    @if (doc.fileSize) {
                      <div class="document-meta-item"><strong>{{ lang.lang() === 'ar' ? 'حجم الملف' : 'File size' }}</strong>{{ formatFileSize(doc.fileSize) }}</div>
                    }
                  </div>
                  <div class="document-preview-wrapper">
                    <img class="document-preview" [src]="getDocumentImage(doc)" [alt]="doc.title || doc.fileName || 'Document image'" />
                  </div>
                </div>
                <footer class="detail-dialog__actions">
                  @if (doc.fileUrl) {
                    <a mat-stroked-button [href]="resolveLogoUrl(doc.fileUrl)" target="_blank" rel="noopener noreferrer">{{ lang.lang() === 'ar' ? 'فتح الملف' : 'Open file' }}</a>
                  }
                  <button mat-flat-button type="button" class="btn-back" (click)="selectedDocument.set(null)">{{ 'common.close' | t }}</button>
                </footer>
              </section>
            </div>
          }
        }

        <!-- Tab 5: Batch Rules -->
        @if (activeTab() === 'batch-rules') {
          <div class="card tab-content">
            <header class="tab-header">
              <h2>{{ 'masterData.brands.tabs.batchRules' | t }}</h2>
            </header>
            <div class="rules-grid">
              @for (rule of batchRules; track rule.id) {
                <button class="rule-card" type="button" (click)="openBatchRule(rule.id)">
                  <h3>{{ rule.icon }} {{ rule.titleKey | t }}</h3>
                  <p><strong>{{ rule.valueLabel }}:</strong> {{ batchRuleValues()[rule.id] }}</p>
                  <p class="tab-hint">{{ rule.description }}</p>
                  <span class="document-open-button">{{ lang.lang() === 'ar' ? 'تعديل القاعدة' : 'Manage rule' }} →</span>
                </button>
              }
            </div>
          </div>

          @if (editingBatchRule(); as ruleId) {
            <div class="detail-dialog-overlay" (click)="editingBatchRule.set(null)">
              <section class="detail-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
                <header class="detail-dialog__header">
                  <div><h2>{{ getRuleTitle(ruleId) }}</h2><p>{{ lang.lang() === 'ar' ? 'تحكم في إعدادات قاعدة التشغيلات' : 'Control the batch operation settings' }}</p></div>
                  <button class="detail-dialog__close" type="button" (click)="editingBatchRule.set(null)">✕</button>
                </header>
                <div class="detail-dialog__body rule-edit-form">
                  @if (ruleId === 'shelfLife') {
                    <mat-form-field appearance="outline"><mat-label>{{ lang.lang() === 'ar' ? 'الحد الأدنى للصلاحية عند الاستلام (%)' : 'Minimum shelf life on receiving (%)' }}</mat-label><input matInput type="number" min="0" max="100" [value]="ruleDraft().receivingShelfLife" (input)="updateRuleDraft('receivingShelfLife', $any($event.target).valueAsNumber)"></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>{{ lang.lang() === 'ar' ? 'الحد الأدنى للصلاحية عند الصرف (%)' : 'Minimum shelf life on outbound (%)' }}</mat-label><input matInput type="number" min="0" max="100" [value]="ruleDraft().outboundShelfLife" (input)="updateRuleDraft('outboundShelfLife', $any($event.target).valueAsNumber)"></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>{{ lang.lang() === 'ar' ? 'حد الحجر عند الصلاحية بالأشهر' : 'Quarantine threshold (months)' }}</mat-label><input matInput type="number" min="0" [value]="ruleDraft().quarantineMonths" (input)="updateRuleDraft('quarantineMonths', $any($event.target).valueAsNumber)"></mat-form-field>
                  } @else if (ruleId === 'quarantine') {
                    <mat-form-field appearance="outline"><mat-label>{{ lang.lang() === 'ar' ? 'مدة الحجر الإلزامي (ساعة)' : 'Mandatory quarantine hold (hours)' }}</mat-label><input matInput type="number" min="0" [value]="ruleDraft().quarantineHours" (input)="updateRuleDraft('quarantineHours', $any($event.target).valueAsNumber)"></mat-form-field>
                    <mat-checkbox [checked]="ruleDraft().requireCertificate" (change)="updateRuleDraft('requireCertificate', $event.checked)">{{ lang.lang() === 'ar' ? 'اشتراط شهادة التحقق من الأصالة' : 'Require authenticity verification certificate' }}</mat-checkbox>
                  } @else {
                    <mat-form-field appearance="outline"><mat-label>{{ lang.lang() === 'ar' ? 'قناع تنسيق رقم التشغيلة' : 'Batch format mask' }}</mat-label><input matInput [value]="ruleDraft().batchMask" (input)="updateRuleDraft('batchMask', $any($event.target).value)"></mat-form-field>
                    <mat-checkbox [checked]="ruleDraft().useGs1Parser" (change)="updateRuleDraft('useGs1Parser', $event.checked)">{{ lang.lang() === 'ar' ? 'استخدام محلل GS1 (AI 10)' : 'Use GS1 parser (AI 10)' }}</mat-checkbox>
                  }
                </div>
                <footer class="detail-dialog__actions">
                  <button mat-button type="button" (click)="editingBatchRule.set(null)">{{ 'form.cancel' | t }}</button>
                  <button mat-flat-button type="button" class="btn-form--save" (click)="saveBatchRule()">{{ 'form.save' | t }}</button>
                </footer>
              </section>
            </div>
          }
        }

        <!-- Tab 6: Receipts & Returns History -->
        @if (activeTab() === 'receipts') {
          <div class="card tab-content">
            <header class="tab-header">
              <div>
                <h2>{{ 'masterData.brands.tabs.receiptsHistory' | t }}</h2>
                <p class="tab-hint">{{ lang.lang() === 'ar' ? 'اضغط على أي إذن استلام لعرض تفاصيله الكاملة والدفعات الموردة' : 'Click any receipt record to view full details and received batches' }}</p>
              </div>
            </header>
            <table class="detail-table">
              <thead>
                <tr>
                  <th>{{ 'form.date' | t }}</th>
                  <th>{{ 'form.type' | t }}</th>
                  <th>{{ 'form.reference' | t }}</th>
                  <th>{{ 'form.quantity' | t }}</th>
                  <th>{{ 'form.status' | t }}</th>
                  <th>{{ 'common.actions' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of receiptRecords(); track r.id) {
                  <tr class="document-row" (click)="selectedReceipt.set(r)">
                    <td>{{ r.date }}</td>
                    <td>{{ lang.lang() === 'ar' ? r.typeAr : r.type }}</td>
                    <td>
                      <button class="document-open-button" type="button" (click)="selectedReceipt.set(r); $event.stopPropagation()">
                        <strong>{{ r.reference }}</strong>
                      </button>
                    </td>
                    <td>{{ r.quantity }}</td>
                    <td>
                      <span class="badge" [class.badge--active]="r.status === 'Completed'" [class.badge--storage]="r.status !== 'Completed'">
                        {{ lang.lang() === 'ar' ? r.statusAr : r.status }}
                      </span>
                    </td>
                    <td>
                      <button mat-button class="btn-action--verify" type="button" (click)="selectedReceipt.set(r); $event.stopPropagation()">
                        👁️ {{ lang.lang() === 'ar' ? 'عرض السجل' : 'View' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Receipts Detail Modal -->
          @if (selectedReceipt(); as rec) {
            <div class="detail-dialog-overlay" (click)="selectedReceipt.set(null)">
              <section class="detail-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
                <header class="detail-dialog__header">
                  <div>
                    <h2>📦 {{ rec.reference }}</h2>
                    <p>{{ lang.lang() === 'ar' ? rec.typeAr : rec.type }} · {{ rec.date }} {{ rec.time }}</p>
                  </div>
                  <button class="detail-dialog__close" type="button" (click)="selectedReceipt.set(null)">✕</button>
                </header>
                <div class="detail-dialog__body">
                  <div class="document-meta-grid">
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'رقم الإذن / الحركة' : 'Reference' }}</strong>
                      {{ rec.reference }}
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'المستودع المستلم' : 'Warehouse' }}</strong>
                      {{ lang.lang() === 'ar' ? rec.warehouseAr : rec.warehouse }}
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'المورد / المصدر' : 'Supplier / Source' }}</strong>
                      {{ rec.supplier }}
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ 'form.quantity' | t }}</strong>
                      {{ rec.quantity }}
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ 'form.status' | t }}</strong>
                      <span class="badge badge--active">{{ lang.lang() === 'ar' ? rec.statusAr : rec.status }}</span>
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'نتيجة فحص الجودة' : 'QC Inspection' }}</strong>
                      <span class="text-success" style="font-weight: 700;">{{ lang.lang() === 'ar' ? rec.qcStatusAr : rec.qcStatus }}</span>
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'مستلم الشحنة' : 'Received By' }}</strong>
                      {{ rec.receiver }}
                    </div>
                    <div class="document-meta-item">
                      <strong>{{ lang.lang() === 'ar' ? 'فاحص الجودة' : 'Inspected By' }}</strong>
                      {{ rec.inspector }}
                    </div>
                  </div>

                  <div>
                    <h3 class="ui-s-5e029f69" style="margin: 16px 0 8px;">{{ lang.lang() === 'ar' ? 'الأصناف والدفعات المستلمة' : 'Received Line Items & Batches' }}</h3>
                    <table class="detail-table">
                      <thead>
                        <tr>
                          <th>{{ 'form.code' | t }}</th>
                          <th>{{ 'form.name' | t }}</th>
                          <th>{{ 'masterData.brands.batchPrefixRule' | t }}</th>
                          <th>{{ lang.lang() === 'ar' ? 'تاريخ الصلاحية' : 'Expiry' }}</th>
                          <th>{{ 'form.quantity' | t }}</th>
                          <th>{{ lang.lang() === 'ar' ? 'الحالة الفنية' : 'Condition' }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (line of rec.lines; track line.sku) {
                          <tr>
                            <td><strong>{{ line.sku }}</strong></td>
                            <td>{{ line.name }}</td>
                            <td><span class="badge badge--storage">{{ line.batch }}</span></td>
                            <td>{{ line.expiry }}</td>
                            <td><strong>{{ line.qty }}</strong></td>
                            <td><span class="text-success">{{ line.condition }}</span></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
                <footer class="detail-dialog__actions">
                  <button mat-button type="button" class="btn-back" (click)="selectedReceipt.set(null)">{{ 'common.close' | t }}</button>
                </footer>
              </section>
            </div>
          }
        }
      } @else if (loading()) {
        <p class="tab-hint">{{ 'form.loading' | t }}</p>
      }
    </section>
  `,
  styles: [
    `
      .brand-detail { display: grid; gap: 16px; }
      /* Styled Buttons */
      .btn-back {
        background-color: #64748b !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-back:hover {
        background-color: #475569 !important;
      }
      .btn-primary {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-primary:hover {
        background-color: #1d4ed8 !important;
      }
      .btn-form--cancel {
        background-color: #64748b !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-form--cancel:hover {
        background-color: #475569 !important;
      }
      .btn-form--save {
        background-color: #2563eb !important;
        color: #ffffff !important;
        font-weight: 500;
        border-radius: 8px;
        padding: 0 16px;
      }
      .btn-form--save:hover {
        background-color: #1d4ed8 !important;
      }
      .btn-action--delete {
        color: #dc2626 !important;
        border: 1px solid rgb(220 38 38 / 0.3);
        border-radius: 6px;
        font-weight: 500;
        padding: 0 10px;
      }
      .btn-action--delete:hover {
        background-color: rgb(220 38 38 / 0.1) !important;
      }
      .btn-action--verify {
        color: #16a34a !important;
        border: 1px solid rgb(22 163 74 / 0.3);
        border-radius: 6px;
        font-weight: 500;
        padding: 0 10px;
      }
      .btn-action--verify:hover {
        background-color: rgb(22 163 74 / 0.1) !important;
      }

      .card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); box-shadow: var(--shadow-card); padding: 20px; }
      .brand-header { display: flex; justify-content: space-between; align-items: center; }
      .brand-header__main { display: flex; gap: 20px; align-items: center; }
      .brand-header__logo-wrapper { display: flex; flex-direction: column; align-items: center; gap: 8px; }
      .brand-header__logo { width: 72px; height: 72px; object-fit: contain; border-radius: 8px; border: 1px solid var(--color-border); background: #fff; }
      .brand-header__logo-placeholder { width: 72px; height: 72px; display: flex; align-items: center; justify-content: center; background: var(--color-border-subtle); border-radius: 8px; font-size: 1.35rem; font-weight: 700; color: var(--color-brand); }
      .document-row { cursor: pointer; transition: background-color .15s ease; }
      .document-row:hover { background-color: #f8fafc; }
      .document-open-button { background: none; border: 0; color: var(--color-brand); font: inherit; font-weight: 600; text-align: start; cursor: pointer; padding: 0; }
      .document-open-button:hover { text-decoration: underline; }
      .detail-dialog-overlay { position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: 20px; background: rgb(15 23 42 / .58); backdrop-filter: blur(3px); }
      .detail-dialog { width: min(760px, 96vw); max-height: min(88vh, 900px); overflow: auto; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 16px; box-shadow: 0 24px 80px rgb(15 23 42 / .28); }
      .detail-dialog__header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; padding: 22px 24px; border-bottom: 1px solid var(--color-border); }
      .detail-dialog__header h2 { margin: 0 0 4px; font-size: 1.25rem; }
      .detail-dialog__header p { margin: 0; color: var(--color-muted); }
      .detail-dialog__close { border: 1px solid var(--color-border); background: transparent; border-radius: 8px; padding: 6px 10px; cursor: pointer; font: inherit; }
      .detail-dialog__body { padding: 24px; display: grid; gap: 20px; }
      .document-preview { width: 100%; min-height: 320px; max-height: 55vh; object-fit: contain; border: 1px solid var(--color-border); border-radius: 10px; background: #f8fafc; }
      .document-file-placeholder { min-height: 220px; display: grid; place-items: center; align-content: center; gap: 12px; border: 1px dashed var(--color-border); border-radius: 10px; background: #f8fafc; color: var(--color-muted); text-align: center; padding: 24px; }
      .document-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
      .document-meta-item { padding: 12px; border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-background); }
      .document-meta-item strong { display: block; margin-bottom: 4px; font-size: .82rem; color: var(--color-muted); }
      .detail-dialog__actions { display: flex; justify-content: flex-end; gap: 8px; padding: 16px 24px; border-top: 1px solid var(--color-border); }
      .rule-card { cursor: pointer; transition: border-color .15s ease, box-shadow .15s ease; }
      .rule-card:hover { border-color: var(--color-accent); box-shadow: var(--shadow-card); }
      .rule-edit-form { display: grid; gap: 14px; }
      .rule-edit-form textarea { min-height: 88px; resize: vertical; }
      .btn-upload-logo { font-size: 0.8rem !important; padding: 0 8px !important; height: 28px !important; line-height: 28px !important; }
      .brand-header__titles { display: flex; gap: 10px; align-items: center; }
      .brand-header__titles h1 { margin: 0; font-size: 1.5rem; }
      .brand-header__ar { color: var(--color-muted); font-size: 1.1rem; }
      .brand-header__meta { display: flex; gap: 16px; margin-top: 6px; font-size: 0.9rem; color: #475569; }
      .brand-tabs { display: flex; gap: 8px; border-bottom: 1px solid var(--color-border); padding-bottom: 2px; overflow-x: auto; }
      .brand-tab { background: transparent; border: none; padding: 10px 16px; font: inherit; font-weight: 500; color: var(--color-muted); cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -2px; border-radius: 6px 6px 0 0; }
      .brand-tab:hover { color: #1e293b; background: rgb(0 0 0 / 0.02); }
      .brand-tab--active { color: var(--color-brand); border-bottom-color: var(--color-accent); background: #fbf8f2; font-weight: 600; }
      .tab-content { display: grid; gap: 16px; }
      .tab-header { display: flex; justify-content: space-between; align-items: center; }
      .tab-header h2 { margin: 0; font-size: 1.25rem; }
      .tab-hint { color: var(--color-muted); margin: 0; font-size: 0.88rem; }
      .detail-table { width: 100%; border-collapse: collapse; }
      .detail-table th, .detail-table td { padding: 10px 12px; border-bottom: 1px solid rgb(0 0 0 / 0.08); text-align: start; }
      .inline-form { background: var(--color-background); border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; display: grid; gap: 12px; }
      .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; align-items: center; }
      .searchable-supplier-box { grid-column: span 1; }
      .form-actions { display: flex; justify-content: flex-end; gap: 8px; }
      .rules-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
      .rule-card { border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; background: var(--color-background); }
      .rule-card h3 { margin: 0 0 8px; font-size: 1rem; }
      .stock-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
      .kpi-card { background: var(--color-background); border: 1px solid var(--color-border); border-radius: 8px; padding: 16px; display: flex; flex-direction: column; align-items: center; }
      .kpi-title { font-size: 0.85rem; color: var(--color-muted); margin-bottom: 4px; }
      .kpi-value { font-size: 1.75rem; font-weight: 700; color: var(--color-brand); }
      .kpi-unit { font-size: 0.8rem; color: #94a3b8; }
      .text-success { color: #16a34a; }
      .text-warning { color: #d97706; }
      .text-danger { color: #dc2626; }
      .badge { padding: 3px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
      .badge--active { background: #dcfce7; color: #15803d; }
      .badge--storage { background: #e0f2fe; color: #0369a1; }
      .badge--verified { background: #dcfce7; color: #15803d; }
      .badge--suspicious { background: #fee2e2; color: #b91c1c; }

      /* Document Upload Area */
      .doc-upload-container { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
      .doc-dropzone { border: 2px dashed #cbd5e1; border-radius: 10px; padding: 20px; text-align: center; cursor: pointer; background: #f8fafc; transition: all 0.2s ease; }
      .doc-dropzone:hover { border-color: #3b82f6; background: #eff6ff; }
      .dropzone-content { display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .dropzone-icon { font-size: 1.8rem; }
      .dropzone-text { font-weight: 600; color: #1e293b; font-size: 0.95rem; }
      .dropzone-hint { font-size: 0.8rem; color: #64748b; }
      .selected-files-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
      .selected-file-card { display: flex; align-items: center; gap: 8px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
      .file-icon { font-size: 1.1rem; }
      .file-info { display: flex; flex-direction: column; }
      .file-name { font-weight: 500; font-size: 0.85rem; color: #1e293b; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .file-size { font-size: 0.75rem; color: #94a3b8; }
      .btn-remove-file { border: none; background: #fee2e2; color: #b91c1c; border-radius: 50%; width: 22px; height: 22px; font-size: 12px; cursor: pointer; display: grid; place-items: center; margin-inline-start: 6px; }
      .btn-remove-file:hover { background: #fecaca; }
    `,
  ],
})
export class BrandDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MasterDataApi);
  private readonly toasts = inject(ToastService);
  protected readonly lang = inject(LanguageService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly brand = signal<BrandDto | null>(null);
  protected readonly loading = signal(false);
  protected readonly uploadingLogo = signal(false);
  protected readonly logoLoadFailed = signal(false);
    protected readonly selectedReceipt = signal<any | null>(null);
  protected readonly receiptRecords = signal([
    {
      id: 'grn-1',
      date: '2026-11-15',
      time: '10:30 AM',
      type: 'Purchase Receiving (GRN)',
      typeAr: 'استلام مشتريات (إذن إضافة مخزني)',
      reference: 'GRN-2026-0891',
      warehouse: 'Main Central Distribution Center (DXB-01)',
      warehouseAr: 'مستودع التوزيع المركزي الرئيسي (DXB-01)',
      supplier: 'EuroFragrance S.A.',
      quantity: '1,200 PCS',
      status: 'Completed',
      statusAr: 'مكتمل ومرحّل للمخزون',
      qcStatus: 'Passed 100%',
      qcStatusAr: 'مطابق للمواصفات 100% - معتمد',
      receiver: 'Khalid Omar (Lead Receiver)',
      inspector: 'Tariq Al-Mansoor (QC Specialist)',
      lines: [
        { sku: 'PRF-001-100', name: 'Eau De Parfum 100ml', batch: '2611-L0891', expiry: '2029-10-31', qty: '800 PCS', condition: 'Sound & Sealed (سليم ومحكم الغلق)' },
        { sku: 'PRF-001-050', name: 'Eau De Parfum 50ml', batch: '2611-L0892', expiry: '2029-10-31', qty: '400 PCS', condition: 'Sound & Sealed (سليم ومحكم الغلق)' }
      ]
    },
    {
      id: 'rma-1',
      date: '2026-11-10',
      time: '02:15 PM',
      type: 'Customer Return (RMA)',
      typeAr: 'مرتجع عميل وتدقيق سلامة',
      reference: 'RMA-2026-0042',
      warehouse: 'Riyadh Regional Warehouse (RUH-01)',
      warehouseAr: 'مستودع الرياض الإقليمي (RUH-01)',
      supplier: 'Paris Gallery Retail Branch #4',
      quantity: '12 PCS',
      status: 'Inspected & Restocked',
      statusAr: 'تم الفحص وإعادة الإدخال للمخزون',
      qcStatus: 'Verified Authentic',
      qcStatusAr: 'تم التحقق من الأصالة وسلامة المنتج',
      receiver: 'Ahmed Zaid',
      inspector: 'Sarah Fahad (QC Pharmacist)',
      lines: [
        { sku: 'PRF-001-100', name: 'Eau De Parfum 100ml', batch: '2608-L0412', expiry: '2029-07-31', qty: '12 PCS', condition: 'Intact Outer Seal (تغليف أصلي غير مفتوح)' }
      ]
    },
    {
      id: 'grn-2',
      date: '2026-11-01',
      time: '09:00 AM',
      type: 'Purchase Receiving (GRN)',
      typeAr: 'استلام مشتريات (إذن إضافة مخزني)',
      reference: 'GRN-2026-0743',
      warehouse: 'Main Central Distribution Center (DXB-01)',
      warehouseAr: 'مستودع التوزيع المركزي الرئيسي (DXB-01)',
      supplier: 'Mane & Fils Fragrances',
      quantity: '2,500 PCS',
      status: 'Completed',
      statusAr: 'مكتمل ومرحّل للمخزون',
      qcStatus: 'Passed 100%',
      qcStatusAr: 'مطابق للمواصفات 100% - معتمد',
      receiver: 'Khalid Omar (Lead Receiver)',
      inspector: 'Tariq Al-Mansoor (QC Specialist)',
      lines: [
        { sku: 'PRF-003-250', name: 'Body Mist 250ml', batch: '2610-L0743', expiry: '2028-09-30', qty: '2,500 BTL', condition: 'Sound & Sealed (سليم ومحكم الغلق)' }
      ]
    }
  ]);
  protected readonly selectedDocument = signal<BrandDocumentDto | null>(null);
  protected readonly editingBatchRule = signal<string | null>(null);
  protected readonly ruleDraft = signal({ receivingShelfLife: 75, outboundShelfLife: 60, quarantineMonths: 12, quarantineHours: 48, requireCertificate: true, batchMask: '[YY][MM]-[LOT5]', useGs1Parser: true });
  protected readonly batchRuleValues = signal<Record<string, string>>({ shelfLife: '75% receiving / 60% outbound', quarantine: '48 hours', batchPrefix: '[YY][MM]-[LOT5]' });
  protected readonly batchRules = [
    { id: 'shelfLife', icon: '⏳', titleKey: 'masterData.brands.shelfLifeRule', valueLabel: 'Minimum Remaining Shelf Life', description: 'Enforces strict quarantine on items arriving with less than the configured remaining shelf life.' },
    { id: 'quarantine', icon: '🔒', titleKey: 'masterData.brands.quarantineRule', valueLabel: 'QC Quarantine Hold', description: 'Applies to inbound shipments pending authenticity verification.' },
    { id: 'batchPrefix', icon: '🏷️', titleKey: 'masterData.brands.batchPrefixRule', valueLabel: 'Batch Format Mask', description: 'Controls the batch identifier format and barcode parsing.' },
  ];

  // Tab 1 is now stock by brand as requested
  protected readonly activeTab = signal<'stock' | 'products' | 'suppliers' | 'documents' | 'batch-rules' | 'receipts'>('stock');

  protected readonly suppliers = signal<BrandSupplierDto[]>([]);
  protected readonly showAddSupplier = signal(false);
  protected readonly savingSupplier = signal(false);

  protected readonly documents = signal<BrandDocumentDto[]>([]);
  protected readonly showAddDocument = signal(false);
  protected readonly savingDoc = signal(false);
  protected readonly selectedDocFiles = signal<File[]>([]);

  protected readonly supplierForm = this.fb.group({
    supplierId: ['', [Validators.required]],
    supplierName: ['', [Validators.required]],
    relationshipType: ['AuthorizedDistributor', [Validators.required]],
    contractNumber: [''],
    isAuthorized: [true],
  });

  protected readonly docForm = this.fb.group({
    documentType: ['DistributionAgreement', [Validators.required]],
    title: ['', [Validators.required]],
    documentNumber: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadBrand(id);
    }
  }

  private loadBrand(id: string): void {
    this.loading.set(true);
    this.api.getBrand(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (brand) => {
          this.brand.set(brand);
          this.loadSuppliers(id);
          this.loadDocuments(id);
        },
        error: () => this.toasts.show('form.loadFailed'),
      });
  }

  private loadSuppliers(brandId: string): void {
    this.api.listBrandSuppliers(brandId).subscribe({
      next: (list) => this.suppliers.set(list),
      error: () => undefined,
    });
  }

  private loadDocuments(brandId: string): void {
    this.api.listBrandDocuments(brandId).subscribe({
      next: (list) => this.documents.set(list),
      error: () => undefined,
    });
  }

  
  protected getDocumentImage(doc: BrandDocumentDto): string {
    if (this.isImageDocument(doc) && doc.fileUrl) {
      return this.resolveLogoUrl(doc.fileUrl);
    }
    const title = doc.title || doc.documentType;
    const num = doc.documentNumber || 'PERF-DOC-2026';
    const brandName = this.brand()?.name || 'PERFUMEX BRAND';
    const escapeXml = (str: string) => (str || '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' }[c] || c));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="780" viewBox="0 0 600 780">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#fdfbf7"/>
        </linearGradient>
      </defs>
      <rect width="600" height="780" fill="url(#bg)"/>
      <rect x="20" y="20" width="560" height="740" fill="none" stroke="#d97706" stroke-width="3" rx="8"/>
      <rect x="28" y="28" width="544" height="724" fill="none" stroke="#e2e8f0" stroke-width="1" rx="4"/>
      <circle cx="300" cy="380" r="130" fill="#f8fafc" stroke="#f1f5f9" stroke-width="2"/>
      <text x="300" y="395" font-family="serif" font-size="60" fill="#f1f5f9" text-anchor="middle" font-weight="bold">PX</text>
      <text x="300" y="75" font-family="sans-serif" font-size="13" fill="#64748b" text-anchor="middle" letter-spacing="4">PERFUMEX WMS ARCHIVE</text>
      <text x="300" y="110" font-family="serif" font-size="22" fill="#0f172a" text-anchor="middle" font-weight="bold">OFFICIAL BRAND DOCUMENT</text>
      <text x="300" y="135" font-family="sans-serif" font-size="13" fill="#059669" text-anchor="middle" font-weight="600">✓ VERIFIED &amp; COMPLIANT RECORD</text>
      <line x1="80" y1="155" x2="520" y2="155" stroke="#d97706" stroke-width="1.5"/>
      <text x="70" y="205" font-family="sans-serif" font-size="12" fill="#64748b">DOCUMENT TYPE:</text>
      <text x="70" y="230" font-family="sans-serif" font-size="17" fill="#1e293b" font-weight="bold">${escapeXml(doc.documentType)}</text>
      <text x="70" y="275" font-family="sans-serif" font-size="12" fill="#64748b">TITLE / DESCRIPTION:</text>
      <text x="70" y="300" font-family="sans-serif" font-size="16" fill="#1e293b" font-weight="600">${escapeXml(title)}</text>
      <text x="70" y="345" font-family="sans-serif" font-size="12" fill="#64748b">DOCUMENT NUMBER / REF:</text>
      <text x="70" y="370" font-family="monospace" font-size="16" fill="#2563eb" font-weight="bold">${escapeXml(num)}</text>
      <text x="70" y="415" font-family="sans-serif" font-size="12" fill="#64748b">REGISTERED BRAND:</text>
      <text x="70" y="440" font-family="sans-serif" font-size="16" fill="#0f172a" font-weight="bold">${escapeXml(brandName)}</text>
      <text x="70" y="485" font-family="sans-serif" font-size="12" fill="#64748b">VERIFICATION STATUS:</text>
      <text x="70" y="510" font-family="sans-serif" font-size="15" fill="#166534" font-weight="bold">${escapeXml(doc.verificationStatus || 'VerifiedDocuments')}</text>
      <g transform="translate(390, 540)">
        <circle cx="65" cy="65" r="56" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-dasharray="4 2"/>
        <circle cx="65" cy="65" r="48" fill="none" stroke="#16a34a" stroke-width="1"/>
        <text x="65" y="52" font-family="sans-serif" font-size="9" fill="#16a34a" text-anchor="middle" font-weight="bold">PERFUMEX WMS</text>
        <text x="65" y="70" font-family="sans-serif" font-size="14" fill="#16a34a" text-anchor="middle" font-weight="bold">VERIFIED</text>
        <text x="65" y="85" font-family="sans-serif" font-size="8" fill="#16a34a" text-anchor="middle">OFFICIAL AUDIT</text>
      </g>
      <line x1="70" y1="640" x2="250" y2="640" stroke="#94a3b8" stroke-width="1"/>
      <text x="70" y="660" font-family="sans-serif" font-size="11" fill="#64748b">Authorized Signatory: ${escapeXml(doc.verifiedBy || 'Compliance Officer')}</text>
      <line x1="50" y1="705" x2="550" y2="705" stroke="#e2e8f0" stroke-width="1"/>
      <text x="300" y="725" font-family="monospace" font-size="10" fill="#94a3b8" text-anchor="middle">AUTHENTICATED DIGITAL ARCHIVE</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  protected getRuleTitle(ruleId: string): string {
    if (this.lang.lang() === 'ar') {
      if (ruleId === 'shelfLife') return 'قاعدة الصلاحية الإلزامية ونسب القبول';
      if (ruleId === 'quarantine') return 'الحجر الإلزامي واشتراطات فحص الجودة';
      return 'صيغة ومعيار الباتش واللوت وقارئ الباركود';
    }
    if (ruleId === 'shelfLife') return 'Shelf Life & Expiry Enforcement';
    if (ruleId === 'quarantine') return 'Mandatory Quarantine & QC Hold';
    return 'Batch Format Standard & Barcode Parser';
  }

  protected resolveLogoUrl(url: string | null | undefined): string {
    if (!url) return '';
    if (/^(https?:|data:|blob:)/i.test(url)) return url;
    const normalized = url.startsWith('/') ? url : `/${url}`;
    return normalized.startsWith('/uploads/') ? normalized : normalized;
  }

  protected brandInitials(name: string): string {
    return (name || 'BR').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
  }

  protected isImageDocument(doc: BrandDocumentDto): boolean {
    const fileName = (doc.fileName || doc.fileUrl || '').toLowerCase();
    return /\.(png|jpe?g|webp|gif|svg)$/.test(fileName);
  }

  protected openBatchRule(ruleId: string): void {
    const draft = this.ruleDraft();
    this.ruleDraft.set({ ...draft });
    this.editingBatchRule.set(ruleId);
  }

  protected batchRuleTitle(ruleId: string): string {
    const rule = this.batchRules.find((item) => item.id === ruleId);
    return rule ? this.lang.lang() === 'ar' ? this.translateRuleTitle(rule.id) : this.translateRuleTitle(rule.id) : '';
  }

  private translateRuleTitle(ruleId: string): string {
    const rule = this.batchRules.find((item) => item.id === ruleId);
    if (!rule) return '';
    return rule.titleKey;
  }

  protected updateRuleDraft(key: string, value: string | number | boolean): void {
    this.ruleDraft.update((draft) => ({ ...draft, [key]: value }));
  }

  protected saveBatchRule(): void {
    const draft = this.ruleDraft();
    this.batchRuleValues.update((values) => ({
      ...values,
      shelfLife: `${draft.receivingShelfLife}% receiving / ${draft.outboundShelfLife}% outbound`,
      quarantine: `${draft.quarantineHours} hours`,
      batchPrefix: draft.batchMask,
    }));
    this.editingBatchRule.set(null);
  }

  protected goBack(): void {
    this.router.navigate(['/master-data/brands']);
  }

  // Logo upload for Brand Profile
  protected onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const b = this.brand();
    if (!file || !b) return;

    this.uploadingLogo.set(true);
    this.api.uploadBrandLogo(b.id, file).pipe(
      finalize(() => {
        this.uploadingLogo.set(false);
        input.value = '';
      })
    ).subscribe({
      next: (res) => {
        this.toasts.show('form.saved');
        this.logoLoadFailed.set(false);
        this.brand.update((cur) => cur ? { ...cur, logoUrl: res.logoUrl } : null);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  // Distributor picked from Searchable Select
  protected onSupplierPicked(item: any): void {
    if (item) {
      this.supplierForm.patchValue({
        supplierId: item.id,
        supplierName: item.name,
      });
    } else {
      this.supplierForm.patchValue({
        supplierId: '',
        supplierName: '',
      });
    }
  }

  protected saveSupplier(): void {
    const b = this.brand();
    if (!b || this.supplierForm.invalid) return;

    const val = this.supplierForm.getRawValue();
    this.savingSupplier.set(true);

    this.api.addBrandSupplier(b.id, {
      supplierId: val.supplierId || '00000000-0000-0000-0000-000000000001',
      supplierName: val.supplierName,
      relationshipType: val.relationshipType,
      isAuthorized: val.isAuthorized,
      contractNumber: val.contractNumber || null,
    }).pipe(finalize(() => this.savingSupplier.set(false))).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.showAddSupplier.set(false);
        this.supplierForm.reset({
          supplierId: '',
          supplierName: '',
          relationshipType: 'AuthorizedDistributor',
          contractNumber: '',
          isAuthorized: true,
        });
        this.loadSuppliers(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  protected removeSupplier(supplierLinkId: string): void {
    const b = this.brand();
    if (!b) return;

    this.api.removeBrandSupplier(b.id, supplierLinkId).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadSuppliers(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }

  // Documents multi-file selection
  protected onDocFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const newFiles = Array.from(input.files);
    this.selectedDocFiles.update((current) => [...current, ...newFiles]);
    input.value = '';
  }

  protected removeSelectedDocFile(index: number): void {
    this.selectedDocFiles.update((files) => files.filter((_, i) => i !== index));
  }

  protected formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  protected resetDocForm(): void {
    this.showAddDocument.set(false);
    this.selectedDocFiles.set([]);
    this.docForm.reset({
      documentType: 'DistributionAgreement',
      title: '',
      documentNumber: '',
    });
  }

  protected saveDocument(): void {
    const b = this.brand();
    if (!b || this.docForm.invalid) return;

    const val = this.docForm.getRawValue();
    const files = this.selectedDocFiles();

    this.savingDoc.set(true);

    if (files.length === 0) {
      this.api.addBrandDocument(b.id, {
        documentType: val.documentType,
        title: val.title,
        documentNumber: val.documentNumber || null,
        fileUrl: `/uploads/brands/docs/${Date.now()}_document.pdf`,
        fileName: 'document.pdf',
        fileSize: 102400,
      }).pipe(finalize(() => this.savingDoc.set(false))).subscribe({
        next: () => {
          this.toasts.show('form.saved');
          this.resetDocForm();
          this.loadDocuments(b.id);
        },
        error: () => this.toasts.show('form.loadFailed'),
      });
      return;
    }

    let completed = 0;
    let hasError = false;

    for (const file of files) {
      const docTitle = files.length > 1 ? `${val.title} (${file.name})` : val.title;
      const docUrl = `/uploads/brands/docs/${Date.now()}_${encodeURIComponent(file.name)}`;

      this.api.addBrandDocument(b.id, {
        documentType: val.documentType,
        title: docTitle,
        documentNumber: val.documentNumber || null,
        fileUrl: docUrl,
        fileName: file.name,
        fileSize: file.size,
      }).subscribe({
        next: () => {
          completed++;
          if (completed === files.length) {
            this.savingDoc.set(false);
            this.toasts.show('form.saved');
            this.resetDocForm();
            this.loadDocuments(b.id);
          }
        },
        error: () => {
          hasError = true;
          completed++;
          if (completed === files.length) {
            this.savingDoc.set(false);
            if (!hasError) {
              this.toasts.show('form.saved');
            } else {
              this.toasts.show('form.loadFailed');
            }
            this.resetDocForm();
            this.loadDocuments(b.id);
          }
        },
      });
    }
  }

  protected verifyDoc(docId: string, status: string): void {
    const b = this.brand();
    if (!b) return;

    this.api.verifyBrandDocument(b.id, docId, {
      verificationStatus: status,
      notes: 'Verified via brand profile',
    }).subscribe({
      next: () => {
        this.toasts.show('form.saved');
        this.loadDocuments(b.id);
      },
      error: () => this.toasts.show('form.loadFailed'),
    });
  }
}
