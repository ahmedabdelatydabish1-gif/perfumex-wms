import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { distinctUntilChanged, finalize, map } from 'rxjs';
import { TaskService, WarehouseTaskDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-task-management',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">{{ text('تشغيل المستودع', 'Warehouse operations') }}</div>
        <h1 class="pp-title">{{ 'pg.task-management.1' | t }}</h1>
        <p class="pp-subtitle">{{ text('راجع المهام الفعلية للمخزن الحالي، وتابع الأولوية والحالة والمسؤول.', 'Review actual tasks for the selected warehouse, including priority, status, and assignee.') }}</p>
      </div>
      <div class="pp-actions">
        <a routerLink="/tasks/my-tasks" class="pp-btn pp-btn--ghost">{{ text('مهامي', 'My Tasks') }}</a>
        <a routerLink="/tasks/exceptions" class="pp-btn pp-btn--primary">{{ text('لوحة الاستثناءات', 'Exceptions Board') }}</a>
      </div>
    </header>

    @if (hasWarehouse && !loading() && !loadFailed()) {
      <section class="pp-stats" aria-label="Task summary">
        <div class="pp-stat">
          <div class="pp-stat__label">{{ text('المهام المعروضة', 'Tasks shown') }}</div>
          <div class="pp-stat__value">{{ queue().length }}</div>
        </div>
        <div class="pp-stat">
          <div class="pp-stat__label">{{ text('أولوية عاجلة', 'Critical') }}</div>
          <div class="pp-stat__value pp-stat__value--danger">{{ criticalCount }}</div>
        </div>
        <div class="pp-stat">
          <div class="pp-stat__label">{{ text('متوقفة', 'Blocked') }}</div>
          <div class="pp-stat__value pp-stat__value--accent">{{ blockedCount }}</div>
        </div>
      </section>
    }

    <section class="pp-panel">
      <div class="pp-toolbar" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;align-items:end">
        <div class="pp-field">
          <label for="tm-type">{{ text('نوع المهمة', 'Task type') }}</label>
          <select id="tm-type" class="pp-input" [(ngModel)]="filterType" (change)="loadQueue()">
            <option value="">{{ text('كل الأنواع', 'All types') }}</option>
            <option value="Putaway">{{ text('تخزين', 'Putaway') }}</option>
            <option value="Replenishment">{{ text('إعادة تزويد', 'Replenishment') }}</option>
            <option value="Picking">{{ text('التقاط', 'Picking') }}</option>
            <option value="Transfer">{{ text('نقل', 'Transfer') }}</option>
          </select>
        </div>
        <div class="pp-field">
          <label for="tm-priority">{{ text('الأولوية', 'Priority') }}</label>
          <select id="tm-priority" class="pp-input" [(ngModel)]="filterPriority" (change)="loadQueue()">
            <option value="">{{ text('كل الأولويات', 'All priorities') }}</option>
            <option value="Critical">{{ text('عاجلة', 'Critical') }}</option>
            <option value="High">{{ text('عالية', 'High') }}</option>
            <option value="Normal">{{ text('عادية', 'Normal') }}</option>
          </select>
        </div>
        <div class="pp-field">
          <label for="tm-status">{{ text('الحالة', 'Status') }}</label>
          <select id="tm-status" class="pp-input" [(ngModel)]="filterStatus" (change)="loadQueue()">
            <option value="">{{ text('كل الحالات', 'All statuses') }}</option>
            <option value="Pending">{{ text('معلقة', 'Pending') }}</option>
            <option value="Assigned">{{ text('مسندة', 'Assigned') }}</option>
            <option value="InProgress">{{ text('قيد التنفيذ', 'In progress') }}</option>
            <option value="Blocked">{{ text('متوقفة', 'Blocked') }}</option>
          </select>
        </div>
        <div>
          <button type="button" class="pp-btn pp-btn--primary" style="width:100%" (click)="loadQueue()" [disabled]="loading()">
            {{ loading() ? text('جاري التحديث…', 'Loading…') : text('تحديث الطابور', 'Refresh queue') }}
          </button>
        </div>
      </div>

      @if (loading()) {
        <div class="pp-empty" role="status">{{ text('جاري تحميل المهام الحقيقية…', 'Loading actual warehouse tasks…') }}</div>
      } @else if (loadFailed()) {
        <div class="pp-empty" role="alert">
          <p>{{ text('تعذر تحميل المهام من النظام. تحقق من الاتصال ثم أعد المحاولة.', 'Could not load tasks from the system. Check the connection and retry.') }}</p>
          <button type="button" class="pp-btn pp-btn--primary" (click)="loadQueue()">{{ text('إعادة المحاولة', 'Try again') }}</button>
        </div>
      } @else if (!hasWarehouse) {
        <div class="pp-empty" role="status">{{ text('حدد مخزنًا من سياق العمل لعرض مهامه.', 'Select a warehouse in the active context to view its tasks.') }}</div>
      } @else {
        <div class="pp-table-wrap">
          <table class="pp-table">
            <thead>
              <tr>
                <th>{{ text('رقم المهمة', 'Task #') }}</th>
                <th>{{ text('النوع', 'Type') }}</th>
                <th>{{ text('الصنف', 'Item') }}</th>
                <th>{{ text('الأولوية', 'Priority') }}</th>
                <th>{{ text('من → إلى', 'Source → destination') }}</th>
                <th class="pp-center">{{ text('الكمية', 'Quantity') }}</th>
                <th>{{ text('المسند إليه', 'Assigned operator') }}</th>
                <th>{{ text('الحالة', 'Status') }}</th>
                <th class="pp-center">{{ text('الإجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (t of queue(); track t.id) {
                <tr>
                  <td>
                    <span class="pp-code">{{ t.taskNumber }}</span>
                    @if (t.zoneName) { <small style="display:block">{{ t.zoneName }}</small> }
                  </td>
                  <td><span class="pp-badge pp-badge--neutral">{{ taskTypeLabel(t.type) }}</span></td>
                  <td>
                    <span class="pp-code">{{ t.itemSku || text('غير محدد', 'Not specified') }}</span>
                    @if (t.itemName) { <small style="display:block">{{ t.itemName }}</small> }
                  </td>
                  <td><span [class]="'pp-badge ' + (t.priority === 'Critical' ? 'pp-badge--bad' : 'pp-badge--neutral')">{{ priorityLabel(t.priority) }}</span></td>
                  <td><span class="pp-code">{{ t.sourceLocationBarcode || text('غير محدد', 'Not set') }} → {{ t.destinationLocationBarcode || text('غير محدد', 'Not set') }}</span></td>
                  <td class="pp-center pp-num">{{ t.quantity }} {{ t.uomCode || '' }}</td>
                  <td>{{ t.assignedUserName || text('غير مسندة', 'Unassigned') }}</td>
                  <td><span [class]="t.isBlocked ? 'pp-badge pp-badge--warn' : 'pp-badge pp-badge--ok'">{{ statusLabel(t.status, t.isBlocked) }}</span></td>
                  <td class="pp-center">
                    <button type="button" class="pp-btn pp-btn--sm" (click)="assignPrompt(t)">{{ text('إسناد', 'Assign') }}</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9"><div class="pp-empty">{{ text('لا توجد مهام فعلية مطابقة لهذه الفلاتر في المخزن المحدد.', 'No actual warehouse tasks match these filters.') }}</div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `
})
export class TaskManagementComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly contextChanges = toObservable(this.activeContext.context);
  private readonly language = inject(LanguageService);
  readonly queue = signal<WarehouseTaskDto[]>([]);
  readonly loading = signal(false);
  readonly loadFailed = signal(false);

  filterType = '';
  filterPriority = '';
  filterStatus = '';

  get hasWarehouse(): boolean {
    return !!this.activeContext.context().warehouseId;
  }

  ngOnInit(): void {
    this.activeContext.loadDefaults();
    this.contextChanges.pipe(
      map((context) => context.warehouseId),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((warehouseId) => {
      if (warehouseId) {
        this.loadQueue();
        return;
      }
      this.queue.set([]);
      this.loading.set(false);
      this.loadFailed.set(false);
    });
  }

  text(ar: string, en: string): string {
    return this.language.lang() === 'ar' ? ar : en;
  }

  loadQueue(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    this.loadFailed.set(false);
    if (!warehouseId) {
      this.queue.set([]);
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.taskService.getSupervisorQueue(warehouseId, this.filterType, this.filterPriority, this.filterStatus)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => this.queue.set(res),
        error: () => {
          this.queue.set([]);
          this.loadFailed.set(true);
        }
      });
  }

  get criticalCount(): number {
    return this.queue().filter((t) => t.priority === 'Critical').length;
  }

  get blockedCount(): number {
    return this.queue().filter((t) => t.isBlocked || t.status === 'Blocked').length;
  }

  taskTypeLabel(type: string): string {
    const labels: Record<string, [string, string]> = {
      Receiving: ['استلام', 'Receiving'], QC: ['فحص الجودة', 'Quality check'], Putaway: ['تخزين', 'Putaway'],
      Replenishment: ['إعادة تزويد', 'Replenishment'], Picking: ['التقاط', 'Picking'], Packing: ['تعبئة', 'Packing'],
      Transfer: ['نقل', 'Transfer'], CycleCount: ['جرد دوري', 'Cycle count'], CrossDock: ['عبور مباشر', 'Cross-dock'],
      Decanting: ['تجزئة عبوة', 'Decanting'], Kitting: ['تجميع طقم', 'Kitting'],
    };
    const label = labels[type];
    return label ? this.text(label[0], label[1]) : type;
  }

  priorityLabel(priority: string): string {
    const labels: Record<string, [string, string]> = {
      Critical: ['عاجلة', 'Critical'], High: ['عالية', 'High'], Normal: ['عادية', 'Normal'], Low: ['منخفضة', 'Low'],
    };
    const label = labels[priority];
    return label ? this.text(label[0], label[1]) : priority;
  }

  statusLabel(status: string, blocked: boolean): string {
    if (blocked || status === 'Blocked') return this.text('متوقفة', 'Blocked');
    const labels: Record<string, [string, string]> = {
      Pending: ['معلقة', 'Pending'], Assigned: ['مسندة', 'Assigned'], Accepted: ['مقبولة', 'Accepted'],
      InProgress: ['قيد التنفيذ', 'In progress'], Completed: ['مكتملة', 'Completed'], Failed: ['فشلت', 'Failed'],
      Cancelled: ['ملغاة', 'Cancelled'], Exception: ['استثناء', 'Exception'],
    };
    const label = labels[status];
    return label ? this.text(label[0], label[1]) : status;
  }

  assignPrompt(t: WarehouseTaskDto): void {
    this.toast.show(this.text(
      `الإسناد للمهمة ${t.taskNumber} غير متاح من هذه الشاشة حاليًا.`,
      `Assignment for task ${t.taskNumber} is not connected on this screen yet.`
    ));
  }
}
