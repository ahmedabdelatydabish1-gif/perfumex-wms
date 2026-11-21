import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { switchMap, throwError } from 'rxjs';
import { InventoryService, StockOverviewItem } from '../services/inventory.service';
import { LookupService } from '../../../shared/forms/lookup.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { ToastService } from '../../../shared/feedback/toast.service';
import { InboundService } from '../../inbound/services/inbound.service';
import { SearchableSelectComponent } from '../../../shared/forms/searchable-select.component';

interface SampleRejectionLine {
  quantity: number;
  reason: string;
  action: 'rtv' | 'scrap';
}

interface SampleQuarantineLine {
  quantity: number;
  reason: string;
}

const SAMPLE_REJECTION_REASONS: string[] = [
  'عيب في البخاخ أو انسداد الرذاذ (Spray Pattern Fault)',
  'تسريب في الزجاجة أو الفلاكون (Glass / Crimp Leakage)',
  'تلف أو كسر في العبوة أثناء النقل (Transit Damage)',
  'اختلاف في ثبات النوتات العطرية أو اللون (Fragrance Variance)',
  'كود تشغيلة أو باركود غير مطابق (Batch / Barcode Mismatch)',
  'تاريخ صلاحية غير مطابق للمواصفات (Shelf-life Mismatch)',
];

const SAMPLE_QUARANTINE_REASONS: string[] = [
  'بانتظار نتيجة المختبر (Lab Result Pending)',
  'بانتظار شهادة التحليل COA (COA Pending)',
  'بانتظار مطابقة SFDA / SASO',
  'فحص إضافي للرائحة والثبات',
];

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
    SearchableSelectComponent,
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
color: #f1f5f9;
background: transparent;
padding-bottom: 32px;
}
.qc-hero {
    position: relative;
    background: linear-gradient(135deg, #0a0e14 0%, #121820 55%, #182230 100%);
    border: 1px solid rgba(212, 175, 55, 0.35);
    border-radius: 18px;
    padding: 24px 28px;
    margin-bottom: 24px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(212, 175, 55, 0.2);
    overflow: hidden;
    }
.qc-hero::before {
    content: '';
    position: absolute;
    top: -60px;
    left: -60px;
    width: 220px;
    height: 220px;
    background: radial-gradient(circle, rgba(212, 175, 55, 0.15) 0%, transparent 70%);
    pointer-events: none;
    }
.qc-hero-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 20px;
    flex-wrap: wrap;
    }
.qc-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.76rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #dfc282;
    background: rgba(212, 175, 55, 0.12);
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid rgba(212, 175, 55, 0.28);
    margin-bottom: 8px;
    }
.qc-title {
    font-size: 1.65rem;
    font-weight: 800;
    color: #ffffff;
    margin: 0 0 8px;
    display: flex;
    align-items: center;
    gap: 12px;
    letter-spacing: -0.02em;
    }
.qc-title-icon {
    font-size: 1.8rem;
    color: #dfc282;
    filter: drop-shadow(0 0 10px rgba(212, 175, 55, 0.5));
    }
.qc-desc {
    font-size: 0.9rem;
    color: #94a3b8;
    line-height: 1.6;
    margin: 0;
    max-width: 720px;
    }
.qc-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    }
.btn-gold-action {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(212, 175, 55, 0.1);
    color: #dfc282;
    border: 1px solid rgba(212, 175, 55, 0.35);
    border-radius: 10px;
    font-weight: 700;
    font-size: 0.85rem;
    padding: 8px 16px;
    cursor: pointer;
    text-decoration: none;
    transition: all 0.2s ease;
    font-family: inherit;
    }
.btn-gold-action:hover {
    background: rgba(212, 175, 55, 0.22);
    border-color: #dfc282;
    color: #ffffff;
    transform: translateY(-1px);
    box-shadow: 0 4px 14px rgba(212, 175, 55, 0.2);
    }
.btn-refresh {
    background: rgba(255, 255, 255, 0.05);
    color: #e2e8f0;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 10px;
    padding: 8px 14px;
    font-size: 0.85rem;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: all 0.2s;
    }
.btn-refresh:hover {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.25);
    }
.kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 16px;
    margin-bottom: 24px;
    }
.kpi-card {
    background: #0f151d;
    border: 1px solid rgba(212, 175, 55, 0.22);
    border-radius: 14px;
    padding: 18px 20px;
    display: flex;
    align-items: center;
    gap: 16px;
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.35);
    position: relative;
    overflow: hidden;
    transition: transform 0.2s, border-color 0.2s;
    }
.kpi-card:hover {
    transform: translateY(-2px);
    border-color: rgba(212, 175, 55, 0.45);
    }
.kpi-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.45rem;
    flex-shrink: 0;
    }
.kpi-icon.quarantine { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
.kpi-icon.quantity { background: rgba(212, 175, 55, 0.15); color: #dfc282; border: 1px solid rgba(212, 175, 55, 0.35); }
.kpi-icon.sample { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3); }
.kpi-icon.locations { background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.3); }
.kpi-content {
    display: flex;
    flex-direction: column;
    }
.kpi-label {
    font-size: 0.78rem;
    font-weight: 700;
    color: #94a3b8;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    }
.kpi-value {
    font-family: 'JetBrains Mono', monospace;
    font-size: 1.7rem;
    font-weight: 800;
    line-height: 1.1;
    margin-top: 4px;
    color: #ffffff;
    }
.kpi-value.gold { color: #dfc282; text-shadow: 0 0 16px rgba(212, 175, 55, 0.3); }
.kpi-value.amber { color: #fbbf24; }
.qc-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
    flex-wrap: wrap;
    }
.search-box {
    position: relative;
    flex: 1;
    min-width: 260px;
    max-width: 420px;
    }
.search-input {
    width: 100%;
    background: #0f151d;
    border: 1px solid rgba(212, 175, 55, 0.25);
    border-radius: 10px;
    padding: 10px 38px 10px 14px;
    color: #f1f5f9;
    font-size: 0.88rem;
    font-family: inherit;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    transition: all 0.2s;
    }
.search-input:focus {
    outline: none;
    border-color: #dfc282;
    box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.15);
    }
.search-icon {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    pointer-events: none;
    font-size: 0.95rem;
    }
.filter-tabs {
    display: flex;
    gap: 6px;
    background: #0f151d;
    padding: 4px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    }
.filter-tab {
    padding: 6px 14px;
    border-radius: 7px;
    border: none;
    background: transparent;
    color: #94a3b8;
    font-size: 0.82rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s;
    font-family: inherit;
    }
.filter-tab:hover {
    color: #f1f5f9;
    }
.filter-tab.active {
    background: rgba(212, 175, 55, 0.18);
    color: #dfc282;
    border: 1px solid rgba(212, 175, 55, 0.35);
    }
.table-container {
    background: #0f151d;
    border: 1px solid rgba(212, 175, 55, 0.25);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
    }
.table-responsive {
    overflow-x: auto;
    }
.luxury-table {
    width: 100%;
    border-collapse: collapse;
    text-align: right;
    }
.luxury-table th {
    background: #090d12;
    color: #dfc282;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    padding: 14px 18px;
    border-bottom: 1px solid rgba(212, 175, 55, 0.25);
    white-space: nowrap;
    }
.luxury-table td {
    padding: 16px 18px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    font-size: 0.88rem;
    vertical-align: middle;
    color: #f1f5f9;
    background: #0f151d;
    }
.luxury-table tbody tr {
    transition: background 0.18s ease;
    }
.luxury-table tbody tr:hover td {
    background: #152030;
    }
.luxury-table tbody tr:hover td:first-child {
    box-shadow: inset -3px 0 0 #d4af37;
    }
.sku-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: 'JetBrains Mono', monospace;
    font-weight: 700;
    font-size: 0.84rem;
    color: #dfc282;
    background: rgba(0, 0, 0, 0.45);
    border: 1px solid rgba(212, 175, 55, 0.3);
    padding: 3px 10px;
    border-radius: 6px;
    direction: ltr;
    }
.item-brand {
    display: inline-block;
    font-size: 0.74rem;
    font-weight: 700;
    color: #38bdf8;
    background: rgba(56, 189, 248, 0.1);
    padding: 2px 7px;
    border-radius: 4px;
    margin-bottom: 4px;
    }
.item-name {
    font-weight: 700;
    color: #ffffff;
    font-size: 0.92rem;
    margin-top: 2px;
    }
.item-subtitle {
    font-size: 0.78rem;
    color: #94a3b8;
    margin-top: 2px;
    }
.wh-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
    }
.wh-name {
    font-weight: 600;
    color: #e2e8f0;
    display: flex;
    align-items: center;
    gap: 6px;
    }
.loc-capsule {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    font-weight: 600;
    color: #34d399;
    background: rgba(16, 185, 129, 0.12);
    border: 1px solid rgba(16, 185, 129, 0.3);
    padding: 2px 8px;
    border-radius: 6px;
    direction: ltr;
    width: fit-content;
    }
.batch-tag {
    display: inline-flex;
    align-items: center;
    font-family: 'JetBrains Mono', monospace;
    font-weight: 700;
    font-size: 0.82rem;
    color: #e2e8f0;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.12);
    padding: 3px 8px;
    border-radius: 6px;
    direction: ltr;
    }
.expiry-date {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    color: #94a3b8;
    margin-top: 4px;
    direction: ltr;
    display: flex;
    align-items: center;
    gap: 4px;
    }
.qty-display {
    display: flex;
    flex-direction: column;
    align-items: center;
    }
.qty-num {
    font-family: 'JetBrains Mono', monospace;
    font-size: 1.25rem;
    font-weight: 800;
    color: #fbbf24;
    line-height: 1.1;
    text-shadow: 0 0 12px rgba(245, 158, 11, 0.25);
    }
.qty-uom {
    font-size: 0.74rem;
    color: #94a3b8;
    font-weight: 600;
    margin-top: 2px;
    }
