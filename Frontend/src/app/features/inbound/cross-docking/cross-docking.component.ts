import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, CrossDockOrderDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-cross-docking',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Cross-Docking Operations</h1>
          <p class="text-sm text-gray-500">Fast-track direct transfer from Inbound GRN to Outbound Sales Orders with mandatory QC enforcement.</p>
        </div>
        <a routerLink="/inbound/receiving" mat-stroked-button>Back to Receiving</a>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Cross-Dock #</th>
              <th class="p-3">GRN #</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3 text-right">Quantity</th>
              <th class="p-3">Staging Location</th>
              <th class="p-3">QC Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (x of orders(); track x.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ x.crossDockNumber }}</td>
                <td class="p-3 text-slate-600">{{ x.grnNumber || 'GRN-2026-001' }}</td>
                <td class="p-3">{{ x.itemSku }} — {{ x.itemName }}</td>
                <td class="p-3 text-right font-bold">{{ x.quantity }} {{ x.uomCode || 'PCS' }}</td>
                <td class="p-3">{{ x.stagingLocationBarcode || 'STAGE-OUT-01' }}</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-medium ' + (x.qcPassed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')">
                    {{ x.qcPassed ? 'QC Passed' : 'Pending QC' }}
                  </span>
                </td>
                <td class="p-3 text-center">
                  @if (!x.qcPassed) {
                    <button mat-stroked-button color="primary" (click)="passQc(x.id)">Pass QC & Stage</button>
                  } @else {
                    <span class="text-xs text-green-700 font-semibold">Ready to Dispatch</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No active cross-docking orders.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class CrossDockingComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  readonly orders = signal<CrossDockOrderDto[]>([]);

  ngOnInit(): void {
    this.inbound.getCrossDocks().subscribe({
      next: (res) => this.orders.set(res)
    });
  }

  passQc(id: string): void {
    this.inbound.passCrossDockQc(id).subscribe({
      next: () => {
        this.toast.show('Cross-dock order QC confirmed. Goods staged for outbound transfer.');
        this.ngOnInit();
      }
    });
  }
}
