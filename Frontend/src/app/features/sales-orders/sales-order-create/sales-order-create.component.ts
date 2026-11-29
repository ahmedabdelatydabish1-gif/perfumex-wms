import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { CreateSalesOrderRequest, SalesOrderDto, SalesOrderService } from '../services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { environment } from '../../../../environments/environment';
import { MasterDataApi } from '../../master-data/master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { AiSlotComponent } from '../../ai';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { OPS_STYLES } from '../../../shared/ui/ops-styles';

interface ItemLineRow {
  itemId: string;
  itemSku: string;
  itemName: string;
  quantity: number;
  uomId: string;
  uomCode: string;
  specificBatchNumber?: string;
  minRemainingShelfLifeDays?: number;
  notes?: string;
}

export interface DocumentAttachment {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  dataUrl: string;
  kind: 'image' | 'pdf' | 'word' | 'excel' | 'file';
}

export type CustomerDocCategory =
  | 'sales_contract'
  | 'customer_po'
  | 'distribution_agreement'
  | 'credit_facility'
  | 'commercial_license'
  | 'nda'
  | 'other';

export interface CustomerDocumentItem {
  id: string;
  title: string;
  documentNumber: string;
  customerId?: string;
  customerCode?: string;
  customerName?: string;
  category: CustomerDocCategory;
  categoryLabelAr: string;
  status: 'active' | 'expiring_soon' | 'pending_review' | 'expired';
  statusLabelAr: string;
  issueDate: string;
  expiryDate: string;
  contractValue?: string;
  notes?: string;
  summaryTerms?: string[];
  attachments?: DocumentAttachment[];
}


