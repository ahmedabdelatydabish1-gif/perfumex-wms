import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { InventoryService, SerialTimeline } from '../services/inventory.service';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-serial-tracking',
  standalone: true,
  imports: [TranslatePipe, FormsModule, MatButtonModule, RouterLink, SlicePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ 'pg.serial-tracking.1' | t }}</h1>
          <p class="page-subtitle">Scan or input bottle serial number to inspect entire movement lifecycle.</p>
        </div>
        <a routerLink="/inventory" mat-stroked-button>Back to Overview</a>
      </div>

      <div class="bg-white p-4 rounded-lg shadow-sm border max-w-xl flex gap-3">
        <input type="text" [(ngModel)]="scanInput" (keyup.enter)="searchSerial()" placeholder="Scan bottle serial barcode..." class="flex-1 border rounded px-3 py-2 text-sm" />
        <button mat-flat-button color="primary" (click)="searchSerial()">Track</button>
      </div>

      @if (timeline(); as t) {
        <div class="bg-white p-6 rounded-lg shadow-sm border space-y-6">
          <div class="flex justify-between items-start border-b pb-4">
            <div>
              <h2 class="text-xl font-bold">Serial #{{ t.serial.number }}</h2>
              <p class="text-sm text-gray-600">{{ t.serial.itemSku }} — {{ t.serial.itemName }}</p>
            </div>
            <span class="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-bold">{{ t.serial.status }}</span>
          </div>

          <div class="grid grid-cols-3 gap-4 text-sm bg-gray-50 p-4 rounded">
            <div>Warehouse: <strong>{{ t.serial.warehouseName || '-' }}</strong></div>
            <div>Location: <strong>{{ t.serial.locationBarcode || '-' }}</strong></div>
            <div>Batch: <strong>{{ t.serial.batchNumber || '-' }}</strong></div>
          </div>

          <div>
            <h3 class="text-sm font-bold uppercase text-gray-700 mb-4">Movement Timeline</h3>
            <div class="space-y-4">
              @for (ev of t.history; track ev.movementId) {
                <div class="flex gap-4 items-start">
                  <div class="w-2 h-2 rounded-full bg-slate-600 mt-2"></div>
                  <div class="flex-1 border-l-2 border-slate-200 pl-4 py-1">
                    <div class="text-sm font-bold">{{ ev.type }} <span class="text-xs font-normal text-gray-500">({{ ev.timestamp | slice:0:19 }})</span></div>
                    <div class="text-xs text-gray-600">{{ ev.fromLocation || 'Start' }} → {{ ev.toLocation || 'Current' }}</div>
                    @if (ev.reason) { <div class="text-xs text-gray-500 mt-1">Reason: {{ ev.reason }}</div> }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class SerialTrackingComponent {
  private readonly inventory = inject(InventoryService);
  readonly timeline = signal<SerialTimeline | null>(null);
  scanInput = '';

  searchSerial(): void {
    if (!this.scanInput) return;
    this.inventory.getSerialTimeline(this.scanInput.trim()).subscribe({
      next: (res) => this.timeline.set(res)
    });
  }
}
