import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-decanting',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="p-6 bg-white rounded-lg shadow-sm">
      <h2 class="text-xl font-bold mb-4">{{ 'pg.decanting.1' | t }}</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label class="field-label">Source SKU (عطر المصدر)</label>
          <input type="text" [(ngModel)]="sourceSku" class="ctl" placeholder="Select Perfume SKU" />
        </div>
        <div>
          <label class="field-label">Target Decant Size (حجم العبوة المستهدفة)</label>
          <select [(ngModel)]="bottleSize" class="ctl">
            <option [value]="5">5 ml Sample</option>
            <option [value]="10">10 ml Pocket Atomizer</option>
            <option [value]="30">30 ml Travel Spray</option>
          </select>
        </div>
        <div>
          <label class="field-label">Planned Volume (ml)</label>
          <input type="number" [(ngModel)]="plannedVolume" class="ctl" />
        </div>
        <div>
          <label class="field-label">Actual Output Bottles</label>
          <input type="number" [(ngModel)]="actualBottles" class="ctl" />
        </div>
      </div>
      <div class="p-4 bg-gray-50 rounded mb-4">
        <p class="text-sm">Estimated Yield: <strong>{{ (actualBottles * bottleSize) / (plannedVolume || 1) * 100 | number:'1.1-1' }}%</strong></p>
      </div>
      <button class="px-4 py-2 bg-slate-600 text-white rounded hover:bg-slate-700">Submit for QC Inspection</button>
    </div>
  `
})
export class DecantingComponent {
  sourceSku = '';
  bottleSize = 10;
  plannedVolume = 500;
  actualBottles = 48;
}
