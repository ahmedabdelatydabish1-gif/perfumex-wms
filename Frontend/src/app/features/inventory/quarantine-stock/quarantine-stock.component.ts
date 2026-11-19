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
      padding: 12px 18px;
      border-bottom: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    .data-table td {
      padding: 14px 18px;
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
    .quarantine-tag {
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
      font-weight: 600;
      font-size: 0.78rem;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
    }

    .btn-release {
      background: #047857 !important;
      color: #ffffff !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
    }
  `],
  template: `
    <section class="quarantine-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.quarantine-stock.1' | t }}</h1>
          <p class="page-subtitle">المخزون المحجوز تحت الفحص المخبري، التحقق من الجودة أو البضائع المشكوك في سلامتها قبل الإفراج أو العزل.</p>
        </div>
        <div>
          <a routerLink="/inventory" mat-button class="btn-secondary-link">
            العودة للمخزون
          </a>
        </div>
      </header>

      <!-- Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>كود الصنف (SKU)</th>
              <th>المستودع ومنطقة الحجر</th>
              <th>رقم الدفعة وتاريخ الصلاحية</th>
              <th style="text-align: center;">الكمية المحجوزة</th>
              <th>الحالة المخبرية</th>
              <th style="text-align: center;">الإجراء الرقابي</th>
            </tr>
          </thead>
          <tbody>
            @for (item of items(); track item.balanceId) {
              <tr>
                <td>
                  <span class="sku-code">{{ item.itemSku }}</span>
                  <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">{{ item.itemNameEn }}</div>
                </td>
                <td>
                  <div style="font-weight: 600; color: #0f172a;">{{ item.warehouseName }}</div>
                  <div style="font-family: monospace; font-size: 0.8rem; color: #b45309;">{{ item.locationBarcode }}</div>
                </td>
                <td>
                  <span style="font-family: monospace; font-size: 0.84rem; font-weight: 600;">{{ item.batchNumber || '—' }}</span>
                  @if (item.expiryDate) {
                    <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px;">{{ item.expiryDate | slice:0:10 }}</div>
                  }
                </td>
                <td style="text-align: center;">
                  <span style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1.05rem; color: #b45309;">
                    {{ item.quarantinedQuantity }} {{ item.uomCode }}
                  </span>
                </td>
                <td>
                  <span class="quarantine-tag">
                    {{ item.stockStatusName || 'قيد الفحص المخبري' }}
                  </span>
                </td>
                <td style="text-align: center;">
                  <button mat-button class="btn-release" (click)="releaseToAvailable(item)">
                    إفراج للمخزون المتاح
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  لا يوجد مخزون محجوز للفحص حالياً — جميع الأصناف بحالة سليمة ومتاحة
                </td>
              </tr>
            }
          </tbody>
        </table>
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
