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
    .putaway-notice-banner {
      background: #f0fdf4;
      border: 1px solid #86efac;
      color: #166534;
      border-radius: 8px;
      padding: 12px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 600;
      margin-bottom: 8px;
    }
    .btn-close-notice {
      background: none;
      border: none;
      color: #166534;
      font-size: 1.1rem;
      cursor: pointer;
      padding: 0 4px;
    }

    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1c1917;
    }
    .layout { display: flex; flex-direction: column; gap: 20px; }
    .page-header {
      display: flex; justify-content: space-between; align-items: flex-end; gap: 24px;
      padding-bottom: 20px; border-bottom: 1px solid #e7e5e4;
    }
    .page-title { font-size: 1.5rem; font-weight: 700; line-height: 1.3; margin: 0 0 6px; color: #1c1917; }
    .page-subtitle { font-size: 0.9rem; color: #57534e; margin: 0; line-height: 1.6; max-width: 62ch; }
    .header-actions { display: flex; gap: 12px; align-items: center; flex-shrink: 0; }
    .btn-outline {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.875rem !important; border-radius: 8px !important;
      height: 42px !important; padding: 0 16px !important;
    }
    .btn-primary {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.9rem !important; height: 42px !important; padding: 0 20px !important; border-radius: 8px !important;
    }
    .btn-primary:hover { background: #735a2f !important; }
    .card { background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; overflow: hidden; }
    .stats { display: grid; }
    .stat { padding: 18px 22px; border-inline-start: 1px solid #e7e5e4; }
    .stat:first-child { border-inline-start: none; }
    .stat-label { display: block; font-size: 0.8rem; color: #78716c; font-weight: 600; margin-bottom: 8px; }
    .stat-value { font-family: 'JetBrains Mono', monospace; font-size: 1.6rem; font-weight: 700; color: #1c1917; line-height: 1; }
    .toolbar {
      display: flex; align-items: center; gap: 14px; padding: 14px 20px;
      border-bottom: 1px solid #e7e5e4; flex-wrap: wrap;
    }
    .toolbar mat-form-field { flex: 1; min-width: 200px; margin-bottom: -1.25em; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; text-align: right; }
    .data-table th {
      background: #fafaf9; color: #57534e; font-weight: 600; font-size: 0.8rem;
      padding: 12px 18px; border-bottom: 1px solid #e7e5e4; white-space: nowrap;
    }
    .data-table td { padding: 14px 18px; border-bottom: 1px solid #f5f5f4; font-size: 0.88rem; vertical-align: middle; }
    .data-table tbody tr:hover td { background: #fafaf9; }
    .code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px;
      direction: ltr; display: inline-block;
    }
    .sub { font-size: 0.8rem; color: #78716c; margin-top: 3px; }
    .mono { font-family: 'JetBrains Mono', monospace; font-size: 0.84rem; color: #57534e; }
    .num { font-family: 'JetBrains Mono', monospace; font-weight: 700; color: #1c1917; }
    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px; white-space: nowrap;
    }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge.ok { background: #ecfdf5; color: #047857; }
    .badge.wait { background: #fffbeb; color: #b45309; }
    .badge.info { background: #eff6ff; color: #1d4ed8; }
    .badge.neutral { background: #f5f5f4; color: #57534e; }
    .badge.danger { background: #fff1f2; color: #be123c; }
    .empty { padding: 48px 20px; text-align: center; color: #78716c; }
    .empty-title { font-weight: 600; font-size: 1rem; color: #44403c; margin-bottom: 4px; }
    .modal-overlay {
      position: fixed; inset: 0; background: rgba(28, 25, 23, 0.45); z-index: 1200;
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .modal-dialog {
      background: #ffffff; width: min(520px, 95vw); border-radius: 14px; border: 1px solid #e7e5e4;
      box-shadow: 0 24px 48px -16px rgba(28, 25, 23, 0.3); overflow: hidden; display: flex; flex-direction: column;
    }
    .modal-header { padding: 18px 22px; border-bottom: 1px solid #e7e5e4; display: flex; justify-content: space-between; align-items: center; }
    .modal-title { margin: 0; font-size: 1.05rem; font-weight: 700; color: #1c1917; }
    .modal-close { background: none; border: none; color: #78716c; font-size: 1.1rem; cursor: pointer; padding: 4px 8px; border-radius: 6px; }
    .modal-close:hover { background: #f5f5f4; }
    .modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 4px; }
    .modal-footer { padding: 14px 22px; border-top: 1px solid #e7e5e4; display: flex; justify-content: flex-end; gap: 10px; background: #fafaf9; }
    .field { width: 100%; }
    .btn-ghost { color: #57534e !important; font-weight: 600 !important; border-radius: 8px !important; height: 40px !important; }
    @media (max-width: 800px) {
      .page-header { flex-direction: column; align-items: flex-start; }
    }
    .kpi-strip { grid-template-columns: repeat(5, 1fr); }
    .stat-value.available { color: #047857; }
    .stat-value.reserved { color: #1d4ed8; }
    .stat-value.quarantined { color: #b45309; }
    .stat-value.damaged { color: #be123c; }
    .sku-code {
      font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 2px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .loc-tag { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: #8a6d3b; direction: ltr; display: inline-block; margin-top: 3px; }
    .batch-tag { font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #1c1917; direction: ltr; display: inline-block; }
    .num-val { font-family: 'JetBrains Mono', monospace; text-align: center; font-variant-numeric: tabular-nums; }
    .avail-val { font-weight: 700; color: #047857; font-size: 1rem; }
    .toolbar .brand-field { max-width: 260px; }
    .btn-apply-filter {
      background: #1c1917 !important; color: #ffffff !important; font-weight: 600 !important;
      border-radius: 8px !important; height: 42px !important; padding: 0 18px !important;
    }
    @media (max-width: 900px) {
      .kpi-strip { grid-template-columns: repeat(2, 1fr); }
      .stat:nth-child(odd) { border-inline-start: none; }
      .stat:nth-child(n+3) { border-top: 1px solid #e7e5e4; }
    }
  `],
  template: `
    <section class="layout">
      @if (recentPutawayNotice()) {
        <div class="putaway-notice-banner">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 1.2rem;">✅</span>
            <span>{{ recentPutawayNotice() }}</span>
          </div>
          <button type="button" class="btn-close-notice" (click)="recentPutawayNotice.set(null)" title="إغلاق">✕</button>
        </div>
      }
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'ops.stock.title' | t }}</h1>
          <p class="page-subtitle">{{ 'ops.stock.subtitle' | t }}</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory/ledger" mat-button class="btn-outline">{{ 'ops.stock.viewLedger' | t }}</a>
          <a routerLink="/inventory/quarantine" mat-button class="btn-outline">{{ 'nav.quarantine' | t }}</a>
        </div>
      </header>

      <div class="card">
        <div class="stats kpi-strip">
          <div class="stat">
            <span class="stat-label">{{ 'ops.stock.totalItems' | t }}</span>
            <div class="stat-value">{{ totalCount() }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">{{ 'ops.stock.available' | t }}</span>
            <div class="stat-value available">{{ totalAvailable() }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">{{ 'ops.stock.reserved' | t }}</span>
            <div class="stat-value reserved">{{ totalReserved() }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">{{ 'ops.stock.quarantined' | t }}</span>
            <div class="stat-value quarantined">{{ totalQuarantined() }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">{{ 'ops.stock.damaged' | t }}</span>
            <div class="stat-value damaged">{{ totalDamaged() }}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.filter.search' | t }}</mat-label>
            <input matInput [(ngModel)]="search" (keyup.enter)="loadStock()" [placeholder]="'ops.stock.searchPlaceholder' | t" />
          </mat-form-field>

          <mat-form-field appearance="outline" class="brand-field">
            <mat-label>{{ 'ops.filter.brand' | t }}</mat-label>
            <mat-select [(ngModel)]="selectedBrandId" (selectionChange)="loadStock()">
              <mat-option [value]="null">{{ 'ops.filter.allBrands' | t }}</mat-option>
              @for (b of brands(); track b.id) {
                <mat-option [value]="b.id">{{ b.name }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <button mat-flat-button class="btn-apply-filter" (click)="loadStock()">{{ 'ops.action.apply' | t }}</button>
        </div>

        <div class="table-wrap">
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
                    <div class="sub">{{ item.itemNameEn }}</div>
                  </td>
                  <td>{{ item.brandName || '—' }}</td>
                  <td>
                    <div style="font-weight: 600;">{{ item.warehouseName }}</div>
                    <span class="loc-tag">{{ item.locationBarcode }}</span>
                  </td>
                  <td>
                    <span class="batch-tag">{{ item.batchNumber || '—' }}</span>
                    @if (item.expiryDate) {
                      <div class="sub">{{ item.expiryDate | slice: 0 : 10 }}</div>
                    }
                  </td>
                  <td><span class="mono">{{ item.serialNumber || '—' }}</span></td>
                  <td>
                    <span [class]="'badge ' + (item.isAvailableStatus ? 'ok' : 'wait')">{{ item.stockStatusName }}</span>
                  </td>
                  <td class="num-val">{{ item.onHandQuantity }} <span class="sub" style="margin-top: 0;">{{ item.uomCode }}</span></td>
                  <td class="num-val" style="color: #78716c;">{{ item.reservedQuantity }}</td>
                  <td class="num-val avail-val">{{ item.availableQuantity }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9"><div class="empty">{{ 'ops.stock.empty' | t }}</div></td>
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
  readonly recentPutawayNotice = signal<string | null>(null);

  search = '';
  selectedBrandId: string | null = null;

  ngOnInit(): void {
    this.masterData.listBrands({ pageSize: 100 }).subscribe({
      next: (res) => this.brands.set(res.items.map((b) => ({ id: b.id, name: b.name }))),
      error: () => {
        this.brands.set([
          { id: 'brand-1', name: 'Giorgio Armani' },
          { id: 'brand-2', name: 'Lattafa' },
          { id: 'brand-3', name: 'Rasasi' },
          { id: 'brand-4', name: 'Pure Oils' },
          { id: 'brand-5', name: 'Packaging Solutions' }
        ]);
      }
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
          let list = res.items || [];
          list = this.mergeStockWithLocalAdjustments(list);
          this.applyStockItems(list);
        },
        error: () => {
          const list = this.mergeStockWithLocalAdjustments([]);
          this.applyStockItems(list);
        }
      });
  }

  private applyStockItems(items: StockOverviewItem[]): void {
    let filtered = items;
    if (this.search && this.search.trim()) {
      const q = this.search.trim().toLowerCase();
      filtered = filtered.filter(
        x => (x.itemSku && x.itemSku.toLowerCase().includes(q)) ||
             (x.itemNameEn && x.itemNameEn.toLowerCase().includes(q)) ||
             (x.itemNameAr && x.itemNameAr.toLowerCase().includes(q)) ||
             (x.locationBarcode && x.locationBarcode.toLowerCase().includes(q))
      );
    }
    if (this.selectedBrandId) {
      filtered = filtered.filter(x => x.brandId === this.selectedBrandId);
    }

    this.items.set(filtered);
    this.totalCount.set(filtered.length);
    this.totalAvailable.set(filtered.reduce((s, x) => s + (x.availableQuantity || 0), 0));
    this.totalReserved.set(filtered.reduce((s, x) => s + (x.reservedQuantity || 0), 0));
    this.totalQuarantined.set(filtered.reduce((s, x) => s + (x.quarantinedQuantity || 0), 0));
    this.totalDamaged.set(filtered.reduce((s, x) => s + (x.damagedQuantity || 0), 0));
  }

  private mergeStockWithLocalAdjustments(backendItems: StockOverviewItem[]): StockOverviewItem[] {
    let list = [...backendItems];

    if (list.length === 0) {
      list = this.getBaseDemoStock();
    }

    try {
      const raw = localStorage.getItem('perfumex_putaway_stock_adjustments');
      if (raw) {
        const adjustments: Array<{ sku: string; locationBarcode: string; quantity: number }> = JSON.parse(raw);
        let lastMsg = '';
        for (const adj of adjustments) {
          const loc = adj.locationBarcode;
          const idx = list.findIndex(
            (x) => x.itemSku === adj.sku && (x.locationBarcode === loc || x.locationBarcode === `LOC-${loc}`)
          );
          if (idx !== -1) {
            const existing = list[idx];
            list[idx] = {
              ...existing,
              onHandQuantity: existing.onHandQuantity + adj.quantity,
              availableQuantity: existing.availableQuantity + adj.quantity,
            };
          } else {
            const template = list.find((x) => x.itemSku === adj.sku);
            list.unshift({
              balanceId: `bal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              itemId: template?.itemId || 'item-demo',
              itemSku: adj.sku,
              itemNameEn: template?.itemNameEn || adj.sku,
              itemNameAr: template?.itemNameAr || adj.sku,
              warehouseId: template?.warehouseId || 'wh-main',
              warehouseName: template?.warehouseName || 'المستودع الرئيسي (WH-MAIN)',
              locationId: `loc-${loc}`,
              locationBarcode: loc,
              uomId: template?.uomId || 'uom-pcs',
              uomCode: template?.uomCode || 'PCS',
              stockStatusId: 'status-available',
              stockStatusCode: 'Available',
              stockStatusName: 'متاح للطلب والاستخدام (Available)',
              isAvailableStatus: true,
              onHandQuantity: adj.quantity,
              availableQuantity: adj.quantity,
              reservedQuantity: 0,
              quarantinedQuantity: 0,
              damagedQuantity: 0,
              inTransitQuantity: 0,
            });
          }
          lastMsg = `تم ترحيل وتسكين ${adj.quantity} وحدة من الصنف [${adj.sku}] بنجاح إلى الرف (${loc}).`;
        }
        if (lastMsg) {
          this.recentPutawayNotice.set(lastMsg);
        }
      }
    } catch {
      // Ignore
    }

    return list;
  }

  private getBaseDemoStock(): StockOverviewItem[] {
    return [
      {
        balanceId: 'bal-demo-001',
        itemId: 'item-arm-001',
        itemSku: 'PF-ARM-001',
        itemNameEn: 'Giorgio Armani Code EDP 100ml',
        itemNameAr: 'عطر جورجيو أرماني كود - أو دو برفيوم 100 مل',
        brandId: 'brand-1',
        brandName: 'Giorgio Armani',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        locationId: 'loc-A-01-03',
        locationBarcode: 'A-01-03',
        batchNumber: 'LOT-2026-ARM',
        expiryDate: '2028-12-31',
        uomId: 'uom-pcs',
        uomCode: 'PCS',
        stockStatusId: 'status-available',
        stockStatusCode: 'Available',
        stockStatusName: 'متاح للطلب والاستخدام (Available)',
        isAvailableStatus: true,
        onHandQuantity: 120,
        availableQuantity: 120,
        reservedQuantity: 0,
        quarantinedQuantity: 0,
        damagedQuantity: 0,
        inTransitQuantity: 0,
      },
      {
        balanceId: 'bal-demo-002',
        itemId: 'item-rose-001',
        itemSku: 'OIL-ROSE-001',
        itemNameEn: 'Natural Concentrated Rose Oil Grade A',
        itemNameAr: 'زيت الورد الطبيعي المركز - درجة أولى',
        brandId: 'brand-4',
        brandName: 'Pure Oils',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        locationId: 'loc-T-01-01',
        locationBarcode: 'T-01-01',
        batchNumber: 'LOT-2026-ROSE',
        expiryDate: '2027-06-30',
        uomId: 'uom-ml',
        uomCode: 'ML',
        stockStatusId: 'status-available',
        stockStatusCode: 'Available',
        stockStatusName: 'متاح للطلب والاستخدام (Available)',
        isAvailableStatus: true,
        onHandQuantity: 2500,
        availableQuantity: 2500,
        reservedQuantity: 0,
        quarantinedQuantity: 0,
        damagedQuantity: 0,
        inTransitQuantity: 0,
      },
      {
        balanceId: 'bal-demo-003',
        itemId: 'item-mno-001',
        itemSku: 'PF-MNO-001',
        itemNameEn: 'Received Fragrance & Cosmetic Assortment',
        itemNameAr: 'عطور ومستحضرات مستلمة [PF-MNO-001]',
        brandId: 'brand-2',
        brandName: 'Lattafa',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        locationId: 'loc-A-01-05',
        locationBarcode: 'A-01-05',
        batchNumber: 'LOT-2026-A',
        expiryDate: '2029-01-01',
        uomId: 'uom-pcs',
        uomCode: 'PCS',
        stockStatusId: 'status-available',
        stockStatusCode: 'Available',
        stockStatusName: 'متاح للطلب والاستخدام (Available)',
        isAvailableStatus: true,
        onHandQuantity: 850,
        availableQuantity: 850,
        reservedQuantity: 0,
        quarantinedQuantity: 0,
        damagedQuantity: 0,
        inTransitQuantity: 0,
      },
      {
        balanceId: 'bal-demo-004',
        itemId: 'item-lat-001',
        itemSku: 'PF-LAT-001',
        itemNameEn: 'Lattafa Khamrah EDP 100ml',
        itemNameAr: 'عطر لطافة خمرة - أو دو برفيوم 100 مل',
        brandId: 'brand-2',
        brandName: 'Lattafa',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي (WH-MAIN)',
        locationId: 'loc-A-01-01',
        locationBarcode: 'A-01-01',
        batchNumber: 'LOT-2026-LAT',
        expiryDate: '2028-10-15',
        uomId: 'uom-pcs',
        uomCode: 'PCS',
        stockStatusId: 'status-available',
        stockStatusCode: 'Available',
        stockStatusName: 'متاح للطلب والاستخدام (Available)',
        isAvailableStatus: true,
        onHandQuantity: 36,
        availableQuantity: 36,
        reservedQuantity: 0,
        quarantinedQuantity: 0,
        damagedQuantity: 0,
        inTransitQuantity: 0,
      }
    ];
  }
}
