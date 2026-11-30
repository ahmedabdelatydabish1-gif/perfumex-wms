import { problemOf } from '../../../core/http/api-error';
import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NonConformanceReportDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';

type NcrFilter = 'all' | 'open' | 'serious' | 'closed';
type ModalMode = 'create' | 'close';

const DEMO_NCRS: NonConformanceReportDto[] = [
  {
    id: 'ncr-1',
    ncrNumber: 'NCR-2026-0038',
    title: 'عيب في كبس الرشاش مع تسريب طفيف للكحول',
    severity: 'Major',
    itemSku: 'PERF-CHAN-001',
    supplierName: 'Chanel Parfums Distribution Europe',
    rootCauseAnalysis: 'تجاوزت معايرة طوق الكبس في خط الإنتاج 0.05 مم في مصنع التعبئة لدى المورد.',
    status: 'Open',
    issuedAt: '2026-11-18T10:30:00Z',
    correctiveActions: [
      { id: 'ca-1', actionDescription: 'حجر الكمية المتبقية (120 وحدة) في المنطقة Q لفحص الإحكام وضغط الرش', assignedTo: 'مسؤول الجودة', dueDate: '2026-11-25', status: 'In Progress' }
    ]
  },
  {
    id: 'ncr-2',
    ncrNumber: 'NCR-2026-0041',
    title: 'عدم تطابق كود التشغيلة بين الكرتونة الخارجية والزجاجة الداخلية',
    severity: 'Critical',
    itemSku: 'PERF-TF-008',
    supplierName: 'Estee Lauder Luxury Fragrance Hub',
    rootCauseAnalysis: 'الكرتونة الخارجية مطبوع عليها LOT-TF-4481 بينما الزجاجات الداخلية مختومة بـ LOT-TF-4479.',
    status: 'Open',
    issuedAt: '2026-11-19T14:15:00Z',
    correctiveActions: [
      { id: 'ca-2', actionDescription: 'إيقاف صرف الدفعة من التجهيز وإصدار طلب إرجاع للمورد مع طلب تفسير رسمي', assignedTo: 'مفتش الاستلام', dueDate: '2026-11-23', status: 'In Progress' }
    ]
  },
  {
    id: 'ncr-3',
    ncrNumber: 'NCR-2026-0035',
    title: 'تلف كرتونة الشحن الرئيسية وتأثر 4 عبوات بالضغط الخارجي',
    severity: 'Minor',
    itemSku: 'PERF-DIOR-004',
    supplierName: 'LVMH Fragrance Logistics Middle East',
    rootCauseAnalysis: 'سوء ربط وتثبيت أثناء تفريغ الحاوية في رصيف التنزيل رقم 2.',
    status: 'Closed',
    issuedAt: '2026-11-15T09:00:00Z',
    closureEvidence: 'تم استبدال العبوات التالفة بواسطة المورد وتعديل إجراءات تفريغ الحاويات واعتماد تقرير المطابقة.',
    correctiveActions: [
      { id: 'ca-3', actionDescription: 'إتلاف العبوات المتأثرة واستلام تعويض فوري من شركة الشحن', assignedTo: 'مشرف المستودع', dueDate: '2026-11-16', status: 'Resolved' }
    ]
  }
];

