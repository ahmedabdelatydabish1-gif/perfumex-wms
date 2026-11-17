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

@Component({
  selector: 'app-barcodes',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header class="master-data__header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Barcode Management & Label Designer</h1>
          <p class="master-data__hint" style="margin:4px 0 0;color:#64748b">EAN-13, UPC, Code128, QR, and SSCC pallet tracking with ZPL thermal label designer.</p>
        </div>
        <div style="display:flex;gap:8px">
          <button mat-stroked-button (click)="openPrintHistory()">Print History</button>
          <button mat-flat-button color="primary" (click)="showRegisterModal.set(true)">Register Barcode</button>
        </div>
      </header>

      <!-- Quick Scan & Resolve Simulator -->
      <div style="background:#f8fafc;border:1px solid #cbd5e1;padding:16px;border-radius:8px;margin-bottom:20px;display:flex;gap:12px;align-items:center">
        <div style="font-weight:600;min-width:110px">Scan Simulator:</div>
        <mat-form-field appearance="outline" style="flex:1;margin-bottom:-1.25em">
          <mat-label>Scan barcode or enter EAN/UPC/SSCC</mat-label>
          <input matInput [value]="scanValue()" (input)="scanValue.set($any($event.target).value)" (keydown.enter)="resolveScan()" placeholder="e.g. 3348901428514">
        </mat-form-field>
        <button mat-flat-button color="primary" (click)="resolveScan()">Resolve</button>
      </div>

      @if(scanResult()){
        <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:16px;border-radius:8px;margin-bottom:20px">
          <div style="font-weight:700;color:var(--color-brand);margin-bottom:4px">Resolved Entity: {{scanResult().sku}} - {{scanResult().name}}</div>
          <div style="color:var(--color-brand);font-size:14px">Type: <strong>{{scanResult().entityType}}</strong> | Brand: {{scanResult().brand || 'N/A'}} | Size: {{scanResult().size || 'N/A'}} | Status: {{scanResult().status}}</div>
        </div>
      }

      <mat-tab-group>
        <!-- Tab 1: Barcode Registry -->
        <mat-tab label="Barcode Registry">
          <div style="padding:16px 0">
            <div style="display:flex;gap:12px;margin-bottom:16px">
              <mat-form-field appearance="outline" style="flex:1">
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

            <div style="overflow:auto;border:1px solid #e2e8f0;border-radius:8px">
              <table style="width:100%;border-collapse:collapse;background:white">
                <thead>
                  <tr style="background:#f8fafc;text-align:left;border-bottom:1px solid #e2e8f0">
                    <th style="padding:12px">Barcode Value</th>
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
                    <tr style="border-bottom:1px solid #f1f5f9">
                      <td style="padding:12px;font-family:monospace;font-size:14px;font-weight:600">{{b.value}}</td>
                      <td>{{b.type}}</td>
                      <td>{{b.linkedEntityType}} ({{b.linkedEntityId | slice:0:8}}...)</td>
                      <td><span style="padding:2px 8px;background:#f1f5f9;border-radius:12px;font-size:12px">{{b.source}}</span></td>
                      <td>
                        <span [style.background]="b.status==='Active'?'#dcfce7':'#fee2e2'" [style.color]="b.status==='Active'?'#166534':'#991b1b'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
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
                    <tr><td colspan="7" style="padding:24px;text-align:center;color:#94a3b8">No barcodes registered.</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- Tab 2: Barcode Label Designer (P5-10) -->
        <mat-tab label="Label Designer & Preview">
          <div style="padding:20px 0;display:grid;grid-template-columns:360px 1fr;gap:24px">
            <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:20px;border-radius:8px">
              <h3 style="margin:0 0 16px">Label Configuration</h3>
              <mat-form-field appearance="outline" style="width:100%">
                <mat-label>Template</mat-label>
                <mat-select [value]="designerTemplate()" (selectionChange)="designerTemplate.set($event.value)">
                  <mat-option value="Perfume-100x150">Perfume 100x150mm (ZPL)</mat-option>
                  <mat-option value="Cosmetics-50x25">Cosmetics Compact 50x25mm</mat-option>
                  <mat-option value="Pallet-SSCC">GS1 Pallet SSCC 100x200mm</mat-option>
                </mat-select>
              </mat-form-field>

              <mat-form-field appearance="outline" style="width:100%">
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

              <mat-form-field appearance="outline" style="width:100%">
                <mat-label>Printer Format</mat-label>
                <mat-select [value]="labelFormat()" (selectionChange)="labelFormat.set($event.value)">
                  <mat-option value="ZPL">Zebra ZPL (Direct Thermal)</mat-option>
                  <mat-option value="PDF">Standard PDF Sheet</mat-option>
                </mat-select>
              </mat-form-field>

              <div style="display:flex;gap:8px;margin-top:12px">
                <button mat-stroked-button style="flex:1" (click)="refreshPreview()">Generate Preview</button>
                <button mat-flat-button color="primary" style="flex:1" (click)="printLabel()">Print Label</button>
              </div>
            </div>

            <!-- Preview Card -->
            <div style="border:1px solid #cbd5e1;padding:24px;border-radius:8px;background:white;display:flex;flex-direction:column;align-items:center;justify-content:center">
              <div style="border:2px solid #334155;border-radius:4px;padding:20px;width:300px;background:#fefefe;box-shadow:0 4px 6px -1px #0001">
                <div style="text-align:center;font-weight:700;font-size:16px;border-bottom:1px solid #334155;padding-bottom:6px">DIOR PARFUMS</div>
                <div style="margin:8px 0;font-size:14px;font-weight:600">Sauvage Eau de Parfum</div>
                <div style="font-size:12px;color:#475569">SKU: DIOR-SAUV-100 | 100ml</div>
                <div style="font-size:11px;color:#475569;margin-top:4px">Batch: B-2026-X01 | Exp: 2028-11</div>
                <div style="font-size:11px;color:#475569">Loc: A-01-04-02</div>
                <div style="margin:16px 0;text-align:center;font-family:monospace;letter-spacing:2px;font-size:18px;font-weight:700">
                  ||||| |||| |||||| ||||||| |||||
                  <div style="font-size:11px;letter-spacing:0;font-family:sans-serif">3348901428514</div>
                </div>
                <div style="text-align:center;font-size:10px;color:#64748b">Perfumex WMS Authenticity Verified</div>
              </div>
              <small style="color:#64748b;margin-top:12px">100mm &times; 150mm Thermal Label Preview</small>
            </div>
          </div>
        </mat-tab>
      </mat-tab-group>

      <!-- Register Modal -->
      @if(showRegisterModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:40;display:grid;place-items:center">
          <form [formGroup]="registerForm" (ngSubmit)="saveRegister()" style="background:white;padding:24px;border-radius:12px;width:520px;max-width:92vw">
            <h2>Register New Barcode</h2>
            <div style="display:flex;flex-direction:column;gap:12px">
              <mat-form-field appearance="outline"><mat-label>Barcode Value *</mat-label><input matInput formControlName="value"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Barcode Type</mat-label><mat-select formControlName="type"><mat-option value="Item">Item</mat-option><mat-option value="Variant">Variant</mat-option><mat-option value="Carton">Carton</mat-option><mat-option value="Pallet">Pallet / SSCC</mat-option><mat-option value="Location">Location</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Linked Entity Type</mat-label><mat-select formControlName="linkedEntityType"><mat-option value="Item">Item</mat-option><mat-option value="Variant">Variant</mat-option><mat-option value="Location">Location</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Linked Entity ID</mat-label><input matInput formControlName="linkedEntityId" placeholder="Entity GUID"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Source</mat-label><mat-select formControlName="source"><mat-option value="Manufacturer">Manufacturer</mat-option><mat-option value="Supplier">Supplier</mat-option><mat-option value="Internal">Internal</mat-option></mat-select></mat-form-field>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button mat-button type="button" (click)="showRegisterModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="registerForm.invalid">Register</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class BarcodesComponent {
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
    const reason = nextStatus === 'Inactive' ? (prompt('Reason for deactivation:') || 'Manual deactivation') : undefined;
    this.api.toggleBarcodeStatus(b.id, nextStatus, reason).subscribe(() => this.load());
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
      sku: 'DIOR-SAUV-100',
      name: 'Sauvage Eau de Parfum',
      brand: 'Dior',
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
