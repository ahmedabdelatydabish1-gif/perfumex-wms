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
                <td>
                  <button mat-flat-button class="btn-manage-supplier" type="button" (click)="openDetail(s)">
                    ⚙️ Manage
                  </button>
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
              <button mat-flat-button class="btn-modal-close-action" type="button" (click)="selectedSupplier.set(null)">
                {{ language.lang() === 'ar' ? 'إغلاق النافذة' : 'Close' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Wizard Modal (Step 1 Basic -> Step 2 Contacts -> Step 3 Brands -> Step 4 Documents -> Step 5 Review) -->
      @if(wizardOpen()){
        <div class="ui-s-ac24e74a">
          <form class="ui-s-acab3dff" [formGroup]="wizardForm" (ngSubmit)="saveWizard()">
            <div class="ui-s-c86173de">
              <div>
                <h2 class="ui-s-1386d503">{{ 'pg.suppliers.2' | t }}</h2>
                <small class="ui-s-d2abea56">Step {{wizardStep()}} of 5: {{wizardStepTitle()}}</small>
              </div>
              <button mat-button type="button" (click)="wizardOpen.set(false)">Cancel</button>
            </div>

            <!-- Step 1: Basic Information -->
            @if(wizardStep()===1){
              <div class="ui-s-e6a6765d">
                <mat-form-field appearance="outline"><mat-label>Code *</mat-label><input matInput formControlName="code"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Type</mat-label><mat-select formControlName="type"><mat-option value="Distributor">Authorized Distributor</mat-option><mat-option value="Manufacturer">Manufacturer</mat-option><mat-option value="Wholesaler">Wholesaler</mat-option><mat-option value="Importer">Importer</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Name EN *</mat-label><input matInput formControlName="nameEn"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Name AR</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Country</mat-label><mat-select formControlName="countryCode">@for(c of countries;track c.code){<mat-option [value]="c.code">{{c.name}}</mat-option>}</mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Currency</mat-label><mat-select formControlName="currencyCode"><mat-option value="SAR">SAR - Saudi Riyal</mat-option><mat-option value="AED">AED - UAE Dirham</mat-option><mat-option value="EUR">EUR - Euro</mat-option><mat-option value="USD">USD - US Dollar</mat-option><mat-option value="GBP">GBP - British Pound</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Tax / VAT Number</mat-label><input matInput formControlName="taxNumber"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Phone</mat-label><input matInput formControlName="phone"></mat-form-field>
                <mat-form-field class="ui-s-1b9b41ec" appearance="outline"><mat-label>Address</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>
              </div>
            }

            <!-- Step 2: Contacts -->
            @if(wizardStep()===2){
              <div class="ui-s-07d0fcfd">
                <p class="ui-s-1fb55093">Add primary sales, compliance, or logistics contacts for this supplier.</p>
                <div formArrayName="contacts">
                  @for(row of contacts.controls;track $index;let i=$index){
                    <div class="ui-s-8cb6a583" [formGroupName]="i">
                      <mat-form-field appearance="outline"><mat-label>Name *</mat-label><input matInput formControlName="name"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Job Title</mat-label><input matInput formControlName="jobTitle"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Email / Phone</mat-label><input matInput formControlName="email"></mat-form-field>
                      <button mat-button color="warn" type="button" (click)="removeContact(i)">Remove</button>
                    </div>
                  }
                </div>
                <button mat-stroked-button type="button" (click)="addContact()">Add contact</button>
              </div>
            }

            <!-- Step 3: Brands (Multi-select) -->
            @if(wizardStep()===3){
              <div class="ui-s-07d0fcfd">
                <p class="ui-s-1fb55093">Select the authorized brands this vendor supplies.</p>
                <mat-form-field class="ui-s-6d567387" appearance="outline">
                  <mat-label>Authorized Brands</mat-label>
                  <mat-select formControlName="brandIds" multiple>
                    <mat-option value="dior-id">Dior</mat-option>
                    <mat-option value="chanel-id">Chanel</mat-option>
                    <mat-option value="creed-id">Creed</mat-option>
                    <mat-option value="tomford-id">Tom Ford</mat-option>
                    <mat-option value="amouage-id">Amouage</mat-option>
                  </mat-select>
                </mat-form-field>
              </div>
            }

            <!-- Step 4: Documents -->
            @if(wizardStep()===4){
              <div class="ui-s-07d0fcfd">
                <p class="ui-s-1fb55093">Supplier documents must be submitted for review before orders can be approved.</p>
                <div class="ui-s-396866bd">
                  <div>Upload Commercial Registration or Tax Certificate (PDF/PNG)</div>
                  <small class="ui-s-d2abea56">Documents will enter 'Pending' status and require supervisor approval.</small>
                </div>
              </div>
            }

            <!-- Step 5: Review & Save -->
            @if(wizardStep()===5){
              <div class="ui-s-07d0fcfd">
                <h3>Review Supplier Summary</h3>
                <div class="ui-s-d1326f48">
                  <div><strong>Code:</strong> {{wizardForm.value.code}}</div>
                  <div><strong>Name:</strong> {{wizardForm.value.nameEn}} ({{wizardForm.value.nameAr}})</div>
                  <div><strong>Type:</strong> {{wizardForm.value.type}}</div>
                  <div><strong>Country / Currency:</strong> {{wizardForm.value.countryCode}} / {{wizardForm.value.currencyCode}}</div>
                  <div><strong>Tax Number:</strong> {{wizardForm.value.taxNumber || 'None'}}</div>
                  <div><strong>Contacts:</strong> {{contacts.length}} added</div>
                </div>
              </div>
            }

            <!-- Navigation buttons -->
            <div class="ui-s-80688ea8">
              <button mat-button type="button" (click)="prevStep()" [disabled]="wizardStep()===1">Back</button>
              @if(wizardStep()<5){
                <button mat-flat-button color="primary" type="button" (click)="nextStep()">Next step</button>
              }@else{
                <button mat-flat-button color="primary" type="submit" [disabled]="wizardForm.invalid">Save Supplier</button>
              }
            </div>
          </form>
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
  protected readonly supplierLogos = signal<Record<string, string>>({});
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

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

  startWizard() {
    this.wizardStep.set(1);
    this.contacts.clear();
    this.wizardForm.reset({
      code: 'SUPP-' + Math.floor(1000 + Math.random() * 9000),
      type: 'Distributor',
      countryCode: 'SA',
      currencyCode: 'SAR',
      brandIds: []
    });
    this.addContact();
    this.wizardOpen.set(true);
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
