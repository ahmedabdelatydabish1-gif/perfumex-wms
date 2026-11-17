import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';

@Component({
  selector: 'app-numbering-sequences',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="p-6 space-y-6">
      <div class="flex justify-between items-center">
        <div>
          <h1 class="text-2xl font-bold text-gray-800">Numbering Sequences</h1>
          <p class="text-sm text-gray-500">Thread-safe auto-generated prefixes, padding, and patterns for transactions and documents.</p>
        </div>
        <button class="px-4 py-2 bg-indigo-600 text-white rounded font-medium hover:bg-indigo-700">Add Sequence</button>
      </div>

      <div class="bg-white rounded-lg shadow border overflow-hidden">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-gray-100 border-b text-gray-600">
              <th class="p-3">Entity Name</th>
              <th class="p-3">Prefix</th>
              <th class="p-3">Current Counter</th>
              <th class="p-3">Sample Next Number</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let s of sequences" class="border-b hover:bg-gray-50">
              <td class="p-3 font-semibold text-gray-800">{{ s.entityName }}</td>
              <td class="p-3 font-mono">{{ s.prefix }}</td>
              <td class="p-3 font-mono">{{ s.currentValue }}</td>
              <td class="p-3 font-mono text-indigo-600 font-bold">{{ s.sampleNextNumber }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class NumberingSequencesComponent implements OnInit {
  private platformService = inject(PlatformService);
  sequences: any[] = [
    { entityName: 'GoodsReceiptNote', prefix: 'GRN-', currentValue: 1042, sampleNextNumber: 'GRN-2026-001043' },
    { entityName: 'SalesOrder', prefix: 'SO-', currentValue: 890, sampleNextNumber: 'SO-2026-000891' },
    { entityName: 'DecantingOrder', prefix: 'DEC-', currentValue: 312, sampleNextNumber: 'DEC-2026-000313' },
    { entityName: 'CycleCount', prefix: 'CC-', currentValue: 87, sampleNextNumber: 'CC-2026-000088' }
  ];

  ngOnInit() {
    this.platformService.getSequences().subscribe({
      next: data => { if (data && data.length) this.sequences = data; }
    });
  }
}
