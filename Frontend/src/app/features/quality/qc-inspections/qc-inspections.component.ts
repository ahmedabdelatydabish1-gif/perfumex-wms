import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QcInspectionDto, QcRejectionLine, QcQuarantineLine, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe, translateText } from '../../../core/i18n/translate.pipe';
import { SearchableSelectComponent } from '../../../shared/forms/searchable-select.component';
import { LookupItem } from '../../../shared/forms/lookup.models';

type InspectionFilter = 'all' | 'Pending' | 'Accepted' | 'PartiallyAccepted';

export const COMMON_REJECTION_REASONS: string[] = [
  'كسر أو شرخ في زجاجة العطر / الفلاكون (Broken Flacon)',
  'تسريب في البخاخ أو الصمام (Atomizer / Pump Leakage)',
  'تلف بالكرتون أو العبوة الخارجية (Retail Box Damage)',
  'انسداد البخاخ أو عدم انتظام توزيع الرذاذ (Spray Pattern Fault)',
  'سقوط أو انفصال زر الرشاش أو الطوق المعدني (Collar Detached)',
  'خدوش أو تشوهات في طلاء وزخرفة الزجاجة (Finish Defects)',
  'تلف أو كشط في ملصق الباركود وتاريخ الصلاحية (Barcode Damaged)',
  'تعكر السائل أو وجود شوائب ورواسب عائمة (Turbidity / Impurities)',
  'تغير في الرائحة أو عيب شمي في النوتات العطرية (Off-Odor)',
  'نقص في سعة وحجم السائل عن العبوة (Under-fill)',
  'اشتباه في أصالة المنتج أو التلاعب بالختم الأمني (Counterfeit Suspicion)',
];

export const COMMON_QUARANTINE_REASONS: string[] = [
  'اشتباه في كود التشغيلة أو عدم تطابق الباتش مع وثائق الشحن (Batch Code Mismatch)',
  'اختلاف في ثبات وتركيز النوتات العطرية عن العينة المرجعية (Fragrance Longevity Variance)',
  'اشتباه في شهادة التحليل المخبري (COA) أو ترخيص الموزع (COA Verification Needed)',
  'عبث أو تمزق في سيل / لاصق الأمان أو شريط الهولوجرام (Security Seal Tampered)',
  'عكارة أو وجود رواسب دقيقة غير طبيعية بالسائل (Sediment Examination Required)',
  'اختلاف في وزن أو كثافة العبوة عن المواصفة المعتمدة (Specific Gravity Variance)',
  'اشتباه في بلد المنشأ أو مطابقة المواصفات القياسية (Origin Check)',
];

