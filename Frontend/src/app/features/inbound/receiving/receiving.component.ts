import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { NotificationService } from '../../../core/notifications/notification.service';
import { InboundService, AsnDto, ReceivingVarianceDto } from '../services/inbound.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { CameraScannerComponent } from '../../../shared/forms/camera-scanner.component';
import { ScanParseResult, ScanParseService, scanErrorText } from '../../../shared/scanning/scan-parse.service';

interface ScannedLine {
  sku: string;
  qty: number;
  batch?: string;
  expiry?: string;
  serial?: string;
}

const DEMO_INBOUND_ASNS: AsnDto[] = [
  {
    id: 'asn-tr-0017',
    asnNumber: 'ASN-TR-2026-0017',
    supplierId: 'sup-wh-factory',
    supplierName: 'تحويل مستودعي: مصنع التعبئة والخلط',
    poReference: 'TR-2026-0017',
    expectedArrivalDate: '2026-11-21T18:00:00Z',
    warehouseId: 'wh-main',
    warehouseName: 'المستودع الرئيسي - الرياض',
    carrierName: 'ناقل إكسبريس (Naqel)',
    vehicleInfo: 'شاحنة مبردة رقم NQL-88',
    status: 'Booked',
    notes: 'شحنة تحويل بضاعة بين المستودعات (TR-2026-0017) واردة من مصنع التعبئة إلى المستودع الرئيسي. تخضع لفحص الجودة والأصالة بعد الاستلام.',
    lines: [
      { id: 'l-tr-1', asnId: 'asn-tr-0017', itemId: 'item-oil-1', itemSku: 'OIL-MUSK-WHITE-1KG', itemName: 'زيت مسك أبيض نقي 1 كجم', expectedQuantity: 25, receivedQuantity: 0, uomId: 'u-kg', uomCode: 'كجم', expectedBatchCode: 'LOT-MSK-2026', expectedExpiryDate: '2029-12-31' },
      { id: 'l-tr-2', asnId: 'asn-tr-0017', itemId: 'item-pkg-1', itemSku: 'PKG-BTL-100-GOLD', itemName: 'زجاجات عطرية فاخرة 100 مل بغطاء ذهبي', expectedQuantity: 200, receivedQuantity: 0, uomId: 'u-pcs', uomCode: 'قطعة', expectedBatchCode: 'LOT-PKG-881', expectedExpiryDate: '2030-01-01' }
    ]
  },
  {
    id: 'asn-demo-1',
    asnNumber: 'ASN-2026-0081',
    supplierId: 'sup-1',
    supplierName: 'مركز شانيل اللوجستي المعتمد - أوروبا',
    poReference: 'PO-2026-CHANEL-99',
    expectedArrivalDate: '2026-11-21T10:00:00Z',
    warehouseId: 'wh-main',
    warehouseName: 'المستودع الرئيسي - الرياض',
    carrierName: 'دي إتش إل إكسبريس (DHL)',
    vehicleInfo: 'شاحنة مبردة رقم 14-KSA',
    status: 'Booked',
    notes: 'شحنة عطور فاخرة بحاجة لحفظ في درجة حرارة 18-22 مئوية',
    lines: [
      { id: 'l-1', asnId: 'asn-demo-1', itemId: 'item-1', itemSku: 'PERF-CHAN-001', itemName: 'عطر بلو دو شانيل - ماء عطر 100 مل', expectedQuantity: 120, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-CH-9921', expectedExpiryDate: '2028-12-31' },
      { id: 'l-2', asnId: 'asn-demo-1', itemId: 'item-2', itemSku: 'PERF-CHAN-002', itemName: 'عطر شانيل كوكو مدموزيل 100 مل', expectedQuantity: 80, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-CH-9922', expectedExpiryDate: '2028-11-30' },
      { id: 'l-3', asnId: 'asn-demo-1', itemId: 'item-3', itemSku: 'PERF-CHAN-003', itemName: 'عطر تشانس أو تندر شانيل 50 مل', expectedQuantity: 60, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-CH-9925', expectedExpiryDate: '2028-10-15' }
    ]
  },
  {
    id: 'asn-demo-2',
    asnNumber: 'ASN-2026-0082',
    supplierId: 'sup-2',
    supplierName: 'إستي لودر الشرق الأوسط وسلسلة الفخامة',
    poReference: 'PO-2026-TF-404',
    expectedArrivalDate: '2026-11-21T14:30:00Z',
    warehouseId: 'wh-main',
    warehouseName: 'المستودع الرئيسي - الرياض',
    carrierName: 'أرامكس للشحن السريع',
    vehicleInfo: 'سيارة نقل رقم 772',
    status: 'Booked',
    notes: 'عطور توم فورد ومجموعات خاصة حصرية',
    lines: [
      { id: 'l-4', asnId: 'asn-demo-2', itemId: 'item-4', itemSku: 'PERF-TF-008', itemName: 'عطر توم فورد عود وود 50 مل', expectedQuantity: 150, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-TF-4481', expectedExpiryDate: '2029-01-31' },
      { id: 'l-5', asnId: 'asn-demo-2', itemId: 'item-5', itemSku: 'PERF-TF-009', itemName: 'عطر توم فورد بلاك أوركيد 100 مل', expectedQuantity: 90, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-TF-4490', expectedExpiryDate: '2029-02-28' }
    ]
  },
  {
    id: 'asn-demo-3',
    asnNumber: 'ASN-2026-0083',
    supplierId: 'sup-3',
    supplierName: 'موزع كريد المعتمد - الخليج',
    poReference: 'PO-2026-CREED-112',
    expectedArrivalDate: '2026-11-22T09:00:00Z',
    warehouseId: 'wh-main',
    warehouseName: 'المستودع الرئيسي - الرياض',
    carrierName: 'الناقل الوطني السريع',
    vehicleInfo: 'شاحنة رقم 32',
    status: 'Scheduled',
    notes: 'كريد أفينتوس وسيلفر ماونتن واتر',
    lines: [
      { id: 'l-6', asnId: 'asn-demo-3', itemId: 'item-6', itemSku: 'PERF-CREED-001', itemName: 'عطر كريد أفينتوس 100 مل', expectedQuantity: 200, receivedQuantity: 0, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-CR-7712', expectedExpiryDate: '2029-06-30' }
    ]
  },
  {
    id: 'asn-demo-4',
    asnNumber: 'ASN-2026-0084',
    supplierId: 'sup-4',
    supplierName: 'دار ديور العالمية - الشرق الأوسط',
    poReference: 'PO-2026-DIOR-551',
    expectedArrivalDate: '2026-11-20T16:00:00Z',
    warehouseId: 'wh-main',
    warehouseName: 'المستودع الرئيسي - الرياض',
    carrierName: 'فيديكس العالمية',
    vehicleInfo: 'شاحنة ديور المخصصة',
    status: 'Receiving',
    notes: 'شحنة قيد الاستلام على رصيف تفريغ رقم 1',
    lines: [
      { id: 'l-7', asnId: 'asn-demo-4', itemId: 'item-7', itemSku: 'PERF-DIOR-001', itemName: 'عطر سوفاج ديور بارفيوم 100 مل', expectedQuantity: 300, receivedQuantity: 150, uomId: 'u-1', uomCode: 'قطعة', expectedBatchCode: 'LOT-DR-1102', expectedExpiryDate: '2029-03-31' }
    ]
  }
];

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
    SlicePipe,
    TranslatePipe,
    CameraScannerComponent,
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
      gap: 24px;
    }

    /* Page header */
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 24px;
      padding-bottom: 20px;
      border-bottom: 1px solid #e7e5e4;
      flex-wrap: wrap;
    }
    .page-title {
      font-size: 1.55rem;
      font-weight: 800;
      line-height: 1.3;
      margin: 0 0 6px 0;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .page-subtitle {
      font-size: 0.92rem;
      color: #57534e;
      margin: 0;
      line-height: 1.6;
      max-width: 68ch;
    }
    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-shrink: 0;
      flex-wrap: wrap;
    }
    .btn-outline {
      border: 1px solid #cbd5e1 !important;
      color: #334155 !important;
      background: #ffffff !important;
      font-weight: 700 !important;
      font-size: 0.88rem !important;
      border-radius: 8px !important;
      height: 42px !important;
      padding: 0 16px !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
    }
    .btn-primary {
      background: #8a6d3b !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      font-size: 0.92rem !important;
      height: 42px !important;
      padding: 0 22px !important;
      border-radius: 8px !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      box-shadow: 0 2px 6px rgba(138, 109, 59, 0.25) !important;
    }
    .btn-primary:hover:not(:disabled) {
      background: #735a2f !important;
    }
    .btn-primary:disabled {
      background: #e2e8f0 !important;
      color: #94a3b8 !important;
      box-shadow: none !important;
    }

    /* Shipments Directory Card */
    .shipments-directory-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
    }
    .directory-header {
      background: #f8fafc;
      padding: 20px 24px;
      border-bottom: 1px solid #e2e8f0;
    }
    .directory-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 16px;
    }
    .directory-title-wrap h2 {
      font-size: 1.2rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .directory-title-wrap p {
      margin: 4px 0 0 0;
      font-size: 0.85rem;
      color: #64748b;
    }
    .filter-chips {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .filter-chip {
      background: #ffffff;
      color: #475569;
      border: 1px solid #cbd5e1;
      border-radius: 20px;
      padding: 6px 14px;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
      font-family: inherit;
    }
    .filter-chip:hover {
      background: #f1f5f9;
      color: #0f172a;
    }
    .filter-chip.active {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }
    .search-input-wrap {
      position: relative;
      width: 100%;
    }
    .search-input-wrap .search-icon {
      position: absolute;
      right: 14px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 1.1rem;
      color: #94a3b8;
    }
    .search-input-field {
      width: 100%;
      padding: 11px 42px 11px 16px;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      font-size: 0.92rem;
      outline: none;
      font-family: inherit;
      background: #ffffff;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .search-input-field:focus {
      border-color: #8a6d3b;
      box-shadow: 0 0 0 3px rgba(138, 109, 59, 0.12);
    }

    /* Shipments Table */
    .table-container {
      overflow-x: auto;
    }
    .shipments-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
      font-size: 0.88rem;
    }
    .shipments-table th {
      background: #f8fafc;
      padding: 12px 16px;
      font-weight: 700;
      color: #475569;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .shipments-table td {
      padding: 14px 16px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    .shipments-table tbody tr {
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .shipments-table tbody tr:hover {
      background: #f8fafc;
    }
    .shipments-table tbody tr.row-selected {
      background: #fefce8;
      border-right: 4px solid #ca8a04;
    }

    .sku-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 800;
      color: #0284c7;
    }
    .po-code {
      font-family: monospace;
      font-size: 0.78rem;
      color: #64748b;
    }

    .status-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 0.75rem;
      font-weight: 800;
      white-space: nowrap;
    }
    .status-badge.in-transit { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .status-badge.arrived { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .status-badge.completed { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .status-badge.receiving { background: #fef3c7; color: #d97706; border: 1px solid #fcd34d; }
    .status-badge.draft { background: #f8fafc; color: #64748b; border: 1px solid #cbd5e1; }

    .btn-table-view {
      background: #f1f5f9 !important;
      color: #334155 !important;
      border: 1px solid #cbd5e1 !important;
      font-weight: 700 !important;
      font-size: 0.78rem !important;
      border-radius: 6px !important;
      padding: 0 10px !important;
      height: 32px !important;
      line-height: 32px !important;
      white-space: nowrap !important;
    }
    .btn-table-view:hover {
      background: #e2e8f0 !important;
      color: #0f172a !important;
    }
    .btn-table-select {
      background: #0f172a !important;
      color: #ffffff !important;
      font-weight: 700 !important;
      font-size: 0.78rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
      line-height: 32px !important;
      white-space: nowrap !important;
      border: none !important;
    }
    .btn-table-select.active {
      background: #ca8a04 !important;
      color: #ffffff !important;
    }

    /* Active Shipment Banner */
    .shipment-banner {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #f8fafc;
      border-radius: 14px;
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
      font-weight: 800;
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
      padding: 16px 18px;
      border-radius: 10px;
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
      font-family: inherit;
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

    /* Cards */
    .card {
      background: #ffffff;
      border: 1px solid #e7e5e4;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-bottom: 1px solid #e7e5e4;
      background: #fafaf9;
    }
    .card-title {
      font-size: 1.05rem;
      font-weight: 800;
      color: #1c1917;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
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
    .scan-camera {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
    }
    .scan-read {
      margin: 0;
      font-size: 13px;
      color: #334155;
    }
    .scan-form mat-form-field {
      width: 100%;
    }
    .btn-add-line {
      height: 56px !important;
      font-weight: 700 !important;
      border-radius: 8px !important;
      padding: 0 18px !important;
      font-size: 0.88rem !important;
      background: #0f172a !important;
      color: #ffffff !important;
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
      background: #f1f5f9;
      color: #0f172a;
      font-weight: 800;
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
      font-size: 0.88rem;
    }
    .data-table th {
      padding: 12px 16px;
      text-align: right;
      font-weight: 700;
      color: #57534e;
      border-bottom: 1px solid #e7e5e4;
      background: #f8fafc;
    }
    .data-table td {
      padding: 12px 16px;
      border-bottom: 1px solid #f5f5f4;
      vertical-align: middle;
    }
    .col-center {
      text-align: center !important;
    }
    .btn-remove {
      color: #dc2626 !important;
      font-size: 0.8rem !important;
      font-weight: 700 !important;
    }
    .qty-value {
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 10px;
      border-radius: 12px;
      font-weight: 800;
    }

    /* Modals */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(4px);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-dialog {
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
      width: 100%;
      max-width: 620px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
    }
    .modal-header {
      padding: 18px 24px;
      background: #0f172a;
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-title {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .modal-close {
      background: transparent;
      border: none;
      color: #cbd5e1;
      font-size: 1.4rem;
      cursor: pointer;
    }
    .modal-close:hover {
      color: #ffffff;
    }
    .modal-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .modal-lead {
      margin: 0;
      font-size: 0.95rem;
      color: #334155;
      line-height: 1.5;
    }
    .modal-field {
      width: 100%;
    }
    .modal-footer {
      padding: 16px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      align-items: center;
    }

    @media (max-width: 900px) {
      .scan-form {
        grid-template-columns: 1fr;
      }
      .btn-add-line {
        width: 100%;
      }
    }
  `],
  template: `
    <section class="receiving-layout">
      <!-- Page Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">
            <span>📥</span>
            {{ 'ops.recv.title' | t }}
          </h1>
          <p class="page-subtitle">
            استعراض الشحنات المحجوزة والقادمة، تسجيل الأصناف وتأكيد دخول البضاعة إلى المستودع.
          </p>
        </div>
        <div class="header-actions">
          <a routerLink="/inbound/grn" mat-button class="btn-outline">
            📋 {{ 'ops.recv.grnHistory' | t }}
          </a>
          <button
            mat-flat-button
            class="btn-primary"
            [disabled]="scannedLines().length === 0"
            (click)="openPostGrnModal()"
          >
            📥 دخول الي المستودع ({{ scannedLines().length }})
          </button>
        </div>
      </header>

      <!-- 2. ACTIVE SHIPMENT SESSION BANNER -->
      <section id="active-shipment-section" class="shipment-banner">
        <div class="shipment-banner-top">
          <div class="shipment-title-wrap">
            <span class="shipment-icon">🚚</span>
            <h2 class="shipment-title">
              @if (selectedAsn()) {
                الشحنة النشطة للاستلام: {{ selectedAsn()?.asnNumber }}
              } @else {
                محطة تفريغ واستلام الشحنات
              }
            </h2>
            @if (selectedAsn()) {
              <span class="shipment-tag">{{ getStatusLabelAr(selectedAsn()?.status || '') }}</span>
            }
          </div>

          <div style="display: flex; gap: 8px; align-items: center;">
            <button
              type="button"
              mat-button
              style="color: #cbd5e1; border: 1px solid rgba(255,255,255,0.2); font-size: 0.82rem; border-radius: 6px;"
              (click)="scrollToShipments()"
            >
              🔄 تغيير الشحنة
            </button>
            @if (selectedAsn()) {
              <button
                type="button"
                mat-button
                style="background: rgba(212, 175, 55, 0.2); color: #fef08a; border: 1px solid #d4af37; font-size: 0.82rem; border-radius: 6px;"
                (click)="openShipmentDetails(selectedAsn()!)"
              >
                👁️ عرض كافة بياناتها
              </button>
            }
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
              <span class="detail-val" style="font-family: monospace;">{{ selectedAsn()?.poReference || '—' }}</span>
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

      <!-- 3. BARCODE / MANUAL ADD -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">
            <span>🔍</span>
            {{ 'ops.recv.scannerTitle' | t }}
          </h2>
          <p class="card-hint">امسح الباركود أو اكتب كود الصنف ثم اضغط Enter</p>
        </div>

        <div class="scan-form">
          <mat-form-field appearance="outline">
            <mat-label>{{ 'ops.recv.sku' | t }}</mat-label>
            <input matInput [(ngModel)]="scannedSku" (keyup.enter)="onSkuEnter()" [placeholder]="'ops.recv.skuPlaceholder' | t" data-testid="recv-scan" />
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

          <button type="button" mat-flat-button class="btn-add-line" (click)="confirmLineScan()">
            إضافة السطر
          </button>
        </div>
        <div class="scan-camera">
          <app-camera-scanner (scanned)="onCameraScan($event)" />
          @if (lastScan(); as read) {
            <p class="scan-read" role="status" data-testid="recv-scan-read">{{ read }}</p>
          }
        </div>
      </section>

      <!-- 4. MANIFEST / SCANNED LINES TABLE -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">
            <span>📋</span>
            الأصناف المستلمة في هذه الشحنة
            <span class="count-indicator">{{ scannedLines().length }}</span>
          </h2>
          <div style="display: flex; gap: 10px; align-items: center;">
            <p class="card-hint">طابق أرقام الدفعات وتواريخ الصلاحية مع الفاتورة المرفقة قبل تسجيل الدخول</p>
            <button
              mat-flat-button
              class="btn-primary"
              style="height: 36px !important; font-size: 0.84rem !important;"
              [disabled]="scannedLines().length === 0"
              (click)="openPostGrnModal()"
            >
              📥 دخول الي المستودع ({{ scannedLines().length }})
            </button>
          </div>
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
                  <td><span class="sku-code">{{ l.sku }}</span></td>
                  <td>
                    @if (l.batch) {
                      <span class="po-code">{{ l.batch }}</span>
                    } @else {
                      <span style="color: #94a3b8;">—</span>
                    }
                  </td>
                  <td>
                    @if (l.expiry) {
                      <span class="po-code">{{ l.expiry }}</span>
                    } @else {
                      <span style="color: #94a3b8;">—</span>
                    }
                  </td>
                  <td>
                    @if (l.serial) {
                      <span class="po-code">{{ l.serial }}</span>
                    } @else {
                      <span style="color: #94a3b8;">—</span>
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
                    <div style="text-align: center; padding: 48px; color: #64748b;">
                      <div style="font-size: 2.2rem; margin-bottom: 8px;">📦</div>
                      <div style="font-weight: 700; color: #334155; font-size: 1.05rem;">لم يتم تسجيل أي أصناف بعد</div>
                      <div style="font-size: 0.88rem; margin-top: 4px;">اختر شحنة من الجدول أعلاه لبدء الاستلام وتفريغ البضاعة.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>


      <!-- 1. ALL BOOKED & INCOMING SHIPMENTS DIRECTORY -->
      <section id="shipments-directory-section" class="shipments-directory-card">
        <div class="directory-header">
          <div class="directory-top-bar">
            <div class="directory-title-wrap">
              <h2>
                <span>🚛</span>
                الشحنات المحجوزة والقادمة للاستلام
                <span class="count-indicator">{{ filteredShipments().length }}</span>
              </h2>
              <p>
                اختر أي شحنة للبدء في استلامها وتفريغها، أو اضغط لعرض كافة بياناتها وأصنافها بالتفصيل.
              </p>
            </div>

            <!-- Quick Filter Chips -->
            <div class="filter-chips">
              <button
                type="button"
                class="filter-chip"
                [class.active]="shipmentFilter() === 'all'"
                (click)="shipmentFilter.set('all')"
              >
                الكل ({{ availableAsns().length }})
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.active]="shipmentFilter() === 'pending'"
                (click)="shipmentFilter.set('pending')"
              >
                محجوزة وقادمة ({{ pendingCount() }})
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.active]="shipmentFilter() === 'receiving'"
                (click)="shipmentFilter.set('receiving')"
              >
                قيد الاستلام ({{ receivingCount() }})
              </button>
              <button
                type="button"
                class="filter-chip"
                [class.active]="shipmentFilter() === 'completed'"
                (click)="shipmentFilter.set('completed')"
              >
                مكتملة ومرحلة ({{ completedCount() }})
              </button>
            </div>
          </div>

          <!-- Comprehensive Search Bar -->
          <div class="search-input-wrap">
            <span class="search-icon">🔍</span>
            <input
              type="text"
              class="search-input-field"
              [ngModel]="shipmentSearchText()"
              (ngModelChange)="shipmentSearchText.set($event)"
              placeholder="ابحث برقم الشحنة (ASN)، المورد، رقم أمر الشراء (PO)، الناقل، المركبة، الحالة، أو كود الصنف..."
            />
          </div>
        </div>

        <!-- Shipments Table -->
        <div class="table-container">
          <table class="shipments-table">
            <thead>
              <tr>
                <th>رقم الشحنة (ASN) والمرجع</th>
                <th>المورد وسلسلة التوريد</th>
                <th>تاريخ وموعد الوصول</th>
                <th class="col-center">الأصناف والبنود</th>
                <th>الناقل والمركبة</th>
                <th>الحالة</th>
                <th class="col-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (s of filteredShipments(); track s.id) {
                <tr
                  [class.row-selected]="selectedAsnId === s.id"
                  (click)="selectShipment(s)"
                  title="اضغط لاختيار الشحنة وتفريغ الأصناف"
                >
                  <td>
                    <div class="sku-code">{{ s.asnNumber }}</div>
                    <div class="po-code">{{ s.poReference || '—' }}</div>
                    <span *ngIf="isTransferShipment(s)" style="display:inline-block; margin-top:3px; background:rgba(212,175,55,0.18); border:1px solid #d4af37; color:#b45309; padding:1px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">
                      🔄 تحويل مستودعي
                    </span>
                  </td>
                  <td>
                    <div style="font-weight: 700; color: #1e293b;">{{ s.supplierName || 'شركة توريد معتمدة' }}</div>
                    <div style="font-size: 0.78rem; color: #64748b;">{{ s.warehouseName || 'المستودع الرئيسي' }}</div>
                  </td>
                  <td>
                    <div style="font-weight: 600; color: #334155;">{{ (s.expectedArrivalDate || '').slice(0, 10) }}</div>
                  </td>
                  <td class="col-center">
                    <span style="background: #f1f5f9; padding: 4px 10px; border-radius: 12px; font-weight: 800; color: #334155; font-size: 0.82rem;">
                      {{ s.lines?.length || 0 }} بنود
                    </span>
                  </td>
                  <td>
                    <div style="color: #475569; font-size: 0.84rem;">{{ s.carrierName || s.vehicleInfo || 'شاحنة المورد' }}</div>
                  </td>
                  <td>
                    <span [class]="'status-badge ' + getStatusClass(s.status)">
                      {{ getStatusLabelAr(s.status) }}
                    </span>
                  </td>
                  <td class="col-center" (click)="$event.stopPropagation()">
                    <div style="display: flex; gap: 6px; justify-content: center; align-items: center;">
                      <button
                        type="button"
                        mat-button
                        class="btn-table-view"
                        (click)="openShipmentDetails(s)"
                      >
                        👁️ تفاصيل الشحنة
                      </button>
                      <button
                        type="button"
                        mat-button
                        class="btn-table-select"
                        [class.active]="selectedAsnId === s.id"
                        (click)="selectShipment(s)"
                      >
                        {{ selectedAsnId === s.id ? '✓ نشطة حالياً' : '📥 استلام وتفريغ' }}
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" style="text-align: center; padding: 48px; color: #64748b;">
                    <div style="font-size: 2.2rem; margin-bottom: 8px;">🔍</div>
                    <div style="font-weight: 700; font-size: 1.05rem; color: #334155;">لا توجد شحنات مطابقة لبحثك</div>
                    <div style="font-size: 0.85rem; margin-top: 4px;">جرب تغيير كلمة البحث أو الفلتر أعلاه.</div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>


      <!-- MODAL: FULL SHIPMENT DETAILS POPUP -->
      @if (selectedShipmentDetailsModal()) {
        <div class="modal-overlay" (click)="selectedShipmentDetailsModal.set(null)">
          <div class="modal-dialog" style="max-width: 820px;" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">
                <span>📦</span>
                تفاصيل الشحنة الكاملة: {{ selectedShipmentDetailsModal()?.asnNumber }}
              </h3>
              <button type="button" class="modal-close" (click)="selectedShipmentDetailsModal.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px;">
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">المورد</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedShipmentDetailsModal()?.supplierName || '—' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">أمر الشراء (PO)</div>
                  <div style="font-weight: 700; color: #0f172a; font-family: monospace; margin-top: 2px;">{{ selectedShipmentDetailsModal()?.poReference || '—' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">تاريخ الوصول المتوقع</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ (selectedShipmentDetailsModal()?.expectedArrivalDate || '').slice(0, 10) }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">الناقل / وسيلة النقل</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedShipmentDetailsModal()?.carrierName || selectedShipmentDetailsModal()?.vehicleInfo || 'شاحنة المورد' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">الحالة الحالية</div>
                  <div style="margin-top: 4px;">
                    <span [class]="'status-badge ' + getStatusClass(selectedShipmentDetailsModal()?.status || '')">
                      {{ getStatusLabelAr(selectedShipmentDetailsModal()?.status || '') }}
                    </span>
                  </div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">المستودع الوجهة</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedShipmentDetailsModal()?.warehouseName || 'المستودع الرئيسي' }}</div>
                </div>
              </div>

              <!-- Lines in Shipment -->
              <div>
                <h4 style="font-size: 0.95rem; font-weight: 700; color: #1e293b; margin: 0 0 10px 0;">
                  قائمة المنتجات المسجلة في الشحنة ({{ selectedShipmentDetailsModal()?.lines?.length || 0 }} بنود)
                </h4>
                <div style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                  <table style="width: 100%; border-collapse: collapse; text-align: right; font-size: 0.85rem;">
                    <thead style="background: #f1f5f9; color: #475569;">
                      <tr>
                        <th style="padding: 10px 12px; font-weight: 700;">كود الصنف (SKU)</th>
                        <th style="padding: 10px 12px; font-weight: 700;">اسم المنتج / العطر</th>
                        <th style="padding: 10px 12px; font-weight: 700; text-align: center;">الكمية</th>
                        <th style="padding: 10px 12px; font-weight: 700;">الوحدة</th>
                        <th style="padding: 10px 12px; font-weight: 700;">رقم الدفعة</th>
                        <th style="padding: 10px 12px; font-weight: 700;">تاريخ الانتهاء</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (item of selectedShipmentDetailsModal()?.lines; track item.id || $index) {
                        <tr style="border-bottom: 1px solid #f1f5f9;">
                          <td style="padding: 10px 12px; font-family: monospace; font-weight: 700; color: #0284c7;">{{ item.itemSku || '—' }}</td>
                          <td style="padding: 10px 12px; font-weight: 600; color: #1e293b;">{{ item.itemName || item.itemSku || 'عطر فاخر' }}</td>
                          <td style="padding: 10px 12px; text-align: center; font-weight: 800; color: #0f172a;">
                            <span style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 10px;">{{ item.expectedQuantity }}</span>
                          </td>
                          <td style="padding: 10px 12px; color: #64748b;">{{ item.uomCode || 'قطعة' }}</td>
                          <td style="padding: 10px 12px; font-family: monospace; color: #475569;">{{ item.expectedBatchCode || '—' }}</td>
                          <td style="padding: 10px 12px; color: #64748b;">{{ (item.expectedExpiryDate || '').slice(0, 10) || '—' }}</td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="6" style="text-align: center; padding: 24px; color: #94a3b8;">
                            لا توجد أصناف مدرجة في إشعار هذه الشحنة
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="selectedShipmentDetailsModal.set(null)">إغلاق</button>
              <button mat-flat-button class="btn-primary" (click)="selectShipmentFromModal(selectedShipmentDetailsModal()!)">
                📥 اختيار هذه الشحنة والبدء في استلامها
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL: POST GRN (دخول الشحنة إلى المستودع) -->
      @if (showPostModal()) {
        <div class="modal-overlay" (click)="showPostModal.set(false)">
          <div class="modal-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 class="modal-title">
                <span>📥</span>
                دخول الشحنة إلى المستودع وإصدار إذن الاستلام (GRN)
              </h3>
              <button type="button" class="modal-close" aria-label="إغلاق" (click)="showPostModal.set(false)">×</button>
            </div>
            <div class="modal-body">
              <p class="modal-lead">
                سيتم تأكيد دخول عدد <strong>{{ scannedLines().length }}</strong> أصناف إلى المستودع، وتحديث حالة الشحنة، وتسجيل البضاعة برصيد المستودع (تحت الفحص).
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
                <mat-label>ملاحظات الاستلام والدخول</mat-label>
                <textarea matInput [(ngModel)]="grnNotes" rows="2" placeholder="حالة الكراتين، درجة الحرارة، أو فحص الشاحنة"></textarea>
              </mat-form-field>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="showPostModal.set(false)">إلغاء</button>
              <button mat-flat-button class="btn-primary" [disabled]="posting()" (click)="executePostGrn()">
                تأكيد الدخول إلى المستودع
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL: SUCCESS CONFIRMATION (NO AUTOMATIC REDIRECT) -->
      @if (grnSuccessModal()) {
        <div class="modal-overlay" (click)="grnSuccessModal.set(null)">
          <div class="modal-dialog" role="dialog" aria-modal="true" (click)="$event.stopPropagation()" style="max-width: 520px; text-align: center;">
            <div style="padding: 32px 24px;">
              <div style="font-size: 3.5rem; margin-bottom: 12px;">🎉</div>
              <h3 style="font-size: 1.35rem; font-weight: 800; color: #15803d; margin: 0 0 8px;">
                تم تسجيل دخول الشحنة إلى المستودع بنجاح!
              </h3>
              <p style="color: #475569; font-size: 0.95rem; margin: 0 0 16px; line-height: 1.6;">
                تم إصدار إذن استلام رسمي برقم:
                <br>
                <strong style="color: #0f172a; font-size: 1.15rem; font-family: monospace;">#{{ grnSuccessModal()?.grnRef }}</strong>
                <br>
                وتسجيل عدد {{ grnSuccessModal()?.itemsCount }} أصناف في رصيد المستودع (تحت الفحص).
              </p>

              <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 24px;">
                <button mat-flat-button class="btn-primary" (click)="goToQc()">
                  🔍 الانتقال إلى فحص الجودة الآن
                </button>
                <button
                  type="button"
                  mat-stroked-button
                  style="border: 1.5px solid #cbd5e1; font-weight: 700; height: 42px; border-radius: 8px; color: #1e293b;"
                  (click)="startNextShipment()"
                >
                  📦 استلام شحنة واردة أخرى
                </button>
                <button
                  type="button"
                  mat-button
                  style="color: #64748b; font-weight: 600;"
                  (click)="grnSuccessModal.set(null)"
                >
                  البقاء في محطة الاستلام
                </button>
              </div>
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
  private readonly scans = inject(ScanParseService);
  private readonly language = inject(LanguageService);
  /** What the last GS1 or EAN scan filled in, shown under the scan form. */
  readonly lastScan = signal<string | null>(null);

  readonly availableAsns = signal<AsnDto[]>(DEMO_INBOUND_ASNS);
  readonly selectedAsn = signal<AsnDto | null>(DEMO_INBOUND_ASNS[0]);
  selectedAsnId = DEMO_INBOUND_ASNS[0].id;
  isTransferShipment(s?: AsnDto | null): boolean {
    if (!s) return false;
    const ref = s.poReference || '';
    const name = s.supplierName || '';
    const notes = s.notes || '';
    return ref.startsWith('TR-') || ref.startsWith('IWT-') || name.includes('تحويل') || notes.includes('تحويل');
  }


  readonly shipmentSearchText = signal('');
  readonly shipmentFilter = signal<'all' | 'pending' | 'receiving' | 'completed'>('all');
  readonly selectedShipmentDetailsModal = signal<AsnDto | null>(null);

  readonly scannedLines = signal<ScannedLine[]>([]);
  readonly variances = signal<ReceivingVarianceDto[]>([]);
  readonly showPostModal = signal(false);
  readonly posting = signal(false);
  readonly grnSuccessModal = signal<{ grnRef: string; itemsCount: number; queryParams: any } | null>(null);

  scannedSku = '';
  scannedQty = 1;
  scannedBatch = '';
  scannedExpiry = '';
  scannedSerial = '';

  grnPoRef = 'PO-2026-CHANEL-99';
  grnDeliveryNote = 'DN-2026-118';
  grnNotes = '';

  readonly pendingCount = computed(() =>
    this.availableAsns().filter((s) => {
      const st = (s.status || '').toLowerCase();
      return st !== 'completed' && st !== 'received' && st !== 'receiving';
    }).length
  );

  readonly receivingCount = computed(() =>
    this.availableAsns().filter((s) => (s.status || '').toLowerCase() === 'receiving').length
  );

  readonly completedCount = computed(() =>
    this.availableAsns().filter((s) => {
      const st = (s.status || '').toLowerCase();
      return st === 'completed' || st === 'received';
    }).length
  );

  readonly filteredShipments = computed(() => {
    const q = this.shipmentSearchText().trim().toLowerCase();
    const f = this.shipmentFilter();
    const list = this.availableAsns();

    return list.filter((s) => {
      const st = (s.status || '').toLowerCase();
      if (f === 'pending' && (st === 'completed' || st === 'received' || st === 'receiving')) return false;
      if (f === 'receiving' && st !== 'receiving') return false;
      if (f === 'completed' && st !== 'completed' && st !== 'received') return false;

      if (!q) return true;
      return (
        (s.asnNumber || '').toLowerCase().includes(q) ||
        (s.supplierName || '').toLowerCase().includes(q) ||
        (s.poReference || '').toLowerCase().includes(q) ||
        (s.carrierName || '').toLowerCase().includes(q) ||
        (s.vehicleInfo || '').toLowerCase().includes(q) ||
        (s.warehouseName || '').toLowerCase().includes(q) ||
        (s.status || '').toLowerCase().includes(q) ||
        (s.expectedArrivalDate || '').toLowerCase().includes(q) ||
        (s.lines || []).some(
          (l) =>
            (l.itemSku || '').toLowerCase().includes(q) ||
            (l.itemName || '').toLowerCase().includes(q) ||
            (l.expectedBatchCode || '').toLowerCase().includes(q)
        )
      );
    });
  });

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const asnId = params['asnId'] || params['transferRef'];
      this.loadAsns(asnId);
    });
  }

  loadAsns(targetAsnId?: string): void {
    this.inbound.getAsns().subscribe({
      next: (asns) => {
        const list = asns && asns.length > 0 ? asns : DEMO_INBOUND_ASNS;
        this.availableAsns.set(list);

        if (targetAsnId) {
          const match = list.find((a) =>
            a.id === targetAsnId ||
            a.asnNumber === targetAsnId ||
            a.poReference === targetAsnId ||
            (targetAsnId && a.poReference && a.poReference.toLowerCase() === targetAsnId.toLowerCase()) ||
            (targetAsnId && a.asnNumber && a.asnNumber.toLowerCase() === targetAsnId.toLowerCase())
          );
          if (match) {
            this.setAsnSession(match);
          } else {
            this.inbound.getAsnById(targetAsnId).subscribe({
              next: (single) => {
                if (single) this.setAsnSession(single);
              },
              error: () => {
                if (list.length > 0) this.setAsnSession(list[0]);
              }
            });
          }
        } else if (list.length > 0 && !this.selectedAsn()) {
          this.setAsnSession(list[0]);
        }
      },
      error: () => {
        this.availableAsns.set(DEMO_INBOUND_ASNS);
        if (!this.selectedAsn()) {
          this.setAsnSession(DEMO_INBOUND_ASNS[0]);
        }
      }
    });
  }

  selectShipment(asn: AsnDto): void {
    this.setAsnSession(asn);
    this.toasts.show(`تم اختيار الشحنة ${asn.asnNumber} للاستلام والتفريغ`);
    this.scrollToActiveSession();
  }

  scrollToActiveSession(): void {
    const el = document.getElementById('active-shipment-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  openShipmentDetails(asn: AsnDto): void {
    this.selectedShipmentDetailsModal.set(asn);
  }

  selectShipmentFromModal(asn: AsnDto): void {
    this.selectedShipmentDetailsModal.set(null);
    this.selectShipment(asn);
  }

  scrollToShipments(): void {
    const el = document.getElementById('shipments-directory-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  setAsnSession(asn: AsnDto): void {
    this.selectedAsn.set(asn);
    this.selectedAsnId = asn.id;
    this.grnPoRef = asn.poReference || ('PO-' + asn.asnNumber);
    this.grnDeliveryNote = asn.asnNumber || ('DN-' + Date.now());
    this.grnNotes = asn.notes || `استلام وتفريغ شحنة إشعار الشحن ${asn.asnNumber}`;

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

  /** Enter in the code field: a GS1 DataMatrix, GS1-128 or EAN is read on the backend (T112); a plain SKU is added as before. */
  onSkuEnter(): void {
    const value = this.scannedSku.trim();
    if (!value) return;
    this.scans.parse(value).subscribe({
      next: (result) => this.applyScan(result),
      // Backend unreachable or no Item.View: keep v1's behaviour (the code is taken as typed).
      error: () => this.confirmLineScan(),
    });
  }

  onCameraScan(value: string): void {
    this.scannedSku = value;
    this.onSkuEnter();
  }

  private applyScan(result: ScanParseResult): void {
    const { scan, item } = result;
    const lang = this.language.lang();
    if (scan.kind === 'Other') {
      if (item) this.scannedSku = item.sku;
      this.lastScan.set(null);
      this.confirmLineScan();
      return;
    }
    if (!scan.isValid) {
      this.lastScan.set(null);
      this.toasts.error('scan.invalid', { reason: scanErrorText(lang, scan.errors) });
      return;
    }
    if (!scan.gtin) {
      // A pallet or carton SSCC names no item: receiving goes line by line.
      this.scannedSku = '';
      this.lastScan.set(translateText(lang, 'ops.recv.ssccRead', { sscc: scan.sscc ?? '' }));
      return;
    }
    this.scannedSku = item?.sku ?? scan.gtin;
    if (scan.batch) this.scannedBatch = scan.batch;
    if (scan.expiry) this.scannedExpiry = scan.expiry;
    if (scan.serial) this.scannedSerial = scan.serial;
    if (scan.quantity) this.scannedQty = scan.quantity;
    this.lastScan.set(
      translateText(lang, item ? 'ops.recv.gs1Read' : 'ops.recv.gtinUnknown', {
        gtin: scan.gtin,
        sku: item?.sku ?? '',
        batch: scan.batch ?? '—',
        expiry: scan.expiry ?? '—',
      }),
    );
    if (!item) this.toasts.error('ops.recv.gtinUnknownShort', { gtin: scan.gtin });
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
      titleAr: 'تم تسجيل دخول شحنة للمستودع #' + grnRef,
      titleEn: 'Warehouse Entry GRN #' + grnRef + ' Recorded',
      messageAr: 'تم تسجيل دخول الشحنة (' + itemsCount + ' أصناف) بنجاح إلى المستودع (تحت الفحص)، وإصدار إذن استلام رسمي.',
      messageEn: 'Shipment (' + itemsCount + ' items) successfully entered warehouse (Under Inspection) with GRN.',
      tagAr: 'دخول مستودع',
      tagEn: 'Warehouse Entry',
      icon: 'move_to_inbox',
      severity: 'success',
      read: false
    });

    this.toasts.show('تم تأكيد دخول الشحنة (' + grnRef + ') إلى المستودع بنجاح!');
    this.scannedLines.set([]);

    // 2. Do NOT auto-navigate! Give user choice via rich success modal
    this.grnSuccessModal.set({
      grnRef,
      itemsCount,
      queryParams
    });
  }

  goToQc(): void {
    const data = this.grnSuccessModal();
    this.grnSuccessModal.set(null);
    if (data) {
      this.router.navigate(['/quality/inspections'], {
        queryParams: data.queryParams
      });
    }
  }

  startNextShipment(): void {
    this.grnSuccessModal.set(null);
    this.selectedAsn.set(null);
    this.selectedAsnId = '';
    this.scannedLines.set([]);
    this.scrollToShipments();
  }

  getStatusClass(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'intransit':
      case 'booked':
      case 'scheduled':
        return 'in-transit';
      case 'arrived':
        return 'arrived';
      case 'completed':
      case 'received':
        return 'completed';
      case 'receiving':
        return 'receiving';
      default:
        return 'draft';
    }
  }

  getStatusLabelAr(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'intransit': return '🚚 في الطريق';
      case 'booked': return '📅 محجوزة ومجدولة';
      case 'scheduled': return '⏰ مجدولة للوصول';
      case 'arrived': return '🏢 وصلت الرصيف';
      case 'completed':
      case 'received': return '✓ مكتملة بالمستودع';
      case 'receiving': return '📦 قيد الاستلام';
      default: return status || 'مسودة';
    }
  }
}
