import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

interface CountPlanItem {
  id: string;
  planNumber: string;
  warehouseName: string;
  zone: string;
  countType: string;
  assignedUser: string;
  totalLocations: number;
  countedLocations: number;
  varianceItemsCount: number;
  scheduledDate: string;
  status: 'InProgress' | 'PendingReview' | 'Completed';
}

@Component({
  selector: 'app-counting',
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    FormsModule,
    MatButtonModule,
    RouterLink,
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
    .plan-code {
      font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; font-weight: 600; color: #1c1917;
      background: #f5f5f4; border: 1px solid #e7e5e4; padding: 3px 8px; border-radius: 6px; direction: ltr; display: inline-block;
    }
    .type-tag { font-size: 0.8rem; color: #57534e; }
    .progress-cell { min-width: 150px; }
    .progress-count { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.86rem; color: #1c1917; direction: ltr; display: block; margin-bottom: 6px; }
    .progress-track { height: 6px; background: #f5f5f4; border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; background: #8a6d3b; border-radius: 999px; }
    .progress-fill.done { background: #047857; }
    .progress-hint { font-size: 0.72rem; color: #78716c; margin-top: 4px; }
    .variance { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.82rem; color: #be123c; background: #fff1f2; padding: 3px 9px; border-radius: 6px; display: inline-block; }
    .match { font-size: 0.82rem; font-weight: 600; color: #047857; }
    .date { font-family: 'JetBrains Mono', monospace; font-size: 0.82rem; color: #57534e; direction: ltr; text-align: right; white-space: nowrap; }
    .badge.in-progress { background: #eff6ff; color: #1d4ed8; }
    .badge.pending-review { background: #fffbeb; color: #b45309; }
    .badge.completed { background: #ecfdf5; color: #047857; }
    .btn-create-plan {
      background: #8a6d3b !important; color: #ffffff !important; font-weight: 600 !important;
      font-size: 0.9rem !important; height: 42px !important; padding: 0 20px !important; border-radius: 8px !important;
    }
    .btn-create-plan:hover { background: #735a2f !important; }
    .btn-open {
      border: 1px solid #d6d3d1 !important; color: #292524 !important; background: #ffffff !important;
      font-weight: 600 !important; font-size: 0.8rem !important; border-radius: 8px !important; height: 34px !important; padding: 0 14px !important;
    }
    .btn-open:hover { background: #fafaf9 !important; }
  `],
  template: `
    <section class="layout">
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.counting.1' | t }}</h1>
          <p class="page-subtitle">خطط الجرد الدوري والأعمى، ومتابعة تقدم العد ورصد فروقات الأرصدة قبل اعتمادها في الدفاتر.</p>
        </div>
        <div class="header-actions">
          <button mat-flat-button class="btn-create-plan" (click)="createNewPlan()">خطة جرد جديدة</button>
        </div>
      </header>

      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>رقم الخطة</th>
                <th>المستودع والمنطقة</th>
                <th>نوع الجرد</th>
                <th>المسؤول</th>
                <th>تقدم العد</th>
                <th style="text-align: center;">الفروقات</th>
                <th>التاريخ</th>
                <th>الحالة</th>
                <th style="text-align: center;">الإجراء</th>
              </tr>
            </thead>
            <tbody>
              @for (plan of plans(); track plan.id) {
                <tr>
                  <td><span class="plan-code">{{ plan.planNumber }}</span></td>
                  <td>
                    <div style="font-weight: 700;">{{ plan.warehouseName }}</div>
                    <div class="sub">{{ plan.zone }}</div>
                  </td>
                  <td><span class="type-tag">{{ plan.countType }}</span></td>
                  <td><span style="font-size: 0.85rem; color: #44403c;">{{ plan.assignedUser }}</span></td>
                  <td class="progress-cell">
                    <span class="progress-count">{{ plan.countedLocations }} / {{ plan.totalLocations }}</span>
                    <div class="progress-track">
                      <div class="progress-fill" [class.done]="plan.countedLocations >= plan.totalLocations" [style.width.%]="plan.countedLocations / plan.totalLocations * 100"></div>
                    </div>
                    <div class="progress-hint">مواقع تم جردها</div>
                  </td>
                  <td style="text-align: center;">
                    @if (plan.varianceItemsCount > 0) {
                      <span class="variance">{{ plan.varianceItemsCount }} صنف</span>
                    } @else {
                      <span class="match">مطابق 100%</span>
                    }
                  </td>
                  <td><span class="date">{{ plan.scheduledDate }}</span></td>
                  <td>
                    <span [class]="'badge ' + getStatusClass(plan.status)">{{ getStatusLabelAr(plan.status) }}</span>
                  </td>
                  <td style="text-align: center;">
                    <button mat-button class="btn-open" (click)="openPlanDetails(plan)">فتح الجلسة</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9">
                    <div class="empty">
                      <div class="empty-title">لا توجد خطط جرد نشطة</div>
                      <div>أنشئ خطة جرد دوري لبدء مراجعة الأرصدة.</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
})
export class CountingComponent {
  readonly plans = signal<CountPlanItem[]>([
    {
      id: 'cp-1',
      planNumber: 'CNT-2026-004',
      warehouseName: 'المستودع الرئيسي - الرياض',
      zone: 'منطقة العطور النيش (Zone A)',
      countType: 'جرد دوري عالي القيمة (Class A)',
      assignedUser: 'أحمد التميمي (فريق الجرد)',
      totalLocations: 40,
      countedLocations: 34,
      varianceItemsCount: 1,
      scheduledDate: '2026-11-19',
      status: 'InProgress'
    },
    {
      id: 'cp-2',
      planNumber: 'CNT-2026-003',
      warehouseName: 'المستودع الرئيسي - الرياض',
      zone: 'منطقة الزيوت العطرية (Zone B)',
      countType: 'جرد شهري منتظم',
      assignedUser: 'سارة خالد (مشرفة الجرد)',
      totalLocations: 60,
      countedLocations: 60,
      varianceItemsCount: 2,
      scheduledDate: '2026-11-18',
      status: 'PendingReview'
    },
    {
      id: 'cp-3',
      planNumber: 'CNT-2026-002',
      warehouseName: 'مستودع جدة الإقليمي',
      zone: 'كافة الأرفف (Zone All)',
      countType: 'جرد شامل ربع سنوي',
      assignedUser: 'فريق الجرد الخارجي',
      totalLocations: 120,
      countedLocations: 120,
      varianceItemsCount: 0,
      scheduledDate: '2026-11-15',
      status: 'Completed'
    }
  ]);

  getStatusClass(status: string): string {
    switch (status) {
      case 'InProgress': return 'in-progress';
      case 'PendingReview': return 'pending-review';
      case 'Completed': return 'completed';
      default: return '';
    }
  }

  getStatusLabelAr(status: string): string {
    switch (status) {
      case 'InProgress': return 'جاري العد الميداني';
      case 'PendingReview': return 'بانتظار مراجعة الفروقات';
      case 'Completed': return 'تم الاعتماد والتسوية';
      default: return status;
    }
  }

  createNewPlan(): void {
    // Navigate or open dialog
  }

  openPlanDetails(plan: CountPlanItem): void {
    // Open count sheet
  }
}
