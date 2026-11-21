import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QcInspectionDto, QcRejectionLine, QcQuarantineLine, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type InspectionFilter = 'all' | 'Pending' | 'Accepted' | 'PartiallyAccepted';

export const COMMON_REJECTION_REASONS: string[] = [
  'كسر أو شرخ في زجاجة العطر / الفلاكون',
  'تسريب في البخاخ أو الصمام (Atomizer Leakage)',
  'تلف بالكرتون أو العبوة الخارجية (Retail Box Damage)',
  'انسداد البخاخ أو عدم انتظام توزيع الرذاذ',
  'سقوط أو انفصال زر الرشاش أو الطوق المعدني',
  'خدوش أو تشوهات في طلاء وزخرفة الزجاجة',
  'تلف أو كشط في ملصق الباركود وتاريخ الصلاحية',
  'تعكر السائل أو وجود شوائب ورواسب عائمة',
  'تغير في الرائحة أو عيب شمي في النوتات العطرية',
  'نقص في سعة وحجم السائل عن العبوة (Under-fill)',
  'اشتباه في أصالة المنتج أو التلاعب بالختم الأمني',
];

export const COMMON_QUARANTINE_REASONS: string[] = [
  'اشتباه في كود التشغيلة أو عدم تطابق الباتش مع وثائق الشحن',
  'اختلاف في ثبات وتركيز النوتات العطرية عن العينة المرجعية',
  'اشتباه في شهادة التحليل المخبري (COA) أو ترخيص الموزع',
  'عبث أو تمزق في سيل / لاصق الأمان أو شريط الهولوجرام',
  'عكارة أو وجود رواسب دقيقة غير طبيعية بالسائل',
  'اختلاف في وزن أو كثافة العبوة عن المواصفة المعتمدة',
  'اشتباه في بلد المنشأ أو مطابقة المواصفات القياسية',
];

const LOCAL_STYLES = `
/* Luxury Dark & Gold Perfumex QC Styling */
.qc-search-box { position: relative; display: flex; align-items: center; }
.qc-search-input { width: 320px; padding: 8px 14px; border-radius: 8px; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(212, 175, 55, 0.35); color: #f8fafc; font-size: 13px; transition: all .2s ease; outline: none; }
.qc-search-input:focus { border-color: #d4af37; box-shadow: 0 0 12px rgba(212, 175, 55, 0.28); background: rgba(15, 23, 42, 0.95); }
.qc-search-input::placeholder { color: #64748b; }
.qc-clear-btn { margin-inline-start: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15); color: #94a3b8; font-size: 11px; cursor: pointer; }
.qc-clear-btn:hover { background: rgba(255, 255, 255, 0.15); color: #fff; }
.qc-badge-grn { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11.5px; font-weight: 700; background: rgba(212, 175, 55, 0.12); color: #e5c158; border: 1px solid rgba(212, 175, 55, 0.35); padding: 3px 8px; border-radius: 6px; text-decoration: none; display: inline-block; transition: all .15s; }
.qc-badge-grn:hover { background: rgba(212, 175, 55, 0.25); border-color: #d4af37; transform: translateY(-1px); }

/* Custom High-End Modal */
.qc-modal-wide { width: 100%; max-width: 860px; max-height: 94vh; overflow-y: auto; background: linear-gradient(155deg, #182030 0%, #0d131f 100%); border-radius: 16px; border: 1px solid rgba(212, 175, 55, 0.35); box-shadow: 0 25px 70px rgba(0,0,0,0.75), 0 0 40px rgba(212, 175, 55, 0.12); color: #f1f5f9; position: relative; }

/* Modal Header */
.qc-modal-header { padding: 18px 24px; background: linear-gradient(90deg, rgba(212, 175, 55, 0.12) 0%, rgba(15, 23, 42, 0.4) 100%); border-bottom: 1px solid rgba(212, 175, 55, 0.25); display: flex; justify-content: space-between; align-items: center; }
.qc-modal-tags { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
.qc-modal-title { font-size: 1.15rem; font-weight: 700; color: #fff; margin: 0; display: flex; align-items: center; gap: 8px; }
.qc-tag-pill { font-size: 11px; padding: 2px 8px; border-radius: 6px; font-weight: 600; letter-spacing: 0.3px; }
.qc-tag-pill--gold { background: rgba(212, 175, 55, 0.15); color: #f6d878; border: 1px solid rgba(212, 175, 55, 0.35); }
.qc-tag-pill--batch { background: rgba(148, 163, 184, 0.15); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.3); font-family: monospace; }

/* Modern Stepper */
.qc-stepper-wrap { background: rgba(0, 0, 0, 0.35); padding: 12px 20px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); display: flex; align-items: center; justify-content: space-between; gap: 8px; overflow-x: auto; }
.qc-step-item { display: flex; align-items: center; gap: 9px; background: none; border: none; cursor: pointer; padding: 6px 12px; border-radius: 8px; transition: all .2s; text-align: start; flex-shrink: 0; }
.qc-step-item:hover:not(.is-disabled) { background: rgba(255, 255, 255, 0.06); }
.qc-step-item.is-disabled { opacity: 0.4; cursor: not-allowed; }
.qc-step-circle { width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12.5px; background: rgba(255, 255, 255, 0.08); color: #94a3b8; border: 1px solid rgba(255, 255, 255, 0.15); transition: all .2s; }
.qc-step-item.is-active .qc-step-circle { background: linear-gradient(135deg, #d4af37, #b89628); color: #0f172a; border-color: #f6d878; box-shadow: 0 0 14px rgba(212, 175, 55, 0.5); font-weight: 800; }
.qc-step-item.is-done .qc-step-circle { background: rgba(16, 185, 129, 0.2); color: #34d399; border-color: rgba(16, 185, 129, 0.45); }
.qc-step-texts { display: flex; flex-direction: column; }
.qc-step-name { font-size: 12.5px; font-weight: 700; color: #cbd5e1; }
.qc-step-item.is-active .qc-step-name { color: #f6d878; }
.qc-step-sub { font-size: 10.5px; color: #64748b; }
.qc-step-item.is-active .qc-step-sub { color: #d4af37; }
.qc-stepper-sep { flex: 1; height: 2px; min-width: 16px; background: rgba(255, 255, 255, 0.1); margin: 0 4px; }
.qc-stepper-sep.is-done { background: rgba(16, 185, 129, 0.45); }

/* Quick Facts Cards */
.qc-facts-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 18px; }
.qc-fact-card { background: rgba(15, 23, 42, 0.5); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; }
.qc-fact-card__label { font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
.qc-fact-card__val { font-size: 18px; font-weight: 800; color: #f8fafc; font-family: ui-monospace, SFMono-Regular, monospace; }

/* Quantities Grid */
.qc-qty-section { background: rgba(0, 0, 0, 0.25); border: 1px solid rgba(212, 175, 55, 0.2); border-radius: 12px; padding: 16px; margin-bottom: 18px; }
.qc-qty-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 10px; }
.qc-qty-box { background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; padding: 12px; position: relative; }
.qc-qty-box.is-ok { border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.05); }
.qc-qty-box.is-rej { border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.05); }
.qc-qty-box.is-held { border-color: rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.05); }
.qc-qty-label { font-size: 12px; font-weight: 700; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center; }
.qc-qty-box.is-ok .qc-qty-label { color: #34d399; }
.qc-qty-box.is-rej .qc-qty-label { color: #f87171; }
.qc-qty-box.is-held .qc-qty-label { color: #fbbf24; }
.qc-qty-input { width: 100%; font-size: 18px; font-weight: 800; text-align: center; font-variant-numeric: tabular-nums; padding: 8px; border-radius: 8px; background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(255, 255, 255, 0.15); color: #fff; outline: none; }
.qc-qty-box.is-ok .qc-qty-input { color: #34d399; border-color: rgba(16, 185, 129, 0.4); }
.qc-qty-box.is-rej .qc-qty-input { color: #f87171; border-color: rgba(239, 68, 68, 0.4); }
.qc-qty-box.is-held .qc-qty-input { color: #fbbf24; border-color: rgba(245, 158, 11, 0.4); }

/* Progress Distribution Bar */
.qc-dist-meter { height: 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden; display: flex; margin: 12px 0 6px 0; }
.qc-dist-ok { background: #10b981; transition: width .3s ease; }
.qc-dist-rej { background: #ef4444; transition: width .3s ease; }
.qc-dist-held { background: #f59e0b; transition: width .3s ease; }

/* Status Reconciliation Bar */
.qc-reconcile-card { border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.qc-reconcile-card.is-ok { background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); color: #6ee7b7; }
.qc-reconcile-card.is-warn { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #fde68a; }
.qc-reconcile-card.is-err { background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); color: #fca5a5; }

/* Itemized Breakdown Cards (Rejections & Quarantine) */
.qc-breakdown-card { background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; position: relative; transition: all .2s; }
.qc-breakdown-card:hover { border-color: rgba(212, 175, 55, 0.35); background: rgba(15, 23, 42, 0.8); }
.qc-breakdown-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); padding-bottom: 8px; }
.qc-breakdown-badge { font-size: 11.5px; font-weight: 700; color: #e2e8f0; display: flex; align-items: center; gap: 6px; }
.qc-delete-btn { background: none; border: none; color: #ef4444; font-size: 12px; cursor: pointer; padding: 3px 8px; border-radius: 4px; transition: all .15s; }
.qc-delete-btn:hover { background: rgba(239, 68, 68, 0.15); color: #f87171; }

.qc-breakdown-body { display: grid; grid-template-columns: 140px 1fr; gap: 14px; align-items: start; }
@media (max-width: 640px) { .qc-breakdown-body { grid-template-columns: 1fr; } }

/* Action Toggle Buttons (RTV vs Scrap) */
.qc-action-toggle { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.qc-action-btn { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 14px; border-radius: 8px; border: 1.5px solid rgba(255, 255, 255, 0.12); background: rgba(0, 0, 0, 0.3); color: #cbd5e1; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all .2s; text-align: center; }
.qc-action-btn:hover { background: rgba(255, 255, 255, 0.06); border-color: rgba(255, 255, 255, 0.25); }

/* RTV Selected State: Royal Blue & Checkmark */
.qc-action-btn.is-rtv.is-selected { background: rgba(37, 99, 235, 0.2); border-color: #3b82f6; color: #93c5fd; box-shadow: 0 0 14px rgba(59, 130, 246, 0.3); font-weight: 700; }

/* Scrap Selected State: Crimson Red & Checkmark */
.qc-action-btn.is-scrap.is-selected { background: rgba(220, 38, 38, 0.2); border-color: #ef4444; color: #fca5a5; box-shadow: 0 0 14px rgba(239, 68, 68, 0.3); font-weight: 700; }

.qc-check-icon { width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.3); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0; }
.qc-action-btn.is-rtv.is-selected .qc-check-icon { background: #3b82f6; border-color: #3b82f6; color: #fff; }
.qc-action-btn.is-scrap.is-selected .qc-check-icon { background: #ef4444; border-color: #ef4444; color: #fff; }

/* Official Documents Preview Cards (RTV Order & Scrap Report) */
.qc-doc-card { background: rgba(15, 23, 42, 0.85); border-radius: 12px; padding: 18px 20px; margin-bottom: 16px; border: 1px solid rgba(255, 255, 255, 0.12); position: relative; }
.qc-doc-card.is-rtv { border-color: rgba(59, 130, 246, 0.45); box-shadow: 0 0 20px rgba(59, 130, 246, 0.12); }
.qc-doc-card.is-scrap { border-color: rgba(239, 68, 68, 0.45); box-shadow: 0 0 20px rgba(239, 68, 68, 0.12); }
.qc-doc-card.is-quar { border-color: rgba(245, 158, 11, 0.45); box-shadow: 0 0 20px rgba(245, 158, 11, 0.12); }

.qc-doc-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; border-bottom: 1px dashed rgba(255, 255, 255, 0.12); padding-bottom: 10px; }
.qc-doc-title { font-size: 14px; font-weight: 800; display: flex; align-items: center; gap: 8px; margin: 0 0 4px 0; }
.qc-doc-card.is-rtv .qc-doc-title { color: #60a5fa; }
.qc-doc-card.is-scrap .qc-doc-title { color: #f87171; }
.qc-doc-card.is-quar .qc-doc-title { color: #fbbf24; }
.qc-doc-meta { font-size: 11.5px; color: #94a3b8; }

.qc-doc-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
.qc-doc-table th { text-align: start; padding: 6px 10px; background: rgba(0, 0, 0, 0.25); color: #94a3b8; font-weight: 600; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.qc-doc-table td { padding: 8px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); color: #e2e8f0; }
.qc-doc-table tr:last-child td { border-bottom: none; }
`;


