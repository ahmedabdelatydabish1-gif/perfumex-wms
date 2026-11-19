import { PAGE_STYLES } from '../../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../../shared/ui/page-polish';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, WarehouseTaskDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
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
        <div class="pp-eyebrow">Warehouse operations</div>
        <h1 class="pp-title">{{ 'pg.task-management.1' | t }}</h1>
        <p class="pp-subtitle">Unassigned task pool, workforce assignment, priority re-weighting, and dependency status.</p>
      </div>
      <div class="pp-actions">
        <a routerLink="/tasks/my-tasks" class="pp-btn pp-btn--ghost">My Tasks</a>
        <a routerLink="/tasks/exceptions" class="pp-btn pp-btn--primary">Exceptions Board</a>
      </div>
    </header>

    <section class="pp-stats">
      <div class="pp-stat">
        <div class="pp-stat__label">Tasks in queue</div>
        <div class="pp-stat__value">{{ queue().length }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Critical</div>
        <div class="pp-stat__value pp-stat__value--danger">{{ criticalCount }}</div>
      </div>
      <div class="pp-stat">
        <div class="pp-stat__label">Blocked by QC</div>
        <div class="pp-stat__value pp-stat__value--accent">{{ blockedCount }}</div>
      </div>
    </section>

    <section class="pp-panel">
      <div class="pp-toolbar" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;align-items:end">
        <div class="pp-field">
          <label for="tm-type">Task Type</label>
          <select id="tm-type" class="pp-input" [(ngModel)]="filterType" (change)="loadQueue()">
            <option value="">All Types</option>
            <option value="Putaway">Putaway</option>
            <option value="Replenishment">Replenishment</option>
            <option value="Picking">Picking</option>
            <option value="Transfer">Transfer</option>
          </select>
        </div>
        <div class="pp-field">
          <label for="tm-priority">Priority</label>
          <select id="tm-priority" class="pp-input" [(ngModel)]="filterPriority" (change)="loadQueue()">
            <option value="">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
          </select>
        </div>
        <div class="pp-field">
          <label for="tm-status">Status</label>
          <select id="tm-status" class="pp-input" [(ngModel)]="filterStatus" (change)="loadQueue()">
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Assigned">Assigned</option>
            <option value="InProgress">InProgress</option>
            <option value="Blocked">Blocked</option>
          </select>
        </div>
        <div>
          <button type="button" class="pp-btn pp-btn--primary" style="width:100%" (click)="loadQueue()">Refresh Queue</button>
        </div>
      </div>

      <div class="pp-table-wrap">
        <table class="pp-table">
          <thead>
            <tr>
              <th>Task #</th>
              <th>Type</th>
              <th>Priority</th>
              <th>Source → Destination</th>
              <th class="pp-center">Quantity</th>
              <th>Assigned Operator</th>
              <th>Status</th>
              <th class="pp-center">Action</th>
            </tr>
          </thead>
          <tbody>
            @for (t of queue(); track t.id) {
              <tr>
                <td><span class="pp-code">{{ t.taskNumber }}</span></td>
                <td><span class="pp-badge pp-badge--neutral">{{ t.type }}</span></td>
                <td><span [class]="'pp-badge ' + (t.priority === 'Critical' ? 'pp-badge--bad' : 'pp-badge--neutral')">{{ t.priority }}</span></td>
                <td><span class="pp-code">{{ t.sourceLocationBarcode || 'STAGING' }} → {{ t.destinationLocationBarcode || 'STORAGE' }}</span></td>
                <td class="pp-center pp-num">{{ t.quantity }}</td>
                <td>{{ t.assignedUserName || 'Unassigned' }}</td>
                <td><span [class]="t.isBlocked ? 'pp-badge pp-badge--warn' : 'pp-badge pp-badge--ok'">{{ t.isBlocked ? 'Blocked (QC)' : t.status }}</span></td>
                <td class="pp-center">
                  <button type="button" class="pp-btn pp-btn--sm" (click)="assignPrompt(t)">Assign</button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8"><div class="pp-empty">No warehouse tasks found matching criteria.</div></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `
})
export class TaskManagementComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  readonly queue = signal<WarehouseTaskDto[]>([]);

  filterType = '';
  filterPriority = '';
  filterStatus = '';

  ngOnInit(): void {
    this.loadQueue();
  }

  loadQueue(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    if (!warehouseId) return;
    this.taskService.getSupervisorQueue(warehouseId, this.filterType, this.filterPriority, this.filterStatus).subscribe({
      next: (res) => this.queue.set(res)
    });
  }

  get criticalCount(): number {
    return this.queue().filter((t) => t.priority === 'Critical').length;
  }

  get blockedCount(): number {
    return this.queue().filter((t) => t.isBlocked).length;
  }

  assignPrompt(t: WarehouseTaskDto): void {
    this.toast.show(`Assign Task ${t.taskNumber} to operator with zone affinity.`);
  }
}
