import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { OutboundService, WaveDto } from "../services/outbound.service";

@Component({
  selector: "app-wave-planning",
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold tracking-tight">Wave Planning & Order Batching</h1>
          <p class="text-sm text-gray-500">Group ready sales orders, choose picking method, and release waves.</p>
        </div>
      </div>

      <div class="bg-white p-5 rounded-lg shadow-sm border space-y-4">
        <h2 class="font-semibold text-sm">Create New Wave</h2>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Warehouse ID</label>
            <input type="text" [(ngModel)]="warehouseId" placeholder="Warehouse GUID..." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Picking Method</label>
            <select [(ngModel)]="pickingMethod" class="w-full border rounded px-3 py-2 text-sm">
              <option [value]="1">Single Order</option>
              <option [value]="2">Batch Picking</option>
              <option [value]="3">Zone Picking</option>
              <option [value]="4">Cluster Picking (Tote/Bin)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Assigned Team</label>
            <input type="text" [(ngModel)]="assignedTeam" placeholder="e.g. Zone-A Pickers" class="w-full border rounded px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-medium text-gray-700 mb-1">Order IDs (comma-separated)</label>
            <input type="text" [(ngModel)]="rawOrderIds" placeholder="Guid1, Guid2..." class="w-full border rounded px-3 py-2 text-sm" />
          </div>
        </div>
        <button mat-flat-button color="primary" (click)="createWave()">Create Wave</button>
      </div>

      <div class="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div class="p-4 border-b bg-gray-50 flex justify-between items-center">
          <h2 class="font-semibold text-sm">Active Waves</h2>
          <button mat-stroked-button (click)="loadWaves()">Refresh</button>
        </div>
        <table class="w-full text-left text-sm">
          <thead class="bg-gray-100 text-xs uppercase text-gray-700">
            <tr>
              <th class="p-3">Wave Number</th>
              <th class="p-3">Method</th>
              <th class="p-3">Status</th>
              <th class="p-3">Orders</th>
              <th class="p-3">Total Qty</th>
              <th class="p-3">Assigned Team</th>
              <th class="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let w of waves()" class="border-b hover:bg-gray-50">
              <td class="p-3 font-semibold">{{ w.waveNumber }}</td>
              <td class="p-3">{{ w.pickingMethod }}</td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded text-xs" [ngClass]="w.status === 'Released' ? 'bg-slate-50 text-slate-800' : 'bg-gray-100 text-gray-800'">
                  {{ w.status }}
                </span>
              </td>
              <td class="p-3">{{ w.totalOrders }}</td>
              <td class="p-3">{{ w.totalQuantity }}</td>
              <td class="p-3">{{ w.assignedTeam || 'Unassigned' }}</td>
              <td class="p-3">
                <button *ngIf="w.status === 'Planned'" mat-flat-button color="accent" (click)="releaseWave(w.id)">Release & Generate Tasks</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class WavePlanningComponent implements OnInit {
  private readonly outboundService = inject(OutboundService);

  warehouseId = "";
  pickingMethod = 2; // Batch
  assignedTeam = "";
  rawOrderIds = "";

  waves = signal<WaveDto[]>([]);

  ngOnInit(): void {
    if (this.warehouseId) {
      this.loadWaves();
    }
  }

  loadWaves(): void {
    if (!this.warehouseId) return;
    this.outboundService.getWaves(this.warehouseId).subscribe((list) => {
      this.waves.set(list);
    });
  }

  createWave(): void {
    const ids = this.rawOrderIds.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    if (!this.warehouseId || ids.length === 0) return;

    this.outboundService.createWave({
      warehouseId: this.warehouseId,
      pickingMethod: Number(this.pickingMethod),
      salesOrderIds: ids,
      assignedTeam: this.assignedTeam
    }).subscribe(() => {
      this.loadWaves();
      this.rawOrderIds = "";
    });
  }

  releaseWave(id: string): void {
    this.outboundService.releaseWave(id).subscribe(() => {
      this.loadWaves();
    });
  }
}
