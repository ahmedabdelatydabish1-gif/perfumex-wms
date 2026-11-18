import { AuthService } from '../../../core/auth/auth.service';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, WarehouseTaskDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6 max-w-5xl mx-auto">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.my-tasks.1' | t }}</h1>
          <p class="text-base text-gray-500">Scanner & tablet optimized view with large touch targets and instant status execution.</p>
        </div>
        <a routerLink="/tasks/putaway" mat-flat-button color="primary" class="h-12 px-6 text-base font-bold">Go to Putaway</a>
      </div>

      <!-- Task Cards with Large Touch Targets -->
      <div class="space-y-4">
        @for (task of tasks(); track task.id) {
          <div class="bg-white border-2 rounded-xl p-5 shadow-sm space-y-3" [class.border-red-400]="task.priority === 'Critical'">
            <div class="flex justify-between items-start">
              <div>
                <span class="text-xs font-mono px-2.5 py-1 rounded bg-gray-100 font-bold uppercase">{{ task.type }}</span>
                <span [class]="'ml-2 text-xs px-2.5 py-1 rounded font-bold uppercase ' + (task.priority === 'Critical' ? 'bg-red-100 text-red-800' : 'bg-slate-50 text-slate-800')">
                  {{ task.priority }} Priority
                </span>
                @if (task.isBlocked) {
                  <span class="ml-2 text-xs px-2.5 py-1 rounded bg-amber-50 text-amber-800 font-bold">BLOCKED BY QC</span>
                }
                <h2 class="text-xl font-bold mt-2 text-gray-900">{{ task.taskNumber }}</h2>
              </div>
              <span class="text-sm font-semibold px-3 py-1 rounded-full bg-green-50 text-green-700 border border-green-200">{{ task.status }}</span>
            </div>

            <div class="grid grid-cols-2 gap-2 bg-gray-50 p-3 rounded-lg text-sm">
              <div>Source: <strong class="font-mono text-gray-900">{{ task.sourceLocationBarcode || 'STAGING-01' }}</strong></div>
              <div>Destination: <strong class="font-mono text-gray-900">{{ task.destinationLocationBarcode || 'BIN-A12-04' }}</strong></div>
              <div>Quantity: <strong class="text-green-700 font-bold">{{ task.quantity }} Units</strong></div>
              <div>Item: <strong>{{ task.itemSku || 'PERF-DIOR-01' }}</strong></div>
            </div>

            <!-- Large Touch Actions for Rugged Tablets / Scanners -->
            <div class="grid grid-cols-3 gap-3 pt-2">
              @if (task.status === 'Assigned') {
                <button mat-flat-button color="primary" class="h-14 text-base font-bold" (click)="accept(task.id)">ACCEPT TASK</button>
              } @else if (task.status === 'Accepted') {
                <button mat-flat-button color="primary" class="h-14 text-base font-bold" [disabled]="task.isBlocked" (click)="start(task.id)">START WORK</button>
              } @else if (task.status === 'InProgress') {
                <button mat-flat-button color="primary" class="h-14 text-base font-bold bg-green-600 text-white" (click)="complete(task.id)">COMPLETE</button>
                <button mat-stroked-button class="h-14 text-base font-semibold" (click)="pause(task.id)">PAUSE</button>
                <button mat-flat-button color="warn" class="h-14 text-base font-semibold" (click)="fail(task.id)">REPORT ISSUE</button>
              }
            </div>
          </div>
        } @empty {
          <div class="bg-white p-12 text-center rounded-xl border text-gray-500 text-lg">
            No active warehouse tasks assigned to you. Standby for assignments from supervisor.
          </div>
        }
      </div>
    </div>
  `
})
export class MyTasksComponent implements OnInit {
  private readonly taskService = inject(TaskService);
  private readonly auth = inject(AuthService);
  readonly tasks = signal<WarehouseTaskDto[]>([]);

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    const userId = this.auth.userId();
    if (!userId) return;
    this.taskService.getMyTasks(userId).subscribe({
      next: (res) => this.tasks.set(res)
    });
  }

  accept(id: string): void {
    this.taskService.acceptTask(id).subscribe({ next: () => this.loadTasks() });
  }

  start(id: string): void {
    this.taskService.startTask(id).subscribe({ next: () => this.loadTasks() });
  }

  pause(id: string): void {
    this.taskService.pauseTask(id, 'Break').subscribe({ next: () => this.loadTasks() });
  }

  complete(id: string): void {
    this.taskService.completeTask(id).subscribe({ next: () => this.loadTasks() });
  }

  fail(id: string): void {
    this.taskService.failTask({ taskId: id, reason: 'Damaged packaging found during retrieval' }).subscribe({
      next: () => this.loadTasks()
    });
  }
}
