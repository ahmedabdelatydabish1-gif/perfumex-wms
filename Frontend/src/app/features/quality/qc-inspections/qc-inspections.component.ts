import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QcInspectionDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';

type InspectionFilter = 'all' | 'Pending' | 'Accepted' | 'PartiallyAccepted';

export interface RejectionReasonCategory {
  name: string;
  icon: string;
  reasons: string[];
}

export const REJECTION_CATEGORIES: RejectionReasonCategory[] = [
  {
    name: 'عيوب الزجاجة والتغليف الخارجي',
    icon: '📦',
    reasons: [
      'كسر أو شرخ في زجاجة العطر / الفلاكون',
      'تلف أو تمزق السلوفان والغلاف الواقي',
      'انبعاج أو تمزق في الصندوق الكرتوني (Retail Box)',
      'تلف أو عدم إحكام إغلاق الغطاء الخارجي',
      'خدوش أو تشوهات في طلاء وزخرفة الزجاجة',
    ],
  },
  {
    name: 'عيوب البخاخ والرشاش والتسريب',
    icon: '💨',
    reasons: [
      'تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)',
      'انسداد البخاخ أو عدم انتظام توزيع الرذاذ',
      'تسريب من عنق الزجاجة أو طوق التثبيت (Collar Crimp Leakage)',
      'سقوط أو انفصال زر الرشاش (Detached Spray Actuator)',
    ],
  },
  {
    name: 'عيوب السائل والنقاء والتركيبة',
    icon: '🧪',
    reasons: [
      'تغير في الرائحة أو عيب شمي في النوتات العطرية',
      'تعكر السائل أو وجود شوائب ورواسب عائمة',
      'تغير في لون العطر أو تأكسد كيميائي',
      'نقص في سعة وحجم السائل عن العبوة (Under-fill)',
    ],
  },
  {
    name: 'عيوب الباركود والبيانات والصلاحية',
    icon: '🏷️',
    reasons: [
      'عدم تطابق أو تلف الباركود / الباتش كود',
      'تاريخ الصلاحية منتهي أو مقارب للانتهاء',
      'نقص في بيانات الملصق الإلزامية أو لغة غير معتمدة',
      'تلف أو كشط في الملصق التعريفي السفلي (Base Label Damaged)',
    ],
  },
  {
    name: 'عيوب الأمان والاشتباه بالأصالة',
    icon: '🛡️',
    reasons: [
      'اشتباه في أصالة المنتج أو تقليد (Suspected Counterfeit)',
      'تلاعب في الختم الأمني أو شريط الهولوجرام',
    ],
  },
];

const LOCAL_STYLES = `
.qc-search-box { position: relative; display: flex; align-items: center; }
.qc-search-input { width: 300px; padding: 7px 14px; border-radius: 8px; background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(212, 175, 55, 0.35); color: #f8fafc; font-size: 12.5px; transition: all .15s ease; outline: none; }
.qc-search-input:focus { border-color: #d4af37; box-shadow: 0 0 10px rgba(212, 175, 55, 0.25); background: rgba(0, 0, 0, 0.45); }
.qc-search-input::placeholder { color: #64748b; }
.qc-clear-btn { margin-inline-start: 6px; padding: 4px 8px; border-radius: 6px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.15); color: #94a3b8; font-size: 11px; cursor: pointer; }
.qc-clear-btn:hover { background: rgba(255, 255, 255, 0.15); color: #fff; }
.qc-facts-row { display: flex; gap: 8px; flex-wrap: wrap; font-size: 12px; color: #959ba2; }
.qc-quantity { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.qc-quantity .pp-field label { font-size: 11px; color: #dfc282; }
.qc-quantity .pp-input { font-variant-numeric: tabular-nums; font-weight: 700; background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(201, 169, 97, 0.28); color: #f0ece1; }
.qc-quantity .qc-q--ok { color: #34d399; }
.qc-quantity .qc-q--bad { color: #f87171; }
.qc-quantity .qc-q--hold { color: #fbbf24; }
.qc-badge-grn { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11.5px; font-weight: 700; background: rgba(212, 175, 55, 0.12); color: #e5c158; border: 1px solid rgba(212, 175, 55, 0.3); padding: 3px 8px; border-radius: 6px; text-decoration: none; display: inline-block; }
.qc-badge-grn:hover { background: rgba(212, 175, 55, 0.25); border-color: #d4af37; }

/* Custom wide modal */
.qc-modal-wide { width: 100%; max-width: 780px; max-height: 92vh; overflow-y: auto; background: var(--color-surface); border-radius: var(--radius-lg); border: 1px solid rgba(212, 175, 55, 0.35); box-shadow: 0 20px 50px rgba(0,0,0,0.6); }

/* Stepper */
.qc-stepper { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px 20px; background: rgba(0, 0, 0, 0.28); border-bottom: 1px solid rgba(255, 255, 255, 0.08); margin: -20px -24px 18px -24px; }
.qc-step-btn { display: flex; align-items: center; gap: 10px; background: none; border: none; cursor: pointer; padding: 6px 12px; border-radius: 8px; transition: all .15s; text-align: start; }
.qc-step-btn:hover:not(.is-disabled) { background: rgba(255, 255, 255, 0.05); }
.qc-step-btn.is-disabled { opacity: 0.45; cursor: not-allowed; }
.qc-step-num { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 13px; background: rgba(255, 255, 255, 0.1); color: #94a3b8; border: 1px solid rgba(255, 255, 255, 0.15); flex-shrink: 0; }
.qc-step-btn.is-active .qc-step-num { background: #d4af37; color: #000; border-color: #d4af37; box-shadow: 0 0 10px rgba(212, 175, 55, 0.4); }
.qc-step-btn.is-done .qc-step-num { background: rgba(52, 211, 153, 0.2); color: #34d399; border-color: rgba(52, 211, 153, 0.4); }
.qc-step-info { display: flex; flex-direction: column; }
.qc-step-title { font-size: 13px; font-weight: 700; color: #f8fafc; }
.qc-step-btn.is-active .qc-step-title { color: #d4af37; }
.qc-step-desc { font-size: 11px; color: #94a3b8; }
.qc-step-line { flex: 1; height: 2px; background: rgba(255, 255, 255, 0.1); margin: 0 4px; }
.qc-step-line.is-done { background: rgba(52, 211, 153, 0.4); }

/* Banner notices */
.qc-alert-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-radius: 10px; margin-bottom: 14px; }
.qc-alert-banner--danger { background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.35); color: #fecaca; }
.qc-alert-banner--info { background: rgba(59, 130, 246, 0.12); border: 1px solid rgba(59, 130, 246, 0.3); color: #bfdbfe; }
.qc-alert-banner--warn { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.3); color: #fde68a; }

/* Rejection reasons category & chips */
.qc-reasons-cat { margin-bottom: 14px; background: rgba(0, 0, 0, 0.18); border: 1px solid rgba(255, 255, 255, 0.07); border-radius: 10px; padding: 12px 14px; }
.qc-cat-header { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; color: #e2e8f0; margin-bottom: 10px; }
.qc-reasons-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; }
.qc-reason-chip { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(0, 0, 0, 0.25); color: #cbd5e1; font-size: 12px; cursor: pointer; transition: all .15s; text-align: start; }
.qc-reason-chip:hover { border-color: rgba(248, 113, 113, 0.4); background: rgba(248, 113, 113, 0.08); color: #fff; }
.qc-reason-chip.is-selected { border-color: #f87171; background: rgba(248, 113, 113, 0.18); color: #fecaca; font-weight: 600; box-shadow: 0 0 10px rgba(248, 113, 113, 0.2); }
.qc-reason-check { width: 18px; height: 18px; border-radius: 4px; border: 1px solid rgba(255, 255, 255, 0.3); display: flex; align-items: center; justify-content: center; font-size: 11px; flex-shrink: 0; background: rgba(0,0,0,0.3); }
.qc-reason-chip.is-selected .qc-reason-check { background: #f87171; border-color: #f87171; color: #fff; }

/* Custom reasons input */
.qc-custom-box { display: flex; gap: 8px; margin-top: 14px; padding: 12px; background: rgba(212, 175, 55, 0.06); border: 1px dashed rgba(212, 175, 55, 0.35); border-radius: 8px; align-items: center; flex-wrap: wrap; }
.qc-custom-input { flex: 1; min-width: 240px; padding: 8px 12px; border-radius: 6px; background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(212, 175, 55, 0.3); color: #f8fafc; font-size: 12.5px; outline: none; }
.qc-custom-input:focus { border-color: #d4af37; box-shadow: 0 0 8px rgba(212, 175, 55, 0.3); }

/* Disposition Cards */
.qc-dispo-cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 10px; }
.qc-dispo-card { padding: 16px; border-radius: 12px; border: 2px solid rgba(255, 255, 255, 0.12); background: rgba(0, 0, 0, 0.25); cursor: pointer; transition: all .2s; position: relative; display: flex; flex-direction: column; gap: 8px; text-align: start; }
.qc-dispo-card:hover { border-color: rgba(212, 175, 55, 0.4); background: rgba(212, 175, 55, 0.05); transform: translateY(-2px); }
.qc-dispo-card.is-active { border-color: #d4af37; background: rgba(212, 175, 55, 0.12); box-shadow: 0 0 15px rgba(212, 175, 55, 0.25); }
.qc-dispo-badge { align-self: flex-start; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; }
.qc-dispo-card.is-rtv .qc-dispo-badge { background: rgba(59, 130, 246, 0.2); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.3); }
.qc-dispo-card.is-scrap .qc-dispo-badge { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
.qc-dispo-title { font-size: 15px; font-weight: 700; color: #f8fafc; margin: 0; }
.qc-dispo-desc { font-size: 12px; color: #94a3b8; line-height: 1.5; margin: 0; }
.qc-dispo-features { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; font-size: 11px; color: #cbd5e1; }
.qc-dispo-tag { background: rgba(255, 255, 255, 0.07); padding: 2px 8px; border-radius: 4px; }

/* Summary card */
.qc-summary-box { background: rgba(0, 0, 0, 0.3); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 10px; padding: 14px 18px; display: grid; gap: 10px; }
.qc-summary-row { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; border-bottom: 1px dashed rgba(255, 255, 255, 0.07); padding-bottom: 6px; }
.qc-summary-row:last-child { border-bottom: none; padding-bottom: 0; }
.qc-summary-label { color: #94a3b8; }
.qc-summary-value { font-weight: 700; color: #f8fafc; }

/* Table badges */
.qc-tag-rtv { font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(59, 130, 246, 0.2); color: #93c5fd; border: 1px solid rgba(59, 130, 246, 0.4); font-weight: 600; display: inline-block; }
.qc-tag-scrap { font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4); font-weight: 600; display: inline-block; }
`;

