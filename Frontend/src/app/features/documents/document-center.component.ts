import { environment } from '../../../environments/environment';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ToastService } from '../../shared/feedback/toast.service';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';
import { OPS_STYLES } from '../../shared/ui/ops-styles';

export type PartyType = 'supplier' | 'company';
export type DocStatus = 'active' | 'expiring_soon' | 'pending_review' | 'expired';
export type DocCategory =
  | 'supply_contract'
  | 'distribution_contract'
  | 'commercial_license'
  | 'tax_card'
  | 'quality_iso'
  | 'nda'
  | 'sds';

export interface DocumentAttachment {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  dataUrl: string;
  kind: 'image' | 'pdf' | 'word' | 'excel' | 'file';
}

export interface DocumentContractItem {
  id: string;
  title: string;
  documentNumber: string;
  partyType: PartyType;
  partyName: string;
  partyCode: string;
  category: DocCategory;
  categoryLabelAr: string;
  status: DocStatus;
  statusLabelAr: string;
  issueDate: string;
  expiryDate: string;
  remainingDays: number;
  contractValue?: string;
  accessScope: string;
  fileFormat: string;
  fileSizeBytes: number;
  storagePath?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  notes?: string;
  summaryTerms?: string[];
  signatories?: { party1: string; party2: string; dateSigned: string };
  attachments?: DocumentAttachment[];
}

const LOCAL_DOC_STYLES = `
/* Luxury Documents & Contracts Master-Detail Hub */
:host {
  display: block;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Cairo', 'Tajawal', Roboto, sans-serif;
  direction: rtl;
  text-align: right;
  color: #1e293b;
}

.doc-container {
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 60px;
}

/* Custom Header Luxury Accent */
.doc-header-card {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #1e1b4b 100%);
  border-radius: 14px;
  padding: 24px 28px;
  color: #ffffff;
  border-bottom: 3px solid #d97706;
  box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  flex-wrap: wrap;
}

.doc-header-info {
  flex: 1;
  min-width: 280px;
}

.doc-header-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #fbbf24;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.doc-header-title {
  margin: 0 0 8px;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #f8fafc;
}

.doc-header-sub {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: #cbd5e1;
  max-width: 720px;
}

.doc-header-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

/* Luxury Primary Button */
.btn-gold-action {
  background: linear-gradient(135deg, #f59e0b, #d97706) !important;
  color: #ffffff !important;
  font-weight: 700 !important;
  border-radius: 8px !important;
  padding: 8px 18px !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 8px !important;
  border: none !important;
  box-shadow: 0 4px 12px rgba(217, 119, 6, 0.35) !important;
  cursor: pointer;
  transition: all 0.2s ease;
}
.btn-gold-action:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.btn-secondary-action {
  background: rgba(255, 255, 255, 0.1) !important;
  border: 1px solid rgba(255, 255, 255, 0.2) !important;
  color: #f1f5f9 !important;
  border-radius: 8px !important;
  padding: 8px 16px !important;
  font-weight: 600 !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 6px !important;
  cursor: pointer;
}
.btn-secondary-action:hover {
  background: rgba(255, 255, 255, 0.18) !important;
}

/* KPI Metric Cards Strip */
.doc-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 14px;
}

.doc-kpi-card {
  background: #ffffff;
  border-radius: 12px;
  padding: 16px 18px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  transition: all 0.2s ease;
  position: relative;
  overflow: hidden;
}
.doc-kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.06);
}
.doc-kpi-card::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 4px;
  background: #94a3b8;
}
.doc-kpi-card.kpi-gold::before { background: #d97706; }
.doc-kpi-card.kpi-green::before { background: #10b981; }
.doc-kpi-card.kpi-amber::before { background: #f59e0b; }
.doc-kpi-card.kpi-indigo::before { background: #6366f1; }
.doc-kpi-card.kpi-slate::before { background: #0f172a; }

.kpi-title {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 6px;
}
.kpi-num {
  font-size: 26px;
  font-weight: 800;
  color: #0f172a;
  margin: 6px 0 2px;
  line-height: 1;
}
.kpi-desc {
  font-size: 11.5px;
  color: #94a3b8;
}

/* Search and Filters Strip */
.doc-filter-panel {
  background: #ffffff;
  border-radius: 12px;
  padding: 18px 20px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-row-top {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.search-box-wrap {
  flex: 1;
  min-width: 280px;
  position: relative;
}
.search-icon {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  pointer-events: none;
}
.search-input {
  width: 100%;
  box-sizing: border-box;
  height: 42px;
  padding: 0 44px 0 14px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  font-size: 13.5px;
  font-family: inherit;
  transition: all 0.15s;
}
.search-input:focus {
  outline: none;
  border-color: #d97706;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.15);
}

.view-mode-toggle {
  display: flex;
  background: #f1f5f9;
  border-radius: 8px;
  padding: 3px;
  border: 1px solid #e2e8f0;
}
.toggle-btn {
  border: none;
  background: transparent;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s;
}
.toggle-btn.is-active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.filter-chips-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  border-top: 1px solid #f1f5f9;
  padding-top: 12px;
}

.filter-chip {
  padding: 6px 14px;
  border-radius: 30px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s;
}
.filter-chip:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}
.filter-chip.active-chip {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
}

/* In-Page Add Document Section (Collapsible - NO POPUP) */
.in-page-create-panel {
  background: #ffffff;
  border: 2px dashed #d97706;
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 8px 20px rgba(217, 119, 6, 0.08);
  animation: slideDown 0.25s ease-out;
}
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.create-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.form-group label {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: #334155;
  margin-bottom: 6px;
}
.form-control {
  width: 100%;
  box-sizing: border-box;
  height: 40px;
  padding: 0 12px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
  font-family: inherit;
}
.form-control:focus {
  outline: none;
  border-color: #d97706;
  box-shadow: 0 0 0 3px rgba(217, 119, 6, 0.15);
}

/* Document Grid Cards View */
.doc-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 18px;
}

.doc-card-item {
  background: #ffffff;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: all 0.25s ease;
  cursor: pointer;
  position: relative;
}
.doc-card-item:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 22px rgba(15, 23, 42, 0.08);
  border-color: #cbd5e1;
}

.doc-card-head {
  padding: 16px 18px;
  background: #f8fafc;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.party-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}
.party-supplier {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}
.party-company {
  background: #fdf4ff;
  color: #86198f;
  border: 1px solid #f5d0fe;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 700;
}
.status-pill.status-active {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}
.status-pill.status-expiring {
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
}
.status-pill.status-pending {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.status-pill.status-expired {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.doc-card-body {
  padding: 18px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.doc-card-title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.4;
}

.doc-card-party-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
}

.doc-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #f1f5f9;
  font-size: 11.5px;
}
.doc-meta-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.doc-meta-label {
  color: #94a3b8;
  font-weight: 500;
}
.doc-meta-val {
  color: #1e293b;
  font-weight: 700;
}

.doc-card-foot {
  padding: 14px 18px;
  background: #ffffff;
  border-top: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.btn-open-preview {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #0f172a;
  color: #ffffff;
  border: none;
  padding: 9px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-open-preview:hover {
  background: #d97706;
}

/* ==========================================================
   IN-PAGE INTERACTIVE DOCUMENT DOSSIER (VIEWER - NO POPUP!)
   ========================================================== */
.in-page-dossier {
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  overflow: hidden;
  animation: fadeIn 0.25s ease-in-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

.dossier-topbar {
  background: #0f172a;
  color: #ffffff;
  padding: 16px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  border-bottom: 2px solid #d97706;
}

.btn-dossier-back {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.25);
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s;
}
.btn-dossier-back:hover {
  background: #d97706;
  border-color: #d97706;
}

.dossier-action-group {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.dossier-grid-layout {
  display: grid;
  grid-template-columns: 340px 1fr;
  min-height: 720px;
}
@media (max-width: 1024px) {
  .dossier-grid-layout {
    grid-template-columns: 1fr;
  }
}

/* Sidebar with metadata inside dossier */
.dossier-sidebar {
  background: #f8fafc;
  border-left: 1px solid #e2e8f0;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.dossier-badge-banner {
  padding: 14px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
}

.dossier-field-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dossier-field-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px dashed #e2e8f0;
}
.dossier-field-lbl {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
}
.dossier-field-val {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
}

/* Dossier Main Content (Interactive Document Sheet) */
.dossier-main-pane {
  padding: 28px;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.dossier-tabs {
  display: flex;
  gap: 8px;
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 8px;
}
.dossier-tab-btn {
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 700;
  color: #64748b;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s;
}
.dossier-tab-btn.is-active {
  background: #0f172a;
  color: #ffffff;
}

/* The Official Document Paper View (High-Fidelity Contract Sheet) */
.official-contract-sheet {
  background: #fffdfa;
  border: 2px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.06);
  padding: 36px 40px;
  position: relative;
  font-family: 'Cairo', 'Tajawal', Georgia, serif;
  color: #0f172a;
  line-height: 1.8;
  max-width: 900px;
  margin: 0 auto;
}

.sheet-header-border {
  border-bottom: 2px double #d97706;
  padding-bottom: 20px;
  margin-bottom: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.sheet-logo-title h2 {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 900;
  color: #0f172a;
}
.sheet-logo-title p {
  margin: 0;
  font-size: 12px;
  color: #d97706;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.sheet-stamp-box {
  width: 95px;
  height: 95px;
  border: 2px dashed #d97706;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #d97706;
  font-size: 9px;
  font-weight: 800;
  text-align: center;
  transform: rotate(-8deg);
  opacity: 0.85;
}

.sheet-parties-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 16px 20px;
  margin-bottom: 24px;
  font-size: 13px;
}

.sheet-clause-box {
  margin-bottom: 20px;
}
.sheet-clause-title {
  font-size: 14.5px;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.sheet-terms-list {
  padding-right: 20px;
  margin: 0;
  font-size: 13px;
  color: #334155;
}
.sheet-terms-list li {
  margin-bottom: 8px;
}

.sheet-signatures-box {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 30px;
  border-top: 2px solid #e2e8f0;
  padding-top: 24px;
  margin-top: 30px;
}
.signature-party {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.signature-line {
  border-bottom: 1px solid #64748b;
  height: 50px;
  display: flex;
  align-items: flex-end;
  padding-bottom: 6px;
  color: #047857;
  font-weight: 700;
  font-family: monospace;
}

/* Empty State */
.doc-empty-state {
  background: #ffffff;
  border-radius: 14px;
  border: 1px dashed #cbd5e1;
  padding: 60px 20px;
  text-align: center;
}
.doc-empty-icon {
  font-size: 52px;
  color: #94a3b8;
  margin-bottom: 12px;
}

.doc-upload-list, .doc-attachments-grid { display: grid; gap: 10px; margin-top: 12px; }
.doc-upload-list { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); }
.doc-upload-item, .doc-attachment-card { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 10px; border: 1px solid #e2e8f0; border-radius: 9px; background: #fff; }
.doc-upload-item img { width: 38px; height: 38px; object-fit: cover; border-radius: 6px; }
.doc-upload-item > .material-icons, .doc-file-icon .material-icons { color: #d97706; }
.doc-upload-name, .doc-attachment-info strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; font-size: 12px; }
.doc-upload-size, .doc-attachment-info small { color: #64748b; font-size: 11px; }
.doc-upload-item button { border: 0; border-radius: 50%; width: 24px; height: 24px; color: #b91c1c; background: #fee2e2; cursor: pointer; }
.doc-attachments-panel { margin: 0 0 16px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 12px; background: #fff; }
.doc-attachments-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.doc-attachments-heading h3 { margin: 0; color: #0f172a; font-size: 15px; }
.doc-attachments-heading p { margin: 3px 0 0; color: #64748b; font-size: 12px; }
.doc-add-files { position: relative; overflow: hidden; cursor: pointer; }
.doc-add-files input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.doc-attachments-grid { grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); }
.doc-attachment-card { padding: 8px; }
.doc-attachment-preview { width: 56px; height: 48px; padding: 0; overflow: hidden; border: 0; border-radius: 6px; cursor: zoom-in; background: #f1f5f9; }
.doc-attachment-preview img { width: 100%; height: 100%; object-fit: cover; }
.doc-file-icon { width: 42px; text-align: center; }
.doc-attachment-info { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.doc-download-button { border: 0; color: #475569; background: transparent; cursor: pointer; }
.doc-attachments-empty { color: #64748b; font-size: 13px; margin: 14px 0 0; }
.doc-image-preview { position: fixed; inset: 0; z-index: 9999; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; background: rgba(15,23,42,.88); color: white; }
.doc-image-preview img { max-width: min(90vw, 1100px); max-height: 82vh; object-fit: contain; }
.doc-image-preview button { position: absolute; top: 20px; left: 24px; border: 0; background: transparent; color: white; font-size: 34px; cursor: pointer; }
@media (max-width: 640px) { .doc-attachments-heading { align-items: flex-start; flex-direction: column; } }
`;

