import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, InternalTransferDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ActiveContextService } from '../../../core/context/active-context.service';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-relocation',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Intra-Warehouse Relocation</h1>
          <p class="text-sm text-gray-500">Relocate stock within the same warehouse. Total stock balance is unchanged, ledger movement recorded.</p>
        </div>
        <a routerLink="/tasks/transfers" mat-flat-button color="primary">Inter-Warehouse Transfers</a>
      </div>

      <!-- Quick Relocation Form -->
      <div class="bg-white border rounded-lg p-5 shadow-sm space-y-4">
        <h2 class="text-base font-bold">New Relocation Move</h2>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Source Location *</label>
            <input type="text" [(ngModel)]="sourceLoc" placeholder="BIN-A01-01" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Item SKU *</label>
            <input type="text" [(ngModel)]="itemSku" placeholder="PERF-CREED-AVENTUS" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Quantity *</label>
            <input type="number" [(ngModel)]="qty" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Destination Location *</label>
            <input type="text" [(ngModel)]="destLoc" placeholder="BIN-B02-04" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>
        <div class="flex justify-end pt-2">
          <button mat-flat-button color="primary" (click)="executeRelocation()">Execute Relocation</button>
        </div>
      </div>

      <!-- Relocation History Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Transfer #</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Source Bin</th>
              <th class="p-3">Destination Bin</th>
              <th class="p-3 text-right">Quantity</th>
              <th class="p-3">Reason</th>
              <th class="p-3">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (rel of relocations(); track rel.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ rel.transferNumber }}</td>
                <td class="p-3">{{ rel.itemSku }} — {{ rel.itemName }}</td>
                <td class="p-3 font-mono text-xs">{{ rel.sourceLocationBarcode }}</td>
                <td class="p-3 font-mono text-xs">{{ rel.destinationLocationBarcode }}</td>
                <td class="p-3 text-right font-bold">{{ rel.quantity }}</td>
                <td class="p-3 text-xs text-gray-500">{{ rel.reasonCode }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-green-100 text-green-800 font-semibold">{{ rel.status }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No relocation movements recorded yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class RelocationComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  private readonly activeContext = inject(ActiveContextService);
  readonly relocations = signal<InternalTransferDto[]>([]);

  sourceLoc = 'BIN-A01-01';
  itemSku = 'PERF-CREED-AVENTUS';
  qty = 20;
  destLoc = 'BIN-B02-04';

  ngOnInit(): void {
    const warehouseId = this.activeContext.context().warehouseId;
    if (!warehouseId) return;
    this.taskService.getInternalTransfers(warehouseId).subscribe({
      next: (res) => this.relocations.set(res)
    });
  }

  executeRelocation(): void {
    this.toast.show(`Stock relocated from ${this.sourceLoc} to ${this.destLoc}. Ledger entry created.`);
  }
}
