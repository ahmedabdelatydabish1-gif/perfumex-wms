import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-decanting',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 bg-white rounded-lg shadow-sm">
      <h2 class="text-xl font-bold mb-4">Decanting Operations Wizard (معالج التعبئة والتجزئة)</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label class="block text-sm font-medium text-gray-700">Source SKU (عطر المصدر)</label>
          <input type="text" [(ngModel)]="sourceSku" class="mt-1 block w-full rounded border-gray-300 p-2 border" placeholder="Select Perfume SKU" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700">Target Decant Size (حجم العبوة المستهدفة)</label>
          <select [(ngModel)]="bottleSize" class="mt-1 block w-full rounded border-gray-300 p-2 border">
            <option [value]="5">5 ml Sample</option>
            <option [value]="10">10 ml Pocket Atomizer</option>
            <option [value]="30">30 ml Travel Spray</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700">Planned Volume (ml)</label>
          <input type="number" [(ngModel)]="plannedVolume" class="mt-1 block w-full rounded border-gray-300 p-2 border" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700">Actual Output Bottles</label>
          <input type="number" [(ngModel)]="actualBottles" class="mt-1 block w-full rounded border-gray-300 p-2 border" />
        </div>
      </div>
      <div class="p-4 bg-gray-50 rounded mb-4">
        <p class="text-sm">Estimated Yield: <strong>{{ (actualBottles * bottleSize) / (plannedVolume || 1) * 100 | number:'1.1-1' }}%</strong></p>
      </div>
      <button class="px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700">Submit for QC Inspection</button>
    </div>
  `
})
export class DecantingComponent {
  sourceSku = '';
  bottleSize = 10;
  plannedVolume = 500;
  actualBottles = 48;
}
