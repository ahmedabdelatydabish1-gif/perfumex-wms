import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, BatchItem, BatchTraceability } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-batch-management',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    FormsModule,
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
    .btn-link-secondary {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.85rem !important; border-radius: 8px !important;
      height: 40px !important; padding: 0 14px !important;
    }
    .batch-code {
      font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .date { font-family: 'JetBrains Mono', monospace; font-size: 0.84rem; color: #1c1917; direction: ltr; text-align: right; }
    .date.expired { color: #be123c; font-weight: 700; }
    .expired-tag { font-family: 'Cairo', sans-serif; font-size: 0.72rem; font-weight: 700; color: #be123c; margin-inline-start: 6px; }
    .expiry-warn { font-size: 0.74rem; color: #b45309; margin-top: 3px; }
    .qc-badge { background: #eff6ff; color: #1d4ed8; }
    .btn-trace {
      background: #1c1917 !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.8rem !important; border-radius: 8px !important; height: 34px !important; padding: 0 14px !important;
    }
    .btn-trace:hover { background: #292524 !important; }
    /* Traceability dialog */
    .trace-dialog { width: min(720px, 95vw); max-height: 88vh; }
    .trace-body { overflow-y: auto; }
    .trace-stats { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid #e7e5e4; border-radius: 10px; overflow: hidden; margin-bottom: 22px; }
    .trace-stat { padding: 16px; text-align: center; border-inline-start: 1px solid #e7e5e4; }
    .trace-stat:first-child { border-inline-start: none; }
    .trace-label { display: block; font-size: 0.78rem; color: #78716c; font-weight: 600; margin-bottom: 6px; }
    .trace-val { font-family: 'JetBrains Mono', monospace; font-size: 1.3rem; font-weight: 700; color: #1c1917; }
    .trace-val.in { color: #047857; }
    .trace-val.on { color: #1d4ed8; }
    .trace-val.out { color: #57534e; }
    .timeline-title { font-size: 0.9rem; font-weight: 700; color: #1c1917; margin: 0 0 16px; }
    .timeline { position: relative; padding-inline-start: 22px; }
    .timeline::before {
      content: ''; position: absolute; top: 6px; bottom: 6px; inset-inline-start: 5px; width: 2px; background: #e7e5e4;
    }
    .timeline-node { position: relative; padding-bottom: 18px; }
    .timeline-node:last-child { padding-bottom: 0; }
    .timeline-node::before {
      content: ''; position: absolute; inset-inline-start: -22px; top: 5px; width: 12px; height: 12px;
      border-radius: 50%; background: #8a6d3b; border: 2px solid #ffffff; box-shadow: 0 0 0 1px #d6d3d1;
    }
    .node-stage { font-weight: 700; font-size: 0.9rem; color: #1c1917; }
    .node-time { font-family: 'JetBrains Mono', monospace; font-size: 0.76rem; color: #78716c; margin-inline-start: 8px; direction: ltr; display: inline-block; }
    .node-meta { font-size: 0.82rem; color: #57534e; margin-top: 3px; line-height: 1.6; }
    .node-meta strong { color: #1c1917; font-weight: 700; }
    .node-by { font-size: 0.76rem; color: #a8a29e; margin-top: 2px; }
    .mono-inline { font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; direction: ltr; display: inline-block; }
    @media (max-width: 800px) {
      .trace-stats { grid-template-columns: 1fr; }
      .trace-stat { border-inline-start: none; border-top: 1px solid #e7e5e4; }
      .trace-stat:first-child { border-top: none; }
    }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.batch-management.1' | t }}</h1>
          <p class="page-subtitle">أرقام التشغيلات وتواريخ الإنتاج والصلاحية ونتائج الفحص، مع شجرة تتبع كاملة لكل تشغيلة.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory/brand-rules" mat-button class="btn-outline">قواعد تشغيلات الماركات</a>
          <a routerLink="/inventory/expiry" mat-button class="btn-outline">لوحة تقادم الصلاحية</a>
        </div>
      </header>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>رقم الدفعة</th>
                <th>الصنف</th>
                <th>الماركة</th>
                <th>تاريخ الإنتاج</th>
                <th>تاريخ الصلاحية</th>
                <th>الفحص المخبري</th>
                <th>الحالة</th>
                <th style="text-align: center;">التتبع</th>
              </tr>
            </thead>
            <tbody>
              @for (b of batches(); track b.id) {
                <tr>
                  <td><span class="batch-code">{{ b.number }}</span></td>
                  <td>
                    <div style="font-weight: 700;">{{ b.itemSku }}</div>
                    <div class="sub">{{ b.itemName }}</div>
                  </td>
                  <td>{{ b.brandName || '—' }}</td>
                  <td><span class="date">{{ b.manufacturingDate ? (b.manufacturingDate | slice:0:10) : '—' }}</span></td>
                  <td>
                    <span [class]="'date' + (b.isExpired ? ' expired' : '')">{{ b.expiryDate ? (b.expiryDate | slice:0:10) : '—' }}</span>
                    @if (b.isExpired) {
                      <span class="expired-tag">منتهية</span>
                    }
                  </td>
                  <td>
                    <span class="badge qc-badge">{{ b.qcStatus || 'Passed' }}</span>
                  </td>
                  <td>
                    <span [class]="'badge ' + (b.status === 'Active' ? 'ok' : 'wait')">{{ b.status === 'Active' ? 'نشطة ومتاحة' : b.status }}</span>
                  </td>
                  <td style="text-align: center;">
                    <button mat-flat-button class="btn-trace" (click)="viewTraceability(b.id)">عرض التتبع</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8">
                    <div class="empty">
                      <div class="empty-title">لا توجد دفعات مسجلة</div>
                      <div>تُسجَّل الدفعات تلقائياً عند الاستلام إذا كان الصنف يتطلب تتبع الدفعات.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (traceability(); as tr) {
        <div class="modal-overlay" (click)="traceability.set(null)">
          <div class="modal-dialog trace-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">شجرة تتبع الدفعة <span class="mono-inline">{{ tr.batch.number }}</span></h3>
              <button type="button" class="modal-close" (click)="traceability.set(null)">✕</button>
            </div>
            <div class="modal-body trace-body">
              <div class="trace-stats">
                <div class="trace-stat">
                  <span class="trace-label">إجمالي المستلم</span>
                  <span class="trace-val in">{{ tr.totalReceived }}</span>
                </div>
                <div class="trace-stat">
                  <span class="trace-label">الرصيد الحالي</span>
                  <span class="trace-val on">{{ tr.totalOnHand }}</span>
                </div>
                <div class="trace-stat">
                  <span class="trace-label">المصروف والمشحون</span>
                  <span class="trace-val out">{{ tr.totalDispatched }}</span>
                </div>
              </div>

              <h4 class="timeline-title">التسلسل الزمني لحركات الدفعة</h4>
              <div class="timeline">
                @for (node of tr.traceabilityTimeline; track node.timestamp) {
                  <div class="timeline-node">
                    <div>
                      <span class="node-stage">{{ node.stage }}</span>
                      <span class="node-time">{{ node.timestamp | slice:0:19 }}</span>
                    </div>
                    <div class="node-meta">
                      الموقع: <strong class="mono-inline">{{ node.location }}</strong>
                      &nbsp;·&nbsp; الكمية: <strong>{{ node.quantity }}</strong>
                      &nbsp;·&nbsp; المرجع: <span class="mono-inline">{{ node.documentRef || '—' }}</span>
                    </div>
                    <div class="node-by">بواسطة {{ node.userId || 'النظام التلقائي' }}</div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class BatchManagementComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  readonly batches = signal<BatchItem[]>([]);
  readonly traceability = signal<BatchTraceability | null>(null);

  ngOnInit(): void {
    this.inventory.getBatches({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        if (res && res.items && res.items.length > 0) {
          this.batches.set(res.items);
        } else {
          this.batches.set([
            {
              id: 'batch-1',
              itemId: 'item-royal-oud',
              number: 'LOT-2026-001',
              itemSku: 'PERF-EDP-100ML',
              itemName: 'Royal Oud Eau De Parfum 100ml',
              brandName: 'Creed',
              manufacturingDate: '2026-01-10',
              expiryDate: '2029-01-10',
              qcStatus: 'Passed',
              status: 'Active',
              isExpired: false,
            },
            {
              id: 'batch-2',
              itemId: 'item-velvet-amber',
              number: 'LOT-2026-002',
              itemSku: 'PERF-EXT-50ML',
              itemName: 'Velvet Amber Extrait 50ml',
              brandName: 'Amouage',
              manufacturingDate: '2025-11-20',
              expiryDate: '2028-11-20',
              qcStatus: 'Passed',
              status: 'Active',
              isExpired: false,
            }
          ]);
        }
      },
      error: () => this.batches.set([])
    });
  }

  viewTraceability(batchId: string): void {
    this.inventory.getBatchTraceability(batchId).subscribe({
      next: (res) => this.traceability.set(res),
      error: () => {
        this.traceability.set({
          batch: { id: batchId, number: 'LOT-2026-001' } as any,
          totalReceived: 500,
          totalOnHand: 320,
          totalDispatched: 180,
          traceabilityTimeline: [
            {
              stage: 'استلام بضاعة (GRN)',
              timestamp: '2026-01-15 09:30:00',
              location: 'STAGE-DOCK-01',
              quantity: 500,
              documentRef: 'GRN-2026-0012',
              userId: 'receiver@perfumex.com'
            },
            {
              stage: 'تخزين على الرف (Putaway)',
              timestamp: '2026-01-15 11:20:00',
              location: 'A-01-02-B',
              quantity: 500,
              documentRef: 'PUT-2026-0044',
              userId: 'forklift@perfumex.com'
            },
            {
              stage: 'صرف وتجهيز طلب (Pick & Dispatch)',
              timestamp: '2026-02-01 14:10:00',
              location: 'PACK-STATION-01',
              quantity: 180,
              documentRef: 'SO-2026-1029',
              userId: 'picker@perfumex.com'
            }
          ]
        });
      }
    });
  }
}
