import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { CreateSalesOrderLineRequest, CreateSalesOrderRequest, SalesOrderService } from '../services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { environment } from '../../../../environments/environment';
import { MasterDataApi } from '../../master-data/master-data.api';

interface ItemLineRow {
  itemId: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  uomId: string;
  uomCode: string;
  specificBatchNumber?: string;
  minRemainingShelfLifeDays?: number;
  notes?: string;
}

@Component({
  selector: 'app-sales-order-create',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6 max-w-6xl mx-auto">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Create Sales Order</h1>
          <p class="text-sm text-gray-500">Enter customer details, warehouse, priority defaults, and order line items.</p>
        </div>
        <a routerLink="/sales-orders" mat-stroked-button>Back to List</a>
      </div>

      <!-- Order Header Panel -->
      <div class="bg-white border rounded-lg p-5 shadow-sm space-y-4">
        <h2 class="text-base font-bold text-gray-800 border-b pb-2">Order Information & Defaults</h2>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <!-- Customer Selection with Quick Add Button (P11-03) -->
          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="block text-xs font-semibold text-gray-700">Customer *</label>
              <button type="button" class="text-xs text-slate-600 hover:underline font-bold" (click)="toggleQuickAddCustomer()">+ Quick Add</button>
            </div>
            <select [(ngModel)]="customerId" (change)="onCustomerSelected()" class="w-full border rounded px-3 py-2 text-sm bg-white">
              <option value="">Select Customer...</option>
              @for (c of customers(); track c.id) {
                <option [value]="c.id">{{ c.nameEn }} ({{ c.code }}) - Min Shelf: {{ c.minShelf }}d</option>
              }
            </select>
          </div>

          <!-- Warehouse Default (P11-03) -->
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">Warehouse *</label>
            <select [(ngModel)]="warehouseId" class="w-full border rounded px-3 py-2 text-sm bg-white">
              <option value="">Select Warehouse...</option>
              @for (w of warehouses(); track w.id) {
                <option [value]="w.id">{{ w.name }} ({{ w.code }})</option>
              }
            </select>
          </div>

          <!-- Priority Default (P11-03) -->
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">Order Priority *</label>
            <select [(ngModel)]="priority" class="w-full border rounded px-3 py-2 text-sm bg-white">
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">External Reference (ERP/E-Commerce)</label>
            <input type="text" [(ngModel)]="externalReference" placeholder="e.g. ERP-SO-8841" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Requested Delivery Date</label>
            <input type="date" [(ngModel)]="requestedDeliveryDate" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Batch Requirement</label>
            <select [(ngModel)]="batchRequirement" class="w-full border rounded px-3 py-2 text-sm">
              <option value="Any">Any Batch (FEFO/FIFO)</option>
              <option value="SpecificBatch">Specific Batch Required</option>
              <option value="SingleBatchOnly">Single Batch Only</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Min. Shelf Life (Days)</label>
            <input type="number" [(ngModel)]="minRemainingShelfLifeDays" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Shipping Instructions / Notes</label>
            <input type="text" [(ngModel)]="shippingInstructions" placeholder="e.g. Fragile glass bottles, handle with care." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Delivery Address</label>
            <input type="text" [(ngModel)]="deliveryAddress" placeholder="Customer address or custom delivery dock" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>
      </div>

      <!-- Quick Add Customer Dialog (P11-03) -->
      @if (showQuickAddCustomer()) {
        <div class="bg-white border border-slate-200 p-4 rounded-lg space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="text-sm font-bold text-slate-900">Quick Add Customer</h3>
            <button class="text-xs text-gray-500 hover:text-black" (click)="toggleQuickAddCustomer()">Close</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input type="text" [(ngModel)]="quickCustCode" placeholder="Code (e.g. CUST-VIP-01)" class="border rounded px-3 py-1.5 text-xs bg-white" />
            <input type="text" [(ngModel)]="quickCustName" placeholder="Name (e.g. Royal Perfumes LLC)" class="border rounded px-3 py-1.5 text-xs bg-white" />
            <input type="text" [(ngModel)]="quickCustContact" placeholder="Phone / Email" class="border rounded px-3 py-1.5 text-xs bg-white" />
            <input type="number" [(ngModel)]="quickCustMinShelf" placeholder="Min Shelf Days (e.g. 180)" class="border rounded px-3 py-1.5 text-xs bg-white" />
          </div>
          <div class="flex justify-end">
            <button mat-flat-button color="primary" class="text-xs" (click)="saveQuickCustomer()">Save & Select Customer</button>
          </div>
        </div>
      }

      <!-- Item Lines Grid (P11-03) -->
      <div class="bg-white border rounded-lg p-5 shadow-sm space-y-4">
        <div class="flex justify-between items-center border-b pb-2">
          <div>
            <h2 class="text-base font-bold text-gray-800">Order Lines Grid</h2>
            <p class="text-xs text-gray-500">Add SKUs, ordered quantities, UOMs, and specific batch/shelf-life rules.</p>
          </div>
          <button mat-stroked-button color="primary" (click)="addLineRow()">+ Add Line</button>
        </div>

        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-2 w-12 text-center">#</th>
              <th class="p-2">Item / SKU *</th>
              <th class="p-2 w-32 text-right">Quantity *</th>
              <th class="p-2 w-28">UOM</th>
              <th class="p-2 w-44">Specific Batch</th>
              <th class="p-2 w-32">Min Shelf (d)</th>
              <th class="p-2 text-center w-16">Remove</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (line of lines(); track $index) {
              <tr>
                <td class="p-2 text-center font-bold text-gray-500">{{ $index + 1 }}</td>
                <td class="p-2">
                  <select [ngModel]="line.itemId" (ngModelChange)="onItemSelected($index, $event)" class="w-full border rounded px-2 py-1 text-xs bg-white">
                    <option value="">Select item...</option>
                    @for (it of items(); track it.id) {
                      <option [value]="it.id">{{ it.sku }} - {{ it.nameEn }}</option>
                    }
                  </select>
                </td>
                <td class="p-2 text-right">
                  <input type="number" [(ngModel)]="line.quantity" class="w-full border rounded px-2 py-1 text-xs text-right font-bold" />
                </td>
                <td class="p-2">
                  <input type="text" [(ngModel)]="line.uomCode" class="w-full border rounded px-2 py-1 text-xs" />
                </td>
                <td class="p-2">
                  <input type="text" [(ngModel)]="line.specificBatchNumber" placeholder="Optional" class="w-full border rounded px-2 py-1 text-xs font-mono" />
                </td>
                <td class="p-2">
                  <input type="number" [(ngModel)]="line.minRemainingShelfLifeDays" class="w-full border rounded px-2 py-1 text-xs" />
                </td>
                <td class="p-2 text-center">
                  <button class="text-red-500 hover:text-red-700 text-xs font-bold" (click)="removeLineRow($index)">✕</button>
                </td>
              </tr>
            }
          </tbody>
        </table>

        <div class="flex justify-between items-center pt-2 border-t">
          <div class="text-sm font-semibold text-gray-600">
            Total Lines: {{ lines().length }} | Total Quantity: <span class="text-slate-700 font-bold">{{ totalQuantity() }}</span>
          </div>
          <button mat-flat-button color="primary" class="px-8 py-2" (click)="submitOrder()">Save Sales Order</button>
        </div>
      </div>
    </div>
  `
})
export class SalesOrderCreateComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly soService = inject(SalesOrderService);
  private readonly router = inject(Router);

  private readonly masterData = inject(MasterDataApi);
  private readonly http = inject(HttpClient);

  customerId = '';
  warehouseId = '';
  priority = 'Normal';
  externalReference = '';
  requestedDeliveryDate = '';
  batchRequirement = 'Any';
  minRemainingShelfLifeDays = 180;
  shippingInstructions = '';
  deliveryAddress = '';

  showQuickAddCustomer = signal(false);
  quickCustCode = '';
  quickCustName = '';
  quickCustContact = '';
  quickCustMinShelf = 180;

  readonly customers = signal<any[]>([]);
  readonly warehouses = signal<any[]>([]);
  readonly items = signal<any[]>([]);
  readonly lines = signal<ItemLineRow[]>([]);

  ngOnInit(): void {
    this.masterData.listCustomers({ pageSize: 100 }).subscribe({
      next: (res) => this.customers.set((res.items ?? []).map((c) => this.toCustomerOption(c))),
      error: () => this.toast.error('Could not load customers.'),
    });
    this.http.get<any>(`${environment.apiBaseUrl}/warehouses`, { params: { pageSize: 100 } }).subscribe({
      next: (res) => {
        const list = res.items ?? [];
        this.warehouses.set(list);
        if (!this.warehouseId && list.length === 1) this.warehouseId = list[0].id;
      },
      error: () => this.toast.error('Could not load warehouses.'),
    });
    this.masterData.listItems({ pageSize: 100, status: 'Active' }).subscribe({
      next: (res) => this.items.set(res.items ?? []),
      error: () => this.toast.error('Could not load items.'),
    });
  }

  private toCustomerOption(c: any): any {
    return {
      id: c.id,
      code: c.code,
      nameEn: c.nameEn,
      minShelf: Number(c.minimumRemainingShelfLifeDays ?? 0),
    };
  }

  totalQuantity(): number {
    return this.lines().reduce((acc, curr) => acc + (Number(curr.quantity) || 0), 0);
  }

  toggleQuickAddCustomer(): void {
    this.showQuickAddCustomer.set(!this.showQuickAddCustomer());
  }

  saveQuickCustomer(): void {
    if (!this.quickCustCode || !this.quickCustName) {
      this.toast.show('Please enter customer code and name.');
      return;
    }
    this.masterData
      .quickCreateCustomer({
        code: this.quickCustCode,
        nameEn: this.quickCustName,
        contactPhone: this.quickCustContact || undefined,
        minimumRemainingShelfLifeDays: Number(this.quickCustMinShelf) || 0,
      })
      .subscribe({
        next: (res) => {
          const created = this.toCustomerOption(res);
          this.customers.update((prev) => [...prev, created]);
          this.customerId = created.id;
          this.minRemainingShelfLifeDays = created.minShelf;
          this.showQuickAddCustomer.set(false);
          this.quickCustCode = '';
          this.quickCustName = '';
          this.quickCustContact = '';
        },
        error: (err) => this.toast.show('Error creating customer: ' + (err.error?.error || err.message)),
      });
  }

  onCustomerSelected(): void {
    const cust = this.customers().find((c) => c.id === this.customerId);
    if (cust) {
      this.minRemainingShelfLifeDays = cust.minShelf;
    }
  }

  addLineRow(): void {
    this.lines.update((prev) => [
      ...prev,
      {
        itemId: '',
        itemSku: '',
        itemName: '',
        quantity: 1,
        uomId: '',
        uomCode: '',
        minRemainingShelfLifeDays: this.minRemainingShelfLifeDays,
      },
    ]);
  }

  onItemSelected(index: number, itemId: string): void {
    const item = this.items().find((i) => i.id === itemId);
    this.lines.update((prev) =>
      prev.map((line, i) =>
        i !== index
          ? line
          : item
            ? { ...line, itemId: item.id, itemSku: item.sku, itemName: item.nameEn, uomId: item.baseUomId, uomCode: item.baseUomCode ?? '' }
            : { ...line, itemId: '', itemSku: '', itemName: '', uomId: '', uomCode: '' },
      ),
    );
  }

  removeLineRow(index: number): void {
    this.lines.update((prev) => prev.filter((_, i) => i !== index));
  }

  submitOrder(): void {
    if (!this.customerId) {
      this.toast.show('Please select a customer.');
      return;
    }
    if (!this.warehouseId) {
      this.toast.show('Please select a warehouse.');
      return;
    }
    if (this.lines().length === 0) {
      this.toast.show('Please add at least one line item.');
      return;
    }
    if (this.lines().some((l) => !l.itemId || !l.uomId || !(Number(l.quantity) > 0))) {
      this.toast.show('Each line needs an item and a quantity greater than zero.');
      return;
    }

    const payload: CreateSalesOrderRequest = {
      customerId: this.customerId,
      warehouseId: this.warehouseId,
      priority: this.priority,
      externalReference: this.externalReference || undefined,
      requestedDeliveryDate: this.requestedDeliveryDate ? new Date(this.requestedDeliveryDate).toISOString() : undefined,
      batchRequirement: this.batchRequirement,
      minRemainingShelfLifeDays: Number(this.minRemainingShelfLifeDays) || 0,
      shippingInstructions: this.shippingInstructions || undefined,
      deliveryAddress: this.deliveryAddress || undefined,
      lines: this.lines().map((l) => ({
        itemId: l.itemId,
        quantity: Number(l.quantity),
        uomId: l.uomId,
        specificBatchNumber: l.specificBatchNumber || undefined,
        minRemainingShelfLifeDays: Number(l.minRemainingShelfLifeDays) || 0,
      })),
    };

    this.soService.createOrder(payload).subscribe({
      next: (res) => {
        this.toast.show(`Sales Order ${res.orderNumber} created successfully!`);
        this.router.navigate(['/sales-orders']);
      },
      error: (err) => {
        this.toast.show('Error creating sales order: ' + (err.error?.detail || err.message));
      },
    });
  }
}
