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
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-locations',
  standalone: true,
  imports: [TranslatePipe, CommonModule, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatTabsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data ui-s-07547272">
      <header class="ui-s-002b9bf2">
        <div>
          <h1 class="page-title">{{ 'pg.locations.1' | t }}</h1>
          <p class="ui-s-3bcfb9c8">Hierarchy navigation (Warehouse → Zone → Aisle → Rack → Shelf → Bin), Bulk Generator, and Barcode printing.</p>
        </div>
        <div class="ui-s-9c68691e">
          <button mat-stroked-button (click)="showBulkModal.set(true)">Bulk Location Generator</button>
          <button mat-flat-button color="primary" (click)="showCreateModal.set(true)">Add Location</button>
        </div>
      </header>

      <!-- Cascade Filter Bar -->
      <div class="ui-s-598af83a">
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
      <div class="ui-s-6cde60af">
        <table class="ui-s-778eabe3">
          <thead>
            <tr class="ui-s-f5990321">
              <th class="ui-s-176884ac">Location Code</th>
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
              <tr class="ui-s-c4ad1892">
                <td class="ui-s-66171906">{{l.code}}</td>
                <td class="ui-s-770d3287">{{l.barcode}}</td>
                <td>{{l.zoneName || 'General'}} | {{l.aisleCode || 'A01'}} - {{l.rackCode || 'R01'}}</td>
                <td><span class="ui-s-33afd5c6">{{l.storageType}}</span></td>
                <td>
                  <div class="ui-s-2a9780cb">
                    <div class="ui-s-b1fe13ad">
                      <div class="h-full" [style.width.%]="l.occupancyPercent" [style.background]="l.occupancyPercent>85?'#ef4444':'var(--color-brand)'"></div>
                    </div>
                    <span class="ui-s-6b9c179a">{{l.occupancyPercent}}%</span>
                  </div>
                </td>
                <td>
                  <span class="ui-s-cfcba830" [style.background]="l.status==='Available'?'#dcfce7':l.status==='Full'?'#fee2e2':'#fef3c7'" [style.color]="l.status==='Available'?'#166534':l.status==='Full'?'#991b1b':'#92400e'">
                    {{l.status}}
                  </span>
                </td>
                <td>
                  <button mat-button color="primary" (click)="printBarcode(l)">Print Barcode</button>
                </td>
              </tr>
            }@empty{
              <tr><td class="ui-s-f74003bc" colspan="7">No locations configured.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Bulk Generator Modal (P6-07) -->
      @if(showBulkModal()){
        <div class="ui-s-76f55ef9">
          <form class="ui-s-8dfd808e" [formGroup]="bulkForm">
            <h2 class="ui-s-4c7b292d">{{ 'pg.locations.2' | t }}</h2>
            <p class="ui-s-a03aa25e">Pattern format: [AislePrefix]-[Aisle]-[Rack]-[Shelf]-[Bin]</p>
            <div class="ui-s-2d447751">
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

            <div class="ui-s-c3d65aa0">
              <button mat-stroked-button type="button" (click)="previewBulk()">Generate Preview</button>
            </div>

            @if(bulkPreview().length > 0){
              <div class="ui-s-cd2c96c0">
                <table class="ui-s-1ab7b62e">
                  <tr class="ui-s-1de216c0"><th class="ui-s-0a9f554f">Code</th><th>Barcode</th><th>Storage</th><th>Capacity</th></tr>
                  @for(item of bulkPreview();track item.code){
                    <tr class="ui-s-f9828e90"><td class="ui-s-661a4505">{{item.code}}</td><td>{{item.barcode}}</td><td>{{item.storageType}}</td><td>{{item.capacity}}</td></tr>
                  }
                </table>
              </div>
              <p class="ui-s-15e0bc32">Total preview locations: {{bulkPreview().length}}</p>
            }

            <div class="ui-s-143882ac">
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
