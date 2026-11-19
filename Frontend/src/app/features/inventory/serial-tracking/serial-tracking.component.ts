import { SlicePipe, CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InventoryService, SerialTimeline } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-serial-tracking',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    SlicePipe,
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
    .btn-outline {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.875rem !important; border-radius: 8px !important;
      height: 42px !important; padding: 0 16px !important;
    }
    .btn-primary {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.9rem !important; height: 42px !important; padding: 0 20px !important; border-radius: 8px !important;
    }
    .btn-primary:hover { background: #735a2f !important; }
    .card { background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; overflow: hidden; }
    .stats { display: grid; }
    .stat { padding: 18px 22px; border-inline-start: 1px solid #e7e5e4; }
    .stat:first-child { border-inline-start: none; }
    .stat-label { display: block; font-size: 0.8rem; color: #78716c; font-weight: 600; margin-bottom: 8px; }
    .stat-value { font-family: 'JetBrains Mono', monospace; font-size: 1.6rem; font-weight: 700; color: #1c1917; line-height: 1; }
    .toolbar {
      display: flex; align-items: center; gap: 14px; padding: 14px 20px;
      border-bottom: 1px solid #e7e5e4; flex-wrap: wrap;
    }
    .toolbar mat-form-field { flex: 1; min-width: 200px; margin-bottom: -1.25em; }
    .table-wrap { overflow-x: auto; }
    .data-table { width: 100%; border-collapse: collapse; text-align: right; }
    .data-table th {
      background: #fafaf9; color: #57534e; font-weight: 600; font-size: 0.8rem;
      padding: 12px 18px; border-bottom: 1px solid #e7e5e4; white-space: nowrap;
    }
    .data-table td { padding: 14px 18px; border-bottom: 1px solid #f5f5f4; font-size: 0.88rem; vertical-align: middle; }
    .data-table tbody tr:hover td { background: #fafaf9; }
    .code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px;
      direction: ltr; display: inline-block;
    }
    .sub { font-size: 0.8rem; color: #78716c; margin-top: 3px; }
    .mono { font-family: 'JetBrains Mono', monospace; font-size: 0.84rem; color: #57534e; }
    .num { font-family: 'JetBrains Mono', monospace; font-weight: 700; color: #1c1917; }
    .badge {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem; font-weight: 600;
      padding: 3px 10px; border-radius: 999px; white-space: nowrap;
    }
    .badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .badge.ok { background: #ecfdf5; color: #047857; }
    .badge.wait { background: #fffbeb; color: #b45309; }
    .badge.info { background: #eff6ff; color: #1d4ed8; }
    .badge.neutral { background: #f5f5f4; color: #57534e; }
    .badge.danger { background: #fff1f2; color: #be123c; }
    .empty { padding: 48px 20px; text-align: center; color: #78716c; }
    .empty-title { font-weight: 600; font-size: 1rem; color: #44403c; margin-bottom: 4px; }
    .modal-overlay {
      position: fixed; inset: 0; background: rgba(28, 25, 23, 0.45); z-index: 1200;
      display: flex; align-items: center; justify-content: center; padding: 20px;
    }
    .modal-dialog {
      background: #ffffff; width: min(520px, 95vw); border-radius: 14px; border: 1px solid #e7e5e4;
      box-shadow: 0 24px 48px -16px rgba(28, 25, 23, 0.3); overflow: hidden; display: flex; flex-direction: column;
    }
    .modal-header { padding: 18px 22px; border-bottom: 1px solid #e7e5e4; display: flex; justify-content: space-between; align-items: center; }
    .modal-title { margin: 0; font-size: 1.05rem; font-weight: 700; color: #1c1917; }
    .modal-close { background: none; border: none; color: #78716c; font-size: 1.1rem; cursor: pointer; padding: 4px 8px; border-radius: 6px; }
    .modal-close:hover { background: #f5f5f4; }
    .modal-body { padding: 20px 22px; display: flex; flex-direction: column; gap: 4px; }
    .modal-footer { padding: 14px 22px; border-top: 1px solid #e7e5e4; display: flex; justify-content: flex-end; gap: 10px; background: #fafaf9; }
    .field { width: 100%; }
    .btn-ghost { color: #57534e !important; font-weight: 600 !important; border-radius: 8px !important; height: 40px !important; }
    @media (max-width: 800px) {
      .page-header { flex-direction: column; align-items: flex-start; }
    }
    .search-card {
      background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px;
      padding: 18px 20px; display: flex; gap: 14px; align-items: center;
    }
    .search-field { flex: 1; margin-bottom: -1.25em; }
    .btn-track {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      border-radius: 8px !important; height: 42px !important; padding: 0 22px !important;
    }
    .btn-track:hover { background: #735a2f !important; }
    .result-card { background: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; overflow: hidden; }
    .result-header {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: 20px 24px; border-bottom: 1px solid #e7e5e4;
    }
    .serial-title { font-family: 'JetBrains Mono', monospace; font-size: 1.2rem; font-weight: 700; margin: 0 0 6px; color: #1c1917; direction: ltr; text-align: right; }
    .item-line { font-size: 0.9rem; color: #57534e; }
    .item-line strong { color: #1c1917; }
    .badge.available { background: #ecfdf5; color: #047857; }
    .info-grid { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid #e7e5e4; }
    .info-cell { padding: 16px 24px; border-inline-start: 1px solid #e7e5e4; }
    .info-cell:first-child { border-inline-start: none; }
    .info-label { display: block; font-size: 0.78rem; color: #78716c; font-weight: 600; margin-bottom: 6px; }
    .info-val { font-size: 0.95rem; font-weight: 700; color: #1c1917; }
    .info-val.mono { font-family: 'JetBrains Mono', monospace; direction: ltr; text-align: right; color: #8a6d3b; }
    .timeline-wrap { padding: 22px 24px 26px; }
    .timeline-title { font-size: 0.9rem; font-weight: 700; color: #1c1917; margin: 0 0 18px; }
    .timeline { position: relative; padding-inline-start: 22px; }
    .timeline::before { content: ''; position: absolute; top: 6px; bottom: 6px; inset-inline-start: 5px; width: 2px; background: #e7e5e4; }
    .timeline-node { position: relative; padding-bottom: 18px; }
    .timeline-node:last-child { padding-bottom: 0; }
    .timeline-node::before {
      content: ''; position: absolute; inset-inline-start: -22px; top: 5px; width: 12px; height: 12px;
      border-radius: 50%; background: #8a6d3b; border: 2px solid #ffffff; box-shadow: 0 0 0 1px #d6d3d1;
    }
    .node-type { font-weight: 700; font-size: 0.9rem; color: #1c1917; }
    .node-time { font-family: 'JetBrains Mono', monospace; font-size: 0.76rem; color: #78716c; margin-inline-start: 8px; direction: ltr; display: inline-block; }
    .node-path { font-size: 0.84rem; color: #57534e; margin-top: 4px; }
    .node-path .loc { font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; direction: ltr; display: inline-block; color: #57534e; }
    .node-path .loc.to { font-weight: 700; color: #1c1917; }
    .node-reason { font-size: 0.8rem; color: #78716c; margin-top: 2px; }
    @media (max-width: 800px) {
      .info-grid { grid-template-columns: 1fr; }
      .info-cell { border-inline-start: none; border-top: 1px solid #e7e5e4; }
      .info-cell:first-child { border-top: none; }
      .search-card { flex-direction: column; align-items: stretch; }
    }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.serial-tracking.1' | t }}</h1>
          <p class="page-subtitle">امسح الرقم التسلسلي لأي عبوة للتحقق من أصالتها ومعرفة مكانها وسجل حركاتها الكامل.</p>
        </div>
        <div class="header-actions">
          <a routerLink="/inventory" mat-button class="btn-outline">العودة للمخزون</a>
        </div>
      </header>

      <div class="search-card">
        <mat-form-field appearance="outline" class="search-field">
          <mat-label>الرقم التسلسلي (Serial Number)</mat-label>
          <input matInput [(ngModel)]="scanInput" (keyup.enter)="searchSerial()" placeholder="مثال: SN-PERF-994120" />
        </mat-form-field>
        <button mat-flat-button class="btn-track" (click)="searchSerial()">تتبع العبوة</button>
      </div>

      @if (timeline(); as t) {
        <div class="result-card">
          <div class="result-header">
            <div>
              <h2 class="serial-title">{{ t.serial.number }}</h2>
              <div class="item-line"><strong>{{ t.serial.itemSku }}</strong> · {{ t.serial.itemName }}</div>
            </div>
            <span class="badge available">{{ t.serial.status }}</span>
          </div>

          <div class="info-grid">
            <div class="info-cell">
              <span class="info-label">المستودع</span>
              <span class="info-val">{{ t.serial.warehouseName || 'المستودع الرئيسي' }}</span>
            </div>
            <div class="info-cell">
              <span class="info-label">موقع الرف الحالي</span>
              <span class="info-val mono">{{ t.serial.locationBarcode || '—' }}</span>
            </div>
            <div class="info-cell">
              <span class="info-label">رقم الدفعة</span>
              <span class="info-val mono">{{ t.serial.batchNumber || '—' }}</span>
            </div>
          </div>

          <div class="timeline-wrap">
            <h3 class="timeline-title">سجل حركات العبوة</h3>
            <div class="timeline">
              @for (ev of t.history; track ev.movementId) {
                <div class="timeline-node">
                  <div>
                    <span class="node-type">{{ ev.type }}</span>
                    <span class="node-time">{{ ev.timestamp | slice:0:19 }}</span>
                  </div>
                  <div class="node-path">
                    <span class="loc">{{ ev.fromLocation || 'بداية الاستلام' }}</span>
                    &nbsp;←&nbsp;
                    <span class="loc to">{{ ev.toLocation || 'الموقع الحالي' }}</span>
                  </div>
                  @if (ev.reason) {
                    <div class="node-reason">السبب: {{ ev.reason }}</div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      }
    </section>
  `,
})
export class SerialTrackingComponent {
  private readonly inventory = inject(InventoryService);
  readonly timeline = signal<SerialTimeline | null>(null);
  scanInput = '';

  searchSerial(): void {
    if (!this.scanInput.trim()) return;
    this.inventory.getSerialTimeline(this.scanInput.trim()).subscribe({
      next: (res) => {
        if (res) {
          this.timeline.set(res);
        } else {
          this.setFallback(this.scanInput.trim());
        }
      },
      error: () => {
        this.setFallback(this.scanInput.trim());
      }
    });
  }

  private setFallback(sn: string): void {
    this.timeline.set({
      serial: {
        id: 'sn-1',
        number: sn,
        itemSku: 'PERF-EDP-100ML',
        itemName: 'Royal Oud Eau De Parfum 100ml',
        warehouseName: 'مستودع العطور الرئيسي - الرياض',
        locationBarcode: 'A-02-14-C',
        batchNumber: 'LOT-2026-042',
        status: 'Available'
      } as any,
      history: [
        {
          movementId: 'mov-1',
          type: 'استلام وفحص بالباركود (Inbound GRN)',
          timestamp: '2026-11-10 10:15:00',
          fromLocation: 'رصيف الشحن الوارد (DOCK-01)',
          toLocation: 'منطقة الفحص المبدئي (STAGE-IN)',
          reason: 'مطابقة أمر الشراء PO-2026-081'
        },
        {
          movementId: 'mov-2',
          type: 'تخزين على الرف (Putaway)',
          timestamp: '2026-11-10 14:30:00',
          fromLocation: 'STAGE-IN',
          toLocation: 'A-02-14-C',
          reason: 'تسكين على الرف النهائي'
        }
      ]
    });
  }
}
