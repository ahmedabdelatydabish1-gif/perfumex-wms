import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { MasterDataApi } from '../master-data.api';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-barcodes',
  standalone: true,
  imports: [TranslatePipe, ConfirmDialogComponent, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="master-data__header ui-s-002b9bf2">
        <div>
          <h1 class="page-title">{{ 'pg.barcodes.1' | t }}</h1>
          <p class="master-data__hint ui-s-3bcfb9c8">EAN-13, UPC, Code128, QR, and SSCC pallet tracking with ZPL thermal label designer.</p>
        </div>
        <div class="ui-s-9c68691e">
          <button mat-stroked-button (click)="openPrintHistory()">Print History</button>
          <button mat-flat-button color="primary" (click)="showRegisterModal.set(true)">Register Barcode</button>
        </div>
      </header>

      <!-- Quick Scan & Resolve Simulator -->
      <div class="ui-s-49200a2c">
        <div class="ui-s-52b016f1">Scan Simulator:</div>
        <mat-form-field class="ui-s-7cfa7597" appearance="outline">
          <mat-label>Scan barcode or enter EAN/UPC/SSCC</mat-label>
          <input matInput [value]="scanValue()" (input)="scanValue.set($any($event.target).value)" (keydown.enter)="resolveScan()" placeholder="e.g. 3348901428514">
        </mat-form-field>
        <button mat-flat-button color="primary" (click)="resolveScan()">Resolve</button>
      </div>

      @if(scanResult()){
        <div class="ui-s-b71c895a">
          <div class="ui-s-60cea5e5">Resolved Entity: {{scanResult().sku}} - {{scanResult().name}}</div>
          <div class="ui-s-136f13d6">Type: <strong>{{scanResult().entityType}}</strong> | Brand: {{scanResult().brand || 'N/A'}} | Size: {{scanResult().size || 'N/A'}} | Status: {{scanResult().status}}</div>
        </div>
      }

      <mat-tab-group>
        <!-- Tab 1: Barcode Registry -->
        <mat-tab label="Barcode Registry">
          <div class="ui-s-c92a50e3">
            <div class="ui-s-ddb2e40d">
              <mat-form-field class="ui-s-da5cd676" appearance="outline">
                <mat-label>Search barcodes</mat-label>
                <input matInput [value]="search()" (input)="search.set($any($event.target).value);load()" placeholder="Barcode value...">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Type</mat-label>
                <mat-select [value]="typeFilter()" (selectionChange)="typeFilter.set($event.value);load()">
                  <mat-option value="">All Types</mat-option>
                  <mat-option value="Item">Item</mat-option>
                  <mat-option value="Variant">Variant</mat-option>
                  <mat-option value="Carton">Carton</mat-option>
                  <mat-option value="Pallet">Pallet / SSCC</mat-option>
                  <mat-option value="Location">Location</mat-option>
                  <mat-option value="Batch">Batch</mat-option>
                  <mat-option value="Serial">Serial</mat-option>
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Status</mat-label>
                <mat-select [value]="statusFilter()" (selectionChange)="statusFilter.set($event.value);load()">
                  <mat-option value="">All Statuses</mat-option>
                  <mat-option value="Active">Active</mat-option>
                  <mat-option value="Inactive">Inactive</mat-option>
                </mat-select>
              </mat-form-field>
            </div>

            <div class="ui-s-b9b8d4ff">
              <table class="ui-s-9deb61ba">
                <thead>
                  <tr class="ui-s-279cd03c">
                    <th class="ui-s-176884ac">Barcode Value</th>
                    <th>Type</th>
                    <th>Linked Entity</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Created At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for(b of rows();track b.id){
                    <tr class="ui-s-c4ad1892">
                      <td class="ui-s-eb4dbe2b">{{b.value}}</td>
                      <td>{{b.type}}</td>
                      <td>{{b.linkedEntityType}} ({{b.linkedEntityId | slice:0:8}}...)</td>
                      <td><span class="ui-s-33afd5c6">{{b.source}}</span></td>
                      <td>
                        <span class="ui-s-cfcba830" [style.background]="b.status==='Active'?'#dcfce7':'#fee2e2'" [style.color]="b.status==='Active'?'#166534':'#991b1b'">
                          {{b.status}}
                        </span>
                      </td>
                      <td>{{b.createdAt | slice:0:10}}</td>
                      <td>
                        <button mat-button (click)="toggleStatus(b)">{{b.status==='Active'?'Deactivate':'Activate'}}</button>
                        <button mat-button color="primary" (click)="quickPrint(b)">Print</button>
                      </td>
                    </tr>
                  }@empty{
                    <tr><td class="ui-s-f74003bc" colspan="7">No barcodes registered.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- Tab 2: Barcode Label Designer (P5-10) -->
        <mat-tab label="Label Designer & Preview">
          <div class="ui-s-6fba5948">
            <div class="ui-s-152b38d7">
              <h3 class="ui-s-d3747de8">Label Configuration</h3>
              <mat-form-field class="ui-s-6d567387" appearance="outline">
                <mat-label>Template</mat-label>
                <mat-select [value]="designerTemplate()" (selectionChange)="designerTemplate.set($event.value)">
                  <mat-option value="Perfume-100x150">Perfume 100x150mm (ZPL)</mat-option>
                  <mat-option value="Cosmetics-50x25">Cosmetics Compact 50x25mm</mat-option>
                  <mat-option value="Pallet-SSCC">GS1 Pallet SSCC 100x200mm</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field class="ui-s-6d567387" appearance="outline">
                <mat-label>Include Fields</mat-label>
                <mat-select [value]="selectedFields()" (selectionChange)="selectedFields.set($event.value)" multiple>
                  <mat-option value="SKU">SKU Code</mat-option>
                  <mat-option value="Name">Product Name</mat-option>
                  <mat-option value="Brand">Brand Name</mat-option>
                  <mat-option value="Size">Size & Concentration</mat-option>
                  <mat-option value="Batch">Batch Number</mat-option>
                  <mat-option value="Expiry">Expiry Date</mat-option>
                  <mat-option value="Location">Bin Location</mat-option>
                  <mat-option value="Barcode">Linear 1D Barcode</mat-option>
                  <mat-option value="QR">2D QR Code</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field class="ui-s-6d567387" appearance="outline">
                <mat-label>Printer Format</mat-label>
                <mat-select [value]="labelFormat()" (selectionChange)="labelFormat.set($event.value)">
                  <mat-option value="ZPL">Zebra ZPL (Direct Thermal)</mat-option>
                  <mat-option value="PDF">Standard PDF Sheet</mat-option>
                </mat-select>
              </mat-form-field>

              <div class="ui-s-1d73260a">
                <button class="ui-s-da5cd676" mat-stroked-button (click)="refreshPreview()">Generate Preview</button>
                <button class="ui-s-da5cd676" mat-flat-button color="primary" (click)="printLabel()">Print Label</button>
              </div>
            </div>

            <!-- Preview Card -->
            <div class="ui-s-791fc17a">
              <div class="ui-s-03cff8e2">
                <div class="ui-s-f8e22a80">DIOR PARFUMS</div>
                <div class="ui-s-7f605320">Sauvage Eau de Parfum</div>
                <div class="ui-s-561e8018">SKU: DIOR-SAUV-100 | 100ml</div>
                <div class="ui-s-a1b5186e">Batch: B-2026-X01 | Exp: 2028-11</div>
                <div class="ui-s-c1e05aec">Loc: A-01-04-02</div>
                <div class="ui-s-a9d68a61">
                  ||||| |||| |||||| ||||||| |||||
                  <div class="ui-s-49386d99">3348901428514</div>
                </div>
                <div class="ui-s-ee663d66">Perfumex WMS Authenticity Verified</div>
              </div>
              <small class="ui-s-a6e47c2f">100mm &times; 150mm Thermal Label Preview</small>
            </div>
          </div>
        </mat-tab>
      </mat-tab-group>

      <!-- Register Modal -->
      @if(showRegisterModal()){
        <div class="ui-s-ac24e74a">
          <form class="ui-s-81c5bc8c" [formGroup]="registerForm" (ngSubmit)="saveRegister()">
            <h2>{{ 'pg.barcodes.2' | t }}</h2>
            <div class="ui-s-bbc0178b">
              <mat-form-field appearance="outline"><mat-label>Barcode Value *</mat-label><input matInput formControlName="value"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Barcode Type</mat-label><mat-select formControlName="type"><mat-option value="Item">Item</mat-option><mat-option value="Variant">Variant</mat-option><mat-option value="Carton">Carton</mat-option><mat-option value="Pallet">Pallet / SSCC</mat-option><mat-option value="Location">Location</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Linked Entity Type</mat-label><mat-select formControlName="linkedEntityType"><mat-option value="Item">Item</mat-option><mat-option value="Variant">Variant</mat-option><mat-option value="Location">Location</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Linked Entity ID</mat-label><input matInput formControlName="linkedEntityId" placeholder="Entity GUID"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Source</mat-label><mat-select formControlName="source"><mat-option value="Manufacturer">Manufacturer</mat-option><mat-option value="Supplier">Supplier</mat-option><mat-option value="Internal">Internal</mat-option></mat-select></mat-form-field>
            </div>
            <div class="ui-s-fd4168fe">
              <button mat-button type="button" (click)="showRegisterModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="registerForm.invalid">Register</button>
            </div>
          </form>
        </div>
      }
    </section>

    <app-confirm-dialog
      [open]="pendingDeactivate() !== null"
      [action]="'suspend'"
      (confirmed)="confirmDeactivate($event)"
      (cancelled)="pendingDeactivate.set(null)"
    />
  `
})
export class BarcodesComponent {
  readonly pendingDeactivate = signal<any | null>(null);
  private readonly toast = inject(ToastService);
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  rows = signal<any[]>([]);
  search = signal('');
  typeFilter = signal('');
  statusFilter = signal('');

  scanValue = signal('');
  scanResult = signal<any|null>(null);

  showRegisterModal = signal(false);

  // Designer state
  designerTemplate = signal('Perfume-100x150');
  selectedFields = signal<string[]>(['SKU', 'Name', 'Brand', 'Size', 'Batch', 'Expiry', 'Location', 'Barcode']);
  labelFormat = signal('ZPL');

  registerForm = this.fb.group({
    value: ['', Validators.required],
    type: ['Item', Validators.required],
    linkedEntityType: ['Item', Validators.required],
    linkedEntityId: ['', Validators.required],
    source: ['Internal', Validators.required]
  });

  constructor() {
    this.load();
  }

  load() {
    this.api.listBarcodes({
      search: this.search(),
      type: this.typeFilter(),
      status: this.statusFilter(),
      pageSize: 50
    }).subscribe(r => this.rows.set(r.items || []));
  }

  resolveScan() {
    const val = this.scanValue().trim();
    if (!val) return;
    this.api.resolveBarcode(val).subscribe({
      next: r => this.scanResult.set(r),
      error: () => this.toast.show(`Barcode '${val}' not found or invalid format.`)
    });
  }

  toggleStatus(b: any) {
    const nextStatus = b.status === 'Active' ? 'Inactive' : 'Active';
    if (nextStatus === 'Inactive') {
      this.pendingDeactivate.set(b);
      return;
    }
    this.api.toggleBarcodeStatus(b.id, nextStatus, undefined).subscribe(() => this.load());
  }

  confirmDeactivate(reason: string | null): void {
    const b = this.pendingDeactivate();
    this.pendingDeactivate.set(null);
    if (!b || !reason) return;
    this.api.toggleBarcodeStatus(b.id, 'Inactive', reason).subscribe(() => this.load());
  }

  saveRegister() {
    if (this.registerForm.invalid) return;
    this.api.registerBarcode(this.registerForm.getRawValue()).subscribe({
      next: () => {
        this.showRegisterModal.set(false);
        this.load();
      },
      error: err => this.toast.show(err.error?.error || 'Registration failed')
    });
  }

  quickPrint(b: any) {
    this.api.printBarcode({
      templateId: '00000000-0000-0000-0000-000000000001',
      entityType: b.linkedEntityType,
      entityId: b.linkedEntityId,
      copies: 1,
      barcodeValue: b.value
    }).subscribe(() => this.toast.show(`Print job dispatched for barcode ${b.value}`));
  }

  refreshPreview() {
    this.api.renderBarcodeLabel({
      sku: 'SKU-EXAMPLE-100',
      name: 'Example Eau de Parfum',
      brand: 'Example brand',
      size: '100ml',
      batch: 'B-2026-X01',
      barcodeValue: '3348901428514',
      format: this.labelFormat()
    }).subscribe(() => this.toast.show('Label preview refreshed.'));
  }

  printLabel() {
    const resolved = this.scanResult();
    const entityId = resolved?.entityId ?? resolved?.id;
    if (!entityId) {
      this.toast.show('Scan a barcode first so the label is linked to its entity.');
      return;
    }
    this.api.printBarcode({
      templateId: '00000000-0000-0000-0000-000000000001',
      entityType: resolved?.entityType ?? 'Item',
      entityId,
      copies: 1,
      barcodeValue: resolved?.value ?? this.scanValue().trim()
    }).subscribe(() => this.toast.show('Label sent to thermal printer.'));
  }

  openPrintHistory() {
    this.api.getBarcodePrintHistory().subscribe(history => {
      this.toast.show(`Print History contains ${history.length} recent print/reprint jobs.`);
    });
  }
}
