import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { MasterDataApi } from '../../master-data/master-data.api';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';

@Component({
  selector: 'app-stock-overview',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="master-data">
      <header class="master-data__header">
        <div>
          <h1>{{ 'ops.stock.title' | t }}</h1>
          <p class="master-data__hint">{{ 'ops.stock.subtitle' | t }}</p>
        </div>
        <div class="master-data__actions">
          <a routerLink="/inventory/ledger" mat-stroked-button>{{ 'ops.stock.viewLedger' | t }}</a>
          <a routerLink="/inventory/quarantine" mat-stroked-button>{{ 'nav.quarantine' | t }}</a>
        </div>
      </header>

      <div class="kpi-grid">
        <div class="card kpi-card">
          <span class="kpi-card__label">{{ 'ops.stock.totalItems' | t }}</span>
          <span class="kpi-card__value">{{ totalCount() }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-card__label">{{ 'ops.stock.available' | t }}</span>
          <span class="kpi-card__value">{{ totalAvailable() }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-card__label">{{ 'ops.stock.reserved' | t }}</span>
          <span class="kpi-card__value">{{ totalReserved() }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-card__label">{{ 'ops.stock.quarantined' | t }}</span>
          <span class="kpi-card__value">{{ totalQuarantined() }}</span>
        </div>
        <div class="card kpi-card">
          <span class="kpi-card__label">{{ 'ops.stock.damaged' | t }}</span>
          <span class="kpi-card__value">{{ totalDamaged() }}</span>
        </div>
      </div>

      <div class="master-data__filters">
        <div class="filter-field">
          <label class="field-label" for="stock-search">{{ 'ops.filter.search' | t }}</label>
          <input
            id="stock-search"
            class="ctl"
            type="text"
            [(ngModel)]="search"
            (keyup.enter)="loadStock()"
            [placeholder]="'ops.stock.searchPlaceholder' | t"
          />
        </div>
        <div class="filter-field">
          <label class="field-label" for="stock-brand">{{ 'ops.filter.brand' | t }}</label>
          <select id="stock-brand" class="ctl" [(ngModel)]="selectedBrandId" (change)="loadStock()">
            <option [ngValue]="null">{{ 'ops.filter.allBrands' | t }}</option>
            @for (b of brands(); track b.id) {
              <option [ngValue]="b.id">{{ b.name }}</option>
            }
          </select>
        </div>
        <div class="filter-field filter-field--action">
          <button mat-flat-button color="primary" type="button" (click)="loadStock()">{{ 'ops.action.apply' | t }}</button>
        </div>
      </div>

      <div class="master-data__table-wrap">
        <div class="table-scroll">
          <table class="master-data__table">
            <thead>
              <tr>
                <th>{{ 'ops.col.sku' | t }}</th>
                <th>{{ 'ops.col.brand' | t }}</th>
                <th>{{ 'ops.col.warehouseLocation' | t }}</th>
                <th>{{ 'ops.col.batchExpiry' | t }}</th>
                <th>{{ 'ops.col.serial' | t }}</th>
                <th>{{ 'ops.col.status' | t }}</th>
                <th class="num">{{ 'ops.col.onHand' | t }}</th>
                <th class="num">{{ 'ops.col.reserved' | t }}</th>
                <th class="num">{{ 'ops.col.available' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.balanceId) {
                <tr>
                  <td>
                    <strong>{{ item.itemSku }}</strong>
                    <span class="cell-sub">{{ item.itemNameEn }}</span>
                  </td>
                  <td>{{ item.brandName || '—' }}</td>
                  <td>
                    {{ item.warehouseName }}
                    <span class="cell-sub">{{ item.locationBarcode }}</span>
                  </td>
                  <td>
                    {{ item.batchNumber || '—' }}
                    <span class="cell-sub">{{ item.expiryDate ? (item.expiryDate | slice: 0 : 10) : '' }}</span>
                  </td>
                  <td class="cell-mono">{{ item.serialNumber || '—' }}</td>
                  <td><span [class]="badgeClass(item)">{{ item.stockStatusName }}</span></td>
                  <td class="num">{{ item.onHandQuantity }} {{ item.uomCode }}</td>
                  <td class="num">{{ item.reservedQuantity }}</td>
                  <td class="num"><strong>{{ item.availableQuantity }}</strong></td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="empty-cell">{{ 'ops.stock.empty' | t }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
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

  badgeClass(item: StockOverviewItem): string {
    return 'badge ' + (item.isAvailableStatus ? 'badge--success' : 'badge--danger');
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
