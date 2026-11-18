import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

interface NumberingSequence {
  id: string;
  entityName: string;
  prefix: string;
  suffix: string;
  currentValue: number;
  paddingLength: number;
  sampleNextNumber: string;
}

@Component({
  selector: 'app-numbering-sequences',
  standalone: true,
  imports: [TranslatePipe, CommonModule],
  template: `
    <div class="space-y-6">
      <div>
        <h1 class="page-title">{{ 'pg.numbering-sequences.1' | t }}</h1>
        <p class="page-subtitle">
          Auto-generated prefixes and counters for transactions and documents. Counters advance when a document is created.
        </p>
      </div>

      @if (loading()) {
        <p class="text-sm text-gray-500">Loading sequences…</p>
      } @else if (loadError()) {
        <p class="text-sm text-red-600">Could not load numbering sequences. Please try again later.</p>
      } @else if (sequences().length === 0) {
        <p class="text-sm text-gray-500">No numbering sequences are configured yet.</p>
      } @else {
        <div class="bg-white rounded-lg shadow border overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-gray-100 border-b text-gray-600">
                <th class="p-3">Entity</th>
                <th class="p-3">Prefix</th>
                <th class="p-3">Suffix</th>
                <th class="p-3 text-right">Padding</th>
                <th class="p-3 text-right">Current counter</th>
                <th class="p-3">Next number (sample)</th>
              </tr>
            </thead>
            <tbody>
              @for (s of sequences(); track s.id) {
                <tr class="border-b hover:bg-gray-50">
                  <td class="p-3 font-semibold text-gray-800">{{ s.entityName }}</td>
                  <td class="p-3 font-mono">{{ s.prefix }}</td>
                  <td class="p-3 font-mono">{{ s.suffix }}</td>
                  <td class="p-3 text-right">{{ s.paddingLength }}</td>
                  <td class="p-3 text-right font-mono">{{ s.currentValue }}</td>
                  <td class="p-3 font-mono font-bold text-slate-600">{{ s.sampleNextNumber }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class NumberingSequencesComponent implements OnInit {
  private readonly platformService = inject(PlatformService);

  readonly sequences = signal<NumberingSequence[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);

  ngOnInit(): void {
    this.platformService.getSequences().subscribe({
      next: (data) => {
        this.sequences.set(data ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
      },
    });
  }
}
