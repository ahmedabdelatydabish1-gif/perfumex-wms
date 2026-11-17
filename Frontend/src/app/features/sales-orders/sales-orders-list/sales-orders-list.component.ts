import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { SalesOrderDto, SalesOrderService } from '../services/sales-order.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';

@Component({
  selector: 'app-sales-orders-list',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Sales Orders Management</h1>
          <p class="text-sm text-gray-500">Outbound customer orders, delivery dates, shelf-life compliance, and allocation status.</p>
        </div>
        <a routerLink="/sales-orders/create" mat-flat-button color="primary">+ New Sales Order</a>
      </div>

      <!-- Filters Panel -->
      <div class="bg-white p-4 rounded-lg shadow-sm border grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Search (Order # / Customer / Ext Ref)</label>
          <input type="text" [(ngModel)]="searchTerm" (input)="loadOrders()" placeholder="SO-..., External Ref, Customer..." class="w-full border rounded px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Status</label>
          <select [(ngModel)]="statusFilter" (change)="loadOrders()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Allocated">Allocated</option>
            <option value="PartiallyPicked">Partially Picked</option>
            <option value="Picked">Picked</option>
            <option value="Packed">Packed</option>
            <option value="Shipped">Shipped</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Priority</label>
          <select [(ngModel)]="priorityFilter" (change)="loadOrders()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </select>
        </div>
        <div class="flex items-end">
          <button mat-stroked-button class="w-full" (click)="loadOrders()">Refresh</button>
        </div>
      </div>

      <!-- Orders Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Order #</th>
              <th class="p-3">External Ref</th>
              <th class="p-3">Customer</th>
              <th class="p-3">Warehouse</th>
              <th class="p-3">Req. Delivery</th>
              <th class="p-3 text-right">Total Qty</th>
              <th class="p-3">Priority</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (so of orders(); track so.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold text-slate-700">{{ so.orderNumber }}</td>
                <td class="p-3 font-mono text-xs text-gray-600">{{ so.externalReference || '-' }}</td>
                <td class="p-3 font-medium">{{ so.customerName }} <span class="text-xs text-gray-400">({{ so.customerCode }})</span></td>
                <td class="p-3">{{ so.warehouseName }}</td>
                <td class="p-3 text-xs">{{ so.requestedDeliveryDate ? (so.requestedDeliveryDate | slice:0:10) : '-' }}</td>
                <td class="p-3 text-right font-bold">{{ so.totalQuantity }}</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-bold ' + (so.priority === 'Critical' ? 'bg-red-100 text-red-800' : so.priority === 'High' ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-800')">
                    {{ so.priority }}
                  </span>
                </td>
                <td class="p-3">
                  <span class="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-800">{{ so.status }}</span>
                </td>
                <td class="p-3 text-center space-x-1">
                  @if (so.status === 'Draft') {
                    <button mat-stroked-button color="primary" class="text-xs" (click)="confirm(so.id)">Confirm</button>
                    <button mat-stroked-button color="warn" class="text-xs" (click)="cancel(so.id)">Cancel</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="p-8 text-center text-gray-500">No sales orders found matching criteria.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <app-confirm-dialog
      [open]="pendingCancel() !== null"
      [action]="'cancel'"
      (confirmed)="confirmCancel($event)"
      (cancelled)="pendingCancel.set(null)"
    />
  `
})
export class SalesOrdersListComponent implements OnInit {
  readonly pendingCancel = signal<string | null>(null);
  private readonly soService = inject(SalesOrderService);
  readonly orders = signal<SalesOrderDto[]>([]);

  searchTerm = '';
  statusFilter = '';
  priorityFilter = '';

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.soService.getOrders({
      searchTerm: this.searchTerm,
      status: this.statusFilter,
      priority: this.priorityFilter,
    }).subscribe({
      next: (res) => this.orders.set(res),
    });
  }

  confirm(id: string): void {
    this.soService.confirmOrder(id).subscribe({
      next: () => this.loadOrders(),
    });
  }

  cancel(id: string): void {
    this.pendingCancel.set(id);
  }

  confirmCancel(reason: string | null): void {
    const id = this.pendingCancel();
    this.pendingCancel.set(null);
    if (!id || !reason) return;
    this.soService.cancelOrder(id, reason).subscribe({
      next: () => this.loadOrders(),
    });
  }
}
