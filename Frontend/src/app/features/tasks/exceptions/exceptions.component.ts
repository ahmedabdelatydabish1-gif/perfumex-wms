import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, WarehouseExceptionDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-exceptions',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-red-700">{{ 'pg.exceptions.1' | t }}</h1>
          <p class="text-sm text-gray-500">Auto-captured failed operations, location full / incompatible alerts, investigation and resolution.</p>
        </div>
        <a routerLink="/tasks/supervisor-queue" mat-stroked-button>Task Queue</a>
      </div>

      <!-- Exceptions Table -->
      <div class="table-card">
        <table class="w-full text-left text-sm">
          <thead class="bg-red-50 border-b text-red-900">
            <tr>
              <th class="p-3">Exception #</th>
              <th class="p-3">Type</th>
              <th class="p-3">Severity</th>
              <th class="p-3">Description</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (ex of exceptions(); track ex.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ ex.exceptionNumber }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-red-100 text-red-800 font-bold">{{ ex.exceptionType }}</span></td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-gray-100 font-semibold">{{ ex.severity }}</span></td>
                <td class="p-3">{{ ex.description }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-800 font-bold">{{ ex.status }}</span></td>
                <td class="p-3 text-center">
                  @if (ex.status !== 'Closed') {
                    <button mat-stroked-button (click)="resolvePrompt(ex.id)">Resolve</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-6 text-center text-gray-500">No active warehouse exceptions.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class ExceptionsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  readonly exceptions = signal<WarehouseExceptionDto[]>([]);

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