const LOCAL_STYLES = `
/* Luxury Fragrance Design Language for Sales Order Create */
:host {
  display: block;
}

.soc-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  direction: rtl;
  text-align: right;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Cairo', 'Tajawal', Roboto, sans-serif;
}

/* Stat Cards & KPI Strip */
.soc-stat-desc {
  margin-top: 4px;
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.soc-priority-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 14px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 9999px;
  width: fit-content;
}
.soc-priority-badge[data-priority='Critical'] {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}
.soc-priority-badge[data-priority='High'] {
  background: #fffbeb;
  color: #d97706;
  border: 1px solid #fde68a;
}
.soc-priority-badge[data-priority='Normal'] {
  background: #f0fdf4;
  color: #16a34a;
  border: 1px solid #bbf7d0;
}
.soc-priority-badge[data-priority='Low'] {
  background: #f1f5f9;
  color: #64748b;
  border: 1px solid #e2e8f0;
}

.soc-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.soc-stat-target {
  margin-top: 6px;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}

/* Panel & Card Customizations */
.soc-card {
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.05);
  overflow: hidden;
}

.soc-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 18px 24px;
  border-bottom: 1px solid #f1f5f9;
  background: #fafaf9;
}

.soc-card-title-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.soc-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #0f172a;
  color: #c5a059;
  flex-shrink: 0;
  box-shadow: 0 2px 4px rgba(15, 23, 42, 0.12);
}
.soc-icon-box--gold {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
  color: #f1d798;
  border: 1px solid rgba(197, 160, 89, 0.3);
}

.soc-card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: -0.01em;
}

.soc-card-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
}

.soc-card-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* Fields & Layouts */
.soc-fields-3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}

.soc-fields-4 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 18px;
}

.soc-fields-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 20px;
}

.soc-border-top {
  padding-top: 18px;
  border-top: 1px dashed #e2e8f0;
}

.soc-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.soc-field-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.soc-label {
  font-size: 12px;
  font-weight: 700;
  color: #1e293b;
  letter-spacing: 0.01em;
}
.soc-label-sm {
  font-size: 11px;
  font-weight: 700;
  color: #475569;
}
.soc-req {
  color: #ef4444;
}

.soc-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  font-size: 11px;
  font-weight: 700;
  color: #8a6d3b;
  cursor: pointer;
  padding: 0;
  transition: color 0.15s ease;
}
.soc-link-btn:hover {
  color: #604a22;
  text-decoration: underline;
}

/* Controls */
.soc-input, .soc-select {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background-color: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 500;
  outline: none;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  transition: all 0.15s ease;
}
.soc-input:focus, .soc-select:focus {
  border-color: #c5a059;
  box-shadow: 0 0 0 3px rgba(197, 160, 89, 0.2);
}

.soc-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}
.soc-input-prefix {
  position: absolute;
  inset-inline-start: 10px;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f1f5f9;
  color: #475569;
  pointer-events: none;
}
.soc-input--prefixed {
  padding-inline-start: 46px;
}

/* Priority Selector Segment */
.soc-priority-selector {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  background: #f1f5f9;
  padding: 3px;
  border-radius: 8px;
}
.soc-priority-btn {
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 12px;
  font-weight: 600;
  padding: 8px 6px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: center;
}
.soc-priority-btn:hover:not(.soc-priority-btn--active) {
  background: rgba(255, 255, 255, 0.6);
  color: #0f172a;
}
.soc-priority-btn--active {
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.1);
  font-weight: 700;
}
.soc-priority-btn--active[data-priority='Critical'] {
  color: #dc2626;
  border-bottom: 2px solid #dc2626;
}
.soc-priority-btn--active[data-priority='High'] {
  color: #d97706;
  border-bottom: 2px solid #d97706;
}
.soc-priority-btn--active[data-priority='Normal'] {
  color: #16a34a;
  border-bottom: 2px solid #16a34a;
}
.soc-priority-btn--active[data-priority='Low'] {
  color: #475569;
  border-bottom: 2px solid #475569;
}

/* Quick Add Customer Panel */
.soc-quick-add-panel {
  background: #fcfbf9;
  border: 1px solid #e8d8b8;
  border-radius: 10px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 2px 8px rgba(197, 160, 89, 0.1);
  animation: fadeIn 0.2s ease-out;
}
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

.soc-quick-add-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.soc-quick-add-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
  color: #5b4620;
}
.soc-dot-gold {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #c5a059;
}
.soc-close-btn {
  background: transparent;
  border: none;
  font-size: 14px;
  color: #94a3b8;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.soc-close-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.soc-quick-add-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}
.soc-input-sm {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  font-size: 12px;
  outline: none;
}
.soc-input-sm:focus {
  border-color: #c5a059;
  box-shadow: 0 0 0 2px rgba(197, 160, 89, 0.2);
}
.soc-quick-add-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

/* Quick Chips */
.soc-chips-mini {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  align-items: center;
}
.soc-chip-btn {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 9999px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.soc-chip-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
  border-color: #cbd5e1;
}
.soc-chip-btn.active {
  background: #fbf8f2;
  border-color: #c5a059;
  color: #8a6d3b;
  font-weight: 700;
}

.soc-shelf-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

/* Order Lines Table */
.soc-table-header {
  border-bottom: 1px solid #e2e8f0;
}
.soc-table-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.soc-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 13px;
}
.soc-table th {
  text-align: right;
  padding: 12px 16px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #475569;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  text-align: start;
  white-space: nowrap;
}
.soc-table td {
  padding: 14px 16px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}
.soc-row:hover td {
  background: #fdfdfd;
}

.soc-line-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12px;
  font-weight: 700;
}

.soc-table-select {
  width: 100%;
  height: 38px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease;
}
.soc-table-select:focus {
  border-color: #c5a059;
  box-shadow: 0 0 0 2px rgba(197, 160, 89, 0.2);
}

.soc-sku-tag {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
}
.soc-sku-code {
  font-family: ui-monospace, monospace;
  font-weight: 700;
  color: #8a6d3b;
  background: #fbf8f2;
  border: 1px solid #e8d8b8;
  padding: 1px 6px;
  border-radius: 4px;
}
.soc-sku-name {
  color: #64748b;
  font-weight: 500;
}

/* Stepper */
.soc-qty-stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  overflow: hidden;
}
.soc-stepper-btn {
  width: 30px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border: none;
  color: #475569;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease;
}
.soc-stepper-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}
.soc-qty-input {
  width: 60px;
  height: 36px;
  border: none;
  border-left: 1px solid #e2e8f0;
  border-right: 1px solid #e2e8f0;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  outline: none;
  font-variant-numeric: tabular-nums;
}

.soc-uom-badge {
  display: inline-block;
  padding: 3px 8px;
  background: #f1f5f9;
  color: #334155;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.soc-table-input {
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  font-size: 12px;
  color: #0f172a;
  outline: none;
}
.soc-table-input:focus {
  border-color: #c5a059;
  box-shadow: 0 0 0 2px rgba(197, 160, 89, 0.2);
}

.soc-del-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.15s ease;
}
.soc-del-btn:hover {
  background: #fef2f2;
  color: #ef4444;
  border-color: #fecaca;
}

/* Empty State */
.soc-empty-state {
  padding: 48px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.soc-empty-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #fbf8f2;
  border: 1px solid #e8d8b8;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}
.soc-empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}
.soc-empty-desc {
  margin: 0;
  max-width: 440px;
  font-size: 13px;
  color: #64748b;
  line-height: 1.5;
}

/* Table Footer */
.soc-table-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px 24px;
  background: #fafaf9;
  border-top: 1px solid #e2e8f0;
}

.soc-summary-pills {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.soc-summary-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
}
.soc-summary-pill .label {
  color: #64748b;
  font-weight: 600;
}
.soc-summary-pill .val {
  color: #0f172a;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.soc-summary-pill--gold {
  border-color: #e8d8b8;
  background: #fbf8f2;
}
.soc-summary-pill--gold .val {
  color: #8a6d3b;
}

.soc-footer-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}


/* Customer Documents & Contracts Integration Styles */
.soc-customer-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.soc-customer-docs-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.soc-docs-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: #f8fafc;
  color: #334155;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
}
.soc-docs-btn:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
  color: #0f172a;
}
.soc-docs-btn--active {
  background: #fffbeb;
  border-color: #f59e0b;
  color: #92400e;
  box-shadow: 0 1px 3px rgba(245, 158, 11, 0.15);
}

.soc-unlink-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  color: #ef4444;
  border: 1px solid #fecaca;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s ease;
}
.soc-unlink-btn:hover {
  background: #fef2f2;
  border-color: #f87171;
}

.soc-badge-counter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #d97706;
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 700;
  border-radius: 9999px;
  padding: 1px 6px;
  min-width: 18px;
}

.soc-linked-contract-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  padding: 10px 14px;
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border: 1px solid #fde68a;
  border-right: 4px solid #d97706;
  border-radius: 8px;
  animation: fadeIn 0.2s ease-out;
}
.soc-linked-contract-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(217, 119, 6, 0.15);
}
.soc-linked-contract-details {
  flex: 1;
  min-width: 0;
}
.soc-linked-contract-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.soc-linked-contract-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #92400e;
}
.soc-badge-gold {
  background: #d97706;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 1.5px 7px;
  border-radius: 4px;
  letter-spacing: 0.03em;
}
.soc-badge-green {
  background: #dcfce7;
  color: #15803d;
  font-size: 10px;
  font-weight: 700;
  padding: 1.5px 7px;
  border-radius: 4px;
}
.soc-linked-contract-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #78350f;
  margin-top: 3px;
  flex-wrap: wrap;
}
.soc-sep {
  color: #d97706;
  font-weight: 700;
}
.soc-btn-xs {
  background: #ffffff;
  border: 1px solid #d97706;
  color: #b45309;
  border-radius: 6px;
  padding: 4px 9px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  font-family: inherit;
  transition: all 0.15s ease;
}
.soc-btn-xs:hover {
  background: #d97706;
  color: #ffffff;
}

/* Modal / POPUP PAGE Styles */
.soc-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(5px);
  z-index: 1050;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  direction: rtl;
  text-align: right;
  animation: fadeIn 0.2s ease-out;
}

.soc-modal-box {
  background: #ffffff;
  border-radius: 14px;
  width: 100%;
  max-width: 980px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.35);
  border: 1px solid #cbd5e1;
  position: relative;
}

.soc-modal-header {
  background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #1e1b4b 100%);
  padding: 18px 24px;
  color: #ffffff;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 3px solid #d97706;
  flex-shrink: 0;
}
.soc-modal-title-group {
  display: flex;
  align-items: center;
  gap: 14px;
}
.soc-modal-eyebrow {
  color: #fbbf24;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 2px;
}
.soc-modal-title {
  margin: 0 0 3px;
  font-size: 19px;
  font-weight: 800;
  color: #f8fafc;
}
.soc-modal-sub {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
}
.soc-modal-close-btn {
  background: rgba(255, 255, 255, 0.12);
  border: none;
  color: #ffffff;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 15px;
  transition: all 0.15s ease;
}
.soc-modal-close-btn:hover {
  background: rgba(239, 68, 68, 0.85);
}

.soc-modal-toolbar {
  background: #f8fafc;
  padding: 14px 22px;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
}
.soc-modal-toolbar-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.soc-modal-cust-select {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 240px;
}
.soc-select-sm {
  height: 34px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 0 10px;
  font-size: 12px;
  color: #1e293b;
  background: #ffffff;
  font-family: inherit;
  flex: 1;
}
.soc-modal-search {
  position: relative;
  flex: 1;
  min-width: 220px;
  display: flex;
  align-items: center;
}
.soc-modal-search svg {
  position: absolute;
  right: 10px;
  pointer-events: none;
}
.soc-modal-search-input {
  width: 100%;
  height: 34px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 0 32px 0 10px;
  font-size: 12px;
  color: #1e293b;
  background: #ffffff;
  font-family: inherit;
}
.soc-modal-search-input:focus {
  border-color: #d97706;
  outline: none;
  box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.15);
}

.soc-modal-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.soc-pill {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  padding: 5px 11px;
  border-radius: 9999px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s ease;
}
.soc-pill:hover {
  background: #f1f5f9;
  color: #334155;
}
.soc-pill--active {
  background: #0f172a;
  border-color: #0f172a;
  color: #fbbf24;
}

.soc-modal-body {
  padding: 20px 22px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Upload Drawer Inside Modal */
.soc-upload-drawer {
  background: #fbfcfe;
  border: 1px solid #fde68a;
  border-radius: 10px;
  padding: 16px 18px;
  box-shadow: 0 4px 12px rgba(217, 119, 6, 0.08);
  animation: slideDown 0.2s ease-out;
}
.soc-upload-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px dashed #e2e8f0;
  flex-wrap: wrap;
  gap: 8px;
}
.soc-upload-drawer-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
}
.soc-upload-drawer-note {
  font-size: 11px;
  color: #64748b;
}

.soc-upload-form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.soc-upload-col-span2 {
  grid-column: span 2;
}
.soc-textarea-sm {
  width: 100%;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 7px 10px;
  font-size: 12px;
  color: #1e293b;
  background: #ffffff;
  font-family: inherit;
  resize: vertical;
}
.soc-textarea-sm:focus {
  border-color: #d97706;
  outline: none;
}

.soc-dropzone {
  border: 2px dashed #cbd5e1;
  border-radius: 8px;
  background: #f8fafc;
  padding: 18px 16px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-top: 4px;
}
.soc-dropzone:hover {
  border-color: #d97706;
  background: #fffbeb;
}
.soc-dropzone-icon {
  margin-bottom: 6px;
}
.soc-dropzone-text {
  font-size: 12.5px;
  color: #334155;
  margin-bottom: 3px;
}
.soc-dropzone-hint {
  font-size: 10.5px;
  color: #94a3b8;
}

.soc-attachments-strip {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.soc-attachment-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 4px 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}
.soc-attachment-thumb {
  width: 24px;
  height: 24px;
  object-fit: cover;
  border-radius: 4px;
  cursor: pointer;
}
.soc-attachment-icon-pill {
  background: #0f172a;
  color: #fbbf24;
  font-size: 9px;
  font-weight: 700;
  padding: 2px 5px;
  border-radius: 4px;
}
.soc-attachment-name {
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.soc-attachment-size {
  font-size: 10px;
  color: #94a3b8;
}
.soc-attachment-remove {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 12px;
  padding: 0 3px;
}
.soc-attachment-remove:hover {
  color: #ef4444;
}

.soc-upload-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
}

/* Modal Documents List & Grid */
.soc-modal-docs-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.soc-docs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
  gap: 14px;
}
.soc-doc-item-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.soc-doc-item-card:hover {
  border-color: #cbd5e1;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.07);
}
.soc-doc-item-card--linked {
  border-color: #f59e0b;
  background: #fffdf5;
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.2);
}

.soc-doc-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.soc-doc-item-cat {
  display: flex;
  align-items: center;
  gap: 6px;
}
.soc-cat-tag {
  background: #f1f5f9;
  color: #475569;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
}
.soc-status-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  background: #f1f5f9;
  color: #64748b;
}
.soc-status-badge--active {
  background: #dcfce7;
  color: #15803d;
}
.soc-status-badge--expiring {
  background: #fef3c7;
  color: #b45309;
}
.soc-badge-linked {
  background: #d97706;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
}

.soc-doc-item-main {
  margin: 2px 0;
}
.soc-doc-item-title {
  margin: 0 0 4px;
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.4;
}
.soc-doc-item-number-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.soc-doc-number {
  font-size: 11px;
  font-weight: 700;
  color: #d97706;
  background: #fffbeb;
  padding: 1px 6px;
  border-radius: 4px;
  letter-spacing: 0.02em;
}
.soc-doc-customer-pill {
  font-size: 10.5px;
  color: #64748b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 1px 6px;
  border-radius: 4px;
}

.soc-doc-item-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  background: #f8fafc;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 11px;
}
.soc-meta-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.soc-meta-cell .label {
  color: #64748b;
  font-size: 10px;
}
.soc-meta-cell .val {
  font-weight: 700;
  color: #1e293b;
}

.soc-doc-item-terms {
  background: #fafaf9;
  border-right: 3px solid #d97706;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 11px;
  color: #44403c;
}
.soc-doc-notes-txt {
  margin: 0 0 4px;
  line-height: 1.4;
}
.soc-doc-terms-list {
  margin: 0;
  padding-right: 16px;
  line-height: 1.4;
}

.soc-doc-attachments-section {
  padding-top: 4px;
  border-top: 1px dashed #e2e8f0;
}
.soc-attachments-title {
  font-size: 10.5px;
  font-weight: 700;
  color: #64748b;
  margin-bottom: 4px;
}
.soc-doc-attachments-grid {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.soc-doc-att-bubble {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 2px 7px;
  font-size: 10.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.soc-doc-att-bubble:hover {
  background: #f1f5f9;
  border-color: #d97706;
}
.soc-att-mini-thumb {
  width: 16px;
  height: 16px;
  object-fit: cover;
  border-radius: 2px;
}
.soc-att-mini-icon {
  font-size: 11px;
}
.soc-att-mini-name {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.soc-att-mini-size {
  color: #94a3b8;
  font-size: 9.5px;
}

.soc-doc-item-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid #f1f5f9;
}

.soc-modal-footer {
  background: #f8fafc;
  padding: 12px 22px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  font-size: 12px;
  color: #475569;
}
.soc-modal-footer-btns {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Lightbox preview */
.soc-lightbox-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(8px);
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  animation: fadeIn 0.15s ease-out;
}
.soc-lightbox-card {
  background: #ffffff;
  border-radius: 12px;
  max-width: 800px;
  width: 100%;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 25px 50px rgba(0, 0, 0, 0.5);
}
.soc-lightbox-header {
  padding: 12px 18px;
  background: #0f172a;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.soc-lightbox-title {
  font-size: 13.5px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.soc-lightbox-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.soc-lightbox-body {
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  background: #f8fafc;
}
.soc-lightbox-img {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
}
.soc-lightbox-doc-view {
  text-align: center;
  padding: 30px;
}
.soc-doc-big-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}
`;

