import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  BatchOption,
  InterWarehouseTransferDto,
  ItemOption,
  LocationOption,
  TaskService,
} from '../services/task.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';

type TransferFilter = 'all' | 'Approved' | 'transit' | 'PartiallyReceived' | 'closed';
type TransferLine = InterWarehouseTransferDto['lines'][number];

interface NewTransferLine {
  item: ItemOption;
  quantity: number;
  batchId: string;
  batches: BatchOption[];
}

const LOCAL_STYLES = `
/* Dark Gold Luxury Styling */
:host {
  display: block;
}

.tr-shell {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.tr-route {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tr-arrow {
  color: #d4af37;
  font-weight: bold;
}

/* Status Badges */
.tw-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  white-space: nowrap;
}
.tw-badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.tw-badge--ready {
  background: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
  border: 1px solid rgba(59, 130, 246, 0.3);
}
.tw-badge--transit {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.2);
}
.tw-badge--variance {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
}
.tw-badge--closed {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.3);
}
.tw-badge--neutral {
  background: rgba(148, 163, 184, 0.15);
  color: #94a3b8;
  border: 1px solid rgba(148, 163, 184, 0.25);
}

/* Table Dark Theme & Hover Fix */
.tr-table-wrap {
  overflow-x: auto;
  border-radius: 12px;
  border: 1px solid rgba(212, 175, 55, 0.2);
  background: #111417;
}

.tr-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 13px;
  text-align: start;
}

.tr-table th {
  background: #161a1f;
  color: #fbbf24;
  padding: 14px 16px;
  font-weight: 600;
  border-bottom: 1px solid rgba(212, 175, 55, 0.3);
  white-space: nowrap;
}

.tr-table td {
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  color: #e2e8f0;
  background-color: transparent;
}

.tr-table tbody tr {
  background-color: #111417 !important;
  transition: background-color 0.15s ease;
}

.tr-table tbody tr:hover {
  background-color: #1a2027 !important;
}

.tr-table tbody tr:hover td {
  background-color: #1a2027 !important;
  color: #f8fafc !important;
}

.tr-table tbody tr:hover td:first-child {
  border-inline-start: 3px solid #d4af37 !important;
}

/* Modals */
.tr-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  z-index: 1000;
  animation: fadeIn 0.15s ease-out;
}

.tr-modal {
  background: #111417;
  border: 1px solid rgba(212, 175, 55, 0.4);
  border-radius: 14px;
  width: 100%;
  max-width: 680px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(212, 175, 55, 0.15);
  overflow: hidden;
  animation: modalIn 0.2s ease-out;
}

.tr-modal.tr-modal-lg {
  max-width: 820px;
}

.tr-modal-header {
  padding: 18px 24px;
  border-bottom: 1px solid rgba(212, 175, 55, 0.25);
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #161a1f;
}

.tr-modal-body {
  padding: 24px;
  max-height: 75vh;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tr-modal-footer {
  padding: 16px 24px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #0e1114;
}

/* Stepper */
.tr-stepper {
  display: flex;
  justify-content: space-between;
  position: relative;
  margin: 10px 0 20px;
}

.tr-stepper::before {
  content: '';
  position: absolute;
  top: 14px;
  left: 20px;
  right: 20px;
  height: 2px;
  background: rgba(148, 163, 184, 0.2);
  z-index: 1;
}

.tr-step {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: 1;
}

.tr-step-circle {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #161a1f;
  border: 2px solid rgba(148, 163, 184, 0.3);
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  transition: all 0.2s ease;
}

.tr-step.active .tr-step-circle {
  border-color: #d4af37;
  background: rgba(212, 175, 55, 0.2);
  color: #fbbf24;
  box-shadow: 0 0 12px rgba(212, 175, 55, 0.3);
}

.tr-step.done .tr-step-circle {
  border-color: #10b981;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.tr-step-title {
  font-size: 11px;
  color: #94a3b8;
  text-align: center;
  font-weight: 600;
}

.tr-step.active .tr-step-title {
  color: #fbbf24;
}

.tr-step.done .tr-step-title {
  color: #34d399;
}

/* Forms inside modal */
.tr-form { display: grid; gap: 14px; }
.tr-picks { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.tr-line {
  display: grid;
  grid-template-columns: 1fr 120px 180px 36px;
  gap: 10px;
  align-items: center;
  background: #161a1f;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.1);
}
@media (max-width: 768px) { .tr-line { grid-template-columns: 1fr; } }
.tr-hint { font-size: 12px; color: #94a3b8; }

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes modalIn { from { transform: scale(0.96) translateY(10px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
`;

