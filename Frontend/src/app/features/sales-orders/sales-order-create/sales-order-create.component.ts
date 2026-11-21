import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { CreateSalesOrderRequest, SalesOrderService } from '../services/sales-order.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { environment } from '../../../../environments/environment';
import { MasterDataApi } from '../../master-data/master-data.api';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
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
`;

@Component({
  selector: 'app-sales-order-create',
  standalone: true,
  imports: [CommonModule, TranslatePipe, FormsModule, MatButtonModule, RouterLink],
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
    </div>
  `
})
export class SalesOrderCreateComponent implements OnInit {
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
        this.toast.show(`تم إنشاء أمر البيع رقم ${res.orderNumber} بنجاح!`);
        this.router.navigate(['/sales-orders']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.toast.show('خطأ أثناء إنشاء أمر البيع: ' + (err.error?.detail || err.message));
      },
    });
  }
}

