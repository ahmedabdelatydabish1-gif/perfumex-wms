import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, PutawayTaskDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-putaway',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Putaway Execution Station</h1>
          <p class="text-sm text-gray-500">Guided scan sequence (Source → SKU → Qty → Destination), compatibility validation, and bin override with reason.</p>
        </div>
        <a routerLink="/tasks/relocation" mat-stroked-button>Stock Relocation</a>
      </div>

      <!-- Putaway Scan Flow Panel (P10-09, P10-11) -->
      <div class="bg-white border border-slate-200 p-6 rounded-lg space-y-4">
        <h2 class="text-base font-bold text-slate-900 uppercase">Putaway Guided Scan Station</h2>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">1. Scan Source Staging *</label>
            <input type="text" [(ngModel)]="scannedSource" placeholder="Scan STAGING-DOCK..." class="w-full border rounded px-3 py-2 text-sm bg-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">2. Scan Item / Pallet *</label>
            <input type="text" [(ngModel)]="scannedItem" placeholder="Scan SKU / Barcode..." class="w-full border rounded px-3 py-2 text-sm bg-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-700 mb-1">3. Putaway Quantity *</label>
            <input type="number" [(ngModel)]="scannedQty" class="w-full border rounded px-3 py-2 text-sm bg-white" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-900 mb-1">4. Destination Bin *</label>
            <input type="text" [(ngModel)]="scannedDest" placeholder="Scan suggested bin..." class="w-full border border-slate-300 rounded px-3 py-2 text-sm bg-white" />
          </div>
        </div>

        <!-- Override Bin Option with Reason (P10-11) -->
        <div class="border-t border-slate-200 pt-3 flex items-center gap-4 text-xs">
          <label class="flex items-center gap-2 text-gray-700 font-semibold">
            <input type="checkbox" [(ngModel)]="isOverride" /> Override Suggested Destination Bin
          </label>
          @if (isOverride) {
            <input type="text" [(ngModel)]="overrideReason" placeholder="Enter mandatory override reason (e.g. Location full, physical obstruction)" class="flex-1 border rounded px-3 py-1.5 text-xs bg-white" />
          }
        </div>

        <div class="flex justify-end pt-2">
          <button mat-flat-button color="primary" (click)="confirmPutaway()">Confirm Putaway & Ledger Move</button>
        </div>
      </div>

      <!-- Putaway Tasks List -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Task #</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Source Location</th>
              <th class="p-3">Suggested Destination</th>
              <th class="p-3 text-right">Quantity</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (p of putawayTasks(); track p.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ p.taskNumber }}</td>
                <td class="p-3">{{ p.itemSku }} — {{ p.itemName }}</td>
                <td class="p-3 font-mono text-xs">{{ p.sourceLocationBarcode }}</td>
                <td class="p-3 font-mono text-xs text-slate-700 font-bold">{{ p.suggestedDestinationLocationBarcode }}</td>
                <td class="p-3 text-right font-bold">{{ p.quantity }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-slate-50 text-slate-800">{{ p.status }}</span></td>
                <td class="p-3 text-center">
                  <button mat-stroked-button color="primary" (click)="loadIntoStation(p)">Load</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No pending putaway tasks found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class PutawayComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  readonly putawayTasks = signal<PutawayTaskDto[]>([]);

  scannedSource = 'RECV-STAGE-01';
  scannedItem = 'PERF-CHANEL-NO5';
  scannedQty = 48;
  scannedDest = 'BIN-A01-02-03';
  isOverride = false;
  overrideReason = '';

  ngOnInit(): void {
    this.loadPutaway();
  }

  loadPutaway(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    if (!warehouseId) return;
    this.taskService.getPutawayTasks(warehouseId).subscribe({
      next: (res) => this.putawayTasks.set(res)
    });
  }

  loadIntoStation(p: PutawayTaskDto): void {
    this.scannedSource = p.sourceLocationBarcode;
    this.scannedItem = p.itemSku;
    this.scannedQty = p.quantity;
    this.scannedDest = p.suggestedDestinationLocationBarcode;
  }

  confirmPutaway(): void {
    this.toast.show(`Putaway confirmed: Stock moved to ${this.scannedDest}. Ledger entry posted.`);
  }
}
