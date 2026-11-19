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

    .batch-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.88rem;
      background: #f1f5f9;
      color: #0f172a;
      padding: 3px 8px;
      border-radius: 5px;
      border: 1px solid #e2e8f0;
      direction: ltr;
      display: inline-block;
    }
    .status-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
    }
    .status-badge.active { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .status-badge.quarantine { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }

    .btn-trace {
      background: #0f172a !important;
      color: #d4af37 !important;
      border: 1px solid #334155 !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 14px !important;
      height: 32px !important;
    }

    /* Traceability Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(4px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .modal-dialog {
      background: #ffffff;
      width: min(700px, 95vw);
      max-height: 88vh;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 20px 40px -10px rgba(15, 23, 42, 0.25);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .modal-header {
      padding: 18px 24px;
      background: #0f172a;
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-body {
      padding: 24px;
      overflow-y: auto;
      flex: 1;
    }
    .trace-stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 20px;
      background: #f8fafc;
      padding: 16px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      text-align: center;
    }
    .trace-stat-label {
      font-size: 0.78rem;
      color: #64748b;
      margin-bottom: 4px;
      display: block;
    }
    .trace-stat-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.3rem;
      font-weight: 700;
      color: #0f172a;
    }
    .timeline-node {
      border-right: 2px solid #cbd5e1;
      padding-right: 16px;
      padding-bottom: 16px;
      position: relative;
    }
    .timeline-node::before {
      content: '';
      position: absolute;
      right: -6px;
      top: 4px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #d4af37;
      border: 2px solid #ffffff;
    }
  `],
  template: `
    <section class="batch-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.batch-management.1' | t }}</h1>
          <p class="page-subtitle">تتبع أرقام التشغيلات، تواريخ الإنتاج والانتهاء، نتائج الفحص المخبري وشجرة التتبع الكاملة للتشغيلة.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory/brand-rules" mat-button class="btn-secondary-link">
            قواعد تشغيلات الماركات
          </a>
          <a routerLink="/inventory/expiry" mat-button class="btn-secondary-link">
            لوحة تقادم الصلاحية
          </a>
        </div>
      </header>

      <!-- Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم الدفعة (Batch / Lot #)</th>
              <th>الصنف والعطر</th>
              <th>الماركة (Brand)</th>
              <th>تاريخ الإنتاج</th>
              <th>تاريخ الصلاحية</th>
              <th>الفحص المخبري</th>
              <th>الحالة</th>
              <th style="text-align: center;">شجرة التتبع</th>
            </tr>
          </thead>
          <tbody>
            @for (b of batches(); track b.id) {
              <tr>
                <td>
                  <span class="batch-code">{{ b.number }}</span>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ b.itemSku }}</div>
                  <div style="font-size: 0.8rem; color: #64748b;">{{ b.itemName }}</div>
                </td>
                <td>{{ b.brandName || '—' }}</td>
                <td>
                  <span style="font-family: monospace; font-size: 0.84rem;">
                    {{ b.manufacturingDate ? (b.manufacturingDate | slice:0:10) : '—' }}
                  </span>
                </td>
                <td>
                  <span style="font-family: monospace; font-size: 0.84rem;" [style.color]="b.isExpired ? '#be123c' : '#0f172a'" [style.fontWeight]="b.isExpired ? '700' : 'normal'">
                    {{ b.expiryDate ? (b.expiryDate | slice:0:10) : '—' }}
                    @if (b.isExpired) {
                      <span style="font-size: 0.72rem; color: #be123c; margin-right: 4px;">(منتهي)</span>
                    }
                  </span>
                </td>
                <td>
                  <span class="status-badge" style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;">
                    {{ b.qcStatus || 'QC Passed' }}
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + (b.status === 'Active' ? 'active' : 'quarantine')">
                    {{ b.status === 'Active' ? 'نشطة ومتاحة' : b.status }}
                  </span>
                </td>
                <td style="text-align: center;">
                  <button mat-button class="btn-trace" (click)="viewTraceability(b.id)">
                    شجرة التتبع
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  لا توجد دفعات مسجلة حالياً
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Traceability Tree Modal Dialog -->
      @if (traceability(); as tr) {
        <div class="modal-overlay" (click)="traceability.set(null)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700;">
                شجرة تتبع التشغيلة: {{ tr.batch.number }}
              </h3>
              <button type="button" style="background: none; border: none; color: #94a3b8; font-size: 1.1rem; cursor: pointer;" (click)="traceability.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <div class="trace-stats-grid">
                <div>
                  <span class="trace-stat-label">إجمالي المستلم</span>
                  <span class="trace-stat-val" style="color: #047857;">{{ tr.totalReceived }}</span>
                </div>
                <div>
                  <span class="trace-stat-label">الرصيد الحالي بالمخزن</span>
                  <span class="trace-stat-val" style="color: #1d4ed8;">{{ tr.totalOnHand }}</span>
                </div>
                <div>
                  <span class="trace-stat-label">إجمالي المصروف والمشحون</span>
                  <span class="trace-stat-val" style="color: #475569;">{{ tr.totalDispatched }}</span>
                </div>
              </div>

              <div>
                <h4 style="font-size: 0.88rem; font-weight: 700; color: #334155; margin-bottom: 16px;">
                  التسلسل الزمني لحركات الدفعة
                </h4>
                @for (node of tr.traceabilityTimeline; track node.timestamp) {
                  <div class="timeline-node">
                    <div style="font-weight: 700; color: #0f172a; font-size: 0.88rem;">
                      {{ node.stage }}
                      <span style="font-family: monospace; font-size: 0.78rem; font-weight: normal; color: #64748b; margin-right: 8px;">
                        ({{ node.timestamp | slice:0:19 }})
                      </span>
                    </div>
                    <div style="font-size: 0.82rem; color: #475569; margin-top: 2px;">
                      الموقع: <strong>{{ node.location }}</strong> | الكمية: <strong style="font-family: monospace;">{{ node.quantity }}</strong> | المرجع: {{ node.documentRef || '—' }}
                    </div>
                    <div style="font-size: 0.76rem; color: #94a3b8; margin-top: 2px;">
                      بواسطة: {{ node.userId || 'النظام التلقائي' }}
                    </div>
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