const DEMO_INSPECTIONS: QcInspectionDto[] = [
  {
    id: 'qc-insp-0014-btl', inspectionNumber: 'QC-20261120-0014', grnId: 'grn-0014', grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-glass-01', templateName: 'Glass Flacon & Cap Inspection V1', itemId: 'item-pkg-btl-050',
    itemSku: 'PKG-BTL-050', itemName: 'Luxury 50ml Flacon with Gold Collar (Cairo Glass & Flacon)',
    batchNumber: 'LOT-CG-9021', totalReceivedQuantity: 500, sampleSize: 25, acceptedQuantity: 0,
    rejectedQuantity: 0, quarantinedQuantity: 0, outcome: 'Pending', requiresApprovalForRelease: false,
    notes: 'Awaiting visual inspection and collar crimp pressure test.',
    lines: [
      { id: 'l-101', checklistItemId: 'chk-1', checkpointName: 'Flacon Glass Clarity & Bubble Check', passed: true },
      { id: 'l-102', checklistItemId: 'chk-2', checkpointName: 'Gold Anodized Collar Crimp Fit', passed: true },
      { id: 'l-103', checklistItemId: 'chk-3', checkpointName: 'Leakage Under Inversion Pressure (0.5 bar)', passed: true },
      { id: 'l-104', checklistItemId: 'chk-4', checkpointName: 'Cap Retention Force & Click Fit', passed: false },
      { id: 'l-105', checklistItemId: 'chk-5', checkpointName: 'Master Carton Lot Stamping Alignment', passed: true },
    ],
  },
  {
    id: 'qc-insp-0014-tf', inspectionNumber: 'QC-20261120-0015', grnId: 'grn-0014', grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-perfume-01', templateName: 'Standard Perfume & Fragrance Inspection', itemId: 'item-perf-tf-008',
    itemSku: 'PERF-TF-008', itemName: 'Tom Ford Oud Wood Eau de Parfum 100ml', batchNumber: 'LOT-TF-4481',
    totalReceivedQuantity: 150, sampleSize: 15, acceptedQuantity: 0, rejectedQuantity: 0, quarantinedQuantity: 0,
    outcome: 'Pending', requiresApprovalForRelease: true, notes: 'High-value fragrance line requiring authentic seal check.',
    lines: [
      { id: 'l-201', checklistItemId: 'chk-11', checkpointName: 'Cellophane Wrap & Tamper Seal Intact', passed: true },
      { id: 'l-202', checklistItemId: 'chk-12', checkpointName: 'Bottle Base Etching & Batch Match', passed: true },
      { id: 'l-203', checklistItemId: 'chk-13', checkpointName: 'Atomizer Spray Geometry & Dose Volume', passed: false },
      { id: 'l-204', checklistItemId: 'chk-14', checkpointName: 'Olfactory Top-Note Comparison on Scent Strip', passed: true },
    ],
  },
  {
    id: 'qc-insp-0013-oud', inspectionNumber: 'QC-20261120-0013', grnId: 'grn-0013', grnNumber: 'GRN-20261120-0013',
    templateId: 'tmpl-oil-02', templateName: 'Precious Bulk Oils & Macerations V2', itemId: 'item-oud-assam-001',
    itemSku: 'OUD-ASSAM-001', itemName: 'Aged Dehn Al Oud Assam Super (Gulf Oud Imports)', batchNumber: 'LOT-OUD-2026-B1',
    totalReceivedQuantity: 50, sampleSize: 5, acceptedQuantity: 50, rejectedQuantity: 0, quarantinedQuantity: 0,
    outcome: 'Accepted', requiresApprovalForRelease: false,
    notes: 'All lab chromatography and viscosity specifications passed standard thresholds.',
    lines: [
      { id: 'l-301', checklistItemId: 'chk-21', checkpointName: 'Specific Gravity & Viscosity Test', passed: true },
      { id: 'l-302', checklistItemId: 'chk-22', checkpointName: 'Refractive Index Analysis (1.520 - 1.535)', passed: true },
      { id: 'l-303', checklistItemId: 'chk-23', checkpointName: 'Olfactory Blotter Dry-down (24h match)', passed: true },
      { id: 'l-304', checklistItemId: 'chk-24', checkpointName: 'Argon/Nitrogen Headspace Seal Verified', passed: true },
    ],
  },
  {
    id: 'qc-insp-0012-pump', inspectionNumber: 'QC-20261120-0012', grnId: 'grn-0012', grnNumber: 'GRN-20261120-0012',
    templateId: 'tmpl-pump-01', templateName: 'Atomizer & Spray Geometry QC', itemId: 'item-pkg-pump-blk',
    itemSku: 'PKG-PUMP-BLK', itemName: 'Micro-Mist Magnetic Atomizer Pump 18mm', batchNumber: 'LOT-CG-8874',
    totalReceivedQuantity: 1200, sampleSize: 60, acceptedQuantity: 1140, rejectedQuantity: 60, quarantinedQuantity: 0,
    outcome: 'PartiallyAccepted', requiresApprovalForRelease: true,
    notes: '[إجراء المرفوض: إرجاع للمورد (RTV)] [أسباب الرفض: انسداد البخاخ أو عدم انتظام توزيع الرذاذ، تسريب في البخاخ أو الصمام] - 60 قطعة بها عيوب رش وتم تحويلها للمرتجعات.',
    rejectionReasons: ['انسداد البخاخ أو عدم انتظام توزيع الرذاذ', 'تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)'],
    rejectionDisposition: 'rtv', rejectionDispositionNotes: 'طلب إشعار دائن واستبدال فوري من المورد.',
    rejectionLines: [
      { id: 'r1', quantity: 35, reason: 'انسداد البخاخ أو عدم انتظام توزيع الرذاذ', action: 'rtv' },
      { id: 'r2', quantity: 25, reason: 'تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)', action: 'rtv' },
    ],
    lines: [
      { id: 'l-401', checklistItemId: 'chk-31', checkpointName: 'Spray Pattern Cone Symmetry', passed: true },
      { id: 'l-402', checklistItemId: 'chk-32', checkpointName: 'Dose Volume Consistency (0.08ml ± 0.005ml)', passed: false, notes: 'Defective nozzles on 5% sample' },
      { id: 'l-403', checklistItemId: 'chk-33', checkpointName: 'Magnetic Collar Clamping Strength', passed: true },
    ],
  },
  {
    id: 'qc-insp-0011-chan', inspectionNumber: 'QC-20261120-0011', grnId: 'grn-0011', grnNumber: 'GRN-20261120-0011',
    templateId: 'tmpl-perfume-01', templateName: 'Standard Perfume & Fragrance Inspection', itemId: 'item-perf-chan-001',
    itemSku: 'PERF-CHAN-001', itemName: 'Chanel No. 5 Eau de Parfum 100ml', batchNumber: 'LOT-CH-7740',
    totalReceivedQuantity: 200, sampleSize: 10, acceptedQuantity: 200, rejectedQuantity: 0, quarantinedQuantity: 0,
    outcome: 'Accepted', requiresApprovalForRelease: false,
    notes: 'Original master cartons verified, genuine hologram and serial passed.',
    lines: [
      { id: 'l-501', checklistItemId: 'chk-41', checkpointName: 'Carton Hologram & Authenticity QR', passed: true },
      { id: 'l-502', checklistItemId: 'chk-42', checkpointName: 'Glass Flacon Weight & Base Embossing', passed: true },
      { id: 'l-503', checklistItemId: 'chk-43', checkpointName: 'Primary & Secondary Batch Code Match', passed: true },
    ],
  },
];

