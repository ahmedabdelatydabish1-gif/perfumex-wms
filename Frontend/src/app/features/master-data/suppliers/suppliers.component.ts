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

@Component({
  selector: 'app-suppliers',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header class="master-data__header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Suppliers & Vendors</h1>
          <p class="master-data__hint" style="margin:4px 0 0;color:#64748b">Fragrance houses, packaging vendors, compliance certificates and product catalogs.</p>
        </div>
        <div style="display:flex;gap:8px">
          <button mat-stroked-button (click)="loadExpiring()">Expiring documents ({{expiringCount()}})</button>
          <button mat-flat-button color="primary" (click)="startWizard()">New supplier wizard</button>
        </div>
      </header>

      <!-- Filters -->
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <mat-form-field appearance="outline" style="flex:1;min-width:240px">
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
      <div style="overflow:auto;border:1px solid #e2e8f0;border-radius:8px;background:white">
        <table class="master-data__table" style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;text-align:left;border-bottom:1px solid #e2e8f0">
              <th style="padding:12px">Code</th>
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
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-weight:600">{{s.code}}</td>
                <td>{{s.nameEn}}<br><small style="color:#64748b">{{s.nameAr}}</small></td>
                <td>{{s.type}}</td>
                <td>{{s.countryCode}}</td>
                <td>{{s.currencyCode}}</td>
                <td>{{s.contactsCount}} contact(s)</td>
                <td>{{s.documentsCount}} doc(s)</td>
                <td>
                  <span [style.background]="s.status==='Active'?'#dcfce7':'#fee2e2'" [style.color]="s.status==='Active'?'#166534':'#991b1b'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{s.status}}
                  </span>
                </td>
                <td>
                  <button mat-button color="primary" (click)="openDetail(s)">Manage</button>
                </td>
              </tr>
            }@empty{
              <tr><td colspan="9" style="padding:24px;text-align:center;color:#94a3b8">No suppliers found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Detail / Edit modal with Tabs (Documents, Catalog, Performance) -->
      @if(selectedSupplier()){
        <div style="position:fixed;inset:0;background:#0008;z-index:30;display:flex;justify-content:flex-end">
          <div style="background:white;width:840px;max-width:96vw;height:100%;overflow:auto;padding:24px;box-sizing:border-box">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:12px">
              <div>
                <h2 style="margin:0">{{selectedSupplier().nameEn}} ({{selectedSupplier().code}})</h2>
                <small style="color:#64748b">{{selectedSupplier().type}} · {{selectedSupplier().countryCode}} · {{selectedSupplier().currencyCode}}</small>
              </div>
              <button mat-button (click)="selectedSupplier.set(null)">Close</button>
            </div>

            <mat-tab-group style="margin-top:16px">
              <!-- Tab 1: Documents & Review -->
              <mat-tab label="Documents & Compliance">
                <div style="padding:16px 0">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <h3 style="margin:0">Compliance Documents</h3>
                    <button mat-stroked-button (click)="showUploadDoc.set(!showUploadDoc())">{{showUploadDoc()?'Cancel':'Upload document'}}</button>
                  </div>

                  @if(showUploadDoc()){
                    <div style="border:1px solid #cbd5e1;padding:16px;border-radius:8px;margin-bottom:16px;background:#f8fafc">
                      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                        <mat-form-field appearance="outline"><mat-label>Document type</mat-label><mat-select [value]="newDocType()" (selectionChange)="newDocType.set($event.value)"><mat-option value="CommercialRegister">Commercial Register</mat-option><mat-option value="TaxCertificate">Tax / VAT Certificate</mat-option><mat-option value="AuthenticityGuarantee">Authenticity Guarantee</mat-option><mat-option value="AgencyAgreement">Exclusive / Agency Agreement</mat-option><mat-option value="QualityCertificate">ISO / Quality Certificate</mat-option></mat-select></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Document number</mat-label><input matInput [value]="newDocNumber()" (input)="newDocNumber.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Issue date</mat-label><input matInput type="date" [value]="newDocIssue()" (input)="newDocIssue.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field appearance="outline"><mat-label>Expiry date</mat-label><input matInput type="date" [value]="newDocExpiry()" (input)="newDocExpiry.set($any($event.target).value)"></mat-form-field>
                        <mat-form-field appearance="outline" style="grid-column:1/-1"><mat-label>Attachment URL / File</mat-label><input matInput [value]="newDocUrl()" (input)="newDocUrl.set($any($event.target).value)" placeholder="https://..."></mat-form-field>
                      </div>
                      <div style="display:flex;justify-content:flex-end"><button mat-flat-button color="primary" (click)="submitDoc()">Submit for review</button></div>
                    </div>
                  }

                  <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0">
                    <thead><tr style="background:#f1f5f9"><th>Type</th><th>Number</th><th>Expiry date</th><th>Version</th><th>Status</th><th>Review Actions</th></tr></thead>
                    <tbody>
                      @for(d of documents();track d.id){
                        <tr style="border-top:1px solid #e2e8f0;padding:8px">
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
                      }@empty{<tr><td colspan="6" style="padding:12px;text-align:center">No documents uploaded.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>

              <!-- Tab 2: Product Catalog -->
              <mat-tab label="Product Catalog">
                <div style="padding:16px 0">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <h3 style="margin:0">Supplier Items & Reference Prices</h3>
                    <button mat-stroked-button (click)="showAddItem.set(!showAddItem())">{{showAddItem()?'Cancel':'Add Item'}}</button>
                  </div>

                  @if(showAddItem()){
                    <div style="border:1px solid #cbd5e1;padding:16px;border-radius:8px;margin-bottom:16px;background:#f8fafc;display:grid;grid-template-columns:1fr 1fr;gap:12px">
                      <mat-form-field appearance="outline"><mat-label>Item ID (Search)</mat-label><input matInput [value]="catItemId()" (input)="catItemId.set($any($event.target).value)" placeholder="Item GUID"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Supplier Item Code</mat-label><input matInput [value]="catCode()" (input)="catCode.set($any($event.target).value)"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>Reference Price ({{selectedSupplier().currencyCode}})</mat-label><input matInput type="number" [value]="catPrice()" (input)="catPrice.set(+$any($event.target).value)"></mat-form-field>
                      <mat-form-field appearance="outline"><mat-label>MOQ</mat-label><input matInput type="number" [value]="catMoq()" (input)="catMoq.set(+$any($event.target).value)"></mat-form-field>
                      <div style="grid-column:1/-1;display:flex;justify-content:flex-end"><button mat-flat-button color="primary" (click)="saveCatalogItem()">Save to catalog</button></div>
                    </div>
                  }

                  <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0">
                    <thead><tr style="background:#f1f5f9"><th>Item SKU</th><th>Supplier Code</th><th>Price Reference</th><th>MOQ</th><th>Lead Time</th><th>Status</th></tr></thead>
                    <tbody>
                      @for(item of catalogItems();track item.id){
                        <tr style="border-top:1px solid #e2e8f0"><td>{{item.itemSku}} - {{item.itemName}}</td><td>{{item.supplierItemCode}}</td><td>{{item.priceReference}} {{item.currencyCode}}</td><td>{{item.moq}}</td><td>{{item.leadTimeDays}} days</td><td>{{item.status}}</td></tr>
                      }@empty{<tr><td colspan="6" style="padding:12px;text-align:center">No catalog items linked yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>

              <!-- Tab 3: Performance -->
              <mat-tab label="Performance">
                <div style="padding:16px 0">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <h3 style="margin:0">Supplier Scorecard</h3>
                    <button mat-stroked-button color="primary" (click)="recalculatePerf()">Recalculate metrics</button>
                  </div>

                  <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:16px;margin-bottom:20px">
                    <div style="padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px">
                      <div style="font-size:12px;color:#166534;font-weight:600">ON-TIME DELIVERY</div>
                      <div style="font-size:28px;font-weight:700;color:#15803d;margin-top:4px">96.5%</div>
                      <small style="color:#166534">Target: &ge; 95%</small>
                    </div>
                    <div style="padding:16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px">
                      <div style="font-size:12px;color:var(--color-muted);font-weight:600">QC PASS RATE</div>
                      <div style="font-size:28px;font-weight:700;color:var(--color-accent);margin-top:4px">98.2%</div>
                      <small style="color:var(--color-muted)">Cosmetics & Fragrance standards</small>
                    </div>
                    <div style="padding:16px;background:#faf5ff;border:1px solid #e9d5ff;border-radius:8px">
                      <div style="font-size:12px;color:#6b21a8;font-weight:600">RECEIVING ACCURACY</div>
                      <div style="font-size:28px;font-weight:700;color:#7e22ce;margin-top:4px">99.1%</div>
                      <small style="color:#6b21a8">Discrepancy-free lots</small>
                    </div>
                  </div>

                  <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0">
                    <thead><tr style="background:#f1f5f9"><th>Period</th><th>Orders</th><th>On-time %</th><th>QC Pass %</th><th>Receiving Accuracy %</th></tr></thead>
                    <tbody>
                      @for(p of performanceRecords();track p.id){
                        <tr style="border-top:1px solid #e2e8f0"><td>{{p.periodYear}}-{{p.periodMonth | number:'2.0'}}</td><td>{{p.totalOrders}}</td><td>{{p.onTimeDeliveryRate}}%</td><td>{{p.qcPassRate}}%</td><td>{{p.receivingAccuracyRate}}%</td></tr>
                      }@empty{<tr><td colspan="5" style="padding:12px;text-align:center">No performance periods logged.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </mat-tab>
            </mat-tab-group>
          </div>
        </div>
      }

      <!-- Wizard Modal (Step 1 Basic -> Step 2 Contacts -> Step 3 Brands -> Step 4 Documents -> Step 5 Review) -->
      @if(wizardOpen()){
        <div style="position:fixed;inset:0;background:#0008;z-index:40;display:grid;place-items:center">
          <form [formGroup]="wizardForm" (ngSubmit)="saveWizard()" style="background:white;padding:24px;border-radius:12px;width:760px;max-width:95vw;max-height:92vh;overflow:auto">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:12px">
              <div>
                <h2 style="margin:0">New Supplier Wizard</h2>
                <small style="color:#64748b">Step {{wizardStep()}} of 5: {{wizardStepTitle()}}</small>
              </div>
              <button mat-button type="button" (click)="wizardOpen.set(false)">Cancel</button>
            </div>

            <!-- Step 1: Basic Information -->
            @if(wizardStep()===1){
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:20px 0">
                <mat-form-field appearance="outline"><mat-label>Code *</mat-label><input matInput formControlName="code"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Type</mat-label><mat-select formControlName="type"><mat-option value="Distributor">Authorized Distributor</mat-option><mat-option value="Manufacturer">Manufacturer</mat-option><mat-option value="Wholesaler">Wholesaler</mat-option><mat-option value="Importer">Importer</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Name EN *</mat-label><input matInput formControlName="nameEn"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Name AR</mat-label><input matInput formControlName="nameAr" dir="rtl"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Country</mat-label><mat-select formControlName="countryCode">@for(c of countries;track c.code){<mat-option [value]="c.code">{{c.name}}</mat-option>}</mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Currency</mat-label><mat-select formControlName="currencyCode"><mat-option value="SAR">SAR - Saudi Riyal</mat-option><mat-option value="AED">AED - UAE Dirham</mat-option><mat-option value="EUR">EUR - Euro</mat-option><mat-option value="USD">USD - US Dollar</mat-option><mat-option value="GBP">GBP - British Pound</mat-option></mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Tax / VAT Number</mat-label><input matInput formControlName="taxNumber"></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Phone</mat-label><input matInput formControlName="phone"></mat-form-field>
                <mat-form-field appearance="outline" style="grid-column:1/-1"><mat-label>Address</mat-label><textarea matInput formControlName="address" rows="2"></textarea></mat-form-field>
              </div>
            }

            <!-- Step 2: Contacts -->
            @if(wizardStep()===2){
              <div style="padding:20px 0">
                <p style="color:#64748b;margin-top:0">Add primary sales, compliance, or logistics contacts for this supplier.</p>
                <div formArrayName="contacts">
                  @for(row of contacts.controls;track $index;let i=$index){
                    <div [formGroupName]="i" style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:8px;align-items:center;margin-bottom:8px;border:1px solid #f1f5f9;padding:8px;border-radius:6px">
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
              <div style="padding:20px 0">
                <p style="color:#64748b;margin-top:0">Select the authorized brands this vendor supplies.</p>
                <mat-form-field appearance="outline" style="width:100%">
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
              <div style="padding:20px 0">
                <p style="color:#64748b;margin-top:0">Supplier documents must be submitted for review before orders can be approved.</p>
                <div style="border:1px dashed #cbd5e1;padding:24px;text-align:center;border-radius:8px;background:#f8fafc">
                  <div>Upload Commercial Registration or Tax Certificate (PDF/PNG)</div>
                  <small style="color:#64748b">Documents will enter 'Pending' status and require supervisor approval.</small>
                </div>
              </div>
            }

            <!-- Step 5: Review & Save -->
            @if(wizardStep()===5){
              <div style="padding:20px 0">
                <h3>Review Supplier Summary</h3>
                <div style="background:#f8fafc;padding:16px;border-radius:8px;border:1px solid #e2e8f0;line-height:1.8">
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
            <div style="display:flex;justify-content:space-between;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:16px">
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
  `
})
export class SuppliersComponent {
  private readonly toast = inject(ToastService);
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
    let reason = '';
    if (action === 'Reject') {
      reason = prompt('Enter rejection reason:') || 'Document not verified';
    }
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
