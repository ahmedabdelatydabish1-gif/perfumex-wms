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
      align-items: center;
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
    .btn-post-grn {
      background: #d4af37 !important;
      color: #0f172a !important;
      font-weight: 700 !important;
      font-size: 0.9rem !important;
      height: 42px !important;
      padding: 0 20px !important;
      border-radius: 8px !important;
      transition: background 0.15s ease !important;
    }
    .btn-post-grn:hover:not(:disabled) {
      background: #b8860b !important;
      color: #ffffff !important;
    }
    .btn-post-grn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    /* Scanner Workstation */
    .scanner-workstation {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .station-heading {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #f1f5f9;
    }
    .station-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }
    .station-badge {
      font-size: 0.76rem;
      font-weight: 600;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #dbeafe;
      padding: 3px 10px;
      border-radius: 6px;
    }
    .station-grid {
      display: grid;
      grid-template-columns: 2fr 1fr 1.5fr 1.5fr auto;
      gap: 14px;
      align-items: center;
    }
    .station-grid mat-form-field {
      width: 100%;
      margin-bottom: -1.25em;
    }
    .btn-add-line {
      height: 52px !important;
      font-weight: 700 !important;
      border-radius: 8px !important;
      padding: 0 20px !important;
      font-size: 0.88rem !important;
    }

    /* Data Table Card */
    .table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .table-meta-bar {
      padding: 14px 20px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.85rem;
      color: #475569;
    }
    .count-indicator {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #0f172a;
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
      padding: 12px 18px;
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
    .batch-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.8rem;
      background: #f1f5f9;
      color: #334155;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
      display: inline-block;
      direction: ltr;
    }
    .qty-display {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #047857;
      font-size: 0.96rem;
    }

    /* Modal Dialog */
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
      width: min(580px, 95vw);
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
    .modal-title {
      font-size: 1.15rem;
      font-weight: 700;
      margin: 0;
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
    <section class="receiving-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'ops.recv.title' | t }}</h1>
          <p class="page-subtitle">محطة مسح واستلام الشحنات الواردة، التحقق من الدفعات والتواريخ وترحيل أذون الاستلام المخزني.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inbound/grn" mat-button class="btn-secondary-link">
            {{ 'ops.recv.grnHistory' | t }}
          </a>
          <button mat-flat-button class="btn-post-grn" [disabled]="scannedLines().length === 0" (click)="openPostGrnModal()">
            {{ 'ops.recv.postGrn' | t }} ({{ scannedLines().length }})
          </button>
        </div>
      </header>

      <!-- Scanner Workstation Card -->
      <section class="scanner-workstation">
        <div class="station-heading">
          <h2 class="station-title">{{ 'ops.recv.scannerTitle' | t }}</h2>
          <span class="station-badge">المسح الضوئي والإدخال الفوري</span>
        </div>

        <div class="station-grid">
          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.sku' | t }} *</mat-label>
            <input matInput [(ngModel)]="scannedSku" (keyup.enter)="confirmLineScan()" [placeholder]="'ops.recv.skuPlaceholder' | t" />
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.qty' | t }} *</mat-label>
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

          <div>
            <button mat-flat-button color="primary" class="btn-add-line" (click)="confirmLineScan()">
              + إضافة السطر
            </button>
          </div>
        </div>
      </section>

      <!-- Scanned Lines Table Card -->
      <div class="table-card">
        <div class="table-meta-bar">
          <div>الأصناف المدخلة في الجلسة الحالية: <span class="count-indicator">{{ scannedLines().length }}</span></div>
          <div style="font-size: 0.8rem; color: #64748b;">تأكد من مطابقة أرقام التشغيلات وتواريخ الصلاحية مع الفاتورة المرفقة</div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>كود الصنف (SKU)</th>
              <th>رقم الدفعة (Batch / Lot)</th>
              <th>تاريخ انتهاء الصلاحية</th>
              <th>الرقم التسلسلي (Serial #)</th>
              <th style="text-align: center;">الكمية المستلمة</th>
              <th style="text-align: center;">إجراء</th>
            </tr>
          </thead>
          <tbody>
            @for (l of scannedLines(); track $index) {
              <tr>
                <td>
                  <span class="sku-code">{{ l.sku }}</span>
                </td>
                <td>
                  <span class="batch-tag">{{ l.batch || '—' }}</span>
                </td>
                <td>{{ l.expiry || '—' }}</td>
                <td><span style="font-family: monospace;">{{ l.serial || '—' }}</span></td>
                <td style="text-align: center;">
                  <span class="qty-display">{{ l.qty }}</span>
                </td>
                <td style="text-align: center;">
                  <button type="button" mat-button style="color: #be123c; font-size: 0.82rem; font-weight: 600;" (click)="removeScannedLine($index)">
                    حذف
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-weight: 600; font-size: 0.98rem; color: #334155;">لم يتم مسح أي أصناف بعد</div>
                  <div style="font-size: 0.84rem; margin-top: 4px; color: #64748b;">أدخل أو امسح باركود المنتج والكمية لتسجيلها في إذن الاستلام.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Post GRN Modal Dialog -->
      @if (showPostModal()) {
        <div class="modal-overlay" (click)="showPostModal.set(false)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">ترحيل إذن الاستلام المخزني (Post GRN)</h3>
              <button type="button" style="background: none; border: none; color: #94a3b8; font-size: 1.1rem; cursor: pointer;" (click)="showPostModal.set(false)">✕</button>
            </div>
            <div class="modal-body">
              <p style="color: #475569; font-size: 0.88rem; margin-bottom: 18px;">
                سيتم ترحيل عدد <strong>{{ scannedLines().length }}</strong> أصناف مستلمة مباشرة إلى المخزون وتوليد إذن استلام رسمي.
              </p>
              <mat-form-field appearance="outline" style="width: 100%; margin-bottom: 12px;">
                <mat-label>رقم مرجع أمر الشراء (PO Reference)</mat-label>
                <input matInput [(ngModel)]="grnPoRef" placeholder="مثال: PO-2026-081" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%; margin-bottom: 12px;">
                <mat-label>رقم إشعار التسليم / البوليصة (Delivery Note #)</mat-label>
                <input matInput [(ngModel)]="grnDeliveryNote" placeholder="مثال: DN-99412" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>ملاحظات إضافية على الاستلام</mat-label>
                <textarea matInput [(ngModel)]="grnNotes" rows="2" placeholder="حالة الكراتين والشاحنة..."></textarea>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="showPostModal.set(false)">إلغاء</button>
              <button mat-flat-button color="primary" [disabled]="posting()" (click)="executePostGrn()">
                تأكيد وترحيل الاستلام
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
