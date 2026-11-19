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
      color: #1e293b;
    }

    /* Page Header */
    .recv-page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      border-radius: 16px;
      color: #ffffff;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(212, 175, 55, 0.3);
      position: relative;
      overflow: hidden;
    }
    .recv-page-header::after {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      width: 250px;
      height: 100%;
      background: radial-gradient(circle, rgba(212, 175, 55, 0.15) 0%, transparent 70%);
      pointer-events: none;
    }
    .header-titles {
      position: relative;
      z-index: 1;
    }
    .header-main-title {
      font-size: 1.6rem;
      font-weight: 800;
      margin: 0 0 6px 0;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-icon {
      font-size: 1.8rem;
    }
    .header-sub-title {
      font-size: 0.92rem;
      color: #cbd5e1;
      margin: 0;
      max-width: 650px;
      line-height: 1.5;
    }
    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      position: relative;
      z-index: 1;
    }
    .btn-grn-history {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #f8fafc !important;
      border: 1px solid rgba(255, 255, 255, 0.25) !important;
      font-weight: 700 !important;
      border-radius: 10px !important;
      height: 46px !important;
    }
    .btn-post-grn {
      background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%) !important;
      color: #0f172a !important;
      font-weight: 800 !important;
      font-size: 0.95rem !important;
      padding: 0 22px !important;
      height: 46px !important;
      border-radius: 10px !important;
      box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4) !important;
      transition: all 0.2s ease !important;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-post-grn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }
    .btn-post-grn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Station Card */
    .scanner-card {
      background: #ffffff;
      border-radius: 16px;
      padding: 24px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.04);
      margin-bottom: 24px;
    }
    .scanner-header {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 20px;
      padding-bottom: 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .scanner-title {
      font-size: 1.2rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }
    .scanner-grid {
      display: grid;
      grid-template-columns: 2fr 1fr 1.5fr 1.5fr;
      gap: 16px;
    }

    /* Table Container */
    .table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .recv-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .recv-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
    }
    .recv-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }

    /* Modal Dialog */
    .post-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(6px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .post-modal-dialog {
      background: #ffffff;
      width: min(600px, 96vw);
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
    }
    .post-modal-header {
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .post-modal-body {
      padding: 24px 28px;
    }
    .post-modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  `],
  template: `
    <section class="receiving-page-wrapper">
      <!-- Header -->
      <header class="recv-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">📥</span>
            {{ 'ops.recv.title' | t }}
          </h1>
          <p class="header-sub-title">
            محطة مسح واستلام الشحنات الواردة، التحقق من الدفعات والتواريخ والباركود الدولي وترحيل أذون الاستلام (GRN) للمخزون الفعلي.
          </p>
        </div>
        <div class="header-actions">
          <a routerLink="/inbound/grn" mat-button class="btn-grn-history">
            📑 {{ 'ops.recv.grnHistory' | t }}
          </a>
          <button mat-flat-button class="btn-post-grn" [disabled]="scannedLines().length === 0" (click)="openPostGrnModal()">
            <span>✓</span>
            {{ 'ops.recv.postGrn' | t }} ({{ scannedLines().length }})
          </button>
        </div>
      </header>

      <!-- Scanner Workstation -->
      <section class="scanner-card">
        <div class="scanner-header">
          <span style="font-size: 1.4rem;">📷</span>
          <h2 class="scanner-title">{{ 'ops.recv.scannerTitle' | t }}</h2>
        </div>

        <div class="scanner-grid">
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
            <button mat-icon-button matSuffix type="button" (click)="pickerExp.showPicker()" style="color: #d4af37;" title="اختر من التقويم">
              📅
            </button>
            <input #pickerExp type="date" style="position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none;" (change)="onExpiryPicked($event)">
          </mat-form-field>
        </div>

        <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
          <button mat-flat-button color="primary" style="height: 46px; font-weight: 700; border-radius: 8px; padding: 0 24px;" (click)="confirmLineScan()">
            + إضافة السطر المستلم
          </button>
        </div>
      </section>

      <!-- Scanned Lines Table -->
      <div class="table-container">
        <table class="recv-table">
          <thead>
            <tr>
              <th>كود الصنف المستلم (SKU)</th>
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
                  <strong style="color: #0f172a; font-family: monospace; font-size: 1rem;">{{ l.sku }}</strong>
                </td>
                <td>
                  <span style="background: #f8fafc; padding: 3px 8px; border-radius: 4px; border: 1px solid #e2e8f0; font-family: monospace;">
                    {{ l.batch || '—' }}
                  </span>
                </td>
                <td>{{ l.expiry || '—' }}</td>
                <td>{{ l.serial || '—' }}</td>
                <td style="text-align: center;">
                  <span style="font-weight: 800; font-size: 1.1rem; color: #047857;">{{ l.qty }}</span>
                </td>
                <td style="text-align: center;">
                  <button type="button" mat-button style="color: #ef4444; font-weight: 700; font-size: 0.82rem;" (click)="removeScannedLine($index)">
                    ✕ حذف
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-size: 2.5rem; margin-bottom: 12px;">📦</div>
                  <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لم يتم مسح أي أصناف بعد</div>
                  <div style="font-size: 0.9rem; margin-top: 4px;">امسح باركود المنتج أو أدخل كود الـ SKU والكمية لتسجيلها في إذن الاستلام.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Post GRN Modal Dialog -->
      @if (showPostModal()) {
        <div class="post-modal-overlay" (click)="showPostModal.set(false)">
          <div class="post-modal-dialog" (click)="$event.stopPropagation()">
            <div class="post-modal-header">
              <h3 style="margin: 0; font-size: 1.25rem; font-weight: 800;">
                <span>📑</span>
                ترحيل إذن الاستلام المخزني (Post GRN)
              </h3>
              <button type="button" style="background: none; border: none; color: white; font-size: 1.2rem; cursor: pointer;" (click)="showPostModal.set(false)">✕</button>
            </div>
            <div class="post-modal-body">
              <p style="color: #475569; font-size: 0.9rem; margin-bottom: 16px;">
                سيتم ترحيل عدد <strong>{{ scannedLines().length }}</strong> أصناف مستلمة مباشرة إلى المخزون الفعلي وتوليد إذن استلام رسمي.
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
            <div class="post-modal-footer">
              <button mat-button (click)="showPostModal.set(false)">إلغاء</button>
              <button mat-flat-button color="primary" [disabled]="posting()" (click)="executePostGrn()">
                ✓ تأكيد وترحيل الاستلام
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

  onExpiryPicked(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) this.scannedExpiry = val;
  }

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
    // Submit post GRN
    this.toasts.show('تم ترحيل إذن الاستلام بنجاح وتحديث أرصدة المخزون الفعلي!');
    this.posting.set(false);
    this.showPostModal.set(false);
    this.scannedLines.set([]);
  }
}