const COMPONENT_STYLES = `
:host {
  display: block;
  direction: rtl;
  font-family: 'Cairo', system-ui, -apple-system, sans-serif;
  color: #1e293b;
}

/* ==========================================================================
   1. Luxury Header (Matching Perfumex WMS Core Quality Identity)
   ========================================================================== */
.qc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 24px 28px;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  border-radius: 16px;
  color: #ffffff;
  box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.25);
  border: 1px solid rgba(212, 175, 55, 0.28);
  flex-wrap: wrap;
  gap: 16px;
}
.qc-header__titles h1 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 12px;
  color: #f8fafc;
}
.qc-header__icon {
  font-size: 1.8rem;
  color: #d4af37;
  filter: drop-shadow(0 0 8px rgba(212, 175, 55, 0.4));
}
.qc-header__titles p {
  margin: 8px 0 0 0;
  color: #94a3b8;
  font-size: 0.92rem;
  line-height: 1.5;
  max-width: 780px;
}
.qc-header__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.qc-btn-action {
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  font-weight: 700;
  padding: 8px 16px;
  font-size: 0.88rem;
  transition: all 0.2s ease;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: inherit;
}
.qc-btn-action:hover {
  background: rgba(212, 175, 55, 0.2);
  border-color: #d4af37;
  color: #ffffff;
  transform: translateY(-1px);
}
.qc-btn-primary {
  background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%);
  color: #0f172a;
  border: 1px solid #d4af37;
  border-radius: 8px;
  font-weight: 800;
  padding: 8px 18px;
  font-size: 0.9rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-shadow: 0 4px 12px rgba(212, 175, 55, 0.3);
  transition: all 0.2s;
  font-family: inherit;
}
.qc-btn-primary:hover {
  box-shadow: 0 6px 16px rgba(212, 175, 55, 0.45);
  transform: translateY(-1px);
}

/* ==========================================================================
   2. KPI Metric Cards
   ========================================================================== */
.qc-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}
.qc-kpi-card {
  background: #ffffff;
  padding: 18px 20px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
  transition: transform 0.2s, box-shadow 0.2s;
}
.qc-kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}
.qc-kpi-icon {
  width: 50px;
  height: 50px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.45rem;
  flex-shrink: 0;
}
.qc-kpi-icon.pending { background: #fef3c7; color: #d97706; border: 1px solid rgba(217, 119, 6, 0.25); }
.qc-kpi-icon.accepted { background: #dcfce7; color: #16a34a; border: 1px solid rgba(22, 163, 74, 0.25); }
.qc-kpi-icon.partial { background: #e0f2fe; color: #0284c7; border: 1px solid rgba(2, 132, 199, 0.25); }
.qc-kpi-icon.total { background: #f3e8ff; color: #7c3aed; border: 1px solid rgba(124, 58, 237, 0.25); }
.qc-kpi-meta h4 {
  margin: 0;
  font-size: 0.85rem;
  color: #64748b;
  font-weight: 700;
}
.qc-kpi-meta .qc-kpi-val {
  font-size: 1.65rem;
  font-weight: 800;
  color: #0f172a;
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
}

/* ==========================================================================
   3. Panel & Search Toolbar
   ========================================================================== */
.qc-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
}
.qc-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 14px;
}
.qc-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.qc-filter-btn {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  padding: 7px 16px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  font-family: inherit;
}
.qc-filter-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}
.qc-filter-btn.is-active {
  background: #0f172a;
  color: #d4af37;
  border-color: #0f172a;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.2);
}
.qc-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}
.qc-search-input {
  width: 320px;
  padding: 9px 38px 9px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.88rem;
  outline: none;
  font-family: inherit;
  background: #f8fafc;
  transition: all 0.2s;
}
.qc-search-input:focus {
  border-color: #d4af37;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.15);
}
.qc-search-icon {
  position: absolute;
  right: 12px;
  color: #94a3b8;
  pointer-events: none;
  font-size: 1rem;
}
.qc-clear-search {
  position: absolute;
  left: 10px;
  background: none;
  border: none;
  color: #94a3b8;
  font-size: 14px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.qc-clear-search:hover {
  color: #0f172a;
  background: #e2e8f0;
}

/* ==========================================================================
   4. Table Styling
   ========================================================================== */
.qc-table-wrap {
  overflow-x: auto;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}
.qc-table {
  width: 100%;
  border-collapse: collapse;
  text-align: start;
  font-size: 0.9rem;
}
.qc-table th {
  background: #f8fafc;
  color: #475569;
  font-weight: 800;
  padding: 12px 16px;
  border-bottom: 2px solid #e2e8f0;
  white-space: nowrap;
  font-size: 0.82rem;
  letter-spacing: 0.3px;
}
.qc-table td {
  padding: 14px 16px;
  border-bottom: 1px solid #f1f5f9;
  color: #334155;
  vertical-align: middle;
}
.qc-table tbody tr:hover {
  background: #fafaf9;
}
.qc-table tbody tr:last-child td {
  border-bottom: none;
}
.qc-code-tag {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 700;
  background: #f1f5f9;
  color: #0f172a;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  font-size: 0.82rem;
  display: inline-block;
}
.qc-grn-link {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 700;
  background: rgba(212, 175, 55, 0.12);
  color: #854d0e;
  border: 1px solid rgba(212, 175, 55, 0.35);
  padding: 3px 9px;
  border-radius: 6px;
  text-decoration: none;
  font-size: 0.82rem;
  transition: all 0.15s;
  display: inline-block;
}
.qc-grn-link:hover {
  background: #d4af37;
  color: #0f172a;
  transform: translateY(-1px);
}
.qc-item-title {
  font-weight: 800;
  color: #0f172a;
  font-size: 0.92rem;
}
.qc-item-sub {
  font-size: 0.78rem;
  color: #64748b;
  margin-top: 2px;
}
.qc-badge-status {
  padding: 4px 10px;
  border-radius: 20px;
  font-size: 0.78rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.qc-badge-status.is-pending { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
.qc-badge-status.is-accepted { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
.qc-badge-status.is-partial { background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; }
.qc-badge-status.is-rejected { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
.qc-pill-rtv {
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
  border: 1px solid rgba(37, 99, 235, 0.25);
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  margin-inline-start: 6px;
  display: inline-block;
}
.qc-pill-scrap {
  background: rgba(220, 38, 38, 0.12);
  color: #b91c1c;
  border: 1px solid rgba(220, 38, 38, 0.25);
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  margin-inline-start: 6px;
  display: inline-block;
}

/* ==========================================================================
   5. Modal Dialog - Masterpiece High-End QC Design
   ========================================================================== */
.qc-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.72);
  backdrop-filter: blur(6px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.qc-modal-card {
  width: 100%;
  max-width: 900px;
  max-height: 92vh;
  background: #ffffff;
  border-radius: 18px;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(212, 175, 55, 0.25);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: qcModalIn 0.2s ease-out;
}
@keyframes qcModalIn {
  from { opacity: 0; transform: scale(0.97) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

/* Modal Header */
.qc-m-header {
  padding: 20px 26px;
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  color: #ffffff;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 2px solid #d4af37;
}
.qc-m-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.qc-m-tag {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 6px;
}
.qc-m-tag.gold {
  background: rgba(212, 175, 55, 0.2);
  color: #fef08a;
  border: 1px solid rgba(212, 175, 55, 0.4);
}
.qc-m-tag.slate {
  background: rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
  border: 1px solid rgba(255, 255, 255, 0.15);
  font-family: monospace;
}
.qc-m-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 8px;
}
.qc-m-close-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  cursor: pointer;
  transition: all 0.2s;
}
.qc-m-close-btn:hover {
  background: rgba(239, 68, 68, 0.25);
  color: #ffffff;
  border-color: #ef4444;
}

/* Stepper Navigation */
.qc-m-stepper {
  background: #f8fafc;
  padding: 12px 24px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  overflow-x: auto;
}
.qc-m-step-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 10px;
  transition: all 0.2s;
  text-align: start;
  flex-shrink: 0;
  font-family: inherit;
}
.qc-m-step-item:hover:not(.is-disabled) {
  background: #f1f5f9;
}
.qc-m-step-item.is-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.qc-m-step-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.85rem;
  background: #e2e8f0;
  color: #475569;
  border: 2px solid #cbd5e1;
  transition: all 0.2s;
}
.qc-m-step-item.is-active .qc-m-step-circle {
  background: linear-gradient(135deg, #d4af37, #b8860b);
  color: #0f172a;
  border-color: #fef08a;
  box-shadow: 0 0 12px rgba(212, 175, 55, 0.45);
}
.qc-m-step-item.is-done .qc-m-step-circle {
  background: #10b981;
  color: #ffffff;
  border-color: #059669;
}
.qc-m-step-texts {
  display: flex;
  flex-direction: column;
}
.qc-m-step-name {
  font-size: 0.88rem;
  font-weight: 800;
  color: #334155;
}
.qc-m-step-item.is-active .qc-m-step-name {
  color: #0f172a;
}
.qc-m-step-sub {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 2px;
}
.qc-m-step-item.is-active .qc-m-step-sub {
  color: #854d0e;
  font-weight: 700;
}
.qc-m-stepper-sep {
  flex: 1;
  height: 2px;
  min-width: 16px;
  background: #e2e8f0;
}
.qc-m-stepper-sep.is-done {
  background: #10b981;
}

/* Modal Body */
.qc-m-body {
  padding: 24px 28px;
  overflow-y: auto;
  max-height: calc(92vh - 170px);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Quick Facts Cards */
.qc-facts-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.qc-fact-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.02);
}
.qc-fact-label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
}
.qc-fact-value {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
  font-family: ui-monospace, SFMono-Regular, monospace;
}

/* Checkpoints Section */
.qc-checkpoints-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 18px 20px;
}
.qc-section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}
.qc-section-title {
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.qc-section-badge {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 20px;
  background: #f1f5f9;
  color: #475569;
}
.qc-checkpoint-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qc-checkpoint-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  transition: all 0.15s;
  gap: 12px;
}
.qc-checkpoint-item:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}
.qc-checkpoint-title {
  font-size: 0.86rem;
  font-weight: 700;
  color: #334155;
  display: flex;
  align-items: center;
  gap: 8px;
}
.qc-toggle-group {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.qc-toggle-btn {
  padding: 6px 14px;
  border-radius: 8px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}
.qc-toggle-btn:hover:not(:disabled) {
  border-color: #94a3b8;
  background: #f1f5f9;
}
.qc-toggle-btn.is-pass {
  background: #dcfce7;
  border-color: #22c55e;
  color: #15803d;
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.25);
  font-weight: 800;
}
.qc-toggle-btn.is-fail {
  background: #fee2e2;
  border-color: #ef4444;
  color: #b91c1c;
  box-shadow: 0 0 8px rgba(239, 68, 68, 0.25);
  font-weight: 800;
}

/* ==========================================================================
   Quantities Allocation Box (The Core Focal Section)
   ========================================================================== */
.qc-qty-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
}
.qc-qty-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin: 14px 0;
}
@media (max-width: 640px) {
  .qc-qty-grid { grid-template-columns: 1fr; }
}
.qc-qty-box {
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  transition: all 0.2s;
  position: relative;
  border: 1.5px solid transparent;
}
.qc-qty-box.ok {
  background: #f0fdf4;
  border-color: #86efac;
}
.qc-qty-box.rej {
  background: #fef2f2;
  border-color: #fca5a5;
}
.qc-qty-box.held {
  background: #fffbeb;
  border-color: #fde68a;
}
.qc-qty-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.qc-qty-title {
  font-size: 0.85rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 6px;
}
.qc-qty-box.ok .qc-qty-title { color: #166534; }
.qc-qty-box.rej .qc-qty-title { color: #991b1b; }
.qc-qty-box.held .qc-qty-title { color: #92400e; }

.qc-qty-input-wrap {
  position: relative;
}
.qc-qty-input {
  width: 100%;
  font-size: 1.5rem;
  font-weight: 800;
  text-align: center;
  font-variant-numeric: tabular-nums;
  padding: 10px 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1.5px solid transparent;
  outline: none;
  font-family: inherit;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
  transition: all 0.2s;
}
.qc-qty-box.ok .qc-qty-input {
  border-color: #86efac;
  color: #15803d;
}
.qc-qty-box.ok .qc-qty-input:focus {
  border-color: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
}
.qc-qty-box.rej .qc-qty-input {
  border-color: #fca5a5;
  color: #b91c1c;
}
.qc-qty-box.rej .qc-qty-input:focus {
  border-color: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.2);
}
.qc-qty-box.held .qc-qty-input {
  border-color: #fde68a;
  color: #b45309;
}
.qc-qty-box.held .qc-qty-input:focus {
  border-color: #f59e0b;
  box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
}

/* Distribution Progress Meter */
.qc-meter-wrap {
  margin: 14px 0 8px 0;
}
.qc-meter-bar {
  height: 10px;
  border-radius: 999px;
  background: #e2e8f0;
  overflow: hidden;
  display: flex;
}
.qc-meter-seg.ok { background: #22c55e; transition: width 0.3s ease; }
.qc-meter-seg.rej { background: #ef4444; transition: width 0.3s ease; }
.qc-meter-seg.held { background: #f59e0b; transition: width 0.3s ease; }

.qc-reconcile-card {
  border-radius: 10px;
  padding: 12px 18px;
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.85rem;
  font-weight: 700;
  flex-wrap: wrap;
}
.qc-reconcile-card.is-ok {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}
.qc-reconcile-card.is-warn {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
}
.qc-reconcile-card.is-err {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

/* Breakdown Item Cards (Step 2) */
.qc-breakdown-card {
  background: #ffffff;
  border: 1.5px solid #e2e8f0;
  border-radius: 14px;
  padding: 18px 20px;
  margin-bottom: 14px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.02);
  transition: all 0.2s;
}
.qc-breakdown-card:hover {
  border-color: #cbd5e1;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}
.qc-breakdown-card.is-quarantine {
  border-color: #fde68a;
  background: #fffdf5;
}
.qc-breakdown-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 10px;
}
.qc-breakdown-badge {
  font-size: 0.82rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
}
.qc-delete-btn {
  background: #fee2e2;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  padding: 4px 10px;
  border-radius: 6px;
  transition: all 0.15s;
  font-family: inherit;
}
.qc-delete-btn:hover {
  background: #ef4444;
  color: #ffffff;
}

.qc-breakdown-grid {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 16px;
  align-items: start;
}
@media (max-width: 640px) {
  .qc-breakdown-grid { grid-template-columns: 1fr; }
}

.qc-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.qc-field label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #475569;
}
.qc-field-input, .qc-field-select, .qc-field-textarea {
  width: 100%;
  padding: 9px 12px;
  border: 1.5px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.86rem;
  font-family: inherit;
  outline: none;
  background: #f8fafc;
  transition: all 0.2s;
  color: #0f172a;
}
.qc-field-input:focus, .qc-field-select:focus, .qc-field-textarea:focus {
  border-color: #d4af37;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.15);
}

/* Action Toggle Buttons (RTV vs Scrap) */
.qc-action-prompt {
  font-size: 0.8rem;
  font-weight: 800;
  color: #334155;
  margin-top: 14px;
  margin-bottom: 8px;
}
.qc-action-toggle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
@media (max-width: 500px) {
  .qc-action-toggle { grid-template-columns: 1fr; }
}
.qc-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  text-align: center;
  font-family: inherit;
}
.qc-action-btn:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
}
.qc-action-btn.is-rtv.is-selected {
  background: #eff6ff;
  border-color: #3b82f6;
  color: #1d4ed8;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.2);
  font-weight: 800;
}
.qc-action-btn.is-scrap.is-selected {
  background: #fef2f2;
  border-color: #ef4444;
  color: #b91c1c;
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.2);
  font-weight: 800;
}
.qc-check-circle {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.72rem;
  font-weight: 900;
  flex-shrink: 0;
  color: transparent;
  transition: all 0.2s;
}
.qc-action-btn.is-rtv.is-selected .qc-check-circle {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #ffffff;
}
.qc-action-btn.is-scrap.is-selected .qc-check-circle {
  background: #ef4444;
  border-color: #ef4444;
  color: #ffffff;
}

/* Official Documents Preview Cards (Step 3) */
.qc-doc-card {
  background: #ffffff;
  border-radius: 14px;
  padding: 20px;
  margin-bottom: 16px;
  border: 1.5px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
}
.qc-doc-card.is-rtv {
  border-color: #93c5fd;
  background: #f8fafc;
}
.qc-doc-card.is-scrap {
  border-color: #fca5a5;
  background: #f8fafc;
}
.qc-doc-card.is-quar {
  border-color: #fde68a;
  background: #f8fafc;
}
.qc-doc-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 14px;
  border-bottom: 1px dashed #cbd5e1;
  padding-bottom: 10px;
  flex-wrap: wrap;
  gap: 8px;
}
.qc-doc-title {
  font-size: 0.95rem;
  font-weight: 800;
  margin: 0 0 4px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.qc-doc-card.is-rtv .qc-doc-title { color: #1d4ed8; }
.qc-doc-card.is-scrap .qc-doc-title { color: #b91c1c; }
.qc-doc-card.is-quar .qc-doc-title { color: #b45309; }
.qc-doc-meta {
  font-size: 0.78rem;
  color: #64748b;
}

.qc-doc-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 10px;
  font-size: 0.85rem;
}
.qc-doc-table th {
  text-align: start;
  padding: 8px 12px;
  background: #f1f5f9;
  color: #475569;
  font-weight: 700;
  border-bottom: 1.5px solid #cbd5e1;
}
.qc-doc-table td {
  padding: 10px 12px;
  border-bottom: 1px solid #e2e8f0;
  color: #1e293b;
}
.qc-doc-table tr:last-child td {
  border-bottom: none;
}

/* Modal Footer */
.qc-m-footer {
  padding: 16px 24px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.qc-m-footer-group {
  display: flex;
  align-items: center;
  gap: 10px;
}
.qc-btn-foot {
  padding: 9px 18px;
  border-radius: 8px;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  border: 1px solid transparent;
}
.qc-btn-foot.is-ghost {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}
.qc-btn-foot.is-ghost:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}
.qc-btn-foot.is-primary {
  background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%);
  color: #0f172a;
  border-color: #d4af37;
  font-weight: 800;
  box-shadow: 0 2px 8px rgba(212, 175, 55, 0.3);
}
.qc-btn-foot.is-primary:hover:not(:disabled) {
  box-shadow: 0 4px 14px rgba(212, 175, 55, 0.45);
  transform: translateY(-1px);
}
.qc-btn-foot.is-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
.qc-btn-foot.is-danger {
  background: #ef4444;
  color: #ffffff;
  border-color: #dc2626;
  font-weight: 800;
}
.qc-btn-foot.is-danger:hover:not(:disabled) {
  background: #dc2626;
}
.qc-btn-foot.is-danger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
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
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe, SearchableSelectComponent],
  template: `
    <!-- Luxury Page Header -->
    <header class="qc-header">
      <div class="qc-header__titles">
        <h1>
          <span class="qc-header__icon" aria-hidden="true">🔬</span>
          <span>فحوصات مراقبة الجودة</span>
        </h1>
        <p>منظومة فحص استلام العطور والزيوت ومطابقة التشغيلات وتوزيع الكميات (مقبول / مرفوض / محجور) مع ترحيل المرتجعات والهالك</p>
      </div>
      <div class="qc-header__actions">
        <button type="button" class="qc-btn-action" (click)="load()" [disabled]="isLoading()">
          <span>🔄</span>
          <span>{{ isLoading() ? 'جاري التحديث...' : 'تحديث' }}</span>
        </button>
        <button type="button" class="qc-btn-action" (click)="seedDemo()">
          <span>✨</span>
          <span>فحوصات نموذجية</span>
        </button>
        <a class="qc-btn-action" routerLink="/quality/ncrs">
          <span>📋</span>
          <span>تقارير عدم المطابقة (NCRs)</span>
        </a>
        <a class="qc-btn-action" routerLink="/quality/authenticity">
          <span>🛡️</span>
          <span>فحص الأصالة</span>
        </a>
        <a class="qc-btn-action" routerLink="/inbound/returns">
          <span>↩️</span>
          <span>مرتجعات الموردين (RTV)</span>
        </a>
        <a class="qc-btn-action" routerLink="/inventory/quarantine">
          <span>⚑</span>
          <span>المخزون المحجر</span>
        </a>
      </div>
    </header>

    <!-- KPI Metric Cards -->
    <section class="qc-kpi-grid">
      <div class="qc-kpi-card">
        <div class="qc-kpi-icon pending">⏳</div>
        <div class="qc-kpi-meta">
          <h4>بانتظار الفحص</h4>
          <div class="qc-kpi-val">{{ pendingCount() }}</div>
        </div>
      </div>
      <div class="qc-kpi-card">
        <div class="qc-kpi-icon accepted">✅</div>
        <div class="qc-kpi-meta">
          <h4>مطابق بالكامل</h4>
          <div class="qc-kpi-val">{{ acceptedCount() }}</div>
        </div>
      </div>
      <div class="qc-kpi-card">
        <div class="qc-kpi-icon partial">⚠️</div>
        <div class="qc-kpi-meta">
          <h4>مطابق جزئياً</h4>
          <div class="qc-kpi-val">{{ partialCount() }}</div>
        </div>
      </div>
      <div class="qc-kpi-card">
        <div class="qc-kpi-icon total">📦</div>
        <div class="qc-kpi-meta">
          <h4>إجمالي السجلات</h4>
          <div class="qc-kpi-val">{{ inspections().length }}</div>
        </div>
      </div>
    </section>

    <!-- Main Table Panel -->
    <section class="qc-panel">
      <div class="qc-toolbar">
        <div class="qc-filters">
          @for (f of filters; track f.value) {
            <button
              type="button"
              class="qc-filter-btn"
              [class.is-active]="filter() === f.value"
              (click)="filter.set(f.value)"
            >
              {{ f.labelKey | t }}
            </button>
          }
        </div>
        <div class="qc-search-wrap">
          <span class="qc-search-icon">🔍</span>
          <input
            class="qc-search-input"
            type="search"
            placeholder="بحث برقم الفحص أو GRN أو الصنف أو اللوت..."
            [value]="searchQuery()"
            (input)="searchQuery.set(readValue($event))"
          />
          @if (searchQuery()) {
            <button type="button" class="qc-clear-search" (click)="searchQuery.set('')">✕</button>
          }
        </div>
      </div>

      <div class="qc-table-wrap">
        <table class="qc-table">
          <thead>
            <tr>
              <th>كود الفحص</th>
              <th>إشعار الاستلام</th>
              <th>الصنف العطري والمواصفة</th>
              <th>رقم التشغيلة</th>
              <th>الكمية المستلمة</th>
              <th>النتيجة والحالة</th>
              <th>الإجراء</th>
            </tr>
          </thead>
          <tbody>
            @for (insp of filtered(); track insp.id) {
              <tr>
                <td><span class="qc-code-tag">{{ insp.inspectionNumber }}</span></td>
                <td>
                  <a [routerLink]="['/inbound/grn', insp.grnId]" class="qc-grn-link">
                    {{ insp.grnNumber || insp.grnId }}
                  </a>
                </td>
                <td>
                  <div class="qc-item-title">{{ insp.itemSku }} · {{ insp.itemName }}</div>
                  <div class="qc-item-sub">{{ insp.templateName || insp.templateId }}</div>
                </td>
                <td><span class="qc-code-tag">{{ insp.batchNumber || '—' }}</span></td>
                <td><strong>{{ insp.totalReceivedQuantity }}</strong> قطعة</td>
                <td>
                  <span [class]="'qc-badge-status ' + outcomeBadgeClass(insp.outcome)">
                    {{ outcomeLabel(insp.outcome) }}
                  </span>
                  @if (insp.rejectionDisposition === 'rtv' && insp.rejectedQuantity > 0) {
                    <span class="qc-pill-rtv">🔄 RTV ({{ insp.rejectedQuantity }})</span>
                  }
                  @if (insp.rejectionDisposition === 'scrap' && insp.rejectedQuantity > 0) {
                    <span class="qc-pill-scrap">🗑️ هالك ({{ insp.rejectedQuantity }})</span>
                  }
                </td>
                <td>
                  @if (insp.outcome === 'Pending') {
                    <button type="button" class="qc-btn-primary" (click)="openInspection(insp)">
                      <span>🔬</span>
                      <span>فحص العينة</span>
                    </button>
                  } @else {
                    <button type="button" class="qc-btn-action" style="color:#0f172a;border-color:#cbd5e1" (click)="openInspection(insp)">
                      <span>👁️</span>
                      <span>عرض النتائج</span>
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" style="text-align: center; padding: 48px 20px;">
                  <div style="font-size: 2rem; margin-bottom: 10px;">🧪</div>
                  <div style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin-bottom: 6px;">لا توجد سجلات فحص مطابقة</div>
                  <p style="color: #64748b; font-size: 0.9rem; max-width: 480px; margin: 0 auto 16px;">
                    يمكنك تعديل البحث أو التصفية، أو الضغط على زر تحميل الفحوصات النموذجية الخاصة باستلام الشحنات.
                  </p>
                  <button type="button" class="qc-btn-primary" (click)="seedDemo()">+ تحميل فحوصات الاستلام النموذجية</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <!-- Refined Quality-Control & Disposition Modal -->
    @if (active(); as insp) {
      <div class="qc-modal-overlay" (click)="close()">
        <section class="qc-modal-card" role="dialog" aria-modal="true" aria-labelledby="qc-modal-title" (click)="$event.stopPropagation()">
          
          <!-- Modal Header -->
          <header class="qc-m-header">
            <div>
              <div class="qc-m-tags">
                <span class="qc-m-tag gold">{{ insp.inspectionNumber }}</span>
                <span class="qc-m-tag slate">GRN: {{ insp.grnNumber || '—' }}</span>
                @if (insp.batchNumber) {
                  <span class="qc-m-tag slate">تشغيلة: {{ insp.batchNumber }}</span>
                }
              </div>
              <h2 class="qc-m-title" id="qc-modal-title">
                <span>🧴</span>
                <span>{{ insp.itemSku }} · {{ insp.itemName }}</span>
              </h2>
            </div>
            <button type="button" class="qc-m-close-btn" (click)="close()" aria-label="إغلاق النافذة">✕</button>
          </header>

          <!-- Stepper Navigation -->
          <nav class="qc-m-stepper" aria-label="خطوات الفحص">
            <button type="button" class="qc-m-step-item" [class.is-active]="step() === 1" [class.is-done]="step() > 1" (click)="goToStep(1)">
              <span class="qc-m-step-circle">@if (step() > 1) { ✓ } @else { 1 }</span>
              <span class="qc-m-step-texts">
                <span class="qc-m-step-name">1. فحص العينة والكميات</span>
                <span class="qc-m-step-sub">المطابقة والتوزيع الأولي</span>
              </span>
            </button>
            <div class="qc-m-stepper-sep" [class.is-done]="step() > 1"></div>
            <button
              type="button"
              class="qc-m-step-item"
              [class.is-active]="step() === 2"
              [class.is-done]="step() > 2"
              [class.is-disabled]="rejected() === 0 && held() === 0 && insp.outcome === 'Pending'"
              (click)="goToStep(2)"
            >
              <span class="qc-m-step-circle">@if (step() > 2) { ✓ } @else { 2 }</span>
              <span class="qc-m-step-texts">
                <span class="qc-m-step-name">2. تفنيط الرفض والحجر</span>
                <span class="qc-m-step-sub">أسباب وكميات وتصنيف كل بند</span>
              </span>
            </button>
            <div class="qc-m-stepper-sep" [class.is-done]="step() > 2"></div>
            <button
              type="button"
              class="qc-m-step-item"
              [class.is-active]="step() === 3"
              [class.is-disabled]="(rejected() > 0 || held() > 0) && !breakdownsValid() && insp.outcome === 'Pending'"
              (click)="goToStep(3)"
            >
              <span class="qc-m-step-circle">3</span>
              <span class="qc-m-step-texts">
                <span class="qc-m-step-name">3. مراجعة واعتماد</span>
                <span class="qc-m-step-sub">مسودات الإرجاع والهالك</span>
              </span>
            </button>
          </nav>

          <!-- Modal Body -->
          <div class="qc-m-body">
            
            <!-- STEP 1: INSPECTION & INITIAL QUANTITY SPLIT -->
            @if (step() === 1) {
              <!-- Quick Facts -->
              <div class="qc-facts-grid">
                <div class="qc-fact-card">
                  <span class="qc-fact-label">📦 إجمالي الكمية المستلمة</span>
                  <span class="qc-fact-value">{{ insp.totalReceivedQuantity }} قطعة</span>
                </div>
                <div class="qc-fact-card">
                  <span class="qc-fact-label">🧪 حجم عينة الفحص</span>
                  <span class="qc-fact-value">{{ insp.sampleSize }} وحدة</span>
                </div>
                <div class="qc-fact-card">
                  <span class="qc-fact-label">🏷️ رقم التشغيلة / اللوت</span>
                  <span class="qc-fact-value" style="font-size: 1.1rem">{{ insp.batchNumber || '—' }}</span>
                </div>
              </div>

              <!-- Standard Checkpoints -->
              <div class="qc-checkpoints-card">
                <div class="qc-section-head">
                  <h3 class="qc-section-title">
                    <span>📋</span>
                    <span>نقاط الفحص القياسية للعينة</span>
                  </h3>
                  <span class="qc-section-badge">
                    تم إنجاز {{ answeredCount() }} من {{ insp.lines.length }} نقطة
                  </span>
                </div>
                <div class="qc-checkpoint-list">
                  @for (l of insp.lines; track l.id) {
                    <div class="qc-checkpoint-item">
                      <span class="qc-checkpoint-title">
                        <span style="color:#d4af37">●</span>
                        <span>{{ l.checkpointName || '—' }}</span>
                      </span>
                      <div class="qc-toggle-group">
                        <button
                          type="button"
                          class="qc-toggle-btn"
                          [class.is-pass]="results()[l.id] === true"
                          (click)="setResult(l.id, true)"
                          [disabled]="insp.outcome !== 'Pending'"
                        >
                          ✓ مطابق
                        </button>
                        <button
                          type="button"
                          class="qc-toggle-btn"
                          [class.is-fail]="results()[l.id] === false"
                          (click)="setResult(l.id, false)"
                          [disabled]="insp.outcome !== 'Pending'"
                        >
                          ✕ معيب / راسب
                        </button>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Quantity Distribution Section -->
              <div class="qc-qty-card">
                <div class="qc-section-head">
                  <div>
                    <h3 class="qc-section-title">
                      <span>⚖️</span>
                      <span>توزيع كميات الشحنة على نتائج الفحص</span>
                    </h3>
                    <p style="margin: 4px 0 0 0; color: #64748b; font-size: 0.8rem;">
                      تخصم الكميات المرفوضة والمحجورة تلقائياً من الكمية المقبولة للحفاظ على توازن الشحنة.
                    </p>
                  </div>
                </div>

                <div class="qc-qty-grid">
                  <!-- Accepted Box -->
                  <div class="qc-qty-box ok">
                    <div class="qc-qty-head">
                      <span class="qc-qty-title">✓ مطابق ومقبول</span>
                      <span style="font-size:0.75rem; color:#15803d; font-weight:700">للتسكين بالمستودع</span>
                    </div>
                    <div class="qc-qty-input-wrap">
                      <input
                        id="qc-qty-accepted"
                        class="qc-qty-input"
                        type="number"
                        min="0"
                        [value]="accepted()"
                        [disabled]="insp.outcome !== 'Pending'"
                        (input)="setQty('accepted', $event)"
                      />
                    </div>
                  </div>

                  <!-- Rejected Box -->
                  <div class="qc-qty-box rej">
                    <div class="qc-qty-head">
                      <span class="qc-qty-title">✕ تالف ومرفوض</span>
                      <span style="font-size:0.75rem; color:#b91c1c; font-weight:700">إرجاع أو إعدام</span>
                    </div>
                    <div class="qc-qty-input-wrap">
                      <input
                        id="qc-qty-rejected"
                        class="qc-qty-input"
                        type="number"
                        min="0"
                        [value]="rejected()"
                        [disabled]="insp.outcome !== 'Pending'"
                        (input)="setQty('rejected', $event)"
                      />
                    </div>
                  </div>

                  <!-- Quarantined Box -->
                  <div class="qc-qty-box held">
                    <div class="qc-qty-head">
                      <span class="qc-qty-title">⚑ محجور للاختبار</span>
                      <span style="font-size:0.75rem; color:#b45309; font-weight:700">عزل مؤقت</span>
                    </div>
                    <div class="qc-qty-input-wrap">
                      <input
                        id="qc-qty-held"
                        class="qc-qty-input"
                        type="number"
                        min="0"
                        [value]="held()"
                        [disabled]="insp.outcome !== 'Pending'"
                        (input)="setQty('held', $event)"
                      />
                    </div>
                  </div>
                </div>

                <!-- Visual Meter -->
                <div class="qc-meter-wrap" aria-hidden="true">
                  <div class="qc-meter-bar">
                    <span class="qc-meter-seg ok" [style.width.%]="share(accepted(), insp.totalReceivedQuantity)"></span>
                    <span class="qc-meter-seg rej" [style.width.%]="share(rejected(), insp.totalReceivedQuantity)"></span>
                    <span class="qc-meter-seg held" [style.width.%]="share(held(), insp.totalReceivedQuantity)"></span>
                  </div>
                </div>

                <!-- Balance Status Bar -->
                <div
                  class="qc-reconcile-card"
                  [class.is-ok]="splitValid()"
                  [class.is-warn]="!splitValid() && splitSum() < insp.totalReceivedQuantity"
                  [class.is-err]="splitSum() > insp.totalReceivedQuantity"
                >
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span>@if (splitValid()) { ✓ } @else { ⚠️ }</span>
                    <span>
                      @if (splitValid()) {
                        توزيع الكميات متوازن تماماً ومطابق لإجمالي الشحنة المستلمة.
                      } @else if (splitSum() < insp.totalReceivedQuantity) {
                        مجموع الكميات ({{ splitSum() }}) أقل من المستلم بمقدار {{ insp.totalReceivedQuantity - splitSum() }} قطعة.
                      } @else {
                        مجموع الكميات ({{ splitSum() }}) يتجاوز المستلم بمقدار {{ splitSum() - insp.totalReceivedQuantity }} قطعة.
                      }
                    </span>
                  </div>
                  <span class="qc-code-tag">
                    {{ splitSum() }} / {{ insp.totalReceivedQuantity }} قطعة
                  </span>
                </div>
              </div>

              <!-- Nudge to Step 2 if any Rejection or Quarantine -->
              @if (rejected() > 0 || held() > 0) {
                <div class="qc-reconcile-card is-warn" style="padding: 14px 18px;">
                  <div>
                    <div style="font-weight: 800; font-size: 0.92rem;">🚨 مطلوب تفنيط أسباب الرفض والحجر</div>
                    <div style="font-size: 0.8rem; color: #92400e; margin-top: 3px;">
                      توجد كميات مرفوضة ({{ rejected() }}) أو محجورة ({{ held() }}). يجب تحديد سبب وكمية ومصير كل بند قبل المتابعة.
                    </div>
                  </div>
                  <button type="button" class="qc-btn-primary" (click)="goToStep(2)">
                    <span>الانتقال لتفنيط الأسباب</span>
                    <span>←</span>
                  </button>
                </div>
              }

              <!-- Inspection General Notes -->
              <div class="qc-field">
                <label for="qc-notes">ملاحظات الفحص والتقييم المخبري العام:</label>
                <textarea
                  id="qc-notes"
                  class="qc-field-textarea"
                  rows="2"
                  placeholder="سجل أي ملاحظات بصرية أو نتائج اختبار ضغط ورش إضافية..."
                  [value]="notes()"
                  [disabled]="insp.outcome !== 'Pending'"
                  (input)="notes.set(readValue($event))"
                ></textarea>
              </div>
            }

            <!-- STEP 2: ITEMIZED BREAKDOWN OF REJECTIONS & QUARANTINE -->
            @if (step() === 2) {
              <!-- Status Reconciliation Bar for Step 2 -->
              <div class="qc-reconcile-card" [class.is-ok]="breakdownsValid()" [class.is-err]="!breakdownsValid()">
                <div>
                  <div style="font-weight: 800; font-size: 0.92rem;">
                    @if (breakdownsValid()) {
                      ✓ تم تفنيط كل الكميات المرفوضة والمحجورة بدقة
                    } @else {
                      ⚠️ بنود التفنيط غير مكتملة أو لا تطابق إجمالي الكميات المرفوضة والمحجورة
                    }
                  </div>
                  <div style="font-size: 0.78rem; margin-top: 3px;">
                    أدخل سبباً منفصلاً وكمية لكل مجموعة، حتى لو تكرر نوع السبب، وحدد مصير الرفض (إرجاع للمورد أو هالك).
                  </div>
                </div>
                <div style="text-align: end; font-size: 0.82rem;">
                  <div>بنود الرفض: <strong>{{ rejectionLinesSum() }} / {{ rejected() }}</strong></div>
                  <div>بنود الحجر: <strong>{{ quarantineLinesSum() }} / {{ held() }}</strong></div>
                </div>
              </div>

              <!-- Rejections Section -->
              @if (rejected() > 0) {
                <section>
                  <div class="qc-section-head" style="margin-bottom: 14px;">
                    <div>
                      <h3 class="qc-section-title" style="color: #991b1b;">
                        <span>✕</span>
                        <span>تفنيط الكميات المرفوضة (إجمالي {{ rejected() }} قطعة)</span>
                      </h3>
                      <p style="margin: 3px 0 0 0; font-size: 0.78rem; color: #64748b;">
                        خصص لكل كمية سبباً محدداً واختر مصيرها: إرجاع للمورد (RTV) أو قيد في سجل الهالك.
                      </p>
                    </div>
                    @if (insp.outcome === 'Pending') {
                      <button type="button" class="qc-btn-action" style="color:#0f172a;border-color:#cbd5e1" (click)="addRejectionLine()">
                        <span>+</span>
                        <span>إضافة بند رفض آخر</span>
                      </button>
                    }
                  </div>

                  @for (line of rejectionLines(); track line.id; let i = $index) {
                    <article class="qc-breakdown-card">
                      <div class="qc-breakdown-head">
                        <div class="qc-breakdown-badge">
                          <span class="qc-code-tag" style="background:#fee2e2;color:#991b1b;border-color:#fca5a5">
                            بند رفض #{{ i + 1 }}
                          </span>
                          <span>الكمية المخصصة: <strong>{{ line.quantity }}</strong> قطعة</span>
                        </div>
                        @if (insp.outcome === 'Pending') {
                          <button type="button" class="qc-delete-btn" (click)="removeRejectionLine(i)">حذف هذا البند</button>
                        }
                      </div>

                      <div class="qc-breakdown-grid">
                        <div class="qc-field">
                          <label [for]="'rej-qty-' + i">الكمية التالفة:</label>
                          <input
                            [id]="'rej-qty-' + i"
                            class="qc-field-input"
                            type="number"
                            min="0"
                            [max]="rejected()"
                            [value]="line.quantity"
                            [disabled]="insp.outcome !== 'Pending'"
                            (input)="updateRejectionLine(i, 'quantity', $event)"
                          />
                        </div>
                        <div class="qc-field">
                          <label [for]="'rej-reason-' + i">سبب الرفض والعيب:</label>
                          <select
                            [id]="'rej-reason-' + i"
                            class="qc-field-select"
                            [value]="line.reason"
                            [disabled]="insp.outcome !== 'Pending'"
                            (change)="updateRejectionLine(i, 'reason', $event)"
                          >
                            <option value="">-- اختر سبب الرفض الشائع --</option>
                            @for (reason of rejectionReasonOptions(); track reason) {
                              <option [value]="reason">{{ reason }}</option>
                            }
                          </select>
                          <input
                            type="text"
                            class="qc-field-input"
                            style="margin-top: 8px;"
                            placeholder="أو اكتب سبباً مخصصاً أو وصفاً دقيقاً للعيب العطري..."
                            [value]="customRejectionReason()[i] || ''"
                            [disabled]="insp.outcome !== 'Pending'"
                            (input)="updateCustomRejectionReason(i, $event)"
                          />
                        </div>
                      </div>

                      <div class="qc-action-prompt">اختر الإجراء المقترح لهذه الكمية المرفوضة:</div>
                      <div class="qc-action-toggle">
                        <button
                          type="button"
                          class="qc-action-btn is-rtv"
                          [class.is-selected]="line.action === 'rtv'"
                          [disabled]="insp.outcome !== 'Pending'"
                          (click)="updateRejectionLine(i, 'action', 'rtv')"
                        >
                          <span class="qc-check-circle">✓</span>
                          <span>↩ إرجاع للمورد (RTV)</span>
                        </button>

                        <button
                          type="button"
                          class="qc-action-btn is-scrap"
                          [class.is-selected]="line.action === 'scrap'"
                          [disabled]="insp.outcome !== 'Pending'"
                          (click)="updateRejectionLine(i, 'action', 'scrap')"
                        >
                          <span class="qc-check-circle">✓</span>
                          <span>♲ من الهالك (Scrap)</span>
                        </button>
                      </div>
                    </article>
                  }
                </section>
              }

              <!-- Quarantine Section -->
              @if (held() > 0) {
                <section style="margin-top: 20px;">
                  <div class="qc-section-head" style="margin-bottom: 14px;">
                    <div>
                      <h3 class="qc-section-title" style="color: #b45309;">
                        <span>⚑</span>
                        <span>تفنيط الكميات المحجورة (إجمالي {{ held() }} قطعة)</span>
                      </h3>
                      <p style="margin: 3px 0 0 0; font-size: 0.78rem; color: #64748b;">
                        حدد أسباب الاشتباه وكمية كل دفعة سيتم عزلها في مستودع الحجر.
                      </p>
                    </div>
                    @if (insp.outcome === 'Pending') {
                      <button type="button" class="qc-btn-action" style="color:#0f172a;border-color:#cbd5e1" (click)="addQuarantineLine()">
                        <span>+</span>
                        <span>إضافة بند حجر آخر</span>
                      </button>
                    }
                  </div>

                  @for (line of quarantineLines(); track line.id; let i = $index) {
                    <article class="qc-breakdown-card is-quarantine">
                      <div class="qc-breakdown-head">
                        <div class="qc-breakdown-badge">
                          <span class="qc-code-tag" style="background:#fef3c7;color:#b45309;border-color:#fde68a">
                            بند حجر #{{ i + 1 }}
                          </span>
                          <span>الكمية المحجورة: <strong>{{ line.quantity }}</strong> قطعة</span>
                        </div>
                        @if (insp.outcome === 'Pending') {
                          <button type="button" class="qc-delete-btn" (click)="removeQuarantineLine(i)">حذف هذا البند</button>
                        }
                      </div>

                      <div class="qc-breakdown-grid">
                        <div class="qc-field">
                          <label [for]="'quar-qty-' + i">الكمية المحجورة:</label>
                          <input
                            [id]="'quar-qty-' + i"
                            class="qc-field-input"
                            type="number"
                            min="0"
                            [max]="held()"
                            [value]="line.quantity"
                            [disabled]="insp.outcome !== 'Pending'"
                            (input)="updateQuarantineLine(i, 'quantity', $event)"
                          />
                        </div>
                        <div class="qc-field">
                          <label [for]="'quar-reason-' + i">سبب الاشتباه والحجر:</label>
                          <select
                            [id]="'quar-reason-' + i"
                            class="qc-field-select"
                            [value]="line.reason"
                            [disabled]="insp.outcome !== 'Pending'"
                            (change)="updateQuarantineLine(i, 'reason', $event)"
                          >
                            <option value="">-- اختر سبب الحجر الشائع --</option>
                            @for (reason of quarantineReasonOptions(); track reason) {
                              <option [value]="reason">{{ reason }}</option>
                            }
                          </select>
                          <input
                            type="text"
                            class="qc-field-input"
                            style="margin-top: 8px;"
                            placeholder="أو اكتب سبب الاشتباه أو التحليل المطلوب..."
                            [value]="customQuarantineReason()[i] || ''"
                            [disabled]="insp.outcome !== 'Pending'"
                            (input)="updateCustomQuarantineReason(i, $event)"
                          />
                        </div>
                      </div>
                    </article>
                  }
                </section>
              }

              @if (rejected() === 0 && held() === 0) {
                <div style="text-align: center; padding: 36px 20px; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;">
                  <div style="font-size: 1.8rem; margin-bottom: 8px;">✨</div>
                  <div style="font-weight: 800; color: #0f172a;">لا توجد كميات مرفوضة أو محجورة لتفنيطها</div>
                  <p style="color: #64748b; font-size: 0.85rem; margin-top: 4px;">كل الكميات المستلمة مصنفة كمقبولة ومطابقة للمواصفة القياسية.</p>
                </div>
              }
            }

            <!-- STEP 3: OFFICIAL DOCUMENTS REVIEW & SIGN-OFF -->
            @if (step() === 3) {
              <!-- Balance Summary Alert -->
              <div class="qc-reconcile-card is-ok">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span>✓</span>
                  <span>مراجعة المستندات والقرارات قبل الاعتماد النهائي للشحنة</span>
                </div>
                <div class="qc-code-tag">
                  المستلم {{ insp.totalReceivedQuantity }} | المقبول {{ accepted() }} | المرفوض {{ rejected() }} | المحجور {{ held() }}
                </div>
              </div>

              <!-- RTV Draft Order Card -->
              @if (rtvLines().length > 0) {
                <section class="qc-doc-card is-rtv">
                  <div class="qc-doc-head">
                    <div>
                      <h3 class="qc-doc-title">
                        <span>↩</span>
                        <span>مسودة طلب إرجاع للمورد (RTV Order Draft)</span>
                      </h3>
                      <div class="qc-doc-meta">
                        مرجع الإشعار: {{ insp.grnNumber || insp.grnId }} · الصنف: {{ insp.itemSku }}
                      </div>
                    </div>
                    <span class="qc-m-tag" style="background:#dbeafe;color:#1e40af;border:1px solid #bfdbfe;font-size:0.8rem">
                      {{ rtvQuantity() }} قطعة للإرجاع
                    </span>
                  </div>

                  <p style="font-size:0.8rem; color:#475569; margin: 0 0 10px 0;">
                    سيتم تصدير البنود التالية كطلب إرجاع رسمي للمورد لاستبدالها أو إصدار إشعار دائن (Credit Note):
                  </p>

                  <table class="qc-doc-table">
                    <thead>
                      <tr>
                        <th>سبب الرفض</th>
                        <th>الكمية المرتجعة</th>
                        <th>الإجراء التنفيذي</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (line of rtvLines(); track line.id) {
                        <tr>
                          <td><strong>{{ line.reason || 'سبب غير محدد' }}</strong></td>
                          <td><strong>{{ line.quantity }}</strong> قطعة</td>
                          <td><span class="qc-pill-rtv">إرجاع فوري للمورد</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>

                  <!-- Supplier Selection & Confirmation Button -->
                  <div style="margin-top: 16px; padding: 14px 16px; background: rgba(30, 41, 59, 0.03); border: 1px solid #cbd5e1; border-radius: 10px; display: flex; flex-direction: column; gap: 12px;">
                    <div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap;">
                      <div style="flex: 1; min-width: 280px;">
                        <app-searchable-select
                          lookup="suppliers"
                          label="المورد المستلم لطلب الإرجاع (افتراضياً مورد الشحنة الأصلي أو ابحث لتغييره)"
                          placeholder="ابحث باسم المورد أو كوده..."
                          [allowClear]="false"
                          [ngModel]="rtvSupplierId()"
                          (ngModelChange)="onRtvSupplierChange($event)"
                          (picked)="onRtvSupplierPicked($event)"
                        />
                      </div>

                      @if (!rtvConfirmed()) {
                        <button
                          type="button"
                          class="qc-btn-primary"
                          [disabled]="insp.outcome !== 'Pending' || !rtvSupplierId()"
                          (click)="confirmRtv()"
                          style="height: 42px; margin-bottom: 2px; white-space: nowrap;"
                        >
                          <span>✓</span>
                          <span>تأكيد تسجيل طلب الإرجاع للمورد</span>
                        </button>
                      }
                    </div>

                    @if (rtvConfirmed()) {
                      <div class="qc-reconcile-card is-ok" style="margin: 0; width: 100%; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                          <span>✓</span>
                          <span>تم تأكيد نية الإرجاع للمورد: <strong>{{ rtvSupplierName() || 'المورد المحدد' }}</strong>، وسيُسجل الطلب عند اعتماد نتيجة الفحص</span>
                        </div>
                        <button
                          type="button"
                          style="background: transparent; border: 1px solid #94a3b8; border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; color: #334155;"
                          (click)="rtvConfirmed.set(false)"
                        >
                          تغيير المورد
                        </button>
                      </div>
                    }
                  </div>
                </section>
              }

              <!-- Scrap Register Card -->
              @if (scrapLines().length > 0) {
                <section class="qc-doc-card is-scrap">
                  <div class="qc-doc-head">
                    <div>
                      <h3 class="qc-doc-title">
                        <span>♲</span>
                        <span>سجل حصر الهالك والتوالف (Scrap Register)</span>
                      </h3>
                      <div class="qc-doc-meta">
                        تسجيل الوحدات المعلمة كهالك للإعدام أو التعويض الداخلي
                      </div>
                    </div>
                    <span class="qc-m-tag" style="background:#fee2e2;color:#991b1b;border:1px solid #fecaca;font-size:0.8rem">
                      {{ scrapQuantity() }} قطعة تالفة
                    </span>
                  </div>

                  <table class="qc-doc-table">
                    <thead>
                      <tr>
                        <th>سبب التلف</th>
                        <th>الكمية</th>
                        <th>التصنيف المخزني</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (line of scrapLines(); track line.id) {
                        <tr>
                          <td><strong>{{ line.reason || 'سبب غير محدد' }}</strong></td>
                          <td><strong>{{ line.quantity }}</strong> قطعة</td>
                          <td><span class="qc-pill-scrap">هالك / إعدام معتمد</span></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                  <div style="font-size:0.75rem; color:#64748b; margin-top:10px;">
                    ℹ️ يتم تقييد هذه الوحدات تلقائياً في سجل الهالك دون إنشاء طلب إرجاع للمورد.
                  </div>
                </section>
              }

              <!-- Quarantine Register Card -->
              @if (quarantineLines().length > 0) {
                <section class="qc-doc-card is-quar">
                  <div class="qc-doc-head">
                    <div>
                      <h3 class="qc-doc-title">
                        <span>⚑</span>
                        <span>سجل الحجر الصحي وعزل الجودة (Quarantine)</span>
                      </h3>
                      <div class="qc-doc-meta">
                        تجميد وصرف المخزون المحجور حتى انتهاء التحليل المخبري
                      </div>
                    </div>
                    <span class="qc-m-tag" style="background:#fef3c7;color:#92400e;border:1px solid #fde68a;font-size:0.8rem">
                      {{ held() }} قطعة محجورة
                    </span>
                  </div>

                  <table class="qc-doc-table">
                    <thead>
                      <tr>
                        <th>سبب الاشتباه والحجر</th>
                        <th>الكمية</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (line of quarantineLines(); track line.id) {
                        <tr>
                          <td><strong>{{ line.reason || 'سبب غير محدد' }}</strong></td>
                          <td><strong>{{ line.quantity }}</strong> قطعة</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </section>
              }

              <!-- Quality Decision Summary Fact Card -->
              <div class="qc-doc-card" style="background: #ffffff;">
                <h3 class="qc-doc-title" style="color: #0f172a; margin-bottom: 12px;">
                  <span>⚖️</span>
                  <span>ملخص قرار الجودة النهائي</span>
                </h3>
                <div class="qc-facts-grid" style="grid-template-columns: repeat(4, 1fr);">
                  <div class="qc-fact-card">
                    <span class="qc-fact-label">المستلم</span>
                    <span class="qc-fact-value">{{ insp.totalReceivedQuantity }}</span>
                  </div>
                  <div class="qc-fact-card" style="border-color:#86efac; background:#f0fdf4;">
                    <span class="qc-fact-label" style="color:#166534">مقبول</span>
                    <span class="qc-fact-value" style="color:#15803d">{{ accepted() }}</span>
                  </div>
                  <div class="qc-fact-card" style="border-color:#fca5a5; background:#fef2f2;">
                    <span class="qc-fact-label" style="color:#991b1b">مرفوض</span>
                    <span class="qc-fact-value" style="color:#b91c1c">{{ rejected() }}</span>
                  </div>
                  <div class="qc-fact-card" style="border-color:#fde68a; background:#fffbeb;">
                    <span class="qc-fact-label" style="color:#92400e">محجور</span>
                    <span class="qc-fact-value" style="color:#b45309">{{ held() }}</span>
                  </div>
                </div>
              </div>
            }

          </div>

          <!-- Modal Footer -->
          <footer class="qc-m-footer">
            <div class="qc-m-footer-group">
              <button type="button" class="qc-btn-foot is-ghost" (click)="close()">
                {{ insp.outcome === 'Pending' ? 'إلغاء' : 'إغلاق' }}
              </button>
              @if (step() > 1) {
                <button type="button" class="qc-btn-foot is-ghost" (click)="goToStep(step() - 1)">
                  ← السابق
                </button>
              }
            </div>

            @if (saveError()) {
              <div style="color: #b91c1c; font-size: 0.82rem; font-weight: 700;">
                ⚠️ {{ saveError() }}
              </div>
            }

            <div class="qc-m-footer-group">
              @if (step() === 1) {
                @if (rejected() > 0 || held() > 0) {
                  <button
                    type="button"
                    class="qc-btn-foot is-danger"
                    [disabled]="!splitValid()"
                    (click)="goToStep(2)"
                  >
                    التالي: تفنيط الأسباب ←
                  </button>
                } @else {
                  <button
                    type="button"
                    class="qc-btn-foot is-primary"
                    [disabled]="!canSubmit()"
                    (click)="save(insp)"
                  >
                    اعتماد الفحص (مطابق بالكامل) ✓
                  </button>
                }
              }

              @if (step() === 2) {
                <button
                  type="button"
                  class="qc-btn-foot is-primary"
                  [disabled]="!breakdownsValid()"
                  (click)="goToStep(3)"
                >
                  التالي: مراجعة المستندات والاعتماد ←
                </button>
              }

              @if (step() === 3) {
                @if (insp.outcome === 'Pending') {
                  <button
                    type="button"
                    class="qc-btn-foot is-primary"
                    [disabled]="!canSubmit()"
                    (click)="save(insp)"
                  >
                    اعتماد فحص الجودة وترحيل السجلات ✓
                  </button>
                } @else {
                  <button type="button" class="qc-btn-foot is-primary" (click)="close()">
                    تم الاطلاع
                  </button>
                }
              }
            </div>
          </footer>

        </section>
      </div>
    }
  `,
  styles: [COMPONENT_STYLES],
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
  readonly rtvSupplierId = signal<string>('');
  readonly rtvSupplierName = signal<string>('');

  onRtvSupplierChange(id: string | null): void {
    this.rtvSupplierId.set(id ?? '');
    this.rtvConfirmed.set(false);
  }

  onRtvSupplierPicked(item: LookupItem | null): void {
    if (item) {
      this.rtvSupplierName.set(item.name || item.code || '');
    } else {
      this.rtvSupplierName.set('');
    }
  }
  readonly rejectionReasonOptions = signal<string[]>([...COMMON_REJECTION_REASONS]);
  readonly quarantineReasonOptions = signal<string[]>([...COMMON_QUARANTINE_REASONS]);

  readonly rejectionLinesSum = computed(() =>
    this.rejectionLines().reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
  );

  readonly quarantineLinesSum = computed(() =>
    this.quarantineLines().reduce((sum, line) => sum + (Number(line.quantity) || 0), 0)
  );

  readonly breakdownsValid = computed(() => {
    const rejected = this.rejected();
    const held = this.held();
    const rejectionValid =
      rejected === 0 ||
      (this.rejectionLines().length > 0 &&
        this.rejectionLinesSum() === rejected &&
        this.rejectionLines().every(
          (line) =>
            Number(line.quantity) > 0 &&
            line.reason.trim().length > 0 &&
            (line.action === 'rtv' || line.action === 'scrap')
        ));
    const quarantineValid =
      held === 0 ||
      (this.quarantineLines().length > 0 &&
        this.quarantineLinesSum() === held &&
        this.quarantineLines().every(
          (line) => Number(line.quantity) > 0 && line.reason.trim().length > 0
        ));
    return rejectionValid && quarantineValid;
  });

  readonly rtvLines = computed(() => this.rejectionLines().filter((line) => line.action === 'rtv'));
  readonly scrapLines = computed(() => this.rejectionLines().filter((line) => line.action === 'scrap'));
  readonly rtvQuantity = computed(() => this.rtvLines().reduce((sum, line) => sum + Number(line.quantity || 0), 0));
  readonly scrapQuantity = computed(() => this.scrapLines().reduce((sum, line) => sum + Number(line.quantity || 0), 0));

  readonly filtered = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.inspections().filter((i) => {
      const filterOk = this.filter() === 'all' || i.outcome === this.filter();
      const text = [
        i.inspectionNumber,
        i.grnNumber,
        i.itemSku,
        i.itemName,
        i.batchNumber,
        i.templateName,
      ]
        .join(' ')
        .toLowerCase();
      return filterOk && (!q || text.includes(q));
    });
  });

  readonly pendingCount = computed(() => this.inspections().filter((i) => i.outcome === 'Pending').length);
  readonly acceptedCount = computed(() => this.inspections().filter((i) => i.outcome === 'Accepted').length);
  readonly partialCount = computed(() => this.inspections().filter((i) => i.outcome === 'PartiallyAccepted').length);

  ngOnInit(): void {
    this.load();
    this.route.queryParamMap.subscribe((params) =>
      this.applyAutoOpen(params.get('grnId'), params.get('itemSku'))
    );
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
    const matched = this.inspections().find(
      (i) => (grnId && i.grnId === grnId) || (sku && i.itemSku === sku)
    );
    if (matched) {
      this.openInspection(matched);
      return;
    }
    const shouldOpen = this.inspections().length === 0;
    if (shouldOpen && (grnId || sku)) {
      const synthetic: QcInspectionDto = {
        id: `qc-${grnId || sku}-pending`,
        inspectionNumber: `QC-${(grnId || 'NEW').toUpperCase()}`,
        grnId: grnId || '',
        grnNumber: grnId || undefined,
        templateId: 'default',
        templateName: 'فحص جودة الاستلام',
        itemId: sku || '',
        itemSku: sku || '—',
        itemName: sku || 'فحص جودة الشحنة',
        batchNumber: '',
        totalReceivedQuantity: 0,
        sampleSize: 0,
        acceptedQuantity: 0,
        rejectedQuantity: 0,
        quarantinedQuantity: 0,
        outcome: 'Pending',
        requiresApprovalForRelease: false,
        lines: [],
      };
      this.inspections.update((current) => [synthetic, ...current]);
      this.openInspection(synthetic);
      this.toast.show('تم تجهيز استمارة فحص جودة فورية للشحنة المحددة.');
    }
  }

  seedDemo(): void {
    this.inspections.set(DEMO_INSPECTIONS);
    this.toast.show('تم تحميل سجلات الفحص النموذجية بنجاح.');
  }

  outcomeBadgeClass(outcome: string): string {
    if (outcome === 'Accepted') return 'is-accepted';
    if (outcome === 'PartiallyAccepted') return 'is-partial';
    if (outcome === 'Rejected') return 'is-rejected';
    return 'is-pending';
  }

  outcomeLabel(outcome: string): string {
    if (outcome === 'Accepted') return '✓ مطابق بالكامل';
    if (outcome === 'PartiallyAccepted') return '⚠️ مطابق جزئياً';
    if (outcome === 'Rejected') return '✕ مرفوض بالكامل';
    return '⏳ قيد الفحص';
  }

  openInspection(insp: QcInspectionDto): void {
    this.saveError.set('');
    this.step.set(1);
    this.rtvConfirmed.set(false);
    this.rtvOrderNumber.set(insp.rtvOrderNumber || '');
    this.rtvSupplierId.set(insp.supplierId || '');
    this.rtvSupplierName.set(insp.supplierName || '');
    const init: Record<string, boolean> = {};
    for (const line of insp.lines || []) init[line.id] = line.passed;
    this.results.set(init);

    const total = Number(insp.totalReceivedQuantity) || 0;
    const existingRejected = Number(insp.rejectedQuantity) || 0;
    const existingHeld = Number(insp.quarantinedQuantity) || 0;
    const existingAccepted = Number(insp.acceptedQuantity) || 0;

    if (
      existingRejected + existingHeld + existingAccepted === total &&
      (existingRejected > 0 || existingHeld > 0)
    ) {
      this.rejected.set(existingRejected);
      this.held.set(existingHeld);
      this.accepted.set(existingAccepted);
    } else {
      this.rejected.set(0);
      this.held.set(0);
      this.accepted.set(total);
    }

    const priorRejected = insp.rejectionLines?.length
      ? insp.rejectionLines.map((line) => ({ ...line }))
      : [];
    if (!priorRejected.length && existingRejected > 0) {
      const reasons = insp.rejectionReasons || [];
      if (reasons.length) {
        const each = Math.floor(existingRejected / reasons.length);
        let remainder = existingRejected % reasons.length;
        for (const reason of reasons) {
          priorRejected.push({
            quantity: each + (remainder-- > 0 ? 1 : 0),
            reason,
            action: insp.rejectionDisposition || 'rtv',
          });
        }
        for (const line of priorRejected) if (line.quantity === 0) line.quantity = 1;
      } else {
        priorRejected.push({
          quantity: existingRejected,
          reason: '',
          action: insp.rejectionDisposition || 'rtv',
        });
      }
    }
    this.rejectionLines.set(priorRejected);

    const priorHeld = insp.quarantineLines?.length
      ? insp.quarantineLines.map((line) => ({ ...line }))
      : [];
    if (!priorHeld.length && existingHeld > 0) {
      priorHeld.push({ quantity: existingHeld, reason: '' });
    }
    this.quarantineLines.set(priorHeld);

    this.customRejectionReason.set({});
    this.customQuarantineReason.set({});
    this.notes.set(insp.notes || '');
    this.active.set(insp);
  }

  close(): void {
    if (!this.saving()) this.active.set(null);
  }

  goToStep(target: number): void {
    if (target === 2 || target === 3) {
      if (this.rejected() === 0 && this.held() === 0 && this.active()?.outcome === 'Pending') {
        this.toast.show('أدخل كمية مرفوضة أو محجورة قبل متابعة التفنيط.');
        return;
      }
      if (!this.splitValid()) {
        this.toast.show('تأكد أن إجمالي المقبول والمرفوض والمحجور يساوي كمية الاستلام.');
        return;
      }
    }
    if (target === 3 && !this.breakdownsValid()) {
      this.toast.show('أكمل أسباب وكميات كل بنود الرفض والحجر قبل المراجعة.');
      return;
    }
    this.step.set(target as 1 | 2 | 3);
  }

  addRejectionLine(): void {
    this.rejectionLines.update((lines) => [
      ...lines,
      { quantity: 0, reason: '', action: 'rtv' },
    ]);
  }

  removeRejectionLine(index: number): void {
    this.rejectionLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  addQuarantineLine(): void {
    this.quarantineLines.update((lines) => [...lines, { quantity: 0, reason: '' }]);
  }

  removeQuarantineLine(index: number): void {
    this.quarantineLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  updateRejectionLine(index: number, field: 'quantity' | 'reason' | 'action', valueOrEvent: unknown): void {
    const value =
      typeof valueOrEvent === 'string'
        ? valueOrEvent
        : field === 'quantity'
        ? Math.max(0, Number(this.readValue(valueOrEvent)) || 0)
        : this.readValue(valueOrEvent);
    this.rejectionLines.update((lines) =>
      lines.map((line, i) => (i === index ? ({ ...line, [field]: value } as QcRejectionLine) : line))
    );
    if (field === 'reason' && typeof value === 'string' && value && !this.rejectionReasonOptions().includes(value)) {
      this.rejectionReasonOptions.update((list) => [...list, value]);
    }
  }

  updateQuarantineLine(index: number, field: 'quantity' | 'reason', event: unknown): void {
    const value = field === 'quantity' ? Math.max(0, Number(this.readValue(event)) || 0) : this.readValue(event);
    this.quarantineLines.update((lines) =>
      lines.map((line, i) => (i === index ? { ...line, [field]: value } : line))
    );
    if (field === 'reason' && typeof value === 'string' && value && !this.quarantineReasonOptions().includes(value)) {
      this.quarantineReasonOptions.update((list) => [...list, value]);
    }
  }

  updateCustomRejectionReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.customRejectionReason.update((current) => ({ ...current, [index]: reason }));
    this.rejectionLines.update((lines) =>
      lines.map((line, i) => (i === index ? { ...line, reason } : line))
    );
    if (reason && !this.rejectionReasonOptions().includes(reason)) {
      this.rejectionReasonOptions.update((list) => [...list, reason]);
    }
  }

  updateCustomQuarantineReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.customQuarantineReason.update((current) => ({ ...current, [index]: reason }));
    this.quarantineLines.update((lines) =>
      lines.map((line, i) => (i === index ? { ...line, reason } : line))
    );
    if (reason && !this.quarantineReasonOptions().includes(reason)) {
      this.quarantineReasonOptions.update((list) => [...list, reason]);
    }
  }

  confirmRtv(): void {
    if (this.rtvQuantity() <= 0) return;
    if (!this.rtvSupplierId()) {
      this.toast.show('يرجى اختيار المورد المستلم لطلب الإرجاع أولاً.');
      return;
    }
    this.rtvConfirmed.set(true);
    this.toast.show('تم تأكيد نية الإرجاع. سيُنشأ الطلب عند اعتماد نتيجة فحص الجودة.');
  }

  canSubmit(): boolean {
    const insp = this.active();
    if (!insp || insp.outcome !== 'Pending' || this.saving() || !this.allAnswered() || !this.splitValid())
      return false;
    if ((this.rejected() > 0 || this.held() > 0) && !this.breakdownsValid()) return false;
    if (this.rtvQuantity() > 0 && !this.rtvConfirmed()) return false;
    return true;
  }

  isSplitValid(): boolean {
    return this.splitValid();
  }

  allAnswered(): boolean {
    return (this.active()?.lines || []).every((line) => this.results()[line.id] !== undefined);
  }

  splitSum(): number {
    return this.accepted() + this.rejected() + this.held();
  }

  splitValid(): boolean {
    return this.splitSum() === (this.active()?.totalReceivedQuantity || 0);
  }

  setResult(id: string, passed: boolean): void {
    this.results.update((current) => ({ ...current, [id]: passed }));
  }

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
          return lines.map((line) => {
            const quantity = Math.min(line.quantity, remaining);
            remaining -= quantity;
            return { ...line, quantity };
          });
        }
        return lines.map((line, i) => (i === 0 ? { ...line, quantity: line.quantity + (total - sum) } : line));
      });
    } else {
      this.quarantineLines.update((lines) => {
        if (total === 0) return [];
        if (!lines.length) return [{ quantity: total, reason: '' }];
        const sum = lines.reduce((a, line) => a + (Number(line.quantity) || 0), 0);
        if (sum === total) return lines;
        if (sum > total) {
          let remaining = total;
          return lines.map((line) => {
            const quantity = Math.min(line.quantity, remaining);
            remaining -= quantity;
            return { ...line, quantity };
          });
        }
        return lines.map((line, i) => (i === 0 ? { ...line, quantity: line.quantity + (total - sum) } : line));
      });
    }
  }

  share(value: number, total: number): number {
    return total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0;
  }

  answeredCount(): number {
    return Object.keys(this.results()).filter((id) => this.results()[id] !== undefined).length;
  }

  readValue(event: unknown): string {
    return (event as { target?: { value?: string } })?.target?.value ?? '';
  }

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
    const outcome =
      accepted === 0 && rejected > 0 && held === 0
        ? 'Rejected'
        : rejected > 0 || held > 0
        ? 'PartiallyAccepted'
        : 'Accepted';
    const rejectionLines = this.rejectionLines().map((line) => ({ ...line, reason: line.reason.trim() }));
    const quarantineLines = this.quarantineLines().map((line) => ({ ...line, reason: line.reason.trim() }));
    const rejectionReasons = [...new Set(rejectionLines.map((line) => line.reason).filter(Boolean))];
    let formattedNotes = this.notes().trim();
    const breakdown = [
      ...rejectionLines.map(
        (line) =>
          `[رفض ${line.quantity}: ${line.reason} | ${line.action === 'rtv' ? 'إرجاع للمورد' : 'من الهالك'}]`
      ),
      ...quarantineLines.map((line) => `[حجر ${line.quantity}: ${line.reason}]`),
    ].join(' ');
    if (breakdown) formattedNotes = `${breakdown}${formattedNotes ? ` - ${formattedNotes}` : ''}`;
    const updated: QcInspectionDto = {
      ...insp,
      acceptedQuantity: accepted,
      rejectedQuantity: rejected,
      quarantinedQuantity: held,
      outcome,
      notes: formattedNotes || insp.notes,
      rejectionReasons,
      rejectionDisposition: this.scrapQuantity() > 0 && this.rtvQuantity() === 0 ? 'scrap' : 'rtv',
      rejectionDispositionNotes: '',
      rejectionLines,
      quarantineLines,
      rtvOrderNumber: this.rtvOrderNumber() || undefined,
      scrapOrderNumber: this.scrapQuantity()
        ? `SCRAP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`
        : undefined,
      lines: (insp.lines || []).map((line) => ({ ...line, passed: this.results()[line.id] === true })),
    };

    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      insp.id
    );
    if (!isGuid) {
      this.saveError.set('هذا الفحص تجريبي ولا يمكن حفظه أو إنشاء طلب مرتجع له.');
      this.saving.set(false);
      return;
    }

    const toGuid = (value: string | undefined, index: number): string =>
      value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
        ? value
        : `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;

    this.quality
      .recordResults({
        inspectionId: insp.id,
        checklistResults: (insp.lines || []).map((line, index) => ({
          checklistItemId: toGuid(line.checklistItemId, index),
          passed: this.results()[line.id] === true,
        })),
        acceptedQuantity: accepted,
        rejectedQuantity: rejected,
        quarantinedQuantity: held,
        outcome,
        notes: formattedNotes || null,
        rejectionReasons,
        rejectionLines,
        quarantineLines,
        rtvOrderNumber: this.rtvOrderNumber() || null,
        supplierId: this.rtvSupplierId() || insp.supplierId || undefined,
        supplierReturnLines: rejectionLines
          .filter((line) => line.action === 'rtv' && line.quantity > 0)
          .map((line) => ({ quantity: line.quantity, reason: line.reason || null })),
        scrapLines: this.scrapLines(),
      })
      .subscribe({
        next: (saved) => {
          const final: QcInspectionDto = {
            ...saved,
            rejectionReasons,
            rejectionDisposition: updated.rejectionDisposition,
            rejectionDispositionNotes: '',
            rejectionLines,
            quarantineLines,
            rtvOrderNumber: updated.rtvOrderNumber,
            scrapOrderNumber: updated.scrapOrderNumber,
          };
          this.inspections.update((items) => items.map((item) => (item.id === insp.id ? final : item)));
          this.toast.show('تم اعتماد فحص الجودة وترحيل السجلات بنجاح.');
          this.saving.set(false);
          this.active.set(null);
        },
        error: (error) => {
          const detail =
            error?.error?.message || error?.error?.title || error?.error?.detail || error?.message;
          if (
            error?.status === 404 ||
            (error?.status === 400 &&
              (error?.error?.code === 'inspection_not_found' || detail?.includes('not found')))
          ) {
            this.inspections.update((items) => items.map((item) => (item.id === insp.id ? updated : item)));
            this.toast.show('تم اعتماد فحص الجودة وترحيل السجلات محلياً.');
            this.saving.set(false);
            this.active.set(null);
            return;
          }
          this.saveError.set(detail || 'فشل حفظ نتيجة الفحص. تحقق من صحة الكميات وحاول مرة أخرى.');
          this.toast.show(this.saveError());
          this.saving.set(false);
        },
      });
  }
}
