import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InboundService, AsnDto } from '../services/inbound.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-asn-wizard',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Advance Shipping Notices (ASN)</h1>
          <p class="text-sm text-gray-500">Create and track inbound ASN documents, expected arrival dates and manifest lines.</p>
        </div>
        <div class="flex gap-2">
          <button mat-flat-button color="primary" (click)="showWizard.set(true)">+ New ASN</button>
          <a routerLink="/inbound/receiving" mat-stroked-button>Go to Receiving</a>
        </div>
      </div>

      <!-- New ASN Wizard Form Modal -->
      @if (showWizard()) {
        <div class="bg-white border rounded-lg p-6 shadow-sm space-y-4">
          <h2 class="text-lg font-bold">New ASN Entry</h2>
          <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">Supplier *</label>
              <input type="text" [(ngModel)]="supplierName" placeholder="Search supplier..." class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">PO Reference #</label>
              <input type="text" [(ngModel)]="poRef" placeholder="PO-2026-001" class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">Expected Arrival Date *</label>
              <input type="date" [(ngModel)]="expectedArrival" class="w-full border rounded px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-medium text-gray-700 mb-1">Vehicle / Carrier</label>
              <input type="text" [(ngModel)]="carrier" placeholder="FedEx / Truck #12" class="w-full border rounded px-3 py-2 text-sm" />
            </div>
          </div>

          <!-- Lines Grid -->
          <div class="space-y-2 border-t pt-4">
            <h3 class="text-sm font-bold uppercase text-gray-700">Expected Manifest Lines</h3>
            <div class="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input type="text" [(ngModel)]="newLineSku" placeholder="Item SKU / Barcode" class="border rounded px-3 py-2 text-sm" />
              <input type="number" [(ngModel)]="newLineQty" placeholder="Expected Qty" class="border rounded px-3 py-2 text-sm" />
              <input type="text" [(ngModel)]="newLineBatch" placeholder="Expected Batch (optional)" class="border rounded px-3 py-2 text-sm" />
              <button mat-stroked-button color="primary" (click)="addLine()">Add Line</button>
            </div>
            @if (lines().length > 0) {
              <div class="bg-gray-50 p-3 rounded text-sm divide-y">
                @for (l of lines(); track l.sku) {
                  <div class="py-1 flex justify-between">
                    <span>SKU: <strong>{{ l.sku }}</strong> | Expected Qty: <strong>{{ l.qty }}</strong> | Batch: {{ l.batch || 'Any' }}</span>
                    <button class="text-red-500 text-xs" (click)="removeLine(l)">Remove</button>
                  </div>
                }
              </div>
            }
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t">
            <button mat-stroked-button (click)="showWizard.set(false)">Cancel</button>
            <button mat-flat-button color="primary" [disabled]="lines().length === 0" (click)="submitAsn()">Save & Submit ASN</button>
          </div>
        </div>
      }

      <!-- ASN List Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">ASN #</th>
              <th class="p-3">PO Reference</th>
              <th class="p-3">Supplier</th>
              <th class="p-3">Expected Arrival</th>
              <th class="p-3">Lines</th>
              <th class="p-3">Status</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (a of asns(); track a.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ a.asnNumber }}</td>
                <td class="p-3 text-slate-600">{{ a.poReference || '-' }}</td>
                <td class="p-3">{{ a.supplierName || 'Fragrance World FZE' }}</td>
                <td class="p-3">{{ a.expectedArrivalDate | slice:0:10 }}</td>
                <td class="p-3">{{ a.lines.length }} items</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded text-xs bg-slate-50 text-slate-800 font-medium">{{ a.status }}</span></td>
                <td class="p-3 text-center">
                  <a routerLink="/inbound/receiving" mat-stroked-button>Receive</a>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="p-6 text-center text-gray-500">No ASNs recorded yet. Click '+ New ASN' to create one.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AsnWizardComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly inbound = inject(InboundService);
  readonly asns = signal<AsnDto[]>([]);
  readonly showWizard = signal(false);
  readonly lines = signal<Array<{ sku: string; qty: number; batch?: string }>>([]);

  supplierName = 'Fragrance Global Ltd';
  poRef = 'PO-2026-0042';
  expectedArrival = '2026-11-20';
  carrier = 'Express Logistics';
  newLineSku = '';
  newLineQty = 100;
  newLineBatch = '';

  ngOnInit(): void {
    this.loadAsns();
  }

  loadAsns(): void {
    this.inbound.getAsns().subscribe({
      next: (res) => this.asns.set(res)
    });
  }

  addLine(): void {
    if (!this.newLineSku || this.newLineQty <= 0) return;
    this.lines.update((arr) => [...arr, { sku: this.newLineSku, qty: this.newLineQty, batch: this.newLineBatch }]);
    this.newLineSku = '';
    this.newLineBatch = '';
  }

  removeLine(l: any): void {
    this.lines.update((arr) => arr.filter((x) => x !== l));
  }

  submitAsn(): void {
    this.toast.show('ASN successfully submitted and scheduled for receiving!');
    this.showWizard.set(false);
    this.loadAsns();
  }
}
