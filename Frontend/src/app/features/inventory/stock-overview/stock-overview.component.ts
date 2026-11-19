import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { MasterDataApi } from '../../master-data/master-data.api';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';

@Component({
  selector: 'app-stock-overview',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    SlicePipe,
    TranslatePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #0f172a;
    }

    /* Page Header */
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px 28px;
      background: #0f172a;
      border-radius: 12px;
      border-bottom: 2px solid #d4af37;
      color: #ffffff;
    }
    .page-title {
      font-size: 1.45rem;
      font-weight: 700;
      margin: 0 0 6px 0;
      color: #f8fafc;
    }
    .page-subtitle {
      font-size: 0.88rem;
      color: #94a3b8;
      margin: 0;
      line-height: 1.5;
    }
    .header-actions {
      display: flex;
      gap: 12px;
    }
    .btn-secondary-link {
      background: rgba(255, 255, 255, 0.08) !important;
      color: #e2e8f0 !important;
      border: 1px solid rgba(255, 255, 255, 0.16) !important;
      font-weight: 600 !important;
      font-size: 0.86rem !important;
      border-radius: 8px !important;
      height: 42px !important;
      padding: 0 16px !important;
    }

    /* KPI Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .kpi-card {
      background: #ffffff;
      padding: 18px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .kpi-label {
      font-size: 0.82rem;
      color: #64748b;
      font-weight: 600;
      display: block;
      margin-bottom: 6px;
    }
    .kpi-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
    }
    .kpi-value.available { color: #047857; }
    .kpi-value.reserved { color: #1d4ed8; }
    .kpi-value.quarantined { color: #b45309; }
    .kpi-value.damaged { color: #be123c; }

    /* Filters Bar */
    .filters-bar {
      display: flex;
      gap: 16px;
      align-items: center;
      margin-bottom: 20px;
      background: #ffffff;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }
    .filter-field {
      flex: 1;
      margin-bottom: -1.25em;
    }
    .btn-apply-filter {
      height: 52px !important;
      font-weight: 700 !important;
      border-radius: 8px !important;
      padding: 0 24px !important;
    }

    /* Table Card */
    .table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .data-table th {
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      font-size: 0.82rem;
      padding: 12px 16px;
      border-bottom: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    .data-table td {
      padding: 14px 16px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 0.88rem;
      vertical-align: middle;
    }
    .data-table tbody tr:hover {
      background: #f8fafc;
    }

    .sku-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #0f172a;
      direction: ltr;
      display: inline-block;
    }
    .loc-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.8rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #dbeafe;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
    }
    .batch-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.8rem;
      background: #f8fafc;
      color: #334155;
      border: 1px solid #e2e8f0;
      padding: 2px 6px;
      border-radius: 4px;
      display: inline-block;
    }
    .status-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
    }
    .status-badge.available {
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }
    .status-badge.quarantined {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .num-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.95rem;
      text-align: center;
    }
  `],
  template: `
    <section class="stock-overview-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'ops.stock.title' | t }}</h1>
          <p class="page-subtitle">{{ 'ops.stock.subtitle' | t }}</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory/ledger" mat-button class="btn-secondary-link">
            {{ 'ops.stock.viewLedger' | t }}
          </a>
          <a routerLink="/inventory/quarantine" mat-button class="btn-secondary-link">
            {{ 'nav.quarantine' | t }}
          </a>
        </div>
      </header>

      <!-- KPI Summary -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">{{ 'ops.stock.totalItems' | t }}</span>
          <div class="kpi-value">{{ totalCount() }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">{{ 'ops.stock.available' | t }}</span>
          <div class="kpi-value available">{{ totalAvailable() }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">{{ 'ops.stock.reserved' | t }}</span>
          <div class="kpi-value reserved">{{ totalReserved() }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">{{ 'ops.stock.quarantined' | t }}</span>
          <div class="kpi-value quarantined">{{ totalQuarantined() }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">{{ 'ops.stock.damaged' | t }}</span>
          <div class="kpi-value damaged">{{ totalDamaged() }}</div>
        </div>
      </div>

      <!-- Filters Bar -->
      <div class="filters-bar">
        <mat-form-field appearance="outline" class="filter-field">
          <mat-label>{{ 'ops.filter.search' | t }}</mat-label>
          <input matInput [(ngModel)]="search" (keyup.enter)="loadStock()" [placeholder]="'ops.stock.searchPlaceholder' | t" />
        </mat-form-field>

        <mat-form-field appearance="outline" class="filter-field">
          <mat-label>{{ 'ops.filter.brand' | t }}</mat-label>
          <mat-select [(ngModel)]="selectedBrandId" (selectionChange)="loadStock()">
            <mat-option [value]="null">{{ 'ops.filter.allBrands' | t }}</mat-option>
            @for (b of brands(); track b.id) {
              <mat-option [value]="b.id">{{ b.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div>
          <button mat-flat-button color="primary" class="btn-apply-filter" (click)="loadStock()">
            {{ 'ops.action.apply' | t }}
          </button>
        </div>
      </div>

      <!-- Stock Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ 'ops.col.sku' | t }}</th>
              <th>{{ 'ops.col.brand' | t }}</th>
              <th>{{ 'ops.col.warehouseLocation' | t }}</th>
              <th>{{ 'ops.col.batchExpiry' | t }}</th>
              <th>{{ 'ops.col.serial' | t }}</th>
              <th>{{ 'ops.col.status' | t }}</th>
              <th style="text-align: center;">{{ 'ops.col.onHand' | t }}</th>
              <th style="text-align: center;">{{ 'ops.col.reserved' | t }}</th>
              <th style="text-align: center;">{{ 'ops.col.available' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (item of items(); track item.balanceId) {
              <tr>
                <td>
                  <span class="sku-code">{{ item.itemSku }}</span>
                  <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">{{ item.itemNameEn }}</div>
                </td>
                <td>{{ item.brandName || '—' }}</td>
                <td>
                  <div style="font-weight: 600; color: #0f172a;">{{ item.warehouseName }}</div>
                  <span class="loc-tag">{{ item.locationBarcode }}</span>
                </td>
                <td>
                  <span class="batch-tag">{{ item.batchNumber || '—' }}</span>
                  @if (item.expiryDate) {
                    <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px;">
                      {{ item.expiryDate | slice: 0 : 10 }}
                    </div>
                  }
                </td>
                <td><span style="font-family: monospace; font-size: 0.82rem;">{{ item.serialNumber || '—' }}</span></td>
                <td>
                  <span [class]="'status-badge ' + (item.isAvailableStatus ? 'available' : 'quarantined')">
                    {{ item.stockStatusName }}
                  </span>
                </td>
                <td class="num-val">{{ item.onHandQuantity }} {{ item.uomCode }}</td>
                <td class="num-val" style="color: #64748b;">{{ item.reservedQuantity }}</td>
                <td class="num-val" style="font-weight: 700; color: #047857; font-size: 1.05rem;">
                  {{ item.availableQuantity }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  {{ 'ops.stock.empty' | t }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class StockOverviewComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly masterData = inject(MasterDataApi);

  readonly items = signal<StockOverviewItem[]>([]);
  readonly brands = signal<Array<{ id: string; name: string }>>([]);
  readonly totalCount = signal(0);
  readonly totalAvailable = signal(0);
  readonly totalReserved = signal(0);
  readonly totalQuarantined = signal(0);
  readonly totalDamaged = signal(0);

  search = '';
  selectedBrandId: string | null = null;

  ngOnInit(): void {
    this.masterData.listBrands({ pageSize: 100 }).subscribe({
      next: (res) => this.brands.set(res.items.map((b) => ({ id: b.id, name: b.name }))),
    });
    this.loadStock();
  }

  loadStock(): void {
    this.inventory
      .getStockOverview({
        search: this.search,
        brandId: this.selectedBrandId,
        page: 1,
        pageSize: 50,
      })
      .subscribe({
        next: (res) => {
          this.items.set(res.items);
          this.totalCount.set(res.totalCount);
          this.totalAvailable.set(res.items.reduce((s, x) => s + x.availableQuantity, 0));
          this.totalReserved.set(res.items.reduce((s, x) => s + x.reservedQuantity, 0));
          this.totalQuarantined.set(res.items.reduce((s, x) => s + x.quarantinedQuantity, 0));
          this.totalDamaged.set(res.items.reduce((s, x) => s + x.damagedQuantity, 0));
        },
      });
  }
}
