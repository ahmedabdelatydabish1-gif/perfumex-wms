import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, GrnDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-grn-list',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Goods Receipt Notes (GRN)</h1>
          <p class="text-sm text-gray-500">Inspect posted warehouse receipts, variances, and navigate directly to QC inspection records.</p>
        </div>
        <a routerLink="/inbound/receiving" mat-flat-button color="primary">+ Start Receiving</a>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">GRN #</th>
              <th class="p-3">ASN Ref</th>
              <th class="p-3">Supplier</th>
              <th class="p-3">Receipt Date</th>
              <th class="p-3">Lines</th>
              <th class="p-3">Posting Status</th>
              <th class="p-3 text-center">QC Links</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (grn of grns(); track grn.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ grn.grnNumber }}</td>
                <td class="p-3 text-slate-600">{{ grn.asnNumber || '-' }}</td>
                <td class="p-3">{{ grn.supplierName || 'Distributor Fragrance' }}</td>
                <td class="p-3">{{ grn.receivedAt | slice:0:19 }}</td>
                <td class="p-3">{{ grn.lines.length }} lines</td>
                <td class="p-3">
                  <span class="px-2 py-0.5 rounded text-xs bg-green-100 text-green-800 font-medium">{{ grn.postingStatus }}</span>
                </td>
                <td class="p-3 text-center">
                  <a routerLink="/quality/inspections" mat-stroked-button color="primary">Inspect in QC</a>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No GRN records recorded yet.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class GrnListComponent implements OnInit {
  private readonly inbound = inject(InboundService);
  readonly grns = signal<GrnDto[]>([]);

  ngOnInit(): void {
    this.inbound.getGrns().subscribe({
      next: (res) => this.grns.set(res)
    });
  }
}
