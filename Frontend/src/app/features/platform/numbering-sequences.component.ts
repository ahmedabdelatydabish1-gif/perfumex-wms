import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlatformService } from './platform.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { PAGE_STYLES } from '../../shared/ui/page-styles';
import { PAGE_POLISH } from '../../shared/ui/page-polish';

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
  styles: [PAGE_STYLES, PAGE_POLISH, `
    .seq-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .seq-table th { padding: 12px 16px; text-align: start; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #dfc282; border-bottom: 1px solid rgba(201, 169, 97, 0.22); background: rgba(0, 0, 0, 0.2); }
    .seq-table td { padding: 12px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); color: #f0ece1; }
    .seq-table tr:hover td { background: rgba(201, 169, 97, 0.04); }
    .seq-badge { font-family: ui-monospace, SFMono-Regular, monospace; background: rgba(201, 169, 97, 0.12); border: 1px solid rgba(201, 169, 97, 0.28); color: #dfc282; padding: 2px 8px; border-radius: 6px; font-weight: 700; }
  `],
  template: `
    <header class="pp-header">
      <div>
        <div class="pp-eyebrow">Platform Architecture</div>
        <h1 class="pp-title">{{ 'pg.numbering-sequences.1' | t }}</h1>
        <p class="pp-sub">Auto-generated prefixes, counters, and padding formats for transactions, receipts, and shipping labels.</p>
      </div>
    </header>

    @if (loading()) {
      <div class="pp-panel" style="text-align: center; padding: 40px; color: #959ba2;">Loading numbering sequences…</div>
    } @else if (loadError()) {
      <div class="pp-panel" style="padding: 24px; color: #f2a299; border-color: rgba(242, 162, 153, 0.35); background: rgba(40, 26, 26, 0.4);">
        Could not load numbering sequences. Please verify system connectivity.
      </div>
    } @else if (sequences().length === 0) {
      <div class="pp-panel" style="text-align: center; padding: 40px; color: #959ba2;">No numbering sequences are configured yet.</div>
    } @else {
      <div class="pp-panel" style="padding: 0; overflow-x: auto;">
        <table class="seq-table">
          <thead>
            <tr>
              <th>Entity</th>
              <th>Prefix</th>
              <th>Suffix</th>
              <th style="text-align: right;">Padding</th>
              <th style="text-align: right;">Current Counter</th>
              <th>Next Sample Sequence</th>
            </tr>
          </thead>
          <tbody>
            @for (s of sequences(); track s.id) {
              <tr>
                <td style="font-weight: 600; color: #fff;">{{ s.entityName }}</td>
                <td><span class="seq-badge">{{ s.prefix || '-' }}</span></td>
                <td><span class="seq-badge">{{ s.suffix || '-' }}</span></td>
                <td style="text-align: right;">{{ s.paddingLength }}</td>
                <td style="text-align: right; font-family: ui-monospace, monospace; color: #c9a961;">{{ s.currentValue }}</td>
                <td><span class="seq-badge" style="background: rgba(16, 185, 129, 0.12); border-color: rgba(16, 185, 129, 0.3); color: #34d399;">{{ s.sampleNextNumber }}</span></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `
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
