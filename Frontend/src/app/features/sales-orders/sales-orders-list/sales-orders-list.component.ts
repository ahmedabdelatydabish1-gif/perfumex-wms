import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { SalesOrderDto, SalesOrderService } from '../services/sales-order.service';
import { ConfirmDialogComponent } from '../../../shared/feedback/confirm-dialog.component';

const STATUSES = ['Draft', 'Confirmed', 'Allocated', 'PartiallyPicked', 'Picked', 'Packed', 'Shipped', 'Cancelled'];
const PRIORITIES = ['Critical', 'High', 'Normal', 'Low'];

@Component({
  selector: 'app-sales-orders-list',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe, ConfirmDialogComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'ops.so.title' | t }}</h1>
          <p class="master-data__hint">{{ 'ops.so.subtitle' | t }}</p>
        </div>
        <div class="master-data__actions">
          <a routerLink="/sales-orders/create" mat-flat-button color="primary">{{ 'ops.so.new' | t }}</a>
        </div>
      </header>

      <div class="master-data__filters">
        <div class="filter-field">
          <label class="field-label" for="so-search">{{ 'ops.filter.search' | t }}</label>
          <input
            id="so-search"
            class="ctl"
            type="text"
            [(ngModel)]="searchTerm"
            (input)="loadOrders()"
            [placeholder]="'ops.so.searchPlaceholder' | t"
          />
        </div>
        <div class="filter-field">
          <label class="field-label" for="so-status">{{ 'ops.filter.status' | t }}</label>
          <select id="so-status" class="ctl" [(ngModel)]="statusFilter" (change)="loadOrders()">
            <option value="">{{ 'ops.filter.allStatuses' | t }}</option>
            @for (s of statuses; track s) {
              <option [value]="s">{{ statusKey(s) | t }}</option>
            }
          </select>
        </div>
        <div class="filter-field">
          <label class="field-label" for="so-priority">{{ 'ops.filter.priority' | t }}</label>
          <select id="so-priority" class="ctl" [(ngModel)]="priorityFilter" (change)="loadOrders()">
            <option value="">{{ 'ops.filter.allPriorities' | t }}</option>
            @for (p of priorities; track p) {
              <option [value]="p">{{ priorityKey(p) | t }}</option>
            }
          </select>
        </div>
        <div class="filter-field filter-field--action">
          <button mat-stroked-button type="button" (click)="loadOrders()">{{ 'ops.action.refresh' | t }}</button>
        </div>
      </div>

      <div class="master-data__table-wrap">
        <div class="table-scroll">
          <table class="master-data__table">
            <thead>
              <tr>
                <th>{{ 'ops.col.orderNo' | t }}</th>
                <th>{{ 'ops.col.externalRef' | t }}</th>
                <th>{{ 'ops.col.customer' | t }}</th>
                <th>{{ 'ops.col.warehouse' | t }}</th>
                <th>{{ 'ops.col.reqDelivery' | t }}</th>
                <th class="num">{{ 'ops.col.totalQty' | t }}</th>
                <th>{{ 'ops.col.priority' | t }}</th>
                <th>{{ 'ops.col.status' | t }}</th>
                <th class="actions-cell">{{ 'common.actions' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (so of orders(); track so.id) {
                <tr>
                  <td><strong>{{ so.orderNumber }}</strong></td>
                  <td class="cell-mono">{{ so.externalReference || '—' }}</td>
                  <td>
                    {{ so.customerName }}
                    <span class="cell-sub">{{ so.customerCode }}</span>
                  </td>
                  <td>{{ so.warehouseName }}</td>
                  <td>{{ so.requestedDeliveryDate ? (so.requestedDeliveryDate | slice: 0 : 10) : '—' }}</td>
                  <td class="num"><strong>{{ so.totalQuantity }}</strong></td>
                  <td><span [class]="priorityClass(so.priority)">{{ priorityKey(so.priority) | t }}</span></td>
                  <td><span [class]="statusClass(so.status)">{{ statusKey(so.status) | t }}</span></td>
                  <td class="actions-cell">
                    @if (so.status === 'Draft') {
                      <button mat-stroked-button color="primary" type="button" (click)="confirm(so.id)">
                        {{ 'ops.action.confirm' | t }}
                      </button>
                      <button mat-stroked-button color="warn" type="button" (click)="cancel(so.id)">
                        {{ 'ops.action.cancel' | t }}
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="empty-cell">{{ 'ops.so.empty' | t }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <app-confirm-dialog
      [open]="pendingCancel() !== null"
      [action]="'cancel'"
      (confirmed)="confirmCancel($event)"
      (cancelled)="pendingCancel.set(null)"
    />
  `,
})
export class SalesOrdersListComponent implements OnInit {
  readonly pendingCancel = signal<string | null>(null);
  private readonly soService = inject(SalesOrderService);
  readonly orders = signal<SalesOrderDto[]>([]);

  readonly statuses = STATUSES;
  readonly priorities = PRIORITIES;

  searchTerm = '';
  statusFilter = '';
  priorityFilter = '';

  ngOnInit(): void {
    this.loadOrders();
  }

  statusKey(status: string): string {
    return 'ops.status.' + status;
  }

  priorityKey(priority: string): string {
    return 'ops.priority.' + priority;
  }

  statusClass(status: string): string {
    switch (status) {
      case 'Shipped':
      case 'Packed':
      case 'Picked':
        return 'badge badge--success';
      case 'Cancelled':
        return 'badge badge--danger';
      case 'Draft':
        return 'badge badge--info';
      default:
        return 'badge badge--gold';
    }
  }

  priorityClass(priority: string): string {
    switch (priority) {
      case 'Critical':
        return 'badge badge--danger';
      case 'High':
        return 'badge badge--warning';
      default:
        return 'badge badge--info';
    }
  }

  loadOrders(): void {
    this.soService
      .getOrders({
        searchTerm: this.searchTerm,
        status: this.statusFilter,
        priority: this.priorityFilter,
      })
      .subscribe({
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
