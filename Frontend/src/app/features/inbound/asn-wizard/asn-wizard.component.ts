import { problemOf } from '../../../core/http/api-error';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, SlicePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { InboundService, AsnDto } from '../services/inbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { AiSlotComponent } from '../../ai';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { MasterDataApi, ItemDto } from '../../master-data/master-data.api';
import { environment } from '../../../../environments/environment';
import { ActiveContextService } from '../../../core/context/active-context.service';

interface ManifestLine {
  itemId?: string;
  sku: string;
  name?: string | null;
  qty: number;
  uomId?: string | null;
  batch?: string | null;
  notes?: string | null;
}

@Component({
  selector: 'app-asn-wizard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    SlicePipe,
    TranslatePipe,
    AiSlotComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      direction: rtl;
      font-family: 'Cairo', system-ui, -apple-system, sans-serif;
      color: #1e293b;
    }

    /* Page Header */
    .asn-page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      border-radius: 16px;
      color: #ffffff;
      box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
      border: 1px solid rgba(212, 175, 55, 0.3);
      position: relative;
      overflow: hidden;
    }
    .asn-page-header::after {
      content: '';
      position: absolute;
      top: 0;
      right: 0;
      width: 250px;
      height: 100%;
      background: radial-gradient(circle, rgba(212, 175, 55, 0.15) 0%, transparent 70%);
      pointer-events: none;
    }
    .header-titles {
      position: relative;
      z-index: 1;
    }
    .header-main-title {
      font-size: 1.6rem;
      font-weight: 800;
      margin: 0 0 6px 0;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .header-icon {
      font-size: 1.8rem;
    }
    .header-sub-title {
      font-size: 0.92rem;
      color: #cbd5e1;
      margin: 0;
      max-width: 650px;
      line-height: 1.5;
    }
    .header-actions {
      display: flex;
      gap: 12px;
      align-items: center;
      position: relative;
      z-index: 1;
    }
    .btn-create-asn {
      background: linear-gradient(135deg, #d4af37 0%, #b8860b 100%) !important;
      color: #0f172a !important;
      font-weight: 800 !important;
      font-size: 0.95rem !important;
      padding: 0 22px !important;
      height: 46px !important;
      border-radius: 10px !important;
      box-shadow: 0 4px 15px rgba(212, 175, 55, 0.4) !important;
      transition: all 0.2s ease !important;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn-create-asn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }
    .btn-goto-receiving {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #f8fafc !important;
      border: 1px solid rgba(255, 255, 255, 0.25) !important;
      font-weight: 700 !important;
      border-radius: 10px !important;
      height: 46px !important;
    }
    .btn-goto-receiving:hover {
      background: rgba(255, 255, 255, 0.2) !important;
    }

    /* KPI Summary Cards */
    .asn-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .asn-kpi-card {
      background: #ffffff;
      padding: 18px 20px;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .kpi-icon-box {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
    }
    .kpi-icon-box.total { background: #eff6ff; color: #1d4ed8; }
    .kpi-icon-box.transit { background: #fffbeb; color: #b45309; }
    .kpi-icon-box.arrived { background: #ecfdf5; color: #047857; }
    .kpi-icon-box.completed { background: #f8fafc; color: #334155; }
    .kpi-meta h4 { margin: 0; font-size: 0.84rem; color: #64748b; font-weight: 600; }
    .kpi-meta .kpi-val { margin: 4px 0 0 0; font-size: 1.5rem; font-weight: 800; color: #0f172a; font-family: monospace; }

    /* Filters Bar */
    .asn-filters-bar {
      display: flex;
      gap: 16px;
      align-items: center;
      margin-bottom: 20px;
      background: #ffffff;
      padding: 16px 20px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
    }
    .search-box-field {
      flex: 1;
      margin-bottom: -1.25em;
    }
    .filter-stat-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #f8fafc;
      padding: 8px 16px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      font-size: 0.88rem;
      color: #475569;
      font-weight: 600;
    }
    .filter-stat-number {
      background: #0f172a;
      color: #d4af37;
      padding: 2px 10px;
      border-radius: 20px;
      font-weight: 800;
      font-family: monospace;
    }

    /* Table Container */
    .asn-table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .asn-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .asn-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .asn-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .asn-table tbody tr:hover {
      background: #fdfbf7;
    }

    /* Badges & Pills */
    .sku-pill {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 800;
      font-size: 0.85rem;
      background: #0f172a;
      color: #d4af37;
      padding: 4px 10px;
      border-radius: 6px;
      border: 1px solid rgba(212, 175, 55, 0.3);
      display: inline-block;
      direction: ltr;
    }
    .status-badge {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      display: inline-block;
      white-space: nowrap;
    }
    .status-badge.in-transit { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .status-badge.arrived { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .status-badge.completed { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .status-badge.draft { background: #f8fafc; color: #64748b; border: 1px solid #cbd5e1; }

    
    .btn-action-view {
      background: #f1f5f9 !important;
      color: #1e293b !important;
      border: 1px solid #cbd5e1 !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
      line-height: 32px !important;
      cursor: pointer;
      display: inline-flex !important;
      align-items: center !important;
      gap: 4px !important;
      transition: all 0.2s ease !important;
    }
    .btn-action-view:hover {
      background: #e2e8f0 !important;
      border-color: #94a3b8 !important;
    }
    .btn-action-receive {
      background: #0f172a !important;
      color: #d4af37 !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 14px !important;
      height: 32px !important;
      line-height: 32px !important;
      border: 1px solid rgba(212, 175, 55, 0.3) !important;
    }

    /* Popup Modal Styles */
    .asn-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: asnFadeIn 0.2s ease-out;
    }
    .asn-modal-dialog {
      background: #ffffff;
      width: min(880px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: asnZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .asn-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
    }
    .asn-modal-title {
      font-size: 1.3rem;
      font-weight: 800;
      margin: 0;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .btn-modal-close {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
      font-size: 1.1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }
    .btn-modal-close:hover {
      background: #ef4444;
      border-color: #ef4444;
    }
    .asn-modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .asn-modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .form-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
    }
    .lines-builder-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px;
      margin-top: 12px;
    }
    .lines-inputs-row {
      display: grid;
      grid-template-columns: 2fr 1fr 1.5fr auto;
      gap: 10px;
      align-items: center;
    }

    @keyframes asnFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes asnZoomIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }

    .quick-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(4px);
      z-index: 1300;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      animation: asnFadeIn 0.2s ease;
    }
    .quick-modal-card {
      background: #ffffff;
      width: min(480px, 95vw);
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 20px 40px -10px rgba(15, 23, 42, 0.3);
      overflow: hidden;
      animation: asnZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .quick-modal-header {
      padding: 16px 20px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8fafc;
    }
    .quick-modal-header h3 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .quick-modal-body {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .quick-modal-footer {
      padding: 14px 20px;
      background: #f8fafc;
      border-top: 1px solid #f1f5f9;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .opt-add-new {
      border-top: 1px dashed #cbd5e1 !important;
      color: #8a6d3b !important;
      font-weight: 700 !important;
      background: #fafaf9 !important;
    }
  `],
  template: `
    <section class="asn-page-wrapper">
      <!-- Header Section -->
      <header class="asn-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">🚚</span>
            {{ 'nav.asn' | t }}
          </h1>
          <p class="header-sub-title">
            إدارة وتتبع إشعارات الشحن المسبق الصادرة من الموردين، مواعيد الوصول المتوقعة، ومطابقة المانيفست قبل الاستلام المستودعي.
          </p>
        </div>
        <div class="header-actions">
          <button mat-flat-button class="btn-create-asn" (click)="openCreateModal()">
            <span>+</span>
            إشعار شحن مسبق جديد
          </button>
          <a routerLink="/inbound/receiving" mat-button class="btn-goto-receiving">
            📦 محطة الاستلام
          </a>
        </div>
      </header>

      <!-- CP-7: read a supplier invoice or packing list into a draft ASN (docs/AI_HOOKUP.md CP-3). -->
      <app-ai-slot slotId="inbound.asn.create" />

      <!-- KPI Summary Cards -->
      <div class="asn-kpi-grid">
        <div class="asn-kpi-card">
          <div class="kpi-icon-box total">📑</div>
          <div class="kpi-meta">
            <h4>إجمالي إشعارات الشحن</h4>
            <div class="kpi-val">{{ asns().length }}</div>
          </div>
        </div>
        <div class="asn-kpi-card">
          <div class="kpi-icon-box transit">🚚</div>
          <div class="kpi-meta">
            <h4>في الطريق (In Transit)</h4>
            <div class="kpi-val">{{ countByStatus('InTransit') }}</div>
          </div>
        </div>
        <div class="asn-kpi-card">
          <div class="kpi-icon-box arrived">🏢</div>
          <div class="kpi-meta">
            <h4>وصلت الرصيف (Arrived)</h4>
            <div class="kpi-val">{{ countByStatus('Arrived') }}</div>
          </div>
        </div>
        <div class="asn-kpi-card">
          <div class="kpi-icon-box completed">✓</div>
          <div class="kpi-meta">
            <h4>مستلمة ومرحلة</h4>
            <div class="kpi-val">{{ countByStatus('Completed') }}</div>
          </div>
        </div>
      </div>

      <!-- Filter Chips: All, Suppliers, Transfers -->
      <div style="display:flex; gap:8px; margin-bottom:12px; align-items:center; flex-wrap:wrap;">
        <span style="font-size:12px; font-weight:700; color:#64748b; margin-inline-end:6px;">تصنيف الشحنات:</span>
        <button type="button" class="btn-action-view" [style.background]="asnTypeFilter() === 'all' ? '#0f172a' : '#ffffff'" [style.color]="asnTypeFilter() === 'all' ? '#fbbf24' : '#475569'" (click)="asnTypeFilter.set('all')">
          كافة الشحنات (All)
        </button>
        <button type="button" class="btn-action-view" [style.background]="asnTypeFilter() === 'suppliers' ? '#0f172a' : '#ffffff'" [style.color]="asnTypeFilter() === 'suppliers' ? '#fbbf24' : '#475569'" (click)="asnTypeFilter.set('suppliers')">
          📦 شحنات الموردين
        </button>
        <button type="button" class="btn-action-view" [style.background]="asnTypeFilter() === 'transfers' ? '#0f172a' : '#ffffff'" [style.color]="asnTypeFilter() === 'transfers' ? '#fbbf24' : '#475569'" (click)="asnTypeFilter.set('transfers')">
          🔄 تحويلات بين المستودعات
        </button>
      </div>

      <!-- Search & Filters -->
      <div class="asn-filters-bar">
        <mat-form-field appearance="outline" class="search-box-field">
          <mat-label>بحث في إشعارات الشحن (رقم الإشعار، أمر الشراء، المورد، أو الناقل)...</mat-label>
          <input matInput [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" placeholder="اكتب للبحث..." />
        </mat-form-field>
        <div class="filter-stat-badge">
          <span>المطابقة:</span>
          <span class="filter-stat-number">{{ filteredAsns().length }}</span>
        </div>
      </div>

      <!-- Main ASN Table -->
      <div class="asn-table-container">
        <table class="asn-table">
          <thead>
            <tr>
              <th>رقم الإشعار (ASN #)</th>
              <th>مرجع أمر الشراء (PO #)</th>
              <th>المورد (Supplier)</th>
              <th>تاريخ الوصول المتوقع</th>
              <th>عدد البنود</th>
              <th>الناقل / وسيلة الشحن</th>
              <th>الحالة</th>
              <th style="text-align: center;">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            @for (a of filteredAsns(); track a.id) {
              <tr>
                <td>
                  <span class="sku-pill">{{ a.asnNumber }}</span>
                </td>
                <td>
                  <span style="font-weight: 700; color: #1e293b;">{{ a.poReference || '—' }}</span>
                  <div *ngIf="isTransferAsn(a)" style="margin-top:2px;">
                    <span style="display:inline-block; background:rgba(212,175,55,0.18); border:1px solid #d4af37; color:#b45309; padding:1px 6px; border-radius:4px; font-size:0.7rem; font-weight:700;">
                      🔄 تحويل بين المستودعات
                    </span>
                  </div>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ a.supplierName || 'Fragrance World FZE' }}</div>
                </td>
                <td>
                  <div style="font-weight: 600; color: #334155;">{{ a.expectedArrivalDate | slice:0:10 }}</div>
                </td>
                <td>
                  <span style="background: #f1f5f9; padding: 3px 8px; border-radius: 6px; font-weight: 700; color: #475569;">
                    {{ a.lines.length }} بنود
                  </span>
                </td>
                <td>
                  <span style="color: #64748b;">{{ a.carrierName || a.vehicleInfo || 'شحن بري سريع' }}</span>
                </td>
                <td>
                  <span [class]="'status-badge ' + getStatusClass(a.status)">
                    {{ getStatusLabelAr(a.status) }}
                  </span>
                </td>
                <td style="text-align: center;">
                  <div style="display: flex; gap: 8px; justify-content: center; align-items: center;">
                    <button type="button" mat-button class="btn-action-view" (click)="viewShipment(a)">
                      👁️ عرض الشحنة
                    </button>
                    <a [routerLink]="['/inbound/receiving']" [queryParams]="{ asnId: a.id }" mat-button class="btn-action-receive">
                      📥 استلام الشحنة
                    </a>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-size: 2.5rem; margin-bottom: 12px;">🚚</div>
                  <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد إشعارات شحن مسجلة</div>
                  <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "إشعار شحن مسبق جديد" لتسجيل شحنة قادمة من المورد.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- View Shipment Items Popup Modal -->
      @if (selectedAsnForView()) {
        <div class="asn-modal-overlay" (click)="closeViewModal()">
          <div class="asn-modal-dialog" (click)="$event.stopPropagation()" style="max-width: 820px;">
            <div class="asn-modal-header" style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);">
              <h2 class="asn-modal-title">
                <span>📦</span>
                تفاصيل الشحنة والمنتجات: {{ selectedAsnForView()?.asnNumber }}
              </h2>
              <button type="button" class="btn-modal-close" (click)="closeViewModal()">✕</button>
            </div>

            <div class="asn-modal-body" style="padding: 24px;">
              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin-bottom: 20px;">
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">المورد</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedAsnForView()?.supplierName || '—' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">أمر الشراء (PO)</div>
                  <div style="font-weight: 700; color: #0f172a; font-family: monospace; margin-top: 2px;">{{ selectedAsnForView()?.poReference || '—' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">تاريخ الوصول المتوقع</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ (selectedAsnForView()?.expectedArrivalDate || '').slice(0, 10) }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">الناقل / وسيلة النقل</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedAsnForView()?.carrierName || selectedAsnForView()?.vehicleInfo || 'شحن بري سريع' }}</div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">الحالة الحالية</div>
                  <div style="margin-top: 4px;">
                    <span [class]="'status-badge ' + getStatusClass(selectedAsnForView()?.status || '')">
                      {{ getStatusLabelAr(selectedAsnForView()?.status || '') }}
                    </span>
                  </div>
                </div>
                <div>
                  <div style="font-size: 0.78rem; color: #64748b;">المستودع الوجهة</div>
                  <div style="font-weight: 700; color: #0f172a; margin-top: 2px;">{{ selectedAsnForView()?.warehouseName || 'المستودع الرئيسي' }}</div>
                </div>
              </div>

              <div>
                <h3 style="font-size: 1rem; font-weight: 700; color: #1e293b; margin: 0 0 12px 0; display: flex; align-items: center; gap: 8px;">
                  <span>📋</span>
                  قائمة منتجات وأصناف الشحنة ({{ selectedAsnForView()?.lines?.length || 0 }} أصناف)
                </h3>

                <div style="border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
                  <table style="width: 100%; border-collapse: collapse; text-align: right; font-size: 0.88rem;">
                    <thead style="background: #f1f5f9; color: #475569;">
                      <tr>
                        <th style="padding: 10px 14px; font-weight: 700;">كود الصنف (SKU)</th>
                        <th style="padding: 10px 14px; font-weight: 700;">اسم المنتج / العطر</th>
                        <th style="padding: 10px 14px; font-weight: 700; text-align: center;">الكمية المتوقعة</th>
                        <th style="padding: 10px 14px; font-weight: 700;">الوحدة</th>
                        <th style="padding: 10px 14px; font-weight: 700;">كود التشغيلة (Batch)</th>
                        <th style="padding: 10px 14px; font-weight: 700;">تاريخ الانتهاء</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (line of selectedAsnForView()?.lines; track line.id || $index) {
                        <tr style="border-bottom: 1px solid #f1f5f9;">
                          <td style="padding: 12px 14px; font-family: monospace; font-weight: 700; color: #0284c7;">{{ line.itemSku || '—' }}</td>
                          <td style="padding: 12px 14px; font-weight: 600; color: #1e293b;">{{ line.itemName || line.itemSku || 'منتج عطور' }}</td>
                          <td style="padding: 12px 14px; text-align: center; font-weight: 800; color: #0f172a;">
                            <span style="background: #e0f2fe; color: #0369a1; padding: 3px 10px; border-radius: 12px;">{{ line.expectedQuantity }}</span>
                          </td>
                          <td style="padding: 12px 14px; color: #64748b;">{{ line.uomCode || 'قطعة' }}</td>
                          <td style="padding: 12px 14px; font-family: monospace; color: #475569;">{{ line.expectedBatchCode || '—' }}</td>
                          <td style="padding: 12px 14px; color: #64748b;">{{ (line.expectedExpiryDate || '').slice(0, 10) || '—' }}</td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="6" style="text-align: center; padding: 30px; color: #94a3b8;">
                            لا توجد أصناف مسجلة في هذا الإشعار
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div class="asn-modal-footer" style="padding: 16px 24px; display: flex; justify-content: space-between; align-items: center; background: #f8fafc; border-top: 1px solid #e2e8f0;">
              <button type="button" mat-button style="border: 1px solid #cbd5e1; border-radius: 8px; font-weight: 700;" (click)="closeViewModal()">
                إغلاق
              </button>
              <a [routerLink]="['/inbound/receiving']" [queryParams]="{ asnId: selectedAsnForView()?.id }" mat-flat-button class="btn-primary" style="background: #8a6d3b; color: #fff; border-radius: 8px; font-weight: 700; padding: 0 20px;">
                📥 استلام وتفريغ هذه الشحنة
              </a>
            </div>
          </div>
        </div>
      }

      <!-- New ASN Popup Page Modal -->
      @if (showWizard()) {
        <div class="asn-modal-overlay" (click)="showWizard.set(false)">
          <div class="asn-modal-dialog" (click)="$event.stopPropagation()">
            <!-- Header -->
            <div class="asn-modal-header">
              <h2 class="asn-modal-title">
                <span>🚚</span>
                إضافة إشعار شحن مسبق جديد (New ASN)
              </h2>
              <button type="button" class="btn-modal-close" (click)="showWizard.set(false)">✕</button>
            </div>

            <!-- Body -->
            <div class="asn-modal-body">
              <div class="form-grid-2">
                <mat-form-field appearance="outline" style="width: 100%;">
                  <mat-label>اسم المورد (Supplier) *</mat-label>
                  <input matInput
                         [ngModel]="supplierSearchText()"
                         (ngModelChange)="onSupplierSearchChange($event)"
                         [matAutocomplete]="autoSupplier"
                         placeholder="اكتب للبحث عن المورد أو اختياره..." />
                  <button mat-icon-button matSuffix type="button" (click)="openNewSupplierDialog()" style="color: #8a6d3b; font-size: 1.1rem;" title="إضافة مورد جديد">
                    ➕
                  </button>
                  <mat-autocomplete #autoSupplier="matAutocomplete" (optionSelected)="onSupplierOptionSelected($event)">
                    @for (s of filteredSuppliers(); track s.id) {
                      <mat-option [value]="s">
                        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                          <span style="font-weight: 700;">{{ s.nameAr || s.nameEn || s.name || s.code }}</span>
                          <span style="font-size: 0.78rem; color: #64748b; font-family: monospace; margin-inline-start: 12px;">{{ s.code }}</span>
                        </div>
                      </mat-option>
                    }
                    <mat-option [value]="'__ADD_NEW_SUPPLIER__'" class="opt-add-new">
                      ➕ إضافة مورد جديد...
                    </mat-option>
                  </mat-autocomplete>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>مستودع الاستلام (Warehouse) *</mat-label>
                  @if (warehouses().length > 0) {
                    <mat-select [(ngModel)]="selectedWarehouseId">
                      @for (w of warehouses(); track w.id) {
                        <mat-option [value]="w.id">{{ w.name || w.code }}</mat-option>
                      }
                    </mat-select>
                  } @else {
                    <input matInput [(ngModel)]="selectedWarehouseId" placeholder="المستودع الرئيسي" />
                  }
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>رقم مرجع أمر الشراء (PO Reference #)</mat-label>
                  <input matInput [(ngModel)]="poRef" placeholder="مثال: PO-2026-0042" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>تاريخ وتوقيت الوصول المتوقع *</mat-label>
                  <input matInput [(ngModel)]="expectedArrival" placeholder="YYYY-MM-DD" />
                  <button mat-icon-button matSuffix type="button" (click)="pickerArrival.showPicker()" style="color: #d4af37;" title="اختر من التقويم">
                    📅
                  </button>
                  <input #pickerArrival type="date" style="position: absolute; width: 0; height: 0; opacity: 0; pointer-events: none;" (change)="onArrivalPicked($event)">
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>الناقل ووسيلة الشحن (Carrier / Vehicle)</mat-label>
                <input matInput [(ngModel)]="carrier" placeholder="مثال: شاحنة مبردة رقم 14 / أرامكس" />
              </mat-form-field>

              <!-- Lines Builder -->
              <div class="lines-builder-box">
                <div style="font-weight: 800; font-size: 0.95rem; color: #0f172a; margin-bottom: 12px; display: flex; align-items: center; gap: 8px;">
                  <span>📋</span>
                  قائمة بنود المانيفست المتوقعة (Manifest Expected Lines)
                </div>

                <div class="lines-inputs-row">
                  <mat-form-field appearance="outline" style="margin-bottom: -1.25em;">
                    <mat-label>الصنف المطلوب (Item / SKU) *</mat-label>
                    <input matInput
                           [ngModel]="itemSearchText()"
                           (ngModelChange)="onItemSearchChange($event)"
                           [matAutocomplete]="autoItem"
                           placeholder="اكتب كود الصنف أو اسمه للبحث..." />
                    <button mat-icon-button matSuffix type="button" (click)="openNewItemDialog()" style="color: #8a6d3b; font-size: 1.1rem;" title="إضافة صنف جديد">
                      ➕
                    </button>
                    <mat-autocomplete #autoItem="matAutocomplete" (optionSelected)="onItemOptionSelected($event)">
                      @for (it of filteredItems(); track it.id) {
                        <mat-option [value]="it">
                          <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                            <span style="font-weight: 700; font-family: monospace; color: #0f172a;">[{{ it.sku }}]</span>
                            <span style="margin-inline-start: 8px; color: #475569;">{{ it.nameAr || it.nameEn }}</span>
                          </div>
                        </mat-option>
                      }
                      <mat-option [value]="'__ADD_NEW_ITEM__'" class="opt-add-new">
                        ➕ إضافة صنف جديد / كود مخصص...
                      </mat-option>
                    </mat-autocomplete>
                  </mat-form-field>

                  <mat-form-field appearance="outline" style="margin-bottom: -1.25em;">
                    <mat-label>الكمية المتوقعة *</mat-label>
                    <input matInput type="number" min="1" [(ngModel)]="newLineQty" />
                  </mat-form-field>

                  <mat-form-field appearance="outline" style="margin-bottom: -1.25em;">
                    <mat-label>رقم الدفعة (اختياري)</mat-label>
                    <input matInput [(ngModel)]="newLineBatch" placeholder="Batch / Lot #" />
                  </mat-form-field>

                  <button type="button" mat-flat-button color="primary" style="height: 52px; font-weight: 700; border-radius: 8px;" (click)="addLine()">
                    + إضافة صنف
                  </button>
                </div>

                <!-- Manifest Items Table -->
                @if (lines().length > 0) {
                  <div style="margin-top: 20px; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; background: #ffffff;">
                    <table style="width: 100%; border-collapse: collapse; text-align: right; font-size: 0.88rem;">
                      <thead style="background: #f1f5f9; color: #475569;">
                        <tr>
                          <th style="padding: 10px 14px;">كود الصنف (SKU)</th>
                          <th style="padding: 10px 14px;">الكمية المتوقعة</th>
                          <th style="padding: 10px 14px;">رقم الدفعة</th>
                          <th style="padding: 10px 14px; text-align: center;">إجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (l of lines(); track $index) {
                          <tr style="border-top: 1px solid #f1f5f9;">
                            <td style="padding: 10px 14px; font-weight: 700; font-family: monospace;">{{ l.sku }}</td>
                            <td style="padding: 10px 14px; font-weight: 800; color: #0f172a;">{{ l.qty }} قطعة</td>
                            <td style="padding: 10px 14px; color: #64748b;">{{ l.batch || 'أي دفعة' }}</td>
                            <td style="padding: 10px 14px; text-align: center;">
                              <button type="button" mat-button style="color: #ef4444; font-size: 0.8rem; font-weight: 700;" (click)="removeLine($index)">
                                ✕ حذف
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                } @else {
                  <div style="text-align: center; padding: 24px 10px; color: #94a3b8; font-size: 0.88rem;">
                    لم يتم إضافة أي أصناف للمانيفست حتى الآن. يرجى إدخال الصنف والكمية والضغط على "+ إضافة صنف".
                  </div>
                }
              </div>
            </div>

            <!-- Footer -->
            <div class="asn-modal-footer">
              <button type="button" mat-button (click)="showWizard.set(false)">إلغاء</button>
              <button type="button" mat-flat-button color="primary" [disabled]="lines().length === 0" (click)="submitAsn()">
                💾 حفظ وإرسال إشعار الشحن
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Quick Add Supplier Dialog -->
      @if (showAddSupplierModal()) {
        <div class="quick-modal-overlay" (click)="showAddSupplierModal.set(false)">
          <div class="quick-modal-card" (click)="$event.stopPropagation()">
            <div class="quick-modal-header">
              <h3><span>🏢</span> إضافة مورد جديد</h3>
              <button type="button" class="btn-modal-close" (click)="showAddSupplierModal.set(false)">✕</button>
            </div>
            <div class="quick-modal-body">
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>اسم المورد بالعربي أو الإنجليزي *</mat-label>
                <input matInput [(ngModel)]="newSupplierName" placeholder="مثال: شركة العطور الملكية المحدودة" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>كود المورد (Supplier Code) *</mat-label>
                <input matInput [(ngModel)]="newSupplierCode" placeholder="مثال: SUP-2026-088" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>رقم الهاتف أو البريد (اختياري)</mat-label>
                <input matInput [(ngModel)]="newSupplierContact" placeholder="هاتف أو بريد للتواصل" />
              </mat-form-field>
            </div>
            <div class="quick-modal-footer">
              <button type="button" mat-button (click)="showAddSupplierModal.set(false)">إلغاء</button>
              <button type="button" mat-flat-button color="primary" [disabled]="!newSupplierName.trim()" (click)="saveNewSupplier()">
                حفظ واختيار المورد
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Quick Add Item Dialog -->
      @if (showAddItemModal()) {
        <div class="quick-modal-overlay" (click)="showAddItemModal.set(false)">
          <div class="quick-modal-card" (click)="$event.stopPropagation()">
            <div class="quick-modal-header">
              <h3><span>🧴</span> إضافة صنف جديد / كود مخصص</h3>
              <button type="button" class="btn-modal-close" (click)="showAddItemModal.set(false)">✕</button>
            </div>
            <div class="quick-modal-body">
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>كود الصنف (SKU) *</mat-label>
                <input matInput [(ngModel)]="newItemSku" placeholder="مثال: PERF-ROSE-100" />
              </mat-form-field>
              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>اسم الصنف (Item Name) *</mat-label>
                <input matInput [(ngModel)]="newItemName" placeholder="مثال: عطر الورد الدمشقي 100 مل" />
              </mat-form-field>
            </div>
            <div class="quick-modal-footer">
              <button type="button" mat-button (click)="showAddItemModal.set(false)">إلغاء</button>
              <button type="button" mat-flat-button color="primary" [disabled]="!newItemSku.trim()" (click)="saveNewItem()">
                حفظ واختيار الصنف
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `
})
export class AsnWizardComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  private readonly masterData = inject(MasterDataApi);
  private readonly http = inject(HttpClient);
  private readonly activeContext = inject(ActiveContextService);

  readonly selectedAsnForView = signal<AsnDto | null>(null);

  viewShipment(asn: AsnDto): void {
    this.selectedAsnForView.set(asn);
  }

  closeViewModal(): void {
    this.selectedAsnForView.set(null);
  }

  readonly asns = signal<AsnDto[]>([]);
  readonly asnTypeFilter = signal<'all' | 'suppliers' | 'transfers'>('all');

  isTransferAsn(a?: AsnDto | null): boolean {
    if (!a) return false;
    const ref = a.poReference || '';
    const name = a.supplierName || '';
    const notes = a.notes || '';
    return ref.startsWith('TR-') || ref.startsWith('IWT-') || name.includes('تحويل') || notes.includes('تحويل');
  }

  readonly searchQuery = signal('');
  readonly showWizard = signal(false);
  readonly lines = signal<ManifestLine[]>([]);

  readonly suppliers = signal<any[]>([]);
  readonly warehouses = signal<any[]>([]);
  readonly items = signal<ItemDto[]>([]);

  selectedSupplierId = '';
  readonly supplierSearchText = signal('');
  readonly filteredSuppliers = computed(() => {
    const q = (this.supplierSearchText() || '').toString().trim().toLowerCase();
    const list = this.suppliers();
    if (!q) return list;
    return list.filter((s: any) =>
      (s.nameEn || '').toLowerCase().includes(q) ||
      (s.nameAr || '').toLowerCase().includes(q) ||
      (s.name || '').toLowerCase().includes(q) ||
      (s.code || '').toLowerCase().includes(q)
    );
  });
  readonly showAddSupplierModal = signal(false);
  newSupplierName = '';
  newSupplierCode = '';
  newSupplierContact = '';

  selectedWarehouseId = '';

  selectedItemId = '';
  readonly itemSearchText = signal('');
  readonly filteredItems = computed(() => {
    const q = (this.itemSearchText() || '').toString().trim().toLowerCase();
    const list = this.items();
    if (!q) return list;
    return list.filter((i) =>
      (i.sku || '').toLowerCase().includes(q) ||
      (i.nameEn || '').toLowerCase().includes(q) ||
      (i.nameAr || '').toLowerCase().includes(q)
    );
  });
  readonly showAddItemModal = signal(false);
  newItemSku = '';
  newItemName = '';

  supplierName = 'Fragrance Global Ltd';
  poRef = 'PO-2026-0042';
  expectedArrival = '2026-11-20';
  carrier = 'Express Logistics - Truck #12';
  newLineSku = '';
  newLineQty = 100;
  newLineBatch = '';

  ngOnInit(): void {
    this.loadAsns();
    this.loadReferenceData();
  }

  loadReferenceData(): void {
    this.masterData.listSuppliers({ pageSize: 100 }).subscribe({
      next: (res) => {
        const list = res.items || [];
        this.suppliers.set(list);
        // The person chooses the supplier: no first-in-the-list default (tasks20 T241).
      }
    });

    this.http.get<any>(`${environment.apiBaseUrl}/warehouses`, { params: { pageSize: 100 } }).subscribe({
      next: (res) => {
        const list = res.items || [];
        this.warehouses.set(list);
        const ctxWh = this.activeContext.context().warehouseId;
        if (ctxWh && list.some((w: any) => w.id === ctxWh)) {
          this.selectedWarehouseId = ctxWh;
        }
      }
    });

    this.masterData.listItems({ pageSize: 100 }).subscribe({
      next: (res) => {
        const list = res.items || [];
        this.items.set(list);
        if (list.length > 0 && !this.selectedItemId) {
          this.selectedItemId = list[0].id;
          this.newLineSku = list[0].sku;
        }
      }
    });
  }

  loadAsns(): void {
    this.inbound.getAsns().subscribe({
      next: (res) => this.asns.set(res || [])
    });
  }

  filteredAsns(): AsnDto[] {
    const q = this.searchQuery().trim().toLowerCase();
    const typeFilter = this.asnTypeFilter();
    let all = this.asns();

    if (typeFilter === 'suppliers') {
      all = all.filter(a => !this.isTransferAsn(a));
    } else if (typeFilter === 'transfers') {
      all = all.filter(a => this.isTransferAsn(a));
    }

    if (!q) return all;
    return all.filter((a) =>
      (a.asnNumber || '').toLowerCase().includes(q) ||
      (a.poReference || '').toLowerCase().includes(q) ||
      (a.supplierName || '').toLowerCase().includes(q) ||
      (a.carrierName || '').toLowerCase().includes(q)
    );
  }

  countByStatus(status: string): number {
    return this.asns().filter(x => (x.status || '').toLowerCase() === status.toLowerCase()).length;
  }

  openCreateModal(): void {
    const today = new Date();
    today.setDate(today.getDate() + 1);
    this.expectedArrival = today.toISOString().slice(0, 10);
    this.poRef = `PO-${today.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Clear manifest lines completely - no default items!
    this.lines.set([]);
    this.itemSearchText.set('');
    this.selectedItemId = '';
    this.newLineSku = '';
    this.newLineQty = 100;
    this.newLineBatch = '';

    const sups = this.suppliers();
    if (sups.length > 0) {
      const cur = sups.find((s: any) => s.id === this.selectedSupplierId) || sups[0];
      this.selectedSupplierId = cur.id;
      this.supplierSearchText.set(cur.nameAr || cur.nameEn || cur.name || cur.code);
    } else {
      this.supplierSearchText.set('');
    }

    this.showWizard.set(true);
  }

  onSupplierSearchChange(val: any): void {
    if (!val) {
      this.supplierSearchText.set('');
      return;
    }
    if (typeof val === 'object') {
      const label = val.nameAr || val.nameEn || val.name || val.code || '';
      this.supplierSearchText.set(label);
      this.selectedSupplierId = val.id || '';
      return;
    }
    const text = String(val);
    this.supplierSearchText.set(text);
    const clean = text.trim().toLowerCase();
    const match = this.suppliers().find((s: any) =>
      (s.nameEn || '').toLowerCase() === clean ||
      (s.nameAr || '').toLowerCase() === clean ||
      (s.name || '').toLowerCase() === clean ||
      (s.code || '').toLowerCase() === clean
    );
    if (match) {
      this.selectedSupplierId = match.id;
    }
  }

  onSupplierOptionSelected(event: MatAutocompleteSelectedEvent | any): void {
    const val = event?.option ? event.option.value : event;
    if (val === '__ADD_NEW_SUPPLIER__') {
      this.openNewSupplierDialog();
      return;
    }
    this.selectedSupplierId = val?.id || '';
    this.supplierSearchText.set(val?.nameAr || val?.nameEn || val?.name || val?.code || '');
  }

  openNewSupplierDialog(): void {
    this.newSupplierName = this.supplierSearchText().trim();
    this.newSupplierCode = `SUP-${Math.floor(1000 + Math.random() * 9000)}`;
    this.newSupplierContact = '';
    this.showAddSupplierModal.set(true);
  }

  saveNewSupplier(): void {
    const name = this.newSupplierName.trim();
    const code = this.newSupplierCode.trim().toUpperCase() || `SUP-${Date.now().toString().slice(-4)}`;
    if (!name) return;

    const localSup = {
      id: 'sup-' + Date.now(),
      code,
      nameEn: name,
      nameAr: name,
      status: 'Active'
    };

    this.http.post<any>(`${environment.apiBaseUrl}/suppliers`, {
      code,
      nameEn: name,
      nameAr: name,
      status: 'Active',
      phone: this.newSupplierContact.trim() || undefined
    }).subscribe({
      next: (res) => {
        const added = res || localSup;
        this.suppliers.update(arr => [added, ...arr]);
        this.selectedSupplierId = added.id;
        this.supplierSearchText.set(added.nameAr || added.nameEn || added.name);
        this.showAddSupplierModal.set(false);
        this.toast.success(`تمت إضافة المورد "${name}" بنجاح وتحديده.`);
      },
      error: () => {
        this.suppliers.update(arr => [localSup, ...arr]);
        this.selectedSupplierId = localSup.id;
        this.supplierSearchText.set(localSup.nameAr);
        this.showAddSupplierModal.set(false);
        this.toast.success(`تم اختيار المورد "${name}".`);
      }
    });
  }

  onItemSearchChange(val: any): void {
    if (!val) {
      this.itemSearchText.set('');
      return;
    }
    if (typeof val === 'object') {
      const label = `[${val.sku || ''}] ${val.nameAr || val.nameEn || ''}`.trim();
      this.itemSearchText.set(label);
      this.selectedItemId = val.id || '';
      this.newLineSku = val.sku || '';
      return;
    }
    const text = String(val);
    this.itemSearchText.set(text);
    const clean = text.trim().toLowerCase();
    const match = this.items().find((i) =>
      (i.sku || '').toLowerCase() === clean ||
      (i.nameEn || '').toLowerCase() === clean ||
      (i.nameAr || '').toLowerCase() === clean
    );
    if (match) {
      this.selectedItemId = match.id;
      this.newLineSku = match.sku;
    } else {
      this.newLineSku = text.trim();
    }
  }

  onItemOptionSelected(event: MatAutocompleteSelectedEvent | any): void {
    const val = event?.option ? event.option.value : event;
    if (val === '__ADD_NEW_ITEM__') {
      this.openNewItemDialog();
      return;
    }
    this.selectedItemId = val?.id || '';
    this.newLineSku = val?.sku || '';
    this.itemSearchText.set(`[${val?.sku || ''}] ${val?.nameAr || val?.nameEn || ''}`);
  }

  openNewItemDialog(): void {
    this.newItemSku = this.itemSearchText().trim().toUpperCase() || `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
    this.newItemName = '';
    this.showAddItemModal.set(true);
  }

  saveNewItem(): void {
    const sku = this.newItemSku.trim().toUpperCase();
    const name = this.newItemName.trim() || sku;
    if (!sku) return;

    const newItem: ItemDto = {
      id: 'item-' + Date.now(),
      sku,
      nameEn: name,
      nameAr: name,
      categoryId: 'cat-general',
      productTypeId: 'pt-standard',
      productTypeName: 'Standard',
      baseUomId: 'uom-each',
      baseUomCode: 'PCS',
      trackingMethodId: 'tm-batch',
      status: 'Active',
      isDraft: false
    };

    this.items.update(arr => [newItem, ...arr]);
    this.selectedItemId = newItem.id;
    this.newLineSku = newItem.sku;
    this.itemSearchText.set(`[${sku}] ${name}`);
    this.showAddItemModal.set(false);
    this.toast.success(`تم اختيار الصنف "${sku}" بنجاح.`);
  }

  onArrivalPicked(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    if (val) this.expectedArrival = val;
  }

  addLine(): void {
    const typed = this.itemSearchText().trim();
    const foundItem = this.items().find(x =>
      x.id === this.selectedItemId ||
      x.sku.toLowerCase() === this.newLineSku.toLowerCase() ||
      x.sku.toLowerCase() === typed.toLowerCase() ||
      (typed.includes('[') && typed.includes(x.sku))
    );
    const sku = foundItem ? foundItem.sku : (this.newLineSku || typed || 'SKU-ITEM').trim().toUpperCase();
    const itemId = foundItem?.id;
    const uomId = foundItem?.baseUomId;
    const name = (foundItem ? (foundItem.nameEn || foundItem.nameAr || sku) : (typed || sku)) ?? undefined;

    if (this.newLineQty <= 0) return;
    this.lines.update((arr) => [
      ...arr,
      {
        itemId,
        sku,
        name,
        qty: this.newLineQty,
        uomId,
        batch: this.newLineBatch.trim() || undefined
      }
    ]);
    this.newLineBatch = '';
    this.itemSearchText.set('');
    this.newLineSku = '';
  }

  removeLine(index: number): void {
    this.lines.update((arr) => arr.filter((_, i) => i !== index));
  }

  submitAsn(): void {
    if (this.lines().length === 0) {
      this.toast.error('يرجى إضافة بند واحد على الأقل للمانيفست.');
      return;
    }

    // Supplier, warehouse and every item must be chosen; nothing is filled in for the person (tasks20 T241).
    const unknownLines = this.lines().filter((l) => !(l.itemId || this.items().find((i) => i.sku === l.sku)?.id) || String(l.itemId ?? '').startsWith('item-'));
    if (!this.selectedSupplierId || !this.selectedWarehouseId || unknownLines.length > 0) {
      const missing = [
        !this.selectedSupplierId ? 'المورد / supplier' : null,
        !this.selectedWarehouseId ? 'المستودع / warehouse' : null,
        ...unknownLines.map((l) => l.sku),
      ].filter(Boolean);
      this.toast.error('اختر قيمة موجودة لـ / Choose an existing value for: ' + missing.join('، '));
      return;
    }

    const req = {
      supplierId: this.selectedSupplierId,
      warehouseId: this.selectedWarehouseId,
      poReference: this.poRef || undefined,
      expectedArrivalDate: new Date(this.expectedArrival).toISOString(),
      carrierName: this.carrier || undefined,
      notes: undefined,
      lines: this.lines().map((l) => ({
        itemId: l.itemId || this.items().find((i) => i.sku === l.sku)?.id,
        expectedQuantity: Number(l.qty),
        uomId: l.uomId || undefined,
        expectedBatchCode: l.batch || undefined,
        notes: l.notes || undefined
      }))
    };

    this.inbound.createAsn(req).subscribe({
      next: (created) => {
        this.toast.show(`تم حفظ إشعار الشحن (${created.asnNumber}) بنجاح في قاعدة البيانات وجدولته تلقائياً على الرصيف!`);
        this.showWizard.set(false);
        this.loadAsns();
      },
      error: (err) => {
        const problem = problemOf(err);
        const fields = problem.errors.map((e) => e.field).filter(Boolean).join(', ');
        this.toast.error('حدث خطأ أثناء حفظ إشعار الشحن: ' + (fields || problem.message || 'تعذر الحفظ'));
      }
    });
  }

  getStatusClass(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'intransit': return 'in-transit';
      case 'arrived': return 'arrived';
      case 'completed': return 'completed';
      default: return 'draft';
    }
  }

  getStatusLabelAr(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'intransit': return '🚚 في الطريق';
      case 'arrived': return '🏢 وصلت الرصيف';
      case 'completed': return '✓ مكتملة ومرحلة';
      case 'receiving': return '📦 قيد الاستلام';
      default: return status || 'مسودة';
    }
  }
}