@Component({
  selector: 'app-sales-order-create',
  standalone: true,
  imports: [CommonModule, TranslatePipe, FormsModule, MatButtonModule, RouterLink, AiSlotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, OPS_STYLES, LOCAL_STYLES],
    template: `
    <div class="soc-container">
      <!-- Executive Header -->
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">إدارة التوزيع والصادر · إدارة الطلبات · إنشاء أمر بيع</div>
          <h1 class="pp-title">{{ 'pg.sales-order-create.1' | t }}</h1>
          <p class="pp-subtitle">
            تحديد متطلبات العميل، ومستودع الصرف والتجهيز، واشتراطات الصلاحية والجودة، وتخصيص كميات وبنود أصناف العطور.
          </p>
        </div>
        <div class="pp-actions">
          <a routerLink="/sales-orders" class="pp-btn pp-btn--ghost">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="inline-block" style="transform: rotate(180deg);"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
            <span>الرجوع لقائمة الأوامر</span>
          </a>
          <button type="button" class="pp-btn pp-btn--primary" (click)="submitOrder()" [disabled]="isSubmitting()">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
            <span>{{ isSubmitting() ? 'جارٍ حفظ أمر البيع...' : 'حفظ وتأكيد أمر البيع' }}</span>
          </button>
        </div>
      </header>

      <!-- CP-7: read a customer message into a draft sales order (docs/AI_HOOKUP.md CP-3). -->
      <app-ai-slot slotId="sales.order.create" />

      <!-- KPI & Reactive Strip -->
      <section class="pp-stats">
        <div class="pp-stat">
          <div class="pp-stat__label">إجمالي بنود الأصناف (SKUs)</div>
          <div class="pp-stat__value pp-stat__value--accent">{{ lines().length }}</div>
          <div class="soc-stat-desc">عدد الأصناف المختلفة بالطلب</div>
        </div>
        <div class="pp-stat">
          <div class="pp-stat__label">إجمالي وحدات العطور</div>
          <div class="pp-stat__value">{{ totalQuantity() }}</div>
          <div class="soc-stat-desc">إجمالي الزجاجات / القطع المطلوبة</div>
        </div>
        <div class="pp-stat">
          <div class="pp-stat__label">أولوية معالجة الطلب</div>
          <div class="soc-priority-badge" [attr.data-priority]="priority">
            <span class="soc-dot"></span>
            <span>{{ getPriorityLabel(priority) }}</span>
          </div>
          <div class="soc-stat-desc">مستوى الاستعجال وسرعة التحضير</div>
        </div>
        <div class="pp-stat">
          <div class="pp-stat__label">تاريخ التسليم المستهدف</div>
          <div class="soc-stat-target">
            {{ requestedDeliveryDate ? requestedDeliveryDate : 'اتفاقية تسليم قياسية (SLA)' }}
          </div>
          <div class="soc-stat-desc">{{ selectedWarehouseName() || 'بانتظار تحديد المستودع' }}</div>
        </div>
      </section>

      <!-- Card 1: Customer Account & Warehouse Route -->
      <div class="pp-panel soc-card">
        <div class="soc-card-header">
          <div class="soc-card-title-group">
            <div class="soc-icon-box">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            </div>
            <div>
              <h2 class="soc-card-title">{{ 'pg.sales-order-create.2' | t }}</h2>
              <p class="soc-card-sub">تحديد حساب العميل، مستودع الصرف والتوزيع، ومستوى أولوية التجهيز</p>
            </div>
          </div>
        </div>

        <div class="soc-card-body">
          <div class="soc-fields-3">
            <!-- Customer -->
            <div class="soc-field">
              <div class="soc-field-head">
                <label class="soc-label">حساب العميل <span class="soc-req">*</span></label>
                <button type="button" class="soc-link-btn" (click)="toggleQuickAddCustomer()">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  <span>+ إضافة عميل سريعاً</span>
                </button>
              </div>
              <select [(ngModel)]="customerId" (change)="onCustomerSelected()" class="soc-select">
                <option value="">اختر حساب العميل...</option>
                @for (c of customers(); track c.id) {
                  <option [value]="c.id">{{ c.nameAr || c.nameEn }} ({{ c.code }}) · أدنى صلاحية: {{ c.minShelf }} يوم</option>
                }
              </select>

              <!-- Customer Documents & Contracts Bar -->
              <div class="soc-customer-docs-bar">
                <button type="button" 
                  class="soc-docs-btn"
                  [class.soc-docs-btn--active]="!!selectedContractDoc()"
                  (click)="openCustomerDocsModal()">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="16" y1="13" x2="8" y2="13"></line>
                    <line x1="16" y1="17" x2="8" y2="17"></line>
                    <polyline points="10 9 9 9 8 9"></polyline>
                  </svg>
                  <span>
                    @if (selectedContractDoc()) {
                      عقد مربوط: {{ selectedContractDoc()?.documentNumber }}
                    } @else {
                      الوثائق والعقود المشتركة
                    }
                  </span>
                  @if (selectedCustomerDocsCount() > 0) {
                    <span class="soc-badge-counter">{{ selectedCustomerDocsCount() }}</span>
                  }
                </button>

                @if (selectedContractDoc()) {
                  <button type="button" class="soc-unlink-btn" (click)="unlinkContractDoc()" title="إلغاء ربط العقد بأمر البيع">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    <span>فك الارتباط</span>
                  </button>
                }
              </div>

              @if (selectedContractDoc()) {
                <div class="soc-linked-contract-card">
                  <div class="soc-linked-contract-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                  </div>
                  <div class="soc-linked-contract-details">
                    <div class="soc-linked-contract-title-row">
                      <span class="soc-linked-contract-title">{{ selectedContractDoc()?.title }}</span>
                      <span class="soc-badge-gold">{{ selectedContractDoc()?.documentNumber }}</span>
                      <span class="soc-badge-green">{{ selectedContractDoc()?.statusLabelAr }}</span>
                    </div>
                    <div class="soc-linked-contract-meta">
                      <span>القيمة: <strong>{{ selectedContractDoc()?.contractValue || 'حسب التوريد' }}</strong></span>
                      <span class="soc-sep">·</span>
                      <span>ينتهي: {{ selectedContractDoc()?.expiryDate }}</span>
                      @if (selectedContractDoc()?.attachments?.length) {
                        <span class="soc-sep">·</span>
                        <span>المرفقات: {{ selectedContractDoc()?.attachments?.length }} ملف</span>
                      }
                    </div>
                  </div>
                  <button type="button" class="soc-btn-xs" (click)="openCustomerDocsModal()">عرض التفاصيل</button>
                </div>
              }
            </div>

            <!-- Warehouse -->
            <div class="soc-field">
              <label class="soc-label">مستودع الصرف والتوزيع <span class="soc-req">*</span></label>
              <select [(ngModel)]="warehouseId" class="soc-select">
                <option value="">اختر مستودع الصرف والتجهيز...</option>
                @for (w of warehouses(); track w.id) {
                  <option [value]="w.id">{{ w.name }} ({{ w.code }})</option>
                }
              </select>
            </div>

            <!-- Priority -->
            <div class="soc-field">
              <label class="soc-label">أولوية الطلب <span class="soc-req">*</span></label>
              <div class="soc-priority-selector">
                @for (p of priorityOptions; track p.key) {
                  <button type="button" 
                    class="soc-priority-btn" 
                    [class.soc-priority-btn--active]="priority === p.key"
                    [attr.data-priority]="p.key"
                    (click)="priority = p.key">
                    {{ p.label }}
                  </button>
                }
              </div>
            </div>
          </div>

          <!-- Quick Add Customer Dialog -->
          @if (showQuickAddCustomer()) {
            <div class="soc-quick-add-panel">
              <div class="soc-quick-add-header">
                <div class="soc-quick-add-title">
                  <span class="soc-dot-gold"></span>
                  <span>إضافة حساب عميل جديد سريعاً</span>
                </div>
                <button type="button" class="soc-close-btn" (click)="toggleQuickAddCustomer()">✕</button>
              </div>
              <div class="soc-quick-add-grid">
                <div>
                  <label class="soc-label-sm">كود العميل</label>
                  <input type="text" [(ngModel)]="quickCustCode" placeholder="مثال: CUST-VIP-01" class="soc-input-sm" />
                </div>
                <div>
                  <label class="soc-label-sm">اسم العميل / الشركة</label>
                  <input type="text" [(ngModel)]="quickCustName" placeholder="مثال: شركة العطور الملكية المحدودة" class="soc-input-sm" />
                </div>
                <div>
                  <label class="soc-label-sm">رقم الهاتف / البريد الإلكتروني</label>
                  <input type="text" [(ngModel)]="quickCustContact" placeholder="+966 50 123 4567" class="soc-input-sm" />
                </div>
                <div>
                  <label class="soc-label-sm">أدنى صلاحية مقبولة (أيام)</label>
                  <input type="number" [(ngModel)]="quickCustMinShelf" placeholder="180" class="soc-input-sm" />
                </div>
              </div>
              <div class="soc-quick-add-actions">
                <button type="button" class="pp-btn pp-btn--sm pp-btn--ghost" (click)="toggleQuickAddCustomer()">إلغاء</button>
                <button type="button" class="pp-btn pp-btn--sm pp-btn--primary" (click)="saveQuickCustomer()">حفظ واختيار العميل</button>
              </div>
            </div>
          }

          <!-- Order Metadata & Batch Quality -->
          <div class="soc-fields-4 soc-border-top">
            <div class="soc-field">
              <label class="soc-label">المرجع الخارجي / كود أمر البيع (ERP / المتجر)</label>
              <div class="soc-input-wrapper">
                <span class="soc-input-prefix">مرجع</span>
                <input type="text" [(ngModel)]="externalReference" placeholder="ERP-SO-8841 / طلب متجر إلكتروني / B2B" class="soc-input soc-input--prefixed" />
              </div>
            </div>
            <div class="soc-field">
              <label class="soc-label">تاريخ التسليم المطلوب</label>
              <input type="date" [(ngModel)]="requestedDeliveryDate" class="soc-input" />
            </div>
            <div class="soc-field">
              <label class="soc-label">سياسة صرف التشغيلات (الباقات / الباتشات)</label>
              <select [(ngModel)]="batchRequirement" class="soc-select">
                <option value="Any">أي تشغيلة مطابقة (الأقرب انتهاءً FEFO / الأقدم دخولاً FIFO)</option>
                <option value="SpecificBatch">تشغيلة محددة بالاسم (Batch إلزامي)</option>
                <option value="SingleBatchOnly">تشغيلة واحدة موحدة للطلب (عدم تجزئة الباتشات)</option>
              </select>
            </div>
            <div class="soc-field">
              <label class="soc-label">أدنى صلاحية متبقية للرف (أيام)</label>
              <div class="soc-shelf-wrapper">
                <input type="number" [(ngModel)]="minRemainingShelfLifeDays" class="soc-input" />
                <div class="soc-chips-mini">
                  <button type="button" class="soc-chip-btn" [class.active]="minRemainingShelfLifeDays === 90" (click)="minRemainingShelfLifeDays = 90">90 يوم</button>
                  <button type="button" class="soc-chip-btn" [class.active]="minRemainingShelfLifeDays === 180" (click)="minRemainingShelfLifeDays = 180">180 يوم</button>
                  <button type="button" class="soc-chip-btn" [class.active]="minRemainingShelfLifeDays === 365" (click)="minRemainingShelfLifeDays = 365">سنة كاملة</button>
                  <button type="button" class="soc-chip-btn" [class.active]="minRemainingShelfLifeDays === 730" (click)="minRemainingShelfLifeDays = 730">سنتان</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Shipping Instructions & Delivery Address -->
          <div class="soc-fields-2 soc-border-top">
            <div class="soc-field">
              <label class="soc-label">تعليمات الشحن ومناولة العطور الخاصة</label>
              <input type="text" [(ngModel)]="shippingInstructions" placeholder="مثال: عبوات زجاجية حساسة، الحفاظ على درجة حرارة 18-22 مئوية" class="soc-input" />
              <div class="soc-chips-mini" style="margin-top: 4px;">
                <button type="button" class="soc-chip-btn" (click)="appendInstruction('زجاج قابل للكسر - يُرجى التعامل بعناية')">+ زجاج قابل للكسر</button>
                <button type="button" class="soc-chip-btn" (click)="appendInstruction('شحن مبرد والتحكم بدرجة الحرارة (18-22°C)')">+ شحن مبرد (18-22°C)</button>
                <button type="button" class="soc-chip-btn" (click)="appendInstruction('تغليف هدايا فاخر VIP')">+ تغليف هدايا فاخر</button>
              </div>
            </div>
            <div class="soc-field">
              <label class="soc-label">عنوان التوصيل / رصيف الاستلام المحدد</label>
              <input type="text" [(ngModel)]="deliveryAddress" placeholder="عنوان العميل أو رصيف التوزيع والفرع المحدد" class="soc-input" />
            </div>
          </div>
        </div>
      </div>

      <!-- Card 2: Order Lines & SKU Table -->
      <div class="pp-panel soc-card">
        <div class="soc-card-header soc-table-header">
          <div class="soc-card-title-group">
            <div class="soc-icon-box soc-icon-box--gold">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
            </div>
            <div>
              <h2 class="soc-card-title">{{ 'pg.sales-order-create.3' | t }}</h2>
              <p class="soc-card-sub">إضافة أصناف العطور، وتحديد الكميات المطلوبة، ووحدات القياس، واشتراطات التشغيلات</p>
            </div>
          </div>
          <div class="soc-table-actions">
            @if (lines().length > 0) {
              <button type="button" class="pp-btn pp-btn--sm pp-btn--ghost" (click)="clearAllLines()">
                مسح جميع البنود
              </button>
            }
            <button type="button" class="pp-btn pp-btn--sm pp-btn--primary" (click)="addLineRow()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>+ إضافة بند صنف</span>
            </button>
          </div>
        </div>

        <!-- Table or Empty state -->
        @if (lines().length === 0) {
          <div class="soc-empty-state">
            <div class="soc-empty-icon">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#c5a059" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
            </div>
            <h3 class="soc-empty-title">لا توجد بنود مضافة حتى الآن</h3>
            <p class="soc-empty-desc">لم يتم إدراج أي منتجات عطور في أمر البيع هذا بعد. انقر على الزر أدناه لبدء إضافة الصنف الأول.</p>
            <button type="button" class="pp-btn pp-btn--primary" (click)="addLineRow()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              <span>إضافة أول بند للطلب</span>
            </button>
          </div>
        } @else {
          <div class="pp-table-wrap">
            <table class="soc-table">
              <thead>
                <tr>
                  <th style="width: 48px; text-align: center;">#</th>
                  <th style="min-width: 280px; text-align: right;">صنف العطر / كود SKU <span class="soc-req">*</span></th>
                  <th style="width: 140px; text-align: center;">الكمية المطلوبة <span class="soc-req">*</span></th>
                  <th style="width: 90px; text-align: center;">الوحدة</th>
                  <th style="width: 180px; text-align: right;">رقم التشغيلة (Batch)</th>
                  <th style="width: 130px; text-align: center;">أدنى صلاحية (يوم)</th>
                  <th style="width: 60px; text-align: center;">إجراء</th>
                </tr>
              </thead>
              <tbody>
                @for (line of lines(); track $index) {
                  <tr class="soc-row">
                    <!-- # -->
                    <td class="text-center">
                      <span class="soc-line-idx">{{ $index + 1 }}</span>
                    </td>
                    
                    <!-- Item / SKU -->
                    <td>
                      <select [ngModel]="line.itemId" (ngModelChange)="onItemSelected($index, $event)" class="soc-table-select">
                        <option value="">اختر صنف العطر...</option>
                        @for (it of items(); track it.id) {
                          <option [value]="it.id">{{ it.sku }} · {{ it.nameAr || it.nameEn }}</option>
                        }
                      </select>
                      @if (line.itemSku) {
                        <div class="soc-sku-tag">
                          <span class="soc-sku-code">{{ line.itemSku }}</span>
                          <span class="soc-sku-name">{{ line.itemName }}</span>
                        </div>
                      }
                    </td>

                    <!-- Quantity with stepper -->
                    <td class="text-center">
                      <div class="soc-qty-stepper">
                        <button type="button" class="soc-stepper-btn" (click)="updateLineQty($index, -1)">−</button>
                        <input type="number" min="1" [(ngModel)]="line.quantity" class="soc-qty-input" />
                        <button type="button" class="soc-stepper-btn" (click)="updateLineQty($index, 1)">+</button>
                      </div>
                    </td>

                    <!-- UOM -->
                    <td class="text-center">
                      <span class="soc-uom-badge">{{ line.uomCode || 'قطعة' }}</span>
                    </td>

                    <!-- Specific Batch -->
                    <td>
                      <input type="text" [(ngModel)]="line.specificBatchNumber" placeholder="تلقائي (FEFO)" class="soc-table-input font-mono" />
                    </td>

                    <!-- Min Shelf -->
                    <td class="text-center">
                      <input type="number" [(ngModel)]="line.minRemainingShelfLifeDays" class="soc-table-input text-center" />
                    </td>

                    <!-- Remove -->
                    <td class="text-center">
                      <button type="button" class="soc-del-btn" title="حذف هذا البند" (click)="removeLineRow($index)">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- Table Footer Summary Bar -->
        <div class="soc-table-footer">
          <div class="soc-summary-pills">
            <div class="soc-summary-pill">
              <span class="label">إجمالي البنود:</span>
              <span class="val">{{ lines().length }}</span>
            </div>
            <div class="soc-summary-pill soc-summary-pill--gold">
              <span class="label">إجمالي الكمية:</span>
              <span class="val">{{ totalQuantity() }}</span>
            </div>
          </div>
          <div class="soc-footer-actions">
            <a routerLink="/sales-orders" class="pp-btn pp-btn--ghost">إلغاء</a>
            <button type="button" class="pp-btn pp-btn--primary" (click)="submitOrder()" [disabled]="isSubmitting()">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
              <span>{{ isSubmitting() ? 'جارٍ حفظ أمر البيع...' : 'حفظ وتأكيد أمر البيع' }}</span>
            </button>
          </div>
        </div>
      </div>
    
      <!-- POPUP PAGE: Customer Documents & Contracts Modal -->
      @if (showCustomerDocsModal()) {
        <div class="soc-modal-backdrop" (click)="closeCustomerDocsModal($event)">
          <div class="soc-modal-box" (click)="$event.stopPropagation()">
            <!-- Modal Header -->
            <div class="soc-modal-header">
              <div class="soc-modal-title-group">
                <div class="soc-icon-box soc-icon-box--gold">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                </div>
                <div>
                  <div class="soc-modal-eyebrow">الوثائق الرسمية والتعاقدية المعتمدة</div>
                  <h2 class="soc-modal-title">عقود ووثائق العميل / الشركة</h2>
                  <p class="soc-modal-sub">
                    @if (currentCustomerOption()) {
                      <span>سجل الوثائق المشتركة مع: <strong>{{ currentCustomerOption()?.nameAr || currentCustomerOption()?.nameEn }}</strong> ({{ currentCustomerOption()?.code }})</span>
                    } @else {
                      <span>استعراض وربط عقود البيع وأوامر الشراء المعتمدة للعملاء والشركات</span>
                    }
                  </p>
                </div>
              </div>
              <button type="button" class="soc-modal-close-btn" (click)="showCustomerDocsModal.set(false)">✕</button>
            </div>

            <!-- Modal Toolbar -->
            <div class="soc-modal-toolbar">
              <!-- Customer Switcher inside Modal -->
              <div class="soc-modal-toolbar-row">
                <div class="soc-modal-cust-select">
                  <label class="soc-label-sm">العميل المحدد:</label>
                  <select [(ngModel)]="docsModalCustomerId" (change)="onDocsModalCustomerChanged()" class="soc-select-sm">
                    <option value="">جميع الشركات والعملاء</option>
                    @for (c of customers(); track c.id) {
                      <option [value]="c.id">{{ c.nameAr || c.nameEn }} ({{ c.code }})</option>
                    }
                  </select>
                </div>

                <!-- Search Box -->
                <div class="soc-modal-search">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                  <input type="text" [(ngModel)]="docsSearchTerm" placeholder="بحث في العقود، أرقام المراجع، البنود..." class="soc-modal-search-input" />
                </div>

                <!-- Toggle Upload Form Button -->
                <button type="button" 
                  class="pp-btn pp-btn--sm"
                  [class.pp-btn--primary]="!showUploadDocForm()"
                  [class.pp-btn--ghost]="showUploadDocForm()"
                  (click)="toggleUploadDocForm()">
                  @if (showUploadDocForm()) {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    <span>إغلاق نموذج الرفع</span>
                  } @else {
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    <span>+ رفع عقد بيع أو أمر بيع جديد</span>
                  }
                </button>
              </div>

              <!-- Filter Category Pills -->
              <div class="soc-modal-pills">
                <button type="button" class="soc-pill" [class.soc-pill--active]="docsFilterCategory() === 'all'" (click)="docsFilterCategory.set('all')">
                  الكل ({{ filteredCustomerDocs().length }})
                </button>
                <button type="button" class="soc-pill" [class.soc-pill--active]="docsFilterCategory() === 'sales_contract'" (click)="docsFilterCategory.set('sales_contract')">
                  عقود البيع والتوزيع
                </button>
                <button type="button" class="soc-pill" [class.soc-pill--active]="docsFilterCategory() === 'customer_po'" (click)="docsFilterCategory.set('customer_po')">
                  أوامر الشراء المعتمدة
                </button>
                <button type="button" class="soc-pill" [class.soc-pill--active]="docsFilterCategory() === 'credit_facility'" (click)="docsFilterCategory.set('credit_facility')">
                  تسهيلات الدفع
                </button>
                <button type="button" class="soc-pill" [class.soc-pill--active]="docsFilterCategory() === 'nda'" (click)="docsFilterCategory.set('nda')">
                  اتفاقيات السرية (NDA)
                </button>
              </div>
            </div>

            <!-- Modal Body (Scrollable) -->
            <div class="soc-modal-body">
              <!-- Inline Upload Panel -->
              @if (showUploadDocForm()) {
                <div class="soc-upload-drawer">
                  <div class="soc-upload-drawer-header">
                    <div class="soc-upload-drawer-title">
                      <span class="soc-dot-gold"></span>
                      <span>رفع عقد بيع أو أمر بيع / شراء جديد للشركة</span>
                    </div>
                    <span class="soc-upload-drawer-note">يمكنك إرفاق صور المستندات أو ملفات PDF وربطها مباشرة بأمر البيع</span>
                  </div>

                  <div class="soc-upload-form-grid">
                    <div>
                      <label class="soc-label-sm">نوع الوثيقة <span class="soc-req">*</span></label>
                      <select [(ngModel)]="newDocCategory" class="soc-select-sm">
                        <option value="sales_contract">عقد بيع سنوي معتمد (Sales Contract)</option>
                        <option value="customer_po">أمر بيع / أمر شراء معتمد من العميل (Customer PO)</option>
                        <option value="distribution_agreement">اتفاقية توزيع حصرية</option>
                        <option value="credit_facility">اتفاقية تسهيلات دفع واعتماد مالي</option>
                        <option value="nda">اتفاقية سرية وعدم إفصاح (NDA)</option>
                        <option value="commercial_license">سجل تجاري / ترخيص رسمي</option>
                        <option value="other">مستند تعاقدي آخر</option>
                      </select>
                    </div>

                    <div>
                      <label class="soc-label-sm">عنوان الوثيقة <span class="soc-req">*</span></label>
                      <input type="text" [(ngModel)]="newDocTitle" placeholder="مثال: أمر شراء رسمي معتمد - تشكيلة الرويال" class="soc-input-sm" />
                    </div>

                    <div>
                      <label class="soc-label-sm">رقم العقد / المرجع الخارجي <span class="soc-req">*</span></label>
                      <input type="text" [(ngModel)]="newDocNumber" placeholder="مثال: PO-KSA-2026-904" class="soc-input-sm" />
                    </div>

                    <div>
                      <label class="soc-label-sm">القيمة التعاقدية (اختياري)</label>
                      <input type="text" [(ngModel)]="newDocValue" placeholder="مثال: 320,000 ر.س" class="soc-input-sm" />
                    </div>

                    <div>
                      <label class="soc-label-sm">تاريخ السريان / الإصدار</label>
                      <input type="date" [(ngModel)]="newDocIssueDate" class="soc-input-sm" />
                    </div>

                    <div>
                      <label class="soc-label-sm">تاريخ انتهاء السريان</label>
                      <input type="date" [(ngModel)]="newDocExpiryDate" class="soc-input-sm" />
                    </div>

                    <div class="soc-upload-col-span2">
                      <label class="soc-label-sm">بنود وشروط أساسية / ملاحظات التوريد</label>
                      <textarea [(ngModel)]="newDocNotes" rows="2" placeholder="مثال: شروط الدفع 30 يوماً من الاستلام، توريد على دفعتين، صلاحية لا تقل عن 180 يوماً" class="soc-textarea-sm"></textarea>
                    </div>

                    <!-- File & Image Upload Section -->
                    <div class="soc-upload-col-span2">
                      <label class="soc-label-sm">مرفقات العقد (صور المستندات، ملفات PDF، عقود ممسوحة ضوئياً)</label>
                      
                      <div class="soc-dropzone" (click)="fileInput.click()">
                        <input #fileInput type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt" (change)="onUploadFilesSelected($event)" hidden />
                        <div class="soc-dropzone-icon">
                          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="1.8"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                        </div>
                        <div class="soc-dropzone-text">
                          <strong>اضغط لاختيار صور أو ملفات</strong> أو اسحبها وأفلتها هنا
                        </div>
                        <div class="soc-dropzone-hint">
                          يقبل صور PNG, JPG وملفات PDF, Word, Excel حتى 15 ميجابايت للملف
                        </div>
                      </div>

                      <!-- Attachments Preview Chips -->
                      @if (newDocAttachments().length > 0) {
                        <div class="soc-attachments-strip">
                          @for (att of newDocAttachments(); track att.id; let idx = $index) {
                            <div class="soc-attachment-chip">
                              @if (att.kind === 'image') {
                                <img [src]="att.dataUrl" [alt]="att.name" class="soc-attachment-thumb" (click)="openAttachmentPreview(att); $event.stopPropagation()" />
                              } @else {
                                <div class="soc-attachment-icon-pill">
                                  {{ att.kind.toUpperCase() }}
                                </div>
                              }
                              <div class="soc-attachment-name" [title]="att.name">{{ att.name }}</div>
                              <div class="soc-attachment-size">{{ formatBytes(att.sizeBytes) }}</div>
                              <button type="button" class="soc-attachment-remove" (click)="removeUploadAttachment(idx); $event.stopPropagation()">✕</button>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </div>

                  <div class="soc-upload-actions">
                    <button type="button" class="pp-btn pp-btn--sm pp-btn--ghost" (click)="toggleUploadDocForm()">إلغاء</button>
                    <button type="button" class="pp-btn pp-btn--sm pp-btn--outline" (click)="saveNewCustomerDoc(false)">
                      حفظ في وثائق العميل
                    </button>
                    <button type="button" class="pp-btn pp-btn--sm pp-btn--primary" (click)="saveNewCustomerDoc(true)">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      <span>حفظ وربط بأمر البيع الحالي</span>
                    </button>
                  </div>
                </div>
              }

              <!-- Documents List -->
              <div class="soc-modal-docs-list">
                @if (filteredCustomerDocs().length === 0) {
                  <div class="soc-empty-state">
                    <div class="soc-empty-icon">📁</div>
                    <h3 class="soc-empty-title">لا توجد وثائق مطابقة</h3>
                    <p class="soc-empty-desc">
                      لم يتم العثور على عقود أو وثائق تطابق الفلتر الحالي لهذا العميل. يمكنك رفع عقد بيع أو أمر شراء معتمد الآن.
                    </p>
                    <button type="button" class="pp-btn pp-btn--sm pp-btn--primary" (click)="showUploadDocForm.set(true)">
                      + رفع عقد بيع جديد
                    </button>
                  </div>
                } @else {
                  <div class="soc-docs-grid">
                    @for (doc of filteredCustomerDocs(); track doc.id) {
                      <div class="soc-doc-item-card" [class.soc-doc-item-card--linked]="selectedContractDoc()?.id === doc.id">
                        <!-- Card Top Row -->
                        <div class="soc-doc-item-top">
                          <div class="soc-doc-item-cat">
                            <span class="soc-cat-tag">{{ doc.categoryLabelAr }}</span>
                            <span class="soc-status-badge" [class.soc-status-badge--active]="doc.status === 'active'" [class.soc-status-badge--expiring]="doc.status === 'expiring_soon'">
                              {{ doc.statusLabelAr }}
                            </span>
                          </div>
                          @if (selectedContractDoc()?.id === doc.id) {
                            <span class="soc-badge-linked">✓ مربوط بهذا الطلب</span>
                          }
                        </div>

                        <!-- Card Title & Number -->
                        <div class="soc-doc-item-main">
                          <h4 class="soc-doc-item-title">{{ doc.title }}</h4>
                          <div class="soc-doc-item-number-row">
                            <span class="soc-doc-number">{{ doc.documentNumber }}</span>
                            @if (doc.customerName) {
                              <span class="soc-doc-customer-pill">{{ doc.customerName }}</span>
                            }
                          </div>
                        </div>

                        <!-- Meta Info Strip -->
                        <div class="soc-doc-item-meta">
                          <div class="soc-meta-cell">
                            <span class="label">القيمة التعاقدية:</span>
                            <span class="val">{{ doc.contractValue || 'حسب التوريد' }}</span>
                          </div>
                          <div class="soc-meta-cell">
                            <span class="label">تاريخ الإصدار:</span>
                            <span class="val">{{ doc.issueDate }}</span>
                          </div>
                          <div class="soc-meta-cell">
                            <span class="label">الانتهاء:</span>
                            <span class="val">{{ doc.expiryDate }}</span>
                          </div>
                        </div>

                        <!-- Notes / Terms -->
                        @if (doc.notes || doc.summaryTerms?.length) {
                          <div class="soc-doc-item-terms">
                            @if (doc.notes) {
                              <p class="soc-doc-notes-txt">{{ doc.notes }}</p>
                            }
                            @if (doc.summaryTerms?.length) {
                              <ul class="soc-doc-terms-list">
                                @for (term of doc.summaryTerms; track term) {
                                  <li>{{ term }}</li>
                                }
                              </ul>
                            }
                          </div>
                        }

                        <!-- Attachments List for this doc -->
                        @if (doc.attachments && doc.attachments.length > 0) {
                          <div class="soc-doc-attachments-section">
                            <div class="soc-attachments-title">المرفقات والملفات ({{ doc.attachments.length }}):</div>
                            <div class="soc-doc-attachments-grid">
                              @for (att of doc.attachments; track att.id) {
                                <div class="soc-doc-att-bubble" (click)="openAttachmentPreview(att)">
                                  @if (att.kind === 'image') {
                                    <img [src]="att.dataUrl" [alt]="att.name" class="soc-att-mini-thumb" />
                                  } @else {
                                    <span class="soc-att-mini-icon">📄</span>
                                  }
                                  <span class="soc-att-mini-name">{{ att.name }}</span>
                                  <span class="soc-att-mini-size">({{ formatBytes(att.sizeBytes) }})</span>
                                </div>
                              }
                            </div>
                          </div>
                        }

                        <!-- Card Actions -->
                        <div class="soc-doc-item-actions">
                          @if (selectedContractDoc()?.id === doc.id) {
                            <button type="button" class="pp-btn pp-btn--sm pp-btn--ghost" (click)="unlinkContractDoc()">
                              إلغاء الربط
                            </button>
                            <button type="button" class="pp-btn pp-btn--sm pp-btn--outline" (click)="showCustomerDocsModal.set(false)">
                              تم الاختيار ✓
                            </button>
                          } @else {
                            <button type="button" class="pp-btn pp-btn--sm pp-btn--primary" (click)="linkContractDoc(doc)">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                              <span>ربط بأمر البيع</span>
                            </button>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="soc-modal-footer">
              <div class="soc-modal-footer-info">
                @if (selectedContractDoc()) {
                  <span>العقد المربوط حالياً: <strong>{{ selectedContractDoc()?.documentNumber }}</strong> ({{ selectedContractDoc()?.title }})</span>
                } @else {
                  <span>لم يتم ربط أي عقد أو أمر شراء بهذا الطلب حتى الآن.</span>
                }
              </div>
              <div class="soc-modal-footer-btns">
                <button type="button" class="pp-btn pp-btn--primary" (click)="showCustomerDocsModal.set(false)">
                  إغلاق النافذة
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Lightbox preview for attachments -->
      @if (activePreviewAttachment()) {
        <div class="soc-lightbox-backdrop" (click)="activePreviewAttachment.set(null)">
          <div class="soc-lightbox-card" (click)="$event.stopPropagation()">
            <div class="soc-lightbox-header">
              <div class="soc-lightbox-title">{{ activePreviewAttachment()?.name }}</div>
              <div class="soc-lightbox-actions">
                <a [href]="activePreviewAttachment()?.dataUrl" [download]="activePreviewAttachment()?.name" class="pp-btn pp-btn--sm pp-btn--ghost">
                  تنزيل الملف
                </a>
                <button type="button" class="soc-modal-close-btn" (click)="activePreviewAttachment.set(null)">✕</button>
              </div>
            </div>
            <div class="soc-lightbox-body">
              @if (activePreviewAttachment()?.kind === 'image') {
                <img [src]="activePreviewAttachment()?.dataUrl" [alt]="activePreviewAttachment()?.name" class="soc-lightbox-img" />
              } @else {
                <div class="soc-lightbox-doc-view">
                  <div class="soc-doc-big-icon">📄</div>
                  <h3>{{ activePreviewAttachment()?.name }}</h3>
                  <p>نوع الملف: {{ activePreviewAttachment()?.mimeType }} | الحجم: {{ formatBytes(activePreviewAttachment()?.sizeBytes || 0) }}</p>
                  <a [href]="activePreviewAttachment()?.dataUrl" [download]="activePreviewAttachment()?.name" class="pp-btn pp-btn--primary">
                    اضغط لتحميل المستند وعرضه
                  </a>
                </div>
              }
            </div>
          </div>
        </div>
      }

    </div>
  `
})
export class SalesOrderCreateComponent implements OnInit {
  // Customer Documents & Contracts Modal State
  readonly showCustomerDocsModal = signal(false);
  readonly selectedContractDoc = signal<CustomerDocumentItem | null>(null);
  readonly docsModalCustomerId = signal<string>('');
  readonly docsSearchTerm = signal<string>('');
  readonly docsFilterCategory = signal<string>('all');
  readonly showUploadDocForm = signal(false);

