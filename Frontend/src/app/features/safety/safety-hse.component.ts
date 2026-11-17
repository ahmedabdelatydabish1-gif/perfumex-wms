import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-safety-hse',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <h1 class="text-2xl font-bold">Health, Safety & Environment (HSE)</h1>
        <button class="px-4 py-2 bg-red-600 text-white rounded">Report Safety Incident</button>
      </div>
      <div class="grid grid-cols-2 gap-6">
        <div class="bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">Flammable & Chemical Storage Rules</h2>
          <ul class="space-y-2 text-sm">
            <li class="p-2 border rounded">Class 3 Flammable Liquids: Max 5,000L per fire zone.</li>
            <li class="p-2 border rounded">Alcohol Denat & Essential Oils: Segregated containment required.</li>
          </ul>
        </div>
        <div class="bg-white p-4 rounded shadow border">
          <h2 class="font-semibold mb-2">Recent Safety Incidents & Spills</h2>
          <div class="text-sm text-gray-500">No open high-severity incidents recorded this month.</div>
        </div>
      </div>
    </div>
  `
})
export class SafetyHseComponent {}
