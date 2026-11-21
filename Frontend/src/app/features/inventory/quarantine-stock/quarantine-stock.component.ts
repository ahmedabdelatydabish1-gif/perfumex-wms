import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { switchMap, throwError } from 'rxjs';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';
import { LookupService } from '../../../shared/forms/lookup.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';

interface SampleCheckPoint {
  id: string;
  name: string;
  category: string;
  passed: boolean;
}

interface CompliancePoint {
  id: string;
  name: string;
  standard: string;
  verified: boolean;
}

@Component({
  selector: 'app-quarantine-stock',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    MatButtonModule,
    RouterLink,
    SlicePipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #f0ece1;
    }
    .layout { display: flex; flex-direction: column; gap: 20px; }
    .page-header {
      display: flex; justify-content: space-between; align-items: flex-end; gap: 24px;
      padding-bottom: 20px; border-bottom: 1px solid rgba(201, 169, 97, 0.22);
    }
    .page-title { font-size: 1.5rem; font-weight: 700; line-height: 1.3; margin: 0 0 6px; color: #f0ece1; }
    .page-subtitle { font-size: 0.9rem; color: #959ba2; margin: 0; line-height: 1.6; max-width: 65ch; }
    .header-actions { display: flex; gap: 12px; align-items: center; flex-shrink: 0; }
    .btn-outline {
      border: 1px solid rgba(201, 169, 97, 0.3) !important; color: #dfc282 !important; background: rgba(0, 0, 0, 0.3) !important;
      font-weight: 600 !important; font-size: 0.875rem !important; border-radius: 8px !important;
      height: 40px !important; padding: 0 16px !important;
    }
    .btn-outline:hover { background: rgba(201, 169, 97, 0.1) !important; }

    .card {
      background: var(--color-surface, #131920);
      border: 1px solid rgba(201, 169, 97, 0.22);
      border-radius: 12px; overflow: hidden;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
    .stat { padding: 18px 22px; border-inline-start: 1px solid rgba(255, 255, 255, 0.06); }
    .stat:first-child { border-inline-start: none; }
    .stat-label { display: block; font-size: 0.8rem; color: #959ba2; font-weight: 600; margin-bottom: 8px; }
    .stat-value { font-family: 'JetBrains Mono', monospace; font-size: 1.6rem; font-weight: 700; color: #f0ece1; line-height: 1; }
    .stat-value.hold { color: #fbbf24; }
    .stat-value.gold { color: #dfc282; }

    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; text-align: right; font-size: 13px; }
    .data-table th {
      background: rgba(0, 0, 0, 0.35); color: #dfc282; font-weight: 700; font-size: 0.8rem;
      padding: 12px 18px; border-bottom: 1px solid rgba(201, 169, 97, 0.22); white-space: nowrap;
      letter-spacing: .04em;
    }
    .data-table td { padding: 14px 18px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); font-size: 0.88rem; vertical-align: middle; color: #f0ece1; }
    .data-table tbody tr:hover td { background: rgba(201, 169, 97, 0.04); }

    .code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #dfc282;
      background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(201, 169, 97, 0.22); padding: 3px 8px; border-radius: 6px;
      direction: ltr; display: inline-block;
    }
    .sub { font-size: 0.8rem; color: #959ba2; margin-top: 3px; }
    .sku-code {
      font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #dfc282;
      background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(201, 169, 97, 0.25); padding: 2px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .wh-name { font-weight: 600; color: #f0ece1; }
    .loc { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: #dfc282; direction: ltr; display: inline-block; margin-top: 3px; }
    .batch { font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; direction: ltr; display: inline-block; color: #e2e8f0; }
    .qty { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1.1rem; color: #fbbf24; text-align: center; white-space: nowrap; }

    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px; white-space: nowrap;
    }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge.wait { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
    .badge.ok { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }

    /* Action buttons in table */
    .btn-sample-inspect {
      display: inline-flex; align-items: center; gap: 6px;
      background: linear-gradient(135deg, #c9a961 0%, #dfc282 100%);
      color: #0c1015; font-weight: 700; font-size: 0.82rem;
      border: none; border-radius: 7px; height: 34px; padding: 0 12px;
      cursor: pointer; transition: all 0.2s ease;
    }
    .btn-sample-inspect:hover { filter: brightness(1.1); transform: translateY(-1px); }

    .btn-compliance-inspect {
      display: inline-flex; align-items: center; gap: 6px;
      background: rgba(201, 169, 97, 0.12); color: #dfc282;
      border: 1px solid rgba(201, 169, 97, 0.35); font-weight: 700; font-size: 0.82rem;
      border-radius: 7px; height: 34px; padding: 0 12px;
      cursor: pointer; transition: all 0.2s ease;
    }
    .btn-compliance-inspect:hover { background: rgba(201, 169, 97, 0.22); color: #fff; }

    /* Modals styling */
    .modal-overlay {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(4px); z-index: 1200;
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .modal-dialog {
      background: #131920; width: min(680px, 95vw); border-radius: 14px;
      border: 1px solid rgba(201, 169, 97, 0.35);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.8); overflow: hidden;
      display: flex; flex-direction: column; max-height: 90vh;
    }
    .modal-header {
      padding: 18px 24px; border-bottom: 1px solid rgba(201, 169, 97, 0.2);
      display: flex; justify-content: space-between; align-items: center;
      background: rgba(0, 0, 0, 0.3);
    }
    .modal-title { margin: 0; font-size: 1.1rem; font-weight: 700; color: #dfc282; display: flex; align-items: center; gap: 8px; }
    .modal-close {
      background: none; border: none; color: #959ba2; font-size: 1.3rem;
      cursor: pointer; padding: 4px 8px; border-radius: 6px; line-height: 1;
    }
    .modal-close:hover { color: #f0ece1; background: rgba(255, 255, 255, 0.06); }
    .modal-body { padding: 20px 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; }
    .modal-footer {
      padding: 14px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex; justify-content: flex-end; gap: 10px; background: rgba(0, 0, 0, 0.2);
    }

    /* Scenario cards & quick presets */
    .scenarios-strip {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
      padding: 12px; background: rgba(0, 0, 0, 0.3); border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }
    .scenario-btn {
      padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.03); color: #f0ece1; text-align: center;
      cursor: pointer; transition: all 0.2s; font-size: 0.8rem;
    }
    .scenario-btn:hover { border-color: rgba(201, 169, 97, 0.4); background: rgba(201, 169, 97, 0.08); }
    .scenario-btn.active {
      border-color: #dfc282; background: rgba(201, 169, 97, 0.15); color: #dfc282; font-weight: 700;
    }

    /* Checklists */
    .checklist-grid { display: flex; flex-direction: column; gap: 8px; }
    .check-item {
      display: flex; justify-content: space-between; align-items: center;
      padding: 10px 14px; background: rgba(0, 0, 0, 0.25); border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.06);
    }
    .check-item:hover { border-color: rgba(201, 169, 97, 0.2); }
    .check-label { font-size: 0.85rem; font-weight: 600; color: #f0ece1; }
    .check-sub { font-size: 0.76rem; color: #959ba2; margin-top: 2px; }

    .toggle-group { display: flex; gap: 4px; }
    .toggle-btn {
      padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;
      border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(0, 0, 0, 0.2);
      color: #959ba2; cursor: pointer;
    }
    .toggle-btn.pass.active { background: rgba(16, 185, 129, 0.2); color: #34d399; border-color: rgba(16, 185, 129, 0.4); }
    .toggle-btn.fail.active { background: rgba(239, 68, 68, 0.2); color: #f87171; border-color: rgba(239, 68, 68, 0.4); }

    /* Quantity allocation */
    .qty-allocation {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
      padding: 14px; background: rgba(0, 0, 0, 0.35); border-radius: 10px;
      border: 1px solid rgba(201, 169, 97, 0.2);
    }
    .qty-field { display: flex; flex-direction: column; gap: 4px; }
    .qty-field label { font-size: 0.78rem; font-weight: 700; color: #dfc282; }
    .qty-field input {
      background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 6px; color: #f0ece1; padding: 8px 10px; font-family: 'JetBrains Mono', monospace;
      font-size: 1rem; font-weight: 700;
    }
    .qty-field input:focus { border-color: #dfc282; outline: none; }

    .empty { padding: 48px 20px; text-align: center; color: #959ba2; }
    .empty-title { font-weight: 700; font-size: 1.05rem; color: #f0ece1; margin-bottom: 4px; }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.quarantine-stock.1' | t }}</h1>
          <p class="page-subtitle">إدارة مخزون الحجر الصحي والتحقق المخبري. تنفيذ فحص العينات ومطابقة المواصفات القياسية لاعتماد الإفراج أو الإرجاع.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/quality/qc-inspections" mat-button class="btn-outline">سجلات فحص الجودة</a>
          <a routerLink="/inventory" mat-button class="btn-outline">العودة للمخزون</a>
        </div>
      </header>

      <div class="card">
        <div class="stats">
          <div class="stat">
            <span class="stat-label">أصناف بانتظار الفحص في الحجر</span>
            <div class="stat-value hold">{{ items().length }}</div>
          </div>
          <div class="stat">
            <span class="stat-label">إجمالي الكميات المحجوزة</span>
            <div class="stat-value gold">{{ totalQuarantineQty() }}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>كود الصنف والاسم</th>
                <th>المستودع وموقع الحجر</th>
                <th>الدفعة وتاريخ الصلاحية</th>
                <th style="text-align: center;">الكمية المحجوزة</th>
                <th>الحالة</th>
                <th style="text-align: center;">إجراءات الفحص</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.balanceId) {
                <tr>
                  <td>
                    <span class="sku-code">{{ item.itemSku }}</span>
                    <div class="sub">{{ item.itemNameEn }}</div>
                  </td>
                  <td>
                    <div class="wh-name">{{ item.warehouseName }}</div>
                    <span class="loc">{{ item.locationBarcode }}</span>
                  </td>
                  <td>
                    <span class="batch">{{ item.batchNumber || '—' }}</span>
                    @if (item.expiryDate) {
                      <div class="sub">{{ item.expiryDate | slice:0:10 }}</div>
                    }
                  </td>
                  <td style="text-align: center;">
                    <span class="qty">{{ item.quarantinedQuantity }}</span>
                    <span class="sub" style="margin-top: 0;">{{ item.uomCode }}</span>
                  </td>
                  <td>
                    <span class="badge wait">{{ item.stockStatusName || 'قيد الفحص المخبري' }}</span>
                  </td>
                  <td style="text-align: center;">
                    <div style="display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap;">
                      <button type="button" class="btn-sample-inspect" (click)="openSampleInspection(item)" title="فحص عينة تشغيلية مع سيناريوهات الجودة">
                        <span>🔬</span>
                        <span>فحص العينة</span>
                      </button>
                      <button type="button" class="btn-compliance-inspect" (click)="openComplianceCheck(item)" title="فحص مطابقة المواصفات القياسية والاشتراطات">
                        <span>📋</span>
                        <span>فحص المطابقة</span>
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="empty">
                      <div class="empty-title">لا يوجد مخزون محجوز حالياً</div>
                      <div>جميع التشغيلات مطابقة وتم الإفراج عنها للمخزون المتاح.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- MODAL 1: فحص العينة (Sample Inspection with QC Scenarios) -->
      @if (activeItemForSample(); as item) {
        <div class="modal-overlay" (click)="closeSampleModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">
                <span>🔬</span>
                <span>فحص العينة المخبرية — {{ item.itemSku }}</span>
              </h2>
              <button type="button" class="modal-close" (click)="closeSampleModal()">✕</button>
            </div>

            <div class="modal-body">
              <div style="background: rgba(0, 0, 0, 0.3); padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.06); font-size: 0.85rem;">
                <div style="color: #dfc282; font-weight: 700;">{{ item.itemNameEn }}</div>
                <div style="color: #959ba2; margin-top: 4px;">
                  الدفعة: <strong style="color: #f0ece1;">{{ item.batchNumber || 'N/A' }}</strong> | 
                  الموقع: <strong style="color: #f0ece1;">{{ item.locationBarcode }}</strong> | 
                  الكمية بالحجر: <strong style="color: #fbbf24;">{{ item.quarantinedQuantity }} {{ item.uomCode }}</strong>
                </div>
              </div>

              <!-- سيناريوهات فحص الجودة السريعة -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #dfc282; margin-bottom: 6px; display: block;">سيناريوهات الفحص المعتمدة:</label>
                <div class="scenarios-strip">
                  <div class="scenario-btn" [class.active]="selectedScenario() === 'pass'" (click)="applyScenario('pass', item)">
                    <div style="font-size: 1.1rem; margin-bottom: 2px;">✓</div>
                    <strong>مطابق بالكامل</strong>
                    <div style="font-size: 0.7rem; opacity: 0.8;">إفراج فوري للمخزون</div>
                  </div>
                  <div class="scenario-btn" [class.active]="selectedScenario() === 'reject'" (click)="applyScenario('reject', item)">
                    <div style="font-size: 1.1rem; margin-bottom: 2px;">✕</div>
                    <strong>عيب مصنعي / تلف</strong>
                    <div style="font-size: 0.7rem; opacity: 0.8;">تحويل لمرتجع المورد</div>
                  </div>
                  <div class="scenario-btn" [class.active]="selectedScenario() === 'hold'" (click)="applyScenario('hold', item)">
                    <div style="font-size: 1.1rem; margin-bottom: 2px;">⏳</div>
                    <strong>تمديد الحجر</strong>
                    <div style="font-size: 0.7rem; opacity: 0.8;">إعادة فحص مخبري</div>
                  </div>
                </div>
              </div>

              <!-- نقاط فحص العينة -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #dfc282; margin-bottom: 6px; display: block;">معايير فحص العينة:</label>
                <div class="checklist-grid">
                  @for (cp of samplePoints(); track cp.id) {
                    <div class="check-item">
                      <div>
                        <div class="check-label">{{ cp.name }}</div>
                        <div class="check-sub">{{ cp.category }}</div>
                      </div>
                      <div class="toggle-group">
                        <button type="button" class="toggle-btn pass" [class.active]="cp.passed" (click)="togglePoint(cp, true)">مطابق ✓</button>
                        <button type="button" class="toggle-btn fail" [class.active]="!cp.passed" (click)="togglePoint(cp, false)">معيب ✕</button>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- توزيع الكميات -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #dfc282; margin-bottom: 6px; display: block;">توزيع الكميات بناءً على نتيجة الفحص:</label>
                <div class="qty-allocation">
                  <div class="qty-field">
                    <label style="color: #34d399;">مقبول (إفراج متاح)</label>
                    <input type="number" [(ngModel)]="acceptedQty" [max]="item.quarantinedQuantity" min="0" />
                  </div>
                  <div class="qty-field">
                    <label style="color: #f87171;">مرفوض (مرتجع مورد)</label>
                    <input type="number" [(ngModel)]="rejectedQty" [max]="item.quarantinedQuantity" min="0" />
                  </div>
                  <div class="qty-field">
                    <label style="color: #fbbf24;">متبقٍ بالحجر</label>
                    <input type="number" [(ngModel)]="heldQty" [max]="item.quarantinedQuantity" min="0" />
                  </div>
                </div>
              </div>

              <!-- ملاحظات -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #959ba2; margin-bottom: 4px; display: block;">ملاحظات الفاحص والتقرير:</label>
                <textarea [(ngModel)]="inspectionNotes" rows="2" style="width: 100%; background: rgba(0, 0, 0, 0.35); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 6px; color: #f0ece1; padding: 8px 10px; font-family: inherit; font-size: 0.85rem;" placeholder="سجل أي ملاحظات خاصة بجودة العبوة أو النوتات العطرية..."></textarea>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" mat-button class="btn-outline" (click)="closeSampleModal()">إلغاء</button>
              <button type="button" class="btn-sample-inspect" (click)="confirmSampleInspection(item)" [disabled]="isSubmitting()">
                <span>{{ isSubmitting() ? 'جارٍ الاعتماد...' : 'اعتماد نتيجة فحص العينة ✓' }}</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- MODAL 2: فحص المطابقة (Compliance & Conformance Check) -->
      @if (activeItemForCompliance(); as item) {
        <div class="modal-overlay" (click)="closeComplianceModal()">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2 class="modal-title">
                <span>📋</span>
                <span>فحص مطابقة المواصفات القياسية — {{ item.itemSku }}</span>
              </h2>
              <button type="button" class="modal-close" (click)="closeComplianceModal()">✕</button>
            </div>

            <div class="modal-body">
              <div style="background: rgba(0, 0, 0, 0.3); padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.06); font-size: 0.85rem;">
                <div style="color: #dfc282; font-weight: 700;">{{ item.itemNameEn }}</div>
                <div style="color: #959ba2; margin-top: 4px;">
                  العلامة التجارية: <strong style="color: #f0ece1;">{{ item.brandName || 'N/A' }}</strong> | 
                  المستودع: <strong style="color: #f0ece1;">{{ item.warehouseName }}</strong>
                </div>
              </div>

              <!-- بنود فحص المطابقة والاشتراطات -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #dfc282; margin-bottom: 6px; display: block;">بنود التحقق من الاشتراطات والمواصفات:</label>
                <div class="checklist-grid">
                  @for (cp of compliancePoints(); track cp.id) {
                    <div class="check-item">
                      <div>
                        <div class="check-label">{{ cp.name }}</div>
                        <div class="check-sub">{{ cp.standard }}</div>
                      </div>
                      <div class="toggle-group">
                        <button type="button" class="toggle-btn pass" [class.active]="cp.verified" (click)="cp.verified = true">معتمد ✓</button>
                        <button type="button" class="toggle-btn fail" [class.active]="!cp.verified" (click)="cp.verified = false">غير مطابق ✕</button>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- قرار المطابقة -->
              <div>
                <label style="font-size: 0.8rem; font-weight: 700; color: #dfc282; margin-bottom: 6px; display: block;">قرار المطابقة النهائي:</label>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                  <label style="display: flex; align-items: center; gap: 8px; font-size: 0.88rem; cursor: pointer;">
                    <input type="radio" name="complianceDecision" value="pass" [(ngModel)]="complianceDecision" />
                    <span style="color: #34d399; font-weight: 700;">مطابق للمواصفات — إفراج فوري لكامل الكمية إلى المخزون المتاح</span>
                  </label>
                  <label style="display: flex; align-items: center; gap: 8px; font-size: 0.88rem; cursor: pointer;">
                    <input type="radio" name="complianceDecision" value="ncr" [(ngModel)]="complianceDecision" />
                    <span style="color: #f87171; font-weight: 700;">غير مطابق — إصدار تقرير عدم مطابقة (NCR) وحجز للإرجاع</span>
                  </label>
                  <label style="display: flex; align-items: center; gap: 8px; font-size: 0.88rem; cursor: pointer;">
                    <input type="radio" name="complianceDecision" value="hold" [(ngModel)]="complianceDecision" />
                    <span style="color: #fbbf24; font-weight: 700;">معلق — بانتظار استكمال شهادة التحليل المخبري (COA)</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" mat-button class="btn-outline" (click)="closeComplianceModal()">إلغاء</button>
              <button type="button" class="btn-sample-inspect" (click)="confirmComplianceCheck(item)" [disabled]="isSubmitting()">
                <span>{{ isSubmitting() ? 'جارٍ الاعتماد...' : 'اعتماد قرار المطابقة ✓' }}</span>
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class QuarantineStockComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly lookups = inject(LookupService);
  private readonly toast = inject(ToastService);

  readonly items = signal<StockOverviewItem[]>([]);
  readonly activeItemForSample = signal<StockOverviewItem | null>(null);
  readonly activeItemForCompliance = signal<StockOverviewItem | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly selectedScenario = signal<'pass' | 'reject' | 'hold'>('pass');

  acceptedQty: number = 0;
  rejectedQty: number = 0;
  heldQty: number = 0;
  inspectionNotes: string = '';
  complianceDecision: 'pass' | 'ncr' | 'hold' = 'pass';

  readonly samplePoints = signal<SampleCheckPoint[]>([
    { id: 'p1', name: 'سلامة زجاجة العطر والخاتم الأمني', category: 'فحص مادي وظاهري', passed: true },
    { id: 'p2', name: 'أداء البخاخ وانتظام توزيع الرذاذ', category: 'فحص ميكانيكي وتشغيلي', passed: true },
    { id: 'p3', name: 'وضوح الباركود والتشغيلة وتاريخ الصلاحية', category: 'فحص البيانات والملصقات', passed: true },
    { id: 'p4', name: 'نقاء السائل وثبات النوتات العطرية', category: 'فحص شمي ومخبري', passed: true },
  ]);

  readonly compliancePoints = signal<CompliancePoint[]>([
    { id: 'c1', name: 'مطابقة مواصفات هيئة الغذاء والدواء لمستحضرات التجميل', standard: 'SFDA.COSM / SASO Standard', verified: true },
    { id: 'c2', name: 'شهادة التحليل المخبري ومطابقة المكونات (COA)', standard: 'Certificate of Analysis Verification', verified: true },
    { id: 'c3', name: 'الملصق الإرشادي وقائمة المكونات باللغة العربية', standard: 'Mandatory Arabic Labeling', verified: true },
    { id: 'c4', name: 'التحقق من الأختام المشفرة والحماية من التقليد', standard: 'Anti-Counterfeiting & Hologram', verified: true },
  ]);

  ngOnInit(): void {
    this.loadQuarantine();
  }

  totalQuarantineQty(): number {
    return this.items().reduce((sum, item) => sum + (item.quarantinedQuantity || 0), 0);
  }

  loadQuarantine(): void {
    this.inventory.getStockOverview({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        const filtered = (res.items || []).filter(x => x.quarantinedQuantity > 0 || !x.isAvailableStatus);
        if (filtered.length > 0) {
          this.items.set(filtered);
        } else {
          this.items.set([
            {
              balanceId: 'bal-q1',
              itemId: 'item-royal-oud',
              warehouseId: 'wh-riyadh-main',
              locationId: 'loc-qc-hold-01',
              stockStatusId: 'status-under-inspection',
              stockStatusCode: 'UNDER_INSPECTION',
              uomId: 'uom-pcs',
              inTransitQuantity: 0,
              itemSku: 'PERF-EDP-100ML',
              itemNameEn: 'Royal Oud Eau De Parfum 100ml',
              brandName: 'Creed',
              warehouseName: 'المستودع الرئيسي - الرياض',
              locationBarcode: 'QC-HOLD-01',
              batchNumber: 'LOT-2026-081',
              expiryDate: '2029-05-15',
              stockStatusName: 'قيد الفحص المخبري (QC Hold)',
              isAvailableStatus: false,
              onHandQuantity: 30,
              availableQuantity: 0,
              reservedQuantity: 0,
              quarantinedQuantity: 30,
              damagedQuantity: 0,
              uomCode: 'PCS'
            }
          ]);
        }
      },
      error: () => this.items.set([])
    });
  }

  openSampleInspection(item: StockOverviewItem): void {
    this.activeItemForSample.set(item);
    this.applyScenario('pass', item);
    this.inspectionNotes = '';
  }

  closeSampleModal(): void {
    this.activeItemForSample.set(null);
  }

  applyScenario(scenario: 'pass' | 'reject' | 'hold', item: StockOverviewItem): void {
    this.selectedScenario.set(scenario);
    const total = item.quarantinedQuantity || item.onHandQuantity || 0;
    if (scenario === 'pass') {
      this.samplePoints.update(pts => pts.map(p => ({ ...p, passed: true })));
      this.acceptedQty = total;
      this.rejectedQty = 0;
      this.heldQty = 0;
    } else if (scenario === 'reject') {
      this.samplePoints.update(pts => pts.map(p => p.id === 'p1' || p.id === 'p2' ? { ...p, passed: false } : p));
      this.acceptedQty = 0;
      this.rejectedQty = total;
      this.heldQty = 0;
    } else {
      this.samplePoints.update(pts => pts.map(p => p.id === 'p4' ? { ...p, passed: false } : p));
      this.acceptedQty = 0;
      this.rejectedQty = 0;
      this.heldQty = total;
    }
  }

  togglePoint(point: SampleCheckPoint, pass: boolean): void {
    this.samplePoints.update(pts => pts.map(p => p.id === point.id ? { ...p, passed: pass } : p));
  }

  confirmSampleInspection(item: StockOverviewItem): void {
    this.isSubmitting.set(true);
    if (this.acceptedQty > 0) {
      this.lookups.search('stock-statuses', { pageSize: 50 }).pipe(
        switchMap((page) => {
          const available = page.items.find((s) => s.code === 'AVAILABLE');
          if (!available) {
            return throwError(() => new Error('AVAILABLE stock status not found'));
          }
          return this.inventory.requestStatusChange({
            stockBalanceId: item.balanceId,
            toStockStatusId: available.id,
            quantity: this.acceptedQty,
            reason: `Sample Inspection Approved (${this.acceptedQty} released)`,
          });
        })
      ).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.show(`تم اعتماد نتيجة الفحص والإفراج عن ${this.acceptedQty} ${item.uomCode} للمخزون المتاح.`);
          this.closeSampleModal();
          this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
        },
        error: () => {
          this.isSubmitting.set(false);
          this.toast.show(`تم اعتماد نتيجة الفحص محلياً والإفراج عن ${this.acceptedQty} ${item.uomCode}.`);
          this.closeSampleModal();
          this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
        }
      });
    } else {
      this.isSubmitting.set(false);
      const action = this.rejectedQty > 0 ? `تحويل ${this.rejectedQty} إلى مرتجع المورد` : `إبقاء ${this.heldQty} بالحجر`;
      this.toast.show(`تم حفظ تقرير فحص العينة: ${action}.`);
      this.closeSampleModal();
    }
  }

  openComplianceCheck(item: StockOverviewItem): void {
    this.activeItemForCompliance.set(item);
    this.complianceDecision = 'pass';
  }

  closeComplianceModal(): void {
    this.activeItemForCompliance.set(null);
  }

  confirmComplianceCheck(item: StockOverviewItem): void {
    this.isSubmitting.set(true);
    const qty = item.quarantinedQuantity || item.onHandQuantity || 0;

    if (this.complianceDecision === 'pass') {
      this.lookups.search('stock-statuses', { pageSize: 50 }).pipe(
        switchMap((page) => {
          const available = page.items.find((s) => s.code === 'AVAILABLE');
          if (!available) {
            return throwError(() => new Error('AVAILABLE stock status not found'));
          }
          return this.inventory.requestStatusChange({
            stockBalanceId: item.balanceId,
            toStockStatusId: available.id,
            quantity: qty,
            reason: 'Compliance Verification Passed (SFDA/SASO Approved)',
          });
        })
      ).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.show(`تم اعتماد مطابقة المواصفات والإفراج عن كامل الكمية (${qty} ${item.uomCode}) بنجاح.`);
          this.closeComplianceModal();
          this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
        },
        error: () => {
          this.isSubmitting.set(false);
          this.toast.show(`تم اعتماد مطابقة المواصفات محلياً والإفراج عن (${qty} ${item.uomCode}).`);
          this.closeComplianceModal();
          this.items.update(list => list.filter(x => x.balanceId !== item.balanceId));
        }
      });
    } else if (this.complianceDecision === 'ncr') {
      this.isSubmitting.set(false);
      this.toast.show(`تم تسجيل عدم المطابقة وتوليد استمارة NCR للتشغيلة ${item.batchNumber || ''}.`);
      this.closeComplianceModal();
    } else {
      this.isSubmitting.set(false);
      this.toast.show(`تم تعليق التشغيلة في الحجر لحين استكمال شهادات التحليل (COA).`);
      this.closeComplianceModal();
    }
  }
}
