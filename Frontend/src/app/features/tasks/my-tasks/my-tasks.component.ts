import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Observable, finalize } from 'rxjs';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { TaskService, WarehouseTaskDto } from '../services/task.service';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [CommonModule, TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; color: #1c1917; font-family: 'Cairo', system-ui, sans-serif; }
    .page { max-width: 1120px; margin: 0 auto; padding: clamp(16px, 3vw, 32px); display: grid; gap: 22px; }
    .page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding-bottom: 20px; border-bottom: 1px solid #e7e5e4; }
    .eyebrow { color: #8a6d3b; font-size: .78rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; margin-bottom: 7px; }
    .page-title { margin: 0; color: #1c1917; font-size: clamp(1.5rem, 3vw, 2rem); font-weight: 800; line-height: 1.25; }
    .page-subtitle { color: #78716c; margin: 7px 0 0; line-height: 1.65; max-width: 62ch; }
    .putaway-link { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 18px; border: 1px solid #d6d3d1; border-radius: 10px; color: #44403c; background: #fff; font-weight: 700; text-decoration: none; white-space: nowrap; transition: .18s ease; }
    .putaway-link:hover { color: #6e5428; border-color: #b69a68; background: #fffcf6; }
    .summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .summary-card { display: flex; align-items: center; gap: 14px; padding: 17px 19px; border: 1px solid #e7e5e4; border-radius: 14px; background: #fff; box-shadow: 0 2px 8px rgba(28,25,23,.035); }
    .summary-icon { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; color: #8a6d3b; background: #f7f2e8; font-size: 1.1rem; font-weight: 800; }
    .summary-card.urgent .summary-icon { color: #b42318; background: #fff1f0; }
    .summary-card.active .summary-icon { color: #1d4ed8; background: #eff6ff; }
    .summary-label { display: block; color: #78716c; font-size: .8rem; font-weight: 600; margin-bottom: 3px; }
    .summary-value { color: #1c1917; font-size: 1.4rem; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
    .task-list { display: grid; gap: 14px; }
    .task-card { position: relative; overflow: hidden; background: #fff; border: 1px solid #e7e5e4; border-radius: 16px; box-shadow: 0 3px 12px rgba(28,25,23,.045); }
    .task-card::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 0; width: 4px; background: #d6d3d1; }
    .task-card.priority-critical::before { background: #dc2626; }
    .task-card.priority-high::before { background: #d97706; }
    .task-card.is-blocked { border-color: #f3d28b; }
    .task-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 19px 22px 15px; }
    .task-labels { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .chip { display: inline-flex; align-items: center; min-height: 27px; padding: 3px 10px; border-radius: 999px; font-size: .75rem; font-weight: 800; line-height: 1.2; }
    .type-chip { color: #57534e; background: #f5f5f4; }
    .priority-chip { color: #57534e; background: #f5f5f4; }
    .priority-chip.priority-critical { color: #b42318; background: #fff1f0; }
    .priority-chip.priority-high { color: #92400e; background: #fffbeb; }
    .status-chip { color: #57534e; background: #f5f5f4; }
    .status-in-progress { color: #1d4ed8; background: #eff6ff; }
    .status-accepted { color: #6d28d9; background: #f5f3ff; }
    .status-assigned { color: #92400e; background: #fffbeb; }
    .status-blocked, .blocked-chip { color: #92400e; background: #fff7e6; }
    .status-failed, .status-exception { color: #b42318; background: #fff1f0; }
    .task-number { margin: 11px 0 0; color: #1c1917; font: 800 1.08rem 'JetBrains Mono', monospace; direction: ltr; text-align: start; }
    .task-content { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 18px; align-items: center; padding: 0 22px 20px; }
    .item-info { min-width: 0; }
    .item-sku { color: #8a6d3b; font: 800 .83rem 'JetBrains Mono', monospace; direction: ltr; text-align: start; overflow-wrap: anywhere; }
    .item-name { margin-top: 4px; color: #292524; font-size: .98rem; font-weight: 700; }
    .item-missing { color: #a8a29e; font-size: .84rem; font-weight: 500; }
    .quantity-box { min-width: 112px; text-align: center; padding: 10px 14px; border: 1px solid #eee9df; border-radius: 12px; background: #fcfaf6; }
    .quantity-value { display: block; color: #1c1917; font: 800 1.35rem 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
    .quantity-label { display: block; margin-top: 3px; color: #78716c; font-size: .73rem; font-weight: 700; }
    .route { display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); align-items: center; gap: 10px; padding: 13px 22px; border-top: 1px solid #f0eeeb; background: #fafaf9; }
    .route-stop { min-width: 0; }
    .route-label { display: block; margin-bottom: 5px; color: #78716c; font-size: .72rem; font-weight: 700; }
    .route-code { display: inline-block; max-width: 100%; color: #44403c; font: 700 .82rem 'JetBrains Mono', monospace; direction: ltr; text-align: start; overflow-wrap: anywhere; }
    .route-arrow { color: #a8a29e; font-size: 1.2rem; font-weight: 800; }
    .task-actions { display: flex; flex-wrap: wrap; gap: 9px; padding: 14px 22px 18px; border-top: 1px solid #f0eeeb; }
    .action-button { min-height: 46px; padding: 0 16px; border: 1px solid #d6d3d1; border-radius: 9px; color: #44403c; background: #fff; font: inherit; font-size: .83rem; font-weight: 800; cursor: pointer; transition: .18s ease; }
    .action-button:hover:not(:disabled) { border-color: #b69a68; background: #fffcf6; }
    .action-button.primary { color: #fff; border-color: #8a6d3b; background: #8a6d3b; }
    .action-button.primary:hover:not(:disabled) { background: #735a2f; }
    .action-button.success { color: #fff; border-color: #047857; background: #047857; }
    .action-button.danger { color: #b42318; border-color: #fecaca; background: #fff; }
    .action-button:disabled { opacity: .55; cursor: wait; }
    .blocked-note { padding: 11px 22px; color: #92400e; background: #fffbeb; font-size: .83rem; font-weight: 600; }
    .state-card { display: grid; justify-items: center; gap: 10px; padding: clamp(32px, 7vw, 58px) 22px; border: 1px dashed #d6d3d1; border-radius: 16px; background: #fff; text-align: center; }
    .state-icon { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 16px; color: #8a6d3b; background: #f7f2e8; font-size: 1.35rem; font-weight: 800; }
    .state-title { margin: 0; color: #292524; font-size: 1.05rem; font-weight: 800; }
    .state-copy { max-width: 48ch; margin: 0; color: #78716c; font-size: .9rem; line-height: 1.65; }
    .state-error { border-color: #fecaca; background: #fffafa; }
    .state-error .state-icon { color: #b42318; background: #fff1f0; }
    .inline-alert { padding: 12px 15px; border: 1px solid #fecaca; border-radius: 10px; color: #991b1b; background: #fff7f7; font-size: .86rem; font-weight: 600; }
    .spinner { width: 24px; height: 24px; border: 3px solid #e7e5e4; border-top-color: #8a6d3b; border-radius: 50%; animation: spin .8s linear infinite; }
    .loading-line { width: min(440px, 80%); height: 10px; border-radius: 999px; background: #f5f5f4; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 720px) {
      .page-header { align-items: stretch; flex-direction: column; }
      .putaway-link { width: 100%; box-sizing: border-box; }
      .summary-grid { grid-template-columns: 1fr; gap: 9px; }
      .summary-card { padding: 13px 15px; }
      .task-top { padding: 16px 17px 13px; }
      .task-content { grid-template-columns: 1fr; padding: 0 17px 16px; }
      .quantity-box { justify-self: start; min-width: 130px; }
      .route { padding-inline: 17px; }
      .task-actions { padding-inline: 17px; }
      .action-button { flex: 1 1 130px; }
    }
  `],
  template: `
    <main class="page">
      <header class="page-header">
        <div>
          <div class="eyebrow">{{ text('تشغيل المستودع', 'Warehouse operations') }}</div>
          <h1 class="page-title">{{ 'pg.my-tasks.1' | t }}</h1>
          <p class="page-subtitle">{{ text('اعرض المهام المسندة إليك ونفّذها خطوة بخطوة.', 'View and complete the warehouse tasks assigned to you.') }}</p>
        </div>
        <a routerLink="/tasks/putaway" class="putaway-link">{{ text('فتح محطة التخزين', 'Open putaway station') }}</a>
      </header>

      @if (!loading() && !errorMessage() && tasks().length > 0) {
        <section class="summary-grid" aria-label="Task summary">
          <article class="summary-card">
            <span class="summary-icon" aria-hidden="true">▤</span>
            <div><span class="summary-label">{{ text('المهام المفتوحة', 'Open tasks') }}</span><strong class="summary-value">{{ tasks().length }}</strong></div>
          </article>
          <article class="summary-card urgent">
            <span class="summary-icon" aria-hidden="true">!</span>
            <div><span class="summary-label">{{ text('أولوية عاجلة', 'Critical priority') }}</span><strong class="summary-value">{{ criticalCount() }}</strong></div>
          </article>
          <article class="summary-card active">
            <span class="summary-icon" aria-hidden="true">↻</span>
            <div><span class="summary-label">{{ text('قيد التنفيذ', 'In progress') }}</span><strong class="summary-value">{{ inProgressCount() }}</strong></div>
          </article>
        </section>
      }

      @if (actionError()) {
        <div class="inline-alert" role="alert">{{ actionError() }}</div>
      }

      @if (loading()) {
        <section class="state-card" aria-live="polite">
          <span class="spinner" aria-hidden="true"></span>
          <h2 class="state-title">{{ text('جاري تحميل مهامك', 'Loading your tasks') }}</h2>
          <span class="loading-line" aria-hidden="true"></span>
        </section>
      } @else if (errorMessage()) {
        <section class="state-card state-error" role="alert">
          <span class="state-icon" aria-hidden="true">!</span>
          <h2 class="state-title">{{ text('تعذر تحميل المهام', 'Could not load tasks') }}</h2>
          <p class="state-copy">{{ errorMessage() }}</p>
          <button type="button" class="action-button primary" (click)="loadTasks()">{{ text('إعادة المحاولة', 'Try again') }}</button>
        </section>
      } @else if (tasks().length === 0) {
        <section class="state-card">
          <span class="state-icon" aria-hidden="true">✓</span>
          <h2 class="state-title">{{ text('لا توجد مهام مسندة إليك حاليًا', 'No tasks are assigned to you right now') }}</h2>
          <p class="state-copy">{{ text('ستظهر هنا المهام الفعلية بمجرد أن يسند المشرف مهمة إلى حسابك.', 'Your real assigned tasks will appear here as soon as a supervisor assigns one to your account.') }}</p>
        </section>
      } @else {
        <section class="task-list" aria-label="Assigned warehouse tasks">
          @for (task of tasks(); track task.id) {
            <article class="task-card" [class.priority-critical]="task.priority === 'Critical'" [class.priority-high]="task.priority === 'High'" [class.is-blocked]="task.isBlocked || task.status === 'Blocked'">
              <div class="task-top">
                <div>
                  <div class="task-labels">
                    <span class="chip type-chip">{{ taskTypeLabel(task.type) }}</span>
                    <span [class]="'chip priority-chip priority-' + task.priority.toLowerCase()">{{ priorityLabel(task.priority) }}</span>
                    <span [class]="'chip status-chip ' + statusClass(task.status)">{{ statusLabel(task.status) }}</span>
                    @if (task.isBlocked || task.status === 'Blocked') {
                      <span class="chip blocked-chip">{{ text('متوقفة لحين حل الاعتماد', 'Blocked by a dependency') }}</span>
                    }
                  </div>
                  <h2 class="task-number">{{ task.taskNumber }}</h2>
                </div>
              </div>

              <div class="task-content">
                <div class="item-info">
                  <div class="item-sku">{{ task.itemSku || text('بيانات الصنف غير متاحة', 'Item details unavailable') }}</div>
                  @if (task.itemName) {
                    <div class="item-name">{{ task.itemName }}</div>
                  }
                </div>
                <div class="quantity-box">
                  <span class="quantity-value">{{ task.quantity }}</span>
                  <span class="quantity-label">{{ task.uomCode || text('وحدة', 'units') }}</span>
                </div>
              </div>

              <div class="route">
                <div class="route-stop">
                  <span class="route-label">{{ text('من الموقع', 'From location') }}</span>
                  <span class="route-code">{{ task.sourceLocationBarcode || '—' }}</span>
                </div>
                <span class="route-arrow" aria-hidden="true">{{ text('←', '→') }}</span>
                <div class="route-stop">
                  <span class="route-label">{{ text('إلى الموقع', 'To location') }}</span>
                  <span class="route-code">{{ task.destinationLocationBarcode || '—' }}</span>
                </div>
              </div>

              @if (task.isBlocked || task.status === 'Blocked') {
                <div class="blocked-note">{{ text('لن يبدأ التنفيذ حتى تكتمل المهمة أو الموافقة المطلوبة.', 'This task cannot start until its prerequisite is completed.') }}</div>
              }

              <div class="task-actions">
                @if (task.status === 'Assigned') {
                  <button type="button" class="action-button primary" [disabled]="busyTaskId() === task.id" (click)="accept(task.id)">{{ text('قبول المهمة', 'Accept task') }}</button>
                } @else if (task.status === 'Accepted') {
                  <button type="button" class="action-button primary" [disabled]="busyTaskId() === task.id || task.isBlocked" (click)="start(task.id)">{{ text('بدء التنفيذ', 'Start work') }}</button>
                } @else if (task.status === 'InProgress') {
                  <button type="button" class="action-button success" [disabled]="busyTaskId() === task.id" (click)="complete(task.id)">{{ text('إنهاء المهمة', 'Complete') }}</button>
                  <button type="button" class="action-button" [disabled]="busyTaskId() === task.id" (click)="pause(task.id)">{{ text('إيقاف مؤقت', 'Pause') }}</button>
                  <button type="button" class="action-button danger" [disabled]="busyTaskId() === task.id" (click)="fail(task.id)">{{ text('الإبلاغ عن مشكلة', 'Report issue') }}</button>
                }
                @if (busyTaskId() === task.id) {
                  <span class="summary-label" aria-live="polite">{{ text('جارٍ حفظ التحديث…', 'Saving update…') }}</span>
                }
              </div>
            </article>
          }
        </section>
      }
    </main>
  `,
})
export class MyTasksComponent implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly auth = inject(AuthService);
  private readonly language = inject(LanguageService);

  readonly tasks = signal<WarehouseTaskDto[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly busyTaskId = signal<string | null>(null);
  readonly criticalCount = computed(() => this.tasks().filter(task => task.priority === 'Critical').length);
  readonly inProgressCount = computed(() => this.tasks().filter(task => task.status === 'InProgress').length);

  ngOnInit(): void {
    this.loadTasks();
  }

  text(ar: string, en: string): string {
    return this.language.lang() === 'ar' ? ar : en;
  }

  taskTypeLabel(type: string): string {
    const labels: Record<string, [string, string]> = {
      Receiving: ['استلام', 'Receiving'], QC: ['فحص الجودة', 'Quality check'], Putaway: ['تخزين', 'Putaway'],
      Replenishment: ['إعادة تزويد', 'Replenishment'], Picking: ['التقاط طلب', 'Picking'], Packing: ['تعبئة', 'Packing'],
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

  statusLabel(status: string): string {
    const labels: Record<string, [string, string]> = {
      Pending: ['بانتظار الإسناد', 'Pending'], Assigned: ['مسندة إليك', 'Assigned'], Accepted: ['مقبولة', 'Accepted'],
      InProgress: ['قيد التنفيذ', 'In progress'], Completed: ['مكتملة', 'Completed'], Failed: ['فشلت', 'Failed'],
      Cancelled: ['ملغاة', 'Cancelled'], Exception: ['تحتاج مراجعة', 'Exception'], Blocked: ['متوقفة', 'Blocked'],
    };
    const label = labels[status];
    return label ? this.text(label[0], label[1]) : status;
  }

  statusClass(status: string): string {
    switch (status) {
      case 'Assigned': return 'status-assigned';
      case 'Accepted': return 'status-accepted';
      case 'InProgress': return 'status-in-progress';
      case 'Blocked': return 'status-blocked';
      case 'Failed': return 'status-failed';
      case 'Exception': return 'status-exception';
      default: return '';
    }
  }

  loadTasks(): void {
    const userId = this.auth.userId();
    if (!userId) {
      this.tasks.set([]);
      this.errorMessage.set(this.text('تعذر تحديد المستخدم الحالي. سجّل الدخول ثم أعد المحاولة.', 'Could not identify the signed-in user. Sign in and try again.'));
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.actionError.set(null);
    this.taskService.getMyTasks(userId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (res) => this.tasks.set(Array.isArray(res) ? res : []),
      error: () => {
        this.tasks.set([]);
        this.errorMessage.set(this.text('تعذر الاتصال بخدمة المهام. تحقق من الاتصال ثم أعد المحاولة.', 'The task service could not be reached. Check your connection and try again.'));
      },
    });
  }

  private runAction(taskId: string, action: () => Observable<WarehouseTaskDto>): void {
    this.busyTaskId.set(taskId);
    this.actionError.set(null);
    action().pipe(finalize(() => this.busyTaskId.set(null))).subscribe({
      next: () => this.loadTasks(),
      error: () => this.actionError.set(this.text('لم يتم حفظ التغيير. لم تتغير حالة المهمة؛ حاول مرة أخرى.', 'The update was not saved, so the task status has not changed. Try again.')),
    });
  }

  accept(id: string): void { this.runAction(id, () => this.taskService.acceptTask(id)); }
  start(id: string): void { this.runAction(id, () => this.taskService.startTask(id)); }
  pause(id: string): void { this.runAction(id, () => this.taskService.pauseTask(id, this.text('استراحة', 'Break'))); }
  complete(id: string): void { this.runAction(id, () => this.taskService.completeTask(id)); }

  fail(id: string): void {
    const reason = window.prompt(this.text('اكتب سبب المشكلة قبل إرسال البلاغ:', 'Enter the issue reason before submitting:'))?.trim();
    if (!reason) return;
    this.runAction(id, () => this.taskService.failTask({ taskId: id, reason }));
  }
}
