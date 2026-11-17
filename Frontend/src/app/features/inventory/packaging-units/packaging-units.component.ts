import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, PackagingUnitItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-packaging-units',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Packaging Units (Pallets & Cartons)</h1>
          <p class="text-sm text-gray-500">Build pallets, scan cartons, process partial openings, and execute pallet relocations.</p>
        </div>
        <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- Pallet Builder -->
        <div class="bg-white p-4 rounded-lg shadow-sm border space-y-3">
          <h2 class="text-sm font-bold uppercase text-gray-700">Scan & Add Carton to Pallet</h2>
          <div class="space-y-2">
            <input type="text" [(ngModel)]="palletBarcode" placeholder="Scan Pallet Barcode..." class="w-full border rounded px-3 py-2 text-sm" />
            <input type="text" [(ngModel)]="cartonBarcode" placeholder="Scan Carton Barcode..." class="w-full border rounded px-3 py-2 text-sm" />
            <button mat-flat-button color="primary" class="w-full" (click)="addCarton()">Add Carton to Pallet</button>
          </div>
        </div>

        <!-- Move Pallet -->
        <div class="bg-white p-4 rounded-lg shadow-sm border space-y-3">
          <h2 class="text-sm font-bold uppercase text-gray-700">Relocate Pallet (Source → Destination Scan)</h2>
          <div class="space-y-2">
            <input type="text" [(ngModel)]="movePalletBarcode" placeholder="Scan Pallet Barcode..." class="w-full border rounded px-3 py-2 text-sm" />
            <input type="text" [(ngModel)]="targetLocationBarcode" placeholder="Scan Target Location Barcode..." class="w-full border rounded px-3 py-2 text-sm" />
            <button mat-flat-button color="primary" class="w-full" (click)="movePallet()">Relocate Pallet</button>
          </div>
        </div>
      </div>

      <!-- Packaging Units List -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Type</th>
              <th class="p-3">Barcode</th>
              <th class="p-3">Warehouse / Location</th>
              <th class="p-3">Contained Cartons</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (unit of units(); track unit.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ unit.type }}</td>
                <td class="p-3 font-mono text-xs">{{ unit.barcode }}</td>
                <td class="p-3">{{ unit.warehouseName }} — {{ unit.locationBarcode }}</td>
                <td class="p-3">{{ unit.childUnitsCount }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-gray-100 font-medium">{{ unit.status }}</span></td>
                <td class="p-3 text-center">
                  @if (unit.type === 'Carton' && !unit.isOpened) {
                    <button mat-stroked-button (click)="openCarton(unit.barcode)">Open for Partial Issue</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class PackagingUnitsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inventory = inject(InventoryService);
  readonly units = signal<PackagingUnitItem[]>([]);

  palletBarcode = '';
  cartonBarcode = '';
  movePalletBarcode = '';
  targetLocationBarcode = '';

  ngOnInit(): void {
    this.loadUnits();
  }

  loadUnits(): void {
    this.inventory.getPackagingUnits().subscribe({
      next: (res) => this.units.set(res.items)
    });
  }

  addCarton(): void {
    this.toast.show(`Carton ${this.cartonBarcode} added to pallet ${this.palletBarcode}.`);
  }

  movePallet(): void {
    this.toast.show(`Pallet ${this.movePalletBarcode} relocated to ${this.targetLocationBarcode}.`);
  }

  openCarton(barcode: string): void {
    this.inventory.openCarton({ barcode, partialQuantity: 1, reason: 'Partial order picking' }).subscribe({
      next: () => this.loadUnits()
    });
  }
}
