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
  selector: 'app-locations',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data" style="padding:24px;max-width:1440px;margin:auto">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
        <div>
          <h1 style="margin:0;font-size:24px;font-weight:700">Zones & Locations Management</h1>
          <p style="margin:4px 0 0;color:#64748b">Hierarchy navigation (Warehouse → Zone → Aisle → Rack → Shelf → Bin), Bulk Generator, and Barcode printing.</p>
        </div>
        <div style="display:flex;gap:8px">
          <button mat-stroked-button (click)="showBulkModal.set(true)">Bulk Location Generator</button>
          <button mat-flat-button color="primary" (click)="showCreateModal.set(true)">Add Location</button>
        </div>
      </header>

      <!-- Cascade Filter Bar -->
      <div style="display:grid;grid-template-columns:repeat(5, 1fr);gap:12px;margin-bottom:20px">
        <mat-form-field appearance="outline">
          <mat-label>Warehouse</mat-label>
          <mat-select [value]="selectedWarehouse()" (selectionChange)="selectedWarehouse.set($event.value);loadZones($event.value)">
            <mat-option value="wh-1">Central Warehouse Cairo</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Zone</mat-label>
          <mat-select [value]="selectedZone()" (selectionChange)="selectedZone.set($event.value);loadAisles($event.value)">
            <mat-option value="">All Zones</mat-option>
            @for(z of zones();track z.id){ <mat-option [value]="z.id">{{z.code}} - {{z.name}}</mat-option> }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Storage Type</mat-label>
          <mat-select [value]="storageTypeFilter()" (selectionChange)="storageTypeFilter.set($event.value);loadLocations()">
            <mat-option value="">All Types</mat-option>
            <mat-option value="Ambient">Ambient</mat-option>
            <mat-option value="Cold Storage">Cold Storage</mat-option>
            <mat-option value="Flammable / Hazmat">Flammable / Hazmat</mat-option>
            <mat-option value="High Value Vault">High Value Vault</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Status</mat-label>
          <mat-select [value]="statusFilter()" (selectionChange)="statusFilter.set($event.value);loadLocations()">
            <mat-option value="">All Statuses</mat-option>
            <mat-option value="Available">Available</mat-option>
            <mat-option value="Occupied">Occupied</mat-option>
            <mat-option value="Full">Full</mat-option>
            <mat-option value="Blocked">Blocked</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Search Code / Barcode</mat-label>
          <input matInput [value]="searchTerm()" (input)="searchTerm.set($any($event.target).value);loadLocations()" placeholder="e.g. A-01-R01...">
        </mat-form-field>
      </div>

      <!-- Locations Grid -->
      <div style="background:white;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="background:#f8fafc;border-bottom:1px solid #e2e8f0;text-align:left">
              <th style="padding:12px">Location Code</th>
              <th>Barcode</th>
              <th>Zone / Hierarchy</th>
              <th>Storage Type</th>
              <th>Occupancy</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for(l of locations();track l.id){
              <tr style="border-bottom:1px solid #f1f5f9">
                <td style="padding:12px;font-family:monospace;font-weight:700">{{l.code}}</td>
                <td style="font-family:monospace;font-size:12px;color:#475569">{{l.barcode}}</td>
                <td>{{l.zoneName || 'General'}} | {{l.aisleCode || 'A01'}} - {{l.rackCode || 'R01'}}</td>
                <td><span style="padding:2px 8px;background:#f1f5f9;border-radius:12px;font-size:12px">{{l.storageType}}</span></td>
                <td>
                  <div style="display:flex;align-items:center;gap:8px">
                    <div style="width:80px;height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden">
                      <div [style.width.%]="l.occupancyPercent" [style.background]="l.occupancyPercent>85?'#ef4444':'var(--color-brand)'" style="height:100%"></div>
                    </div>
                    <span style="font-size:12px">{{l.occupancyPercent}}%</span>
                  </div>
                </td>
                <td>
                  <span [style.background]="l.status==='Available'?'#dcfce7':l.status==='Full'?'#fee2e2':'#fef3c7'" [style.color]="l.status==='Available'?'#166534':l.status==='Full'?'#991b1b':'#92400e'" style="padding:2px 8px;border-radius:12px;font-size:12px;font-weight:600">
                    {{l.status}}
                  </span>
                </td>
                <td>
                  <button mat-button color="primary" (click)="printBarcode(l)">Print Barcode</button>
                </td>
              </tr>
            }@empty{
              <tr><td colspan="7" style="padding:24px;text-align:center;color:#94a3b8">No locations configured.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Bulk Generator Modal (P6-07) -->
      @if(showBulkModal()){
        <div style="position:fixed;inset:0;background:#0008;z-index:50;display:grid;place-items:center">
          <form [formGroup]="bulkForm" style="background:white;padding:24px;border-radius:12px;width:720px;max-width:92vw;max-height:90vh;overflow:auto">
            <h2 style="margin:0 0 8px">Bulk Location Pattern Generator</h2>
            <p style="color:#64748b;margin:0 0 16px">Pattern format: [AislePrefix]-[Aisle]-[Rack]-[Shelf]-[Bin]</p>
            <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:12px">
              <mat-form-field appearance="outline"><mat-label>Aisle Prefix</mat-label><input matInput formControlName="aislePrefix"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Aisle Start</mat-label><input matInput type="number" formControlName="aisleStart"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Aisle End</mat-label><input matInput type="number" formControlName="aisleEnd"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Racks Per Aisle</mat-label><input matInput type="number" formControlName="racksPerAisle"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Shelves Per Rack</mat-label><input matInput type="number" formControlName="shelvesPerRack"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Bins Per Shelf</mat-label><input matInput type="number" formControlName="binsPerShelf"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Storage Type</mat-label><mat-select formControlName="storageType"><mat-option value="Ambient">Ambient</mat-option><mat-option value="Cold Storage">Cold Storage</mat-option><mat-option value="Flammable / Hazmat">Flammable / Hazmat</mat-option></mat-select></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Default Capacity (units)</mat-label><input matInput type="number" formControlName="defaultCapacity"></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Max Weight (kg)</mat-label><input matInput type="number" formControlName="defaultMaxWeight"></mat-form-field>
            </div>

            <div style="display:flex;gap:8px;margin:16px 0">
              <button mat-stroked-button type="button" (click)="previewBulk()">Generate Preview</button>
            </div>

            @if(bulkPreview().length > 0){
              <div style="max-height:200px;overflow:auto;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:16px">
                <table style="width:100%;font-size:12px;border-collapse:collapse">
                  <tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1"><th style="padding:6px">Code</th><th>Barcode</th><th>Storage</th><th>Capacity</th></tr>
                  @for(item of bulkPreview();track item.code){
                    <tr style="border-bottom:1px solid #e2e8f0"><td style="padding:4px 6px;font-family:monospace">{{item.code}}</td><td>{{item.barcode}}</td><td>{{item.storageType}}</td><td>{{item.capacity}}</td></tr>
                  }
                </table>
              </div>
              <p style="color:#0f766e;font-weight:600">Total preview locations: {{bulkPreview().length}}</p>
            }

            <div style="display:flex;justify-content:flex-end;gap:8px">
              <button mat-button type="button" (click)="showBulkModal.set(false)">Cancel</button>
              <button mat-flat-button color="primary" type="button" (click)="submitBulk()" [disabled]="bulkPreview().length===0">Create Locations in DB</button>
            </div>
          </form>
        </div>
      }
    </section>
  `
})
export class LocationsComponent {
  private readonly toast = inject(ToastService);
  private api = inject(MasterDataApi);
  private fb = inject(FormBuilder);

  selectedWarehouse = signal('wh-1');
  selectedZone = signal('');
  storageTypeFilter = signal('');
  statusFilter = signal('');
  searchTerm = signal('');

  zones = signal<any[]>([]);
  locations = signal<any[]>([]);
  bulkPreview = signal<any[]>([]);

  showBulkModal = signal(false);
  showCreateModal = signal(false);

  bulkForm = this.fb.group({
    warehouseId: ['00000000-0000-0000-0000-000000000001'],
    zoneId: ['00000000-0000-0000-0000-000000000001'],
    aislePrefix: ['A'],
    aisleStart: [1, Validators.required],
    aisleEnd: [2, Validators.required],
    racksPerAisle: [2, Validators.required],
    shelvesPerRack: [3, Validators.required],
    binsPerShelf: [4, Validators.required],
    storageType: ['Ambient', Validators.required],
    defaultCapacity: [100, Validators.required],
    defaultMaxWeight: [500, Validators.required]
  });

  constructor() {
    this.loadLocations();
  }

  loadZones(whId: string) {
    this.api.listZones(whId).subscribe(z => this.zones.set(z));
    this.loadLocations();
  }

  loadAisles(zoneId: string) {
    this.loadLocations();
  }

  loadLocations() {
    this.api.listLocations({
      storageType: this.storageTypeFilter(),
      status: this.statusFilter(),
      search: this.searchTerm()
    }).subscribe(res => this.locations.set(res.items || []));
  }

  previewBulk() {
    this.api.previewBulkLocations(this.bulkForm.getRawValue()).subscribe(res => {
      this.bulkPreview.set(res);
    });
  }

  submitBulk() {
    this.api.generateBulkLocations(this.bulkForm.getRawValue()).subscribe(res => {
      this.toast.show(`Bulk creation completed: ${res.createdLocations} locations added.`);
      this.showBulkModal.set(false);
      this.loadLocations();
    });
  }

  printBarcode(l: any) {
    this.api.printLocationBarcode(l.id).subscribe(res => {
      this.toast.show(`Location Barcode for ${res.code} dispatched to label printer (ZPL Generated).`);
    });
  }
}