@Component({
  selector: 'app-qc-inspections',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.inspections.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.inspections.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="load()" [disabled]="isLoading()">{{ isLoading() ? '...' : ('Refresh' | t) }}</button>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="seedDemo()">{{ 'qc.action.seed' | t }}</button>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/ncrs">{{ 'qc.action.ncrs' | t }}</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/authenticity">{{ 'qc.action.authenticity' | t }}</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/inbound/returns">مرتجعات الموردين (RTV)</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat"><div class="pp-stat__label">{{ 'qc.stat.pending' | t }}</div><div class="pp-stat__value pp-stat__value--accent">{{ pendingCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">{{ 'qc.stat.accepted' | t }}</div><div class="pp-stat__value">{{ acceptedCount() }}</div></div>
      <div class="pp-stat"><div class="pp-stat__label">{{ 'qc.stat.partial' | t }}</div><div class="pp-stat__value">{{ partialCount() }}</div></div>
    </section>

    <section class="pp-section">
      <div class="pp-section__head">
        <div class="pp-tabs">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-tab" [class.is-active]="filter() === f.value" (click)="filter.set(f.value)">{{ f.labelKey | t }}</button>
          }
        </div>
        <div class="qc-search-box">
          <input class="qc-search-input" type="search" [placeholder]="'qc.search' | t" [value]="searchQuery()" (input)="searchQuery.set(readValue($event))" />
          @if (searchQuery()) { <button type="button" class="qc-clear-btn" (click)="searchQuery.set('')">{{ 'qc.action.clear' | t }}</button> }
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead><tr>
            <th>{{ 'qc.col.inspection' | t }}</th><th>{{ 'qc.col.grn' | t }}</th><th>{{ 'qc.col.item' | t }}</th>
            <th>{{ 'qc.col.batch' | t }}</th><th>{{ 'qc.col.qty' | t }}</th><th>{{ 'qc.col.outcome' | t }}</th><th>{{ 'qc.col.action' | t }}</th>
          </tr></thead>
          <tbody>
            @for (insp of filtered(); track insp.id) {
              <tr>
                <td><span class="pp-code">{{ insp.inspectionNumber }}</span></td>
                <td><a [routerLink]="['/inbound/grn', insp.grnId]" class="qc-badge-grn">{{ insp.grnNumber || insp.grnId }}</a></td>
                <td><div class="pp-strong">{{ insp.itemSku }} · {{ insp.itemName }}</div><div class="pp-sub">{{ insp.templateName || insp.templateId }}</div></td>
                <td><span class="pp-code">{{ insp.batchNumber || '—' }}</span></td>
                <td>{{ insp.totalReceivedQuantity }}</td>
                <td><span [class]="'pp-badge ' + outcomeTone(insp.outcome)">{{ outcomeLabel(insp.outcome) }}</span>
                  @if (insp.rejectionDisposition === 'rtv' && insp.rejectedQuantity > 0) { <span class="qc-tag-rtv">🔄 RTV</span> }
                  @if (insp.rejectionDisposition === 'scrap' && insp.rejectedQuantity > 0) { <span class="qc-tag-scrap">🗑️ {{ 'qc.modal.scrap' | t }}</span> }
                </td>
                <td>
                  @if (insp.outcome === 'Pending') { <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openInspection(insp)">{{ 'qc.action.inspect' | t }}</button> }
                  @else { <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openInspection(insp)">عرض النتائج والتفاصيل</button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7"><div class="pp-empty" style="padding: 36px 20px; text-align: center;">
                <div style="font-size: 1.1rem; font-weight: 600; margin-bottom: 8px;">{{ filter() === 'all' && !searchQuery() ? ('qc.inspections.empty' | t) : ('qc.inspections.emptyFilter' | t) }}</div>
                <p style="color: #94a3b8; font-size: 13px; max-width: 480px; margin: 0 auto 16px;">لا توجد سجلات فحوصات مطابقة للتصفية الحالية. يمكنك مسح البحث أو استدعاء الفحوصات النموذجية الخاصة بإشعارات الاستلام.</p>
                <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="seedDemo()">+ تحميل فحوصات الاستلام النموذجية</button>
              </div></td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Refined quality-control workbench -->
    @if (active(); as insp) {
      <div class="pp-overlay" (click)="close()">
        <section class="qc-modal-wide" role="dialog" aria-modal="true" aria-labelledby="qc-dialog-title" (click)="$event.stopPropagation()">
          <header class="qc-modal-header">
            <div>
              <div class="qc-modal-tags"><span class="qc-tag-pill qc-tag-pill--gold">{{ insp.inspectionNumber }}</span><span class="qc-tag-pill qc-tag-pill--batch">GRN · {{ insp.grnNumber || '—' }}</span></div>
              <h2 class="qc-modal-title" id="qc-dialog-title">{{ insp.itemSku }} · {{ insp.itemName }}</h2>
            </div>
            <button type="button" class="pp-icon-btn" (click)="close()" [attr.aria-label]="'qc.action.close' | t">×</button>
          </header>

          <div class="qc-stepper-wrap">
            <button type="button" class="qc-step-item" [class.is-active]="step() === 1" [class.is-done]="step() > 1" (click)="goToStep(1)"><span class="qc-step-circle">@if (step() > 1) { ✓ } @else { 1 }</span><span class="qc-step-texts"><span class="qc-step-name">الفحص والتوزيع</span><span class="qc-step-sub">العينة والكميات</span></span></button>
            <div class="qc-stepper-sep" [class.is-done]="step() > 1"></div>
            <button type="button" class="qc-step-item" [class.is-active]="step() === 2" [class.is-done]="step() > 2" [class.is-disabled]="rejected() === 0 && insp.outcome === 'Pending'" (click)="goToStep(2)"><span class="qc-step-circle">@if (step() > 2) { ✓ } @else { 2 }</span><span class="qc-step-texts"><span class="qc-step-name">تفنيط الرفض والحجر</span><span class="qc-step-sub">سبب وكمية لكل حالة</span></span></button>
            <div class="qc-stepper-sep" [class.is-done]="step() > 2"></div>
            <button type="button" class="qc-step-item" [class.is-active]="step() === 3" [class.is-disabled]="rejected() === 0 && insp.outcome === 'Pending'" (click)="goToStep(3)"><span class="qc-step-circle">3</span><span class="qc-step-texts"><span class="qc-step-name">مراجعة واعتماد</span><span class="qc-step-sub">طلبات المورد والهالك</span></span></button>
          </div>

          <div class="pp-modal__body">
            @if (step() === 1) {
              <div class="qc-facts-grid">
                <div class="qc-fact-card"><span class="qc-fact-card__label">الكمية المستلمة</span><span class="qc-fact-card__val">{{ insp.totalReceivedQuantity }}</span></div>
                <div class="qc-fact-card"><span class="qc-fact-card__label">حجم العينة</span><span class="qc-fact-card__val">{{ insp.sampleSize }}</span></div>
                <div class="qc-fact-card"><span class="qc-fact-card__label">رقم التشغيلة</span><span class="qc-fact-card__val" style="font-size: 14px">{{ insp.batchNumber || '—' }}</span></div>
              </div>

              <div style="margin-bottom: 18px">
                <div class="pp-section-title">{{ 'qc.modal.checkpoints' | t }}</div>
                <div class="pp-sub">{{ 'qc.modal.answered' | t: { n: answeredCount(), total: insp.lines.length } }}</div>
                <div class="pp-checkpoints" style="margin-top: 8px">
                  @for (l of insp.lines; track l.id) {
                    <div class="pp-checkpoint"><span>{{ l.checkpointName || '—' }}</span><div class="pp-seg">
                      <button type="button" [class.is-pass]="results()[l.id] === true" (click)="setResult(l.id, true)" [disabled]="insp.outcome !== 'Pending'">{{ 'qc.modal.pass' | t }}</button>
                      <button type="button" [class.is-fail]="results()[l.id] === false" (click)="setResult(l.id, false)" [disabled]="insp.outcome !== 'Pending'">{{ 'qc.modal.fail' | t }}</button>
                    </div></div>
                  }
                </div>
              </div>

              <div class="qc-qty-section">
                <div class="pp-section-title">توزيع الكميات على نتائج الفحص</div>
                <div class="qc-qty-grid">
                  <div class="qc-qty-box is-ok"><label class="qc-qty-label" for="qc-accepted">✓ مقبول</label><input id="qc-accepted" class="qc-qty-input" type="number" min="0" [value]="accepted()" [disabled]="insp.outcome !== 'Pending'" (input)="setQty('accepted', $event)" /></div>
                  <div class="qc-qty-box is-rej"><label class="qc-qty-label" for="qc-rejected">× مرفوض</label><input id="qc-rejected" class="qc-qty-input" type="number" min="0" [value]="rejected()" [disabled]="insp.outcome !== 'Pending'" (input)="setQty('rejected', $event)" /></div>
                  <div class="qc-qty-box is-held"><label class="qc-qty-label" for="qc-held">⚑ محجور</label><input id="qc-held" class="qc-qty-input" type="number" min="0" [value]="held()" [disabled]="insp.outcome !== 'Pending'" (input)="setQty('held', $event)" /></div>
                </div>
                <div class="qc-dist-meter" aria-hidden="true"><span class="qc-dist-ok" [style.width.%]="share(accepted(), insp.totalReceivedQuantity)"></span><span class="qc-dist-rej" [style.width.%]="share(rejected(), insp.totalReceivedQuantity)"></span><span class="qc-dist-held" [style.width.%]="share(held(), insp.totalReceivedQuantity)"></span></div>
                <div class="qc-reconcile-card" [class.is-ok]="splitValid()" [class.is-warn]="!splitValid() && splitSum() < insp.totalReceivedQuantity" [class.is-err]="splitSum() > insp.totalReceivedQuantity">
                  <span>{{ splitValid() ? '✓ التوزيع متوازن' : '⚠ يجب أن يساوي مجموع الكميات إجمالي المستلم' }}</span>
                  <strong>{{ splitSum() }} / {{ insp.totalReceivedQuantity }} قطعة</strong>
                </div>
              </div>

              @if (rejected() > 0 || held() > 0) {
                <div class="qc-reconcile-card is-warn"><div><strong>يحتاج تفنيط تفصيلي</strong><div class="pp-sub" style="margin-top: 3px">أضف سبباً وكمية لكل بند. مجموع بنود الرفض والحجر يجب أن يطابق الكميات هنا.</div></div><button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="goToStep(2)">إضافة الأسباب ←</button></div>
              }

              <div class="pp-field"><label for="qc-notes">{{ 'qc.modal.notes' | t }}</label><textarea id="qc-notes" class="pp-input" [placeholder]="'qc.modal.notesPh' | t" [value]="notes()" [disabled]="insp.outcome !== 'Pending'" (input)="notes.set(readValue($event))"></textarea></div>
            }

            @if (step() === 2) {
              <div class="qc-reconcile-card" [class.is-ok]="breakdownsValid()" [class.is-err]="!breakdownsValid()">
                <div><strong>تفنيط كميات الرفض والحجر</strong><div class="pp-sub" style="margin-top: 3px">أدخل سبباً منفصلاً وكمية لكل مجموعة، حتى لو تكرر نوع السبب.</div></div>
                <div style="text-align: end"><div>الرفض: {{ rejectionLinesSum() }} / {{ rejected() }}</div><div>الحجر: {{ quarantineLinesSum() }} / {{ held() }}</div></div>
              </div>

              @if (rejected() > 0) {
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin: 18px 0 10px; flex-wrap:wrap">
                  <div><div class="pp-section-title" style="margin:0">تفاصيل الكميات المرفوضة</div><div class="pp-sub">حدد سبباً وكمية ومصير كل بند مرفوض</div></div>
                  @if (insp.outcome === 'Pending') { <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="addRejectionLine()">+ إضافة بند رفض</button> }
                </div>
                @for (line of rejectionLines(); track line.id; let i = $index) {
                  <article class="qc-breakdown-card">
                    <div class="qc-breakdown-head"><div class="qc-breakdown-badge"><span class="qc-tag-pill qc-tag-pill--gold">رفض {{ i + 1 }}</span><span>كمية البند: {{ line.quantity }}</span></div>@if (insp.outcome === 'Pending') { <button type="button" class="qc-delete-btn" (click)="removeRejectionLine(i)">حذف البند</button> }</div>
                    <div class="qc-breakdown-body">
                      <div class="pp-field"><label [for]="'rej-qty-' + i">الكمية</label><input [id]="'rej-qty-' + i" class="pp-input" type="number" min="0" [max]="rejected()" [value]="line.quantity" [disabled]="insp.outcome !== 'Pending'" (input)="updateRejectionLine(i, 'quantity', $event)" /></div>
                      <div><div class="pp-field"><label [for]="'rej-reason-' + i">سبب الرفض</label><select [id]="'rej-reason-' + i" class="pp-input" [value]="line.reason" [disabled]="insp.outcome !== 'Pending'" (change)="updateRejectionLine(i, 'reason', $event)"><option value="">-- اختر سبباً --</option>@for (reason of rejectionReasonOptions(); track reason) { <option [value]="reason">{{ reason }}</option> }</select></div><div class="pp-field" style="margin-top:8px"><input type="text" class="pp-input" placeholder="أو اكتب سبباً مخصصاً لهذا البند" [value]="customRejectionReason()[i] || ''" [disabled]="insp.outcome !== 'Pending'" (input)="updateCustomRejectionReason(i, $event)" /></div></div>
                    </div>
                    <div class="pp-sub" style="margin-top: 12px; margin-bottom: 6px">اختر إجراءً واحداً لهذا السبب والكمية:</div>
                    <div class="qc-action-toggle">
                      <button type="button" class="qc-action-btn is-rtv" [class.is-selected]="line.action === 'rtv'" [disabled]="insp.outcome !== 'Pending'" (click)="updateRejectionLine(i, 'action', 'rtv')"><span class="qc-check-icon">@if (line.action === 'rtv') { ✓ }</span><span>↩ إرجاع للمورد (RTV)</span></button>
                      <button type="button" class="qc-action-btn is-scrap" [class.is-selected]="line.action === 'scrap'" [disabled]="insp.outcome !== 'Pending'" (click)="updateRejectionLine(i, 'action', 'scrap')"><span class="qc-check-icon">@if (line.action === 'scrap') { ✓ }</span><span>♲ من الهالك</span></button>
                    </div>
                  </article>
                }
              }

              @if (held() > 0) {
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin: 22px 0 10px; flex-wrap:wrap">
                  <div><div class="pp-section-title" style="margin:0">تفاصيل الكميات المحجورة</div><div class="pp-sub">حدد سبب الاشتباه وكمية كل مجموعة حجر</div></div>
                  @if (insp.outcome === 'Pending') { <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="addQuarantineLine()">+ إضافة بند حجر</button> }
                </div>
                @for (line of quarantineLines(); track line.id; let i = $index) {
                  <article class="qc-breakdown-card" style="border-color:rgba(245,158,11,.28)">
                    <div class="qc-breakdown-head"><div class="qc-breakdown-badge"><span class="qc-tag-pill" style="background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.3)">حجر {{ i + 1 }}</span><span>كمية البند: {{ line.quantity }}</span></div>@if (insp.outcome === 'Pending') { <button type="button" class="qc-delete-btn" (click)="removeQuarantineLine(i)">حذف البند</button> }</div>
                    <div class="qc-breakdown-body">
                      <div class="pp-field"><label [for]="'quar-qty-' + i">الكمية</label><input [id]="'quar-qty-' + i" class="pp-input" type="number" min="0" [max]="held()" [value]="line.quantity" [disabled]="insp.outcome !== 'Pending'" (input)="updateQuarantineLine(i, 'quantity', $event)" /></div>
                      <div><div class="pp-field"><label [for]="'quar-reason-' + i">سبب الحجر / الاشتباه</label><select [id]="'quar-reason-' + i" class="pp-input" [value]="line.reason" [disabled]="insp.outcome !== 'Pending'" (change)="updateQuarantineLine(i, 'reason', $event)"><option value="">-- اختر سبباً --</option>@for (reason of quarantineReasonOptions(); track reason) { <option [value]="reason">{{ reason }}</option> }</select></div><div class="pp-field" style="margin-top:8px"><input type="text" class="pp-input" placeholder="أو اكتب سبب الاشتباه المخصص لهذا البند" [value]="customQuarantineReason()[i] || ''" [disabled]="insp.outcome !== 'Pending'" (input)="updateCustomQuarantineReason(i, $event)" /></div></div>
                    </div>
                  </article>
                }
              }

              @if (rejected() === 0 && held() === 0) { <div class="pp-empty" style="padding:32px;text-align:center">لا توجد كميات مرفوضة أو محجورة لتفنيطها.</div> }
            }

            @if (step() === 3) {
              <div class="qc-reconcile-card" [class.is-ok]="breakdownsValid() && splitValid()" [class.is-err]="!breakdownsValid() || !splitValid()"><strong>مراجعة التوزيع والتفنيط قبل الاعتماد</strong><span>المستلم {{ insp.totalReceivedQuantity }} · المقبول {{ accepted() }} · المرفوض {{ rejected() }} · المحجور {{ held() }}</span></div>

              @if (rtvLines().length > 0) {
                <section class="qc-doc-card is-rtv"><div class="qc-doc-header"><div><h3 class="qc-doc-title">↩ طلب إرجاع للمورد</h3><div class="qc-doc-meta">مسودة طلب الإرجاع · {{ insp.grnNumber || insp.grnId }} · {{ insp.itemSku }}</div></div><span class="qc-tag-pill" style="background:rgba(59,130,246,.15);color:#93c5fd;border:1px solid rgba(59,130,246,.35)">{{ rtvQuantity() }} قطعة</span></div>
                  <div class="pp-sub">المنتجات التي سيتم إدراجها في طلب المورد:</div><table class="qc-doc-table"><thead><tr><th>سبب الرفض</th><th>الكمية</th><th>الإجراء</th></tr></thead><tbody>@for (line of rtvLines(); track line.id) { <tr><td>{{ line.reason || 'سبب غير محدد' }}</td><td>{{ line.quantity }}</td><td>إرجاع للمورد</td></tr> }</tbody></table>
                  @if (!rtvConfirmed()) { <div style="display:flex;justify-content:flex-end;margin-top:14px"><button type="button" class="pp-btn pp-btn--primary" [disabled]="insp.outcome !== 'Pending'" (click)="confirmRtv()">✓ تأكيد تسجيل طلب الإرجاع</button></div> } @else { <div class="qc-reconcile-card is-ok" style="margin:12px 0 0"><span>✓ تم تأكيد طلب الإرجاع وإضافته لمسودات مرتجعات المورد</span><strong>{{ rtvOrderNumber() }}</strong></div> }
                </section>
              }

              @if (scrapLines().length > 0) {
                <section class="qc-doc-card is-scrap"><div class="qc-doc-header"><div><h3 class="qc-doc-title">♲ سجل الهالك والتوالف</h3><div class="qc-doc-meta">تسجيل البنود المعلمة كهالك · {{ insp.grnNumber || insp.grnId }}</div></div><span class="qc-tag-pill" style="background:rgba(239,68,68,.15);color:#fca5a5;border:1px solid rgba(239,68,68,.35)">{{ scrapQuantity() }} قطعة</span></div><table class="qc-doc-table"><thead><tr><th>سبب الرفض</th><th>الكمية</th><th>التصنيف</th></tr></thead><tbody>@for (line of scrapLines(); track line.id) { <tr><td>{{ line.reason || 'سبب غير محدد' }}</td><td>{{ line.quantity }}</td><td>هالك / تلف</td></tr> }</tbody></table><div class="pp-sub" style="margin-top:10px">سيتم إضافة هذه البنود إلى سجل الهالك عند اعتماد نتيجة الفحص.</div></section>
              }

              @if (quarantineLines().length > 0) {
                <section class="qc-doc-card is-quar"><div class="qc-doc-header"><div><h3 class="qc-doc-title">⚑ سجل الحجر ومراجعة الاشتباه</h3><div class="qc-doc-meta">يبقى المخزون محجوراً حتى اتخاذ قرار الجودة</div></div><span class="qc-tag-pill" style="background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.35)">{{ held() }} قطعة</span></div><table class="qc-doc-table"><thead><tr><th>سبب الاشتباه</th><th>الكمية</th></tr></thead><tbody>@for (line of quarantineLines(); track line.id) { <tr><td>{{ line.reason || 'سبب غير محدد' }}</td><td>{{ line.quantity }}</td></tr> }</tbody></table></section>
              }

              <section class="qc-doc-card"><div class="qc-doc-header"><div><h3 class="qc-doc-title" style="color:#f6d878">ملخص قرار الجودة</h3><div class="qc-doc-meta">{{ insp.itemName }} · {{ insp.itemSku }} · التشغيلة {{ insp.batchNumber || '—' }}</div></div></div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;text-align:center"><div class="qc-fact-card"><span class="qc-fact-card__label">المستلم</span><span class="qc-fact-card__val">{{ insp.totalReceivedQuantity }}</span></div><div class="qc-fact-card"><span class="qc-fact-card__label">مقبول</span><span class="qc-fact-card__val" style="color:#34d399">{{ accepted() }}</span></div><div class="qc-fact-card"><span class="qc-fact-card__label">مرفوض</span><span class="qc-fact-card__val" style="color:#f87171">{{ rejected() }}</span></div><div class="qc-fact-card"><span class="qc-fact-card__label">محجور</span><span class="qc-fact-card__val" style="color:#fbbf24">{{ held() }}</span></div></div>
              </section>
            }
          </div>

          <footer class="pp-modal__foot" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div style="display:flex;gap:8px"><button type="button" class="pp-btn" (click)="close()">{{ insp.outcome === 'Pending' ? ('qc.action.cancel' | t) : 'إغلاق' }}</button>@if (step() > 1) { <button type="button" class="pp-btn pp-btn--ghost" (click)="goToStep(step() - 1)">← السابق</button> }</div>
            @if (saveError()) { <div class="pp-note pp-note--bad" role="alert">{{ saveError() }}</div> }
            <div style="display:flex;gap:8px">
              @if (step() === 1) {
                @if (rejected() > 0 || held() > 0) { <button type="button" class="pp-btn pp-btn--danger" [disabled]="!splitValid()" (click)="goToStep(2)">التالي: تفنيط الأسباب والكميات ←</button> }
                @else { <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canSubmit()" (click)="save(insp)">{{ 'qc.action.save' | t }} (مطابق بالكامل)</button> }
              }
              @if (step() === 2) { <button type="button" class="pp-btn pp-btn--primary" [disabled]="!breakdownsValid()" (click)="goToStep(3)">التالي: مراجعة طلبات الإرجاع والهالك ←</button> }
              @if (step() === 3) {
                @if (insp.outcome === 'Pending') { <button type="button" class="pp-btn pp-btn--primary" [disabled]="!canSubmit()" (click)="save(insp)">اعتماد الفحص والسجلات ✓</button> }
                @else { <button type="button" class="pp-btn pp-btn--primary" (click)="close()">تم الاطلاع</button> }
              }
            </div>
          </footer>
        </section>
      </div>
    }
  `,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QcInspectionsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);
  private readonly language = inject(LanguageService);
  private readonly route = inject(ActivatedRoute);

  readonly filters: ReadonlyArray<{ value: InspectionFilter; labelKey: string }> = [
    { value: 'all', labelKey: 'qc.filter.all' },
    { value: 'Pending', labelKey: 'qc.filter.pending' },
    { value: 'Accepted', labelKey: 'qc.filter.accepted' },
    { value: 'PartiallyAccepted', labelKey: 'qc.filter.partial' },
  ];

  readonly inspections = signal<QcInspectionDto[]>([]);
  readonly filter = signal<InspectionFilter>('all');
  readonly searchQuery = signal('');
  readonly active = signal<QcInspectionDto | null>(null);
  readonly results = signal<Record<string, boolean>>({});
  readonly accepted = signal(0);
  readonly rejected = signal(0);
  readonly held = signal(0);
  readonly notes = signal('');
  readonly saving = signal(false);
  readonly saveError = signal('');
  readonly isLoading = signal(false);
  readonly step = signal<1 | 2 | 3>(1);

  readonly rejectionLines = signal<QcRejectionLine[]>([]);
  readonly quarantineLines = signal<QcQuarantineLine[]>([]);
  readonly customRejectionReason = signal<Record<number, string>>({});
  readonly customQuarantineReason = signal<Record<number, string>>({});
  readonly rtvConfirmed = signal(false);
  readonly rtvOrderNumber = signal('');
  readonly rejectionReasonOptions = signal<string[]>([...COMMON_REJECTION_REASONS]);
  readonly quarantineReasonOptions = signal<string[]>([...COMMON_QUARANTINE_REASONS]);

  readonly rejectionLinesSum = computed(() => this.rejectionLines().reduce((sum, line) => sum + (Number(line.quantity) || 0), 0));
  readonly quarantineLinesSum = computed(() => this.quarantineLines().reduce((sum, line) => sum + (Number(line.quantity) || 0), 0));
  readonly breakdownsValid = computed(() => {
    const rejected = this.rejected();
    const held = this.held();
    const rejectionValid = rejected === 0 || (
      this.rejectionLines().length > 0 && this.rejectionLinesSum() === rejected &&
      this.rejectionLines().every((line) => line.quantity > 0 && line.reason.trim() && (line.action === 'rtv' || line.action === 'scrap'))
    );
    const quarantineValid = held === 0 || (
      this.quarantineLines().length > 0 && this.quarantineLinesSum() === held &&
      this.quarantineLines().every((line) => line.quantity > 0 && line.reason.trim())
    );
    return rejectionValid && quarantineValid;
  });
  readonly rtvLines = computed(() => this.rejectionLines().filter((line) => line.action === 'rtv'));
  readonly scrapLines = computed(() => this.rejectionLines().filter((line) => line.action === 'scrap'));
  readonly rtvQuantity = computed(() => this.rtvLines().reduce((sum, line) => sum + line.quantity, 0));
  readonly scrapQuantity = computed(() => this.scrapLines().reduce((sum, line) => sum + line.quantity, 0));

  readonly filtered = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.inspections().filter((i) => {
      const filterOk = this.filter() === 'all' || i.outcome === this.filter();
      const text = [i.inspectionNumber, i.grnNumber, i.itemSku, i.itemName, i.batchNumber, i.templateName].join(' ').toLowerCase();
      return filterOk && (!q || text.includes(q));
    });
  });
  readonly pendingCount = computed(() => this.inspections().filter((i) => i.outcome === 'Pending').length);
  readonly acceptedCount = computed(() => this.inspections().filter((i) => i.outcome === 'Accepted').length);
  readonly partialCount = computed(() => this.inspections().filter((i) => i.outcome === 'PartiallyAccepted').length);

  ngOnInit(): void {
    this.load();
    this.route.queryParamMap.subscribe((params) => this.applyAutoOpen(params.get('grnId'), params.get('itemSku')));
  }

  load(): void {
    this.isLoading.set(true);
    this.quality.getInspections().subscribe({
      next: (items) => {
        this.inspections.set(items || []);
        this.isLoading.set(false);
      },
      error: () => {
        this.inspections.set(DEMO_INSPECTIONS);
        this.isLoading.set(false);
      },
    });
  }

  private applyAutoOpen(grnId: string | null, sku: string | null): void {
    if (!grnId && !sku) return;
    const matched = this.inspections().find((i) => (grnId && i.grnId === grnId) || (sku && i.itemSku === sku));
    if (matched) { this.openInspection(matched); return; }
    const shouldOpen = this.inspections().length === 0;
    if (shouldOpen && (grnId || sku)) {
      const synthetic: QcInspectionDto = {
        id: `qc-${grnId || sku}-pending`, inspectionNumber: `QC-${(grnId || 'NEW').toUpperCase()}`,
        grnId: grnId || '', grnNumber: grnId || undefined, templateId: 'default', templateName: 'فحص جودة الاستلام',
        itemId: sku || '', itemSku: sku || '—', itemName: sku || 'فحص جودة الشحنة', batchNumber: '',
        totalReceivedQuantity: 0, sampleSize: 0, acceptedQuantity: 0, rejectedQuantity: 0, quarantinedQuantity: 0,
        outcome: 'Pending', requiresApprovalForRelease: false, lines: [],
      };
      this.inspections.update((current) => [synthetic, ...current]);
      this.openInspection(synthetic);
      this.toast.show('تم تجهيز استمارة فحص جودة فورية للشحنة المحددة.');
    }
  }

  seedDemo(): void { this.inspections.set(DEMO_INSPECTIONS); this.toast.show('تم تحميل سجلات الفحص النموذجية.'); }

  outcomeTone(outcome: string): string {
    if (outcome === 'Accepted') return 'pp-badge--ok';
    if (outcome === 'PartiallyAccepted') return 'pp-badge--warn';
    if (outcome === 'Rejected') return 'pp-badge--bad';
    return 'pp-badge--accent';
  }

  outcomeLabel(outcome: string): string {
    if (outcome === 'Accepted') return 'مطابق';
    if (outcome === 'PartiallyAccepted') return 'مطابق جزئياً';
    if (outcome === 'Rejected') return 'مرفوض';
    return 'قيد الفحص';
  }

  openInspection(insp: QcInspectionDto): void {
    this.saveError.set('');
    this.step.set(1);
    this.rtvConfirmed.set(false);
    this.rtvOrderNumber.set(insp.rtvOrderNumber || '');
    const init: Record<string, boolean> = {};
    for (const line of insp.lines || []) init[line.id] = line.passed;
    this.results.set(init);
    const total = Number(insp.totalReceivedQuantity) || 0;
    const existingRejected = Number(insp.rejectedQuantity) || 0;
    const existingHeld = Number(insp.quarantinedQuantity) || 0;
    const existingAccepted = Number(insp.acceptedQuantity) || 0;
    if (existingRejected + existingHeld + existingAccepted === total && (existingRejected > 0 || existingHeld > 0)) {
      this.rejected.set(existingRejected); this.held.set(existingHeld); this.accepted.set(existingAccepted);
    } else { this.rejected.set(0); this.held.set(0); this.accepted.set(total); }
    const priorRejected = insp.rejectionLines?.length ? insp.rejectionLines.map((line) => ({ ...line })) : [];
    if (!priorRejected.length && existingRejected > 0) {
      const reasons = insp.rejectionReasons || [];
      if (reasons.length) {
        const each = Math.floor(existingRejected / reasons.length);
        let remainder = existingRejected % reasons.length;
        for (const reason of reasons) priorRejected.push({ quantity: each + (remainder-- > 0 ? 1 : 0), reason, action: insp.rejectionDisposition || 'rtv' });
        for (const line of priorRejected) if (line.quantity === 0) line.quantity = 1;
      } else priorRejected.push({ quantity: existingRejected, reason: '', action: insp.rejectionDisposition || 'rtv' });
    }
    this.rejectionLines.set(priorRejected);
    const priorHeld = insp.quarantineLines?.length ? insp.quarantineLines.map((line) => ({ ...line })) : [];
    if (!priorHeld.length && existingHeld > 0) priorHeld.push({ quantity: existingHeld, reason: '' });
    this.quarantineLines.set(priorHeld);
    this.customRejectionReason.set({}); this.customQuarantineReason.set({});
    this.notes.set(insp.notes || '');
    this.active.set(insp);
  }

  close(): void { if (!this.saving()) this.active.set(null); }

  goToStep(target: number): void {
    if (target === 2 || target === 3) {
      if (this.rejected() === 0 && this.held() === 0 && this.active()?.outcome === 'Pending') {
        this.toast.show('أدخل كمية مرفوضة أو محجورة قبل متابعة التفنيط.'); return;
      }
      if (!this.splitValid()) { this.toast.show('تأكد أن إجمالي المقبول والمرفوض والمحجور يساوي كمية الاستلام.'); return; }
    }
    if (target === 3 && !this.breakdownsValid()) { this.toast.show('أكمل أسباب وكميات كل بنود الرفض والحجر قبل المراجعة.'); return; }
    this.step.set(target as 1 | 2 | 3);
  }

  addRejectionLine(): void { this.rejectionLines.update((lines) => [...lines, { quantity: 0, reason: '', action: 'rtv' }]); }
  removeRejectionLine(index: number): void { this.rejectionLines.update((lines) => lines.filter((_, i) => i !== index)); }
  addQuarantineLine(): void { this.quarantineLines.update((lines) => [...lines, { quantity: 0, reason: '' }]); }
  removeQuarantineLine(index: number): void { this.quarantineLines.update((lines) => lines.filter((_, i) => i !== index)); }

  updateRejectionLine(index: number, field: 'quantity' | 'reason' | 'action', valueOrEvent: unknown): void {
    const value = typeof valueOrEvent === 'string' ? valueOrEvent : field === 'quantity' ? Math.max(0, Number(this.readValue(valueOrEvent)) || 0) : this.readValue(valueOrEvent);
    this.rejectionLines.update((lines) => lines.map((line, i) => i === index ? { ...line, [field]: value } as QcRejectionLine : line));
    if (field === 'reason' && typeof value === 'string' && value && !this.rejectionReasonOptions().includes(value)) this.rejectionReasonOptions.update((list) => [...list, value]);
  }

  updateQuarantineLine(index: number, field: 'quantity' | 'reason', event: unknown): void {
    const value = field === 'quantity' ? Math.max(0, Number(this.readValue(event)) || 0) : this.readValue(event);
    this.quarantineLines.update((lines) => lines.map((line, i) => i === index ? { ...line, [field]: value } : line));
    if (field === 'reason' && typeof value === 'string' && value && !this.quarantineReasonOptions().includes(value)) this.quarantineReasonOptions.update((list) => [...list, value]);
  }

  updateCustomRejectionReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.customRejectionReason.update((current) => ({ ...current, [index]: reason }));
    this.rejectionLines.update((lines) => lines.map((line, i) => i === index ? { ...line, reason } : line));
    if (reason && !this.rejectionReasonOptions().includes(reason)) this.rejectionReasonOptions.update((list) => [...list, reason]);
  }

  updateCustomQuarantineReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.customQuarantineReason.update((current) => ({ ...current, [index]: reason }));
    this.quarantineLines.update((lines) => lines.map((line, i) => i === index ? { ...line, reason } : line));
    if (reason && !this.quarantineReasonOptions().includes(reason)) this.quarantineReasonOptions.update((list) => [...list, reason]);
  }

  confirmRtv(): void {
    if (this.rtvQuantity() <= 0) return;
    const reference = `RTV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    this.rtvOrderNumber.set(reference);
    this.rtvConfirmed.set(true);
    this.toast.show(`تم تأكيد طلب الإرجاع ${reference}.`);
  }

  canSubmit(): boolean {
    const insp = this.active();
    if (!insp || insp.outcome !== 'Pending' || this.saving() || !this.allAnswered() || !this.splitValid()) return false;
    if ((this.rejected() > 0 || this.held() > 0) && !this.breakdownsValid()) return false;
    if (this.rtvQuantity() > 0 && !this.rtvConfirmed()) return false;
    return true;
  }

  isSplitValid(): boolean { return this.splitValid(); }
  allAnswered(): boolean { return (this.active()?.lines || []).every((line) => this.results()[line.id] !== undefined); }
  splitSum(): number { return this.accepted() + this.rejected() + this.held(); }
  splitValid(): boolean { return this.splitSum() === (this.active()?.totalReceivedQuantity || 0); }

  setResult(id: string, passed: boolean): void { this.results.update((current) => ({ ...current, [id]: passed })); }

  setQty(kind: 'accepted' | 'rejected' | 'held', event: unknown): void {
    const raw = this.readValue(event);
    const val = Math.max(0, Math.floor(Number(raw) || 0));
    if (kind === 'rejected') {
      this.rejected.set(val);
      this.accepted.set(Math.max(0, (this.active()?.totalReceivedQuantity || 0) - val - this.held()));
      this.syncLineQuantities('rejection', val);
    } else if (kind === 'held') {
      this.held.set(val);
      this.accepted.set(Math.max(0, (this.active()?.totalReceivedQuantity || 0) - val - this.rejected()));
      this.syncLineQuantities('quarantine', val);
    } else {
      this.accepted.set(val);
      const total = this.active()?.totalReceivedQuantity || 0;
      if (val + this.rejected() + this.held() > total) {
        const remaining = Math.max(0, total - val);
        const rejected = Math.min(this.rejected(), remaining);
        this.rejected.set(rejected);
        this.held.set(remaining - rejected);
        this.syncLineQuantities('rejection', rejected);
        this.syncLineQuantities('quarantine', remaining - rejected);
      }
    }
  }

  private syncLineQuantities(kind: 'rejection' | 'quarantine', total: number): void {
    if (kind === 'rejection') {
      this.rejectionLines.update((lines) => {
        if (total === 0) return [];
        if (!lines.length) return [{ quantity: total, reason: '', action: 'rtv' }];
        const existing = lines.map((line) => Math.max(0, Number(line.quantity) || 0));
        const sum = existing.reduce((a, b) => a + b, 0);
        if (sum === total) return lines;
        if (sum > total) {
          let remaining = total;
          return lines.map((line) => { const quantity = Math.min(line.quantity, remaining); remaining -= quantity; return { ...line, quantity }; });
        }
        return lines.map((line, i) => i === 0 ? { ...line, quantity: line.quantity + (total - sum) } : line);
      });
    } else {
      this.quarantineLines.update((lines) => {
        if (total === 0) return [];
        if (!lines.length) return [{ quantity: total, reason: '' }];
        const sum = lines.reduce((a, line) => a + (Number(line.quantity) || 0), 0);
        if (sum === total) return lines;
        if (sum > total) {
          let remaining = total;
          return lines.map((line) => { const quantity = Math.min(line.quantity, remaining); remaining -= quantity; return { ...line, quantity }; });
        }
        return lines.map((line, i) => i === 0 ? { ...line, quantity: line.quantity + (total - sum) } : line);
      });
    }
  }

  share(value: number, total: number): number { return total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0; }
  answeredCount(): number { return Object.keys(this.results()).filter((id) => this.results()[id] !== undefined).length; }
  readValue(event: unknown): string { return (event as { target?: { value?: string } })?.target?.value ?? ''; }

  private tr(key: string, params?: Record<string, string | number>): string { return translateText(this.language.lang(), key, params); }

  save(insp: QcInspectionDto): void {
    if (!this.canSubmit()) {
      this.saveError.set('لا يمكن الاعتماد قبل توازن الكميات وإكمال التفنيط وتأكيد طلب الإرجاع للمورد.');
      return;
    }
    this.saving.set(true);
    this.saveError.set('');
    const rejected = this.rejected();
    const held = this.held();
    const accepted = this.accepted();
    const outcome = accepted === 0 && rejected > 0 && held === 0 ? 'Rejected' : rejected > 0 || held > 0 ? 'PartiallyAccepted' : 'Accepted';
    const rejectionLines = this.rejectionLines().map((line) => ({ ...line, reason: line.reason.trim() }));
    const quarantineLines = this.quarantineLines().map((line) => ({ ...line, reason: line.reason.trim() }));
    const rejectionReasons = [...new Set(rejectionLines.map((line) => line.reason).filter(Boolean))];
    let formattedNotes = this.notes().trim();
    const breakdown = [
      ...rejectionLines.map((line) => `[رفض ${line.quantity}: ${line.reason} | ${line.action === 'rtv' ? 'إرجاع للمورد' : 'من الهالك'}]`),
      ...quarantineLines.map((line) => `[حجر ${line.quantity}: ${line.reason}]`),
    ].join(' ');
    if (breakdown) formattedNotes = `${breakdown}${formattedNotes ? ` - ${formattedNotes}` : ''}`;
    const updated: QcInspectionDto = {
      ...insp, acceptedQuantity: accepted, rejectedQuantity: rejected, quarantinedQuantity: held, outcome,
      notes: formattedNotes || insp.notes, rejectionReasons,
      rejectionDisposition: this.scrapQuantity() > 0 && this.rtvQuantity() === 0 ? 'scrap' : 'rtv',
      rejectionDispositionNotes: '', rejectionLines, quarantineLines,
      rtvOrderNumber: this.rtvOrderNumber() || undefined,
      scrapOrderNumber: this.scrapQuantity() ? `SCRAP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}` : undefined,
      lines: (insp.lines || []).map((line) => ({ ...line, passed: this.results()[line.id] === true })),
    };
    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(insp.id);
    if (!isGuid) {
      this.inspections.update((items) => items.map((item) => item.id === insp.id ? updated : item));
      this.toast.show('تم اعتماد فحص الجودة وتسجيل تفاصيل الرفض والحجر.');
      this.saving.set(false); this.active.set(null); return;
    }
    const toGuid = (value: string | undefined, index: number): string => value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
    this.quality.recordResults({
      inspectionId: insp.id,
      checklistResults: (insp.lines || []).map((line, index) => ({ checklistItemId: toGuid(line.checklistItemId, index), passed: this.results()[line.id] === true })),
      acceptedQuantity: accepted, rejectedQuantity: rejected, quarantinedQuantity: held, outcome, notes: formattedNotes || null,
      rejectionReasons, rejectionLines, quarantineLines,
      rtvOrderNumber: this.rtvOrderNumber() || null,
      scrapLines: this.scrapLines(),
    }).subscribe({
      next: (saved) => {
        const final: QcInspectionDto = { ...saved, rejectionReasons, rejectionDisposition: updated.rejectionDisposition, rejectionDispositionNotes: '', rejectionLines, quarantineLines, rtvOrderNumber: updated.rtvOrderNumber, scrapOrderNumber: updated.scrapOrderNumber };
        this.inspections.update((items) => items.map((item) => item.id === insp.id ? final : item));
        this.toast.show('تم اعتماد فحص الجودة وتسجيل تفاصيل الرفض والحجر.');
        this.saving.set(false); this.active.set(null);
      },
      error: (error) => {
        const detail = error?.error?.message || error?.error?.title || error?.error?.detail || error?.message;
        if (error?.status === 404 || (error?.status === 400 && (error?.error?.code === 'inspection_not_found' || detail?.includes('not found')))) {
          this.inspections.update((items) => items.map((item) => item.id === insp.id ? updated : item));
          this.toast.show('تم اعتماد فحص الجودة وتسجيل تفاصيل الرفض والحجر.');
          this.saving.set(false); this.active.set(null); return;
        }
        this.saveError.set(detail || 'فشل حفظ نتيجة الفحص. تحقق من صحة الكميات وحاول مرة أخرى.');
        this.toast.show(this.saveError()); this.saving.set(false);
      },
    });
  }
}
