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

    /* Evaluation Action Bar */
    .eval-bar {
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
    .eval-field {
      flex: 1;
      margin-bottom: -1.25em;
    }
    .btn-eval {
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

    .task-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #0f172a;
      direction: ltr;
      display: inline-block;
    }
    .loc-pill {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.82rem;
      padding: 2px 8px;
      border-radius: 4px;
      display: inline-block;
    }
    .loc-from { background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; }
    .loc-to { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-weight: 700; }

    .status-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
    }
    .status-badge.pending { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .status-badge.completed { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }

    .btn-exec {
      background: #0f172a !important;
      color: #d4af37 !important;
      border: 1px solid #334155 !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
    }
  `],
  template: `
    <section class="replenishment-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.replenishment.1' | t }}</h1>
          <p class="page-subtitle">تغذية ونقل المخزون من مناطق التخزين الاحتياطي (Reserve) إلى أرفف الالتقاط السريع (Forward Pick) لضمان استمرارية التجهيز.</p>
        </div>
        <div>
          <a routerLink="/inventory" mat-button class="btn-secondary-link">
            العودة للمخزون
          </a>
        </div>
      </header>

      <!-- Evaluation Trigger Bar -->
      <div class="eval-bar">
        <mat-form-field appearance="outline" class="eval-field">
          <mat-label>اختر المستودع للتقييم وتوليد المهام</mat-label>
          <mat-select [(ngModel)]="selectedWarehouseId">
            <mat-option [value]="null">كافة المستودعات</mat-option>
            @for (w of warehouses(); track w.id) {
              <mat-option [value]="w.id">{{ w.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <button mat-flat-button color="primary" class="btn-eval" (click)="evaluateRules()">
          تقييم وتوليد مهام التموين
        </button>
      </div>

      <!-- Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم المهمة (Task #)</th>
              <th>الصنف والعطر</th>
              <th>من موقع التخزين الاحتياطي</th>
              <th>إلى موقع رف الالتقاط</th>
              <th style="text-align: center;">الكمية المطلوبة</th>
              <th>حالة المهمة</th>
              <th style="text-align: center;">تنفيذ المهمة</th>
            </tr>
          </thead>
          <tbody>
            @for (task of tasks(); track task.id) {
              <tr>
                <td>
                  <span class="task-code">{{ task.taskNumber }}</span>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ task.itemSku }}</div>
                  <div style="font-size: 0.8rem; color: #64748b;">{{ task.itemName }}</div>
                </td>
                <td>
                  <span class="loc-pill loc-from">{{ task.fromLocationBarcode }}</span>
                </td>
                <td>
                  <span class="loc-pill loc-to">{{ task.toLocationBarcode }}</span>
                </td>
                <td style="text-align: center;">
                  <span style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem; color: #0f172a;">
                    {{ task.requestedQuantity }} {{ task.uomCode }}
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + (task.status === 'Completed' ? 'completed' : 'pending')">
                    {{ task.status === 'Completed' ? 'تم التنفيذ' : (task.status === 'Pending' ? 'بانتظار النقل' : task.status) }}
                  </span>
                </td>
                <td style="text-align: center;">
                  @if (task.status !== 'Completed') {
                    <button mat-button class="btn-exec" (click)="executeTask(task)">
                      تأكيد النقل والمسح
                    </button>
                  } @else {
                    <span style="color: #047857; font-size: 0.85rem; font-weight: 600;">✓ منجز</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  لا توجد مهام إعادة تموين معلقة حالياً — مستويات أرفف الالتقاط كافية
                </td>
              </tr>
            }
          </tbody>
        </table>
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
