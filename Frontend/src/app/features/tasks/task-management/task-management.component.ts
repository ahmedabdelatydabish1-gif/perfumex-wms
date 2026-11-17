import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, WarehouseTaskDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-task-management',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Supervisor Task Queue Management</h1>
          <p class="text-sm text-gray-500">Unassigned task pool, workforce assignment, priority re-weighting, and dependency status.</p>
        </div>
        <div class="flex gap-2">
          <a routerLink="/tasks/my-tasks" mat-stroked-button>My Tasks</a>
          <a routerLink="/tasks/exceptions" mat-flat-button color="warn">Exceptions Board</a>
        </div>
      </div>

      <!-- Supervisor Filters -->
      <div class="bg-white p-4 rounded-lg shadow-sm border grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Task Type</label>
          <select [(ngModel)]="filterType" (change)="loadQueue()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Types</option>
            <option value="Putaway">Putaway</option>
            <option value="Replenishment">Replenishment</option>
            <option value="Picking">Picking</option>
            <option value="Transfer">Transfer</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Priority</label>
          <select [(ngModel)]="filterPriority" (change)="loadQueue()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-gray-700 mb-1">Status</label>
          <select [(ngModel)]="filterStatus" (change)="loadQueue()" class="w-full border rounded px-3 py-2 text-sm">
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Assigned">Assigned</option>
            <option value="InProgress">InProgress</option>
            <option value="Blocked">Blocked</option>
          </select>
        </div>
        <div class="flex items-end">
          <button mat-flat-button color="primary" class="w-full" (click)="loadQueue()">Refresh Queue</button>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Task #</th>
              <th class="p-3">Type</th>
              <th class="p-3">Priority</th>
              <th class="p-3">Source → Destination</th>
              <th class="p-3 text-right">Quantity</th>
              <th class="p-3">Assigned Operator</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (t of queue(); track t.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ t.taskNumber }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-gray-100 font-bold uppercase">{{ t.type }}</span></td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-bold ' + (t.priority === 'Critical' ? 'bg-red-100 text-red-800' : 'bg-slate-50 text-slate-800')">
                    {{ t.priority }}
                  </span>
                </td>
                <td class="p-3 font-mono text-xs">{{ t.sourceLocationBarcode || 'STAGING' }} → {{ t.destinationLocationBarcode || 'STORAGE' }}</td>
                <td class="p-3 text-right font-bold">{{ t.quantity }}</td>
                <td class="p-3">{{ t.assignedUserName || 'Unassigned' }}</td>
                <td class="p-3">
                  <span [class]="t.isBlocked ? 'px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-800 font-bold' : 'px-2 py-0.5 rounded text-xs bg-green-100 text-green-800'">
                    {{ t.isBlocked ? 'Blocked (QC)' : t.status }}
                  </span>
                </td>
                <td class="p-3 text-center">
                  <button mat-stroked-button (click)="assignPrompt(t)">Assign</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="p-6 text-center text-gray-500">No warehouse tasks found matching criteria.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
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

  assignPrompt(t: WarehouseTaskDto): void {
    this.toast.show(`Assign Task ${t.taskNumber} to operator with zone affinity.`);
  }
}