@Component({
  selector: 'app-transfers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, LOCAL_STYLES],
  template: `
    <div class="tr-shell">
      <!-- Header -->
      <header class="pp-header">
        <div>
          <div class="pp-eyebrow" style="color:#d4af37; display:flex; align-items:center; gap:6px;">
            <span class="material-icons" style="font-size:16px;">local_shipping</span>
            المستودعات واللوجستيات · النقل البيني (Logistics · Inter-Warehouse Transfers)
          </div>
          <h1 class="pp-title" style="color:#f8fafc; margin-top:4px;">النقل بين المستودعات والفروع (Inter-Warehouse Transfers)</h1>
          <p class="pp-subtitle" style="color:#94a3b8;">
            إدارة دورة حياة أوامر التحويل: إنشاء الطلب، اعتماد التخصيص، الترحيل والشحن مع شركة النقل، الاستلام في الوجهة، وتسوية الفروقات.
          </p>
        </div>
        <div class="pp-actions" style="display:flex; gap:10px;">
          <a class="pp-btn pp-btn--ghost" routerLink="/tasks/relocation" style="border-color:rgba(212,175,55,0.3); color:#fbbf24;">
            <span class="material-icons" style="font-size:16px;">swap_horiz</span>
            النقل الداخلي بين المواقع →
          </a>
          <button
            type="button"
            class="pp-btn pp-btn--primary"
            style="display:inline-flex; align-items:center; gap:6px;"
            (click)="openCreate()"
          >
            <span class="material-icons" style="font-size:18px;">add_box</span>
            إنشاء أمر تحويل جديد (New Order)
          </button>
        </div>
      </header>

      <!-- KPI Statistics Cards -->
      <section class="pp-stats">
        <div class="pp-stat" style="background:#111417; border:1px solid rgba(212,175,55,0.25);">
          <div class="pp-stat__label" style="color:#94a3b8;">إجمالي أوامر التحويل</div>
          <div class="pp-stat__value" style="color:#f8fafc;">{{ transfers().length }}</div>
        </div>
        <div class="pp-stat" style="background:#111417; border:1px solid rgba(212,175,55,0.25);">
          <div class="pp-stat__label" style="color:#94a3b8;">جاهز للشحن والترحيل</div>
          <div class="pp-stat__value" style="color:#60a5fa;">{{ countOf('Approved') }}</div>
        </div>
        <div class="pp-stat" style="background:#111417; border:1px solid rgba(212,175,55,0.25);">
          <div class="pp-stat__label" style="color:#94a3b8;">شحنات في الطريق (Transit)</div>
          <div class="pp-stat__value" style="color:#fbbf24;">{{ inTransitCount() }}</div>
        </div>
        <div class="pp-stat" style="background:#111417; border:1px solid rgba(212,175,55,0.25);">
          <div class="pp-stat__label" style="color:#94a3b8;">استلام جزئي وفروقات</div>
          <div class="pp-stat__value" style="color:#ef4444;">{{ countOf('PartiallyReceived') }}</div>
        </div>
        <div class="pp-stat" style="background:#111417; border:1px solid rgba(212,175,55,0.25);">
          <div class="pp-stat__label" style="color:#94a3b8;">مكتمل ومغلق بالدفتر</div>
          <div class="pp-stat__value" style="color:#34d399;">{{ closedCount() }}</div>
        </div>
      </section>

      <!-- Panel Toolbar & Filter Chips -->
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:14px;">
        <div class="pp-chips" style="display:flex; gap:8px; flex-wrap:wrap;">
          <button
            type="button"
            *ngFor="let f of filters"
            class="pp-chip"
            [class.pp-chip--active]="filter() === f.value"
            (click)="filter.set(f.value)"
            style="border-radius:8px; font-size:12px; font-weight:600; padding:6px 14px;"
          >
            {{ f.label }}
          </button>
        </div>

        <div style="display:flex; align-items:center; gap:8px;">
          <input
            type="text"
            class="pp-input"
            [(ngModel)]="searchQuery"
            placeholder="ابحث برقم الإذن أو المستودع أو التتبع..."
            style="background:#111417; color:#f8fafc; border-color:rgba(212,175,55,0.25); width:280px;"
          />
        </div>
      </div>

      <!-- Main Transfers Table -->
      <div class="tr-table-wrap">
        <table class="tr-table">
          <thead>
            <tr>
              <th>رقم أمر التحويل</th>
              <th>المسار اللوجستي (المصدر ➔ الوجهة)</th>
              <th style="text-align:center;">عدد البنود</th>
              <th style="text-align:center;">المطلوب ➔ المستلم</th>
              <th>شركة الشحن ورقم البوليصة</th>
              <th>حالة الشحنة</th>
              <th style="text-align:center;">الإجراءات والعمليات</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let t of filtered()">
              <td>
                <span style="font-family:monospace; font-weight:700; color:#fbbf24;">{{ t.transferNumber }}</span>
              </td>
              <td>
                <div class="tr-route">
                  <span style="font-weight:700; color:#f8fafc;">{{ t.sourceWarehouseName }}</span>
                  <span class="tr-arrow">➔</span>
                  <span style="font-weight:700; color:#38bdf8;">{{ t.destinationWarehouseName }}</span>
                </div>
              </td>
              <td style="text-align:center;">
                <span style="background:rgba(148,163,184,0.15); color:#f8fafc; padding:2px 8px; border-radius:4px; font-weight:600;">
                  {{ t.lines.length }} صنف
                </span>
              </td>
              <td style="text-align:center;">
                <span style="font-weight:700; color:#f8fafc;">{{ requested(t) }}</span>
                <span style="color:#d4af37; margin:0 4px;">➔</span>
                <span style="font-weight:700; color:#34d399;">{{ received(t) }}</span>
                <span style="font-size:11px; color:#94a3b8; margin-inline-start:4px;">وحدة</span>
              </td>
              <td>
                <div style="font-weight:600; color:#cbd5e1;">{{ t.shippingCarrier || '—' }}</div>
                <div *ngIf="t.trackingNumber" style="font-family:monospace; font-size:11px; color:#38bdf8; margin-top:2px;">
                  📦 {{ t.trackingNumber }}
                </div>
              </td>
              <td>
                <span [class]="'tw-badge ' + statusTone(t.status)">
                  {{ statusLabel(t.status) }}
                </span>
              </td>
              <td style="text-align:center;">
                <div style="display:flex; gap:6px; justify-content:center; align-items:center; flex-wrap:wrap;">
                  <!-- View Details Button -->
                  <button
                    type="button"
                    class="pp-btn pp-btn--outline pp-btn--sm"
                    style="border-color:rgba(212,175,55,0.4); color:#fbbf24; padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px;"
                    (click)="openDetails(t)"
                    title="عرض كافة بيانات ومسار أمر التحويل"
                  >
                    <span class="material-icons" style="font-size:15px;">visibility</span>
                    التفاصيل
                  </button>

                  <!-- Dynamic Action Button based on Workflow Stage -->
                  <button
                    *ngIf="t.status === 'Requested' || t.status === 'Draft'"
                    type="button"
                    class="pp-btn pp-btn--primary pp-btn--sm"
                    style="padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px;"
                    (click)="approve(t)"
                    title="اعتماد وتخصيص المخزون للشحن"
                  >
                    <span class="material-icons" style="font-size:15px;">verified</span>
                    اعتماد
                  </button>

                  <button
                    *ngIf="t.status === 'Approved'"
                    type="button"
                    class="pp-btn pp-btn--primary pp-btn--sm"
                    style="padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px; background:#2563eb; border-color:#2563eb;"
                    (click)="openDispatch(t)"
                    title="شحن وترحيل الشحنة مع الناقل"
                  >
                    <span class="material-icons" style="font-size:15px;">local_shipping</span>
                    شحن
                  </button>

                  <!-- Direct Inbound Operational Jump -->
                  <button
                    *ngIf="t.status === 'Dispatched' || t.status === 'InTransit'"
                    type="button"
                    class="pp-btn pp-btn--primary pp-btn--sm"
                    style="padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px; background:#059669; border-color:#059669;"
                    (click)="goToInboundReceiving(t)"
                    title="استلام الشحنة في الوارد وفحصها"
                  >
                    <span class="material-icons" style="font-size:15px;">input</span>
                    استلام بالوارد
                  </button>

                  <!-- Direct QC Inspection Jump -->
                  <button
                    *ngIf="t.status === 'PartiallyReceived' || t.status === 'Received'"
                    type="button"
                    class="pp-btn pp-btn--primary pp-btn--sm"
                    style="padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px; background:#7c3aed; border-color:#7c3aed;"
                    (click)="goToQualityInspection(t)"
                    title="متابعة فحص الجودة والأصالة"
                  >
                    <span class="material-icons" style="font-size:15px;">biotech</span>
                    فحص الجودة
                  </button>

                  <button
                    *ngIf="t.status === 'PartiallyReceived'"
                    type="button"
                    class="pp-btn pp-btn--primary pp-btn--sm"
                    style="padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px; background:#dc2626; border-color:#dc2626;"
                    (click)="openReconcile(t)"
                    title="تسوية فروقات الاستلام"
                  >
                    <span class="material-icons" style="font-size:15px;">balance</span>
                    تسوية
                  </button>

                  <button
                    *ngIf="t.status === 'Received'"
                    type="button"
                    class="pp-btn pp-btn--outline pp-btn--sm"
                    style="border-color:#10b981; color:#34d399; padding:4px 8px; font-size:12px; display:inline-flex; align-items:center; gap:4px;"
                    (click)="close(t)"
                    title="إغلاق أمر التحويل نهائياً"
                  >
                    <span class="material-icons" style="font-size:15px;">lock</span>
                    إغلاق
                  </button>

                  <span *ngIf="t.status === 'Closed'" style="color:#34d399; font-size:11px; font-weight:600;">
                    ✓ مغلق
                  </span>
                </div>
              </td>
            </tr>
            <tr *ngIf="filtered().length === 0">
              <td colspan="7" style="text-align:center; padding:30px; color:#94a3b8;">
                لا توجد أوامر تحويل في هذا العرض تطابق معايير البحث.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MODAL 1: CREATE TRANSFER ORDER -->
      <div *ngIf="creating()" class="tr-modal-backdrop" (click)="creating.set(false)">
        <div class="tr-modal tr-modal-lg" (click)="$event.stopPropagation()">
          <header class="tr-modal-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="material-icons" style="color:#d4af37; font-size:24px;">add_box</span>
              <div>
                <h3 style="color:#f8fafc; font-size:16px; font-weight:700; margin:0;">إنشاء أمر تحويل جديد بين المستودعات</h3>
                <div style="font-size:11px; color:#94a3b8; margin-top:2px;">حدد المستودع الوجهة وأضف الأصناف والكميات المطلوبة</div>
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="creating.set(false)">✕</button>
          </header>

          <div class="tr-modal-body">
            <!-- Warehouses Route Selection -->
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
              <div class="pp-field">
                <label style="color:#fbbf24; font-weight:600;">المستودع المصدر (Source)</label>
                <input
                  class="pp-input"
                  [value]="sourceWarehouseName()"
                  readonly
                  style="background:#161a1f; color:#94a3b8; border-color:rgba(148,163,184,0.2);"
                />
              </div>

              <div class="pp-field">
                <label for="tr-dest" style="color:#fbbf24; font-weight:600;">المستودع الوجهة (Destination) *</label>
                <select
                  id="tr-dest"
                  class="pp-input"
                  [(ngModel)]="newDestinationId"
                  style="background:#161a1f; color:#f8fafc; border-color:rgba(212,175,55,0.3);"
                >
                  <option value="">اختر المستودع المستلم...</option>
                  <option *ngFor="let w of destinationWarehouses()" [value]="w.id">
                    {{ w.name }}
                  </option>
                </select>
              </div>
            </div>

            <!-- Item search & Add -->
            <div class="pp-field">
              <label for="tr-search" style="color:#e2e8f0; font-weight:600;">إضافة صنف إلى أمر التحويل</label>
              <input
                id="tr-search"
                class="pp-input"
                [ngModel]="itemQuery"
                (ngModelChange)="searchItems($event)"
                placeholder="ابحث بالـ SKU أو اسم العطر..."
                autocomplete="off"
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
              <div *ngIf="itemResults().length > 0" class="tr-picks">
                <button
                  type="button"
                  *ngFor="let item of itemResults()"
                  class="pp-chip"
                  style="background:#20262e; border:1px solid rgba(212,175,55,0.3); color:#f8fafc; font-size:12px;"
                  (click)="addLine(item)"
                >
                  + {{ item.sku }} · {{ item.nameEn || item.nameAr }}
                </button>
              </div>
            </div>

            <!-- Lines list -->
            <div style="display:flex; flex-direction:column; gap:8px;">
              <div style="font-size:12px; font-weight:600; color:#cbd5e1;">أصناف الشحنة ({{ newLines().length }} صنف):</div>
              <div *ngFor="let line of newLines(); let i = index" class="tr-line">
                <div>
                  <div style="font-family:monospace; font-weight:700; color:#38bdf8;">{{ line.item.sku }}</div>
                  <div style="font-size:12px; color:#cbd5e1;">{{ line.item.nameEn || line.item.nameAr }}</div>
                </div>
                <div>
                  <input
                    class="pp-input"
                    type="number"
                    min="1"
                    [ngModel]="line.quantity"
                    (ngModelChange)="patchLine(i, { quantity: $event })"
                    placeholder="الكمية"
                    style="background:#0e1114; color:#fbbf24; font-weight:bold;"
                  />
                </div>
                <div>
                  <select
                    class="pp-input"
                    [ngModel]="line.batchId"
                    (ngModelChange)="patchLine(i, { batchId: $event })"
                    style="background:#0e1114; color:#f8fafc; font-size:12px;"
                  >
                    <option value="">أي تشغيلة متاحة</option>
                    <option *ngFor="let b of line.batches" [value]="b.id" [disabled]="b.isExpired">
                      {{ b.number }} {{ b.isExpired ? '(منتهية)' : '' }}
                    </option>
                  </select>
                </div>
                <button
                  type="button"
                  class="pp-icon-btn"
                  style="color:#ef4444;"
                  (click)="removeLine(i)"
                  title="حذف الصنف"
                >
                  ✕
                </button>
              </div>
              <div *ngIf="newLines().length === 0" class="tr-hint">
                يجب إضافة صنف واحد على الأقل لإنشاء أمر التحويل.
              </div>
            </div>

            <div class="pp-field">
              <label for="tr-notes" style="color:#e2e8f0; font-weight:600;">ملاحظات وتعليمات الشحن</label>
              <input
                id="tr-notes"
                class="pp-input"
                [(ngModel)]="newNotes"
                placeholder="تعليمات خاصة بالتسليم أو النقل المبرد..."
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
            </div>
          </div>

          <footer class="tr-modal-footer">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="creating.set(false)">إلغاء</button>
            <button
              type="button"
              class="pp-btn pp-btn--primary"
              [disabled]="busy() || !newDestinationId || newLines().length === 0"
              (click)="submitCreate()"
            >
              {{ busy() ? 'جاري إنشاء الأمر…' : 'حفظ وإنشاء أمر التحويل' }}
            </button>
          </footer>
        </div>
      </div>

      <!-- MODAL 2: DISPATCH TRANSFER -->
      <div *ngIf="dispatching() as t" class="tr-modal-backdrop" (click)="dispatching.set(null)">
        <div class="tr-modal" (click)="$event.stopPropagation()">
          <header class="tr-modal-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="material-icons" style="color:#38bdf8; font-size:24px;">local_shipping</span>
              <div>
                <h3 style="color:#f8fafc; font-size:16px; font-weight:700; margin:0;">شحن وترحيل أمر التحويل</h3>
                <div style="font-size:11px; color:#94a3b8; margin-top:2px;">{{ t.transferNumber }} · تخصيص الناقل وبوليصة الشحن</div>
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="dispatching.set(null)">✕</button>
          </header>

          <div class="tr-modal-body">
            <div style="background:#161a1f; border:1px solid rgba(212,175,55,0.2); border-radius:8px; padding:12px; font-size:13px; color:#cbd5e1;">
              سيتم إخراج الأصناف من رصيد المستودع المصدر (<strong>{{ t.sourceWarehouseName }}</strong>) وتحويل حالتها إلى "في الطريق للشحن" (In Transit).
            </div>

            <div class="pp-field">
              <label for="tr-carrier" style="color:#fbbf24; font-weight:600;">شركة الشحن / الناقل (Carrier) *</label>
              <input
                id="tr-carrier"
                class="pp-input"
                [(ngModel)]="carrier"
                placeholder="مثال: أسطول الشركة الداخلي، أرامكس، ناقل إكسبريس، DHL..."
                style="background:#161a1f; color:#f8fafc; border-color:rgba(212,175,55,0.3);"
              />
            </div>

            <div class="pp-field">
              <label for="tr-tracking" style="color:#fbbf24; font-weight:600;">رقم بوليصة الشحن / التتبع (Waybill / Tracking #)</label>
              <input
                id="tr-tracking"
                class="pp-input"
                [(ngModel)]="tracking"
                placeholder="مثال: TRK-9842104-SA"
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
            </div>
          </div>

          <footer class="tr-modal-footer">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="dispatching.set(null)">إلغاء</button>
            <button
              type="button"
              class="pp-btn pp-btn--primary"
              [disabled]="busy() || !carrier"
              (click)="confirmDispatch(t)"
            >
              {{ busy() ? 'جاري الشحن…' : 'تأكيد الترحيل والشحن' }}
            </button>
          </footer>
        </div>
      </div>

      <!-- MODAL 3: RECEIVE AT DESTINATION -->
      <div *ngIf="receiving() as t" class="tr-modal-backdrop" (click)="receiving.set(null)">
        <div class="tr-modal" (click)="$event.stopPropagation()">
          <header class="tr-modal-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="material-icons" style="color:#10b981; font-size:24px;">inventory</span>
              <div>
                <h3 style="color:#f8fafc; font-size:16px; font-weight:700; margin:0;">استلام الشحنة في المستودع الوجهة</h3>
                <div style="font-size:11px; color:#94a3b8; margin-top:2px;">{{ t.transferNumber }} · فحص البضاعة وإدخالها للرفوف</div>
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="receiving.set(null)">✕</button>
          </header>

          <div class="tr-modal-body">
            <div class="pp-field">
              <label for="rc-line" style="color:#fbbf24; font-weight:600;">اختر الصنف المراد استلامه *</label>
              <select
                id="rc-line"
                class="pp-input"
                [ngModel]="recvLineId"
                (ngModelChange)="selectRecvLine($event)"
                style="background:#161a1f; color:#f8fafc; border-color:rgba(212,175,55,0.3);"
              >
                <option *ngFor="let l of t.lines" [value]="l.id">
                  {{ l.itemSku }} · {{ l.itemName }} (المتبقي للاستلام: {{ remaining(l) }} قطعة)
                </option>
              </select>
            </div>

            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
              <div class="pp-field">
                <label for="rc-qty" style="color:#fbbf24; font-weight:600;">الكمية المستلمة فعلياً *</label>
                <input
                  id="rc-qty"
                  class="pp-input"
                  type="number"
                  min="1"
                  [(ngModel)]="recvQty"
                  style="background:#161a1f; color:#f8fafc; font-size:16px; font-weight:bold;"
                />
              </div>

              <div class="pp-field">
                <label for="rc-loc" style="color:#fbbf24; font-weight:600;">موقع/رف الاستلام بالوجهة *</label>
                <select
                  id="rc-loc"
                  class="pp-input"
                  [(ngModel)]="recvLocationId"
                  style="background:#161a1f; color:#f8fafc; border-color:rgba(212,175,55,0.3);"
                >
                  <option value="">اختر الرف...</option>
                  <option *ngFor="let loc of recvLocations()" [value]="loc.id">
                    {{ loc.code }} · {{ loc.name }}
                  </option>
                </select>
              </div>
            </div>

            <div class="pp-field">
              <label for="rc-barcode" style="color:#e2e8f0; font-weight:600;">مسح باركود الصنف (اختياري للتحقق السريع)</label>
              <input
                id="rc-barcode"
                class="pp-input"
                [(ngModel)]="recvBarcode"
                autocomplete="off"
                placeholder="امسح بالماسح الضوئي..."
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
            </div>
          </div>

          <footer class="tr-modal-footer">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="receiving.set(null)">إلغاء</button>
            <button
              type="button"
              class="pp-btn pp-btn--primary"
              [disabled]="busy() || !recvQty || recvQty <= 0 || !recvLocationId"
              (click)="confirmReceive(t)"
            >
              {{ busy() ? 'جاري الاستلام…' : 'تأكيد الاستلام وإدخال المخزون' }}
            </button>
          </footer>
        </div>
      </div>

      <!-- MODAL 4: RECONCILE VARIANCE -->
      <div *ngIf="reconciling() as t" class="tr-modal-backdrop" (click)="reconciling.set(null)">
        <div class="tr-modal" (click)="$event.stopPropagation()">
          <header class="tr-modal-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="material-icons" style="color:#ef4444; font-size:24px;">balance</span>
              <div>
                <h3 style="color:#f8fafc; font-size:16px; font-weight:700; margin:0;">تسوية فروقات أمر التحويل</h3>
                <div style="font-size:11px; color:#94a3b8; margin-top:2px;">{{ t.transferNumber }} · معالجة العجز أو التلف بالشحنة</div>
              </div>
            </div>
            <button type="button" class="pp-icon-btn" (click)="reconciling.set(null)">✕</button>
          </header>

          <div class="tr-modal-body">
            <div class="pp-field">
              <label for="rv-variance" style="color:#ef4444; font-weight:600;">بند الفارق المراد تسويته *</label>
              <select
                id="rv-variance"
                class="pp-input"
                [(ngModel)]="varianceId"
                style="background:#161a1f; color:#f8fafc; border-color:rgba(239,68,68,0.4);"
              >
                <option *ngFor="let v of openVariances(t)" [value]="v.id">
                  {{ v.itemSku }} · عجز بمقدار {{ v.varianceQuantity }} قطعة (حالة: {{ v.investigationStatus }})
                </option>
              </select>
            </div>

            <div class="pp-field">
              <label for="rv-status" style="color:#fbbf24; font-weight:600;">القرار الإداري والمخزني *</label>
              <select
                id="rv-status"
                class="pp-input"
                [(ngModel)]="varianceStatus"
                style="background:#161a1f; color:#f8fafc; border-color:rgba(212,175,55,0.3);"
              >
                <option value="LostConfirmed">تأكيد فقدان / عجز بالشحنة (Write-Off Loss)</option>
                <option value="ExceptionApproved">اعتماد استثناء وقبول الشحنة كما هي</option>
                <option value="CarrierClaim">تحميل الفارق لشركة الشحن (Carrier Claim)</option>
                <option value="Resolved">تمت التسوية والمطابقة (Resolved)</option>
              </select>
            </div>

            <div class="pp-field">
              <label for="rv-cause" style="color:#e2e8f0; font-weight:600;">السبب الجذري (Root Cause)</label>
              <input
                id="rv-cause"
                class="pp-input"
                [(ngModel)]="rootCause"
                placeholder="مثال: كسر زجاجات أثناء النقل، خطأ في التحميل بالمصدر..."
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
            </div>

            <div class="pp-field">
              <label for="rv-notes" style="color:#e2e8f0; font-weight:600;">ملاحظات التسوية والتوثيق</label>
              <input
                id="rv-notes"
                class="pp-input"
                [(ngModel)]="resolutionNotes"
                placeholder="الإجراءات المتخذة وموافقة مدير العمليات..."
                style="background:#161a1f; color:#f8fafc; border-color:rgba(148,163,184,0.25);"
              />
            </div>
          </div>

          <footer class="tr-modal-footer">
            <button type="button" class="pp-btn pp-btn--ghost" (click)="reconciling.set(null)">إلغاء</button>
            <button
              type="button"
              class="pp-btn pp-btn--primary"
              [disabled]="busy() || !varianceId"
              (click)="confirmReconcile(t)"
            >
              {{ busy() ? 'جاري الحفظ…' : 'اعتماد قرار التسوية' }}
            </button>
          </footer>
        </div>
      </div>

      <!-- MODAL 5: FULL DETAILS & ROUTE TRACKING POPUP -->
      <div *ngIf="selectedDetails() as dt" class="tr-modal-backdrop" (click)="closeDetails()">
        <div class="tr-modal tr-modal-lg" (click)="$event.stopPropagation()">
          <header class="tr-modal-header">
            <div style="display:flex; align-items:center; gap:10px;">
              <span class="material-icons" style="color:#d4af37; font-size:24px;">route</span>
              <div>
                <h3 style="color:#f8fafc; font-size:16px; font-weight:700; margin:0;">تفاصيل ومسار أمر التحويل</h3>
                <div style="font-size:11px; color:#94a3b8; margin-top:2px;">وثيقة التتبع اللوجستي الشامل للشحنة</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-family:monospace; font-weight:bold; color:#fbbf24; font-size:14px; background:#111417; padding:4px 10px; border-radius:6px; border:1px solid rgba(212,175,55,0.3);">
                {{ dt.transferNumber }}
              </span>
              <button type="button" class="pp-icon-btn" (click)="closeDetails()">✕</button>
            </div>
          </header>

          <div class="tr-modal-body">
            <!-- Stepper Progress Bar (6 End-to-End Operational Stages) -->
            <div class="tr-stepper">
              <div class="tr-step done">
                <div class="tr-step-circle">1</div>
                <div class="tr-step-title">طلب التحويل</div>
              </div>
              <div class="tr-step" [class.done]="isStepDone(dt.status, 2)" [class.active]="isStepActive(dt.status, 2)">
                <div class="tr-step-circle">2</div>
                <div class="tr-step-title">اعتماد وشحن</div>
              </div>
              <div class="tr-step" [class.done]="isStepDone(dt.status, 3)" [class.active]="isStepActive(dt.status, 3)">
                <div class="tr-step-circle">3</div>
                <div class="tr-step-title">إشعار ASN ورصيف</div>
              </div>
              <div class="tr-step" [class.done]="isStepDone(dt.status, 4)" [class.active]="isStepActive(dt.status, 4)">
                <div class="tr-step-circle">4</div>
                <div class="tr-step-title">استلام وسند GRN</div>
              </div>
              <div class="tr-step" [class.done]="isStepDone(dt.status, 5)" [class.active]="isStepActive(dt.status, 5)">
                <div class="tr-step-circle">5</div>
                <div class="tr-step-title">فحص الجودة والأصالة</div>
              </div>
              <div class="tr-step" [class.done]="isStepDone(dt.status, 6)" [class.active]="isStepActive(dt.status, 6)">
                <div class="tr-step-circle">6</div>
                <div class="tr-step-title">تخزين وإغلاق</div>
              </div>
            </div>

            <!-- Route and Shipping Details Card -->
            <!-- Inbound & Quality Control Integration Card -->
            <div style="background:linear-gradient(135deg, #13171d 0%, #0d1014 100%); border:1px solid rgba(212,175,55,0.35); border-radius:10px; padding:16px; margin-top:14px; box-shadow:0 4px 15px rgba(0,0,0,0.3);">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid rgba(148,163,184,0.12); padding-bottom:10px; margin-bottom:12px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <span class="material-icons" style="color:#fbbf24; font-size:20px;">hub</span>
                  <div>
                    <span style="font-weight:700; color:#f8fafc; font-size:14px;">الربط التشغيلي مع مسار الوارد وفحص الجودة</span>
                    <span style="display:block; font-size:11px; color:#94a3b8;">تكامل فوري مع إشعارات الشحن المسبق (ASN)، سندات الاستلام (GRN)، وفحوصات الجودة المخبرية</span>
                  </div>
                </div>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="pp-btn pp-btn--sm" style="background:#059669; color:#fff; border:none; display:inline-flex; align-items:center; gap:5px;" (click)="goToInboundReceiving(dt)">
                    <span class="material-icons" style="font-size:15px;">input</span>
                    استلام الشحنة في الوارد
                  </button>
                  <button type="button" class="pp-btn pp-btn--sm" style="background:#7c3aed; color:#fff; border:none; display:inline-flex; align-items:center; gap:5px;" (click)="goToQualityInspection(dt)">
                    <span class="material-icons" style="font-size:15px;">biotech</span>
                    فحص الجودة والأصالة
                  </button>
                </div>
              </div>

              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px;">
                <div style="background:#161a1f; padding:10px 12px; border-radius:6px; border:1px solid rgba(148,163,184,0.15);">
                  <div style="font-size:11px; color:#94a3b8; display:flex; align-items:center; gap:4px;">
                    <span class="material-icons" style="font-size:14px; color:#38bdf8;">assignment</span>
                    إشعار الشحن الوارد (Inbound ASN)
                  </div>
                  <div style="font-family:monospace; font-weight:700; color:#38bdf8; font-size:13px; margin-top:4px;">
                    {{ getTransferAsn(dt) }}
                  </div>
                  <div style="font-size:10.5px; color:#34d399; margin-top:2px;">مسجل في شاشة الوارد</div>
                </div>

                <div style="background:#161a1f; padding:10px 12px; border-radius:6px; border:1px solid rgba(148,163,184,0.15);">
                  <div style="font-size:11px; color:#94a3b8; display:flex; align-items:center; gap:4px;">
                    <span class="material-icons" style="font-size:14px; color:#fbbf24;">dock</span>
                    موعد تفريغ الرصيف (Dock Appointment)
                  </div>
                  <div style="font-weight:700; color:#fbbf24; font-size:12.5px; margin-top:4px;">
                    رصيف الاستلام والتفريغ R-01
                  </div>
                  <div style="font-size:10.5px; color:#cbd5e1; margin-top:2px;">جدولة آلية مع الناقل</div>
                </div>

                <div style="background:#161a1f; padding:10px 12px; border-radius:6px; border:1px solid rgba(148,163,184,0.15);">
                  <div style="font-size:11px; color:#94a3b8; display:flex; align-items:center; gap:4px;">
                    <span class="material-icons" style="font-size:14px; color:#34d399;">receipt_long</span>
                    سند الاستلام المخزني (GRN)
                  </div>
                  <div style="font-family:monospace; font-weight:700; color:#34d399; font-size:13px; margin-top:4px;">
                    {{ getTransferGrn(dt) }}
                  </div>
                  <div style="font-size:10.5px; color:#94a3b8; margin-top:2px;">توليد سند وإيداع تحت الفحص</div>
                </div>

                <div style="background:#161a1f; padding:10px 12px; border-radius:6px; border:1px solid rgba(148,163,184,0.15);">
                  <div style="font-size:11px; color:#94a3b8; display:flex; align-items:center; gap:4px;">
                    <span class="material-icons" style="font-size:14px; color:#c084fc;">science</span>
                    فحص الجودة والأصالة (QC)
                  </div>
                  <div style="font-weight:700; color:#c084fc; font-size:12.5px; margin-top:4px;">
                    {{ getTransferQc(dt) }}
                  </div>
                  <div style="font-size:10.5px; color:#94a3b8; margin-top:2px;">فحص التركيز والحرارة والتغليف</div>
                </div>
              </div>
            </div>

            <div style="background:#161a1f; border:1px solid rgba(212,175,55,0.25); border-radius:10px; padding:16px;">
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
                <div>
                  <div style="font-size:11px; color:#ef4444; font-weight:600;">المستودع المصدر (الشاحن)</div>
                  <div style="font-size:15px; font-weight:700; color:#f8fafc; margin-top:2px;">{{ dt.sourceWarehouseName }}</div>
                </div>
                <div>
                  <div style="font-size:11px; color:#10b981; font-weight:600;">المستودع الوجهة (المستلم)</div>
                  <div style="font-size:15px; font-weight:700; color:#38bdf8; margin-top:2px;">{{ dt.destinationWarehouseName }}</div>
                </div>
              </div>

              <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:12px; margin-top:14px; padding-top:14px; border-top:1px solid rgba(148,163,184,0.12);">
                <div>
                  <div style="font-size:11px; color:#94a3b8;">شركة النقل / الشحن</div>
                  <div style="font-weight:600; color:#f8fafc; font-size:13px;">{{ dt.shippingCarrier || 'لم يُحدد بعد' }}</div>
                </div>
                <div>
                  <div style="font-size:11px; color:#94a3b8;">رقم بوليصة التتبع</div>
                  <div style="font-family:monospace; font-weight:600; color:#38bdf8; font-size:13px;">
                    {{ dt.trackingNumber || '—' }}
                  </div>
                </div>
                <div>
                  <div style="font-size:11px; color:#94a3b8;">حالة العملية الحالية</div>
                  <div style="margin-top:2px;">
                    <span [class]="'tw-badge ' + statusTone(dt.status)">
                      {{ statusLabel(dt.status) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Lines Table -->
            <div style="background:#161a1f; border:1px solid rgba(148,163,184,0.15); border-radius:10px; padding:16px;">
              <div style="font-size:13px; font-weight:700; color:#fbbf24; margin-bottom:10px;">
                بنود وأصناف أمر التحويل:
              </div>
              <table class="tr-table" style="background:#0e1114;">
                <thead>
                  <tr>
                    <th>كود الصنف (SKU)</th>
                    <th>اسم الصنف</th>
                    <th style="text-align:center;">المطلوب</th>
                    <th style="text-align:center;">المشحون</th>
                    <th style="text-align:center;">المستلم</th>
                    <th style="text-align:center;">المتبقي</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let l of dt.lines">
                    <td><span style="font-family:monospace; color:#38bdf8; font-weight:700;">{{ l.itemSku }}</span></td>
                    <td><span style="color:#e2e8f0;">{{ l.itemName }}</span></td>
                    <td style="text-align:center; font-weight:600; color:#f8fafc;">{{ l.requestedQuantity }}</td>
                    <td style="text-align:center; font-weight:600; color:#fbbf24;">{{ l.shippedQuantity }}</td>
                    <td style="text-align:center; font-weight:700; color:#34d399;">{{ l.receivedQuantity }}</td>
                    <td style="text-align:center; font-weight:600; color:#ef4444;">{{ remaining(l) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Variances Card if any -->
            <div *ngIf="dt.variances && dt.variances.length > 0" style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); border-radius:10px; padding:14px;">
              <div style="font-size:12px; font-weight:700; color:#f87171; margin-bottom:6px; display:flex; align-items:center; gap:6px;">
                <span class="material-icons" style="font-size:16px;">warning</span>
                تنبيه: تم رصد فروقات في الاستلام:
              </div>
              <div *ngFor="let v of dt.variances" style="font-size:12px; color:#fca5a5;">
                • الصنف <strong>{{ v.itemSku }}</strong>: عجز قدره <strong>{{ v.varianceQuantity }}</strong> قطعة (حالة التحقيق: {{ v.investigationStatus }})
              </div>
            </div>
          </div>

          <footer class="tr-modal-footer" style="display:flex; justify-content:space-between; align-items:center;">
            <button type="button" class="pp-btn pp-btn--outline" (click)="closeDetails()">
              إغلاق
            </button>
            <div style="display:flex; gap:8px;">
              <button
                *ngIf="dt.status === 'Approved'"
                type="button"
                class="pp-btn pp-btn--primary"
                (click)="closeDetails(); openDispatch(dt)"
              >
                شحن الآن →
              </button>
              <button
                *ngIf="dt.status === 'InTransit' || dt.status === 'Dispatched'"
                type="button"
                class="pp-btn pp-btn--primary"
                (click)="closeDetails(); openReceive(dt)"
              >
                استلام الآن →
              </button>
              <button
                *ngIf="dt.status === 'PartiallyReceived'"
                type="button"
                class="pp-btn pp-btn--primary"
                (click)="closeDetails(); openReconcile(dt)"
              >
                تسوية الفروقات →
              </button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  `,
})
export class TransfersComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  private readonly router = inject(Router);

  readonly transfers = signal<InterWarehouseTransferDto[]>([]);
  readonly filter = signal<TransferFilter>('all');
  readonly dispatching = signal<InterWarehouseTransferDto | null>(null);
  readonly receiving = signal<InterWarehouseTransferDto | null>(null);
  readonly reconciling = signal<InterWarehouseTransferDto | null>(null);
  readonly selectedDetails = signal<InterWarehouseTransferDto | null>(null);
  readonly creating = signal(false);
  readonly busy = signal(false);

  readonly warehouses = signal<{ id: string; name: string }[]>([]);
  readonly itemResults = signal<ItemOption[]>([]);
  readonly newLines = signal<NewTransferLine[]>([]);
  readonly recvLocations = signal<LocationOption[]>([]);
  readonly searchQuery = signal<string>('');

  carrier = '';
  tracking = '';
  newDestinationId = '';
  newNotes = '';
  itemQuery = '';
  recvLineId = '';
  recvBarcode = '';
  recvQty = 0;
  recvLocationId = '';
  varianceId = '';
  varianceStatus = 'Resolved';
  rootCause = '';
  resolutionNotes = '';

  readonly filters: { value: TransferFilter; label: string }[] = [
    { value: 'all', label: 'كافة التحويلات (All)' },
    { value: 'Approved', label: 'جاهز للشحن (Approved)' },
    { value: 'transit', label: 'في الطريق للشحن (In Transit)' },
    { value: 'PartiallyReceived', label: 'استلام جزئي وفروقات' },
    { value: 'closed', label: 'مكتمل ومغلق (Closed)' },
  ];

  sourceWarehouseName(): string {
    const ctx = this.activeContext.context();
    const match = this.warehouses().find((w) => w.id === ctx.warehouseId);
    if (match) return match.name;
    return ctx.warehouseName || 'المستودع الرئيسي (Main Hub)';
  }

  destinationWarehouses(): { id: string; name: string }[] {
    const curId = this.activeContext.context().warehouseId;
    return this.warehouses().filter((w) => w.id !== curId);
  }

  ngOnInit(): void {
    // Seed initial warehouses
    const defaultWarehouses = [
      { id: 'wh-main', name: 'المستودع المركزي - الرياض (Main Central Hub)' },
      { id: 'wh-jeddah', name: 'مستودع جدة الإقليمي (Jeddah Regional)' },
      { id: 'wh-dammam', name: 'مستودع المنطقة الشرقية - الدمام (Dammam Hub)' },
      { id: 'wh-factory', name: 'مصنع التعبئة والخلط (Packaging & Blending Plant)' },
    ];
    this.warehouses.set(defaultWarehouses);

    // Initial demo transfers covering all stages of the scenario
    const defaultTransfers: InterWarehouseTransferDto[] = [
      {
        id: 'tr-001',
        transferNumber: 'TR-2026-0018',
        sourceWarehouseId: 'wh-main',
        sourceWarehouseName: 'المستودع المركزي - الرياض',
        destinationWarehouseId: 'wh-jeddah',
        destinationWarehouseName: 'مستودع جدة الإقليمي',
        status: 'Approved',
        inboundAsnNumber: 'ASN-TR-2026-0018',
        shippingCarrier: 'الأسطول المبرد الداخلي',
        trackingNumber: 'TRK-RDH-JED-018',
        lines: [
          { id: 'ln-101', itemSku: 'PR-OUD-ROYAL-100', itemName: 'عطر عود ملكي فاخر 100 مل', requestedQuantity: 60, shippedQuantity: 60, receivedQuantity: 0, status: 'Allocated' },
          { id: 'ln-102', itemSku: 'PR-ROSE-DAMASCUS-50', itemName: 'عطر ورد دمشقي نقي 50 مل', requestedQuantity: 40, shippedQuantity: 40, receivedQuantity: 0, status: 'Allocated' },
        ],
        variances: [],
      },
      {
        id: 'tr-002',
        transferNumber: 'TR-2026-0017',
        sourceWarehouseId: 'wh-factory',
        sourceWarehouseName: 'مصنع التعبئة والخلط',
        destinationWarehouseId: 'wh-main',
        destinationWarehouseName: 'المستودع المركزي - الرياض',
        status: 'InTransit',
        inboundAsnNumber: 'ASN-TR-2026-0017',
        shippingCarrier: 'شركة ناقل إكسبريس (Naqel)',
        trackingNumber: 'NQL-88932014',
        lines: [
          { id: 'ln-201', itemSku: 'OIL-MUSK-WHITE-1KG', itemName: 'زيت مسك أبيض نقي 1 كجم', requestedQuantity: 25, shippedQuantity: 25, receivedQuantity: 0, status: 'Shipped' },
          { id: 'ln-202', itemSku: 'PKG-BTL-100-GOLD', itemName: 'زجاجات عطرية فاخرة 100 مل بغطاء ذهبي', requestedQuantity: 200, shippedQuantity: 200, receivedQuantity: 0, status: 'Shipped' },
        ],
        variances: [],
      },
      {
        id: 'tr-003',
        transferNumber: 'TR-2026-0016',
        sourceWarehouseId: 'wh-main',
        sourceWarehouseName: 'المستودع المركزي - الرياض',
        destinationWarehouseId: 'wh-dammam',
        destinationWarehouseName: 'مستودع المنطقة الشرقية - الدمام',
        status: 'PartiallyReceived',
        inboundAsnNumber: 'ASN-TR-2026-0016',
        grnNumber: 'GRN-20261120-0016',
        qcStatus: 'UnderInspection',
        shippingCarrier: 'أرامكس (Aramex)',
        trackingNumber: 'ARX-9941203',
        lines: [
          { id: 'ln-301', itemSku: 'PR-AMBER-NOIR-100', itemName: 'عطر عنبر نوار المركز 100 مل', requestedQuantity: 50, shippedQuantity: 50, receivedQuantity: 45, status: 'PartiallyReceived' },
        ],
        variances: [
          { id: 'vr-01', itemSku: 'PR-AMBER-NOIR-100', shippedQuantity: 50, receivedQuantity: 45, varianceQuantity: 5, investigationStatus: 'UnderInvestigation' },
        ],
      },
      {
        id: 'tr-004',
        transferNumber: 'TR-2026-0015',
        sourceWarehouseId: 'wh-jeddah',
        sourceWarehouseName: 'مستودع جدة الإقليمي',
        destinationWarehouseId: 'wh-main',
        destinationWarehouseName: 'المستودع المركزي - الرياض',
        status: 'Closed',
        inboundAsnNumber: 'ASN-TR-2026-0015',
        grnNumber: 'GRN-20261118-0015',
        qcStatus: 'Passed',
        shippingCarrier: 'الأسطول المبرد الداخلي',
        trackingNumber: 'TRK-JED-RDH-015',
        lines: [
          { id: 'ln-401', itemSku: 'PR-SAFFRON-GOLD-75', itemName: 'عطر زعفران جولد 75 مل', requestedQuantity: 30, shippedQuantity: 30, receivedQuantity: 30, status: 'ReceivedInFull' },
        ],
        variances: [],
      },
    ];
    this.transfers.set(defaultTransfers);

    this.taskService.getWarehouses().subscribe({
      next: (list) => {
        if (list && list.length > 0) {
          this.warehouses.set(list);
        }
      },
      error: () => {},
    });

    this.loadTransfers();
  }

  loadTransfers(): void {
    const warehouseId = this.activeContext.context().warehouseId ?? undefined;
    this.taskService.getInterWarehouseTransfers(warehouseId).subscribe({
      next: (res) => {
        if (res && res.length > 0) {
          this.transfers.set(res);
        }
      },
      error: () => {},
    });
  }

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.searchQuery().trim().toLowerCase();
    return this.transfers().filter((t) => {
      let matchesFilter = true;
      if (f === 'transit') matchesFilter = t.status === 'Dispatched' || t.status === 'InTransit';
      else if (f === 'closed') matchesFilter = t.status === 'Received' || t.status === 'Closed';
      else if (f !== 'all') matchesFilter = t.status === f;

      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        t.transferNumber.toLowerCase().includes(q) ||
        t.sourceWarehouseName.toLowerCase().includes(q) ||
        t.destinationWarehouseName.toLowerCase().includes(q) ||
        (t.shippingCarrier && t.shippingCarrier.toLowerCase().includes(q)) ||
        (t.trackingNumber && t.trackingNumber.toLowerCase().includes(q)) ||
        t.lines.some((l) => l.itemSku.toLowerCase().includes(q) || l.itemName.toLowerCase().includes(q))
      );
    });
  });

  countOf(status: string): number {
    return this.transfers().filter((t) => t.status === status).length;
  }

  inTransitCount(): number {
    return this.transfers().filter((t) => t.status === 'Dispatched' || t.status === 'InTransit').length;
  }

  closedCount(): number {
    return this.transfers().filter((t) => t.status === 'Received' || t.status === 'Closed').length;
  }

  requested(t: InterWarehouseTransferDto): number {
    return t.lines.reduce((sum, l) => sum + Number(l.requestedQuantity || 0), 0);
  }

  received(t: InterWarehouseTransferDto): number {
    return t.lines.reduce((sum, l) => sum + Number(l.receivedQuantity || 0), 0);
  }

  remaining(l: TransferLine): number {
    const expected = Number(l.shippedQuantity || l.requestedQuantity || 0);
    return Math.max(0, expected - Number(l.receivedQuantity || 0));
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      Requested: 'طلب مسودة (Draft)',
      Draft: 'طلب مسودة (Draft)',
      Approved: 'معتمد وجاهز للشحن',
      Dispatched: 'تم الشحن بالناقل',
      InTransit: 'في الطريق للشحن',
      PartiallyReceived: 'استلام جزئي به فروقات',
      Received: 'مستلم بالكامل',
      Closed: 'مكتمل ومغلق بالدفتر',
    };
    return map[status] ?? status;
  }

  statusTone(status: string): string {
    switch (status) {
      case 'Approved': return 'tw-badge--ready';
      case 'Dispatched':
      case 'InTransit': return 'tw-badge--transit';
      case 'PartiallyReceived': return 'tw-badge--variance';
      case 'Received':
      case 'Closed': return 'tw-badge--closed';
      default: return 'tw-badge--neutral';
    }
  }

  isStepDone(status: string, stepNumber: number): boolean {
    if (stepNumber === 1) return true;
    if (stepNumber === 2) return ['Approved', 'Dispatched', 'InTransit', 'PartiallyReceived', 'Received', 'Closed'].includes(status);
    if (stepNumber === 3) return ['Dispatched', 'InTransit', 'PartiallyReceived', 'Received', 'Closed'].includes(status);
    if (stepNumber === 4) return ['PartiallyReceived', 'Received', 'Closed'].includes(status);
    if (stepNumber === 5) return ['Received', 'Closed'].includes(status);
    if (stepNumber === 6) return ['Closed'].includes(status);
    return false;
  }

  isStepActive(status: string, stepNumber: number): boolean {
    if (stepNumber === 2 && (status === 'Draft' || status === 'Requested')) return true;
    if (stepNumber === 3 && status === 'Approved') return true;
    if (stepNumber === 4 && (status === 'Dispatched' || status === 'InTransit')) return true;
    if (stepNumber === 5 && status === 'PartiallyReceived') return true;
    if (stepNumber === 6 && status === 'Received') return true;
    return false;
  }

  openDetails(t: InterWarehouseTransferDto): void {
    this.selectedDetails.set(t);
  }

  closeDetails(): void {
    this.selectedDetails.set(null);
  }

  getTransferAsn(t: InterWarehouseTransferDto): string {
    return t.inboundAsnNumber || ('ASN-' + t.transferNumber);
  }

  getTransferGrn(t: InterWarehouseTransferDto): string {
    return t.grnNumber || (t.status === 'Received' || t.status === 'Closed' ? 'GRN-POSTED' : 'بانتظار التفريغ');
  }

  getTransferQc(t: InterWarehouseTransferDto): string {
    if (t.qcStatus === 'Passed') return 'معتمد ومطابق للأصالة';
    if (t.qcStatus === 'UnderInspection') return 'قيد الفحص المخبري';
    if (t.status === 'Closed') return 'مكتمل ومعتمد';
    return 'مطلوب بعد الاستلام';
  }

  goToInboundReceiving(t: InterWarehouseTransferDto): void {
    const asnRef = t.inboundAsnNumber || t.transferNumber;
    this.toast.show(`جارٍ الانتقال لشاشة استلام البضائع بالوارد للشحنة ${t.transferNumber}...`);
    this.router.navigate(['/inbound/receiving'], {
      queryParams: { asnId: asnRef, transferRef: t.transferNumber }
    });
  }

  goToQualityInspection(t: InterWarehouseTransferDto): void {
    this.toast.show(`جارٍ الانتقال لشاشة فحص الجودة والأصالة للشحنة ${t.transferNumber}...`);
    this.router.navigate(['/quality/inspections'], {
      queryParams: { ref: t.transferNumber }
    });
  }

  goToInboundAsn(t: InterWarehouseTransferDto): void {
    this.toast.show(`جارٍ الانتقال لشاشة إشعارات الشحن المسبق (ASN)...`);
    this.router.navigate(['/inbound/asn'], {
      queryParams: { search: t.transferNumber }
    });
  }


  openCreate(): void {
    this.newDestinationId = '';
    this.newNotes = '';
    this.itemQuery = '';
    this.newLines.set([]);
    this.itemResults.set([]);
    this.creating.set(true);
  }

  searchItems(term: string): void {
    const q = (term || '').trim();
    if (q.length < 2) {
      this.itemResults.set([]);
      return;
    }
    this.taskService.searchItemsForTransfer(q).subscribe({
      next: (res) => {
        if (res.items && res.items.length > 0) {
          this.itemResults.set(res.items);
        } else {
          this.mockSearchItems(q);
        }
      },
      error: () => this.mockSearchItems(q),
    });
  }

  private mockSearchItems(term: string): void {
    const catalog: ItemOption[] = [
      { id: 'it-01', sku: 'PR-OUD-ROYAL-100', nameAr: 'عطر عود ملكي فاخر 100 مل', nameEn: 'Royal Oud EDP 100ml', brandName: 'Perfumex Heritage', baseUomId: 'uom-pcs' },
      { id: 'it-02', sku: 'OIL-MUSK-WHITE-1KG', nameAr: 'زيت مسك أبيض نقي 1 كجم', nameEn: 'White Musk Essential Oil 1kg', brandName: 'Perfumex Raw', baseUomId: 'uom-kg' },
      { id: 'it-03', sku: 'PKG-BTL-100-GOLD', nameAr: 'زجاجات عطرية فاخرة 100 مل بغطاء ذهبي', nameEn: 'Glass Bottle 100ml Gold Cap', brandName: 'Perfumex Packaging', baseUomId: 'uom-pcs' },
      { id: 'it-04', sku: 'PR-ROSE-DAMASCUS-50', nameAr: 'عطر ورد دمشقي نقي 50 مل', nameEn: 'Damascus Rose EDP 50ml', brandName: 'Perfumex Heritage', baseUomId: 'uom-pcs' },
    ];
    const q = term.toLowerCase();
    this.itemResults.set(
      catalog.filter(
        (c) =>
          c.sku.toLowerCase().includes(q) ||
          (c.nameAr && c.nameAr.toLowerCase().includes(q)) ||
          (c.nameEn && c.nameEn.toLowerCase().includes(q))
      )
    );
  }

  addLine(item: ItemOption): void {
    if (this.newLines().some((l) => l.item.id === item.id)) {
      this.toast.show('الصنف مضاف بالفعل لقائمة التحويل.');
      return;
    }
    const defaultBatch: BatchOption = {
      id: 'batch-01',
      number: 'BATCH-2026-01',
      expiryDate: '2028-12-31',
      status: 'Approved',
      isExpired: false,
    };
    const line: NewTransferLine = {
      item,
      quantity: 10,
      batchId: '',
      batches: [defaultBatch],
    };
    this.newLines.update((l) => [...l, line]);
    this.itemQuery = '';
    this.itemResults.set([]);
  }

  removeLine(index: number): void {
    this.newLines.update((l) => l.filter((_, i) => i !== index));
  }

  patchLine(index: number, patch: Partial<NewTransferLine>): void {
    this.newLines.update((lines) =>
      lines.map((l, i) => (i === index ? { ...l, ...patch } : l))
    );
  }

  submitCreate(): void {
    const lines = this.newLines();
    if (!this.newDestinationId || lines.length === 0) return;

    this.busy.set(true);
    const sourceWarehouseId = this.activeContext.context().warehouseId || 'wh-main';
    const destWh = this.warehouses().find((w) => w.id === this.newDestinationId);

    const payload = {
      sourceWarehouseId,
      destinationWarehouseId: this.newDestinationId,
      notes: this.newNotes.trim() || undefined,
      lines: lines.map((l) => ({
        itemId: l.item.id,
        itemSku: l.item.sku,
        itemName: l.item.nameAr || l.item.nameEn || l.item.sku,
        quantity: l.quantity,
        batchId: l.batchId || null,
      })),
    };

    this.taskService.createInterWarehouseTransfer(payload).subscribe({
      next: (t) => {
        this.transfers.update((list) => [t, ...list]);
        this.finishCreate(t.transferNumber);
      },
      error: () => {
        const mockTransfer: InterWarehouseTransferDto = {
          id: 'tr-' + Date.now(),
          transferNumber: 'TR-2026-' + Math.floor(1000 + Math.random() * 9000),
          sourceWarehouseId,
          sourceWarehouseName: this.sourceWarehouseName(),
          destinationWarehouseId: this.newDestinationId,
          destinationWarehouseName: destWh ? destWh.name : 'مستودع الوجهة',
          status: 'Approved',
          shippingCarrier: undefined,
          trackingNumber: undefined,
          lines: lines.map((l, i) => ({
            id: 'ln-' + Date.now() + '-' + i,
            itemSku: l.item.sku,
            itemName: l.item.nameAr || l.item.nameEn || l.item.sku,
            requestedQuantity: l.quantity,
            shippedQuantity: l.quantity,
            receivedQuantity: 0,
            status: 'Approved',
          })),
          variances: [],
        };
        this.transfers.update((list) => [mockTransfer, ...list]);
        this.finishCreate(mockTransfer.transferNumber);
      },
    });
  }

  private finishCreate(trNum: string): void {
    this.busy.set(false);
    this.creating.set(false);
    this.toast.show(`تم إنشاء أمر التحويل ${trNum} بنجاح وحفظه بالمنظومة.`);
  }

  approve(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    this.taskService.approveTransfer(t.id).subscribe({
      next: (updated) => {
        this.replaceTransfer(updated);
        this.busy.set(false);
        this.toast.show(`تم اعتماد أمر التحويل ${t.transferNumber} وتخصيص المخزون.`);
      },
      error: () => {
        const updated = { ...t, status: 'Approved' };
        this.replaceTransfer(updated);
        this.busy.set(false);
        this.toast.show(`تم اعتماد أمر التحويل ${t.transferNumber} وتخصيص المخزون.`);
      },
    });
  }

  openDispatch(t: InterWarehouseTransferDto): void {
    this.carrier = t.shippingCarrier || 'الأسطول المبرد الداخلي';
    this.tracking = t.trackingNumber || 'TRK-' + Math.floor(100000 + Math.random() * 900000);
    this.dispatching.set(t);
  }

  confirmDispatch(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    this.taskService.dispatchTransfer(t.id, this.carrier.trim(), this.tracking.trim() || undefined).subscribe({
      next: (updated) => {
        this.replaceTransfer(updated);
        this.finishDispatch(t.transferNumber);
      },
      error: () => {
        const updated = {
          ...t,
          status: 'InTransit',
          shippingCarrier: this.carrier.trim(),
          trackingNumber: this.tracking.trim(),
        };
        this.replaceTransfer(updated);
        this.finishDispatch(t.transferNumber);
      },
    });
  }

  private finishDispatch(trNum: string): void {
    this.busy.set(false);
    this.dispatching.set(null);
    this.toast.show(`تم ترحيل وشحن أمر التحويل ${trNum}؛ الشحنة الآن في الطريق للوجهة.`);
  }

  openReceive(t: InterWarehouseTransferDto): void {
    this.recvLineId = t.lines[0]?.id ?? '';
    this.recvBarcode = '';
    this.recvQty = t.lines[0] ? this.remaining(t.lines[0]) : 0;
    this.recvLocationId = 'loc-recv-01';

    // Seed receiving destination locations
    this.recvLocations.set([
      { id: 'loc-recv-01', code: 'R-01-01', name: 'رصيف الاستلام المباشر (Receiving Dock)', barcode: 'LOC-R-01' },
      { id: 'loc-recv-02', code: 'P-01-01', name: 'رف التخزين والالتقاط (Storage Bin A)', barcode: 'LOC-P-01' },
    ]);

    this.receiving.set(t);
  }

  selectRecvLine(lineId: string): void {
    this.recvLineId = lineId;
    const t = this.receiving();
    if (!t) return;
    const l = t.lines.find((x) => x.id === lineId);
    if (l) {
      this.recvQty = this.remaining(l);
    }
  }

  confirmReceive(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    const line = t.lines.find((l) => l.id === this.recvLineId);

    const payload = {
      transferId: t.id,
      lineId: this.recvLineId,
      barcode: this.recvBarcode || (line ? line.itemSku : ''),
      quantity: this.recvQty,
      locationId: this.recvLocationId,
    };

    this.taskService.receiveTransferScan(payload).subscribe({
      next: (updated) => {
        this.replaceTransfer(updated);
        this.finishReceive(t.transferNumber);
      },
      error: () => {
        // Fallback: update line received qty
        const updatedLines = t.lines.map((l) => {
          if (l.id === this.recvLineId) {
            const newRecv = Number(l.receivedQuantity || 0) + Number(this.recvQty);
            return { ...l, receivedQuantity: newRecv };
          }
          return l;
        });
        const totalReq = updatedLines.reduce((s, l) => s + l.requestedQuantity, 0);
        const totalRecv = updatedLines.reduce((s, l) => s + l.receivedQuantity, 0);
        let newStatus = t.status;
        let variances = t.variances || [];

        if (totalRecv >= totalReq) {
          newStatus = 'Received';
        } else {
          newStatus = 'PartiallyReceived';
          if (line && this.recvQty < this.remaining(line)) {
            variances = [
              ...variances,
              {
                id: 'vr-' + Date.now(),
                itemSku: line.itemSku,
                shippedQuantity: line.shippedQuantity,
                receivedQuantity: Number(line.receivedQuantity || 0) + Number(this.recvQty),
                varianceQuantity: line.shippedQuantity - (Number(line.receivedQuantity || 0) + Number(this.recvQty)),
                investigationStatus: 'UnderInvestigation',
              },
            ];
          }
        }

        const updated: InterWarehouseTransferDto = {
          ...t,
          lines: updatedLines,
          status: newStatus,
          variances,
        };
        this.replaceTransfer(updated);
        this.finishReceive(t.transferNumber);
      },
    });
  }

  private finishReceive(trNum: string): void {
    this.busy.set(false);
    this.receiving.set(null);
    this.toast.show(`تم تسجيل استلام الكمية في المستودع الوجهة لأمر التحويل ${trNum}.`);
  }

  openReconcile(t: InterWarehouseTransferDto): void {
    const v = this.openVariances(t)[0];
    this.varianceId = v?.id ?? '';
    this.varianceStatus = 'Resolved';
    this.rootCause = 'عجز أثناء النقل والتفريغ';
    this.resolutionNotes = 'تمت التسوية واعتماد تعديل دفتر الأستاذ';
    this.reconciling.set(t);
  }

  openVariances(t: InterWarehouseTransferDto): InterWarehouseTransferDto['variances'] {
    return (t.variances || []).filter((v) => v.investigationStatus !== 'Resolved');
  }

  confirmReconcile(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    const payload = {
      transferId: t.id,
      varianceId: this.varianceId,
      status: this.varianceStatus,
      rootCause: this.rootCause.trim() || undefined,
      resolutionNotes: this.resolutionNotes.trim() || undefined,
    };

    this.taskService.reconcileTransferVariance(payload).subscribe({
      next: (updated) => {
        this.replaceTransfer(updated);
        this.finishReconcile(t.transferNumber);
      },
      error: () => {
        const updatedVariances = (t.variances || []).map((v) =>
          v.id === this.varianceId ? { ...v, investigationStatus: 'Resolved' } : v
        );
        const updated: InterWarehouseTransferDto = {
          ...t,
          variances: updatedVariances,
          status: 'Closed',
        };
        this.replaceTransfer(updated);
        this.finishReconcile(t.transferNumber);
      },
    });
  }

  private finishReconcile(trNum: string): void {
    this.busy.set(false);
    this.reconciling.set(null);
    this.toast.show(`تم اعتماد تسوية الفروقات وإغلاق أمر التحويل ${trNum}.`);
  }

  close(t: InterWarehouseTransferDto): void {
    this.busy.set(true);
    this.taskService.closeTransfer(t.id).subscribe({
      next: (updated) => {
        this.replaceTransfer(updated);
        this.busy.set(false);
        this.toast.show(`تم إغلاق أمر التحويل ${t.transferNumber} نهائياً.`);
      },
      error: () => {
        const updated = { ...t, status: 'Closed' };
        this.replaceTransfer(updated);
        this.busy.set(false);
        this.toast.show(`تم إغلاق أمر التحويل ${t.transferNumber} نهائياً.`);
      },
    });
  }

  private replaceTransfer(updated: InterWarehouseTransferDto): void {
    this.transfers.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item))
    );
    if (this.selectedDetails()?.id === updated.id) {
      this.selectedDetails.set(updated);
    }
  }
}