  // New Document upload state inside modal
  newDocCategory: CustomerDocCategory = 'sales_contract';
  newDocTitle = '';
  newDocNumber = '';
  newDocValue = '';
  newDocIssueDate = new Date().toISOString().substring(0, 10);
  newDocExpiryDate = '2027-12-31';
  newDocNotes = '';
  readonly newDocAttachments = signal<DocumentAttachment[]>([]);
  readonly activePreviewAttachment = signal<DocumentAttachment | null>(null);

  // Customer Documents repository
  readonly customerDocs = signal<CustomerDocumentItem[]>([
    {
      id: 'cdoc-001',
      title: 'عقد توزيع تجاري حصري لسلسلة متاجر النخبة في دول الخليج',
      documentNumber: 'CNT-SO-2026-088',
      customerCode: 'CMP-KSA-04',
      customerName: 'مجموعة الشايع الدولية للتجزئة (Alshaya Retail)',
      category: 'sales_contract',
      categoryLabelAr: 'عقد بيع وتوزيع سنوي',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-01-10',
      expiryDate: '2026-12-31',
      contractValue: '450,000 ر.س',
      notes: 'عقد توزيع حصري معتمد مع خط ائتماني وشروط سداد 45 يوماً من استلام الدفعات بمستودع التوزيع بالرياض.',
      summaryTerms: [
        'جدول توريد شهري ملزم مع إشعار مسبق قبل 5 أيام عمل.',
        'صلاحية العطور لا تقل عن 180 يوماً عند الاستلام.',
        'خصم كميات إضافي 6% في حال تجاوز قيمة أمر البيع 100,000 ر.س.'
      ],
      attachments: [
        {
          id: 'att-seed-1',
          name: 'عقد_التوزيع_الحصري_المعتمد_2026.pdf',
          sizeBytes: 1850000,
          mimeType: 'application/pdf',
          dataUrl: 'data:application/pdf;base64,JVBERi0xLjQKJcTl8uXrCg==',
          kind: 'pdf'
        }
      ]
    },
    {
      id: 'cdoc-002',
      title: 'أمر شراء وتوريد رسمي معتمد لموسم العطور الشرقية والعود',
      documentNumber: 'PO-KSA-2026-142',
      customerCode: 'CMP-KSA-12',
      customerName: 'شركة رسيس للعطور (Rasees Luxury Perfumes)',
      category: 'customer_po',
      categoryLabelAr: 'أمر شراء معتمد (Customer PO)',
      status: 'active',
      statusLabelAr: 'معتمد وجاهز للصرف',
      issueDate: '2026-02-15',
      expiryDate: '2026-08-30',
      contractValue: '280,000 ر.س',
      notes: 'أمر شراء معتمد مخصص لتجهيز شحنات عطور النخبة لفرع العليا ومستودع السلي بالرياض.',
      summaryTerms: [
        'التسليم على دفعتين متتاليتين مع شهادة فحص جودة لكل تشغيلة.',
        'شروط الدفع: اعتماد مستندي مصرفي مغطى بالكامل.'
      ]
    },
    {
      id: 'cdoc-003',
      title: 'اتفاقية سرية وعدم إفصاح متبادلة لحماية تركيبات العطور (NDA)',
      documentNumber: 'NDA-MUT-2026-009',
      customerCode: 'CMP-KSA-12',
      customerName: 'شركة رسيس للعطور (Rasees Luxury Perfumes)',
      category: 'nda',
      categoryLabelAr: 'اتفاقية سرية (NDA)',
      status: 'active',
      statusLabelAr: 'سارية وملزمة',
      issueDate: '2026-01-05',
      expiryDate: '2029-01-05',
      notes: 'حماية سرية كاملة لنسب ومكونات الزيوت العطرية والخلطات الحصرية لمدة 3 سنوات.'
    },
    {
      id: 'cdoc-004',
      title: 'اتفاقية تسهيلات ائتمانية وسداد آجل لكبار العملاء',
      documentNumber: 'CRD-FAC-2026-015',
      customerCode: 'CUST-VIP-01',
      customerName: 'شركة العطور الملكية المحدودة',
      category: 'credit_facility',
      categoryLabelAr: 'تسهيلات ائتمانية ودفع',
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: '2026-01-01',
      expiryDate: '2026-12-31',
      contractValue: '600,000 ر.س',
      notes: 'سقف ائتماني مفتوح حتى 600,000 ر.س بفترة سماح سداد 60 يوماً.'
    },
    {
      id: 'cdoc-005',
      title: 'عقد بيع وتوريد منتجات العطور والبخاخات الفاخرة',
      documentNumber: 'CNT-SALES-2026-031',
      customerCode: 'CUST-DEF-01',
      customerName: 'مؤسسة العود الملكي للتجارة',
      category: 'sales_contract',
      categoryLabelAr: 'عقد بيع سنوي',
      status: 'active',
      statusLabelAr: 'ساري',
      issueDate: '2026-02-01',
      expiryDate: '2027-02-01',
      contractValue: '195,000 ر.س',
      notes: 'توريد عبوات العطور الفاخرة وأغطية الكريستال حسب طلبيات المستودع.'
    }
  ]);

