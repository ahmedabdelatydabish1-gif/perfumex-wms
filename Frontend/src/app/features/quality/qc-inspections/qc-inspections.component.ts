import { ChangeDetectionStrategy, Component, inject, OnInit, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { QualityService, QcInspectionDto } from '../services/quality.service';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/feedback/toast.service';

@Component({
  selector: 'app-qc-inspections',
  standalone: true,
  imports: [FormsModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Quality Control Inspections</h1>
          <p class="text-sm text-gray-500">Record checklist results, enforce live quantity split validation, and release stock.</p>
        </div>
        <div class="flex gap-2">
          <a routerLink="/quality/ncrs" mat-stroked-button>NCR Reports</a>
          <a routerLink="/quality/authenticity" mat-stroked-button>Authenticity</a>
        </div>
      </div>

      <!-- Active Inspection Modal (P9-09) -->
      @if (activeInspection(); as insp) {
        <div class="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div class="bg-white rounded-lg shadow-xl p-6 max-w-2xl w-full space-y-4 max-h-[90vh] overflow-y-auto">
            <div class="flex justify-between items-center border-b pb-2">
              <h2 class="text-lg font-bold">Inspection: {{ insp.inspectionNumber }}</h2>
              <button (click)="activeInspection.set(null)" class="text-gray-500">✕</button>
            </div>

            <div class="grid grid-cols-3 gap-2 bg-gray-50 p-3 rounded text-xs">
              <div>SKU: <strong>{{ insp.itemSku }}</strong></div>
              <div>Total Qty: <strong>{{ insp.totalReceivedQuantity }}</strong></div>
              <div>Sample Size: <strong>{{ insp.sampleSize }}</strong></div>
            </div>

            <!-- Checklists -->
            <div class="space-y-2">
              <h3 class="text-xs font-bold uppercase text-gray-700">Checkpoints Result</h3>
              @for (l of insp.lines; track l.id) {
                <div class="flex items-center justify-between p-2 bg-gray-50 rounded text-xs">
                  <span>{{ l.checkpointName || 'Checkpoint' }}</span>
                  <div class="flex gap-2">
                    <button [class]="l.passed ? 'bg-green-600 text-white px-2 py-1 rounded' : 'bg-gray-200 px-2 py-1 rounded'" (click)="l.passed = true">Pass</button>
                    <button [class]="!l.passed ? 'bg-red-600 text-white px-2 py-1 rounded' : 'bg-gray-200 px-2 py-1 rounded'" (click)="l.passed = false">Fail</button>
                  </div>
                </div>
              }
            </div>

            <!-- Quantity Split with Live Sum Validation (P9-09, P9-16) -->
            <div class="border-t pt-3 space-y-2">
              <h3 class="text-xs font-bold uppercase text-gray-700">Quantity Split (Live Sum Must Equal {{ insp.totalReceivedQuantity }})</h3>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block text-xs font-medium text-green-700">Accepted Qty</label>
                  <input type="number" [(ngModel)]="acceptedQty" class="w-full border rounded p-1 text-sm text-green-700 font-bold" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-red-700">Rejected Qty</label>
                  <input type="number" [(ngModel)]="rejectedQty" class="w-full border rounded p-1 text-sm text-red-700 font-bold" />
                </div>
                <div>
                  <label class="block text-xs font-medium text-amber-700">Quarantined Qty</label>
                  <input type="number" [(ngModel)]="quarantinedQty" class="w-full border rounded p-1 text-sm text-amber-700 font-bold" />
                </div>
              </div>

              <div [class]="splitValid() ? 'text-green-700 text-xs font-bold' : 'text-red-600 text-xs font-bold'">
                Current Sum: {{ splitSum() }} / {{ insp.totalReceivedQuantity }} {{ splitValid() ? '✓ Valid' : '⚠ Sum Mismatch' }}
              </div>
            </div>

            <div class="flex justify-end gap-2 pt-2 border-t">
              <button mat-stroked-button (click)="activeInspection.set(null)">Cancel</button>
              <button mat-flat-button color="primary" [disabled]="!splitValid()" (click)="saveResults(insp)">Confirm & Post Stock Status</button>
            </div>
          </div>
        </div>
      }

      <!-- Inspections Table -->
      <div class="bg-white rounded-lg shadow-sm border overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-50 border-b text-gray-700">
            <tr>
              <th class="p-3">Inspection #</th>
              <th class="p-3">GRN #</th>
              <th class="p-3">SKU & Item</th>
              <th class="p-3">Batch</th>
              <th class="p-3 text-right">Received Qty</th>
              <th class="p-3 text-right">Sample</th>
              <th class="p-3">Outcome</th>
              <th class="p-3 text-center">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y">
            @for (insp of inspections(); track insp.id) {
              <tr class="hover:bg-gray-50">
                <td class="p-3 font-semibold">{{ insp.inspectionNumber }}</td>
                <td class="p-3 text-slate-600">{{ insp.grnNumber || 'GRN-2026-001' }}</td>
                <td class="p-3">{{ insp.itemSku }} — {{ insp.itemName }}</td>
                <td class="p-3">{{ insp.batchNumber || '-' }}</td>
                <td class="p-3 text-right">{{ insp.totalReceivedQuantity }}</td>
                <td class="p-3 text-right font-semibold">{{ insp.sampleSize }}</td>
                <td class="p-3">
                  <span [class]="'px-2 py-0.5 rounded text-xs font-medium ' + (insp.outcome === 'Accepted' ? 'bg-green-100 text-green-800' : 'bg-amber-50 text-amber-800')">{{ insp.outcome }}</span>
                </td>
                <td class="p-3 text-center">
                  @if (insp.outcome === 'Pending') {
                    <button mat-stroked-button color="primary" (click)="openInspection(insp)">Inspect Sample</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="p-6 text-center text-gray-500">No QC inspection records found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class QcInspectionsComponent implements OnInit {
  private readonly quality = inject(QualityService);
  private readonly toast = inject(ToastService);
  readonly inspections = signal<QcInspectionDto[]>([]);
  readonly activeInspection = signal<QcInspectionDto | null>(null);

  acceptedQty = 0;
  rejectedQty = 0;
  quarantinedQty = 0;

  readonly splitSum = computed(() => Number(this.acceptedQty) + Number(this.rejectedQty) + Number(this.quarantinedQty));
  readonly splitValid = computed(() => {
    const active = this.activeInspection();
    if (!active) return false;
    return this.splitSum() === active.totalReceivedQuantity;
  });

  ngOnInit(): void {
    this.quality.getInspections().subscribe({
      next: (res) => this.inspections.set(res)
    });
  }

  openInspection(insp: QcInspectionDto): void {
    this.activeInspection.set(insp);
    this.acceptedQty = insp.totalReceivedQuantity;
    this.rejectedQty = 0;
    this.quarantinedQty = 0;
  }

  saveResults(insp: QcInspectionDto): void {
    this.quality.recordResults({
      inspectionId: insp.id,
      checklistResults: (insp.lines || []).map((l) => ({ checklistItemId: l.checklistItemId, passed: l.passed })),
      acceptedQuantity: this.acceptedQty,
      rejectedQuantity: this.rejectedQty,
      quarantinedQuantity: this.quarantinedQty,
      outcome: this.rejectedQty > 0 ? 'PartiallyAccepted' : 'Accepted'
    }).subscribe({
      next: () => {
        this.toast.show('QC inspection completed. Stock status updated.');
        this.activeInspection.set(null);
        this.ngOnInit();
      }
    });
  }
}
