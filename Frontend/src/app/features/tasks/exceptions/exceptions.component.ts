import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TaskService, WarehouseExceptionDto } from '../services/task.service';

@Component({
  selector: 'app-exceptions',
  standalone: true,
  imports: [TranslatePipe, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .exception-description { max-width: 520px; line-height: 1.6; }
    .exception-number { display: block; font-weight: 700; }
    .exception-table { min-width: 780px; }
    .exception-row td { vertical-align: middle; }
    .exception-intro { max-width: 680px; }
    @media (max-width: 640px) {
      .exception-intro { width: 100%; }
      .exception-actions { width: 100%; }
      .exception-actions .pp-btn { width: 100%; }
    }
  `],
  template: `
    <header class="pp-header">
      <div class="exception-intro">
        <div class="pp-eyebrow">{{ text('متابعة ومعالجة', 'Review & resolution') }}</div>
        <h1 class="pp-title">{{ 'pg.exceptions.1' | t }}</h1>
        <p class="pp-subtitle">{{ text('تابع المشكلات المسجلة في المستودع، راجع شدتها ووصفها، ثم سجّل الإجراء التصحيحي.', 'Review warehouse issues, understand their severity, and record the corrective action.') }}</p>
      </div>
      <div class="pp-actions exception-actions">
        <a routerLink="/tasks/supervisor-queue" class="pp-btn pp-btn--primary">{{ text('طابور مهام المشرف', 'Supervisor task queue') }}</a>
      </div>
    </header>

    <section class="pp-stats" aria-label="Exception summary">
      <div class="pp-stat">
        <div class="pp-stat__label">{{ text('إجمالي الاستثناءات', 'Total exceptions') }}</div>
        <div class="pp-stat__value">{{ exceptions().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ text('تحتاج إلى متابعة', 'Needs attention') }}</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ activeCount }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">{{ text('أولوية مرتفعة أو حرجة', 'High or critical severity') }}</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ urgentCount }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar">
        <div>
          <h2 class="pp-section-title">{{ text('سجل الاستثناءات', 'Exception register') }}</h2>
          <div class="pp-sub">{{ text('البيانات المعروضة تخص مخزن سياق العمل الحالي.', 'Showing records for the warehouse in the active context.') }}</div>
        </div>
        <span class="pp-badge pp-badge--neutral">{{ exceptions().length }} {{ text('سجل', 'records') }}</span>
      </div>

      @if (!hasWarehouse) {
        <div class="pp-empty" role="status">{{ text('حدد مخزنًا من سياق العمل لعرض استثناءاته.', 'Select a warehouse in the active context to view its exceptions.') }}</div>
      } @else {
        <div class="pp-table-wrap">
          <table class="pp-table exception-table">
            <thead>
              <tr>
                <th>{{ text('رقم الاستثناء', 'Exception #') }}</th>
                <th>{{ text('النوع', 'Type') }}</th>
                <th>{{ text('الخطورة', 'Severity') }}</th>
                <th>{{ text('الوصف', 'Description') }}</th>
                <th>{{ text('الحالة', 'Status') }}</th>
                <th class="pp-center">{{ text('الإجراء', 'Action') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (ex of exceptions(); track ex.id) {
                <tr class="exception-row">
                  <td><span class="pp-code exception-number">{{ ex.exceptionNumber }}</span></td>
                  <td><span class="pp-tag">{{ formatType(ex.exceptionType) }}</span></td>
                  <td><span [class]="'pp-badge ' + severityClass(ex.severity)">{{ severityLabel(ex.severity) }}</span></td>
                  <td><span class="exception-description">{{ ex.description }}</span></td>
                  <td><span [class]="'pp-badge ' + statusClass(ex.status)">{{ statusLabel(ex.status) }}</span></td>
                  <td class="pp-center">
                    @if (ex.status !== 'Closed') {
                      <button type="button" class="pp-btn pp-btn--sm" (click)="resolvePrompt(ex.id)">{{ text('تسجيل الحل', 'Resolve') }}</button>
                    } @else {
                      <span class="pp-sub">{{ text('مغلقة', 'Closed') }}</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6">
                    <div class="pp-empty">
                      <div style="font-size:28px;margin-bottom:8px">✓</div>
                      <strong>{{ text('لا توجد استثناءات مسجلة', 'No warehouse exceptions') }}</strong>
                      <div class="pp-sub">{{ text('ستظهر هنا الحالات التي تحتاج إلى مراجعة أو إجراء تصحيحي.', 'Exceptions requiring review or corrective action will appear here.') }}</div>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `
})
export class ExceptionsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  private readonly language = inject(LanguageService);
  readonly exceptions = signal<WarehouseExceptionDto[]>([]);

  get hasWarehouse(): boolean {
    return !!this.activeContext.context().warehouseId;
  }

  get activeCount(): number {
    return this.exceptions().filter((ex) => !['Closed', 'Resolved'].includes(ex.status)).length;
  }

  get urgentCount(): number {
    return this.exceptions().filter((ex) => ['High', 'Critical'].includes(ex.severity)).length;
  }

  ngOnInit(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    if (!warehouseId) {
      this.exceptions.set([]);
      return;
    }
    this.taskService.getExceptions(warehouseId).subscribe({
      next: (res) => this.exceptions.set(res)
    });
  }

  text(ar: string, en: string): string {
    return this.language.lang() === 'ar' ? ar : en;
  }

  formatType(value: string): string {
    return value.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  severityLabel(value: string): string {
    const labels: Record<string, [string, string]> = {
      Critical: ['حرجة', 'Critical'], High: ['مرتفعة', 'High'], Medium: ['متوسطة', 'Medium'], Low: ['منخفضة', 'Low']
    };
    const label = labels[value];
    return label ? this.text(label[0], label[1]) : value;
  }

  severityClass(value: string): string {
    if (value === 'Critical') return 'pp-badge--bad';
    if (value === 'High') return 'pp-badge--warn';
    return 'pp-badge--neutral';
  }

  statusLabel(value: string): string {
    const labels: Record<string, [string, string]> = {
      Open: ['مفتوحة', 'Open'], InProgress: ['قيد المعالجة', 'In progress'],
      Resolved: ['تم الحل', 'Resolved'], Closed: ['مغلقة', 'Closed']
    };
    const label = labels[value];
    return label ? this.text(label[0], label[1]) : value;
  }

  statusClass(value: string): string {
    if (value === 'Resolved' || value === 'Closed') return 'pp-badge--ok';
    if (value === 'Open' || value === 'InProgress') return 'pp-badge--warn';
    return 'pp-badge--neutral';
  }

  resolvePrompt(id: string): void {
    this.taskService.resolveException({
      exceptionId: id,
      resolutionAction: 'Stock relocated to secondary storage bin',
      resolutionNotes: 'Operator reassigned and issue cleared.'
    }).subscribe({
      next: () => {
        this.toast.show('Exception resolved.');
        this.ngOnInit();
      }
    });
  }
}