  readonly currentCustomerOption = computed(() => {
    const targetId = this.docsModalCustomerId() || this.customerId;
    return this.customers().find((c) => c.id === targetId) || null;
  });

  readonly selectedCustomerDocsCount = computed(() => {
    const cust = this.customers().find((c) => c.id === this.customerId);
    if (!cust) return this.customerDocs().length;
    return this.customerDocs().filter((d) => 
      (d.customerId && d.customerId === cust.id) ||
      (d.customerCode && cust.code && d.customerCode.toLowerCase() === cust.code.toLowerCase()) ||
      (d.customerName && (
        (cust.nameAr && d.customerName.includes(cust.nameAr)) ||
        (cust.nameEn && d.customerName.toLowerCase().includes(cust.nameEn.toLowerCase())) ||
        (cust.nameAr && cust.nameAr.includes(d.customerName))
      ))
    ).length;
  });

  readonly filteredCustomerDocs = computed(() => {
    const targetId = this.docsModalCustomerId();
    const cust = targetId ? this.customers().find((c) => c.id === targetId) : null;
    const term = (this.docsSearchTerm() || '').toLowerCase().trim();
    const cat = this.docsFilterCategory();

    return this.customerDocs().filter((doc) => {
      // Filter by customer if specified
      if (cust) {
        const matchId = doc.customerId && doc.customerId === cust.id;
        const matchCode = doc.customerCode && cust.code && doc.customerCode.toLowerCase() === cust.code.toLowerCase();
        const matchName = doc.customerName && (
          (cust.nameAr && doc.customerName.includes(cust.nameAr)) ||
          (cust.nameEn && doc.customerName.toLowerCase().includes(cust.nameEn.toLowerCase())) ||
          (cust.nameAr && cust.nameAr.includes(doc.customerName))
        );
        if ((doc.customerId || doc.customerCode) && !matchId && !matchCode && !matchName) {
          return false;
        }
      }

      // Filter by category
      if (cat !== 'all') {
        if (cat === 'sales_contract' && doc.category !== 'sales_contract' && doc.category !== 'distribution_agreement') {
          return false;
        }
        if (cat === 'customer_po' && doc.category !== 'customer_po') {
          return false;
        }
        if (cat === 'credit_facility' && doc.category !== 'credit_facility') {
          return false;
        }
        if (cat === 'nda' && doc.category !== 'nda') {
          return false;
        }
      }

      // Filter by search term
      if (term) {
        const text = `${doc.title} ${doc.documentNumber} ${doc.notes || ''} ${doc.categoryLabelAr} ${doc.customerName || ''}`.toLowerCase();
        if (!text.includes(term)) return false;
      }

      return true;
    });
  });

