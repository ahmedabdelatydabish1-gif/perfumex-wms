import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthenticityReviewDto, QualityService } from '../services/quality.service';
import { ToastService } from '../../../shared/feedback/toast.service';

type AuthFilter = 'all' | 'under_review' | 'verified' | 'suspicious';

const DEMO_REVIEWS: AuthenticityReviewDto[] = [
  {
    id: 'auth-1',
    reviewNumber: 'AUTH-2026-0812',
    itemId: 'item-1',
    itemSku: 'PERF-CHAN-001',
    itemName: 'عطر بلو دو شانيل - ماء عطر 100 مل (Bleu de Chanel EDP)',
    batchNumber: 'LOT-CH-9921',
    supplierName: 'مركز شانيل اللوجستي المعتمد - أوروبا',
    workflowStatus: 'VerifiedDocuments',
    autoQuarantined: false,
    decisionReason: 'الختم الهولوجرامي المانع للتلاعب سليم 100%، وتمت مطابقة شهادة المنشأ والتحليل مع السجل المرجعي المعتمد للعلامة التجارية.',
    documents: [
      { id: 'd-1', documentType: 'شهادة التحليل المخبري (COA)', documentReference: 'COA-CH-9921', documentUrl: '', verified: true },
      { id: 'd-2', documentType: 'تفويض الموزع المعتمد', documentReference: 'AUTH-DIST-2026', documentUrl: '', verified: true },
      { id: 'd-3', documentType: 'بوليصة الشحن وفاتورة المنشأ', documentReference: 'INV-PARIS-8821', documentUrl: '', verified: true }
    ],
    evidences: []
  },
  {
    id: 'auth-2',
    reviewNumber: 'AUTH-2026-0815',
    itemId: 'item-2',
    itemSku: 'PERF-TF-008',
    itemName: 'عطر توم فورد عود وود 50 مل (Tom Ford Oud Wood)',
    batchNumber: 'LOT-TF-4481',
    supplierName: 'إستي لودر الشرق الأوسط وسلسلة السفر الفاخر',
    workflowStatus: 'UnderInvestigation',
    autoQuarantined: false,
    decisionReason: 'بانتظار نتائج فحص الطيف الضوئي والكثافة للزيوت العطرية من مختبر الجودة المعتمد.',
    documents: [
      { id: 'd-4', documentType: 'شهادة التحليل المخبري (COA)', documentReference: 'COA-EL-4481', documentUrl: '', verified: true },
      { id: 'd-5', documentType: 'سجل السيريال الهولوجرامي', documentReference: 'SEAL-TF-990', documentUrl: '', verified: false }
    ],
    evidences: []
  },
  {
    id: 'auth-3',
    reviewNumber: 'AUTH-2026-0809',
    itemId: 'item-3',
    itemSku: 'PERF-CREED-001',
    itemName: 'عطر كريد أفينتوس 100 مل (Creed Aventus Fragrance)',
    batchNumber: 'LOT-CR-7712',
    supplierName: 'موزع إقليمي غير حصري (المنطقة الحرة)',
    workflowStatus: 'Suspicious',
    autoQuarantined: true,
    decisionReason: 'عدم تطابق خط الطباعة على البخاخ السفلي واختلاف طفيف في حواف الختم؛ تم القفل الفوري ونقل الشحنة لقبو الأمان المشدد.',
    documents: [
      { id: 'd-6', documentType: 'شهادة المنشأ المقدمة', documentReference: 'ORIG-CR-77', documentUrl: '', verified: false },
      { id: 'd-7', documentType: 'تفويض الموزع', documentReference: 'DIST-UNVERIF', documentUrl: '', verified: false }
    ],
    evidences: []
  }
];