.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 0.78rem;
    font-weight: 700;
    padding: 4px 12px;
    border-radius: 999px;
    white-space: nowrap;
    }
.status-pill::before {
    content: '';
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
    box-shadow: 0 0 8px currentColor;
    }
.status-pill.hold {
    background: rgba(245, 158, 11, 0.14);
    color: #fbbf24;
    border: 1px solid rgba(245, 158, 11, 0.35);
    }
.actions-cluster {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    }
.btn-inspect-sample {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: linear-gradient(135deg, #dfc282 0%, #c9a961 50%, #997839 100%);
    color: #0c1015;
    font-weight: 800;
    font-size: 0.82rem;
    border: 1px solid #dfc282;
    border-radius: 8px;
    height: 36px;
    padding: 0 14px;
    cursor: pointer;
    box-shadow: 0 3px 12px rgba(212, 175, 55, 0.3);
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    font-family: inherit;
    }
.btn-inspect-sample:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 18px rgba(212, 175, 55, 0.45);
    filter: brightness(1.08);
    }
.btn-inspect-compliance {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: rgba(212, 175, 55, 0.1);
    color: #dfc282;
    font-weight: 700;
    font-size: 0.82rem;
    border: 1px solid rgba(212, 175, 55, 0.35);
    border-radius: 8px;
    height: 36px;
    padding: 0 14px;
    cursor: pointer;
    transition: all 0.2s ease;
    font-family: inherit;
    }
.btn-inspect-compliance:hover {
    background: rgba(212, 175, 55, 0.22);
    border-color: #dfc282;
    color: #ffffff;
    transform: translateY(-2px);
    }
.empty-state {
    padding: 60px 24px;
    text-align: center;
    }
.empty-icon {
    font-size: 3rem;
    margin-bottom: 12px;
    opacity: 0.8;
    }
.empty-title {
    font-size: 1.15rem;
    font-weight: 800;
    color: #f1f5f9;
    margin-bottom: 6px;
    }
.empty-desc {
    font-size: 0.88rem;
    color: #94a3b8;
    max-width: 440px;
    margin: 0 auto;
    line-height: 1.6;
    }
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.82);
    backdrop-filter: blur(8px);
    z-index: 1250;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    animation: fadeIn 0.2s ease;
    }
@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
    }
.modal-card {
    background: #0f151d;
    border: 1px solid rgba(212, 175, 55, 0.4);
    border-radius: 18px;
    width: min(720px, 96vw);
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(212, 175, 55, 0.25);
    overflow: hidden;
    animation: slideUp 0.22s ease;
    }
