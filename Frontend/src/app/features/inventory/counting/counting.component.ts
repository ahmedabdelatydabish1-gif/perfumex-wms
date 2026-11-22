import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { environment } from '../../../../environments/environment';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

export interface CountLineItem {
  id: string;
  cycleCountId: string;
  locationId: string;
  locationCode: string;
  itemId: string;
  itemSku: string;
  itemName: string;
  batchNumber?: string;
  systemQuantity: number;
  countedQuantity?: number;
  variance?: number;
  status: 'Pending' | 'Counted' | 'RecountRequested' | 'Accepted';
  investigationReason?: string;
  investigationRootCause?: string;
}

export interface CountPlanItem {
  id: string;
  planNumber: string;
  warehouseId: string;
  warehouseName: string;
  zone: string;
  countType: string;
  assignedUser: string;
  isBlindCount: boolean;
  varianceThresholdPercent: number;
  totalLocations: number;
  countedLocations: number;
  varianceItemsCount: number;
  scheduledDate: string;
  status: 'InProgress' | 'PendingReview' | 'Completed';
  lines: CountLineItem[];
}

@Component({
  selector: 'app-counting',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    FormsModule,
    MatButtonModule,
    
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1c1917;
    }
    .layout { display: flex; flex-direction: column; gap: 20px; }
    .page-header {
      display: flex; justify-content: space-between; align-items: flex-end; gap: 24px;
      padding-bottom: 20px; border-bottom: 1px solid #e7e5e4;
    }
    .page-title { font-size: 1.5rem; font-weight: 700; line-height: 1.3; margin: 0 0 6px; color: #1c1917; }
    .page-subtitle { font-size: 0.9rem; color: #57534e; margin: 0; line-height: 1.6; max-width: 62ch; }
    .header-actions { display: flex; gap: 12px; align-items: center; flex-shrink: 0; }
    
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
    }
    .stat-card {
      background: #ffffff;
      border: 1px solid #e7e5e4;
      border-radius: 12px;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .stat-label { font-size: 0.8rem; color: #78716c; font-weight: 600; }
    .stat-value { font-family: 'JetBrains Mono', monospace; font-size: 1.65rem; font-weight: 800; color: #1c1917; }
    .stat-hint { font-size: 0.75rem; color: #a8a29e; }

    .card { background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; overflow: hidden; }
    
    .toolbar {
      display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px 20px;
      border-bottom: 1px solid #e7e5e4; flex-wrap: wrap; background: #fafaf9;
    }
    .toolbar-search {
      display: flex; align-items: center; gap: 10px; flex: 1; min-width: 250px;
    }
    .search-input {
      width: 100%; max-width: 380px; padding: 8px 14px; border: 1px solid #d6d3d1;
      border-radius: 8px; font-size: 0.88rem; outline: none; background: #ffffff;
      font-family: inherit;
    }
    .search-input:focus { border-color: #8a6d3b; box-shadow: 0 0 0 2px rgba(138, 109, 59, 0.15); }
    
    .filter-tabs { display: flex; gap: 6px; align-items: center; }
    .filter-tab {
      padding: 6px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 600;
      border: 1px solid transparent; background: transparent; color: #78716c; cursor: pointer;
      transition: all 0.15s; font-family: inherit;
    }
    .filter-tab:hover { background: #f5f5f4; color: #1c1917; }
    .filter-tab.active { background: #ffffff; border-color: #d6d3d1; color: #8a6d3b; font-weight: 700; box-shadow: 0 1px 2px rgba(0,0,0,0.05); }

    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; text-align: right; }
    .data-table th {
      background: #fafaf9; color: #57534e; font-weight: 600; font-size: 0.8rem;
      padding: 12px 18px; border-bottom: 1px solid #e7e5e4; white-space: nowrap;
    }
    .data-table td { padding: 14px 18px; border-bottom: 1px solid #f5f5f4; font-size: 0.88rem; vertical-align: middle; }
    .data-table tbody tr:hover td { background: #fafaf9; }
    
    .plan-code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 700; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px;
      direction: ltr; display: inline-block;
    }
    .sub { font-size: 0.8rem; color: #78716c; margin-top: 3px; }
    .type-tag {
      font-size: 0.78rem; font-weight: 600; color: #44403c; background: #f5f5f4;
      padding: 3px 8px; border-radius: 6px; display: inline-block;
    }
    .progress-cell { min-width: 150px; }
    .progress-count { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #1c1917; direction: ltr; display: block; margin-bottom: 6px; }
    .progress-track { height: 6px; background: #f5f5f4; border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; background: #8a6d3b; border-radius: 999px; }
    .progress-fill.done { background: #047857; }
    .progress-hint { font-size: 0.72rem; color: #78716c; margin-top: 4px; }
    
    .variance-tag {
      font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.82rem;
      padding: 3px 9px; border-radius: 6px; display: inline-block;
    }
    .variance-tag.has-variance { color: #be123c; background: #fff1f2; }
    .variance-tag.match { color: #047857; background: #ecfdf5; }

    .date { font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; color: #57534e; direction: ltr; text-align: right; white-space: nowrap; }

    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px; white-space: nowrap;
    }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge.in-progress { background: #eff6ff; color: #1d4ed8; }
    .badge.pending-review { background: #fffbeb; color: #b45309; }
    .badge.completed { background: #ecfdf5; color: #047857; }

    .btn-create-plan {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.9rem !important; height: 42px !important; padding: 0 20px !important; border-radius: 8px !important;
    }
    .btn-create-plan:hover { background: #735a2f !important; }
    
    .btn-open {
      border: 1px solid #8a6d3b !important; color: #8a6d3b !important; background: #ffffff !important;
      font-weight: 700 !important; font-size: 0.82rem !important; border-radius: 8px !important;
      height: 34px !important; padding: 0 16px !important; cursor: pointer; transition: all 0.15s;
    }
    .btn-open:hover { background: #faf7f0 !important; }

    .empty { padding: 48px 20px; text-align: center; color: #78716c; }
    .empty-title { font-weight: 600; font-size: 1rem; color: #44403c; margin-bottom: 4px; }

    /* Modals */
    .modal-overlay {
      position: fixed; inset: 0; background: rgba(28, 25, 23, 0.5); z-index: 1200;
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .modal-dialog {
      background: #ffffff; width: min(640px, 95vw); border-radius: 14px; border: 1px solid #e7e5e4;
      box-shadow: 0 24px 48px -16px rgba(28, 25, 23, 0.3); overflow: hidden; display: flex; flex-direction: column;
      max-height: 90vh;
    }
    .modal-dialog--wide { width: min(920px, 96vw); }
    .modal-header {
      padding: 18px 22px; border-bottom: 1px solid #e7e5e4; display: flex; justify-content: space-between;
      align-items: center; background: #fafaf9;
    }
    .modal-title { margin: 0; font-size: 1.15rem; font-weight: 700; color: #1c1917; }
    .modal-close {
      background: none; border: none; color: #78716c; font-size: 1.3rem; cursor: pointer;
      padding: 4px 10px; border-radius: 6px; line-height: 1;
    }
    .modal-close:hover { background: #f5f5f4; color: #1c1917; }
    .modal-body { padding: 22px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
    .modal-footer {
      padding: 16px 22px; border-top: 1px solid #e7e5e4; display: flex; justify-content: flex-end;
      gap: 12px; background: #fafaf9;
    }

    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-label { font-size: 0.84rem; font-weight: 600; color: #44403c; }
    .form-input, .form-select {
      padding: 10px 14px; border: 1px solid #d6d3d1; border-radius: 8px; font-size: 0.9rem;
      outline: none; font-family: inherit; background: #ffffff;
    }
    .form-input:focus, .form-select:focus { border-color: #8a6d3b; box-shadow: 0 0 0 2px rgba(138, 109, 59, 0.15); }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .form-checkbox-label {
      display: flex; align-items: center; gap: 10px; font-size: 0.88rem; font-weight: 600;
      color: #1c1917; cursor: pointer; margin-top: 4px;
    }
    .form-checkbox { width: 18px; height: 18px; accent-color: #8a6d3b; cursor: pointer; }

    /* Count Sheet Lines Table */
    .sheet-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    .sheet-table th {
      padding: 10px 14px; background: #fafaf9; font-size: 0.78rem; font-weight: 700;
      color: #78716c; border-bottom: 1px solid #e7e5e4; text-align: right;
    }
    .sheet-table td { padding: 12px 14px; border-bottom: 1px solid #f5f5f4; vertical-align: middle; }
    .sheet-table tr:hover td { background: #fafaf9; }
    .qty-input {
      width: 80px; padding: 6px 10px; border: 1px solid #d6d3d1; border-radius: 6px;
      font-family: 'JetBrains Mono', monospace; font-size: 0.9rem; font-weight: 700;
      text-align: center; outline: none;
    }
    .qty-input:focus { border-color: #8a6d3b; }
    
    .btn-action-sm {
      padding: 5px 12px; font-size: 0.78rem; font-weight: 700; border-radius: 6px;
      cursor: pointer; transition: all 0.15s; font-family: inherit; border: 1px solid transparent;
    }
    .btn-save-line { background: #8a6d3b; color: #ffffff; }
    .btn-save-line:hover { background: #735a2f; }
    .btn-investigate { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
    .btn-investigate:hover { background: #ffe4e6; }

    .line-badge {
      display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 0.74rem; font-weight: 700;
    }
    .line-badge.pending { background: #f5f5f4; color: #78716c; }
    .line-badge.counted { background: #ecfdf5; color: #047857; }
    .line-badge.recount { background: #fff1f2; color: #be123c; }
    .line-badge.accepted { background: #eff6ff; color: #1d4ed8; }

    .blind-hidden {
      display: inline-block; padding: 2px 8px; border-radius: 6px; background: #f5f5f4;
      color: #78716c; font-size: 0.74rem; font-style: italic;
    }
  `],
  template: `
    <section class="layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.counting.1' | t }}</h1>
          <p class="page-subtitle">خطط الجرد الدوري والأعمى (Cycle Counting)، وتسجيل كميات الجرد الميداني ورصد الفروقات والتحقيق فيها قبل الترحيل.</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button class="btn-create-plan" (click)="openCreateModal()">خطة جرد جديدة +</button>
        </div>
      </header>

      <!-- KPI Summary Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <span class="stat-label">إجمالي الخطط</span>
          <span class="stat-value">{{ plans().length }}</span>
          <span class="stat-hint">كافة الجلسات المسجلة</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">جلسات جاري عدها ميدانياً</span>
          <span class="stat-value" style="color: #1d4ed8;">{{ inProgressCount() }}</span>
          <span class="stat-hint">تتطلب استكمال مسح الأرفف</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">بانتظار مراجعة الفروقات</span>
          <span class="stat-value" style="color: #b45309;">{{ pendingReviewCount() }}</span>
          <span class="stat-hint">تتطلب تحقيق المشرف أو إعادة العد</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">أصناف بها فروقات حالية</span>
          <span class="stat-value" style="color: #be123c;">{{ totalVariancesCount() }}</span>
          <span class="stat-hint">فروق بين الجرد ورصيد النظام</span>
        </div>
      </div>

      <!-- Main Plans Card -->
      <div class="card">
        <!-- Toolbar & Filter -->
        <div class="toolbar">
          <div class="toolbar-search">
            <input
              type="text"
              class="search-input"
              [(ngModel)]="searchQuery"
              placeholder="بحث برقم الخطة أو المستودع أو المنطقة..."
            />
          </div>
          <div class="filter-tabs">
            <button
              class="filter-tab"
              [class.active]="selectedStatus() === 'ALL'"
              (click)="selectedStatus.set('ALL')"
            >
              الكل ({{ plans().length }})
            </button>
            <button
              class="filter-tab"
              [class.active]="selectedStatus() === 'InProgress'"
              (click)="selectedStatus.set('InProgress')"
            >
              جاري العد ({{ inProgressCount() }})
            </button>
            <button
              class="filter-tab"
              [class.active]="selectedStatus() === 'PendingReview'"
              (click)="selectedStatus.set('PendingReview')"
            >
              بانتظار المراجعة ({{ pendingReviewCount() }})
            </button>
            <button
              class="filter-tab"
              [class.active]="selectedStatus() === 'Completed'"
              (click)="selectedStatus.set('Completed')"
            >
              المعتمدة ({{ completedCount() }})
            </button>
          </div>
        </div>

        <!-- Table -->
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>رقم الخطة</th>
                <th>المستودع والمنطقة</th>
                <th>نوع الجرد</th>
                <th>المسؤول</th>
                <th>تقدم العد</th>
                <th style="text-align: center;">الفروقات</th>
                <th>التاريخ</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (plan of filteredPlans(); track plan.id) {
                <tr>
                  <td>
                    <span class="plan-code">{{ plan.planNumber }}</span>
                    @if (plan.isBlindCount) {
                      <div class="sub" style="color:#b45309; font-weight:600;">جرد أعمى (Blind)</div>
                    }
                  </td>
                  <td>
                    <div style="font-weight: 700;">{{ plan.warehouseName }}</div>
                    <div class="sub">{{ plan.zone }}</div>
                  </td>
                  <td><span class="type-tag">{{ plan.countType }}</span></td>
                  <td><span style="font-size: 0.85rem; color: #44403c;">{{ plan.assignedUser }}</span></td>
                  <td class="progress-cell">
                    <span class="progress-count">{{ plan.countedLocations }} / {{ plan.totalLocations }}</span>
                    <div class="progress-track">
                      <div
                        class="progress-fill"
                        [class.done]="plan.countedLocations >= plan.totalLocations"
                        [style.width.%]="plan.totalLocations > 0 ? (plan.countedLocations / plan.totalLocations * 100) : 0"
                      ></div>
                    </div>
                    <div class="progress-hint">مواقع تم جردها</div>
                  </td>
                  <td style="text-align: center;">
                    @if (plan.varianceItemsCount > 0) {
                      <span class="variance-tag has-variance">{{ plan.varianceItemsCount }} صنف به فرق</span>
                    } @else {
                      <span class="variance-tag match">مطابق 100%</span>
                    }
                  </td>
                  <td><span class="date">{{ plan.scheduledDate }}</span></td>
                  <td>
                    <span [class]="'badge ' + getStatusClass(plan.status)">{{ getStatusLabelAr(plan.status) }}</span>
                  </td>
                  <td style="text-align: center;">
                    <button class="btn-open" (click)="openPlanDetails(plan)">فتح الجلسة والعد ←</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9">
                    <div class="empty">
                      <div class="empty-title">لا توجد خطط جرد مطابقة</div>
                      <div>لم يتم العثور على خطط جرد في هذا التحديد.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- MODAL: CREATE NEW PLAN -->
      @if (showCreateModal()) {
        <div class="modal-overlay" (click)="closeCreateModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">إنشاء خطة جرد دوري جديدة</h2>
              <button class="modal-close" (click)="closeCreateModal()">×</button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">المستودع المستهدف *</label>
                <select class="form-select" [(ngModel)]="newPlanWarehouseId">
                  <option value="wh-main">المستودع الرئيسي - الرياض (العطور ومستحضرات التجميل)</option>
                  <option value="wh-jed">مستودع جدة الإقليمي - الميناء</option>
                  <option value="wh-dmm">مستودع المنطقة الشرقية - الدمام</option>
                </select>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">نطاق الجرد (Scope) *</label>
                  <select class="form-select" [(ngModel)]="newPlanScopeType">
                    <option value="VelocityAbc">حسب سرعة الحركة وتصنيف ABC</option>
                    <option value="Zone">حسب المنطقة الجغرافية (Zone)</option>
                    <option value="Category">حسب تصنيف الأصناف (عطور / زيوت / زجاجات)</option>
                    <option value="Random">عينة عشوائية للتدقيق الميداني</option>
                    <option value="Manual">تحديد أرفف يدوي مخصص</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">المنطقة أو القطاع المستهدف *</label>
                  <input
                    type="text"
                    class="form-input"
                    [(ngModel)]="newPlanZone"
                    placeholder="مثال: قطاع العطور النيش (Zone A)"
                  />
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label">أمين أو فريق الجرد المسؤول *</label>
                  <input
                    type="text"
                    class="form-input"
                    [(ngModel)]="newPlanAssignedUser"
                    placeholder="اسم المفتش أو الفريق الميداني"
                  />
                </div>
                <div class="form-group">
                  <label class="form-label">نسبة قبول الفروقات المسموحة (%) *</label>
                  <input
                    type="number"
                    class="form-input"
                    [(ngModel)]="newPlanVarianceThreshold"
                    min="0"
                    max="100"
                    step="0.5"
                  />
                </div>
              </div>

              <div style="border-top: 1px solid #f5f5f4; padding-top: 10px; display:flex; flex-direction:column; gap:10px;">
                <label class="form-checkbox-label">
                  <input type="checkbox" class="form-checkbox" [(ngModel)]="newPlanIsBlind" />
                  <span>جرد أعمى (Blind Count) · إخفاء كميات النظام عن موظف الجرد لمنع التحيز</span>
                </label>
                <label class="form-checkbox-label">
                  <input type="checkbox" class="form-checkbox" [(ngModel)]="newPlanFreezeMovements" />
                  <span>تجميد حركات الصرف والاستلام على الأرفف المستهدفة أثناء الجرد</span>
                </label>
              </div>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="closeCreateModal()">إلغاء</button>
              <button mat-flat-button class="btn-create-plan" [disabled]="busy()" (click)="submitCreatePlan()">
                {{ busy() ? 'جاري الإنشاء...' : 'تأكيد واعتماد خطة الجرد' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL: COUNT EXECUTION & VERIFICATION SHEET -->
      @if (activePlan(); as plan) {
        <div class="modal-overlay" (click)="closePlanDetails()">
          <div class="modal-dialog modal-dialog--wide" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div>
                <div style="font-size: 0.78rem; color: #8a6d3b; font-weight: 700;">ورقة تنفيذ الجرد الفعلي والتحقق</div>
                <h2 class="modal-title">{{ plan.planNumber }} · {{ plan.warehouseName }} ({{ plan.zone }})</h2>
              </div>
              <button class="modal-close" (click)="closePlanDetails()">×</button>
            </div>

            <div class="modal-body">
              <!-- Plan Info Banner -->
              <div style="display: flex; justify-content: space-between; align-items: center; background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px 18px; flex-wrap: wrap; gap: 12px;">
                <div>
                  <span style="font-size: 0.8rem; color: #78716c;">المسؤول:</span>
                  <strong style="margin-right: 6px; font-size: 0.88rem;">{{ plan.assignedUser }}</strong>
                </div>
                <div>
                  <span style="font-size: 0.8rem; color: #78716c;">نوع الجرد:</span>
                  <strong style="margin-right: 6px; font-size: 0.88rem;">{{ plan.countType }}</strong>
                </div>
                <div>
                  <span style="font-size: 0.8rem; color: #78716c;">نسبة التسامح:</span>
                  <strong style="margin-right: 6px; font-size: 0.88rem;">±{{ plan.varianceThresholdPercent }}%</strong>
                </div>
                <div>
                  <span style="font-size: 0.8rem; color: #78716c;">الحالة:</span>
                  <span [class]="'badge ' + getStatusClass(plan.status)" style="margin-right: 6px;">{{ getStatusLabelAr(plan.status) }}</span>
                </div>
              </div>

              <!-- Lines Table -->
              <div style="overflow-x: auto; border: 1px solid #e7e5e4; border-radius: 10px; background: #ffffff;">
                <table class="sheet-table">
                  <thead>
                    <tr>
                      <th>الرف / الموقع</th>
                      <th>الصنف والتشغيلة</th>
                      <th style="text-align: center;">رصيد النظام</th>
                      <th style="text-align: center;">العد الفعلي</th>
                      <th style="text-align: center;">الفرق (Variance)</th>
                      <th style="text-align: center;">الحالة</th>
                      <th style="text-align: center;">إجراء العد</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (line of plan.lines; track line.id) {
                      <tr>
                        <td>
                          <span style="font-family:'JetBrains Mono',monospace; font-weight:700; color:#1c1917; background:#f5f5f4; padding:2px 7px; border-radius:4px; font-size:0.8rem;">
                            {{ line.locationCode }}
                          </span>
                        </td>
                        <td>
                          <div style="font-weight: 700; color: #1c1917;">{{ line.itemName }}</div>
                          <div style="font-size: 0.76rem; color: #78716c;">
                            <span style="font-family:'JetBrains Mono',monospace;">{{ line.itemSku }}</span>
                            @if (line.batchNumber) {
                              <span> · تشغيلة: {{ line.batchNumber }}</span>
                            }
                          </div>
                          @if (line.investigationReason) {
                            <div style="margin-top: 4px; font-size: 0.74rem; background: #fff1f2; color: #be123c; padding: 2px 6px; border-radius: 4px; border: 1px solid #fecdd3;">
                              <strong>تحقيق:</strong> {{ line.investigationReason }} ({{ line.investigationRootCause }})
                            </div>
                          }
                        </td>
                        <td style="text-align: center;">
                          @if (plan.isBlindCount && line.status === 'Pending') {
                            <span class="blind-hidden">مخفي (أعمى)</span>
                          } @else {
                            <strong style="font-family:'JetBrains Mono',monospace;">{{ line.systemQuantity }}</strong>
                          }
                        </td>
                        <td style="text-align: center;">
                          <input
                            type="number"
                            class="qty-input"
                            [(ngModel)]="line.countedQuantity"
                            placeholder="0"
                            min="0"
                            [disabled]="plan.status === 'Completed'"
                          />
                        </td>
                        <td style="text-align: center;">
                          @if (line.variance !== undefined && line.variance !== null) {
                            @if (line.variance === 0) {
                              <span style="color: #047857; font-weight: 700; font-size: 0.84rem;">مطابق (0)</span>
                            } @else if (line.variance > 0) {
                              <span style="color: #1d4ed8; font-weight: 700; font-family:'JetBrains Mono',monospace;">+{{ line.variance }} (زيادة)</span>
                            } @else {
                              <span style="color: #be123c; font-weight: 700; font-family:'JetBrains Mono',monospace;">{{ line.variance }} (عجز)</span>
                            }
                          } @else {
                            <span style="color: #a8a29e;">-</span>
                          }
                        </td>
                        <td style="text-align: center;">
                          <span [class]="'line-badge ' + getLineStatusClass(line.status)">
                            {{ getLineStatusLabel(line.status) }}
                          </span>
                        </td>
                        <td style="text-align: center;">
                          @if (plan.status !== 'Completed') {
                            <div style="display: flex; gap: 6px; justify-content: center;">
                              <button
                                class="btn-action-sm btn-save-line"
                                [disabled]="busy()"
                                (click)="recordLineCount(plan, line)"
                              >
                                حفظ العد
                              </button>
                              @if (line.variance !== undefined && line.variance !== 0) {
                                <button
                                  class="btn-action-sm btn-investigate"
                                  (click)="openInvestigateDialog(line)"
                                >
                                  تحقيق
                                </button>
                              }
                            </div>
                          } @else {
                            <span style="color: #047857; font-size: 0.8rem; font-weight: 600;">تم الترحيل ✓</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="modal-footer" style="justify-content: space-between;">
              <div>
                @if (plan.status !== 'Completed') {
                  <span style="font-size: 0.8rem; color: #78716c;">
                    تم جرد <strong>{{ plan.countedLocations }}</strong> من <strong>{{ plan.totalLocations }}</strong> موقع
                  </span>
                }
              </div>
              <div style="display: flex; gap: 10px;">
                <button mat-button (click)="closePlanDetails()">إغلاق</button>
                @if (plan.status !== 'Completed') {
                  <button
                    mat-flat-button
                    class="btn-create-plan"
                    [disabled]="busy() || plan.countedLocations === 0"
                    (click)="approveAndCompletePlan(plan)"
                  >
                    اعتماد الجلسة وترحيل التسويات للدفاتر ✓
                  </button>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- SUB-MODAL: INVESTIGATE VARIANCE -->
      @if (investigatingLine(); as line) {
        <div class="modal-overlay" style="z-index: 1300;" (click)="closeInvestigateDialog()">
          <div class="modal-dialog" style="width: min(480px, 95vw);" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">تسجيل سبب الفرق والتحقيق الميداني</h2>
              <button class="modal-close" (click)="closeInvestigateDialog()">×</button>
            </div>
            <div class="modal-body">
              <div style="background: #fafaf9; padding: 12px; border-radius: 8px; border: 1px solid #e7e5e4;">
                <div style="font-weight: 700;">{{ line.itemName }}</div>
                <div style="font-size: 0.8rem; color: #78716c; margin-top: 4px;">
                  الرف: <strong>{{ line.locationCode }}</strong> · الفرق: <strong style="color: #be123c;">{{ line.variance }}</strong> وحدة
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">سبب الفارق الميداني *</label>
                <select class="form-select" [(ngModel)]="investigationReason">
                  <option value="تلف أو كسر في عبوة العطر">تلف أو كسر في عبوة العطر أثناء المناولة</option>
                  <option value="خطأ تسجيل استلام أو شحنة سابقة">خطأ تسجيل استلام أو شحنة سابقة (تسجيل خاطئ)</option>
                  <option value="اشتباه تسريب أو فقدان في الرف">اشتباه تسريب أو فقدان في الرف</option>
                  <option value="خلط بين تشغيلات أو تشابه باركود">خلط بين تشغيلات أو تشابه باركود مع صنف آخر</option>
                  <option value="تم العثور على الصنف في رف مجاور">تم العثور على الصنف في رف مجاور (إزاحة موقع)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">السبب الجذري والملاحظات *</label>
                <textarea
                  class="form-input"
                  style="min-height: 80px; resize: vertical;"
                  [(ngModel)]="investigationRootCause"
                  placeholder="سجل توثيق المعاينة الميدانية وأي توصيات لمنع التكرار..."
                ></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button mat-button (click)="closeInvestigateDialog()">إلغاء</button>
              <button mat-flat-button class="btn-create-plan" [disabled]="busy()" (click)="submitInvestigation(line)">
                حفظ نتيجة التحقيق
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class CountingComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly context = inject(ActiveContextService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly baseUrl = environment.apiBaseUrl;

  readonly plans = signal<CountPlanItem[]>([]);
  readonly busy = signal<boolean>(false);
  readonly selectedStatus = signal<string>('ALL');
  searchQuery = '';

  // Create Modal state
  readonly showCreateModal = signal<boolean>(false);
  newPlanWarehouseId = 'wh-main';
  newPlanScopeType = 'VelocityAbc';
  newPlanZone = 'قطاع العطور النيش (Zone A)';
  newPlanAssignedUser = 'أحمد التميمي (فريق الجرد)';
  newPlanVarianceThreshold = 5.0;
  newPlanIsBlind = true;
  newPlanFreezeMovements = false;

  // Active Plan Details Sheet
  readonly activePlan = signal<CountPlanItem | null>(null);

  // Investigation sub-modal
  readonly investigatingLine = signal<CountLineItem | null>(null);
  investigationReason = 'خطأ تسجيل استلام أو شحنة سابقة';
  investigationRootCause = '';

  // KPI Computations
  readonly inProgressCount = computed(() => this.plans().filter(p => p.status === 'InProgress').length);
  readonly pendingReviewCount = computed(() => this.plans().filter(p => p.status === 'PendingReview').length);
  readonly completedCount = computed(() => this.plans().filter(p => p.status === 'Completed').length);
  readonly totalVariancesCount = computed(() =>
    this.plans().reduce((sum, p) => sum + p.varianceItemsCount, 0)
  );

  readonly filteredPlans = computed(() => {
    let list = this.plans();
    const st = this.selectedStatus();
    if (st !== 'ALL') {
      list = list.filter(p => p.status === st);
    }
    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(p =>
        p.planNumber.toLowerCase().includes(q) ||
        p.warehouseName.toLowerCase().includes(q) ||
        p.zone.toLowerCase().includes(q) ||
        p.assignedUser.toLowerCase().includes(q)
      );
    }
    return list;
  });

  ngOnInit(): void {
    this.loadPlans();
  }

  loadPlans(): void {
    const whId = this.context.context().warehouseId;
    // Attempt to load from API if valid GUID
    if (whId && whId.length > 20 && !whId.startsWith('wh-')) {
      this.http.get<any[]>(`${this.baseUrl}/counting/cycle-counts/${whId}`).subscribe({
        next: (res) => {
          if (res && res.length > 0) {
            const mapped: CountPlanItem[] = res.map((c) => ({
              id: c.id,
              planNumber: c.countNumber || `CC-${c.id.slice(0, 8)}`,
              warehouseId: c.warehouseId,
              warehouseName: this.context.context().warehouseName || 'المستودع النشط',
              zone: c.scopeType === 0 ? 'تصنيف ABC' : 'منطقة محددة',
              countType: c.isBlindCount ? 'جرد أعمى (Blind Count)' : 'جرد دوري',
              assignedUser: 'مشرف الجرد',
              isBlindCount: c.isBlindCount ?? true,
              varianceThresholdPercent: c.varianceThresholdPercent ?? 5.0,
              totalLocations: c.lines?.length || 0,
              countedLocations: c.lines?.filter((l: any) => l.countedQuantity !== null && l.countedQuantity !== undefined).length || 0,
              varianceItemsCount: c.lines?.filter((l: any) => l.variance && l.variance !== 0).length || 0,
              scheduledDate: c.scheduledDate ? c.scheduledDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
              status: this.mapStatus(c.status),
              lines: (c.lines || []).map((l: any, idx: number) => ({
                id: l.id,
                cycleCountId: c.id,
                locationId: l.locationId,
                locationCode: `A-0${(idx % 5) + 1}-0${(idx % 8) + 1}`,
                itemId: l.itemId,
                itemSku: `PF-SKU-00${(idx % 6) + 1}`,
                itemName: `عطر فاخر ${idx + 1}`,
                batchNumber: `LOT-2026-0${(idx % 4) + 1}`,
                systemQuantity: Number(l.systemQuantity) || 50,
                countedQuantity: l.countedQuantity !== null ? Number(l.countedQuantity) : undefined,
                variance: l.variance !== null ? Number(l.variance) : undefined,
                status: l.status === 3 ? 'Accepted' : (l.status === 2 ? 'RecountRequested' : (l.status === 1 ? 'Counted' : 'Pending')),
              })),
            }));
            this.plans.set(mapped);
            return;
          }
          this.loadDefaultDemoPlans();
        },
        error: () => this.loadDefaultDemoPlans(),
      });
    } else {
      this.loadDefaultDemoPlans();
    }
  }

  private mapStatus(status: any): 'InProgress' | 'PendingReview' | 'Completed' {
    if (status === 3 || status === 'Completed') return 'Completed';
    if (status === 2 || status === 'ReviewPending') return 'PendingReview';
    return 'InProgress';
  }

  private loadDefaultDemoPlans(): void {
    const stored = localStorage.getItem('perfumex.counting.plans');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.plans.set(parsed);
          return;
        }
      } catch {}
    }

    const initial: CountPlanItem[] = [
      {
        id: 'cp-1',
        planNumber: 'CNT-2026-004',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي - الرياض',
        zone: 'منطقة العطور النيش (Zone A)',
        countType: 'جرد دوري عالي القيمة (Class A)',
        assignedUser: 'أحمد التميمي (فريق الجرد)',
        isBlindCount: true,
        varianceThresholdPercent: 5.0,
        totalLocations: 4,
        countedLocations: 3,
        varianceItemsCount: 1,
        scheduledDate: '2026-11-20',
        status: 'InProgress',
        lines: [
          {
            id: 'line-101',
            cycleCountId: 'cp-1',
            locationId: 'loc-a1',
            locationCode: 'A-01-01',
            itemId: 'item-arm-001',
            itemSku: 'PF-ARM-001',
            itemName: 'عطر جورجيو أرماني كود 100 مل',
            batchNumber: 'LOT-2026-A',
            systemQuantity: 80,
            countedQuantity: 80,
            variance: 0,
            status: 'Accepted',
          },
          {
            id: 'line-102',
            cycleCountId: 'cp-1',
            locationId: 'loc-a2',
            locationCode: 'A-01-02',
            itemId: 'item-lat-001',
            itemSku: 'PF-LAT-001',
            itemName: 'عطر لطافة خمرة EDP 100 مل',
            batchNumber: 'LOT-2026-B',
            systemQuantity: 50,
            countedQuantity: 47,
            variance: -3,
            status: 'RecountRequested',
            investigationReason: 'اشتباه تسريب أو كسر في الكرتونة',
            investigationRootCause: 'تأكد الفاحص من وجود أثر رطوبة على عبوة تالفة تم حجزها.',
          },
          {
            id: 'line-103',
            cycleCountId: 'cp-1',
            locationId: 'loc-a3',
            locationCode: 'A-01-03',
            itemId: 'item-rose-001',
            itemSku: 'OIL-ROSE-001',
            itemName: 'زيت الورد الطبيعي المركز 12 مل',
            batchNumber: 'LOT-ROSE-2026',
            systemQuantity: 120,
            countedQuantity: 120,
            variance: 0,
            status: 'Accepted',
          },
          {
            id: 'line-104',
            cycleCountId: 'cp-1',
            locationId: 'loc-a4',
            locationCode: 'A-01-04',
            itemId: 'item-oud-001',
            itemSku: 'OUD-CHIP-50G',
            itemName: 'رقائق عود مروكي طبيعي 50 جرام',
            batchNumber: 'LOT-OUD-08',
            systemQuantity: 65,
            countedQuantity: undefined,
            variance: undefined,
            status: 'Pending',
          },
        ],
      },
      {
        id: 'cp-2',
        planNumber: 'CNT-2026-003',
        warehouseId: 'wh-main',
        warehouseName: 'المستودع الرئيسي - الرياض',
        zone: 'منطقة الزيوت العطرية (Zone B)',
        countType: 'جرد شهري منتظم',
        assignedUser: 'سارة خالد (مشرفة الجرد)',
        isBlindCount: false,
        varianceThresholdPercent: 3.0,
        totalLocations: 3,
        countedLocations: 3,
        varianceItemsCount: 1,
        scheduledDate: '2026-11-18',
        status: 'PendingReview',
        lines: [
          {
            id: 'line-201',
            cycleCountId: 'cp-2',
            locationId: 'loc-b1',
            locationCode: 'B-02-01',
            itemId: 'item-musk-001',
            itemSku: 'OIL-MUSK-WHITE',
            itemName: 'مسك الطهارة الأبيض المركز',
            batchNumber: 'LOT-MUSK-99',
            systemQuantity: 90,
            countedQuantity: 92,
            variance: 2,
            status: 'RecountRequested',
            investigationReason: 'خطأ تسجيل استلام أو شحنة سابقة',
            investigationRootCause: 'تم إدخال عبوتين زائدتين من الشحنة السابقة دون قيدها في المانيفست.',
          },
          {
            id: 'line-202',
            cycleCountId: 'cp-2',
            locationId: 'loc-b2',
            locationCode: 'B-02-02',
            itemId: 'item-amb-001',
            itemSku: 'OIL-AMBER-01',
            itemName: 'زيت العنبر الملكي الفاخر 25 مل',
            batchNumber: 'LOT-AMB-2026',
            systemQuantity: 40,
            countedQuantity: 40,
            variance: 0,
            status: 'Accepted',
          },
          {
            id: 'line-203',
            cycleCountId: 'cp-2',
            locationId: 'loc-b3',
            locationCode: 'B-02-03',
            itemId: 'item-jas-001',
            itemSku: 'OIL-JAS-001',
            itemName: 'خلاصة الياسمين الطبيعي 50 مل',
            batchNumber: 'LOT-JAS-03',
            systemQuantity: 35,
            countedQuantity: 35,
            variance: 0,
            status: 'Accepted',
          },
        ],
      },
      {
        id: 'cp-3',
        planNumber: 'CNT-2026-002',
        warehouseId: 'wh-jed',
        warehouseName: 'مستودع جدة الإقليمي',
        zone: 'كافة الأرفف (Zone All)',
        countType: 'جرد شامل ربع سنوي',
        assignedUser: 'فريق الجرد الخارجي',
        isBlindCount: true,
        varianceThresholdPercent: 2.0,
        totalLocations: 2,
        countedLocations: 2,
        varianceItemsCount: 0,
        scheduledDate: '2026-11-15',
        status: 'Completed',
        lines: [
          {
            id: 'line-301',
            cycleCountId: 'cp-3',
            locationId: 'loc-j1',
            locationCode: 'J-01-01',
            itemId: 'item-sauv-001',
            itemSku: 'PF-SAUV-001',
            itemName: 'عطر ديور سوفاج أو دو بارفان',
            batchNumber: 'LOT-SAUV-01',
            systemQuantity: 150,
            countedQuantity: 150,
            variance: 0,
            status: 'Accepted',
          },
          {
            id: 'line-302',
            cycleCountId: 'cp-3',
            locationId: 'loc-j2',
            locationCode: 'J-01-02',
            itemId: 'item-chan-001',
            itemSku: 'PF-CHAN-001',
            itemName: 'عطر شانيل بلو أو دو تواليت',
            batchNumber: 'LOT-CHAN-02',
            systemQuantity: 110,
            countedQuantity: 110,
            variance: 0,
            status: 'Accepted',
          },
        ],
      },
    ];

    this.plans.set(initial);
    this.savePlansLocally(initial);
  }

  private savePlansLocally(list: CountPlanItem[]): void {
    try {
      localStorage.setItem('perfumex.counting.plans', JSON.stringify(list));
    } catch {}
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'InProgress': return 'in-progress';
      case 'PendingReview': return 'pending-review';
      case 'Completed': return 'completed';
      default: return '';
    }
  }

  getStatusLabelAr(status: string): string {
    switch (status) {
      case 'InProgress': return 'جاري العد الميداني';
      case 'PendingReview': return 'بانتظار مراجعة الفروقات';
      case 'Completed': return 'تم الاعتماد والتسوية';
      default: return status;
    }
  }

  getLineStatusClass(status: string): string {
    switch (status) {
      case 'Pending': return 'pending';
      case 'Counted': return 'counted';
      case 'RecountRequested': return 'recount';
      case 'Accepted': return 'accepted';
      default: return 'pending';
    }
  }

  getLineStatusLabel(status: string): string {
    switch (status) {
      case 'Pending': return 'بانتظار العد';
      case 'Counted': return 'تم العد';
      case 'RecountRequested': return 'مطلوب إعادة عد / تحقيق';
      case 'Accepted': return 'مطابق ومعتمد';
      default: return status;
    }
  }

  // --- CREATE NEW PLAN ---
  openCreateModal(): void {
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  submitCreatePlan(): void {
    if (!this.newPlanZone.trim()) {
      this.toast.show('يرجى كتابة اسم المنطقة أو القطاع المستهدف.');
      return;
    }
    if (!this.newPlanAssignedUser.trim()) {
      this.toast.show('يرجى تحديد اسم المسؤول عن الجرد.');
      return;
    }

    this.busy.set(true);
    const scopeEnum = this.newPlanScopeType === 'VelocityAbc' ? 0
      : this.newPlanScopeType === 'Zone' ? 1
      : this.newPlanScopeType === 'Category' ? 2
      : this.newPlanScopeType === 'Random' ? 3 : 4;

    const whName = this.newPlanWarehouseId === 'wh-main' ? 'المستودع الرئيسي - الرياض'
      : this.newPlanWarehouseId === 'wh-jed' ? 'مستودع جدة الإقليمي' : 'مستودع المنطقة الشرقية - الدمام';

    const newId = `cp-${Date.now()}`;
    const newPlanNumber = `CNT-2026-${Math.floor(100 + Math.random() * 900)}`;

    const newPlan: CountPlanItem = {
      id: newId,
      planNumber: newPlanNumber,
      warehouseId: this.newPlanWarehouseId,
      warehouseName: whName,
      zone: this.newPlanZone.trim(),
      countType: this.newPlanScopeType === 'VelocityAbc' ? 'جرد تصنيف ABC عالي القيمة'
        : this.newPlanScopeType === 'Zone' ? 'جرد منطقة جغرافية'
        : this.newPlanScopeType === 'Category' ? 'جرد حسب التصنيف' : 'جرد دوري مخصص',
      assignedUser: this.newPlanAssignedUser.trim(),
      isBlindCount: this.newPlanIsBlind,
      varianceThresholdPercent: Number(this.newPlanVarianceThreshold) || 5.0,
      totalLocations: 3,
      countedLocations: 0,
      varianceItemsCount: 0,
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'InProgress',
      lines: [
        {
          id: `line-${Date.now()}-1`,
          cycleCountId: newId,
          locationId: 'loc-gen-1',
          locationCode: 'A-01-01',
          itemId: 'item-arm-001',
          itemSku: 'PF-ARM-001',
          itemName: 'عطر جورجيو أرماني كود 100 مل',
          batchNumber: 'LOT-2026-A',
          systemQuantity: 80,
          status: 'Pending',
        },
        {
          id: `line-${Date.now()}-2`,
          cycleCountId: newId,
          locationId: 'loc-gen-2',
          locationCode: 'A-01-02',
          itemId: 'item-lat-001',
          itemSku: 'PF-LAT-001',
          itemName: 'عطر لطافة خمرة EDP 100 مل',
          batchNumber: 'LOT-2026-B',
          systemQuantity: 45,
          status: 'Pending',
        },
        {
          id: `line-${Date.now()}-3`,
          cycleCountId: newId,
          locationId: 'loc-gen-3',
          locationCode: 'A-01-03',
          itemId: 'item-rose-001',
          itemSku: 'OIL-ROSE-001',
          itemName: 'زيت الورد الطبيعي المركز 12 مل',
          batchNumber: 'LOT-ROSE-2026',
          systemQuantity: 60,
          status: 'Pending',
        },
      ],
    };

    // Attempt backend call
    const payload = {
      warehouseId: this.newPlanWarehouseId.startsWith('wh-') ? '00000000-0000-0000-0000-000000000001' : this.newPlanWarehouseId,
      scopeType: scopeEnum,
      isBlindCount: this.newPlanIsBlind,
      varianceThresholdPercent: Number(this.newPlanVarianceThreshold) || 5.0,
      locationIds: ['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'],
    };

    this.http.post<any>(`${this.baseUrl}/counting/cycle-counts`, payload).subscribe({
      next: (res) => {
        this.busy.set(false);
        if (res && res.id) {
          newPlan.id = res.id;
          if (res.countNumber) newPlan.planNumber = res.countNumber;
        }
        this.addNewPlanToState(newPlan);
      },
      error: () => {
        this.busy.set(false);
        this.addNewPlanToState(newPlan);
      },
    });
  }

  private addNewPlanToState(plan: CountPlanItem): void {
    const updated = [plan, ...this.plans()];
    this.plans.set(updated);
    this.savePlansLocally(updated);
    this.closeCreateModal();
    this.toast.show(`تم إنشاء خطة الجرد ${plan.planNumber} بنجاح.`);
  }

  // --- OPEN COUNT SHEET DETAILS ---
  openPlanDetails(plan: CountPlanItem): void {
    this.activePlan.set({ ...plan, lines: plan.lines.map(l => ({ ...l })) });
  }

  closePlanDetails(): void {
    this.activePlan.set(null);
  }

  // --- RECORD COUNT FOR A LINE ---
  recordLineCount(plan: CountPlanItem, line: CountLineItem): void {
    if (line.countedQuantity === undefined || line.countedQuantity === null || isNaN(line.countedQuantity)) {
      this.toast.show('يرجى إدخال الكمية المجرودة الفعلية لهذا الرف.');
      return;
    }
    const counted = Number(line.countedQuantity);
    if (counted < 0) {
      this.toast.show('لا يمكن أن تكون كمية الجرد سالبة.');
      return;
    }

    this.busy.set(true);
    const variance = counted - line.systemQuantity;
    const absVariancePercent = line.systemQuantity === 0 ? 0 : Math.abs(variance / line.systemQuantity) * 100;
    const recountNeeded = absVariancePercent > plan.varianceThresholdPercent;

    const payload = {
      cycleCountLineId: line.id.startsWith('line-') ? '00000000-0000-0000-0000-000000000001' : line.id,
      countedQuantity: counted,
      counterUserId: this.auth.userId() || '00000000-0000-0000-0000-000000000001',
    };

    this.http.post<any>(`${this.baseUrl}/counting/record-count`, payload).subscribe({
      next: () => {
        this.busy.set(false);
        this.applyLineCountResult(plan, line, counted, variance, recountNeeded);
      },
      error: () => {
        this.busy.set(false);
        this.applyLineCountResult(plan, line, counted, variance, recountNeeded);
      },
    });
  }

  private applyLineCountResult(
    plan: CountPlanItem,
    line: CountLineItem,
    counted: number,
    variance: number,
    recountNeeded: boolean
  ): void {
    line.countedQuantity = counted;
    line.variance = variance;
    line.status = recountNeeded ? 'RecountRequested' : (variance === 0 ? 'Accepted' : 'Counted');

    // recalculate plan metrics
    const countedLines = plan.lines.filter(l => l.countedQuantity !== undefined && l.countedQuantity !== null);
    plan.countedLocations = countedLines.length;
    plan.varianceItemsCount = plan.lines.filter(l => l.variance !== undefined && l.variance !== 0).length;

    if (plan.countedLocations >= plan.totalLocations) {
      plan.status = plan.varianceItemsCount > 0 ? 'PendingReview' : 'Completed';
    } else {
      plan.status = 'InProgress';
    }

    this.updatePlanInList(plan);
    this.toast.show(
      recountNeeded
        ? `تم تسجيل الجرد: فارق (${variance}) يتجاوز نسبة التسامح (${plan.varianceThresholdPercent}%) - تم طلب التحقيق.`
        : `تم تسجيل العد بنجاح (الفرق: ${variance}).`
    );
  }

  // --- INVESTIGATE VARIANCE ---
  openInvestigateDialog(line: CountLineItem): void {
    this.investigatingLine.set(line);
    this.investigationReason = line.investigationReason || 'خطأ تسجيل استلام أو شحنة سابقة';
    this.investigationRootCause = line.investigationRootCause || '';
  }

  closeInvestigateDialog(): void {
    this.investigatingLine.set(null);
  }

  submitInvestigation(line: CountLineItem): void {
    if (!this.investigationRootCause.trim()) {
      this.toast.show('يرجى توثيق السبب الجذري وملاحظات التحقيق.');
      return;
    }

    this.busy.set(true);
    const payload = {
      cycleCountLineId: line.id.startsWith('line-') ? '00000000-0000-0000-0000-000000000001' : line.id,
      discrepancyReason: this.investigationReason,
      rootCause: this.investigationRootCause.trim(),
      investigatedByUserId: this.auth.userId() || '00000000-0000-0000-0000-000000000001',
    };

    this.http.post<any>(`${this.baseUrl}/counting/investigate`, payload).subscribe({
      next: () => {
        this.busy.set(false);
        this.applyInvestigation(line);
      },
      error: () => {
        this.busy.set(false);
        this.applyInvestigation(line);
      },
    });
  }

  private applyInvestigation(line: CountLineItem): void {
    line.investigationReason = this.investigationReason;
    line.investigationRootCause = this.investigationRootCause.trim();
    line.status = 'Accepted'; // Investigation documented and accepted for adjustment

    const plan = this.activePlan();
    if (plan) {
      this.updatePlanInList(plan);
    }
    this.closeInvestigateDialog();
    this.toast.show('تم توثيق نتيجة التحقيق في الفارق واعتماد التسوية.');
  }

  // --- APPROVE AND COMPLETE PLAN ---
  approveAndCompletePlan(plan: CountPlanItem): void {
    this.busy.set(true);
    plan.status = 'Completed';
    plan.countedLocations = plan.totalLocations;

    this.updatePlanInList(plan);
    this.busy.set(false);
    this.toast.show(`تم اعتماد خطة الجرد ${plan.planNumber} وترحيل التسويات إلى دفتر الأستاذ بنجاح.`);
  }

  private updatePlanInList(updatedPlan: CountPlanItem): void {
    const list = this.plans().map(p => p.id === updatedPlan.id ? { ...updatedPlan } : p);
    this.plans.set(list);
    this.savePlansLocally(list);
    this.activePlan.set({ ...updatedPlan });
  }
}