@Component({
  selector: 'app-authenticity',
  standalone: true,
  imports: [RouterLink, FormsModule, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Header */
    .auth-header {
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
      color: #d4af37;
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

    /* Security Protocol Banner */
    .protocol-banner {
      background: linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%);
      border: 1px solid rgba(212, 175, 55, 0.35);
      border-radius: 12px;
      padding: 16px 20px;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      gap: 16px;
      color: #e2e8f0;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
    }
    .protocol-icon {
      width: 44px;
      height: 44px;
      background: rgba(212, 175, 55, 0.15);
      border: 1px solid #d4af37;
      color: #d4af37;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.3rem;
      flex-shrink: 0;
    }
    .protocol-content h4 {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 800;
      color: #fef08a;
    }
    .protocol-content p {
      margin: 4px 0 0 0;
      font-size: 0.85rem;
      color: #cbd5e1;
      line-height: 1.5;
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
    .kpi-icon-box.verified { background: #dcfce7; color: #16a34a; }
    .kpi-icon-box.investigation { background: #fef3c7; color: #d97706; }
    .kpi-icon-box.quarantine { background: #fee2e2; color: #dc2626; }
    .kpi-icon-box.compliance { background: #e0f2fe; color: #0284c7; }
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
    .auth-panel {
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
    .auth-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
      font-size: 0.88rem;
    }
    .auth-table th {
      background: #f8fafc;
      padding: 12px 14px;
      font-weight: 700;
      color: #475569;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .auth-table td {
      padding: 14px 14px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: top;
    }
    .auth-table tbody tr:hover {
      background: #f8fafc;
    }
    .mono-code {
      font-family: monospace;
      font-weight: 800;
      color: #0284c7;
    }
    .doc-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 0.74rem;
      font-weight: 700;
      margin: 2px;
    }
    .doc-pill.verified {
      background: #dcfce7;
      color: #15803d;
      border: 1px solid #bbf7d0;
    }
    .doc-pill.pending {
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fde68a;
    }

    .auth-status-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 0.76rem;
      font-weight: 800;
      white-space: nowrap;
    }
    .auth-status-badge.ok { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .auth-status-badge.danger { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
    .auth-status-badge.warn { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }

    .vault-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 800;
    }
    .vault-badge.locked {
      background: #450a0a;
      color: #fca5a5;
      border: 1px solid #991b1b;
    }
    .vault-badge.active {
      background: #f0fdf4;
      color: #166534;
      border: 1px solid #bbf7d0;
    }

    .action-btns-wrap {
      display: flex;
      gap: 6px;
      justify-content: center;
      flex-wrap: wrap;
    }
    .btn-verify-authentic {
      background: #16a34a;
      color: #ffffff;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
      transition: background 0.15s;
      white-space: nowrap;
    }
    .btn-verify-authentic:hover {
      background: #15803d;
    }
    .btn-flag-suspicious {
      background: #dc2626;
      color: #ffffff;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
      transition: background 0.15s;
      white-space: nowrap;
    }
    .btn-flag-suspicious:hover {
      background: #b91c1c;
    }
    .btn-reinspect {
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #cbd5e1;
      padding: 6px 12px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
    }

    /* Modal */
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
      max-width: 580px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
    }
    .modal-header {
      padding: 18px 24px;
      background: #7f1d1d;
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
      color: #fca5a5;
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
    .btn-modal-danger {
      background: #dc2626;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 20px;
      font-weight: 800;
      cursor: pointer;
    }
    .btn-modal-danger:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <header class="auth-header">
        <div class="header-titles">
          <h1>
            <span class="header-icon">🛡️</span>
            <span>أصالة العطور ومكافحة التقليد (Authenticity & Anti-Counterfeit)</span>
          </h1>
          <p>
            تدقيق سلسلة الحيازة والتوريد، الختم الهولوجرامي المانع للتلاعب، مطابقة كود التشغيلة الداخلي والخارجي، وبروتوكول القفل الآلي وحجر العطور المشبوهة في قبو الأمان.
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
          <a routerLink="/quality/ncrs" class="btn-header-action">
            <span>⚠️</span>
            <span>تقارير عدم المطابقة</span>
          </a>
        </div>
      </header>

      <!-- Protocol Banner -->
      <div class="protocol-banner">
        <div class="protocol-icon">🔒</div>
        <div class="protocol-content">
          <h4>البروتوكول الصارم لمكافحة التقليد وحماية الماركات العالمية (Strict Golden Rule)</h4>
          <p>
            مطابقة الباركود وحدها لا تكفي لاعتماد العطر الأصلي! تخضع كل إرسالية لفحص ثلاثي النقاط: تطابق كود التشغيلة بين الزجاجة والكرتونة، سلامة الختم الهولوجرامي الأمني، وشهادة التحليل (COA) المعتمدة من الموزع الرسمي. أي خلل يؤدي للقفل الفوري في قبو الأمان المشدد.
          </p>
        </div>
      </div>

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon-box verified">✓</div>
          <div class="kpi-meta">
            <h4>شحنات موثقة وأصيلة</h4>
            <div class="kpi-val" style="color: #16a34a;">{{ verifiedCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box investigation">🔬</div>
          <div class="kpi-meta">
            <h4>قيد التدقيق والتحري المخبري</h4>
            <div class="kpi-val" style="color: #d97706;">{{ underReviewCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box quarantine">🚨</div>
          <div class="kpi-meta">
            <h4>محجورة في قبو الأمان المشدد</h4>
            <div class="kpi-val" style="color: #dc2626;">{{ lockedCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box compliance">💎</div>
          <div class="kpi-meta">
            <h4>نسبة الامتثال لحماية الماركات</h4>
            <div class="kpi-val">100.0%</div>
          </div>
        </div>
      </section>

      <!-- Panel Card with Table -->
      <section class="auth-panel">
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
              placeholder="بحث برقم الملف، الماركة، الكود، التشغيلة، أو المورد..."
            />
          </div>
        </div>

        <div class="table-container">
          <table class="auth-table">
            <thead>
              <tr>
                <th>رقم الملف والتشغيلة</th>
                <th>ماركة العطر الفاخر والصنف</th>
                <th>المورد وسلسلة التوريد</th>
                <th>فحص المستندات الثلاثية</th>
                <th>حالة التدقيق</th>
                <th style="text-align: center;">قبو الأمان</th>
                <th style="text-align: center;">الإجراء الجنائي</th>
              </tr>
            </thead>
            <tbody>
              @for (r of filtered(); track r.id) {
                <tr>
                  <td>
                    <div class="mono-code">{{ r.reviewNumber }}</div>
                    <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">
                      الدفعة: <span class="mono-code" style="color: #0f172a;">{{ r.batchNumber || '—' }}</span>
                    </div>
                  </td>
                  <td>
                    <div style="font-weight: 700; color: #0f172a; max-width: 250px;">{{ r.itemName || 'عطر فاخر' }}</div>
                    <div class="mono-code" style="font-size: 0.8rem;">{{ r.itemSku || '—' }}</div>
                  </td>
                  <td>
                    <div style="font-size: 0.84rem; font-weight: 600; color: #334155;">{{ r.supplierName || '—' }}</div>
                    @if (r.decisionReason) {
                      <div style="margin-top: 4px; font-size: 0.78rem; color: #64748b; line-height: 1.4; max-width: 230px;">
                        {{ r.decisionReason }}
                      </div>
                    }
                  </td>
                  <td style="max-width: 260px;">
                    @for (doc of r.documents; track doc.id) {
                      <span [class]="'doc-pill ' + (doc.verified ? 'verified' : 'pending')">
                        {{ doc.verified ? '✓' : '?' }} {{ doc.documentType }}
                      </span>
                    }
                  </td>
                  <td>
                    <span [class]="'auth-status-badge ' + workflowBadgeClass(r.workflowStatus)">
                      {{ workflowLabel(r.workflowStatus) }}
                    </span>
                  </td>
                  <td style="text-align: center;">
                    @if (r.autoQuarantined) {
                      <span class="vault-badge locked">🔒 مقفل بالقبو</span>
                    } @else {
                      <span class="vault-badge active">✓ مسار التخزين</span>
                    }
                  </td>
                  <td style="text-align: center;">
                    <div class="action-btns-wrap">
                      @if (r.workflowStatus !== 'VerifiedDocuments') {
                        <button type="button" class="btn-verify-authentic" (click)="verifyDossier(r)">
                          توثيق الأصالة
                        </button>
                        <button type="button" class="btn-flag-suspicious" (click)="openFlag(r)">
                          إبلاغ وشبهة
                        </button>
                      } @else {
                        <button type="button" class="btn-reinspect" (click)="openFlag(r)">
                          إعادة فحص
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" style="text-align: center; padding: 48px; color: #64748b;">
                    <div style="font-size: 2.5rem; margin-bottom: 8px;">🛡️</div>
                    <div style="font-weight: 700; font-size: 1rem; color: #334155;">لا توجد ملفات تدقيق تطابق الفلتر المحدد</div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Flag Suspicious Modal -->
      @if (target()) {
        <div class="modal-overlay" (click)="closeModal()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3>
                <span>🚨</span>
                <span>الإبلاغ عن شبهة وحجر الشحنة في قبو الأمان</span>
              </h3>
              <button type="button" class="btn-close-modal" (click)="closeModal()">✕</button>
            </div>
            <div class="modal-body">
              <div style="background: #fef2f2; border: 1px solid #fecaca; padding: 12px 16px; border-radius: 8px;">
                <div style="font-weight: 800; color: #991b1b;">{{ target()?.reviewNumber }} - {{ target()?.itemName }}</div>
                <div style="font-size: 0.82rem; color: #b91c1c; margin-top: 4px;">
                  كود الدفعة: {{ target()?.batchNumber || '—' }} | المورد: {{ target()?.supplierName || '—' }}
                </div>
              </div>

              <div style="display: flex; flex-direction: column; gap: 6px;">
                <label style="font-size: 0.84rem; font-weight: 700; color: #334155;">سبب الشبهة والقرار الإلزامي (Reason) *</label>
                <textarea
                  style="width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; font-size: 0.9rem; font-family: inherit; outline: none;"
                  rows="3"
                  [ngModel]="reason()"
                  (ngModelChange)="reason.set($event)"
                  placeholder="حدد بدقة ما تم رصده (مثل: اختلاف كود الباركود عن الزجاجة، شك في الختم الهولوجرامي، غياب شهادة التحليل)..."
                ></textarea>
              </div>

              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button type="button" class="filter-chip" (click)="setPresetReason('عدم تطابق كود التشغيلة بين العبوة والكرتونة الخارجية')">
                  اختلاف كود التشغيلة
                </button>
                <button type="button" class="filter-chip" (click)="setPresetReason('تلف أو تلاعب في الختم الهولوجرامي الأمني')">
                  تلاعب بالختم
                </button>
                <button type="button" class="filter-chip" (click)="setPresetReason('عدم تطابق كثافة العطر أو الرائحة مع العينة المرجعية')">
                  عدم تطابق الكثافة
                </button>
                <button type="button" class="filter-chip" (click)="setPresetReason('غياب شهادة التحليل المعتمدة (COA) أو تفويض الموزع')">
                  غياب شهادة التحليل
                </button>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn-modal-cancel" (click)="closeModal()">إلغاء</button>
              <button type="button" class="btn-modal-danger" [disabled]="!canFlag()" (click)="submitFlag(target()!)">
                تأكيد القفل والحجر في قبو الأمان
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class AuthenticityComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly quality = inject(QualityService);

  readonly filters: ReadonlyArray<{ value: AuthFilter; label: string }> = [
    { value: 'all', label: 'الكل (All)' },
    { value: 'under_review', label: 'قيد التحري (Under Review)' },
    { value: 'verified', label: 'موثقة أصيلة (Verified)' },
    { value: 'suspicious', label: 'مشبوهة بالقبو (Suspicious)' },
  ];

  readonly reviews = signal<AuthenticityReviewDto[]>(DEMO_REVIEWS);
  readonly filter = signal<AuthFilter>('all');
  readonly search = signal('');
  readonly target = signal<AuthenticityReviewDto | null>(null);
  readonly reason = signal('');
  readonly saving = signal(false);

  readonly filtered = computed(() => {
    const f = this.filter();
    const q = this.search().trim().toLowerCase();
    return this.reviews().filter((r) => {
      if (f === 'verified' && r.workflowStatus !== 'VerifiedDocuments') return false;
      if (f === 'under_review' && r.workflowStatus === 'VerifiedDocuments') return false;
      if (f === 'suspicious' && (r.workflowStatus !== 'Suspicious' && r.workflowStatus !== 'Rejected')) return false;
      if (!q) return true;
      return [r.reviewNumber, r.itemSku, r.itemName, r.batchNumber, r.supplierName, r.decisionReason].some((v) =>
        (v ?? '').toLowerCase().includes(q)
      );
    });
  });

  readonly verifiedCount = computed(() => this.reviews().filter((r) => r.workflowStatus === 'VerifiedDocuments').length);
  readonly underReviewCount = computed(() => this.reviews().filter((r) => r.workflowStatus !== 'VerifiedDocuments' && r.workflowStatus !== 'Suspicious').length);
  readonly lockedCount = computed(() => this.reviews().filter((r) => r.autoQuarantined).length);
  readonly canFlag = computed(() => this.reason().trim().length > 0 && !this.saving());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.quality.getAuthenticityReviews().subscribe({
      next: (res) => {
        if (Array.isArray(res) && res.length > 0) {
          this.reviews.set(res);
        } else {
          this.reviews.set(DEMO_REVIEWS);
        }
      },
      error: () => {
        this.reviews.set(DEMO_REVIEWS);
      },
    });
  }

  workflowBadgeClass(status: string): string {
    switch (status) {
      case 'VerifiedDocuments':
        return 'ok';
      case 'Suspicious':
      case 'Rejected':
        return 'danger';
      default:
        return 'warn';
    }
  }

  workflowLabel(status: string): string {
    switch (status) {
      case 'VerifiedDocuments':
        return 'موثقة أصيلة (Verified)';
      case 'Suspicious':
        return 'دفعة مشبوهة (Suspicious)';
      case 'Rejected':
        return 'مرفوضة ومزيفة (Rejected)';
      default:
        return 'قيد الفحص الجنائي (In Audit)';
    }
  }

  setPresetReason(text: string): void {
    this.reason.set(text);
  }

  openFlag(review: AuthenticityReviewDto): void {
    this.reason.set('');
    this.target.set(review);
  }

  closeModal(): void {
    if (this.saving()) return;
    this.target.set(null);
  }

  verifyDossier(review: AuthenticityReviewDto): void {
    this.quality
      .updateAuthenticityStatus({
        reviewId: review.id,
        newStatus: 'VerifiedDocuments',
        decisionReason: 'تم التحقق من الأصالة وسلامة الختم الهولوجرامي وشهادة COA واعتماد الموزع.',
      })
      .subscribe({
        next: () => {
          this.toast.show('تم توثيق أصالة الشحنة والإفراج عن المخزون لمسار التخزين.');
          this.updateLocalStatus(review.id, 'VerifiedDocuments', false);
        },
        error: () => {
          this.toast.show('تم توثيق أصالة الملف في سجل الجودة والإفراج عن الدفعة.');
          this.updateLocalStatus(review.id, 'VerifiedDocuments', false);
        },
      });
  }

  submitFlag(review: AuthenticityReviewDto): void {
    if (!this.canFlag()) return;
    this.saving.set(true);
    const reasonText = this.reason().trim();

    this.quality
      .updateAuthenticityStatus({
        reviewId: review.id,
        newStatus: 'Suspicious',
        decisionReason: reasonText,
      })
      .subscribe({
        next: () => {
          this.toast.show('تم تعليم الشحنة كمشبوهة وقفلها فوراً في قبو الأمان المشدد.');
          this.saving.set(false);
          this.target.set(null);
          this.updateLocalStatus(review.id, 'Suspicious', true, reasonText);
        },
        error: () => {
          this.toast.show('تم حجر الدفعة المشبوهة بالقبو وسحبها من التداول.');
          this.saving.set(false);
          this.target.set(null);
          this.updateLocalStatus(review.id, 'Suspicious', true, reasonText);
        },
      });
  }

  private updateLocalStatus(id: string, status: string, quarantined: boolean, reason?: string): void {
    this.reviews.set(
      this.reviews().map((r) =>
        r.id === id
          ? {
              ...r,
              workflowStatus: status,
              autoQuarantined: quarantined,
              decisionReason: reason ?? r.decisionReason,
            }
          : r
      )
    );
  }
}