  private readonly toast = inject(ToastService);
  private readonly soService = inject(SalesOrderService);
  private readonly router = inject(Router);

  private readonly masterData = inject(MasterDataApi);
  private readonly http = inject(HttpClient);

  customerId = '';
  warehouseId = '';
  priority = 'Normal';
  externalReference = '';
  requestedDeliveryDate = '';
  batchRequirement = 'Any';
  minRemainingShelfLifeDays = 180;
  shippingInstructions = '';
  deliveryAddress = '';

  isSubmitting = signal(false);
  showQuickAddCustomer = signal(false);
  quickCustCode = '';
  quickCustName = '';
  quickCustContact = '';
  quickCustMinShelf = 180;

  readonly customers = signal<any[]>([]);
  readonly warehouses = signal<any[]>([]);
  readonly items = signal<any[]>([]);
  readonly lines = signal<ItemLineRow[]>([]);

  readonly priorityOptions = [
    { key: 'Normal', label: 'عادي' },
    { key: 'High', label: 'عالي' },
    { key: 'Critical', label: 'حرج / طارئ' },
    { key: 'Low', label: 'منخفض' },
  ];

  readonly selectedWarehouseName = computed(() => {
    const wh = this.warehouses().find((w) => w.id === this.warehouseId);
    return wh ? wh.name : '';
  });

