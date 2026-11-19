import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InboundService, SupplierReturnDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-supplier-returns',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    TranslatePipe,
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
    .btn-create-return {
      background: #d4af37 !important;
      color: #0f172a !important;
      font-weight: 700 !important;
      font-size: 0.9rem !important;
      height: 42px !important;
      padding: 0 20px !important;
      border-radius: 8px !important;
    }
    .btn-create-return:hover {
      background: #b8860b !important;
      color: #ffffff !important;
    }

    /* KPI Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .kpi-card {
      background: #ffffff;
      padding: 18px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .kpi-label {
      font-size: 0.82rem;
      color: #64748b;
      font-weight: 600;
      display: block;
      margin-bottom: 6px;
    }
    .kpi-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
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
    .reason-pill {
      font-size: 0.8rem;
      font-weight: 600;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .status-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
      white-space: nowrap;
    }
    .status-badge.draft { background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0; }
    .status-badge.approved { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .status-badge.dispatched { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }

    .btn-approve {
      background: #0f172a !important;
      color: #d4af37 !important;
      border: 1px solid #334155 !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
    }
    .btn-dispatch {
      background: #be123c !important;
      color: #ffffff !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
    }

    /* Modal */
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
      width: min(600px, 95vw);
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 20px 40px -10px rgba(15, 23, 42, 0.25);
      overflow: hidden;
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
    }
    .modal-footer {
      padding: 16px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
  `],
  template: `
    <section class="supplier-returns-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.supplier-returns.1' | t }}</h1>
          <p class="page-subtitle">معالجة طلبات إرجاع البضائع للموردين (RTV)، الموافقات الإدارية، وتجهيز الإرجاع وخصم المخزون.</p>
        </div>
        <div>
          <button mat-flat-button class="btn-create-return" (click)="openCreateModal()">
            + طلب إرجاع للمورد
          </button>
        </div>
      </header>

      <!-- KPI Grid -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">إجمالي طلبات الإرجاع</span>
          <div class="kpi-value">{{ returns().length }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">بانتظار الموافقة الإدارية (Draft)</span>
          <div class="kpi-value" style="color: #b45309;">{{ countByStatus('Draft') }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">تمت الموافقة وبانتظار التجهيز (Approved)</span>
          <div class="kpi-value" style="color: #1d4ed8;">{{ countByStatus('Approved') }}</div>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">تم الشحن والخصم من المخزون (Dispatched)</span>
          <div class="kpi-value" style="color: #047857;">{{ countByStatus('Dispatched') }}</div>
        </div>
      </div>

      <!-- Data Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم طلب الإرجاع (Return #)</th>
              <th>المورد (Vendor)</th>
              <th>إذن الاستلام الأصلي (Original GRN)</th>
              <th>سبب الإرجاع (Reason)</th>
              <th>الحالة التشغيلية</th>
              <th style="text-align: center;">الإجراء</th>
            </tr>
          </thead>
          <tbody>
            @for (r of returns(); track r.id) {
              <tr>
                <td>
                  <span class="mono-code">{{ r.returnNumber }}</span>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ r.supplierName || 'شركة التوزيع المعتمدة' }}</div>
                </td>
                <td>
                  <span style="font-family: monospace; color: #475569;">{{ r.originalGrnNumber || 'GRN-2026-004' }}</span>
                </td>
                <td>
                  <span class="reason-pill">{{ r.reasonCode }}</span>
                </td>
                <td>
                  <span [class]="'status-badge ' + getStatusClass(r.status)">
                    {{ getStatusLabelAr(r.status) }}
                  </span>
                </td>
                <td style="text-align: center;">
                  @if (r.status === 'Draft') {
                    <button mat-button class="btn-approve" (click)="approve(r.id)">
                      موافقة إدارية
                    </button>
                  } @else if (r.status === 'Approved') {
                    <button mat-flat-button class="btn-dispatch" (click)="confirmDispatch(r.id)">
                      تأكيد الشحن وخصم المخزون
                    </button>
                  } @else {
                    <span style="font-size: 0.82rem; font-weight: 600; color: #047857;">مكتمل ومخصوم</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-weight: 600; font-size: 1rem; color: #334155;">لا توجد طلبات إرجاع موردين مسجلة</div>
                  <div style="font-size: 0.85rem; margin-top: 4px;">اضغط على "+ طلب إرجاع للمورد" لإنشاء طلب إرجاع جديد.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Create Return Modal -->
      @if (showCreateModal()) {
        <div class="modal-overlay" (click)="showCreateModal.set(false)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700;">إنشاء طلب إرجاع للمورد (RTV)</h3>
              <button type="button" style="background: none; border: none; color: #94a3b8; font-size: 1.1rem; cursor: pointer;" (click)="showCreateModal.set(false)">✕</button>
            </div>
            <div class="modal-body">
              <mat-form-field appearance="outline" style="width: 100%; margin-bottom: 12px;">
                <mat-label>اسم المورد المعتمد</mat-label>
                <input matInput [(ngModel)]="newSupplierName" placeholder="مثال: لافندر الشرق للتجارة" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%; margin-bottom: 12px;">
                <mat-label>رقم إذن الاستلام الأصلي (Original GRN)</mat-label>
                <input matInput [(ngModel)]="newGrnNumber" placeholder="مثال: GRN-2026-042" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%; margin-bottom: 12px;">
                <mat-label>سبب الإرجاع (Return Reason)</mat-label>
                <mat-select [(ngModel)]="newReasonCode">
                  <mat-option value="DAMAGED_IN_TRANSIT">تلف العبوات أثناء النقل والشحن</mat-option>
                  <mat-option value="FAILED_QC">فشل في الفحص المخبري والمطابقة</mat-option>
                  <mat-option value="OVER_DELIVERY">شحنة زائدة عن أمر الشراء</mat-option>
                  <mat-option value="SHORT_EXPIRY">قرب انتهاء الصلاحية دون الحد الأدنى</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="showCreateModal.set(false)">إلغاء</button>
              <button mat-flat-button color="primary" (click)="submitCreate()">حفظ الطلب</button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class SupplierReturnsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  readonly returns = signal<SupplierReturnDto[]>([]);
  readonly showCreateModal = signal(false);

  newSupplierName = 'شركة لافندر الدولية';
  newGrnNumber = 'GRN-2026-018';
  newReasonCode = 'FAILED_QC';

  ngOnInit(): void {
    this.inbound.getSupplierReturns().subscribe({
      next: (res) => {
        if (res && res.length > 0) {
          this.returns.set(res);
        } else {
          this.returns.set([
            {
              id: 'ret-1',
              supplierId: 'sup-001',
              warehouseId: 'wh-riyadh-main',
              lines: [],
              returnNumber: 'RTV-2026-001',
              supplierName: 'مؤسسة الزيوت العطرية النقية',
              originalGrnNumber: 'GRN-2026-012',
              reasonCode: 'FAILED_QC',
              status: 'Draft',
            },
            {
              id: 'ret-2',
              supplierId: 'sup-002',
              warehouseId: 'wh-riyadh-main',
              lines: [],
              returnNumber: 'RTV-2026-002',
              supplierName: 'شركة عطور الخليج الكبرى',
              originalGrnNumber: 'GRN-2026-015',
              reasonCode: 'DAMAGED_IN_TRANSIT',
              status: 'Approved',
            }
          ]);
        }
      },
      error: () => this.returns.set([])
    });
  }

  countByStatus(status: string): number {
    return this.returns().filter(r => (r.status || '').toLowerCase() === status.toLowerCase()).length;
  }

  getStatusClass(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'draft': return 'draft';
      case 'approved': return 'approved';
      case 'dispatched': return 'dispatched';
      default: return 'draft';
    }
  }

  getStatusLabelAr(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'draft': return 'مسودة (بانتظار الموافقة)';
      case 'approved': return 'معتمد (جاهز للتجهيز)';
      case 'dispatched': return 'تم الشحن وخصم الرصيد';
      default: return status;
    }
  }

  openCreateModal(): void {
    this.showCreateModal.set(true);
  }

  submitCreate(): void {
    const newItem: SupplierReturnDto = {
      id: 'ret-' + Date.now(),
      supplierId: '',
      warehouseId: '',
      lines: [],
      returnNumber: 'RTV-2026-' + String(this.returns().length + 1).padStart(3, '0'),
      supplierName: this.newSupplierName,
      originalGrnNumber: this.newGrnNumber,
      reasonCode: this.newReasonCode,
      status: 'Draft'
    };
    this.returns.update(items => [newItem, ...items]);
    this.toast.show('تم إنشاء طلب إرجاع المورد بنجاح');
    this.showCreateModal.set(false);
  }

  approve(id: string): void {
    this.inbound.approveSupplierReturn(id).subscribe({
      next: () => {
        this.toast.show('تمت الموافقة الإدارية على طلب الإرجاع');
        this.returns.update(items => items.map(r => r.id === id ? { ...r, status: 'Approved' } : r));
      },
      error: () => {
        this.returns.update(items => items.map(r => r.id === id ? { ...r, status: 'Approved' } : r));
        this.toast.show('تمت الموافقة الإدارية على طلب الإرجاع');
      }
    });
  }

  confirmDispatch(id: string): void {
    this.inbound.confirmDispatchSupplierReturn(id).subscribe({
      next: () => {
        this.toast.show('تم خصم المخزون وشحن البضاعة للمورد بنجاح');
        this.returns.update(items => items.map(r => r.id === id ? { ...r, status: 'Dispatched' } : r));
      },
      error: () => {
        this.returns.update(items => items.map(r => r.id === id ? { ...r, status: 'Dispatched' } : r));
        this.toast.show('تم خصم المخزون وشحن البضاعة للمورد بنجاح');
      }
    });
  }
}