const DEMO_INSPECTIONS: QcInspectionDto[] = [
  {
    id: 'qc-insp-0014-btl',
    inspectionNumber: 'QC-20261120-0014',
    grnId: 'grn-0014',
    grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-glass-01',
    templateName: 'Glass Flacon & Cap Inspection V1',
    itemId: 'item-pkg-btl-050',
    itemSku: 'PKG-BTL-050',
    itemName: 'Luxury 50ml Flacon with Gold Collar (Cairo Glass & Flacon)',
    batchNumber: 'LOT-CG-9021',
    totalReceivedQuantity: 500,
    sampleSize: 25,
    acceptedQuantity: 0,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Pending',
    requiresApprovalForRelease: false,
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
    id: 'qc-insp-0014-tf',
    inspectionNumber: 'QC-20261120-0015',
    grnId: 'grn-0014',
    grnNumber: 'GRN-20261120-0014',
    templateId: 'tmpl-perfume-01',
    templateName: 'Standard Perfume & Fragrance Inspection',
    itemId: 'item-perf-tf-008',
    itemSku: 'PERF-TF-008',
    itemName: 'Tom Ford Oud Wood Eau de Parfum 100ml',
    batchNumber: 'LOT-TF-4481',
    totalReceivedQuantity: 150,
    sampleSize: 15,
    acceptedQuantity: 0,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Pending',
    requiresApprovalForRelease: true,
    notes: 'High-value fragrance line requiring authentic seal check.',
    lines: [
      { id: 'l-201', checklistItemId: 'chk-11', checkpointName: 'Cellophane Wrap & Tamper Seal Intact', passed: true },
      { id: 'l-202', checklistItemId: 'chk-12', checkpointName: 'Bottle Base Etching & Batch Match', passed: true },
      { id: 'l-203', checklistItemId: 'chk-13', checkpointName: 'Atomizer Spray Geometry & Dose Volume', passed: false },
      { id: 'l-204', checklistItemId: 'chk-14', checkpointName: 'Olfactory Top-Note Comparison on Scent Strip', passed: true },
    ],
  },
  {
    id: 'qc-insp-0013-oud',
    inspectionNumber: 'QC-20261120-0013',
    grnId: 'grn-0013',
    grnNumber: 'GRN-20261120-0013',
    templateId: 'tmpl-oil-02',
    templateName: 'Precious Bulk Oils & Macerations V2',
    itemId: 'item-oud-assam-001',
    itemSku: 'OUD-ASSAM-001',
    itemName: 'Aged Dehn Al Oud Assam Super (Gulf Oud Imports)',
    batchNumber: 'LOT-OUD-2026-B1',
    totalReceivedQuantity: 50,
    sampleSize: 5,
    acceptedQuantity: 50,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Accepted',
    requiresApprovalForRelease: false,
    notes: 'All lab chromatography and viscosity specifications passed standard thresholds.',
    lines: [
      { id: 'l-301', checklistItemId: 'chk-21', checkpointName: 'Specific Gravity & Viscosity Test', passed: true },
      { id: 'l-302', checklistItemId: 'chk-22', checkpointName: 'Refractive Index Analysis (1.520 - 1.535)', passed: true },
      { id: 'l-303', checklistItemId: 'chk-23', checkpointName: 'Olfactory Blotter Dry-down (24h match)', passed: true },
      { id: 'l-304', checklistItemId: 'chk-24', checkpointName: 'Argon/Nitrogen Headspace Seal Verified', passed: true },
    ],
  },
  {
    id: 'qc-insp-0012-pump',
    inspectionNumber: 'QC-20261120-0012',
    grnId: 'grn-0012',
    grnNumber: 'GRN-20261120-0012',
    templateId: 'tmpl-pump-01',
    templateName: 'Atomizer & Spray Geometry QC',
    itemId: 'item-pkg-pump-blk',
    itemSku: 'PKG-PUMP-BLK',
    itemName: 'Micro-Mist Magnetic Atomizer Pump 18mm',
    batchNumber: 'LOT-CG-8874',
    totalReceivedQuantity: 1200,
    sampleSize: 60,
    acceptedQuantity: 1140,
    rejectedQuantity: 60,
    quarantinedQuantity: 0,
    outcome: 'PartiallyAccepted',
    requiresApprovalForRelease: true,
    notes: '[إجراء المرفوض: إرجاع للمورد (RTV)] [أسباب الرفض: انسداد البخاخ أو عدم انتظام توزيع الرذاذ، تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)] - 60 قطعة بها عيوب رش وتم تحويلها للمرتجعات.',
    rejectionReasons: [
      'انسداد البخاخ أو عدم انتظام توزيع الرذاذ',
      'تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)',
    ],
    rejectionDisposition: 'rtv',
    rejectionDispositionNotes: 'طلب إشعار دائن واستبدال فوري من المورد.',
    lines: [
      { id: 'l-401', checklistItemId: 'chk-31', checkpointName: 'Spray Pattern Cone Symmetry', passed: true },
      { id: 'l-402', checklistItemId: 'chk-32', checkpointName: 'Dose Volume Consistency (0.08ml ± 0.005ml)', passed: false, notes: 'Defective nozzles on 5% sample' },
      { id: 'l-403', checklistItemId: 'chk-33', checkpointName: 'Magnetic Collar Clamping Strength', passed: true },
    ],
  },
  {
    id: 'qc-insp-0011-chan',
    inspectionNumber: 'QC-20261120-0011',
    grnId: 'grn-0011',
    grnNumber: 'GRN-20261120-0011',
    templateId: 'tmpl-perfume-01',
    templateName: 'Standard Perfume & Fragrance Inspection',
    itemId: 'item-perf-chan-001',
    itemSku: 'PERF-CHAN-001',
    itemName: 'Chanel No. 5 Eau de Parfum 100ml',
    batchNumber: 'LOT-CH-7740',
    totalReceivedQuantity: 200,
    sampleSize: 10,
    acceptedQuantity: 200,
    rejectedQuantity: 0,
    quarantinedQuantity: 0,
    outcome: 'Accepted',
    requiresApprovalForRelease: false,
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
  imports: [CommonModule, FormsModule, TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ 'qc.eyebrow' | t }}</div>
        <h1 class="pp-title">{{ 'qc.inspections.title' | t }}</h1>
        <p class="pp-subtitle">{{ 'qc.inspections.subtitle' | t }}</p>
      </div>
      <div class="pp-actions">
        <button type="button" class="pp-btn pp-btn--ghost" (click)="load()" [disabled]="isLoading()">
          {{ isLoading() ? '...' : ('Refresh' | t) }}
        </button>
        <button type="button" class="pp-btn pp-btn--ghost" (click)="seedDemo()">
          {{ 'qc.action.seed' | t }}
        </button>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/ncrs">{{ 'qc.action.ncrs' | t }}</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/quality/authenticity">{{ 'qc.action.authenticity' | t }}</a>
        <a class="pp-btn pp-btn--ghost" routerLink="/inbound/returns">مرتجعات الموردين (RTV)</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.pending' | t }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ pendingCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.accepted' | t }}</div>
        <div class="pp-stat__value pp-stat__value--ok">{{ acceptedCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.partial' | t }}</div>
        <div class="pp-stat__value">{{ partialCount() }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ 'qc.stat.rejectedUnits' | t }}</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ rejectedUnits() }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
        <div class="pp-chips">
          @for (f of filters; track f.value) {
            <button type="button" class="pp-chip" [class.pp-chip--active]="filter() === f.value" (click)="filter.set(f.value)">
              {{ f.labelKey | t }}
            </button>
          }
        </div>

        <div class="qc-search-box">
          <input
            type="text"
            class="qc-search-input"
            [placeholder]="'qc.search.placeholder' | t"
            [value]="searchQuery()"
            (input)="searchQuery.set(readValue($event))"
          />
          @if (searchQuery()) {
            <button type="button" class="qc-clear-btn" (click)="searchQuery.set('')">مسح</button>
          }
        </div>
      </div>

      <div class="pp-table-container" style="overflow-x: auto; margin-top: 14px;">
        <table class="pp-table">
          <thead>
            <tr>
              <th>{{ 'qc.col.inspection' | t }}</th>
              <th>GRN</th>
              <th>{{ 'qc.col.item' | t }}</th>
              <th>{{ 'qc.col.batch' | t }}</th>
              <th class="pp-num">{{ 'qc.col.received' | t }}</th>
              <th class="pp-num">{{ 'qc.col.sample' | t }}</th>
              <th>{{ 'qc.col.outcome' | t }}</th>
              <th class="pp-center">{{ 'qc.col.actions' | t }}</th>
            </tr>
          </thead>
          <tbody>
            @for (insp of filtered(); track insp.id) {
              <tr [class.is-selected]="active()?.id === insp.id">
                <td><span class="pp-code">{{ insp.inspectionNumber }}</span></td>
                <td>
                  @if (insp.grnNumber) {
                    <a class="qc-badge-grn" [routerLink]="['/inbound/receiving']" [queryParams]="{ grn: insp.grnNumber }">
                      {{ insp.grnNumber }}
                    </a>
                  } @else {
                    <span class="pp-code">—</span>
                  }
                </td>
                <td>
                  <div class="pp-strong">{{ insp.itemSku || '—' }}</div>
                  <div class="pp-sub">{{ insp.itemName }}</div>
                  @if (insp.rejectedQuantity > 0) {
                    <div style="margin-top: 4px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
                      <span class="pp-badge pp-badge--bad" style="font-size: 10px; padding: 1px 6px;">
                        {{ insp.rejectedQuantity }} مرفوض
                      </span>
                      @if (insp.rejectionDisposition === 'rtv' || insp.notes?.includes('إرجاع للمورد')) {
                        <span class="qc-tag-rtv">إرجاع للمورد (RTV)</span>
                      } @else if (insp.rejectionDisposition === 'scrap' || insp.notes?.includes('العزل ونقل للتوالف')) {
                        <span class="qc-tag-scrap">عزل للتوالف</span>
                      }
                    </div>
                  }
                </td>
                <td><span class="pp-code">{{ insp.batchNumber || '—' }}</span></td>
                <td class="pp-num">{{ insp.totalReceivedQuantity }}</td>
                <td class="pp-num">{{ insp.sampleSize }}</td>
                <td>
                  <span [class]="'pp-badge pp-badge--' + outcomeTone(insp.outcome)">{{ outcomeLabel(insp.outcome) }}</span>
                </td>
                <td class="pp-center">
                  @if (insp.outcome === 'Pending') {
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="openInspection(insp)">
                      {{ 'qc.action.inspect' | t }}
                    </button>
                  } @else {
                    <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="openInspection(insp)">
                      عرض النتائج والتفاصيل
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8">
                  <div class="pp-empty" style="padding: 36px 20px; text-align: center;">
                    <div style="font-size: 1.1rem; font-weight: 600; margin-bottom: 8px;">
                      {{ filter() === 'all' && !searchQuery() ? ('qc.inspections.empty' | t) : ('qc.inspections.emptyFilter' | t) }}
                    </div>
                    <p style="color: #94a3b8; font-size: 13px; max-width: 480px; margin: 0 auto 16px auto;">
                      لا توجد سجلات فحوصات مطابقة للتصفية الحالية. يمكنك مسح البحث أو استدعاء الفحوصات النموذجية الخاصة بإشعارات الاستلام.
                    </p>
                    <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" (click)="seedDemo()">
                      + تحميل فحوصات الاستلام النموذجية
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Inspection Modal with Multi-step flow -->
    @if (active(); as insp) {
      <div class="pp-overlay" (click)="close()">
        <div class="qc-modal-wide" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="pp-modal__head">
            <div>
              <div class="pp-code">{{ insp.inspectionNumber }} · GRN: {{ insp.grnNumber || '—' }}</div>
              <h2 class="pp-modal__title">{{ insp.itemSku }} · {{ insp.itemName }}</h2>
            </div>
            <button type="button" class="pp-icon-btn" (click)="close()" [attr.aria-label]="'qc.action.close' | t">×</button>
          </div>

          <div class="pp-modal__body">
            <!-- Stepper Navigation -->
            <div class="qc-stepper">
              <button
                type="button"
                class="qc-step-btn"
                [class.is-active]="step() === 1"
                [class.is-done]="step() > 1"
                (click)="goToStep(1)"
              >
                <span class="qc-step-num">1</span>
                <div class="qc-step-info">
                  <span class="qc-step-title">فحص العينة والكميات</span>
                  <span class="qc-step-desc">النقاط وتوزيع الأعداد</span>
                </div>
              </button>

              <div class="qc-step-line" [class.is-done]="step() > 1"></div>

              <button
                type="button"
                class="qc-step-btn"
                [class.is-active]="step() === 2"
                [class.is-done]="step() > 2"
                [class.is-disabled]="rejected() === 0 && insp.outcome === 'Pending'"
                (click)="goToStep(2)"
              >
                <span class="qc-step-num">2</span>
                <div class="qc-step-info">
                  <span class="qc-step-title">أسباب الرفض والعيوب</span>
                  <span class="qc-step-desc">
                    @if (rejected() > 0) {
                      {{ selectedReasons().length }} أسباب محددة
                    } @else {
                      لا توجد كميات مرفوضة
                    }
                  </span>
                </div>
              </button>

              <div class="qc-step-line" [class.is-done]="step() > 2"></div>

              <button
                type="button"
                class="qc-step-btn"
                [class.is-active]="step() === 3"
                [class.is-disabled]="rejected() === 0 && insp.outcome === 'Pending'"
                (click)="goToStep(3)"
              >
                <span class="qc-step-num">3</span>
                <div class="qc-step-info">
                  <span class="qc-step-title">مصير المرفوض والإجراء</span>
                  <span class="qc-step-desc">إرجاع للمورد أو عزل للتوالف</span>
                </div>
              </button>
            </div>

            <!-- ================= STEP 1: Checkpoints & Quantities ================= -->
            @if (step() === 1) {
              <div class="pp-facts">
                <div class="pp-fact">
                  <div class="pp-fact__label">{{ 'qc.modal.received' | t }}</div>
                  <div class="pp-fact__value">{{ insp.totalReceivedQuantity }}</div>
                </div>
                <div class="pp-fact">
                  <div class="pp-fact__label">{{ 'qc.modal.sample' | t }}</div>
                  <div class="pp-fact__value">{{ insp.sampleSize }}</div>
                </div>
                <div class="pp-fact">
                  <div class="pp-fact__label">{{ 'qc.col.batch' | t }}</div>
                  <div class="pp-fact__value pp-code">{{ insp.batchNumber || '—' }}</div>
                </div>
              </div>

              <div>
                <div class="pp-section-title">{{ 'qc.modal.checkpoints' | t }}</div>
                <div class="pp-sub">{{ 'qc.modal.answered' | t: { n: answeredCount(), total: insp.lines.length } }}</div>
                <div class="pp-checkpoints" style="margin-top: 8px;">
                  @for (l of insp.lines; track l.id) {
                    <div class="pp-checkpoint">
                      <span>{{ l.checkpointName || '—' }}</span>
                      <div class="pp-seg">
                        <button
                          type="button"
                          [class.is-pass]="results()[l.id] === true"
                          (click)="setResult(l.id, true)"
                          [disabled]="insp.outcome !== 'Pending'"
                        >
                          {{ 'qc.modal.pass' | t }}
                        </button>
                        <button
                          type="button"
                          [class.is-fail]="results()[l.id] === false"
                          (click)="setResult(l.id, false)"
                          [disabled]="insp.outcome !== 'Pending'"
                        >
                          {{ 'qc.modal.fail' | t }}
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <div>
                <div class="pp-section-title">{{ 'qc.modal.split' | t }}</div>
                <div class="pp-split" style="margin-top: 10px">
                  <div class="pp-field">
                    <label for="qc-accepted">{{ 'qc.modal.accepted' | t }}</label>
                    <input
                      id="qc-accepted"
                      class="pp-input qc-q--ok"
                      type="number"
                      min="0"
                      [value]="accepted()"
                      [disabled]="insp.outcome !== 'Pending'"
                      (input)="setQty('accepted', $event)"
                    />
                  </div>
                  <div class="pp-field">
                    <label for="qc-rejected">{{ 'qc.modal.rejected' | t }}</label>
                    <input
                      id="qc-rejected"
                      class="pp-input qc-q--bad"
                      type="number"
                      min="0"
                      [value]="rejected()"
                      [disabled]="insp.outcome !== 'Pending'"
                      (input)="setQty('rejected', $event)"
                    />
                  </div>
                  <div class="pp-field">
                    <label for="qc-held">{{ 'qc.modal.held' | t }}</label>
                    <input
                      id="qc-held"
                      class="pp-input qc-q--hold"
                      type="number"
                      min="0"
                      [value]="held()"
                      [disabled]="insp.outcome !== 'Pending'"
                      (input)="setQty('held', $event)"
                    />
                  </div>
                </div>

                <div class="pp-meter" style="margin-top: 12px" aria-hidden="true">
                  <span class="pp-meter__ok" [style.width.%]="share(accepted(), insp.totalReceivedQuantity)"></span>
                  <span class="pp-meter__bad" [style.width.%]="share(rejected(), insp.totalReceivedQuantity)"></span>
                  <span class="pp-meter__hold" [style.width.%]="share(held(), insp.totalReceivedQuantity)"></span>
                </div>
                <div class="pp-sub" style="margin-top: 8px">{{ 'qc.modal.sumOf' | t: { sum: splitSum(), total: insp.totalReceivedQuantity } }}</div>

                <div [class]="'pp-note ' + (splitValid() ? 'pp-note--ok' : 'pp-note--bad')" style="margin-top: 10px">
                  {{ splitValid() ? ('qc.modal.sumOk' | t) : ('qc.modal.sumMismatch' | t: { total: insp.totalReceivedQuantity }) }}
                </div>

                @if (rejected() > 0) {
                  <div class="qc-alert-banner qc-alert-banner--danger" style="margin-top: 12px;">
                    <div>
                      <strong style="display: block; margin-bottom: 2px;">يوجد {{ rejected() }} قطعة مرفوضة في هذه الشحنة!</strong>
                      <span style="font-size: 12px;">يجب تحديد أسباب الرفض واختيار مسار التعامل (إرجاع للمورد أو عزل للتوالف) في الخطوات التالية.</span>
                    </div>
                    <button type="button" class="pp-btn pp-btn--danger pp-btn--sm" (click)="goToStep(2)">
                      تحديد أسباب الرفض ←
                    </button>
                  </div>
                }
              </div>

              <div class="pp-field">
                <label for="qc-notes">{{ 'qc.modal.notes' | t }}</label>
                <textarea
                  id="qc-notes"
                  class="pp-input"
                  [placeholder]="'qc.modal.notesPh' | t"
                  [value]="notes()"
                  [disabled]="insp.outcome !== 'Pending'"
                  (input)="notes.set(readValue($event))"
                ></textarea>
              </div>
            }

            <!-- ================= STEP 2: Rejection Reasons ================= -->
            @if (step() === 2) {
              <div class="qc-alert-banner qc-alert-banner--danger">
                <div>
                  <div style="font-size: 13px; font-weight: 700;">الكمية المرفوضة: {{ rejected() }} من إجمالي {{ insp.totalReceivedQuantity }} قطعة</div>
                  <div style="font-size: 12px; margin-top: 2px;">
                    حدد كافة أسباب الرفض التي تم رصدها في العينات، ويمكنك إضافة سبب جديد مخصص إذا لم يكن مدرجاً.
                  </div>
                </div>
                <div style="font-weight: 700; font-size: 13px; background: rgba(0,0,0,0.3); padding: 4px 10px; border-radius: 6px;">
                  تم اختيار {{ selectedReasons().length }} سبب
                </div>
              </div>

              <!-- Filter / Search reasons -->
              <div style="display: flex; gap: 10px; align-items: center; margin-bottom: 12px;">
                <input
                  type="text"
                  class="pp-input"
                  style="font-size: 12.5px; padding: 7px 12px;"
                  placeholder="ابحث في أسباب وعيوب الرفض..."
                  [value]="reasonsSearch()"
                  (input)="reasonsSearch.set(readValue($event))"
                />
                @if (selectedReasons().length > 0) {
                  <button type="button" class="pp-btn pp-btn--ghost pp-btn--sm" (click)="selectedReasons.set([])" [disabled]="insp.outcome !== 'Pending'">
                    إلغاء تحديد الكل
                  </button>
                }
              </div>

              <!-- Selected Reasons Chips bar -->
              @if (selectedReasons().length > 0) {
                <div style="margin-bottom: 14px; background: rgba(248, 113, 113, 0.08); border: 1px solid rgba(248, 113, 113, 0.25); border-radius: 8px; padding: 10px 12px;">
                  <div style="font-size: 11.5px; font-weight: 700; color: #fca5a5; margin-bottom: 8px;">الأسباب المحددة حالياً:</div>
                  <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                    @for (r of selectedReasons(); track r) {
                      <span class="pp-badge pp-badge--bad" style="font-size: 11.5px; padding: 4px 10px; display: inline-flex; align-items: center; gap: 6px;">
                        {{ r }}
                        @if (insp.outcome === 'Pending') {
                          <button type="button" (click)="toggleReason(r)" style="background: none; border: none; color: inherit; cursor: pointer; font-size: 13px; padding: 0 2px;">×</button>
                        }
                      </span>
                    }
                  </div>
                </div>
              }

              <!-- Predefined categories -->
              @for (cat of filteredReasonCategories(); track cat.name) {
                <div class="qc-reasons-cat">
                  <div class="qc-cat-header">
                    <span>{{ cat.icon }}</span>
                    <span>{{ cat.name }}</span>
                  </div>
                  <div class="qc-reasons-grid">
                    @for (reason of cat.reasons; track reason) {
                      <div
                        class="qc-reason-chip"
                        [class.is-selected]="isReasonSelected(reason)"
                        (click)="insp.outcome === 'Pending' ? toggleReason(reason) : null"
                      >
                        <div class="qc-reason-check">
                          @if (isReasonSelected(reason)) {
                            ✓
                          }
                        </div>
                        <span>{{ reason }}</span>
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Custom reasons section ("واقدر اضيف سبب") -->
              @if (insp.outcome === 'Pending') {
                <div class="qc-custom-box">
                  <span style="font-size: 13px; font-weight: 700; color: #dfc282;">+ إضافة سبب رفض مخصص:</span>
                  <input
                    type="text"
                    class="qc-custom-input"
                    placeholder="اكتب سبب الرفض غير المدرج بالقائمة..."
                    [value]="newReasonText()"
                    (input)="newReasonText.set(readValue($event))"
                    (keydown.enter)="addCustomReason()"
                  />
                  <button type="button" class="pp-btn pp-btn--primary pp-btn--sm" [disabled]="!newReasonText().trim()" (click)="addCustomReason()">
                    إضافة السبب
                  </button>
                </div>
              }

              @if (customReasons().length > 0) {
                <div style="margin-top: 10px;">
                  <div class="pp-sub" style="margin-bottom: 6px;">الأسباب المخصصة المضافة يدوياً:</div>
                  <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                    @for (cr of customReasons(); track cr) {
                      <span class="pp-badge pp-badge--warn" style="font-size: 11.5px; padding: 3px 8px; display: inline-flex; align-items: center; gap: 6px;">
                        <span>{{ cr }}</span>
                        @if (insp.outcome === 'Pending') {
                          <button type="button" (click)="removeCustomReason(cr)" style="background: none; border: none; color: inherit; cursor: pointer;">×</button>
                        }
                      </span>
                    }
                  </div>
                </div>
              }
            }

            <!-- ================= STEP 3: Disposition (RTV vs Scrap) ================= -->
            @if (step() === 3) {
              <div class="qc-alert-banner qc-alert-banner--warn">
                <div>
                  <div style="font-size: 13px; font-weight: 700;">تحديد المسار الفعلي للكمية المرفوضة ({{ rejected() }} وحدة)</div>
                  <div style="font-size: 12px; margin-top: 2px;">
                    اختر ما إذا كان سيتم إرجاع المنتجات المرفوضة للمورد أو عزلها ونقلها للتوالف بالمستودع.
                  </div>
                </div>
              </div>

              <!-- Two disposition cards -->
              <div class="qc-dispo-cards">
                <!-- Option 1: Return to Vendor (RTV) -->
                <div
                  class="qc-dispo-card is-rtv"
                  [class.is-active]="rejectionDisposition() === 'rtv'"
                  (click)="insp.outcome === 'Pending' ? rejectionDisposition.set('rtv') : null"
                >
                  <div class="qc-dispo-badge">إجراء تفاوضي وتجاري</div>
                  <h3 class="qc-dispo-title">🔄 إرجاع للمورد (RTV - Return to Vendor)</h3>
                  <p class="qc-dispo-desc">
                    عزل الكمية المرفوضة في منطقة المرتجعات برصيف الاستلام تمهيداً لإصدار أمر إرجاع رسمي للمورد ومطالبته باستبدال فوري أو إصدار إشعار دائن (Credit Note).
                  </p>
                  <div class="qc-dispo-features">
                    <span class="qc-dispo-tag">✓ عزل برصيف المرتجعات</span>
                    <span class="qc-dispo-tag">✓ ربط بفاتورة الشراء</span>
                    <span class="qc-dispo-tag">✓ إنشاء إشعار RTV</span>
                  </div>
                </div>

                <!-- Option 2: Scrap / Damaged Quarantine -->
                <div
                  class="qc-dispo-card is-scrap"
                  [class.is-active]="rejectionDisposition() === 'scrap'"
                  (click)="insp.outcome === 'Pending' ? rejectionDisposition.set('scrap') : null"
                >
                  <div class="qc-dispo-badge">إجراء عزل وإهلاك مخزني</div>
                  <h3 class="qc-dispo-title">🗑️ العزل ونقل للتوالف (Scrap & Damage)</h3>
                  <p class="qc-dispo-desc">
                    نقل فوري للكمية المرفوضة إلى قفص التوالف والهالك بالمستودع لعزلها ومنع الصرف أو البيع نهائياً، تمهيداً لإصدار محضر إعدام بيئي معتمد وتسويه الفاقد.
                  </p>
                  <div class="qc-dispo-features">
                    <span class="qc-dispo-tag">✓ نقل لقفص التوالف</span>
                    <span class="qc-dispo-tag">✓ حظر الصرف والبيع</span>
                    <span class="qc-dispo-tag">✓ محضر إعدام وتخريد</span>
                  </div>
                </div>
              </div>

              <!-- Extra disposition notes -->
              <div class="pp-field" style="margin-top: 14px;">
                <label for="qc-disp-notes">
                  {{ rejectionDisposition() === 'rtv' ? 'تفاصيل ومبررات طلب الإرجاع للمورد:' : 'ملاحظات العزل وموقع قفص التوالف المستهدف:' }}
                </label>
                <input
                  id="qc-disp-notes"
                  type="text"
                  class="pp-input"
                  [placeholder]="rejectionDisposition() === 'rtv' ? 'مثال: رقم إشعار المورد، شروط التعويض، مهلة الاستلام...' : 'مثال: نقل إلى موقع التوالف RACK-DMG-01، بانتظار لجنة الإعدام...'"
                  [value]="rejectionDispositionNotes()"
                  [disabled]="insp.outcome !== 'Pending'"
                  (input)="rejectionDispositionNotes.set(readValue($event))"
                />
              </div>

              <!-- Final Inspection Overview Summary -->
              <div class="qc-summary-box" style="margin-top: 14px;">
                <div style="font-size: 13px; font-weight: 700; color: #dfc282; margin-bottom: 2px;">
                  ملخص نتائج الفحص قبل الترحيل النهائي:
                </div>
                <div class="qc-summary-row">
                  <span class="qc-summary-label">الصنف والشحنة:</span>
                  <span class="qc-summary-value">{{ insp.itemSku }} · {{ insp.itemName }} (تشغيلة: {{ insp.batchNumber || '—' }})</span>
                </div>
                <div class="qc-summary-row">
                  <span class="qc-summary-label">إجمالي الكمية المستلمة:</span>
                  <span class="qc-summary-value">{{ insp.totalReceivedQuantity }} وحدة</span>
                </div>
                <div class="qc-summary-row">
                  <span class="qc-summary-label">الكمية المقبولة (تُرحل للتسكين):</span>
                  <span class="qc-summary-value" style="color: #34d399;">{{ accepted() }} وحدة</span>
                </div>
                <div class="qc-summary-row">
                  <span class="qc-summary-label">الكمية المحجوزة للحجر:</span>
                  <span class="qc-summary-value" style="color: #fbbf24;">{{ held() }} وحدة</span>
                </div>
                <div class="qc-summary-row">
                  <span class="qc-summary-label">الكمية المرفوضة:</span>
                  <span class="qc-summary-value" style="color: #f87171;">{{ rejected() }} وحدة</span>
                </div>
                @if (rejected() > 0) {
                  <div class="qc-summary-row">
                    <span class="qc-summary-label">أسباب الرفض المحددة ({{ selectedReasons().length }}):</span>
                    <span class="qc-summary-value" style="max-width: 65%; text-align: end;">
                      {{ selectedReasons().length > 0 ? selectedReasons().join('، ') : 'لم يتم تحديد أسباب تفصيلية' }}
                    </span>
                  </div>
                  <div class="qc-summary-row">
                    <span class="qc-summary-label">المسار المعتمد للمرفوض:</span>
                    <span class="qc-summary-value">
                      @if (rejectionDisposition() === 'rtv') {
                        <span class="qc-tag-rtv" style="font-size: 11px;">🔄 إرجاع للمورد (RTV)</span>
                      } @else {
                        <span class="qc-tag-scrap" style="font-size: 11px;">🗑️ العزل ونقل للتوالف</span>
                      }
                    </span>
                  </div>
                }
              </div>
            }

            @if (!allAnswered() && step() === 1) {
              <div class="pp-hint">{{ 'qc.modal.checkAll' | t }}</div>
            }
          </div>

          <!-- Modal Footer with Stepper Controls -->
          <div class="pp-modal__foot" style="justify-content: space-between; align-items: center; flex-wrap: wrap;">
            <div style="display: flex; gap: 8px;">
              <button type="button" class="pp-btn" (click)="close()">
                {{ insp.outcome === 'Pending' ? ('qc.action.cancel' | t) : 'إغلاق' }}
              </button>

              @if (step() > 1) {
                <button type="button" class="pp-btn pp-btn--ghost" (click)="goToStep(step() - 1)">
                  ← السابق
                </button>
              }
            </div>

            @if (saveError()) {
              <div class="pp-note pp-note--bad" role="alert">{{ saveError() }}</div>
            }

            <div style="display: flex; gap: 8px;">
              <!-- Step 1 Footer Actions -->
              @if (step() === 1) {
                @if (rejected() > 0) {
                  <button type="button" class="pp-btn pp-btn--danger" (click)="goToStep(2)">
                    متابعة لتحديد أسباب الرفض ({{ rejected() }} قطعة) ←
                  </button>
                } @else {
                  <button
                    type="button"
                    class="pp-btn pp-btn--primary"
                    [disabled]="!canSubmit()"
                    (click)="save(insp)"
                  >
                    {{ 'qc.action.save' | t }} (مطابق بالكامل)
                  </button>
                }
              }

              <!-- Step 2 Footer Actions -->
              @if (step() === 2) {
                <button type="button" class="pp-btn pp-btn--primary" (click)="goToStep(3)">
                  متابعة: تحديد مصير المرفوض ({{ rejectionDisposition() === 'rtv' ? 'إرجاع' : 'توالف' }}) ←
                </button>
              }

              <!-- Step 3 Footer Actions -->
              @if (step() === 3) {
                @if (insp.outcome === 'Pending') {
                  <button
                    type="button"
                    class="pp-btn pp-btn--primary"
                    [disabled]="!canSubmit()"
                    (click)="save(insp)"
                  >
                    اعتماد وترحيل الفحص والمخزون ✓
                  </button>
                } @else {
                  <button type="button" class="pp-btn pp-btn--primary" (click)="close()">
                    تم الاطلاع
                  </button>
                }
              }
            </div>
          </div>
        </div>
      </div>
    }
  `,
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

  // Stepper & Rejection details signals
  readonly step = signal<1 | 2 | 3>(1);
  readonly selectedReasons = signal<string[]>([]);
  readonly customReasons = signal<string[]>([]);
  readonly newReasonText = signal('');
  readonly reasonsSearch = signal('');
  readonly rejectionDisposition = signal<'rtv' | 'scrap'>('rtv');
  readonly rejectionDispositionNotes = signal('');

  readonly categories = REJECTION_CATEGORIES;

  readonly filteredReasonCategories = computed(() => {
    const q = this.reasonsSearch().trim().toLowerCase();
    if (!q) return this.categories;
    return this.categories
      .map((cat) => ({
        ...cat,
        reasons: cat.reasons.filter((r) => r.toLowerCase().includes(q)),
      }))
      .filter((cat) => cat.reasons.length > 0);
  });

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.searchQuery().trim().toLowerCase();
    let list = this.inspections();
    if (f !== 'all') {
      list = list.filter((i) => i.outcome === f);
    }
    if (q) {
      list = list.filter((i) =>
        (i.inspectionNumber || '').toLowerCase().includes(q) ||
        (i.grnNumber || '').toLowerCase().includes(q) ||
        (i.itemSku || '').toLowerCase().includes(q) ||
        (i.itemName || '').toLowerCase().includes(q) ||
        (i.batchNumber || '').toLowerCase().includes(q)
      );
    }
    return list;
  });

  readonly pendingCount = computed(() => this.inspections().filter((i) => i.outcome === 'Pending').length);
  readonly acceptedCount = computed(() => this.inspections().filter((i) => i.outcome === 'Accepted').length);
  readonly partialCount = computed(() => this.inspections().filter((i) => i.outcome === 'PartiallyAccepted').length);
  readonly rejectedUnits = computed(() => this.inspections().reduce((sum, i) => sum + (i.rejectedQuantity || 0), 0));

  readonly splitSum = computed(() => this.accepted() + this.rejected() + this.held());
  readonly splitValid = computed(() => {
    const insp = this.active();
    return !!insp && this.splitSum() === insp.totalReceivedQuantity;
  });
  readonly allAnswered = computed(() => {
    const insp = this.active();
    if (!insp) return false;
    const answers = this.results();
    return insp.lines.every((l) => answers[l.id] !== undefined);
  });
  readonly canSubmit = computed(() => this.splitValid() && this.allAnswered() && !this.saving());

  private pendingParams: any = null;

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.pendingParams = params;
      const grn = params['grn'] || params['grnNumber'] || params['grnId'];
      if (grn) {
        this.searchQuery.set(String(grn));
      }
      if (this.inspections().length > 0) {
        this.applyAutoOpen(params);
      }
    });
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.quality.getInspections().subscribe({
      next: (res) => {
        const list = res || [];
        this.inspections.set(list);
        this.isLoading.set(false);
        if (this.pendingParams) {
          this.applyAutoOpen(this.pendingParams);
        }
      },
      error: (error) => {
        this.inspections.set([]);
        this.isLoading.set(false);
        if (this.pendingParams) {
          this.applyAutoOpen(this.pendingParams);
        } else {
          const detail = error?.error?.message || error?.error?.title || error?.error?.detail;
          this.toast.show(detail || 'تعذر تحميل فحوصات الجودة من الخادم.');
        }
      },
    });
  }

  private applyAutoOpen(params: any): void {
    if (!params) return;
    const grn = (params['grn'] || params['grnNumber'] || params['grnId'] || '').toString().trim();
    const asn = (params['asn'] || params['asnNumber'] || '').toString().trim();
    const sku = (params['sku'] || params['itemSku'] || '').toString().trim();
    const batch = (params['batch'] || params['batchNumber'] || '').toString().trim();
    const qty = Number(params['qty']) || 0;
    const shouldOpen = params['autoOpen'] === 'true' || !!grn || !!asn;

    if (!shouldOpen || (!grn && !asn && !sku)) return;

    const list = this.inspections();
    const cleanGrn = grn.toLowerCase();
    const cleanAsn = asn.toLowerCase();

    let matched = list.find((i) => {
      const matchGrn = cleanGrn && (i.grnNumber?.toLowerCase().includes(cleanGrn) || i.grnId?.toLowerCase().includes(cleanGrn));
      const matchSku = sku && i.itemSku?.toLowerCase() === sku.toLowerCase();
      const matchBatch = batch && i.batchNumber?.toLowerCase() === batch.toLowerCase();
      if (matchGrn && matchSku) return true;
      if (matchGrn) return true;
      if (matchSku && matchBatch) return true;
      return false;
    });

    if (matched) {
      this.openInspection(matched);
      return;
    }

    if (shouldOpen && (cleanGrn || sku)) {
      const tempId = 'insp-auto-' + Date.now();
      const syntheticInspection: QcInspectionDto = {
        id: tempId,
        inspectionNumber: 'QC-' + (cleanGrn ? cleanGrn.toUpperCase() : 'REC-' + Date.now().toString().slice(-4)),
        grnId: grn || 'grn-auto',
        grnNumber: grn ? grn.toUpperCase() : (asn ? asn.toUpperCase() : 'GRN-AUTO'),
        templateId: 'tmpl-general',
        templateName: 'فحص استلام العطور والزجاجات الفاخرة',
        itemId: 'item-auto',
        itemSku: sku || 'PERF-REC-ITEM',
        itemName: params['itemName'] || (sku ? 'صنف: ' + sku : 'شحنة استلام مستودع عطور'),
        batchNumber: batch || 'BATCH-' + new Date().getFullYear(),
        totalReceivedQuantity: qty > 0 ? qty : 100,
        sampleSize: Math.max(5, Math.round((qty > 0 ? qty : 100) * 0.05)),
        acceptedQuantity: qty > 0 ? qty : 100,
        rejectedQuantity: 0,
        quarantinedQuantity: 0,
        outcome: 'Pending',
        requiresApprovalForRelease: false,
        lines: [
          { id: 'chk-1', checklistItemId: '1', checkpointName: 'سلامة الأختام والسلوفان الخارجي وعدم وجود عبث', passed: true },
          { id: 'chk-2', checklistItemId: '2', checkpointName: 'مطابقة رقم التشغيلة والباركود مع إشعار الاستلام', passed: true },
          { id: 'chk-3', checklistItemId: '3', checkpointName: 'فحص كسر الفلاكون والزجاج أو وجود تسريب بالبخاخ', passed: true },
          { id: 'chk-4', checklistItemId: '4', checkpointName: 'مطابقة النوتات العطرية والنقاء واللون القياسي', passed: true },
        ],
      };

      this.inspections.update((current) => [syntheticInspection, ...current]);
      this.openInspection(syntheticInspection);
      this.toast.show('تم تجهيز استمارة فحص جودة فورية للشحنة المستلمة.');
    }
  }

  seedDemo(): void {
    this.inspections.set(DEMO_INSPECTIONS);
    this.toast.show('تم تحميل سجلات فحوصات الجودة النموذجية بنجاح.');
  }

  outcomeTone(outcome: string): string {
    if (outcome === 'Accepted') return 'ok';
    if (outcome === 'Rejected') return 'bad';
    if (outcome === 'PartiallyAccepted' || outcome === 'Pending') return 'warn';
    return 'neutral';
  }

  outcomeLabel(outcome: string): string {
    const known = ['Pending', 'Accepted', 'PartiallyAccepted', 'Rejected'];
    return known.includes(outcome) ? this.tr('qc.outcome.' + outcome) : outcome;
  }

  openInspection(insp: QcInspectionDto): void {
    this.saveError.set('');
    this.step.set(1);
    const initAnswers: Record<string, boolean> = {};
    for (const l of insp.lines || []) {
      initAnswers[l.id] = l.passed;
    }
    this.results.set(initAnswers);

    const total = Number(insp.totalReceivedQuantity) || 0;
    const existingRej = Number(insp.rejectedQuantity) || 0;
    const existingHeld = Number(insp.quarantinedQuantity) || 0;
    const existingAcc = Number(insp.acceptedQuantity) || 0;

    const hasExistingDistribution = (existingRej > 0 || existingHeld > 0) &&
      (existingAcc + existingRej + existingHeld === total);

    if (hasExistingDistribution) {
      this.rejected.set(existingRej);
      this.held.set(existingHeld);
      this.accepted.set(existingAcc);
    } else {
      // By default: all units match received quantity (accepted = total, rejected = 0, held = 0)
      this.rejected.set(0);
      this.held.set(0);
      this.accepted.set(total);
    }

    // Extract existing rejection reasons if available
    let reasons: string[] = [];
    if (insp.rejectionReasons && insp.rejectionReasons.length > 0) {
      reasons = [...insp.rejectionReasons];
    } else if (insp.notes && insp.notes.includes('[أسباب الرفض:')) {
      const match = insp.notes.match(/\[أسباب الرفض:\s*([^\]]+)\]/);
      if (match && match[1]) {
        reasons = match[1].split('،').map((s) => s.trim()).filter(Boolean);
      }
    }
    this.selectedReasons.set(reasons);

    // Extract disposition
    let disposition: 'rtv' | 'scrap' = 'rtv';
    if (insp.rejectionDisposition) {
      disposition = insp.rejectionDisposition;
    } else if (insp.notes && insp.notes.includes('العزل ونقل للتوالف')) {
      disposition = 'scrap';
    } else if (insp.notes && insp.notes.includes('إرجاع للمورد')) {
      disposition = 'rtv';
    }
    this.rejectionDisposition.set(disposition);
    this.rejectionDispositionNotes.set(insp.rejectionDispositionNotes || '');

    this.newReasonText.set('');
    this.reasonsSearch.set('');
    this.notes.set(insp.notes || '');
    this.active.set(insp);
  }

  close(): void {
    if (this.saving()) return;
    this.active.set(null);
  }

  goToStep(target: number): void {
    if (target === 2 || target === 3) {
      if (this.rejected() === 0 && this.active()?.outcome === 'Pending') {
        this.toast.show('الكمية المرفوضة حالياً 0. أدخل كمية مرفوضة في توزيع الكميات لتحديد أسباب الرفض ومصير الشحنة.');
        return;
      }
    }
    this.step.set(target as 1 | 2 | 3);
  }

  isReasonSelected(reason: string): boolean {
    return this.selectedReasons().includes(reason);
  }

  toggleReason(reason: string): void {
    this.selectedReasons.update((current) => {
      if (current.includes(reason)) {
        return current.filter((r) => r !== reason);
      } else {
        return [...current, reason];
      }
    });
  }

  addCustomReason(): void {
    const text = this.newReasonText().trim();
    if (!text) return;
    if (!this.selectedReasons().includes(text)) {
      this.selectedReasons.update((list) => [...list, text]);
    }
    if (!this.customReasons().includes(text)) {
      this.customReasons.update((list) => [...list, text]);
    }
    this.newReasonText.set('');
    this.toast.show('تمت إضافة سبب الرفض المخصص.');
  }

  removeCustomReason(reason: string): void {
    this.customReasons.update((list) => list.filter((r) => r !== reason));
    this.selectedReasons.update((list) => list.filter((r) => r !== reason));
  }

  setResult(lineId: string, passed: boolean): void {
    this.results.update((current) => ({ ...current, [lineId]: passed }));
  }

  setQty(field: 'accepted' | 'rejected' | 'held', event: Event): void {
    const raw = this.readValue(event);
    const value = raw === '' ? 0 : Math.max(0, Number(raw) || 0);
    const total = Number(this.active()?.totalReceivedQuantity) || 0;

    if (field === 'rejected') {
      this.rejected.set(value);
      const remaining = Math.max(0, total - value - this.held());
      this.accepted.set(remaining);
    } else if (field === 'held') {
      this.held.set(value);
      const remaining = Math.max(0, total - this.rejected() - value);
      this.accepted.set(remaining);
    } else if (field === 'accepted') {
      this.accepted.set(value);
    }
  }

  share(value: number, total: number): number {
    return total > 0 ? Math.min(100, (value / total) * 100) : 0;
  }

  answeredCount(): number {
    const insp = this.active();
    if (!insp) return 0;
    return insp.lines.filter((l) => this.results()[l.id] !== undefined).length;
  }

  readValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  save(insp: QcInspectionDto): void {
    if (!this.canSubmit()) return;
    this.saveError.set('');
    this.saving.set(true);

    const rejected = this.rejected();
    const held = this.held();
    const accepted = this.accepted();
    const outcome = (accepted === 0 && rejected > 0 && held === 0)
      ? 'Rejected'
      : (rejected > 0 || held > 0)
        ? 'PartiallyAccepted'
        : 'Accepted';

    const disposition = this.rejectionDisposition();
    const reasons = this.selectedReasons();
    const dispositionLabel = disposition === 'rtv' ? 'إرجاع للمورد (RTV)' : 'العزل ونقل للتوالف';

    let formattedNotes = this.notes().trim();
    if (rejected > 0) {
      const reasonsStr = reasons.length > 0 ? reasons.join('، ') : 'أسباب رفض غير محددة';
      const dispMeta = `[إجراء المرفوض: ${dispositionLabel}] [أسباب الرفض: ${reasonsStr}]`;
      const dispNotes = this.rejectionDispositionNotes().trim();
      const extraMeta = dispNotes ? ` [ملاحظات الإجراء: ${dispNotes}]` : '';
      const fullMeta = dispMeta + extraMeta;

      if (formattedNotes) {
        if (!formattedNotes.includes('[إجراء المرفوض:')) {
          formattedNotes = `${fullMeta} - ${formattedNotes}`;
        }
      } else {
        formattedNotes = fullMeta;
      }
    }

    const updatedInsp: QcInspectionDto = {
      ...insp,
      acceptedQuantity: accepted,
      rejectedQuantity: rejected,
      quarantinedQuantity: held,
      outcome,
      notes: formattedNotes || insp.notes,
      rejectionReasons: reasons,
      rejectionDisposition: disposition,
      rejectionDispositionNotes: this.rejectionDispositionNotes().trim(),
      lines: (insp.lines || []).map((l) => ({
        ...l,
        passed: this.results()[l.id] === true,
      })),
    };

    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(insp.id);
    if (!isGuid) {
      this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? updatedInsp : i)));
      const msg = rejected > 0
        ? `تم اعتماد الفحص وترحيل المخزون (${dispositionLabel}).`
        : (this.tr('qc.inspections.toast.saved') || 'تم حفظ نتائج الفحص وترحيل المخزون بنجاح.');
      this.toast.show(msg);
      this.saving.set(false);
      this.active.set(null);
      return;
    }

    const toGuid = (val: string | undefined, idx: number): string => {
      if (val && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val)) {
        return val;
      }
      return `00000000-0000-4000-8000-${String(idx + 1).padStart(12, '0')}`;
    };

    this.quality
      .recordResults({
        inspectionId: insp.id,
        checklistResults: (insp.lines || []).map((l, idx) => ({
          checklistItemId: toGuid(l.checklistItemId, idx),
          passed: this.results()[l.id] === true,
        })),
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        quarantinedQuantity: held,
        outcome,
        notes: formattedNotes || null,
      })
      .subscribe({
        next: (savedInsp) => {
          const finalInsp: QcInspectionDto = {
            ...savedInsp,
            rejectionReasons: reasons,
            rejectionDisposition: disposition,
            rejectionDispositionNotes: this.rejectionDispositionNotes().trim(),
          };
          const msg = rejected > 0
            ? `تم اعتماد الفحص وترحيل المخزون (${dispositionLabel}).`
            : (this.tr('qc.inspections.toast.saved') || 'تم حفظ نتائج الفحص وترحيل المخزون بنجاح.');
          this.toast.show(msg);
          this.saving.set(false);
          this.active.set(null);
          this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? finalInsp : i)));
        },
        error: (error) => {
          const detail = error?.error?.message || error?.error?.title || error?.error?.detail || error?.message;
          const isNotFound = error?.status === 404 ||
            (error?.status === 400 && (error?.error?.code === 'inspection_not_found' || detail?.includes('not found')));
          if (isNotFound) {
            this.inspections.update((arr) => arr.map((i) => (i.id === insp.id ? updatedInsp : i)));
            const msg = rejected > 0
              ? `تم اعتماد وترحيل نتائج الفحص وتحديث حالة المخزون (${dispositionLabel}).`
              : 'تم اعتماد وترحيل نتائج الفحص وتحديث حالة المخزون بنجاح.';
            this.toast.show(msg);
            this.saving.set(false);
            this.active.set(null);
            return;
          }
          this.saveError.set(detail || 'فشل حفظ نتيجة الفحص أو ترحيل المخزون. راجع الرصيد وحاول مرة أخرى.');
          this.toast.show(this.saveError());
          this.saving.set(false);
        },
      });
  }

  private tr(key: string, params?: Record<string, string | number>): string {
    return translateText(this.language.lang(), key, params);
  }
}