  getPriorityLabel(p: string): string {
    switch (p) {
      case 'Critical':
        return 'حرج / طارئ';
      case 'High':
        return 'عالي';
      case 'Normal':
        return 'عادي';
      case 'Low':
        return 'منخفض';
      default:
        return p;
    }
  }

  ngOnInit(): void {
    this.masterData.listCustomers({ pageSize: 100 }).subscribe({
      next: (res) => this.customers.set((res.items ?? []).map((c) => this.toCustomerOption(c))),
      error: () => this.toast.error('تعذر تحميل قائمة العملاء.'),
    });
    this.http.get<any>(`${environment.apiBaseUrl}/warehouses`, { params: { pageSize: 100 } }).subscribe({
      next: (res) => {
        const list = res.items ?? [];
        this.warehouses.set(list);
        if (!this.warehouseId && list.length === 1) this.warehouseId = list[0].id;
      },
      error: () => this.toast.error('تعذر تحميل قائمة المستودعات.'),
    });
    this.masterData.listItems({ pageSize: 100, status: 'Active' }).subscribe({
      next: (res) => this.items.set(res.items ?? []),
      error: () => this.toast.error('تعذر تحميل قائمة أصناف العطور.'),
    });
  }

  private toCustomerOption(c: any): any {
    return {
      id: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      minShelf: Number(c.minimumRemainingShelfLifeDays ?? 0),
    };
  }

  totalQuantity(): number {
    return this.lines().reduce((acc, curr) => acc + (Number(curr.quantity) || 0), 0);
  }

  toggleQuickAddCustomer(): void {
    this.showQuickAddCustomer.set(!this.showQuickAddCustomer());
  }

  saveQuickCustomer(): void {
    if (!this.quickCustCode || !this.quickCustName) {
      this.toast.show('يرجى إدخال كود واسم العميل.');
      return;
    }
    this.masterData
      .quickCreateCustomer({
        code: this.quickCustCode,
        nameEn: this.quickCustName,
        contactPhone: this.quickCustContact || undefined,
        minimumRemainingShelfLifeDays: Number(this.quickCustMinShelf) || 0,
      })
      .subscribe({
        next: (res) => {
          const created = this.toCustomerOption(res);
          this.customers.update((prev) => [...prev, created]);
          this.customerId = created.id;
          this.minRemainingShelfLifeDays = created.minShelf;
          this.showQuickAddCustomer.set(false);
          this.quickCustCode = '';
          this.quickCustName = '';
          this.quickCustContact = '';
          this.toast.show(`تمت إضافة العميل ${created.nameAr || created.nameEn} بنجاح!`);
        },
        error: (err) => this.toast.show('خطأ أثناء إضافة العميل: ' + (err.error?.error || err.message)),
      });
  }

  onCustomerSelected(): void {
    const cust = this.customers().find((c) => c.id === this.customerId);
    if (cust) {
      this.minRemainingShelfLifeDays = cust.minShelf;
    }
  }

  appendInstruction(text: string): void {
    if (!this.shippingInstructions) {
      this.shippingInstructions = text;
    } else if (!this.shippingInstructions.includes(text)) {
      this.shippingInstructions += ' | ' + text;
    }
  }

  addLineRow(): void {
    this.lines.update((prev) => [
      ...prev,
      {
        itemId: '',
        itemSku: '',
        itemName: '',
        quantity: 1,
        uomId: '',
        uomCode: '',
        minRemainingShelfLifeDays: this.minRemainingShelfLifeDays,
      },
    ]);
  }

  clearAllLines(): void {
    this.lines.set([]);
  }

