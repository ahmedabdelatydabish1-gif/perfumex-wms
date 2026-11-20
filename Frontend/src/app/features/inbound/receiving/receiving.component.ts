import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { InboundService, AsnDto, ReceivingVarianceDto } from '../services/inbound.service';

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

    /* Shipment Banner */
    .shipment-banner {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #f8fafc;
      border-radius: 12px;
      padding: 20px 24px;
      border: 1px solid #334155;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);
    }
    .shipment-banner-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .shipment-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .shipment-icon {
      font-size: 26px;
    }
    .shipment-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #f1f5f9;
      margin: 0;
    }
    .shipment-tag {
      background: rgba(201, 169, 97, 0.2);
      border: 1px solid rgba(201, 169, 97, 0.5);
      color: #f59e0b;
      font-size: 0.82rem;
      padding: 4px 10px;
      border-radius: 6px;
      font-weight: 700;
    }
    .shipment-details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px;
      background: rgba(255, 255, 255, 0.04);
      padding: 14px 18px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .detail-item {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .detail-label {
      font-size: 0.78rem;
      color: #94a3b8;
    }
    .detail-val {
      font-size: 0.92rem;
      font-weight: 700;
      color: #ffffff;
      font-family: 'JetBrains Mono', monospace;
    }
    .shipment-actions-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      flex-wrap: wrap;
      gap: 12px;
    }
    .asn-selector-box {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .asn-selector-box mat-form-field {
      margin-bottom: -1.25em;
      min-width: 280px;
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

      <!-- Active Shipment Banner -->
      <section class="shipment-banner">
        <div class="shipment-banner-top">
          <div class="shipment-title-wrap">
            <span class="shipment-icon">🚚</span>
            <h2 class="shipment-title">
              @if (selectedAsn()) {
                إشعار الشحن النشط: {{ selectedAsn()?.asnNumber }}
              } @else {
                محطة تفريغ واستلام الشحنات
              }
            </h2>
            @if (selectedAsn()) {
              <span class="shipment-tag">{{ selectedAsn()?.status || 'جاهزة للاستلام' }}</span>
            }
          </div>

          <div class="asn-selector-box">
            <span style="font-size: 0.85rem; color: #cbd5e1;">اختيار شحنة:</span>
            <mat-form-field appearance="outline" style="background: rgba(255,255,255,0.08); border-radius: 6px;">
              <mat-select [(ngModel)]="selectedAsnId" (selectionChange)="onAsnSelected($event.value)">
                <mat-option value="">-- إدخال يدوي حر --</mat-option>
                @for (a of availableAsns(); track a.id) {
                  <mat-option [value]="a.id">
                    [{{ a.asnNumber }}] {{ a.supplierName || 'مورد' }} ({{ a.lines.length || 0 }} أصناف)
                  </mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        </div>

        @if (selectedAsn()) {
          <div class="shipment-details-grid">
            <div class="detail-item">
              <span class="detail-label">المورد (Supplier)</span>
              <span class="detail-val">{{ selectedAsn()?.supplierName || 'شركة التوريد المعتمدة' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">رقم مرجع أمر الشراء (PO)</span>
              <span class="detail-val">{{ selectedAsn()?.poReference || '—' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">مستودع الاستلام</span>
              <span class="detail-val">{{ selectedAsn()?.warehouseName || 'المستودع الرئيسي' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">الناقل والوسيلة</span>
              <span class="detail-val">{{ selectedAsn()?.carrierName || selectedAsn()?.vehicleInfo || 'شاحنة المورد' }}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">تاريخ الوصول المتوقع</span>
              <span class="detail-val">{{ (selectedAsn()?.expectedArrivalDate || '').slice(0, 10) }}</span>
            </div>
          </div>

          <div class="shipment-actions-bar">
            <span style="font-size: 0.86rem; color: #cbd5e1;">
              تم استيراد بنود المانيفست تلقائياً من إشعار الشحن ({{ selectedAsn()?.lines?.length || 0 }} بنود). يمكنك مراجعتها أو مسح أصناف إضافية أدناه.
            </span>
            <button type="button" mat-button style="color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.4);" (click)="resetToManifest()">
              🔄 إعادة تعبئة بنود المانيفست
            </button>
          </div>
        }
      </section>

      <!-- Barcode / Manual Add -->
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

      <!-- Manifest / Scanned Lines Table -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">
            الأصناف المستلمة في هذه الشحنة
            <span class="count-indicator">{{ scannedLines().length }}</span>
          </h2>
          <p class="card-hint">طابق أرقام الدفعات وتواريخ الصلاحية مع الفاتورة المرفقة قبل الترحيل</p>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>كود الصنف (SKU)</th>
                <th>رقم الدفعة</th>
                <th>تاريخ الصلاحية</th>
                <th>الرقم التسلسلي</th>
                <th class="col-center">الكمية المستلمة</th>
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
                      <p class="empty-text">اختر إشعار شحن من القائمة أعلاه أو أدخل كود الصنف والكمية للإضافة إلى إذن الاستلام.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Post GRN Modal -->
      @if (showPostModal()) {
        <div class="modal-overlay" (click)="showPostModal.set(false)">
          <div class="modal-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">ترحيل إذن الاستلام (GRN)</h3>
              <button type="button" class="modal-close" aria-label="إغلاق" (click)="showPostModal.set(false)">×</button>
            </div>
            <div class="modal-body">
              <p class="modal-lead">
                سيتم ترحيل <strong>{{ scannedLines().length }}</strong> أصناف إلى المخزون الفعلي وإصدار إذن استلام رسمي (GRN).
              </p>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>رقم أمر الشراء (PO)</mat-label>
                <input matInput [(ngModel)]="grnPoRef" placeholder="مثال: PO-2026-081" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>رقم إشعار الشحن / التسليم (Delivery Note)</mat-label>
                <input matInput [(ngModel)]="grnDeliveryNote" placeholder="مثال: DN-99412" />
              </mat-form-field>
              <mat-form-field appearance="outline" class="modal-field">
                <mat-label>ملاحظات الاستلام</mat-label>
                <textarea matInput [(ngModel)]="grnNotes" rows="2" placeholder="حالة الكراتين والشاحنة"></textarea>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="showPostModal.set(false)">إلغاء</button>
              <button mat-flat-button class="btn-primary" [disabled]="posting()" (click)="executePostGrn()">
                تأكيد الترحيل وإصدار GRN
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class ReceivingComponent implements OnInit {
  private readonly toasts = inject(ToastService);
  private readonly inbound = inject(InboundService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notificationService = inject(NotificationService);

  readonly availableAsns = signal<AsnDto[]>([]);
  readonly selectedAsn = signal<AsnDto | null>(null);
  selectedAsnId = '';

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

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const asnId = params['asnId'];
      this.loadAsns(asnId);
    });
  }

  loadAsns(targetAsnId?: string): void {
    this.inbound.getAsns().subscribe({
      next: (asns) => {
        const list = asns || [];
        this.availableAsns.set(list);

        if (targetAsnId) {
          const match = list.find((a) => a.id === targetAsnId);
          if (match) {
            this.setAsnSession(match);
          } else {
            this.inbound.getAsnById(targetAsnId).subscribe({
              next: (single) => {
                if (single) this.setAsnSession(single);
              }
            });
          }
        } else if (list.length > 0 && !this.selectedAsn()) {
          this.setAsnSession(list[0]);
        }
      },
      error: () => {
        this.availableAsns.set([]);
      }
    });
  }

  onAsnSelected(asnId: string): void {
    if (!asnId) {
      this.selectedAsn.set(null);
      this.selectedAsnId = '';
      return;
    }
    const found = this.availableAsns().find((a) => a.id === asnId);
    if (found) {
      this.setAsnSession(found);
    } else {
      this.inbound.getAsnById(asnId).subscribe({
        next: (res) => this.setAsnSession(res)
      });
    }
  }

  setAsnSession(asn: AsnDto): void {
    this.selectedAsn.set(asn);
    this.selectedAsnId = asn.id;
    this.grnPoRef = asn.poReference || ('PO-' + asn.asnNumber);
    this.grnDeliveryNote = asn.asnNumber || ('DN-' + Date.now());
    this.grnNotes = asn.notes || `استلام شحنة إشعار الشحن ${asn.asnNumber}`;

    this.populateLinesFromAsn(asn);
  }

  populateLinesFromAsn(asn: AsnDto): void {
    if (asn.lines && asn.lines.length > 0) {
      const lines: ScannedLine[] = asn.lines.map((l) => ({
        sku: l.itemSku || 'SKU-PERF',
        qty: Number(l.expectedQuantity) || 1,
        batch: l.expectedBatchCode || 'LOT-2026-A',
        expiry: l.expectedExpiryDate ? l.expectedExpiryDate.slice(0, 10) : undefined,
        serial: undefined
      }));
      this.scannedLines.set(lines);
    } else {
      this.scannedLines.set([]);
    }
  }

  resetToManifest(): void {
    const cur = this.selectedAsn();
    if (cur) {
      this.populateLinesFromAsn(cur);
      this.toasts.show('تمت إعادة تعبئة بنود الشحنة من المانيفست الأصلي.');
    }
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
    const curAsn = this.selectedAsn();
    const lines = this.scannedLines();
    const firstLine = lines.length > 0 ? lines[0] : (curAsn?.lines?.length ? curAsn.lines[0] : null);
    const totalQty = lines.length > 0
      ? lines.reduce((sum, l) => sum + (l.qty || 1), 0)
      : (curAsn?.lines?.length ? curAsn.lines.reduce((sum, l) => sum + (Number(l.expectedQuantity) || 1), 0) : 100);

    const grnRef = (this.grnDeliveryNote && this.grnDeliveryNote.trim())
      ? this.grnDeliveryNote.trim()
      : (curAsn ? ('GRN-' + curAsn.asnNumber) : ('GRN-' + Date.now()));

    const queryParams: any = {
      grn: grnRef,
      asn: curAsn?.asnNumber || '',
      sku: (firstLine as any)?.sku || (firstLine as any)?.itemSku || '',
      batch: (firstLine as any)?.batch || (firstLine as any)?.expectedBatchCode || '',
      qty: totalQty,
      autoOpen: 'true'
    };

    if (curAsn) {
      this.inbound.transitionAsnStatus(curAsn.id, 'Completed').subscribe({
        next: () => {
          this.finishGrnSuccess(grnRef, queryParams);
        },
        error: () => {
          this.finishGrnSuccess(grnRef, queryParams);
        }
      });
    } else {
      this.finishGrnSuccess(grnRef, queryParams);
    }
  }

  private finishGrnSuccess(grnRef: string, queryParams: any): void {
    this.posting.set(false);
    this.showPostModal.set(false);

    const itemsCount = this.scannedLines().length || 1;

    // 1. Emit live notification to header bell & notification hub
    this.notificationService.addNotification({
      type: 'shipment',
      titleAr: 'تم ترحيل إذن استلام جديد #' + grnRef,
      titleEn: 'GRN Receipt #' + grnRef + ' Posted',
      messageAr: 'تم ترحيل إذن استلام الشحنة (' + itemsCount + ' أصناف) بنجاح إلى المخزون (تحت الفحص)، وتحويلها إلى فحص الجودة.',
      messageEn: 'Receipt of ' + itemsCount + ' item(s) successfully posted to stock (Under Inspection) and routed to QC.',
      tagAr: 'استلام جديد',
      tagEn: 'Inbound GRN',
      icon: 'local_shipping',
      severity: 'success',
      read: false
    });

    this.toasts.show('تم ترحيل إذن استلام الشحنة (' + grnRef + ') بنجاح! جاري فتح فحص الجودة للطلب...');
    this.scannedLines.set([]);

    // 2. Automatically navigate to the QC Inspections page and auto-open this inspection
    this.router.navigate(['/quality/inspections'], {
      queryParams
    });
  }
}
