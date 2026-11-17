import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-bulk-oils',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 bg-white rounded-lg shadow-sm">
      <h2 class="text-xl font-bold mb-4">Bulk Fragrance Oils Management (الزيوت العطرية السائبة)</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="block text-sm font-medium text-gray-700">Container</label>
          <select [(ngModel)]="selectedContainer" class="mt-1 block w-full rounded border-gray-300 p-2 border">
            <option value="DRUM-001">DRUM-001 (Oud Wood Concentrated Oil)</option>
            <option value="DRUM-002">DRUM-002 (French Vanilla Extrait)</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700">Withdrawal Amount</label>
          <input type="number" [(ngModel)]="amount" class="mt-1 block w-full rounded border-gray-300 p-2 border" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700">UOM</label>
          <select [(ngModel)]="uom" class="mt-1 block w-full rounded border-gray-300 p-2 border">
            <option value="L">Liters (L)</option>
            <option value="ml">Milliliters (ml)</option>
            <option value="Kg">Kilograms (Kg)</option>
            <option value="g">Grams (g)</option>
          </select>
        </div>
      </div>
      <div class="p-3 bg-amber-50 text-amber-800 text-sm rounded mb-4">
        Note: Density reference applied automatically (1 L ≠ 1 Kg).
      </div>
      <button class="px-4 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700">Record Bulk Withdrawal</button>
    </div>
  `
})
export class BulkOilsComponent {
  selectedContainer = 'DRUM-001';
  amount = 2.5;
  uom = 'L';
}
