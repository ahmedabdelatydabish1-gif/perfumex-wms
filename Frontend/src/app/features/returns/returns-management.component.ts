import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';
import { ToastService } from '../../shared/feedback/toast.service';

export interface DamageReportItem {
  id: string;
  reportNumber: string;
  itemSku: string;
  itemName: string;
  brandName: string;
  batchCode: string;
  locationCode: string;
  damagedQuantity: number;
  incidentReason: 'BrokenBottle' | 'Leakage' | 'ForkliftDrop' | 'WaterDamage';
  incidentDate: string;
  status: 'Reported' | 'Approved' | 'WrittenOff';
  reportedBy: string;
  notes?: string;
}

export interface WriteOffItem {
  id: string;
  writeOffNumber: string;
  itemSku: string;
  itemName: string;
  batchCode: string;
  quantity: number;
  totalCostValue: number;
  disposalMethod: 'HazardousChemicalIncineration' | 'Neutralization' | 'CertifiedDestruction';
  status: 'PendingApproval' | 'Approved' | 'Executed' | 'Rejected';
  approvedBy?: string;
  executedAt?: string;
  certificateRef?: string;
}

const LOCAL_STYLES = `
:host {
  display: block;
  direction: rtl;
  color: #f8fafc;
}

.rm-tabs {
  display: flex;
  gap: 10px;
  border-bottom: 1px solid rgba(212, 175, 55, 0.2);
  padding-bottom: 14px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}

.rm-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  color: #94a3b8;
  transition: all 0.2s ease;
}

.rm-tab-btn:hover {
  color: #f8fafc;
  border-color: rgba(212, 175, 55, 0.4);
}

.rm-tab-btn.active {
  background: linear-gradient(135deg, rgba(212, 175, 55, 0.2) 0%, rgba(180, 140, 30, 0.1) 100%);
  border-color: #d4af37;
  color: #fbbf24;
  box-shadow: 0 0 15px rgba(212, 175, 55, 0.15);
}

.rm-tab-count {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.4);
  color: #e2e8f0;
}

.rm-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
  margin-bottom: 24px;
}

.rm-stat-card {
  background: #111417;
  border: 1px solid rgba(212, 175, 55, 0.22);
  border-radius: 12px;
  padding: 18px 20px;
  position: relative;
  overflow: hidden;
}

.rm-stat-card::before {
  content: '';
  position: absolute;
  top: 0;
  inset-inline-start: 0;
  width: 4px;
  height: 100%;
  background: #d4af37;
}

.rm-stat-card.danger::before { background: #ef4444; }
.rm-stat-card.warning::before { background: #f59e0b; }
.rm-stat-card.info::before { background: #38bdf8; }

.rm-stat-num {
  font-size: 26px;
  font-weight: 700;
  color: #f8fafc;
  line-height: 1.2;
}

.rm-stat-lbl {
  font-size: 13px;
  color: #94a3b8;
  margin-top: 4px;
}

.rm-filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}

.rm-search-input {
  flex: 1;
  min-width: 240px;
  max-width: 420px;
  padding: 9px 14px;
  border-radius: 8px;
  background: #0f172a;
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #f8fafc;
  font-size: 13px;
}

.rm-search-input:focus {
  outline: none;
  border-color: #d4af37;
}

.rm-select-filter {
  padding: 9px 14px;
  border-radius: 8px;
  background: #0f172a;
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #f8fafc;
  font-size: 13px;
}

.rm-table-wrap {
  background: #111417;
  border: 1px solid rgba(212, 175, 55, 0.2);
  border-radius: 12px;
  overflow: hidden;
}

.rm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  text-align: start;
}

.rm-table th {
  background: rgba(15, 23, 42, 0.95);
  padding: 12px 16px;
  font-weight: 600;
  color: #cbd5e1;
  border-bottom: 1px solid rgba(212, 175, 55, 0.2);
  white-space: nowrap;
}

.rm-table td {
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  color: #e2e8f0;
  background-color: transparent;
}

/* Force dark row backgrounds and prevent any global white hover from showing */
.rm-table tbody tr {
  background-color: #111417 !important;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.rm-table tbody tr:hover,
.rm-table tr:hover {
  background-color: #1a2027 !important;
  background: #1a2027 !important;
}

.rm-table tbody tr:hover td,
.rm-table tr:hover td {
  background-color: #1a2027 !important;
  background: #1a2027 !important;
  color: #f8fafc !important;
}

.rm-table tbody tr:hover td div {
  color: inherit;
}

.rm-table tbody tr:hover td:first-child {
  border-inline-start: 3px solid #d4af37 !important;
}

.rm-subtext {
  font-size: 11px;
  color: #94a3b8;
}

.rm-table tbody tr:hover .rm-subtext {
  color: #cbd5e1 !important;
}

.rm-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.rm-badge.reported { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.rm-badge.approved { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3); }
.rm-badge.written-off { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
.rm-badge.executed { background: rgba(34, 197, 94, 0.15); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }

.rm-reason-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #e2e8f0;
}

.rm-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.rm-modal {
  background: #111417;
  border: 1px solid rgba(212, 175, 55, 0.4);
  border-radius: 14px;
  width: 100%;
  max-width: 580px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8), 0 0 30px rgba(212, 175, 55, 0.15);
  animation: modalIn 0.2s ease-out;
}

.rm-modal.rm-modal-lg {
  max-width: 680px;
}

@keyframes modalIn {
  from { opacity: 0; transform: scale(0.96) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.rm-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 24px;
  border-bottom: 1px solid rgba(212, 175, 55, 0.2);
}

.rm-modal-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #fbbf24;
}

.rm-modal-close {
  background: none;
  border: none;
  color: #94a3b8;
  font-size: 20px;
  cursor: pointer;
  line-height: 1;
}

.rm-modal-close:hover { color: #f8fafc; }

.rm-modal-body {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.rm-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.rm-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rm-form-label {
  font-size: 12px;
  font-weight: 600;
  color: #cbd5e1;
}

.rm-form-input, .rm-form-select, .rm-form-textarea {
  padding: 9px 12px;
  border-radius: 8px;
  background: #0b0e11;
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #f8fafc;
  font-size: 13px;
}

.rm-form-input:focus, .rm-form-select:focus, .rm-form-textarea:focus {
  outline: none;
  border-color: #d4af37;
}

.rm-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
}
`;

