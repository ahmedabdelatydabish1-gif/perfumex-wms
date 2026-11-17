import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { TaskService, InterWarehouseTransferDto } from '../services/task.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-transfers',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Inter-Warehouse Transfers (IWT)</h1>
          <p class="text-sm text-gray-500">Full lifecycle: Draft → Approval → Picking → Dispatched → In-Transit → Scan Receipt → Reconciliation.</p>
        </div>
        <button mat-flat-button color="primary" (click)="openCreateTransfer()">+ New Transfer Order</button>
      </div>

      <!-- Transfers List -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Transfer #</th>
              <th class="p-3">Source Warehouse</th>
              <th class="p-3">Destination Warehouse</th>
              <th class="p-3">Carrier / Tracking</th>
              <th class="p-3">Lines</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (t of transfers(); track t.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ t.transferNumber }}</td>
                <td class="p-3">{{ t.sourceWarehouseName }}</td>
                <td class="p-3">{{ t.destinationWarehouseName }}</td>
                <td class="p-3 text-xs text-gray-500">{{ t.shippingCarrier || '-' }} {{ t.trackingNumber ? '(' + t.trackingNumber + ')' : '' }}</td>
                <td class="p-3">{{ t.lines.length }} items</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-semibold ' + (t.status === 'InTransit' ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-800')">
                    {{ t.status }}
                  </span>
                </td>
                <td class="p-3 text-center">
                  @if (t.status === 'Approved') {
                    <button mat-stroked-button color="primary" (click)="dispatch(t.id)">Dispatch</button>
                  } @else if (t.status === 'InTransit') {
                    <button mat-flat-button color="primary" (click)="receiveScanPrompt(t)">Receive at Dest</button>
                  } @else if (t.status === 'PartiallyReceived') {
                    <button mat-stroked-button color="warn" (click)="reconcilePrompt(t)">Reconcile Variance</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No inter-warehouse transfers recorded.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class TransfersComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly taskService = inject(TaskService);
  readonly transfers = signal<InterWarehouseTransferDto[]>([]);

  ngOnInit(): void {
    this.taskService.getInterWarehouseTransfers().subscribe({
      next: (res) => this.transfers.set(res)
    });
  }

  openCreateTransfer(): void {
    this.toast.show('Create Inter-Warehouse Transfer: Select source/destination warehouse and items.');
  }

  dispatch(id: string): void {
    this.taskService.dispatchTransfer(id, 'DHL Express', 'TRK-990145').subscribe({
      next: () => {
        this.toast.show('Transfer dispatched. Stock issued from source warehouse and placed In Transit.');
        this.ngOnInit();
      }
    });
  }

  receiveScanPrompt(t: InterWarehouseTransferDto): void {
    this.toast.show(`Receive Scan Station: Scan items at destination warehouse for transfer ${t.transferNumber}.`);
  }

  reconcilePrompt(t: InterWarehouseTransferDto): void {
    this.toast.show(`In-Transit Reconciliation: Review shortages/delays for ${t.transferNumber} before closing.`);
  }
}
