import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-stock-overview',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Stock Overview</h1>
          <p class="text-sm text-gray-500">Real-time inventory levels across warehouses, brands, batches and locations.</p>
        </div>
        <div class="flex gap-2">
          <a routerLink="/inventory/ledger" mat-stroked-button>View Ledger</a>
          <a routerLink="/inventory/quarantine" mat-stroked-button color="warn">Quarantine Stock</a>
        </div>
      </div>

      <!-- Dependent Filters: Brand -> Product -> Variant & Location -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white p-4 rounded-lg shadow-sm border">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Search SKU / Barcode</label>
          <input type="text" [(ngModel)]="search" (keyup.enter)="loadStock()" placeholder="Search..." class="w-full border rounded px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Brand</label>
          <select [(ngModel)]="selectedBrandId" (change)="onBrandChange()" class="w-full border rounded px-3 py-2 text-sm">
            <option [ngValue]="null">All Brands</option>
            @for (b of brands(); track b.id) {
              <option [ngValue]="b.id">{{ b.name }}</option>
            }
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Stock Status</label>
          <select [(ngModel)]="selectedStatus" (change)="loadStock()" class="w-full border rounded px-3 py-2 text-sm">
            <option [ngValue]="null">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Quarantined">Quarantined</option>
            <option value="Damaged">Damaged</option>
            <option value="Expired">Expired</option>
            <option value="InTransit">In Transit</option>
          </select>
        </div>
        <div class="flex items-end">
          <button mat-flat-button color="primary" class="w-full" (click)="loadStock()">Filter</button>
        </div>
      </div>

      <!-- Quick Metrics -->
      <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div class="bg-blue-50 border border-blue-200 p-4 rounded-lg">
          <div class="text-xs font-semibold text-blue-800 uppercase">Total Items</div>
          <div class="text-2xl font-bold text-blue-900">{{ totalCount() }}</div>
        </div>
        <div class="bg-green-50 border border-green-200 p-4 rounded-lg">
          <div class="text-xs font-semibold text-green-800 uppercase">Available</div>
          <div class="text-2xl font-bold text-green-900">{{ totalAvailable() }}</div>
        </div>
        <div class="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
          <div class="text-xs font-semibold text-yellow-800 uppercase">Reserved</div>
          <div class="text-2xl font-bold text-yellow-900">{{ totalReserved() }}</div>
        </div>
        <div class="bg-red-50 border border-red-200 p-4 rounded-lg">
          <div class="text-xs font-semibold text-red-800 uppercase">Quarantined</div>
          <div class="text-2xl font-bold text-red-900">{{ totalQuarantined() }}</div>
        </div>
        <div class="bg-purple-50 border border-purple-200 p-4 rounded-lg">
          <div class="text-xs font-semibold text-purple-800 uppercase">Damaged</div>
          <div class="text-2xl font-bold text-purple-900">{{ totalDamaged() }}</div>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">SKU / Item</th>
              <th class="p-3">Brand</th>
              <th class="p-3">Warehouse / Location</th>
              <th class="p-3">Batch / Expiry</th>
              <th class="p-3">Serial</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-right">On Hand</th>
              <th class="p-3 text-right">Reserved</th>
              <th class="p-3 text-right">Available</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (item of items(); track item.balanceId) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-medium">{{ item.itemSku }} <span class="text-xs text-gray-500 block">{{ item.itemNameEn }}</span></td>
                <td class="p-3">{{ item.brandName || '-' }}</td>
                <td class="p-3">{{ item.warehouseName }} <span class="text-xs text-gray-500 block">{{ item.locationBarcode }}</span></td>
                <td class="p-3">{{ item.batchNumber || '-' }} <span class="text-xs text-gray-500 block">{{ item.expiryDate ? (item.expiryDate | slice:0:10) : '' }}</span></td>
                <td class="p-3">{{ item.serialNumber || '-' }}</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-medium ' + (item.isAvailableStatus ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')">
                    {{ item.stockStatusName }}
                  </span>
                </td>
                <td class="p-3 text-right font-semibold">{{ item.onHandQuantity }} {{ item.uomCode }}</td>
                <td class="p-3 text-right text-yellow-600">{{ item.reservedQuantity }}</td>
                <td class="p-3 text-right text-green-600 font-bold">{{ item.availableQuantity }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9" class="p-6 text-center text-gray-500">No stock balances matching the selected filters.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class StockOverviewComponent implements OnInit {
  private readonly inventory = inject(InventoryService);

  readonly items = signal<StockOverviewItem[]>([]);
  readonly brands = signal<Array<{ id: string; name: string }>>([]);
  readonly totalCount = signal(0);
  readonly totalAvailable = signal(0);
  readonly totalReserved = signal(0);
  readonly totalQuarantined = signal(0);
  readonly totalDamaged = signal(0);

  search = '';
  selectedBrandId: string | null = null;
  selectedStatus: string | null = null;

  ngOnInit(): void {
    this.loadStock();
  }

  onBrandChange(): void {
    this.loadStock();
  }

  loadStock(): void {
    this.inventory.getStockOverview({
      search: this.search,
      brandId: this.selectedBrandId,
      page: 1,
      pageSize: 50
    }).subscribe({
      next: (res) => {
        this.items.set(res.items);
        this.totalCount.set(res.totalCount);
        this.totalAvailable.set(res.items.reduce((s, x) => s + x.availableQuantity, 0));
        this.totalReserved.set(res.items.reduce((s, x) => s + x.reservedQuantity, 0));
        this.totalQuarantined.set(res.items.reduce((s, x) => s + x.quarantinedQuantity, 0));
        this.totalDamaged.set(res.items.reduce((s, x) => s + x.damagedQuantity, 0));
      }
    });
  }
}