@Component({
  selector: 'app-returns-management',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <div class="p-6">
      <!-- Header -->
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow">إدارة المخزون والجودة · المخزون غير المطابق</div>
          <h1 class="pp-title">إدارة الهالك والتوالف والشطب والاستدعاء</h1>
          <p class="pp-subtitle">
            سجل حصر حوادث تلف العطور والزيوت وتسريب الزجاجات، وإصدار قرارات الشطب والإتلاف الكيماوي المعتمد وربطها بالمخزون.
          </p>
        </div>
        <div class="pp-actions">
          <button *ngIf="activeTab() === 'dmg'" type="button" class="pp-btn pp-btn-primary" (click)="openDamageModal()">
            <span class="material-icons" style="font-size:18px; margin-inline-end:6px;">add_circle</span>
            تسجيل بلاغ هالك جديد
          </button>
          <button *ngIf="activeTab() === 'wo'" type="button" class="pp-btn pp-btn-primary" (click)="openWriteOffModal()">
            <span class="material-icons" style="font-size:18px; margin-inline-end:6px;">local_fire_department</span>
            طلب شطب وإتلاف معتمد
          </button>
          <a routerLink="/quality/inspections" class="pp-btn pp-btn-outline">
            فحص الجودة (QC)
          </a>
          <a routerLink="/inventory/quarantine" class="pp-btn pp-btn-outline">
            الحجر المخزني
          </a>
        </div>
      </header>

      <!-- Tabs Navigation -->
      <nav class="rm-tabs">
        <button type="button" class="rm-tab-btn" [class.active]="activeTab() === 'dmg'" (click)="setTab('dmg')">
          <span class="material-icons" style="font-size:18px;">delete_outline</span>
          الهالك والتوالف (Damage & Loss)
          <span class="rm-tab-count">{{ damageReports().length }}</span>
        </button>
        <button type="button" class="rm-tab-btn" [class.active]="activeTab() === 'wo'" (click)="setTab('wo')">
          <span class="material-icons" style="font-size:18px;">local_fire_department</span>
          الشطب والإتلاف الكيماوي (Write-Off)
          <span class="rm-tab-count">{{ writeOffs().length }}</span>
        </button>
        <button type="button" class="rm-tab-btn" [class.active]="activeTab() === 'rma'" (click)="setTab('rma')">
          <span class="material-icons" style="font-size:18px;">keyboard_return</span>
          مرتجعات العملاء (Customer RMA)
        </button>
        <button type="button" class="rm-tab-btn" [class.active]="activeTab() === 'recall'" (click)="setTab('recall')">
          <span class="material-icons" style="font-size:18px;">warning</span>
          استدعاء التشغيلات (Batch Recall)
        </button>
      </nav>

      <!-- TAB 1: DAMAGE & LOSS -->
      <section *ngIf="activeTab() === 'dmg'">
        <!-- Stats -->
        <div class="rm-stat-grid">
          <div class="rm-stat-card danger">
            <div class="rm-stat-num">{{ totalDamagedQty() }}</div>
            <div class="rm-stat-lbl">إجمالي القطع التالفة المسجلة</div>
          </div>
          <div class="rm-stat-card warning">
            <div class="rm-stat-num">{{ brokenBottleCount() }}</div>
            <div class="rm-stat-lbl">كسر زجاجات أو عبوات خارجية</div>
          </div>
          <div class="rm-stat-card info">
            <div class="rm-stat-num">{{ leakageCount() }}</div>
            <div class="rm-stat-lbl">تسريب زيوت وعطور وفلاكون</div>
          </div>
          <div class="rm-stat-card">
            <div class="rm-stat-num">{{ pendingWriteOffCount() }}</div>
            <div class="rm-stat-lbl">بلاغات بانتظار الشطب والإعدام</div>
          </div>
        </div>

        <!-- Filter bar -->
        <div class="rm-filter-bar">
          <input
            type="text"
            class="rm-search-input"
            placeholder="بحث برقم البلاغ، الصنف، الماركة، أو كود التشغيلة..."
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
          />
          <div style="display:flex; gap:10px;">
            <select class="rm-select-filter" [ngModel]="reasonFilter()" (ngModelChange)="reasonFilter.set($event)">
              <option value="all">جميع أسباب التلف</option>
              <option value="BrokenBottle">كسر زجاجة (Broken Bottle)</option>
              <option value="Leakage">تسريب عطر (Leakage)</option>
              <option value="ForkliftDrop">سقوط رافعة (Forklift Drop)</option>
              <option value="WaterDamage">تلف رطوبة/ماء (Water Damage)</option>
            </select>
            <select class="rm-select-filter" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
              <option value="all">جميع الحالات</option>
              <option value="Reported">مسجل حديثاً (Reported)</option>
              <option value="Approved">معتمد للفحص (Approved)</option>
              <option value="WrittenOff">تم الشطب والإتلاف (Written Off)</option>
            </select>
          </div>
        </div>

        <!-- Table -->
        <div class="rm-table-wrap">
          <table class="rm-table">
            <thead>
              <tr>
                <th>رقم البلاغ</th>
                <th>الصنف والماركة</th>
                <th>التشغيلة والموقع</th>
                <th>الكمية التالفة</th>
                <th>سبب الحادث</th>
                <th>المُبلّغ والتاريخ</th>
                <th>الحالة</th>
                <th>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of filteredDamageReports()">
                <td style="font-weight:700; color:#fbbf24;">{{ item.reportNumber }}</td>
                <td>
                  <div style="font-weight:600;">{{ item.itemName }}</div>
                  <div style="font-size:11px; color:#94a3b8;">{{ item.itemSku }} · {{ item.brandName }}</div>
                </td>
                <td>
                  <div>تشغيلة: <span style="font-family:monospace; color:#38bdf8;">{{ item.batchCode }}</span></div>
                  <div style="font-size:11px; color:#94a3b8;">الموقع: {{ item.locationCode }}</div>
                </td>
                <td style="font-weight:700; color:#ef4444; font-size:15px;">
                  {{ item.damagedQuantity }} <span style="font-size:11px; font-weight:normal; color:#94a3b8;">قطعة</span>
                </td>
                <td>
                  <span class="rm-reason-tag">
                    <span *ngIf="item.incidentReason === 'BrokenBottle'">💥 كسر زجاجة</span>
                    <span *ngIf="item.incidentReason === 'Leakage'">💧 تسريب عطر</span>
                    <span *ngIf="item.incidentReason === 'ForkliftDrop'">🚜 سقوط رافعة</span>
                    <span *ngIf="item.incidentReason === 'WaterDamage'">🌧️ تلف رطوبة</span>
                  </span>
                </td>
                <td>
                  <div>{{ item.reportedBy }}</div>
                  <div style="font-size:11px; color:#94a3b8;">{{ item.incidentDate }}</div>
                </td>
                <td>
                  <span class="rm-badge" [ngClass]="item.status.toLowerCase()">
                    <span *ngIf="item.status === 'Reported'">🟡 مسجل</span>
                    <span *ngIf="item.status === 'Approved'">🔵 معتمد</span>
                    <span *ngIf="item.status === 'WrittenOff'">🔴 تم الشطب</span>
                  </span>
                </td>
                <td>
                  <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                    <button
                      type="button"
                      class="pp-btn pp-btn-outline"
                      style="padding:4px 10px; font-size:12px; display:inline-flex; align-items:center; gap:4px; border-color:rgba(212,175,55,0.4); color:#fbbf24;"
                      (click)="viewDamageDetails(item)"
                      title="عرض كافة بيانات الهالك"
                    >
                      <span class="material-icons" style="font-size:15px;">visibility</span>
                      عرض الهالك
                    </button>
                    <button
                      *ngIf="item.status !== 'WrittenOff'"
                      type="button"
                      class="pp-btn pp-btn-primary"
                      style="padding:4px 10px; font-size:12px; display:inline-flex; align-items:center; gap:4px;"
                      (click)="createWriteOffFromDamage(item)"
                      title="تحويل الصنف لأمر شطب وإتلاف معتمد"
                    >
                      <span class="material-icons" style="font-size:15px;">local_fire_department</span>
                      إحالة للشطب
                    </button>
                    <span *ngIf="item.status === 'WrittenOff'" style="color:#4ade80; font-size:12px; font-weight:600;">
                      ✓ تم الشطب
                    </span>
                  </div>
                </td>
              </tr>
              <tr *ngIf="filteredDamageReports().length === 0">
                <td colspan="8" style="text-align:center; padding:32px; color:#94a3b8;">
                  لا توجد بلاغات هالك مطابقة لخيارات البحث الحالية.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- TAB 2: WRITE-OFF DISPOSAL -->
      <section *ngIf="activeTab() === 'wo'">
        <div class="rm-stat-grid">
          <div class="rm-stat-card danger">
            <div class="rm-stat-num">{{ totalWriteOffQty() }}</div>
            <div class="rm-stat-lbl">إجمالي القطع المشطوبة والمعتمدة</div>
          </div>
          <div class="rm-stat-card warning">
            <div class="rm-stat-num">{{ totalWriteOffCost() | number:'1.0-0' }} <span style="font-size:14px;">SAR</span></div>
            <div class="rm-stat-lbl">القيمة الدفترية المشطوبة</div>
          </div>
          <div class="rm-stat-card info">
            <div class="rm-stat-num">{{ executedWriteOffsCount() }}</div>
            <div class="rm-stat-lbl">عمليات إتلاف كيماوي منفذة</div>
          </div>
          <div class="rm-stat-card">
            <div class="rm-stat-num">{{ pendingWriteOffApprovalCount() }}</div>
            <div class="rm-stat-lbl">طلبات شطب بانتظار الاعتماد</div>
          </div>
        </div>

        <div class="rm-table-wrap">
          <table class="rm-table">
            <thead>
              <tr>
                <th>رقم الشطب</th>
                <th>الصنف والتشغيلة</th>
                <th>الكمية المشطوبة</th>
                <th>القيمة المقدرة</th>
                <th>طريقة الإتلاف الكيماوي</th>
                <th>الحالة</th>
                <th>شهادة الإتلاف / التنفيذ</th>
                <th>الإجراء</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let wo of writeOffs()">
                <td style="font-weight:700; color:#fbbf24;">{{ wo.writeOffNumber }}</td>
                <td>
                  <div style="font-weight:600;">{{ wo.itemName }}</div>
                  <div style="font-size:11px; color:#94a3b8;">{{ wo.itemSku }} · تشغيلة: {{ wo.batchCode }}</div>
                </td>
                <td style="font-weight:700; color:#f87171; font-size:15px;">
                  {{ wo.quantity }} <span style="font-size:11px; font-weight:normal; color:#94a3b8;">قطعة</span>
                </td>
                <td style="font-weight:600;">{{ wo.totalCostValue | number:'1.2-2' }} SAR</td>
                <td>
                  <span *ngIf="wo.disposalMethod === 'HazardousChemicalIncineration'">🔥 حرق كيميائي معتمد</span>
                  <span *ngIf="wo.disposalMethod === 'Neutralization'">🧪 تحييد ومعالجة</span>
                  <span *ngIf="wo.disposalMethod === 'CertifiedDestruction'">📜 إتلاف رقابي موثق</span>
                </td>
                <td>
                  <span class="rm-badge" [ngClass]="wo.status.toLowerCase()">
                    <span *ngIf="wo.status === 'PendingApproval'">🟡 بانتظار الاعتماد</span>
                    <span *ngIf="wo.status === 'Approved'">🔵 معتمد للإتلاف</span>
                    <span *ngIf="wo.status === 'Executed'">🟢 تم الإتلاف والشهادة</span>
                  </span>
                </td>
                <td>
                  <span *ngIf="wo.certificateRef" style="font-family:monospace; color:#38bdf8; font-size:11px;">
                    {{ wo.certificateRef }}
                  </span>
                  <span *ngIf="!wo.certificateRef" style="color:#94a3b8; font-size:11px;">قيد التجهيز</span>
                </td>
                <td>
                  <button
                    *ngIf="wo.status === 'PendingApproval'"
                    type="button"
                    class="pp-btn pp-btn-primary"
                    style="padding:4px 10px; font-size:12px;"
                    (click)="approveWriteOff(wo)"
                  >
                    اعتماد الشطب
                  </button>
                  <button
                    *ngIf="wo.status === 'Approved'"
                    type="button"
                    class="pp-btn pp-btn-outline"
                    style="padding:4px 10px; font-size:12px;"
                    (click)="executeWriteOff(wo)"
                  >
                    توثيق الإتلاف
                  </button>
                  <span *ngIf="wo.status === 'Executed'" style="color:#4ade80; font-size:12px;">مكتمل ومقيد</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- TAB 3: CUSTOMER RMA -->
      <section *ngIf="activeTab() === 'rma'">
        <div style="background:#111417; border:1px solid rgba(212,175,55,0.2); border-radius:12px; padding:28px; text-align:center;">
          <span class="material-icons" style="font-size:48px; color:#d4af37; margin-bottom:12px;">keyboard_return</span>
          <h2 style="font-size:18px; margin:0 0 8px; color:#f8fafc;">فحص وتصنيف مرتجعات العملاء (RMA Intake)</h2>
          <p style="color:#94a3b8; max-width:540px; margin:0 auto 20px; font-size:13px;">
            استلام العطور المرتجعة من العملاء، وفحص سلامة السلوفان والبخاخ وتقرير إعادة التخزين كمنتج سليم أو تحويله إلى سجل الهالك.
          </p>
          <div style="display:flex; justify-content:center; gap:12px;">
            <a routerLink="/sales-orders" class="pp-btn pp-btn-primary">استعراض طلبات البيع والمرتجعات</a>
            <button type="button" class="pp-btn pp-btn-outline" (click)="openDamageModal()">تسجيل تالف من مرتجع عميل</button>
          </div>
        </div>
      </section>

      <!-- TAB 4: BATCH RECALL -->
      <section *ngIf="activeTab() === 'recall'">
        <div style="background:#111417; border:1px solid rgba(239,68,68,0.3); border-radius:12px; padding:28px; text-align:center;">
          <span class="material-icons" style="font-size:48px; color:#ef4444; margin-bottom:12px;">report_problem</span>
          <h2 style="font-size:18px; margin:0 0 8px; color:#f8fafc;">حالات استدعاء التشغيلات الطارئة (Batch Recall)</h2>
          <p style="color:#94a3b8; max-width:560px; margin:0 auto 20px; font-size:13px;">
            تجميد التشغيلات المعيبة فوراً في كافة المستودعات، وتتبع العملاء المستلمين لسحب الشحنات وحصر الكميات المسترجعة في الحجر.
          </p>
          <div style="display:flex; justify-content:center; gap:12px;">
            <a routerLink="/inventory/batches" class="pp-btn pp-btn-primary">إدارة التشغيلات وتجميد الدفعات</a>
            <a routerLink="/inventory/quarantine" class="pp-btn pp-btn-outline">فحص الحجر المخزني</a>
          </div>
        </div>
      </section>
    </div>

    <!-- MODAL 1: FILE DAMAGE REPORT -->
    <div *ngIf="isDamageModalOpen()" class="rm-modal-backdrop" (click)="closeDamageModal()">
      <div class="rm-modal" (click)="$event.stopPropagation()">
        <header class="rm-modal-header">
          <h3 class="rm-modal-title">تسجيل بلاغ هالك / تالف جديد</h3>
          <button type="button" class="rm-modal-close" (click)="closeDamageModal()">✕</button>
        </header>
        <div class="rm-modal-body">
          <div class="rm-form-row">
            <div class="rm-form-group">
              <label class="rm-form-label">كود الصنف (SKU)</label>
              <input type="text" class="rm-form-input" placeholder="مثال: PR-SAUV-EDP-100" [(ngModel)]="newDamageForm.itemSku" />
            </div>
            <div class="rm-form-group">
              <label class="rm-form-label">اسم الصنف</label>
              <input type="text" class="rm-form-input" placeholder="مثال: عطر ديور سوفاج 100 مل" [(ngModel)]="newDamageForm.itemName" />
            </div>
          </div>
          <div class="rm-form-row">
            <div class="rm-form-group">
              <label class="rm-form-label">الماركة / البراند</label>
              <input type="text" class="rm-form-input" placeholder="مثال: Dior" [(ngModel)]="newDamageForm.brandName" />
            </div>
            <div class="rm-form-group">
              <label class="rm-form-label">كود التشغيلة (Batch Code)</label>
              <input type="text" class="rm-form-input" placeholder="مثال: BATCH-2026-08A" [(ngModel)]="newDamageForm.batchCode" />
            </div>
          </div>
          <div class="rm-form-row">
            <div class="rm-form-group">
              <label class="rm-form-label">موقع التخزين (Location)</label>
              <input type="text" class="rm-form-input" placeholder="مثال: R-01-04" [(ngModel)]="newDamageForm.locationCode" />
            </div>
            <div class="rm-form-group">
              <label class="rm-form-label">الكمية التالفة (قطع)</label>
              <input type="number" min="1" class="rm-form-input" placeholder="1" [(ngModel)]="newDamageForm.damagedQuantity" />
            </div>
          </div>
          <div class="rm-form-group">
            <label class="rm-form-label">سبب الحادث والتلف</label>
            <select class="rm-form-select" [(ngModel)]="newDamageForm.incidentReason">
              <option value="BrokenBottle">كسر زجاجة أو فلاكون (Broken Bottle)</option>
              <option value="Leakage">تسريب عطر أو زيت (Leakage)</option>
              <option value="ForkliftDrop">سقوط أثناء حركة الرافعة (Forklift Drop)</option>
              <option value="WaterDamage">تلف رطوبة أو مياه (Water Damage)</option>
            </select>
          </div>
          <div class="rm-form-group">
            <label class="rm-form-label">ملاحظات الحادث وتوثيق الإثبات</label>
            <textarea rows="2" class="rm-form-textarea" placeholder="تفاصيل موقع الكسر ورقم الرف..." [(ngModel)]="newDamageForm.notes"></textarea>
          </div>
        </div>
        <footer class="rm-modal-footer">
          <button type="button" class="pp-btn pp-btn-outline" (click)="closeDamageModal()">إلغاء</button>
          <button type="button" class="pp-btn pp-btn-primary" (click)="submitDamageReport()">حفظ وتسجيل البلاغ</button>
        </footer>
      </div>
    </div>

    <!-- MODAL 2: REQUEST WRITE-OFF -->
    <div *ngIf="isWriteOffModalOpen()" class="rm-modal-backdrop" (click)="closeWriteOffModal()">
      <div class="rm-modal" (click)="$event.stopPropagation()">
        <header class="rm-modal-header">
          <h3 class="rm-modal-title">طلب شطب وإتلاف كيماوي معتمد</h3>
          <button type="button" class="rm-modal-close" (click)="closeWriteOffModal()">✕</button>
        </header>
        <div class="rm-modal-body">
          <div class="rm-form-group">
            <label class="rm-form-label">الصنف / المنتج المراد شطبه</label>
            <input type="text" class="rm-form-input" placeholder="مثال: زيت عطري خام روز وود 25 كجم" [(ngModel)]="newWriteOffForm.itemName" />
          </div>
          <div class="rm-form-row">
            <div class="rm-form-group">
              <label class="rm-form-label">كود الصنف (SKU)</label>
              <input type="text" class="rm-form-input" placeholder="OIL-RW-25KG" [(ngModel)]="newWriteOffForm.itemSku" />
            </div>
            <div class="rm-form-group">
              <label class="rm-form-label">رقم التشغيلة</label>
              <input type="text" class="rm-form-input" placeholder="LOT-OIL-091" [(ngModel)]="newWriteOffForm.batchCode" />
            </div>
          </div>
          <div class="rm-form-row">
            <div class="rm-form-group">
              <label class="rm-form-label">الكمية المشطوبة</label>
              <input type="number" min="1" class="rm-form-input" placeholder="10" [(ngModel)]="newWriteOffForm.quantity" />
            </div>
            <div class="rm-form-group">
              <label class="rm-form-label">القيمة الدفترية المقدرة (SAR)</label>
              <input type="number" min="0" class="rm-form-input" placeholder="3500" [(ngModel)]="newWriteOffForm.totalCostValue" />
            </div>
          </div>
          <div class="rm-form-group">
            <label class="rm-form-label">طريقة الإتلاف المعتمدة</label>
            <select class="rm-form-select" [(ngModel)]="newWriteOffForm.disposalMethod">
              <option value="HazardousChemicalIncineration">حرق كيميائي معتمد بالمنشأة المتخصصة</option>
              <option value="Neutralization">معالجة كيميائية وتحييد للأحماض والزيوت</option>
              <option value="CertifiedDestruction">إتلاف رقابي بحضور لجنة الجودة والبيئة</option>
            </select>
          </div>
        </div>
        <footer class="rm-modal-footer">
          <button type="button" class="pp-btn pp-btn-outline" (click)="closeWriteOffModal()">إلغاء</button>
          <button type="button" class="pp-btn pp-btn-primary" (click)="submitWriteOffRequest()">إصدار أمر الشطب</button>
        </footer>
      </div>
    </div>
    <!-- MODAL 3: VIEW DAMAGE DETAILS POPUP PAGE -->
    <div *ngIf="isDetailsModalOpen() && selectedDamageReport() as rep" class="rm-modal-backdrop" (click)="closeDetailsModal()">
      <div class="rm-modal rm-modal-lg" (click)="$event.stopPropagation()">
        <header class="rm-modal-header">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="material-icons" style="color:#d4af37; font-size:24px;">inventory_2</span>
            <div>
              <h3 class="rm-modal-title">تفاصيل سجل الهالك والتالف</h3>
              <div style="font-size:11px; color:#94a3b8; margin-top:2px;">بيانات الحادث وحالة الرصيد المتضرر</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="rm-badge reported" style="font-size:12px; padding:4px 12px; font-family:monospace;">
              {{ rep.reportNumber }}
            </span>
            <button type="button" class="rm-modal-close" (click)="closeDetailsModal()">✕</button>
          </div>
        </header>

        <div class="rm-modal-body" style="max-height:75vh; overflow-y:auto; gap:14px;">
          <!-- Product & Brand Summary Card -->
          <div style="background:rgba(15,23,42,0.7); border:1px solid rgba(212,175,55,0.25); border-radius:10px; padding:16px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
              <div>
                <div style="font-size:17px; font-weight:700; color:#f8fafc;">{{ rep.itemName }}</div>
                <div style="font-size:12px; color:#cbd5e1; margin-top:4px;">
                  الماركة: <strong style="color:#fbbf24;">{{ rep.brandName }}</strong> · كود الصنف (SKU): <span style="font-family:monospace; color:#38bdf8;">{{ rep.itemSku }}</span>
                </div>
              </div>
              <span class="rm-badge" [ngClass]="rep.status.toLowerCase()" style="font-size:12px; padding:4px 10px;">
                <span *ngIf="rep.status === 'Reported'">🟡 مسجل بالمنظومة</span>
                <span *ngIf="rep.status === 'Approved'">🔵 معتمد من الجودة</span>
                <span *ngIf="rep.status === 'WrittenOff'">🔴 تم الشطب والإتلاف</span>
              </span>
            </div>

            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(130px, 1fr)); gap:12px; padding-top:12px; border-top:1px solid rgba(148,163,184,0.12);">
              <div>
                <div style="font-size:11px; color:#94a3b8; margin-bottom:3px;">رقم التشغيلة (Batch)</div>
                <div style="font-family:monospace; font-weight:600; color:#38bdf8; font-size:13px;">{{ rep.batchCode }}</div>
              </div>
              <div>
                <div style="font-size:11px; color:#94a3b8; margin-bottom:3px;">موقع التخزين (الرف)</div>
                <div style="font-weight:600; color:#f8fafc; font-size:13px;">{{ rep.locationCode }}</div>
              </div>
              <div>
                <div style="font-size:11px; color:#94a3b8; margin-bottom:3px;">تاريخ تسجيل البلاغ</div>
                <div style="font-weight:600; color:#f8fafc; font-size:13px;">{{ rep.incidentDate }}</div>
              </div>
              <div>
                <div style="font-size:11px; color:#94a3b8; margin-bottom:3px;">المُبلّغ المسؤول</div>
                <div style="font-weight:600; color:#cbd5e1; font-size:13px;">{{ rep.reportedBy }}</div>
              </div>
            </div>
          </div>

          <!-- Quantity and Incident Reason Cards -->
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
            <div style="background:#16191d; border:1px solid rgba(239,68,68,0.3); border-radius:10px; padding:14px;">
              <div style="font-size:11px; color:#f87171; font-weight:600; margin-bottom:4px;">الكمية المتضررة / التالفة</div>
              <div style="display:flex; align-items:baseline; gap:6px;">
                <span style="font-size:28px; font-weight:800; color:#ef4444;">{{ rep.damagedQuantity }}</span>
                <span style="font-size:13px; color:#94a3b8;">قطعة</span>
              </div>
              <div style="font-size:11px; color:#94a3b8; margin-top:4px;">تستوجب الخصم من الرصيد الصالح أو الشطب</div>
            </div>

            <div style="background:#16191d; border:1px solid rgba(212,175,55,0.25); border-radius:10px; padding:14px;">
              <div style="font-size:11px; color:#fbbf24; font-weight:600; margin-bottom:4px;">سبب الحادث والتلف</div>
              <div style="font-size:15px; font-weight:700; color:#f8fafc; margin-top:4px;">
                <span *ngIf="rep.incidentReason === 'BrokenBottle'">💥 كسر زجاجة / فلاكون</span>
                <span *ngIf="rep.incidentReason === 'Leakage'">💧 تسريب عطر أو زيت خام</span>
                <span *ngIf="rep.incidentReason === 'ForkliftDrop'">🚜 سقوط أثناء حركة الرافعة</span>
                <span *ngIf="rep.incidentReason === 'WaterDamage'">🌧️ تلف رطوبة أو مياه</span>
              </div>
              <div style="font-size:11px; color:#94a3b8; margin-top:6px;">تصنيف الحادث: {{ rep.incidentReason }}</div>
            </div>
          </div>

          <!-- Incident Notes & Details -->
          <div style="background:#16191d; border:1px solid rgba(148,163,184,0.15); border-radius:10px; padding:14px;">
            <div style="font-size:12px; font-weight:600; color:#cbd5e1; margin-bottom:6px; display:flex; align-items:center; gap:6px;">
              <span class="material-icons" style="font-size:16px; color:#d4af37;">notes</span>
              تقرير المعاينة وتفاصيل الحادث:
            </div>
            <div style="background:#0b0e11; border-radius:8px; padding:12px; font-size:13px; color:#e2e8f0; line-height:1.6; border:1px solid rgba(148,163,184,0.1);">
              {{ rep.notes || 'لا توجد ملاحظات إضافية مسجلة لهذا البلاغ.' }}
            </div>
          </div>

          <!-- Actions Notice -->
          <div *ngIf="rep.status === 'WrittenOff'" style="background:rgba(34,197,94,0.1); border:1px solid rgba(34,197,94,0.3); border-radius:8px; padding:12px; font-size:12px; color:#4ade80; display:flex; align-items:center; gap:8px;">
            <span class="material-icons" style="font-size:18px;">check_circle</span>
            تم شطب هذا البلاغ بالفعل وإحالته للإتلاف المعتمد وخصم الكمية من حركة المخزون.
          </div>
        </div>

        <footer class="rm-modal-footer" style="background:#0e1114; display:flex; justify-content:space-between; align-items:center;">
          <button type="button" class="pp-btn pp-btn-outline" (click)="closeDetailsModal()">
            إلغاء
          </button>
          <div style="display:flex; gap:10px;">
            <button
              *ngIf="rep.status !== 'WrittenOff'"
              type="button"
              class="pp-btn pp-btn-primary"
              style="display:inline-flex; align-items:center; gap:6px;"
              (click)="referSelectedToDamage(rep)"
            >
              <span class="material-icons" style="font-size:17px;">local_fire_department</span>
              إحالة للشطب
            </button>
            <button
              *ngIf="rep.status === 'WrittenOff'"
              type="button"
              class="pp-btn pp-btn-outline"
              disabled
              style="opacity:0.6; cursor:not-allowed;"
            >
              تم الشطب مسبقاً
            </button>
          </div>
        </footer>
      </div>
    </div>
  `,
})
export class ReturnsManagementComponent {
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<'dmg' | 'wo' | 'rma' | 'recall'>('dmg');
  readonly searchQuery = signal('');
  readonly reasonFilter = signal('all');
  readonly statusFilter = signal('all');

  readonly isDamageModalOpen = signal(false);
  readonly isWriteOffModalOpen = signal(false);
  readonly isDetailsModalOpen = signal(false);
  readonly selectedDamageReport = signal<DamageReportItem | null>(null);

  newDamageForm = {
    itemSku: '',
    itemName: '',
    brandName: '',
    batchCode: '',
    locationCode: '',
    damagedQuantity: 1,
    incidentReason: 'BrokenBottle' as const,
    notes: '',
  };

  newWriteOffForm = {
    itemSku: '',
    itemName: '',
    batchCode: '',
    quantity: 1,
    totalCostValue: 500,
    disposalMethod: 'HazardousChemicalIncineration' as const,
  };

  readonly damageReports = signal<DamageReportItem[]>([
    {
      id: 'dmg-1',
      reportNumber: 'DMG-2026-001',
      itemSku: 'PR-SAUV-EDP-100',
      itemName: 'ديور سوفاج أو دو بارفان 100 مل',
      brandName: 'Dior',
      batchCode: 'BATCH-2026-08A',
      locationCode: 'R-01-04',
      damagedQuantity: 8,
      incidentReason: 'BrokenBottle',
      incidentDate: '2026-11-20',
      status: 'Reported',
      reportedBy: 'م. أحمد سمير (المستودع)',
      notes: 'كسر في كرتون الشحن الداخلي وسقوط 8 زجاجات على أرضية الرصيف.',
    },
    {
      id: 'dmg-2',
      reportNumber: 'DMG-2026-002',
      itemSku: 'OIL-OUD-ROYAL-1KG',
      itemName: 'زيت عود ملكي نقي 1 كجم',
      brandName: 'Al-Rehab',
      batchCode: 'LOT-OUD-441',
      locationCode: 'S-02-11',
      damagedQuantity: 2,
      incidentReason: 'Leakage',
      incidentDate: '2026-11-19',
      status: 'Approved',
      reportedBy: 'طارق عبد المنعم (الجودة)',
      notes: 'تسريب في صمام العبوة الألومنيوم مع تلف ملصق SASO.',
    },
    {
      id: 'dmg-3',
      reportNumber: 'DMG-2026-003',
      itemSku: 'PKG-CAP-GOLD-50',
      itemName: 'أغطية زجاجات مذهبة فاخرة 50 مل',
      brandName: 'PackagingPro',
      batchCode: 'CAPS-09-26',
      locationCode: 'P-03-01',
      damagedQuantity: 45,
      incidentReason: 'ForkliftDrop',
      incidentDate: '2026-11-18',
      status: 'WrittenOff',
      reportedBy: 'محمد سامي (السائق)',
      notes: 'اصطدام شوكة الرافعة بحافة الطبلية وتلف جزء من الشحنة.',
    },
    {
      id: 'dmg-4',
      reportNumber: 'DMG-2026-004',
      itemSku: 'PR-BLEU-EDT-150',
      itemName: 'شانيل بلو أو دو تواليت 150 مل',
      brandName: 'Chanel',
      batchCode: 'CH-BL-992',
      locationCode: 'R-02-09',
      damagedQuantity: 4,
      incidentReason: 'BrokenBottle',
      incidentDate: '2026-11-17',
      status: 'Reported',
      reportedBy: 'فني الاستلام',
      notes: 'كسر في القاعدة الزجاجية للزجاجة.',
    },
  ]);

  readonly writeOffs = signal<WriteOffItem[]>([
    {
      id: 'wo-1',
      writeOffNumber: 'WO-2026-001',
      itemSku: 'PKG-CAP-GOLD-50',
      itemName: 'أغطية زجاجات مذهبة فاخرة 50 مل',
      batchCode: 'CAPS-09-26',
      quantity: 45,
      totalCostValue: 1350,
      disposalMethod: 'CertifiedDestruction',
      status: 'Executed',
      approvedBy: 'مدير العمليات',
      executedAt: '2026-11-19',
      certificateRef: 'CERT-DISP-2026-88',
    },
    {
      id: 'wo-2',
      writeOffNumber: 'WO-2026-002',
      itemSku: 'OIL-ROSE-BULG-500',
      itemName: 'زيت ورد بلغاري خام 500 مل',
      batchCode: 'LOT-ROSE-12',
      quantity: 3,
      totalCostValue: 4200,
      disposalMethod: 'HazardousChemicalIncineration',
      status: 'Approved',
      approvedBy: 'رئيس قسم الجودة',
      executedAt: '2026-11-20',
      certificateRef: 'INCIN-APP-0941',
    },
    {
      id: 'wo-3',
      writeOffNumber: 'WO-2026-003',
      itemSku: 'PR-SAUV-EDP-100',
      itemName: 'ديور سوفاج أو دو بارفان 100 مل',
      batchCode: 'BATCH-2026-08A',
      quantity: 8,
      totalCostValue: 3600,
      disposalMethod: 'CertifiedDestruction',
      status: 'PendingApproval',
    },
  ]);

  readonly filteredDamageReports = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const reason = this.reasonFilter();
    const status = this.statusFilter();

    return this.damageReports().filter((item) => {
      const matchesQ =
        !q ||
        item.reportNumber.toLowerCase().includes(q) ||
        item.itemSku.toLowerCase().includes(q) ||
        item.itemName.toLowerCase().includes(q) ||
        item.brandName.toLowerCase().includes(q) ||
        item.batchCode.toLowerCase().includes(q);

      const matchesReason = reason === 'all' || item.incidentReason === reason;
      const matchesStatus = status === 'all' || item.status === status;

      return matchesQ && matchesReason && matchesStatus;
    });
  });

  readonly totalDamagedQty = computed(() =>
    this.damageReports().reduce((sum, item) => sum + item.damagedQuantity, 0)
  );

  readonly brokenBottleCount = computed(() =>
    this.damageReports()
      .filter((i) => i.incidentReason === 'BrokenBottle')
      .reduce((sum, item) => sum + item.damagedQuantity, 0)
  );

  readonly leakageCount = computed(() =>
    this.damageReports()
      .filter((i) => i.incidentReason === 'Leakage')
      .reduce((sum, item) => sum + item.damagedQuantity, 0)
  );

  readonly pendingWriteOffCount = computed(
    () => this.damageReports().filter((i) => i.status !== 'WrittenOff').length
  );

  readonly totalWriteOffQty = computed(() =>
    this.writeOffs().reduce((sum, item) => sum + item.quantity, 0)
  );

  readonly totalWriteOffCost = computed(() =>
    this.writeOffs().reduce((sum, item) => sum + item.totalCostValue, 0)
  );

  readonly executedWriteOffsCount = computed(
    () => this.writeOffs().filter((w) => w.status === 'Executed').length
  );

  readonly pendingWriteOffApprovalCount = computed(
    () => this.writeOffs().filter((w) => w.status === 'PendingApproval').length
  );

  setTab(tab: 'dmg' | 'wo' | 'rma' | 'recall'): void {
    this.activeTab.set(tab);
  }

  openDamageModal(): void {
    this.isDamageModalOpen.set(true);
  }

  closeDamageModal(): void {
    this.isDamageModalOpen.set(false);
  }

  openWriteOffModal(): void {
    this.isWriteOffModalOpen.set(true);
  }

  closeWriteOffModal(): void {
    this.isWriteOffModalOpen.set(false);
  }

  submitDamageReport(): void {
    if (!this.newDamageForm.itemName || !this.newDamageForm.itemSku || this.newDamageForm.damagedQuantity <= 0) {
      this.toast.error('يرجى إدخال كود الصنف واسمه والكمية التالفة بشكل صحيح');
      return;
    }

    const nextId = `dmg-${Date.now()}`;
    const nextNumber = `DMG-2026-${String(this.damageReports().length + 1).padStart(3, '0')}`;
    const newReport: DamageReportItem = {
      id: nextId,
      reportNumber: nextNumber,
      itemSku: this.newDamageForm.itemSku.trim(),
      itemName: this.newDamageForm.itemName.trim(),
      brandName: this.newDamageForm.brandName.trim() || 'Perfumex Brand',
      batchCode: this.newDamageForm.batchCode.trim() || 'BATCH-NEW',
      locationCode: this.newDamageForm.locationCode.trim() || 'R-01-01',
      damagedQuantity: Number(this.newDamageForm.damagedQuantity),
      incidentReason: this.newDamageForm.incidentReason,
      incidentDate: new Date().toISOString().slice(0, 10),
      status: 'Reported',
      reportedBy: 'مسؤول المستودع',
      notes: this.newDamageForm.notes.trim(),
    };

    this.damageReports.update((list) => [newReport, ...list]);
    this.closeDamageModal();
    this.toast.success(`تم قيد بلاغ الهالك رقم ${nextNumber} بنجاح`);
  }

  submitWriteOffRequest(): void {
    if (!this.newWriteOffForm.itemName || this.newWriteOffForm.quantity <= 0) {
      this.toast.error('يرجى تحديد الصنف والكمية المراد شطبها');
      return;
    }

    const nextNum = `WO-2026-${String(this.writeOffs().length + 1).padStart(3, '0')}`;
    const newWo: WriteOffItem = {
      id: `wo-${Date.now()}`,
      writeOffNumber: nextNum,
      itemSku: this.newWriteOffForm.itemSku.trim() || 'SKU-WO',
      itemName: this.newWriteOffForm.itemName.trim(),
      batchCode: this.newWriteOffForm.batchCode.trim() || 'BATCH-WO',
      quantity: Number(this.newWriteOffForm.quantity),
      totalCostValue: Number(this.newWriteOffForm.totalCostValue) || 0,
      disposalMethod: this.newWriteOffForm.disposalMethod,
      status: 'PendingApproval',
    };

    this.writeOffs.update((list) => [newWo, ...list]);
    this.damageReports.update((list) =>
      list.map((r) =>
        r.itemSku === newWo.itemSku && (r.batchCode === newWo.batchCode || !r.batchCode)
          ? { ...r, status: 'WrittenOff' as const }
          : r
      )
    );
    this.closeWriteOffModal();
    this.toast.success(`تم تقديم طلب الشطب رقم ${nextNum} بنجاح`);
  }

  viewDamageDetails(item: DamageReportItem): void {
    this.selectedDamageReport.set(item);
    this.isDetailsModalOpen.set(true);
  }

  closeDetailsModal(): void {
    this.isDetailsModalOpen.set(false);
    this.selectedDamageReport.set(null);
  }

  referSelectedToDamage(item: DamageReportItem): void {
    this.closeDetailsModal();
    this.createWriteOffFromDamage(item);
  }

    createWriteOffFromDamage(item: DamageReportItem): void {
    this.newWriteOffForm = {
      itemSku: item.itemSku,
      itemName: item.itemName,
      batchCode: item.batchCode,
      quantity: item.damagedQuantity,
      totalCostValue: item.damagedQuantity * 150,
      disposalMethod: 'HazardousChemicalIncineration',
    };
    this.activeTab.set('wo');
    this.openWriteOffModal();
  }

  approveWriteOff(wo: WriteOffItem): void {
    this.writeOffs.update((list) =>
      list.map((item) =>
        item.id === wo.id
          ? { ...item, status: 'Approved', approvedBy: 'مدير العمليات' }
          : item
      )
    );
    this.toast.success(`تم اعتماد الشطب لأمر ${wo.writeOffNumber}`);
  }

  executeWriteOff(wo: WriteOffItem): void {
    const certNumber = `CERT-DISP-${Date.now().toString().slice(-4)}`;
    this.writeOffs.update((list) =>
      list.map((item) =>
        item.id === wo.id
          ? {
              ...item,
              status: 'Executed',
              executedAt: new Date().toISOString().slice(0, 10),
              certificateRef: certNumber,
            }
          : item
      )
    );
    this.toast.success(`تم إتلاف الكميات وإصدار شهادة الإعدام ${certNumber}`);
  }
}
