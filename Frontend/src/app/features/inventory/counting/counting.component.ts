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
    .btn-create-plan {
      background: #d4af37 !important;
      color: #0f172a !important;
      font-weight: 700 !important;
      border-radius: 8px !important;
      height: 42px !important;
      padding: 0 20px !important;
    }

    /* Table Card */
    .table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      text-align: right;
    }
    .data-table th {
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      font-size: 0.82rem;
      padding: 12px 18px;
      border-bottom: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    .data-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 0.88rem;
      vertical-align: middle;
    }
    .data-table tbody tr:hover {
      background: #f8fafc;
    }

    .plan-code {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #0f172a;
      direction: ltr;
      display: inline-block;
    }
    .type-tag {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 4px;
      background: #f1f5f9;
      color: #334155;
      border: 1px solid #e2e8f0;
    }
    .status-badge {
      font-size: 0.78rem;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 12px;
      display: inline-block;
    }
    .status-badge.in-progress { background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
    .status-badge.pending-review { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .status-badge.completed { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }

    .btn-action-view {
      background: #0f172a !important;
      color: #d4af37 !important;
      font-weight: 600 !important;
      font-size: 0.82rem !important;
      border-radius: 6px !important;
      padding: 0 14px !important;
      height: 32px !important;
    }
  `],
  template: `
    <section class="counting-layout">
      <!-- Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.counting.1' | t }}</h1>
          <p class="page-subtitle">جدولة وإدارة مهام الجرد الدوري والأعمى (Blind Count)، رصد فروقات الأرصدة، والتسوية المعتمدة مع الدفاتر المحاسبية.</p>
        </div>
        <div>
          <button mat-flat-button class="btn-create-plan" (click)="createNewPlan()">
            + خطة جرد جديدة
          </button>
        </div>
      </header>

      <!-- Table Card -->
      <div class="table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>رقم خطة الجرد (Count Plan #)</th>
              <th>المستودع ومنطقة الجرد</th>
              <th>نوع الجرد</th>
              <th>المسؤول عن العد</th>
              <th style="text-align: center;">نسبة الإنجاز</th>
              <th style="text-align: center;">الأصناف ذات الفروقات</th>
              <th>تاريخ الجدولة</th>
              <th>الحالة</th>
              <th style="text-align: center;">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            @for (plan of plans(); track plan.id) {
              <tr>
                <td>
                  <span class="plan-code">{{ plan.planNumber }}</span>
                </td>
                <td>
                  <div style="font-weight: 700; color: #0f172a;">{{ plan.warehouseName }}</div>
                  <div style="font-size: 0.8rem; color: #64748b;">منطقة: {{ plan.zone }}</div>
                </td>
                <td>
                  <span class="type-tag">{{ plan.countType }}</span>
                </td>
                <td>
                  <span style="font-size: 0.85rem; color: #334155;">{{ plan.assignedUser }}</span>
                </td>
                <td style="text-align: center;">
                  <div style="font-family: monospace; font-weight: 700; font-size: 0.9rem;">
                    {{ plan.countedLocations }} / {{ plan.totalLocations }}
                  </div>
                  <div style="font-size: 0.72rem; color: #64748b;">مواقع تم جردها</div>
                </td>
                <td style="text-align: center;">
                  @if (plan.varianceItemsCount > 0) {
                    <span style="font-family: monospace; font-weight: 700; color: #be123c; background: #fef2f2; padding: 2px 8px; border-radius: 4px; border: 1px solid #fecaca;">
                      {{ plan.varianceItemsCount }} صنف
                    </span>
                  } @else {
                    <span style="color: #047857; font-size: 0.82rem; font-weight: 600;">مطابق 100%</span>
                  }
                </td>
                <td>
                  <span style="font-family: monospace; font-size: 0.82rem; color: #64748b;">
                    {{ plan.scheduledDate }}
                  </span>
                </td>
                <td>
                  <span [class]="'status-badge ' + getStatusClass(plan.status)">
                    {{ getStatusLabelAr(plan.status) }}
                  </span>
                </td>
                <td style="text-align: center;">
                  <button mat-button class="btn-action-view" (click)="openPlanDetails(plan)">
                    فتح جلسة الجرد
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="9" style="text-align: center; padding: 48px 20px; color: #64748b;">
                  لا توجد خطط جرد دورية نشطة
                </td>
              </tr>
            }
          </tbody>
        </table>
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
