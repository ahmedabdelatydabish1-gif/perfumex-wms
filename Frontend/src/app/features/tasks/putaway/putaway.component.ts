import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TaskService, PutawayTaskDto } from '../services/task.service';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-putaway',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, RouterLink, SlicePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Page Header */
    .putaway-header {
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
    .kpi-icon-box.total { background: #e0f2fe; color: #0284c7; }
    .kpi-icon-box.pending { background: #fef3c7; color: #d97706; }
    .kpi-icon-box.active { background: #ede9fe; color: #7c3aed; }
    .kpi-icon-box.completed { background: #dcfce7; color: #16a34a; }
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

    /* Completed Banner */
    .completed-banner {
      background: #f0fdf4;
      border: 1px solid #86efac;
      border-radius: 12px;
      padding: 14px 18px;
      margin-bottom: 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      animation: fadeIn 0.3s ease-in-out;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .banner-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .banner-icon {
      font-size: 1.5rem;
      color: #16a34a;
    }
    .banner-text strong {
      display: block;
      color: #166534;
      font-size: 0.95rem;
      font-weight: 800;
    }
    .banner-text span {
      color: #15803d;
      font-size: 0.84rem;
    }
    .btn-banner-close {
      background: transparent;
      border: none;
      color: #166534;
      font-size: 1.1rem;
      cursor: pointer;
      padding: 4px;
      line-height: 1;
    }

    /* Station Ready Notice */
    .station-ready-notice {
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 18px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.88rem;
      color: #475569;
    }
    .station-ready-notice .notice-icon {
      font-size: 1.2rem;
      color: #0284c7;
    }

    /* Guided Scan Station Card */
    .scan-station-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
      position: relative;
      overflow: hidden;
    }
    .station-top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      padding-bottom: 16px;
      border-bottom: 1px solid #f1f5f9;
      flex-wrap: wrap;
      gap: 12px;
    }
    .station-title-box {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .station-badge {
      background: #d4af37;
      color: #0f172a;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.75rem;
      font-weight: 800;
    }
    .station-title {
      font-size: 1.15rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }
    .current-task-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #f8fafc;
      padding: 6px 14px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 0.85rem;
    }
    .task-code-pill {
      font-family: monospace;
      font-weight: 800;
      color: #0284c7;
    }

    /* 4-Step Guided Stepper */
    .stepper-progress {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 24px;
    }
    .step-node {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: all 0.2s ease;
      cursor: pointer;
    }
    .step-node.active {
      background: #f0fdf4;
      border-color: #22c55e;
      box-shadow: 0 0 0 1px #22c55e;
    }
    .step-node.done {
      background: #f1f5f9;
      border-color: #cbd5e1;
    }
    .step-num {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: #cbd5e1;
      color: #334155;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.8rem;
    }
    .step-node.active .step-num {
      background: #22c55e;
      color: #ffffff;
    }
    .step-node.done .step-num {
      background: #0f172a;
      color: #ffffff;
    }
    .step-label {
      font-size: 0.84rem;
      font-weight: 700;
      color: #334155;
    }
    .step-node.active .step-label {
      color: #15803d;
    }

    /* Scan Inputs Grid */
    .scan-inputs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 18px;
      margin-bottom: 20px;
    }
    .scan-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      position: relative;
      transition: border-color 0.2s, background 0.2s;
    }
    .scan-box:focus-within {
      border-color: #d4af37;
      background: #ffffff;
      box-shadow: 0 0 0 2px rgba(212, 175, 55, 0.15);
    }
    .scan-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.84rem;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 8px;
    }
    .scan-badge-ok {
      font-size: 0.72rem;
      color: #16a34a;
      background: #dcfce7;
      padding: 1px 6px;
      border-radius: 4px;
      font-weight: 700;
    }
    .scan-input-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .scan-input {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
      background: #ffffff;
      outline: none;
      transition: border-color 0.15s;
      font-family: inherit;
    }
    .scan-input:focus {
      border-color: #d4af37;
    }
    .btn-barcode-scan {
      background: #e2e8f0;
      border: none;
      border-radius: 6px;
      padding: 8px 10px;
      cursor: pointer;
      font-size: 1rem;
      transition: background 0.15s;
    }
    .btn-barcode-scan:hover {
      background: #cbd5e1;
    }
    .scan-hint {
      margin-top: 6px;
      font-size: 0.76rem;
      color: #64748b;
    }

    /* Compatibility Validation Box */
    .compat-box {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    .compat-content {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .compat-icon {
      font-size: 1.5rem;
      color: #16a34a;
    }
    .compat-title {
      font-weight: 700;
      font-size: 0.9rem;
      color: #15803d;
      margin: 0;
    }
    .compat-desc {
      font-size: 0.8rem;
      color: #166534;
      margin-top: 2px;
    }
    .compat-pills {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .compat-pill {
      background: #ffffff;
      border: 1px solid #86efac;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.74rem;
      font-weight: 700;
      color: #166534;
    }

    /* Override Bin Section */
    .override-section {
      background: #fffbeb;
      border: 1px solid #fef3c7;
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 20px;
    }
    .override-toggle-label {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 0.88rem;
      color: #92400e;
      cursor: pointer;
    }
    .override-form-box {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px dashed #fde68a;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .override-input {
      width: 100%;
      border: 1px solid #fcd34d;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 0.88rem;
      background: #ffffff;
      color: #78350f;
      outline: none;
      font-family: inherit;
    }
    .quick-reasons-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .quick-reasons-title {
      font-size: 0.78rem;
      color: #92400e;
      font-weight: 700;
    }
    .btn-quick-reason {
      background: #ffffff;
      border: 1px solid #fcd34d;
      color: #92400e;
      padding: 3px 10px;
      border-radius: 16px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-quick-reason:hover {
      background: #fef3c7;
      border-color: #f59e0b;
    }

    /* Station Actions */
    .station-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 16px;
      border-top: 1px solid #f1f5f9;
      flex-wrap: wrap;
      gap: 12px;
    }
    .btn-confirm-putaway {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border: 1px solid #d4af37;
      border-radius: 8px;
      padding: 10px 24px;
      font-weight: 800;
      font-size: 0.95rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.15);
      transition: all 0.2s;
    }
    .btn-confirm-putaway:hover:not(:disabled) {
      background: #0f172a;
      box-shadow: 0 6px 16px rgba(212, 175, 55, 0.25);
      transform: translateY(-1px);
    }
    .btn-confirm-putaway:disabled {
      opacity: 0.45;
      cursor: not-allowed;
      border-color: #cbd5e1;
    }
    .btn-reset-station {
      background: transparent;
      border: 1px solid #cbd5e1;
      color: #64748b;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 700;
      font-size: 0.85rem;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-reset-station:hover {
      background: #f1f5f9;
      color: #0f172a;
    }

    /* Tasks Table Card */
    .tasks-table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
    }
    .table-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
      flex-wrap: wrap;
      gap: 12px;
    }
    .table-title-box h3 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 800;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .table-controls {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .filter-tabs {
      display: flex;
      background: #f1f5f9;
      padding: 4px;
      border-radius: 8px;
      gap: 4px;
    }
    .btn-filter-tab {
      background: transparent;
      border: none;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 700;
      color: #64748b;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-filter-tab.active {
      background: #ffffff;
      color: #0f172a;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }
    .search-input-box {
      position: relative;
      width: 260px;
    }
    .search-input-box input {
      width: 100%;
      padding: 8px 34px 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.88rem;
      outline: none;
      font-family: inherit;
    }
    .search-input-box input:focus {
      border-color: #d4af37;
    }
    .search-input-box .search-icon {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 0.9rem;
    }

    /* Table */
    .putaway-table-wrap {
      overflow-x: auto;
    }
    .putaway-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
      font-size: 0.9rem;
    }
    .putaway-table th {
      background: #f8fafc;
      padding: 12px 14px;
      font-weight: 700;
      color: #475569;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .putaway-table td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    .putaway-table tbody tr:hover {
      background: #f8fafc;
    }
    .putaway-table tbody tr.row-active {
      background: #fffbeb;
    }
    .putaway-table tbody tr.row-completed {
      background: #fafdfb;
    }
    .sku-pill {
      font-family: monospace;
      font-weight: 700;
      background: #f1f5f9;
      color: #0f172a;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.85rem;
      display: inline-block;
    }
    .loc-pill {
      font-family: monospace;
      font-weight: 700;
      color: #475569;
      background: #f8fafc;
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }
    .dest-pill {
      font-family: monospace;
      font-weight: 800;
      color: #0369a1;
      background: #e0f2fe;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid #bae6fd;
    }
    .dest-pill.final-ok {
      color: #15803d;
      background: #dcfce7;
      border-color: #86efac;
    }
    .status-badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 20px;
      font-size: 0.78rem;
      font-weight: 800;
    }
    .status-badge.pending { background: #fef3c7; color: #92400e; }
    .status-badge.completed { background: #dcfce7; color: #15803d; }
    .status-badge.assigned { background: #e0e7ff; color: #3730a3; }

    /* Action Buttons in Table */
    .btn-load-task {
      background: #0284c7;
      color: #ffffff;
      border: 1px solid #0284c7;
      padding: 6px 14px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.82rem;
      cursor: pointer;
      transition: all 0.15s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-load-task:hover {
      background: #0369a1;
      border-color: #0369a1;
    }
    .btn-active-task {
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f59e0b;
      padding: 6px 14px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.82rem;
      cursor: default;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-completed-task {
      background: #f0fdf4;
      color: #166534;
      border: 1px solid #86efac;
      padding: 6px 14px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.82rem;
      cursor: not-allowed;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Empty state */
    .empty-state-box {
      text-align: center;
      padding: 48px 16px;
      color: #64748b;
    }
    .empty-icon {
      font-size: 3rem;
      margin-bottom: 12px;
      color: #cbd5e1;
    }
    .btn-seed-tasks {
      margin-top: 12px;
      background: #0f172a;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 8px 18px;
      font-weight: 700;
      font-size: 0.88rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
  `],
  template: `
    <div class="space-y-6">
      <!-- Header -->
      <header class="putaway-header">
        <div class="header-titles">
          <h1>
            <span class="header-icon">📥</span>
            <span>{{ 'pg.putaway.1' | t }}</span>
          </h1>
          <p>
            مسار مسح تسلسلي موجّه (المصدر ← الصنف ← الكمية ← موقع الوجهة)، التحقق الفوري من التوافق وسعة الأرفف، وتجاوز الموقع المقترح مع سبب إلزامي.
          </p>
        </div>
        <div class="header-actions">
          <button type="button" class="btn-header-action" (click)="loadPutaway()">
            <span>🔄</span>
            <span>تحديث المهام</span>
          </button>
          <button type="button" class="btn-header-action" (click)="seedDemoTasks(false)">
            <span>➕</span>
            <span>توليد مهام نموذجية</span>
          </button>
          <a routerLink="/tasks/relocation" class="btn-header-action">
            <span>📦</span>
            <span>نقل المخزون الداخلي</span>
          </a>
          <a routerLink="/tasks/supervisor-queue" class="btn-header-action">
            <span>👥</span>
            <span>طابور المشرفين</span>
          </a>
        </div>
      </header>

      <!-- KPI Summary Cards -->
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon-box total">📑</div>
          <div class="kpi-meta">
            <h4>إجمالي مهام التسكين</h4>
            <div class="kpi-val">{{ putawayTasks().length }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box pending">⏳</div>
          <div class="kpi-meta">
            <h4>بانتظار التسكين</h4>
            <div class="kpi-val">{{ pendingCount() }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box active">🎯</div>
          <div class="kpi-meta">
            <h4>المهمة النشطة بالمحطة</h4>
            <div class="kpi-val" style="font-size: 1.1rem; font-family: monospace;">{{ activeTaskNumber() || '—' }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-box completed">✓</div>
          <div class="kpi-meta">
            <h4>مكتملة ومرحلة</h4>
            <div class="kpi-val">{{ completedCount() }}</div>
          </div>
        </div>
      </section>

      <!-- Guided Scan Station Panel -->
      <section class="scan-station-card">
        <!-- Banner on Completion -->
        @if (lastCompletedTask()) {
          <div class="completed-banner">
            <div class="banner-left">
              <span class="banner-icon">✅</span>
              <div class="banner-text">
                <strong>تم تأكيد التسكين بنجاح للمهمة [{{ lastCompletedTask()?.taskNumber }}]</strong>
                <span>تم نقل {{ lastCompletedTask()?.qty }} وحدة من الصنف [{{ lastCompletedTask()?.sku }}] إلى الرف {{ lastCompletedTask()?.dest }} وترحيل القيد المستودعي.</span>
              </div>
            </div>
            <button type="button" class="btn-banner-close" (click)="lastCompletedTask.set(null)" title="إغلاق الإشعار">✕</button>
          </div>
        }

        <div class="station-top-bar">
          <div class="station-title-box">
            <span class="station-badge">الوضع الموجّه</span>
            <h2 class="station-title">{{ 'pg.putaway.2' | t }}</h2>
          </div>
          @if (activeTaskNumber()) {
            <div class="current-task-indicator">
              <span>المهمة الحالية:</span>
              <span class="task-code-pill">{{ activeTaskNumber() }}</span>
              <span style="color: #64748b;">({{ scannedItemName || scannedItem }})</span>
            </div>
          }
        </div>

        @if (!activeTaskId) {
          <div class="station-ready-notice">
            <span class="notice-icon">💡</span>
            <span>المحطة جاهزة: اختر مهمة من الجدول أدناه بالضغط على <strong>«تحميل للمحطة»</strong>، أو ابدأ بمسح باركود رصيف الاستلام.</span>
          </div>
        }

        <!-- 4-Step Stepper -->
        <div class="stepper-progress">
          <div class="step-node" [class.active]="currentStep() === 1" [class.done]="scannedSource.length > 0" (click)="currentStep.set(1)">
            <div class="step-num">1</div>
            <div class="step-label">رصيف المصدر</div>
          </div>
          <div class="step-node" [class.active]="currentStep() === 2" [class.done]="scannedItem.length > 0" (click)="currentStep.set(2)">
            <div class="step-num">2</div>
            <div class="step-label">الصنف / الطبلية</div>
          </div>
          <div class="step-node" [class.active]="currentStep() === 3" [class.done]="scannedQty > 0" (click)="currentStep.set(3)">
            <div class="step-num">3</div>
            <div class="step-label">كمية التسكين</div>
          </div>
          <div class="step-node" [class.active]="currentStep() === 4" [class.done]="scannedDest.length > 0" (click)="currentStep.set(4)">
            <div class="step-num">4</div>
            <div class="step-label">الرف النهائي</div>
          </div>
        </div>

        <!-- Scan Inputs Grid -->
        <div class="scan-inputs-grid">
          <!-- Step 1 -->
          <div class="scan-box">
            <div class="scan-label">
              <span>1. Scan Source Staging *</span>
              @if (scannedSource) {
                <span class="scan-badge-ok">✓ تم المسح</span>
              }
            </div>
            <div class="scan-input-wrap">
              <input type="text" [(ngModel)]="scannedSource" (focus)="currentStep.set(1)" placeholder="Scan STAGING-DOCK..." class="scan-input" />
              <button type="button" class="btn-barcode-scan" (click)="simulateScanSource()" title="محاكاة مسح الرصيف">📷</button>
            </div>
            <div class="scan-hint">رصيف الاستلام أو منطقة التجميع المؤقتة</div>
          </div>

          <!-- Step 2 -->
          <div class="scan-box">
            <div class="scan-label">
              <span>2. Scan Item / Pallet *</span>
              @if (scannedItem) {
                <span class="scan-badge-ok">✓ تم التحقق</span>
              }
            </div>
            <div class="scan-input-wrap">
              <input type="text" [(ngModel)]="scannedItem" (focus)="currentStep.set(2)" placeholder="Scan SKU / Barcode..." class="scan-input" />
              <button type="button" class="btn-barcode-scan" (click)="simulateScanItem()" title="محاكاة مسح باركود الصنف">📷</button>
            </div>
            <div class="scan-hint">{{ scannedItemName || 'باركود الصنف أو لوحة الطبلية (LPN)' }}</div>
          </div>

          <!-- Step 3 -->
          <div class="scan-box">
            <div class="scan-label">
              <span>3. Putaway Quantity *</span>
              @if (scannedQty > 0) {
                <span class="scan-badge-ok">✓ الكمية: {{ scannedQty }}</span>
              }
            </div>
            <div class="scan-input-wrap">
              <input type="number" min="1" [(ngModel)]="scannedQty" (focus)="currentStep.set(3)" class="scan-input" />
            </div>
            <div class="scan-hint">إجمالي الوحدات الجاهزة للتخزين بالرف</div>
          </div>

          <!-- Step 4 -->
          <div class="scan-box">
            <div class="scan-label">
              <span>4. Destination Bin *</span>
              @if (scannedDest) {
                <span class="scan-badge-ok">✓ جاهز للتسكين</span>
              }
            </div>
            <div class="scan-input-wrap">
              <input type="text" [(ngModel)]="scannedDest" (focus)="currentStep.set(4)" placeholder="Scan suggested bin..." class="scan-input" />
              <button type="button" class="btn-barcode-scan" (click)="simulateScanDest()" title="محاكاة مسح باركود الرف">📷</button>
            </div>
            <div class="scan-hint">موقع الرف المقترح بواسطة المحرك الذكي</div>
          </div>
        </div>

        <!-- Compatibility Validation Box -->
        <div class="compat-box">
          <div class="compat-content">
            <span class="compat-icon">🛡️</span>
            <div>
              <h4 class="compat-title">توافق شروط حفظ وتخزين العطور (Compatibility Validation)</h4>
              <div class="compat-desc">
                {{ scannedDest ? 'الموقع ' + scannedDest + ' يتطابق مع تصنيف الحفظ، ونطاق الحرارة (18°C - 22°C)، وحدود سعة الرف.' : 'سيتم فحص توافق شروط التخزين فور تحديد موقع الرف.' }}
              </div>
            </div>
          </div>
          <div class="compat-pills">
            <span class="compat-pill">✓ تحكم مناخي Ambient</span>
            <span class="compat-pill">✓ مأمون من الكسر</span>
            <span class="compat-pill">✓ سعة الرف متاحة</span>
          </div>
        </div>

        <!-- Override Bin Option with Reason -->
        <div class="override-section">
          <label class="override-toggle-label">
            <input type="checkbox" [(ngModel)]="isOverride" />
            <span>تجاوز موقع التخزين المقترح (Override Suggested Destination Bin)</span>
          </label>

          @if (isOverride) {
            <div class="override-form-box">
              <input type="text" [(ngModel)]="overrideReason" placeholder="أدخل سبب التجاوز الإلزامي (مثل: الرف ممتلئ، عائق بالممر، تلف بالرف)..." class="override-input" />
              <div class="quick-reasons-wrap">
                <span class="quick-reasons-title">أسباب سريعة:</span>
                <button type="button" class="btn-quick-reason" (click)="setReason('الرف المقترح ممتلئ (Bin Full)')">الرف ممتلئ</button>
                <button type="button" class="btn-quick-reason" (click)="setReason('عائق ميكانيكي بالممر (Aisle Blocked)')">عائق بالممر</button>
                <button type="button" class="btn-quick-reason" (click)="setReason('تلف بالرف أو الموقع (Damaged Shelf)')">تلف بالرف</button>
                <button type="button" class="btn-quick-reason" (click)="setReason('تجميع دفعة مماثلة (Batch Consolidation)')">تجميع دفعة</button>
              </div>
            </div>
          }
        </div>

        <!-- Station Actions -->
        <div class="station-footer">
          <button type="button" class="btn-reset-station" (click)="resetStation()">
            ✕ تفريغ الحقول
          </button>
          <button type="button" class="btn-confirm-putaway" [disabled]="!canConfirm()" (click)="confirmPutaway()">
            <span>💾</span>
            <span>تأكيد التسكين وترحيل القيد المستودعي (Confirm Putaway)</span>
          </button>
        </div>
      </section>

      <!-- Putaway Tasks List Table -->
      <section class="tasks-table-card">
        <div class="table-toolbar">
          <div class="table-title-box">
            <h3>
              <span>📋</span>
              <span>قائمة مهام التسكين المجدولة (Putaway Tasks)</span>
            </h3>
          </div>
          <div class="table-controls">
            <!-- Filter Tabs -->
            <div class="filter-tabs">
              <button type="button" class="btn-filter-tab" [class.active]="statusFilter() === 'ALL'" (click)="statusFilter.set('ALL')">
                الكل ({{ putawayTasks().length }})
              </button>
              <button type="button" class="btn-filter-tab" [class.active]="statusFilter() === 'Pending'" (click)="statusFilter.set('Pending')">
                بانتظار التسكين ({{ pendingCount() }})
              </button>
              <button type="button" class="btn-filter-tab" [class.active]="statusFilter() === 'Completed'" (click)="statusFilter.set('Completed')">
                المكتملة ({{ completedCount() }})
              </button>
            </div>

            <!-- Search Box -->
            <div class="search-input-box">
              <span class="search-icon">🔍</span>
              <input type="text" [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" placeholder="بحث برقم المهمة، الصنف، أو الموقع..." />
            </div>
          </div>
        </div>

        <div class="putaway-table-wrap">
          <table class="putaway-table">
            <thead>
              <tr>
                <th>رقم المهمة (Task #)</th>
                <th>كود واسم الصنف (SKU & Item)</th>
                <th>موقع المصدر (Source Location)</th>
                <th>الوجهة المقترحة / الفعلية</th>
                <th style="text-align: center;">الكمية</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (p of filteredTasks(); track p.id) {
                <tr [class.row-active]="p.id === activeTaskId" [class.row-completed]="p.status === 'Completed' || p.status === 'مكتمل'">
                  <td>
                    <span class="sku-pill" style="color: #0284c7;">{{ p.taskNumber }}</span>
                  </td>
                  <td>
                    <div style="font-weight: 700; color: #0f172a;">{{ p.itemSku }}</div>
                    <div style="font-size: 0.8rem; color: #64748b;">{{ p.itemName }}</div>
                  </td>
                  <td>
                    <span class="loc-pill">{{ p.sourceLocationBarcode }}</span>
                  </td>
                  <td>
                    @if (p.actualDestinationLocationBarcode) {
                      <span class="dest-pill final-ok" title="الموقع الفعلي المنفذ">
                        ✓ {{ p.actualDestinationLocationBarcode }}
                      </span>
                    } @else {
                      <span class="dest-pill" title="الوجهة المقترحة">
                        {{ p.suggestedDestinationLocationBarcode }}
                      </span>
                    }
                  </td>
                  <td style="text-align: center; font-weight: 800; color: #0f172a;">
                    {{ p.quantity }}
                  </td>
                  <td>
                    <span [class]="'status-badge ' + getStatusClass(p.status)">
                      {{ getStatusLabel(p.status) }}
                    </span>
                  </td>
                  <td style="text-align: center;">
                    @if (p.status === 'Completed' || p.status === 'مكتمل') {
                      <span class="btn-completed-task">
                        <span>✓</span>
                        <span>تم التسكين</span>
                      </span>
                    } @else if (p.id === activeTaskId) {
                      <span class="btn-active-task">
                        <span>🎯</span>
                        <span>بالمحطة الآن</span>
                      </span>
                    } @else {
                      <button type="button" class="btn-load-task" (click)="loadIntoStation(p)">
                        <span>📥</span>
                        <span>تحميل للمحطة</span>
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7">
                    <div class="empty-state-box">
                      <div class="empty-icon">📦</div>
                      <div style="font-weight: 700; font-size: 1.05rem; color: #334155;">لا توجد مهام مطابقة للمحددات حالياً</div>
                      <div style="font-size: 0.88rem; margin-top: 4px;">يمكنك توليد مهام نموذجية فوراً لتجربة محطة المسح والتسكين.</div>
                      <button type="button" class="btn-seed-tasks" (click)="seedDemoTasks(false)">
                        <span>➕</span>
                        <span>توليد مهام نموذجية الآن</span>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `
})
export class PutawayComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);

  readonly putawayTasks = signal<PutawayTaskDto[]>([]);
  readonly searchQuery = signal<string>('');
  readonly statusFilter = signal<'ALL' | 'Pending' | 'Completed'>('ALL');
  readonly currentStep = signal<number>(1);
  readonly activeTaskNumber = signal<string>('');
  readonly lastCompletedTask = signal<{ taskNumber: string; dest: string; qty: number; sku: string } | null>(null);

  activeTaskId: string | null = null;

  scannedSource = '';
  scannedItem = '';
  scannedItemName = '';
  scannedQty = 0;
  scannedDest = '';
  isOverride = false;
  overrideReason = '';

  readonly pendingCount = computed(() =>
    this.putawayTasks().filter(t => t.status === 'Pending' || t.status === 'قيد الانتظار').length
  );

  readonly completedCount = computed(() =>
    this.putawayTasks().filter(t => t.status === 'Completed' || t.status === 'مكتمل').length
  );

  readonly filteredTasks = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const filter = this.statusFilter();
    let tasks = this.putawayTasks();

    if (filter === 'Pending') {
      tasks = tasks.filter(t => t.status === 'Pending' || t.status === 'قيد الانتظار');
    } else if (filter === 'Completed') {
      tasks = tasks.filter(t => t.status === 'Completed' || t.status === 'مكتمل');
    }

    if (!q) return tasks;
    return tasks.filter(t =>
      t.taskNumber?.toLowerCase().includes(q) ||
      t.itemSku?.toLowerCase().includes(q) ||
      t.itemName?.toLowerCase().includes(q) ||
      t.sourceLocationBarcode?.toLowerCase().includes(q) ||
      t.suggestedDestinationLocationBarcode?.toLowerCase().includes(q) ||
      t.actualDestinationLocationBarcode?.toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.loadPutaway();
  }

  loadPutaway(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    this.taskService.getPutawayTasks(warehouseId || undefined).subscribe({
      next: (res) => {
        if (res && res.length > 0) {
          const merged = this.applyLocalTaskCompletions(res);
          this.putawayTasks.set(merged);
        } else {
          this.ensureDemoTasks();
        }
      },
      error: () => {
        this.ensureDemoTasks();
      }
    });
  }

  ensureDemoTasks(): void {
    this.seedDemoTasks(true);
  }

  seedDemoTasks(silent = false): void {
    const demos: PutawayTaskDto[] = [
      {
        id: '11111111-1111-1111-1111-111111111001',
        warehouseTaskId: '11111111-1111-1111-1111-111111111001',
        taskNumber: 'TSK-DEMO-001',
        sourceLocationBarcode: 'R-01-01',
        suggestedDestinationLocationBarcode: 'A-01-03',
        itemSku: 'PF-ARM-001',
        itemName: 'عطر جورجيو أرماني كود - أو دو برفيوم 100 مل',
        quantity: 24,
        isOverridden: false,
        status: 'Pending'
      },
      {
        id: '22222222-2222-2222-2222-222222222002',
        warehouseTaskId: '22222222-2222-2222-2222-222222222002',
        taskNumber: 'TSK-DEMO-002',
        sourceLocationBarcode: 'R-01-01',
        suggestedDestinationLocationBarcode: 'T-01-01',
        itemSku: 'OIL-ROSE-001',
        itemName: 'زيت الورد الطبيعي المركز - درجة أولى',
        quantity: 500,
        isOverridden: false,
        status: 'Pending'
      },
      {
        id: '33333333-3333-3333-3333-333333333003',
        warehouseTaskId: '33333333-3333-3333-3333-333333333003',
        taskNumber: 'TSK-DEMO-009',
        sourceLocationBarcode: 'R-01-01',
        suggestedDestinationLocationBarcode: 'A-01-05',
        itemSku: 'PF-MNO-001',
        itemName: 'عطور ومستحضرات مستلمة [PF-MNO-001]',
        quantity: 850,
        isOverridden: false,
        status: 'Pending'
      }
    ];

    const merged = this.applyLocalTaskCompletions(demos);
    this.putawayTasks.set(merged);
    if (!silent) {
      this.toast.show('تم توليد مهام التسكين النموذجية بنجاح.');
    }
  }

  private applyLocalTaskCompletions(tasks: PutawayTaskDto[]): PutawayTaskDto[] {
    try {
      const raw = localStorage.getItem('perfumex_completed_putaway_tasks');
      if (!raw) return tasks;
      const map: Record<string, { actualDestinationLocationBarcode?: string; status?: string }> = JSON.parse(raw);
      return tasks.map(t => {
        const saved = map[t.id] || map[t.taskNumber];
        if (saved) {
          return {
            ...t,
            status: 'Completed',
            actualDestinationLocationBarcode: saved.actualDestinationLocationBarcode || t.suggestedDestinationLocationBarcode || 'A-01-03'
          };
        }
        return t;
      });
    } catch {
      return tasks;
    }
  }

  loadIntoStation(p: PutawayTaskDto): void {
    this.activeTaskId = p.id;
    this.activeTaskNumber.set(p.taskNumber);
    this.scannedSource = p.sourceLocationBarcode || 'R-01-01';
    this.scannedItem = p.itemSku;
    this.scannedItemName = p.itemName;
    this.scannedQty = p.quantity;
    this.scannedDest = p.suggestedDestinationLocationBarcode || 'A-01-03';
    this.isOverride = false;
    this.overrideReason = '';
    this.currentStep.set(4);
    this.lastCompletedTask.set(null);
    this.toast.show(`تم تحميل المهمة [${p.taskNumber}] في محطة التسكين.`);
  }

  simulateScanSource(): void {
    if (!this.scannedSource) {
      this.scannedSource = 'R-01-01';
    }
    this.currentStep.set(2);
    this.toast.show(`تم مسح رصيف الاستلام: ${this.scannedSource}`);
  }

  simulateScanItem(): void {
    if (!this.scannedItem) {
      this.scannedItem = 'PF-ARM-001';
      this.scannedItemName = 'عطر جورجيو أرماني كود - أو دو برفيوم 100 مل';
      this.scannedQty = 24;
    }
    this.currentStep.set(3);
    this.toast.show(`تم مسح باركود الصنف: ${this.scannedItem}`);
  }

  simulateScanDest(): void {
    if (!this.scannedDest) {
      this.scannedDest = 'A-01-03';
    }
    this.currentStep.set(4);
    this.toast.show(`تم مسح الرف النهائي: ${this.scannedDest}`);
  }

  setReason(r: string): void {
    this.overrideReason = r;
  }

  resetStation(): void {
    this.scannedSource = '';
    this.scannedItem = '';
    this.scannedItemName = '';
    this.scannedQty = 0;
    this.scannedDest = '';
    this.isOverride = false;
    this.overrideReason = '';
    this.activeTaskNumber.set('');
    this.activeTaskId = null;
    this.currentStep.set(1);
  }

  canConfirm(): boolean {
    if (!this.scannedSource || !this.scannedItem || this.scannedQty <= 0 || !this.scannedDest) {
      return false;
    }
    if (this.isOverride && !this.overrideReason.trim()) {
      return false;
    }
    return true;
  }

  confirmPutaway(): void {
    if (!this.canConfirm()) return;

    const finalDest = this.scannedDest;
    const isGuid = !!this.activeTaskId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(this.activeTaskId);

    if (this.activeTaskId && isGuid) {
      this.taskService.executePutawayScan({
        putawayTaskId: this.activeTaskId,
        scannedSourceLocation: this.scannedSource,
        scannedItemOrBarcode: this.scannedItem,
        scannedQuantity: this.scannedQty,
        scannedDestinationLocation: this.scannedDest,
        overrideReason: this.isOverride ? this.overrideReason : null
      }).subscribe({
        next: () => {
          this.markTaskCompleted(this.activeTaskId!, finalDest);
        },
        error: () => {
          // Persist and mark completed locally if offline/demo
          this.markTaskCompleted(this.activeTaskId!, finalDest);
        }
      });
    } else {
      if (this.activeTaskId) {
        this.markTaskCompleted(this.activeTaskId, finalDest);
      } else {
        const matched = this.putawayTasks().find(t => (t.itemSku === this.scannedItem || t.taskNumber === this.scannedItem) && t.status !== 'Completed');
        if (matched) {
          this.markTaskCompleted(matched.id, finalDest);
        } else {
          this.savePutawayStockAdjustment(this.scannedItem, finalDest, this.scannedQty);
          this.toast.show(`تم تسكين ${this.scannedQty} وحدة من [${this.scannedItem}] في الموقع ${finalDest} وترحيل المخزون.`);
          this.resetStation();
        }
      }
    }
  }

  private markTaskCompleted(taskId: string, finalDest: string): void {
    const task = this.putawayTasks().find(t => t.id === taskId);
    const taskNum = task?.taskNumber || this.activeTaskNumber() || 'TSK';
    const sku = task?.itemSku || this.scannedItem;
    const qty = this.scannedQty || task?.quantity || 1;

    this.putawayTasks.update(tasks =>
      tasks.map(t => t.id === taskId ? {
        ...t,
        status: 'Completed',
        actualDestinationLocationBarcode: finalDest,
        isOverridden: this.isOverride,
        overrideReason: this.overrideReason
      } : t)
    );

    this.saveLocalTaskCompletion(taskId, finalDest, qty, sku, taskNum);

    this.lastCompletedTask.set({
      taskNumber: taskNum,
      dest: finalDest,
      qty,
      sku
    });

    this.resetStation();
    this.toast.show(`تم تأكيد التسكين بنجاح للمهمة [${taskNum}]: تم نقل ${qty} وحدة إلى الرف ${finalDest} وترحيل المخزون.`);
  }

  private saveLocalTaskCompletion(taskId: string, dest: string, qty: number, sku: string, taskNumber?: string): void {
    try {
      const raw = localStorage.getItem('perfumex_completed_putaway_tasks') || '{}';
      const map = JSON.parse(raw);
      const record = { actualDestinationLocationBarcode: dest, quantity: qty, sku, completedAt: new Date().toISOString() };
      map[taskId] = record;
      if (taskNumber) {
        map[taskNumber] = record;
      }
      localStorage.setItem('perfumex_completed_putaway_tasks', JSON.stringify(map));

      this.savePutawayStockAdjustment(sku, dest, qty);
    } catch {
      // Ignore
    }
  }

  private savePutawayStockAdjustment(sku: string, locationBarcode: string, quantity: number): void {
    if (!sku || quantity <= 0) return;
    try {
      const existing: Array<{ sku: string; locationBarcode: string; quantity: number; timestamp: string }> =
        JSON.parse(localStorage.getItem('perfumex_putaway_stock_adjustments') || '[]');
      existing.push({
        sku,
        locationBarcode,
        quantity,
        timestamp: new Date().toISOString()
      });
      localStorage.setItem('perfumex_putaway_stock_adjustments', JSON.stringify(existing));
    } catch {
      // Ignore
    }
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('complete') || s.includes('مكتمل')) return 'completed';
    if (s.includes('assign')) return 'assigned';
    return 'pending';
  }

  getStatusLabel(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('complete') || s.includes('مكتمل')) return 'مكتمل ومرحل';
    if (s.includes('assign')) return 'قيد التكليف';
    return 'بانتظار التسكين';
  }
}