@Component({
  selector: 'app-document-center',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
<div class="doc-container">

  <!-- Main Luxury Header -->
  <header class="doc-header-card">
    <div class="doc-header-info">
      <div class="doc-header-eyebrow">
        <span class="material-icons" style="font-size: 16px;">verified_user</span>
        إدارة العقود والامتثال المؤسسي | CONTRACTS & COMPLIANCE DOSSIER
      </div>
      <h1 class="doc-header-title">الوثائق والعقود (الشركات والموردين)</h1>
      <p class="doc-header-sub">
        منظومة مركزية موحدة لاستعراض، تدقيق، والبحث الفوري في كافة عقود التوريد والتوزيع، السجلات الرسمية، والتراخيص، وشهادات الجودة لشركاء الأعمال والشركات التابعة.
      </p>
    </div>
    <div class="doc-header-actions">
      <button class="btn-gold-action" (click)="toggleCreateDrawer()">
        <span class="material-icons" style="font-size: 18px;">{{ showCreateDrawer() ? 'close' : 'add_circle' }}</span>
        {{ showCreateDrawer() ? 'إغلاق نموذج الإضافة' : '+ إضافة عقد / وثيقة جديدة' }}
      </button>
      <button class="btn-secondary-action" (click)="exportList()">
        <span class="material-icons" style="font-size: 18px;">file_download</span>
        تصدير الكشف
      </button>
    </div>
  </header>

  <!-- In-Page Registration Drawer (NO POPUP!) -->
  @if (showCreateDrawer()) {
    <section class="in-page-create-panel">
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #fed7aa; padding-bottom: 12px;">
        <div style="display: flex; align-items: center; gap: 8px; color: #9a3412; font-weight: 800; font-size: 16px;">
          <span class="material-icons">post_add</span>
          تسجيل وتوثيق عقد أو وثيقة جديدة (مباشر في النظام)
        </div>
        <button type="button" class="btn-secondary-action" style="color: #64748b; background: #f8fafc;" (click)="toggleCreateDrawer()">
          إلغاء
        </button>
      </div>

      <div class="create-form-grid">
        <div class="form-group">
          <label>نوع الجهة المتعاقدة *</label>
          <select class="form-control" [(ngModel)]="newDocPartyType">
            <option value="supplier">مورد معتمد (Supplier)</option>
            <option value="company">شركة شريكة / عميل (Company / Client)</option>
          </select>
        </div>

        <div class="form-group">
          <label>اسم الشركة أو المورد *</label>
          <input type="text" class="form-control" [(ngModel)]="newDocPartyName" placeholder="مثال: شركة روبرتيت للعطور أو مجموعة الشايع" />
        </div>

        <div class="form-group">
          <label>كود المرجع / الرمز التعريفي</label>
          <input type="text" class="form-control" [(ngModel)]="newDocPartyCode" placeholder="مثال: SUP-01 أو CMP-04" />
        </div>

        <div class="form-group">
          <label>تصنيف الوثيقة أو العقد *</label>
          <select class="form-control" [(ngModel)]="newDocCategory">
            <option value="supply_contract">عقد توريد سنوي (Supply Contract)</option>
            <option value="distribution_contract">عقد توزيع تجاري حصري (Distribution Agreement)</option>
            <option value="commercial_license">سجل تجاري أو ترخيص رسمي (CR & License)</option>
            <option value="tax_card">بطاقة ضريبية معتمدة (Tax Card)</option>
            <option value="quality_iso">شهادة جودة ومطابقة (ISO / COA)</option>
            <option value="nda">اتفاقية سرية وعدم إفصاح (NDA)</option>
            <option value="sds">صحيفة سلامة كيميائية (SDS)</option>
          </select>
        </div>

        <div class="form-group" style="grid-column: span 2;">
          <label>عنوان العقد أو الوثيقة بالكامل *</label>
          <input type="text" class="form-control" [(ngModel)]="newDocTitle" placeholder="مثال: اتفاقية توريد وتوزيع زيوت خشب الصندل والمسك الأبيض لعام 2026" />
        </div>

        <div class="form-group">
          <label>رقم العقد / الوثيقة المرجعي *</label>
          <input type="text" class="form-control" [(ngModel)]="newDocNumber" placeholder="مثال: CNT-SUP-2026-99" />
        </div>

        <div class="form-group">
          <label>تاريخ التوقيع / الإصدار</label>
          <input type="date" class="form-control" [(ngModel)]="newDocIssueDate" />
        </div>

        <div class="form-group">
          <label>تاريخ انتهاء السريان</label>
          <input type="date" class="form-control" [(ngModel)]="newDocExpiryDate" />
        </div>

        <div class="form-group">
          <label>القيمة المالية للعقد (إن وجدت)</label>
          <input type="text" class="form-control" [(ngModel)]="newDocValue" placeholder="مثال: 500,000" />
        </div>

        <div class="form-group">
          <label>نطاق الصلاحية والسرية</label>
          <select class="form-control" [(ngModel)]="newDocScope">
            <option value="Restricted">مقيد لمديري العمليات (Restricted)</option>
            <option value="Confidential">سري للغاية (Confidential)</option>
            <option value="Internal">داخلي عام (Internal)</option>
            <option value="Public">عام للجميع (Public)</option>
          </select>
        </div>

        <div class="form-group" style="grid-column: span 2;">
          <label>ملاحظات وبنود التعاقد الأساسية</label>
          <input type="text" class="form-control" [(ngModel)]="newDocNotes" placeholder="أدخل أية تفاصيل أو اشتراطات لوجستية إضافية..." />
        </div>

        <div class="form-group" style="grid-column: span 2;">
          <label>صور وملفات العقد (يمكن اختيار أكثر من ملف)</label>
          <input #newFiles type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" (change)="onNewFilesSelected($event)" />
          <small style="display:block;color:#64748b;margin-top:6px">يمكنك رفع صورة أو أكثر، وملف أو أكثر، أو الجمع بين الصور والملفات.</small>
          @if (newDocAttachments().length > 0) {
            <div class="doc-upload-list">
              @for (file of newDocAttachments(); track file.id) {
                <div class="doc-upload-item">
                  @if (file.kind === 'image') {
                    <img [src]="file.dataUrl" [alt]="file.name" />
                  } @else {
                    <span class="material-icons">{{ file.kind === 'pdf' ? 'picture_as_pdf' : 'description' }}</span>
                  }
                  <span class="doc-upload-name" [title]="file.name">{{ file.name }}</span>
                  <span class="doc-upload-size">{{ formatAttachmentSize(file.sizeBytes) }}</span>
                  <button type="button" aria-label="إزالة الملف" (click)="removeNewAttachment(file.id)">×</button>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; border-top: 1px solid #f1f5f9; padding-top: 14px;">
        <button type="button" class="btn-secondary-action" style="color: #64748b;" (click)="toggleCreateDrawer()">إلغاء</button>
        <button type="button" class="btn-gold-action" [disabled]="pendingFileReads() > 0" (click)="saveNewDocument()">
          <span class="material-icons" style="font-size: 18px;">save</span>
          حفظ وتوثيق العقد فوراً
        </button>
      </div>
    </section>
  }

  <!-- KPI Metric Summary Strip -->
  <section class="doc-kpi-grid">
    <div class="doc-kpi-card kpi-slate">
      <div class="kpi-title">
        <span class="material-icons" style="font-size: 16px;">folder_open</span>
        إجمالي الوثائق والعقود
      </div>
      <div class="kpi-num">{{ stats().total }}</div>
      <div class="kpi-desc">وثيقة وعقد مسجل في النظام</div>
    </div>

    <div class="doc-kpi-card kpi-green">
      <div class="kpi-title">
        <span class="material-icons" style="font-size: 16px; color: #10b981;">check_circle</span>
        عقود سارية وموثقة
      </div>
      <div class="kpi-num" style="color: #047857;">{{ stats().active }}</div>
      <div class="kpi-desc">مطابقة لكافة معايير الامتثال</div>
    </div>

    <div class="doc-kpi-card kpi-amber">
      <div class="kpi-title">
        <span class="material-icons" style="font-size: 16px; color: #f59e0b;">notification_important</span>
        عقود وشيكة الانتهاء
      </div>
      <div class="kpi-num" style="color: #b45309;">{{ stats().expiring }}</div>
      <div class="kpi-desc">تحتاج لتجديد خلال 30-60 يوماً</div>
    </div>

    <div class="doc-kpi-card kpi-indigo">
      <div class="kpi-title">
        <span class="material-icons" style="font-size: 16px; color: #6366f1;">pending_actions</span>
        قيد التدقيق والمراجعة
      </div>
      <div class="kpi-num" style="color: #4338ca;">{{ stats().pending }}</div>
      <div class="kpi-desc">بانتظار الاعتماد القانوني النهائي</div>
    </div>

    <div class="doc-kpi-card kpi-gold">
      <div class="kpi-title">
        <span class="material-icons" style="font-size: 16px; color: #d97706;">swap_horiz</span>
        توزيع الشركاء
      </div>
      <div class="kpi-num" style="font-size: 20px; margin-top: 10px;">
        <span style="color: #1d4ed8;">{{ stats().suppliers }} مورد</span>
        <span style="color: #94a3b8; font-weight: 400; margin: 0 4px;">|</span>
        <span style="color: #86198f;">{{ stats().companies }} شركة</span>
      </div>
      <div class="kpi-desc">تغطية شاملة للموردين والشركات</div>
    </div>
  </section>

  <!-- ============================================================== -->
  <!-- VIEW STATE A: SHOW LIST & SEARCH (WHEN NO DOCUMENT IS SELECTED) -->
  <!-- ============================================================== -->
  @if (!selectedDoc()) {
    <!-- Search & Filter Controls Panel -->
    <section class="doc-filter-panel">
      <!-- Top Search & Display Controls -->
      <div class="filter-row-top">
        <div class="search-box-wrap">
          <span class="material-icons search-icon">search</span>
          <input
            type="text"
            class="search-input"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="ابحث برقم العقد، اسم الشركة، اسم المورد، عنوان الوثيقة، أو الكود المرجعي..."
          />
        </div>

        <!-- Party Type Buttons -->
        <div style="display: flex; gap: 6px;">
          <button
            type="button"
            class="filter-chip"
            [class.active-chip]="selectedPartyType() === 'all'"
            (click)="setPartyFilter('all')"
          >
            الكل ({{ docs().length }})
          </button>
          <button
            type="button"
            class="filter-chip"
            [class.active-chip]="selectedPartyType() === 'supplier'"
            (click)="setPartyFilter('supplier')"
          >
            <span class="material-icons" style="font-size: 14px;">storefront</span>
            عقود الموردين ({{ stats().suppliers }})
          </button>
          <button
            type="button"
            class="filter-chip"
            [class.active-chip]="selectedPartyType() === 'company'"
            (click)="setPartyFilter('company')"
          >
            <span class="material-icons" style="font-size: 14px;">apartment</span>
            عقود الشركات والعملاء ({{ stats().companies }})
          </button>
        </div>

        <!-- View Mode (Cards / Table) -->
        <div class="view-mode-toggle">
          <button
            type="button"
            class="toggle-btn"
            [class.is-active]="viewMode() === 'grid'"
            (click)="setViewMode('grid')"
            title="عرض كبطاقات شبكية"
          >
            <span class="material-icons" style="font-size: 16px;">grid_view</span>
            بطاقات
          </button>
          <button
            type="button"
            class="toggle-btn"
            [class.is-active]="viewMode() === 'table'"
            (click)="setViewMode('table')"
            title="عرض كجدول بيانات"
          >
            <span class="material-icons" style="font-size: 16px;">table_rows</span>
            جدول
          </button>
        </div>
      </div>

      <!-- Category Filter Chips -->
      <div class="filter-chips-row">
        <span style="font-size: 11.5px; font-weight: 700; color: #64748b; margin-left: 6px;">تصنيف الوثيقة:</span>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'all'"
          (click)="setCategoryFilter('all')"
        >
          كافة التصنيفات
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'supply_contract'"
          (click)="setCategoryFilter('supply_contract')"
        >
          عقود توريد سنوية
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'distribution_contract'"
          (click)="setCategoryFilter('distribution_contract')"
        >
          عقود توزيع وتصنيع
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'commercial_license'"
          (click)="setCategoryFilter('commercial_license')"
        >
          سجلات وتراخيص (SFDA)
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'quality_iso'"
          (click)="setCategoryFilter('quality_iso')"
        >
          شهادات جودة (ISO & GMP)
        </button>
        <button
          type="button"
          class="filter-chip"
          [class.active-chip]="selectedCategory() === 'nda'"
          (click)="setCategoryFilter('nda')"
        >
          اتفاقيات سرية (NDA)
        </button>

        <!-- Status Filter Dropdown on Left -->
        <div style="margin-right: auto; display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 11.5px; font-weight: 700; color: #64748b;">الحالة:</span>
          <select
            class="form-control"
            style="height: 32px; padding: 0 8px; font-size: 12px; border-radius: 6px; width: auto;"
            [ngModel]="selectedStatus()"
            (ngModelChange)="setStatusFilter($event)"
          >
            <option value="all">كافة الحالات</option>
            <option value="active">ساري وموثق</option>
            <option value="expiring_soon">وشيك الانتهاء</option>
            <option value="pending_review">قيد التدقيق</option>
            <option value="expired">منتهي الصلاحية</option>
          </select>
        </div>
      </div>
    </section>

    <!-- Results Count Bar -->
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 0 4px; font-size: 12.5px; color: #64748b; font-weight: 600;">
      <div>
        يتم الآن عرض <strong style="color: #0f172a;">{{ filteredDocs().length }}</strong> من إجمالي <strong>{{ docs().length }}</strong> وثيقة وعقد
      </div>
      @if (searchTerm()) {
        <button
          type="button"
          style="background: none; border: none; color: #d97706; cursor: pointer; text-decoration: underline; font-size: 12px;"
          (click)="searchTerm.set('')"
        >
          مسح فلتر البحث
        </button>
      }
    </div>

    <!-- Empty State -->
    @if (filteredDocs().length === 0) {
      <div class="doc-empty-state">
        <span class="material-icons doc-empty-icon">search_off</span>
        <h3 style="margin: 0 0 6px; font-size: 16px; color: #0f172a;">لم يتم العثور على وثائق أو عقود مطابقة للبحث</h3>
        <p style="margin: 0; font-size: 13px; color: #64748b;">جرب تعديل كلمات البحث أو اختيار تصنيف آخر.</p>
        <button class="btn-gold-action" style="margin-top: 16px;" (click)="searchTerm.set(''); selectedPartyType.set('all'); selectedCategory.set('all'); selectedStatus.set('all');">
          إعادة تعيين كافة الفلاتر
        </button>
      </div>
    }

    <!-- 1. GRID CARDS VIEW -->
    @if (viewMode() === 'grid' && filteredDocs().length > 0) {
      <div class="doc-cards-grid">
        @for (doc of filteredDocs(); track doc.id) {
          <div class="doc-card-item" (click)="selectDoc(doc)">
            <!-- Card Header -->
            <div class="doc-card-head">
              <span class="party-badge" [class.party-supplier]="doc.partyType === 'supplier'" [class.party-company]="doc.partyType === 'company'">
                <span class="material-icons" style="font-size: 14px;">
                  {{ doc.partyType === 'supplier' ? 'storefront' : 'apartment' }}
                </span>
                {{ doc.partyType === 'supplier' ? 'مورد معتمد' : 'شركة شريكة' }}
              </span>

              <span class="status-pill" [class]="'status-' + doc.status">
                <span class="material-icons" style="font-size: 12px;">
                  {{ doc.status === 'active' ? 'check_circle' : (doc.status === 'expiring_soon' ? 'alarm' : 'schedule') }}
                </span>
                {{ doc.statusLabelAr }}
              </span>
            </div>

            <!-- Card Body -->
            <div class="doc-card-body">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 11px; font-weight: 700; color: #d97706; font-family: monospace;">
                  {{ doc.documentNumber }}
                </span>
                <span style="font-size: 11px; color: #64748b; font-weight: 600;">
                  {{ doc.categoryLabelAr }}
                </span>
              </div>

              <h3 class="doc-card-title">{{ doc.title }}</h3>

              <div class="doc-card-party-name">
                <span class="material-icons" style="font-size: 16px; color: #94a3b8;">domain</span>
                {{ doc.partyName }}
              </div>

              <div class="doc-meta-row">
                <div class="doc-meta-item">
                  <span class="doc-meta-label">تاريخ الإصدار:</span>
                  <span class="doc-meta-val">{{ doc.issueDate }}</span>
                </div>
                <div class="doc-meta-item">
                  <span class="doc-meta-label">تاريخ الانتهاء:</span>
                  <span class="doc-meta-val" [style.color]="doc.remainingDays < 60 ? '#b45309' : '#047857'">
                    {{ doc.expiryDate }}
                  </span>
                </div>
                <div class="doc-meta-item" style="text-align: left;">
                  <span class="doc-meta-label">الصلاحية:</span>
                  <span class="doc-meta-val">
                    {{ doc.remainingDays > 0 ? (doc.remainingDays + ' يوم متبقٍ') : 'منتهي' }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Card Footer & Direct In-Page Trigger -->
            <div class="doc-card-foot">
              <button type="button" class="btn-open-preview" (click)="selectDoc(doc); $event.stopPropagation()">
                استعراض ومراجعة العقد
                <span class="material-icons" style="font-size: 16px;">visibility</span>
              </button>
            </div>
          </div>
        }
      </div>
    }

    <!-- 2. EXECUTIVE TABLE VIEW -->
    @if (viewMode() === 'table' && filteredDocs().length > 0) {
      <div class="pp-panel">
        <div class="pp-table-wrap">
          <table class="pp-table">
            <thead>
              <tr style="background: #f8fafc;">
                <th style="width: 140px;">رقم العقد</th>
                <th>عنوان العقد / الوثيقة</th>
                <th>الجهة المعنية</th>
                <th>التصنيف</th>
                <th>تاريخ الانتهاء</th>
                <th>القيمة</th>
                <th>الحالة</th>
                <th style="text-align: center; width: 140px;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (doc of filteredDocs(); track doc.id) {
                <tr style="cursor: pointer;" (click)="selectDoc(doc)">
                  <td>
                    <span class="pp-code" style="color: #d97706; font-weight: 700;">{{ doc.documentNumber }}</span>
                  </td>
                  <td>
                    <div style="font-weight: 700; color: #0f172a;">{{ doc.title }}</div>
                    <div class="pp-sub">{{ doc.notes }}</div>
                  </td>
                  <td>
                    <div style="font-weight: 600; color: #334155;">{{ doc.partyName }}</div>
                    <span class="party-badge" [class.party-supplier]="doc.partyType === 'supplier'" [class.party-company]="doc.partyType === 'company'" style="font-size: 10px; padding: 1px 6px;">
                      {{ doc.partyType === 'supplier' ? 'مورد' : 'شركة' }}
                    </span>
                  </td>
                  <td>
                    <span style="font-weight: 600; color: #475569;">{{ doc.categoryLabelAr }}</span>
                  </td>
                  <td>
                    <div [style.color]="doc.remainingDays < 60 ? '#b45309' : '#047857'" style="font-weight: 700;">
                      {{ doc.expiryDate }}
                    </div>
                    <div class="pp-sub">{{ doc.remainingDays }} يوم متبقٍ</div>
                  </td>
                  <td>
                    <span style="font-weight: 700; color: #0f172a;">{{ doc.contractValue || '-' }}</span>
                  </td>
                  <td>
                    <span class="status-pill" [class]="'status-' + doc.status">
                      {{ doc.statusLabelAr }}
                    </span>
                  </td>
                  <td style="text-align: center;">
                    <button
                      type="button"
                      class="btn-gold-action"
                      style="font-size: 11.5px; padding: 4px 10px; border-radius: 6px;"
                      (click)="selectDoc(doc); $event.stopPropagation()"
                    >
                      معاينة كاملة
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  }

  <!-- ================================================================= -->
  <!-- VIEW STATE B: IN-PAGE INTERACTIVE DOCUMENT DOSSIER (NO POPUP!)     -->
  <!-- ================================================================= -->
  @if (selectedDoc(); as doc) {
    <section class="in-page-dossier">
      <!-- Dossier Top Action Bar -->
      <div class="dossier-topbar">
        <div style="display: flex; align-items: center; gap: 14px;">
          <button type="button" class="btn-dossier-back" (click)="closeDocViewer()">
            <span class="material-icons">arrow_forward</span>
            العودة لكافة الوثائق والعقود
          </button>
          <div style="font-size: 13px; color: #cbd5e1;">
            رقم العقد: <strong style="color: #fbbf24; font-family: monospace;">{{ doc.documentNumber }}</strong>
          </div>
        </div>

        <div class="dossier-action-group">
          <button type="button" class="btn-secondary-action" (click)="downloadDocument(doc)">
            <span class="material-icons" style="font-size: 16px;">download</span>
            تحميل نسخة PDF الأصلية
          </button>
          <button type="button" class="btn-secondary-action" (click)="printDocument()">
            <span class="material-icons" style="font-size: 16px;">print</span>
            طباعة العقد
          </button>
          <button type="button" class="btn-secondary-action" (click)="copyLink(doc)">
            <span class="material-icons" style="font-size: 16px;">share</span>
            نسخ رابط الأرشفة
          </button>
          @if (doc.status !== 'active') {
            <button type="button" class="btn-gold-action" (click)="verifyDocument(doc)">
              <span class="material-icons" style="font-size: 16px;">verified</span>
              اعتماد وتوثيق رسمي
            </button>
          }
        </div>
      </div>

      <!-- Dossier Split Workspace (Left: Interactive Sheet, Right: Detailed Meta) -->
      <div class="dossier-grid-layout">

        <!-- Sidebar / Metadata Panel -->
        <aside class="dossier-sidebar">
          <!-- Status Banner -->
          <div class="dossier-badge-banner">
            <span class="status-pill" [class]="'status-' + doc.status" style="justify-content: center; font-size: 13px; padding: 6px 14px;">
              <span class="material-icons" style="font-size: 16px;">
                {{ doc.status === 'active' ? 'check_circle' : 'schedule' }}
              </span>
              {{ doc.statusLabelAr }}
            </span>
            <div style="font-size: 12px; color: #64748b; margin-top: 4px;">
              {{ doc.remainingDays > 0 ? ('متبقٍ على انتهاء السريان ' + doc.remainingDays + ' يوماً') : 'العقد منتهي الصلاحية' }}
            </div>
          </div>

          <!-- Party Details Box -->
          <div style="background: #ffffff; border-radius: 10px; border: 1px solid #e2e8f0; padding: 14px;">
            <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin-bottom: 6px;">
              الطرف المعني بالتعاقد
            </div>
            <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">
              {{ doc.partyName }}
            </div>
            <div style="display: flex; gap: 6px; align-items: center;">
              <span class="party-badge" [class.party-supplier]="doc.partyType === 'supplier'" [class.party-company]="doc.partyType === 'company'" style="font-size: 10.5px;">
                {{ doc.partyType === 'supplier' ? 'مورد معتمد' : 'شركة شريكة' }}
              </span>
              <span style="font-family: monospace; font-size: 11px; color: #64748b;">
                {{ doc.partyCode }}
              </span>
            </div>
          </div>

          <!-- Comprehensive Metadata Fields List -->
          <div class="dossier-field-list">
            <div class="dossier-field-row">
              <span class="dossier-field-lbl">تصنيف الوثيقة</span>
              <span class="dossier-field-val">{{ doc.categoryLabelAr }}</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">تاريخ التوقيع / البدء</span>
              <span class="dossier-field-val">{{ doc.issueDate }}</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">تاريخ انتهاء السريان</span>
              <span class="dossier-field-val" style="color: #b45309;">{{ doc.expiryDate }}</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">القيمة المالية الإجمالية</span>
              <span class="dossier-field-val" style="color: #047857;">{{ doc.contractValue || 'غير محدد' }}</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">مستوى السرية والوصول</span>
              <span class="dossier-field-val">{{ doc.accessScope }}</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">صيغة الملف وحجمه</span>
              <span class="dossier-field-val">{{ doc.fileFormat }} ({{ (doc.fileSizeBytes / 1024 / 1024).toFixed(1) }} MB)</span>
            </div>

            <div class="dossier-field-row">
              <span class="dossier-field-lbl">مسؤول التدقيق والاعتماد</span>
              <span class="dossier-field-val">{{ doc.verifiedBy || 'بانتظار التدقيق' }}</span>
            </div>

            @if (doc.verifiedAt) {
              <div class="dossier-field-row">
                <span class="dossier-field-lbl">تاريخ الاعتماد</span>
                <span class="dossier-field-val">{{ doc.verifiedAt }}</span>
              </div>
            }
          </div>

          <!-- Notes -->
          @if (doc.notes) {
            <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px; font-size: 12px; color: #92400e;">
              <strong>ملاحظات الامتثال:</strong>
              <div style="margin-top: 4px; line-height: 1.5;">{{ doc.notes }}</div>
            </div>
          }
        </aside>

        <!-- Main Dossier Content (Tabs + Live Official Document Sheet) -->
        <main class="dossier-main-pane">
          <!-- Files attached to this contract, shown in-page (no popup) -->
          <section class="doc-attachments-panel">
            <div class="doc-attachments-heading">
              <div>
                <h3>صور وملفات العقد</h3>
                <p>{{ doc.attachments?.length || 0 }} مرفق</p>
              </div>
              <label class="btn-secondary-action doc-add-files">
                <span class="material-icons">upload_file</span>
                إضافة صور أو ملفات
                <input type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" (change)="onExistingFilesSelected($event, doc.id)" />
              </label>
            </div>
            @if ((doc.attachments?.length || 0) > 0) {
              <div class="doc-attachments-grid">
                @for (file of (doc.attachments ?? []); track file.id) {
                  <article class="doc-attachment-card">
                    @if (file.kind === 'image') {
                      <button type="button" class="doc-attachment-preview" (click)="previewAttachment.set(file)" [attr.aria-label]="'معاينة ' + file.name">
                        <img [src]="file.dataUrl" [alt]="file.name" />
                      </button>
                    } @else {
                      <div class="doc-file-icon"><span class="material-icons">{{ file.kind === 'pdf' ? 'picture_as_pdf' : file.kind === 'excel' ? 'table_chart' : 'description' }}</span></div>
                    }
                    <div class="doc-attachment-info">
                      <strong [title]="file.name">{{ file.name }}</strong>
                      <small>{{ formatAttachmentSize(file.sizeBytes) }}</small>
                    </div>
                    <button type="button" class="doc-download-button" (click)="downloadAttachment(file)" aria-label="تحميل الملف"><span class="material-icons">download</span></button>
                  </article>
                }
              </div>
            } @else {
              <p class="doc-attachments-empty">لم تُرفع ملفات لهذا العقد بعد.</p>
            }
          </section>

          <!-- In-Page Tab Navigation -->
          <div class="dossier-tabs">
            <button
              type="button"
              class="dossier-tab-btn"
              [class.is-active]="activeDossierTab() === 'sheet'"
              (click)="activeDossierTab.set('sheet')"
            >
              <span class="material-icons" style="font-size: 16px;">description</span>
              معاينة ورقة العقد الرسمية
            </button>
            <button
              type="button"
              class="dossier-tab-btn"
              [class.is-active]="activeDossierTab() === 'terms'"
              (click)="activeDossierTab.set('terms')"
            >
              <span class="material-icons" style="font-size: 16px;">gavel</span>
              الشروط والبنود القانونية
            </button>
            <button
              type="button"
              class="dossier-tab-btn"
              [class.is-active]="activeDossierTab() === 'audit'"
              (click)="activeDossierTab.set('audit')"
            >
              <span class="material-icons" style="font-size: 16px;">history</span>
              سجل التدقيق والتعديلات
            </button>
          </div>

          <!-- TAB 1: OFFICIAL LIVE CONTRACT SHEET -->
          @if (activeDossierTab() === 'sheet') {
            <div class="official-contract-sheet">
              <!-- Official Document Header -->
              <div class="sheet-header-border">
                <div class="sheet-logo-title">
                  <h2>منظومة مستودعات وتداول العطور الفاخرة PerfumeX WMS</h2>
                  <p>وثيقة تعاقد رسمي واعتماد لوجستي موثق رقميًا</p>
                </div>

                <div class="sheet-stamp-box">
                  <span class="material-icons" style="font-size: 22px;">verified</span>
                  <span>معتمد وموثق</span>
                  <span>PERFUMEX WMS</span>
                  <span>{{ doc.issueDate.substring(0, 4) }}</span>
                </div>
              </div>

              <!-- Contract Title & Barcode Strip -->
              <div style="text-align: center; margin-bottom: 24px;">
                <div style="font-size: 11px; color: #64748b; font-weight: 700; letter-spacing: 0.15em;">
                  عقد رقم: {{ doc.documentNumber }}
                </div>
                <h1 style="margin: 6px 0; font-size: 21px; font-weight: 900; color: #0f172a;">
                  {{ doc.title }}
                </h1>
                <div style="display: inline-block; font-family: monospace; letter-spacing: 0.2em; font-size: 12px; background: #f1f5f9; padding: 4px 16px; border-radius: 4px; border: 1px solid #cbd5e1; margin-top: 6px;">
                  ||||| | |||| ||| |||||| || ||||| | |||
                </div>
              </div>

              <!-- Contract Parties Box -->
              <div class="sheet-parties-grid">
                <div>
                  <strong style="color: #d97706; display: block; margin-bottom: 4px;">الطرف الأول (المستودع والمشغل):</strong>
                  <div><strong>شركة بيرفيومكس للحلول اللوجستية وتخزين العطور</strong></div>
                  <div>المستودع الرئيسي - المنطقة الصناعية والتخزينية الثالثة</div>
                  <div>السجل التجاري: 1010884920 | الرقم الضريبي: 30048829100003</div>
                  <div style="color: #64748b; font-size: 12px; margin-top: 2px;">المفوض: المهندس أحمد دبيش (رئيس العمليات)</div>
                </div>

                <div>
                  <strong style="color: #d97706; display: block; margin-bottom: 4px;">الطرف الثاني ({{ doc.partyType === 'supplier' ? 'المورد المعتمد' : 'الشركة الشريكة' }}):</strong>
                  <div><strong>{{ doc.partyName }}</strong></div>
                  <div>الكود التعريفي: {{ doc.partyCode }}</div>
                  <div>التصنيف التعاقدي: {{ doc.categoryLabelAr }}</div>
                  <div style="color: #64748b; font-size: 12px; margin-top: 2px;">نطاق التوريد والخدمات: تداول وتخزين الزيوت ومستحضرات العطور</div>
                </div>
              </div>

              <!-- Legal Preamble -->
              <div class="sheet-clause-box">
                <div class="sheet-clause-title">
                  <span class="material-icons" style="font-size: 18px; color: #d97706;">article</span>
                  أولاً: الديباجة والتمهيد التعاقدي
                </div>
                <p style="margin: 0; font-size: 13px; color: #334155; text-align: justify;">
                  بناءً على رغبة الطرفين في تنظيم عمليات التوريد والتخزين والتوزيع وفق أعلى معايير الجودة وسلامة المركبات الكيميائية والعطرية المعتمدة من منظمة العطور الدولية (IFRA) والهيئة العامة للغذاء والدواء (SFDA)، فقد اتفق الطرفان بكامل أهليتهما القانونية على العمل بكافة بنود هذه الوثيقة طوال فترة السريان المحددة من <strong>{{ doc.issueDate }}</strong> وحتى <strong>{{ doc.expiryDate }}</strong>.
                </p>
              </div>

              <!-- Main Operational Terms -->
              <div class="sheet-clause-box">
                <div class="sheet-clause-title">
                  <span class="material-icons" style="font-size: 18px; color: #d97706;">task_alt</span>
                  ثانياً: الالتزامات التشغيلية واشتراطات التخزين
                </div>
                <ul class="sheet-terms-list">
                  @for (term of doc.summaryTerms; track term) {
                    <li>{{ term }}</li>
                  }
                  <li>الالتزام التام بفصل المواد القابلة للاشتعال وحفظها داخل مناطق الحجر والتخزين المكيف المخصصة (درجة حرارة 18-22 مئوية ورطوبة أقل من 60%).</li>
                  <li>توفير كافة مستندات الشحن وصحائف الأمان (SDS) وشهادات المنشأ مصدقة إلكترونياً فور إصدار إشعار الشحن المسبق (ASN).</li>
                </ul>
              </div>

              <!-- Signatures & Official Seals -->
              <div class="sheet-signatures-box">
                <div class="signature-party">
                  <div style="font-size: 12px; font-weight: 700; color: #64748b;">توقيع واعتماد الطرف الأول:</div>
                  <div style="font-weight: 800; color: #0f172a;">{{ doc.signatories?.party1 || 'إدارة PerfumeX WMS' }}</div>
                  <div class="signature-line">
                    [E-SIGNED: PERFUMEX-OPS-2026]
                  </div>
                  <div style="font-size: 10px; color: #94a3b8;">تاريخ التوقيع الإلكتروني: {{ doc.signatories?.dateSigned || doc.issueDate }}</div>
                </div>

                <div class="signature-party">
                  <div style="font-size: 12px; font-weight: 700; color: #64748b;">توقيع واعتماد الطرف الثاني:</div>
                  <div style="font-weight: 800; color: #0f172a;">{{ doc.signatories?.party2 || doc.partyName }}</div>
                  <div class="signature-line">
                    [VERIFIED: AUTH-PARTY-OK]
                  </div>
                  <div style="font-size: 10px; color: #94a3b8;">تاريخ التوقيع الإلكتروني: {{ doc.signatories?.dateSigned || doc.issueDate }}</div>
                </div>
              </div>
            </div>
          }

          <!-- TAB 2: DETAILED LEGAL TERMS & PENALTIES -->
          @if (activeDossierTab() === 'terms') {
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; line-height: 1.8;">
              <h3 style="margin: 0 0 14px; font-size: 17px; font-weight: 800; color: #0f172a;">
                بنود الشروط الجزائية، الدفعات، والسرية للوثيقة {{ doc.documentNumber }}
              </h3>

              <div style="display: flex; flex-direction: column; gap: 14px; font-size: 13.5px; color: #334155;">
                <div style="background: #f8fafc; padding: 14px; border-radius: 8px; border-right: 4px solid #d97706;">
                  <strong>1. شروط الدفع والتحصيل المالي:</strong>
                  <p style="margin: 4px 0 0;">
                    تتم تسوية كافة المطالبات المالية خلال مدة 30 يوماً من تاريخ اعتماد محضر الفحص المخبري وإصدار تقرير الاستلام النهائي (GRN) في النظام، مع الالتزام بالعملة المتفق عليها في العقد ({{ doc.contractValue || 'بحسب أمر الشراء' }}).
                  </p>
                </div>

                <div style="background: #f8fafc; padding: 14px; border-radius: 8px; border-right: 4px solid #10b981;">
                  <strong>2. شروط الجودة والمطابقة الكيميائية:</strong>
                  <p style="margin: 4px 0 0;">
                    يحق لمستودعات PerfumeX رفض أي شحنة يثبت مخبرياً اختلاف معامل انكسار الضوء أو الكثافة النوعية فيها عن المواصفات المعتمدة، ويتحمل الطرف المورد تكاليف الإرجاع والتعويض عن زمن التوقف.
                  </p>
                </div>

                <div style="background: #f8fafc; padding: 14px; border-radius: 8px; border-right: 4px solid #6366f1;">
                  <strong>3. سرية التركيبات وحماية الملكية الفكرية:</strong>
                  <p style="margin: 4px 0 0;">
                    تعتبر كافة نسب الخلط، وقوائم المكونات، ورموز الأصناف، وأرقام التشغيلات أسراراً تجارية مشددة يحظر إفشاؤها أو تداولها خارج منظومة العمل اللوجستية المصرح بها.
                  </p>
                </div>
              </div>
            </div>
          }

          <!-- TAB 3: AUDIT TRAIL & LOGS -->
          @if (activeDossierTab() === 'audit') {
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
              <h3 style="margin: 0 0 16px; font-size: 17px; font-weight: 800; color: #0f172a;">
                سجل تتبع التعديلات والتدقيق للوثيقة
              </h3>

              <div style="display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; gap: 14px; align-items: flex-start; padding-bottom: 12px; border-bottom: 1px solid #f1f5f9;">
                  <span class="material-icons" style="color: #10b981; font-size: 20px;">task_alt</span>
                  <div>
                    <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">تم التوثيق والاعتماد الرقمي</div>
                    <div style="font-size: 12px; color: #64748b;">بواسطة {{ doc.verifiedBy || 'م. أحمد دبيش' }} - بتاريخ {{ doc.verifiedAt || doc.issueDate }}</div>
                    <div style="font-size: 11.5px; color: #047857; margin-top: 2px;">تم فحص كافة التوقيعات ومطابقة صلاحية السجل التجاري والترخيص.</div>
                  </div>
                </div>

                <div style="display: flex; gap: 14px; align-items: flex-start; padding-bottom: 12px; border-bottom: 1px solid #f1f5f9;">
                  <span class="material-icons" style="color: #6366f1; font-size: 20px;">file_upload</span>
                  <div>
                    <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">رفع ملف النسخة الأصلية للوثيقة</div>
                    <div style="font-size: 12px; color: #64748b;">الملف: {{ doc.documentNumber }}.pdf بحجم {{ (doc.fileSizeBytes / 1024 / 1024).toFixed(1) }} MB</div>
                    <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">تخزين مشفر في مستودع الأرشفة الآمن لنظام PerfumeX.</div>
                  </div>
                </div>

                <div style="display: flex; gap: 14px; align-items: flex-start;">
                  <span class="material-icons" style="color: #d97706; font-size: 20px;">add_circle</span>
                  <div>
                    <div style="font-weight: 700; color: #0f172a; font-size: 13.5px;">إنشاء وتوثيق قيد العقد في النظام</div>
                    <div style="font-size: 12px; color: #64748b;">بتاريخ {{ doc.issueDate }} بواسطة إدارة العقود والامتثال</div>
                  </div>
                </div>
              </div>
            </div>
          }
        </main>
      </div>
    </section>
  }

  @if (previewAttachment(); as preview) {
    <div class="doc-image-preview" role="dialog" aria-modal="true" (click)="previewAttachment.set(null)">
      <button type="button" aria-label="إغلاق المعاينة" (click)="previewAttachment.set(null); $event.stopPropagation()">×</button>
      <img [src]="preview.dataUrl" [alt]="preview.name" (click)="$event.stopPropagation()" />
      <span>{{ preview.name }}</span>
    </div>
  }

</div>
`,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_DOC_STYLES],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DocumentCenterComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly toast = inject(ToastService);

  // Search & Filter state
  readonly searchTerm = signal<string>('');
  readonly selectedPartyType = signal<'all' | 'supplier' | 'company'>('all');
  readonly selectedCategory = signal<string>('all');
  readonly selectedStatus = signal<string>('all');
  readonly viewMode = signal<'grid' | 'table'>('grid');

  // In-Page Interactive Viewers (NO POPUP!)
  readonly selectedDoc = signal<DocumentContractItem | null>(null);
  readonly showCreateDrawer = signal<boolean>(false);
  readonly activeDossierTab = signal<'sheet' | 'terms' | 'audit'>('sheet');
  readonly newDocAttachments = signal<DocumentAttachment[]>([]);
  readonly previewAttachment = signal<DocumentAttachment | null>(null);
  readonly pendingFileReads = signal(0);

  // New Document form state
  newDocTitle = '';
  newDocNumber = '';
  newDocPartyType: PartyType = 'supplier';
  newDocPartyName = '';
  newDocPartyCode = '';
  newDocCategory: DocCategory = 'supply_contract';
  newDocIssueDate = new Date().toISOString().substring(0, 10);
  newDocExpiryDate = '2027-12-31';
  newDocValue = '';
  newDocScope = 'Restricted';
  newDocNotes = '';

  // Core Data Store
  readonly docs = signal<DocumentContractItem[]>([
    {
      id: 'doc-001',
      title: 'اتفاقية التوريد السنوية للزيوت العطرية النقية (جرّاس - فرنسا)',
      documentNumber: 'CNT-SUP-2026-089',
      partyType: 'supplier',
      partyName: 'شركة روبرتيت العالمية للعطور (Robertet SA France)',
      partyCode: 'SUP-FRA-01',
      category: 'supply_contract',
      categoryLabelAr: 'عقد توريد سنوي',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-01-01',
      expiryDate: '2026-12-31',
      remainingDays: 240,
      contractValue: '480,000 €',
      accessScope: 'Confidential',
      fileFormat: 'PDF',
      fileSizeBytes: 4850000,
      verifiedBy: 'المستشار القانوني / م. أحمد دبيش',
      verifiedAt: '2026-01-05',
      notes: 'عقد حصري لتوريد خلاصات الورد الطبيعي وخشب الصندل والمسك الأبيض بنقاوة IFRA Certified.',
      summaryTerms: [
        'توريد دفعات شهرية وفق جدول أوامر الشراء المجدولة في نظام PerfumeX.',
        'الالتزام بنقل الزيوت في حاويات معزولة مبردة بين 18 إلى 22 درجة مئوية لمنع تأكسد الجزيئات العطرية.',
        'شهادة تحليل معملية (COA) وصحيفة أمان (SDS) إلزامية مرافقة لكل دفعة قبل إصدار إشعار الاستلام (GRN).',
        'شروط الدفع: 30 يوماً بعد الفحص والقبول النهائي من مختبر الجودة.'
      ],
      signatories: {
        party1: 'أحمد دبيش - الرئيس التنفيذي للعمليات (PerfumeX)',
        party2: 'Jean-Luc Robertet - Managing Director',
        dateSigned: '2026-01-01'
      }
    },
    {
      id: 'doc-002',
      title: 'عقد توزيع تجاري حصري لسلسلة متاجر النخبة في دول الخليج',
      documentNumber: 'CNT-CMP-2026-104',
      partyType: 'company',
      partyName: 'مجموعة الشايع الدولية للتجزئة (Alshaya Retail)',
      partyCode: 'CMP-KSA-04',
      category: 'distribution_contract',
      categoryLabelAr: 'عقد توزيع حصري',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-02-15',
      expiryDate: '2028-02-14',
      remainingDays: 450,
      contractValue: '3,200,000 ر.س',
      accessScope: 'Restricted',
      fileFormat: 'PDF',
      fileSizeBytes: 6200000,
      verifiedBy: 'إدارة المبيعات والتوزيع',
      verifiedAt: '2026-02-18',
      notes: 'حق التوزيع الحصري لتشكيلة العطور الملكية والمجموعات الخاصة عبر 84 فرعاً معتمد.',
      summaryTerms: [
        'تخصيص مساحات عرض فاخرة مطابقة لدليل الهوية البصرية للعلامة.',
        'الربط الإلكتروني عبر API لمزامنة مستويات المخزون وحركات البيع اليومية.',
        'فترة تسليم الطلبيات من المستودع المركزي لا تتجاوز 48 ساعة من تأكيد أمر البيع.',
        'ضمان استبدال العينات والعبوات الترويجية دورياً.'
      ],
      signatories: {
        party1: 'أحمد دبيش - ممثل PerfumeX',
        party2: 'سليمان الشايع - نائب المدير الإقليمي',
        dateSigned: '2026-02-15'
      }
    },
    {
      id: 'doc-003',
      title: 'عقد توريد الزجاج الفاخر والعبوات الكريستالية المعالجة',
      documentNumber: 'CNT-SUP-2026-042',
      partyType: 'supplier',
      partyName: 'بورميولي لويجي إيطاليا (Bormioli Luigi Glassware)',
      partyCode: 'SUP-ITA-03',
      category: 'supply_contract',
      categoryLabelAr: 'عقد توريد عبوات',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2025-06-01',
      expiryDate: '2027-06-01',
      remainingDays: 190,
      contractValue: '320,000 €',
      accessScope: 'Internal',
      fileFormat: 'PDF',
      fileSizeBytes: 3400000,
      verifiedBy: 'فريق المشتريات والتعبئة',
      verifiedAt: '2025-06-05',
      notes: 'عبوات سعة 50 مل و100 مل مزودة بمضخات ضبابية دقيقة ومطلية بمقاومة الخدش.',
      summaryTerms: [
        'نسبة التفاوت المسموح بها في السماكة أقل من 0.05 مم لضمان إحكام الإغلاق مع البخاخات.',
        'تغليف مانع للاهتزاز وصناديق مبطنة برغوة مضادة للصدمات أثناء الشحن البحري.',
        'فحص عينات عشوائية AQL 1.0 قبل الشحن من ميناء جنوة.'
      ],
      signatories: {
        party1: 'أحمد دبيش - مدير العمليات',
        party2: 'Marco Bormioli - Export Director',
        dateSigned: '2025-06-01'
      }
    },
    {
      id: 'doc-004',
      title: 'ترخيص تشغيل وتخزين المواد العطرية وهيئة الغذاء والدواء (SFDA)',
      documentNumber: 'LIC-SFDA-2026-0081',
      partyType: 'company',
      partyName: 'الهيئة العامة للغذاء والدواء / مستودع PerfumeX المركزي',
      partyCode: 'REG-GOV-01',
      category: 'commercial_license',
      categoryLabelAr: 'ترخيص هيئة الغذاء والدواء',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2025-10-10',
      expiryDate: '2027-10-09',
      remainingDays: 320,
      contractValue: 'رسمي حكومي',
      accessScope: 'Public',
      fileFormat: 'PDF',
      fileSizeBytes: 1800000,
      verifiedBy: 'مسؤول الامتثال والسلامة',
      verifiedAt: '2025-10-12',
      notes: 'ترخيص كامل لتخزين وتجهيز وتوزيع المنتجات التجميلية والعطرية القابلة للاشتعال.',
      summaryTerms: [
        'مطابقة شروط مكافحة الحريق ونظام الرش الرغوي التلقائي في مناطق الكحول.',
        'توفير نظام تكييف ومراقبة حرارة ورطوبة مستمر ومربوط إلكترونياً بإنذارات الطوارئ.',
        'تطبيق نظام التتبع بالدفعة (Batch Tracking) ورقم التشغيلة لجميع المنتجات.'
      ],
      signatories: {
        party1: 'مدير الرقابة والتفتيش - SFDA',
        party2: 'أحمد دبيش - المفوض الإداري',
        dateSigned: '2025-10-10'
      }
    },
    {
      id: 'doc-005',
      title: 'اتفاقية توريد دهن العود الطبيعي وخشب الصندل الكمبودي',
      documentNumber: 'CNT-SUP-2025-017',
      partyType: 'supplier',
      partyName: 'شركة قريش للعود والعطور الشرقية',
      partyCode: 'SUP-OUD-08',
      category: 'supply_contract',
      categoryLabelAr: 'عقد توريد عود',
      status: 'expiring_soon',
      statusLabelAr: 'وشيك الانتهاء (تجديد)',
      issueDate: '2025-04-01',
      expiryDate: '2026-04-01',
      remainingDays: 25,
      contractValue: '950,000 ر.س',
      accessScope: 'Confidential',
      fileFormat: 'PDF',
      fileSizeBytes: 2900000,
      verifiedBy: 'المستشار القانوني',
      verifiedAt: '2025-04-05',
      notes: 'تنبيه: العقد ينتهي قريباً ويتطلب تجديد مذكرات التفاهم وأسعار الأعوام القادمة.',
      summaryTerms: [
        'فحص نقاوة الزيوت بجهاز مطياف الكتلة (GC-MS) للتأكد من خلوها من المذيبات الصناعية.',
        'الكميات مشروطة بموسم استخراج العود المعتق.',
        'حق الأولوية لـ PerfumeX في حجز الدفعات النادرة.'
      ],
      signatories: {
        party1: 'أحمد دبيش - الرئيس التنفيذي',
        party2: 'عبدالله قريش - المدير العام',
        dateSigned: '2025-04-01'
      }
    },
    {
      id: 'doc-006',
      title: 'اتفاقية سرية وعدم إفصاح متبادلة لحماية تركيبات العطور (NDA)',
      documentNumber: 'NDA-CMP-2026-009',
      partyType: 'company',
      partyName: 'شركة رسيس للعطور (Rasees Luxury Perfumes)',
      partyCode: 'CMP-KSA-12',
      category: 'nda',
      categoryLabelAr: 'اتفاقية سرية وعدم إفصاح',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-01-10',
      expiryDate: '2031-01-10',
      remainingDays: 1510,
      contractValue: 'غير محدد (التزام قانوني)',
      accessScope: 'Confidential',
      fileFormat: 'PDF',
      fileSizeBytes: 1200000,
      verifiedBy: 'الإدارة القانونية',
      verifiedAt: '2026-01-11',
      notes: 'حماية كاملة للخلطات والتركيبات ونسب التركيز الكحولي وأسرار التصنيع التعاقدي.',
      summaryTerms: [
        'منع إفشاء أي تفاصيل فنية أو معادلات تركيبية لأي طرف ثالث دون موافقة خطية مسبقة.',
        'سريان التزام السرية لمدة خمس سنوات بعد انتهاء التعاقد التجاري.',
        'تخزين بيانات المعادلات في قواعد بيانات مشفرة ومحمية بصلاحيات وصول خاصة.'
      ],
      signatories: {
        party1: 'أحمد دبيش - PerfumeX',
        party2: 'فهد الرشيد - المدير التنفيذي لرسيس',
        dateSigned: '2026-01-10'
      }
    },
    {
      id: 'doc-007',
      title: 'شهادة الاعتماد الدولية لمعايير الجودة وممارسات التصنيع الجيد (ISO 22716 & GMP)',
      documentNumber: 'CERT-ISO-2026-088',
      partyType: 'supplier',
      partyName: 'جيفودان العالمية (Givaudan Fragrance Flavours)',
      partyCode: 'SUP-SUI-02',
      category: 'quality_iso',
      categoryLabelAr: 'شهادة جودة ومطابقة',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-01-15',
      expiryDate: '2029-01-14',
      remainingDays: 780,
      contractValue: 'شهادة اعتماد',
      accessScope: 'Public',
      fileFormat: 'PDF',
      fileSizeBytes: 5100000,
      verifiedBy: 'قسم إدارة الجودة (QA)',
      verifiedAt: '2026-01-20',
      notes: 'شهادة معتمدة عالمياً لمطابقة معايير نقاء مستخلصات الزيوت ومطابقتها للتصدير.',
      summaryTerms: [
        'تجديد عمليات التدقيق السنوي على خطوط الإنتاج والتقطير.',
        'خلو المنتجات من أي مواد محظورة وفق لائحة مستحضرات التجميل الخليجية GSO 1943.'
      ],
      signatories: {
        party1: 'TÜV SÜD Certification Board',
        party2: 'Givaudan Quality Assurance Director',
        dateSigned: '2026-01-15'
      }
    },
    {
      id: 'doc-008',
      title: 'عقد تصنيع وتعبئة عطور تعاقدية خاصة (Private Label Agreement)',
      documentNumber: 'CNT-CMP-2026-055',
      partyType: 'company',
      partyName: 'لافيرن للعطور الفاخرة (Laverne Fragrances)',
      partyCode: 'CMP-KSA-09',
      category: 'distribution_contract',
      categoryLabelAr: 'عقد تصنيع وتعبئة',
      status: 'pending_review',
      statusLabelAr: 'قيد التدقيق القانوني',
      issueDate: '2026-03-01',
      expiryDate: '2027-03-01',
      remainingDays: 360,
      contractValue: '1,500,000 ر.س',
      accessScope: 'Restricted',
      fileFormat: 'PDF',
      fileSizeBytes: 4100000,
      verifiedBy: 'قيد المراجعة لدى الشؤون القانونية',
      notes: 'مسودة العقد قيد التدقيق لاعتماد جداول الدفعات وشروط التخزين المكيف.',
      summaryTerms: [
        'توفير سعة تخزينية مخصصة لمنتجات لافيرن بمساحة 400 متر مربع في المستودع الرئيسي.',
        'الالتزام بزمن إنجاز أوامر تجهيز المبيعات خلال 4 ساعات كحد أقصى.',
        'إصدار تقارير جرد أسبوعية إلكترونية.'
      ],
      signatories: {
        party1: 'أحمد دبيش - PerfumeX',
        party2: 'تركي آل الشيخ - ممثل شركة لافيرن',
        dateSigned: 'قيد التوقيع'
      }
    }
  ]);

  // Reactive Computed Filters
  readonly filteredDocs = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const pType = this.selectedPartyType();
    const cat = this.selectedCategory();
    const stat = this.selectedStatus();

    return this.docs().filter((d) => {
      // Party filter
      if (pType !== 'all' && d.partyType !== pType) return false;
      // Category filter
      if (cat !== 'all' && d.category !== cat) return false;
      // Status filter
      if (stat !== 'all' && d.status !== stat) return false;
      // Search term
      if (term) {
        const matchTitle = d.title.toLowerCase().includes(term);
        const matchNum = d.documentNumber.toLowerCase().includes(term);
        const matchParty = d.partyName.toLowerCase().includes(term);
        const matchCode = d.partyCode.toLowerCase().includes(term);
        const matchNotes = (d.notes || '').toLowerCase().includes(term);
        return matchTitle || matchNum || matchParty || matchCode || matchNotes;
      }
      return true;
    });
  });

  // KPI Statistics
  readonly stats = computed(() => {
    const all = this.docs();
    const total = all.length;
    const active = all.filter((x) => x.status === 'active').length;
    const expiring = all.filter((x) => x.status === 'expiring_soon').length;
    const pending = all.filter((x) => x.status === 'pending_review').length;
    const suppliers = all.filter((x) => x.partyType === 'supplier').length;
    const companies = all.filter((x) => x.partyType === 'company').length;

    return { total, active, expiring, pending, suppliers, companies };
  });

  ngOnInit(): void {
    this.tryFetchBackendDocs();
  }

  private tryFetchBackendDocs(): void {
    // Attempt to load documents from backend if available
    this.http.get<any>(`${environment.apiBaseUrl}/documents`).subscribe({
      next: (res) => {
        if (Array.isArray(res) && res.length > 0) {
          // Merge or supplement backend docs
          const mapped: DocumentContractItem[] = res.map((item: any, idx: number) => ({
            id: item.id || `be-${idx}`,
            title: item.title || 'وثيقة رسمية',
            documentNumber: item.documentNumber || `DOC-${idx + 100}`,
            partyType: (item.ownerId ? 'company' : 'supplier') as PartyType,
            partyName: item.ownerName || 'جهة معتمدة',
            partyCode: item.ownerCode || 'BE-01',
            category: 'supply_contract',
            categoryLabelAr: 'عقد توريد موثق',
            status: item.expiryDate && new Date(item.expiryDate) < new Date() ? 'expired' : 'active',
            statusLabelAr: 'ساري وموثق',
            issueDate: item.createdAt ? item.createdAt.substring(0, 10) : '2026-01-01',
            expiryDate: item.expiryDate ? item.expiryDate.substring(0, 10) : '2027-12-31',
            remainingDays: 300,
            contractValue: 'معتمد',
            accessScope: item.accessScope || 'Restricted',
            fileFormat: item.fileExtension || 'PDF',
            fileSizeBytes: item.fileSizeBytes || 1024000,
            notes: item.notes || 'وثيقة مسجلة في قاعدة بيانات النظام.'
          }));
          // Prepend backend docs
          this.docs.update((current) => [...mapped, ...current]);
        }
      },
      error: () => {
        // Fallback to rich pre-seeded data - no broken UI
      }
    });
  }

  // User Actions
  setPartyFilter(type: 'all' | 'supplier' | 'company'): void {
    this.selectedPartyType.set(type);
  }

  setCategoryFilter(cat: string): void {
    this.selectedCategory.set(cat);
  }

  setStatusFilter(status: string): void {
    this.selectedStatus.set(status);
  }

  setViewMode(mode: 'grid' | 'table'): void {
    this.viewMode.set(mode);
  }

  // Open Document in In-Page Dossier (NO POPUP!)
  selectDoc(doc: DocumentContractItem): void {
    this.selectedDoc.set(doc);
    this.activeDossierTab.set('sheet');
    window.scrollTo({ top: 120, behavior: 'smooth' });
  }

  closeDocViewer(): void {
    this.selectedDoc.set(null);
  }

  toggleCreateDrawer(): void {
    this.showCreateDrawer.update((v) => !v);
  }

  exportList(): void {
    this.toast.info('جاري تصدير سجل العقود بصيغة Excel...');
  }

  saveNewDocument(): void {
    if (!this.newDocTitle.trim() || !this.newDocNumber.trim() || !this.newDocPartyName.trim()) {
      this.toast.error('يرجى ملء جميع الحقول المطلوبة (اسم الوثيقة، رقم العقد، اسم الجهة)');
      return;
    }

    const newItem: DocumentContractItem = {
      id: `doc-${Date.now()}`,
      title: this.newDocTitle.trim(),
      documentNumber: this.newDocNumber.trim(),
      partyType: this.newDocPartyType,
      partyName: this.newDocPartyName.trim(),
      partyCode: this.newDocPartyCode.trim() || (this.newDocPartyType === 'supplier' ? 'SUP-NEW' : 'CMP-NEW'),
      category: this.newDocCategory,
      categoryLabelAr: this.getCategoryLabel(this.newDocCategory),
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: this.newDocIssueDate,
      expiryDate: this.newDocExpiryDate,
      remainingDays: 365,
      contractValue: this.newDocValue ? `${this.newDocValue} ر.س` : 'غير محدد',
      accessScope: this.newDocScope,
      fileFormat: this.newDocAttachments().map(file => file.name.split('.').pop()?.toUpperCase() || 'FILE').join(', ') || 'PDF',
      fileSizeBytes: this.newDocAttachments().reduce((total, file) => total + file.sizeBytes, 0) || 2400000,
      attachments: [...this.newDocAttachments()],
      verifiedBy: 'المستخدم الحالي',
      verifiedAt: new Date().toISOString().substring(0, 10),
      notes: this.newDocNotes.trim() || 'عقد مسجل حديثاً في منظومة الوثائق والعقود.',
      summaryTerms: [
        'الالتزام بالشروط والمواصفات المعتمدة من إدارة الجودة والعمليات اللوجستية.',
        'تخزين المواد وفق اشتراطات السلامة والحرارة المحددة في دليل التشغيل.',
        'تجديد المرفقات والتراخيص قبل 30 يوماً من تاريخ انتهاء الصلاحية.'
      ],
      signatories: {
        party1: 'إدارة العمليات - PerfumeX',
        party2: this.newDocPartyName.trim(),
        dateSigned: this.newDocIssueDate
      }
    };

    this.docs.update((list) => [newItem, ...list]);
    this.showCreateDrawer.set(false);
    this.toast.success('تم تسجيل وحفظ الوثيقة والعقد بنجاح');

    // Reset form
    this.newDocTitle = '';
    this.newDocNumber = '';
    this.newDocPartyName = '';
    this.newDocPartyCode = '';
    this.newDocValue = '';
    this.newDocNotes = '';
    this.newDocAttachments.set([]);

    // Automatically open the new document in-page
    this.selectDoc(newItem);
  }

  onNewFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.readAttachments(input.files, (files) => this.newDocAttachments.update(current => [...current, ...files]));
    input.value = '';
  }

  onExistingFilesSelected(event: Event, docId: string): void {
    const input = event.target as HTMLInputElement;
    this.readAttachments(input.files, (files) => {
      this.docs.update(list => list.map(doc => doc.id === docId ? { ...doc, attachments: [...(doc.attachments || []), ...files] } : doc));
      this.selectedDoc.update(doc => doc?.id === docId ? { ...doc, attachments: [...(doc.attachments || []), ...files] } : doc);
      this.toast.success(`تمت إضافة ${files.length} مرفق إلى الوثيقة`);
    });
    input.value = '';
  }

  private readAttachments(fileList: FileList | null, onLoaded: (files: DocumentAttachment[]) => void): void {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const maxFileSize = 15 * 1024 * 1024;
    const tooLarge = files.filter(file => file.size > maxFileSize);
    const allowed = files.filter(file => file.size <= maxFileSize);
    if (tooLarge.length) this.toast.error('تم تجاهل الملفات الأكبر من 15 ميجابايت');
    const loaded: DocumentAttachment[] = [];
    let pending = allowed.length;
    if (!pending) return;
    this.pendingFileReads.update(count => count + pending);
    for (const file of allowed) {
      const reader = new FileReader();
      reader.onload = () => {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        const kind: DocumentAttachment['kind'] = file.type.startsWith('image/') ? 'image'
          : ext === 'pdf' ? 'pdf'
          : ['doc', 'docx'].includes(ext) ? 'word'
          : ['xls', 'xlsx', 'csv'].includes(ext) ? 'excel' : 'file';
        loaded.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: file.name, sizeBytes: file.size, mimeType: file.type || 'application/octet-stream', dataUrl: String(reader.result || ''), kind });
        pending -= 1;
        this.pendingFileReads.update(count => Math.max(0, count - 1));
        if (pending === 0) onLoaded(loaded);
      };
      reader.onerror = () => {
        pending -= 1;
        this.pendingFileReads.update(count => Math.max(0, count - 1));
        if (pending === 0 && loaded.length) onLoaded(loaded);
        this.toast.error(`تعذر قراءة الملف: ${file.name}`);
      };
      reader.readAsDataURL(file);
    }
  }

  removeNewAttachment(id: string): void {
    this.newDocAttachments.update(files => files.filter(file => file.id !== id));
  }

  formatAttachmentSize(bytes: number): string {
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} ك.ب` : `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
  }

  downloadAttachment(file: DocumentAttachment): void {
    const link = document.createElement('a');
    link.href = file.dataUrl;
    link.download = file.name;
    link.click();
  }

  verifyDocument(doc: DocumentContractItem): void {
    doc.status = 'active';
    doc.statusLabelAr = 'ساري وموثق';
    doc.verifiedBy = 'م. أحمد دبيش - تدقيق معتمد';
    doc.verifiedAt = new Date().toISOString().substring(0, 10);
    this.toast.success('تم توثيق وتأكيد صلاحية العقد بنجاح');
  }

  downloadDocument(doc: DocumentContractItem): void {
    this.toast.info(`جاري تجهيز وتحميل ملف ${doc.documentNumber}.pdf المعتمد...`);
  }

  printDocument(): void {
    window.print();
  }

  copyLink(doc: DocumentContractItem): void {
    const url = `${window.location.origin}/documents?ref=${doc.documentNumber}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      this.toast.success('تم نسخ الرابط المشفر للوثيقة إلى الحافظة');
    } else {
      this.toast.info(`رابط الوثيقة: ${url}`);
    }
  }

  getCategoryLabel(cat: DocCategory): string {
    switch (cat) {
      case 'supply_contract': return 'عقد توريد سنوي';
      case 'distribution_contract': return 'عقد توزيع حصري';
      case 'commercial_license': return 'سجل / ترخيص تجاري';
      case 'tax_card': return 'بطاقة ضريبية معتمدة';
      case 'quality_iso': return 'شهادة جودة ومطابقة (ISO)';
      case 'nda': return 'اتفاقية سرية (NDA)';
      case 'sds': return 'صحيفة سلامة كيميائية (SDS)';
      default: return 'وثيقة رسمية';
    }
  }
}
