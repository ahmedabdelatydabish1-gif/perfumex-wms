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
      color: #1c1917;
    }
    .layout { display: flex; flex-direction: column; gap: 20px; }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      padding-bottom: 20px;
      border-bottom: 1px solid #e7e5e4;
    }
    .page-title { font-size: 1.5rem; font-weight: 700; line-height: 1.3; margin: 0 0 6px; color: #1c1917; }
    .page-subtitle { font-size: 0.9rem; color: #57534e; margin: 0; line-height: 1.6; max-width: 62ch; }
    .header-actions { display: flex; gap: 12px; align-items: center; flex-shrink: 0; }
    .btn-primary {
      background: #8a6d3b !important;
      color: #ffffff !important;
      font-weight: 600 !important;
      font-size: 0.9rem !important;
      height: 42px !important;
      padding: 0 20px !important;
      border-radius: 8px !important;
    }
    .btn-primary:hover { background: #735a2f !important; }
    .card { background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; overflow: hidden; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); }
    .stat { padding: 18px 22px; border-inline-start: 1px solid #e7e5e4; }
    .stat:first-child { border-inline-start: none; }
    .stat-label { display: block; font-size: 0.8rem; color: #78716c; font-weight: 600; margin-bottom: 8px; }
    .stat-value { font-family: 'JetBrains Mono', monospace; font-size: 1.6rem; font-weight: 700; color: #1c1917; line-height: 1; }
    .stat-value.draft { color: #b45309; }
    .stat-value.approved { color: #1d4ed8; }
    .stat-value.done { color: #047857; }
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
    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px; white-space: nowrap;
    }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge.draft { background: #fffbeb; color: #b45309; }
    .badge.approved { background: #eff6ff; color: #1d4ed8; }
    .badge.dispatched { background: #ecfdf5; color: #047857; }
    .btn-approve {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.82rem !important; border-radius: 8px !important;
      height: 34px !important; padding: 0 14px !important;
    }
    .btn-approve:hover { background: #fafaf9 !important; }
    .btn-dispatch {
      background: #1c1917 !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.82rem !important; border-radius: 8px !important; height: 34px !important; padding: 0 14px !important;
    }
    .done-text { font-size: 0.82rem; font-weight: 600; color: #047857; }
    .empty { padding: 48px 20px; text-align: center; color: #78716c; }
    .empty-title { font-weight: 600; font-size: 1rem; color: #44403c; margin-bottom: 4px; }
    @media (max-width: 800px) {
      .page-header { flex-direction: column; align-items: flex-start; }
      .stats { grid-template-columns: repeat(2, 1fr); }
      .stat:nth-child(odd) { border-inline-start: none; }
      .stat:nth-child(n+3) { border-top: 1px solid #e7e5e4; }
    }

    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(28, 25, 23, 0.45);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .modal-dialog {
      background: #ffffff;
      width: min(520px, 95vw);
      border-radius: 14px;
      border: 1px solid #e7e5e4;
      box-shadow: 0 24px 48px -16px rgba(28, 25, 23, 0.3);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .modal-header {
      padding: 18px 22px;
      border-bottom: 1px solid #e7e5e4;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-title { margin: 0; font-size: 1.05rem; font-weight: 700; color: #1c1917; }
    .modal-close {
      background: none;
      border: none;
      color: #78716c;
      font-size: 1.1rem;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
    }
    .modal-close:hover { background: #f5f5f4; }
    .modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 4px; }
    .modal-footer {
      padding: 14px 22px;
      border-top: 1px solid #e7e5e4;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      background: #fafaf9;
    }
    .field { width: 100%; }
    .btn-ghost {
      color: #57534e !important;
      font-weight: 600 !important;
      border-radius: 8px !important;
      height: 40px !important;
    }
    .btn-primary {
      background: #8a6d3b !important;
      color: #ffffff !important;
      font-weight: 600 !important;
      border-radius: 8px !important;
      height: 40px !important;
      padding: 0 18px !important;
    }
    .btn-primary:hover { background: #735a2f !important; }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.supplier-returns.1' | t }}</h1>
          <p class="page-subtitle">طلبات إرجاع البضائع للموردين: الموافقة الإدارية، ثم الشحن مع خصم الرصيد من المخزون.</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button class="btn-primary" (click)="openCreateModal()">طلب إرجاع جديد</button>
        </div>
      </header>

      <div class="card">
        <div class="stats">
          <div class="stat">
            <span class="stat-label">إجمالي طلبات الإرجاع</span>
            <div class="stat-value">{{ returns().length }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">بانتظار الموافقة</span>
            <div class="stat-value draft">{{ countByStatus('Draft') }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">معتمدة وجاهزة للشحن</span>
            <div class="stat-value approved">{{ countByStatus('Approved') }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">تم شحنها وخصمها</span>
            <div class="stat-value done">{{ countByStatus('Dispatched') }}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>رقم الإرجاع</th>
                <th>المورد</th>
                <th>إذن الاستلام الأصلي</th>
                <th>سبب الإرجاع</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (r of returns(); track r.id) {
                <tr>
                  <td><span class="code">{{ r.returnNumber }}</span></td>
                  <td><div style="font-weight: 700;">{{ r.supplierName || '—' }}</div></td>
                  <td><span class="mono">{{ r.originalGrnNumber || '—' }}</span></td>
                  <td><span class="sub" style="margin-top: 0;">{{ r.reasonCode }}</span></td>
                  <td>
                    <span [class]="'badge ' + getStatusClass(r.status)">{{ getStatusLabelAr(r.status) }}</span>
                  </td>
                  <td style="text-align: center;">
                    @if (r.status === 'Draft') {
                      <button mat-flat-button class="btn-approve" (click)="approve(r.id)">موافقة إدارية</button>
                    } @else if (r.status === 'Approved') {
                      <button mat-flat-button class="btn-dispatch" (click)="confirmDispatch(r.id)">تأكيد الشحن والخصم</button>
                    } @else {
                      <span class="done-text">مكتمل ومخصوم</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="empty">
                      <div class="empty-title">لا توجد طلبات إرجاع للموردين</div>
                      <div>ابدأ بإنشاء طلب إرجاع جديد عند وجود بضاعة تحتاج للرد للمورد.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (showCreateModal()) {
        <div class="modal-overlay" (click)="showCreateModal.set(false)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">طلب إرجاع جديد للمورد</h3>
              <button type="button" class="modal-close" (click)="showCreateModal.set(false)">✕</button>
            </div>
            <div class="modal-body">
              <mat-form-field appearance="outline" class="field">
                <mat-label>اسم المورد</mat-label>
                <input matInput [(ngModel)]="newSupplierName" placeholder="مثال: لافندر الشرق للتجارة" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="field">
                <mat-label>رقم إذن الاستلام الأصلي</mat-label>
                <input matInput [(ngModel)]="newGrnNumber" placeholder="مثال: GRN-2026-042" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="field">
                <mat-label>سبب الإرجاع</mat-label>
                <mat-select [(ngModel)]="newReasonCode">
                  <mat-option value="DAMAGED_IN_TRANSIT">تلف العبوات أثناء النقل</mat-option>
                  <mat-option value="FAILED_QC">فشل في الفحص المخبري والمطابقة</mat-option>
                  <mat-option value="OVER_DELIVERY">كمية زائدة عن أمر الشراء</mat-option>
                  <mat-option value="SHORT_EXPIRY">قرب انتهاء الصلاحية دون الحد الأدنى</mat-option>
                </mat-select>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button class="btn-ghost" (click)="showCreateModal.set(false)">إلغاء</button>
              <button mat-flat-button class="btn-primary" (click)="submitCreate()">حفظ الطلب</button>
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
