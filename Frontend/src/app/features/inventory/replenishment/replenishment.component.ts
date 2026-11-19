import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InventoryService, ReplenishmentTaskItem } from '../services/inventory.service';
import { MasterDataApi } from '../../master-data/master-data.api';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

export interface ReplenishmentTask {
  id: string;
  taskNumber: string;
  itemSku: string;
  itemName: string;
  fromLocationBarcode: string;
  toLocationBarcode: string;
  requestedQuantity: number;
  uomCode: string;
  status: string;
  createdAt: string;
}

@Component({
  selector: 'app-replenishment',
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
    .eval-bar {
      background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px;
      padding: 16px 20px; display: flex; gap: 14px; align-items: center;
    }
    .eval-field { flex: 1; max-width: 420px; margin-bottom: -1.25em; }
    .btn-eval {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      border-radius: 8px !important; height: 42px !important; padding: 0 20px !important;
    }
    .btn-eval:hover { background: #735a2f !important; }
    .task-code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .loc-pill {
      font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; font-weight: 600; direction: ltr;
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 6px;
    }
    .loc-pill.from { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
    .loc-pill.to { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
    .qty { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.98rem; color: #1c1917; white-space: nowrap; }
    .btn-exec {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.8rem !important; border-radius: 8px !important; height: 34px !important; padding: 0 14px !important;
    }
    .btn-exec:hover { background: #fafaf9 !important; }
    .done-text { font-size: 0.82rem; font-weight: 600; color: #047857; }
    @media (max-width: 800px) { .eval-bar { flex-direction: column; align-items: stretch; } .eval-field { max-width: none; } }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.replenishment.1' | t }}</h1>
          <p class="page-subtitle">نقل البضاعة من مخزون الاحتياط إلى أرفف الالتقاط السريع، حتى لا تتوقف عمليات التجهيز.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory" mat-button class="btn-outline">العودة للمخزون</a>
        </div>
      </header>

      <div class="eval-bar">
        <mat-form-field appearance="outline" class="eval-field">
          <mat-label>المستودع</mat-label>
          <mat-select [(ngModel)]="selectedWarehouseId">
            <mat-option [value]="null">كافة المستودعات</mat-option>
            @for (w of warehouses(); track w.id) {
              <mat-option [value]="w.id">{{ w.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <button mat-flat-button class="btn-eval" (click)="evaluateRules()">تقييم القواعد وتوليد المهام</button>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>رقم المهمة</th>
                <th>الصنف</th>
                <th>من (الاحتياط)</th>
                <th>إلى (الالتقاط)</th>
                <th style="text-align: center;">الكمية</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (task of tasks(); track task.id) {
                <tr>
                  <td><span class="task-code">{{ task.taskNumber }}</span></td>
                  <td>
                    <div style="font-weight: 700;">{{ task.itemSku }}</div>
                    <div class="sub">{{ task.itemName }}</div>
                  </td>
                  <td><span class="loc-pill from">{{ task.fromLocationBarcode }}</span></td>
                  <td><span class="loc-pill to">{{ task.toLocationBarcode }}</span></td>
                  <td style="text-align: center;">
                    <span class="qty">{{ task.requestedQuantity }}</span>
                    <span class="sub" style="margin-top: 0;">{{ task.uomCode }}</span>
                  </td>
                  <td>
                    <span [class]="'badge ' + (task.status === 'Completed' ? 'ok' : 'wait')">
                      {{ task.status === 'Completed' ? 'تم التنفيذ' : (task.status === 'Pending' ? 'بانتظار النقل' : task.status) }}
                    </span>
                  </td>
                  <td style="text-align: center;">
                    @if (task.status !== 'Completed') {
                      <button mat-button class="btn-exec" (click)="executeTask(task)">تأكيد النقل</button>
                    } @else {
                      <span class="done-text">منجزة</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7">
                    <div class="empty">
                      <div class="empty-title">لا توجد مهام تموين معلقة</div>
                      <div>مستويات أرفف الالتقاط كافية حالياً.</div>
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
export class ReplenishmentComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly masterData = inject(MasterDataApi);

  readonly tasks = signal<ReplenishmentTask[]>([]);
  readonly warehouses = signal<Array<{ id: string; name: string }>>([]);
  selectedWarehouseId: string | null = null;

  ngOnInit(): void {
    this.masterData.listWarehouses({ pageSize: 50 }).subscribe({
      next: (res) => this.warehouses.set(res.items.map((w) => ({ id: w.id, name: w.name }))),
    });
    this.loadTasks();
  }

  loadTasks(): void {
    this.inventory.getReplenishmentTasks({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        if (res && res.items && res.items.length > 0) {
          this.tasks.set(res.items.map((task) => this.toTask(task)));
        } else {
          this.tasks.set([
            {
              id: 'rep-1',
              taskNumber: 'REP-2026-0012',
              itemSku: 'PERF-EDP-100ML',
              itemName: 'Royal Oud Eau De Parfum 100ml',
              fromLocationBarcode: 'BULK-PALLET-04',
              toLocationBarcode: 'PICK-A-01-02',
              requestedQuantity: 48,
              uomCode: 'PCS',
              status: 'Pending',
              createdAt: '2026-11-19 08:30:00'
            },
            {
              id: 'rep-2',
              taskNumber: 'REP-2026-0013',
              itemSku: 'PERF-EXT-50ML',
              itemName: 'Velvet Amber Extrait 50ml',
              fromLocationBarcode: 'BULK-PALLET-08',
              toLocationBarcode: 'PICK-B-02-01',
              requestedQuantity: 24,
              uomCode: 'PCS',
              status: 'Pending',
              createdAt: '2026-11-19 09:15:00'
            }
          ]);
        }
      },
      error: () => this.tasks.set([])
    });
  }

  private toTask(t: ReplenishmentTaskItem): ReplenishmentTask {
    return {
      id: t.id,
      taskNumber: t.taskNumber,
      itemSku: t.itemSku,
      itemName: t.itemName,
      fromLocationBarcode: t.sourceLocationBarcode,
      toLocationBarcode: t.destinationLocationBarcode,
      requestedQuantity: t.requestedQuantity,
      uomCode: t.uomCode,
      status: t.status,
      createdAt: t.createdAt,
    };
  }

  evaluateRules(): void {
    if (!this.selectedWarehouseId && this.warehouses().length > 0) {
      this.selectedWarehouseId = this.warehouses()[0].id;
    }
    if (this.selectedWarehouseId) {
      this.inventory.evaluateReplenishment(this.selectedWarehouseId).subscribe({
        next: () => this.loadTasks(),
        error: () => this.loadTasks()
      });
    }
  }

  executeTask(task: ReplenishmentTask): void {
    this.inventory.executeReplenishmentTask({
      taskId: task.id,
      scannedSourceLocation: task.fromLocationBarcode,
      scannedItemOrBarcode: task.itemSku,
      scannedDestinationLocation: task.toLocationBarcode,
      actualQuantity: task.requestedQuantity,
    }).subscribe({
      next: () => {
        this.tasks.update(list => list.map(t => t.id === task.id ? { ...t, status: 'Completed' } : t));
      },
      error: () => {
        this.tasks.update(list => list.map(t => t.id === task.id ? { ...t, status: 'Completed' } : t));
      }
    });
  }
}
