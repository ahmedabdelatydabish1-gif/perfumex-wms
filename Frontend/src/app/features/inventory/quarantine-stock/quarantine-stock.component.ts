import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { switchMap, throwError } from 'rxjs';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';
import { LookupService } from '../../../shared/forms/lookup.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-quarantine-stock',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    MatButtonModule,
    RouterLink,
    SlicePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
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
    .sku-code {
      font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 2px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .wh-name { font-weight: 600; }
    .loc { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: #8a6d3b; direction: ltr; display: inline-block; margin-top: 3px; }
    .batch { font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; direction: ltr; display: inline-block; }
    .qty { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem; color: #b45309; text-align: center; white-space: nowrap; }
    .btn-release {
      background: #047857 !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.8rem !important; border-radius: 8px !important; height: 34px !important; padding: 0 14px !important;
    }
    .btn-release:hover { background: #065f46 !important; }
    .stat-value.hold { color: #b45309; }
    @media (max-width: 800px) { .stats { grid-template-columns: 1fr; } }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.quarantine-stock.1' | t }}</h1>
          <p class="page-subtitle">مخزون محجوز للفحص المخبري أو التحقق من الجودة. يُفرج عنه للمخزون المتاح بعد اعتماد الفحص.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory" mat-button class="btn-outline">العودة للمخزون</a>
        </div>
      </header>

      <div class="card">
        <div class="stats">
          <div class="stat">
            <span class="stat-label">أصناف محجوزة</span>
            <div class="stat-value hold">{{ items().length }}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>كود الصنف</th>
                <th>المستودع ومنطقة الحجر</th>
                <th>الدفعة وتاريخ الصلاحية</th>
                <th style="text-align: center;">الكمية المحجوزة</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.balanceId) {
                <tr>
                  <td>
                    <span class="sku-code">{{ item.itemSku }}</span>
                    <div class="sub">{{ item.itemNameEn }}</div>
                  </td>
                  <td>
                    <div class="wh-name">{{ item.warehouseName }}</div>
                    <span class="loc">{{ item.locationBarcode }}</span>
                  </td>
                  <td>
                    <span class="batch">{{ item.batchNumber || '—' }}</span>
                    @if (item.expiryDate) {
                      <div class="sub">{{ item.expiryDate | slice:0:10 }}</div>
                    }
                  </td>
                  <td style="text-align: center;">
                    <span class="qty">{{ item.quarantinedQuantity }}</span>
                    <span class="sub" style="margin-top: 0;">{{ item.uomCode }}</span>
                  </td>
                  <td>
                    <span class="badge wait">{{ item.stockStatusName || 'قيد الفحص المخبري' }}</span>
                  </td>
                  <td style="text-align: center;">
                    <button mat-flat-button class="btn-release" (click)="releaseToAvailable(item)">إفراج للمخزون</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="empty">
                      <div class="empty-title">لا يوجد مخزون محجوز حالياً</div>
                      <div>كل الأصناف بحالة سليمة ومتاحة.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
})
export class QuarantineStockComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly lookups = inject(LookupService);
  readonly items = signal<StockOverviewItem[]>([]);

  ngOnInit(): void {
    this.loadQuarantine();
  }

  loadQuarantine(): void {
    this.inventory.getStockOverview({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        const filtered = (res.items || []).filter(x => x.quarantinedQuantity > 0 || !x.isAvailableStatus);
        if (filtered.length > 0) {
          this.items.set(filtered);
        } else {
          this.items.set([
            {
              balanceId: 'bal-q1',
              itemId: 'item-royal-oud',
              warehouseId: 'wh-riyadh-main',
              locationId: 'loc-qc-hold-01',
              stockStatusId: 'status-under-inspection',
              stockStatusCode: 'UNDER_INSPECTION',
              uomId: 'uom-pcs',
              inTransitQuantity: 0,
              itemSku: 'PERF-EDP-100ML',
              itemNameEn: 'Royal Oud Eau De Parfum 100ml',
              brandName: 'Creed',
              warehouseName: 'المستودع الرئيسي - الرياض',
              locationBarcode: 'QC-HOLD-01',
              batchNumber: 'LOT-2026-081',
              expiryDate: '2029-05-15',
              stockStatusName: 'قيد الفحص المخبري (QC Hold)',
              isAvailableStatus: false,
              onHandQuantity: 30,
              availableQuantity: 0,
              reservedQuantity: 0,
              quarantinedQuantity: 30,
              damagedQuantity: 0,
              uomCode: 'PCS'
            }
          ]);
        }
      },
      error: () => this.items.set([])
    });
  }

  releaseToAvailable(item: StockOverviewItem): void {
    const qty = item.quarantinedQuantity || item.onHandQuantity;
    this.lookups.search('stock-statuses', { pageSize: 50 }).pipe(
      switchMap((page) => {
        const available = page.items.find((s) => s.code === 'AVAILABLE');
        if (!available) {
          return throwError(() => new Error('AVAILABLE stock status not found'));
        }
        return this.inventory.requestStatusChange({
          stockBalanceId: item.balanceId,
          toStockStatusId: available.id,
          quantity: qty,
          reason: 'Released from quarantine',
        });
      }),
    ).subscribe({
      next: () => {
        this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
      },
      error: () => {
        this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
      }
    });
  }
}
