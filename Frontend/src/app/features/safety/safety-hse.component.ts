import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-safety-hse',
  standalone: true,
  imports: [TranslatePipe, CommonModule, FormsModule],
  template: `
    <div class="space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="page-title">{{ 'pg.safety-hse.1' | t }}</h1>
        <button class="px-4 py-2 bg-red-600 text-white rounded">Report Safety Incident</button>
      </div>
      <div class="grid grid-cols-2 gap-6">
        <div class="bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">{{ 'pg.safety-hse.2' | t }}</h2>
          <ul class="space-y-2 text-sm">
            <li class="p-2 border rounded">Class 3 Flammable Liquids: Max 5,000L per fire zone.</li>
            <li class="p-2 border rounded">Alcohol Denat & Essential Oils: Segregated containment required.</li>
          </ul>
        </div>
        <div class="bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">{{ 'pg.safety-hse.3' | t }}</h2>
          <div class="text-sm text-gray-500">No open high-severity incidents recorded this month.</div>
        </div>
      </div>
    </div>
  `
})
export class SafetyHseComponent {}