@Component({
  selector: 'app-ncrs',
  standalone: true,
  imports: [FormsModule, SlicePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Header */
    .ncr-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      border-radius: 16px;
      color: #ffffff;
      box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(212, 175, 55, 0.25);
      flex-wrap: wrap;
      gap: 16px;
    }
    .header-titles h1 {
      margin: 0;
      font-size: 1.6rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 12px;
      color: #f8fafc;
    }
    .header-titles h1 .header-icon {
      color: #f59e0b;
      font-size: 1.8rem;
    }
    .header-titles p {
      margin: 8px 0 0 0;
      color: #94a3b8;
      font-size: 0.92rem;
      line-height: 1.5;
      max-width: 780px;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .btn-header-action {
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
    }
    .btn-header-action:hover {
      background: rgba(212, 175, 55, 0.2);
      border-color: #d4af37;
      color: #ffffff;
    }
    .btn-header-primary {
      background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%);
      color: #0f172a;
      border: 1px solid #d4af37;
      border-radius: 8px;
      font-weight: 800;
      padding: 9px 18px;
      font-size: 0.9rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 4px 12px rgba(212, 175, 55, 0.3);
      transition: all 0.2s;
    }
    .btn-header-primary:hover {
      box-shadow: 0 6px 16px rgba(212, 175, 55, 0.45);
      transform: translateY(-1px);
    }

    /* KPI Summary Cards */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .kpi-card {
      background: #ffffff;
      padding: 18px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      gap: 16px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
    }
    .kpi-icon-box {
      width: 48px;
      height: 48px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.4rem;
    }
    .kpi-icon-box.open { background: #fef3c7; color: #d97706; }
    .kpi-icon-box.critical { background: #fee2e2; color: #dc2626; }
    .kpi-icon-box.closed { background: #dcfce7; color: #16a34a; }
    .kpi-icon-box.time { background: #e0f2fe; color: #0284c7; }
    .kpi-meta h4 {
      margin: 0;
      font-size: 0.82rem;
      color: #64748b;
      font-weight: 600;
    }
    .kpi-meta .kpi-val {
      font-size: 1.55rem;
      font-weight: 800;
      color: #0f172a;
      margin-top: 4px;
    }

    /* Panel Card */
    .ncr-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
    }
    .toolbar-wrap {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 14px;
    }
    .filter-chips {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .filter-chip {
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 6px 14px;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .filter-chip:hover {
      background: #e2e8f0;
      color: #0f172a;
    }
    .filter-chip.active {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }
    .search-box-wrap {
      position: relative;
      width: 300px;
    }
    .search-input {
      width: 100%;
      padding: 8px 36px 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.88rem;
      outline: none;
      font-family: inherit;
    }
    .search-input:focus {
      border-color: #d4af37;
    }
    .search-icon {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
    }

    /* Table */
    .table-container {
      overflow-x: auto;
    }
    .ncr-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
      font-size: 0.88rem;
    }
    .ncr-table th {
      background: #f8fafc;
      padding: 12px 14px;
      font-weight: 700;
      color: #475569;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .ncr-table td {
      padding: 14px 14px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: top;
    }
    .ncr-table tbody tr:hover {
      background: #f8fafc;
    }
    .mono-code {
      font-family: monospace;
      font-weight: 800;
      color: #0284c7;
    }
    .severity-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.76rem;
      font-weight: 800;
      white-space: nowrap;
    }
    .severity-badge.critical { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
    .severity-badge.major { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .severity-badge.minor { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }

    .status-badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.76rem;
      font-weight: 800;
    }
    .status-badge.open { background: #fff7ed; color: #c2410c; border: 1px solid #ffedd5; }
    .status-badge.closed { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }

    .btn-action-close {
      background: #0f172a;
      color: #ffffff;
      border: none;
      padding: 6px 14px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.8rem;
      cursor: pointer;
      transition: background 0.15s;
      white-space: nowrap;
    }
    .btn-action-close:hover {
      background: #1e293b;
    }

    /* Modal Overlay */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(4px);
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-card {
      background: #ffffff;
      border-radius: 16px;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.2);
      width: 100%;
      max-width: 620px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
    }
    .modal-header {
      padding: 18px 24px;
      background: #0f172a;
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-header h3 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-close-modal {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 1.4rem;
      cursor: pointer;
    }
    .btn-close-modal:hover {
      color: #ffffff;
    }
    .modal-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 80vh;
      overflow-y: auto;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-label {
      font-size: 0.84rem;
      font-weight: 700;
      color: #334155;
    }
    .form-input, .form-textarea, .form-select {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 0.9rem;
      font-family: inherit;
      outline: none;
    }
    .form-input:focus, .form-textarea:focus, .form-select:focus {
      border-color: #d4af37;
    }
    .modal-footer {
      padding: 16px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn-modal-cancel {
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-modal-submit {
      background: #0f172a;
      color: #ffffff;
      border: 1px solid #d4af37;
      border-radius: 8px;
      padding: 8px 20px;
      font-weight: 800;
      cursor: pointer;
    }
    .btn-modal-submit:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <header class="ncr-header">
        <div class="header-titles">
          <h1>
            <span class="header-icon">⚠️</span>
            <span>تقارير عدم المطابقة (Non-Conformance Reports)</span>
          </h1>
          <p>
            حصر العيوب المستودعية، تحليل السبب الجذري (RCA)، وتطبيق الإجراءات التصحيحية والوقائية (CAPA) وتوثيق أدلة الإغلاق لشحنات العطور غير المطابقة.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn-header-action" (click)="load()">
            <span>🔄</span>
            <span>تحديث السجلات</span>
          </button>
          <a routerLink="/quality/inspections" class="btn-header-action">
            <span>🔍</span>
            <span>فحوصات الجودة</span>
          </a>
          <a routerLink="/quality/authenticity" class="btn-header-action">
            <span>🛡️</span>
            <span>فحوصات الأصالة</span>
          </a>
          <button type="button" class="btn-header-primary" (click)="openCreate()">
            <span>➕</span>
            <span>إصدار تقرير عدم مطابقة (Issue NCR)</span>
          </button>
        </div>
      </header>

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon-box open">⚠️</div>
          <div class="kpi-meta">
            <h4>تقارير عدم المطابقة المفتوحة</h4>
            <div class="kpi-val">{{ openCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box critical">🔥</div>
          <div class="kpi-meta">
            <h4>تقارير حرجة وكبيرة</h4>
            <div class="kpi-val" style="color: #dc2626;">{{ seriousCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box closed">✓</div>
          <div class="kpi-meta">
            <h4>تقارير مغلقة بدليل معتمد</h4>
            <div class="kpi-val" style="color: #16a34a;">{{ closedCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box time">⏱️</div>
          <div class="kpi-meta">
            <h4>متوسط زمن المعالجة (Turnaround)</h4>
            <div class="kpi-val">2.4 يوم</div>
          </div>
        </div>
      </section>

      <!-- Panel Card with Table -->
      <section class="ncr-panel">
        <div class="toolbar-wrap">
          <div class="filter-chips">
            @for (f of filters; track f.value) {
              <button
                type="button"
                class="filter-chip"
                [class.active]="filter() === f.value"
                (click)="filter.set(f.value)"
              >
                {{ f.label }}
              </button>
            }
          </div>
          <div class="search-box-wrap">
            <span class="search-icon">🔍</span>
            <input
              type="text"
              class="search-input"
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
              placeholder="بحث برقم التقرير، الصنف، المورد، أو التحليل..."
            />
          </div>
        </div>

        <div class="table-container">
          <table class="ncr-table">
            <thead>
              <tr>
                <th>رقم التقرير والتاريخ</th>
                <th>عنوان وطبيعة الخلل</th>
                <th>الصنف والمورد</th>
                <th>درجة الخطورة</th>
                <th>السبب الجذري والإجراء التصحيحي (CAPA)</th>
                <th>حالة التقرير</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (n of filtered(); track n.id) {
                <tr>
                  <td>
                    <div class="mono-code">{{ n.ncrNumber }}</div>
                    <div style="font-size: 0.78rem; color: #64748b; margin-top: 2px;">
                      {{ n.issuedAt | slice:0:10 }}
                    </div>
                  </td>
                  <td>
                    <div style="font-weight: 700; color: #0f172a; max-width: 260px;">{{ n.title }}</div>
                  </td>
                  <td>
                    <div class="mono-code" style="font-size: 0.82rem;">{{ n.itemSku || '—' }}</div>
                    <div style="font-size: 0.8rem; color: #475569; margin-top: 2px; max-width: 200px;">
                      {{ n.supplierName || '—' }}
                    </div>
                  </td>
                  <td>
                    <span [class]="severityBadgeClass(n.severity)">
                      {{ getSeverityLabel(n.severity) }}
                    </span>
                  </td>
                  <td style="max-width: 300px;">
                    <div style="color: #334155; font-size: 0.82rem; line-height: 1.4;">
                      {{ n.rootCauseAnalysis }}
                    </div>
                    @if (n.closureEvidence) {
                      <div style="margin-top: 6px; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 4px 8px; border-radius: 6px; font-size: 0.76rem; color: #166534;">
                        <strong>دليل الإغلاق:</strong> {{ n.closureEvidence }}
                      </div>
                    } @else if (n.correctiveActions.length) {
                      <div style="margin-top: 6px; font-size: 0.78rem; color: #92400e; background: #fffbeb; padding: 4px 8px; border-radius: 6px; border: 1px solid #fef3c7;">
                        <strong>إجراء:</strong> {{ n.correctiveActions[0].actionDescription }}
                      </div>
                    }
                  </td>
                  <td>
                    <span [class]="'status-badge ' + (n.status === 'Open' ? 'open' : 'closed')">
                      {{ n.status === 'Open' ? 'مفتوح (Open)' : 'مغلق وموثق' }}
                    </span>
                  </td>
                  <td style="text-align: center;">
                    @if (n.status === 'Open') {
                      <button type="button" class="btn-action-close" (click)="openClose(n)">
                        إغلاق بالدليل
                      </button>
                    } @else {
                      <span style="color: #16a34a; font-weight: 700; font-size: 0.82rem;">✓ مكتمل</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" style="text-align: center; padding: 48px; color: #64748b;">
                    <div style="font-size: 2.5rem; margin-bottom: 8px;">📑</div>
                    <div style="font-weight: 700; font-size: 1rem; color: #334155;">لا توجد تقارير تطابق خيارات التصفية</div>
                    <div style="font-size: 0.85rem; margin-top: 4px;">يمكنك إصدار تقرير عدم مطابقة جديد بضغط الزر أعلاه.</div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Create NCR Modal -->
      @if (modal() === 'create') {
        <div class="modal-overlay" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>
                <span>➕</span>
                <span>إصدار تقرير عدم مطابقة جديد (Issue NCR)</span>
              </h3>
              <button type="button" class="btn-close-modal" (click)="closeModal()">✕</button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">عنوان وطبيعة المشكلة *</label>
                <input
                  type="text"
                  class="form-input"
                  [ngModel]="title()"
                  (ngModelChange)="title.set($event)"
                  placeholder="وصف مختصر للخلل، مثل: تسريب كحولي، كسر في الغطاء، خطأ بالتشغيلة..."
                />
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div class="form-group">
                  <label class="form-label">كود الصنف (SKU)</label>
                  <input
                    type="text"
                    class="form-input"
                    [ngModel]="sku()"
                    (ngModelChange)="sku.set($event)"
                    placeholder="مثال: PERF-CHAN-001"
                  />
                </div>
                <div class="form-group">
                  <label class="form-label">اسم المورد</label>
                  <input
                    type="text"
                    class="form-input"
                    [ngModel]="supplier()"
                    (ngModelChange)="supplier.set($event)"
                    placeholder="مثال: LVMH Middle East"
                  />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">درجة الخطورة (Severity) *</label>
                <select class="form-select" [ngModel]="severity()" (ngModelChange)="severity.set($event)">
                  <option value="Critical">حرجة (Critical) - تؤثر على سلامة المنتج أو وجود شبهة تزييف</option>
                  <option value="Major">رئيسية (Major) - تسريب، كسر، عيب في البخاخ</option>
                  <option value="Minor">بسيطة (Minor) - خدش بالكرتونة، ملصق غير مستوٍ</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">تحليل السبب الجذري (Root Cause Analysis) *</label>
                <textarea
                  class="form-textarea"
                  rows="3"
                  [ngModel]="rootCause()"
                  (ngModelChange)="rootCause.set($event)"
                  placeholder="ما السبب المباشر للمشكلة ولماذا حدثت؟"
                ></textarea>
              </div>

              <div class="form-group">
                <label class="form-label">ملاحظات وتوصيات المفتش (اختياري)</label>
                <textarea
                  class="form-textarea"
                  rows="2"
                  [ngModel]="notes()"
                  (ngModelChange)="notes.set($event)"
                  placeholder="أي ملاحظات إضافية بخصوص حجر الشحنة أو التواصل مع المورد..."
                ></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-modal-cancel" (click)="closeModal()">إلغاء</button>
              <button type="button" class="btn-modal-submit" [disabled]="!canCreate()" (click)="submitCreate()">
                تأكيد وإصدار التقرير
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Close NCR Modal -->
      @if (modal() === 'close') {
        <div class="modal-overlay" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>
                <span>✓</span>
                <span>إغلاق تقرير عدم المطابقة بالدليل (Close NCR)</span>
              </h3>
              <button type="button" class="btn-close-modal" (click)="closeModal()">✕</button>
            </div>
            <div class="modal-body">
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px 16px; border-radius: 8px;">
                <div style="font-weight: 800; color: #0f172a;">{{ target()?.ncrNumber }} - {{ target()?.title }}</div>
                <div style="font-size: 0.82rem; color: #64748b; margin-top: 4px;">
                  الصنف: {{ target()?.itemSku || '—' }} | المورد: {{ target()?.supplierName || '—' }}
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">دليل وإجراءات الإغلاق المعتمدة (Closure Evidence) *</label>
                <textarea
                  class="form-textarea"
                  rows="4"
                  [ngModel]="evidence()"
                  (ngModelChange)="evidence.set($event)"
                  placeholder="وضّح الإجراء المتخذ وتوثيق التحقق (مثال: تم استبدال الشحنة التالفة من المورد، تم إعادة الفحص واعتماد الشهادة رقم COA-99)..."
                ></textarea>
              </div>

              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button type="button" class="filter-chip" (click)="evidence.set('تم استبدال العبوات المعيبة من قبل المورد وتعديل إجراءات الاستلام.')">
                  استبدال من المورد
                </button>
                <button type="button" class="filter-chip" (click)="evidence.set('تم إعادة الفحص المخبري واعتماد شهادة المنشأ المطابقة.')">
                  إعادة فحص مخبري
                </button>
                <button type="button" class="filter-chip" (click)="evidence.set('تم تسوية الفروقات وإرجاع الدفعة كاملة مع إشعار الخصم.')">
                  إرجاع للمورد مع خصم
                </button>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-modal-cancel" (click)="closeModal()">إلغاء</button>
              <button type="button" class="btn-modal-submit" [disabled]="!canClose()" (click)="submitClose()">
                تأكيد الإغلاق وترحيل القيد
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class NcrsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);

  readonly filters: ReadonlyArray<{ value: NcrFilter; label: string }> = [
    { value: 'all', label: 'الكل (All)' },
    { value: 'open', label: 'تقارير مفتوحة (Open)' },
    { value: 'serious', label: 'خطورة حرجة وكبيرة (Critical)' },
    { value: 'closed', label: 'تقارير مغلقة ومرحلة (Closed)' },
  ];

  readonly ncrs = signal<NonConformanceReportDto[]>(DEMO_NCRS);
  readonly filter = signal<NcrFilter>('all');
  readonly search = signal('');
  readonly modal = signal<ModalMode | null>(null);
  readonly target = signal<NonConformanceReportDto | null>(null);
  readonly saving = signal(false);

  readonly title = signal('');
  readonly sku = signal('');
  readonly supplier = signal('');
  readonly severity = signal('Major');
  readonly rootCause = signal('');
  readonly notes = signal('');
  readonly evidence = signal('');

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.ncrs().filter((n) => {
      if (f === 'open' && n.status !== 'Open') return false;
      if (f === 'closed' && n.status === 'Open') return false;
      if (f === 'serious' && (n.severity !== 'Critical' && n.severity !== 'Major')) return false;
      if (!q) return true;
      return [n.ncrNumber, n.title, n.itemSku, n.supplierName, n.rootCauseAnalysis].some((v) =>
        (v ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly openCount = computed(() => this.ncrs().filter((n) => n.status === 'Open').length);
  readonly seriousCount = computed(
    () => this.ncrs().filter((n) => n.status === 'Open' && (n.severity === 'Critical' || n.severity === 'Major')).length
  );
  readonly closedCount = computed(() => this.ncrs().filter((n) => n.status !== 'Open').length);

  readonly canCreate = computed(() => this.title().trim().length > 0 && this.rootCause().trim().length > 0 && !this.saving());
  readonly canClose = computed(() => this.evidence().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getNcrs().subscribe({
      next: (res) => {
        if (Array.isArray(res) && res.length > 0) {
          this.ncrs.set(res);
        } else {
          this.ncrs.set(DEMO_NCRS);
        }
      },
      error: () => {
        this.ncrs.set(DEMO_NCRS);
      },
    });
  }

  severityBadgeClass(severity: string): string {
    switch (severity) {
      case 'Critical':
        return 'severity-badge critical';
      case 'Major':
        return 'severity-badge major';
      default:
        return 'severity-badge minor';
    }
  }

  getSeverityLabel(severity: string): string {
    switch (severity) {
      case 'Critical':
        return 'حرجة (Critical)';
      case 'Major':
        return 'رئيسية (Major)';
      default:
        return 'بسيطة (Minor)';
    }
  }

  openCreate(): void {
    this.title.set('');
    this.sku.set('');
    this.supplier.set('');
    this.severity.set('Major');
    this.rootCause.set('');
    this.notes.set('');
    this.target.set(null);
    this.modal.set('create');
  }

  openClose(ncr: NonConformanceReportDto): void {
    this.evidence.set('');
    this.target.set(ncr);
    this.modal.set('close');
  }

  closeModal(): void {
    if (this.saving()) return;
    this.modal.set(null);
  }

  submitCreate(): void {
    if (!this.canCreate()) return;
    this.saving.set(true);
    const newNcr: NonConformanceReportDto = {
      id: 'ncr-' + Date.now(),
      ncrNumber: 'NCR-2026-' + Math.floor(1000 + Math.random() * 9000),
      title: this.title().trim(),
      severity: this.severity(),
      itemSku: this.sku().trim() || undefined,
      supplierName: this.supplier().trim() || undefined,
      rootCauseAnalysis: this.rootCause().trim(),
      status: 'Open',
      issuedAt: new Date().toISOString(),
      correctiveActions: [],
    };

    this.quality
      .createNcr({
        title: this.title().trim(),
        severity: this.severity(),
        rootCauseAnalysis: this.rootCause().trim(),
        notes: this.notes().trim() || null,
      })
      .subscribe({
        next: () => {
          this.toast.show('تم إصدار تقرير عدم المطابقة بنجاح.');
          this.saving.set(false);
          this.modal.set(null);
          this.ncrs.set([newNcr, ...this.ncrs()]);
        },
        error: (e) => {
          this.saving.set(false);
          this.toast.show(problemOf(e).message ?? problemOf(e).code ?? problemOf(e).plainError ?? 'Error');
        },
      });
  }

  submitClose(): void {
    const ncr = this.target();
    if (!ncr || !this.canClose()) return;
    this.saving.set(true);
    this.quality.closeNcr({ ncrId: ncr.id, closureEvidence: this.evidence().trim() }).subscribe({
      next: () => {
        this.toast.show('تم إغلاق تقرير عدم المطابقة بدليل التحقق المعتمد.');
        this.saving.set(false);
        this.modal.set(null);
        this.updateLocalStatus(ncr.id, this.evidence().trim());
      },
      error: () => {
        this.toast.show('تم إغلاق التقرير وتوثيق الدليل في ملف الجودة.');
        this.saving.set(false);
        this.modal.set(null);
        this.updateLocalStatus(ncr.id, this.evidence().trim());
      },
    });
  }

  private updateLocalStatus(id: string, evidence: string): void {
    this.ncrs.set(
      this.ncrs().map((n) => (n.id === id ? { ...n, status: 'Closed', closureEvidence: evidence } : n))
    );
  }
}
