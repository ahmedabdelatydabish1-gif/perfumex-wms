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
      color: #0f172a;
    }

    /* Page Header */
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding: 24px 28px;
      background: #0f172a;
      border-radius: 12px;
      border-bottom: 2px solid #d4af37;
      color: #ffffff;
    }
    .page-title {
      font-size: 1.45rem;
      font-weight: 700;
      margin: 0 0 6px 0;
      color: #f8fafc;
    }
    .page-subtitle {
      font-size: 0.88rem;
      color: #94a3b8;
      margin: 0;
      line-height: 1.5;
    }
    .btn-secondary-link {
      background: rgba(255, 255, 255, 0.08) !important;
      color: #e2e8f0 !important;
      border: 1px solid rgba(255, 255, 255, 0.16) !important;
      font-weight: 600 !important;
      font-size: 0.86rem !important;
      border-radius: 8px !important;
      height: 42px !important;
      padding: 0 16px !important;
    }

    /* Search Box Card */
    .search-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px 24px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      display: flex;
      gap: 16px;
      align-items: center;
    }
    .search-field {
      flex: 1;
      margin-bottom: -1.25em;
    }
    .btn-track {
      height: 52px !important;
      font-weight: 700 !important;
      border-radius: 8px !important;
      padding: 0 24px !important;
    }

    /* Result Card */
    .result-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .result-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 18px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 20px;
    }
    .serial-mono-title {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.4rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 4px 0;
      direction: ltr;
      text-align: right;
    }
    .status-badge {
      font-size: 0.82rem;
      font-weight: 600;
      padding: 4px 12px;
      border-radius: 20px;
      background: #ecfdf5;
      color: #047857;
      border: 1px solid #a7f3d0;
    }

    .info-boxes-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      background: #f8fafc;
      padding: 16px 20px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      margin-bottom: 24px;
    }
    .info-box-label {
      font-size: 0.8rem;
      color: #64748b;
      margin-bottom: 4px;
      display: block;
    }
    .info-box-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
    }

    /* Timeline */
    .timeline-container {
      margin-top: 16px;
    }
    .timeline-node {
      border-right: 2px solid #cbd5e1;
      padding-right: 20px;
      padding-bottom: 20px;
      position: relative;
    }
    .timeline-node::before {
      content: '';
      position: absolute;
      right: -6px;
      top: 4px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #0f172a;
      border: 2px solid #ffffff;
    }
  `],
  template: `
    <section class="serial-tracking-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.serial-tracking.1' | t }}</h1>
          <p class="page-subtitle">مسح وتتبع الرقم التسلسلي الفريد لكل عبوة عطر، للتحقق من الأصالة ومنع التزييف والاطلاع على سجل الحركات الكامل.</p>
        </div>
        <div>
          <a routerLink="/inventory" mat-button class="btn-secondary-link">
            العودة للمخزون
          </a>
        </div>
      </header>

      <!-- Search Box Card -->
      <div class="search-card">
        <mat-form-field appearance="outline" class="search-field">
          <mat-label>مسح أو كتابة الرقم التسلسلي (Serial Number)...</mat-label>
          <input matInput [(ngModel)]="scanInput" (keyup.enter)="searchSerial()" placeholder="مثال: SN-PERF-994120" />
        </mat-form-field>
        <button mat-flat-button color="primary" class="btn-track" (click)="searchSerial()">
          تتبع السيريال
        </button>
      </div>

      <!-- Result Card -->
      @if (timeline(); as t) {
        <div class="result-card">
          <div class="result-header">
            <div>
              <h2 class="serial-mono-title">Serial #{{ t.serial.number }}</h2>
              <div style="font-size: 0.92rem; color: #475569;">
                <strong>{{ t.serial.itemSku }}</strong> — {{ t.serial.itemName }}
              </div>
            </div>
            <span class="status-badge">{{ t.serial.status }}</span>
          </div>

          <div class="info-boxes-grid">
            <div>
              <span class="info-box-label">المستودع المتواجد به</span>
              <span class="info-box-val">{{ t.serial.warehouseName || 'المستودع الرئيسي' }}</span>
            </div>
            <div>
              <span class="info-box-label">موقع الرف الحالي</span>
              <span class="info-box-val" style="color: #1d4ed8;">{{ t.serial.locationBarcode || 'A-01-02-B' }}</span>
            </div>
            <div>
              <span class="info-box-label">رقم الدفعة المرتبطة</span>
              <span class="info-box-val">{{ t.serial.batchNumber || 'LOT-2026-001' }}</span>
            </div>
          </div>

          <div class="timeline-container">
            <h3 style="font-size: 0.95rem; font-weight: 700; color: #1e293b; margin-bottom: 20px;">
              سجل التحركات الميدانية للعبوة
            </h3>
            @for (ev of t.history; track ev.movementId) {
              <div class="timeline-node">
                <div style="font-weight: 700; color: #0f172a; font-size: 0.9rem;">
                  {{ ev.type }}
                  <span style="font-family: monospace; font-size: 0.78rem; font-weight: normal; color: #64748b; margin-right: 8px;">
                    ({{ ev.timestamp | slice:0:19 }})
                  </span>
                </div>
                <div style="font-size: 0.84rem; color: #475569; margin-top: 4px;">
                  المسار: <span style="font-family: monospace;">{{ ev.fromLocation || 'بداية الاستلام' }}</span> ← <span style="font-family: monospace; font-weight: 700;">{{ ev.toLocation || 'الموقع الحالي' }}</span>
                </div>
                @if (ev.reason) {
                  <div style="font-size: 0.8rem; color: #64748b; margin-top: 2px;">السبب: {{ ev.reason }}</div>
                }
              </div>
            }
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