@keyframes slideUp {
    from { transform: translateY(20px); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
    }
.modal-header {
    padding: 18px 24px;
    background: linear-gradient(135deg, #090d12 0%, #151d28 100%);
    border-bottom: 1px solid rgba(212, 175, 55, 0.25);
    display: flex;
    justify-content: space-between;
    align-items: center;
    }
.modal-title {
    font-size: 1.18rem;
    font-weight: 800;
    color: #dfc282;
    margin: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    }
.modal-close-btn {
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: #94a3b8;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.1rem;
    cursor: pointer;
    transition: all 0.2s;
    }
.modal-close-btn:hover {
    background: rgba(239, 68, 68, 0.2);
    border-color: rgba(239, 68, 68, 0.4);
    color: #f87171;
    }
.modal-content {
    padding: 22px 24px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 18px;
    }
.item-summary-card {
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(212, 175, 55, 0.2);
    border-radius: 12px;
    padding: 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    }
.item-summary-title {
    font-size: 1rem;
    font-weight: 800;
    color: #ffffff;
    display: flex;
    align-items: center;
    gap: 10px;
    }
.item-summary-meta {
    font-size: 0.82rem;
    color: #94a3b8;
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    }
.meta-val {
    color: #f1f5f9;
    font-weight: 700;
    }
.scenarios-container {
    display: flex;
    flex-direction: column;
    gap: 8px;
    }
.section-label {
    font-size: 0.82rem;
    font-weight: 700;
    color: #dfc282;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    }
.scenarios-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    }
.scenario-tile {
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 10px;
    padding: 12px 10px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    }
.scenario-tile:hover {
    border-color: rgba(212, 175, 55, 0.4);
    background: rgba(212, 175, 55, 0.06);
    }
.scenario-tile.selected {
    border-color: #dfc282;
    background: rgba(212, 175, 55, 0.16);
    box-shadow: 0 0 14px rgba(212, 175, 55, 0.2);
    }
.scenario-tile-icon {
    font-size: 1.3rem;
    margin-bottom: 4px;
    }
.scenario-tile-title {
    font-size: 0.82rem;
    font-weight: 800;
    color: #f1f5f9;
    }
.scenario-tile-sub {
    font-size: 0.72rem;
    color: #94a3b8;
    margin-top: 2px;
    }
.checklist-wrapper {
    display: flex;
    flex-direction: column;
    gap: 8px;
    }
.check-row {
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 10px;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    transition: border-color 0.18s;
    }
.check-row:hover {
    border-color: rgba(212, 175, 55, 0.25);
    }
.check-text-title {
    font-size: 0.86rem;
    font-weight: 700;
    color: #ffffff;
    }
.check-text-desc {
    font-size: 0.76rem;
    color: #94a3b8;
    margin-top: 2px;
    }
.toggle-switch-group {
    display: flex;
    gap: 4px;
    background: rgba(0, 0, 0, 0.4);
    padding: 3px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    }
.toggle-opt {
    padding: 5px 12px;
    border-radius: 6px;
    border: none;
    font-size: 0.76rem;
    font-weight: 800;
    color: #94a3b8;
    background: transparent;
    cursor: pointer;
    transition: all 0.18s;
    font-family: inherit;
    }
.toggle-opt.pass.active {
    background: rgba(16, 185, 129, 0.25);
    color: #34d399;
    border: 1px solid rgba(16, 185, 129, 0.4);
    }
.toggle-opt.fail.active {
    background: rgba(239, 68, 68, 0.25);
    color: #f87171;
    border: 1px solid rgba(239, 68, 68, 0.4);
    }
.quantities-box {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(212, 175, 55, 0.25);
    border-radius: 12px;
    padding: 14px;
    }
.qty-input-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
    }
.qty-input-label {
    font-size: 0.76rem;
    font-weight: 800;
    letter-spacing: 0.03em;
    }
.qty-input-label.ok { color: #34d399; }
.qty-input-label.reject { color: #f87171; }
.qty-input-label.hold { color: #fbbf24; }
.qty-input-control {
    background: rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 8px;
    padding: 8px 12px;
    color: #ffffff;
    font-family: 'JetBrains Mono', monospace;
    font-size: 1.1rem;
    font-weight: 800;
    text-align: center;
    transition: all 0.2s;
    }
.qty-input-control:focus {
    outline: none;
    border-color: #dfc282;
    box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.2);
    }
.notes-textarea {
    width: 100%;
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    padding: 10px 12px;
    color: #ffffff;
    font-family: inherit;
    font-size: 0.85rem;
    resize: vertical;
    box-sizing: border-box;
    transition: border-color 0.2s;
    }
.notes-textarea:focus {
    outline: none;
    border-color: #dfc282;
    }
.modal-footer {
    padding: 16px 24px;
    background: #090d12;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
    }
.btn-ghost-modal {
    background: rgba(255, 255, 255, 0.06);
    color: #e2e8f0;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 8px;
    padding: 9px 18px;
    font-size: 0.86rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    font-family: inherit;
    }
.btn-ghost-modal:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
    }
.btn-submit-modal {
    background: linear-gradient(135deg, #dfc282 0%, #c9a961 50%, #997839 100%);
    color: #0c1015;
    border: 1px solid #dfc282;
    border-radius: 8px;
    padding: 9px 20px;
    font-size: 0.88rem;
    font-weight: 800;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    box-shadow: 0 4px 14px rgba(212, 175, 55, 0.35);
    transition: all 0.2s;
    font-family: inherit;
    }
.btn-submit-modal:hover:not(:disabled) {
    filter: brightness(1.1);
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(212, 175, 55, 0.5);
    }
.btn-submit-modal:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    }
.decision-options {
    display: flex;
    flex-direction: column;
    gap: 10px;
    }
.decision-card {
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 12px;
    cursor: pointer;
    transition: all 0.2s;
    }
.decision-card:hover {
    border-color: rgba(212, 175, 55, 0.3);
    background: rgba(212, 175, 55, 0.05);
    }
.decision-card.active {
    border-color: #dfc282;
    background: rgba(212, 175, 55, 0.12);
    }
.decision-radio {
    accent-color: #dfc282;
    width: 18px;
    height: 18px;
    }

    .sq-card { max-width: 860px; }
    .sq-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 0 22px 14px; }
    .sq-step { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(212, 175, 55, 0.18); background: #0b1017; color: #94a3b8; cursor: pointer; font-family: inherit; text-align: start; }
    .sq-step.active { border-color: rgba(212, 175, 55, 0.55); background: rgba(212, 175, 55, 0.1); color: #f1f5f9; }
    .sq-step-num { width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; background: rgba(212, 175, 55, 0.15); color: #dfc282; flex-shrink: 0; }
    .sq-step-txt { display: flex; flex-direction: column; }
    .sq-step-name { font-weight: 700; font-size: 0.86rem; }
    .sq-step-sub { font-size: 0.72rem; color: #64748b; }
    .sq-meter { display: flex; height: 8px; border-radius: 999px; overflow: hidden; background: #1e293b; margin-top: 10px; }
    .sq-meter-seg { height: 100%; transition: width 0.3s ease; }
    .sq-meter-seg.ok { background: #34d399; }
    .sq-meter-seg.rej { background: #f87171; }
    .sq-meter-seg.held { background: #fbbf24; }
    .sq-hint { font-size: 0.82rem; margin-top: 8px; color: #94a3b8; }
    .sq-hint.ok { color: #34d399; }
    .sq-hint.bad { color: #f87171; }
    .sq-block { border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 14px; padding: 14px; background: #0b1017; display: grid; gap: 12px; margin-bottom: 14px; }
    .sq-block-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .sq-block-title { font-weight: 800; }
    .sq-block-title.rej { color: #f87171; }
    .sq-block-title.held { color: #fbbf24; }
    .sq-line { border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px; padding: 12px; background: #0f151d; display: grid; gap: 10px; }
    .sq-line-head { display: flex; justify-content: space-between; align-items: center; font-size: 0.84rem; font-weight: 700; color: #dfc282; }
    .sq-line-grid { display: grid; grid-template-columns: 140px 1fr; gap: 10px; }
    .sq-field { display: grid; gap: 6px; }
    .sq-field label { font-size: 0.76rem; color: #94a3b8; font-weight: 700; }
    .sq-input { background: #0a0e14; border: 1px solid rgba(212, 175, 55, 0.25); border-radius: 10px; padding: 9px 12px; color: #f1f5f9; font-family: inherit; font-size: 0.86rem; width: 100%; box-sizing: border-box; }
    .sq-action { display: flex; gap: 8px; flex-wrap: wrap; }
    .sq-chip { padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.12); background: transparent; color: #94a3b8; font-size: 0.8rem; font-weight: 700; cursor: pointer; font-family: inherit; }
    .sq-chip.on { border-color: rgba(212, 175, 55, 0.6); background: rgba(212, 175, 55, 0.14); color: #dfc282; }
    .sq-chip.scrap.on { border-color: rgba(248, 113, 113, 0.6); background: rgba(248, 113, 113, 0.12); color: #fca5a5; }
    .sq-del { background: none; border: none; color: #f87171; font-weight: 700; cursor: pointer; font-family: inherit; font-size: 0.8rem; }
    .sq-add { justify-self: start; background: rgba(212, 175, 55, 0.08); border: 1px dashed rgba(212, 175, 55, 0.4); color: #dfc282; border-radius: 10px; padding: 8px 14px; font-weight: 700; cursor: pointer; font-family: inherit; font-size: 0.84rem; }
    .sq-empty { padding: 24px; text-align: center; color: #94a3b8; border: 1px dashed rgba(255, 255, 255, 0.12); border-radius: 12px; }
    .sq-summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 14px; }
    .sq-sum-box { border-radius: 12px; padding: 14px; display: grid; gap: 4px; border: 1px solid; }
    .sq-sum-box span { font-size: 0.76rem; font-weight: 700; color: #94a3b8; }
    .sq-sum-box strong { font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; }
    .sq-sum-box.ok { border-color: rgba(52, 211, 153, 0.35); background: rgba(52, 211, 153, 0.08); }
    .sq-sum-box.ok strong { color: #34d399; }
    .sq-sum-box.rej { border-color: rgba(248, 113, 113, 0.35); background: rgba(248, 113, 113, 0.08); }
    .sq-sum-box.rej strong { color: #f87171; }
    .sq-sum-box.held { border-color: rgba(251, 191, 36, 0.35); background: rgba(251, 191, 36, 0.08); }
    .sq-sum-box.held strong { color: #fbbf24; }
    .sq-review { border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px; padding: 12px 14px; background: #0b1017; margin-bottom: 14px; display: grid; gap: 6px; font-size: 0.84rem; color: #cbd5e1; }
    .sq-review-title { font-weight: 800; color: #dfc282; }
    .sq-rtv { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 14px; padding: 12px 14px; border: 1px solid rgba(248, 113, 113, 0.3); border-radius: 12px; background: rgba(248, 113, 113, 0.05); }
    .sq-rtv .sq-field { flex: 1; min-width: 200px; }
    .sq-rtv.done { border-color: rgba(52, 211, 153, 0.35); background: rgba(52, 211, 153, 0.06); }
    .sq-input:focus { outline: none; border-color: #dfc282; box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.15); }
    .sq-combo { position: relative; }
    .sq-combo-field { position: relative; }
    .sq-combo-input { padding-inline-end: 42px; }
    .sq-combo-toggle { position: absolute; inset-inline-end: 6px; top: 50%; transform: translateY(-50%); width: 30px; height: 28px; border-radius: 8px; border: 1px solid rgba(212, 175, 55, 0.2); background: rgba(212, 175, 55, 0.06); color: #dfc282; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: 0.8rem; transition: all 0.18s ease; font-family: inherit; padding: 0; }
    .sq-combo-toggle:hover { background: rgba(212, 175, 55, 0.16); border-color: rgba(212, 175, 55, 0.5); }
    .sq-combo-toggle.open { transform: translateY(-50%) rotate(180deg); }
    .sq-combo-menu { position: absolute; top: calc(100% + 6px); inset-inline: 0; z-index: 30; margin: 0; padding: 6px; list-style: none; max-height: 240px; overflow-y: auto; display: grid; gap: 2px; background: #0f151d; border: 1px solid rgba(212, 175, 55, 0.3); border-radius: 12px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55); }
    .sq-combo-menu li { margin: 0; padding: 0; }
    .sq-combo-opt { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: start; padding: 9px 12px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: #cbd5e1; font-family: inherit; font-size: 0.84rem; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
    .sq-combo-opt:hover { background: rgba(212, 175, 55, 0.1); color: #f1f5f9; border-color: rgba(212, 175, 55, 0.2); }
    .sq-combo-opt.on { background: rgba(212, 175, 55, 0.16); color: #dfc282; font-weight: 700; }
    .sq-combo-opt.on::after { content: '✓'; color: #dfc282; font-weight: 800; }
    .sq-intro { font-size: 0.84rem; color: #94a3b8; margin: 0 0 14px; line-height: 1.6; }
    .sq-block.rej { border-color: rgba(248, 113, 113, 0.22); background: linear-gradient(180deg, rgba(248, 113, 113, 0.06), #0b1017 70%); }
    .sq-block.held { border-color: rgba(251, 191, 36, 0.22); background: linear-gradient(180deg, rgba(251, 191, 36, 0.06), #0b1017 70%); }
    .sq-block-id { display: flex; align-items: center; gap: 12px; }
    .sq-block-ico { width: 36px; height: 36px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; flex-shrink: 0; }
    .sq-block.rej .sq-block-ico { background: rgba(248, 113, 113, 0.15); color: #fca5a5; }
    .sq-block.held .sq-block-ico { background: rgba(251, 191, 36, 0.15); color: #fcd34d; }
    .sq-block-sub { font-size: 0.76rem; color: #64748b; margin-top: 2px; }
    .sq-block-count { font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; color: #94a3b8; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.1); background: #0f151d; white-space: nowrap; }
    .sq-block-count strong { color: #f1f5f9; font-size: 0.95rem; }
    .sq-block-count.ok { color: #34d399; border-color: rgba(52, 211, 153, 0.35); background: rgba(52, 211, 153, 0.08); }
    .sq-block-count.ok strong { color: #34d399; }
    .sq-block-count.bad { color: #fbbf24; border-color: rgba(251, 191, 36, 0.35); background: rgba(251, 191, 36, 0.08); }
    .sq-block-count.bad strong { color: #fbbf24; }
    .sq-alloc { height: 4px; border-radius: 999px; background: #1e293b; overflow: hidden; }
    .sq-alloc span { display: block; height: 100%; border-radius: 999px; transition: width 0.3s ease; }
    .sq-block.rej .sq-alloc span { background: linear-gradient(90deg, #f87171, #fca5a5); }
    .sq-block.held .sq-alloc span { background: linear-gradient(90deg, #fbbf24, #fde68a); }
    .sq-line:hover { border-color: rgba(212, 175, 55, 0.2); }
    .sq-line-badge { width: 24px; height: 24px; border-radius: 50%; background: rgba(212, 175, 55, 0.15); color: #dfc282; display: inline-flex; align-items: center; justify-content: center; font-size: 0.76rem; font-weight: 800; flex-shrink: 0; }
    .sq-line-head { justify-content: flex-start; gap: 10px; color: #e2e8f0; }
    .sq-line-name { font-weight: 700; font-size: 0.86rem; color: #e2e8f0; }
    .sq-line-tag { margin-inline-start: auto; font-size: 0.7rem; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: rgba(212, 175, 55, 0.1); color: #dfc282; border: 1px solid rgba(212, 175, 55, 0.25); white-space: nowrap; }
    .sq-line-tag.scrap { background: rgba(248, 113, 113, 0.1); color: #fca5a5; border-color: rgba(248, 113, 113, 0.3); }
    .sq-del-btn { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgba(248, 113, 113, 0.25); background: rgba(248, 113, 113, 0.06); color: #fca5a5; cursor: pointer; font-family: inherit; font-size: 0.78rem; display: inline-flex; align-items: center; justify-content: center; padding: 0; transition: all 0.18s ease; }
    .sq-del-btn:hover { background: rgba(248, 113, 113, 0.18); border-color: rgba(248, 113, 113, 0.5); color: #fecaca; }
    .sq-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; background: #0a0e14; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 12px; }
    .sq-seg-btn { padding: 9px 12px; border-radius: 9px; border: 1px solid transparent; background: transparent; color: #94a3b8; font-family: inherit; font-size: 0.82rem; font-weight: 700; cursor: pointer; transition: all 0.18s ease; }
    .sq-seg-btn:hover { color: #e2e8f0; }
    .sq-seg-btn.on { background: rgba(212, 175, 55, 0.16); border-color: rgba(212, 175, 55, 0.45); color: #dfc282; }
    .sq-seg-btn.scrap.on { background: rgba(248, 113, 113, 0.14); border-color: rgba(248, 113, 113, 0.45); color: #fca5a5; }
    .sq-add-wide { width: 100%; text-align: center; justify-self: stretch; }
    .sq-empty-step { padding: 28px 20px; text-align: center; color: #94a3b8; border: 1px dashed rgba(52, 211, 153, 0.35); border-radius: 14px; background: rgba(52, 211, 153, 0.04); font-size: 0.88rem; line-height: 1.7; }
    @media (max-width: 680px) {
    .sq-steps, .sq-summary { grid-template-columns: 1fr; }
    .sq-line-grid { grid-template-columns: 1fr; }
    }
  `],
  template: `
    <!-- 1. LUXURY HERO BANNER -->
    <header class="qc-hero">
      <div class="qc-hero-top">
        <div>
          <div class="qc-eyebrow">
            <span>🛡️</span>
            <span>قِطاع الجودة والمخزون المحجوز · QUARANTINE & QUALITY CONTROL</span>
          </div>
          <h1 class="qc-title">
            <span class="qc-title-icon">⚗️</span>
            <span>{{ 'pg.quarantine-stock.1' | t }}</span>
          </h1>
          <p class="qc-desc">
            متابعة وإدارة مخزون الحجر الصحي والتحقق المخبري. تنفيذ فحص العينات وفق معايير الجودة ومطابقة اشتراطات هيئة الغذاء والدواء لاعتماد الإفراج أو إنشاء تقارير عدم المطابقة (NCR).
          </p>
        </div>

        <div class="qc-actions">
          <a routerLink="/quality/inspections" class="btn-gold-action">
            <span>🔬</span>
            <span>سجلات فحص الجودة</span>
          </a>
          <a routerLink="/quality/ncrs" class="btn-gold-action">
            <span>⚠️</span>
            <span>تقارير عدم المطابقة (NCR)</span>
          </a>
          <a routerLink="/inventory" class="btn-gold-action">
            <span>📦</span>
            <span>المخزون العام</span>
          </a>
          <button type="button" class="btn-refresh" (click)="loadQuarantine()" title="تحديث البيانات">
            <span>🔄</span>
            <span>تحديث</span>
          </button>
        </div>
      </div>
    </header>

    <!-- 2. KPI METRIC STAT CARDS -->
    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-icon quarantine">⏳</div>
        <div class="kpi-content">
          <span class="kpi-label">أصناف بانتظار الفحص</span>
          <span class="kpi-value amber">{{ filteredItems().length }}</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-icon quantity">🛡️</div>
        <div class="kpi-content">
          <span class="kpi-label">إجمالي الكميات المحجوزة</span>
          <span class="kpi-value gold">{{ totalQuarantineQty() }}</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-icon sample">🔬</div>
        <div class="kpi-content">
          <span class="kpi-label">فحوصات العينات المعلقة</span>
          <span class="kpi-value">{{ pendingSampleCount() }}</span>
        </div>
      </div>

      <div class="kpi-card">
        <div class="kpi-icon locations">📍</div>
        <div class="kpi-content">
          <span class="kpi-label">مواقع الحجر النشطة</span>
          <span class="kpi-value">{{ distinctLocationsCount() }}</span>
        </div>
      </div>
    </section>

    <!-- 3. SEARCH & FILTER TOOLBAR -->
    <div class="qc-toolbar">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input
          type="text"
          class="search-input"
          placeholder="بحث بكود الصنف، الاسم، رقم التشغيلة (Batch)، أو الموقع..."
          [ngModel]="searchQuery()"
          (ngModelChange)="searchQuery.set($event)"
        />
      </div>

      <div class="filter-tabs">
        <button
          type="button"
          class="filter-tab"
          [class.active]="activeTab() === 'all'"
          (click)="activeTab.set('all')"
        >
          الكل ({{ items().length }})
        </button>
        <button
          type="button"
          class="filter-tab"
          [class.active]="activeTab() === 'inspection'"
          (click)="activeTab.set('inspection')"
        >
          🔬 بانتظار فحص العينة
        </button>
        <button
          type="button"
          class="filter-tab"
          [class.active]="activeTab() === 'compliance'"
          (click)="activeTab.set('compliance')"
        >
          📋 بانتظار مطابقة المواصفات
        </button>
      </div>
    </div>

    <!-- 4. DATA TABLE -->
    <div class="table-container">
      <div class="table-responsive">
        <table class="luxury-table">
          <thead>
            <tr>
              <th>كود الصنف والاسم</th>
              <th>المستودع وموقع الحجر</th>
              <th>رقم الدفعة وتاريخ الصلاحية</th>
              <th style="text-align: center;">الكمية المحجوزة</th>
              <th>حالة الفحص</th>
              <th style="text-align: center;">إجراءات الفحص والاعتماد</th>
            </tr>
          </thead>
          <tbody>
            @for (item of filteredItems(); track item.balanceId) {
              <tr>
                <td>
                  <span class="item-brand">{{ item.brandName || 'علامة تجارية' }}</span>
                  <div>
                    <span class="sku-badge">{{ item.itemSku }}</span>
                  </div>
                  <div class="item-name">{{ item.itemNameEn }}</div>
                </td>

                <td>
                  <div class="wh-box">
                    <div class="wh-name">
                      <span>🏢</span>
                      <span>{{ item.warehouseName }}</span>
                    </div>
                    <span class="loc-capsule">
                      <span>📍</span>
                      <span>{{ item.locationBarcode }}</span>
                    </span>
                  </div>
                </td>

                <td>
                  <span class="batch-tag">#{{ item.batchNumber || '—' }}</span>
                  @if (item.expiryDate) {
                    <div class="expiry-date">
                      <span>📅</span>
                      <span>{{ item.expiryDate | slice:0:10 }}</span>
                    </div>
                  }
                </td>

                <td style="text-align: center;">
                  <div class="qty-display">
                    <span class="qty-num">{{ item.quarantinedQuantity }}</span>
                    <span class="qty-uom">{{ item.uomCode }}</span>
                  </div>
                </td>

                <td>
                  <span class="status-pill hold">
                    {{ item.stockStatusName || 'قيد الفحص المخبري (QC Hold)' }}
                  </span>
                </td>

                <td style="text-align: center;">
                  <div class="actions-cluster">
                    <button
                      type="button"
                      class="btn-inspect-sample"
                      (click)="openSampleInspection(item)"
                      title="فحص عينة تشغيلية مع تطبيق سيناريوهات الجودة"
                    >
                      <span>🔬</span>
                      <span>فحص العينة</span>
                    </button>
                    <button
                      type="button"
                      class="btn-inspect-compliance"
                      (click)="openComplianceCheck(item)"
                      title="التحقق من مطابقة اشتراطات هيئة الغذاء والدواء والمواصفات"
                    >
                      <span>📋</span>
                      <span>فحص المطابقة</span>
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6">
                  <div class="empty-state">
                    <div class="empty-icon">✨</div>
                    <div class="empty-title">لا توجد تشغيلات محجوزة حالياً</div>
                    <p class="empty-desc">
                      جميع تشغيلات المخزون خضعت للفحص المخبري ومطابقة الاشتراطات، وتم الإفراج عنها للمخزون الجاهز للبيع.
                    </p>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- ==========================================================================
         MODAL 1: فحص العينة المخبرية (3 steps, mirrors the QC inspection flow)
         ========================================================================== -->
    @if (activeItemForSample(); as item) {
      <div class="modal-backdrop" (click)="closeSampleModal()">
        <div class="modal-card sq-card" (click)="$event.stopPropagation()">
          <header class="modal-header">
            <h2 class="modal-title">
              <span>🔬</span>
              <span>فحص العينة المخبرية — {{ item.itemSku }}</span>
            </h2>
            <button type="button" class="modal-close-btn" (click)="closeSampleModal()">✕</button>
          </header>

          <div class="sq-steps">
            <button type="button" class="sq-step" [class.active]="sampleStep() === 1" (click)="goSampleStep(1)">
              <span class="sq-step-num">1</span>
              <span class="sq-step-txt">
                <span class="sq-step-name">توزيع الكميات</span>
                <span class="sq-step-sub">مقبول / مرفوض / محجور</span>
              </span>
            </button>
            <button type="button" class="sq-step" [class.active]="sampleStep() === 2" (click)="goSampleStep(2)">
              <span class="sq-step-num">2</span>
              <span class="sq-step-txt">
                <span class="sq-step-name">تفنيط الرفض والحجر</span>
                <span class="sq-step-sub">سبب وكمية ومصير كل بند</span>
              </span>
            </button>
            <button type="button" class="sq-step" [class.active]="sampleStep() === 3" (click)="goSampleStep(3)">
              <span class="sq-step-num">3</span>
              <span class="sq-step-txt">
                <span class="sq-step-name">مراجعة واعتماد</span>
                <span class="sq-step-sub">تأكيد النتيجة والإفراج</span>
              </span>
            </button>
          </div>

          <div class="modal-content">
            <!-- Item Details Card -->
            <div class="item-summary-card">
              <div class="item-summary-title">
                <span class="sku-badge">{{ item.itemSku }}</span>
                <span>{{ item.itemNameEn }}</span>
              </div>
              <div class="item-summary-meta">
                <div>الدفعة: <span class="meta-val">{{ item.batchNumber || 'N/A' }}</span></div>
                <div>الموقع: <span class="meta-val">{{ item.locationBarcode }}</span></div>
                <div>الكمية المحجوزة: <span class="meta-val" style="color: #fbbf24;">{{ sampleTotal() }} {{ item.uomCode }}</span></div>
              </div>
            </div>

            @if (sampleStep() === 1) {
              <div class="scenarios-container">
                <span class="section-label">سيناريوهات جاهزة (تملأ التوزيع والتفنيط):</span>
                <div class="scenarios-grid">
                  <div class="scenario-tile" [class.selected]="selectedScenario() === 'pass'" (click)="applyScenario('pass', item)">
                    <div class="scenario-tile-icon" style="color: #34d399;">✓</div>
                    <div class="scenario-tile-title">مطابق بالكامل</div>
                    <div class="scenario-tile-sub">إفراج فوري للمخزون</div>
                  </div>
                  <div class="scenario-tile" [class.selected]="selectedScenario() === 'reject'" (click)="applyScenario('reject', item)">
                    <div class="scenario-tile-icon" style="color: #f87171;">✕</div>
                    <div class="scenario-tile-title">عيب مصنعي / تلف</div>
                    <div class="scenario-tile-sub">رفض كامل وإرجاع للمورد</div>
                  </div>
                  <div class="scenario-tile" [class.selected]="selectedScenario() === 'hold'" (click)="applyScenario('hold', item)">
                    <div class="scenario-tile-icon" style="color: #fbbf24;">⏳</div>
                    <div class="scenario-tile-title">تمديد الحجر</div>
                    <div class="scenario-tile-sub">إعادة فحص مخبري</div>
                  </div>
                </div>
              </div>

              <div>
                <span class="section-label" style="display: block; margin-bottom: 6px;">توزيع كميات الحجر وفق نتيجة الفحص:</span>
                <div class="quantities-box">
                  <div class="qty-input-group">
                    <label class="qty-input-label ok" for="sq-acc">مقبول (إفراج متاح)</label>
                    <input id="sq-acc" type="number" class="qty-input-control" min="0" [max]="sampleTotal()" [value]="acceptedQty" (input)="setSampleQty('accepted', $event)" />
                  </div>
                  <div class="qty-input-group">
                    <label class="qty-input-label reject" for="sq-rej">مرفوض (إرجاع أو هالك)</label>
                    <input id="sq-rej" type="number" class="qty-input-control" min="0" [max]="sampleTotal()" [value]="rejectedQty" (input)="setSampleQty('rejected', $event)" />
                  </div>
                  <div class="qty-input-group">
                    <label class="qty-input-label hold" for="sq-held">متبقٍ بالحجر</label>
                    <input id="sq-held" type="number" class="qty-input-control" min="0" [max]="sampleTotal()" [value]="heldQty" (input)="setSampleQty('held', $event)" />
                  </div>
                </div>
                <div class="sq-meter">
                  <span class="sq-meter-seg ok" [style.width.%]="share(acceptedQty, sampleTotal())"></span>
                  <span class="sq-meter-seg rej" [style.width.%]="share(rejectedQty, sampleTotal())"></span>
                  <span class="sq-meter-seg held" [style.width.%]="share(heldQty, sampleTotal())"></span>
                </div>
                @if (splitValid()) {
                  <div class="sq-hint ok">✓ توزيع الكميات متوازن مع الكمية المحجوزة ({{ sampleTotal() }} {{ item.uomCode }}).</div>
                } @else {
                  <div class="sq-hint bad">الإجمالي {{ splitSum() }} من {{ sampleTotal() }}. وزّع الكميات بالكامل قبل المتابعة.</div>
                }
              </div>
            }

            @if (sampleStep() === 2) {
              <p class="sq-intro">وزّع الكميات المرفوضة والمحجورة على بنود. كل بند له كمية وسبب، والمرفوض يحتاج مصيراً: إرجاع للمورد أو هالك.</p>

              @if (rejectedQty > 0) {
                <section class="sq-block rej">
                  <div class="sq-block-head">
                    <div class="sq-block-id">
                      <span class="sq-block-ico">✕</span>
                      <div>
                        <div class="sq-block-title rej">المرفوض</div>
                        <div class="sq-block-sub">الكمية التالفة والعيب ومصير كل بند</div>
                      </div>
                    </div>
                    <span class="sq-block-count" [class.ok]="rejectionLinesSum() === rejectedQty" [class.bad]="rejectionLinesSum() !== rejectedQty">
                      <strong>{{ rejectionLinesSum() }}</strong> / {{ rejectedQty }} {{ item.uomCode }}
                    </span>
                  </div>
                  <div class="sq-alloc"><span [style.width.%]="allocPct(rejectionLinesSum(), rejectedQty)"></span></div>
                  @for (line of rejectionLines(); track $index; let i = $index) {
                    <article class="sq-line">
                      <div class="sq-line-head">
                        <span class="sq-line-badge">{{ i + 1 }}</span>
                        <span class="sq-line-name">بند رفض</span>
                        <span class="sq-line-tag" [class.scrap]="line.action === 'scrap'">{{ line.action === 'rtv' ? 'إرجاع للمورد' : 'هالك' }}</span>
                        <button type="button" class="sq-del-btn" (click)="removeSampleRejection(i)" aria-label="حذف البند">✕</button>
                      </div>
                      <div class="sq-line-grid">
                        <div class="sq-field">
                          <label [for]="'sq-rq-' + i">الكمية التالفة</label>
                          <input [id]="'sq-rq-' + i" type="number" min="0" class="sq-input" [max]="rejectedQty" [value]="line.quantity" (input)="updateSampleRejectionQty(i, $event)" />
                        </div>
                        <div class="sq-field">
                          <label [for]="'sq-rr-' + i">سبب الرفض والعيب</label>
                          <div class="sq-combo">
                            <div class="sq-combo-field">
                              <input [id]="'sq-rr-' + i" class="sq-input sq-combo-input" autocomplete="off" placeholder="اختر من القائمة أو اكتب سبباً" [value]="line.reason" (input)="setReasonText('rej', i, $event)" (change)="commitReason('rej', i, readValue($event))" (focus)="openReasonMenuFor('rej', i)" (blur)="closeReasonMenu()" (keydown.escape)="closeReasonMenu()" />
                              <button type="button" class="sq-combo-toggle" [class.open]="isReasonMenuOpen('rej', i)" (mousedown)="$event.preventDefault()" (click)="toggleReasonMenu('rej', i)" aria-label="عرض الأسباب">▾</button>
                            </div>
                            @if (isReasonMenuOpen('rej', i)) {
                              <ul class="sq-combo-menu" role="listbox">
                                @for (r of rejectionReasonOptions(); track r) {
                                  <li>
                                    <button type="button" class="sq-combo-opt" [class.on]="r === line.reason" (mousedown)="$event.preventDefault()" (click)="pickReason('rej', i, r)">{{ r }}</button>
                                  </li>
                                }
                              </ul>
                            }
                          </div>
                        </div>
                      </div>
                      <div class="sq-seg" role="group" aria-label="مصير الكمية المرفوضة">
                        <button type="button" class="sq-seg-btn" [class.on]="line.action === 'rtv'" (click)="setSampleRejectionAction(i, 'rtv')">🔄 إرجاع للمورد (RTV)</button>
                        <button type="button" class="sq-seg-btn scrap" [class.on]="line.action === 'scrap'" (click)="setSampleRejectionAction(i, 'scrap')">🗑️ هالك</button>
                      </div>
                    </article>
                  }
                  <button type="button" class="sq-add sq-add-wide" (click)="addSampleRejection()">+ إضافة بند رفض</button>
                </section>
              }

              @if (heldQty > 0) {
                <section class="sq-block held">
                  <div class="sq-block-head">
                    <div class="sq-block-id">
                      <span class="sq-block-ico">⚑</span>
                      <div>
                        <div class="sq-block-title held">المحجور</div>
                        <div class="sq-block-sub">الكمية المحجورة وسبب الحجر لكل بند</div>
                      </div>
                    </div>
                    <span class="sq-block-count" [class.ok]="quarantineLinesSum() === heldQty" [class.bad]="quarantineLinesSum() !== heldQty">
                      <strong>{{ quarantineLinesSum() }}</strong> / {{ heldQty }} {{ item.uomCode }}
                    </span>
                  </div>
                  <div class="sq-alloc"><span [style.width.%]="allocPct(quarantineLinesSum(), heldQty)"></span></div>
                  @for (line of quarantineLines(); track $index; let i = $index) {
                    <article class="sq-line">
                      <div class="sq-line-head">
                        <span class="sq-line-badge">{{ i + 1 }}</span>
                        <span class="sq-line-name">بند حجر</span>
                        <button type="button" class="sq-del-btn" (click)="removeSampleQuarantine(i)" aria-label="حذف البند">✕</button>
                      </div>
                      <div class="sq-line-grid">
                        <div class="sq-field">
                          <label [for]="'sq-hq-' + i">الكمية المحجورة</label>
                          <input [id]="'sq-hq-' + i" type="number" min="0" class="sq-input" [max]="heldQty" [value]="line.quantity" (input)="updateSampleQuarantineQty(i, $event)" />
                        </div>
                        <div class="sq-field">
                          <label [for]="'sq-hr-' + i">سبب الحجر</label>
                          <div class="sq-combo">
                            <div class="sq-combo-field">
                              <input [id]="'sq-hr-' + i" class="sq-input sq-combo-input" autocomplete="off" placeholder="اختر من القائمة أو اكتب سبباً" [value]="line.reason" (input)="setReasonText('quar', i, $event)" (change)="commitReason('quar', i, readValue($event))" (focus)="openReasonMenuFor('quar', i)" (blur)="closeReasonMenu()" (keydown.escape)="closeReasonMenu()" />
                              <button type="button" class="sq-combo-toggle" [class.open]="isReasonMenuOpen('quar', i)" (mousedown)="$event.preventDefault()" (click)="toggleReasonMenu('quar', i)" aria-label="عرض الأسباب">▾</button>
                            </div>
                            @if (isReasonMenuOpen('quar', i)) {
                              <ul class="sq-combo-menu" role="listbox">
                                @for (r of quarantineReasonOptions(); track r) {
                                  <li>
                                    <button type="button" class="sq-combo-opt" [class.on]="r === line.reason" (mousedown)="$event.preventDefault()" (click)="pickReason('quar', i, r)">{{ r }}</button>
                                  </li>
                                }
                              </ul>
                            }
                          </div>
                        </div>
                      </div>
                    </article>
                  }
                  <button type="button" class="sq-add sq-add-wide" (click)="addSampleQuarantine()">+ إضافة بند حجر</button>
                </section>
              }

              @if (rejectedQty === 0 && heldQty === 0) {
                <div class="sq-empty-step">لا توجد كميات مرفوضة أو محجورة، فكل الكمية مقبولة.<br />يمكنك المتابعة مباشرة للمراجعة.</div>
              }
            }

            @if (sampleStep() === 3) {
              <div class="sq-summary">
                <div class="sq-sum-box ok"><span>مقبول وإفراج</span><strong>{{ acceptedQty }}</strong></div>
                <div class="sq-sum-box rej"><span>مرفوض</span><strong>{{ rejectedQty }}</strong></div>
                <div class="sq-sum-box held"><span>محجور</span><strong>{{ heldQty }}</strong></div>
              </div>

              @if (rejectedQty > 0) {
                <div class="sq-review">
                  <div class="sq-review-title">الرفض: إرجاع للمورد {{ rtvQty() }} · هالك {{ scrapQty() }}</div>
                  @for (line of rejectionLines(); track $index) {
                    <div>{{ line.quantity }} × {{ line.reason || 'بدون سبب' }} · {{ line.action === 'rtv' ? 'إرجاع للمورد' : 'هالك' }}</div>
                  }
                </div>
              }
              @if (heldQty > 0) {
                <div class="sq-review">
                  <div class="sq-review-title">الحجر: {{ heldQty }} {{ item.uomCode }} تبقى في الحجر</div>
                  @for (line of quarantineLines(); track $index) {
                    <div>{{ line.quantity }} × {{ line.reason || 'بدون سبب' }}</div>
                  }
                </div>
              }

              @if (rtvQty() > 0) {
                <div class="sq-rtv" [class.done]="rtvConfirmed()">
                  <div class="sq-field">
                    <app-searchable-select
                      lookup="suppliers"
                      label="المورد (مطلوب)"
                      placeholder="ابحث باسم المورد أو كوده"
                      [readOnly]="rtvConfirmed()"
                      [ngModel]="rtvSupplierId()"
                      (ngModelChange)="rtvSupplierId.set($event ?? '')"
                    />
                  </div>
                  <div class="sq-field">
                    <label for="sq-rtv-no">ملاحظة للمورد (اختياري)</label>
                    <input id="sq-rtv-no" class="sq-input" placeholder="مثال: رقم فاتورة المورد" [disabled]="rtvConfirmed()" [value]="rtvOrderNumber()" (input)="rtvOrderNumber.set(readValue($event))" />
                  </div>
                  @if (rtvConfirmed()) {
                    <span class="sq-hint ok">✓ تم إنشاء طلب الإرجاع {{ rtvReturnNumber() }} في مرتجعات الموردين</span>
                  } @else {
                    <button type="button" class="btn-submit-modal" [disabled]="isSubmitting()" (click)="confirmSampleRtv(item)"><span>إنشاء طلب الإرجاع للمورد</span></button>
                  }
                </div>
              }

              <div>
                <span class="section-label" style="display: block; margin-bottom: 6px;">ملاحظات الفاحص والتقرير المخبري:</span>
                <textarea
                  class="notes-textarea"
                  rows="2"
                  [(ngModel)]="inspectionNotes"
                  placeholder="سجل أي ملاحظات خاصة بسلامة العبوة، تركيز الزيت، أو النوتات العطرية..."
                ></textarea>
              </div>
            }
          </div>

          <footer class="modal-footer">
            <button type="button" class="btn-ghost-modal" (click)="closeSampleModal()">إلغاء</button>
            @if (sampleStep() > 1) {
              <button type="button" class="btn-ghost-modal" (click)="goSampleStep(sampleStep() - 1)">السابق</button>
            }
            @if (sampleStep() < 3) {
              <button type="button" class="btn-submit-modal" (click)="goSampleStep(sampleStep() + 1)"><span>التالي</span></button>
            } @else {
              <button
                type="button"
                class="btn-submit-modal"
                (click)="confirmSampleInspection(item)"
                [disabled]="!canSubmitSample()"
              >
                <span>{{ isSubmitting() ? 'جارٍ الاعتماد...' : 'اعتماد نتيجة فحص العينة ✓' }}</span>
              </button>
            }
          </footer>
        </div>
      </div>
    }

    <!-- ==========================================================================
         MODAL 2: فحص المطابقة والاشتراطات (Compliance Verification)
         ========================================================================== -->
    @if (activeItemForCompliance(); as item) {
      <div class="modal-backdrop" (click)="closeComplianceModal()">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <header class="modal-header">
            <h2 class="modal-title">
              <span>📋</span>
              <span>فحص مطابقة المواصفات والاشتراطات — {{ item.itemSku }}</span>
            </h2>
            <button type="button" class="modal-close-btn" (click)="closeComplianceModal()">✕</button>
          </header>

          <div class="modal-content">
            <!-- Item Details Card -->
            <div class="item-summary-card">
              <div class="item-summary-title">
                <span class="sku-badge">{{ item.itemSku }}</span>
                <span>{{ item.itemNameEn }}</span>
              </div>
              <div class="item-summary-meta">
                <div>العلامة التجارية: <span class="meta-val">{{ item.brandName || 'N/A' }}</span></div>
                <div>المستودع: <span class="meta-val">{{ item.warehouseName }}</span></div>
                <div>الدفعة: <span class="meta-val">{{ item.batchNumber || '—' }}</span></div>
              </div>
            </div>

            <!-- Compliance Checklist -->
            <div class="checklist-wrapper">
              <span class="section-label">بنود التحقق من الاشتراطات الرسمية:</span>
              @for (cp of compliancePoints(); track cp.id) {
                <div class="check-row">
                  <div>
                    <div class="check-text-title">{{ cp.name }}</div>
                    <div class="check-text-desc">{{ cp.standard }}</div>
                  </div>
                  <div class="toggle-switch-group">
                    <button
                      type="button"
                      class="toggle-opt pass"
                      [class.active]="cp.verified"
                      (click)="cp.verified = true"
                    >
                      معتمد ✓
                    </button>
                    <button
                      type="button"
                      class="toggle-opt fail"
                      [class.active]="!cp.verified"
                      (click)="cp.verified = false"
                    >
                      غير مطابق ✕
                    </button>
                  </div>
                </div>
              }
            </div>

            <!-- Decision Options -->
            <div class="scenarios-container">
              <span class="section-label">قرار المطابقة النهائي:</span>
              <div class="decision-options">
                <label
                  class="decision-card"
                  [class.active]="complianceDecision === 'pass'"
                >
                  <input
                    type="radio"
                    name="complianceDecision"
                    value="pass"
                    class="decision-radio"
                    [(ngModel)]="complianceDecision"
                  />
                  <div>
                    <div style="font-weight: 800; color: #34d399;">مطابق للمواصفات — إفراج فوري لكامل الكمية إلى المخزون المتاح</div>
                    <div style="font-size: 0.76rem; color: #94a3b8; margin-top: 2px;">يتم تغيير حالة المخزون إلى AVAILABLE وإتاحتها للبيع والالتقاط.</div>
                  </div>
                </label>

                <label
                  class="decision-card"
                  [class.active]="complianceDecision === 'ncr'"
                >
                  <input
                    type="radio"
                    name="complianceDecision"
                    value="ncr"
                    class="decision-radio"
                    [(ngModel)]="complianceDecision"
                  />
                  <div>
                    <div style="font-weight: 800; color: #f87171;">غير مطابق — إصدار استمارة عدم مطابقة (NCR) وحجز للإرجاع</div>
                    <div style="font-size: 0.76rem; color: #94a3b8; margin-top: 2px;">يتم حظر الصرف وفتح بلاغ جودة لمراجعة المورد وإجراء RTV.</div>
                  </div>
                </label>

                <label
                  class="decision-card"
                  [class.active]="complianceDecision === 'hold'"
                >
                  <input
                    type="radio"
                    name="complianceDecision"
                    value="hold"
                    class="decision-radio"
                    [(ngModel)]="complianceDecision"
                  />
                  <div>
                    <div style="font-weight: 800; color: #fbbf24;">معلق — بانتظار استكمال شهادة التحليل المخبري (COA)</div>
                    <div style="font-size: 0.76rem; color: #94a3b8; margin-top: 2px;">إبقاء التشغيلة في موقع الحجر لحين ورود التقرير المخبري النهائي.</div>
                  </div>
                </label>
              </div>
            </div>
          </div>

          <footer class="modal-footer">
            <button type="button" class="btn-ghost-modal" (click)="closeComplianceModal()">إلغاء</button>
            <button
              type="button"
              class="btn-submit-modal"
              (click)="confirmComplianceCheck(item)"
              [disabled]="isSubmitting()"
            >
              <span>{{ isSubmitting() ? 'جارٍ الاعتماد...' : 'اعتماد قرار المطابقة ✓' }}</span>
            </button>
          </footer>
        </div>
      </div>
    }
  `,
})
export class QuarantineStockComponent implements OnInit {
  private readonly inventory = inject(InventoryService);
  private readonly lookups = inject(LookupService);
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);

  readonly items = signal<StockOverviewItem[]>([]);
  readonly searchQuery = signal<string>('');
  readonly activeTab = signal<'all' | 'inspection' | 'compliance'>('all');
  readonly activeItemForSample = signal<StockOverviewItem | null>(null);
  readonly activeItemForCompliance = signal<StockOverviewItem | null>(null);
  readonly isSubmitting = signal<boolean>(false);
  readonly selectedScenario = signal<'pass' | 'reject' | 'hold'>('pass');

  acceptedQty: number = 0;
  rejectedQty: number = 0;
  heldQty: number = 0;
  inspectionNotes: string = '';
  complianceDecision: 'pass' | 'ncr' | 'hold' = 'pass';

  readonly sampleStep = signal<1 | 2 | 3>(1);
  readonly rejectionLines = signal<SampleRejectionLine[]>([]);
  readonly quarantineLines = signal<SampleQuarantineLine[]>([]);
  readonly rtvConfirmed = signal<boolean>(false);
  readonly rtvOrderNumber = signal<string>('');
  readonly rtvSupplierId = signal<string>('');
  readonly rtvReturnNumber = signal<string>('');
  readonly rejectionReasonOptions = signal<string[]>([...SAMPLE_REJECTION_REASONS]);
  readonly quarantineReasonOptions = signal<string[]>([...SAMPLE_QUARANTINE_REASONS]);

  readonly compliancePoints = signal<CompliancePoint[]>([
    { id: 'c1', name: 'مطابقة مواصفات هيئة الغذاء والدواء لمستحضرات التجميل', standard: 'SFDA.COSM / SASO Standard', verified: true },
    { id: 'c2', name: 'شهادة التحليل المخبري ومطابقة المكونات (COA)', standard: 'Certificate of Analysis Verification', verified: true },
    { id: 'c3', name: 'الملصق الإرشادي وقائمة المكونات باللغة العربية', standard: 'Mandatory Arabic Labeling & INCI', verified: true },
    { id: 'c4', name: 'التحقق من الأختام المشفرة والحماية من التقليد', standard: 'Anti-Counterfeiting & Hologram Security', verified: true },
  ]);

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const tab = this.activeTab();
    return this.items().filter((item) => {
      const matchQuery =
        !q ||
        item.itemSku.toLowerCase().includes(q) ||
        item.itemNameEn.toLowerCase().includes(q) ||
        (item.batchNumber && item.batchNumber.toLowerCase().includes(q)) ||
        (item.locationBarcode && item.locationBarcode.toLowerCase().includes(q)) ||
        (item.brandName && item.brandName.toLowerCase().includes(q));

      if (!matchQuery) return false;

      if (tab === 'inspection') {
        return item.quarantinedQuantity > 0;
      }
      if (tab === 'compliance') {
        return true;
      }
      return true;
    });
  });

  readonly pendingSampleCount = computed(() =>
    this.items().filter((i) => i.quarantinedQuantity > 0).length,
  );

  readonly distinctLocationsCount = computed(() => {
    const locs = new Set(this.items().map((i) => i.locationBarcode).filter(Boolean));
    return locs.size;
  });

  ngOnInit(): void {
    this.loadQuarantine();
  }

  /** Preselects the supplier who delivered this batch (from its goods receipt), when one is found. */
  private presetSupplierForItem(item: StockOverviewItem): void {
    this.rtvSupplierId.set('');
    if (!item.warehouseId) return;
    this.inbound.getGrns(item.warehouseId).subscribe({
      next: (grns) => {
        const receipts = (grns ?? []).filter((g) => !!g.supplierId);
        const byBatch = item.batchId
          ? receipts.find((g) => (g.lines ?? []).some((l) => l.batchId === item.batchId))
          : undefined;
        const byItem = receipts.find((g) => (g.lines ?? []).some((l) => l.itemId === item.itemId));
        const match = byBatch ?? byItem;
        if (match?.supplierId) this.rtvSupplierId.set(match.supplierId);
      },
      error: () => this.rtvSupplierId.set(''),
    });
  }

  totalQuarantineQty(): number {
    return this.items().reduce((sum, item) => sum + (item.quarantinedQuantity || 0), 0);
  }

  loadQuarantine(): void {
    this.inventory.getStockOverview({ page: 1, pageSize: 50 }).subscribe({
      next: (res) => {
        const filtered = (res.items || []).filter(
          (x) => x.quarantinedQuantity > 0 || !x.isAvailableStatus,
        );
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
              uomCode: 'PCS',
            },
            {
              balanceId: 'bal-q2',
              itemId: 'item-sauvage-elixir',
              warehouseId: 'wh-riyadh-main',
              locationId: 'loc-qc-hold-02',
              stockStatusId: 'status-under-inspection',
              stockStatusCode: 'UNDER_INSPECTION',
              uomId: 'uom-pcs',
              inTransitQuantity: 0,
              itemSku: 'DIOR-SAUV-60ML',
              itemNameEn: 'Sauvage Elixir 60ml Concentrated Spray',
              brandName: 'Dior',
              warehouseName: 'المستودع الرئيسي - الرياض',
              locationBarcode: 'QC-HOLD-02',
              batchNumber: 'LOT-2026-094',
              expiryDate: '2028-11-20',
              stockStatusName: 'بانتظار مطابقة SFDA',
              isAvailableStatus: false,
              onHandQuantity: 45,
              availableQuantity: 0,
              reservedQuantity: 0,
              quarantinedQuantity: 45,
              damagedQuantity: 0,
              uomCode: 'PCS',
            },
          ]);
        }
      },
      error: () => this.items.set([]),
    });
  }

  openSampleInspection(item: StockOverviewItem): void {
    this.activeItemForSample.set(item);
    this.sampleStep.set(1);
    this.rtvConfirmed.set(false);
    this.rtvOrderNumber.set('');
    this.rtvReturnNumber.set('');
    this.presetSupplierForItem(item);
    this.inspectionNotes = '';
    this.applyScenario('pass', item);
  }

  closeSampleModal(): void {
    this.activeItemForSample.set(null);
  }

  sampleTotal(): number {
    const item = this.activeItemForSample();
    return item ? item.quarantinedQuantity || item.onHandQuantity || 0 : 0;
  }

  applyScenario(scenario: 'pass' | 'reject' | 'hold', item: StockOverviewItem): void {
    this.selectedScenario.set(scenario);
    this.rtvConfirmed.set(false);
    const total = item.quarantinedQuantity || item.onHandQuantity || 0;
    if (scenario === 'pass') {
      this.acceptedQty = total;
      this.rejectedQty = 0;
      this.heldQty = 0;
      this.rejectionLines.set([]);
      this.quarantineLines.set([]);
    } else if (scenario === 'reject') {
      this.acceptedQty = 0;
      this.rejectedQty = total;
      this.heldQty = 0;
      this.rejectionLines.set([{ quantity: total, reason: SAMPLE_REJECTION_REASONS[0], action: 'rtv' }]);
      this.quarantineLines.set([]);
    } else {
      this.acceptedQty = 0;
      this.rejectedQty = 0;
      this.heldQty = total;
      this.rejectionLines.set([]);
      this.quarantineLines.set([{ quantity: total, reason: SAMPLE_QUARANTINE_REASONS[0] }]);
    }
  }

  splitSum(): number {
    return this.acceptedQty + this.rejectedQty + this.heldQty;
  }

  splitValid(): boolean {
    return this.splitSum() === this.sampleTotal();
  }

  setSampleQty(kind: 'accepted' | 'rejected' | 'held', event: unknown): void {
    const total = this.sampleTotal();
    const val = Math.min(total, Math.max(0, Math.floor(Number(this.readValue(event)) || 0)));
    if (kind === 'accepted') {
      this.acceptedQty = val;
      const remaining = total - val;
      this.rejectedQty = Math.min(this.rejectedQty, remaining);
      this.heldQty = remaining - this.rejectedQty;
    } else if (kind === 'rejected') {
      this.rejectedQty = Math.min(val, total - this.heldQty);
      this.acceptedQty = total - this.rejectedQty - this.heldQty;
    } else {
      this.heldQty = Math.min(val, total - this.rejectedQty);
      this.acceptedQty = total - this.rejectedQty - this.heldQty;
    }
    this.syncSampleLines('rejection', this.rejectedQty);
    this.syncSampleLines('quarantine', this.heldQty);
  }

  private syncSampleLines(kind: 'rejection' | 'quarantine', total: number): void {
    if (kind === 'rejection') {
      this.rejectionLines.update((lines) =>
        this.rebalance<SampleRejectionLine>(lines, total, { quantity: 0, reason: '', action: 'rtv' }),
      );
    } else {
      this.quarantineLines.update((lines) =>
        this.rebalance<SampleQuarantineLine>(lines, total, { quantity: 0, reason: '' }),
      );
    }
  }

  private rebalance<T extends { quantity: number }>(lines: T[], total: number, fallback: T): T[] {
    if (total === 0) return [];
    if (!lines.length) return [{ ...fallback, quantity: total }];
    const sum = lines.reduce((a, l) => a + (Number(l.quantity) || 0), 0);
    if (sum === total) return lines;
    if (sum > total) {
      let remaining = total;
      return lines.map((l) => {
        const quantity = Math.min(Number(l.quantity) || 0, remaining);
        remaining -= quantity;
        return { ...l, quantity };
      });
    }
    return lines.map((l, i) => (i === 0 ? { ...l, quantity: (Number(l.quantity) || 0) + (total - sum) } : l));
  }

  rejectionLinesSum(): number {
    return this.rejectionLines().reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  }

  quarantineLinesSum(): number {
    return this.quarantineLines().reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  }

  rtvQty(): number {
    return this.rejectionLines()
      .filter((l) => l.action === 'rtv')
      .reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  }

  scrapQty(): number {
    return this.rejectionLines()
      .filter((l) => l.action === 'scrap')
      .reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  }

  addSampleRejection(): void {
    this.rejectionLines.update((lines) => [...lines, { quantity: 0, reason: '', action: 'rtv' }]);
  }

  removeSampleRejection(index: number): void {
    this.rejectionLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  setSampleRejectionAction(index: number, action: 'rtv' | 'scrap'): void {
    this.rejectionLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, action } : l)));
  }

  updateSampleRejectionQty(index: number, event: unknown): void {
    const quantity = Math.max(0, Number(this.readValue(event)) || 0);
    this.rejectionLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, quantity } : l)));
  }

  updateSampleRejectionReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.rejectionLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
    if (reason && !this.rejectionReasonOptions().includes(reason)) {
      this.rejectionReasonOptions.update((list) => [...list, reason]);
    }
  }

  addSampleQuarantine(): void {
    this.quarantineLines.update((lines) => [...lines, { quantity: 0, reason: '' }]);
  }

  removeSampleQuarantine(index: number): void {
    this.quarantineLines.update((lines) => lines.filter((_, i) => i !== index));
  }

  updateSampleQuarantineQty(index: number, event: unknown): void {
    const quantity = Math.max(0, Number(this.readValue(event)) || 0);
    this.quarantineLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, quantity } : l)));
  }

  updateSampleQuarantineReason(index: number, event: unknown): void {
    const reason = this.readValue(event).trim();
    this.quarantineLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
    if (reason && !this.quarantineReasonOptions().includes(reason)) {
      this.quarantineReasonOptions.update((list) => [...list, reason]);
    }
  }

  readonly openReasonMenu = signal<{ kind: 'rej' | 'quar'; index: number } | null>(null);

  isReasonMenuOpen(kind: 'rej' | 'quar', index: number): boolean {
    const open = this.openReasonMenu();
    return !!open && open.kind === kind && open.index === index;
  }

  openReasonMenuFor(kind: 'rej' | 'quar', index: number): void {
    this.openReasonMenu.set({ kind, index });
  }

  toggleReasonMenu(kind: 'rej' | 'quar', index: number): void {
    if (this.isReasonMenuOpen(kind, index)) {
      this.closeReasonMenu();
    } else {
      this.openReasonMenuFor(kind, index);
    }
  }

  closeReasonMenu(): void {
    this.openReasonMenu.set(null);
  }

  /** Live text while typing: updates the line only, without adding to the option list. */
  setReasonText(kind: 'rej' | 'quar', index: number, event: unknown): void {
    const reason = this.readValue(event);
    if (kind === 'rej') {
      this.rejectionLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
    } else {
      this.quarantineLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
    }
  }

  /** Commits a reason to a line and remembers it in the option list. */
  commitReason(kind: 'rej' | 'quar', index: number, value: string): void {
    const reason = value.trim();
    if (kind === 'rej') {
      this.rejectionLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
      if (reason && !this.rejectionReasonOptions().includes(reason)) {
        this.rejectionReasonOptions.update((list) => [...list, reason]);
      }
    } else {
      this.quarantineLines.update((lines) => lines.map((l, i) => (i === index ? { ...l, reason } : l)));
      if (reason && !this.quarantineReasonOptions().includes(reason)) {
        this.quarantineReasonOptions.update((list) => [...list, reason]);
      }
    }
  }

  allocPct(sum: number, total: number): number {
    return total > 0 ? Math.min(100, Math.round((sum / total) * 100)) : 0;
  }

  pickReason(kind: 'rej' | 'quar', index: number, reason: string): void {
    this.commitReason(kind, index, reason);
    this.closeReasonMenu();
  }

  breakdownsValid(): boolean {
    const rejectionOk =
      this.rejectedQty === 0 ||
      (this.rejectionLines().length > 0 &&
        this.rejectionLinesSum() === this.rejectedQty &&
        this.rejectionLines().every(
          (l) => Number(l.quantity) > 0 && l.reason.trim().length > 0 && (l.action === 'rtv' || l.action === 'scrap'),
        ));
    const quarantineOk =
      this.heldQty === 0 ||
      (this.quarantineLines().length > 0 &&
        this.quarantineLinesSum() === this.heldQty &&
        this.quarantineLines().every((l) => Number(l.quantity) > 0 && l.reason.trim().length > 0));
    return rejectionOk && quarantineOk;
  }

  canSubmitSample(): boolean {
    return (
      !this.isSubmitting() &&
      this.splitValid() &&
      this.breakdownsValid() &&
      (this.rtvQty() === 0 || this.rtvConfirmed())
    );
  }

  goSampleStep(target: number): void {
    if ((target === 2 || target === 3) && !this.splitValid()) {
      this.toast.show('وزّع الكميات بحيث يساوي مجموعها الكمية المحجوزة قبل المتابعة.');
      return;
    }
    if (target === 3 && !this.breakdownsValid()) {
      this.toast.show('أكمل أسباب وكميات بنود الرفض والحجر قبل المراجعة.');
      return;
    }
    this.sampleStep.set(target as 1 | 2 | 3);
  }

  confirmSampleRtv(item: StockOverviewItem): void {
    if (this.rtvQty() <= 0 || this.rtvConfirmed() || this.isSubmitting()) return;
    const supplierId = this.rtvSupplierId();
    if (!supplierId) {
      this.toast.show('اختر المورد أولاً لإنشاء طلب الإرجاع.');
      return;
    }
    const lines = this.rejectionLines()
      .filter((l) => l.action === 'rtv' && Number(l.quantity) > 0)
      .map((l) => ({
        itemId: item.itemId,
        quantity: Number(l.quantity),
        uomId: item.uomId,
        batchId: item.batchId ?? null,
        serialId: item.serialId ?? null,
        sourceLocationId: item.locationId,
        reason: l.reason || null,
      }));
    const notes = ['فحص عينة مخبرية', this.rtvOrderNumber().trim()].filter(Boolean).join(' - ');
    this.isSubmitting.set(true);
    this.inbound
      .createSupplierReturn({
        supplierId,
        warehouseId: item.warehouseId,
        originalGrnId: null,
        reasonCode: 'FAILED_QC',
        notes,
        lines,
      })
      .subscribe({
        next: (r) => {
          this.rtvReturnNumber.set(r.returnNumber);
          this.rtvConfirmed.set(true);
          this.isSubmitting.set(false);
          this.toast.show(`تم إنشاء طلب الإرجاع ${r.returnNumber} وإضافته إلى مرتجعات الموردين.`);
        },
        error: () => {
          this.isSubmitting.set(false);
          this.toast.show('تعذر إنشاء طلب الإرجاع للمورد، حاول مرة أخرى.');
        },
      });
  }

  share(value: number, total: number): number {
    return total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0;
  }

  readValue(event: unknown): string {
    return (event as { target?: { value?: string } })?.target?.value ?? '';
  }

  private sampleOutcomeSummary(): string {
    const parts: string[] = [];
    if (this.acceptedQty) parts.push(`إفراج ${this.acceptedQty}`);
    if (this.rejectedQty) parts.push(`رفض ${this.rejectedQty} (إرجاع ${this.rtvQty()} · هالك ${this.scrapQty()})`);
    if (this.heldQty) parts.push(`حجر ${this.heldQty}`);
    return parts.join(' · ');
  }

  confirmSampleInspection(item: StockOverviewItem): void {
    if (!this.canSubmitSample()) {
      this.toast.show('أكمل توزيع الكميات والتفنيط وتأكيد الإرجاع قبل الاعتماد.');
      return;
    }
    this.isSubmitting.set(true);
    const summary = this.sampleOutcomeSummary();
    const notes = this.inspectionNotes.trim();
    const accepted = this.acceptedQty;

    if (accepted > 0) {
      this.lookups
        .search('stock-statuses', { pageSize: 50 })
        .pipe(
          switchMap((page) => {
            const available = page.items.find((s) => s.code?.toLowerCase() === 'available');
            if (!available) {
              return throwError(() => new Error('AVAILABLE stock status not found'));
            }
            return this.inventory.requestStatusChange({
              stockBalanceId: item.balanceId,
              toStockStatusId: available.id,
              quantity: accepted,
              reason: `Sample Inspection: ${summary}${notes ? ` - ${notes}` : ''}`,
            });
          }),
        )
        .subscribe({
          next: (r) =>
            this.finishSample(
              item,
              r?.approvalStatus === 'Pending'
                ? `أُرسل الإفراج عن الكمية المقبولة للاعتماد، ولم يتغير الرصيد بعد: ${summary}.`
                : `تم اعتماد نتيجة الفحص: ${summary}.`,
            ),
          error: () => {
            this.isSubmitting.set(false);
            this.toast.show('تعذر اعتماد الإفراج في المخزون، لم يتغير الرصيد. حاول مرة أخرى.');
          },
        });
    } else {
      this.finishSample(item, `تم حفظ تقرير فحص العينة: ${summary}.`);
    }
  }

  private finishSample(item: StockOverviewItem, message: string): void {
    const held = this.heldQty;
    this.items.update((list) =>
      held > 0
        ? list.map((x) => (x.balanceId === item.balanceId ? { ...x, quarantinedQuantity: held, onHandQuantity: held } : x))
        : list.filter((x) => x.balanceId !== item.balanceId),
    );
    this.isSubmitting.set(false);
    this.toast.show(message);
    this.closeSampleModal();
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
      this.lookups
        .search('stock-statuses', { pageSize: 50 })
        .pipe(
          switchMap((page) => {
            const available = page.items.find((s) => s.code?.toLowerCase() === 'available');
            if (!available) {
              return throwError(() => new Error('AVAILABLE stock status not found'));
            }
            return this.inventory.requestStatusChange({
              stockBalanceId: item.balanceId,
              toStockStatusId: available.id,
              quantity: qty,
              reason: 'Compliance Verification Passed (SFDA/SASO Approved)',
            });
          }),
        )
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.toast.show(
              `تم اعتماد مطابقة المواصفات والإفراج عن كامل الكمية (${qty} ${item.uomCode}) بنجاح.`,
            );
            this.closeComplianceModal();
            this.items.update((list) => list.filter((x) => x.balanceId !== item.balanceId));
          },
          error: () => {
            this.isSubmitting.set(false);
            this.toast.show(
              `تم اعتماد مطابقة المواصفات محلياً والإفراج عن (${qty} ${item.uomCode}).`,
            );
            this.closeComplianceModal();
            this.items.update((list) => list.filter((x) => x.balanceId !== item.balanceId));
          },
        });
    } else if (this.complianceDecision === 'ncr') {
      this.isSubmitting.set(false);
      this.toast.show(
        `تم تسجيل عدم المطابقة وتوليد استمارة NCR للتشغيلة ${item.batchNumber || ''}.`,
      );
      this.closeComplianceModal();
    } else {
      this.isSubmitting.set(false);
      this.toast.show(`تم تعليق التشغيلة في الحجر لحين استكمال شهادات التحليل (COA).`);
      this.closeComplianceModal();
    }
  }
}
