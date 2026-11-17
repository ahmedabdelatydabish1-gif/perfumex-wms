import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, ReplenishmentRuleItem, ReplenishmentTaskItem } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-replenishment',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Replenishment Engine & Execution</h1>
          <p class="text-sm text-gray-500">Min/Max, Demand-Based, and Pick-Face forward replenishment tasks.</p>
        </div>
        <div class="flex gap-2">
          <button mat-flat-button color="primary" (click)="runEvaluation()">Evaluate Rules & Generate Tasks</button>
          <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
        </div>
      </div>

      <!-- Execution via Scan (P7-36) -->
      @if (activeTask(); as task) {
        <div class="bg-white border border-slate-200 p-4 rounded-lg space-y-3">
          <div class="flex justify-between items-center">
            <h2 class="text-sm font-bold uppercase text-slate-900">Task Execution: {{ task.taskNumber }}</h2>
            <button (click)="activeTask.set(null)" class="text-gray-500">✕</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">1. Scan Source (Expected: {{ task.sourceLocationBarcode }})</label>
              <input type="text" [(ngModel)]="scanSource" class="w-full border rounded px-3 py-2 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">2. Scan Item (Expected: {{ task.itemSku }})</label>
              <input type="text" [(ngModel)]="scanItem" class="w-full border rounded px-3 py-2 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">3. Scan Dest (Expected: {{ task.destinationLocationBarcode }})</label>
              <input type="text" [(ngModel)]="scanDest" class="w-full border rounded px-3 py-2 text-sm bg-white" />
            </div>
          </div>
          <button mat-flat-button color="primary" (click)="completeExecution(task)">Complete Transfer & Post</button>
        </div>
      }

      <!-- Tasks List -->
      <div class="bg-white rounded-lg shadow-sm border p-4 space-y-3">
        <h2 class="text-base font-bold">Pending Replenishment Tasks</h2>
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Task Number</th>
              <th class="p-3">Strategy</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Source Location</th>
              <th class="p-3">Destination</th>
              <th class="p-3 text-right">Quantity</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Execute</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (t of tasks(); track t.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ t.taskNumber }}</td>
                <td class="p-3">{{ t.strategy }}</td>
                <td class="p-3">{{ t.itemSku }} — {{ t.itemName }}</td>
                <td class="p-3">{{ t.sourceLocationBarcode }}</td>
                <td class="p-3">{{ t.destinationLocationBarcode }}</td>
                <td class="p-3 text-right font-bold">{{ t.requestedQuantity }} {{ t.uomCode }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-800">{{ t.status }}</span></td>
                <td class="p-3 text-center">
                  @if (t.status === 'Pending') {
                    <button mat-stroked-button color="primary" (click)="startTask(t)">Scan & Execute</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="p-4 text-center text-gray-500">No pending replenishment tasks.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class ReplenishmentComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inventory = inject(InventoryService);
  private readonly activeContext = inject(ActiveContextService);
  readonly tasks = signal<ReplenishmentTaskItem[]>([]);
  readonly activeTask = signal<ReplenishmentTaskItem | null>(null);

  scanSource = '';
  scanItem = '';
  scanDest = '';

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    this.inventory.getReplenishmentTasks().subscribe({
      next: (res) => this.tasks.set(res.items)
    });
  }

  runEvaluation(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    if (!warehouseId) {
      this.toast.show('Choose a warehouse in the header first.');
      return;
    }
    this.inventory.evaluateReplenishment(warehouseId).subscribe({
      next: (newTasks) => {
        this.toast.show(`Evaluation generated ${newTasks.length} replenishment tasks.`);
        this.loadTasks();
      }
    });
  }

  startTask(t: ReplenishmentTaskItem): void {
    this.activeTask.set(t);
    this.scanSource = t.sourceLocationBarcode;
    this.scanItem = t.itemSku;
    this.scanDest = t.destinationLocationBarcode;
  }

  completeExecution(t: ReplenishmentTaskItem): void {
    this.inventory.executeReplenishmentTask({
      taskId: t.id,
      scannedSourceLocation: this.scanSource,
      scannedItemOrBarcode: this.scanItem,
      scannedDestinationLocation: this.scanDest,
      actualQuantity: t.requestedQuantity
    }).subscribe({
      next: () => {
        this.toast.show('Task completed and stock movement posted.');
        this.activeTask.set(null);
        this.loadTasks();
      }
    });
  }
}
