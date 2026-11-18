import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-returns-management',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="p-6 bg-white rounded-lg shadow-sm">
      <h2 class="text-xl font-bold mb-4">{{ 'pg.returns-management.1' | t }}</h2>
      <div class="flex gap-2 border-b pb-2 mb-4">
        <button (click)="tab = 'rma'" [class.font-bold]="tab === 'rma'" class="px-3 py-1">Customer Returns (RMA)</button>
        <button (click)="tab = 'dmg'" [class.font-bold]="tab === 'dmg'" class="px-3 py-1">Damage & Loss</button>
        <button (click)="tab = 'wo'" [class.font-bold]="tab === 'wo'" class="px-3 py-1">Write-Off Disposal</button>
        <button (click)="tab = 'recall'" [class.font-bold]="tab === 'recall'" class="px-3 py-1">Batch Recall</button>
      </div>
      <div *ngIf="tab === 'rma'">
        <p class="text-sm text-gray-600 mb-2">Inspect returned fragrance items and assign sellability disposition.</p>
        <button class="px-4 py-2 bg-slate-600 text-white rounded">Process RMA Intake</button>
      </div>
      <div *ngIf="tab === 'dmg'">
        <p class="text-sm text-gray-600 mb-2">Report bottle breakage or leakage with photo proof.</p>
        <button class="px-4 py-2 bg-red-600 text-white rounded">File Damage Report</button>
      </div>
      <div *ngIf="tab === 'wo'">
        <p class="text-sm text-gray-600 mb-2">Chemical destruction certificate and ledger credit.</p>
        <button class="px-4 py-2 bg-gray-800 text-white rounded">Request Write-Off</button>
      </div>
      <div *ngIf="tab === 'recall'">
        <p class="text-sm text-gray-600 mb-2">Emergency batch quarantine and customer lot tracking.</p>
        <button class="px-4 py-2 bg-amber-700 text-white rounded">Initiate Batch Recall Case</button>
      </div>
    </div>
  `
})
export class ReturnsManagementComponent {
  tab = 'rma';
}
