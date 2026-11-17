import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, SupplierReturnDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-supplier-returns',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Supplier Returns (RTV)</h1>
          <p class="text-sm text-gray-500">Process return to vendor requests, managerial approvals, picking and stock deduction.</p>
        </div>
        <button mat-flat-button color="warn" (click)="createReturnPrompt()">+ Request Return</button>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Return #</th>
              <th class="p-3">Supplier</th>
              <th class="p-3">Original GRN</th>
              <th class="p-3">Reason Code</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (r of returns(); track r.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ r.returnNumber }}</td>
                <td class="p-3">{{ r.supplierName || 'Primary Distributor' }}</td>
                <td class="p-3 text-slate-600">{{ r.originalGrnNumber || 'GRN-2026-004' }}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-red-100 text-red-800">{{ r.reasonCode }}</span></td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-gray-100 font-semibold">{{ r.status }}</span></td>
                <td class="p-3 text-center">
                  @if (r.status === 'Draft') {
                    <button mat-stroked-button color="primary" (click)="approve(r.id)">Approve</button>
                  } @else if (r.status === 'Approved') {
                    <button mat-flat-button color="warn" (click)="confirmDispatch(r.id)">Confirm Dispatch</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-6 text-center text-gray-500">No supplier returns recorded.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class SupplierReturnsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  readonly returns = signal<SupplierReturnDto[]>([]);

  ngOnInit(): void {
    this.inbound.getSupplierReturns().subscribe({
      next: (res) => this.returns.set(res)
    });
  }

  createReturnPrompt(): void {
    this.toast.show('Select original GRN and items to request return to vendor.');
  }

  approve(id: string): void {
    this.inbound.approveSupplierReturn(id).subscribe({
      next: () => this.ngOnInit()
    });
  }

  confirmDispatch(id: string): void {
    this.inbound.confirmDispatchSupplierReturn(id).subscribe({
      next: () => this.toast.show('Stock deducted and return dispatched.')
    });
  }
}