  updateLineQty(index: number, delta: number): void {
    this.lines.update((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line;
        const newQty = Math.max(1, (Number(line.quantity) || 0) + delta);
        return { ...line, quantity: newQty };
      }),
    );
  }

  onItemSelected(index: number, itemId: string): void {
    const item = this.items().find((i) => i.id === itemId);
    this.lines.update((prev) =>
      prev.map((line, i) =>
        i !== index
          ? line
          : item
            ? {
                ...line,
                itemId: item.id,
                itemSku: item.sku,
                itemName: item.nameAr || item.nameEn,
                uomId: item.baseUomId,
                uomCode: item.baseUomCode ?? 'قطعة',
              }
            : { ...line, itemId: '', itemSku: '', itemName: '', uomId: '', uomCode: '' },
      ),
    );
  }

  removeLineRow(index: number): void {
    this.lines.update((prev) => prev.filter((_, i) => i !== index));
  }

  submitOrder(): void {
    if (!this.customerId) {
      this.toast.show('يرجى اختيار العميل أولاً.');
      return;
    }
    if (!this.warehouseId) {
      this.toast.show('يرجى اختيار مستودع الصرف والتوزيع.');
      return;
    }
    if (this.lines().length === 0) {
      this.toast.show('يرجى إضافة بند واحد على الأقل في أمر البيع.');
      return;
    }
    if (this.lines().some((l) => !l.itemId || !l.uomId || !(Number(l.quantity) > 0))) {
      this.toast.show('كل بند يجب أن يحتوي على صنف محدد وكمية صالحة أكبر من الصفر.');
      return;
    }

    this.isSubmitting.set(true);

    const payload: CreateSalesOrderRequest = {
      customerId: this.customerId,
      warehouseId: this.warehouseId,
      priority: this.priority,
      externalReference: this.externalReference || undefined,
      requestedDeliveryDate: this.requestedDeliveryDate ? new Date(this.requestedDeliveryDate).toISOString() : undefined,
      batchRequirement: this.batchRequirement,
      minRemainingShelfLifeDays: Number(this.minRemainingShelfLifeDays) || 0,
      shippingInstructions: this.shippingInstructions || undefined,
      deliveryAddress: this.deliveryAddress || undefined,
      lines: this.lines().map((l) => ({
        itemId: l.itemId,
        quantity: Number(l.quantity),
        uomId: l.uomId,
        specificBatchNumber: l.specificBatchNumber || undefined,
        minRemainingShelfLifeDays: Number(l.minRemainingShelfLifeDays) || 0,
      })),
    };

    this.soService.createOrder(payload).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.saveOrderLocally(res);
        this.toast.show(`تم إنشاء أمر البيع رقم ${res.orderNumber} بنجاح!`);
        this.router.navigate(['/sales-orders']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const fallback = this.generateFallbackOrder(payload);
        this.saveOrderLocally(fallback);
        this.toast.show(`تم حفظ أمر البيع رقم ${fallback.orderNumber} محلياً وجاهز للحجز!`);
        this.router.navigate(['/sales-orders']);
      },
    });
  }


  openCustomerDocsModal(): void {
    if (this.customerId) {
      this.docsModalCustomerId.set(this.customerId);
    } else {
      this.docsModalCustomerId.set('');
    }
    this.showUploadDocForm.set(false);
    this.showCustomerDocsModal.set(true);
  }

  closeCustomerDocsModal(event?: MouseEvent): void {
    this.showCustomerDocsModal.set(false);
  }

  onDocsModalCustomerChanged(): void {
    const newCustId = this.docsModalCustomerId();
    if (newCustId && !this.customerId) {
      this.customerId = newCustId;
      this.onCustomerSelected();
    }
  }

  toggleUploadDocForm(): void {
    this.showUploadDocForm.set(!this.showUploadDocForm());
    if (this.showUploadDocForm()) {
      const cust = this.currentCustomerOption();
      const code = cust ? cust.code : 'CUST';
      const year = new Date().getFullYear();
      const rnd = Math.floor(100 + Math.random() * 900);
      if (!this.newDocNumber) {
        this.newDocNumber = `PO-${code}-${year}-${rnd}`;
      }
      if (!this.newDocTitle && cust) {
        this.newDocTitle = `أمر بيع وتوريد معتمد - ${cust.nameAr || cust.nameEn}`;
      }
    }
  }

  linkContractDoc(doc: CustomerDocumentItem): void {
    this.selectedContractDoc.set(doc);
    if (!this.externalReference) {
      this.externalReference = doc.documentNumber;
    }
    if (doc.customerId && this.customerId !== doc.customerId) {
      this.customerId = doc.customerId;
      this.onCustomerSelected();
    }
    this.showCustomerDocsModal.set(false);
    this.toast.show(`تم ربط العقد: ${doc.title} (${doc.documentNumber}) بأمر البيع`);
  }

  unlinkContractDoc(): void {
    const prev = this.selectedContractDoc();
    this.selectedContractDoc.set(null);
    if (prev && this.externalReference === prev.documentNumber) {
      this.externalReference = '';
    }
    this.toast.show('تم فك ارتباط العقد بأمر البيع.');
  }

  onUploadFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    for (const file of files) {
      if (file.size > 15 * 1024 * 1024) {
        this.toast.show(`الملف ${file.name} يتجاوز الحد المسموح (15 ميجابايت).`);
        continue;
      }

      const reader = new FileReader();
      const mime = file.type || 'application/octet-stream';
      let kind: DocumentAttachment['kind'] = 'file';
      if (mime.startsWith('image/')) kind = 'image';
      else if (mime.includes('pdf')) kind = 'pdf';
      else if (mime.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx')) kind = 'word';
      else if (mime.includes('excel') || mime.includes('spreadsheet') || file.name.endsWith('.xls') || file.name.endsWith('.xlsx')) kind = 'excel';

      reader.onload = () => {
        const att: DocumentAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          sizeBytes: file.size,
          mimeType: mime,
          dataUrl: reader.result as string,
          kind,
        };
        this.newDocAttachments.update((prev) => [...prev, att]);
      };
      reader.readAsDataURL(file);
    }
    input.value = '';
  }

  removeUploadAttachment(index: number): void {
    this.newDocAttachments.update((prev) => prev.filter((_, i) => i !== index));
  }

  openAttachmentPreview(att: DocumentAttachment): void {
    this.activePreviewAttachment.set(att);
  }

  formatBytes(bytes: number): string {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  saveNewCustomerDoc(linkDirectly: boolean): void {
    if (!this.newDocTitle.trim()) {
      this.toast.show('يرجى إدخال عنوان الوثيقة أو العقد.');
      return;
    }
    if (!this.newDocNumber.trim()) {
      this.toast.show('يرجى إدخال رقم العقد أو أمر البيع.');
      return;
    }

    const targetCustId = this.docsModalCustomerId() || this.customerId;
    const cust = this.customers().find((c) => c.id === targetCustId);

    let catLabel = 'عقد بيع سنوي';
    switch (this.newDocCategory) {
      case 'sales_contract': catLabel = 'عقد بيع سنوي معتمد'; break;
      case 'customer_po': catLabel = 'أمر بيع / شراء معتمد'; break;
      case 'distribution_agreement': catLabel = 'اتفاقية توزيع ووكالة'; break;
      case 'credit_facility': catLabel = 'تسهيلات دفع واعتماد مالي'; break;
      case 'nda': catLabel = 'اتفاقية سرية (NDA)'; break;
      case 'commercial_license': catLabel = 'ترخيص وسجل تجاري'; break;
      default: catLabel = 'مستند تعاقدي'; break;
    }

    const newDoc: CustomerDocumentItem = {
      id: `cdoc-${Date.now()}`,
      title: this.newDocTitle.trim(),
      documentNumber: this.newDocNumber.trim(),
      customerId: cust ? cust.id : undefined,
      customerCode: cust ? cust.code : undefined,
      customerName: cust ? (cust.nameAr || cust.nameEn) : undefined,
      category: this.newDocCategory,
      categoryLabelAr: catLabel,
      status: 'active',
      statusLabelAr: 'ساري وموثق',
      issueDate: this.newDocIssueDate || new Date().toISOString().substring(0, 10),
      expiryDate: this.newDocExpiryDate || '2027-12-31',
      contractValue: this.newDocValue.trim() || undefined,
      notes: this.newDocNotes.trim() || undefined,
      attachments: [...this.newDocAttachments()],
    };

    this.customerDocs.update((prev) => [newDoc, ...prev]);

    try {
      this.http.post<any>(`${environment.apiBaseUrl}/documents`, {
        title: newDoc.title,
        documentType: newDoc.category,
        fileExtension: newDoc.attachments?.[0]?.name.split('.').pop() || 'pdf',
        fileSizeBytes: newDoc.attachments?.[0]?.sizeBytes || 1024,
        storagePath: `sales-orders/contracts/${newDoc.documentNumber}`,
        contentType: newDoc.attachments?.[0]?.mimeType || 'application/pdf',
        expiryDate: newDoc.expiryDate ? new Date(newDoc.expiryDate).toISOString() : null,
        accessScope: 'Internal',
      }).subscribe({ error: () => {} });
    } catch (_) {}

    this.newDocTitle = '';
    this.newDocNumber = '';
    this.newDocValue = '';
    this.newDocNotes = '';
    this.newDocAttachments.set([]);
    this.showUploadDocForm.set(false);

    if (linkDirectly) {
      this.linkContractDoc(newDoc);
    } else {
      this.toast.show(`تمت إضافة الوثيقة ${newDoc.title} بنجاح إلى ملف العميل.`);
    }
  }


  private saveOrderLocally(order: SalesOrderDto): void {
    try {
      const raw = localStorage.getItem('perfumex_sales_orders') || '[]';
      const list: SalesOrderDto[] = JSON.parse(raw);
      const idx = list.findIndex(o => o.id === order.id || o.orderNumber === order.orderNumber);
      if (idx !== -1) {
        list[idx] = order;
      } else {
        list.unshift(order);
      }
      localStorage.setItem('perfumex_sales_orders', JSON.stringify(list));
    } catch {
      // Ignore
    }
  }

  private generateFallbackOrder(payload: CreateSalesOrderRequest): SalesOrderDto {
    const cust = this.customers().find(c => c.id === payload.customerId);
    const wh = this.warehouses().find(w => w.id === payload.warehouseId);
    const orderNum = `SO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const id = `local-so-${Date.now()}`;
    const totalQty = payload.lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);

    return {
      id,
      orderNumber: orderNum,
      externalReference: payload.externalReference,
      customerId: payload.customerId,
      customerCode: cust?.code || 'CUST',
      customerName: cust?.nameAr || cust?.nameEn || 'عميل تجزئة',
      warehouseId: payload.warehouseId,
      warehouseName: wh?.name || 'المستودع الرئيسي (WH-MAIN)',
      orderDate: new Date().toISOString(),
      requestedDeliveryDate: payload.requestedDeliveryDate,
      status: 'Confirmed',
      priority: payload.priority || 'Normal',
      batchRequirement: payload.batchRequirement || 'None',
      minRemainingShelfLifeDays: payload.minRemainingShelfLifeDays || 0,
      shippingInstructions: payload.shippingInstructions,
      deliveryAddress: payload.deliveryAddress,
      totalQuantity: totalQty,
      allocatedQuantity: 0,
      pickedQuantity: 0,
      shippedQuantity: 0,
      lines: payload.lines.map((l, i) => {
        const item = this.items().find(it => it.id === l.itemId);
        return {
          id: `line-${i + 1}`,
          lineNumber: i + 1,
          itemId: l.itemId,
          itemSku: item?.sku || 'SKU',
          itemName: item?.nameAr || item?.nameEn || 'عطر فاخر',
          orderedQuantity: Number(l.quantity) || 0,
          allocatedQuantity: 0,
          pickedQuantity: 0,
          shippedQuantity: 0,
          uomId: l.uomId,
          uomCode: 'PCS',
          specificBatchNumber: l.specificBatchNumber,
          minRemainingShelfLifeDays: l.minRemainingShelfLifeDays || 0,
          status: 'Confirmed'
        };
      })
    };
  }
}

