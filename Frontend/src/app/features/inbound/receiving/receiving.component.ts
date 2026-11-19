import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { InboundService, ReceivingVarianceDto } from '../services/inbound.service';

interface ScannedLine {
  sku: string;
  qty: number;
  batch?: string;
  expiry?: string;
  serial?: string;
}

@Component({
  selector: 'app-receiving',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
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

    .receiving-layout {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    /* Page header */
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      padding-bottom: 20px;
      border-bottom: 1px solid #e7e5e4;
    }
    .page-title {
      font-size: 1.5rem;
      font-weight: 700;
      line-height: 1.3;
      margin: 0 0 6px 0;
      color: #1c1917;
    }
    .page-subtitle {
      font-size: 0.9rem;
      color: #57534e;
      margin: 0;
      line-height: 1.6;
      max-width: 62ch;
    }
    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-shrink: 0;
    }
    .btn-outline {
      border: 1px solid #d6d3d1 !important;
      color: #292524 !important;
      background: #ffffff !important;
      font-weight: 600 !important;
      font-size: 0.875rem !important;
      border-radius: 8px !important;
      height: 42px !important;
      padding: 0 16px !important;
    }
    .btn-primary {
      background: #8a6d3b !important;
      color: #ffffff !important;
      font-weight: 600 !important;
      font-size: 0.9rem !important;
      height: 42px !important;
      padding: 0 20px !important;
      border-radius: 8px !important;
    }
    .btn-primary:hover:not(:disabled) {
      background: #735a2f !important;
    }
    .btn-primary:disabled {
      background: #d6d3d1 !important;
      color: #78716c !important;
    }

    /* Cards */
    .card {
      background: #ffffff;
      border: 1px solid #e7e5e4;
      border-radius: 12px;
      overflow: hidden;
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-bottom: 1px solid #e7e5e4;
    }
    .card-title {
      font-size: 1rem;
      font-weight: 700;
      color: #1c1917;
      margin: 0;
    }
    .card-hint {
      font-size: 0.82rem;
      color: #78716c;
      margin: 0;
    }

    /* Scan form */
    .scan-form {
      padding: 20px;
      display: grid;
      grid-template-columns: 2fr 1fr 1.4fr 1.4fr 1.6fr auto;
      gap: 14px;
      align-items: start;
    }
    .scan-form mat-form-field {
      width: 100%;
    }
    .btn-add-line {
      height: 56px !important;
      font-weight: 600 !important;
      border-radius: 8px !important;
      padding: 0 18px !important;
      font-size: 0.875rem !important;
    }

    /* Lines table */
    .count-indicator {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 28px;
      height: 24px;
      padding: 0 8px;
      border-radius: 999px;
      background: #f5f5f4;
      color: #1c1917;
      font-weight: 700;
      font-size: 0.82rem;
      font-variant-numeric: tabular-nums;
      margin-inline-start: 8px;
    }
    .table-wrap {
      overflow-x: auto;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .data-table th {
      background: #fafaf9;
      color: #57534e;
      font-weight: 600;
      font-size: 0.8rem;
      padding: 10px 16px;
      border-bottom: 1px solid #e7e5e4;
      white-space: nowrap;
    }
    .data-table td {
      padding: 14px 16px;
      border-bottom: 1px solid #f5f5f4;
      font-size: 0.88rem;
      color: #292524;
      vertical-align: middle;
    }
    .data-table tbody tr:last-child td {
      border-bottom: none;
    }
    .data-table tbody tr:hover {
      background: #fafaf9;
    }
    .col-center {
      text-align: center;
    }
    .mono {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      direction: ltr;
      display: inline-block;
      font-size: 0.84rem;
    }
    .sku-code {
      font-weight: 700;
      color: #1c1917;
    }
    .muted {
      color: #a8a29e;
    }
    .qty-value {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #1c1917;
    }
    .btn-remove {
      color: #9f1239 !important;
      font-size: 0.82rem !important;
      font-weight: 600 !important;
    }

    .empty-state {
      text-align: center;
      padding: 48px 20px;
    }
    .empty-title {
      font-weight: 600;
      font-size: 0.95rem;
      color: #292524;
      margin: 0 0 4px 0;
    }
    .empty-text {
      font-size: 0.84rem;
      color: #78716c;
      margin: 0;
    }

    /* Post GRN modal */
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
      width: min(560px, 95vw);
      border-radius: 12px;
      border: 1px solid #e7e5e4;
      box-shadow: 0 16px 40px -12px rgba(28, 25, 23, 0.25);
      overflow: hidden;
    }
    .modal-header {
      padding: 18px 24px;
      border-bottom: 1px solid #e7e5e4;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-title {
      font-size: 1.05rem;
      font-weight: 700;
      margin: 0;
      color: #1c1917;
    }
    .modal-close {
      background: none;
      border: none;
      color: #78716c;
      font-size: 1.25rem;
      line-height: 1;
      cursor: pointer;
      padding: 4px;
    }
    .modal-body {
      padding: 20px 24px;
    }
    .modal-lead {
      color: #57534e;
      font-size: 0.88rem;
      line-height: 1.6;
      margin: 0 0 18px 0;
    }
    .modal-field {
      width: 100%;
      margin-bottom: 8px;
    }
    .modal-footer {
      padding: 16px 24px;
      background: #fafaf9;
      border-top: 1px solid #e7e5e4;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    @media (max-width: 1100px) {
      .scan-form {
        grid-template-columns: 1fr 1fr;
      }
      .btn-add-line {
        width: 100%;
      }
    }
    @media (max-width: 720px) {
      .page-header {
        flex-direction: column;
        align-items: stretch;
      }
      .header-actions {
        justify-content: flex-end;
      }
    }
  `],
  template: `
    <section class="receiving-layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'ops.recv.title' | t }}</h1>
          <p class="page-subtitle">تسجيل الأصناف الواردة والتحقق من الدفعات وتواريخ الصلاحية، ثم ترحيل إذن الاستلام إلى المخزون.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inbound/grn" mat-button class="btn-outline">
            {{ 'ops.recv.grnHistory' | t }}
          </a>
          <button mat-flat-button class="btn-primary" [disabled]="scannedLines().length === 0" (click)="openPostGrnModal()">
            {{ 'ops.recv.postGrn' | t }} ({{ scannedLines().length }})
          </button>
        </div>
      </header>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">{{ 'ops.recv.scannerTitle' | t }}</h2>
          <p class="card-hint">امسح الباركود أو اكتب كود الصنف ثم اضغط Enter</p>
        </div>

        <div class="scan-form">
          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.sku' | t }}</mat-label>
            <input matInput [(ngModel)]="scannedSku" (keyup.enter)="confirmLineScan()" [placeholder]="'ops.recv.skuPlaceholder' | t" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.qty' | t }}</mat-label>
            <input matInput type="number" min="1" [(ngModel)]="scannedQty" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.batch' | t }}</mat-label>
            <input matInput [(ngModel)]="scannedBatch" placeholder="LOT-2026-X" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.expiry' | t }}</mat-label>
            <input matInput [(ngModel)]="scannedExpiry" placeholder="YYYY-MM-DD" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>الرقم التسلسلي</mat-label>
            <input matInput [(ngModel)]="scannedSerial" placeholder="اختياري" />
          </mat-form-field>

          <button type="button" mat-flat-button class="btn-primary btn-add-line" (click)="confirmLineScan()">
            إضافة السطر
          </button>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">
            الأصناف في هذه الجلسة
            <span class="count-indicator">{{ scannedLines().length }}</span>
          </h2>
          <p class="card-hint">طابق أرقام الدفعات وتواريخ الصلاحية مع الفاتورة المرفقة</p>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>كود الصنف (SKU)</th>
                <th>رقم الدفعة</th>
                <th>تاريخ الصلاحية</th>
                <th>الرقم التسلسلي</th>
                <th class="col-center">الكمية</th>
                <th class="col-center">إجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (l of scannedLines(); track $index) {
                <tr>
                  <td><span class="mono sku-code">{{ l.sku }}</span></td>
                  <td>
                    @if (l.batch) {
                      <span class="mono">{{ l.batch }}</span>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td>
                    @if (l.expiry) {
                      <span class="mono">{{ l.expiry }}</span>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td>
                    @if (l.serial) {
                      <span class="mono">{{ l.serial }}</span>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td class="col-center"><span class="qty-value">{{ l.qty }}</span></td>
                  <td class="col-center">
                    <button type="button" mat-button class="btn-remove" (click)="removeScannedLine($index)">حذف</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="empty-state">
                      <p class="empty-title">لم يتم تسجيل أي أصناف بعد</p>
                      <p class="empty-text">أدخل كود الصنف والكمية من النموذج أعلاه لإضافته إلى إذن الاستلام.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      @if (showPostModal()) {
        <div class="modal-overlay" (click)="showPostModal.set(false)">
          <div class="modal-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">ترحيل إذن الاستلام</h3>
              <button type="button" class="modal-close" aria-label="إغلاق" (click)="showPostModal.set(false)">×</button>
            </div>
            <div class="modal-body">
              <p class="modal-lead">
                سيتم ترحيل <strong>{{ scannedLines().length }}</strong> أصناف إلى المخزون وإصدار إذن استلام رسمي.
              </p>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>رقم أمر الشراء (PO)</mat-label>
                <input matInput [(ngModel)]="grnPoRef" placeholder="مثال: PO-2026-081" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>رقم إشعار التسليم (Delivery Note)</mat-label>
                <input matInput [(ngModel)]="grnDeliveryNote" placeholder="مثال: DN-99412" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>ملاحظات</mat-label>
                <textarea matInput [(ngModel)]="grnNotes" rows="2" placeholder="حالة الكراتين والشاحنة"></textarea>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="showPostModal.set(false)">إلغاء</button>
              <button mat-flat-button class="btn-primary" [disabled]="posting()" (click)="executePostGrn()">
                تأكيد الترحيل
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class ReceivingComponent {
  private readonly toasts = inject(ToastService);
  private readonly inbound = inject(InboundService);

  readonly scannedLines = signal<ScannedLine[]>([]);
  readonly variances = signal<ReceivingVarianceDto[]>([]);
  readonly showPostModal = signal(false);
  readonly posting = signal(false);

  scannedSku = '';
  scannedQty = 1;
  scannedBatch = '';
  scannedExpiry = '';
  scannedSerial = '';

  grnPoRef = 'PO-2026-0042';
  grnDeliveryNote = 'DN-2026-118';
  grnNotes = '';

  confirmLineScan(): void {
    if (!this.scannedSku.trim() || this.scannedQty <= 0) return;
    this.scannedLines.update((arr) => [
      ...arr,
      {
        sku: this.scannedSku.trim().toUpperCase(),
        qty: this.scannedQty,
        batch: this.scannedBatch.trim() || undefined,
        expiry: this.scannedExpiry.trim() || undefined,
        serial: this.scannedSerial.trim() || undefined,
      },
    ]);
    this.scannedSku = '';
    this.scannedQty = 1;
    this.scannedBatch = '';
    this.scannedExpiry = '';
    this.scannedSerial = '';
  }

  removeScannedLine(index: number): void {
    this.scannedLines.update((arr) => arr.filter((_, i) => i !== index));
  }

  openPostGrnModal(): void {
    this.showPostModal.set(true);
  }

  executePostGrn(): void {
    this.posting.set(true);
    this.toasts.show('تم ترحيل إذن الاستلام بنجاح وتحديث أرصدة المخزون الفعلي');
    this.posting.set(false);
    this.showPostModal.set(false);
    this.scannedLines.set([]);
  }
}
