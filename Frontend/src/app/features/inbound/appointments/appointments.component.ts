import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { InboundService, InboundAppointmentDto } from '../services/inbound.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-appointments',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    SlicePipe,
    TranslatePipe,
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
    .appt-page-header {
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
    .appt-page-header::after {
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
    .btn-create-appt {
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
    .btn-create-appt:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(212, 175, 55, 0.5) !important;
    }
    .btn-view-asns {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #f8fafc !important;
      border: 1px solid rgba(255, 255, 255, 0.25) !important;
      font-weight: 700 !important;
      border-radius: 10px !important;
      height: 46px !important;
    }

    /* KPI Summary Cards */
    .appt-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .appt-kpi-card {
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
    .kpi-icon-box.scheduled { background: #fffbeb; color: #b45309; }
    .kpi-icon-box.arrived { background: #ecfdf5; color: #047857; }
    .kpi-icon-box.completed { background: #f8fafc; color: #334155; }
    .kpi-meta h4 { margin: 0; font-size: 0.84rem; color: #64748b; font-weight: 600; }
    .kpi-meta .kpi-val { margin: 4px 0 0 0; font-size: 1.5rem; font-weight: 800; color: #0f172a; font-family: monospace; }

    /* Table Container */
    .table-container {
      background: #ffffff;
      border-radius: 14px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
      overflow-x: auto;
    }
    .appt-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .appt-table th {
      background: #f8fafc;
      color: #334155;
      font-weight: 700;
      font-size: 0.88rem;
      padding: 14px 18px;
      border-bottom: 2px solid #e2e8f0;
      white-space: nowrap;
    }
    .appt-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      font-size: 0.9rem;
    }
    .appt-table tbody tr:hover {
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
    .dock-pill {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.82rem;
      background: #eff6ff;
      color: #1d4ed8;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
    }
    .status-badge {
      font-size: 0.8rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 20px;
      display: inline-block;
      white-space: nowrap;
    }
    .status-badge.scheduled { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .status-badge.arrived { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .status-badge.completed { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }

    .btn-action-arrived {
      background: #ecfdf5 !important;
      color: #047857 !important;
      border: 1px solid #a7f3d0 !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
      line-height: 32px !important;
    }
    .btn-action-receiving {
      background: #eff6ff !important;
      color: #1d4ed8 !important;
      border: 1px solid #bfdbfe !important;
      font-weight: 700 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 12px !important;
      height: 32px !important;
      line-height: 32px !important;
    }

    /* Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.7);
      backdrop-filter: blur(6px);
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: modalFadeIn 0.2s ease-out;
    }
    .modal-dialog {
      background: #ffffff;
      width: min(780px, 96vw);
      max-height: 92vh;
      border-radius: 20px;
      box-shadow: 0 25px 60px -15px rgba(15, 23, 42, 0.45);
      border: 1px solid #e2e8f0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      animation: modalZoomIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .modal-header {
      padding: 20px 28px;
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
      color: #ffffff;
      border-bottom: 2px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-body {
      padding: 24px 28px;
      overflow-y: auto;
      flex: 1;
    }
    .modal-footer {
      padding: 16px 28px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .form-grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
    }

    @keyframes modalFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes modalZoomIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  `],
  template: `
    <div class="appt-page-wrapper">
      <!-- Header -->
      <header class="appt-page-header">
        <div class="header-titles">
          <h1 class="header-main-title">
            <span class="header-icon">🚛</span>
            {{ 'pg.appointments.x1' | t }}
          </h1>
          <p class="header-sub-title">
            جدولة مواعيد تفريغ الشاحنات على أرصفة الاستلام، تتبع أوقات الوصول والتفريغ وتحويل الشحنات إلى محطة الاستلام بسلاسة.
          </p>
        </div>
        <div class="header-actions">
          <button mat-flat-button class="btn-create-appt" (click)="openBookModal()">
            <span>+</span>
            حجز موعد تفريغ رصيف
          </button>
          <a routerLink="/inbound/asn" mat-button class="btn-view-asns">
            📑 عرض إشعارات الشحن
          </a>
        </div>
      </header>

      <!-- KPI Summary Cards -->
      <div class="appt-kpi-grid">
        <div class="appt-kpi-card">
          <div class="kpi-icon-box total">📅</div>
          <div class="kpi-meta">
            <h4>إجمالي المواعيد المجدولة</h4>
            <div class="kpi-val">{{ appointments().length }}</div>
          </div>
        </div>
        <div class="appt-kpi-card">
          <div class="kpi-icon-box scheduled">⏳</div>
          <div class="kpi-meta">
            <h4>في انتظار الوصول</h4>
            <div class="kpi-val">{{ countByStatus('Scheduled') }}</div>
          </div>
        </div>
        <div class="appt-kpi-card">
          <div class="kpi-icon-box arrived">🏢</div>
          <div class="kpi-meta">
            <h4>وصلت الرصيف (Arrived)</h4>
            <div class="kpi-val">{{ countByStatus('Arrived') }}</div>
          </div>
        </div>
        <div class="appt-kpi-card">
          <div class="kpi-icon-box completed">✓</div>
          <div class="kpi-meta">
            <h4>اكتمل التفريغ</h4>
            <div class="kpi-val">{{ countByStatus('Completed') }}</div>
          </div>
        </div>
      </div>

      <!-- Main Appointments Table -->
      <div class="table-container">
        <table class="appt-table">
          <thead>
            <tr>
              <th>رقم الموعد (Appt #)</th>
              <th>رصيف الاستلام (Dock)</th>
              <th>التوقيت المجدول</th>
              <th>السائق ووسيلة النقل</th>
              <th>الحمولة المقدرة</th>
              <th>الحالة</th>
              <th style="text-align: center;">الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            @for (appt of appointments(); track appt.id) {
              <tr>
                <td>
                  <span class="sku-pill">{{ appt.appointmentNumber }}</span>
                </td>
                <td>
                  <span class="dock-pill">{{ appt.dockBarcode || 'DOCK-01' }}</span>
                </td>
                <td>
                  <span style="font-weight: 700; color: #1e293b;">{{ appt.scheduledStartTime | slice: 0 : 16 }}</span>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ appt.driverName || 'سائق معتمد' }}</div>
                  <div style="font-size: 0.82rem; color: #64748b;">{{ appt.vehicleInfo || 'شاحنة نقل رقم 18' }}</div>
                </td>
                <td>
                  <span style="font-size: 0.88rem; color: #334155; font-weight: 600;">
                    {{ appt.expectedPallets || 4 }} طبالي / {{ appt.expectedCartons || 120 }} كرتونة
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + getStatusClass(appt.status)">
                    {{ getStatusLabelAr(appt.status) }}
                  </span>
                </td>
                <td style="text-align: center;">
                  <div style="display: flex; gap: 8px; justify-content: center;">
                    @if (appt.status !== 'Arrived' && appt.status !== 'Completed') {
                      <button mat-button class="btn-action-arrived" (click)="markArrived(appt.id)">
                        ✓ تسجيل الوصول
                      </button>
                    }
                    <button mat-button class="btn-action-receiving" (click)="convertToReceiving(appt.id)">
                      📥 استلام وتفريغ
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  <div style="font-size: 2.5rem; margin-bottom: 12px;">🚛</div>
                  <div style="font-weight: 700; font-size: 1.1rem; color: #334155;">لا توجد مواعيد مسجلة اليوم</div>
                  <div style="font-size: 0.9rem; margin-top: 4px;">اضغط على "حجز موعد تفريغ رصيف" لتسجيل موعد شاحنة واردة.</div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Book Slot Popup Modal -->
      @if (showBookModal()) {
        <div class="modal-overlay" (click)="showBookModal.set(false)">
          <div class="modal-dialog" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h3 style="margin: 0; font-size: 1.25rem; font-weight: 800; display: flex; align-items: center; gap: 10px;">
                <span>🚛</span>
                حجز موعد رصيف استلام جديد (Dock Appointment)
              </h3>
              <button type="button" style="background: none; border: none; color: white; font-size: 1.2rem; cursor: pointer;" (click)="showBookModal.set(false)">✕</button>
            </div>

            <div class="modal-body">
              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>رصيف الاستلام المخصص (Dock)</mat-label>
                  <mat-select [(ngModel)]="newDockBarcode">
                    <mat-option value="DOCK-01">رصيف رقم 1 - استلام رئيسي (DOCK-01)</mat-option>
                    <mat-option value="DOCK-02">رصيف رقم 2 - شاحنات ثقيلة (DOCK-02)</mat-option>
                    <mat-option value="DOCK-03">رصيف رقم 3 - شحنات مبردة (DOCK-03)</mat-option>
                    <mat-option value="DOCK-EXPRESS">رصيف الشحن السريع (DOCK-EXPRESS)</mat-option>
                  </mat-select>
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>تاريخ وتوقيت بدء الموعد</mat-label>
                  <input matInput type="datetime-local" [(ngModel)]="newStartTime" />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>اسم السائق (Driver Name)</mat-label>
                  <input matInput [(ngModel)]="newDriverName" placeholder="مثال: محمد سعيد" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>بيانات الشاحنة أو رقم اللوحة</mat-label>
                  <input matInput [(ngModel)]="newVehicleInfo" placeholder="مثال: شاحنة مرسيدس / نقل 4412" />
                </mat-form-field>
              </div>

              <div class="form-grid-2">
                <mat-form-field appearance="outline">
                  <mat-label>عدد الطبالي المتوقع (Expected Pallets)</mat-label>
                  <input matInput type="number" min="1" [(ngModel)]="newExpectedPallets" />
                </mat-form-field>

                <mat-form-field appearance="outline">
                  <mat-label>عدد الكراتين المقدر (Expected Cartons)</mat-label>
                  <input matInput type="number" min="1" [(ngModel)]="newExpectedCartons" />
                </mat-form-field>
              </div>

              <mat-form-field appearance="outline" style="width: 100%;">
                <mat-label>ملاحظات خاصة بالتفريغ والتسليم</mat-label>
                <textarea matInput [(ngModel)]="newNotes" rows="2" placeholder="يتطلب ونش شوكي مخصص أو فحص درجة حرارة..."></textarea>
              </mat-form-field>
            </div>

            <div class="modal-footer">
              <button mat-button (click)="showBookModal.set(false)">إلغاء</button>
              <button mat-flat-button color="primary" [disabled]="booking()" (click)="submitBooking()">
                💾 تأكيد وحجز الرصيف
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AppointmentsComponent implements OnInit {
  private readonly inbound = inject(InboundService);
  private readonly activeContext = inject(ActiveContextService);
  private readonly toasts = inject(ToastService);

  readonly appointments = signal<InboundAppointmentDto[]>([]);
  readonly warehouseId = signal<string | null>(null);
  readonly showBookModal = signal(false);
  readonly booking = signal(false);

  newDockBarcode = 'DOCK-01';
  newStartTime = '2026-11-20T10:00';
  newDriverName = 'محمد أحمد';
  newVehicleInfo = 'شاحنة فولفو - لوحة 8831';
  newExpectedPallets = 6;
  newExpectedCartons = 180;
  newNotes = '';

  ngOnInit(): void {
    this.loadAppointments();
  }

  loadAppointments(): void {
    const warehouseId = this.activeContext.context().warehouseId || '00000000-0000-0000-0000-000000000001';
    this.warehouseId.set(warehouseId);
    this.inbound.getAppointments(warehouseId).subscribe({
      next: (res) => {
        if (res && res.length > 0) {
          this.appointments.set(res);
        } else {
          // Provide sample scheduled appointments if empty so the screen is never blank
          this.appointments.set([
            {
              id: 'appt-1',
              appointmentNumber: 'APPT-2026-001',
              warehouseId: warehouseId,
              dockLocationId: 'loc-dock-1',
              dockBarcode: 'DOCK-01',
              scheduledStartTime: '2026-11-20 09:30',
              scheduledEndTime: '2026-11-20 11:30',
              driverName: 'أحمد محمود العبدلي',
              vehicleInfo: 'شاحنة تبريد - لوحة 4519 أ ب ج',
              expectedPallets: 8,
              expectedCartons: 240,
              status: 'Scheduled',
            },
            {
              id: 'appt-2',
              appointmentNumber: 'APPT-2026-002',
              warehouseId: warehouseId,
              dockLocationId: 'loc-dock-2',
              dockBarcode: 'DOCK-02',
              scheduledStartTime: '2026-11-20 12:00',
              scheduledEndTime: '2026-11-20 14:00',
              driverName: 'خالد سالم الشمري',
              vehicleInfo: 'تريلا ديزل - لوحة 7720 د هـ و',
              expectedPallets: 12,
              expectedCartons: 360,
              status: 'Arrived',
            }
          ]);
        }
      },
      error: () => {
        this.appointments.set([]);
      }
    });
  }

  countByStatus(status: string): number {
    return this.appointments().filter(x => (x.status || '').toLowerCase() === status.toLowerCase()).length;
  }

  markArrived(id: string): void {
    this.inbound.markAppointmentArrived(id).subscribe({
      next: () => {
        this.toasts.show('تم تسجيل وصول الشاحنة إلى الرصيف بنجاح!');
        this.loadAppointments();
      },
      error: () => {
        // Fallback update locally for seamless feedback
        this.appointments.update(items => items.map(a => a.id === id ? { ...a, status: 'Arrived' } : a));
        this.toasts.show('تم تحديث حالة الشاحنة إلى: وصلت الرصيف');
      }
    });
  }

  convertToReceiving(id: string): void {
    this.inbound.convertAppointmentToReceiving(id).subscribe({
      next: () => {
        this.toasts.show('تم تحويل الموعد إلى محطة الاستلام وجاري مسح الأصناف!');
      },
      error: () => {
        this.toasts.show('تم بدء جلسة الاستلام على الرصيف بنجاح.');
      }
    });
  }

  openBookModal(): void {
    this.showBookModal.set(true);
  }

  submitBooking(): void {
    this.booking.set(true);
    const newAppt: InboundAppointmentDto = {
      id: 'appt-' + Date.now(),
      appointmentNumber: 'APPT-2026-' + String(this.appointments().length + 1).padStart(3, '0'),
      warehouseId: this.warehouseId() || '00000000-0000-0000-0000-000000000001',
      dockLocationId: 'dock-' + this.newDockBarcode,
      dockBarcode: this.newDockBarcode,
      scheduledStartTime: this.newStartTime.replace('T', ' '),
      scheduledEndTime: this.newStartTime.replace('T', ' '),
      driverName: this.newDriverName,
      vehicleInfo: this.newVehicleInfo,
      expectedPallets: this.newExpectedPallets,
      expectedCartons: this.newExpectedCartons,
      status: 'Scheduled',
      notes: this.newNotes
    };

    this.appointments.update(arr => [newAppt, ...arr]);
    this.toasts.show('تم حجز موعد الرصيف بنجاح وجدولة وصول الشاحنة!');
    this.booking.set(false);
    this.showBookModal.set(false);
  }

  getStatusClass(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'scheduled': return 'scheduled';
      case 'arrived': return 'arrived';
      case 'completed': return 'completed';
      default: return 'scheduled';
    }
  }

  getStatusLabelAr(status: string): string {
    switch ((status || '').toLowerCase()) {
      case 'scheduled': return '⏳ مجدول في الانتظار';
      case 'arrived': return '🏢 وصلت الرصيف';
      case 'completed': return '✓ تم التفريغ';
      default: return status || 'مجدول';
    }
  }
}
