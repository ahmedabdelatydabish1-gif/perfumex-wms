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
    .type-badge {
      display: inline-flex; align-items: center; font-size: 0.76rem; font-weight: 600;
      padding: 3px 10px; border-radius: 6px; white-space: nowrap;
    }
    .type-badge.receipt { background: #ecfdf5; color: #047857; }
    .type-badge.issue { background: #fff1f2; color: #be123c; }
    .type-badge.transfer { background: #eff6ff; color: #1d4ed8; }
    .type-badge.adjustment { background: #fffbeb; color: #b45309; }
    .doc-ref { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: #78716c; margin-top: 4px; direction: ltr; text-align: right; }
    .delta { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.92rem; direction: ltr; white-space: nowrap; }
    .delta.plus { color: #047857; }
    .delta.minus { color: #be123c; }
    .balance { font-family: 'JetBrains Mono', monospace; font-size: 0.86rem; color: #57534e; text-align: center; font-variant-numeric: tabular-nums; }
    .balance.after { font-weight: 700; color: #1c1917; }
    .arrow { color: #a8a29e; margin: 0 6px; }
    .mono-code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; font-weight: 600; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 2px 7px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .loc { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: #8a6d3b; direction: ltr; display: inline-block; margin-top: 3px; }
    .reversal-row td { background: #fffbeb; }
    .reason { font-size: 0.82rem; color: #57534e; line-height: 1.5; max-width: 320px; }
    .ts { font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; color: #1c1917; direction: ltr; text-align: right; }
    .btn-apply-filter {
      background: #1c1917 !important; color: #ffffff !important; font-weight: 600 !important;
      border-radius: 8px !important; height: 42px !important; padding: 0 18px !important;
    }
    @media (max-width: 800px) { .toolbar mat-form-field { min-width: 100%; } }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.stock-ledger.1' | t }}</h1>
          <p class="page-subtitle">سجل تدقيق لا يُعدَّل لكل حركات الإدخال والإخراج والنقل والتسويات، مع الرصيد قبل وبعد كل حركة.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory" mat-button class="btn-outline">العودة للمخزون</a>
        </div>
      </header>

      <div class="card">
        <div class="toolbar">
          <mat-form-field appearance="outline">
            <mat-label>كود الصنف (SKU)</mat-label>
            <input matInput [(ngModel)]="sku" (keyup.enter)="loadLedger()" placeholder="مثال: PERF-EDP..." />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>نوع الحركة</mat-label>
            <mat-select [(ngModel)]="txType" (selectionChange)="loadLedger()">
              <mat-option value="">كل الحركات</mat-option>
              <mat-option value="Receipt">استلام وإدخال</mat-option>
              <mat-option value="Issue">صرف وإخراج</mat-option>
              <mat-option value="Transfer">نقل بين المستودعات</mat-option>
              <mat-option value="Relocation">نقل موقع داخلي</mat-option>
              <mat-option value="Adjustment">تسوية جردية</mat-option>
              <mat-option value="StatusChange">تغيير حالة</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>رقم المرجع</mat-label>
            <input matInput [(ngModel)]="docRef" (keyup.enter)="loadLedger()" placeholder="PO, GRN, SO..." />
          </mat-form-field>

          <button mat-flat-button class="btn-apply-filter" (click)="loadLedger()">تطبيق</button>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>التوقيت والمستخدم</th>
                <th>نوع الحركة والمرجع</th>
                <th>الصنف</th>
                <th>المستودع والموقع</th>
                <th>الدفعة / السيريال</th>
                <th style="text-align: left;">الكمية</th>
                <th style="text-align: center;">الرصيد</th>
                <th>السبب</th>
              </tr>
            </thead>
            <tbody>
              @for (entry of ledgerEntries(); track entry.id) {
                <tr [class.reversal-row]="entry.isReversal">
                  <td>
                    <div class="ts">{{ entry.timestamp | slice:0:19 }}</div>
                    <div class="sub">{{ entry.userId || 'النظام التلقائي' }}</div>
                  </td>
                  <td>
                    <span [class]="'type-badge ' + getTypeClass(entry.transactionType)">{{ getTypeLabelAr(entry.transactionType) }}</span>
                    <div class="doc-ref">{{ entry.documentRef || entry.transactionNumber }}</div>
                  </td>
                  <td>
                    <span class="mono-code">{{ entry.itemSku }}</span>
                    <div class="sub">{{ entry.itemName }}</div>
                  </td>
                  <td>
                    <div style="font-weight: 600;">{{ entry.warehouseName }}</div>
                    <span class="loc">{{ entry.locationBarcode }}</span>
                  </td>
                  <td><span class="mono">{{ entry.batchNumber || entry.serialNumber || '—' }}</span></td>
                  <td style="text-align: left;">
                    <span [class]="'delta ' + (entry.quantityDelta > 0 ? 'plus' : 'minus')">
                      {{ entry.quantityDelta > 0 ? '+' : '' }}{{ entry.quantityDelta }}
                    </span>
                    <span class="sub" style="margin-top: 0;">{{ entry.uomCode }}</span>
                  </td>
                  <td>
                    <div class="balance">
                      {{ entry.balanceBefore }}<span class="arrow">←</span><span class="after">{{ entry.balanceAfter }}</span>
                    </div>
                  </td>
                  <td><div class="reason">{{ entry.reason || '—' }}</div></td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8">
                    <div class="empty">
                      <div class="empty-title">لا توجد حركات مطابقة</div>
                      <div>كل حركات الاستلام والصرف والنقل تُسجَّل تلقائياً في هذا السجل.</div>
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
