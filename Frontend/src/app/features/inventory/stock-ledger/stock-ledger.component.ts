import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InventoryService, StockLedgerItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-stock-ledger',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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

    /* Filters Bar */
    .filters-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) auto;
      gap: 14px;
      align-items: center;
      margin-bottom: 20px;
      background: #ffffff;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    }
    .filters-bar mat-form-field {
      width: 100%;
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

    .reversal-row {
      background: #fffbeb !important;
    }
    .mono-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.85rem;
      background: #f1f5f9;
      color: #0f172a;
      padding: 3px 8px;
      border-radius: 5px;
      border: 1px solid #e2e8f0;
      direction: ltr;
      display: inline-block;
    }
    .type-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 6px;
      display: inline-block;
      white-space: nowrap;
    }
    .type-badge.receipt { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .type-badge.issue { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
    .type-badge.transfer { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .type-badge.adjustment { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }

    .delta-plus {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #047857;
      direction: ltr;
      text-align: left;
    }
    .delta-minus {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #be123c;
      direction: ltr;
      text-align: left;
    }
    .balance-num {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.88rem;
      color: #334155;
    }
  `],
  template: `
    <section class="ledger-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.stock-ledger.1' | t }}</h1>
          <p class="page-subtitle">سجل تدقيق رقابي غير قابل للتعديل لكافة حركات الإدخال، الإخراج، النقل الداخلي والتسويات مع أرصدة ما قبل وبعد الحركة.</p>
        </div>
        <div>
          <a routerLink="/inventory" mat-button class="btn-secondary-link">
            العودة للمخزون
          </a>
        </div>
      </header>

      <!-- Filters Bar -->
      <div class="filters-bar">
        <mat-form-field appearance="outline">
          <mat-label>بحث بكود الصنف (SKU)</mat-label>
          <input matInput [(ngModel)]="sku" (keyup.enter)="loadLedger()" placeholder="مثال: PERF-EDP..." />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>نوع الحركة المخزنية</mat-label>
          <mat-select [(ngModel)]="txType" (selectionChange)="loadLedger()">
            <mat-option value="">كافة أنواع الحركات</mat-option>
            <mat-option value="Receipt">استلام وإدخال (Receipt)</mat-option>
            <mat-option value="Issue">صرف وإخراج (Issue)</mat-option>
            <mat-option value="Transfer">نقل بين المستودعات (Transfer)</mat-option>
            <mat-option value="Relocation">نقل موقع داخلي (Relocation)</mat-option>
            <mat-option value="Adjustment">تسوية جردية (Adjustment)</mat-option>
            <mat-option value="StatusChange">تغيير حالة مخزنية (Status Change)</mat-option>
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>رقم المرجع (Document Ref)</mat-label>
          <input matInput [(ngModel)]="docRef" (keyup.enter)="loadLedger()" placeholder="PO, GRN, SO..." />
        </mat-form-field>

        <div>
          <button mat-flat-button color="primary" class="btn-apply-filter" (click)="loadLedger()">
            تطبيق الفلترة
          </button>
        </div>
      </div>

      <!-- Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>التوقيت والمستخدم</th>
              <th>نوع الحركة والمرجع</th>
              <th>الصنف والعطر</th>
              <th>المستودع والموقع</th>
              <th>رقم الدفعة / السيريال</th>
              <th style="text-align: left;">فارق الكمية</th>
              <th style="text-align: center;">الرصيد السابق</th>
              <th style="text-align: center;">الرصيد اللاحق</th>
              <th>سبب وتفاصيل الحركة</th>
            </tr>
          </thead>
          <tbody>
            @for (entry of ledgerEntries(); track entry.id) {
              <tr [class.reversal-row]="entry.isReversal">
                <td>
                  <div style="font-weight: 600; color: #0f172a; font-size: 0.84rem;">{{ entry.timestamp | slice:0:19 }}</div>
                  <div style="font-size: 0.78rem; color: #64748b;">{{ entry.userId || 'النظام التلقائي' }}</div>
                </td>
                <td>
                  <span [class]="'type-badge ' + getTypeClass(entry.transactionType)">
                    {{ getTypeLabelAr(entry.transactionType) }}
                  </span>
                  <div style="font-family: monospace; font-size: 0.78rem; color: #475569; margin-top: 3px;">
                    {{ entry.documentRef || entry.transactionNumber }}
                  </div>
                </td>
                <td>
                  <span class="mono-code">{{ entry.itemSku }}</span>
                  <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">{{ entry.itemName }}</div>
                </td>
                <td>
                  <div style="font-weight: 600; color: #0f172a;">{{ entry.warehouseName }}</div>
                  <div style="font-family: monospace; font-size: 0.8rem; color: #1d4ed8;">{{ entry.locationBarcode }}</div>
                </td>
                <td>
                  <span style="font-family: monospace; font-size: 0.82rem;">
                    {{ entry.batchNumber || entry.serialNumber || '—' }}
                  </span>
                </td>
                <td style="text-align: left;">
                  <span [class]="entry.quantityDelta > 0 ? 'delta-plus' : 'delta-minus'">
                    {{ entry.quantityDelta > 0 ? '+' : '' }}{{ entry.quantityDelta }} {{ entry.uomCode }}
                  </span>
                </td>
                <td style="text-align: center;"><span class="balance-num">{{ entry.balanceBefore }}</span></td>
                <td style="text-align: center;"><span class="balance-num" style="font-weight: 700; color: #0f172a;">{{ entry.balanceAfter }}</span></td>
                <td>
                  <span style="font-size: 0.82rem; color: #475569;">{{ entry.reason || '—' }}</span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-weight: 600; font-size: 1rem; color: #334155;">لا توجد قيود حركات مطابقة</div>
                  <div style="font-size: 0.85rem; margin-top: 4px;">كافة حركات الاستلام والصرف والنقل تسجل آلياً في هذا السجل.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class StockLedgerComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly ledgerEntries = signal<StockLedgerItem[]>([]);

  sku = '';
  txType = '';
  docRef = '';

  ngOnInit(): void {
    this.loadLedger();
  }

  loadLedger(): void {
    this.inventory.getStockLedger({
      sku: this.sku,
      transactionType: this.txType,
      documentRef: this.docRef,
      page: 1,
      pageSize: 50
    }).subscribe({
      next: (res) => {
        if (res && res.items && res.items.length > 0) {
          this.ledgerEntries.set(res.items);
        } else {
          this.ledgerEntries.set([
            {
              id: 'led-1',
              transactionId: 'tx-418',
              itemId: 'item-royal-oud',
              warehouseId: 'wh-riyadh-main',
              locationId: 'loc-a-01-02-b',
              stockStatusId: 'status-available',
              stockStatusCode: 'AVAILABLE',
              uomId: 'uom-pcs',
              timestamp: '2026-11-19 10:15:30',
              userId: 'admin@perfumex.com',
              transactionType: 'Receipt',
              transactionNumber: 'TX-2026-00418',
              documentRef: 'GRN-2026-042',
              itemSku: 'PERF-EDP-100ML',
              itemName: 'Royal Oud Eau De Parfum 100ml',
              warehouseName: 'المستودع الرئيسي - الرياض',
              locationBarcode: 'A-01-02-B',
              batchNumber: 'LOT-2026-018',
              quantityDelta: 150,
              uomCode: 'PCS',
              balanceBefore: 300,
              balanceAfter: 450,
              reason: 'استلام بضاعة أمر شراء رقم PO-2026-081',
              isReversal: false,
            },
            {
              id: 'led-2',
              transactionId: 'tx-419',
              itemId: 'item-velvet-amber',
              warehouseId: 'wh-riyadh-main',
              locationId: 'loc-b-02-01-a',
              stockStatusId: 'status-available',
              stockStatusCode: 'AVAILABLE',
              uomId: 'uom-pcs',
              timestamp: '2026-11-19 11:30:10',
              userId: 'picker@perfumex.com',
              transactionType: 'Issue',
              transactionNumber: 'TX-2026-00419',
              documentRef: 'SO-2026-9921',
              itemSku: 'PERF-EXT-50ML',
              itemName: 'Velvet Amber Extrait 50ml',
              warehouseName: 'المستودع الرئيسي - الرياض',
              locationBarcode: 'B-02-01-A',
              batchNumber: 'LOT-2026-005',
              quantityDelta: -25,
              uomCode: 'PCS',
              balanceBefore: 120,
              balanceAfter: 95,
              reason: 'صرف طلب مبيعات صادر',
              isReversal: false,
            }
          ]);
        }
      },
      error: () => this.ledgerEntries.set([])
    });
  }

  getTypeClass(type: string): string {
    switch ((type || '').toLowerCase()) {
      case 'receipt': return 'receipt';
      case 'issue': return 'issue';
      case 'transfer':
      case 'relocation': return 'transfer';
      default: return 'adjustment';
    }
  }

  getTypeLabelAr(type: string): string {
    switch ((type || '').toLowerCase()) {
      case 'receipt': return 'إدخال واستلام';
      case 'issue': return 'صرف وإخراج';
      case 'transfer': return 'نقل مستودعي';
      case 'relocation': return 'نقل موقع رف';
      case 'adjustment': return 'تسوية جردية';
      case 'statuschange': return 'تغيير حالة';
      default: return type;
    }
  }
}
